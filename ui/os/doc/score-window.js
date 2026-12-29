// SOME BARS OF A SCORE, engraved: the staves of a few bars as one drawing, for a score that goes by and is drawn only where it is
// looked at (ui/room-score.js). The rhythm, the voices and the spelling are the MusicXML writer's (os/doc/musicxml.js: thirty-seconds,
// triplets, ties, four voices to a staff), and the engraver is os/doc/score-engrave.js (pure vector SVG, zero ABC). Nothing outside the bars asked for is read.
// Also the fingers of a hand, worked out for a part that has none printed. Defines S88ScoreWindow:
//   S88ScoreWindow.engrave(staves, bars)   { svg, sig, sigWidth, width, height, staves: y of each, marks: [[sixteenth, x], ...], ties } or null
//   S88ScoreWindow.weigh(staves, bars)     how wide the bars will be, roughly, without engraving them
//   S88ScoreWindow.halves(notes)           which notes of a piano in one track are the left hand's
//   S88ScoreWindow.fingers(notes, left)    a finger for each note, 1 a thumb; 0 where a hand cannot reach
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number, v?: number, fi?: number, w?: string, dy?: string }} Note s, l: in sixteenths of the song */
/** @typedef {{ notes: Note[], clef: string, drums?: boolean, below?: boolean }} Staff below: its fingers go under it */
/** @typedef {{ start: number, steps: number, barSteps: number, num: number, den: number, fifths: number, minor: boolean, scale?: number, gap?: number, systemWidth?: number, fingers?: boolean, last?: boolean }} Bars */
const X = () => root.S88MusicXml;
const Engrave = () => root.S88ScoreEngrave || (typeof require === 'function' ? (() => { try { return require('./score-engrave.js'); } catch (e) { return null; } })() : null);
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const velToDynamic = (/** @type {number} */ vel) => {
  const v = clamp(Math.round(Number(vel) || 100), 1, 127);
  return v < 36 ? 'pp' : v < 56 ? 'p' : v < 76 ? 'mp' : v < 96 ? 'mf' : v < 114 ? 'f' : 'ff';
};

// ======================================================================= notes as a page has them
/** A player lifts a little before the next note, or holds a little into it. The page has the note as long as it is meant: up to the
 * next one, where the gap is short. @param {Note[]} notes in order @param {number} beat */
function full(notes, beat) {
  const at = [...new Set(notes.map(q => q.s))];
  let i = 0;
  return notes.map(q => {
    while (at[i] < q.s) ++i;
    const next = at[i + 1], end = q.s + q.l; if (next == null) return { ...q, l: Math.max(q.l, Math.min(beat, Math.ceil(q.l - 0.01))) };
    const gap = next - end, whole = next - q.s;
    if (gap > 0 && whole <= beat * 2 && gap <= whole * 0.72) return { ...q, l: whole };
    if (gap < 0 && -gap <= Math.min(0.5, whole / 3)) return { ...q, l: whole };
    return q;
  });
}
const LETTERS = 'CDEFGAB';

