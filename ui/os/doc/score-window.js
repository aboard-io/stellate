// SOME BARS OF A SCORE, engraved: the staves of a few bars as one drawing, for a score that goes by and is drawn only where it is
// looked at (ui/room-score.js). The rhythm, the voices and the spelling are the MusicXML writer's (os/doc/musicxml.js: thirty-seconds,
// triplets, ties, four voices to a staff), and the engraver is os/music/abc.js's. Nothing outside the bars asked for is read.
// Also the fingers of a hand, worked out for a part that has none printed. Defines S88ScoreWindow:
//   S88ScoreWindow.engrave(staves, bars)   { svg, sig, sigWidth, width, height, staves: y of each, marks: [[sixteenth, x], ...], ties } or null
//   S88ScoreWindow.weigh(staves, bars)     how wide the bars will be, roughly, without engraving them
//   S88ScoreWindow.halves(notes)           which notes of a piano in one track are the left hand's
//   S88ScoreWindow.fingers(notes, left)    a finger for each note, 1 a thumb; 0 where a hand cannot reach
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number, v?: number, fi?: number, w?: string, dy?: string }} Note s, l: in sixteenths of the song */
/** @typedef {{ notes: Note[], clef: string, drums?: boolean, below?: boolean }} Staff below: its fingers go under it */
/** @typedef {{ start: number, steps: number, barSteps: number, num: number, den: number, fifths: number, minor: boolean, scale?: number, gap?: number, fingers?: boolean, last?: boolean }} Bars */
const X = () => root.S88MusicXml, Abc = () => root.S88Abc;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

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
/** a pitch as the text has it: C is middle C, c the one above @param {{ step: string, octave: number }} w */
const letter = w => (w.octave >= 5 ? w.step.toLowerCase() + "'".repeat(w.octave - 5) : w.step + ','.repeat(4 - w.octave));
const SIGNS = /** @type {Record<string, string>} */ ({ '-2': '__', '-1': '_', 0: '=', 1: '^', 2: '^^' });

