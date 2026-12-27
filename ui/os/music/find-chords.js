// Find the harmony already in a performance. The grid and note times are
// sixteenths throughout. Only the returned chord lengths are quarter notes.
(function (root) {
'use strict';
const H = root.S88Chords;
const pc = (/** @type {number} */ n) => (n + 12) % 12;
/** @typedef {{s:number, n:number, l:number, passing?:boolean}} Note */
/** @typedef {{r:number, q:string, tones:number[], plain:boolean}} Shape */
/** @typedef {{cost:number, chord:Chord}} Fit */

/** @returns {Shape[]} */
function shapes() {
  const kinds = ['', 'm', '7', 'm7', 'maj7', 'dim', 'dim7', 'm7b5', 'aug', 'sus4', '7sus4', '7b5'];
  return kinds.flatMap(word => {
    const q = /** @type {string} */ (H.parseKind(word)), intervals = H.family(q).tones;
    return Array.from({ length: 12 }, (_, r) => ({ r, q, tones: intervals.map(t => pc(r + t)), plain: q === 'MAJ' || q === 'MIN' }));
  });
}

/** A local signature over the surrounding phrase. Change it only when the
 * notes explain the accidentals better than the given scale does.
 * @param {Note[][]} bars @param {number} i @param {number[]} home */
function signature(bars, i, home) {
  const w = Array(12).fill(0);
  for (const notes of bars.slice(Math.max(0, i - 2), i + 3))
    for (const n of notes) w[pc(n.n)] += Math.min(4, n.l);
  const weight = (/** @type {number[]} */ scale) => scale.reduce((a, p) => a + w[p], 0);
  let scale = home, best = weight(home) * 1.06;
  for (let k = 0; k < 12; ++k) {
    const row = [0, 2, 4, 5, 7, 9, 11].map(p => pc(p + k)), v = weight(row);
    if (v > best) { best = v; scale = row; }
  }
  return scale;
}

/** Lowest struck or sustained note near the start. A single moving voice
 * doesn't imply a new inversion on every note.
 * @param {Note[]} notes @param {number} a @param {number} beat */
function low(notes, a, beat) {
  const onset = Math.max(a, notes[0]?.s ?? a);
  return notes.filter(n => n.s < onset + beat * 0.45 && n.s + n.l > onset + 0.05).reduce((v, n) => Math.min(v, n.n), 128);
}

/** @param {Note[]} notes @param {number} a @param {number} b @param {number} beat
 * @param {number} next @param {boolean} pedal @param {number[]} scale
 * @param {Shape[]} all @param {string[]} names @param {number} key @param {boolean} minor
 * @returns {Fit | null} */
function fit(notes, a, b, beat, next, pedal, scale, all, names, key, minor) {
  const w = Array(12).fill(0), bass = low(notes, a, beat);
  let poly = false, end = a, total = 0;
  for (const n of notes) {
    const on = Math.max(n.s, a), time = Math.min(b, n.s + n.l) - on;
    if (time <= 0) continue;
    if (on < end - 0.1) poly = true;
    end = Math.max(end, n.s + n.l);
    const phase = Math.abs(on - a - Math.round((on - a) / beat) * beat);
    // The attack matters even in a staccato arpeggio. Short weak notes
    // between beats have little say against the notes either side.
    const mass = (n.passing ? 0.28 : 1) * (time + Math.min(1, time)) * (on - a < 0.15 ? 1.5 : phase < 0.15 ? 1.15 : time < beat * 0.65 ? 0.67 : 1);
    w[pc(n.n)] += mass; total += mass;
  }
  const distinct = w.filter(Boolean).length, base = pc(bass);
  if (!distinct) return null;
  const hasBass = poly || (distinct === 1 && bass < 60);
  pedal = pedal && poly;
  const duration = (b - a) / beat;
  const held = poly && notes.some(n => n.n === bass && n.l >= b - a && n.s <= a + 0.15) &&
    notes.some(n => n.n > bass && n.s <= a + 0.15);
  /** @type {Fit | null} */ let best = null;
  for (const { r, q, tones, plain } of all) {
    const [first, third, fifth, seventh] = tones, inv = tones.indexOf(base);
    const dominant = pc(r - key) === 7 && minor, leads = next >= 0 && next < 128 && pc(next - r) === 5;
    if (!w[first] && !(plain && w[third] && w[fifth]) && !(q === '7' && w[third] && w[seventh])) continue;
    const bareV = q === '7' && dominant && leads && w[first] && w[fifth] && w[seventh] && !w[pc(r + 3)];
    if (!plain && !bareV && (!w[third] || (!w[fifth] && q !== '7') || (seventh != null && !w[seventh]))) continue;
    if (pedal && distinct <= 2 && inv < 0) continue;
    if (distinct === 1 && (r !== key || !plain || (q === 'MIN') !== minor)) continue;
    const outside = tones.filter(t => !scale.includes(t)).length;
    let cost = outside * 0.32;
    if ((plain || bareV) && !w[third]) {
      cost += 0.62;
      if (dominant && !w[pc(r + 3)]) cost += q === 'MAJ' ? -0.5 : 0.32;
    }
    if (!w[first]) cost += 1.25;
    if (!w[fifth]) cost += 0.35;
    if (!plain) cost += seventh != null ? 0.86 : 0.6;
    // Avoid reading a scale run as a stack of sevenths. An exact
    // arpeggio remains strong evidence even with a single voice.
    if (!plain && distinct > tones.length) cost += 0.75;
    if (!poly && !plain && !bareV) {
      if (distinct > tones.length) continue;
      cost += 1;
    }
    if (seventh != null && distinct === 4 && tones.every(t => w[t])) cost -= 0.43;
    if (r === key && plain && (q === 'MIN') === minor) cost -= 0.18;
    if (hasBass && inv !== 0) cost += inv < 0 ? (pedal ? 1.1 : 2.2) : inv === 1 ? 0.56 : 0.8;
    if (leads && (q === '7' || q === 'MAJ') && w[third]) cost -= 0.55;
    if (pc(next - r) === 1 && tones[2] === pc(r + 6)) cost -= q === '0 3 6 9' ? 0.55 : 0.35;
    if (q === '0 3 6 9' && pc(next - r) === 4) cost -= 0.85;
    if (bareV) cost -= 0.65;
    if (q === '7' && w[first] && w[third] && w[seventh]) cost -= 0.3;
    const explained = tones.reduce((v, t) => v + w[t], 0);
    const missed = total - explained - (pedal && inv < 0 ? w[base] * 0.9 : 0);
    cost += 12 * missed / total;
    // A change of bass held through the beat matters even when an
    // upper triad overlaps its neighbour.
    if (held && distinct === tones.length && tones.every(t => w[t])) cost -= 0.6;
    // A scale run, cluster or isolated pair of adjacent pitches doesn't
    // warrant a new root. Keep the last reading when too little fits.
    if (missed > total * (poly ? 0.43 : 0.36)) continue;
    cost *= duration;
    if (!best || cost < best.cost) {
      const chord = { root: names[r], q, inv: hasBass && inv > 0 ? inv : 0, beats: (b - a) / 4,
        ...(pedal && inv < 0 ? { bass: names[base] } : {}) };
      best = { cost, chord };
    }
  }
  return best;
}

const LETTERS = 'FCGDAEB';
/** a place on the line of fifths (F is 0, C 1) by its name @param {number} at */
const fifth = at => LETTERS[((at % 7) + 7) % 7] + (at < 0 ? 'b' : '#').repeat(Math.abs(Math.floor(at / 7)));
/** The names of the twelve roots, those outside of the key as they are written. A major key lowers its second, third, sixth
 * and seventh and raises its fourth. A minor key lowers only its second. leading: the root of a diminished chord leads up,
 * so it is always raised. @param {KeyScale} song @param {boolean} minor @param {boolean} [leading] */
function rootsOf(song, minor, leading) {
  const names = H.rootNames(song).slice(), first = H.fifths(song).pairs[0].signature;
  const raised = leading ? 5 : minor ? 4 : 1;
  for (let i = 0; i < 5; ++i) {
    const at = i < raised ? first + 7 + i : first - (5 - i);
    const name = fifth(at);
    if (name.length < 3) names[pc((at + 11) * 7 % 12)] = name;
  }
  return names;
}

/** @type {S88ChordsApi['readHarmony']} */
H.readHarmony = (input, song, length, { bar = 16, beat = 4, pickup = 0 } = {}) => {
  if (!input.length || length <= 0 || bar <= 0 || beat <= 0) return [];
  const key = song.key || 0, home = root.S88Phrase.scaleOf(key, song.scale || 'MAJOR'), minor = home.includes(pc(key + 3));
  const all = shapes(), names = rootsOf(song, minor), rising = rootsOf(song, minor, true);
  // Cut time still admits changes on the quarters.
  if (beat >= 8) beat = 4;
  const starts = [0];
  for (let a = pickup > 0 ? pickup : bar; a < length; a += bar) starts.push(a);
  starts.push(length);
  // A weak step between two stronger neighbours (including a return to
  // the same note). Look across barlines, but not across a rest.
  const sorted = input.slice().sort((x, y) => x.s - y.s || x.n - y.n);
  const notes = sorted.map((n, i) => {
    if (n.l > beat || (n.s - pickup) % bar === 0) return n;
    const near = (/** @type {number} */ direction) => {
      for (let j = i + direction; sorted[j]; j += direction) {
        const other = sorted[j], gap = (other.s - n.s) * direction;
        if (gap > bar) break;
        if (gap < 0.1) continue;
        if (gap > (direction > 0 ? n.l : other.l) + 0.2) continue;
        if (Math.abs(n.n - other.n) <= 2 && n.n !== other.n && other.l >= n.l) return true;
      }
      return false;
    };
    const block = sorted[i + 2]?.s === n.s || (sorted[i - 1]?.s === n.s && sorted[i + 1]?.s === n.s) || sorted[i - 2]?.s === n.s;
    return !block && near(-1) && near(1) ? { ...n, passing: true } : n;
  });
  let at = 0;
  const bars = starts.slice(0, -1).map((a, i) => {
    while (at < notes.length && notes[at].s + notes[at].l <= a + 0.05) ++at;
    /** @type {Note[]} */ const list = [];
    for (let j = at; j < notes.length && notes[j].s < starts[i + 1] - 0.05; ++j)
      if (notes[j].s + notes[j].l > a + 0.05) list.push(notes[j]);
    return list;
  });
  const lows = bars.map((l, i) => low(l, starts[i], beat));
  /** @type {Chord[]} */ const line = [];
  const put = (/** @type {Chord} */ c) => {
    if (/^(DIM|M7B5|0 3 6)/.test(c.q || '')) c.root = rising[H.rootPc(c, song)];
    const last = line.at(-1);
    if (last && last.root === c.root && last.q === c.q && last.inv === c.inv && last.bass === c.bass) last.beats += c.beats;
    else line.push(c);
  };
  for (const [i, list] of bars.entries()) {
    const a = starts[i], b = starts[i + 1], scale = signature(bars, i, home);
    const cuts = [a], bass = lows[i], pedal = bass === lows[i - 1] || bass === lows[i + 1];
    const block = list.some((n, j) => j >= 2 && n.s - list[j - 2].s < 0.15);
    const voices = block || list.some((n, j) => j && pc(n.n) !== pc(list[j - 1].n) && n.s < list[j - 1].s + list[j - 1].l - 0.1);
    if (voices) for (let t = a + beat; t < b; t += beat) cuts.push(t);
    const half = (a + b) / 2;
    if (b - a === bar && Number.isInteger(half) && !cuts.includes(half) &&
        list.some(n => Math.abs(n.s - half) < 0.15)) {
      cuts.push(half); cuts.sort((x, y) => x - y);
    }
    cuts.push(b);
    // Least cost partition of this bar. A change has to pay for itself
    // against a single reading of the whole arpeggio or contrapuntal line.
    const costs = [0], paths = [/** @type {Chord[]} */ ([])];
    for (let j = 1; j < cuts.length; ++j) {
      costs[j] = Infinity;
      for (let k = 0; k < j; ++k) {
        if (!Number.isFinite(costs[k])) continue;
        const from = cuts[k], to = cuts[j], whole = !k && to === b;
        const part = list.filter(n => n.s < to - 0.05 && n.s + n.l > from + 0.05);
        const count = new Set(part.map(n => pc(n.n))).size;
        if (!whole && count < (block || !voices ? 3 : 2)) continue;
        // A long run in one voice offers many possible subsets of four
        // notes. Only split it for two clearly outlined arpeggios.
        if (!voices && count > 5) continue;
        if (!voices && !whole && count !== 3) continue;
        // A bare tonic after the dominant can close a phrase in octaves.
        if (count < 2 && line.length && !(bass < 60 && pc(bass) === key && pc(lows[i - 1]) === pc(key + 7))) continue;
        if (!voices && count === 2 && line.length && pc(lows[i - 1]) !== pc(key + 7)) continue;
        if (whole && count === 2 && line.length && list.filter(n => n.s < b - beat).every(n => pc(n.n) === pc(bass)) &&
            line.at(-1)?.root === names[pc(bass)]) continue;
        const next = to === b ? lows[i + 1] : low(list.filter(n => n.s + n.l > to + 0.05), to, beat);
        const match = fit(part, from, to, beat, next ?? -1, pedal, scale, all, names, key, minor);
        if (!match || (!voices && !whole && match.cost > 1)) continue;
        const split = (from === half ? 2.15 : 2.65) + (block ? 0 : voices ? 2.3 : 6) + (count < 3 ? 1.6 : 0);
        const cost = costs[k] + match.cost + (k ? split : 0);
        if (cost < costs[j]) { costs[j] = cost; paths[j] = paths[k].concat(match.chord); }
      }
    }
    const best = paths[cuts.length - 1];
    if (best) best.forEach(put);
    else put({ ...(line.at(-1) || { root: names[key], q: minor ? 'MIN' : 'MAJ', inv: 0 }), beats: (b - a) / 4 });
  }
  return line;
};
})(typeof window !== 'undefined' ? window : globalThis);
