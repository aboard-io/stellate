// STELLATE 88 core: undoable commands for multi-bus I/O Patchbay routing, Low Latency Mode,
// hardware insert ping calibration, MIDI/MPE routing, and hosted external plugins (CLAP/AU/VST3).
// Pure core module (no DOM). Registered in ui/os/packages.json under "app".
(function () {
'use strict';
const C = window.S88C, O = window.S88Ops, M = window.S88, Host = window.S88Host;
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

const SHA_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
];

/** Pure synchronous SHA-256 of UTF-8 text as 64 lowercase hex digits.
 * @param {string} text @returns {string} */
function sha256Text(text) {
  const bytes = new TextEncoder().encode(text);
  const len = bytes.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  const bitHi = Math.floor(len / 0x20000000);
  const bitLo = (len << 3) >>> 0;
  dv.setUint32(total - 8, bitHi, false);
  dv.setUint32(total - 4, bitLo, false);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (/** @type {number} */ x, /** @type {number} */ n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; ++i) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; ++i) {
      const s0 = rotr(w[i - 15] ?? 0, 7) ^ rotr(w[i - 15] ?? 0, 18) ^ ((w[i - 15] ?? 0) >>> 3);
      const s1 = rotr(w[i - 2] ?? 0, 17) ^ rotr(w[i - 2] ?? 0, 19) ^ ((w[i - 2] ?? 0) >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
    }
    let a = h[0] ?? 0, b = h[1] ?? 0, c = h[2] ?? 0, d = h[3] ?? 0;
    let e = h[4] ?? 0, f = h[5] ?? 0, g = h[6] ?? 0, hh = h[7] ?? 0;
    for (let i = 0; i < 64; ++i) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + (SHA_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = ((h[0] ?? 0) + a) >>> 0; h[1] = ((h[1] ?? 0) + b) >>> 0;
    h[2] = ((h[2] ?? 0) + c) >>> 0; h[3] = ((h[3] ?? 0) + d) >>> 0;
    h[4] = ((h[4] ?? 0) + e) >>> 0; h[5] = ((h[5] ?? 0) + f) >>> 0;
    h[6] = ((h[6] ?? 0) + g) >>> 0; h[7] = ((h[7] ?? 0) + hh) >>> 0;
  }
  return h.map(v => v.toString(16).padStart(8, '0')).join('');
}

/** Deterministic fingerprint of everything affecting a hosted plug-in slot's frozen stem.
 * @param {Song | null | undefined} song @param {number} t @param {S88PluginFreezeItem | null | undefined} item @returns {string} */
function pluginFreezeHash(song, t, item) {
  if (!song || !item) return '';
  const tr = song.tracks?.[t];
  const scenes = (song.scenes || []).map(sc => ({
    id: sc?.id ?? '',
    pat: Array.isArray(sc?.pats) ? (sc.pats[t] ?? -1) : -1,
  }));
  const auto = (song.automation || []).filter(l =>
    l && l.on !== 0 && l.on !== false && ((l.target?.track ?? 0) | 0) === t
  );
  const sortParams = (/** @type {Record<string, number> | undefined} */ p) =>
    p && typeof p === 'object' ? Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b))) : {};
  const slotObj = {
    slot: item.slot ?? 0,
    isInstrument: item.isInstrument ? 1 : 0,
    pluginId: item.pluginId || '',
    format: item.format || '',
    uniqueId: item.uniqueId || 0,
    bypass: item.bypass ? 1 : 0,
    stateRef: item.stateRef || '',
    params: sortParams(item.params),
    macros: Array.isArray(item.macros) ? item.macros.slice(0, 8) : [],
    macroMap: Array.isArray(item.macroMap) ? item.macroMap.slice(0, 8) : [],
  };
  let upstream = null;
  if (!item.isInstrument && tr) {
    const extInst = (tr.extPlugins || []).find(p => p && p.isInstrument);
    upstream = {
      patch: tr.patch ?? null,
      kit: tr.kit ?? null,
      clips: tr.clips ?? null,
      extInst: extInst ? {
        pluginId: extInst.pluginId || '',
        stateRef: extInst.stateRef || '',
        params: sortParams(extInst.params),
        macros: Array.isArray(extInst.macros) ? extInst.macros.slice(0, 8) : [],
        bypass: extInst.bypass ? 1 : 0,
      } : null,
      insertsBefore: (tr.inserts || []).slice(0, item.slot ?? 0).map(ins => ({
        type: ins?.type || 'OFF',
        on: ins?.on ?? 1,
        mix: ins?.mix ?? 100,
        p: ins?.p || [],
        ext: ins?.ext ? {
          pluginId: ins.ext.pluginId || '',
          stateRef: ins.ext.stateRef || '',
          params: sortParams(ins.ext.params),
          macros: Array.isArray(ins.ext.macros) ? ins.ext.macros.slice(0, 8) : [],
        } : null,
      })),
    };
  }
  const payload = {
    v: 1,
    bpm: song.bpm ?? 120,
    swing: song.swing ?? 50,
    key: song.key ?? 0,
    scale: song.scale ?? '',
    meter: song.meter ?? null,
    tempo: song.tempo ?? null,
    sections: song.sections || [],
    scenes,
    track: tr ? {
      mode: tr.mode ?? 0,
      transpose: Reflect.get(tr, 'transpose') ?? 0,
      octave: Reflect.get(tr, 'octave') ?? 0,
      arp: Reflect.get(tr, 'arp') ?? null,
      swing: Reflect.get(tr, 'swing') ?? null,
      patterns: tr.patterns || [],
    } : null,
    upstream,
    auto,
    slot: slotObj,
  };
  return 'sha256:' + sha256Text(JSON.stringify(payload));
}

