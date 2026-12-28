// STELLATE 88 core: KEY ZONES (docs/STELLATE88.md 59): the keys of MIDI in and of the screen's keyboard sent to tracks
// by range, channel and velocity, so one keyboard plays several sounds: a split, a layer. song.zones, as the engine
// routes it (src/stellate88/Live.cpp); each track's MIDI channel; LEARN, a zone's end set by pressing the key; Web MIDI
// switched on in a browser. No drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops;
const U = window.S88State.U;
const MAX = 8;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);

/** the song's zones (none: the input goes where it always went) @param {Song} [s] @returns {KeyZone[]} */
A.zones = s => ((s || M.song).zones || []);
const Z = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => A.zones(c.s)[a.z];
/** a zone first, for the commands on one (the walk's way in) @type {(c: CommandCtx) => [string, object] | null} */
const needZone = c => (A.zones(c.s).length ? null : ['zone.add', {}]);
const gz = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (A.zones(c.s).length ? { z: rnd(r, A.zones(c.s).length) } : null);
A.ZONE_CH = ['ALL'].concat(Array.from({ length: 16 }, (_, i) => String(i + 1)));
A.TRACK_CH = ['OFF'].concat(Array.from({ length: 16 }, (_, i) => String(i + 1)));

// a new zone for track t: the whole keyboard when there are none; else the keys above the top zone, or the top zone
// split in two (at middle C when it spans it): BASS then LEAD, ADD ZONE twice, is a split
/** @param {Song} s @param {number} t @returns {Op[]} */
A.zoneAddOps = (s, t) => {
  const zs = A.zones(s); if (zs.length >= MAX) return [];
  if (!zs.length) return [O.set(['zones'], [{ t, lo: 0, hi: 127 }])];
  const top = zs.reduce((b, z, i) => (z.hi > zs[b].hi || (z.hi === zs[b].hi && z.lo > zs[b].lo) ? i : b), 0), z = zs[top];
  if (z.hi < 127) return [O.insert(['zones'], zs.length, { t, lo: z.hi + 1, hi: 127 })];
  if (z.hi <= z.lo) return [O.insert(['zones'], zs.length, { t, lo: z.lo, hi: z.hi })]; // (a layer on a key of its own)
  const mid = z.lo < 60 && z.hi > 60 ? 60 : Math.floor((z.lo + z.hi + 1) / 2);
  return [O.set(['zones', top, 'hi'], mid - 1), O.insert(['zones'], zs.length, { t, lo: mid, hi: 127 })];
};
// LEARN: the next key down (the screen's, or MIDI in as the engine says: status keyIn) sets the zone's end
/** @param {number} key */
A.zoneLearn = key => {
  const l = U.zones.learn; if (!l) return false;
  U.zones.learn = null;
  if (!A.zones()[l.z]) return false;
  C.exec(l.end === 'lo' ? 'zone.lo' : 'zone.hi', { z: l.z, value: key & 127 });
  Host.say(S88L10n.t('ui-zones-value-yes-low-no-high-value2-notice', { value: (l.end === 'lo') ? 'yes' : 'no', value2: String(M.noteName(key & 127)) }));
  return true;
};

