// 안드로이드 위젯(KWGT 등)에 띄울 위젯 그림 그리기
// kind: 'cal' = 큰 달력 (칸마다 일정 이름) · 'wide' = 가로로 긴 위젯 (왼쪽 날짜 + 다음 일정, 오른쪽 이번 달)
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'WantedSansVariable.woff2'), 'Wanted');

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const THEME = {
  light: { bg: '#ffffff', fg: '#111111', mute: '#8a8a90', line: '#ececef', soft: '#f1f1f3', red: '#e0352b', blue: '#3f7be0', pink: '#ff6f9c' },
  dark: { bg: '#1c1c1e', fg: '#f4f4f5', mute: '#8e8e93', line: '#2c2c30', soft: '#2a2a2e', red: '#ff5a50', blue: '#6c9cf0', pink: '#ff6f9c' },
};
const STAR = '#f5b301';
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = parseInt(m ? m[1] : '5b8def', 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, p) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v * p + y[i] * (1 - p))).join(',')})`; };
const parse = (s) => new Date(s + 'T00:00:00Z');
const ymd = (d) => d.toISOString().slice(0, 10);
const addD = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const dow = (s) => parse(s).getUTCDay();
const fmtDay = (s) => { const d = parse(s); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WD[d.getUTCDay()]})`; };
const hm12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`; };

function rr(x, cx, y, w, h, r) { x.beginPath(); x.roundRect(cx, y, w, h, r); }
function fit(x, s, max) { // 칸에 안 들어가면 … 로 줄임
  if (x.measureText(s).width <= max) return s;
  let t = [...s]; while (t.length > 1 && x.measureText(t.join('') + '…').width > max) t.pop();
  return t.join('') + '…';
}
function font(x, w, size) { x.font = `${w >= 600 ? 'bold' : 'normal'} ${size}px Wanted`; }

function frame(w, h, k, T) {
  const c = createCanvas(Math.round(w * k), Math.round(h * k)); const x = c.getContext('2d'); x.scale(k, k);
  rr(x, 0, 0, w, h, 22); x.fillStyle = T.bg; x.fill(); x.save(); x.clip();
  x.textBaseline = 'middle';
  return { c, x };
}

/* ---------- 큰 달력: 칸마다 일정 이름 (여러 날 일정은 이어진 막대) ---------- */
function drawCal(m, T, w, h, k) {
  const { c, x } = frame(w, h, k, T);
  const pad = 16; const t = m.today; const y0 = t.slice(0, 4), mo = Number(t.slice(5, 7));
  const first = `${t.slice(0, 7)}-01`; const start = addD(first, -dow(first));
  const last = addD(addD(`${mo === 12 ? Number(y0) + 1 : y0}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}-01`, 0), -1);
  const weeks = Math.ceil((dow(first) + Number(last.slice(8)) ) / 7);
  font(x, 800, 19); x.fillStyle = T.fg; x.textAlign = 'left'; x.fillText(`${mo}월`, pad + 4, 26);
  const gx = pad - 6, gw = w - (pad - 6) * 2, cw = gw / 7, headY = 52, gy = 64, ch = (h - gy - 10) / weeks;
  font(x, 700, 11); x.textAlign = 'center';
  WD.forEach((d, i) => { x.fillStyle = i === 0 ? T.red : i === 6 ? T.blue : T.mute; x.fillText(d, gx + cw * (i + 0.5), headY); });
  const chipH = 14, chipGap = 2, top = 23; const lanesMax = Math.max(1, Math.floor((ch - top - 2) / (chipH + chipGap)));
  for (let r = 0; r < weeks; r++) {
    const ry = gy + r * ch; const ws = addD(start, r * 7), we = addD(ws, 6);
    x.fillStyle = T.line; x.fillRect(gx, ry, gw, 1);
    for (let i = 0; i < 7; i++) {
      const d = addD(ws, i); const cx = gx + cw * (i + 0.5); const other = d.slice(0, 7) !== t.slice(0, 7);
      font(x, 700, 12); x.textAlign = 'center';
      if (d === t) {
        rr(x, gx + cw * i + 1.5, ry + 2.5, cw - 3, ch - 5, 8); x.strokeStyle = T.pink; x.lineWidth = 1.5; x.stroke();
        rr(x, cx - 12, ry + 5, 24, 15, 7.5); x.fillStyle = T.pink; x.fill(); x.fillStyle = '#ffffff';
      } else x.fillStyle = i === 0 ? T.red : i === 6 ? T.blue : T.fg;
      x.globalAlpha = other ? 0.35 : 1; x.fillText(String(Number(d.slice(8))), cx, ry + 13); x.globalAlpha = 1;
    }
    // 이번 주에 걸친 일정: 별표 → 여러 날 → 하루 종일 → 시간 순, 빈 줄(lane)에 차례로
    const evs = m.events.filter((e) => e.start <= we && e.end >= ws).map((e) => ({ e, a: Math.max(0, (parse(e.start) - parse(ws)) / 864e5), b: Math.min(6, (parse(e.end) - parse(ws)) / 864e5) }))
      .sort((p, q) => (m.star(q.e, ws, we) ? 1 : 0) - (m.star(p.e, ws, we) ? 1 : 0) || (q.b - q.a) - (p.b - p.a) || p.a - q.a || (p.e.startTime ? 1 : 0) - (q.e.startTime ? 1 : 0) || String(p.e.startTime || '').localeCompare(String(q.e.startTime || '')));
    const lanes = []; const more = [0, 0, 0, 0, 0, 0, 0];
    evs.forEach((o) => {
      let L = 0; while (lanes[L] && lanes[L].some(([a, b]) => !(o.b < a || o.a > b))) L++;
      if (L >= lanesMax) { for (let i = o.a; i <= o.b; i++) more[i]++; return; }
      (lanes[L] = lanes[L] || []).push([o.a, o.b]);
      const cy = ry + top + L * (chipH + chipGap); const cx0 = gx + cw * o.a + 2, cwid = cw * (o.b - o.a + 1) - 4;
      rr(x, cx0, cy, cwid, chipH, chipH / 2); x.fillStyle = mix(o.e.color, T.bg, T.bg === '#ffffff' ? 0.22 : 0.34); x.fill();
      font(x, 700, 9.5); // 별표 일정은 별 없이 그날 칸 맨 위에만
      const label = fit(x, o.e.title, cwid - 6);
      const tw = x.measureText(label).width;
      const tx = o.b > o.a ? cx0 + 6 : cx0 + Math.max(3, (cwid - tw) / 2); x.textAlign = 'left';
      x.fillStyle = mix(o.e.color, T.fg, 0.7); x.globalAlpha = o.e.done ? 0.5 : 1;
      x.fillText(label, tx, cy + chipH / 2 + 0.5); x.globalAlpha = 1;
    });
    font(x, 700, 9); x.textAlign = 'right'; x.fillStyle = T.mute; // 넘친 일정 수: 날짜 오른쪽 위
    more.forEach((n, i) => { if (n) x.fillText(`+${n}`, gx + cw * (i + 1) - 3, ry + 13); });
  }
  x.restore(); return c;
}

/* ---------- 가로로 긴 위젯: 왼쪽 요일 · 큰 날짜 · 다음 일정 / 오른쪽 이번 달 ---------- */
function drawWide(m, T, w, h, k) {
  const { c, x } = frame(w, h, k, T);
  const pad = 18; const t = m.today; const lw = w * 0.44;
  font(x, 700, 14); x.fillStyle = T.pink; x.textAlign = 'left'; x.fillText(`${WD[dow(t)]}요일`, pad, pad + 8);
  font(x, 800, 44); x.fillStyle = T.fg; x.fillText(String(Number(t.slice(8))), pad - 1, pad + 42);
  const next = [...m.list.filter((e) => !e.done).map((e) => ({ ...e, sub: e.time ? `${hm12(e.time.split('–')[0])}${e.time.includes('–') ? ' – ' + hm12(e.time.split('–')[1]) : ''}` : '하루 종일' })),
    ...m.upcoming.map((e) => ({ ...e, sub: fmtDay(e.date) }))];
  const rowH = 38; const n = Math.max(0, Math.min(next.length, Math.floor((h - pad - 76) / rowH)));
  if (!next.length) { font(x, 600, 13); x.fillStyle = T.mute; x.fillText('다가오는 일정이 없어요', pad, pad + 86); }
  next.slice(0, n).forEach((e, i) => {
    const y = pad + 76 + i * rowH;
    rr(x, pad, y, 3.5, 30, 2); x.fillStyle = e.color; x.fill();
    font(x, 700, 14); let tx = pad + 10; if (e.star) { x.fillStyle = STAR; x.fillText('★', tx, y + 8); tx += 15; }
    x.fillStyle = T.fg; x.fillText(fit(x, e.title, lw - tx - 8), tx, y + 8);
    font(x, 400, 11.5); x.fillStyle = T.mute; x.fillText(fit(x, e.sub, lw - pad - 14), pad + 10, y + 23);
  });
  // 오른쪽 이번 달
  const rx = lw, rw = w - lw - pad; const first = `${t.slice(0, 7)}-01`; const mo = Number(t.slice(5, 7));
  const days = new Date(Date.UTC(Number(t.slice(0, 4)), mo, 0)).getUTCDate(); const weeks = Math.ceil((dow(first) + days) / 7);
  font(x, 800, 15); x.fillStyle = T.fg; x.textAlign = 'left'; x.fillText(`${mo}월`, rx, pad + 8);
  const cw = rw / 7, hy = pad + 28, gy = pad + 38, chh = (h - gy - 8) / weeks;
  font(x, 600, 10); x.textAlign = 'center';
  WD.forEach((d, i) => { x.fillStyle = i === 0 ? T.red : T.mute; x.fillText(d, rx + cw * (i + 0.5), hy); });
  for (let n2 = 1; n2 <= days; n2++) {
    const p = dow(first) + n2 - 1; const col = p % 7, row = Math.floor(p / 7); const d = `${t.slice(0, 7)}-${String(n2).padStart(2, '0')}`;
    const cx = rx + cw * (col + 0.5), cy = gy + chh * row + chh * 0.38;
    font(x, 700, 10.5);
    if (d === t) { x.beginPath(); x.arc(cx, cy, Math.min(9, chh * 0.42), 0, Math.PI * 2); x.fillStyle = T.pink; x.fill(); x.fillStyle = '#ffffff'; }
    else x.fillStyle = col === 0 ? T.red : T.fg;
    x.fillText(String(n2), cx, cy + 0.5);
    const evs = m.events.filter((e) => e.start <= d && e.end >= d).slice(0, 3);
    evs.forEach((e, j) => { x.beginPath(); x.arc(cx + (j - (evs.length - 1) / 2) * 4.5, cy + (d === t ? Math.min(9, chh * 0.42) + 2.5 : chh * 0.45), 1.5, 0, Math.PI * 2); x.fillStyle = e.color; x.fill(); });
  }
  x.restore(); return c;
}

/* m: { today, list, upcoming, events: [{id,title,start,end,allDay,startTime,color,done}], pinned: Set('id|date') } */
function render(m, { kind = 'cal', theme = 'light', w, h, scale = 3 } = {}) {
  const T = THEME[theme] || THEME.light;
  m.star = (e, a, b) => { for (let d = e.start > a ? e.start : a; d <= (e.end < b ? e.end : b); d = addD(d, 1)) if (m.pinned.has(e.id + '|' + d)) return true; return false; };
  const W = Math.max(150, Math.min(600, Number(w) || (kind === 'wide' ? 360 : 340)));
  const H = Math.max(100, Math.min(600, Number(h) || (kind === 'wide' ? 170 : 360)));
  const c = kind === 'wide' ? drawWide(m, T, W, H, scale) : drawCal(m, T, W, H, scale);
  return c.toBuffer('image/png');
}
module.exports = { render };
