// AUDITION (ui/os/app/shell.js): LOOP plays a phrase on the shown track over and over while a sound is edited, from
// HI-RES's keyboard strip and LO-RES's sound pages (with a row of keys); STOP, Escape, LOOP again and leaving the page
// stop it. THE STUDIOS: a tool tapped again comes off the track, and STOP or leaving the card quiets what plays there.
// (What the engine does with STOP, a tool that sounds with no note quieted, is tests/studios.test.mjs.)
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  /** the engine's notes and AllOffs, counted while f runs */
  const spy = () => { const o = { on: [], off: [], live: [], all: 0 }, n0 = M.noteOn, n1 = M.noteOff, a0 = M.allOff, l0 = M.liveNoteOn;
    M.noteOn = (t, n, v) => { o.on.push([t, n]); return n0(t, n, v); }; M.noteOff = (t, n) => { o.off.push([t, n]); return n1(t, n); }; M.allOff = () => { o.all++; return a0(); }; M.liveNoteOn = (t, n, v) => { o.live.push([t, n]); return l0(t, n, v); }; const k0 = M.keyIn; if (k0) M.keyIn = (t, n, v) => { if (v > 0) o.live.push([t, n]); return k0(t, n, v); }; // (the screen's keys go through KEY ZONES)
    o.done = () => { M.noteOn = n0; M.noteOff = n1; M.allOff = a0; M.liveNoteOn = l0; if (k0) M.keyIn = k0; }; return o; };
  const bar = () => 16 * 15000 / (M.song.bpm || 120);

  T['audition: preview meters ignore stale programs and bypass while the track stays audible'] = async () => {
    const start = V.clone(M.song), patch = H.statusPatch, meter = K.meter;
    const readings = [];
    try {
      A.consoleReset(); H.page('notes');
      for (const cmd of ['lesson tremolo', 'lesson next', 'lesson chip']) await A.consoleLine(cmd);
      H.frames(2);
      const t = U.track, prog = U.design.prog;
      const mix = { ...M.status.mix, userLevels: [[t, 0, prog + 1, 0.71, 0.72], [t, 0, prog, 0.41, 0.17]] };
      H.statusPatch = { ...patch, mix };
      K.meter = (x, y, w, h, raw, opts) => {
        readings.push(raw);
        return meter(x, y, w, h, raw, opts);
      };
      const draw = () => { readings.length = 0; H.frames(1); };
      draw();
      assert(readings.includes(0.41) && readings.filter(x => x === 0.17).length === 2);
      assert(!readings.includes(0.72));
      H.clickId('dz.live.on'); draw();
      assert(!readings.includes(0.41) && !readings.includes(0.17) && readings.includes(M.meters[t]));
      H.clickId('dz.live.on'); mix.userLevels.pop(); draw();
      assert(!readings.includes(0.71) && !readings.includes(0.72));
    } finally {
      K.meter = meter; H.statusPatch = patch; A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };

  T['audition: the chip preview plays the selected instrument, changes phrase and releases notes without editing'] = async () => {
    const start = V.clone(M.song), kind = A.aud.kind, s = spy();
    try {
      A.consoleReset(); H.page('notes');
      for (const cmd of ['lesson tremolo', 'lesson next', 'lesson chip']) await A.consoleLine(cmd);
      H.frames(2); lints('the running program');
      const before = JSON.stringify(M.song), edits = Doc.history.length;
      for (const k of [0, 1, 2]) {
        H.clickId('dz.preview.' + k); H.wait(50); H.frames(1);
        assert(A.aud.on && A.aud.kind === k && A.aud.held.every(([t]) => t === 2));
        assert(A.aud.held.length === (k === 2 ? 2 : 1));
      }
      assert.deepStrictEqual(A.aud.held.map(x => x[1]), [60, 67]);
      H.clickId('dz.preview.stop'); H.frames(1);
      const n = s.on.length;
      H.wait(bar() + 50);
      assert(!A.aud.on && !A.aud.held.length && s.on.length === n);
      assert.strictEqual(JSON.stringify(M.song), before);
      assert.strictEqual(Doc.history.length, edits);
      H.clickId('dz.preview.1'); H.wait(50);
      await A.consoleLine('lesson resume'); H.frames(2);
      assert(!A.aud.on && !A.aud.held.length && A.lesson().at === 1);
    } finally {
      A.auditionStop(); A.aud.kind = kind; s.done(); A.consoleReset();
      if (U.console.open) C.exec('console.open');
      C.exec('transport.stop'); A.setSong(start); H.frames(1);
    }
  };

  T['audition: LOOP on HI-RES\'s keyboard strip repeats a note, an arpeggio or the pattern on the track; LOOP again, Escape, STOP and leaving the page stop it'] = () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0), s = spy(), kind0 = A.aud.kind;
    try {
      V.selectTrack(t); H.page('sound'); A.aud.kind = 0;
      const lp = H.hit('kb.loop'), ph = H.hit('kb.phrase'); assert(lp && ph && lp.tip && ph.tip, 'LOOP and its phrase on the strip, with tips'); lints('the keyboard strip with LOOP');
      H.click(...H.center(lp)); H.frames(1); assert(A.aud.on && C.buttonOpts('aud.loop', {}).on, 'LOOP on, lit');
      H.wait(100); const n = 60 + U.oct * 12; assert(s.on.some(([tt, nn]) => tt === t && nn === n), 'the note on the track');
      const k = s.on.length; H.wait(bar()); assert(s.on.length > k && s.off.length > 0, 'and again a bar later, let go between');
      // the phrase: an arpeggio, sixteen notes a bar
      H.click(...H.center(H.hit('kb.phrase'))); H.frames(1); assert.strictEqual(A.aud.kind, 1, 'ARP');
      const a0 = s.on.length; H.wait(bar() - 1); assert(s.on.length - a0 >= 15, 'sixteenths: ' + (s.on.length - a0));
      // LOOP again: off, its notes let go, nothing more
      H.click(...H.center(H.hit('kb.loop'))); H.frames(1); assert(!A.aud.on, 'LOOP again: off');
      const q = s.on.length; H.wait(2 * bar()); assert.strictEqual(s.on.length, q, 'nothing after');
      // Escape
      C.exec('aud.loop', { on: true }); H.wait(50); assert(A.aud.on); H.key('Escape'); assert(!A.aud.on, 'Escape stops it');
      // STOP
      C.exec('aud.loop', { on: true }); H.wait(50); C.exec('transport.stop'); H.frames(1); assert(!A.aud.on, 'STOP stops it');
      // leaving the page
      C.exec('aud.loop', { on: true }); H.wait(50); H.page('notes'); H.frames(1); assert(!A.aud.on, 'leaving the page stops it');
      assert(!C.when('aud.stop', {}), 'nothing to stop now');
    } finally { s.done(); A.auditionStop(); A.aud.kind = kind0; H.page('sound'); }
  };

  T['audition: LO-RES, LOOP and a row of keys on the operator, the voice and the insert views; a key plays the track'] = () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0), s = spy(), start = V.clone(M.song), op0 = U.op;
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    const tap = h => { const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    try {
      V.selectTrack(t); U.op = 0; C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2); V.lo.scrollBy('lo.op', 3000); H.frames(2); // (AUDITION last on the page)
      const lp = K.hits.find(h => h.cmd === 'aud.loop'), keys = K.hits.filter(h => h.cmd === 'keys.play');
      assert(lp && K.hits.some(h => h.cmd === 'aud.kind') && keys.length >= 8, 'OPERATOR: LOOP, the phrase and eight keys');
      tap(lp); assert(A.aud.on, 'a tap: LOOP on'); tap(K.hits.find(h => h.cmd === 'aud.loop')); assert(!A.aud.on, 'again: off');
      const kh = keys[0], [x, y] = H.center(kh); H.down(x, y, touch); H.frames(1); assert(s.live.some(([tt, nn]) => tt === t && nn === kh.args.n), 'a key held plays the track'); H.up(x, y, touch); H.frames(1);
      C.exec('op.kind', { k: 0, type: 'VOICE' }); C.exec('lo.view', { page: 'sound', v: 'singer' }); H.frames(2); V.lo.scrollBy('lo.vc.singer', 3000); H.frames(2);
      assert(K.hits.some(h => h.cmd === 'aud.loop'), 'a VOICE view: LOOP'); lints('LO-RES SINGER with LOOP');
      C.exec('lo.tab', { tab: 'mix' }); C.exec('lo.view', { page: 'mix', v: 'inserts' }); H.frames(2); V.lo.scrollBy('lo.mx.in', 3000); H.frames(2);
      assert(K.hits.some(h => h.cmd === 'aud.loop'), 'the inserts: LOOP, the track heard through them'); lints('LO-RES INSERTS with LOOP');
    } finally { s.done(); A.auditionStop(); C.exec('view.lores', { on: 0 }); H.frames(2); U.op = op0; V.setSong(start); H.frames(2); }
  };

  T['audition: THE STUDIOS, a tool tapped again comes off the track; STOP and leaving the card or DESIGN quiet what plays there'] = () => {
    const start = V.clone(M.song), s = spy(); Doc.history.splice(0, Math.max(0, Doc.history.length - 100));
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    const tap = h => { const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    const find = f => { let h = null; U.lo.scr['lo.studios'] = { y: 0, v: 0 }; for (let k = 0; k < 120 && !h; ++k) { H.frames(1); h = H.K.hits.find(q => f(q) && q.h >= 12); if (!h) U.lo.scr['lo.studios'].y += 20; } return h; };
    try {
      const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); M.song.tracks[t].inserts = [];
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'studios' }); H.frames(2);
      const wob = r => r.cmd === 'studio.put' && r.args && r.args.card === 1 && r.args.tool === 1;
      const h = Doc.history.length; tap(find(wob));
      assert(A.inserts(M.song.tracks[t]).length === 1 && A.studioOn({ card: 1, tool: 1 }), 'the WOBBULATOR on the track'); assert(C.buttonOpts('studio.put', { card: 1, tool: 1 }).on, 'its button lit');
      assert(/^Take WOBBULATOR off/.test(C.tipOf('studio.put', { card: 1, tool: 1 })), 'its tip says a tap takes it off'); lints('the STUDIOS card, a tool on');
      tap(find(wob)); assert(A.inserts(M.song.tracks[t]).length === 0 && !A.studioOn({ card: 1, tool: 1 }), 'tapped again: off the track');
      assert(Doc.history.length === h + 2, 'one undo step each');
      tap(find(wob)); const a0 = s.all; C.exec('transport.stop'); H.frames(1); assert(s.all > a0, 'STOP, stopped: every design quieted (AllOff)');
      const a1 = s.all; C.exec('lo.card', { card: '' }); H.frames(2); assert(s.all > a1, 'leaving the card quiets it');
      C.exec('view.lores', { on: 0 }); H.frames(2);
      H.page('design'); H.frames(1); const a2 = s.all; H.page('notes'); H.frames(1); assert(s.all > a2, 'leaving DESIGN, where the STUDIOS menu is, quiets it');
    } finally { s.done(); C.exec('view.lores', { on: 0 }); H.frames(2); U.lo.card = ''; V.setSong(start); H.frames(1); H.page('sound'); }
  };
  return T;
};
