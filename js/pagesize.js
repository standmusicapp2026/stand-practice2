// Page sizes: the paper sizes a page can have (A4, A5, B5, Letter, Legal, a square, a 16:9 or 4:3
// slide, the shapes for sharing, or any size typed in millimetres or inches), upright or turned.
// A page's size is a key: 'a5', 'letter', 'slide'…, 'a5~' for the same paper turned a quarter round,
// 'c180x240' for a size of its own (millimetres). A4 upright is the notebook's own paper and has no key.
// ratio: the page's height for each unit of its width.

const IN = 25.4;
export const SIZES = {
  a4: { label: 'A4', mm: [210, 297] },
  a5: { label: 'A5', mm: [148, 210] },
  b5: { label: 'B5', mm: [176, 250] },
  letter: { label: 'Letter', mm: [8.5 * IN, 11 * IN], inch: 1 },
  legal: { label: 'Legal', mm: [8.5 * IN, 14 * IN], inch: 1 },
  sq: { label: 'Square post', short: 'Square', mm: [210, 210], px: [1080, 1080], tag: '1:1', social: 1 },
  post: { label: 'Portrait post', mm: [210, 262.5], px: [1080, 1350], tag: '4:5', social: 1 },
  story: { label: 'Story', mm: [180, 320], px: [1080, 1920], tag: '9:16', social: 1 },
  slide: { label: 'Slide 16:9', mm: [320, 180], px: [1920, 1080], tag: '16:9' },
  slide43: { label: 'Slide 4:3', mm: [280, 210], px: [1600, 1200], tag: '4:3' },
};
// the sizes offered when choosing paper, in this order
export const PAPER_SIZES = ['a4', 'a5', 'b5', 'letter', 'legal', 'sq', 'slide', 'slide43'];

const CUSTOM = /^c(\d{1,4}(?:\.\d)?)x(\d{1,4}(?:\.\d)?)$/;
const fmt = (v) => String(+v.toFixed(1));
// everything about a size key, or null when the key is not a size
export function sizeInfo(key) {
  if (!key || typeof key !== 'string') return null;
  const turned = key.endsWith('~'), base = turned ? key.slice(0, -1) : key;
  let S = SIZES[base], mm;
  if (S) mm = S.mm;
  else {
    const m = CUSTOM.exec(base); if (!m) return null;
    mm = [+m[1], +m[2]]; if (!(mm[0] >= 20 && mm[1] >= 20 && mm[0] <= 2000 && mm[1] <= 2000)) return null;
    S = { label: 'Custom', custom: 1 };
  }
  const [w, h] = turned ? [mm[1], mm[0]] : mm;
  const inch = !!S.inch;
  const dimTag = inch ? fmt(w / IN) + ' × ' + fmt(h / IN) + ' in' : Math.round(w) + ' × ' + Math.round(h) + ' mm';
  return {
    key, base, turned, label: S.label, short: S.short || S.label, social: !!S.social, custom: !!S.custom,
    mm: [w, h], ratio: h / w, land: w > h * 1.02,
    px: S.px ? (turned ? [S.px[1], S.px[0]] : S.px.slice()) : null,
    tag: S.tag || dimTag, dims: dimTag,
  };
}
// a custom size (mm), as its key
export function customKey(wmm, hmm) {
  const r = (v) => Math.round(Math.min(2000, Math.max(20, v)) * 10) / 10;
  return 'c' + fmt(r(wmm)) + 'x' + fmt(r(hmm));
}
// the same size turned a quarter round (A4 upright turned is 'a4~')
export function turnKey(key) { const k = key || 'a4'; if (k.endsWith('~')) return k.slice(0, -1) === 'a4' ? '' : k.slice(0, -1); return k + '~'; }
// the page's size in the units its things are measured in: the short side 1000
export function sizeDims(key) {
  const S = sizeInfo(key); if (!S) return [1000, 1414];
  return S.ratio >= 1 ? [1000, Math.round(1000 * S.ratio)] : [Math.round(1000 / S.ratio), 1000];
}

// Things made for a page of one shape, put on a page of another: the whole design made smaller or
// larger to fit (nothing stretched, nothing cut off) and centred; what reached across the whole page
// (the background, a photo or band from edge to edge) still does. W0×H0 → W1×H1 (any units).
// measure(item, W, H): a text box measured again at the new page's shape.
export function fitItems(items, D0, D1, measure) {
  const [W0, H0] = D0, [W1, H1] = D1;
  if (Math.abs(W0 / H0 - W1 / H1) < 0.004) return items.slice();
  const k = Math.min(W1 / W0, H1 / H0), ox = (W1 - W0 * k) / 2, oy = (H1 - H0 * k) / 2;
  const X = (x) => +((ox + x * W0 * k) / W1).toFixed(5), Y = (y) => +((oy + y * H0 * k) / H1).toFixed(5);
  const sw = (W0 * k) / W1, sh = (H0 * k) / H1;   // (a width, a height, as fractions of the new page)
  const sz = (v) => +(v * sw).toFixed(5);           // (sizes measured on the page's width: type, lines)
  return items.map((s) => {
    if (!s || s.t === 'bg') return s;
    if (s.t === 'img' || s.t === 'shape') {
      const fullW = s.w >= 0.97 && Math.abs(s.x - 0.5) < 0.03 && !s.rot, fullH = s.h >= 0.97 && Math.abs(s.y - 0.5) < 0.03 && !s.rot;
      const o = { ...s, x: fullW ? s.x : X(s.x), y: fullH ? s.y : Y(s.y), w: fullW ? s.w : +(s.w * sw).toFixed(5), h: fullH ? s.h : +(s.h * sh).toFixed(5) };
      if (s.lw) o.lw = sz(s.lw);
      if (s.olw) o.olw = sz(s.olw);
      // (a photo stretched across: its crop changed so it is never squeezed)
      if (s.t === 'img' && (fullW || fullH) && s.cr) {
        const a0 = (s.w * W0) / (s.h * H0), a1 = (o.w * W1) / (o.h * H1), [x0, y0, x1, y1] = s.cr;
        let cw = x1 - x0, ch = y1 - y0; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        if (a1 > a0) ch = ch * (a0 / a1); else cw = cw * (a1 / a0);
        o.cr = [cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2].map((v) => +v.toFixed(5));
      }
      return o;
    }
    if (s.t === 'tb') {
      const o = { ...s, x: X(s.x), y: Y(s.y), w: sz(s.w), fs: +(s.fs * sw).toFixed(5) };
      if (s.mh) o.mh = +(s.mh * sh).toFixed(5);
      return measure ? measure(o, W1, H1) : o;
    }
    if (s.t === 'tape') return { ...s, x0: X(s.x0), y0: Y(s.y0), x1: X(s.x1), y1: Y(s.y1), w: sz(s.w) };
    if (s.t === 'stamp' || s.t === 'note') return { ...s, x: X(s.x), y: Y(s.y), ...(s.s ? { s: sz(s.s) } : {}) };
    if (s.t === 'mask') return { ...s, x: X(s.x), y: Y(s.y), w: +(s.w * sw).toFixed(5), h: +(s.h * sh).toFixed(5) };
    if (s.t === 'passage') return { ...s, x0: X(s.x0), y0: Y(s.y0), x1: X(s.x1), y1: Y(s.y1) };
    if (Array.isArray(s.p)) return { ...s, s: sz(s.s || 0.002), p: s.p.map((q) => [X(q[0]), Y(q[1]), q[2]]) };
    return s;
  });
}
