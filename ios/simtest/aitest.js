// Stand AI's own self-test, run inside the real app (iOS Simulator, WKWebView) when it is started with
// -standSelfTest: the neural network loads in its thread, hears the notes of a recording, and listens
// live. Each step writes "SELFTEST ok|FAIL <step> <detail>" to the events log.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (t) => { try { window.webkit.messageHandlers.standDiag.postMessage({ op: 'log', text: String(t).slice(0, 290) }); } catch {} };
const R = { ok: 0, fail: 0 };
async function step(name, fn, ms = 120000) {
  const t0 = Date.now();
  try {
    const r = await Promise.race([fn(), sleep(ms).then(() => { throw new Error('took more than ' + ms / 1000 + ' s'); })]);
    if (r === false) throw new Error('check failed');
    R.ok++; say(`SELFTEST ok ${name} ${Date.now() - t0}ms ${typeof r === 'string' ? r : ''}`);
  } catch (e) { R.fail++; say(`SELFTEST FAIL ${name} ${(e && e.message) || e}`); }
}
(async () => {
  await sleep(4000);
  // the iPad–iPhone fast lane, both ends inside this app: proving the pair key, encrypted messages,
  // a picture and a file, keepalive while idle, a wrong key turned away; then Bonjour finds it
  const native = (op, cb) => new Promise((res, rej) => {
    const H = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.standPeer;
    if (!H) { rej(new Error('no native link')); return; }
    window[cb] = (ok, detail) => { if (ok) res(detail); else rej(new Error(detail)); };
    H.postMessage({ op });
  });
  await step('Link: the fast lane, end to end', () => native('fastSelfTest', 'standFastSelfTest'), 40000);
  await step('Link: the fast lane is found with Bonjour', () => native('fastSelfTestBonjour', 'standFastSelfTestBonjour'), 20000);
  // every picture the page shows is inside the app (the welcome's pictures were once left out of it)
  await step('Pictures: every one on the page is in the app', async () => {
    const srcs = [...new Set([...document.querySelectorAll('img[src]')].map((i) => i.getAttribute('src')).filter((u) => u && !/^(data|blob|https?):/.test(u)))];
    const bad = [];
    for (const u of srcs) { try { const r = await fetch(u); if (!r.ok || !(await r.blob()).size) bad.push(u); } catch { bad.push(u); } }
    if (bad.length) throw new Error('missing: ' + bad.join(', '));
    return srcs.length + ' pictures';
  }, 30000);
  // The Record panel's camera inside the real app (WKWebView): it must open with its microphone
  // even while the sound is set to play only (it was refused: "AudioSession category is not compatible")
  await step('Record: the camera opens in the app', async () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const V = await import('./video.js');
    const r = new V.VideoRecorder(); const out = [];
    for (const [f, sh] of [['user', 'portrait'], ['user', 'landscape'], ['environment', 'portrait']]) {
      try { const st = await r.open(f, sh, { canvas: sh !== V.devShape() }); if (!st.getVideoTracks().length) throw new Error('no picture'); out.push(`${f}/${sh} ok a=${st.getAudioTracks().length}`); }
      catch (e) { r.close(); throw new Error(`${f}/${sh}: ${e && e.name}: ${e && e.message}`); }
      r.close();
    }
    return out.join(', ');
  }, 40000);
  const P = await import('./ai/pitchnet.js');
  await step('AI: the network in its thread', async () => { const r = await P.netWindow(new Float32Array(P.NET_SR * 2 - 256)); return r && r.T > 100 ? `T ${r.T}` : false; });
  await step('AI: hears the notes of a recording', async () => {
    const sr = 48000, n = sr * 8, pcm = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / sr; pcm[i] = t < 4 ? 0.3 * Math.sin(2 * Math.PI * 220 * t) + 0.1 * Math.sin(2 * Math.PI * 440 * t) : 0.2 * Math.sin(2 * Math.PI * 554.37 * t) + 0.2 * Math.sin(2 * Math.PI * 659.26 * t); }
    const t0 = performance.now();
    const h = await P.hearNotes(pcm, sr, 0, 8, () => {});
    const top = (i) => { let b = 0; for (let k = 1; k < 88; k++) if (h.note[i * 88 + k] > h.note[i * 88 + b]) b = k; return b + 21; };
    const a = top(Math.round(P.NET_FPS * 2)), c = top(Math.round(P.NET_FPS * 6));
    const ok = a === 57 && (c === 73 || c === 76);
    if (!ok) throw new Error(`heard ${a}, ${c}`);
    return `A3 then C#5/E5 heard, ${Math.round(performance.now() - t0)} ms for 8 s`;
  });
  await step('AI: the live ear', async () => {
    const { LiveEar } = await import('./ai/liveear.js');
    const ctx = new AudioContext(); try { await ctx.resume(); } catch {}
    const osc = ctx.createOscillator(); osc.frequency.value = 196; const g = ctx.createGain(); g.gain.value = 0.3; osc.connect(g); osc.start();
    const ear = new LiveEar(); await ear.attach(ctx, g);
    await sleep(3000);
    const c = await ear.chromaAfter(performance.now() - 300);
    ear.detach(); osc.stop();
    if (!c) throw new Error(`nothing heard yet (sound ${ctx.state}; a slow simulator)`);
    let b = 0; for (let i = 1; i < 12; i++) if (c[i] > c[b]) b = i;
    if (b !== 7) throw new Error('heard pitch class ' + b);
    return `G heard (${c[7].toFixed(2)})`;
  });
  // Capture's staff reader inside the real app (WKWebView, WebAssembly): page 1 of the Bach suite in
  // the app's examples, its lines found by Stand's reader, each line read by the network
  await step('Capture: the staff reader reads a page', async () => {
    const pdfjs = await import('../vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
    const doc = await pdfjs.getDocument(new URL('../examples/bach-cello-suite-3.pdf', import.meta.url).href).promise;
    const pg = await doc.getPage(1); const vp = pg.getViewport({ scale: 2 });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    const NN = await import('./omr-nn.js');
    const t0 = performance.now(); const N = await NN.nnLoad(); const tl = performance.now() - t0;
    if (!N) throw new Error('the network did not load');
    const t1 = performance.now(); const res = await NN.recogniseCapture(c, { lines: 'all' }); const tr = performance.now() - t1;
    if (!res || !res.nn) throw new Error('read without the network');
    const used = res.nn.filter((q) => q.use === 'net').length, ms = res.nn.map((q) => q.ms);
    if (!used || res.notes.length < 40) throw new Error(`${res.notes.length} notes, ${used} lines by the network`);
    return `load ${Math.round(tl)} ms, page ${Math.round(tr)} ms, ${res.nn.length} lines (${used} by the network, ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)} ms a line), ${res.notes.length} notes`;
  }, 300000);
  say(`SELFTEST DONE ok ${R.ok} fail ${R.fail}`);
})();
