// STELLATE 88 app: THE `track.instrument` COMMAND (build/PICK.md).
// Switches any track to any instrument entry (and optional sound index) from S88Instruments in one Undo step,
// keeping the track's notes (patterns), effects (inserts, joins), mixer settings, sends, and automation lanes
// whose targets still exist after the switch. No drawing, no DOM.
(function () {
'use strict';

const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const H = window.S88Hosts;
const A = window.S88App;
const Host = window.S88Host;
const msg = (/** @type {string} */ k) => window.S88L10n.t(k);

/** Track fields that track.instrument must NEVER overwrite (notes, effects, mixer, sends). */
const PRESERVED_TRACK_FIELDS = new Set([
  'patterns', 'inserts', 'joins', 'sends', 'sendPre',
  'level', 'pan', 'mute', 'solo', 'out', 'eq', 'width', 'depth', 'phase', 'place',
]);

/** Fallback voice engine definitions when ui/sound-kinds.js is not loaded (e.g. headless Node).
 * @type {Record<string, S88VoiceEngineDef>} */
const FALLBACK_VOICES = {
  'voices:vox-ml-alto': { id: 'voices:vox-ml-alto', name: 'VOX-ML alto', group: 'Neural', op: { engine: 4, voiceType: 2, style: 1, choir: 1 } },
  'voices:vox-ml-bass': { id: 'voices:vox-ml-bass', name: 'VOX-ML bass', group: 'Neural', op: { engine: 4, voiceType: 0, style: 1, choir: 1 } },
  'voices:vox-ml-choir': { id: 'voices:vox-ml-choir', name: 'VOX-ML choir', group: 'Neural', op: { engine: 4, voiceType: 2, style: 1, choir: 4 } },
  'voices:vox-ml-soprano': { id: 'voices:vox-ml-soprano', name: 'VOX-ML soprano', group: 'Neural', op: { engine: 4, voiceType: 3, style: 1, choir: 1 } },
  'voices:vox-ml-speech': { id: 'voices:vox-ml-speech', name: 'VOX-ML speech', group: 'Neural', op: { engine: 4, voiceType: 1, style: 9, choir: 1 } },
  'voices:vox-ml-tenor': { id: 'voices:vox-ml-tenor', name: 'VOX-ML tenor', group: 'Neural', op: { engine: 4, voiceType: 1, style: 1, choir: 1 } },
  'voices:sung-lyric': { id: 'voices:sung-lyric', name: 'Sung lyric', group: 'Sung', op: { engine: 5, voiceType: 1, style: 1, choir: 1 } },
  'voices:sung-choir': { id: 'voices:sung-choir', name: 'Sung choir', group: 'Sung', op: { engine: 5, voiceType: 2, style: 0, choir: 4 } },
  'voices:cube-vowel': { id: 'voices:cube-vowel', name: 'Cube vowel', group: 'Sung', op: { engine: 3, voiceType: 2, style: 0, choir: 2 } },
  'voices:klatt-speech': { id: 'voices:klatt-speech', name: 'Klatt speech', group: 'Speech', op: { engine: 0, voiceType: 1, style: 9, choir: 1 } },
  'voices:klatt-choir': { id: 'voices:klatt-choir', name: 'Klatt choir', group: 'Speech', op: { engine: 0, voiceType: 2, style: 0, choir: 4 } },
  'voices:tube-tract': { id: 'voices:tube-tract', name: 'Tube tract', group: 'Speech', op: { engine: 1, voiceType: 1, style: 0, choir: 1 } },
  'voices:fof-grains': { id: 'voices:fof-grains', name: 'FOF grains', group: 'Speech', op: { engine: 2, voiceType: 2, style: 0, choir: 2 } },
};

/** Safe access to S88Instruments without waking instrument-tree.js at boot.
 * @returns {S88InstrumentsApi | null} */
function catalog() {
  const later = window.S88Later;
  if (later && !later.ran('instrument-tree.js')) return null;
  return window.S88Instruments || null;
}

/** @param {string} s */
function normName(s) {
  return String(s || '').trim().toLowerCase();
}

/** @type {Map<string, object>} */
const hybridCache = new Map();
/** @type {Map<string, { id: string, kind: string, name: string, ref?: string | number }> | null} */
let libIndexCache = null;

/** Lazy lookup table for library.json items (only used when loading waves/recordings/gm/programs).
 * @param {string} id */
async function libItem(id) {
  if (window.S88Library && typeof window.S88Library.get === 'function') {
    const got = window.S88Library.get(id);
    if (got) return got;
  }
  if (!libIndexCache) {
    const raw = await window.S88L.fetchJSON('presets/library.json');
    libIndexCache = new Map();
    const items = (raw && typeof raw === 'object' && 'items' in raw && Array.isArray(raw.items)) ? raw.items : [];
    for (const it of items) {
      if (it && typeof it === 'object' && typeof it.id === 'string') {
        libIndexCache.set(it.id, it);
      }
    }
  }
  return libIndexCache.get(id) || null;
}

/** Build a clean single-operator patch.
 * @param {string} name @param {Partial<Operator>} opFields @returns {Patch} */
function plainPatch(name, opFields) {
  return M.patch({
    name: name.slice(0, 24),
    algo: 11,
    filter: 0,
    cut: 127,
    ops: [M.op(opFields)],
  });
}

/** Compile a surreal hybrid SPL file into a BUILT instrument object without mutating the song.
 * @param {string} hybridId @returns {Promise<object | null>} */
async function compileHybrid(hybridId) {
  const cached = hybridCache.get(hybridId);
  if (cached) return cached;
  const src = await window.S88L.fetchText('spl/instruments/hybrids/' + hybridId + '.spl');
  if (!src) return null;
  /** @type {object | null} */
  let captured = null;
  const libFn = A.splHost && A.splHost.lib;
  /** @type {SplHost} */
  const host = {
    song: () => M.song,
    here: () => ({}),
    ...(libFn ? { lib: libFn } : {}),
    has: (/** @type {string} */ id) => id === 'design.instrument',
    check: () => [],
    whyNot: () => '',
    exec: (/** @type {string} */ _id, /** @type {{ inst?: object }} */ args) => {
      if (args && args.inst && typeof args.inst === 'object') {
        captured = Object.assign({}, args.inst);
      }
    },
  };
  await window.S88Spl.run(src, host);
  if (captured) hybridCache.set(hybridId, captured);
  return captured;
}

/** Fetch an SPL library file for building a rack.
 * @param {string} name @returns {Promise<string | null>} */
async function rackLib(name) {
  return (await window.S88L.fetchText('spl/libraries/' + name + '.spl'))
    || (await window.S88L.fetchText('spl/libraries/modular/' + name + '.spl'));
}

/** Filter out any op that touches preserved track fields (notes, effects, mixer, sends).
 * @param {Op[]} ops @param {number} t @returns {Op[]} */
function stripPreserved(ops, t) {
  return ops.filter(op => {
    const p = op && op.path;
    if (!Array.isArray(p) || p[0] !== 'tracks' || p[1] !== t) return true;
    return !PRESERVED_TRACK_FIELDS.has(String(p[2]));
  });
}

// Engine indices describe every track, even where the current voice has no such control.
/** @param {Song} song @param {number} t @param {NonNullable<Song['automation']>[number]} lane */
function laneStillValid(song, t, lane) {
  const g = lane.target, tr = song.tracks[t];
  if (!tr || !g || g.module === 'master' || g.module === 'bus' || g.track !== t) return true;
  const id = g.param;
  if (id.startsWith('host:')) {
    const knob = H.knob(song, t, id.slice(5));
    return !!knob && !knob.why;
  }
  if (g.pad != null && g.pad >= 0 && (tr.mode !== 3 || !tr.kit?.[g.pad])) return false;
  const dest = window.S88Automation.goes(song, lane);
  if (!dest) return false;
  if (id.startsWith('model:') || g.pad != null && g.pad >= 0) return true;
  const path = dest.path || (typeof dest.index === 'number' ? M.PARAMS[dest.index]?.at : null);
  return !(path?.includes('patch') || ['grit', 'pitch', 'decay'].includes(id)) || plainVoice(tr);
}

/** @param {Track} tr */
function plainVoice(tr) {
  return tr.mode !== 3 && !tr.patch?.instrument && (!tr.host || tr.host.id === 'rack');
}

/** Resolve both kinds of MIDI Learn against the new track, never the live one.
 * @param {Song} preview @param {number} t @param {Track} old @param {Op[]} ops */
function followKnobs(preview, t, old, ops) {
  const tr = preview.tracks[t];
  if (!tr) return 0;
  let lost = 0;
  const knobs = Object.entries(old.midiKnobs || {}).filter(([, path]) => {
    if (path.startsWith('kit.') && tr.mode !== 3) return false;
    if (!plainVoice(tr) && /^(patch\.|env:|decay$)/.test(path) && !path.startsWith('patch.instrument.controls.')) return false;
    return !!A.knobAt('tracks.' + t + '.' + path, preview);
  });
  lost += Object.keys(old.midiKnobs || {}).length - knobs.length;
  if (lost) ops.push(O.set(['tracks', t, 'midiKnobs'], Object.fromEntries(knobs)));
  /** @type {Record<string, string>} */
  const cc = {};
  for (const [n, key] of Object.entries(old.host?.cc || {})) {
    const knob = H.knob(preview, t, key);
    if (knob && !knob.why) cc[n] = knob.key;
    else lost++;
  }
  if (Object.keys(cc).length) {
    const host = tr.host || { id: 'rack', v: 1, name: '', notes: 'KEYS' };
    ops.push(O.set(['tracks', t, 'host'], { ...host, cc }));
  }
  return lost;
}

/** Only collect the departing rack. Other designs may be unfinished work.
 * @param {Song} song @param {Song} preview @param {number} t @param {Op[]} ops */
function releaseRack(song, preview, t, ops) {
  const old = window.S88Racks.rackAt(song, t);
  if (!old || preview.micro?.[old.design] !== song.micro?.[old.design]) return;
  if (!window.S88Racks.referenced(preview, old)) ops.push(...A.removeDesignOps(preview, old.design), O.remove(['tables'], old.table));
}

/** Decode a UserPreset's payload safely.
 * @param {UserPreset} u @returns {{ patch?: Partial<Patch>, kit?: Partial<Patch>[], name?: string } | null} */
function parseUserPreset(u) {
  if (typeof u.json === 'string') {
    try {
      const parsed = JSON.parse(u.json);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch { return null; }
  }
  return u.json && typeof u.json === 'object' ? Object.assign({}, u.json) : null;
}

// Song studios normally start empty until their page opens. A picker load
// must also work for audition and scripts, without opening a second editor.
/** @param {string} id */
async function studioSong(id) {
  const L = window.S88L;
  await Promise.all([L.presetsReady('kits'), L.presetsReady('patches')]);
  const src = await L.fetchText('spl/studios/' + id + '.spl');
  if (!src) return null;
  const loop = id === 'acid' || id === 'pulse', breaks = id === 'drum-and-bass';
  const spec = loop ? await A.readStudio(src) : null;
  const parts = spec && Array.isArray(spec.parts) ? spec.parts : [];
  const start = spec && Array.isArray(spec.start) ? spec.start : [];
  const s = M.initSong(loop ? parts.length : 2);
  const kit = L.presetNamed('kits', String(spec?.kit || 'Room kit, sampled'))?.kit;
  /** @param {number} t @param {string} name @param {number} mode @param {Note[]} notes */
  function part(t, name, mode, notes) {
    const tr = s.tracks[t], p = tr?.patterns[0];
    if (!tr || !p) return;
    tr.mode = mode;
    tr.name = name;
    if (mode === 3 && kit) tr.kit = kit.map(pad => M.patch(O.clone(pad)));
    else tr.patch = M.patch(O.clone(L.presetNamed('patches',name)?.patch || {}));
    p.notes = notes;
  }
  if (spec) {
    // Same startpart notes and accents as loop-studio.js.
    for (const {track:t,label} of parts) {
      const first = start.find(x => x.track === t);
      const notes = first?.notes || [];
      part(t, String(t ? spec.voice : spec.kit), t ? 1 : 3,
        notes.map((/** @type {[number,number,string?]} */ [s,n,how]) =>
          M.note({s,n,a:Number(how === 'accent'),g:Number(how === 'slide')})));
      if (s.tracks[t]) s.tracks[t].name = label;
    }
  } else if (breaks && kit) {
    const room = await A.readRoom(src);
    part(0,'Break',3,room.slices.map((/** @type {{at:number,sounds:[string,number][]}} */ hit) =>
      M.note({s:hit.at,n:kit.findIndex(p => p?.ops?.[0]?.sample === hit.sounds[0]?.[0]),l:1,v:110})));
    part(1,'Reese bass',1,[M.note({s:0,n:29,l:8})]);
  } else if (id === 'dub-cartridge') {
    // The cartridge's first chord pad, synth settings and tape throw.
    part(1,'Supersaw',0,[48,55,60,63].map(n => M.note({s:0,n,l:2,v:102})));
    const tr = s.tracks[1];
    if (tr?.patch) {
      Object.assign(tr.patch,{cut:56,res:71,drive:43});
      const echo = M.insert({type:'DELAYLAB',mix:58});
      echo.p.splice(0,6,62,54,46,50,100,33);
      Object.assign(tr,M.gridOf(tr,[echo]));
    }
  } else if (id === 'synth-drop-lab') {
    part(0,'Riser',0,[M.note({s:0,n:60,l:8})]);
    part(1,'Reese bass',1,[M.note({s:8,n:36,l:8})]);
  } else return null;
  return s;
}

// A body another track still plays cannot make room for the new instrument.
/** @param {Song} song @param {number} t */
function exclusiveSlot(song,t) {
  const seats = window.S88Tabletop.stands, slot = seats.slotAt(song,t);
  return slot >= 0 && seats.at(song,slot).length === 1 ? slot : -1;
}

/** Build the op list that puts a catalog sound (`sound.for`) onto track `t`.
 * @param {Song} song @param {number} t @param {InstrumentSound} sound
 * @returns {Promise<Op[] | null>} */
async function buildOps(song, t, sound) {
  const ref = sound.for;
  const colon = ref.indexOf(':');
  const kind = colon >= 0 ? ref.slice(0, colon) : '';
  const body = colon >= 0 ? ref.slice(colon + 1) : ref;
  const tr = song.tracks[t];
  if (!tr) return null;

  /** @type {Op[]} */
  let ops = [];

  if (kind === 'family') {
    const family = Object.values(window.S88InstrumentFamilies).find(f => f.spec.id === body);
    if (!family) return null;
    // Use the same native starter, including its graph or kit, as the sound library.
    const instrument = window.S88InstrumentKit.createInstrument(family.spec);
    ops = H.soundOps(song, t, { patch: { instrument } });
  } else if (kind === 'patches') {
    await window.S88L.presetsReady('patches');
    const list = window.S88L.loadPresets('patches') || [];
    const found = list.find(p => p && normName(p.name) === normName(sound.name))
      || list.find(p => p && ('patches:' + normName(p.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) === ref);
    if (!found) return null;
    const rawPatch = O.clone(found.patch || found);
    rawPatch.name = sound.name.slice(0, 24);
    ops = H.soundOps(song, t, { patch: rawPatch });
  } else if (kind === 'kits') {
    await window.S88L.presetsReady('kits');
    const list = window.S88L.loadPresets('kits') || [];
    const found = list.find(k => k && normName(k.name) === normName(sound.name))
      || list.find(k => k && ('kits:' + normName(k.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) === ref);
    if (!found || !Array.isArray(found.kit)) return null;
    ops = H.soundOps(song, t, { kit: O.clone(found.kit) });
  } else if (kind === 'racks') {
    const src = await window.S88L.fetchText('spl/racks/' + body + '.spl');
    if (!src) return null;
    const built = await window.S88Racks.run(src, { lib: rackLib });
    if (!built || !built.ok || !built.built || !built.built[0]) return null;
    const mount = window.S88Racks.mountOps(song, t, built.built[0], { notes: false });
    if (!mount || !mount.length) return null;
    const base = H.soundOps(song, t, {}).filter((/** @type {Op} */ o) => !mount.some((/** @type {Op} */ p) => JSON.stringify(p.path) === JSON.stringify(o.path)));
    ops = base.concat(mount);
  } else if (kind === 'waves') {
    const it = await libItem(ref);
    const tableRef = String((it && it.ref) || sound.name);
    const pa = plainPatch(sound.name, { type: 'TABLE', table: tableRef, pos: 64, posY: 64, posZ: 64, env: { a: 4, d: 500, s: 90, r: 300 } });
    ops = H.soundOps(song, t, { patch: pa });
  } else if (kind === 'gm') {
    await window.S88L.presetsReady('patches');
    const patches = window.S88L.loadPresets('patches') || [];
    let prog0 = -1;
    if (body === 'drums') {
      prog0 = 128;
    } else if (sound.program != null) {
      prog0 = sound.program - 1;
    }
    if (prog0 < 0 || prog0 > 128) return null;
    const pa = window.S88GmTable.patch(prog0, { patches, name: sound.name.slice(0, 24) });
    if (!pa) return null;
    ops = H.soundOps(song, t, { patch: pa });
  } else if (kind === 'drones') {
    const def = H.get('drone');
    if (!def || !window.S88DroneVoices) return null;
    const it = await libItem(ref);
    const droneRef = String((it && it.ref) || body);
    const state = O.clone(window.S88DroneVoices.preset(droneRef));
    ops = H.soundOps(song, t, {
      host: { id: 'drone', v: def.v || 2, name: sound.name.slice(0, 24), notes: def.notes || 'KEYS', state },
    });
  } else if (kind === 'voices') {
    const sk = Reflect.get(window, 'S88SoundKinds');
    const voices = (sk && typeof sk === 'object' && Array.isArray(Reflect.get(sk, 'VOICES'))) ? Reflect.get(sk, 'VOICES') : [];
    const foundV = voices.find((/** @type {S88VoiceEngineDef | null | undefined} */ x) => x && x.id === ref);
    const v = foundV || FALLBACK_VOICES[ref] || null;
    if (!v) return null;
    const op = M.op(Object.assign({ type: 'VOICE', level: 100, diction: 78, effort: 60, singRing: 24, env: { a: 10, d: 400, s: 88, r: 280 } }, v.op));
    const pa = plainPatch(v.name, op);
    pa.width = v.op.choir > 1 ? 70 : 40;
    ops = H.soundOps(song, t, { patch: pa });
  } else if (kind === 'recordings') {
    const it = await libItem(ref);
    const sampleRef = String((it && it.ref) || sound.name.toUpperCase());
    const pa = plainPatch(sound.name, { type: 'SAMPLE', sample: sampleRef, env: { a: 2, d: 1800, s: 90, r: 250 } });
    ops = H.soundOps(song, t, { patch: pa });
  } else if (kind === 'hybrid') {
    const inst = await compileHybrid(body);
    if (!inst) return null;
    const pa = M.patch({
      name: sound.name.slice(0, 24),
      ops: [
        M.op({ type: 'BUILT', inst, level: 100 }),
        M.op({ type: 'OFF', level: 0 }),
        M.op({ type: 'OFF', level: 0 }),
        M.op({ type: 'OFF', level: 0 }),
      ],
    });
    ops = H.soundOps(song, t, { patch: pa });
  } else if (kind === 'studio') {
    const def = H.get(body);
    if (!def) return null;
    const inside = await studioSong(body);
    if (!inside) return null;
    ops = H.soundOps(song, t, {
      host: { id: body, v: def.v || 1, name: sound.name.slice(0, 24), notes: def.notes || 'OWN', state: { ...def.fresh(), song:inside } },
    });
  } else if (kind === 'room') {
    // Use the same placement, microphone and KEYS setup as stand.add.
    // The existing track supplies the part, including the singer's words.
    const T = window.S88Tabletop, seats = T.stands;
    let here = seats.read(song);
    const old = exclusiveSlot(song,t);
    if (here && old >= 0) {
      const less = T.acts.take(here,{slot:old});
      if (typeof less === 'string') return null;
      here = less;
    }
    let placed;
    if (body === 'robot') {
      // The robot has hammers but no strings. Let room.add position it
      // at the grand's keyboard, supplying a grand when necessary.
      if (!here?.things.some(x => x.kind === 'piano')) {
        const grand = seats.stood(here,'piano',{});
        if ('why' in grand) return null;
        here = grand.next;
      }
      const next = T.acts.add(here,{kind:body},T.loop(song));
      if (typeof next === 'string') return null;
      placed = {next,slot:next.chosen};
    } else placed = seats.stood(here, body, {});
    if ('why' in placed) return null;
    const { next, slot } = placed, player = T.at(next, slot);
    if (!player) return null;
    ops = seats.kept(song, next);
    if (T.kind(body).shelf === 'singers') {
      // Ask Room for its cast voice without copying its demonstration notes.
      const scratch = M.initSong(1);
      const patch = O.applyAll(scratch, seats.sing(scratch, player)).tracks.at(-1)?.patch;
      if (!patch) return null;
      ops.push(...H.soundOps(song, t, { patch, mode:1 }), O.set(['tracks',t,'stands'],slot));
    } else {
      const host = seats.stands(slot, T.called(next,player));
      ops.push(...H.soundOps(song,t,{ host, mode:0 }));
      if (tr.stands != null) ops.push(O.set(['tracks',t,'stands'],-1));
    }
  } else if (kind === 'mine') {
    const sub = body.indexOf(':');
    const mineKind = sub >= 0 ? body.slice(0, sub) : '';
    const mineName = sub >= 0 ? body.slice(sub + 1) : body;
    if (mineKind === 'patch') {
      const list = (window.S88L.user && window.S88L.user.patches) || [];
      const found = list.find(p => p && p.name === mineName);
      if (!found) return null;
      const obj = parseUserPreset(found);
      if (!obj) return null;
      const rawPatch = Object.assign({}, O.clone(obj.patch || obj), { name: mineName.slice(0, 24) });
      ops = H.soundOps(song, t, { patch: rawPatch });
    } else if (mineKind === 'kit') {
      const list = (window.S88L.user && window.S88L.user.kits) || [];
      const found = list.find(k => k && k.name === mineName);
      if (!found) return null;
      const obj = parseUserPreset(found);
      if (!obj || !Array.isArray(obj.kit)) return null;
      ops = H.soundOps(song, t, { kit: O.clone(obj.kit) });
    } else if (mineKind === 'rack') {
      const saved = H.saved().find((/** @type {{ name?: string }} */ s) => s && s.name === mineName);
      if (!saved) return null;
      const readRes = await H.read(saved.src);
      if (!readRes || readRes.error || !readRes.data) return null;
      const data = readRes.data;
      if (data.host) {
        ops = H.soundOps(song, t, { host: data.host });
      } else if (data.graph) {
        const res = H.presetOps(song, t, { id: 'rack', name: mineName, about: data.about || '', graph: data.graph });
        if (!res?.ops?.length) return null;
        ops = res.ops;
      } else if (data.kit) {
        ops = H.soundOps(song, t, { kit: data.kit });
      } else if (data.patch) {
        ops = H.soundOps(song, t, { patch: data.patch });
      }
    }
  } else {
    return null;
  }

  const plugins = tr.extPlugins?.filter(p => !p.isInstrument);
  if (plugins && plugins.length !== tr.extPlugins?.length) ops.push(O.set(['tracks', t, 'extPlugins'], plugins));
  if (!ops.length) return null;

  // Only Room may reroute the strip, after removing the departing kit.
  ops = stripPreserved(ops, t);

  // soundOps is also used for temporary overlays. A picker choice replaces the voice.
  const mounted = O.applyAll(song, ops).tracks[t];
  if (!mounted) return null;
  if (mounted.mode !== 3 && mounted.kit) ops.push(O.replaceSound(['tracks', t, 'kit'], null));
  if (mounted.mode === 3 || mounted.host && mounted.host.id !== 'rack') {
    ops.push(O.replaceSound(['tracks', t, 'patch'], M.patch({})));
  }
  if (kind === 'room') ops.push(...window.S88Tabletop.stands.connect(O.applyAll(song,ops),t));
  else if (tr.stands != null) ops.push(O.set(['tracks', t, 'stands'], -1));

  // Track names belong to the musician. Remember the exact variant separately,
  // including kits whose pads do not carry the kit name.
  const preview = O.applyAll(song, ops);
  const next = preview.tracks[t];
  if (!next) return null;
  const presets = window.S88RackPresets;
  const owner = H.at(preview, t);
  const id = kind === 'racks' ? 'rack:' + body : kind === 'kits' && owner ? 'kit:' + sound.name : ref;
  const group = kind === 'racks' ? presets.keyOf(body) : '';
  const mark = presets.mark(preview, t, group, id, sound.name) || {
    for: presets.voiceOf(next), of: '', id, name: sound.name.slice(0, 40), sum: '',
  };
  ops.push(O.set(['tracks', t, 'preset'], mark));

  return ops;
}

/** @param {Song} song @param {number} t @param {Op[]} ops */
function finish(song, t, ops) {
  const tr = song.tracks[t], preview = O.applyAll(song, ops);
  if (!tr) return '';
  const lanes = song.automation || [];
  const kept = lanes.filter(lane => laneStillValid(preview, t, lane));
  const dropped = lanes.length - kept.length;
  if (dropped) ops.push(O.set(['automation'], kept));
  const knobs = followKnobs(preview, t, tr, ops);
  releaseRack(song, preview, t, ops);
  const items = [];
  if (dropped) items.push(window.S88L10n.t('cmd-track-instrument-lanes', { n: dropped }));
  if (knobs) items.push(window.S88L10n.t('cmd-track-instrument-knobs', { n: knobs }));
  if (tr.mode === 3 && tr.kit?.length) items.push(msg('cmd-track-instrument-pads'));
  if (tr.extPlugins?.some(p => p.isInstrument)) items.push(msg('cmd-track-instrument-plugins'));
  if (tr.patch?.chip) items.push(msg('cmd-track-instrument-chip'));
  return items.length ? window.S88L10n.t('cmd-track-instrument-unmatched', {
    items: window.S88L10n.list?.(items) || items.join(', '),
  }) : '';
}

/** Check why `track.instrument` cannot run for context `c` and args `a`, or `''` if valid.
 * @param {CommandCtx} c @param {CommandArgs} a @returns {string} */
function whyNot(c, a) {
  const t = a && a.t != null ? (Number(a.t) | 0) : c.t;
  if (!c.s || !Array.isArray(c.s.tracks) || t < 0 || t >= c.s.tracks.length || !c.s.tracks[t]) {
    return msg('cmd-track-instrument-why-no-track');
  }
  const tr = c.s.tracks[t];
  if (tr.clips?.length || tr.comps?.length || tr.bounce?.media || tr.freeze?.media ||
      ('takes' in tr && Array.isArray(tr.takes) && tr.takes.length)) return msg('cmd-track-instrument-clips');
  if (!a || typeof a.id !== 'string' || !a.id) return msg('cmd-track-instrument-why-no-id');
  if (a.sound != null) {
    const idx = Number(a.sound);
    if (!Number.isInteger(idx) || idx < 0) return msg('cmd-track-instrument-why-bad-sound');
  }
  const cat = catalog();
  if (!cat || !cat.all().length) return '';
  const entry = cat.get(a.id);
  if (!entry) return msg('cmd-track-instrument-why-unknown');
  if (a.sound != null) {
    const idx = Number(a.sound);
    if (idx >= entry.sounds.length) {
      return msg('cmd-track-instrument-why-bad-sound');
    }
  }
  const sound = entry.sounds[a.sound != null ? (Number(a.sound) | 0) : 0];
  if (tr.host?.id === 'tabletop') return msg('stand-why-room');
  if (sound?.for.startsWith('room:')) {
    const T = window.S88Tabletop, here = T.stands.read(c.s);
    if (!here && c.s.tracks.length >= A.maxTracks()) return msg('tabletop-why-tracks');
    const old = exclusiveSlot(c.s,t);
    const kept = here?.things.filter(x => x.slot !== old) || [];
    const needed = sound.for === 'room:robot' && !kept.some(x => x.kind === 'piano') ? 2 : 1;
    if (kept.length + needed > T.MOST) return window.S88L10n.t('tabletop-why-full',{most:T.MOST});
  }
  if (sound && (sound.for.startsWith('racks:') || sound.for === 'family:rack')) {
    const old = window.S88Racks.rackAt(c.s, t);
    const micro = Array.isArray(c.s.micro) ? c.s.micro : [];
    if ((micro.length >= 64 || (c.s.tables?.length || 0) >= 64) && (!old || window.S88Racks.referenced(c.s, old, t))) {
      return msg('cmd-track-instrument-why-designs-full');
    }
  }
  return '';
}

C.defs('sound', [
  {
    id: 'track.instrument',
    args: { t: 'int', id: 'str', sound: 'int?' },
    writes: ['tracks', 'scenes', 'micro', 'tables', 'automation', 'buses', 'mix', 'videoLab', 'drawings'],
    label: () => msg('cmd-track-instrument-label'),
    short: () => msg('cmd-track-instrument-short'),
    noIcon: 'picker',
    tip: () => msg('cmd-track-instrument-tip'),
    when: (c, a) => !whyNot(c, a),
    whyNot,
    gen: (c, r) => {
      const cat = catalog();
      const list = cat ? cat.all() : [];
      if (!list.length || !c.s || !c.s.tracks.length) return null;
      const e = list[Math.floor(r() * list.length)];
      return e ? { t: c.t, id: e.id, sound: 0 } : null;
    },
    run: async (c, a, options) => {
      const live = c.s === M.song;
      const cat = window.S88Instruments;
      if (!cat) {
        Host.say(msg('cmd-track-instrument-why-not-ready'));
        return false;
      }
      if (!cat.all().length) await cat.ready();
      const t = Number(a.t) | 0;
      const tr = c.s.tracks[t];
      const entry = cat.get(String(a.id));
      if (!tr || !entry || !entry.sounds.length) {
        Host.say(msg(!tr ? 'cmd-track-instrument-why-no-track' : 'cmd-track-instrument-why-unknown'));
        return false;
      }
      const sIdx = a.sound != null ? (Number(a.sound) | 0) : 0;
      const sound = entry.sounds[sIdx];
      if (!sound) {
        Host.say(msg('cmd-track-instrument-why-bad-sound'));
        return false;
      }
      const reason = whyNot(c,a);
      if (reason) { Host.say(reason); return false; }
      const current = cat.of(tr);
      if (current?.entry.id === entry.id && current.sound === sIdx &&
          (!sound.for.startsWith('room:') || window.S88Tabletop.at(window.S88Tabletop.stands.read(c.s),
            window.S88Tabletop.stands.slotAt(c.s,t))?.kind === sound.for.slice(5))) return [];
      const ops = await buildOps(c.s, t, sound);
      if (!ops || !ops.length) {
        Host.say(msg('cmd-track-instrument-why-failed'));
        return false;
      }
      if (live && M.song !== c.s) return false;
      const losses = finish(c.s, t, ops);
      if (live) {
        if (options?.instrumentNotice) options.instrumentNotice(losses);
        else Host.say(losses || (tr.name || ('Track ' + (t + 1))) + ': ' + entry.name);
      }
      return ops;
    },
  },
]);
})();
