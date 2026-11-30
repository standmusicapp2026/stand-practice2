// Find works on IMSLP and rank their PDFs. Uses IMSLP's public MediaWiki API through JSONP
// (it does not allow cross-site fetch), a built-in composer index, and Wikidata as a fallback.
import { db } from './db.js';
const API = 'https://imslp.org/api.php';

// Answers are kept on the iPad, so a piece looked up before opens at once (and is refreshed
// quietly in the background when it is older than a few days).
async function cached(key, maxAge, fetcher) {
  let hit = null;
  try { hit = await db.get('kv', 'imslp:' + key); } catch {}
  const fresh = hit && Date.now() - hit.v.t < maxAge;
  if (hit && !fresh) fetcher().then((v) => db.put('kv', { k: 'imslp:' + key, v: { t: Date.now(), d: v } })).catch(() => {});
  if (hit) return hit.v.d;
  const v = await fetcher();
  db.put('kv', { k: 'imslp:' + key, v: { t: Date.now(), d: v } }).catch(() => {});
  return v;
}
const DAY = 864e5;
let cbn = 0;

export function jsonp(params, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const name = '__imslp' + Date.now().toString(36) + (cbn++);
    const qs = new URLSearchParams({ ...params, format: 'json', callback: name });
    const s = document.createElement('script');
    const t = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, timeout);
    function cleanup() { clearTimeout(t); window[name] = () => {}; setTimeout(() => { delete window[name]; }, 120000); s.remove(); }   // (an answer that comes late finds a quiet callback)
    window[name] = (data) => { cleanup(); resolve(data); };
    s.onerror = () => { cleanup(); reject(new Error('network')); };
    s.src = API + '?' + qs.toString();
    document.head.append(s);
  });
}

export const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'for', 'and', 'by', 'no', 'nr', 'number', 'de', 'la', 'le', 'des', 'du', 'pour', 'et', 'und', 'fur', 'from', 'op', 'opus', 'with', 'major', 'minor', 'dur', 'moll', 'flat', 'sharp']);
const SYN = {
  suites: 'suite', sonatas: 'sonata', concertos: 'concerto', concerti: 'concerto', partitas: 'partita', etudes: 'etude', studies: 'etude', study: 'etude',
  preludes: 'prelude', variations: 'variation', violoncello: 'cello', cellos: 'cello', violoncelle: 'cello', vc: 'cello',
  swan: 'cygne', elegy: 'elegie', carnival: 'carnaval', animals: 'animaux', seasons: 'stagioni', nocturnes: 'nocturne', waltz: 'valse', waltzes: 'valse',
  symphonies: 'symphony', quartets: 'quartet', trios: 'trio', duets: 'duet', duos: 'duo', songs: 'song', lieder: 'lied', dances: 'dance', pieces: 'piece', pieces2: 'stucke',
  first: '1', second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6',
  hungarian: 'hungarian', rococo: 'rococo', bwv: 'bwv',
};
const norm = (w) => SYN[w] || w;