C.defs('zones', [
  { id: 'zone.add', args: {}, copyKeys: 'lsw', icon: 'plus', when: c => A.zones(c.s).length < MAX,
    tip: c => (A.zones(c.s).length ? S88L10n.t('command-zone-add-tip', { name: String(c.tr.name) }) : S88L10n.t('command-zone-add-tip-2', { name: String(c.tr.name) })), gen: () => ({}),
    run: c => A.zoneAddOps(c.s, c.t) },
  { id: 'zone.remove', needs: needZone, args: { z: 'int' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => !!Z(c, a),
    gen: gz, run: (c, a) => { const zs = A.zones(c.s).filter((_, i) => i !== a.z); if (U.zones.learn) U.zones.learn = null; return [O.set(['zones'], zs.length ? zs : undefined)]; } },
  { id: 'zone.clear', needs: needZone, args: {}, copyKeys: 'lwt', icon: 'trash', when: c => A.zones(c.s).length > 0,
    gen: () => ({}), run: () => { U.zones.learn = null; return [O.set(['zones'], undefined)]; } },
  { id: 'zone.track', needs: needZone, args: { z: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 't'], choices: c => c.s.tracks.map((t, i) => (i + 1) + ' ' + t.name), max: c => c.s.tracks.length - 1 },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, c.s.tracks.length) }); } },
  { id: 'zone.lo', needs: needZone, args: { z: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 'lo'], fmt: v => M.noteName(v), also: (c, a, v) => (Z(c, a).hi < v ? [O.set(['zones', a.z, 'hi'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 128) }); } },
  { id: 'zone.hi', needs: needZone, args: { z: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 'hi'], fmt: v => M.noteName(v), also: (c, a, v) => (Z(c, a).lo > v ? [O.set(['zones', a.z, 'lo'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 128) }); } },
  { id: 'zone.learn', needs: needZone, args: { z: 'int', end: 'str' }, label: (c, a) => (a.end === 'hi' ? S88L10n.t('command-zone-learn-label') : S88L10n.t('command-zone-learn-label-2')), copyKeys: 's', icon: 'piano', when: (c, a) => !!Z(c, a) && (a.end === 'lo' || a.end === 'hi'),
    on: (c, a) => !!U.zones.learn && U.zones.learn.z === a.z && U.zones.learn.end === a.end,
    tip: (c, a) => S88L10n.t('command-zone-learn-tip', { value: (a.end === 'hi') ? 'yes' : 'no' }),
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { end: r() < 0.5 ? 'lo' : 'hi' }); },
    run: (c, a) => { const l = U.zones.learn; U.zones.learn = l && l.z === a.z && l.end === a.end ? null : { z: a.z, end: a.end === 'hi' ? 'hi' : 'lo', seen: M.status && typeof M.status.keyIn === 'number' ? M.status.keyIn : -1 }; } },
  { id: 'zone.ch', needs: needZone, args: { z: 'int' }, copyKeys: 'lst', noIcon: 'a choice', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 'ch'], choices: () => A.ZONE_CH }, gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 17) }); } },
  { id: 'zone.tr', needs: needZone, args: { z: 'int' }, copyKeys: 'lst', noIcon: 'a number', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 'tr'], fmt: v => (v > 0 ? '+' : '') + v }, gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 49) - 24 }); } },
  { id: 'zone.vlo', needs: needZone, args: { z: 'int' }, copyKeys: 'lst', noIcon: 'a number', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 'vlo'], also: (c, a, v) => ((Z(c, a).vhi || 127) < v ? [O.set(['zones', a.z, 'vhi'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: 1 + rnd(r, 127) }); } },
  { id: 'zone.vhi', needs: needZone, args: { z: 'int' }, copyKeys: 'lst', noIcon: 'a number', when: (c, a) => !!Z(c, a),
    value: { path: (c, a) => ['zones', a.z, 'vhi'], also: (c, a, v) => ((Z(c, a).vlo || 1) > v ? [O.set(['zones', a.z, 'vlo'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: 1 + rnd(r, 127) }); } },
  { id: 'zone.pedal', place: 'zones.$z.pedal', toggles: true, needs: needZone, args: { z: 'int' }, copyKeys: 'l', noIcon: 'a toggle: its word', when: (c, a) => !!Z(c, a), on: (c, a) => !!Z(c, a) && Z(c, a).pedal !== 0,
    tip: (c, a) => (Z(c, a) && Z(c, a).pedal === 0 ? S88L10n.t('command-zone-pedal-tip') : S88L10n.t('command-zone-pedal-tip-2')),
    gen: gz, run: (c, a) => [O.set(['zones', a.z, 'pedal'], Z(c, a).pedal === 0 ? 1 : 0)] },
  // THRU (60.5): the zone's keys as played, out on a port (its track's OUT channel), the pedal and the pressure with them
  { id: 'zone.thru', needs: needZone, args: { z: 'int' }, copyKeys: 'l', noIcon: 'a choice', when: (c, a) => !!Z(c, a),
    tip: (c, a) => (Z(c, a) && Z(c, a).thru ? S88L10n.t('command-zone-thru-tip', { value: String(['A', 'B', 'C', 'D'][Z(c, a).thru - 1]) }) : S88L10n.t('command-zone-thru-tip-2')),
    value: { path: (c, a) => ['zones', a.z, 'thru'], choices: () => ['OFF', 'A', 'B', 'C', 'D'] }, gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 5) }); } },
  // a track's MIDI channel: what it hears where no zone takes a key, and its program changes
  { id: 'track.midiCh', args: { t: 'int' }, copyKeys: 'ls', noIcon: 'a choice', requires: ['track.at'], tip: (c, a) => S88L10n.t('command-track-midi-ch-tip', { name: String((c.s.tracks[a.t] || c.tr).name) }),
    value: { path: (c, a) => ['tracks', a.t, 'midiCh'], choices: () => A.TRACK_CH }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, 17) }) },
  // a browser's MIDI keyboards (the plugin's come from the host, the native machine's are always in)
  { id: 'midi.web', args: {}, copyKeys: 'lw', icon: 'ex:midi', on: () => !!U.zones.midi, when: () => !M.plugin,
    tip: () => (U.zones.midi ? S88L10n.t('command-midi-web-tip') : S88L10n.t('command-midi-web-tip-2')), gen: () => ({}),
    run: () => Promise.resolve(M.enableMidi ? M.enableMidi() : false).catch(() => false).then(ok => { U.zones.midi = ok ? 1 : 0; Host.say(ok ? S88L10n.t('ui-zones-midi-keyboards-play-now-notice') : S88L10n.t('ui-zones-no-midi-here-notice')); if (ok) { MS.web = 1; A.midiApply(); } return []; }) },
]);

