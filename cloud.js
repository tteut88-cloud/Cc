/* nneow 클라우드 동기화 (Firebase Auth + Firestore)
 * - 두 사람이 하나의 couples/{cid} 문서를 공유하고, 데이터는 couples/{cid}/docs/{col__id} 에 저장
 * - 앱 데이터(db)를 문서 단위로 나눠 바뀐 것만 올리고, 상대가 바꾼 내용은 실시간으로 받음
 */
(() => {
'use strict';

const CONFIG = {
  apiKey: 'AIzaSyDzYZev5ns3imqyeSEiF7rN6bb7sSyTaHk',
  authDomain: 'meow-ced8f.firebaseapp.com',
  projectId: 'meow-ced8f',
  storageBucket: 'meow-ced8f.firebasestorage.app',
  messagingSenderId: '89386576660',
  appId: '1:89386576660:web:1e9fe60a53f50a4bc43001',
  measurementId: 'G-62DG7T6JZD',
};
// Firebase Hosting(meow-ced8f.web.app 등)에서 열면 로그인 처리 주소를 같은 주소로 → 웹앱에서도 구글 로그인 가능
const SAME_ORIGIN_AUTH = /(^|\.)(meow-ced8f\.web\.app|meow-ced8f\.firebaseapp\.com)$/.test(location.hostname);
if (SAME_ORIGIN_AUTH) CONFIG.authDomain = location.hostname;
const IS_STANDALONE_APP = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const LS = 'nneow.cloud';
/* 앱을 꺼도 휴대폰에 알림이 오게 하는 웹 푸시 키
   Firebase 콘솔 → 프로젝트 설정 → 클라우드 메시징 → 웹 푸시 인증서 → '키 쌍 생성' 후 나온 키를 넣어 주세요 */
const VAPID_KEY = '';
const ARRAYS = ['events', 'deadlines', 'memos', 'todos', 'notifs', 'moodLog', 'gallery', 'stickers', 'pokes', 'goals', 'dayNotes', 'buckets', 'dateMarks', 'dateEvents', 'pins', 'routines', 'routineLog'];

const available = typeof firebase !== 'undefined';
let auth = null, fs = null, hooks = null;
const st = { code: '', user: null, unsub: null, coupleUnsub: null, synced: new Map(), timer: null, latest: null, status: 'off', members: 0, error: '', invite: null, gone: new Set(), seen: new Set() };

const info = () => { try { return JSON.parse(localStorage.getItem(LS)); } catch { return null; } };
const setInfo = (v) => (v ? localStorage.setItem(LS, JSON.stringify({ ...v, pid: CONFIG.projectId })) : localStorage.removeItem(LS));
// 예전 Firebase 프로젝트로 연결해 둔 기록은 지워서 새 프로젝트로 깨끗하게 시작
{ const c = info(); if (c && c.pid !== CONFIG.projectId) localStorage.removeItem(LS); }

function init() {
  if (!available || auth) return;
  const app = firebase.initializeApp(CONFIG);
  auth = firebase.auth(app);
  fs = firebase.firestore(app);
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {}); // 앱을 닫았다 열어도 로그인 유지
  // 로컬 에뮬레이터로 시험할 때: ?emu=1
  const q = new URLSearchParams(location.search);
  if (q.get('emu')) sessionStorage.setItem('nneow.emu', '1');
  if (sessionStorage.getItem('nneow.emu') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
    fs.useEmulator('127.0.0.1', 8080);
  } else {
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {}); // 오프라인에서도 동작
  }
}

