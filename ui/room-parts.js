// WHAT EACH KIND OF ROOM IS DRAWN WITH (ui/room.html): a rack brings no lesson, a lesson no lab. tools/targets/web-bundle.mjs makes one
// file of each group. A new studio, lab or rack: its files in a group here, or in a group of its own. Defines window.S88RoomParts:
//   GROUPS         name: its scripts, in order       NEEDS   name: the groups that it uses, which come before it
//   STYLES         name: its styles. Those that are not here are every room's, in ui/room.html
//   of(id)         the groups of the room ID
//   need(...names) these groups and all they need, each once: a promise of when they have run
//   load           fn(src), a promise: how a script is brought in (the room says)
//   VIDEO          the labs that show or print the song's video: it is brought before they open
(function (root) {
'use strict';
/** @type {Record<string, string[]>} */
const GROUPS = {
  songs: ['song-runner.js'],
  base: ['kernel.js', 'kit/icons.js', 'kit/kit.js', 'kit/picker.js', 'kit/cube.js', 'drag-lock.js', 'kit/keybed.js', 'kit/typed.js', 'kit/plain.js', 'surface-kit.js', 'surface-filter-plot.js', 'surface-meters.js', 'kit/hold.js', 'kit/controls.js',
    'kit/lettering.js', 'kit/parts.js', 'hw-controls.js', 'room-host.js'],
  lamps: ['kit/true-lamps.js'],
  labKit: ['kit/labs.js'],
  studio: ['kit/sdk-panels.js', 'kit/sdk-canvas.js', 'studio-runner.js'],
  steps: ['kit/step-row.js'],
  loop: ['kit/wave-view.js','loop-studio.js'],
  // (a lesson on a rack asks for the rack as well: ui/lesson-room.js)
  lesson: ['spl-bridge.js', 'learn-engine.js', 'kit/done.js', 'lesson-room.js', 'lesson-views.js', 'lesson-views-rack.js', 'lesson-views-decks.js', 'lesson-views-notes.js', 'theory-ring.js',
    'lesson-views-rhythm.js', 'lesson-views-words.js', 'lesson-views-writing.js', 'lesson-views-sound.js', 'lesson-views-chance.js', 'lesson-views-colour.js', 'lesson-views-chords.js', 'lesson-views-melody.js', 'lesson-views-pitch.js',
    'lesson-views-voices.js', 'lesson-views-acoustics.js', 'lesson-views-production.js', 'kit/course.js'],
  drones: ['drone-tubes.js', 'drone-desk.js', 'drone-machine.js'],
  drone: ['drone-lab.js'],
  builder: ['kit/pinch.js', 'machine-builder-teeth.js', 'machine-builder-metal.js', 'machine-builder-struck.js', 'machine-builder-art.js', 'machine-builder-card.js', 'machine-builder.js'],
  sextant: ['sextant.js'],
  eightyfive: ['stellate-85.js'],
  print: ['videotape.js'], // (it hands the film to the commands of every lab that prints on it)
  tape: ['room/camera-safe.js', 'tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js'],
  paper: ['kit/sketch-paper.js'],
  sketch: ['west-distributor.js', 'synthbook-sheet.js'],
  mono3: ['mono3-dsp.js', 'mono3.js'],
  synthbook: ['kit/sketch-scene.js', 'synthbook/leaf.js', 'synthbook/page.js', 'synthbook.js'],
  light: ['kit/display.js', 'kit/display-boards.js'], // (light on displays: docs/DISPLAYS.md)
  rack: ['kit/rack-signals.js', 'kit/rack-looks.js', 'kit/lamp-places.js', 'kit/rack-faces.js', 'kit/switchback-art.js', 'kit/rack-dress.js', 'kit/hundred-panel.js', 'kit/rack-adapters.js', 'kit/keep.js', 'kit/classic-line.js', 'kit/classic-pegs.js',
    'kit/classic-panel.js', 'kit/rack-lab-face.js', 'kit/classic-drums.js', 'kit/drum-bench.js', 'kit/reach.js', 'kit/scene.js', 'kit/classic-hands.js', 'kit/classic-lay.js', 'kit/classics/pictured.js',
    ...['silverfish', 'snapper', 'basement', 'cricket', 'tandem', 'taproot', 'triphammer', 'telltale', 'boom', 'club', 'mayfly', 'sideboard', 'jacquard', 'glass', 'cascade', 'crate', 'walnut', 'quintet', 'fieldcase', 'chandelier', 'promenade', 'turnstile',
      'vespers', 'fever', 'orrery', 'wavecube', 'bellwether', 'roundelay', 'brigade', 'spindrift'].map(n => `kit/classics/${n}.js`),
    'kit/rack-lamps.js', 'kit/rack.js', 'kit/zoom.js', 'kit/rack-panel.js', 'rack-whole.js',
    'rack-matrix.js', 'rack-case.js', 'rack-cube.js', 'rack-studio.js'],
  rackDrone: ['kit/classics/dronelab.js'],
  rackBuilder: ['kit/classics/machinebuilder.js'],
  rackSextant: ['kit/classics/sextant.js'],
  rack85: ['kit/classics/eightyfive.js'],
  videoPanel: ['video-synth/panel.js'],
  'genre-studio': ['genre-studio-music.js', 'genre-studio-map.js', 'genre-studio-compiler.js', 'genre-studio-recipe.js', 'playground.js', 'playground-field.js', 'genre-studio.js'],
  shapes: ['shapes-map.js', 'shapes-lab.js'],
  labs: ['kit/life.js', 'life-lab.js', 'workshop.js', 'studio-labs.js'],
  benches: ['sound-workshops.js'],
  visuals: ['visual-lab.js'],
  track: ['track-studio.js'],
  previews: ['sys-previews.js', 'kit/genre-picks.js'],
  ink: ['print-ink.js'],
  sheets: ['sheets-panel.js'],
  stoats: ['stoats-art.js', 'stoats-land.js', 'stoats-easel.js', 'stoats-stage.js', 'stoats-book.js', 'stoats-coach.js', 'stoats-shelf.js', 'stoats.js'],
  lock: ['tuning-ui.js', 'lock-pick.js'],
  handwriting: ['handwriting-art.js', 'handwriting-sticky.js', 'handwriting.js', 'handwriting-sheet.js', 'handwriting-room.js'],
  'third-copy': ['third-copy-art.js', 'third-copy.js'],
  'advance-notice': ['advance-notice-art.js', 'advance-notice.js'],
  unruly: ['unruly-art.js', 'unruly.js'], // (frogs, tide, purl and proof)
  yard: ['yard-art.js', 'yard.js'],
  weather: ['weather-art.js', 'weather.js'],
  controls: ['controls-screen.js', 'controls-panel.js'],
  table: [], // (its things are files of their own: things())
};
/** @type {Record<string, string[]>} */
const NEEDS = { loop: ['steps', 'labKit'], drones: ['lamps'], light: ['lamps'], builder: ['steps'], handwriting: ['lock'], yard: ['lock'], drone: ['drones', 'labKit'], sketch: ['paper', 'lamps'], mono3: ['rack', 'sketch'], synthbook: ['mono3'], unruly: ['light'], sextant: ['light'], rack: ['light'],
  rackDrone: ['rack','drones'], rackBuilder: ['rack','builder'], rackSextant: ['rack','sextant'], rack85: ['rack','eightyfive'], lesson: ['previews', 'lamps', 'labKit'], labs: ['previews', 'labKit'], benches: ['labs', 'print'], visuals: ['labs'], tape: ['print'],
  track: ['studio'], table: ['tape', 'print', 'previews', 'light'], weather: ['ink', 'paper'], 'third-copy': ['sheets'], 'advance-notice': ['sheets'] };
/** @type {Record<string, string[]>} */
const STYLES = {
  steps: ['kit/step-row.css'],
  loop: ['kit/lesson-loop.css'],
  lesson: ['kit/lesson.css', 'kit/lesson-rack.css', 'kit/lesson-decks.css', 'kit/lesson-notes.css', 'theory-ring.css', 'kit/lesson-rhythm.css', 'kit/lesson-voices.css', 'kit/lesson-pitch.css', 'kit/lesson-melody.css',
    'kit/lesson-chords.css', 'kit/lesson-colour.css', 'kit/lesson-chance.css', 'kit/lesson-sound.css', 'kit/lesson-words.css', 'kit/lesson-writing.css'],
  synthbook: ['synthbook/page.css', 'synthbook/leaf.css'],
  table: ['kit/plain.css', 'room/hud/hud.css'],
  videoPanel: ['video-synth/panel.css'],
  'genre-studio': ['genre-studio.css'],
  shapes: ['shapes-lab.css'],
  controls: ['kit/plain.css', 'controls-panel.css'],
  visuals: ['visual-lab.css'],
};
for (const k of ['stoats', 'handwriting', 'third-copy', 'advance-notice', 'unruly', 'yard', 'weather']) STYLES[k] = ['kit/plain.css', k + '.css'];
/** the groups of a lab that has not one of its own name */
/** @type {Record<string, string[]>} */
const LABS = { playground:['genre-studio'], 'machine-builder': ['builder'], 'stellate-85': ['eightyfive'],
  motion: ['yard'], frogs: ['unruly'], tide: ['unruly'], purl: ['unruly'], proof: ['unruly'], radiophonic: ['benches'], 'chord-harp': ['benches'] };
const FACES = /** @type {Record<string, string>} */ ({ builder: 'builder', s85: 'eightyfive', drone: 'drone', frame: 'studio' });
const VIDEO = ['visuals']; // (a television of the Room asks for it when there is one: ui/videotape.js)

/** @param {string} id @returns {string[]} */
const of = id => {
  if (id === 'room') return of('lab:table');
  const [kind, name] = [id.split(':')[0], id.slice(id.indexOf(':') + 1)];
  if (kind === 'rack' || kind === 'sys') return ['rack', 'studio'];
  if (kind === 'lab') return ['labs', ...(LABS[name] || (GROUPS[name] ? [name] : []))];
  if (kind === 'track') return ['track', 'studio', FACES[root.parent.S88Hosts?.at(root.parent.S88.song, +name)?.def?.face] || 'studio'];
  return ['studio'];
};
/** the groups NAMES use, and they themselves, what is used first @param {string[]} names @returns {string[]} */
const whole = names => { const l = /** @type {string[]} */ ([]), add = (/** @type {string} */ n) => { if (l.includes(n)) return; for (const x of NEEDS[n] || []) add(x); l.push(n); }; for (const n of ['base', ...names]) add(n); return l; };
const things = () => ['kit/wave-view.js', 'room/camera.js', 'table/hands.js', 'table/tape.js', 'table/play-map.js', 'table/robot-kit.js', 'table/stand.js', 'room/synth-look-panel.js', 'room/synth-look-parts.js', 'room/synth-look.js', 'room/synth-panel.js', 'room/synth-live.js', 'room/synth.js', 'room/synth-hand.js', 'room/synth-look-console.js', 'room/desk.js', 'room/seq.js', 'room/cables.js', 'room/machine.js', 'room/optics-kit.js', 'room/optics.js', 'table/works.js', 'table/figures.js', 'table/piano-life.js', 'table/piano-roll.js', 'table/throw-hand.js', ...root.S88Tabletop.THINGS.filter((/** @type {{ id: string, native?: string }} */ t) => t.id !== 'automaton' && t.native !== 'fitted').map((/** @type {{ id: string }} */ t) => `table/things/${t.id}/look.js`), 'table/piano-hand.js', 'table/grip-hand.js', 'table/players.js', 'room/hud/springs.js', 'room/hud/sound.js', 'room/hud/label.js', 'room/hud/slide.js', 'room/hud/switch.js', 'room/hud/choice.js', 'room/hud/panel.js', 'room/hud/ring.js', 'room/hud/tray.js', 'room/hud/focus.js', 'room/hud/hud.js', 'room/session.js', 'table/page.js'];
// A saved or edited rack can contain several instruments, regardless of
// the address it opened at. Ask for their panels before drawing that graph.
const panels = new Map([['drone','rackDrone'], ['builder','rackBuilder'], ['sextant','rackSextant'], ['s85','rack85']]);
const loaded = new Set();
/** @param {{whole:{page?:string,lab?:string}}[]} list */
function rackFaces(list) {
  const names = new Set();
  for (const {whole} of list) {
    const group = whole.page ? 'sketch' : panels.get(whole.lab || '');
    if (group && !loaded.has(group)) names.add(group);
  }
  return names.size ? need(...names) : null;
}
const asked = /** @type {Map<string, Promise<void>>} */ (new Map());
const style = (/** @type {string} */ href) => new Promise(ok => { const l = root.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; root.document.head.append(l); });
const group = (/** @type {string} */ n) => { if (!asked.has(n)) asked.set(n, Promise.all([...(STYLES[n] || []).map(style), ...(n === 'table' ? things() : GROUPS[n]).map(f => root.S88RoomParts.load(f))]).then(() => { loaded.add(n); })); return asked.get(n); };
const need = (/** @type {string[]} */ ...names) => Promise.all(whole(names).map(group)).then(() => {});
root.S88RoomParts = { GROUPS, NEEDS, STYLES, VIDEO, of, whole, need, rackFaces, load: null };
})(typeof window !== 'undefined' ? window : globalThis);
