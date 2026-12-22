// The synthesis kinds past DRUM (docs/STELLATE88.md 57): PHYS, ADD, SPECTRA, VECTOR, SPLICE, SHAPER, FORMANT, CHAOS, and
// FM6 and FM4 (70, a whole FM voice an operator: its own editor, tests/ui/fm.js). The
// screens build an operator's editor from the engine's table (M.KINDS, held equal to Kinds.cpp by tests/s88kinds.cpp):
// each kind is picked as any other, starts where the table's defaults put it, shows its MODEL and the fields of the
// model it is on, and is priced in the chip's budget.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, D = window.S88D;
  const T = {};
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);

  T['kinds: each new kind of operator is picked, priced, and shows its MODEL and that model\'s fields'] = async () => {
    const start = V.clone(M.song);
    window.S88State.U.more.ops = 1; // (pan, unison and the rest: under the operators' MORE)
    V.selectTrack(trackOfMode(0)); H.page('sound');
    const names = Object.keys(M.KINDS);
    assert.deepStrictEqual(names, ['PHYS', 'ADD', 'SPECTRA', 'VECTOR', 'SPLICE', 'SHAPER', 'FORMANT', 'CHAOS', 'FM6', 'FM4', 'PIANO', 'WIND', 'BRASS', 'BUILT', 'GUITAR', 'STRUCK', 'NET', 'WILD']);
    for (const ty of names) {
      const kd = M.KINDS[ty];
      assert(D.OPTYPES.includes(ty) && D.OPTYPE_TIP[ty] === kd.tip && kd.tip.length <= 80, ty + ': a kind with its tip');
      C.exec('op.kind', { k: 0, type: ty }); H.page('sound');
      const op = V.patch().ops[0];
      assert.strictEqual(op.type, ty); assert.strictEqual(op.unison, 1, ty + ': one voice');
      for (const [key, v] of Object.entries(M.OP_TYPE_DEFAULTS[ty] || {})) assert.deepStrictEqual(op[key], v, ty + ': starts with ' + key + ' ' + v);
      assert(H.hit('op0.model') && H.hit('op0.level') && H.hit('op0.pan'), ty + ': its model, level and pan');
      assert.strictEqual(M.OP_COST[ty], kd.cost, ty + ': priced');
      for (let w = 0; w < kd.models.length; ++w) {
        op.wave = w; H.page('sound');
        const fs = M.kindFields(op);
        assert(fs.length >= 1 && fs.length <= 9, ty + ' ' + kd.models[w] + ': ' + fs.length + ' fields'); // (SPECTRA's PARTICLES has nine, spec 57.11: a sample and eight on the radar)
        assert.strictEqual(new Set(fs.map(f => f[0])).size, fs.length, ty + ' ' + kd.models[w] + ': a knob has one name at a time');
        for (const f of fs) assert(f[1].length <= 8 && f[2].length <= 80, ty + ': ' + f[1] + ' fits');
        for (const f of fs) if (!['partials', 'sample', 'table', 'fm'].includes(f[0])) assert(H.texts.some(x => x.s === f[1]), ty + ' ' + kd.models[w] + ': ' + f[1] + ' is on the card');
      }
    }
    // LO-RES: the OPERATOR view has the kind's MODEL row (its other rows are the same fields, from the same table, below)
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      for (const ty of names) {
        C.exec('op.kind', { k: 0, type: ty }); U.op = 0; U.lo.scr = {}; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2);
        const op = V.patch().ops[0], shown = H.texts.map(x => x.s).join(' | ');
        assert(/MODEL/.test(shown), ty + ' in LO-RES: its MODEL row: ' + shown.slice(0, 300));
        assert(K.hits.some(h => h.cmd), ty + ' in LO-RES: rows to touch');
        assert(H.texts.some(x => x.s === M.KINDS[ty].models[op.wave]), ty + ' in LO-RES: the model it is on, named');
      }
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
    M.song = start; V.selectTrack(0); H.page('sound');
  };
  T['kinds: ADD RESYNTH kept (57.8): a sample chosen is analysed and kept, its partials drawn as bars and edited, LO-RES too; LIVE until then; undo'] = async () => {
    const start = V.clone(M.song), over0 = H.replyOverride;
    // the browser's engine with the ROM's samples, answering resynthOf as the worklet does (the harness's has none)
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..', 'ui');
    const m = await require(path.join(root, 's88engine.js'))({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
    m._s88_init(48000, 128);
    const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    { const lib = fs.readFileSync(path.join(root, 'samples.wav')), pb = m._malloc(lib.length); m.HEAPU8.set(lib, pb); m._s88_load_library(str(fs.readFileSync(path.join(root, 'samples.json'), 'utf8')), pb, lib.length); }
    H.replyOverride = (/** @type {string} */ cmd, /** @type {unknown[]} */ args) => { if (cmd !== 'resynthOf') return over0 ? over0(cmd, args) : undefined; const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
    try {
      V.selectTrack(trackOfMode(0)); U.op = 0; H.page('sound');
      C.exec('op.kind', { k: 0, type: 'ADD' }); C.exec('op.value', { k: 0, key: 'wave', value: 1 }); H.page('sound');
      const op = () => V.patch().ops[0];
      assert(!op().rs && H.hit('op0.parts') && H.texts.some(x => x.s === 'LIVE') && H.hit('op0.rs'), 'RESYNTH with nothing kept: the drawn partials, LIVE, and ANALYSE');
      const n0 = window.S88Doc.history.length;
      await C.exec('op.sample', { k: 0, group: 'CHOIR AAH' }); H.page('sound');
      const rs = op().rs;
      assert(rs && rs.r.length === 16 && rs.a.length >= 2 && rs.a.length <= 32 && rs.a.every(f => f.length === 16) && rs.g > 0 && rs.hop > 0, 'the sample chosen, its analysis kept: ' + JSON.stringify(rs || {}).slice(0, 120));
      assert(Math.abs(rs.r[0] - 1) < 0.3 && rs.a.some(f => f.some(v => v === 100)), 'the first partial near the note, the loudest at 100');
      assert.strictEqual(window.S88Doc.history.length, n0 + 1, 'one undo step: the sample and its analysis');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
      assert(H.hit('op0.rsparts') && !H.texts.some(x => x.s === 'LIVE'), 'its bars on the card');
      // a bar drawn: the second partial at 40 at its loudest, its envelope kept in shape
      const was = rs.a.map(f => f[1]), peak = Math.max(...was);
      const b = H.hit('op0.rsparts'), bw = (b.w - 4) / 17;
      H.click(b.x + 2 + 1.5 * bw, b.y + b.h - 2 - (b.h - 4) * 0.4);
      const now = op().rs.a.map(f => f[1]), p2 = Math.max(...now);
      assert(Math.abs(p2 - 40) <= 4 && now.every((v, i) => Math.abs(v - Math.min(100, was[i] * p2 / peak)) < 0.2), 'the second partial drawn to ' + p2 + ', its envelope scaled');
      C.exec('op.rsPartial', { k: 0, h: 16, value: 25 }); assert.strictEqual(op().rs.n, 25, 'the noise bar');
      C.exec('op.rsPartial', { k: 0, h: 0, value: 0 }); assert(op().rs.a.every(f => f[0] === 0), 'a partial drawn to nothing');
      // ANALYSE again: the sample's own partials back
      await C.exec('op.resynth', { k: 0 }); assert.deepStrictEqual(op().rs, rs, 'ANALYSE again: as found, the same each time');
      // LO-RES: ANALYSE and the bars
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try {
        C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2);
        assert(K.hits.some(h => h.cmd === 'op.resynth'), 'LO-RES: ANALYSE');
        U.lo.scr['lo.op'] = { y: 160, v: 0, max: 2000 }; H.frames(2);
        assert(H.hit('op0.rsparts'), 'LO-RES: the kept bars, further down');
      } finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
    } finally { H.replyOverride = over0; M.song = start; V.selectTrack(0); H.page('sound'); }
  };
  T['kinds: the band prices a patch as the screen and the engine do, a kind\'s unison and CHORUS included (57.6)'] = () => {
    const B = window.S88.band;
    for (const [ty, kd] of Object.entries(M.KINDS)) assert.deepStrictEqual(B.KIND_UNI[ty], kd.models.map((_, m) => (kd.uni >> m) & 1), ty + ': the band knows which models take unison');
    let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) % n; };
    assert.deepStrictEqual(B.FILTER_COST, M.FILTER_LIB.map(f => f[2]), 'the band knows each filter type\'s slots');
    const types = Object.keys(M.OP_COST);
    for (let i = 0; i < 400; ++i) {
      const ops = [0, 1, 2, 3].map(() => ({ type: types[rnd(types.length)], wave: rnd(40), unison: 1 + rnd(9), choir: 1 + rnd(5), chorus: rnd(3) ? 0 : 1.005, sync: rnd(6) ? 0 : 1, ring: rnd(8) ? 0 : 1 }));
      const p = { ops, filter: rnd(M.FILTER_LIB.length), drive: rnd(2), bits: rnd(2) ? 16 : 8, rate: rnd(2), crush: rnd(3) ? 0 : 1, age: rnd(3) ? 0 : 1 };
      assert.strictEqual(B.patchCost(p), M.patchCost(p), 'the band and the screen price ' + JSON.stringify(p));
    }
    const shaper = { ops: [{ type: 'SHAPER', wave: 0, unison: 4 }] }, reed = { ops: [{ type: 'PHYS', wave: 0, unison: 4 }] };
    assert.strictEqual(B.patchCost(shaper), 8, 'SHAPER in a unison of four: 2 slots a voice, four voices');
    assert.strictEqual(B.patchCost(reed), 4, 'a REED takes no unison: one voice');
    assert.strictEqual(B.patchCost({ ops: [{ type: 'OSC', wave: 0, unison: 1, chorus: 2.01 }] }), 2, 'CHORUS on a single voice doubles it');
  };
  T['kinds: BUILT: a model is an instrument, its knobs and spokes its controls; a note sounds; a script\'s own, saved with the song, refused in words'] = async () => {
    const A = window.S88App, start = V.clone(M.song), fs = require('fs');
    const poly = M.song.tracks.findIndex(t => t.mode === 0);
    V.selectTrack(poly); U.op = 0; H.page('sound');
    C.exec('op.kind', { k: 0, type: 'BUILT' }); H.page('sound');
    const kd = M.KINDS.BUILT, lib = n => JSON.parse(fs.readFileSync(require.resolve('../../ui/spl/instruments/' + n + '.json'), 'utf8'));
    assert.strictEqual(kd.models.length, 15, 'fifteen instruments shipped');
    // each model's spokes are its instrument's controls, named as the description names them
    const files = ['struck-string', 'plucked-string', 'clavi', 'bowed-bar', 'reed-pipe', 'flutepiano', 'hammered-voice', 'tromborgan', 'saxoflute', 'kettle', 'pickup-string', 'slap-tube', 'bowed-plate', 'wind-harp', 'prepared-string'];
    const seen = new Set();
    for (let w = 0; w < files.length; ++w) {
      C.exec('op.value', { k: 0, key: 'wave', value: w }); H.page('sound');
      const op = V.patch().ops[0], names = M.kindFields(op).map(f => f[1]), d = lib(files[w]);
      assert.deepStrictEqual(names, d.controls.map(c => c.name), kd.models[w] + ': its knobs are its controls');
      assert.deepStrictEqual(V.kindSpokes(op, 0).map(q => q.args.key), M.kindFields(op).map(f => f[0]), kd.models[w] + ': a spoke a control');
      for (const n of names) assert(H.texts.some(x => x.s === n), kd.models[w] + ': ' + n + ' on the card');
      seen.add(names.join(','));
      assert.strictEqual(M.opCost(op), Math.max(8, M.BUILT_SLOTS[w]), kd.models[w] + ': priced at its slots');
    }
    assert(seen.size >= 9, 'picking another instrument changes the spokes (' + seen.size + ' different sets)');
    // a note through the engine (WebAssembly): sounding, finite
    const listen = (key) => {
      H.eng('allOff'); H.engAudio(0.3, 0);
      H.eng('noteOn', [poly, key, 100]);
      let e = 0, n = 0, bad = 0;
      H.engAudio(0.5, 0, 220, (L, R) => { for (let i = 0; i < L.length; ++i) { const v = L[i] + R[i]; if (!Number.isFinite(v)) ++bad; e += v * v; ++n; } });
      H.eng('noteOff', [poly, key, 64]);
      return { rms: Math.sqrt(e / Math.max(1, n)), bad };
    };
    for (const w of [0, 5, 8, 11, 12, 13, 14]) {
      C.exec('op.value', { k: 0, key: 'wave', value: w }); H.frames(1);
      const r = listen(w === 5 ? 64 : 57);
      assert(r.bad === 0 && r.rms > 1e-3, kd.models[w] + ' sounds through the engine: rms ' + r.rms);
    }
    // a script's own instrument: run, put on the operator, priced, saved with the song and loaded again
    H.replyOverride = (cmd, args) => cmd === 'builtCheck' ? H.eng(cmd, args) : undefined;
    try {
      const src = fs.readFileSync(require.resolve('../../ui/spl/instruments/plucked-string.spl'), 'utf8').replace('instrument("PLUCKED STRING")', 'instrument("MY PLUCK")');
      const r = await A.splRun(src); H.frames(2);
      assert(r.ok, 'the instrument script runs: ' + r.error);
      const op = V.patch().ops[U.op | 0];
      assert.strictEqual(op.type, 'BUILT'); assert.strictEqual(op.inst.instrument, 'MY PLUCK', 'the script\'s instrument on the operator');
      assert.deepStrictEqual(M.kindFields(op).map(f => f[1]), op.inst.controls.map(c => c.name), 'its knobs its controls');
      assert(op.inst.slots > 0 && M.opCost(op) === Math.max(8, op.inst.slots), 'priced as the engine prices it');
      const again = JSON.parse(JSON.stringify(M.song));
      assert.strictEqual(again.tracks[poly].patch.ops[U.op | 0].inst.instrument, 'MY PLUCK', 'the description travels in the song');
      const r2 = listen(57);
      assert(r2.bad === 0 && r2.rms > 1e-3, 'the script\'s own sounds: rms ' + r2.rms);
      // refused: a part of no kind, and one too heavy, in words
      const before = JSON.stringify(M.song);
      const bad = await A.splRun('use "instrument"\nlet i = instrument("NOPE")\npart(i, "x", "kazoo", {}, [])\npart(i, "s", "string.wave", {}, [])\nexcite(i, "x", "s")\nplay(i, ["x"], [], 0.2, 1, 0)\ndesign.instrument inst=i'); H.frames(1);
      assert(!bad.ok && /kazoo/i.test(bad.error) && JSON.stringify(M.song) === before, 'a broken instrument is refused in words and changes nothing: ' + bad.error);
      let heavy = 'use "instrument"\nlet i = instrument("HEAVY")\npart(i, "m", "mallet", {}, [])\n';
      for (let k = 0; k < 4; ++k) heavy += 'part(i, "p' + k + '", "plate", {}, [])\n';
      heavy += 'excite(i, "m", "p0")\nplay(i, ["m"], [], 0.2, 1, 0)\ndesign.instrument inst=i';
      const hv = await A.splRun(heavy); H.frames(1);
      assert(JSON.stringify(M.song) === before, 'one too heavy changes nothing');
      assert(!hv.ok && /heavy/i.test(hv.error), 'and is refused in words: ' + hv.error);
    } finally { H.replyOverride = undefined; }
    M.song = start; V.selectTrack(0); H.page('sound');
  };
  T['kinds: NET: the guide\'s script puts a patch of joined units on the operator, it sounds, a broken one is refused in words'] = async () => {
    const A = window.S88App, start = V.clone(M.song), fs = require('fs');
    const poly = M.song.tracks.findIndex(t => t.mode === 0);
    V.selectTrack(poly); U.op = 0; H.page('sound');
    const listen = (key) => {
      H.eng('allOff'); H.engAudio(0.3, 0);
      H.eng('noteOn', [poly, key, 100]);
      let e = 0, n = 0, bad = 0;
      H.engAudio(0.5, 0, 220, (L, R) => { for (let i = 0; i < L.length; ++i) { const v = L[i] + R[i]; if (!Number.isFinite(v)) ++bad; e += v * v; ++n; } });
      H.eng('noteOff', [poly, key, 64]);
      return { rms: Math.sqrt(e / Math.max(1, n)), bad };
    };
    H.replyOverride = (cmd, args) => cmd === 'net.check' ? H.eng(cmd, args) : undefined;
    try {
      const guide = fs.readFileSync(require.resolve('../../docs/MODELLER-GUIDE.md'), 'utf8');
      const r = await A.splRun(guide.split('```spl\n')[1].split('```')[0]); H.frames(2);
      assert(r.ok, 'the script runs: ' + r.error);
      const op = V.patch().ops[U.op | 0];
      assert.strictEqual(op.type, 'NET'); assert.strictEqual(op.net.slots.length, 3);
      const l = listen(57); assert(l.bad === 0 && l.rms > 1e-3, 'it sounds: rms ' + l.rms);
      const before = JSON.stringify(M.song);
      const bad = await A.splRun('design.net net={slots: [{unit: "harp"}]}'); H.frames(1);
      assert(!bad.ok && /harp/i.test(bad.error) && JSON.stringify(M.song) === before, 'refused in words, nothing changed: ' + bad.error);
    } finally { H.replyOverride = undefined; }
    M.song = start; V.selectTrack(0); H.page('sound');
  };
  return T;
};
