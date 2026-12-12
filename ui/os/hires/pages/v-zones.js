// STELLATE 88 page: MIDI, three tabs. ZONES: KEY ZONES (docs/STELLATE88.md 59), one keyboard, several sounds: each
// zone sends a range of keys (on a MIDI channel, between two velocities) to a track. A strip of the 128 keys with the
// zones over it, each in its track's colour; a row a zone (its track, LOW and HIGH typed or LEARNed by pressing the key,
// channel, transpose, velocities, pedal); each track's own MIDI channel. OUT (section 60): the four ports (a browser's
// device for each, an offset, the clock) and each track's notes out (port, channel, LOCAL). CLOCK: whose tempo leads
// (the machine, MIDI clock in, the host), the input, the lock, the clock out. WEB MIDI in a browser. No page tab: ZONES
// by the keyboard opens it. The commands are the core's (os/app/zones.js).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, A = window.S88App;
const U = V.U;
V.add({ key: 'zones', name: 'MIDI', icon: 'piano', parent: 'mix', tip: 'Key zones, MIDI out and the clock', draw });
const WHITE = [0, 2, 4, 5, 7, 9, 11];

// the 128 keys, the zones over them (a lane each, its track's colour; a layer a lane of its own), the keys held lit
/** @param {number} x @param {number} y @param {number} w @param {number} lane */
function strip(x, y, w, lane) {
  const zs = A.zones(), tr = M.song.tracks, nW = 75, kw = w / nW, kh = 30;
  /** @type {number[]} */ const wx = []; // each key's left edge
  let wi = 0; for (let n = 0; n < 128; ++n) { wx[n] = WHITE.includes(n % 12) ? x + (wi++) * kw : x + wi * kw - kw * 0.32; }
  const kx = (/** @type {number} */ n) => wx[n], kr = (/** @type {number} */ n) => (WHITE.includes(n % 12) ? wx[n] + kw : wx[n] + kw * 0.64);
  G.well(x - 2, y - 2, w + 4, zs.length * lane + kh + 6, 'well');
  zs.forEach((z, i) => {
    const t = tr[z.t], ly = y + i * lane, x0 = kx(Math.min(z.lo, z.hi)), x1 = kr(Math.max(z.lo, z.hi)), col = G.TRACK[z.t % 8];
    G.fill(x0, ly + 1, Math.max(2, x1 - x0), lane - 2, t ? col : 'g6');
    K.elide('zn.s' + i, x0 + 3, ly + lane / 2, Math.max(0, x1 - x0 - 6), (t ? t.name : '?') + (z.ch ? ' · CH ' + z.ch : ''), 'white', 'small');
    K.region(x0, ly, Math.max(2, x1 - x0), lane, { id: 'zn.bar' + i, tip: (t ? t.name : 'No track') + ': ' + A.zoneKeys(z) + (z.ch ? ', channel ' + z.ch : '') });
  });
  const ky = y + zs.length * lane + 2, held = new Set(Object.values(U.keys.held).concat(Object.values(U.keys.typed)));
  for (let n = 0; n < 128; ++n) if (WHITE.includes(n % 12)) {
    const on = held.has(n), z = on ? A.zonesOf(n)[0] : null;
    G.fill(kx(n), ky, kw - 1, kh, on ? (z ? G.TRACK[z.t % 8] : 'select') : 'paper');
    if (n % 12 === 0) K.label('zn.c' + n, kx(n), ky + kh + 6, kw * 7 - 2, 'C' + (n / 12 - 1), 'g5', 'small'); // (under the keys: an octave wide)
  }
  for (let n = 0; n < 128; ++n) if (!WHITE.includes(n % 12)) { const on = held.has(n); G.fill(kx(n), ky, kw * 0.64, kh * 0.6, on ? 'select' : 'ink'); }
  K.region(x, ky, w, kh, { id: 'zn.keys', tip: zs.length ? 'The keys and the zones that play them' : 'No zones: the keys play the selected track' });
  return ky + kh + 14;
}

/** @param {{ x: number, y: number, w: number, h: number }} r */
function draw(r) {
  A.zonesPoll();
  const b = V.header(r, 'MIDI', 'piano', 'g2'), tab = U.midi.tab | 0;
  K.tabs('zn.tab', r.x + 90, r.y + 4, 3 * 72 - 2, 18, [0, 1, 2].map(v => ({ id: 'zn.tab.' + v, cmd: 'midi.tab', args: { v } })), { font: 'small' });
  K.button('zn.midi', r.x + r.w - 284, r.y + 4, 88, 18, { cmd: 'midi.web', font: 'small', col: 'select', icon: null });
  if (tab === 1) out(b);
  else if (tab === 2) clock(b);
  else zones(r, b);
}

