// STELLATE 88: LO-RES MORE (spec 13.6, 13.7). The other pages, as cards: a tap opens one, each a LO-RES page of its
// own (lo-sound.js, lo-files.js ...). Here: the list itself (and HI-RES, ABOUT), and two cards of LO-RES's own: KEYS
// (sixteen pads in the key and scale, the keyboard a finger plays, its octave and the mod wheel) and SETUP (the song's
// name, tempo, swing, key and scale; NEW SONG, REDO).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;

// the list: three columns of big buttons, then a row of its own for HI-RES, ABOUT and the start-up screen's setting
// (each as wide as its words ask: the setting's are the longest, and its width is that of its longest state, so the
// row does not move when it is pressed); under it the look (PIXEL or SMOOTH), in the first column
LO.add({ key: 'more', name: 'MORE', icon: 'more16', tab: 'more', hi: null, covers: ['view.lores', 'app.about', 'setup.boot', 'setup.look', 'setup.workspace'], draw(r) {
  const cards = LO.cards().filter(p => p.key !== 'more'), rows = Math.ceil(cards.length / 3), mH = (rows + 2) * 28 + 4, x = r.x + 2, w = LO.innerW(r, mH) - 4, cs = K.cols(x, w, ['1fr', '1fr', '1fr'], 2);
  LO.scroller('lo.more', { x: r.x, y: r.y, w: r.w, h: r.h }, mH, y0 => {
    cards.forEach((k, i) => { const c = cs[i % 3], y = y0 + 2 + Math.floor(i / 3) * 28, why = k.hi ? V.pageWhy(k.hi) : '';
      LO.btn('lo.more.' + k.key, c[0], y, c[1], 26, { cmd: 'lo.card', args: { card: k.key }, label: k.name, icon: k.icon, inkOff: why ? 'g6' : 'ink' }); });
    const tw = (/** @type {string} */ s) => Math.ceil(G.tw(s, 'small')), y1 = y0 + 2 + rows * 28, es = LO.fitCols(x, w, [tw('HI-RES') + 23, tw('ABOUT') + 23, tw('START-UP: SHORT') + 23], 2);
    LO.btn('lo.hires', es[0][0], y1, es[0][1], 26, { cmd: 'view.lores', args: { on: 0 }, label: 'HI-RES', icon: 'pPerform', tip: 'Switch to HI-RES' });
    LO.btn('lo.about', es[1][0], y1, es[1][1], 26, { cmd: 'app.about', label: 'ABOUT' });
    LO.btn('lo.boot', es[2][0], y1, es[2][1], 26, { cmd: 'setup.boot' });
    LO.btn('lo.look', cs[0][0], y1 + 28, cs[0][1], 26, { cmd: 'setup.look' });
    LO.btn('lo.ws', cs[1][0], y1 + 28, cs[1][1], 26, { cmd: 'setup.workspace' });
  });
} });

