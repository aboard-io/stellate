// STELLATE 88 Studio Builder core (ui/os/app/sdk-builder.js): pure logic, typed schemas,
// undoable layout tree operations, and clean SPL code generation (use "sdk", surface: "sdk").
// Zero drawing.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, U = window.S88State.U, Host = window.S88Host;
const AA = /** @type {any} */ (A);
const clamp = Host.clamp;

/** @typedef {{ kind: string, [k: string]: any }} SdkNode */

const PARAM_KINDS = ['cutoff', 'res', 'drive', 'fenv', 'glide', 'width', 'level', 'pan', 'send', 'bpm', 'swing', 'master'];
const PANEL_COLORS = /** @type {Colour[]} */ (['amber', 'mB', 'mO', 'play', 'rec', 'mP', 'mG', 'g8']);
const TITLE_PRESETS = ['{track}', '{key} {scale}', '{song} · {bpm} BPM', 'HARMONY · {chord}', 'CHIP & SYNTH', 'OST STAGE'];
const ACTION_PRESETS = [
  { cmd: 'chord.add', args: { p: 0 }, label: '+ CHORD' },
  { cmd: 'section.add', args: {}, label: '+ SECTION' },
  { cmd: 'jam.join', args: {}, label: 'START JAM' },
  { cmd: 'jam.syncPlay', args: {}, label: 'SYNC PLAY' },
  { cmd: 'transport.loop', args: {}, label: 'LOOP' },
  { cmd: 'sdk.list', args: {}, label: 'SDK LIST' },
];

/** @typedef {{ kind: string, label: string, cat: string, icon: string, color: Colour, about: string, bar?: boolean, make: () => SdkNode }} PaletteItem */
/** @type {PaletteItem[]} */
const PALETTE = [
  // COMPOSE & AUTOMATION
  { kind: 'note_editor', label: 'NOTE EDITOR', cat: 'COMP', icon: 'pNotes', color: 'mB', about: 'Piano roll, drum grid, steps, or ABC staff',
    make: () => ({ kind: 'panel', title: 'NOTES · {track}', color: 'mB', body: { kind: 'note_editor', track: U.track | 0 } }) },
  { kind: 'auto_lane', label: 'AUTO LANE', cat: 'COMP', icon: 'pMod', color: 'amber', about: 'Arrangement-spanning curve bound to any param',
    make: () => ({ kind: 'panel', title: 'AUTOMATION · {track}', color: 'amber', body: { kind: 'auto_lane', target: { track: U.track | 0, param: 'cutoff', label: 'FILTER' } } }) },
  { kind: 'fifths', label: 'CIRCLE FIFTHS', cat: 'COMP', icon: 'chord', color: 'amber', about: 'Interactive Circle of Fifths & key wheel',
    make: () => ({ kind: 'panel', title: 'CIRCLE OF FIFTHS', color: 'amber', body: { kind: 'fifths', prog: 0 } }) },
  { kind: 'chord_lane', label: 'CHORD LANE', cat: 'COMP', icon: 'chord', color: 'amber', bar: true, about: 'Clickable progression chord strip',
    make: () => ({ kind: 'chord_lane', prog: 0 }) },
  { kind: 'chord_editor', label: 'CHORD EDITOR', cat: 'COMP', icon: 'chord', color: 'amber', bar: true, about: 'Degree, quality, inversion & Neo-Riemannian walk',
    make: () => ({ kind: 'chord_editor', prog: 0 }) },
  { kind: 'chord_voices', label: 'CHORD VOICES', cat: 'COMP', icon: 'chord', color: 'amber', about: '4-voice chord voicing matrix',
    make: () => ({ kind: 'panel', title: 'CHORD VOICES', color: 'amber', body: { kind: 'chord_voices', prog: 0 } }) },
  { kind: 'song_form', label: 'OST SECTIONS', cat: 'COMP', icon: 'pSong', color: 'mB', bar: true, about: 'Live OST section & scene launcher',
    make: () => ({ kind: 'song_form' }) },
  // CHIP & SYNTH
  { kind: 'synth_face', label: 'SYNTH & VOICE', cat: 'CHIP', icon: 'pSound', color: 'mO', about: 'Voice mode (POLY/MONO/DRUMS) + filter',
    make: () => ({ kind: 'panel', title: 'SYNTH · {track}', color: 'mO', body: { kind: 'synth_face', track: U.track | 0 } }) },
  { kind: 'chip_macros', label: 'CHIP MACROS', cat: 'CHIP', icon: 'pChip', color: 'amber', about: 'Arpeggio and duty macros, as chip music has them',
    make: () => ({ kind: 'panel', title: 'CHIP MACROS', color: 'amber', body: { kind: 'chip_macros', track: U.track | 0 } }) },
  { kind: 'rack', label: 'MODULAR RACK', cat: 'CHIP', icon: 'T_BUILT', color: 'mP', about: 'Modular synth rack with patch cables',
    make: () => ({ kind: 'panel', title: 'MODULAR RACK', color: 'mP', body: { kind: 'rack', track: U.track | 0 } }) },
  { kind: 'knobs', label: 'MACRO KNOBS', cat: 'CHIP', icon: 'pSound', color: 'mO', about: 'Typed track & synth parameter faders',
    make: () => ({ kind: 'panel', title: 'MACROS', color: 'mO', body: { kind: 'knobs', items: [
      { track: U.track | 0, param: 'cutoff', label: 'CUTOFF' },
      { track: U.track | 0, param: 'res', label: 'RES' },
      { track: U.track | 0, param: 'send', label: 'SPACE' },
    ] } }) },
  { kind: 'xy_pad', label: 'XY PAD', cat: 'CHIP', icon: 'pMod', color: 'amber', about: '2D expression pad bound to 2 params',
    make: () => ({ kind: 'panel', title: 'XY EXPRESSION', color: 'amber', body: { kind: 'xy_pad',
      x: { track: U.track | 0, param: 'cutoff', label: 'FILTER' },
      y: { track: U.track | 0, param: 'send', label: 'SPACE' } } }) },
  { kind: 'auto_lanes', label: 'AUTO STACK', cat: 'CHIP', icon: 'pMod', color: 'amber', about: 'Multiple stacked arrangement automation lanes',
    make: () => ({ kind: 'panel', title: 'AUTOMATION LANES', color: 'amber', body: { kind: 'auto_lanes', targets: [
      { track: U.track | 0, param: 'cutoff', label: 'FILTER' },
      { track: U.track | 0, param: 'send', label: 'SPACE' },
    ] } }) },
  // PLAY INSTRUMENTS
  { kind: 'solar_orbits', label: 'SOLAR ORBITS', cat: 'PLAY', icon: 'vidGlobe', color: 'amber', about: 'Orbital Euclidean rhythm planets',
    make: () => ({ kind: 'panel', title: 'SOLAR ORBITS', color: 'amber', body: { kind: 'solar_orbits' } }) },
  { kind: 'subway_map', label: 'SUBWAY MAP', cat: 'PLAY', icon: 'chord', color: 'mB', about: 'Harmonic Subway chord progression map',
    make: () => ({ kind: 'panel', title: 'HARMONIC SUBWAY', color: 'mB', body: { kind: 'subway_map' } }) },
  { kind: 'call_response', label: 'CALL RESPONSE', cat: 'PLAY', icon: 'piano', color: 'play', about: 'Interactive melodic duet composer',
    make: () => ({ kind: 'panel', title: 'CALL & RESPONSE', color: 'play', body: { kind: 'call_response' } }) },
  { kind: 'rhythm_garden', label: 'RHYTHM GARDEN', cat: 'PLAY', icon: 'pPattern', color: 'mG', about: 'Living step garden melody grower',
    make: () => ({ kind: 'panel', title: 'RHYTHM GARDEN', color: 'mG', body: { kind: 'rhythm_garden' } }) },
  { kind: 'storyboard', label: 'STORYBOARD', cat: 'PLAY', icon: 'pVid', color: 'mP', about: 'Mood & scene cards steering harmony',
    make: () => ({ kind: 'panel', title: 'STORYBOARD', color: 'mP', body: { kind: 'storyboard' } }) },
  { kind: 'pocket_play', label: 'POCKET PLAY', cat: 'PLAY', icon: 'pPerform', color: 'mO', about: 'Touch harp, ribbon & chord pads',
    make: () => ({ kind: 'panel', title: 'POCKET PLAY', color: 'mO', body: { kind: 'pocket_play' } }) },
  { kind: 'canvas', label: 'CUSTOM CANVAS', cat: 'PLAY', icon: 'pVid', color: 'amber', about: 'Invent-anything 2D musical surface (pads, tris, pendulums, XY orbs)',
    make: () => ({ kind: 'panel', title: 'CUSTOM CANVAS', color: 'amber', body: { kind: 'canvas', title: 'PROTOTYPE PAD', shapes: [
      { shape: 'ring', x: 0.5, y: 0.5, r: 0.36, color: 'g5' },
      { shape: 'circle', x: 0.25, y: 0.35, r: 0.11, label: 'I', color: 'amber', on_tap: { do: 'chord', track: U.track | 0, notes: [60, 64, 67], vel: 96 } },
      { shape: 'circle', x: 0.75, y: 0.35, r: 0.11, label: 'V', color: 'mB', on_tap: { do: 'chord', track: U.track | 0, notes: [67, 71, 74], vel: 96 } },
      { shape: 'circle', x: 0.25, y: 0.72, r: 0.11, label: 'vi', color: 'mP', on_tap: { do: 'chord', track: U.track | 0, notes: [57, 60, 64], vel: 96 } },
      { shape: 'circle', x: 0.75, y: 0.72, r: 0.11, label: 'IV', color: 'play', on_tap: { do: 'chord', track: U.track | 0, notes: [65, 69, 72], vel: 96 } },
      { shape: 'dot', x_target: { track: U.track | 0, param: 'cutoff', label: 'FILTER' }, y_target: { track: U.track | 0, param: 'send', label: 'SPACE' }, label: 'FILTER/FX', color: 'amber' },
    ] } }) },
  { kind: 'keyboard', label: 'PLAY KEYS', cat: 'PLAY', icon: 'pPerform', color: 'play', about: 'Scale-locked keys with Jam broadcast',
    make: () => ({ kind: 'panel', title: 'PLAY IN {key} {scale}', color: 'play', body: { kind: 'keyboard', track: U.track | 0, oct: 4 } }) },
  // OST JAM, MIX & VIDEO
  { kind: 'jam_bar', label: 'OST JAM BAR', cat: 'JAM', icon: 'pBand', color: 'play', bar: true, about: 'Multiuser OST Jam, Sync Play, P2P & Relay',
    make: () => ({ kind: 'jam_bar' }) },
  { kind: 'sound_stage', label: 'SOUND STAGE', cat: 'JAM', icon: 'pBand', color: 'mB', about: '2D stereo pan, reverb & Jam peers',
    make: () => ({ kind: 'panel', title: 'SOUND STAGE', color: 'mB', body: { kind: 'sound_stage' } }) },
  { kind: 'mixer', label: 'MIXER STRIP', cat: 'JAM', icon: 'pMix', color: 'mG', about: 'Multi-track level, pan & mute faders',
    make: () => ({ kind: 'panel', title: 'MIXER', color: 'mG', body: { kind: 'mixer', tracks: [0, 1, 2, 3] } }) },
  { kind: 'video', label: 'VIDEO MONITOR', cat: 'JAM', icon: 'pVid', color: 'mP', about: 'Live VideoLab preview monitor',
    make: () => ({ kind: 'panel', title: 'VIDEO', color: 'mP', body: { kind: 'video' } }) },
  { kind: 'actions', label: 'ACTION BAR', cat: 'JAM', icon: 'play', color: 'amber', bar: true, about: 'Command buttons wired to S88C',
    make: () => ({ kind: 'actions', items: [{ cmd: 'chord.add', args: { p: 0 }, label: '+ CHORD' }, { cmd: 'transport.loop', args: {}, label: 'LOOP' }] }) },
  { kind: 'text', label: 'STATUS TEXT', cat: 'JAM', icon: 'studyCode', color: 'g8', about: 'Live {song}, {bpm}, {key}, {chord} text',
    make: () => ({ kind: 'panel', title: 'STATUS', color: 'g8', body: { kind: 'text', lines: ['{song} · {bpm} BPM', '{key} {scale} · {chord}'] } }) },
];

const CATEGORIES = [
  { id: 'COMP', label: 'COMP' },
  { id: 'CHIP', label: 'CHIP' },
  { id: 'PLAY', label: 'PLAY' },
  { id: 'JAM', label: 'JAM' },
];

