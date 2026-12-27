// STELLATE 88 core: THE STUDIOS AS INSTRUMENTS (docs/STUDIO-INSTRUMENTS.md): what each says of itself to the host
// (os/core/hosts.js). A studio's sound is its own file's, unchanged: this only says which tracks stand for it, what a key
// does to each, and which of its knobs the song can move. Nothing here draws.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis), H = root.S88Hosts; if (!H) return;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const get = (/** @type {any} */ o, /** @type {string} */ path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const put = (/** @type {any} */ o, /** @type {string} */ path, /** @type {any} */ v) => { const k = path.split('.'), last = /** @type {string} */ (k.pop()); const at = get(o, k.join('.')) || (k.length ? null : o); if (at) at[last] = v; };

// ---- THE DRONE LAB: one part, the engine's drone unit. The key played is the root; each voice is at its ratio to it
const D = root.S88DroneVoices;
if (D) {
  const ids = () => ['weight', 'travel.to', 'travel.time', 'travel.store', 'level', 'drive', 'delay.time', 'delay.feedback', 'delay.tone', 'delay.mix', 'space', 'orbit.speed', 'orbit.doppler', 'feed'].concat([1, 2, 3, 4].flatMap(v => ['ratio', 'fine', 'level', 'pan', 'noise', 'color', 'x', 'y', 'z', 'size', 'stretch', 'turn', 'tilt', 'period', 'start', 'shut', 'fall', 'holes'].concat(Array.from({ length: 16 }, (_, i) => 'peg' + (i + 1))).map(k => 'v' + v + '.' + k)), ['pulse.rate', 'pulse.soft', 'pulse.swing', 'pulse.follower', 'pulse.bar'], [1, 2, 3, 4, 5, 6, 7, 8].flatMap(f => ['tune', 'tone', 'level'].map(k => 'f' + f + '.' + k)),
    Array.from({ length: 12 }, (_, i) => 'lfo' + (i + 1)).flatMap(l => ['rate', 'depth', 'phase'].map(k => l + '.' + k)), D.BANDS.map((/** @type {number} */ _, /** @type {number} */ i) => 'bank.' + (i + 1)));
  const card = (/** @type {any} */ s, /** @type {string} */ id) => { const c = D.control(s, id); return c && { key: id, name: id.startsWith('bank.') ? 'BAND ' + c.name : c.name, unit: '', min: c.lo, max: c.hi, def: c.def, value: c.get() }; };
  H.define({ id: 'drone', v: 2, title: 'DRONE LAB', about: 'Four voices, a circle of feedback, twelve LFOs effects for each voice and effects for all, with a filter bank between them. A key moves all four voices, each at its ratio.', face: 'drone', parts: 1, ownMod: true,
    fresh: () => D.preset('cab55'), presets: () => D.PRESETS.map((/** @type {any} */ p) => ({ name: p.name, state: D.preset(p.id) })),
    params: (/** @type {any} */ state) => { const s = D.state(state); return ids().concat(s.inserts.flatMap((/** @type {any} */ x) => ['p1', 'p2', 'p3', 'p4', 'mix'].map(k => 'i' + x.id + '.' + k)), s.ties.map((/** @type {any} */ t) => t.from + '>' + t.to), s.wires.map((/** @type {any} */ w) => w.from + ':' + w.to)).map((/** @type {string} */ id) => card(s, id)).filter(Boolean); },
    set: (/** @type {any} */ s, /** @type {string} */ key, /** @type {number} */ v) => { Object.assign(s, D.state(s)); const c = D.control(s, key); if (c) c.set(v); },
    slots: ['ALL CUBES X', 'ALL CUBES Y', 'ALL CUBES Z', 'FEEDBACK', 'DRIVE', 'SPACE', 'LEVEL', 'PITCH'].map((name, i) => ({ name, dst: 'INSERT 1 P' + (i + 1) })), // (the unit's own knobs, 50 their middle: Drone.cpp, turnBy)
    build: (/** @type {any} */ state, /** @type {any} */ o) => {
      const s = D.state(state), tr = D.track(s.travel ? { ...s, travel: { ...s.travel, at: 0, hold: 0 } } : s); /* (a move begins with its note) */ tr.inserts = tr.inserts.slice(0, 1).concat(((o.song.tracks[o.t] || {}).inserts || []).filter((/** @type {any} */ x) => x && x.type && x.type !== 'OFF').slice(0, 2));
      return { tracks: [tr], keys: [(/** @type {number} */ n) => n], own: (/** @type {number} */ _i, /** @type {number} */ _k, /** @type {any} */ pat) => ({ len: pat.len, notes: [root.S88.note({ s: 0, n: D.root(s), l: pat.len, v: 100 })] }) };
    } });
}

