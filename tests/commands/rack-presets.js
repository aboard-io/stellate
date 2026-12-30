// AN INSTRUMENT AS A PLUG-IN (docs/RACKS.md): a synth put on a track in one step, its presets stepped through, changed, kept, used on
// another track, renamed, sent out and read in; its case opened; and all of it one undo at a time.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, Doc = window.S88Doc, P = window.S88RackPresets, K = window.S88Hosts, W = window.S88Wholes;
  const is = t => P.of(M.song, t), graph = t => M.song.micro[K.at(M.song, t).design].graph, first = async () => { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); await P.ready(); C.exec('track.select', { t: 1 }); };
  const tidy = () => K.saved().filter(q => /^Test /.test(q.name)).forEach(q => K.forget(q.name));
  T['rack preset: load, change, keep, use again'] = async () => {
    await first(); tidy(); const start = Doc.history.length;
    assert(await C.exec('instrument.load', { id: 'rack:sb-chorus6' })); assert.equal(Doc.history.length, start + 1, 'one step');
    assert.deepEqual([is(1).id, is(1).changed, is(1).mine, M.song.tracks[1].name], ['rack:sb-chorus6', false, false, '6 VOICE + CHORUS']);
    assert(!C.when('instrument.save', {}), 'what came with the app is not written over');
    const key = K.params(M.song, 1).find(p => p.name === 'HPF CUTOFF' || /hpf/.test(p.key)).key, knob = t => K.knob(M.song, t, key).value;
    C.exec('track.knob', { t: 1, key, value: 40 }); assert(is(1).changed);
    assert(await C.exec('instrument.saveAs', { name: 'Test bells' })); assert.deepEqual([is(1).name, is(1).mine, is(1).changed], ['Test bells', true, false]);
    assert.deepEqual(P.list('sb-chorus6').map((/** @type {{id:string}} */ p) => p.id).sort(), [
      'mine:instruments/Test bells', 'rack:sb-chorus6', 'rack:sb-chorus6-brass', 'rack:sb-chorus6-pad',
      'rack:sb-chorus6-pluck', 'rack:sb-chorus6-strings', 'rack:sb-chorus6-sub-bass'
    ]); assert.equal(await C.exec('instrument.saveAs', { name: 'Test bells' }), false, 'a name is not taken by mistake');
    // on a track of its own, with settings of its own
    const n = M.song.tracks.length; assert(await C.exec('instrument.add', { id: 'mine:instruments/Test bells' })); assert.equal(M.song.tracks.length, n + 1); assert.equal(Math.round(knob(n)), 40);
    C.exec('track.knob', { t: n, key, value: 20 }); assert.deepEqual([Math.round(knob(1)), is(1).changed, is(n).changed], [40, false, true]);
    // SAVE writes over it, and Undo has the old one back
    const src = K.kept('Test bells').src; C.exec('track.select', { t: n }); assert(await C.exec('instrument.save', {})); assert.notEqual(K.kept('Test bells').src, src); Doc.undo(); assert.equal(K.kept('Test bells').src, src);
    assert(await C.exec('instrument.rename', { name: 'Test bells', to: 'Test chimes' })); assert.deepEqual([is(1).name, is(n).name, !!K.kept('Test bells')], ['Test chimes', 'Test chimes', false]); Doc.undo(); assert(K.kept('Test bells') && !K.kept('Test chimes'));
    tidy();
  };
  T['rack preset: a saved rack leaves another track’s effects and wiring intact'] = async () => {
    await first(); tidy();
    const name = 'Test echoes', id = 'mine:instruments/' + name;
    const grid = (/** @type {number} */ t) => M.gridOf(M.song.tracks[t]);
    try {
      assert(await C.exec('instrument.load', { t: 1, id: 'rack:eurorack-undertones' }));
      assert(C.exec('insert.mix', { t: 1, slot: 0, value: 41 }));
      assert(C.exec('insert.add', { t: 1, type: 'FUZZLAB' }));
      assert(await C.exec('instrument.saveAs', { t: 1, name }));
      assert(C.exec('insert.add', { t: 2, type: 'DELAYLAB' }));
      assert(C.exec('insert.mix', { t: 2, slot: 0, value: 33 }));
      assert(C.exec('insert.add', { t: 2, type: 'VERBLAB' }));
      assert(C.exec('grid.join', { t: 2, from: 0, to: 1, kind: 'highs', level: 75 }));
      const before = grid(2);
      const { data } = await K.read(K.write(M.song, 1));
      assert(C.exec('instrument.put', { t: 2, data }));
      assert.deepEqual(grid(2).inserts.slice(2), before.inserts);
      Doc.undo(); assert.deepEqual(grid(2), before);
      assert(await C.exec('instrument.load', { t: 2, id }));
      const loaded = grid(2);
      assert.equal(loaded.inserts[0].mix, 41);
      assert.deepEqual(loaded.inserts.slice(2), before.inserts);
      assert.deepEqual(loaded.joins[0], before.joins[0]);
      assert(await C.exec('instrument.load', { t: 2, id }));
      assert.deepEqual(grid(2), loaded);
      assert(C.exec('track.duplicate', { t: 2 }));
      assert.deepEqual(grid(3), loaded);
      assert(C.exec('insert.move', { t: 3, slot: 0, to: 2 }));
      assert(K.brought(grid(3).inserts[2]));
      assert(C.exec('insert.type', { t: 3, slot: 2, value: 'FILTERLAB' }));
      assert(!K.brought(grid(3).inserts[2]));
      const changed = grid(3), text = H.W.S88SongSpl.write(M.song);
      await C.exec('song.init', {}, { confirmed: true });
      const read = await H.W.S88App.splRun(text);
      assert(read.ok, read.error);
      assert.deepEqual(grid(3), changed);
      assert.deepEqual(grid(2), loaded);
      assert(await C.exec('instrument.load', { t: 2, id: 'rack:sb-chorus6' }));
      assert.deepEqual(grid(2), before);
      assert(C.exec('track.select', { t: 3 }));
      assert(C.exec('sound.init', {}));
      assert.deepEqual(grid(3).inserts, changed.inserts.slice(1));
      Doc.undo(); assert.deepEqual(grid(3), changed);
    } finally { K.forget(name); }
  };
  T['rack preset: a copy of the track is its own'] = async () => {
    await first(); await C.exec('instrument.load', { id: 'rack:orrery' }); C.exec('track.duplicate', { t: 1 });
    const p = K.params(M.song, 2).find(q => !q.why && q.slot < 0 && q.max > q.min); C.exec('track.knob', { t: 2, key: p.key, value: p.value === p.max ? p.min : p.max });
    assert.deepEqual([is(1).changed, is(2).changed, is(2).id], [false, true, 'rack:orrery']);
    C.exec('track.select', { t: 2 }); assert(await C.exec('instrument.step', { by: 1 })); assert.equal(is(2).id, 'rack:orrery-abacus'); assert.equal(is(1).id, 'rack:orrery'); assert(await C.exec('instrument.step', { by: -1 })); assert.equal(is(2).changed, false);
  };
  T['rack preset: the case opened, a module put in, and kept'] = async () => {
    await first(); tidy(); await C.exec('instrument.load', { id: 'rack:sb-chorus6' }); const before = JSON.stringify(M.song), played = JSON.stringify(M.songForEngine(M.song));
    assert(C.exec('rack.open', {})); const g = graph(1); assert(g.case && g.case.hp > W.size(W.list(g)[0].whole).hp, 'there is room beside it');
    assert(!C.when('rack.open', {}));
    const m = window.S88App.splModules.find(q => q.lib === 'east' && q.fn === 'oscillator'); await C.exec('rack.module', { def: { lib: 'east', fn: 'oscillator', title: m.title, args: m.args } });
    assert(await C.exec('instrument.saveAs', { name: 'Test open' })); assert.equal(is(1).of, 'sb-chorus6', 'it is kept with the synth it began as');
    let file = ''; const was = window.S88Host.download; window.S88Host.download = (_, b) => { file = new TextDecoder().decode(b); return true; }; try { await C.exec('instrument.export', {}); } finally { window.S88Host.download = was; }
    Doc.undo(); Doc.undo(); Doc.undo(); assert.equal(JSON.stringify(M.song), before, 'closed again'); assert.equal(JSON.stringify(M.songForEngine(M.song)), played); assert(!K.kept('Test open'));
    assert(await C.exec('instrument.import', { src: file })); assert.deepEqual([is(1).name, is(1).of, graph(1).nodes.length > g.nodes.length], ['Test open', 'sb-chorus6', true]); tidy();
  };
  T['rack preset: any knob takes an LFO or a line, in one step'] = async () => {
    await first(); await C.exec('instrument.load', { id: 'rack:sb-chorus6' }); const A = window.S88App, at = key => 'tracks.1.host:' + key, free = K.params(M.song, 1).filter(p => p.slot < 0 && !p.why), before = JSON.stringify(M.song), steps = Doc.history.length;
    const to = A.destAt(at(free[0].key)); assert.deepEqual([to.id, to.key], ['RACK 1', free[0].key]);
    assert.notEqual(C.exec('mod.wire', { src: 2, dst: to.id, amt: 25, key: to.key }), false); assert.equal(Doc.history.length, steps + 1, 'one step'); assert.equal(K.knob(M.song, 1, free[0].key).slot, 0); assert.equal(Math.round(K.knob(M.song, 1, free[0].key).value * 100), Math.round(free[0].value * 100), 'the knob stays where it is');
    assert(M.song.tracks[1].patch.mod.some(m => m.dst === 'RACK 1' && m.amt === 25)); Doc.undo(); assert.equal(JSON.stringify(M.song), before);
    // the twelve places are lent: what nothing moves makes room, and what is moved keeps its own
    C.exec('mod.wire', { src: 2, dst: 'RACK 1', amt: 25, key: free[0].key }); for (const p of free.slice(1, 14)) { const d = A.destAt(at(p.key)); if (d?.key) { const r = K.assignOps(M.song, 1, p.key); assert(!r.error); window.S88Doc.dispatch(r.ops, {}); } }
    assert.equal(K.knob(M.song, 1, free[0].key).slot, 0, 'the one an LFO moves is not taken away');
    C.exec('auto.add', { track: 1, param: 'host:' + free[3].key }); assert(K.knob(M.song, 1, free[3].key).slot >= 0, 'a line moves it');
  };
  T['rack preset: what goes on which track'] = async () => {
    await first(); assert.equal(await C.exec('instrument.load', { id: 'rack:orrery', t: 0 }), false, 'a drum track plays pads'); const n = M.song.tracks.length;
    assert(await C.exec('instrument.add', { id: P.list('boom')[0].id })); assert.deepEqual([M.song.tracks[n].mode, is(n).of, is(n).changed], [3, 'boom', false]);
    assert.equal(await C.exec('instrument.load', { id: 'rack:nothing-here', t: 1 }), false);
    assert(!JSON.stringify(M.songForEngine(M.song)).includes('"preset"'), 'the engine is not sent it');
  };
  return T;
};