/** @type {Record<string, { title: string, tree: () => SdkNode }>} */
const TEMPLATES = {
  HARMONY: {
    title: 'CUSTOM HARMONY',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [2, 3], items: [
          { kind: 'panel', title: 'CIRCLE OF FIFTHS', color: 'amber', body: {
            kind: 'split_v', weights: [5, 1, 2], items: [
              { kind: 'fifths', prog: 0 },
              { kind: 'chord_lane', prog: 0 },
              { kind: 'chord_editor', prog: 0 },
            ],
          } },
          { kind: 'split_v', weights: [3, 2], items: [
            { kind: 'panel', title: 'NOTES · {track}', color: 'mB', body: { kind: 'note_editor', track: 1 } },
            { kind: 'panel', title: 'PLAY IN {key} {scale}', color: 'play', body: { kind: 'keyboard', track: 1, oct: 4 } },
          ] },
        ] },
      ],
    }),
  },
  CHIP: {
    title: 'CHIP JAM DECK',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'NOTES · {track}', color: 'mB', body: {
            kind: 'split_v', weights: [1, 6], items: [{ kind: 'song_form' }, { kind: 'note_editor', track: 1 }],
          } },
          { kind: 'split_v', weights: [1, 1], items: [
            { kind: 'panel', title: 'CHIP & SYNTH', color: 'mO', body: {
              kind: 'tabs', items: [
                { label: 'CHIP', body: { kind: 'chip_macros', track: 1 } },
                { label: 'SYNTH', body: { kind: 'synth_face', track: 1 } },
                { label: 'XY', body: { kind: 'xy_pad', x: { track: 1, param: 'cutoff', label: 'FILTER' }, y: { track: 1, param: 'send', label: 'SPACE' } } },
              ],
            } },
            { kind: 'panel', title: 'SOUND STAGE', color: 'mB', body: { kind: 'sound_stage' } },
          ] },
        ] },
      ],
    }),
  },
  STAGE: {
    title: 'LIVE OST STAGE',
    tree: () => ({
      kind: 'split_v', weights: [1, 1, 10], items: [
        { kind: 'jam_bar' },
        { kind: 'song_form' },
        { kind: 'split_h', weights: [1, 1], items: [
          { kind: 'panel', title: 'SOUND STAGE', color: 'mB', body: { kind: 'sound_stage' } },
          { kind: 'split_v', weights: [3, 2], items: [
            { kind: 'panel', title: 'MIXER', color: 'mG', body: { kind: 'mixer', tracks: [0, 1, 2, 3] } },
            { kind: 'panel', title: 'XY EXPRESSION', color: 'amber', body: {
              kind: 'xy_pad', x: { track: 1, param: 'cutoff', label: 'FILTER' }, y: { track: 1, param: 'send', label: 'SPACE' },
            } },
          ] },
        ] },
      ],
    }),
  },
  TONNETZ: {
    title: 'TONNETZ PROTO',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'TONNETZ TRIADS', color: 'amber', body: { kind: 'canvas', title: 'TONNETZ', shapes: [
            { shape: 'tri', x1: 0.14, y1: 0.72, x2: 0.50, y2: 0.72, x3: 0.32, y3: 0.36, label: 'F MAJ', color: 'play', on_tap: { do: 'chord', track: 1, notes: [53, 57, 60], vel: 96 } },
            { shape: 'tri', x1: 0.50, y1: 0.72, x2: 0.86, y2: 0.72, x3: 0.68, y3: 0.36, label: 'C MAJ', color: 'amber', on_tap: { do: 'chord', track: 1, notes: [60, 64, 67], vel: 98 } },
            { shape: 'tri', x1: 0.32, y1: 0.36, x2: 0.68, y2: 0.36, x3: 0.50, y3: 0.72, label: 'A MIN', color: 'mP', on_tap: { do: 'chord', track: 1, notes: [57, 60, 64], vel: 96 } },
            { shape: 'tri', x1: 0.32, y1: 0.36, x2: 0.68, y2: 0.36, x3: 0.50, y3: 0.10, label: 'E MIN', color: 'mB', on_tap: { do: 'chord', track: 1, notes: [64, 67, 71], vel: 96 } },
            { shape: 'dot', x_target: { track: 1, param: 'cutoff', label: 'FILTER' }, y_target: { track: 1, param: 'send', label: 'SPACE' }, label: 'TONE', color: 'amber' },
          ] } },
          { kind: 'split_v', weights: [2, 3], items: [
            { kind: 'panel', title: 'AUTOMATION', color: 'amber', body: { kind: 'auto_lane', target: { track: 1, param: 'cutoff', label: 'FILTER' } } },
            { kind: 'panel', title: 'PLAY KEYS', color: 'play', body: { kind: 'keyboard', track: 1, oct: 4 } },
          ] },
        ] },
      ],
    }),
  },
  PENDULUM: {
    title: 'PENDULUM PROTO',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'POLYRHYTHM PENDULUMS', color: 'mB', body: { kind: 'canvas', title: 'PENDULUMS', shapes: [
            { shape: 'pendulum', x: 0.22, y: 0.14, r: 0.54, period: 2, label: '2B', color: 'amber', on_hit: { do: 'scale_note', track: 1, degree: 0, oct: 4, vel: 100 } },
            { shape: 'pendulum', x: 0.42, y: 0.14, r: 0.62, period: 3, label: '3B', color: 'play', on_hit: { do: 'scale_note', track: 1, degree: 2, oct: 4, vel: 96 } },
            { shape: 'pendulum', x: 0.62, y: 0.14, r: 0.70, period: 4, label: '4B', color: 'mB', on_hit: { do: 'scale_note', track: 1, degree: 4, oct: 4, vel: 94 } },
            { shape: 'pendulum', x: 0.82, y: 0.14, r: 0.76, period: 5, label: '5B', color: 'mP', on_hit: { do: 'scale_note', track: 1, degree: 6, oct: 4, vel: 92 } },
            { shape: 'dot', x_target: { track: 1, param: 'cutoff', label: 'FILTER' }, y_target: { track: 1, param: 'send', label: 'SPACE' }, label: 'SWEEP', color: 'amber' },
          ] } },
          { kind: 'panel', title: 'AUTOMATION & KEYS', color: 'amber', body: {
            kind: 'split_v', weights: [1, 3, 2], items: [
              { kind: 'song_form' },
              { kind: 'auto_lane', target: { track: 1, param: 'cutoff', label: 'FILTER' } },
              { kind: 'keyboard', track: 1, oct: 4 },
            ],
          } },
        ] },
      ],
    }),
  },
  BEATPAD: {
    title: 'BEAT PAD + BASS',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'DRUM GARDEN', color: 'mG', body: { kind: 'rhythm_garden' } },
          { kind: 'split_v', weights: [3, 2], items: [
            { kind: 'panel', title: 'BASS LINE', color: 'mB', body: { kind: 'note_editor', track: 1 } },
            { kind: 'panel', title: 'BASS TONE', color: 'mO', body: { kind: 'knobs', items: [
              { track: 1, param: 'cutoff', label: 'CUTOFF' },
              { track: 1, param: 'res', label: 'RES' },
              { track: 1, param: 'drive', label: 'DRIVE' },
            ] } },
          ] },
        ] },
      ],
    }),
  },
  SYNTHLAB: {
    title: 'SYNTH LAB',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'MODULAR SYNTH', color: 'mP', body: { kind: 'rack', track: 1 } },
          { kind: 'split_v', weights: [2, 2, 2], items: [
            { kind: 'panel', title: 'SYNTH FACE', color: 'mO', body: { kind: 'synth_face', track: 1 } },
            { kind: 'panel', title: 'FILTER SWEEP', color: 'amber', body: { kind: 'auto_lane', target: { track: 1, param: 'cutoff', label: 'FILTER' } } },
            { kind: 'panel', title: 'PLAY KEYS', color: 'play', body: { kind: 'keyboard', track: 1, oct: 4 } },
          ] },
        ] },
      ],
    }),
  },
  MIXERSTRIP: {
    title: 'LIVE MIXER STRIP',
    tree: () => ({
      kind: 'split_v', weights: [1, 1, 10], items: [
        { kind: 'jam_bar' },
        { kind: 'song_form' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'CONSOLE MIXER', color: 'mG', body: { kind: 'mixer', tracks: [0, 1, 2, 3] } },
          { kind: 'panel', title: 'SOUND STAGE', color: 'mB', body: { kind: 'sound_stage' } },
        ] },
      ],
    }),
  },
  XYSURFACE: {
    title: 'XY PERFORMANCE',
    tree: () => ({
      kind: 'split_v', weights: [1, 12], items: [
        { kind: 'jam_bar' },
        { kind: 'split_h', weights: [3, 2], items: [
          { kind: 'panel', title: 'XY EXPRESSION', color: 'amber', body: {
            kind: 'xy_pad', x: { track: 1, param: 'cutoff', label: 'FILTER' }, y: { track: 1, param: 'send', label: 'SPACE' },
          } },
          { kind: 'split_v', weights: [2, 3], items: [
            { kind: 'panel', title: 'POCKET PLAY', color: 'mO', body: { kind: 'pocket_play' } },
            { kind: 'panel', title: 'PLAY KEYS', color: 'play', body: { kind: 'keyboard', track: 1, oct: 4 } },
          ] },
        ] },
      ],
    }),
  },
  BLANK: {
    title: 'MY STUDIO',
    tree: () => ({
      kind: 'panel', title: 'NOTES · {track}', color: 'mB', body: { kind: 'note_editor', track: 1 },
    }),
  },
};

/** @template T @param {T} v @returns {T} */
const clone = v => JSON.parse(JSON.stringify(v));

/** @param {string} kind */
function paletteOf(kind) {
  return PALETTE.find(p => p.kind === kind) || PALETTE[0];
}

/** @param {SdkNode | null} node @returns {string} */
function labelOf(node) {
  if (!node) return 'WIDGET';
  if (node.kind === 'panel') {
    const raw = String(node.title || labelOf(node.body));
    const resolved = AA.sdk && AA.sdk.resolveText ? AA.sdk.resolveText(raw) : raw;
    return resolved.slice(0, 18);
  }
  if (node.kind === 'split_h') return 'H-SPLIT';
  if (node.kind === 'split_v') return 'V-SPLIT';
  if (node.kind === 'tabs') return 'TABS';
  return paletteOf(node.kind).label;
}

/** @param {SdkNode} node @returns {SdkNode} */
function unwrapBody(node) {
  return node && node.kind === 'panel' && node.body ? node.body : node;
}

/** @param {SdkNode} tree @param {string} path @returns {SdkNode | null} */
function getNode(tree, path) {
  if (!tree || !path || path === 'r') return tree;
  const parts = path.split('.').slice(1);
  /** @type {any} */ let cur = tree;
  for (const seg of parts) {
    if (!cur) return null;
    if (seg === 'b') cur = cur.body;
    else if (seg.startsWith('t')) {
      const idx = parseInt(seg.slice(1), 10);
      cur = cur.items && cur.items[idx] ? cur.items[idx].body : null;
    } else {
      const idx = parseInt(seg, 10);
      cur = cur.items ? cur.items[idx] : null;
    }
  }
  return cur || null;
}

/** @param {SdkNode} tree @param {string} path @param {SdkNode} next @returns {SdkNode} */
function setNode(tree, path, next) {
  if (!path || path === 'r') return next;
  const out = clone(tree);
  const parts = path.split('.').slice(1);
  /** @type {any} */ let cur = out;
  for (let i = 0; i < parts.length - 1; ++i) {
    const seg = parts[i];
    if (seg === 'b') cur = cur.body;
    else if (seg.startsWith('t')) cur = cur.items[parseInt(seg.slice(1), 10)].body;
    else cur = cur.items[parseInt(seg, 10)];
    if (!cur) return out;
  }
  const last = parts[parts.length - 1];
  if (last === 'b') cur.body = next;
  else if (last.startsWith('t')) cur.items[parseInt(last.slice(1), 10)].body = next;
  else cur.items[parseInt(last, 10)] = next;
  return out;
}

/** @param {string} path */
function parentPathOf(path) {
  const i = path.lastIndexOf('.');
  return i > 0 ? path.slice(0, i) : '';
}

/** @param {SdkNode} node @returns {SdkNode} */
function normalizeTree(node) {
  if (!node || typeof node !== 'object') return TEMPLATES.BLANK.tree();
  if (node.kind === 'split_h' || node.kind === 'split_v') {
    const items = (Array.isArray(node.items) ? node.items : []).filter(Boolean).map(normalizeTree);
    if (!items.length) return TEMPLATES.BLANK.tree();
    if (items.length === 1) return items[0];
    const weights = Array.isArray(node.weights) && node.weights.length === items.length
      ? node.weights.map((/** @type {any} */ w) => Math.max(0.5, Number(w) || 1))
      : items.map(() => 1);
    return { kind: node.kind, items, weights };
  }
  if (node.kind === 'panel') {
    return { kind: 'panel', title: String(node.title || 'PANEL'), color: node.color || 'amber', body: normalizeTree(node.body) };
  }
  if (node.kind === 'tabs') {
    const items = (Array.isArray(node.items) ? node.items : []).filter((/** @type {any} */ t) => t && t.body)
      .map((/** @type {any} */ t) => ({ label: String(t.label || 'TAB'), body: normalizeTree(t.body) }));
    if (!items.length) return TEMPLATES.BLANK.tree();
    if (items.length === 1) return items[0].body;
    return { kind: 'tabs', items };
  }
  return node;
}

// ======================================================================= BUILDER RUNTIME STATE
const state = {
  active: false,
  /** @type {'design' | 'code' | 'live'} */
  mode: 'design',
  title: 'CUSTOM HARMONY',
  cat: 'COMP',
  /** @type {SdkNode} */
  tree: TEMPLATES.HARMONY.tree(),
  sel: 'r.1.0',
  /** @type {SdkNode[]} */
  undoStack: [],
  /** @type {SdkNode[]} */
  redoStack: [],
  /** @type {{ type: 'palette' | 'move', kind?: string, srcPath?: string, label: string, x: number, y: number } | null} */
  drag: null,
  fromRoomId: '',
  /** @type {any[]} */
  automation: [],
  /** @type {any[]} */
  reactions: [],
  /** @type {any[]} */
  lesson: [],
  /** @type {any[]} */
  voices: [],
  /** @type {any[]} */
  effects: [],
  /** @type {any[]} */
  keys: [],
  /** @type {any[]} */
  midi_cc: [],
  /** @type {string} */
  codeSrc: '',
  /** @type {string} */
  codeError: '',
  /** @type {{ path: string, message: string, fix?: string, bad?: string }[]} */
  codeIssues: [],
  /** @type {string} */
  idea: '',
  genBusy: false,
  /** @type {string} */
  genSource: '',
  /** @type {string} */
  lastPrompt: '',
  /** @type {string} */
  loAddKind: 'note_editor',
  /** Active A/B/C prototype slot (0..2) */
  slot: 0,
  /** @type {(any | null)[]} */
  slots: [null, null, null],
  /** Inline LLM endpoint setup panel toggle in CODE+LIVE */
  llmOpen: false,
  /** Inspector tab in DESIGN mode: 'widget' | 'cartridge' */
  insTab: 'widget',
};
/** (put away, there is nothing of it to see. Open, all of it is data) */
C.engine.hold('studio builder', { get: () => state.active ? structuredClone({ ...state, drag: null }) : { active: false }, put: v => { Object.assign(state, structuredClone(v)); }, passing: true });

function pushUndo() {
  state.undoStack.push(clone(state.tree));
  if (state.undoStack.length > 40) state.undoStack.shift();
  state.redoStack.length = 0;
}

function undo() {
  if (!state.undoStack.length) return false;
  state.redoStack.push(clone(state.tree));
  state.tree = /** @type {SdkNode} */ (state.undoStack.pop());
  if (!getNode(state.tree, state.sel)) state.sel = 'r';
  return true;
}

function redo() {
  if (!state.redoStack.length) return false;
  state.undoStack.push(clone(state.tree));
  state.tree = /** @type {SdkNode} */ (state.redoStack.pop());
  if (!getNode(state.tree, state.sel)) state.sel = 'r';
  return true;
}

