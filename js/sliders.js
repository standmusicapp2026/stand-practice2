// Every slider in the app answers the finger at once, wherever on its line it is touched, and follows
// it however it moves (iOS only moved one grabbed exactly by its knob, and a drag a little up or down
// scrolled the panel instead). The touch is the slider's alone: nothing under or around it sees it, so
// a panel never closes, scrolls or takes the keyboard while a slider moves. Mouse and keyboard keep
// the browser's own behaviour.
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
const rangeOf = (t) => (t instanceof Element ? t.closest(RANGE) : null);
export function setupSliders(win = window) {
  let drag = null;   // { r, id, start, y }
  // (a panel drawn again while the slider moves: the drag goes on with the new slider in its place)
  const live = (x) => {
    if (drag.r.isConnected) return drag.r;
    const n = rangeOf(document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, x)), drag.y));
    if (n) drag.r = n;
    return drag.r;
  };
  const finish = () => {
    if (!drag) return;
    const r = drag.r, changed = +r.value !== drag.start;
    drag.off?.(); drag = null; win.__sliding = false;
    if (changed && r.isConnected) r.dispatchEvent(new Event('change', { bubbles: true }));
  };
  win.addEventListener('touchstart', (e) => {
    const r = rangeOf(e.target);
    if (!r || r.disabled) return;
    e.preventDefault(); e.stopPropagation();
    if (drag || e.touches.length > 1) return;
    const t = e.changedTouches[0];
    const b = r.getBoundingClientRect();
    drag = { r, id: t.identifier, start: +r.value, y: b.top + b.height / 2 };
    // (a slider taken away while the finger is on it — its panel drawn again — still gets the finger's
    // moves, which go to it and no longer reach the window: it listens itself until the finger lifts)
    const own = (ev) => { if (!r.isConnected || ev.eventPhase === 2) { if (ev.type === 'touchmove') move(ev); else end(ev); } };
    for (const ty of ['touchmove', 'touchend', 'touchcancel']) r.addEventListener(ty, own, { passive: false });
    drag.off = () => { for (const ty of ['touchmove', 'touchend', 'touchcancel']) r.removeEventListener(ty, own); };
    win.__sliding = true;
    // (the keyboard, if a box was being typed in, stays as it is; nothing else takes the focus)
    set(r, valueAt(r, t.clientX));
  }, { capture: true, passive: false });
  const move = (e) => {
    if (!drag) return;
    const t = [...e.changedTouches].find((x) => x.identifier === drag.id);
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    const r = live(t.clientX);
    set(r, valueAt(r, t.clientX));
  };
  win.addEventListener('touchmove', move, { capture: true, passive: false });
  const end = (e) => {
    if (!drag) return;
    if (![...e.changedTouches].some((x) => x.identifier === drag.id)) return;
    e.preventDefault(); e.stopPropagation();
    finish();
  };
  win.addEventListener('touchend', end, { capture: true, passive: false });
  win.addEventListener('touchcancel', end, { capture: true, passive: false });
  // (the pointer and click events a finger on a slider makes are its own too: an "outside tap"
  // closing a panel never sees them)
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click']) {
    win.addEventListener(type, (e) => {
      if (type.startsWith('pointer') && e.pointerType === 'mouse') return;
      if (type.startsWith('mouse') || type === 'click') { if (!drag && !rangeOf(e.target)) return; if (!('ontouchstart' in win)) return; }
      const r = rangeOf(e.target);
      if (!r && !(drag && type.startsWith('pointer'))) return;
      e.stopPropagation();
      if (type === 'pointerdown' || type === 'mousedown') e.preventDefault();
    }, true);
  }
}
