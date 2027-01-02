/* nneow — 상대와 나, 둘만 공유하는 캘린더
 * 데이터는 localStorage 한 곳(공유 저장소)에 두 사람 몫이 함께 저장됩니다.
 * 같은 기기에서 ?as=b 로 열면 상대방 시점으로 볼 수 있고, 탭 사이에 실시간으로 동기화됩니다.
 */
(() => {
'use strict';

/* ================= 유틸 ================= */
const $ = (s, r = document) => r.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const todayStr = () => ymd(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const fmtDate = (s) => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`; };
const fmtFull = (s) => { const d = parse(s); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`; };
const hourLabel = (h) => h === 0 ? '오전 12시' : h < 12 ? `오전 ${h}시` : h === 12 ? '오후 12시' : `오후 ${h - 12}시`;
const timeLabel = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const ap = h < 12 ? '오전' : '오후'; const hh = h % 12 === 0 ? 12 : h % 12; return `${ap} ${hh}:${pad(m)}`; };
const clockLabel = (ts) => { const d = new Date(ts); const h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${pad(d.getMinutes())}`; };
const toMin = (t) => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
const ago = (ts) => { const s = (Date.now() - ts) / 1000; if (s < 60) return '방금'; if (s < 3600) return `${Math.floor(s / 60)}분 전`; if (s < 86400) return `${Math.floor(s / 3600)}시간 전`; return `${Math.floor(s / 86400)}일 전`; };
const HOUR = 3600e3;

/* ================= 아이콘 ================= */
const I = (d, extra = '') => `<svg class="ico" viewBox="0 0 24 24" ${extra}>${d}</svg>`;
/* 두 갈래 버튼 아이콘 (새로 그림): 24 격자 · 선 2 · 둥근 끝. 한 버튼의 '누르기'와 '꾹 누르기' 기능을 하나씩 */
const FI = {
  memo: I('<path d="M14 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-7"/><path d="M14 4v3.5a2.5 2.5 0 0 0 2.5 2.5H20"/><path d="M8 13h6M8 16.5h4"/>'),
  week: I('<rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M7 14h10" stroke-width="3"/>'),
  table: I('<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M3.5 9h17M9 9v11"/><path d="M12 13h5.5" stroke-width="2.6"/>'),
  routine: I('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 4.2v3.6h-3.6"/><path d="M9 12.2l2.2 2.2 4-4.2"/>'),
  catFill: I('<path d="M4.5 10.5V5l4.3 2.6a9 9 0 0 1 6.4 0L19.5 5v5.5A7.6 7.6 0 0 1 20.5 14c0 3.6-3.8 6-8.5 6s-8.5-2.4-8.5-6a7.6 7.6 0 0 1 1-3.5z" fill="currentColor"/>'), // 아래 바 고양이를 검게 칠한 모양
  partner: I('<path d="M5 19.5V9.2L3.8 4.5l4.4 2.4a9 9 0 0 1 7.6 0l4.4-2.4L19 9.2v10.3"/><path d="M5 19.5h14"/><path d="M9.5 12.5v.5M14.5 12.5v.5" stroke-width="2.6"/><path d="M11 15.5h2"/>'),
  list: I('<path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10"/><path d="M4 6.2l1.2 1.2L7 5.5M4 11.7l1.2 1.2L7 11" /><circle cx="5.4" cy="17.5" r="1.3"/>'),
  gallery: I('<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><circle cx="9" cy="9.7" r="1.6"/><path d="M4 16l4.5-4 3.5 3 2.5-2 5.5 4.5"/>'),
  split: I('<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M12 4.5v15"/><path d="M6.5 9h3M6.5 12.5h3M14.5 9h3M14.5 12.5h3"/>'),
  settings: I('<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6"/>'),
  progress: I('<path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5"/><path d="M12 7.5V12l3 2"/><path d="M3.8 8.6l.6.2M6 5.3l.4.5M9 3.9l.2.6" stroke-width="2.4"/>'),
  mood: I('<circle cx="12" cy="12" r="8.5"/><path d="M8.6 14.2q3.4 3.4 6.8 0"/><path d="M9 9.6v.6M15 9.6v.6" stroke-width="2.6"/>'),
  photoCal: I('<rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M8 3v4M16 3v4"/><path d="M6.5 17l3.5-3.5 2.5 2.5 1.8-1.8 3.2 2.8"/><circle cx="15.5" cy="10.2" r="1.3"/>'),
  eventCal: I('<rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M7.5 13.5h4M7.5 16.5h7"/>'),
  dateOnly: I('<path d="M4 5h16l-6 7.5V19l-4-1.8v-4.7z"/><path d="M17.6 15.6l-1.6-1.5a1 1 0 0 1 1.6-1.3 1 1 0 0 1 1.6 1.3z" fill="currentColor"/>'),
  dateCal: I('<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M12 16.5l-2-1.9a1.3 1.3 0 0 1 2-1.6 1.3 1.3 0 0 1 2 1.6z"/>'),
};
/* 버튼 하나 = 두 기능 (누르기 · 꾹 누르기). 누르면 두 아이콘이 떠서 고름. 'L:' 는 꾹 누르기 기능 */
const POP = {
  smile: () => [['smile', S.photoMode ? FI.eventCal : FI.photoCal, S.photoMode ? '일정 달력' : '사진 달력'], ['L:mood', FI.mood, '오늘 표정']],
  dateFilter: () => [['dateFilter', FI.dateOnly, S.dateFilter ? '모두 보기' : '데이트만 보기'], ['L:dateCal', FI.dateCal, '데이트 캘린더']],
  toMemo: () => [['toMemo', FI.memo, '메모'], ['L:square', FI.week, 'WEEKLY']],
  toTimetable: () => [['toTimetable', FI.table, '타임 테이블'], ['L:routine', FI.routine, 'ROUTINE']],
  togglePartner: () => [['togglePartner', FI.catFill, S.viewPartner ? '내 캘린더' : `${you().name} 캘린더`], ['L:toList', FI.list, 'LIST']],
  toGallery: () => [['toGallery', FI.gallery, '갤러리'], ['L:bars', FI.split, '나눠 보기']],
  toSettings: () => [['toSettings', FI.settings, '설정'], ['L:circle', FI.progress, `${you().name}의 오늘`]],
};
let popFrom = null; // 두 갈래 창을 연 버튼
function closePop() { const p = document.getElementById('pop2'); if (p) p.remove(); if (popFrom) popFrom.classList.remove('pop-on'); popFrom = null; }
function openPop(el) {
  const same = popFrom === el; closePop(); if (same) return;
  const items = POP[el.dataset.act](); popFrom = el; el.classList.add('pop-on');
  const r = el.getBoundingClientRect(); const side = el.closest('.dk-rail') ? 'right' : el.closest('.bottombar') ? 'up' : 'down';
  const p = document.createElement('div'); p.id = 'pop2'; p.className = 'pop2 ' + side; p.setAttribute('role', 'menu');
  p.innerHTML = items.map(([a, ic, l], i) => `<button role="menuitem" data-act="popGo" data-do="${a}" aria-label="${esc(l)}${a.startsWith('L:') ? ' (꾹 누르기)' : ''}" style="--i:${i}"><span class="p2-ic">${ic}</span><span class="p2-l">${esc(l)}</span>${a.startsWith('L:') ? '<small>꾹</small>' : ''}</button>`).join('');
  document.body.appendChild(p);
  const w = p.offsetWidth, h = p.offsetHeight, m = 8, vw = innerWidth;
  let x, y;
  if (side === 'right') { x = r.right + 10; y = r.top + r.height / 2 - h / 2; }
  else { x = r.left + r.width / 2 - w / 2; y = side === 'up' ? r.top - h - 10 : r.bottom + 8; }
  p.style.left = Math.max(m, Math.min(vw - w - m, x)) + 'px'; p.style.top = Math.max(m, y) + 'px';
  requestAnimationFrame(() => p.classList.add('show'));
  const first = p.querySelector('button'); if (first && !matchMedia('(hover: none)').matches) first.focus({ preventScroll: true });
}
const ICON = {
  left: I('<path d="M15 5l-7 7 7 7"/>'),
  right: I('<path d="M9 5l7 7-7 7"/>'),
  search: I('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
  square: I('<rect x="4" y="4" width="16" height="16" rx="3.5"/>'),
  starF: I('<path d="M12 3.3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.7l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="currentColor"/>'),
  hash: I('<path d="M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16"/>'),
  star: I('<path d="M12 3.5v17M4.6 7.75l14.8 8.5M4.6 16.25l14.8-8.5"/>'),
  diamond: I('<path d="M10.4 3.6Q12 2 13.6 3.6L20.4 10.4Q22 12 20.4 13.6L13.6 20.4Q12 22 10.4 20.4L3.6 13.6Q2 12 3.6 10.4Z"/>'), // 네모·동그라미와 같은 크기, 같은 정도로 둥근 모서리
  paw: I('<path d="M12 11.8c-3.4 0-6.1 3.1-6.1 5.6 0 1.8 1.4 2.8 3 2.8 1.3 0 2-.7 3.1-.7s1.8.7 3.1.7c1.6 0 3-1 3-2.8 0-2.5-2.7-5.6-6.1-5.6z"/><ellipse cx="8.9" cy="5.9" rx="2" ry="2.5"/><ellipse cx="15.1" cy="5.9" rx="2" ry="2.5"/><ellipse cx="4.6" cy="10.4" rx="1.8" ry="2.3" transform="rotate(-20 4.6 10.4)"/><ellipse cx="19.4" cy="10.4" rx="1.8" ry="2.3" transform="rotate(20 19.4 10.4)"/>'),
  nbMemo: I('<path class="f" d="M7 4h7l6 6v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path class="in" d="M14 4v3.5a2.5 2.5 0 0 0 2.5 2.5H20"/>'),
  nbCal: I('<rect class="f" x="4" y="4.5" width="16" height="15.5" rx="3"/><path class="in" d="M4 9.5h16"/>'),
  nbTable: I('<rect x="4" y="4.5" width="16" height="15.5" rx="3"/><path d="M4 9.5h16M9 9.5v10.5"/>'),
  repeat: I('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  nbCat: I('<path class="f" d="M4.5 10.5V5l4.3 2.6a9 9 0 0 1 6.4 0L19.5 5v5.5A7.6 7.6 0 0 1 20.5 14c0 3.6-3.8 6-8.5 6s-8.5-2.4-8.5-6a7.6 7.6 0 0 1 1-3.5z"/>'),
  nbPhoto: I('<rect class="f" x="4" y="4.5" width="16" height="15.5" rx="3"/><path class="in" d="m4.5 17 5-5 3.5 3.5 2-2 4.5 4.5"/>'),
  nbHome: I('<path d="M12 3.8l8.2 8.2-8.2 8.2L3.8 12z"/>'),
  nbSet: I('<circle cx="12" cy="12.25" r="8.2"/>'),
  plus: I('<path d="M12 4v16M4 12h16"/>'),
  menu: I('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  circle: I('<circle cx="12" cy="12" r="8.5"/>'),
  x: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  image: I('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8 8.5"/>'),
  send: I('<path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor"/>'),
  heart: I('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  lock: I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>'),
  cloud: I('<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z"/>'),
  rain: I('<path d="M7 14.5a4.2 4.2 0 0 1-.5-8.4A5.6 5.6 0 0 1 17.3 7a3.8 3.8 0 0 1-.4 7.5z"/><path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5"/>'),
  snow: I('<path d="M7 14.5a4.2 4.2 0 0 1-.5-8.4A5.6 5.6 0 0 1 17.3 7a3.8 3.8 0 0 1-.4 7.5z"/><path d="M8 18h.01M12 19.5h.01M16 18h.01" stroke-width="3"/>'),
  more: I('<circle cx="12" cy="5.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="18.5" r="1" fill="currentColor"/>'),
  trash: I('<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>'),
  reply: I('<path d="M10 8L5 12.5 10 17"/><path d="M5 12.5h9a5 5 0 0 1 5 5V19"/>'),
  download: I('<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>'),
  upload: I('<path d="M12 16V5M7 9.5l5-5 5 5M5 19.5h14"/>'),
  google: I('<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  bars: I('<path d="M7 4v16M12 4v16M17 4v16"/>'),
  dots: I('<circle cx="7.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>'),
  grid: I('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  list: I('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>'),
  share: I('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>'),
  users: I('<rect x="3" y="5" width="8" height="14" rx="2"/><rect x="13" y="5" width="8" height="14" rx="2"/>'),
};

/* 표정 — 같은 선 스타일로 그린 얼굴들. 웃는 표정은 '활짝'만 선택지에 포함 */
const FACES = {
  smile: { label: '기본', d: '<circle cx="14.5" cy="16.5" r="2" fill="currentColor" stroke="none"/><circle cx="25.5" cy="16.5" r="2" fill="currentColor" stroke="none"/><path d="M13 23.5q7 7 14 0"/>' },
  wink: { label: '윙크', d: '<circle cx="14.5" cy="16.5" r="2" fill="currentColor" stroke="none"/><path d="M22.8 17.6l5.4-2.4"/><path d="M13 23.5q7 7 14 0"/>' },
  grin: { label: '활짝', d: '<path d="M11.5 17.5q3-4 6 0M22.5 17.5q3-4 6 0"/><path d="M12 22h16q-1 9-8 9t-8-9z"/>' },
  love: { label: '사랑', d: '<path d="M14.5 19.5s-4-2.4-4-5.2a2 2 0 0 1 4-.9 2 2 0 0 1 4 .9c0 2.8-4 5.2-4 5.2zM25.5 19.5s-4-2.4-4-5.2a2 2 0 0 1 4-.9 2 2 0 0 1 4 .9c0 2.8-4 5.2-4 5.2z" fill="#ff5f93" stroke="#ff5f93" stroke-width="1"/><circle cx="20" cy="26.5" r="2.3"/>' },
  flutter: { label: '설렘', d: '<circle cx="14.5" cy="17" r="2" fill="currentColor" stroke="none"/><circle cx="25.5" cy="17" r="2" fill="currentColor" stroke="none"/><path d="M17.5 25.5h5"/><ellipse cx="11.5" cy="22.5" rx="2.6" ry="1.6" fill="#ff8fb1" stroke="none" opacity=".8"/><ellipse cx="28.5" cy="22.5" rx="2.6" ry="1.6" fill="#ff8fb1" stroke="none" opacity=".8"/>' },
  kiss: { label: '뽀뽀', d: '<path d="M11.5 16.5h5"/><circle cx="25.5" cy="16.5" r="2" fill="currentColor" stroke="none"/><path d="M19 22.5q4 1.5 0 3.2q4 1.7 0 3.3"/>' },
  sad: { label: '슬픔', d: '<circle cx="14.5" cy="17" r="2" fill="currentColor" stroke="none"/><circle cx="25.5" cy="17" r="2" fill="currentColor" stroke="none"/><path d="M14 28q6-6 12 0"/>' },
  cry: { label: '눈물', d: '<path d="M11.5 16.5q3 2.5 6 0M22.5 16.5q3 2.5 6 0"/><path d="M14 20q-2 3.2 0 4.4q2-1.2 0-4.4z" fill="#5b8def" stroke="#5b8def" stroke-width="1"/><path d="M14.5 29q5.5-5 11 0"/>' },
  angry: { label: '화남', d: '<path d="M11 12.5l6 3M29 12.5l-6 3"/><circle cx="15" cy="18.5" r="2" fill="currentColor" stroke="none"/><circle cx="25" cy="18.5" r="2" fill="currentColor" stroke="none"/><path d="M14.5 28q5.5-4.5 11 0"/>' },
  surprised: { label: '놀람', d: '<circle cx="14.5" cy="16" r="2.4"/><circle cx="25.5" cy="16" r="2.4"/><circle cx="20" cy="26" r="3.6"/>' },
  sleepy: { label: '졸림', d: '<path d="M11.5 17.5h6M22.5 17.5h6"/><ellipse cx="20" cy="26" rx="2.4" ry="1.8"/><path d="M27 6h4l-4 4h4" stroke-width="1.6"/>' },
  meh: { label: '무표정', d: '<circle cx="14.5" cy="17" r="2" fill="currentColor" stroke="none"/><circle cx="25.5" cy="17" r="2" fill="currentColor" stroke="none"/><path d="M14 25.5h12"/>' },
  tired: { label: '지침', d: '<path d="M12 14l4.5 3-4.5 3M28 14l-4.5 3 4.5 3"/><path d="M14 27q3-2.5 6 0t6 0"/>' },
  sick: { label: '아픔', d: '<path d="M12.5 14.5l4 4M16.5 14.5l-4 4M23.5 14.5l4 4M27.5 14.5l-4 4"/><path d="M14 27.5q3-2.5 6 0t6 0"/>' },
  worried: { label: '걱정', d: '<path d="M11.5 13.5l5-1.8M28.5 13.5l-5-1.8"/><circle cx="14.5" cy="18" r="2" fill="currentColor" stroke="none"/><circle cx="25.5" cy="18" r="2" fill="currentColor" stroke="none"/><path d="M15 27.5q2.5-2 5 0t5 0"/>' },
};
/* 스티커 — 상대 캘린더에 붙일 수 있음 */
const STICKERS = {
  heart: { label: '하트', svg: '<svg class="stk" viewBox="0 0 24 24"><path d="M12 21s-8.2-5-8.2-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.2 2.8C20.2 16 12 21 12 21z" fill="#ff7aa8" stroke="#ec5c8f" stroke-width="1.2" stroke-linejoin="round"/><ellipse cx="8.3" cy="9.6" rx="1.7" ry="1.1" fill="#fff" opacity=".75" transform="rotate(-30 8.3 9.6)"/></svg>' },
  star: { label: '별', svg: '<svg class="stk" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.7 6.3.9-4.6 4.5 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.5 6.3-.9z" fill="#ffd23f" stroke="#e7b500" stroke-width="1.2" stroke-linejoin="round"/><circle cx="9.6" cy="10" r="1" fill="#fff" opacity=".8"/></svg>' },
  clover: { label: '네잎클로버', svg: '<svg class="stk" viewBox="0 0 24 24"><g fill="#55c271" stroke="#2f9a4d" stroke-width="1" stroke-linejoin="round"><path d="M12 11.5C9 11.5 6 10 6 7.3 6 5.6 7.4 4.5 8.8 4.9 10 5.2 10.6 6 12 7.2 13.4 6 14 5.2 15.2 4.9 16.6 4.5 18 5.6 18 7.3 18 10 15 11.5 12 11.5z" transform="rotate(0 12 12)"/><path d="M12 11.5C9 11.5 6 10 6 7.3 6 5.6 7.4 4.5 8.8 4.9 10 5.2 10.6 6 12 7.2 13.4 6 14 5.2 15.2 4.9 16.6 4.5 18 5.6 18 7.3 18 10 15 11.5 12 11.5z" transform="rotate(90 12 12)"/><path d="M12 11.5C9 11.5 6 10 6 7.3 6 5.6 7.4 4.5 8.8 4.9 10 5.2 10.6 6 12 7.2 13.4 6 14 5.2 15.2 4.9 16.6 4.5 18 5.6 18 7.3 18 10 15 11.5 12 11.5z" transform="rotate(180 12 12)"/><path d="M12 11.5C9 11.5 6 10 6 7.3 6 5.6 7.4 4.5 8.8 4.9 10 5.2 10.6 6 12 7.2 13.4 6 14 5.2 15.2 4.9 16.6 4.5 18 5.6 18 7.3 18 10 15 11.5 12 11.5z" transform="rotate(270 12 12)"/></g><circle cx="12" cy="12" r="1.3" fill="#2f9a4d"/></svg>' },
};
const catFace = () => '<svg class="face cat-face" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 11.1 L4.6 -0.6 L13.5 4.3 A17 17 0 0 1 26.5 4.3 L35.4 -0.6 L34.5 11.1 A17 17 0 1 1 5.5 11.1 Z"/><path d="M17.6 20.6h4.8L20 23.6z" fill="currentColor" stroke-width="1.4"/></svg>';
const face = (k) => `<svg class="face" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="17"/>${(FACES[k] || FACES.smile).d}</svg>`;

/* ================= 저장소 ================= */
const CLOUD = (() => { try { return JSON.parse(localStorage.getItem('nneow.cloud')); } catch { return null; } })();
// 연결을 끊은 뒤에는 그동안 쓰던 캘린더(nneow.lastDb)를 그대로 보여주고, 다시 연결할 때 가져감
const LEFT = !CLOUD && !!localStorage.getItem('nneow.lastDb');
const KEY = CLOUD ? 'nneow.couple.' + CLOUD.cid : LEFT ? 'nneow.lastDb' : 'duo.store.v1';
const DEFAULT_COLORS = { schedule: '#e0707c', plan: '#f5a94a', memo: '#6dbb6d', shared: '#5b8def', proposal: '#9b7bf0' };
const PALETTE = ['#e0707c', '#ff8fb1', '#f5a94a', '#f2cf4a', '#9ccc65', '#6dbb6d', '#4fc3b0', '#5bc0eb', '#5b8def', '#8e7cf0', '#b07cc6', '#9e9e9e'];

function seed() {
  const t = new Date(); const Y = t.getFullYear(); const M = t.getMonth();
  const D = (n) => ymd(new Date(Y, M, n));
  const today = todayStr(); const now = Date.now();
  const ev = (o) => ({ id: uid(), allDay: false, shared: false, deadline: false, memo: '', startTime: '', endTime: '', type: 'schedule', createdAt: now, ...o });
  return {
    v: 1,
    users: {
      a: { name: '나', colors: { ...DEFAULT_COLORS }, font: 'wanted', theme: 'light', fs: 1 },
      b: { name: '상대', colors: { schedule: '#e0707c', plan: '#f5a94a', memo: '#6dbb6d', shared: '#ff8fb1' }, font: 'wanted', theme: 'pink', fs: 1, allowAccess: true },
    },
    events: [
      ev({ owner: 'a', title: '여행', start: D(9), end: D(11), allDay: true, shared: true, memo: '짐 미리 싸두기!', createdAt: now - 60 * HOUR }),
      ev({ owner: 'a', title: '회의', start: D(9), end: D(9), startTime: '10:00', endTime: '11:00' }),
      ev({ owner: 'a', title: '아침 운동', start: today, end: today, startTime: '07:00', endTime: '08:00', type: 'plan', doneBy: { a: true } }),
      ev({ owner: 'a', title: '팀 회의', start: today, end: today, startTime: '14:00', endTime: '15:00', memo: '발표 자료 확인' }),
      ev({ owner: 'a', title: '저녁 약속', start: today, end: today, startTime: '19:00', endTime: '21:00', shared: true, createdAt: now - 3 * HOUR }),
      ev({ owner: 'b', title: '병원 방문', start: today, end: today, startTime: '11:00', endTime: '12:00', doneBy: { b: true } }),
      ev({ owner: 'b', title: '회의', start: today, end: today, startTime: '10:00', endTime: '11:00', type: 'plan' }),
      ev({ owner: 'b', title: '기념일', start: D(23), end: D(23), allDay: true, shared: true, createdAt: now - 26 * HOUR }),
      ev({ owner: 'a', title: '보고서 제출', start: D(17), end: D(17), allDay: true, deadline: true }),
    ],
    deadlines: [{ id: uid(), owner: 'a', from: D(13), to: D(19), title: '다이어트', shared: false }],
    memos: [
      { id: uid(), owner: 'a', date: D(9), text: '이번 주말에 영화 볼까?', image: '', toPartner: true, createdAt: now - 50 * HOUR },
      { id: uid(), owner: 'b', date: D(9), text: '좋아!\n다음주도 괜찮아 :)', image: '', toPartner: true, createdAt: now - 49 * HOUR },
      { id: uid(), owner: 'a', date: D(23), text: '이번 주말에 바다 보러 갈까?', image: '', toPartner: true, createdAt: now - 2 * HOUR },
    ],
    todos: [
      { id: uid(), owner: 'a', date: today, text: '운동하기', done: true, shared: false },
      { id: uid(), owner: 'a', date: today, text: '마트 가기', done: false, shared: false },
      { id: uid(), owner: 'a', date: today, text: '보고서 작성', done: false, shared: false },
      { id: uid(), owner: 'a', date: today, text: '친구 생일 선물', done: false, shared: false },
      { id: uid(), owner: 'a', date: today, text: '청소하기', done: false, shared: false },
      { id: uid(), owner: 'b', date: today, text: '같이 장보기', done: false, shared: true },
    ],
    moods: {},
    moodLog: [],
    photos: { a: {}, b: {} },
    gallery: [], stickers: [], pokes: [], goals: [],
    notifs: [],
  };
}

function emptyDb() {
  return {
    v: 1,
    users: {
      a: { name: '나', colors: { ...DEFAULT_COLORS }, font: 'wanted', theme: 'light', fs: 1, allowAccess: false },
      b: { name: '상대', colors: { ...DEFAULT_COLORS, shared: '#ff8fb1' }, font: 'wanted', theme: 'light', fs: 1, allowAccess: false },
    },
    events: [], deadlines: [], memos: [], todos: [], moods: {}, moodLog: [], photos: { a: {}, b: {} }, notifs: [],
    gallery: [], stickers: [], pokes: [], goals: [], settings: {}, dayNotes: [], buckets: [], dateMarks: [], dateEvents: [], pins: [], routines: [], routineLog: [],
  };
}
function ensureShape(d) {
  const e = emptyDb();
  Object.keys(e).forEach((k) => { if (d[k] == null) d[k] = e[k]; });
  d.photos.a = d.photos.a || {}; d.photos.b = d.photos.b || {};
  ['a', 'b'].forEach((r) => { d.users[r] = { ...e.users[r], ...(d.users[r] || {}) }; d.users[r].colors = { ...e.users[r].colors, ...(d.users[r].colors || {}) }; });
  // 예전 '날짜별 사진'을 공유 갤러리로 옮김 (id가 같아서 두 기기에서 옮겨도 중복되지 않음)
  ['a', 'b'].forEach((r) => Object.entries(d.photos[r]).forEach(([date, o]) => {
    const id = `ph_${r}_${date}`;
    if (o && o.img && !d.gallery.some((g) => g.id === id)) d.gallery.push({ id, owner: r, date, img: o.img, src: o.src || '', caption: '', at: o.at || Date.now(), onCal: true });
  }));
  d.photos = { a: {}, b: {} };
  return d;
}
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
let db = load();
if (!db || !db.users) { db = CLOUD ? emptyDb() : seed(); }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch {
    // 휴대폰 저장 공간이 모자라면 큰 원본 사진(src)은 빼고 저장
    try { localStorage.setItem(KEY, JSON.stringify({ ...db, gallery: db.gallery.map((g) => ({ ...g, src: '' })) })); }
    catch { if (!CLOUD) toast('저장 공간이 부족해요. 사진을 일부 지워주세요.'); }
  }
  if (CLOUD && window.nneowCloud) window.nneowCloud.push(db);
}
ensureShape(db);
try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* 용량 초과 시 무시 */ }
// 정리: 지금 쓰지 않는 예전 캘린더의 기기 사본은 지움 (서버에 그대로 있고, 다시 연결하면 받아 옴)
try { Object.keys(localStorage).filter((k) => k.startsWith('nneow.couple.') && k !== KEY).forEach((k) => localStorage.removeItem(k)); } catch { /* 무시 */ }
// 정리: 안 쓰고 남은 빈 메모
if (db.memos.some((m) => m.draft && !m.text && !m.image)) db.memos = db.memos.filter((m) => !(m.draft && !m.text && !m.image));

/* 사용자: 기본은 'a'. ?as=b 로 상대방 시점 */
const params = new URLSearchParams(location.search);
const ME = CLOUD ? CLOUD.role : LEFT ? 'a' : (params.get('as') === 'b' || params.get('as') === 'a') ? params.get('as') : (sessionStorage.getItem('duo.me') || localStorage.getItem('duo.me') || 'a');
if (!CLOUD) sessionStorage.setItem('duo.me', ME);
const YOU = ME === 'a' ? 'b' : 'a';
const me = () => db.users[ME];
const you = () => db.users[YOU];

/* ================= 상태 ================= */
const S = {
  screen: 'list',
  month: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })(),
  sel: todayStr(),
  photoMode: false,
  viewPartner: false,
  rangeStart: null,
  query: '',
  memoSend: true,
  sessionFace: 'smile',
  flashFace: null,
  memoTab: 'all',
  memoPrivate: false,
  memoView: 'list',
  memoImg: '',
  placing: null,
  galFilter: 'all', // 'all' = 모든 사진(밥 제외), 'meal' = 밥
};

/* ================= 날씨 (GPS + Open-Meteo) ================= */
const WX_KEY = 'duo.wx';
let wx = (() => { try { return JSON.parse(localStorage.getItem(WX_KEY)); } catch { return null; } })();
const isRain = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
const isSnow = (c) => (c >= 71 && c <= 77) || c === 85 || c === 86;
const isWet = (c) => isRain(c) || isSnow(c);
const wxIcon = (c) => c == null ? ICON.cloud : isSnow(c) ? ICON.snow : isRain(c) ? ICON.rain : c <= 1 ? ICON.sun : ICON.cloud;
const wxText = (c) => c == null ? '' : isSnow(c) ? '눈' : isRain(c) ? '비' : c <= 1 ? '맑음' : c <= 3 ? '구름' : c <= 48 ? '흐림' : '흐림';
const dayWx = (s) => wx && wx.daily && wx.daily[s];
const rainLikely = (s) => { const d = dayWx(s); return !!(d && d.prob != null && d.prob >= 70); }; // 비 올 확률 70% 이상

function getPos() {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition((p) => res(p.coords), () => res(null), { timeout: 8000, maximumAge: 30 * 60e3 });
  });
}
async function loadWeather(force = false) {
  if (!force && wx && wx.v === 2 && Date.now() - wx.at < 30 * 60e3) return;
  const pos = await getPos();
  const lat = pos ? pos.latitude : 37.5665; const lon = pos ? pos.longitude : 126.978; // 위치 권한이 없으면 서울
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&past_days=62&forecast_days=16&timezone=auto`;
    const r = await fetch(url); if (!r.ok) throw new Error('weather');
    const j = await r.json();
    const daily = {};
    j.daily.time.forEach((t, i) => { daily[t] = { code: j.daily.weather_code[i], max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]), prob: (j.daily.precipitation_probability_max || [])[i] }; });
    wx = { v: 2, at: Date.now(), gps: !!pos, current: { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code }, daily };
    localStorage.setItem(WX_KEY, JSON.stringify(wx));
    render();
  } catch { /* 오프라인이면 캐시 유지 */ }
}

/* ================= 데이터 조회 ================= */
// 공유 일정은 누가 공유했든 '내가 설정한 공유 색'으로 (상대 앱에서는 상대가 정한 색으로)
/* 제안 일정: 상대에게도 보이지만 아직 합의 전. 보는 사람 각자의 '제안' 색으로 */
const colorOf = (ev) => (ev.proposal ? me().colors.proposal || DEFAULT_COLORS.proposal : ev.shared ? me().colors.shared : db.users[ev.owner].colors[ev.type || 'schedule']);
const covers = (ev, s) => ev.start <= s && ev.end >= s;
const isTimed = (e) => !e.allDay && e.start === e.end && e.startTime;
/* 내 캘린더: 내 일정 + 상대가 공유한 일정 / 상대 캘린더(⑤): 상대 일정 + 내가 공유한 일정 */
/* 타임 테이블에서 적은 일정(ttOnly)은 타임 테이블에만 보이고 캘린더에는 올라가지 않음 */
function visibleEvents(owner = S.viewPartner ? YOU : ME, withTt = false) {
  const other = owner === ME ? YOU : ME;
  return db.events.filter((e) => (withTt || !e.ttOnly) && (e.owner === owner || (e.owner === other && e.shared)));
}
function visibleDeadlines(owner = S.viewPartner ? YOU : ME) {
  return db.deadlines.filter((d) => d.owner === owner || d.shared);
}
const emptyDraft = (m) => m.draft && !m.text && !m.image; // 노트북에서 새로 연 빈 메모 (아직 안 씀)
const myMemos = () => db.memos.filter((m) => !m.chat && !emptyDraft(m) && (m.owner === ME || m.toPartner));
const memosOn = (s) => myMemos().filter((m) => m.date === s);
const MEMO_NOTIF = ['memo', 'note', 'bucket', 'rules'];
const memoNotifs = () => db.notifs.filter((n) => n.to === ME && MEMO_NOTIF.includes(n.type)).sort((a, b) => b.at - a.at);
const unreadMemos = () => memoNotifs().filter((n) => !n.read).length;
/* ① LIST = 오늘 일정 (내 일정 + 상대가 공유한 일정). 완료 체크는 사람마다 따로 */
const isDone = (e, who) => !!(e.doneBy && e.doneBy[who]);
/* 별표: 그날 내 리스트·하루 화면·위젯에서 맨 위로 (사람마다 따로, 날짜마다 따로) */
const pinOf = (id, who = ME, t = todayStr()) => db.pins.find((p) => p.ev === id && p.owner === who && p.date === t);
function togglePin(id, t = todayStr()) {
  const p = pinOf(id, ME, t);
  if (p) db.pins = db.pins.filter((x) => x !== p);
  else db.pins.push({ id: uid(), ev: id, owner: ME, date: t, at: Date.now() });
  db.pins = db.pins.filter((x) => x.date >= addDays(todayStr(), -7)); // 지난 별표는 정리
  save(); toast(p ? '별표를 뺐어요' : '별표했어요'); render(false, true);
}
const starFirst = (list, t) => { const pa = (e) => { const p = pinOf(e.id, ME, t); return p ? p.at : 0; }; return list.slice().sort((a, b) => (pa(b) ? 1 : 0) - (pa(a) ? 1 : 0) || pa(a) - pa(b)); };
const starMark = (id, t) => (pinOf(id, ME, t) ? `<i class="star-mark">${ICON.starF}</i>` : '');
/* 오른쪽으로 밀어서 별표 (el 자체를 옆으로 움직임) */
function swipeStar(el, onDone, max = 52, arm = 40) {
  let x0 = 0, y0 = 0, dx = 0, on = false, dead = false;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; on = false; dead = false; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (dead) return;
    const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!on) { if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { dead = true; return; } if (mx > 10 && mx > Math.abs(my)) { on = true; cancelLP(); el.classList.add('swiping'); } else return; }
    e.preventDefault(); dx = Math.max(0, Math.min(mx * .6, max));
    el.style.setProperty('--dx', dx + 'px'); el.classList.toggle('arm', dx > arm);
  }, { passive: false });
  el.addEventListener('touchend', () => {
    if (!on) return; swallowClick = true; setTimeout(() => { swallowClick = false; }, 350);
    el.classList.remove('swiping'); el.style.setProperty('--dx', '0px');
    if (dx > arm) setTimeout(onDone, 160);
  });
}
function listToday(who) {
  const t = todayStr();
  const pa = (e) => { const p = pinOf(e.id, who, t); return p ? p.at : 0; };
  return visibleEvents(who).filter((e) => covers(e, t))
    .sort((a, b) => (pa(b) ? 1 : 0) - (pa(a) ? 1 : 0) || pa(a) - pa(b) || (isTimed(a) ? 1 : 0) - (isTimed(b) ? 1 : 0) || (a.startTime || '').localeCompare(b.startTime || ''));
}
function progressOf(who) { const l = listToday(who); const done = l.filter((e) => isDone(e, who)).length; return { total: l.length, done, pct: l.length ? Math.round(done / l.length * 100) : 0 }; }
const photosOn = (s) => db.gallery.filter((g) => g.date === s && g.onCal).sort((a, b) => (a.ord ?? 1e15) - (b.ord ?? 1e15) || b.at - a.at); // 달력에 붙인 사진만, 맨 앞 = 대표
const MAX_DAY_PHOTOS = 20;
const stickerOn = (owner, s) => db.stickers.filter((x) => x.to === owner && x.date === s).sort((a, b) => b.at - a.at)[0];
const hasEventOn = (owner, s) => visibleEvents(owner).some((e) => covers(e, s));

const NOTIF_SUB = { mood: '오늘의 표정', memo: '메모', note: '메모', bucket: '버킷 리스트', date: '데이트 캘린더', rules: '규칙서', event: '공유 일정', access: '공유 일정', color: '공유 일정', deadline: '데드라인', photo: '공유 갤러리', poke: '콕 찌르기', sticker: '스티커' };
/* 휴대폰 알림 창: 가장 큰 주요 알림 = 제목, 부가 설명 = 내용 */
function notifParts(type, text, extra = {}) {
  if (extra.alert === 'sos') return { title: 'SOS!', body: `${me().name}에게 지금 ${you().name}가 필요해요` };
  if (extra.alert === 'heart') return { title: '🖤', body: `${me().name}가 하트를 보냈어요` };
  const i = text.indexOf(': ');
  if (i > 0) return { title: text.slice(0, i), body: text.slice(i + 2) };
  return { title: text, body: NOTIF_SUB[type] || 'nneow' };
}
function notify(type, text, extra = {}) {
  db.notifs.push({ id: uid(), to: YOU, from: ME, type, text, ...notifParts(type, text, extra), at: Date.now(), read: false, ...extra });
  if (db.notifs.length > 200) db.notifs = db.notifs.slice(-200);
}

/* ================= 표정 ================= */
function refreshSessionFace(markSeen) {
  const m = db.moods[YOU];
  if (m && Date.now() - m.at < HOUR && (!m.seenAt || S.sessionFaceAt === m.at)) {
    S.sessionFace = m.face; S.sessionFaceAt = m.at;
    if (markSeen && !m.seenAt) { m.seenAt = Date.now(); save(); }
  } else {
    S.sessionFace = 'smile'; S.sessionFaceAt = null;
  }
}
refreshSessionFace(false); // 달력에 실제로 표시될 때 '봤음'으로 기록 (after.month)
setInterval(() => { // 1시간이 지나면 스마일로 초기화
  const before = S.sessionFace; refreshSessionFace(false);
  if (before !== S.sessionFace && S.screen === 'month') render();
}, 30e3);

const SOS_FACES = ['cry', 'sick', 'angry'];
const moodAlert = (k) => (SOS_FACES.includes(k) ? 'sos' : k === 'kiss' ? 'heart' : '');
const BLACK_HEART = '<svg class="bh" viewBox="0 0 24 24"><path d="M12 21s-8.2-5-8.2-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.2 2.8C20.2 16 12 21 12 21z" fill="#111"/></svg>';
function sendMood(k) {
  const al = moodAlert(k);
  db.moods[ME] = { face: k, at: Date.now(), seenAt: null, ...(al ? { alert: al, alertSeen: false } : {}) };
  db.moodLog.push({ id: uid(), owner: ME, face: k, at: Date.now() });
  notify('mood', al === 'sos' ? 'SOS!' : al === 'heart' ? '🖤' : `${me().name}의 오늘 표정: ${FACES[k].label}`, al ? { alert: al } : { face: k });
  save();
  S.flashFace = k; render();
  toastHTML(`${face(k)}<span>오늘의 표정을 ${esc(you().name)}에게 보냈어요</span>`, 'one');
  setTimeout(() => { S.flashFace = null; if (S.screen === 'month') render(); }, 2200);
}

/* ================= 토스트 / 알림 ================= */
let toastTimer;
function toastHTML(html, cls = '') {
  const t = $('#toast'); t.innerHTML = html; t.className = cls; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}
const toast = (s) => toastHTML(esc(s));

const notifOff = () => localStorage.getItem('nneow.notifOff') === '1';
const nTitle = (n) => n.title || (n.text.includes(': ') ? n.text.slice(0, n.text.indexOf(': ')) : n.text);
const nBody = (n) => (n.title ? n.body || '' : n.text.includes(': ') ? n.text.slice(n.text.indexOf(': ') + 2) : NOTIF_SUB[n.type] || 'nneow');
function systemNotify(n) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || notifOff()) return;
  if (document.visibilityState === 'visible') return; // 화면을 보고 있으면 앱 안의 알림 카드로
  const opt = { body: nBody(n), icon: 'assets/icons/icon-192.png', badge: 'assets/icons/cat-box.png', tag: n.id, data: { id: n.id } };
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(nTitle(n), { ...opt, actions: [{ action: 'ok', title: '확인' }, { action: 'no', title: '취소' }] }));
    } else new Notification(nTitle(n), opt);
  } catch { /* 무시 */ }
}
/* 앱 안 알림 카드: 고양이 · 제목 · 내용 · 확인 / 취소 */
let nbarTimer;
const NOTIF_GO = { memo: 'memo', note: 'memo', bucket: 'memo', rules: 'rules', date: 'month', photo: 'gallery', event: 'month', access: 'month', color: 'month', deadline: 'month', mood: 'month', sticker: 'month' };
function notifCard(n) {
  let el = $('#nbar'); if (!el) { el = document.createElement('div'); el.id = 'nbar'; document.body.appendChild(el); }
  el.innerHTML = `<div class="nb-card"><span class="nb-cat" aria-hidden="true"></span><div class="nb-main"><b class="nb-t">${n.face ? face(n.face) : ''}${esc(nTitle(n))}</b><p class="nb-b">${esc(nBody(n))}</p>
    <div class="nb-btns"><button class="nb-ok" data-nb="ok">확인</button><button class="nb-no" data-nb="no">취소</button></div></div></div>`;
  el.classList.add('show');
  const hide = () => { el.classList.remove('show'); clearTimeout(nbarTimer); };
  el.onclick = (e) => {
    const b = e.target.closest('[data-nb]'); if (!b) return;
    hide();
    if (b.dataset.nb === 'ok') { const x = db.notifs.find((y) => y.id === n.id); if (x && !x.read) { x.read = true; save(); } const sc = NOTIF_GO[n.type]; if (n.type === 'date') { S.dateFilter = true; S.viewPartner = false; S.photoMode = false; } if (sc && !$('.overlay')) { const tab = n.type === 'bucket' ? 'bucket' : 'all'; if (S.screen !== sc) go(sc, sc === 'memo' ? { memoTab: tab } : {}); else if (sc === 'memo' && S.memoTab !== tab) { S.memoTab = tab; render(true); } } }
  };
  clearTimeout(nbarTimer); nbarTimer = setTimeout(hide, 6000);
}

/* 다른 탭(상대방)에서 바뀐 내용 실시간 반영 */
function applyRemote(next, persist) {
  if (!next || !next.users) return;
  const prevIds = new Set(db.notifs.map((n) => n.id));
  db = ensureShape(next);
  if (persist) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* 용량 초과 시 캐시 생략 */ } }
  const fresh = db.notifs.filter((n) => n.to === ME && !prevIds.has(n.id) && Date.now() - n.at < 5 * 60e3).slice(-3);
  fresh.forEach((n) => {
    if (!wantNotif(n)) return; // 알림 설정에서 끈 것
    if (n.alert) { systemNotify(n); return; } // SOS!·하트는 큰 알림으로만
    if (n.type !== 'poke') notifCard(n);
    systemNotify(n);
  });
  const pm = db.moods[YOU]; // 상대가 바꾼 표정을 아직 못 봤다면 (1시간 이내) 지금 보여줌
  if (pm && !pm.seenAt && Date.now() - pm.at < HOUR && S.sessionFaceAt !== pm.at) { S.sessionFaceAt = null; refreshSessionFace(false); bumpSmile = true; }
  applyPrefs();
  if ($('.overlay') || (S.screen === 'rules' && document.activeElement && document.activeElement.id === 'rules-text')) renderQuiet = true;
  else { render(false, true); showPokes(); }
}
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  applyRemote(load(), false);
});
let bumpSmile = false; let renderQuiet = false;

/* ================= 환경 설정 반영 ================= */
const FONTS = {
  wanted: { label: 'Wanted Sans', css: '"Wanted Sans Variable", "Wanted Sans", -apple-system, "Apple SD Gothic Neo", sans-serif' },
  busan: { label: '부산단디명조', css: '"BusanDandiMyeongjoL", "Nanum Myeongjo", "AppleMyungjo", serif' },
  ttobak: { label: '피플퍼스트 또박', css: '"PeoplefirstNeatLoud", "Apple SD Gothic Neo", sans-serif' },
  himchan: { label: '인천교육힘찬', css: '"IncheonHimchan", "Apple SD Gothic Neo", sans-serif' },
};
const THEMES = { light: '화이트', pink: '핑크', cream: '크림', dark: '다크' };
const SIZES = { 0.8: '아주 작게', 0.9: '작게', 1: '보통', 1.1: '크게' };
const optEntries = (o) => (o === SIZES ? Object.entries(o).sort((a, b) => a[0] - b[0]) : Object.entries(o)); // 글자 크기는 작은 것부터
function applyPrefs() {
  const u = me();
  const root = document.documentElement;
  root.dataset.theme = u.theme || 'light';
  root.style.setProperty('--font', (FONTS[u.font] || FONTS.wanted).css);
  root.style.setProperty('--fs', u.fs || 1);
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]').setAttribute('content', bg || '#ffffff');
}
applyPrefs();

/* ================= 네비게이션 ================= */
function go(screen, opts = {}) {
  closePop();
  if (screen === 'memo' && !('memoTab' in opts)) S.memoTab = 'all';
  Object.assign(S, opts);
  S.screen = screen;
  history.pushState({ screen, sel: S.sel, memoId: S.memoId, photoId: S.photoId, diaryDate: S.diaryDate }, '');
  render(true);
}
function back() { history.back(); }
window.addEventListener('popstate', (e) => {
  closeSheet();
  const st = e.state || { screen: 'list' };
  S.screen = st.screen; if (st.sel) S.sel = st.sel; if (st.memoId) S.memoId = st.memoId; if (st.photoId) S.photoId = st.photoId; if (st.diaryDate) S.diaryDate = st.diaryDate;
  S.rangeStart = null; S.rangeEnd = null;
  render(true);
});
history.replaceState({ screen: 'list' }, '');

/* ================= 렌더 ================= */
const app = $('#app');
function render(scrollTop, keepInput) {
  let keep = null;
  const ae = document.activeElement;
  if (keepInput && ae && app.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) {
    const f = ae.closest('[data-form]');
    keep = { sel: ae.id ? '#' + ae.id : f ? `[data-form="${f.dataset.form}"] [name="${ae.name}"]` : null, v: ae.value };
  }
  const sc = keepInput && $('.scroll', app); const top = sc ? sc.scrollTop : 0;
  const fn = SCREENS[S.screen] || SCREENS.list;
  const dk = typeof deskKind === 'function' && deskKind();
  document.documentElement.classList.toggle('desk', !!dk);
  if (dk) deskRender(dk, scrollTop);
  else { app.innerHTML = fn(); after[S.screen] && after[S.screen](scrollTop); }
  try { sessionStorage.setItem('nneow.nav', JSON.stringify({ screen: S.screen, sel: S.sel, memoId: S.memoId, photoId: S.photoId, month: S.month, viewPartner: S.viewPartner, photoMode: S.photoMode, memoTab: S.memoTab, diaryDate: S.diaryDate, weekStart: S.weekStart, galFilter: S.galFilter })); } catch { /* 무시 */ }
  if (keepInput && S.screen !== 'inbox' && S.screen !== 'memo') { const n = $('.scroll', app); if (n) n.scrollTop = top; }
  if (keep && keep.sel) { const n = $(keep.sel); if (n) { n.value = keep.v; n.focus(); } }
}

const topbar = (title, right = '', sm = '') => `
  <header class="topbar">
    <button class="icon-btn" data-act="back" aria-label="뒤로">${ICON.left}</button>
    <h1>${sm ? `<small class="tb-sm">${sm}</small>` : ''}${title}</h1>
    <div>${right}</div>
  </header>`;

const SCREENS = {};
const after = {};

/* ---------- ① LIST ---------- */
SCREENS.list = () => {
  const t = todayStr();
  const pv = !!(S.viewPartner && typeof deskKind === 'function' && deskKind()); // 노트북 · 상대 캘린더: 상대의 오늘 (볼 수만)
  const W = pv ? YOU : ME;
  const items = listToday(W);
  const cur = wx && wx.current; const wet = cur && isWet(cur.code);
  return `
  <section class="screen list-screen">
    <div class="list-date">${pv ? `${esc(you().name)}의 오늘 · ` : ''}${fmtFull(t)}</div>
    <div class="list-title-row">
      <button class="list-title" data-act="toMonth">LIST</button>
      <span class="wx ${wet ? 'wet' : ''}">${cur ? `${wxIcon(cur.code)} ${cur.temp}°C` : `${ICON.cloud} --°C`}</span>
    </div>
    ${connBanner()}
    <div class="scroll" id="list-scroll">
      <ul class="todo-list">
        ${items.length ? items.map((e) => { const done = isDone(e, W); if (pv) return `
          <li class="todo ${done ? 'done' : ''} ro"><span class="chk ${done ? 'on' : ''}">${done ? ICON.check : ''}</span><span class="txt">${esc(e.title)}</span>
            <span class="todo-when">${isTimed(e) ? `${timeLabel(e.startTime)}${e.endTime ? ` – ${timeLabel(e.endTime)}` : ''}` : '하루 종일'}</span>${e.shared ? '<span class="tag">함께</span>' : ''}</li>`; return `
          <li class="todo sw ${done ? 'done' : ''} ${e.quick ? 'quick' : ''} ${pinOf(e.id) ? 'pinned' : ''}" data-pin="${e.id}" ${e.owner === ME ? `data-lp="todoEdit" data-id="${e.id}"` : ''}>
            <span class="sw-bg" aria-label="${pinOf(e.id) ? '별표 빼기' : '별표'}">${ICON.starF}</span>
            ${e.quick
              ? `<button class="tri ${done ? 'on' : ''}" data-act="toggleDone" data-id="${e.id}" aria-label="완료"><svg viewBox="0 0 24 24"><path d="M5 2.5v21l18-10.5z"/></svg></button>`
              : `<button class="chk ${done ? 'on' : ''}" data-act="toggleDone" data-id="${e.id}" aria-label="완료">${done ? ICON.check : ''}</button>`}
            <span class="txt">${esc(e.title)}</span>
            <span class="todo-when">${isTimed(e) ? `${timeLabel(e.startTime)}${e.endTime ? ` – ${timeLabel(e.endTime)}` : ''}` : e.start !== e.end ? `${parse(e.start).getDate()}–${parse(e.end).getDate()}일` : '하루 종일'}${e.deadline ? ' <span class="dl-tri"></span>' : ''}</span>
            ${e.owner !== ME ? `<span class="tag">${esc(you().name)}</span>` : e.shared ? '<span class="tag">함께</span>' : ''}
          </li>`; }).join('') : (S.quickAdd ? '' : '<li class="empty">오늘은 일정이 없어요<br/>빈 곳을 누르면 바로 적을 수 있어요</li>')}
        ${S.quickAdd ? `<li class="todo quick"><span class="tri"><svg viewBox="0 0 24 24"><path d="M5 2.5v21l18-10.5z"/></svg></span>
          <form data-form="quickAdd" class="quick-form"><input name="text" id="quick-input" placeholder="오늘 할 일" autocomplete="off" enterkeyhint="enter" />
            <div class="qt-row"><label class="qt"><span>시작</span><input name="time" type="time" aria-label="시작 시간" /></label><em>–</em><label class="qt"><span>끝</span><input name="time2" type="time" aria-label="끝 시간" /></label>
            <button type="button" class="quick-dl ${S.quickDeadline ? 'on' : ''}" data-act="quickDl" aria-label="데드라인"><span class="dl-tri"></span></button>
            <button type="submit" class="chk quick-save" aria-label="저장">${ICON.check}</button></div></form></li>` : ''}
      </ul>
      <div class="list-space"></div>
    </div>
  </section>`;
};

/* ---------- WEEKLY (□ 꾹): 이번 주 목표 + 이번 주에 해야 했던 일정 ---------- */
const weekOf = (s) => addDays(s, -parse(s).getDay()); // 그 주 일요일
SCREENS.goals = () => { // 예전 WEEKLY(이번 주 목표) — 지금은 안 씀
  const ws = S.weekStart || weekOf(todayStr()); const we = addDays(ws, 6);
  const goals = db.goals.filter((g) => g.owner === ME && g.week === ws).sort((a, b) => a.createdAt - b.createdAt);
  const done = goals.filter((g) => isDone(g, ME)).length; const total = goals.length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const d0 = parse(ws), d1 = parse(we);
  const thisWeek = ws === weekOf(todayStr());
  const tri = (on) => `<svg viewBox="0 0 24 24"><path d="M5 2.5v21l18-10.5z"/></svg>`;
  return `
  <section class="screen list-screen">
    <div class="list-date week-nav"><button data-act="weekPrev" aria-label="지난주">${ICON.left}</button><span>${d0.getMonth() + 1}월 ${d0.getDate()}일 – ${d1.getMonth() + 1}월 ${d1.getDate()}일${thisWeek ? ' · 이번 주' : ''}</span><button data-act="weekNext" aria-label="다음 주">${ICON.right}</button></div>
    <div class="list-title-row">
      <button class="list-title" data-act="toMonth">WEEKLY</button>
      <span class="wk-pct">${total ? `${pct}% 달성` : ''}</span>
    </div>
    <div class="scroll" id="list-scroll">
      <div class="wk-sec">이번 주 목표</div>
      <ul class="todo-list">
        ${goals.map((g) => { const on = isDone(g, ME); return `<li class="todo quick ${on ? 'done' : ''}" data-lp="goal" data-id="${g.id}">
          <button class="tri ${on ? 'on' : ''}" data-act="toggleGoal" data-id="${g.id}" aria-label="달성">${tri(on)}</button><span class="txt">${esc(g.text)}</span></li>`; }).join('')}
        ${S.quickAdd ? `<li class="todo quick"><span class="tri">${tri()}</span><form data-form="goalAdd" class="quick-form one-line"><input name="text" id="quick-input" placeholder="이번 주 목표" autocomplete="off" enterkeyhint="done" /><button type="submit" class="chk quick-save" aria-label="저장">${ICON.check}</button></form></li>`
          : (goals.length ? '' : '<li class="empty">빈 곳을 누르면 이번 주 목표를 적을 수 있어요</li>')}
      </ul>
      <div class="list-space"></div>
    </div>
  </section>`;
};
/* ---------- WEEKLY (□ 꾹): 이번 주 시간표 ---------- */
const WK_ROW = 44;
SCREENS.weekly = () => {
  const ws = S.weekStart || weekOf(todayStr()); const t = todayStr();
  const days = [...Array(7)].map((_, i) => addDays(ws, i));
  const d0 = parse(ws), d1 = parse(days[6]);
  const title = `${d0.getMonth() + 1}월 ${d0.getDate()}일 – ${d1.getMonth() + 1}월 ${d1.getDate()}일`;
  const evs = visibleEvents();
  const head = days.map((d, i) => `<span class="wk-wd ${i === 0 ? 'sun' : ''} ${d === t ? 'today' : ''}"><b>${WD[i]}</b><em>${parse(d).getDate()}</em></span>`).join('');
  const ad = days.map((d) => `<div class="wk-ad" data-act="wkDay" data-date="${d}">${starFirst(evs.filter((e) => !isTimed(e) && covers(e, d)), d)
    .map((e) => `<button class="chip evc" style="--c:${colorOf(e)}" data-act="openEvent" data-id="${e.id}">${esc(e.title)}</button>`).join('')}</div>`).join('');
  let hours = '';
  for (let h = 0; h < 24; h++) hours += `<div class="hour wk"><div class="lbl">${hourLabel(h)}</div>${days.map((d) => `<div class="slot" data-act="wkSlot" data-date="${d}" data-hour="${h}"></div>`).join('')}</div>`;
  const blocks = days.map((d, i) => layoutTimed(evs.filter((e) => isTimed(e) && covers(e, d)), 60, true).map((g) => {
    const sub = g.e.owner !== ME ? esc(db.users[g.e.owner].name) : g.e.shared ? '함께' : '';
    return `<button class="ev wk-ev" data-act="openEvent" data-id="${g.e.id}" style="--c:${colorOf(g.e)};top:${g.s / 60 * WK_ROW + 2}px;height:${(g.f - g.s) / 60 * WK_ROW - 4}px;left:calc(${i} * 100% / 7 + ${g.col} * 100% / 7 / ${g.n} + 2px);width:calc(100% / 7 / ${g.n} - 4px)">
      <span class="ev-t">${esc(g.e.title)}</span>${sub && (g.f - g.s) >= 90 ? `<small>${sub}</small>` : ''}</button>`;
  }).join('')).join('');
  const ti = days.indexOf(t); const now = new Date();
  const nowLine = ti >= 0 ? `<div class="wk-now" style="top:${(now.getHours() * 60 + now.getMinutes()) / 60 * WK_ROW}px;left:calc(${ti} * 100% / 7)"></div>` : '';
  return `
  <section class="screen wk-screen">
    ${typeof deskKind === 'function' && deskKind()
      ? topbar(`WEEKLY<span class="wk-range"><button data-act="weekPrev" aria-label="지난주">${ICON.left}</button><span data-act="weekNow">${title}</span><button data-act="weekNext" aria-label="다음 주">${ICON.right}</button></span>`, '<button class="dk-plus" data-act="newEvent" aria-label="새 일정">＋</button>', '이번 주')
      : topbar(`<span class="wk-title"><button data-act="weekPrev" aria-label="지난주">${ICON.left}</button><span data-act="weekNow">${title}</span><button data-act="weekNext" aria-label="다음 주">${ICON.right}</button></span>`)}
    <div class="wk-grid wk-head"><span></span>${head}</div>
    <div class="wk-grid wk-adrow"><span class="wk-catcell"></span>${ad}</div>
    <div class="scroll" id="wk-scroll"><div class="timeline">${hours}<div class="ev-layer wk">${blocks}${nowLine}</div></div></div>
  </section>`;
};
after.weekly = (fresh) => {
  fitBars(app, '.wk-ad .chip');
  const sc = $('#wk-scroll');
  if (fresh) { // 이번 주 가장 이른 일정이 보이게 (없으면 오전 8시)
    const ws = S.weekStart || weekOf(todayStr()); const ds = [...Array(7)].map((_, i) => addDays(ws, i));
    const ts = visibleEvents().filter((e) => isTimed(e) && ds.some((d) => covers(e, d))).map((e) => toMin(e.startTime) / 60);
    sc.scrollTop = Math.floor(Math.min(ts.length ? Math.min(...ts) : 8, 8)) * WK_ROW; // 그 시간 줄이 맨 위에 딱 붙게
  }
  let x0 = 0, y0 = 0; // 좌우로 밀면 지난주 / 다음 주
  sc.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  sc.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 300); (dx < 0 ? actions.weekNext : actions.weekPrev)(); }
  });
};
/* ---------- 아래 바 (달력 · 타임 테이블 공용) ---------- */
function bottomBar() {
  const unread = unreadMemos();
  return `<nav class="bottombar">
      <button class="${S.screen === 'memo' ? 'on' : ''}" data-act="toMemo" data-lp="square" aria-label="메모">${ICON.nbMemo}${unread ? `<span class="badge">${unread > 99 ? '99+' : unread}</span>` : ''}</button>
      <button data-act="toTimetable" data-lp="routine" aria-label="타임 테이블">${ICON.nbTable}</button>
      <button class="${S.viewPartner ? 'on' : ''}" data-act="togglePartner" data-lp="toList" aria-label="${S.viewPartner ? '내 캘린더로' : `${esc(you().name)} 캘린더로`}">${ICON.nbCat}</button>
      <button class="${S.screen === 'gallery' ? 'on' : ''}" data-act="toGallery" data-lp="bars" aria-label="갤러리">${ICON.nbPhoto}</button>
      <button data-act="toSettings" data-lp="circle" aria-label="설정">${ICON.nbSet}</button>
    </nav>`;
}

/* ---------- 타임 테이블 (두 번째 버튼): 하루 24시간 × 10분 칸 + 고정 루틴 ---------- */
const RT_COLOR = '#3fb68b';
const RT_COLORS = [RT_COLOR, '#5b8def', '#ff8fb1', '#f5a94a', '#9b7bf0', '#111111']; // 루틴 색은 설정에서 고름
const HL_COLORS = ['#ffd43b', '#8ce99a', '#ff8fb1', '#74c0fc', '#ffa94d', '#b197fc']; // 타임 테이블 형광펜 색 (노랑·초록·분홍·파랑·주황·보라)
const hlRow = (cur) => `<div class="field hl-field"><label>타임 테이블 색</label><div class="rt-colors hl-pick"><button type="button" class="hl-none ${cur ? '' : 'on'}" data-c="" aria-label="기본 색">${ICON.x}</button>${HL_COLORS.map((c) => `<button type="button" class="${c === cur ? 'on' : ''}" style="background:${c}" data-c="${c}" aria-label="형광펜 색 ${c}"></button>`).join('')}</div></div>`;
const rtColor = (who = ME) => db.users[who].routineColor || RT_COLOR;
const rtDaysLabel = (d) => d.length === 7 ? '매일' : d.join() === '1,2,3,4,5' ? '평일' : d.join() === '0,6' ? '주말' : d.map((i) => WD[i]).join(' ');
const rtOn = (r, d) => d >= r.since && r.days.includes(parse(d).getDay()) && !(r.until && d > r.until);
const rtLog = (r, d) => db.routineLog.find((x) => x.rid === r.id && x.date === d);
const ttOwner = () => (S.viewPartner ? YOU : ME);
const hm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const hmLabel = (t) => { const m = toMin(t); const h = Math.floor(m / 60) % 24; return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad(m % 60)}`; };
/* 한 블록을 시간 줄마다 나눔: 줄 번호(1~24, 0시는 24), 시작 칸, 끝 칸(10분 = 1칸) */
function ttSegs(a, b) {
  const out = []; let cur = a;
  while (cur < b) { const h = Math.floor(cur / 60); const seg = Math.min(b, (h + 1) * 60); out.push({ row: h % 24 === 0 ? 24 : h % 24, x0: (cur % 60) / 10, x1: (seg - h * 60) / 10 }); cur = seg; }
  return out;
}
const TT_ROW = 52;
SCREENS.timetable = () => {
  const d = S.ttDate || todayStr(); const who = ttOwner();
  const evs = visibleEvents(undefined, true).filter((e) => isTimed(e) && covers(e, d));
  const rts = who === ME ? db.routines.filter((r) => r.owner === ME && rtOn(r, d)) : []; // 루틴은 나만 봄
  let rows = '';
  for (let h = 1; h <= 24; h++) rows += `<div class="tt-r ${h > 12 ? 'pm' : ''}"><b>${pad(h)}</b>${[0, 1, 2, 3, 4, 5].map((c) => `<i data-act="ttCell" data-m="${(h % 24) * 60 + c * 10}"></i>`).join('')}</div>`;
  // 일정과 루틴을 한데 모아, 시간이 겹치면 한 줄을 위아래로 나눠 씀
  const items = [
    ...evs.map((e) => { const a = e.start < d ? 0 : Math.floor(toMin(e.startTime) / 5) * 5; return { a, b: e.end > d ? 1440 : Math.max(Math.ceil(toMin(e.endTime || e.startTime) / 5) * 5, a + 10), cls: `tev${pinOf(e.id, ME, d) ? ' pinned' : ''}`, style: `--c:${e.ttColor || colorOf(e)}`, label: `${pinOf(e.id, ME, d) ? `<i class="star-mark">${ICON.starF}</i>` : ''}${esc(e.title)}`, act: 'openEvent', id: e.id }; }),
    ...rts.map((r) => { const st = (rtLog(r, d) || {}).status;
      return { a: toMin(r.start), b: toMin(r.end), cls: `rt ${st || ''}`, style: `--c:${r.color || rtColor(who)}`, label: `${st === 'done' ? ICON.check : st === 'skip' ? '' : ICON.repeat}${esc(r.title)}`, act: 'ttRoutine', id: r.id }; }),
  ].sort((x, y) => x.a - y.a || y.b - x.b);
  const lanes = []; let grp = [], gEnd = -1;
  const flush = () => { const n = Math.max(1, ...grp.map((g) => g.col + 1)); grp.forEach((g) => { g.n = n; }); grp = []; lanes.length = 0; };
  items.forEach((it) => { if (it.a >= gEnd && grp.length) flush(); let c = lanes.findIndex((e) => e <= it.a); if (c === -1) { c = lanes.length; lanes.push(0); } lanes[c] = it.b; it.col = c; grp.push(it); gEnd = Math.max(gEnd, it.b); });
  if (grp.length) flush();
  const blocks = items.map((it) => ttSegs(it.a, it.b).map((sg, k) => `<button class="tt-b ${it.cls}${it.n > 1 ? ' split' : ''}${S.ttMemo === it.id ? ' dk-pick' : ''}" data-act="${it.act}" data-id="${it.id}"${it.act === 'openEvent' && typeof deskKind === 'function' && deskKind() === 'tt' ? ' data-lp="ttMemo"' : ''} style="--row:${sg.row};--x0:${sg.x0};--x1:${sg.x1};--col:${it.col};--n:${it.n};${it.style}">${k === 0 ? it.label : ''}</button>`).join('')).join('');
  let now = '';
  if (d === todayStr()) { const n = new Date(); const m = n.getHours() * 60 + n.getMinutes(); const s = ttSegs(m, m + 1)[0]; now = `<div class="tt-now" style="--row:${s.row};--x:${(m % 60) / 10}"></div>`; }
  return `
  <section class="screen tt-screen">
    ${typeof deskKind === 'function' && deskKind() === 'cal' ? '' /* 노트북 달력 옆 칸: 고른 날은 달력에 보이니 머리줄 없음 */ : topbar(`<span class="wk-title"><button data-act="ttPrev" aria-label="어제">${ICON.left}</button><span data-act="ttToday">${fmtDate(d)}</span><button data-act="ttNext" aria-label="내일">${ICON.right}</button></span>`,
      typeof deskKind === 'function' && deskKind() === 'tt' && !S.viewPartner ? '<button class="dk-plus" data-act="ttNewEvent" aria-label="새 일정">＋</button>' : '',
      typeof deskKind === 'function' && deskKind() === 'tt' ? '타임테이블 · 일정을 꾹 누르면 메모가 옆에 열려요' : '')}
    <div class="scroll tt-scroll" id="tt-scroll"><div class="tt-grid" id="tt-grid">
      <div class="tt-r head"><b></b>${[10, 20, 30, 40, 50, 60].map((x) => `<i>${x}</i>`).join('')}</div>
      ${rows}
      <div class="tt-lay">${blocks}${now}</div>
    </div></div>
    ${bottomBar()}
  </section>`;
};
after.timetable = (fresh) => {
  const g = $('#tt-scroll');
  if (fresh) { const d = S.ttDate || todayStr(); const ms = [...visibleEvents(undefined, true).filter((e) => isTimed(e) && covers(e, d) && e.start === d).map((e) => toMin(e.startTime)), ...db.routines.filter((r) => r.owner === ME && ttOwner() === ME && rtOn(r, d)).map((r) => toMin(r.start))]; const h = d === todayStr() ? new Date().getHours() - 1 : ms.length ? Math.floor(Math.min(...ms) / 60) : 7; g.scrollTop = Math.max(0, Math.min(h, 23) - 1) * TT_ROW; } // 그 시간 줄이 맨 위에 let x0 = 0, y0 = 0; // 좌우로 밀면 어제 / 내일
  // 좌우로 밀어도 날짜는 넘어가지 않음 (‹ › 로만)

  // 일정 블록을 오른쪽으로 밀면 그날 별표 (LIST 맨 위로)
  if (ttOwner() === ME) $$('.tt-b.tev', g).forEach((b) => swipeStar(b, () => togglePin(b.dataset.id, S.ttDate || todayStr())));
  // 루틴 블록을 오른쪽으로 밀면 수행 (한 번 더 밀면 수행 취소)
  if (ttOwner() === ME) $$('.tt-b.rt', g).forEach((b) => swipeStar(b, () => {
    const r = db.routines.find((x) => x.id === b.dataset.id); if (!r) return; const d = S.ttDate || todayStr(); const lg = rtLog(r, d); const was = lg && lg.status === 'done';
    db.routineLog = db.routineLog.filter((x) => !(x.rid === r.id && x.date === d));
    if (!was) db.routineLog.push({ id: uid(), rid: r.id, owner: ME, date: d, status: 'done', at: Date.now() });
    save(); toast(was ? '수행을 취소했어요' : `${r.title} 수행!`); render(false, true);
  }));
  /* 빈 칸을 잠깐 누르고 있다가 끌면 그 시간만큼 칠해지고, 손을 떼면 바로 이름만 적는 창 */
  const grid = $('#tt-grid'), lay = $('.tt-lay', grid); let timer = null, drag = null, sx = 0, sy = 0, auto = null, lastY = 0;
  const cellAt = (x, y) => { const r = lay.getBoundingClientRect(); const col = Math.max(0, Math.min(11, Math.floor((x - r.left) / (r.width / 12)))); /* 5분 단위 */ const row = Math.max(0, Math.min(23, Math.floor((y - r.top) / TT_ROW))); return (row + 1) * 60 + col * 5; };
  const range = () => { let a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b) + 5; if (a >= 1440) { a -= 1440; b -= 1440; } else b = Math.min(b, 1440); return [a, b]; };
  const paint = () => { const [a, b] = range(); lay.querySelectorAll('.tt-sel').forEach((n) => n.remove());
    lay.insertAdjacentHTML('beforeend', ttSegs(a, b).map((sg) => `<div class="tt-sel" style="--row:${sg.row};--x0:${sg.x0};--x1:${sg.x1}"></div>`).join('') + `<div class="tt-sel-t" style="--row:${ttSegs(a, b)[0].row};--x0:${ttSegs(a, b)[0].x0}">${hm(a)} – ${hm(b)}</div>`); };
  const stop = () => { clearTimeout(timer); timer = null; clearInterval(auto); auto = null; };
  grid.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.tt-r:not(.head) i') || ttOwner() !== ME) return;
    sx = e.clientX; sy = e.clientY; lastY = sy; stop();
    timer = setTimeout(() => { timer = null; drag = { a: cellAt(sx, sy), b: cellAt(sx, sy) }; g.classList.add('dragging'); if (navigator.vibrate) navigator.vibrate(8); paint();
      auto = setInterval(() => { if (!drag) return; const r = g.getBoundingClientRect(); const v = lastY < r.top + 50 ? -8 : lastY > r.bottom - 50 ? 8 : 0; if (v) { g.scrollTop += v; drag.b = cellAt(drag.x || sx, lastY); paint(); } }, 16); }, 220);
  });
  grid.addEventListener('pointermove', (e) => {
    if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) stop(); // 그냥 스크롤
    if (!drag) return; lastY = e.clientY; drag.x = e.clientX; const m = cellAt(e.clientX, e.clientY); if (m !== drag.b) { drag.b = m; paint(); }
  });
  g.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false }); // 끄는 동안 화면이 움직이지 않게
  const end = () => { stop(); if (!drag) return; const [a, b] = range(); drag = null; g.classList.remove('dragging');
    swallowClick = true; setTimeout(() => { swallowClick = false; }, 350);
    setTimeout(() => { lay.querySelectorAll('.tt-sel, .tt-sel-t').forEach((n) => n.remove()); }, 400);
    routineEditSheet(null, a, false, b); };
  grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', () => { stop(); if (drag) { drag = null; g.classList.remove('dragging'); lay.querySelectorAll('.tt-sel, .tt-sel-t').forEach((n) => n.remove()); } });
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
};
/* 루틴 누르기 → 수행했어요 / 건너뛰기 */
function routineSheet(r, d) {
  const lg = rtLog(r, d); const mine = r.owner === ME;
  openSheet(`<div class="sheet-head"><span></span><h3>${esc(r.title)}</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <p class="rt-sub">${rtDaysLabel(r.days)} · ${hmLabel(r.start)} – ${hmLabel(r.end)} · 고정 루틴${lg ? ` · <b>${lg.status === 'done' ? '수행함' : '건너뜀'}</b>` : ''}</p>
    ${mine ? `${lg && lg.status === 'done' ? '<button class="btn block ghost" data-act="rtUndo">수행 취소</button>' : `<button class="btn block rt-do" style="background:${rtColor()}" data-act="rtDone">수행했어요</button>`}
    <div class="rt-row">${lg && lg.status === 'skip' ? '<button class="btn ghost" data-act="rtUndo">건너뛰기 취소</button>' : '<button class="btn ghost" data-act="rtSkip">오늘은 건너뛰기</button>'}<button class="btn ghost" data-act="rtEdit">루틴 고치기</button></div>`
    : `<p class="rt-sub">${esc(you().name)}의 루틴이에요</p>`}`);
  const set = (status) => { db.routineLog = db.routineLog.filter((x) => !(x.rid === r.id && x.date === d)); if (status) db.routineLog.push({ id: uid(), rid: r.id, owner: ME, date: d, status, at: Date.now() }); save(); closeSheet(); render(false, true); };
  actions.rtDone = () => set('done'); actions.rtSkip = () => set('skip'); actions.rtUndo = () => set(null);
  actions.rtEdit = () => routineEditSheet(r);
}
/* 루틴 만들기 · 고치기 */
function routineEditSheet(r, start, asRoutine = true, end) {
  const isNew = !r; let fixed = !isNew || asRoutine; const cur = r || { title: '', start: hm(start || 420), end: hm(end || Math.min((start || 420) + 30, 1440)), days: [0, 1, 2, 3, 4, 5, 6] };
  let days = [...cur.days]; let hl = cur.color || '';
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3 id="rt-h">${isNew ? (fixed ? '고정 루틴 추가' : '새 일정') : '루틴 고치기'}</h3><button class="icon-btn" data-act="rtSave">${ICON.check}</button></div>
    <div class="field"><label>이름</label><input id="rt-title" maxlength="20" value="${esc(cur.title)}" placeholder="${fixed ? '예: 기상 스트레칭' : '무엇을 하나요?'}" enterkeyhint="done" /></div>
    <div class="field two"><div><label>시작</label><input id="rt-start" type="time" step="300" value="${cur.start}" /></div><div><label>끝</label><input id="rt-end" type="time" step="300" value="${cur.end === '24:00' ? '23:59' : cur.end}" /></div></div>
    ${hlRow(hl)}
    ${isNew ? `<div class="switch-row"><span>고정 루틴 <small style="color:var(--muted);font-weight:500">(반복 요일마다 같은 자리에)</small></span><button class="switch ${fixed ? 'on' : ''}" data-act="rtFixed"></button></div>` : ''}
    <div class="field" id="rt-dayf" style="${fixed ? '' : 'display:none'}"><label>반복</label><div class="rt-days">${WD.map((w, i) => `<button type="button" class="${days.includes(i) ? 'on' : ''}" data-act="rtDay" data-i="${i}">${w}</button>`).join('')}</div></div>
    ${isNew ? `<p class="rt-sub" id="rt-hint" style="${fixed ? '' : 'display:none'}">오늘부터 반복 요일마다 같은 자리에 떠요</p>` : '<button class="btn block danger" data-act="rtDel">이 루틴 지우기</button>'}`,
  { bind: (sh) => { $$('.hl-pick button', sh).forEach((b) => b.onclick = () => { hl = b.dataset.c; $$('.hl-pick button', sh).forEach((x) => x.classList.toggle('on', x === b)); }); if (isNew) setTimeout(() => { const i = $('#rt-title', sh); if (i) i.focus(); }, 250); } });
  actions.rtFixed = (el) => { fixed = !fixed; el.classList.toggle('on', fixed); $('#rt-dayf', root).style.display = fixed ? '' : 'none'; $('#rt-hint', root).style.display = fixed ? '' : 'none'; $('#rt-h', root).textContent = fixed ? '고정 루틴 추가' : '새 일정'; };
  actions.rtDay = (el) => { const i = +el.dataset.i; days = days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort(); el.classList.toggle('on', days.includes(i)); };
  actions.rtSave = () => {
    const title = $('#rt-title', root).value.trim(); let s = $('#rt-start', root).value, e = $('#rt-end', root).value;
    if (!title) { toast('이름을 적어주세요'); return; }
    if (fixed && !days.length) { toast('반복 요일을 골라주세요'); return; }
    if (e === '23:59') e = '24:00';
    if (toMin(e) <= toMin(s)) { toast('끝나는 시간이 시작보다 늦어야 해요'); return; }
    if (isNew && !fixed) { // 그날 하루 일정으로 채우기
      const d = S.ttDate || todayStr();
      db.events.push({ id: uid(), owner: ME, createdAt: Date.now(), sharedAt: null, title, type: 'schedule', allDay: false, start: d, end: d, startTime: s, endTime: e === '24:00' ? '23:59' : e, shared: false, deadline: false, memo: '', ttOnly: true, ...(hl ? { ttColor: hl } : {}) });
      save(); closeSheet(); render(false, true); toast('일정을 채웠어요'); return;
    }
    if (isNew) db.routines.push({ id: uid(), owner: ME, title, start: s, end: e, days, since: S.ttDate && S.ttDate > todayStr() ? S.ttDate : todayStr(), at: Date.now(), ...(hl ? { color: hl } : {}) });
    else { Object.assign(r, { title, start: s, end: e, days, editedAt: Date.now() }); if (hl) r.color = hl; else delete r.color; }
    save(); closeSheet(); render(false, true); toast(isNew ? '고정 루틴을 만들었어요' : '루틴을 고쳤어요');
  };
  actions.rtDel = () => confirmSheet('이 루틴을 지울까요?', '지금까지의 수행 기록도 함께 지워져요', '지우기', () => {
    db.routines = db.routines.filter((x) => x !== r); db.routineLog = db.routineLog.filter((x) => x.rid !== r.id); save(); render(false, true);
  }, true);
}

/* ---------- ROUTINE (두 번째 버튼 꾹): 루틴을 고정한 날부터 오늘까지 수행률 ---------- */
function rtStats(r) {
  const t = todayStr(); let total = 0, done = 0, skip = 0;
  for (let d = r.since; d <= t; d = addDays(d, 1)) {
    if (!rtOn(r, d)) continue;
    const st = (rtLog(r, d) || {}).status;
    if (d === t && !st && toMin(r.end) > new Date().getHours() * 60 + new Date().getMinutes()) continue; // 오늘 아직 시간이 안 지난 건 빼기
    if (st === 'skip') { skip++; continue; }
    total++; if (st === 'done') done++;
  }
  return { total, done, skip, pct: total ? Math.round(done / total * 100) : null };
}
SCREENS.routine = () => {
  const rs = db.routines.filter((r) => r.owner === ME).sort((a, b) => toMin(a.start) - toMin(b.start));
  const st = rs.map((r) => ({ r, s: rtStats(r) }));
  const T = st.reduce((a, x) => a + x.s.total, 0), D = st.reduce((a, x) => a + x.s.done, 0);
  const rows = st.map(({ r, s }) => `<button class="rt-item" data-act="rtOpenEdit" data-id="${r.id}">
      <div class="rt-top"><b>${esc(r.title)}</b><span class="rt-pct">${s.pct == null ? '–' : s.pct + '%'}</span></div>
      <div class="rt-meta">${hm(toMin(r.start))} – ${hm(toMin(r.end))} · ${rtDaysLabel(r.days)} · ${parse(r.since).getMonth() + 1}월 ${parse(r.since).getDate()}일부터 · ${s.done}/${s.total}번${s.skip ? ` · 건너뜀 ${s.skip}` : ''}</div>
      <div class="rt-bar"><i style="width:${s.pct || 0}%"></i></div>
    </button>`).join('');
  return `
  <section class="screen">
    ${topbar('ROUTINE', (WIDE.matches ? '<button class="dk-plus" data-act="rtAdd" aria-label="루틴 추가">＋</button>' : `<button class="icon-btn" data-act="rtAdd" aria-label="루틴 추가">${ICON.plus}</button>`), '고정한 날부터')}
    <div class="scroll rt-screen">
      ${rs.length ? `<div class="rt-total"><div><span>전체 수행률</span><b>${T ? Math.round(D / T * 100) : 0}<small>%</small></b></div></div>
      <div class="menu-title">루틴별</div>${rows}` : '<p class="note">아직 고정 루틴이 없어요. 위 ＋를 누르거나 타임 테이블의 빈 칸을 눌러 만들어 보세요.</p>'}
      <p class="note">건너뛴 날은 수행률에서 빼요. 오늘 아직 시간이 안 된 루틴도 빼고 계산해요.</p>
    </div>
  </section>`;
};
/* 한 줄 입력칸: 엔터·완료(한글 조합 중이어도) → 등록, 키보드를 닫으면 적은 내용 저장 */
function oneLineInput(i, close) {
  const f = i.form; let sent = false;
  const send = (blur) => { if (sent || !i.isConnected) return; if (!i.value.trim()) { if (blur) close(); return; } sent = true; S.blurSave = !!blur; f.requestSubmit(); S.blurSave = false; };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); setTimeout(() => send(false), 30); } });
  i.addEventListener('blur', () => setTimeout(() => { if (f.contains(document.activeElement)) return; send(true); }, 180));
  i.focus();
}
after.goals = () => {
  const sc = $('#list-scroll'); let sy = 0;
  sc.addEventListener('pointerdown', (e) => { sy = e.clientY; });
  sc.addEventListener('pointerup', (e) => {
    if (e.target.closest('.todo:not(.empty), button, input, form')) return;
    if (Math.abs(e.clientY - sy) > 12 || S.quickAdd) return;
    S.quickAdd = true; render(false, true);
  });
  const i = $('#quick-input'); if (i) oneLineInput(i, () => { S.quickAdd = false; render(false, true); });
};

after.list = () => {
  // 항목을 오른쪽으로 밀면 별표 / 별표 빼기
  $$('.todo.sw').forEach((li) => swipeStar(li, () => togglePin(li.dataset.pin)));
  // 빈 곳을 누르면 바로 적기
  const sc = $('#list-scroll'); let sy = 0;
  sc.addEventListener('pointerdown', (e) => { sy = e.clientY; });
  sc.addEventListener('pointerup', (e) => {
    if (e.target.closest('.todo:not(.empty), button, input, form')) return;
    if (Math.abs(e.clientY - sy) > 12 || S.quickAdd) return; // 스크롤은 무시
    S.quickAdd = true; S.quickDeadline = false; render(false, true); const i = $('#quick-input'); if (i) i.focus();
  });
  $$('.qt input').forEach((q) => q.addEventListener('input', () => q.parentElement.classList.toggle('has', !!q.value)));
  const i = $('#quick-input');
  if (i) i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); i.form.requestSubmit(); } }); // 키보드 줄바꿈 = 등록
  if (i) { i.focus(); i.addEventListener('blur', () => setTimeout(() => { const f = i.closest('form'); if (S.quickAdd && !i.value.trim() && !(f && f.contains(document.activeElement))) { S.quickAdd = false; render(); } }, 200)); }
};

/* 홈 화면에 추가한 앱에서 알림이 꺼져 있으면 켜기 안내 (아이폰은 버튼을 눌러야만 허용 창이 뜸) */
function notifBanner() {
  if (!('Notification' in window) || Notification.permission !== 'default') return '';
  if (!IS_STANDALONE || localStorage.getItem('nneow.notifAsked')) return '';
  return `<button class="conn-banner" data-act="askNotif"><b>알림 받기</b><span>${esc(you().name)}가 보낸 메모·표정·콕 찌르기를 알림으로 받아요 →</span></button>`;
}

/* 연결이 끊겼거나, 홈 화면 앱에서 아직 로그인하지 않았을 때 안내 */
function connBanner() {
  const nb = notifBanner(); if (nb) return nb;
  const c = window.nneowCloud; if (!c || !c.available) return '';
  if (CLOUD && c.status === 'signed-out') return `<button class="conn-banner" data-act="toPair"><b>로그인이 풀려 연결이 끊겼어요</b><span>같은 계정으로 다시 로그인하면 그대로 이어져요 →</span></button>`;
  if (!CLOUD && IS_STANDALONE && c.status !== 'signed-in') return `<button class="conn-banner" data-act="toPair"><b>상대와 연결하려면 한 번 로그인해 주세요</b><span>홈 화면 앱은 Safari와 따로 저장돼요. 같은 계정으로 로그인하면 바로 이어져요 →</span></button>`;
  return '';
}

/* ---------- 기념일 (공휴일 + 기념일) ---------- */
const HOL_FIXED = { '01-01': '신정', '02-14': '밸런타인', '03-01': '삼일절', '03-14': '화이트데이', '04-05': '식목일', '05-01': '근로자의 날', '05-05': '어린이날', '05-08': '어버이날', '05-15': '스승의 날', '06-06': '현충일', '07-17': '제헌절', '08-15': '광복절', '10-03': '개천절', '10-09': '한글날', '11-11': '빼빼로데이', '12-24': '크리스마스이브', '12-25': '크리스마스' };
const HOL_LUNAR = { // 음력 공휴일 (설날·부처님오신날·추석)
  '2025-01-28': '설날 연휴', '2025-01-29': '설날', '2025-01-30': '설날 연휴', '2025-05-05': '부처님오신날', '2025-10-05': '추석 연휴', '2025-10-06': '추석', '2025-10-07': '추석 연휴',
  '2026-02-16': '설날 연휴', '2026-02-17': '설날', '2026-02-18': '설날 연휴', '2026-05-24': '부처님오신날', '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴',
  '2027-02-06': '설날 연휴', '2027-02-07': '설날', '2027-02-08': '설날 연휴', '2027-05-13': '부처님오신날', '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴',
};
const HOLIDAYS = (s) => HOL_LUNAR[s] || HOL_FIXED[s.slice(5)] || '';
const PUBLIC_HOL = ['신정', '삼일절', '어린이날', '현충일', '광복절', '개천절', '한글날', '크리스마스', '설날', '설날 연휴', '추석', '추석 연휴', '부처님오신날'];
const isPublicHoliday = (s) => PUBLIC_HOL.includes(HOLIDAYS(s)); // 빨간 날

/* ---------- 데이트 캘린더 (둘이 같이 고치는 표시: 못 보는 날 / 꼭 봐야 하는 날) ---------- */
const roleSym = (r) => (r === 'a' ? 'hash' : 'star'); // 사용자1 = #, 사용자2 = *
const dateMark = (s) => db.dateMarks.find((x) => x.date === s) || null;
/* 데이트 일정: 꼭 봐요 = 모든 캘린더에 공유, 못 봐요 = 데이트 캘린더에서만 */
const DATE_C = { must: '#e2568f', no: '#e5484d' };
const dateEvsOn = (s, kinds = ['must', 'no']) => db.dateEvents.filter((x) => x.date === s && kinds.includes(x.kind)).sort((a, b) => a.at - b.at);
const dateEvBars = (kinds) => db.dateEvents.filter((x) => kinds.includes(x.kind)).map((x) => ({ id: x.id, title: x.title, start: x.date, end: x.date, owner: x.by, dateEv: x.kind }));
function dateEventSheet(s, ev) {
  const list = dateEvsOn(s); const cur = ev || null; let kind = cur ? cur.kind : ((dateMark(s) || {}).kind || 'must');
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${cur ? '데이트 일정 수정' : '데이트 일정'}</h3><button class="icon-btn" data-act="deSave">${ICON.check}</button></div>
    <div class="confirm-sub" style="margin-top:-6px">${fmtDate(s)}</div>
    <div class="field"><input id="de-title" value="${cur ? esc(cur.title) : ''}" placeholder="무슨 일정이에요?" autocomplete="off" enterkeyhint="done" /></div>
    <div class="de-kinds"><button data-k="must" class="de-k ${kind === 'must' ? 'on' : ''}"><i class="lg-must"></i>꼭 봐요<small>모든 캘린더에 보여요</small></button><button data-k="no" class="de-k ${kind === 'no' ? 'on' : ''}"><i class="lg-no"></i>못 봐요<small>데이트 캘린더에서만</small></button></div>
    ${!cur && list.length ? `<div class="lbl-sm" style="margin-top:14px">이날 데이트 일정</div><div class="de-list">${list.map((x) => `<button class="de-row" data-act="deOpen" data-id="${x.id}"><i class="${x.kind === 'must' ? 'lg-must' : 'lg-no'}"></i><span>${esc(x.title)}</span><em>${esc(whoName(x.by))}</em></button>`).join('')}</div>` : ''}
    ${cur ? '<button class="btn danger block" data-act="deDel" style="margin-top:10px">삭제</button>' : ''}`, {
    bind: (sh) => {
      $$('.de-k', sh).forEach((b) => { b.onclick = () => { kind = b.dataset.k; $$('.de-k', sh).forEach((x) => x.classList.toggle('on', x === b)); }; });
      const i = $('#de-title', sh); i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); actions.deSave(); } });
      setTimeout(() => i.focus(), 250);
    },
  });
  actions.deSave = () => {
    const t = $('#de-title').value.trim(); if (!t) { toast('일정 이름을 적어주세요'); return; }
    if (cur) Object.assign(cur, { title: t, kind, editedBy: ME });
    else {
      db.dateEvents.push({ id: uid(), date: s, title: t, kind, by: ME, at: Date.now() });
      notify('date', `${me().name}님이 데이트 일정을 넣었어요: ${fmtDate(s)} · ${kind === 'must' ? '꼭 봐요' : '못 봐요'} · ${t}`);
    }
    // 그날 표시도 같이 (꼭 봐요가 하나라도 있으면 꼭 봐요)
    const ks = dateEvsOn(s).map((x) => x.kind);
    db.dateMarks = db.dateMarks.filter((x) => x.date !== s);
    if (ks.length) db.dateMarks.push({ id: s, date: s, kind: ks.includes('must') ? 'must' : 'no', by: ME, at: Date.now() });
    save(); closeSheet(); render(false, true);
  };
  actions.deOpen = (el) => { const x = db.dateEvents.find((y) => y.id === el.dataset.id); if (x) dateEventSheet(s, x); };
  actions.deDel = () => confirmSheet('이 데이트 일정을 지울까요?', esc(cur.title), '지우기', () => { db.dateEvents = db.dateEvents.filter((x) => x !== cur); save(); render(false, true); }, true);
}
function cycleDateMark(s) { // 없음 → 못 봐요 → 꼭 봐요 → 없음
  const cur = dateMark(s); const next = !cur ? 'no' : cur.kind === 'no' ? 'must' : null;
  db.dateMarks = db.dateMarks.filter((x) => x.date !== s);
  if (next) db.dateMarks.push({ id: s, date: s, kind: next, by: ME, at: Date.now() });
  S.dateEdited = true; save(); render(false, true);
}

/* ---------- ② 월 달력 ---------- */
const BAR_TOP = 37, BAR_STEP = 19, MAX_LANES = 4; // 일정 막대: 4개까지 같은 두께로
SCREENS.month = () => {
  const { y, m } = S.month;
  const first = new Date(y, m, 1);
  const start = ymd(new Date(y, m, 1 - first.getDay()));
  const daysIn = new Date(y, m + 1, 0).getDate();
  const weeks = 5; // 5줄 고정: 6주가 필요한 달은 마지막 주 날짜(30·31일 등)를 첫 줄 빈칸에 넣음
  const firstDate = ymd(first), lastDate = ymd(new Date(y, m, daysIn));
  const evs = S.dateMode ? dateEvBars(['must', 'no']) : [...visibleEvents(), ...dateEvBars(['must'])];
  const owner = S.viewPartner ? YOU : ME;
  const other = owner === ME ? YOU : ME;
  const t = todayStr();
  const r0 = S.rangeStart && S.rangeEnd ? (S.rangeStart < S.rangeEnd ? S.rangeStart : S.rangeEnd) : S.rangeStart;
  const r1 = S.rangeStart && S.rangeEnd ? (S.rangeStart < S.rangeEnd ? S.rangeEnd : S.rangeStart) : S.rangeStart;
  const cellHTML = (s, i, out, wrap) => {
    const d = parse(s);
    const dm = out ? [] : memosOn(s);
    const memoCol = dm.length ? me().colors.memo : ''; // 상대가 보낸 메모 줄 = 내 메모 줄 (내가 정한 색)
    const rainy = !out && rainLikely(s);
    const dlEnd = !out && evs.some((x) => x.deadline && x.end === s);
    const phs = S.photoMode && !out ? photosOn(s) : [];
    const photo = phs[0]; // 대표 사진 (사진 순서에서 맨 앞)
    const subPhoto = null;
    const notes = S.photoMode && !out ? db.dayNotes.filter((x) => x.date === s).sort((a, b) => a.at - b.at) : [];
    const hol = !out && HOLIDAYS(s);
    const stk = !out && stickerOn(owner, s);
    const blocked = S.placing && !out && hasEventOn(YOU, s);
    const inRange = !out && r0 && s >= r0 && s <= r1;
    const dmk = !out && (S.dateFilter || S.dateMode) ? dateMark(s) : null;
    return `
        <div class="cell ${i === 0 || (!out && isPublicHoliday(s)) ? 'sun' : ''} ${out ? 'out' : ''} ${wrap ? 'wrap' : ''} ${rainy ? 'rainy' : ''} ${hol && !S.photoMode ? 'has-hol' : ''} ${s === t ? 'today' : ''} ${inRange ? 'in-range' : ''} ${S.photoMode ? 'pmode' : ''} ${blocked ? 'blocked' : ''} ${S.placing && !blocked ? 'placeable' : ''} ${dmk ? 'dm-' + dmk.kind : ''} ${S.dateMode && !out ? 'dm-edit' : ''}"
             data-act="day" data-lp="range" data-date="${s}">
          ${dmk && dmk.kind === 'no' ? '<span class="dm-line"></span>' : ''}
          <div class="num-wrap">${rainy ? '<span class="rainbox"></span>' : ''}<span class="num">${d.getDate()}</span></div>
          ${memoCol ? `<span class="memo-bar" style="--c:${memoCol}"></span>` : ''}
          ${S.photoMode
            ? (notes.length ? `<span class="hol hol-top ptitle" style="top:${BAR_TOP}px">${esc(notes[notes.length - 1].text)}</span>` : '')
            : (hol ? `<span class="hol hol-top" style="top:${BAR_TOP}px">${hol}</span>` : '')}
          ${photo ? `<div class="cell-photo-wrap"><img class="cell-photo" src="${photo.img}" alt="" /></div>` : ''}

          ${stk ? `<span class="cell-stk ${photo ? 'on-photo' : ''}" style="left:${Math.round((stk.x ?? 0.5) * 100)}%;top:${Math.round((stk.y ?? 0.78) * 100)}%">${STICKERS[stk.kind] ? STICKERS[stk.kind].svg : ''}</span>` : ''}
          ${dlEnd && !S.photoMode ? '<span class="deadline-tri" title="데드라인"></span>' : ''}
        </div>`;
  };
  /* 일정 막대: 한 칸에 딱 3개까지 */
  const barsFor = (ws, we) => {
    if (S.photoMode) return '';
    // 칸마다 몇 번째 줄이 차 있는지 (기념일이 있는 칸은 맨 윗줄이 차 있음)
    const occ = Array.from({ length: 7 }, (_, k) => { const d = addDays(ws, k); return (d >= firstDate && d <= lastDate && HOLIDAYS(d)) ? [true] : []; });
    const segs = evs.filter((e) => e.start <= we && e.end >= ws)
      .sort((a, b) => a.start.localeCompare(b.start) || diffDays(b.start, b.end) - diffDays(a.start, a.end) || (a.startTime || '').localeCompare(b.startTime || ''));
    let out = '';
    const firstCol = ws < firstDate ? diffDays(ws, firstDate) : 0;
    const lastCol = we > lastDate ? diffDays(ws, lastDate) : 6;
    segs.forEach((e) => {
      const c0 = diffDays(ws, e.start < ws ? ws : e.start); const c1 = diffDays(ws, e.end > we ? we : e.end);
      const vis0 = Math.max(c0, firstCol), vis1 = Math.min(c1, lastCol);
      if (vis1 < vis0) return;
      let lane = 0;
      for (;; lane++) { let free = true; for (let k = vis0; k <= vis1; k++) if (occ[k][lane]) { free = false; break; } if (free) break; }
      for (let k = vis0; k <= vis1; k++) occ[k][lane] = true;
      if (lane >= MAX_LANES) return;
      const contL = e.start < addDays(ws, vis0); const contR = e.end > addDays(ws, vis1);
      out += `<div class="bar ${contL ? 'cont-l' : ''} ${contR ? 'cont-r' : ''} ${e.dateEv ? 'de-bar de-' + e.dateEv : ''}" style="--c:${e.dateEv ? DATE_C[e.dateEv] : colorOf(e)};left:calc(${vis0} * 100% / 7 + 3px);width:calc(${vis1 - vis0 + 1} * 100% / 7 - 6px);top:${BAR_TOP + lane * BAR_STEP}px">${esc(e.title)}</div>`;
    });
    return out;
  };
  let html = '';
  for (let w = 0; w < weeks; w++) {
    const ws = addDays(start, w * 7); const we = addDays(ws, 6);
    let cells = ''; let bars = barsFor(ws, we);
    for (let i = 0; i < 7; i++) {
      let s = addDays(ws, i); let out = parse(s).getMonth() !== m; let wrap = false;
      if (w === 0 && out) { const s2 = addDays(start, 35 + i); if (s2 <= lastDate) { s = s2; out = false; wrap = true; } }
      cells += cellHTML(s, i, out, wrap);
    }
    if (w === 0) bars += barsFor(addDays(start, 35), addDays(start, 41)); // 첫 줄로 옮긴 마지막 주
    html += `<div class="week">${cells}<div class="bars">${bars}</div></div>`;
  }
  const curFace = S.flashFace || S.sessionFace;
  const unread = unreadMemos();
  return `
  <section class="screen">
    <header class="month-head">
      <button class="icon-btn smile-btn ${bumpSmile ? 'bump' : ''}" data-act="smile" data-lp="mood" aria-label="표정 / 사진 보기 전환">${face(S.flashFace || (S.photoMode ? 'wink' : curFace))}</button>
      <div class="mh-center"><button class="icon-btn" data-act="prevMonth" aria-label="이전 달">${ICON.left}</button>
      <button class="month-title" data-act="pickMonth"><small class="mh-sm">${typeof deskKind === 'function' && deskKind() === 'gal' ? '사진 달력' : '달력'}</small>${y}년 ${m + 1}월</button>
      <button class="icon-btn" data-act="nextMonth" aria-label="다음 달">${ICON.right}</button></div>
      <span class="mh-right"><button class="icon-btn" data-act="toSearch" aria-label="검색">${ICON.search}</button><button class="icon-btn clip-btn ${S.dateFilter || S.dateMode ? 'on' : ''}" data-act="dateFilter" data-lp="dateCal" aria-label="${WIDE.matches ? '데이트만 보기' : '데이트 캘린더'}" title="${WIDE.matches ? '데이트만 보기' : ''}"><span class="link-ico"></span></button>${WIDE.matches ? `<button class="icon-btn ${S.dateMode ? 'on' : ''}" data-act="longGo" data-do="dateCal" aria-label="데이트 캘린더" title="데이트 캘린더">${FI.dateCal}</button>` : ''}</span>
    </header>
    ${S.dateMode ? `<div class="date-bar"><span class="link-ico"></span><b>데이트 캘린더</b><span class="dl-leg"><i class="lg-no"></i>못 봐요</span><span class="dl-leg"><i class="lg-must"></i>꼭 봐요</span><button data-act="dateDone">완료</button></div>` : ''}
    ${S.rangeStart && S.rangeEnd ? `<div class="range-pop" id="range-pop"><button data-act="rangeToggle" data-v="event" class="rp-opt ${S.rangeEv !== false ? 'on' : ''}"><i></i>연속 일정</button><button data-act="rangeToggle" data-v="deadline" class="rp-opt ${S.rangeDl ? 'on' : ''}"><i></i>◢ 데드라인</button><button data-act="rangeGo" class="rp-go">입력하기</button></div>` : ''}
    ${S.placing ? `<div class="place-hint">${STICKERS[S.placing].svg}<span>붙이고 싶은 자리를 눌러주세요</span><button data-act="cancelPlace">취소</button></div>` : ''}
    <div class="weekdays">${WD.map((d, i) => `<span class="${i === 0 ? 'sun' : ''}">${d}</span>`).join('')}</div>
    <div class="grid" id="grid">${html}</div>
    ${bottomBar()}
  </section>`;
};
/* 칸에 다 안 들어가는 일정 이름은 '보이는 온전한 글자'까지만 */
function fitBars(rootEl, sel = '.bar, .ptitle') {
  $$(sel, rootEl).forEach((b) => {
    if (b.scrollWidth <= b.clientWidth + 1) return;
    const full = [...(b.dataset.t || b.textContent)]; b.dataset.t = full.join('');
    let n = full.length;
    const mk = b.querySelector(':scope > .star-mark'); // 별표는 남기고 글자만 줄임
    while (n > 0) { b.textContent = full.slice(0, n).join(''); if (mk) b.prepend(mk); if (b.scrollWidth <= b.clientWidth + 1) break; n--; }
  });
}
after.month = () => {
  bumpSmile = false;
  fitBars(app);
  // 기간 선택 메뉴를 마지막으로 꾹 누른 칸 옆에
  const pop = $('#range-pop'); const c = S.rangeEnd && $(`.cell[data-date="${S.rangeEnd}"]`);
  if (pop && c) {
    const a = app.getBoundingClientRect(), r = c.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = r.right - a.left + 4; if (left + pw > a.width - 6) left = r.left - a.left - pw - 4;
    let top = r.top - a.top + 6; if (top + ph > a.height - 90) top = a.height - 90 - ph;
    pop.style.left = Math.max(6, left) + 'px'; pop.style.top = top + 'px';
  }
  const pm = db.moods[YOU]; // 상대 표정이 화면에 처음 보인 순간 → 다음 접속부터는 스마일
  if (pm && S.sessionFaceAt === pm.at && !pm.seenAt) { pm.seenAt = Date.now(); save(); }
  const g = $('#grid'); let sx = 0, sy = 0;
  g.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  g.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx; const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) shiftMonth(dx < 0 ? 1 : -1);
  });
};
function shiftMonth(n) {
  const d = new Date(S.month.y, S.month.m + n, 1);
  S.month = { y: d.getFullYear(), m: d.getMonth() }; render();
}

/* ---------- ③ 하루 (타임라인) ---------- */
const ROW = 56;
function stripHTML() {
  const dls = visibleDeadlines();
  let s = '';
  for (let i = -7; i <= 30; i++) {
    const d = addDays(S.sel, i); const dt = parse(d);
    const redEnd = dls.some((x) => x.to === d);
    s += `<button class="sday ${dt.getDay() === 0 ? 'sun' : ''} ${d === S.sel ? 'sel' : ''} ${redEnd ? 'redend' : ''}" data-act="selDay" data-lp="strip" data-date="${d}" id="sd-${d}">
      <span class="w">${WD[dt.getDay()]}</span><span class="d">${dt.getDate()}</span>
    </button>`;
  }
  return `<div class="strip" id="strip">${s}</div>`;
}
/* 날짜 제목 + 그날 메모가 있으면 메모 색 줄 (누르면 메모 보기) */
function dateTitle(s, nav) {
  const ms = memosOn(s);
  const col = ms.length ? me().colors.memo : ''; // 밑줄 = 내가 설정한 메모 색
  const t = `<span class="dt-text">${fmtDate(s)}</span>${col ? `<span class="dt-line" style="--c:${col}"></span>` : ''}`;
  const inner = col ? `<button class="dt-btn" data-act="dayMemos" data-date="${s}">${t}</button>` : `<span class="dt-btn">${t}</span>`;
  return nav ? `<span class="dt-nav"><button data-act="splitPrev" aria-label="전날">${ICON.left}</button>${inner}<button data-act="splitNext" aria-label="다음날">${ICON.right}</button></span>` : inner;
}
function dayMemosSheet(s) {
  const ms = memosOn(s);
  openSheet(`<div class="sheet-head"><span></span><h3>${fmtDate(s)} 메모</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    ${ms.map((m) => `<button class="ml-item" style="--c:${m.color || db.users[m.owner].colors.memo};width:100%;margin-bottom:8px" data-act="openMemo" data-id="${m.id}"><span class="ml-bar"></span>
      <div class="ml-body"><div class="ml-text">${esc(m.text) || (m.draft ? '새 메모' : '사진')}</div><div class="ml-sub">${esc(whoName(m.owner))} · ${ago(m.createdAt)}</div></div>${m.image ? `<img class="ml-img" src="${m.image}" alt="" />` : ''}</button>`).join('') || '<div class="empty">메모가 없어요</div>'}`);
}

/* 겹치는 일정을 나란히 배치 */
function layoutTimed(list, minDur = 30, snap = false) {
  const items = list.slice().sort((a, b) => toMin(a.startTime) - toMin(b.startTime) || toMin(b.endTime) - toMin(a.endTime)).map((e) => {
    let s0 = toMin(e.startTime), f0 = Math.max(toMin(e.endTime || e.startTime), s0 + minDur);
    if (snap) { // 시작한 시간 칸부터, 끝나는 시간 칸까지 꽉 차게 (1:30~1:40 → 1시~2시 한 칸)
      const e0 = toMin(e.endTime || e.startTime);
      s0 = Math.floor(toMin(e.startTime) / 60) * 60;
      f0 = Math.max(Math.ceil(Math.max(e0, s0 + 1) / 60) * 60, s0 + 60);
    }
    return { e, s: s0, f: f0 };
  })
    .sort((a, b) => a.s - b.s || toMin(a.e.startTime) - toMin(b.e.startTime) || b.f - a.f); // 같은 칸이면 먼저 시작한 일정이 왼쪽
  const cols = []; let group = []; let groupEnd = -1; const out = [];
  const flush = () => { const n = Math.max(1, ...group.map((g) => g.col + 1)); group.forEach((g) => { g.n = n; out.push(g); }); group = []; cols.length = 0; };
  items.forEach((it) => {
    if (it.s >= groupEnd && group.length) flush();
    let c = cols.findIndex((end) => end <= it.s); if (c === -1) { c = cols.length; cols.push(0); }
    cols[c] = it.f; it.col = c; group.push(it); groupEnd = Math.max(groupEnd, it.f);
  });
  if (group.length) flush();
  return out;
}
const shortTime = (t) => { if (!t) return ''; const [h, mm] = t.split(':').map(Number); return `${h % 12 === 0 ? 12 : h % 12}${mm ? ':' + pad(mm) : '시'}`; };
function evBlocks(list, narrow, starDay) {
  return layoutTimed(list, 60, true).map((g) => { // 1시간 칸 기본, N시간이면 N칸
    const hasMemo = !!g.e.memo || memosOn(g.e.start).length > 0;
    const hasNote = (g.e.notes || []).some((n) => n.by !== g.e.owner); // 상대가 남긴 메모 = 검은 동그라미
    return `<button class="ev ${starDay && pinOf(g.e.id, ME, starDay) ? 'starred' : ''}" data-act="openEvent" data-lp="evNote" data-id="${g.e.id}" style="--c:${colorOf(g.e)};top:${g.s / 60 * ROW + 2}px;height:${(g.f - g.s) / 60 * ROW - 4}px;left:calc(${g.col} * 100% / ${g.n} + 4px);width:calc(100% / ${g.n} - 8px)">
      <span class="ev-t">${starDay ? starMark(g.e.id, starDay) : ''}${esc(g.e.title)}</span>${hasMemo ? '<span class="mini"></span>' : ''}${hasNote ? '<span class="mini dot"></span>' : ''}
      ${narrow ? `<small class="nt">${timeLabel(g.e.startTime)} – ${timeLabel(g.e.endTime || g.e.startTime)}</small>` : `<small>${timeLabel(g.e.startTime)}${g.e.endTime ? ' – ' + timeLabel(g.e.endTime) : ''}${g.e.owner !== ME ? ' · ' + esc(db.users[g.e.owner].name) : ''}</small>`}
    </button>`;
  }).join('');
}
SCREENS.day = () => {
  const evs = visibleEvents().filter((e) => covers(e, S.sel));
  const allday = starFirst(evs.filter((e) => !isTimed(e)), S.sel);
  const timed = evs.filter(isTimed);
  const dls = visibleDeadlines().filter((d) => d.from <= S.sel && d.to >= S.sel);
  const stkDay = stickerOn(S.viewPartner ? YOU : ME, S.sel);
  const dmust = dateEvsOn(S.sel, ['must']);
  let hours = '';
  for (let h = 0; h < 24; h++) hours += `<div class="hour"><div class="lbl">${hourLabel(h)}</div><div class="slot" data-act="slot" data-hour="${h}"></div></div>`;
  return `
  <section class="screen">
    ${topbar(dateTitle(S.sel), `<button class="icon-btn" data-act="newEvent" aria-label="일정 추가">${ICON.plus}</button>`)}
    ${stripHTML()}
    ${allday.length || dls.length || stkDay || dmust.length ? `<div class="allday allday-row">
      ${dmust.map((x) => `<button class="chip evc de-chip" style="--c:${DATE_C.must}" data-act="deChip" data-id="${x.id}">${esc(x.title)}</button>`).join('')}
      ${stkDay ? `<button class="chip stk-chip" data-act="openSticker" data-id="${stkDay.id}">${STICKERS[stkDay.kind] ? STICKERS[stkDay.kind].svg : ''} ${esc(db.users[stkDay.from].name)}의 스티커</button>` : ''}
      ${dls.map((d) => `<button class="chip red" data-act="openDeadline" data-id="${d.id}">레드라인 · ${esc(d.title)} ${d.to === S.sel ? '· 오늘까지' : `· ${diffDays(S.sel, d.to)}일 남음`}</button>`).join('')}
      ${allday.map((e) => `<button class="chip evc ${pinOf(e.id, ME, S.sel) ? 'starred' : ''}" style="--c:${colorOf(e)}" data-act="openEvent" data-lp="evStar" data-id="${e.id}">${starMark(e.id, S.sel)}${esc(e.title)}</button>`).join('')}
    </div>` : ''}
    <div class="scroll" id="tl-scroll">
      <div class="timeline">
        ${hours}
        <div class="ev-layer">${evBlocks(timed, false, S.sel)}</div>
      </div>
    </div>
  </section>`;
};
after.day = (fresh) => {
  fitBars(app, '.chip.evc, .ev-t');
  $$('.ev-layer .ev').forEach((b) => swipeStar(b, () => togglePin(b.dataset.id, S.sel))); // 시간 일정: 오른쪽으로 밀어 별표
  const st = $('#sd-' + S.sel); const strip = $('#strip');
  if (st && strip) strip.scrollLeft = st.offsetLeft;
  if (fresh) {
    const sc = $('#tl-scroll');
    const timed = visibleEvents().filter((e) => covers(e, S.sel) && isTimed(e));
    const firstH = timed.length ? Math.min(...timed.map((e) => toMin(e.startTime))) / 60 : 8;
    sc.scrollTop = Math.max(0, (Math.min(firstH, 8) - 0.5) * ROW);
  }
};

/* ---------- ⑨ 함께 보는 일정 ---------- */
const quickTexts = (list) => list.filter((e) => e.quick && !isTimed(e)).map((e) => { const d = new Date(e.createdAt || Date.now()); const mm = d.getHours() * 60 + d.getMinutes();
  return `<button class="ev-text" data-act="openEvent" data-id="${e.id}" style="top:${mm / 60 * ROW}px">${esc(e.title)}</button>`; }).join('');
SCREENS.split = () => {
  // 공유 일정은 양쪽 칸에 모두 표시
  const mine = visibleEvents(ME).filter((e) => covers(e, S.sel));
  const yours = visibleEvents(YOU).filter((e) => covers(e, S.sel));
  let hours = '';
  for (let h = 0; h < 24; h++) hours += `<div class="hour split"><div class="lbl">${hourLabel(h)}</div><div class="slot" data-act="slot" data-hour="${h}"></div><div class="slot"></div></div>`;
  const ad = (list) => list.filter((e) => !isTimed(e)).map((e) => `<button class="chip evc" style="--c:${colorOf(e)}" data-act="openEvent" data-lp="evNote" data-id="${e.id}">${esc(e.title)}</button>`).join('');
  const adM = ad(mine), adY = ad(yours);
  return `
  <section class="screen">
    ${topbar(dateTitle(S.sel, true))}
    <div class="split-head"><span></span><span>내 일정</span><span>${esc(you().name)} 일정</span></div>
    ${adM || adY ? `<div class="split-allday"><span></span><div class="allday-row">${adM}</div><div class="allday-row">${adY}</div></div>` : ''}
    <div class="scroll" id="tl-scroll">
      <div class="timeline">
        ${hours}
        <div class="ev-layer half" style="width:calc((100% - 70px) / 2)">${evBlocks(mine.filter(isTimed), true)}</div>
        <div class="ev-layer half" style="left:calc(70px + (100% - 70px) / 2);width:calc((100% - 70px) / 2)">${evBlocks(yours.filter(isTimed), true)}</div>
      </div>
    </div>
  </section>`;
};
/* ---------- 같이 보는 타임테이블 (노트북) ----------
   왼쪽: 그날 두 사람 · 둘 다 비는 시간(바로 제안) / 가운데: 나 | 상대 두 줄 타임테이블, 함께 하는 일정은 두 줄에 걸쳐 한 번 */
const SP_ROW = 56, SP_FROM = 7; // 7시부터
function spFree(mine, yours, d) { // 8~23시 중 둘 다 비는 30분 이상
  const busy = [...mine, ...yours].filter(isTimed).filter((e) => e.start === d).map((e) => [toMin(e.startTime), toMin(e.endTime || e.startTime) || toMin(e.startTime) + 60]).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = 8 * 60; const end = 23 * 60;
  busy.forEach(([a, b]) => { if (a > cur && a - cur >= 30) out.push([cur, Math.min(a, end)]); cur = Math.max(cur, b); });
  if (end - cur >= 30) out.push([cur, end]);
  return out.filter(([a, b]) => b - a >= 30 && a < end);
}
const spHM = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
function spSide() {
  const d = S.sel || todayStr();
  const mine = visibleEvents(ME, true).filter((e) => covers(e, d)); const yours = visibleEvents(YOU, true).filter((e) => covers(e, d));
  const free = spFree(mine, yours, d);
  const card = (who, list) => { const u = db.users[who]; const timed = list.filter(isTimed).length; const ad = list.filter((e) => !isTimed(e));
    return `<div class="sp-card"><div class="sp-who"><i style="--c:${u.colors.schedule}">${esc(u.name.slice(0, 1))}</i><b>${esc(u.name)}</b><span>${list.length ? `일정 ${list.length}개${timed ? ` · 시간 ${timed}` : ''}` : '비어 있어요'}</span></div>
      ${ad.length ? `<div class="sp-ad">${ad.map((e) => `<button class="chip evc" style="--c:${colorOf(e)}" data-act="openEvent" data-id="${e.id}">${esc(e.title)}</button>`).join('')}</div>` : ''}</div>`; };
  return `<section class="screen sp-side">${topbar('함께', '', fmtFull(d))}
    <div class="scroll">
      ${card(ME, mine)}${card(YOU, yours)}
      <div class="sp-h">둘 다 비는 시간</div>
      ${free.length ? `<ul class="sp-free">${free.map(([a, b]) => `<li><span>${timeLabel(spHM(a))} – ${timeLabel(spHM(b))}</span><small>${Math.round((b - a) / 30) / 2}시간</small><button data-act="spPropose" data-a="${a}" data-b="${b}">제안</button></li>`).join('')}</ul>` : '<p class="sp-none">겹치지 않는 빈 시간이 없어요</p>'}
    </div></section>`;
}
function spMain() {
  const d = S.sel || todayStr();
  const mine = visibleEvents(ME, true).filter((e) => covers(e, d) && isTimed(e)); const yours = visibleEvents(YOU, true).filter((e) => covers(e, d) && isTimed(e));
  const both = mine.filter((e) => e.shared); const bothIds = new Set(both.map((e) => e.id));
  const H = 24 - SP_FROM; let rows = '';
  for (let h = SP_FROM; h < 24; h++) rows += `<div class="sp-r"><b>${pad(h)}</b><i data-act="slot" data-hour="${h}"></i><i class="yo"></i></div>`;
  const y = (m) => (m / 60 - SP_FROM) * SP_ROW;
  const blk = (e, col) => { const a = Math.max(toMin(e.startTime), SP_FROM * 60), b = Math.max(toMin(e.endTime || e.startTime), a + 30);
    return `<button class="sp-b ${col}${e.proposal ? ' prop' : ''}" style="--c:${e.ttColor || colorOf(e)};top:${y(a)}px;height:${Math.max(22, y(b) - y(a) - 2)}px" data-act="openEvent" data-id="${e.id}"><b>${e.proposal ? '제안 · ' : ''}${esc(e.title)}</b><small>${timeLabel(e.startTime)} – ${timeLabel(e.endTime || e.startTime)}</small></button>`; };
  const free = spFree(visibleEvents(ME, true).filter((e) => covers(e, d)), visibleEvents(YOU, true).filter((e) => covers(e, d)), d);
  const now = d === todayStr() ? (() => { const n = new Date(); const m = n.getHours() * 60 + n.getMinutes(); return m >= SP_FROM * 60 ? `<div class="sp-now" style="top:${y(m)}px"></div>` : ''; })() : '';
  return `<section class="screen sp-main">
    ${topbar(`<span class="dk-navt"><button class="dk-nb" data-act="splitPrev" aria-label="전날">${ICON.left}</button><em>${fmtDate(d)}</em><button class="dk-nb" data-act="splitNext" aria-label="다음날">${ICON.right}</button></span>`, `<button class="dk-plus" data-act="spNew" aria-label="함께 하는 일정 추가">＋</button>`, '같이 보는 타임테이블')}
    <div class="sp-head"><span></span><b><i style="--c:${me().colors.schedule}"></i>${esc(me().name)}</b><b><i style="--c:${you().colors.schedule}"></i>${esc(you().name)}</b></div>
    <div class="scroll" id="sp-scroll"><div class="sp-grid" style="height:${H * SP_ROW}px">${rows}
      <div class="sp-lay">
        ${free.map(([a, b]) => `<div class="sp-free-b" style="top:${y(a)}px;height:${y(b) - y(a)}px"><span>둘 다 비어요</span></div>`).join('')}
        ${mine.filter((e) => !bothIds.has(e.id)).map((e) => blk(e, 'me')).join('')}
        ${yours.filter((e) => !bothIds.has(e.id)).map((e) => blk(e, 'yo')).join('')}
        ${both.map((e) => blk(e, 'both')).join('')}
        ${now}
      </div></div></div>
  </section>`;
}
after.split = (fresh) => { fitBars(app, '.chip.evc, .ev-t'); if (fresh) $('#tl-scroll').scrollTop = 8.5 * ROW; };

/* ---------- ④ 메모: 모아보기 / 나누기 ---------- */
const whoName = (o) => (o === ME ? me().name : you().name);
function quoteHTML(r) {
  if (!r) return '';
  const m = r.kind === 'memo' && db.memos.find((x) => x.id === r.id);
  if (!m) return '<div class="kk-quote"><span>삭제된 메모</span></div>';
  return `<div class="kk-quote"><b>${esc(whoName(m.owner))}에게 답장</b><span>${esc(m.text || '사진')}</span></div>`;
}
function memoListItems() {
  const list = S.memoPrivate
    ? db.memos.filter((m) => m.owner === ME && !m.toPartner)
    : db.memos.filter((m) => m.toPartner && !m.chat); // 나누기에서 나눈 메모는 모아보기에 올리지 않음
  return [...list.filter((m) => !emptyDraft(m) || (m.owner === ME && m.id === S.memoId)), ...(S.memoPrivate ? [] : eventMemos())].sort((a, b) => b.createdAt - a.createdAt);
}
/* 일정에 붙인 메모 (내 일정 메모 + 상대 일정에 남긴 메모 + 상대가 내 일정에 남긴 메모) */
function eventMemos() {
  const out = [];
  db.events.forEach((e) => {
    const seen = e.owner === ME || e.shared || (e.notes || []).some((n) => n.by === ME);
    if (!seen) return;
    if (e.memo && (e.owner === ME || e.shared)) out.push({ id: 'em_' + e.id, evId: e.id, owner: e.owner, text: e.memo, date: e.start, createdAt: e.createdAt || 0, evTitle: e.title });
    (e.notes || []).forEach((n) => out.push({ id: 'en_' + n.id, evId: e.id, noteId: n.id, owner: n.by, text: n.text, date: e.start, createdAt: n.at, evTitle: e.title }));
  });
  return out;
}
function memoAllHTML() {
  const list = memoListItems();
  const tools = `<div class="memo-tools">
    <button class="chkline" data-act="memoPrivate"><span class="chk ${S.memoPrivate ? 'on' : ''}">${S.memoPrivate ? ICON.check : ''}</span>나만 보는 메모</button>
    <div class="viewtog"><button data-act="memoView" data-v="list" class="${S.memoView === 'list' ? 'on' : ''}" aria-label="목록">${ICON.list}</button><button data-act="memoView" data-v="grid" class="${S.memoView === 'grid' ? 'on' : ''}" aria-label="바둑판">${ICON.grid}</button></div>
  </div>`;
  const empty = `<div class="empty">${S.memoPrivate ? '나만 보는 메모가 없어요' : '나눈 메모가 없어요'}</div>`;
  const body = !list.length ? empty : S.memoView === 'grid'
    ? `<div class="memo-grid">${list.map((m) => `<button class="mg-item ${m.evId ? 'ev-memo' : ''}" style="--c:${m.color || db.users[m.owner].colors.memo}" data-act="${m.evId ? 'openEvent' : 'openMemo'}" ${m.evId ? '' : 'data-lp="memo"'} data-id="${m.evId || m.id}">
        ${m.image ? `<img src="${m.image}" alt="" />` : `<span class="mg-text">${esc(m.text)}</span>`}
        <span class="mg-who">${esc(whoName(m.owner).slice(0, 1))}</span></button>`).join('')}</div>`
    : `<div class="memo-list">${list.map((m) => `<div class="ml-wrap" style="--c:${m.color || db.users[m.owner].colors.memo}"><button class="ml-item ${m.evId ? 'ev-memo' : ''}" data-act="${m.evId ? 'openEvent' : 'openMemo'}" ${m.evId ? `data-lp="evMemoDel" data-ev="${m.evId}" data-note="${m.noteId || ''}"` : 'data-lp="memo"'} data-id="${m.evId || m.id}">
        <span class="ml-bar"></span>
        <div class="ml-body"><div class="ml-text">${esc(m.text) || (m.draft ? '새 메모' : '사진')}</div>
        <div class="ml-sub">${esc(whoName(m.owner))} · ${m.evId ? `일정 메모 · ${esc(m.evTitle)}` : m.chat ? '나눈 메모' : fmtDate(m.date)} · ${ago(m.createdAt)}</div></div>
        ${m.image ? `<img class="ml-img" src="${m.image}" alt="" />` : ''}</button>
        ${(m.comments || []).length ? `<div class="ml-comments">${commentsHTML(m)}</div>` : ''}</div>`).join('')}</div>`;
  return `${tools}<div class="scroll" id="memo-scroll">${body}<div style="height:90px"></div></div>
    ${checkFab()}<button class="fab" data-act="composeMemo" aria-label="메모 쓰기">${ICON.plus}</button>`;
}
function memoPadHTML() {
  const list = db.memos.filter((m) => m.chat).slice().sort((a, b) => a.createdAt - b.createdAt); // 나누기 = 대화만
  const notice = db.memos.filter((m) => m.chat && m.pinnedAt).sort((a, b) => b.pinnedAt - a.pinnedAt)[0];
  let lastDay = '';
  const rows = list.map((m) => {
    const mine = m.owner === ME; const day = ymd(new Date(m.createdAt));
    const sep = day !== lastDay ? `<div class="pad-date">${fmtDate(day)}</div>` : ''; lastDay = day;
    return `${sep}<div class="pad-row ${mine ? 'me' : 'you'} ${m.pinnedAt ? 'pinned' : ''}" data-lp="memo" data-kind="memo" data-id="${m.id}" id="pr-${m.id}">
      <div class="pad-meta">${m.pinnedAt ? '📌 ' : ''}${esc(whoName(m.owner))} · ${clockLabel(m.createdAt)}</div>
      ${quoteHTML(m.replyTo)}
      ${m.image ? `<img class="pad-img" src="${m.image}" alt="" />` : ''}
      ${m.text ? `<div class="pad-text">${esc(m.text)}</div>` : ''}
      <span class="kk-reply-ico">${ICON.reply}</span>
    </div>`;
  }).join('');
  const rm = S.replyTo && db.memos.find((x) => x.id === S.replyTo.id);
  return `${notice ? `<div class="notice-bar"><button class="nb-body" data-act="gotoNotice" data-id="${notice.id}"><b>📌 공지</b><span>${esc(notice.text || '사진')}</span></button><button class="nb-x" data-act="unpin" data-id="${notice.id}" aria-label="공지 내리기">${ICON.x}</button></div>` : ''}
    <div class="scroll pad" id="pad-scroll">${rows || '<div class="empty">메모를 주고받아 보세요<br/>중요한 메모는 꾹 눌러 공지로 올릴 수 있어요</div>'}</div>
    <div class="pad-bottom">
      ${rm ? `<div class="kk-replybar"><div><b>${esc(whoName(rm.owner))}에게 답장</b><span>${esc(rm.text || '사진')}</span></div><button data-act="cancelReply" aria-label="답장 취소">${ICON.x}</button></div>` : ''}
      ${S.memoImg ? `<div class="pad-attach"><img src="${S.memoImg}" alt="" /><button data-act="padImgRm" aria-label="사진 빼기">${ICON.x}</button></div>` : ''}
      <form class="composer" data-form="padSend">
        <button type="button" class="icon-btn" data-act="padImage" aria-label="사진 첨부">${ICON.image}</button>
        <input name="text" id="pad-input" placeholder="메모를 남겨보세요" autocomplete="off" />
        <button class="icon-btn send" type="submit" aria-label="보내기">${ICON.send}</button>
      </form>
    </div>`;
}
SCREENS.memo = () => `
  <section class="screen memo-screen">
    ${topbar('메모', `<button class="poke-finger" data-act="poke" aria-label="콕 찌르기">${ICON.paw}</button>${typeof deskKind === 'function' && deskKind() === 'memo' ? `<button class="dk-plus" data-act="${S.memoTab === 'bucket' ? 'bucketNew' : 'composeMemo'}" aria-label="새로 쓰기">${ICON.plus}</button>` : ''}`)}
    <div class="memo-tabs three">${[['bucket', '버킷'], ['all', '메모 모음'], ['swap', '교환 메모']].map(([k, l]) => `<button data-act="memoTab" data-v="${k}" class="${(['bucket', 'swap'].includes(S.memoTab) ? S.memoTab : 'all') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${S.memoTab === 'swap' ? swapMemoHTML() : S.memoTab === 'bucket' ? bucketHTML() : memoAllHTML()}
  </section>`;
after.memo = () => {
  if (S.memoTab === 'bucket') { afterBucket(); return; }
  if (S.memoTab !== 'share') return;
  const c = $('#pad-scroll'); c.scrollTop = c.scrollHeight;
  let ch = false; db.notifs.forEach((n) => { if (n.to === ME && n.type === 'memo' && !n.read) { n.read = true; ch = true; } });
  if (ch) save();
  if (S.replyTo) $('#pad-input').focus();
  /* 메모를 누른 채 왼쪽으로 밀면 답장 */
  let sw = null;
  const reset = (row) => { row.style.transition = 'transform .2s'; row.style.transform = ''; row.classList.remove('arm'); setTimeout(() => { row.style.transition = ''; }, 220); };
  c.addEventListener('pointerdown', (e) => { const row = e.target.closest('.pad-row'); if (!row) return; sw = { row, x: e.clientX, y: e.clientY, dx: 0, active: false }; });
  c.addEventListener('pointermove', (e) => {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.active) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (dx < -10 && Math.abs(dx) > Math.abs(dy)) sw.active = true; else return;
    }
    sw.dx = Math.max(-90, Math.min(0, dx));
    sw.row.style.transform = `translateX(${sw.dx}px)`;
    sw.row.classList.toggle('arm', sw.dx < -55);
  });
  const end = () => {
    if (!sw) return; const { row, dx, active } = sw; sw = null;
    if (!active) return;
    reset(row); swallowClick = true; setTimeout(() => { swallowClick = false; }, 300);
    if (dx < -55) { if (navigator.vibrate) navigator.vibrate(12); S.replyTo = { kind: 'memo', id: row.dataset.id }; render(false, true); }
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', end);
};
let swallowClick = false;

/* 메모 크게 보기 (무지 메모장) — 내 메모는 바로 고치고 ✓로 저장 */
SCREENS.memoView = () => {
  const m = db.memos.find((x) => x.id === S.memoId);
  if (!m) return `<section class="screen">${topbar('메모')}<div class="empty">메모가 없어요</div></section>`;
  const mine = m.owner === ME;
  const col = m.color || db.users[m.owner].colors.memo;
  return `<section class="screen">
    ${topbar('메모', mine ? `<button class="icon-btn" data-act="memoViewSave" aria-label="저장">${ICON.check}</button>` : '')}
    <div class="scroll memo-view" style="--c:${col}">
      <div class="mv-meta">${esc(whoName(m.owner))} · ${m.chat ? '' : fmtDate(m.date) + ' · '}${clockLabel(m.createdAt)}${!m.toPartner ? ' · 나만 보기' : ''}${m.editedAt ? ' · 수정됨' : ''}</div>
      ${quoteHTML(m.replyTo)}
      ${m.image ? `<img class="mv-img" src="${m.image}" alt="" />` : ''}
      ${mine ? `${rteBar()}<div id="mv-edit" class="rte mv-text me" contenteditable="true" data-ph="메모를 눌러 고칠 수 있어요">${memoHTML(m)}</div>` : `<div class="mv-text you">${memoHTML(m)}</div>`}
      ${(m.comments || []).length ? `<div class="mv-comments">${commentsHTML(m)}</div>` : ''}
    </div>
  </section>`;
};
after.memoView = () => { if ($('#mv-edit')) bindRte(app); };
/* 댓글 + 답글 (답글은 들여쓰기) */
function commentsHTML(m) {
  const cs = m.comments || [];
  const one = (c, reply) => `<div class="cm ${reply ? 'reply' : ''}"><b>${esc(whoName(c.by))}</b><span>${esc(c.text)}</span><em>${ago(c.at)}</em>${reply ? '' : `<button class="cm-reply" data-act="replyComment" data-mid="${m.id}" data-cid="${c.id}">답글</button>`}</div>`;
  return cs.filter((c) => !c.parent).map((c) => one(c, false) + cs.filter((r) => r.parent === c.id).map((r) => one(r, true)).join('')).join('');
}
function commentSheet(m, parent) {
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${parent ? '답글 달기' : '댓글 달기'}</h3><button class="icon-btn" data-act="cmtSave">${ICON.check}</button></div>
    <div class="detail-memo">${esc(((parent ? parent.text : m.text) || '사진').slice(0, 80))}</div>
    <div class="field"><textarea id="cmt-text" rows="3" placeholder="${esc(you().name)}의 메모에 댓글을 남겨요"></textarea></div>`, { bind: (sh) => setTimeout(() => $('#cmt-text', sh).focus(), 250) });
  actions.cmtSave = () => {
    const t = $('#cmt-text', root).value.trim(); if (!t) { toast('댓글을 입력해 주세요'); return; }
    m.comments = [...(m.comments || []), { id: uid(), by: ME, text: t, at: Date.now(), ...(parent ? { parent: parent.id } : {}) }];
    notify('memo', `${me().name}님이 ${parent ? '답글' : '댓글'}을 달았어요: ${t}`);
    save(); closeSheet(); render(false, true); toast('댓글을 달았어요');
  };
}
/* 나누기에서 꾹: 공지 / 수정 / 삭제 */
function padMenu(m) {
  const mine = m.owner === ME;
  openSheet(`<div class="confirm-text">${mine ? '내 메모' : esc(you().name) + '의 메모'}</div><div class="confirm-sub">${esc((m.text || '사진').slice(0, 40))}</div>
    <div class="actions col">
      <button class="btn block" data-act="pinMemo">${m.pinnedAt ? '공지 내리기' : '📌 공지로 올리기'}</button>
      ${mine ? '<div class="actions" style="margin:0"><button class="btn ghost" data-act="memoEditOpen">수정</button><button class="btn danger" data-act="memoDelete">삭제</button></div>' : ''}
    </div>`, { center: true });
  actions.pinMemo = () => {
    m.pinnedAt = m.pinnedAt ? null : Date.now();
    if (m.pinnedAt) notify('memo', `${me().name}님이 공지를 올렸어요: ${m.text || '사진'}`);
    save(); closeSheet(); render(false, true);
  };
  actions.memoEditOpen = () => { closeSheet(); memoCompose({ memo: m }); };
  actions.memoDelete = () => { closeSheet(); db.memos = db.memos.filter((x) => x.id !== m.id); save(); render(false, true); toast('삭제했어요'); };
}

/* 메모 크게 보기 (시트) */
function memoDetail(m) {
  const mine = m.owner === ME;
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${m.chat ? '나눈 메모' : fmtDate(m.date) + ' 메모'}</h3>${mine ? '<button class="icon-btn" data-act="memoEditOpen">수정</button>' : '<span></span>'}</div>
    ${m.image ? `<img class="photo-view" src="${m.image}" alt="" style="aspect-ratio:auto;margin-bottom:12px" />` : ''}
    ${m.text ? `<div class="detail-memo">${esc(m.text)}</div>` : ''}
    <div class="kv"><b>누가</b><span>${esc(whoName(m.owner))}${!m.toPartner ? ' · 나만 보기' : ''}</span></div>
    <div class="kv"><b>언제</b><span>${fmtDate(ymd(new Date(m.createdAt)))} ${clockLabel(m.createdAt)}</span></div>
    ${mine ? '<button class="btn danger block" data-act="memoDelete" style="margin-top:10px">삭제</button>' : ''}`);
  actions.memoEditOpen = () => { closeSheet(); memoCompose({ memo: m }); };
  actions.memoDelete = () => confirmSheet('이 메모를 삭제할까요?', '', '삭제', () => { db.memos = db.memos.filter((x) => x.id !== m.id); save(); render(false, true); }, true);
}
/* 내 메모 꾹 → 수정 / 삭제 */
function memoMenu(m) {
  openSheet(`<div class="confirm-text">내 메모</div><div class="confirm-sub">${esc((m.text || '사진').slice(0, 40))}</div>
    <div class="actions"><button class="btn ghost" data-act="memoEditOpen">수정</button><button class="btn danger" data-act="memoDelete">삭제</button></div>`, { center: true });
  actions.memoEditOpen = () => { closeSheet(); memoCompose({ memo: m }); };
  actions.memoDelete = () => { closeSheet(); db.memos = db.memos.filter((x) => x.id !== m.id); save(); render(false, true); toast('삭제했어요'); };
}

/* ---------- 갤러리 (공유) ---------- */
SCREENS.gallery = () => {
  const all = db.gallery.slice().sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const list = all.filter(galMatch);
  const dk = typeof deskKind === 'function' && deskKind() === 'gal';
  let lastM = '', html = '';
  list.forEach((g) => {
    const d = parse(g.date); const mk = dk ? `${fmtDate(g.date)}${dayTitle(g.date) ? ' · ' + esc(dayTitle(g.date)) : ''}` : `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
    if (mk !== lastM) { html += `${lastM ? '</div>' : ''}<div class="g-head">${mk}</div><div class="g-grid">`; lastM = mk; }
    html += `<button class="g-item" data-act="openPhoto" data-id="${g.id}"><img src="${g.src || g.img}" alt="" loading="lazy" /><span class="g-who ${g.owner === ME ? 'me' : 'you'}">${esc(whoName(g.owner).slice(0, 1))}</span>${g.caption ? '<span class="g-cap"></span>' : ''}${g.onCal ? '<span class="g-oncal">달력</span>' : ''}</button>`;
  });
  if (lastM) html += '</div>';
  return `<section class="screen">
    ${topbar(`<span class="gal-name" data-lp="galName">${esc(galleryName())}</span>`, `<button class="${dk ? 'dk-plus' : 'icon-btn'}" data-act="addPhotos" aria-label="사진 올리기">${ICON.plus}</button>`, '우리 둘의')}
    <div class="g-filter">${(dk ? [['all', '전체'], ['me', '나'], ['you', '상대'], ['meal', '밥']] : [['all', '모든 사진'], ['meal', '밥']]).map(([k, l]) => `<button data-act="galFilter" data-v="${k}" class="${S.galFilter === k ? 'on' : ''}">${l}</button>`).join('')}<span class="g-count">${list.length}장</span></div>
    <div class="scroll">${html || `<div class="empty">아직 사진이 없어요<br/>＋를 눌러 사진을 올리거나, 휴대폰 갤러리에서 ‘공유 → nneow’로 보내보세요</div>`}<div style="height:24px"></div></div>
  </section>`;
};

/* ---------- 규칙서: 둘이 같이 쓰고 고치는 메모 ---------- */
const rulesLines = () => ((db.settings.rules || {}).text || '').split('\n').map((l) => l.replace(/^\s*\d+\s*[.)]\s*/, '').trim()).filter(Boolean);
SCREENS.rules = () => {
  const r = db.settings.rules || {};
  if (typeof deskKind === 'function' && deskKind()) {
    const ls = rulesLines();
    return `<section class="screen dk-rules">
    ${topbar('규칙서', `<span class="rules-meta" id="rules-meta">${r.at ? `${esc(whoName(r.by))}가 마지막으로 고침 · ${ago(r.at)}` : '둘 다 고칠 수 있어요'}</span>`, '우리 둘이 같이 고치는 약속')}
    <div class="scroll"><ol class="rl-card" id="rl-list">${ls.map((l, i) => `<li><b>${i + 1}.</b><input class="rl-in" value="${esc(l)}" maxlength="80" /></li>`).join('')}
      <li class="new"><b>${ls.length + 1}.</b><input class="rl-in" placeholder="새 규칙 적기…" maxlength="80" /></li></ol>
      <p class="rl-note">쓰는 대로 저장돼요 · 둘 다 고칠 수 있어요 · 엔터로 다음 줄, 빈 줄에서 지우기로 줄을 없애요</p></div></section>`;
  }
  return `<section class="screen">
    ${topbar('규칙서')}
    <div class="rules-wrap">
      <textarea id="rules-text" placeholder="우리 둘의 규칙을 적어보세요&#10;&#10;예) 1. 싸워도 그날 안에 풀기&#10;2. 연락 안 될 땐 미리 말하기">${esc(r.text || '')}</textarea>
      <div class="rules-meta" id="rules-meta">${r.at ? `${esc(whoName(r.by))}가 마지막으로 고침 · ${ago(r.at)}` : '둘 다 고칠 수 있어요'}</div>
    </div>
  </section>`;
};
after.rules = () => {
  if ($('#rl-list')) { deskRulesBind(); return; }
  const ta = $('#rules-text'); let t0 = ta.value, timer;
  const commit = () => {
    clearTimeout(timer); const v = ta.value;
    if (v === ((db.settings.rules || {}).text || '')) return;
    db.settings.rules = { text: v, by: ME, at: Date.now() }; save();
    $('#rules-meta').textContent = '저장했어요';
  };
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(commit, 700); });
  ta.addEventListener('blur', () => {
    commit();
    if (ta.value !== t0) { t0 = ta.value; notify('rules', `${me().name}님이 규칙서를 고쳤어요: ${ta.value.trim().split('\n')[0].slice(0, 40) || '(비어 있음)'}`); save(); }
    if (renderQuiet) { renderQuiet = false; render(false, true); }
  });
};

/* ---------- ⑦ 설정 ---------- */
SCREENS.settings = () => `
  <section class="screen">
    ${topbar('설정')}
    <div class="scroll">
      <ul class="menu">
        <li><button data-act="toRules">규칙서<span class="val">${esc(((db.settings.rules || {}).text || '').split('\n')[0].slice(0, 14))}</span>${ICON.right}</button></li>
        <li><button data-act="pickFont">글씨체 변경<span class="val">${FONTS[me().font]?.label || ''}</span>${ICON.right}</button></li>
        <li><button data-act="pickTheme">테마 변경<span class="val">${THEMES[me().theme] || ''}</span>${ICON.right}</button></li>
        <li><button data-act="toColors">컬러 설정${ICON.right}</button></li>
        <li><button data-act="pickSize">글자 크기<span class="val">${SIZES[me().fs || 1]}</span>${ICON.right}</button></li>
      </ul>
      <div class="menu-title">우리 둘</div>
      <ul class="menu">
        <li><button data-act="toggleAccess">상대방 접근 허용<span class="val">${me().allowAccess ? '허용함' : '허용 안 함'}</span><span class="switch ${me().allowAccess ? 'on' : ''}"></span></button></li>
        <li><button data-act="toPair">상대 휴대폰과 연결<span class="val">${cloudLabel()}</span>${ICON.right}</button></li>
        <li><button data-act="toSync">다른 캘린더와 동기화${ICON.right}</button></li>
        ${CLOUD ? '<li><button data-act="recoverPhotos">예전 사진 되찾기<span class="val">연결을 끊기 전 사진</span>' + ICON.right + '</button></li>' : ''}
        <li><button data-act="widgetSheet">위젯 링크<span class="val">홈 화면 위젯용</span>${ICON.right}</button></li>
        <li><button data-act="editNames">이름<span class="val">${esc(me().name)} · ${esc(you().name)}</span>${ICON.right}</button></li>
        <li><button data-act="toNotifs">알림 설정<span class="val">${Object.values(notifPrefs()).filter(Boolean).length}개 받는 중</span>${ICON.right}</button></li>
        <li><button data-act="askNotif">알림 허용<span class="val">${'Notification' in window ? (Notification.permission === 'granted' && !notifOff() ? '허용됨' : '허용 안 됨') : '지원 안 됨'}</span><span class="switch ${'Notification' in window && Notification.permission === 'granted' && !notifOff() ? 'on' : ''}"></span></button></li>
        <li><button data-act="refreshWx">날씨 새로고침<span class="val">${wx ? (wx.gps ? 'GPS 위치' : '서울 기준') : '-'}</span>${ICON.right}</button></li>
        ${CLOUD ? '' : `<li><button data-act="openPartnerTab">상대 화면 열기 (같은 기기 미리보기)${ICON.right}</button></li>`}
      </ul>
      <p class="note">접근을 허용하면 ${esc(you().name)}가 내 일정에 메모를 남기고, 내 캘린더에 스티커를 붙일 수 있어요.<br/>${esc(you().name)}는 지금 접근을 ${you().allowAccess ? '<b>허용했어요</b>' : '허용하지 않았어요'}.</p>
      ${CLOUD ? '' : '<ul class="menu"><li><button data-act="resetAll" style="color:var(--red)">모든 데이터 초기화</button></li></ul>'}
      <p class="note">nneow · 지금 <b>${esc(me().name)}</b>(으)로 사용 중이에요. ${CLOUD ? '상대 휴대폰과 실시간으로 공유되고 있어요.' : '아직 상대 휴대폰과 연결되지 않아 이 기기 안에만 저장돼요. ‘상대 휴대폰과 연결’에서 연결해 주세요.'}</p>
    </div>
  </section>`;

/* ---------- 위젯 링크: 홈 화면 위젯이 오늘 리스트 · 이번 달 일정을 읽어 가는 비밀 주소 ---------- */
function widgetSheet(renew) {
  const c = window.nneowCloud;
  if (!CLOUD || !c || c.status === 'signed-out') { confirmSheet('먼저 로그인해 주세요', '상대 휴대폰과 연결(로그인)된 상태에서 위젯 링크를 만들 수 있어요', '연결하러 가기', () => go('pair')); return; }
  openSheet(`<div class="sheet-head"><span></span><h3>위젯 링크</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <p class="wg-sub">홈 화면 위젯이 이 주소로 <b>오늘 리스트와 이번 달 일정</b>(제목·시간·색)을 읽어 가요. 루틴·메모·사진은 나가지 않아요.</p>
    <div class="wg-link" id="wg-link">만드는 중…</div>
    <button class="btn block" data-act="wgCopy">링크 복사 (아이폰 Scriptable)</button>
    <div class="rt-row"><button class="btn ghost" data-act="wgCopyImg" data-k="cal">안드로이드 · 큰 달력</button><button class="btn ghost" data-act="wgCopyImg" data-k="wide">안드로이드 · 가로 위젯</button></div>
    <div class="rt-row"><button class="btn ghost" data-act="wgRenew">새 링크로 바꾸기</button><button class="btn ghost" data-act="wgOff">링크 끄기</button></div>
    <p class="wg-sub small">주소를 아는 사람은 누구나 일정 제목을 볼 수 있어요. 링크가 새었으면 '새 링크로 바꾸기'를 누르면 예전 링크는 바로 막혀요.</p>`);
  let url = '';
  c.widgetLink(renew).then((u) => { url = u + '&app=' + encodeURIComponent(location.origin + location.pathname); // 위젯을 누르면 이 주소(nneow)가 열림
    u = url; const el = $('#wg-link', root); if (el) el.textContent = u; })
    .catch((e) => { const el = $('#wg-link', root); if (el) el.textContent = '만들지 못했어요: ' + (e.code || e.message); });
  actions.wgCopyImg = async (el) => { if (!url) return; // 안드로이드: 위젯 그림 주소 (KWGT 등에서 그림으로 띄우기)
    const u = url.replace('/widget?', '/widgetImage?').replace(/&app=[^&]*/, '') + `&kind=${el.dataset.k}&theme=${document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}`;
    try { await navigator.clipboard.writeText(u); toast('안드로이드 위젯 그림 주소를 복사했어요'); } catch { toast(u); } };
  actions.wgCopy = async () => { if (!url) return; try { await navigator.clipboard.writeText(url); toast('위젯 링크를 복사했어요'); } catch { toast(url); } };
  actions.wgRenew = () => confirmSheet('새 링크로 바꿀까요?', '지금 위젯에 넣은 예전 링크는 바로 막혀요', '바꾸기', () => widgetSheet(true));
  actions.wgOff = () => confirmSheet('위젯 링크를 끌까요?', '위젯에 일정이 더 이상 안 나와요', '끄기', async () => { await c.widgetOff(); toast('위젯 링크를 껐어요'); }, true);
}

/* ---------- 알림 설정: 어떤 걸 알림으로 받을지 ---------- */
const NOTIF_KINDS = [
  ['mood', '상대의 표정', '상대가 오늘의 표정을 바꾸면'],
  ['sos', 'SOS! · 검은 하트', '눈물·아픔·화남(SOS!), 뽀뽀(하트) 신호'],
  ['poke', '콕 찌르기', '상대가 콕 찌르면 바로 띄우기'],
  ['memo', '메모 · 댓글 · 버킷', '상대가 보낸 메모, 댓글, 버킷 리스트 추가·이룸'],
  ['event', '공유 일정', '상대가 공유 일정을 넣거나 고치면'],
  ['deadline', '데드라인 일정', '오늘·내일이 마감인 일정 미리 알려주기'],
  ['photo', '사진 · 밥', '공유 갤러리에 사진이나 식사를 올리면'],
  ['sticker', '스티커', '상대가 내 캘린더에 스티커를 붙이면'],
];
const notifPrefs = () => ({ ...Object.fromEntries(NOTIF_KINDS.map(([k]) => [k, true])), ...(me().notifPrefs || {}) });
const notifKind = (n) => (n.alert ? 'sos' : n.type === 'note' || n.type === 'bucket' || n.type === 'rules' ? 'memo' : n.type === 'date' ? 'event' : n.type === 'access' || n.type === 'color' ? 'event' : n.type === 'deadline' ? 'event' : n.type);
const wantNotif = (n) => notifPrefs()[notifKind(n)] !== false;
SCREENS.notifs = () => {
  const pr = notifPrefs();
  return `<section class="screen">${typeof deskKind === 'function' && deskKind() ? topbar('알림 받을 것', '', '켜고 끄기') : topbar('알림 설정')}<div class="scroll">
    <ul class="menu">${NOTIF_KINDS.map(([k, l, d]) => `<li><button data-act="notifPref" data-k="${k}"><span class="np"><b>${l}</b><small>${d}</small></span><span class="switch ${pr[k] ? 'on' : ''}"></span></button></li>`).join('')}</ul>
    <p class="note">끈 알림은 화면 안의 알림과 휴대폰 알림 모두 오지 않아요.<br/>휴대폰 알림을 받으려면 설정 → 알림 허용도 켜주세요.</p></div></section>`;
};
/* 데드라인 미리 알림: 하루 한 번, 오늘·내일 마감인 내 일정 */
function deadlineReminder() {
  if (!notifPrefs().deadline) return;
  const t = todayStr(); const key = 'nneow.dlNotified'; if (localStorage.getItem(key) === t) return;
  const tm = addDays(t, 1);
  const due = visibleEvents(ME).filter((e) => e.deadline && (e.end === t || e.end === tm) && !isDone(e, ME));
  if (!due.length) return;
  localStorage.setItem(key, t);
  const text = due.map((e) => `${e.title} (${e.end === t ? '오늘' : '내일'} 마감)`).join(', ');
  setTimeout(() => toastHTML(`◢ ${esc(text)}`), 900);
  systemNotify({ id: 'dl-' + t, text: `데드라인: ${text}` });
}

/* ---------- 상대 휴대폰과 연결 ---------- */
const C = () => window.nneowCloud;
function cloudLabel() {
  const c = C(); if (!c || !c.available) return '사용 불가';
  const st = c.status;
  if (CLOUD) {
    if (st === 'live') return c.members >= 2 ? '연결됨' : '상대 기다리는 중';
    return { connecting: '연결 중…', 'signed-out': '로그인 필요', error: '오류' }[st] || '연결 중…';
  }
  return st === 'signed-in' ? '로그인됨' : '연결 안 됨';
}
const UA = navigator.userAgent || '';
const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|NAVER|Line\/|DaumApps|everytimeApp|SamsungBrowser\/.*CrossApp/i.test(UA);
const IS_KAKAO = /KAKAOTALK/i.test(UA);
const IS_IOS = /iPhone|iPad|iPod/i.test(UA);
const IS_STANDALONE = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const NO_GOOGLE = IS_STANDALONE && IS_IOS && !(window.nneowCloud && window.nneowCloud.sameOriginAuth); // 아이폰 웹앱에서는 구글 로그인 창이 열리지 않음
function loginHelpHTML() {
  if (IN_APP) return `<div class="warn-box"><b>${IS_KAKAO ? '카카오톡' : '앱'} 안의 브라우저로 열려 있어요</b>
    <span>여기서는 구글 로그인이 막혀 있어요. 외부 브라우저(${IS_IOS ? 'Safari' : 'Chrome'})로 열거나, 아래 <b>이메일로 시작</b>을 써주세요.</span>
    <button class="btn block" data-act="openExternal">${IS_IOS ? 'Safari' : 'Chrome'}로 열기</button></div>`;
  if (IS_STANDALONE && IS_IOS) return `<div class="warn-box"><b>웹앱은 Safari와 따로 한 번 로그인해요</b>
    <span>① Safari에서 <b>이메일</b>로 가입했다면 → 아래에 같은 이메일·비밀번호를 넣으면 상대와 바로 이어져요.</span>
    <span>② Safari에서 <b>구글</b>로 가입했다면 → Safari의 nneow → 설정 → 상대 휴대폰과 연결에서 <b>비밀번호 만들기</b>를 한 번 하고, 여기서 구글 이메일 + 그 비밀번호로 로그인해요.</span>
    <span>③ 처음이라면 → 아래에서 이메일로 시작하고 초대 코드로 연결해요.</span></div>`;
  return '';
}
const emailFormHTML = () => `<div class="pair-box"><b>이메일로 시작</b><span>어디서나 되는 방법이에요. 처음이면 자동으로 가입돼요. (비밀번호 6자 이상)</span>
  <input id="l-email" type="email" autocomplete="email" placeholder="이메일" value="${esc(S.loginEmail || '')}" />
  <input id="l-pw" type="password" autocomplete="current-password" placeholder="비밀번호" />
  <button class="btn block" data-act="loginEmail">이메일로 시작</button></div>`;
SCREENS.pair = () => {
  const c = C();
  let body = '';
  if (!c || !c.available) {
    body = `<p class="note">서버 연결 기능을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`;
  } else if (CLOUD && c.status === 'signed-out') {
    body = `<div class="pair-hero">${ICON.lock}<b>로그인이 풀렸어요</b><span>연결했던 계정으로 다시 로그인해 주세요</span></div>
      ${loginHelpHTML()}
      <div class="pair-actions">${IN_APP || NO_GOOGLE ? '' : '<button class="btn block" data-act="loginGoogle">구글로 로그인</button>'}</div>
      ${emailFormHTML()}
      <div class="pair-actions"><button class="btn danger block" data-act="unpair">이 기기 연결 해제</button></div>`;
  } else if (CLOUD && c.members < 2 && CLOUD.role === 'a') {
    const code = c.code;
    body = code ? `<div class="pair-hero"><span>상대에게 이 초대 코드를 보내주세요</span>
      <div class="pair-code">${esc(code)}</div>
      <span>상대가 nneow에서 로그인하고 이 숫자를 입력하면 연결돼요</span>
      <span class="pair-wait">상대를 기다리는 중…</span></div>
      <div class="pair-actions"><button class="btn block" data-act="shareInvite">초대 코드 보내기</button>
      <div class="actions" style="margin:0"><button class="btn ghost" data-act="copyCode">코드 복사</button><button class="btn ghost" data-act="changeCode">코드 바꾸기</button></div>
      <button class="btn danger block" data-act="cancelInvite">초대 취소</button></div>`
    : `<div class="pair-hero"><b>초대 코드를 정해주세요</b><span>상대가 입력할 숫자예요 (4~8자리)</span></div>
      <div class="pair-box"><input id="p-mycode" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="예: 1004" class="code-input" />
      <button class="btn block" data-act="setCode">이 코드로 정하기</button><button class="btn ghost block" data-act="randomCode">아무 숫자로 만들기</button></div>
      <div class="pair-actions"><button class="btn danger block" data-act="cancelInvite">초대 취소</button></div>`;
  } else if (CLOUD) {
    body = `<div class="pair-hero ok"><div class="pair-duo"><span class="kk-av">${esc(me().name.slice(0, 1))}</span><span class="pair-link"></span><span class="kk-av you">${esc(you().name.slice(0, 1))}</span></div>
      <b>${esc(me().name)} · ${esc(you().name)}</b><span>${c.status === 'live' ? '실시간으로 함께 쓰는 중' : c.status === 'error' ? '동기화 오류: ' + esc(c.error) : '연결 중…'}</span></div>
      ${c.user && c.user.email && !c.hasPassword ? `<div class="pair-box"><b>웹앱(홈 화면 앱)에서도 쓰려면</b><span>아이폰 웹앱에서는 구글 로그인 창이 열리지 않아요. 여기서 비밀번호를 만들어 두면, 웹앱에서 <b>${esc(c.user.email)}</b> + 비밀번호로 로그인해 바로 이어져요.</span>
        <input id="pw-new" type="password" autocomplete="new-password" placeholder="비밀번호 (6자 이상)" /><button class="btn block" data-act="addPassword">비밀번호 만들기</button></div>` : ''}
      <ul class="menu"><li><button data-act="editNames">이름 바꾸기${ICON.right}</button></li></ul>
      <div class="pair-actions"><button class="btn danger block" data-act="leavePair">상대와 연결 끊기</button>
      <button class="btn ghost block" data-act="unpair">이 기기에서 로그아웃</button></div>
      <p class="note"><b>연결 끊기</b>: 두 사람 모두 연결이 끊기고, 새 초대 코드로 다시 연결할 수 있어요. 지금까지의 일정·메모는 이 기기에 보관돼서 다시 연결할 때 가져올 수 있어요.<br/><b>로그아웃</b>: 이 기기에서만 나가요. 같은 계정으로 다시 로그인하면 그대로 이어져요.</p>`;
  } else if (c.status === 'finding') {
    body = `<div class="pair-hero"><b>연결했던 캘린더를 찾는 중…</b><span>${esc(c.email || '')} 계정으로 예전에 연결한 캘린더가 있으면 바로 이어져요</span></div>`;
  } else if (c.status === 'signed-in') {
    body = `<div class="pair-who">${esc(c.email || '로그인됨')}로 로그인했어요</div>
      <div class="field" style="padding:16px 20px 0"><label>내 이름</label><input id="p-name" maxlength="12" value="${esc(me().name === '나' || me().name === '상대' ? '' : me().name)}" placeholder="상대에게 보일 이름" /></div>
      <div class="pair-box"><b>처음 시작하는 사람</b><span>우리 둘만 아는 숫자로 초대 코드를 정해요 (4~8자리). 비워두면 자동으로 만들어요.</span>
        <input id="p-mycode" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="예: 1004" class="code-input" value="${esc(S.myCode || '')}" />
        ${c.hasLastDb ? `<button type="button" class="chkline carry" data-act="toggleCarry"><span class="chk ${S.carry !== false ? 'on' : ''}">${S.carry !== false ? ICON.check : ''}</span>이전 일정·메모·사진 가져오기 (${c.lastDbCount}개)</button>` : ''}
        <button class="btn block" data-act="createPair">초대 코드 만들기</button></div>
      <div class="pair-box"><b>초대 코드를 받은 사람</b><span>상대가 보낸 숫자를 입력해요</span>
        <input id="p-code" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="초대 코드" class="code-input" value="${esc(S.pairCode || '')}" />
        <button class="btn block" data-act="joinPair">연결하기</button></div>
      <div class="pair-actions"><button class="btn ghost block" data-act="logout">다른 계정으로 로그인</button></div>`;
  } else {
    body = `<div class="pair-hero"><img src="assets/icons/icon-512.png" alt="" class="pair-logo" /><b>상대 휴대폰과 연결하기</b>
      <span>로그인하고 초대 코드로 연결하면<br/>두 사람의 휴대폰이 실시간으로 공유돼요</span></div>
      ${loginHelpHTML()}
      ${IN_APP || NO_GOOGLE ? '' : '<div class="pair-actions"><button class="btn block" data-act="loginGoogle">구글로 로그인</button></div>'}
      ${emailFormHTML()}
      <p class="note">휴대폰을 바꿔도 같은 구글 계정 / 이메일로 로그인하면 그대로 이어져요.</p>`;
  }
  const err = S.cloudErr ? `<div class="warn-box err"><b>연결 오류</b><span>${esc(S.cloudErr)}</span></div>` : '';
  return `<section class="screen">${topbar('상대 휴대폰과 연결')}<div class="scroll">${err}${body}
<div style="height:30px"></div></div></section>`;
};
async function cloudTry(fn, okMsg) {
  S.cloudErr = '';
  try { await fn(); if (okMsg) toast(okMsg); }
  catch (e) {
    const code = e && e.code;
    const msg = {
      'auth/popup-closed-by-user': '로그인을 취소했어요',
      'auth/unauthorized-domain': '이 주소가 Firebase에 등록되지 않았어요 (Authentication → 설정 → 승인된 도메인)',
      'auth/operation-not-allowed': 'Firebase에서 이 로그인 방식을 켜주세요 (Authentication → 로그인 방법)',
      'auth/admin-restricted-operation': 'Firebase에서 익명 로그인을 켜주세요 (Authentication → 로그인 방법)',
      'auth/operation-not-supported-in-this-environment': '이 브라우저에서는 구글 로그인이 안 돼요. 이메일로 시작을 써주세요',
      'auth/web-storage-unsupported': '이 브라우저에서는 로그인이 안 돼요. Chrome이나 Safari로 열어주세요',
      'auth/network-request-failed': '인터넷 연결을 확인해 주세요',
      'auth/invalid-email': '이메일 주소를 확인해 주세요',
      'auth/weak-password': '비밀번호는 6자 이상이어야 해요',
      'auth/wrong-password': '비밀번호가 맞지 않아요. 구글로 가입한 이메일이라면 Safari의 nneow에서 먼저 ‘비밀번호 만들기’를 해주세요',
      'auth/too-many-requests': '시도가 너무 많아요. 잠시 후 다시 해주세요',
      'auth/internal-error': '로그인 창을 열지 못했어요. 이메일로 시작을 써주세요',
      'auth/requires-recent-login': '보안을 위해 한 번 로그아웃 후 다시 로그인하고 시도해 주세요',
      'auth/provider-already-linked': '이미 비밀번호가 있어요',
      'auth/credential-already-in-use': '이 이메일은 이미 다른 계정에서 쓰고 있어요',
      'permission-denied': 'Firestore 보안 규칙이 게시되지 않았어요 (Firestore Database → 규칙 → 게시)',
      'unavailable': '서버에 닿지 않아요. 인터넷 연결을 확인해 주세요',
    }[code] || (e && e.message) || '연결에 실패했어요';
    const opNotAllowed = code === 'auth/operation-not-allowed';
    S.cloudErr = (opNotAllowed && S.lastLogin === 'email') ? 'Firebase에서 이메일/비밀번호 로그인을 켜주세요 (Authentication → 로그인 방법 → 이메일/비밀번호)' : `${msg}${code ? ` [${code}]` : ''}`;
    toast(msg);
  }
  render(false, true);
}

/* ---------- 다른 캘린더와 동기화 ---------- */
SCREENS.sync = () => {
  const n = visibleEvents(ME).length; const imported = db.events.filter((e) => e.owner === ME && e.importUid).length;
  return `
  <section class="screen">
    ${topbar('다른 캘린더와 동기화')}
    <div class="scroll">
      <div class="menu-title">nneow → 휴대폰 캘린더</div>
      <ul class="menu">
        <li><button data-act="exportICS">내 일정 내보내기 (.ics)<span class="val">${n}개</span>${ICON.download}</button></li>
      </ul>
      <p class="note">아이폰: 파일을 열면 ‘캘린더에 추가’가 나와요.<br/>안드로이드 · 구글: calendar.google.com → 설정 → 가져오기에 파일을 올려주세요.<br/>일정 하나만 보낼 때는 일정을 눌러 ‘휴대폰 캘린더에 추가’ / ‘구글 캘린더에 추가’를 쓰면 돼요.</p>
      <div class="menu-title">휴대폰 캘린더 → nneow</div>
      <ul class="menu">
        <li><button data-act="importICS">캘린더 파일 가져오기 (.ics)<span class="val">${imported ? `가져온 일정 ${imported}개` : ''}</span>${ICON.upload}</button></li>
        ${imported ? `<li><button data-act="removeImported" style="color:var(--red)">가져온 일정 모두 지우기</button></li>` : ''}
      </ul>
      <p class="note">구글 캘린더: 설정 → 가져오기/내보내기 → 내보내기로 받은 .ics 파일<br/>아이폰: iCloud.com 캘린더 공유 또는 내보낸 .ics 파일<br/>같은 일정은 두 번 들어오지 않아요. 반복 일정은 첫 번째 일정만 들어와요.</p>
    </div>
  </section>`;
};

/* ---------- ⑧ 컬러 설정 ---------- */
const CAT = { schedule: '일정', plan: '계획', memo: '메모', shared: '공유', proposal: '제안' };
SCREENS.colors = () => `
  <section class="screen">
    ${topbar('컬러 설정')}
    <div class="scroll">
      <ul class="menu">
        ${Object.entries(CAT).map(([k, l]) => `<li><button data-act="pickColor" data-k="${k}">${l}<span class="swatch" style="--c:${me().colors[k] || DEFAULT_COLORS[k]}"></span></button></li>`).join('')}
      </ul>
      <div class="menu-title">루틴 색 · 타임 테이블에서 한 루틴</div>
      <div class="rt-colors">${RT_COLORS.map((x) => `<button class="${x === rtColor() ? 'on' : ''}" style="background:${x}" data-act="rtColor" data-c="${x}" aria-label="루틴 색 고르기"></button>`).join('')}</div>
      <p class="note">설정한 컬러대로 캘린더에 글자가 표시돼요.<br/>공유 색상은 ${esc(you().name)}의 캘린더에도 그대로 표시됩니다.<br/>${esc(you().name)}의 공유 색상: <span class="chip" style="--c:${you().colors.shared}">공유 일정</span></p>
    </div>
  </section>`;

/* ---------- 검색 ---------- */
SCREENS.search = () => `
  <section class="screen" style="padding-top:0">
    <form class="search-bar" data-form="search" onsubmit="return false">
      <button type="button" class="icon-btn" data-act="back">${ICON.left}</button>
      <input name="q" id="q" placeholder="일정, 메모, 사진 검색" value="${esc(S.query)}" autocomplete="off" />
    </form>
    <div class="scroll" id="results">${searchResults()}</div>
  </section>`;
function hl(text, q) {
  const t = esc(text); if (!q) return t;
  const i = text.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return t;
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
function searchData(q) {
  const ql = q.toLowerCase(); const has = (s) => (s || '').toLowerCase().includes(ql);
  const evs = [...visibleEvents(ME), ...db.events.filter((e) => e.owner === YOU && !e.shared)]
    .filter((e) => has(e.title) || has(e.memo)).sort((a, b) => b.start.localeCompare(a.start));
  const memos = myMemos().filter((m) => has(m.text)).sort((a, b) => b.createdAt - a.createdAt);
  const pics = db.gallery.filter((g) => has(g.caption));
  const dls = visibleDeadlines(ME).filter((d) => has(d.title));
  return { evs, memos, pics, dls };
}
function searchResults() {
  const q = S.query.trim(); if (!q) return '<div class="empty">찾고 싶은 일정을 입력하세요</div>';
  const { evs, memos, pics, dls } = searchData(q);
  const row = (c, t, s, date) => `<button class="result" data-act="gotoDay" data-date="${date}"><span class="dotc" style="--c:${c}"></span><div><div class="t">${t}</div><div class="s">${s}</div></div></button>`;
  const out = [
    ...evs.map((e) => row(colorOf(e), hl(e.title, q), `${fmtDate(e.start)}${e.end !== e.start ? ' – ' + fmtDate(e.end) : ''} · ${e.owner === ME ? '내 일정' : esc(you().name) + ' 일정'}`, e.start)),
    ...dls.map((d) => row('var(--red)', hl(d.title, q), `레드라인 · ${fmtDate(d.to)}까지`, d.to)),
    ...memos.map((m) => row(db.users[m.owner].colors.memo, hl(m.text, q), `메모 · ${fmtDate(m.date)}`, m.date)),
    ...pics.map((g) => row('var(--muted)', hl(g.caption, q), `사진 · ${fmtDate(g.date)}`, g.date)),
  ];
  return out.join('') || '<div class="empty">검색 결과가 없어요</div>';
}
after.search = () => {
  const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
  q.addEventListener('input', () => { S.query = q.value; $('#results').innerHTML = searchResults(); });
};

/* ================= 시트(모달) ================= */
const root = $('#sheet-root');
let sheetBind = null;
function openSheet(html, { center = false, full = false, bind } = {}) {
  root.innerHTML = `<div class="overlay ${center ? 'center' : ''} ${full ? 'full' : ''}" data-act="overlay"><div class="sheet" role="dialog">${center || full ? '' : '<div class="grab"></div>'}${html}</div></div>`;
  sheetBind = bind || null;
  if (bind) bind(root.querySelector('.sheet'));
}
function closeSheet() {
  root.innerHTML = ''; sheetBind = null;
  $$('.sday.pending').forEach((el) => el.classList.remove('pending'));
  if (renderQuiet || S.screen === 'memo') { renderQuiet = false; render(false, true); }
  setTimeout(showPokes, 0);
}
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function confirmSheet(text, sub, okLabel, onOk, danger) {
  openSheet(`<div class="confirm-text">${text}</div>${sub ? `<div class="confirm-sub">${sub}</div>` : ''}
    <div class="actions"><button class="btn ghost" data-act="close">아니요</button><button class="btn ${danger ? 'danger' : ''}" data-act="confirmOk">${okLabel}</button></div>`, { center: true });
  actions.confirmOk = () => { closeSheet(); onOk(); };
}

/* 일정 편집 */
function eventSheet(ev) {
  const isNew = !ev.id;
  const e = { title: '', type: 'schedule', allDay: false, deadline: false, start: S.sel, end: S.sel, startTime: '09:00', endTime: '10:00', shared: false, memo: '', ...ev };
  const dkEv = WIDE.matches;
  openSheet(dkEv ? deskEventHTML(e, isNew) : `
    <div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${isNew ? '새 일정' : '일정 수정'}</h3><button class="icon-btn" data-act="saveEvent">${ICON.check}</button></div>
    <div class="field"><input id="e-title" placeholder="제목" value="${esc(e.title)}" /></div>
    <div class="field"><div class="seg" id="e-type">
      <button data-v="schedule" class="${e.type === 'schedule' ? 'on' : ''}">일정</button><button data-v="plan" class="${e.type === 'plan' ? 'on' : ''}">계획</button></div></div>
    <div class="switch-row">하루 종일<button class="switch ${e.allDay ? 'on' : ''}" id="e-allday"></button></div>
    <div class="date-row"><span>시작일</span><input type="date" id="e-start" class="date-pill" value="${e.start}" /></div><div class="date-row"><span>종료일</span><input type="date" id="e-end" class="date-pill" value="${e.end}" /></div>
    <div id="e-times" style="${e.allDay ? 'display:none' : ''}"><div class="date-row"><span>시작 시간</span><input type="time" id="e-st" class="date-pill" value="${e.startTime || '09:00'}" /></div><div class="date-row"><span>종료 시간</span><input type="time" id="e-et" class="date-pill" value="${e.endTime || '10:00'}" /></div></div>
    <div class="switch-row">${esc(you().name)}와 공유<button class="switch ${e.shared && !e.proposal ? 'on' : ''}" id="e-shared"></button></div>
    <div class="switch-row"><span>${esc(you().name)}에게 제안 <small style="color:var(--muted);font-weight:500">(합의 전, 상대도 봐요)</small></span><button class="switch ${e.proposal ? 'on' : ''}" id="e-proposal"></button></div>
    <div class="switch-row"><span>◢ 데드라인 <small style="color:var(--muted);font-weight:500">(마지막 날에 표시)</small></span><button class="switch ${e.deadline ? 'on' : ''}" id="e-deadline"></button></div>
    <div class="switch-row tto-row"><span>타임 테이블에만 <small style="color:var(--muted);font-weight:500">(달력·LIST엔 안 보여요)</small></span><button class="switch ${e.ttOnly ? 'on' : ''}" id="e-ttonly"></button></div>
    ${hlRow(e.ttColor)}
    <div class="field"><label>메모</label><textarea id="e-memo" rows="3" placeholder="이 일정에 남길 메모">${esc(e.memo)}</textarea></div>
    ${isNew ? '' : `<button class="btn danger block" data-act="deleteEvent">일정 삭제</button>`}
  `, {
    center: dkEv,
    bind: (sh) => {
      if (dkEv) { sh.classList.add('dk-ev'); $$('#e-who button', sh).forEach((b) => b.onclick = () => { $$('#e-who button', sh).forEach((x) => x.classList.toggle('on', x === b)); $('#e-shared', sh).classList.toggle('on', b.dataset.v === '1'); $('#e-proposal', sh).classList.toggle('on', b.dataset.v === '2'); }); }
      if (!$('.hl-pick', sh)) { const m = $('#e-memo', sh); const at = m && (m.closest('.field') || m); if (at) at.insertAdjacentHTML('beforebegin', hlRow(e.ttColor)); }
      const showHl = () => { const a = $('#e-allday', sh); const off = a && a.classList.contains('on'); $$('.hl-field, .tto-row', sh).forEach((f) => { f.style.display = off ? 'none' : ''; }); }; showHl();
      $$('.hl-pick button', sh).forEach((b) => b.onclick = () => $$('.hl-pick button', sh).forEach((x) => x.classList.toggle('on', x === b)));
      $$('#e-type button', sh).forEach((b) => b.onclick = () => { $$('#e-type button', sh).forEach((x) => x.classList.toggle('on', x === b)); });
      $$('.switch', sh).forEach((b) => b.onclick = () => { b.classList.toggle('on'); if (b.classList.contains('on') && (b.id === 'e-shared' || b.id === 'e-proposal')) { const o = $(b.id === 'e-shared' ? '#e-proposal' : '#e-shared', sh); if (o) o.classList.remove('on'); } if (b.id === 'e-allday') { $('#e-times', sh).style.display = b.classList.contains('on') ? 'none' : ''; showHl(); } });
      if (isNew) setTimeout(() => $('#e-title', sh).focus(), 250);
    },
  });
  actions.saveEvent = () => {
    const sh = root;
    const title = $('#e-title', sh).value.trim(); if (!title) { toast('제목을 입력해 주세요'); return; }
    let start = $('#e-start', sh).value || S.sel; let end = $('#e-end', sh).value || start;
    if (end < start) [start, end] = [end, start];
    const allDay = $('#e-allday', sh).classList.contains('on');
    let st = $('#e-st', sh).value, et = $('#e-et', sh).value;
    if (!allDay && et && st && et <= st) et = `${pad(Math.min(23, +st.slice(0, 2) + 1))}:${st.slice(3)}`;
    const hlc = ($('.hl-pick .on', sh) || { dataset: {} }).dataset.c || '';
    const proposal = !!($('#e-proposal', sh) && $('#e-proposal', sh).classList.contains('on'));
    const tto = !allDay && !!($('#e-ttonly', sh) && $('#e-ttonly', sh).classList.contains('on'));
    const data = { ttOnly: tto, proposal, ttColor: allDay ? '' : hlc, title, type: $('#e-type .on', sh).dataset.v, allDay, start, end, startTime: allDay ? '' : st, endTime: allDay ? '' : et, shared: $('#e-shared', sh).classList.contains('on'), deadline: $('#e-deadline', sh).classList.contains('on'), memo: $('#e-memo', sh).value.trim() };
    if (proposal) data.shared = true; // 제안도 상대 캘린더에 보임
    if (isNew) {
      db.events.push({ id: uid(), owner: ME, createdAt: Date.now(), sharedAt: data.shared ? Date.now() : null, ...data });
      if (proposal) notify('event', `${me().name}님이 일정을 제안했어요: ${title} (${fmtDate(start)})`);
      else if (data.shared) notify('event', `${me().name}님이 공유 일정을 추가했어요: ${title} (${fmtDate(start)})`);
    } else {
      const t = db.events.find((x) => x.id === ev.id);
      if (data.shared && !t.shared) t.sharedAt = Date.now();
      const wasProp = t.proposal; Object.assign(t, data);
      if (proposal && !wasProp) notify('event', `${me().name}님이 일정을 제안했어요: ${title} (${fmtDate(start)})`);
      else if (data.shared) notify('event', `${me().name}님이 ${proposal ? '제안 일정' : '공유 일정'}을 수정했어요: ${title}`);
    }
    save(); closeSheet(); render(); toast(isNew ? '일정을 등록했어요' : '수정했어요');
  };
  actions.deleteEvent = () => confirmSheet('이 일정을 삭제할까요?', esc(e.title), '삭제', () => {
    db.events = db.events.filter((x) => x.id !== ev.id); save(); render(); toast('삭제했어요');
  }, true);
}

/* 일정 상세 — 사각형을 누르면 메모가 등장 */
function eventDetail(e) {
  const mine = e.owner === ME;
  const dayMemos = memosOn(e.start);
  const when = e.allDay || e.start !== e.end || !e.startTime
    ? (e.start === e.end ? `${fmtDate(e.start)} · 하루 종일` : `${fmtDate(e.start)} – ${fmtDate(e.end)}`)
    : `${fmtDate(e.start)} · ${timeLabel(e.startTime)} – ${timeLabel(e.endTime)}`;
  openSheet(`
    <div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${esc(e.title)}</h3>${mine ? `<button class="icon-btn" data-act="editEvent">수정</button>` : '<span></span>'}</div>
    <div class="kv"><b>언제</b><span>${when}</span></div>
    <div class="kv"><b>종류</b><span class="chip" style="--c:${colorOf(e)}">${e.proposal ? '제안 · ' : e.shared ? '공유 · ' : ''}${CAT[e.type] || '일정'}</span></div>
    ${e.proposal ? (mine ? `<div class="kv"><b>제안</b><span>${esc(you().name)}의 답을 기다리는 중</span></div>` : `<div class="prop-ask"><p>${esc(db.users[e.owner].name)}의 제안이에요</p><div><button class="btn ghost" data-act="propNo" data-id="${e.id}">거절</button><button class="btn" data-act="propYes" data-id="${e.id}">좋아요</button></div></div>`) : ''}
    ${e.deadline ? `<div class="kv"><b>마감</b><span>◢ ${fmtDate(e.end)}까지</span></div>` : ''}
    <div class="kv"><b>누구</b><span>${mine ? '내 일정' : esc(db.users[e.owner].name) + '의 일정'}</span></div>
    <div class="lbl-sm" style="margin-top:14px">메모</div>
    ${e.memo ? `<div class="detail-memo">${esc(e.memo)}</div>` : ''}
    ${dayMemos.map((m) => `<div class="detail-memo">${m.image ? `<img src="${m.image}" alt="" />` : ''}${esc(m.text)}<div class="s" style="font-size:.75em;color:var(--muted);margin-top:4px">${m.owner === ME ? '나' : esc(you().name)} · ${clockLabel(m.createdAt)}</div></div>`).join('')}
    ${(e.notes || []).map((n) => `<div class="detail-memo note"><span class="note-mark ${n.by === e.owner ? 'sq' : ''}"></span>${esc(n.text)}<div class="s" style="font-size:.75em;color:var(--muted);margin-top:4px">${esc(whoName(n.by))} · ${ago(n.at)}</div></div>`).join('')}
    ${!e.memo && !dayMemos.length && !(e.notes || []).length ? '<div class="empty" style="padding:14px 0">이 날의 메모가 없어요</div>' : ''}
    ${!mine && db.users[e.owner].allowAccess ? '<button class="btn block" data-act="noteOpen" style="margin-top:8px">이 일정에 메모 남기기</button>' : ''}
    <button class="btn ghost block" data-act="memoForDay" data-date="${e.start}" style="margin-top:8px">이 날짜에 메모 쓰기</button>
    <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="evToPhone">휴대폰 캘린더에 추가</button><a class="btn ghost" style="display:grid;place-items:center;text-decoration:none" href="${googleURL(e)}" target="_blank" rel="noopener">구글 캘린더에 추가</a></div>
  `);
  actions.editEvent = () => { closeSheet(); eventSheet(e); };
  actions.noteOpen = () => { closeSheet(); noteSheet(e); };
  actions.evToPhone = () => shareOrDownload(buildICS([e]), `${e.title.replace(/[\\/:*?"<>|]/g, '') || 'event'}.ics`);
}

/* 서식 있는 메모: 굵게 · 기울임 · 밑줄 · 가로선 */
const RTE = [['bold', '<b>B</b>', '굵게'], ['italic', '<i>I</i>', '기울임'], ['underline', '<u>U</u>', '밑줄'], ['strikeThrough', '<s>S</s>', '가로선']];
const rteBar = (photo) => `<div class="rte-bar">${RTE.map(([c, l, t]) => `<button type="button" data-cmd="${c}" aria-label="${t}">${l}</button>`).join('')}${photo ? '<button type="button" class="rte-photo" id="m-photo-btn" aria-label="사진 추가"><img src="assets/icons/photo.png" alt="" /></button>' : ''}</div>`;
function bindRte(sh) {
  try { document.execCommand('styleWithCSS', false, false); } catch { /* 무시 */ }
  $$('.rte-bar button', sh).forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.preventDefault()); // 글자 선택이 풀리지 않게
    b.addEventListener('click', () => { document.execCommand(b.dataset.cmd); refresh(); });
  });
  const refresh = () => $$('.rte-bar button', sh).forEach((b) => { let on = false; try { on = document.queryCommandState(b.dataset.cmd); } catch { /* 무시 */ } b.classList.toggle('on', on); });
  if (window.__rteSel) document.removeEventListener('selectionchange', window.__rteSel);
  window.__rteSel = refresh; document.addEventListener('selectionchange', refresh);
}
/* 허용한 서식만 남기고 나머지는 지움 */
function cleanHTML(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const OK = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, BR: 1, DIV: 1, P: 1, H3: 1, UL: 1, OL: 1, LI: 1, HR: 1, FONT: 1 };
  const walk = (node) => [...node.childNodes].forEach((c) => {
    if (c.nodeType === 1) { walk(c); if (!OK[c.tagName]) c.replaceWith(...c.childNodes); else [...c.attributes].forEach((a) => { if (!(c.tagName === 'FONT' && a.name === 'color' && /^#[0-9a-f]{6}$/i.test(a.value))) c.removeAttribute(a.name); }); }
    else if (c.nodeType !== 3) c.remove();
  });
  const r = doc.body.firstChild; walk(r); return r.innerHTML;
}
const memoHTML = (m) => (m.html ? cleanHTML(m.html) : esc(m.text || '').replace(/\n/g, '<br>'));

/* 메모 작성 / 수정: 날짜·색 → 서식 → 큰 글 칸 → 상대에게 보내기 → 사진 추가 */
function memoCompose(opts = {}) {
  const m = opts.memo || null;
  let image = m ? m.image : '';
  const date = m ? m.date : (opts.date || todayStr());
  let pickedColor = (m && m.color) || me().colors.memo;
  const colors = MEMO_COLORS.includes(pickedColor) ? MEMO_COLORS : [pickedColor, ...MEMO_COLORS];
  const draw = (sh) => {
    $('#m-photo', sh).innerHTML = image ? `<img src="${image}" alt="" /><button class="rm" type="button" id="m-rm">${ICON.x}</button>` : '';
    $('#m-photo', sh).style.display = image ? '' : 'none';
    const rm = $('#m-rm', sh); if (rm) rm.onclick = (ev) => { ev.stopPropagation(); image = ''; draw(sh); };
  };
  openSheet(`
    <div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${m ? '메모 수정' : '메모'}</h3><button class="icon-btn" data-act="saveMemo">${ICON.check}</button></div>
    ${m && m.chat ? '' : `<div class="memo-top"><span class="mt-lbl">날짜</span><input type="date" id="m-date" class="date-pill" value="${date}" />
      <div class="memo-colors" id="m-colors">${colors.map((c) => `<button type="button" data-c="${c}" style="--c:${c}" class="${c === pickedColor ? 'on' : ''}" aria-label="메모지 색"></button>`).join('')}</div></div>`}
    ${rteBar(true)}
    <div class="memo-photo has" id="m-photo"></div>
    <div id="m-text" class="rte memo-big-input tinted" style="--mc:${pickedColor}" contenteditable="true" data-ph="메모를 남겨보세요">${m ? memoHTML(m) : esc(opts.text || '')}</div>
    <div class="switch-row">상대방에게 보내기<button class="switch ${(m ? m.toPartner : S.memoSend) ? 'on' : ''}" id="m-send"></button></div>
    <input type="file" accept="image/*" id="m-file" hidden />
  `, {
    full: true,
    bind: (sh) => {
      draw(sh);
      $('#m-photo-btn', sh).onclick = () => $('#m-file', sh).click();
      $('#m-file', sh).onchange = async (ev) => { const f = ev.target.files[0]; if (f) { image = await shrinkImage(f); draw(sh); } };
      $('#m-send', sh).onclick = (ev) => ev.currentTarget.classList.toggle('on');
      bindRte(sh);
      $$('#m-colors button', sh).forEach((b) => { b.onclick = () => { pickedColor = b.dataset.c; $$('#m-colors button', sh).forEach((x) => x.classList.toggle('on', x === b)); $('#m-text', sh).style.setProperty('--mc', pickedColor); }; });
    },
  });
  actions.saveMemo = () => {
    const ed = $('#m-text', root); const t = ed.innerText.trim(); const html = cleanHTML(ed.innerHTML);
    if (!t && !image) { toast('메모나 사진을 넣어주세요'); return; }
    const send = $('#m-send', root).classList.contains('on');
    const d = ($('#m-date', root) || {}).value || date;
    if (m) {
      const was = m.toPartner;
      Object.assign(m, { text: t, html, image, date: d, toPartner: send, editedAt: Date.now(), color: m.chat ? m.color : pickedColor });
      if (send && !was) notify('memo', `${me().name}님이 메모를 보냈어요: ${t || '사진'}`);
      save(); closeSheet(); render(false, true); toast('메모를 고쳤어요');
    } else { closeSheet(); addMemo(t, image, d, send, null, false, pickedColor, html); }
  };
}
const MEMO_COLORS = ['#6dbb6d', '#ffd66b', '#ff9fb5', '#8ec5ff', '#c3a6ff', '#ffb47a'];
function addMemo(text, image, date, send, replyTo = null, chat = false, color = '', html = '') {
  db.memos.push({ id: uid(), owner: ME, date, text, image, toPartner: send, createdAt: Date.now(), replyTo, chat, ...(color ? { color } : {}), ...(html ? { html } : {}) });
  if (send) notify('memo', chat ? `${me().name}: ${text || '사진'}` : `${me().name}님이 메모를 보냈어요: ${text || '사진'}`);
  save();
  render();
  if (!chat) toast(send ? `${you().name}에게 메모를 보냈어요` : '메모를 저장했어요');
}
async function shrinkImage(file, max = 900) {
  const draw = (src, w, h) => { const k = Math.min(1, max / Math.max(w, h)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72); };
  try { if (window.createImageBitmap) { const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); const out = draw(bm, bm.width, bm.height); bm.close && bm.close(); return out; } } catch { /* 아래 방식으로 */ }
  return new Promise((res) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { try { res(draw(img, img.naturalWidth || img.width, img.naturalHeight || img.height)); } catch { res(''); } URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); res(''); };
    img.src = url;
  });
}

/* ================= 갤러리 사진 (정사각형 + 확대/위치 조정) ================= */
/* 사진 고르기: 아이폰 Safari는 화면에 붙어 있지 않은 파일 입력을 버릴 수 있어서 잠깐 붙여 둠 (사진 '비공개 접근'이어도 고른 사진은 올라감) */
function filePicker(multiple, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple;
  i.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
  document.body.appendChild(i);
  const done = () => setTimeout(() => i.remove(), 1000);
  i.addEventListener('change', () => { const fs = [...(i.files || [])]; done(); if (fs.length) cb(fs); });
  i.addEventListener('cancel', done);
  i.click();
}
function pickFile(cb) { filePicker(false, (fs) => cb(fs[0])); }
function pickFiles(cb) { filePicker(true, cb); }
/* 정사각형 가운데 자르기 (여러 장 올릴 때) */
function autoSquare(src, out = 640) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { const s0 = Math.min(img.width, img.height); const c = document.createElement('canvas'); c.width = out; c.height = out;
      c.getContext('2d').drawImage(img, (img.width - s0) / 2, (img.height - s0) / 2, s0, s0, 0, 0, out, out); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => res(''); img.src = src;
  });
}
/* 사진 올리기: 한 장이면 확대·위치 조정, 여러 장이면 가운데를 정사각형으로 */
async function addPhotos(files, date, onCal = false) {
  files = files.filter((f) => !f.type || /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif)$/i.test(f.name || ''));
  if (!files.length) { toast('사진 파일이 아니에요'); return; }
  if (files.length === 1) {
    const src = await shrinkImage(files[0], 1080);
    if (!src) { toast('사진을 열 수 없어요'); return; }
    cropSheet(src, (img) => photoInfoSheet([{ img, src }], date, onCal));
    return;
  }
  toast(`${files.length}장을 준비하는 중…`);
  const items = [];
  let failed = 0;
  for (const f of files.slice(0, 30)) { const src = await shrinkImage(f, 1080); if (src) items.push({ img: await autoSquare(src), src }); else failed++; }
  if (!items.length) { toast('사진을 열 수 없어요. 다른 사진으로 해볼까요?'); return; }
  if (failed) toast(`${failed}장은 열 수 없어서 빼고 올려요`);
  photoInfoSheet(items, date, onCal);
}
function photoInfoSheet(items, date = todayStr(), onCal = false) {
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${items.length > 1 ? `사진 ${items.length}장` : '사진'} 올리기</h3><button class="icon-btn" data-act="phSave">${ICON.check}</button></div>
    <div class="ph-preview">${items.map((x) => `<img src="${x.img}" alt="" />`).join('')}</div>
    <div class="date-row"><span>날짜</span><input type="date" id="ph-date" class="date-pill" value="${date}" /></div>
    <div class="field"><label>메모</label><textarea id="ph-cap" rows="2" placeholder="사진에 남길 메모 (선택)"></textarea></div>
    <div class="switch-row">달력에도 붙이기<button class="switch ${onCal ? 'on' : ''}" id="ph-cal"></button></div>
    <p class="note" style="padding:0">사진은 공유 갤러리에 올라가요. ‘달력에도 붙이기’를 켜면 그 날짜 달력(사진 보기)에도 보여요.</p>`, { bind: (sh) => { $('#ph-cal', sh).onclick = (e) => e.currentTarget.classList.toggle('on'); } });
  actions.phSave = () => {
    const d = $('#ph-date', root).value || date; const cap = $('#ph-cap', root).value.trim();
    const cal = $('#ph-cal', root).classList.contains('on');
    const had = photosOn(d); const base = had.length;
    if (cal) had.forEach((g, k) => { if (g.ord !== k) g.ord = k; }); // 먼저 있던 사진이 대표·앞자리를 그대로 지키게
    items.forEach((x, i) => db.gallery.push({ id: uid(), owner: ME, date: d, img: x.img, src: x.src || '', caption: cap, at: Date.now() + i, onCal: cal, ...(cal ? { ord: base + i } : {}) }));
    notify('photo', `${me().name}님이 사진 ${items.length > 1 ? items.length + '장을' : '을'} 올렸어요 (${fmtDate(d)})`);
    save(); closeSheet(); render(); toast(`사진을 올렸어요 · ${you().name}에게도 보여요`);
  };
}
/* 사진 크게 보기: 정보 + 메모 */
function photoViewer(g) {
  const mine = g.owner === ME;
  const dayMemos = memosOn(g.date);
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${fmtDate(g.date)}</h3><button class="icon-btn" data-act="phShare" aria-label="공유">${ICON.share}</button></div>
    <img class="photo-view" src="${g.img}" alt="" />
    <div class="ph-info">
      <div class="kv"><b>올린 사람</b><span>${esc(whoName(g.owner))}</span></div>
      <div class="kv"><b>올린 시간</b><span>${fmtDate(ymd(new Date(g.at)))} ${clockLabel(g.at)}</span></div>
    </div>
    <div class="lbl-sm">메모</div>
    ${mine ? `<div class="field"><textarea id="g-cap" rows="2" placeholder="이 사진에 메모 남기기">${esc(g.caption || '')}</textarea></div>
      <div class="date-row"><span>날짜</span><input type="date" id="g-date" class="date-pill" value="${g.date}" /></div>`
      : (g.caption ? `<div class="detail-memo">${esc(g.caption)}</div>` : '<div class="empty" style="padding:8px 0">사진 메모가 없어요</div>')}
    ${dayMemos.length ? `<div class="lbl-sm">이 날의 메모</div>${dayMemos.map((m) => `<div class="detail-memo">${esc(m.text) || '사진'}<div class="s" style="font-size:.75em;color:var(--muted);margin-top:4px">${esc(whoName(m.owner))}</div></div>`).join('')}` : ''}
    ${mine ? `<div class="switch-row">달력에도 붙이기<button class="switch ${g.onCal ? 'on' : ''}" id="g-cal"></button></div>
      <div class="actions"><button class="btn" data-act="gSave">저장</button><button class="btn ghost" data-act="gAdjust">확대 · 위치 조정</button></div>` : ''}
    <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="gDay">이 날 일정 보기</button>${mine ? '<button class="btn danger" data-act="gDelete">삭제</button>' : ''}</div>`);
  const gc = $('#g-cal', root); if (gc) gc.onclick = (e) => e.currentTarget.classList.toggle('on');
  actions.gSave = () => { g.caption = $('#g-cap', root).value.trim(); g.date = $('#g-date', root).value || g.date; g.onCal = $('#g-cal', root).classList.contains('on'); save(); closeSheet(); render(); toast('저장했어요'); };
  actions.gAdjust = () => { closeSheet(); cropSheet(g.src || g.img, (img) => { g.img = img; save(); render(); toast('조정했어요'); photoViewer(g); }); };
  actions.gDelete = () => confirmSheet('이 사진을 삭제할까요?', `${esc(you().name)}의 갤러리에서도 사라져요`, '삭제', () => { db.gallery = db.gallery.filter((x) => x.id !== g.id); if (window.nneowCloud && window.nneowCloud.forget) window.nneowCloud.forget('gallery', g.id); save(); render(); }, true);
  actions.gDay = () => { closeSheet(); const d = parse(g.date); S.month = { y: d.getFullYear(), m: d.getMonth() }; go('day', { sel: g.date, viewPartner: false }); };
  actions.phShare = async () => {
    try {
      const blob = await (await fetch(g.img)).blob(); const file = new File([blob], `nneow-${g.date}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
      const a = document.createElement('a'); a.href = g.img; a.download = file.name; a.click();
    } catch { /* 취소 */ }
  };
}
/* 사진 크게 보기: 위(날짜·시간·휴지통) · 사진(원래 비율) · 공유/좋아요/댓글 · 아래 작은 사진들(옆으로 넘김) */
const galMatch = (g) => (S.galFilter === 'meal' ? !!g.meal : !g.meal && (S.galFilter === 'me' ? g.owner === ME : S.galFilter === 'you' ? g.owner === YOU : true)); // 밥 사진은 '밥'에만 · 노트북은 나/상대도
const galleryName = () => (db.settings && db.settings.galleryName) || '갤러리';
const galleryList = () => db.gallery.slice().sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at).filter(galMatch);
SCREENS.photo = () => {
  const list = galleryList(); const g = db.gallery.find((x) => x.id === S.photoId) || list[0];
  if (!g) return `<section class="screen">${topbar('사진')}<div class="empty">사진이 없어요</div></section>`;
  S.photoId = g.id;
  const likes = Object.values(g.likes || {}).filter(Boolean).length; const liked = !!(g.likes && g.likes[ME]);
  const cs = g.comments || [];
  return `<section class="screen pv">
    ${topbar(fmtDate(g.date), g.owner === ME ? `<span class="pv-top"><button class="icon-btn" data-act="pvDelete" aria-label="삭제">${ICON.trash}</button><button class="icon-btn" data-act="pvMemo" aria-label="메모">${ICON.dots}</button></span>` : '')}
    <div class="scroll">
      <div class="pv-main" id="pv-main"><img src="${g.src || g.img}" alt="" /></div>
      <div class="pv-strip" id="pv-strip">${list.map((x) => `<button class="${x.id === g.id ? 'on' : ''}" data-act="pvPick" data-id="${x.id}" id="pv-${x.id}"><img src="${x.img}" alt="" loading="lazy" /></button>`).join('')}</div>
      <div class="pv-actions">
        <button class="icon-btn pv-share" data-act="pvShare" aria-label="공유">${ICON.share}</button>
        <button class="pv-count" data-act="pvComments">댓글 ${cs.length}개 · 좋아요 ${likes}개</button>
        <button class="pv-like ${liked ? 'on' : ''}" data-act="pvLike" aria-label="좋아요"><svg class="ico" viewBox="0 0 24 24"><path d="M7 10.5V20H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1zM7 10.5l3.6-6.3a1.8 1.8 0 0 1 3.3 1.3L13 9.5h5.2a2 2 0 0 1 2 2.4l-1.3 6.4a2 2 0 0 1-2 1.7H7"/></svg></button>
      </div>
      ${g.caption ? `<div class="pv-cap"><b>${esc(whoName(g.owner))}</b> ${esc(g.caption)}</div>` : ''}
    </div>
  </section>`;
};
/* 댓글 n개 · 좋아요 n개 누르면 → 댓글 창 */
function photoComments() {
  const g = db.gallery.find((x) => x.id === S.photoId); if (!g) return;
  const cs = g.comments || [];
  openSheet(`<div class="sheet-head"><span></span><h3>댓글 ${cs.length}개</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    ${g.caption ? `<div class="pv-post"><img src="${g.img}" alt="" /><div><b>${esc(whoName(g.owner))}</b><p>${esc(g.caption)}</p><em>${fmtDate(g.date)} · 좋아요 ${Object.values(g.likes || {}).filter(Boolean).length}개</em></div></div>` : ''}
    <div class="pv-comments">${cs.map((c) => `<div class="cm"><b>${esc(whoName(c.by))}</b><span>${esc(c.text)}</span><em>${ago(c.at)}</em></div>`).join('') || '<div class="empty" style="padding:16px 0">첫 댓글을 남겨보세요</div>'}</div>
    <form class="composer pv-form" data-form="photoCmt"><input name="text" id="pc-input" placeholder="댓글 달기" autocomplete="off" enterkeyhint="send" /><button class="icon-btn send" type="submit" aria-label="댓글 보내기">${ICON.send}</button></form>`,
  { bind: (sh) => setTimeout(() => { const i = $('#pc-input', sh); if (i) i.focus(); }, 250) });
}
after.photo = () => {
  const st = $('#pv-' + S.photoId); const strip = $('#pv-strip');
  if (st && strip) strip.scrollLeft = st.offsetLeft - strip.clientWidth / 2 + st.offsetWidth / 2;
  const main = $('#pv-main'); let sx = 0;
  main.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  main.addEventListener('touchend', (e) => { // 큰 사진을 옆으로 밀어도 넘어감
    const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) < 60) return;
    const list = galleryList(); const i = list.findIndex((x) => x.id === S.photoId); const n = list[i + (dx < 0 ? 1 : -1)];
    if (n) { S.photoId = n.id; history.replaceState({ screen: 'photo', photoId: n.id }, ''); render(); }
  });
};

/* 달력 사진 모드에서 날짜 누르기 */
function photoDay(s) {
  const list = photosOn(s);
  const left = MAX_DAY_PHOTOS - list.length;
  const upload = () => {
    if (left <= 0) { toast(`하루에 사진은 ${MAX_DAY_PHOTOS}장까지예요`); return; }
    pickFiles((files) => { if (files.length > left) toast(`${left}장만 올릴게요 (하루 ${MAX_DAY_PHOTOS}장까지)`); addPhotos(files.slice(0, left), s, true); });
  };
  if (!list.length) { upload(); return; }
  const title = dayTitle(s);
  openSheet(`<div class="sheet-head"><span></span><h3>${fmtDate(s)}</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    ${title ? `<div class="dp-title">${esc(title)}</div>` : ''}
    <div class="day-photos" id="day-photos">${list.map((g, i) => `<button class="dp-item ${i === 0 ? 'rep' : ''}" data-act="openPhoto" data-lp="dayPhoto" data-id="${g.id}" data-date="${s}"><img src="${g.src || g.img}" alt="" />${i === 0 ? '<span class="dp-rep">대표</span>' : ''}<span class="g-who ${g.owner === ME ? 'me' : 'you'}">${esc(whoName(g.owner).slice(0, 1))}</span></button>`).join('')}</div>
    <div class="dp-sub">${list.length}/${MAX_DAY_PHOTOS}장</div>
    <div class="actions"><button class="btn" data-act="phUpload">사진 올리기</button><button class="btn ghost" data-act="phDay">이 날 일정 보기</button></div>`);
  actions.phUpload = () => { closeSheet(); upload(); };
  actions.phDay = () => { closeSheet(); go('day', { sel: s }); };
}
/* 사진 꾹: 대표 사진으로 (맨 앞) */
function dayPhotoMenu(id, s) {
  const list = photosOn(s); const g = list.find((x) => x.id === id); if (!g) return;
  if (list[0] === g) { toast('이미 대표 사진이에요'); return; }
  openSheet(`<div class="dp-menu-img"><img src="${g.img}" alt="" /></div>
    <div class="actions col"><button class="btn block" data-act="dpRep">대표 사진으로 (맨 앞)</button></div>`, { center: true });
  actions.dpRep = () => { const arr = [g, ...list.filter((x) => x.id !== id)]; arr.forEach((x, k) => { x.ord = k; }); save(); closeSheet(); render(); photoDay(s); };
}
/* 사진 캘린더에서 날짜 꾹 → 사진 제목 (한 칸) */
const dayEntry = (s) => { const l = db.dayNotes.filter((x) => x.date === s).sort((a, b) => a.at - b.at); return l[l.length - 1] || null; };
const dayTitle = (s) => { const e = dayEntry(s); return e ? (e.text || '') : ''; };
/* 갤러리 캘린더에서 날짜 꾹 → 제목 + 메모 (제목은 칸 윗줄, 메모는 '교환 메모'에서) */
function dayNoteSheet(s) {
  const e = dayEntry(s);
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${fmtDate(s)}</h3><button class="icon-btn" data-act="dnSave">${ICON.check}</button></div>
    <div class="field"><label>제목</label><input id="dn-text" maxlength="20" value="${esc(e ? e.text || '' : '')}" placeholder="사진 제목" enterkeyhint="next" /></div>
    <div class="field"><label>메모</label><textarea id="dn-memo" rows="6" placeholder="이 날의 이야기를 남겨보세요">${esc(e ? e.memo || '' : '')}</textarea></div>`,
  { bind: (sh) => setTimeout(() => { const i = $('#dn-text', sh); if (!i) return; i.focus(); i.setSelectionRange(i.value.length, i.value.length);
    i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); $('#dn-memo', sh).focus(); } }); }, 250) });
  actions.dnSave = () => {
    const t = (($('#dn-text', root) || {}).value || '').trim(); const m = (($('#dn-memo', root) || {}).value || '').trim();
    const cur = dayEntry(s);
    db.dayNotes = db.dayNotes.filter((x) => x.date !== s || x === cur); // 하루에 하나
    if (!t && !m) { db.dayNotes = db.dayNotes.filter((x) => x !== cur); }
    else if (cur) { Object.assign(cur, { text: t, memo: m, editedAt: Date.now() }); }
    else { db.dayNotes.push({ id: uid(), owner: ME, date: s, text: t, memo: m, at: Date.now(), likes: {}, comments: [] }); if (m) notify('memo', `${me().name}님이 ${fmtDate(s)} 교환 메모를 남겼어요`); }
    save(); closeSheet(); render();
  };
}

/* ---------- 버킷: 화면① LIST 모양으로 제목이 줄줄이, 누르면 메모·내용 더 넣기 ---------- */
const bkDate = (d) => { const x = parse(d); return `${x.getFullYear() !== new Date().getFullYear() ? `${String(x.getFullYear()).slice(2)}.` : ''}${x.getMonth() + 1}.${x.getDate()} 이룸`; };
/* 버킷을 이뤘을 때: 상대에게 알림 */
function bucketDone(b, date) {
  const was = b.done;
  Object.assign(b, { done: true, doneDate: date || todayStr(), doneBy: ME, doneAt: Date.now() });
  if (!was) notify('bucket', `${me().name}님이 버킷을 이뤘어요: ${b.title}`);
}
/* 체크 → 언제 이뤘는지 날짜 고르기 */
function bucketDoneSheet(b) {
  openSheet(`<div class="sheet-head"><span></span><h3>언제 이뤘어요?</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <div class="confirm-sub" style="margin-top:-6px">${esc(b.title)}</div>
    <div class="date-row"><span>이룬 날</span><input type="date" id="bkd-date" class="date-pill" value="${b.doneDate || todayStr()}" max="${todayStr()}" /></div>
    <button class="btn block" data-act="bkdOk" style="margin-top:12px">이뤘어요</button>`);
  actions.bkdOk = () => { bucketDone(b, $('#bkd-date').value || todayStr()); save(); closeSheet(); render(false, true); toast('축하해요! 이뤘어요'); };
}
const bucketList = () => db.buckets.slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || a.at - b.at);
function bucketHTML() {
  const list = bucketList(); const done = list.filter((b) => b.done).length;
  return `<div class="list-screen bucket-screen">
    <div class="bk-count">${esc(me().name)} · ${esc(you().name)}가 함께 채우는 버킷 리스트${list.length ? ` · ${done} / ${list.length} 이뤘어요` : ''}</div>
    <div class="scroll" id="list-scroll">
      <ul class="todo-list">
        ${list.map((b) => `<li class="todo bk ${b.done ? 'done' : ''}" data-act="bucketOpen" data-id="${b.id}">
          <button class="chk ${b.done ? 'on' : ''}" data-act="bucketToggle" data-id="${b.id}" aria-label="이뤘어요">${b.done ? ICON.check : ''}</button>
          <span class="txt">${esc(b.title)}</span>
          ${b.memo ? '<span class="bk-has" aria-label="메모 있음"></span>' : ''}
          ${b.done && b.doneDate ? `<span class="todo-when bk-when">${bkDate(b.doneDate)}</span>` : ''}
          ${b.owner !== ME ? `<span class="tag">${esc(you().name)}</span>` : ''}
        </li>`).join('')}
        ${S.bucketAdd ? `<li class="todo"><span class="chk"></span><form data-form="bucketAdd" class="quick-form one-line"><input name="text" id="quick-input" placeholder="하고 싶은 것" autocomplete="off" enterkeyhint="done" /><button type="submit" class="chk quick-save" aria-label="저장">${ICON.check}</button></form></li>`
          : list.length ? '' : '<li class="empty">같이 하고 싶은 걸 적어보세요<br/>빈 곳이나 ＋를 누르면 바로 적을 수 있어요</li>'}
      </ul>
      <div class="list-space"></div>
    </div>
  </div>${checkFab()}<button class="fab" data-act="bucketNew" aria-label="버킷 추가">${ICON.plus}</button>`;
}
function afterBucket() {
  const sc = $('#list-scroll'); let sy = 0;
  sc.addEventListener('pointerdown', (e) => { sy = e.clientY; });
  sc.addEventListener('pointerup', (e) => {
    if (e.target.closest('.todo:not(.empty), button, input, form')) return;
    if (Math.abs(e.clientY - sy) > 12 || S.bucketAdd) return;
    S.bucketAdd = true; render(false, true);
  });
  const i = $('#quick-input'); if (i) oneLineInput(i, () => { S.bucketAdd = false; render(false, true); });
}
function bucketSheet(b) {
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>버킷</h3><button class="icon-btn" data-act="bkSave">${ICON.check}</button></div>
    <div class="field"><input id="bk-title" value="${esc(b.title)}" placeholder="제목" /></div>
    <div class="field"><textarea id="bk-memo" rows="7" placeholder="메모나 내용을 더 적어보세요 (장소, 날짜, 준비물…)">${esc(b.memo || '')}</textarea></div>
    <div class="switch-row">이뤘어요<button class="switch ${b.done ? 'on' : ''}" id="bk-done"></button></div>
    <div class="date-row bk-date-row" ${b.done ? '' : 'hidden'}><span>이룬 날</span><input type="date" id="bk-date" class="date-pill" value="${b.doneDate || todayStr()}" max="${todayStr()}" /></div>
    <p class="note" style="padding:4px 0 8px">${esc(whoName(b.owner))} · ${fmtDate(ymd(new Date(b.at)))}${b.editedBy && b.editedBy !== b.owner ? ` · ${esc(whoName(b.editedBy))}가 고침` : ''}</p>
    <button class="btn danger block" data-act="bkDel">삭제</button>`, { bind: (sh) => { $('#bk-done', sh).onclick = (x) => { const on = x.currentTarget.classList.toggle('on'); $('.bk-date-row', sh).hidden = !on; }; } });
  actions.bkSave = () => {
    const t = $('#bk-title').value.trim(); if (!t) { toast('제목을 적어주세요'); return; }
    const m = $('#bk-memo').value.trim(); const d = $('#bk-done').classList.contains('on');
    if (t !== b.title || m !== (b.memo || '')) b.editedBy = ME;
    Object.assign(b, { title: t, memo: m });
    if (d) bucketDone(b, $('#bk-date').value || todayStr());
    else Object.assign(b, { done: false, doneDate: null, doneAt: null, doneBy: null });
    save(); closeSheet(); render(false, true);
  };
  actions.bkDel = () => confirmSheet('이 버킷을 지울까요?', esc(b.title), '지우기', () => { db.buckets = db.buckets.filter((x) => x !== b); save(); render(false, true); }, true);
}

/* ---------- 메모 알림 확인 (＋ 옆 ✓) ---------- */
const checkFab = (alone) => { const n = unreadMemos(); return `<button class="fab fab-check ${alone ? 'alone' : ''}" data-act="memoAlerts" aria-label="메모 알림 확인">${ICON.check}${n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}</button>`; };
function memoAlertsSheet() {
  const list = memoNotifs().slice(0, 50);
  openSheet(`<div class="sheet-head"><span></span><h3>메모 알림</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    ${list.length ? `<div class="na-list">${list.map((n) => `<div class="na-item ${n.read ? '' : 'new'}"><span class="na-dot"></span><div><div class="na-t">${esc(n.text)}</div><div class="na-s">${ago(n.at)}</div></div></div>`).join('')}</div>` : '<div class="empty" style="padding:24px 0">새 메모 알림이 없어요</div>'}`, {
    bind: () => { // 확인했으니 읽음 처리 → 메모 아이콘 위 숫자 사라짐
      let ch = false; db.notifs.forEach((n) => { if (n.to === ME && MEMO_NOTIF.includes(n.type) && !n.read) { n.read = true; ch = true; } });
      if (ch) save();
    },
  });
}

/* ---------- 교환 메모: 갤러리 캘린더에서 쓴 메모들 ---------- */
const diaryEntries = () => db.dayNotes.filter((x) => x.text || x.memo).sort((a, b) => b.date.localeCompare(a.date));
function swapMemoHTML() {
  const list = diaryEntries();
  const tools = `<div class="memo-tools"><span class="mt-count">${list.length}개의 교환 메모</span>
    <div class="viewtog"><button data-act="memoView" data-v="list" class="${S.memoView === 'list' ? 'on' : ''}" aria-label="목록">${ICON.list}</button><button data-act="memoView" data-v="grid" class="${S.memoView === 'grid' ? 'on' : ''}" aria-label="바둑판">${ICON.grid}</button></div></div>`;
  if (!list.length) return `${tools}<div class="scroll"><div class="empty">갤러리 캘린더에서 날짜를 꾹 눌러<br/>제목과 메모를 남겨보세요</div></div>`;
  const ph = (x) => photosOn(x.date)[0];
  const body = S.memoView === 'grid'
    ? `<div class="memo-grid">${list.map((x) => { const p = ph(x); return `<button class="mg-item sw-tile" style="--c:${db.users[x.owner].colors.memo}" data-act="openDiary" data-date="${x.date}">
        ${p ? `<img src="${p.img}" alt="" />` : `<span class="mg-text">${esc(x.memo || x.text)}</span>`}
        <span class="sw-cap">${esc(x.text || fmtDate(x.date))}</span></button>`; }).join('')}</div>`
    : `<div class="memo-list">${list.map((x) => { const p = ph(x); return `<div class="ml-wrap" style="--c:${db.users[x.owner].colors.memo}"><button class="ml-item" data-act="openDiary" data-date="${x.date}">
        <span class="ml-bar"></span>
        <div class="ml-body"><div class="ml-text">${esc(x.text || fmtDate(x.date))}</div>
        ${x.memo ? `<div class="sw-snip">${esc(x.memo)}</div>` : ''}
        <div class="ml-sub">${fmtDate(x.date)} · ${esc(whoName(x.owner))}${(x.comments || []).length ? ` · 댓글 ${x.comments.length}` : ''}</div></div>
        ${p ? `<img class="ml-img" src="${p.img}" alt="" />` : ''}</button></div>`; }).join('')}</div>`;
  return `${tools}<div class="scroll" id="memo-scroll">${body}<div style="height:90px"></div></div>${checkFab(true)}`;
}

/* ---------- 화면 (11): 교환 메모 크게 보기 — 날짜 / 사진 / 줄글 / 하트·댓글·좋아요 ---------- */
SCREENS.diary = () => {
  const all = diaryEntries().slice().reverse(); // 날짜 오름차순
  const x = all.find((y) => y.date === S.diaryDate) || all[all.length - 1];
  if (!x) return `<section class="screen">${topbar('교환 메모')}<div class="empty">교환 메모가 없어요</div></section>`;
  S.diaryDate = x.date;
  const i = all.indexOf(x); const prev = all[i - 1], next = all[i + 1];
  const photos = photosOn(x.date);
  const likes = Object.values(x.likes || {}).filter(Boolean).length; const liked = !!(x.likes && x.likes[ME]);
  const cs = x.comments || [];
  return `<section class="screen diary">
    ${topbar(`<span class="dt-nav"><button data-act="diaryGo" data-date="${prev ? prev.date : ''}" ${prev ? '' : 'disabled'} aria-label="이전 메모">${ICON.left}</button><span class="dt-btn">${fmtDate(x.date)}</span><button data-act="diaryGo" data-date="${next ? next.date : ''}" ${next ? '' : 'disabled'} aria-label="다음 메모">${ICON.right}</button></span>`,
      `<button class="icon-btn" data-act="diaryEdit" aria-label="수정">${ICON.dots}</button>`)}
    <div class="scroll" id="diary-body">
      ${photos.length ? `<div class="dy-photos ${photos.length === 1 ? 'one' : ''}">${photos.map((g) => `<button class="dy-ph" data-act="openPhoto" data-id="${g.id}"><img src="${g.img}" alt="" /></button>`).join('')}</div>` : ''}
      ${x.text ? `<h2 class="dy-title">${esc(x.text)}</h2>` : ''}
      ${x.memo ? `<div class="dy-text">${esc(x.memo)}</div>` : '<div class="dy-text muted">메모가 없어요. 오른쪽 위 점 세 개로 적을 수 있어요</div>'}
      <div class="dy-meta">${esc(whoName(x.owner))}${x.editedAt ? ' · 수정됨' : ''}</div>
      <div class="pv-actions dy-actions">
        <button class="pv-like dy-heart ${liked ? 'on' : ''}" data-act="diaryLike" aria-label="하트">${ICON.heart}</button>
        <button class="pv-count" data-act="diaryComments">댓글 ${cs.length}개 · 좋아요 ${likes}개</button>
      </div>
    </div>
    <div class="heart-pop" id="heart-pop">${ICON.heart}</div>
  </section>`;
};
after.diary = () => {
  const body = $('#diary-body'); let sx = 0, sy = 0;
  if (!body) return; // 교환 메모가 하나도 없을 때
  body.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  body.addEventListener('touchend', (e) => { // 좌우로 밀면 이전/다음 메모
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || e.target.closest('.dy-photos')) return;
    const b = $(`[data-act=diaryGo]:${dx < 0 ? 'last-of-type' : 'first-of-type'}`); if (b && b.dataset.date) { S.diaryDate = b.dataset.date; history.replaceState({ screen: 'diary', diaryDate: S.diaryDate }, ''); render(); }
  });
};
function diaryComments() {
  const x = dayEntry(S.diaryDate); if (!x) return; const cs = x.comments || [];
  openSheet(`<div class="sheet-head"><span></span><h3>댓글 ${cs.length}개</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <div class="pv-comments">${cs.map((c) => `<div class="cm"><b>${esc(whoName(c.by))}</b><span>${esc(c.text)}</span><em>${ago(c.at)}</em></div>`).join('') || '<div class="empty" style="padding:16px 0">첫 댓글을 남겨보세요</div>'}</div>
    <form class="composer pv-form" data-form="diaryCmt"><input name="text" id="dc-input" placeholder="댓글 달기" autocomplete="off" enterkeyhint="send" /><button class="icon-btn send" type="submit" aria-label="보내기">${ICON.send}</button></form>`,
  { bind: (sh) => setTimeout(() => { const i = $('#dc-input', sh); if (i) i.focus(); }, 250) });
}
/* 휴대폰 갤러리 '공유 → nneow' 로 받은 사진 */
async function receiveShared() {
  if (!new URLSearchParams(location.search).has('share') || !('caches' in window)) return;
  history.replaceState(history.state, '', location.pathname);
  try {
    const cache = await caches.open('nneow-share');
    const meta = await cache.match('shared/meta'); if (!meta) return;
    const { count } = await meta.json(); const files = [];
    for (let i = 0; i < count; i++) { const r = await cache.match('shared/' + i); if (r) { const b = await r.blob(); files.push(new File([b], `shared-${i}.jpg`, { type: b.type || 'image/jpeg' })); } }
    await caches.delete('nneow-share');
    const run = () => { S.screen = 'gallery'; history.pushState({ screen: 'gallery' }, ''); render(true); addPhotos(files, todayStr()); };
    // 서버 데이터를 받은 뒤에 올려야 덮어쓰이지 않음
    if (CLOUD && C() && C().status !== 'live') { let n = 0; const t = setInterval(() => { if (C().status === 'live' || ++n > 30) { clearInterval(t); run(); } }, 500); } else run();
  } catch { /* 무시 */ }
}

/* ================= 스티커 · 콕 찌르기 · 상대 일정 메모 ================= */
function placeSticker(s, pos = {}) {
  if (hasEventOn(YOU, s)) { toast('일정이 있는 날에는 붙일 수 없어요'); return; }
  const kind = S.placing;
  db.stickers = db.stickers.filter((x) => !(x.from === ME && x.to === YOU && x.date === s));
  db.stickers.push({ id: uid(), from: ME, to: YOU, date: s, kind, at: Date.now(), x: pos.x ?? 0.5, y: pos.y ?? 0.78 });
  notify('sticker', `${me().name}님이 ${fmtDate(s)}에 ${STICKERS[kind].label} 스티커를 붙였어요`);
  S.placing = null; save(); render(); toastHTML(`${STICKERS[kind].svg} ${esc(you().name)}의 캘린더에 붙였어요`);
}
function stickerSheet(x) {
  const canRemove = x.from === ME || x.to === ME;
  openSheet(`<div class="stk-big">${STICKERS[x.kind] ? STICKERS[x.kind].svg : ''}</div>
    <div class="confirm-text">${esc(db.users[x.from].name)}의 ${STICKERS[x.kind] ? STICKERS[x.kind].label : ''} 스티커</div><div class="confirm-sub">${fmtDate(x.date)} · ${ago(x.at)}</div>
    <div class="actions"><button class="btn ghost" data-act="close">닫기</button>${canRemove ? '<button class="btn danger" data-act="stkRemove">떼기</button>' : ''}</div>`, { center: true });
  actions.stkRemove = () => { db.stickers = db.stickers.filter((y) => y.id !== x.id); save(); closeSheet(); render(); };
}
function pokeSheet() {
  openSheet(`<div class="poke-hand">${ICON.paw}</div><div class="confirm-text">${esc(you().name)}를 콕 찌를까요?</div>
    <div class="confirm-sub">${esc(you().name)}가 앱을 열자마자 이 메시지가 떠요</div>
    <div class="field"><input id="poke-text" maxlength="60" placeholder="보고 싶어!" /></div>
    <div class="actions"><button class="btn ghost" data-act="close">취소</button><button class="btn" data-act="pokeSend">콕 찌르기</button></div>`, { center: true });
  actions.pokeSend = () => {
    const text = $('#poke-text', root).value.trim() || '콕!';
    db.pokes.push({ id: uid(), from: ME, to: YOU, text, at: Date.now(), seenAt: null });
    if (db.pokes.length > 100) db.pokes = db.pokes.slice(-100);
    notify('poke', `${me().name}님이 콕 찔렀어요: ${text}`);
    save(); closeSheet(); toast(`${you().name}를 콕 찔렀어요`);
  };
}
/* 받은 '콕'은 앱에 들어오자마자 띄움 */
/* 상대의 SOS! / 검은 하트: 그것만 크게 띄우고, 누르면 사라짐 */
function showMoodAlert() {
  const m = db.moods[YOU];
  if (!m || !m.alert || m.alertSeen || Date.now() - m.at > 24 * HOUR || !notifPrefs().sos) return false;
  root.innerHTML = `<div class="overlay center mood-alert" data-act="moodAlertOk"><div class="ma-body">${m.alert === 'sos' ? '<span class="sos">SOS!</span>' : BLACK_HEART}</div></div>`;
  actions.moodAlertOk = () => { m.alertSeen = true; save(); root.innerHTML = ''; setTimeout(showPokes, 0); };
  return true;
}
function showPokes() {
  if ($('.overlay')) return;
  if (showMoodAlert()) return;
  const p = db.pokes.filter((x) => x.to === ME && !x.seenAt).sort((a, b) => a.at - b.at)[0];
  if (!p || !notifPrefs().poke) return;
  openSheet(`<div class="poke-hand shake">${ICON.paw}</div><div class="confirm-text">${esc(db.users[p.from].name)}님이 콕 찔렀어요!</div>
    <div class="poke-msg">${esc(p.text)}</div><div class="confirm-sub">${ago(p.at)}</div>
    <div class="actions"><button class="btn block" data-act="pokeOk">확인</button></div>`, { center: true });
  actions.pokeOk = () => { p.seenAt = Date.now(); save(); closeSheet(); };
}
function noteSheet(e) {
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>${esc(e.title)}에 메모</h3><button class="icon-btn" data-act="noteSave">${ICON.check}</button></div>
    <div class="confirm-sub" style="text-align:left">${esc(db.users[e.owner].name)}의 일정에 남기는 메모예요. 일정에 ● 표시로 보여요.</div>
    <div class="field"><textarea id="note-text" rows="3" placeholder="메모를 남겨보세요"></textarea></div>`, { bind: (sh) => setTimeout(() => $('#note-text', sh).focus(), 250) });
  actions.noteSave = () => {
    const t = $('#note-text', root).value.trim(); if (!t) { toast('메모를 입력해 주세요'); return; }
    e.notes = [...(e.notes || []), { id: uid(), by: ME, text: t, at: Date.now() }];
    notify('note', `${me().name}님이 ‘${e.title}’ 일정에 메모를 남겼어요`);
    save(); closeSheet(); render(); toast('메모를 남겼어요');
  };
}
function cropSheet(src, onDone) {
  let st = null;
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>사진 조정</h3><button class="icon-btn" data-act="cropOk">${ICON.check}</button></div>
    <div class="crop" id="crop"><img id="crop-img" src="${src}" alt="" draggable="false" /><div class="crop-grid"></div></div>
    <input type="range" id="crop-zoom" min="1" max="4" step="0.01" value="1" class="crop-zoom" aria-label="확대" />
    <p class="note" style="padding:6px 0 0;text-align:center">두 손가락으로 확대하고, 끌어서 위치를 맞춰주세요</p>`, {
    bind: (sh) => {
      const box = $('#crop', sh), img = $('#crop-img', sh), zoom = $('#crop-zoom', sh);
      const init = () => {
        const V = box.clientWidth, w = img.naturalWidth, h = img.naturalHeight;
        const base = V / Math.min(w, h);
        st = { V, w, h, base, z: 1, x: (V - w * base) / 2, y: (V - h * base) / 2 };
        img.style.width = w + 'px'; img.style.height = h + 'px';
        apply();
      };
      const apply = () => {
        const sc = st.base * st.z;
        st.x = Math.min(0, Math.max(st.V - st.w * sc, st.x));
        st.y = Math.min(0, Math.max(st.V - st.h * sc, st.y));
        img.style.transform = `translate(${st.x}px, ${st.y}px) scale(${sc})`;
        zoom.value = st.z;
      };
      const zoomTo = (nz, cx = st.V / 2, cy = st.V / 2) => {
        nz = Math.min(4, Math.max(1, nz)); const k = nz / st.z;
        st.x = cx - (cx - st.x) * k; st.y = cy - (cy - st.y) * k; st.z = nz; apply();
      };
      if (img.complete && img.naturalWidth) requestAnimationFrame(init); else img.onload = init;
      const pts = new Map(); let pinch = null;
      box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: st.z }; } });
      box.addEventListener('pointermove', (e) => {
        if (!st || !pts.has(e.pointerId)) return;
        const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 1) { st.x += e.clientX - prev.x; st.y += e.clientY - prev.y; apply(); }
        else if (pinch) { const [a, b] = [...pts.values()]; const r = box.getBoundingClientRect(); zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); }
      });
      const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
      box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      box.addEventListener('wheel', (e) => { e.preventDefault(); const r = box.getBoundingClientRect(); zoomTo(st.z * (1 - e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
      zoom.addEventListener('input', () => zoomTo(+zoom.value));
    },
  });
  actions.cropOk = () => {
    if (!st) return;
    const sc = st.base * st.z, out = 640;
    const c = document.createElement('canvas'); c.width = out; c.height = out;
    c.getContext('2d').drawImage($('#crop-img'), -st.x / sc, -st.y / sc, st.V / sc, st.V / sc, 0, 0, out, out);
    closeSheet(); onDone(c.toDataURL('image/jpeg', 0.82));
  };
}

/* ================= 다른 캘린더와 동기화 (.ics) ================= */
const icsEsc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const icsUnesc = (t) => String(t || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const ymdC = (s) => s.replace(/-/g, '');
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
function evToVevent(e) {
  const L = ['BEGIN:VEVENT', `UID:${e.importUid || e.id + '@nneow'}`, `DTSTAMP:${stamp()}`];
  if (e.allDay || !e.startTime) { L.push(`DTSTART;VALUE=DATE:${ymdC(e.start)}`, `DTEND;VALUE=DATE:${ymdC(addDays(e.end, 1))}`); }
  else { L.push(`DTSTART:${ymdC(e.start)}T${e.startTime.replace(':', '')}00`, `DTEND:${ymdC(e.end)}T${(e.endTime || e.startTime).replace(':', '')}00`); }
  L.push(`SUMMARY:${icsEsc(e.title)}`);
  if (e.memo) L.push(`DESCRIPTION:${icsEsc(e.memo)}`);
  L.push('END:VEVENT');
  return L.join('\r\n');
}
function buildICS(list) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nneow//KO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:nneow', ...list.map(evToVevent), 'END:VCALENDAR'].join('\r\n');
}
async function shareOrDownload(text, name) {
  const file = new File([text], name, { type: 'text/calendar' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: name }); return; } catch { /* 취소 시 다운로드로 */ }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function parseICSDate(v) {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
  if (!m[4]) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: '' };
  let d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (m[7]) d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}
function importICS(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  let cur = null, added = 0, skipped = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') {
      if (cur && cur.DTSTART) {
        const uidv = cur.UID || uid();
        if (db.events.some((e) => e.importUid === uidv || e.id + '@nneow' === uidv)) { skipped++; }
        else {
          const s0 = parseICSDate(cur.DTSTART); let e0 = cur.DTEND ? parseICSDate(cur.DTEND) : null;
          if (s0) {
            const allDay = !s0.time; let end = e0 ? e0.date : s0.date;
            if (allDay && e0 && end > s0.date) end = addDays(end, -1);
            db.events.push({ id: uid(), owner: ME, title: icsUnesc(cur.SUMMARY) || '(제목 없음)', type: 'schedule', allDay, start: s0.date, end: end < s0.date ? s0.date : end,
              startTime: s0.time, endTime: allDay ? '' : (e0 ? e0.time : s0.time), shared: false, deadline: false, memo: icsUnesc(cur.DESCRIPTION || ''), createdAt: Date.now(), importUid: uidv });
            added++;
          }
        }
      }
      cur = null; continue;
    }
    if (!cur) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).split(';')[0].toUpperCase();
    if (!(key in cur)) cur[key] = line.slice(i + 1);
  }
  return { added, skipped };
}
function googleURL(e) {
  const dates = e.allDay || !e.startTime
    ? `${ymdC(e.start)}/${ymdC(addDays(e.end, 1))}`
    : `${ymdC(e.start)}T${e.startTime.replace(':', '')}00/${ymdC(e.end)}T${(e.endTime || e.startTime).replace(':', '')}00`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${dates}&details=${encodeURIComponent(e.memo || '')}`;
}

/* ================= 액션 ================= */
const actions = {
  back,
  close: closeSheet,
  overlay: (el, e) => { if (e.target === el) closeSheet(); },
  toMonth: () => go('month'),
  toSearch: () => (WIDE.matches ? deskSearch() : go('search')),
  toMemo: () => { closeSheet(); go('memo'); },
  longGo: (el) => { const f = LONG[el.dataset.do]; if (f) f(el); }, // 노트북: 꾹 누르기 기능을 옆 버튼으로
  popGo: (el) => { const from = popFrom; const k = el.dataset.do; closePop(); if (k.startsWith('L:')) { const f = LONG[k.slice(2)]; if (f) f(from); } else { const f = actions[k]; if (f) f(from); } },
  toGallery: () => go('gallery'),
  toTimetable: () => { closeSheet(); go('timetable', { ttDate: todayStr() }); },
  ttPrev: () => { S.ttDate = addDays(S.ttDate || todayStr(), -1); if (deskKind()) S.sel = S.ttDate; render(false, true); },
  ttNext: () => { S.ttDate = addDays(S.ttDate || todayStr(), 1); if (deskKind()) S.sel = S.ttDate; render(false, true); },
  ttToday: () => { S.ttDate = todayStr(); if (deskKind()) S.sel = S.ttDate; render(false, true); },
  ttCell: (el, e) => {
    if (ttOwner() !== ME) { toast(`${you().name}의 타임 테이블은 볼 수만 있어요`); return; }
    const r = el.getBoundingClientRect(); // 칸(10분)의 오른쪽 반을 누르면 5분 뒤부터
    const half = e && e.clientX && r.width ? (e.clientX - r.left) >= r.width / 2 : false;
    routineEditSheet(null, +el.dataset.m + (half ? 5 : 0), false);
  },
  ttRoutine: (el) => { const r = db.routines.find((x) => x.id === el.dataset.id); if (r) routineSheet(r, S.ttDate || todayStr()); },
  rtAdd: () => routineEditSheet(null),
  rtOpenEdit: (el) => { const r = db.routines.find((x) => x.id === el.dataset.id); if (r) routineEditSheet(r); },
  rtColor: (el) => { me().routineColor = el.dataset.c; save(); render(false, true); },
  toSettings: () => go('settings'),
  toColors: () => go('colors'),
  toSync: () => go('sync'),
  toPair: () => go('pair'),
  widgetSheet: () => widgetSheet(),
  recoverPhotos: () => confirmSheet('예전 사진을 되찾을까요?', '연결을 끊기 전 캘린더에 남아 있는 사진을 지금 갤러리로 가져와요. 이미 있는 사진은 건너뛰어요', '가져오기', async () => {
    toast('예전 사진을 찾는 중이에요…');
    try {
      const r = await window.nneowCloud.recoverPhotos((items) => { let n = 0;
        items.forEach((g) => { const { _mine, ...x } = g; if (!x.id || db.gallery.some((y) => y.id === x.id)) return; x.owner = _mine ? ME : YOU; db.gallery.push(x); n++; });
        if (n) save(); return n; });
      render(); toast(r.added ? `사진 ${r.added}장을 되찾았어요` : r.couples ? '새로 가져올 사진이 없어요' : '예전 캘린더를 찾지 못했어요');
    } catch (e) { toast('되찾지 못했어요: ' + e.message); }
  }),
  toNotifs: () => go('notifs'),
  notifPref: (el) => { const k = el.dataset.k; const pr = notifPrefs(); me().notifPrefs = { ...(me().notifPrefs || {}), [k]: !pr[k] }; save(); render(false, true); },
  loginGoogle: () => { S.lastLogin = 'google'; cloudTry(() => C().signInGoogle()); },
  loginEmail: () => {
    const em = ($('#l-email') || {}).value || ''; const pw = ($('#l-pw') || {}).value || '';
    if (!em.includes('@')) { toast('이메일을 입력해 주세요'); return; }
    if (pw.length < 6) { toast('비밀번호는 6자 이상이어야 해요'); return; }
    S.lastLogin = 'email'; S.loginEmail = em.trim(); cloudTry(() => C().signInEmail(em.trim(), pw));
  },
  openExternal: () => {
    const url = location.href;
    if (IS_KAKAO) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url);
    else if (!IS_IOS) location.href = `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`;
    else toast('오른쪽 아래 … 메뉴에서 ‘Safari로 열기’를 눌러주세요');
  },

  loginAnon: () => cloudTry(() => C().signInAnon()),
  logout: () => cloudTry(() => C().disconnect()),
  addPassword: () => {
    const pw = ($('#pw-new') || {}).value || '';
    if (pw.length < 6) { toast('비밀번호는 6자 이상이어야 해요'); return; }
    cloudTry(() => C().addPassword(pw), '비밀번호를 만들었어요. 홈 화면 앱에서 이메일로 로그인하세요');
  },
  createPair: () => {
    const n = ($('#p-name') || {}).value || ''; const mc = (($('#p-mycode') || {}).value || '').replace(/\D/g, '');
    S.myCode = mc;
    if (mc && (mc.length < 4 || mc.length > 8)) { toast('코드는 숫자 4~8자리로 정해주세요'); return; }
    cloudTry(async () => { sessionStorage.setItem('nneow.openPair', '1'); await C().createCouple(n.trim(), mc, C().hasLastDb && S.carry !== false); });
  },
  setCode: () => {
    const mc = (($('#p-mycode') || {}).value || '').replace(/\D/g, '');
    if (mc.length < 4 || mc.length > 8) { toast('코드는 숫자 4~8자리로 정해주세요'); return; }
    cloudTry(() => C().changeCode(mc), '코드를 정했어요');
  },
  randomCode: () => cloudTry(() => C().changeCode(''), '코드를 만들었어요'),
  changeCode: () => {
    openSheet(`<div class="confirm-text">코드 바꾸기</div><div class="confirm-sub">숫자 4~8자리로 정해주세요</div>
      <div class="field"><input id="cc-code" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="예: 0214" class="code-input" /></div>
      <div class="actions"><button class="btn ghost" data-act="close">취소</button><button class="btn" data-act="ccSave">바꾸기</button></div>`, { center: true });
    actions.ccSave = () => {
      const mc = ($('#cc-code', root).value || '').replace(/\D/g, '');
      if (mc.length < 4 || mc.length > 8) { toast('코드는 숫자 4~8자리로 정해주세요'); return; }
      closeSheet(); cloudTry(() => C().changeCode(mc), '코드를 바꿨어요');
    };
  },
  joinPair: () => {
    const n = ($('#p-name') || {}).value || ''; const code = (($('#p-code') || {}).value || '').replace(/\D/g, '');
    S.pairCode = code;
    if (code.length < 4 || code.length > 8) { toast('초대 코드(숫자 4~8자리)를 입력해 주세요'); return; }
    cloudTry(async () => { sessionStorage.setItem('nneow.openPair', '1'); await C().joinCouple(code, n.trim()); });
  },
  shareInvite: async () => {
    const code = C() && C().code; if (!code) { toast('먼저 초대 코드를 정해주세요'); return; }
    const text = `nneow에서 나랑 캘린더 같이 쓰자!\n초대 코드: ${code}\n${location.origin + location.pathname}`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch { /* 취소 */ } }
    try { await navigator.clipboard.writeText(text); toast('초대 코드를 복사했어요'); } catch { toast(code); }
  },
  copyCode: async () => { const code = C() && C().code; if (!code) return; try { await navigator.clipboard.writeText(code); toast('코드를 복사했어요'); } catch { toast(code); } },
  toggleCarry: () => { S.carry = S.carry === false; render(false, true); },
  leavePair: () => confirmSheet('상대와 연결을 끊을까요?', `${esc(you().name)}의 휴대폰도 함께 연결이 끊겨요.<br/>지금까지의 일정·메모는 이 기기에 보관되고,<br/>새 초대 코드로 다시 연결할 수 있어요.`, '연결 끊기', () => {
    sessionStorage.setItem('nneow.openPair', '1'); cloudTry(() => C().leaveCouple());
  }, true),
  cancelInvite: () => confirmSheet('초대를 취소할까요?', '새 초대 코드로 다시 시작할 수 있어요', '취소하기', () => {
    sessionStorage.setItem('nneow.openPair', '1'); cloudTry(() => C().leaveCouple());
  }, true),
  unpair: () => confirmSheet('이 기기에서 로그아웃할까요?', '상대와의 연결은 그대로예요. 같은 계정으로 다시 로그인하면 이어져요', '로그아웃', async () => {
    await C().disconnect(); const u = new URL(location.href); u.searchParams.delete('as'); location.replace(u.pathname + u.search);
  }, true),
  exportICS: () => shareOrDownload(buildICS(visibleEvents(ME)), 'nneow.ics'),
  importICS: () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.ics,text/calendar';
    i.onchange = async () => {
      const f = i.files[0]; if (!f) return;
      const r = importICS(await f.text()); save(); render();
      toast(r.added ? `${r.added}개 일정을 가져왔어요${r.skipped ? ` (중복 ${r.skipped}개 제외)` : ''}` : (r.skipped ? '이미 가져온 일정이에요' : '가져올 일정이 없어요'));
    };
    i.click();
  },
  removeImported: () => confirmSheet('가져온 일정을 모두 지울까요?', '', '지우기', () => { db.events = db.events.filter((e) => !(e.owner === ME && e.importUid)); save(); render(); }, true),
  cancelReply: () => { S.replyTo = null; render(false, true); },

  /* ① LIST 완료 체크 */
  quickDl: () => { S.quickDeadline = !S.quickDeadline; const b = $('.quick-dl'); if (b) b.classList.toggle('on', S.quickDeadline); },
  toggleGoal: (el) => { const g = db.goals.find((x) => x.id === el.dataset.id); if (!g) return; g.doneBy = { ...(g.doneBy || {}), [ME]: !isDone(g, ME) }; save(); render(false, true); },
  weekPrev: () => { S.weekStart = addDays(S.weekStart || weekOf(todayStr()), -7); S.quickAdd = false; render(); },
  weekNow: () => { S.weekStart = weekOf(todayStr()); render(); },
  wkSlot: (el) => { S.sel = el.dataset.date; actions.slot(el); },
  wkDay: (el, e) => { if (e.target.closest('.chip')) return; go('day', { sel: el.dataset.date }); },
  weekNext: () => { S.weekStart = addDays(S.weekStart || weekOf(todayStr()), 7); S.quickAdd = false; render(); },
  toggleDone: (el) => {
    const e = db.events.find((x) => x.id === el.dataset.id); if (!e) return;
    e.doneBy = { ...(e.doneBy || {}), [ME]: !isDone(e, ME) };
    save(); render();
  },

  /* 갤러리 */
  addPhotos: () => pickFiles((files) => addPhotos(files, todayStr())),
  openPhoto: (el) => { const g = db.gallery.find((x) => x.id === el.dataset.id); if (g) { closeSheet(); go('photo', { photoId: g.id }); } },
  pvPick: (el) => { S.photoId = el.dataset.id; history.replaceState({ screen: 'photo', photoId: S.photoId }, ''); render(false, false); },
  pvLike: () => { const g = db.gallery.find((x) => x.id === S.photoId); if (!g) return; g.likes = { ...(g.likes || {}), [ME]: !(g.likes && g.likes[ME]) }; if (g.likes[ME] && g.owner !== ME) notify('photo', `${me().name}님이 사진에 좋아요를 눌렀어요`); save(); render(false, true); },
  pvMore: () => { const g = db.gallery.find((x) => x.id === S.photoId); if (g) photoViewer(g); },
  pvComments: () => photoComments(),
  pvMemo: () => { // ••• → 사진에 메모 넣기
    const g = db.gallery.find((x) => x.id === S.photoId); if (!g) return;
    openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>사진 메모</h3><button class="icon-btn" data-act="pvMemoSave">${ICON.check}</button></div>
      <div class="field"><textarea id="pv-memo" rows="4" placeholder="이 사진에 남길 메모">${esc(g.caption || '')}</textarea></div>`, { bind: (sh) => setTimeout(() => $('#pv-memo', sh).focus(), 250) });
    actions.pvMemoSave = () => { g.caption = $('#pv-memo', root).value.trim(); save(); closeSheet(); render(false, true); toast('메모를 넣었어요'); };
  },
  pvDelete: () => { const g = db.gallery.find((x) => x.id === S.photoId); if (!g) return; confirmSheet('이 사진을 삭제할까요?', `${esc(you().name)}의 갤러리에서도 사라져요`, '삭제', () => { db.gallery = db.gallery.filter((x) => x.id !== g.id); if (window.nneowCloud && window.nneowCloud.forget) window.nneowCloud.forget('gallery', g.id); save(); back(); }, true); },
  pvShare: async () => {
    const g = db.gallery.find((x) => x.id === S.photoId); if (!g) return;
    try { const blob = await (await fetch(g.src || g.img)).blob(); const file = new File([blob], `nneow-${g.date}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
      const a = document.createElement('a'); a.href = g.src || g.img; a.download = file.name; a.click(); } catch { /* 취소 */ }
  },
  galFilter: (el) => { S.galFilter = el.dataset.v; render(); },

  /* 스티커 · 콕 */
  stickerPick: (el) => {
    closeSheet();
    if (!you().allowAccess) { toast(`${you().name}가 접근을 허용해야 스티커를 붙일 수 있어요`); return; }
    S.placing = el.dataset.k; S.viewPartner = true; render();
  },
  cancelPlace: () => { S.placing = null; render(); },
  rangeToggle: (el) => {
    if (el.dataset.v === 'event') S.rangeEv = S.rangeEv === false; else S.rangeDl = !S.rangeDl;
    if (S.rangeEv === false && !S.rangeDl) S.rangeEv = true; // 하나는 골라야 함
    render();
  },
  rangeGo: () => { // 연속 일정 · 데드라인 각각 또는 둘 다
    const a = S.rangeStart, b = S.rangeEnd; const ev = S.rangeEv !== false, dl = !!S.rangeDl;
    S.rangeStart = null; S.rangeEnd = null; S.rangeEv = true; S.rangeDl = false; render();
    const start = a < b ? a : b, end = a < b ? b : a;
    eventSheet(ev ? { start, end, allDay: true, deadline: dl } : { start: end, end, allDay: true, deadline: true });
  },
  openSticker: (el) => { const x = db.stickers.find((y) => y.id === el.dataset.id); if (x) stickerSheet(x); },
  poke: () => pokeSheet(),

  /* 월 달력 */
  smile: () => { S.photoMode = !S.photoMode; render(); },
  prevMonth: () => shiftMonth(-1),
  nextMonth: () => shiftMonth(1),
  pickMonth: () => monthPicker(S.month.y),
  togglePartner: () => { S.viewPartner = !S.viewPartner; S.placing = null; render(); },
  home: () => { // ◇ 무조건 기본 캘린더로
    closeSheet(); const n = new Date();
    Object.assign(S, { viewPartner: false, photoMode: false, dateMode: false, dateFilter: false, placing: null, rangeStart: null, rangeEnd: null, month: { y: n.getFullYear(), m: n.getMonth() } });
    if (S.screen !== 'month') go('month'); else render(true);
  },
  dateFilter: () => { if (S.dateMode) { actions.dateDone(); return; } S.dateFilter = !S.dateFilter; render(false, true); if (S.dateFilter && !db.dateMarks.length) toast('클립을 꾹 누르면 데이트 캘린더를 고칠 수 있어요'); },
  dateDone: () => {
    S.dateMode = false; S.dateFilter = true;
    if (S.dateEdited) { S.dateEdited = false; const no = db.dateMarks.filter((x) => x.kind === 'no').length, mu = db.dateMarks.filter((x) => x.kind === 'must').length; notify('date', `${me().name}님이 데이트 캘린더를 고쳤어요: 못 보는 날 ${no}일 · 꼭 보는 날 ${mu}일`); save(); }
    render(false, true);
  },
  toRules: () => go('rules'),
  deChip: (el) => { const x = db.dateEvents.find((y) => y.id === el.dataset.id); if (x) dateEventSheet(x.date, x); },
  day: (el, e) => {
    const s = el.dataset.date;
    if (S.dateMode) { if (!el.classList.contains('out')) cycleDateMark(s); return; } // 데이트 캘린더: 표시만 고침
    if (S.placing) { // 칸 안에서 누른 자리 그대로
      const r = el.getBoundingClientRect(); const cl = (v) => Math.min(0.86, Math.max(0.14, v));
      placeSticker(s, { x: cl((e.clientX - r.left) / r.width), y: cl((e.clientY - r.top) / r.height) }); return;
    }
    if (typeof deskKind === 'function' && deskKind() === 'gal') { const ph = photosOn(s)[0]; if (ph) { S.photoId = ph.id; render(false, true); } else photoDay(s); return; } // 노트북 갤러리: 그 날 대표 사진을 오른쪽에
    if (S.photoMode && !S.rangeStart) { photoDay(s); return; }
    if (S.rangeStart) { S.rangeStart = null; S.rangeEnd = null; render(); return; } // 다른 곳을 누르면 기간 선택 취소
    if (typeof deskKind === 'function' && deskKind()) { S.sel = s; render(); return; } // 노트북: 오른쪽 타임테이블만 바뀜
    go('day', { sel: s });
  },

  /* 하루 화면 */
  selDay: (el) => { S.sel = el.dataset.date; history.replaceState({ screen: S.screen, sel: S.sel }, ''); render(true); },
  slot: (el) => {
    if (S.viewPartner && S.screen === 'day') { toast(`${you().name}의 캘린더는 볼 수만 있어요`); return; }
    const h = +el.dataset.hour;
    eventSheet({ startTime: `${pad(h)}:00`, endTime: `${pad(Math.min(23, h + 1))}:${h === 23 ? '59' : '00'}` });
  },
  newEvent: () => { if (S.viewPartner) { toast(`${you().name}의 캘린더는 볼 수만 있어요`); return; } eventSheet({}); },
  openEvent: (el) => { const e = db.events.find((x) => x.id === el.dataset.id); if (!e) return; if (S.screen === 'split' && e.owner === ME) { eventSheet(e); return; } eventDetail(e); }, // 함께 보기: 내 일정 누르면 바로 수정
  openDeadline: (el) => {
    const d = db.deadlines.find((x) => x.id === el.dataset.id); if (!d) return;
    const mine = d.owner === ME;
    openSheet(`<div class="confirm-text">레드라인 · ${esc(d.title)}</div><div class="confirm-sub">${fmtDate(d.from)} → ${fmtDate(d.to)}${d.shared ? ' · 공유' : ''}</div>
      <div class="actions"><button class="btn ghost" data-act="close">닫기</button>${mine ? '<button class="btn danger" data-act="delDeadline">레드라인 삭제</button>' : ''}</div>`, { center: true });
    actions.delDeadline = () => { db.deadlines = db.deadlines.filter((x) => x.id !== d.id); save(); closeSheet(); render(); toast('레드라인을 지웠어요'); };
  },
  memoForDay: (el) => { closeSheet(); memoCompose({ date: el.dataset.date }); },
  splitPrev: () => { S.sel = addDays(S.sel, -1); render(); },
  splitNext: () => { S.sel = addDays(S.sel, 1); render(); },
  gotoDay: (el) => { const s = el.dataset.date; const d = parse(s); S.month = { y: d.getFullYear(), m: d.getMonth() }; go('day', { sel: s, viewPartner: false }); },

  /* 메모 */
  composeMemo: () => (WIDE.matches ? dkNewDoc() : memoCompose({ date: todayStr() })),
  memoTab: (el) => { S.memoTab = el.dataset.v; S.replyTo = null; S.bucketAdd = false; render(true); },
  bucketNew: () => { S.bucketAdd = true; render(false, true); },
  bucketToggle: (el) => { const b = db.buckets.find((x) => x.id === el.dataset.id); if (!b) return; if (!b.done) { bucketDoneSheet(b); return; } Object.assign(b, { done: false, doneDate: null, doneAt: null, doneBy: null }); save(); render(false, true); },
  bucketOpen: (el) => { const b = db.buckets.find((x) => x.id === el.dataset.id); if (b) bucketSheet(b); },
  memoPrivate: () => { S.memoPrivate = !S.memoPrivate; render(); },
  memoView: (el) => { S.memoView = el.dataset.v; render(); },
  openMemo: (el) => { const m = db.memos.find((x) => x.id === el.dataset.id); if (!m) return;
    if (typeof deskKind === 'function' && deskKind()) { if (dkDirty && S.memoId !== m.id) dkCommit(false); S.memoId = m.id; dkDirty = false; dkSavedAt = 0; render(false, true); return; } // 노트북: 오른쪽 문서로
    go('memoView', { memoId: m.id }); },
  memoViewSave: () => {
    const m = db.memos.find((x) => x.id === S.memoId); const t = $('#mv-edit'); if (!m || !t) return;
    const v = t.innerText.trim(); const html = cleanHTML(t.innerHTML); if (!v && !m.image) { toast('메모를 입력해 주세요'); return; }
    if (v !== m.text || html !== (m.html || '')) { m.text = v; m.html = html; m.editedAt = Date.now(); save(); }
    toast('저장했어요'); back();
  },
  dayMemos: (el) => dayMemosSheet(el.dataset.date),
  memoAlerts: () => memoAlertsSheet(),
  openDiary: (el) => go('diary', { diaryDate: el.dataset.date }),
  diaryGo: (el) => { if (!el.dataset.date) return; S.diaryDate = el.dataset.date; history.replaceState({ screen: 'diary', diaryDate: S.diaryDate }, ''); render(); },
  diaryEdit: () => dayNoteSheet(S.diaryDate),
  diaryLike: () => {
    const x = dayEntry(S.diaryDate); if (!x) return;
    x.likes = { ...(x.likes || {}), [ME]: !(x.likes && x.likes[ME]) };
    if (x.likes[ME] && x.owner !== ME) notify('memo', `${me().name}님이 교환 메모에 하트를 눌렀어요`);
    save(); render(false, true);
    if (x.likes[ME]) { const h = $('#heart-pop'); if (h) { h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); } } // 하트 띄우기
  },
  diaryComments: () => diaryComments(),
  replyComment: (el) => { const m = db.memos.find((x) => x.id === el.dataset.mid); const c = m && (m.comments || []).find((x) => x.id === el.dataset.cid); if (c) commentSheet(m, c); },
  gotoNotice: (el) => { const r = $('#pr-' + el.dataset.id); if (r) { r.scrollIntoView({ block: 'center', behavior: 'smooth' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1200); } },
  unpin: (el) => { const m = db.memos.find((x) => x.id === el.dataset.id); if (m) { m.pinnedAt = null; save(); render(false, true); } },
  padImage: () => pickFile(async (f) => { S.memoImg = await shrinkImage(f); render(false, true); }),
  padImgRm: () => { S.memoImg = ''; render(false, true); },

  /* 설정 */
  pickFont: () => optionSheet('글씨체 변경', FONTS, me().font, (k) => { me().font = k; }, (k, v) => `<span style="font-family:${v.css.replace(/"/g, '&quot;')}">${v.label} · 가나다 Aa</span>`),
  pickTheme: () => optionSheet('테마 변경', THEMES, me().theme, (k) => { me().theme = k; }),
  pickSize: () => optionSheet('글자 크기', SIZES, String(me().fs || 1), (k) => { me().fs = +k; }),
  pickColor: (el) => colorSheet(el.dataset.k),
  toggleAccess: () => {
    if (me().allowAccess) { me().allowAccess = false; save(); render(); toast('상대방 접근을 껐어요'); return; }
    confirmSheet('상대방 접근을 허용하시겠습니까?', `${esc(you().name)}가 내 일정에 메모를 남기고<br/>내 캘린더에 스티커를 붙일 수 있어요`, '허용', () => {
      me().allowAccess = true; notify('access', `${me().name}님이 접근을 허용했어요`); save(); render(); toast('접근을 허용했어요');
    });
  },
  editNames: () => {
    openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>이름</h3><button class="icon-btn" data-act="saveNames">${ICON.check}</button></div>
      <div class="field"><label>내 이름</label><input id="n-me" value="${esc(me().name)}" maxlength="12" /></div>
      <div class="field"><label>상대 이름</label><input id="n-you" value="${esc(you().name)}" maxlength="12" /></div>`);
    actions.saveNames = () => { me().name = $('#n-me').value.trim() || me().name; you().name = $('#n-you').value.trim() || you().name; save(); closeSheet(); render(); };
  },
  askNotif: async () => { // 누를 때마다 허용됨 ↔ 허용 안 됨
    if (!('Notification' in window)) { toast('이 브라우저는 알림을 지원하지 않아요'); return; }
    localStorage.setItem('nneow.notifAsked', '1');
    if (Notification.permission === 'granted' && !notifOff()) { localStorage.setItem('nneow.notifOff', '1'); if (C() && C().setPush) C().setPush(false); render(); toast('알림을 껐어요'); return; }
    localStorage.removeItem('nneow.notifOff');
    if (Notification.permission === 'denied') { render(); toast('휴대폰 설정 → 알림에서 nneow를 허용해 주세요'); return; }
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (p === 'granted' && C() && C().setPush) C().setPush(true);
    render(); toast(p === 'granted' ? '알림을 켰어요' : '알림이 꺼져 있어요');
  },
  refreshWx: async () => { toast('날씨를 불러오는 중…'); await loadWeather(true); render(); },
  openPartnerTab: () => { const u = new URL(location.href); u.searchParams.set('as', YOU); window.open(u.toString(), '_blank'); },
  resetAll: () => confirmSheet('모든 데이터를 지울까요?', '예시 데이터로 다시 시작해요', '초기화', () => { db = seed(); save(); applyPrefs(); go('list'); }, true),
};

function monthPicker(year) {
  let y = year;
  const draw = () => `
    <div class="year-row"><button data-act="mpPrev">${ICON.left}</button><span>${y}년</span><button data-act="mpNext">${ICON.right}</button></div>
    <div class="month-pick">${Array.from({ length: 12 }, (_, i) => `<button data-act="mpPick" data-m="${i}" class="${y === S.month.y && i === S.month.m ? 'on' : ''}">${i + 1}월</button>`).join('')}</div>
    <div class="actions"><button class="btn ghost" data-act="mpList">오늘의 LIST</button><button class="btn" data-act="mpToday">오늘로 이동</button></div>`;
  openSheet(`<div id="mp">${draw()}</div>`);
  actions.mpPrev = () => { y--; $('#mp').innerHTML = draw(); };
  actions.mpNext = () => { y++; $('#mp').innerHTML = draw(); };
  actions.mpPick = (el) => { S.month = { y, m: +el.dataset.m }; closeSheet(); render(); };
  actions.mpToday = () => { const d = new Date(); S.month = { y: d.getFullYear(), m: d.getMonth() }; closeSheet(); render(); };
  actions.mpList = () => { closeSheet(); back(); };
}

function optionSheet(title, opts, cur, apply, labelFn) {
  openSheet(`<div class="sheet-head"><span></span><h3>${title}</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <div class="opt-list">${optEntries(opts).map(([k, v]) => `<button data-act="optPick" data-k="${k}">${labelFn ? labelFn(k, v) : esc(typeof v === 'string' ? v : v.label)}${String(k) === String(cur) ? ICON.check : ''}</button>`).join('')}</div>`);
  actions.optPick = (el) => { apply(el.dataset.k); save(); applyPrefs(); closeSheet(); render(); };
}

function colorSheet(k) {
  const cur = me().colors[k] || DEFAULT_COLORS[k];
  openSheet(`<div class="sheet-head"><span></span><h3>${CAT[k]} 컬러</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <div class="palette">${PALETTE.map((c) => `<button data-act="colorPick" data-c="${c}" style="--c:${c}" class="${c === cur ? 'on' : ''}" aria-label="${c}"></button>`).join('')}</div>
    <div class="field"><label>직접 고르기</label><input type="color" id="c-custom" value="${cur}" style="height:52px;padding:6px" /></div>
    <div style="margin-top:6px"><span class="chip" id="c-prev" style="--c:${cur}">${CAT[k]} 미리보기</span></div>`, {
    bind: (sh) => { $('#c-custom', sh).oninput = (e) => { $('#c-prev', sh).style.setProperty('--c', e.target.value); }; $('#c-custom', sh).onchange = (e) => setColor(k, e.target.value); },
  });
  actions.colorPick = (el) => setColor(k, el.dataset.c);
}
function setColor(k, c) {
  me().colors[k] = c;
  if (k === 'shared') notify('color', `${me().name}님이 공유 색상을 바꿨어요`);
  save(); closeSheet(); render(); toast(`${CAT[k]} 컬러를 바꿨어요`);
}

/* 표정 고르기 (스마일 꾹) */
function moodPicker() {
  const mine = db.moods[ME];
  openSheet(`<div class="sheet-head"><span></span><h3>오늘의 표정</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <div class="confirm-sub" style="margin-top:-6px">고른 표정이 ${esc(you().name)}에게 알림으로 전송돼요</div>
    <div class="face-grid">${Object.entries(STICKERS).map(([k, v]) => `<button data-act="stickerPick" data-k="${k}" class="stk-btn">${v.svg}${v.label}</button>`).join('')}${Object.entries(FACES).filter(([k]) => k !== 'smile' && k !== 'wink').map(([k, v]) => `<button data-act="moodPick" data-k="${k}" class="${mine && mine.face === k && Date.now() - mine.at < HOUR ? 'on' : ''}">${face(k)}${v.label}</button>`).join('')}</div>
    <p class="note" style="padding:12px 0 0">하트 · 별 · 네잎클로버는 ${esc(you().name)}의 캘린더에 붙이는 스티커예요${you().allowAccess ? '' : ' (상대가 접근을 허용해야 해요)'}</p>`);
  actions.moodPick = (el) => { closeSheet(); sendMood(el.dataset.k); };
}

/* 레드라인 (화면 ③ 숫자 꾹) */
function redlineAsk(target) {
  const from = S.sel < target ? S.sel : target; const to = S.sel < target ? target : S.sel;
  openSheet(`<div class="confirm-text">이 기간까지 레드라인을<br/>설정하겠습니까?</div>
    <div class="confirm-sub">${fmtDate(from)} → <b style="color:var(--red)">${fmtDate(to)}</b></div>
    <div class="field"><input id="r-title" placeholder="레드라인 이름 (예: 시험 기간)" /></div>
    <div class="switch-row" style="padding-top:0">${esc(you().name)}와 공유<button class="switch" id="r-shared"></button></div>
    <div class="actions"><button class="btn ghost" data-act="close">아니요</button><button class="btn" data-act="redOk" style="background:var(--red);color:#fff">설정</button></div>`, {
    center: true,
    bind: (sh) => { $('#r-shared', sh).onclick = (e) => e.currentTarget.classList.toggle('on'); },
  });
  actions.redOk = () => {
    const title = $('#r-title', root).value.trim() || '레드라인';
    const shared = $('#r-shared', root).classList.contains('on');
    db.deadlines.push({ id: uid(), owner: ME, from, to, title, shared });
    if (shared) notify('deadline', `${me().name}님이 레드라인을 설정했어요: ${title} (${fmtDate(to)}까지)`);
    save(); closeSheet(); render(); toast('레드라인을 설정했어요');
  };
}

/* 상대의 오늘: 일 진행률(누르면 체크리스트) + 밥 진행률(누르면 오늘 식사 사진) */
const MEALS = [['b', '아침'], ['l', '점심'], ['d', '저녁']];
const mealsToday = (who) => { const t = todayStr(); const out = {}; db.gallery.filter((g) => g.owner === who && g.meal && g.date === t).sort((a, b) => a.at - b.at).forEach((g) => { out[g.meal] = g; }); return out; };
const mealPct = (who) => Math.min(100, Math.round(Object.keys(mealsToday(who)).length * 33.4 * 10) / 10); // 한 끼 33.4%
function progressSheet() {
  const p = progressOf(YOU); const list = listToday(YOU);
  const ml = mealsToday(YOU); const mp = mealPct(YOU);
  openSheet(`<button class="progress-card" data-lp="progList" style="margin:0;width:100%;text-align:left">
      <div class="pc-top"><span>${esc(you().name)}의 오늘 일</span><b>${p.pct}%</b></div>
      <div class="pc-bar pink"><i style="width:${p.pct}%"></i></div>
      <div class="pc-sub">${p.total ? `오늘 일정 ${p.total}개 중 ${p.done}개 완료` : '오늘 등록된 일정이 없어요'}</div></button>
    <button class="progress-card" data-act="mealOpen" style="margin:10px 0 0;width:100%;text-align:left">
      <div class="pc-top"><span>${esc(you().name)}의 오늘 밥</span><b>${mp}%</b></div>
      <div class="pc-bar green"><i style="width:${mp}%"></i></div>
      <div class="pc-sub">${MEALS.map(([k, l]) => `${l} ${ml[k] ? '✓' : '·'}`).join('  ')}</div></button>`, { center: true });

  actions.mealOpen = () => mealSheet();
}
function mealSheet() {
  const yours = mealsToday(YOU), mine = mealsToday(ME);
  const slot = (g, l, k, up) => { const nc = g ? (g.comments || []).length : 0; return `<div class="meal-slot" ${g && !up ? `data-lp="mealCmt" data-id="${g.id}"` : ''}>${g ? `<img src="${g.src || g.img}" alt="" draggable="false" />` : `<span class="meal-empty">${up ? ICON.plus : '아직'}</span>`}<b>${l}</b>${nc ? `<i class="meal-cc">💬 ${nc}</i>` : ''}${up ? `<button class="meal-up" data-act="mealUpload" data-k="${k}" aria-label="${l} 올리기"></button>` : ''}</div>`; };
  openSheet(`<div class="sheet-head"><span></span><h3>오늘의 밥</h3><button class="icon-btn" data-act="close">${ICON.x}</button></div>
    <div class="lbl-sm">${esc(you().name)}가 먹은 오늘 식사 · ${mealPct(YOU)}%</div>
    <div class="meal-row">${MEALS.map(([k, l]) => slot(yours[k], l, k, false)).join('')}</div>
    ${Object.keys(yours).length ? '<p class="note" style="padding:6px 0 0">사진을 꾹 누르면 댓글을 남길 수 있어요</p>' : ''}
    <div class="lbl-sm" style="margin-top:16px">내 식사 올리기 · ${mealPct(ME)}%</div>
    <div class="meal-row">${MEALS.map(([k, l]) => slot(mine[k], l, k, true)).join('')}</div>
    <p class="note" style="padding:10px 0 0">식사 사진은 공유 갤러리에도 올라가요. 한 끼에 33.4%씩 차요.</p>`);
  actions.mealUpload = (el) => pickFile(async (f) => {
    const src = await shrinkImage(f, 1080); if (!src) return;
    const k = el.dataset.k; const label = MEALS.find((x) => x[0] === k)[1];
    db.gallery.push({ id: uid(), owner: ME, date: todayStr(), img: await autoSquare(src), src, caption: `오늘 ${label}`, meal: k, at: Date.now(), onCal: false });
    notify('photo', `${me().name}님이 오늘 ${label}을 올렸어요`);
    save(); mealSheet(); toast(`${label} 사진을 올렸어요`);
  });
}

/* LIST 할 일 꾹 → 수정 / 삭제 */
function todoSheet(e) {
  openSheet(`<div class="sheet-head"><button class="icon-btn" data-act="close">${ICON.x}</button><h3>할 일 수정</h3><button class="icon-btn" data-act="tdSave">${ICON.check}</button></div>
    <div class="field"><input id="td-title" value="${esc(e.title)}" /></div>
    <div class="date-row"><span>시작</span><input type="time" id="td-time" class="date-pill" value="${e.startTime || ''}" /></div>
    <div class="date-row"><span>끝</span><input type="time" id="td-time2" class="date-pill" value="${e.endTime || ''}" /></div>
    <div class="switch-row">◢ 데드라인<button class="switch ${e.deadline ? 'on' : ''}" id="td-dl"></button></div>
    <button class="btn danger block" data-act="tdDel" style="margin-top:8px">삭제</button>`, { bind: (sh) => { $('#td-dl', sh).onclick = (x) => x.currentTarget.classList.toggle('on'); } });
  actions.tdSave = () => {
    const title = $('#td-title', root).value.trim(); if (!title) { toast('할 일을 입력해 주세요'); return; }
    const tm = $('#td-time', root).value;
    const t2 = $('#td-time2', root).value;
    Object.assign(e, { title, startTime: tm, endTime: tm ? (t2 && t2 > tm ? t2 : `${pad(Math.min(23, +tm.slice(0, 2) + 1))}:${tm.slice(3)}`) : '', allDay: !tm, deadline: $('#td-dl', root).classList.contains('on') });
    save(); closeSheet(); render(); toast('고쳤어요');
  };
  actions.tdDel = () => { db.events = db.events.filter((x) => x.id !== e.id); save(); closeSheet(); render(); toast('삭제했어요'); };
}
function evMenu(e) {
  openSheet(`<div class="confirm-text">${esc(e.title)}</div><div class="confirm-sub">${isTimed(e) ? `${timeLabel(e.startTime)} – ${timeLabel(e.endTime)}` : fmtDate(e.start)}</div>
    <div class="actions"><button class="btn ghost" data-act="emEdit">수정</button><button class="btn danger" data-act="emDel">삭제</button></div>`, { center: true });
  actions.emEdit = () => { closeSheet(); eventSheet(e); };
  actions.emDel = () => { closeSheet(); db.events = db.events.filter((x) => x.id !== e.id); save(); render(); toast('삭제했어요'); };
}

/* 기간 고른 뒤: 위에서 고른 종류(연속 일정 / 데드라인)로 바로 입력 */
function rangeChoice(s) {
  const a = S.rangeStart; S.rangeStart = null; const mode = S.rangeMode; S.rangeMode = 'event';
  if (s === a) { render(); return; }
  render();
  const start = s < a ? s : a, end = s < a ? a : s;
  eventSheet({ start, end, allDay: true, deadline: mode === 'deadline' });
}

/* ================= 꾹 누르기 ================= */
const LONG = {
  evStar: (el) => togglePin(el.dataset.id, S.sel), // 하루 화면 전체 일정: 꾹 → 별표
  mood: () => moodPicker(),
  dateCal: () => { // 클립 꾹 → 데이트 캘린더 (표시만 고칠 수 있음)
    Object.assign(S, { dateMode: true, dateFilter: true, photoMode: false, placing: null, rangeStart: null, rangeEnd: null });
    if (S.screen !== 'month') go('month'); else render(false, true);
    toast('칸을 누르면 표시, 꾹 누르면 데이트 일정');
  },
  mealCmt: (el) => { if (!db.gallery.some((g) => g.id === el.dataset.id)) return; S.photoId = el.dataset.id; photoComments(); },
  evMemoDel: (el) => { // 일정 메모 꾹 → 내가 쓴 것만 지우기
    const e = db.events.find((x) => x.id === el.dataset.ev); if (!e) return; const nid = el.dataset.note;
    const mine = nid ? (e.notes || []).find((n) => n.id === nid && n.by === ME) : e.owner === ME;
    if (!mine) { eventDetail(e); return; }
    confirmSheet('이 일정 메모를 지울까요?', esc(e.title), '지우기', () => { if (nid) e.notes = e.notes.filter((n) => n.id !== nid); else e.memo = ''; save(); render(false, true); }, true);
  },
  dayPhoto: (el) => dayPhotoMenu(el.dataset.id, el.dataset.date),
  range: (el) => {
    if (S.dateMode) { if (!el.classList.contains('out')) dateEventSheet(el.dataset.date); return; } // 데이트 캘린더: 꾹 → 데이트 일정
    if (S.photoMode) { dayNoteSheet(el.dataset.date); return; } // 사진 캘린더: 꾹 → 짧은 말
    if (S.viewPartner) { toast(`${you().name}의 캘린더는 볼 수만 있어요`); return; }
    const d = el.dataset.date;
    if (S.rangeStart && !S.rangeEnd && d !== S.rangeStart) { S.rangeEnd = d; render(); return; } // 두 번째 칸 꾹 → 거기까지 표시 + 메뉴
    if (S.rangeStart && d === S.rangeStart && !S.rangeEnd) { S.rangeStart = null; render(); return; }
    S.rangeStart = d; S.rangeEnd = null; S.rangeEv = true; S.rangeDl = false; render();
  },
  strip: (el) => {
    const d = el.dataset.date;
    if (d === S.sel) { go('split'); return; } // 당일 숫자 꾹 → 화면 ⑨
    if (S.viewPartner) { toast(`${you().name}의 캘린더는 볼 수만 있어요`); return; }
    el.classList.add('pending'); redlineAsk(d);
  },
  memo: (el) => {
    const m = db.memos.find((x) => x.id === el.dataset.id); if (!m) return;
    if (S.screen === 'memo' && S.memoTab === 'share') { padMenu(m); return; } // 나누기: 공지/수정/삭제
    if (m.owner !== ME) { commentSheet(m); return; } // 모아보기: 상대 메모 → 댓글
    confirmSheet('이 메모를 삭제할까요?', esc((m.text || '사진').slice(0, 40)), '삭제하기', () => { db.memos = db.memos.filter((x) => x.id !== m.id); save(); render(false, true); toast('삭제했어요'); }, true);
  },
  plus: () => go('list'), // ＋ 꾹 → 화면 ①
  galName: () => { // 갤러리 이름 꾹 → 이름 바꾸기 (둘이 같이 보는 이름)
    openSheet(`<div class="confirm-text">갤러리 이름</div><div class="field" style="margin-top:12px"><input id="gal-name" maxlength="20" value="${esc(galleryName())}" /></div>
      <div class="actions"><button class="btn ghost" data-act="close">취소</button><button class="btn" data-act="galNameSave">바꾸기</button></div>`, { center: true });
    actions.galNameSave = () => { db.settings = { ...(db.settings || {}), galleryName: $('#gal-name', root).value.trim() || '갤러리' }; save(); closeSheet(); render(); };
  },
  routine: () => go('routine'), // 타임 테이블 버튼 꾹 → ROUTINE
  toList: () => go('list'), // 가운데 고양이 꾹 → LIST
  square: () => { S.weekStart = weekOf(todayStr()); S.quickAdd = false; go('weekly'); }, // □ 꾹 → WEEKLY
  todoEdit: (el) => { const e = db.events.find((x) => x.id === el.dataset.id); if (e) todoSheet(e); },
  goal: (el) => { const g = db.goals.find((x) => x.id === el.dataset.id); if (!g) return;
    confirmSheet('이 목표를 지울까요?', esc(g.text), '지우기', () => { db.goals = db.goals.filter((x) => x.id !== g.id); save(); render(); }, true); },
  bars: () => go('split', { sel: todayStr() }), // ||| 꾹 → 화면 ⑨
  circle: () => progressSheet(), // ○ 꾹 → 상대의 오늘 진행률
  progList: () => { // 상대의 오늘 일 꾹 → 체크리스트 (화면을 꽉 채우지 않는 창)
    const list = listToday(YOU);
    openSheet(`<div class="confirm-text">${esc(you().name)}의 오늘 체크리스트</div>
      ${list.length ? `<ul class="todo-list prog-list">${list.map((e) => { const d = isDone(e, YOU); return `<li class="todo ${d ? 'done' : ''}">${e.quick ? `<span class="tri ${d ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M5 2.5v21l18-10.5z"/></svg></span>` : `<span class="chk ${d ? 'on' : ''}">${d ? ICON.check : ''}</span>`}<span class="txt">${esc(e.title)}</span><span class="todo-when">${isTimed(e) ? timeLabel(e.startTime) : '하루 종일'}</span></li>`; }).join('')}</ul>` : '<div class="empty">오늘 등록된 일이 없어요</div>'}`, { center: true });
  },
  evNote: (el) => {
    const e = db.events.find((x) => x.id === el.dataset.id); if (!e) return;
    if (e.owner === ME && S.screen === 'split') { // 함께 보기: 꾹 → 바로 삭제 확인
      confirmSheet('삭제하시겠습니까?', esc(e.title), '삭제', () => { db.events = db.events.filter((x) => x.id !== e.id); save(); render(); toast('삭제했어요'); }, true); return;
    }
    if (e.owner === ME) { eventDetail(e); return; }
    if (!db.users[e.owner].allowAccess) { toast(`${db.users[e.owner].name}가 접근을 허용하지 않았어요`); return; }
    noteSheet(e);
  },
};
let lpTimer = null, lpFired = false, lpStart = null;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-lp]'); lpFired = false;
  if (!el) return;
  lpStart = { x: e.clientX, y: e.clientY };
  clearTimeout(lpTimer);
  lpTimer = setTimeout(() => {
    lpFired = true;
    if (navigator.vibrate) navigator.vibrate(15);
    LONG[el.dataset.lp] && LONG[el.dataset.lp](el);
  }, 480);
});
const cancelLP = () => clearTimeout(lpTimer);
document.addEventListener('pointerup', cancelLP);
document.addEventListener('pointercancel', cancelLP);
document.addEventListener('pointermove', (e) => { if (lpStart && Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 10) cancelLP(); });
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-lp]')) e.preventDefault(); });

/* ================= 이벤트 위임 ================= */

/* ================= 노트북 화면 (가로 1100px 이상) =================
 * 달력: 왼쪽 버튼 줄 | LIST | 큰 달력 | 고른 날 타임테이블
 * 메모: 왼쪽 버튼 줄 | 메모 목록 | 길게 쓰는 문서 (저장 · 보내기, 글자 고르면 서식, / 넣기)
 */
const WIDE = window.matchMedia('(min-width: 1100px)');
const DESK = { split: 'sp', month: 'cal', day: 'cal', list: 'cal', memo: 'memo', memoView: 'memo', timetable: 'tt', routine: 'tt', gallery: 'gal', photo: 'gal',
  settings: 'set', colors: 'set', sync: 'set', pair: 'set', notifs: 'set', rules: 'set', weekly: 'one', diary: 'diary', search: 'cal' };
const deskKind = () => (WIDE.matches ? DESK[S.screen] : null);
WIDE.addEventListener('change', () => render(true));
function deskRail(kind) {
  const unread = unreadMemos();
  const b = (act, icon, on, label, extra = '') => `<button class="${on ? 'on' : ''}" data-act="${act}" aria-label="${label}">${icon}${extra}</button>`;
  const memoOn = kind === 'memo' || S.screen === 'diary';
  // 버튼 하나의 두 기능을 나란히: 왼쪽 = 누르기, 오른쪽 = 꾹 누르기 기능
  const pair = (main, lp, icon, label, on) => `<div class="dk-pair">${main}<button class="dk-sub ${on ? 'on' : ''}" data-act="longGo" data-do="${lp}" aria-label="${label}" title="${label}">${icon}</button></div>`;
  return `<nav class="dk-rail"><button class="dk-logo" data-act="toMonth" aria-label="달력"><img src="assets/icons/icon-192.png" alt="" /></button>
    ${pair(b('toMemo', ICON.nbMemo, memoOn, '메모', unread ? `<span class="badge">${unread > 99 ? '99+' : unread}</span>` : ''), 'square', FI.week, 'WEEKLY', S.screen === 'weekly')}
    ${pair(b('toTimetable', ICON.nbTable, kind === 'tt' && S.screen !== 'routine', '타임 테이블'), 'routine', FI.routine, 'ROUTINE', S.screen === 'routine')}
    ${pair(b('togglePartner', ICON.nbCat, S.viewPartner, S.viewPartner ? '내 캘린더로' : `${esc(you().name)} 캘린더로`), 'toList', FI.list, 'LIST', S.screen === 'list')}
    ${pair(b('toGallery', ICON.nbPhoto, kind === 'gal', '갤러리'), 'bars', FI.split, '나눠 보기', S.screen === 'split')}
    ${pair(b('toSettings', ICON.nbSet, kind === 'set', '설정'), 'circle', FI.progress, `${esc(you().name)}의 오늘`, false)}</nav>`;
}
function deskRender(kind, scrollTop) {
  if (kind === 'cal') {
    if (S.screen === 'search') setTimeout(deskSearch, 0);
    if (S.screen !== 'month') { S.screen = 'month'; history.replaceState({ screen: 'month', sel: S.sel }, ''); }
    S.ttDate = S.sel || todayStr();
    app.innerHTML = `<div class="dk">${deskRail('cal')}<aside class="dk-l">${SCREENS.list()}</aside><main class="dk-m">${SCREENS.month()}</main>
      <aside class="dk-r">${SCREENS.timetable()}</aside></div>`;
    after.list && after.list(scrollTop); after.month && after.month(scrollTop); after.timetable && after.timetable(true);
    const c = $(`.dk-m .cell[data-date="${S.ttDate}"]`); if (c) c.classList.add('dk-sel');
    return;
  }
  if (kind === 'tt') { // 루틴 | 하루 타임테이블 | 꾹 누른 일정의 메모
    const memo = S.ttMemo && db.events.find((e) => e.id === S.ttMemo);
    if (!memo) S.ttMemo = null;
    const keepY = scrollTop === false && $('#tt-scroll') ? $('#tt-scroll').scrollTop : null;
    app.innerHTML = `<div class="dk dk-tt ${memo ? 'with-panel' : ''}">${deskRail('tt')}<aside class="dk-l">${SCREENS.routine()}</aside><main class="dk-m">${SCREENS.timetable()}</main>${memo ? `<aside class="dk-r">${ttMemoPanel(memo)}</aside>` : ''}</div>`;
    after.timetable && after.timetable(keepY == null);
    if (keepY != null && $('#tt-scroll')) $('#tt-scroll').scrollTop = keepY;
    if (memo) bindTtMemo(memo);
    return;
  }
  if (kind === 'gal') { // 사진 모음 | 사진 달력 + 교환 메모 | 고른 사진
    if (S.screen === 'photo') { S.screen = 'gallery'; history.replaceState({ screen: 'gallery', photoId: S.photoId }, ''); }
    const gl = galleryList();
    if (!db.gallery.some((g) => g.id === S.photoId) && gl[0]) S.photoId = gl[0].id;
    const pm = S.photoMode; S.photoMode = true;
    app.innerHTML = `<div class="dk dk-gal">${deskRail('gal')}<aside class="dk-l">${SCREENS.gallery()}</aside>
      <main class="dk-m"><div class="gcal">${SCREENS.month()}
</div></main>
      <aside class="dk-r">${deskPhoto()}</aside></div>`;
    if (after.month) after.month(scrollTop);
    S.photoMode = pm;
    const ph = db.gallery.find((g) => g.id === S.photoId);
    if (ph) $$(`.dk-m .cell[data-date="${ph.date}"]`).forEach((n) => n.classList.add('dk-sel'));
    $$(`.dk-l .g-item[data-id="${S.photoId}"]`).forEach((n) => n.classList.add('dk-on'));
    return;
  }
  if (kind === 'set') { // 설정 메뉴 | 고른 설정 (알림은 알림 목록 | 알림 받을 것)
    const nt = S.screen === 'notifs';
    const main = S.screen === 'settings' ? SCREENS.myinfo() : nt ? deskNotifList() : SCREENS[S.screen]();
    app.innerHTML = `<div class="dk dk-set ${nt ? 'three' : ''}">${deskRail('set')}<aside class="dk-l">${deskSetMenu()}</aside><main class="dk-m">${main}</main>${nt ? `<aside class="dk-r">${SCREENS.notifs()}</aside>` : ''}</div>`;
    if (S.screen !== 'settings' && !nt && after[S.screen]) after[S.screen](scrollTop);
    return;
  }
  if (kind === 'diary') { // 교환 메모 목록 | 크게 보기
    S.memoTab = 'swap';
    const mv = S.memoView; S.memoView = 'list';
    app.innerHTML = `<div class="dk dk-memo dk-diary">${deskRail('memo')}<aside class="dk-l">${SCREENS.memo()}</aside><main class="dk-m">${deskDiary()}</main></div>`;
    S.memoView = mv;
    $$(`.dk-l [data-date="${S.diaryDate}"]`).forEach((n) => n.classList.add('dk-on'));
    return;
  }
  if (kind === 'sp') { // 같이 보는 타임테이블: 그날 두 사람 | 두 줄 타임테이블
    const keepY = scrollTop === false && $('#sp-scroll') ? $('#sp-scroll').scrollTop : null;
    if (!S.sel) S.sel = todayStr();
    app.innerHTML = `<div class="dk dk-sp">${deskRail('sp')}<aside class="dk-l">${spSide()}</aside><main class="dk-m">${spMain()}</main></div>`;
    const sc = $('#sp-scroll'); if (sc) sc.scrollTop = keepY != null ? keepY : Math.max(0, (9 - SP_FROM) * SP_ROW - 20);
    return;
  }
  if (kind === 'one') { // WEEKLY · 교환 메모: 버튼 줄 옆에 한 화면
    app.innerHTML = `<div class="dk dk-one">${deskRail('one')}<main class="dk-m">${SCREENS[S.screen]()}</main></div>`;
    if (after[S.screen]) after[S.screen](scrollTop);
    return;
  }
  if (S.screen === 'memoView') { S.screen = 'memo'; history.replaceState({ screen: 'memo', memoId: S.memoId }, ''); }
  if (db.memos.some((m) => emptyDraft(m) && m.owner === ME && m.id !== S.memoId)) db.memos = db.memos.filter((m) => !(emptyDraft(m) && m.owner === ME && m.id !== S.memoId)); // 안 쓰고 나간 빈 메모는 지움
  const mv = S.memoView; S.memoView = 'list'; // 노트북은 목록으로만
  app.innerHTML = `<div class="dk dk-memo">${deskRail('memo')}<aside class="dk-l">${SCREENS.memo()}</aside><main class="dk-m">${deskDoc()}</main></div>`;
  S.memoView = mv;
  after.memo && after.memo(scrollTop);
  if (S.memoId) $$(`.dk-l [data-id="${S.memoId}"]`).forEach((n) => n.classList.add('dk-on'));
  bindDeskDoc();
}
/* 오른쪽 문서 */
let dkDirty = false, dkSavedAt = 0, dkTimer = null;
function deskDoc() {
  const m = db.memos.find((x) => x.id === S.memoId && !x.chat);
  if (!m) return `<div class="dk-empty">${ICON.nbMemo}<p>왼쪽에서 메모를 고르거나<br/>새 메모를 써 보세요</p><button class="dk-cta" data-act="dkNew">새 메모</button></div>`;
  const mine = m.owner === ME; const share = !!m.toPartner;
  const state = mine ? (dkDirty ? '<span class="dk-state"><i></i>저장 안 된 변경 있음</span>' : m.draft ? '<span class="dk-state">새 메모</span>' : '<span class="dk-state ok">저장됨</span>') : '';
  const fresh = m.draft && !dkDirty; // 새로 연 빈 메모: 아직 보낸 적 없음
  const btn = mine ? (share ? `<button class="dk-cta send" data-act="dkSave" data-send="1" ${dkDirty ? '' : 'disabled'}>${dkDirty || fresh ? '보내기 <b>↑</b>' : '<b>✓</b>보냈어요'}</button>`
    : `<button class="dk-cta" data-act="dkSave" ${dkDirty ? '' : 'disabled'}>${dkDirty ? '저장' : '<b>✓</b>저장됨'}</button>`) : '';
  const words = (m.text || '').replace(/\s/g, '').length;
  return `<div class="dk-doc">
    <div class="dk-top"><div class="dk-head"><span>${S.memoPrivate ? '나만 보는 메모' : '메모 모음'} · ${esc(whoName(m.owner))} · ${fmtDate(ymd(new Date(m.createdAt)))} ${clockLabel(m.createdAt)}${m.editedAt ? ' · 수정됨' : ''}</span>
      ${mine ? `<input id="dk-title" class="dk-title" value="${esc(dkSplit(m).title)}" placeholder="제목" autocomplete="off" />` : `<b>${esc(dkSplit(m).title) || '사진'}</b>`}</div><span class="dk-sp"></span>
      <div class="dk-act">${state}
      ${mine ? `<div class="dk-vis"><button data-act="dkVis" data-v="0" class="${share ? '' : 'on'}">나만 보기</button><button data-act="dkVis" data-v="1" class="${share ? 'on' : ''}">함께 보기</button></div>` : ''}
      ${mine ? `<button class="dk-ib" data-act="dkMore" aria-label="더 보기">···</button>` : ''}${btn}</div></div>
    ${mine ? `<div class="dk-tb" id="dk-tb">${[['bold', '<b>B</b>', '굵게'], ['italic', '<i>I</i>', '기울임'], ['underline', '<u>U</u>', '밑줄'], ['strikeThrough', '<s>S</s>', '가로선']].map(([c, l, a]) => `<button data-cmd="${c}" aria-label="${a}">${l}</button>`).join('')}<span class="sep"></span>${DK_COLORS.map((c) => `<button data-color="${c}" style="--c:${c}" aria-label="글자 색"></button>`).join('')}<span class="sep"></span>${[['h', '소제목'], ['ul', '• 목록'], ['chk', '☐ 체크'], ['hr', '— 구분선']].map(([k, l]) => `<button class="wd" data-ins="${k}">${l}</button>`).join('')}<span class="dk-tbh">글자를 고르고 누르세요</span></div>` : ''}
    <div class="dk-body">
      ${m.image ? `<img class="dk-img" src="${m.image}" alt="" />` : ''}
      ${mine ? `<div id="dk-edit" class="rte dk-text" contenteditable="true" data-ph="내용을 적어 보세요">${dkSplit(m).body}</div>` : `<div class="dk-text you">${dkSplit(m).body}</div>`}
      ${(m.comments || []).length ? `<div class="mv-comments">${commentsHTML(m)}</div>` : ''}
    </div>
    <div class="dk-foot"><span id="dk-count">글자 ${words}</span><span>·</span><span>${dkSavedAt ? '마지막 저장 ' + ago(dkSavedAt) : m.editedAt ? '마지막 저장 ' + ago(m.editedAt) : ''}</span>
      ${mine ? '<span class="dk-kb"><kbd>Ctrl</kbd><kbd>S</kbd> 저장 · <kbd>Ctrl</kbd><kbd>Enter</kbd> 보내기</span>' : ''}</div>
  </div>`;
}
const DK_COLORS = ['#111111', '#e0707c', '#5b8def', '#3fa45b'];
/* 노트북: ＋ 새 메모 = 오른쪽 문서 칸에 바로 빈 메모 (제목 칸에 바로 씀) */
function dkNewDoc() {
  const cur = db.memos.find((x) => x.id === S.memoId);
  if (cur && emptyDraft(cur)) { const t = $('#dk-title'); if (t) { t.focus(); return; } }
  const m = { id: uid(), owner: ME, date: todayStr(), text: '', html: '', image: '', toPartner: !S.memoPrivate, createdAt: Date.now(), draft: true };
  db.memos.push(m); S.memoId = m.id; dkDirty = false; dkSavedAt = 0;
  if (S.screen !== 'memo' || S.memoTab !== 'all') go('memo', { memoTab: 'all', memoId: m.id }); else render(false, true);
  setTimeout(() => { const t = $('#dk-title'); if (t) t.focus(); }, 30);
}
function dkSplit(m) {
  const title = (m.text || '').split('\n')[0];
  const d = document.createElement('div'); d.innerHTML = memoHTML(m);
  // 맨 앞 글자 덩어리 한 줄을 빼면 본문
  while (d.firstChild) {
    const n = d.firstChild;
    if (n.nodeType === 1 && n.tagName === 'BR') { n.remove(); break; }
    if (n.nodeType === 1 && /^(DIV|P|H1|H2|H3|UL|OL|LI|HR)$/.test(n.tagName)) { if (n.textContent.trim() && n.textContent.trim() === title.trim()) n.remove(); break; }
    if (n.nodeType === 3 && n.data.includes('\n')) { n.data = n.data.slice(n.data.indexOf('\n') + 1); break; }
    n.remove();
  }
  return { title, body: d.innerHTML };
}
function dkRead() { // 제목 칸 + 본문 칸 → 메모 글자와 서식
  const ti = $('#dk-title'); const t = $('#dk-edit'); if (!t) return null;
  const title = (ti ? ti.value : '').trim(); const bodyText = t.innerText.replace(/\s+$/, ''); const bodyHTML = cleanHTML(t.innerHTML);
  const text = [title, bodyText].filter((x, i) => i === 0 || x.trim()).join('\n').trim();
  const html = bodyText.trim() ? `${esc(title)}<br>${bodyHTML}` : esc(title);
  return { text, html, title };
}
function dkCommit(send) {
  const m = db.memos.find((x) => x.id === S.memoId); const r = dkRead(); if (!m || !r) return;
  const v = r.text; const html = r.html;
  if (!v && !m.image) { toast('메모를 입력해 주세요'); return; }
  const changed = v !== m.text || html !== (m.html || '');
  if (changed) { m.text = v; m.html = html; m.editedAt = Date.now(); }
  if (m.draft && v) { delete m.draft; m.createdAt = Date.now(); m.editedAt = null; }
  if (send && m.toPartner) notify('memo', `${me().name}님이 메모를 ${m.sentAt ? '고쳤어요' : '보냈어요'}: ${v.split('\n')[0].slice(0, 40)}`);
  if (send && m.toPartner) m.sentAt = Date.now();
  dkDirty = false; dkSavedAt = Date.now(); save();
}
function bindDeskDoc() {
  const ed = $('#dk-edit'); if (!ed) return;
  try { document.execCommand('styleWithCSS', false, false); } catch { /* 무시 */ }
  const top = () => { const b = $('.dk-act'); if (!b) return; const tmp = document.createElement('div'); tmp.innerHTML = deskDoc(); const nb = tmp.querySelector('.dk-act'); if (nb) b.replaceWith(nb); };
  const ti = $('#dk-title');
  if (ti) {
    ti.addEventListener('input', () => ed.dispatchEvent(new Event('input')));
    ti.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ed.focus(); }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); actions.dkSave($('.dk-act .dk-cta') || {}); }
    });
  }
  ed.addEventListener('input', () => {
    if (!dkDirty) { dkDirty = true; top(); }
    const c = $('#dk-count'); if (c) c.textContent = '글자 ' + ((ti ? ti.value : '') + ed.innerText).replace(/\s/g, '').length;
    clearTimeout(dkTimer); dkTimer = setTimeout(() => { const m = db.memos.find((x) => x.id === S.memoId); if (m && !m.toPartner) { dkCommit(false); top(); } }, 3000); // 나만 보는 메모는 알아서 저장
  });
  ed.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); actions.dkSave($('.dk-act .dk-cta') || {}); }
    if (mod && e.key === 'Enter') { e.preventDefault(); actions.dkSave({ dataset: { send: '1' } }); }
  });
  // 체크 목록: ☐ / ☑ 누르면 바뀜
  ed.addEventListener('click', (e) => {
    const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null; const n = r && r.startContainer;
    if (!n || n.nodeType !== 3) return; const i = r.startOffset; const s = n.data;
    const k = [i - 1, i].find((j) => s[j] === '☐' || s[j] === '☑'); if (k == null) return;
    n.data = s.slice(0, k) + (s[k] === '☐' ? '☑' : '☐') + s.slice(k + 1); ed.dispatchEvent(new Event('input'));
  });
  // 위에 고정된 서식 막대: 누를 때 글자 고른 것이 풀리지 않게
  $$('#dk-tb button').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => {
      e.stopPropagation(); ed.focus();
      if (b.dataset.cmd) document.execCommand(b.dataset.cmd);
      else if (b.dataset.color) document.execCommand('foreColor', false, b.dataset.color);
      else {
        const k = b.dataset.ins;
        if (k === 'h') document.execCommand('formatBlock', false, 'h3');
        else if (k === 'ul') document.execCommand('insertUnorderedList');
        else if (k === 'chk') document.execCommand('insertText', false, '☐ ');
        else if (k === 'hr') document.execCommand('insertHorizontalRule');
      }
      ed.dispatchEvent(new Event('input'));
    });
  });
}
/* 타임테이블 옆 일정 메모 (노트북) */
function ttMemoPanel(e) {
  const mine = e.owner === ME;
  const when = `${fmtDate(S.ttDate || e.start)}${isTimed(e) ? ` · ${timeLabel(e.startTime)}${e.endTime ? ` – ${timeLabel(e.endTime)}` : ''}` : ''}`;
  return `<section class="screen dk-ttm">
    <div class="dk-head-row"><div class="dk-head"><span>일정 메모 · ${esc(when)}</span><b>${esc(e.title)}</b></div><span class="dk-sp"></span><button class="dk-ib" data-act="ttMemoClose" aria-label="메모 닫기">${ICON.x}</button></div>
    ${mine ? `<textarea id="ttm-text" class="dk-ttm-text" placeholder="이 일정에 대한 메모를 적어 보세요">${esc(e.memo || '')}</textarea>`
    : `<div class="dk-ttm-text ro">${e.memo ? esc(e.memo) : `${esc(you().name)}가 남긴 메모가 없어요`}</div>`}
    <div class="dk-foot"><span id="ttm-state">${mine ? '쓰는 대로 저장돼요' : '볼 수만 있어요'}</span>${mine ? '<button class="dk-cta" data-act="ttMemoSave">저장</button>' : ''}</div>
  </section>`;
}
function bindTtMemo(e) {
  const ta = $('#ttm-text'); if (!ta) return; let t;
  const commit = () => { clearTimeout(t); if (ta.value === (e.memo || '')) return; e.memo = ta.value; save(); const st = $('#ttm-state'); if (st) st.textContent = '저장했어요 · 방금'; };
  ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(commit, 600); const st = $('#ttm-state'); if (st) st.textContent = '쓰는 중…'; });
  ta.addEventListener('blur', commit);
}
/* ===== 노트북 화면 v75: 캔버스 시안 그대로 ===== */
const CAL_SVG = '<svg class="ico" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
const cmtsHTML = (cs) => cs.map((c) => `<div class="dk-cm"><i class="${c.by === ME ? 'me' : 'you'}">${esc(whoName(c.by).slice(0, 1))}</i><div><small>${esc(whoName(c.by))} · ${ago(c.at)}</small><p>${esc(c.text)}</p></div></div>`).join('');
const cformHTML = (kind) => `<form class="dk-cform" data-form="${kind}"><input name="text" placeholder="댓글 남기기…" autocomplete="off" enterkeyhint="send" /><button class="dk-cta" type="submit">남기기</button></form>`;

/* 갤러리 오른쪽: 고른 사진 */
function deskPhoto() {
  const g = db.gallery.find((x) => x.id === S.photoId);
  if (!g) return `<div class="dk-empty">${ICON.nbPhoto}<p>아직 사진이 없어요</p><button class="dk-cta" data-act="addPhotos">사진 올리기</button></div>`;
  const mine = g.owner === ME; const cs = g.comments || [];
  const likes = Object.values(g.likes || {}).filter(Boolean).length; const liked = !!(g.likes && g.likes[ME]);
  const rep = g.onCal && (photosOn(g.date)[0] || {}).id === g.id;
  return `<section class="screen dk-pv">
    <div class="dk-head-row"><div class="dk-head"><span>고른 사진</span><b>${fmtDate(g.date)}</b></div><span class="dk-sp"></span>
      ${mine ? `<button class="dk-ib" data-act="pvDelete" aria-label="사진 삭제">${ICON.trash}</button><button class="dk-ib" data-act="pvMemo" aria-label="사진 정보 고치기">${ICON.dots}</button>` : ''}</div>
    <div class="scroll dk-pv-body">
      <div class="dk-pv-img"><img src="${g.src || g.img}" alt="" /></div>
      ${g.caption ? `<p class="dk-pv-cap">${esc(g.caption)}</p>` : ''}
      <dl class="dk-kv"><div><dt>올린 사람</dt><dd>${esc(whoName(g.owner))}</dd></div>
        <div><dt>올린 시간</dt><dd>${g.at ? `${fmtDate(ymd(new Date(g.at)))} ${clockLabel(g.at)}` : '-'}</dd></div>
        <div><dt>달력에 붙이기</dt><dd class="${g.onCal ? 'ac' : ''}">${g.onCal ? (rep ? '대표 사진' : '붙였어요') : '안 붙였어요'}</dd></div></dl>
      <div class="dk-react"><button class="pv-like ${liked ? 'on' : ''}" data-act="pvLike" aria-label="좋아요">${ICON.heart}</button><span>좋아요 ${likes}개 · 댓글 ${cs.length}개</span></div>
      <div class="dk-cms">${cmtsHTML(cs)}</div>
    </div>
    ${cformHTML('photoCmt')}
  </section>`;
}

/* 교환 메모 크게 보기: 사진 | 줄글 · 하트 · 댓글 */
function deskDiary() {
  const all = diaryEntries().slice().reverse();
  const x = all.find((y) => y.date === S.diaryDate) || all[all.length - 1];
  if (!x) return `<div class="dk-empty">${ICON.nbMemo}<p>아직 교환 메모가 없어요<br/>갤러리 달력에서 날짜를 꾹 눌러 남겨 보세요</p><button class="dk-cta" data-act="toGallery">갤러리로</button></div>`;
  S.diaryDate = x.date;
  const i = all.indexOf(x); const prev = all[i - 1], next = all[i + 1];
  const photos = photosOn(x.date); const cs = x.comments || [];
  const likes = Object.values(x.likes || {}).filter(Boolean).length; const liked = !!(x.likes && x.likes[ME]);
  return `<div class="dk-doc dk-dy">
    <div class="dk-top"><div class="dk-head"><span>교환 메모 · ${fmtDate(x.date)}${x.at ? ' ' + clockLabel(x.at) : ''} · ${esc(whoName(x.owner))}${x.editedAt ? ' · 수정됨' : ''}</span><b class="dk-navt"><button class="dk-nb" data-act="diaryGo" data-date="${prev ? prev.date : ''}" ${prev ? '' : 'disabled'} aria-label="이전 메모">${ICON.left}</button><em>${esc(x.text || fmtDate(x.date))}</em><button class="dk-nb" data-act="diaryGo" data-date="${next ? next.date : ''}" ${next ? '' : 'disabled'} aria-label="다음 메모">${ICON.right}</button></b></div>
      <div class="dk-act"><button class="dk-ib" data-act="diaryEdit" aria-label="고치기">${ICON.dots}</button></div></div>
    <div class="dy-cols ${photos.length ? '' : 'nophoto'}">
      ${photos.length ? `<div class="dy-grid n${Math.min(photos.length, 3)}">${photos.slice(0, 5).map((g) => `<button data-act="openPhoto" data-id="${g.id}"><img src="${g.src || g.img}" alt="" /></button>`).join('')}</div>` : ''}
      <div class="dy-side">
        <div class="scroll dy-scroll">
          <div class="dy-body">${x.memo ? esc(x.memo) : '<span class="muted">메모가 없어요 · 오른쪽 위 ··· 로 적을 수 있어요</span>'}</div>
          <div class="dk-react"><button class="pv-like dy-heart ${liked ? 'on' : ''}" data-act="diaryLike" aria-label="하트">${ICON.heart}</button><span>좋아요 ${likes}개 · 댓글 ${cs.length}개</span></div>
          <div class="dk-cms">${cmtsHTML(cs)}</div>
        </div>
        ${cformHTML('diaryCmt')}
      </div>
    </div>
  </div>`;
}

/* 설정 왼쪽: 묶음 메뉴 */
function deskSetMenu() {
  const cur = S.screen;
  const it = (act, label, key, val = '', cls = '') => `<button class="sm-it ${cur === key ? 'on' : ''} ${cls}" data-act="${act}">${label}${val ? `<span>${val}</span>` : ''}</button>`;
  return `<section class="screen dk-setm">${topbar('설정', '', 'nneow')}<div class="scroll">
    <div class="sm-g">우리</div>${it('toSettings', '내 정보', 'settings', esc(me().name))}${it('toPair', '상대와 연결', 'pair', cloudLabel())}${it('toRules', '규칙서', 'rules')}${it('toColors', '색', 'colors')}
    <div class="sm-g">알림 · 위젯</div>${it('toNotifs', '알림', 'notifs', `${Object.values(notifPrefs()).filter(Boolean).length}개 받는 중`)}${it('widgetSheet', '위젯 링크', '-', '홈 화면 위젯용')}${it('toSync', '다른 캘린더', 'sync')}
    <div class="sm-g">사진 · 데이터</div>${CLOUD ? it('recoverPhotos', '예전 사진 되찾기', '-') : it('openPartnerTab', '상대 화면 열기', '-', '같은 기기 미리보기')}${CLOUD ? '' : it('resetAll', '모든 데이터 초기화', '-', '', 'danger')}
  </div></section>`;
}

/* 설정 오른쪽 처음 화면: 내 정보 */
SCREENS.myinfo = () => {
  const u = me();
  const base = ['#e0707c', '#f5a94a', '#6dbb6d', '#5b8def'];
  const sw = (k) => { const cur = u.colors[k] || DEFAULT_COLORS[k]; const cs = base.includes(cur) ? base : [cur, ...base];
    return cs.map((c) => `<button class="mi-dot ${c === cur ? 'on' : ''}" style="--c:${c}" data-act="myColor" data-k="${k}" data-c="${c}" aria-label="${CAT[k]} 색"></button>`).join('') + `<button class="mi-more" data-act="pickColor" data-k="${k}">직접</button>`; };
  const seg = (k, opts, cur) => `<div class="mi-seg">${optEntries(opts).map(([v, l]) => `<button class="${String(v) === String(cur) ? 'on' : ''}" data-act="mySet" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const nOn = 'Notification' in window && Notification.permission === 'granted' && !notifOff();
  return `<section class="screen dk-mi">${topbar('내 정보', '', '상대에게 보이는 내 이름과 색')}<div class="scroll">
    <div class="mi-card">
      <button class="mi-row" data-act="editNames"><i class="mi-av" style="--c:${u.colors.schedule}">${esc(u.name.slice(0, 1))}</i><span class="mi-l"><b>이름</b><small>LIST와 메모에 보여요 · 상대는 ${esc(you().name)}</small></span><span class="mi-v">${esc(u.name)}</span>${ICON.right}</button>
      <div class="mi-row"><span class="mi-l"><b>내 일정 색</b></span><span class="mi-dots">${sw('schedule')}</span></div>
      <div class="mi-row"><span class="mi-l"><b>함께 하는 일정 색</b><small>둘 다 보는 일정</small></span><span class="mi-dots">${sw('shared')}</span></div>
      <div class="mi-row"><span class="mi-l"><b>제안 일정 색</b><small>합의 전, 상대에게 제안한 일정</small></span><span class="mi-dots">${sw('proposal')}</span></div>
      <div class="mi-row"><span class="mi-l"><b>루틴 색</b><small>타임테이블에서 한 루틴</small></span><span class="mi-dots">${RT_COLORS.map((c) => `<button class="mi-dot ${c === rtColor() ? 'on' : ''}" style="--c:${c}" data-act="rtColor" data-c="${c}" aria-label="루틴 색"></button>`).join('')}</span></div>
      <div class="mi-row"><span class="mi-l"><b>화면</b><small>밝은 화면 · 어두운 화면</small></span>${seg('theme', THEMES, u.theme)}</div>
      <div class="mi-row"><span class="mi-l"><b>글자 크기</b></span>${seg('fs', SIZES, u.fs || 1)}</div>
      <button class="mi-row" data-act="pickFont"><span class="mi-l"><b>글씨체</b></span><span class="mi-v">${FONTS[u.font]?.label || ''}</span>${ICON.right}</button>
    </div>
    <div class="mi-card">
      <button class="mi-row" data-act="toggleAccess"><span class="mi-l"><b>상대방 접근 허용</b><small>${esc(you().name)}가 내 일정에 메모를 남기고 스티커를 붙일 수 있어요</small></span><span class="switch ${u.allowAccess ? 'on' : ''}"></span></button>
      <button class="mi-row" data-act="askNotif"><span class="mi-l"><b>알림 허용</b><small>이 기기에서 알림 받기</small></span><span class="switch ${nOn ? 'on' : ''}"></span></button>
      <button class="mi-row" data-act="refreshWx"><span class="mi-l"><b>날씨 새로고침</b></span><span class="mi-v">${wx ? (wx.gps ? 'GPS 위치' : '서울 기준') : '-'}</span>${ICON.right}</button>
    </div>
    <p class="note">nneow · 지금 <b>${esc(u.name)}</b>(으)로 사용 중이에요. ${CLOUD ? '상대 휴대폰과 실시간으로 공유되고 있어요.' : '아직 상대 휴대폰과 연결되지 않아 이 기기 안에만 저장돼요.'}</p>
  </div></section>`;
};

/* 알림 목록 (노트북: 가운데 칸) */
function deskNotifList() {
  const list = db.notifs.filter((n) => n.to === ME).sort((a, b) => b.at - a.at).slice(0, 80);
  const un = list.filter((n) => !n.read).length;
  return `<section class="screen dk-nl">${topbar('알림', un ? '<button class="dk-cta ghost" data-act="notifAllRead">모두 읽음</button>' : '', un ? `새 알림 ${un}개` : '새 알림 없음')}<div class="scroll">
    ${list.length ? `<div class="nl-list">${list.map((n) => `<button class="nl-row ${n.read ? '' : 'unread'}" data-act="notifOpen" data-id="${n.id}"><i class="nl-av ${n.from === ME ? 'me' : 'you'}">${esc(whoName(n.from).slice(0, 1))}</i><span class="nl-t"><b>${esc(n.title || n.text)}</b><small>${esc(n.body || '')}</small></span><span class="nl-at">${ago(n.at)}</span><span class="nl-dot"></span></button>`).join('')}</div>`
    : '<div class="empty">아직 받은 알림이 없어요</div>'}
  </div></section>`;
}

/* 규칙서 (노트북): 줄마다 고치기 */
let rlBase = null;
function deskRulesBind() {
  const ol = $('#rl-list'); let timer;
  if (rlBase == null) rlBase = (db.settings.rules || {}).text || '';
  const read = () => $$('.rl-in', ol).map((i) => i.value.trim()).filter(Boolean).map((v, i) => `${i + 1}. ${v}`).join('\n');
  const commit = () => {
    clearTimeout(timer); const v = read();
    if (v === ((db.settings.rules || {}).text || '')) return;
    db.settings.rules = { text: v, by: ME, at: Date.now() }; save();
    const m = $('#rules-meta'); if (m) m.textContent = '저장했어요';
  };
  const redraw = (k) => { commit(); render(false); const ins = $$('.rl-in'); const f = ins[Math.max(0, Math.min(k, ins.length - 1))]; if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } };
  ol.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(commit, 700); });
  ol.addEventListener('keydown', (e) => {
    const i = e.target.closest('.rl-in'); if (!i || e.isComposing) return;
    const ins = $$('.rl-in', ol); const k = ins.indexOf(i);
    if (e.key === 'Enter') { e.preventDefault(); if (i.closest('.new')) { if (i.value.trim()) redraw(k + 1); } else if (ins[k + 1]) ins[k + 1].focus(); }
    else if (e.key === 'Backspace' && !i.value && !i.closest('.new')) { e.preventDefault(); i.closest('li').remove(); redraw(k - 1); }
    else if (e.key === 'ArrowDown' && ins[k + 1]) { e.preventDefault(); ins[k + 1].focus(); }
    else if (e.key === 'ArrowUp' && ins[k - 1]) { e.preventDefault(); ins[k - 1].focus(); }
  });
  ol.addEventListener('focusout', (e) => {
    if (e.relatedTarget && ol.contains(e.relatedTarget)) return;
    setTimeout(() => {
      const cur = $('#rl-list'); if (cur && cur.contains(document.activeElement)) return; // 줄을 다시 그린 뒤에도 아직 고치는 중
      if (cur === ol || !cur) commit();
      const v = (db.settings.rules || {}).text || '';
      if (rlBase != null && v !== rlBase) { notify('rules', `${me().name}님이 규칙서를 고쳤어요: ${(rulesLines()[0] || '(비어 있음)').slice(0, 40)}`); save(); }
      rlBase = cur ? v : null;
      if (renderQuiet) { renderQuiet = false; render(false, true); }
    }, 0);
  });
}

/* 검색 (노트북): 달력 위에 뜨는 창 · Ctrl/⌘ K */
function deskSearch() {
  S.palTab = S.palTab || 'all'; S.palIdx = 0;
  openSheet(`<div class="pal-in">${ICON.search}<input id="pal-q" placeholder="일정, 메모, 사진 검색" value="${esc(S.query || '')}" autocomplete="off" /><kbd>esc</kbd></div>
    <div class="pal-tabs" id="pal-tabs"></div><div class="pal-res" id="pal-res"></div>
    <div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 고르기</span><span><kbd>↵</kbd> 열기</span><span class="sp"></span><span><kbd>Ctrl</kbd><kbd>K</kbd> 어디서나 검색</span></div>`, {
    center: true,
    bind: (sh) => {
      sh.classList.add('dk-pal'); const q = $('#pal-q', sh);
      q.addEventListener('input', () => { S.query = q.value; S.palIdx = 0; palDraw(sh); });
      q.addEventListener('keydown', (e) => {
        const rows = $$('.pal-row', sh);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!rows.length) return; S.palIdx = (S.palIdx + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length; palMark(sh); }
        else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const r = rows[S.palIdx]; if (r) r.click(); }
      });
      palDraw(sh); setTimeout(() => { q.focus(); q.select(); }, 30);
    },
  });
}
function palMark(sh) { const rows = $$('.pal-row', sh); rows.forEach((r, i) => r.classList.toggle('on', i === S.palIdx)); if (rows[S.palIdx]) rows[S.palIdx].scrollIntoView({ block: 'nearest' }); }
function palDraw(sh) {
  const q = (S.query || '').trim(); const tabs = $('#pal-tabs', sh), res = $('#pal-res', sh);
  if (!q) { tabs.innerHTML = ''; res.innerHTML = '<div class="pal-empty">찾고 싶은 일정, 메모, 사진을 적어 보세요</div>'; return; }
  const { evs, memos, pics, dls } = searchData(q);
  const n = { ev: evs.length + dls.length, memo: memos.length, pic: pics.length };
  tabs.innerHTML = [['all', '전체', n.ev + n.memo + n.pic], ['ev', '일정', n.ev], ['memo', '메모', n.memo], ['pic', '사진', n.pic]].map(([k, l, c]) => `<button class="${S.palTab === k ? 'on' : ''}" data-t="${k}">${l} ${c}</button>`).join('');
  $$('button', tabs).forEach((b) => { b.onclick = () => { S.palTab = b.dataset.t; S.palIdx = 0; palDraw(sh); $('#pal-q', sh).focus(); }; });
  const t = S.palTab; const lim = (a) => a.slice(0, t === 'all' ? 5 : 60);
  const when = (e) => (isTimed(e) ? `${timeLabel(e.startTime)}${e.endTime ? ' – ' + timeLabel(e.endTime) : ''}` : '하루 종일');
  let h = '';
  if ((t === 'all' || t === 'ev') && n.ev) {
    h += '<div class="pal-g">일정</div>' + lim(evs).map((e) => `<button class="pal-row" data-act="palGo" data-k="day" data-date="${e.start}"><span class="pal-ico">${CAL_SVG}</span><span class="pal-t"><b><i class="pal-dot" style="--c:${colorOf(e)}"></i>${pinOf(e.id) ? '★ ' : ''}${hl(e.title, q)}</b><small>${e.owner === ME ? (e.shared ? '함께' : '나') : esc(you().name)} · ${when(e)}</small></span><span class="pal-at">${fmtDate(e.start)}</span><span class="pal-ent">↵</span></button>`).join('')
      + lim(dls).map((d) => `<button class="pal-row" data-act="palGo" data-k="day" data-date="${d.to}"><span class="pal-ico">◢</span><span class="pal-t"><b>${hl(d.title, q)}</b><small>레드라인</small></span><span class="pal-at">${fmtDate(d.to)}까지</span><span class="pal-ent">↵</span></button>`).join('');
  }
  if ((t === 'all' || t === 'memo') && n.memo) {
    h += '<div class="pal-g">메모</div>' + lim(memos).map((m) => `<button class="pal-row" data-act="palGo" data-k="memo" data-id="${m.id}"><span class="pal-ico">${ICON.nbMemo}</span><span class="pal-t"><b>${hl((m.text || '').split('\n')[0], q)}</b><small>${esc(whoName(m.owner))} · ${m.toPartner || m.owner !== ME ? '메모 모음' : '나만 보는 메모'}</small></span><span class="pal-at">${ago(m.createdAt)}</span><span class="pal-ent">↵</span></button>`).join('');
  }
  if ((t === 'all' || t === 'pic') && n.pic) {
    h += `<div class="pal-g">사진</div><div class="pal-pics">${pics.slice(0, t === 'all' ? 8 : 40).map((g) => `<button class="pal-row pic" data-act="palGo" data-k="pic" data-id="${g.id}" aria-label="${esc(g.caption)}"><img src="${g.img}" alt="" /></button>`).join('')}</div>`;
  }
  res.innerHTML = h || '<div class="pal-empty">검색 결과가 없어요</div>';
  palMark(sh);
}

/* 새 일정 · 일정 수정 (노트북): 가운데 창 */
function deskEventHTML(e, isNew) {
  return `<div class="ev-dk-head"><h3>${isNew ? '새 일정' : '일정 수정'}</h3><button class="dk-ib" data-act="close" aria-label="닫기">${ICON.x}</button></div>
    <input id="e-title" class="ev-dk-title" placeholder="제목" value="${esc(e.title)}" autocomplete="off" />
    <div class="ev-rows">
      <div class="ev-row"><span>날짜</span><div><input type="date" id="e-start" class="date-pill" value="${e.start}" /><em>–</em><input type="date" id="e-end" class="date-pill" value="${e.end}" /></div></div>
      <div class="ev-row"><span>시간</span><div><span id="e-times" class="ev-times" style="${e.allDay ? 'display:none' : ''}"><input type="time" id="e-st" class="date-pill" value="${e.startTime || '09:00'}" /><em>–</em><input type="time" id="e-et" class="date-pill" value="${e.endTime || '10:00'}" /></span><button type="button" class="switch pill ${e.allDay ? 'on' : ''}" id="e-allday">하루 종일</button></div></div>
      <div class="ev-row"><span>누구</span><div><div class="seg sm" id="e-who"><button type="button" data-v="0" class="${e.shared || e.proposal ? '' : 'on'}">나</button><button type="button" data-v="1" class="${e.shared && !e.proposal ? 'on' : ''}">함께</button><button type="button" data-v="2" class="${e.proposal ? 'on' : ''}">제안</button></div><button type="button" class="switch ${e.shared && !e.proposal ? 'on' : ''}" id="e-shared" style="display:none"></button><button type="button" class="switch ${e.proposal ? 'on' : ''}" id="e-proposal" style="display:none"></button><small>함께 = 둘 다 정한 일정 · 제안 = ${esc(you().name)}에게 제안</small></div></div>
      <div class="ev-row"><span>종류</span><div><div class="seg sm" id="e-type"><button type="button" data-v="schedule" class="${e.type === 'schedule' ? 'on' : ''}">일정</button><button type="button" data-v="plan" class="${e.type === 'plan' ? 'on' : ''}">계획</button></div></div></div>
      <div class="ev-row"><span>마감</span><div><button type="button" class="switch pill ${e.deadline ? 'on' : ''}" id="e-deadline">◢ 데드라인</button><small>마지막 날에 표시</small></div></div>
      <div class="ev-row tto-row"><span>보기</span><div><button type="button" class="switch pill ${e.ttOnly ? 'on' : ''}" id="e-ttonly">타임 테이블에만</button><small>달력·LIST엔 안 보여요</small></div></div>
      <div class="ev-row top"><span>메모</span><div><textarea id="e-memo" rows="2" placeholder="이 일정에 남길 메모">${esc(e.memo)}</textarea></div></div>
    </div>
    <div class="ev-foot">${isNew ? '' : '<button class="btn ghost ev-del" data-act="deleteEvent">삭제</button>'}<span class="sp"></span><button class="btn ghost" data-act="close">취소</button><button class="btn" data-act="saveEvent">${isNew ? '만들기' : '저장'}</button></div>`;
}

Object.assign(actions, {
  propYes: (el) => { const e = db.events.find((x) => x.id === el.dataset.id); if (!e) return; e.proposal = false; e.shared = true; e.agreedAt = Date.now(); notify('event', `${me().name}님이 제안을 받았어요: ${e.title}`); save(); closeSheet(); render(); toast('함께 하는 일정이 됐어요'); },
  propNo: (el) => { // 거절하면 양쪽 캘린더에서 모두 빠지고, 만든 사람에게 알림
    const e = db.events.find((x) => x.id === el.dataset.id); if (!e) return;
    confirmSheet('이 제안을 거절할까요?', `${esc(e.title)} · 두 캘린더에서 모두 빠져요`, '거절', () => {
      db.events = db.events.filter((x) => x.id !== e.id);
      db.pins = db.pins.filter((x) => x.ev !== e.id);
      notify('event', `${me().name}님이 제안을 거절했어요: ${e.title} (${fmtDate(e.start)})`);
      save(); closeSheet(); render(); toast('거절했어요');
    }, true);
  },
  spNew: () => eventSheet({ start: S.sel || todayStr(), end: S.sel || todayStr(), shared: true }),
  spPropose: (el) => { const d = S.sel || todayStr(); const a = +el.dataset.a, b = Math.min(+el.dataset.b, a + 120); eventSheet({ start: d, end: d, startTime: spHM(a), endTime: spHM(b), shared: true, proposal: true }); },
  ttNewEvent: () => { const d = S.ttDate || todayStr(); eventSheet({ start: d, end: d, ttOnly: true }); }, // 타임 테이블 ＋ 로 만든 일정도 캘린더엔 안 올라감
  ttMemoSave: () => { const ta = $('#ttm-text'); if (ta) ta.blur(); toast('저장했어요'); },
  myColor: (el) => setColor(el.dataset.k, el.dataset.c),
  mySet: (el) => { const k = el.dataset.k; me()[k] = k === 'fs' ? +el.dataset.v : el.dataset.v; save(); applyPrefs(); render(false, true); },
  notifOpen: (el) => {
    const n = db.notifs.find((x) => x.id === el.dataset.id); if (!n) return;
    n.read = true; save(); const sc = NOTIF_GO[n.type];
    if (sc) go(sc, sc === 'memo' ? { memoTab: n.type === 'bucket' ? 'bucket' : 'all' } : {}); else render(false, true);
  },
  notifAllRead: () => { db.notifs.forEach((n) => { if (n.to === ME) n.read = true; }); save(); render(false, true); },
  palGo: (el) => {
    closeSheet(); const k = el.dataset.k;
    if (k === 'day') { actions.gotoDay(el); return; }
    if (k === 'memo') { const m = db.memos.find((x) => x.id === el.dataset.id); if (!m) return; S.memoPrivate = m.owner === ME && !m.toPartner; go('memo', { memoId: m.id, memoTab: 'all' }); return; }
    if (k === 'pic') go('gallery', { photoId: el.dataset.id });
  },
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('pop2')) { e.preventDefault(); const f = popFrom; closePop(); if (f) f.focus(); return; }
  if (!WIDE.matches) return;
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('.dk-pal')) deskSearch(); return; }
  if (e.key === 'Escape' && $('.overlay')) { e.preventDefault(); closeSheet(); }
});
LONG.ttMemo = (el) => { S.ttMemo = el.dataset.id; render(false, true); const ta = $('#ttm-text'); if (ta) ta.focus(); };
Object.assign(actions, {
  dkSave: (el) => {
    const m = db.memos.find((x) => x.id === S.memoId); if (!m) return;
    dkCommit(!!(el && el.dataset && el.dataset.send)); render(false, true);
    toast(m.toPartner && el && el.dataset && el.dataset.send ? `${you().name}에게 보냈어요` : '저장했어요');
  },
  dkVis: (el) => {
    const m = db.memos.find((x) => x.id === S.memoId); if (!m || m.owner !== ME) return;
    const v = el.dataset.v === '1'; if (m.toPartner === v) return;
    const r = dkRead(); if (r) { m.text = r.text; m.html = r.html; }
    m.toPartner = v; dkDirty = v; save(); render(false, true); // 함께 보기로 바꾸면 '보내기'를 눌러야 알림이 감
  },
  dkMore: () => { const m = db.memos.find((x) => x.id === S.memoId); if (m) memoMenu(m); },
  dkNew: () => dkNewDoc(),
  ttMemoClose: () => { const ta = $('#ttm-text'); if (ta) ta.blur(); S.ttMemo = null; render(false, true); },
});

document.addEventListener('click', (e) => {
  if (lpFired || swallowClick) { lpFired = false; swallowClick = false; e.preventDefault(); e.stopPropagation(); return; }
  const pop = document.getElementById('pop2');
  if (pop && !e.target.closest('#pop2')) { const back = e.target.closest('[data-act]') === popFrom; closePop(); e.preventDefault(); e.stopPropagation(); if (back) return; return; } // 창 밖을 누르면 닫기만
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (POP[el.dataset.act] && !WIDE.matches && el.closest('.bottombar')) { /* 휴대폰 아래 바만. 노트북은 두 버튼을 나란히 둠 */ e.preventDefault(); e.stopPropagation(); openPop(el); return; }
  const fn = actions[el.dataset.act]; if (!fn) return;
  if (el.dataset.act === 'overlay') { if (e.target === el) closeSheet(); return; } // 시트 안 입력창 클릭은 그대로 둠
  if (el.dataset.act === 'moodAlertOk') { e.preventDefault(); actions.moodAlertOk(); return; }
  e.preventDefault();
  fn(el, e);
}, true);

document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form; const input = f.querySelector('input'); const v = input ? input.value.trim() : '';
  if (kind === 'diaryCmt') {
    const x = dayEntry(S.diaryDate);
    if (x && v) { x.comments = [...(x.comments || []), { id: uid(), by: ME, text: v, at: Date.now() }]; if (x.owner !== ME) notify('memo', `${me().name}님이 교환 메모에 댓글을 달았어요: ${v}`); save(); render(false, false); if (!deskKind()) diaryComments(); }
    return;
  }
  if (kind === 'photoCmt') {
    const g = db.gallery.find((x) => x.id === S.photoId);
    if (g && v) { g.comments = [...(g.comments || []), { id: uid(), by: ME, text: v, at: Date.now() }]; if (g.owner !== ME) notify('photo', `${me().name}님이 ${g.meal ? '밥 사진' : '사진'}에 댓글을 달았어요: ${v}`); save(); render(false, false); if ($('#pc-input')) photoComments(); }
    return;
  }
  if (kind === 'bucketAdd') {
    if (v) { db.buckets.push({ id: uid(), owner: ME, title: v, memo: '', done: false, at: Date.now() }); notify('bucket', `${me().name}님이 버킷을 추가했어요: ${v}`); save(); }
    S.bucketAdd = !!v && !S.blurSave; render(false, true); return;
  }
  if (kind === 'goalAdd') {
    if (v) { db.goals.push({ id: uid(), owner: ME, week: S.weekStart || weekOf(todayStr()), text: v, doneBy: {}, createdAt: Date.now() }); save(); }
    S.quickAdd = !!v && !S.blurSave; render(false, true);
    return;
  }
  if (kind === 'quickAdd') {
    if (v) {
      const t = todayStr();
      const tm = (f.querySelector('[name=time]') || {}).value || ''; // 시간 없으면 맨 위, 있으면 시간 순서
      const t2 = (f.querySelector('[name=time2]') || {}).value || '';
      const et = tm ? (t2 && t2 > tm ? t2 : `${pad(Math.min(23, +tm.slice(0, 2) + 1))}:${tm.slice(3)}`) : '';
      db.events.push({ id: uid(), owner: ME, title: v, type: 'plan', allDay: !tm, start: t, end: t, startTime: tm, endTime: et, shared: false, deadline: !!S.quickDeadline, memo: '', quick: true, createdAt: Date.now() });
      S.quickDeadline = false;
      save();
    }
    S.quickAdd = !!v; render(); const i = $('#quick-input'); if (i) i.focus();
    return;
  }
  if (kind === 'padSend' && (v || S.memoImg)) {
    const r = S.replyTo; S.replyTo = null; const img = S.memoImg; S.memoImg = '';
    addMemo(v, img, todayStr(), true, r, true);
    $('#pad-input') && $('#pad-input').focus();
  }
});

/* ================= 시작 ================= */
if (sessionStorage.getItem('nneow.leftMsg')) { sessionStorage.removeItem('nneow.leftMsg'); setTimeout(() => toast('상대가 연결을 끊었어요. 새 초대 코드로 다시 연결할 수 있어요'), 600); }
// 새로고침: 첫 화면(LIST)이 아니라 보던 화면으로
try {
  const nav = JSON.parse(sessionStorage.getItem('nneow.nav') || 'null');
  if (nav && nav.screen && nav.screen !== 'list' && SCREENS[nav.screen] && !sessionStorage.getItem('nneow.openPair')) {
    Object.assign(S, nav); history.replaceState({ screen: 'list' }, '');
    if (nav.screen !== 'month') history.pushState({ screen: 'month' }, '');
    history.pushState({ screen: nav.screen, sel: nav.sel, memoId: nav.memoId, photoId: nav.photoId }, '');
  }
} catch { /* 무시 */ }
if (sessionStorage.getItem('nneow.openPair')) { sessionStorage.removeItem('nneow.openPair'); S.screen = 'pair'; history.replaceState({ screen: 'list' }, ''); history.pushState({ screen: 'pair' }, ''); }
render();
loadWeather();
showPokes();
receiveShared();
deadlineReminder();
if (window.nneowCloud) {
  window.nneowCloud.start({
    getDb: () => db,
    emptyDb,
    applyRemote: (d) => applyRemote(d, true),
    toast,
    onStatus: () => { if (['pair', 'settings', 'list'].includes(S.screen) && !$('.overlay')) render(false, true); },
    resetLocal: (cid, db0) => {
      try { if (db0) localStorage.setItem('nneow.couple.' + cid, JSON.stringify(db0)); else localStorage.removeItem('nneow.couple.' + cid); } catch { /* 무시 */ }
      sessionStorage.setItem('nneow.openPair', '1');
      const u = new URL(location.href); u.searchParams.delete('as'); location.replace(u.pathname + u.search);
    },
  });
}
// 휴대폰이 저장공간을 정리할 때 앱 데이터(로그인 포함)를 지우지 않도록 요청
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch { /* 무시 */ }
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// 자정이 지나면 LIST 날짜 갱신
let lastDay = todayStr();
setInterval(() => { if (todayStr() !== lastDay) { lastDay = todayStr(); render(); } }, 60e3);
})();
