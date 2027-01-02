// What goes out of the program by command: the score as a drawing, the song as a disk, one that could not be read, and the export that
// the page lends its hands to (ui/export-page.js): the sound the app makes, the video, and the stop that gives up either.
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const W = /** @type {any} */ (window), { S88: M, S88C: C, S88Doc: Doc, S88Host: Host, S88App: A, S88L: L } = W, T = /** @type {Record<string, () => Promise<void>>} */ ({});
  const ok = async (/** @type {string} */ id, args = {}, t = -1) => { const r = await C.run(id, args, t < 0 ? undefined : { at: { track: t } }); assert(r.ok, id + ': ' + r.why); return r; };
  const no = async (/** @type {string} */ id, args = {}, t = -1) => { const n = Doc.history.length, r = await C.run(id, args, t < 0 ? undefined : { at: { track: t } }); assert.equal(r.ok, false, id); assert(r.why, id); assert.equal(Doc.history.length, n); return r.why; };
  /** the files that go out while F runs @param {() => Promise<any>} f @returns {Promise<{ name: string, bytes: Uint8Array, mime: string }[]>} */
  const files = async f => { const out = /** @type {any[]} */ ([]), put = (/** @type {string} */ name, /** @type {any} */ bytes, /** @type {string} */ mime) => { out.push({ name, bytes, mime }); return true; }, was = Host.use({ download: put }), ex = L.exportFile; L.exportFile = async (/** @type {any} */ ...a) => { put(...a); return { ok: true, where: a[0] }; }; try { await f(); } finally { Host.use(was); L.exportFile = ex; } return out; };
  T['going out: the score as a drawing, of all that has notes or of the tracks named'] = async () => {
    const t = M.song.tracks.findIndex((/** @type {any} */ x) => x.mode < 3 && x.patterns.some((/** @type {any} */ p) => p.notes.length)), n = Doc.history.length;
    const [all] = await files(() => ok('song.export', { score: true })), [one] = await files(() => ok('song.export', { score: true, tracks: [t], chords: false }));
    assert.match(all.name, / score\.svg$/); assert.equal(all.mime, 'image/svg+xml'); assert.match(new TextDecoder().decode(all.bytes), /^<svg/); assert(one.bytes.length < all.bytes.length); assert.equal(Doc.history.length, n);
    await no('song.export', { score: true, tracks: [99] });
  };
  T['going out: the song as a disk reads back, and when nothing is written it says so'] = async () => {
    const [f] = await files(() => ok('song.export', { disk: true })); assert.match(f.name, /\.png$/); const s = /** @type {any} */ (await L.songFromPNG(f.bytes)); assert.equal((typeof s === 'string' ? JSON.parse(s) : s).name, M.song.name);
    const was = L.exportFile; L.exportFile = async () => ({ ok: false, cancelled: true }); try { assert.match(await no('song.export', { disk: true }), /Not saved/); } finally { L.exportFile = was; }
  };
  T['going out: a song that could not be read goes out just as it came'] = async () => {
    await no('song.original'); const was = W.S88KeptSong, text = async (args = {}) => new TextDecoder().decode((await files(() => ok('song.original', args)))[0]?.bytes);
    try {
      W.S88KeptSong = { getOriginals: async () => ['{"a":1}', '{"b":2}'] }; assert.match(await no('song.original'), /2/); assert.equal(await text({ index: 1 }), '{"b":2}'); await no('song.original', { index: 5 });
      M.refusedSong = '{"v":99,"x":1}'; assert.equal(await text(), M.refusedSong); assert.equal(new TextDecoder().decode((await files(() => ok('song.export', { disk: true })))[0]?.bytes), M.refusedSong);
    } finally { delete M.refusedSong; W.S88KeptSong = was; }
  };
  T['going out: the app makes the sound, the video is a file of the same export, and the stop gives up both'] = async () => {
    const keep = { r: A.renderOffline, e: A.exporter, h: M.host, v: W.S88VideoExport, s: W.S88Surface, rooms: W.S88Rooms }, asked = /** @type {any[]} */ ([]), stopped = /** @type {string[]} */ ([]); let hold = false;
    try {
      for (const f of ['export-core.js', 'export-page.js']) { const at = require.resolve('../../ui/' + f); delete require.cache[at]; require(at); } delete A.renderOffline;
      const exportAudio = (/** @type {any} */ o) => { asked.push(o); return hold ? new Promise(done => { stopped.push('wait'); M.host.cancelExport = async () => { stopped.push('stop'); done({ cancelled: true }); return true; }; }) : Promise.resolve({ ok: true, name: 'SONG.wav', frames: 480 }); };
      M.host = { canExportAudio: true, exportAudio, cancelExport: async () => true };
      M.host.exportAudio = async () => ({ ok: false, error: 'the disk is full' }); assert.match(await no('song.export', { mix: true }), /disk is full/); M.host.exportAudio = exportAudio;
      await no('song.exportStop'); const r = await ok('song.export', { mix: true, format: '24' }); assert.equal(r.gave.name, 'SONG.wav'); assert.equal(asked[0].mix, true); assert.equal(asked[0].range, 'song');
      assert.match(await no('song.export', { video: true }), /video/i);
      W.S88Rooms = { need: async () => {} }; W.S88Surface = { page: { g: { X: { videoMods() {} } } } }; /** @type {any[]} */ const made = [];
      W.S88VideoExport = { make: async (/** @type {any} */ o, /** @type {any} */ bars) => { made.push([o.videoFormat, bars.from, bars.to]); return { name: 'SONG.mp4', blob: { size: 9 } }; } };
      const two = await ok('song.export', { mix: true, video: true, videoFormat: 'mp4', range: 'bars', from: 2, to: 2 }); assert.deepEqual(two.gave.made.map((/** @type {any} */ x) => x.name), ['SONG.wav', 'SONG.mp4']); assert.deepEqual(made, [['mp4', 1, 2]]);
      hold = true; const under = C.run('song.export', { mix: true, video: true }); while (!stopped.length) await new Promise(done => setImmediate(done));
      await no('song.export', { mix: true }); await ok('song.exportStop'); await under; assert.deepEqual(stopped, ['wait', 'stop']); assert.equal(made.length, 1, 'nothing is made after a stop'); await no('song.exportStop');
    } finally { A.renderOffline = keep.r; A.exporter = keep.e; M.host = keep.h; W.S88VideoExport = keep.v; W.S88Surface = keep.s; W.S88Rooms = keep.rooms; }
  };
  T['going out: the tape deck prints its mix to a sound file, and says why when there is nothing to print'] = async () => {
    const B = W.S88LabBenches, n = Doc.history.length, [f] = await files(() => ok('radiophonic.wav')), v = new DataView(f.bytes.buffer, f.bytes.byteOffset); assert.equal(f.name, 'Radiophonic cue.wav'); assert.equal(f.mime, 'audio/wav');
    assert.equal(new TextDecoder().decode(f.bytes.slice(0, 4)), 'RIFF'); assert.equal(v.getUint32(4, true) + 8, f.bytes.length); assert.equal(f.bytes.length, 44 + 4 * B.mix(W.S88LabStore.state('radiophonic')).data.length); assert(f.bytes.subarray(44).some(x => x)); assert.equal(Doc.history.length, n);
    await ok('radiophonic.set', { control: '1.in', value: 60 }); await ok('radiophonic.set', { control: '1.out', value: 40 }); await no('radiophonic.wav');
  };
  T['going out: the voice of a six-operator synth in the rack, and of an operator, as the file the original reads'] = async () => {
    const F = W.S88Fm, t = M.song.tracks.length; await ok('instrument.add', { id: 'rack:sextant' }); const e = M.song.micro[W.S88Hosts.at(M.song, t).design], name = e.graph.nodes.map((/** @type {any} */ n) => n.mod).find((/** @type {any} */ x) => W.S88Wholes.at(e.graph, x)), n = Doc.history.length;
    const [f] = await files(() => ok('fm.export', { name }, t)); assert.match(f.name, /\.syx$/); assert.equal(F.parse(f.bytes).voices[0].kind, 'FM6'); await no('fm.export', { name: 'NOBODY' }, t); await no('fm.export', {}, t); assert.equal(Doc.history.length, n); const u = M.song.tracks.findIndex((/** @type {any} */ x) => x.mode === 0); const sound = require('../../ui/presets/patches.json').find((/** @type {any} */ p) => p.name === 'Toy piano, 6-op').patch; assert.notEqual(Doc.dispatch([W.S88Ops.replaceSound(['tracks', u, 'patch'], sound)], { label: 'FM6' }), false); const [g] = await files(() => ok('fm.export', { k: 0 }, u)); assert.equal(F.parse(g.bytes).voices.length, 1);
    const old = Host.use({ download: () => false }); try { await no('fm.export', { k: 0 }, u); } finally { Host.use(old); }
  };
  T['going out: an app of the builder as its script, its description or all its files'] = async () => {
    const kit = await import('../../kits/spl-kit/builder.mjs'), blueprint = kit.APP_TEMPLATES[0].blueprint, text = kit.blueprintToSpl(blueprint), id = blueprint.meta.id, read = (/** @type {any[]} */ l) => new TextDecoder().decode(l[0].bytes);
    const spl = await files(() => ok('sdk.exportApp', { blueprint, format: 'spl' })); assert.equal(spl[0].name, id + '.spl'); assert.equal(read(spl), text);
    const all = await files(() => ok('sdk.exportApp', { text })); assert.equal(all[0].name, id + '-bundle.json'); assert(JSON.parse(read(all))['app.json']); const json = await files(() => ok('sdk.exportApp', { text, format: 'json' })); assert.equal(JSON.parse(read(json)).id, id);
    assert.match(await no('sdk.exportApp'), /which app/); await no('sdk.exportApp', { text, format: 'wav' });
  };
  return T;
};