/* ---------- db <-> 문서 ---------- */
function flatten(db) {
  const m = new Map();
  ARRAYS.forEach((col) => (db[col] || []).forEach((o) => m.set(`${col}__${o.id}`, JSON.stringify(o))));
  if (db.settings && Object.keys(db.settings).length) m.set('settings__main', JSON.stringify(db.settings)); // 갤러리 이름 등 둘이 같이 쓰는 설정
  ['a', 'b'].forEach((r) => {
    if (db.users && db.users[r]) m.set(`users__${r}`, JSON.stringify(db.users[r]));
    if (db.moods && db.moods[r]) m.set(`moods__${r}`, JSON.stringify(db.moods[r]));
    Object.entries((db.photos && db.photos[r]) || {}).forEach(([d, o]) => m.set(`photos__${r}_${d}`, JSON.stringify(o)));
  });
  return m;
}
function unflatten(m) {
  const db = hooks.emptyDb();
  for (const [k, json] of m) {
    const i = k.indexOf('__'); const col = k.slice(0, i); const id = k.slice(i + 2);
    let o; try { o = JSON.parse(json); } catch { continue; }
    if (ARRAYS.includes(col)) db[col].push(o);
    else if (col === 'users') db.users[id] = { ...db.users[id], ...o };
    else if (col === 'moods') db.moods[id] = o;
    else if (col === 'settings') db.settings = o;
    else if (col === 'photos') { const r = id.slice(0, 1); db.photos[r][id.slice(2)] = o; }
  }
  db.notifs.sort((a, b) => a.at - b.at);
  db.moodLog.sort((a, b) => a.at - b.at);
  db.memos.sort((a, b) => a.createdAt - b.createdAt);
  return db;
}
const docsCol = (cid) => fs.collection('couples').doc(cid).collection('docs');

/* ---------- 올리기: 바뀐 문서만 ---------- */
function push(db) {
  if (st.status !== 'live') return; // 서버 상태를 받기 전에는 올리지 않음 (덮어쓰기 방지)
  st.latest = db;
  clearTimeout(st.timer);
  st.timer = setTimeout(flush, 250);
}
async function flush() {
  clearTimeout(st.timer); st.timer = null;
  const c = info(); if (!c || !st.latest || !fs) return;
  const now = flatten(st.latest);
  const ops = [];
  now.forEach((json, k) => { if (st.synced.get(k) !== json) ops.push(['set', k, json]); });
  // 사진은 내가 직접 지운 것만 서버에서 지움 (동기화가 엇갈려도 사진이 사라지지 않게)
  st.synced.forEach((_, k) => { if (!now.has(k) && (!k.startsWith('gallery__') || st.gone.has(k))) ops.push(['del', k]); });
  if (!ops.length) return;
  st.synced = now;
  const col = docsCol(c.cid);
  // 개수(400)와 크기(약 4MB)로 나눠서 보냄 → 사진을 여러 장 한꺼번에 올려도 실패하지 않게
  const chunks = []; let cur = [], bytes = 0;
  ops.forEach((o) => { const sz = o[2] ? o[2].length : 100; if (cur.length && (cur.length >= 400 || bytes + sz > 4e6)) { chunks.push(cur); cur = []; bytes = 0; } cur.push(o); bytes += sz; });
  if (cur.length) chunks.push(cur);
  for (const part of chunks) {
    const b = fs.batch();
    part.forEach(([t, k, json]) => {
      if (t === 'set') b.set(col.doc(k), { col: k.split('__')[0], json, by: st.user ? st.user.uid : '', at: firebase.firestore.FieldValue.serverTimestamp() });
      else b.delete(col.doc(k));
    });
    try { await b.commit(); }
    catch (e) {
      st.error = e.code || e.message;
      part.forEach(([t, k]) => { if (t === 'set') st.synced.delete(k); }); // 다음에 다시 보내도록
      hooks.toast(/too large|exceeds|maximum/i.test(e.message || '') ? '사진이 너무 커서 올리지 못했어요' : '동기화에 실패했어요: ' + st.error);
    }
  }
}

