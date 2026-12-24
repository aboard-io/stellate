// Global Reach i18n, regional note naming, cyclic meter helpers, and microtonal key labels.
// Zero dependencies. Works in browser (window.S88I18n) and Node (module.exports).
(function (root) {
'use strict';

const SUPPORTED = ['en', 'ja', 'es', 'zh', 'ko', 'de', 'fr', 'ar', 'pt'];
const RTL_LANGS = new Set(['ar']);
const LANG_LABELS = {
  en: 'English',
  ja: '日本語',
  es: 'Español',
  zh: '中文',
  ko: '한국어',
  de: 'Deutsch',
  fr: 'Français',
  ar: 'العربية',
  pt: 'Português',
};

const NOTE_SYSTEMS = ['cde', 'solfege', 'german'];
const NOTE_SYSTEM_LABELS = {
  cde: 'C D E',
  solfege: 'Do Re Mi',
  german: 'C D E F G A H',
};
const NOTE_TABLES = {
  cde: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  solfege: ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'],
  german: ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'],
};

const KEY_LANG = 's88.lang';
const KEY_NOTE = 's88.noteSystem';

// Cyclic meter & free-pulse presets (Hindustani/Carnatic tala, Balkan aksak, Afro-Latin clave, unmetered)
const METER_PRESETS = [
  { id: '4/4', num: 4, den: 4, groups: [], unmetered: 0, labelKey: 'meter.standard44' },
  { id: '3/4', num: 3, den: 4, groups: [], unmetered: 0, labelKey: 'meter.standard34' },
  { id: '6/8', num: 6, den: 8, groups: [3, 3], unmetered: 0, labelKey: 'meter.standard68' },
  { id: '5/4', num: 5, den: 4, groups: [3, 2], unmetered: 0, labelKey: 'meter.standard54' },
  { id: '7/8-322', num: 7, den: 8, groups: [3, 2, 2], unmetered: 0, labelKey: 'meter.aksak322' },
  { id: '7/8-223', num: 7, den: 8, groups: [2, 2, 3], unmetered: 0, labelKey: 'meter.aksak223' },
  { id: '9/8-2223', num: 9, den: 8, groups: [2, 2, 2, 3], unmetered: 0, labelKey: 'meter.aksak98' },
  { id: '8/8-332', num: 8, den: 8, groups: [3, 3, 2], unmetered: 0, labelKey: 'meter.tresillo' },
  { id: '16/16-clave', num: 16, den: 16, groups: [3, 3, 4, 2, 4], unmetered: 0, labelKey: 'meter.clave32' },
  { id: '16/4-teental', num: 16, den: 4, groups: [4, 4, 4, 4], unmetered: 0, cycleName: 'Teental', labelKey: 'meter.talaTeental' },
  { id: '10/8-jhaptal', num: 10, den: 8, groups: [2, 3, 2, 3], unmetered: 0, cycleName: 'Jhaptal', labelKey: 'meter.talaJhaptal' },
  { id: '7/8-rupak', num: 7, den: 8, groups: [3, 2, 2], unmetered: 0, cycleName: 'Rupak', labelKey: 'meter.talaRupak' },
  { id: 'free', num: 4, den: 4, groups: [], unmetered: 1, cycleName: 'Free', labelKey: 'meter.freePulse' },
];

const dicts = Object.create(null);
const listeners = new Set();
let curLang = 'en';
let curNoteSys = 'cde';
let readyPromise = null;

function readStorage(k) {
  try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch { return null; }
}
function writeStorage(k, v) {
  try { if (root.localStorage) root.localStorage.setItem(k, v); } catch { /* ignore */ }
}

function normLang(code) {
  if (!code) return null;
  const base = String(code).trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED.includes(base) ? base : null;
}

function normNoteSystem(sys) {
  const v = String(sys || '').trim().toLowerCase();
  return NOTE_SYSTEMS.includes(v) ? v : null;
}

function detectInitialLang() {
  try {
    if (root.location && root.location.search) {
      const q = new URLSearchParams(root.location.search).get('lang');
      const nl = normLang(q);
      if (nl) return nl;
    }
  } catch { /* ignore */ }
  const kept = normLang(readStorage(KEY_LANG));
  if (kept) return kept;
  try {
    if (root.navigator) {
      const navList = Array.isArray(root.navigator.languages) && root.navigator.languages.length
        ? root.navigator.languages
        : [root.navigator.language];
      for (const c of navList) {
        const nl = normLang(c);
        if (nl) return nl;
      }
    }
  } catch { /* ignore */ }
  return 'en';
}

function detectInitialNoteSystem() {
  return normNoteSystem(readStorage(KEY_NOTE)) || 'cde';
}

function applyDocAttrs(code) {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = code;
    document.documentElement.dir = dir(code);
  }
}

function notify() {
  for (const fn of listeners) {
    try { fn({ lang: curLang, dir: dir(curLang), noteSystem: curNoteSys }); } catch { /* ignore */ }
  }
}

async function fetchLocale(code) {
  if (dicts[code]) return dicts[code];
  if (typeof fetch !== 'function') return null;
  try {
    const r = await fetch('locales/' + code + '.json');
    if (!r.ok) return null;
    const data = await r.json();
    if (data && typeof data === 'object') dicts[code] = data;
    return dicts[code] || null;
  } catch {
    return null;
  }
}

function register(code, dict) {
  const nl = normLang(code);
  if (nl && dict && typeof dict === 'object') dicts[nl] = dict;
}

function dir(code) {
  const l = normLang(code) || curLang;
  return RTL_LANGS.has(l) ? 'rtl' : 'ltr';
}

function lang() { return curLang; }

function noteSystem() { return curNoteSys; }

function setNoteSystem(sys) {
  const ns = normNoteSystem(sys) || 'cde';
  if (ns === curNoteSys) return ns;
  curNoteSys = ns;
  writeStorage(KEY_NOTE, ns);
  notify();
  return ns;
}

async function setLang(code) {
  const nl = normLang(code) || 'en';
  if (!dicts[nl]) await fetchLocale(nl);
  curLang = nl;
  writeStorage(KEY_LANG, nl);
  applyDocAttrs(nl);
  notify();
  return nl;
}

function t(key, vars) {
  const d = dicts[curLang];
  const en = dicts.en;
  let s = (d && Object.prototype.hasOwnProperty.call(d, key)) ? d[key]
    : (en && Object.prototype.hasOwnProperty.call(en, key)) ? en[key]
      : key;
  if (vars && typeof vars === 'object') {
    s = String(s).replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) && vars[k] != null ? String(vars[k]) : m));
  }
  return s;
}

