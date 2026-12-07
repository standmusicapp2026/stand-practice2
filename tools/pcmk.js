// Mockups of the 14 writing-tool changes, drawn over the real app (only for pictures; not app code).
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const root = document.createElement('div'); root.id = 'mk';
  root.style.cssText = 'position:fixed;inset:0;z-index:9999;pointer-events:none;font-family:var(--font, -apple-system, system-ui, sans-serif);color:var(--ink,#1c1c1e)';
  document.body.appendChild(root);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', innerWidth); svg.setAttribute('height', innerHeight);
  svg.style.cssText = `position:absolute;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;overflow:visible`; root.appendChild(svg);
  const el = (tag, css, html, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (html != null) e.innerHTML = html; par.appendChild(e); return e; };
  const S = (tag, at, par = svg) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); par.appendChild(e); return e; };
  const panel = (x, y, w, html) => el('div', `position:absolute;left:${x}px;top:${y}px;width:${w}px;padding:14px;border-radius:18px;background:var(--surface-solid,#fff);border:1px solid var(--line,rgba(0,0,0,.08));box-shadow:0 12px 40px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:12px;font-size:14px`, html);
  const BLUE = '#1f3b8f';
  // smooth points through a list (Catmull-Rom)
  const smooth = (P, n = 8) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2; for (let t = 0; t < 1; t += 1 / n) { const t2 = t * t, t3 = t2 * t; o.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3))); } } o.push(P[P.length - 1]); return o; };
  // a stroke whose width follows w(t), t from 0 to 1
  const stroke = (P, w, color, op = 1, par = svg) => {
    const Q = smooth(P), L = [], R = [];
    Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const h = (typeof w === 'function' ? w(i / (Q.length - 1)) : w) / 2; L.push([q[0] - dy * h, q[1] + dx * h]); R.push([q[0] + dy * h, q[1] - dx * h]); });
    const pts = L.concat(R.reverse()).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
    return S('polygon', { points: pts, fill: color, 'fill-opacity': op, 'stroke-linejoin': 'round' }, par);
  };
  const line = (P, w, color, op = 1, dash) => S('polyline', { points: smooth(P).map((p) => p.join(',')).join(' '), fill: 'none', stroke: color, 'stroke-width': w, 'stroke-opacity': op, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(dash ? { 'stroke-dasharray': dash } : {}) });
  const grain = (P, w, color, op) => { // pencil shading: many small dots along a wide band
    const Q = smooth(P, 20); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = S('g', { fill: color });
    for (const q of Q) for (let k = 0; k < 9; k++) S('circle', { cx: q[0] + (rnd() - 0.5) * 4, cy: q[1] + (rnd() - 0.5) * w, r: 0.5 + rnd() * 0.7, 'fill-opacity': op * (0.4 + rnd() * 0.6) }, g);
    return g;
  };
  const txt = (x, y, s, size = 16, color = '#1c1c1e', extra = '') => { const t = S('text', { x, y, 'font-size': size, fill: color, 'font-family': 'inherit', ...(extra ? { 'font-weight': extra } : {}) }); t.textContent = s; return t; };
  const cap = (n, title, line1) => el('div', 'position:absolute;left:50%;bottom:18px;transform:translateX(-50%);width:min(860px,calc(100vw - 32px));padding:16px 22px;border-radius:18px;background:rgba(28,28,30,.94);color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.25)',
    `<div style="font-size:21px;font-weight:700;margin-bottom:4px">${n}. ${title}</div><div style="font-size:16px;line-height:1.4;opacity:.88">${line1}</div>`);
  const toggle = (on) => `<span style="width:46px;height:28px;border-radius:14px;background:${on ? '#34c759' : '#e5e5ea'};position:relative;flex-shrink:0"><span style="position:absolute;top:2px;${on ? 'right' : 'left'}:2px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25)"></span></span>`;
  const row = (a, b) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">${a}${b}</div>`;
  const slider = (v, label, val) => `<div><div style="display:flex;justify-content:space-between;font-size:13px;opacity:.7;margin-bottom:6px"><span>${label}</span><span>${val}</span></div><div style="height:6px;border-radius:3px;background:#e5e5ea;position:relative"><div style="position:absolute;left:0;top:0;bottom:0;width:${v}%;border-radius:3px;background:${BLUE}"></div><div style="position:absolute;left:calc(${v}% - 13px);top:-10px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 5px rgba(0,0,0,.3)"></div></div></div>`;
  const pencil = (x, y, ang = -35, s = 1, shadow = false) => { // Apple-Pencil-like shape, tip at (x,y)
    const g = S('g', { transform: `translate(${x},${y}) rotate(${ang}) scale(${s})` });
    if (shadow) S('ellipse', { cx: 70, cy: 26, rx: 80, ry: 7, fill: '#000', 'fill-opacity': 0.12 }, g);
    S('path', { d: 'M0 0 L22 -6 L22 6 Z', fill: '#d9d9de' }, g); S('path', { d: 'M0 0 L7 -2 L7 2 Z', fill: '#444' }, g);
    S('rect', { x: 22, y: -7, width: 190, height: 14, rx: 3, fill: '#fafafa', stroke: '#c7c7cc' }, g);
    return g;
  };
  const hint = (x, y, s, w = 'auto') => el('div', `position:absolute;left:${x}px;top:${y}px;width:${w};padding:6px 11px;border-radius:10px;background:${BLUE};color:#fff;font-size:13px;font-weight:600;white-space:nowrap`, s);
  const M = {};

  M[1] = () => {
    panel(12, 124, 300, `<div style="font-weight:700;font-size:16px">Apple Pencil</div>
      ${row('<span>Pressure changes thickness</span>', toggle(1))}
      ${row('<span>Tilt shades like a pencil</span>', toggle(1))}
      <div style="height:70px;border-radius:12px;border:1px solid #e5e5ea;background:#fff;position:relative" id="pv1"></div>`);
    const r = document.querySelector('#pv1').getBoundingClientRect();
    stroke([[r.left + 16, r.top + 50], [r.left + 80, r.top + 18], [r.left + 150, r.top + 44], [r.left + 220, r.top + 16], [r.left + 255, r.top + 40]], (t) => 1 + 9 * Math.sin(Math.PI * t) ** 1.5, '#1c1c1e');
    // on the score: a slur with pressure, a fingering and a shaded area with tilt
    stroke([[470, 268], [560, 226], [660, 222], [750, 262]], (t) => 1.2 + 4.5 * Math.sin(Math.PI * t), '#c62828');
    stroke([[480, 360], [540, 330], [600, 365], [660, 332], [720, 362]], (t) => 1 + 7 * (0.5 + 0.5 * Math.sin(t * 9)), '#1c1c1e', 0.9);
    grain([[820, 500], [880, 486], [940, 498], [990, 484]], 26, '#555', 0.55);
    hint(760, 205, 'Light → firm → light'); hint(545, 382, 'Press harder = thicker'); hint(820, 530, 'Pencil tilted = soft shading');
    cap(1, 'Pressão e inclinação', 'Quanto mais carregas, mais grosso fica o traço. Com o Pencil inclinado sombreias, como num lápis a sério. Ligas e desligas cada uma no painel.');
  };
  M[2] = () => {
    panel(12, 124, 320, `<div style="font-weight:700;font-size:16px">Pen</div>${slider(62, 'Smoothing (steady line)', '62%')}
      <div style="display:flex;gap:8px"><div style="flex:1;height:70px;border-radius:12px;border:1px solid #e5e5ea;background:#fff" id="a2"></div><div style="flex:1;height:70px;border-radius:12px;border:1px solid #e5e5ea;background:#fff" id="b2"></div></div>
      <div style="display:flex;gap:8px;font-size:12px;opacity:.6"><span style="flex:1;text-align:center">0% (as drawn)</span><span style="flex:1;text-align:center">62%</span></div>`);
    const a = document.querySelector('#a2').getBoundingClientRect(), b = document.querySelector('#b2').getBoundingClientRect();
    const wob = (r, amp) => Array.from({ length: 14 }, (_, i) => [r.left + 12 + i * 9.5, r.top + 48 - 26 * Math.sin(Math.PI * i / 13) + (amp ? (i % 2 ? amp : -amp) * (0.5 + (i * 37 % 10) / 10) : 0)]);
    stroke(wob(a, 3), 2.2, '#1c1c1e'); stroke(wob(b, 0), 2.2, '#1c1c1e');
    const P = Array.from({ length: 16 }, (_, i) => [560 + i * 22, 470 - 55 * Math.sin(Math.PI * i / 15)]);
    stroke(P.map((p, i) => [p[0], p[1] + (i % 2 ? 4 : -4)]), 2.4, '#c62828', 0.35); stroke(P, 2.6, '#c62828');
    hint(720, 480, 'Your hand shakes, the slur stays clean');
    cap(2, 'Suavização ajustável', 'Escolhes quanto o traço é alisado: 0% fica exatamente como desenhaste, mais alto dá ligaduras e linhas limpas mesmo com a mão a tremer. Fica guardado em cada caneta.');
  };
  M[3] = () => {
    const box = (x, title, gap) => {
      el('div', `position:absolute;left:${x}px;top:250px;width:380px;height:300px;border-radius:20px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.18);overflow:hidden`, `<div style="padding:14px 18px;font-weight:700;font-size:17px">${title}</div>`);
      const P = [[x + 40, 470], [x + 110, 380], [x + 190, 440], [x + 260, 360]];
      stroke(P, 4, '#1c1c1e');
      const end = P[P.length - 1]; pencil(end[0] + gap * 0.8, end[1] - gap * 0.6, -38, 1);
      if (gap) { S('line', { x1: end[0], y1: end[1] + 12, x2: end[0] + gap * 0.8, y2: end[1] - gap * 0.6 + 12, stroke: '#e53935', 'stroke-width': 2 }); txt(end[0] - 30, end[1] + 34, 'gap', 14, '#e53935', 700); }
    };
    el('div', 'position:absolute;inset:0;background:rgba(255,255,255,.55)'); svg.remove(); root.appendChild(svg);
    box(170, 'Now', 34); box(630, 'New', 0);
    cap(3, 'Menos atraso', 'O traço passa a seguir a ponta do Pencil sem ficar para trás: a app desenha já o ponto seguinte que o iPad prevê, e corrige-o logo a seguir. Escrever sente-se como papel.');
  };
  M[4] = () => {
    pencil(640, 330, -42, 1.1, true);
    S('circle', { cx: 640, cy: 360, r: 7, fill: '#c62828', 'fill-opacity': 0.25, stroke: '#c62828', 'stroke-width': 1.5 });
    S('line', { x1: 640, y1: 342, x2: 640, y2: 352, stroke: '#888', 'stroke-dasharray': '2 2' });
    hint(500, 390, 'Red · Medium — before you touch the page');
    stroke([[300, 600], [360, 570], [430, 600]], 3, '#c62828');
    S('circle', { cx: 860, cy: 470, r: 16, fill: 'none', stroke: '#555', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }); pencil(860, 440, -42, 1.1, true);
    hint(800, 500, 'Eraser shows its size too');
    cap(4, 'Pré-visualização antes de tocar', 'Com o Pencil a pairar sobre o ecrã (iPad com hover), vês um círculo com a cor e o tamanho exatos onde o traço vai começar. A borracha mostra também o tamanho dela.');
  };
  M[5] = () => {
    const brushes = [['Pencil', 'g'], ['Ink pen', 'p'], ['Fine liner', 'u'], ['Marker', 'm'], ['Calligraphy', 'c'], ['Highlighter', 'h']];
    panel(12, 124, 330, `<div style="font-weight:700;font-size:16px">Brushes</div>` + brushes.map(([n], i) => `<div style="display:flex;align-items:center;gap:12px;padding:6px 8px;border-radius:12px;${i == 1 ? 'background:rgba(31,59,143,.1)' : ''}"><span style="width:92px;font-weight:${i == 1 ? 700 : 500}">${n}</span><span id="br${i}" style="flex:1;height:34px"></span></div>`).join(''));
    brushes.forEach(([, k], i) => {
      const r = document.querySelector('#br' + i).getBoundingClientRect(), P = [[r.left + 4, r.top + 24], [r.left + 60, r.top + 8], [r.left + 120, r.top + 26], [r.left + 186, r.top + 10]];
      if (k === 'g') grain(P, 5, '#333', 0.9);
      if (k === 'p') stroke(P, (t) => 1 + 5 * Math.sin(Math.PI * t), '#1c1c1e');
      if (k === 'u') stroke(P, 2, '#1c1c1e');
      if (k === 'm') stroke(P, 7, '#1f3b8f', 0.85);
      if (k === 'c') { const Q = smooth(P); Q.forEach((q, j) => j % 2 || S('line', { x1: q[0] - 3, y1: q[1] + 4, x2: q[0] + 3, y2: q[1] - 4, stroke: '#1c1c1e', 'stroke-width': 2.4 })); }
      if (k === 'h') stroke(P, 14, '#ffd60a', 0.5);
    });
    cap(5, 'Biblioteca de pincéis', 'Vários pincéis a sério, cada um com o seu traço: lápis com grão, caneta de tinta, marcador fino, marcador, caligrafia e marca-texto. Vês o traço de cada um antes de escolher.');
  };
  M[6] = () => {
    const bar = (y, h, v, lab) => { el('div', `position:absolute;left:14px;top:${y}px;width:34px;height:${h}px;border-radius:17px;background:var(--surface-solid,#fff);box-shadow:0 6px 20px rgba(0,0,0,.16);border:1px solid rgba(0,0,0,.06)`, `<div style="position:absolute;left:5px;right:5px;bottom:5px;height:${v}%;border-radius:12px;background:rgba(31,59,143,.18)"></div><div style="position:absolute;left:3px;width:28px;height:28px;bottom:calc(${v}% - 10px);border-radius:50%;background:#fff;box-shadow:0 1px 5px rgba(0,0,0,.3)"></div>`); el('div', `position:absolute;left:12px;top:${y + h + 6}px;width:38px;text-align:center;font-size:11px;opacity:.65`, lab); };
    bar(300, 200, 40, 'Size'); bar(540, 140, 85, 'Opacity');
    el('div', 'position:absolute;left:62px;top:356px;padding:8px 12px;border-radius:12px;background:rgba(28,28,30,.9);color:#fff;font-size:14px;display:flex;align-items:center;gap:10px', '<span style="width:14px;height:14px;border-radius:50%;background:#fff"></span>1.4 pt · 85%');
    cap(6, 'Tamanho e opacidade à mão', 'Duas barras na borda do ecrã, como no Procreate: arrastas com o polegar para mudar o tamanho e a opacidade enquanto escreves com o Pencil, sem abrir painéis.');
  };
  M[7] = () => {
    const wob = Array.from({ length: 12 }, (_, i) => [420 + i * 28, 520 + (i % 3 - 1) * 4 - i * 2.2]);
    stroke(wob, 2.4, '#1c1c1e', 0.25);
    S('polyline', { points: '420,503 728,488 420,473'.replace(/,/g, ',') , fill: 'none', stroke: '#1c1c1e', 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    const arcW = Array.from({ length: 12 }, (_, i) => [820 + i * 18, 640 - 45 * Math.sin(Math.PI * i / 11) + (i % 2 ? 5 : -5)]);
    stroke(arcW, 2.4, '#c62828', 0.25); stroke(Array.from({ length: 12 }, (_, i) => [820 + i * 18, 640 - 45 * Math.sin(Math.PI * i / 11)]), (t) => 1 + 3 * Math.sin(Math.PI * t), '#c62828');
    S('circle', { cx: 728, cy: 488, r: 18, fill: 'none', stroke: BLUE, 'stroke-width': 2 });
    hint(600, 420, 'Hold at the end → crescendo snaps clean'); hint(820, 660, 'Slur becomes a perfect arc');
    el('div', 'position:absolute;left:50%;top:132px;transform:translateX(-50%);padding:8px 16px;border-radius:16px;background:rgba(28,28,30,.9);color:#fff;font-size:14px', 'Hairpin · tap to edit the ends');
    cap(7, 'Formas perfeitas', 'Desenhas à mão e seguras o Pencil no fim: a linha, o crescendo, a ligadura ou o círculo ficam perfeitos. Depois ainda podes puxar as pontas para ajustar.');
  };
  M[8] = () => {
    const finger = (x, y) => { S('circle', { cx: x, cy: y, r: 26, fill: BLUE, 'fill-opacity': 0.18, stroke: BLUE, 'stroke-width': 2 }); S('circle', { cx: x, cy: y, r: 8, fill: BLUE, 'fill-opacity': 0.5 }); };
    finger(560, 470); finger(630, 440);
    el('div', 'position:absolute;left:50%;top:132px;transform:translateX(-50%);padding:8px 16px;border-radius:16px;background:rgba(28,28,30,.9);color:#fff;font-size:15px', '↶ Undo  ·  Slur');
    panel(860, 330, 300, `<div style="font-weight:700;font-size:16px">Gestures</div>` + [['2 fingers tap', 'Undo'], ['3 fingers tap', 'Redo'], ['Hold 2 fingers', 'Undo quickly, many'], ['4 fingers tap', 'Hide the tools']].map(([a, b]) => row(`<span>${a}</span>`, `<span style="opacity:.6">${b}</span>`)).join(''));
    cap(8, 'Gestos para desfazer', 'Tocar com dois dedos desfaz, com três refaz, como no Procreate. Ficar com dois dedos no ecrã desfaz muitos traços seguidos. Já não precisas de ir à barra para voltar atrás.');
  };
  M[9] = () => {
    stroke([[520, 300], [600, 262], [690, 300]], 3, '#2e7d32');
    S('circle', { cx: 600, cy: 262, r: 46, fill: 'none', stroke: '#fff', 'stroke-width': 12 });
    S('path', { d: 'M554 262 A46 46 0 0 1 646 262', fill: 'none', stroke: '#2e7d32', 'stroke-width': 10 });
    S('path', { d: 'M646 262 A46 46 0 0 1 554 262', fill: 'none', stroke: '#c62828', 'stroke-width': 10 });
    S('circle', { cx: 600, cy: 262, r: 52, fill: 'none', stroke: 'rgba(0,0,0,.25)', 'stroke-width': 1 });
    hint(660, 320, 'Touch and hold: take this colour');
    panel(12, 124, 300, `<div style="font-weight:700;font-size:16px">Colours</div><div style="font-size:13px;opacity:.65">Recent</div><div style="display:flex;gap:10px">` + ['#2e7d32', '#c62828', '#1c1c1e', '#1f3b8f', '#ef6c00', '#8e24aa', '#00838f'].map((c, i) => `<span style="width:30px;height:30px;border-radius:50%;background:${c};${i ? '' : 'box-shadow:0 0 0 2px #fff,0 0 0 4px ' + c}"></span>`).join('') + '</div>');
    cap(9, 'Conta-gotas e cores recentes', 'Tocas e seguras numa marcação para apanhar a cor dela; o anel mostra a cor nova em cima e a antiga em baixo. As últimas cores usadas ficam sempre à mão.');
  };
  M[10] = () => {
    stroke([[470, 640], [520, 610], [580, 640]], 2.6, '#c62828'); txt(505, 600, '1', 22, '#1f3b8f', 700); txt(560, 600, '4', 22, '#1f3b8f', 700);
    S('path', { d: 'M440 570 C470 545 600 548 615 575 C628 610 610 668 540 668 C470 668 430 620 440 570 Z', fill: 'rgba(31,59,143,.06)', stroke: BLUE, 'stroke-width': 1.6, 'stroke-dasharray': '6 5' });
    S('rect', { x: 455, y: 578, width: 140, height: 76, fill: 'none', stroke: BLUE, 'stroke-width': 1.2 });
    [[455, 578], [595, 578], [455, 654], [595, 654]].forEach(([x, y]) => S('circle', { cx: x, cy: y, r: 7, fill: '#fff', stroke: BLUE, 'stroke-width': 2 }));
    S('circle', { cx: 525, cy: 556, r: 7, fill: BLUE }); S('line', { x1: 525, y1: 563, x2: 525, y2: 578, stroke: BLUE, 'stroke-width': 1.2 });
    el('div', 'position:absolute;left:400px;top:492px;display:flex;gap:4px;padding:6px;border-radius:14px;background:rgba(28,28,30,.92);color:#fff;font-size:14px', ['Move', 'Rotate', 'Colour', 'Thicker', 'Copy', 'Delete'].map((s) => `<span style="padding:6px 10px">${s}</span>`).join(''));
    cap(10, 'Laço para escolher marcações', 'Desenhas uma volta à mão à volta das marcações que queres. Depois mexes, rodas e mudas o tamanho, a cor ou a grossura de tudo junto, ou copias para outro compasso.');
  };
  M[11] = () => {
    stroke([[500, 520], [600, 480], [720, 520], [820, 470]], 3.2, '#c62828');
    S('circle', { cx: 660, cy: 498, r: 20, fill: '#fff', 'fill-opacity': 0.85, stroke: '#555', 'stroke-width': 1.5 });
    panel(12, 124, 320, `<div style="font-weight:700;font-size:16px">Eraser</div><div style="display:flex;background:#eeeef0;border-radius:10px;padding:3px"><span style="flex:1;text-align:center;padding:7px;border-radius:8px">Whole stroke</span><span style="flex:1;text-align:center;padding:7px;border-radius:8px;background:#fff;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.15)">Part of it</span></div>${slider(40, 'Size', '20 pt')}${row('<span>Press harder = erase wider</span>', toggle(1))}`);
    hint(600, 540, 'Erases just this part of the slur');
    cap(11, 'Borracha à medida', 'Escolhes se a borracha apaga o traço inteiro ou só a parte onde passas, e o tamanho dela. Carregar mais apaga mais largo.');
  };
  M[12] = () => {
    S('rect', { x: 380, y: 400, width: 180, height: 90, fill: 'rgba(31,59,143,.08)', stroke: BLUE, 'stroke-width': 2, rx: 6 });
    const z = el('div', 'position:absolute;left:250px;top:500px;width:680px;height:220px;border-radius:18px;overflow:hidden;box-shadow:0 14px 44px rgba(0,0,0,.25);border:2px solid ' + BLUE + ';background-repeat:no-repeat');
    z.style.backgroundImage = `url(${window.__shotURL})`; z.style.backgroundSize = `${innerWidth * 3.78}px ${innerHeight * 3.78}px`; z.style.backgroundPosition = `${-380 * 3.78}px ${-400 * 3.78 + 25}px`;
    const s2 = document.createElementNS(NS, 'svg'); s2.setAttribute('width', 680); s2.setAttribute('height', 220); s2.style.cssText = 'position:absolute;left:0;top:0;width:680px;height:220px'; z.appendChild(s2);
    const t = document.createElementNS(NS, 'text'); t.setAttribute('x', 250); t.setAttribute('y', 80); t.setAttribute('font-size', 54); t.setAttribute('fill', BLUE); t.setAttribute('font-weight', 700); t.textContent = '2'; s2.appendChild(t);
    stroke([[400, 60], [430, 40]], 4, '#c62828', 1, s2);
    txt(446, 435, '2', 14, BLUE, 700);
    el('div', 'position:absolute;left:258px;top:508px;padding:4px 10px;border-radius:9px;background:' + BLUE + ';color:#fff;font-size:12px;font-weight:600', 'Write big here — it lands small on the score');
    cap(12, 'Lupa para escrever', 'Uma janela ampliada mostra um pedaço do compasso em ponto grande. Escreves dedilhações e números à vontade lá dentro e ficam pequenos e certinhos na partitura.');
  };
  M[13] = () => {
    const pens = [['Fingerings', BLUE, 1.6], ['Bowings', '#c62828', 2.2], ['Dynamics', '#1c1c1e', 2.6], ['Teacher notes', '#2e7d32', 1.8], ['Breaths & ideas', '#555', 1.4]];
    panel(12, 124, 320, `<div style="display:flex;justify-content:space-between;align-items:center"><span style="font-weight:700;font-size:16px">My pens</span><span style="color:${BLUE};font-weight:600">+ Save this pen</span></div>` + pens.map(([n], i) => `<div style="display:flex;align-items:center;gap:12px;padding:6px 8px;border-radius:12px;${i == 0 ? 'background:rgba(31,59,143,.1)' : ''}"><span style="width:120px;font-weight:${i == 0 ? 700 : 500}">${n}</span><span id="pp${i}" style="flex:1;height:26px"></span></div>`).join(''));
    pens.forEach(([, c, w], i) => { const r = document.querySelector('#pp' + i).getBoundingClientRect(); stroke([[r.left + 4, r.top + 18], [r.left + 60, r.top + 6], [r.left + 130, r.top + 18]], w + 0.6, c); });
    cap(13, 'As minhas canetas', 'Guardas combinações de caneta, cor e grossura com nome: dedilhações a azul, arcadas a vermelho, dinâmicas a preto. Um toque e mudas tudo de uma vez.');
  };
  M[14] = () => {
    el('div', 'position:absolute;inset:0;background:rgba(0,0,0,.25)');
    const p = panel(330, 150, 520, `<div style="font-weight:700;font-size:18px">Pencil pressure</div><div style="font-size:14px;opacity:.65;margin-top:-6px">Drag the curve to match how hard you press</div><div id="cv" style="height:240px;border-radius:12px;background:#f5f5f7;position:relative"></div><div id="tp" style="height:70px;border-radius:12px;border:1px dashed #c7c7cc;background:#fff;display:grid;place-items:center;color:#8e8e93;font-size:13px">Try it here</div>${row('<span>Softer</span>', '<span style="display:flex;gap:6px">' + ['Light hand', 'Normal', 'Heavy hand'].map((s, i) => `<span style="padding:6px 10px;border-radius:9px;${i == 0 ? 'background:' + BLUE + ';color:#fff' : 'background:#eeeef0'}">${s}</span>`).join('') + '</span>')}`);
    const r = document.querySelector('#cv').getBoundingClientRect(); svg.remove(); root.appendChild(svg);
    for (let i = 1; i < 4; i++) { S('line', { x1: r.left + r.width * i / 4, y1: r.top + 10, x2: r.left + r.width * i / 4, y2: r.bottom - 10, stroke: '#e0e0e5' }); S('line', { x1: r.left + 10, y1: r.top + r.height * i / 4, x2: r.right - 10, y2: r.top + r.height * i / 4, stroke: '#e0e0e5' }); }
    S('line', { x1: r.left + 16, y1: r.bottom - 16, x2: r.right - 16, y2: r.top + 16, stroke: '#c7c7cc', 'stroke-dasharray': '5 5' });
    S('path', { d: `M${r.left + 16} ${r.bottom - 16} C ${r.left + 120} ${r.top + 40}, ${r.right - 200} ${r.top + 30}, ${r.right - 16} ${r.top + 16}`, fill: 'none', stroke: BLUE, 'stroke-width': 3 });
    S('circle', { cx: r.left + 150, cy: r.top + 86, r: 9, fill: '#fff', stroke: BLUE, 'stroke-width': 3 });
    const t = document.querySelector('#tp').getBoundingClientRect(); t && stroke([[t.left + 30, t.top + 50], [t.left + 150, t.top + 18], [t.left + 280, t.top + 46], [t.left + 400, t.top + 20]], (x) => 1 + 6 * Math.sin(Math.PI * x), '#1c1c1e');
    cap(14, 'Curva de pressão do Pencil', 'Nas Definições ajustas a força do teu toque: quem escreve leve consegue traços grossos sem carregar, quem escreve com força tem mais controlo. Experimentas logo ali.');
  };
  for (const k in M) { const f = M[k]; M[k] = () => { f(); root.appendChild(svg); }; }
  window.MK = M;
})();