// ======================================================================= MIDI out and the clock (section 60)
// The page's tabs: ZONES (above), OUT (the ports and each track's notes out), CLOCK (whose tempo leads, the clock out).
// A track's port, channel and LOCAL are the song's; the ports' devices, offsets and clock, and the clock's source, are
// this machine's (a browser keeps them, the plugin's state the engine's part)
const MS = U.midi, PN = ['A', 'B', 'C', 'D'];
A.TRACK_PORT = ['OFF'].concat(PN);
const KEY = 's88.midi';
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
(() => { try { const j = store && JSON.parse(store.getItem(KEY) || 'null'); if (j && typeof j === 'object') for (const k of ['out', 'offset', 'clock', 'src', 'clockIn', 'web']) if (j[k] != null) MS[k] = j[k]; } catch (e) { /* the defaults */ } })();
/** whose tempo leads: 0 the machine's, 1 MIDI clock in (a browser) or the host (the plugin) */
A.midiSrc = () => (MS.src >= 0 ? MS.src : M.plugin && M.pluginSettings && M.pluginSettings.syncToHost ? 1 : 0);
A.midiSrcNames = () => ['INTERNAL', M.plugin ? 'HOST' : 'MIDI'];
/** the setup to the machine (and kept, in a browser) */
A.midiApply = () => {
  if (store && !M.plugin) try { store.setItem(KEY, JSON.stringify({ out: MS.out, offset: MS.offset, clock: MS.clock, src: MS.src, clockIn: MS.clockIn, web: MS.web })); } catch (e) { /* kept for this run */ }
  if (M.midiSetup) M.midiSetup({ out: MS.out, offset: MS.offset, clock: MS.clock, src: A.midiSrc(), clockIn: MS.clockIn });
};
const devs = (/** @type {'inputs' | 'outputs'} */ k) => (M.midiPorts ? M.midiPorts()[k] : []);
const devAt = (/** @type {'inputs' | 'outputs'} */ k, /** @type {string} */ id) => { const i = devs(k).findIndex(d => d.id === id); return i < 0 ? 0 : i + 1; };
const portOk = (/** @type {CommandArgs} */ a) => a.p >= 0 && a.p < 4;
// once the engine is there: a browser's setup as it was kept (Web MIDI again if it was on); the plugin's as the engine has it
if (M.ready) M.ready.then(() => {
  if (M.plugin) return Promise.resolve(M.call ? M.call('midiOut', {}) : null).then(r => { if (r && typeof r === 'object') { for (let p = 0; p < 4; ++p) { MS.clock[p] = (r.clock >> p) & 1; MS.offset[p] = (r.offsets || [])[p] | 0; } } });
  if (MS.web && M.enableMidi) return Promise.resolve(M.enableMidi()).then(ok => { U.zones.midi = ok ? 1 : 0; A.midiApply(); });
  if (MS.clock.some(Boolean) || MS.offset.some(Boolean) || MS.out.some(Boolean)) A.midiApply(); // (the native machine: its ports' destinations too)
}).catch(() => {});

