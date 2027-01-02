// Shared by docs:check and the screen-specific regression tests.
import { readFileSync } from 'node:fs';
import transforms from '../../ui/os/music/transforms.js';
import MarkdownIt from 'markdown-it';
import { labels, screenLabels, uiMenus } from './labels.mjs';

export const root = new URL('../../ui/', import.meta.url);
/** @param {string} path */
export const read = path => readFileSync(new URL(path, root), 'utf8');
const md = new MarkdownIt().enable('table');

// Italic choices in steps are names, never arbitrary quoted source text.
/** @type {Set<string>} */
const examples = new Set();
/** @param {unknown} value */
function collect(value) {
  if (!value || typeof value !== 'object') return;
  const name = Reflect.get(value, 'name');
  if (typeof name === 'string') examples.add(name.toLowerCase());
  Object.values(value).forEach(collect);
}
for (const file of ['library-index.json', 'presets/library.json', 'spl/theory/index.json']) collect(JSON.parse(read(file)));
/** @type {[string, RegExp][]} */
const exampleSources = [
  ['stellate-85-voices.js', /id: '[a-z]+', name: '([^']+)'/g],
  ['spl/faces/walnut.spl', /^\s*preset "([^"]+)"/gm], ['os/core/defs.js', /twelve\('([^']+)'/g],
  ['daw-blank.js', /name: '([^']+)'/g], ['os/doc/limits.js', /name: '([^']+)'/g],
  ['os/app/film-make.js', /name: '([^']+)'/g], ['drone-kinds.js', /name: '([^']+)'/g],
  ['os/music/transforms.js', /name: '([^']+)'/g],
];
for (const [file, pattern] of exampleSources) for (const [,name] of read(file).matchAll(pattern)) if (name) examples.add(name.toLowerCase());