/** @param {string} targetPath @param {'left'|'right'|'top'|'bottom'|'tab'|'replace'} side @param {SdkNode} newNode */
function dockDrop(targetPath, side, newNode) {
  const target = getNode(state.tree, targetPath);
  if (!target) return false;
  pushUndo();
  const added = clone(newNode);
  if (side === 'replace') {
    state.tree = normalizeTree(setNode(state.tree, targetPath, added));
    state.sel = targetPath;
    return true;
  }
  if (side === 'tab') {
    const innerTarget = unwrapBody(target);
    const innerAdded = unwrapBody(added);
    const lbl = labelOf(added).slice(0, 8);
    if (innerTarget.kind === 'tabs') {
      const nextTabs = clone(innerTarget);
      nextTabs.items.push({ label: lbl, body: innerAdded });
      const wrapped = target.kind === 'panel' ? Object.assign(clone(target), { body: nextTabs }) : nextTabs;
      state.tree = normalizeTree(setNode(state.tree, targetPath, wrapped));
      state.sel = targetPath;
    } else {
      const tabsNode = {
        kind: 'tabs',
        items: [
          { label: labelOf(target).slice(0, 8), body: clone(innerTarget) },
          { label: lbl, body: innerAdded },
        ],
      };
      const wrapped = target.kind === 'panel'
        ? { kind: 'panel', title: target.title || 'TABS', color: target.color || 'amber', body: tabsNode }
        : { kind: 'panel', title: labelOf(target).slice(0, 14), color: 'amber', body: tabsNode };
      state.tree = normalizeTree(setNode(state.tree, targetPath, wrapped));
      state.sel = targetPath;
    }
    return true;
  }
  const splitKind = (side === 'left' || side === 'right') ? 'split_h' : 'split_v';
  const before = side === 'left' || side === 'top';
  const pPath = parentPathOf(targetPath);
  const parent = pPath ? getNode(state.tree, pPath) : null;
  const lastSeg = targetPath.slice(targetPath.lastIndexOf('.') + 1);
  if (parent && parent.kind === splitKind && /^\d+$/.test(lastSeg)) {
    const idx = parseInt(lastSeg, 10);
    const nextParent = clone(parent);
    const w = (nextParent.weights && nextParent.weights[idx]) || 1;
    const insertAt = before ? idx : idx + 1;
    const newW = paletteOf(unwrapBody(added).kind).bar ? Math.max(0.6, +(w * 0.25).toFixed(1)) : Math.max(1, +(w * 0.5).toFixed(1));
    const keepW = paletteOf(unwrapBody(added).kind).bar ? Math.max(1, +(w - newW).toFixed(1)) : Math.max(1, +(w * 0.5).toFixed(1));
    nextParent.weights = Array.isArray(nextParent.weights) && nextParent.weights.length === nextParent.items.length
      ? nextParent.weights.slice()
      : nextParent.items.map(() => 1);
    nextParent.weights[idx] = keepW;
    nextParent.items.splice(insertAt, 0, added);
    nextParent.weights.splice(insertAt, 0, newW);
    state.tree = normalizeTree(setNode(state.tree, pPath, nextParent));
    state.sel = pPath + '.' + insertAt;
    return true;
  }
  const isBar = !!paletteOf(unwrapBody(added).kind).bar;
  const wA = isBar ? 1 : 1, wB = isBar ? 6 : 1;
  const splitNode = {
    kind: splitKind,
    items: before ? [added, clone(target)] : [clone(target), added],
    weights: before ? [wA, wB] : [wB, wA],
  };
  state.tree = normalizeTree(setNode(state.tree, targetPath, splitNode));
  state.sel = targetPath + '.' + (before ? 0 : 1);
  return true;
}

/** @param {string} path */
function deleteNode(path) {
  if (!path || path === 'r') {
    pushUndo();
    state.tree = TEMPLATES.BLANK.tree();
    state.sel = 'r';
    return true;
  }
  const pPath = parentPathOf(path);
  const parent = getNode(state.tree, pPath);
  if (!parent) return false;
  pushUndo();
  const lastSeg = path.slice(path.lastIndexOf('.') + 1);
  if ((parent.kind === 'split_h' || parent.kind === 'split_v') && /^\d+$/.test(lastSeg)) {
    const idx = parseInt(lastSeg, 10);
    const nextParent = clone(parent);
    nextParent.items.splice(idx, 1);
    if (Array.isArray(nextParent.weights)) nextParent.weights.splice(idx, 1);
    state.tree = normalizeTree(setNode(state.tree, pPath, nextParent));
    state.sel = pPath;
    return true;
  }
  if (parent.kind === 'tabs' && lastSeg.startsWith('t')) {
    const idx = parseInt(lastSeg.slice(1), 10);
    const nextParent = clone(parent);
    nextParent.items.splice(idx, 1);
    state.tree = normalizeTree(setNode(state.tree, pPath, nextParent));
    state.sel = pPath;
    return true;
  }
  if (parent.kind === 'panel' && lastSeg === 'b') {
    // delete the enclosing panel itself
    state.undoStack.pop();
    return deleteNode(pPath);
  }
  return false;
}

/** @param {string} srcPath @param {string} dstPath @param {'left'|'right'|'top'|'bottom'|'tab'|'replace'} side */
function moveNode(srcPath, dstPath, side) {
  if (!srcPath || !dstPath || srcPath === dstPath || dstPath.startsWith(srcPath + '.')) return false;
  const srcNode = getNode(state.tree, srcPath);
  if (!srcNode) return false;
  // Mark destination with a temporary sentinel before deleting src so paths stay exact
  pushUndo();
  const saved = clone(srcNode);
  const marker = '__SDK_MOVE_TARGET__';
  const dstNode = getNode(state.tree, dstPath);
  if (!dstNode) { state.undoStack.pop(); return false; }
  const taggedDst = Object.assign(clone(dstNode), { [marker]: true });
  let work = setNode(state.tree, dstPath, taggedDst);
  // Remove srcPath from work
  const pPath = parentPathOf(srcPath), lastSeg = srcPath.slice(srcPath.lastIndexOf('.') + 1);
  const parent = getNode(work, pPath);
  if (parent && (parent.kind === 'split_h' || parent.kind === 'split_v') && /^\d+$/.test(lastSeg)) {
    const idx = parseInt(lastSeg, 10), np = clone(parent);
    np.items.splice(idx, 1);
    if (Array.isArray(np.weights)) np.weights.splice(idx, 1);
    work = normalizeTree(setNode(work, pPath, np));
  } else if (parent && parent.kind === 'tabs' && lastSeg.startsWith('t')) {
    const idx = parseInt(lastSeg.slice(1), 10), np = clone(parent);
    np.items.splice(idx, 1);
    work = normalizeTree(setNode(work, pPath, np));
  } else {
    state.undoStack.pop();
    return false;
  }
  // Find sentinel path in work
  let foundPath = '';
  /** @param {SdkNode} n @param {string} p */
  const find = (n, p) => {
    if (!n || foundPath) return;
    if (n[marker]) { foundPath = p; delete n[marker]; return; }
    if (n.kind === 'panel' && n.body) find(n.body, p + '.b');
    else if ((n.kind === 'split_h' || n.kind === 'split_v') && Array.isArray(n.items)) n.items.forEach((/** @type {SdkNode} */ c, /** @type {number} */ i) => find(c, p + '.' + i));
    else if (n.kind === 'tabs' && Array.isArray(n.items)) n.items.forEach((/** @type {any} */ c, /** @type {number} */ i) => find(c.body, p + '.t' + i));
  };
  find(work, 'r');
  if (!foundPath) { state.undoStack.pop(); return false; }
  state.tree = work;
  // Dock without pushing a duplicate undo frame
  const prevUndoLen = state.undoStack.length;
  dockDrop(foundPath, side, saved);
  while (state.undoStack.length > prevUndoLen) state.undoStack.pop();
  return true;
}

/** @param {string} splitPath @param {number} index @param {number} deltaRatio */
function resizeSplit(splitPath, index, deltaRatio) {
  const sp = getNode(state.tree, splitPath);
  if (!sp || (sp.kind !== 'split_h' && sp.kind !== 'split_v') || !Array.isArray(sp.items)) return;
  if (index < 0 || index + 1 >= sp.items.length) return;
  const next = clone(sp);
  next.weights = Array.isArray(next.weights) && next.weights.length === next.items.length
    ? next.weights.slice()
    : next.items.map(() => 1);
  const sum = next.weights.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0);
  const dw = deltaRatio * sum;
  const pair = next.weights[index] + next.weights[index + 1];
  const minW = Math.min(0.6, pair * 0.2);
  const w0 = clamp(next.weights[index] + dw, minW, pair - minW);
  next.weights[index] = +w0.toFixed(2);
  next.weights[index + 1] = +(pair - w0).toFixed(2);
  state.tree = setNode(state.tree, splitPath, next);
}

/** @param {string} path @param {string} key @param {any} val */
function setProp(path, key, val) {
  const node = getNode(state.tree, path);
  if (!node) return;
  pushUndo();
  const next = clone(node);
  if (next.kind === 'panel' && key !== 'title' && key !== 'color' && next.body) {
    setLeafProp(next.body, key, val);
  } else {
    setLeafProp(next, key, val);
  }
  state.tree = setNode(state.tree, path, next);
}

/** @param {SdkNode} target @param {string} key @param {any} val */
function setLeafProp(target, key, val) {
  if (key.includes('.')) {
    const [a, b] = key.split('.');
    target[a] = Object.assign({}, target[a] || {}, { [b]: val });
    if (b === 'param') target[a].label = String(val).toUpperCase();
  } else {
    target[key] = val;
  }
}

/** @param {string} path */
function wrapPanel(path) {
  const node = getNode(state.tree, path);
  if (!node || node.kind === 'panel') return;
  pushUndo();
  const pal = paletteOf(node.kind);
  state.tree = setNode(state.tree, path, { kind: 'panel', title: pal.label, color: pal.color, body: clone(node) });
}

/** @param {string} path */
function unwrapPanel(path) {
  const node = getNode(state.tree, path);
  if (!node || node.kind !== 'panel' || !node.body) return;
  pushUndo();
  state.tree = normalizeTree(setNode(state.tree, path, clone(node.body)));
}

/** Flatten all leaf widgets for stack editing on a phone
 * @param {SdkNode} [root] @returns {{ path: string, panelPath: string, node: SdkNode, panel: SdkNode | null, label: string }[]} */
function flattenLeaves(root = state.tree) {
  /** @type {{ path: string, panelPath: string, node: SdkNode, panel: SdkNode | null, label: string }[]} */
  const out = [];
  /** @param {SdkNode} n @param {string} p @param {SdkNode | null} pnl @param {string} pnlPath */
  const walk = (n, p, pnl, pnlPath) => {
    if (!n) return;
    if (n.kind === 'panel' && n.body) { walk(n.body, p + '.b', n, p); return; }
    if ((n.kind === 'split_h' || n.kind === 'split_v') && Array.isArray(n.items)) {
      n.items.forEach((/** @type {SdkNode} */ c, /** @type {number} */ i) => walk(c, p + '.' + i, null, ''));
      return;
    }
    if (n.kind === 'tabs' && Array.isArray(n.items)) {
      n.items.forEach((/** @type {any} */ c, /** @type {number} */ i) => walk(c.body, p + '.t' + i, pnl, pnlPath));
      return;
    }
    out.push({ path: p, panelPath: pnlPath || p, node: n, panel: pnl, label: labelOf(pnl || n) });
  };
  walk(root, 'r', null, '');
  return out;
}

/** Reorder leaf i up/down on a phone by swapping widget nodes
 * @param {number} idx @param {number} dir */
function swapLeaf(idx, dir) {
  const list = flattenLeaves();
  const j = idx + dir;
  if (idx < 0 || j < 0 || idx >= list.length || j >= list.length) return false;
  const a = list[idx], b = list[j];
  const nodeA = clone(a.node), nodeB = clone(b.node);
  pushUndo();
  let t = setNode(state.tree, a.path, nodeB);
  t = setNode(t, b.path, nodeA);
  state.tree = t;
  state.sel = b.panelPath;
  return true;
}

// ======================================================================= SPL CODE GENERATOR
/** @param {string} s */
const q = s => '"' + String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';

/** @param {any} target */
function targetToSPL(target) {
  if (!target || typeof target !== 'object') return 'track_knob(1, "cutoff", "FILTER")';
  const p = String(target.param || 'cutoff').toLowerCase();
  const lbl = target.label || p.toUpperCase();
  if (p === 'bpm' || p === 'swing' || p === 'master' || p.startsWith('vid.')) return 'song_knob(' + q(p) + ', ' + q(lbl) + ')';
  return 'track_knob(' + (target.track | 0) + ', ' + q(p) + ', ' + q(lbl) + ')';
}

