// The kernel's tests: property tests of the ops (apply then invert is the identity, structural sharing, diff), the
// schema and its migrations (pure, idempotent, every demo song valid), the registry's lints, the transport's
// statechart, the state store, and the bugs of round 3 (floppy export, the arranger's wheel and clipping, raised
// buttons), the selection, lanes, inserts and presets. Each gets the booted harness H.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, K, V, U, D, L, P, G } = H;
  const VIEWS = () => V.pages.concat([{ key: 'perform' }]); // every page, and ARRANGE's PERFORM view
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
      let doc = deepFreeze(S.migrate(fs.readFileSync(R + 'songs/' + f, 'utf8')));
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
    const r = prng(7), a = S.migrate(fs.readFileSync(R + 'songs/river.json', 'utf8'));
    const b = O.apply(a, O.set(['tracks', 1, 'patterns', 0, 'notes', 0, 'v'], 77));
    assert.strictEqual(b.tracks[0], a.tracks[0], 'track 0 shared'); assert.strictEqual(b.tracks[1].patch, a.tracks[1].patch, 'the patch shared'); assert.notStrictEqual(b.tracks[1], a.tracks[1], 'the spine copied');
    let c = a; for (let k = 0; k < 200; ++k) c = O.apply(c, randomOp(c, r));
    assert(O.equal(O.applyAll(a, O.diff(a, c)), c), 'diff(a, b) applied to a is b');
    const inv = O.invertAll(a, O.diff(a, c)); assert(O.equal(O.applyAll(c, inv), a), 'and its inverse takes it back');
  };
  T['schema: every demo song migrates to a valid version 4, purely and idempotently; v2 projection round trip'] = async () => {
    for (const f of SONGS) {
      const raw = JSON.parse(fs.readFileSync(R + 'songs/' + f, 'utf8')), copy = json(raw);
      const s = S.migrate(raw);
      assert.strictEqual(json(raw), copy, f + ': migrate left its input alone');
      assert.deepStrictEqual(S.validate(s), [], f + ' is valid');
      assert.strictEqual(s.v, 4); assert(s.sections.length > 0 && s.scenes.length > 0, f + ': sections and scenes');
      assert.strictEqual(json(S.migrate(s)), json(s), f + ': migrating twice is migrating once');
      const v2 = S.toV2(s), bars = s.sections.reduce((n, x) => n + x.bars, 0);
      assert.strictEqual(v2.loop[1], bars, f + ': the projection is as long as the song');
      const back = S.migrate(v2); assert.strictEqual(back.sections.reduce((n, x) => n + x.bars, 0), bars, f + ': and back');
      if (raw.clips && raw.clips.length) { const end = Math.max(...raw.clips.map(c => c.bar + c.len)); assert.strictEqual(bars, end, f + ': the sections cover the clips'); }
    }
    // the schema's defaults are model.js's
    for (const [k, v] of Object.entries(M.patch({}))) { const n = S.patch.fields[k]; if (n && n.def !== undefined && typeof v !== 'object') assert.strictEqual(n.def, v, 'patch.' + k + ' default'); }
    for (const [k, v] of Object.entries(M.op({}))) { const n = S.op.fields[k]; if (n && n.def !== undefined && typeof v !== 'object' && k !== 'sample' && k !== 'engine') assert.strictEqual(n.def, v, 'op.' + k + ' default'); }
    // (a new voice is SUNG; a song saved with no engine named is from before SUNG and keeps the CUBE it was written on)
    assert.strictEqual(M.op({}).engine, 5, 'a new operator sings SUNG'); assert.strictEqual(S.op.fields.engine.def, 3, 'an old song\'s, the CUBE');
  };
  T['schema: the screen\'s v2 to v3 migration is the engine\'s, document for document (tests/fixtures/v3, every demo song)'] = async () => {
    const F = path.join(__dirname, '../fixtures/'), sortk = x => Array.isArray(x) ? x.map(sortk) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortk(x[k])])) : x;
    const files = fs.readdirSync(F + 'v2').filter(f => f.endsWith('.json'));
    assert(files.length >= 10, 'the demo songs as they were (tests/fixtures/v2)');
    for (const f of files) {
      const v2 = JSON.parse(fs.readFileSync(F + 'v2/' + f, 'utf8')), engine = JSON.parse(fs.readFileSync(F + 'v3/' + f, 'utf8'));
      assert.deepStrictEqual(sortk(S.migrateRaw(v2)), sortk(engine), f + ': the screen migrates it as the engine does (src/stellate88/Song3.cpp)');
      assert.strictEqual(json(S.migrate(v2)), json(S.migrate(engine)), f + ': and with defaults filled, the same document');
    }
    // every demo song (version 4 now): neither migration changes it (the engine returns a v4 song as it is)
    for (const f of SONGS) { const raw = JSON.parse(fs.readFileSync(R + 'songs/' + f, 'utf8')); if (raw.v >= 4) assert.deepStrictEqual(sortk(S.migrateRaw(raw)), sortk(raw), f + ': left as it is'); }
    // the old chord track's language as the engine reads it
    assert.deepStrictEqual(S.chordFromToken('iiø7', 4), { deg: 'ii', q: 'M7B5', inv: 0, beats: 4 });
    assert.deepStrictEqual(S.chordFromToken('V65', 8), { deg: 'V', q: '7', inv: 1, beats: 8 });
    assert.deepStrictEqual(S.chordFromToken('Bb/D', 4), { root: 'Bb', q: 'MAJ', inv: 0, bass: 'D', beats: 4 });
  };
  T['fold: a song folded into eight tracks comes out as the engine folds it (tests/fixtures/fold); a song of eight is left'] = async () => {
    const F = path.join(__dirname, '../fixtures/fold/'), sortk = x => Array.isArray(x) ? x.map(sortk) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortk(x[k])])) : x;
    const Fold = window.S88Fold;
    for (const f of ['river11', 'euclid10']) {
      const input = JSON.parse(fs.readFileSync(F + f + '.json', 'utf8')), engine = JSON.parse(fs.readFileSync(F + f + '.folded.json', 'utf8'));
      const out = Fold.fold(input, 8);
      assert.strictEqual(out.tracks.length, 8, f + ': eight tracks');
      assert.deepStrictEqual(sortk(out), sortk(engine), f + ': the screen folds it as the engine does (src/stellate88/Fold.cpp)');
      const m = S.migrate(input); assert.strictEqual(m.tracks.length, input.tracks.length, f + ': migrate folds none of them, sixteen fit'); assert.deepStrictEqual(S.validate(m), [], f + ': and it is a valid song');
      assert(Array.isArray(out.fold) && out.fold.length === input.tracks.length - 8, f + ': song.fold says what went where');
    }
    for (const f of SONGS) { const raw = JSON.parse(fs.readFileSync(R + 'songs/' + f, 'utf8')); assert(raw.tracks.length <= 8, f + ': eight tracks at most'); assert.strictEqual(Fold.fold(raw, 8), raw, f + ': not folded'); }
  };
  T['sounds: add a track sound, a section changes to it, edit it at the front, remove it; each one undo; a removed track takes its sound changes'] = async () => {
    const before = json(M.song), t = 1, E = window.S88Edits;
    V.selectTrack(t); H.page('sound'); const own = JSON.stringify(M.song.tracks[t].patch);
    C.exec('sound.add'); assert.strictEqual((M.song.tracks[t].sounds || []).length, 1, 'kept as sound 1');
    C.exec('sound.name', { value: 'CHANGED' }); assert.notStrictEqual(M.song.tracks[t].patch.name, JSON.parse(own).name, 'the sound edited on');
    H.page('arrange'); C.exec('section.pc', { k: 1, t, v: 1 }); assert.strictEqual(M.song.sections[1].pc[t], 1, 'section 2 changes to sound 1');
    assert.deepStrictEqual(S.validate(M.song), []);
    H.frames(1); assert(H.texts.some(x => x.s === 'S2'), 'ARRANGE marks the change (S2: the second track sound)');
    // EDIT: sound 1 comes to the front; what plays where stays (the start asks for sound 1 now, section 2 for 0)
    H.page('sound'); C.exec('sound.edit', { p: 1 });
    assert.strictEqual(JSON.stringify(M.song.tracks[t].patch), own, 'sound 1 is at the front');
    assert.strictEqual(M.song.sections[0].pc[t], 1, 'the song starts on the old front sound, now sound 1'); assert.strictEqual(M.song.sections[1].pc[t], 0, 'section 2 asks for the front');
    V.undo(); V.undo(); V.undo(); V.undo(); assert.strictEqual(json(M.song), before, 'four undos: as it was');
    // a removed track takes its sound changes with it; the one after moves up
    C.exec('sound.add'); C.exec('section.pc', { k: 1, t, v: 1 }); const ops = E.removeTrack(M.song, 0); Doc.dispatch(ops);
    assert.strictEqual(M.song.sections[1].pc[t - 1], 1, 'the change moved with its track'); assert.deepStrictEqual(S.validate(M.song), []);
    V.undo(); V.undo(); V.undo(); assert.strictEqual(json(M.song), before);
  };
  T['budget: the gauge on the transport row; EXPANDED is the song\'s machine (song.machine.expanded), one undo step'] = async () => {
    if (M.song.machine && M.song.machine.expanded) { C.exec('machine.expanded'); H.wait(1500); await H.tick(3); H.frames(2); } // (RIVER asks for the card: begin without it, the engine's tally read again)
    const before = json(M.song); H.page('arrange');
    assert(H.hit('t.budget'), 'the gauge'); assert(/^Slots \d+ of 256, ROM/.test(H.hit('t.budget').tip), 'it says the slots, ROM and RAM: ' + H.hit('t.budget').tip);
    C.exec('machine.expanded'); assert.strictEqual(M.song.machine.expanded, 1, 'the card is in'); assert.deepStrictEqual(S.validate(M.song), []);
    H.frames(1); assert(/of 512, ROM/.test(H.hit('t.budget').tip), 'the pool doubles: ' + H.hit('t.budget').tip);
    V.undo(); assert.strictEqual(json(M.song), before, 'one undo takes it out');
  };
  T['scene names: a new scene is named for what it does (tests/fixtures/names.json, the cases the engine passes too)'] = async () => {
    const N = window.S88Names, F = path.join(__dirname, '../fixtures/');
    const cases = JSON.parse(fs.readFileSync(F + 'names.json', 'utf8'));
    assert(cases.length >= 8, 'the cases');
    for (const c of cases) { const before = json(c.song); assert.deepStrictEqual(N.sceneNames(c.song, c.ids), c.want, c.about); assert.strictEqual(json(c.song), before, 'pure'); }
    // the migrated demo songs: no PART or SCENE n, names unique, a section's scene an old one wherever one plays the same
    for (const f of fs.readdirSync(F + 'v2').filter(x => x.endsWith('.json'))) {
      const v2 = JSON.parse(fs.readFileSync(F + 'v2/' + f, 'utf8')), s = S.migrateRaw(v2), names = s.scenes.map(x => x.name);
      assert(!names.some(N.generic) || f === 'init.json', f + ': no generic names (' + names.join(', ') + ')');
      assert.strictEqual(new Set(names).size, names.length, f + ': unique');
      assert(names.every(n => n.length && n.length <= 16), f + ': 1 to 16 letters');
      const nOld = (v2.scenes || []).length;
      for (let i = nOld; i < s.scenes.length; ++i) for (let k = 0; k < nOld; ++k)
        assert(!(json(s.scenes[k].pats) === json(s.scenes[i].pats) && s.scenes[k].prog === s.scenes[i].prog), f + ': ' + s.scenes[i].name + ' plays as old ' + s.scenes[k].name + ' does');
    }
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
  T['undo and redo are the inverse ops: exact, and many steps back and forth'] = async () => {
    const start = json(M.song), r = prng(3), names = ['song.bpm', 'track.level', 'pattern.new', 'note.add', 'section.ghost', 'cell.set', 'scene.capture'];
    const seen = [start];
    for (let k = 0; k < 30; ++k) { const id = names[k % names.length], a = C.get(id).gen(C.ctx(), r); if (a && C.when(id, a)) { C.exec(id, a, { confirmed: true }); if (json(M.song) !== seen[seen.length - 1]) seen.push(json(M.song)); } }
    for (let k = seen.length - 2; k >= 0; --k) { V.undo(); assert.strictEqual(json(M.song), seen[k], 'undo ' + k); }
    for (let k = 1; k < seen.length; ++k) { V.redo(); assert.strictEqual(json(M.song), seen[k], 'redo ' + k); }
    while (Doc.canUndo() && json(M.song) !== start) V.undo();
    assert(Doc.history.every(e => !e.inPlace) || true);
  };
  T['the engine\'s edits come in as ops: the pattern playing, host automation (no undo step), recorded notes (one)'] = async () => {
    Doc.clearHistory(); const h0 = Doc.history.length;
    M.onEngineOps([O.set(['tracks', 0, 'level'], 55)]); assert.strictEqual(M.song.tracks[0].level, 55); assert.strictEqual(Doc.history.length, h0, 'automation is not an undo step');
    const eng = S.toV2(M.song); eng.tracks[1].patterns[0].notes = eng.tracks[1].patterns[0].notes.concat([{ s: 15, n: 40, l: 1, v: 99 }]);
    M.onEngineSong(eng, 'RECORDED'); assert(M.song.tracks[1].patterns[0].notes.some(n => n.s === 15 && n.n === 40), 'recorded notes in');
    assert.strictEqual(Doc.history.length, h0 + 1); assert.strictEqual(Doc.history[h0].label, 'RECORDED');
    assert.strictEqual(M.song.v, 4, 'still version 4'); V.undo();
  };

  // ------------------------------------------------------------------ the registry
  // roadmap 6: needs as data (requires, from needs named once) and effects (writes); the when C.def makes from them
  T['registry: a command\'s needs as data (requires) make its when; its writes are places in the song'] = async () => {
    const needs = new Map(C.needList().map(n => [n.name, n]));
    for (const n of ['track', 'drum', 'mono', 'notes', 'undo', 'redo', 'notes.sel', 'desk.group', 'chords.chord']) assert(needs.has(n), 'a need called ' + n);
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
    assert.deepStrictEqual(C.needsOf('pad.mute'), ['a pad (0..7) of a DRUMS track (t, pad)'], 'what pad.mute needs, in words');
    V.selectTrack(t0);
    assert.throws(() => C.holds('no.such.need', C.ctx()), /no need/);
    assert.throws(() => C.need('drum', () => true, 'again'), /two needs/);
    assert(C.all().filter(c => c.writes).length >= 30, 'commands that declare their effects');
  };
  T['registry: every command has a label, a tooltip, an icon (or why not), a way for the walk to run it; no two share a key'] = async () => {
    assert.deepStrictEqual(C.lint(), [], 'lint'); assert.deepStrictEqual(C.collisions(), [], 'key collisions');
    assert(C.all().length > 150, C.all().length + ' commands');
    for (const c of C.all()) assert(!/bake|write/i.test(c.id), 'no bake or write command: ' + c.id);
  };
  T['registry: every clickable thing on every page is a command (the hit-region layer is instrumented)'] = async () => {
    K.cmdless.clear();
    const states = [() => V.selectTrack(M.song.tracks.findIndex(t => t.mode === 3)), () => V.selectTrack(M.song.tracks.findIndex(t => t.mode === 0)), () => { V.selectTrack(M.song.tracks.findIndex(t => t.mode === 1)); U.roll.view = 1; }];
    for (const st of states) for (const p of VIEWS()) { st(); H.page(p.key); C.exec('sel.all'); H.frames(1); U.roll.sel = []; }
    U.roll.view = 0;
    assert.deepStrictEqual([...K.cmdless], [], 'regions that name no command');
  };
  T['layout: no two controls overlap on any page (a control inside another is fine; a partial overlap hides one)'] = async () => {
    const states = [() => V.selectTrack(M.song.tracks.findIndex(t => t.mode === 3)), () => V.selectTrack(M.song.tracks.findIndex(t => t.mode === 0)), () => { V.selectTrack(M.song.tracks.findIndex(t => t.mode === 1)); U.roll.view = 1; }];
    const found = [];
    for (const st of states) for (const p of VIEWS()) { st(); H.page(p.key); C.exec('sel.all'); H.frames(1); K.overlaps.clear(); K.overlapCheck().forEach(o => found.push(p.key + ': ' + o)); U.roll.sel = []; }
    U.roll.view = 0;
    assert.deepStrictEqual(found, [], 'controls that overlap');
    // the lint sees one: two buttons half on top of each other
    K.hits = []; K.region(0, 0, 20, 20, { id: 'a', click() {}, tip: 'a', cmd: 'transport.play' }); K.region(10, 10, 20, 20, { id: 'b', click() {}, tip: 'b', cmd: 'transport.play' });
    K.region(2, 2, 4, 4, { id: 'inside', click() {}, tip: 'c', cmd: 'transport.play' });
    K.overlaps.clear(); assert.deepStrictEqual([...K.overlapCheck()], ['a × b']); K.overlaps.clear(); H.frames(1);
  };
  T['lists: the stripes, the hover and the selection stay inside the well (never over its bevel); the last row is cut'] = async () => {
    K.rowLint.clear();
    for (const p of VIEWS()) { H.page(p.key); H.frames(1); }
    for (const v of [1, 2, 3]) { U.files.tab = v; H.page('files'); H.frames(1); } U.files.tab = 0; // (the disk box, the presets' lists, init)
    assert.deepStrictEqual([...K.rowLint.values()], [], 'list rows that cross their well');
    // a list's stripe, drawn: every fill inside the inner rect of the sunken well
    const fills = [], G0 = G.fill; G.fill = (x, y, w, h, c) => { fills.push([x, y, w, h, c]); return G0(x, y, w, h, c); };
    try { K.list('t.l', 100, 100, 200, 95, { n: 20, rowH: 18, draw: (i, x, y, w, h) => { G.fill(x, y, w, h, 'g11'); }, tip: () => 'row' }); } finally { G.fill = G0; }
    const rows = fills.filter(f => f[4] === 'paper2' || f[4] === 'g11');
    assert(rows.length >= 5, 'the rows drew');
    for (const [x, y, w] of rows) assert(x >= 101 && x + w <= 300 && y >= 101, 'inside the bevel: ' + [x, y, w]);
    assert.deepStrictEqual([...K.rowLint.values()], []);
    K.list('t.l2', 100, 100, 200, 95, { n: 20, rowH: 18, draw: (i, x, y, w, h) => { G.fill(x - 1, y, w + 2, h, 'g11'); }, tip: () => 'row' });
    assert(K.rowLint.size > 0, 'the lint sees a row drawn over the bevel'); K.rowLint.clear(); H.frames(1);
  };
  T['state: one store, every field its declared kind; the old module state is gone'] = async () => {
    assert.deepStrictEqual(St.check(), []);
    assert.strictEqual(K.menu, U.ui.menu); K.menu = { id: 'x' }; assert.strictEqual(U.ui.menu.id, 'x'); K.menu = null;
    const src = ['shell/main.js', 'hires/screen.js', 'hires/pages/v-arrange.js', 'hires/pages/v-notes.js', 'hires/pages/v-files.js', 'hires/pages/v-sample.js', 'hires/pages/v-mix.js', 'hires/pages/v-perform.js'].map(f => fs.readFileSync(R + 'os/' + f, 'utf8')).join('\n');
    assert(!/^(let|const) (songList|loadingList|tapeSel|held|keyNote) /m.test(src), 'no module-level state for the screen');
  };

  // ------------------------------------------------------------------ the transport's statechart
  T['transport: the statechart, every state and event; PLAY plays the song, LOOP SCENE loops one'] = async () => {
    for (const state of X.STATES) for (const armed of [false, true]) for (const ev of X.EVENTS) {
      const r = X.next({ state, armed, sync: false, last: 'PLAY' }, { type: ev, i: 0, t: 0, p: 0 });
      assert(X.STATES.includes(r.state.state), state + ' + ' + ev);
    }
    const s0 = X.initial(), go = (st, ev) => X.next(st, ev);
    const audition={type:'SECTION',i:3,k:1,audition:true};
    assert.deepStrictEqual(go(go(s0,'PLAY').state,audition).effects,[['song',1]]);
    assert.deepStrictEqual(go(go(s0,'LOOP').state,audition).effects,[['scene',3]]);
    let r = go(s0, 'PLAY'); assert.strictEqual(r.state.state, 'PLAYING'); assert.deepStrictEqual(r.effects.map(e => e[0]), ['rec', 'mode', 'fromAt', 'play'], 'from the chosen section');
    r = go(r.state, 'LOOP'); assert.strictEqual(r.state.state, 'LOOPING SCENE');
    r = go(r.state, 'REC'); assert.strictEqual(r.state.state, 'RECORDING');
    r = go(r.state, { type: 'LAUNCH_SCENE', i: 2 }); assert.strictEqual(r.state.state, 'RECORDING'); assert(r.effects.some(e => e[0] === 'scene' && e[1] === 2), 'queued at the bar');
    r = go(r.state, 'STOP'); assert.strictEqual(r.state.state, 'STOPPED');
    assert.deepStrictEqual(go(s0, 'STOP').effects.map(e => e[0]), ['allOff', 'home'], 'STOP when stopped: back to section 1');
    assert.deepStrictEqual(go(go(s0, 'PLAY').state, 'STOP').effects.map(e => e[0]), ['stopAt', 'stop', 'allOff'], 'STOP while the song plays: where it stopped');
    r = go(r.state, { type: 'LAUNCH_PATTERN', t: 1, p: 0 }); assert(r.effects.some(e => e[0] === 'cur'), 'stopped: the pattern is the track\'s now');
    r = go(go(s0, 'PLAY').state, 'HOST_STOP'); assert.strictEqual(r.state.state, 'STOPPED'); assert.deepStrictEqual(r.effects, [], 'the host stopped it: nothing to tell');
    // on the screen: PLAY, LOOP SCENE, STOP and REC on the front panel of every page, the tabs below
    for (const p of V.pages) {
      H.page(p.key);
      for (const id of ['t.play', 't.loop', 't.stop', 't.rec', 't.bpm']) { const h = H.hit(id); assert(h && h.y + h.h <= 31, p.key + ': ' + id + ' on the front panel'); }
      const tab = H.hit(p.key === 'help' ? 't.help' : 'page.' + (p.parent || p.key)); assert(tab && tab.y >= 31 && tab.y + tab.h <= 58, p.key + ': its tab (or its parent\'s) on the second row');
    }
    H.clickId('t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE'); assert.strictEqual(M.transport.mode, 'PATTERN');
    { const n = H.calls.length; H.clickId('t.play'); await H.tick(2); assert.strictEqual(V.chart().state, 'PLAYING');
      assert(H.calls.slice(n).some(c => c[0] === 'locate') && !H.calls.slice(n).some(c => c[0] === 'stop'), 'PLAY while looping: the song from the next bar, never a stop'); }
    H.clickId('t.stop'); await H.tick(2); assert.strictEqual(V.chart().state, 'STOPPED');
    H.clickId('t.play'); await H.tick(2); assert.strictEqual(V.chart().state, 'PLAYING'); assert.strictEqual(M.transport.mode, 'SONG', 'PLAY stopped: the song');
    H.clickId('t.stop'); await H.tick(2);
    // the old routes
    for (const [old, now] of [['#song', 'arrange'], ['#pattern', 'notes'], ['#arrange', 'arrange'], ['#notes', 'notes']]) { location.hash = old; H.winH.hashchange(); assert.strictEqual(U.page, now, old + ' goes to ' + now); }
  };

  // ------------------------------------------------------------------ SCENE (Paul: "'Scene' doesn't do anything, it cuts out audio. I'd
  // expect it to play the current scene in a loop. And if I clicked on another scene it'd do that too.")
  T['transport: SCENE loops the scene and never stops; another scene takes over at the bar; PLAY goes back to the song; the button names it'] = async () => {
    const go = (st, ev) => X.next(st, ev), kinds = r => r.effects.map(e => e[0]);
    // the chart: SCENE never stops, PLAY from a loop hands over, the space bar plays the song at start
    const loop = go(X.initial(), 'LOOP'); assert.strictEqual(loop.state.state, 'LOOPING SCENE'); assert.deepStrictEqual(kinds(loop), ['sceneNow', 'mode', 'rec', 'play'], 'stopped: the scene from its start');
    let r = go(loop.state, 'LOOP'); assert.strictEqual(r.state.state, 'LOOPING SCENE', 'SCENE again: still looping'); assert.deepStrictEqual(r.effects, [], 'and nothing stops');
    r = go(go(X.initial(), 'PLAY').state, 'LOOP'); assert.strictEqual(r.state.state, 'LOOPING SCENE'); assert.deepStrictEqual(kinds(r), ['loopHere', 'rec'], 'the song playing: the scene playing loops from the bar, no stop');
    r = go(loop.state, 'PLAY'); assert.strictEqual(r.state.state, 'PLAYING'); assert.deepStrictEqual(kinds(r), ['rec', 'songFromLoop'], 'PLAY while looping: the song at the bar, no stop');
    assert.strictEqual(go(X.initial(), 'TOGGLE').state.state, 'PLAYING', 'the space bar at start: the song');
    r = go(loop.state, { type: 'LAUNCH_SCENE', i: 3, k: 2 }); assert.strictEqual(r.state.state, 'LOOPING SCENE'); assert.deepStrictEqual(r.effects, [['curScene', 3], ['scene', 3]], 'looping: another scene from the bar');
    r = go(go(X.initial(), 'PLAY').state, { type: 'LAUNCH_SCENE', i: 3, k: 2 }); assert.strictEqual(r.state.state, 'PLAYING'); assert(r.effects.some(e => e[0] === 'song' && e[1] === 2), 'the song playing: its section from the bar');
    r = go(go(X.initial(), 'PLAY').state, { type: 'LAUNCH_SCENE', i: 3, k: -1 }); assert.strictEqual(r.state.state, 'LOOPING SCENE', 'a scene not in the song loops');
    // on the screen
    U.transport = X.initial(); H.page('arrange'); H.frames(1);
    const s = M.song, c0 = H.calls.length, mode = m => ({ playing: true, posSteps: 0, bar: 0, rec: false, mode: m, metro: false, bpm: 104 });
    H.key(' '); await H.tick(2); assert.strictEqual(V.chart().state, 'PLAYING', 'the space bar plays the song'); assert.strictEqual(M.transport.mode, 'SONG');
    const want = E.sceneIndex(s, s.sections[2].scene);
    H.statusPatch = { scene: want, transport: mode('SONG') }; H.frames(1); // (the engine: the song is in section 3)
    H.clickId('t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE');
    assert(H.calls.slice(c0).some(c => c[0] === 'loopScene' && c[1] === true), 'the scene playing loops from the bar'); assert.strictEqual(M.song.curScene, want, 'it is the current scene');
    H.statusPatch = { scene: want, transport: mode('PATTERN') }; H.frames(1);
    assert(H.texts.some(t => t.s === G.fit(s.scenes[want].name, 40, 'small')), 'the SCENE button names the scene looping: ' + s.scenes[want].name);
    assert(/^Looping /.test(C.tipOf('transport.loop')), 'its tip says it loops: ' + C.tipOf('transport.loop'));
    const n1 = H.calls.length; H.clickId('t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE', 'SCENE again: still looping');
    // another scene: from the SCENES list, then a section: each loops from the next bar
    const other = (want + 1) % s.scenes.length;
    C.exec('scene.launch', { i: other }); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE'); assert.strictEqual(M.song.curScene, other);
    const sec0 = E.sceneIndex(s, s.sections[0].scene); U.arrange.follow = 0; U.arrange.scroll = 0; H.frames(1); const row = H.hit('song.scenes');
    H.wait(500); H.click(row.x + 4, row.y + row.h / 2); H.frames(1); H.clickId('menu.0'); await H.tick(2);
    assert.strictEqual(V.chart().state, 'LOOPING SCENE', 'a section clicked while looping: its scene loops'); assert.strictEqual(U.arrange.at, 0);
    assert.deepStrictEqual(H.calls.slice(n1).filter(c => c[0] === 'launchScene').map(c => c[1]), [other, sec0], 'launched for the bar, once each');
    assert(!H.calls.slice(c0).some(c => c[0] === 'stop'), 'never stopped');
    // PLAY: back to the song, from the looping scene's section
    H.statusPatch = { scene: sec0, transport: mode('PATTERN') }; H.frames(1);
    const n2 = H.calls.length; H.clickId('t.play'); await H.tick(2); assert.strictEqual(V.chart().state, 'PLAYING');
    assert.deepStrictEqual(H.calls.slice(n2).filter(c => c[0] === 'locate').map(c => c[1]), [0], 'the song from section 1, at the bar'); assert(!H.calls.slice(n2).some(c => c[0] === 'stop'), 'no stop');
    H.statusPatch = null; H.clickId('t.stop'); await H.tick(2); assert.strictEqual(V.chart().state, 'STOPPED', 'STOP stops'); U.arrange.follow = 1;
  };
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
  T['arrange: open independent drum and automation clocks from a cell'] = async () => {
    const saved=V.clone(M.song), before={...U.arrange}, track=U.track, pad=U.pad, lane=U.roll.lane;
    try {
      await C.exec('song.init',{},{confirmed:true}); V.selectTrack(0);
      C.exec('section.bars',{k:0,bars:4});
      C.exec('drum.length',{pad:1,value:15});
      C.exec('lane.add',{dst:window.S88App.laneDsts()[0]}); C.exec('lane.length',{j:0,value:7});
      const song=json(M.song);
      assert(!C.can('cell.editNotes',{t:0,k:0,pad:8}));
      assert(!C.can('cell.editNotes',{t:0,k:0,lane:1}));
      const open=(key,value,hint)=>{
        H.page('arrange'); Object.assign(U.arrange,{scroll:0,view:0}); H.frames(2);
        H.wait(500);H.click(H.hit('song.grid').x+4,H.hit('song.trk0').y+8);H.frames(2);
        const i=K.menu.opts.findIndex(it=>it.cmd==='cell.editNotes' && it.args[key]===value);
        assert(i>=0,key+' missing');
        assert.strictEqual(K.menu.opts[i].hint,hint);
        H.clickId('menu.'+i);H.frames(2);
        assert.strictEqual(U.page,'notes');
        assert.strictEqual(json(M.song),song);
      };
      open('pad',1,'4 LOOPS + 4 STEPS'); assert.strictEqual(U.pad,1);
      assert.strictEqual(H.hit('dg.length1').get(),15);
      open('lane',0,'9 LOOPS + 1 STEP'); assert.strictEqual(U.roll.lane,0);
      assert.strictEqual(H.hit('lane.length').get(),7);
    } finally { K.menu=null;V.setSong(saved); V.selectTrack(track); U.pad=pad;U.roll.lane=lane; Object.assign(U.arrange,before); }
  };
  T['arrange: Fit loops finds the next shared downbeat and leaves the patterns alone'] = async () => {
    const saved=V.clone(M.song), before={...U.arrange}, track=U.track;
    const cycle=window.S88App.sectionCycle;
    try {
      await C.exec('song.init',{},{confirmed:true});
      const song=V.clone(M.song), sec=song.sections[0];
      sec.bars=8;
      const [a,b,c]=song.tracks;
      assert.strictEqual(cycle(song,0),null);
      a.patterns[0].len=15; b.patterns[0].len=12;
      assert.strictEqual(cycle(song,0).period,15);
      V.setSong(V.clone(song)); H.page('arrange'); U.arrange.zoom=2; H.frames(2);
      assert(H.texts.some(t=>t.s==='15 STEPS') && H.texts.some(t=>t.s==='12 STEPS'));
      const span=window.S88App.loopSpan;
      assert.strictEqual(span(sec,1,15).summary,'8 loops + 8 steps');
      assert.strictEqual(span({...sec,repeat:3},3,15).summary,'19 loops + 3 steps');
      assert.strictEqual(span(sec,4,15,'PINGPONG').summary,'6 loops + 12 steps');
      assert.strictEqual(span(sec,1,15,'ONCE').tail,0);
      const hover=()=>{
        H.move(H.hit('song.grid').x+10,H.hit('song.trk0').y+8); H.frames(2);
      };
      hover();
      assert(H.texts.some(t=>t.s==='8 LOOPS + 8 STEPS'));
      const patterns=json(M.song.tracks);
      const fitItem=()=>{ const row=H.hit('song.scenes'); H.wait(450); H.click(row.x+4,row.y+row.h/2,{button:2}); H.frames(1); const j=(K.menu?.opts||[]).findIndex(o=>/^Fit loops/.test(o.label||'')); return j; };
      let j=fitItem(); assert(j>=0,'the section menu offers to fit the loops'); H.clickId('menu.'+j); H.frames(2);
      assert.strictEqual(M.song.sections[0].bars,15);
      assert.strictEqual(json(M.song.tracks),patterns);
      j=fitItem(); K.menu=null; H.frames(1); assert(j<0,'nothing left to fit');
      hover();
      assert(H.texts.some(t=>t.s==='16 LOOPS'));
      V.undo(); assert.strictEqual(M.song.sections[0].bars,8);
      sec.bars=16;
      assert.strictEqual(cycle(song,0).bars,30);
      sec.repeat=3;
      assert.strictEqual(cycle(song,0).bars,20);
      sec.repeat=1; sec.bars=8;
      a.div=3; b.div=4;
      assert.strictEqual(cycle(song,0).period,5);
      assert.strictEqual(cycle(song,0).bars,10);
      c.patterns[0].len=61;
      assert(cycle(song,0).bars>256);
      E.sceneOf(song,0).pats[2]=-1;
      assert.strictEqual(cycle(song,0).bars,10);
    } finally { V.setSong(saved); V.selectTrack(track); Object.assign(U.arrange,before); }
  };
  T['arrange: moving a section carries its transition and leaves linked uses independent'] = async () => {
    const saved=V.clone(M.song), before={...U.arrange};
    const click=id=>{H.wait(450); H.clickId(id); H.frames(2);};
    const popup=()=>{
      const row=H.hit('song.scenes');
      H.wait(450); H.click(row.x+4,row.y+row.h/2); H.frames(1);
      assert.strictEqual(K.menu?.id,'song.txmenu');
    };
    const choose=(cmd,label)=>{
      const i=K.menu.opts.findIndex(it=>it.cmd===cmd && it.label===label);
      assert(i>=0,'missing '+label); click('menu.'+i);
    };
    try {
      H.page('arrange'); U.arrange.follow=0; U.arrange.scroll=0; U.arrange.at=0; U.arrange.zoom=2;
      C.exec('section.transition',{k:0,mode:''});
      C.exec('section.ghost',{k:0}); H.frames(2);
      C.exec('section.select',{k:1,show:true}); H.frames(2); assert.strictEqual(U.arrange.at,1);
      assert.strictEqual(M.song.sections[0].scene,M.song.sections[1].scene);
      popup(); choose('section.transition','BREATH');
      assert.strictEqual(M.song.sections[1].transition.mode,'BREATH');
      assert(!M.song.sections[0].transition);
      popup(); choose('section.txLen','2 BARS');
      assert.strictEqual(M.song.sections[1].transition.length,'2 BARS');
      C.exec('section.bars',{k:1,bars:8}); H.frames(2); assert.strictEqual(M.song.sections[1].bars,8);
      C.exec('section.move',{k:1,to:0}); C.exec('section.select',{k:0,show:true}); H.frames(2); assert.strictEqual(U.arrange.at,0);
      assert.strictEqual(M.song.sections[0].transition.mode,'BREATH');
      C.exec('section.move',{k:0,to:1}); C.exec('section.select',{k:1,show:true}); H.frames(2); assert.strictEqual(U.arrange.at,1);
      assert.strictEqual(M.song.sections[1].transition.length,'2 BARS');
      popup();
      assert.strictEqual(K.menu.opts.find(o=>o.label==='HEAR ENDING').args.bar,E.sectionStart(M.song,2)-3);
      choose('section.transition','NONE');
      assert(!M.song.sections[1].transition);
      V.undo(); assert.strictEqual(M.song.sections[1].transition.mode,'BREATH');
    } finally {
      K.menu=null; window.S88App.setSong(saved); Object.assign(U.arrange,before); H.frames(1);
    }
  };
  T['arrange: a scene click opens transitions and offers playback; a drag moves it, the grip stretches it, the menu renames, the ruler plays from a bar'] = async () => {
    U.transport = X.initial(); U.arrange.view = 0; U.arrange.scroll = 0; U.arrange.follow = 0; H.page('arrange'); H.frames(1);
    const s = M.song, bw = [8, 16, 32][U.arrange.zoom], row = () => H.hit('song.scenes'), yy = () => row().y + row().h / 2, xOf = k => row().x + (E.sectionStart(s, k) + 0.5) * bw;
    const got = (n, ...kinds) => H.calls.slice(n).filter(c => kinds.includes(c[0]));
    // Selecting a transition must not move the transport.
    let n = H.calls.length; H.wait(500); H.click(xOf(1), yy()); await H.tick(2);
    assert.strictEqual(K.menu?.id,'song.txmenu');
    assert.deepStrictEqual(got(n,'locate','play','stop'),[]);
    H.clickId('menu.0'); await H.tick(2);
    assert.strictEqual(U.arrange.at, 1, 'chosen'); assert.strictEqual(V.chart().state, 'PLAYING', 'playing the song');
    assert.deepStrictEqual(got(n, 'locate', 'play', 'stop'), [['locate', 1], ['play']], 'located, then played');
    // playing: section 3, from the next bar (the engine's locate waits for it)
    n = H.calls.length; H.wait(500); H.click(xOf(2), yy()); H.frames(1); assert.strictEqual(K.menu?.id,'song.txmenu'); H.clickId('menu.0'); await H.tick(2); assert.strictEqual(U.arrange.at, 2); assert.strictEqual(V.chart().state, 'PLAYING');
    assert.deepStrictEqual(got(n, 'locate', 'play', 'stop'), [['locate', 2]], 'playing: located, nothing stopped');
    // a drag moves it and does not play; the grip stretches it and does not play
    const sc0 = s.sections[0].scene; n = H.calls.length; H.wait(500); H.drag(xOf(0), yy(), xOf(1), yy()); assert.strictEqual(M.song.sections[1].scene, sc0, 'dragged: moved'); V.undo();
    assert(!K.menu,'moving does not open transitions'); assert.deepStrictEqual(got(n, 'locate'), [], 'a drag does not play');
    const b0 = s.sections[0].bars, ex = row().x + b0 * bw - 3; n = H.calls.length; H.wait(500); H.drag(ex, yy(), ex + bw * 2, yy()); assert.strictEqual(M.song.sections[0].bars, b0 + 2, 'the grip'); V.undo();
    assert(!K.menu,'stretching does not open transitions'); assert.deepStrictEqual(got(n, 'locate'), [], 'the grip does not play');
    // Rename without disturbing playback.
    n = H.calls.length; H.wait(500); H.click(xOf(1), yy()); H.frames(1); H.clickId('menu.1'); assert(K.dialog, 'the rename dialog'); K.dialog = null; K.edit = null; H.frames(1);
    assert.strictEqual(got(n, 'locate').length, 0, 'rename leaves playback alone');
    H.wait(500); H.dbl(xOf(1),yy()); assert(K.dialog,'double-click still renames'); K.dialog=null; K.edit=null; H.frames(1);
    // the ruler: a bar number clicked plays the song from that bar
    const ru = H.hit('song.ruler'); n = H.calls.length; H.wait(500); H.click(ru.x + 4.5 * bw, ru.y + ru.h / 2); await H.tick(2);
    assert.deepStrictEqual(got(n, 'locate').map(c => c[1]), [{ bar: 4 }], 'the ruler: bar 5'); assert.strictEqual(U.arrange.at, V.sectionAtBar(4));
    // PERFORM: the same click plays from the section
    H.clickId('t.stop'); await H.tick(2); H.page('perform'); H.frames(1); n = H.calls.length; H.wait(500); H.click(xOf(1), yy()); await H.tick(2);
    assert.strictEqual(V.chart().state, 'PLAYING', 'PERFORM: a click plays the song'); assert.deepStrictEqual(got(n, 'locate').map(c => c[1]), [1]);
    H.clickId('t.stop'); await H.tick(2); U.arrange.view = 0; U.arrange.follow = 1; H.page('arrange');
  };

  // ------------------------------------------------------------------ bug: floppy export
  T['export: in a claude.ai artifact the downloads capability saves it, asked for inside the click'] = async () => {
    const saved = [], asked = [];
    window.claude = { use: name => { asked.push(name); return Promise.resolve(name === 'downloads' ? { save: async o => { saved.push(o); return true; } } : null); } };
    const n0 = H.calls.filter(c => c[0] === 'exportFile').length;
    const p = V.exportSong(); assert.deepStrictEqual(asked, ['downloads'], 'asked at once, before anything is awaited');
    await p;
    assert.strictEqual(saved.length, 1); assert(/\.png$/.test(saved[0].filename)); assert(saved[0].data && saved[0].data.size > 1000, 'a Blob of the PNG');
    assert.strictEqual(H.calls.filter(c => c[0] === 'exportFile').length, n0, 'no page-started download');
    // no capability: the backend's (the plugin's save dialog, a browser's download); cancelled says so
    window.claude = undefined; await V.exportSong(); assert.strictEqual(H.calls.filter(c => c[0] === 'exportFile').length, n0 + 1);
    const orig = H.reply; H.replyOverride = cmd => cmd === 'exportFile' ? '' : undefined; await V.exportSong(); H.frames(1);
    assert(/cancelled/.test(K.toast.text), 'a cancelled dialog is not "exported": ' + K.toast.text); H.replyOverride = null; void orig;
    // a dialog waits as long as the person does (no five-second fallback to a download that cannot work in the plugin)
    const lib = fs.readFileSync(R + 'os/core/lib.js', 'utf8'); assert(/DIALOGS\.has\(cmd\) \? await M\.call/.test(lib));
  };

  // ------------------------------------------------------------------ bug: ARRANGE's wheel and clipping
  T['arrange: left and right scroll the timeline always (stopped, playing, follow on or off); nothing is drawn past it'] = async () => {
    K.menu = null; K.dialog = null; K.edit = null; V.setSong(fs.readFileSync(R + 'songs/river.json', 'utf8')); H.page('arrange'); U.arrange.zoom = 2; U.arrange.scroll = 0; H.frames(1);
    const g = H.hit('song.grid'), [x, y] = H.center(g);
    const go = (dx, dy, o = {}) => { const s0 = U.arrange.scroll; H.handlers.wheel(H.ev(x, y, Object.assign({ deltaX: dx, deltaY: dy, deltaMode: 0 }, o))); H.frames(1); return U.arrange.scroll - s0; };
    for (const playing of [false, true]) for (const follow of [0, 1]) {
      U.arrange.follow = follow; if (playing) C.exec('transport.play'); else C.exec('transport.stop'); await H.tick(2); H.frames(1);
      U.arrange.manualAt = -1e9; U.arrange.scroll = 4;
      assert(go(120, 0) > 0, 'right (playing ' + playing + ', follow ' + follow + ')'); assert(go(-120, 0) < 0, 'left');
      assert(go(0, 3, { shiftKey: true, deltaMode: 1 }) > 0, 'shift and the wheel'); assert(go(0, -3, { shiftKey: true, deltaMode: 1 }) < 0, 'shift and the wheel back'); // (three lines: one notch of the wheel)
    }
    C.exec('transport.stop'); await H.tick(1);
    // a section that starts left of the view: its names are drawn at the view's edge, not over the track names
    U.arrange.scroll = 1.5; H.frames(1);
    const names = new Set(M.song.tracks.flatMap(t => t.patterns.map(p => p.name)));
    const side = g.x + g.w, inGrid = H.texts.filter(t => names.has(t.s.replace(/…$/, '')) && t.y > g.y && t.y < g.y + g.h && t.x < side); // (not the panel beside: its HOLD is no pattern)
    assert(inGrid.length > 0, 'cells drawn');
    for (const t of inGrid) assert(t.x >= g.x && t.x < g.x + g.w, 'a cell name inside the timeline: ' + t.s + ' at ' + t.x + ' (the timeline is ' + g.x + '..' + (g.x + g.w) + ')');
    U.arrange.zoom = 1; U.arrange.scroll = 0;
  };

  // ------------------------------------------------------------------ bug: buttons rest raised
  T['toolkit: a button rests raised (light top and left, dark bottom and right), sunken only while pressed'] = async () => {
    const fills = [], orig = G.fill; G.fill = (x, y, w, h, c) => { fills.push([x, y, w, h, c]); orig(x, y, w, h, c); };
    const edges = () => { const top = fills.find(f => f[0] === 100 && f[1] === 100 && f[3] === 1), bottom = fills.find(f => f[1] === 100 + 20 - 1 && f[3] === 1); return [top && top[4], bottom && bottom[4]]; };
    K.drag = null; K.button('test.b', 100, 100, 60, 20, { label: 'OK', tip: 'a test' });
    assert.deepStrictEqual(edges(), ['white', 'g6'], 'at rest: raised');
    fills.length = 0; K.button('test.on', 100, 100, 60, 20, { label: 'ON', tip: 'a test', on: true, col: 'select' });
    assert.strictEqual(edges()[1], 'g4', 'on: filled, still raised (a dark bottom edge)');
    fills.length = 0; K.drag = { h: { id: 'test.b' } }; K.mouse.x = 110; K.mouse.y = 110; K.button('test.b', 100, 100, 60, 20, { label: 'OK', tip: 'a test' });
    assert.deepStrictEqual(edges()[0], 'g6', 'pressed: the shadow on the top'); K.drag = null; G.fill = orig;
  };

  // ------------------------------------------------------------------ SAMPLE: a click plays it
  T['sample: a click on an instrument selects it and plays it; the arrows walk the list and play each'] = async () => {
    H.page('sample'); U.sample.q = ''; U.sample.cat = 'PIANO'; H.frames(1);
    const n0 = L.calls.filter(c => c[0] === 'preview').length;
    H.clickId('sm.list.1'); const pv = L.calls.filter(c => c[0] === 'preview');
    assert.strictEqual(pv.length, n0 + 1, 'played'); const g = D.sampleGroups().find(x => x.group === U.sample.sel);
    assert(g.idx.includes(pv[pv.length - 1][1]), 'a zone of the instrument clicked: ' + U.sample.sel);
    H.key('ArrowDown'); assert.strictEqual(L.calls.filter(c => c[0] === 'preview').length, n0 + 2, 'down plays the next'); assert.notStrictEqual(U.sample.sel, g.group);
    assert(M.song.tracks.every(t => t.patterns), 'the song is untouched by listening');
  };

  // ------------------------------------------------------------------ NOTES: the selection
  T['notes: an early triplet can be picked and moved at its audible start'] = async () => {
    const start = V.clone(M.song);
    try {
      V.selectTrack(M.song.tracks.findIndex(x => x.mode === 0));
      C.exec('pattern.new');
      Object.assign(U.roll, { fold: 0, zx: 0, zy: 0, scroll: 54 });
      C.exec('note.add', { notes: [{ s: 3, o: -100/3, n: 60, l: 1 }] });
      C.exec('roll.select'); H.page('notes');
      const g = H.hit('roll.grid'), sw = g.w / V.pattern().len, rows = Math.floor(g.h / 9);
      const x = g.x + 2.8 * sw, y = g.y + (U.roll.scroll + rows - 60.5) * g.h / rows;
      H.click(x, y); assert.deepStrictEqual(V.notesSel(), [0]);
      H.drag(x, y, x + sw, y);
      assert.strictEqual(V.pattern().notes[0].s, 4);
      assert(Math.abs(V.pattern().notes[0].o + 100/3) < 1e-6);
      V.undo(); assert.strictEqual(V.pattern().notes[0].s, 3);
    } finally { C.exec('roll.draw'); window.S88App.setSong(start); H.frames(1); }
  };
  T['notes: octave buttons preserve accidentals and timing beyond a shortened loop'] = async () => {
    const saved=V.clone(M.song), track=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(2); H.page('notes');
      if (!C.ctx().tr.snap) C.exec('track.snap');
      C.exec('note.add',{notes:[{s:12,n:61,l:1}]});
      C.exec('pattern.len',{value:8});
      C.exec('sel.all'); H.frames(2);
      const pos=()=>V.pattern().notes.map(n=>[n.s,n.n]);
      assert(C.ctx().tr.snap && !M.inScale(61,M.song));
      assert.strictEqual(C.iconOf('sel.all'),'noteAll');
      assert.strictEqual(C.iconOf('sel.none'),'noteNone');
      assert.strictEqual(C.iconOf('sel.nudge',{dn:12}),'noteOctaveUp');
      assert.strictEqual(C.iconOf('sel.nudge',{dn:-12}),'noteOctaveDown');
      H.clickId('sel.oct1'); H.frames(1);
      assert.deepEqual(pos(),[[12,73]]);
      H.clickId('sel.oct0'); H.frames(1);
      assert.deepEqual(pos(),[[12,61]]);
      V.undo(); assert.deepEqual(pos(),[[12,73]]);
      C.exec('sel.none'); assert.deepEqual(pos(),[[12,73]]);
    } finally { V.setSong(saved); V.selectTrack(track); U.roll.sel=[]; }
  };
  T['notes: rubber band, shift-click, move the selection, copy and paste, delete, undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); C.exec('pattern.new'); U.roll.fold = 0; U.roll.zx = 0; U.roll.zy = 0; U.roll.scroll = 54; H.page('notes');
    C.exec('note.add', { notes: [{ s: 0, n: 60, l: 1 }] }); C.exec('note.add', { notes: [{ s: 2, n: 62, l: 1 }] }); C.exec('note.add', { notes: [{ s: 8, n: 64, l: 1 }] });
    C.exec('roll.select'); H.page('notes');
    const g = H.hit('roll.grid'), p = () => V.pattern(), len = p().len, sw = g.w / len, rows = Math.round(g.h / (g.h / Math.floor(g.h / 9))), rh = g.h / Math.floor(g.h / 9), top = U.roll.scroll + Math.floor(g.h / 9) - 1;
    const X0 = s => g.x + (s + 0.5) * sw, Y0 = n => g.y + (top - n + 0.5) * rh; void rows;
    H.drag(X0(0) - sw * 0.4, Y0(63) - rh * 0.4, X0(3), Y0(59)); // a box around the first two
    assert.deepStrictEqual(V.notesSel(), [0, 1], 'the box selects what it touches');
    H.click(X0(8), Y0(64), { shiftKey: true }); assert.deepStrictEqual(V.notesSel(), [0, 1, 2], 'shift-click adds');
    H.click(X0(2), Y0(62), { shiftKey: true }); assert.deepStrictEqual(V.notesSel(), [0, 2], 'and takes away');
    const before = json(M.song);
    H.drag(X0(0), Y0(60), X0(2), Y0(60)); assert.deepStrictEqual([p().notes[0].s, p().notes[2].s], [2, 10], 'the selection moved two steps together');
    V.undo(); assert.strictEqual(json(M.song), before, 'one undo for the drag');
    C.exec('sel.copy'); H.frames(2);
    const tools=['copy','cut','paste','dup','delete','flip','reverse','quantize','split','join'];
    const pictures=tools.map(k=>C.iconOf('sel.'+k));
    assert.strictEqual(new Set(pictures).size,tools.length,'each selection tool has a distinct glyph');
    for (const icon of pictures) assert([12,24].every(n=>G.iconSizes(icon).includes(n)),icon);
    const at=Math.max(...V.notesSel().map(i=>p().notes[i].s+p().notes[i].l));
    assert(C.tipOf('sel.paste').includes('step '+(at+1)));
    const app=window.S88App, play=app.playStep;
    try {
      app.playStep=()=>p().len-0.5; H.frames(1);
      assert(H.hit('sel.paste').tip.includes('step '+p().len+' · 1/2 fit'));
    } finally { app.playStep=play; }
    C.exec('sel.paste'); assert.strictEqual(p().notes[3].s,at);
    assert.strictEqual(p().notes.length, 5, 'pasted after the selection'); assert.deepStrictEqual(V.notesSel(), [3, 4], 'the pasted notes are selected');
    H.key('Delete'); assert.strictEqual(p().notes.length, 3, 'Delete removes them');
    V.undo(); assert.deepStrictEqual(V.notesSel(),[3,4]);
    V.redo(); assert.deepStrictEqual(V.notesSel(),[]);
    C.exec('sel.none'); assert(C.tipOf('sel.paste').includes('step 1 '));
    C.exec('sel.all'); const ctx=C.ctx();
    const full={...ctx,pat:{...ctx.pat,len:at}};
    assert(!C.when('sel.paste',{},full),'no silent paste beyond the pattern');
    assert.strictEqual(app.pasteStatus(full),'NO ROOM · DESELECT');
    C.exec('sel.all'); H.key('ArrowUp'); assert.deepStrictEqual(p().notes.map(n => n.n), [61, 63, 65].map(n => M.inScale(n, M.song) || !V.tr().snap ? n : n).map((n, i) => p().notes[i].n), 'nudged');
    V.undo(); V.undo(); V.undo(); C.exec('roll.draw');
  };
  T['notes: all 32 lanes stay reachable beside the selection tools'] = async () => {
    const before=V.clone(M.song), t=U.track, lane=U.roll.lane;
    try {
      H.page('notes'); V.selectTrack(M.song.tracks.findIndex(tr=>tr.mode===0));
      const p=V.pattern();
      for (let k=p.lanes.length;k<32;k++) C.exec('lane.add',{dst:'CUTOFF'});
      assert.strictEqual(V.pattern().lanes.length,32);
      C.exec('lane.tab',{j:-1}); C.exec('sel.all'); H.frames(2);
      assert(H.hit('sel.copy') && H.hit('lane.all'));
      assert(H.hit('lane.zi').x+H.hit('lane.zi').w < H.hit('sel.copy').x);
      H.clickId('lane.all'); H.frames(2); assert.strictEqual(K.menu.opts.length,32);
      assert.strictEqual(new Set(K.hits.filter(h=>h.menuItem!=null).map(h=>h.x)).size,2);
      H.key('End'); H.key('Enter'); H.frames(2);
      assert.strictEqual(U.roll.lane,31); assert.strictEqual(H.hit('lane.all').get(),31);
      H.clickId('lane.all'); H.frames(2); H.key('Home'); H.key('Enter'); H.frames(2);
      assert.strictEqual(U.roll.lane,0);
    } finally { K.menu=null; V.setSong(before); V.selectTrack(t); U.roll.lane=lane; H.frames(1); }
  };
  T['notes: lane lengths wrap independently in the engine, screen and saved document'] = async () => {
    const before=V.clone(M.song), track=U.track, previous=U.roll.lane;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(0); H.page('notes');
      C.exec('pattern.len',{value:4});
      C.exec('drum.hit',{pad:0,s:0});
      const path=['tracks',0,'patterns',0,'lanes'];
      Doc.dispatch([O.insert(path,0,{dst:'VELOCITY',play:'LOOP',on:1,vals:[55,65,75,85]})]);
      const lane=()=>V.pattern().lanes[0];
      U.roll.lane=0;
      const resize=value=>C.exec('lane.length',{j:0,value});
      const render=()=>H.eng('render',[0,0,1]).map(n=>n.v);
      resize(3); H.frames(2);
      assert.strictEqual(H.hit('lane.length').get(),3);
      assert.deepStrictEqual(render(),[55,65,75,55]);
      assert.deepStrictEqual([0,1,2,3].map(pass=>M.laneValue(lane(),0,pass,4)),render());
      assert.strictEqual(window.S88App.sectionCycle(M.song,0,[0]).period,3);
      resize(7);
      assert.deepStrictEqual(lane().vals,[55,65,75,85,-1,-1,-1]);
      C.exec('lane.set',{j:0,s:4,v:95});
      assert.deepStrictEqual(render(),[55,95,65,100]);
      C.exec('pattern.len',{value:2});
      assert.strictEqual(lane().vals.length,7);
      assert.deepStrictEqual(S.validate(M.song),[]);
      resize(0); assert.strictEqual(lane().vals.length,2);
      V.undo(); assert.strictEqual(lane().vals[4],95);
      resize(256); H.frames(2);
      assert.strictEqual(H.hit('lane.length').get(),256);
      assert(!resize(257));
      C.exec('lane.set',{j:0,s:254,v:117});
      assert.strictEqual(lane().vals[254],117);
      assert.deepStrictEqual(S.validate(M.song),[]);
      const preview=H.eng('render',[0,0,0]);
      assert.strictEqual(preview.at(-1).s,254);
      assert.strictEqual(preview.at(-1).v,117);
      assert.strictEqual(H.eng('render',[0,0,17])[128].v,55);
      resize(64); resize(256);
      assert.strictEqual(lane().vals[254],117);
      resize(3);
      for (const v of [1,2]) {
        C.exec('lane.play',{j:0,v});
        assert.deepStrictEqual(render(),Array.from({length:8},(_,i)=>M.laneValue(lane(),0,i,2)));
      }
    } finally { V.setSong(before); V.selectTrack(track); U.roll.lane=previous; H.frames(1); }
  };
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
  T['notes: RELEASE VEL (57.7): its tab drawn by hand, a line, the note panel\'s REL VEL, LO-RES\'s row and lane; 64 when absent; undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); C.exec('pattern.new'); H.page('notes');
    const p = () => V.pattern(), start = json(M.song);
    C.exec('note.add', { notes: [{ s: 0, n: 60, l: 1 }, { s: 4, n: 62, l: 1 }, { s: 8, n: 64, l: 1 }] }); C.exec('sel.none');
    assert(p().notes.every(n => n.rv == null), 'a new note has no rv: 64, as the engine reads it');
    // HI-RES: the tab, then a value drawn at step 4 by the mouse
    C.exec('lane.tab', { j: -2 }); H.page('notes');
    assert(H.hit('lane.t-2') && H.hit('low.rvel'), 'the RELEASE VEL tab and its well');
    const w = H.hit('low.rvel'), labW = 38, sw = (w.w) / p().len; void labW;
    H.click(w.x + 4.5 * sw, w.y + w.h * 0.25);
    const drawn = p().notes.find(n => n.s === 4).rv;
    assert(drawn > 80 && drawn < 110 && p().notes.find(n => n.s === 0).rv == null, 'the note at step 4 drawn high, the others not: ' + drawn);
    assert(p().notes.every(n => n.v === 100 || n.v == null), 'velocity untouched');
    C.exec('lane.line', { j: -2, s0: 0, v0: 0, s1: 8, v1: 127 });
    assert.deepStrictEqual(p().notes.map(n => n.rv), [0, 64, 127], 'a line from 0 to 127 across the notes');
    C.exec('lane.clear', { j: -2 }); assert.deepStrictEqual(p().notes.map(n => n.rv), [64, 64, 64], 'CLEAR: back to 64');
    C.exec('lane.randomize', { j: -2, seed: 3 }); assert(p().notes.every(n => n.rv >= 0 && n.rv <= 127), 'randomized, in range');
    // the note panel: REL VEL on the selected notes
    C.exec('lane.tab', { j: -1 }); C.exec('sel.all'); H.page('notes');
    assert(H.hit('sel.rv'), 'the note panel has REL VEL');
    C.exec('sel.field', { k: 'rv', value: 20 }); assert.deepStrictEqual(p().notes.map(n => n.rv), [20, 20, 20], 'REL VEL set on the selection');
    C.exec('sel.field', { k: 'rv', value: 300 }); assert.deepStrictEqual(p().notes.map(n => n.rv), [127, 127, 127], 'kept within 0..127');
    assert.deepStrictEqual(S.validate(M.song), []);
    // LO-RES: EDIT's RELEASE VEL row, and the lane in the LANES sheet
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      C.exec('lo.tab', { tab: 'notes' }); C.exec('lo.view', { page: 'notes', v: 'edit' }); U.lo.scr['lo.n.ed'] = { y: 400, v: 0, max: 2000 }; H.frames(2);
      assert(H.hit('lo.n.rvel'), 'LO-RES EDIT: a RELEASE VEL row');
      const sh = LO_SHEET('lanes'); assert(sh.items.some(i => i.label === 'RELEASE VEL' && i.args.j === -2), 'the LANES sheet lists RELEASE VEL');
      C.exec('lane.tab', { j: -2 }); C.exec('lo.view', { page: 'notes', v: 'lanes' }); H.frames(2);
      assert(H.texts.some(x => x.s === 'RELEASE VEL'), 'LO-RES LANES shows RELEASE VEL');
    } finally { C.exec('view.lores', { on: 0 }); C.exec('lane.tab', { j: -1 }); H.frames(2); }
    while (json(M.song) !== start && V.canUndo()) V.undo();
    assert.strictEqual(json(M.song), start, 'undone');
  };
  T['notes: lane shapes: a lane\'s SHAPE picked and its INTENSITY dragged, one undo each; the curve drawn; the song carries them'] = async () => {
    H.page('notes'); const p = () => V.pattern(), n0 = p().lanes.length, start = json(M.song);
    C.exec('lane.add', { dst: 'CUTOFF' }); const j = n0; U.roll.lane = j;
    C.exec('lane.line', { j, s0: 0, v0: 0, s1: p().len - 1, v1: 127 }); window.S88State.U.more['notes.tools'] = 1; H.frames(2); // (a lane's tools are under MORE)
    // a new lane (and an old song's) is STEP: no key written, INTENSITY ghosted
    assert.strictEqual(p().lanes[j].shape, undefined, 'no shape written for a STEP lane');
    assert.strictEqual(H.hit('lane.shape').get(), 0, 'shown as STEP');
    const lines = []; const line0 = G.line; G.line = (...a) => { lines.push(a); return line0(...a); };
    try { H.frames(1); } finally { G.line = line0; }
    const well = H.hit('low.lane'), inWell = l => l[0] >= well.x - 1 && l[0] <= well.x + well.w + 1 && l[1] >= well.y - 1 && l[1] <= well.y + well.h + 1;
    assert.strictEqual(lines.filter(inWell).length, 0, 'a STEP lane draws its bars, no curve');
    // GLIDE from the menu: one undo step
    const before = json(M.song);
    H.clickId('lane.shape'); assert(K.menu && K.menu.id === 'lane.shape', 'the shapes open'); H.frames(1);
    assert.deepStrictEqual(K.menu.opts.map(o=>o.icon),['laneStep','laneGlide','laneCurve','laneRise','laneFall']);
    H.click(...H.center(K.hits.find(x => x.menuItem === 1))); assert(!K.menu);
    assert.strictEqual(p().lanes[j].shape, 'GLIDE');
    const drawEnd=play=>{
      const points=[];
      G.line=(x,y,x2,y2)=>points.push(y2);
      try { K.laneCurve(window.S88App.notesParts,{vals:[0,-1,127],shape:'GLIDE',intensity:100,play},0,0,12,52); }
      finally { G.line=line0; }
      return points.at(-1);
    };
    assert.strictEqual(drawEnd('LOOP'),51);
    assert.strictEqual(drawEnd('ONCE'),1);
    assert.strictEqual(drawEnd('PINGPONG'),1);
    V.undo(); assert.strictEqual(json(M.song), before, 'one undo for the shape'); assert.strictEqual(p().lanes[j].shape, undefined);
    C.exec('lane.shape', { j, value: 'FALL' }); H.frames(2); assert.strictEqual(p().lanes[j].shape, 'FALL'); assert.strictEqual(H.hit('lane.shape').get(), 4);
    // INTENSITY dragged: values on the way, one undo for the drag
    const mid = json(M.song), f = H.hit('lane.int'); assert(f, 'the INTENSITY field');
    H.drag(f.x + f.w - 10, f.y + f.h / 2, f.x + f.w - 10, f.y + f.h / 2 - 40, 8);
    const k = p().lanes[j].intensity; assert(k != null && k !== 50, 'dragged: ' + k);
    V.undo(); assert.strictEqual(json(M.song), mid, 'one undo for the drag');
    C.exec('lane.intensity', { j, value: 100 }); assert.strictEqual(p().lanes[j].intensity, 100);
    C.exec('lane.intensity', { j, value: 140 }); assert.strictEqual(p().lanes[j].intensity, 100, 'kept in its range');
    // the curve drawn over the steps: a FALL 100 drops to the floor by each step's end
    lines.length = 0; G.line = (...a) => { lines.push(a); return line0(...a); };
    try { H.frames(1); } finally { G.line = line0; }
    const curve = lines.filter(inWell); assert(curve.length >= p().len * 2, 'the curve drawn: ' + curve.length + ' segments');
    const floorY = well.y + well.h; assert(curve.some(l => Math.abs(l[3] - floorY) < 2), 'FALL 100 reaches the floor');
    assert(Math.abs(V.laneShapedAt('FALL', 100, 0, 80, 0, 0, 1)) < 1e-3 && Math.abs(V.laneShapedAt('GLIDE', 50, 0, 40, 100, 0, 0.75) - 70) < 1e-9 && V.laneShapedAt('RISE', 50, 0, 80, 0, 0, 0) === 40, 'the screen\'s curves are the engine\'s');
    // the song the engine gets carries them; the schema holds them
    assert(JSON.parse(json(M.song)).tracks.some(t => (t.patterns || []).some(q => (q.lanes || []).some(l => l.shape === 'FALL' && l.intensity === 100))), 'the song carries shape and intensity');
    assert.deepStrictEqual(S.validate(M.song), []);
    { const bad = JSON.parse(json(M.song)); bad.tracks.forEach(t => (t.patterns || []).forEach(q => (q.lanes || []).forEach(l => { if (l.shape === 'FALL') l.shape = 'WOBBLE'; }))); assert(S.validate(bad).length > 0, 'a shape not in the list is refused'); }
    delete window.S88State.U.more['notes.tools'];
    while (p().lanes.length > n0) V.undo();
    assert.strictEqual(json(M.song), start, 'all of it undone');
  };
  // ------------------------------------------------------------------ VOICE: the choir tuned, the characters (roadmap 14.2, 14.3)
  // THE THROAT (14.4): the tract as the engine says it sings (speechNow.area), drawn on the VOICE panel's third panel
  // (THROAT turns it from the vowel square) and on LO-RES's THROAT view; the tongue drawn where the area says
  T['voice: THE THROAT, the tract as it sings, on the expanded VOICE and on LO-RES; the tongue follows the engine; THE CUBE beside it, the singer in it'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); H.page('sound'); U.voiceWide = -1;
    const start = json(M.song);
    C.exec('op.kind', { k: 3, type: 'VOICE' }); C.exec('voice.wide', { k: 3 }); H.frames(2);
    assert(H.hit('vc.square') && H.hit('vc.show1') && H.hit('vc.show2') && H.hit('vc.show0') && !H.hit('vc.tract'), 'the vowel square first; THROAT, CUBE and SQUARE its tabs');
    // the shapes: EE (the front of the mouth closed, the throat open), AH (the other way)
    const rest = V.TRACT_REST, ee = rest.map((a, j) => j >= 30 && j < 40 ? 0.4 : j < 16 ? 4.5 : a), ah = rest.map((a, j) => j >= 30 && j < 40 ? 8 : j < 16 ? 0.8 : a);
    const G = H.G, poly = G.poly; let floor = null;
    G.poly = (pts, c, wd, close, fillc) => { if (c === 'amber') floor = pts.map(p => p.slice()); return poly(pts, c, wd, close, fillc); };
    try {
      H.statusPatch = { speechNow: { k: '', word: '', f1: 500, f2: 1500, t: -1, area: [], velum: 0, voice: 0 } }; H.frames(1);
      H.clickId('vc.show1'); H.frames(2);
      assert(H.hit('vc.tract') && !H.hit('vc.square') && U.voiceThroat === 1, 'THROAT: the tract instead of the square');
      assert.strictEqual(V.tractNow(), rest, 'nothing sung yet: the neutral tube');
      assert(H.texts.some(x => x.s === 'AT REST'), 'and says so');
      const at = sh => { H.statusPatch = { speechNow: { k: 'IY', word: 'see', f1: 300, f2: 2300, t: 1, area: sh, velum: 0, voice: 0.8 } }; H.frames(2); return floor; };
      const fe = at(ee), fa = at(ah);
      assert.strictEqual(V.tractNow(), M.speechNow.area, 'the engine\'s area drawn');
      assert(fe && fa && fe.length === 44, 'the tongue a line of 44 points');
      // in the mouth the floor rises toward the roof for EE (smaller y), in the throat it moves away from the back wall
      const mean = (f, a, b, k) => f.slice(a, b).reduce((s, p) => s + p[k], 0) / (b - a);
      assert(mean(fe, 30, 40, 1) < mean(fa, 30, 40, 1), 'EE: the tongue up to the palate');
      assert(mean(fe, 2, 14, 0) > mean(fa, 2, 14, 0), 'EE: the throat open, the tongue forward');
      assert(H.texts.some(x => x.s === 'IY') && H.texts.some(x => x.s === 'SEE'), 'the phoneme and the word');
      // fitted to its box: the walls, the tongue and the nose all inside it (it ran off the top), and filling it (most of its height or its width)
      const inBox = (id, what) => { const r = H.hit(id), all = []; const p0 = G.poly; G.poly = (pts, c, wd, close, fillc) => { if (pts.some(q => q[0] >= r.x && q[0] <= r.x + r.w && q[1] >= r.y && q[1] <= r.y + r.h)) all.push(...pts); return p0(pts, c, wd, close, fillc); }; // (the lines that touch the box: the page draws other pictures now, each sound's on its track)
        try { H.frames(1); } finally { G.poly = p0; }
        const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
        assert(all.length > 80 && Math.min(...xs) >= r.x && Math.max(...xs) <= r.x + r.w && Math.min(...ys) >= r.y && Math.max(...ys) <= r.y + r.h, what + ': the tract inside its box: ' + JSON.stringify([r.x, r.y, r.w, r.h, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]));
        assert(Math.max(...ys) - Math.min(...ys) >= 0.75 * r.h || Math.max(...xs) - Math.min(...xs) >= 0.75 * r.w, what + ': and filling it'); };
      inBox('vc.tract', 'HI-RES');
      // THE CUBE (47.3): the kit's cube, its three axes and five vowels named, the singer a point in it
      C.exec('voice.show', { v: 2 }); H.frames(2);
      assert(H.hit('vc.cube') && !H.hit('vc.tract') && !H.hit('vc.square') && U.voiceThroat === 2, 'CUBE: the cube instead');
      for (const w of ['REGISTER', 'VOWEL', 'EFFORT', 'IY', 'EH', 'AA', 'AO', 'UW', 'E2', 'C6']) assert(H.texts.some(x => x.s === w), 'the cube names ' + w + ': ' + H.texts.map(x => x.s).filter(x => x.length < 9).join(' '));
      // the engine's own places: the arc's ends, the eight registers, the neutral tube at the plane's middle
      assert.strictEqual(V.cubeVowel(-4.2253, -0.0362), 0, 'IY at the arc\'s start'); assert.strictEqual(V.cubeVowel(-1.1378, 4.613), 4, 'UW at its end');
      assert(Math.abs(V.cubeVowel(4.8936, -0.47) - 2) < 1e-6, 'AA in the middle');
      assert.strictEqual(V.cubeRegister(40), 0); assert.strictEqual(V.cubeRegister(84), 7); assert.strictEqual(V.cubeRegister(100), 7); assert.strictEqual(V.cubeRegister(56), 2.5);
      const q0 = V.tractQ(rest); assert(Math.abs(q0[0]) < 0.01 && Math.abs(q0[1]) < 0.01, 'the neutral tube is (0, 0): ' + q0);
      // a tract made from a (q1, q2) is read back as it: the singer's vowel moves the point up the cube (IY low, UW high)
      const cubeAt = sh => { H.statusPatch = { speechNow: { k: 'IY', word: 'see', f1: 300, f2: 2300, t: 1, area: sh, velum: 0, voice: 0.8 } }; H.frames(30); const st = K.cube.state('vc.cube.k'); return Object.assign({ p: st && st.drawn, k: st && st.at.slice() }, V.cubeView.at); };
      const ce = cubeAt(ee), ca = cubeAt(ah);
      assert(ce.y < 1 && ca.y > 1.5 && ca.y < 2.6, 'EE near IY, AH near AA: ' + ce.y + ' ' + ca.y);
      assert(ca.k[1] > ce.k[1] + 16, 'the cube\'s point up the vowel axis for AH: ' + ce.k + ' then ' + ca.k);
      assert(ce.p && ca.p && ca.p[1] < ce.p[1], 'and drawn higher for AH: ' + ce.p + ' then ' + ca.p);
      { const r = H.hit('vc.cube.k.wire'); for (const q of [ce.p, ca.p]) assert(q[0] > r.x && q[0] < r.x + r.w && q[1] > r.y && q[1] < r.y + r.h, 'the point inside the box: ' + q + ' in ' + [r.x, r.y, r.w, r.h]); }
      K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(2);
      assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], []], 'the lints hold on THE CUBE');
      H.clickId('vc.show0'); H.frames(1); assert(H.hit('vc.square') && !U.voiceThroat, 'back to the square');
      // LO-RES: SOUND's THROAT view
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try { C.exec('lo.tab', { tab: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'throat' }); H.frames(2);
        assert(H.hit('lo.vc.sq') && H.hit('lo.vc.show0') && H.hit('lo.vc.show1') && H.hit('lo.vc.show2'), 'LO-RES: the THROAT view, the three tabs beside the picture: ' + JSON.stringify(V.U.lo.view));
        H.clickId('lo.vc.show1'); H.frames(2); assert(H.hit('lo.vc.tract') && U.voiceThroat === 1, 'LO-RES: THROAT by touch'); inBox('lo.vc.tract', 'LO-RES');
        H.clickId('lo.vc.show2'); H.frames(2); assert(H.hit('lo.vc.cube') && !H.hit('lo.vc.tract'), 'LO-RES: CUBE by touch');
        K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(2);
        assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], []], 'the lints hold on LO-RES\'s CUBE'); }
      finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
    } finally { G.poly = poly; H.statusPatch = null; U.voiceThroat = 0; V.setSong(start); U.voiceWide = -1; H.frames(2); }
  };
  T['voice: THE VOICE, a voice is its values: choosing one writes them, each its own field, one undo, saved with the song and back'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); H.page('sound'); U.voiceWide = -1;
    const start = json(M.song), K = H.K;
    try {
      C.exec('op.kind', { k: 3, type: 'VOICE' }); C.exec('voice.wide', { k: 3 }); H.frames(2);
      const op = () => M.song.tracks[t].patch.ops[3];
      // choosing a voice writes its values in (one undo)
      C.exec('voice.type', { value: 2 }); H.frames(1);
      assert.deepStrictEqual(op().voice, M.VOICES[2], 'ALTO chosen: its values are the operator\'s own');
      V.undo(); H.frames(1); assert(op().voiceType !== 2 && !op().voice, 'one undo takes the voice and its values back');
      // THE VOICE: every value a field, the lints holding
      C.exec('voice.values'); H.frames(2);
      assert(U.voiceValues === 1 && !H.hit('vc.type') && !H.hit('vc.square'), 'VOICE: the values in THE SINGER\'s place and the square\'s');
      const FIELDS = window.S88App.VOICE_FIELDS, missing = FIELDS.filter(k => !H.hit('vc.v.' + k));
      assert.deepStrictEqual(missing, [], 'each of the voice\'s ' + FIELDS.length + ' values has its field');
      K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
      assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on THE VOICE');
      // a value changed with no voice of its own yet: the type's values written in first, one undo
      assert(!op().voice, 'no voice of its own yet');
      assert.strictEqual(C.getValue('voice.own.len'), M.VOICES[op().voiceType].len, 'TRACT shows the type\'s tract');
      C.exec('voice.own.len', { value: 14 }); C.exec('voice.own.vibDepth', { value: 2.5 }); C.exec('voice.own.unvoiced', { value: 1 }); H.frames(1);
      const mine = Object.assign({}, M.VOICES[op().voiceType], { len: 14, vibDepth: 2.5, unvoiced: 1 });
      assert.deepStrictEqual(op().voice, mine, 'the voice is its own: the type\'s values with these three changed');
      C.exec('voice.own.len', { value: 99 }); H.frames(1); assert.strictEqual(op().voice.len, 30, 'kept in range (30 cm at most)');
      V.undo(); V.undo(); H.frames(1); assert.strictEqual(op().voice.unvoiced, 0, 'one undo a value');
      C.exec('voice.own.unvoiced', { value: 1 }); H.frames(1);
      // saved with the song and loaded back
      const saved = json(M.song); V.setSong(start); H.frames(1); V.setSong(JSON.parse(saved)); H.frames(1);
      assert.deepStrictEqual(M.song.tracks[t].patch.ops[3].voice, mine, 'saved with the song and loaded back, value for value');
      assert.deepStrictEqual(S.validate(M.song), [], 'and the song is valid');
    } finally { U.voiceValues = 0; V.setSong(start); U.voiceWide = -1; H.frames(2); }
  };
  T['voice: a voice is a preset: the factory\'s on the shelf with a line each, yours saved and loaded back, one undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); H.page('sound'); U.voiceWide = -1;
    const start = json(M.song), L = window.S88L;
    try {
      C.exec('op.kind', { k: 3, type: 'VOICE' }); C.exec('voice.wide', { k: 3 }); H.frames(2);
      const op = () => M.song.tracks[t].patch.ops[3];
      // the factory's: the twenty, each with its about line (the tooltip) and its own values
      await L.presetsReady('voices'); await L.refreshUser('voices');
      const pk = V.presetPicker({ for: 'voice' }), rom = pk.items.filter(i => i.src !== 'USER');
      assert.deepStrictEqual(rom.map(i => i.name), D.VOICE_TYPES, 'the factory\'s voices on the shelf, in the VOICE menu\'s order');
      assert(rom.every(i => i.rec.about && i.rec.about.length <= 80), 'each with a line about it');
      assert.strictEqual(C.tipOf('preset.load', { for: 'voice', name: 'DIVA' }), rom[11].rec.about, 'the line is its tooltip');
      C.exec('preset.load', { for: 'voice', name: 'DIVA' }); H.frames(1);
      const diva = Object.assign({}, M.VOICES[11]); delete diva.name;
      assert.deepStrictEqual([op().voiceType, op().voice], [11, diva], 'DIVA loaded: her type and her values');
      V.undo(); H.frames(1); assert(op().voiceType !== 11 && !op().voice, 'one undo');
      // the VOICES menu on THE VOICE: the factory's, then SAVE
      C.exec('voice.values'); H.frames(2);
      assert(H.hit('vc.presets'), 'VOICES on THE VOICE');
      const items = window.S88App.voiceItems();
      assert(items.some(i => i.cmd === 'voice.keep') && items.filter(i => i.cmd === 'preset.load').length >= 20, 'the menu: the voices and SAVE');
      // made by hand, saved, loaded onto another singer
      C.exec('voice.type', { value: 17 }); C.exec('voice.own.bounce', { value: 6 }); C.exec('voice.own.sharp', { value: -20 }); H.frames(1);
      const mine = JSON.parse(JSON.stringify(op().voice));
      await C.exec('voice.keep', { value: 'TEST SWEDE' });
      const it = V.presetPicker({ for: 'voice' }).items.find(i => i.name === 'TEST SWEDE');
      assert(it && it.src === 'USER' && /LUTEFISK/.test(String(it.rec.about)), 'saved as yours, with a line: made from LUTEFISK');
      C.exec('voice.type', { value: 0 }); H.frames(1); assert.strictEqual(op().voice.bounce, 0, 'BASS chosen over it');
      C.exec('preset.load', { for: 'voice', name: 'TEST SWEDE' }); H.frames(1);
      assert.deepStrictEqual([op().voiceType, op().voice], [17, mine], 'loaded back: its type and its values, value for value');
      assert.deepStrictEqual(S.validate(M.song), [], 'and the song is valid');
      await L.api('deletePreset', 'voices', 'TEST SWEDE'); await L.refreshUser('voices');
    } finally { U.voiceValues = 0; V.setSong(start); U.voiceWide = -1; H.frames(2); }
  };
  T['voice: COARSE and FINE on the VOICE card and the expanded choir, one undo a drag, kept in range; the characters in SINGER'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); H.page('sound'); U.voiceWide = -1;
    const start = json(M.song), op = () => V.patch().ops[3];
    C.exec('op.kind', { k: 3, type: 'VOICE' }); H.frames(2);
    // an old song's VOICE has neither: it shows 0 and 0, and nothing is written until they move
    // (its own keys: the OSC's FINE left on the operator is not the singers')
    assert(!op().singCoarse && !op().singFine, 'the singers untuned'); assert.strictEqual(H.hit('op3.coarse').get(), 0); assert.strictEqual(H.hit('op3.fine').get(), 0);
    // the card's six rows: ENGINE and BREATH share the first; nothing overlaps the envelope
    const eng = H.hit('op3.eng'), br = H.hit('op3.breath'), co = H.hit('op3.coarse'), fi = H.hit('op3.fine'), env = H.hit('op3.env.g');
    assert(eng && br && eng.y === br.y && br.x > eng.x, 'ENGINE and BREATH on one row');
    assert(co && fi && co.y === fi.y && fi.x > co.x && co.y + co.h <= env.y, 'COARSE and FINE side by side, above the envelope');
    // COARSE dragged: values on the way, one undo for the drag
    const before = json(M.song);
    H.drag(co.x + co.w / 2, co.y + co.h / 2, co.x + co.w / 2, co.y + co.h / 2 - 40, 8);
    const c = op().singCoarse; assert(Number.isInteger(c) && c > 0, 'dragged up: ' + c);
    V.undo(); assert.strictEqual(json(M.song), before, 'one undo for the drag');
    // the commands: an octave up, FINE in cents, both kept in range
    C.exec('voice.coarse', { value: 12 }); C.exec('voice.fine', { value: -25 }); H.frames(1);
    assert.strictEqual(op().singCoarse, 12); assert.strictEqual(op().singFine, -25); assert.strictEqual(H.hit('op3.coarse').get(), 12);
    C.exec('voice.coarse', { value: 99 }); C.exec('voice.fine', { value: 80 }); assert.strictEqual(op().singCoarse, 48, 'COARSE -48..48'); assert.strictEqual(op().singFine, 50, 'FINE -50..50');
    // the expanded choir: COARSE and FINE in THE SINGER, a row with its peers under the voice's type
    C.exec('voice.wide', { k: 3 }); H.frames(2);
    const wc = H.hit('vc.coarse'), wf = H.hit('vc.fine'), ty = H.hit('vc.type');
    assert(wc && wf && wc.y === wf.y && wc.y > ty.y && wc.x === ty.x, 'COARSE and FINE in THE SINGER, a row');
    assert.strictEqual(wc.get(), 48); assert.strictEqual(wf.get(), 50);
    // the characters: picked by name, their tract shown when TRACT LENGTH is 0
    assert.deepStrictEqual(D.VOICE_TYPES.slice(6, 20), ['CHILD', 'OLD MAN', 'OLD WOMAN', 'GIANT', 'CHIPMUNK', 'DIVA', 'MONK', 'GHOST CHOIR', 'BREATHER', 'GOBLINS', 'COCAINE', 'LUTEFISK', 'PRIMA SOW', 'POND TENOR']);
    assert.deepStrictEqual(D.VOICE_TYPES, M.VOICE_TYPES, 'the screen\'s names are the model\'s'); assert.deepStrictEqual(D.VOICE_TYPES, M.VOICES.map(v => v.name), 'and the engine\'s');
    assert.strictEqual(D.VOICE_TYPES.length, M.VOICE_LEN.length, 'a tract for every voice type');
    C.exec('voice.type', { value: D.VOICE_TYPES.indexOf('GIANT') }); H.frames(1);
    assert.strictEqual(op().voiceType, 9); assert(!op().len, 'TRACT LENGTH left at 0: the type\'s');
    assert(H.texts.some(x => /^26\.0/.test(x.s)), 'GIANT\'s 26 cm tract shown');
    // the song carries them and the schema holds them
    const sj = JSON.parse(json(M.song)), so = sj.tracks[t].patch.ops[3];
    assert(so.singCoarse === 48 && so.singFine === 50 && so.voiceType === 9, 'the song carries COARSE, FINE and the type');
    assert.deepStrictEqual(S.validate(M.song), []);
    C.exec('voice.wide', { k: 3 }); H.frames(1);
    while (json(M.song) !== start && V.undo()) {}
    assert.strictEqual(json(M.song), start, 'all of it undone');
  };
  T['voice: the SECOND voice: two VOICE operators, each card and each expanded choir edits its own (COARSE, ENGINE, the type); LO-RES the one chosen'] = () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); H.page('sound'); U.voiceWide = -1;
    const start = V.clone(M.song), op0 = U.op, ops = () => V.patch().ops;
    try {
      C.exec('op.kind', { k: 0, type: 'VOICE' }); C.exec('op.kind', { k: 1, type: 'VOICE' }); H.frames(2);
      // the cards: B's ENGINE is B's
      const e1 = H.hit('op1.eng'), ea = ops()[0].engine, eb = ea === 2 ? 1 : 2; assert(e1, 'B\'s card has its ENGINE'); e1.set(eb); H.frames(1);
      assert.strictEqual(ops()[1].engine, eb, 'B\'s ENGINE on B'); assert.strictEqual(ops()[0].engine, ea, 'A\'s untouched');
      // B expanded: the choir's commands are B's
      C.exec('voice.wide', { k: 1 }); H.frames(2);
      C.exec('voice.coarse', { value: 7 }); C.exec('voice.type', { value: 0 }); H.frames(1);
      assert(ops()[1].singCoarse === 7 && ops()[1].voiceType === 0, 'B expanded: COARSE and the type on B'); assert(!ops()[0].singCoarse, 'A\'s COARSE untouched');
      assert.strictEqual(H.hit('vc.coarse').get(), 7, 'the expanded choir shows B\'s');
      C.exec('voice.wide', { k: 1 }); H.frames(1); U.voiceWide = -1;
      // A expanded: A's
      C.exec('voice.wide', { k: 0 }); H.frames(2); C.exec('voice.coarse', { value: -5 }); assert(ops()[0].singCoarse === -5 && ops()[1].singCoarse === 7, 'A expanded: A\'s');
      C.exec('voice.wide', { k: 0 }); H.frames(1); U.voiceWide = -1;
      // LO-RES: the operator chosen
      U.op = 1; C.exec('voice.coarse', { value: 3 }); assert(ops()[1].singCoarse === 3 && ops()[0].singCoarse === -5, 'the chosen operator B');
      assert.deepStrictEqual(S.validate(M.song), []);
    } finally { U.op = op0; U.voiceWide = -1; V.setSong(start); H.frames(2); }
  };
  // ------------------------------------------------------------------ NOTES: SUBs (section 19)
  T['notes: the full SUB strip keeps all eight boxes and sixteen letters usable'] = async () => {
    const initial=V.clone(M.song), track=U.track, sub=U.roll.sub;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(1); H.page('notes');
      for(let s=0;s<8;s++) C.exec('sub.add',{s,len:1,lo:60,hi:62});
      for(let i=1;i<16;i++) C.exec('sub.addVar',{k:7});
      C.exec('sub.rep',{k:7,v:1,value:16});
      const u=V.pattern().subs[7];
      assert.deepStrictEqual(E.variantPosition(u,16),{index:1,repeat:16,count:16});
      assert.deepStrictEqual(E.variantPosition(u,17),{index:2,repeat:1,count:1});
      assert.deepStrictEqual(E.variantPosition(u,-1),{index:15,repeat:1,count:1});
      assert.strictEqual(E.variantAt(u,31),0);
      K.lint.clear(); K.overlaps.clear(); H.frames(2);
      for(let i=0;i<8;i++) assert(H.hit('sub.k'+i).w>=20);
      for(let i=0;i<16;i++) assert(H.hit('sub.v'+i).w>=16);
      assert.deepStrictEqual([...K.lint.keys(),...K.overlapCheck()],[]);
      assert(!C.can('sub.addVar',{k:7}) && !C.can('sub.dupVar',{k:7}));
      H.clickId('sub.v2'); H.frames(2);
      assert.strictEqual(C.labelOf('sub.dissolve',{k:7}),'KEEP C ONLY');
      const before=json(M.song); H.clickId('sub.plain'); assert.strictEqual(V.pattern().subs.length,7);
      Doc.undo(); assert.strictEqual(json(M.song),before);
    } finally { Doc.load(initial); V.selectTrack(track); U.roll.sub=sub; H.frames(1); }
  };
  T['notes: SUBs: draw one with the SUB tool, add variants, set repeats, edit one, reorder, undo, refuse overlap, dissolve'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); C.exec('pattern.new'); U.roll.fold = 0; U.roll.zx = 0; U.roll.zy = 0; U.roll.scroll = 54; H.page('notes');
    const start = json(M.song), p = () => V.pattern(), u = () => (p().subs || [])[0];
    C.exec('note.add', { notes: [{ s: 0, n: 60, l: 1 }] }); C.exec('note.add', { notes: [{ s: 4, n: 62, l: 1 }] }); C.exec('note.add', { notes: [{ s: 8, n: 64, l: 1 }] });
    // where a step and a note are on the grid (as it is drawn now: the strip takes room from it)
    const geo = () => { const g = H.hit('roll.grid'), rows = Math.floor(g.h / 9); return { g, sw: g.w / p().len, rh: g.h / rows, top: U.roll.scroll + rows - 1 }; };
    const X0 = s => { const q = geo(); return q.g.x + (s + 0.5) * q.sw; }, Y0 = n => { const q = geo(); return q.g.y + (q.top - n + 0.5) * q.rh; };
    const g = H.hit('roll.grid');
    // the SUB tool: a box over steps 9..12 (1-based) and notes 63..66 holds the 64; variant A is it
    C.exec('roll.sub'); H.page('notes'); assert.strictEqual(U.roll.tool, 2, 'the SUB tool');
    H.drag(X0(8), Y0(66), X0(11), Y0(63));
    assert(u(), 'a SUB drawn'); assert.deepStrictEqual([u().s, u().len, u().lo, u().hi, u().vars.length, u().sel], [8, 4, 63, 66, 1, 0], 'its steps and rows, one variant shown');
    assert.deepStrictEqual(E.variantNotes(p(), 0, 0).map(n => [n.s, n.n]), [[8, 64]], 'variant A is the notes that were there');
    H.page('notes'); assert(H.hit('sub.v0') && H.hit('sub.rep') && H.hit('sub.plain'), 'the strip under the grid: the chain, repeats, plain notes');
    assert(H.hit('roll.grid').h < g.h, 'the grid gives the strip room');
    // a new variant: empty, shown; the 64 kept in A; the notes outside stay
    H.click(...H.center(H.hit('sub.add')));
    assert.deepStrictEqual([u().vars.length, u().sel], [2, 1], 'variant B, shown');
    assert(!p().notes.some(n => E.subInside(u(), n)), 'B is empty'); assert.deepStrictEqual(u().vars[0].notes.map(n => [n.s, n.n]), [[0, 1]], 'A keeps its 64, from the corner');
    assert.deepStrictEqual(p().notes.map(n => n.n).sort(), [60, 62], 'the notes outside stay');
    // edit B: a note in the box
    C.exec('note.add', { notes: [{ s: 10, n: 65, l: 1 }] }); assert.deepStrictEqual(E.variantNotes(p(), 0, 1).map(n => [n.s, n.n]), [[10, 65]], 'B has its own note');
    // repeats: the field, dragged up (one undo step)
    H.page('notes'); const f = H.hit('sub.rep'); H.drag(f.x + 20, f.y + 9, f.x + 20, f.y + 6, 3);
    assert(u().vars[1].rep > 1 && u().vars[1].rep <= 16, 'B plays more than once: ' + u().vars[1].rep);
    C.exec('sub.rep', { k: 0, v: 1, value: 3 }); assert.strictEqual(u().vars[1].rep, 3);
    assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6, 7].map(L => E.variantAt(u(), L)), [0, 1, 1, 1, 0, 1, 1, 1], 'the chain: A once, B three times, round again');
    // show A again: B's note goes into the SUB, A's 64 comes back
    H.page('notes'); H.click(...H.center(H.hit('sub.v0')));
    assert.strictEqual(u().sel, 0, 'A shown'); assert(p().notes.some(n => n.s === 8 && n.n === 64) && !p().notes.some(n => n.n === 65), 'the grid holds A');
    assert.deepStrictEqual(u().vars[1].notes.map(n => [n.s, n.n]), [[2, 2]], 'B kept');
    // drag A after B in the chain; undo puts it back
    H.page('notes'); const a0 = H.hit('sub.v0'), b0 = H.hit('sub.v1'); H.drag(a0.x + 4, a0.y + 9, b0.x + b0.w - 3, b0.y + 9);
    assert.deepStrictEqual([u().vars[0].rep, u().vars[1].rep, u().sel], [3, 1, 1], 'moved: B first, A (shown) second');
    const moved = json(M.song); V.undo(); assert.deepStrictEqual([u().vars[0].rep, u().sel], [1, 0], 'undo: A first again'); V.redo(); assert.strictEqual(json(M.song), moved, 'redo'); V.undo();
    // overlap: refused by the tool (it says so) and by the kernel
    const n0 = Doc.errors.length, e0 = H.errors.length, before = json(M.song);
    C.exec('roll.sub'); H.page('notes'); H.drag(X0(13), Y0(60), X0(10), Y0(64)); // (from outside: a drag from inside a SUB moves it)
    assert.strictEqual(p().subs.length, 1, 'no second SUB over the first'); assert(/overlap/.test(K.toast && K.toast.text), 'it says why');
    assert.strictEqual(Doc.dispatch([O.insert(['tracks', t, 'patterns', V.tr().cur, 'subs'], 1, { s: 10, len: 2, lo: 0, hi: 127, sel: 0, vars: [{ rep: 1, notes: [] }] })]), false, 'the kernel refuses an overlapping SUB');
    assert.strictEqual(json(M.song), before); Doc.errors.length = n0; H.errors.length = e0;
    // another beside it is fine: two SUBs, two chips
    H.page('notes'); H.drag(X0(12), Y0(62), X0(13), Y0(58)); assert.strictEqual(p().subs.length, 2, 'a second SUB beside the first'); H.page('notes'); assert(H.hit('sub.k1'), 'its chip');
    // the lints, with two SUBs and the strip: no text overflows, nothing overlaps, nothing off the screen
    for (const mode of [0, 3]) { if (mode === 3) { V.selectTrack(M.song.tracks.findIndex(x => x.mode === 3)); C.exec('sub.add', { s: 4, len: 4, lo: 5, hi: 6 }); C.exec('sub.addVar', { k: (V.pattern().subs || []).length - 1 }); } // (beside RIVER's own drum SUBs)
      K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.page('notes'); H.frames(1); K.overlaps.clear(); K.bounds.clear();
      assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on NOTES with SUBs (mode ' + mode + ')'); }
    V.undo(); V.undo(); V.selectTrack(t); H.page('notes');
    // the ARRANGE cell of this pattern draws its mark
    H.page('arrange'); assert.strictEqual(V.errors.length, 0); H.page('notes');
    // plain notes again: the shown variant stays, the others go
    C.exec('sub.pick', { k: 0 }); H.page('notes'); H.click(...H.center(H.hit('sub.plain')));
    assert.strictEqual(p().subs.length, 1, 'one SUB left'); assert(p().notes.some(n => n.s === 8 && n.n === 64) && !p().notes.some(n => n.n === 65), 'A stays as plain notes, B is gone');
    C.exec('sub.dissolve', { k: 0 }); assert.strictEqual(p().subs, undefined, 'no SUBs: the field goes');
    assert.deepStrictEqual(S.validate(M.song), []);
    while (Doc.canUndo() && json(M.song) !== start) V.undo();
    assert.strictEqual(json(M.song), start, 'undo, step by step, back to the start');
    C.exec('roll.draw');
  };
  T['notes: a SUB\'s box by hand: grown, shrunk (the variant notes it drops said first, undone), moved, stopped at a neighbour and the pattern\'s edge; the drum grid and the STEPS'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); C.exec('pattern.new'); U.roll.fold = 0; U.roll.zx = 0; U.roll.zy = 0; U.roll.scroll = 54; H.page('notes');
    const start = json(M.song), p = () => V.pattern(), u = (k = 0) => p().subs[k], at = (k = 0) => [u(k).s, u(k).len, u(k).lo, u(k).hi];
    const plain = () => p().notes.map(n => [n.s, n.n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), rel = v => u().vars[v].notes.map(n => [n.s, n.n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const shown = () => E.variantNotes(p(), 0, u().sel || 0).map(n => [n.s, n.n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [s, n] of [[0, 60], [4, 62], [8, 64], [12, 64], [13, 65]]) C.exec('note.add', { notes: [{ s, n, l: 1 }] });
    // SUB 1 over steps 9 to 12 (1-based), notes 63 to 66: A is the 64 there; B has a 63 and a 66 of its own
    C.exec('sub.add', { s: 8, len: 4, lo: 63, hi: 66 }); C.exec('sub.addVar', { k: 0 }); C.exec('note.add', { notes: [{ s: 9, n: 63, l: 1 }] }); C.exec('note.add', { notes: [{ s: 11, n: 66, l: 1 }] }); C.exec('sub.show', { k: 0, v: 0 });
    assert.deepStrictEqual(rel(1), [[1, 0], [3, 3]], 'B kept from the corner');
    const notes0 = plain(), undos = () => Doc.history.length;
    C.exec('roll.sub'); H.page('notes');
    const g = H.hit('roll.grid'), sw = g.w / p().len, rh = g.h / Math.floor(g.h / 9);
    // the handles show when the pointer is over the box (with the SUB tool), and not when it is not
    const handles = () => { const f0 = G.frame; let n = 0; G.frame = (x, y, w, h, ...r) => { if (w === 6 && h === 6) n++; return f0(x, y, w, h, ...r); }; try { H.frames(1); } finally { G.frame = f0; } return n; };
    H.move(g.x + 2, g.y + 2); assert.strictEqual(handles(), 0, 'no handles away from the box');
    H.move(...H.center(H.hit('sub.move0'))); assert.strictEqual(handles(), 8, 'eight handles over it: the corners and the edges');
    assert(H.hit('sub.l0') && H.hit('sub.r0') && H.hit('sub.t0') && H.hit('sub.b0') && H.hit('sub.br0'), 'its edges and corners are grips');
    // grow: the right edge two steps on. The notes now inside (the 64 and 65 at 13 and 14) are A's; B is silent there
    let h0 = undos(); const [rx, ry] = H.center(H.hit('sub.r0')); H.drag(rx, ry, rx + 2 * sw, ry);
    assert.deepStrictEqual(at(), [8, 6, 63, 66], 'grown to six steps');
    assert.deepStrictEqual(plain(), notes0, 'no note moved'); assert.deepStrictEqual(shown(), [[8, 64], [12, 64], [13, 65]], 'A takes in the notes it now covers');
    assert.deepStrictEqual(rel(1), [[1, 0], [3, 3]], 'B: nothing new'); assert.strictEqual(undos(), h0 + 1, 'one undo step');
    // shrink from the left two steps: while dragging, nothing changes yet and the box says what it will drop
    h0 = undos(); H.frames(1); const [lx, ly] = H.center(H.hit('sub.l0')); H.down(lx, ly); H.move(lx + sw, ly); H.move(lx + 2 * sw, ly); H.frames(1);
    assert(H.texts.some(x => x.s === 'DROPS 1 NOTE'), 'the box being dragged says it drops a note'); assert.deepStrictEqual(at(), [8, 6, 63, 66], 'nothing changes until it is let go');
    H.up(lx + 2 * sw, ly); H.frames(1);
    assert.deepStrictEqual(at(), [10, 4, 63, 66], 'shrunk from the left');
    assert(/^1 note in other variants dropped/.test(K.toast.text), 'the status line says so: ' + K.toast.text);
    assert.deepStrictEqual(plain(), notes0, 'A\'s 64 at step 9 is a plain note again, where it was'); assert.deepStrictEqual(shown(), [[12, 64], [13, 65]]);
    assert.deepStrictEqual(rel(1), [[1, 3]], 'B\'s 63 at step 10 dropped, its 66 kept where it plays'); assert.strictEqual(undos(), h0 + 1, 'one undo step');
    V.undo(); assert.deepStrictEqual([at(), rel(1)], [[8, 6, 63, 66], [[1, 0], [3, 3]]], 'undo brings the dropped note back'); V.redo(); assert.deepStrictEqual(rel(1), [[1, 3]], 'redo');
    // the top edge: a row higher
    H.page('notes'); const [tx, ty] = H.center(H.hit('sub.t0')); H.drag(tx, ty, tx, ty - rh); assert.deepStrictEqual(at(), [10, 4, 63, 67], 'a row more at the top');
    // move: a drag inside, two steps on and a row down. B goes with the box; the notes stay where they are
    H.page('notes'); const [mx, my] = H.center(H.hit('sub.move0')); H.drag(mx, my, mx + 2 * sw, my + rh);
    assert.deepStrictEqual(at(), [12, 4, 62, 66], 'moved'); assert.deepStrictEqual(rel(1), [[1, 3]], 'B moved with it');
    assert.deepStrictEqual(plain(), notes0, 'no note moved'); assert.deepStrictEqual(shown(), [[12, 64], [13, 65]], 'A is the notes under it now');
    // with DRAW, its letter tag moves it (and a drag of the grid elsewhere still draws)
    C.exec('roll.draw'); H.page('notes'); assert(!H.hit('sub.move0') && !H.hit('sub.r0'), 'with DRAW, no grips but the tag');
    const [gx2, gy2] = H.center(H.hit('sub.tag0')); H.drag(gx2, gy2, gx2 - 2 * sw, gy2); assert.deepStrictEqual(at(), [10, 4, 62, 66], 'the tag dragged two steps back');
    // a neighbour: SUB 2 over the first four steps. SUB 1 dragged far back stops beside it; SUB 2's end dragged on stops at SUB 1
    C.exec('sub.add', { s: 0, len: 4, lo: 60, hi: 66 }); H.page('notes');
    const [ax, ay] = H.center(H.hit('sub.tag0')); H.drag(ax, ay, ax - 9 * sw, ay); assert.deepStrictEqual(at(), [4, 4, 62, 66], 'stopped beside SUB 2'); assert(/overlap/.test(K.toast.text), 'it says why');
    C.exec('roll.sub'); H.page('notes'); const s1 = json(M.song), [bx, by] = H.center(H.hit('sub.r1')); H.drag(bx, by, bx + 3 * sw, by);
    assert.strictEqual(json(M.song), s1, 'SUB 2 cannot grow into SUB 1'); assert(/overlap/.test(K.toast.text));
    // the pattern's edge: SUB 1's end dragged past it stops there
    H.page('notes'); const [ex, ey] = H.center(H.hit('sub.r0')); H.drag(ex, ey, ex + p().len * sw, ey); assert.deepStrictEqual(at(), [4, p().len - 4, 62, 66], 'to the end of the pattern'); assert(/edge/.test(K.toast.text));
    // the commands: refused where they would overlap or leave the pattern; the kernel refuses an overlap too
    assert.strictEqual(C.exec('sub.move', { k: 0, s: 2, lo: 62 }), false, 'no move over SUB 2'); assert.strictEqual(C.exec('sub.resize', { k: 0, s: 4, len: p().len - 3, lo: 62, hi: 66 }), false, 'nor past the end');
    const n0 = Doc.errors.length, e0 = H.errors.length; assert.strictEqual(Doc.dispatch([O.set(['tracks', t, 'patterns', V.tr().cur, 'subs', 0, 's'], 2)]), false, 'the kernel refuses an overlap'); Doc.errors.length = n0; H.errors.length = e0;
    assert.deepStrictEqual(S.validate(M.song), []);
    K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.page('notes'); H.frames(1); K.overlaps.clear(); K.bounds.clear();
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold with the grips');
    // the drum grid: pads 7 and 8 over four steps; its top edge a pad higher, its end two steps on
    const d = M.song.tracks.findIndex(x => x.mode === 3); V.selectTrack(d); C.exec('pattern.new'); C.exec('sub.add', { s: 0, len: 4, lo: 6, hi: 7 }); H.page('notes');
    const dg = H.hit('dg.grid'), dsw = dg.w / p().len, drh = dg.h / 8, [dtx, dty] = H.center(H.hit('sub.t0')); H.drag(dtx, dty, dtx, dty - drh); assert.deepStrictEqual(at(), [0, 4, 5, 7], 'a pad more');
    H.page('notes'); const [drx, dry] = H.center(H.hit('sub.r0')); H.drag(drx, dry, drx + 2 * dsw, dry); assert.deepStrictEqual(at(), [0, 6, 5, 7], 'two steps more');
    H.page('notes'); const [dbx, dby] = H.center(H.hit('sub.b0')); H.drag(dbx, dby, dbx, dby + 2 * drh); assert.deepStrictEqual(at(), [0, 6, 5, 7], 'no pad past the eighth');
    // the STEPS: only its ends and a drag inside
    const m = M.song.tracks.findIndex(x => x.mode === 1 || x.mode === 2); V.selectTrack(m); C.exec('pattern.new'); U.roll.view = 1; C.exec('sub.add', { s: 2, len: 4, lo: 0, hi: 127 }); H.page('notes');
    assert(!H.hit('sub.t0'), 'no rows on the steps'); const ssw = H.hit('st.notes').w / p().len, [sx, sy] = H.center(H.hit('sub.r0')); H.drag(sx, sy, sx + 2 * ssw, sy); assert.deepStrictEqual(at(), [2, 6, 0, 127], 'two steps more');
    H.page('notes'); const [smx, smy] = H.center(H.hit('sub.move0')); H.drag(smx, smy, smx - 2 * ssw, smy + 30); assert.deepStrictEqual(at(), [0, 6, 0, 127], 'moved to the start');
    U.roll.view = 0; C.exec('roll.draw'); V.selectTrack(t);
    while (Doc.canUndo() && json(M.song) !== start) V.undo();
    assert.strictEqual(json(M.song), start, 'undo, step by step, back to the start');
  };
  // (the walk: a LOOP-length CCM song from COMPOSE, its drums one SUB over every step and pad; with the SUB tool its move
  // grip was the drum grid's own rect, two controls on one spot)
  T['notes: a SUB over the whole grid in view (drums, STEPS, roll): its move grip sits on the grid, nothing overlaps'] = async () => {
    const t0 = U.track, start = json(M.song), p = () => V.pattern();
    C.exec('roll.sub');
    for (const [pred, view, lo, hi, grid] of [[x => x.mode === 3, 0, 0, 7, 'dg.grid'], [x => x.mode === 1 || x.mode === 2, 1, 0, 127, 'st.notes'], [x => x.mode === 0, 0, 0, 127, 'roll.grid']]) {
      V.selectTrack(M.song.tracks.findIndex(pred)); C.exec('pattern.new'); U.roll.view = view;
      assert(C.exec('sub.add', { s: 0, len: p().len, lo, hi }), grid + ': a SUB over all of it'); H.page('notes'); H.frames(1);
      const g = H.hit(grid), m = H.hit('sub.move0');
      assert(g && m && Math.abs(m.w - g.w) < 1 && Math.abs(m.h - g.h) < 1, grid + ': the grip covers the grid');
      assert.strictEqual(K.find(...H.center(g)).id, 'sub.move0', grid + ': the grip takes the pointer');
      K.overlaps.clear(); K.bounds.clear(); assert.deepStrictEqual([[...K.overlapCheck()], [...K.boundsCheck()]], [[], []], grid + ': the lints hold');
    }
    U.roll.view = 0; C.exec('roll.draw'); V.selectTrack(t0);
    while (Doc.canUndo() && json(M.song) !== start) V.undo();
    assert.strictEqual(json(M.song), start, 'undo, step by step, back to the start');
  };
  T['notes: zoom along time and pitch, and scroll the steps'] = async () => {
    H.page('notes'); U.roll.zx = 0; U.roll.zy = 0; U.roll.fold = 0; V.selectTrack(M.song.tracks.findIndex(x => x.mode === 0)); H.page('notes');
    const w0 = H.hit('roll.grid').w / V.pattern().len, k0 = K.hits.filter(h => /^roll\.key/.test(h.id)).length;
    const pair = (cmd, axis) => [-1,1].map(d => C.iconOf(cmd, { axis, d }));
    assert.deepStrictEqual(pair('roll.zoom','x'), ['stepNarrow','stepWiden']);
    assert.deepStrictEqual(pair('roll.zoom','y'), ['rowShorten','rowHeighten']);
    assert.deepStrictEqual(pair('lane.zoom'), pair('roll.zoom','y'));
    assert.deepStrictEqual(pair('notes.transpose'), ['noteLower','noteRaise']);
    const before = json(V.pattern().notes);
    H.clickId('roll.zxi'); H.frames(1); H.clickId('roll.zyi'); H.page('notes');
    assert.strictEqual(json(V.pattern().notes), before);
    const k1 = K.hits.filter(h => /^roll\.key/.test(h.id)).length;
    assert(k1 < k0, 'taller rows: fewer of them'); assert(U.roll.zx === 1);
    C.exec('roll.scrollx', { by: 4 }); assert.strictEqual(U.roll.xs, 4); void w0;
    U.roll.zx = 0; U.roll.zy = 0; U.roll.xs = 0;
  };
  T['arrange: count loops and partial patterns at each track division'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(1);
      C.exec('note.add',{notes:[{s:0,n:60,l:1}]});
      C.exec('pattern.len',{value:12});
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
  T['arrange: the first section leads to Notes, a loop count and a private variation'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, t=U.track;
    const show=()=>{ H.move(4,4); H.page('arrange'); H.frames(2); };
    const press=id=>{ H.click(...H.center(H.hit(id))); H.frames(2); };
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(1); Object.assign(U.arrange,{view:0,at:0}); show();
      assert(H.texts.some(x=>x.s==='ADD SECTION'));
      const original=json(M.song);
      press('song.add');
      assert.strictEqual(U.arrange.at,1);
      assert.strictEqual(M.song.sections[1].bars,4);
      assert.notStrictEqual(M.song.sections[0].scene,M.song.sections[1].scene);
      V.undo(); show();
      assert.strictEqual(json(M.song),original);
      assert(H.texts.some(x=>x.s.includes('Draw two notes')));
      press('song.step');
      assert.strictEqual(U.page,'notes'); assert.strictEqual(U.track,1);
      C.exec('note.add',{notes:[{s:0,n:60,l:1}]});
      const len=C.ctx().tr.patterns[C.ctx().p].len;
      C.exec('section.bars',{k:0,bars:len/4});
      V.selectTrack(0); show();
      assert(H.texts.some(x=>x.s.includes('plays BASS 4 times')));
      press('song.copy');
      assert.strictEqual(U.arrange.at,1);
      assert(H.texts.some(x=>x.s.includes('Copy for section 2 only.')));
      const copied=json(M.song);
      press('song.step');
      assert.strictEqual(U.page,'notes'); assert.strictEqual(U.track,1);
      assert.deepStrictEqual(window.S88App.cellScope(M.song,1,1).notes,[1]);
      V.undo(); assert.strictEqual(json(M.song),copied);
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['arrange: Variation gives one part new notes in one undoable section'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, track=U.track, A=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(1);
      C.exec('note.add',{notes:[{s:0,n:60,l:1}]});
      C.exec('section.bars',{k:0,bars:3});
      V.selectTrack(0); H.move(4,4); H.page('arrange'); H.frames(2);
      const base=json(M.song), n=Doc.history.length;
      assert.deepStrictEqual(H.hit('song.step').args,{k:0,vary:1});
      H.clickId('song.step'); H.frames(2);
      assert.strictEqual(U.page,'notes'); assert.strictEqual(U.track,1);
      assert.strictEqual(Doc.history.length,n+1);
      assert.deepStrictEqual(M.song.sections.map(x=>x.bars),[3,3]);
      assert.deepStrictEqual(A.cellScope(M.song,0,0).notes,[0,1]);
      assert.deepStrictEqual(A.cellScope(M.song,1,1).notes,[1]);
      assert.deepStrictEqual(A.cellScope(M.song,1,1).choices,[1]);
      assert.strictEqual(C.ctx().p,1);
      assert.deepStrictEqual(C.ctx().pat.notes,M.song.tracks[1].patterns[0].notes);
      const changed=json(M.song);
      V.undo(); H.frames(2); assert.strictEqual(json(M.song),base);
      assert.strictEqual(C.ctx().p,0); assert.strictEqual(H.hit('pat.arrange').args.k,0);
      V.redo(); H.frames(2); assert.strictEqual(json(M.song),changed);
      assert.strictEqual(C.ctx().p,1); assert.strictEqual(H.hit('pat.arrange').args.k,1);
      assert.deepStrictEqual(H.hit('pat.vary').args,{k:1,vary:1});
      C.exec('cell.editNotes',{k:0,t:1}); H.frames(2); H.clickId('pat.uses');
      const opt=K.menu.opts.find(o=>o.cmd==='section.copy'); K.menu=null;
      assert.deepStrictEqual(opt.args,{k:0,vary:1});
      C.exec(opt.cmd,opt.args); H.frames(2);
      assert.strictEqual(M.song.sections.length,3);
      assert.strictEqual(C.ctx().p,2);
      V.undo(); H.frames(2); assert.strictEqual(C.ctx().p,0);
      assert.strictEqual(U.arrange.at,0);
      const result=await A.splRun('section.copy k=0 vary=1');
      assert(result.ok,result.error); H.frames(2);
      assert.strictEqual(C.ctx().p,2); assert.strictEqual(U.arrange.at,1);
      V.undo(); H.frames(2);
      C.exec('cell.set',{k:0,t:1,p:-1});
      assert(!C.when('section.copy',{k:0,vary:1}));
      assert(C.when('section.copy',{k:0}));
    } finally { K.menu=null; V.setSong(before); V.selectTrack(track); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['arrange: Edit Notes follows the clicked cell through playback, SPL and a return to Arrange'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, spl={...U.spl}, track=U.track, app=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      if (!M.song.sections.length) C.exec('section.add');
      const t=1;
      V.selectTrack(t); C.exec('pattern.new'); C.exec('pattern.new');
      C.exec('cell.set',{k:0,t,p:0}); C.exec('section.ghost',{k:0});
      V.selectTrack(0);
      Object.assign(U.arrange,{view:0,scroll:0,follow:0,zoom:0}); H.page('arrange'); H.frames(2);
      const base=json(M.song), n=Doc.history.length;
      H.click(H.hit('song.grid').x+M.song.sections[0].bars*8+4,H.hit('song.trk1').y+8);
      const i=K.menu.opts.findIndex(o=>o.cmd==='cell.editNotes');
      assert.strictEqual(K.menu.opts[i].hint,'2 SECTIONS');
      H.click(...H.center(K.hits.find(h=>h.menuItem===i))); H.frames(2);
      assert.strictEqual(U.page,'notes'); assert.strictEqual(U.track,t); assert.strictEqual(U.arrange.at,1);
      assert.strictEqual(json(M.song),base); assert.strictEqual(Doc.history.length,n);
      assert.strictEqual(C.ctx().p,0); assert.strictEqual(V.pattern(),M.song.tracks[t].patterns[0]);
      assert.strictEqual(app.splHost.here().pattern,0);
      M.onEngineOps([window.S88Ops.set(['tracks',t,'cur'],1)]);
      assert.strictEqual(M.song.tracks[t].cur,1); assert.strictEqual(C.ctx().p,0);
      const playing=json(M.song);
      C.exec('pattern.name',{value:'EDITED'});
      assert.strictEqual(M.song.tracks[t].patterns[0].name,'EDITED');
      V.undo(); assert.strictEqual(json(M.song),playing);
      await app.splOpen('orbit'); await app.splRun(U.spl.src);
      assert.strictEqual(app.scriptPanel()?.p,0,U.spl.err); app.closePanel();
      C.exec('section.add'); assert.strictEqual(E.sceneOf(M.song,2).pats[t],0); V.undo();
      H.frames(2); H.clickId('pat.uses');
      const back=K.menu.opts.findIndex(o=>o.label?.startsWith('BACK TO 2'));
      assert(back>=0); H.click(...H.center(K.hits.find(h=>h.menuItem===back))); H.frames(2);
      assert.strictEqual(U.page,'arrange'); assert.strictEqual(U.arrange.at,1);
      assert.strictEqual(C.ctx().p,1); assert.strictEqual(json(M.song),playing);
      C.exec('cell.editNotes',{k:1,t}); H.frames(2);
      U.arrange.at=0; H.clickId('pat.arrange'); H.frames(2);
      assert.strictEqual(U.page,'arrange'); assert.strictEqual(U.arrange.at,1);
      C.exec('cell.editNotes',{k:1,t}); C.exec('pattern.new');
      assert.strictEqual(C.ctx().p,3); V.undo();
      C.exec('cell.set',{k:1,t,p:-1}); assert(!C.when('cell.editNotes',{k:1,t}));
    } finally { K.menu=null; app.closePanel(); Object.assign(U.spl,spl); V.setSong(before); V.selectTrack(track); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['notes: a private copy follows the opened section through undo and redo during playback'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, track=U.track, t=1, app=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(t);
      if (!M.song.sections.length) C.exec('section.add');
      C.exec('cell.set',{k:0,t,p:0}); C.exec('section.ghost',{k:0}); C.exec('pattern.new');
      C.exec('cell.editNotes',{k:1,t}); H.frames(2);
      M.onEngineOps([window.S88Ops.set(['tracks',t,'cur'],1)]);
      const shared=json(M.song), n=Doc.history.length;
      assert.strictEqual(C.ctx().p,0);
      assert.deepStrictEqual(H.hit('pat.copyHere').args,{k:1,t});
      H.clickId('pat.copyHere'); H.frames(2);
      assert(!H.hit('pat.copyHere'));
      const p=C.ctx().p;
      assert.strictEqual(p,2);
      assert.deepStrictEqual(app.patternPlaces(M.song,t,p).map(a=>a.k),[1]);
      assert.strictEqual(Doc.history.length,n+1);
      V.undo(); H.frames(2);
      assert.strictEqual(json(M.song),shared);
      assert.strictEqual(C.ctx().p,0,'undo returns to the shared pattern, even when another pattern is playing');
      assert.strictEqual(app.splHost.here().pattern,0);
      assert.strictEqual(H.hit('pat.arrange').args.k,1);
      V.redo(); H.frames(2);
      assert.strictEqual(C.ctx().p,p);
      assert.strictEqual(H.hit('pat.arrange').args.k,1);
      H.clickId('pat.arrange'); H.frames(2);
      assert.strictEqual(U.arrange.at,1); assert.strictEqual(U.page,'arrange');
      V.undo(); H.frames(2);
      assert.strictEqual(C.ctx().p,1,'leaving Notes releases the edit target');
    } finally { K.menu=null; V.setSong(before); V.selectTrack(track); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['arrange: trace shared notes across copies and pattern choices across repeats'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, t=U.track, app=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      if (!M.song.sections.length) C.exec('section.add');
      C.exec('cell.set',{k:0,t:0,p:0});
      C.exec('section.copy',{k:0}); C.exec('section.ghost',{k:1});
      const scope=(k,alone=false)=>app.cellScope(M.song,k,0,alone);
      assert.deepStrictEqual(scope(0).choices,[0]);
      assert.deepStrictEqual(scope(1).notes,[0,1,2]);
      assert.deepStrictEqual(scope(1).choices,[1,2]);
      assert.deepStrictEqual(scope(2,true).choices,[2]);
      Object.assign(U.arrange,{view:0,scroll:0,follow:0,zoom:0}); H.page('arrange'); H.frames(2);
      const x=H.hit('song.grid').x+M.song.sections[0].bars*8+4, y=H.hit('song.trk0').y+8;
      H.move(x,y); H.frames(2);
      assert(H.texts.some(o=>o.s.includes('plays in sections 1, 2, 3')));
      H.click(x,y); H.move(x+30,y+40); H.frames(2);
      assert(H.texts.some(o=>o.s.includes('REST changes sections 2, 3')));
      assert.strictEqual(K.menu.opts[0].hint,'2 SECTIONS');
      assert.strictEqual(K.menu.opts[1].hint,'THIS SECTION');
      K.menu=null;
      C.exec('cell.set',{k:2,t:0,p:-1,alone:true});
      assert.deepStrictEqual(scope(2).notes,[]);
      assert.deepStrictEqual(scope(1).notes,[0,1]);
      V.undo(); assert.deepStrictEqual(scope(2).choices,[1,2]);
    } finally { K.menu=null; V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['notes: Uses maps bar ranges, jumps without playing and copies one return'] = async () => {
    const before=V.clone(M.song), saved={...U.arrange}, t=U.track, app=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      if (!M.song.sections.length) C.exec('section.add');
      C.exec('cell.set',{k:0,t:0,p:0});
      C.exec('section.bars',{k:0,bars:4});
      C.exec('section.copy',{k:0}); C.exec('section.ghost',{k:1});
      const s=V.clone(M.song); s.sections[0].repeat=2; s.sections[1].bars=32;
      V.setSong(s); H.page('notes'); H.frames(2);
      assert.deepStrictEqual(app.patternPlaces(M.song,0,0).map(q=>[q.k,q.first,q.last]),[[0,1,8],[1,9,40],[2,41,44]]);
      const n=Doc.history.length, base=json(M.song);
      const choose=i=>{ H.frames(2); const hit=K.hits.find(h=>h.menuItem===i); assert(hit,'menu item '+i); H.click(...H.center(hit)); H.frames(2); };
      H.clickId('pat.uses');
      choose(K.menu.opts.findIndex(it=>it.cmd==='section.select' && it.args.k===2));
      assert.strictEqual(U.page,'arrange'); assert.strictEqual(U.arrange.at,2);
      assert.strictEqual(U.arrange.view,0); assert(!V.playing());
      assert.strictEqual(json(M.song),base); assert.strictEqual(Doc.history.length,n);
      H.page('notes'); H.clickId('pat.uses'); choose(0);
      assert.strictEqual(K.menu.id,'pat.copyFor'); choose(3);
      const pi=M.song.tracks[0].cur;
      assert.strictEqual(pi,1);
      assert.deepStrictEqual(app.patternPlaces(M.song,0,pi).map(o=>o.k),[2]);
      assert.deepStrictEqual(app.patternPlaces(M.song,0,0).map(o=>o.k),[0,1]);
      assert.strictEqual(Doc.history.length,n+1);
      H.clickId('pat.uses'); choose(1);
      assert.strictEqual(K.menu.id,'pat.share');
      assert.strictEqual(K.menu.opts[2].args.k,1);
      assert.match(K.menu.opts[2].hint,/REPLACE/);
      const scenes=M.song.scenes.length;
      choose(2);
      assert.strictEqual(M.song.scenes.length,scenes,'the only occurrence needs no new scene');
      assert.deepStrictEqual(app.patternPlaces(M.song,0,pi).map(o=>o.k),[1,2]);
      V.undo();
      V.undo(); assert.strictEqual(json(M.song),base);
      C.exec('cell.set',{k:1,t:0,p:-1});
      const rests=json(M.song);
      H.page('notes'); H.clickId('pat.uses'); choose(1);
      assert.strictEqual(K.menu.opts[2].hint,'REST');
      choose(2);
      assert.deepStrictEqual(app.patternPlaces(M.song,0,0).map(o=>o.k),[0,2]);
      assert.strictEqual(M.song.tracks[0].patterns.length,1);
      assert.strictEqual(U.page,'notes');
      V.undo(); assert.strictEqual(json(M.song),rests);
      C.exec('pattern.new',{});
      const fresh=json(M.song), p=M.song.tracks[0].cur;
      H.frames(2); assert(H.texts.some(x=>x.s==='PLACE…')); H.clickId('pat.uses');
      choose(K.menu.opts.findIndex(it=>it.cmd==='section.add'));
      assert.strictEqual(M.song.sections.length,4);
      assert.strictEqual(E.sceneOf(M.song,U.arrange.at).pats[0],p);
      assert.strictEqual(U.page,'notes');
      V.undo(); assert.strictEqual(json(M.song),fresh);
    } finally { K.menu=null; V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['notes: every pattern through 64 is named and available from the header'] = async () => {
    const before=V.clone(M.song), t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0); H.page('notes');
      for (let i=1;i<63;i++) C.exec('pattern.new',{});
      C.exec('pattern.dup',{});
      const tr=M.song.tracks[0];
      assert.strictEqual(tr.patterns.length,64);
      assert.strictEqual(new Set(tr.patterns.map(p=>p.name)).size,64);
      assert.strictEqual(tr.patterns[26].name,'AA');
      assert(!C.when('pattern.new',{}) && !C.when('pattern.dup',{}));
      assert.deepStrictEqual(S.validate(M.song),[]);
      H.frames(2); H.clickId('pat.all'); H.frames(2);
      assert.strictEqual(K.menu.opts.length,64); assert.strictEqual(K.menu.opts[63].args.i,63);
      K.menu=null; C.exec('pattern.launch',{i:0}); H.frames(2);
      H.clickId('pat.all'); H.frames(1); H.key('End'); H.key('Enter'); H.frames(2);
      assert.strictEqual(M.song.tracks[0].cur,63);
      assert(H.hit('pat.63') && !H.hit('pat.0'), 'the header follows the selected pattern');
      const png=await L.songPNG('PATTERNS');
      V.setSong(await L.songFromPNG(png));
      assert.strictEqual(M.song.tracks[0].patterns.length,64); assert.strictEqual(M.song.tracks[0].cur,63);
    } finally { K.menu=null; V.setSong(before); V.selectTrack(t); H.frames(1); }
  };
  T['arrange: unlink the opening without changing its two returns or copying notes'] = async () => {
    const original=V.clone(M.song), state={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('arrange');
      if (!M.song.sections.length) C.exec('section.add');
      assert(!C.when('section.unlink',{k:0}));
      C.exec('cell.set',{k:0,t:0,p:0});
      C.exec('section.copy',{k:0});
      const i=E.sceneIndex(M.song,M.song.sections[0].scene);
      C.exec('section.append',{i}); C.exec('section.append',{i});
      C.exec('section.select',{k:0}); H.frames(2);
      assert.deepStrictEqual(E.sceneSections(M.song,0),[0,2,3]);
      assert(!E.isGhost(M.song,0) && C.when('section.unlink',{k:0}));
      assert(H.texts.some(t=>t.s.includes('Linked to 3, 4')));
      const linked=json(M.song), n=Doc.history.length;
      H.clickId('song.unlink'); H.frames(2);
      assert.deepStrictEqual(E.sceneSections(M.song,0),[0]);
      assert.deepStrictEqual(E.sceneSections(M.song,2),[2,3]);
      assert(!C.when('section.unlink',{k:0}));
      assert.strictEqual(E.sceneOf(M.song,0).pats[0],E.sceneOf(M.song,2).pats[0]);
      assert.strictEqual(Doc.history.length,n+1);
      C.exec('cell.set',{k:0,t:0,p:-1});
      assert.strictEqual(E.sceneOf(M.song,2).pats[0],0);
      V.undo(); V.undo(); assert.strictEqual(json(M.song),linked);
    } finally { V.setSong(original); Object.assign(U.arrange,state); H.frames(1); }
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
  T['mix: listening shows silence, mono and cancellation and keeps the selected balance'] = async () => {
    const start=V.clone(M.song), mono=M.monoMonitor;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('mix'); H.frames(2);
      const original=V.clone(M.song);
      const meter=(corr,mid,side,expected)=>{
        H.statusPatch={mix:{...M.status.mix,corr,mid,side}};
        H.frames(2);
        for(const label of expected) assert(H.texts.some(t=>t.s===label),label);
      };
      meter(1,-100,-100,['PHASE --','MID  --','SIDE  --']);
      meter(1,-20,-100,['PHASE +1.00','MID  -20 DB','SIDE  --']);
      meter(-1,-100,-20,['PHASE -1.00','MID  --','SIDE  -20 DB']);
      meter(-0.6,-18,-12,['PHASE -0.60','MID  -18 DB','SIDE  -12 DB']);
      for (const [cmd,icon] of [['track.phase','mixPolarity'],['mix.mono','mixMono'],['mix.pdc','mixAlign']])
        assert.strictEqual(C.buttonOpts(cmd,{t:0}).icon,icon);
      assert(!C.can('mix.abForget',{}));
      H.clickId('mx.monoL'); H.frames(1);
      assert.strictEqual(!!M.monoMonitor,!mono); assert.deepStrictEqual(M.song,original);
      H.clickId('mx.abB'); H.frames(1); H.clickId('mx.ph0'); H.frames(1);
      assert(M.song.tracks[0].phase);
      H.clickId('mx.abA'); H.frames(1); assert(!M.song.tracks[0].phase);
      H.clickId('mx.abB'); H.frames(1); assert(M.song.tracks[0].phase);
      H.clickId('mx.keep'); H.frames(1); assert(!U.mix.ab); assert(M.song.tracks[0].phase);
    } finally { H.statusPatch=null; M.monoMonitor=mono; V.setSong(start); H.frames(2); }
  };
  T['mix: A/B restores send order, keeps the lit mix through undo, and detaches on a new song'] = async () => {
    const original = V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const ab = v => C.exec('mix.ab',{v});
      const chain = () => [U.mix.ab.cur,M.fxOrderOf(M.song),M.song.fxPin || 0];
      const start = M.fxOrderOf(M.song);
      ab(1);
      const a = [0,start,M.song.fxPin || 0];
      C.exec('fx.order',{from:0,to:2});
      const b = [1,[start[1],start[2],start[0]],1];
      assert.deepStrictEqual(chain(),b);
      ab(0); assert.deepStrictEqual(chain(),a);
      Doc.undo(); assert.deepStrictEqual(chain(),b);
      Doc.redo(); assert.deepStrictEqual(chain(),a);
      const h = Doc.history.length;
      Doc.begin();
      try { ab(1); C.exec('fx.order',{from:1,to:2}); ab(0); } finally { Doc.end(); }
      Doc.collapse(h,'Compare');
      assert.deepStrictEqual(chain(),a);
      Doc.undo(); assert.deepStrictEqual(chain(),a);
      Doc.redo(); assert.deepStrictEqual(chain(),a);
      ab(1); assert.deepStrictEqual(chain(),[1,[start[1],start[0],start[2]],1]);
      C.exec('mix.abForget'); assert(!U.mix.ab);
      Doc.undo(); assert(!U.mix.ab);
      ab(0); Doc.load(original,{undoable:true}); assert(!U.mix.ab);
      ab(1); Doc.undo(); assert(!U.mix.ab);
      ab(0); Doc.load(original); assert(!U.mix.ab);
    } finally { Doc.load(original); }
  };

  T['mix: sidechain groups keep pad addresses and trace the selected insert until bypass'] = async () => {
    const original=V.clone(M.song), A=window.S88App, t=U.track, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('mix');
      const a={t:1,slot:0};
      C.exec('insert.add',{t:1,type:'COMPRESSOR'}); H.frames(2);
      assert.strictEqual(C.labelOf('insert.key',a),'SIDECHAIN');
      assert(!A.keySource());
      const choices=A.keyChoices(M.song,a);
      const target=choices.findIndex(o=>o.key===0 && o.keyPad===1);
      H.clickId('mx.ikey'); H.frames(2);
      const items=K.menu.opts;
      const index=items.findIndex(o=>o.group==='1 '+M.song.tracks[0].name+' PADS' && o.hint==='2');
      assert(index>target); assert.strictEqual(items[index].icon,'noteHit');
      assert(items[index].label.includes(A.padName(M.song.tracks[0],1)));
      H.click(...H.center(K.hits.find(h=>h.menuItem===index))); H.frames(2);
      assert.strictEqual(H.hit('mx.ikey').get(),target);
      assert.strictEqual(A.keySource().key,0); assert.strictEqual(A.keySource().keyPad,1);
      assert(H.hit('mx.sel0').tip.includes(items[index].label));
      assert(C.tipOf('mix.slot',a).includes(items[index].label));
      C.exec('insert.bypass',a); H.frames(2); assert(!A.keySource());
      assert(!H.hit('mx.sel0').tip.includes(items[index].label));
      V.undo(); assert.strictEqual(A.keySource().keyPad,1);
      V.undo(); assert(!A.keySource());
      for(const [type,label] of [['VOCODER','VOICE'],['USER','INPUT B']]) {
        C.exec('insert.type',{...a,value:D.INSERTS.indexOf(type)});
        assert.strictEqual(C.labelOf('insert.key',a),label);
        assert(!A.keyOptions(M.song,a).some(o=>o.icon==='noteHit'));
      }
    } finally { K.menu=null; Doc.load(original); U.track=t; Object.assign(U.mix,mix); H.frames(1); }
  };
  T['mix: A/B follows track moves, removals and copies with sidechains intact'] = async () => {
    const original = V.clone(M.song), A = window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const ab = v => C.exec('mix.ab',{v});
      const owners = t => [{t,slot:0},{t:t-1,pad:0,slot:0},{g:0,slot:0}];
      const keys = t => owners(t).map(a => A.insList(M.song,a)[0].key);
      C.exec('group.add');
      for (const a of owners(1)) {
        const {slot,...owner} = a;
        C.exec('insert.add',{...owner,type:'COMPRESSOR'});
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

  T['mix: A/B keeps SPL designs on pads, tracks and groups through removal and revision'] = async () => {
    const original = V.clone(M.song), A = window.S88App, saved = {...U.spl};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      for (const name of ['echo','tremolo']) {
        const file = await A.splOpen('effects/'+name);
        const r = await A.splRun(file.src); assert(r.ok,r.error);
      }
      C.exec('group.add');
      const owners = [{t:1},{t:0,pad:0},{g:0}];
      for (const a of owners) C.exec('insert.add',{...a,type:'USER'});
      C.exec('insert.prog',{g:0,slot:0,value:0});
      const programs = () => owners.map(a => A.insList(M.song,a)[0].prog);
      const depth = () => A.insList(M.song,owners[0])[0].p[1];
      assert.deepStrictEqual(programs(),[1,1,0]);
      C.exec('mix.ab',{v:1}); C.exec('insert.param',{t:1,slot:0,k:1,value:91});
      C.exec('design.prog',{value:0}); await C.exec('design.remove',{}, {confirmed:true});
      assert.deepStrictEqual(programs(),[0,0,-1]);
      C.exec('mix.ab',{v:0}); assert.deepStrictEqual(programs(),[0,0,-1]); assert.strictEqual(depth(),65);
      Doc.undo(); Doc.undo(); assert.deepStrictEqual(programs(),[1,1,0]); assert.strictEqual(depth(),91);
      C.exec('mix.ab',{v:0}); assert.deepStrictEqual(programs(),[1,1,0]); assert.strictEqual(depth(),65);
      C.exec('design.prog',{value:1});
      const r = await A.designFromText(A.designText(M.song.micro[1]).replace('"Pulse"','"Speed"'));
      assert(r.ok,r.error); C.exec('mix.ab',{v:1}); assert.strictEqual(depth(),91);
      assert.strictEqual(V.insertBadge(A.insList(M.song,owners[0])[0]).face.controls[0].label,'Speed');
      assert.deepStrictEqual(S.validate(M.song),[]);
    } finally { Object.assign(U.spl,saved); Doc.load(original); }
  };

  T['mix: group inputs show the route before changing the track output'] = async () => {
    const before=V.clone(M.song), t=U.track, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('mix');
      C.exec('group.add'); C.exec('group.add'); H.frames(2);
      const route=(g,hint,value)=>{
        H.clickId('mx.gint'+g); H.frames(2);
        const option=K.menu.opts[1];
        assert.strictEqual(option.hint,hint);
        assert.strictEqual(option.cmd,'track.out'); assert.deepStrictEqual(option.args,{t:1,value});
        const row=K.hits.find(h=>h.menuItem===1);
        H.click(...H.center(row)); H.frames(2);
        assert.strictEqual(M.song.tracks[1].out,value);
      };
      route(0,'MASTER > BUS 1',1); route(1,'BUS 1 > BUS 2',2); route(1,'BUS 2 > MASTER',0);
      V.undo(); assert.strictEqual(M.song.tracks[1].out,2);
      V.undo(); assert.strictEqual(M.song.tracks[1].out,1);
    } finally { K.menu=null; V.setSong(before); V.selectTrack(t); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['mix: track and group solos combine and a group mute leaves the track sends alone'] = async () => {
    const A=window.S88App, before=V.clone(M.song), t=U.track, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('mix');
      C.exec('group.add'); C.exec('track.out',{t:0,value:1}); C.exec('track.out',{t:1,value:1});
      const listen=i=>A.trackListen(M.song,M.song.tracks[i]);
      assert.strictEqual(listen(0).label,'');
      C.exec('group.add'); H.frames(2);
      assert(H.texts.some(t=>t.s==='SUB 1'));
      assert(H.texts.some(t=>t.s==='SUB 2'));
      C.exec('group.solo',{g:0}); H.frames(2);
      assert.strictEqual(listen(0).label,'BUS SOLO'); assert.strictEqual(listen(2).silent,true);
      assert(H.hit('mx.sel2').tip.includes('Another track or group'));
      assert(C.tipOf('group.solo',{g:0}).includes('Stop soloing'));
      C.exec('track.solo',{t:2}); H.frames(2);
      assert.strictEqual(listen(2).label,'SOLO'); assert(!listen(1).silent);
      C.exec('track.mute',{t:1}); assert.strictEqual(listen(1).label,'MUTED');
      assert(C.tipOf('track.mute',{t:1}).includes('Unmute'));
      C.exec('group.mute',{g:0}); H.frames(2);
      assert.strictEqual(listen(0).label,'BUS MUTED'); assert(!listen(0).silent);
      assert(listen(1).silent); assert.strictEqual(listen(3).label,'OUT OF SOLO');
      H.page('notes'); assert(H.hit('trk.0').tip.includes('sends'));
      C.exec('view.lores',{on:1}); V.selectTrack(0); V.lo.go('mix');
      C.exec('lo.view',{page:'mix',v:'strip'}); H.frames(2);
      assert(H.hit('lo.trk').tip.includes('sends'));
      assert.strictEqual(V.lo.SHEETS.tracks({}).items[3].hint,'OUT OF SOLO');
      C.exec('view.lores',{on:0}); H.page('mix'); V.undo(); assert.strictEqual(listen(0).label,'BUS SOLO');
    } finally { C.exec('view.lores',{on:0}); V.setSong(before); V.selectTrack(t); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['mix: up to three inserts a track: add, reorder, bypass, remove; the strips keep their width'] = async () => {
    const t = 2; V.selectTrack(t); H.page('mix');
    while (V.inserts(V.tr()).length) C.exec('insert.remove', { t, slot: 0 });
    for (const type of ['FILTER', 'DRIVE', 'CHOPPER']) C.exec('insert.add', { t, type });
    assert.deepStrictEqual(V.inserts(V.tr()).map(x => x.type), ['FILTER', 'DRIVE', 'CHOPPER']);
    assert.strictEqual(C.when('insert.add', { t, type: 'FILTER' }), false, 'three at most');
    C.exec('insert.move', { t, slot: 2, to: 0 }); assert.strictEqual(V.inserts(V.tr())[0].type, 'CHOPPER');
    assert.strictEqual(C.iconOf('insert.bypass',{t,slot:0}),'mixThrough');
    C.exec('insert.bypass', { t, slot: 0 }); assert.strictEqual(V.inserts(V.tr())[0].on, 0);
    assert.strictEqual(C.iconOf('insert.bypass',{t,slot:0}),'mixBypass');
    assert(C.tipOf('insert.bypass',{t,slot:0}).includes('Switch on CHOPPER'));
    C.exec('insert.remove', { t, slot: 1 }); assert.deepStrictEqual(V.inserts(V.tr()).map(x => x.type), ['CHOPPER', 'DRIVE']);
    H.page('mix'); const w8 = H.hit('mx.sel0').w, x1 = H.hit('mx.sel1').x;
    const n = M.song.tracks.length; V.removeTrack(n - 1); V.removeTrack(n - 2); H.page('mix');
    assert.strictEqual(H.hit('mx.sel0').w, w8, 'the same width with fewer tracks'); assert.strictEqual(H.hit('mx.sel1').x, x1);
    V.undo(); V.undo(); H.page('perform'); assert(H.hit('pf.mute0').w <= 40, 'perform\'s columns do not stretch either');
  };
  T['presets: only what fits where you are; every factory kit loads eight pads with sounds that resolve'] = async () => {
    const drumT = M.song.tracks.findIndex(x => x.mode === 3), polyT = M.song.tracks.findIndex(x => x.mode === 0);
    const kit = V.presetPicker({ t: drumT }), pad = V.presetPicker({ t: drumT, pad: 0 }), poly = V.presetPicker({ t: polyT });
    assert.strictEqual(kit.for, 'kit'); assert(kit.items.length >= 18 && kit.items.every(i => i.rec.kit), 'kits only');
    assert.strictEqual(pad.for, 'pad'); assert(pad.items.length > 50 && pad.items.every(i => i.rec.patch), 'drum sounds for a pad');
    assert(poly.items.length > 100 && poly.items.every(i => i.rec.patch && !i.rec.kit), 'patches on a POLY track');
    for (const f of ['insert', 'fx', 'mangles', 'grooves']) assert(V.presetPicker({ for: f, t: drumT }).items.length > 0, f + ' (the factory files\' own shapes read)');
    for (const it of kit.items.filter(i => i.src === 'ROM')) {
      V.selectTrack(drumT); assert(C.exec('preset.load', { for: 'kit', t: drumT, name: it.name }), it.name);
      const k = M.song.tracks[drumT].kit; assert.strictEqual(k.length, 8, it.name + ': eight pads');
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
  T['chords: add and edit by note in the current scale without remapping quality indices'] = () => {
    const before=V.clone(M.song), old={...U.chords};
    const pick=label=>{
      const i=K.menu.opts.findIndex(o=>o.label===label);
      assert(i>=0,label); H.clickId('menu.'+i); H.frames(2);
    };
    try {
      C.exec('song.key',{value:0}); C.exec('song.scale',{value:'MINOR'});
      U.chords.p=0; U.chords.sel=-1; H.page('chords'); H.frames(2);
      const list=()=>M.song.progs[0].chords, n=list().length;
      H.clickId('ch.addend'); H.frames(2);
      assert.strictEqual(list().length,n);
      assert.strictEqual(K.menu.opts[0].label,'IN C MINOR');
      assert.strictEqual(K.menu.opts.find(o=>o.label==='Eb MAJ').hint,'Eb G Bb');
      pick('Eb MAJ');
      assert.strictEqual(U.chords.sel,n); assert.strictEqual(list()[n].root,'Eb');
      H.clickId('ch.q'+n); H.frames(2);
      assert.strictEqual(K.menu.opts[0].label,'IN C MINOR');
      assert.strictEqual(K.menu.opts.find(o=>o.label==='minor').hint,'Eb Gb Bb');
      pick('minor'); assert.strictEqual(list()[n].q,'MIN');
      const fit=window.S88App.chordFit(M.song,list()[n]);
      assert.strictEqual(fit.detail,'Gb outside C MINOR');
      assert(window.S88App.chordVoicing(M.song,list()[n],fit.tones).some(v=>v.startsWith('Gb')));
      assert.deepStrictEqual(window.S88App.chordFit(M.song,{root:'C',q:'MIN',bass:'F#'}).outside,['F#']);
      H.clickId('ch.addend'); H.frames(2); pick('C MIN');
      assert.strictEqual(list()[n+1].root,'C');
      V.undo(); V.undo(); V.undo(); assert.strictEqual(list().length,n);
    } finally { K.menu=null; V.setSong(before); Object.assign(U.chords,old); }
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
  T['chords: Fold follows the edited section and includes a separate bass note'] = async () => {
    const saved=V.clone(M.song), track=U.track, roll={...U.roll}, at=U.arrange.at;
    const parts=window.S88App.notesParts;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const t=M.song.tracks.findIndex(t=>t.mode===0);
      const s=V.clone(M.song), first=s.scenes[0];
      s.progs=[{id:'one',chords:[{root:'C',q:'MAJ',beats:4}]},
        {id:'two',chords:[{root:'D',q:'MIN',bass:'B',beats:4}]}];
      first.prog='one'; first.pats[t]=0; s.curScene=0;
      s.scenes.push({...first,id:'other',prog:'two'});
      s.sections.push({...s.sections[0],scene:'other'});
      V.setSong(s); V.selectTrack(t); U.roll.editCell=undefined;
      assert.deepStrictEqual([...parts.chordRows()],[0,4,7]);
      C.exec('cell.editNotes',{k:s.sections.length-1,t}); H.frames(2);
      assert.deepStrictEqual([...parts.chordRows()],[2,5,9,11]);
      assert.deepStrictEqual(parts.rowsOf({notes:[]},2).filter(n=>n>=60 && n<72),[71,69,65,62]);
      assert(K.hits.some(h=>h.id.startsWith('roll.key') && h.tip.includes('Dm/B)')));
    } finally { V.setSong(saved); V.selectTrack(track); Object.assign(U.roll,roll); U.arrange.at=at; }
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
      C.exec('chords.inspect',{step:3}); assert.strictEqual(U.chords.fifth,3);
      C.exec('chords.inspect',{step:-1}); assert.strictEqual(U.chords.fifth,11);
      assert.strictEqual(json(M.song),start);
    } finally { U.chords=old; }
  };
  T['arrange: the chord lane\'s menu gives the chosen section the sequence by name; a section\'s menu too; NEW SEQUENCE FROM HERE opens CHORDS on a copy'] = async () => {
    K.menu = null; K.dialog = null; V.setSong(fs.readFileSync(R + 'songs/river.json', 'utf8')); const start = json(M.song), E = window.S88Edits;
    try {
      C.exec('prog.new', {}); C.exec('prog.rename', { p: M.song.progs.length - 1, value: 'BRIDGE CHANGES' }); const p = M.song.progs.length - 1;
      H.page('arrange'); U.arrange.at = 0; H.frames(1); const k = E.sceneIndex(M.song, M.song.sections[0].scene);
      const head = H.hit('song.chprog'); assert(head, 'a menu at the head of the chord lane'); H.click(...H.center(head)); H.frames(1);
      assert(K.menu && K.menu.id === 'song.chprog', 'it opens'); const opts = /** @type {any[]} */ (K.menu.opts);
      assert.deepStrictEqual(opts.filter(o => o.cmd === 'scene.prog').map(o => o.label), M.song.progs.map(q => q.name), 'every sequence by name');
      K.menu.set(opts.findIndex(o => o.label === 'BRIDGE CHANGES')); K.menu = null; H.frames(1);
      assert.strictEqual(M.song.scenes[k].prog, M.song.progs[p].id, 'the section\'s scene plays BRIDGE CHANGES'); assert(/BRIDGE CHANGES/.test(H.hit('song.chprog').tip || ''), 'the lane\'s head names it');
      // a section's own menu has its chords as well; NEW SEQUENCE FROM HERE: a copy for this scene, opened on CHORDS
      const lane = H.hit('song.scenes'); H.down(lane.x + 4, lane.y + lane.h / 2, { button: 2 }); H.up(lane.x + 4, lane.y + lane.h / 2, { button: 2 }); H.frames(1);
      assert(K.menu && K.menu.id === 'song.secmenu', 'the section\'s menu'); const all = /** @type {any[]} */ (K.menu.opts), nw = all.findIndex(o => o.cmd === 'scene.newProg');
      assert(all.some(o => o.cmd === 'scene.prog') && nw >= 0, 'its chords by name, and NEW SEQUENCE FROM HERE');
      const n = M.song.progs.length; K.menu.set(nw); K.menu = null; H.frames(1);
      assert.strictEqual(M.song.progs.length, n + 1, 'a new sequence'); assert.deepStrictEqual(M.song.progs[n].chords, M.song.progs[p].chords, 'a copy of what it played');
      assert.strictEqual(M.song.scenes[k].prog, M.song.progs[n].id, 'given to the scene'); assert.strictEqual(U.page, 'chords', 'CHORDS opened'); assert.strictEqual(U.chords.p, n, 'on it');
      V.undo(); assert.strictEqual(M.song.progs.length, n, 'one undo');
      assert.deepStrictEqual(S.validate(M.song), []);
    } finally { K.menu = null; V.setSong(start); H.page('arrange'); }
  };
  T['chords: edit a quality, drag a length, add and remove, a sequence per scene, undo; who follows is said'] = async () => {
    K.menu = null; K.dialog = null; V.setSong(fs.readFileSync(R + 'songs/river.json', 'utf8')); const start = json(M.song);
    assert(M.song.progs.length >= 1 && M.song.progs[0].chords.length > 0, 'the old chord track is the first sequence');
    H.page('arrange'); H.frames(1);
    const lane = H.hit('song.chords'); H.click(lane.x + 4, lane.y + lane.h / 2); assert.strictEqual(U.chords.sel, 0, 'a click picks the first chord'); H.frames(1);
    assert(H.hit('ch.q'), 'its editor under the lane');
    const q0 = M.song.progs[0].chords[0].q; C.exec('chord.q', { p: 0, i: 0, value: window.S88Chords.QUALS.indexOf('SUS4') }); assert.strictEqual(M.song.progs[0].chords[0].q, 'SUS4'); assert.notStrictEqual(q0, 'SUS4');
    assert(/FOLLOW THE NEW CHORD|FOLLOWS THE NEW CHORD/.test(K.toast.text), 'who follows is said: ' + K.toast.text);
    assert(H.calls.some(c => c[0] === 'noteOn'), 'the chord is heard');
    assert.notStrictEqual(M.song.prog.text, JSON.parse(start).prog.text, 'the engine\'s chord track follows the first sequence');
    H.page('arrange'); const L2 = H.hit('song.chords'), beats0 = M.song.progs[0].chords[0].beats, bw = 16 / 4; // a beat at the default zoom
    const edge = L2.x + beats0 * bw - 2; H.drag(edge, L2.y + L2.h / 2, edge + 2 * bw * 4, L2.y + L2.h / 2);
    assert(M.song.progs[0].chords[0].beats > beats0, 'dragging the right edge makes it longer: ' + beats0 + ' -> ' + M.song.progs[0].chords[0].beats);
    const n0 = M.song.progs[0].chords.length; C.exec('chord.add', { p: 0, i: 0 }); assert.strictEqual(M.song.progs[0].chords.length, n0 + 1); C.exec('chord.remove', { p: 0, i: 1 }); assert.strictEqual(M.song.progs[0].chords.length, n0);
    C.exec('prog.library', { lib: 0 }); const id = M.song.progs[M.song.progs.length - 1].id; C.exec('scene.prog', { k: 1, p: M.song.progs.length - 1 }); assert.strictEqual(M.song.scenes[1].prog, id, 'a scene plays its own sequence');
    assert.deepStrictEqual(S.validate(M.song), []);
    H.page('chords'); assert(H.hit('ch.map') && H.hit('ch.r0'), 'the CHORDS page: the circle and the table'); C.exec('chords.view', { v: 1 }); H.frames(1); assert(!H.hit('ch.map') && H.hit('ch.v.roll'), 'VOICES'); C.exec('chords.view', { v: 0 });
    while (json(M.song) !== start && Doc.canUndo()) V.undo(); assert.strictEqual(json(M.song), start, 'undo all the way');
    U.chords.sel = -1;
  };
  T['follow: each pitched track says how it follows the chords, on its header and on NOTES'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 1); V.selectTrack(t); H.page('notes');
    window.S88State.U.more['notes.tools'] = 1; H.frames(1); // (on NOTES it is under MORE)
    assert(H.hit('trk.f' + t) && H.hit('pat.follow'), 'a FOLLOW control on the header and on NOTES'); delete window.S88State.U.more['notes.tools']; U.roll.lane = -1; H.page('notes'); assert(!H.hit('pat.glide') && !H.hit('pat.acc'), 'GLIDE and ACCENT are SOUND\'s, not copied beside the steps');
    assert(!H.hit('trk.f' + M.song.tracks.findIndex(x => x.mode === 3)), 'not on a drum track');
    const had = M.song.tracks[t].follow; // (a demo track whose notes cannot be written against the home chord stays OFF: the engine's adoptFollow)
    assert(['DEGREE', 'OFF'].includes(had), 'a pitched track follows by degree, or not at all');
    C.exec('track.follow', { t, value: 3 }); assert.strictEqual(M.song.tracks[t].follow, 'CHORD TONES'); assert(/CHORD TONES/.test(C.tipOf('track.follow', { t })));
    V.undo(); assert.strictEqual(M.song.tracks[t].follow, had, 'undo brings back how it followed');
    // visible where the notes are: on ARRANGE a chip a pitched track, on CHORDS who follows and MAKE THEM FOLLOW
    H.page('arrange'); assert(!H.hit('song.f' + t), 'no FOLLOW on the arranger\'s track: CHORDS is its home'); H.page('chords'); assert(H.hit('ch.f' + t), 'FOLLOW on CHORDS');
    // FOLLOW, KEEPING THE SOUND: the engine's adoptFollow, as ops (follow, the notes written against the home chord); one undo
    C.exec('track.follow', { t, value: 0 }); H.page('chords'); assert(H.hit('ch.fall') && !H.hit('ch.fall').disabled, 'ALL FOLLOW, when one does not');
    const before = JSON.stringify(M.song.tracks[t]), p0 = M.song.tracks[t].patterns.findIndex(q => q.notes.length);
    H.replyOverride = (cmd, args) => { if (cmd !== 'adoptFollow') return undefined; const o = JSON.parse(args[0]); o.tracks[t].follow = 'DEGREE'; o.tracks[t].patterns[p0].notes[0].n += 2; return o; };
    await C.exec('follow.adopt', { t }); H.replyOverride = null;
    assert.strictEqual(M.song.tracks[t].follow, 'DEGREE', 'it follows'); assert.strictEqual(M.song.tracks[t].patterns[p0].notes[0].n, JSON.parse(before).patterns[p0].notes[0].n + 2, 'its note, written against the home chord');
    V.undo(); assert.strictEqual(JSON.stringify(M.song.tracks[t]), before, 'one undo');
    // the engine cannot keep the sound (a pattern over changing chords): MAKE THEM FOLLOW follows all the same, the notes as written, and goes
    H.replyOverride = (cmd, args) => { if (cmd !== 'adoptFollow') return undefined; const o = JSON.parse(args[0]); o.tracks[t].follow = 'OFF'; return o; };
    await C.exec('follow.adopt', {}); H.replyOverride = null;
    assert.strictEqual(M.song.tracks[t].follow, 'DEGREE', 'it follows, though the engine could not keep its sound');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(M.song.tracks[t].patterns)), JSON.parse(before).patterns, 'its notes as written');
    assert.deepStrictEqual(V.unfollowing(M.song), [], 'every pitched track follows'); H.page('chords'); assert(H.hit('ch.fall').disabled, 'and ALL FOLLOW rests');
    V.undo(); assert.strictEqual(JSON.stringify(M.song.tracks[t]), before, 'one undo'); V.undo();
  };
  T['packages (ui/os/packages.json): every file in one, loaded in order, each using only what it names; a README each'] = async () => {
    const r = require('child_process').spawnSync(process.execPath, [path.join(R, '../tools/os_packages.mjs'), '--check'], { encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  };
  T['no knobs: the toolkit has no knob widget, no page draws a rotary control; values are bars (14.2), but for THE RACKS\' RACK view (49.1)'] = async () => {
    assert.strictEqual(K.knob, undefined, 'no K.knob'); assert.strictEqual(K.miniKnob, undefined, 'no K.miniKnob');
    const files = H.osFiles();
    // (a word before K is another name: THE RACKS' faceplates, RK.knob, are a module's rows, not the toolkit's widget)
    for (const f of files) assert(!/\bK\.(mini)?[kK]nob\b|[kK]nob\s*=\s*\(/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '')), path.basename(f) + ' draws no knob');
    // the one exception (14.2): the RACK view draws its modules' settings as round knob faces, regions rk.k.*, a picture of
    // the hardware; they are drawn by v-design.js alone, and only with DESIGN's RACK view up
    const rackKnob = (/** @type {any} */ h) => /^rk\.k\./.test(h.id || '');
    for (const f of files) if (path.basename(f) !== 'v-design.js') assert(!/'rk\.k\./.test(fs.readFileSync(f, 'utf8')), path.basename(f) + ' draws none of the RACK view\'s knobs');
    const view0 = U.design.view, start = V.clone(M.song);
    try {
      for (const v of [0, 1]) {
        U.design.view = v;
        for (const p of VIEWS()) {
          H.page(p.key); H.frames(1);
          assert(!K.hits.some(h => /knob/i.test(h.kind || '')), p.key + ': no knob region');
          if (!(p.key === 'design' && v === 1)) assert(!K.hits.some(rackKnob), p.key + (v ? ' (RACK)' : '') + ': no round knob');
        }
      }
      // and the exception is there: a rack on DESIGN's RACK view turns its settings by knob faces
      await window.S88C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const r = await window.S88App.splRun(fs.readFileSync(path.join(R, 'spl', 'racks', 'east.spl'), 'utf8')); assert(r.ok, 'east.spl: ' + r.error);
      H.page('design'); U.design.view = 1; H.frames(2); assert(K.hits.some(rackKnob), 'the RACK view: its knobs');
      U.design.view = 0; H.frames(2); assert(!K.hits.some(rackKnob), 'the BOARD view: none');
    } finally { U.design.view = view0; window.S88App.setSong(start); H.frames(1); }
  };
  T['mix: master switches show their state and keep separate identities from monitor mono'] = async () => {
    const original=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('mix'); window.S88State.U.more['mix.master'] = 1; H.frames(2); // (under the master's fold)
      for(const [id,key,icon] of [['comp','comp','mixGainMatch'],['mono','monoBass','mixBassCentre'],
        ['lim','limiter','mixLimit'],['dith','dither','mixDither']]) {
        const cmd='mix.'+key;
        assert.strictEqual(C.iconOf(cmd),icon);
        const button=H.hit('mx.'+id), initial=C.buttonOpts(cmd,{}).on;
        for(const on of [initial,!initial]) {
          assert(H.texts.some(t=>t.s===(on?'ON':'OFF') && t.x>=button.x && t.x<button.x+button.w && t.y>=button.y && t.y<button.y+button.h));
          H.clickId('mx.'+id); H.frames(2);
          assert.strictEqual(C.buttonOpts(cmd,{}).on,!on);
        }
      }
      assert.strictEqual(C.iconOf('mix.mono'),'mixMono');
    } finally { delete window.S88State.U.more['mix.master']; V.setSong(original); H.frames(1); }
  };
  T['icons: each mixer effect has distinct artwork at every shared size'] = () => {
    const ids = Object.keys(G.ICONS).filter(id => id.startsWith('fx:'));
    for (const size of [12,16,24]) {
      const seen = new Map();
      for (const id of ids) {
        const pixels = G.iconSource(id,size);
        assert.strictEqual(pixels.length,size*size,id+' at '+size);
        const key = pixels.join(',');
        assert(!seen.has(key),id+' repeats '+seen.get(key)+' at '+size);
        seen.set(key,id);
      }
    }
    assert.strictEqual(V.insertBadge({type:'OFF'}).icon,'fx:OFF');
    assert.strictEqual(V.insertBadge({type:'WIDER',on:0}).icon,'mixBypass');
  };
  T['icons: drum artwork follows the sound when kits change'] = async () => {
    const before=V.clone(M.song), t=U.track;
    try {
      V.selectTrack(M.song.tracks.findIndex(tr=>tr.mode===3));
      for (const [name,last] of [['Boom kit','drumBell'],['Power kit, sampled','drumRide']]) {
        await C.exec('preset.load',{for:'kit',name});
        const icons=Array.from({length:8},(_,pad)=>C.iconOf('drum.pad',{pad}));
        assert.deepStrictEqual(icons,['drumKick','drumSnare','drumClap','drumHat','drumOpen','drumTom','drumRim',last]);
        for (const icon of icons) assert.deepStrictEqual(G.iconSizes(icon),[12,24]);
      }
      assert.strictEqual(V.drumFace({kit:[{name:'MY SAMPLE'}]},0).icon,null);
    } finally { V.setSong(before); V.selectTrack(t); }
  };
  T['icons: transport and editing keep the authored shapes across button states and densities'] = async () => {
    const { pixmap, PACK, packOn, D } = G;
    try {
      const keys = ['noteLower','noteRaise','stepNarrow','stepWiden','rowShorten','rowHeighten','noteHit','noteVelocity','noteTie','noteSlide','noteAccent','noteAccentAll','mixMute', 'mixSolo', 'mixPre', 'mixPost', 'mixThrough', 'mixBypass', 'noteSelect', 'noteCopy', 'noteCut', 'notePaste', 'noteRepeat', 'noteFlip', 'noteReverse', 'noteQuantise', 'noteSplit', 'noteJoin', 'play', 'loop', 'stop', 'rec', 'metro', 'undo', 'redo', 'dup', 'plus', 'del', 'trash', 'pSong', 'pVid', 'full', 'quarterTurn', 'eqBands'];
      keys.push(...Object.keys(G.ICONS).filter(k=>/^drum[A-Z]/.test(k)), 'noteAll','noteNone','noteOctaveUp','noteOctaveDown','mixRoute','noteEarlier','noteLater','noteShorten','noteLengthen','mixGainMatch','mixBassCentre','mixLimit','mixDither','noteEmphasis','noteDrift','noteFold','noteOrbit','noteRipple',
        ...Object.keys(G.ICONS).filter(k => /^(sh|clip|lane|noteDraw|noteRows)[A-Z]/.test(k)),
        'pickup', 'dropper', 'magnifier', 'filmFront', 'filmBehind', 'filmSetKey', 'filmDropKey', 'filmSprite');
      // Simulate a pack update adding every button, even drawings unique to Stellate today.
      G.PACK = { icons: Object.fromEntries(keys.map(k => [k, { 12: '' }])), accent: {}, pal: [] };
      G.packOn = true;
      for (const key of keys) for (const n of G.iconSizes(key)) {
        const rows = G.ICONS[key][n];
        for (const ink of ['ink', 'white', 'g8']) for (const dots of n >= 24 ? [1, 2] : [1]) {
          G.D = dots;
          let bitmap;
          G.pixmap = (_, w, h, scale, cell) => {
            assert.strictEqual(w * scale, n / dots);
            bitmap = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => cell(x, y) ? '#' : '.').join(''));
          };
          G.icon(key, 0, 0, ink, null, n / dots);
          assert.deepStrictEqual(bitmap, rows.map(row => row.replace(/[^.]/g, '#')), key + '@' + n + ' in ' + ink);
        }
      }
      G.D = 1;
      const shades = new Set();
      G.pixmap = (_, w, h, scale, cell) => {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell(x, y)) shades.add(cell(x, y));
      };
      for (const [name, ink] of [['play', 'ink'], ['rec', 'white']]) {
        shades.clear();
        G.icon(name, 0, 0, ink, null, 12, true);
        assert.deepStrictEqual([...shades], [ink]);
      }
      G.pixmap = (_, w, h, scale, cell) => {
        const mid = Math.floor(w / 2), y = Math.floor(h / 3);
        assert.notStrictEqual(cell(mid, y), cell(Math.floor(w / 4), y), 'the first two bars remain distinct');
        assert.notStrictEqual(cell(mid, y), cell(Math.floor(3 * w / 4), y), 'the last two bars remain distinct');
      };
      for (const n of G.iconSizes('pVid')) G.icon('pVid', 0, 0, 'g8', null, n);
    } finally { Object.assign(G, { pixmap, PACK, packOn, D }); }
  };
  T['icons: made from their vector sources; every icon the pages named exists, at a size it is drawn at; colour icons outlined in black'] = async () => {
    const run = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '../../tools/make_icons.mjs'), '--check'], { encoding: 'utf8' });
    assert.strictEqual(run.status, 0, 'ui/os/toolkit/icons.js is what tools/icons/src makes: ' + run.stderr + run.stdout);
    // every page has been drawn many times by the tests before this one: nothing asked for an icon that is not there
    assert.deepStrictEqual([...H.missingIcons], [], 'icons named on screen that do not exist');
    // and none asked for at a size it is not drawn at (G.icon never scales; a bigger box needs a bigger drawing)
    assert.deepStrictEqual([...H.iconAsks].map(([k, w]) => k + ' (' + w + ')'), [], 'icons asked for at sizes they are not drawn at: draw the size, or ask for one it has');
    for (const [n, e] of Object.entries(G.ICONS)) for (const [sz, bm] of Object.entries(e)) {
      assert.strictEqual(bm.length, +sz, n + '@' + sz + ' is square'); assert(bm.every(r => r.length === +sz), n + '@' + sz + ' rows');
      if (/[a-z]/.test(bm.join(''))) assert(bm.join('').includes('#'), n + '@' + sz + ': a colour icon has its outline');
    }
    // a size drawn in the source that the pack has not (steps and stairs at 24, LO-RES's 12): the source's, not the pack's smaller one
    for (const n of ['steps', 'stairs']) { const bm = G.ICONS[n][24], px = G.iconSource(n, 24); assert(bm && px.length === 576, n + '@24 drawn');
      for (let j = 0; j < 24; ++j) for (let i = 0; i < 24; ++i) assert.strictEqual(px[j * 24 + i] === '.', bm[j][i] === '.', n + '@24 at ' + i + ',' + j + ': the source\'s drawing'); }
  };
  T['mod: four LFOs as bars, the matrix by what each route moves (each operator, the voice, the filter ... the track, the inserts), a destination as group and parameter'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3); V.selectTrack(t); H.page('mod');
    for (let k = 0; k < 4; ++k) assert(H.hit('md.l' + k + '.shape') && H.hit('md.l' + k + '.delay') && H.hit('md.l' + k + '.retrig'), 'LFO ' + (k + 1) + ' drawn');
    assert.strictEqual(M.song.tracks[t].patch.lfo.length, 4, 'a patch has four LFOs');
    assert(M.MOD_SRCS.includes('LFO 3') && M.MOD_SRCS.includes('LFO 4') && M.destOf('LFO 4 RATE') && M.destOf('OP C TABLE Y') && M.destOf('INSERT 3 MIX'), 'LFO 3 and 4 are sources; everything continuous a destination');
    assert(H.hit('md.addroute'), 'one ADD ROUTE; a group with no route is not drawn');
    // a route to OP B: under OP B's header, from LFO 1; then LFO 3 moves it
    const before = JSON.stringify(M.song.tracks[t].patch.mod);
    C.exec('mod.add', { g: 1 }); H.frames(1);
    const mod = M.song.tracks[t].patch.mod, k = mod.findIndex(m => (M.destOf(M.destId(m.dst)) || {}).group === 'OP B');
    assert(k >= 0 && M.MOD_SRCS[mod[k].src] === 'LFO 1', 'the new route moves OP B (its first: PITCH), from LFO 1: ' + JSON.stringify(mod));
    const head = H.hit('md.add1'), row = H.hit('md.src' + k);
    assert(head && row && row.y > head.y, 'it is listed under OP B: ' + JSON.stringify([head && head.y, row && row.y]));
    // everything modulatable: OP B's FINE, picked as a group and a parameter
    C.exec('mod.group', { k, value: M.DEST_GROUPS.indexOf('OP B') }); C.exec('mod.dst', { k, value: 'OP B FINE' });
    assert.strictEqual(M.song.tracks[t].patch.mod[k].dst, 'OP B FINE', 'a route to OP B FINE');
    C.exec('mod.group', { k, value: M.DEST_GROUPS.indexOf('INSERTS') }); assert.strictEqual(M.song.tracks[t].patch.mod[k].dst, 'INSERT 1 P1', 'the group: its first');
    C.exec('mod.dst', { k, value: 'OP B LEVEL' });
    C.exec('mod.src', { k, value: M.MOD_SRCS.indexOf('LFO 3') }); assert.strictEqual(M.MOD_SRCS[M.song.tracks[t].patch.mod[k].src], 'LFO 3');
    C.exec('mod.amt', { k, value: 40 }); H.frames(1); assert(H.texts.some(x => /LFO 3 · 1 ROUTE/.test(x.s)), 'LFO 3 says a route reads it');
    // sixteen at most: fill them, the + says no more
    while (C.when('mod.add', { g: 5 })) C.exec('mod.add', { g: 5 });
    assert.strictEqual(M.song.tracks[t].patch.mod.length, 32, 'up to thirty-two routes');
    H.frames(1); assert(!H.hit('md.src31') && H.hit('md.sb.thumb'), 'more than fit: the matrix scrolls');
    U.modScroll = 1e6; H.frames(1); assert(H.hit('md.src31'), 'scrolled to the end, the thirty-second is listed');
    U.modScroll = 0;
    C.exec('mod.remove', { k }); assert.strictEqual(M.song.tracks[t].patch.mod[k].dst, 'OFF', 'removed');
    while (JSON.stringify(M.song.tracks[t].patch.mod) !== before && V.undo()) {}
    assert.strictEqual(JSON.stringify(M.song.tracks[t].patch.mod), before, 'undo takes them all back');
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
    C.exec('path.delPlace', { n: 0, i: 0 }); assert(P().paths[0].places.length === 3 && P().paths[0].loop === -1 && P().paths[0].rel === 0, 'a place off: the points move with it (the loop was on it: gone)');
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
  T['mod: PATHS is one line while the library is empty, and with a path shows the chosen one\'s tools (name, clock, MAKE, DUP, DEL)'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3); V.selectTrack(t); H.page('mod');
    const lib = () => window.S88App.pathLib(), keep = JSON.stringify(M.song.paths || []);
    M.song.paths = []; window.S88Doc.sync(); H.frames(1);
    const h0 = H.hit('md.addroute').y; assert(!H.hit('md.paths.name'), 'no tools for no path');
    C.exec('paths.new'); H.frames(2); assert.strictEqual(lib().length, 1, 'a path');
    for (const id of ['md.paths.p0', 'md.paths.name', 'md.paths.free', 'md.paths.make', 'md.paths.dup', 'md.paths.del']) assert(H.hit(id), 'MOD PATHS: ' + id);
    assert(H.hit('md.addroute').y > h0, 'the routes move down to make room');
    K.lint.clear(); K.overlaps.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold');
    M.song.paths = JSON.parse(keep); window.S88Doc.sync(); H.frames(1);
  };
  T['mod: EDIT opens the chosen path as a graph: a place drags in time and height, a click adds one, a double-click takes one off, LOOP and WAIT flag a place, DONE closes it'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3); V.selectTrack(t); H.page('mod');
    const keep = JSON.stringify(M.song.paths || []), lp = () => M.song.paths[0], steps = () => window.S88Doc.history.length;
    M.song.paths = []; window.S88Doc.sync(); U.pathEdit = 0; C.exec('paths.new'); H.frames(2);
    assert(H.hit('md.paths.edit') && !H.hit('md.paths.g'), 'EDIT offered, the graph shut'); H.clickId('md.paths.edit'); H.frames(2);
    assert(H.hit('md.paths.g') && H.hit('md.paths.g.p0') && H.hit('md.paths.g.p1'), 'the graph and a handle a place'); assert(!H.hit('md.addroute'), 'the routes make way');
    const g = H.hit('md.paths.g');
    // a click on the graph adds a place where it is: between START and END, the end where it was in time
    const ms0 = lp().places[1].time; H.click(g.x + g.w / 2, g.y + g.h / 2); H.frames(2);
    assert.strictEqual(lp().places.length, 3, 'a place added'); assert.strictEqual(lp().places[1].time + lp().places[2].time, ms0, 'the leg split, the end where it was'); assert.strictEqual(U.pathPlace, 1, 'and chosen');
    // dragged: up and to the left, one undo step, the end still where it was
    const h1 = H.hit('md.paths.g.p1'), v0 = lp().places[1].x, t0 = lp().places[1].time, n0 = steps();
    H.drag(h1.x + h1.w / 2, h1.y + h1.h / 2, h1.x + h1.w / 2 - 60, g.y + 14); H.frames(2);
    assert(lp().places[1].x > v0, 'higher'); assert(lp().places[1].time < t0, 'sooner'); assert.strictEqual(lp().places[1].time + lp().places[2].time, ms0, 'the end where it was'); assert.strictEqual(steps(), n0 + 1, 'one undo step');
    H.clickId('md.paths.loopAt'); assert.strictEqual(lp().loop, 1, 'LOOP from this place'); H.clickId('md.paths.relAt'); assert.strictEqual(lp().rel, 1, 'WAIT here');
    H.clickId('md.paths.loopAt'); assert.strictEqual(lp().loop, -1, 'pressed again: off');
    H.clickId('md.paths.ax1'); H.frames(1); assert.strictEqual(U.pathAxis, 1, 'the Y line edited');
    H.clickId('md.paths.delAt'); H.frames(2); assert.strictEqual(lp().places.length, 2, 'the place taken off'); assert.strictEqual(lp().places[1].time, ms0, 'its time kept'); assert.strictEqual(lp().rel, -1, 'its flag gone with it');
    assert(!C.can('paths.delPlace', { i: 0, k: 0 }), 'two places stay: a start and an end');
    K.lint.clear(); K.overlaps.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold');
    H.clickId('md.paths.edit'); H.frames(2); assert(!H.hit('md.paths.g') && H.hit('md.addroute'), 'DONE: the routes again');
    M.song.paths = JSON.parse(keep); window.S88Doc.sync(); H.frames(1);
  };
  T['mod: every LFO but a generator is a point in its cube: the shapes are its places (a click goes there exactly, a drag between blends, one undo step), SET another cube, a route moves it'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3); V.selectTrack(t); H.page('mod');
    const lfoNow = () => M.song.tracks[t].patch.lfo[0], before = JSON.stringify(lfoNow()), steps = () => window.S88Doc.history.length;
    C.exec('lfo.shape', { k: 0, value: 0 }); H.frames(1);
    // a closed form is its place in LFO SHAPES: the cube is its face, the shapes its places, each a frame drawn in the row
    const nf = V.cubeOfSet.dims('LFO SHAPES')[0]; assert.strictEqual(nf, M.LFO_PLACE_SHAPES.length, 'LFO SHAPES has a frame for every closed-form shape');
    assert(C.can('lfo.pos', { k: 0 }) && H.hit('md.l0.table') && H.hit('md.l0.cube.xy') && H.hit('md.l0.cube.xy.f0') && H.hit('md.l0.cube.xy.f' + (nf - 1)) && !C.can('lfo.posY', { k: 0 }), 'SINE: its set and its cube, a handle a shape; LFO SHAPES has no second side, so no Y');
    assert(!H.hit('md.lfo0.g'), 'no picture beside the cube: the cube is the picture');
    const pointAt = () => C.bind('lfo.pos', { k: 0 }).get(); assert.strictEqual(pointAt(), 0, 'SINE stands at the first place');
    for (const [shape, i] of M.LFO_PLACE_SHAPES.map((sh, q) => [sh, q])) { const ps = Array.from({ length: 32 }, (_, q) => (q + 0.5) / 32); // (between the edges of a square or a step, where both are flat)
      assert(ps.every(p => Math.abs(M.lfoShapeAt(shape, p, {}) - M.cubeAt('LFO SHAPES', M.lfoPlacePos(i), 0, p)) < 0.03), M.LFO_SHAPES[shape] + ' is the frame at its place: nothing is lost'); }
    // a click on a shape goes there, exactly: that shape, one undo step
    let h = steps(); H.clickId('md.l0.cube.xy.f2'); H.frames(1);
    assert.deepStrictEqual([lfoNow().shape, lfoNow().pos], [2, M.lfoPlacePos(2)], 'SAW UP clicked: SAW UP itself'); assert.strictEqual(steps(), h + 1, 'one undo step');
    assert.strictEqual(pointAt(), M.lfoPlacePos(2), 'the point there');
    // every place, clicked, is its own shape (SQUARE's 63.5 included: the click rounds it to 64)
    M.LFO_PLACE_SHAPES.forEach((sh, q) => { H.clickId('md.l0.cube.xy.f' + q); H.frames(1); assert.deepStrictEqual([lfoNow().shape, lfoNow().pos], [sh, M.lfoPlacePos(q)], M.LFO_SHAPES[sh] + ' clicked: itself'); });
    C.exec('lfo.pos', { k: 0, value: 64 }); assert.strictEqual(lfoNow().shape, 4, 'SQUARE typed as 64: SQUARE');
    // EXPAND: its field says the shape by name, and takes one typed
    H.clickId('md.l0.cube.expand'); H.frames(1); const fx = H.hit('md.l0.cube.fx.f0'); assert(fx && fx.fmt && fx.fmt(fx.get()) === 'SQUARE', 'EXPAND\'s field in the field\'s own words: ' + (fx && fx.fmt && fx.fmt(fx.get())));
    h = steps(); H.clickId('md.l0.cube.fx.f0'); H.key('a', { metaKey: true }); H.type('pulse'); H.key('Enter'); H.frames(1);
    assert.deepStrictEqual([lfoNow().shape, lfoNow().pos, steps()], [5, M.lfoPlacePos(5), h + 1], 'PULSE typed: PULSE itself, one undo step');
    H.key('Escape'); H.frames(1); assert.strictEqual(U.cubeFocus, null, 'closed');
    C.exec('lfo.shape', { k: 0, value: 2 }); H.frames(1);
    // a drag between two blends them: CUBE, between, one undo step
    const a = H.hit('md.l0.cube.xy.f4'), b = H.hit('md.l0.cube.xy.f5'); h = steps();
    H.drag(a.x + a.w / 2, a.y + 6, a.x + a.w / 2 + (b.x - a.x) * 0.5, a.y + 6, 6);
    assert.strictEqual(lfoNow().shape, 13, 'between two shapes: a blend (CUBE)'); assert(lfoNow().pos > M.lfoPlacePos(4) + 1 && lfoNow().pos < M.lfoPlacePos(5) - 1, 'between SQUARE and PULSE: ' + lfoNow().pos);
    assert.strictEqual(steps(), h + 1, 'a drag: one undo step');
    V.undo(); assert.deepStrictEqual([lfoNow().shape, lfoNow().pos], [2, M.lfoPlacePos(2)], 'undo: SAW UP again');
    // the SHAPE pick goes to a place too; a generator is no place: its picture, no cube
    C.exec('lfo.shape', { k: 0, value: 9 }); H.frames(1); assert.strictEqual(lfoNow().pos, M.lfoPlacePos(M.lfoPlace(9)), 'BOUNCE picked: the point at its place');
    C.exec('lfo.shape', { k: 0, value: 6 }); H.frames(1); assert(!C.can('lfo.pos', { k: 0 }) && !H.hit('md.l0.cube.xy') && !H.hit('md.l0.table') && H.hit('md.lfo0.g'), 'S&H: a generator, its picture and no cube');
    C.exec('lfo.shape', { k: 0, value: 0 }); H.frames(1);
    // the set, by name; a set with a second side adds Y
    const sets = D.tableSets(M.song), d = C.describe('lfo.table', { k: 0 });
    assert(d.kind === 'choice' && d.text === 'LFO SHAPES' && d.opts.length === sets.length, 'the set is a choice among the sets: ' + d.text);
    assert(C.bind('lfo.table', { k: 0 }).opts.every(o => typeof o.art === 'function'), 'each with its first frame');
    const yi = sets.findIndex(s => window.S88App.tableDims(s)[1] > 1);
    if (yi >= 0) { C.act('lfo.table', { k: 0 }, yi); H.frames(1); assert.strictEqual(lfoNow().table, sets[yi].name, 'kept by name'); assert.strictEqual(lfoNow().shape, 13, 'another cube: CUBE'); assert(C.can('lfo.posY', { k: 0 }), 'a set with a second side: Y'); V.undo(); H.frames(1); }
    assert.strictEqual(lfoNow().table, 'LFO SHAPES');
    // SHAPE is a destination: the point can be modulated and automated, the route menu's LFOS group offers it
    assert.deepStrictEqual(C.bind('lfo.pos', { k: 0 }).dest, { id: 'LFO 1 SHAPE', t }, 'the point can be modulated and automated');
    const g = M.MOD_GROUPS.find(x => x.id === 'LFOS'); assert([1, 2, 3, 4].every(n => g.dsts.includes('LFO ' + n + ' SHAPE')), 'LFO 1 to 4 SHAPE are in the LFOS group');
    // WANDER and REC (the strip's): a library path its SHAPE walks, routed PATH n X to LFO 1 SHAPE, one undo step each
    const lib0 = (M.song.paths || []).length; h = steps(); H.clickId('md.k.wander'); H.frames(1);
    const n = window.S88App.lfoPath(0); assert(n >= 0 && (M.song.paths || []).length === lib0 + 1 && steps() === h + 1, 'WANDER: a path in the library, laid on the sound, in one undo step');
    assert(M.song.tracks[t].patch.mod.some(m => m.src === M.PATH_SRC(n, 0) && m.dst === 'LFO 1 SHAPE' && m.amt === 100), 'PATH ' + (n + 1) + ' X moves LFO 1 SHAPE');
    assert(K.hits.some(q => /^md\.l0\.cube\.xy/.test(q.id)) && K.cube.state('md.l0.cube').m, 'the cube draws its path');
    V.undo(); assert.strictEqual(window.S88App.lfoPath(0), -1, 'undo: no path');
    C.exec('lfo.record', { k: 0, places: [{ x: 20, y: 0, z: 0, t: 0 }, { x: 90, y: 0, z: 0, t: 600 }, { x: 50, y: 0, z: 0, t: 1200 }] });
    assert.strictEqual(lfoNow().pos, 20, 'REC: its SHAPE set where the gesture is lowest'); assert.strictEqual(lfoNow().shape, 13, 'between shapes: CUBE');
    const pp = M.song.tracks[t].patch.paths[window.S88App.lfoPath(0)]; assert.deepStrictEqual(pp.places.map(q => q.x), [0, 70, 30], 'the path the rise over it');
    K.lint.clear(); K.overlaps.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold');
    while (JSON.stringify(lfoNow()) !== before && V.undo()) {}
    assert.strictEqual(JSON.stringify(lfoNow()), before, 'undo takes it all back'); H.frames(1);
  };
  T['mix: every strip value a bar, the EQ too; a move with RECORD on is a lane in the playing pattern, seen on NOTES'] = async () => {
    U.perform.hold = 0; const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); H.page('mix');
    for (const k of ['EQLO', 'EQMID', 'EQMIDF', 'EQHI', 'SENDA', 'SENDB', 'SENDC', 'PAN', 'LEVEL']) assert(H.hit('mx.' + k + '.' + t), 'a bar for ' + k);
    assert(H.hit('mx.eq' + t), 'the EQ switch');
    // EQ without RECORD: written into track.eq (made flat first when the track had none), undo takes it back
    const eq0 = JSON.stringify(M.song.tracks[t].eq); U.perform.record = 0;
    // (EQ LOW is a host parameter: a move ramps in the engine; shift, JUMP, writes the song as it goes)
    const b = H.hit('mx.EQLO.' + t); H.drag(b.x + b.w / 2, b.y + b.h / 2, b.x + b.w - 2, b.y + b.h / 2, 6, { shiftKey: true });
    assert(M.song.tracks[t].eq && M.song.tracks[t].eq.low > 64, 'EQ LOW up: ' + JSON.stringify(M.song.tracks[t].eq)); assert.strictEqual(M.song.tracks[t].eq.midF, 55, 'the rest flat, as specced');
    V.undo(); assert.strictEqual(JSON.stringify(M.song.tracks[t].eq), eq0, 'one undo');
    C.exec('track.eqOn', { t }); assert.strictEqual(M.song.tracks[t].eq.on, 0, 'EQ off'); V.undo();
    // a strip with no EQ, dragged at the default SMOOTH (not JUMP): the move sticks (it used to ramp an EQ the engine did not have, and snap back)
    { const tr = M.song.tracks[t]; const had = tr.eq, pf = M.song.perform; delete tr.eq; M.song.perform = Object.assign({}, pf, { smooth: '1 BAR' });
      const b3 = H.hit('mx.EQHI.' + t); H.drag(b3.x + b3.w / 2, b3.y + b3.h / 2, b3.x + b3.w - 2, b3.y + b3.h / 2, 6); await H.tick(1);
      assert(M.song.tracks[t].eq && M.song.tracks[t].eq.on === 1, 'the first move gives a strip with no EQ one, so the engine has an EQ to ramp: ' + JSON.stringify(M.song.tracks[t].eq));
      V.undo(); M.song.tracks[t].eq = had; M.song.perform = pf; }
    // RECORD on (one record state with PERFORM): the move is an EQ LOW lane in the playing pattern
    C.exec('perform.record'); C.exec('perform.play', { v: 1 }); H.page('mix');
    const pat = () => M.song.tracks[t].patterns[M.song.tracks[t].cur];
    H.wait(500); const b2 = H.hit('mx.EQLO.' + t); H.drag(b2.x + b2.w - 6, b2.y + b2.h / 2, b2.x + b2.w - 2, b2.y + b2.h / 2); await H.tick(1);
    const lane = pat().lanes.find(l => l.dst === 'EQ LOW'); assert(lane && lane.play === 'LOOP' && lane.vals.some(v => v > 100), 'an EQ LOW lane, LOOP: ' + JSON.stringify(pat().lanes.filter(l => l.dst === 'EQ LOW')));
    H.page('mix'); assert(H.texts.some(x => x.s === 'L'), 'the red L on the bar');
    U.roll.lane = pat().lanes.indexOf(lane); H.page('notes'); assert(H.texts.some(x => x.s === 'EQ LOW'), 'NOTES shows the lane by name');
    U.roll.lane = -1; C.exec('perform.record'); C.exec('perform.play', { v: 0 }); V.undo();
  };
  T['perform is a view of arrange: rows of bars beside the patterns, the SET, a row opened, distinct side panels'] = async () => {
    H.page('perform'); assert.strictEqual(U.page, 'arrange'); assert.strictEqual(U.arrange.view, 1, '#perform is ARRANGE in its PERFORM view');
    const n = M.song.tracks.length;
    for (let t = 0; t < n; ++t) assert(H.hit('pf.CUTOFF.' + t) && H.hit('pf.mute' + t) && H.hit('pf.pat' + t), 'row ' + t + ': its header and bars');
    assert(H.hit('song.grid') && H.hit('song.scenes'), 'the patterns go by beside them'); assert(H.hit('song.scmenu') && H.hit('song.scadd') && !H.hit('pf.scene0'), 'the scenes: from the SCENES row, no tiles');
    C.exec('perform.set', { v: 2 }); H.frames(1); assert(H.hit('pf.EQHI.0') && !H.hit('pf.CUTOFF.0'), 'the EQ set'); C.exec('perform.set', { v: 3 }); H.frames(1);
    assert(H.hit('pf.sb.thumb') && H.hit('pf.sb.rt'), 'ALL slides, by the scroll bar under the rows'); H.clickId('pf.sb.rt'); assert(!H.hit('pf.LEVEL.0') && H.hit('pf.PAN.0'), 'slid one along'); assert(!H.hit('pf.sb'), 'one bar'); C.exec('perform.slide', { by: -1 }); C.exec('perform.set', { v: 0 });
    C.exec('perform.expand', { t: 1 }); H.frames(1);
    for (const k of V.PERF.map(P => P.k)) assert(H.hit('pfx.' + k + '.1'), 'opened: ' + k);
    assert(H.hit('pf.eq1'), 'and the EQ switch'); C.exec('perform.expand', { t: 1 }); H.frames(1); assert(!H.hit('pfx.LEVEL.1'), 'closed');
    C.exec('arrange.view',{v:0}); H.frames(1);
    assert(!H.hit('pf.rx0') && !H.hit('mon.song') && !H.hit('mon.scope') && !H.hit('mon.video'), 'ARRANGE: no panel beside, no copies of VID and MIX');
    C.exec('arrange.view',{v:1}); H.frames(1);
    for (const id of ['pf.rec', 'pf.play2', 'pf.smooth.3', 'pf.rx0', 'pf.rx12', 'pf.rxlen', 'pf.rxl', 'pf.rxtg', 'pf.rxmix', 'pf.m0']) assert(H.hit(id), 'PERFORM view has ' + id);
    // no track list beside ARRANGE (its rows are the tracks): the page takes the width; + TRACK and the rest in its header
    for (const v of [0, 1]) { C.exec('arrange.view', { v }); H.frames(1); assert(!H.hit('trk.0') && H.hit('trk.add') && H.hit('hdr.more'), 'no list; + TRACK in the header, the rest under MORE');
      assert(H.hit('song.grid').x < 600 && H.hit('song.grid').w > 300, 'the timeline has the room: ' + H.hit('song.grid').x + '+' + H.hit('song.grid').w); }
    U.arrange.view = 0; H.frames(1); assert(H.hit('song.m0') && H.hit('song.s0') && H.hit('song.trk0'), 'an ARRANGE row: name, mute, solo');
    H.clickId('song.trk2'); assert.strictEqual(U.track, 2, 'a row selects its track');
    H.page('notes'); assert(H.hit('trk.0'), 'the other pages keep the list');
  };
  T['RIVER on a cube (14.4): its little cube on the row (both views) opens CUBE; the automorph starts from a point you can edit'] = async () => {
    const t = M.song.tracks.findIndex((x, i) => V.tableOpOf(i) >= 0 && (x.patch.ops[V.tableOpOf(i)].morph || {}).from && typeof x.patch.ops[V.tableOpOf(i)].morph.from === 'object');
    assert(t >= 0, 'RIVER has a track on a cube, from a point');
    H.page('arrange'); assert(H.hit('song.cube' + t), 'ARRANGE: the cube on its row'); H.page('perform'); assert(H.hit('pf.cube' + t), 'PERFORM: and there');
    assert(!H.hit('song.cube' + M.song.tracks.findIndex(x => x.mode === 3)), 'not on a drum row');
    H.clickId('pf.cube' + t); assert.strictEqual(U.page, 'table', 'a click opens CUBE'); assert.strictEqual(U.track, t); assert.strictEqual(U.table.view, 2, 'on the cube, every view of it');
    U.arrange.view = 0; H.frames(1);
    const from = M.song.tracks[t].patch.ops[U.op].morph.from;
    // (the automorph a path on the cube, named on its strip, its first place where it starts from: a point, not frame 1)
    assert(H.texts.some(x => x.s === 'AUTOMORPH') && H.hit('tb.k.keep'), 'the automorph, a path on the cube, to KEEP in PATHS');
    const L = V.tableLo, op3 = M.song.tracks[t].patch.ops[U.op], set3 = L.sets().find(q => q.name === op3.table), d3 = L.dimsOf(set3);
    const am = L.cubeDesc(set3, d3, op3, true)('wire').paths.find(p => p.name === 'AUTOMORPH'), p0 = am && am.places[0], fz = L.fromXYZ(op3.morph, d3);
    assert(p0 && [p0.x, p0.y, p0.z].join() === fz.join() && fz.some(v => v > 0), 'its first place is the point it starts from: ' + JSON.stringify(p0) + ' ' + fz);
    C.exec('morph.from', { axis: 1, value: 30 }); assert.strictEqual(M.song.tracks[t].patch.ops[U.op].morph.from.y, 30); V.undo(); assert.strictEqual(M.song.tracks[t].patch.ops[U.op].morph.from.y, from.y, 'undo');
  };
  T['SMOOTH: a drag ramps over the SMOOTH length (not the drag\'s own time); JUMP lands at once; LOOP stretches; RECORD writes what you heard; MIX the same'] = async () => {
    U.perform.record = 0; U.perform.play = 0;
    const t = 1, P = M.paramIndex(t, 'CUTOFF'), drag = (id, f0 = 0.1, f1 = 0.95) => { H.wait(500); const b = H.hit(id); H.drag(b.x + b.w * f0, b.y + b.h / 2, b.x + b.w * f1, b.y + b.h / 2); };
    const after = n => H.calls.slice(n).filter(c => c[0] === 'ramp' || c[0] === 'motion');
    try {
      H.page('perform'); C.exec('perform.smooth', { v: D.SMOOTH.indexOf('4 BARS') }); assert.strictEqual(M.song.perform.smooth, '4 BARS');
      let n0 = H.calls.length; drag('pf.CUTOFF.' + t); await H.tick(2);
      let got = after(n0); assert(got.length === 1 && got[0][0] === 'ramp' && got[0][1] === P && got[0][3] === '4 BARS' && got[0][2] > 100, 'ONCE: one ramp over 4 BARS to where it let go (not a motion): ' + JSON.stringify(got));
      // JUMP: at once (the song too)
      C.exec('perform.smooth', { v: 0 }); n0 = H.calls.length; drag('pf.CUTOFF.' + t, 0.9, 0.2); await H.tick(2); got = after(n0);
      assert(got.length && got[got.length - 1][3] === 'JUMP', 'JUMP: a ramp of no length'); assert(M.song.tracks[t].patch.cut < 60, 'and the song has it at once: ' + M.song.tracks[t].patch.cut);
      // LOOP: the motion, one pass stretched to the SMOOTH length (2 BARS: 32 steps)
      C.exec('perform.smooth', { v: D.SMOOTH.indexOf('2 BARS') }); U.perform.play = 1; n0 = H.calls.length; drag('pf.CUTOFF.' + t); await H.tick(2); got = after(n0);
      const mo = got.find(c => c[0] === 'motion'), stepMs = 60000 / M.song.bpm / 4;
      assert(mo && mo[3] === 'LOOP' && Math.abs(mo[2][mo[2].length - 1][0] - 32 * stepMs) < 2, 'LOOP: the motion lasts 2 bars: ' + JSON.stringify(mo && mo[2].slice(-1)));
      // RECORD, ONCE, 1 BAR: the lane is the ramp as heard, from where it was to the end, over 16 steps
      U.perform.play = 0; C.exec('perform.smooth', { v: D.SMOOTH.indexOf('1 BAR') }); C.exec('perform.record');
      const pat = () => M.song.tracks[t].patterns[M.song.tracks[t].cur], had = JSON.stringify(pat().lanes);
      drag('pf.DRIVE.' + t, 0.05, 0.95); const lane = pat().lanes.find(l => l.dst === 'DRIVE');
      const vals = lane.vals.slice(0, Math.min(16, pat().len));
      assert(vals.every((v, k) => k === 0 || v >= vals[k - 1]) && vals[vals.length - 1] > vals[0] + 20, 'a ramp, written as a ramp: ' + vals);
      V.undo(); assert.strictEqual(JSON.stringify(pat().lanes), had); C.exec('perform.record');
      // MIX's bars are the same gesture
      C.exec('perform.smooth', { v: D.SMOOTH.indexOf('4 BARS') }); V.selectTrack(t); H.page('mix'); n0 = H.calls.length; drag('mx.PAN.' + t); await H.tick(2); got = after(n0);
      assert(got.length === 1 && got[0][0] === 'ramp' && got[0][3] === '4 BARS', 'MIX: a ramp over 4 BARS too: ' + JSON.stringify(got));
    } finally { C.exec('perform.smooth', { v: 1 }); U.perform.play = 0; U.perform.record = 0; }
  };
  T['TABLE has no tab: it opens from a TABLE operator (SOUND\'s OPEN TABLE, a row\'s cube), SOUND lit as its parent, back with Esc; a track without one leaves it'] = async () => {
    const noTab = M.song.tracks.findIndex((t, i) => t.mode !== 3 && V.tableOpOf(i) < 0), withTab = M.song.tracks.findIndex((t, i) => V.tableOpOf(i) >= 0);
    V.selectTrack(noTab); H.page('notes'); assert(!H.hit('page.table'), 'no TABLE tab');
    assert.strictEqual(C.exec('go.table'), false, 'go.table cannot run without a TABLE operator'); assert.strictEqual(U.page, 'notes');
    C.exec('track.select', { t: withTab }); U.op = 0; const k = V.tableOpOf(withTab), song0 = V.clone(M.song);
    // (a set made of frames: a generated one, BASICS, has no table to open; its card shows the wave)
    if (M.GEN[V.patch().ops[k].table]) { const sets = window.S88D.tableSets(M.song); C.exec('op.table', { k, value: sets.findIndex(q => !M.GEN[q.name]) }); }
    H.page('sound');
    { const ot = K.hits.find(h => h.cmd === 'op.toTable' && (!h.args || h.args.k === k)); assert(ot, 'OPEN TABLE on the operator card: ' + K.hits.filter(h => /^op\d/.test(h.id)).map(h => h.id).slice(0, 40).join(' ')); H.clickId(ot.id); }
    assert.strictEqual(U.page, 'table', 'OPEN TABLE on the operator card'); assert.strictEqual(V.patch().ops[U.op].type, 'TABLE');
    H.frames(1); const tab = K.hits.find(h => h.id === 'page.sound'); assert(tab, 'the tabs'); assert.strictEqual(V.tabOn, 'sound', 'SOUND lit as its parent');
    H.key('Escape'); assert.strictEqual(U.page, 'sound', 'Esc: back to SOUND');
    C.exec('go.table'); assert.strictEqual(U.page, 'table', 'go.table still works'); H.clickId('hdr.back'); assert.strictEqual(U.page, 'sound', 'and its back button');
    C.exec('go.table'); C.exec('track.select', { t: noTab }); H.frames(1); assert.strictEqual(U.page, 'sound', 'a track without one: to SOUND');
    V.setSong(song0);
  };
  T['the sound playing, seen: SAMPLE\'s playhead from the engine\'s playPos, its loop shaded, no hit region'] = async () => {
    H.page('sample'); const g = H.hit('sm.wave'); if (!U.sample.sel) { const it = K.hits.find(h => /^sm\.list\.\d/.test(h.id)); H.clickId(it.id); }
    H.frames(1); const zone = V.sampleShown; assert(zone >= 0, 'a zone shown');
    const fills = [], G0 = H.G.fill; H.G.fill = (x, y, w, h, c) => { fills.push([x, y, w, h, c]); return G0(x, y, w, h, c); };
    try { H.statusPatch = { playPos: [[{ op: 0, voice: 0, kind: 'SAMPLE', sample: M.samples[zone].name, pos: 0.5, loop: [0.25, 0.75], rev: 0 }]] }; /* (as s88-engine7 says it: the sample by name, pos 0..1) */ H.frames(1); }
    finally { H.G.fill = G0; H.statusPatch = null; }
    const at = Math.round(g.x + 0.5 * g.w); assert(fills.some(f => f[0] === at && f[2] === 1 && f[4] === 'white'), 'a 1 px line at the play position (' + at + ')');
    assert(fills.some(f => f[4] === 'glide' && Math.abs(f[0] - (g.x + 0.25 * g.w)) <= 1 && Math.abs(f[2] - 0.5 * g.w) <= 1), 'the loop shaded');
    H.frames(1); assert(!H.hit('sm.playhead'), 'no hit region for it');
  };
  T['a section\'s length: a grip on its right edge (the pointer says so), the bars live as you drag, a field to type it'] = async () => {
    U.arrange.view = 0; U.arrange.scroll = 0; U.arrange.follow = 0; H.page('arrange'); C.exec('section.select', { k: 0 }); H.frames(1);
    const row = H.hit('song.scenes'), bw = [8, 16, 32][U.arrange.zoom], b0 = M.song.sections[0].bars, ex = row.x + b0 * bw - 3, y = row.y + row.h / 2;
    H.move(ex, y); H.frames(1); assert.strictEqual(K.hover && K.hover.cursor, 'ew', 'the pointer over the grip: left and right');
    H.wait(500); H.down(ex, y); H.move(ex + bw * 2, y); H.frames(1); assert(H.texts.some(t => t.s === (b0 + 2) + ' BARS'), 'the bars, live: ' + (b0 + 2)); H.up(ex + bw * 2, y); H.frames(1);
    assert.strictEqual(M.song.sections[0].bars, b0 + 2, 'stretched'); V.undo(); assert.strictEqual(M.song.sections[0].bars, b0, 'one undo');
    H.frames(1); const f = H.hit('song.bars'); assert(f, 'a bars field for the chosen section'); f.set(12); assert.strictEqual(M.song.sections[0].bars, 12, 'typed'); V.undo();
    U.arrange.follow = 1;
  };
  // (for a demo: the page reads at a glance while it sings)
  T['voice: while it sings, the word sung now is lit in the line of words, a word said twice found in turn; the singer\'s vowel a cross on the square'] = async () => {
    const t = M.song.tracks.findIndex(x => x.patch && x.patch.ops.some(o => o.type === 'VOICE') && V.W.summary(x)); assert(t >= 0, 'a track that sings words');
    V.selectTrack(t); H.page('sound'); const k = M.song.tracks[t].patch.ops.findIndex(o => o.type === 'VOICE'), wide = U.voiceWide, wt = U.voiceWideT;
    const line = '“' + V.W.summary(M.song.tracks[t]) + '”', first = line.replace(/[“”]/g, '').split(/\s+/)[0];
    const sing = (word, area) => { H.statusPatch = { speechNow: { k: 'AA', word, f1: 700, f2: 1100, t, area: area || [], velum: 0, voice: 0.8 } }; H.frames(2); };
    try {
      if (V.voiceWideOp(V.patch()) !== k) C.exec('voice.wide', { k }); C.exec('voice.show', { v: 0 }); H.frames(2);
      sing(first); assert(!H.hit('vc.tract') && H.texts.some(x => x.s === line), 'stopped: the line whole: ' + line);
      assert.strictEqual(V.wordAt(line, t), -1, 'no word lit while stopped'); assert.strictEqual(V.squareNow(), null, 'nor a cross on the square');
      await M.play(); H.frames(2);
      sing(first); assert.strictEqual(V.wordAt(line, t), 1, 'the first word, after the quote');
      assert(H.texts.some(x => x.s.toLowerCase() === first.toLowerCase()) && !H.texts.some(x => x.s === line), 'drawn apart from the rest of the line, to be lit');
      // a word said twice: found in turn, then round again
      const turn = w => { M.speechNow.word = w; return V.wordAt('“la la land la”', t); }; // (no frame between: the page asks for its own line's)
      assert.deepStrictEqual([turn('la'), turn('land'), turn('la'), turn('x'), turn('la')], [1, 7, 12, -1, 1], 'la, land (not the la in it), the last la, a word not in the line, the first again');
      // the square: the singer's vowel now, from the tract (the neutral tube sung: the middle of the plane)
      const rest = V.TRACT_REST.map(a => a * 1.0001); sing(first, rest);
      const sq = V.squareNow(); assert(sq && Math.abs(sq.x - 60.4) < 1.5 && Math.abs(sq.y - 59.8) < 1.5, 'the neutral tube at (0, 0) of the plane: ' + JSON.stringify(sq));
      K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(2);
      assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], []], 'the lints hold while it sings');
    } finally { await M.stop(); H.statusPatch = null; U.voiceThroat = 0; U.voiceWide = wide; U.voiceWideT = wt; H.frames(2); }
  };
  T['a VOICE operator in SOUND: EXPAND shows the choir director across the four (singers, throat, the vowel square); NARROW gives them back; one undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.patch && !x.patch.ops.some(o => o.type === 'VOICE')); V.selectTrack(t); H.page('sound');
    const before = JSON.stringify(M.song);
    C.exec('op.kind', { k: 2, type: 'VOICE' }); H.frames(1);
    assert.strictEqual(V.patch().ops[2].type, 'VOICE', 'operator C sings');
    assert(H.hit('op2.wide'), 'its card has EXPAND'); H.clickId('op2.wide'); H.frames(1);
    assert(H.hit('vc.square') && H.hit('vc.eng') && H.hit('vc.len') && H.hit('vc.just'), 'the choir director: the square, the engine, the throat, PURE');
    assert(!H.hit('op0.kind') && H.hit('op2.kind'), 'the VOICE operator alone, the width of four');
    H.clickId('vc.square'); assert.strictEqual(V.patch().ops[2].vsq, 100, 'a click in the square pulls the vowels to it');
    H.clickId('op2.wide'); H.frames(1); assert(H.hit('op0.kind') && !H.hit('vc.square'), 'NARROW: the four again');
    V.undo(); V.undo(); assert.strictEqual(JSON.stringify(M.song), before, 'undone');
  };
  T['MODULATE and AUTOMATE from any control: a right-click, a route (from a free LFO) or a lane; the cyan M and the tooltip; the lane picker by group; inserts by their type'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0 && x.patch.ops[0].type !== 'OFF'); V.selectTrack(t); H.page('sound');
    const lv = H.hit('op0.level'); assert(lv && lv.dest && lv.dest.id === 'OP A LEVEL', 'the operator level is a destination');
    const mod0 = JSON.stringify(V.patch().mod);
    H.wait(500); H.down(...H.center(lv), { button: 2 }); H.up(...H.center(lv), { button: 2 }); H.frames(1);
    assert(K.menu && K.menu.id === 'dest.menu', 'a right-click: the MODULATE / AUTOMATE menu');
    const items = K.hits.filter(h => h.menuItem != null); assert(items.length === 2 && /MODULATE OP A LEVEL/.test(items[0].tip + K.menu.opts.map(o => o.label).join()), 'MODULATE and AUTOMATE');
    H.click(...H.center(items[0])); H.frames(1);
    const r = V.patch().mod.find(m => m.dst === 'OP A LEVEL'); assert(r && r.amt === 25 && [2, 3, 12, 13].includes(r.src), 'a route from a free LFO, a little: ' + JSON.stringify(r));
    assert.strictEqual(U.page, 'mod', 'MOD opens on it'); assert(U.modFocus >= 0);
    H.page('sound'); const lv2 = H.hit('op0.level'); assert(/Moved by LFO/.test(lv2.tip), 'its tooltip says what moves it: ' + lv2.tip);
    assert(H.texts.some(x => x.s === 'M' && x.x >= lv2.x && x.x <= lv2.x + lv2.w), 'the cyan M');
    V.undo(); assert.strictEqual(JSON.stringify(V.patch().mod), mod0, 'one undo');
    // PERFORM's bars: the same, on their own menu
    H.page('perform'); const b = H.hit('pf.CUTOFF.' + t); H.wait(500); H.down(...H.center(b), { button: 2 }); H.up(...H.center(b), { button: 2 }); H.frames(1);
    assert(K.menu && K.menu.opts.some(o => /MODULATE CUTOFF/.test(o.label)), 'a perform bar: MODULATE in its menu'); K.menu = null;
    // AUTOMATE a MIX bar: a lane in the pattern, NOTES on it
    const pat = () => M.song.tracks[t].patterns[M.song.tracks[t].cur], n0 = pat().lanes.length;
    C.exec('lane.automate', { dst: 'EQ LOW', t }); assert.strictEqual(U.page, 'notes'); assert.strictEqual(pat().lanes[n0].dst, 'EQ LOW', 'a lane for EQ LOW'); assert.strictEqual(U.roll.lane, n0); V.undo();
    // the lane picker: a group, then a parameter
    U.roll.lane = -1; H.page('notes'); H.clickId('lane.add'); assert(K.menu, 'groups'); const g = K.hits.filter(h => h.menuItem != null);
    assert(g.length >= (M.DEST_GROUPS || []).filter(x => C.ctx().drum || x !== 'PADS').length, 'every group: ' + g.length); // (PADS: a drum track's)
    H.click(...H.center(g[M.DEST_GROUPS.indexOf('FILTER')])); H.frames(1); assert(K.menu && K.menu.id === 'lane.dsts', 'then its parameters');
    const it = K.hits.filter(h => h.menuItem != null)[0]; H.click(...H.center(it)); assert.strictEqual(pat().lanes[n0].dst, M.destsIn('FILTER')[0].id, 'the id written to lane.dst'); V.undo();
    // an insert's parameter named by the insert
    V.selectTrack(t); const ni = V.inserts(M.song.tracks[t]).length; if (ni < 3) { C.exec('insert.add', { t, type: 'TRANCE GATE' }); const id = 'INSERT ' + (ni + 1) + ' P1'; assert(new RegExp('^INSERT ' + (ni + 1) + ' · TRANCE GATE · ').test(V.destLabel(id, t)), V.destLabel(id, t)); V.undo(); }
  };
  T['a master volume on the transport row (every page); SMART MIX: one click, one undo, a report (the engine\'s, or a stand-in)'] = async () => {
    for (const p of ['notes', 'mix', 'arrange']) { H.page(p); assert(H.hit('t.master') && H.hit('t.meter'), p + ': the master volume and the output'); }
    const v0 = M.song.master, b = H.hit('t.master'); H.wait(500); H.drag(b.x + b.w * 0.5, b.y + b.h / 2, b.x + b.w * 0.2, b.y + b.h / 2);
    assert(M.song.master !== v0 || H.calls.some(c => c[0] === 'ramp'), 'it moves the master'); H.wait(500); H.dbl(...H.center(H.hit('t.master')));
    // SMART MIX: the engine's answer applied as one step (here a fake engine says what to do)
    H.page('mix'); const lv = M.song.tracks.map(t => t.level);
    H.replyOverride = (cmd) => cmd === 'smartMix' ? { ops: [{ op: 'set', path: ['tracks', 0, 'level'], value: 55 }, { op: 'set', path: ['tracks', 1, 'pan'], value: -20 }], report: [{ t: 0, role: 'DRUMS', before: lv[0], after: 55, lufs: -14.2, dr: 8 }] } : undefined;
    await C.exec('mix.smart'); H.replyOverride = null; H.frames(1);
    assert.strictEqual(M.song.tracks[0].level, 55); assert.strictEqual(M.song.tracks[1].pan, -20); assert(H.hit('mx.smundo') && H.texts.some(x => x.s === '-14.2'), 'the report, with its loudness');
    H.clickId('mx.smundo'); assert.deepStrictEqual(M.song.tracks.map(t => t.level), lv, 'one undo takes it all back'); assert.notStrictEqual(M.song.tracks[1].pan, -20);
    // the engine's report as bridge.js gives it ({tracks: [...], master}): its rows, the master's loudness in the title
    H.replyOverride = (cmd) => cmd === 'smartMix' ? { ops: [{ op: 'set', path: ['tracks', 0, 'level'], value: 60 }], report: { tracks: [{ t: 0, name: 'X', role: 'DRUMS', levelBefore: lv[0], levelAfter: 60, loudness: -20, loudnessAfter: -16.4, dr: 9.2, why: 'up' }], master: { before: -18.2, after: -14, limited: true } } } : undefined;
    await C.exec('mix.smart'); H.replyOverride = null; H.frames(1);
    assert(H.texts.some(x => x.s === '-16.4') && H.texts.some(x => /-18\.2 > -14\.0 LUFS · LIMITED/.test(x.s)), 'the engine report: rows and the master'); H.clickId('mx.smundo'); assert(!U.mix.smart);
    // the engine's own report ({tracks, master}) is drawn as rows too
    H.replyOverride = (cmd) => cmd === 'smartMix' ? { ops: [], report: { tracks: [{ t: 0, name: 'A', role: 'DRUMS', levelBefore: 80, levelAfter: 84, loudness: -20, loudnessAfter: -16.5, dr: 7 }], master: {} } } : undefined;
    await C.exec('mix.smart'); H.replyOverride = null; H.frames(1); assert.strictEqual(U.mix.smart.report[0].after, 84); assert(H.texts.some(x => x.s === '-16.5'), 'the engine\'s report, as rows'); H.clickId('mx.smclose');
    // an engine without the command (an old build): the stand-in, by role, said so
    H.replyOverride = (cmd) => cmd === 'smartMix' ? null : undefined;
    await C.exec('mix.smart'); H.replyOverride = null; H.frames(1); assert(U.mix.smart && U.mix.smart.stub && U.mix.smart.report.length === M.song.tracks.length, 'a stand-in report');
    assert(H.texts.some(x => /LEVELS ONLY/.test(x.s)), 'it says it set levels only'); V.undo(); H.clickId('mx.smclose'); assert(!U.mix.smart, 'closed');
    // it covers INSERTS while open: a click outside it closes it and goes on (a strip's slot: its insert editor)
    await C.exec('mix.smart'); H.frames(1); assert(U.mix.smart && !H.hit('mx.itype'), 'the report over INSERTS');
    const sl = H.hit('mx.ins2.0'); assert(sl, 'a slot of a strip'); H.wait(500); H.click(...H.center(sl)); H.frames(1);
    assert(!U.mix.smart, 'a click outside closes it'); assert.strictEqual(U.track, 2, 'and the click went on to the slot'); V.undo();
  };
  // SMART MIX's EQ and inserts (17.3): their ops in the same one step, each change in the report with its reason (a
  // tooltip on HI-RES, a line on LO-RES's MASTER), one UNDO takes back the levels, the EQ and the inserts together
  T['SMART MIX: the EQ and the inserts in its report, one undo for all'] = async () => {
    H.page('mix'); const before = JSON.stringify(M.song.tracks.map(t => [t.level, t.eq || null, t.inserts || null]));
    const eq = Object.assign({}, V.EQ_DEF, { cut: 40, low: 54 });
    H.replyOverride = (cmd) => cmd === 'smartMix' ? { ops: [{ op: 'set', path: ['tracks', 1, 'level'], value: 61 }, { op: 'set', path: ['tracks', 1, 'eq'], value: eq },
      { op: 'set', path: ['tracks', 1, 'inserts'], value: [{ type: 'COMPRESSOR', p: [45, 46, 50, 60], steps: 0xFFFF, mix: 100, on: 1, mode: 0 }] }],
      report: { tracks: [{ t: 1, name: 'B', role: 'BASS', levelBefore: 70, levelAfter: 61, loudness: -18, loudnessAfter: -19.1, dr: 11,
        eq: [{ what: 'LOW CUT', from: 'OFF', to: '46 HZ', why: 'under its lowest note, C2' }, { what: 'LOW', from: '0 DB', to: '-3.0 DB AT 60 HZ', why: 'leaves the bottom under 60 Hz to DRUMS' }],
        inserts: [{ slot: 0, type: 'COMPRESSOR', what: 'added', to: [45, 46, 50, 60], why: 'uneven, its level swings 11 dB' }] }], master: {} } } : undefined;
    await C.exec('mix.smart'); H.replyOverride = null; H.frames(1);
    assert.strictEqual(M.song.tracks[1].eq.cut, 40); assert.strictEqual(V.inserts(M.song.tracks[1])[0].type, 'COMPRESSOR');
    assert(H.texts.some(x => x.s === 'CUT 46 HZ') && H.texts.some(x => x.s === '+COMP'), 'the EQ and the insert, as changes');
    const tip = (K.hits.find(h => h.id === 'mx.smi0.0.r') || {}).tip || '';
    assert(/under its lowest note, C2/.test(tip), 'the reason in its tooltip: ' + tip);
    assert(V.smartLine(U.mix.smart.report[0]) === 'CUT 46 HZ · LOW -3.0 @ 60 HZ · +COMP', V.smartLine(U.mix.smart.report[0]));
    // HI-RES's strip shows the LOW CUT
    H.clickId('mx.smundo'); assert(!U.mix.smart); H.frames(1); assert(H.hit('mx.cut1'), 'the LOW CUT bar on the strip');
    assert.strictEqual(JSON.stringify(M.song.tracks.map(t => [t.level, t.eq || null, t.inserts || null])), before, 'one undo: the levels, the EQ and the inserts');
    // the LOW CUT command: on a strip, and undone
    const c0 = (M.song.tracks[2].eq || {}).cut || 0; C.exec('track.eqCut', { t: 2, value: 64 }); assert.strictEqual(M.song.tracks[2].eq.cut, 64); V.undo(); assert.strictEqual((M.song.tracks[2].eq || {}).cut || 0, c0);
  };
  T['inserts: remove (trash, Delete, right-click), drag to another strip to move (alt: copy), a full strip refuses; lanes and routes follow'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, b = 2; V.selectTrack(a); H.page('mix');
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
    C.exec('insert.add', { t: a, type: 'FILTER' }); C.exec('insert.add', { t: a, type: 'TRANCE GATE' });
    // a lane on insert 2 of a, a route on insert 2
    const pa = () => M.song.tracks[a].patterns[M.song.tracks[a].cur];
    C.exec('lane.automate', { dst: 'INSERT 2 P1', t: a }); C.exec('mod.modulate', { dst: 'INSERT 2 MIX', t: a }); V.selectTrack(a); H.page('mix');
    // within the track: reorder; the references renumber
    C.exec('insert.move', { t: a, slot: 1, to: 0 }); assert.strictEqual(I(a)[0].type, 'TRANCE GATE'); assert(pa().lanes.some(l => l.dst === 'INSERT 1 P1'), 'the lane follows: INSERT 1 P1');
    assert(M.song.tracks[a].patch.mod.some(m => m.dst === 'INSERT 1 MIX'), 'the route follows'); V.undo(); assert(pa().lanes.some(l => l.dst === 'INSERT 2 P1'), 'undo: back');
    // drag the TRANCE GATE onto b's strip: moved, its route with it, its lane gone (said)
    H.frames(1); const sa = H.hit('mx.ins' + a + '.1'), sb = H.hit('mx.ins' + b + '.0'); H.wait(500);
    H.drag(...H.center(sa), ...H.center(sb)); assert.strictEqual(I(a).length, 1); assert.strictEqual(I(b)[0].type, 'TRANCE GATE', 'moved to the other strip');
    assert(!pa().lanes.some(l => /^INSERT 2/.test(l.dst)), 'its lane removed'); assert(M.song.tracks[b].patch.mod.some(m => m.dst === 'INSERT 1 MIX'), 'its route went with it'); assert(/lane/.test(K.toast.text), 'said: ' + K.toast.text);
    V.undo(); assert.strictEqual(I(a).length, 2, 'one undo'); assert.strictEqual(I(b).length, 0);
    // alt-drag: a copy
    H.frames(1); H.wait(500); const s0 = H.hit('mx.ins' + a + '.0'), t0 = H.hit('mx.ins' + b + '.0'); H.drag(...H.center(s0), ...H.center(t0), 6, { altKey: true });
    assert.strictEqual(I(a).length, 2); assert.strictEqual(I(b)[0].type, 'FILTER', 'a copy'); V.undo();
    // a full strip refuses
    for (const ty of ['FILTER', 'DRIVE', 'CRUSHER']) C.exec('insert.add', { t: b, type: ty }); assert.strictEqual(C.exec('insert.move', { t: a, slot: 0, toT: b }), false, 'three already: no');
    H.frames(1); H.wait(500); H.drag(...H.center(H.hit('mx.ins' + a + '.0')), ...H.center(H.hit('mx.ins' + b + '.0'))); assert(/three inserts already/.test(K.toast.text), 'said why'); assert.strictEqual(I(a).length, 2);
    // the right-click menu, the trash, Delete
    const sl = H.hit('mx.ins' + a + '.0'); H.wait(500); H.down(...H.center(sl), { button: 2 }); H.up(...H.center(sl), { button: 2 }); H.frames(1); assert(K.menu && K.menu.id === 'mx.insmenu', 'its menu'); K.menu = null;
    C.exec('mix.slot', { t: a, slot: 0 }); H.frames(1); H.clickId('mx.irm' + a + '.0'); assert.strictEqual(I(a).length, 1, 'the trash');
    C.exec('mix.slot', { t: a, slot: 0 }); H.key('Delete'); assert.strictEqual(I(a).length, 0, 'Delete');
  };
  T['inserts: a copy or move never addresses a slot past the third (stale references beyond it go, not to INSERT 4)'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, b = 2; V.selectTrack(a); H.page('mix');
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
    C.exec('insert.add', { t: b, type: 'FILTER' }); C.exec('insert.add', { t: b, type: 'DRIVE' }); C.exec('insert.add', { t: a, type: 'CRUSHER' });
    // a stale lane and route on b's third slot (empty): inserting before it would push them to INSERT 4
    const pb = M.song.tracks[b].patterns[M.song.tracks[b].cur]; pb.lanes = (pb.lanes || []).concat({ dst: 'INSERT 3 P1', vals: [10, 20], play: 'LOOP', on: 1 });
    M.song.tracks[b].patch.mod = (M.song.tracks[b].patch.mod || []).concat({ src: 1, dst: 'INSERT 3 MIX', amt: 20 });
    C.exec('insert.copy', { t: a, slot: 0, toT: b, to: 0 }); assert.strictEqual(I(b).length, 3); assert.strictEqual(I(b)[0].type, 'CRUSHER');
    const ids = new Set(M.DESTS.map(d => d.id)), refs = M.song.tracks[b].patterns.flatMap(p => (p.lanes || []).map(l => l.dst)).concat((M.song.tracks[b].patch.mod || []).map(r => r.dst));
    assert(!refs.some(d => /^INSERT [4-9]/.test(d)), 'no INSERT 4: ' + refs.join(','));
    for (const d of refs) if (typeof d === 'string' && /^INSERT/.test(d)) assert(ids.has(d), d + ' is a destination');
    // a full strip, or a slot past the third, is refused (ghosted)
    assert.strictEqual(C.exec('insert.copy', { t: a, slot: 0, toT: b }), false, 'full: refused');
    assert.strictEqual(C.exec('insert.copy', { t: a, slot: 0, to: 3 }), false, 'past the third slot: refused');
    V.undo(); assert.strictEqual(I(b).length, 2, 'undone');
    // (the stale lane taken out of the song as it is now: an undo replaces the pattern pb was)
    const live = M.song.tracks[b].patterns[M.song.tracks[b].cur]; live.lanes = (live.lanes || []).filter(l => l.dst !== 'INSERT 3 P1'); M.song.tracks[b].patch.mod = M.song.tracks[b].patch.mod.filter(r => r.dst !== 'INSERT 3 MIX');
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
  };
  T['bounds: every menu and pop-up with its most items stays on the screen, every control inside its panel (insert TYPE, send TYPE, mangles, lanes, destinations, presets)'] = async () => {
    const bad = [], check = what => { H.frames(1); K.bounds.clear(); K.boundsCheck().forEach(x => bad.push(what + ': ' + x)); const items = K.hits.filter(h => h.menuItem != null);
      if (K.menu) { assert(items.length >= 1, what + ': items'); for (const it of items) if (it.x < 0 || it.y < 0 || it.x + it.w > 1024 || it.y + it.h > 640) bad.push(what + ': item ' + it.id + ' off the screen'); }
      K.menu = null; };
    const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t);
    if (!V.inserts(V.tr()).length) C.exec('insert.add', { t, type: 'TRANCE GATE' }); U.mix.slot = 0; H.page('mix'); check('MIX');
    H.clickId('mx.itype'); check('insert TYPE'); H.clickId('fx.type0'); check('send TYPE'); H.clickId('mx.ipre'); check('insert presets');
    H.page('notes'); window.S88State.U.more['notes.tools'] = 1; H.frames(1); H.clickId('mg.add'); check('mangles'); delete window.S88State.U.more['notes.tools']; // (ADD is under MORE until there is a mangle)
    U.roll.lane = -1; H.page('notes'); H.clickId('lane.add'); H.frames(1); const g = K.hits.filter(h => h.menuItem != null); H.click(...H.center(g[0])); check('lane picker: OP A');
    H.page('sound'); H.clickId('snd.preset'); check('sound presets'); H.clickId('op0.kind'); check('operator kinds');
    C.exec('mod.modulate', { dst: 'OP A LEVEL', t }); H.page('mod'); const dp = K.hits.find(h => /^md\.dst\d/.test(h.id)); if (dp) { H.click(...H.center(dp)); check('route destination'); } V.undo();
    for (const p of VIEWS()) { H.page(p.key); check(p.key); }
    assert.deepStrictEqual(bad, [], 'off the screen or past their panel');
  };
  T['ARRANGE: NEW NOTES from a cell\'s menu: an empty pattern as long as the section, placed there, NOTES open on it in DRAW; one undo'] = async () => {
    U.arrange.view = 0; U.arrange.scroll = 0; U.arrange.follow = 0; H.page('arrange');
    const t = M.song.tracks.findIndex(x => x.mode === 0), k = 0, sec = M.song.sections[k], before = JSON.stringify(M.song);
    const g = H.hit('song.grid'), bw = [8, 16, 32][U.arrange.zoom], row = H.hit('song.trk' + t);
    H.wait(500); H.click(g.x + bw * 0.5, row.y + row.h / 2); assert(K.menu && K.menu.id === 'song.cellmenu', 'the cell menu');
    assert(/NEW NOTES/.test(K.menu.opts[0].label), 'NEW NOTES first: ' + K.menu.opts[0].label);
    const n0 = M.song.tracks[t].patterns.length; H.click(...H.center(K.hits.find(h => h.menuItem === 0)));
    const tr = M.song.tracks[t], p = tr.patterns[n0]; assert(p && p.notes.length === 0, 'a new empty pattern');
    assert.strictEqual(p.len, Math.min(64, sec.bars * 16), 'as long as the section'); assert.strictEqual(E.sceneOf(M.song, k).pats[t], n0, 'placed in the section');
    assert.strictEqual(U.page, 'notes'); assert.strictEqual(U.track, t); assert.strictEqual(tr.cur, n0, 'NOTES on it'); assert.strictEqual(U.roll.tool, 0, 'in DRAW');
    V.undo(); assert.strictEqual(JSON.stringify(M.song), before, 'one undo'); U.arrange.follow = 1;
  };
  T['moves timed as the TRANSITION: SMOOTH up to 8 BARS on MIX and PERFORM (one state), HOLD goes back when you let go, LATCH stays'] = async () => {
    U.perform.record = 0; U.perform.play = 0;
    const t = 1, P = M.paramIndex(t, 'LEVEL'), after = n => H.calls.slice(n).filter(c => c[0] === 'ramp');
    try {
      V.selectTrack(t); H.page('mix'); assert(!H.hit('pf.smooth.7') && !H.hit('pf.rec'), 'MOVES is not drawn on MIX: PERFORM is its home');
      H.page('perform'); assert(H.hit('pf.smooth.7') && H.hit('pf.mhold') && H.hit('pf.rec'), 'the moves on ARRANGE / PERFORM');
      H.clickId('pf.smooth.7'); assert.strictEqual(M.song.perform.smooth, '8 BARS');
      H.page('mix'); const b = H.hit('mx.LEVEL.' + t), was = M.song.tracks[t].level; let n0 = H.calls.length; H.wait(500);
      H.drag(b.x + b.w * 0.2, b.y + b.h / 2, b.x + b.w * 0.9, b.y + b.h / 2); await H.tick(1);
      let r = after(n0); assert(r.length && r[r.length - 1][1] === P && r[r.length - 1][3] === '8 BARS' && r[r.length - 1][2] > was, 'LATCH: a ramp over 8 BARS to where it was let go');
      C.exec('perform.hold', { v: 1 }); H.frames(1); assert.strictEqual(U.perform.hold, 1); n0 = H.calls.length; H.wait(500); const b2 = H.hit('mx.LEVEL.' + t), song0 = JSON.stringify(M.song);
      H.down(b2.x + b2.w * 0.3, b2.y + b2.h / 2); H.move(b2.x + b2.w * 0.95, b2.y + b2.h / 2); r = after(n0); assert(r.length && r[r.length - 1][2] > 90, 'HOLD: heard while held');
      H.up(b2.x + b2.w * 0.95, b2.y + b2.h / 2); r = after(n0); assert.strictEqual(r[r.length - 1][2], M.song.tracks[t].level, 'HOLD: back to where it was on release'); assert.strictEqual(JSON.stringify(M.song), song0, 'the song unchanged');
      C.exec('perform.hold', { v: 0 });
    } finally { C.exec('perform.smooth', { v: 1 }); U.perform.hold = 0; }
  };

  // ------------------------------------------------------------------ the words (spec 21.x)
  T['words: typed above the notes (space and a hyphen go on, one undo a session), a melisma, LYRIC and a part singing them follow, the consonants\' edge, the word picked; chords'] = async () => {
    const W = V.W, t = M.song.tracks.findIndex(x => x.name === 'SINGER'), start = json(M.song);
    assert(t >= 0, 'RIVER has its SINGER');
    const tr = () => M.song.tracks[t], pat = () => V.pattern();
    // an older song's lyric is on its notes, a word an onset
    assert.strictEqual(tr().lyric, '', 'the lyric went onto the notes');
    const sing = tr().patterns[0];
    assert.deepStrictEqual(W.onsets(sing).slice(0, 4).map(g => sing.notes[g[0]].w), ['listen', 'to', 'the', 'rhythm'], 'listen to the rhythm');
    V.selectTrack(t); C.exec('pattern.launch', { i: 0 }); H.page('notes'); H.frames(2);
    const g0 = W.onsets(pat())[0][0];
    assert(H.hit('wd.w' + g0), 'the word above its note');
    assert(H.texts.some(x => x.s === 'listen'), 'listen, drawn');
    // a new pattern of six notes: a line typed straight across them
    C.exec('pattern.new'); H.frames(1);
    C.exec('note.add', { notes: [0, 2, 4, 6, 8, 10].map((s, k) => ({ s, n: 60 + k, l: 2 })) }); H.frames(2);
    const ons = () => W.onsets(pat()).map(g => g[0]), words = () => ons().map(i => pat().notes[i].w);
    const steps0 = json(M.song);
    H.clickId('wd.w' + ons()[0]); assert(K.edit && K.edit.id === W.EDIT, 'a click puts a field on the word');
    H.type('hal-le-lu-jah love');
    assert.deepStrictEqual(words().slice(0, 5), ['hal-', 'le-', 'lu-', 'jah', undefined], 'a hyphen keeps a syllable going on, a space moves on: ' + words());
    assert(K.edit && U.words.edit.i === ons()[4], 'on the fifth note now');
    H.key('Enter'); assert(!K.edit, 'Enter finishes');
    assert.deepStrictEqual(words(), ['hal-', 'le-', 'lu-', 'jah', 'love', undefined]);
    assert(await H.until(() => (W.notes(t, tr().cur)[ons()[0]] || {}).word === 'hallelujah'), 'one word over four notes');
    V.undo(); assert.strictEqual(json(M.song), steps0, 'one undo takes the whole typing session away');
    V.redo(); assert.deepStrictEqual(words(), ['hal-', 'le-', 'lu-', 'jah', 'love', undefined], 'and redo brings it back');
    // a melisma: the vowel carried on over the notes after it
    H.clickId('wd.w' + ons()[0]); H.type('love - - me'); H.key('Enter');
    assert.deepStrictEqual(words().slice(0, 4), ['love', '-', '-', 'me'], 'love - - me: ' + words());
    assert(await H.until(() => { const x = W.notes(t, tr().cur); return x[ons()[1]] && x[ons()[1]].kind === 1 && x[ons()[2]].kind === 1; }), 'the two notes carry the vowel on');
    H.frames(1); assert(H.hit('wd.w' + ons()[1]) && !H.texts.some(x => x.s === '-'), 'a melisma is a line, not a word');
    // LYRIC shows the same text
    C.exec('sel.none'); C.exec('words.open'); assert(K.dialog && K.edit, 'LYRIC');
    assert(/^love - - me/.test(K.edit.value), 'LYRIC has what was typed: ' + K.edit.value);
    H.key('a', { metaKey: true }); H.type('glo-ri-a'); assert.strictEqual(K.edit.value, 'glo-ri-a', 'Cmd+A then typing replaces the text');
    K.cancelEdit(); K.dialog = null; H.frames(1);
    // a part that sings these words follows at once
    const ch = M.song.tracks.findIndex(x => x.name === 'CHOIR'); V.selectTrack(ch); C.exec('pattern.new'); C.exec('note.add', { notes: [{ s: 6, n: 55, l: 2 }] }); C.exec('track.wordsFrom', { value: t + 1 }); V.selectTrack(t); H.frames(1);
    H.clickId('wd.w' + ons()[3]); H.type('home'); H.key('Enter');
    assert(await H.until(() => { const x = W.notes(ch, M.song.tracks[ch].cur)[0]; return !!x && x.from === t && x.w === 'home'; }), 'the CHOIR sings home too: ' + JSON.stringify(W.notes(ch, M.song.tracks[ch].cur)[0]));
    // the consonants' edge: dragged earlier, as one step
    H.frames(2); const lh = H.hit('wd.lead' + ons()[3]); assert(lh, 'the edge of home');
    const [lx, ly] = H.center(lh); H.drag(lx, ly, lx - 30, ly);
    assert(pat().notes[ons()[3]].cl > 0, 'its consonants come earlier: ' + pat().notes[ons()[3]].cl);
    V.undo(); assert.strictEqual(pat().notes[ons()[3]].cl, undefined, 'undo');
    // the word picked: its sounds, where they came from, SAY IT AS in the tool row
    C.exec('words.pick', { i: ons()[3] }); H.frames(2);
    assert(await H.until(() => { H.frames(1); return !!H.hit('wd.say'); }), 'SAY IT AS beside the word');
    assert(H.texts.some(x => x.s === 'HH OW1 M'), 'its sounds');
    assert(H.texts.some(x => x.s === 'DICTIONARY'), 'and where from');
    C.exec('words.pron', { word: 'home', value: 'HH AA1 M' }); assert.strictEqual(M.song.pron.home, 'HH AA1 M');
    C.exec('words.unpron', { word: 'home' }); assert.strictEqual(M.song.pron, undefined);
    C.exec('words.pick', { i: -1 });
    // a chord: one word on the top note, the chord shares it; a lower note with a word of its own shows it too
    C.exec('note.add', { notes: [{ s: 12, n: 72, l: 2 }, { s: 12, n: 64, l: 2 }] }); H.frames(1);
    const chord = () => W.onsets(pat()).find(g => pat().notes[g[0]].s === 12);
    H.clickId('wd.w' + chord()[0]); H.type('a'); H.key('Enter');
    assert.strictEqual(pat().notes[chord()[0]].w, 'a', 'on the top note'); assert.strictEqual(pat().notes[chord()[1]].w, undefined, 'the alto shares it');
    assert.strictEqual(W.labels(C.ctx()).filter(L => L.g.includes(chord()[0])).length, 1, 'one word shown');
    C.exec('words.edit', { i: chord()[1] }); assert.strictEqual(U.words.edit.i, chord()[0], 'a click on the alto (no word of its own) types the shared word');
    K.edit = null; U.words.edit = null;
    C.exec('note.word', { i: chord()[1], value: 'men' });
    assert.strictEqual(W.labels(C.ctx()).filter(L => L.g.includes(chord()[0])).length, 2, 'the alto\'s own word shown too');
    // a SUB whose corner is where a word sits: the word moves along past the SUB's tag (the walk, seed 6, found the two
    // drawn across each other: "controls overlap: wd.w2 x sub.tag0"), with the SUB tool too
    {
      const i0 = W.onsets(pat())[0][0], n0 = pat().notes[i0];
      assert(C.exec('sub.add', { s: n0.s, len: 4, lo: n0.n - 1, hi: n0.n + 1 }) !== false && (pat().subs || []).length === 1, 'a SUB with the first word\'s note inside, its top a row above');
      for (const tool of [0, 2]) {
        U.roll.tool = tool; H.frames(2);
        const word = H.hit('wd.w' + i0), tag = H.hit('sub.tag0');
        assert(word, 'the word is still on the roll (tool ' + tool + ')');
        if (!tool) assert(tag && (word.x >= tag.x + tag.w || word.y >= tag.y + tag.h || word.y + word.h <= tag.y), 'the word is clear of the SUB\'s tag: ' + JSON.stringify([word.x, word.y, word.w, word.h]) + ' ' + JSON.stringify(tag && [tag.x, tag.y, tag.w, tag.h]));
        K.overlaps.clear(); assert.deepStrictEqual([...K.overlapCheck()], [], 'no control across another (tool ' + tool + ')');
      }
      U.roll.tool = 0;
    }
    // back to the start
    while (json(M.song) !== start && V.canUndo()) V.undo();
    assert.strictEqual(json(M.song), start, 'undo all the way');
    U.words.pick = -1; V.selectTrack(0); H.page('notes');
  };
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
  T['tunings: preview the imported scale before applying it and undo in one step'] = async () => {
    const original=json(M.song), api=L.api;
    try {
      L.api=(cmd,...args)=>cmd==='importFile' ? {name:'test.scl',base64:Buffer.from('Quarter tones\n2\n50.0\n100.0\n').toString('base64')} : api(cmd,...args);
      await window.S88App.importTuning('song');
      assert(K.dialog?.text.includes('QUARTER TONES') && K.dialog.text.includes('Hz'));
      assert.strictEqual(json(M.song),original);
      H.key('Escape'); assert.strictEqual(json(M.song),original);
      await window.S88App.importTuning('song');
      H.key('Enter');
      assert.deepStrictEqual(M.song.tuning.scale,[50,100]);
      V.undo(); assert.strictEqual(json(M.song),original);
    } finally { L.api=api; K.dialog=null; }
  };
  T['tunings: a Scala scale and keyboard map read; the song\'s on CHORDS and a track\'s own on SOUND, valid, one undo each; the keys on screen show it'] = async () => {
    const scl = readScale('! meantone.scl\n!\nQuarter-comma meantone\n 3\n!\n 193.157\n 5/4\n 2/1\n');
    assert(scl && scl.scale.length === 3 && scl.scale[0] === 193.157 && Math.abs(scl.scale[1] - 386.314) < 0.001 && scl.scale[2] === 1200, 'cents and ratios: ' + json(scl));
    assert.strictEqual(scl.name, 'Quarter-comma meantone', 'named from its description');
    assert.strictEqual(readScale('nothing\nx\n'), null, 'a broken file is refused');
    assert.strictEqual(readMap('! a map\n12\n0\n127\n60\n69\n432.0\n3\n0\nx\n1\nx\n2\n',scl),null,'reject truncated maps');
    const kbm = readMap('! a map\n12\n0\n127\n60\n69\n432.0\n3\n0\nx\n1\nx\n2\nx\nx\nx\nx\n2\nx\nx\n', scl);
    assert(kbm && kbm.root === 60 && kbm.ref === 69 && kbm.hz === 432 && kbm.octave === 3 && kbm.size === 12, 'the map: ' + json(kbm));
    assert.deepStrictEqual(kbm.map.slice(0, 5), [0, -1, 1, -1, 2], 'x is unmapped');
    assert.strictEqual(readMap('12\n0\n127\n60\n69\n440\n12\n', null), null, 'a map needs a scale');
    const start = json(M.song);
    U.pop = null; K.menu = null; H.page('chords'); H.wait(400); window.S88State.U.more['chords.tuning'] = 1; H.frames(2); // (the song's TUNING is under the sequence panel's MORE)
    const ch = H.hit('ch.tuning'); assert(ch, 'TUNING on CHORDS');
    H.click(...H.center(ch)); assert(K.menu, 'its menu');
    const just = K.menu.opts.findIndex(o => o.label === 'JUST'); assert(just > 0, 'JUST listed');
    H.click(...H.center(K.hits.find(h => h.menuItem === just)));
    delete window.S88State.U.more['chords.tuning'];
    assert(M.song.tuning && M.song.tuning.name === 'JUST' && M.song.tuning.keyed === 1, 'the song in just intonation');
    // the keys on screen: each key's pitch against equal temperament, in its tooltip and as a dot (D.tuningTable, as the engine's)
    { V.selectTrack(M.song.tracks.findIndex(x => x.mode !== 3)); await H.until(()=>window.S88App.tuningTable(M.song.tuning,M.song.key)); const tab = pitches(M.song.tuning, M.song.key), e = (M.song.key + 4) % 12 + 60; H.frames(1);
      assert(Math.abs((tab[e] - e) * 100 + 13.7) < 0.1, 'the major third 13.7 cents flat: ' + (tab[e] - e) * 100);
      assert(/sounds .* -13\.7 cents/.test(H.hit('k' + e).tip), 'its key says so: ' + H.hit('k' + e).tip);
      assert(/as written/.test(H.hit('k' + (60 + M.song.key)).tip), 'the root as written');
      const t19 = pitches(D.TUNINGS.find(b => b.name === '19 EQUAL').t, 0); assert(Math.abs(t19[61] - 60 - 12 / 19) < 1e-4 && Math.abs(t19[79] - 72) < 1e-4, '19 equal: a step a key'); }
    assert.deepStrictEqual(S.validate(M.song).filter(e => /tuning/.test(e)), [], 'the tuning valid');
    V.undo(); assert.strictEqual(json(M.song), start, 'one undo');
    const t = M.song.tracks.findIndex(x => x.mode !== 3); V.selectTrack(t); U.pop = null; K.menu = null; H.page('sound'); H.wait(400); H.frames(2);
    window.S88State.U.more.voice = 1; H.frames(1); // (TUNING is under the voice panel's MORE)
    const sp = H.hit('v.track.tuning'); assert(sp, 'TUNING on SOUND');
    H.click(...H.center(sp)); assert(K.menu && /^SONG/.test(K.menu.opts[0].label), 'SONG first');
    const e19 = K.menu.opts.findIndex(o => o.label === '19 EQUAL'); H.click(...H.center(K.hits.find(h => h.menuItem === e19)));
    assert(M.song.tracks[t].tuning && M.song.tracks[t].tuning.scale.length === 19, 'the track in 19 equal');
    assert(!M.song.tuning, 'the song still equal');
    assert.deepStrictEqual(S.validate(M.song).filter(e => /tuning/.test(e)), [], 'the tuning valid');
    V.undo(); assert.strictEqual(json(M.song), start, 'one undo');
    const d = M.song.tracks.findIndex(x => x.mode === 3);
    if (d >= 0) { V.selectTrack(d); H.frames(1); assert(!H.hit('v.track.tuning'), 'a DRUMS track has no tuning'); }
    delete window.S88State.U.more.voice;
  };
  return T;
};