// Some panels store their English labels in the instrument or the drawing.
const panels = {
  'samples.md':['room-sampler.js'],
  'aging.md':['spl/film/loss.spl'], 'builder.md':['machine-builder.js'], 'walnut.md':['spl/faces/walnut.spl'],
  'video-synth.md':['os/core/video-score.js'], 'video.md':['os/app/film-cut.js','kit/video-pictures.js'],
  'pictures.md':['kit/video-pictures.js'], 'timeline.md':['genre-qualities.js'],
  'fever.md':['kit/classics/fever.js'], 'milk-crate.md':['kit/classics/crate.js'],
  'semi-modulars.md':['kit/classics/triphammer.js','kit/classics/taproot.js','kit/classics/telltale.js','os/core/rack-whole.js'],
  'switchback.md':['spl/libraries/modular/switchback-control.spl','spl/libraries/modular/switchback-sound.spl','spl/libraries/modular/switchback.spl'],
  'racks.md':['rack-case.js','kit/classics/wavecube.js','os/core/rack-whole.js','os/core/rack-fx.js'], 'studios.md':['drone-lab.js','drone-voices.js','stellate-85.js','stellate-85-voices.js'],
};
const panelLabels = new Map();
for (const [page, files] of Object.entries(panels)) {
  const names = new Set();
  for (const file of files) {
    for (const [,name] of read(file).matchAll(/['">]([A-Z0-9+][\w .-]{1,44})['"<]/g)) names.add(name);
  }
  panelLabels.set(page, names);
}
// SWITCHBACK's panels print a row or a number after a word: f"RISE {l}" is RISE A to RISE D, f"IN {n}" is IN 1 to IN 8.
for (const file of panels['switchback.md']) for (const [,word] of read(file).matchAll(/f"([A-Z][A-Z ]*)\{[a-z]\}"/g))
  for (const mark of 'ABCD12345678') panelLabels.get('switchback.md').add(word + mark);
// The display draws these on its tabs and keys: a filter's number, a ring's two rows, KEPT and the telling that is kept.
panelLabels.get('fever.md').add('1');
for (const sign of ['1', '2', 'KEPT']) panelLabels.get('semi-modulars.md').add(sign);
// A crate's keys are the names of its recordings.
for (const name of ['DUST', 'SNARE']) panelLabels.get('milk-crate.md').add(name);
// The rhythm picker prints a percentage on the full-snap button.
for (const [,label] of read('lock-pick.js').matchAll(/btn\('snap-full','([^']+)'/g))
  panelLabels.get('studios.md').add(label);
// Program names come straight from the preset list, punctuation included.
panelLabels.set('transforms.md', new Set(transforms.PRESETS.map((/** @type {{name:string}} */ p) => p.name)));
// The timeline draws these button symbols directly.
for (const sign of ['+', '−', '×2']) if (labels.has(sign)) panelLabels.get('timeline.md').add(sign);
const extraPanel = {
  'cubes.md': ['Add a row on Y', 'Add a row on Z'],
  'delaylab.md': ['−'], 'freqlab.md': ['+', '−'], 'modlab.md': ['+'], 'pitchlab.md': ['+'],
  'racks.md': ['KEYS PLAY', 'WITH THE SONG', 'THE WHOLE PIECE', 'MATCH TRACK PATTERNS'],
  'recording.md': ['+', '−'], 'score.md': ['+', '−'],
  'studio-window.md': ['+'], 'studios.md': ['+', '↻', '↺', '141 %', '◀', '▶'],
  'sung-notes.md': ['Find notes again'], 'verblab.md': ['+'],
};
for (const [page, names] of Object.entries(extraPanel)) {
  if (!panelLabels.has(page)) panelLabels.set(page, new Set());
  for (const name of names) if (labels.has(name)) panelLabels.get(page).add(name);
}
// Whole panels share a prefix. For adjacent screens include only the controls the chapter visits.
/** @param {...string} groups */
const screen = (...groups) => new RegExp('^(?:' + groups.join('|') + ')$');
/** @type {Record<string, RegExp>} */
export const screens = {
  'tracks.md': screen(
    '(print|folder|dev|voice)-.*', 'dock-devices', 'alike-sounds-like-this', 'midi-to', 'track-add',
    'daw-(solo-short|mute-short|change-the-sound-item|change-over-the-song|replace-kit|microphone-item)',
    'daw-(rename|duplicate|move-up|move-down|drums|bass|section-playing|glide|master)',
    'app-(delete|undo|more|save)', 'script-(do-it|run-on-the-song)', 'mixer-(bus|the-whole-song)',
    'writing-glides', 'tree-when-joined', 'bounce-run',
  ),
  'mixing.md': screen(
    '(mixing|mixer|parts)-.*', 'dock-(mixer|fx|devices|whole|every-effect)',
    'daw-(console|balance-it-for-me|no-console|listen-on|in-time-hint|not-in-time)',
    'app-(undo|more|remove)', 'control-eq-curve', 'labs-(space-space-18|space-wait-0|free-100)', 'effects-library', 'midi-(to|own)', 'tree-(midi|verblab|limitlab)',
    'districts-add-effect', 'folder-labs', 'ref-door',
  ),
  'files.md': screen(
    'song-menu-(?!keymap-).*', 'tabs-(chords|video)', 'msetup-menu', 'shelves-yours',
    'app-(open|done|undo|redo)', 'note-files-.*', 'doc-cells-use-song',
  ),
  'phone.md': screen('app-arrange',
    'dock-(tracks|devices|fx|mixer)', 'track-clip', 'bar-browser', 'daw-(mute|solo)-short',
    'app-(undo|play|notation)', 'notes-pencil', 'tabs-(chords|video)', 'song-menu-(save-disk|open-file)', 'builder-settings',
  ),
  'first-song.md': screen(
    '(first|house|start|notes|export)-.*', 'folder-(start-here|composition|first-steps)', 'shelves-learn', 'bar-(browser|loop)',
    'app-(arrange|tempo|key-and-scale|play|delete|back-to-start|hear)', 'song-menu-(new-song|save|export)',
    'dock-(tracks|devices|mixer)', 'track-clip', 'playing-keys', 'daw-(change-the-sound-item|duplicate)',
    'writing-chords-triad', 'part-verse', 'tree-run', 'doc-cells-use-song',
  ),
  'timeline.md': screen(
    'rows-.*', 'track-(lanes|clip|new-clip)', 'bar-loop', 'app-(play|back-to-start|delete|remove|undo|swing)',
    'count-bars', 'daw-(rename|duplicate|make-this-one-different|repeat-it|move-earlier|move-later|chords|transition)',
    'districts-add-part', 'notes-add-notes-here', 'remix-filter-drop', 'tap-learn', 'tree-shift',
  ),
  'looper.md': screen(
    'dock-fx', 'looplab-(title|length|take|dub|close|stop-one|play)', 'app-(room|add)', 'room-kind-machines',
    'deck-(title|stop|mic|rec|play)',
  ),
  'midi-setup.md': /^msetup-|^voice-key-zones$|^dev-all$|^builder-settings$/,
  'builder.md': /^builder-|^app-(play|save|song)$/,
  'effects-rack.md': /^labs-|^labgrid-|^dock-|^districts-add-effect$/,
  'live.md': /^controls-(title|pads-clips)$|^rooms-remix$|^(app|daw|playing|folder|decks|remix|dock|track|tabs|bar|browse|live|shelves|keep)-/,
  "about-manual.md": screen("app-.*", "doc-.*", "shelves-.*", "fxface-as-it-starts", "labs-range-label", "song-menu-rename"),
  "access.md": screen('app-arrange', "doc-.*", "app-hear", "app-stop", "track-clip", "dock-fx"),
  "acid.md": screen("doc-.*", "folder-.*", "tree-.*", "shelves-songs"),
  "aging.md": screen("doc-.*", "labs-.*", "app-stop", "app-undo", "dock-devices", "dock-mixer", "deck-rec", "deck-stop"),
  "automation.md": screen("daw-.*", "doc-.*", "rows-.*", "track-.*", "writing-.*", "app-close", "notes-step"),
  "beatlab.md": screen("labs-.*", "dock-mixer"),
  "chips.md": screen("bar-.*", "finder-.*"),
  "chords.md": screen("chords-.*", "harmony-.*", "labs-.*", "snap-.*", "app-undo", "dock-mixer", "lesson-sound-r", "notes-snap"),
  "clocks.md": screen("tree-.*"),
  "commands.md": screen("shelves-.*"),
  "counterpoint.md": screen("folder-.*", "learn-.*", "lesson-.*", "app-undo", "shelves-learn"),
  "credits.md": /^$/,
  "cubes.md": screen("dev-.*", "wavecube-.*", "settings-.*", "tree-.*", "wave-.*", "app-done", "shelves-sounds"),
  "delaylab.md": screen("dock-.*", "labgrid-.*", "labs-.*", "lesson-chords-tap"),
  "documents.md": screen("doc-.*", "tree-.*"),
  "drum-kits.md": screen("daw-.*", "app-more", "harmony-does-change", "mixer-eq", "surface-channel", "dock-fx", "dock-mixer"),
  "effects.md": screen("dock-.*", "app-more", "clip-editor-grain"),
  "engineering.md": /^$/,
  "envelopes.md": screen("envelope-.*", "app-done", "daw-sweep", "moving-envelope", "rack-more"),
  "exporting.md": screen("export-.*", "song-menu-.*", "dock-mixer"),
  "filterlab.md": screen("dock-.*", "labs-.*", "fxface-live", "tree-filterlab", "video-room-add-an-effect"),
  "filters.md": screen("envelope-.*", "filter-.*", "app-add", "app-done", "daw-bright", "daw-edge", "dock-fx", "folder-labs", "moving-what-moves-what", "rack-more", "tree-filterlab"),
  "freqlab.md": screen("labs-.*", "fxface-listen"),
  "fuzzlab.md": screen("dock-.*", "labs-.*", "fxface-listen", "fxface-live", "tree-fuzzlab", "video-room-add-an-effect"),
  "generative.md": screen("bar-.*", "folder-.*", "life-.*", "tree-.*"),
  "genres.md": screen("bar-.*", "compose-.*", "folder-.*", "song-menu-.*", "app-more", "app-undo", "notes-write-left", "notes-write-right", "shelves-yours", "tree-piano"),
  "glossary.md": screen('app-arrange', "track-volume"),
  "grand-tour.md": screen("doc-.*", "app-hear", "daw-drums"),
  "choosing-an-instrument.md": screen("instruments-.*"),
  "instrument-panels.md": screen("model-.*", "dock-devices", "dev-all", "notes-write-do"),
  "lessons.md": screen("bar-.*", "folder-.*", "learn-.*", "app-more", "app-undo", "envelope-start-clap", "lesson-rack-hat", "lesson-rack-kick", "lesson-text-answer-down", "shelves-learn", "tablething-clavkeys-dial-soft-mark-0", "writing-lanes-slide"),
  "libraries.md": screen("fxface-listen"),
  "library.md": screen("alike-.*", "app-.*", "bar-.*", "finder-.*", "folder-.*", "library-.*", "script-.*", "shelves-.*", "synthbook-.*", "harmony-does-change"),
  "limitlab.md": screen("labs-.*", "dock-mixer"),
  "limits.md": screen("voice-.*", "rack-more"),
  "looplab.md": screen("labs-.*", "looplab-.*", "fxface-clipping", "dock-fx"),
  "making-changes.md": screen("app-.*", "daw-.*", "midi-.*", "song-menu-.*", "fxface-contour", "fxface-less", "rack-more", "track-clip", "track-volume"),
  "mangles.md": screen("writing-.*", "app-remove", "daw-make-this-one-different", "labs-modulation-speed-label", "notes-octaves", "track-clip"),
  "memory.md": screen("app-.*", "voice-.*", "copier-track", "daw-release", "daw-section-playing", "daw-shape", "daw-solo-short", "labs-modulation-copies-label", "rack-more"),
  "midi.md": screen("export-.*", "keep-.*", "moving-.*", "msetup-.*", "song-menu-.*", "tree-.*", "voice-.*", "daw-section-playing", "midi-knobs-stop-following", "notes-quantise", "rack-more"),
  "model-recording.md": screen("mfr-.*", "app-save", "app-undo", "dev-all", "dock-devices", "folder-build-sounds", "folder-experiments", "labs-repeat-7", "labs-repeat-87", "shelves-studios", "video-room-from", "video-room-to"),
  "models.md": screen("daw-.*", "dev-.*", "doc-.*", "folder-.*", "parts-.*", "script-.*", "tree-.*", "voice-.*", "app-done", "lesson-sound-r"),
  "modlab.md": screen("labs-.*", "dock-mixer"),
  "modulation.md": screen("envelope-.*", "lfo-.*", "moving-.*", "rows-.*", "track-.*", "app-more", "daw-in-time-hint", "daw-shape", "daw-sweep", "dock-mixer", "labgrid-lfo", "moves-moved-by", "notes-menu-pitch", "rack-more", "tablething-cam-dial-pushes-name", "writing-how-far"),
  "night-train.md": /^$/,
  "notes.md": screen("lock-.*", "loop-.*", "notes-.*", "writing-.*", "daw-follow", "labs-repeat-0", "labs-repeat-7", "labs-space-wait-100", "labs-space-wait-33", "playing-click", "playing-record", "recording-1-bar", "recording-2-bars", "recording-4-bars", "recording-count-in", "track-clip"),
  "one-line.md": /^$/,
  "panels.md": screen("doc-.*"),
  "pictures.md": screen("bar-.*", "doc-.*", "dock-.*", "shelves-pictures", "tabs-video"),
  "pitchlab.md": screen("labs-.*", "dock-mixer", "folder-labs", "fxface-test", "tabs-effects", "tx-param-source"),
  "play-acid.md": screen("tree-.*"),
  "play-minuet.md": /^$/,
  "play-mirror.md": screen("tree-.*"),
  "play-return.md": /^$/,
  "play-rock.md": screen("tree-.*"),
  "products.md": screen("bar-.*", "daw-.*", "dev-.*", "doc-.*", "folder-.*", "song-menu-.*", "stellate-.*", "studio-.*", "app-arrange", "app-hear", "builder-title", "dock-devices", "drone-lab-open-as-a-new-song", "hand-title", "lesson-room-keep-as-my-song", "model-lab-close", "shelves-learn", "shelves-scripts", "shelves-studios", "tx-spl"),
  "fever.md": screen("shelves-racks"),
  "milk-crate.md": screen("crate-.*", "harmony-does-change", "daw-.*"),
  "semi-modulars.md": screen("shelves-racks"),
  "switchback.md": screen("shelves-racks"),
  "racks.md": screen("builder-.*", "drone-.*", "finder-.*", "folder-.*", "rack-.*", "song-menu-.*", "stellate-.*", "track-.*", "app-undo", "daw-mute-short", "daw-solo-short", "dock-mixer", "io-out-number", "labs-repeat-73", "lesson-sound-r", "notes-base-any-do", "shelves-racks", "tree-x", "tree-y", "tree-z", "vocal-cube"),
  "recording.md": screen("alike-.*", "clip-.*", "recording-.*", "sung-.*", "tree-.*", "daw-record-and-edit"),
  "reference.md": screen("daw-.*", "ref-.*", "app-play", "app-undo", "labs-repeat-7"),
  "repl.md": screen("script-.*", "app-more", "app-open"),
  "rhythm.md": screen("score-.*", "writing-.*", "track-clip"),
  "river.md": screen("daw-chorus", "folder-demo-songs"),
  "room.md": screen("tablething-camera-.*", "tablething-start-crane-.*", "hud-(screen|walls-air|room-air|add-camera|film|look|add)", "tabletop-listen", "room-.*", "tree-.*", "folder-clockwork", "builder-short"),
  "samples.md": screen("daw-.*", "doc-.*", "sampler-.*", "tree-.*", "rack-more"),
  "scope.md": screen("app-room", "scope-.*", "tablething-.*", "app-play", "recording-monitor-in"),
  "score.md": screen("score-.*", "app-more", "app-notation", "labs-space-wait-100", "notes-all"),
  "scores.md": screen('rooms-scores', 'scores-(beginner|easy)', "bar-.*", "folder-.*", "app-notation", "app-undo", "shelves-songs"),
  "setting-up.md": screen("bar-.*", "shelves-songs", "folder-demo-songs", "msetup-.*", "song-menu-.*", "start-.*", "app-arrange", "app-play", "app-reload", "dock-tracks", "notes-pencil", "track-clip"),
  "singers.md": screen("vocal-.*"),
  "song-format.md": screen("labgrid-send"),
  "sound.md": screen("dev-.*", "doc-.*", "dock-.*", "envelope-.*", "script-.*", "tree-.*", "voice-.*", "daw-section-playing", "mixer-eq", "moving-envelope", "moving-what-moves-what", "shelves-yours"),
  "spl-blocks.md": screen("lesson-room-show-me"),
  "spl-commands.md": /^$/,
  "spl-cookbook.md": /^$/,
  "spl-errors.md": /^$/,
  "spl-evaluation.md": screen("tx-param-source"),
  "spl-expressions.md": screen("daw-chord-minor"),
  "spl-functions.md": /^$/,
  "spl-games.md": /^$/,
  "spl-grammar.md": /^$/,
  "spl-lexical.md": /^$/,
  "spl-mangles.md": screen("track-clip"),
  "spl-modules.md": screen("shelves-scripts"),
  "spl-notation.md": /^$/,
  "spl-pictures.md": screen("tablething-chimes-dial-ring-name", "tabs-video"),
  "spl-song.md": /^$/,
  "spl-stability.md": /^$/,
  "spl-statements.md": /^$/,
  "spl-style.md": /^$/,
  "spl-tests.md": screen("tree-.*", "fxface-test"),
  "spl-time.md": screen("writing-in-time"),
  "spl-tools.md": screen("bar-.*", "folder-.*", "script-.*", "tree-.*"),
  "spl-types.md": /^$/,
  "spl.md": screen("tree-.*"),
  "studio-window.md": screen("app-.*", "bar-.*", "dev-.*", "dock-(?!mods$).*", "folder-.*", "model-lab-title", "rooms-.*", "song-menu-.*", "theory-.*", "clip-editor-mode-edit", "daw-mute-short", "daw-nothing-was-recorded", "daw-record-and-edit", "daw-solo-short", "mfr-title", "playing-record", "ref-title", "shelves-studios", "track-clip", "voice-tuning", "writing-these-notes-as-sheet-music"),
  "studios.md": screen("bar-.*", "controls-.*", "copier-.*", "drone-.*", "folder-.*", "hand-.*", "labs-.*", "learn-.*", "lock-.*", "notice-.*", "room-.*", "sheet-.*", "stellate-.*", "stoats-.*", "tablething-.*", "tape-.*", "app-add", "app-use-on", "labgrid-lfo", "lesson-room-keep-as-my-song", "lesson-room-skip", "lesson-writing-rub", "notes-tools", "playing-straighten", "shelves-learn", "shelves-racks", "shelves-scripts", "shelves-studios", "track-add", "tree-drops", "tree-page", "tree-start-from", "tree-weather", "tree-x", "tree-y", "tree-z"),
  "sung-notes.md": screen("sung-.*", "app-cancel", "notes-snap", "track-clip"),
  "synth-book.md": screen("synthbook-.*", "folder-acoustics", "labs-repeat-73", "shelves-learn"),
  "theory.md": screen("notes-.*", "theory-.*", "app-undo", "lesson-beat-add", "lesson-room-show-me", "lesson-room-skip", "lesson-room-stay", "sampler-next"),
  "transforms.md": screen("app-.*", "tx-.*", "writing-.*", "builder-title", "notes-hand-right", "track-clip"),
  "tree.md": /^$/,
  "troubleshooting.md": screen("app-.*", "daw-.*", "folder-.*", "msetup-.*", "note-.*", "notes-.*", "playing-.*", "song-menu-.*", "bar-loop", "dock-mixer", "labs-feedback-label", "shelves-songs", "shelves-yours", "track-add", "track-clip"),
  "tunings.md": screen("tree-.*", "tuning-.*"),
  "verblab.md": screen("labgrid-.*", "labs-.*", "tree-.*"),
  "video-synth.md": screen("app-room", "tablething-.*"),
  "video.md": screen("picture-.*", "track-add", "app-view", "app-arrange", "app-back-to-start", "app-play", "folder-demo-songs", "rows-.*", "sound-.*", "tablething-.*", "video-.*", "visual-.*", "app-more", "app-room", "room-kind-machines", "shelves-studios"),
  "voices.md": screen("daw-.*", "voice-.*", "app-hear", "app-play", "dock-devices", "labs-pitch-style-0", "track-clip", "tx-param-style", "vocal-singer", "vocal-spoken"),
  "walnut.md": screen("app-preset", "rack-make-open"),
};
const action = /\b(?:[Cc]lick|[Tt]ap|[Pp]ress|[Cc]hoose|[Oo]pen|[Ss]elect|[Dd]rag|[Ss]et|[Tt]urn on|[Hh]old|[Rr]ight-click|[Ss]witch to|[Gg]o to|[Uu]se|[Mm]ove) (?:["“]([^"”]+)["”]|([A-Z][\w…-]*(?: [\w…-]+)*))/g;
const keyboard = /^(?:(?:Shift|Command|Ctrl|Control|Alt)-)*(?:[A-Z]|F\d+|Tab|Enter|Escape|Return|Space|Delete|Backspace|Shift|Alt|Ctrl|Command|Control)$/;
/**
 * @param {string} text
 * @param {string} [page]
 * @param {Set<string>} [menus]
 */
export function missing(text, page = '', menus = new Set()) {
  const errors = [], screen = screens[page];
  /** @param {string} name */
  const valid = name => (name.includes(' > ') && (menus.has(name) || uiMenus.has(name))) ||
    (screen ? screenLabels(name,screen) : labels.has(name)) ||
    panelLabels.get(page)?.has(name) || (page === 'studios.md' && panelLabels.get(page).has(name.toUpperCase()));
  const local = new Set();
  let numbered = 0, row = 0;
  for (const token of md.parse(text, {})) {
    if (token.type === 'fence' && token.info.startsWith('spl')) {
      for (const [,label,options] of token.content.matchAll(/(?:slider|choice|knob)\("[^"]+", "([^"]+)"(?:, \[([^\]]+)\])?/g)) {
        local.add(label);
        for (const [,name] of (options || '').matchAll(/"([^"]+)"/g)) local.add(name);
      }
    }
    if (token.map) row = token.map[0];
    if (token.type === 'ordered_list_open') ++numbered;
    if (token.type === 'ordered_list_close') --numbered;
    if (token.type !== 'inline') continue;
    // Generated dictionaries and source provenance sheets use bold for defined terms and metadata keys.
    if (!numbered && page.startsWith('ref/') && text.includes('<!-- Generated by tools/manual/')) continue;
    if (!numbered && page.startsWith('sources/') && text.includes('[All instrument sources](index.md)')) continue;
    let line = row+1, label = '', bold = false, italic = false, start = line;
    for (const t of token.children) {
      if (t.type === 'softbreak' || t.type === 'hardbreak') { ++line; label += ' '; continue; }
      if (t.type === 'strong_open' || t.type === 'em_open') {
        if (!bold && !italic) { start = line; label = ''; }
        if (t.type === 'strong_open') bold = true;
        else italic = true;
      }
      if (t.type === 'strong_close' || t.type === 'em_close') {
        const strong = t.type === 'strong_close';
        if ((strong || (numbered && !bold && label)) && !valid(label) && !local.has(label) &&
            !(strong && /^(Note|Warning|Tip):?$/.test(label)) &&
            !(!strong && examples.has(label.toLowerCase()))) errors.push(start + ' ' + label);
        if (strong) { bold = false; label = ''; }
        else italic = false;
      }
      if (t.type !== 'text') continue;
      if (bold || italic) { label += t.content; continue; }
      for (const [match, quoted, plain] of t.content.matchAll(action)) {
        if (!quoted && !numbered && !/^(?:[Cc]lick|[Cc]hoose|[Pp]ress|[Oo]pen|[Tt]ap|[Ss]elect|[Hh]old|[Ss]witch to|[Rr]ight-click) /.test(match)) continue;
        const name = quoted || (plain || '').split(/ (?:to|while|and|or|until|from|on|up|for|in|at|with)\b/)[0] || '';
        if (!name) continue;
        if (!quoted && (/^[A-G][#b]?m?\d+$/.test(name) || keyboard.test(name) || name === 'STELLATE')) continue;
        if (!valid(name) && !local.has(name)) errors.push(line + ' ' + name);
      }
    }
  }
  return errors;
}

