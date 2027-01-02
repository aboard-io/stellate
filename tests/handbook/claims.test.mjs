import test from 'node:test';
import assert from 'node:assert/strict';
import { checker } from '../../tools/manual/claims.mjs';

const check = await checker();
/** @param {string} text @param {string} [file] */
const errors = (text, file = 'ui/docs/commands.md') => check(file, text).errors;

test('command paths have to exist in order, including intermediate menus', () => {
  assert.deepEqual(errors('Try `help Track > Sound` or `Song > Tempo`.'), []);
  assert.deepEqual(errors('Choose **Video > Film > Cut > Remove and close up**.'), []);
  assert.match(errors('Try `Track > Tempo > Song`.').join(), /menu Track > Tempo > Song/);
});

test('command examples, wrong examples and assignments', () => {
  /** @param {string} s */
  const spl = s => '```spl\n' + s + '\n```';
  assert.deepEqual(errors(spl('x.n = 20\nsong.bpm value=110')), []);
  assert.match(errors(spl('motion.air layer=0')).join(), /2 command motion.air/);
  assert.match(errors('Run `track.vol track=0`.').join(), /track.vol/);
  assert.match(errors(spl('insert.add type="MISSING"')).join(), /insert MISSING/);
  assert.match(errors(spl('sound.builtHybrid name="retired"')).join(), /hybrid instrument/);
  assert.deepEqual(errors('```repl\nalias louder=vol 90\nlouder\n```'), []);
  assert.match(errors('```repl\nfakebpm 90\n```').join(), /console command/);
  assert.deepEqual(errors('```text wrong\ninsert.add type="MISSING"\n```'), []);
  assert.deepEqual(errors('Read `song.tracks`.'), []);
  assert.match(errors('Read `song.noSuchThing`.').join(), /song.noSuchThing/);
  assert.match(errors('Use `track.level wrong=3`.').join(), /argument wrong/);
});

test('shortcut, count, shelf, model and preset mismatches have locations', () => {
  assert.deepEqual(errors('Press Command-Z. Press F8.'), []);
  assert.match(errors('Press Command-F88.').join(), /1 local key Command-F88/);
  assert.match(errors('The Library has 9999 genres.').join(), /catalog/);
  assert.match(errors('| A shelf | 99 shelves |').join(), /catalog/);
  assert.match(errors('| Tracks | 1 to 99 |', 'ui/docs/limits.md').join(), /expected/);
  assert.match(errors('999 models across 99 families', 'docs/ROOM.md').join(), /expected/);
  assert.match(errors('| `voice.singers` | 1 to 99 |','ui/docs/voices.md').join(), /maximum/);
  assert.match(errors('There are seven tabs.', 'ui/docs/phone.md').join(), /dock tabs/);
  assert.match(errors('Tap **Mods**.', 'ui/docs/phone.md').join(), /Mods/);
  assert.match(errors('| Break | Made up | Sound |', 'ui/docs/delaylab.md').join(), /preset/);
});

test('submenu paths and top-bar view names are enforced', () => {
  assert.deepEqual(errors('Choose **Share > Save as disk** in the song menu.', 'ui/docs/files.md'), []);
  assert.deepEqual(errors('Choose **New > Compose…** in the song menu.', 'ui/docs/genres.md'), []);
  assert.deepEqual(errors('Choose **Settings > Shortcuts** in the song menu.', 'ui/docs/video.md'), []);
  assert.match(errors('Choose **Save as disk** in the song menu.', 'ui/docs/files.md').join(), /submenu path: use Share > Save as disk/);
  assert.match(errors('Choose **Compose…**.', 'ui/docs/genres.md').join(), /submenu path: use New > Compose…/);
  assert.match(errors('Choose **Shortcuts** in the song menu.', 'ui/docs/files.md').join(), /submenu path: use Settings > Shortcuts/);
  assert.match(errors('Click **Song** in the bar.', 'ui/docs/library.md').join(), /retired view or tab name/);
  assert.match(errors('Open the Score room.', 'ui/docs/scores.md').join(), /retired view or tab name/);
  assert.match(errors('Open the tab **Notes**.', 'ui/docs/racks.md').join(), /retired view or tab name/);
  assert.match(errors('Table: The bar\n| **Arrange**, **Map** | Views |', 'ui/docs/studio-window.md').join(), /missing top-bar view Notation/);
});
