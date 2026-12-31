// STELLATE 88 core: THE STUDIOS AS INSTRUMENTS (docs/STUDIO-INSTRUMENTS.md): what each says of itself to the host
// (os/core/hosts.js). A studio's sound is its own file's, unchanged: this only says which tracks stand for it, what a key
// does to each, and which of its knobs the song can move. Nothing here draws.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const H = root.S88Hosts; if (!H) return;
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
/** @param {unknown} o @param {string} path @returns {unknown} */
const get = (o, path) => path.split('.').reduce((/** @type {unknown} */ a, k) => (a != null && typeof a === 'object' ? Reflect.get(a, k) : a), o);
/** @param {unknown} o @param {string} path @param {unknown} v */
const put = (o, path, v) => {
  const k = path.split('.'), last = k.pop();
  if (!last) return;
  const at = k.length ? get(o, k.join('.')) : o;
  if (at && typeof at === 'object') Reflect.set(at, last, v);
};
/** @typedef {{ song: Song, t: number, notes?: string, E?: S88EditsApi }} HostBuildOpts */
/** @typedef {{ key: string, name: string, unit: string, min: number, max: number, def: number, value: number }} StudioCard */

// ---- THE DRONE LAB: one part, the engine's drone unit. The key played is the root; each voice is at its ratio to it
const D = root.S88DroneVoices;
if (D) {
  const ids = () => ['weight', 'travel.to', 'travel.time', 'travel.store', 'level', 'drive', 'delay.time', 'delay.feedback', 'delay.tone', 'delay.mix', 'space', 'orbit.speed', 'orbit.doppler', 'feed'].concat([1, 2, 3, 4].flatMap(v => ['ratio', 'fine', 'level', 'pan', 'noise', 'color', 'x', 'y', 'z', 'size', 'stretch', 'turn', 'tilt', 'period', 'start', 'shut', 'fall', 'holes'].concat(Array.from({ length: 16 }, (_, i) => 'peg' + (i + 1))).map(k => 'v' + v + '.' + k)), ['pulse.rate', 'pulse.soft', 'pulse.swing', 'pulse.follower', 'pulse.bar'], [1, 2, 3, 4, 5, 6, 7, 8].flatMap(f => ['tune', 'tone', 'level'].map(k => 'f' + f + '.' + k)),
    Array.from({ length: 12 }, (_, i) => 'lfo' + (i + 1)).flatMap(l => ['rate', 'depth', 'phase'].map(k => l + '.' + k)), D.BANDS.map((_, i) => 'bank.' + (i + 1)));
  /** @param {DroneLabState} s @param {string} id @returns {StudioCard | null} */
  const card = (s, id) => { const c = D.control(s, id); return c && { key: id, name: id.startsWith('bank.') ? 'BAND ' + c.name : c.name, unit: '', min: c.lo, max: c.hi, def: c.def, value: c.get() }; };
  /** @param {StudioCard | null} x @returns {x is StudioCard} */
  const hasCard = x => x !== null;
  H.define({ id: 'drone', v: 2, title: 'DRONE LAB', about: 'Four voices, a circle of feedback, twelve LFOs effects for each voice and effects for all, with a filter bank between them. A key moves all four voices, each at its ratio.', face: 'drone', parts: 1, ownMod: true,
    fresh: () => D.preset('cab55'), presets: () => D.PRESETS.map(p => ({ name: p.name, state: D.preset(p.id) })),
    params: (/** @type {DroneLabStateInput | null | undefined} */ state) => { const s = D.state(state); return ids().concat(s.inserts.flatMap(x => ['p1', 'p2', 'p3', 'p4', 'mix'].map(k => 'i' + x.id + '.' + k)), s.ties.map(t => t.from + '>' + t.to), s.wires.map(w => w.from + ':' + w.to)).map(id => card(s, id)).filter(hasCard); },
    set: (/** @type {DroneLabState} */ s, /** @type {string} */ key, /** @type {number} */ v) => { Object.assign(s, D.state(s)); const c = D.control(s, key); if (c) c.set(v); },
    slots: ['ALL CUBES X', 'ALL CUBES Y', 'ALL CUBES Z', 'FEEDBACK', 'DRIVE', 'SPACE', 'LEVEL', 'PITCH'].map((name, i) => ({ name, dst: 'INSERT 1 P' + (i + 1) })), // (the unit's own knobs, 50 their middle: Drone.cpp, turnBy)
    build: (/** @type {DroneLabStateInput | null | undefined} */ state, /** @type {HostBuildOpts} */ o) => {
      const s = D.state(state), tr = D.track(s.travel ? { ...s, travel: { ...s.travel, at: 0, hold: 0 } } : s); /* (a move begins with its note) */
      tr.inserts = (tr.inserts || []).slice(0, 1).concat(((o.song.tracks[o.t] || {}).inserts || []).filter(x => x && x.type && x.type !== 'OFF').slice(0, 2));
      return { tracks: [tr], keys: [(/** @type {number} */ n) => n], own: (/** @type {number} */ _i, /** @type {number} */ _k, /** @type {Pattern} */ pat) => ({ len: pat.len, notes: [root.S88.note({ s: 0, n: D.root(s), l: pat.len, v: 100 })] }) };
    } });
}