/** Pitch class (0..11) or full MIDI note (with octave when passMidi=true or pc >= 12) */
function noteName(pc, withOct) {
  const tbl = NOTE_TABLES[curNoteSys] || NOTE_TABLES.cde;
  if (typeof pc !== 'number' || !Number.isFinite(pc)) return tbl[0];
  const n = Math.round(pc);
  const idx = ((n % 12) + 12) % 12;
  if (withOct || n >= 12 || n < 0) return tbl[idx] + (Math.floor(n / 12) - 1);
  return tbl[idx];
}

function ready() {
  if (readyPromise) return readyPromise;
  curLang = detectInitialLang();
  curNoteSys = detectInitialNoteSystem();
  applyDocAttrs(curLang);
  readyPromise = (async () => {
    const loads = [fetchLocale('en')];
    if (curLang !== 'en') loads.push(fetchLocale(curLang));
    await Promise.all(loads);
    applyDocAttrs(curLang);
    notify();
    return curLang;
  })();
  return readyPromise;
}

function onChange(fn) {
  if (typeof fn === 'function') listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Pure helper for cyclic meters (tala, aksak, clave) and unmetered free-pulse mode.
 * Returns { unmetered, label, groups, total, accents: [{ step, group, kind: 'sam'|'tali'|'khali'|'accent' }] }.
 */
function meterInfo(meter, spb) {
  const m = meter && typeof meter === 'object' ? meter : { num: 4, den: 4 };
  const num = Math.max(1, Math.min(32, Math.round(m.num) || 4));
  const den = [1, 2, 4, 8, 16].includes(Math.round(m.den)) ? Math.round(m.den) : 4;
  const steps = Math.max(1, spb || 16);
  if (m.unmetered) {
    return {
      unmetered: true,
      num,
      den,
      groups: [],
      total: 0,
      cycleName: m.cycleName || 'Free',
      label: t('meter.freeShort') === 'meter.freeShort' ? 'Free' : t('meter.freeShort'),
      accents: [],
    };
  }
  const raw = Array.isArray(m.groups) ? m.groups.map(v => Math.round(v)).filter(v => v >= 1 && v <= 16) : [];
  if (!raw.length) {
    return {
      unmetered: false,
      num,
      den,
      groups: [],
      total: num,
      cycleName: m.cycleName || '',
      label: num + '/' + den,
      accents: [{ step: 0, group: 0, kind: 'sam' }],
    };
  }
  const total = raw.reduce((a, b) => a + b, 0);
  const isTeental = raw.length === 4 && raw.every(x => x === 4) && (/teental/i.test(m.cycleName || '') || (num === 16 && den === 4));
  const isJhaptal = raw.length === 4 && raw[0] === 2 && raw[1] === 3 && raw[2] === 2 && raw[3] === 3;
  const isRupak = raw.length === 3 && raw[0] === 3 && raw[1] === 2 && raw[2] === 2 && /rupak/i.test(m.cycleName || '');
  const accents = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    const step = acc * steps / total;
    let kind = i === 0 ? 'sam' : 'accent';
    if (isTeental || isJhaptal) kind = i === 0 ? 'sam' : i === 2 ? 'khali' : 'tali';
    else if (isRupak) kind = i === 0 ? 'khali' : 'tali';
    accents.push({ step, group: i, len: raw[i], kind });
    acc += raw[i];
  }
  const shortLabel = raw.join('+') + '/' + den;
  return {
    unmetered: false,
    num,
    den,
    groups: raw,
    total,
    cycleName: m.cycleName || '',
    label: m.cycleName ? m.cycleName + ' ' + shortLabel : shortLabel,
    shortLabel,
    accents,
  };
}

