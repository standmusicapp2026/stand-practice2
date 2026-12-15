// Playing together (iPad): iPads near each other on the same score — or each on their own part — see
// each other's markings as they are written, and the pages turn together. A lesson: the teacher writes
// a bowing on the pupil's score. A quartet: a tap on someone's ball shows their part.
//
// Safe by design: this module is loaded only in the iPad app that has the connection
// (StandTogether.swift), and nothing in it runs until someone starts or accepts playing together.
// It never changes how markings are drawn or kept: it only listens to a page's markings being saved
// (InkLayer.save) and, for what comes from the others, adds to them the same way Stand itself does.
// Every step is wrapped: a failure here ends playing together, never Stand.
//
// The words between the iPads (JSON): the host (who started) passes each one on to the rest.
//   hello  { name, sc, title, page, allow }             a guest, on joining
//   roster { sid, you, follow, members: [...] }          the host, to each one
//   where  { sc, title, page }                           someone moved to another score or page
//   ink    { key, add: [...] } | { key, items, n, of }  markings: new ones, or a page's whole list
//   need   { sc }  / have { sc }                         a score asked for / it is here
//   allow  { allow }                                     others may (not) write on my scores
//   follow { on }                                        pages turn together, or not
//   share  { sc, title }                                 everyone to this score
//   bye {} / end {}                                      someone left / the host ended it
import { db, uid } from './db.js';
import { ask } from './dialog.js';
import { tr } from './i18n.js';
import { InkLayer, itemBounds, liveInk } from './ink.js';

const H = () => (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.standTogether) || null;
export const togetherOk = () => !!(window.standCaps && window.standCaps.together && H());
const post = (m) => { try { H().postMessage(m); } catch {} };
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLORS = ['#D9342B', '#2B6BD9', '#2F9E44', '#9C36B5', '#E67700', '#0C8599', '#C2255C', '#5C7CFA'];
const RELAY = new Set(['where', 'ink', 'allow', 'bye', 'share']);
const MAXMSG = 50000;
const ini = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();

let C = null;   // from main.js: { S, saveSettings, toast, scores, now, goTo, openScore, refreshLibrary, showPanel, hidePanel, openSettings }
const T = {
  on: false, host: false, sid: '', you: 'H', hostId: '', follow: true,
  members: new Map(),      // id -> { id, name, color, sc, title, page, allow, away }
  peers: [],               // iPads near you (while looking)
  asked: new Map(),        // id -> 'waiting' | 'no'
  mine: '',                // my own part (the score I play from)
  look: '',                // whose score is on my screen ('' = mine)
  sent: new Map(),         // page key -> the items list last shared
  layers: new Map(),       // page key -> the layer showing it
  applying: false,
  got: new Map(),          // a page's list arriving in pieces
  waiting: new Map(),      // score id -> [resolve]
  lastSc: '', lastPage: -1, poll: 0,
};

// ---------- the native side's words ----------
window.standTogether = (type, d) => { try { onNative(type, d || {}); } catch (e) { console.warn('together', e); } };
function onNative(type, d) {
  if (type === 'peers') { T.peers = d.list || []; drawNear(); if (T.on && T.host) reinvite(); }
  else if (type === 'invite') onInvite(d);
  else if (type === 'inviteGone') { const b = T.askBox; if (b && b.isConnected) b.remove(); T.askBox = null; }
  else if (type === 'invited') { if (!d.ok) { T.asked.delete(d.to); drawNear(); } }
  else if (type === 'joined') onJoined(d);
  else if (type === 'left') onLeft(d);
  else if (type === 'said') { let m; try { m = JSON.parse(d.data); } catch { return; } onSaid(d.from, m); }
  else if (type === 'file') onFile(d);
  else if (type === 'chunk') { const f = W.chunk.get(d.id); if (f) { W.chunk.delete(d.id); f(); } }
  else if (type === 'sent') { const f = W.sent.get(d.id); if (f) { W.sent.delete(d.id); f(d.error || null); } }
}
const W = { chunk: new Map(), sent: new Map() };

// ---------- starting ----------
export function initTogether(ctx) {
  C = ctx;
  if (!togetherOk()) return;
  start();
  hookInk();
  buildRow(); buildPanel(); buildPill();
}
const myName = () => (C.S().nearName || '').trim() || 'Stand iPad';
export function start() { if (togetherOk() && C) post({ op: 'start', name: myName(), visible: C.S().nearVisible !== false }); }

