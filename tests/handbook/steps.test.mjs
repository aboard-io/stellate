import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import transforms from '../../ui/os/music/transforms.js';
import MarkdownIt from 'markdown-it';
import { labels, screenLabels } from '../../tools/manual/labels.mjs';

const root = new URL('../../ui/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const md = new MarkdownIt().enable('table');

// Italic choices in steps are names, never arbitrary quoted source text.
const examples = new Set();
function collect(value) {
  if (!value || typeof value !== 'object') return;
  if (typeof value.name === 'string') examples.add(value.name.toLowerCase());
  Object.values(value).forEach(collect);
}
for (const file of ['library-index.json', 'presets/library.json', 'spl/theory/index.json']) collect(JSON.parse(read(file)));
for (const [file, pattern] of [
  ['stellate-85-voices.js', /id: '[a-z]+', name: '([^']+)'/g],
  ['spl/faces/walnut.spl', /^\s*preset "([^"]+)"/gm], ['os/core/defs.js', /twelve\('([^']+)'/g],
  ['daw-blank.js', /name: '([^']+)'/g], ['os/doc/limits.js', /name: '([^']+)'/g],
  ['os/app/film-make.js', /name: '([^']+)'/g], ['drone-kinds.js', /name: '([^']+)'/g],
]) for (const [,name] of read(file).matchAll(pattern)) examples.add(name.toLowerCase());

