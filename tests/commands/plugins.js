// Hosted plug-ins on the page's side (ui/os/app/host-io-commands.js, M.host in ui/bridge.js; the app's: tests/s88host.cpp):
// what the song keeps of one, its automation, its states in a saved song, and what the app tells of it.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const { M } = H, C = window.S88C, S = window.S88Schema, L = window.S88L, A = window.S88App;
  const T = /** @type {Record<string, () => Promise<void>>} */ ({});
  const at = { t: 1, slot: 0 }, ref = 'sha256:' + 'ab'.repeat(32);
  const own = (/** @type {number} */ t = 1) => M.song.tracks[t].extPlugins;
  /** what the app tells of a state from a plug-in's own window @param {any} [more] */
  const told = more => ({ ...at, pluginId: 'a.b', serial: 5, song: M.song.id, before: [''], stateRef: ref, ...more });
  const load = (/** @type {any} */ more = {}) => C.exec('plugin.load', { ...at, plugin: { opened: 1, pluginId: 'a.b', name: 'ONE', format: 'VST3' }, ...more });

  T['plugins: a setting, a macro and a KEY are the song\'s, and each can be undone'] = async () => {
    load();
    C.exec('plugin.param', { ...at, id: 4000000000, value: 0.25, name: 'DEPTH' });
    C.exec('plugin.param', { ...at, id: 4000000000, value: 0.5 });
    assert.deepStrictEqual(own()[0].params, [{ id: 4000000000, value: 0.5, name: 'DEPTH' }]);
    C.exec('plugin.macroMap', { ...at, index: 2, id: 7, name: 'WET', hi: 0.5 });
    assert(own()[0].macroMap[2].paramId === 7 && own()[0].macroMap[2].hi === 0.5 && own()[0].macroNames[2] === 'WET');
    C.exec('plugin.key', { ...at, key: 0 }); assert.strictEqual(own()[0].key, 0);
    assert.deepStrictEqual(S.validate(M.song), []);
    C.exec('plugin.state', { ...at, stateRef: ref });
    assert(own()[0].stateRef === ref && !own()[0].params.length, 'a state has its settings in it');
    C.exec('edit.undo'); assert(own()[0].stateRef === '' && own()[0].params.length === 1);
    C.exec('plugin.state', { ...at, stateRef: 'sha256:../../x' }); assert.strictEqual(own()[0].stateRef, '', 'only a name is one');
  };
  T['plugins: a macro goes along with the setting its window moved, in one step of undo, but not one a line of automation has'] = async () => {
    load();
    for (const [index, id] of [[2, 7], [3, 8]]) C.exec('plugin.macroMap', { ...at, index, id, value: 0.25 });
    A.auto.ensureLane({ track: 1, param: 'plugin:0:8' });
    M.host.onStates([told({ macros: [{ index: 2, value: 0.75 }, { index: 3, value: 0.9 }] })]);
    assert.deepStrictEqual([own()[0].stateRef, own()[0].macros[2], own()[0].macros[3]], [ref, 0.75, 0.25]);
    C.exec('edit.undo'); assert.deepStrictEqual([own()[0].stateRef, own()[0].macros[2]], ['', 0.25]);
    C.exec('edit.redo'); assert.deepStrictEqual([own()[0].stateRef, own()[0].macros[2]], [ref, 0.75]);
  };
  T['plugins: a track has four places and one instrument'] = async () => {
    for (let k = 0; k < 5; ++k) C.exec('plugin.load', { t: 1, plugin: { pluginId: 'p' + k, isInstrument: k < 2 } });
    assert.deepStrictEqual(own().map((/** @type {any} */ p) => p.pluginId + p.slot), ['p10', 'p21', 'p32', 'p43'], 'another instrument takes the place of the first');
    assert.strictEqual(M.song.tracks[1].name, 'P1', 'and its track is called by it');
  };
  T['plugins: a sound of ours put on a track takes the instrument of another maker off, and undo brings it back'] = async () => {
    C.exec('plugin.load', { t: 1, plugin: { pluginId: 'fx' } }); C.exec('plugin.load', { t: 1, plugin: { pluginId: 'keys', isInstrument: 1 } });
    A.auto.ensureLane({ track: 1, param: 'plugin:1:7' }); A.auto.ensureLane({ track: 1, param: 'plugin:0:7' });
    C.exec('sound.put', { sound: { patch: M.patch({ name: 'OURS' }) }, name: 'OURS' }, { at: { track: 1 } });
    assert.deepStrictEqual(own().map((/** @type {any} */ p) => p.pluginId), ['fx']);
    assert.deepStrictEqual(M.song.automation.map((/** @type {any} */ l) => l.target.param), ['plugin:0:7']);
    window.S88Doc.undo();
    assert.deepStrictEqual([own().length, M.song.automation.length], [2, 2]);
  };
  T['plugins: its lanes go with it, and its KEY follows the track it names'] = async () => {
    load(); C.exec('plugin.key', { ...at, key: 0 });
    A.auto.ensureLane({ track: 1, param: 'plugin:0:7' }); A.auto.ensureLane({ track: 1, param: 'cutoff' });
    C.exec('track.move', { from: 0, to: 2 });
    assert(own(0)[0].key === 2 && M.song.automation[0].target.track === 0);
    C.exec('track.remove', { t: 2 }); assert.strictEqual(own(0)[0].key, -1);
    C.exec('plugin.remove', { t: 0, slot: 0 });
    assert.deepStrictEqual(M.song.automation.map((/** @type {any} */ l) => l.target.param), ['cutoff']);
  };
  T['plugins: the engine plays their lanes, and the page keeps its hands off'] = async () => {
    load(); C.exec('plugin.param', { ...at, id: 7, value: 0.25, name: 'DEPTH' });
    const target = { track: 1, param: 'plugin:0:7' }, level = M.song.tracks[1].level;
    require('../../ui/song-automation.js'); assert.strictEqual(window.S88Automation.goes(M.song, { target }), null);
    A.sdk.paramApply(target, 0.9); assert.strictEqual(M.song.tracks[1].level, level);
    const lane = A.auto.ensureLane(target); assert(lane.points[0].val === 0.25 && lane.name === 'DEPTH');
    assert.deepStrictEqual(S.validate(M.song), []);
  };
  const nameOf = (/** @type {string} */ data) => 'sha256:' + require('crypto').createHash('sha256').update(Buffer.from(data, 'base64')).digest('hex');
  const ABC = { data: 'QUJD', ref: nameOf('QUJD') }, DEF = { data: 'REVG', ref: nameOf('REVG') };
  /** the app's side of it (src/host/SongPlugins.cpp), as strict as that is @param {Map<string, string>} kept */
  const app = (kept, full = false) => (/** @type {string} */ cmd, /** @type {any[]} */ args) => {
    if (cmd === 'host.statesOut') return args[0].refs.filter((/** @type {string} */ r) => kept.has(r)).map((/** @type {string} */ ref) => ({ ref, data: kept.get(ref) }));
    if (cmd !== 'host.statesIn') return undefined;
    const well = args[0].states.filter((/** @type {any} */ x) => nameOf(x.data) === x.ref), damaged = args[0].states.filter((/** @type {any} */ x) => !well.includes(x)).map((/** @type {any} */ x) => x.ref);
    if (!full) for (const x of well) kept.set(x.ref, x.data);
    return { ok: true, kept: full ? [] : well.map((/** @type {any} */ x) => x.ref), damaged };
  };
  const P = window.S88PNG;
  const png = async (/** @type {any} */ change) => { const file = JSON.parse(JSON.stringify(M.song)); change(file); return P.exportSong(JSON.stringify(file), M, []); };
  T['plugins: a saved song takes their states along, and gives back those it names and no others'] = async () => {
    const mac = new Map([[ABC.ref, ABC.data], [DEF.ref, DEF.data]]), other = new Map();
    H.replyOverride = app(mac);
    load(); C.exec('plugin.state', { ...at, stateRef: ABC.ref });
    const file = await L.songPNG('PLUGGED');
    assert.deepStrictEqual(JSON.parse((await P.importSong(file)).json).pluginStates, [ABC]);
    H.replyOverride = app(other);
    const song = await L.songFromPNG(file);
    assert.deepStrictEqual([...other], [[ABC.ref, ABC.data]], 'they are there before the song is anybody\'s to play');
    assert(song.tracks[1].extPlugins[0].stateRef === ABC.ref && !('pluginStates' in song));
    other.clear(); await L.songFromPNG(await png((/** @type {any} */ f) => { f.pluginStates = [ABC, DEF, ABC, { ref: '../../x', data: 'QUJD' }, null]; }));
    assert.deepStrictEqual([...other.keys()], [ABC.ref]);
  };
  T['plugins: a state that is damaged is told of, and one that cannot be kept stays in the song'] = async () => {
    H.replyOverride = app(new Map());
    load(); C.exec('plugin.state', { ...at, stateRef: ABC.ref });
    const bad = await png((/** @type {any} */ f) => { f.pluginStates = [{ ref: ABC.ref, data: 'REVG' }]; }), good = await png((/** @type {any} */ f) => { f.pluginStates = [ABC]; });
    const into = async (/** @type {Uint8Array} */ b) => window.S88PluginStates.outOf(JSON.parse((await P.importSong(b)).json));
    assert.deepStrictEqual(await into(bad), { lost: ['ONE (' + M.song.tracks[1].name + ')'], held: [] });
    H.replyOverride = app(new Map(), true);
    const song = await L.songFromPNG(good); assert.deepStrictEqual(song.pluginStates, [ABC]);
    assert.deepStrictEqual(S.validate(S.migrate(song)), []); assert(A.setSong(song));
    assert.deepStrictEqual(JSON.parse((await P.importSong(await L.songPNG())).json).pluginStates, [ABC], 'and goes into its next file');
    assert.strictEqual((await window.S88PluginStates.into({ tracks: M.song.tracks })).length, 1, 'without it, what is missing has a name');
  };
  T['plugins: a browser keeps only what is what its name says'] = async () => {
    M.plugin = false;
    try {
      assert.strictEqual(await M.host.stateIn({ ref: ABC.ref, data: DEF.data }), 'damaged'); assert.strictEqual(await M.host.stateIn({ ref: ABC.ref, data: '!' }), 'damaged');
      assert.deepStrictEqual(await M.host.statesOut([ABC.ref]), []);
      assert.strictEqual(await M.host.stateIn(ABC), 'kept'); assert.strictEqual(await M.host.stateIn({ ref: ABC.ref, data: DEF.data }), 'damaged');
      assert.deepStrictEqual(await M.host.statesOut([ABC.ref, DEF.ref]), [ABC], 'the good one is not written over');
      H.replyOverride = (/** @type {string} */ cmd) => { if (cmd === 'savePreset') throw new Error('full'); return undefined; };
      assert.strictEqual(await M.host.stateIn(DEF), 'no');
    } finally { M.plugin = true; }
  };
  T['plugins: a file that unpacks to more than there is room for is refused, not read'] = async () => {
    const small = await P.deflate(new Uint8Array(1 << 20)); assert(small.length < 4096);
    await assert.rejects(P.inflate(small, 1 << 16), /too large/); assert.strictEqual((await P.inflate(small, 1 << 20)).length, 1 << 20);
  };
  T['plugins: what is done in its own window becomes a step of the song, and how it is does not'] = async () => {
    const asked = /** @type {string[]} */ ([]), order = /** @type {string[]} */ ([]);
    let took = /** @type {any} */ (null);
    H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => {
      order.push(cmd);
      if (!cmd.startsWith('host.')) return undefined;
      asked.push(cmd);
      if (cmd === 'host.tookStates') took = args[0].states;
      return cmd === 'host.slots' ? { slots: [{ slotId: 't1.p0', t: 1, slot: 0, state: 'Loading' }], states: [] } : { ok: true };
    };
    load(); await M.host.start();
    assert(asked.includes('host.follow') && M.host.health['t1.p0'].state === 'Loading');
    const tell = (/** @type {any} */ x) => H.listeners.s88host.forEach((/** @type {any} */ f) => f(JSON.stringify(x)));
    const before = JSON.stringify(M.song);
    tell({ slots: [{ slotId: 't1.p0', t: 1, slot: 0, state: 'Crashed', error: 'It crashed' }], states: [] });
    assert(M.host.health['t1.p0'].error && JSON.stringify(M.song) === before, 'it is this machine\'s');
    tell({ slots: [], states: [told({ pluginId: 'another' })] }); assert.strictEqual(own()[0].stateRef, '', 'it is for the one that said it');
    assert.deepStrictEqual(took, [{ ...at, serial: 5, stateRef: ref, ok: false }], 'and the app hears that it was not taken');
    tell({ slots: [], states: [told({ song: 'another' })] }); assert.strictEqual(own()[0].stateRef, '', 'for the song it was done to');
    tell({ slots: [], states: [told({ before: [ABC.ref] })] }); assert.strictEqual(own()[0].stateRef, '', 'and not over one that it does not know of');
    tell({ slots: [], states: [told()] }); assert.strictEqual(own()[0].stateRef, ref); order.length = 0;
    tell({ slots: [], states: [told()] }); assert(took[0].ok && own()[0].stateRef === ref, 'told twice, it is there once');
    tell({ slots: [], states: [told({ before: ['', ref], stateRef: DEF.ref })] });
    assert(took[0].ok && order.findIndex(c => /Song|Values/.test(c)) < order.lastIndexOf('host.tookStates'), 'the song gets there before the answer: ' + order);
    C.exec('edit.undo'); assert.strictEqual(own()[0].stateRef, ref);
    C.exec('edit.undo'); assert.strictEqual(own()[0].stateRef, '');
    tell({ slots: [{ slotId: 't1.p0', state: 'Empty' }], states: [] }); assert(!('t1.p0' in M.host.health));
    delete H.listeners.s88host;
  };
  /** a page of the app with hosting on, and what it is asked to render @param {(job: any) => any} makes @param {() => Promise<void>} f */
  const inApp = async (makes, f) => {
    const hosting = M.hosting;
    window.S88Export || require('../../ui/export-core.js'); require('../../ui/native-render.js'); require('../../ui/export-page.js');
    H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => cmd === 'host.stemLayout' ? { tracks: 32, groups: 4, sends: 8 } : cmd === 'host.render' ? makes(args[0])
      : cmd === 'host.listPlugins' ? [{ opened: 1, pluginId: 'a.b', name: 'ONE', format: 'VST3' }] : cmd === 'host.statesHere' ? args[0].refs : cmd.startsWith('host.') ? { ok: true } : undefined;
    M.hosting = true;
    try { await M.host.listPlugins(); await f(); } finally { M.hosting = hosting; }
  };
  T['plugins: freezing a track has the app render it, with the plug-ins it needs, and it plays everywhere'] = async () => {
    let job = /** @type {any} */ (null), other = 0;
    await inApp(j => { job = j; return { media: 77 }; }, async () => {
      load(); C.exec('plugin.key', { ...at, key: 0 });
      assert.deepStrictEqual(A.unfrozen(M.song), [1]);
      assert(await C.exec('track.freeze', { t: 1 }), A.printWhy());
      assert.deepStrictEqual([job.take, job.needs.sort(), job.from], [[1], [0, 1], 0]);
      const song = JSON.parse(job.song); assert(song.tracks[1].level === 100 && song.tracks[1].extPlugins.length === 1);
      assert(job.times.length === job.to + 1 && job.times[16] > 0);
      assert.deepStrictEqual([M.song.tracks[1].freeze.media, A.unfrozen(M.song)], [77, []]);
      assert(!JSON.parse(M.songForEngine()).tracks[1].extPlugins?.length, 'its plug-ins are not opened while its take plays');
      C.exec('track.move', { from: 0, to: 2 }); other = M.song.tracks.findIndex((/** @type {any} */ x) => x.freeze);
      assert(other === 0 && !M.song.tracks[0].freeze.stale, 'its KEY went elsewhere, and is the same');
      C.exec('plugin.param', { t: 0, slot: 0, id: 4, value: 0.5 }); assert(M.song.tracks[0].freeze, 'not before its plug-ins play');
      await H.tick(5); assert(!M.song.tracks[0].freeze, 'here it can play as it is now');
      C.exec('edit.undo'); assert.deepStrictEqual([M.song.tracks[0].freeze, own(0)[0].params.length], [{ media: 77 }, 0], 'and it was one step');
    });
    M.plugin = false; // (a browser)
    try {
      C.exec('plugin.param', { t: 0, slot: 0, id: 4, value: 0.5 });
      assert(M.song.tracks[0].freeze.stale, 'where it cannot be opened, its take is all there is of it');
      assert.strictEqual(await C.exec('track.freeze', { t: 0 }), false); assert(/ONE/.test(A.printWhy()), 'and no silence takes its place');
    } finally { M.plugin = true; }
  };
  T['plugins: a render that fails or is stopped changes nothing, and says why'] = async () => {
    let end = /** @type {(x: any) => void} */ (() => {}), stopped = 0;
    await inApp(() => ({ error: 'ONE (BASS): It crashed' }), async () => {
      load(); const before = M.song;
      assert.strictEqual(await C.exec('track.freeze', { t: 1 }), false);
      assert.strictEqual(A.printWhy(), 'ONE (BASS): It crashed'); assert.strictEqual(M.song, before);
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => cmd === 'host.render' ? new Promise(ok => { end = ok; }) : cmd === 'host.renderStop' ? (stopped = args[0].id, end({ stopped: 1 }), true) : reply(cmd, args);
      const going = C.exec('track.freeze', { t: 1 });
      for (let i = 0; i < 50; ++i) await Promise.resolve();
      assert(A.isPrinting(1)); C.exec('track.freezeStop', { t: 1 });
      assert.strictEqual(await going, false); assert(stopped > 0 && !A.isPrinting(1) && M.song === before);
    });
  };
  T['plugins: a freeze stopped at any stage makes nothing and leaves no take, and two at once do not mix'] = async () => {
    const kept = /** @type {any[]} */ ([]);
    let renders = 0, go = /** @type {(x: any) => void} */ (() => {});
    await inApp(() => ({ media: 90 }), async () => {
      const reply = H.replyOverride, stopAt = (/** @type {string} */ stage) => {
        H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => {
          if (cmd === stage) C.exec('track.freezeStop', { t: 1 });
          if (cmd === 'host.render') { ++renders; return { media: 90 }; }
          if (cmd === 'audioList') return [{ id: 7, kind: 'AUDIO', name: 'OTHER', frames: 9 }, { id: 90, kind: 'AUDIO', name: 'TAKE', frames: 9 }];
          if (cmd === 'audioGc') { kept.push(args[0]); return 1; }
          return cmd === 'host.collectStates' ? { slots: [], states: [] } : reply(cmd, args);
        };
      };
      for (const [stage, some] of /** @type {[string, number][]} */ ([['host.collectStates', 0], ['host.stemLayout', 0], ['audioList', 1]])) {
        load(); const before = M.song; renders = 0; kept.length = 0; stopAt(stage);
        assert.strictEqual(await C.exec('track.freeze', { t: 1 }), false, stage);
        assert(M.song === before && renders === some && A.printWhy(1), stage + ' ' + renders);
        assert.deepStrictEqual(kept, some ? [[7]] : [], 'the take that nobody has goes, and no other');
      }
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => cmd === 'host.collectStates' ? { slots: [], states: [] }
        : cmd !== 'host.render' ? reply(cmd, args) : args[0].take[0] === 1 ? new Promise(ok => { go = ok; }) : { error: 'NO' };
      load(); const said = /** @type {string[]} */ ([]);
      A.hearPrint(1, p => said.push('one ' + p)); A.hearPrint(0, p => said.push('nought ' + p));
      const one = C.exec('track.freeze', { t: 1 });
      for (let i = 0; i < 80; ++i) await Promise.resolve();
      assert.strictEqual(await C.exec('track.freeze', { t: 0 }), false);
      go({ media: 91 });
      assert(await one, 'the other went on'); assert.deepStrictEqual([A.printWhy(0), A.printWhy(1)], ['NO', '']);
      A.hearPrint(0, null); A.hearPrint(1, null);
    });
  };
  T['plugins: a take is out of date when something it listens to through another track changes'] = async () => {
    const D = window.S88Doc, O = window.S88Ops, last = M.song.tracks.length - 1;
    load(); C.exec('plugin.key', { ...at, key: 0 }); assert(last > 1);
    D.dispatch([O.set(['tracks', 0, 'inserts'], [{ type: 'COMPRESSOR', key: last }]), O.set(['tracks', 1, 'freeze'], { media: 5 })]);
    assert(!M.song.tracks[1].freeze.stale);
    C.exec('track.level', { t: last, value: 41 }); assert(M.song.tracks[1].freeze.stale);
    D.undo(); assert(!M.song.tracks[1].freeze.stale);
    for (const [t, f] of [[0, { media: 6 }], [1, undefined], [1, { media: 5 }]]) D.dispatch([O.set(['tracks', t, 'freeze'], f)]);
    C.exec('track.level', { t: last, value: 42 });
    assert.deepStrictEqual([M.song.tracks[0].freeze, M.song.tracks[1].freeze], [{ media: 6, stale: 1 }, { media: 5 }], 'what is heard is the take between them, as it was');
  };
  T['plugins: a knob turned just before a freeze is in the take, and just before a save in the file'] = async () => {
    const order = /** @type {string[]} */ ([]);
    let job = /** @type {any} */ (null), why = '';
    await inApp(j => { job = j; return { media: 78 }; }, async () => {
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => {
        order.push(cmd);
        return cmd === 'host.statesOut' ? [] : cmd !== 'host.collectStates' ? reply(cmd, args) : why ? { slots: [], states: [], why } : { slots: [], states: [told({ before: [own()[0].stateRef], stateRef: DEF.ref })] };
      };
      load();
      assert(await C.exec('track.freeze', { t: 1 }), A.printWhy());
      assert.strictEqual(JSON.parse(job.song).tracks[1].extPlugins[0].stateRef, DEF.ref);
      assert(order.indexOf('host.collectStates') < order.indexOf('host.tookStates') && order.indexOf('host.tookStates') < order.indexOf('host.render'), order.join());
      assert.strictEqual(M.song.tracks[1].freeze.media, 78, 'the state that came is no edit made meanwhile');
      load(); order.length = 0;
      await window.S88L.songPNG('X', { incomplete: true });
      assert(order.indexOf('host.collectStates') >= 0 && order.indexOf('host.collectStates') < order.indexOf('host.statesOut'));
      why = 'ONE: it did not say';
      load(); order.length = 0;
      assert.strictEqual(await C.exec('track.freeze', { t: 1 }), false);
      assert(A.printWhy() === why && !order.includes('host.render'), 'no take of something else');
      await assert.rejects(window.S88ExportPage.run({ mix: true, format: '24' }), /did not say/);
    });
  };
  T['plugins: the app exports the mix and the stems by itself'] = async () => {
    let job = /** @type {any} */ (null);
    await inApp(j => { job = j; return { name: 'X', where: '/e/X', size: 2e6, took: 1, over: 0, files: [] }; }, async () => {
      load();
      const r = await window.S88ExportPage.run({ mix: true, stems: true, format: '24' });
      assert(/\/e\/X, 1\.9 MB/.test(window.S88ExportPage.says(r)));
      const of = (/** @type {number} */ k) => job.files.find((/** @type {any} */ f) => f.of === k);
      assert(of(-1).name.endsWith('.wav') && of(1).name.startsWith('Stems/02 ') && of(1).adds === 1 && of(-2).adds === 0 && of(-3).adds === 1);
      assert(!('needs' in job), 'all its plug-ins are heard');
      assert(A.exporter.plan({ mix: true, midi: 'played' }).error, 'the notes as played need an engine beside the page');
    });
  };
  T['plugins: a frozen track is saved with its take and opened with it, or not at all'] = async () => {
    load(); window.S88Doc.dispatch([window.S88Ops.set(['tracks', 1, 'freeze'], { media: 77 })]);
    await assert.rejects(L.songPNG('LACKS'), /take/, 'a file without the take is not written');
    const media = [{ id: 77, kind: 'TAKE', name: 'P', rate: 48000, pcm: 'AAAA' }], was = M.song;
    const opened = async (/** @type {any} */ has, /** @type {number} */ id) => {
      H.replyOverride = (/** @type {string} */ cmd) => cmd === 'audioPut' ? id : cmd === 'host.statesIn' ? { ok: true, kept: [], damaged: [] } : undefined;
      return L.songFromPNG(await png((/** @type {any} */ f) => { if (has) f.media = media; }));
    };
    await assert.rejects(opened(true, -1), /room/, 'where there is no room for the take the song is not opened');
    assert.strictEqual(M.song, was);
    assert.strictEqual((await opened(true, 501)).tracks[1].freeze.media, 501);
    assert(!(await opened(false, 501)).tracks[1].freeze, 'a take that is not in the file is not another that has its number here');
  };
  T['plugins: one that nobody has said is here does not cost a frozen track its take, nor one whose state is not'] = async () => {
    const D = window.S88Doc, O = window.S88Ops, note = (/** @type {number} */ n) => D.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [{ s: 1, n, l: 1, v: 90 }])]);
    let list = /** @type {any} */ ([]), here = /** @type {string[]} */ ([]);
    await inApp(() => ({ media: 77 }), async () => {
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => cmd === 'host.listPlugins' ? list : cmd === 'host.statesHere' ? args[0].refs.filter((/** @type {string} */ r) => here.includes(r)) : reply(cmd, args);
      const kept = async (/** @type {string} */ why) => { D.dispatch([O.set(['tracks', 1, 'freeze'], { media: 5 })]); await H.tick(3); note(60 + ++n); return assert(M.song.tracks[1].freeze, why); };
      let n = 0;
      load(); await M.host.listPlugins(); await kept('there are none here at all');
      list = [{ opened: 1, pluginId: 'a.b', name: 'ONE', format: 'AU' }]; await M.host.listPlugins(); await kept('the Audio Unit is not the VST3');
      list = [{ opened: 1, pluginId: 'a.b', name: 'ONE', format: 'VST3' }]; await M.host.listPlugins();
      const far = 'sha256:' + '7'.repeat(64); C.exec('plugin.state', { ...at, stateRef: far }); await kept('its sound is not here');
      here = [far]; assert(A.setSong(JSON.parse(JSON.stringify(M.song)))); await H.tick(3); note(90); await H.tick(5);
      assert(!M.song.tracks[1].freeze, 'with everything here it plays as it is now');
    });
  };
  T['plugins: the only take that plays stays until what takes its place plays'] = async () => {
    const D = window.S88Doc, O = window.S88Ops, asked = /** @type {any[]} */ ([]);
    let n = 0, say = /** @type {(x: any) => void} */ (() => {});
    const note = () => D.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [{ s: ++n, n: 60, l: 1, v: 90 }])], { label: 'NOTE' }), f = () => M.song.tracks[1].freeze;
    const freeze = () => D.dispatch([O.set(['tracks', 1, 'freeze'], { media: ++n + 100 })]);
    await inApp(() => ({ media: 77 }), async () => {
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => cmd === 'host.canPlay' ? (asked.push(args[0]), new Promise(ok => { say = ok; })) : reply(cmd, args);
      // it is in the list, and does not open
      load(); freeze(); note(); await H.tick(3);
      assert(asked.length === 1 && asked[0].plugins[0].pluginId === 'a.b' && f(), 'the app opens it first, and meanwhile the take is there');
      say({ why: 'ONE: it crashed' }); await H.tick(3); assert.strictEqual(f().stale, 2);
      note(); await H.tick(3); assert(asked.length === 1 && f(), 'nor is it tried with every note');
      const no = C.exec('track.unfreeze', { t: 1 }); say({ why: 'ONE: it crashed' });
      assert(await no === false && f(), 'by hand it is tried again, and is no other');
      // it opens: the take goes, in one step with the edit
      load(); freeze(); let steps = D.history.length; note(); await H.tick(3); say({ ok: true }); await H.tick(3);
      assert(!f() && D.history.length === steps + 1); D.undo(); assert(f() && !f().stale, 'undo brings it back as it was');
      // something else was done meanwhile: that is a step of its own; and one that is under way goes on being one
      D.redo(); D.undo(); freeze(); steps = D.history.length; note(); await H.tick(3); C.exec('track.level', { t: 2, value: 33 }); say({ ok: true }); await H.tick(3);
      assert(!f() && D.history.length === steps + 3); D.undo(); assert(f() && M.song.tracks[2].level === 33);
      load(); freeze(); steps = D.history.length;
      const turn = (/** @type {number} */ value) => D.dispatch([O.set(['tracks', 1, 'patch', 'filter'], value)], { label: 'CUT', merge: 'cut' });
      assert(turn(4)); await H.tick(3); say({ ok: true }); await H.tick(3); turn(5); assert(!f() && D.history.length === steps + 1, 'a knob under a hand is one step');
      // the edit was taken back, the plug-in is another by now, or the song is
      load(); freeze(); note(); await H.tick(3); D.undo(); say({ ok: true }); await H.tick(3); assert(f() && !f().stale && D.future.length);
      load(); freeze(); note(); await H.tick(3); const were = asked.length; C.exec('plugin.state', { ...at, stateRef: '' }); D.dispatch([O.set(['tracks', 1, 'extPlugins', 0, 'pluginId'], 'a.b2')]);
      say({ ok: true }); await H.tick(3); assert(f() && asked.length === were + 1 && asked[were].plugins[0].pluginId === 'a.b2', 'what was opened is not what it has');
      say({ ok: true }); await H.tick(3); assert(!f());
      load(); freeze(); note(); await H.tick(3); D.load(JSON.parse(JSON.stringify(M.song))); say({ ok: true }); await H.tick(3); assert(f(), 'another song');
      // without a plug-in there is nothing to wait for
      load(); freeze(); C.exec('plugin.bypass', { ...at }); assert(!f());
    });
  };
  T['plugins: a file that would lack something is not written, unless that is what is wanted'] = async () => {
    let why = 'ONE: it did not say';
    const D = window.S88Doc, files = /** @type {string[]} */ ([]);
    await inApp(() => ({}), async () => {
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => {
        if (cmd === 'createSong' || cmd === 'exportFile') { files.push(args[0]); return cmd === 'createSong' ? true : args[0]; }
        return cmd === 'loadSong' ? null : cmd === 'host.collectStates' ? { slots: [], states: [], why } : cmd === 'host.statesOut' ? [] : reply(cmd, args);
      };
      load();
      await assert.rejects(L.songPNG(), { name: 'IncompleteSong', message: /did not say/ });
      await assert.rejects(L.saveSongCopy(), { name: 'IncompleteSong' }); assert.strictEqual(await A.exportSong(), null);
      why = ''; await L.saveSongCopy(); assert.strictEqual(files.length, 1);
      C.exec('plugin.state', { ...at, stateRef: ABC.ref });
      await assert.rejects(L.saveSongCopy(), { name: 'IncompleteSong', message: /ONE \(/ }); assert.strictEqual(files.length, 1, 'the file there was is as it was');
      await L.saveSongCopy({ incomplete: true }); assert.strictEqual(files.length, 2);
    });
    const { bytesOf } = window.S88PluginStates, full = 128 * 1024 * 1024; // (as many bytes as a state may have, by the length of its text)
    assert.deepStrictEqual(['', 'QUJD', 'QUI=', 'QQ=='].map(bytesOf), [0, 3, 2, 1]);
    assert.strictEqual(bytesOf(/** @type {any} */ ({ length: Math.ceil(full / 3) * 4, endsWith: (/** @type {string} */ x) => x === '=' })), full);
    assert(D.loads > 0);
  };
  T['plugins: the song that is saved is the one that was asked for, or none'] = async () => {
    const D = window.S88Doc;
    let go = /** @type {(x: any) => void} */ (() => {});
    await inApp(() => ({}), async () => {
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => cmd === 'host.collectStates' ? new Promise(ok => { go = ok; }) : reply(cmd, args);
      load(); const other = { ...JSON.parse(JSON.stringify(M.song)), id: 'other', name: 'OTHER' };
      const saved = L.songPNG().then(() => 'written', e => e.message); await H.tick(2);
      D.load(other); go({ slots: [], states: [] });
      assert(/Another song/.test(await saved), 'another song came while its plug-ins were asked');
      const undone = L.songPNG().then(() => 'written', e => e.message); await H.tick(2); C.exec('track.level', { t: 0, value: 31 }); go({ slots: [], states: [] });
      assert.strictEqual(await undone, 'written', 'an edit is no other song');
    });
  };
  T['plugins: a setting turned since its window was heard is not lost to what the window did'] = async () => {
    load();
    for (const [index, id] of [[2, 7], [3, 8]]) C.exec('plugin.macroMap', { ...at, index, id, value: 0.25 });
    for (const id of [20, 21, 22]) C.exec('plugin.param', { ...at, id, value: 0.5 });
    // (the app has 20 and 21 as they are, 21 turned after the window was; and has not heard yet of 22, nor of macro 3)
    M.host.onStates([told({ params: [[20, 0.5, 0], [21, 0.5, 1], [22, 0.1, 0]], macros: [{ index: 2, value: 0.75, was: 0.25 }, { index: 3, value: 0.9, was: 0.1 }] })]);
    assert.deepStrictEqual([own()[0].stateRef, own()[0].params.map((/** @type {any} */ p) => p.id), own()[0].macros[2], own()[0].macros[3]], [ref, [21, 22], 0.75, 0.25]);
  };
  T['plugins: a window that comes back to the state the song names takes off what the song had set over it'] = async () => {
    load(); C.exec('plugin.state', { ...at, stateRef: ref });
    for (const id of [20, 21]) C.exec('plugin.param', { ...at, id, value: 0.5 });
    const back = told({ before: [ref], params: [[20, 0.5, 0], [21, 0.5, 1]] }), first = M.song;
    M.host.onStates([back]);
    assert.deepStrictEqual([own()[0].stateRef, own()[0].params.map((/** @type {any} */ p) => p.id)], [ref, [21]], 'all but what was turned after');
    const then = M.song; M.host.onStates([back]); assert.strictEqual(M.song, then, 'and there is no step of undo for nothing');
    C.exec('edit.undo'); assert.deepStrictEqual(own()[0].params, first.tracks[1].extPlugins[0].params);
  };
  T['plugins: a project that had to be saved without a sound says so, and so does one that came without'] = async () => {
    const host = window.S88Host, say = host.say, said = /** @type {string[]} */ ([]);
    host.say = (/** @type {any} */ text) => { said.push(String(text)); };
    try {
      M.onProjectLacks({ when: 'saved', plugins: ['ONE'], room: 0 }); M.onProjectLacks({ when: 'saved', plugins: ['ONE'], room: 1 }); M.onProjectLacks({ when: 'opened', plugins: ['ONE', 'TWO'], room: 0 });
      H.wait(1700); assert(!said.some(x => /came without/.test(x)), 'what does not play here is said first'); H.wait(4500);
    } finally { host.say = say; }
    const own_ = said.filter(x => /project/i.test(x));
    assert(own_.length === 3 && /saved without/.test(own_[0]) && /not on this machine/.test(own_[0]) && /too large/.test(own_[1]) && /came without/.test(own_[2]) && /ONE and TWO/.test(own_[2].replace(/[\u2068\u2069]/g, '')), said.join(' | '));
  };
  T['plugins: a setting and the macro that turns it say the same'] = async () => {
    load();
    C.exec('plugin.macroMap', { ...at, index: 2, id: 7, lo: 0, hi: 0.5, value: 0.25 }); C.exec('plugin.macroMap', { ...at, index: 3, id: 7, lo: 1, hi: 0, value: 0.25 });
    C.exec('plugin.param', { ...at, id: 7, value: 0.4 });
    assert.deepStrictEqual([own()[0].macros[2], own()[0].macros[3]].map(x => +x.toFixed(6)), [0.8, 0.6], 'the macros go along');
    C.exec('plugin.macro', { ...at, index: 2, value: 1 });
    assert.deepStrictEqual([own()[0].params[0].value, own()[0].macros[3]], [0.5, 0.5], 'and the setting with a macro');
    C.exec('plugin.param', { ...at, id: 7, value: 0.9 });
    assert.deepStrictEqual([own()[0].params[0].value, own()[0].macros[2]], [0.9, 1], 'as far as its range goes');
    C.exec('plugin.macroMap', { ...at, index: 2, id: 7, lo: 0, hi: 1, value: 0.3 }); assert.strictEqual(own()[0].params[0].value, 0.3);
  };
  T['plugins: a copied track has the lines that move its plug-ins, and listens to what the first does'] = async () => {
    const D = window.S88Doc, O = window.S88Ops;
    load(); C.exec('plugin.key', { ...at, key: 2 }); A.auto.ensureLane({ track: 1, param: 'plugin:0:8' }); A.auto.ensureLane({ track: 2, param: 'level' });
    D.dispatch([O.set(['tracks', 1, 'inserts'], [{ type: 'COMPRESSOR', key: 2 }]), O.set(['tracks', 1, 'freeze'], { media: 5 })]);
    const was = M.song;
    assert(D.dispatch(window.S88Edits.duplicateTrack(M.song, 1)));
    for (const t of [1, 2]) assert.deepStrictEqual([own(t)[0].key, M.song.tracks[t].inserts[0].key, M.song.tracks[t].freeze], [3, 3, { media: 5 }], 'track ' + t);
    const lanes = /** @type {any[]} */ (M.song.automation), of = (/** @type {number} */ t) => lanes.filter(l => l.target.track === t);
    assert.deepStrictEqual([of(1).length, of(2).length, of(3).length, new Set(lanes.map(l => l.id)).size], [1, 1, 1, 3]);
    assert.deepStrictEqual(of(1)[0].points, of(2)[0].points); assert.deepStrictEqual(S.validate(M.song), []);
    D.undo(); assert.deepStrictEqual(M.song, was);
    D.dispatch([O.set(['automation'], Array.from({ length: 64 }, (_, i) => ({ ...lanes[0], id: 'x' + i, target: { track: 1, param: 'plugin:0:' + i } })))]);
    assert.deepStrictEqual(window.S88Edits.duplicateTrack(M.song, 1), [], 'half of them would be another sound');
  };
  T['plugins: a project keeps a frozen track\'s instrument, inserts and plug-ins, and thaws as it was'] = async () => {
    // what a music program has: the engine's song, the page's beside it, and how many projects were opened (Plugin.cpp)
    const project = { song: '', written: '', n: 0 }, order = /** @type {string[]} */ ([]);
    const doc = window.S88Doc, b64 = (/** @type {string} */ s) => Buffer.from(s, 'utf8').toString('base64');
    await inApp(() => ({ media: 77 }), async () => {
      const reply = H.replyOverride;
      H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) => {
        if (cmd === 'songWritten') {
          if (typeof args[0] === 'string') { project.written = args[0]; order.push('written'); return true; }
          return { n: project.n, ...(args[0].since !== project.n ? { song: b64(project.written) } : {}) };
        }
        if (cmd === 'getSong') return project.song;
        if (cmd === 'setValues' || cmd === 'editSong') return false; // (the whole song, then: this stands for an engine that has them all)
        if (cmd === 'setSong') { project.song = args[0]; order.push('song'); return true; }
        return reply(cmd, args);
      };
      const settle = async () => { for (let k = 0; k < 4; ++k) { H.wait(1500); await H.tick(3); } };
      load(); C.exec('plugin.state', { ...at, stateRef: ref }); C.exec('plugin.param', { ...at, id: 4, value: 0.5 });
      await settle();
      const plain = JSON.parse(JSON.stringify(M.song.tracks[1]));
      order.length = 0;
      assert(await C.exec('track.freeze', { t: 1 }), A.printWhy());
      M.flush(); await settle();
      assert(order.indexOf('written') >= 0 && order.indexOf('written') < order.indexOf('song'), 'which tracks are frozen goes first: ' + order.join());
      C.exec('track.level', { t: 0, value: 33 }); await settle();
      const was = JSON.parse(JSON.stringify(M.song)), saved = { ...project };
      assert(!JSON.parse(saved.song).tracks[1].extPlugins?.length, 'the engine has a take there');
      // a note recorded, and a fader moved by the music program, that the page had not heard of when the project was saved
      const got = JSON.parse(saved.song); got.tracks[0].patterns[0].notes.push({ s: 3, n: 61, l: 1, v: 99 }); got.tracks[1].level = 12; saved.song = JSON.stringify(got);
      // what is written under a take is in nothing the engine has, so it is told at once: a project may be saved the next moment
      const has = M.host.has; M.host.has = () => false; // (not on this Mac, so an edit does not thaw it)
      doc.dispatch([window.S88Ops.set(['tracks', 1, 'patterns', 0, 'notes'], [{ s: 5, n: 50, l: 1, v: 90 }])]); M.flush();
      assert(M.song.tracks[1].freeze && JSON.parse(project.written).tracks[1].patterns[0].notes[0].n === 50, 'an edit under a take goes to the app with no delay');
      doc.undo(); M.flush(); M.host.has = has;
      // another song is open, with a track frozen of its own; then the project is opened
      doc.load(window.S88Schema.migrate(require('fs').readFileSync(require('path').join(__dirname, '../../ui/songs/river.json'), 'utf8')));
      doc.dispatch([window.S88Ops.set(['tracks', 0, 'freeze'], { media: 3 })]); await settle();
      Object.assign(project, saved, { n: project.n + 1 });
      H.statusPatch = { songVersion: 901 }; H.frames(1); await settle();
      H.statusPatch = { songVersion: 902 }; H.frames(1); await settle();
      const back = JSON.parse(JSON.stringify(M.song));
      assert.strictEqual(back.tracks[0].patterns[0].notes.length, was.tracks[0].patterns[0].notes.length + 1, 'what the engine had that is newer is there');
      assert.strictEqual(back.tracks[1].level, 12);
      back.tracks[0].patterns[0].notes = was.tracks[0].patterns[0].notes; back.tracks[1].level = was.tracks[1].level;
      assert.deepStrictEqual(back, was, 'all else is as it was written');
      assert(await C.exec('track.unfreeze', { t: 1 }));
      assert.deepStrictEqual(JSON.parse(JSON.stringify({ ...M.song.tracks[1], level: plain.level })), plain, 'and thawed it is as before it was frozen');
      await settle();
      assert.strictEqual(project.written, '', 'nothing is kept beside a song that the engine has as it is');
    });
  };
  // all of these are of a page with hosting on; and one with it off changes nothing of a song that came with plug-ins
  const off = async () => {
    const plug = { ...at, pluginId: 'a.b', name: 'ONE', format: 'VST3', stateRef: ABC.ref };
    const file = await png((/** @type {any} */ f) => { f.tracks[1].extPlugins = [plug]; f.pluginStates = [ABC, DEF]; });
    const asked = /** @type {string[]} */ ([]);
    H.replyOverride = (/** @type {string} */ cmd) => { asked.push(cmd); return undefined; };
    const song = await L.songFromPNG(file); assert(A.setSong(song));
    const was = JSON.stringify([own(), M.song.pluginStates]);
    assert.deepStrictEqual(M.song.pluginStates, [ABC, DEF], 'what the file had of them stays in the song');
    for (const [id, a] of /** @type {[string, any][]} */ ([['load', { plugin: { pluginId: 'c' } }], ['param', { id: 1, value: 0 }], ['macro', { index: 0, value: 1 }], ['macroMap', { index: 0, id: 2 }], ['key', { key: 0 }], ['bypass', {}], ['state', { stateRef: '' }], ['remove', {}], ['reload', {}], ['scan', {}]])) assert.strictEqual(C.exec('plugin.' + id, id === 'scan' ? {} : { ...at, ...a }), false, id);
    assert.strictEqual(JSON.stringify([own(), M.song.pluginStates]), was);
    // ---- nor does what is there without hosting: a sound put on the track, by the page or by a script, an edit, or a wish to thaw it
    const D = window.S88Doc, O = window.S88Ops, lane = A.auto.ensureLane({ track: 1, param: 'plugin:0:7' }), kept = () => JSON.stringify([own(), M.song.tracks[1].freeze?.media, M.song.automation]);
    assert(lane && D.dispatch([O.set(['tracks', 1, 'extPlugins', 0, 'isInstrument'], 1), O.set(['tracks', 1, 'freeze'], { media: 5 })]));
    const full = kept();
    C.exec('sound.put', { sound: { patch: M.patch({ name: 'OURS' }) }, name: 'OURS' }, { at: { track: 1 } }); assert.strictEqual(kept(), full, 'a sound of ours takes nothing off');
    assert.strictEqual(M.song.tracks[1].patch.name, 'OURS');
    D.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [{ s: 1, n: 60, l: 1, v: 90 }])]); assert.strictEqual(kept(), full, 'nor does a note the take');
    assert.strictEqual(C.exec('track.unfreeze', { t: 1 }), false); assert.strictEqual(kept(), full, 'which is all there is of it here');
    for (let i = 0; i < 4; ++i) D.undo();
    assert.deepStrictEqual(JSON.parse((await P.importSong(await L.songPNG())).json).pluginStates, [ABC, DEF], 'and is in the next file');
    assert.deepStrictEqual(asked.filter(c => c.startsWith('host.')), [], 'nothing is asked of the app');
  };
  const on = Object.entries(T).map(([name, f]) => /** @type {const} */ ([name, async () => { const was = M.hosting; M.hosting = true; try { await f(); } finally { M.hosting = was; } }]));
  return { ...Object.fromEntries(on), 'plugins: with hosting off a song keeps what it came with, and nothing asks for a plug-in': off };
};
