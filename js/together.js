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
// A score between the iPads is named by what it is, not by where it is kept: the same PDF brought into
// two iPads separately is one score to both ('f' + a fingerprint of its file). Scores that came from
// the others wait out of the library until the end, when you choose whether to keep them.
//
// The words between the iPads (JSON): the host (who started) passes each one on to the rest.
//   hello  { name, sc, title, page, allow }             a guest, on joining
//   roster { sid, you, members: [...] }                  the host, to each one
//   where  { sc, title, page, mine }                     someone moved to another score or page
//   ink    { key, add: [...] } | { key, items, n, of }  markings: new ones, or a page's whole list
//   need   { sc }                                        a score asked for
//   allow  { allow }                                     others may (not) write on my part
//   name   { name }                                      someone gave their name
//   struct { sc, file, score }                           a notebook's (or a score's) pages changed
//   share  { sc, title }                                 everyone to this score
//   bye {} / end {}                                      someone left / the host ended it
// Each person decides for themselves whether their pages turn with the others' (no word for it).
import { db, uid } from './db.js';
import { ask, askText } from './dialog.js';
import { tr } from './i18n.js';
import { InkLayer, itemBounds, liveInk } from './ink.js';
import { forgetPicture } from './inkx.js';
import { makeMux } from './peermux.js';

// (two ways to the others: the device's own, and the same Wi-Fi — peermux.js makes them one)
const MUX = makeMux({ a: 'standTogether', b: 'standLanTogether', kind: 'play', onEvent: (type, d) => { try { onNative(type, d || {}); } catch (e) { console.warn('together', e); } } });
const capsOk = () => !!(window.standCaps && (window.standCaps.together || window.standCaps.lan));
export const togetherOk = () => capsOk() && MUX.ok();
const post = (m) => MUX.post(m);
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLORS = ['#D9342B', '#2B6BD9', '#2F9E44', '#9C36B5', '#E67700', '#0C8599', '#C2255C', '#5C7CFA'];
const RELAY = new Set(['where', 'ink', 'allow', 'bye', 'share', 'name', 'struct']);
const MAXMSG = 50000;
const ini = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();

let C = null;   // from main.js: { S, saveSettings, toast, scores, now, goTo, openScore, refreshLibrary, showPanel, hidePanel, openSettings, setName, reloadScore, closeScore, deleteScore }
const T = {
  on: false, host: false, sid: '', you: 'H', hostId: '', hostTag: '', follow: true,
  members: new Map(),      // id -> { id, name, color, sc, mine, title, page, allow, away }
  peers: [],               // iPads near you (while looking)
  asked: new Map(),        // id -> 'waiting'
  mine: '',                // my own part (the score I play from; this iPad's id for it)
  look: '',                // whose score is on my screen ('' = mine)
  sent: new Map(),         // page key -> the items list last shared
  layers: new Map(),       // page key -> the layer showing it
  applying: false,
  got: new Map(),          // a page's list arriving in pieces
  waiting: new Map(),      // score (as named between the iPads) -> [resolve]
  sending: new Map(),      // score + to -> the sending under way (never twice at once)
  picsSent: new Set(),     // pictures already sent in this session
  structSent: new Map(),   // score id -> its pages' arrangement as last sent or received
  structT: new Map(),
  lastSc: '', lastPage: -1, poll: 0,
};