/* ---------- 받기: 실시간 구독 ---------- */
function subscribe(cid) {
  if (st.unsub) st.unsub();
  st.status = 'connecting'; hooks.onStatus();
  st.unsub = docsCol(cid).onSnapshot({ includeMetadataChanges: false }, (snap) => {
    const m = new Map();
    snap.docs.forEach((d) => { const v = d.data(); if (v && typeof v.json === 'string') m.set(d.id, v.json); });
    if (snap.metadata.fromCache && !m.size) return; // 비어 있는 캐시는 무시하고 서버 응답을 기다림
    st.status = 'live'; st.error = '';
    if (!st.pushTried) { st.pushTried = true; setPush(true); }
    if (st.timer) { st.synced = m; flush(); hooks.onStatus(); return; } // 내 변경을 먼저 보내고, 다음 스냅샷에서 반영
    st.synced = m;
    const cur = flatten(hooks.getDb());
    // 방금 올린 새 사진이 아직 서버에 없으면(동기화 엇갈림) 버리지 않고 합쳐서 다시 올림.
    // 상대가 지운 사진이 되살아나지 않게: 서버에서 본 적 없는, 30분 안에 올린 사진만
    const fresh = [];
    cur.forEach((v, k) => {
      if (!k.startsWith('gallery__') || m.has(k) || st.gone.has(k) || st.seen.has(k)) return;
      try { if (Date.now() - (JSON.parse(v).at || 0) < 30 * 60e3) fresh.push([k, v]); } catch { /* 무시 */ }
    });
    m.forEach((_, k) => { if (k.startsWith('gallery__')) st.seen.add(k); });
    if (fresh.length) {
      const merged = new Map(m); fresh.forEach(([k, v]) => merged.set(k, v));
      const d = unflatten(merged); hooks.applyRemote(d); st.latest = d; flush(); hooks.onStatus(); return;
    }
    let same = cur.size === m.size;
    if (same) for (const [k, v] of m) { if (cur.get(k) !== v) { same = false; break; } }
    if (!same && m.size) hooks.applyRemote(unflatten(m));
    hooks.onStatus();
  }, (e) => {
    st.status = 'error'; st.error = e.code || e.message; hooks.onStatus();
  });
  if (st.coupleUnsub) st.coupleUnsub();
  st.coupleUnsub = fs.collection('couples').doc(cid).onSnapshot((d) => {
    st.members = d.exists ? (d.data().members || []).length : 0;
    st.code = d.exists ? (d.data().code || '') : '';
    if (d.exists && d.data().endedAt && !st.leaving) { partnerLeft(); return; } // 상대가 연결을 끊음
    const c = info(); if (c && st.code && c.code !== st.code) setInfo({ ...c, code: st.code });
    hooks.onStatus();
  }, () => {});
}

