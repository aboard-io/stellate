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
  Host.say((l.end === 'lo' ? 'LOW' : 'HIGH') + ': ' + M.noteName(key & 127));
  return true;
};

/** a keyboard that plays a page that practises (midi.practise). The page puts in what hears it, and what is done when the list changes */
A.practice = { input: '', inputs: [], heard: () => {}, lost: () => {}, changed: () => {} };
C.defs('zones', [
  { id: 'zone.add', args: {}, label: 'ADD ZONE', short: 'ADD', icon: 'plus', when: c => A.zones(c.s).length < MAX, whyNot: 'Eight zones is the most',
    tip: c => (A.zones(c.s).length ? 'Give ' + c.tr.name + ' keys of its own: a split' : 'Play ' + c.tr.name + ' from every key'), gen: () => ({}),
    run: c => A.zoneAddOps(c.s, c.t) },
  { id: 'zone.remove', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'REMOVE ZONE', icon: 'trash', when: (c, a) => !!Z(c, a), tip: 'Remove the zone',
    gen: gz, run: (c, a) => { const zs = A.zones(c.s).filter((_, i) => i !== a.z); if (U.zones.learn) U.zones.learn = null; return [O.set(['zones'], zs.length ? zs : undefined)]; } },
  { id: 'zone.clear', needs: needZone, args: {}, label: 'NO ZONES', icon: 'trash', when: c => A.zones(c.s).length > 0, whyNot: 'There are no zones', tip: 'Remove every zone: keys play the selected track',
    gen: () => ({}), run: () => { U.zones.learn = null; return [O.set(['zones'], undefined)]; } },
  { id: 'zone.track', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'TRACK', noIcon: 'a choice', when: (c, a) => !!Z(c, a), tip: 'The track the zone plays',
    value: { path: (c, a) => ['zones', a.z, 't'], choices: c => c.s.tracks.map((t, i) => (i + 1) + ' ' + t.name), max: c => c.s.tracks.length - 1 },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, c.s.tracks.length) }); } },
  { id: 'zone.lo', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'LOW', noIcon: 'a number', when: (c, a) => !!Z(c, a), tip: 'The lowest key the zone takes',
    value: { path: (c, a) => ['zones', a.z, 'lo'], fmt: v => M.noteName(v), also: (c, a, v) => (Z(c, a).hi < v ? [O.set(['zones', a.z, 'hi'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 128) }); } },
  { id: 'zone.hi', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'HIGH', noIcon: 'a number', when: (c, a) => !!Z(c, a), tip: 'The highest key the zone takes',
    value: { path: (c, a) => ['zones', a.z, 'hi'], fmt: v => M.noteName(v), also: (c, a, v) => (Z(c, a).lo > v ? [O.set(['zones', a.z, 'lo'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 128) }); } },
  { id: 'zone.learn', whyNot: (c, a) => Z(c, a) ? 'A zone has a lowest key and a highest one' : 'Add a key zone first', needs: needZone, args: { z: 'int', end: 'str' }, label: (c, a) => (a.end === 'hi' ? 'LEARN HIGH' : 'LEARN LOW'), short: 'KEY', icon: 'piano', when: (c, a) => !!Z(c, a) && (a.end === 'lo' || a.end === 'hi'),
    on: (c, a) => !!U.zones.learn && U.zones.learn.z === a.z && U.zones.learn.end === a.end,
    tip: (c, a) => 'Press a key to set the ' + (a.end === 'hi' ? 'highest' : 'lowest'),
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { end: r() < 0.5 ? 'lo' : 'hi' }); },
    run: (c, a) => { const l = U.zones.learn; U.zones.learn = l && l.z === a.z && l.end === a.end ? null : { z: a.z, end: a.end === 'hi' ? 'hi' : 'lo', seen: M.status && typeof M.status.keyIn === 'number' ? M.status.keyIn : -1 }; } },
  { id: 'zone.ch', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'CHANNEL', short: 'CH', noIcon: 'a choice', when: (c, a) => !!Z(c, a), tip: 'The MIDI channel it listens on. ALL: any',
    value: { path: (c, a) => ['zones', a.z, 'ch'], choices: () => A.ZONE_CH }, gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 17) }); } },
  { id: 'zone.tr', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'TRANSPOSE', short: 'TRANS', noIcon: 'a number', when: (c, a) => !!Z(c, a), tip: 'Semitones up or down. A drum zone starts at pad 1',
    value: { path: (c, a) => ['zones', a.z, 'tr'], fmt: v => (v > 0 ? '+' : '') + v }, gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 49) - 24 }); } },
  { id: 'zone.vlo', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'VEL LOW', short: 'VEL', noIcon: 'a number', when: (c, a) => !!Z(c, a), tip: 'The softest note it takes',
    value: { path: (c, a) => ['zones', a.z, 'vlo'], also: (c, a, v) => ((Z(c, a).vhi || 127) < v ? [O.set(['zones', a.z, 'vhi'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: 1 + rnd(r, 127) }); } },
  { id: 'zone.vhi', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'VEL HIGH', short: 'TO', noIcon: 'a number', when: (c, a) => !!Z(c, a), tip: 'The hardest note it takes',
    value: { path: (c, a) => ['zones', a.z, 'vhi'], also: (c, a, v) => ((Z(c, a).vlo || 1) > v ? [O.set(['zones', a.z, 'vlo'], v)] : []) },
    gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: 1 + rnd(r, 127) }); } },
  { id: 'zone.pedal', whyNot: 'Add a key zone first', place: 'zones.$z.pedal', toggles: true, needs: needZone, args: { z: 'int' }, label: 'PEDAL', noIcon: 'a toggle: its word', when: (c, a) => !!Z(c, a), on: (c, a) => !!Z(c, a) && Z(c, a).pedal !== 0,
    tip: (c, a) => (Z(c, a) && Z(c, a).pedal === 0 ? 'The sustain pedal passes it by' : 'The sustain pedal holds its notes'),
    gen: gz, run: (c, a) => [O.set(['zones', a.z, 'pedal'], Z(c, a).pedal === 0 ? 1 : 0)] },
  // THRU (60.5): the zone's keys as played, out on a port (its track's OUT channel), the pedal and the pressure with them
  { id: 'zone.thru', whyNot: 'Add a key zone first', needs: needZone, args: { z: 'int' }, label: 'THRU', noIcon: 'a choice', when: (c, a) => !!Z(c, a),
    tip: (c, a) => (Z(c, a) && Z(c, a).thru ? 'Its keys go out on port ' + ['A', 'B', 'C', 'D'][Z(c, a).thru - 1] + ' as played' : 'Send its keys out as played'),
    value: { path: (c, a) => ['zones', a.z, 'thru'], choices: () => ['OFF', 'A', 'B', 'C', 'D'] }, gen: (c, r) => { const g = gz(c, r); return g && Object.assign(g, { value: rnd(r, 5) }); } },
  // a track's MIDI channel: what it hears where no zone takes a key, and its program changes
  { id: 'track.midiCh', args: { t: 'int' }, label: 'MIDI CHANNEL', short: 'CH', noIcon: 'a choice', requires: ['track.at'], tip: (c, a) => (c.s.tracks[a.t] || c.tr).name + "'s MIDI channel",
    value: { path: (c, a) => ['tracks', a.t, 'midiCh'], choices: () => A.TRACK_CH }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, 17) }) },
  // a browser's MIDI keyboards (the plugin's come from the host, the native machine's are always in)
  { id: 'midi.web', args: {}, label: 'WEB MIDI', icon: 'ex:midi', on: () => !!U.zones.midi, when: () => !M.plugin, whyNot: 'The host sends the MIDI',
    tip: () => (U.zones.midi ? 'MIDI keyboards play the machine' : 'Play from a MIDI keyboard on this computer'), gen: () => ({}),
    run: () => {
      if (U.zones.midi) { M.disableMidi(); U.zones.midi = MS.web = 0; A.midiApply(); Host.say('MIDI keyboards are off'); return []; }
      return Promise.resolve(M.enableMidi ? M.enableMidi() : false).catch(() => false).then(ok => {
        U.zones.midi = MS.web = ok ? 1 : 0;
        const found = ok ? devs('inputs') : [];
        Host.say(!ok ? 'The browser did not allow MIDI. Allow it beside the address, then try again.'
          : found.length ? found[0].name + ' plays the chosen instrument' : 'MIDI is on. Plug in a keyboard and play.');
        A.midiApply();
        return [];
      });
    } },
  // a page that practises hears one keyboard itself, and the song does not
  { id: 'midi.practise', outside: 'it asks the browser for the MIDI keyboards', args: { on: 'bool?', input: 'str?' }, label: 'PRACTISE ON A KEYBOARD', icon: 'ex:midi', words: ['sight reading', 'piano', 'connect'], on: () => !!A.practice.input,
    tip: 'A MIDI keyboard plays the page that practises, and not the song. Without a name, the first that looks like a piano', noGen: 'It needs a MIDI keyboard',
    when: () => !M.plugin, whyNot: 'The host sends the MIDI', examples: [{ say: 'the first keyboard there is', args: {} }, { say: 'give it back to the song', args: { on: false } }],
    run: async (_c, a) => {
      const X = A.practice, hear = (/** @type {S88Device | undefined} */ d) => { X.input = d?.id || ''; Host.midiHear(d ? d.id : null, (...e) => X.heard(...e)); };
      if (a.on === false) { hear(undefined); return true; }
      const named = (/** @type {S88Device[]} */ l) => l.find(d => d.id === a.input) || l.find(d => d.name.toLowerCase() === String(a.input).toLowerCase());
      // (many stage keyboards have a second port, for their transport)
      const choose = (/** @type {S88Device[]} */ l) => a.input != null ? named(l) : l.find(d => /\bMIDI\b/i.test(d.name) && !/\bDAW\b/i.test(d.name)) || l.find(d => !/\bDAW\b/i.test(d.name));
      const list = await Host.midiInputs(l => { X.inputs = l; if (!l.some(d => d.id === X.input)) { X.lost(); hear(choose(l)); } X.changed(); });
      if (!list) { Host.say('The browser did not allow MIDI, or has none. Allow it beside the address, then try again.'); return false; }
      X.inputs = list;
      const found = choose(list);
      hear(found);
      if (!found) Host.say(a.input != null && list.length ? 'There is no MIDI keyboard called ' + a.input + '. There are: ' + list.map(d => d.name).join(', ') : 'No MIDI keyboard was found. Plug one in');
      return !!found;
    } },
  // one keyboard plays what is chosen. Many instruments on one cable (a sequencer) want a track to each channel
  { id: 'midi.byChannel', args: {}, label: 'KEYS BY CHANNEL', noIcon: 'a toggle: its word', when: () => !M.plugin, whyNot: 'The host sends the MIDI', on: () => A.keysByChannel(),
    tip: () => (A.keysByChannel() ? 'Each MIDI channel plays the track that has its number' : 'MIDI keys play the chosen track'),
    gen: () => ({}), run: () => { MS.byChannel = MS.byChannel ? 0 : 1; A.midiApply(); return []; } },
]);

