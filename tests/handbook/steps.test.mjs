import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { labels } from '../../tools/manual/labels.mjs';

const root = new URL('../../ui/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

// In steps, bold names controls. Italics name example content (a preset,
// tuning or picture). Code names jacks, keys and values typed by the reader.
const content = [
  'library-index.json', 'presets/library.json', 'spl/theory/index.json', 'spl/faces/walnut.spl',
  'daw-blank.js', 'os/core/defs.js', 'os/doc/limits.js', 'os/app/film-make.js', 'drone-kinds.js', 'kit/video-pictures.js',
].map(read).join('\n').toLowerCase();
const action = /\b(?:[Cc]lick|[Tt]ap|[Pp]ress|[Cc]hoose|[Oo]pen|[Ss]elect) (?:["“]([^"”]+)["”]|([A-Z][\w…-]*(?: [A-Z][\w…-]*)*))/g;
function missing(text) {
  const errors = [];
  let step = false, fenced = false;
  for (const [i, line] of text.split('\n').entries()) {
    if (/^\s*```/.test(line)) { fenced = !fenced; step = false; continue; }
    if (fenced) continue;
    if (/^\s*\d+\.\s/.test(line)) step = true;
    else if (!/^\s+\S/.test(line)) step = false;
    if (!step) continue;
    // Catch a newly written plain-text instruction as well. Named keys
    // and shortcuts belong to the keyboard, not the catalog.
    const prose = line.replace(/`[^`]*`/g, '');
    for (const [, quoted, plain] of prose.matchAll(action)) {
      const name = quoted || plain;
      if (name === 'Add to Home Screen' && line.includes('Safari')) continue;
      if (!/^(?:[A-Z]|F\d+|Tab|Enter|Escape|Return|Space|Delete|Backspace|Shift|Command|Ctrl|Control|STELLATE)(?:-|$)/.test(name)
          && !labels.has(name)) errors.push((i + 1) + ' ' + name);
    }
    for (const [, marks, label] of prose.matchAll(/(\*\*?)([^*]+)\1/g)) {
      const key = label.toLowerCase();
      if (marks === '*' && (content.includes('"' + key + '"') || content.includes("'" + key + "'"))) continue;
      if (!labels.has(label)) errors.push((i + 1) + ' ' + label);
    }
  }
  return errors;
}

test('numbered manual steps use English control labels', () => {
  const errors = globSync('docs/**/*.md', { cwd: root }).flatMap(path =>
    missing(read(path)).map(error => path + ':' + error));
  assert.deepEqual(errors, []);
});

test('steps include follow-up instructions and skip code and ordinary paragraphs', () => {
  assert.deepEqual(missing('1. Open Devices.\n2. Choose “Made Up”.'), ['1 Devices', '2 Made Up']);
  assert.deepEqual(missing('1. Tap “Open a missing tab”.\n2. Choose *Made up*.'),
    ['1 Open a missing tab', '2 Made up']);
  assert.deepEqual(missing('1. Press **Clip**. Then choose **Writes**.\n   Tap **Devices**.\n\n**Prose**\n```\n1. **Code**\n```'),
    ['1 Writes', '2 Devices']);
});