// ======================================================================= standalone pure-vector fallback (when S88ScoreEngrave is not loaded in isolated VM tests)
const STEP_SEMI = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const diatonicAbs = (/** @type {string} */ st, /** @type {number} */ oct) => (oct - 4) * 7 + Math.max(0, 'CDEFGAB'.indexOf(st));
const f1 = (/** @type {number} */ n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
const esc = (/** @type {any} */ s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DRUM_POS = /** @type {[string, number, string][]} */ ([['F', 4, ''], ['C', 5, ''], ['E', 5, 'x'], ['G', 5, 'x'], ['G', 5, 'circle-x'], ['A', 4, ''], ['C', 5, 'x'], ['A', 5, 'diamond']]);

/** Pure-vector fallback for isolated environments where only musicxml.js + score-window.js are loaded.
 * @param {Staff[]} staves @param {Bars} o */
function engraveFallback(staves, o) {
  const { DIV, toGrid, voices, lengths, spell } = X(), tk = DIV / 4, bar = o.barSteps * tk, nBars = Math.max(1, Math.round(o.steps / o.barSteps)), end = o.steps * tk;
  const compound = o.den === 8 && o.num % 3 === 0 && o.num > 3, beat = compound ? 36 : o.den === 8 ? 12 * o.num : 96 / Math.max(4, o.den);
  const k = o.scale || 1, sp = 6, gap = o.gap || 40, starts = Array.from({ length: nBars }, (_, i) => i * bar), fg = '#17191b', muted = '#525860';
  const prepared = staves.map((st, si) => {
    const near = full(st.notes.filter(q => q.s < o.start + o.steps - 0.05 && q.s + q.l > o.start + 0.05), beat / tk).map(q => {
      const a = Math.max(o.start, q.s), b = Math.min(o.start + o.steps, q.s + q.l);
      return { ...q, t: (a - o.start) / 4, d: Math.max(0.03, b - a) / 4, over: q.s < o.start - 0.05, on: q.s + q.l > o.start + o.steps + 0.3, origS0: q.s, origS1: q.s + q.l };
    });
    const told = { moved: 0, held: 0 }, grid = toGrid(near, starts, end, told);
    const byOrig = new Map();
    for (const q of near) { const key = Math.round(q.t * DIV) + '/' + q.n; if (!byOrig.has(key)) byOrig.set(key, []); byOrig.get(key).push(q); }
    for (const gn of grid.notes) {
      const orig = byOrig.get(Math.round(gn.a) + '/' + gn.n)?.shift() || near.find(q => q.n === gn.n && Math.abs(q.t * DIV - gn.a) < 5);
      if (orig) { gn.origS0 = orig.origS0; gn.origS1 = orig.origS1; }
    }
    const mean = (/** @type {any[]} */ l) => l.reduce((a, c) => a + c.notes.reduce((/** @type {number} */ b, /** @type {any} */ y) => b + y.n, 0) / c.notes.length, 0) / l.length;
    const own = near.length ? voices(grid.notes, told).sort((/** @type {any[]} */ a, /** @type {any[]} */ b) => mean(b) - mean(a)) : [[]];
    const segs = own.map((/** @type {any[]} */ line, /** @type {number} */ vi) => {
      const out = /** @type {any[]} */ ([]); let at = 0;
      for (const s0 of starts) {
        const s1 = s0 + bar; let q = s0;
        const addSeg = (/** @type {number} */ a, /** @type {number} */ z, /** @type {any} */ c) => {
          if (!c && a === s0 && z === s1) return;
          for (const item of lengths(grid, a, z, !!c, { s0, s1, bar, compound })) out.push({ ...item, s0, s1, rest: !c, c: c || null, vi });
        };
        while (q < s1) { const c = line[at]; if (!c || c.a >= s1) { addSeg(q, s1, null); break; } if (c.a > q) addSeg(q, c.a, null); addSeg(Math.max(c.a, s0), Math.min(c.b, s1), c); q = Math.min(s1, c.b); if (c.b > s1) break; ++at; }
      }
      return out;
    });
    return { st, si, segs };
  });
  const ticks = new Set([0, end]);
  for (const p of prepared) for (const v of p.segs) for (const sg of v) ticks.add(sg.p);
  const cols = [...ticks].sort((a, b) => a - b);
  const xMap = new Map(); let cx = 14;
  for (let i = 0; i < cols.length - 1; ++i) {
    xMap.set(cols[i], cx);
    cx += sp * (1.85 + 2.65 * Math.sqrt(Math.max(0.0625, (cols[i + 1] - cols[i]) / DIV)));
  }
  xMap.set(cols[cols.length - 1], cx + sp * 1.5);
  const totalW = Math.max(60, cx + sp * 1.5), topPad = 24, staffH = 24, stepY = staffH + gap, totalH = topPad + (staves.length - 1) * stepY + staffH + 24;
  const xOfTick = (/** @type {number} */ p) => {
    if (xMap.has(p)) return xMap.get(p);
    for (let i = 1; i < cols.length; ++i) if (p <= cols[i]) { const a = cols[i - 1], b = cols[i]; return xMap.get(a) + (p - a) / Math.max(1, b - a) * (xMap.get(b) - xMap.get(a)); }
    return totalW;
  };
  const body = /** @type {string[]} */ ([]), ties = /** @type {any[]} */ ([]), marks = /** @type {[number, number][]} */ ([]), ys = /** @type {number[]} */ ([]);
  prepared.forEach(({ st, si, segs }) => {
    const tY = topPad + si * stepY, bY = tY + staffH, topD = st.clef === 'bass' ? -2 : 10, midD = topD - 4;
    ys.push(bY);
    let sd = ''; for (let li = 0; li < 5; ++li) sd += `M0 ${f1(tY + li * sp)}H${f1(totalW)}`;
    body.push(`<path class="slW" d="${sd}" fill="none" stroke="${muted}" stroke-width="0.8"/>`);
    segs.forEach((line, vi) => {
      const piles = /** @type {{ x: number, y: number, f: number[] }[]} */ ([]);
      for (const sg of line) {
        if (sg.rest || !sg.c) continue;
        const c = sg.c, x = xOfTick(sg.p), chord = c.notes.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.n - b.n);
        marks.push([o.start + sg.p / tk, x * k]);
        if (sg.p === 0 && chord[0].over) for (const q of chord) if (q.over) ties.push({ n: q.n, side: 'in', at: o.start, staff: si });
        if (sg.p + sg.d >= end) for (const q of chord) if (q.on) ties.push({ n: q.n, side: 'out', at: o.start + sg.p / tk, staff: si });
        const s0 = chord[0].origS0 ?? (o.start + c.a / tk), s1 = chord[0].origS1 ?? (o.start + c.b / tk);
        const stopT = sg.p > c.a || chord[0].over;
        let minY = Infinity, maxY = -Infinity;
        for (const q of chord) {
          let d = 6;
          if (st.drums) { const dp = DRUM_POS[q.n % DRUM_POS.length]; d = diatonicAbs(dp[0], dp[1]); }
          else { const w = spell(q.n, o.fifths, o.minor); d = diatonicAbs(w.step, w.octave); }
          const ny = tY + (topD - d) * sp * 0.5;
          minY = Math.min(minY, ny); maxY = Math.max(maxY, ny);
          body.push(`<g class="score-note" data-s0="${f1(s0)}" data-s1="${f1(s1)}"><ellipse cx="${f1(x)}" cy="${f1(ny)}" rx="${f1(sp * 0.58)}" ry="${f1(sp * 0.41)}" transform="rotate(-20 ${f1(x)} ${f1(ny)})" fill="${sg.type === 'whole' || sg.type === 'half' ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="1.3"/></g>`);
        }
        const dir = chord.reduce((/** @type {number} */ a, /** @type {any} */ q) => a + (st.drums ? 6 : diatonicAbs(spell(q.n, o.fifths, o.minor).step, spell(q.n, o.fifths, o.minor).octave)), 0) / chord.length >= midD ? 1 : -1;
        if (sg.type !== 'whole') {
          const sx = dir < 0 ? x + sp * 0.52 : x - sp * 0.52;
          body.push(`<line x1="${f1(sx)}" y1="${f1(dir < 0 ? maxY : minY)}" x2="${f1(sx)}" y2="${f1(dir < 0 ? minY - sp * 3 : maxY + sp * 3)}" stroke="${fg}" stroke-width="1.15"/>`);
        }
        if (o.fingers && !stopT && !st.drums) {
          const fis = chord.filter((/** @type {any} */ q) => q.fi).sort((/** @type {any} */ a, /** @type {any} */ b) => (st.below ? b.n - a.n : a.n - b.n)).map((/** @type {any} */ q) => q.fi);
          if (fis.length) {
            let p = piles.find(q => Math.abs(q.x - x) < 8);
            if (!p) piles.push(p = { x, y: st.below ? bY + 17 : tY - 8, f: [] });
            p.f.push(...fis);
          }
        }
        const word = !stopT && !st.drums && chord.map((/** @type {any} */ q) => (q.w || '').trim()).find(Boolean);
        if (word) body.push(`<text x="${f1(x)}" y="${f1(bY + 22)}" fill="${fg}" font-size="11" text-anchor="middle">${esc(word)}</text>`);
      }
      for (const p of piles) p.f.sort((a, b) => a - b).forEach((f, idx) => body.push(`<text class="score-finger" x="${f1(p.x)}" y="${f1(p.y + (st.below ? idx : -idx) * 12)}" style="font-size:13px" text-anchor="middle">${f}</text>`));
    });
  });
  marks.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const sigW = 36 + Math.abs(o.fifths || 0) * 8;
  const sigRule = ys.map(y => `<path class="slW" d="${[0, 6, 12, 18, 24].map(d => `M0 ${f1(y - d)}H${f1(sigW + 1)}`).join('')}" fill="none" stroke="${muted}" stroke-width="0.8"/>`).join('');
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" class="score-line" width="${f1(totalW * k)}" height="${f1(totalH * k)}" viewBox="0 0 ${f1(totalW)} ${f1(totalH)}" style="color:${fg}">${body.join('')}</svg>`,
    sig: `<svg xmlns="http://www.w3.org/2000/svg" class="score-sig-svg" width="${f1(sigW * k)}" height="${f1(totalH * k)}" viewBox="0 0 ${f1(sigW)} ${f1(totalH)}">${sigRule}</svg>`,
    sigWidth: sigW * k, width: totalW * k, height: totalH * k, staves: ys.map(y => y * k), marks, ties,
  };
}