// ---------- a score's name between the iPads ----------
const FP = new Map();   // this iPad's score id -> fingerprint of its file
try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('standTgFp') || '{}'))) FP.set(k, v); } catch {}
const keepFp = () => { try { localStorage.setItem('standTgFp', JSON.stringify(Object.fromEntries([...FP].slice(-3000)))); } catch {} };
const wire = (id) => (id && FP.get(id) ? 'f' + FP.get(id) : id || '');
function local(w) {
  if (!w) return '';
  if (C.scores().some((s) => s.id === w)) return w;
  if (w[0] === 'f') { const fp = w.slice(1); for (const s of C.scores()) if (FP.get(s.id) === fp) return s.id; }
  return '';
}
const sameScore = (a, b) => !!a && !!b && (a === b || wire(local(a) || a) === wire(local(b) || b));
async function hashOf(data) {
  try {
    let ab = null;
    if (data instanceof ArrayBuffer) ab = data.slice(0, 1 << 20);
    else if (ArrayBuffer.isView(data)) ab = data.buffer.slice(data.byteOffset, data.byteOffset + Math.min(data.byteLength, 1 << 20));
    else if (data instanceof Blob) ab = await data.slice(0, 1 << 20).arrayBuffer();
    if (!ab) return '';
    const size = data.byteLength ?? data.size ?? 0;
    const head = new TextEncoder().encode(String(size) + ':');
    const all = new Uint8Array(head.length + ab.byteLength); all.set(head); all.set(new Uint8Array(ab), head.length);
    const d = await crypto.subtle.digest('SHA-256', all);
    return [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  } catch { return ''; }
}
async function fpOf(id) {
  if (!id) return '';
  if (FP.has(id)) return FP.get(id);
  const sc = C.scores().find((s) => s.id === id) || await db.get('scores', id).catch(() => null);
  // (a notebook or a composition is its own: named by its id, which goes with it when it is sent)
  if (!sc || !sc.fileId || sc.kind === 'comp' || sc.paper || sc.notebook) return '';
  const f = await db.get('files', sc.fileId).catch(() => null);
  if (!f || f.kind === 'paper') return '';
  const h = await hashOf(f.data ?? f.blob ?? null);
  if (h) { FP.set(id, h); keepFp(); }
  return h;
}
let allFp = null;
function fpAll() {
  // (once, when a score named by its fingerprint is not known here: the library's fingerprints)
  if (!allFp) allFp = (async () => { for (const s of C.scores().slice()) { if (!FP.has(s.id)) await fpOf(s.id).catch(() => ''); } })().finally(() => { setTimeout(() => { allFp = null; }, 20000); });
  return allFp;
}
async function localOrFind(w) { let id = local(w); if (!id && w && w[0] === 'f') { await fpAll(); id = local(w); } return id; }

// ---------- the native side's words ----------
// (window.standTogether and window.standLanTogether: set by peermux.js, both to onNative)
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
  hookInk(); hookStore();
  buildRow(); buildPanel(); buildPill();
  setTimeout(keepLeftover, 4000);
}
const myName = () => (C.S().nearName || '').trim() || 'Stand iPad';
const hasName = () => !!(C.S().nearName || '').trim();
// (seen by the others while playing together even if you are hidden from them otherwise: to be found
// again after a moment away)
export function start() { if (togetherOk() && C) post({ op: 'start', name: myName(), visible: C.S().nearVisible !== false || T.on }); }
// scores received in a session that ended without an answer (Stand was closed): kept, in the library
async function keepLeftover() {
  try {
    if (T.on) return;
    let n = 0;
    for (const s of await db.all('scores')) if (s && s.tgTemp) { delete s.tgTemp; await db.put('scores', s); n++; }
    if (n) await C.refreshLibrary();
  } catch {}
}
async function askName() {
  if (hasName()) return true;
  const v = await askText(tr('Your name'), '', { ok: 'OK', ph: tr('So the others know who you are') });
  if (v && String(v).trim()) { C.setName(String(v).trim()); return true; }
  return false;
}
// a new name, while playing: the others see it at once
function nameChanged() {
  if (!T.on) return;
  const me = T.members.get(T.you); if (me) me.name = myName();
  say({ t: 'name', name: myName() }); if (T.host) sendRoster(); drawAll();
}
export function renamed() { try { nameChanged(); drawPanel(); } catch {} }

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
const pgOfKey = (key) => String(key).split(':')[1];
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
  const wkey = wire(scOfKey(key)) + ':' + pgOfKey(key);
  if (prev && items.length >= prev.length && prev.every((x, i) => items[i] === x)) {
    const add = items.slice(prev.length); if (add.length) { sendPics(add); sendInk(wkey, key, { add }); }
  } else { sendPics(items); sendInk(wkey, key, { full: true, items }); }
}
function sendInk(wkey, key, m) {
  if (m.add) { const s = JSON.stringify({ t: 'ink', key: wkey, add: m.add }); if (s.length < MAXMSG) { say({ t: 'ink', key: wkey, add: m.add }); return; } m = { items: T.sent.get(key) || [] }; }
  // a page's whole list, in pieces small enough for one word
  const all = m.items || [], parts = []; let cur = [], size = 0;
  for (const it of all) { const n = JSON.stringify(it).length; if (cur.length && size + n > MAXMSG - 400) { parts.push(cur); cur = []; size = 0; } cur.push(it); size += n; }
  parts.push(cur);
  const id = uid();
  parts.forEach((p, i) => say({ t: 'ink', key: wkey, items: p, id, n: i, of: parts.length }));
}
// markings from someone: added to the page, here and (if it is open) on screen
async function applyInk(from, m) {
  const wkey = String(m.key || ''); if (!/^[^:]+:\d+$/.test(wkey)) return;
  const lsc = await localOrFind(scOfKey(wkey)); if (!lsc) return;
  const key = lsc + ':' + pgOfKey(wkey);
  if (T.allow === false && lsc === T.mine && ownerOf(T.mine) && ownerOf(T.mine).id === T.you) return;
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
// photos on a page (a design, a notebook): the picture itself goes too, once
const picIds = (items) => items.filter((s) => s && s.t === 'img').flatMap((s) => (s.cut ? [s.id, s.cut] : [s.id])).filter(Boolean);
function sendPics(items, to) {
  for (const id of picIds(items)) {
    if (!to && T.picsSent.has(id)) continue;
    if (!to) T.picsSent.add(id);
    (async () => {
      const r = await db.get('kv', 'img:' + id).catch(() => null); if (!r || !(r.v instanceof Blob)) return;
      await sendFile(r.v, { k: 'img', id }, to ? [to] : []);
    })().catch(() => {});
  }
}

// ---------- a notebook's pages (and a score's arrangement): the same for everyone ----------
const STRUCT_KEYS = ['pageMap', 'cuts', 'rot', 'glue'];
const structOfScore = (sc) => { const o = {}; for (const k of STRUCT_KEYS) o[k] = sc[k] ?? null; return o; };
const binFree = (o) => { const r = {}; for (const [k, v] of Object.entries(o || {})) { if (v instanceof Blob || v instanceof ArrayBuffer || ArrayBuffer.isView(v)) continue; r[k] = v; } return r; };
function hookStore() {
  if (db.__together) return; db.__together = true;
  const put = db.put;
  db.put = function (store, value) {
    const r = put.apply(this, arguments);
    try { if (T.on && !T.applying && value) storeChanged(store, value); } catch (e) { console.warn('together store', e); }
    return r;
  };
}
function inSession(id) {
  const w = wire(id);
  if (id === T.mine || id === C.now().sc) return true;
  for (const m of T.members.values()) if (m.sc === w || m.mine === w) return true;
  return false;
}
function storeChanged(store, v) {
  // (markings written straight to a page — a layout's text and lines on a new notebook page, a
  // template — go to everyone too; what a page on screen saves was sent already, as it was written)
  if (store === 'ink' && v.key && Array.isArray(v.items)) {
    const key = String(v.key), sc = scOfKey(key);
    if (T.importing || T.sent.get(key) === v.items || !inSession(sc)) return;
    T.sent.set(key, v.items);
    const wkey = wire(sc) + ':' + pgOfKey(key);
    sendPics(v.items); sendInk(wkey, key, { full: true, items: v.items });
    return;
  }
  let id = '';
  if (store === 'files' && v.kind === 'paper') { const s = C.scores().find((x) => x.fileId === v.id); id = s ? s.id : ''; }
  else if (store === 'scores' && v.id) { const j = JSON.stringify(structOfScore(v)); if (T.structSent.get(v.id) === j) return; id = v.id; }
  if (!id || !inSession(id)) return;
  clearTimeout(T.structT.get(id));
  T.structT.set(id, setTimeout(() => sendStruct(id).catch((e) => console.warn('together struct', e)), 250));
}
async function sendStruct(id) {
  if (!T.on) return;
  const sc = await db.get('scores', id).catch(() => null); if (!sc) return;
  const f = sc.fileId ? await db.get('files', sc.fileId).catch(() => null) : null;
  const score = structOfScore(sc); T.structSent.set(id, JSON.stringify(score));
  const m = { t: 'struct', sc: wire(id), score };
  if (f && f.kind === 'paper') { const { id: _i, data: _d, ...rest } = binFree(f); m.file = rest; }
  if (JSON.stringify(m).length < MAXMSG) say(m);
}
async function applyStruct(m) {
  const id = await localOrFind(String(m.sc || '')); if (!id) return;
  const sc = await db.get('scores', id).catch(() => null); if (!sc) return;
  T.applying = true;
  try {
    if (m.file && sc.fileId) {
      const f = await db.get('files', sc.fileId).catch(() => null);
      if (f && f.kind === 'paper') await db.put('files', { ...f, ...binFree(m.file), id: f.id, kind: 'paper' });
    }
    if (m.score) {
      for (const k of STRUCT_KEYS) { const v = m.score[k]; if (v == null) delete sc[k]; else sc[k] = v; }
      await db.put('scores', sc);
      T.structSent.set(id, JSON.stringify(structOfScore(sc)));
    }
  } finally { T.applying = false; }
  try { await C.reloadScore(id); } catch (e) { console.warn('together reload', e); }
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
      { const name = String(m.name || 'Stand').slice(0, 40);
        let old = T.members.get(native);
        // (the same person back with a new connection — Stand opened again: their old place, their colour)
        if (!old) for (const [id, x] of T.members) if (id !== 'H' && x.away && x.name === name) { old = x; T.members.delete(id); T.asked.delete(id); break; }
        const used = new Set([...T.members.values()].filter((x) => x !== old).map((x) => x.color));
        const color = old ? old.color : COLORS.find((c) => !used.has(c)) || COLORS[T.members.size % COLORS.length];
        T.members.set(native, { id: native, name, color, sc: m.sc || '', mine: m.sc || '', title: String(m.title || '').slice(0, 200), page: +m.page || 0, allow: m.allow !== false, away: false });
        sendRoster(); drawAll();
        if (!T.welcomed) T.welcomed = new Set();
        if (!T.welcomed.has(name)) { T.welcomed.add(name); C.toast(tr(`${name} joined`), 2200); }
        else if (old) C.toast(tr(`${name} is back`), 1800); }
      break;
    case 'roster':
      if (T.host) return;
      T.sid = m.sid || T.sid; T.you = m.you || T.you;
      { T.members.clear();
        for (const x of m.members || []) T.members.set(x.id, { ...x, away: !!x.away });
        if (!T.joinedOnce) { T.joinedOnce = true; firstOpen(); } }
      drawAll();
      break;
    case 'where': {
      const scWas = mb ? mb.sc : '';
      // (the turn first: the page moves before anything else is done)
      followTurn(mb, m);
      if (m.sc && m.sc !== scWas) prefetch(m.sc);
      if (mb) { mb.sc = m.sc || ''; mb.title = String(m.title || '').slice(0, 200); mb.page = +m.page || 0; mb.mine = String(m.mine || m.sc || ''); }
      if (T.host && mb && mb.sc !== scWas) sendRoster();
      }
      drawAll();
      break;
    case 'name': if (mb && m.name) { mb.name = String(m.name).slice(0, 40); if (T.host) sendRoster(); drawAll(); } break;
    case 'ink': if (mb || from === 'H') applyInk(from, m).catch((e) => console.warn('together ink in', e)); break;
    case 'struct': if (mb || from === 'H') applyStruct(m).catch((e) => console.warn('together struct in', e)); break;
    case 'allow': if (mb) { mb.allow = m.allow !== false; drawAll(); } if (T.host) sendRoster(); break;
    case 'need': {
      const to = T.host ? native : undefined;
      localOrFind(m.sc).then((id) => { if (id || T.host) sendScore(m.sc, to).catch(() => {}); });
      break;
    }
    case 'share': if (m.sc) openShared(m.sc, m.title, mb); break;
    case 'bye':
      if (T.host) { T.members.delete(native); T.asked.delete(native); sendRoster(); post({ op: 'drop', id: native }); }
      else if (mb) T.members.delete(from);
      if (mb) C.toast(tr(`${mb.name} left`), 2200);
      drawAll(); break;
    case 'end': if (!T.host) { C.toast(tr('Playing together ended'), 2600); ending(); } break;
  }
}
function sendRoster() {
  if (!T.host) return;
  const me = { id: 'H', name: myName(), color: COLORS[0], sc: wire(T.lastSc), mine: wire(T.mine), title: titleOf(T.lastSc), page: Math.max(0, T.lastPage), allow: T.allow !== false, away: false };
  T.members.set('H', { ...me, color: (T.members.get('H') || me).color });
  const members = [...T.members.values()].map((x) => ({ id: x.id, name: x.name, color: x.color, sc: x.sc, mine: x.mine || x.sc, title: x.title, page: x.page, allow: x.allow, away: x.away }));
  for (const [id, mb] of T.members) if (id !== 'H' && !mb.away) say({ t: 'roster', sid: T.sid, you: id, members }, id);
}

