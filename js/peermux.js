// Two ways to reach Stand nearby, seen by the page as one (together.js, nearshare.js):
//   a — the device's own way: Apple's MultipeerConnectivity between iPads and iPhones (StandTogether.swift,
//       StandNearbyShare.swift); on Android, Google's Nearby Connections when there is one;
//   b — the same Wi-Fi: Stand's own connection, the same on iPad, iPhone and Android (StandLan.swift,
//       StandLan.kt), so an iPad and an Android tablet find each other too.
// Both speak the same words to the page (the ones each side always had). Here: one list of the devices
// found (one seen both ways is shown once, and the device's own way is used for it, as before); each
// word goes the way its device was found; a file to several, some each way, is answered once both ways
// have it. With only one way there, everything simply passes through it, as before.
const handlers = () => (window.webkit && window.webkit.messageHandlers) || null;

export function makeMux({ a, b, onEvent, kind }) {
  const H = (n) => { const h = handlers(); return (h && h[n]) || null; };
  const has = (x) => !!H(x === 'a' ? a : b);
  const S = { list: { a: [], b: [] }, up: { a: new Set(), b: new Set() }, inviteFrom: null, out: null, files: new Map() };
  const postTo = (x, m) => { try { const h = H(x === 'a' ? a : b); if (h) h.postMessage(m); } catch {} };
  const both = (m) => { if (has('a')) postTo('a', m); if (has('b')) postTo('b', m); };
  // the way a device is reached: the way it is connected, else the way it was found (the device's own first)
  const wayOf = (id) => {
    for (const x of ['a', 'b']) if (has(x) && S.up[x].has(id)) return x;
    for (const x of ['a', 'b']) if (has(x) && S.list[x].some((p) => p.id === id)) return x;
    return has('a') ? 'a' : 'b';
  };
  const merged = () => {
    const seen = new Set(S.list.a.map((p) => p.id));
    return [...S.list.a, ...S.list.b.filter((p) => !seen.has(p.id))].sort((p, q) => String(p.name).localeCompare(String(q.name)));
  };
  const emit = (t, d) => { try { onEvent(t, d); } catch (e) { console.warn('peers', e); } };
  const fromWay = (x) => (type, d) => {
    d = d || {};
    if (type === 'peers') { S.list[x] = d.list || []; emit('peers', { list: merged() }); return; }
    if (type === 'joined' && d.id) S.up[x].add(d.id);
    if (type === 'left' && d.id) S.up[x].delete(d.id);
    if (type === 'invite') S.inviteFrom = x;
    if ((type === 'chunk' || type === 'sent') && d.id && S.files.has(d.id)) {
      // (a file going both ways: one answer for each piece, and one when both ways have it all)
      const f = S.files.get(d.id);
      if (type === 'chunk') { f.acks.add(x); if (f.acks.size < f.ways.length) return; f.acks = new Set(); }
      else { f.done.add(x); if (d.error && !f.err) f.err = d.error; if (f.done.size < f.ways.length) return; S.files.delete(d.id); d = { ...d, error: f.err || undefined }; if (!d.error) delete d.error; }
    }
    emit(type, d);
  };
  window[a] = fromWay('a');
  window[b] = fromWay('b');

  function post(m) {
    const op = m && m.op;
    if (!has('a') || !has('b')) { postTo(has('a') ? 'a' : 'b', m); return; }
    if (kind === 'share') {
      if (op === 'offer') { S.out = wayOf(m.to); postTo(S.out, m); }
      else if (op === 'answer') postTo(S.inviteFrom || 'a', m);
      else if (op === 'say') postTo(m.to === 'from' ? (S.inviteFrom || 'a') : (S.out || 'a'), m);
      else if (op === 'fileBegin' || op === 'fileChunk' || op === 'fileEnd' || op === 'sendPath') postTo(S.out || 'a', m);
      else both(m);
      return;
    }
    if (op === 'invite' || op === 'drop') postTo(wayOf(op === 'drop' ? m.id : m.to), m);
    else if (op === 'answer') postTo(S.inviteFrom || 'a', m);
    else if (op === 'send') { if (m.to) postTo(wayOf(m.to), m); else both(m); }
    else if (op === 'fileBegin') {
      const to = m.to || [];
      const ways = ['a', 'b'].filter((x) => (to.length ? to.some((id) => wayOf(id) === x) : S.up[x].size > 0));
      if (!ways.length) { setTimeout(() => emit('sent', { id: m.id, error: 'The others are no longer connected.' }), 0); return; }
      S.files.set(m.id, { ways, acks: new Set(), done: new Set(), err: null });
      for (const x of ways) postTo(x, { ...m, to: to.filter((id) => wayOf(id) === x) });
    } else if (op === 'fileChunk' || op === 'fileEnd') {
      const f = S.files.get(m.id);
      if (f) for (const x of f.ways) postTo(x, m); else both(m);
    } else both(m);
  }
  return { ok: () => has('a') || has('b'), post };
}
