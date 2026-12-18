// Tables and charts on a notebook page. Each is one shape (k 'table' or 'chart') that holds its own
// words and numbers and is drawn from them, sharp at any size (on the screen, in a PDF, printed): it
// moves, turns and grows like any shape. Its number and title (and a table's note) are text boxes of
// their own, grouped with it, marked as captions so the lists of tables and figures find them.

// (a table whose cells are being typed in over the page: not drawn meanwhile)
export const HIDE_BLK = new Set();
export const TABLE_LOOKS = [['apa', 'Academic'], ['lined', 'Lined'], ['band', 'Banded'], ['box', 'Boxed'], ['accent', 'Accent'], ['mini', 'Minimal']];
export const CHART_KINDS = [['bars', 'Columns'], ['hbars', 'Horizontal bars'], ['line', 'Line'], ['pie', 'Pie'], ['donut', 'Ring']];
export const CHART_COLOURS = [['ink', 'Navy'], ['sage', 'Sage'], ['warm', 'Terracotta'], ['grey', 'Black & white']];
const PAL = {
  ink: ['#24365e', '#4d6696', '#8ea2c6', '#c3cee2', '#6d7a91', '#dde4ef'],
  sage: ['#5b7f6a', '#8fae96', '#c3d6c6', '#3e5a4b', '#a9b9ac', '#e2ebe3'],
  warm: ['#b5603f', '#d99a6c', '#efc9a4', '#7d4a3a', '#c9a993', '#f4e2d0'],
  grey: ['#1c1c1c', '#555555', '#8c8c8c', '#b8b8b8', '#d8d8d8', '#efefef'],
};
export const chartColours = (k) => PAL[k] || PAL.ink;
const SERIF = '"Times New Roman", Times, Georgia, serif';
const SANS = '"Inter", -apple-system, "Helvetica Neue", Arial, sans-serif';
export const tableSerif = (look) => look === 'apa' || look === 'lined' || look === 'box';
export const isNum = (s) => /^[\s0-9.,–\-%+]+$/.test(String(s)) && /[0-9]/.test(String(s));
const numCol = (rows, j) => j > 0 && rows.slice(1).some((r) => String(r[j] || '').trim()) && rows.slice(1).every((r) => !String(r[j] || '').trim() || isNum(r[j]));

