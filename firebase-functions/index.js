// 앱을 꺼 두어도 상대 휴대폰에 알림이 가도록 보내는 서버 코드 (Firebase Cloud Functions)
// 새 알림(notifs__…)이 저장되면 → 받는 사람의 휴대폰으로 푸시를 보냄
const functions = require('firebase-functions/v1');
const admin = require('firebase-admin');
admin.initializeApp();

const SUB = { mood: '오늘의 표정', memo: '메모', note: '메모', bucket: '버킷 리스트', date: '데이트 캘린더', rules: '규칙서', event: '공유 일정', access: '공유 일정', color: '공유 일정', deadline: '데드라인', photo: '공유 갤러리', poke: '콕 찌르기', sticker: '스티커' };
const kindOf = (n) => (n.alert ? 'sos' : n.type === 'note' || n.type === 'bucket' || n.type === 'rules' ? 'memo' : n.type === 'date' ? 'event' : ['access', 'color', 'deadline'].includes(n.type) ? 'event' : n.type);
function parts(n) {
  if (n.title) return { title: n.title, body: n.body || '' };
  const t = n.text || ''; const i = t.indexOf(': ');
  return i > 0 ? { title: t.slice(0, i), body: t.slice(i + 2) } : { title: t || 'nneow', body: SUB[n.type] || 'nneow' };
}

exports.pushNotif = functions.firestore.document('couples/{cid}/docs/{docId}').onCreate(async (snap, ctx) => {
  if (!ctx.params.docId.startsWith('notifs__')) return;
  let n; try { n = JSON.parse(snap.get('json')); } catch { return; }
  if (!n || !n.to || Date.now() - (n.at || 0) > 10 * 60e3) return; // 오래된 알림은 보내지 않음
  const couple = admin.firestore().collection('couples').doc(ctx.params.cid);
  // 받는 사람이 알림 설정에서 끈 종류면 보내지 않음
  const u = await couple.collection('docs').doc('users__' + n.to).get();
  let prefs = {}; try { prefs = JSON.parse(u.get('json')).notifPrefs || {}; } catch { /* 기본값: 모두 켬 */ }
  if (prefs[kindOf(n)] === false) return;
  const toks = await couple.collection('tokens').where('role', '==', n.to).get();
  const { title, body } = parts(n);
  await Promise.all(toks.docs.filter((d) => d.get('on') !== false && d.get('token')).map(async (d) => {
    try {
      await admin.messaging().send({
        token: d.get('token'),
        data: { id: String(n.id || ''), title: String(title).slice(0, 120), body: String(body).slice(0, 300) },
        webpush: { headers: { Urgency: 'high', TTL: '86400' } },
      });
    } catch (e) {
      if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(e.code || '')) await d.ref.delete().catch(() => {});
    }
  }));
});

/* ---------- 위젯용 비밀 링크: …/widget?t=비밀값 → 오늘 리스트 · 이번 달 일정 (JSON) ----------
 * 비밀값은 앱 설정 › 위젯 링크에서 만들고, 새로 만들면 예전 링크는 바로 막힘
 * 루틴·메모·사진은 내보내지 않고, 일정 제목·시간·색만 내보냄
 */
