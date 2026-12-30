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
  const table = preview.tables?.[old.table];
  if (!table || preview.tables?.some((x, i) => i !== old.table && x.design === old.design)) return;
  // Include saved sounds, layers, pad strips, effects and LFOs as well as the main patch.
  const name = table.name;
  /** @param {unknown} obj @returns {boolean} */
  function uses(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if ('table' in obj && obj.table === name) return true;
    if ('type' in obj && obj.type === 'USER' && 'prog' in obj && obj.prog === old.design) return true;
    return Object.values(obj).some(uses);
  }
  if (!uses(preview.tracks) && !uses(preview.buses) && !uses(preview.mix)) ops.push(...A.removeDesignOps(preview, old.design), O.remove(['tables'], old.table));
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
    const K = window.S88InstrumentKit;
    const { ops: layers, lfo, ...settings } = K.projectFamilyControls(K.createInstrument(family.spec), family.bindings);
    // Start from working voices. Apply the declared defaults without replacing the
    // oscillator's other settings, the FM algorithm, or the kit's pad assignments.
    if (body === 'rack') {
      const rack = await buildOps(song, t, { ...sound, for: 'racks:eurorack' });
      if (!rack) return null;
      ops = rack.concat(O.set(['tracks', t, 'patch', 'rack'], settings.rack));
    } else {
      /** @param {Patch} p */
      const project = p => {
        const op = p.ops?.[0], layer = layers?.[0];
        if (op && layer) Object.assign(op, layer, { env: { ...op.env, ...layer.env } });
        if (p.lfo[0] && lfo?.[0]) Object.assign(p.lfo[0], lfo[0]);
        return Object.assign(p, settings);
      };
      if (body === 'drums') {
        await window.S88L.presetsReady('kits');
        const kit = window.S88L.loadPresets('kits')?.find(k => normName(k.name) === 'boom kit')?.kit;
        if (!kit) return null;
        ops = H.soundOps(song, t, { kit: kit.map(p => project(M.patch(O.clone(p)))) });
      } else {
        const patch = plainPatch(sound.name, body === 'cubic' ? { type: 'TABLE', table: 'SAW' }
          : body === 'fm' ? { type: 'FM6' } : body === 'sampler' ? { type: 'SAMPLE', sample: 'GRAND PIANO' }
          : { type: 'OSC', wave: 1 });
        patch.filter = 1;
        ops = H.soundOps(song, t, { patch: project(patch) });
      }
    }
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
    } else {
      const it = await libItem(ref);
      if (it && it.ref != null) prog0 = (Number(it.ref) | 0) - 1;
      else {
        const m = /^GM (\d+):/.exec(sound.name);
        if (m && m[1]) prog0 = (+m[1]) - 1;
      }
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
    ops = H.soundOps(song, t, {
      host: { id: body, v: def.v || 1, name: sound.name.slice(0, 24), notes: def.notes || 'OWN', state: O.clone(def.fresh()) },
    });
  } else if (kind === 'room') {
    const things = Array.isArray(window.S88TableThings) ? window.S88TableThings : [];
    const th = things.find(x => x && x.id === body);
    /** @type {Patch | GmPatchShape | null} */
    let pa = null;
    const cleanTitle = sound.name.replace(/ \(Room\)$/, '');
    if (th && Array.isArray(th.gm) && typeof th.gm[0] === 'number') {
      await window.S88L.presetsReady('patches');
      pa = window.S88GmTable.patch(th.gm[0], { patches: window.S88L.loadPresets('patches') || [], name: cleanTitle });
    } else if (th && typeof th.sounds === 'string' && th.sounds.includes(':')) {
      const parts = th.sounds.split(':');
      const opType = parts[0] || 'OSC';
      const waveNum = Number(parts[1]) | 0;
      pa = plainPatch(cleanTitle, { type: opType, wave: waveNum, level: 100 });
    } else {
      pa = plainPatch(cleanTitle, { type: 'OSC', wave: 0, level: 100, env: { a: 5, d: 600, s: 70, r: 300 } });
    }
    if (!pa) return null;
    ops = H.soundOps(song, t, { patch: pa });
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

  // Strictly preserve notes, effects, mixer, and sends on track `t`
  ops = stripPreserved(ops, t);

  // soundOps is also used for temporary overlays. A picker choice replaces the voice.
  const mounted = O.applyAll(song, ops).tracks[t];
  if (!mounted) return null;
  if (mounted.mode !== 3 && mounted.kit) ops.push(O.set(['tracks', t, 'kit'], null));
  if (mounted.mode === 3 || mounted.host && mounted.host.id !== 'rack') {
    ops.push(O.set(['tracks', t, 'patch'], M.patch({})));
  }
  if (tr.stands != null) ops.push(O.set(['tracks', t, 'stands'], -1));

  // Track names belong to the musician. Remember the exact variant separately,
  // including kits whose pads do not carry the kit name.
  const preview = O.applyAll(song, ops);
  const next = preview.tracks[t];
  if (!next) return null;
  const presets = window.S88RackPresets;
  const owner = H.at(preview, t);
  const id = kind === 'racks' ? 'rack:' + body : kind === 'kits' && owner ? 'kit:' + sound.name : ref;
  const group = kind === 'racks' ? presets.keyOf(body) : body === 'rack' ? 'eurorack' : '';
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
  if (tr.mode === 4 && (tr.clips?.length || tr.comps?.length)) return msg('cmd-track-instrument-clips');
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
  if (sound && (sound.for.startsWith('racks:') || sound.for === 'family:rack')) {
    const on = H.at(c.s, t);
    const micro = Array.isArray(c.s.micro) ? c.s.micro : [];
    if ((!on || on.kind !== 'rack') && micro.length >= 64) {
      return msg('cmd-track-instrument-why-designs-full');
    }
  }
  return '';
}

C.defs('sound', [
  {
    id: 'track.instrument',
    args: { t: 'int', id: 'str', sound: 'int?' },
    writes: ['tracks', 'micro', 'tables', 'automation', 'buses', 'mix', 'video'],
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
      const current = cat.of(tr);
      if (current?.entry.id === entry.id && current.sound === sIdx) return [];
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