// ---------- markings: what is written here goes to the others ----------
function hookInk() {
  const P = InkLayer.prototype;
  if (P.__together) return; P.__together = true;
  const save = P.save, load = P.load;
  P.load = async function () { const r = await load.apply(this, arguments); try { keepLayer(this); if (T.on && !T.sent.has(this.key)) T.sent.set(this.key, this.items); } catch {} return r; };
  P.save = function () {
    const r = save.apply(this, arguments);
    try { keepLayer(this); if (T.on && !T.applying) inkChanged(this); } catch (e) { console.warn('together ink', e); }
    return r;
  };
}
const scOfKey = (key) => String(key).split(':')[0];
// (the pages' layers, held weakly: a closed score's pages go as before)
const keepLayer = (L) => { const w = T.layers.get(L.key); if (!w || w.deref() !== L) T.layers.set(L.key, typeof WeakRef === 'function' ? new WeakRef(L) : { deref: () => L }); };
const layerOf = (key) => { const w = T.layers.get(key); const L = w && w.deref(); if (!L) T.layers.delete(key); return L || null; };
const sentNow = () => { T.sent.clear(); for (const k of [...T.layers.keys()]) { const L = layerOf(k); if (L && L.items) T.sent.set(k, L.items); } };
function inkChanged(L) {
  const key = L.key, items = L.items, prev = T.sent.get(key);
  // (someone's part that is not open for writing: what was written goes back, and they are told)
  const owner = ownerOf(scOfKey(key));
  if (owner && owner.id !== T.you && owner.allow === false && prev) {
    T.applying = true; try { L.items = prev; L.redraw(); L.save(); } finally { T.applying = false; }
    C.toast(tr(`${owner.name} keeps this part for their own markings.`), 3000); return;
  }
  T.sent.set(key, items);
  if (prev && items.length >= prev.length && prev.every((x, i) => items[i] === x)) {
    const add = items.slice(prev.length); if (add.length) sendInk(key, { add: add.map(stripTag) });
  } else sendInk(key, { full: true, items: items.map(stripTag) });
}
const stripTag = (x) => x;
function sendInk(key, m) {
  if (m.add) { const s = JSON.stringify({ t: 'ink', key, add: m.add }); if (s.length < MAXMSG) { say({ t: 'ink', key, add: m.add }); return; } m = { items: T.sent.get(key) || [] }; }
  // a page's whole list, in pieces small enough for one word
  const all = m.items || [], parts = []; let cur = [], size = 0;
  for (const it of all) { const n = JSON.stringify(it).length; if (cur.length && size + n > MAXMSG - 400) { parts.push(cur); cur = []; size = 0; } cur.push(it); size += n; }
  parts.push(cur);
  const id = uid();
  parts.forEach((p, i) => say({ t: 'ink', key, items: p, id, n: i, of: parts.length }));
}
// markings from someone: added to the page, here and (if it is open) on screen
async function applyInk(from, m) {
  const key = String(m.key || ''); if (!/^[^:]+:\d+$/.test(key)) return;
  if (T.allow === false && scOfKey(key) === T.mine && ownerOf(T.mine) && ownerOf(T.mine).id === T.you) return;
  let list;
  if (m.add) list = null;
  else {
    const g = T.got.get(m.id) || { parts: [] }; g.parts[m.n] = m.items || []; T.got.set(m.id, g);
    if (g.parts.filter(Boolean).length < m.of) return;
    T.got.delete(m.id); list = [].concat(...g.parts);
  }
  const who = T.members.get(from), tag = (it) => (it && typeof it === 'object' ? { ...it, tw: T.sid, by: who ? who.name : '' } : it);
  const L = layerOf(key), live = L && L.ready && L.canvas && L.canvas.isConnected ? L : null;
  // (markings still waiting to be written count as the page's: they are what is newest)
  const waiting = live ? null : liveInk(key);
  const cur = live ? live.items : waiting || await readItems(key);
  let next;
  if (list) {
    // (the whole list: what was already here keeps its own marks; what is new is theirs)
    const seen = new Map(cur.map((x) => [JSON.stringify(plain(x)), x]));
    next = list.map((x) => seen.get(JSON.stringify(plain(x))) || tag(x));
  } else next = [...cur, ...(m.add || []).map(tag)];
  T.applying = true;
  try {
    if (live) { live.items = next; live.redraw(); live.save(); T.sent.set(key, live.items); if (m.add && m.add.length) penTag(live, m.add[m.add.length - 1], who); }
    else if (waiting) { waiting.splice(0, waiting.length, ...next); T.sent.set(key, waiting); }
    else { await db.put('ink', { key, items: next }); T.sent.set(key, next); }
  } finally { T.applying = false; }
}
const plain = (x) => { if (!x || typeof x !== 'object') return x; const { tw, by, ...r } = x; return r; };
async function readItems(key) { try { const r = await db.get('ink', key); return r ? (r.items || r.strokes || []) : []; } catch { return []; } }
// the name of who is writing, beside what they wrote, for a moment
function penTag(L, item, who) {
  if (!who || !L.canvas) return;
  const b = itemBounds(item); if (!b) return;
  const r = L.canvas.getBoundingClientRect(), v = L.view;
  const fx = v ? (b.x1 - v.x) / v.w : b.x1, fy = v ? (b.y0 - v.y) / v.h : b.y0;
  if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
  let t = document.querySelector(`.tg-pen[data-by="${who.id}"]`);
  if (!t) { t = el('div', 'tg-pen', who.name); t.dataset.by = who.id; document.body.append(t); }
  t.style.background = who.color; t.style.left = r.left + fx * r.width + 'px'; t.style.top = r.top + fy * r.height + 'px'; t.style.opacity = '1';
  clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = '0'; }, 1300);
}