// KEYS: sixteen pads in the scale, two rows of eight; a press plays (lower on the pad for louder); the octave; a
// drum track: its eight pads, two rows of four (the first four below, as the scale's low notes are: each wide enough
// for its sound's name). The mod wheel down the right
LO.add({ key: 'keys', name: 'KEYS', icon: 'piano', tab: 'more', hi: null, tip: 'Play the track on pads in the scale',
  covers: ['keys.play', 'keys.octDown', 'keys.octUp', 'keys.modwheel', 'lo.track'], draw(r, p) {
  const b = LO.header(r, p), t = U.track, drum = V.drum(), col = G.TRACK[t % 8], x = b.x + 2, w = b.w - 4;
  const f = K.flow(x, b.y, 2);
  LO.btn('lo.k.prev', f.take(28), b.y, 28, 26, { cmd: 'lo.track', args: { d: -1 }, label: '' });
  LO.btn('lo.k.next', f.take(28), b.y, 28, 26, { cmd: 'lo.track', args: { d: 1 }, label: '' });
  K.elide('lo.k.tn', f.x + 2, b.y + 13, 120, V.tr().name, 'ink', 'small');
  if (!drum) {
    LO.btn('lo.k.dn', x + w - 30 - 32 - 58, b.y, 30, 26, { cmd: 'keys.octDown', label: '' });
    K.label('lo.k.o', x + w - 32 - 58, b.y + 13, 56, 'OCT ' + K.signed(U.oct), 'ink', 'small', 'center');
    LO.btn('lo.k.up', x + w - 30, b.y, 30, 26, { cmd: 'keys.octUp', label: '' });
  }
  const sg = /** @type {HiSong} */ (M.song), sc = M.SCALES[sg.scale] || M.SCALES.MINOR, base = 48 + sg.key + U.oct * 12, gy = b.y + 28, gh = b.y + b.h - gy, ph = Math.floor((gh - 2) / 2);
  const mw = 28, per = drum ? 4 : 8, cs = K.cols(x, w - mw - 2, Array(per).fill('1fr'), 2), held = U.keys.held;
  for (let k = 0; k < 2 * per; ++k) {
    const n = drum ? 36 + k : base + Math.floor(k / sc.length) * 12 + sc[k % sc.length], c = cs[k % per], y = gy + (1 - Math.floor(k / per)) * (ph + 2), hh = ph, id = 'lo.k.' + k, on = M.status?.heldNotes?.[U.track]?.includes(n) ?? (held[id] != null);
    K.bevel3(c[0], y, c[1], hh, on, on ? col : 'g12');
    if (on) G.fill(c[0] + 4, y + hh - 6, c[1] - 8, 2, 'ink');
    if (drum) LO.padCaption(id+'.n',c[0],y,c[1],hh-3,V.tr(),k,on?'ink':'g4');
    else K.elide(id + '.n', c[0] + 3, y + 8, c[1] - 6, M.noteName(n), on ? 'ink' : 'g4', 'small');
    K.region(c[0], y, c[1], hh, { id, cursor: 'finger', cmd: 'keys.play', tip: (drum ? V.padName(V.tr(),k) : M.noteName(n)) + '. Lower on the pad is louder',
      down: (mx, my) => { held[id] = n; C.exec('keys.play', { n, on: true, vel: clamp(Math.round(50 + (my - y) / hh * 77), 1, 127), own: drum }); }, // (a drum track's pads are its own: no KEY ZONES)
      up: () => { if (held[id] != null) { C.exec('keys.play', { n, on: false, own: drum }); delete held[id]; } } });
  }
  // the mod wheel: drag up and down
  const mx = x + w - mw, mh = (M.modWheel || 0) * (gh - 4);
  G.well(mx, gy, mw, gh, 'well'); G.fill(mx + 2, gy + gh - 2 - mh, mw - 4, mh, 't3');
  K.label('lo.k.mw', mx, gy + 6, mw, 'MOD', 'white', 'small', 'center');
  const wheel = (/** @type {number} */ my) => C.exec('keys.modwheel', { value: clamp((gy + gh - my) / gh, 0, 1) });
  K.region(mx, gy, mw, gh, { id: 'lo.k.mod', cursor: 'ns', cmd: 'keys.modwheel', tip: C.tipOf('keys.modwheel'), down: (a, my) => wheel(my), move: (a, my) => wheel(my), dbl: () => C.exec('keys.modwheel', { value: 0 }) });
} });

// SETUP: the song's name, and its values large; a new song; redo
LO.add({ key: 'setup', name: 'SETUP', icon: 'pSong', tab: 'more', hi: null, tip: "Name, tempo, swing, key and scale",
  covers: ['song.name', 'song.swing', 'song.key', 'song.scale', 'song.tuning', 'tuning.import', 'song.init', 'edit.redo', 'transport.metro', 'transport.fill', 'machine.expanded'], draw(r, p) {
  const b = LO.header(r, p);
  LO.form('lo.s', b, [
    { field: 'song.name', h: 26 },
    { h: 40, row: [{ num: 'song.bpm', label: 'BPM' }, { num: 'song.swing', label: 'SWING' }] },
    { row: [{ pick: 'song.key', label: 'KEY' }, { pick: 'song.scale', label: 'SCALE' }] },
    { row: [{ pick: 'song.tuning', label: 'TUNING' }, { btn: { cmd: 'tuning.import', args: { where: 'song' }, label: 'SCALA FILE', icon: 'import' } }] },
    { row: [{ btn: { cmd: 'transport.metro', label: 'METRONOME', icon: 'metro', col: 'select' } }, { btn: { cmd: 'transport.fill', label: 'FILL', icon: 'fill', col: 'amber', ink: 'ink', hold: on => C.exec('transport.fill', { on }) } }] },
    { row: [{ btn: { cmd: 'song.init', label: 'NEW SONG', icon: 'newdoc' } }, { btn: { cmd: 'edit.undo', label: 'UNDO', icon: 'undo' } }, { btn: { cmd: 'edit.redo', label: 'REDO', icon: 'redo' } }] },
    { row: [{ btn: { cmd: 'machine.expanded', label: 'EXPANDED', col: 'select' } }] },
  ]);
} });
})();
