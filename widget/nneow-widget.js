// nneow 위젯 (아이폰 Scriptable 앱용)
// 1) App Store에서 'Scriptable' 설치 → 이 파일 내용을 새 스크립트에 붙여 넣고 이름을 nneow로 저장
// 2) 홈 화면 길게 누르기 → ＋ → Scriptable → 작은·중간·큰 위젯 추가
// 3) 위젯을 길게 눌러 '위젯 편집' → Script: nneow, When Interacting: Open URL (URL 칸은 비워 두기),
//    Parameter: nneow 설정 › 위젯 링크에서 복사한 링크를 붙여 넣기 (위젯을 누르면 nneow가 열려요)
// 작은 위젯 = 오늘 리스트, 중간 = 날짜 + 오늘 리스트, 큰 = 이번 달 달력 + 오늘 + 다가오는 일정

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const C = {
  bg: Color.dynamic(new Color('#ffffff'), new Color('#141416')),
  fg: Color.dynamic(new Color('#111111'), new Color('#f4f4f5')),
  mute: Color.dynamic(new Color('#8a8a90'), new Color('#8e8e93')),
  faint: Color.dynamic(new Color('#ececef'), new Color('#2a2a2e')),
  red: new Color('#e0352b'),
  pink: new Color('#ff6f9c'),
  star: new Color('#f5b301'),
};

const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'nneow-widget.json');
const linkPath = fm.joinPath(fm.documentsDirectory(), 'nneow-widget-link.txt');

async function getData() {
  let link = (args.widgetParameter || '').trim();
  if (link) fm.writeString(linkPath, link);
  else if (fm.fileExists(linkPath)) link = fm.readString(linkPath).trim();
  if (!link) return { error: 'nolink' };
  try {
    const r = new Request(link); r.timeoutInterval = 10;
    const d = await r.loadJSON();
    if (!d || !d.v) throw new Error('bad');
    fm.writeString(cachePath, JSON.stringify(d));
    return d;
  } catch (e) {
    if (fm.fileExists(cachePath)) { const d = JSON.parse(fm.readString(cachePath)); d.stale = true; return d; }
    return { error: 'fail' };
  }
}