// ---------- the words ----------
function say(m, to) { m.from = m.from || T.you; const s = JSON.stringify(m); if (s.length > 60000) return; post(to ? { op: 'send', data: s, to } : { op: 'send', data: s }); }
function relay(fromId, m) {
  // (the host passes a guest's word on to everyone else)
  for (const [id, mb] of T.members) if (id !== 'H' && id !== fromId && !mb.away) say({ ...m, from: fromId }, id);
}
function onSaid(native, m) {
  if (!T.on || !m || typeof m !== 'object') return;
  // a word from a guest reaches the host; from the host, a guest (who hears the others through it)
  const from = T.host ? native : (m.from || 'H');
  if (T.host && native && RELAY.has(m.t)) relay(native, m);
  const mb = T.members.get(from);
  switch (m.t) {
    case 'hello':
      if (!T.host) return;
      { const old = T.members.get(native); const used = new Set([...T.members.values()].filter((x) => x !== old).map((x) => x.color));
        const color = old ? old.color : COLORS.find((c) => !used.has(c)) || COLORS[T.members.size % COLORS.length];
        T.members.set(native, { id: native, name: String(m.name || 'Stand').slice(0, 40), color, sc: m.sc || '', mine: m.sc || '', title: String(m.title || '').slice(0, 200), page: +m.page || 0, allow: m.allow !== false, away: false }); }
      sendRoster(); drawAll();
      if (!T.welcomed) T.welcomed = new Set();
      if (!T.welcomed.has(native)) { T.welcomed.add(native); C.toast(tr(`${T.members.get(native).name} joined`), 2200); }
      break;
    case 'roster':
      if (T.host) return;
      T.sid = m.sid || T.sid; T.you = m.you || T.you; T.follow = m.follow !== false;
      { const was = new Set(T.members.keys()); T.members.clear();
        for (const x of m.members || []) T.members.set(x.id, { ...x, away: !!x.away });
        if (!T.joinedOnce) { T.joinedOnce = true; firstOpen(); } }
      drawAll();
      break;
    case 'where':
      if (mb) { mb.sc = m.sc || ''; mb.title = String(m.title || '').slice(0, 200); mb.page = +m.page || 0; mb.mine = String(m.mine || m.sc || ''); }
      if (T.host) sendRoster();
      followTurn(mb, m);
      drawAll();
      break;
    case 'ink': if (mb || from === 'H') applyInk(from, m).catch((e) => console.warn('together ink in', e)); break;
    case 'allow': if (mb) { mb.allow = m.allow !== false; drawAll(); } if (T.host) sendRoster(); break;
    case 'follow': T.follow = m.on !== false; drawAll(); break;
    case 'need': if (m.sc && haveScore(m.sc)) sendScore(m.sc, T.host ? native : undefined).catch(() => {}); else if (T.host) sendScore(m.sc, native).catch(() => {}); break;
    case 'share': if (m.sc) openShared(m.sc, m.title, mb); break;
    case 'bye':
      if (T.host) { T.members.delete(native); sendRoster(); post({ op: 'drop', id: native }); }
      else if (mb) T.members.delete(from);
      if (mb) C.toast(tr(`${mb.name} left`), 2200);
      drawAll(); break;
    case 'end': if (!T.host) { C.toast(tr('Playing together ended'), 2600); finish(false); } break;
  }
}
function sendRoster() {
  if (!T.host) return;
  const me = { id: 'H', name: myName(), color: COLORS[0], sc: T.lastSc, mine: T.mine, title: titleOf(T.lastSc), page: Math.max(0, T.lastPage), allow: T.allow !== false, away: false };
  T.members.set('H', { ...me, color: (T.members.get('H') || me).color });
  const members = [...T.members.values()].map((x) => ({ id: x.id, name: x.name, color: x.color, sc: x.sc, mine: x.mine || x.sc, title: x.title, page: x.page, allow: x.allow, away: x.away }));
  for (const [id, mb] of T.members) if (id !== 'H' && !mb.away) say({ t: 'roster', sid: T.sid, you: id, follow: T.follow, members }, id);
}

