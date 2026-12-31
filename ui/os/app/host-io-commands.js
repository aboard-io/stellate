// STELLATE 88 core: undoable commands for multi-bus I/O Patchbay routing, Low Latency Mode,
// hardware insert ping calibration, MIDI/MPE routing, and hosted external plugins (CLAP/AU/VST3).
// Pure core module (no DOM). Registered in ui/os/packages.json under "app".
(function () {
'use strict';
const C = window.S88C, O = window.S88Ops;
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
// Effect descriptors live on their insert. Instruments have no incoming audio.
/** @param {Track} tr @returns {ExtPlugin[]} */
const plugins = tr => [
  ...clone(tr.extPlugins || []),
  ...(tr.inserts || []).flatMap((/** @type {Insert} */ x, /** @type {number} */ slot) =>
    x?.ext ? [{...x.ext,slot,bypass:x.on===0?1:0}] : [])
];
/** A native slot can hold an instrument or an effect, never both.
 * @param {Track} tr @param {CommandArgs} a */
function pluginSlot(tr,a) {
  if (a.slot!=null) return a.slot;
  if (a.plugin.isInstrument) return 0;
  const used=new Set((tr.extPlugins||[]).map((/** @type {ExtPlugin} */ p)=>p.slot));
  for (let i=0;i<15;i++) {
    const x=tr.inserts?.[i];
    if (!used.has(i) && (!x || x.type==='OFF')) return i;
  }
  return -1;
}
/** @param {Track} tr @param {number} t @param {ExtPlugin} item @param {number} [cell] */
function savePlugin(tr,t,item,cell) {
  const {slot,bypass,...ext}=item;
  const M=window.S88;
  if (item.isInstrument) {
    const list=(tr.extPlugins||[]).filter((/** @type {ExtPlugin} */ x)=>!x.isInstrument && x.slot!==slot);
    return [O.set(['tracks',t,'extPlugins'],[...list,item])];
  }
  const grid=M.gridOf(tr);
  const old=grid.inserts[slot];
  if (old?.ext) return [O.set(['tracks',t,'inserts',slot],{...old,ext,on:bypass?0:1})];
  if (old && old.type!=='OFF') return [];
  while (grid.inserts.length<slot) grid.inserts.push(M.insert({type:'OFF'}));
  grid.inserts[slot]={...M.insert({type:'EXT HW'}),ext,cell};
  if (cell!=null && cell%5 && grid.inserts.some(x=>x.cell===cell-1))
    grid.joins.push({from:cell-1,to:cell,kind:'all',level:100,split:50});
  const placed=M.gridOf(grid);
  if (M.gridError(placed)) return [];
  return [O.set(['tracks',t,'inserts'],placed.inserts),O.set(['tracks',t,'joins'],placed.joins)];
}
const pickPlugin = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => {
  const l = c.s.tracks.flatMap((/** @type {Track} */ tr, /** @type {number} */ t) => plugins(tr).map((/** @type {ExtPlugin} */ p) => ({ t, slot: p.slot })));
  return l.length ? (l[rnd(r, l.length)] ?? null) : null;
};

// Loaded sessions can have an instrument and an effect with the same number.
// A command without a role keeps the original instrument-first lookup.
const slotArgs = { t: 'int', slot: 'int', isInstrument: 'bool|int?' };
/** @param {Track} tr @param {CommandArgs} a */
const pluginAt = (tr, a) => plugins(tr).find(p => p.slot === a.slot &&
  (a.isInstrument == null || !!p.isInstrument === !!a.isInstrument));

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
      const next = a.value == null ? (c.s.tracks[a.t]?.arm ? 0 : 1) : (a.value ? 1 : 0);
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
    run: (_c, a) => [O.set(['tracks', a.t, 'monitor'], String(a.value).toUpperCase())],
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
    run: (_c, a) => [O.set(['tracks', a.t, 'inputBus'], a.value)],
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
    run: (_c, a) => [O.set(['tracks', a.t, 'outputBus'], a.value)],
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
      const prev = c.s.tracks[a.t]?.cueSend;
      const cur = Array.isArray(prev) ? prev.slice(0, 2) : [0, 0];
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
    when: (_c, a) => (a.dir === 'in' || a.dir === 'out') && !!String(a.name || '').trim(),
    gen: (c, r) => { const d = pickDir(c, r); return d.list.length < MAX_BUSES ? { dir: d.dir, name: 'Bus ' + (d.list.length + 1), width: 1 + rnd(r, 2) } : null; },
    run: (c, a) => {
      const io = ioOf(c.s), key = a.dir === 'in' ? 'inputBuses' : 'outputBuses';
      const list = io[key];
      if (list.length >= MAX_BUSES) return [];
      const w = a.width === 1 ? 1 : 2;
      const usedMax = list.reduce((/** @type {number} */ m, /** @type {{ firstCh?: number; width?: number }} */ b) => Math.max(m, (b.firstCh | 0) + ((b.width | 0) || 2)), 0);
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
    when: (_c, a) => (a.dir === 'in' || a.dir === 'out') && Number.isInteger(a.index) && !!String(a.name || '').trim(),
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
    when: (_c, a) => (a.dir === 'in' || a.dir === 'out') && Number.isInteger(a.index) && a.index > 0,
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
    when: (_c, a) => Number.isFinite(a.limitMs) && a.limitMs >= 0 && a.limitMs <= 500,
    gen: (_c, r) => ({ limitMs: rnd(r, 21) }),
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
    when: (_c, a) => Number.isInteger(a.sendBus) && Number.isInteger(a.returnBus),
    gen: (_c, r) => ({ sendBus: rnd(r, 4) - 1, returnBus: rnd(r, 4) - 1, latencySamples: rnd(r, 4096), calibrated: rnd(r, 2) }),
    run: (c, a) => {
      const io = ioOf(c.s);
      io.hwInsert = {
        sendBus: clamp(a.sendBus, -1, MAX_BUSES - 1),
        returnBus: clamp(a.returnBus, -1, MAX_BUSES - 1),
        latencySamples: clamp(Math.round(a.latencySamples || 0), 0, 65535),
        calibrated: a.calibrated ? 1 : 0,
      };
      // The patchbay owns one send/return pair. Follow a new ping
      // on existing hardware tiles in the same undo step.
      const ops=[O.set(['io'],io)], hw=io.hwInsert;
      window.S88Schema.forEachInsertChain(c.s,(path,list)=>{
        list.forEach((x,i)=>{
          if (x.type==='EXT HW' && !x.ext)
            ops.push(O.set([...path,i],{...x,extHwSend:hw.sendBus,
              extHwRet:hw.returnBus,extHwLat:hw.latencySamples}));
        });
      });
      return ops;
    },
  },
  {
    id: 'io.midi.set',
    args: { portId: 'str', name: 'str?', isInput: 'bool|int?', enabled: 'bool|int?', clock: 'bool|int?', sync: 'bool|int?', mpe: 'bool|int?', channel: 'int?', offsetMs: 'int?' },
    label: 'MIDI ROUTE',
    short: 'MIDI',
    noIcon: 'a toggle',
    tip: 'Configure MIDI port enable, Clock, Sync, MPE, channel, and timing offset',
    when: (_c, a) => !!String(a.portId || '').trim(),
    gen: (_c, r) => ({ portId: 'port-' + rnd(r, 3), clock: rnd(r, 2), mpe: rnd(r, 2), channel: rnd(r, 17) }),
    run: (c, a) => {
      const io = ioOf(c.s);
      const id = String(a.portId);
      let entry = io.midiPorts.find((/** @type {{ portId: string }} */ p) => p.portId === id);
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
  {
    id: 'plugin.scan',
    args: { dirs: 'list?' },
    label: 'SCAN PLUGINS',
    short: 'SCAN',
    noIcon: 'a button',
    tip: 'Trigger out-of-process VST3/AU/CLAP scan and refresh registry cache',
    when: () => true,
    gen: () => null,
    run: (_c, a) => {
      const M = window.S88;
      if (M && M.host && typeof M.host.scanPlugins === 'function') {
        void Promise.resolve(M.host.scanPlugins(Array.isArray(a.dirs) ? a.dirs : [])).then(() => {
          void window.S88App?.shelves?.again?.();
        });
      }
      return [];
    },
  },
  {
    id: 'plugin.load',
    args: { t: 'int', slot: 'int?', cell: 'int?', role: 'str?', plugin: 'obj' },
    label: 'LOAD PLUGIN',
    short: 'PLUGIN',
    noIcon: 'a button',
    tip: 'Mount a CLAP, AU, or VST3 plugin descriptor on a track slot',
    when: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr || !a.plugin || typeof a.plugin !== 'object') return false;
      const isInst = a.role ? String(a.role).toLowerCase() === 'instrument' : !!a.plugin.isInstrument;
      const slot = pluginSlot(tr, { ...a, plugin: { ...a.plugin, isInstrument: isInst } });
      const x = tr.inserts?.[slot];
      if (isInst)
        return a.cell == null && slot >= 0 && slot < 4;
      if (tr.extPlugins?.some((/** @type {ExtPlugin} */ p) => p.slot === slot)) return false;
      return slot >= 0 && slot < 15 && (!x || x.type === 'OFF' || !!x.ext) &&
        (a.cell == null || a.cell >= 0 && a.cell < 15 && !tr.inserts?.some((/** @type {Insert} */ y) => y.cell === a.cell));
    },
    whyNot: () => 'Choose an empty place for the hosted effect.',
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), slot: rnd(r, 4), plugin: { id: 'walk.' + rnd(r, 9), name: 'WALK' } }),
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const p = a.plugin;
      const isInst = a.role ? String(a.role).toLowerCase() === 'instrument' : !!p.isInstrument;
      const slot = pluginSlot(tr, { ...a, plugin: { ...p, isInstrument: isInst } });
      const entry = {
        slot,
        pluginId: String(p.pluginId || p.id || '').slice(0, 128),
        name: String(p.name || p.pluginId || 'Plugin').slice(0, 64),
        vendor: String(p.vendor || '').slice(0, 64),
        bundlePath: String(p.bundlePath || '').slice(0, 256),
        ...(typeof p.fileOrIdentifier === 'string' && p.fileOrIdentifier ? { fileOrIdentifier: p.fileOrIdentifier.slice(0, 256) } : {}),
        ...(Number.isInteger(p.uniqueId) && p.uniqueId !== 0 ? { uniqueId: p.uniqueId } : {}),
        ...(Number.isInteger(p.deprecatedUid) && p.deprecatedUid !== 0 ? { deprecatedUid: p.deprecatedUid } : {}),
        format: ['CLAP', 'AU', 'VST3', 'NONE'].includes(String(p.format || 'CLAP').toUpperCase()) ? String(p.format || 'CLAP').toUpperCase() : 'CLAP',
        isInstrument: isInst ? 1 : 0,
        bypass: 0,
        latencySamples: clamp(Math.round(p.latencySamples || 0), 0, 65535),
        macros: Array.isArray(p.macros) && p.macros.length ? p.macros.slice(0, 8).map((/** @type {unknown} */ v) => clamp(Number(v) || 0, 0, 1)) : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        macroNames: Array.isArray(p.macroNames) ? p.macroNames.slice(0, 8).map(String) : ['Macro 1', 'Macro 2', 'Macro 3', 'Macro 4', 'Macro 5', 'Macro 6', 'Macro 7', 'Macro 8'],
        ...(Array.isArray(p.macroMap) ? { macroMap: clone(p.macroMap.slice(0, 8)) } : {}),
        ...(typeof p.stateRef === 'string' && p.stateRef ? { stateRef: p.stateRef.slice(0, 96) } : {}),
        frozenMediaId: clamp(Math.round(p.frozenMediaId || 0), 0, 0x7FFFFFFF),
        frozenName: String(p.frozenName || '').slice(0, 64),
        ...(typeof p.frozenHash === 'string' && p.frozenHash ? { frozenHash: p.frozenHash.slice(0, 96) } : {}),
        preferFreeze: p.preferFreeze ? 1 : 0,
        state: ['Empty', 'Live', 'Frozen', 'Crashed', 'Loading', 'Missing'].includes(p.state) ? p.state : 'Live',
      };
      return savePlugin(tr, a.t, entry, a.cell);
    },
  },
  {
    id: 'plugin.param',
    args: { ...slotArgs, paramId: 'int', value: 'num', name: 'str?' },
    label: 'PLUGIN PARAM',
    short: 'PARAM',
    noIcon: 'a knob',
    tip: 'Set a hosted plugin parameter (0..1) keyed by stable ParamID, coalesced per gesture',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot) && Number.isInteger(a.paramId) && a.paramId >= 0 && Number.isFinite(a.value),
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, paramId: rnd(r, 4), value: rnd(r, 11) / 10 }; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      /** @type {Record<string, number>} */
      const params = item.params && typeof item.params === 'object' ? { ...item.params } : {};
      params[String(a.paramId)] = clamp(Number(a.value), 0, 1);
      item.params = params;
      return savePlugin(tr, a.t, item);
    },
  },
  {
    id: 'plugin.macro',
    args: { ...slotArgs, index: 'int', value: 'num' },
    label: 'PLUGIN MACRO',
    short: 'MACRO',
    noIcon: 'a knob',
    tip: 'Set one of the 8 learnable macro knobs on a hosted plugin',
    when: (c, a) => trackOk(c.s, a.t) && a.index >= 0 && a.index < 8 && Number.isFinite(a.value),
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, index: rnd(r, 8), value: rnd(r, 11) / 10 }; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      const macros = Array.isArray(item.macros) ? item.macros.slice(0, 8) : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
      while (macros.length < 8) macros.push(0.5);
      macros[a.index] = clamp(Number(a.value), 0, 1);
      item.macros = macros;
      return savePlugin(tr, a.t, item);
    },
  },
  {
    id: 'plugin.macroMap',
    args: { ...slotArgs, index: 'int', paramId: 'int', name: 'str?', lo: 'num?', hi: 'num?' },
    label: 'MAP PLUGIN MACRO',
    short: 'MAP',
    noIcon: 'a knob',
    tip: 'Bind macro 0..7 to a stable plugin ParamID',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot) && a.index >= 0 && a.index < 8 && Number.isInteger(a.paramId) && a.paramId >= 0,
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, index: rnd(r, 8), paramId: rnd(r, 4), name: 'Cutoff' }; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      const map = Array.isArray(item.macroMap) ? item.macroMap.slice(0, 8) : Array(8).fill(null);
      while (map.length < 8) map.push(null);
      const names = Array.isArray(item.macroNames) ? item.macroNames.slice(0, 8) : Array.from({ length: 8 }, (_, i) => 'Macro ' + (i + 1));
      while (names.length < 8) names.push('Macro ' + (names.length + 1));
      const label = String(a.name || ('Param ' + a.paramId)).slice(0, 48);
      map[a.index] = {
        paramId: a.paramId,
        name: label,
        lo: a.lo == null ? 0 : clamp(Number(a.lo), 0, 1),
        hi: a.hi == null ? 1 : clamp(Number(a.hi), 0, 1),
      };
      names[a.index] = label.slice(0, 32);
      item.macroMap = map;
      item.macroNames = names;
      return savePlugin(tr, a.t, item);
    },
  },
  {
    id: 'plugin.freeze',
    args: { ...slotArgs, frozen: 'bool|int', frozenMediaId: 'int?', frozenHash: 'str?' },
    label: 'FREEZE PLUGIN FOR WEB',
    short: 'FREEZE',
    noIcon: 'a toggle',
    tip: 'Freeze or unfreeze a hosted plugin stem for portable Web/WASM playback',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot),
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, frozen: rnd(r, 2) }; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      const on = !!a.frozen;
      item.preferFreeze = on ? 1 : 0;
      if (a.frozenMediaId != null) item.frozenMediaId = clamp(Math.round(a.frozenMediaId), 0, 0x7FFFFFFF);
      if (typeof a.frozenHash === 'string') item.frozenHash = a.frozenHash.slice(0, 96);
      item.state = on ? 'Frozen' : 'Live';
      return savePlugin(tr, a.t, item);
    },
  },
  {
    id: 'plugin.bypass',
    args: { ...slotArgs, value: 'bool|int?' },
    label: 'BYPASS PLUGIN',
    short: 'BYPASS',
    noIcon: 'a toggle',
    tip: 'Bypass or enable a hosted plugin slot',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot),
    gen: (c, r) => pickPlugin(c, r),
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      item.bypass = a.value == null ? (item.bypass ? 0 : 1) : (a.value ? 1 : 0);
      return savePlugin(tr, a.t, item);
    },
  },
  {
    id: 'plugin.state',
    args: { ...slotArgs, state: 'str?', stateRef: 'str?', latencySamples: 'int?', frozenHash: 'str?' },
    label: 'PLUGIN STATUS',
    short: 'STATE',
    noIcon: 'status',
    tip: 'Update hosted plugin stateRef (undoable), latency, or runtime health (Live, Frozen, Crashed, Missing)',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot) && (a.state == null || ['Empty', 'Live', 'Frozen', 'Crashed', 'Loading', 'Missing'].includes(String(a.state))),
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, state: ['Live', 'Frozen', 'Missing'][rnd(r, 3)] ?? 'Live' }; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      if (a.state != null) item.state = String(a.state);
      if (typeof a.stateRef === 'string') item.stateRef = a.stateRef.slice(0, 96);
      if (typeof a.frozenHash === 'string') item.frozenHash = a.frozenHash.slice(0, 96);
      if (a.latencySamples != null) item.latencySamples = clamp(Math.round(a.latencySamples), 0, 65535);
      return savePlugin(tr, a.t, item);
    },
  },
  {
    id: 'plugin.window',
    args: { ...slotArgs, open: 'bool|int?' },
    label: 'PLUGIN WINDOW',
    short: 'WINDOW',
    noIcon: 'a button',
    tip: 'Open, focus, or close the floating native plugin editor window',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot),
    gen: () => null,
    run: (_c, a) => {
      const M = window.S88;
      const tr = _c.s.tracks[a.t];
      if (!tr) return [];
      const p = pluginAt(tr, a);
      if (!p) return [];
      const slotId = M.pluginAddress(a.t, p);
      if (M && M.host) {
        if (a.open === false || a.open === 0) void M.host.closeEditor?.(slotId);
        else void M.host.openEditor?.(slotId);
      }
      return [];
    },
  },
  {
    id: 'plugin.reload',
    args: slotArgs,
    label: 'RELOAD PLUGIN',
    short: 'RELOAD',
    noIcon: 'a button',
    tip: 'Respawn a crashed plugin worker and restore its saved stateRef',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot),
    gen: () => null,
    run: (_c, a) => {
      const M = window.S88;
      const tr = _c.s.tracks[a.t];
      if (!tr) return [];
      const p = pluginAt(tr, a);
      if (!p) return [];
      const slotId = M.pluginAddress(a.t, p);
      if (M && M.host && typeof M.host.reloadPlugin === 'function') {
        void M.host.reloadPlugin(slotId);
      }
      return [];
    },
  },
  {
    id: 'plugin.remove',
    args: slotArgs,
    label: 'REMOVE PLUGIN',
    short: 'REMOVE',
    noIcon: 'a button',
    tip: 'Remove a hosted plugin slot from the track',
    when: (c, a) => trackOk(c.s, a.t) && Number.isInteger(a.slot),
    gen: (c, r) => pickPlugin(c, r),
    run: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr) return [];
      const item = pluginAt(tr, a);
      if (!item) return [];
      if (!item.isInstrument && tr?.inserts?.[a.slot]?.ext) {
        const rm = C.get('insert.remove');
        return rm?.run ? rm.run(c, a) : [];
      }
      const list = tr?.extPlugins || [];
      const next = list.filter((/** @type {ExtPlugin} */ x) => x.slot !== a.slot);
      return next.length === list.length ? [] : [O.set(['tracks', a.t, 'extPlugins'], next)];
    },
  },
]);
})();
