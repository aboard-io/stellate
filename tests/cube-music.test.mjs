// The first two cubes outside sound (docs/CUBE.md part two, steps 3 and 4), as the screen computes them: the harmony
// cube (os/music/theory.js, S88Chords: the lattice [3, 4, 2], places both ways, the moves, the frame) and the rhythm
// cube (os/music/rhythm.js, S88Rhythm: the rank read, the corners, the feels). The numbers docs/CUBE.md claims, checked
// on the implementation.
//   node tests/cube-music.test.mjs
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {}, console, atob, btoa });
ctx.window.window = ctx.window;
for (const f of ['../ui/model.js', '../ui/os/music/theory.js', '../ui/os/music/rhythm.js']) vm.runInContext(readFileSync(new URL(f, import.meta.url), 'utf8'), ctx, { filename: f });
const M = ctx.window.S88, H = ctx.window.S88Chords, R = ctx.window.S88Rhythm;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const pcsOf = (ch, s) => { const p = M.chordPcs(ch, s.key, s.scale); return new Set(p.tones.map(t => (p.root + t) % 12)); };
const same = (a, b, s) => { const p = M.chordPcs(a, s.key, s.scale), q = M.chordPcs(b, s.key, s.scale);
  return p.root === q.root && p.q === q.q && (a.inv || 0) === (b.inv || 0) && (a.bass || '') === (b.bass || '') && a.beats === b.beats && (a.tr || 0) === (b.tr || 0) && !!a.root === !!b.root; };

