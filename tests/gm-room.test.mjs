// Every General MIDI program has something that stands in the Room for it: node tests/gm-room.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ui = new URL('../ui/', import.meta.url), { things, toBuild } = JSON.parse(fs.readFileSync(new URL('table/gm-room.json', ui), 'utf8'));
const there = k => fs.existsSync(new URL(`table/things/${k}/thing.spl`, ui));
assert.equal(things.length, 128, 'one for each program');
const missing = [...new Set(things)].filter(k => !there(k));
assert.deepEqual(missing.sort(), [...toBuild].sort(), 'toBuild says exactly what is not there yet');
console.log(`ok   ${things.filter(there).length} of 128 programs stand in the Room; ${missing.length} things to build: ${missing.join(', ') || 'none'}`);
