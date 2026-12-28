// STELLATE 88 core: undoable commands for multi-bus I/O Patchbay routing, Low Latency Mode,
// hardware insert ping calibration, MIDI/MPE routing, and hosted external plugins (CLAP/AU/VST3).
// Pure core module (no DOM). Registered in ui/os/packages.json under "app".
(function () {
'use strict';
const M = window.S88, C = window.S88C, O = window.S88Ops, Host = window.S88Host;
const MAX_CH = 32, MAX_BUSES = 16, MONITORS = ['OFF', 'AUTO', 'IN'];

const defaultIo = () => ({
  deviceName: 'Default',
  sampleRate: 48000,
  bufferSize: 256,
  inputChannels: 2,
  outputChannels: 2,
  lowLatencyLimitMs: 0,
  lowLatencyActive: 0,
  inputBuses: [{ id: 'in1-2', name: 'In 1-2', firstCh: 0, width: 2, enabled: 1 }],
  outputBuses: [
    { id: 'main1-2', name: 'Main 1-2', firstCh: 0, width: 2, enabled: 1 },
    { id: 'cue-a', name: 'Cue A', firstCh: 2, width: 2, enabled: 1 },
    { id: 'cue-b', name: 'Cue B', firstCh: 4, width: 2, enabled: 1 },
  ],
  cues: [
    { name: 'Cue A', outBus: 1, level: 1, preFader: 1 },
    { name: 'Cue B', outBus: 2, level: 1, preFader: 1 },
  ],
  midiPorts: [],
  hwInsert: { sendBus: -1, returnBus: -1, latencySamples: 0, calibrated: 0 },
});

const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const ioOf = (/** @type {any} */ s) => {
  const base = defaultIo();
  const cur = s && s.io && typeof s.io === 'object' ? clone(s.io) : base;
  if (!Array.isArray(cur.inputBuses) || !cur.inputBuses.length) cur.inputBuses = base.inputBuses;
  if (!Array.isArray(cur.outputBuses) || !cur.outputBuses.length) cur.outputBuses = base.outputBuses;
  if (!Array.isArray(cur.cues) || cur.cues.length < 2) cur.cues = base.cues;
  if (!Array.isArray(cur.midiPorts)) cur.midiPorts = [];
  if (!cur.hwInsert || typeof cur.hwInsert !== 'object') cur.hwInsert = base.hwInsert;
  return cur;
};
const trackOk = (/** @type {any} */ s, /** @type {any} */ t) => Number.isInteger(t) && !!s && Array.isArray(s.tracks) && t >= 0 && t < s.tracks.length;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

// (for the walk that tries every command with made-up arguments: tests/commands/kernel.js)
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const pickDir = (/** @type {any} */ c, /** @type {() => number} */ r) => { const dir = rnd(r, 2) ? 'in' : 'out'; return { dir, list: ioOf(c.s)[dir === 'in' ? 'inputBuses' : 'outputBuses'] }; };
const pickPlugin = (/** @type {any} */ c, /** @type {() => number} */ r) => {
  const l = c.s.tracks.flatMap((/** @type {any} */ tr, /** @type {number} */ t) => (tr.extPlugins || []).map((/** @type {any} */ p) => ({ t, slot: p.slot })));
  return l.length ? l[rnd(r, l.length)] : null;
};

const PARAMS_MAX = 128;
const NONE = 'There is no plug-in in that place', APP = 'Plug-ins open in the Mac app';
const hosted = () => M.host.here();
const isRef = (/** @type {any} */ x) => /^sha256:[0-9a-f]{64}$/.test(String(x));
const isParam = (/** @type {any} */ id) => Number.isInteger(id) && id >= 0 && id <= 0xFFFFFFFF;
const pluginsOf = (/** @type {any} */ s, /** @type {number} */ t) => /** @type {any[]} */ (clone(s.tracks[t].extPlugins || []));
const pluginAt = (/** @type {any} */ s, /** @type {any} */ a) => trackOk(s, a.t) ? (s.tracks[a.t].extPlugins || []).find((/** @type {any} */ p) => p.slot === a.slot) : undefined;
const roomFor = (/** @type {any} */ p, /** @type {number} */ id) => (p.params || []).length < PARAMS_MAX || p.params.some((/** @type {any} */ q) => q.id === id);
// One setting may be set by hand and be what macros turn: whatever says where it is, all of them say so (a macro as far as its
// range goes: PluginMacroMap::of). Or the song would sound otherwise once it is opened again
const macrosAt = (/** @type {any} */ p, /** @type {number} */ id, /** @type {number} */ value, not = -1) => {
  (p.macroMap || []).forEach((/** @type {any} */ m, /** @type {number} */ i) => {
    if (i === not || !m || m.paramId !== id || m.lo === m.hi) return;
    p.macros = Array.from({ length: 8 }, (_, k) => k === i ? clamp((value - m.lo) / (m.hi - m.lo), 0, 1) : p.macros?.[k] ?? 0.5);
  });
};
const turnMacro = (/** @type {any} */ p, /** @type {number} */ index, /** @type {number} */ value) => {
  p.macros = Array.from({ length: 8 }, (_, i) => i === index ? clamp(value, 0, 1) : p.macros?.[i] ?? 0.5);
  const m = p.macroMap?.[index];
  if (!m) return;
  const now = m.lo + (m.hi - m.lo) * p.macros[index];
  if (p.params?.some((/** @type {any} */ q) => q.id === m.paramId)) p.params = p.params.map((/** @type {any} */ q) => q.id === m.paramId ? { ...q, value: now } : q);
  macrosAt(p, m.paramId, now, index);
};
const freeSlot = (/** @type {any[]} */ list) => [0, 1, 2, 3].find(k => !list.some(p => p.slot === k)) ?? -1;
// (a track has one instrument: another takes its place)
const placeFor = (/** @type {any[]} */ list, /** @type {any} */ p) => (p.isInstrument ? list.find(x => x.isInstrument)?.slot : null) ?? freeSlot(list);
const change = (/** @type {any} */ s, /** @type {any} */ a, /** @type {(p: any) => void} */ how) => {
  const list = pluginsOf(s, a.t);
  how(list.find(p => p.slot === a.slot));
  return [O.set(['tracks', a.t, 'extPlugins'], list)];
};
const cannotLoad = (/** @type {any} */ s, /** @type {any} */ a) => {
  if (!trackOk(s, a.t)) return 'There is no such track';
  if (!a.plugin || typeof a.plugin !== 'object' || !(a.plugin.pluginId || a.plugin.id)) return 'Say which plug-in: {pluginId, name, format}';
  const list = pluginsOf(s, a.t), slot = a.slot ?? placeFor(list, a.plugin);
  if (slot < 0 || slot > 3) return 'A track has four places for plug-ins, 0 to 3';
  return a.plugin.isInstrument && list.some(p => p.isInstrument && p.slot !== slot) ? 'This track already has an instrument plug-in' : '';
};
// the automation that moves a plug-in goes with it
const dropLanes = (/** @type {any} */ s, /** @type {any} */ a) => {
  const all = s.automation || [], own = 'plugin:' + a.slot + ':';
  const rest = all.filter((/** @type {any} */ l) => (l.target.track | 0) !== a.t || !String(l.target.param).startsWith(own));
  return rest.length === all.length ? [] : [O.set(['automation'], rest)];
};

C.defs('global', [
  {
    id: 'io.track.arm',
    args: { t: 'int', value: 'bool|int?' },
    label: 'ARM TRACK',
    short: 'ARM',
    noIcon: 'a toggle',
    tip: 'Arm or disarm a track for multi-track recording',
    when: (c, a) => trackOk(c.s, a.t),
    on: (c, a) => !!c.s.tracks[a.t]?.arm,
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }),
    run: (c, a) => {
      const next = a.value == null ? (c.s.tracks[a.t].arm ? 0 : 1) : (a.value ? 1 : 0);
      return [O.set(['tracks', a.t, 'arm'], next)];
    },
  },
  {
    id: 'io.track.monitor',
    args: { t: 'int', value: 'str' },
    label: 'TRACK MONITOR',
    short: 'MON',
    noIcon: 'a choice',
    tip: 'Direct input monitoring mode: OFF, AUTO, or IN',
    when: (c, a) => trackOk(c.s, a.t) && MONITORS.includes(String(a.value || '').toUpperCase()),
    get: (c, a) => c.s.tracks[a.t]?.monitor || 'AUTO',
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: MONITORS[rnd(r, 3)] }),
    run: (c, a) => [O.set(['tracks', a.t, 'monitor'], String(a.value).toUpperCase())],
  },
  {
    id: 'io.track.inputBus',
    args: { t: 'int', value: 'int' },
    label: 'TRACK INPUT BUS',
    short: 'IN BUS',
    noIcon: 'a choice',
    tip: 'Route a physical input bus to this track (-1 none)',
    when: (c, a) => trackOk(c.s, a.t) && a.value >= -1 && a.value < MAX_BUSES,
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, ioOf(c.s).inputBuses.length + 1) - 1 }),
    run: (c, a) => [O.set(['tracks', a.t, 'inputBus'], a.value)],
  },
  {
    id: 'io.track.outputBus',
    args: { t: 'int', value: 'int' },
    label: 'TRACK OUTPUT BUS',
    short: 'OUT BUS',
    noIcon: 'a choice',
    tip: 'Route this track to Main or an external output bus',
    when: (c, a) => trackOk(c.s, a.t) && a.value >= 0 && a.value < MAX_BUSES,
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, ioOf(c.s).outputBuses.length) }),
    run: (c, a) => [O.set(['tracks', a.t, 'outputBus'], a.value)],
  },
  {
    id: 'io.track.cueSend',
    args: { t: 'int', cue: 'int', value: 'num' },
    label: 'CUE SEND',
    short: 'CUE',
    noIcon: 'a level',
    tip: 'Headphone Cue A or Cue B send level (0..1)',
    when: (c, a) => trackOk(c.s, a.t) && (a.cue === 0 || a.cue === 1) && Number.isFinite(a.value),
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), cue: rnd(r, 2), value: rnd(r, 11) / 10 }),
    run: (c, a) => {
      const cur = Array.isArray(c.s.tracks[a.t].cueSend) ? c.s.tracks[a.t].cueSend.slice(0, 2) : [0, 0];
      while (cur.length < 2) cur.push(0);
      cur[a.cue] = clamp(Number(a.value), 0, 1);
      return [O.set(['tracks', a.t, 'cueSend'], cur)];
    },
  },
  {
    id: 'io.bus.add',
    args: { dir: 'str', name: 'str', width: 'int?', firstCh: 'int?' },
    label: 'ADD BUS',
    short: 'ADD BUS',
    noIcon: 'a button',
    tip: 'Create a named mono or stereo physical input or output bus',
    when: (c, a) => (a.dir === 'in' || a.dir === 'out') && !!String(a.name || '').trim(),
    gen: (c, r) => { const d = pickDir(c, r); return d.list.length < MAX_BUSES ? { dir: d.dir, name: 'Bus ' + (d.list.length + 1), width: 1 + rnd(r, 2) } : null; },
    run: (c, a) => {
      const io = ioOf(c.s), key = a.dir === 'in' ? 'inputBuses' : 'outputBuses';
      const list = io[key];
      if (list.length >= MAX_BUSES) return [];
      const w = a.width === 1 ? 1 : 2;
      const usedMax = list.reduce((m, b) => Math.max(m, (b.firstCh | 0) + ((b.width | 0) || 2)), 0);
      const firstCh = clamp(a.firstCh != null ? (a.firstCh | 0) : usedMax, 0, MAX_CH - w);
      const id = (a.dir === 'in' ? 'in-' : 'out-') + (list.length + 1) + '-' + firstCh;
      list.push({ id, name: String(a.name).trim().slice(0, 32), firstCh, width: w, enabled: 1 });
      io.inputChannels = Math.max(io.inputChannels || 2, a.dir === 'in' ? firstCh + w : 0);
      io.outputChannels = Math.max(io.outputChannels || 2, a.dir === 'out' ? firstCh + w : 2);
      return [O.set(['io'], io)];
    },
  },
  {
    id: 'io.bus.rename',
    args: { dir: 'str', index: 'int', name: 'str' },
    label: 'RENAME BUS',
    short: 'RENAME BUS',
    noIcon: 'a field',
    tip: 'Rename a physical input or output bus',
    when: (c, a) => (a.dir === 'in' || a.dir === 'out') && Number.isInteger(a.index) && !!String(a.name || '').trim(),
    gen: (c, r) => { const d = pickDir(c, r); return { dir: d.dir, index: rnd(r, d.list.length), name: 'Bus ' + rnd(r, 9) }; },
    run: (c, a) => {
      const io = ioOf(c.s), key = a.dir === 'in' ? 'inputBuses' : 'outputBuses';
      if (a.index < 0 || a.index >= io[key].length) return [];
      io[key][a.index].name = String(a.name).trim().slice(0, 32);
      return [O.set(['io'], io)];
    },
  },
  {
    id: 'io.bus.remove',
    args: { dir: 'str', index: 'int' },
    label: 'REMOVE BUS',
    short: 'REMOVE BUS',
    noIcon: 'a button',
    tip: 'Remove a physical input or output bus (keeps the primary bus)',
    when: (c, a) => (a.dir === 'in' || a.dir === 'out') && Number.isInteger(a.index) && a.index > 0,
    gen: (c, r) => { const d = pickDir(c, r); return d.list.length > 1 ? { dir: d.dir, index: 1 + rnd(r, d.list.length - 1) } : null; },
    run: (c, a) => {
      const io = ioOf(c.s), key = a.dir === 'in' ? 'inputBuses' : 'outputBuses';
      if (a.index <= 0 || a.index >= io[key].length) return [];
      io[key].splice(a.index, 1);
      // (what is routed by number follows its bus; what went through the one that is gone goes to the first, or to none)
      const field = a.dir === 'in' ? 'inputBus' : 'outputBus', none = a.dir === 'in' ? -1 : 0;
      const at = (/** @type {number} */ n) => (n === a.index ? none : n > a.index ? n - 1 : n);
      if (a.dir === 'out') for (const cue of io.cues) cue.outBus = at(cue.outBus);
      const ops = [O.set(['io'], io)];
      c.s.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ i) => { if (tr[field] != null && at(tr[field]) !== tr[field]) ops.push(O.set(['tracks', i, field], at(tr[field]))); });
      return ops;
    },
  },
  {
    id: 'io.lowLatency',
    args: { limitMs: 'num', active: 'bool|int?' },
    label: 'LOW LATENCY MODE',
    short: 'LOW LAT',
    noIcon: 'a toggle',
    tip: 'Bypass high-latency inserts/plugins on armed tracks during live tracking',
    when: (c, a) => Number.isFinite(a.limitMs) && a.limitMs >= 0 && a.limitMs <= 500,
    gen: (c, r) => ({ limitMs: rnd(r, 21) }),
    run: (c, a) => {
      const io = ioOf(c.s);
      io.lowLatencyLimitMs = Math.round(Number(a.limitMs) * 10) / 10;
      io.lowLatencyActive = a.active == null ? (io.lowLatencyLimitMs > 0 ? 1 : 0) : (a.active ? 1 : 0);
      return [O.set(['io'], io)];
    },
  },
  {
    id: 'io.hwInsert.set',
    args: { sendBus: 'int', returnBus: 'int', latencySamples: 'int?', calibrated: 'bool|int?' },
    label: 'HARDWARE INSERT PING',
    short: 'HW PING',
    noIcon: 'a button',
    tip: 'Store external hardware insert send/return buses and ping-calibrated PDC latency',
    when: (c, a) => Number.isInteger(a.sendBus) && Number.isInteger(a.returnBus),
    gen: (c, r) => ({ sendBus: rnd(r, 4) - 1, returnBus: rnd(r, 4) - 1, latencySamples: rnd(r, 4096), calibrated: rnd(r, 2) }),
    run: (c, a) => {
      const io = ioOf(c.s);
      io.hwInsert = {
        sendBus: clamp(a.sendBus, -1, MAX_BUSES - 1),
        returnBus: clamp(a.returnBus, -1, MAX_BUSES - 1),
        latencySamples: clamp(Math.round(a.latencySamples || 0), 0, 65535),
        calibrated: a.calibrated ? 1 : 0,
      };
      return [O.set(['io'], io)];
    },
  },
  {
    id: 'io.midi.set',
    args: { portId: 'str', name: 'str?', isInput: 'bool|int?', enabled: 'bool|int?', clock: 'bool|int?', sync: 'bool|int?', mpe: 'bool|int?', channel: 'int?', offsetMs: 'int?' },
    label: 'MIDI ROUTE',
    short: 'MIDI',
    noIcon: 'a toggle',
    tip: 'Configure MIDI port enable, Clock, Sync, MPE, channel, and timing offset',
    when: (c, a) => !!String(a.portId || '').trim(),
    gen: (c, r) => ({ portId: 'port-' + rnd(r, 3), clock: rnd(r, 2), mpe: rnd(r, 2), channel: rnd(r, 17) }),
    run: (c, a) => {
      const io = ioOf(c.s);
      const id = String(a.portId);
      let entry = io.midiPorts.find(p => p.portId === id);
      if (!entry) {
        entry = { portId: id, name: String(a.name || id).slice(0, 64), isInput: a.isInput === 0 || a.isInput === false ? 0 : 1, enabled: 1, clock: 0, sync: 0, mpe: 0, channel: 0, offsetMs: 0 };
        io.midiPorts.push(entry);
      }
      if (a.name != null) entry.name = String(a.name).slice(0, 64);
      if (a.enabled != null) entry.enabled = a.enabled ? 1 : 0;
      if (a.clock != null) entry.clock = a.clock ? 1 : 0;
      if (a.sync != null) entry.sync = a.sync ? 1 : 0;
      if (a.mpe != null) entry.mpe = a.mpe ? 1 : 0;
      if (a.channel != null) entry.channel = clamp(a.channel | 0, 0, 16);
      if (a.offsetMs != null) entry.offsetMs = clamp(Math.round(a.offsetMs), -500, 500);
      return [O.set(['io'], io)];
    },
  },
]);

