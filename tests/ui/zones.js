// KEY ZONES on the screen (docs/STELLATE88.md 59; ui/os/app/zones.js): ZONES by the keyboard opens the page; ADD ZONE
// twice is a split at middle C; the screen's keys go to the engine through keyIn (NOTES' own keys do not); LEARN takes
// the next key, the screen's or MIDI in's (the engine's status keyIn); a zone's LOW past its HIGH moves it; channel,
// transpose and pedal; each step undoable; the zones follow their tracks when one is removed; the card on LO-RES. What
// the engine does with them is tests/s88zones.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, S = window.S88Schema, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const sent = cmd => H.calls.filter(c => c[0] === cmd);

  T['zones: ZONES opens KEY ZONES; ADD ZONE twice splits at C4; the keys play through keyIn; LEARN; undo; LO-RES'] = async () => {
    const bass = M.song.tracks.findIndex(t => t.mode !== 3), lead = M.song.tracks.findIndex((t, i) => i > bass && t.mode !== 3);
    assert(bass >= 0 && lead > bass && !A.zones().length, 'two melodic tracks, no zones');
    H.clickId('kb.zones'); assert.strictEqual(U.page, 'zones', 'ZONES by the keyboard opens the page');
    assert(!H.texts.some(x => /^TRANSPOSE$/.test(x.s)) && H.hit('zn.add'), 'no zones: no heads over nothing, one ADD ZONE'); lints('KEY ZONES, none');
    // a split: BASS on every key, then LEAD from C4
    V.selectTrack(bass); const n0 = Doc.history.length; H.clickId('zn.add');
    assert.deepStrictEqual(A.zones(), [{ t: bass, lo: 0, hi: 127 }], 'the first zone: the whole keyboard');
    V.selectTrack(lead); H.clickId('zn.add');
    assert.deepStrictEqual(A.zones(), [{ t: bass, lo: 0, hi: 59 }, { t: lead, lo: 60, hi: 127 }], 'the second: a split at middle C');
    assert.strictEqual(Doc.history.length, n0 + 2, 'a step each'); assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
    H.frames(1); lints('KEY ZONES, a split');
    assert(H.hit('zn.bar0') && H.hit('zn.bar1') && H.hit('zn.lo1') && H.hit('zn.llo1') && H.hit('zn.mc0'), 'the strip, the rows, the tracks\' channels');
    // the keyboard: a key goes to the engine as keyIn, the track it names the selected one (no zone: there it plays)
    const k0 = sent('keyIn').length; V.selectTrack(0); H.frames(1);
    const key = H.hit('k48'); assert(key && /plays /.test(key.tip), 'a key in a zone says the track it plays: ' + (key && key.tip));
    H.clickId('k48'); const ks = sent('keyIn').slice(k0);
    assert(ks.length === 2 && ks[0][2] === 48 && ks[0][3] > 0 && ks[1][2] === 48 && ks[1][3] === 0, 'down and up through keyIn: ' + JSON.stringify(ks));
    assert.deepStrictEqual(A.zonesOf(48).map(z => z.t), [bass], 'C3 is BASS\'s'); assert.deepStrictEqual(A.zonesOf(72).map(z => z.t), [lead], 'C5 LEAD\'s');
    const l0 = sent('liveNoteOn').length; C.exec('keys.play', { n: 50, tap: true, own: true });
    assert(sent('liveNoteOn').length === l0 + 1 && sent('keyIn').length === k0 + 2, 'NOTES\' own keys play the track, not the zones');
    // LEARN: the screen's next key sets LOW
    H.page('zones'); H.clickId('zn.llo1'); assert.deepStrictEqual(U.zones.learn && [U.zones.learn.z, U.zones.learn.end], [1, 'lo'], 'LEARN armed'); H.frames(1); lints('LEARN armed');
    C.exec('keys.play', { n: 62, on: true }); C.exec('keys.play', { n: 62, on: false });
    assert(A.zones()[1].lo === 62 && !U.zones.learn, 'the key pressed is LEAD\'s LOW');
    // and MIDI in's, as the engine says (status keyIn: count << 12 | source << 7 | key)
    C.exec('zone.learn', { z: 0, end: 'hi' }); const was = M.status; M.status = Object.assign({}, was || {}, { keyIn: ((U.zones.learn.seen >> 12) + 1) << 12 | 1 << 7 | 55 });
    A.zonesPoll(); M.status = was;
    assert(A.zones()[0].hi === 55 && !U.zones.learn, 'a key from MIDI in is BASS\'s HIGH');
    // LOW past HIGH carries HIGH with it; channel, transpose, pedal
    C.exec('zone.lo', { z: 0, value: 70 }); assert.deepStrictEqual([A.zones()[0].lo, A.zones()[0].hi], [70, 70], 'LOW past HIGH: HIGH moves');
    C.exec('zone.ch', { z: 0, value: 2 }); C.exec('zone.tr', { z: 0, value: -12 }); H.clickId('zn.ped0');
    assert.deepStrictEqual([A.zones()[0].ch, A.zones()[0].tr, A.zones()[0].pedal], [2, -12, 0], 'channel 2, an octave down, no pedal');
    assert(!A.zonesOf(70).includes(A.zones()[0]) && A.zonesOf(70, 100, 2).includes(A.zones()[0]), 'on channel 2 only');
    C.exec('track.midiCh', { t: lead, value: 0 }); assert.strictEqual(M.song.tracks[lead].midiCh, 0, 'a track\'s channel: OFF');
    assert.deepStrictEqual(S.validate(M.song), [], 'a valid song'); H.frames(1); lints('KEY ZONES, edited');
    // undo, back to the split
    for (let i = 0; i < 5; ++i) C.exec('edit.undo');
    assert.deepStrictEqual(A.zones().map(z => [z.t, z.lo, z.hi]), [[bass, 0, 55], [lead, 62, 127]], 'undone to the learned split');
    // the zones follow their tracks: BASS removed, its zone goes, LEAD's moves up a place
    V.selectTrack(bass); C.exec('track.remove');
    assert.deepStrictEqual(A.zones().map(z => z.t), [lead - 1], 'BASS\'s zone gone, LEAD\'s on its new place');
    C.exec('edit.undo'); assert.deepStrictEqual(A.zones().map(z => z.t), [bass, lead], 'and back');
    // THRU: a zone's keys out on a port as played (60.5)
    H.page('zones'); H.frames(1); assert(H.hit('zn.thru0'), 'THRU on each zone\'s row');
    C.exec('zone.thru', { z: 0, value: 2 }); assert.strictEqual(A.zones()[0].thru, 2, 'THRU: port B');
    assert.deepStrictEqual(S.validate(M.song), [], 'a valid song, THRU set'); H.frames(1); lints('KEY ZONES, THRU');
    C.exec('edit.undo'); assert(!A.zones()[0].thru, 'undone');
    // LO-RES: the card of MORE
    C.exec('view.lores', { on: 1 }); H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'zones' }); H.frames(2);
    for (const c of ['zone.add', 'zone.track', 'zone.lo', 'zone.learn']) assert(K.hits.some(h => h.cmd === c), 'LO-RES ZONES: ' + c);
    lints('LO-RES ZONES');
    const seen = new Set(); for (let i = 0; i < 30; ++i) { K.hits.forEach(h => seen.add(h.cmd)); V.lo.scrollBy('lo.zn', 40); H.frames(1); }
    for (const c of ['zone.pedal', 'zone.thru', 'zone.remove', 'zone.ch', 'zone.tr', 'zone.vlo', 'zone.vhi', 'track.midiCh']) assert(seen.has(c), 'LO-RES ZONES, scrolled: ' + c);
    lints('LO-RES ZONES, scrolled');
    C.exec('view.lores', { on: 0 }); H.frames(1);
    C.exec('zone.clear'); assert(!A.zones().length && !('zones' in M.song), 'NO ZONES: the song has none, as before');
  };
  // MIDI OUT and CLOCK (docs/STELLATE88.md 60): the page's other tabs. The harness is the plugin: its ports are the
  // host's (no devices to choose), its clock source INTERNAL or HOST
  T['zones: MIDI OUT and CLOCK: the tabs; a track\'s port, channel and LOCAL; the clock out; the source and the lock; LO-RES'] = async () => {
    H.page('zones'); H.clickId('zn.tab.1'); H.frames(1);
    assert.strictEqual(U.midi.tab, 1, 'OUT'); lints('MIDI, OUT');
    assert(H.hit('zo.port0') && H.hit('zo.ch0') && H.hit('zo.loc0') && H.hit('zo.off0') && H.hit('zo.clk3'), 'each track\'s port, channel, LOCAL; each port\'s offset and clock');
    assert(!C.can('midi.port', { p: 0 }), 'the plugin: no devices, the host routes it');
    const n0 = Doc.history.length;
    C.exec('track.midiPort', { t: 0, value: 2 }); C.exec('track.midiOutCh', { t: 0, value: 10 }); H.clickId('zo.loc0');
    const t0 = M.song.tracks[0];
    assert.deepStrictEqual([t0.midiPort, t0.midiOutCh, t0.midiLocal], [2, 10, 0], 'port B, channel 10, LOCAL off');
    assert.strictEqual(Doc.history.length, n0 + 3, 'a step each'); assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
    H.frames(1); lints('MIDI, OUT, set');
    for (let i = 0; i < 3; ++i) C.exec('edit.undo');
    assert(!M.song.tracks[0].midiPort && M.song.tracks[0].midiLocal !== 0, 'undone');
    const m0 = sent('midiOut').length; H.clickId('zo.clk1');
    assert(U.midi.clock[1] === 1 && sent('midiOut').length === m0 + 1 && sent('midiOut').at(-1)[1].clock === 2, 'CLOCK on port B: the engine is told (bit 1)');
    C.exec('midi.offset', { p: 1, value: 12 }); assert.deepStrictEqual(sent('midiOut').at(-1)[1].offsets, [0, 12, 0, 0], 'port B 12 ms later');
    // CLOCK: the source, the lock
    H.clickId('zn.tab.2'); H.frames(1); lints('MIDI, CLOCK');
    assert(H.texts.some(x => x.s === 'INTERNAL'), 'INTERNAL: the machine\'s own time');
    const s0 = sent('settings').length; C.exec('midi.source', { value: 1 });
    assert(sent('settings').length === s0 + 1 && sent('settings').at(-1)[1].syncToHost === 1, 'HOST: the engine follows the host');
    H.frames(1); assert(H.texts.some(x => x.s === 'NO CLOCK'), 'no clock from the host yet');
    H.statusPatch = { hostClock: 1 }; H.frames(2);
    assert(H.texts.some(x => /^LOCKED · 104/.test(x.s)), 'the host\'s clock: LOCKED, at its tempo'); H.statusPatch = undefined;
    lints('MIDI, CLOCK, HOST');
    // LO-RES: the card's tabs
    C.exec('view.lores', { on: 1 }); H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'zones' }); H.frames(2);
    for (const v of [1, 2]) {
      C.exec('midi.tab', { v }); H.frames(2); lints('LO-RES MIDI, tab ' + v);
      const seen = new Set(); for (let i = 0; i < 30; ++i) { K.hits.forEach(h => seen.add(h.cmd)); V.lo.scrollBy(v === 1 ? 'lo.zo' : 'lo.zc', 40); H.frames(1); }
      for (const c of v === 1 ? ['midi.offset', 'midi.clock', 'track.midiPort', 'track.midiOutCh', 'track.midiLocal'] : ['midi.source', 'midi.clock']) assert(seen.has(c), 'LO-RES ' + A.MIDI_TABS[v] + ': ' + c);
    }
    C.exec('view.lores', { on: 0 }); H.frames(1);
    C.exec('midi.source', { value: 0 }); C.exec('midi.clock', { p: 1 }); C.exec('midi.offset', { p: 1, value: 0 }); C.exec('midi.tab', { v: 0 });
  };
  return T;
};