// 위젯 링크 끝의 &app=… 이 nneow 주소 (설정 › 위젯 링크에서 복사하면 자동으로 붙어요)
function appUrl() {
  const link = (args.widgetParameter || '').trim() || (fm.fileExists(linkPath) ? fm.readString(linkPath).trim() : '');
  const m = link.match(/[?&]app=([^&]+)/); if (!m) return '';
  try { const u = decodeURIComponent(m[1]); return /^https:\/\//.test(u) ? u : ''; } catch (e) { return ''; }
}
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (s) => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`; };
const shortTime = (t) => (t ? t.split('–')[0] : '');

function text(st, s, size, opt = {}) {
  const t = st.addText(s);
  t.font = opt.weight === 'bold' ? Font.boldSystemFont(size) : opt.weight === 'semibold' ? Font.semiboldSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = opt.color || C.fg; t.lineLimit = opt.lines || 1;
  if (opt.scale) t.minimumScaleFactor = opt.scale;
  return t;
}

function row(parent, it, size) {
  const r = parent.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.spacing = 6;
  const bar = r.addStack(); bar.size = new Size(4, size + 4); bar.cornerRadius = 2; bar.backgroundColor = new Color(it.color || '#5b8def');
  if (it.star) text(r, '★', size - 2, { color: C.star });
  const t = text(r, it.title, size, { weight: 'semibold', color: it.done ? C.mute : C.fg });
  if (it.done) t.textOpacity = 0.6;
  r.addSpacer();
  if (it.time) text(r, shortTime(it.time), size - 2, { color: C.mute });
  return r;
}

function todayList(parent, d, max, size) {
  const list = d.list || [];
  if (!list.length) { text(parent, '오늘은 일정이 없어요', size, { color: C.mute }); return 0; }
  list.slice(0, max).forEach((it) => { row(parent, it, size); parent.addSpacer(size >= 13 ? 5 : 4); });
  if (list.length > max) text(parent, `외 ${list.length - max}개`, size - 2, { color: C.mute });
  return Math.min(list.length, max);
}

function header(parent, d, size) {
  const h = parent.addStack(); h.layoutHorizontally(); h.centerAlignContent();
  text(h, fmtDay(d.today), size, { weight: 'bold' });
  h.addSpacer();
  const n = (d.list || []).length;
  if (n) text(h, `${d.done || 0}/${n}`, size - 3, { color: C.mute });
}

function small(w, d) {
  header(w, d, 14); w.addSpacer(8);
  todayList(w, d, 4, 12); w.addSpacer();
}

function medium(w, d) {
  const h = w.addStack(); h.layoutHorizontally(); h.spacing = 14;
  const left = h.addStack(); left.layoutVertically(); left.size = new Size(78, 0);
  const t = parse(d.today);
  text(left, WD[t.getDay()] + '요일', 13, { color: t.getDay() === 0 ? C.red : C.mute, weight: 'semibold' });
  text(left, String(t.getDate()), 40, { weight: 'bold', color: t.getDay() === 0 ? C.red : C.fg });
  text(left, `${t.getMonth() + 1}월`, 13, { color: C.mute });
  left.addSpacer();
  const n = (d.list || []).length;
  if (n) text(left, `${d.done || 0}/${n} 완료`, 11, { color: C.mute });
  const right = h.addStack(); right.layoutVertically();
  text(right, '오늘', 12, { color: C.mute, weight: 'semibold' }); right.addSpacer(6);
  todayList(right, d, 4, 13); right.addSpacer();
}

function monthGrid(parent, d) {
  const t = parse(d.today); const y = t.getFullYear(), m = t.getMonth();
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const head = parent.addStack(); head.layoutHorizontally(); head.centerAlignContent();
  text(head, `${m + 1}월`, 16, { weight: 'bold' }); head.addSpacer();
  if (d.stale) text(head, '연결 안 됨', 10, { color: C.mute });
  parent.addSpacer(6);
  const wr = parent.addStack(); wr.layoutHorizontally();
  WD.forEach((w, i) => { const c = wr.addStack(); c.size = new Size(42, 14); c.centerAlignContent(); text(c, w, 10, { color: i === 0 ? C.red : C.mute, weight: 'semibold' }); });
  parent.addSpacer(2);
  const cells = Math.ceil((first + days) / 7) * 7;
  for (let r = 0; r < cells / 7; r++) {
    const rs = parent.addStack(); rs.layoutHorizontally();
    for (let c = 0; c < 7; c++) {
      const n = r * 7 + c - first + 1;
      const cell = rs.addStack(); cell.layoutVertically(); cell.size = new Size(42, 24); cell.centerAlignContent();
      if (n < 1 || n > days) continue;
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
      const top = cell.addStack(); top.layoutHorizontally(); top.addSpacer();
      const num = top.addStack(); num.size = new Size(18, 17); num.cornerRadius = 8.5; num.centerAlignContent();
      const isToday = key === d.today;
      if (isToday) num.backgroundColor = C.pink;
      text(num, String(n), 11, { weight: isToday ? 'bold' : 'medium', color: isToday ? Color.white() : c === 0 ? C.red : C.fg });
      top.addSpacer();
      const evs = (d.month || {})[key] || [];
      const dots = cell.addStack(); dots.layoutHorizontally(); dots.spacing = 2; dots.addSpacer();
      evs.slice(0, 3).forEach((e) => { const dot = dots.addStack(); dot.size = new Size(4, 4); dot.cornerRadius = 2; dot.backgroundColor = new Color(e.color || '#5b8def'); });
      dots.addSpacer();
    }
  }
}

function large(w, d) {
  monthGrid(w, d); w.addSpacer(10);
  const line = w.addStack(); line.size = new Size(0, 1); line.backgroundColor = C.faint; w.addSpacer(8);
  header(w, d, 14); w.addSpacer(6);
  const used = todayList(w, d, 4, 13);
  const up = used <= 2 ? (d.upcoming || []).slice(0, 3 - used) : [];
  if (up.length) {
    w.addSpacer(6); text(w, '다가오는 일정', 11, { color: C.mute, weight: 'semibold' }); w.addSpacer(4);
    up.forEach((it) => { const p = parse(it.date); row(w, { ...it, time: `${p.getMonth() + 1}/${p.getDate()}` }, 12); w.addSpacer(3); });
  }
  w.addSpacer();
}

function message(w, title, sub) {
  w.addSpacer(); text(w, title, 14, { weight: 'bold', lines: 2 }); w.addSpacer(4); text(w, sub, 11, { color: C.mute, lines: 4 }); w.addSpacer();
}

const fam = config.widgetFamily || 'large';
const w = new ListWidget();
w.backgroundColor = C.bg; w.setPadding(14, 14, 14, 14);
w.refreshAfterDate = new Date(Date.now() + 30 * 60e3);
const d = await getData();
const app = appUrl(); if (app) w.url = app; // 위젯을 누르면 nneow 열기
if (d.error === 'nolink') message(w, 'nneow', '위젯을 길게 눌러 편집 → Parameter에 nneow 설정 › 위젯 링크를 붙여 넣어 주세요');
else if (d.error) message(w, 'nneow', '일정을 불러오지 못했어요. 링크가 꺼졌거나 바뀌었는지 확인해 주세요');
else if (fam === 'small') small(w, d);
else if (fam === 'medium') medium(w, d);
else large(w, d);

if (config.runsInWidget) Script.setWidget(w);
else if (fam === 'small') await w.presentSmall();
else if (fam === 'medium') await w.presentMedium();
else await w.presentLarge();
Script.complete();