/**
 * Pure helper for microtonal piano roll key labels when a track/song uses an alternate tuning.
 * Returns null for standard 12-TET equal tuning (when tuning is null/empty or matches exact 12x100 cents without map).
 */
function microtonalLabel(midiNote, tuning, baseKey) {
  if (!tuning || !Array.isArray(tuning.scale) || !tuning.scale.length) return null;
  const sc = tuning.scale;
  const n = sc.length;
  const hasMap = Array.isArray(tuning.map) && tuning.map.length > 0;
  const isStandard12 = !hasMap && n === 12 && sc.every((c, i) => Math.abs(c - (i + 1) * 100) < 0.5);
  if (isStandard12) return null;

  const turn = sc[n - 1] || 1200;
  const rootMidi = tuning.keyed ? (60 + ((baseKey | 0) % 12)) : (tuning.root != null ? tuning.root : 60);
  const diff = midiNote - rootMidi;
  let degRaw = diff;
  if (hasMap) {
    const mLen = tuning.map.length;
    const mIdx = ((diff % mLen) + mLen) % mLen;
    const mapped = tuning.map[mIdx];
    if (mapped == null || mapped < 0) return { label: '—', degree: -1, cents: 0, offset: 0, accidental: '', unmapped: true };
    degRaw = Math.floor(diff / mLen) * n + mapped;
  }
  const octShift = Math.floor(degRaw / n);
  const deg = ((degRaw % n) + n) % n;
  const centsInTurn = deg === 0 ? 0 : sc[deg - 1];
  const centsFromRoot = octShift * turn + centsInTurn;
  const midiFloat = rootMidi + centsFromRoot / 100;
  let nearestMidi = Math.round(midiFloat);
  let offset = Math.round((midiFloat - nearestMidi) * 100); // -50..+50 vs nearest 12-TET semitone
  if (Math.abs(offset) === 50) {
    // At exact quarter-tone ties, spell against the natural pitch class (e.g. 50c -> C half-sharp, 350c -> E half-flat)
    const lo = Math.floor(midiFloat);
    const hi = lo + 1;
    const isNat = m => [0, 2, 4, 5, 7, 9, 11].includes(((m % 12) + 12) % 12);
    nearestMidi = isNat(lo) ? lo : (isNat(hi) ? hi : lo);
    offset = Math.round((midiFloat - nearestMidi) * 100);
  }
  let accidental = '';
  if (offset >= 20 && offset <= 50) accidental = '\uD834\uDF32'; // 𝄲 half-sharp
  else if (offset <= -20 && offset >= -50) accidental = '\uD834\uDF33'; // 𝄳 half-flat
  const pcName = noteName(((nearestMidi % 12) + 12) % 12);
  const sign = offset > 0 ? '+' : offset < 0 ? '\u2212' : '';
  const centTxt = Math.abs(offset) >= 2 ? sign + Math.abs(offset) + '\u00a2' : '';
  const degNum = deg + 1;
  const label = n === 12 && !hasMap
    ? pcName + accidental + (centTxt ? ' ' + centTxt : '')
    : 'd' + degNum + (accidental ? accidental : '') + (centTxt ? ' ' + centTxt : '');
  const title = (tuning.name || 'Custom') + ' · ' + (degNum) + '/' + n + ' · '
    + Math.round(centsFromRoot * 10) / 10 + '\u00a2 from root' + (centTxt ? ' (' + centTxt + ' vs ' + pcName + ')' : '');
  return { label, degree: degNum, steps: n, cents: Math.round(centsFromRoot * 10) / 10, offset, accidental, note: pcName, unmapped: false, title };
}

