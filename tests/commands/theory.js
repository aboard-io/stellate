// The theory shelf (ui/spl/theory, os/music/world.js, os/app/theory.js): each thing in it is laid in a song and the
// song is still a song; the cycle is the bar, the kit is the rhythm's, the scale's cents are under the keys.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), M = H.M, A = window.S88App, C = window.S88C, W = window.S88World, S = window.S88Schema;
  const blank = () => A.setSong(JSON.stringify(A.INIT.song()));
  T['theory: every thing on the shelf goes into a song, and the song is right'] = async () => {
    const all = await A.worldReady(); assert(all.length > 100, 'the shelf is read');
    for (const x of all) {
      blank(); await C.exec('theory.use', { id: x.id }); const s = M.song, now = W.now(s), kind = W.sort(x);
      assert.strictEqual(now[kind] && now[kind].id, x.id, x.id + ' is what the song keeps to');
      const bad = S.validate ? S.validate(JSON.parse(JSON.stringify(s))) : []; assert(!bad || !bad.length || bad === true, x.id + ': ' + JSON.stringify(bad).slice(0, 200));
      if (kind === 'rhythm') { const t = W.trackOf(s), tr = s.tracks[t], p = tr.patterns[tr.cur || 0];
        assert.strictEqual(p.len, W.steps(x), x.id + ' as long as its cycle'); assert(p.notes.length > 1 && p.notes.every((/** @type {any} */ n) => n.s < p.len && n.n < tr.kit.length), x.id + ' in its pattern');
        assert.strictEqual(s.sections[0].bars * 16 % (p.len * (x.triple ? 4 / 3 : 1)), 0, x.id + ' comes round whole'); assert.strictEqual(s.meter.groups.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0), x.pulses); }
      else if (W.fits(x)) { const key = W.keys(x), sc = s.tuning ? s.tuning.scale : Array.from({ length: 12 }, (_, i) => (i + 1) * 100); x.steps.forEach((/** @type {number} */ c, /** @type {number} */ i) => { if (i) assert(Math.abs(sc[key[i] - 1] - c) < 0.01, x.id + ' note ' + (i + 1)); }); }
    }
  };
  T['theory: another rhythm takes the last one\'s place, and undo brings it back'] = async () => {
    blank(); await C.exec('theory.use', { id: 'rhythm/north-india/tintal' }); const n = M.song.tracks.length; await C.exec('theory.use', { id: 'rhythm/turkey/aksak' });
    assert.strictEqual(M.song.tracks.length, n); assert.strictEqual(W.now(M.song).rhythm?.name, 'Aksak'); A.undo(); assert.strictEqual(W.now(M.song).rhythm?.name, 'Tintal'); assert.strictEqual(M.song.bpm, 150);
  };
  T['theory: notes go into a scale the way they are going'] = async () => {
    blank(); await C.exec('theory.use', { id: 'scale/north-india/bhimpalasi' }); A.selectTrack(2);
    await C.exec('note.add', { notes: [{ s: 0, n: 60, l: 2, v: 90 }, { s: 2, n: 62, l: 2, v: 90 }, { s: 4, n: 67, l: 2, v: 90 }, { s: 6, n: 62, l: 2, v: 90 }, { s: 8, n: 60, l: 2, v: 90 }] });
    await C.exec('theory.fit', { t: 2 }); const p = M.song.tracks[2].patterns[0].notes.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s).map((/** @type {any} */ x) => x.n);
    assert.deepStrictEqual(p, [60, 63, 67, 62, 60], 'Re is left out going up and kept coming down');
  };
  T['theory: why names what is there, and only that'] = async () => {
    blank(); assert.deepStrictEqual((await C.exec('theory.why')).found, []);
    A.selectTrack(0); for (const s of [0, 3, 6, 10, 12]) C.exec('drum.hit', { pad: 0, s }); const r = (await C.exec('theory.why')).found;
    assert(r.some((/** @type {any} */ f) => f.id === 'line' && f.thing === 'rhythm/caribbean/son-clave-3-2'), JSON.stringify(r));
    blank(); await C.exec('theory.use', { id: 'rhythm/everywhere/three-against-two' }); assert((await C.exec('theory.why')).found.some((/** @type {any} */ f) => f.id === 'cycle'));
  };
  T['theory: letting go leaves the notes'] = async () => {
    blank(); await C.exec('theory.use', { id: 'rhythm/spain/solea' }); await C.exec('theory.use', { id: 'scale/arab/rast' }); const n = M.song.tracks[W.trackOf(M.song)].patterns[0].notes.length;
    C.exec('theory.clear', {}); assert(!M.song.meter && !M.song.tuning && !M.song.theory); assert(M.song.tracks.some((/** @type {any} */ t) => t.patterns[0].notes.length === n));
  };
  return T;
};