/** True when a frozen plug-in slot has a recorded source hash that no longer matches its notes or settings.
 * @param {Song | null | undefined} song @param {number} t @param {S88PluginFreezeItem | null | undefined} item @returns {boolean} */
function isFreezeStale(song, t, item) {
  if (!song || !item) return false;
  if (!(item.preferFreeze || item.frozenMediaId || item.state === 'Frozen')) return false;
  if (typeof item.frozenHash !== 'string' || !item.frozenHash) return false;
  return pluginFreezeHash(song, t, item) !== item.frozenHash;
}

let pluginUidSeq = 1;
const nextPluginUid = () => 'p' + (window.S88?.newId ? window.S88.newId() : (Date.now().toString(36) + (pluginUidSeq++).toString(36)));

/** The live plug-ins' states, saved by the host and told to the song with no step of undo: for an edit that keeps a copy of the
 * descriptor. (One that only takes a plug-in out needs none: M.pluginsLeave.)
 * @returns {Promise<boolean>} */
async function capturePluginStates() {
  const M = window.S88;
  if (!M?.hosting || !M.host?.captureStates || !M.song) return false;
  return M.stampPluginStates(await M.host.captureStates());
}

if (window.S88) {
  window.S88.pluginFreezeHash = pluginFreezeHash;
  window.S88.isFreezeStale = isFreezeStale;
  window.S88.capturePluginStates = capturePluginStates;
}
Reflect.set(window, 'S88PluginFreeze', { hash: pluginFreezeHash, isStale: isFreezeStale });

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

