// STELLATE 88 core: THE STUDIOS AS INSTRUMENTS (docs/STUDIO-INSTRUMENTS.md): what each says of itself to the host
// (os/core/hosts.js). A studio's sound is its own file's, unchanged: this only says which tracks stand for it, what a key
// does to each, and which of its knobs the song can move. Nothing here draws.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis), H = root.S88Hosts; if (!H) return;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const get = (/** @type {any} */ o, /** @type {string} */ path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const put = (/** @type {any} */ o, /** @type {string} */ path, /** @type {any} */ v) => { const k = path.split('.'), last = /** @type {string} */ (k.pop()); const at = get(o, k.join('.')) || (k.length ? null : o); if (at) at[last] = v; };
const readable = (/** @type {any[]} */ list, /** @type {any} */ state) => list.map(p => ({ ...p, value: get(state, p.key) }));

// ---- THE DRONE LAB: four voices, each at its ratio to the key played, and a bus of drive, bands and hall
const D = root.S88DroneVoices;
if (D) {
  const top = [['level', 'LEVEL', '%', 0, 100], ['drive', 'DRIVE', '', 0, 1], ['space', 'SPACE', '', 0, 1], ['spread', 'LFO SPREAD', '°', 0, 360]];
  const each = [['level', 'LEVEL', '%', 0, 100], ['fine', 'FINE', 'ct', -50, 50], ['pan', 'PAN', '', -100, 100], ['noise', 'NOISE', '%', 0, 100], ['x', 'CUBE X', '', 0, 127], ['y', 'CUBE Y', '', 0, 127], ['z', 'CUBE Z', '', 0, 127],
    ['fbPitch', 'FB PITCH', '%', 0, 100], ['fbDelay', 'FB DELAY', '%', 0, 100], ['fbFilter', 'FB FILTER', '%', 0, 100], ['tune', 'TUNE', 'st', -24, 24], ['tone', 'TONE', '%', 0, 100], ['cutoff', 'CUTOFF', '%', 0, 100], ['next', 'INTO THE NEXT', '%', 0, 100]];
  const list = top.map(([k, name, unit, min, max]) => ({ key: k, name, unit, min, max, def: min })).concat([0, 1, 2, 3].flatMap(v => each.map(([k, name, unit, min, max]) => ({ key: 'voices.' + v + '.' + k, name: 'VOICE ' + (v + 1) + ' ' + name, unit, min, max, def: 0 }))));
  H.define({ id: 'drone', title: 'DRONE LAB', about: 'Four voices, each a wave cube with its own feedback, through a bank of bands. A key moves all four, each at its ratio.', face: 'drone', parts: 4, ownMod: true,
    fresh: () => D.preset('cab55'), presets: () => D.PRESETS.map((/** @type {any} */ p) => ({ name: p.name, state: D.preset(p.id) })),
    params: (/** @type {any} */ s) => readable(list, s), set: put,
    slots: ['X', 'Y', 'Z', 'PITCH', 'LEVEL', 'PAN', 'FBP', 'FBD', 'FBF', 'TUNE', 'TONE', 'CUT'].map(id => ({ name: D.place(id).name, dst: D.place(id).dst })),
    build: (/** @type {any} */ state, /** @type {any} */ o) => {
      const s = D.inStep(state), P = root.S88DronePrograms, base = (s.oct + 1) * 12 + s.root, tracks = D.tracks(s, 0, 0, o.bus ? 1 : 0), notes = s.voices.map((/** @type {any} */ v) => D.pitch(s, v).note);
      return { tracks, micro: [P.LOOP, P.BANK], group: D.group(s, 1), keys: notes.map((/** @type {number} */ n) => (/** @type {number} */ k) => { const q = n + k - base; return q >= 0 && q < 128 ? q : null; }),
        own: (/** @type {number} */ _i, /** @type {number} */ k, /** @type {any} */ pat) => ({ len: pat.len, notes: [root.S88.note({ s: 0, n: notes[k], l: pat.len, v: 100 })] }) };
    } });
}

// ---- STELLATE 85: one of its three tracks under the keys, all three, or the piece written in it, a pattern to a pattern
const Q = root.S88S85;
if (Q) {
  const digits = (/** @type {any} */ s) => Q.TRACKS.flatMap((/** @type {any} */ T, /** @type {number} */ t) => T.controls.map(([name]) => name).map((/** @type {string} */ name, /** @type {number} */ i) => ({ key: t + '.' + i, name: T.name + ' ' + name, min: 0, max: 15, def: 0, value: Q.digits(s.piece.tracks[t].code)[i] }))
    .concat([{ key: t + '.level', name: T.name + ' LEVEL', min: 0, max: 15, def: 12, value: s.piece.tracks[t].level }]));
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