/** @param {{ x: number, y: number, w: number, h: number }} r @param {{ x: number, y: number, w: number, h: number }} b */
function zones(r, b) {
  const zs = A.zones();
  K.button('zn.add', r.x + r.w - 96, r.y + 4, 90, 18, { cmd: 'zone.add', primary: true, label: 'ADD ZONE', font: 'small' });
  K.button('zn.clear', r.x + r.w - 190, r.y + 4, 88, 18, { cmd: 'zone.clear', font: 'small' });
  const x0 = b.x + 8, w0 = b.w - 16;
  let y = strip(x0, b.y + 4, w0, 14) + 6;
  // ---- the zones, a row each
  const cs = K.cols(x0, w0, [14, '3fr', '2fr', 30, '2fr', 30, '1.4fr', '1.4fr', '1.2fr', '1.2fr', '1.5fr', '1.2fr', 22], 4), RH = 18;
  ['', 'TRACK', 'LOW', '', 'HIGH', '', 'CHANNEL', 'TRANSPOSE', 'VEL LOW', 'VEL HIGH', '', 'THRU', ''].forEach((h, k) => { if (h) K.label('zn.h' + k, cs[k][0], y + 5, cs[k][1], h, 'g5', 'small'); });
  y += 12;
  if (!zs.length) { K.label('zn.none', x0, y + 10, w0, 'NO ZONES: THE KEYS PLAY THE SELECTED TRACK', 'g5', 'small'); y += 24; }
  zs.forEach((z, i) => {
    const a = { z: i }, ry = y + i * (RH + 4), col = G.TRACK[z.t % 8];
    G.fill(cs[0][0], ry + 2, 10, RH - 4, col);
    K.pick('zn.t' + i, cs[1][0], ry, cs[1][1], RH, Object.assign(C.bind('zone.track', a), { label: undefined, menuW: 150 }));
    K.field('zn.lo' + i, cs[2][0], ry, cs[2][1], RH, Object.assign(C.bind('zone.lo', a), { label: undefined }));
    K.button('zn.llo' + i, cs[3][0], ry, cs[3][1], RH, { cmd: 'zone.learn', args: { z: i, end: 'lo' }, label: '', col: 'amber' });
    K.field('zn.hi' + i, cs[4][0], ry, cs[4][1], RH, Object.assign(C.bind('zone.hi', a), { label: undefined }));
    K.button('zn.lhi' + i, cs[5][0], ry, cs[5][1], RH, { cmd: 'zone.learn', args: { z: i, end: 'hi' }, label: '', col: 'amber' });
    K.pick('zn.ch' + i, cs[6][0], ry, cs[6][1], RH, Object.assign(C.bind('zone.ch', a), { label: undefined }));
    K.field('zn.tr' + i, cs[7][0], ry, cs[7][1], RH, Object.assign(C.bind('zone.tr', a), { label: undefined }));
    K.field('zn.vlo' + i, cs[8][0], ry, cs[8][1], RH, Object.assign(C.bind('zone.vlo', a), { label: undefined }));
    K.field('zn.vhi' + i, cs[9][0], ry, cs[9][1], RH, Object.assign(C.bind('zone.vhi', a), { label: undefined }));
    K.button('zn.ped' + i, cs[10][0], ry, cs[10][1], RH, { cmd: 'zone.pedal', args: a, label: 'PEDAL', font: 'small', col: 'select' });
    K.pick('zn.thru' + i, cs[11][0], ry, cs[11][1], RH, Object.assign(C.bind('zone.thru', a), { label: undefined }));
    K.button('zn.rm' + i, cs[12][0], ry, cs[12][1], RH, { cmd: 'zone.remove', args: a, label: '' });
  });
  y += zs.length * (RH + 4) + 8;
  // ---- each track's MIDI channel: what it hears where no zone takes a key
  K.section(x0, y, w0, 'TRACKS ON MIDI CHANNELS');
  y += 14;
  const tr = M.song.tracks, tc = K.cols(x0, w0, tr.map(() => '1fr'), 6);
  tr.forEach((t, i) => {
    G.fill(tc[i][0], y, tc[i][1], 3, G.TRACK[i % 8]);
    K.elide('zn.tn' + i, tc[i][0], y + 11, tc[i][1], t.name, 'ink', 'small');
    K.pick('zn.mc' + i, tc[i][0], y + 18, tc[i][1], RH, Object.assign(C.bind('track.midiCh', { t: i }), { label: undefined }));
  });
}