// ---------- inviting, accepting ----------
export function openPanel() {
  if (!togetherOk()) return;
  C.showPanel('together'); post({ op: 'look', on: true }); drawPanel();
}
function invite(p) {
  if (!C.now().sc) { C.toast(tr('Open a score first.'), 2500); return; }
  if (!T.on) beginHost();
  T.asked.set(p.id, 'waiting'); drawNear();
  const n = C.now();
  post({ op: 'invite', to: p.id, ctx: { sid: T.sid, title: n.title || '', sc: n.sc } });
  setTimeout(() => { if (T.asked.get(p.id) === 'waiting') { T.asked.delete(p.id); drawNear(); } }, 45000);
}
function beginHost() {
  const n = C.now();
  Object.assign(T, { on: true, host: true, sid: uid(), you: 'H', hostId: '', follow: true, look: '', mine: n.sc, lastSc: n.sc, lastPage: n.page, joinedOnce: true });
  T.allow = C.S().togetherAllow !== false;
  T.members.clear(); T.members.set('H', { id: 'H', name: myName(), color: COLORS[0], sc: n.sc, title: n.title, page: n.page, allow: T.allow, away: false });
  sentNow();
  watch(true); drawAll();
}
// (a guest gone for a moment — Stand put away, the iPad locked — is asked back when it is seen again)
function reinvite() {
  for (const [id, mb] of T.members) if (id !== 'H' && mb.away && T.peers.some((p) => p.id === id) && !T.asked.has(id)) {
    T.asked.set(id, 'waiting'); post({ op: 'invite', to: id, ctx: { sid: T.sid, title: titleOf(T.lastSc), sc: T.lastSc, back: 1 } });
    setTimeout(() => T.asked.delete(id), 45000);
  }
}
async function onInvite(d) {
  // (the host coming back for us after a break: yes at once)
  if (T.on && !T.host && d.sid && d.sid === T.sid) { post({ op: 'answer', yes: true }); return; }
  if (T.on) { post({ op: 'answer', yes: false }); return; }
  const n = String(d.n || 'Someone').slice(0, 40);
  const pending = ask(tr(`${n} wants to play together`), { ok: 'Accept', cancel: 'Not now', sub: (d.title ? d.title + ' · ' : '') + tr(`from ${n}’s iPad, near you`) });
  T.askBox = [...document.querySelectorAll('.ask-back')].pop() || null;
  const yes = await pending; T.askBox = null;
  if (yes) {
    const now = C.now();
    Object.assign(T, { on: true, host: false, sid: String(d.sid || ''), you: '', hostId: d.from || '', follow: true, look: '', mine: '', hostSc: String(d.sc || ''), lastSc: now.sc, lastPage: now.page, joinedOnce: false });
    T.allow = C.S().togetherAllow !== false;
    T.members.clear(); sentNow();
    C.toast(tr(`Joining ${n}…`), 20000);
    // (never connected in a while: given up, said plainly)
    const sid = T.sid; setTimeout(() => { if (T.on && T.sid === sid && !T.joinedOnce) { C.toast(tr(`Could not connect to ${n}. Keep both iPads close and try again.`), 5000); finish(false); } }, 45000);
  }
  post({ op: 'answer', yes: !!yes });
}
function onJoined(d) {
  if (!T.on) return;
  if (T.host) {
    T.asked.delete(d.id); drawNear();
    const mb = T.members.get(d.id); if (mb) { mb.away = false; sendRoster(); drawAll(); }
    // (a new one says hello first; one coming back is sent the list again)
  } else {
    T.hostId = d.id; T.hostAway = 0; watch(true);
    const n = C.now();
    say({ t: 'hello', name: myName(), sc: n.sc, title: n.title, page: n.page, allow: T.allow !== false });
  }
}
function onLeft(d) {
  if (!T.on) return;
  if (T.host) { const mb = T.members.get(d.id); if (mb) { mb.away = true; sendRoster(); drawAll(); } }
  else if (d.id === T.hostId) {
    // (the host went for a moment: it comes back for us; after a while it is over)
    T.hostAway = Date.now(); drawAll();
    const sid = T.sid; setTimeout(() => { if (T.on && T.sid === sid && T.hostAway && Date.now() - T.hostAway >= 89000) { C.toast(tr('Playing together ended'), 3000); finish(false); } }, 90000);
  }
}
// a guest, the first time: the host's score opens (asked for, if it is not here yet)
async function firstOpen() {
  T.hostAway = 0;
  const h = T.members.get('H'); const sc = (h && h.sc) || T.hostSc;
  if (!sc) { C.toast(tr(`Playing together with ${(h && h.name) || ''}`), 2200); return; }
  T.mine = sc;
  await openScoreOf(sc, h && h.page);
  C.toast(tr(`Playing together with ${(h && h.name) || ''}`), 2200);
}