// Searched in any language: the words people type in Portuguese, Spanish, Italian, French or German
// (and the nicknames pieces have there) said the way IMSLP names pieces. Phrases first, then words;
// accents never matter (everything is compared without them).
const PHRASES = [
  ['claro de lua', 'clair de lune'], ['claro de luna', 'clair de lune'], ['chiaro di luna', 'clair de lune'], ['ao luar', 'moonlight'], ['al claro de luna', 'moonlight'], ['mondschein', 'moonlight'],
  ['quatro estacoes', 'quattro stagioni'], ['cuatro estaciones', 'quattro stagioni'], ['quatre saisons', 'quattro stagioni'], ['vier jahreszeiten', 'quattro stagioni'], ['four seasons', 'quattro stagioni'],
  ['pequena serenata noturna', 'eine kleine nachtmusik'], ['pequena serenata nocturna', 'eine kleine nachtmusik'], ['petite musique de nuit', 'eine kleine nachtmusik'], ['piccola serenata notturna', 'eine kleine nachtmusik'],
  ['o cisne', 'cygne'], ['el cisne', 'cygne'], ['il cigno', 'cygne'], ['der schwan', 'cygne'], ['le cygne', 'cygne'], ['the swan', 'cygne'],
  ['carnaval dos animais', 'carnaval animaux'], ['carnaval de los animales', 'carnaval animaux'], ['karneval der tiere', 'carnaval animaux'], ['carnival of the animals', 'carnaval animaux'],
  ['danca hungara', 'hungarian dance'], ['danza hungara', 'hungarian dance'], ['ungarischer tanz', 'hungarian dance'], ['rapsodia hungara', 'hungarian rhapsody'], ['ungarische rhapsodie', 'hungarian rhapsody'],
  ['variacoes rococo', 'variations rococo theme'], ['variaciones rococo', 'variations rococo theme'], ['variazioni rococo', 'variations rococo theme'], ['rokoko variationen', 'variations rococo theme'],
  ['sonata ao luar', 'moonlight sonata'], ['sonata claro de luna', 'moonlight sonata'], ['sonata patetica', 'pathetique'], ['sonata pathetique', 'pathetique'],
  ['para elisa', 'fur elise'], ['pour elise', 'fur elise'], ['per elisa', 'fur elise'],
  ['ave maria', 'ave maria'], ['cancao de embalar', 'lullaby'], ['cancion de cuna', 'lullaby'], ['berceuse', 'berceuse'], ['wiegenlied', 'wiegenlied'],
  ['danca macabra', 'danse macabre'], ['danza macabra', 'danse macabre'], ['totentanz', 'danse macabre'],
  ['marcha turca', 'rondo alla turca'], ['marcha nupcial', 'wedding march'], ['marcha fúnebre', 'funeral march'], ['marcha funebre', 'funeral march'],
  ['o voo do besouro', 'flight bumblebee'], ['el vuelo del moscardon', 'flight bumblebee'], ['flight of the bumblebee', 'flight bumblebee'],
  ['serenata de schubert', 'standchen'], ['ständchen', 'standchen'], ['meditacao', 'meditation'], ['meditacion', 'meditation'],
  ['bachianas brasileiras', 'bachianas brasileiras'], ['bachiana brasileira', 'bachianas brasileiras'],
  ['sonho', 'traumerei'], ['ensueno', 'traumerei'], ['reverie', 'reverie'], ['sogno', 'traumerei'],
];
const WORDS = {
  // instruments
  violoncelo: 'cello', violonchelo: 'cello', violoncelle: 'cello', violoncello: 'cello', cellos: 'cello', celo: 'cello', violino: 'violin', violin: 'violin', violon: 'violin', geige: 'violin', violine: 'violin',
  viola: 'viola', bratsche: 'viola', contrabaixo: 'double bass', contrabajo: 'double bass', contrabbasso: 'double bass', kontrabass: 'double bass', contrebasse: 'double bass',
  flauta: 'flute', flauto: 'flute', flote: 'flute', oboe: 'oboe', hautbois: 'oboe', clarinete: 'clarinet', clarinetto: 'clarinet', klarinette: 'clarinet', clarinette: 'clarinet',
  fagote: 'bassoon', fagotto: 'bassoon', fagott: 'bassoon', basson: 'bassoon', trompa: 'horn', corno: 'horn', trompete: 'trumpet', trompeta: 'trumpet', tromba: 'trumpet', trompette: 'trumpet',
  piano: 'piano', klavier: 'piano', pianoforte: 'piano', violao: 'guitar', guitarra: 'guitar', chitarra: 'guitar', gitarre: 'guitar', guitare: 'guitar', harpa: 'harp', arpa: 'harp', harfe: 'harp', harpe: 'harp',
  orgao: 'organ', organo: 'organ', orgel: 'organ', orgue: 'organ', orquestra: 'orchestra', orquesta: 'orchestra', orchestre: 'orchestra', orchester: 'orchestra', orchestra: 'orchestra',
  // kinds of piece
  concerto: 'concerto', concierto: 'concerto', konzert: 'concerto', sonata: 'sonata', sonate: 'sonata', sinfonia: 'symphony', sinfonie: 'symphony', symphonie: 'symphony',
  suite: 'suite', suites: 'suite', suiten: 'suite', quarteto: 'quartet', cuarteto: 'quartet', quartetto: 'quartet', quartett: 'quartet', quatuor: 'quartet',
  quinteto: 'quintet', quintetto: 'quintet', quintett: 'quintet', quintette: 'quintet', trio: 'trio', duo: 'duo', dueto: 'duet', duetto: 'duet',
  estudo: 'etude', estudos: 'etude', estudio: 'etude', estudios: 'etude', studio: 'etude', etude: 'etude', etuden: 'etude',
  preludio: 'prelude', preludios: 'prelude', praludium: 'prelude', fuga: 'fugue', fugue: 'fugue', fantasia: 'fantasia', fantasie: 'fantasia',
  variacoes: 'variation', variaciones: 'variation', variazioni: 'variation', variationen: 'variation', variacao: 'variation', variacion: 'variation',
  noturno: 'nocturne', nocturno: 'nocturne', notturno: 'nocturne', nocturnes: 'nocturne', valsa: 'valse', vals: 'valse', valzer: 'valse', walzer: 'valse',
  danca: 'dance', dancas: 'dance', danza: 'dance', danzas: 'dance', tanz: 'dance', tanze: 'dance', danse: 'dance', rapsodia: 'rhapsody', rhapsodie: 'rhapsody',
  serenata: 'serenade', serenade: 'serenade', standchen: 'standchen', abertura: 'overture', obertura: 'overture', ouverture: 'overture', overture: 'overture',
  minueto: 'minuet', minuetto: 'minuet', menuett: 'minuet', menuet: 'minuet', gavota: 'gavotte', gavotta: 'gavotte', sarabanda: 'sarabande', giga: 'gigue',
  elegia: 'elegie', elegie: 'elegie', romanca: 'romance', romanza: 'romance', romanze: 'romance', cancao: 'song', canciones: 'song', cancion: 'song', canzone: 'song', chanson: 'song',
  missa: 'mass', misa: 'mass', messe: 'mass', requiem: 'requiem', cantata: 'cantata', kantate: 'cantata', ofertorio: 'offertory', peca: 'piece', pecas: 'piece', pieza: 'piece', piezas: 'piece', pezzo: 'piece', stuck: 'stucke', stucke: 'stucke',
  cisne: 'cygne', cigno: 'cygne', schwan: 'cygne', swan: 'cygne',
  pequena: 'little', pequeno: 'little', pequenas: 'little', petite: 'little', piccola: 'little', livro: 'book', libro: 'book', buch: 'book', caderno: 'book',
  // keys: names of the notes (do re mi …, and German H) and words for major, minor, flat, sharp
  maior: 'major', mayor: 'major', maggiore: 'major', majeur: 'major', dur: 'major', menor: 'minor', minore: 'minor', mineur: 'minor', moll: 'minor',
  bemol: 'flat', bemolle: 'flat', sustenido: 'sharp', sostenido: 'sharp', diesis: 'sharp', diese: 'sharp',
  primeira: '1', primeiro: '1', primera: '1', primero: '1', segunda: '2', segundo: '2', terceira: '3', terceiro: '3', tercera: '3', tercero: '3', quarta: '4', quarto: '4', cuarta: '4', cuarto: '4', quinta: '5', quinto: '5', sexta: '6', sexto: '6',
  um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cuatro: '4', cinco: '5', seis: '6', sete: '7', siete: '7', oito: '8', ocho: '8', nove: '9', nueve: '9',
};
const SOLFA = { do: 'c', ut: 'c', re: 'd', mi: 'e', fa: 'f', sol: 'g', la: 'a', si: 'b' };
// the words people use to ask, in any language, with nothing of the piece in them
const FILLER = new Set(['o', 'a', 'os', 'as', 'el', 'los', 'las', 'il', 'lo', 'gli', 'der', 'die', 'das', 'em', 'en', 'para', 'por', 'pra', 'com', 'con', 'mit', 'avec', 'per', 'y', 'e', 'ed', 'et', 'ao', 'aos', 'na', 'no', 'nas', 'nos', 'da', 'do', 'das', 'dos', 'de', 'del', 'di', 'von', 'partitura', 'partituras', 'partition', 'noten', 'spartito', 'pdf', 'gratis', 'free']);
// a query said in IMSLP's words (accents and case already gone: fold)
export function englishQuery(f) {
  let s = ' ' + f + ' ';
  for (const [a, b] of PHRASES) s = s.split(' ' + a + ' ').join(' ' + b + ' ');
  const toks = s.trim().split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], nx = toks[i + 1];
    // a key: "si bemol menor", "do maior", "fa sustenido", "h moll", "es dur"
    if (SOLFA[t] && nx && (WORDS[nx] === 'major' || WORDS[nx] === 'minor' || WORDS[nx] === 'flat' || WORDS[nx] === 'sharp')) { out.push(SOLFA[t]); continue; }
    if (t === 'h' && nx && (nx === 'moll' || nx === 'dur')) { out.push('b'); continue; }
    if (/^(es|as|des|ges|ces)$/.test(t) && nx && (nx === 'moll' || nx === 'dur')) { out.push(t === 'es' ? 'e' : t === 'as' ? 'a' : t[0], 'flat'); continue; }
    if (/^(fis|cis|gis|dis|ais)$/.test(t) && nx && (nx === 'moll' || nx === 'dur')) { out.push(t[0], 'sharp'); continue; }
    // (a key in English stays: "e minor", "a major", "b flat")
    if (/^[a-h]$/.test(t) && nx && ['major', 'minor', 'flat', 'sharp'].includes(WORDS[nx] || nx)) { out.push(t === 'h' ? 'b' : t); continue; }
    if (FILLER.has(t)) continue;
    out.push(WORDS[t] || t);
  }
  return out.join(' ');
}

