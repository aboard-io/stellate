// STELLATE 88: the company, the players beside the four. They write last, over what the band already plays: one doubles
// the tune, one sings under it, one answers where it breathes, one holds a drone, one shakes a pattern. Each has a seat with
// a name and `plays`, the way it joins in; a seat with chords may name any of comping.js's styles instead.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const msg = (root.S88L10n || /** @type {S88L10nApi} */ (require('../lib/l10n/' + 'index.js'))).t; // (in two parts so that the type check of stellate.js does not follow it)
/** @type {S88GeneratorsApi} */
const { dice, one } = root.S88Generators || require('./core.js');
/** @type {S88EnsembleApi} */
const Ensemble = root.S88Ensemble || require('./ensemble.js');
/** the seats: the chair each borrows its range and mix from, what it does unless told, its side, its first sound
 * @type {Record<string, S88CompanySeat>}
 */
const SEATS = {
  percussion: { role: 'DRUMS', plays: 'shaker', pan: 24, level: 3, sound: 'Hand drum kit, sampled', get about() { return msg('band-extra-percussion'); } },
  drone: { role: 'BASS', plays: 'drone', pan: 0, level: -12, sound: 'Harmonium, sampled', get about() { return msg('band-extra-drone'); } },
  rhythm: { role: 'KEYS', plays: 'strum', pan: -34, level: -11, sound: 'Steel guitar, sampled', get about() { return msg('band-extra-rhythm'); } },
  texture: { role: 'KEYS', plays: 'held', pan: 0, level: -21, sound: 'Warm pad, sampled', get about() { return msg('band-extra-texture'); } },
  counter: { role: 'LEAD', plays: 'counter', pan: 34, level: -5, sound: 'Cello, sampled', get about() { return msg('band-extra-counter'); } },
  voice: { role: 'LEAD', plays: 'answers', pan: -16, level: -5, sound: 'Contralto, sung', get about() { return msg('band-extra-voice'); } },
};
const TUNES = {
  unison: 'The tune, where it lies best', thirds: 'The tune a third below', sixths: 'The tune a sixth below', answers: 'A reply where the lead breathes', counter: 'Long notes that move against the tune',
  skeleton: 'Only the notes of the tune that fall on a beat', running: 'Quick notes that fill the tune in', held: 'One long note a chord', stabs: 'Short hits with the kick', own: 'A tune of its own',
  alto: 'The inner part next under the tune, a note of the chord that moves as little as it can', tenor: 'The inner part under the alto, in the same words at the same time',
  fifths: 'The tune with its fifth over it, and the octave on long notes: two or three pipes at once, as a mouth organ plays',
  varied: 'The tune at the same time, in its own way', refrain: 'The group\'s reply, the same each time: where the turns are its, or the whole of a chorus',
};
const CHORDS = { held: 'The chord, held', stabs: 'The chord, hit short with the kick', arpeggio: 'The chord, a note at a time', varied: TUNES.varied, unison: TUNES.unison, skeleton: TUNES.skeleton, running: TUNES.running, fifths: TUNES.fifths };
const LOW = { drone: 'The key note, held', 'drone and fifth': 'The key note and its fifth, in turn', pulse: 'The key note on every beat', held: 'The root of each chord, held',
  kettledrums: 'Two kettledrums, on the key note and its fifth: struck where the chords allow, rolled into what comes next' };
