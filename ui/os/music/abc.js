// STELLATE 88 — ABC 2.2 Music Notation Engine & SMuFL-Proportioned Vector Engraver (Phase 5)
// Exports window.S88Abc (pure music package: zero DOM/UI dependencies).
//  - patternToAbc(pat, opts)   : Stellate Pattern -> standard ABC 2.2 string (with chords, ties, key sig, lyrics w:)
//  - abcToPattern(abc, opts)   : ABC 2.2 string -> Stellate Pattern { notes, len, key, bpm, title, meter, unitLen }
//  - engrave(srcOrPat, opts)   : Produces standalone SVG + structured draw ops + clickable note hit-boxes + stepToX()
//  - renderAbc2Svg(abc, opts)  : Pluggable adapter delegating to window.abc2svg when loaded (e.g. ui/vendor/abc2svg-1.js)
(function () {
'use strict';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Standard circle-of-fifths key signatures (sharps positive, flats negative)
const KEY_SIGS = {
  'C': 0, 'Am': 0,
  'G': 1, 'Em': 1,
  'D': 2, 'Bm': 2,
  'A': 3, 'F#m': 3,
  'E': 4, 'C#m': 4,
  'B': 5, 'G#m': 5,
  'F#': 6, 'D#m': 6,
  'C#': 7, 'A#m': 7,
  'F': -1, 'Dm': -1,
  'Bb': -2, 'Gm': -2,
  'Eb': -3, 'Cm': -3,
  'Ab': -4, 'Fm': -4,
  'Db': -5, 'Bbm': -5,
  'Gb': -6, 'Ebm': -6,
  'Cb': -7, 'Abm': -7,
};
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
const KEY_BY_PC_MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const KEY_BY_PC_MIN = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];

// Diatonic spelling tables for sharp keys vs flat keys
/** @type {Array<[string, number]>} */
const SPELL_SHARP = [
  ['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0],
  ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0],
];
/** @type {Array<[string, number]>} */
const SPELL_FLAT = [
  ['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0],
  ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0],
];

function keySigMap(keyStr) {
  const k = String(keyStr || 'C').trim();
  const n = KEY_SIGS[k] ?? 0;
  /** @type {Record<string, number>} */
  const map = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (n > 0) for (let i = 0; i < n; i++) map[SHARP_ORDER[i]] = 1;
  else if (n < 0) for (let i = 0; i < -n; i++) map[FLAT_ORDER[i]] = -1;
  return { count: n, map };
}

function keyNameOf(keyPc, minor) {
  const pc = ((keyPc | 0) % 12 + 12) % 12;
  return minor ? KEY_BY_PC_MIN[pc] : KEY_BY_PC_MAJ[pc];
}

function midiToAbcPitch(midi, ksMap, barAcc, preferFlat) {
  const m = Math.max(0, Math.min(127, midi | 0));
  const pc = m % 12;
  const oct = Math.floor(m / 12) - 1; // MIDI 60 = C4
  const [letter, acc] = (preferFlat ? SPELL_FLAT : SPELL_SHARP)[pc];
  const stateKey = letter + oct;
  const active = barAcc[stateKey] !== undefined ? barAcc[stateKey] : ksMap[letter];
  let prefix = '';
  if (acc !== active) {
    prefix = acc === 1 ? '^' : acc === -1 ? '_' : '=';
    barAcc[stateKey] = acc;
  }
  let body = oct >= 5 ? letter.toLowerCase() : letter;
  if (oct > 5) body += "'".repeat(oct - 5);
  else if (oct < 4) body += ','.repeat(4 - oct);
  return prefix + body;
}

function abcLenStr(steps) {
  const s = Math.max(1, Math.round(steps));
  return s === 1 ? '' : String(s);
}

/**
 * Convert a Stellate Pattern into standard ABC 2.2 notation.
 * @param {{ name?: string, len?: number, notes?: Array<{s:number, n:number, l?:number, v?:number, w?:string}> }} pat
 * @param {{ bpm?: number, key?: number|string, minor?: boolean, meter?: string, clef?: string, barSteps?: number }} [opts]
 */
// Standard 5-line drum kit mapping (bottom line = E4, top line = F5; hs = half-spaces from top line F5)
const DRUM_MAP = [
  { abc: 'F',  print: 'F', head: '',  hs: 7,  name: 'KICK' },  // bottom space (F4, standard oval)
  { abc: 'c',  print: 'c', head: '',  hs: 3,  name: 'SNARE' }, // 3rd space (C5, standard oval)
  { abc: 'e',  print: 'e', head: 'x', hs: 1,  name: 'CLAP' },  // 4th space (E5, x-head)
  { abc: 'g',  print: 'g', head: 'x', hs: -1, name: 'CH' },    // above top line (G5, x-head)
  { abc: '^g', print: 'g', head: 'x', hs: -1, name: 'OH', open: true }, // open hat (G5, x + o)
  { abc: 'A',  print: 'A', head: '',  hs: 5,  name: 'TOM' },   // 2nd space (A4, standard oval)
  { abc: '^c', print: 'c', head: 'x', hs: 3,  name: 'RIM' },   // 3rd space (C5, x-head)
  { abc: 'a',  print: 'a', head: 'x', hs: -2, name: 'BELL' },  // ledger above top (A5, x-head)
];
const DRUM_ABC_MAP_LINES = [
  // In abc2svg, omit heads= for standard filled oval noteheads (heads=normal hides the glyph!)
  ...DRUM_MAP.map(d => d.head ? `%%map drum ${d.abc} print=${d.print} heads=${d.head}` : `%%map drum ${d.abc} print=${d.print}`),
  '%%voicemap drum',
];

function drumInfoOf(pad) {
  return DRUM_MAP[((pad | 0) % 8 + 8) % 8];
}

function velToDynamic(vel) {
  const v = Math.max(1, Math.min(127, Math.round(Number(vel) || 100)));
  if (v < 36) return 'pp';
  if (v < 56) return 'p';
  if (v < 76) return 'mp';
  if (v < 96) return 'mf';
  if (v < 114) return 'f';
  return 'ff';
}
const DYN_RANK = { pp: 0, p: 1, mp: 2, mf: 3, f: 4, ff: 5 };

const barSvgCache = new Map();
let abcSharedCssInstalled = false;

function ensureAbc2SvgSharedCss(svgStr) {
  if (abcSharedCssInstalled || typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('s88-abc2svg-shared-css')) { abcSharedCssInstalled = true; return; }
  const m = /<style[^>]*>([\s\S]*?)<\/style>/i.exec(svgStr || '');
  if (!m) return;
  const st = document.createElement('style');
  st.id = 's88-abc2svg-shared-css';
  st.textContent = m[1];
  document.head.appendChild(st);
  abcSharedCssInstalled = true;
}

function buildBarAbc(barNotes, opts) {
  const barStart = opts.barStart | 0;
  const barSteps = Math.max(4, opts.barSteps || 16);
  const barEnd = barStart + barSteps;
  const ks = opts.ks;
  const preferFlat = !!opts.preferFlat;
  const isDrums = !!opts.isDrums;
  const showDyn = opts.showDyn !== false;
  const barAcc = Object.create(null);
  const byStep = new Map();
  for (let i = 0; i < barNotes.length; i++) {
    const nt = barNotes[i];
    if (nt.s < barStart || nt.s >= barEnd) continue;
    if (!byStep.has(nt.s)) byStep.set(nt.s, []);
    byStep.get(nt.s).push(nt);
  }
  const onsets = [];
  for (let s = barStart; s < barEnd; s++) if (byStep.has(s)) onsets.push(s);
  const pieces = [];
  const noteSpans = [];
  let charPos = 0;
  let cur = barStart;
  let lastDyn = opts.lastDyn || '';
  let lastDynVel = opts.lastDynVel ?? 92;
  let lastDynStep = opts.lastDynStep ?? -99;
  const lyricWords = [];
  let hasLyrics = false;

  const pushTok = tok => { pieces.push(tok); charPos += tok.length; };

  for (let oi = 0; oi < onsets.length; oi++) {
    const s = onsets[oi];
    if (s > cur) {
      pushTok('z' + abcLenStr(s - cur));
      cur = s;
    }
    const nextStop = oi + 1 < onsets.length ? onsets[oi + 1] : barEnd;
    const chord = byStep.get(s);
    const rawDur = Math.max(1, chord[0].l);
    const dur = Math.min(rawDur, nextStop - s);
    const tied = rawDur > (barEnd - s) && nextStop === barEnd;
    const maxVel = Math.max(...chord.map(c => Number(c.v) || 100));
    let deco = '';
    if (showDyn) {
      const dyn = velToDynamic(maxVel);
      if (!lastDyn) {
        deco += '!' + dyn + '!'; lastDyn = dyn; lastDynVel = maxVel; lastDynStep = s;
      } else if (dyn !== lastDyn && s - lastDynStep >= 8) {
        const nxt = oi + 1 < onsets.length ? byStep.get(onsets[oi + 1]) : null;
        const nxtVel = nxt ? Math.max(...nxt.map(c => Number(c.v) || 100)) : lastDynVel;
        if (maxVel >= lastDynVel + 22 && nxtVel < maxVel - 12) deco += '!>!';
        else { deco += '!' + dyn + '!'; lastDyn = dyn; lastDynVel = maxVel; lastDynStep = s; }
      } else if (maxVel >= lastDynVel + 24 || (maxVel >= 118 && lastDynVel < 104)) {
        deco += '!>!';
      }
    }
    let bodyTok = '';
    if (isDrums) {
      if (chord.some(c => drumInfoOf(c.n).open)) deco += '!open!';
      const uniq = [];
      const seen = new Set();
      for (const c of chord) {
        const d = drumInfoOf(c.n);
        if (!seen.has(d.abc)) { seen.add(d.abc); uniq.push(d.abc); }
      }
      bodyTok = deco + (uniq.length === 1 ? uniq[0] : '[' + uniq.join('') + ']') + abcLenStr(dur);
    } else if (chord.length === 1) {
      bodyTok = deco + midiToAbcPitch(chord[0].n, ks.map, barAcc, preferFlat) + abcLenStr(dur) + (tied ? '-' : '');
    } else {
      bodyTok = deco + '[' + chord.map(c => midiToAbcPitch(c.n, ks.map, barAcc, preferFlat)).join('') + ']' + abcLenStr(dur) + (tied ? '-' : '');
    }
    const c0 = charPos;
    pushTok(bodyTok);
    noteSpans.push({ c0, c1: charPos, s0: s - barStart, s1: s - barStart + rawDur });
    const w = !isDrums ? (chord.find(c => c.w && c.w.trim())?.w?.trim() || '') : '';
    if (w) { hasLyrics = true; lyricWords.push(w); } else lyricWords.push('*');
    cur = s + dur;
    if (cur % 4 === 0 && cur < barEnd) pushTok(' ');
  }
  if (cur < barEnd) pushTok('z' + abcLenStr(barEnd - cur));
  return {
    abc: pieces.join(''),
    noteSpans,
    lyricWords,
    hasLyrics,
    lastDyn,
    lastDynVel,
    lastDynStep,
  };
}

function patternToAbc(pat, opts = {}) {
  const len = Math.max(4, (pat && pat.len) || 16);
  const barSteps = Math.max(4, opts.barSteps || 16);
  const bpm = Math.round(opts.bpm || 120);
  const isDrums = !!opts.isDrums || opts.clef === 'perc';
  const showDyn = opts.dynamics !== false;
  const keyStr = isDrums ? 'C' : (typeof opts.key === 'string' ? opts.key : keyNameOf(opts.key || 0, !!opts.minor));
  const ks = keySigMap(keyStr);
  const preferFlat = ks.count < 0;
  const notes = (pat && Array.isArray(pat.notes) ? pat.notes : [])
    .map((nt, idx) => ({ idx, s: Math.max(0, nt.s | 0), n: Math.max(0, Math.min(127, nt.n | 0)), l: Math.max(1, nt.l | 0), v: nt.v ?? 100, w: nt.w || '' }))
    .filter(nt => nt.s < len)
    .sort((a, b) => a.s - b.s || a.n - b.n);

  let clef = isDrums ? 'perc' : (opts.clef || '');
  if (!clef) {
    if (notes.length) {
      const sortedP = notes.map(x => x.n).sort((a, b) => a - b);
      clef = sortedP[Math.floor(sortedP.length / 2)] < 57 ? 'bass' : 'treble';
    } else clef = 'treble';
  }

  const bars = [];
  const lyricWords = [];
  let hasLyrics = false;
  let lastDyn = '';
  let lastDynVel = 92;
  let lastDynStep = -99;

  for (let barStart = 0; barStart < len; barStart += barSteps) {
    const b = buildBarAbc(notes, { barStart, barSteps, ks, preferFlat, isDrums, showDyn, lastDyn, lastDynVel, lastDynStep });
    bars.push(b.abc.replace(/\s+/g, ' ').trim());
    if (b.hasLyrics) hasLyrics = true;
    for (const w of b.lyricWords) lyricWords.push(w);
    lastDyn = b.lastDyn;
    lastDynVel = b.lastDynVel;
    lastDynStep = b.lastDynStep;
  }

  const meter = opts.meter || (barSteps === 12 ? '3/4' : barSteps === 24 ? '6/8' : '4/4');
  const title = (pat && pat.name) ? String(pat.name) : (isDrums ? 'Drums' : 'Pattern');
  const lines = [
    'X:1',
    'T:' + title,
    'M:' + meter,
    'L:1/16',
    'Q:1/4=' + bpm,
    'K:' + keyStr + (clef && clef !== 'treble' ? ' clef=' + clef : ''),
    ...(isDrums ? DRUM_ABC_MAP_LINES : []),
    bars.join(' | ') + ' |]',
  ];
  if (hasLyrics) lines.push('w: ' + lyricWords.join(' '));
  return lines.join('\n');
}

/**
 * Parse standard ABC 2.2 text back into a Stellate Pattern object.
 * @param {string} abcText
 * @param {{ stepUnit?: number }} [opts]
 */
function abcToPattern(abcText, opts = {}) {
  const lines = String(abcText || '').split(/\r?\n/);
  let title = 'ABC';
  let meter = '4/4';
  let unitNum = 1, unitDen = 16;
  let bpm = 120;
  let keyStr = 'C';
  let clef = 'treble';
  const bodyLines = [];
  const lyricTokens = [];

  for (const raw of lines) {
    const line = raw.replace(/%.*$/, '').trim();
    if (!line) continue;
    if (/^[A-Za-z]:/.test(line)) {
      const tag = line[0];
      const val = line.slice(2).trim();
      if (tag === 'T') title = val || title;
      else if (tag === 'M') meter = val || meter;
      else if (tag === 'L') {
        const m = val.match(/^(\d+)\s*\/\s*(\d+)$/);
        if (m) { unitNum = parseInt(m[1], 10); unitDen = parseInt(m[2], 10); }
      } else if (tag === 'Q') {
        const m = val.match(/(\d+)\s*$/);
        if (m) bpm = Math.max(30, Math.min(300, parseInt(m[1], 10)));
      } else if (tag === 'K') {
        const cm = val.match(/\bclef=(\w+)/i);
        if (cm) clef = cm[1].toLowerCase();
        const km = val.replace(/\bclef=\w+/i, '').trim().split(/\s+/)[0];
        if (km) keyStr = km;
      } else if (tag === 'w') {
        for (const tok of val.split(/\s+/)) if (tok) lyricTokens.push(tok);
      }
      continue;
    }
    bodyLines.push(line);
  }

  const ks = keySigMap(keyStr);
  const stepUnit = opts.stepUnit || 16; // 16th note = 1 step
  const unitSteps = (unitNum / unitDen) * stepUnit;
  const body = bodyLines.join(' ');

  /** @type {Array<{s:number, n:number, l:number, v:number, w?:string}>} */
  const notes = [];
  /** @type {Record<string, number>} */
  let barAcc = Object.create(null);
  let step = 0;
  let i = 0;
  let lyricIdx = 0;
  /** @type {Map<number, number>} */
  const pendingTies = new Map(); // midi -> note index in notes[]

  function readDur() {
    let num = 1, den = 1;
    const mNum = body.slice(i).match(/^(\d+)/);
    if (mNum) { num = parseInt(mNum[1], 10); i += mNum[1].length; }
    while (i < body.length && body[i] === '/') {
      i++;
      const mDen = body.slice(i).match(/^(\d+)/);
      if (mDen) { den *= parseInt(mDen[1], 10); i += mDen[1].length; }
      else den *= 2;
    }
    return Math.max(1, Math.round((num / den) * unitSteps));
  }

  function readPitch() {
    let explicitAcc = null;
    if (body[i] === '^') { explicitAcc = 1; i++; if (body[i] === '^') { explicitAcc = 2; i++; } }
    else if (body[i] === '_') { explicitAcc = -1; i++; if (body[i] === '_') { explicitAcc = -2; i++; } }
    else if (body[i] === '=') { explicitAcc = 0; i++; }
    const ch = body[i];
    if (!ch || !/[A-Ga-g]/.test(ch)) return null;
    i++;
    const upper = ch.toUpperCase();
    let oct = ch === upper ? 4 : 5;
    while (i < body.length && (body[i] === "'" || body[i] === ',')) {
      if (body[i] === "'") oct++; else oct--;
      i++;
    }
    const stateKey = upper + oct;
    let acc;
    if (explicitAcc !== null) { acc = explicitAcc; barAcc[stateKey] = acc; }
    else if (barAcc[stateKey] !== undefined) acc = barAcc[stateKey];
    else acc = ks.map[upper] || 0;
    return Math.max(0, Math.min(127, (oct + 1) * 12 + LETTER_SEMI[upper] + acc));
  }

  const DYN_VEL = { pp: 28, p: 46, mp: 66, mf: 88, f: 106, ff: 120 };
  let curVel = 96;
  let nextAccent = false;

  while (i < body.length) {
    const ch = body[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '!') {
      const endBang = body.indexOf('!', i + 1);
      if (endBang > i) {
        const dec = body.slice(i + 1, endBang).toLowerCase();
        if (DYN_VEL[dec] !== undefined) curVel = DYN_VEL[dec];
        else if (dec === '>' || dec === 'accent') nextAccent = true;
        i = endBang + 1;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '|' || ch === ':' || ch === ']') {
      if (ch === '|') barAcc = Object.create(null);
      i++;
      continue;
    }
    if (ch === 'z' || ch === 'Z' || ch === 'x') {
      i++;
      step += readDur();
      continue;
    }
    if (ch === '[') {
      i++;
      const pitches = [];
      while (i < body.length && body[i] !== ']') {
        if (/\s/.test(body[i])) { i++; continue; }
        const p = readPitch();
        if (p !== null) {
          // Optional inner duration skipped
          while (i < body.length && /[\d/]/.test(body[i])) i++;
          pitches.push(p);
        } else i++;
      }
      if (body[i] === ']') i++;
      const dur = readDur();
      let tied = false;
      if (body[i] === '-') { tied = true; i++; }
      const w = lyricTokens[lyricIdx++] || '';
      const cleanW = (w === '*' || w === '_' || w === '-') ? '' : w;
      const hitVel = nextAccent ? Math.min(127, curVel + 18) : curVel;
      nextAccent = false;
      for (let pi = 0; pi < pitches.length; pi++) {
        const midi = pitches[pi];
        if (pendingTies.has(midi)) {
          const prevIdx = pendingTies.get(midi);
          notes[prevIdx].l += dur;
          if (!tied) pendingTies.delete(midi);
        } else {
          const nt = { s: step, n: midi, l: dur, v: hitVel };
          if (pi === 0 && cleanW) nt.w = cleanW;
          notes.push(nt);
          if (tied) pendingTies.set(midi, notes.length - 1);
        }
      }
      step += dur;
      continue;
    }
    if (/[\^_=A-Ga-g]/.test(ch)) {
      const p = readPitch();
      const hitVel = nextAccent ? Math.min(127, curVel + 18) : curVel;
      nextAccent = false;
      if (p !== null) {
        const dur = readDur();
        let tied = false;
        if (body[i] === '-') { tied = true; i++; }
        const w = lyricTokens[lyricIdx++] || '';
        const cleanW = (w === '*' || w === '_' || w === '-') ? '' : w;
        if (pendingTies.has(p)) {
          const prevIdx = pendingTies.get(p);
          notes[prevIdx].l += dur;
          if (!tied) pendingTies.delete(p);
        } else {
          const nt = { s: step, n: p, l: dur, v: hitVel };
          if (cleanW) nt.w = cleanW;
          notes.push(nt);
          if (tied) pendingTies.set(p, notes.length - 1);
        }
        step += dur;
        continue;
      }
    }
    i++;
  }

  const keyRootMatch = keyStr.match(/^([A-G][#b]?)(m?)/);
  let keyPc = 0, minor = false;
  if (keyRootMatch) {
    const r = keyRootMatch[1];
    keyPc = (LETTER_SEMI[r[0]] + (r[1] === '#' ? 1 : r[1] === 'b' ? -1 : 0) + 12) % 12;
    minor = keyRootMatch[2] === 'm';
  }
  const len = Math.max(16, Math.ceil(step / 16) * 16);
  return { name: title, len, notes, key: keyPc, keyName: keyStr, minor, bpm, meter, clef, unitLen: unitNum + '/' + unitDen };
}

// =========================================================================
// SMuFL-Proportioned Vector Music Engraver (SVG + Canvas Ops + Hit-Boxes)
// =========================================================================

// Diatonic step relative to C4 (C4 = 0, D4 = 1, ..., B4 = 6, C5 = 7)
function midiToDiatonic(midi, preferFlat) {
  const m = Math.max(0, Math.min(127, midi | 0));
  const oct = Math.floor(m / 12) - 1;
  const [letter, acc] = (preferFlat ? SPELL_FLAT : SPELL_SHARP)[m % 12];
  const d = (oct - 4) * 7 + LETTERS.indexOf(letter);
  return { d, letter, acc, oct };
}

// Treble clef bottom line = E4 (d=2), middle line = B4 (d=6), top line = F5 (d=10)
// Bass clef bottom line = G2 (d=-10), middle line = D3 (d=-6), top line = A3 (d=-2)
function staffStepY(d, clef, topY, sp) {
  const topD = clef === 'bass' ? -2 : 10;
  return topY + (topD - d) * (sp * 0.5);
}

// Clean SMuFL-proportioned Treble G-clef SVG path (normalized to sp = 8, centered on G4 line)
function trebleClefPath(cx, topY, sp) {
  const s = sp / 8;
  const gY = topY + 3 * sp;
  const p = (dx, dy) => `${(cx + dx * s).toFixed(1)},${(gY + dy * s).toFixed(1)}`;
  return [
    `M ${p(-1.5, 11.5)}`,
    `C ${p(-5.5, 11.5)} ${p(-6.5, 7.5)} ${p(-3.5, 6.2)}`,
    `C ${p(-1.0, 5.2)} ${p(1.2, 7.2)} ${p(0.6, 9.2)}`,
    `C ${p(0.2, 10.6)} ${p(-1.4, 11.2)} ${p(-2.5, 10.2)}`,
    `M ${p(0.8, 10.8)}`,
    `L ${p(-1.8, -22.5)}`,
    `C ${p(-2.2, -26.5)} ${p(3.2, -28.0)} ${p(4.6, -22.8)}`,
    `C ${p(5.8, -18.2)} ${p(-1.0, -11.5)} ${p(-6.2, -5.2)}`,
    `C ${p(-10.2, -0.4)} ${p(-8.8, 6.8)} ${p(-1.8, 7.2)}`,
    `C ${p(4.8, 7.6)} ${p(7.2, 2.2)} ${p(4.6, -2.6)}`,
    `C ${p(2.4, -6.4)} ${p(-3.4, -5.8)} ${p(-4.2, -1.6)}`,
    `C ${p(-4.8, 1.4)} ${p(-2.4, 3.8)} ${p(0.4, 3.2)}`,
  ].join(' ');
}

// Clean SMuFL-proportioned Bass F-clef SVG path (anchored on F3 = 2nd line from top)
function bassClefPath(cx, topY, sp) {
  const s = sp / 8;
  const fY = topY + sp;
  const p = (dx, dy) => `${(cx + dx * s).toFixed(1)},${(fY + dy * s).toFixed(1)}`;
  return [
    `M ${p(-5.2, -0.2)}`,
    `C ${p(-5.4, -5.5)} ${p(1.2, -8.2)} ${p(5.6, -5.0)}`,
    `C ${p(9.6, -2.0)} ${p(9.2, 6.4)} ${p(3.2, 12.2)}`,
    `C ${p(-1.2, 16.4)} ${p(-5.2, 18.8)} ${p(-7.6, 19.6)}`,
  ].join(' ');
}

function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Engrave an ABC 2.2 string or Stellate Pattern into clean standalone SVG + structured draw ops + hit boxes.
 * @param {string | { name?: string, len?: number, notes?: any[] }} input
 * @param {{ width?: number, height?: number, bpm?: number, key?: number|string, minor?: boolean, clef?: string, meter?: string, space?: number, stepUnit?: number, barSteps?: number, fg?: string, muted?: string, accent?: string, bg?: string, selected?: Set<number>|number[], playStep?: number }} [opts]
 */
function engrave(input, opts = {}) {
  const isStr = typeof input === 'string';
  const abc = isStr ? input : patternToAbc(input, opts);
  const pat = isStr ? abcToPattern(input, opts) : {
    name: input.name || 'Pattern',
    len: Math.max(4, input.len || 16),
    notes: Array.isArray(input.notes) ? input.notes : [],
    keyName: typeof opts.key === 'string' ? opts.key : keyNameOf(opts.key || 0, !!opts.minor),
    clef: opts.clef || '',
    meter: opts.meter || '4/4',
  };

  const W = Math.max(320, Math.round(opts.width || 900));
  const sp = Math.max(7, Math.min(11, opts.space || 9)); // staff space (px)
  const barSteps = Math.max(4, opts.barSteps || 16);
  const totalSteps = Math.max(barSteps, pat.len || 16);
  const numBars = Math.ceil(totalSteps / barSteps);
  const fg = opts.fg || '#1b1d22';
  const muted = opts.muted || '#6b7280';
  const accent = opts.accent || '#d97706';

  const notes = pat.notes
    .map((nt, idx) => ({ idx, s: nt.s | 0, n: nt.n | 0, l: Math.max(1, nt.l | 0), v: nt.v ?? 96, w: nt.w || '' }))
    .filter(nt => nt.s >= 0 && nt.s < totalSteps)
    .sort((a, b) => a.s - b.s || a.n - b.n);

  let clef = pat.clef || opts.clef || '';
  if (!clef) {
    if (notes.length) {
      const sorted = notes.map(x => x.n).sort((a, b) => a - b);
      clef = sorted[Math.floor(sorted.length / 2)] < 57 ? 'bass' : 'treble';
    } else clef = 'treble';
  }

  const keyStr = pat.keyName || (typeof opts.key === 'string' ? opts.key : keyNameOf(opts.key || 0, !!opts.minor));
  const ks = keySigMap(keyStr);
  const preferFlat = ks.count < 0;
  const sigCount = Math.abs(ks.count);

  const barsPerSys = numBars <= 4 ? numBars : Math.min(4, Math.max(2, Math.floor((W - 120) / 190)));
  const numSys = Math.ceil(numBars / barsPerSys);
  const sysH = Math.round(sp * 11.5);
  const topPad = Math.round(sp * 4.2);
  const H = Math.max(opts.height || 0, topPad + numSys * sysH + sp * 2);

  const svg = [];
  const ops = []; // structured vector primitives for zero-lag canvas rendering
  const hits = [];
  const systems = [];

  const pushLine = (x1, y1, x2, y2, stroke, width = 1) => {
    svg.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`);
    ops.push({ t: 'line', x1, y1, x2, y2, stroke, width });
  };
  const pushPath = (d, stroke, fill = 'none', width = 1.6) => {
    svg.push(`<path d="${d}" stroke="${stroke}" fill="${fill}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`);
    ops.push({ t: 'path', d, stroke, fill, width });
  };
  const pushEllipse = (cx, cy, rx, ry, rotDeg, stroke, fill, width = 1.4) => {
    svg.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${rotDeg} ${cx.toFixed(1)} ${cy.toFixed(1)})" stroke="${stroke}" fill="${fill}" stroke-width="${width}"/>`);
    ops.push({ t: 'ellipse', cx, cy, rx, ry, rotDeg, stroke, fill, width });
  };
  const pushText = (x, y, text, color, size = 12, anchor = 'middle', weight = '600') => {
    svg.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${color}" font-family="serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escapeXml(text)}</text>`);
    ops.push({ t: 'text', x, y, text, color, size, anchor, weight });
  };

  const selSet = opts.selected instanceof Set ? opts.selected : new Set(Array.isArray(opts.selected) ? opts.selected : []);
  const playStep = typeof opts.playStep === 'number' ? opts.playStep : -1;

  // Layout each system
  for (let sys = 0; sys < numSys; sys++) {
    const b0 = sys * barsPerSys;
    const b1 = Math.min(numBars, b0 + barsPerSys);
    const s0 = b0 * barSteps;
    const s1 = Math.min(totalSteps, b1 * barSteps);
    const xL = 18;
    const xR = W - 18;
    const topY = topPad + sys * sysH;
    const botY = topY + 4 * sp;

    // 5 staff lines
    for (let li = 0; li < 5; li++) {
      const y = topY + li * sp;
      pushLine(xL, y, xR, y, muted, 1);
    }
    // Left opening barline
    pushLine(xL, topY, xL, botY, fg, 1.5);

    // Clef
    const clefX = xL + 16;
    if (clef === 'bass') {
      pushPath(bassClefPath(clefX, topY, sp), fg, 'none', 2.0);
      pushEllipse(clefX - 5.2 * (sp / 8), topY + sp, 2.2, 2.2, 0, fg, fg, 0.5);
      pushEllipse(clefX + 10.5 * (sp / 8), topY + sp * 0.5, 1.6, 1.6, 0, fg, fg, 0.5);
      pushEllipse(clefX + 10.5 * (sp / 8), topY + sp * 1.5, 1.6, 1.6, 0, fg, fg, 0.5);
    } else {
      pushPath(trebleClefPath(clefX, topY, sp), fg, 'none', 1.8);
    }

    // Key signature accidentals
    let cursorX = clefX + 20;
    const sharpD = clef === 'bass' ? [-4, -7, -3, -6, -9, -5, -8] : [10, 7, 11, 8, 5, 9, 6];
    const flatD = clef === 'bass' ? [-8, -5, -9, -6, -10, -7, -11] : [6, 9, 5, 8, 4, 7, 3];
    for (let k = 0; k < sigCount; k++) {
      const d = ks.count > 0 ? sharpD[k] : flatD[k];
      const y = staffStepY(d, clef, topY, sp);
      pushText(cursorX, y + sp * 0.42, ks.count > 0 ? '♯' : '♭', fg, Math.round(sp * 1.55), 'middle', '500');
      cursorX += sp * 0.95;
    }

    // Time signature on first system
    if (sys === 0) {
      cursorX += 6;
      const [mNum, mDen] = String(pat.meter || '4/4').split('/');
      pushText(cursorX + 4, topY + sp * 1.65, mNum || '4', fg, Math.round(sp * 2.1), 'middle', '700');
      pushText(cursorX + 4, topY + sp * 3.65, mDen || '4', fg, Math.round(sp * 2.1), 'middle', '700');
      cursorX += 20;
    } else cursorX += 8;

    const musicX0 = cursorX + 6;
    const musicW = Math.max(60, xR - musicX0 - 12);
    const sysSteps = Math.max(1, s1 - s0);
    const stepX = st => musicX0 + ((st - s0 + 0.5) / sysSteps) * musicW;
    systems.push({ sys, s0, s1, topY, botY, musicX0, musicW, stepX });

    // Barlines
    for (let b = b0 + 1; b <= b1; b++) {
      const bx = musicX0 + (((b - b0) * barSteps) / sysSteps) * musicW;
      if (b === numBars) {
        pushLine(bx - 4, topY, bx - 4, botY, fg, 1.2);
        pushLine(bx, topY, bx, botY, fg, 2.8);
      } else {
        pushLine(bx, topY, bx, botY, muted, 1.2);
      }
    }

    // Group notes in this system by onset step
    const sysNotes = notes.filter(nt => nt.s >= s0 && nt.s < s1);
    /** @type {Map<number, typeof sysNotes>} */
    const byStep = new Map();
    for (const nt of sysNotes) {
      if (!byStep.has(nt.s)) byStep.set(nt.s, []);
      byStep.get(nt.s).push(nt);
    }

    // Track per-bar accidentals & collect beamable 8th/16th chords
    const onsets = Array.from(byStep.keys()).sort((a, b) => a - b);
    /** @type {Array<{s:number, x:number, dir:number, stemX:number, stemTipY:number, dur:number, bar:number, beat:number, col:string}>} */
    const stemMeta = [];
    let lastBar = -1;
    /** @type {Record<string, number>} */
    let barAcc = Object.create(null);

    for (const s of onsets) {
      const bar = Math.floor(s / barSteps);
      if (bar !== lastBar) { barAcc = Object.create(null); lastBar = bar; }
      const chord = byStep.get(s);
      const x = stepX(s);
      const dur = Math.max(1, chord[0].l);
      const isWhole = dur >= 14;
      const isHalf = !isWhole && dur >= 7;
      const isDotted = dur === 3 || dur === 6 || dur === 12;
      const isBeamable = dur <= 2; // 8th (2) or 16th (1)

      const mapped = chord.map(nt => {
        const dia = midiToDiatonic(nt.n, preferFlat);
        const y = staffStepY(dia.d, clef, topY, sp);
        return { nt, dia, y };
      });

      const midD = clef === 'bass' ? -6 : 6;
      const avgD = mapped.reduce((a, b) => a + b.dia.d, 0) / mapped.length;
      const dir = avgD >= midD ? 1 : -1; // 1 = stem down, -1 = stem up

      let minY = Infinity, maxY = -Infinity;
      const rx = sp * 0.56, ry = sp * 0.41;

      for (const m of mapped) {
        minY = Math.min(minY, m.y);
        maxY = Math.max(maxY, m.y);
        const isSel = selSet.has(m.nt.idx);
        const isPlay = playStep >= m.nt.s && playStep < m.nt.s + m.nt.l;
        const col = isPlay || isSel ? accent : fg;

        // Ledger lines above or below staff
        const topD = clef === 'bass' ? -2 : 10;
        const botD = topD - 8;
        if (m.dia.d > topD) {
          for (let ld = topD + 2; ld <= m.dia.d; ld += 2) {
            const ly = staffStepY(ld, clef, topY, sp);
            pushLine(x - rx - 3, ly, x + rx + 3, ly, muted, 1);
          }
        } else if (m.dia.d < botD) {
          for (let ld = botD - 2; ld >= m.dia.d; ld -= 2) {
            const ly = staffStepY(ld, clef, topY, sp);
            pushLine(x - rx - 3, ly, x + rx + 3, ly, muted, 1);
          }
        }

        // Accidental if differing from key signature / active bar accidental
        const sk = m.dia.letter + m.dia.oct;
        const active = barAcc[sk] !== undefined ? barAcc[sk] : ks.map[m.dia.letter];
        if (m.dia.acc !== active) {
          const sym = m.dia.acc === 1 ? '♯' : m.dia.acc === -1 ? '♭' : '♮';
          pushText(x - rx - 6.5, m.y + sp * 0.36, sym, col, Math.round(sp * 1.45), 'middle', '500');
          barAcc[sk] = m.dia.acc;
        }

        // Tilted elliptical SMuFL-proportioned notehead
        pushEllipse(x, m.y, rx, ry, -20, col, (isWhole || isHalf) ? 'none' : col, isWhole ? 1.8 : 1.5);
        if (isDotted) pushEllipse(x + rx + 4, m.y - (m.dia.d % 2 === 0 ? sp * 0.25 : 0), 1.6, 1.6, 0, col, col, 0.5);

        hits.push({
          idx: m.nt.idx, step: m.nt.s, pitch: m.nt.n, len: m.nt.l,
          x: x - rx - 4, y: m.y - sp * 0.6, w: rx * 2 + 8, h: sp * 1.2,
          cx: x, cy: m.y, topY, sp, clef,
        });
      }

      // Lyric syllable beneath staff
      const lyric = chord.find(c => c.w && c.w.trim())?.w?.trim();
      if (lyric) pushText(x, botY + sp * 2.2, lyric, fg, Math.max(12, Math.round(sp * 1.35)), 'middle', '500');

      // Stem
      if (!isWhole) {
        const stemX = dir < 0 ? x + rx - 0.8 : x - rx + 0.8;
        const stemStart = dir < 0 ? maxY : minY;
        const stemTip = dir < 0 ? minY - sp * 3.1 : maxY + sp * 3.1;
        const col = mapped.some(m => selSet.has(m.nt.idx) || (playStep >= m.nt.s && playStep < m.nt.s + m.nt.l)) ? accent : fg;
        pushLine(stemX, stemStart, stemX, stemTip, col, 1.3);
        if (isBeamable) {
          stemMeta.push({ s, x, dir, stemX, stemTipY: stemTip, dur, bar, beat: Math.floor((s % barSteps) / 4), col });
        }
      }
    }

    // Beaming pass for consecutive 8th/16th notes within the same beat
    let bi = 0;
    while (bi < stemMeta.length) {
      let bj = bi;
      while (bj + 1 < stemMeta.length
        && stemMeta[bj + 1].bar === stemMeta[bi].bar
        && stemMeta[bj + 1].beat === stemMeta[bi].beat
        && stemMeta[bj + 1].dir === stemMeta[bi].dir
        && stemMeta[bj + 1].s - stemMeta[bj].s <= 2) {
        bj++;
      }
      if (bj > bi) {
        const a = stemMeta[bi], b = stemMeta[bj];
        const yA = a.stemTipY, yB = b.stemTipY;
        // Primary 8th beam
        pushLine(a.stemX, yA, b.stemX, yB, a.col, 3.2);
        // Connect intermediate stems cleanly to beam line
        for (let k = bi + 1; k < bj; k++) {
          const m = stemMeta[k];
          const frac = (m.stemX - a.stemX) / Math.max(1, b.stemX - a.stemX);
          const by = yA + (yB - yA) * frac;
          pushLine(m.stemX, m.stemTipY, m.stemX, by, m.col, 1.3);
        }
        // Secondary 16th beam for adjacent 16th notes
        for (let k = bi; k < bj; k++) {
          if (stemMeta[k].dur === 1 && stemMeta[k + 1].dur === 1) {
            const p0 = stemMeta[k], p1 = stemMeta[k + 1];
            const f0 = (p0.stemX - a.stemX) / Math.max(1, b.stemX - a.stemX);
            const f1 = (p1.stemX - a.stemX) / Math.max(1, b.stemX - a.stemX);
            const off = a.dir < 0 ? 4.5 : -4.5;
            pushLine(p0.stemX, yA + (yB - yA) * f0 + off, p1.stemX, yA + (yB - yA) * f1 + off, p0.col, 2.6);
          }
        }
      } else {
        // Single unbeamed 8th / 16th flag
        const m = stemMeta[bi];
        const fy = m.dir < 0 ? 1 : -1;
        pushPath(`M ${m.stemX.toFixed(1)},${m.stemTipY.toFixed(1)} Q ${(m.stemX + 8).toFixed(1)},${(m.stemTipY + 6 * fy).toFixed(1)} ${(m.stemX + 5).toFixed(1)},${(m.stemTipY + 13 * fy).toFixed(1)}`, m.col, 'none', 1.7);
        if (m.dur === 1) {
          pushPath(`M ${m.stemX.toFixed(1)},${(m.stemTipY + 5 * fy).toFixed(1)} Q ${(m.stemX + 8).toFixed(1)},${(m.stemTipY + 11 * fy).toFixed(1)} ${(m.stemX + 5).toFixed(1)},${(m.stemTipY + 18 * fy).toFixed(1)}`, m.col, 'none', 1.7);
        }
      }
      bi = bj + 1;
    }
  }

  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${svg.join('')}</svg>`;
  const stepToX = st => {
    for (const s of systems) if (st >= s.s0 && st < s.s1) return { x: s.stepX(st), topY: s.topY, botY: s.botY };
    return null;
  };
  return { abc, svg: svgStr, ops, width: W, height: H, systems, hits, stepToX, clef, keySig: keyStr };
}

/** @type {Promise<boolean> | null} */
let abc2svgLoading = null;
/** Lazy-load vendored ui/vendor/abc2svg-1.js on demand without slowing app boot. */
function loadAbc2Svg() {
  if (typeof window !== 'undefined' && /** @type {any} */ (window).abc2svg?.Abc) return Promise.resolve(true);
  if (typeof document === 'undefined') return Promise.resolve(false);
  if (!abc2svgLoading) {
    abc2svgLoading = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'vendor/abc2svg-1.js';
      s.async = true;
      s.onload = () => resolve(!!/** @type {any} */ (window).abc2svg?.Abc);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }
  return abc2svgLoading;
}

/** @type {Map<string, { engine: string, svg: string }>} */
const svgCache = new Map();
/** @type {Map<string, { img: HTMLImageElement, ready: boolean, svg: string }>} */
const imgCache = new Map();

/**
 * Adapter for vendored abc2svg (ui/vendor/abc2svg-1.js on window.abc2svg).
 * Injects responsive pagewidth/margin headers and caches SVG output.
 * Falls back cleanly to our built-in SMuFL-proportioned engraver when abc2svg is absent.
 */
function renderAbc2Svg(abcText, opts = {}) {
  const w = Math.max(320, Math.round(opts.width || 900));
  const lib = typeof window !== 'undefined' ? /** @type {any} */ (window).abc2svg : null;
  if (lib && typeof lib.Abc === 'function') {
    const key = w + '|' + String(abcText || '');
    const hit = svgCache.get(key);
    if (hit) return hit;
    const styled = `%%pagewidth ${w}px\n%%leftmargin 8px\n%%rightmargin 8px\n%%topspace 4px\n%%botmargin 0px\n%%staffsep 36px\n` + String(abcText || '');
    let out = '';
    const user = {
      img_out: str => { out += str; },
      errmsg: () => {},
      read_file: () => '',
      anno_stop: () => {},
    };
    try {
      const inst = new lib.Abc(user);
      inst.tosvg('stellate', styled);
    } catch (_) { out = ''; }
    if (out.includes('<svg')) {
      const res = { engine: 'abc2svg', svg: out };
      if (svgCache.size >= 16) svgCache.delete(svgCache.keys().next().value);
      svgCache.set(key, res);
      return res;
    }
  }
  const res = engrave(abcText, opts);
  return { engine: 'built-in', svg: res.svg, engrave: res };
}

/** Decode abc2svg output into a cached HTMLImageElement for 60 FPS Canvas blitting. */
function engraveImage(abcText, opts = {}) {
  if (typeof Image === 'undefined') return null;
  const r = renderAbc2Svg(abcText, opts);
  if (r.engine !== 'abc2svg') return null;
  const m = /<svg[\s\S]*?<\/svg>/.exec(r.svg);
  if (!m) return null;
  const one = m[0];
  const hit = imgCache.get(one);
  if (hit) return hit;
  const img = new Image();
  const entry = { img, ready: false, svg: one };
  img.onload = () => { entry.ready = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(one);
  if (imgCache.size >= 12) imgCache.delete(imgCache.keys().next().value);
  imgCache.set(one, entry);
  return entry;
}

function renderAbcMeasureCore(abcBody, headerOpts) {
  const lib = typeof window !== 'undefined' ? /** @type {any} */ (window).abc2svg : null;
  if (!lib || typeof lib.Abc !== 'function') return null;
  const keyStr = headerOpts.keyStr || 'C';
  const clef = headerOpts.clef || 'treble';
  const isDrums = !!headerOpts.isDrums;
  const cacheKey = `${clef}|${keyStr}|${isDrums ? 1 : 0}|${abcBody}`;
  const hit = barSvgCache.get(cacheKey);
  if (hit) return hit;

  const headerLines = [
    '%%pagewidth 220px',
    '%%leftmargin 0px',
    '%%rightmargin 0px',
    '%%topspace 0px',
    '%%botmargin 0px',
    '%%staffsep 0px',
    '%%scale 0.65',
    'X:1',
    'M:none',
    'L:1/16',
    'K:' + keyStr + (clef && clef !== 'treble' ? ' clef=' + clef : ''),
    ...(isDrums ? DRUM_ABC_MAP_LINES : []),
  ];
  const prefix = headerLines.join('\n') + '\n';
  const fullAbc = prefix + abcBody + ' |\n';
  const annos = [];
  let rawSvg = '';
  try {
    const inst = new lib.Abc({
      img_out: s => { rawSvg += s; },
      errmsg: () => {},
      read_file: () => '',
      anno_stop: (t, s, e, x, y, w, h) => { annos.push({ t, s, e, x, y, w, h }); },
    });
    inst.tosvg('s88bar', fullAbc);
  } catch (_) { return null; }
  if (!rawSvg.includes('<svg')) return null;

  ensureAbc2SvgSharedCss(rawSvg);

  // Extract scale, staff bottom Y, and inline stdef path so SVGs have ZERO duplicate IDs
  const scMatch = /<g class="g" transform="scale\(([\d.]+)\)">/.exec(rawSvg);
  const sc = scMatch ? parseFloat(scMatch[1]) || 0.87 : 0.87;
  const useMatch = /<use x="[\d.]+" y="([\d.]+)" xlink:href="#stdef"\/>/.exec(rawSvg);
  const staffBotY = useMatch ? parseFloat(useMatch[1]) || 59 : 59;
  const stdefMatch = /<path id="stdef" class="slW" d="([^"]+)"\/>/.exec(rawSvg);
  const stdefD = stdefMatch ? stdefMatch[1] : 'm0 0h220m-220 -6h220m-220 -6h220m-220 -6h220m-220 -6h220';
  const stWMatch = /h([\d.]+)/.exec(stdefD);
  const staffW = stWMatch ? parseFloat(stWMatch[1]) || 220 : 220;

  // Strip <style> and <defs>, inline the staff lines directly
  const gOpen = rawSvg.indexOf('<g class="g"');
  const gClose = rawSvg.lastIndexOf('</g>');
  if (gOpen < 0 || gClose < 0) return null;
  let innerG = rawSvg.slice(gOpen, gClose + 4);
  innerG = innerG.replace(
    /<use x="[\d.]+" y="[\d.]+" xlink:href="#stdef"\/>/,
    `<path class="slW" transform="translate(0,${staffBotY.toFixed(1)})" d="${stdefD}"/>`
  );

  // Compute exact clef+key+meter right edge for seamless bar cropping
  let cropX = 0;
  for (const a of annos) {
    if (a.t === 'clef' || a.t === 'key' || a.t === 'meter') {
      const right = (Number(a.x) || 0) + (Number(a.w) || 0);
      if (right > cropX) cropX = right;
    }
  }
  if (cropX <= 0) cropX = isDrums ? 28 : 26;
  const vbY = (staffBotY - 52) * sc;
  const vbH = 84 * sc;
  const res = {
    innerG,
    sc,
    staffBotY,
    staffW,
    cropX,
    vbY,
    vbH,
    prefixLen: prefix.length,
    annos,
  };
  if (barSvgCache.size >= 256) barSvgCache.delete(barSvgCache.keys().next().value);
  barSvgCache.set(cacheKey, res);
  return res;
}

function engraveTimelineGutter(opts = {}) {
  const W = Math.max(36, Math.round(opts.width || 54));
  const H = Math.max(54, Math.round(opts.height || 78));
  const isDrums = !!opts.isDrums || opts.clef === 'perc';
  const clef = isDrums ? 'perc' : (opts.clef === 'bass' ? 'bass' : 'treble');
  const keyStr = isDrums ? 'C' : (typeof opts.key === 'string' ? opts.key : keyNameOf(opts.key || 0, !!opts.minor));

  const core = renderAbcMeasureCore('z16', { keyStr, clef, isDrums });
  if (core) {
    const vbW = Math.max(24, (core.cropX + 2) * core.sc);
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" class="f1 tune0" fill="currentColor" stroke-width=".7" viewBox="0 ${core.vbY.toFixed(1)} ${vbW.toFixed(1)} ${core.vbH.toFixed(1)}" width="${W}" height="${H}" preserveAspectRatio="none">${core.innerG}</svg>`,
      width: W,
      height: H,
      clef,
    };
  }
  // Headless fallback when abc2svg isn't loaded
  const eng = engrave({ name: '', len: 16, notes: [] }, { width: Math.max(120, W * 2), height: H, key: keyStr, clef, isDrums });
  return { svg: eng.svg, width: W, height: H, clef };
}

function engraveTimelineStrip(pat, opts = {}) {
  const barWidth = Math.max(48, Math.round(opts.barWidth || 112));
  const bars = Math.max(1, Math.round(opts.bars || 4));
  const H = Math.max(54, Math.round(opts.height || 78));
  const startBar = Math.max(0, Math.round(opts.startBar || 0));
  const isDrums = !!opts.isDrums || opts.clef === 'perc';
  const barSteps = 16;
  const totalSteps = bars * barSteps;
  const patLen = Math.max(4, (pat && pat.len) || 16);
  const rawNotes = (pat && Array.isArray(pat.notes)) ? pat.notes : [];
  const keyStr = isDrums ? 'C' : (typeof opts.key === 'string' ? opts.key : keyNameOf(opts.key || 0, !!opts.minor));
  const ks = keySigMap(keyStr);
  const preferFlat = ks.count < 0;
  let clef = isDrums ? 'perc' : (opts.clef || '');
  if (!clef) {
    if (rawNotes.length) {
      const sorted = rawNotes.map(x => x.n | 0).sort((a, b) => a - b);
      clef = sorted[Math.floor(sorted.length / 2)] < 57 ? 'bass' : 'treble';
    } else clef = 'treble';
  }

  const lib = typeof window !== 'undefined' ? /** @type {any} */ (window).abc2svg : null;
  if (!lib || typeof lib.Abc !== 'function') {
    const eng = engrave(pat, { width: bars * barWidth, height: H, key: keyStr, clef, isDrums, dynamics: opts.dynamics !== false });
    return { svg: eng.svg, width: bars * barWidth, height: H, clef, engine: 'built-in' };
  }

  // Tile pattern notes across totalSteps
  const tiled = [];
  for (let repOff = 0; repOff < totalSteps; repOff += patLen) {
    for (let i = 0; i < rawNotes.length; i++) {
      const nt = rawNotes[i];
      const ns = (nt.s | 0) + repOff;
      if (ns < 0 || ns >= totalSteps) continue;
      const nl = Math.max(1, Math.min(nt.l | 0 || 1, totalSteps - ns));
      tiled.push({ s: ns, n: nt.n | 0, l: nl, v: nt.v ?? 100, w: nt.w || '' });
    }
  }
  tiled.sort((a, b) => a.s - b.s || a.n - b.n);

  const barSvgs = [];
  let lastDyn = '';
  let lastDynVel = 92;
  let lastDynStep = -99;
  for (let b = 0; b < bars; b++) {
    const barStart = b * barSteps;
    const built = buildBarAbc(tiled, {
      barStart,
      barSteps,
      ks,
      preferFlat,
      isDrums,
      showDyn: opts.dynamics !== false,
      lastDyn, lastDynVel, lastDynStep,
    });
    lastDyn = built.lastDyn;
    lastDynVel = built.lastDynVel;
    lastDynStep = built.lastDynStep;
    const core = renderAbcMeasureCore(built.abc, { keyStr, clef, isDrums });
    if (!core) continue;

    // Build playhead note highlight overlays aligned to anno_stop note boxes
    const absBarStart = (startBar + b) * barSteps;
    const rects = [];
    for (const a of core.annos) {
      if (a.t !== 'note') continue;
      const relC = a.s - core.prefixLen;
      const span = built.noteSpans.find(sp => relC >= sp.c0 - 1 && relC <= sp.c1);
      if (!span) continue;
      const rx = ((Number(a.x) || 0) - 2) * core.sc;
      const ry = (core.staffBotY + (Number(a.y) || -20) - 6) * core.sc;
      const rw = Math.max(8, ((Number(a.w) || 12) + 4) * core.sc);
      const rh = Math.max(18, ((Number(a.h) || 26) + 8) * core.sc);
      rects.push(`<rect class="arr-note-g" data-abs-s0="${absBarStart + span.s0}" data-abs-s1="${absBarStart + span.s1}" x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}"/>`);
    }

    const vbX = (core.cropX + 1.5) * core.sc;
    const vbW = Math.max(40, (core.staffW - core.cropX - 1.5) * core.sc);
    barSvgs.push(
      `<svg xmlns="http://www.w3.org/2000/svg" class="arr-bar-svg f1 tune0" fill="currentColor" stroke-width=".7" viewBox="${vbX.toFixed(1)} ${core.vbY.toFixed(1)} ${vbW.toFixed(1)} ${core.vbH.toFixed(1)}" width="${barWidth}" height="${H}" preserveAspectRatio="none">${core.innerG}${rects.join('')}</svg>`
    );
  }
  return {
    svg: barSvgs.join(''),
    width: bars * barWidth,
    height: H,
    clef,
    engine: 'abc2svg',
  };
}

const api = { patternToAbc, abcToPattern, engrave, engraveTimelineGutter, engraveTimelineStrip, renderAbc2Svg, loadAbc2Svg, engraveImage, keyNameOf, keySigMap, velToDynamic, DRUM_MAP };
window.S88Abc = api;
})();