const A = window.S88App, msg = window.S88L10n.t;
/** why the device cannot be set so, or '' @param {CommandArgs} a */
const deviceNo = a => {
  if (a.output == null && a.rate == null && a.buffer == null) return 'Say what to change: output, rate or buffer';
  if (M.plugin) return a.buffer != null && !(Number(a.buffer) > 0) ? 'In the app a buffer is a number of samples, such as 256' : '';
  return a.rate != null ? 'A browser chooses the sample rate itself' : a.buffer != null && !['AUTO', 'LIVE', 'SONGS'].includes(String(a.buffer).toUpperCase()) ? 'In a browser the buffer is AUTO, LIVE or SONGS' : '';
};
/** why there is no plug-in to do it to, or '' @param {CommandCtx} c @param {CommandArgs} a */
const pluginNo = (c, a) => !trackOk(c.s, a.t) ? 'There is no such track' : !pluginAt(/** @type {Track} */ (c.s.tracks[a.t]), a) ? 'There is no plug-in in that place' : '';
/** @param {CommandCtx} c @param {CommandArgs} a */ const pluginIn = (c, a) => !pluginNo(c, a);
/** the plug-ins that are being frozen, by where the host has them (M.pluginAddress) @type {Set<string>} */
A.freezing = new Set();
/** why it cannot be frozen, or '' @param {CommandCtx} c @param {CommandArgs} a */
const freezeNo = (c, a) => {
  const no = pluginNo(c, a); if (no || !a.frozen || a.frozenMediaId != null) return no;
  const item = /** @type {ExtPlugin} */ (pluginAt(/** @type {Track} */ (c.s.tracks[a.t]), a));
  return A.freezing.has(M.pluginAddress(a.t, item)) ? 'It is being frozen already' : !M.hosting && !item.frozenMediaId ? 'A plug-in is frozen in the app, where it runs. Here there is no recording of it' : '';
};
/** where a plug-in is now: by its uid, or, in a song from before there were any, still in its place @param {number} t @param {ExtPlugin} was */
const whereNow = (t, was) => {
  if (was.uid) return M.findPlugin(was.uid);
  const tr = M.song.tracks[t], p = tr && pluginAt(tr, was);
  return p && p.pluginId === was.pluginId ? { t, p, isInst: !!was.isInstrument, slot: was.slot } : null;
};
/** @param {Song} s @param {number} t @param {ExtPlugin} was @param {boolean} on @param {number} [media] @param {string} [hash] */
const frozenOps = (s, t, was, on, media, hash) => {
  const item = { ...was, preferFreeze: on ? 1 : 0, state: on ? 'Frozen' : 'Live' };
  if (media != null) item.frozenMediaId = clamp(Math.round(media), 0, 0x7FFFFFFF);
  if (typeof hash === 'string') item.frozenHash = hash.slice(0, 96);
  else if (on && (media != null || !item.frozenHash)) item.frozenHash = pluginFreezeHash(s, t, item);
  return savePlugin(/** @type {Track} */ (s.tracks[t]), t, item);
};
/** the host records what a plug-in plays, and the song has it @param {Song} song @param {number} t @param {ExtPlugin} was */
async function freeze(song, t, was) {
  const id = M.pluginAddress(t, was);
  A.freezing.add(id);
  try {
    const r = await M.host.freezeSlot(t, was.slot, !!was.isInstrument);
    if (r?.cancelled) { Host.say(msg('plugins-freeze-cancelled')); return 'cancelled'; }
    // (the song went on meanwhile: the plug-in may be elsewhere in it, or gone, and the recording with it)
    const now = r?.ok ? whereNow(t, was) : null;
    if (!r?.ok || !now) { Host.say(r?.error || msg('plugins-it-could-not-be-frozen')); return false; }
    const stateRef = r.stateRef || was.stateRef;
    // (what was frozen is the song as it was then: an edit since makes it out of date)
    const hash = pluginFreezeHash(song, t, { ...was, ...(stateRef ? { stateRef } : {}) }) || r.frozenHash;
    if (r.stateRef && now.p.uid && now.p.stateRef === was.stateRef) M.stampPluginStates({ refs: { [now.p.uid]: r.stateRef }, plugins: { [now.p.uid]: now.p.pluginId || '' }, errors: [] });
    const at = { t: now.t, slot: now.slot, isInstrument: now.isInst }, item = /** @type {ExtPlugin} */ (pluginAt(/** @type {Track} */ (M.song.tracks[at.t]), at));
    Host.say(msg('plugins-frozen-stem-active-for-web-playback'));
    return frozenOps(M.song, at.t, item, true, r.frozenMediaId, hash);
  } finally {
    A.freezing.delete(id);
  }
}