export function newTable() {
  return { look: 'apa', rows: [['Instrument', 'Under 10', '10–14', '15–18', 'Total'], ['Violin', '12', '9', '5', '26'], ['Cello', '6', '7', '4', '17'], ['Piano', '15', '11', '8', '34']] };
}
export function newChart() {
  return { kind: 'bars', col: 'ink', unit: '', data: [['Mon', '2'], ['Tue', '3'], ['Wed', '1.5'], ['Thu', '4'], ['Fri', '2.5'], ['Sat', '5']] };
}
// a row is this many times the height of its letters
export const ROW = 1.95;
// the widths of the columns (fractions of the table), from what is written in them
let mc = null;
export function tableCols(t, fontPx = 20) {
  if (!mc) mc = document.createElement('canvas').getContext('2d');
  const n = t.rows[0].length, serif = tableSerif(t.look);
  const ws = [];
  for (let j = 0; j < n; j++) {
    let m = 0;
    t.rows.forEach((r, i) => { mc.font = `${i === 0 ? 700 : 400} ${fontPx}px ${serif ? SERIF : SANS}`; m = Math.max(m, mc.measureText(String(r[j] || '')).width); });
    ws.push(Math.max(fontPx * 2.2, m + fontPx * 1.1));
  }
  const s = ws.reduce((a, b) => a + b, 0);
  return ws.map((w) => w / s);
}
// a table drawn in a box w × h (pixels, centred on the origin)
export function drawTable(g, t, w, h) {
  const rows = t.rows, nr = rows.length, nc = rows[0].length, look = t.look || 'apa';
  const rh = h / nr, fs = rh / ROW, serif = tableSerif(look), fam = serif ? SERIF : SANS;
  const fsz = serif ? fs : fs * 0.9;
  const cols = tableCols(t, 20), x0 = -w / 2, y0 = -h / 2, pad = fs * 0.55;
  const xs = [x0]; cols.forEach((c) => xs.push(xs[xs.length - 1] + c * w));
  const line = (y, lw, c) => { g.fillStyle = c; g.fillRect(x0, y - lw / 2, w, lw); };
  const thin = Math.max(0.6, fs * 0.05), thick = Math.max(1, fs * 0.085);
  // backgrounds
  if (look === 'band') for (let i = 2; i < nr; i += 2) { g.fillStyle = '#f2f4f8'; g.fillRect(x0, y0 + i * rh, w, rh); }
  if (look === 'accent') { g.fillStyle = '#24365e'; g.fillRect(x0, y0, w, rh); }
  if (look === 'box') { g.fillStyle = '#f4f5f7'; g.fillRect(x0, y0, w, rh); }
  // words
  g.textBaseline = 'middle';
  rows.forEach((r, i) => {
    for (let j = 0; j < nc; j++) {
      const head = i === 0, right = numCol(rows, j);
      let weight = head ? (look === 'accent' || look === 'band' || look === 'mini' ? 600 : 700) : 400, size = fsz, color = '#161616', txt = String(r[j] || '');
      if (head && look === 'accent') color = '#ffffff';
      if (head && look === 'band') color = '#2a3550';
      if (head && look === 'mini') { color = '#7a7f8c'; size = fsz * 0.82; txt = txt.toUpperCase(); }
      g.font = `${weight} ${size}px ${fam}`; g.fillStyle = color;
      const cx0 = xs[j] + pad, cx1 = xs[j + 1] - pad, cy = y0 + i * rh + rh / 2;
      // (too long for its column: made a little smaller, never over the next one)
      let tw = g.measureText(txt).width; const room = cx1 - cx0;
      if (tw > room && tw > 0) { size *= Math.max(0.6, room / tw); g.font = `${weight} ${size}px ${fam}`; tw = g.measureText(txt).width; }
      g.textAlign = right ? 'right' : 'left';
      g.fillText(txt, right ? cx1 : cx0, cy);
    }
  });
  // rules
  const ink = '#161616';
  if (look === 'apa') { line(y0, thick, ink); line(y0 + rh, thin, ink); line(y0 + h, thick, ink); }
  if (look === 'lined') { line(y0 + rh, thick, ink); for (let i = 2; i <= nr; i++) line(y0 + i * rh, thin, '#d4d7de'); }
  if (look === 'band') line(y0 + rh, thick, '#2a3550');
  if (look === 'accent') for (let i = 2; i <= nr; i++) line(y0 + i * rh, thin, '#e0e3eb');
  if (look === 'mini') for (let i = 1; i < nr; i++) line(y0 + i * rh, thin, i === 1 ? '#161616' : '#e6e8ed');
  if (look === 'box') {
    g.strokeStyle = '#8a909c'; g.lineWidth = thin;
    for (let i = 0; i <= nr; i++) { g.beginPath(); g.moveTo(x0, y0 + i * rh); g.lineTo(x0 + w, y0 + i * rh); g.stroke(); }
    for (const x of xs) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke(); }
  }
}