/** @param {SdkNode} node @param {number} depth @returns {string} */
function nodeToSPL(node, depth) {
  const pad = '  '.repeat(depth), pad1 = '  '.repeat(depth + 1);
  if (!node || typeof node !== 'object') return 'text_block(["EMPTY"])';
  switch (node.kind) {
    case 'split_h':
    case 'split_v': {
      const items = (node.items || []).map((/** @type {SdkNode} */ c) => pad1 + nodeToSPL(c, depth + 1)).join(',\n');
      const ws = Array.isArray(node.weights) && node.weights.length === (node.items || []).length
        ? node.weights.map((/** @type {number} */ w) => Math.max(1, Math.round(w * 10))) : null;
      const allSame = !ws || ws.every((/** @type {number} */ w) => w === ws[0]);
      const fn = node.kind === 'split_h' ? (allSame ? 'split_h' : 'split_hw') : (allSame ? 'split_v' : 'split_vw');
      if (allSame) return fn + '([\n' + items + '\n' + pad + '])';
      return fn + '([\n' + items + '\n' + pad + '], [' + ws.join(', ') + '])';
    }
    case 'panel': {
      const inner = nodeToSPL(node.body, depth + 1);
      if (node.color) return 'panel_col(' + q(node.title || 'PANEL') + ', ' + q(node.color) + ', ' + inner + ')';
      return 'panel(' + q(node.title || 'PANEL') + ', ' + inner + ')';
    }
    case 'tabs': {
      const items = (node.items || []).map((/** @type {any} */ t) => pad1 + 'tab(' + q(t.label || 'TAB') + ', ' + nodeToSPL(t.body, depth + 1) + ')').join(',\n');
      return 'tabs([\n' + items + '\n' + pad + '])';
    }
    case 'note_editor': return 'note_editor(' + (node.track | 0) + ')';
    case 'fifths': return 'fifths(' + (node.prog | 0) + ')';
    case 'chord_editor': return 'chord_editor(' + (node.prog | 0) + ')';
    case 'chord_lane': return 'chord_lane(' + (node.prog | 0) + ')';
    case 'chord_voices': return 'chord_voices(' + (node.prog | 0) + ')';
    case 'song_form': return 'song_form()';
    case 'auto_lane': return 'auto_lane(' + targetToSPL(node.target || { track: node.track | 0, param: node.param || 'cutoff' }) + ')';
    case 'auto_lanes': {
      const ts = Array.isArray(node.targets) && node.targets.length ? node.targets : [{ track: 1, param: 'cutoff', label: 'FILTER' }];
      return 'auto_lanes([' + ts.map(targetToSPL).join(', ') + '])';
    }
    case 'synth_face': return 'synth_face(' + (node.track | 0) + ')';
    case 'chip_macros': return 'chip_macros(' + (node.track | 0) + ')';
    case 'rack': return 'rack_view(' + (node.track | 0) + ')';
    case 'knobs': {
      const items = (node.items || []).map((/** @type {any} */ it) => targetToSPL(it)).join(', ');
      return 'knob_strip([' + items + '])';
    }
    case 'xy_pad': return 'xy_pad(' + targetToSPL(node.x) + ', ' + targetToSPL(node.y) + ')';
    case 'keyboard': return 'play_keys(' + (node.track | 0) + ', ' + (node.oct == null ? 4 : node.oct | 0) + ')';
    case 'mixer': {
      const ts = Array.isArray(node.tracks) && node.tracks.length ? node.tracks : [0, 1, 2, 3];
      return 'mixer_strip([' + ts.join(', ') + '])';
    }
    case 'sound_stage': return 'sound_stage()';
    case 'jam_bar': return 'jam_bar()';
    case 'video': return 'video_view()';
    case 'solar_orbits': return 'solar_orbits()';
    case 'subway_map': return 'subway_map()';
    case 'call_response': return 'call_response()';
    case 'rhythm_garden': return 'rhythm_garden()';
    case 'storyboard': return 'storyboard()';
    case 'pocket_play': return 'pocket_play()';
    case 'canvas': {
      const shapes = (Array.isArray(node.shapes) ? node.shapes : []).map((/** @type {any} */ sh) => pad1 + shapeToSPL(sh)).join(',\n');
      return 'canvas_view(' + q(node.title || 'CANVAS') + ', [\n' + shapes + '\n' + pad + '])';
    }
    case 'actions': {
      const items = (node.items || []).map((/** @type {any} */ it) => {
        const hasArgs = it.args && Object.keys(it.args).length > 0;
        if (!hasArgs) return 'action_btn(' + q(it.cmd || 'transport.loop') + ', ' + q(it.label || 'ACTION') + ')';
        const pairs = Object.entries(it.args).map(([k, v]) => k + ': ' + (typeof v === 'string' ? q(v) : String(v))).join(', ');
        return 'action_btn_args(' + q(it.cmd || 'chord.add') + ', {' + pairs + '}, ' + q(it.label || 'ACTION') + ')';
      }).join(', ');
      return 'action_bar([' + items + '])';
    }
    case 'text': {
      const ls = (Array.isArray(node.lines) ? node.lines : [String(node.text || '')]).map(q).join(', ');
      return 'text_block([' + ls + '])';
    }
    default: return 'text_block([' + q(String(node.kind || 'WIDGET')) + '])';
  }
}

/** Serialize an interactive musical, stateful, or song-writing action to SPL @param {any} act @returns {string} */
function actionToSPL(act) {
  if (!act || typeof act !== 'object') return 'act_scale(1, 0, 4, 96)';
  const d = String(act.do || '');
  if (d === 'all' && Array.isArray(act.actions)) return 'act_all([' + act.actions.map(actionToSPL).join(', ') + '])';
  if (d === 'set') return 'act_set(' + q(act.key || 'k') + ', ' + (typeof act.value === 'string' ? q(act.value) : String(act.value)) + ')';
  if (d === 'toggle') return 'act_toggle(' + q(act.key || 'k') + ')';
  if (d === 'cycle') return 'act_cycle(' + q(act.key || 'k') + ', [' + (Array.isArray(act.values) ? act.values.map((/** @type {any} */ v) => typeof v === 'string' ? q(v) : String(v)).join(', ') : '') + '])';
  if (d === 'note') return 'act_note(' + (act.track | 0) + ', ' + ((act.midi | 0) || 60) + ', ' + ((act.vel | 0) || 100) + ')';
  if (d === 'scale_note') return 'act_scale(' + (act.track | 0) + ', ' + (act.degree | 0) + ', ' + (act.oct == null ? 4 : act.oct | 0) + ', ' + ((act.vel | 0) || 100) + ')';
  if (d === 'chord') return 'act_chord(' + (act.track | 0) + ', [' + (Array.isArray(act.notes) ? act.notes.join(', ') : '60, 64, 67') + '], ' + ((act.vel | 0) || 96) + ')';
  if (d === 'chord_set') return 'act_chord_set(' + (act.track | 0) + ', [' + (Array.isArray(act.notes) ? act.notes.join(', ') : '60, 64, 67') + '], ' + ((act.vel | 0) || 96) + ')';
  if (d === 'chord_move') return 'act_chord_move(' + (act.track | 0) + ', ' + q(act.move || 'fifth') + ', ' + ((act.vel | 0) || 98) + ')';
  if (d === 'transpose') return 'act_transpose(' + (act.track | 0) + ', ' + (act.semis | 0) + ', ' + ((act.vel | 0) || 98) + ')';
  if (d === 'param') return 'act_param(' + targetToSPL(act.target) + ', ' + (Number(act.value) || 0.5) + ')';
  if (d === 'cmd') return 'act_cmd(' + q(act.cmd || 'transport.loop') + ', {})';
  if (d === 'write_note') return 'act_write_note(' + (act.track | 0) + ', ' + (act.step | 0) + ', ' + ((act.midi | 0) || 60) + ', ' + ((act.len | 0) || 1) + ', ' + ((act.vel | 0) || 104) + ')';
  if (d === 'write_chord') return 'act_write_chord(' + (act.prog | 0) + ', ' + (act.degree | 0) + ', ' + q(act.quality || 'maj') + ')';
  if (d === 'write_auto') return 'act_write_auto(' + targetToSPL(act.target) + ', ' + (Number(act.bar) || 0) + ', ' + (Number(act.value) || 0.5) + ', ' + q(act.curve || 'linear') + ')';
  if (d === 'clear_pat') return 'act_clear_pat(' + (act.track | 0) + ')';
  if (d === 'commit_grid') return 'act_commit_grid(' + q(act.key || 'grid') + ', ' + (act.track | 0) + ', [' + (Array.isArray(act.notes) ? act.notes.join(', ') : '72, 69, 67, 64') + '])';
  if (d === 'evolve_grid') return 'act_evolve_grid(' + q(act.key || 'grid') + ', ' + ((act.rows | 0) || 4) + ', ' + ((act.cols | 0) || 8) + ')';
  return 'act_scale(1, 0, 4, 96)';
}

/** Serialize a normalized 0..1 canvas shape to SPL @param {any} sh */
function shapeToSPL(sh) {
  if (!sh || typeof sh !== 'object') return 'draw_ring(0.5, 0.5, 0.3, "amber")';
  const sk = String(sh.shape || 'circle');
  const n = (/** @type {unknown} */ v, d = 0) => Number(v == null ? d : v);
  if (sk === 'line') return 'draw_line(' + n(sh.x1) + ', ' + n(sh.y1) + ', ' + n(sh.x2, 1) + ', ' + n(sh.y2, 1) + ', ' + q(sh.color || 'g6') + ')';
  if (sk === 'ring') return 'draw_ring(' + n(sh.x, 0.5) + ', ' + n(sh.y, 0.5) + ', ' + n(sh.r, 0.3) + ', ' + q(sh.color || 'g5') + ')';
  if (sk === 'text') return 'draw_text(' + n(sh.x, 0.05) + ', ' + n(sh.y, 0.1) + ', ' + q(sh.text || '') + ', ' + q(sh.color || 'amber') + ')';
  if (sk === 'circle') return 'pad_circle(' + n(sh.x, 0.5) + ', ' + n(sh.y, 0.5) + ', ' + n(sh.r, 0.1) + ', ' + q(sh.label || '') + ', ' + q(sh.color || 'amber') + ', ' + actionToSPL(sh.on_tap) + ')';
  if (sk === 'rect') return 'pad_rect(' + n(sh.x, 0.1) + ', ' + n(sh.y, 0.1) + ', ' + n(sh.w, 0.2) + ', ' + n(sh.h, 0.2) + ', ' + q(sh.label || '') + ', ' + q(sh.color || 'amber') + ', ' + actionToSPL(sh.on_tap) + ')';
  if (sk === 'tri') return 'pad_tri(' + n(sh.x1) + ', ' + n(sh.y1) + ', ' + n(sh.x2) + ', ' + n(sh.y2) + ', ' + n(sh.x3) + ', ' + n(sh.y3) + ', ' + q(sh.label || '') + ', ' + q(sh.color || 'amber') + ', ' + actionToSPL(sh.on_tap) + ')';
  if (sk === 'dot') return 'drag_dot(' + targetToSPL(sh.x_target) + ', ' + targetToSPL(sh.y_target) + ', ' + q(sh.label || 'XY') + ', ' + q(sh.color || 'amber') + ')';
  if (sk === 'orbit') return 'orbit_dot(' + n(sh.x, 0.5) + ', ' + n(sh.y, 0.5) + ', ' + n(sh.r, 0.3) + ', ' + n(sh.period, 4) + ', ' + q(sh.label || '') + ', ' + q(sh.color || 'amber') + ', ' + actionToSPL(sh.on_hit) + ')';
  if (sk === 'pendulum') return 'pendulum_arm(' + n(sh.x, 0.5) + ', ' + n(sh.y, 0.15) + ', ' + n(sh.r, 0.6) + ', ' + n(sh.period, 3) + ', ' + q(sh.label || '') + ', ' + q(sh.color || 'amber') + ', ' + actionToSPL(sh.on_hit) + ')';
  if (sk === 'toggle') return 'pad_toggle(' + n(sh.x, 0.1) + ', ' + n(sh.y, 0.1) + ', ' + n(sh.w, 0.16) + ', ' + n(sh.h, 0.1) + ', ' + q(sh.label || 'ON') + ', ' + q(sh.color || 'amber') + ', ' + q(sh.key || 'flag') + ', ' + actionToSPL(sh.on_tap) + ')';
  if (sk === 'grid') return 'step_grid(' + n(sh.x, 0.05) + ', ' + n(sh.y, 0.15) + ', ' + n(sh.w, 0.9) + ', ' + n(sh.h, 0.6) + ', ' + ((sh.rows | 0) || 4) + ', ' + ((sh.cols | 0) || 8) + ', ' + (sh.track | 0) + ', [' + (Array.isArray(sh.notes) ? sh.notes.join(', ') : '72, 69, 67, 64') + '], ' + q(sh.color || 'play') + ', ' + q(sh.key || 'grid') + ')';
  if (sk === 'scope') return 'audio_scope(' + n(sh.x, 0.04) + ', ' + n(sh.y, 0.72) + ', ' + n(sh.w, 0.92) + ', ' + n(sh.h, 0.22) + ', ' + q(sh.color || 'play') + ', ' + q(sh.label || 'SCOPE') + ')';
  if (sk === 'poly') return 'euclid_poly(' + n(sh.x, 0.5) + ', ' + n(sh.y, 0.5) + ', ' + n(sh.r, 0.22) + ', ' + ((sh.steps | 0) || 8) + ', ' + ((sh.hits | 0) || 3) + ', ' + (sh.track | 0) + ', ' + ((sh.midi | 0) || 36) + ', ' + q(sh.color || 'amber') + ', ' + q(sh.label || 'POLY') + ')';
  if (sk === 'bounce') return 'bounce_ball(' + n(sh.x, 0.3) + ', ' + n(sh.y, 0.3) + ', ' + n(sh.r, 0.05) + ', ' + n(sh.vx, 0.34) + ', ' + n(sh.vy, 0.44) + ', ' + q(sh.label || 'BALL') + ', ' + q(sh.color || 'amber') + ', ' + actionToSPL(sh.on_hit) + ')';
  return 'draw_ring(0.5, 0.5, 0.3, "amber")';
}

/** Serialize automation, voices, effects, reactions, keys, midi_cc, and lesson arrays cleanly back to SPL
 * @param {{ automation?: any[], reactions?: any[], lesson?: any[], voices?: any[], effects?: any[], keys?: any[], midi_cc?: any[] }} [opts] */