const kst = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const addD = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// 비밀값 → 그 사람 기준 위젯 데이터 (없으면 null)
async function widgetModel(t) {
  if (!/^[a-f0-9]{32,64}$/.test(t)) return null;
  const tk = await admin.firestore().collection('widgetTokens').doc(t).get();
  if (!tk.exists) return null;
  const { cid, role } = tk.data(); const other = role === 'a' ? 'b' : 'a';
  const snap = await admin.firestore().collection('couples').doc(cid).collection('docs').get();
  const users = {}, events = [], pins = [];
  snap.docs.forEach((d) => {
    const col = d.get('col') || d.id.split('__')[0]; let o; try { o = JSON.parse(d.get('json')); } catch { return; }
    if (col === 'users') users[d.id.slice(7)] = o; else if (col === 'events') events.push(o); else if (col === 'pins') pins.push(o);
  });
  const today = kst(); const ym = today.slice(0, 7);
  const me = users[role] || {}; const DEF = { schedule: '#e0707c', plan: '#f5a94a', memo: '#6dbb6d', shared: '#5b8def', proposal: '#9b7bf0' };
  const color = (e) => (e.proposal ? (me.colors || {}).proposal || DEF.proposal : e.shared ? (me.colors || {}).shared || DEF.shared : ((users[e.owner] || {}).colors || {})[e.type || 'schedule'] || DEF[e.type || 'schedule'] || DEF.schedule);
  const vis = events.filter((e) => !e.ttOnly && (e.owner === role || (e.owner === other && e.shared))); // 타임 테이블 전용 일정은 위젯에도 안 보냄
  const pinAt = (e, d) => { const p = pins.find((x) => x.ev === e.id && x.owner === role && x.date === d); return p ? p.at || 1 : 0; };
  const item = (e, d) => ({ title: String(e.title || '').slice(0, 40), time: !e.allDay && e.startTime ? e.startTime + (e.endTime ? '–' + e.endTime : '') : '', color: color(e), star: !!pinAt(e, d), done: !!(e.doneBy && e.doneBy[role]), shared: !!e.shared, partner: e.owner !== role });
  const sortDay = (list, d) => list.sort((a, b) => (pinAt(b, d) ? 1 : 0) - (pinAt(a, d) ? 1 : 0) || pinAt(a, d) - pinAt(b, d) || (a.allDay || !a.startTime ? 0 : 1) - (b.allDay || !b.startTime ? 0 : 1) || String(a.startTime || '').localeCompare(String(b.startTime || '')));
  const on = (e, d) => e.start <= d && e.end >= d;
  const list = sortDay(vis.filter((e) => on(e, today)), today).map((e) => item(e, today));
  const month = {}; const first = ym + '-01';
  for (let d = first; d.slice(0, 7) === ym; d = addD(d, 1)) { const l = sortDay(vis.filter((e) => on(e, d)), d); if (l.length) month[d] = l.map((e) => item(e, d)); }
  const up = []; // 내일부터 2주 안의 일정 (위젯 아래쪽 '다가오는 일정')
  for (let d = addD(today, 1); d <= addD(today, 14) && up.length < 8; d = addD(d, 1)) sortDay(vis.filter((e) => e.start === d), d).forEach((e) => up.push({ date: d, ...item(e, d) }));
  const json = { v: 1, today, name: me.name || '', partner: (users[other] || {}).name || '', list, done: list.filter((x) => x.done).length, month, upcoming: up.slice(0, 8), at: Date.now() };
  // 그림용: 달력에 보이는 6주 안의 일정 (여러 날 일정은 이어서 그림)
  const g0 = addD(first, -7), g1 = addD(first, 42);
  const cal = vis.filter((e) => e.start <= g1 && e.end >= g0).map((e) => ({ id: e.id, title: String(e.title || '').slice(0, 40), start: e.start, end: e.end < e.start ? e.start : e.end, allDay: !!e.allDay, startTime: e.allDay ? '' : e.startTime || '', color: color(e), done: !!(e.doneBy && e.doneBy[role]) }));
  const pinned = new Set(pins.filter((p) => p.owner === role).map((p) => p.ev + '|' + p.date));
  return { json, draw: { today, list, upcoming: up.slice(0, 8), events: cal, pinned } };
}

exports.widget = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Cache-Control', 'private, max-age=300');
  const m = await widgetModel(String(req.query.t || ''));
  if (!m) { res.status(404).json({ error: 'not found' }); return; }
  res.json(m.json);
});

/* 안드로이드 위젯용 그림: …/widgetImage?t=비밀값&kind=cal|wide&theme=light|dark&w=&h= → PNG */
exports.widgetImage = functions.runWith({ memory: '512MB' }).https.onRequest(async (req, res) => {
  const m = await widgetModel(String(req.query.t || ''));
  if (!m) { res.status(404).send('not found'); return; }
  const { render } = require('./render');
  const png = render(m.draw, { kind: req.query.kind === 'wide' ? 'wide' : 'cal', theme: req.query.theme === 'dark' ? 'dark' : 'light', w: req.query.w, h: req.query.h });
  res.set('Cache-Control', 'private, max-age=600');
  res.type('png').send(png);
});

/* ---------- 예전 사진 되찾기: 연결을 끊은 예전 캘린더에 내가 올린 기록이 있으면 읽기 권한(former)을 돌려줌 ----------
 * 앱에서 로그인한 사람의 ID 토큰으로만 부를 수 있고, 그 사람이 실제로 쓰던 캘린더만 열림
 */
exports.recoverOld = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
  let uid;
  try { uid = (await admin.auth().verifyIdToken(String(req.get('Authorization') || '').replace(/^Bearer /, ''))).uid; }
  catch { res.status(401).json({ error: 'login' }); return; }
  const fsA = admin.firestore();
  const ended = await fsA.collection('couples').where('endedAt', '>', 0).get();
  const out = [];
  for (const c of ended.docs) {
    if ((c.get('members') || []).includes(uid)) continue;
    const mine = await c.ref.collection('docs').where('by', '==', uid).limit(1).get();
    if (mine.empty) continue; // 내가 쓰던 캘린더가 아니면 열지 않음
    await c.ref.update({ former: admin.firestore.FieldValue.arrayUnion(uid) });
    const photos = await c.ref.collection('docs').where('col', '==', 'gallery').count().get();
    out.push({ cid: c.id, photos: photos.data().count, endedAt: c.get('endedAt') });
  }
  res.json({ couples: out });
});
