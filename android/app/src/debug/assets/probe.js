// Test builds only: walks through Stand by itself so the build workflow can take pictures and
// read what happened ("STANDPROBE" lines in the device log). Never in the Google Play build.
(async () => {
  const say = (step, ok, more) => console.error('STANDPROBE ' + JSON.stringify({ step, ok: !!ok, more: more || '' }));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const errs = () => (window.__standErrs || []).slice(0, 5).join(' | ');
  try {
    say('loaded', !!$('#welcome') && !!$('#grid'), 'w=' + innerWidth + ' h=' + innerHeight + ' ua=' + navigator.userAgent.replace(/.*Chrome\//, 'Chrome/').slice(0, 20));
    await sleep(4000);
    say('welcome', $('#welcome') && !$('#welcome').hidden, errs());
    window.__probeShot && 0;
    await sleep(500); console.error('STANDSHOT welcome'); await sleep(2500);
    $('#wlSkip') ? $('#wlSkip').click() : $('#welGo') && $('#welGo').click();
    await sleep(1500); document.querySelector('.tour-skip')?.click(); await sleep(1000);
    say('library', $('#welcome').hidden, errs());
    console.error('STANDSHOT library'); await sleep(2500);
    const sb = $('#sampleBtn'); say('sample button', !!sb);
    if (sb) { sb.click(); }
    for (let i = 0; i < 40 && !(document.querySelector('#score canvas') && document.querySelector('#score canvas').width > 300); i++) await sleep(500);
    const c = document.querySelector('#score canvas');
    say('score shown', c && c.width > 300, c ? c.width + 'x' + c.height : errs());
    console.error('STANDSHOT score'); await sleep(2500);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true }));
    await sleep(1500); say('page turned', true, errs());
    console.error('STANDSHOT turned'); await sleep(2500);
    // the backup, in the Stand folder of the tablet (Files › Documents › Stand)
    document.querySelector('.tour-skip')?.click(); await sleep(500);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(800);
    $('#backBtn')?.click(); await sleep(1500);
    say('caps', true, JSON.stringify(window.standCaps));
    $('[data-panel="app"]')?.click(); await sleep(800);
    $('[data-panel="backup"]')?.click(); await sleep(1000);
    $('#bkMake')?.click();
    for (let i = 0; i < 180 && !/Backed up/.test(($('#bkStateTitle') || {}).textContent || ''); i++) await sleep(500);
    say('backup made', /Backed up/.test(($('#bkStateTitle') || {}).textContent || ''), ($('#bkStateTitle') || {}).textContent);
    console.error('STANDSHOT backup'); await sleep(2500);
    // the tuner (the microphone: allowed beforehand by the test)
    document.querySelectorAll('.panel:not([hidden]) [data-close]').forEach((x) => x.click()); await sleep(800);
    $('[data-tile="tuner"]')?.click(); await sleep(4000);
    const toastT = (($('#toast') || {}).textContent || '').trim();
    say('tuner', !/microphone/i.test(toastT), toastT);
    console.error('STANDSHOT tuner'); await sleep(2500);
    document.querySelectorAll('.panel:not([hidden]) [data-close]').forEach((x) => x.click()); await sleep(800);
    // Listen → YouTube, as on the iPad: the app looks on YouTube and the videos found come back to Stand
    try {
      const was = window.standMediaEvent; let got = null;
      window.standMediaEvent = (m) => { if (m && m.op === 'found' && m.rid === 4242) got = m; else if (was) was(m); };
      window.webkit.messageHandlers.standMedia.postMessage({ op: 'find', q: 'Bach cello suite 1 prelude', rid: 4242, svc: 'yt' });
      for (let i = 0; i < 30 && !got; i++) await sleep(500);
      window.standMediaEvent = was;
      const it = got && got.items || [];
      say('youtube search', got && got.ok && it.length >= 3, it.length + ' found; first: ' + (it[0] ? it[0].title.slice(0, 40) + ' / ' + it[0].len : 'none'));
    } catch (e) { say('youtube search', false, String(e && e.message)); }
    // the tablet's own parts (StandExtras.kt): each answers, nothing breaks
    const H = window.webkit.messageHandlers;
    const wait = async (name, test, ms) => { const was = window[name]; let got = null; window[name] = (m) => { if (test(m)) got = m; else if (was) was(m); }; return { done: async () => { for (let i = 0; i < ms / 250 && !got; i++) await sleep(250); window[name] = was; return got; } }; };
    try {
      const w = await wait('standMediaEvent', (m) => m && m.op === 'found' && m.rid === 4343, 15000);
      H.standMedia.postMessage({ op: 'find', q: 'Bach cello suite 1 prelude', rid: 4343, svc: 'am' });
      const g = await w.done(); const it = g && g.items || [];
      say('apple music search', g && g.ok && it.length >= 3, it.length + ' found');
    } catch (e) { say('apple music search', false, String(e && e.message)); }
    try {
      const c = document.createElement('canvas'); c.width = 900; c.height = 220; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 220); x.fillStyle = '#000'; x.font = 'bold 64px serif'; x.fillText('Cello Sonata', 60, 90); x.font = '36px serif'; x.fillText('Johannes Brahms', 60, 170);
      const w = await wait('standRecognized', (m) => m && m.id === 'probe1', 20000);
      H.standRecognize.postMessage({ id: 'probe1', png: c.toDataURL('image/png').split(',')[1], words: [], lines: true });
      const g = await w.done();
      say('read text', g && /Sonata/i.test(g.text) && (g.lines || []).length >= 2, g ? g.text.slice(0, 60) + ' / ' + (g.lines || []).length + ' lines' : 'no answer');
    } catch (e) { say('read text', false, String(e && e.message)); }
    try {
      const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d');
      x.fillStyle = '#9cc'; x.fillRect(0, 0, 400, 300); x.fillStyle = '#c33'; x.beginPath(); x.arc(200, 160, 90, 0, 7); x.fill();
      const w = await wait('standCutoutDone', (m) => m && m.id === 'probe2', 40000);
      H.standCutout.postMessage({ id: 'probe2', img: c.toDataURL('image/jpeg').split(',')[1] });
      const g = await w.done();
      say('cutout answers', !!g, g ? (g.png ? 'mask ' + g.png.length + ' chars' : 'nothing found (allowed)') : 'no answer');
    } catch (e) { say('cutout answers', false, String(e && e.message)); }
    try {
      const w = await wait('standNotifyState', (m) => !!m, 5000);
      H.standNotify.postMessage({ op: 'state' });
      const g = await w.done(); say('reminders state', !!g, JSON.stringify(g));
      H.standTick.postMessage({}); H.standTap.postMessage({ on: true, sensitivity: 0.6 }); await sleep(800); H.standTap.postMessage({ on: false });
      say('tick and tap', true, 'caps face ' + window.standCaps.face + ', tap ' + window.standCaps.tap);
    } catch (e) { say('reminders state', false, String(e && e.message)); }
    // a YouTube video, in Stand's own floating player
    try {
      window.__openMedia('https://www.youtube.com/watch?v=jNQXAC9IVRw', 'Test video');
      await sleep(12000);
      const fr = document.querySelector('.media-float iframe');
      say('video', !!fr, fr ? fr.src.slice(0, 60) : 'no player');
      console.error('STANDSHOT video'); await sleep(2500);
    } catch (e) { say('video', false, String(e && e.message)); }
    // Find a score: a Mutopia PDF comes straight onto the stand (the page over Stand, the file brought in)
    try {
      const before = document.querySelectorAll('#grid .card:not(.folder)').length;
      window.webkit.messageHandlers.standOpen.postMessage({ url: 'https://www.mutopiaproject.org/ftp/BachJS/BWV1087/bwv-1087-01/bwv-1087-01-a4.pdf', title: '14 Canons - 1', composer: 'Johann Sebastian Bach' });
      let ok = false;
      for (let i = 0; i < 90 && !ok; i++) { await sleep(1000); ok = document.querySelectorAll('#grid .card:not(.folder)').length > before || !$('#score').hidden || /^Added:/.test((($('#toast') || {}).textContent || '')); }   // (on a phone the library is a list, not the grid: the message says it came in)
      say('score from Mutopia', ok, (($('#toast') || {}).textContent || '').slice(0, 80));
      console.error('STANDSHOT mutopia'); await sleep(2500);
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(800); $('#backBtn')?.click(); await sleep(1500);
    } catch (e) { say('score from Mutopia', false, String(e && e.message)); }
    // the strips behind Android's bars take the page's colour
    say('bar colour', !!window.__standBg, window.__standBg || 'not sent');
    // sharing a file (a recording, a PDF): Android's share sheet opens (the test closes it with Back)
    try { window.webkit.messageHandlers.standShare.postMessage({ name: 'Stand test.txt', data: btoa('Stand') }); } catch (e) { say('share', false, String(e.message)); }
    await sleep(3000); console.error('STANDSHOT share'); await sleep(4000);
    say('share closed by Back, Stand still open', document.visibilityState === 'visible');
    // Back at the library with nothing open: Stand stays (a hint says Back again leaves)
    document.querySelectorAll('.panel:not([hidden]) [data-close]').forEach((x) => x.click()); await sleep(1500);
    console.error('STANDSHOT backidle'); await sleep(5000);
    say('one Back at the library keeps Stand open', document.visibilityState === 'visible', document.visibilityState);
    // Play together and Send nearby over the Wi-Fi (StandLan.kt), with a stand-in device on the computer
    // the emulator runs on (android/ci/lanpeer.py, reached at 10.0.2.2)
    for (const [hn, svc] of [['standLanTogether', 'play'], ['standLanNear', 'share']]) {
      try {
        const Hh = window.webkit.messageHandlers[hn]; const was = window[hn]; const ev = [];
        window[hn] = (t, d) => { ev.push([t, d || {}]); };
        const wait = async (pred, ms) => { for (let i = 0; i < ms / 200; i++) { const e = ev.find(pred); if (e) return e; await sleep(200); } return null; };
        Hh.postMessage({ op: 'start', name: 'Probe', visible: true });
        Hh.postMessage({ op: 'look', on: true });
        Hh.postMessage({ op: 'testAt', t: 'pyhost', n: 'Test peer', k: 'iPad', host: '10.0.2.2', port: 47123 });
        const seen = await wait(([t, d]) => t === 'peers' && (d.list || []).some((p) => p.id === 'pyhost'), 8000);
        const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
        const blob = new Uint8Array(300000); for (let i = 0; i < blob.length; i++) blob[i] = (i * 7) & 255;
        let res = [];
        if (svc === 'play') {
          Hh.postMessage({ op: 'invite', to: 'pyhost', ctx: { sid: 'probe', title: 'Probe' } });
          const j = await wait(([t]) => t === 'joined', 10000);
          Hh.postMessage({ op: 'send', data: '{"t":"probe","n":1}' });
          const said = await wait(([t, d]) => t === 'said' && d.data === '{"t":"probe","n":1}', 8000);
          Hh.postMessage({ op: 'fileBegin', id: 'pf1', name: 'probe.standplay', to: [] });
          for (let o = 0; o < blob.length; o += 100000) { const n0 = ev.filter(([t]) => t === 'chunk').length; Hh.postMessage({ op: 'fileChunk', id: 'pf1', data: b64(blob.subarray(o, o + 100000)) }); await wait(() => ev.filter(([t]) => t === 'chunk').length > n0, 5000); }
          Hh.postMessage({ op: 'fileEnd', id: 'pf1' });
          const sent = await wait(([t, d]) => t === 'sent' && d.id === 'pf1', 15000);
          const fin = await wait(([t]) => t === 'file', 15000);
          let size = -1; if (fin && fin[1].path) { try { size = (await (await fetch(fin[1].path)).arrayBuffer()).byteLength; } catch {} }
          res = [!!seen, !!j, !!said, sent && !sent[1].error, size === 100000];
          say('wifi play together', res.every(Boolean), 'found ' + !!seen + ', joined ' + !!j + ', words both ways ' + !!said + ', file out ' + (sent ? (sent[1].error || 'ok') : 'none') + ', file in ' + size + ' bytes');
          Hh.postMessage({ op: 'leave' });
        } else {
          Hh.postMessage({ op: 'offer', to: 'pyhost', ctx: { what: 'probe', bytes: 300000 } });
          const off = await wait(([t]) => t === 'offer', 12000);
          Hh.postMessage({ op: 'say', data: '{"t":"probe"}' });
          const said = await wait(([t, d]) => t === 'said' && d.dir === 'out', 8000);
          Hh.postMessage({ op: 'fileBegin', id: 'sf1', name: JSON.stringify({ ext: 'bin', n: 'probe' }) });
          Hh.postMessage({ op: 'fileChunk', id: 'sf1', data: b64(blob) }); await wait(([t]) => t === 'chunk', 5000);
          Hh.postMessage({ op: 'fileEnd', id: 'sf1' });
          const sent = await wait(([t, d]) => t === 'sent' && d.id === 'sf1', 15000);
          res = [!!seen, off && off[1].ok, !!said, sent && !sent[1].error];
          say('wifi send nearby', res.every(Boolean), 'found ' + !!seen + ', accepted ' + (off ? JSON.stringify(off[1]) : 'none') + ', words ' + !!said + ', file ' + (sent ? (sent[1].error || 'ok') : 'none'));
          Hh.postMessage({ op: 'end' });
        }
        Hh.postMessage({ op: 'look', on: false });
        window[hn] = was;
      } catch (e) { say('wifi ' + svc, false, String(e && e.message)); }
    }
    // turning the pages of a scanned score (made here: big photographed pages, as from a scanner) —
    // how long each new page takes to be on the screen, the first time and when turned back to
    try {
      const pages = [];
      for (let p = 0; p < 8; p++) {
        const c = document.createElement('canvas'); c.width = 2480; c.height = 3508; const x = c.getContext('2d');
        x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, c.width, c.height);
        const im = x.getImageData(0, 0, c.width, 600); for (let k = 0; k < im.data.length; k += 4) { const n = (Math.random() * 18) | 0; im.data[k] -= n; im.data[k + 1] -= n; im.data[k + 2] -= n; }
        for (let y = 0; y < c.height; y += 600) x.putImageData(im, 0, y);
        x.fillStyle = '#111'; x.font = 'bold 110px serif'; x.fillText('Etude ' + (p + 1), 900, 260);
        for (let st = 0; st < 11; st++) { const y0 = 420 + st * 290; for (let l = 0; l < 5; l++) x.fillRect(150, y0 + l * 26, 2180, 4);
          for (let n = 0; n < 34; n++) { x.beginPath(); x.ellipse(220 + n * 62, y0 + ((n * 37 + st * 11) % 9) * 13, 17, 12, -0.4, 0, 7); x.fill(); x.fillRect(234 + n * 62, y0 - 70 + ((n * 37 + st * 11) % 9) * 13, 4, 70); } }
        const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88)); pages.push(new Uint8Array(await b.arrayBuffer()));
      }
      // a PDF of them (one picture a page, as a scanner writes it)
      const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
      const put = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
      put('%PDF-1.4\n'); const n = pages.length; const obj = (id, body) => { offs[id] = len; put(id + ' 0 obj\n'); body(); put('\nendobj\n'); };
      obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
      obj(2, () => put('<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>'));
      pages.forEach((jpg, i) => { const pid = 3 + i * 3;
        obj(pid, () => put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ' + (pid + 1) + ' 0 R >> >> /Contents ' + (pid + 2) + ' 0 R >>'));
        obj(pid + 1, () => { put('<< /Type /XObject /Subtype /Image /Width 2480 /Height 3508 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n'); put(jpg); put('\nendstream'); });
        const cs = 'q 595 0 0 842 0 0 cm /Im0 Do Q'; obj(pid + 2, () => put('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream')); });
      const xref = len; let t = 'xref\n0 ' + (3 + n * 3) + '\n0000000000 65535 f \n'; for (let i = 1; i < 3 + n * 3; i++) t += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
      put(t + 'trailer\n<< /Size ' + (3 + n * 3) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
      const file = new File(parts, 'Probe scan.pdf', { type: 'application/pdf' });
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(500); $('#backBtn')?.click(); await sleep(1500);
      const inp = $('#importInput'); const dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
      let card = null; for (let i = 0; i < 60 && !card; i++) { await sleep(500); card = [...document.querySelectorAll('#grid .card')].find((c) => /Probe scan/i.test(c.textContent)); }
      if (!card) { say('scan turns', false, 'not imported: ' + errs()); throw 0; }
      await sleep(3000); card.click();
      for (let i = 0; i < 40 && !(document.querySelector('#stage canvas.art') && document.querySelector('#stage canvas.art').width > 300); i++) await sleep(250);
      const drawn = () => { const pg = document.querySelector('#stage .pg canvas.art'); if (!pg || !pg.width) return false; const d = pg.getContext('2d').getImageData(0, Math.floor(pg.height * 0.3), pg.width, 3).data; let dark = 0; for (let k = 0; k < d.length; k += 16) if (d[k] < 120) dark++; return dark > 3; };
      const turnOnce = async (dir) => { const lab0 = $('#pageLabel').textContent; const t0 = performance.now(); window.standTurn(dir);
        for (;;) { await new Promise((r) => requestAnimationFrame(r)); if ($('#pageLabel').textContent !== lab0 && drawn()) return Math.round(performance.now() - t0); if (performance.now() - t0 > 8000) return -1; } };
      await sleep(1500); if (!drawn()) say('scan opened', false, 'label ' + ($('#pageLabel') || {}).textContent + ' ' + errs());
      const first = []; for (let i = 0; i < 5; i++) { first.push(await turnOnce(1)); await sleep(1500); }
      const back = []; for (let i = 0; i < 4; i++) { back.push(await turnOnce(-1)); await sleep(800); }
      await sleep(6000); const later = []; for (let i = 0; i < 6; i++) { later.push(await turnOnce(1)); await sleep(600); }
      say('scan turns', first.filter((x) => x >= 0).length >= 3, 'new pages ' + first.join(',') + ' ms; back ' + back.join(',') + '; after a while ' + later.join(',') + ' (' + navigator.hardwareConcurrency + ' cores)');
    } catch (e) { if (e !== 0) say('scan turns', false, String(e && e.message)); }
    say('done', !(window.__standErrs || []).length, errs());
  } catch (e) { say('probe failed', false, String(e && e.message || e)); }
})();
