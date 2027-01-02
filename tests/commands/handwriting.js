'use strict';
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: doc, S88App: A, S88: M } = window, { hand } = A;
  const tick = (x, y, t, press = 60) => [x, y, press, t, x + 60, y - 80, press, t + 90];
  const song = () => JSON.stringify(M.song);
  const clean = () => { H.reset?.(); while (hand.boards(M.song).length) C.exec('hand.wipe', { t: hand.boards(M.song)[0] }) !== false && drop(); };
  const drop = () => { const t = hand.boards(M.song)[0]; C.exec('insert.remove', { t, slot: hand.board(M.song, t).slot }); };
  return {
    'hand: the first stroke puts up a board on a track of its own, in one undo'() {
      clean();
      const was = song(), n = M.song.tracks.length;
      assert.equal(C.exec('hand.write', { strokes: [tick(200, 500, 40), tick(400, 500, 540)] }) === false, false);
      const [t] = hand.boards(M.song), b = hand.board(M.song, t);
      assert.equal(t, n);
      assert.equal(M.song.tracks.length, n + 1);
      assert.equal(b.strokes.length, 2);
      assert.equal(b.strokes[0][3], 0, 'time begins when the chalk first touches');
      assert.equal(b.x.on, 1);
      assert.equal(b.set.onward, 0, 'a song does not keep the hand that is at the board');
      const beats = b.set.beats;
      assert([1, 2, 4, 8, 16, 32].includes(beats));
      doc.undo();
      assert.equal(song(), was);
      doc.redo();
      assert.equal(hand.boards(M.song)[0], t);
    },
    'hand: more writing goes on after the last stroke, and a wiped board is off'() {
      clean();
      C.exec('hand.write', { strokes: [tick(200, 500, 0)] });
      C.exec('hand.write', { strokes: [tick(300, 500, 0)] });
      const [t] = hand.boards(M.song), b = hand.board(M.song, t);
      assert.equal(b.strokes.length, 2);
      assert(b.strokes[1][3] > b.strokes[0][7]);
      const tab = b.prog.tables[0];
      assert.deepEqual(tab, hand.table(b.strokes, b.set.beats));
      assert(tab.data.every(Number.isInteger));
      C.exec('hand.wipe', { t });
      assert.equal(hand.board(M.song, t).x.on, 0, 'nothing to do costs nothing');
      assert(!C.can('hand.notes', {}));
    },
    'hand: every preset has something to say, and keeps what somebody wrote'() {
      for (const preset of hand.PRESETS) {
        clean();
        assert.notEqual(C.exec('hand.use', { preset }), false);
        const t = hand.boards(M.song)[0], b = hand.board(M.song, t);
        assert(b.strokes.length > 0, preset);
        assert(hand.marks(b.prog.tables[0], b.set, b.set.beats).hits.length > 0, preset);
        C.exec('hand.wipe', { t });
        C.exec('hand.write', { t, strokes: [tick(100, 100, 0)] });
        const mine = hand.board(M.song, t).strokes;
        C.exec('hand.use', { t, preset: 'bird' });
        assert.deepEqual(hand.board(M.song, t).strokes, mine);
        assert.equal(hand.board(M.song, t).set.tool, 2);
      }
    },
    'hand: every setting comes back as it was set, at both ends'() {
      clean();
      C.exec('hand.use', { preset: 'chalk' });
      const t = hand.boards(M.song)[0];
      for (const key of hand.SETTINGS) {
        const { low, high } = hand.controls[hand.at(key)];
        for (const value of [low, high]) {
          assert.notEqual(C.exec('hand.set', { t, key, value }), false, key);
          assert(Math.abs(hand.board(M.song, t).set[key] - value) < 1e-3, key + ' ' + value);
        }
        assert(!C.can('hand.set', { t, key, value: high + 1 }));
      }
      for (let beats = 1; beats <= 32; beats++) assert.equal(hand.valueOf('beats', hand.knobOf('beats', beats)), beats);
      assert(!C.can('hand.set', { t, key: 'live', value: 1 }), 'the hand at the board is not a setting');
    },
    'hand: held steeply and locked to sixteenths, one line is a row of sixteenths'() {
      clean();
      C.exec('hand.use', { preset: 'dotted' });
      const t = hand.boards(M.song)[0], b = hand.board(M.song, t), { hits } = hand.marks(b.prog.tables[0], b.set, 4);
      assert(hits.length >= 14 && hits.length <= 16, String(hits.length));
      for (const h of hits.slice(1)) assert(Math.abs(h.at * 16 - Math.round(h.at * 16)) < .01, String(h.at));
      C.exec('hand.set', { t, key: 'angle', value: 20 });
      const flat = hand.board(M.song, t);
      assert.equal(hand.marks(flat.prog.tables[0], flat.set, 4).hits.length, 1, 'flat, it is one line');
    },
    'hand: the ruler brings strokes to the sixteenths'() {
      clean();
      C.exec('hand.write', { beats: 4, strokes: [tick(100, 500, 0), tick(200, 500, 470), tick(300, 500, 1060), tick(400, 500, 1790)] });
      const t = hand.boards(M.song)[0], off = set => {
        const b = hand.board(M.song, t);
        return hand.marks(b.prog.tables[0], { ...b.set, ...set }, 4).hits.map(h => Math.abs(h.at * 16 - Math.round(h.at * 16)));
      };
      assert(Math.max(...off({ ruler: 0 })) > .15);
      assert(Math.max(...off({ ruler: 100 })) < .03, off({ ruler: 100 }).join());
    },
    'hand: hits become notes on a drum track, each as early or late as it was, in one undo'() {
      clean();
      C.exec('hand.use', { preset: 'tops' });
      const to = M.song.tracks.findIndex(tr => tr.mode === 3), p = M.song.tracks[to].cur ?? 0;
      const pat = () => M.song.tracks[to].patterns[p], was = song(), pad = 2;
      const others = pat().notes.filter(q => q.n !== pad).length, len = pat().len;
      assert.notEqual(C.exec('hand.notes', { to, p, pad }), false);
      const mine = pat().notes.filter(q => q.n === pad);
      const b = hand.board(M.song, hand.boards(M.song)[0]);
      assert.equal(mine.length, hand.marks(b.prog.tables[0], b.set, 4).hits.length * Math.ceil(pat().len / 16));
      assert.equal(pat().notes.length - mine.length, others * pat().len / len);
      assert(mine.every(q => Number.isInteger(q.s) && q.v > 0 && q.v < 128 && Math.abs(q.o) <= 50));
      doc.undo();
      assert.equal(song(), was);
    },
    'hand: the stroke becomes a lane that goes round as the board does'() {
      clean();
      C.exec('hand.write', { beats: 8, strokes: [[100, 900, 60, 0, 900, 100, 60, 3000]] });
      const to = M.song.tracks.findIndex(tr => tr.mode === 1 && !tr.name.startsWith('BOARD')), p = M.song.tracks[to].cur ?? 0;
      assert.notEqual(C.exec('hand.lane', { to, p }), false);
      const lane = M.song.tracks[to].patterns[p].lanes.find(l => l.dst === 'CUTOFF');
      assert.equal(lane.steps, 32 / (M._internal.DIV_STEPS[M.song.tracks[to].div ?? 1]));
      const drawn = lane.vals.filter(v => v >= 0);
      assert.equal(Math.min(...drawn), 0);
      assert.equal(Math.max(...drawn), 127);
      assert(drawn.every((v, i) => !i || v >= drawn[i - 1]), 'the line went up');
      assert(!C.can('hand.lane', { to, p, dst: 'NOWHERE' }));
    },
    'hand: a copied track has a board of its own as soon as it is written on'() {
      clean();
      C.exec('hand.use', { preset: 'chalk' });
      const t = hand.boards(M.song)[0], strokes = hand.board(M.song, t).strokes;
      A.dupTrack(t);
      assert.equal(hand.boards(M.song).length, 2);
      C.exec('hand.write', { t: t + 1, strokes: [tick(10, 90, 0)] });
      assert.deepEqual(hand.board(M.song, t).strokes, strokes);
      assert.equal(hand.board(M.song, t + 1).strokes.length, strokes.length + 1);
    },
    'hand: what is not a stroke is refused with a reason'() {
      for (const strokes of [[], [[1, 2, 3]], [[0, 0, 50, 0]], [[0, 0, 50, 10, 0, 0, 50, 5]], [[-1, 0, 50, 0, 0, 0, 50, 5]], [[0, 0, 101, 0, 0, 0, 50, 5]]]) {
        assert(!C.can('hand.write', { strokes }), JSON.stringify(strokes));
        assert(C.whyNot('hand.write', { strokes }).length > 10);
      }
    },
    'hand: paper preset, duplicate, rub and place manage pieces of paper on the canvas'() {
      clean();
      assert.notEqual(C.exec('hand.use', { preset: 'paper', name: 'PAPER' }), false);
      const [t] = hand.boards(M.song), b = hand.board(M.song, t);
      assert.equal(b.set.tool, 1, 'pencil');
      assert.equal(b.set.board, 1, 'paper');
      const count0 = b.strokes.length;
      assert(count0 >= 2, 'paper preset has writing');
      // Place paper on canvas
      assert.notEqual(C.exec('hand.place', { t, at: 8, y: 0.24 }), false);
      const placed = hand.board(M.song, t);
      assert.equal(placed.prog.hand?.at, 8);
      assert.equal(placed.prog.hand?.y, 0.24);
      // Duplicate paper
      const was = song();
      assert.notEqual(C.exec('hand.duplicate', { t }), false);
      const all = hand.boards(M.song);
      assert.equal(all.length, 2, 'two pieces of paper');
      const t2 = all.find(x => x !== t);
      assert.equal(hand.board(M.song, t2).strokes.length, count0);
      assert.notEqual(hand.board(M.song, t2).prog.hand?.at, placed.prog.hand?.at, 'duplicate offset horizontally');
      doc.undo();
      assert.equal(song(), was, 'duplicate is one undo');
      // Rub stroke(s) off paper
      const wasRub = song();
      assert.notEqual(C.exec('hand.rub', { t, path: [[b.strokes[0][0], b.strokes[0][1]]], radius: 60 }), false);
      assert(hand.board(M.song, t).strokes.length < count0, 'stroke rubbed off paper');
      doc.undo();
      assert.equal(song(), wasRub, 'rub is one undo');
    },
    'hand: a board is heard before it is in the song, with its knobs, and then no more'() {
      clean();
      const was = song(), said = () => window.S88Host.said.at(-1);
      assert.notEqual(C.exec('hand.hear', { preset: 'chalk', fresh: true, knobs: { level: -12 } }), false);
      const heard = M.previewPattern(M.song), [t] = hand.boards(heard);
      assert.equal(hand.boards(heard).length, 1); assert(hand.board(heard, t).strokes.length > 0); assert(Math.abs(hand.board(heard, t).set.level + 12) < .01);
      assert.equal(song(), was, 'the song has none'); assert.equal(hand.boards(M.song).length, 0);
      assert.equal(C.exec('hand.hear', { knobs: { wobble: 1 } }), false); assert.equal(said(), C.whyNot('hand.hear', { knobs: { wobble: 1 } }));
      assert.equal(C.exec('hand.hear', { preset: 'nothing' }), false);
      C.exec('hand.hear', { on: false }); assert.equal(M.previewPattern(M.song), M.song);
    },
  };
};
