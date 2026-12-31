// Sending to someone with Stand nearby (their iPad or iPhone, not linked to this one): scores (with
// your markings, if you like), recordings, and any file or photo. The other device is asked first —
// who is sending, what and how big — and nothing comes unless they accept. It goes straight from one
// device to the other (StandNearbyShare.swift), each file as it is, at its full quality.
//
// What travels: one package (STANDSH1: the scores, their pages and markings, the sound recordings)
// and, beside it, each video and each file chosen, sent as it is (a video kept by the app goes from
// where it is, never copied first). Then a word: "all sent"; the other device adds everything and
// answers "added".
import { db, uid } from './db.js';
import { ask } from './dialog.js';
import { tr } from './i18n.js';
import { makeMux } from './peermux.js';

// (two ways to the others: the device's own, and the same Wi-Fi — peermux.js makes them one)
const MUX = makeMux({ a: 'standNear', b: 'standLanNear', kind: 'share', onEvent: (type, d) => onNear(type, d) });
export const nearOk = () => !!(window.standCaps && (window.standCaps.near || window.standCaps.lan)) && MUX.ok();
const post = (m) => MUX.post(m);
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
const mb = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.max(1, Math.round(n / 1e6)) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
// "2 scores, 1 recording", in the language Stand is in
const whatOf = (s, t, f) => [s && tr(plural(s, 'score', 'scores')), t && tr(plural(t, 'recording', 'recordings')), f && tr(plural(f, 'file', 'files'))].filter(Boolean).join(', ');

let C = null;   // what main.js gives: { scores, coverOf, toast, showPanel, hidePanel, refreshLibrary, refreshTakes, settings, saveSettings, standIncoming, kind }
const N = { peers: [], to: null, tab: 'scores', q: '', marks: true, sel: new Set(), takeSel: new Set(), files: [], takes: null, urls: [], busy: null };
const W = { chunk: new Map(), sent: new Map(), offer: null, ack: null, prog: new Map() };

// ---------- the native side's words ----------
function onNear(type, d) {
  d = d || {};
  if (type === 'peers') {
    N.peers = d.list || [];
    if (N.to && !N.peers.some((p) => p.id === N.to)) N.to = null;
    if (!N.to && N.peers.length === 1) N.to = N.peers[0].id;
    drawPeers(); drawFoot();
  } else if (type === 'offer') { const f = W.offer; W.offer = null; if (f) f(d); }
  else if (type === 'chunk') { const f = W.chunk.get(d.id); if (f) { W.chunk.delete(d.id); f(); } }
  else if (type === 'sent') { const f = W.sent.get(d.id); if (f) { W.sent.delete(d.id); f(d.error || null); } }
  else if (type === 'progress') { if (d.dir === 'out') { W.prog.set(d.id, d.f || 0); drawProgress(); } else inProgress(d); }
  else if (type === 'said') { let m; try { m = JSON.parse(d.data); } catch { return; } if (d.dir === 'out') { if (m.t === 'ack' && W.ack) { const f = W.ack; W.ack = null; f(m); } } else saidIn(m); }
  else if (type === 'gone') { if (d.dir === 'out' && N.busy && !N.busy.done) { N.busy.lost = true; for (const [, f] of W.sent) f('The other device went away.'); W.sent.clear(); if (W.ack) { const f = W.ack; W.ack = null; f({ ok: false, lost: true }); } } else if (d.dir === 'in') inGone(); }
  else if (type === 'invite') onInvite(d);
  else if (type === 'inviteGone') { const b = R.askBox; if (b && b.isConnected) b.remove(); R.askBox = null; }
  else if (type === 'connected') { if (R.on) { R.up = true; C.toast(`Receiving from ${R.from}…`, 600000); } }
  else if (type === 'file') inFile(d);
};

// Seen by others nearby (unless turned off in Settings), under the name chosen
export function nearStart() { if (!nearOk() || !C) return; post({ op: 'start', name: myName(), visible: C.settings().nearVisible !== false }); }
const myName = () => (C.settings().nearName || '').trim() || 'Stand ' + C.kind;