// Music words that are never taken for a composer's name when a word is mistyped.
const MUSIC = new Set([...Object.keys(SYN), ...Object.values(SYN), 'suite', 'sonata', 'concerto', 'prelude', 'fugue', 'fantasia', 'fantasy',
  'dance', 'march', 'mass', 'opera', 'song', 'quartet', 'quintet', 'trio', 'duet', 'nocturne', 'waltz', 'polonaise', 'mazurka', 'rhapsody',
  'serenade', 'overture', 'symphony', 'minuet', 'gavotte', 'allemande', 'sarabande', 'courante', 'gigue', 'bouree', 'elegy', 'ballade',
  'scherzo', 'rondo', 'capriccio', 'toccata', 'chaconne', 'passacaglia', 'impromptu', 'barcarolle', 'sinfonia', 'cantata', 'requiem',
  'piano', 'violin', 'viola', 'flute', 'cello', 'organ', 'harp', 'guitar', 'orchestra', 'solo', 'sextet', 'octet', 'maria', 'swan',
  'piece', 'pieces', 'book', 'books', 'collection', 'the', 'and']);

// How many single-letter mistakes separate two words (stops early past the cap).
// A swapped pair of letters ("mozrat") counts as one mistake.
function edits(a, b, cap) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
// Allowed mistakes grow with the word: none for short words, one for 4 to 7 letters, two for longer.
const typoCap = (w) => (w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0);
const near = (w, x) => { const cap = typoCap(w); return cap > 0 && edits(w, x, cap) <= cap; };