// ======================================================================= the drawing
let made = 0;
/** @param {Staff[]} staves @param {Bars} o */
function engrave(staves, o) {
  ++made;
  const eng = Engrave();
  if (eng && eng.engraveWindow) {
    // The editor needs exact attacks and releases for rest and tie hits.
    if (o.systemWidth) return eng.engraveWindow(staves, o);
    const compound = o.den === 8 && o.num % 3 === 0 && o.num > 3, beatSteps = compound ? 6 : o.den === 8 ? 2 * o.num : 16 / Math.max(4, o.den);
    const cleaned = staves.map(s => ({ ...s, notes: full((s.notes || []).filter(q => q.s < o.start + o.steps - 0.05 && q.s + q.l > o.start + 0.05), beatSteps) }));
    return eng.engraveWindow(cleaned, o);
  }
  return engraveFallback(staves, o);
}
/** @param {Staff[]} staves @param {Bars} o */
function weigh(staves, o) {
  const at = new Set(); let signs = 0;
  for (const s of staves) for (const q of s.notes) if (q.s >= o.start && q.s < o.start + o.steps) { at.add(Math.round(q.s * 6)); if (!s.drums && X().spell(q.n, o.fifths, o.minor).alter !== X().spell(q.n, 0, false).alter) ++signs; }
  return (Math.max(40, at.size * 21 + Math.min(at.size, signs) * 3) + o.steps / o.barSteps * 22) * (o.scale || 1);
}