// a number written in any common way (1.5, 1,5, 12 %)
export const numOf = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.').replace('%', '')); return isFinite(n) ? n : 0; };
const nice = (m) => { if (m <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(m))); for (const k of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (k * p >= m) return k * p; return 10 * p; };
const fmt = (v) => { const r = Math.round(v * 100) / 100; return String(r).replace(/\.0+$/, ''); };
// a chart drawn in a box w × h (pixels, centred on the origin)
export function drawChart(g, c, w, h) {
  const vals = c.data.map((r) => numOf(r[1])), labs = c.data.map((r) => String(r[0] || '')), P = chartColours(c.col);
  const ink = '#2b2f38', soft = '#8a8f9b', grid = '#eceef2', u = c.unit ? ' ' + c.unit : '';
  const fs = Math.max(6, Math.min(w, h * 2.2) / 48), x0 = -w / 2, y0 = -h / 2;
  g.textBaseline = 'alphabetic';
  const font = (k, wgt = 400) => { g.font = `${wgt} ${fs * k}px ${SANS}`; };
  const one = c.col === 'grey' || c.kind === 'line';
  if (c.kind === 'pie' || c.kind === 'donut') {
    const R = Math.min(h / 2 - fs * 0.6, w * 0.26), cx = x0 + R + fs, cy = 0, sum = vals.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    let a0 = -Math.PI / 2;
    vals.forEach((v, i) => {
      const a1 = a0 + (Math.max(0, v) / sum) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a1); g.closePath(); g.fillStyle = P[i % 6]; g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, R * 0.025); g.stroke(); a0 = a1;
    });
    if (c.kind === 'donut') {
      g.beginPath(); g.arc(cx, cy, R * 0.6, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
      g.textAlign = 'center'; font(1.9, 600); g.fillStyle = ink; g.fillText(fmt(sum), cx, cy + fs * 0.35);
      font(0.95); g.fillStyle = soft; if (c.unit) g.fillText(c.unit, cx, cy + fs * 1.75);
    }
    const lx = cx + R + fs * 2.2, rx = Math.min(x0 + w - fs * 0.5, lx + fs * 13), step = Math.min(fs * 2.2, (h - fs) / Math.max(1, labs.length));
    labs.forEach((l, i) => {
      const y = cy - (labs.length * step) / 2 + step * (i + 0.5);
      g.beginPath(); g.arc(lx, y, fs * 0.42, 0, Math.PI * 2); g.fillStyle = P[i % 6]; g.fill();
      font(1.05); g.fillStyle = ink; g.textAlign = 'left'; g.fillText(l, lx + fs * 0.9, y + fs * 0.36);
      g.fillStyle = soft; g.textAlign = 'right'; g.fillText(Math.round((Math.max(0, vals[i]) / sum) * 100) + '%', rx, y + fs * 0.36);
    });
    return;
  }
  const top = nice(Math.max(0, ...vals)), n = Math.max(1, vals.length);
  if (c.kind === 'hbars') {
    font(1); const lw = Math.min(w * 0.3, Math.max(...labs.map((l) => g.measureText(l).width)) + fs);
    const L = x0 + lw + fs * 0.4, R = x0 + w - fs * 3.2, T = y0 + fs * 0.3, B = y0 + h - fs * 0.3, bh = (B - T) / n;
    vals.forEach((v, i) => {
      const bw = Math.max(1, ((R - L) * Math.max(0, v)) / top), y = T + i * bh;
      g.fillStyle = P[one ? 0 : i % 6]; g.beginPath(); g.roundRect(L, y + bh * 0.2, bw, bh * 0.6, Math.min(bh * 0.15, fs * 0.3)); g.fill();
      font(1); g.fillStyle = ink; g.textAlign = 'right'; g.fillText(labs[i], L - fs * 0.5, y + bh / 2 + fs * 0.35);
      font(0.92); g.fillStyle = soft; g.textAlign = 'left'; g.fillText(fmt(v) + u, L + bw + fs * 0.4, y + bh / 2 + fs * 0.33);
    });
    return;
  }
  font(0.9); const lw = g.measureText(fmt(top) + u).width;
  const L = x0 + lw + fs * 0.9, R = x0 + w - fs * 0.3, T = y0 + fs * 1.2, B = y0 + h - fs * 1.9;
  for (let i = 0; i <= 4; i++) {
    const y = B - ((B - T) * i) / 4; g.fillStyle = i ? grid : '#c9ccd3'; g.fillRect(L, y - 0.5, R - L, Math.max(1, fs * 0.06));
    font(0.88); g.fillStyle = soft; g.textAlign = 'right'; g.fillText(fmt((top / 4) * i) + (i === 4 ? u : ''), L - fs * 0.45, y + fs * 0.3);
  }
  if (c.kind === 'bars') {
    const bw = (R - L) / n;
    vals.forEach((v, i) => {
      const hh = ((B - T) * Math.max(0, v)) / top, x = L + i * bw + bw * 0.2, ww = bw * 0.6;
      g.fillStyle = P[one ? 0 : i % 6]; g.beginPath(); g.roundRect(x, B - hh, ww, hh, [Math.min(ww * 0.12, fs * 0.35), Math.min(ww * 0.12, fs * 0.35), 0, 0]); g.fill();
      g.textAlign = 'center'; font(0.98); g.fillStyle = ink; g.fillText(labs[i], x + ww / 2, B + fs * 1.3);
      font(0.88); g.fillStyle = soft; g.fillText(fmt(v), x + ww / 2, B - hh - fs * 0.4);
    });
  } else {
    const dx = (R - L - fs * 2) / Math.max(1, n - 1), pts = vals.map((v, i) => [L + fs + (n === 1 ? (R - L) / 2 - fs : i * dx), B - ((B - T) * Math.max(0, v)) / top]);
    g.beginPath(); g.moveTo(pts[0][0], B); pts.forEach((p) => g.lineTo(p[0], p[1])); g.lineTo(pts[pts.length - 1][0], B); g.closePath();
    g.globalAlpha *= 0.09; g.fillStyle = P[0]; g.fill(); g.globalAlpha /= 0.09;
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = P[0]; g.lineWidth = Math.max(1.5, fs * 0.2); g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
    pts.forEach((p, i) => {
      g.beginPath(); g.arc(p[0], p[1], fs * 0.32, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = Math.max(1.2, fs * 0.16); g.stroke();
      g.textAlign = 'center'; font(0.98); g.fillStyle = ink; g.fillText(labs[i], p[0], B + fs * 1.3);
    });
  }
}