const DRUMS = {
  shaker: 'Even and quiet, the beat a little louder', tambourine: 'With the backbeat, and between', claps: 'Hands on the backbeat', congas: 'Open and closed strokes around the beat', bells: 'A bell that keeps the time line',
  clave: 'Two sticks, three and two', 'hand drums': 'Low on one, light strokes between', cajon: 'A low stroke and an answer', gongs: 'One stroke where the cycle ends', 'second drum': 'Off the first drummer\'s beats', timeline: 'The timeline, on its bell',
};
const WRITTEN = { 'as written': 'Its own line, note for note, round and round' };
const WAYS = { DRUMS, BASS: { ...LOW, ...WRITTEN }, KEYS: { ...CHORDS, ...WRITTEN }, LEAD: { ...TUNES, ...WRITTEN } };
/** @param {number} a @param {number} n @returns {number} */
const mod = (a, n) => ((a % n) + n) % n;
/** @param {number} x @param {number} a @param {number} b @returns {number} */
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const BUSY = ['VERSE', 'CHORUS', 'HEAD', 'SOLO', 'DROP', 'BRIDGE'];
const [K, S, C, H, O, T, R, B] = [0, 1, 2, 3, 4, 5, 6, 7];

/** the notes of one player. c: {seed, bars: the four's bars, secs: [{role, start, bars}], total, N, BT, starts, key, scale: semitones of
 * the tune's scale, chords: a bar's [first half, second half] of pitch classes, range: [low, high], timeline, turns, soloing: the bars
 * of whoever solos where the lead rests, hook: a refrain written out, in bars of {at, len, deg}, pattern: its own
 * steps {lanes, bars}}. Bars of {s, n, l, v}
 * @type {S88CompanyApi['compose']}
 */