/**
 * CJK-aware text segmentation into wrappable units using Intl.Segmenter when available,
 * with a clean Unicode CJK fallback when unavailable.
 */
const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u3000-\u303f\uff00-\uffef]/;
function hasCJK(text) { return CJK_RE.test(String(text || '')); }
function segmentWords(text, locale) {
  const s = String(text || '');
  if (!s) return [];
  if (!hasCJK(s)) return s.split(' ').map((w, i, arr) => i < arr.length - 1 ? w + ' ' : w);
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      const seg = new Intl.Segmenter(locale || curLang || 'en', { granularity: 'word' });
      const out = [];
      for (const part of seg.segment(s)) out.push(part.segment);
      return out;
    } catch { /* fall through */ }
  }
  // Fallback: split Latin word runs, whitespace, and individual CJK characters
  return s.match(/[^\s\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]+|\s+|./gu) || [s];
}

function segmentGraphemes(text, locale) {
  const s = String(text || '');
  if (!s) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      const seg = new Intl.Segmenter(locale || curLang || 'en', { granularity: 'grapheme' });
      const out = [];
      for (const part of seg.segment(s)) out.push(part.segment);
      return out;
    } catch { /* fall through */ }
  }
  return Array.from(s);
}

/**
 * Pure CJK-aware line wrapper given a width measurement function `measure(str)`.
 * Preserves exact space wrapping for non-CJK text and smoothly breaks CJK text by word/grapheme.
 */
function wrapLines(text, maxWidth, most, measure, locale) {
  const s = String(text || '');
  if (!hasCJK(s)) {
    let l = [''];
    for (const word of s.split(' ')) {
      const cur = l[l.length - 1];
      const next = cur ? cur + ' ' + word : word;
      if (!cur || measure(next) <= maxWidth) l[l.length - 1] = next;
      else l.push(word);
    }
    if (l.length > most) l = l.slice(0, most - 1).concat(l.slice(most - 1).join(' '));
    let over = false;
    const out = l.map(line => {
      if (measure(line) <= maxWidth) return line;
      let t = line;
      while (t.length > 2 && measure(t + '\u2026') > maxWidth) t = t.slice(0, -1);
      over = true;
      return t + '\u2026';
    });
    return Object.assign(out, { over });
  }
  const tokens = segmentWords(s, locale);
  const outLines = [''];
  const pushToken = tok => {
    const cur = outLines[outLines.length - 1];
    const next = cur + tok;
    if (!cur) {
      if (/^\s+$/.test(tok)) return;
      if (measure(tok) <= maxWidth) { outLines[outLines.length - 1] = tok; return; }
      for (const g of segmentGraphemes(tok, locale)) {
        const c2 = outLines[outLines.length - 1];
        if (!c2 || measure(c2 + g) <= maxWidth) outLines[outLines.length - 1] = c2 + g;
        else outLines.push(g);
      }
      return;
    }
    if (measure(next) <= maxWidth) {
      outLines[outLines.length - 1] = next;
      return;
    }
    outLines[outLines.length - 1] = cur.replace(/\s+$/, '');
    if (/^\s+$/.test(tok)) return;
    if (measure(tok) <= maxWidth) {
      outLines.push(tok);
    } else {
      outLines.push('');
      for (const g of segmentGraphemes(tok, locale)) {
        const c2 = outLines[outLines.length - 1];
        if (!c2 || measure(c2 + g) <= maxWidth) outLines[outLines.length - 1] = c2 + g;
        else outLines.push(g);
      }
    }
  };
  for (const tok of tokens) pushToken(tok);
  let l = outLines.map(x => x.replace(/\s+$/, '')).filter((x, i, a) => x || a.length === 1);
  let over = false;
  if (l.length > most) {
    over = true;
    l = l.slice(0, most - 1).concat(l.slice(most - 1).join(''));
  }
  const res = l.map(line => {
    if (measure(line) <= maxWidth) return line;
    const gs = segmentGraphemes(line, locale);
    while (gs.length > 1 && measure(gs.join('') + '\u2026') > maxWidth) gs.pop();
    over = true;
    return gs.join('') + '\u2026';
  });
  return Object.assign(res, { over });
}

const api = {
  SUPPORTED,
  LANG_LABELS,
  NOTE_SYSTEMS,
  NOTE_SYSTEM_LABELS,
  NOTE_TABLES,
  METER_PRESETS,
  t,
  lang,
  setLang,
  dir,
  noteName,
  noteSystem,
  setNoteSystem,
  ready,
  onChange,
  register,
  meterInfo,
  microtonalLabel,
  hasCJK,
  segmentWords,
  segmentGraphemes,
  wrapLines,
};

root.S88I18n = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