// ---- hosted plug-ins (docs/PLUGIN-HOSTING.md). The song says what is wanted of each: which, how it is set, what its knobs
// are. How it is (open, crashed, not on this Mac) is this machine's, in M.host.health, and never the song's.
// Where hosting is off a song that came with plug-ins keeps them as they are, and none of these does anything
const onlyHosting = (/** @type {any} */ c) => ({
  ...c,
  when: (/** @type {any} */ x, /** @type {any} */ a) => M.hosting && c.when(x, a),
  whyNot: (/** @type {any} */ x, /** @type {any} */ a) => M.hosting ? c.whyNot(x, a) : 'This version does not open other makers\' plug-ins',
});
C.defs('global', [
  {
    id: 'plugin.load',
    args: { t: 'int', slot: 'int?', plugin: 'obj' },
    label: 'LOAD PLUGIN',
    short: 'PLUGIN',
    noIcon: 'a button',
    tip: 'Put a VST3, Audio Unit or CLAP plug-in on a track',
    when: (c, a) => !cannotLoad(c.s, a),
    whyNot: (c, a) => cannotLoad(c.s, a),
    gen: (c, r) => { const t = rnd(r, c.s.tracks.length); return { t, slot: rnd(r, 4), plugin: { id: 'walk.' + rnd(r, 9), name: 'WALK' } }; },
    run: (c, a) => {
      const list = pluginsOf(c.s, a.t), slot = a.slot ?? placeFor(list, a.plugin), p = a.plugin;
      const format = String(p.format || 'CLAP').toUpperCase();
      const entry = {
        slot,
        pluginId: String(p.pluginId || p.id).slice(0, 128),
        name: String(p.name || p.pluginId || 'Plugin').slice(0, 64),
        vendor: String(p.vendor || '').slice(0, 64),
        bundlePath: String(p.bundlePath || '').slice(0, 256),
        format: ['CLAP', 'AU', 'VST3', 'NONE'].includes(format) ? format : 'CLAP',
        isInstrument: p.isInstrument ? 1 : 0,
        bypass: 0,
        latencySamples: clamp(Math.round(p.latencySamples || 0), 0, 65535),
        key: -1,
        keyPad: -1,
        stateRef: isRef(p.stateRef) ? p.stateRef : '',
        params: [],
        macros: Array.from({ length: 8 }, (_, i) => clamp(Number(p.macros?.[i] ?? 0.5) || 0, 0, 1)),
        macroNames: Array.from({ length: 8 }, (_, i) => String(p.macroNames?.[i] || 'Macro ' + (i + 1)).slice(0, 32)),
        macroMap: [],
      };
      const was = list.find(x => x.slot === slot);
      const next = list.filter(x => x !== was).concat([entry]).sort((x, y) => x.slot - y.slot);
      // (an instrument is what its track sounds like, so the track is called by it, as with a sound of ours)
      return [O.set(['tracks', a.t, 'extPlugins'], next), ...(entry.isInstrument ? [O.set(['tracks', a.t, 'name'], entry.name.toUpperCase().slice(0, 24))] : []),
        ...(was && was.pluginId !== entry.pluginId ? dropLanes(c.s, { t: a.t, slot }) : [])];
    },
  },
  {
    id: 'plugin.param',
    args: { t: 'int', slot: 'int', id: 'int', value: 'num', name: 'str?' },
    label: 'PLUGIN SETTING',
    short: 'SETTING',
    noIcon: 'a knob',
    tip: 'Turn one of a plug-in\'s own settings, by its number',
    when: (c, a) => !!pluginAt(c.s, a) && isParam(a.id) && Number.isFinite(a.value) && roomFor(pluginAt(c.s, a), a.id),
    whyNot: (c, a) => !pluginAt(c.s, a) ? NONE : roomFor(pluginAt(c.s, a), a.id) ? 'A setting has a number, and a value from 0 to 1' : 'A plug-in keeps ' + PARAMS_MAX + ' settings of its own at most: keep the rest in its window',
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, id: rnd(r, 9), value: rnd(r, 11) / 10 }; },
    run: (c, a) => change(c.s, a, p => {
      const was = (p.params || []).find((/** @type {any} */ q) => q.id === a.id), name = a.name ?? was?.name;
      const next = { id: a.id, value: clamp(a.value, 0, 1), ...(name ? { name: String(name).slice(0, 64) } : {}) };
      p.params = was ? p.params.map((/** @type {any} */ q) => q === was ? next : q) : (p.params || []).concat([next]);
      macrosAt(p, a.id, next.value);
    }),
  },
  {
    id: 'plugin.macro',
    args: { t: 'int', slot: 'int', index: 'int', value: 'num' },
    label: 'PLUGIN MACRO',
    short: 'MACRO',
    noIcon: 'a knob',
    tip: 'Set one of the 8 macro knobs of a plug-in',
    when: (c, a) => !!pluginAt(c.s, a) && a.index >= 0 && a.index < 8 && Number.isFinite(a.value),
    whyNot: (c, a) => pluginAt(c.s, a) ? 'A macro is 0 to 7, and its value 0 to 1' : NONE,
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, index: rnd(r, 8), value: rnd(r, 11) / 10 }; },
    run: (c, a) => change(c.s, a, p => turnMacro(p, a.index, a.value)),
  },
  {
    id: 'plugin.macroMap',
    args: { t: 'int', slot: 'int', index: 'int', id: 'int?', name: 'str?', lo: 'num?', hi: 'num?', value: 'num?' },
    label: 'WHAT A MACRO TURNS',
    short: 'MACRO TO',
    noIcon: 'a choice',
    tip: 'The setting a macro knob turns, and how far it goes. The setting goes to where the knob is, or the knob to value. Without a setting it turns nothing',
    when: (c, a) => !!pluginAt(c.s, a) && a.index >= 0 && a.index < 8 && (a.id == null || isParam(a.id)),
    whyNot: (c, a) => pluginAt(c.s, a) ? 'A macro is 0 to 7, and a setting goes by its number' : NONE,
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, index: rnd(r, 8), ...(rnd(r, 3) ? { id: rnd(r, 9), lo: 0, hi: rnd(r, 11) / 10 } : {}) }; },
    run: (c, a) => change(c.s, a, p => {
      const map = Array.from({ length: 8 }, (_, i) => p.macroMap?.[i] ?? null);
      map[a.index] = a.id == null ? null : { paramId: a.id, name: String(a.name || '').slice(0, 64), lo: clamp(a.lo ?? 0, 0, 1), hi: clamp(a.hi ?? 1, 0, 1) };
      p.macroMap = map;
      if (a.id != null) turnMacro(p, a.index, Number.isFinite(a.value) ? a.value : p.macros?.[a.index] ?? 0.5);
      if (a.name) p.macroNames = Array.from({ length: 8 }, (_, i) => i === a.index ? String(a.name).slice(0, 32) : p.macroNames?.[i] ?? '');
    }),
  },
  {
    id: 'plugin.key',
    args: { t: 'int', slot: 'int', key: 'int', pad: 'int?' },
    label: 'PLUGIN KEY',
    short: 'KEY',
    icon: 'mixSidechain',
    tip: 'The track a plug-in listens to beside its own: its side chain. -1 is none',
    when: (c, a) => !!pluginAt(c.s, a) && a.key !== a.t && (a.key === -1 || trackOk(c.s, a.key)),
    whyNot: (c, a) => pluginAt(c.s, a) ? 'Choose another track of the song, or -1 for none' : NONE,
    gen: (c, r) => { const a = pickPlugin(c, r), key = rnd(r, c.s.tracks.length + 1) - 1; return a && key !== a.t ? { ...a, key } : null; },
    run: (c, a) => change(c.s, a, p => { p.key = a.key; p.keyPad = a.key >= 0 && c.s.tracks[a.key].mode === 3 ? clamp(a.pad ?? -1, -1, 15) : -1; }),
  },
  {
    id: 'plugin.bypass',
    args: { t: 'int', slot: 'int', value: 'bool|int?' },
    label: 'BYPASS PLUGIN',
    short: 'BYPASS',
    noIcon: 'a toggle',
    tip: 'Turn a plug-in off, or on again',
    when: (c, a) => !!pluginAt(c.s, a),
    whyNot: () => NONE,
    on: (c, a) => !!pluginAt(c.s, a)?.bypass,
    gen: (c, r) => pickPlugin(c, r),
    run: (c, a) => change(c.s, a, p => { p.bypass = (a.value ?? !p.bypass) ? 1 : 0; }),
  },
  {
    id: 'plugin.state',
    args: { t: 'int', slot: 'int', stateRef: 'str', macros: 'obj?', keep: 'list?' },
    label: 'PLUGIN SOUND',
    short: 'SOUND',
    noIcon: 'a field',
    tip: 'Everything a plug-in is set to, by the name its state is kept under. Its own window gives this; none is as it opens',
    when: (c, a) => !!pluginAt(c.s, a) && (a.stateRef === '' || isRef(a.stateRef)),
    whyNot: (c, a) => pluginAt(c.s, a) ? 'A state goes by its name, sha256: and 64 digits' : NONE,
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, stateRef: rnd(r, 2) ? 'sha256:' + String(rnd(r, 9)).repeat(64) : '' }; },
    run: (c, a) => change(c.s, a, p => { // (the state has what was set by hand in it, but for keep: settings turned since; a macro goes along with the setting it turns)
      p.stateRef = a.stateRef;
      p.params = (p.params || []).filter((/** @type {any} */ q) => a.keep?.includes(q.id));
      if (a.macros) p.macros = Array.from({ length: 8 }, (_, i) => Number.isFinite(a.macros[i]) ? clamp(a.macros[i], 0, 1) : p.macros?.[i] ?? 0.5);
    }),
  },
  {
    id: 'plugin.remove',
    args: { t: 'int', slot: 'int' },
    label: 'REMOVE PLUGIN',
    short: 'REMOVE',
    noIcon: 'a button',
    tip: 'Take a plug-in off its track, with the lines of automation that move it',
    when: (c, a) => !!pluginAt(c.s, a),
    whyNot: () => NONE,
    gen: (c, r) => pickPlugin(c, r),
    run: (c, a) => [O.set(['tracks', a.t, 'extPlugins'], pluginsOf(c.s, a.t).filter(x => x.slot !== a.slot)), ...dropLanes(c.s, a)],
  },
  {
    id: 'plugin.scan',
    args: {},
    label: 'FIND PLUGINS',
    short: 'SCAN',
    noIcon: 'a button',
    tip: 'Look through the folders of VST3, Audio Unit and CLAP plug-ins on this Mac again. None is opened',
    when: () => hosted(),
    whyNot: () => APP,
    gen: () => null,
    run: () => {
      Host.say('Looking for the plug-ins on this Mac');
      void M.host.scanPlugins().then((/** @type {any[]} */ l) => Host.say(l.length ? l.length + ' plug-ins found. They are in the library' : 'No plug-ins were found on this Mac'));
    },
  },
  {
    id: 'plugin.reload',
    args: { t: 'int', slot: 'int' },
    label: 'RELOAD PLUGIN',
    short: 'RELOAD',
    noIcon: 'a button',
    tip: 'Open a plug-in again after it crashed, as it was last set',
    when: (c, a) => hosted() && !!pluginAt(c.s, a),
    whyNot: (c, a) => hosted() ? pluginAt(c.s, a) ? '' : NONE : APP,
    gen: () => null,
    run: (c, a) => { M.host.reloadPlugin('t' + a.t + '.p' + a.slot); },
  },
].map(onlyHosting));