export function initNear(ctx) {
  C = ctx;
  if (!nearOk()) return;
  nearStart();
  const p = $('#panel-nearshare'); if (!p) return;
  $('#nrClose').addEventListener('click', () => { closePanel(); C.hidePanel(); });
  for (const b of p.querySelectorAll('#nrTabs button')) b.addEventListener('click', () => { N.tab = b.dataset.tab; drawTabs(); drawList(); });
  $('#nrSearch').addEventListener('input', (e) => { N.q = e.target.value.trim().toLowerCase(); drawList(); });
  $('#nrMarks').addEventListener('change', (e) => { N.marks = e.target.checked; drawFoot(); });
  $('#nrFilesIn').addEventListener('change', (e) => { addFiles([...e.target.files]); e.target.value = ''; });
  $('#nrPhotosIn').addEventListener('change', (e) => { addFiles([...e.target.files]); e.target.value = ''; });
  $('#nrSend').addEventListener('click', () => send().catch((err) => { console.warn(err); endSend(false, 'That could not be sent.'); }));
  $('#nrCancel').addEventListener('click', () => { if (N.busy) { N.busy.cancel = true; post({ op: 'end' }); endSend(false, 'Stopped.'); } });
  $('#nrName').addEventListener('click', async () => {
    const { askText } = await import('./dialog.js');
    const v = await askText('Your name for others nearby', myName(), { ok: 'Keep', ph: 'Paulo’s iPad' });
    if (v == null) return; const s = C.settings(); s.nearName = v.trim().slice(0, 40); C.saveSettings(); nearStart(); drawMe();
  });
}

