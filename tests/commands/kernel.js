// The kernel's tests: property tests of the ops (apply then invert is the identity, structural sharing, diff), the
// schema and its defaults (pure, idempotent, every demo song valid), the registry's lints, the transport's
// statechart, the state store, and the bugs of round 3 (floppy export, the arranger's wheel and clipping, raised
// buttons), the selection, lanes, inserts and presets. Each gets the booted harness H.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, K, V, U, D, L, P, G } = H;
  const O = window.S88Ops, S = window.S88Schema, E = window.S88Edits, Doc = window.S88Doc, C = window.S88C, X = window.S88Transport, St = window.S88State;
  const T = {};
  const R = path.join(__dirname, '../../ui/');
  const SONGS = fs.readdirSync(R + 'songs').filter(f => f.endsWith('.json') && f !== 'index.json');
  const prng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const json = x => JSON.stringify(x);
  const LO_SHEET = k => V.lo.SHEETS[k]({ kind: k });

  // ------------------------------------------------------------------ random ops on a document
  // a random place in doc: its path, and a valid op there (set a scalar like it, splice an array, move in an array)
  function randomOp(doc, r) {
    let path = [], node = doc;
    for (let depth = 0; depth < 12; ++depth) {
      const keys = Array.isArray(node) ? node.map((_, i) => i) : node && typeof node === 'object' ? Object.keys(node) : [];
      if (!keys.length || r() < (Array.isArray(node) ? 0.45 : 0.12)) break;
      const k = keys[Math.floor(r() * keys.length)]; path.push(k); node = node[k];
    }
    if (Array.isArray(node) && r() < 0.6) {
      const n = node.length, at = Math.floor(r() * (n + 1));
      if (r() < 0.5 && n >= 2) { const from = Math.floor(r() * (n - 1)), cnt = 1 + Math.floor(r() * Math.min(2, n - from - 1)), to = Math.floor(r() * (n - cnt + 1)); return O.move(path, from, cnt, to); }
      const nrm = Math.min(n - at, Math.floor(r() * 3)), items = n ? Array.from({ length: Math.floor(r() * 3) }, () => O.clone(node[Math.floor(r() * n)])) : [];
      return O.splice(path, at, nrm, items);
    }
    if (!path.length) return O.set(['name'], 'X' + Math.floor(r() * 100));
    const v = typeof node === 'number' ? node + Math.floor(r() * 7) - 3 : typeof node === 'string' ? node + 'X' : typeof node === 'boolean' ? !node : r() < 0.2 ? undefined : { new: Math.floor(r() * 9) };
    if (v === undefined && Array.isArray(O.get(doc, path.slice(0, -1)))) return O.set(path, 0);
    return O.set(path, v);
  }
  const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };

  T['ops: apply then invert is the identity, for random songs and random ops of every kind'] = async () => {
    const r = prng(88), kinds = { set: 0, splice: 0, move: 0 };
    for (const f of SONGS) {
      let doc = deepFreeze(S.readSong(fs.readFileSync(R + 'songs/' + f, 'utf8')));
      for (let k = 0; k < 120; ++k) {
        const op = randomOp(doc, r); kinds[op.op]++;
        const before = json(doc), next = O.apply(doc, op); // pure: doc is frozen, so a write would throw
        assert.strictEqual(json(doc), before, 'apply left the song alone');
        const back = O.apply(next, O.invert(doc, op));
        assert(O.equal(back, doc), f + ': invert(' + O.describe(op) + ') undoes it');
        doc = deepFreeze(next);
      }
    }
    assert(kinds.set > 100 && kinds.splice > 20 && kinds.move > 15, 'every kind tried: ' + json(kinds));
  };
  T['ops: structural sharing (what an op does not touch is the same object), diff then apply is the target'] = async () => {
    const r = prng(7), a = S.readSong(fs.readFileSync(R + 'songs/river.json', 'utf8'));
    const b = O.apply(a, O.set(['tracks', 1, 'patterns', 0, 'notes', 0, 'v'], 77));
    assert.strictEqual(b.tracks[0], a.tracks[0], 'track 0 shared'); assert.strictEqual(b.tracks[1].patch, a.tracks[1].patch, 'the patch shared'); assert.notStrictEqual(b.tracks[1], a.tracks[1], 'the spine copied');
    let c = a; for (let k = 0; k < 200; ++k) c = O.apply(c, randomOp(c, r));
    assert(O.equal(O.applyAll(a, O.diff(a, c)), c), 'diff(a, b) applied to a is b');
    const inv = O.invertAll(a, O.diff(a, c)); assert(O.equal(O.applyAll(c, inv), a), 'and its inverse takes it back');
  };
  T['schema: every demo song opens as valid version 5, purely and idempotently'] = async () => {
    for (const f of SONGS) {
      const raw = JSON.parse(fs.readFileSync(R + 'songs/' + f, 'utf8')), copy = json(raw);
      const s = S.readSong(raw);
      assert.strictEqual(json(raw), copy, f + ': readSong left its input alone');
      assert.deepStrictEqual(S.validate(s), [], f + ' is valid');
      assert.strictEqual(s.v, 5); assert(s.sections.length > 0 && s.scenes.length > 0, f + ': sections and scenes');
      assert.strictEqual(json(S.readSong(s)), json(s), f + ': reading twice is reading once');
    }
    // the schema's defaults are model.js's
    for (const [k, v] of Object.entries(M.patch({}))) { const n = S.patch.fields[k]; if (n && n.def !== undefined && typeof v !== 'object') assert.strictEqual(n.def, v, 'patch.' + k + ' default'); }
    for (const [k, v] of Object.entries(M.op({}))) { const n = S.op.fields[k]; if (n && n.def !== undefined && typeof v !== 'object' && k !== 'sample' && k !== 'engine') assert.strictEqual(n.def, v, 'op.' + k + ' default'); }
    // Model.h Op::engine and model.js SING_DEFAULTS both default to 6. Factory CUBE voices explicitly store 3.
    assert.strictEqual(M.op({}).engine, M.SUNG);
    assert.strictEqual(S.op.fields.engine.def, M.SUNG);
    assert.strictEqual(M.patch({ ops: [{ type: 'VOICE', engine: 3 }] }).ops[0].engine, 3);
  };
  T['schema: factory songs use current document and insert types'] = async () => {
    for (const f of SONGS) {
      const raw = JSON.parse(fs.readFileSync(R + 'songs/' + f, 'utf8'));
      assert.strictEqual(raw.v, S.VERSION, f);
      assert.deepStrictEqual(S.readRaw(raw), raw, f);
      S.forEachInsertChain(raw, (path, chain) => {
        for (const insert of chain) assert(M.INSERT_TYPES.some(x => x.name === insert.type), f + ' ' + path.join('.'));
      });
    }
  };
  T['schema: chord tokens preserve quality, inversion and bass'] = async () => {
    assert.deepStrictEqual(S.chordFromToken('iiø7', 4), { deg: 'ii', q: 'M7B5', inv: 0, beats: 4 });
    assert.deepStrictEqual(S.chordFromToken('V65', 8), { deg: 'V', q: '7', inv: 1, beats: 8 });
    assert.deepStrictEqual(S.chordFromToken('Bb/D', 4), { root: 'Bb', q: 'MAJ', inv: 0, bass: 'D', beats: 4 });
  };
  T['fold: a song folded into eight tracks comes out as the engine folds it (tests/fixtures/fold); a song of eight is left'] = async () => {
    const F = path.join(__dirname, '../fixtures/fold/'), sortk = x => Array.isArray(x) ? x.map(sortk) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortk(x[k])])) : x;
    const Fold = window.S88Fold;
    // The fold fixtures are songs shared with C++ tests/s88budget.cpp and still name retired pre-Lab effects.
    // Map only those retired effect names to current Labs when validating S.readSong(input), keeping exact Fold.cpp parity intact.
    /** @type {Record<string, string>} */
    const toLab = { 'TRANCE GATE': 'BEATLAB', HALL: 'VERBLAB', ROOM: 'VERBLAB', 'PING-PONG': 'DELAYLAB', ENSEMBLE: 'MODLAB' };
    const modernize = x => {
      const s = JSON.parse(JSON.stringify(x));
      for (const t of s.tracks || []) for (const ins of t.inserts || []) { const lab = toLab[ins.type]; if (lab) Object.assign(ins, M.insert({ type: lab, mix: ins.mix ?? 100 })); }
      for (const fx of s.buses.flatMap(b => b.inserts || [])) { const lab = toLab[fx.type]; if (lab) Object.assign(fx, { ...M.insert({ type: lab }), ret: fx.ret }); }
      return s;
    };
    for (const f of ['river11', 'euclid10']) {
      const input = JSON.parse(fs.readFileSync(F + f + '.json', 'utf8')), engine = JSON.parse(fs.readFileSync(F + f + '.folded.json', 'utf8'));
      const out = Fold.fold(input, 8);
      assert.strictEqual(out.tracks.length, 8, f + ': eight tracks');
      assert.deepStrictEqual(sortk(out), sortk(engine), f + ': the screen folds it as the engine does (src/stellate88/Fold.cpp)');
      const m = S.readSong(modernize(input)); assert.strictEqual(m.tracks.length, input.tracks.length, f + ': readSong folds none of them, sixteen fit'); assert.deepStrictEqual(S.validate(m), [], f + ': and it is a valid song');
      assert.deepStrictEqual(S.validate(S.readSong(Fold.fold(modernize(input), 8))), [], f + ': folded song is valid too');
      assert(Array.isArray(out.fold) && out.fold.length === input.tracks.length - 8, f + ': song.fold says what went where');
    }
    for (const f of SONGS) {
      const raw = JSON.parse(fs.readFileSync(R + 'songs/' + f, 'utf8'));
      const n = raw.tracks.filter(t => t.mode === 4).length + 8;
      if (f === 'spem-in-alium.json') {
        assert.strictEqual(raw.tracks.length, 16);
        assert.strictEqual(Fold.fold(raw, 16), raw, f + ': already fits sixteen');
        assert.strictEqual(Fold.fold(raw, n).tracks.length, 8, f + ': 16-part showcase folds to eight');
        continue;
      }
      assert(raw.tracks.length <= n, f + ': eight tracks at most, and its recordings');
      assert.strictEqual(Fold.fold(raw, n), raw, f + ': not folded');
    }
  };
  T['scene names: a new scene is named for what it does (tests/fixtures/names.json, the cases the engine passes too)'] = async () => {
    const N = window.S88Names, F = path.join(__dirname, '../fixtures/');
    const cases = JSON.parse(fs.readFileSync(F + 'names.json', 'utf8'));
    assert(cases.length >= 8, 'the cases');
    for (const c of cases) { const before = json(c.song); assert.deepStrictEqual(N.sceneNames(c.song, c.ids), c.want, c.about); assert.strictEqual(json(c.song), before, 'pure'); }
    // + SCENE and + SECTION name theirs; a new song's one scene is a LOOP
    const s = JSON.parse(json(M.song)), cap = E.captureScene(s, {}), sec = E.captureScene(s, { at: 1, bars: 4 });
    assert(!N.generic(cap[0].items[0].name) && !s.scenes.some(x => x.name === cap[0].items[0].name), '+ SCENE: ' + cap[0].items[0].name);
    assert(!N.generic(sec[0].items[0].name), '+ SECTION: ' + sec[0].items[0].name);
    assert.strictEqual(V.INIT.song().scenes[0].name, 'LOOP', 'a new song: LOOP');
    assert.strictEqual(N.nameFor(V.INIT.song(), V.INIT.song().scenes[0].pats), 'VERSE', 'a second scene of a new song (no notes yet): a VERSE');
  };
  // (the bridge's own track editors did this once, tested in tests/bridge.test.mjs; the kernel's edits are the only ones now)
  T['tracks: a duplicate plays where its original does; moved and removed, the scenes follow (os/doc/edits.js)'] = async () => {
    const start = json(M.song);
    while (M.song.tracks.length > 6) V.removeTrack(M.song.tracks.length - 1); // (room for one more)
    const n0 = M.song.tracks.length, col = t => json(M.song.scenes.map(sc => sc.pats[t])), widths = () => M.song.scenes.every(sc => sc.pats.length <= M.song.tracks.length);
    // track 2's column made its own (it rests in every other scene), so where it went can be seen
    assert(M.song.scenes.length >= 2, 'the song has scenes');
    assert(Doc.dispatch(M.song.scenes.map((sc, k) => O.set(['scenes', k, 'pats'], sc.pats.map((p, t) => t === 2 ? (k % 2 ? -1 : 0) : t === 3 ? (k % 2 ? 0 : -1) : p)))), 'track 2 set apart');
    const keys = col(2), name2 = M.song.tracks[2].name, other = col(3);
    assert(Doc.dispatch(E.duplicateTrack(M.song, 2), { label: 'DUPLICATE TRACK' }), 'duplicated');
    assert.strictEqual(M.song.tracks.length, n0 + 1);
    assert.strictEqual(col(3), keys, 'the copy plays where the original does'); assert.strictEqual(col(4), other, 'the next track moved along, its scenes with it');
    assert(Doc.dispatch(E.moveTrack(M.song, 3, 0), { label: 'MOVE TRACK' }), 'moved');
    assert(M.song.tracks[0].name.startsWith(name2.slice(0, 7)) && col(0) === keys && col(3) === keys, 'moved to the top: its scenes followed, the original in its place');
    assert(Doc.dispatch(E.removeTrack(M.song, 0), { label: 'REMOVE TRACK' }), 'removed');
    assert.strictEqual(M.song.tracks.length, n0); assert.strictEqual(M.song.tracks[2].name, name2);
    assert(col(2) === keys && col(3) === other && widths(), 'removed: the scenes lost its column and the rest are where they were');
    assert.deepStrictEqual(S.validate(M.song), []);
    V.setSong(start); H.frames(1);
  };
  T['schema: the store refuses an op the schema does not allow, and the song stays as it was'] = async () => {
    const before = json(M.song), n0 = Doc.errors.length, e0 = H.errors.length;
    assert.strictEqual(Doc.dispatch([O.set(['bpm'], 'fast')]), false, 'a word for a tempo');
    assert.strictEqual(Doc.dispatch([O.set(['tracks', 0, 'level'], 900)]), false, 'out of range');
    assert.strictEqual(Doc.dispatch([O.set(['tracks', 0, 'cur'], 40)]), false, 'a pattern that is not there');
    assert.strictEqual(json(M.song), before); assert.strictEqual(Doc.errors.length, n0 + 3); Doc.errors.length = n0; H.errors.length = e0; // (the refusals are logged)
  };
  T['the engine\'s edits come in as ops: the pattern playing, host automation (no undo step), recorded notes (one)'] = async () => {
    Doc.clearHistory(); const h0 = Doc.history.length;
    M.onEngineOps([O.set(['tracks', 0, 'level'], 55)]); assert.strictEqual(M.song.tracks[0].level, 55); assert.strictEqual(Doc.history.length, h0, 'automation is not an undo step');
    const eng = O.clone(M.song); eng.tracks[1].patterns[0].notes = eng.tracks[1].patterns[0].notes.concat([{ s: 15, n: 40, l: 1, v: 99 }]);
    M.onEngineSong(eng, 'RECORDED'); assert(M.song.tracks[1].patterns[0].notes.some(n => n.s === 15 && n.n === 40), 'recorded notes in');
    assert.strictEqual(Doc.history.length, h0 + 1); assert.strictEqual(Doc.history[h0].label, 'RECORDED');
    assert.strictEqual(M.song.v, 5, 'still version 5'); V.undo();
  };

  // ------------------------------------------------------------------ the registry
  // roadmap 6: needs as data (requires, from needs named once) and effects (writes); the when C.def makes from them
  /** @param {string} id @param {object} args */
  function exercise(id, args) {
    /** @type {string[]} */ const writes = C.info(id, args).writes;
    const last = () => Doc.history.at(-1), before = last();
    assert(C.exec(id, args), id);
    assert.notStrictEqual(last(), before, id);
    for (const { path } of last().ops) {
      assert(writes.some(w => w.split('.').every((k, i) => i < path.length && (k === '*' || k === String(path[i])))),
        id + ' did not declare ' + path.join('.'));
    }
  }
  /** @param {string} id */
  function generated(id) {
    const args = C.get(id).gen(C.ctx(), () => .35);
    assert(args, id);
    assert.deepEqual(C.checkArgs(id, args), []);
    assert(C.can(id, args), id + ' ' + C.whyNot(id, args));
    assert(C.exec(id, args), id);
    return args;
  }
  const fugue = { t: 1, p: 0, preset: 'fugue-4', live: true };
  Object.assign(T, {
    'section.split and cell.moveAll: declare the drawings and score that follow the bars'() {
      const s = M.initSong(1);
      s.sections[0].bars = 4;
      s.tracks[0].patterns[0].notes = [M.note({ s: 0, n: 60, l: 1, v: 90 })];
      s.tracks[0].chalk = { strokes: [], put: [0, 4] };
      s.tracks[0].stickies = [{ id: 'pump', amount: 31, bar: .5, beats: 5 }];
      s.score = { bars: [{ barIndex: 0 }] };
      Doc.load(s);
      exercise('section.split', { k: 0, at: 1 });
      Doc.undo();
      exercise('cell.moveAll', { list: [[0, 0]], by: 6 });
    },
    'stage: first size change declares the places it prepares'() {
      assert(!M.song.stage);
      exercise('stage.size', { value: 70 });
      assert(M.song.tracks.some((/** @type {{depth?: number}} */ t) => t.depth != null));
    },
    'transform: a live fugue declares its new voices and their removal'() {
      exercise('transform.apply', fugue);
      assert(M.song.transformLinks.length);
      exercise('transform.remove', { t: 1, p: 0, force: true });
      assert(!M.song.transformLinks.length);
    },
    'room.take: removing a seated subject declares its live links'() {
      assert(C.exec('transform.apply', fugue));
      assert(C.exec('stand.put', { t: 1, kind: 'speaker' }));
      exercise('room.take', { slot: 0 });
      assert(!M.song.transformLinks.length);
      assert.deepEqual(C.writeErrors, []);
    },
    'registry: generate a saved grid and assign machine and note transforms'() {
      assert(generated('grid.load').data.inserts.length);
      assert(generated('builder.transform').preset);
      assert(M.song.labs.builder.transform);
      generated('transform.apply');
      assert(M.song.transformLinks?.length || M.song.tracks.some((/** @type {{patterns: {transform?: object}[]}} */ t) => t.patterns.some(p => p.transform)));
    },
    'registry: generate a sequencer, bind it and print its traversal'() {
      generated('seq.add');
      const a = generated('seq.track');
      assert(a.track >= 0 || a.fresh);
      const count = () => M.song.tracks.reduce((/** @type {number} */ sum, /** @type {{patterns: object[]}} */ t) => sum + t.patterns.length, 0);
      const before = count();
      generated('seq.print');
      assert.equal(count(), before + 1);
    },
    'registry: generate scope controls for the panel and the Room'() {
      generated('scope.open');
      generated('scope.close');
      assert(C.exec('room.add', { kind: 'scope' }));
      for (const id of ['live', 'preset', 'source', 'set', 'hold', 'arm']) generated('scope.' + id);
    },
    'registry: macro commands explain why the song walk skips them'() {
      for (const id of ['start', 'stop', 'cancel', 'run', 'edit', 'key', 'remove']) {
        const spec = C.get('macro.' + id);
        assert(typeof spec.noGen === 'string' && spec.noGen.trim());
      }
    },
  });
  T['registry: a command\'s needs as data (requires) make its when; its writes are places in the song'] = async () => {
    const needs = new Map(C.needList().map(n => [n.name, n]));
    for (const n of ['track', 'drum', 'mono', 'notes', 'undo', 'redo', 'notes.sel', 'desk.bus', 'chords.chord']) assert(needs.has(n), 'a need called ' + n);
    for (const n of needs.values()) assert(typeof n.test === 'function' && n.says, n.name + ': a test and what it asks for, in words');
    const withReq = C.all().filter(c => c.requires);
    assert(withReq.length >= 80, withReq.length + ' commands with their needs as data');
    // the when made from them answers as the needs do, here and now, for what each command's gen draws
    let x = 11; const r = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648, ctx = C.ctx();
    for (const c of withReq) for (let i = 0; i < 4; ++i) {
      let a; try { a = c.gen ? c.gen(ctx, r) : {}; } catch (e) { a = null; } if (!a) continue;
      let want; try { want = c.requires.every(n => C.holds(n, ctx, a)) && (!c.whenOwn || !!c.whenOwn(ctx, a)); } catch (e) { want = false; }
      assert.strictEqual(C.when(c.id, a, ctx), want, c.id + ': its when is its needs');
    }
    // '!' negates; a drum need on a POLY track
    const t0 = U.track; V.selectTrack(M.song.tracks.findIndex(t => t.mode === 0));
    assert(C.holds('!drum', C.ctx()) && !C.holds('drum', C.ctx()), 'a POLY track: not drums');
    assert.deepStrictEqual(C.needsOf('pad.mute'), ['a pad of a DRUMS track, from 0 (t, pad)'], 'what pad.mute needs, in words');
    V.selectTrack(t0);
    assert.throws(() => C.holds('no.such.need', C.ctx()), /no need/);
    assert.throws(() => C.need('drum', () => true, 'again'), /two needs/);
    assert(C.all().filter(c => c.writes).length >= 30, 'commands that declare their effects');
  };
  T['registry: every command has a label, a tooltip, an icon (or why not), a way for the walk to run it; no two share a key'] = async () => {
    assert.deepStrictEqual(C.lint(), [], 'lint'); assert.deepStrictEqual(C.collisions(), [], 'key collisions');
    assert(C.all().length > 150, C.all().length + ' commands');
    for (const c of C.all()) assert(!/bake/i.test(c.id), 'no bake command: ' + c.id);
  };
  T['registry: every clickable thing on every page is a command (the hit-region layer is instrumented)'] = async () => {
    K.cmdless.clear();
    const states = [() => V.selectTrack(M.song.tracks.findIndex(t => t.mode === 3)), () => V.selectTrack(M.song.tracks.findIndex(t => t.mode === 0)), () => { V.selectTrack(M.song.tracks.findIndex(t => t.mode === 1)); U.roll.view = 1; }];
    for (const st of states) for (const p of V.pages) { st(); H.page(p.key); C.exec('sel.all'); H.frames(1); U.roll.sel = []; }
    U.roll.view = 0;
    assert.deepStrictEqual([...K.cmdless], [], 'regions that name no command');
  };

  // ------------------------------------------------------------------ the transport's statechart

  // ------------------------------------------------------------------ SCENE (Paul: "'Scene' doesn't do anything, it cuts out audio. I'd
  // expect it to play the current scene in a loop. And if I clicked on another scene it'd do that too.")
  T['arrange: preview follows pad clocks and hides shortened tails across a scroll'] = () => {
    const p={len:16,padSteps:[0,15,20],notes:[{s:0,n:0},{s:0,n:1},{s:17,n:2},{s:15,n:1},{s:16,n:7}]};
    const hits=[];
    window.S88App.arrangeParts.eachHit(p,true,14,34,(start,end,pitch,n)=>hits.push([n,start,end,pitch]));
    assert.deepStrictEqual(hits,[[0,16,17,0],[0,32,33,0],[1,15,16,.5],[1,30,31,.5],[2,17,18,1]]);
    const spans=[];
    window.S88App.arrangeParts.eachHit({len:12,notes:[{s:10,n:50,l:3},{s:12,n:51}]},false,12,24,
      (start,end)=>spans.push([start,end]));
    assert.deepStrictEqual(spans,[[12,13],[22,24]]);
  };

  // ------------------------------------------------------------------ bug: floppy export

  // ------------------------------------------------------------------ bug: ARRANGE's wheel and clipping

  // ------------------------------------------------------------------ bug: buttons rest raised

  // ------------------------------------------------------------------ SAMPLE: a click plays it

  // ------------------------------------------------------------------ NOTES: the selection
  T['notes: lane position follows the pattern pass and holds the final written step'] = () => {
    const A=window.S88App, play=A.playStep,state=M.trackState;
    const lane={vals:[0,45,-1,87,-1],play:'LOOP'};
    let step=0;
    try {
      M.trackState=[{pass:0}]; A.playStep=()=>step;
      const read=pass=>{M.trackState[0].pass=pass;return lane.vals.map((_,i)=>{step=i;return A.laneStep(0,lane);});};
      assert.deepStrictEqual(read(1),[0,1,2,3,4]);
      lane.play='PINGPONG';
      assert.deepStrictEqual(read(0),[0,1,2,3,4]);
      assert.deepStrictEqual(read(1),[4,3,2,1,0]);
      assert.deepStrictEqual(read(2),[0,1,2,3,4]);
      lane.play='ONCE';
      assert.deepStrictEqual(read(0),[0,1,2,3,4]);
      assert.deepStrictEqual(read(2),[3,3,3,3,3]);
      lane.vals.fill(-1); assert.strictEqual(A.laneStep(0,lane),null);
      lane.play='LOOP';lane.on=0;assert.strictEqual(A.laneStep(0,lane),null);
      assert.strictEqual(A.laneStep(0),step);
      step=null;lane.on=1;assert.strictEqual(A.laneStep(0,lane),null);
    } finally { A.playStep=play; M.trackState=state; }
  };
  T['notes: lanes: add one, draw it, a line, randomize (seeded) and humanize, velocity too; undo'] = async () => {
    H.page('notes'); const p = () => V.pattern(), n0 = p().lanes.length;
    C.exec('lane.add', { dst: 'CUTOFF' }); assert.strictEqual(p().lanes.length, n0 + 1); const j = n0;
    C.exec('lane.line', { j, s0: 0, v0: 0, s1: 15, v1: 127 }); assert.strictEqual(p().lanes[j].vals[0], 0); assert.strictEqual(p().lanes[j].vals[15], 127);
    C.exec('lane.randomize', { j, seed: 5 }); const a = p().lanes[j].vals.slice(); V.undo(); C.exec('lane.randomize', { j, seed: 5 }); assert.deepStrictEqual(p().lanes[j].vals, a, 'the same seed, the same values');
    C.exec('lane.humanize', { j, seed: 2, amount: 6 }); assert(p().lanes[j].vals.every((v, k) => Math.abs(v - a[k]) <= 6), 'a little drift');
    C.exec('lane.play', { j, v: 1 }); assert.strictEqual(p().lanes[j].play, 'ONCE');
    const v0 = p().notes.map(n => n.v); C.exec('sel.none'); C.exec('lane.randomize', { j: -1, seed: 9 }); assert.notDeepStrictEqual(p().notes.map(n => n.v), v0, 'velocity randomized');
    assert.deepStrictEqual(S.validate(M.song), []);
    while (p().lanes.length > n0) V.undo();
  };
  // ------------------------------------------------------------------ VOICE: the choir tuned, the characters (roadmap 14.2, 14.3)
  // THE THROAT (14.4): the tract as the engine says it sings (speechNow.area), drawn on the VOICE panel's third panel
  // (THROAT turns it from the vowel square); the tongue drawn where the area says
  // ------------------------------------------------------------------ NOTES: SUBs (section 19)
  // (the walk: a LOOP-length CCM song from COMPOSE, its drums one SUB over every step and pad; with the SUB tool its move
  // grip was the drum grid's own rect, two controls on one spot)
  T['arrange: count loops and partial patterns at each track division'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(1);
      C.exec('note.add',{notes:[{s:0,n:60,l:1}]});
      C.exec('pattern.length',{value:12});
      C.exec('section.bars',{k:0,bars:3});
      const line=()=>window.S88App.sceneGuide(M.song,0).line;
      for (const [value,n] of [2,4,8,3,6].entries()) {
        C.exec('track.div',{value});
        assert.strictEqual(line(),'This section plays BASS '+n+' times.');
      }
      C.exec('track.div',{value:1}); C.exec('section.bars',{k:0,bars:4});
      assert.strictEqual(line(),'BASS plays 5 loops + 4 steps.');
      C.exec('track.div',{value:0}); C.exec('section.bars',{k:0,bars:1});
      assert.strictEqual(line(),'BASS plays 8 of 12 steps.');
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['arrange: copy a scene, reuse a pattern and give just one repeat its own notes'] = async () => {
    H.page('arrange');
    const s = () => M.song, start = json(s()), t = 0, k = 0;
    C.exec('cell.set', { k, t, p: 0 });
    const base = json(s());
    C.exec('section.copy', { k });
    assert.notStrictEqual(s().sections[0].scene, s().sections[1].scene);
    assert.strictEqual(json(E.sceneOf(s(), 0).pats), json(E.sceneOf(s(), 1).pats));
    C.exec('cell.set', { k: 1, t, p: -1 });
    assert.strictEqual(E.sceneOf(s(), 0).pats[t], 0);
    assert(!C.when('cell.copyNotes', { k: 1, t }));
    V.undo(); V.undo(); assert.strictEqual(json(s()), base);
    C.exec('section.ghost', { k });
    const linked = json(s()), pi = s().tracks[t].patterns.length;
    C.exec('cell.copyNotes', { k, t });
    assert.strictEqual(U.page, 'notes');
    assert.strictEqual(s().tracks[t].cur, pi);
    assert.strictEqual(E.sceneOf(s(), 0).pats[t], pi);
    assert.strictEqual(E.sceneOf(s(), 1).pats[t], 0);
    M.onEngineOps([O.set(['tracks', t, 'cur'], 0)]);
    assert.strictEqual(s().tracks[t].cur, pi, 'playback must leave the copy under the pencil');
    const pats = s().tracks[t].patterns;
    assert.strictEqual(json(pats[pi].notes), json(pats[0].notes));
    assert.notStrictEqual(pats[pi].notes, pats[0].notes);
    assert.deepStrictEqual(S.validate(s()), []);
    V.undo(); assert.strictEqual(json(s()), linked);
    V.undo(); assert.strictEqual(json(s()), base);
    if (base !== start) V.undo();
    assert.strictEqual(json(s()), start);
  };
  T['arrange: sections and ghosts: duplicate as a ghost, edit a cell (the ghost follows), alone, unlink; undo'] = async () => {
    H.page('arrange'); const s = () => M.song, start = json(M.song);
    C.exec('section.ghost', { k: 0 }); assert.strictEqual(s().sections[1].scene, s().sections[0].scene, 'a ghost: the same scene'); assert(E.isGhost(s(), 1));
    C.exec('cell.set', { k: 1, t: 0, p: -1 }); assert.strictEqual(E.sceneOf(s(), 0).pats[0], -1, 'the scene changed, so the first follows');
    C.exec('cell.set', { k: 1, t: 0, p: 0, alone: true }); assert.notStrictEqual(s().sections[1].scene, s().sections[0].scene, 'alone: a new scene for that section');
    C.exec('section.ghost', { k: 0 }); C.exec('section.unlink', { k: 1 }); assert(!E.isGhost(s(), 1), 'unlinked');
    C.exec('section.bars', { k: 0, bars: 7 }); assert.strictEqual(s().sections[0].bars, 7);
    assert.deepStrictEqual(S.validate(M.song), []);
    while (json(M.song) !== start && Doc.canUndo()) V.undo(); assert.strictEqual(json(M.song), start, 'undo all the way');
  };

  // ------------------------------------------------------------------ MIX: three inserts, strips that do not stretch
  // (one order in both mixes: a line over the song or an operator's way out names a bus by its place. The levels go with the buses)
  T['mix: A/B keeps each bus its own level when the buses are moved, has one order in both, keeps the lit mix through undo, and detaches on a new song'] = async () => {
    const original = V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const ab = v => C.exec('mix.ab',{v});
      const level = (name,v) => window.S88App.editBy([O.set(['buses',M.song.buses.findIndex(b => b.name === name),'level'],v)],'Level');
      const chain = () => [U.mix.ab.cur,...M.song.buses.map(b => b.name+b.level)];
      for (const name of ['A','B','C']) C.exec('bus.add',{name});
      ['A','B','C'].forEach((name,i) => level(name,10*(i+1)));
      ab(1);
      level('A',90);
      C.exec('bus.move',{from:0,to:2});
      const b = [1,'B20','C30','A90'], a = [0,'B20','C30','A10'];
      assert.deepStrictEqual(chain(),b);
      ab(0); assert.deepStrictEqual(chain(),a);
      Doc.undo(); assert.deepStrictEqual(chain(),b);
      Doc.redo(); assert.deepStrictEqual(chain(),a);
      const h = Doc.history.length;
      Doc.begin();
      try { ab(1); C.exec('bus.move',{from:1,to:2}); ab(0); } finally { Doc.end(); }
      Doc.collapse(h,'Compare');
      const a2 = [0,'B20','A10','C30'];
      assert.deepStrictEqual(chain(),a2);
      Doc.undo(); assert.deepStrictEqual(chain(),a);
      Doc.redo(); assert.deepStrictEqual(chain(),a2);
      ab(1); assert.deepStrictEqual(chain(),[1,'B20','A90','C30']);
      C.exec('mix.abForget'); assert(!U.mix.ab);
      Doc.undo(); assert(!U.mix.ab);
      ab(0); Doc.load(original,{undoable:true}); assert(!U.mix.ab);
      ab(1); Doc.undo(); assert(!U.mix.ab);
      ab(0); Doc.load(original); assert(!U.mix.ab);
    } finally { Doc.load(original); }
  };

  T['undo: what a hand does is kept or cancelled whole, with undo, redo and what was recorded meanwhile left alone'] = () => {
    const original = V.clone(M.song), O = window.S88Ops, bpm = (v, how = {}) => Doc.dispatch([O.set(['bpm'], v)], { label: 'BPM', ...how });
    try {
      Doc.load(V.clone(original));
      for (let i = 0; i < 300; ++i) bpm(80 + i % 60); // (as many steps as are kept)
      bpm(150); Doc.undo();
      const song = json(M.song), undo = [...Doc.history], redo = [...Doc.future];
      const same = why => { assert.strictEqual(json(M.song), song, why); assert.deepStrictEqual(Doc.history, undo, why); assert.deepStrictEqual(Doc.future, redo, why); };
      let hand = Doc.provisional();
      for (let i = 0; i < 20; ++i) bpm(200 + i);
      hand.cancel(); hand.cancel(); same('twenty steps cancelled');
      Doc.provisional().cancel(); same('nothing done');
      Doc.provisional().keep(); same('nothing kept');

      hand = Doc.provisional(); bpm(222); hand.keep(); hand.cancel();
      assert.strictEqual(M.song.bpm, 222); assert.strictEqual(Doc.canRedo(), false);

      hand = Doc.provisional(); bpm(230); Doc.fromEngine([O.set(['name'], 'Recorded')], 'RECORDED'); bpm(231); hand.cancel();
      assert.strictEqual(M.song.bpm, 222); assert.strictEqual(M.song.name, 'Recorded');
      Doc.undo(); assert.notStrictEqual(M.song.name, 'Recorded'); assert.strictEqual(M.song.bpm, 222);

      hand = Doc.provisional(); bpm(90); Doc.load(V.clone(original)); hand.cancel();
      assert.strictEqual(json(M.song), json(original), 'another song is not touched');
    } finally { Doc.load(original); }
  };

  T['section.split: split chord, home, programs, transition and sticky survive in one undo'] = async () => {
    const s=O.clone(M.initSong(1)), I={deg:'I',q:'MAJ',beats:6}, V={...I,deg:'V'};
    s.progs=[{id:'p1',name:'P',chords:[I,V]}];
    s.scenes=[{id:'s1',name:'A',pats:[0],prog:'p1'}];
    s.sections=[{scene:'s1',bars:5,pc:[0],transition:{mode:'STUTTER',beat:12,beats:4}}];
    s.tracks[0].stickies=[{id:'pump',amount:31,bar:.5,beats:5}];
    Doc.load(s);
    const before=O.clone(M.song), cut={k:0,at:1};
    assert(C.when('section.split',cut),C.whyNot('section.split',cut));
    await C.exec('section.split',cut);
    const [a,b]=M.song.sections;
    assert.equal(a.bars,1);
    assert.deepEqual(a.pc,[0]); assert(!b.pc);
    assert(!a.transition); assert.equal(b.transition.beat,8);
    assert.deepEqual(M.song.tracks[0].stickies,s.tracks[0].stickies);
    assert.deepEqual(M.song.progs[1].home,I);
    assert.deepEqual(M.song.progs[1].chords,[{...I,beats:2},V,{...I,beats:4}]);
    assert.deepEqual(S.validate(M.song),[]);
    Doc.undo(); assert.deepEqual(M.song,before);
    const full=O.clone(before);
    while (full.progs.length<64) full.progs.push({...full.progs[0],id:'p'+(full.progs.length+1)});
    Doc.load(full);
    assert(!C.when('section.split',cut));
    assert.match(C.whyNot('section.split',cut),/64 progressions/);
    assert.match(C.whyNot('notation.repeat.set',{fromBar:1,toBar:1,times:2}),/64 progressions/);
    assert.match(C.whyNot('notation.bar.insert',{at:1}),/64 progressions/);
    assert.match(C.whyNot('notation.bar.remove',{at:1}),/64 progressions/);
    assert.deepEqual(M.song.sections,full.sections);
    Doc.load(before);
    await C.exec('notation.bar.insert',{at:1,count:1});
    assert.equal(M.song.progs.length,2);
    assert.equal(E.sceneOf(M.song,1).prog,E.sceneOf(M.song,2).prog);
  };
  T['section.remove: a section made with patterns of its own goes with them, and changes only what it says it may'] = () => {
    const C = window.S88C, start = V.clone(M.song), first = M.song.scenes.find(x => x.id === M.song.sections[0].scene), t = M.song.tracks.findIndex((x, i) => first.pats[i] >= 0 && x.patterns[first.pats[i]]), said = C.writeErrors.length;
    try {
      const n = M.song.sections.length, scenes = M.song.scenes.length, pats = M.song.tracks[t].patterns.length, was = V.clone(M.song.sections);
      assert(C.exec('section.own', { k: 0, tracks: [t] }) !== false); assert.strictEqual(M.song.tracks[t].patterns.length, pats + 1); assert.strictEqual(M.song.scenes.length, scenes + 1);
      assert(C.exec('section.remove', { k: 1, own: true }) !== false); assert.strictEqual(M.song.sections.length, n); assert.strictEqual(M.song.tracks[t].patterns.length, pats); assert.strictEqual(M.song.scenes.length, scenes); assert.deepStrictEqual(M.song.sections, was);
      assert.deepStrictEqual(C.writeErrors.slice(said), []);
    } finally { window.S88App.setSong(start); H.frames(1); }
  };
  T['a song that is refused: the one that was here stays, it is said why, and nothing says it was opened'] = async () => {
    const A = window.S88App, H0 = window.S88Host, say = H0.say, said = [], original = V.clone(M.song); H0.say = s => { said.push(String(s)); return say(s); };
    const bad = () => { const s = V.clone(M.song); s.name = 'BROKEN'; s.scenes.push({ ...s.scenes[0] }); return s; }; // (two scenes of one id)
    try {
      const was = JSON.stringify(M.song), steps = Doc.history.length, refused = () => { const n = Doc.errors.splice(0).length; assert(n, 'the kernel refused it'); assert.strictEqual(JSON.stringify(M.song), was); assert.strictEqual(Doc.history.length, steps); };
      assert.strictEqual(A.setSong(bad(), null, { label: 'OPEN' }), false); refused();
      assert.match(said.pop(), /^BROKEN cannot be opened: scenes\.\d+: the id .* twice/);
      assert.strictEqual(A.setSong(bad(), null, { quiet: true }), false); assert.strictEqual(said.length, 0); assert.match(A.songNo, /twice/); refused();
      assert.strictEqual(A.replaceSong(bad(), 'MIX IN'), false); refused();
      assert.strictEqual(A.setSong(V.clone(M.song)), true); Doc.undo();
    } finally { H0.say = say; Doc.errors.length = 0; H.errors.length = 0; Doc.load(original); }
  };

  T['insert.move: the effects of a group change places as those of a track do, and it is one step to undo'] = async () => {
    const original = V.clone(M.song), types = () => M.song.buses[0].inserts.map(x => x.type);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      C.exec('bus.add');
      for (const type of ['LIMITLAB', 'FUZZLAB', 'FILTERLAB']) C.exec('insert.add', { g: 0, type });
      assert.deepStrictEqual(types(), ['LIMITLAB', 'FUZZLAB', 'FILTERLAB']);
      const steps = Doc.history.length;
      assert.ok(C.when('insert.move', { g: 0, slot: 2, to: 0 }), 'it can');
      C.exec('insert.move', { g: 0, slot: 2, to: 0 });
      assert.deepStrictEqual(types(), ['FILTERLAB', 'LIMITLAB', 'FUZZLAB']);
      assert.strictEqual(Doc.history.length, steps + 1);
      Doc.undo();
      assert.deepStrictEqual(types(), ['LIMITLAB', 'FUZZLAB', 'FILTERLAB']);
      assert.ok(!C.when('insert.move', { g: 0, slot: 0, to: 3 }), 'not past the last');
    } finally { Doc.load(original); }
  };

  T['song.edit: a page\'s change to the song is made by the command that has it, and refused in words when none has'] = async () => {
    const A = window.S88App, M0 = window.S88, original = V.clone(M.song), ran = f => { const n = C.ran.length ? C.ran[C.ran.length - 1] : null; f(); const out = []; for (let i = C.ran.length - 1; i >= 0 && C.ran[i] !== n; --i) out.unshift(C.ran[i].id); return out; };
    try {
      await C.exec('song.init', {}, { confirmed: true });
      C.exec('song.edit', { ops: [O.set(['mix'], Object.assign(M0.MIX_DEFAULTS(), { eq: M0.EQ_DEFAULTS() }))] }); C.exec('insert.add', { t: 0, type: 'LIMITLAB' }); C.exec('bus.add', { type: 'VERBLAB' }); C.exec('bus.add', {});
      const keys = M.song.tracks.findIndex(x => x.mode < 2);
      const cases = [[['bpm'], 97, 'song.bpm'], [['master'], 71, 'song.master'], [['tracks', 0, 'level'], 33, 'track.level'], [['tracks', 0, 'pan'], -20, 'track.pan'], [['tracks', 0, 'mute'], 1, 'track.mute'], [['tracks', 0, 'solo'], 1, 'track.solo'], [['tracks', 0, 'sends', 1], 40, 'track.send'],
        [['tracks', 0, 'eq', 'mid2'], 90, 'track.eq'], [['tracks', 0, 'eq', 'top'], 60, 'track.eq'], [['tracks', 0, 'eq', 'on'], 0, 'track.eqOn'], [['tracks', 0, 'inserts', 0, 'p', 1], 61, 'insert.param'], [['tracks', 0, 'inserts', 0, 'mix'], 55, 'insert.mix'], [['tracks', 0, 'inserts', 0, 'on'], 0, 'insert.bypass'],
        [['mix', 'glue'], 12, 'mix.glue'], [['mix', 'bus'], 1, 'mix.bus'], [['mix', 'busThr'], -20, 'mix.busThr'], [['mix', 'busRatio'], 2.5, 'mix.busRatio'], [['mix', 'eq', 'top'], 30, 'mix.eq'], [['buses', 0, 'level'], 44, 'bus.level'], [['buses', 0, 'inserts', 0, 'p', 0], 22, 'insert.param'], [['tracks', keys, 'patch', 'cut'], 70, 'patch.value'], [['tracks', 0, 'decay'], 70, 'track.decay'], [['swing'], 60, 'song.swing']];
      for (const [path, v, id] of cases) { const h = Doc.history.length; assert.deepStrictEqual(ran(() => assert.strictEqual(A.editBy([O.set(path, v)], 'X'), true, path.join('.'))), [id], path.join('.')); assert.strictEqual(O.get(M.song, path), v, path.join('.')); assert.strictEqual(Doc.history.length, h + 1, 'one step: ' + path.join('.')); }
      // (a whole EQ has a command too)
      const eq = { ...M0.EQ_DEFAULTS(), top: 61 }; assert.deepStrictEqual(ran(() => A.editBy([O.set(['tracks', 1, 'eq'], eq)], 'EQ')), ['eq.set']); assert.strictEqual(M.song.tracks[1].eq.top, 61);
      const was = JSON.stringify(M.song), n = Doc.history.length, said = [], say = window.S88Host.say; window.S88Host.say = x => { said.push(x); };
      try { for (const op of [O.set(['tracks', 0, 'nothing'], 1), O.set(['tracks', M.song.tracks.findIndex(x => x.mode === 3), 'patch', 'cut'], 12), O.replaceSound(['tracks', 0, 'patch'], M.patch({}))]) assert.strictEqual(A.editBy([op], 'X'), false); } finally { window.S88Host.say = say; }
      assert.strictEqual(JSON.stringify(M.song), was); assert.strictEqual(Doc.history.length, n); assert.match(said[0], /tracks/);
    } finally { Doc.load(original); }
  };

  T['mix: A/B follows track moves, removals and copies with sidechains intact'] = async () => {
    const original = V.clone(M.song), A = window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const ab = v => C.exec('mix.ab',{v});
      const owners = t => [{t,slot:0},{t:t-1,pad:0,slot:0},{g:0,slot:0}];
      const keys = t => owners(t).map(a => A.insList(M.song,a)[0].key);
      C.exec('bus.add');
      for (const a of owners(1)) {
        const {slot,...owner} = a;
        C.exec('insert.add',{...owner,type:'LIMITLAB'});
        C.exec('insert.key',{...a,value:A.keyChoices(M.song,a).findIndex(q => q.key === 2)});
      }
      assert.deepStrictEqual(keys(1),[2,2,2]);
      const level = M.song.tracks[1].level;
      ab(1);
      Doc.dispatch([O.set(['tracks',1,'level'],37)]);
      Doc.dispatch(E.moveTrack(M.song,2,0));
      ab(0);
      assert.strictEqual(M.song.tracks[2].level,level);
      assert.deepStrictEqual(keys(2),[0,0,0]);
      Doc.dispatch(E.removeTrack(M.song,0));
      ab(1);
      assert.strictEqual(M.song.tracks[1].level,37);
      assert.deepStrictEqual(keys(1),[-1,-1,-1]);
      Doc.dispatch(E.duplicateTrack(M.song,0));
      ab(0);
      assert.strictEqual(M.song.tracks[2].level,level);
      Doc.undo(); Doc.undo();
      assert.strictEqual(M.song.tracks[1].level,37);
      Doc.redo(); Doc.redo();
      assert.strictEqual(M.song.tracks[2].level,level);
      Doc.undo(); C.exec('mix.abForget'); ab(1); Doc.undo();
      assert.strictEqual(U.mix.ab,null);
    } finally { Doc.load(original); }
  };

  T['presets: only what fits where you are; every factory kit loads its pads (8 to 16) with sounds that resolve'] = async () => {
    const drumT = M.song.tracks.findIndex(x => x.mode === 3), polyT = M.song.tracks.findIndex(x => x.mode === 0);
    const kit = V.presetPicker({ t: drumT }), pad = V.presetPicker({ t: drumT, pad: 0 }), poly = V.presetPicker({ t: polyT });
    assert.strictEqual(kit.for, 'kit'); assert(kit.items.length >= 18 && kit.items.every(i => i.rec.kit), 'kits only');
    assert.strictEqual(pad.for, 'pad'); assert(pad.items.length > 50 && pad.items.every(i => i.rec.patch), 'drum sounds for a pad');
    assert(poly.items.length > 100 && poly.items.every(i => i.rec.patch && !i.rec.kit), 'patches on a POLY track');
    for (const f of ['insert', 'fx', 'mangles', 'grooves']) assert(V.presetPicker({ for: f, t: drumT }).items.length > 0, f + ' (the factory files\' own shapes read)');
    for (const it of kit.items.filter(i => i.src === 'ROM')) {
      V.selectTrack(drumT); assert(C.exec('preset.load', { for: 'kit', t: drumT, name: it.name }), it.name);
      const k = M.song.tracks[drumT].kit; assert(k.length >= 8 && k.length <= 16, it.name + ': 8 to 16 pads');
      k.forEach((pd, i) => pd.ops.filter(o => o.type === 'SAMPLE').forEach(o => assert(D.groupOf(o), it.name + ' pad ' + (i + 1) + ': ' + o.sample + ' resolves')));
      const n0 = H.calls.length; for (let i = 0; i < 8; ++i) C.exec('drum.pad', { pad: i, tap: true });
      assert.strictEqual(H.calls.slice(n0).filter(c => c[0] === 'liveNoteOn').length, 8, 'each pad plays');
      V.undo();
    }
  };
  T['chords: a keyboard spells each chord member and names every quality'] = () => {
    const names=(root,q)=>M.chordKeys({root,q},M.song).map(x=>x.name).join(' ');
    assert.strictEqual(names('C','MIN'),'C Eb G');
    assert.strictEqual(names('F#','MAJ'),'F# A# C#');
    assert.strictEqual(names('Gb','MAJ7'),'Gb Bb Db F');
    assert.strictEqual(names('G','13'),'G B D F A E');
    assert.strictEqual(names('B','M7B5'),'B D F A');
    for (const q of M.CHORD_QUALITIES) {
      assert.notStrictEqual(window.S88Chords.qualityName(q),q);
      const ch={deg:'IV',q,inv:1,tr:2};
      const tones=M.chordKeys(ch,{key:2,scale:'MAJOR'});
      assert.deepStrictEqual(tones.map(t=>t.pc),M.CHORD_TONES[q].map(n=>(9+n)%12));
    }
  };
  T['chords: root and bass menus keep the spelling and pitch of fixed notes'] = () => {
    const ctx=C.ctx(), args={p:0,i:0}, H=window.S88Chords;
    const s={...ctx.s,key:0,scale:'MINOR',progs:[{...ctx.s.progs[0],chords:[]}]};
    const c={...ctx,s};
    assert.strictEqual(H.rootNames(s)[3],'Eb');
    for (const [root,pc] of [['Eb',3],['D#',3],['Bb',10],['B',11],['Cb',11],['E#',5]]) {
      s.progs[0].chords=[{root,bass:root,q:'MAJ',beats:4}];
      const r=C.get('chord.root'), b=C.get('chord.bass');
      assert.strictEqual(r.get(c,args),pc);
      assert.strictEqual(r.opts(c,args)[pc],root);
      assert.strictEqual(b.get(c,args),pc);
      assert.strictEqual(b.opts(c,args).find(o=>o.value===pc).label,root);
      const ops=C.get('prog.transpose').run(c,{p:0,d:1});
      assert.strictEqual(ops[0].value.root,H.ROOTS[(pc+1)%12]);
    }
  };
  T['chords: roll shapes fit every scale without changing the chosen root'] = () => {
    const H=window.S88Chords;
    for (const scale of M.SCALE_NAMES) for (let key=0;key<12;key++) {
      const song={key,scale}, steps=M.SCALES[scale];
      const triads=H.scaleTriads(song);
      for (const degree of steps) {
        const root=48+key+degree;
        for (const shape of ['TRIAD','SEVENTH','SUS','OPEN']) {
          const pitches=H.rollPitches(root,song,shape);
          if (steps.length===7) assert.deepStrictEqual(pitches,M.chordOf(root,song,shape));
          else if (shape==='TRIAD' || shape==='OPEN')
            assert.strictEqual(!!pitches.length,triads.some(ch=>H.rootPc(ch,song)===root%12));
          if (!pitches.length) continue;
          assert.strictEqual(pitches.length,shape==='SEVENTH'?4:3);
          assert.strictEqual(pitches[0],root);
          assert(pitches.every((n,i)=>M.inScale(n,song) && (!i || n>pitches[i-1])),JSON.stringify({song,root,shape,pitches}));
          if (shape==='OPEN') assert(pitches[2]-root>12);
        }
      }
    }
  };
  T['chords: scale triads agree with the keyboard in every key and scale'] = () => {
    const H=window.S88Chords;
    for (const scale of M.SCALE_NAMES) for (let key=0;key<12;key++) {
      const s={key,scale}, choices=H.scaleTriads(s);
      if (['MAJOR','MINOR','DORIAN','HARMONIC MIN'].includes(scale)) assert.strictEqual(choices.length,7);
      for (const c of choices) {
        const notes=M.chordKeys(c,s);
        assert.strictEqual(notes.length,3);
        assert(notes.every(n=>M.inScale(n.pc,s)),JSON.stringify({s,c,notes}));
      }
    }
  };
  T['chords: fifths spell major and relative minor, compare modes and inspect without editing'] = () => {
    const {fifths}=window.S88Chords, old={...U.chords}, start=json(M.song);
    const circle=fifths({key:2,scale:'DORIAN'});
    assert(circle.exact && circle.home==='D DORIAN');
    assert.deepStrictEqual(circle.pairs.map(p=>p.major).join(' '),'C G D A E B F# Db Ab Eb Bb F');
    assert.strictEqual(circle.pairs.map(p=>p.minor).join(' '),'Am Em Bm F#m C#m G#m D#m Bbm Fm Cm Gm Dm');
    assert.strictEqual(circle.pairs[6].notes.join(' '),'F# G# A# B C# D# E#');
    assert.strictEqual(fifths({key:5}).pairs[7].notes.join(' '),'Gb Ab Bb Cb Db Eb F');
    assert.strictEqual(fifths({key:3,scale:'MINOR'}).pairs[0].minor,'D#m');
    assert(!fifths({key:0,scale:'BLUES'}).exact);
    for (let key=0;key<12;key++) for (const scale of ['MAJOR','MINOR','MIXOLYDIAN','DORIAN','LYDIAN','PHRYGIAN']) {
      const {pairs,exact}=fifths({key,scale});
      assert(exact && M.SCALES[scale].every(n=>pairs[0].pitches.includes((key+n)%12)));
      pairs.forEach((p,i)=>{
        assert.strictEqual(p.pitches.filter(n=>pairs[(i+1)%12].pitches.includes(n)).length,6);
        assert.strictEqual(new Set(p.notes.map(n=>n[0])).size,7);
        p.notes.forEach((note,j)=>assert.strictEqual((12+'C D EF G A B'.indexOf(note[0])+(note[1]==='#'?1:note[1]==='b'?-1:0))%12,p.pitches[j]));
      });
    }
    try {
      assert.strictEqual(json(M.song),start);
    } finally { U.chords=old; }
  };
  T['mod: a path by its commands (docs/CUBE.md part two): add, places, loop and release points, PATH n X Y Z as sources, an operator driven, removed, undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3); V.selectTrack(t);
    const P = () => M.song.tracks[t].patch, before = JSON.stringify(P());
    assert(!C.can('path.remove', { n: 0 }) && C.can('path.add', {}), 'no path yet; one can be added');
    C.exec('path.add', {}); assert.strictEqual((P().paths || []).length, 1, 'a path');
    C.exec('path.set', { n: 0, places: [{ x: 0 }, { x: 127, y: 64, z: 10, time: 300 }, { x: 20, time: 100 }], rel: 1 });
    assert.deepStrictEqual(P().paths[0].places.map(q => q.x), [0, 127, 20], 'its places, from a script'); assert.strictEqual(P().paths[0].rel, 1, 'its release point');
    C.exec('path.place', { n: 0, i: 2, key: 'smooth', value: 1 }); C.exec('path.place', { n: 0, i: 1, key: 'time', value: 900 });
    assert(P().paths[0].places[2].smooth === 1 && P().paths[0].places[1].time === 900, 'a place set by its command');
    C.exec('path.point', { n: 0, key: 'loop', value: 0 }); assert.strictEqual(P().paths[0].loop, 0, 'a loop point');
    C.exec('path.addPlace', { n: 0, x: 50 }); assert.strictEqual(P().paths[0].places.length, 4, 'a place more');
    C.exec('path.removePlace', { n: 0, i: 0 }); assert(P().paths[0].places.length === 3 && P().paths[0].loop === -1 && P().paths[0].rel === 0, 'a place off: the points move with it (the loop was on it: gone)');
    assert.strictEqual(M.MOD_SRCS[M.PATH_SRC(0, 0)], 'PATH 1 X'); assert.strictEqual(M.MOD_SRCS[M.PATH_SRC(3, 2)], 'PATH 4 Z');
    // a walk as the engine's (Path.h): held at the release point, then on to the last
    const pth = P().paths[0], r = M.pathStart(pth); M.pathStep(r, pth, false, 2000); assert.strictEqual(r.at[0], pth.places[0].x, 'held on the release point');
    M.pathStep(r, pth, true, 5000); assert.strictEqual(r.at[0], pth.places[2].x, 'let go: on to the last');
    const k = P().ops.findIndex(o => o.type === 'TABLE'), kk = k >= 0 ? k : 0;
    C.exec('op.value', { k: kk, key: 'drive', value: 1 }); assert.strictEqual(P().ops[kk].drive, 1, 'an operator driven by path 1');
    C.exec('op.value', { k: kk, key: 'wrapX', value: 1 }); C.exec('op.value', { k: kk, key: 'originY', value: -30 }); C.exec('op.value', { k: kk, key: 'rule', value: 1 });
    assert(P().ops[kk].wrapX === 1 && P().ops[kk].originY === -30 && P().ops[kk].rule === 1, 'WRAP, ORIGIN and the read rule, each a setting');
    assert(M.destOf('OP A ORIGIN X') && M.destOf('OP D ORIGIN Z'), 'the origin is a destination');
    C.exec('path.remove', { n: 0 }); assert(!(P().paths || []).length && !P().ops[kk].drive, 'removed: nothing drives the operator');
    let undos = 0; while (JSON.stringify(P()) !== before && undos < 12) { V.undo(); ++undos; }
    assert.strictEqual(JSON.stringify(P()), before, 'undone (' + undos + ' steps), the sound is as it was');
  };
  // (for a demo: the page reads at a glance while it sings)
  // SMART MIX's EQ and inserts (17.3): their ops in the same one step, each change in the report with its reason,
  // one UNDO takes back the levels, the EQ and the inserts together
  // the mixer's own acts, as the Studio runs them: places kept, a parent that is missing made, one undo step each
  T['inserts: each has a place: the first empty one is filled, one taken out can leave its place'] = () => {
    const t = 1, I = () => (M.song.tracks[t].inserts || []).map(x => x.type); H.page('mix');
    Doc.dispatch([O.set(['tracks', t, 'inserts'], [])]);
    C.exec('insert.type', { t, slot: 1, value: 'FUZZLAB' }); assert.deepStrictEqual(I(), ['OFF', 'FUZZLAB'], 'an empty place takes a type');
    C.exec('insert.add', { t, type: 'LIMITLAB' }); assert.deepStrictEqual(I(), ['LIMITLAB', 'FUZZLAB'], 'the first empty place');
    const n = Doc.history.length; C.exec('insert.remove', { t, slot: 0, keep: true }); assert.deepStrictEqual(I(), ['OFF', 'FUZZLAB'], 'the other stays'); assert.strictEqual(Doc.history.length, n + 1);
    C.exec('insert.remove', { t, slot: 1, keep: true }); assert.deepStrictEqual(I(), []);
    for (let i = 0; i < 12; i++) assert(C.exec('insert.add', { t, type: 'FUZZLAB' }), 'never full');
    assert.strictEqual(I().length, 12);
    assert.strictEqual(C.exec('insert.add', { t, slot: 40, type: 'FUZZLAB' }), false, 'too far after the last'); assert(C.whyNot('insert.add', { t, slot: 40, type: 'FUZZLAB' }));
  };
  T['inserts: rack routing survives a script and a sixteenth effect never announces success'] = async () => {
    /** @param {Window} w @returns {asserts w is Window & {
     *   S88Host: { say(text: string): void }, S88SynthbookDesk: { close(): void },
     *   S88Hosts: { write(song: object, t: number): string, read(src: string): Promise<{data: object}> }
     * }} */
    function checkHosts(w) { assert('S88Host' in w && 'S88SynthbookDesk' in w && 'S88Hosts' in w); }
    const W = window;
    checkHosts(W);
    /** @type {string[]} */ const said = [];
    const t = 1, host = W.S88Host, say = host.say, start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      C.exec('track.select', { t });
      await C.exec('op.modular', { k: 0, name: 'eurorack-empty' });
      const def = V.modularModules().find((/** @type {{lib:string, fn:string}} */ m) => m.lib === 'euro-shapers' && m.fn === 'echo');
      const fill = (/** @type {number} */ n) => assert(Doc.dispatch([O.set(['tracks', t, 'inserts'], Array.from({length:n}, () => M.insert({type:'FUZZLAB'})))]));
      fill(3);
      assert(C.exec('grid.join', {t, from:0, to:1, kind:'highs', level:75}));
      const before = json(M.song);
      assert(await C.exec('rack.module', {def}));
      assert.equal(M.song.tracks[t].inserts[0].type, 'DELAYLAB');
      const hosts = W.S88Hosts, {data} = await hosts.read(hosts.write(M.song, t));
      assert(C.exec('instrument.put', {t:2, data}));
      assert.deepEqual(M.song.tracks[2].joins, M.song.tracks[t].joins);
      assert.equal(M.song.tracks[2].joins[0].kind, 'highs');
      Doc.undo(); Doc.undo(); assert.equal(json(M.song), before);
      fill(15);
      await C.exec('synthbook.page', {value:'rooms/plate', stay:true});
      const full = M.song, steps = Doc.history.length;
      host.say = s => said.push(s);
      for (const [id, args] of [['hand.use',{t}], ['synthbook.use',{t}], ['preset.load',{t,for:'insert',slot:15,name:'Short spring'}], ['rack.module',{def}]]) {
        assert.equal(await C.exec(id, args), false, id);
        assert.deepEqual(said.splice(0), ['The grid holds 15 effects.'], id);
        assert.strictEqual(M.song, full);
        assert.equal(Doc.history.length, steps);
      }
    } finally { host.say = say; W.S88SynthbookDesk.close(); Doc.load(start); }
  };
  // Up to 15 effects on a strip's 5x3 Lab grid (replaced the pre-grid unbounded 40-effect test), put in, saved and opened, moved, taken out, undone, and a 16th refused in plain words.
  for (const [where, at, path] of /** @type {[string, any, (s: any) => any][]} */ ([
    ['a track', { t: 1 }, s => s.tracks[1].inserts], ['a BUS', { g: 0 }, s => s.buses[0].inserts], ['the master', { g: -1 }, s => s.mix.inserts],
    ['a pad', { pad: 2 }, s => s.tracks[M.song.tracks.findIndex(x => x.mode === 3)].kit[2].strip.inserts]]))
    for (const n of [1, 3, 12, 15]) T['inserts: ' + n + ' on ' + where + ', saved and opened, moved, taken out and undone'] = () => {
      const d = M.song.tracks.findIndex(x => x.mode === 3), a = where === 'a pad' ? { t: d, ...at } : at;
      if (!M.song.buses?.length) C.exec('bus.add', {});
      Doc.dispatch([O.set(['tracks', 1, 'inserts'], []), O.set(['buses', 0, 'inserts'], []), O.set(['mix', 'inserts'], [])]);
      for (let i = 0; i < n; i++) assert(C.exec('insert.add', { ...a, type: i % 2 ? 'FUZZLAB' : 'LIMITLAB' }), 'the ' + (i + 1) + 'th');
      if (n === 15) {
        assert.strictEqual(C.exec('insert.add', { ...a, type: 'FUZZLAB' }), false, 'a 16th is refused');
        assert.match(C.whyNot('insert.add', { ...a, type: 'FUZZLAB' }), /15 effects/);
      }
      const row = () => path(M.song), last = n - 1; assert.strictEqual(row().length, n);
      assert(C.exec('insert.param', { ...a, slot: last, k: 1, value: 77 })); assert.strictEqual(row()[last].p[1], 77);
      assert.deepStrictEqual(S.validate(M.song), []);
      const kept = JSON.stringify(row()), opened = S.readSong(JSON.parse(JSON.stringify(M.song)));
      assert.deepStrictEqual(S.validate(opened), []); assert.strictEqual(JSON.stringify(path(opened)), kept, 'the same when it is opened');
      if (n > 1) {
        // (what moves the last one goes with it: a lane and a route, by its number whatever that is)
        if (where === 'a track') Doc.dispatch([O.set(['tracks', 1, 'patch', 'mod', 0], { src: 1, dst: 'INSERT ' + n + ' P2', amt: 30, via: 0 })]);
        assert(C.exec('insert.move', { ...a, slot: last, to: 0 })); assert.strictEqual(row()[0].p[1], 77);
        if (where === 'a track') assert.strictEqual(M.song.tracks[1].patch.mod[0].dst, 'INSERT 1 P2');
        Doc.undo(); assert.strictEqual(JSON.stringify(row()), kept, 'undone');
        if (where === 'a track') assert.strictEqual(M.song.tracks[1].patch.mod[0].dst, 'INSERT ' + n + ' P2');
      }
      assert(C.exec('insert.remove', { ...a, slot: 0 })); assert.strictEqual(row().length, n - 1); assert.deepStrictEqual(S.validate(M.song), []);
      Doc.undo(); assert.strictEqual(JSON.stringify(row()), kept, 'put back');
    };
  T['mix: a pad with no strip, a track with no EQ and a song with no mix take a change'] = () => {
    const t = M.song.tracks.findIndex(x => x.mode === 3), pad = 3, s = () => M.song;
    Doc.dispatch([O.set(['tracks', t, 'kit', pad, 'strip'], undefined), O.set(['tracks', 1, 'eq'], undefined), O.set(['mix'], undefined)]);
    C.exec('eq.set', { t, pad, eq: { on: 1, low: 80 } }); assert.strictEqual(s().tracks[t].kit[pad].strip.eq.low, 80);
    C.exec('insert.type', { t, pad, slot: 0, value: 'FUZZLAB' }); assert.strictEqual(s().tracks[t].kit[pad].strip.inserts[0].type, 'FUZZLAB');
    C.exec('eq.set', { t: 1, eq: { on: 1, high: 30 } }); assert.strictEqual(s().tracks[1].eq.high, 30);
    C.exec('eq.flat', { t: 1 }); assert.strictEqual(s().tracks[1].eq.high, M.EQ_DEFAULTS().high);
    C.exec('mix.tape', { value: 12 }); assert.strictEqual(s().mix.tape, 12);
    C.exec('eq.set', { eq: { on: 1, mid: 90 } }); assert.strictEqual(s().mix.eq.mid, 90);
    C.exec('mix.reset', {}); assert.strictEqual(s().mix.tape, M.MIX_DEFAULTS().tape); assert.strictEqual(s().master, 85);
  };
  T['mix: buses play into each other, and follow when one between is removed'] = () => {
    Doc.dispatch([O.set(['buses'], [])]); for (let i = 0; i < 3; i++) C.exec('bus.add', {});
    C.exec('bus.out', { g: 0, value: 3 }); C.exec('track.out', { t: 1, value: 3 });
    assert.strictEqual(C.exec('bus.out', { g: 2, value: 1 }), false, 'never back to the one that plays into it');
    C.exec('bus.remove', { g: 1 }); assert.strictEqual(M.song.buses[0].out, 2); assert.strictEqual(M.song.tracks[1].out, 2);
    Doc.dispatch([O.set(['buses'], [])]); C.exec('bus.studio', {}); assert.deepStrictEqual(M.song.buses.map(g => g.name), ['Drums', 'Bass', 'Music']);
  };
  T['mix: a bus by its effect\'s name; an aging is an insert of a track, or a bus'] = () => {
    const n = M.song.buses.length; C.exec('bus.add', { type: 'DELAYLAB' }); assert.deepStrictEqual([M.song.buses.length, M.song.buses[n].name, M.song.buses[n].inserts[0].type], [n + 1, 'Delaylab', 'DELAYLAB']);
    Doc.dispatch([O.set(['tracks', 1, 'inserts'], [])]); C.exec('mix.aging', { id: 'tape', t: 1 }); assert(M.song.tracks[1].inserts.length > 0);
    C.exec('mix.aging', { id: 'room' }); assert.strictEqual(M.song.buses[n + 1].inserts[0].type, 'VERBLAB');
  };
  T['inserts: a copy pushes those after it along, past the third too, with what addresses them'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, b = 2; V.selectTrack(a); H.page('mix');
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
    C.exec('insert.add', { t: b, type: 'FILTERLAB' }); C.exec('insert.add', { t: b, type: 'FUZZLAB' }); C.exec('insert.add', { t: a, type: 'MODLAB' });
    C.exec('insert.add', { t: b, type: 'BEATLAB' }); // (its third: a lane and a route are on it)
    H.write(s => {
      const tr = s.tracks[b], pb = tr.patterns[tr.cur]; pb.lanes = (pb.lanes || []).concat({ dst: 'INSERT 3 P1', vals: [10, 20], play: 'LOOP', on: 1 });
      tr.patch.mod = (tr.patch.mod || []).concat({ src: 1, dst: 'INSERT 3 MIX', amt: 20 });
    });
    C.exec('insert.copy', { t: a, slot: 0, toT: b, to: 0 }); assert.strictEqual(I(b).length, 4); assert.strictEqual(I(b)[0].type, 'MODLAB');
    const refs = M.song.tracks[b].patterns.flatMap(p => (p.lanes || []).map(l => l.dst)).concat((M.song.tracks[b].patch.mod || []).map(r => r.dst));
    assert(refs.includes('INSERT 4 P1') && refs.includes('INSERT 4 MIX'), refs.join(','));
    for (const d of refs) if (typeof d === 'string' && /^INSERT/.test(d)) assert(M.destOf(d), d + ' is a destination');
    assert.strictEqual(M.destOf('INSERT 0 P1'), null); assert.strictEqual(M.destOf('INSERT 9 P' + (M.INSERT_CAPACITY + 1)), null);
    V.undo(); assert.strictEqual(I(b).length, 3, 'undone');
    // (the stale lane taken out of the song as it is now: an undo replaces the pattern pb was)
    H.write(s => {
      const tr = s.tracks[b], live = tr.patterns[tr.cur];
      live.lanes = (live.lanes || []).filter(l => l.dst !== 'INSERT 3 P1'); tr.patch.mod = tr.patch.mod.filter(r => r.dst !== 'INSERT 3 MIX');
    });
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
  };

  // ------------------------------------------------------------------ the words (spec 21.x)
  // alternate tunings (2b.4): the Scala reader (cents and ratios, comments, a keyboard map over it); the song's
  // tuning on CHORDS, a track's own on SOUND (SONG by default), each valid in the schema and one undo
  const scala = opts=>H.eng('scala',[opts]);
  const readScale = text=>scala({format:'scl',text}).tuning ?? null;
  const readMap = (text,tuning)=>scala({format:'kbm',text,tuning}).tuning ?? null;
  const pitches = (tuning,key)=>scala({tuning,key}).notes;
  T['tunings: a keyboard map limits the retuned range and carries gaps across repeats'] = async () => {
    const scl = readScale('Test\n3\n100.0\n200.0\n300.0\n');
    const file='4\n60\n64\n60\n61\n440\n3\nx\n0\n1\n2\n';
    const map=readMap(file,scl);
    assert.deepStrictEqual(pitches(map).slice(59,66),[59,68,69,70,71,71,65]);
    assert.deepStrictEqual(map.map,[-1,0,1,2]);
    const before=json(M.song);
    C.exec('tuning.set',{where:'song',t:map});
    assert.deepStrictEqual(S.validate(M.song).filter(s=>s.includes('tuning')),[]);
    assert.deepStrictEqual(pitches(JSON.parse(json(M.song)).tuning),pitches(map));
    V.undo(); assert.strictEqual(json(M.song),before);
    const full=readMap('0\n0\n127\n60\n61\n440\n0\n',map);
    assert.strictEqual(pitches(full)[65],73);
    for (const bad of ['9999999999','257','-1','4.5','4junk'])
      assert.strictEqual(readMap(bad+file.slice(1),scl),null);
    for (const [from,to] of [['64','59'],['64','128'],['440','Infinity'],['440','0'],['x','unknown'],['x','256']])
      assert.strictEqual(readMap(file.replace(from,to),scl),null);
  };
  return T;
};