// ---------- scores ----------
const haveScore = (id) => C.scores().some((s) => s.id === id);
const titleOf = (id) => { const s = C.scores().find((x) => x.id === id); return s ? s.title || '' : ''; };
function ownerOf(sc) {
  // (whose part a score is: the one who plays from it; a score several play from has no owner)
  const on = [...T.members.values()].filter((m) => (m.mine || m.sc) === sc);
  return on.length === 1 ? on[0] : null;
}
async function openScoreOf(sc, page) {
  if (!sc) return;
  if (!haveScore(sc)) {
    C.toast(tr('Receiving the score…'), 60000);
    const got = await new Promise((r) => {
      const l = T.waiting.get(sc) || []; l.push(r); T.waiting.set(sc, l);
      // (a guest asks the host; the host asks the one who has it open)
      if (T.host) { const owner = [...T.members.values()].find((x) => x.sc === sc && x.id !== 'H' && !x.away); if (owner) say({ t: 'need', sc }, owner.id); else r(false); }
      else say({ t: 'need', sc });
      setTimeout(() => r(false), 90000);
    });
    if (!got) { C.toast(tr('The score did not arrive. Try again.'), 3500); return; }
    try { await C.refreshLibrary(); } catch {}
  }
  T.layersBefore = 0;
  await C.openScore(sc, Number.isFinite(+page) ? { page: () => +page } : {});
}
// a score with its pages and markings, as one file (the same kinds Stand keeps)
async function scorePackage(id) {
  const sc = await db.get('scores', id).catch(() => null); if (!sc || !sc.fileId) return null;
  const files = [];
  const main = await db.get('files', sc.fileId).catch(() => null); if (!main) return null;
  files.push(main);
  for (const fid of await db.keys('files').catch(() => [])) { if (fid === sc.fileId || /^(audio|video|studio|ipadcopy|follow|recspool):/.test(String(fid))) continue; const f = await db.get('files', fid).catch(() => null); if (f && f.partOf === sc.id) files.push(f); }
  const ink = []; for (const k of (await db.keys('ink').catch(() => [])).filter((k) => String(k).startsWith(sc.id + ':'))) { const r = await db.get('ink', k).catch(() => null); if (r) ink.push(r); }
  const bins = []; let at = 0;
  const pack = (v) => {
    if (v instanceof Blob) { const k = 'b' + bins.length; bins.push({ k, blob: v, off: at, n: v.size, t: 'blob', mime: v.type }); at += v.size; return { $b: k }; }
    if (v instanceof ArrayBuffer) { const b = new Blob([v]); const k = 'b' + bins.length; bins.push({ k, blob: b, off: at, n: b.size, t: 'ab', mime: '' }); at += b.size; return { $b: k }; }
    if (ArrayBuffer.isView(v)) { const t = v instanceof Float32Array ? 'f32' : v instanceof Int16Array ? 'i16' : 'u8'; const b = new Blob([v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)]); const k = 'b' + bins.length; bins.push({ k, blob: b, off: at, n: b.size, t, mime: '' }); at += b.size; return { $b: k }; }
    if (Array.isArray(v)) return v.map(pack);
    if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = pack(x); return o; }
    return v;
  };
  const { folder: _f, preview: _p, ...rest } = sc;
  const body = pack({ score: { ...rest, seconds: 0, opened: 0 }, files, ink });
  const head = new TextEncoder().encode(JSON.stringify({ magic: 'stand-play', v: 1, body, bins: bins.map((b) => [b.k, b.off, b.n, b.t, b.mime]) }));
  const pre = new Uint8Array(12); pre.set(new TextEncoder().encode('STANDPL1')); new DataView(pre.buffer).setUint32(8, head.length, true);
  return new Blob([pre, head, ...bins.map((b) => b.blob)]);
}
async function importPackage(blob) {
  const pre = await blob.slice(0, 12).arrayBuffer();
  if (new TextDecoder().decode(new Uint8Array(pre, 0, 8)) !== 'STANDPL1') throw new Error('not a score');
  const hl = new DataView(pre).getUint32(8, true);
  const head = JSON.parse(await blob.slice(12, 12 + hl).text());
  if (!head || head.magic !== 'stand-play') throw new Error('not a score');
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
  const b = await unpack(head.body); const sc = b && b.score;
  if (!sc || !sc.id || !sc.fileId) throw new Error('no score');
  // (a score already here is never written over: only the markings are put together)
  if (!(await db.get('scores', sc.id).catch(() => null))) {
    for (const f of b.files || []) if (f && f.id && !(await db.get('files', f.id).catch(() => null))) await db.put('files', f);
    await db.put('scores', { ...sc, added: Date.now(), receivedFrom: (T.members.get('H') || {}).name || '' });
  }
  for (const rec of b.ink || []) {
    if (!rec || !rec.key || !String(rec.key).startsWith(sc.id + ':')) continue;
    const cur = await db.get('ink', rec.key).catch(() => null);
    if (!cur || !(cur.items || []).length) await db.put('ink', rec);
    else { const seen = new Set(cur.items.map((x) => JSON.stringify(plain(x)))); await db.put('ink', { ...cur, items: [...cur.items, ...(rec.items || []).filter((x) => !seen.has(JSON.stringify(plain(x))))] }); }
  }
  return sc.id;
}
const b64Of = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
async function sendScore(sc, to) {
  if (!sc) return;
  if (!haveScore(sc)) {
    // (the host does not have it: the one who has it is asked to send it here first)
    const owner = [...T.members.values()].find((m) => m.sc === sc && m.id !== 'H' && !m.away);
    if (owner) say({ t: 'need', sc }, owner.id);
    const got = await new Promise((r) => { const l = T.waiting.get(sc) || []; l.push(r); T.waiting.set(sc, l); setTimeout(() => r(false), 90000); });
    if (!got) return;
  }
  const blob = await scorePackage(sc); if (!blob) return;
  const id = uid(), name = JSON.stringify({ k: 'score', sc });
  const sent = new Promise((r) => W.sent.set(id, r));
  post({ op: 'fileBegin', id, name, to: to ? [to] : [] });
  const PIECE = 2 * 1024 * 1024;
  for (let o = 0; o < blob.size; o += PIECE) { const ok = new Promise((r) => W.chunk.set(id, r)); post({ op: 'fileChunk', id, data: await b64Of(blob.slice(o, o + PIECE)) }); await ok; }
  post({ op: 'fileEnd', id });
  return sent;
}
async function onFile(d) {
  if (!T.on) return;
  let m = {}; try { m = JSON.parse(d.name); } catch {}
  if (d.error || m.k !== 'score' || !d.path) return;
  try {
    const blob = await (await fetch(d.path)).blob();
    try { window.webkit.messageHandlers.standDone.postMessage({ path: d.path }); } catch {}
    const id = await importPackage(blob);
    try { await C.refreshLibrary(); } catch {}
    const l = T.waiting.get(id) || []; T.waiting.delete(id); l.forEach((r) => r(true));
  } catch (e) { console.warn('together score', e); C.toast(tr('The score could not be added.'), 3000); }
}