function extrasToSPL(opts) {
  const out = [];
  const autoList = (opts && opts.automation) || state.automation;
  const reactList = (opts && opts.reactions) || state.reactions;
  const lessList = (opts && opts.lesson) || state.lesson;
  const voiceList = (opts && opts.voices) || state.voices;
  const fxList = (opts && opts.effects) || state.effects;
  const keyList = (opts && opts.keys) || state.keys;
  const ccList = (opts && opts.midi_cc) || state.midi_cc;
  if (Array.isArray(voiceList) && voiceList.length) {
    const items = voiceList.map((/** @type {any} */ v) => {
      if (v && v.spl) return '    voice_spl(' + (v.track | 0) + ', ' + q(v.title || 'VOICE') + ', ' + q(v.spl) + ')';
      return '    voice_patch(' + (v.track | 0) + ', ' + q(v.preset || '') + ', ' + Number(v.cutoff ?? 0.65) + ', ' + Number(v.res ?? 0.25) + ', ' + Number(v.drive ?? 0.15) + ', ' + Number(v.space ?? 0.35) + ')';
    }).join(',\n');
    out.push('  voices: [\n' + items + '\n  ],');
  }
  if (Array.isArray(fxList) && fxList.length) {
    const items = fxList.map((/** @type {any} */ ef) => {
      if (ef && ef.spl) return '    effect_spl(' + (ef.track | 0) + ', ' + q(ef.title || 'FX') + ', ' + q(ef.spl) + ')';
      const ps = Array.isArray(ef.params) ? ef.params.join(', ') : '';
      return '    effect_insert(' + (ef.track | 0) + ', ' + q(ef.type || 'TAPE') + ', ' + Number(ef.mix ?? 55) + ', [' + ps + '])';
    }).join(',\n');
    out.push('  effects: [\n' + items + '\n  ],');
  }
  if (Array.isArray(keyList) && keyList.length) {
    const items = keyList.map((/** @type {any} */ kb) => '    on_key(' + q(kb.key || 'a') + ', ' + actionToSPL(kb.action) + ')').join(',\n');
    out.push('  keys: [\n' + items + '\n  ],');
  }
  if (Array.isArray(ccList) && ccList.length) {
    const items = ccList.map((/** @type {any} */ cb) => '    on_cc(' + (cb.cc | 0) + ', ' + targetToSPL(cb.target) + ')').join(',\n');
    out.push('  midi_cc: [\n' + items + '\n  ],');
  }
  if (Array.isArray(autoList) && autoList.length) {
    const items = autoList.map((/** @type {any} */ a) => {
      const pts = (a.points || []).map((/** @type {any} */ p) => 'pt(' + (Number(p.bar) || 0) + ', ' + (Number(p.val) || 0) + ', ' + q(p.curve || 'linear') + ')').join(', ');
      return '    auto_curve(' + targetToSPL(a.target) + ', [' + pts + '])';
    }).join(',\n');
    out.push('  automation: [\n' + items + '\n  ],');
  }
  if (Array.isArray(reactList) && reactList.length) {
    const items = reactList.map((/** @type {any} */ r) => {
      if (r.do === 'scale_cycle' && Array.isArray(r.degrees)) {
        return '    on_beat_note(' + (Number(r.every) || 0.5) + ', ' + (r.track | 0) + ', [' + r.degrees.join(', ') + '], ' + (r.oct == null ? 4 : r.oct | 0) + ')';
      }
      if (r.do === 'euclid') {
        return '    on_beat_euclid(' + (r.hits | 0) + ', ' + ((r.steps | 0) || 16) + ', ' + (r.track | 0) + ', ' + ((r.midi | 0) || 36) + ', ' + ((r.vel | 0) || 108) + ')';
      }
      if (r.do === 'chord_cycle' && Array.isArray(r.chords)) {
        const chs = r.chords.map((/** @type {number[]} */ c) => '[' + c.join(', ') + ']').join(', ');
        return '    on_beat_chord(' + (Number(r.every) || 4) + ', ' + (r.track | 0) + ', [' + chs + '])';
      }
      if (r.action) return '    on_beat_action(' + (Number(r.every) || 4) + ', ' + actionToSPL(r.action) + ')';
      const t = targetToSPL(r.target);
      if (r.on === 'chord') return '    on_chord(' + q(r.match || 'any') + ', ' + t + ', ' + (Number(r.value) || 0.5) + ')';
      if (r.on === 'section') return '    on_section(' + q(r.match || 'ANY') + ', ' + t + ', ' + (Number(r.value) || 0.5) + ')';
      if (r.on === 'beat') return Array.isArray(r.values)
        ? '    on_beat_cycle(' + ((r.every | 0) || 1) + ', ' + t + ', [' + r.values.join(', ') + '])'
        : '    on_beat(' + ((r.every | 0) || 1) + ', ' + t + ', ' + (Number(r.value) || 0.5) + ')';
      return '    on_note(' + (r.track == null ? -1 : r.track | 0) + ', ' + t + ', ' + (Number(r.value) || 0.5) + ')';
    }).join(',\n');
    out.push('  reactions: [\n' + items + '\n  ],');
  }
  if (Array.isArray(lessList) && lessList.length) {
    const items = lessList.map((/** @type {any} */ st) => {
      const chk = st.check && typeof st.check === 'object'
        ? '{' + Object.entries(st.check).map(([k, v]) => k + ': ' + (typeof v === 'string' ? q(v) : String(v))).join(', ') + '}'
        : '{played: true}';
      return '    sdk_step(' + q(st.goal || '') + ', ' + q(st.say || '') + ', ' + chk + ')';
    }).join(',\n');
    out.push('  lesson: [\n' + items + '\n  ]');
  } else {
    out.push('  lesson: []');
  }
  return out;
}

/** Generate clean, runnable SPL studio source from current builder state
 * @param {{ title?: string, tree?: SdkNode, automation?: any[], reactions?: any[], lesson?: any[], voices?: any[], effects?: any[] }} [opts] */
function toSPL(opts) {
  const title = String((opts && opts.title) || state.title || 'MY STUDIO').toUpperCase();
  const tree = (opts && opts.tree) || state.tree;
  return [
    '# @title ' + title,
    '# @about Built in Stellate Studio Builder (use "sdk", surface: "sdk").',
    '# @icon studioEast',
    'use "sdk"',
    '',
    'let room = {',
    '  title: ' + q(title) + ',',
    '  surface: "sdk",',
    '  keep_song: true,',
    '  track: ' + (U.track | 0) + ',',
    '  layout: ' + nodeToSPL(tree, 1) + ',',
    ...extrasToSPL(opts),
    '}',
    '',
  ].join('\n');
}

// ======================================================================= LIVE CODE + LIVE PROTOTYPING PLAYGROUND
function syncCodeFromTree() {
  state.codeSrc = toSPL();
  state.codeError = '';
  const v = AA.sdk && AA.sdk.validateSpec ? AA.sdk.validateSpec({ title: state.title, surface: 'sdk', layout: state.tree, automation: state.automation, reactions: state.reactions, voices: state.voices, effects: state.effects }) : { ok: true, errors: [] };
  state.codeIssues = v.errors || [];
}

/** Live-compile SPL source into the Studio Builder preview (preserving last valid tree on syntax errors)
 * @param {string} [src] @returns {Promise<{ ok: boolean, error: string, issues: any[] }>} */
async function applyCode(src) {
  const code = src != null ? String(src) : state.codeSrc;
  state.codeSrc = code;
  try {
    const room = /** @type {any} */ (await A.readRoom(code));
    const v = AA.sdk && AA.sdk.validateSpec ? AA.sdk.validateSpec(room) : { ok: true, errors: [] };
    state.codeError = '';
    state.codeIssues = v.errors || [];
    if (room && room.layout) {
      pushUndo();
      state.title = String(room.title || state.title || 'MY STUDIO');
      state.tree = normalizeTree(clone(room.layout));
      state.automation = Array.isArray(room.automation) ? clone(room.automation) : [];
      state.reactions = Array.isArray(room.reactions) ? clone(room.reactions) : [];
      state.lesson = Array.isArray(room.lesson) ? clone(room.lesson) : [];
      state.voices = [].concat(room.voice ? [clone(room.voice)] : [], Array.isArray(room.voices) ? clone(room.voices) : []);
      state.effects = [].concat(room.effect ? [clone(room.effect)] : [], Array.isArray(room.effects) ? clone(room.effects) : []);
      state.keys = Array.isArray(room.keys) ? clone(room.keys) : [];
      state.midi_cc = Array.isArray(room.midi_cc) ? clone(room.midi_cc) : [];
      if (AA.sdk && AA.sdk.initVars && room.state) AA.sdk.initVars(room.state);
      if (AA.sdk && AA.sdk.setBindings) AA.sdk.setBindings(room);
      if (AA.sdk && AA.sdk.applyCartridgeSound && (state.voices.length || state.effects.length)) {
        await AA.sdk.applyCartridgeSound(room);
      }
      if (AA.auto && state.automation.length) {
        for (const def of state.automation) {
          if (def && def.target && Array.isArray(def.points)) AA.auto.seedLane(def);
        }
      }
      const leaves = flattenLeaves();
      if (leaves.length) state.sel = leaves[0].panelPath || leaves[0].path;
    }
    return { ok: v.ok, error: '', issues: state.codeIssues };
  } catch (e) {
    const err = /** @type {any} */ (e);
    state.codeError = (err && err.line ? 'Line ' + err.line + ': ' : '') + String((err && err.message) || err);
    state.codeIssues = [];
    return { ok: false, error: state.codeError, issues: [] };
  }
}

/** 1-click AUTO-FIX for validator issues inside CODE mode */
async function autoFixCode() {
  if (!AA.sdk || !AA.sdk.autoFixSource) return 0;
  if (!state.codeSrc) syncCodeFromTree();
  await applyCode(state.codeSrc);
  const res = AA.sdk.autoFixSource(state.codeSrc, state.codeIssues);
  if (res.fixed > 0) {
    state.codeSrc = res.src;
    await applyCode(res.src);
    Host.say('AUTO-FIXED ' + res.fixed + ' SDK ISSUE' + (res.fixed === 1 ? '' : 'S'));
  } else {
    Host.say(state.codeError ? 'SYNTAX ERROR: ' + state.codeError : 'NO AUTO-FIXES NEEDED');
  }
  return res.fixed;
}

/** Build a complete 1-paste LLM iteration prompt (live spec + current SPL + exact diagnostics) */
function buildPrompt() {
  const spec = AA.sdk && AA.sdk.llmSpec ? AA.sdk.llmSpec() : '';
  const cur = state.mode === 'code' && state.codeSrc ? state.codeSrc : toSPL();
  const diag = state.codeError
    ? '\n## Current Error to Fix\n- ' + state.codeError
    : (state.codeIssues.length ? '\n## Validation Issues to Fix\n' + state.codeIssues.map(e => '- ' + e.path + ': ' + e.message).join('\n') : '');
  return [
    spec,
    '',
    '## Current Studio SPL (Modify or Remix This)',
    '```spl',
    cur.trim(),
    '```',
    diag,
    '',
    'Reply with ONLY valid Stellate SPL code.',
  ].filter(Boolean).join('\n');
}

function copyPrompt() {
  const prompt = buildPrompt();
  state.lastPrompt = prompt;
  try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) void navigator.clipboard.writeText(prompt); } catch (e) { /* headless */ }
  Host.say('COPIED LLM PROTOTYPING PROMPT (SPEC + CURRENT SPL' + (state.codeIssues.length || state.codeError ? ' + DIAGNOSTICS' : '') + ')');
  return prompt;
}

/** Paste SPL from clipboard (or explicit text) and immediately live-compile it into CODE + LIVE mode
 * @param {string} [explicitSrc] */
