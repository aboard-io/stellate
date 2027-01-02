// One's own things by name: kept, loaded, renamed and thrown away with no page, and given out as a file that reads back the same.
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const W = /** @type {any} */ (window), { S88: M, S88C: C, S88Doc: Doc, S88Host: Host, S88App: A } = W, T = /** @type {Record<string, () => Promise<void>>} */ ({});
  const list = (/** @type {number} */ t) => M.song.tracks[t].inserts.filter((/** @type {any} */ x) => x && x.type !== 'OFF');
  const plain = () => { const t = M.song.tracks.map((/** @type {any} */ _, /** @type {number} */ i) => i).filter((/** @type {number} */ i) => !list(i).length); assert(t.length > 1); return t; };
  const ok = async (/** @type {string} */ id, args = {}) => { const r = await C.run(id, args); assert(r.ok, id + ': ' + r.why); return r; };
  const no = async (/** @type {string} */ id, args = {}) => { const n = Doc.history.length, was = JSON.stringify(M.song), r = await C.run(id, args); assert.equal(r.ok, false, id); assert(r.why, id); assert.equal(Doc.history.length, n); assert.equal(JSON.stringify(M.song), was); return r.why; };
  /** what goes out as a file, its text @param {() => Promise<any>} f */
  const file = async f => { let name = '', text = ''; const was = Host.use({ download: (/** @type {string} */ n, /** @type {Uint8Array} */ b) => { name = n; text = new TextDecoder().decode(b); return true; } }); try { await f(); } finally { Host.use(was); } return { name, text }; };
  T['kept: a grid is saved by name, loaded on another strip in one step, and thrown away'] = async () => {
    const [a, b] = plain(); await no('grid.save', { t: a, name: 'MINE' }); C.exec('insert.add', { t: a, type: 'FILTERLAB' }); C.exec('insert.mix', { t: a, slot: 0, value: 37 }); await no('grid.save', { t: a, name: ' ' });
    await ok('grid.save', { t: a, name: 'MINE' }); const n = Doc.history.length; await ok('grid.load', { t: b, name: 'MINE' }); assert.equal(list(b)[0].mix, 37); assert.equal(Doc.history.length, n + 1); C.exec('edit.undo'); assert.equal(list(b).length, 0);
    const f = await file(() => ok('grid.export', { t: a })); assert.equal(f.name, 'grid.spl'); await ok('grid.load', { t: b, text: f.text }); assert.equal(list(b)[0].mix, 37); await no('grid.load', { t: b, text: f.text + 'song.new' });
    await ok('grid.forget', { name: 'MINE' }); assert.equal(A.shelf(A.gridSpl.KEEP).length, 0); assert.match(await no('grid.forget', { name: 'MINE' }), /MINE/); await no('grid.load', { t: b, name: 'MINE' });
  };
  T['kept: the sound of a lab effect is saved, renamed, loaded and thrown away, and goes out as a file'] = async () => {
    const [t, u] = plain(), at = { t, slot: 0 }; await no('lab.save', { ...at, name: 'TIN' }); C.exec('insert.add', { t, type: 'FILTERLAB' }); C.exec('insert.mix', { ...at, value: 21 });
    await ok('lab.save', { ...at, name: 'TIN' }); await no('lab.save', { ...at, name: 'TIN' }); await ok('lab.rename', { type: 'FILTERLAB', name: 'TIN', to: 'RAIN' }); await no('lab.load', { ...at, name: 'TIN' });
    C.exec('insert.mix', { ...at, value: 90 }); const n = Doc.history.length; await ok('lab.load', { ...at, name: 'RAIN' }); assert.equal(list(t)[0].mix, 21); assert.equal(Doc.history.length, n + 1); C.exec('edit.undo'); assert.equal(list(t)[0].mix, 90);
    const f = await file(() => ok('lab.export', at)); assert.equal(f.name, 'filterlab.spl'); assert.equal(A.labSounds.read('FILTERLAB', f.text).mix, 90); C.exec('insert.add', { t: u, type: 'FILTERLAB' }); await ok('lab.load', { t: u, slot: 0, text: f.text }); assert.equal(list(u)[0].mix, 90);
    await no('lab.load', { ...at, text: 'song.new' }); await ok('lab.forget', { type: 'FILTERLAB', name: 'RAIN' }); assert.deepEqual(A.labSounds.list('FILTERLAB'), []); await no('lab.forget', { type: 'FILTERLAB', name: 'RAIN' });
  };
  T['kept: where there is no room to keep a thing, it says so'] = async () => {
    const [t] = plain(); C.exec('insert.add', { t, type: 'FILTERLAB' }); const was = Host.use({ keep: () => false });
    try { await no('grid.save', { t, name: 'MINE' }); await no('lab.save', { t, slot: 0, name: 'TIN' }); } finally { Host.use(was); }
  };
  const studio = (/** @type {number} */ t, /** @type {string} */ id) => Doc.dispatch(W.S88Hosts.mountOps(M.song, t, id), { label: 'STUDIO' });
  T['kept: the instrument of a track, a studio too, by name; the same name twice only when told'] = async () => {
    const [t, u] = plain(); await no('instrument.saveAs', { t, name: 'BENCH' }); studio(t, 'drone'); const n = Doc.history.length;
    await ok('instrument.saveAs', { t, name: 'BENCH' }); assert.equal(W.S88Hosts.kept('bench').id, 'drone'); assert.equal(Doc.history.length, n + 1); await no('instrument.saveAs', { t, name: 'BENCH' }); await ok('instrument.saveAs', { t, name: 'BENCH', replace: true });
    await ok('instrument.load', { t: u, id: 'mine:instruments/BENCH' }); assert.equal(M.song.tracks[u].host.id, 'drone'); W.S88Hosts.forget('BENCH');
  };
  T['kept: the drone of a track is saved as that track has it, and the song is not written'] = async () => {
    const [t, u] = plain(); await no('drone.save', { t, value: 'FOG' }); studio(t, 'drone'); C.exec('drone.set', { t, control: 'v1.level', value: 33 }); const was = JSON.stringify(M.song);
    await ok('drone.save', { t, value: 'FOG' }); assert.equal(JSON.stringify(M.song), was); await no('drone.save', { t, value: ' ' });
    const d = await W.S88Hosts.read(W.S88Hosts.kept('FOG').src); assert.equal(d.data.state.preset, 'own:FOG'); assert.equal(W.S88LabStore.at(d.data.state, ['voices', 0, 'level']), W.S88LabStore.at(M.song.tracks[t].host.state, ['voices', 0, 'level'])); await ok('drone.forget', { value: 'FOG' });
  };
  T['kept: a genre written as a script is kept and played, changed in its place, and is gone or as it came again'] = async () => {
    for (const f of ['genre-spl.js', 'genre-book.js']) require('../../ui/' + f); W.S88GenreBook.load(M.band.genreBook());
    assert.match(await no('genre.keep', { text: 'let genre = {' }), /./); const r = await ok('genre.keep', { text: 'let genre = {name: "TIN HOUSE", from: "HOUSE", tempo: [110, 114]}' }); assert.equal(r.gave.id, 'tin-house');
    const B = await A.genreBook(); assert.deepEqual(B.of('TIN HOUSE').tempo, [110, 114]); assert.match(Host.kept('s88.genre-spl'), /TIN HOUSE/);
    await ok('genre.keep', { was: 'tin-house', text: 'let genre = {name: "TIN SHED", from: "HOUSE", tempo: 99}' }); assert(!B.record('tin-house') && B.record('tin-shed')); assert.match(await no('genre.keep', { text: 'let genre = {name: "TIN SHED", from: "HOUSE"}' }), /TIN SHED/);
    await ok('genre.back', { name: 'TIN SHED' }); assert(!B.record('tin-shed')); assert.match(await no('genre.back', { name: 'HOUSE' }), /HOUSE/);
  };
  T['kept: a script goes out as a file, by its text or by its name, and one is read from a file'] = async () => {
    const f = await file(() => ok('macro.export', { name: 'My Turn', text: 'bpm value=99' })); assert.deepEqual(f, { name: 'my-turn.spl', text: 'bpm value=99' }); await no('macro.export', { name: 'zz none' });
    await ok('macro.edit', { name: 'turn2', text: 'bpm value=98' }); assert.equal((await file(() => ok('macro.export', { name: 'turn2' }))).text, 'bpm value=98'); await ok('macro.remove', { name: 'turn2' });
    const was = Host.use({ pickFile: async () => ({ name: 'tune.spl', bytes: new TextEncoder().encode('bpm value=97') }) });
    try { const n = JSON.stringify(M.song); assert.deepEqual((await ok('macro.open')).gave, { name: 'tune', text: 'bpm value=97' }); assert.equal(JSON.stringify(M.song), n); } finally { Host.use(was); }
  };
  return T;
};
