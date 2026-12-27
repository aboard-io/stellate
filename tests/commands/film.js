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
      one('film.load', { film: from }, () => assert.strictEqual(film().master.bloom, 40));
      one('film.put', { i: 0, thing: words }, () => { assert.strictEqual(film().scenes[0].objects[0].text, 'HELLO'); });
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
      assert(!C.when('film.reset', { i: 0 }) && !C.when('film.remove', { i: 7 }));
    } finally { Doc.load(start); }
  };
  T['film: worked out from the song: a scene for each section, and it follows what the song does'] = async () => {
    const start = V.clone(M.song), S = () => /** @type {any} */ (M.song), F = A.film, shots = () => F.shots(S(), {}), of = i => shots()[i];
    try {
      const make = async g => { await C.exec('song.load', { song: JSON.parse(JSON.stringify(await A.bandMake(g, 4))), fresh: true }, { confirmed: true }); return JSON.stringify(shots()); };
      const country = await make('COUNTRY'), house = await make('HOUSE'), n = S().sections.length;
      assert.notStrictEqual(house, country, 'another song, another film'); assert.strictEqual(shots().length, n); assert(shots().every(x => x.why && x.objects.length), 'each says why');
      assert(!film(), 'nothing is kept of it'); assert.strictEqual(await make('HOUSE'), house, 'the same song, the same film');
      const drop = F.parts(S()).find(p => p.kind === 'PEAK').from, id = 'shot1', look = () => S().film.look;
      assert(of(drop).objects.some(o => (o.patch || []).some(r => r.pad != null)), 'it jumps with the kick');
      one('film.thingSet', { i: drop, id, set: { start: { x: 30 } } }, () => { assert.deepStrictEqual(Object.keys(S().sections[drop].picture.mine.things), [id], 'only what was changed is kept'); assert.strictEqual(of(drop).objects.find(o => o.id === id).start.x, 30); });
      one('film.put', { i: drop, thing: words }, () => assert(of(drop).objects.some(o => o.text === 'HELLO')));
      one('film.thingRemove', { i: drop, id: 'ring' }, () => assert(!of(drop).objects.some(o => o.id === 'ring')));
      const was = of(drop).objects.find(o => o.id === 'shot2').name;
      one('film.look', { look: 'SPACE' }, () => { assert.strictEqual(look(), 'SPACE'); const l = of(drop).objects; assert(l.some(o => o.text === 'HELLO') && !l.some(o => o.id === 'ring') && l.find(o => o.id === id).start.x === 30, 'a hand\'s changes stay'); assert.notStrictEqual(l.find(o => o.id === 'shot2').name, was); });
      const seed = S().film.seed; one('film.look', {}, () => assert.deepStrictEqual([look(), S().film.seed], ['SPACE', seed + 1], 'other pictures in the same look'));
      one('film.change', { i: 1, set: { mode: 'ZOOM' } }, () => assert.strictEqual(of(1).trans.mode, 'ZOOM'));
      one('film.words', { title: 'ONE', end: '' }, () => { assert.strictEqual(of(0).objects.find(o => o.id === 'title').text, 'ONE'); assert(!of(n - 1).objects.some(o => o.id === 'last'), 'no words, none there'); });
      one('film.shape', { shape: 'TALL' }, () => assert.strictEqual(S().film.shape, 'TALL'));
      C.exec('section.copy', { k: drop - 1 }); assert.strictEqual(shots().length, n + 1); assert(of(drop + 1).objects.some(o => o.text === 'HELLO'), 'a scene goes with its section');
      const k = S().tracks.length - 1, r = { track: k, signal: 'FALL', port: 'SCALE', amount: 30 }; C.exec('film.thingSet', { i: 2, id, set: { patch: [r] } }); C.exec('track.move', { from: k, to: 0 }, {}); const p = of(2).objects.find(o => o.id === id).patch[0]; assert.strictEqual(S().tracks[p.track].name, V.clone(S().tracks[p.track]).name);
      C.exec('section.copy', { k: drop - 1 }); one('film.reset', { i: 2 }, () => assert.strictEqual(S().sections[2].picture, null));
      assert(!C.when('film.duplicate', { i: 0 }) && /section/.test(C.whyNot('film.duplicate', { i: 0 })), 'its order is the arrangement\'s');
    } finally { Doc.load(start); }
  };
  T['film: what a hand did is still there in another look, and when parts are put in or made longer'] = async () => {
    const start = V.clone(M.song), S = () => /** @type {any} */ (M.song), F = A.film, of = i => F.shotAt(S(), i), at = (i, id) => of(i).objects.find(o => o.id === id);
    try {
      await C.exec('song.load', { song: JSON.parse(JSON.stringify(await A.bandMake('HOUSE', 4))), fresh: true }, { confirmed: true });
      const drop = F.parts(S()).find(p => p.kind === 'PEAK').from, ring = S().sections.findIndex((_, i) => at(i, 'ring'));
      const font = at(0, 'title').font; C.exec('film.thingSet', { i: 0, id: 'title', set: { font } }); // (said, though it was so)
      const slow = S().sections.findIndex((_, i) => i > drop && at(i, 'shot1')?.kind === 'CLIP'), clip = at(slow, 'shot1').clip; C.exec('film.rate', { i: slow, id: 'shot1', rate: .5 });
      const patch = [{ track: 0, pad: 0, signal: 'FALL', port: 'SCALE', amount: 42 }]; C.exec('film.thingSet', { i: ring, id: 'ring', set: { patch } });
      C.exec('film.look', { look: 'SPACE' }); assert.deepStrictEqual([at(0, 'title').font, at(slow, 'shot1').clip, at(slow, 'shot1').rate, at(ring, 'ring').patch[0].amount], [font, clip, .5, 42]);
      one('film.reset', { i: slow, id: 'shot1' }, () => assert.notStrictEqual(at(slow, 'shot1').clip, clip)); assert(at(ring, 'ring').patch[0].amount === 42);
      C.exec('section.copy', { k: drop }); assert.strictEqual(at(ring + 1, 'ring').patch[0].amount, 42, 'the ring stays where a hand changed it');
      C.exec('film.thingRemove', { i: ring + 1, id: 'ring' }); assert(!at(ring + 1, 'ring'));
      // (one colour for the film, and each scene keeps its own picture)
      const pics = () => S().sections.map((_, i) => of(i).objects.filter(o => o.layer === 3).map(o => o.clip || o.photo || o.gen).join()), was = pics(); C.exec('film.grade', { i: 1, id: 'shot1', set: { warm: 40 } });
      one('film.spread', { i: 1, id: 'shot1' }, () => { assert.deepStrictEqual(pics(), was); assert(S().sections.every((_, i) => of(i).objects.filter(o => o.layer === 3).every(o => o.grade.warm === 40))); });
      C.exec('film.look', { look: 'ROAD' }); assert(pics().filter((x, i) => x !== was[i]).length > 5, 'the pictures are the look\'s'); assert(at(drop, 'shot1').grade.warm === 40);
      assert.match(C.whyNot('film.thingSet', { i: 0, id: 'title', set: { font: 'FAT' } }), /WIDE/); assert.match(C.whyNot('film.fx', { i: 1, id: 'shot1', slot: 16, type: 'TAPE' }), /free one on shot1 is 0/);
    } finally { Doc.load(start); }
  };
  T['film: the two examples write a song and its film: wide with two pictures chosen, and half a minute upright'] = async () => {
    const read = f => require('fs').readFileSync(require('path').join(__dirname, '../../ui/spl/examples/' + f + '.spl'), 'utf8'), W = window, F = W.S88App.film;
    for (const [f, shape, end] of [['night-shift', undefined, 'HOME BY SUNRISE'], ['half-minute', 'TALL', 'THAT WAS IT']]) {
      const r = await W.S88Spl.run(read(f), W.S88App.splHost); assert(r.ok, r.error); const s = W.S88.song, l = s.sections.map((_, i) => F.shotAt(s, i));
      assert.strictEqual(s.film.shape, shape); assert(l.every(q => q.why && q.objects.length)); assert(l.at(-1).objects.some(o => o.text === end)); assert.deepStrictEqual(W.S88Schema.validate(s), []);
      const secs = s.sections.reduce((n, x) => n + x.bars, 0) * 240 / s.bpm; if (shape) assert(Math.abs(secs - 30) < 1.5, secs + ' s'); else assert.strictEqual(s.sections.filter(x => x.picture).length, 1);
    }
  };
  T['film: words one at a time, no picture too long, and the last one there until the music has rung out'] = async () => {
    const start = V.clone(M.song), F = A.film, Stock = A.filmStock, span = (sc, o) => [o.at || 0, o.len ? (o.at || 0) + o.len : sc.bars * 4];
    try {
      for (const genre of ['HOUSE', 'TECHNO', 'FUNK', 'COUNTRY', 'TRANCE', 'REGGAE']) {
        await C.exec('song.load', { song: JSON.parse(JSON.stringify(await A.bandMake(genre, 2))), fresh: true }, { confirmed: true }); const s = /** @type {any} */ (M.song);
        for (const look of F.LOOKS) {
          C.exec('film.look', { look: look.id }); const l = s.sections.map((_, i) => F.shotAt(s, i));
          for (const sc of l) {
            const said = sc.objects.filter(o => o.kind === 'LYRICS' || (o.kind === 'TEXT' && o.text)).map(o => span(sc, o)).sort((a, b) => a[0] - b[0]); assert(said.every((q, i) => !i || q[0] >= said[i - 1][1]), genre + ' ' + look.id + ': words on words');
            for (const o of sc.objects.filter(x => Stock.written(Stock.key(x)))) assert(!said.some(q => q[0] < span(sc, o)[1] && span(sc, o)[0] < q[1]), look.id + ': words on ' + Stock.key(o));
          }
          assert(!l.at(-1).objects.some(o => o.kind === 'BOX' && o.end.opacity > 90), 'not black at the end');
          for (const sc of l) for (let beat = 0; beat < sc.bars * 4; ++beat) assert(sc.objects.some(o => o.layer === 3 && o.kind !== 'BOX' && span(sc, o)[0] <= beat && span(sc, o)[1] > beat), genre + ' ' + look.id + ': the back has a picture on every beat');
        }
      }
      await C.exec('song.load', { song: JSON.parse(JSON.stringify(await A.bandMake('HOUSE', 1))), fresh: true }, { confirmed: true });
      const from = F.parts(M.song).find(p => p.kind === 'PEAK').from, rest = () => JSON.stringify(M.song.sections.map((_, i) => F.shotAt(M.song, i)).slice(from)), was = rest();
      C.exec('section.bars', { k: from - 1, bars: 12 }); assert.strictEqual(rest(), was, 'a longer build leaves the pictures after it');
      const at = from + 1; C.exec('film.fx', { i: at, id: 'shot1', type: 'SPLIT' }); C.exec('film.fx', { i: at, id: 'shot1', type: 'MELT' }); assert.deepStrictEqual(F.shotAt(M.song, at).objects.find(o => o.id === 'shot1').fx.map(x => x.type), ['SPLIT', 'MELT'], 'no slot said: the next free one');
      const f = { scenes: [{ bars: 4, objects: [{ at: 0, len: 0 }, { at: 8, len: 8 }] }, { bars: 4, objects: [] }] }; assert.strictEqual(F.held(f, 4, 1.2), 2); assert.deepStrictEqual([f.scenes.length, f.scenes[0].bars, f.scenes[0].objects[1].len], [1, 6, 0]);
    } finally { Doc.load(start); }
  };
  T['film: a strip of its own is fitted to the parts, and a look takes its place'] = async () => {
    const start = V.clone(M.song), S = () => /** @type {any} */ (M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true }); if (!S().sections.length) C.exec('section.append', { i: 0 }); C.exec('section.ghost', { k: 0 });
      one('film.link', { film: { scenes: [{ name: 'A', objects: [words] }, { name: 'B', objects: [] }] } }, () => { assert.strictEqual(film().linked, true); assert.strictEqual(S().sections[0].picture.name, 'A'); assert(S().sections.every(x => x.entrance)); });
      one('film.place', { i: 0, id: 0, layer: 2 }, () => assert.strictEqual(A.film.shotAt(S(), 0).objects[0].layer, 2));
      one('film.look', { look: 'ROAD' }, () => assert(S().sections.every(x => !x.picture && !x.entrance)));
    } finally { Doc.load(start); }
  };
  return T;
};