/** one staff's voices as text, and where each note's text is @param {Staff} staff @param {Bars} o @param {(text: string, spans: any[]) => void} add @param {any[]} open */
function lines(staff, o, add, open) {
  const { DIV, toGrid, voices, lengths, spell } = X(), k = DIV / 4, bar = o.barSteps * k, n = Math.round(o.steps / o.barSteps), end = o.steps * k;
  const compound = o.den === 8 && o.num % 3 === 0 && o.num > 3, beat = compound ? 36 : o.den === 8 ? 12 * o.num : 96 / Math.max(4, o.den);
  // (a note held over the edge is written to it, and a tie goes on into the next bars)
  const near = full(staff.notes.filter(q => q.s < o.start + o.steps - 0.05 && q.s + q.l > o.start + 0.05), beat / k).map(q => {
    const a = Math.max(o.start, q.s), b = Math.min(o.start + o.steps, q.s + q.l);
    return { ...q, t: (a - o.start) / 4, d: Math.max(0.03, b - a) / 4, over: q.s < o.start - 0.05, on: q.s + q.l > o.start + o.steps + 0.3 };
  });
  const starts = Array.from({ length: n }, (_, i) => i * bar), told = { moved: 0, held: 0 };
  const grid = near.length ? toGrid(near, starts, end, told) : toGrid([], starts, end, told);
  const mean = (/** @type {any[]} */ l) => l.reduce((a, c) => a + c.notes.reduce((/** @type {number} */ b, /** @type {any} */ y) => b + y.n, 0) / c.notes.length, 0) / l.length;
  const own = near.length ? voices(grid.notes, told).sort((/** @type {any[]} */ a, /** @type {any[]} */ b) => mean(b) - mean(a)) : [[]];
  // (the voice that sounds the longest in a bar shows its rests there; the others are silent without a sign)
  const lead = starts.map(s0 => { const sum = own.map((/** @type {any[]} */ l) => l.reduce((n, c) => n + Math.max(0, Math.min(c.b, s0 + bar) - Math.max(c.a, s0)), 0)); return sum.indexOf(Math.max(...sum)); });
  own.forEach((/** @type {any[]} */ line, /** @type {number} */ vi) => {
    let text = '', at = 0, shown = -1, hush = false; const spans = /** @type {any[]} */ ([]), sung = /** @type {string[]} */ ([]);
    for (const s0 of starts) {
      const s1 = s0 + bar, acc = new Map(); let q = s0, was = -1;
      const write = (/** @type {number} */ a, /** @type {number} */ z, /** @type {any} */ c) => {
        const all = lengths(grid, a, z, !!c, { s0, s1, bar, compound });
        if (!c && a === s0 && z === s1) { text += (vi === lead[s0 / bar] ? 'z' : 'x') + bar / 3 + ' '; return; }
        for (const { p, d, trip, tup } of all) {
          // (what lies in one beat is under one beam)
          const now = Math.floor((p - s0) / beat + 1e-6); if (now !== was || d >= 24) text += ' '; was = now;
          if (trip && tup === 'start') { const quiet = shown === s0; if (quiet !== hush) { text += `[I:tuplets 1 ${quiet ? 1 : 0} 0 ${staff.below ? 1 : 0}]`; hush = quiet; } shown = s0; }
          if (trip && tup === 'start') text += '(3:2:' + groups(line, c, all, p, s0, s1, grid) + ' ';
          const long = String(Math.round((trip ? d * 1.5 : d) / 3)); if (!c) { text += (vi === lead[s0 / bar] ? 'z' : 'x') + long; continue; }
          const from = text.length, later = p > c.a || c.notes[0].over, more = p + d < c.b || c.notes[0].on;
          const heads = c.notes.slice().sort((/** @type {any} */ x, /** @type {any} */ y) => x.n - y.n).map((/** @type {any} */ x) => {
            if (staff.drums) { const w = Abc().DRUM_MAP[x.n]; return (w && w.abc || 'c') + ''; }
            const w = spell(x.n, o.fifths, o.minor), at0 = 'FCGDAEB'.indexOf(w.step), key0 = Math.floor((o.fifths - at0 - 1) / 7) + 1, id = w.step + w.octave, had = acc.has(id) ? acc.get(id) : key0;
            const sign = had !== w.alter ? SIGNS[w.alter] : ''; if (sign) acc.set(id, w.alter);
            return sign + letter(w);
          });
          if (o.fingers && !later && !staff.drums) { const l = c.notes.filter((/** @type {any} */ x) => x.fi).sort((/** @type {any} */ x, /** @type {any} */ y) => (staff.below ? y.n - x.n : x.n - y.n)); text += l.map((/** @type {any} */ x) => '!' + x.fi + '!').join(''); }
          const dy = !later && c.notes.find((/** @type {any} */ x) => x.dy)?.dy, word = !later && !staff.drums && c.notes.map((/** @type {any} */ x) => (x.w || '').trim()).find(Boolean); if (dy && (dy !== '>' || !o.fingers || !c.notes.some((/** @type {any} */ x) => x.fi))) text += '!' + dy + '!';
          sung.push(word ? word.replace(/[|*_~\\%\[\]]/g, '').replace(/\s+/g, '~') || '*' : '*');
          text += (heads.length > 1 ? '[' + heads.join('') + ']' : heads[0]) + long + (more && p + d < end ? '-' : '');
          spans.push({ c0: from, c1: text.length, s0: o.start + c.a / k, s1: o.start + c.b / k });
          if (p === 0 && c.notes[0].over) for (const x of c.notes) if (x.over) open.push({ n: x.n, side: 'in', at: 0 });
          if (p + d >= end) for (const x of c.notes) if (x.on) open.push({ n: x.n, side: 'out', at: p / k });
        }
      };
      while (q < s1) {
        const c = line[at]; if (!c || c.a >= s1) { write(q, s1, null); break; }
        if (c.a > q) write(q, c.a, null);
        write(Math.max(c.a, s0), Math.min(c.b, s1), c); q = Math.min(s1, c.b); if (c.b > s1) break; ++at;
      }
      text += s0 + bar >= end ? (o.last ? ' |]' : ' |') : ' | ';
    }
    add(text + (sung.some(w => w !== '*') ? '\nw: ' + sung.join(' ') : ''), spans);
  });
}
/** how many notes and rests are written in the triplet group that begins at p: the rest of this note's, and those after it in the beat */
function groups(/** @type {any[]} */ line, /** @type {any} */ c, /** @type {any[]} */ all, /** @type {number} */ p, /** @type {number} */ s0, /** @type {number} */ s1, /** @type {any} */ grid) {
  const be = grid.beats[grid.beatOf(p) + 1], bar = s1 - s0, count = (/** @type {number} */ a, /** @type {number} */ z, /** @type {boolean} */ on) => X().lengths(grid, a, z, on, { s0, s1, bar, compound: false }).filter((/** @type {any} */ x) => x.p >= p && x.p < be).length;
  let n = all.filter(x => x.p >= p && x.p < be).length, q = all[all.length - 1].p + all[all.length - 1].d;
  for (const x of line) { if (q >= be) break; if (x === c || x.b <= q || x.a < p) continue; if (x.a >= be) break; if (x.a > q) n += count(q, x.a, false); n += count(Math.max(q, x.a), Math.min(x.b, s1), true); q = x.b; }
  if (q < be) { const next = line.find(x => x.a >= q), to = Math.min(s1, next ? next.a : s1); if (to > q) n += count(q, to, false); }
  return n;
}