/* ---------- 로그인 ---------- */
async function signInGoogle() {
  init();
  const p = new firebase.auth.GoogleAuthProvider();
  if (IS_STANDALONE_APP && SAME_ORIGIN_AUTH) { await auth.signInWithRedirect(p); return; } // 웹앱: 같은 주소로 다녀오기
  try { await auth.signInWithPopup(p); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await auth.signInWithRedirect(p);
    else throw e;
  }
}
/* 구글로 가입한 계정에 비밀번호 추가 → 아이폰 홈 화면 앱(구글 로그인 창이 안 뜸)에서도 이메일로 로그인 가능 */
async function addPassword(pw) {
  const u = auth.currentUser; if (!u || !u.email) throw new Error('로그인이 필요해요');
  try { await u.linkWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw)); }
  catch (e) {
    // 같은 이메일이 이미 이 계정에 묶여 있다고 나오는 경우 → 비밀번호만 설정
    if (e.code === 'auth/email-already-in-use' || e.code === 'auth/credential-already-in-use') await u.updatePassword(pw);
    else throw e;
  }
  await u.reload().catch(() => {});
  st.pwSet = true;
  if (hooks) hooks.onStatus();
}
async function signInAnon() { init(); await auth.signInAnonymously(); }
/* 이메일 로그인: 카카오톡 안 브라우저, 홈 화면 앱 등 구글 로그인 창이 안 뜨는 곳에서도 동작. 계정이 없으면 새로 만듦 */
async function signInEmail(email, pw) {
  init();
  try { await auth.signInWithEmailAndPassword(email, pw); }
  catch (e) {
    if (!['auth/user-not-found', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes(e.code)) throw e;
    try { await auth.createUserWithEmailAndPassword(email, pw); }
    catch (e2) { if (e2.code === 'auth/email-already-in-use') { const x = new Error('비밀번호가 맞지 않아요'); x.code = 'auth/wrong-password'; throw x; } throw e2; }
  }
}
/* 같은 계정으로 다른 기기에서 로그인하면 기존 연결을 찾아줌 */
async function findCouple() {
  const u = auth.currentUser; if (!u) return null;
  const q = await fs.collection('couples').where('members', 'array-contains', u.uid).limit(20).get();
  // 혼자 만들어 둔 캘린더가 있어도, 상대와 이어진(두 사람) 캘린더를 먼저 고름 → 그다음 최근 것
  const list = q.docs.map((d) => ({ d, v: d.data() })).filter(({ v }) => !v.endedAt && (v.roles || {})[u.uid])
    .sort((x, y) => ((y.v.members || []).length - (x.v.members || []).length) || ((y.v.joinedAt || y.v.createdAt || 0) - (x.v.joinedAt || x.v.createdAt || 0)));
  if (!list.length) return null;
  const { d, v } = list[0];
  return { cid: d.id, role: v.roles[u.uid], uid: u.uid, code: v.code || '', members: (v.members || []).length };
}
/* 혼자만 있는(상대가 안 들어온) 빈 캘린더 닫기: 초대 코드를 지워서 남이 들어오지 못하게 */
async function closeSolo(cid, code) {
  const u = auth.currentUser; if (!u) return;
  if (code) await fs.collection('invites').doc(code).delete().catch(() => {});
  await fs.collection('couples').doc(cid).update({
    members: firebase.firestore.FieldValue.arrayRemove(u.uid),
    [`roles.${u.uid}`]: firebase.firestore.FieldValue.delete(),
    former: firebase.firestore.FieldValue.arrayUnion(u.uid),
    endedAt: Date.now(),
  });
  try { localStorage.removeItem('nneow.couple.' + cid); } catch { /* 무시 */ }
}
/* 이 기기에 저장된 캘린더가 상대와 이어져 있지 않으면, 같은 계정의 '두 사람 캘린더'로 옮겨 감 */
async function fixCouple(c) {
  const found = await findCouple().catch(() => null);
  if (!found || found.cid === c.cid || found.members < 2) return false;
  const cur = await fs.collection('couples').doc(c.cid).get().then((d) => (d.exists ? d.data() : null)).catch(() => null);
  if (cur && !cur.endedAt && (cur.members || []).length >= 2) return false; // 지금 것도 연결돼 있으면 그대로
  if (cur && !cur.endedAt && (cur.members || []).length === 1) await closeSolo(c.cid, cur.code).catch(() => {});
  setInfo({ cid: found.cid, role: found.role, uid: found.uid, code: found.code });
  hooks.resetLocal(found.cid, null);
  return true;
}

/* ---------- 초대 코드 (숫자 4~8자리, 직접 정하거나 자동) ----------
 * 코드는 couples/{cid}.code 에도 저장 → 어느 기기에서 다시 로그인해도 코드를 볼 수 있음
 */
function makeCode() { const r = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000; return String(r).padStart(6, '0'); }
const cleanCode = (c) => String(c || '').replace(/\D/g, '');
async function codeTaken(code) { const d = await fs.collection('invites').doc(code).get(); return d.exists; }
async function pickCode(wanted) {
  if (wanted) {
    if (!/^\d{4,8}$/.test(wanted)) throw new Error('코드는 숫자 4~8자리로 정해주세요');
    if (await codeTaken(wanted)) throw new Error('이미 누가 쓰고 있는 번호예요. 다른 숫자로 정해주세요');
    return wanted;
  }
  for (let i = 0; i < 8; i++) { const c = makeCode(); if (!(await codeTaken(c))) return c; }
  throw new Error('코드를 만들지 못했어요. 다시 시도해 주세요');
}

async function createCouple(myName, wantedCode, carry) {
  const u = auth.currentUser; if (!u) throw new Error('로그인이 필요해요');
  // 이 계정이 이미 상대와 이어진 캘린더가 있으면 새로 만들지 않고 그리로 감
  const had = await findCouple().catch(() => null);
  if (had && had.members >= 2) { setInfo({ cid: had.cid, role: had.role, uid: had.uid, code: had.code }); hooks.resetLocal(had.cid, null); return; }
  const code = await pickCode(cleanCode(wantedCode)); // 먼저 번호를 확인해서 빈 캘린더가 남지 않게
  const ref = fs.collection('couples').doc();
  await ref.set({ members: [u.uid], roles: { [u.uid]: 'a' }, code, createdAt: Date.now() });
  try { await fs.collection('invites').doc(code).set({ cid: ref.id, createdBy: u.uid, fromName: myName || '', createdAt: Date.now() }); }
  catch (e) { throw new Error(e.code === 'permission-denied' ? '이미 누가 쓰고 있는 번호예요. 다른 숫자로 정해주세요' : (e.message || '코드를 만들지 못했어요')); }
  const prev = carry ? ((await oldCoupleDb()) || lastDb()) : null;
  const db0 = prev ? prev : hooks.emptyDb();
  if (myName) db0.users.a.name = myName;
  await uploadAll(ref.id, db0, u.uid);
  localStorage.removeItem(LAST); localStorage.removeItem(LAST_CID);
  setInfo({ cid: ref.id, role: 'a', uid: u.uid, code });
  hooks.resetLocal(ref.id, db0);
  return code;
}

/* 처음 올릴 때: 문서가 많거나 사진이 커도 나눠서 올림 */
async function uploadAll(cid, db0, uidv) {
  const col = docsCol(cid); let b = fs.batch(), n = 0, bytes = 0;
  for (const [k, json] of flatten(db0)) {
    if (n >= 400 || bytes + json.length > 4e6) { await b.commit(); b = fs.batch(); n = 0; bytes = 0; }
    b.set(col.doc(k), { col: k.split('__')[0], json, by: uidv, at: firebase.firestore.FieldValue.serverTimestamp() }); n++; bytes += json.length;
  }
  if (n) await b.commit();
}

/* ---------- 상대와 연결 끊기 ----------
 * 나를 couples.members 에서 빼고 endedAt 표시 → 상대 기기도 알아채고 스스로 빠짐 → 둘 다 새 초대 코드로 다시 연결 가능
 * 지금까지의 데이터는 이 기기에 보관해 두었다가, 다시 연결할 때 '가져오기' 가능
 */
const LAST = 'nneow.lastDb';
const LAST_CID = 'nneow.lastCouple'; // 끊은 캘린더 {cid, role}: 사진까지 서버에서 다시 가져올 때 씀
function keepLastDb(c) {
  try { localStorage.setItem(LAST_CID, JSON.stringify({ cid: c.cid, role: c.role })); } catch { /* 무시 */ }
  const d = JSON.parse(JSON.stringify(hooks.getDb()));
  if (c.role === 'b') swapRoles(d); // 다음에 내가 코드를 만들면 내가 'a'
  d.notifs = []; d.pokes = []; d.moods = {};
  const save = (x) => { try { localStorage.setItem(LAST, JSON.stringify(x)); return true; } catch { return false; } };
  try { localStorage.removeItem('nneow.couple.' + c.cid); } catch { /* 무시 */ }
  if (save(d)) return;
  (d.gallery || []).forEach((g) => { g.src = ''; }); // 용량이 모자라면 원본 사진은 빼고 보관
  if (save(d)) return;
  d.gallery = []; save(d);
}
function lastDb() { try { const x = JSON.parse(localStorage.getItem(LAST)); return x && x.users ? x : null; } catch { return null; } }
function lastCouple() { try { const x = JSON.parse(localStorage.getItem(LAST_CID)); return x && x.cid ? x : null; } catch { return null; } }
/* 끊은 캘린더의 데이터를 서버에서 통째로 (사진 원본까지). 휴대폰에 보관한 것은 용량 때문에 사진이 빠질 수 있어서 */
async function oldCoupleDb() {
  const o = lastCouple(); if (!o || !fs) return null;
  try {
    const snap = await docsCol(o.cid).get(); if (snap.empty) return null;
    const m = new Map(); snap.docs.forEach((d) => { const v = d.data(); if (v && typeof v.json === 'string') m.set(d.id, v.json); });
    const d = unflatten(m); if (o.role === 'b') swapRoles(d);
    d.notifs = []; d.pokes = []; d.moods = {};
    return d;
  } catch { return null; }
}
function swapRoles(d) {
  const sw = (r) => (r === 'a' ? 'b' : r === 'b' ? 'a' : r);
  const swapKeys = (o) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [sw(k), v])) : o);
  d.users = swapKeys(d.users); d.photos = { a: {}, b: {} };
  (d.events || []).forEach((e) => { e.owner = sw(e.owner); e.doneBy = swapKeys(e.doneBy); (e.notes || []).forEach((n) => { n.by = sw(n.by); }); });
  ['deadlines', 'memos', 'todos', 'moodLog', 'gallery'].forEach((k) => (d[k] || []).forEach((x) => { x.owner = sw(x.owner); }));
  (d.stickers || []).forEach((x) => { x.from = sw(x.from); x.to = sw(x.to); });
}
async function leaveCouple() {
  const c = info(); const u = auth && auth.currentUser;
  if (!c || !u) throw new Error('연결된 상대가 없어요');
  st.leaving = true;
  await flush().catch(() => {});
  keepLastDb(c);
  const code = st.code || c.code;
  if (code) await fs.collection('invites').doc(code).delete().catch(() => {});
  await fs.collection('couples').doc(c.cid).update({
    members: firebase.firestore.FieldValue.arrayRemove(u.uid),
    [`roles.${u.uid}`]: firebase.firestore.FieldValue.delete(),
    former: firebase.firestore.FieldValue.arrayUnion(u.uid), // 끊은 뒤에도 예전 데이터(사진)를 읽어 올 수 있게
    endedAt: Date.now(),
  });
  if (st.unsub) st.unsub(); if (st.coupleUnsub) st.coupleUnsub();
  setInfo(null);
  hooks.resetLocal(c.cid, null);
}
async function partnerLeft() {
  const c = info(); const u = auth && auth.currentUser; if (!c || !u || st.leaving) return;
  st.leaving = true;
  if (st.unsub) st.unsub(); if (st.coupleUnsub) st.coupleUnsub();
  keepLastDb(c);
  await fs.collection('couples').doc(c.cid).update({
    members: firebase.firestore.FieldValue.arrayRemove(u.uid),
    [`roles.${u.uid}`]: firebase.firestore.FieldValue.delete(),
    former: firebase.firestore.FieldValue.arrayUnion(u.uid),
  }).catch(() => {});
  setInfo(null);
  sessionStorage.setItem('nneow.leftMsg', '1');
  hooks.resetLocal(c.cid, null);
}

