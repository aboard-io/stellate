// The cube library in SPL (docs/CUBE.md, "Cubes in SPL"; ui/spl/libraries/cube.spl, cube-frames.spl, cube-paths.spl),
// run through the app's host with the real commands: each function, and the song it leaves. A cube's frames in the
// song's own sets, an operator and an LFO playing one, places named and read, paths through it (moved, mirrored,
// reversed, stretched, from Euclid's rhythm) on the sound's paths, the operator and its axes driven by a path, an LFO
// and the chip's registers, WRAP, the rule and the origin; the same script the same song; RUN one undo step; a bad
// corner named; the lesson and the examples whole.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, D = window.S88D, U = window.S88State.U;
  const ui = path.join(__dirname, '..', '..', 'ui', 'spl');
  const run = async src => { U.spl.src = src; const r = await A.splRun(src); H.frames(1); return r; };
  const fresh = async () => { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); };
  const near = (a, b, e) => Math.abs(a - b) <= e;
  const tableOf = name => (M.song.tables || []).find(t => t && t.name === name);
  T['wave cube: add a row in either direction, read the corners and undo'] = async () => {
    await fresh();
    await C.exec('track.select', { t: 2 });
    // Start with a single row. The factory track is already a three-dimensional cube.
    const patch = D.initPatch();
    Object.assign(patch.ops[0], { type: 'TABLE', table: 'SAW' });
    assert((await C.run('sound.put', { sound: { patch } })).ok);
    const current = () => M.song.tracks[2].patch.ops[0].table;
    const start = JSON.stringify(M.song);
    for (const axis of ['Y', 'Z']) {
      const row = { k: 0, axis, row: 'SQUARE' };
      assert(C.when('cube.addRow', row));
      await C.exec('cube.addRow', row);
      const plane = tableOf(current()), before = JSON.stringify(M.song);
      assert.deepStrictEqual(plane.dims, axis === 'Y' ? [8, 2, 1] : [8, 1, 2]);
      for (const [i, name] of ['SAW', 'SQUARE'].entries())
        assert.deepStrictEqual(plane.frames.slice(i * 8, i * 8 + 8), D.tableSets(M.song).find(s => s.name === name).frames.map(f => D.frameToB64(f)));
      assert(!C.when('cube.addRow', row));
      const other = { k: 0, axis: axis === 'Y' ? 'Z' : 'Y', row: current() };
      assert(!C.when('cube.addRow', other));
      await C.exec('cube.addRow', { ...other, row: 'SAW' });
      const full = tableOf(current());
      assert.deepStrictEqual(full.dims, [8, 2, 2]);
      assert.deepStrictEqual(full.frames.slice(24), plane.frames.slice(0, 8));
      assert.deepStrictEqual(full.frames.slice(axis === 'Y' ? 8 : 16, axis === 'Y' ? 16 : 24), plane.frames.slice(8));
      V.undo(); assert.strictEqual(JSON.stringify(M.song), before);
      V.undo(); assert.strictEqual(JSON.stringify(M.song), start);
    }
  };
  // the whole library once: each function, and what it leaves
  const SCRIPT = [
    'use "cube"',
    'def growl(x, y, z)',
    '  return layer(noise_wave(z * 0.3, 7), fold(blend("sine", saw, x), y * 4))',
    'end',
    'track.select track=2',
    'sound.init',
    'let c = cube_as("GROWL", "wave", [4, 4, 2], growl)',
    'play_on(c, "A")',
    'mark(c, "low", [0, 0, 0])',
    'mark(c, "bite", [127, 64, 0])',
    'mark(c, "dirt", [64, 127, 127])',
    'say nearest(c, [100, 60, 10])',
    'say round(read(c, "low")[64] * 1000)',
    'let hook = path(["low", 1, "bite", "3 beats", [64, 127, 127], 0.5, {loop: "bite"}])',
    'drive(c, hook)',
    'say stretch_path(hook, 2)',
    'say slide_path(["low", 1, [10, 20, 30]], [5, 0, 0])',
    'drive(axis(c, "y"), by_lfo(2))',
    'drive(axis(c, "z"), chip_ticks(["low", "dirt", 30]))',
    'wrap(c, "x")',
    'rule(c, "step")',
    'origin_at(c, [10, -5, 0])',
    'say near(c)',
    'let slow = cube_as("SLOW", "lfo", [3], {"0": "sine", "1": "triangle", "2": curve("0 1 -1 0")})',
    'play_on(slow, "LFO 3")',
    'drive(slow, path([[0, 0, 0], 2, [127, 0, 0], 2]))',
    'say harmonics([1, 0, 0.5])[0]',
    'say euclid_walk(["a", "b"], 8, 3, 0)',
  ].join('\n');

  T['spl-cube: every function of the cube library, run through the app, and the song it leaves'] = async () => {
    const start = V.clone(M.song);
    try {
      await fresh(); const t = 2, P = () => M.song.tracks[t].patch;
      const r = await run(SCRIPT); assert(r.ok, 'line ' + r.line + ': ' + r.error);
      // the cube: 32 frames in the song's own sets, 4 x 4 x 2, the first a sine (noise 0 and no fold at z 0, y 0, x 0)
      const g = tableOf('GROWL'); assert(g && g.frames.length === 32 && g.dims.join() === '4,4,2', 'the set: ' + JSON.stringify(g && g.dims));
      // (the whole set scaled by one number when a frame goes past 1: the noise and the folds do)
      const f0 = D.b64ToFrame(g.frames[0]); assert(f0[64] > 0.5 && near(f0[0], 0, 0.02) && near(f0[192], -f0[64], 0.02) && near(f0[32] / f0[64], Math.SQRT1_2, 0.03), 'corner 0 0 0 is a sine: ' + f0[64]);
      const f1 = D.b64ToFrame(g.frames[3]); assert(near(f1[0], f0[64], 0.02) && near(f1[128], 0, 0.02) && near(f1[64], f0[64] / 2, 0.02), 'corner 3 0 0 is a saw, as loud: ' + f1[0]);
      assert.strictEqual(P().ops[0].type, 'TABLE'); assert.strictEqual(P().ops[0].table, 'GROWL', 'operator A plays it');
      // places and reads
      assert.strictEqual(r.out[0], 'bite', 'the named place nearest [100, 60, 10]');
      assert(near(+r.out[1] / 1000, D.b64ToFrame(g.frames[0])[64], 0.01), 'read at low: corner 0 0 0, as the song holds it: ' + r.out[1]);
      // the hook on path 1, the operator driven by it: legs a bar (sync 1 BAR), three beats (ms) and half a bar back
      const p0 = P().paths[0]; assert(p0 && p0.places.length === 3, 'a path of three places');
      assert.deepStrictEqual(p0.places.map(q => [q.x, q.y, q.z]), [[0, 0, 0], [127, 64, 0], [64, 127, 127]], 'its places, the names looked up');
      assert.deepStrictEqual(p0.places.map(q => q.sync), [4, 3, 0], 'half a bar back, a bar, and three beats in ms');
      assert.strictEqual(p0.places[2].time, Math.round(0.75 * 4 * 60000 / M.song.bpm), 'three beats at the tempo');
      assert.strictEqual(p0.loop, 1, 'the loop point at bite');
      assert.strictEqual(P().ops[0].drive, 1, 'operator A follows path 1');
      assert.strictEqual(r.out[2], '["low", 2, "bite", 1.5, [64, 127, 127], 1, {loop: "bite"}]', 'stretched: every time twice as long');
      assert.strictEqual(r.out[3], '[{at: "low", moves: [["slide", [5, 0, 0]]]}, 1, [15, 20, 30]]', 'slid: a list at once, a name when the cube is known');
      // one axis by an LFO, another by the chip's Z register
      const lr = P().mod.find(m => m.src === M.MOD_SRCS.indexOf('LFO 2') && m.dst === 'OP A TABLE Y');
      assert(lr && lr.amt === 100 && P().ops[0].posY === 0, 'LFO 2 moves Y, from 0: ' + JSON.stringify(lr));
      assert(P().chip && P().chip.cubeZ.v.join() === '0,127,30' && P().chip.cubeZ.loop === 0, 'the chip\'s Z register a tick a place: ' + JSON.stringify(P().chip && P().chip.cubeZ));
      // the player's settings
      const o = P().ops[0]; assert(o.wrapX === 1 && !o.wrapY && !o.wrapZ && o.rule === 1 && o.originX === 10 && o.originY === -5 && !o.originZ, 'WRAP X, STEP, the origin: ' + JSON.stringify(o));
      assert.strictEqual(r.out[4], 'low', 'near: the operator stands at its X and Y as set, the origin added');
      // the LFO cube: LFO 3 reads SLOW, path 2 moves its SHAPE
      const lf = P().lfo[2]; assert(lf.shape === 13 && lf.table === 'SLOW' && (lf.pos | 0) === 0, 'LFO 3 is a CUBE LFO on SLOW');
      assert.strictEqual(tableOf('SLOW').frames.length, 3); assert(!tableOf('SLOW').dims, 'a row of frames has no sides');
      assert(P().paths.length === 2 && P().paths[1].places.every(q => q.sync === 2), 'path 2, two bars a leg');
      assert(P().mod.some(m => m.src === M.PATH_SRC(1, 0) && m.dst === 'LFO 3 SHAPE' && m.amt === 100), 'PATH 2 X moves LFO 3\'s SHAPE');
      assert.strictEqual(r.out[5], '0', 'harmonics: sines, so 0 at the start');
      assert.strictEqual(r.out[6], '["a", "a", "a", "b", "b", "b", "a", "a"]', 'euclid_walk: on to the next place on each of three hits in eight');
    } finally { A.setSong(start); H.frames(1); }
  };
  T['spl-cube: a path is a value: delayed, joined, laid along a cube, recorded, wandered, followed and answered; saved to the song\'s library and read back'] = async () => {
    const start = V.clone(M.song);
    try {
      await fresh();
      const r = await run([
        'use "cube"',
        'track.select track=2',
        'sound.init',
        'let c = cube_as("TWO", "wave", [2, 2, 1], ["sine", "saw", "triangle", "square"])',
        'play_on(c, "A")',
        'mark(c, "low", [0, 0, 0])',
        'mark(c, "high", [127, 127, 0])',
        'let a = path(["low", 1, "high"])',
        'say delay_path(a, "250 ms")',
        'say then(a, path([0.5, [64, 64, 0]]))',
        'say along(c, a)',
        'let g = record([[0, 0, 0, 0], [40, 10, 0, 100], [90, 60, 0, 250], [127, 127, 0, 400]])',
        'say g',
        'say str(wander([64, 64, 64], 7)) == str(wander([64, 64, 64], 7))',
        'say len(wander([64, 64, 64], 7))',
        'say follow_path([[10, 0, 0], 1, [20, 0, 0]], [5, 0, 0])',
        'say follow_path([[10, 0, 0], 1, [20, 0, 0]], "1/4")',
        'say answer_path([[0, 0, 0], 1, [127, 100, 0]])',
        'say save_path("hook", along(c, a))',
        'say path_named("hook")',
        'drive(c, path_named("hook"))',
      ].join('\n'));
      assert(r.ok, 'line ' + r.line + ': ' + r.error);
      assert.strictEqual(r.out[0], '["low", "250 ms", "low", 1, "high"]', 'delay_path: a rest at the first place');
      assert.strictEqual(r.out[1], '["low", 1, "high", 0.5, [64, 64, 0]]', 'then: one path, the time between kept');
      assert(/^\[\[0, 0, 0\], "1 BAR", \[127, 127, 0\]\]$/.test(r.out[2]), 'along: the names as numbers, a bar a tempo division: ' + r.out[2]);
      assert(/^\[\[0, 0, 0\], "100 ms", \[40, 10, 0\], "150 ms", \[90, 60, 0\], "150 ms", \[127, 127, 0\], "\d+ ms", \{loop: 0, smooth: true\}\]$/.test(r.out[3]), 'record: the places, the ms between, looping: ' + r.out[3]);
      assert.strictEqual(r.out[4], 'true', 'wander: the same seed, the same walk'); assert.strictEqual(r.out[5], '18', 'nine places, eight times between, and its settings');
      assert.strictEqual(r.out[6], '[[15, 0, 0], 1, [25, 0, 0]]', 'follow_path by a move: slid');
      assert.strictEqual(r.out[7], '[[10, 0, 0], "1/4", [10, 0, 0], 1, [20, 0, 0]]', 'follow_path by a time: late');
      assert.strictEqual(r.out[8], '[[127, 27, 0], 1, [0, 127, 0]]', 'answer_path: back, the other way up');
      assert.strictEqual(r.out[9], 'HOOK', 'saved, as the library names it');
      const lib = (M.song.paths || []).find(p => p.name === 'HOOK'); assert(lib && lib.places.length === 2 && lib.places[1].x === 127 && lib.places[1].sync === 3, 'in the library: ' + JSON.stringify(lib));
      assert.strictEqual(r.out[10], '[[0, 0, 0], "1 BAR", [127, 127, 0]]', 'path_named: read back');
      assert.deepStrictEqual(M.song.tracks[2].patch.paths[0].places.map(q => q.x), [0, 127], 'a library path laid with drive');
      const no = await run('use "cube"\nsay path_named("nope")'); assert(!no.ok && /no path called NOPE/.test(no.error), no.error);
      const nm = await run('use "cube"\nsave_path("x", ["low", 1, [0, 0, 0]])'); assert(!nm.ok && /along/.test(nm.error), nm.error);
    } finally { A.setSong(start); H.frames(1); }
  };
  T['spl-cube: the same script gives the same song; RUN is one undo step; a bad corner is named; a path too long is refused'] = async () => {
    const start = V.clone(M.song);
    try {
      await fresh(); const before = JSON.stringify(M.song);
      const r1 = await run(SCRIPT); assert(r1.ok, r1.error); const one = JSON.stringify(M.song);
      V.undo(); H.frames(1); assert.strictEqual(JSON.stringify(M.song), before, 'one undo takes the whole run back');
      const r2 = await run(SCRIPT); assert(r2.ok, r2.error); assert.strictEqual(JSON.stringify(M.song), one, 'run again from the same song: the same song');
      assert.deepStrictEqual(r2.out, r1.out, 'and the same words');
      // run again over itself: the named sets are written over, not added to
      const sets = M.song.tables.length; const r3 = await run(SCRIPT); assert(r3.ok, r3.error); assert.strictEqual(M.song.tables.length, sets, 'cube_as writes over its own set');
      const bad = await run('use "cube"\ndef c(x, y, z)\n  if x > 0\n    return [1, 2]\n  end\n  return "sine"\nend\nlet q = cube("wave", [2, 1, 1], c)');
      assert(!bad.ok && /corner 1 0 0/.test(bad.error) && /256 numbers/.test(bad.error), 'the corner said: ' + bad.error);
      const nan = await run('use "cube"\ndef c(x, y, z)\n  let f = sine()\n  f[3] = "x"\n  return f\nend\nlet q = cube("wave", [1, 1, 2], c)');
      assert(!nan.ok && /corner 0 0 0: point 3/.test(nan.error), nan.error);
      const far = await run('use "cube"\nlet l = []\nrepeat 17\n  push(l, [0, 0, 0])\nend\nsay path(l)'); assert(!far.ok && /16/.test(far.error), far.error);
      const big = await run('use "cube"\nlet q = cube("wave", [9, 8, 1], "sine")'); assert(!big.ok && /holds 64/.test(big.error), big.error);
      const noPlace = await run('use "cube"\nlet q = cube_as("Q", "wave", [2], ["sine", "saw"])\nplay_on(q, "B")\ndrive(q, path(["nowhere", 1, [0, 0, 0]]))');
      assert(!noPlace.ok && /no place called nowhere in Q/.test(noPlace.error), noPlace.error);
      assert.strictEqual(M.song.tracks[U.track].patch.ops[1].table, 'Q', 'what ran before the error stays (an ordinary script keeps its partial edits)');
    } finally { A.setSong(start); H.frames(1); }
  };
  T['spl-cube: the cube lesson and the cube examples run whole and leave their cubes playing'] = async () => {
    const start = V.clone(M.song);
    // the editor's inspection (spelling, names, arguments) passes each file, without running it
    for (const at of ['libraries/cube', 'libraries/cube-frames', 'libraries/cube-paths', 'lessons/cube', 'examples/cube-growl', 'examples/cube-lfo', 'examples/cube-euclid']) {
      const check = A.splInspect(fs.readFileSync(path.join(ui, at + '.spl'), 'utf8')); assert(check.ok, at + ' line ' + check.line + ' ' + check.error);
    }
    try {
      const lesson = await run(fs.readFileSync(path.join(ui, 'lessons', 'cube.spl'), 'utf8')); assert(lesson.ok, 'lesson, line ' + lesson.line + ': ' + lesson.error);
      const p = M.song.tracks[2].patch;
      assert(tableOf('LESSON') && p.ops[0].table === 'LESSON' && p.chip && p.chip.cube.v.length === 16 && !p.ops[0].drive, 'the lesson ends on the chip\'s register: ' + JSON.stringify(p.chip && p.chip.cube));
      assert(lesson.out.some(s => /stands nearest grit\./.test(s)), 'near() in a sentence (the step before put it on the far corner): ' + lesson.out.join('|'));
      for (const name of ['cube-growl', 'cube-lfo', 'cube-euclid']) {
        const r = await run(fs.readFileSync(path.join(ui, 'examples', name + '.spl'), 'utf8')); assert(r.ok, name + ', line ' + r.line + ': ' + r.error);
        const q = M.song.tracks[2].patch; assert(q.paths && q.paths.length === 1, name + ': one path');
      }
      const q = M.song.tracks[2].patch; assert(q.ops[0].drive === 1 && q.paths[0].places.length === 10 && q.paths[0].loop === 0, 'cube-euclid: five hits, two places each, round and round');
    } finally { A.setSong(start); H.frames(1); }
  };
  T['spl-cube: the cube lesson at THE CONSOLE: a step at a time, each one undo step; a line typed there, one statement, one undo step'] = async () => {
    const start = V.clone(M.song), Doc = window.S88Doc, said = () => U.console.log.filter(e => e.k === 'err').map(e => e.s);
    const line = async l => { U.console.log.length = 0; const r = await A.consoleLine(l); H.frames(1); return r; };
    A.consoleReset();
    try {
      await line('lesson cube'); assert(A.lesson() && A.lesson().name === 'cube' && A.lesson().steps === 8 && !said().length, 'the lesson starts: ' + said().join('|'));
      for (let i = 1; i < 8; ++i) { const h = Doc.history.length; await line('lesson next'); assert(!said().length && A.lesson().at === i && Doc.history.length === h + (i === 2 || i === 7 ? 0 : 1), 'step ' + (i + 1) + ', one undo step (naming places and the last words change nothing): ' + said().join('|')); }
      // the lesson's names live on in the console: one more statement, one undo step
      const h = Doc.history.length, before = JSON.stringify(M.song.tracks[2].patch);
      await line('drive(c, path(["glass", "1/4", "hum", "1/4"]))'); assert(!said().length && Doc.history.length === h + 1 && M.song.tracks[2].patch.ops[0].drive === 1, 'drive at the console: ' + said().join('|'));
      V.undo(); H.frames(1); assert.strictEqual(JSON.stringify(M.song.tracks[2].patch), before, 'one undo takes the statement back, path and drive');
      await line('lesson stop');
    } finally { C.exec('transport.stop', {}); A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  return T;
};