// small pictures for the editor's choices
export function tableIcon(k) {
  const head = { apa: '#fff', lined: '#fff', band: '#fff', box: '#f4f5f7', accent: '#24365e', mini: '#fff' }[k];
  let r = `<svg width="62" height="32" viewBox="0 0 62 32" aria-hidden="true"><rect x="1" y="1" width="60" height="30" fill="#fff"/><rect x="1" y="1" width="60" height="7.5" fill="${head}"/>`;
  for (let i = 0; i < 3; i++) { const y = 8.5 + i * 7.5; if (k === 'band' && i % 2) r += `<rect x="1" y="${y}" width="60" height="7.5" fill="#e8ebf2"/>`; if (k === 'lined' || k === 'accent' || k === 'mini') { const yy = y + (k === 'mini' ? 0 : 7.5); r += `<line x1="1" x2="61" y1="${yy}" y2="${yy}" stroke="#d3d7df" stroke-width=".8"/>`; } }
  if (k === 'box') { for (let i = 0; i <= 4; i++) r += `<line x1="1" x2="61" y1="${1 + i * 7.5}" y2="${1 + i * 7.5}" stroke="#8a909c" stroke-width=".7"/>`; for (const x of [1, 21, 41, 61]) r += `<line x1="${x}" x2="${x}" y1="1" y2="31" stroke="#8a909c" stroke-width=".7"/>`; }
  if (k === 'apa') r += '<line x1="1" x2="61" y1="1" y2="1" stroke="#161616" stroke-width="1.4"/><line x1="1" x2="61" y1="8.5" y2="8.5" stroke="#161616" stroke-width=".8"/><line x1="1" x2="61" y1="31" y2="31" stroke="#161616" stroke-width="1.4"/>';
  if (k === 'lined' || k === 'band') r += `<line x1="1" x2="61" y1="8.5" y2="8.5" stroke="${k === 'band' ? '#2a3550' : '#161616'}" stroke-width="1.3"/>`;
  return r + '</svg>';
}
export function chartIcon(k) {
  const c = document.createElement('canvas'); c.width = 108; c.height = 60; const g = c.getContext('2d');
  g.translate(54, 30); drawChart(g, { kind: k, col: 'ink', unit: '', data: [['', 3], ['', 5], ['', 2], ['', 4]] }, 108, 60);
  return c;
}
