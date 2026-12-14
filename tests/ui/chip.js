// CHIP on the screen (docs/STELLATE88.md 63; ui/os/app/chip.js): SOUND's CHIP opens the page; ADD A CHIP; the bars
// drawn by dragging, one undo a drag; the length, LOOP and REL; a chip voice sets its operator; a START; the playing
// tick lit from the engine; LO-RES's card and its two views. What the engine does with it is tests/s88chip.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M, K, U, V } = H, C = window.S88C, O = window.S88Ops;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);

  T['chip: a kind of operator: CHIP among the kinds makes the chip and the voice in one step, the card says CHIP and picks the channel; OFF is an oscillator again'] = async () => {
    const saved = JSON.stringify(M.song), t = trackOfMode(1);
    try {
      V.selectTrack(t); delete V.patch().chip; V.patch().ops[1].type = 'FM'; H.page('sound');
      assert(H.hit('snd.chip') && H.hit('snd.driver') && H.hit('v.src2'), 'the tick tables sit beside the LFOs, each one home');
      H.clickId('op1.kind'); H.frames(1); assert(H.hit('op1.chipkind'), 'CHIP is a kind'); const u0 = V.undoDepth ? V.undoDepth() : 0;
      H.clickId('op1.chipkind'); H.frames(1);
      const pt = V.patch(); assert(pt.chip && pt.chip.voice[1] === 1 && pt.ops[1].type === 'OSC', 'the chip made, the voice PULSE, the operator an OSC: ' + JSON.stringify([pt.chip && pt.chip.voice, pt.ops[1].type]));
      if (V.undoDepth) assert.strictEqual(V.undoDepth(), u0 + 1, 'one undo step');
      assert(H.texts.some(x => x.s === 'B CHIP'), 'the card says CHIP'); assert(H.hit('op1.chipv') && H.hit('op1.macros'), 'its channel, and its macros');
      lints('SOUND with a chip operator');
      C.exec('chip.voice', { k: 1, value: 0 }); H.frames(1); assert(H.texts.some(x => x.s === 'B OSC') && !H.hit('op1.chipv'), 'OFF: an oscillator again');
    } finally { V.setSong(JSON.parse(saved)); H.frames(1); }
  };

  T['chip: SOUND opens CHIP; add, draw the bars, length, loop and release, a voice, a start, undo; the tick lit'] = async () => {
    const saved = JSON.stringify(M.song), t = trackOfMode(1), path = ['tracks', t, 'patch', 'chip'];
    try {
      V.selectTrack(t); if (O.get(M.song, path)) C.exec('chip.remove');
      H.page('sound'); H.clickId('snd.chip'); assert.strictEqual(U.page, 'chip', 'SOUND opens the CHIP page');
      assert(H.hit('chip.add'), 'no chip yet: ADD A CHIP'); lints('CHIP, none yet');
      H.clickId('chip.add'); H.frames(1); assert(O.get(M.song, path), 'the patch has a chip');
      // VOL: eight ticks by +, then a drag across the bars from high to low, one undo
      H.clickId('chip.m2'); assert.strictEqual(U.chip.mac, 2, 'VOL picked');
      for (let i = 0; i < 8; ++i) H.clickId('chip.more');
      assert.deepStrictEqual(O.get(M.song, path.concat('vol', 'v')), [15, 15, 15, 15, 15, 15, 15, 15], 'eight ticks, full');
      const f = H.hit('chip.bars.r'), y0 = f.y + 2, y1 = f.y + f.h - 2;
      H.drag(f.x + 3, y0, f.x + f.w / 2 - 3, y1, 12); // (eight ticks fill half the well: it shows 16 at least) H.frames(1);
      const v = O.get(M.song, path.concat('vol', 'v'));
      assert(v[0] >= 14 && v[7] <= 2 && v.every((q, i) => !i || q <= v[i - 1]), 'dragged down across: ' + v);
      V.undo(); assert.deepStrictEqual(O.get(M.song, path.concat('vol', 'v')), [15, 15, 15, 15, 15, 15, 15, 15], 'one undo takes the drag back'); V.redo();
      // LOOP and REL: values with ranges inside the table
      C.exec('chip.point', { mac: 2, key: 'rel', value: 3 }); C.exec('chip.point', { mac: 2, key: 'loop', value: 99 });
      assert.strictEqual(O.get(M.song, path.concat('vol', 'rel')), 3); assert.strictEqual(O.get(M.song, path.concat('vol', 'loop')), 7, 'the loop kept inside');
      // what the model plays: held at REL, then on to the end once let go
      const run = M.chip.run({ v: [1, 2, 3, 4, 5], loop: -1, rel: 2, mode: 0 }, 6, 4);
      assert.deepStrictEqual(run, [1, 2, 3, 3, 4, 5], 'held at the release point, then let go: ' + run);
      // a chip voice sets its operator to an OSC
      C.exec('chip.voice', { k: 0, value: 2 }); H.frames(1);
      assert.strictEqual(O.get(M.song, path.concat('voice', 0)), 2); assert.strictEqual(M.song.tracks[t].patch.ops[0].type, 'OSC', 'TRI on operator A');
      // a START replaces the chip
      C.exec('chip.start', { name: 'MAJOR ARP' }); H.frames(1);
      assert.deepStrictEqual(O.get(M.song, path.concat('arp', 'v')), [0, 4, 7], 'MAJOR ARP');
      // the playing tick, from the engine's status
      M.chipTick[t] = [1, 0]; H.frames(1); lints('CHIP, a tick playing'); M.chipTick[t] = null;
      // (63.1, 63.3) BLEP on the chip, the CONSOLE bus on the track
      C.exec('chip.value', { key: 'blep', value: 1 }); assert.strictEqual(O.get(M.song, path.concat('blep')), 1, 'BLEP on');
      assert(!H.hit('chip.bus') && H.hit('more.chip.clock'), 'the clock, BLEP and the bus under MORE'); U.more['chip.clock'] = 1; H.frames(1);
      assert(H.hit('chip.bus') && !M.song.tracks[t].console, 'BUS, off'); H.clickId('chip.bus'); H.frames(1);
      assert.strictEqual(M.song.tracks[t].console, 1, 'the track on the CONSOLE bus'); lints('CHIP, BLEP and BUS');
      while (O.get(M.song, path)) V.undo();
      assert(!O.get(M.song, path), 'undo all the way: no chip');
    } finally { delete U.more['chip.clock']; K.menu = null; H.page('notes'); V.setSong(JSON.parse(saved)); H.frames(1); }
  };

  T['chip: LO-RES, the card of MORE, MACROS and VOICES'] = async () => {
    const saved = JSON.stringify(M.song), t = trackOfMode(1), path = ['tracks', t, 'patch', 'chip'];
    try {
      V.selectTrack(t); if (O.get(M.song, path)) C.exec('chip.remove');
      U.lo.on = 1; H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'chip' }); H.frames(2);
      assert.strictEqual(U.lo.card, 'chip', 'LO-RES shows the chip');
      const add = K.hits.find(h => h.cmd === 'chip.add' && h.w > 0);
      assert(add, 'ADD A CHIP by a tap'); H.click(...H.center(add)); H.frames(1); assert(O.get(M.song, path), 'added');
      C.exec('chip.tick', { mac: 0, d: 1 }); H.frames(1);
      assert(K.hits.find(h => h.cmd === 'chip.bar'), 'MACROS: the bars');
      C.exec('lo.view', { page: 'chip', v: 'voices' }); H.frames(2);
      assert(K.hits.find(h => h.cmd === 'chip.voice'), 'VOICES: the four voices');
      assert(C.when('chip.bus', {}) && C.when('chip.value', { key: 'blep', value: 1 }), 'VOICES: BLEP and BUS (further down the form)');
      assert(!K.lint.size, 'LO-RES lints: ' + [...K.lint.values()].map(l => l.id + ' ' + l.text).slice(0, 3).join(', '));
      C.exec('lo.view', { page: 'chip', v: 'macros' });
    } finally { U.lo.on = 0; K.menu = null; U.lo.sheet = null; H.page('notes'); V.setSong(JSON.parse(saved)); H.frames(1); }
  };
  return T;
};