// ---------- inviting, accepting ----------
export function openPanel() {
  if (!togetherOk()) return;
  C.showPanel('together'); post({ op: 'look', on: true }); drawPanel();
  if (!hasName()) setTimeout(() => { const i = $('#panel-together .tg-nameIn'); if (i) i.focus(); }, 350);
}
async function invite(p) {
  if (!C.now().sc) { C.toast(tr('Open a score first.'), 2500); return; }
  if (!(await askName())) return;
  if (!T.on) await beginHost();
  T.asked.set(p.id, 'waiting'); drawNear();
  const n = C.now();
  post({ op: 'invite', to: p.id, ctx: { sid: T.sid, title: n.title || '', sc: wire(n.sc) } });
  setTimeout(() => { if (T.asked.get(p.id) === 'waiting') { T.asked.delete(p.id); drawNear(); } }, 45000);
}
async function beginHost() {
  const n = C.now();
  await fpOf(n.sc).catch(() => '');
  Object.assign(T, { on: true, host: true, sid: uid(), you: 'H', hostId: '', hostTag: '', look: '', mine: n.sc, lastSc: n.sc, lastPage: n.page, joinedOnce: true, welcomed: new Set() });
  T.allow = C.S().togetherAllow !== false; T.follow = C.S().togetherFollow !== false;
  T.picsSent.clear(); T.structSent.clear();
  T.members.clear(); T.members.set('H', { id: 'H', name: myName(), color: COLORS[0], sc: wire(n.sc), mine: wire(n.sc), title: n.title, page: n.page, allow: T.allow, away: false });
  sentNow();
  start(); watch(true); drawAll();
}
// (someone gone for a moment — Stand put away, the iPad locked, the connection lost — is asked back:
// when they are seen again, and every few seconds while they are near and away)
function reinvite() {
  if (!T.on || !T.host) return;
  for (const [id, mb] of T.members) {
    if (id === 'H' || !mb.away) continue;
    // (the same iPad, or the same person on a new connection: Stand was opened again)
    const p = T.peers.find((x) => x.id === id) || T.peers.find((x) => x.name === mb.name && !T.members.has(x.id));
    if (!p || T.asked.has(p.id)) continue;
    T.asked.set(p.id, 'waiting');
    post({ op: 'invite', to: p.id, ctx: { sid: T.sid, title: titleOf(T.lastSc), sc: wire(T.lastSc), back: 1 } });
    setTimeout(() => T.asked.delete(p.id), 12000);
  }
}
async function onInvite(d) {
  // (the host coming back for us after a break: yes at once)
  if (T.on && !T.host && d.sid && d.sid === T.sid) { post({ op: 'answer', yes: true }); return; }
  if (T.on) {
    // (what was left of an old session — the host gone, or starting again — gives way to the new one;
    // anyone else asking while you play with others is told no)
    const othersHere = [...T.members.values()].some((m) => m.id !== T.you && !m.away);
    const stale = T.host ? !othersHere : (!!T.hostAway || !T.joinedOnce || (!!d.t && d.t === T.hostTag) || !othersHere);
    if (!stale) { post({ op: 'answer', yes: false }); return; }
    finish(true);
  }
  const n = String(d.n || 'Someone').slice(0, 40);
  const pending = ask(tr(`${n} wants to play together`), { ok: 'Accept', cancel: 'Not now', sub: (d.title ? d.title + ' · ' : '') + tr(`from ${n}’s iPad, near you`) });
  T.askBox = [...document.querySelectorAll('.ask-back')].pop() || null;
  const yes = await pending; T.askBox = null;
  if (yes) {
    const now = C.now();
    Object.assign(T, { on: true, host: false, sid: String(d.sid || ''), you: '', hostId: d.from || '', hostTag: String(d.t || ''), look: '', mine: '', hostSc: String(d.sc || ''), lastSc: now.sc, lastPage: now.page, joinedOnce: false, hostAway: 0 });
    T.allow = C.S().togetherAllow !== false; T.follow = C.S().togetherFollow !== false;
    T.picsSent.clear(); T.structSent.clear();
    T.members.clear(); sentNow();
    C.toast(tr(`Joining ${n}…`), 20000);
    // (never connected in a while: given up, said plainly)
    const sid = T.sid; setTimeout(() => { if (T.on && T.sid === sid && !T.joinedOnce) { C.toast(tr(`Could not connect to ${n}. Keep both iPads close and try again.`), 5000); finish(true); } }, 30000);
  }
  post({ op: 'answer', yes: !!yes });
  if (yes) { start(); const s0 = C.now().sc; if (s0) fpOf(s0).catch(() => ''); if (!hasName()) askName().then((ok) => { if (ok) nameChanged(); }); }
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
    say({ t: 'hello', name: myName(), sc: wire(n.sc), title: n.title, page: n.page, allow: T.allow !== false });
    drawAll();
  }
}
function onLeft(d) {
  if (!T.on) return;
  if (T.host) {
    const mb = T.members.get(d.id);
    if (mb) {
      mb.away = true; T.asked.delete(d.id); sendRoster(); drawAll();
      // (asked back soon, and again while they stay near and away)
      const sid = T.sid;
      const again = (k) => setTimeout(() => { if (!T.on || T.sid !== sid) return; const x = [...T.members.values()].find((y) => y.name === mb.name); if (!x || !x.away) return; reinvite(); if (k < 40) again(k + 1); }, k ? 5000 : 1200);
      again(0);
    }
  } else if (d.id === T.hostId) {
    // (the host went for a moment: it comes back for us; after a while it is over)
    T.hostAway = Date.now(); drawAll();
    const sid = T.sid; setTimeout(() => { if (T.on && T.sid === sid && T.hostAway && Date.now() - T.hostAway >= 89000) { C.toast(tr('Playing together ended'), 3000); ending(); } }, 90000);
  }
}
// a guest, the first time: the host's score opens (asked for, if it is not here yet)
async function firstOpen() {
  T.hostAway = 0;
  const h = T.members.get('H'); const sc = (h && h.sc) || T.hostSc;
  if (!sc) { C.toast(tr(`Playing together with ${(h && h.name) || ''}`), 2200); return; }
  const id = await openScoreOf(sc, h && h.page);
  if (id) T.mine = id;
  C.toast(tr(`Playing together with ${(h && h.name) || ''}`), 2200);
}