// ---- OUT (section 60): the four ports, then each track's notes out
/** @param {{ x: number, y: number, w: number, h: number }} b */
function out(b) {
  const x0 = b.x + 8, w0 = b.w - 16, RH = 18;
  let y = b.y + 4;
  K.section(x0, y, w0, 'PORTS');
  y += 14;
  const cs = K.cols(x0, Math.min(w0, 520), [24, '3fr', '1.4fr', '1fr'], 6);
  ['', 'DEVICE', 'OFFSET MS', ''].forEach((h, k) => { if (h) K.label('zo.h' + k, cs[k][0], y + 5, cs[k][1], h, 'g5', 'small'); });
  y += 12;
  A.MIDI_PORT.forEach((n, p) => {
    const ry = y + p * (RH + 4), a = { p };
    K.label('zo.p' + p, cs[0][0] + 4, ry + RH / 2, cs[0][1] - 4, n, 'ink', 'ui');
    K.pick('zo.dev' + p, cs[1][0], ry, cs[1][1], RH, Object.assign(C.bind('midi.port', a), { label: undefined, menuW: 200 }));
    K.field('zo.off' + p, cs[2][0], ry, cs[2][1], RH, Object.assign(C.bind('midi.offset', a), { label: undefined }));
    K.button('zo.clk' + p, cs[3][0], ry, cs[3][1], RH, { cmd: 'midi.clock', args: a, font: 'small', col: 'select' });
  });
  y += 4 * (RH + 4) + 10;
  K.section(x0, y, w0, 'TRACKS OUT');
  y += 14;
  const tr = M.song.tracks, tc = K.cols(x0, w0, tr.map(() => '1fr'), 6);
  tr.forEach((t, i) => {
    const a = { t: i };
    G.fill(tc[i][0], y, tc[i][1], 3, G.TRACK[i % 8]);
    K.elide('zo.tn' + i, tc[i][0], y + 11, tc[i][1], t.name, 'ink', 'small');
    K.pick('zo.port' + i, tc[i][0], y + 18, tc[i][1], RH, Object.assign(C.bind('track.midiPort', a), { label: undefined }));
    K.field('zo.ch' + i, tc[i][0], y + 18 + RH + 4, tc[i][1], RH, Object.assign(C.bind('track.midiOutCh', a), { label: undefined }));
    K.button('zo.loc' + i, tc[i][0], y + 18 + 2 * (RH + 4), tc[i][1], RH, { cmd: 'track.midiLocal', args: a, font: 'small', col: 'select' });
  });
}

// ---- CLOCK (section 60): whose tempo leads, the input it comes from, the lock; the clock out
/** @param {{ x: number, y: number, w: number, h: number }} b */
function clock(b) {
  const x0 = b.x + 8, w0 = b.w - 16, RH = 18, lw = 70;
  let y = b.y + 4;
  K.section(x0, y, w0, 'CLOCK IN');
  y += 16;
  K.label('zc.srcl', x0, y + RH / 2, lw - 4, 'SOURCE', 'g5', 'small');
  K.seg('zc.src', x0 + lw, y, 220, RH, Object.assign(C.bind('midi.source'), { opts: A.midiSrcNames(), col: 'amber', ink: 'black', font: 'small' }));
  y += RH + 6;
  K.label('zc.inl', x0, y + RH / 2, lw - 4, 'INPUT', 'g5', 'small');
  K.pick('zc.in', x0 + lw, y, 220, RH, Object.assign(C.bind('midi.clockIn'), { label: undefined, menuW: 220 }));
  y += RH + 6;
  const L = A.midiLock(), on = !!(L && L.lock);
  K.label('zc.lkl', x0, y + RH / 2, lw - 4, 'LOCK', 'g5', 'small');
  G.fill(x0 + lw, y + 4, 10, 10, on ? 'select' : L ? 'amber' : 'g9');
  K.label('zc.lk', x0 + lw + 16, y + RH / 2, 200, !L ? 'INTERNAL' : on ? 'LOCKED' + (L.bpm ? ' · ' + L.bpm.toFixed(1) + ' BPM' : '') : 'NO CLOCK', 'ink', 'small');
  K.region(x0 + lw, y, 220, RH, { id: 'zc.lock', tip: !L ? 'The machine keeps its own time' : on ? 'Following the clock in' : 'Waiting for a steady clock' });
  y += RH + 14;
  K.section(x0, y, w0, 'CLOCK OUT');
  y += 16;
  const cs = K.cols(x0, Math.min(w0, 300), A.MIDI_PORT.map(() => '1fr'), 6);
  A.MIDI_PORT.forEach((n, p) => K.button('zc.out' + p, cs[p][0], y, cs[p][1], RH, { cmd: 'midi.clock', args: { p }, label: n, font: 'small', col: 'select' }));
}
})();
