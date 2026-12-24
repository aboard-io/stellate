// @ts-check
// What the map can show before it hands a place to its editor. See docs/ZUI-COMPONENTS.md. GPL-3.0-or-later
(function (root) {
'use strict';
/** @typedef {import('./index').LockTraits} LockTraits */
/** @param {number} width @param {number} height @param {LockTraits['scroll']} scroll @param {LockTraits['zoom']} [zoom] @returns {LockTraits} */
const size = (width, height, scroll, zoom = 'none') => ({ width, height, scroll, zoom });
// Forms wrap. Only a surface with meaningful coordinates of its own gets a pinch.
const form = size(640, 520, 'y'), page = size(760, 680, 'y'), desk = size(1080, 640, 'both');
const time = size(1080, 560, 'both', 'x'), grid = size(960, 600, 'both', 'both');
/** @param {string} far @param {string} near @param {LockTraits | null} [lock] */
const show = (far, near, lock = null) => ({ far, near, lock });
const api = {
  // The page's kinds work even before a source can distinguish the jobs inside a card or a tile.
  row: show('Lane trace', 'Values at bar positions and playhead', time),
  rowhead: show('Lane flag', 'Unit, range and visibility', form),
  part: show('Repeat bracket', 'Scene span, repetitions and linked parts', form),
  plus: show('Open cross', 'Destination and proposed addition', form),
  drawer: show('Module stack', 'Active modules and current values', desk),
  clip: show('Cut waveform', 'Trimmed peaks or events, fades and source range', time),
  region: show('Stepped notes', 'Pitches, lengths, velocities and shared uses', grid),
  moves: show('Wave over dots', 'Enabled lanes, points and depths in time', time),
  card: show('Dial arc', 'Parameter values and bypass state', form),
  pick: show('Forked cross', 'Available groups and target', form),
  track: show('Instrument stripe', 'Regions and devices aligned to bars'),
  head: show('Speaker tab', 'Track colour, level, mute and solo', form),
  place: show('Door frame', 'Tool subject and current selection', desk),
  folder: show('Tabbed outline', 'Child marks, names and counts'),
  tile: show('Shelf tag', 'Item facts, preview state and destination', page),
  chapter: show('Folded page', 'Section headings and flowing text', page),

  // A more specific kind replaces the general one. It never adds another lock inside it.
  song: show('Stacked timelines', 'Tracks, parts, loop and playhead', time),
  transport: show('Play triangle', 'Position, tempo, loop and running state'),
  files: show('Binding rings', 'Name, key, tempo and save state', form),
  chords: show('Key stack', 'Voicings, durations and shared progression', time),
  transitions: show('Joined wedges', 'Boundary, span and amount', time),
  feel: show('Six contours', 'Energy and feel curves per part', time),
  tempo: show('Pendulum', 'Tempo points and ramps in bars', time),
  video: show('Film perforations', 'Scene lengths, cuts and current frame', time),
  playing: show('Offset ticks', 'Division, swing, glide and pitch', form),
  pad: show('Hit square', 'Pad envelope, tuning and level', form),
  sound: show('Source cone', 'Active layers, patch name and gain', page),
  operator: show('Oscillator cycle', 'Source type, pitch, level and envelope', form),
  filter: show('Bent slope', 'Mode, cutoff and resonance', form),
  shape: show('Attack peak', 'Envelope stages by active layer', form),
  colour: show('Clipped crest', 'Drive, grit, age and width', form),
  effect: show('Effect family glyph', 'Measured response, wet amount and bypass', form),
  tone: show('Three bands', 'Equalisation curve and band gains', form),
  strip: show('Twin rails', 'Meter, fader, pan and sends', form),
  bus: show('Return arrow', 'Assigned effect, feed and return level', form),
  master: show('Output funnel', 'Enabled stages, ceiling and output peak', page),
  mixing: show('Fader bank', 'Channels, groups, routes and reduction', desk),
  perform: show('Hand over keys', 'Held keys, active moves, loop and take', desk),
  plugin: show('Plug pins', 'Loaded device, status and exposed values', page),
  modulation: show('Paired arrows', 'Source, target, amount and active range', page),

  compose: show('Sprouting bars', 'Draft form, idea and genre', page),
  harmony: show('Chord wheel', 'Selected chord and possible continuations', desk),
  tuning: show('Offset ladder', 'Intervals and deviations for this scope', page),
  score: show('Staff', 'Current measures and selected voices', grid),
  remix: show('Launch matrix', 'Queued and sounding cells', desk),
  decks: show('Two discs', 'Deck positions, tempos and crossfade', desk),
  export: show('Arrow through rim', 'Range, format and job progress', form),
  face: show('Instrument profile', 'Playing position and microphone placement', desk),
  neuron: show('Four lobes', 'Voice mix, routing and envelope', desk),
  recording: show('Take reel', 'Clips, selected range and take lanes', time),
  io: show('Opposed sockets', 'Port assignments and connection state', desk),
  script: show('Prompt chevron', 'Draft lines and diagnostics', size(960, 680, 'both')),
  learn: show('Open book', 'Exercise, last attempt and progress', page),
  first: show('Outlined steps', 'Draft pattern and completed steps', page),
  notation: show('Note on ledger', 'Drill, current example and result', page),
  sight: show('Paired staves', 'Practice passage, tempo and progress', time),

  preset: show('Patch contour', 'Preview copy, changes and chosen track', page),
  genre: show('Rhythm fan', 'Family, year and pattern facts', page),
  project: show('Bound tracks', 'Saved parts, duration and track count', page),
  picture: show('Framed landscape', 'Still frame and destination scene', page),
  command: show('Return hook', 'Arguments, availability and effect on selection', form),
  picker: show('Indexed list', 'Groups, match count and current choice', page),
  studio: show('Workbench', 'Current study, parameters and output', desk),
  loop: show('Broken ring', 'Active steps, length and held changes', page),
  lab: show('Flask', 'Experiment state and last result', desk),
  rack: show('Patched rails', 'Module order, connected sockets and active paths', grid),
  matrix: show('Pin grid', 'Row and column routes with amounts', grid),
  patch: show('Linked diamonds', 'Units, signal directions and joints', grid),
  cube: show('Isometric box', 'Slices, path and current coordinate', desk),
  life: show('Cell cluster', 'Live cells, rule and generation', grid),
  tape: show('Threaded spools', 'Head positions, loop path and speed', desk),
  classic: show('Keybed', 'Program, keys and step lights', desk),

  // Parts belong to the surrounding editor. A second lock would steal its gestures.
  icon: show('Family outline', 'Item identity and status'),
  'sub-lines': show('Linked dots', 'Note conditions and groups'),
  'sub-life': show('Rule stencil', 'Rule and seed selection'),
  'sub-life-grid': show('Cell lattice', 'Active cells in the pattern'),
  'video-row': show('Frame ticks', 'Scene spans and cuts'),
  'video-desk': show('Framed layers', 'Scene layers and current frame', time),
  net: show('Branching units', 'Active corner, joints and unit inputs', grid),
  stepper: show('Opposed ticks', 'Current step and limits'),
  stage: show('Crosshair', 'Last plotted points and cursor'),
  energy: show('Rising bars', 'Per-bar energy and track entries', time),
  button: show('Raised square', 'Action, enabled and pressed state'),
  choice: show('Split lozenge', 'Current option within its group'),
  menu: show('Three strokes', 'Group and chosen value'),
  field: show('Caret', 'Committed text and draft indicator'),
  knob: show('Radial tick', 'Value, unit and modulation arc'),
  fader: show('Vertical slot', 'Level and meter against range'),
  slider: show('Horizontal slot', 'Value and centre offset'),
  bar: show('Filled column', 'Proportion of range and value'),
  meter: show('Segmented stem', 'Latest level, peak and overload'),
  lamp: show('Halo dot', 'Driven state and source'),
  jack: show('Socket ring', 'Port role and connected ends'),
  cable: show('Curved lead', 'Endpoints, direction and strength'),
  module: show('Bolted plate', 'Named inputs, outputs and settings'),
  key: show('Ivory tooth', 'Pitch and held state'),
  step: show('Tick box', 'Gate, accent and current position'),

  product: show('Package outline', 'Folders and size by component'),
  file: show('Dog ear', 'Line lengths, symbols and source text', size(960, 680, 'both')),
  symbol: show('Brace pair', 'Declaration and body lines'),
  asset: show('Corner crop', 'Image, dimensions or audio duration', grid),
  component: show('Nested boxes', 'Rendered state and owning file', desk)
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasTraits = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
