// The words on the ready-made pages (Designs) in a language: the app's own, or another chosen in the
// gallery ("Template language": a German worksheet while the app is in Portuguese).
// Only the words a design puts on a new page are translated, as it is made; once on the page they are
// the person's own and never touched again.
// Each language has its list (js/lang/tpl/<lang>.json): whole lines, and the parts of lines put
// together with " · " or " / " ("Grade 4 · paper A"); numbers stand as {0}, {1}… ("set {0} of {1}").
// Names (composers, places, people) have no entry and stay as they are.
import { LANG, LANGS } from './i18n.js';

const CODES = LANGS.map((l) => l[0]);
export function tplChoice() { try { const v = localStorage.getItem('standTplLang'); return v && (v === 'auto' || CODES.includes(v)) ? v : 'auto'; } catch { return 'auto'; } }
export function tplLang() { const c = tplChoice(); return c === 'auto' ? LANG : c; }
export function setTplChoice(v) { try { localStorage.setItem('standTplLang', v || 'auto'); } catch {} }

const DICTS = new Map();   // lang -> Map (or a promise while it loads)
export async function loadTpl(lang = tplLang()) {
  if (lang === 'en') return null;
  const have = DICTS.get(lang); if (have) return have instanceof Map ? have : await have;
  const p = fetch('js/lang/tpl/' + lang + '.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    .then((d) => { const m = new Map(Object.entries(d)); DICTS.set(lang, m); return m; });
  DICTS.set(lang, p);
  return p;
}
export const tplReady = (lang = tplLang()) => lang === 'en' || DICTS.get(lang) instanceof Map;

// (a question's letter or number in front of it: "(a) ", "3  ", "B  " (a section), "• ")
const PRE = /^(\(?[a-z]\)\s+|\(?[ivx]{1,4}\)\s+|\d{1,2}[.)]?\s{1,3}|[A-F]\s{2,3}|[•–]\s+)(?=\S)/;
const NUM = /\d+(?:[.,:]\d+)*/g;
function seg(D, s) {
  if (!s || !/[A-Za-z]{2}/.test(s)) return s;
  const v = D.get(s); if (v != null) return v;
  if (/\d/.test(s)) {
    const nums = []; const k = s.replace(NUM, (m) => '{' + (nums.push(m) - 1) + '}');
    const t = D.get(k); if (t != null) return t.replace(/\{(\d)\}/g, (_, n) => nums[+n] ?? '');
  }
  return s;
}
function line(D, l) {
  const lead = l.match(/^\s*/)[0], trail = l.match(/\s*$/)[0], core = l.trim();
  if (!core) return l;
  const whole = D.get(core); if (whole != null) return lead + whole + trail;
  const m = core.match(PRE), pre = m ? m[0] : '', rest = m ? core.slice(pre.length) : core;
  let out;
  if (/ · | \/ /.test(rest)) out = rest.split(/( · | \/ )/).map((p, i) => (i % 2 ? p : seg(D, p.trim()))).join('');
  else out = seg(D, rest);
  return lead + pre + out + trail;
}
// one text of a design in the template language (as it is when the language is English or not loaded)
export function tplText(txt, lang = tplLang()) {
  if (!txt || lang === 'en') return txt;
  const D = DICTS.get(lang); if (!(D instanceof Map) || !D.size) return txt;
  const all = D.get(txt.trim()); if (all != null) return all;
  return txt.split('\n').map((l) => line(D, l)).join('\n');
}
