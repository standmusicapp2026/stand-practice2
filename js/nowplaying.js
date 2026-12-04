// What Stand is playing, shown by iOS away from Stand (the lock screen, Control Center, the
// headphones' button), like a music app: "Metronome · 96 bpm" or "Drone · A" with Stand's icon,
// and a play/pause that stops what plays and starts it again where it was.
// (iOS already shows Stand's sound there, as WebKit's own "Now Playing" entry, but with nothing in
// it: this gives it a name and a picture, and its buttons (the Media Session of the page).)
import { wantAudio, onRemote, setRemotePaused, playedOutside } from './audio.js';

let ARTV = 0;   // (the picture ready as data: the entry is given it again)
let ART = [180, 192, 512].map((s) => ({ src: new URL(`icons/icon-${s}.png`, location.href).href, sizes: `${s}x${s}`, type: 'image/png' }));
// (the picture handed over whole, as data: iOS fetching it from the app sometimes failed, and showed
// a grey speaker instead of Stand's icon)
if (typeof fetch !== 'undefined' && typeof FileReader !== 'undefined') {
  Promise.all(ART.map((a) => fetch(a.src).then((r) => (r.ok ? r.blob() : null)).then((b) => b && new Promise((res) => { const fr = new FileReader(); fr.onload = () => res({ ...a, src: fr.result }); fr.onerror = () => res(null); fr.readAsDataURL(b); })).catch(() => null)))
    .then((xs) => { const ok = xs.filter(Boolean); if (ok.length) { ART = [...ok, ...ART]; ARTV++; } }).catch(() => {});
}
// (after a pause from the lock screen the sound system is kept awake a while, so the play button
// stays there to start again; then it rests as usual)
const HOLD_MS = 10 * 60 * 1000;

export function initNowPlaying({ describe, pause, resume }) {
  const ms = typeof navigator !== 'undefined' && navigator.mediaSession;
  if (!ms || typeof MediaMetadata === 'undefined') return { update() {} };
  let paused = null, holdT = 0, last = '';
  const hold = (on) => {
    clearTimeout(holdT); holdT = 0;
    wantAudio(on, 'nowplaying');
    if (on) holdT = setTimeout(() => { wantAudio(false, 'nowplaying'); paused = null; setRemotePaused(false); update(); }, HOLD_MS);
  };
  function update() {
    // (started again from outside Stand, seen even if the sound system said nothing)
    if (paused) playedOutside();
    let d = null; try { d = describe(); } catch {}
    // (something plays again, started in Stand: the pause from the lock screen is over)
    if (d && paused) { paused = null; setRemotePaused(false); hold(false); }
    const what = d || (paused && paused.label ? { title: paused.label, paused: true } : null);
    const key = (what ? what.title + '|' + (what.paused ? 0 : 1) : '-') + '|' + ARTV;
    if (key === last) return;
    last = key;
    try {
      // (nothing plays: iOS may still show Stand's entry for a moment, while WebKit's sound is awake —
      // it always has Stand's name and icon then, never an empty "app" and a grey speaker)
      if (!what) { ms.metadata = new MediaMetadata({ title: 'Stand', artist: '', album: '', artwork: ART }); ms.playbackState = 'none'; return; }
      ms.metadata = new MediaMetadata({ title: what.title, artist: 'Stand', album: what.album || '', artwork: ART });
      ms.playbackState = what.paused ? 'paused' : 'playing';
    } catch {}
  }
  const act = (name, fn) => { try { ms.setActionHandler(name, fn); } catch {} };
  // (iOS pausing or starting Stand's sound itself, from the lock screen: the same, but the sound
  // system is left as iOS put it — paused, so the play button shows; started, so it plays)
  const doPause = (keepAwake) => { const p = pause(); if (p) { paused = p; setRemotePaused(true); if (keepAwake) hold(true); } update(); };
  const doPlay = () => { const p = paused; paused = null; setRemotePaused(false); hold(false); if (p) resume(p); update(); };
  onRemote((what) => { if (what === 'pause') { if (!paused) doPause(false); } else if (what === 'play') { if (paused) doPlay(); } });
  act('pause', () => doPause(true));
  act('stop', () => doPause(true));
  act('play', () => doPlay());
  // (no skipping: there is nothing to skip to)
  for (const a of ['previoustrack', 'nexttrack', 'seekbackward', 'seekforward', 'seekto']) act(a, null);
  // back in Stand: the pause from the lock screen is over (the buttons on the screen are used again)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && paused) { paused = null; setRemotePaused(false); hold(false); update(); } });
  setInterval(update, 1000);
  return { update, playing: () => !!paused };
}