/* 상대가 들어오기 전, 코드를 새로 정하거나 바꾸기 */
async function changeCode(wantedCode) {
  const c = info(); const u = auth && auth.currentUser;
  if (!c || !u) throw new Error('로그인이 필요해요');
  const old = st.code || c.code;
  const code = await pickCode(cleanCode(wantedCode));
  await fs.collection('invites').doc(code).set({ cid: c.cid, createdBy: u.uid, createdAt: Date.now() });
  await fs.collection('couples').doc(c.cid).update({ code });
  if (old && old !== code) await fs.collection('invites').doc(old).delete().catch(() => {});
  st.code = code; setInfo({ ...c, code });
  return code;
}

async function joinCouple(code, myName) {
  const u = auth.currentUser; if (!u) throw new Error('로그인이 필요해요');
  code = cleanCode(code);
  if (code.length < 4 || code.length > 8) throw new Error('초대 코드(숫자 4~8자리)를 입력해 주세요');
  const inv = await fs.collection('invites').doc(code).get();
  if (!inv.exists) throw new Error('초대 코드를 찾을 수 없어요. 숫자를 다시 확인해 주세요');
  const cid = inv.data().cid;
  if (inv.data().createdBy === u.uid) throw new Error('내가 만든 코드예요. 상대 휴대폰에서 입력해 주세요');
  try {
    await fs.collection('couples').doc(cid).update({
      members: firebase.firestore.FieldValue.arrayUnion(u.uid),
      [`roles.${u.uid}`]: 'b',
      joinedAt: Date.now(),
    });
  } catch (e) {
    const again = await findCouple().catch(() => null);
    if (!again || again.cid !== cid) throw new Error('이미 두 사람이 연결된 캘린더예요');
  }
  const col = docsCol(cid);
  const ub = await col.doc('users__b').get();
  const base = ub.exists ? JSON.parse(ub.data().json) : hooks.emptyDb().users.b;
  if (myName) base.name = myName;
  await col.doc('users__b').set({ col: 'users', json: JSON.stringify(base), by: u.uid, at: firebase.firestore.FieldValue.serverTimestamp() });
  await fs.collection('invites').doc(code).delete().catch(() => {});
  setInfo({ cid, role: 'b', uid: u.uid });
  hooks.resetLocal(cid, null);
}