// ======================================================================= MIDI out and the clock (section 60)
// The page's tabs: ZONES (above), OUT (the ports and each track's notes out), CLOCK (whose tempo leads, the clock out).
// A track's port, channel and LOCAL are the song's; the ports' devices, offsets and clock, and the clock's source, are
// this machine's (a browser keeps them, the plugin's state the engine's part)
const MS = U.midi, PN = ['A', 'B', 'C', 'D'];
A.TRACK_PORT = ['OFF'].concat(PN);
const KEY = 's88.midi';
A.keysByChannel = () => !!MS.byChannel;
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
(() => { try { const j = store && JSON.parse(store.getItem(KEY) || 'null'); if (j && typeof j === 'object') for (const k of ['out', 'offset', 'clock', 'src', 'clockIn', 'clockInName', 'web', 'byChannel']) if (j[k] != null) MS[k] = j[k]; } catch (e) { /* the defaults */ } })();
/** whose tempo leads: 0 the machine's, 1 MIDI clock in (a browser) or the host (the plugin) */
A.midiSrc = () => (MS.src >= 0 ? MS.src : M.plugin && M.pluginSettings && M.pluginSettings.syncToHost ? 1 : 0);
A.midiSrcNames = () => ['INTERNAL', M.plugin ? 'HOST' : 'MIDI'];
/** the setup to the machine (and kept, in a browser) */
A.midiApply = () => {
  if (MS.clockIn) {
    const source = devs('inputs').find(d => d.id === MS.clockIn);
    if (source) MS.clockInName = source.name;
  } else MS.clockInName = '';
  if (store && !M.plugin) try { store.setItem(KEY, JSON.stringify({ out: MS.out, offset: MS.offset, clock: MS.clock, src: MS.src, clockIn: MS.clockIn, clockInName: MS.clockInName, web: MS.web, byChannel: MS.byChannel })); } catch (e) { /* kept for this run */ }
  if (M.midiSetup) M.midiSetup({ out: MS.out, offset: MS.offset, clock: MS.clock, src: A.midiSrc(), clockIn: MS.clockIn });
};
const devs = (/** @type {'inputs' | 'outputs'} */ k) => (M.midiPorts ? M.midiPorts()[k] : []);
// Keep the saved source selected after unplugging. Append it so live port indices stay unchanged.
function clockInputs() {
  const inputs = devs('inputs');
  if (!MS.clockIn || inputs.some(d => d.id === MS.clockIn)) return inputs;
  const name = window.S88L10n.t('msetup-disconnected', { name: MS.clockInName || MS.clockIn });
  return [...inputs, { id: MS.clockIn, name }];
}
const portOk = (/** @type {CommandArgs} */ a) => a.p >= 0 && a.p < 4;
// once the engine is there: a browser's setup as it was kept (Web MIDI again if it was on); the plugin's as the engine has it
if (M.ready) M.ready.then(() => {
  if (M.plugin) return Promise.resolve(M.call ? M.call('midiOut', {}) : null).then(r => { if (r && typeof r === 'object') { for (let p = 0; p < 4; ++p) { MS.clock[p] = (r.clock >> p) & 1; MS.offset[p] = (r.offsets || [])[p] | 0; } } });
  if (MS.web && M.enableMidi) return Promise.resolve(M.enableMidi()).catch(() => false).then(ok => { U.zones.midi = MS.web = ok ? 1 : 0; A.midiApply(); });
  if (MS.clock.some(Boolean) || MS.offset.some(Boolean) || MS.out.some(Boolean)) A.midiApply(); // (the native machine: its ports' destinations too)
}).catch(() => {});