// ---- THE FOURTH HAND: one part, the movement in an insert. The song's own notes hold the crank; the keys pluck a tongue
const F = root.S88Fourth;
if (F) {
  const cards = (/** @type {any} */ s) => Object.entries(F.SET).filter(([, x]) => !x.names).map(([key, x]) => ({ key, name: x.name, unit: '', min: x.lo, max: x.hi, step: x.step, def: x.def, value: get(s, x.path.join('.')) }));
  H.define({ id: 'fourth', get title() { return root.S88L10n.t('fourth-title'); }, get about() { return root.S88L10n.t('fourth-about'); }, face: 'fourth', parts: 1, notes: 'OWN',
    fresh: () => F.start('lullaby'), presets: () => F.START.map((/** @type {any} */ p) => ({ name: p.name, state: F.start(p.id) })),
    params: (/** @type {any} */ state) => cards(F.read(state)), set: (/** @type {any} */ s, /** @type {string} */ key, /** @type {number} */ v) => { Object.assign(s, F.read(s)); const x = F.SET[key], is = x && root.S88LabStore.kept(x, v); if (is !== undefined) put(s, x.path.join('.'), is); },
    slots: [],
    mounts: F.mounts, open: () => root.S88LabStore.state(F.ID),
    // (its rod and the track's LFOs move the track's own effects. Those stand behind the machine, close up: one that is off has no place there.
    // Nothing else of the track sounds, so there is nothing else to move)
    route: (/** @type {any} */ r, /** @type {any} */ tr) => {
      const m = /^INSERT (\d+)( .*)$/.exec(r.dst), on = (/** @type {any} */ x) => !!(x && x.type && x.type !== 'OFF'), l = (tr && tr.inserts) || [];
      if (!m || !on(l[+m[1] - 1])) return [];
      const k = l.slice(0, +m[1]).filter(on).length + 1;
      return k > 3 ? [] : [{ ...r, dst: 'INSERT ' + k + m[2] }]; // (a route reaches three)
    },
    build: (/** @type {any} */ state, /** @type {any} */ o) => {
      const tr = F.track(F.from(F.read(state), o.song.tracks[o.t]), o.t, o.song); tr.inserts = tr.inserts.slice(0, 1).concat(((o.song.tracks[o.t] || {}).inserts || []).filter((/** @type {any} */ x) => x && x.type && x.type !== 'OFF'));
      return { tracks: [tr], keys: [(/** @type {number} */ n) => n], own: (/** @type {number} */ _i, /** @type {number} */ _k, /** @type {any} */ pat) => ({ len: pat.len, notes: F.held(pat.len) }) };
    } });
}

// ---- STELLATE 85: one of its three tracks under the keys, all three, or the piece written in it, a pattern to a pattern
const Q = root.S88S85;
if (Q) {
  const digits = (/** @type {any} */ s) => Q.TRACKS.flatMap((/** @type {any} */ T, /** @type {number} */ t) => T.controls.map(([name]) => name).map((/** @type {string} */ name, /** @type {number} */ i) => ({ key: t + '.' + i, name: T.name + ' ' + name, min: 0, max: 15, step: 1, def: 0, value: Q.digits(s.piece.tracks[t].code)[i] }))
    .concat([{ key: t + '.level', name: T.name + ' LEVEL', min: 0, max: 15, step: 1, def: 12, value: s.piece.tracks[t].level }]));
  H.define({ id: 's85', title: 'STELLATE 85', about: 'The 8-bit studio: a chip, FM and a voice that says what you type. Play one of them, or the piece you write in it.', face: 's85', parts: 3,
    fresh: () => ({ part: 'CHIP', piece: Q.blank() }), choices: [['part', 'KEYS PLAY', ['CHIP', 'FM', 'SPEECH', 'ALL']]],
    presets: () => Q.SOUNDS.flatMap((/** @type {any[]} */ l, /** @type {number} */ t) => l.map(x => { const piece = Q.blank(); piece.tracks[t].code = x.code; return { name: Q.TRACKS[t].name + ' ' + x.name, state: { part: Q.TRACKS[t].name, piece } }; })),
    params: digits, set: (/** @type {any} */ s, /** @type {string} */ key, /** @type {number} */ v) => { const [t, i] = key.split('.'), x = s.piece.tracks[+t]; if (i === 'level') x.level = Math.round(v); else x.code = Q.withDigit(x.code, +i, v); },
    slots: [['PITCH', 'PITCH'], ['VOLUME', 'VOICE VOLUME'], ['PAN', 'VOICE PAN'], ['CRUSH', 'CRUSH'], ['FM DEPTH', 'FM AMOUNT'], ['FM FEEDBACK', 'OP A FB']].map(([name, dst]) => ({ name, dst })),
    build: (/** @type {any} */ state, /** @type {any} */ o) => {
      const piece = Q.clean(state.piece), all = Q.tracks(piece, o.E, 0), own = o.notes === 'OWN', want = own || state.part === 'ALL' ? [0, 1, 2] : [Math.max(0, Q.TRACKS.findIndex((/** @type {any} */ T) => T.name === state.part))];
      return { tracks: want.map(t => all[t]), keys: want.map(t => (/** @type {number} */ n, /** @type {any} */ x) => (n < Q.TRACKS[t].lo || n > Q.TRACKS[t].hi ? null : t ? n : { n, v: x && x.h ? 1 : 127 })),
        own: (/** @type {number} */ i, /** @type {number} */ k) => { const p = all[want[k]].patterns[i % all[want[k]].patterns.length]; return { len: p.len, notes: p.notes }; } };
    } });
}

