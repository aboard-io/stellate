// SPDX-License-Identifier: MIT
// Note spelling, cyclic meters, key labels and canvas word wrapping.
(function (root) {
'use strict';
const language = root.S88L10n || require('./lib/l10n/index.js');
const msg = language.t;
const NOTE_SYSTEMS = ['cde', 'solfege', 'german'];
const NOTE_SYSTEM_LABELS = {
  get cde() { return msg('song-menu-note-system-cde'); },
  get solfege() { return msg('song-menu-note-system-solfege'); },
  get german() { return msg('song-menu-note-system-german'); }
};
const NOTE_TABLES = {
  cde: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  solfege: ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'],
  german: ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'],
};

const KEY_NOTE = 's88.noteSystem';

// Cyclic meter & free-pulse presets (Hindustani/Carnatic tala, Balkan aksak, Afro-Latin clave, unmetered)
const METER_PRESETS = [
  { id: '4/4', num: 4, den: 4, groups: [], unmetered: 0, label: () => msg('meter-standard44') },
  { id: '3/4', num: 3, den: 4, groups: [], unmetered: 0, label: () => msg('meter-standard34') },
  { id: '6/8', num: 6, den: 8, groups: [3, 3], unmetered: 0, label: () => msg('meter-standard68') },
  { id: '5/4', num: 5, den: 4, groups: [3, 2], unmetered: 0, label: () => msg('meter-standard54') },
  { id: '7/8-322', kind: 'uneven', num: 7, den: 8, groups: [3, 2, 2], unmetered: 0, label: () => msg('meter-aksak322') },
  { id: '7/8-223', kind: 'uneven', num: 7, den: 8, groups: [2, 2, 3], unmetered: 0, label: () => msg('meter-aksak223') },
  { id: '9/8-2223', kind: 'uneven', num: 9, den: 8, groups: [2, 2, 2, 3], unmetered: 0, label: () => msg('meter-aksak98') },
  { id: '8/8-332', kind: 'uneven', num: 8, den: 8, groups: [3, 3, 2], unmetered: 0, label: () => msg('meter-tresillo') },
  { id: '16/16-clave', kind: 'uneven', num: 16, den: 16, groups: [3, 3, 4, 2, 4], unmetered: 0,
    label: () => msg('meter-clave32') },
  { id: '16/4-teental', kind: 'tala', num: 16, den: 4, groups: [4, 4, 4, 4], unmetered: 0, cycleName: 'Teental',
    label: () => msg('meter-tala-teental') },
  { id: '10/8-jhaptal', kind: 'tala', num: 10, den: 8, groups: [2, 3, 2, 3], unmetered: 0, cycleName: 'Jhaptal',
    label: () => msg('meter-tala-jhaptal') },
  { id: '7/8-rupak', kind: 'tala', num: 7, den: 8, groups: [3, 2, 2], unmetered: 0, cycleName: 'Rupak',
    label: () => msg('meter-tala-rupak') },
  { id: 'free', kind: 'free', num: 4, den: 4, groups: [], unmetered: 1, cycleName: 'Free',
    label: () => msg('meter-free-pulse') },
];


let curNoteSys = normNoteSystem(readStorage(KEY_NOTE)) || 'cde';
function readStorage(k) {
  try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch { return null; }
}
function writeStorage(k, v) {
  try { if (root.localStorage) root.localStorage.setItem(k, v); } catch { /* ignore */ }
}

function normNoteSystem(sys) {
  const v = String(sys || '').trim().toLowerCase();
  return NOTE_SYSTEMS.includes(v) ? v : null;
}

function noteSystem() { return curNoteSys; }

function setNoteSystem(sys) {
  const ns = normNoteSystem(sys) || 'cde';
  if (ns === curNoteSys) return ns;
  curNoteSys = ns;
  writeStorage(KEY_NOTE, ns);
  language.refresh();
  return ns;
}

// a key of a tuning whose octave is not twelve keys (os/music/octave.js): its letter in the chosen words, and its sign
function keyed(o, n) {
  const p = o.parts(n), letter = (NOTE_TABLES[curNoteSys] || NOTE_TABLES.cde)[p.pc];
  if (curNoteSys !== 'german') return letter + p.sign;
  const sign = p.sign.replace(/^#/, 'is').replace(/^b/, 'es');
  return (letter + sign).replace(/^Hes/, 'B').replace(/^([EA])es/, '$1s');
}

/**
 * @param {number} pc Pitch class or MIDI note.
 * @param {boolean} [withOct] Include the octave even for a pitch class.
 * @param {any} [tr] The track it is on, where that may be tuned by itself.
 */
function noteName(pc, withOct, tr) {
  const tbl = NOTE_TABLES[curNoteSys] || NOTE_TABLES.cde;
  if (typeof pc !== 'number' || !Number.isFinite(pc)) return tbl[0];
  const n = Math.round(pc);
  const keys = withOct || n >= 12 || n < 0 ? language.octave?.(undefined, tr) : null;
  if (keys) return keyed(keys, n) + keys.number(n);
  const idx = ((n % 12) + 12) % 12;
  if (withOct || n >= 12 || n < 0) return tbl[idx] + (Math.floor(n / 12) - 1);
  return tbl[idx];
}

/**
 * Pure helper for cyclic meters (tala, aksak, clave) and unmetered free-pulse mode.
 * @param {{num:number, den:number, groups?:number[], unmetered?:number, cycleName?:string}} meter
 * @param {number} spb Steps in one bar.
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
      label: msg('meter-free-short'),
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
  // a cycle of the theory shelf says what the hands do at each part (S88World.marks)
  const signs = Array.isArray(m.signs) && m.signs.length === raw.length ? m.signs : null;
  const isTeental = raw.length === 4 && raw.every(x => x === 4)
    && (/teental/i.test(m.cycleName || '') || (num === 16 && den === 4));
  const isJhaptal = raw.length === 4 && raw[0] === 2 && raw[1] === 3 && raw[2] === 2 && raw[3] === 3;
  const isRupak = raw.length === 3 && raw[0] === 3 && raw[1] === 2 && raw[2] === 2
    && /rupak/i.test(m.cycleName || '');
  const accents = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    const step = acc * steps / total;
    let kind = i === 0 ? 'sam' : 'accent';
    if (signs) {
      kind = signs[i] === 'wave' ? 'khali' : signs[i] === 'sam' || signs[i] === 'start' ? 'sam' : signs[i] === 'part' ? 'accent' : 'tali';
      if (m.ends) { accents.push({ step: (acc + raw[i] - 1) * steps / total, group: i, len: raw[i], kind }); acc += raw[i]; continue; }
    } else if (isTeental || isJhaptal) kind = i === 0 ? 'sam' : i === 2 ? 'khali' : 'tali';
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
    label: m.cycleName ? msg('meter-cycle', { cycle: m.cycleName, grouping: shortLabel }) : shortLabel,
    shortLabel,
    accents,
  };
}

/**
 * Pure helper for microtonal piano roll key labels when a track/song uses an alternate tuning.
 * Returns null for standard equal temperament without a key map.
 * @param {number} midiNote
 * @param {{scale:number[], map?:number[], root?:number, keyed?:boolean, name?:string}} tuning
 * @param {number} baseKey
 */
function microtonalLabel(midiNote, tuning, baseKey) {
  if (!tuning || !Array.isArray(tuning.scale) || !tuning.scale.length) return null;
  const sc = tuning.scale;
  const n = sc.length;
  const hasMap = Array.isArray(tuning.map) && tuning.map.length > 0;
  const isStandard12 = !hasMap && n === 12 && sc.every((c, i) => Math.abs(c - (i + 1) * 100) < 0.5);
  if (isStandard12) return null;
  // (an octave of other than twelve keys: spelt by its fifths, or else named from the nearest half step, with the cents from it)
  const keys = language.octave?.({ tuning, key: baseKey, scale: 'MAJOR' }) || null, spelt = !!keys?.fifth;

  const turn = sc[n - 1] || 1200;
  const rootMidi = tuning.keyed ? (60 + ((baseKey | 0) % 12)) : (tuning.root != null ? tuning.root : 60);
  const diff = midiNote - rootMidi;
  let degRaw = diff;
  if (hasMap) {
    const mLen = tuning.map.length;
    const mIdx = ((diff % mLen) + mLen) % mLen;
    const mapped = tuning.map[mIdx];
    if (mapped == null || mapped < 0) {
      return { label: '—', degree: -1, cents: 0, offset: 0, accidental: '', unmapped: true };
    }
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
    // Spell quarter-tone ties against the natural pitch class.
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
  const label = keys ? keyed(keys, midiNote) + (!spelt && centTxt ? ' ' + centTxt : '') : n === 12 && !hasMap
    ? pcName + accidental + (centTxt ? ' ' + centTxt : '')
    : msg('tuning-degree-name', { degree: String(degNum) + accidental, cents: centTxt ? ' ' + centTxt : '' });
  const name = tuning.name || msg('tuning-custom');
  const cents = Math.round(centsFromRoot * 10) / 10;
  const title = centTxt
    ? msg('tuning-key-offset', { name, degree: degNum, steps: n, cents, offset: centTxt, note: pcName })
    : msg('tuning-key', { name, degree: degNum, steps: n, cents });
  if (keys) return { label, degree: degNum, steps: n, cents, offset, accidental, note: pcName, unmapped: false, title: noteName(midiNote, true, { tuning }) + '. ' + title };
  return { label, degree: degNum, steps: n, cents, offset, accidental, note: pcName,
    unmapped: false, title };
}

/**
 * CJK-aware text segmentation into wrappable units using Intl.Segmenter when available,
 * with a clean Unicode CJK fallback when unavailable.
 */
const CJK_RE = new RegExp('[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff' +
  '\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u3000-\u303f\uff00-\uffef]');
function hasCJK(text) { return CJK_RE.test(String(text || '')); }
function segmentWords(text, locale) {
  const s = String(text || '');
  if (!s) return [];
  if (!hasCJK(s)) return s.split(' ').map((w, i, arr) => i < arr.length - 1 ? w + ' ' : w);
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      const seg = new Intl.Segmenter(locale || language.lang(), { granularity: 'word' });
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
      const seg = new Intl.Segmenter(locale || language.lang(), { granularity: 'grapheme' });
      const out = [];
      for (const part of seg.segment(s)) out.push(part.segment);
      return out;
    } catch { /* fall through */ }
  }
  return Array.from(s);
}

/**
 * The name of a clip or a part where there is room for it: whole, or shorter (Chorus 1, Ch 1, C1), or none. Never cut, so there are no
 * dots. A name without a number is its first words, as many as there is room for, or how its first word begins
 * @param {string} name @param {(text: string) => boolean} fits whether there is room for so much
 */
function nameIn(name, fits) {
  const text = String(name || '').trim();
  if (!text || fits(text)) return text;
  const [, words, number] = /** @type {RegExpMatchArray} */ (text.match(/^(.*?)\s*(\d*)$/)), all = words.split(/\s+/), first = [...(all[0] || '')][0] || '';
  // (how a word begins: Ch, Br, V, and Out, Int. With no number one letter says too little: Gui, Bui)
  const begins = words.match(/^[^aeiouy\d\s]+(?=[aeiouy])/i)?.[0] || words.match(/^[aeiouy][a-z]{1,2}/i)?.[0] || first;
  const shorter = number ? [begins.slice(0, 3) + ' ' + number, first + number, first] : [...all.slice(0, -1).map((_, i) => all.slice(0, all.length - 1 - i).join(' ')), begins.length > 1 ? begins.slice(0, 3) : [...(all[0] || '')].slice(0, 3).join(''), begins.slice(0, 3), first];
  return shorter.find(q => q && fits(q)) || '';
}
/** as many whole things of a list as there is room for, one after another: chords, which mean something else when they are cut */
function wholeIn(list, fits, gap = '   ') {
  let said = '';
  for (const q of list) {
    const next = said ? said + gap + q : q;
    if (!fits(next)) break;
    said = next;
  }
  return said;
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

/**
 * Numbers as people read them, in the digits of the language: S88Units.db(-3) is "-3 dB". Each gives text for a label
 * or a message. What the song and the engine keep stays a plain number.
 */
/** @typedef {{places?: number, upTo?: number, sign?: boolean}} How places: always this many decimals. upTo: at most.
 * sign: a plus on what is over nothing */
/** @param {How} how @returns {Intl.NumberFormatOptions} */
const digits = how => ({
  minimumFractionDigits: how.upTo == null ? how.places || 0 : 0,
  maximumFractionDigits: how.upTo ?? how.places ?? 0,
  signDisplay: how.sign ? 'exceptZero' : 'negative',
  useGrouping: false
});
const units = {
  /** @param {number} n @param {How} [how] */
  number: (n, how = {}) => language.number(n, digits(how)),
  /** @param {number} n Hundredths. @param {How} [how] */
  percent: (n, how = {}) => language.percent(n, digits(how)),
  /** @param {number} n @param {How} [how] */
  db: (n, how = { sign: true }) => msg('unit-db', { value: units.number(n, how) }),
  /** @param {number} n Hz, written in kHz from a thousand. */
  hz: n => n < 1000 ? msg('unit-hz', { value: units.number(n) })
    : msg('unit-khz', { value: units.number(n / 1000, { places: n < 9950 ? 1 : 0 }) }),
  /** @param {number} n Milliseconds, written in seconds from a thousand. @param {How} [how] */
  ms: (n, how = {}) => n < 1000 ? msg('unit-ms', { value: units.number(n, how) })
    : units.seconds(n / 1000, { places: n < 9950 ? 1 : 0 }),
  /** @param {number} n @param {How} [how] */
  seconds: (n, how = { places: 1 }) => msg('unit-seconds', { value: units.number(n, how) }),
  /** @param {number} n */
  bpm: n => msg('unit-bpm', { value: units.number(n, { upTo: 2 }) }),
  /** @param {number} n Hundredths of a semitone. */
  cents: n => msg('unit-cents', { value: units.number(n, { sign: true }) }),
  /** @param {number} n @param {How} [how] */
  semitones: (n, how = { places: 1, sign: true }) => msg('unit-semitones', { value: units.number(n, how) }),
  /** @param {number} n @param {How} [how] */
  degrees: (n, how = {}) => msg('unit-degrees', { value: units.number(n, how) }),
  /** @param {number} n Metres, written in cm under one. */
  metres: n => n < 1 ? msg('unit-cm', { value: units.number(n * 100) })
    : msg('unit-m', { value: units.number(n, { upTo: 1 }) }),
  /** @param {number} n Bytes. */
  bytes: n => n < 1e6 ? msg('unit-kb', { value: units.number(Math.max(1, n / 1e3)) })
    : n < 1e9 ? msg('unit-mb', { value: units.number(n / 1048576, { places: n < 1e7 ? 1 : 0 }) })
      : msg('unit-gb', { value: units.number(n / 1073741824, { places: 1 }) }),
  /** where a sound sits between the speakers. @param {number} n -100 to 100 */
  pan: n => Math.abs(n) < 1 ? msg('unit-pan-centre')
    : n < 0 ? msg('unit-pan-left', { value: units.number(-n) }) : msg('unit-pan-right', { value: units.number(n) }),
  /** a year, or a year BC. @param {number} y */
  year: y => y < 0 ? msg('unit-year-bc', { year: units.number(-y) }) : units.number(y)
};

// What stays in capitals in a label, and units as they are written.
const CAPS = new Set(('LFO EQ MIDI CV SPL FM AM PM PD DAC ADSR AR VCF VCO VCA DCO DCW LPF HPF BPF PWM BBD FX DSP SDK WAV MP4 PNG '
  + 'GIF SVG DJ TV VHS CD LP XY AC DC RAM KB MB GB ARP SSM OK USB MPE VST AU CPU DNB UK US BC FM RMS '
  + 'SMPTE CLAP IPA ST CC ID OST RGB').split(' '));
const UNITS = { BPM: 'bpm', HZ: 'Hz', KHZ: 'kHz', DB: 'dB', MS: 'ms' };
/**
 * A label typed in capitals (a song's, a script's, the engine's tables) as a person writes it: "ENV AMOUNT" is
 * "Env amount". Abbreviations, notes, chords, Roman numerals and names with a digit stay as they are.
 */
function sentence(text) {
  const s = String(text ?? '');
  let first = true;
  return s.replace(/[\p{L}\p{M}\p{N}#'’]+/gu, (w, at) => {
    const start = first || /[.!?:·]\s*$/u.test(s.slice(0, at));
    first = false;
    if (UNITS[w]) return UNITS[w];
    if (/^\d+(ST|ND|RD|TH)$/.test(w)) return w.toLowerCase();
    if (w === 'A') return !start && /\p{L}$/u.test(s.slice(0, at).trim()) && /^\s\p{L}{3}/u.test(s.slice(at + 1)) ? 'a' : w;
    if (w.length < 2 || w !== w.toUpperCase() || CAPS.has(w) || /\d/.test(w) || /^([IVX]+|[A-G][#B]?)$/.test(w)) return w;
    const low = w.toLowerCase();
    return start ? low[0].toUpperCase() + low.slice(1) : low;
  });
}

const api = {
  sentence,
  units,
  NOTE_SYSTEMS,
  NOTE_SYSTEM_LABELS,
  NOTE_TABLES,
  METER_PRESETS,
  noteName,
  noteSystem,
  setNoteSystem,
  meterInfo,
  microtonalLabel,
  hasCJK,
  segmentWords,
  segmentGraphemes,
  wrapLines,
  nameIn,
  wholeIn,
};

root.S88MusicLabels = api;
root.S88Units = units;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
