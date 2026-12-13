import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../tools/spl.js', import.meta.url));
function reference(...topics) {
  return JSON.parse(execFileSync(process.execPath, [cli, '--reference', ...topics], { encoding: 'utf8' }));
}

const music = reference('music', 'song.bpm');
assert.deepEqual(music.commands, { 'song.bpm': { value: 'num' } });
assert.deepEqual(music.libraries.pitch.funcs.pitch, ['word']);
assert.deepEqual(music.libraries.music.funcs.pitches, ['root', 'offsets']);
assert.equal(music.libraries.controls, undefined);

const panels = reference('panels', 'loss');
assert.deepEqual(panels.libraries.controls.funcs.slider, ['key', 'label', 'low', 'high', 'initial']);
assert.ok(panels.commands['loss.set']);
assert.ok(Object.keys(panels.commands).every(id => id === 'loss' || id.startsWith('loss.')));