// ======================================================================= the drawing
let made = 0;
/** @param {Staff[]} staves @param {Bars} o */
function engrave(staves, o) {
  const A = Abc(), k = o.scale || 1, body = /** @type {string[]} */ ([]), groupsOf = /** @type {string[]} */ ([]), opens = /** @type {any[]} */ ([]);
  const parts = /** @type {{ text: string, spans: any[], head: string }[]} */ ([]); let v = 0;
  const NAMES = 'C G D A E B F# C#'.split(' '), FLATS = 'C F Bb Eb Ab Db Gb Cb'.split(' '), key = o.fifths < 0 ? FLATS[Math.min(7, -o.fifths)] : NAMES[Math.min(7, o.fifths)];
  staves.forEach((s, i) => {
    const mine = /** @type {number[]} */ ([]), open = /** @type {any[]} */ ([]);
    lines(s, o, (text, spans) => {
      ++v; mine.push(v); parts.push({ text, spans, head: `V:${v}\n` + (s.drums ? '%%voicemap drum\nK:C\n' : 'K:' + key + '\n') + (s.below ? '%%pos ornament down\n%%tuplets 1 0 0 1\n' : '%%pos ornament up\n%%tuplets 1 0 0 0\n') });
      body.push(`V:${v} clef=${s.drums ? 'perc' : s.clef}`);
    }, open);
    for (const q of open) opens.push({ ...q, staff: i });
    groupsOf.push('(' + mine.join(' ') + ')');
  });
  let text = ['%%singleline 1', '%%stretchlast 0', '%%maxshrink 0', '%%leftmargin 0', '%%rightmargin 0', '%%topspace 0', '%%musicspace 0', '%%partsspace 0', '%%staffsep 0', '%%botmargin 0', '%%measurenb -1', '%%dynalign 0', '%%tuplets 0 0 0 0',
    '%%sysstaffsep ' + Math.round(o.gap || 40), 'X:1', '%%score ' + groupsOf.join('|'), 'M:none', 'L:1/32', ...(staves.some(s => s.drums) ? A.DRUM_LINES : []), 'K:' + (staves[0].drums ? 'C' : key), ...body].join('\n') + '\n';
  const spans = /** @type {any[]} */ ([]);
  for (const p of parts) { text += p.head; for (const q of p.spans) spans.push({ ...q, c0: q.c0 + text.length, c1: q.c1 + text.length }); text += p.text + '\n'; }
  ++made;
  const got = A.runLine(text, spans, 0); if (!got || !got.raw.includes('<svg')) return null;
  const t = A.tidyLine(got.raw), left = Math.max(0, got.first - 6), ends = +(/class="slW" d="m0 0h([\d.]+)/.exec(t.body)?.[1] || t.width), width = Math.min(t.width, ends) - left; // (to the last bar's line, so that the staves of the next go on from it)
  const ys0 = got.staves;
  // (a finger is written in the page's own figures, and marked so that one worked out can be told from one printed. Those of one chord,
  // whichever voices it is in, are one column off the staff: the thumb is the lowest of a right hand and the highest of a left)
  const FINGER = /<text ([^>]*?)x="([\d.-]+)"\s+y="([\d.-]+)"([^>]*)style="font-size:14px" text-anchor="middle">([^<]*)<\/text>/g, piles = /** @type {{ at: number, down: boolean, x: number, y: number, f: number[] }[]} */ ([]);
  const kept = t.body.replace(FINGER, (/** @type {string} */ _, /** @type {string} */ a, /** @type {string} */ x, /** @type {string} */ y, /** @type {string} */ b, /** @type {string} */ n) => {
    let at = ys0.findIndex((/** @type {number} */ q, /** @type {number} */ i) => staves[i].below && +y > q - 26 && +y < q + 90); const down = at >= 0; if (!down) at = Math.max(0, ys0.findIndex((/** @type {number} */ q) => +y < q));
    let p = piles.find(q => q.at === at && Math.abs(q.x - +x) < 8); if (!p) piles.push(p = { at, down, x: +x, y: +y, f: [] });
    p.y = down ? Math.max(ys0[at] + 17, Math.min(p.y, +y + 3)) : Math.max(p.y, +y); p.f.push((n.codePointAt(0) || 0) & 15); return '';
  });
  const drawn = kept + piles.map(p => p.f.sort((a, b) => a - b).map((f, i) => `<text class="score-finger" x="${p.x}" y="${(p.y + (p.down ? i : -i) * 12).toFixed(1)}" style="font-size:13px" text-anchor="middle">${f}</text>`).join('')).join('');
  const marks = [...got.marks].sort((a, b) => a[0] - b[0]).map(([at, x]) => /** @type {[number, number]} */ ([at + o.start, (x - left) * k]));
  const ys = got.staves, rule = ys.map((/** @type {number} */ y) => `<path class="slW" d="${[0, 6, 12, 18, 24].map(d => `M0 ${(y - d).toFixed(1)}h${(left + 1).toFixed(1)}`).join('')}"/>`).join('') + (ys.length > 1 ? `<path class="stroke" d="M.4 ${(ys[0] - 24).toFixed(1)}V${ys[ys.length - 1].toFixed(1)}"/>` : '');
  return { svg: A.lineSvg('score-line', left, 0, width, t.height, k, drawn), sig: A.lineSvg('score-sig-svg', 0, 0, left, t.height, k, rule + t.sig),
    sigWidth: left * k, width: width * k, height: t.height * k, staves: ys.map((/** @type {number} */ y) => y * k), marks, ties: opens.map(q => ({ ...q, at: q.at + o.start })) };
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
  const out = notes.map(() => ''), v = (/** @type {number} */ i) => notes[i].v ?? 100, level = Abc().velToDynamic; let said = '', at = 0, i = 0;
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