C.defs('zones', [
  { id: 'midi.port', args: { p: 'int', value: 'int?' }, label: 'DEVICE', noIcon: 'a choice', when: (c, a) => !M.plugin && portOk(a), whyNot: 'The host routes the MIDI',
    tip: (c, a) => 'The device port ' + PN[a.p] + ' sends to', get: (c, a) => devs('outputs').findIndex(d => d.id === MS.out[a.p]) + 1, opts: () => ['NONE'].concat(devs('outputs').map(d => d.name)),
    gen: (c, r) => ({ p: rnd(r, 4), value: 0 }), run: (c, a) => { const d = devs('outputs')[(a.value | 0) - 1]; MS.out[a.p] = d ? d.id : ''; A.midiApply(); } },
  { id: 'midi.offset', whyNot: 'There are MIDI ports 1 to 4', outside: 'it sets the MIDI of this machine', args: { p: 'int', value: 'num?' }, label: 'OFFSET', noIcon: 'a number', when: (c, a) => portOk(a), tip: (c, a) => 'Port ' + PN[a.p] + ' later or earlier, in ms',
    get: (c, a) => MS.offset[a.p] | 0, range: { min: -100, max: 200, step: 1, def: 0 },
    gen: (c, r) => ({ p: rnd(r, 4), value: rnd(r, 60) - 20 }), run: (c, a) => { MS.offset[a.p] = Host.clamp(Math.round(+a.value || 0), -100, 200); A.midiApply(); } },
  { id: 'midi.clock', whyNot: 'There are MIDI ports 1 to 4', outside: 'it sets the MIDI of this machine', args: { p: 'int' }, label: 'CLOCK OUT', short: 'CLOCK', noIcon: 'a toggle: its word', on: (c, a) => !!MS.clock[a.p], when: (c, a) => portOk(a),
    tip: (c, a) => (MS.clock[a.p] ? 'Port ' + PN[a.p] + ' gets the clock' : 'Send the clock to port ' + PN[a.p]), gen: (c, r) => ({ p: rnd(r, 4) }),
    run: (c, a) => { MS.clock[a.p] = MS.clock[a.p] ? 0 : 1; A.midiApply(); } },
  { id: 'midi.source', outside: 'it sets the MIDI of this machine', args: { value: 'int?' }, label: 'CLOCK SOURCE', short: 'SOURCE', noIcon: 'a choice', get: () => A.midiSrc(), opts: () => A.midiSrcNames(),
    tip: () => (M.plugin ? 'Which tempo leads, the machine\'s or the host\'s' : 'Which tempo leads, the machine\'s or MIDI clock in'), gen: (c, r) => ({ value: rnd(r, 2) }),
    run: (c, a) => { MS.src = a.value ? 1 : 0; A.midiApply(); } },
  { id: 'midi.clockIn', args: { value: 'int?' }, label: 'CLOCK INPUT', short: 'INPUT', noIcon: 'a choice', when: () => !M.plugin, whyNot: 'The host sends the clock',
    tip: 'The input the clock comes from', get: () => clockInputs().findIndex(d => d.id === MS.clockIn) + 1, opts: () => ['ANY'].concat(clockInputs().map(d => d.name)),
    gen: () => ({ value: 0 }), run: (c, a) => {
      const d = devs('inputs')[(a.value | 0) - 1];
      if (a.value && !d) return;
      MS.clockIn = d ? d.id : '';
      A.midiApply();
    } },
  // a track's notes out: the port, the channel, LOCAL (the song's)
  { id: 'track.midiPort', args: { t: 'int' }, label: 'MIDI OUT', short: 'OUT', noIcon: 'a choice', requires: ['track.at'], tip: (c, a) => 'The port ' + (c.s.tracks[a.t] || c.tr).name + "'s notes go out on",
    value: { path: (c, a) => ['tracks', a.t, 'midiPort'], choices: () => A.TRACK_PORT }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, 5) }) },
  { id: 'track.midiOutCh', args: { t: 'int' }, label: 'OUT CHANNEL', short: 'CH', noIcon: 'a number', requires: ['track.at'], tip: 'The channel its notes go out on',
    value: { path: (c, a) => ['tracks', a.t, 'midiOutCh'], def: (c, a) => Math.min(16, a.t + 1) }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: 1 + rnd(r, 16) }) },
  { id: 'track.midiLocal', place: 'tracks.$t.midiLocal', toggles: true, args: { t: 'int' }, label: 'LOCAL', noIcon: 'a toggle: its word', requires: ['track.at'], on: (c, a) => !!c.s.tracks[a.t] && c.s.tracks[a.t].midiLocal !== 0,
    tip: (c, a) => (c.s.tracks[a.t] && c.s.tracks[a.t].midiLocal === 0 ? 'Only the gear plays it' : 'The machine plays it as well'), writes: ['tracks.*.midiLocal'],
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'midiLocal'], c.s.tracks[a.t].midiLocal === 0 ? 1 : 0)] },
]);
})();