// ---------- where everyone is: pages turning together ----------
function watch(on) {
  clearInterval(T.poll); T.poll = 0;
  if (!on) return;
  T.poll = setInterval(() => { try { tick(); } catch (e) { console.warn('together tick', e); } }, 300);
}
function tick() {
  if (!T.on) return;
  const n = C.now();
  if (n.sc !== T.lastSc || n.page !== T.lastPage) {
    const scMoved = n.sc !== T.lastSc;
    T.lastSc = n.sc; T.lastPage = n.page;
    if (T.suppressUntil && Date.now() < T.suppressUntil && !scMoved) return;
    if (n.sc && !T.look) T.mine = n.sc;
    const me = T.members.get(T.you); if (me) { me.sc = n.sc; me.page = n.page; me.title = n.title; }
    if (me) me.mine = T.mine;
    say({ t: 'where', sc: n.sc, title: n.title || '', page: n.page, mine: T.mine });
    if (T.host) sendRoster();
    drawAll();
  }
  syncPill();
}
function followTurn(mb, m) {
  if (!mb || !T.follow) return;
  const n = C.now();
  if (!n.sc || n.sc !== m.sc || n.page === +m.page) return;
  T.suppressUntil = Date.now() + 700; T.lastPage = +m.page;
  C.goTo(+m.page);
}
async function openShared(sc, title, mb) {
  T.mine = sc; T.look = '';
  await openScoreOf(sc, 0);
  if (mb) C.toast(tr(`${mb.name} shared ${title || 'a score'}`), 2600);
}
async function lookAt(id) {
  const mb = T.members.get(id);
  if (!mb || id === T.you) { T.look = ''; if (T.mine && C.now().sc !== T.mine) await openScoreOf(T.mine); drawAll(); return; }
  if (!mb.sc) { C.toast(tr(`${mb.name} has no score open`), 2200); return; }
  T.look = mb.sc === T.mine ? '' : id;
  if (C.now().sc !== mb.sc) await openScoreOf(mb.sc, mb.page);
  drawAll();
}

// ---------- leaving ----------
async function leave() {
  if (!T.on) return;
  const theirs = await countTheirs();
  let keep = true;
  if (theirs) keep = await ask(tr('Keep the others’ markings?'), { ok: 'Keep them', cancel: 'Remove theirs', sub: tr('What the others wrote in this session stays in your scores, in their colour. Your own markings always stay.') });
  if (!keep) await removeTheirs();
  say({ t: T.host ? 'end' : 'bye' });
  setTimeout(() => finish(true), 400);
}
async function countTheirs() {
  let n = 0;
  for (const k of await db.keys('ink').catch(() => [])) { const r = await db.get('ink', k).catch(() => null); if (r && (r.items || []).some((x) => x && x.tw === T.sid)) n++; }
  return n;
}
async function removeTheirs() {
  for (const k of await db.keys('ink').catch(() => [])) {
    const L = layerOf(k), live = L && L.ready ? L : null;
    const items = live ? live.items : (await db.get('ink', k).catch(() => null) || {}).items;
    if (!items || !items.some((x) => x && x.tw === T.sid)) continue;
    const next = items.filter((x) => !(x && x.tw === T.sid));
    T.applying = true;
    try { if (live) { live.items = next; live.redraw(); live.save(); } else await db.put('ink', { key: k, items: next }); } finally { T.applying = false; }
  }
}
function finish(quiet) {
  watch(false);
  post({ op: 'leave' }); post({ op: 'look', on: false });
  Object.assign(T, { on: false, host: false, sid: '', you: 'H', hostId: '', look: '', mine: '', joinedOnce: false, hostAway: 0 });
  T.members.clear(); T.asked.clear(); T.sent.clear(); T.got.clear();
  for (const [, l] of T.waiting) l.forEach((r) => r(false)); T.waiting.clear();
  document.querySelectorAll('.tg-pen').forEach((x) => x.remove());
  drawAll();
  if (!quiet) return;
}