// ---------- scores ----------
const titleOf = (id) => { const s = C.scores().find((x) => x.id === id); return s ? s.title || '' : ''; };
function ownerOf(sc) {
  // (whose part a score is: the one who plays from it; a score several play from has no owner)
  const w = wire(sc);
  const on = [...T.members.values()].filter((m) => (m.mine || m.sc) === w);
  return on.length === 1 ? on[0] : null;
}
// a score someone has, opened here: the one already in this library if it is the same, else theirs,
// sent over (kept apart until the end)
// A score someone else has open, asked for in the background a moment after they open it: so when
// you look at what they have, it is here already. One at a time, each once.
function prefetch(w) {
  if (!w || !T.on) return;
  T.pre = T.pre || new Set();
  if (T.pre.has(w)) return;
  T.pre.add(w);
  setTimeout(async () => {
    if (!T.on || await localOrFind(w)) return;
    if (T.host) { const owner = [...T.members.values()].find((x) => (x.sc === w || x.mine === w) && x.id !== 'H' && !x.away); if (owner) say({ t: 'need', sc: w }, owner.id); }
    else say({ t: 'need', sc: w });
  }, 1500);
}
async function openScoreOf(w, page) {
  if (!w) return '';
  let id = await localOrFind(w);
  if (!id) {
    C.toast(tr('Receiving the score…'), 60000);
    const got = await new Promise((r) => {
      const l = T.waiting.get(w) || []; l.push(r); T.waiting.set(w, l);
      // (a guest asks the host; the host asks the one who has it open)
      if (T.host) { const owner = [...T.members.values()].find((x) => (x.sc === w || x.mine === w) && x.id !== 'H' && !x.away); if (owner) say({ t: 'need', sc: w }, owner.id); else r(''); }
      else say({ t: 'need', sc: w });
      setTimeout(() => r(''), 90000);
    });
    if (!got) { C.toast(tr('The score did not arrive. Try again.'), 3500); return ''; }
    try { await C.refreshLibrary(); } catch {}
    id = typeof got === 'string' ? got : await localOrFind(w);
    if (!id) return '';
  }
  await C.openScore(id, Number.isFinite(+page) ? { page: () => +page } : {});
  return id;
}
// a score with its pages, markings and pictures, as one file (the same kinds Stand keeps)
async function scorePackage(id) {
  const sc = await db.get('scores', id).catch(() => null); if (!sc || !sc.fileId) return null;
  const files = [];
  const main = await db.get('files', sc.fileId).catch(() => null); if (!main) return null;
  files.push(main);
  // (the pages added to it later are named on the score: only those are read, not every file here,
  // which with a big library took seconds)
  for (const fid of new Set([...(sc.more || []), ...(main.more || [])])) { if (fid === sc.fileId) continue; const f = await db.get('files', fid).catch(() => null); if (f && f.partOf === sc.id) files.push(f); }
  const ink = []; for (const k of (await db.keys('ink').catch(() => [])).filter((k) => String(k).startsWith(sc.id + ':'))) { const r = await db.get('ink', k).catch(() => null); if (r) ink.push(r); }
  const pics = [];
  for (const pid of new Set(ink.flatMap((r) => picIds(r.items || [])))) { const r = await db.get('kv', 'img:' + pid).catch(() => null); if (r && r.v instanceof Blob) pics.push({ k: 'img:' + pid, v: r.v }); }
  const bins = []; let at = 0;
  const pack = (v) => {
    if (v instanceof Blob) { const k = 'b' + bins.length; bins.push({ k, blob: v, off: at, n: v.size, t: 'blob', mime: v.type }); at += v.size; return { $b: k }; }
    if (v instanceof ArrayBuffer) { const b = new Blob([v]); const k = 'b' + bins.length; bins.push({ k, blob: b, off: at, n: b.size, t: 'ab', mime: '' }); at += b.size; return { $b: k }; }
    if (ArrayBuffer.isView(v)) { const t = v instanceof Float32Array ? 'f32' : v instanceof Int16Array ? 'i16' : 'u8'; const b = new Blob([v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)]); const k = 'b' + bins.length; bins.push({ k, blob: b, off: at, n: b.size, t, mime: '' }); at += b.size; return { $b: k }; }
    if (Array.isArray(v)) return v.map(pack);
    if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = pack(x); return o; }
    return v;
  };
  const { folder: _f, preview: _p, tgTemp: _t, ...rest } = sc;
  const body = pack({ score: { ...rest, seconds: 0, opened: 0 }, files, ink, pics });
  const head = new TextEncoder().encode(JSON.stringify({ magic: 'stand-play', v: 1, body, bins: bins.map((b) => [b.k, b.off, b.n, b.t, b.mime]) }));
  const pre = new Uint8Array(12); pre.set(new TextEncoder().encode('STANDPL1')); new DataView(pre.buffer).setUint32(8, head.length, true);
  return new Blob([pre, head, ...bins.map((b) => b.blob)]);
}
async function importPackage(blob) {
  T.importing = (T.importing || 0) + 1;
  try { return await importPackageIn(blob); } finally { T.importing--; }
}
async function importPackageIn(blob) {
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
  for (const p of b.pics || []) if (p && p.k && p.v instanceof Blob && !(await db.get('kv', p.k).catch(() => null))) { await db.put('kv', { k: p.k, v: p.v }); forgetPicture(String(p.k).slice(4)); }
  // (a score already here is never written over: only the markings are put together)
  const had = await db.get('scores', sc.id).catch(() => null);
  if (!had) {
    for (const f of b.files || []) if (f && f.id && !(await db.get('files', f.id).catch(() => null))) await db.put('files', f);
    // (kept out of the library until the end of playing together, when you choose)
    await db.put('scores', { ...sc, added: Date.now(), receivedFrom: (T.members.get('H') || {}).name || '', tgTemp: T.sid || 'x' });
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
async function sendFile(blob, meta, to) {
  const id = uid(), name = JSON.stringify(meta);
  const sent = new Promise((r) => W.sent.set(id, r));
  post({ op: 'fileBegin', id, name, to: to || [] });
  const PIECE = 2 * 1024 * 1024;
  for (let o = 0; o < blob.size; o += PIECE) { const ok = new Promise((r) => W.chunk.set(id, r)); post({ op: 'fileChunk', id, data: await b64Of(blob.slice(o, o + PIECE)) }); await ok; }
  post({ op: 'fileEnd', id });
  return sent;
}
function sendScore(w, to) {
  // (one sending of a score to someone at a time: asked twice, it is sent once)
  const key = w + '>' + (to || '*');
  if (T.sending.has(key)) return T.sending.get(key);
  const p = (async () => {
    let id = await localOrFind(w);
    if (!id) {
      // (the host does not have it: the one who has it is asked to send it here first)
      const owner = [...T.members.values()].find((m) => (m.sc === w || m.mine === w) && m.id !== 'H' && !m.away);
      if (owner) say({ t: 'need', sc: w }, owner.id);
      const got = await new Promise((r) => { const l = T.waiting.get(w) || []; l.push(r); T.waiting.set(w, l); setTimeout(() => r(''), 90000); });
      if (!got) return;
      id = typeof got === 'string' ? got : await localOrFind(w); if (!id) return;
    }
    const blob = await scorePackage(id); if (!blob) return;
    return sendFile(blob, { k: 'score', sc: w }, to ? [to] : []);
  })().finally(() => setTimeout(() => T.sending.delete(key), 1500));
  T.sending.set(key, p);
  return p;
}
async function onFile(d) {
  if (!T.on) return;
  let m = {}; try { m = JSON.parse(d.name); } catch {}
  if (d.error || !d.path) return;
  try {
    const blob = await (await fetch(d.path)).blob();
    try { window.webkit.messageHandlers.standDone.postMessage({ path: d.path }); } catch {}
    if (m.k === 'img' && m.id) {
      const k = 'img:' + String(m.id);
      if (!(await db.get('kv', k).catch(() => null))) await db.put('kv', { k, v: blob });
      forgetPicture(String(m.id));
      for (const key of [...T.layers.keys()]) { const L = layerOf(key); if (L && L.items && picIds(L.items).includes(String(m.id))) try { L.redraw(); } catch {} }
      // (the host passes it on to the others)
      if (T.host) for (const [id, mb] of T.members) if (id !== 'H' && id !== d.from && !mb.away) sendFile(blob, m, [id]).catch(() => {});
      return;
    }
    if (m.k !== 'score') return;
    const id = await importPackage(blob);
    await fpOf(id).catch(() => '');
    try { await C.refreshLibrary(); } catch {}
    for (const w of new Set([m.sc, id, wire(id)])) { const l = T.waiting.get(w) || []; T.waiting.delete(w); l.forEach((r) => r(id)); }
  } catch (e) { console.warn('together file', e); if (m.k === 'score') C.toast(tr('The score could not be added.'), 3000); }
}

// ---------- where everyone is: pages turning together ----------
function watch(on) {
  clearInterval(T.poll); T.poll = 0;
  if (!on) return;
  T.poll = setInterval(() => { try { tick(); } catch (e) { console.warn('together tick', e); } }, 50);
}
function tick() {
  if (!T.on) return;
  const n = C.now();
  if (n.sc !== T.lastSc || n.page !== T.lastPage) {
    const scMoved = n.sc !== T.lastSc;
    T.lastSc = n.sc; T.lastPage = n.page;
    if (T.suppressUntil && Date.now() < T.suppressUntil && !scMoved) return;
    if (n.sc && !T.look) T.mine = n.sc;
    // (a score not named yet between the iPads: named first, then said)
    if (scMoved && n.sc && !FP.has(n.sc)) { fpOf(n.sc).then(() => sayWhere()).catch(() => sayWhere()); return; }
    sayWhere();
  }
  syncPill();
}
function sayWhere() {
  const n = C.now();
  // (how this score's pages are arranged now: what a change is measured against)
  if (n.sc && !T.structSent.has(n.sc)) db.get('scores', n.sc).then((sc) => { if (sc && !T.structSent.has(n.sc)) T.structSent.set(n.sc, JSON.stringify(structOfScore(sc))); }).catch(() => {});
  const me = T.members.get(T.you); if (me) { me.sc = wire(n.sc); me.page = n.page; me.title = n.title; me.mine = wire(T.mine); }
  say({ t: 'where', sc: wire(n.sc), title: n.title || '', page: n.page, mine: wire(T.mine) });
  // (the whole list again only when a score changes; a page turned is the turn alone, so it goes at once)
  if (T.host && n.sc !== T.rosterSc) { T.rosterSc = n.sc; sendRoster(); }
  drawAll();
}
function followTurn(mb, m) {
  // (your own choice: your pages turn with the others', or stay where you put them)
  if (!mb || !T.follow) return;
  const n = C.now();
  if (!n.sc || wire(n.sc) !== m.sc || n.page === +m.page) return;
  T.suppressUntil = Date.now() + 700; T.lastPage = +m.page;
  C.goTo(+m.page);
}
async function openShared(w, title, mb) {
  T.look = '';
  const id = await openScoreOf(w, 0);
  if (id) T.mine = id;
  if (mb) C.toast(tr(`${mb.name} shared ${title || 'a score'}`), 2600);
}
async function lookAt(id) {
  const mb = T.members.get(id);
  if (!mb || id === T.you) { T.look = ''; if (T.mine && C.now().sc !== T.mine) await C.openScore(T.mine, {}); drawAll(); return; }
  if (!mb.sc) { C.toast(tr(`${mb.name} has no score open`), 2200); return; }
  T.look = sameScore(mb.sc, wire(T.mine)) ? '' : id;
  if (wire(C.now().sc) !== mb.sc) await openScoreOf(mb.sc, mb.page);
  drawAll();
}

// ---------- leaving ----------
async function leave() {
  if (!T.on) return;
  const sid = T.sid;
  say({ t: T.host ? 'end' : 'bye' });
  setTimeout(() => finish(true, true), 400);
  await endQuestions(sid);
}
// the host ended it, or it was lost: the same questions, then over
async function ending() { const sid = T.sid; finish(true, true); await endQuestions(sid); }
// at the end: the scores that came from the others (kept or not), then their markings in yours
async function endQuestions(sid) {
  if (!sid) return;
  const got = (await db.all('scores').catch(() => [])).filter((s) => s && s.tgTemp === sid);
  if (got.length) {
    const names = got.map((s) => s.title || tr('Untitled')).slice(0, 4).join(', ') + (got.length > 4 ? '…' : '');
    const keep = await ask(tr(got.length === 1 ? 'Keep the score you received?' : `Keep the ${got.length} scores you received?`), { ok: 'Keep', cancel: 'Remove', sub: names + ' · ' + tr('With the markings written in this session.') });
    for (const s of got) {
      if (keep) { delete s.tgTemp; await db.put('scores', s).catch(() => {}); }
      else {
        try { if (C.now().sc === s.id) await C.closeScore(); } catch {}
        await C.deleteScore(s).catch(() => {});
      }
    }
    try { await C.refreshLibrary(); } catch {}
  }
  const theirs = await countTheirs(sid);
  if (theirs) {
    const keep = await ask(tr('Keep the others’ markings?'), { ok: 'Keep them', cancel: 'Remove theirs', sub: tr('What the others wrote in this session stays in your scores, in their colour. Your own markings always stay.') });
    if (!keep) await removeTheirs(sid);
  }
}
async function countTheirs(sid) {
  let n = 0;
  for (const k of await db.keys('ink').catch(() => [])) { const r = await db.get('ink', k).catch(() => null); if (r && (r.items || []).some((x) => x && x.tw === sid)) n++; }
  return n;
}
async function removeTheirs(sid) {
  for (const k of await db.keys('ink').catch(() => [])) {
    const L = layerOf(k), live = L && L.ready ? L : null;
    const items = live ? live.items : (await db.get('ink', k).catch(() => null) || {}).items;
    if (!items || !items.some((x) => x && x.tw === sid)) continue;
    const next = items.filter((x) => !(x && x.tw === sid));
    T.applying = true;
    try { if (live) { live.items = next; live.redraw(); live.save(); } else await db.put('ink', { key: k, items: next }); } finally { T.applying = false; }
  }
}
function finish(quiet, asked) {
  watch(false);
  post({ op: 'leave' }); post({ op: 'look', on: false });
  const was = T.sid;
  Object.assign(T, { on: false, host: false, sid: '', you: 'H', hostId: '', hostTag: '', look: '', mine: '', joinedOnce: false, hostAway: 0 });
  T.members.clear(); T.asked.clear(); T.sent.clear(); T.got.clear(); T.sending.clear(); T.picsSent.clear(); T.structSent.clear();
  for (const t of T.structT.values()) clearTimeout(t); T.structT.clear();
  for (const [, l] of T.waiting) l.forEach((r) => r('')); T.waiting.clear();
  document.querySelectorAll('.tg-pen').forEach((x) => x.remove());
  start();
  drawAll();
  // (a session given up without the questions — the connection never came: what it brought, kept)
  if (!asked && was) setTimeout(async () => { for (const s of await db.all('scores').catch(() => [])) if (s && s.tgTemp === was) { delete s.tgTemp; await db.put('scores', s).catch(() => {}); } try { await C.refreshLibrary(); } catch {} }, 1500);
  void quiet;
}

// ---------- on screen ----------
// "Play together" in This score, first in its box (with Two parts)
function buildRow() {
  if ($('#tgRow')) return;
  const box = $('#withOthers'); if (!box) return;
  const b = el('button', 'set-row set-go set-ic-row tg-go'); b.id = 'tgRow';
  b.innerHTML = `<span class="set-ic tg-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10" cy="9" r="3"/><path d="M4.5 18.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="16.5" cy="10" r="2.4"/><path d="M15.8 13.6c2.3.2 3.8 2 3.8 4.9"/></svg></span><span><b></b><small></small></span><svg class="chev"><use href="#i-back"/></svg>`;
  b.querySelector('b').textContent = tr('Play together');
  b.addEventListener('click', openPanel);
  box.prepend(b);
  syncRow();
}
function syncRow() { const s = $('#tgRow small'); if (s) s.textContent = T.on ? tr(`On · ${T.members.size} iPads`) : tr('This score on the iPads near you; everyone writes on it'); }
function buildPanel() {
  if ($('#panel-together')) return;
  const p = el('aside', 'panel'); p.id = 'panel-together'; p.hidden = true; p.setAttribute('aria-label', tr('Play together'));
  p.innerHTML = `<div class="panel-head"><button class="icon-btn small tg-back" aria-label="Back"><svg><use href="#i-back"/></svg></button><h2></h2><button class="icon-btn small" data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
    <div class="panel-body"><p class="hint tg-intro"></p>
      <div class="set-rows"><label class="set-row tg-me"><span class="tg-face"></span><span><small class="tg-seen"></small><input class="tg-nameIn" maxlength="40" autocomplete="off" autocapitalize="words"></span></label></div>
      <div class="ctl-head tg-nearh"><span></span></div><div class="set-rows tg-near"></div>
      <p class="hint tg-foot"></p>
      <div class="tg-on" hidden><button class="btn danger-text tg-leave"></button></div></div>`;
  document.body.append(p);
  p.querySelector('h2').textContent = tr('Play together');
  p.querySelector('.tg-intro').textContent = tr('Everyone sees this score and can write on it, each in their own colour. Pages turn together.');
  p.querySelector('.tg-seen').textContent = tr('Your name, as the others see it');
  const nameIn = p.querySelector('.tg-nameIn'); nameIn.placeholder = tr('Type your name');
  nameIn.addEventListener('change', () => { C.setName(nameIn.value); nameChanged(); drawPanel(); });
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameIn.blur(); });
  p.querySelector('.tg-nearh span').textContent = tr('iPads near you');
  p.querySelector('.tg-foot').textContent = tr('Only iPads close to you appear, and nobody joins without accepting.');
  p.querySelector('.tg-leave').textContent = tr('Leave');
  p.querySelector('.tg-back').addEventListener('click', () => { post({ op: 'look', on: T.on && T.host }); C.showPanel('settings'); });
  p.querySelector('[data-close]').addEventListener('click', () => { post({ op: 'look', on: T.on && T.host }); C.hidePanel(); });
  p.querySelector('.tg-leave').addEventListener('click', () => { C.hidePanel(); leave(); });
}
function drawPanel() {
  const p = $('#panel-together'); if (!p) return;
  const me = T.members.get(T.you);
  const f = p.querySelector('.tg-face'); f.textContent = ini(hasName() ? myName() : '?'); f.style.background = (me && me.color) || COLORS[0];
  const i = p.querySelector('.tg-nameIn'); if (document.activeElement !== i) i.value = (C.S().nearName || '').trim();
  p.querySelector('.tg-on').hidden = !T.on;
  drawNear();
}
function drawNear() {
  const box = $('#panel-together .tg-near'); if (!box) return; box.textContent = '';
  if (T.on && !T.host) { box.append(el('div', 'set-row tg-wait', tr('Only the one who started can invite more.'))); return; }
  const list = T.peers;
  if (!list.length) { const r = el('div', 'set-row tg-wait'); r.append(el('i', 'tg-spin'), el('span', '', tr('Looking for iPads with Stand open…'))); box.append(r); return; }
  for (const x of list) {
    const r = el('div', 'set-row tg-peer');
    const fc = el('span', 'tg-face', ini(x.name)); fc.style.background = '#8A90A2';
    const tx = el('span'); tx.append(el('b', '', x.name), el('small', '', x.kind === 'iPhone' ? 'iPhone' : /^Android/.test(x.kind || '') ? 'Android' : 'iPad'));
    const mb = T.members.get(x.id), st = T.asked.get(x.id);
    const b = el('button', 'btn small ' + (mb && !mb.away ? 'tg-in' : st ? '' : 'primary'), tr(mb && !mb.away ? 'Joined' : st ? 'Waiting…' : 'Invite'));
    b.disabled = !!(mb && !mb.away) || !!st;
    b.addEventListener('click', () => invite(x));
    r.append(fc, tx, b); box.append(r);
  }
}
// the ball pill, in the row at the bottom with the metronome and the others (the same height)
function buildPill() {
  if ($('#tgPill')) return;
  const dock = $('#dock'), sc = $('#score'); if (!dock || !sc) return;
  const p = el('div', 'pill tg-pill'); p.id = 'tgPill'; p.hidden = true;
  dock.prepend(p);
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
    b.style.background = mb.color; b.style.setProperty('--c', mb.color); b.setAttribute('aria-label', mb.name);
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
function drawAll() {
  // (once a frame at most: many words in a moment draw once)
  if (T.drawRaf) return;
  T.drawRaf = requestAnimationFrame(() => { T.drawRaf = 0; try { drawPill(); syncRow(); drawPanel(); } catch (e) { console.warn('together draw', e); } });
}
// ⋯ : who is here, your two choices, invite, share a score; Leave and Done at the bottom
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
  const sw = (label, sub, on, fn) => {
    const r = el('label', 'set-row'); const t = el('span'); t.append(el('b', '', tr(label)), el('small', '', tr(sub)));
    const s = el('span', 'switch'); const i = el('input'); i.type = 'checkbox'; i.checked = on; s.append(i, el('span'));
    i.addEventListener('change', () => fn(i.checked)); r.append(t, s); return r;
  };
  const h = el('div', 'ctl-head tg-forme'); h.append(el('span', '', tr('For you'))); box.append(h);
  const rows = el('div', 'set-rows');
  rows.append(sw('Turn my pages with the others', 'When someone turns, your page turns too.', T.follow, (v) => { T.follow = v; const s = C.S(); s.togetherFollow = v; C.saveSettings(); }));
  rows.append(sw('Others can write on my part', 'Their markings appear in your part, in their colour.', T.allow !== false, (v) => { T.allow = v; const s = C.S(); s.togetherAllow = v; C.saveSettings(); const me = T.members.get(T.you); if (me) me.allow = v; say({ t: 'allow', allow: v }); if (T.host) sendRoster(); drawPill(); }));
  box.append(rows);
  const acts = el('div', 'set-rows tg-acts2');
  const go = (label, fn) => { const b = el('button', 'set-row set-go'); b.append(el('span', '', tr(label))); b.insertAdjacentHTML('beforeend', '<svg class="chev"><use href="#i-back"/></svg>'); b.addEventListener('click', fn); return b; };
  const close = () => back.remove();
  if (T.host) acts.append(go('Invite more iPads', () => { close(); openPanel(); }));
  acts.append(go('Share a score with everyone', async () => {
    close();
    const { choose } = await import('./dialog.js');
    const list2 = C.scores().filter((s) => s.fileId && s.kind !== 'paper' && s.kind !== 'comp' && !s.preview && !s.tgTemp).sort((a, b) => (b.opened || b.added || 0) - (a.opened || a.added || 0)).slice(0, 40);
    const id = await choose(tr('Share a score'), list2.map((s) => ({ id: s.id, title: s.title, sub: s.composer || '' })), { sub: tr('Everyone switches to it. Those who do not have it get a copy.') });
    if (!id) return;
    await fpOf(id).catch(() => '');
    T.look = ''; T.mine = id;
    if (C.now().sc !== id) await C.openScore(id);
    say({ t: 'share', sc: wire(id), title: titleOf(id) });
    if (!T.host) say({ t: 'where', sc: wire(id), title: titleOf(id), page: 0, mine: wire(id) });
  }));
  box.append(acts);
  const foot = el('div', 'tg-foot2');
  const lv = el('button', 'btn danger-text tg-leave2', tr('Leave')); const ok = el('button', 'btn primary tg-done', tr('Done'));
  foot.append(lv, ok);
  box.append(foot); back.append(box); document.body.append(back);
  ok.addEventListener('click', close); back.addEventListener('click', (e) => { if (e.target === back) close(); });
  lv.addEventListener('click', () => { close(); leave(); });
}

// (tests)
export const __together = { T, FP, wire, local, scorePackage, importPackage, onNative, finish, applyStruct };