// ---------- the Send panel ----------
// scores: ids chosen beforehand (the library's selection); tab: where it opens
export async function openNearShare({ scores = [], tab } = {}) {
  if (!nearOk()) { C.toast('Sending to someone nearby needs the newest Stand app on both devices.', 4000); return; }
  N.sel = new Set(scores); N.takeSel = new Set(); N.files = []; N.q = ''; N.tab = tab || 'scores'; N.takes = null;
  $('#nrSearch').value = ''; $('#nrMarks').checked = N.marks;
  C.showPanel('nearshare');
  post({ op: 'look', on: true });
  drawMe(); drawPeers(); drawTabs(); await drawList(); drawFoot(); drawProgress();
}
export function closePanel() { if (!N.busy) post({ op: 'look', on: false }); for (const u of N.urls) URL.revokeObjectURL(u); N.urls = []; }
function drawMe() { const b = $('#nrName'); if (b) b.textContent = myName(); }
function drawPeers() {
  const box = $('#nrPeers'); if (!box) return; box.textContent = '';
  if (!N.peers.length) {
    const p = el('div', 'nr-looking'); p.append(el('i', 'nr-pulse'), el('span', '', 'Looking for Stand nearby… Ask them to open Stand on their iPad or iPhone.'));
    box.append(p); return;
  }
  for (const pr of N.peers) {
    const b = el('button', 'nr-peer' + (pr.id === N.to ? ' on' : ''));
    b.setAttribute('aria-pressed', String(pr.id === N.to));
    const ic = el('i', 'nr-dev ' + (/phone/i.test(pr.kind || '') ? 'phone' : 'pad')); ic.setAttribute('aria-hidden', 'true');
    b.append(ic, el('span', '', pr.name));
    b.addEventListener('click', () => { N.to = pr.id; drawPeers(); drawFoot(); });
    box.append(b);
  }
}
function drawTabs() {
  for (const b of document.querySelectorAll('#nrTabs button')) b.classList.toggle('on', b.dataset.tab === N.tab);
  $('#nrSearchRow').hidden = N.tab !== 'scores' && N.tab !== 'takes';
  $('#nrMarksRow').hidden = N.tab !== 'scores';
  $('#nrPick').hidden = N.tab !== 'files' && N.tab !== 'photos';
  $('#nrPickFiles').hidden = N.tab !== 'files'; $('#nrPickPhotos').hidden = N.tab !== 'photos';
}
const shareable = (s) => s && s.fileId && s.kind !== 'paper' && s.kind !== 'comp' && !s.preview;
async function drawList() {
  const ul = $('#nrList'); ul.textContent = '';
  const empty = (t) => { const li = el('li', 'nr-empty', t); ul.append(li); };
  if (N.tab === 'scores' && C.phone && C.phoneScores()) {
    const list = C.phoneScores().shareList().filter((s) => !N.q || (s.title + ' ' + s.composer).toLowerCase().includes(N.q)).sort((a, b) => (N.sel.has(b.id) - N.sel.has(a.id)) || (b.added - a.added));
    if (!list.length) return empty(N.q ? 'No score with that name.' : 'No scores yet.');
    for (const s of list) ul.append(row(s.id, s.title, s.composer, s.thumb ? `url(${s.thumb})` : '', N.sel, 'score'));
  } else if (N.tab === 'scores') {
    const list = C.scores().filter(shareable).filter((s) => !N.q || (s.title + ' ' + (s.composer || '')).toLowerCase().includes(N.q))
      .sort((a, b) => (N.sel.has(b.id) - N.sel.has(a.id)) || (b.opened || b.added || 0) - (a.opened || a.added || 0));
    if (!list.length) return empty(N.q ? 'No score with that name.' : 'No scores yet.');
    for (const s of list) ul.append(row(s.id, s.title, s.composer || '', C.coverOf(s.id), N.sel, 'score'));
  } else if (N.tab === 'takes') {
    if (!N.takes) N.takes = (await db.all('takes').catch(() => [])).sort((a, b) => (b.created || 0) - (a.created || 0));
    const list = N.takes.filter((t) => !N.q || (t.name || '').toLowerCase().includes(N.q));
    if (!list.length) return empty(N.q ? 'No recording with that name.' : 'No recordings yet.');
    for (const t of list) {
      let cov = ''; if (t.thumb instanceof Blob) { const u = URL.createObjectURL(t.thumb); N.urls.push(u); cov = `url(${u})`; }
      const when = t.created ? new Date(t.created).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
      const dur = t.dur ? Math.floor(t.dur / 60) + ':' + String(Math.round(t.dur % 60)).padStart(2, '0') : '';
      ul.append(row(t.id, t.name || (t.kind === 'video' ? 'Video' : 'Recording'), [t.kind === 'video' ? 'Video' : 'Sound', dur, when].filter(Boolean).join(' · '), cov, N.takeSel, t.kind === 'video' ? 'video' : 'sound'));
    }
  } else {
    const mine = N.files.filter((f) => (N.tab === 'photos') === f.photo);
    if (!mine.length) return empty(N.tab === 'photos' ? 'Photos and videos from your library, sent as they are.' : 'Any file: a PDF, a picture, a MusicXML score, a video…');
    for (const f of mine) {
      const li = el('li', 'nr-row on');
      const th = el('i', 'nr-cover file'); if (/^image\//.test(f.file.type)) { const u = URL.createObjectURL(f.file); N.urls.push(u); th.style.backgroundImage = `url(${u})`; }
      const tx = el('div', 'nr-txt'); tx.append(el('strong', '', f.file.name || 'File'), el('span', '', mb(f.file.size)));
      const rm = el('button', 'icon-btn small'); rm.append(icon('i-close')); rm.setAttribute('aria-label', 'Leave out');
      rm.addEventListener('click', () => { N.files = N.files.filter((x) => x !== f); drawList(); drawFoot(); });
      li.append(th, tx, rm); ul.append(li);
    }
  }
}
function row(id, title, sub, cover, set, kind) {
  const li = el('li', 'nr-row' + (set.has(id) ? ' on' : ''));
  const b = el('button', 'nr-pickrow'); b.setAttribute('aria-pressed', String(set.has(id)));
  const th = el('i', 'nr-cover ' + kind); if (cover) th.style.backgroundImage = cover;
  const tx = el('div', 'nr-txt'); tx.append(el('strong', '', title)); if (sub) tx.append(el('span', '', sub));
  const ck = el('i', 'nr-check'); ck.setAttribute('aria-hidden', 'true');
  b.append(th, tx, ck);
  b.addEventListener('click', () => { if (set.has(id)) set.delete(id); else set.add(id); li.classList.toggle('on', set.has(id)); b.setAttribute('aria-pressed', String(set.has(id))); drawFoot(); });
  li.append(b); return li;
}
function addFiles(fs) { const photo = N.tab === 'photos'; for (const f of fs) N.files.push({ file: f, photo }); drawList(); drawFoot(); }
function chosenCount() { return N.sel.size + N.takeSel.size + N.files.length; }
function drawFoot() {
  const n = chosenCount(), peer = N.peers.find((p) => p.id === N.to);
  $('#nrCount').textContent = n ? plural(n, 'thing chosen', 'things chosen') : 'Choose what to send';
  const s = $('#nrSend'); s.disabled = !n || !peer || !!N.busy;
  s.querySelector('span').textContent = peer ? 'Send to ' + peer.name : 'Send';
}
function drawProgress() {
  const box = $('#nrProgress'), B = N.busy; if (!box) return;
  box.hidden = !B; $('#nrFoot').hidden = !!B;
  if (!B) return;
  let done = 0; for (const p of B.parts) done += (W.prog.get(p.id) || (p.done ? 1 : 0)) * p.size;
  const f = B.total ? Math.min(1, done / B.total) : 0;
  $('#nrBar').style.setProperty('--f', String(B.done ? 1 : f));
  $('#nrState').textContent = B.text || (B.waiting ? 'Waiting for them to accept…' : `Sending… ${Math.round(f * 100)}%`);
  $('#nrCancel').hidden = !!B.done;
}

// ---------- packing ----------
// The values as JSON with each binary (Blob, ArrayBuffer, Float32Array…) laid after it: the same
// kinds the library keeps.
function packer() {
  const bins = []; let at = 0;
  const add = (blob, t, mime) => { const k = 'b' + bins.length; bins.push({ k, blob, off: at, n: blob.size, t, mime: mime || '' }); at += blob.size; return { $b: k }; };
  const pack = (v) => {
    if (v instanceof Blob) return add(v, 'blob', v.type);
    if (v instanceof ArrayBuffer) return add(new Blob([v]), 'ab');
    if (ArrayBuffer.isView(v)) { const t = v instanceof Float32Array ? 'f32' : v instanceof Int16Array ? 'i16' : 'u8'; return add(new Blob([v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)]), t); }
    if (Array.isArray(v)) return v.map(pack);
    if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = pack(x); return o; }
    return v;
  };
  return { pack, bins };
}
async function buildPackage(x) {
  const P = packer(), items = [], media = [];
  let scores = 0, takes = 0;
  // (on the iPhone: each score's PDF, as it is, with its title)
  if (C.phone && C.phoneScores()) for (const id of N.sel) {
    const x = C.phoneScores().shareList().find((y) => y.id === id); if (!x) continue;
    const pdf = await C.phoneScores().sharePdf(id); if (!pdf) continue;
    const k = 'm' + media.length;
    media.push({ k, blob: pdf, size: pdf.size, ext: 'pdf', name: x.title });
    items.push({ type: 'pdf', part: k, title: x.title, composer: x.composer });
    scores++;
  }
  for (const id of (C.phone && C.phoneScores() ? [] : N.sel)) {
    const sc = C.scores().find((s) => s.id === id); if (!shareable(sc)) continue;
    const files = [];
    const main = await db.get('files', sc.fileId).catch(() => null); if (!main) continue;
    files.push(main);
    // (pages added from other files: kept with the score)
    for (const fid of await db.keys('files').catch(() => [])) { if (fid === sc.fileId || /^(audio|video|studio|ipadcopy|follow|recspool):/.test(String(fid))) continue; const f = await db.get('files', fid).catch(() => null); if (f && f.partOf === sc.id) files.push(f); }
    let ink = [], pics = [];
    if (N.marks) {
      const keys = (await db.keys('ink').catch(() => [])).filter((k) => String(k).startsWith(sc.id + ':'));
      for (const k of keys) { const r = await db.get('ink', k).catch(() => null); if (r && (r.items || r.strokes || []).length) ink.push(r); }
      const ids = new Set(); for (const r of ink) for (const s of r.items || []) if (s && s.t === 'img') { if (s.id) ids.add(s.id); if (s.cut) ids.add(s.cut); }
      for (const pid of ids) { const p = await db.get('kv', 'img:' + pid).catch(() => null); if (p) pics.push(p); }
    }
    const { folder: _f, preview: _p, ...rest } = sc;
    items.push({ type: 'score', score: P.pack({ ...rest, seconds: 0, opened: 0, lastPage: 0 }), files: P.pack(files), ink: P.pack(ink), pics: P.pack(pics) });
    scores++;
  }
  for (const id of N.takeSel) {
    const t = (N.takes || []).find((x) => x.id === id) || await db.get('takes', id).catch(() => null); if (!t) continue;
    const scTitle = t.scoreId ? (C.scores().find((s) => s.id === t.scoreId) || {}).title || '' : '';
    if (t.kind === 'video') {
      const vf = await db.get('files', 'video:' + t.id).catch(() => null); if (!vf) continue;
      const k = 'm' + media.length, name = t.name || 'Video';
      if (vf.path && /^\/__media\//.test(vf.path)) media.push({ k, path: vf.path, size: vf.size || 0, ext: (vf.path.split('.').pop() || 'mov').slice(0, 5), name });
      else if (vf.data instanceof Blob) media.push({ k, blob: vf.data, size: vf.data.size, ext: /mp4/.test(vf.data.type) ? 'mp4' : /webm/.test(vf.data.type) ? 'webm' : 'mov', name });
      else continue;
      items.push({ type: 'video', part: k, name, created: t.created || Date.now(), score: scTitle });
    } else {
      const af = await db.get('files', 'audio:' + t.id).catch(() => null); if (!af) continue;
      items.push({ type: 'take', take: P.pack({ ...t, scoreTitle: scTitle }), audio: P.pack(af) });
    }
    takes++;
  }
  let files = 0;
  for (const f of N.files) {
    const k = 'm' + media.length, ext = ((f.file.name || '').split('.').pop() || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'bin';
    const video = /^video\//.test(f.file.type) || /^(mov|mp4|m4v)$/i.test(ext);
    media.push({ k, blob: f.file, size: f.file.size, ext, name: f.file.name || 'File' });
    items.push({ type: video ? 'video' : 'file', part: k, name: f.file.name || (video ? 'Video' : 'File'), mime: f.file.type || '' });
    files++;
  }
  const head = new TextEncoder().encode(JSON.stringify({ magic: 'stand-share', v: 1, x, from: myName(), made: Date.now(), items, bins: P.bins.map((b) => [b.k, b.off, b.n, b.t, b.mime]) }));
  const pre = new Uint8Array(12); pre.set(new TextEncoder().encode('STANDSH1')); new DataView(pre.buffer).setUint32(8, head.length, true);
  const pkg = new Blob([pre, head, ...P.bins.map((b) => b.blob)], { type: 'application/octet-stream' });
  return { pkg, media, what: whatOf(scores, takes, files), s: scores, t: takes, f: files, bytes: pkg.size + media.reduce((s, m) => s + (m.size || 0), 0), count: scores + takes + files };
}

// ---------- sending ----------
// (how long each step takes, in the diagnostics log: Send tapped → ready → the other said yes → each part
// on its way → all there → added on the other side)
let T0 = 0; const step = (what) => { try { window.webkit.messageHandlers.standDiag.postMessage({ op: 'log', text: 'send nearby: ' + what + ' at ' + ((performance.now() - T0) / 1000).toFixed(1) + ' s' }); } catch {} };
const b64Of = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
async function handOver(id, blob, name) {
  post({ op: 'fileBegin', id, name });
  const PIECE = 2 * 1024 * 1024;
  for (let o = 0; o < blob.size; o += PIECE) {
    if (N.busy && (N.busy.cancel || N.busy.lost)) throw new Error('stopped');
    const ok = new Promise((r) => W.chunk.set(id, r));
    post({ op: 'fileChunk', id, data: await b64Of(blob.slice(o, o + PIECE)) });
    await ok;
  }
}
async function send() {
  const peer = N.peers.find((p) => p.id === N.to); if (!peer || N.busy || !chosenCount()) return;
  const x = uid(); T0 = performance.now();
  N.busy = { parts: [], total: 0, waiting: true, text: 'Getting it ready…' }; W.prog.clear(); drawProgress(); drawFoot();
  const { pkg, media, what, bytes, count, s: cs, t: ct, f: cf } = await buildPackage(x);
  if (!count) { endSend(false, 'Nothing to send.'); return; }
  N.busy.text = ''; step(`ready, ${count} item(s), ${(bytes / 1e6).toFixed(1)} MB`);
  N.busy.parts = [{ id: x + 'p', size: pkg.size }, ...media.map((m) => ({ id: x + m.k, size: m.size || 1 }))];
  N.busy.total = N.busy.parts.reduce((s, p) => s + p.size, 0); drawProgress();
  const res = await new Promise((r) => { W.offer = r; post({ op: 'offer', to: peer.id, ctx: { x, s: cs, t: ct, f: cf, b: bytes, c: count } }); setTimeout(() => { if (W.offer === r) { W.offer = null; r({ ok: false, why: 'noanswer' }); } }, 70000); });
  if (N.busy.cancel) return;
  if (!res.ok) { post({ op: 'end' }); endSend(false, res.why === 'noanswer' ? `${peer.name} did not answer.` : res.why === 'noconnect' ? `Could not reach ${peer.name}. Keep both devices close, with Wi-Fi and Bluetooth on, and try again.` : res.why === 'gone' ? `${peer.name} is no longer nearby.` : `${peer.name} said no.`); return; }
  N.busy.waiting = false; drawProgress(); step('they said yes and are connected');
  // each part handed to the app and sent; the next is handed over while the one before is on its way
  const sent = [];
  const go = (id) => new Promise((r) => W.sent.set(id, r));
  { const id = x + 'p'; const p = go(id); await handOver(id, pkg, JSON.stringify({ x, k: 'pkg', ext: 'standshare' })); post({ op: 'fileEnd', id }); sent.push(p); }
  for (const m of media) {
    if (N.busy.cancel || N.busy.lost) break;
    const id = x + m.k, name = JSON.stringify({ x, k: m.k, ext: m.ext }), p = go(id);
    if (m.path) post({ op: 'sendPath', id, path: m.path, name });
    else { await handOver(id, m.blob, name); post({ op: 'fileEnd', id }); }
    sent.push(p);
  }
  const errs = (await Promise.all(sent)).filter(Boolean); step('all sent' + (errs.length ? ' (' + errs.length + ' failed)' : ''));
  if (N.busy.cancel) return;
  if (errs.length || N.busy.lost) { post({ op: 'end' }); endSend(false, N.busy.lost ? `${peer.name} went away before it all arrived.` : errs[0]); return; }
  N.busy.text = 'Sent. They are adding it…'; for (const p of N.busy.parts) p.done = true; drawProgress();
  const ack = new Promise((r) => { W.ack = r; setTimeout(() => { if (W.ack === r) { W.ack = null; r({ ok: true, late: true }); } }, 180000); });
  post({ op: 'say', data: JSON.stringify({ t: 'end', x, n: N.busy.parts.length }) });
  const a = await ack; step('added on the other side' + (a.late ? ' (no answer)' : ''));
  post({ op: 'end' });
  endSend(a.ok !== false, a.ok === false ? (a.lost ? `${peer.name} went away before adding it.` : 'They could not add it.') : `Sent to ${peer.name}: ${what}.`);
}
function endSend(ok, text) {
  const B = N.busy; if (!B) return;
  B.done = true; B.text = text; drawProgress();
  C.toast(text, ok ? 3000 : 4500);
  setTimeout(() => {
    if (N.busy !== B) return; N.busy = null; W.prog.clear(); drawProgress(); drawFoot();
    if (ok) { N.sel.clear(); N.takeSel.clear(); N.files = []; drawList(); drawFoot(); }
  }, ok ? 1800 : 2600);
}

// ---------- receiving ----------
const R = { on: false, x: '', from: '', files: new Map(), n: 0, total: 0, got: new Map(), askBox: null, done: false };
async function onInvite(d) {
  if (R.on) { post({ op: 'answer', yes: false }); return; }
  const n = String(d.n || 'Someone').slice(0, 40), b = +d.b || 0;
  const what = whatOf(Math.max(0, +d.s || 0), Math.max(0, +d.t || 0), Math.max(0, +d.f || 0)) || tr('something');
  const pending = ask(tr(`${n} wants to send you ${what}`), { ok: 'Accept', cancel: 'Decline', sub: mb(b) + ' · ' + tr(d.k === 'iPhone' ? 'Straight from their iPhone. It is added to your library.' : /^Android/.test(d.k || '') ? (/phone/.test(d.k) ? 'Straight from their phone. It is added to your library.' : 'Straight from their tablet. It is added to your library.') : 'Straight from their iPad. It is added to your library.') });
  R.askBox = [...document.querySelectorAll('.ask-back')].pop() || null;
  const yes = await pending; R.askBox = null;
  if (yes) Object.assign(R, { on: true, up: false, x: String(d.x || ''), from: n, files: new Map(), n: 0, total: b, got: new Map(), done: false });
  post({ op: 'answer', yes: !!yes, bytes: b });
  if (yes) {
    C.toast(`Connecting to ${n}…`, 600000);
    // (never connected after a minute: given up, said plainly)
    const x = R.x; setTimeout(() => { if (R.on && R.x === x && !R.up && !R.done) { R.on = false; post({ op: 'end' }); C.toast(`Could not connect to ${n}. Keep both devices close and try again.`, 5000); cleanup(); } }, 60000);
  }
}
function inProgress(d) {
  if (!R.on) return;
  R.got.set(d.name, (d.done || 0)); let g = 0; for (const v of R.got.values()) g += v;
  for (const [, f] of R.files) g += f.size || 0;
  const f = R.total ? Math.min(0.99, g / R.total) : 0;
  C.toast(`Receiving from ${R.from}… ${Math.round(f * 100)}%`, 600000);
}
function inFile(d) {
  if (!R.on) return;
  let m = {}; try { m = JSON.parse(d.name); } catch {}
  if (d.error || m.x !== R.x) return;   // (the sender hears of a file that failed, and stops)
  R.got.delete(d.name); R.files.set(m.k, { path: d.path, size: d.size || 0 });
  maybeDone();
}
function saidIn(m) { if (!R.on || m.x !== R.x) return; if (m.t === 'end') { R.n = +m.n || 0; maybeDone(); } }
function inGone() { if (R.on && !R.done) { R.on = false; C.toast(R.up ? `${R.from} went away before everything arrived.` : `Could not connect to ${R.from}. Keep both devices close and try again.`, 5000); cleanup(); } }
function cleanup() { for (const [, f] of R.files) try { window.webkit.messageHandlers.standDone.postMessage({ path: f.path }); } catch {} R.files = new Map(); }
async function maybeDone() {
  if (!R.on || R.done || !R.n || R.files.size < R.n) return;
  R.done = true;
  let r = { scores: 0, takes: 0, videos: 0, files: 0, had: 0 }, ok = true;
  try { r = await importAll(); } catch (e) { console.warn(e); ok = false; }
  post({ op: 'say', to: 'from', data: JSON.stringify({ t: 'ack', x: R.x, ok }) });
  setTimeout(() => post({ op: 'end' }), 800);
  R.on = false;
  const w = whatOf(r.scores, r.takes + r.videos, r.files);
  C.toast(ok ? (w ? `Added from ${R.from}: ${w}.` : r.had ? 'You already had that.' : 'Received.') : 'That could not be added.', 4000);
  try { await C.refreshLibrary(); } catch {}
  try { await C.refreshTakes(); } catch {}
}
async function importAll() {
  const out = { scores: 0, takes: 0, videos: 0, files: 0, had: 0 };
  const pf = R.files.get('pkg'); if (!pf) throw new Error('no package');
  const blob = await (await fetch(pf.path)).blob();
  try { window.webkit.messageHandlers.standDone.postMessage({ path: pf.path }); } catch {}
  const pre = await blob.slice(0, 12).arrayBuffer();
  if (new TextDecoder().decode(new Uint8Array(pre, 0, 8)) !== 'STANDSH1') throw new Error('not a package');
  const hl = new DataView(pre).getUint32(8, true);
  const head = JSON.parse(await blob.slice(12, 12 + hl).text());
  if (!head || head.magic !== 'stand-share' || head.x !== R.x) throw new Error('not this sending');
  const base = 12 + hl, bins = new Map(head.bins.map(([k, off, n, t, mime]) => [k, { off, n, t, mime }]));
  const unpack = async (v) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && '$b' in v) {
      const b = bins.get(v.$b); if (!b) return undefined;
      const part = blob.slice(base + b.off, base + b.off + b.n, b.mime || '');
      if (b.t === 'blob') return new Blob([part], { type: b.mime || '' });
      const ab = await part.arrayBuffer();
      return b.t === 'f32' ? new Float32Array(ab) : b.t === 'i16' ? new Int16Array(ab) : b.t === 'u8' ? new Uint8Array(ab) : ab;
    }
    if (Array.isArray(v)) { const r = []; for (const x of v) r.push(await unpack(x)); return r; }
    if (v && typeof v === 'object') { const r = {}; for (const [k, x] of Object.entries(v)) r[k] = await unpack(x); return r; }
    return v;
  };
  const raw = [];
  for (const it of head.items || []) {
    if (it.type === 'score' && C.phone) {
      // (the iPhone keeps scores as PDFs, to read: the pages come in, the markings stay on the iPad)
      const sc = await unpack(it.score), files = await unpack(it.files) || [];
      const main = sc && files.find((f) => f && f.id === sc.fileId); if (!main) continue;
      if (main.kind === 'pdf' && main.data) { await C.addScorePdf(main.data instanceof Blob ? await main.data.arrayBuffer() : main.data, sc.title, sc.composer); out.scores++; }
      else if (main.kind === 'images' && Array.isArray(main.data)) { await C.addScorePdf(await C.imagesToPdf(main.data), sc.title, sc.composer); out.scores++; }
      continue;
    }
    if (it.type === 'pdf') {
      const f = R.files.get(it.part); if (!f) continue;
      const blob = await (await fetch(f.path)).blob();
      try { window.webkit.messageHandlers.standDone.postMessage({ path: f.path }); } catch {}
      await C.addScorePdf(await blob.arrayBuffer(), String(it.title || 'Score').slice(0, 200), String(it.composer || '').slice(0, 200));
      out.scores++;
      continue;
    }
    if (it.type === 'score') {
      const sc = await unpack(it.score); if (!sc || !sc.id || !sc.fileId) continue;
      const had = await db.get('scores', sc.id).catch(() => null);
      // (a score you already have from them: its markings are put together with yours; nothing else changes)
      if (!had) {
        for (const f of await unpack(it.files) || []) if (f && f.id && !(await db.get('files', f.id).catch(() => null))) await db.put('files', f);
        await db.put('scores', { ...sc, added: Date.now(), receivedFrom: R.from });
        out.scores++;
      } else out.had++;
      for (const p of await unpack(it.pics) || []) if (p && p.k && !(await db.get('kv', p.k).catch(() => null))) await db.put('kv', p);
      for (const rec of await unpack(it.ink) || []) {
        if (!rec || !rec.key || !String(rec.key).startsWith(sc.id + ':')) continue;
        const cur = await db.get('ink', rec.key).catch(() => null);
        if (!cur || !(cur.items || []).length) await db.put('ink', rec);
        else { const seen = new Set(cur.items.map((x) => JSON.stringify(x))); await db.put('ink', { ...cur, items: [...cur.items, ...(rec.items || []).filter((x) => !seen.has(JSON.stringify(x)))] }); }
      }
    } else if (it.type === 'take') {
      const t = await unpack(it.take), a = await unpack(it.audio); if (!t || !t.id || !a) continue;
      if (await db.get('takes', t.id).catch(() => null)) { out.had++; continue; }
      const { scoreTitle, ...take } = t;
      if (take.scoreId && !(await db.get('scores', take.scoreId).catch(() => null))) take.scoreId = null;
      await db.put('files', { ...a, id: 'audio:' + take.id }); await db.put('takes', { ...take, source: 'From ' + R.from });
      out.takes++;
    } else if (it.type === 'video') {
      const f = R.files.get(it.part); if (!f) continue;
      try { window.webkit.messageHandlers.standVideoIn.postMessage({ cmd: 'bring', path: f.path, name: String(it.name || 'Video').replace(/\.[^.]+$/, '') }); out.videos++; } catch {}
    } else if (it.type === 'file') {
      const f = R.files.get(it.part); if (!f) continue;
      raw.push({ path: f.path, name: String(it.name || 'File').split('/').pop() });
      out.files++;
    }
  }
  // files and photos: as if opened in Stand from Files (a PDF becomes a score, pictures a score of photos…)
  // (on the iPhone, pictures come in as they are, never through the scanner's review)
  if (raw.length && C.phone && C.phoneAdd) {
    const blobs = []; for (const r of raw) { blobs.push(await (await fetch(r.path)).blob()); try { window.webkit.messageHandlers.standDone.postMessage({ path: r.path }); } catch {} }
    await C.phoneAdd(blobs, raw.map((r) => r.name)); return out;
  }
  if (raw.length && C.standIncoming) await C.standIncoming({ paths: raw.map((r) => r.path), names: raw.map((r) => r.name), name: raw.length === 1 ? raw[0].name : undefined });
  return out;
}

export const __near = { N, R, buildPackage: (x) => buildPackage(x || 'test'), importPackage: async (blob, x) => { R.x = x; R.from = 'Test'; R.files = new Map([['pkg', { path: URL.createObjectURL(blob), size: blob.size }]]); return importAll(); } };