C.defs('global', [
  {
    id: 'io.track.arm', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length,
    args: { t: 'int', value: 'bool|int?', only: 'bool?' },
    label: 'ARM TRACK',
    short: 'ARM',
    noIcon: 'a toggle',
    tip: 'Arm or disarm a track for recording. With only, no other track stays armed',
    when: (c, a) => trackOk(c.s, a.t),
    on: (c, a) => !!c.s.tracks[a.t]?.arm,
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }),
    run: (c, a) => {
      const next = a.value == null ? (c.s.tracks[a.t]?.arm ? 0 : 1) : (a.value ? 1 : 0);
      const rest = a.only ? c.s.tracks.flatMap((tr, t) => t !== a.t && tr.arm ? [O.set(['tracks', t, 'arm'], 0)] : []) : [];
      return [...rest, O.set(['tracks', a.t, 'arm'], next)];
    },
  },
  {
    id: 'io.track.monitor', whyNot: (c, a) => trackOk(c.s, a.t) ? 'It is one of ' + MONITORS.join(', ') : 'The song has tracks 1 to ' + c.s.tracks.length,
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
    id: 'io.track.inputBus', whyNot: (c, a) => trackOk(c.s, a.t) ? 'There is no such connection' : 'The song has tracks 1 to ' + c.s.tracks.length,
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
    id: 'io.track.outputBus', whyNot: (c, a) => trackOk(c.s, a.t) ? 'There is no such connection' : 'The song has tracks 1 to ' + c.s.tracks.length,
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
    id: 'io.track.cueSend', whyNot: (c, a) => trackOk(c.s, a.t) ? 'There are two headphone mixes' : 'The song has tracks 1 to ' + c.s.tracks.length,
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
    id: 'io.bus.add', whyNot: 'Give it a name, for a way in or a way out',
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
    id: 'io.bus.rename', whyNot: 'Give it a name, for a way in or a way out',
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
    id: 'io.bus.remove', whyNot: 'The first connection stays. Choose another',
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
    id: 'io.lowLatency', whyNot: 'It is from 0 to 500 milliseconds',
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
    id: 'io.device', outside: 'it changes the sound of this machine', writes: [],
    args: { output: 'str?', rate: 'num?', buffer: 'int|str?' },
    label: 'SOUND DEVICE',
    short: 'DEVICE',
    noIcon: 'a choice',
    words: ['speakers', 'headphones', 'interface', 'sample rate', 'buffer size', 'latency'],
    tip: 'Where the sound goes out, how many samples a second, and how large its buffer is. It is this machine\'s, whatever song is open',
    when: (_c, a) => !deviceNo(a),
    whyNot: (_c, a) => deviceNo(a),
    noGen: 'It changes the sound of this machine',
    examples: [{ say: 'the sound of the system again', args: { output: '' } }, { say: 'a small buffer, in a browser', args: { buffer: 'LIVE' } }],
    run: async (_c, a) => {
      let id = a.output;
      if (id) {
        const all = (M.plugin ? await M.io.devices() : await Host.soundDevices())?.outputs || [];
        const found = all.find((/** @type {S88Device} */ d) => d.id === id) || all.find((/** @type {S88Device} */ d) => d.name && d.name.toLowerCase() === String(id).toLowerCase());
        if (!found) { Host.say('There is no output called ' + id + (all.some((/** @type {S88Device} */ d) => d.name) ? '. There are: ' + all.map((/** @type {S88Device} */ d) => d.name).filter(Boolean).join(', ') : '')); return false; }
        id = found.id;
      }
      if (M.plugin) {
        const r = await M.io.configure({ ...(id != null && { output: id }), ...(a.rate != null && { sampleRate: a.rate }), ...(a.buffer != null && { bufferSize: Number(a.buffer) }) });
        if (r?.ok === false) { Host.say(r.error || msg('io-could-not-switch-browser-output-device')); return false; }
        return true;
      }
      if (a.buffer != null && !Host.soundBuffer(String(a.buffer).toUpperCase(), A.playing())) { Host.say('The sound has not started. Play something first'); return false; }
      if (id == null) return true;
      const ok = await Host.soundOutput(id);
      Host.say(msg(ok ? 'io-output-device-updated' : 'io-could-not-switch-browser-output-device'));
      return ok;
    },
  },
  {
    id: 'io.hwInsert.set', whyNot: 'Choose where it goes out, and where it comes in',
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
    id: 'io.hwInsert.ping', outside: 'it measures a device that is plugged in',
    args: { sendBus: 'int?', returnBus: 'int?' },
    writes: ['io', 'tracks', 'buses', 'mix'],
    label: 'MEASURE OUTSIDE GEAR',
    short: 'MEASURE',
    noIcon: 'a button',
    tip: 'Send a click out to the gear and back, and keep how late it comes. Without the two buses, those of the song',
    gen: () => ({}),
    run: async (c, a) => {
      const io = ioOf(c.s), sendBus = a.sendBus ?? (io.hwInsert.sendBus >= 0 ? io.hwInsert.sendBus : Math.min(1, io.outputBuses.length - 1));
      const returnBus = a.returnBus ?? Math.max(0, io.hwInsert.returnBus);
      const heard = await M.io.pingHardware?.(sendBus, returnBus) || { ok: false }, samples = Math.max(0, Math.round(Number(heard.latencySamples || 0))), measured = !heard.simulated;
      if (heard.ok === false) { Host.say(heard.error || 'No click came back'); return false; }
      return C.exec('io.hwInsert.set', { sendBus, returnBus, latencySamples: samples, calibrated: measured }) === false ? false : { samples, measured };
    },
  },
  {
    id: 'io.midi.set', whyNot: 'Choose a MIDI port',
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
    id: 'plugin.scan', outside: 'it reads the folders where plug-ins are',
    args: { dirs: 'list?' },
    label: 'SCAN PLUGINS',
    short: 'SCAN',
    noIcon: 'a button',
    tip: 'Look for VST3, AU and CLAP plug-ins on this machine again, and list them in the library',
    noGen: 'It reads the disk',
    run: async (_c, a) => {
      await M.host?.scanPlugins?.(Array.isArray(a.dirs) ? a.dirs : []);
      await window.S88App?.shelves?.again?.();
      Host.say(msg('plugins-plugin-scan-complete'));
      return true;
    },
  },
  {
    id: 'plugin.trust', outside: 'it tells the host what it may load',
    args: { allow: 'bool', refs: 'list?' },
    label: 'LOAD SAVED PLUG-IN SETTINGS',
    short: 'TRUST',
    noIcon: 'a button',
    words: ['approve', 'allow', 'decline', 'saved state'],
    tip: (_c, a) => a.allow === false ? 'Leave out the settings of plug-ins that came with the song' : 'Let in the settings of plug-ins that came with a song of somebody else. They are kept out until then',
    when: (_c, a) => a.refs ? a.refs.length > 0 : !!M.pendingStateApproval?.size,
    whyNot: 'No settings of a plug-in wait to be let in',
    noGen: 'It needs a song with settings that wait',
    examples: [{ say: 'let in all that wait', args: { allow: true } }],
    run: async (_c, a) => {
      await M.approveOpenedStates?.(!!a.allow, a.refs);
      Host.say(msg(a.allow ? 'plugins-state-approved' : 'plugins-state-declined-note'));
      return true;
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
        uid: (typeof p.uid === 'string' && p.uid) ? p.uid.slice(0, 48) : nextPluginUid(),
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
    id: 'plugin.param', whyNot: (c, a) => trackOk(c.s, a.t) ? !pluginIn(c, a) ? 'There is no plug-in in that place' : 'The plug-in has no such setting' : 'The song has tracks 1 to ' + c.s.tracks.length,
    args: { ...slotArgs, paramId: 'int', value: 'num', name: 'str?' },
    label: 'PLUGIN PARAM',
    short: 'PARAM',
    noIcon: 'a knob',
    tip: 'Set a hosted plugin parameter (0..1) keyed by stable ParamID, coalesced per gesture',
    when: (c, a) => pluginIn(c, a) && Number.isInteger(a.slot) && Number.isInteger(a.paramId) && a.paramId >= 0 && Number.isFinite(a.value),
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
    id: 'plugin.macro', whyNot: (c, a) => trackOk(c.s, a.t) ? !pluginIn(c, a) ? 'There is no plug-in in that place' : 'There are knobs 1 to 8' : 'The song has tracks 1 to ' + c.s.tracks.length,
    args: { ...slotArgs, index: 'int', value: 'num' },
    label: 'PLUGIN MACRO',
    short: 'MACRO',
    noIcon: 'a knob',
    tip: 'Set one of the 8 learnable macro knobs on a hosted plugin',
    when: (c, a) => pluginIn(c, a) && a.index >= 0 && a.index < 8 && Number.isFinite(a.value),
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
    id: 'plugin.macroMap', whyNot: (c, a) => trackOk(c.s, a.t) ? !pluginIn(c, a) ? 'There is no plug-in in that place' : 'Choose one of the eight knobs, and a setting of the plug-in' : 'The song has tracks 1 to ' + c.s.tracks.length,
    args: { ...slotArgs, index: 'int', paramId: 'int', name: 'str?', lo: 'num?', hi: 'num?' },
    label: 'MAP PLUGIN MACRO',
    short: 'MAP',
    noIcon: 'a knob',
    tip: 'Bind macro 0..7 to a stable plugin ParamID',
    when: (c, a) => pluginIn(c, a) && Number.isInteger(a.slot) && a.index >= 0 && a.index < 8 && Number.isInteger(a.paramId) && a.paramId >= 0,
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
    id: 'plugin.freeze', outside: 'the host renders the plug-in',
    args: { ...slotArgs, frozen: 'bool|int', frozenMediaId: 'int?', frozenHash: 'str?' },
    label: 'FREEZE PLUGIN FOR WEB',
    short: 'FREEZE',
    noIcon: 'a toggle',
    tip: 'Make a recording of a plug-in, which plays where the plug-in is not, as in a browser. Not frozen, it plays live again, and a freeze that is being made stops',
    when: (c, a) => !freezeNo(c, a),
    whyNot: (c, a) => freezeNo(c, a),
    gen: (c, r) => { const a = pickPlugin(c, r); return a && { ...a, frozen: M.hosting ? 0 : rnd(r, 2), ...(!M.hosting && { frozenMediaId: 1 }) }; },
    examples: [{ say: 'the first plug-in of the first track', args: { t: 0, slot: 0, frozen: true } }],
    run: (c, a) => {
      const tr = /** @type {Track} */ (c.s.tracks[a.t]), item = /** @type {ExtPlugin} */ (pluginAt(tr, a));
      if (a.frozen && a.frozenMediaId == null && M.hosting) return freeze(c.s, a.t, item);
      if (!a.frozen && A.freezing.has(M.pluginAddress(a.t, item))) return Promise.resolve(M.host.cancelExport()).then(() => true);
      if (!a.frozen) Host.say(msg('plugins-switched-back-to-live-plugin'));
      return frozenOps(c.s, a.t, item, !!a.frozen, a.frozenMediaId, a.frozenHash);
    },
  },
  {
    id: 'plugin.bypass', whyNot: (c, a) => trackOk(c.s, a.t) ? !pluginIn(c, a) ? 'There is no plug-in in that place' : 'Choose a place on the track' : 'The song has tracks 1 to ' + c.s.tracks.length,
    args: { ...slotArgs, value: 'bool|int?' },
    label: 'BYPASS PLUGIN',
    short: 'BYPASS',
    noIcon: 'a toggle',
    tip: 'Bypass or enable a hosted plugin slot',
    when: (c, a) => pluginIn(c, a) && Number.isInteger(a.slot),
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
    id: 'plugin.state', whyNot: (c, a) => trackOk(c.s, a.t) ? !pluginIn(c, a) ? 'There is no plug-in in that place' : 'Choose a place on the track' : 'The song has tracks 1 to ' + c.s.tracks.length,
    args: { ...slotArgs, state: 'str?', stateRef: 'str?', latencySamples: 'int?', frozenHash: 'str?' },
    label: 'PLUGIN STATUS',
    short: 'STATE',
    noIcon: 'status',
    tip: 'Update hosted plugin stateRef (undoable), latency, or runtime health (Live, Frozen, Crashed, Missing)',
    when: (c, a) => pluginIn(c, a) && Number.isInteger(a.slot) && (a.state == null || ['Empty', 'Live', 'Frozen', 'Crashed', 'Loading', 'Missing'].includes(String(a.state))),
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
    id: 'plugin.window', outside: 'it opens a window of the plug-in',
    args: { ...slotArgs, open: 'bool|int?' },
    label: 'PLUGIN WINDOW',
    short: 'WINDOW',
    noIcon: 'a button',
    tip: 'Open, focus, or close the floating native plugin editor window',
    when: (c, a) => !pluginNo(c, a),
    whyNot: (c, a) => pluginNo(c, a),
    noGen: 'It opens a window',
    run: async (c, a) => {
      const slotId = M.pluginAddress(a.t, /** @type {ExtPlugin} */ (pluginAt(/** @type {Track} */ (c.s.tracks[a.t]), a)));
      const r = await (a.open === false || a.open === 0 ? M.host?.closeEditor?.(slotId) : M.host?.openEditor?.(slotId));
      if (r && r.ok === false || !M.host) { Host.say(r?.error || msg('plugins-floating-plugin-windows-run-in-the')); return false; }
      return true;
    },
  },
  {
    id: 'plugin.reload', outside: 'the host starts the plug-in again',
    args: slotArgs,
    label: 'RELOAD PLUGIN',
    short: 'RELOAD',
    noIcon: 'a button',
    tip: 'Start a plug-in again after a crash, with the settings it had. It is marked live, or still crashed',
    when: (c, a) => !pluginNo(c, a),
    whyNot: (c, a) => pluginNo(c, a),
    noGen: 'It starts a program',
    run: async (c, a) => {
      const was = /** @type {ExtPlugin} */ (pluginAt(/** @type {Track} */ (c.s.tracks[a.t]), a));
      const r = await M.host?.reloadPlugin?.(M.pluginAddress(a.t, was)), ok = !!r && r.ok !== false;
      Host.say(ok ? msg('plugins-plugin-reloaded') : r?.error || msg('plugins-reload-failed'));
      const now = whereNow(a.t, was);
      if (now) C.exec('plugin.state', { t: now.t, slot: now.slot, isInstrument: now.isInst, state: ok ? 'Live' : 'Crashed' });
      return ok;
    },
  },
  {
    id: 'plugin.remove', whyNot: (c, a) => trackOk(c.s, a.t) ? !pluginIn(c, a) ? 'There is no plug-in in that place' : 'Choose a place on the track' : 'The song has tracks 1 to ' + c.s.tracks.length,
    args: slotArgs,
    label: 'REMOVE PLUGIN',
    short: 'REMOVE',
    noIcon: 'a button',
    tip: 'Remove a hosted plugin slot from the track',
    when: (c, a) => pluginIn(c, a) && Number.isInteger(a.slot),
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
