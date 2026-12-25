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
    const A = window.S88App.film;
    one('film.split', { i: 0, id, at: 6 }, l => {
      assert.strictEqual(l.length, 2);
      const [a, b] = l;
      assert.notStrictEqual(a.id, b.id);
      near(a.len, 6, 'the first is as long as the cut');
      near(b.at, 6, 'the second begins there');
      near(b.skip, (6 * 60) / song().bpm, 'its film goes on from there');
      // the movement went from 20 to 80 in 16 beats, and still does across both halves
      near(A.poseAt(a, 0, 6).x, 20, 'first half starts at 20');
      near(A.poseAt(a, 3, 6).x, 31.25, 'first half midpose');
      near(A.poseAt(a, 6, 6).x, 42.5, 'exact pose at the cut');
      near(A.poseAt(b, 0, 10).x, 42.5, 'second half continues from the cut');
      near(A.poseAt(b, 5, 10).x, 61.25, 'second half midpose');
      near(A.poseAt(b, 10, 10).x, 80, 'and reaches 80');
    });
    assert.strictEqual(C.when('film.split', { i: 0, id, at: 9 }), false, 'the line has to be inside it');

    // Finding 6: splitting SMOOTH and STEP keeps the exact eased curve before and after the cut.
    const [sid] = await fresh({ ...clip, start: pose(0), end: pose(100), ease: 'SMOOTH' });
    one('film.split', { i: 0, id: sid, at: 8 }, ([a, b]) => {
      // SMOOTH(4/16 = 0.25) = 0.25^2 * (3 - 0.5) = 0.15625 -> X = 15.625 (not 25!)
      near(A.poseAt(a, 4, 8).x, 15.625, 'SMOOTH before cut keeps original curve');
      near(A.poseAt(a, 8, 8).x, 50, 'SMOOTH at cut');
      near(A.poseAt(b, 0, 8).x, 50, 'SMOOTH after cut starts at 50');
      near(A.poseAt(b, 4, 8).x, 84.375, 'SMOOTH after cut keeps original curve');
    });
    const [tid] = await fresh({ ...clip, start: pose(0), end: pose(100), ease: 'STEP' });
    one('film.split', { i: 0, id: tid, at: 8 }, ([a, b]) => {
      // STEP(4/16 = 0.25 < 0.5) = 0 (not 100!)
      near(A.poseAt(a, 4, 8).x, 0, 'STEP before cut stays at 0');
      near(A.poseAt(b, 0, 8).x, 100, 'STEP at cut jumps to 100');
    });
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

    // Finding 6: trimming IN/OUT is reversible and preserves keys outside the visible range.
    const [kid] = await fresh({
      ...clip,
      keys: [0, 2, 4, 8, 16].map((at, idx) => ({ at, ...pose(idx * 25), ease: 'SMOOTH' })),
    });
    one('film.trim', { i: 0, id: kid, edge: 'IN', to: 4 }, ([o]) => {
      assert.deepStrictEqual(o.keys.map(k => k.at), [-4, -2, 0, 4, 12], 'keys shifted without deletion');
    });
    one('film.trim', { i: 0, id: kid, edge: 'IN', to: 0 }, ([o]) => {
      assert.deepStrictEqual(o.keys.map(k => k.at), [0, 2, 4, 8, 16], 'all 5 keys restored after pulling IN back');
      assert.deepStrictEqual(o.keys.map(k => k.x), [0, 25, 50, 75, 100], 'restored key poses intact');
    });
    one('film.trim', { i: 0, id: kid, edge: 'OUT', to: 6 }, ([o]) => {
      assert.deepStrictEqual(o.keys.map(k => k.at), [0, 2, 4, 8, 16], 'trim OUT keeps later keys');
    });
    one('film.trim', { i: 0, id: kid, edge: 'OUT', to: 16 }, ([o]) => {
      assert.deepStrictEqual(o.keys.map(k => k.at), [0, 2, 4, 8, 16], 'pulling OUT back restores full range');
    });
  });
  test('split and trim follow tempo changes', async () => {
    // Finding 7: 120 BPM for beats 0..4 (2s), then 60 BPM from beat 4 (bar 1) onward (4s for beats 4..8 -> 6s total).
    const [id] = await fresh(clip);
    const s = V.clone(song());
    s.bpm = 120;
    s.tempo = [{ bar: 1, bpm: 60, to: 'HOLD' }];
    Doc.load(s);
    one('film.split', { i: 0, id, at: 8 }, ([, b]) => {
      near(b.skip, 6, 'split at beat 8 skips 6s across 120->60 BPM change');
      near(b.skipB, 8, 'beat skip stays 8');
    });
    const [tid] = await fresh(clip);
    const s2 = V.clone(song());
    s2.bpm = 120;
    s2.tempo = [{ bar: 1, bpm: 60, to: 'HOLD' }];
    Doc.load(s2);
    one('film.trim', { i: 0, id: tid, edge: 'IN', to: 8 }, ([o]) => {
      near(o.skip, 6, 'trim IN to beat 8 skips 6s across tempo change');
    });
    one('film.trim', { i: 0, id: tid, edge: 'IN', to: 0 }, ([o]) => {
      near(o.skip, 0, 'pulling IN back to beat 0 returns skip to 0');
    });
    // Fitted clip still tracks beats independently of tempo map.
    const [fid] = await fresh({ ...clip, fit: 16 });
    const s3 = V.clone(song());
    s3.bpm = 120;
    s3.tempo = [{ bar: 1, bpm: 60, to: 'HOLD' }];
    Doc.load(s3);
    one('film.split', { i: 0, id: fid, at: 8 }, ([, b]) => {
      near(b.skipB, 8, 'fitted clip split keeps exact beat skip');
    });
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
  test('ripple does not push clips onto overlapping ones', async () => {
    // Removing a clip that overlaps an earlier one stops before pushing the next clip onto it.
    const [, b1] = await fresh(
      { ...clip, at: 0, len: 6 },
      { ...clip, at: 2, len: 4 },
      { ...clip, at: 6, len: 4 }
    );
    one('film.ripple', { i: 0, id: b1 }, l =>
      assert.deepStrictEqual(
        l.map(o => o.at || 0),
        [0, 6]
      )
    );
    // Partial overlap: later clip closes only the free space left after the earlier clip.
    const [, b2] = await fresh(
      { ...clip, at: 0, len: 4 },
      { ...clip, at: 2, len: 6 },
      { ...clip, at: 8, len: 4 }
    );
    one('film.ripple', { i: 0, id: b2 }, l =>
      assert.deepStrictEqual(
        l.map(o => o.at || 0),
        [0, 4]
      )
    );
    // gap: true stops before pushing a trailing clip onto a stationary overlapping clip.
    const [, b3] = await fresh(
      { ...clip, at: 0, len: 2 },
      { ...clip, at: 6, len: 4 },
      { ...clip, at: 8, len: 4 },
      { ...clip, at: 14, len: 2 }
    );
    one('film.ripple', { i: 0, id: b3, gap: true }, l =>
      assert.deepStrictEqual(
        l.map(o => o.at || 0),
        [0, 4, 8, 12]
      )
    );
    // gap: true when an earlier clip already spans across the target moves nothing.
    const [, b4] = await fresh(
      { ...clip, at: 0, len: 10 },
      { ...clip, at: 4, len: 2 },
      { ...clip, at: 10, len: 4 }
    );
    assert.notStrictEqual(C.exec('film.ripple', { i: 0, id: b4, gap: true }), false);
    assert.deepStrictEqual(
      things().map(o => o.at || 0),
      [0, 4, 10]
    );
  });
  test('trim and ripple in a shorter shared section keep the longer section intact', async () => {
    const A = window.S88App,
      O = window.S88Ops,
      S = () => song();
    const setupShared = async objects => {
      await C.exec('song.init', {}, { confirmed: true });
      if (!S().sections.length) C.exec('section.append', { i: 0 });
      C.exec('section.ghost', { k: 0 });
      Doc.dispatch([
        O.set(['sections', 0, 'bars'], 4),
        O.set(['sections', 0, 'repeat'], 1),
        O.set(['sections', 1, 'bars'], 8),
        O.set(['sections', 1, 'repeat'], 1),
      ]);
      C.exec('film.link', { film: { scenes: [{ name: 'A', objects }] } });
      return () => A.film.shotAt(S(), 1).objects;
    };
    // Trim IN from the shorter section (16 beats) keeps the clip's end at beat 20 in the longer section (32 beats).
    let objs = await setupShared([{ ...clip, at: 12, len: 8 }]);
    assert.notStrictEqual(C.exec('film.trim', { i: 0, id: 0, edge: 'IN', to: 10 }), false);
    assert.deepStrictEqual([objs()[0].at, objs()[0].len], [10, 10]);

    // Trim OUT to the shorter section's end does not turn len into 0 (stretching across the longer section).
    objs = await setupShared([{ ...clip, at: 0, len: 8 }]);
    assert.notStrictEqual(C.exec('film.trim', { i: 0, id: 0, edge: 'OUT', to: 16 }), false);
    assert.strictEqual(objs()[0].len, 16);

    // Trim OUT with ripple shifts a clip past beat 16 by the exact delta instead of clamping it into section 0.
    objs = await setupShared([
      { ...clip, at: 0, len: 4 },
      { ...clip, at: 20, len: 4 },
    ]);
    assert.notStrictEqual(C.exec('film.trim', { i: 0, id: 0, edge: 'OUT', to: 2, ripple: true }), false);
    assert.deepStrictEqual([objs()[0].len, objs()[1].at], [2, 18]);
    assert.notStrictEqual(C.exec('film.trim', { i: 0, id: 0, edge: 'OUT', to: 6, ripple: true }), false);
    assert.deepStrictEqual([objs()[0].len, objs()[1].at], [6, 22]);

    // film.ripple shifts a clip past beat 16 cleanly and preserves a whole clip's length in the longer section.
    objs = await setupShared([
      { ...clip, at: 0, len: 4 },
      { ...clip, at: 20, len: 4 },
    ]);
    assert.notStrictEqual(C.exec('film.ripple', { i: 0, id: 0 }), false);
    assert.deepStrictEqual([objs()[0].at, objs()[0].len], [16, 4]);

    objs = await setupShared([
      { ...clip, at: 0, len: 4 },
      { ...clip, at: 4, len: 0 },
    ]);
    assert.notStrictEqual(C.exec('film.ripple', { i: 0, id: 0 }), false);
    assert.deepStrictEqual([objs()[0].at, objs()[0].len], [0, 28]);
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
    // Changing a single boundary past the other is refused instead of silently resetting `to` to 0.
    assert.strictEqual(C.when('film.source', { i: 0, id, from: 4 }), false);
    assert.strictEqual(C.when('film.source', { i: 0, id, to: 0.5 }), false);
    assert.deepStrictEqual([things()[0].from, things()[0].to], [1, 3]);
    one('film.source', { i: 0, id, to: 0 }, ([o]) => assert.deepStrictEqual([o.from, o.to], [1, 0]));
    // A clip fitted to beats honours `slip` during playback and stays continuous across a split.
    const fs = require('fs'),
      path = require('path'),
      vm = require('vm');
    const veBox = /** @type {any} */ ({
      Math,
      Number,
      String,
      Object,
      Array,
      JSON,
      Date,
      Error,
      Map,
      Set,
      Promise,
      Uint8ClampedArray,
      Float32Array,
      isFinite,
    });
    veBox.window = veBox;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../ui/video-engine.js'), 'utf8'), veBox);
    const clipTime = veBox.S88VideoEngine.clipTime;
    const [fid] = await fresh({ ...clip, fit: 8 });
    one('film.source', { i: 0, id: fid, slip: 0.5 }, ([o]) => {
      near(clipTime(o, 4, 0, 0).at, 0.5, 'fitted clip honours slip at start');
      near(clipTime(o, 4, 1, 2).at, 1.5, 'fitted clip honours slip mid-clip');
    });
    one('film.split', { i: 0, id: fid, at: 4 }, ([a, b]) => {
      near(clipTime(a, 4, 2, 4).at, 2.5, 'first half reaches 2.5s at cut');
      near(clipTime(b, 4, 0, 0).at, 2.5, 'second half continues from 2.5s without double-skipping');
    });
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
    // When two keys lie within 1/32 of `at`, edit and remove pick the closest key rather than the first.
    const [cid] = await fresh({
      ...clip,
      keys: [
        { at: 1, ...pose(10), ease: 'LINEAR' },
        { at: 1.04, ...pose(90), ease: 'LINEAR' },
      ],
    });
    one('film.key', { i: 0, id: cid, at: 1.03, pose: { x: 77 } }, ([o]) => {
      assert.deepStrictEqual(
        o.keys.map(k => [k.at, k.x]),
        [
          [1, 10],
          [1.04, 77],
        ]
      );
    });
    one('film.key', { i: 0, id: cid, at: 1.03, off: true }, ([o]) => {
      assert.deepStrictEqual(
        o.keys.map(k => [k.at, k.x]),
        [[1, 10]]
      );
    });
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

  test('fuzz: random orders, wild numbers, undo/redo byte-exact, invariants & save/open', async () => {
    await fresh(
      { ...clip, at: 0, len: 4, layer: 1 },
      { ...clip, at: 5, len: 5, layer: 1 },
      { ...clip, at: 0, len: 8, layer: 2 }
    );
    const A = window.S88App.film;
    const LEAST = A.LEAST || 1 / 16;
    let seed = 0x5eed1234;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const pick = arr => arr[Math.floor(rand() * arr.length)];
    const wildFinite = () => {
      const r = rand();
      if (r < 0.1) return -0;
      if (r < 0.22) return (rand() - 0.5) * 1e6;
      if (r < 0.38) return -rand() * 20;
      if (r < 0.5) return rand() * 1e-4;
      return Math.round(rand() * 20 * 16) / 16;
    };
    const wildNested = () => {
      const r = rand();
      if (r < 0.12) return NaN;
      if (r < 0.22) return Infinity;
      if (r < 0.32) return -Infinity;
      return wildFinite();
    };
    // Direct refusal of non-finite top-level numbers via C.when (without tripping C.checkArgs error log).
    const firstId = things()[0].id;
    for (const bad of [NaN, Infinity, -Infinity]) {
      assert.strictEqual(C.when('film.trim', { i: 0, id: firstId, edge: 'IN', to: bad }), false);
      assert.strictEqual(C.when('film.split', { i: 0, id: firstId, at: bad }), false);
      assert.strictEqual(C.when('film.place', { i: 0, id: firstId, at: bad }), false);
      assert.strictEqual(C.when('film.place', { i: 0, id: firstId, len: bad }), false);
      assert.strictEqual(C.when('film.rate', { i: 0, id: firstId, rate: bad }), false);
      assert.strictEqual(C.when('film.rate', { i: 0, id: firstId, fit: bad }), false);
      assert.strictEqual(C.when('film.source', { i: 0, id: firstId, from: bad }), false);
      assert.strictEqual(C.when('film.source', { i: 0, id: firstId, to: bad }), false);
      assert.strictEqual(C.when('film.source', { i: 0, id: firstId, slip: bad }), false);
      assert.strictEqual(C.when('film.key', { i: 0, id: firstId, at: bad }), false);
    }
    const checkFinite = (val, path) => {
      if (typeof val === 'number') {
        assert(Number.isFinite(val), 'non-finite number at ' + path + ': ' + val);
      } else if (Array.isArray(val)) {
        for (let i = 0; i < val.length; i++) checkFinite(val[i], path + '[' + i + ']');
      } else if (val && typeof val === 'object') {
        for (const [k, v] of Object.entries(val)) checkFinite(v, path + '.' + k);
      }
    };
    let piled = 0;
    const assertInvariants = (stepLabel, cmd) => {
      const s = song();
      const sc = s.film.scenes[0];
      const all = Math.max(1, sc.bars || 4) * 4;
      const list = sc.objects || [];
      checkFinite(sc, stepLabel);
      // Group by track (layer 0..3) and verify bounds, what lies over what, and keys inside clip.
      const byLayer = [[], [], [], []];
      for (const o of list) {
        assert(Number.isInteger(o.layer) && o.layer >= 0 && o.layer < 4, stepLabel + ': bad layer ' + o.layer);
        const w = A.span(o, all);
        assert(w.at >= -1e-6, stepLabel + ': clip before 0: ' + w.at);
        assert(w.end <= all + 1e-6, stepLabel + ': clip past scene end: ' + w.end + ' > ' + all);
        assert(w.len >= LEAST - 1e-6, stepLabel + ': clip shorter than LEAST: ' + w.len);
        if (o.len > 0) assert(o.at + o.len <= all + 1e-6, stepLabel + ': raw len outside scene');
        if (o.keys) {
          assert(o.keys.length <= 128, stepLabel + ': too many keys');
          for (let i = 0; i < o.keys.length; i++) {
            const k = o.keys[i];
            assert(Number.isFinite(k.at), stepLabel + ': non-finite key time: ' + k.at);
            if (i > 0) assert(k.at >= o.keys[i - 1].at - 1e-6, stepLabel + ': keys unsorted');
          }
        }
        byLayer[o.layer].push(w);
      }
      let over = 0;
      for (let l = 0; l < 4; l++) {
        byLayer[l].sort((a, b) => a.at - b.at);
        for (let i = 1; i < byLayer[l].length; i++) if (byLayer[l][i - 1].end > byLayer[l][i].at + 1e-6) over++;
      }
      // (only a thing that is placed may come to lie over another)
      if (!piled && cmd !== 'film.place') assert(!over, stepLabel + ': put one clip over another');
      piled = over;
    };

    const cmds = ['film.trim', 'film.split', 'film.place', 'film.ripple', 'film.rate', 'film.source', 'film.key', 'film.grade', 'film.fx', 'film.set'];
    let succeeded = 0;
    for (let step = 0; step < 400; step++) {
      const list = things();
      if (list.length === 0) {
        // Re-seed one clip if ripple removed them all
        C.exec('film.put', { i: 0, thing: { ...clip, at: 0, len: 8, layer: 1 } });
      }
      const cur = things();
      const target = pick(cur);
      const id = target.id;
      const cmd = pick(cmds);
      let args = { i: 0, id };
      if (cmd === 'film.trim') {
        args = { i: 0, id, edge: pick(['IN', 'OUT', 'BAD']), to: wildFinite(), snap: rand() < 0.4 ? wildFinite() : undefined, ripple: rand() < 0.4 };
      } else if (cmd === 'film.split') {
        const all = Math.max(1, song().film.scenes[0].bars || 4) * 4;
        const w = A.span(target, all);
        const at = rand() < 0.65 ? w.at + (0.2 + rand() * 0.6) * w.len : wildFinite();
        args = { i: 0, id, at, snap: rand() < 0.3 ? pick([0, 0.25, 1, -1]) : undefined };
      } else if (cmd === 'film.place') {
        args = {
          i: 0,
          id,
          at: rand() < 0.7 ? wildFinite() : undefined,
          layer: rand() < 0.5 ? pick([-1, 0, 1, 2, 3, 4]) : undefined,
          len: rand() < 0.5 ? wildFinite() : undefined,
          snap: rand() < 0.3 ? pick([0, 0.5, 1, -2]) : undefined,
        };
      } else if (cmd === 'film.ripple') {
        args = { i: 0, id, gap: rand() < 0.65 };
      } else if (cmd === 'film.rate') {
        args = {
          i: 0,
          id,
          rate: rand() < 0.6 ? wildFinite() : undefined,
          rev: rand() < 0.5 ? rand() < 0.5 : undefined,
          loop: rand() < 0.5 ? pick(['LOOP', 'PING', 'HOLD', 'ONCE', 'BOGUS']) : undefined,
          fit: rand() < 0.5 ? wildFinite() : undefined,
        };
      } else if (cmd === 'film.source') {
        args = {
          i: 0,
          id,
          from: rand() < 0.6 ? wildFinite() : undefined,
          to: rand() < 0.6 ? wildFinite() : undefined,
          slip: rand() < 0.5 ? wildFinite() : undefined,
        };
      } else if (cmd === 'film.key') {
        const all = Math.max(1, song().film.scenes[0].bars || 4) * 4;
        const w = A.span(target, all);
        args = {
          i: 0,
          id,
          at: rand() < 0.65 ? rand() * w.len : wildFinite(),
          pose: rand() < 0.7 ? { x: wildNested(), opacity: wildNested() } : undefined,
          ease: rand() < 0.4 ? pick(['LINEAR', 'SMOOTH', 'BOUNCE', 'NOPE']) : undefined,
          off: rand() < 0.25,
        };
      } else if (cmd === 'film.grade') {
        args = { i: 0, id, set: rand() < 0.8 ? { warm: wildNested(), fade: wildNested() } : undefined };
      } else if (cmd === 'film.fx') {
        args = {
          i: 0,
          id,
          slot: pick([-1, 0, 1, 2, 3, 4]),
          type: rand() < 0.6 ? pick(['JPEG', 'TABLES', 'TAPE', 'OFF', 'UNKNOWN']) : undefined,
          set: rand() < 0.6 ? { amount: wildNested(), seed: wildNested(), drive: pick(['HELD', 'BEAT', 'BAD']) } : undefined,
        };
      } else if (cmd === 'film.set') {
        args = { i: 0, set: { bars: pick([1, 2, 4, 8, 99, 0]) } };
      }

      const before = JSON.stringify(M.song);
      const res = C.exec(cmd, args);
      const after = JSON.stringify(M.song);
      if (res !== false && after !== before) {
        succeeded++;
        assertInvariants('step ' + step + ' ' + cmd, cmd);
        Doc.undo();
        assert.strictEqual(JSON.stringify(M.song), before, 'undo mismatch after ' + cmd + ' at step ' + step);
        Doc.redo();
        assert.strictEqual(JSON.stringify(M.song), after, 'redo mismatch after ' + cmd + ' at step ' + step);
      } else {
        assert.strictEqual(after, before, 'refused/noop command must not mutate song: ' + cmd);
      }
    }
    assert(succeeded >= 80, 'fuzzer should execute many valid mutations, got ' + succeeded);

    // Saved song opens identically (JSON + migrate + Doc.load, and SPL write/plain).
    const saved = JSON.stringify(M.song);
    const parsed = JSON.parse(saved);
    const migrated = window.S88Song && window.S88Song.migrate ? window.S88Song.migrate(parsed) : parsed;
    Doc.load(migrated);
    assert.strictEqual(JSON.stringify(M.song), saved, 'saved song must open to the exact same bytes');
    assertInvariants('after reload');
  });
  return T;
};