async function pasteCode(explicitSrc) {
  let txt = explicitSrc != null ? String(explicitSrc) : '';
  if (!txt) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) {
        txt = await navigator.clipboard.readText();
      }
    } catch (e) { /* clipboard blocked */ }
  }
  if (!txt || !txt.trim()) {
    Host.say('CLIPBOARD EMPTY — COPY SPL CODE FIRST');
    return false;
  }
  const stripped = txt.replace(/^```(?:spl)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
  state.mode = 'code';
  const r = await applyCode(stripped);
  if (r.ok) Host.say('PASTED & LIVE-COMPILED STUDIO: ' + state.title);
  else if (r.error) Host.say('SPL ERROR: ' + r.error);
  else Host.say('PASTED WITH ' + r.issues.length + ' WARNING(S) — PRESS AUTO-FIX');
  return r.ok;
}

// ======================================================================= IN-APP STUDIO GENERATOR (OFFLINE COMPOSER + BYOK/OLLAMA LOOP)
const LLM_KEY = 's88.llm.cfg';
/** @type {{ endpoint: string, apiKey: string, model: string } | null} */
let llmMem = null;

/** Read optional BYOK / local Ollama LLM config from localStorage (with in-memory fallback) */
function getLlmConfig() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LLM_KEY) : '';
    if (raw) {
      const o = JSON.parse(raw);
      return { endpoint: String(o.endpoint || ''), apiKey: String(o.apiKey || ''), model: String(o.model || 'gpt-4o-mini') };
    }
  } catch (e) { /* private */ }
  return llmMem ? Object.assign({}, llmMem) : { endpoint: '', apiKey: '', model: 'gpt-4o-mini' };
}

/** Save optional BYOK / local Ollama LLM config to localStorage (with in-memory fallback) @param {{ endpoint?: string, apiKey?: string, model?: string }} cfg */
function setLlmConfig(cfg) {
  const cur = getLlmConfig();
  const next = {
    endpoint: cfg.endpoint != null ? String(cfg.endpoint).trim() : cur.endpoint,
    apiKey: cfg.apiKey != null ? String(cfg.apiKey).trim() : cur.apiKey,
    model: cfg.model != null ? String(cfg.model).trim() || 'gpt-4o-mini' : cur.model,
  };
  llmMem = next;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(LLM_KEY, JSON.stringify(next)); } catch (e) { /* private */ }
  return next;
}

// Send the controls up to the part selector. The lab supplies the rest.
/** @param {string} type @param {string} part */
function studioPart(type, part) {
  const p = M.labPart(type, M.labIndex(type, part));
  return p.slice(0, 17);
}

/** Zero-key offline SPL Studio Composer: turns natural-language musical ideas into a voiced, runnable SDK studio in <5 ms
 * @param {string} rawIdea @returns {string} */
function composeStudioFromIdea(rawIdea) {
  const idea = String(rawIdea || '').trim() || 'dub tonnetz filter sweep';
  const low = idea.toLowerCase();
  const has = (/** @type {RegExp} */ re) => re.test(low);
  const words = idea.replace(/[^a-z0-9\s]/gi, ' ').trim().split(/\s+/).filter(Boolean);
  const title = (words.slice(0, 3).join(' ') || 'CUSTOM LAB').toUpperCase().slice(0, 18);

  // 1. Primary expressive instrument / canvas
  /** @type {SdkNode} */
  let primary;
  if (has(/tonnetz|triad|lattice|riemann/)) {
    primary = { kind: 'panel', title: 'TONNETZ · {key} {scale}', color: 'amber', body: { kind: 'canvas', title: title, shapes: [
      { shape: 'tri', x1: 0.10, y1: 0.78, x2: 0.40, y2: 0.78, x3: 0.25, y3: 0.42, label: 'F MAJ', color: 'play', on_tap: { do: 'chord', track: 1, notes: [53, 57, 60], vel: 96 } },
      { shape: 'tri', x1: 0.40, y1: 0.78, x2: 0.70, y2: 0.78, x3: 0.55, y3: 0.42, label: 'C MAJ', color: 'amber', on_tap: { do: 'chord', track: 1, notes: [60, 64, 67], vel: 100 } },
      { shape: 'tri', x1: 0.70, y1: 0.78, x2: 0.94, y2: 0.78, x3: 0.82, y3: 0.42, label: 'G MAJ', color: 'mO', on_tap: { do: 'chord', track: 1, notes: [67, 71, 74], vel: 96 } },
      { shape: 'tri', x1: 0.25, y1: 0.42, x2: 0.55, y2: 0.42, x3: 0.40, y3: 0.78, label: 'A MIN', color: 'mP', on_tap: { do: 'chord', track: 1, notes: [57, 60, 64], vel: 96 } },
      { shape: 'tri', x1: 0.55, y1: 0.42, x2: 0.82, y2: 0.42, x3: 0.70, y3: 0.78, label: 'E MIN', color: 'mB', on_tap: { do: 'chord', track: 1, notes: [64, 67, 71], vel: 96 } },
      { shape: 'dot', x_target: { track: 1, param: 'cutoff', label: 'FILTER' }, y_target: { track: 1, param: 'send', label: 'SPACE' }, label: 'TONE', color: 'amber' },
    ] } };
  } else if (has(/pendulum|clock|polyrhythm|poly/)) {
    primary = { kind: 'panel', title: 'PENDULUMS', color: 'mB', body: { kind: 'canvas', title: title, shapes: [
      { shape: 'ring', x: 0.5, y: 0.54, r: 0.36, color: 'g4' },
      { shape: 'pendulum', x: 0.20, y: 0.14, r: 0.52, period: 2, label: '2B', color: 'amber', on_hit: { do: 'scale_note', track: 1, degree: 0, oct: 4, vel: 100 } },
      { shape: 'pendulum', x: 0.40, y: 0.14, r: 0.60, period: 3, label: '3B', color: 'play', on_hit: { do: 'scale_note', track: 1, degree: 2, oct: 4, vel: 96 } },
      { shape: 'pendulum', x: 0.60, y: 0.14, r: 0.68, period: 4, label: '4B', color: 'mB', on_hit: { do: 'scale_note', track: 1, degree: 4, oct: 4, vel: 94 } },
      { shape: 'pendulum', x: 0.80, y: 0.14, r: 0.74, period: 5, label: '5B', color: 'mP', on_hit: { do: 'scale_note', track: 1, degree: 6, oct: 4, vel: 92 } },
      { shape: 'orbit', x: 0.5, y: 0.54, r: 0.32, period: 7, label: '7B', color: 'mO', on_hit: { do: 'chord', track: 1, notes: [60, 67, 72], vel: 92 } },
    ] } };
  } else if (has(/life|cellular|grid|step|seq/)) {
    primary = { kind: 'panel', title: 'CELLULAR GRID', color: 'play', body: { kind: 'canvas', title: title, shapes: [
      { shape: 'grid', x: 0.04, y: 0.12, w: 0.92, h: 0.62, rows: 4, cols: 8, track: 1, notes: [72, 69, 67, 64], color: 'play', key: 'life' },
      { shape: 'rect', x: 0.04, y: 0.78, w: 0.28, h: 0.16, label: 'EVOLVE', color: 'amber', on_tap: { do: 'evolve_grid', key: 'life', rows: 4, cols: 8 } },
      { shape: 'rect', x: 0.36, y: 0.78, w: 0.28, h: 0.16, label: 'COMMIT', color: 'play', on_tap: { do: 'commit_grid', key: 'life', track: 1, notes: [72, 69, 67, 64] } },
      { shape: 'rect', x: 0.68, y: 0.78, w: 0.28, h: 0.16, label: 'CLEAR', color: 'rec', on_tap: { do: 'clear_pat', track: 1 } },
    ] } };
  } else if (has(/harp|pocket|strum/)) {
    primary = { kind: 'panel', title: 'POCKET HARP', color: 'mO', body: { kind: 'pocket_play' } };
  } else if (has(/solar|orbit|planet|euclid/)) {
    primary = { kind: 'panel', title: 'SOLAR ORBITS', color: 'amber', body: { kind: 'solar_orbits' } };
  } else if (has(/subway|transit/)) {
    primary = { kind: 'panel', title: 'HARMONIC SUBWAY', color: 'mB', body: { kind: 'subway_map' } };
  } else if (has(/garden/)) {
    primary = { kind: 'panel', title: 'RHYTHM GARDEN', color: 'mG', body: { kind: 'rhythm_garden' } };
  } else if (has(/duet|call|response/)) {
    primary = { kind: 'panel', title: 'CALL & RESPONSE', color: 'play', body: { kind: 'call_response' } };
  } else if (has(/story|mood/)) {
    primary = { kind: 'panel', title: 'STORYBOARD', color: 'mP', body: { kind: 'storyboard' } };
  } else if (has(/fifth|circle|harmony|chord/)) {
    primary = { kind: 'panel', title: 'HARMONY · {key} {scale}', color: 'amber', body: {
      kind: 'split_v', weights: [5, 1, 2], items: [{ kind: 'fifths', prog: 0 }, { kind: 'chord_lane', prog: 0 }, { kind: 'chord_editor', prog: 0 }],
    } };
  } else if (has(/stage|band|spatial/)) {
    primary = { kind: 'panel', title: 'SOUND STAGE', color: 'mB', body: { kind: 'sound_stage' } };
  } else {
    primary = { kind: 'panel', title: 'NOTES · {track}', color: 'mB', body: { kind: 'note_editor', track: 1 } };
  }

  // 2. Right-hand companion stack driven by user keywords
  /** @type {SdkNode[]} */
  const rightItems = [];
  if (has(/auto|sweep|filter|drop|build|dub|acid|ambient/)) {
    rightItems.push({ kind: 'panel', title: 'FILTER AUTOMATION', color: 'amber', body: { kind: 'auto_lane', target: { track: 1, param: 'cutoff', label: 'FILTER' } } });
  }
  if (has(/mix|fader|console|dub|stage/)) {
    rightItems.push({ kind: 'panel', title: 'MIXER', color: 'mG', body: { kind: 'mixer', tracks: [0, 1, 2, 3] } });
  }
  if (has(/chip|arp|retro|1988/)) {
    rightItems.push({ kind: 'panel', title: 'CHIP MACROS', color: 'amber', body: { kind: 'chip_macros', track: 1 } });
  }
  if (has(/rack|modular/)) {
    rightItems.push({ kind: 'panel', title: 'MODULAR RACK', color: 'mP', body: { kind: 'rack', track: 1 } });
  } else if (has(/synth|voice|acid/)) {
    rightItems.push({ kind: 'panel', title: 'SYNTH FACE', color: 'mO', body: { kind: 'synth_face', track: 1 } });
  }
  if (has(/video|visual|social|reel/)) {
    rightItems.push({ kind: 'panel', title: 'VIDEO', color: 'mP', body: { kind: 'video' } });
  }
  if (!rightItems.length) {
    rightItems.push({ kind: 'panel', title: 'FILTER AUTOMATION', color: 'amber', body: { kind: 'auto_lane', target: { track: 1, param: 'cutoff', label: 'FILTER' } } });
  }
  if (rightItems.length < 2) {
    rightItems.push({ kind: 'panel', title: 'PLAY IN {key} {scale}', color: 'play', body: { kind: 'keyboard', track: 1, oct: 4 } });
  }
  const rightCol = rightItems.length === 1
    ? rightItems[0]
    : { kind: 'split_v', weights: rightItems.slice(0, 3).map(() => 1), items: rightItems.slice(0, 3) };

  const tree = {
    kind: 'split_v', weights: [1, 13], items: [
      { kind: 'jam_bar' },
      { kind: 'split_h', weights: [3, 2], items: [primary, rightCol] },
    ],
  };

  // 3. Embedded Cartridge Voice & Insert Effect by vibe/genre
  /** @type {any[]} */
  const voices = [];
  /** @type {any[]} */
  const effects = [];
  if (has(/dub|reggae|echo/)) {
    voices.push({ track: 1, preset: '', cutoff: 0.48, res: 0.45, drive: 0.25, space: 0.78 });
    effects.push({ track: 1, type: 'DELAYLAB', mix: 62, params: studioPart('DELAYLAB', 'ping-pong') });
  } else if (has(/lofi|lo-fi|vinyl|tape|warm|vhs/)) {
    voices.push({ track: 1, preset: '', cutoff: 0.52, res: 0.22, drive: 0.30, space: 0.46 });
    effects.push({ track: 1, type: 'FUZZLAB', mix: 58, params: studioPart('FUZZLAB', has(/tape/) ? 'tape' : 'vinyl') });
  } else if (has(/acid|squelch|bass/)) {
    voices.push({ track: 1, preset: '', cutoff: 0.38, res: 0.82, drive: 0.64, space: 0.22 });
    effects.push({ track: 1, type: 'FUZZLAB', mix: 50, params: studioPart('FUZZLAB', 'drive') });
  } else if (has(/ambient|dream|pad|space|ethereal/)) {
    voices.push({ track: 1, preset: '', cutoff: 0.62, res: 0.25, drive: 0.10, space: 0.86 });
    effects.push({ track: 1, type: 'FUZZLAB', mix: 55, params: studioPart('FUZZLAB', 'drive') });
  } else if (has(/glitch|crush|chip|bit/)) {
    voices.push({ track: 1, preset: '', cutoff: 0.78, res: 0.45, drive: 0.40, space: 0.20 });
    effects.push({ track: 1, type: 'FUZZLAB', mix: 48, params: studioPart('FUZZLAB', 'crusher') });
  } else {
    voices.push({ track: 1, preset: '', cutoff: 0.66, res: 0.30, drive: 0.20, space: 0.42 });
  }

  // 4. Seeded automation + generative/reactive hooks
  const automation = [{ target: { track: 1, param: 'cutoff', label: 'FILTER' }, points: [{ bar: 0, val: 0.32, curve: 'smooth' }, { bar: 4, val: 0.88, curve: 'exp' }, { bar: 8, val: 0.45, curve: 'linear' }] }];
  /** @type {any[]} */
  const reactions = [{ on: 'chord', match: 'minor', target: { track: 1, param: 'send', label: 'SPACE' }, value: 0.74 }];
  if (has(/euclid|pendulum|polyrhythm|dub|groove/)) {
    reactions.push({ on: 'beat', every: 0.25, do: 'euclid', hits: 5, steps: 16, track: 0, midi: 36, vel: 108 });
  }
  const lesson = [
    { goal: 'Explore ' + title + ' live', say: 'Play pads, sweep the filter, or tweak the SPL left to iterate', check: { played: true } },
  ];
  return toSPL({ title, tree, voices, effects, automation, reactions, lesson });
}

/** Call a configured BYOK / Ollama LLM endpoint to generate SPL @param {string} prompt @param {{ endpoint: string, apiKey: string, model: string }} cfg */
async function fetchLlmSpl(prompt, cfg) {
  if (typeof fetch !== 'function' || !cfg.endpoint) return '';
  const isGemini = /generativelanguage\.googleapis\.com/i.test(cfg.endpoint);
  if (isGemini) {
    const url = cfg.endpoint.includes('key=') ? cfg.endpoint : (cfg.endpoint + (cfg.endpoint.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(cfg.apiKey));
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    if (!res.ok) throw Error('LLM HTTP ' + res.status);
    const data = await res.json();
    return String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '');
  }
  /** @type {Record<string, string>} */
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) headers.Authorization = 'Bearer ' + cfg.apiKey;
  const res = await fetch(cfg.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a Stellate Studio SDK expert. Reply ONLY with valid SPL code.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
    }),
  });
  if (!res.ok) throw Error('LLM HTTP ' + res.status);
  const data = await res.json();
  return String(data?.choices?.[0]?.message?.content || '');
}

/** Generate a complete live studio from a natural-language idea (BYOK/Ollama with 1 self-repair retry, or instant offline composer)
 * @param {string} [rawIdea] @returns {Promise<{ ok: boolean, source: 'llm' | 'offline', spl: string }>} */
async function generateStudio(rawIdea) {
  const idea = String(rawIdea != null ? rawIdea : state.idea).trim() || 'dub tonnetz with filter sweep and mixer';
  state.idea = idea;
  state.mode = 'code';
  const cfg = getLlmConfig();
  if (cfg.endpoint) {
    state.genBusy = true;
    try {
      const fullPrompt = buildPrompt() + '\n\n## User Request\n' + idea;
      let raw = await fetchLlmSpl(fullPrompt, cfg);
      let spl = raw.replace(/^```(?:spl)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
      let r = await applyCode(spl);
      if (!r.ok && r.issues.length && AA.sdk && AA.sdk.autoFixSource) {
        const fx = AA.sdk.autoFixSource(spl, r.issues);
        if (fx.fixed > 0) { spl = fx.src; r = await applyCode(spl); }
      }
      // 1 automatic self-repair retry on syntax error
      if (!r.ok && r.error) {
        const fixPrompt = fullPrompt + '\n\nYour previous SPL had an error:\n' + r.error + '\nReturn ONLY the fixed valid SPL code.';
        raw = await fetchLlmSpl(fixPrompt, cfg);
        spl = raw.replace(/^```(?:spl)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
        r = await applyCode(spl);
        if (!r.ok && r.issues.length && AA.sdk && AA.sdk.autoFixSource) {
          const fx = AA.sdk.autoFixSource(spl, r.issues);
          if (fx.fixed > 0) { spl = fx.src; r = await applyCode(spl); }
        }
      }
      state.genSource = 'llm';
      Host.say(r.ok ? 'LLM GENERATED STUDIO: ' + state.title : 'LLM GENERATED WITH WARNINGS — CHECK DIAGNOSTICS');
      return { ok: r.ok, source: 'llm', spl };
    } catch (e) {
      Host.say('LLM UNAVAILABLE (' + String(/** @type {any} */ (e).message || e).slice(0, 32) + ') — USING OFFLINE COMPOSER');
    } finally {
      state.genBusy = false;
    }
  }
  const spl = composeStudioFromIdea(idea);
  const r = await applyCode(spl);
  state.genSource = 'offline';
  Host.say('GENERATED STUDIO: ' + state.title + (state.effects.length ? ' (+ ' + state.effects[0].type + ')' : ''));
  return { ok: r.ok, source: 'offline', spl };
}

const LLM_PRESETS = {
  OFFLINE: { label: 'OFFLINE', endpoint: '', model: 'offline-composer', apiKey: '' },
  OLLAMA: { label: 'OLLAMA', endpoint: 'http://localhost:11434/v1/chat/completions', model: 'qwen2.5-coder:7b' },
  OPENAI: { label: 'OPENAI', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  GEMINI: { label: 'GEMINI', endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', model: 'gemini-2.5-flash' },
};

/** Offline iterative studio refiner: mutates the CURRENT studio tree, voices, effects, and reactions
 * @param {string} rawIdea @returns {{ changes: string[], spl: string }} */
function refineStudioFromIdea(rawIdea) {
  const idea = String(rawIdea || '').trim();
  const low = idea.toLowerCase();
  const has = (/** @type {RegExp} */ re) => re.test(low);
  /** @type {string[]} */
  const changes = [];
  pushUndo();

  // 1. Additive widgets docked cleanly onto the current studio
  /** @type {{ re: RegExp, kind: string, label: string, side: 'right' | 'bottom' }[]} */
  const widgetAdds = [
    { re: /\bmixer\b|\bfaders?\b/, kind: 'mixer', label: 'MIXER', side: 'bottom' },
    { re: /\bauto(mation)?\b|\bsweep\b|\blane\b/, kind: 'auto_lane', label: 'FILTER LANE', side: 'bottom' },
    { re: /\bkeys?\b|\bkeyboard\b/, kind: 'keyboard', label: 'KEYS', side: 'bottom' },
    { re: /\bxy\b|\bpad\b/, kind: 'xy_pad', label: 'XY PAD', side: 'right' },
    { re: /\bchip\b|\bmacro/, kind: 'chip_macros', label: 'CHIP MACROS', side: 'right' },
    { re: /\bfifths?\b|\bcircle\b|\bchords?\b/, kind: 'fifths', label: 'FIFTHS', side: 'right' },
    { re: /\bvideo\b|\bvisual/, kind: 'video', label: 'VIDEO', side: 'right' },
    { re: /\bnote\b|\bpiano\b|\broll\b/, kind: 'note_editor', label: 'NOTE EDITOR', side: 'right' },
    { re: /\bstage\b/, kind: 'sound_stage', label: 'STAGE', side: 'right' },
    { re: /\bform\b|\bsections?\b|\bost\b/, kind: 'song_form', label: 'SONG FORM', side: 'bottom' },
  ];
  const leaves = flattenLeaves();
  const anchor = leaves.length ? (leaves[leaves.length - 1].panelPath || leaves[leaves.length - 1].path) : 'r';
  for (const wa of widgetAdds) {
    if (!has(wa.re)) continue;
    const already = leaves.some(lf => lf.node && lf.node.kind === wa.kind);
    if (!already) {
      const pal = paletteOf(wa.kind);
      dockDrop(anchor, wa.side, pal.make());
      changes.push('+' + wa.label);
    }
  }
  if (has(/\bscope\b|\bwave(form)?\b|\bspectrum\b|\bvisualizer\b/)) {
    dockDrop(anchor, 'bottom', { kind: 'panel', title: 'LIVE SCOPE', color: 'play', body: { kind: 'canvas', title: 'SCOPE', shapes: [
      { shape: 'scope', x: 0.04, y: 0.14, w: 0.92, h: 0.72, color: 'play', label: 'AUDIO' },
    ] } });
    changes.push('+SCOPE');
  }
  if (has(/\bgravity\b|\bbounce\b|\bphysics\b|\bparticle/)) {
    dockDrop(anchor, 'right', { kind: 'panel', title: 'FALLING NOTES', color: 'amber', body: { kind: 'canvas', title: 'GRAVITY', shapes: [
      { shape: 'bounce', x: 0.25, y: 0.2, r: 0.06, vx: 0.34, vy: 0.42, label: 'ARP', color: 'amber', on_hit: { do: 'scale_note', track: 1, degree: 0, oct: 4, vel: 96 } },
      { shape: 'bounce', x: 0.72, y: 0.3, r: 0.06, vx: -0.28, vy: 0.51, label: '5TH', color: 'play', on_hit: { do: 'scale_note', track: 1, degree: 4, oct: 4, vel: 92 } },
    ] } });
    changes.push('+GRAVITY');
  }

  // 2. Effect inserts added or swapped
  /** @type {[RegExp, string, number, number[]][]} */
  const fxMap = [
    [/\btape\b/, 'FUZZLAB', 58, studioPart('FUZZLAB', 'tape')],
    [/\bvinyl\b|\blofi\b|\blo-fi\b/, 'FUZZLAB', 56, studioPart('FUZZLAB', 'vinyl')],
    [/\bping|\bdub\b|\becho\b|\bdelay\b/, 'DELAYLAB', 60, studioPart('DELAYLAB', 'ping-pong')],
    [/\bdrive\b|\bdistort|\bfuzz\b|\bacid\b/, 'FUZZLAB', 52, studioPart('FUZZLAB', 'drive')],
    [/\bcrush|\bbit\b|\bglitch\b/, 'FUZZLAB', 48, studioPart('FUZZLAB', 'crusher')],
    [/\bflang/, 'MODLAB', 50, studioPart('MODLAB', 'flanger')],
    [/\bwah\b/, 'FILTERLAB', 55, studioPart('FILTERLAB', 'wah')],
    [/\bvhs\b/, 'FUZZLAB', 54, studioPart('FUZZLAB', 'vhs')],
    [/\btrance\b|\bgate\b/, 'BEATLAB', 62, studioPart('BEATLAB', 'trance gate')],
    [/\bring\b/, 'MODLAB', 45, studioPart('MODLAB', 'ring mod')],
  ];
  for (const [re, type, mix, params] of fxMap) {
    if (!has(re)) continue;
    const idx = state.effects.findIndex(e => String(e && e.type || '').toUpperCase() === type);
    if (idx < 0) {
      state.effects.push({ track: 1, type, mix, params });
      changes.push('+' + type + ' FX');
    } else {
      state.effects[idx].mix = mix;
    }
    break;
  }

  // 3. Voice tone sculpting
  const ensureVoice = () => {
    if (!state.voices.length) state.voices.push({ track: 1, preset: '', cutoff: 0.62, res: 0.30, drive: 0.20, space: 0.42 });
    return state.voices[0];
  };
  if (has(/\bdark|\bwarm|\bmellow|\bsoft/)) { const v = ensureVoice(); v.cutoff = Math.max(0.18, Number(v.cutoff ?? 0.6) - 0.22); changes.push('WARMER VOICE'); }
  if (has(/\bbright|\bsharp|\bopen|\bcrisp/)) { const v = ensureVoice(); v.cutoff = Math.min(0.95, Number(v.cutoff ?? 0.5) + 0.24); changes.push('BRIGHTER VOICE'); }
  if (has(/\bacid\b|\bsquelch|\breson/)) { const v = ensureVoice(); v.res = 0.82; v.drive = Math.max(0.55, Number(v.drive ?? 0.2)); changes.push('ACID RES'); }
  if (has(/\bspace\b|\breverb\b|\bwet\b|\bdream|\bambient/)) { const v = ensureVoice(); v.space = 0.86; changes.push('DEEP SPACE'); }
  if (has(/\bdry\b|\btight\b|\bpunch/)) { const v = ensureVoice(); v.space = 0.14; changes.push('DRY TIGHT'); }

  // 4. Generative & reactive additions
  if (has(/\beuclid|\bpoly|\bdrum|\bbeat/)) {
    if (!state.reactions.some(r => r && r.do === 'euclid')) {
      state.reactions.push({ on: 'beat', every: 0.25, do: 'euclid', hits: 5, steps: 16, track: 0, midi: 36, vel: 108 });
      changes.push('+EUCLID');
    }
  }
  if (has(/\barp|\bmelod|\bcycle/)) {
    if (!state.reactions.some(r => r && r.do === 'scale_cycle')) {
      state.reactions.push({ on: 'beat', every: 0.5, do: 'scale_cycle', track: 1, degrees: [0, 2, 4, 6], oct: 4 });
      changes.push('+ARP');
    }
  }
  if (!changes.length) {
    // Default helpful refinement: add an XY pad + brighten space
    const v = ensureVoice();
    v.space = Math.min(0.9, Number(v.space ?? 0.4) + 0.2);
    if (!leaves.some(lf => lf.node && lf.node.kind === 'xy_pad')) {
      dockDrop(anchor, 'right', paletteOf('xy_pad').make());
    }
    changes.push('+XY PAD & SPACE');
  }

  return { changes, spl: toSPL() };
}

/** Iteratively refine the current studio (BYOK/Ollama with current SPL context, or offline refiner)
 * @param {string} [rawIdea] @returns {Promise<{ ok: boolean, source: 'llm' | 'offline', changes: string[], spl: string }>} */
async function refineStudio(rawIdea) {
  const idea = String(rawIdea != null ? rawIdea : state.idea).trim() || 'add tape delay and mixer';
  state.idea = idea;
  state.mode = 'code';
  const cfg = getLlmConfig();
  if (cfg.endpoint) {
    state.genBusy = true;
    try {
      const fullPrompt = buildPrompt() + '\n\n## Refinement Task\nModify the CURRENT SPL studio above to fulfill this request while preserving its existing widgets and structure:\n' + idea;
      let raw = await fetchLlmSpl(fullPrompt, cfg);
      let spl = raw.replace(/^```(?:spl)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
      let r = await applyCode(spl);
      if (!r.ok && r.issues.length && AA.sdk && AA.sdk.autoFixSource) {
        const fx = AA.sdk.autoFixSource(spl, r.issues);
        if (fx.fixed > 0) { spl = fx.src; r = await applyCode(spl); }
      }
      state.genSource = 'llm';
      Host.say(r.ok ? 'LLM REFINED: ' + state.title : 'LLM REFINED WITH WARNINGS');
      return { ok: r.ok, source: 'llm', changes: ['LLM'], spl };
    } catch (e) {
      Host.say('LLM UNAVAILABLE — APPLYING OFFLINE REFINE');
    } finally {
      state.genBusy = false;
    }
  }
  const { changes, spl } = refineStudioFromIdea(idea);
  const r = await applyCode(spl);
  state.genSource = 'offline';
  Host.say('REFINED ' + state.title + ': ' + changes.join(', '));
  return { ok: r.ok, source: 'offline', changes, spl };
}