// ---- the harmony cube
{
  const C = { key: 0, scale: 'MAJOR' }, seen = new Map();
  for (let x = 0; x < 3; ++x) for (let y = 0; y < 4; ++y) for (let z = 0; z < 2; ++z) { const ch = H.chordAt({ at: [x, y, z], beats: 4 }, C), id = H.rootPc(ch, C) + ch.q; seen.set(id, (seen.get(id) || 0) + 1); }
  check(seen.size === 24 && [...seen.values()].every(v => v === 1), 'the lattice [3, 4, 2] holds the 24 triads, each once: ' + seen.size);
  // every quality, root and key: a chord to its place and back, nothing lost
  let all = 0, bad = [];
  for (const scale of ['MAJOR', 'MINOR', 'DORIAN', 'MIXOLYDIAN', 'BLUES']) for (let key = 0; key < 12; key += 5) { const s = { key, scale };
    for (const q of M.CHORD_QUALITIES) for (let r = 0; r < 12; ++r) for (const ch of [{ root: H.ROOTS[r], q, inv: 0, beats: 4 }, { deg: ['I', 'bIII', 'IV', '#IV', 'V', 'bVII', 'ii'][r % 7], q, inv: r % 3, beats: 2 + r, bass: r % 4 ? undefined : 'E', tr: r % 5 ? 0 : 2 }]) {
      if (!ch.bass) delete ch.bass; if (!ch.tr) delete ch.tr; ++all;
      const back = H.chordAt(H.place(ch, s), s); if (!same(ch, back, s)) bad.push(JSON.stringify(ch) + ' -> ' + JSON.stringify(back) + ' in ' + key + ' ' + scale); } }
  check(!bad.length, 'every quality, root, degree and key converts to a place and back unchanged (' + all + ' chords)' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
  // RIVER's progression (D dorian): Dm7, Bbmaj7, Cmaj7, Am7, A7, as names and as degrees
  const D = { key: 2, scale: 'DORIAN' }, names = H.fromText('Dm7 Bbmaj7 Cmaj7 Am7 A7', 1, D), path = H.pathOf(names, D);
  check(JSON.stringify(H.chordsOf(path, D)) === JSON.stringify(names), 'RIVER by name: to a path and back exactly: ' + JSON.stringify(path.map(e => e.at)));
  const degs = [{ deg: 'I', q: 'M7', inv: 0, beats: 4 }, { deg: 'bVI', q: 'MAJ7', inv: 0, beats: 4 }, { deg: 'VII', q: 'MAJ7', inv: 0, beats: 4 }, { deg: 'V', q: 'M7', inv: 0, beats: 4 }, { deg: 'V', q: '7', inv: 0, beats: 4 }];
  check(JSON.stringify(H.chordsOf(H.pathOf(degs, D), D)) === JSON.stringify(degs), 'RIVER as degrees: to a path and back exactly');
  check(JSON.stringify(H.pathOf(degs, D).map(e => e.at)) === JSON.stringify(path.map(e => e.at)), 'the same places either way (a place is written from home)');
  // the moves as docs/CUBE.md's table has them: Dm to Bb one flip (D, F kept), Bb to C two fifths, C to Am one flip (C, E), Am to A one flip
  const kept = (a, b) => [...pcsOf(a, D)].filter(p => pcsOf(b, D).has(p)).length;
  const tri = (/** @type {string} */ t) => H.fromText(t, 1, D)[0];
  const bb = H.walk(tri('Dm'), D, 'L');
  check(H.rootPc(bb, D) === 10 && bb.q === 'MAJ' && kept(tri('Dm'), tri('Bb')) === 2, 'Dm to Bb: one L flip, two notes kept');
  check(H.name(H.walk(H.walk(tri('Bb'), D, 'UP'), D, 'UP'), D) === 'C' && kept(tri('Bb'), tri('C')) === 0, 'Bb to C: two fifths up, nothing kept');
  check(H.name(H.walk(tri('C'), D, 'R'), D) === 'Am' && H.name(H.walk(tri('Am'), D, 'P'), D) === 'A', 'C to Am an R flip, Am to A a P flip');
  check(H.name(H.walk(tri('A'), D, 'DOWN'), D) === 'D' && H.name(H.walk(H.walk(tri('A'), D, 'DOWN'), D, 'P'), D) === 'Dm', 'A down a fifth is D (the quality kept), then P: Dm, home');
  let flips = 0, ones = 0;
  for (let r = 0; r < 12; ++r) for (const q of ['MAJ', 'MIN']) { const ch = { root: H.ROOTS[r], q, beats: 4 };
    for (const mv of ['P', 'L', 'R']) { const to = H.walk(ch, C, mv); if (kept(ch, to) === 2 && same(H.walk(to, C, mv), ch, C) && to.q !== ch.q) ++flips; }
    for (const mv of ['UP', 'DOWN']) { const to = H.walk(ch, C, mv); if (kept(ch, to) === 1 && to.q === ch.q) ++ones; }
    check(same(H.walk(H.walk(ch, C, 'UP'), C, 'DOWN'), ch, C), 'UP then DOWN comes home from ' + H.ROOTS[r] + ' ' + q); }
  check(flips === 72, 'P, L and R from each of the 24 triads: the other quality, two notes kept, and twice is home (' + flips + ' of 72)');
  check(ones === 48, 'a fifth up or down: the same quality, one note kept (' + ones + ' of 48)');
  check(H.walk({ root: 'C', q: 'MAJ7', beats: 4 }, C, 'R').q === 'M7' && H.walk({ root: 'C', q: 'SUS4', beats: 4 }, C, 'P').q === 'MIN', 'a colour rides along (Cmaj7 R: Am7); off the lattice a move lands on the triad');
  check(H.placePoint([1, 3, 1]).join() === '43,96,127' && H.pointPlace([43, 96, 127]).join() === '1,3,1' && H.pointPlace([127, 127, 0]).join() === '0,0,0', 'a place as a point of the cube and back (the circles wrap: 127 is 0)');
  // the frame
  const G = { key: 7, scale: 'MAJOR' };
  check([60, 64, 67, 71].map(n => H.modulateNote(n, C, G)).join() === '55,59,62,66', 'a fifth up: C E G B move to G B D F#, home the nearest way (a fourth down)');
  check(JSON.stringify(H.frameMove(C, 'UP')) === '{"key":7,"scale":"MAJOR"}' && JSON.stringify(H.frameMove(G, 'DOWN')) === '{"key":0,"scale":"MAJOR"}', 'UP and DOWN a fifth');
  const rel = H.frameMove(C, 'RELATIVE'), par = H.frameMove(C, 'PARALLEL');
  check(rel.key === 9 && rel.scale === 'MINOR' && JSON.stringify(H.frameMove(D, 'RELATIVE')) === '{"key":5,"scale":"LYDIAN"}', 'the relative: A minor from C major; F lydian from D dorian (the same seven notes)');
  check(par.key === 0 && par.scale === 'MINOR' && [64, 69, 71, 62].map(n => H.modulateNote(n, C, par)).join() === '63,68,70,62', 'the parallel: C minor; E A B to Eb Ab Bb, D kept');
  const vi = H.modulateChord({ deg: 'VI', q: 'MIN', beats: 4 }, C, par), ii7 = H.modulateChord({ deg: 'II', q: 'M7', beats: 4 }, C, par), sec = H.modulateChord({ deg: 'II', q: '7', beats: 4 }, C, par);
  check(vi.q === 'MAJ' && ii7.q === 'M7B5' && sec.q === '7', 'chords keep their degree: vi becomes VI, ii7 half-diminished; a chromatic II7 stays as written');
  check(JSON.stringify(H.modulateChord({ root: 'D', q: 'MAJ', bass: 'F#', beats: 4 }, C, G)) === '{"root":"A","q":"MAJ","bass":"C#","beats":4}', 'a fixed root and bass move with home');
}

// ---- the rhythm cube
{
  const rev = i => { let r = 0; for (let b = 0; b < 4; ++b) r |= ((i >> b) & 1) << (3 - b); return r; };
  check(R.metric(16).every((r, i) => r === rev(i)), 'the metric ranking of 16 steps is the bit reversal (downbeat, half, quarters, eighths)');
  const iois = p => { const n = p.length, on = p.map((v, i) => v ? i : -1).filter(i => i >= 0); return on.map((o, i) => ((on[(i + 1) % on.length] - o + n - 1) % n) + 1); };
  const even = p => { const d = iois(p); return d.length > 0 && Math.max(...d) - Math.min(...d) <= 1; };
  const bar = (hits, n) => Array.from({ length: n }, (_, i) => hits.includes(i) ? 1 : 0);
  const cube = { n: 16, a: 'METRIC', b: 'SYNC' };
  let ev = 0; for (let d = 1; d <= 16; ++d) if (even(bar(R.read(cube, [d * 127 / 16, 0, 0]), 16))) ++ev;
  check(ev === 12, 'by metric weight, maximally even at ' + ev + ' of 16 densities (docs/CUBE.md says 12)');
  // nested and the same every bar, at every place of a grid, for several lengths and corners
  let places = 0, nestedOk = true, sameOk = true;
  for (const c of [cube, { n: 7, a: 'METRIC', b: 'SYNC' }, { n: 12, a: 'EUCLID 5', b: 'SYNC' }, { n: 16, a: [0, 3, 6, 10, 12], b: 'EUCLID 7 2' }, { n: 32 }])
    for (let y = 0; y <= 127; y += 9) for (let z = 0; z < 128; z += 16) { let prev = []; ++places;
      for (let d = 0; d <= c.n; ++d) { const x = d * 127 / c.n, h = R.read(c, [x, y, z]); if (h.length !== d || !prev.every(s => h.includes(s))) nestedOk = false; if (JSON.stringify(R.read(c, [x, y, z])) !== JSON.stringify(h)) sameOk = false; prev = h; } }
  check(nestedOk, 'the rank read is nested: density d plays exactly d steps, and every step of d - 1 (' + places + ' places, every density)');
  check(sameOk, 'the same place gives the same bar every time (no dice)');
  let eu = 0; for (let k = 1; k < 16; ++k) if (JSON.stringify(R.read({ n: 16, a: 'EUCLID ' + k }, [k * 127 / 16, 0, 0])) === JSON.stringify(R.euclid(16, k, 0))) ++eu;
  check(eu === 15, 'a EUCLID k corner at density k is Euclid\'s bar exactly (' + eu + ' of 15)');
  check(JSON.stringify(R.read(cube, [3 * 127 / 16, 127, 0])) === '[0,6,12]' && JSON.stringify(R.read(cube, [4 * 127 / 16, 0, 0])) === '[0,4,8,12]', 'SYNC at 3 hits is the 3-3-2; METRIC at 4 the four beats');
  check(JSON.stringify(R.read(cube, [2 * 127 / 16, 0, 8])) === '[1,9]' && JSON.stringify(R.read(cube, [2 * 127 / 16, 0, 120])) === '[7,15]', 'TURN moves the bar round (a circle): a step later, a step earlier');
  const groove = [0, 3, 6, 10, 12], near = R.nearest(groove, cube);
  check(near.at[0] === Math.round(5 * 127 / 16) && R.read(cube, near.at).length === 5, 'the nearest place of a bar: its density exact (' + JSON.stringify(near) + ')');
  check(R.nearest(R.read(cube, [80, 40, 48]), cube).miss === 0, 'a bar the cube made is found again exactly');
  // feels
  const f0 = R.feel('STRAIGHT', 'SWING', 0, 16), f1 = R.feel('STRAIGHT', 'SWING', 1, 16), fh = R.feel('STRAIGHT', 'SWING', 0.5, 16);
  check(f0.off.every(v => v === 0) && f1.off[1] === 33 && fh.off[1] === 16.5 && fh.db[1] === -1.5, 'two feels mix: offsets in time, weights in dB');
  check(R.feelNote(f1, 1).o === 33 && R.feelNote(f1, 1).v === Math.round(100 * Math.pow(10, -3 / 20)) && R.feelNote(f1, 0, 1).v === 120, 'a hit under a feel: its offset, its level from 100 (120 accented)');
}
console.log(failures ? failures + ' FAILED' : 'all ok');
process.exit(failures ? 1 : 0);
