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
    say('done', !(window.__standErrs || []).length, errs());
  } catch (e) { say('probe failed', false, String(e && e.message || e)); }
})();