async function disconnect() {
  await flush().catch(() => {});
  const c = info();
  // 상대가 아직 안 들어온 초대 코드는 함께 취소
  const code = st.code || (c && c.code);
  if (c && c.role === 'a' && code && st.members < 2 && fs) await fs.collection('invites').doc(code).delete().catch(() => {});
  if (st.unsub) st.unsub(); if (st.coupleUnsub) st.coupleUnsub();
  setInfo(null);
  if (auth) await auth.signOut().catch(() => {});
}

/* ---------- 휴대폰 푸시 (앱을 꺼도 오는 알림) ---------- */
async function setPush(on) {
  const c = info(); if (!c || !st.user || !fs) return false;
  const ref = fs.collection('couples').doc(c.cid).collection('tokens').doc(st.user.uid);
  if (!on || localStorage.getItem('nneow.notifOff') === '1') { await ref.set({ role: c.role, on: false }, { merge: true }).catch(() => {}); return false; }
  if (!VAPID_KEY || !firebase.messaging || !('serviceWorker' in navigator) || !('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    if (!(await firebase.messaging.isSupported())) return false;
    const reg = await navigator.serviceWorker.ready;
    const token = await firebase.messaging().getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) return false;
    await ref.set({ role: c.role, token, on: true, ua: navigator.userAgent.slice(0, 120), at: firebase.firestore.FieldValue.serverTimestamp() });
    st.push = true; return true;
  } catch (e) { st.pushErr = e.code || e.message; return false; }
}