// Some panels store their English labels in the instrument or the drawing.
const panels = {
  'samples.md':['room-sampler.js'],
  'aging.md':['spl/film/loss.spl'], 'builder.md':['machine-builder.js'], 'walnut.md':['spl/faces/walnut.spl'],
  'video-synth.md':['os/core/video-score.js'], 'video.md':['os/app/film-cut.js','kit/video-pictures.js'],
  'pictures.md':['kit/video-pictures.js'], 'timeline.md':['genre-qualities.js'],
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
// The rhythm picker prints a percentage on the full-snap button.
for (const [,label] of read('lock-pick.js').matchAll(/btn\('snap-full','([^']+)'/g))
  panelLabels.get('studios.md').add(label);
// Program names come straight from the preset list, punctuation included.
panelLabels.set('transforms.md', new Set(transforms.PRESETS.map((/** @type {{name:string}} */ p) => p.name)));
// The timeline draws these button symbols directly.
for (const sign of ['+', '−', '×2']) if (labels.has(sign)) panelLabels.get('timeline.md').add(sign);
// Whole panels share a prefix. For adjacent screens include only the controls the chapter visits.
const screen = (...groups) => new RegExp('^(?:' + groups.join('|') + ')$');
const screens = {
  'tracks.md': screen(
    '(print|folder|dev|voice)-.*', 'dock-devices', 'alike-sounds-like-this', 'midi-to', 'track-add',
    'daw-(solo-short|mute-short|change-the-sound-item|change-over-the-song|replace-kit|microphone-item)',
    'daw-(rename|duplicate|move-up|move-down|drums|bass|section-playing|glide|master)',
    'app-(delete|undo|more|save)', 'script-(do-it|run-on-the-song)', 'mixer-(bus|the-whole-song)',
    'writing-glides', 'tree-when-joined',
  ),
  'mixing.md': screen(
    '(mixing|mixer|parts)-.*', 'dock-(mixer|fx|devices|whole|every-effect)',
    'daw-(console|balance-it-for-me|no-console|listen-on|in-time-hint|not-in-time)',
    'app-(undo|more|remove)', 'control-eq-curve', 'labs-space-space-18', 'midi-(to|own)', 'tree-midi',
    'districts-add-effect', 'folder-dynamics', 'ref-door',
  ),
  'files.md': screen(
    'song-menu-(?!keymap-).*', 'tabs-(chords|video)', 'msetup-menu', 'shelves-yours',
    'app-(open|done|undo|redo)', 'note-files-.*', 'doc-cells-use-song',
  ),
  'phone.md': screen(
    'dock-(tracks|devices|mods|fx|mixer)', 'track-clip', 'bar-browser', 'daw-(mute|solo)-short',
    'app-(undo|play)', 'notes-pencil', 'tabs-(chords|video)', 'song-menu-(save-disk|open-file)',
  ),
  'first-song.md': screen(
    '(first|house|start|notes|export)-.*', 'folder-(start-here|composition|first-steps)', 'bar-(browser|loop)',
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
  'midi-setup.md': /^msetup-|^voice-key-zones$|^dev-all$/,
  'builder.md': /^builder-|^app-(play|save|song)$/,
  'effects-rack.md': /^labgrid-|^labs-|^dock-|^districts-add-effect$/,
  'live.md': /^controls-(title|pads-clips)$|^(app|daw|playing|folder|decks|remix|dock|track|tabs|bar|browse|live|shelves|keep)-/,
};
const action = /\b(?:[Cc]lick|[Tt]ap|[Pp]ress|[Cc]hoose|[Oo]pen|[Ss]elect|[Dd]rag|[Ss]et|[Tt]urn on|[Hh]old|[Rr]ight-click|[Ss]witch to|[Gg]o to|[Uu]se|[Mm]ove) (?:["“]([^"”]+)["”]|([A-Z][\w…-]*(?: [\w…-]+)*))/g;
const keyboard = /^(?:(?:Shift|Command|Ctrl|Control|Alt)-)*(?:[A-Z]|F\d+|Tab|Enter|Escape|Return|Space|Delete|Backspace|Shift|Alt|Ctrl)$/;
function missing(text, page = '') {
  const errors = [], screen = screens[page];
  const valid = name => (screen ? screenLabels(name,screen) : labels.has(name)) ||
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
    // Generated dictionaries use bold for defined terms and argument names.
    if (!numbered && page.startsWith('ref/') && text.includes('<!-- Generated by tools/manual/')) continue;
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
        const name = quoted || plain.split(/ (?:to|while|and|or|until|from|on|up|for|in|at|with)\b/)[0];
        if (!quoted && (/^[A-G][#b]?m?\d+$/.test(name) || keyboard.test(name) || name === 'STELLATE')) continue;
        if (name === 'Add to Home Screen' && text.includes('Safari')) continue;
        if (!valid(name) && !local.has(name)) errors.push(line + ' ' + name);
      }
    }
  }
  return errors;
}

test('English control labels in the manual and handbook', () => {
  const errors = ['docs/', '../docs/handbook/'].flatMap(dir => globSync('**/*.md', { cwd:new URL(dir, root) }).flatMap(path =>
    missing(read(dir+path),path).map(error => dir+path+':'+error)));
  assert.deepEqual(errors, []);
});
test('steps include follow-up instructions and skip code', () => {
  assert.deepEqual(missing('1. Open Devices.\n2. Choose “Made Up”.'), ['1 Devices', '2 Made Up']);
  assert.deepEqual(missing('1. Tap “Open a missing tab”.\n2. Choose *Made up*.'),
    ['1 Open a missing tab', '2 Made up']);
  assert.deepEqual(missing('1. Press **Clip**. Then choose **Writes**.\n   Tap **Devices**.\n\n**Prose**\n```\n1. **Code**\n```'),
    ['1 Writes', '2 Devices','4 Prose']);
});

test('all control names, including tables, continuations, links and bullets', () => {
  assert.deepEqual(missing('| **Perform** |\n- [**Devices**](#x)\n***Missing label***\nTry **No such\ncontrol**.\n`**Code**`'),
    ['1 Perform','2 Devices','3 Missing label','4 No such control']);
  assert.deepEqual(missing('1. Click Add a missing sound.\n2. Switch to **Devices**.\n3. Hold “Gone”.\n4. Select *track*.'),
    ['1 Add a missing sound','2 Devices','3 Gone','4 track']);
  assert.deepEqual(missing('Choose Use this tempo. Click In the Synth Book.'), ['1 Use this tempo', '1 In the Synth Book']);
  assert.deepEqual(missing('Tap **Controls**.', 'looper.md'), ['1 Controls']);
  assert.deepEqual(missing('Tap **Clips**.', 'midi-setup.md'), ['1 Clips']);
  assert.deepEqual(missing('Press **Grids** and **Pencil**.', 'effects-rack.md'), ['1 Pencil']);
  assert.deepEqual(missing('Press **Folder** or **Render SFZ**.', 'samples.md'), []);
  assert.deepEqual(missing('Press **Render SFZ**.', 'effects-rack.md'), ['1 Render SFZ']);
  assert.deepEqual(missing('Tap **100%** or **101%**.', 'studios.md'), ['1 101%']);
  assert.deepEqual(missing('Choose **Fugue, five voices**.', 'transforms.md'), ['1 Fugue, five voices']);
});

test('Arrange chapters reject controls that exist only on other screens', () => {
  for (const [page, wrong] of Object.entries({
    tracks: 'FX', mixing: 'Pencil', files: 'Console', phone: 'Each drum',
    'first-song': 'Clips', timeline: 'Controls',
  })) {
    const step = '1. Tap **' + wrong + '**.';
    assert.deepEqual(missing(step), []);
    assert.deepEqual(missing(step, page + '.md'), ['1 ' + wrong], page);
  }
});
