import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { root, read, screens, missing } from '../../tools/manual/steps.mjs';

test('English control labels in the manual and handbook', () => {
  const top = globSync('*.md', { cwd: new URL('docs/', root) });
  assert.deepEqual(top.filter(page => !screens[page]), []);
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
    'first-song': 'Clips', timeline: 'Controls', video: 'Render SFZ',
  })) {
    const step = '1. Tap **' + wrong + '**.';
    assert.deepEqual(missing(step), []);
    assert.deepEqual(missing(step, page + '.md'), ['1 ' + wrong], page);
  }
});