/* ---------- 시작 ---------- */
function start(h) {
  hooks = h;
  if (!available) { st.status = 'unavailable'; return; }
  init();
  auth.getRedirectResult().catch(() => {});
  auth.onAuthStateChanged(async (u) => {
    st.user = u;
    const c = info();
    if (c && u && c.uid === u.uid) { subscribe(c.cid); fixCouple(c).catch(() => {}); return; }
    if (c && !u) { st.status = 'signed-out'; hooks.onStatus(); return; }
    if (c && u && c.uid !== u.uid) setInfo(null); // 다른 계정으로 로그인: 예전 연결 기록은 버리고 이 계정의 연결을 찾음
    if (u && !info()) {
      // 다른 기기에서 이미 연결해 둔 계정이면 자동으로 이어 붙임 (찾는 동안에는 '새로 만들기'를 보여주지 않음)
      st.status = 'finding'; hooks.onStatus();
      const found = await findCouple().catch(() => null);
      if (found) { setInfo({ cid: found.cid, role: found.role, uid: found.uid, code: found.code }); hooks.resetLocal(found.cid, null); return; }
      st.status = 'signed-in'; hooks.onStatus(); return;
    }
    st.status = 'off'; hooks.onStatus();
  });
}

/* ---------- 위젯 링크: 비밀값을 만들어 widgetTokens에 등록 (새로 만들면 예전 것은 지움) ---------- */
const WIDGET_BASE = `https://us-central1-${CONFIG.projectId}.cloudfunctions.net/widget?t=`;
async function widgetLink(renew) {
  const c = info(); const u = auth && auth.currentUser; if (!c || !u || !fs) throw new Error('먼저 로그인해 주세요');
  const ref = fs.collection('couples').doc(c.cid).collection('widgets').doc(c.role);
  const cur = await ref.get(); const old = cur.exists ? cur.get('token') : '';
  if (old && !renew) return WIDGET_BASE + old;
  const t = [...crypto.getRandomValues(new Uint8Array(20))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await fs.collection('widgetTokens').doc(t).set({ cid: c.cid, role: c.role, uid: u.uid, at: firebase.firestore.FieldValue.serverTimestamp() });
  await ref.set({ token: t, at: firebase.firestore.FieldValue.serverTimestamp() });
  if (old) await fs.collection('widgetTokens').doc(old).delete().catch(() => {});
  return WIDGET_BASE + t;
}
async function widgetOff() {
  const c = info(); if (!c || !fs) return;
  const ref = fs.collection('couples').doc(c.cid).collection('widgets').doc(c.role);
  const cur = await ref.get(); const old = cur.exists ? cur.get('token') : '';
  if (old) await fs.collection('widgetTokens').doc(old).delete().catch(() => {});
  await ref.delete().catch(() => {});
}

/* ---------- 예전 사진 되찾기: 끊은 캘린더들에서 사진(갤러리)만 지금 캘린더로 옮겨 옴 ---------- */
async function recoverPhotos(addGallery) {
  const u = auth && auth.currentUser; if (!u || !fs) throw new Error('먼저 로그인해 주세요');
  const r = await fetch(`https://us-central1-${CONFIG.projectId}.cloudfunctions.net/recoverOld`, { method: 'POST', headers: { Authorization: 'Bearer ' + (await u.getIdToken()) } });
  if (!r.ok) throw new Error(r.status === 404 ? '서버를 먼저 배포해 주세요' : '서버 오류 ' + r.status);
  const { couples } = await r.json(); let added = 0;
  for (const c of couples || []) {
    const snap = await docsCol(c.cid).where('col', '==', 'gallery').get();
    const items = [];
    snap.docs.forEach((d) => { try { const g = JSON.parse(d.get('json')); g._mine = d.get('by') === u.uid; items.push(g); } catch { /* 무시 */ } });
    added += addGallery(items);
  }
  return { couples: (couples || []).length, added };
}

window.nneowCloud = {
  forget: (col, id) => { st.gone.add(`${col}__${id}`); }, // 내가 직접 지운 것
  recoverPhotos,
  widgetLink, widgetOff,
  available, start, push, flush, info, signInGoogle, signInAnon, signInEmail, createCouple, joinCouple, changeCode, disconnect,
  addPassword, leaveCouple, setPush,
  get pushOn() { return !!st.push; },
  get pushReady() { return !!VAPID_KEY; },
  get hasLastDb() { return !!(lastDb() || lastCouple()); },
  get lastDbCount() { const d = lastDb(); return d ? (d.events || []).length + (d.memos || []).length + (d.gallery || []).length : 0; },
  sameOriginAuth: SAME_ORIGIN_AUTH,
  get hasPassword() { const u = auth && auth.currentUser; return !!(u && (st.pwSet || u.providerData.some((p) => p.providerId === 'password'))); },
  get code() { const c = info(); return st.code || (c && c.code) || ''; },
  get email() { return (auth && auth.currentUser && auth.currentUser.email) || ''; },
  get status() { return st.status; },
  get user() { return st.user; },
  get members() { return st.members; },
  get error() { return st.error; },
};
})();