// ======================================================================= the fingers of a hand
/** the most, in semitones, that two fingers reach with ease, and at all */
const REACH = /** @type {Record<string, [number, number, number]>} */ ({ 12: [-5, 5, 10], 13: [-4, 7, 12], 14: [-3, 9, 14], 15: [-1, 11, 15], 23: [1, 3, 5], 24: [1, 5, 7], 25: [2, 8, 10], 34: [1, 2, 4], 35: [1, 5, 7], 45: [1, 3, 5] });
const black = (/** @type {number} */ n) => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
/** what it costs a right hand to go from finger f on a to finger g on b */
function go(/** @type {number} */ f, /** @type {number} */ a, /** @type {number} */ g, /** @type {number} */ b, together = false) {
  let d = b - a;
  if (f === g) return d === 0 ? 0 : together ? 1e6 : 6 + Math.min(12, Math.abs(d)) * 0.6;
  if (d === 0) return together ? 1e6 : 3;
  const up = g > f; if (!up) { [f, g] = [g, f]; d = -d; }
  const [least, ease, most] = REACH[f * 10 + g];
  if (together && (d <= 0 || d > most)) return 1e6;
  if (d < 0) { // (the thumb goes under, or a finger over it)
    if (f !== 1) return 14 - d * 2; return -d <= 4 && g < 5 ? 3 + -d * 0.6 + (g === 4 ? 0.4 : 0) + (black(up ? a : b) ? 3 : 0) : 12 - d;
  }
  if (together && d <= ease) return Math.abs(d - 1.9 * (g - f)) * 0.2; // (a hand lies on a chord as it is open)
  if (d > most) return 8 + (d - most) * 0.8; if (d > ease) return (d - ease) * 1.4; const apart = g - f; return d < apart && d < Math.max(1, least) ? 2 : f > 1 && d < apart ? (apart - d) * 1.2 : 0;
}
/** which fingers a chord of so many notes may have, from the lowest */
const hands = /** @type {number[][][]} */ ([]); for (let m = 1; m < 32; ++m) { const l = [1, 2, 3, 4, 5].filter(i => m >> (i - 1) & 1); (hands[l.length] ||= []).push(l); }
/** @param {Note[]} notes in order of time @param {boolean} [left] @returns {number[]} */
function fingers(notes, left = false) {
  const out = notes.map(() => 0), sets = /** @type {{ s: number, at: number[] }[]} */ ([]);
  notes.forEach((q, i) => { const l = sets[sets.length - 1]; if (l && q.s - l.s < 0.12) { if (!l.at.some(j => notes[j].n === q.n)) l.at.push(i); } else sets.push({ s: q.s, at: [i] }); });
  // (a left hand is a right one in a mirror)
  const pitch = (/** @type {number} */ i) => (left ? -notes[i].n : notes[i].n), dark = (/** @type {number} */ i) => black(notes[i].n);
  let was = /** @type {{ cost: number, from: any, set: number[], at: number[] }[]} */ ([]), end = -9; const close = () => { let b = was.reduce((/** @type {any} */ a, c) => (!a || c.cost < a.cost ? c : a), null); while (b) { b.at.forEach((/** @type {number} */ i, /** @type {number} */ j) => { out[i] = b.set[j]; }); b = b.from; } was = []; };
  for (const x of sets) {
    const at = x.at.sort((a, b) => pitch(a) - pitch(b)).slice(0, 5);
    if (x.s - end > 8) close(); // (a long rest: the hand begins again)
    const now = /** @type {typeof was} */ ([]);
    for (const set of hands[at.length]) {
      let own = 0; for (let j = 0; j < at.length; ++j) { if (set[j] === 1 && dark(at[j])) own += 1.6; if (set[j] === 5 && dark(at[j])) own += 0.6; if (set[j] === 4 && at.length < 2) own += 0.4; if (j) own += go(set[j - 1], pitch(at[j - 1]), set[j], pitch(at[j]), true); }
      if (at.length > 1) own += go(set[0], pitch(at[0]), set[set.length - 1], pitch(at[at.length - 1]), true) * 0.5; if (own >= 1e5) continue;
      let best = null, cost = Infinity;
      for (const w of was) { const low = go(w.set[0], pitch(w.at[0]), set[0], pitch(at[0])), high = go(w.set[w.set.length - 1], pitch(w.at[w.at.length - 1]), set[set.length - 1], pitch(at[at.length - 1])), c = w.cost + (at.length > 1 || w.at.length > 1 ? (low + high) / 2 : low); if (c < cost) { cost = c; best = w; } }
      now.push({ cost: own + (best ? cost : 0), from: best, set, at });
    }
    if (!now.length) { close(); continue; }
    was = now; end = Math.max(...x.at.map(i => notes[i].s + notes[i].l));
  }
  close();
  return out;
}
/** of the fingers worked out, those that a player wants to read: the first of a bar, and where the hand moves, turns or stretches
 * @param {Note[]} notes in order @param {number[]} all @param {number} barSteps @param {boolean} [left] @returns {number[]} */
