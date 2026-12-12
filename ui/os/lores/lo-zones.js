// STELLATE 88: LO-RES MIDI (HI-RES's MIDI page), a card of MORE, three tabs. ZONES (docs/STELLATE88.md 59): the keys
// with the zones over them in their tracks' colours; a zone's track, LOW and HIGH (a number, or KEY: the next key
// pressed), channel, transpose, velocities and pedal; each track's MIDI channel. OUT (section 60): each port's device,
// offset and clock; each track's port, channel and LOCAL. CLOCK: the source, the input, the lock, the clock out. WEB
// MIDI in a browser. The commands: os/app/zones.js.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App;
const WHITE = [0, 2, 4, 5, 7, 9, 11];
LO.add({ key: 'zones', name: 'MIDI', icon: 'piano', tab: 'more', hi: 'zones', tip: 'Key zones, MIDI out and the clock',
  covers: ['zone.add', 'zone.remove', 'zone.clear', 'zone.track', 'zone.lo', 'zone.hi', 'zone.learn', 'zone.ch', 'zone.tr', 'zone.vlo', 'zone.vhi', 'zone.pedal', 'zone.thru', 'track.midiCh', 'midi.web',
    'midi.tab', 'midi.port', 'midi.offset', 'midi.clock', 'midi.source', 'midi.clockIn', 'track.midiPort', 'track.midiOutCh', 'track.midiLocal'],
  draw(r, p) {
    A.zonesPoll();
    const b = LO.header(r, p), tab = window.S88State.U.midi.tab | 0;
    /** @type {LoRow} */
    const tabs = { row: [0, 1, 2].map(v => ({ btn: { cmd: 'midi.tab', args: { v }, label: A.MIDI_TABS[v], col: 'select' } })) };
    if (tab === 1) { LO.form('lo.zo', b, outRows(tabs)); return; }
    if (tab === 2) { LO.form('lo.zc', b, clockRows(tabs)); return; }
    const zs = A.zones(), tr = M.song.tracks;
    /** @type {LoRow} */
    const keys = { h: 12 + 6 * Math.max(1, zs.length), wide: true, draw: (x, y, w, h) => {
      const kw = w / 75, lane = 6, ky = y + zs.length * lane;
      /** @type {number[]} */ const wx = []; let wi = 0;
      for (let n = 0; n < 128; ++n) wx[n] = WHITE.includes(n % 12) ? x + (wi++) * kw : x + wi * kw - kw * 0.32;
      G.fill(x, y, w, h, 'well');
      zs.forEach((z, i) => { const x0 = wx[Math.min(z.lo, z.hi)], x1 = wx[Math.max(z.lo, z.hi)] + kw; G.fill(x0, y + i * lane + 1, Math.max(2, x1 - x0), lane - 2, G.TRACK[z.t % 8]); });
      for (let n = 0; n < 128; ++n) if (WHITE.includes(n % 12)) G.fill(wx[n], ky, Math.max(1, kw - 1), y + h - ky, 'paper');
      for (let n = 0; n < 128; ++n) if (!WHITE.includes(n % 12)) G.fill(wx[n], ky, Math.max(1, kw * 0.64), (y + h - ky) * 0.6, 'ink');
      K.region(x, y, w, h, { id: 'lo.zn.keys', tip: zs.length ? 'The keys and the zones that play them' : 'No zones: the keys play the selected track' });
    } };
    /** @type {LoRow[]} */
    const rows = [
      tabs,
      { row: [{ btn: { cmd: 'zone.add', label: 'ADD ZONE', icon: 'plus' } }, { btn: { cmd: 'zone.clear', label: 'NO ZONES' } }, { btn: { cmd: 'midi.web', label: 'WEB MIDI', col: 'select' } }] },
      keys,
    ];
    if (!zs.length) rows.push({ text: 'NO ZONES: THE KEYS PLAY THE SELECTED TRACK', col: 'g5' });
    zs.forEach((z, i) => {
      const a = { z: i };
      rows.push({ head: 'ZONE ' + (i + 1) + ': ' + ((tr[z.t] || {}).name || '?') + ' · ' + A.zoneKeys(z) });
      rows.push({ pick: 'zone.track', args: a, label: 'TRACK' });
      rows.push({ row: [{ num: 'zone.lo', args: a, label: 'LOW', w: '3fr' }, { btn: { cmd: 'zone.learn', args: { z: i, end: 'lo' }, label: 'KEY', col: 'amber' } }] });
      rows.push({ row: [{ num: 'zone.hi', args: a, label: 'HIGH', w: '3fr' }, { btn: { cmd: 'zone.learn', args: { z: i, end: 'hi' }, label: 'KEY', col: 'amber' } }] });
      rows.push({ pick: 'zone.ch', args: a, label: 'CHANNEL' });
      rows.push({ num: 'zone.tr', args: a, label: 'TRANSPOSE' });
      rows.push({ row: [{ num: 'zone.vlo', args: a, label: 'VEL LOW' }, { num: 'zone.vhi', args: a, label: 'VEL HIGH' }] });
      rows.push({ pick: 'zone.thru', args: a, label: 'THRU' });
      rows.push({ row: [{ btn: { cmd: 'zone.pedal', args: a, label: 'PEDAL', col: 'select' } }, { btn: { cmd: 'zone.remove', args: a, label: 'REMOVE', icon: 'trash' } }] });
    });
    rows.push({ head: 'TRACKS ON MIDI CHANNELS' });
    tr.forEach((t, i) => rows.push({ pick: 'track.midiCh', args: { t: i }, label: t.name }));
    LO.form('lo.zn', b, rows);
  } });
