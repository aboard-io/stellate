// The film cut by command (ui/os/app/film-cut.js), with no page. Each is one step of undo, a script can say each, and a cut
// changes nothing that is seen: at every moment the two halves show what the one did.
'use strict';
module.exports = (H, assert) => {
  const T = {},
    M = H.M,
    V = H.V,
    C = window.S88C,
    Doc = window.S88Doc;
  const song = () => /** @type {any} */ (M.song),
    things = () => song().film.scenes[0].objects;
  const pose = (x, more) => ({
    x,
    y: 50,
    w: 100,
    h: 100,
    scale: 100,
    rot: 0,
    rx: 0,
    ry: 0,
    opacity: 100,
    ...more,
  });
  const clip = {
    kind: 'CLIP',
    name: 'Cat',
    clip: 'cat',
    layer: 1,
    start: pose(20),
    end: pose(80),
    ease: 'LINEAR',
  };
  const near = (a, b, says) => assert(Math.abs(a - b) < 1e-3, says + ': ' + a + ' and not ' + b);
  /** one step, undone and done again, and what it made looked at */
  const one = (id, a, look) => {
    const was = JSON.stringify(M.song);
    assert.notStrictEqual(C.exec(id, a), false, id + ' runs');
    const now = JSON.stringify(M.song);
    Doc.undo();
    assert.strictEqual(JSON.stringify(M.song), was, id + ' is undone in one step');
    Doc.redo();
    assert.strictEqual(JSON.stringify(M.song), now, id + ' is done again');
    if (look) look(things());
  };
  /** a new song with one scene of four bars, and these things in it */
  const fresh = async (...l) => {
    await C.exec('song.init', {}, { confirmed: true });
    const from = { master: {}, scenes: [{ id: 's1', name: 'ONE', bars: 4, objects: [] }] };
    for (const thing of l) C.exec('film.put', { i: 0, thing, from });
    return things().map(o => o.id);
  };
  const test = (name, fn) => {
    T['film cut: ' + name] = async () => {
      const start = V.clone(M.song);
      try {
        await fn();
      } finally {
        Doc.load(start);
      }
    };
  };

  test('a split shows what the whole did', async () => {
    const [id] = await fresh(clip);
    one('film.split', { i: 0, id, at: 6 }, l => {
      assert.strictEqual(l.length, 2);
      const [a, b] = l;
      assert.notStrictEqual(a.id, b.id);
      near(a.len, 6, 'the first is as long as the cut');
      near(b.at, 6, 'the second begins there');
      near(b.skip, (6 * 60) / song().bpm, 'its film goes on from there');
      // the movement went from 20 to 80 in 16 beats, and still does
      near(b.keys[0].at, -6, 'its movement began before it did');
      near(b.keys[1].at, 10, 'and ends where it ended');
    });
    assert.strictEqual(C.when('film.split', { i: 0, id, at: 9 }), false, 'the line has to be inside it');
  });
  test('trimmed, it stays where it was in the song', async () => {
    const [id] = await fresh(clip);
    one('film.trim', { i: 0, id, edge: 'IN', to: 3.9, snap: 1 }, ([o]) => {
      near(o.at, 4, 'to the nearest beat');
      near(o.skip, (4 * 60) / song().bpm, 'the picture there is the one that was there');
      assert.strictEqual(o.len, 0, 'it goes on to the end still');
    });
    one('film.trim', { i: 0, id, edge: 'OUT', to: 10 }, ([o]) => near(o.len, 6, 'its end'));
    one('film.trim', { i: 0, id, edge: 'IN', to: 0 }, ([o]) =>
      near(o.skip, 0, 'pulled back out, nothing is lost')
    );
  });
  test('ripple: what follows moves up', async () => {
    const [a, b, c] = await fresh(
      { ...clip, at: 0, len: 4 },
      { ...clip, at: 4, len: 4 },
      { ...clip, at: 10, len: 2 }
    );
    one('film.trim', { i: 0, id: a, edge: 'OUT', to: 3, ripple: true }, l =>
      assert.deepStrictEqual(
        l.map(o => o.at || 0),
        [0, 3, 9]
      )
    );
    one('film.ripple', { i: 0, id: b }, l =>
      assert.deepStrictEqual(
        l.map(o => [o.id, o.at || 0]),
        [
          [a, 0],
          [c, 5],
        ]
      )
    );
    one('film.ripple', { i: 0, id: c, gap: true }, l => near(l[1].at, 3, 'the gap is closed'));
  });
  test('placed on a beat and a layer', async () => {
    const [id] = await fresh({ ...clip, len: 4 });
    one('film.place', { i: 0, id, at: 5.2, layer: 3, snap: 0.5 }, ([o]) =>
      assert.deepStrictEqual([o.at, o.layer, o.len], [5, 3, 4])
    );
    assert.strictEqual(C.when('film.place', { i: 0, id, layer: 4 }), false);
  });
  test('its speed, its direction and its part of the film', async () => {
    const [id] = await fresh(clip);
    one('film.rate', { i: 0, id, rate: 99 }, ([o]) => assert.strictEqual(o.rate, 8));
    one('film.rate', { i: 0, id, rate: 0.5, rev: true, loop: 'PING' }, ([o]) =>
      assert.deepStrictEqual([o.rate, o.rev, o.loop], [0.5, true, 'PING'])
    );
    one('film.source', { i: 0, id, from: 1, to: 3 }, ([o]) =>
      assert.deepStrictEqual([o.from, o.to], [1, 3])
    );
    one('film.source', { i: 0, id, slip: 0.5 }, ([o]) => near(o.skip, 0.5, 'slipped'));
    assert.strictEqual(C.when('film.source', { i: 0, id, from: 3, to: 1 }), false);
    const [words] = await fresh({
      kind: 'TEXT',
      name: 'Words',
      text: 'HI',
      layer: 0,
      start: pose(50),
      end: pose(50),
    });
    assert.strictEqual(C.when('film.rate', { i: 0, id: words, rate: 2 }), false, 'words have no speed');
  });
  test('keys: a new one changes nothing until it is moved', async () => {
    const [id] = await fresh(clip);
    one('film.key', { i: 0, id, at: 8 }, ([o]) => {
      assert.strictEqual(o.keys.length, 3);
      near(o.keys[1].x, 50, 'halfway');
    });
    one('film.key', { i: 0, id, at: 8, pose: { x: 90, rot: 45 }, ease: 'BOUNCE' }, ([o]) =>
      assert.deepStrictEqual([o.keys[1].x, o.keys[1].rot, o.keys[1].ease], [90, 45, 'BOUNCE'])
    );
    one('film.key', { i: 0, id, at: 8, off: true }, ([o]) => assert.strictEqual(o.keys.length, 2));
  });
  test('colour and effects, each put on, changed and taken off', async () => {
    const [id] = await fresh(clip);
    one('film.grade', { i: 0, id, set: { warm: 500, fade: 10 } }, ([o]) =>
      assert.deepStrictEqual(o.grade, { warm: 100, fade: 10 })
    );
    one('film.grade', { i: 0, id }, ([o]) => assert.strictEqual(o.grade, null));
    one('film.fx', { i: 0, id, slot: 0, type: 'JPEG', set: { amount: 30, seed: 9 } }, ([o]) =>
      assert.deepStrictEqual([o.fx[0].type, o.fx[0].amount, o.fx[0].seed], ['JPEG', 30, 9])
    );
    one('film.fx', { i: 0, id, slot: 0, set: { drive: 'BEAT' } }, ([o]) =>
      assert.deepStrictEqual([o.fx[0].drive, o.fx[0].amount], ['BEAT', 30])
    );
    one('film.fx', { i: 0, id, slot: 0, type: 'OFF' }, ([o]) => assert.strictEqual(o.fx.length, 0));
    assert.strictEqual(C.when('film.fx', { i: 0, id, slot: 0, type: 'NO SUCH' }), false);
  });
  return T;
};