function plain(notes, all, barSteps, left = false) {
  let bar = -1; const place = new Map(), said = notes.map(() => 0);
  notes.forEach((q, i) => {
    const b = Math.floor(q.s / barSteps + 1e-6), f = all[i]; if (!f) return;
    const step = Math.floor(q.n / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][q.n % 12], home = left ? step + f : step - f, first = b !== bar && !notes.some((x, j) => j < i && x.s === q.s && Math.floor(x.s / barSteps + 1e-6) === b);
    const chord = notes[i - 1]?.s === q.s || notes[i + 1]?.s === q.s;
    if (first || chord && place.get('c') !== b + ':' + q.s || home !== place.get('home')) said[i] = f;
    if (!chord) place.set('home', home); bar = b;
  });
  return said;
}
/** how loud the page says it is: a mark where a bar is of another loudness than the last one marked, and an accent on a note that
 * stands out of what is round it. One for each note, '' for none @param {Note[]} notes in order @param {number} barSteps @returns {string[]} */
function loud(notes, barSteps) {
  const out = notes.map(() => ''), v = (/** @type {number} */ i) => notes[i].v ?? 100, level = velToDynamic; let said = '', at = 0, i = 0;
  while (i < notes.length) {
    const bar = Math.floor(notes[i].s / barSteps + 1e-6); let j = i, sum = 0; while (j < notes.length && Math.floor(notes[j].s / barSteps + 1e-6) === bar) sum += v(j++);
    const mean = sum / (j - i), now = level(mean); if (!said || now !== said && Math.abs(mean - at) >= 9) { out[i] = said = now; at = mean; }
    for (let k = i; k < j; ++k) { const near = [k - 2, k - 1, k + 1, k + 2].filter(q => q >= 0 && q < notes.length && notes[q].s !== notes[k].s); if (!out[k] && near.length && v(k) >= at + 24 && near.every(q => v(q) < v(k) - 12) && notes[k - 1]?.s !== notes[k].s) out[k] = '>'; }
    i = j;
  }
  return out;
}
/** a keyboard part that is one track, as two hands: for each note, is it the left hand's? null where one hand can play it all. The place
 * between the hands moves as little as it can while neither has to reach too far @param {Note[]} notes in order @returns {boolean[] | null} */