// ---------- on screen ----------
// "Play together" in the score's own panel (More), under the summary
function buildRow() {
  const stats = $('#scoreStats'); if (!stats || $('#tgRow')) return;
  const b = el('button', 'set-row set-go tg-row'); b.id = 'tgRow';
  b.innerHTML = `<span class="tg-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.4"/><path d="M3 20c0-3.4 2.7-5.8 6-5.8s6 2.4 6 5.8"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.9.2 5 2.3 5 5.2"/></svg></span><span><b></b><small></small></span><svg class="chev"><use href="#i-back"/></svg>`;
  b.querySelector('b').textContent = tr('Play together');
  b.addEventListener('click', openPanel);
  const box = el('div', 'set-rows tg-rows'); box.append(b);
  stats.after(box);
  syncRow();
}
function syncRow() { const s = $('#tgRow small'); if (s) s.textContent = T.on ? tr(`On · ${T.members.size} iPads`) : tr('This score on the iPads near you; everyone writes on it'); }
function buildPanel() {
  if ($('#panel-together')) return;
  const p = el('aside', 'panel'); p.id = 'panel-together'; p.hidden = true; p.setAttribute('aria-label', tr('Play together'));
  p.innerHTML = `<div class="panel-head"><button class="icon-btn small tg-back" aria-label="Back"><svg><use href="#i-back"/></svg></button><h2></h2><button class="icon-btn small" data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
    <div class="panel-body"><p class="hint tg-intro"></p>
      <div class="set-rows"><div class="set-row tg-me"><span class="tg-face"></span><span><small class="tg-seen"></small><b class="tg-name"></b></span><button class="linkish tg-set"></button></div></div>
      <div class="ctl-head tg-nearh"><span></span></div><div class="set-rows tg-near"></div>
      <p class="hint tg-foot"></p>
      <div class="tg-on" hidden><button class="btn danger-text tg-leave"></button></div></div>`;
  document.body.append(p);
  p.querySelector('h2').textContent = tr('Play together');
  p.querySelector('.tg-intro').textContent = tr('Everyone sees this score and can write on it, each in their own colour. Pages turn together.');
  p.querySelector('.tg-seen').textContent = tr('Others see you as');
  p.querySelector('.tg-set').textContent = tr('Settings');
  p.querySelector('.tg-nearh span').textContent = tr('iPads near you');
  p.querySelector('.tg-foot').textContent = tr('Only iPads close to you appear, and nobody joins without accepting.');
  p.querySelector('.tg-leave').textContent = tr('Leave');
  p.querySelector('.tg-back').addEventListener('click', () => { post({ op: 'look', on: T.on && T.host }); C.showPanel('settings'); });
  p.querySelector('[data-close]').addEventListener('click', () => { post({ op: 'look', on: T.on && T.host }); C.hidePanel(); });
  p.querySelector('.tg-set').addEventListener('click', () => { post({ op: 'look', on: T.on && T.host }); C.openSettings(); });
  p.querySelector('.tg-leave').addEventListener('click', () => { C.hidePanel(); leave(); });
}
function drawPanel() {
  const p = $('#panel-together'); if (!p) return;
  const me = T.members.get(T.you);
  const f = p.querySelector('.tg-face'); f.textContent = ini(myName()); f.style.background = (me && me.color) || COLORS[0];
  p.querySelector('.tg-name').textContent = myName();
  p.querySelector('.tg-on').hidden = !T.on;
  drawNear();
}
function drawNear() {
  const box = $('#panel-together .tg-near'); if (!box) return; box.textContent = '';
  const list = T.peers.filter((x) => !(T.on && !T.host));
  if (T.on && !T.host) { box.append(el('div', 'set-row tg-wait', tr('Only the one who started can invite more.'))); return; }
  if (!list.length) { const r = el('div', 'set-row tg-wait'); r.append(el('i', 'tg-spin'), el('span', '', tr('Looking for iPads with Stand open…'))); box.append(r); return; }
  for (const x of list) {
    const r = el('div', 'set-row tg-peer');
    const fc = el('span', 'tg-face', ini(x.name)); fc.style.background = '#8A90A2';
    const tx = el('span'); tx.append(el('b', '', x.name), el('small', '', x.kind === 'iPhone' ? 'iPhone' : 'iPad'));
    const mb = T.members.get(x.id), st = T.asked.get(x.id);
    const b = el('button', 'btn small ' + (mb && !mb.away ? 'tg-in' : st ? '' : 'primary'), tr(mb && !mb.away ? 'Joined' : st ? 'Waiting…' : 'Invite'));
    b.disabled = !!(mb && !mb.away) || !!st;
    b.addEventListener('click', () => invite(x));
    r.append(fc, tx, b); box.append(r);
  }
}
// the pill over the score: you (your way back to your own part), the others, ⋯
function buildPill() {
  const sc = $('#score'); if (!sc || $('#tgPill')) return;
  const p = el('div', 'tg-pill'); p.id = 'tgPill'; p.hidden = true;
  sc.append(p);
  const line = el('div', 'tg-line'); line.id = 'tgLine'; line.hidden = true; sc.append(line);
}
function syncPill() {
  const p = $('#tgPill'); if (!p) return;
  const open = !$('#score').hidden && !!C.now().sc;
  p.hidden = !(T.on && open && T.members.size > 1);
  const line = $('#tgLine');
  const lm = T.look && T.members.get(T.look);
  if (line) { line.hidden = !(T.on && open && lm); if (lm) line.style.background = lm.color; }
}
function drawPill() {
  const p = $('#tgPill'); if (!p) return; p.textContent = '';
  const me = T.members.get(T.you) || { name: myName(), color: COLORS[0] };
  const own = !T.look;
  const mine = el('button', 'tg-mine' + (own ? ' here' : ' away')); mine.style.setProperty('--c', me.color);
  const f = el('span', 'tg-face', ini(me.name)); f.style.background = me.color; mine.append(f);
  if (!own) mine.append(el('b', '', tr('My part')));
  mine.setAttribute('aria-label', tr('My part'));
  mine.addEventListener('click', () => lookAt(T.you));
  p.append(mine, el('span', 'tg-sep'));
  const others = el('span', 'tg-faces');
  for (const [id, mb] of T.members) {
    if (id === T.you) continue;
    const b = el('button', 'tg-face' + (T.look === id ? ' looking' : '') + (mb.away ? ' away' : ''), ini(mb.name));
    b.style.background = mb.color; b.setAttribute('aria-label', mb.name);
    if (mb.allow === false) b.append(el('i', 'tg-lock'));
    b.addEventListener('click', () => lookAt(id));
    others.append(b);
  }
  const more = el('button', 'tg-more'); more.setAttribute('aria-label', tr('Together'));
  more.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  more.addEventListener('click', sheet);
  p.append(others, more);
  syncPill();
}
function drawAll() { try { drawPill(); syncRow(); drawPanel(); } catch (e) { console.warn('together draw', e); } }
// ⋯ : who is here, two switches, invite, share a score, leave
function sheet() {
  const back = el('div', 'ask-back'), box = el('div', 'ask tg-sheet'); box.setAttribute('role', 'dialog');
  box.append(el('p', 'ask-title', tr('Together')));
  const list = el('div', 'tg-who');
  for (const [id, mb] of T.members) {
    const r = el('div', 'tg-person'); const f = el('span', 'tg-face', ini(mb.name)); f.style.background = mb.color;
    const tx = el('span', '', mb.name + (id === T.you ? ' ' + tr('(you)') : ''));
    r.append(f, tx, el('em', '', mb.away ? tr('away') : id === 'H' ? tr('started') : '')); list.append(r);
  }
  box.append(list);
  const sw = (label, sub, on, fn, dis) => {
    const r = el('label', 'set-row'); const t = el('span'); t.append(el('b', '', tr(label)), el('small', '', tr(sub)));
    const s = el('span', 'switch'); const i = el('input'); i.type = 'checkbox'; i.checked = on; i.disabled = !!dis; s.append(i, el('span'));
    i.addEventListener('change', () => fn(i.checked)); r.append(t, s); return r;
  };
  const rows = el('div', 'set-rows');
  rows.append(sw('Turn pages together', T.host ? 'When one turns, everyone turns.' : 'Set by the one who started.', T.follow, (v) => { T.follow = v; say({ t: 'follow', on: v }); if (T.host) sendRoster(); }, !T.host));
  rows.append(sw('Others can write on my part', 'Their markings appear in your part, in their colour.', T.allow !== false, (v) => { T.allow = v; const s = C.S(); s.togetherAllow = v; C.saveSettings(); const me = T.members.get(T.you); if (me) me.allow = v; say({ t: 'allow', allow: v }); if (T.host) sendRoster(); drawPill(); }));
  box.append(rows);
  const row = el('div', 'ask-row tg-acts');
  const inv = el('button', 'btn', tr('Invite')), share = el('button', 'btn', tr('Share a score')), lv = el('button', 'btn danger-text', tr('Leave'));
  inv.hidden = !T.host;
  row.append(inv, share, lv);
  const done = el('div', 'ask-row'); const ok = el('button', 'btn primary', tr('Done')); done.append(ok);
  box.append(row, done); back.append(box); document.body.append(back);
  const close = () => back.remove();
  ok.addEventListener('click', close); back.addEventListener('click', (e) => { if (e.target === back) close(); });
  inv.addEventListener('click', () => { close(); openPanel(); });
  lv.addEventListener('click', () => { close(); leave(); });
  share.addEventListener('click', async () => {
    close();
    const { choose } = await import('./dialog.js');
    const list2 = C.scores().filter((s) => s.fileId && s.kind !== 'paper' && s.kind !== 'comp' && !s.preview).sort((a, b) => (b.opened || b.added || 0) - (a.opened || a.added || 0)).slice(0, 40);
    const id = await choose(tr('Share a score'), list2.map((s) => ({ id: s.id, title: s.title, sub: s.composer || '' })), { sub: tr('Everyone switches to it. Those who do not have it get a copy.') });
    if (!id) return;
    T.look = ''; T.mine = id;
    if (C.now().sc !== id) await C.openScore(id);
    say({ t: 'share', sc: id, title: titleOf(id) });
    if (!T.host) say({ t: 'where', sc: id, title: titleOf(id), page: 0 });
  });
}

// (tests)
export const __together = { T, scorePackage, importPackage, onNative, finish };