// ---- MACHINE BUILDER: one part, the clockwork movement in an insert. The song's own notes hold the crank; the keys pluck a tongue
const F = root.S88MachineBuilder;
if (F) {
  /** @param {object} s */
  const cards = s => Object.entries(F.SET).filter(([, x]) => !x.names).map(([key, x]) => ({ key, name: x.name, unit: '', min: x.lo, max: x.hi, step: x.step, def: x.def, value: get(s, x.path.join('.')) }));
  const builderOpen = () => {
    const store = root.S88LabStore, fn = store ? Reflect.get(store, 'state') : null;
    return typeof fn === 'function' ? fn.call(store, F.ID) : F.start();
  };
  H.define({ id: 'builder', get title() { return root.S88L10n.t('builder-title'); }, get about() { return root.S88L10n.t('builder-about'); }, face: 'builder', parts: 1, notes: 'OWN',
    fresh: () => F.start('lullaby'), presets: () => F.START.map(p => ({ name: p.name, state: F.start(p.id) })),
    params: (/** @type {unknown} */ state) => cards(F.read(state)),
    set: (/** @type {object} */ s, /** @type {string} */ key, /** @type {number} */ v) => { Object.assign(s, F.read(s)); const x = F.SET[key], is = x ? root.S88LabStore.kept(x, v) : undefined; if (x && is !== undefined) put(s, x.path.join('.'), is); },
    slots: [],
    mounts: F.mounts, open: builderOpen,
    route: (/** @type {{ dst: string }} */ r, /** @type {Track | undefined} */ tr) => {
      const m = /^INSERT (\d+)( .*)$/.exec(r.dst), on = (/** @type {Insert | null | undefined} */ x) => !!(x && x.type && x.type !== 'OFF'), l = (tr && tr.inserts) || [];
      if (!m || !m[1] || !on(l[+m[1] - 1])) return [];
      const k = l.slice(0, +m[1]).filter(on).length + 1;
      return [{ ...r, dst: 'INSERT ' + k + (m[2] || '') }];
    },
    build: (/** @type {unknown} */ state, /** @type {HostBuildOpts} */ o) => {
      const tr = F.track(F.from(F.read(state), o.song.tracks[o.t]), o.t, o.song);
      tr.inserts = (tr.inserts || []).slice(0, 1).concat(((o.song.tracks[o.t] || {}).inserts || []).filter(x => x && x.type && x.type !== 'OFF'));
      return { tracks: [tr], keys: [(/** @type {number} */ n) => n], own: (/** @type {number} */ _i, /** @type {number} */ _k, /** @type {Pattern} */ pat) => ({ len: pat.len, notes: F.held(pat.len) }) };
    } });
}

// ---- STELLATE 85: one of its three tracks under the keys, all three, or the piece written in it, a pattern to a pattern
const Q = root.S88S85;
if (Q) {
  /** @param {{ part: string, piece: S85Piece }} s */
  const digits = s => Q.TRACKS.flatMap((T, t) => {
    const tr = s.piece.tracks[t];
    if (!tr) return [];
    const ds = Q.digits(tr.code);
    return T.controls.map(([name]) => name).map((name, i) => ({ key: t + '.' + i, name: T.name + ' ' + name, min: 0, max: 15, step: 1, def: 0, value: ds[i] ?? 0 }))
      .concat([{ key: t + '.level', name: T.name + ' LEVEL', min: 0, max: 15, step: 1, def: 12, value: tr.level }]);
  });
  H.define({ id: 's85', title: 'STELLATE 85', about: 'The 8-bit studio: a chip, FM and a voice that says what you type. Play one of them, or the piece you write in it.', face: 's85', parts: 3,
    fresh: () => ({ part: 'CHIP', piece: Q.blank() }), choices: [['part', 'KEYS PLAY', ['CHIP', 'FM', 'SPEECH', 'ALL']]],
    presets: () => Q.SOUNDS.flatMap((l, t) => l.map(x => { const piece = Q.blank(), tr = piece.tracks[t], T = Q.TRACKS[t]; if (tr) tr.code = x.code; return { name: (T ? T.name : '') + ' ' + x.name, state: { part: T ? T.name : 'CHIP', piece } }; })),
    params: digits,
    set: (/** @type {{ part: string, piece: S85Piece }} */ s, /** @type {string} */ key, /** @type {number} */ v) => {
      const [t, i] = key.split('.'), x = t !== undefined ? s.piece.tracks[+t] : undefined;
      if (!x || i === undefined) return;
      if (i === 'level') x.level = Math.round(v); else x.code = Q.withDigit(x.code, +i, v);
    },
    slots: [['PITCH', 'PITCH'], ['VOLUME', 'VOICE VOLUME'], ['PAN', 'VOICE PAN'], ['CRUSH', 'CRUSH'], ['FM DEPTH', 'FM AMOUNT'], ['FM FEEDBACK', 'OP A FB']].map(([name, dst]) => ({ name, dst })),
    build: (/** @type {{ part: string, piece: S85Piece }} */ state, /** @type {HostBuildOpts} */ o) => {
      const piece = Q.clean(state.piece), all = Q.tracks(piece, o.E, 0), own = o.notes === 'OWN', want = own || state.part === 'ALL' ? [0, 1, 2] : [Math.max(0, Q.TRACKS.findIndex(T => T.name === state.part))];
      return {
        tracks: want.map(t => all[t]).filter((/** @type {Track | undefined} */ tr) => !!tr),
        keys: want.map(t => (/** @type {number} */ n, /** @type {{ h?: unknown } | null | undefined} */ x) => { const T = Q.TRACKS[t]; return !T || n < T.lo || n > T.hi ? null : t ? n : { n, v: x && x.h ? 1 : 127 }; }),
        own: (/** @type {number} */ i, /** @type {number} */ k) => {
          const w = want[k], tr = w !== undefined ? all[w] : undefined;
          const p = tr && tr.patterns.length ? tr.patterns[i % tr.patterns.length] : undefined;
          return p ? { len: p.len, notes: p.notes } : null;
        },
      };
    } });
}