// ---- OUT (section 60): each port, then each track's notes out
/** @param {LoRow} tabs @returns {LoRow[]} */
function outRows(tabs) {
  /** @type {LoRow[]} */
  const rows = [tabs];
  rows.push({ row: [{ btn: { cmd: 'midi.web', label: 'WEB MIDI', col: 'select' } }] });
  A.MIDI_PORT.forEach((n, p) => {
    const a = { p };
    rows.push({ head: 'PORT ' + n + (M.plugin ? ': THE HOST' : '') });
    rows.push({ pick: 'midi.port', args: a, label: 'DEVICE' });
    rows.push({ row: [{ num: 'midi.offset', args: a, label: 'MS', w: '2fr' }, { btn: { cmd: 'midi.clock', args: a, label: 'CLOCK', col: 'select' } }] });
  });
  M.song.tracks.forEach((t, i) => {
    const a = { t: i };
    rows.push({ head: t.name });
    rows.push({ row: [{ pick: 'track.midiPort', args: a, label: 'OUT' }, { num: 'track.midiOutCh', args: a, label: 'CH' }] });
    rows.push({ row: [{ btn: { cmd: 'track.midiLocal', args: a, label: 'LOCAL', col: 'select' } }] });
  });
  return rows;
}
// ---- CLOCK (section 60): the source, the input, the lock; the clock out
/** @param {LoRow} tabs @returns {LoRow[]} */
function clockRows(tabs) {
  const L = A.midiLock(), on = !!(L && L.lock);
  /** @type {LoRow[]} */
  const rows = [tabs, { head: 'CLOCK IN' }, { pick: 'midi.source', label: 'SOURCE' }];
  rows.push({ pick: 'midi.clockIn', label: 'INPUT' }, { row: [{ btn: { cmd: 'midi.web', label: 'WEB MIDI', col: 'select' } }] });
  rows.push({ text: !L ? 'INTERNAL' : on ? 'LOCKED' + (L.bpm ? ' · ' + L.bpm.toFixed(1) + ' BPM' : '') : 'NO CLOCK', col: on ? 'select' : 'g5' });
  rows.push({ head: 'CLOCK OUT' }, { row: A.MIDI_PORT.map((n, p) => ({ btn: { cmd: 'midi.clock', args: { p }, label: n, col: 'select' } })) });
  return rows;
}
// The paths to the commands on the other tabs, and to a zone's own (lo-parity.js).
const ZONES = /** @type {LoStep[]} */ ([['midi.tab', { v: 0 }]]), OUT = /** @type {LoStep[]} */ ([['midi.tab', { v: 1 }]]), CLOCK = /** @type {LoStep[]} */ ([['midi.tab', { v: 2 }]]);
const ZONE = ZONES.concat([['zone.add', {}]]);
['midi.port', 'midi.offset', 'midi.clock', 'track.midiPort', 'track.midiOutCh', 'track.midiLocal'].forEach(id => { LO.PATHS[id] = OUT; });
['midi.source', 'midi.clockIn'].forEach(id => { LO.PATHS[id] = CLOCK; });
['zone.remove', 'zone.clear', 'zone.track', 'zone.lo', 'zone.hi', 'zone.learn', 'zone.ch', 'zone.tr', 'zone.vlo', 'zone.vhi', 'zone.pedal', 'zone.thru'].forEach(id => { LO.PATHS[id] = ZONE; });
LO.PATHS['track.midiCh'] = ZONES;
})();
