// The film of the song by its commands (ui/os/app/film.js), with no page: alone, with a strip of its own; following the music,
// with its pictures in the scenes and its changes in the sections. Each edit is one step of undo.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, A = window.S88App, Doc = window.S88Doc;
  const film = () => /** @type {any} */ (M.song).film, one = (id, a, look) => { const was = JSON.stringify(M.song); assert.notStrictEqual(C.exec(id, a), false, id + ' runs'); if (look) look(); Doc.undo(); assert.strictEqual(JSON.stringify(M.song), was, id + ' is one step of undo'); Doc.redo(); };
  const words = { kind: 'TEXT', name: 'Words', text: 'HELLO', layer: 0, start: { x: 50, y: 50, w: 40 }, end: { x: 50, y: 50, w: 40 } };
  T['film: a strip of its own: scenes and the things in them'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      const from = { master: { bloom: 40 }, scenes: [{ id: 's1', name: 'ONE', bars: 4, objects: [] }] };
      one('film.put', { i: 0, thing: words, from }, () => { assert.strictEqual(film().master.bloom, 40, 'begun from the film shown'); assert.strictEqual(film().scenes[0].objects[0].text, 'HELLO'); });
      const id = film().scenes[0].objects[0].id;
      one('film.thingDuplicate', { i: 0, id }, () => { const l = film().scenes[0].objects; assert.strictEqual(l.length, 2); assert.notStrictEqual(l[1].id, id); assert.strictEqual(l[1].start.x, 56); });
      one('film.thingOrder', { i: 0, id, dir: 1 }, () => assert.strictEqual(film().scenes[0].objects[1].id, id));
      one('film.thingSet', { i: 0, id, set: { start: { x: 10 }, color: '#ffbb22' } }, () => { const o = film().scenes[0].objects[1]; assert.deepStrictEqual([o.start.x, o.start.y, o.color], [10, 50, '#ffbb22']); });
      one('film.thingSwap', { i: 0, id, thing: { kind: 'RING', name: 'Ring', layer: 2 } }, () => { const o = film().scenes[0].objects[1]; assert.deepStrictEqual([o.kind, o.id, o.layer, o.start.x, o.color], ['RING', id, 0, 10, '#ffbb22']); });
      one('film.thingShow', { i: 0, id }, () => assert.strictEqual(film().scenes[0].objects[1].visible, false));
      one('film.layer', { i: 0, layer: 2 }, () => assert.strictEqual(film().scenes[0].layers[2].mute, true));
      one('film.thingRemove', { i: 0, id }, () => assert.strictEqual(film().scenes[0].objects.length, 1));
      one('film.add', { i: 0 }, () => assert.strictEqual(film().scenes.length, 2));
      one('film.set', { i: 1, set: { name: 'TWO', bars: 99, bg: '#000000' } }, () => assert.deepStrictEqual([film().scenes[1].name, film().scenes[1].bars], ['TWO', 32]));
      one('film.change', { i: 1, set: { mode: 'IRIS IN' } }, () => assert.strictEqual(film().scenes[1].trans.mode, 'IRIS IN'));
      const trans = () => film().scenes[1].trans;
      one('film.change', { i: 1, set: { mode: 'jpeg-collapse', set: { floor: 8, passes: 2 } } }, () => assert.deepStrictEqual(trans().set, { floor: 8, passes: 2 }));
      one('film.change', { i: 1, set: { set: { floor: 9 } } }, () => assert.deepStrictEqual(trans().set, { floor: 9, passes: 2 }, 'one of a wipe\'s settings leaves the others'));
      one('film.change', { i: 1, set: { mode: 'dc-flood' } }, () => assert.strictEqual('set' in trans(), false, 'another wipe does not get them'));
      for (const set of [null, [], 'x', { floor: NaN }, { floor: {} }]) assert(!C.when('film.change', { i: 1, set: { set } }), 'no settings: ' + JSON.stringify(set));
      one('film.move', { i: 1, to: 0 }, () => assert.strictEqual(film().scenes[0].name, 'TWO'));
      one('film.duplicate', { i: 1 }, () => { const l = film().scenes; assert.strictEqual(l.length, 3); assert.notStrictEqual(l[2].id, l[1].id); assert.notStrictEqual(l[2].objects[0].id, l[1].objects[0].id); });
      one('film.remove', { i: 2 }, () => assert.strictEqual(film().scenes.length, 2));
      assert(!C.when('film.own', { i: 0 }) && !C.when('film.remove', { i: 7 }));
    } finally { Doc.load(start); }
  };
  T['film: following the music: a repeat shares the picture, a section can have its own'] = async () => {
    const start = V.clone(M.song), S = () => /** @type {any} */ (M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      if (!S().sections.length) C.exec('section.append', { i: 0 });
      C.exec('section.ghost', { k: 0 }); const n = S().sections.length, k = S().scenes.findIndex(x => x.id === S().sections[0].scene);
      one('film.link', { film: { scenes: [{ name: 'A', objects: [words] }, { name: 'B', objects: [] }] } }, () => { assert.strictEqual(film().linked, true); assert.strictEqual(S().scenes[k].picture.name, 'A'); assert(S().sections.every(x => x.entrance)); });
      one('film.thingSet', { i: 1, id: 0, set: { text: 'BOTH' } }, () => assert.strictEqual(S().scenes[k].picture.objects[0].text, 'BOTH'));
      one('film.own', { i: 1 }, () => assert.strictEqual(S().sections[1].picture.objects[0].text, 'BOTH'));
      one('film.thingSet', { i: 1, id: 0, set: { text: 'ONCE' } }, () => assert.deepStrictEqual([S().scenes[k].picture.objects[0].text, S().sections[1].picture.objects[0].text], ['BOTH', 'ONCE']));
      one('film.change', { i: 1, set: { mode: 'ZOOM' } }, () => assert.deepStrictEqual([S().sections[1].entrance.mode, S().sections[0].entrance.mode === 'ZOOM'], ['ZOOM', false]));
      one('film.set', { i: 0, set: { name: 'CHORUS' } }, () => assert.strictEqual(S().scenes[k].name, 'CHORUS'));
      one('film.add', { i: 0 }, () => { assert.strictEqual(S().sections.length, n + 1); assert.notStrictEqual(S().sections[1].scene, S().sections[0].scene); });
      assert(!C.when('film.duplicate', { i: 0 }) && /section/.test(C.whyNot('film.duplicate', { i: 0 })), 'its order is the arrangement\'s');
    } finally { Doc.load(start); }
  };
  T['film: a clip a short section shows a part of keeps its length'] = async () => {
    const start = V.clone(M.song), S = () => /** @type {any} */ (M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true });
      if (!S().sections.length) C.exec('section.append', { i: 0 });
      C.exec('section.ghost', { k: 0 });
      const O = window.S88Ops; // two sections with one scene, the second twice as long
      Doc.dispatch([O.set(['sections', 0, 'bars'], 4), O.set(['sections', 0, 'repeat'], 1), O.set(['sections', 1, 'bars'], 8), O.set(['sections', 1, 'repeat'], 1)]);
      C.exec('film.link', { film: { scenes: [{ name: 'A', objects: [{ ...words, at: 14, len: 4 }] }] } });
      const o = () => A.film.shotAt(S(), 1).objects[0];
      one('film.place', { i: 0, id: 0, layer: 2 }, () => assert.deepStrictEqual([o().at, o().len, o().layer], [14, 4, 2]));
      one('film.place', { i: 0, id: 0, at: 4 }, () => assert.deepStrictEqual([o().at, o().len], [4, 4]));
    } finally { Doc.load(start); }
  };
  return T;
};