/** Snapshot current studio state into an A/B/C prototype slot */
function snapshotSlot() {
  return clone({
    title: state.title,
    tree: state.tree,
    automation: state.automation,
    reactions: state.reactions,
    lesson: state.lesson,
    voices: state.voices,
    effects: state.effects,
    keys: state.keys,
    midi_cc: state.midi_cc,
    codeSrc: state.codeSrc,
    idea: state.idea,
    genSource: state.genSource,
  });
}

/** Switch live between A / B / C prototype slots (forking current slot into an empty slot on first visit)
 * @param {number} idx */
function switchSlot(idx) {
  const nextIdx = Math.max(0, Math.min(2, idx | 0));
  state.slots[state.slot] = snapshotSlot();
  if (nextIdx === state.slot) return state.slot;
  const tag = ['A', 'B', 'C'][nextIdx];
  state.slot = nextIdx;
  const snap = state.slots[nextIdx];
  if (snap) {
    state.title = String(snap.title || 'MY STUDIO');
    state.tree = normalizeTree(clone(snap.tree));
    state.automation = clone(snap.automation || []);
    state.reactions = clone(snap.reactions || []);
    state.lesson = clone(snap.lesson || []);
    state.voices = clone(snap.voices || []);
    state.effects = clone(snap.effects || []);
    state.keys = clone(snap.keys || []);
    state.midi_cc = clone(snap.midi_cc || []);
    state.idea = String(snap.idea || '');
    state.genSource = String(snap.genSource || '');
    state.codeSrc = String(snap.codeSrc || toSPL());
    state.codeError = '';
    const v = AA.sdk && AA.sdk.validateSpec ? AA.sdk.validateSpec({ title: state.title, surface: 'sdk', layout: state.tree, automation: state.automation, reactions: state.reactions, voices: state.voices, effects: state.effects, keys: state.keys, midi_cc: state.midi_cc }) : { ok: true, errors: [] };
    state.codeIssues = v.errors || [];
    if (AA.sdk && AA.sdk.setBindings) AA.sdk.setBindings({ keys: state.keys, midi_cc: state.midi_cc });
    if (AA.sdk && AA.sdk.applyCartridgeSound) void AA.sdk.applyCartridgeSound({ track: U.track | 0, voices: state.voices, effects: state.effects });
    Host.say('SLOT ' + tag + ': ' + state.title);
  } else {
    state.slots[nextIdx] = snapshotSlot();
    Host.say('FORKED INTO SLOT ' + tag + ' — EDIT OR REFINE TO A/B COMPARE');
  }
  return state.slot;
}

const PLAY_WIDGET_MAP = /** @type {Record<string, { kind: string, title: string, color: Colour }>} */ ({
  solar: { kind: 'solar_orbits', title: 'SOLAR ORBITS', color: 'amber' },
  subway: { kind: 'subway_map', title: 'HARMONIC SUBWAY', color: 'mB' },
  duet: { kind: 'call_response', title: 'CALL & RESPONSE', color: 'play' },
  garden: { kind: 'rhythm_garden', title: 'RHYTHM GARDEN', color: 'mG' },
  storyboard: { kind: 'storyboard', title: 'STORYBOARD', color: 'mP' },
  pocket: { kind: 'pocket_play', title: 'POCKET PLAY', color: 'mO' },
  jam: { kind: 'sound_stage', title: 'JAM STAGE', color: 'play' },
});

/** Open the builder, optionally importing the currently open SDK room or Play Studio
 * @param {{ fromRoom?: boolean, fromPlay?: string, template?: string, mode?: 'design' | 'code' | 'live' }} [opts] */