function compose(role, plays, c) {
  /** @type {GenEventNote[][]} */
  const out = Array.from({ length: c.total }, () => []);
  /** @param {GenEventNote[] | undefined} l @returns {GenEventNote[]} */
  const top = l => (l || []).filter((x, i, arr) => !arr.some((y, k) => y.s === x.s && (y.n > x.n || (y.n === x.n && k < i)))).sort((p, q) => p.s - q.s);
  /** the lead's line in a bar, and the tune: the lead's, or the soloist's where the lead rests
   * @param {number} b @returns {GenEventNote[]}
   */
  const lead = b => top(c.bars[3]?.[b]);
  /** @param {number} b @returns {GenEventNote[]} */
  const tune = b => { const l = lead(b); return l.length ? l : top(c.soloing?.[b]); };
  /** @param {number} b @param {number} s @param {number} n @param {number} l @param {number} v @param {number} [o] */
  const add = (b, s, n, l, v, o) => { const bar = out[b]; if (bar && b < c.total && s < c.N) bar.push(Object.assign({ s, n, l: Math.max(1, Math.min(l, c.N - s)), v: clamp(Math.round(v), 20, 118) }, o ? { o } : {})); };
  /** @param {number} b @returns {GenSection} */
  const sec = b => c.secs.find(s => b >= s.start && b < s.start + s.bars) || c.secs[0] || { role: 'VERSE', start: 0, bars: c.total };
  /** @param {number} s @returns {0 | 1} */
  const half = s => (s >= c.N / 2 ? 1 : 0);
  /** @param {number} b @param {number} s @returns {number[]} */
  const pcs = (b, s) => (c.chords[b]?.[half(s)] ?? []).map(p => mod(p + c.key, 12));
  const [lo, hi] = c.range, mid = Math.round((lo + hi) / 2);
  /** @param {number} n @returns {number} */
  const fit = n => { while (n < lo) n += 12; while (n > hi) n -= 12; return n; };
  /** @param {number} pc @param {number} to @returns {number} */
  const close = (pc, to) => { let n = to + mod(pc - to, 12); if (n - to > 6) n -= 12; return fit(n); };
  /** @param {number} n @returns {boolean} */
  const inKey = n => c.scale.includes(mod(n - c.key, 12));
  /** @param {number} n @param {number} by @returns {number} */
  const step = (n, by) => { let k = Math.abs(by), d = Math.sign(by); while (k) { n += d; if (inKey(n)) --k; } return n; };
  /** whether this player's section names him: then he plays in it, whatever kind it is
   * @param {number} b @returns {boolean}
   */
  const asked = b => !!c.seat && !!sec(b).with?.includes(c.seat);
  /** @param {number} b @returns {number[]} */
  const kicks = b => [...new Set((c.bars[0]?.[b] || []).filter(x => x.n === K).map(x => x.s))].sort((x, y) => x - y);
  if (role === 'DRUMS') return percussion();
  /** the tune, all of it an octave or two away if that is where the instrument sings
   * @type {GenEventNote[]}
   */
  const all = []; for (let b = 0; b < c.total; ++b) all.push(...lead(b));
  const mean = all.length ? all.reduce((a, x) => a + x.n, 0) / all.length : mid, lift = Math.round((mid - mean) / 12) * 12;
  /** n notes of the scale under a tune's note, one further where that would rub against the chord
   * @param {number} b @param {GenEventNote} x @param {number} by @returns {number}
   */
  const under = (b, x, by) => { let n = step(x.n, -by); const P = pcs(b, x.s); if (x.l >= c.BT && !P.includes(mod(n, 12)) && P.some(p => [1, 11].includes(mod(n - p, 12)))) n = step(n, -1); return n; };
  const leadBars = c.bars[3] ?? [];
  if (plays === 'varied') return Ensemble.varied({ ...c, bars: leadBars });
  if (plays === 'refrain') return Ensemble.refrain({ ...c, made: c.turns ? leadBars.map(b => b ?? []) : null, bars: leadBars });
  if (role === 'LEAD' || (role === 'KEYS' && ['unison', 'skeleton', 'running', 'fifths'].includes(plays))) {
    if (plays === 'unison') for (let b = 0; b < c.total; ++b) for (const x of lead(b)) add(b, x.s, fit(x.n + lift), x.l, x.v * 0.86, x.o);
    if (plays === 'fifths') for (let b = 0; b < c.total; ++b) for (const x of lead(b)) {
      const n = fit(x.n + lift), over = [7, 5].find(q => inKey(n + q)), also = over == null ? [] : [n + over <= hi ? n + over : n + over - 12];
      if (x.l >= c.BT) also.push(n + 12);
      for (const [i, q] of [n, ...also].entries()) if (q >= lo && q <= hi) add(b, x.s, q, x.l, x.v * (i ? 0.72 : 0.86), x.o);
    }
    if (plays === 'thirds' || plays === 'sixths') for (let b = 0; b < c.total; ++b) if (sec(b).role !== 'INTRO' || asked(b)) for (const x of lead(b)) { const n = under(b, x, plays === 'thirds' ? 2 : 5); add(b, x.s, fit(n), x.l, x.v * 0.82, x.o); }
    if (plays === 'skeleton') for (let b = 0; b < c.total; ++b) {
      const l = lead(b);
      /** @type {number | null} */
      let was = null;
      c.starts.forEach((s, i) => { const x = l.filter(y => y.s <= s).pop() || l.find(y => y.s < (c.starts[i + 1] ?? c.N)); if (x) was = x.n + lift; if (was != null && l.length) add(b, s, fit(was), (c.starts[i + 1] ?? c.N) - s, 84); });
    }
    if (plays === 'running') running();
    if (plays === 'answers') answers();
    if (plays === 'alto' || plays === 'tenor') inner(plays === 'alto' ? 1 : 2);
    if (plays === 'counter') { let was = Math.round(mid), dir = -1; // a chord note each half bar or bar, the nearest that is not the tune's, moving where the tune does not
      for (let b = 0; b < c.total; ++b) { const { role: w, start } = sec(b); if (w === 'INTRO' && !asked(b) || (w === 'VERSE' && b - start < 4 && sec(b).bars > 4)) continue; const l = lead(b), P0 = pcs(b, 0), P1 = pcs(b, c.N - 1), two = P0.join() !== P1.join() || (b - start) % 2 === 1, at = two ? [0, c.starts.find(s => s >= c.N / 2) ?? 0] : [0];
        [...new Set(at)].forEach((s, i, a) => { const x = l.find(y => y.s >= s) || l[l.length - 1], prev = l.filter(y => y.s < s).pop(); if (x && prev) dir = x.n > prev.n ? -1 : 1; const P = pcs(b, s); /** @type {number[]} */ const can = []; for (let n = lo; n <= hi; ++n) if (P.includes(mod(n, 12)) && !(x && mod(n - x.n, 12) === 0)) can.push(n);
          /** @param {number} q @returns {number} */
          const cost = q => { const d = q - was; return Math.abs(d) + (d === 0 ? 2.2 : Math.sign(d) !== dir ? 1.5 : 0) + Math.abs(q - mid) * 0.15; };
          const n = (can.length ? can : [fit(was)]).reduce((p, q) => cost(q) < cost(p) ? q : p);
          add(b, s, n, (a[i + 1] ?? c.N) - s, 78); was = n; }); } }
    if (plays === 'held') hold([mid], 76);
    if (plays === 'stabs') stabs(b => [close(pcs(b, 0)[0] ?? c.key, mid)]);
    return out;
  }
  if (role === 'KEYS') {
    /** @param {number} b @param {number} s @returns {number[]} */
    const chord = (b, s) => { const n = mid - 5; return pcs(b, s).slice(0, 4).map(p => { let q = Math.ceil(n); while (mod(q, 12) !== p) ++q; return fit(q); }).filter((x, i, l) => l.indexOf(x) === i).sort((x, y) => x - y); };
    if (plays === 'held') for (let b = 0; b < c.total; ++b) for (const [s, l] of parts(b)) for (const n of chord(b, s)) add(b, s, n, l, 70);
    if (plays === 'stabs') stabs(b => chord(b, 0));
    if (plays === 'arpeggio') for (let b = 0; b < c.total; ++b) { const d = Math.max(1, c.BT >> 1); for (let s = 0, k = 0; s < c.N; s += d, ++k) { const l = chord(b, s), up = [...l, ...l.slice(1, -1).reverse()]; const n = up[k % up.length]; if (n !== undefined) add(b, s, n, d, 72 + (s % c.BT ? 0 : 8)); } }
    return out;
  }
  if (plays === 'kettledrums') return kettledrums();
  const home = close(c.key, mid - 6), fifth = [7, 5, 0].find(x => c.scale.includes(x)) ?? 0; // (a scale with no fifth over its key note: the fourth, or the key note)
  for (let b = 0; b < c.total; ++b) {
    if (plays === 'drone') add(b, 0, home, c.N, 74);
    if (plays === 'drone and fifth') c.starts.forEach((s, i) => add(b, s, i % 2 ? fit(home + fifth) : home, (c.starts[i + 1] ?? c.N) - s, 74 - (i % 2) * 6));
    if (plays === 'pulse') for (let s = 0; s < c.N; s += c.BT) add(b, s, home, Math.max(1, c.BT - 1), s ? 70 : 82);
    if (plays === 'held') for (const [s, l] of parts(b)) add(b, s, close(pcs(b, s)[0] ?? c.key, home), l, 76);
  }
  return out;

  /** @param {number} b @returns {Array<[number, number]>} */
  function parts(b) { const at = c.starts.find(s => s >= c.N / 2); return at && pcs(b, 0).join() !== pcs(b, c.N - 1).join() ? [[0, at], [at, c.N - at]] : [[0, c.N]]; }
  /** an inner part: it speaks when the tune does, on the nth note of the chord under it, by the shortest way there
   * @param {number} nth
   */
  function inner(nth) {
    /** @type {number | null} */
    let was = null;
    for (let b = 0; b < c.total; ++b) for (const x of tune(b)) {
      const chord = pcs(b, x.s);
      /** @type {number[]} */
      const below = [];
      for (let n = x.n - 1; n > x.n - 25 && below.length < 5; --n) if (chord.includes(mod(n, 12)) && mod(n - x.n, 12)) below.push(n);
      const can = below.slice(nth - 1, nth + 1).map(n => fit(n)); if (!can.length) continue;
      const firstCan = can[0] ?? fit(x.n);
      /** @type {number | null} */
      const prev = was;
      /** @type {number} */
      const n = prev == null ? firstCan : can.reduce((p, q) => Math.abs(q - prev) < Math.abs(p - prev) ? q : p);
      add(b, x.s, n, x.l, x.v * 0.8, x.o); was = n;
    }
  }
  /** a pair of drums tuned to the key note and the fifth. They strike with the first beat where the chord has one of their
   * notes, twice as often in a chorus, and roll in the bar before a section that is louder than this one */
  function kettledrums() {
    const key = close(c.key, mid), five = fit(key + (key + 7 > hi ? -5 : 7));
    /** @param {GenSection | undefined} s @returns {boolean} */
    const loud = s => !!s && ['CHORUS', 'DROP', 'TAG'].includes(s.role);
    for (let b = 0; b < c.total; ++b) {
      const s = sec(b), k = b - s.start, next = c.secs.find(q => q.start === s.start + s.bars), chord = pcs(b, 0);
      if (k === s.bars - 1 && (loud(next) || !next)) { for (let q = 0; q < c.N; ++q) add(b, q, five, 1, 46 + 50 * q / c.N); continue; }
      const drum = [key, five].find(n => mod(n, 12) === chord[0]) ?? [key, five].find(n => chord.includes(mod(n, 12))); if (drum == null) continue;
      if (loud(s)) c.starts.forEach((q, i) => add(b, q, i % 2 && chord.includes(mod(five, 12)) ? five : drum, c.BT, q ? 80 : 104));
      else if (k % 2 === 0) add(b, 0, drum, c.BT, 84);
    }
    return out;
  }
  /** quick notes around the tune: the lead's, the soloist's where the lead rests, the chord's own where nobody has one */
  function running() {
    const d = Math.max(1, c.BT >> 1), turn = [0, 1, 0, -1, 2, 1];
    let at = mid;
    for (let b = 0; b < c.total; ++b) {
      const l = tune(b), { role: w, start } = sec(b), r = dice(c.seed + ' run ' + w + (b - start) % 4);
      if (!l.length && w === 'BREAK' && !asked(b)) continue;
      for (let s = 0; s < c.N; s += d) {
        const k = s / d + (r() < 0.2 ? 1 : 0), x = l.filter(y => y.s <= s).pop() || l[0], v = 70 + (s % c.BT === 0 ? 10 : 0);
        if (x) { at = fit(x.n + lift); add(b, s, fit(step(x.n + lift, turn[k % 6] ?? 0)), d, v); continue; }
        const P = pcs(b, s);
        if (s % c.BT === 0 && P.length) at = close(P[(s / c.BT + b) % P.length] ?? c.key, Math.round((at + mid) / 2));
        add(b, s, s % c.BT ? fit(step(at, turn[k % 6] || 1)) : at, d, v - 6);
      }
    }
  }
  /** a reply where the tune breathes: the tail of what it said, turned to land on the chord. Where the tune is silent, in
   * an intro or an ending, every second bar says a little of it. Where it never breathes, one bar in four is answered
   * softly over its last long note */
  function answers() {
    // (from the next half beat; a beat of three steps has none, so from the next beat)
    const grid = c.BT % 2 ? c.BT : c.BT / 2, first = all.length ? Array.from({ length: c.total }, (_, b) => b).find(b => lead(b).length > 1) ?? -1 : -1;
    /** @param {GenEventNote[]} l @returns {number} */
    const ends = l => l.length ? Math.max(...l.map(x => x.s + Math.min(x.l, c.BT))) : 0;
    /** @param {number} b @param {number} k @returns {number} */
    const room = (b, k) => { const from = Math.ceil(ends(tune(b)) / grid) * grid; return c.N - from >= c.N * (k % 4 === 3 ? 0.18 : 0.25) ? from : -1; };
    for (let b = 0; b < c.total; ++b) {
      const { role: w, start, bars } = sec(b), k = b - start, l = tune(b); let from = room(b, k), soft = 0;
      const silent = !Array.from({ length: bars }, (_, i) => i).some(i => tune(start + i).length);
      if (silent && k % 2 === 0 && bars > 1) continue;
      if (from < 0) {
        const four = k - k % 4; if (k !== Math.min(bars, four + 4) - 1 || [0, 1, 2].some(i => four + i < k && room(start + four + i, four + i) >= 0)) continue;
        from = c.starts.find(s => s >= c.N / 2) ?? c.N / 2; soft = 14;
      }
      const said = l.length ? l : tune(b - 1).length ? tune(b - 1) : first >= 0 ? lead(first) : [], r = dice(c.seed + ' answer ' + w + k % 8);
      const tail = (said.length ? said : [{ s: 0, n: mid, l: 2, v: 80 }]).slice(-(2 + Math.floor(r() * 3)));
      const at0 = tail[0]?.s ?? 0, left = c.N - from, turn = r() < 0.5 ? 0 : r() < 0.5 ? 1 : -1;
      tail.forEach((x, i) => {
        const s = from + (x.s - at0); if (s >= c.N) return;
        const nextNote = tail[i + 1];
        const last = !nextNote || from + (nextNote.s - at0) >= c.N;
        let n = fit((turn ? step(inKey(x.n) ? x.n : x.n + 1, turn * (i + 1)) : x.n) + lift);
        /** @param {number} p @returns {number} */
        const off = p => Math.abs(mod(p - n + 6, 12) - 6);
        const P = pcs(b, s);
        if (last && P.length) n = close(P.reduce((p, q) => off(q) < off(p) ? q : p), n);
        add(b, s, n, last || !nextNote ? Math.min(left - (s - from), 2 * c.BT) : Math.max(1, nextNote.s - x.s), 84 - 3 * i - soft);
      });
    }
  }
  /** @param {number[]} from @param {number} v */
  function hold(from, v) { let was = from[0] ?? mid; for (let b = 0; b < c.total; ++b) for (const [s, l] of parts(b)) { const P = pcs(b, s); if (P.length) was = P.map(p => close(p, Math.round(was))).reduce((p, q) => Math.abs(q - was) + Math.abs(q - mid) * 0.2 < Math.abs(p - was) + Math.abs(p - mid) * 0.2 ? q : p); add(b, s, was, l, v); } }
  /** two to four of the kick's moments, the same ones each time a section comes back
   * @param {(b: number) => number[]} notes
   */
  function stabs(notes) { for (let b = 0; b < c.total; ++b) { const { role: w, start } = sec(b); if (!BUSY.includes(w) && !asked(b)) continue; const k = kicks(b), r = dice(c.seed + ' stab ' + w + (b - start) % 4), at = k.length ? k : c.starts, put = at.filter((_s, i) => i === 0 ? r() < 0.6 : r() < 0.5).slice(0, 4); if (!put.length && at.length) put.push(one(r, at)); for (const s of put) for (const n of notes(b)) add(b, s, n, Math.max(1, c.BT >> 1), 96); } }
  function percussion() {
    const { N, BT, starts } = c, h = Math.max(1, BT >> 1), beats = BT === 4 ? starts : starts.length > 1 ? starts : [0, h], back = beats.filter((_, i) => i % 2 === 1);
    // its own steps, or the timeline: round and round from each section's first bar, as written
    /** @type {{ lanes: Record<string, ReadonlyArray<{ at: number; chance?: number; hard?: boolean }>>; bars?: number } | null} */
    const own = c.pattern || (plays === 'timeline' ? { lanes: { B: (c.timeline?.steps || starts).map(at => ({ at })) } } : null);
    if (own) {
      const last = Math.max(0, ...Object.values(own.lanes).flat().map(hit => hit.at)), round = own.bars || Math.floor(last / N) + 1;
      for (let b = 0; b < c.total; ++b) { const s = sec(b), k = (b - s.start) % round, r = dice(c.seed + ' own ' + (b - s.start)); for (const [lane, l] of Object.entries(own.lanes)) for (const hit of l) if (Math.floor(hit.at / N) === k && (!hit.chance || r() * 100 < hit.chance)) add(b, hit.at % N, 'KSCHOTRB'.indexOf(lane), 1, hit.hard ? 108 : starts.includes(hit.at % N) ? 90 : 78); }
      return out;
    }
    for (let b = 0; b < c.total; ++b) {
      const { role: w, start } = sec(b), k = b - start, r = dice(c.seed + ' ' + plays + ' ' + w + k % 4); if (!asked(b) && ((w === 'INTRO' && k < 2) || w === 'BREAK')) continue;
      const loud = w === 'CHORUS' || w === 'DROP' ? 8 : 0;
      const barOut = out[b];
      /** @param {number} s @param {number} n @param {number} v @param {number} [l] */
      const hit = (s, n, v, l = 1) => { if (s < N && barOut && !barOut.some(x => x.s === s && x.n === n)) add(b, s, n, l, v + loud + Math.floor(r() * 7)); };
      if (plays === 'shaker') { const d = BT === 4 && N <= 16 && r() < 0.8 ? 1 : h; for (let s = 0; s < N; s += d) hit(s, H, beats.includes(s) ? 74 : s % h === 0 ? 60 : 44); }
      if (plays === 'tambourine') { for (const s of back) hit(s, O, 88); for (let s = 0; s < N; s += h) if (!back.includes(s) && r() < 0.75) hit(s, H, 56); }
      if (plays === 'claps') { for (const s of back) hit(s, C, 90); const lastBack = back[back.length - 1]; if (k % 4 === 3 && r() < 0.6 && lastBack !== undefined) hit(lastBack + h, C, 78); }
      if (plays === 'congas') { for (let s = 0; s < N; s += h) hit(s, R, s % BT === 0 ? 58 : 50); for (const s of back) hit(s, S, 78); const last = beats[beats.length - 1] ?? 0; hit(last + h, T, 84); hit(Math.min(N - 1, last + h + (h >> 1 || 1)), T, 78); if (r() < 0.35) hit(h + 1, T, 66); }
      if (plays === 'bells') { const line = N === 16 ? [0, 3, 6, 8, 11, 14] : N === 12 ? [0, 2, 4, 5, 7, 9, 11] : starts.flatMap(s => [s, s + h]); for (const s of line) hit(s, B, starts.includes(s) ? 84 : 70); }
      if (plays === 'clave') { const line = N === 16 ? (k % 2 ? [4, 8] : [0, 6, 12]) : N === 12 ? (k % 2 ? [3, 6] : [0, 4, 9]) : starts; for (const s of line) hit(s, R, 92); }
      if (plays === 'hand drums') { hit(0, K, 90); for (const s of starts.slice(1)) hit(s, r() < 0.5 ? S : T, 78); for (let s = h; s < N; s += h) if (!starts.includes(s) && r() < 0.6) hit(s, R, 56); if (r() < 0.4) hit(N - 1, R, 50); }
      if (plays === 'cajon') { hit(0, K, 90); for (const s of back) hit(s, S, 84); if (r() < 0.6) hit(Math.floor(N / 2) + h, K, 76); for (let s = h; s < N; s += h) if (r() < 0.3) hit(s, S, 46); }
      if (plays === 'gongs') { if (k % 4 === 0) hit(0, K, 92, N); if (k % 2 === 1) hit(starts[starts.length >> 1] || 0, T, 72, BT); if (k % 4 === 2) hit(0, T, 66, BT); }
      if (plays === 'second drum') { const taken = new Set((c.bars[0]?.[b] || []).map(x => x.s)); for (let s = 0; s < N; s += 1) if (!taken.has(s) && r() < (s % h === 0 ? 0.6 : 0.3)) hit(s, r() < 0.5 ? T : R, 66); }
    }
    return out;
  }
}
const Company = { SEATS, WAYS, compose };
root.S88Company = Company;
if (typeof module !== 'undefined') module.exports = Company;
})(typeof window !== 'undefined' ? window : globalThis);