let composers = null;
export async function loadComposers() {
  if (!composers) composers = await fetch(new URL('./composers.json', import.meta.url)).then((r) => r.json());
  return composers;
}

// Split a query into a composer (if recognised) and the remaining words.
export async function parseQuery(q) {
  const list = await loadComposers();
  let f = ' ' + fold(q) + ' ';
  // (a name written as one word: "saintsaens", "villalobos", "rimskykorsakov")
  for (const c of list) for (const k of c.k) if (k.includes(' ')) { const j = k.replace(/ /g, ''); if (f.includes(' ' + j + ' ')) f = f.replace(' ' + j + ' ', ' ' + k + ' '); }
  let best = null, bestScore = -1, bestKey = '';
  for (const c of list) {
    for (const k of c.k) {
      if (!f.includes(' ' + k + ' ')) continue;
      let score = k.length / 10 + c.p * 2;
      for (const g of c.g) if (f.includes(' ' + g + ' ')) score += 3;
      if (score > bestScore) { bestScore = score; best = c; bestKey = k; }
    }
  }
  let rest = f;
  // A composer's name with a typo ("bahc", "fauree"): take the closest surname, if it is not a music word.
  let typo = null;
  if (!best) {
    let fz = -Infinity;
    for (const t of f.trim().split(' ')) {
      if (t.length < 4 || MUSIC.has(t) || STOP.has(t) || FILLER.has(t) || WORDS[t] || SOLFA[t]) continue;
      for (const c of list) for (const k of c.k) {
        if (k.includes(' ') || !near(t, k)) continue;
        const score = c.p * 2 - edits(t, k, 2);
        if (score > fz) { fz = score; best = c; bestKey = k; typo = t; }
      }
    }
  }
  if (best) {
    rest = rest.replace(' ' + (typo || bestKey) + ' ', ' ');
    for (const g of best.g) rest = rest.replace(' ' + g + ' ', ' ');
    rest = rest.replace(/ (j s|js|cpe|w a|wa) /g, ' ');
  }
  const words = englishQuery(rest.trim()).split(/\s+/).filter(Boolean).map(norm);
  return { composer: best, words, keyWords: words.filter((w) => !STOP.has(w)) };
}

const worksCache = new Map();
export function composerWorks(cat) {
  if (!worksCache.has(cat)) {
    const p = cached('cat:' + cat, 20 * DAY, () => fetchWorks(cat));
    worksCache.set(cat, p);
    p.catch(() => worksCache.delete(cat));
  }
  return worksCache.get(cat);
}
async function fetchWorks(cat) {
  const out = [];
  let cont = null, guard = 0;
  do {
    const p = { action: 'query', list: 'categorymembers', cmtitle: 'Category:' + cat, cmnamespace: '0', cmlimit: '500' };
    if (cont) p.cmcontinue = cont;
    const d = await jsonp(p);
    for (const m of d.query.categorymembers) out.push(m.title);
    cont = d.continue && d.continue.cmcontinue;
  } while (cont && ++guard < 8);
  return out;
}
// Load the works of the composers people look for most, while nothing else is happening.
export async function warmUp(cats) {
  for (const c of cats) { try { await composerWorks(c); } catch { return; } await new Promise((r) => setTimeout(r, 400)); }
}
// The editions of the first few results, fetched ahead so they open at once.
export function prefetchWorks(titles) { for (const t of titles) workFiles(t).catch(() => {}); }

export function splitTitle(t) {
  const m = t.match(/^(.*) \(([^()]*)\)$/);
  if (!m) return { work: t, composer: '' };
  const [sur, given] = m[2].split(', ');
  return { work: m[1], composer: given ? given + ' ' + sur : sur };
}

// Score how well a work title matches the words the person typed (0..1).
function scoreTitle(title, words) {
  if (!words.length) return 0.5;
  const tw = fold(splitTitle(title).work).split(' ').map(norm);
  const tset = new Set(tw);
  let s = 0, n = 0;
  for (const w of words) {
    const weight = STOP.has(w) ? 0.35 : /^\d+$/.test(w) ? 1.2 : 1;
    n += weight;
    if (tset.has(w)) { s += weight; continue; }
    if (w.length >= 3 && tw.some((x) => x.startsWith(w) || (x.length >= 4 && w.startsWith(x)))) { s += weight * 0.75; continue; }
    if (tw.some((x) => near(w, x))) { s += weight * 0.6; continue; }
    if (w === 'cello' && tw.some((x) => x.includes('cell'))) { s += weight; continue; }
  }
  return s / n;
}