// ---- A STUDIO THAT WORKS ON A SONG OF ITS OWN (the loop studios, the desks, the rooms where music is made): what was made
// there is the state, a small song. Its tracks play here at this song's tempo; a scene of its for each pattern here
/** @param {Track | null | undefined} t */
const melodic = t => !!(t && (t.mode === 0 || t.mode === 1));
/** @param {string} id @param {string} kind @param {string} title @param {string} about */
const song = (id, kind, title, about) => H.define({ id, title, about, face: 'frame', frame: { kind, id }, parts: 8, notes: 'OWN',
  fresh: () => ({ play: 0, song: null }), presets: () => [], params: () => [], set: put,
  slots: [['CUTOFF', 'CUTOFF'], ['RESONANCE', 'RESONANCE'], ['DRIVE', 'DRIVE'], ['PITCH', 'PITCH'], ['VOLUME', 'VOICE VOLUME'], ['PAN', 'VOICE PAN']].map(([name, dst]) => ({ name, dst })),
  build: (/** @type {{ play?: number, song?: Song | null }} */ state, /** @type {HostBuildOpts} */ o) => {
    const s = state.song; if (!s || !s.tracks || !s.tracks.length) return { tracks: [root.S88.newTrack(0, { name: title, level: 0 })], keys: [null], own: () => null };
    const heard = s.tracks.map((t, i) => ({ t, i })).filter(x => x.t && x.t.mode !== 4);
    if (!heard.length) return { tracks: [root.S88.newTrack(0, { name: title, level: 0 })], keys: [null], own: () => null };
    const at = heard.findIndex(x => x.i === state.play && melodic(x.t));
    const one = heard[at >= 0 ? at : Math.max(0, heard.findIndex(x => melodic(x.t)))] || heard[0];
    const take = o.notes === 'OWN' ? heard : one ? [one] : [];
    return {
      tracks: take.map(x => { const c = { ...clone(x.t), out: 0 }; delete c.host; return c; }),
      micro: s.micro || [], tables: s.tables || [],
      keys: take.map(x => (melodic(x.t) ? (/** @type {number} */ n) => n : null)),
      own: (/** @type {number} */ i, /** @type {number} */ k) => {
        const tk = take[k], scenes = s.scenes || [];
        const sc = scenes[i % Math.max(1, scenes.length)], pi = sc && tk ? sc.pats[tk.i] : undefined;
        const p = tk && pi !== undefined ? tk.t.patterns[pi] : undefined;
        return p ? { len: p.len, notes: p.notes, mangles: p.mangles || [], subs: p.subs || [], lanes: p.lanes || [] } : null;
      },
    };
  } });
song('acid', 'studio', 'ACID', 'Two bass lines and drums. The song plays what you leave in it.');
song('pulse', 'studio', 'PULSE', 'Drums and a line, tapped in. The song plays what you leave in it.');
for (const [id, title, about] of [['drum-and-bass', 'DRUM AND BASS', 'Breaks, a reese and a sub.'], ['dub-cartridge', 'DUB CARTRIDGE', 'A desk of loops to drop in and out.'], ['perform-desk', 'PERFORM DESK', 'Scenes and filters under the hands.'], ['synth-drop-lab', 'SYNTH DROP LAB', 'A build and a drop.'],
  ['tonnetz-lattice', 'TONNETZ', 'Chords walked on a lattice.'], ['harmony-lab', 'HARMONY LAB', 'Chords and how they lead.'], ['chords', 'CHORDS', 'A chord part, written by hand.'], ['melody', 'MELODY ROOM', 'A tune over its band.']])
  if (id && title && about) song(id, 'room', title, about + ' The song plays what you leave in it.');
})(typeof window !== 'undefined' ? window : globalThis);