// What is done in a plug-in's own window comes back as a state for the song: a step of undo like any other. It is taken only
// where it belongs: in the song it was done to (before: what that had when it was, or may have by now), at the same plug-in
const takeStates = (/** @type {{ t: number, slot: number, pluginId: string, serial: number, song: string, before: string[], stateRef: string, macros?: { index: number, value: number, was?: number }[], params?: [number, number, number][] }[]} */ states) => {
  // The page may be ahead of the app: a setting or a macro turned since the state was taken is not in it. params is what the app had of
  // them, [id, value, 1 if it was turned after]; was, where it had a macro
  const near = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b) < 1e-5;
  const newer = (/** @type {any} */ x, /** @type {any} */ p) => !x.params ? [] : (p.params || []).filter((/** @type {any} */ q) => {
    const had = x.params.find((/** @type {any} */ y) => y[0] === q.id);
    return !had || had[2] || !near(had[1], q.value);
  }).map((/** @type {any} */ q) => q.id);
  const turned = (/** @type {any} */ m, /** @type {any} */ p) => m.was != null && !near(m.was, p.macros?.[m.index] ?? 0.5);
  // (where a line of automation has a macro, or its setting, it is not where a hand put it)
  const lined = (/** @type {any} */ x, /** @type {any} */ p, /** @type {number} */ i) => (M.song.automation || []).some((/** @type {any} */ l) => l.target.track === x.t
    && [x.slot + ':macro:' + i, x.slot + ':' + p.macroMap?.[i]?.paramId].includes(String(l.target.param).replace('plugin:', '')));
  return states.map(x => {
    const p = pluginAt(M.song, x), its = p && p.pluginId === x.pluginId && x.song === String(M.song.id || '');
    const ref = p?.stateRef || '';
    if (its && x.before.includes(ref)) {
      const keep = newer(x, p), macros = (x.macros || []).filter(m => !lined(x, p, m.index) && !turned(m, p));
      // (it may be back at the very state that the song names: then only what the song still has over that goes)
      const over = (p.params || []).length > keep.length || macros.some(m => !near(m.value, p.macros?.[m.index] ?? 0.5));
      if (ref !== x.stateRef || over) C.exec('plugin.state', { t: x.t, slot: x.slot, stateRef: x.stateRef, keep, macros: Object.fromEntries(macros.map(m => [m.index, m.value])) });
    }
    return { t: x.t, slot: x.slot, serial: x.serial, stateRef: x.stateRef, ok: !!its && pluginAt(M.song, x)?.stateRef === x.stateRef };
  });
};
if (M.host) {
  M.host.onStates = takeStates;
  window.S88Doc.listeners.push((/** @type {string} */ why, /** @type {any[]} */ ops) => { void M.host.seek(M.song, why === 'load' || !!ops?.some(x => !x.path.length)); });
}
})();