// ---------- composers suggested while typing ----------
// Stand's own list answers at once (a surname begun, or mistyped; every composer of a surname, so
// "Bach" offers the whole family); IMSLP's own list of composers (every one it has) is asked as well,
// by the start of a name. A composer chosen is kept for the search ("pinned").
export function localComposers(q) {
  const list = composers || [];
  const toks = fold(q).split(' ').filter(Boolean);
  if (!toks.length) return [];
  const last = toks[toks.length - 1], all = ' ' + toks.join(' ') + ' ';
  const out = [];
  // (a surname already written in full is offered only when several composers share it: "Bach",
  // "Strauss", "Scarlatti"; one alone needs no choosing)
  const same = new Map(); for (const c of list) for (const k of c.k) if (all.includes(' ' + k + ' ')) same.set(k, (same.get(k) || 0) + 1);
  for (const c of list) {
    let s = -1;
    for (const k of c.k) {
      if (all.includes(' ' + k + ' ')) { if (same.get(k) > 1 && k !== last) s = Math.max(s, 10 + c.p * 2 + c.g.filter((g) => all.includes(' ' + g + ' ')).length * 3); else if (k === last) s = Math.max(s, 10 + c.p * 2); }
      else if (last.length >= 2 && k.startsWith(last)) s = Math.max(s, 5 + c.p * 2 - (k.length - last.length) / 10);
      else if (last.length >= 5 && !MUSIC.has(last) && near(last, k)) s = Math.max(s, 3 + c.p * 2);
    }
    // (a given name begun, with the surname: "j s bach", "carl philipp")
    if (s < 0 && last.length >= 3 && c.g.some((g) => g.startsWith(last)) && c.k.some((k) => all.includes(' ' + k + ' '))) s = 9 + c.p;
    if (s >= 0) out.push({ c: c.c, n: c.n, s });
  }
  return out.sort((a, b) => b.s - a.s);
}
export async function imslpComposers(q) {
  const all = fold(q).split(' ').filter(Boolean);
  // (the last word typed is the one being written: a name's start; a music word is not a name)
  const w = all[all.length - 1] || '';
  if (w.length < 3 || STOP.has(w) || MUSIC.has(w) || /^\d+$/.test(w)) return [];
  const d = await jsonp({ action: 'query', list: 'prefixsearch', pssearch: w, psnamespace: '14', pslimit: '12' }, 6000);
  const out = [];
  for (const r of (d.query && d.query.prefixsearch) || []) {
    const cat = r.title.replace(/^Category:/, '');
    const m = cat.match(/^([^,()]+), ([^,()]+)$/); if (!m) continue;
    out.push({ c: cat, n: m[2] + ' ' + m[1] });
  }
  return out;
}
// what is left of the query once the pinned composer's name is taken out of it
export function pinnedRest(q, pin) {
  if (!pin) return null;
  const f = ' ' + fold(q) + ' ';
  const parts = fold(pin.n).split(' ');
  if (!parts.every((p) => f.includes(' ' + p + ' '))) return null;
  let rest = f; for (const p of parts) rest = rest.replace(' ' + p + ' ', ' ');
  return rest.trim().split(/\s+/).filter(Boolean).map(norm);
}

// onEarly(results) gets a first answer straight away when the full one takes longer.
// pin: a composer chosen from the suggestions ({ c: IMSLP's category, n: the name }).
export async function searchWorks(q, onEarly, pin) {
  const pq = await parseQuery(q);
  const pr = pinnedRest(q, pin);
  if (pr) { pq.composer = { c: pin.c, n: pin.n, k: [], g: [], p: 0 }; pq.words = pr; pq.keyWords = pr.filter((w) => !STOP.has(w)); }
  // a composer who is not in Stand's own list: IMSLP's list of composers finds them
  if (!pq.composer) {
    const found = await findComposerCategory(q).catch(() => null);
    if (found) { pq.composer = found.composer; pq.words = found.words; pq.keyWords = found.words.filter((w) => !STOP.has(w)); }
  }
  let results = [];
  // IMSLP's own search runs at the same time; it is used when the composer's list is not enough
  const quick = nativeSearch(q).catch(() => []);
  if (pq.composer) {
    let arrived = false;
    const wp = composerWorks(pq.composer.c).then((w) => { arrived = true; return w; });
    if (onEarly) quick.then((ts) => { if (!arrived && ts.length) onEarly({ composer: pq.composer, results: ts.map((t) => ({ title: t, score: 0.2 })), browse: false, early: true }); });
    const works = await wp;
    if (!pq.words.length) {
      results = works.map((t) => ({ title: t, score: 0.5 }));
      results.sort((a, b) => a.title.localeCompare(b.title));
      return { composer: pq.composer, results, browse: true };
    }
    results = works.map((t) => ({ title: t, score: scoreTitle(t, pq.words) - fold(t).length / 2000 }))
      .filter((r) => r.score > 0.3).sort((a, b) => b.score - a.score).slice(0, 30);
  }
  // IMSLP's own search always has its say (it knows a piece's other names: "Moonlight", "Trout", "Eroica"):
  // what it finds is added, and a piece of the composer's it finds that the words alone missed comes near
  // the top. (Before, with six or more near matches its answer was not asked — and a piece that is on
  // IMSLP did not show.) Not waited for more than a few seconds when the composer's list has answered.
  {
    const extra = pq.composer && results.length >= 6 ? await Promise.race([quick, new Promise((r) => setTimeout(() => r([]), 3500))]) : await quick;
    const seen = new Set(results.map((r) => r.title));
    const mine = pq.composer ? new Set((await composerWorks(pq.composer.c).catch(() => [])) || []) : new Set();
    extra.forEach((t, i) => { if (seen.has(t)) return; seen.add(t); results.push({ title: t, score: mine.has(t) && i < 5 ? 0.62 - i * 0.02 : 0.2 }); });
    results.sort((a, b) => b.score - a.score);
  }
  // A piece known by its own name that is part of a bigger work ("Nimrod", "The Swan", "Träumerei",
  // "Après un rêve"): Wikidata says which work it belongs to, and that work's IMSLP page comes first,
  // saying what is in it. Asked when the words found nothing good.
  if (!results.length || results[0].score < 0.75) {
    const parts = await wikidataParts(q).catch(() => []);
    const seen = new Map(results.map((r) => [r.title, r]));
    parts.reverse().forEach((p) => {
      const had = seen.get(p.title);
      if (had) { had.score = Math.max(had.score, 0.8); if (p.part) had.part = p.part; }
      else { const r = { title: p.title, score: 0.8, part: p.part }; seen.set(p.title, r); results.push(r); }
    });
    results.sort((a, b) => b.score - a.score);
  }
  if (results.length < 5) {
    const extra = await wikidataSearch(q).catch(() => []);
    const seen = new Set(results.map((r) => r.title));
    for (const t of extra) if (!seen.has(t)) { seen.add(t); results.push({ title: t, score: 0.15 }); }
  }
  return { composer: pq.composer, results, browse: false };
}