function openBuilder(opts) {
  const fromRoom = !!(opts && opts.fromRoom);
  const fromPlay = opts && opts.fromPlay ? String(opts.fromPlay) : '';
  const spec = fromRoom ? /** @type {any} */ (A.room && A.room()) : null;
  state.automation = [];
  state.reactions = [];
  state.lesson = [];
  state.voices = [];
  state.effects = [];
  state.keys = [];
  state.midi_cc = [];
  if (fromPlay && PLAY_WIDGET_MAP[fromPlay]) {
    const pw = PLAY_WIDGET_MAP[fromPlay];
    if (C.can('studio.leave', {})) C.exec('studio.leave', {});
    state.title = 'MY ' + pw.title;
    state.tree = normalizeTree({
      kind: 'split_v', weights: [1, 13], items: [
        { kind: 'jam_bar' },
        { kind: 'split_v', weights: [4, 2], items: [
          { kind: 'panel', title: pw.title, color: pw.color, body: { kind: pw.kind } },
          { kind: 'panel', title: 'AUTOMATION · {track}', color: 'amber', body: { kind: 'auto_lane', target: { track: U.track | 0, param: 'cutoff', label: 'FILTER' } } },
        ] },
      ],
    });
    state.fromRoomId = '';
  } else if (spec && spec.surface === 'sdk' && spec.layout) {
    state.title = String(spec.title || 'MY STUDIO').replace(/^MY\s+/i, '');
    if (!state.title.startsWith('MY ')) state.title = 'MY ' + state.title;
    state.tree = normalizeTree(clone(spec.layout));
    state.automation = Array.isArray(spec.automation) ? clone(spec.automation) : [];
    state.reactions = Array.isArray(spec.reactions) ? clone(spec.reactions) : [];
    state.lesson = Array.isArray(spec.lesson) ? clone(spec.lesson) : [];
    state.voices = [].concat(spec.voice ? [clone(spec.voice)] : [], Array.isArray(spec.voices) ? clone(spec.voices) : []);
    state.effects = [].concat(spec.effect ? [clone(spec.effect)] : [], Array.isArray(spec.effects) ? clone(spec.effects) : []);
    state.keys = Array.isArray(spec.keys) ? clone(spec.keys) : [];
    state.midi_cc = Array.isArray(spec.midi_cc) ? clone(spec.midi_cc) : [];
    state.fromRoomId = String(U.room.id || '');
    if (U.room.id) C.exec('studio.leave', {});
  } else {
    const tplName = String((opts && opts.template) || 'HARMONY').toUpperCase();
    const tpl = TEMPLATES[tplName] || TEMPLATES.HARMONY;
    state.title = tpl.title;
    state.tree = normalizeTree(tpl.tree());
    state.fromRoomId = '';
  }
  state.sel = 'r';
  const leaves = flattenLeaves();
  if (leaves.length) state.sel = leaves[0].panelPath || leaves[0].path;
  state.undoStack.length = 0;
  state.redoStack.length = 0;
  state.drag = null;
  state.mode = opts && (opts.mode === 'code' || opts.mode === 'live') ? opts.mode : 'design';
  state.slot = 0;
  state.slots = [null, null, null];
  state.llmOpen = false;
  syncCodeFromTree();
  state.slots[0] = snapshotSlot();
  state.active = true;
}

function closeBuilder() {
  state.active = false;
  state.drag = null;
}

AA.sdkBuilder = {
  PALETTE, CATEGORIES, TEMPLATES, PARAM_KINDS, PANEL_COLORS, TITLE_PRESETS, ACTION_PRESETS, LLM_PRESETS,
  state, clone, paletteOf, labelOf, getNode, setNode, parentPathOf, normalizeTree,
  pushUndo, undo, redo, dockDrop, deleteNode, moveNode, resizeSplit, setProp, wrapPanel, unwrapPanel,
  flattenLeaves, swapLeaf, toSPL, syncCodeFromTree, applyCode, autoFixCode, buildPrompt, copyPrompt, pasteCode,
  getLlmConfig, setLlmConfig, composeStudioFromIdea, generateStudio, refineStudioFromIdea, refineStudio,
  snapshotSlot, switchSlot,
  openBuilder, closeBuilder,
};

C.defs('studios', [
  { id: 'sdk.builder', args: { fromRoom: 'int?', fromPlay: 'str?', template: 'str?', mode: 'str?' }, label: 'STUDIO BUILDER', icon: 'pencil',
    tip: 'Open the typed drag-and-drop Studio UI Builder & Live SPL Playground',
    gen: () => ({}),
    run: (c, a) => {
      const m = a.mode === 'code' || a.mode === 'live' ? a.mode : undefined;
      openBuilder({ fromRoom: !!a.fromRoom, fromPlay: a.fromPlay ? String(a.fromPlay) : undefined, template: a.template ? String(a.template) : undefined, mode: m });
      if (C.can('go.studios', {})) C.exec('go.studios', {});
      Host.say(m === 'code' ? 'LIVE SPL PLAYGROUND: DESCRIBE OR EDIT SPL LEFT, PLAY LIVE RIGHT' : 'STUDIO BUILDER: DRAG WIDGETS ONTO PANEL EDGES TO SPLIT OR TAB');
    } },
  { id: 'sdk.builder.close', args: {}, label: 'LEAVE', icon: 'left', tip: 'Exit Studio Builder back to Stellate Studios',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({}),
    run: () => { closeBuilder(); } },
  { id: 'sdk.builder.mode', args: { mode: 'str?' }, label: 'MODE', icon: 'play', tip: 'Switch between DESIGN, CODE + LIVE Playground, and FULL LIVE modes',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', needs: () => state.active ? null : ['sdk.builder', {}], gen: () => ({ mode: 'live' }),
    run: (c, a) => {
      const next = (a.mode === 'live' || a.mode === 'design' || a.mode === 'code')
        ? a.mode
        : (state.mode === 'design' ? 'code' : state.mode === 'code' ? 'live' : 'design');
      if (next === 'code' && state.mode !== 'code') syncCodeFromTree();
      state.mode = next;
      state.drag = null;
      Host.say(next === 'live' ? 'LIVE TEST MODE: PLAY AND TWEAK WIDGETS DIRECTLY' : next === 'code' ? 'CODE + LIVE PLAYGROUND: DESCRIBE OR EDIT SPL LEFT, PLAY LIVE RIGHT' : 'DESIGN MODE: DRAG WIDGETS TO DOCK, SPLIT, OR TAB');
    } },
  { id: 'sdk.builder.generate', args: { idea: 'str?' }, label: 'GENERATE', icon: 'star', tip: 'Generate a live custom SPL studio cartridge from a natural-language description',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({ idea: 'dub tonnetz filter sweep' }),
    run: async (c, a) => {
      await generateStudio(a.idea != null ? String(a.idea) : undefined);
      return null;
    } },
  { id: 'sdk.builder.refine', args: { idea: 'str?' }, label: 'REFINE', icon: 'pencil', tip: 'Iteratively mutate and extend the current studio from a natural-language prompt',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({ idea: 'add tape delay and mixer' }),
    run: async (c, a) => {
      await refineStudio(a.idea != null ? String(a.idea) : undefined);
      return null;
    } },
  { id: 'sdk.builder.slot', args: { slot: 'int' }, label: 'PROTOTYPE SLOT', icon: 'dup', tip: 'Hot-swap between A / B / C live studio prototypes without stopping playback',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({ slot: 1 }),
    run: (c, a) => { switchSlot(a.slot | 0); } },
  { id: 'sdk.builder.llmConfig', args: { endpoint: 'str?', apiKey: 'str?', model: 'str?', preset: 'str?', open: 'int?' }, label: 'LLM SETUP', icon: 'gear',
    tip: 'Give a language model of your own. The setting stays in this browser',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({}),
    run: (c, a) => {
      if (a.preset) {
        const p = /** @type {any} */ (LLM_PRESETS)[String(a.preset).toUpperCase()];
        if (p) {
          const saved = setLlmConfig({ endpoint: p.endpoint, model: p.model, apiKey: p.apiKey != null ? p.apiKey : undefined });
          Host.say(saved.endpoint ? 'LLM PRESET: ' + p.label + ' (' + saved.model + ')' : 'OFFLINE COMPOSER ACTIVE');
          return;
        }
      }
      if (a.endpoint != null || a.apiKey != null || a.model != null) {
        const saved = setLlmConfig({ endpoint: a.endpoint != null ? String(a.endpoint) : undefined, apiKey: a.apiKey != null ? String(a.apiKey) : undefined, model: a.model != null ? String(a.model) : undefined });
        Host.say(saved.endpoint ? 'LLM ENDPOINT SAVED: ' + saved.model : 'LLM ENDPOINT CLEARED (OFFLINE COMPOSER ACTIVE)');
        return;
      }
      if (a.open != null) {
        state.llmOpen = !!a.open;
      } else {
        state.mode = 'code';
        state.llmOpen = !state.llmOpen;
      }
      const cur = getLlmConfig();
      Host.say(cur.endpoint ? 'LLM SETUP: ' + cur.model : 'LLM SETUP: OFFLINE COMPOSER (PICK OLLAMA / OPENAI / GEMINI)');
    } },
  { id: 'sdk.builder.codeApply', args: { src: 'str?' }, label: 'APPLY SPL', icon: 'play', tip: 'Live-compile the SPL playground buffer into the studio preview',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', needs: () => state.active ? null : ['sdk.builder', { mode: 'code' }], gen: () => ({}),
    run: async (c, a) => {
      const r = await applyCode(a.src != null ? String(a.src) : undefined);
      if (r.ok) Host.say('LIVE PREVIEW UPDATED: ' + state.title);
      else if (r.error) Host.say('SPL ERROR: ' + r.error);
      else Host.say('COMPILED WITH ' + r.issues.length + ' SDK ISSUE(S) — PRESS AUTO-FIX');
      return null;
    } },
  { id: 'sdk.builder.autofix', args: {}, label: 'AUTO-FIX', icon: 'check', tip: 'Automatically repair unknown widget, param, or color names in SPL',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({}),
    run: async () => { await autoFixCode(); return null; } },
  { id: 'sdk.builder.prompt', args: {}, label: 'LLM PROMPT', icon: 'studyCode', tip: 'Copy complete LLM prototyping prompt (live spec + current SPL + diagnostics)',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({}),
    run: () => { copyPrompt(); } },
  { id: 'sdk.builder.paste', args: { src: 'str?' }, label: 'PASTE SPL', icon: 'open', tip: 'Paste SPL code from clipboard (or LLM reply) and live-compile it immediately',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({}),
    run: async (c, a) => { await pasteCode(a.src != null ? String(a.src) : undefined); return null; } },
  { id: 'sdk.builder.template', args: { name: 'str' }, label: 'TEMPLATE', icon: 'newdoc', tip: 'Load a starter Studio layout template',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', needs: () => state.active ? null : ['sdk.builder', {}], gen: () => ({ name: 'CHIP' }),
    run: (c, a) => {
      const tpl = TEMPLATES[String(a.name || 'HARMONY').toUpperCase()];
      if (!tpl) return;
      pushUndo();
      state.title = tpl.title;
      state.tree = normalizeTree(tpl.tree());
      state.automation = []; state.reactions = []; state.lesson = []; state.voices = []; state.effects = [];
      const leaves = flattenLeaves();
      state.sel = leaves.length ? leaves[0].panelPath : 'r';
      syncCodeFromTree();
      Host.say('LOADED TEMPLATE: ' + tpl.title);
    } },
  { id: 'sdk.builder.add', args: { kind: 'str', side: 'str?' }, label: 'ADD WIDGET', icon: 'plus',
    tip: 'Add a typed SDK widget to the studio layout',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', needs: () => state.active ? null : ['sdk.builder', {}], gen: () => ({ kind: 'xy_pad', side: 'right' }),
    run: (c, a) => {
      const pal = paletteOf(String(a.kind || 'note_editor'));
      const side = /** @type {'left'|'right'|'top'|'bottom'|'tab'|'replace'} */ (
        ['left', 'right', 'top', 'bottom', 'tab', 'replace'].includes(String(a.side)) ? String(a.side) : (pal.bar ? 'top' : 'right'));
      const target = getNode(state.tree, state.sel) ? state.sel : 'r';
      dockDrop(target, side, pal.make());
      syncCodeFromTree();
      Host.say('ADDED ' + pal.label);
    } },
  { id: 'sdk.builder.remove', args: { path: 'str?' }, label: 'REMOVE', icon: 'trash', tip: 'Remove the selected widget from the studio',
    when: (c, a) => state.active && String(a.path || state.sel || 'r') !== 'r' && !!getNode(state.tree, String(a.path || state.sel)), whyNot: () => state.active ? 'Choose a widget of the studio first' : 'Studio Builder is not open', gen: () => ({}),
    run: (c, a) => { deleteNode(String(a.path || state.sel || 'r')); syncCodeFromTree(); } },
  { id: 'sdk.builder.undo', args: {}, label: 'UNDO', icon: 'left', tip: 'Undo last layout change',
    when: () => !!state.active && state.undoStack.length > 0, whyNot: () => 'Nothing to undo', gen: () => ({}),
    run: () => { undo(); syncCodeFromTree(); } },
  { id: 'sdk.builder.redo', args: {}, label: 'REDO', icon: 'right', tip: 'Redo layout change',
    when: () => !!state.active && state.redoStack.length > 0, whyNot: () => 'Nothing to redo', gen: () => ({}),
    run: () => { redo(); syncCodeFromTree(); } },
  { id: 'sdk.builder.openSpl', args: {}, label: 'VIEW SPL', icon: 'studyCode', tip: 'Generate SPL script and open it in the SPL Editor',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', gen: () => ({}),
    run: () => {
      const src = state.mode === 'code' && state.codeSrc ? state.codeSrc : toSPL();
      const slug = state.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-studio';
      closeBuilder();
      if (A.splEdit) A.splEdit(src, 'studios/my-' + slug);
      Host.say('GENERATED SPL STUDIO SCRIPT · PRESS RUN TO LAUNCH');
    } },
  { id: 'sdk.builder.save', args: {}, label: 'SAVE & RUN', icon: 'play', tip: 'Save as SPL Studio on your shelf and launch it live',
    when: () => !!state.active, whyNot: () => 'Studio Builder is not open', needs: () => state.active ? null : ['sdk.builder', {}], gen: () => ({}),
    run: async () => {
      const src = state.mode === 'code' && state.codeSrc ? state.codeSrc : toSPL();
      closeBuilder();
      if (A.roomRun) {
        const id = await A.roomRun(src);
        Host.say('SAVED & LAUNCHED STUDIO: ' + state.title + ' (' + id + ')');
      }
      return null;
    } },
]);
C.hints('studios', () => {
  if (!state.active) return [];
  const out = [
    { command: 'sdk.builder.add', args: { kind: 'xy_pad', side: 'right' }, why: 'Add an interactive musical control or visual stage' },
    { command: 'sdk.builder.mode', args: { mode: state.mode === 'code' ? 'live' : 'code' }, why: state.mode === 'code' ? 'Test the tiny app live' : 'Inspect and edit the generated SPL code' },
    { command: 'sdk.builder.save', args: {}, why: 'Save and launch the studio app' },
  ];
  return out;
});
})();
