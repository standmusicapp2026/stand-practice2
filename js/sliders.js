// Every slider in the app answers the finger at once, wherever on its line it is touched, and follows
// it however it moves (iOS only moved one grabbed exactly by its knob, and a drag a little up or down
// scrolled the panel instead). Mouse and keyboard keep the browser's own behaviour.
const RANGE = 'input[type=range]';
const THUMB = 26;   // (the knob's width, as drawn in app.css)
function valueAt(r, x) {
  const b = r.getBoundingClientRect();
  const min = +r.min || 0, max = r.max === '' ? 100 : +r.max, step = r.step === 'any' ? 0 : +r.step || 1;
  const w = Math.max(1, b.width - THUMB);
  let f = (x - b.left - THUMB / 2) / w; f = Math.min(1, Math.max(0, f));
  if (getComputedStyle(r).direction === 'rtl') f = 1 - f;
  let v = min + f * (max - min);
  if (step) v = min + Math.round((v - min) / step) * step;
  return Math.min(max, Math.max(min, +v.toFixed(6)));
}
function set(r, v) {
  if (+r.value === v) return;
  r.value = String(v);
  r.dispatchEvent(new Event('input', { bubbles: true }));
}
export function setupSliders(root = document) {
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.button > 0) return;
    const r = e.target instanceof Element && e.target.closest(RANGE);
    if (!r || r.disabled) return;
    e.preventDefault(); e.stopPropagation();
    const id = e.pointerId, start = +r.value;
    try { r.setPointerCapture(id); } catch {}
    set(r, valueAt(r, e.clientX));
    const move = (ev) => { if (ev.pointerId !== id) return; ev.preventDefault(); set(r, valueAt(r, ev.clientX)); };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      r.removeEventListener('pointermove', move); r.removeEventListener('pointerup', up); r.removeEventListener('pointercancel', up);
      try { r.releasePointerCapture(id); } catch {}
      if (+r.value !== start) r.dispatchEvent(new Event('change', { bubbles: true }));
    };
    r.addEventListener('pointermove', move); r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
  }, true);
  // (no scrolling or zooming starts from a slider)
  root.addEventListener('touchstart', (e) => { const r = e.target instanceof Element && e.target.closest(RANGE); if (r && !r.disabled && e.touches.length === 1) e.preventDefault(); }, { capture: true, passive: false });
}