// ---- A STUDIO THAT WORKS ON A SONG OF ITS OWN (the loop studios, the desks, the rooms where music is made): what was made
// there is the state, a small song. Its tracks play here at this song's tempo; a scene of its for each pattern here
const melodic = (/** @type {any} */ t) => t && (t.mode === 0 || t.mode === 1);
const song = (/** @type {string} */ id, /** @type {string} */ kind, /** @type {string} */ title, /** @type {string} */ about) => H.define({ id, title, about, face: 'frame', frame: { kind, id }, parts: 8, notes: 'OWN',
  fresh: () => ({ play: 0, song: null }), presets: () => [], params: () => [], set: put,
  slots: [['CUTOFF', 'CUTOFF'], ['RESONANCE', 'RESONANCE'], ['DRIVE', 'DRIVE'], ['PITCH', 'PITCH'], ['VOLUME', 'VOICE VOLUME'], ['PAN', 'VOICE PAN']].map(([name, dst]) => ({ name, dst })),
  build: (/** @type {any} */ state, /** @type {any} */ o) => {
    const s = state.song; if (!s || !s.tracks || !s.tracks.length) return { tracks: [root.S88.newTrack(0, { name: title, level: 0 })], keys: [null], own: () => null };
    const heard = s.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => ({ t, i })).filter((/** @type {any} */ x) => x.t && x.t.mode !== 4), at = heard.findIndex((/** @type {any} */ x) => x.i === state.play && melodic(x.t)), one = heard[at >= 0 ? at : Math.max(0, heard.findIndex((/** @type {any} */ x) => melodic(x.t)))];
    const take = o.notes === 'OWN' ? heard : [one];
    return { tracks: take.map((/** @type {any} */ x) => { const c = { ...clone(x.t), out: 0 }; delete c.host; return c; }), micro: s.micro || [], tables: s.tables || [], keys: take.map((/** @type {any} */ x) => (melodic(x.t) ? (/** @type {number} */ n) => n : null)),
      own: (/** @type {number} */ i, /** @type {number} */ k) => { const sc = (s.scenes || [])[i % Math.max(1, (s.scenes || []).length)], p = sc && take[k].t.patterns[sc.pats[take[k].i]]; return p ? { len: p.len, notes: p.notes, mangles: p.mangles || [], subs: p.subs || [], lanes: p.lanes || [] } : null; } };
  } });
song('acid', 'studio', 'ACID', 'Two bass lines and drums. The song plays what you leave in it.');
song('pulse', 'studio', 'PULSE', 'Drums and a line, tapped in. The song plays what you leave in it.');
for (const [id, title, about] of [['drum-and-bass', 'DRUM AND BASS', 'Breaks, a reese and a sub.'], ['dub-cartridge', 'DUB CARTRIDGE', 'A desk of loops to drop in and out.'], ['perform-desk', 'PERFORM DESK', 'Scenes and filters under the hands.'], ['synth-drop-lab', 'SYNTH DROP LAB', 'A build and a drop.'],
  ['bandstand-live', 'BANDSTAND', 'Players placed on a stage.'], ['life-sequencer', 'LIFE SEQUENCER', 'Cells that live and die play the notes.'], ['gravity-arp', 'GRAVITY ARP', 'Falling balls play the notes.'], ['pendulum-clock', 'PENDULUM CLOCK', 'Pendulums that drift play the notes.'],
  ['pocket-canvas', 'POCKET CANVAS', 'Notes drawn on a small canvas.'], ['tonnetz-lattice', 'TONNETZ', 'Chords walked on a lattice.'], ['harmony-lab', 'HARMONY LAB', 'Chords and how they lead.'], ['cubes', 'CUBES', 'A band whose sounds are places in cubes.'], ['chords', 'CHORDS', 'A chord part, written by hand.'], ['melody', 'MELODY ROOM', 'A tune over its band.']])
  song(id, 'room', title, about + ' The song plays what you leave in it.');
})();