// IMSLP's own search, asked twice: as typed, and without the instrument and filler words (a
// piece's page is named after the piece, so "cello" or "for" can hide it).
async function nativeSearch(q) {
  const plain = fold(q).split(' ').filter((w) => w && !INSTR_WORDS.has(w) && !STOP.has(w)).join(' ');
  const qs = [q]; if (plain && plain !== fold(q) && plain.split(' ').length >= 1) qs.push(plain);
  // (typed in another language: asked in IMSLP's words too)
  const en = englishQuery(fold(q)).split(' ').filter((w) => w && !INSTR_WORDS.has(w) && !STOP.has(w)).join(' ');
  if (en && en !== plain && en !== fold(q)) qs.push(en);
  const answers = await Promise.all(qs.map((x) => jsonp({ action: 'query', list: 'search', srsearch: x, srnamespace: '0', srlimit: '40' }).catch(() => null)));
  const out = [];
  for (const d of answers) for (const r of (d && d.query && d.query.search) || []) {
    const m = r.snippet && r.snippet.match(/#REDIRECT \[\[([^\]]+)\]\]/i);
    const t = m ? m[1].replace(/<[^>]+>/g, '') : r.title;
    if (/\(.+\)$/.test(t) && !out.includes(t)) out.push(t);
  }
  if (!answers.some(Boolean)) throw new Error('network');
  return out;
}
const INSTR_WORDS = new Set(['cello', 'violoncello', 'violin', 'viola', 'piano', 'flute', 'oboe', 'clarinet', 'bassoon', 'horn', 'trumpet', 'guitar', 'harp', 'organ', 'bass', 'double', 'solo', 'and', 'with', 'for', 'sheet', 'music', 'score', 'pdf', 'free']);
// A composer page on IMSLP is a category named "Surname, Given names".
async function findComposerCategory(q) {
  const f = fold(q), toks = f.split(' ').filter((w) => w.length >= 3 && !MUSIC.has(w) && !STOP.has(w) && !/^\d+$/.test(w));
  if (!toks.length) return null;
  const d = await jsonp({ action: 'query', list: 'search', srsearch: toks.join(' '), srnamespace: '14', srlimit: '8' }, 5000);
  for (const r of (d.query && d.query.search) || []) {
    const cat = r.title.replace(/^Category:/, '');
    const m = cat.match(/^([^,()]+), ([^,()]+)$/); if (!m) continue;
    const sur = fold(m[1]), given = fold(m[2]).split(' ');
    if (!(' ' + f + ' ').includes(' ' + sur + ' ')) continue;
    let rest = ' ' + f + ' ';
    rest = rest.replace(' ' + sur + ' ', ' ');
    for (const g of given) rest = rest.replace(' ' + g + ' ', ' ');
    const words = rest.trim().split(/\s+/).filter(Boolean).map(norm);
    return { composer: { c: cat, n: m[2] + ' ' + m[1], k: [sur], g: given, p: 0 }, words };
  }
  return null;
}

// Wikidata's own search (it knows names in many languages and forgives the spelling): each piece
// found, with its IMSLP page, or the IMSLP page of the work it is part of.
export async function wikidataParts(q) {
  const api = (o) => fetch('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ ...o, format: 'json', origin: '*' })).then((r) => r.json());
  const d = await api({ action: 'query', list: 'search', srsearch: q, srlimit: '6' });
  const ids = ((d.query && d.query.search) || []).map((x) => x.title).filter((t) => /^Q\d+$/.test(t));
  if (!ids.length) return [];
  const e = await api({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims|labels', languages: 'en' });
  const val = (ent, p) => { const c = ent && ent.claims && ent.claims[p]; const v = c && c[0] && c[0].mainsnak.datavalue; return v ? v.value : null; };
  const out = [], parents = [];
  for (const id of ids) {
    const ent = e.entities && e.entities[id]; if (!ent) continue;
    const label = ent.labels && ent.labels.en ? ent.labels.en.value : '';
    const page = val(ent, 'P839');
    if (page && !String(page).startsWith('Category:')) { out.push({ title: String(page).replace(/_/g, ' ') }); continue; }
    const par = val(ent, 'P361');
    if (par && par.id) parents.push({ id: par.id, label });
  }
  if (parents.length) {
    const pe = await api({ action: 'wbgetentities', ids: [...new Set(parents.map((x) => x.id))].join('|'), props: 'claims' });
    for (const x of parents) {
      const page = val(pe.entities && pe.entities[x.id], 'P839');
      if (page && !String(page).startsWith('Category:')) out.push({ title: String(page).replace(/_/g, ' '), part: x.label });
    }
  }
  const seen = new Set(); return out.filter((r) => (seen.has(r.title) ? false : (seen.add(r.title), true))).slice(0, 4);
}
async function wikidataSearch(q) {
  const u = 'https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'query', list: 'search', srsearch: q + ' haswbstatement:P839', srlimit: '8', format: 'json', origin: '*' });
  const d = await fetch(u).then((r) => r.json());
  const ids = d.query.search.map((s) => s.title);
  if (!ids.length) return [];
  const u2 = 'https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims', format: 'json', origin: '*' });
  const e = await fetch(u2).then((r) => r.json());
  const out = [];
  for (const id of ids) {
    const c = e.entities[id] && e.entities[id].claims && e.entities[id].claims.P839;
    const v = c && c[0].mainsnak.datavalue && c[0].mainsnak.datavalue.value;
    if (v && !v.startsWith('Category:')) out.push(v.replace(/_/g, ' '));
  }
  return out;
}

// ---------- work page ----------
const TABS = { tabScore1: 'Full scores', tabScore2: 'Parts', tabScore3: 'Vocal scores', tabArrTrans: 'Arrangements', tabScore5: 'Other' };

const workMem = new Map();
export function workFiles(title) {
  if (!workMem.has(title)) {
    const p = cached('work2:' + title, 10 * DAY, async () => {   // (work2: with what the work is for)
      const d = await jsonp({ action: 'parse', page: title, prop: 'text', redirects: '1' }, 25000);
      if (!d.parse) throw new Error('missing');
      return { title: d.parse.title, ...parseWorkHtml(d.parse.text['*']) };
    });
    workMem.set(title, p); p.catch(() => workMem.delete(title));
  }
  return workMem.get(title);
}

export function parseWorkHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const files = [];
  for (const [id, group] of Object.entries(TABS)) {
    const tab = doc.getElementById(id);
    if (!tab) continue;
    for (const we of tab.querySelectorAll('.we')) {
      const ed = {};
      const info = we.querySelector('table.we_edition_info');
      if (info) for (const tr of info.querySelectorAll('tr')) {
        const th = tr.querySelector('th'), td = tr.querySelector('td');
        if (th && td) ed[th.textContent.replace(/\s+/g, ' ').trim()] = td.textContent.replace(/\s+/g, ' ').trim();
      }
      // nearest heading above this edition (arrangement name, e.g. "For Cello and Piano (Smith)")
      let heading = '';
      let el = we.previousElementSibling;
      while (el && !heading) { if (/^H[2-6]$/.test(el.tagName)) heading = el.textContent.trim(); el = el.previousElementSibling; }
      for (const fb of we.querySelectorAll('div[id^="IMSLP"]')) {
        const index = fb.id.slice(5);
        const internal = fb.querySelector('a.internal');
        const file = internal ? decodeURIComponent(internal.getAttribute('href').split('/').pop()) : '';
        if (!/\.pdf$/i.test(file)) continue;
        const label = (fb.querySelector('.we_file_download a span[title]') || fb.querySelector('.we_file_download a') || {}).textContent || 'Score';
        const dlEl = fb.querySelector('span[title^="Total number of downloads"]');
        const downloads = dlEl ? parseInt(dlEl.getAttribute('title').replace(/\D+/g, ''), 10) || 0 : 0;
        const meta = (fb.querySelector('.we_file_info2') || {}).textContent || '';
        const pages = (meta.match(/(\d+)\s*pp?\./) || [])[1];
        const size = (meta.match(/([\d.]+)\s*MB/) || [])[1];
        const publisher = ed['Publisher Info.'] || ed['Pub. Info.'] || ed['Publisher. Info.'] || Object.entries(ed).find(([k]) => /^Pub/.test(k))?.[1] || '';
        files.push({
          index, group, label: label.trim(), file, downloads, pages: pages ? +pages : null, size: size ? +size : null,
          editor: ed.Editor || '', arranger: ed.Arranger || '', instrumentation: ed.Instrumentation || '', publisher: publisher.replace(/\s*Plate.*$/, '').trim(),
          copyright: (ed.Copyright || '').replace(/\s*-.*$/, '').trim(), heading,
        });
      }
    }
  }
  // what the work is for ("cello, piano"), from the page's general information
  let instr = '';
  for (const th of doc.querySelectorAll('th')) if (/^\s*instrumentation\s*$/i.test(th.textContent) && !th.closest('.we')) { const td = th.parentElement && th.parentElement.querySelector('td'); if (td) { instr = td.textContent.replace(/\s+/g, ' ').trim(); break; } }
  return { files, instr };
}

export function rankFiles(files, words, ctx = '') {
  const forMe = (f) => {
    const hay = ' ' + fold([f.label, f.instrumentation, f.heading, f.arranger].join(' ')) + ' ';
    return words.some((w) => hay.includes(' ' + fold(w)) || (w.length > 5 && hay.includes(fold(w))));
  };
  const all = files.map((f) => ({ ...f, mine: words.length ? forMe(f) : false }));
  const byDl = (a, b) => b.downloads - a.downloads;
  // The piano accompaniment, for playing with a pianist: a piano part (or piano score) of the work,
  // a concerto's piano reduction, or the score itself when the piece is for the instrument and piano
  // (in a sonata the pianist plays from the full score).
  const pf = pianoFor(all, words, ctx);
  // (your own part first: its name says your instrument; the piano's score of an arrangement "for
  // cello and piano" is the pianist's, not yours)
  const named = (f) => (words.some((w) => (' ' + fold(f.label) + ' ').includes(' ' + fold(w)) || (w.length > 5 && fold(f.label).includes(fold(w)))) ? 1 : 0);
  const pianoOnly = (f) => (PIANO.test(fold(f.label)) && !named(f) ? 1 : 0);
  const mine = all.filter((f) => f.mine && !(pf && f.index === pf.f.index)).sort((a, b) => named(b) - named(a) || pianoOnly(a) - pianoOnly(b) || byDl(a, b));
  const score = all.filter((f) => f.group === 'Full scores').sort(byDl);
  const top = [...all].sort(byDl);
  const picks = [];
  if (mine[0]) picks.push({ why: 'mine', f: mine[0] });
  if (score[0] && !picks.some((p) => p.f.index === score[0].index)) picks.push({ why: 'score', f: score[0] });
  if (top[0] && !picks.some((p) => p.f.index === top[0].index)) picks.push({ why: 'top', f: top[0] });
  if (pf) {
    const same = picks.find((p) => p.f.index === pf.f.index);
    if (same) { same.why = 'piano'; same.pianoKind = pf.kind; }
    else picks.splice(picks[0] && picks[0].why === 'mine' ? 1 : 0, 0, { why: 'piano', pianoKind: pf.kind, f: pf.f });
  }
  const groups = {};
  for (const f of all) (groups[f.group] = groups[f.group] || []).push(f);
  for (const g of Object.values(groups)) g.sort((a, b) => (b.mine - a.mine) || byDl(a, b));
  return { picks, groups, mostDownloaded: top[0] ? top[0].index : null };
}

const PIANO = /\b(piano|pianoforte|klavier|clavier|keyboard|cembalo|harpsichord)\b/;
// (words: how the person's instrument is named, to know it is not the piano itself; ctx: what the
// work is for, from its page and title, e.g. "cello, piano" or "Cello Concerto … cello, orchestra")
export function pianoFor(all, words, ctx = '') {
  const mineW = (words || []).map((w) => fold(w)).filter(Boolean);
  if (mineW.some((w) => PIANO.test(w))) return null;   // a pianist: the score is already theirs
  const c = fold(ctx), orch = /\b(orchestra|orchester|orchestre|orchestral|strings|band|ensemble)\b/.test(c);
  const withPiano = PIANO.test(c) && !orch;
  const txt = (f) => fold(f.label + ' ' + (f.heading || ''));
  const lab = (f) => fold(f.label);
  const byDl = (a, b) => b.downloads - a.downloads;
  const isMine = (f) => mineW.some((w) => lab(f).includes(w)) && !/score|partitur|complete/.test(lab(f));
  // a piano part or a piano score in the parts ("Piano", "Piano Score", "Klavierstimme"); not the
  // piano of an orchestra
  if (!orch) {
    const parts = all.filter((f) => f.group === 'Parts' && PIANO.test(lab(f)) && !isMine(f)).sort(byDl);
    if (parts[0]) return { f: parts[0], kind: 'part' };
  }
  // a piece for the instrument and piano: the pianist plays from the full score
  if (withPiano) {
    const full = all.filter((f) => f.group === 'Full scores' && !isMine(f)).sort(byDl);
    if (full[0]) return { f: full[0], kind: 'score' };
  }
  // a piano reduction (a concerto's, or an arrangement for the instrument and piano): its piano score
  const arr = all.filter((f) => f.group === 'Arrangements' && PIANO.test(txt(f)) && !isMine(f) && /score|reduction|klavierauszug|piano|complete|partitur/.test(lab(f)));
  const forMine = (f) => (mineW.some((w) => fold((f.heading || '') + ' ' + (f.instrumentation || '')).includes(w)) ? 1 : 0);
  arr.sort((a, b) => forMine(b) - forMine(a) || byDl(a, b));
  if (arr[0]) return { f: arr[0], kind: 'reduction' };
  return null;
}

export const fileUrl = (index) => 'https://imslp.org/wiki/Special:ImagefromIndex/' + index;
export const workUrl = (title) => 'https://imslp.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