C.defs('zones', [
  { id: 'midi.port', args: { p: 'int', value: 'int?' }, copyKeys: 'lw', noIcon: 'a choice', when: (c, a) => !M.plugin && portOk(a),
    tip: (c, a) => S88L10n.t('command-midi-port-tip', { value: String(PN[a.p]) }), get: (c, a) => devAt('outputs', MS.out[a.p]), opts: () => ['NONE'].concat(devs('outputs').map(d => d.name)),
    gen: (c, r) => ({ p: rnd(r, 4), value: 0 }), run: (c, a) => { const d = devs('outputs')[(a.value | 0) - 1]; MS.out[a.p] = d ? d.id : ''; A.midiApply(); } },
  { id: 'midi.offset', args: { p: 'int', value: 'num?' }, copyKeys: 'l', noIcon: 'a number', when: (c, a) => portOk(a), tip: (c, a) => S88L10n.t('command-midi-offset-tip', { value: String(PN[a.p]) }),
    get: (c, a) => MS.offset[a.p] | 0, range: { min: -100, max: 200, step: 1, def: 0 },
    gen: (c, r) => ({ p: rnd(r, 4), value: rnd(r, 60) - 20 }), run: (c, a) => { MS.offset[a.p] = Host.clamp(Math.round(+a.value || 0), -100, 200); A.midiApply(); } },
  { id: 'midi.clock', args: { p: 'int' }, copyKeys: 'ls', noIcon: 'a toggle: its word', on: (c, a) => !!MS.clock[a.p], when: (c, a) => portOk(a),
    tip: (c, a) => (MS.clock[a.p] ? S88L10n.t('command-midi-clock-tip', { value: String(PN[a.p]) }) : S88L10n.t('command-midi-clock-tip-2', { value: String(PN[a.p]) })), gen: (c, r) => ({ p: rnd(r, 4) }),
    run: (c, a) => { MS.clock[a.p] = MS.clock[a.p] ? 0 : 1; A.midiApply(); } },
  { id: 'midi.source', args: { value: 'int?' }, copyKeys: 'ls', noIcon: 'a choice', get: () => A.midiSrc(), opts: () => A.midiSrcNames(),
    tip: () => (M.plugin ? S88L10n.t('command-midi-source-tip') : S88L10n.t('command-midi-source-tip-2')), gen: (c, r) => ({ value: rnd(r, 2) }),
    run: (c, a) => { MS.src = a.value ? 1 : 0; A.midiApply(); } },
  { id: 'midi.clockIn', args: { value: 'int?' }, copyKeys: 'lswt', noIcon: 'a choice', when: () => !M.plugin,
    get: () => devAt('inputs', MS.clockIn), opts: () => ['ANY'].concat(devs('inputs').map(d => d.name)),
    gen: () => ({ value: 0 }), run: (c, a) => { const d = devs('inputs')[(a.value | 0) - 1]; MS.clockIn = d ? d.id : ''; A.midiApply(); } },
  // a track's notes out: the port, the channel, LOCAL (the song's)
  { id: 'track.midiPort', args: { t: 'int' }, copyKeys: 'ls', noIcon: 'a choice', requires: ['track.at'], tip: (c, a) => S88L10n.t('command-track-midi-port-tip', { name: String((c.s.tracks[a.t] || c.tr).name) }),
    value: { path: (c, a) => ['tracks', a.t, 'midiPort'], choices: () => A.TRACK_PORT }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, 5) }) },
  { id: 'track.midiOutCh', args: { t: 'int' }, copyKeys: 'lst', noIcon: 'a number', requires: ['track.at'],
    value: { path: (c, a) => ['tracks', a.t, 'midiOutCh'], def: (c, a) => Math.min(16, a.t + 1) }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: 1 + rnd(r, 16) }) },
  { id: 'track.midiLocal', place: 'tracks.$t.midiLocal', toggles: true, args: { t: 'int' }, copyKeys: 'l', noIcon: 'a toggle: its word', requires: ['track.at'], on: (c, a) => !!c.s.tracks[a.t] && c.s.tracks[a.t].midiLocal !== 0,
    tip: (c, a) => (c.s.tracks[a.t] && c.s.tracks[a.t].midiLocal === 0 ? S88L10n.t('command-track-midi-local-tip') : S88L10n.t('command-track-midi-local-tip-2')), writes: ['tracks.*.midiLocal'],
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'midiLocal'], c.s.tracks[a.t].midiLocal === 0 ? 1 : 0)] },
]);
})();