function halves(notes) {
  const sets = /** @type {{ s: number, at: number[] }[]} */ ([]); notes.forEach((q, i) => { const l = sets[sets.length - 1]; if (l && q.s - l.s < 0.12) l.at.push(i); else sets.push({ s: q.s, at: [i] }); });
  if (!sets.some(x => { const n = x.at.map(i => notes[i].n); return Math.max(...n) - Math.min(...n) > 16; })) return null;
  const LOW = 45, N = 32, back = /** @type {Uint8Array[]} */ ([]); let cost = Array.from({ length: N }, (_, j) => Math.abs(LOW + j - 60) * 0.3), held = /** @type {number[]} */ ([]);
  for (const x of sets) {
    held = held.filter(i => notes[i].s + notes[i].l > x.s + 0.3); const now = [...held, ...x.at].map(i => notes[i].n).sort((a, b) => a - b), from = new Uint8Array(N), next = [];
    for (let j = 0; j < N; ++j) {
      const p = LOW + j, l = now.filter(n => n < p), r = now.filter(n => n >= p), wide = (/** @type {number[]} */ q) => (q.length ? Math.max(0, q[q.length - 1] - q[0] - 12) * 3 + Math.max(0, q.length - 5) * 8 : 0), close = Math.min(l.length ? p - l[l.length - 1] : 3, r.length ? r[0] - p + 1 : 3, 3);
      let best = Infinity; for (let i = 0; i < N; ++i) { const c = cost[i] + Math.abs(i - j) * 0.5; if (c < best) { best = c; from[j] = i; } } next.push(best + wide(l) + wide(r) + Math.abs(p - 60) * 0.12 - close * 0.4);
    }
    back.push(from); cost = next; held.push(...x.at);
  }
  const out = notes.map(() => false); let j = cost.indexOf(Math.min(...cost)); for (let k = sets.length - 1; k >= 0; --k) { for (const i of sets[k].at) out[i] = notes[i].n < LOW + j; j = back[k][j]; }
  return out;
}
const api = { engrave, weigh, fingers, plain, halves, loud, full, LETTERS, get made() { return made; } };
root.S88ScoreWindow = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
