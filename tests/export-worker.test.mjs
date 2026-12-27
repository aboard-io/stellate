// The export worker (ui/export-worker.js) has everything it asks for: it is started here with a worker's own names and no others,
// so a file that it forgets to load, or that reaches for the page or for node, fails.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = f => readFileSync(new URL('../ui/' + f.split('?')[0], import.meta.url), 'utf8'), told = [];
const self = vm.createContext({ console, performance, TextEncoder, TextDecoder, URL, Blob, setTimeout, clearTimeout, WebAssembly, crypto, addEventListener() {}, postMessage: m => told.push(m) });
self.self = self.globalThis = self; const loaded = [];
self.importScripts = (...l) => { for (const f of l) { loaded.push(f.split('?')[0]); if (!/s88engine/.test(f)) vm.runInContext(ui(f), self, { filename: f }); } };
vm.runInContext(ui('export-worker.js'), self, { filename: 'export-worker.js' });
assert.equal(typeof self.onmessage, 'function', 'it listens'); assert.ok(loaded.includes('export-core.js'));

// the notes of a song in another tuning, as both files of notes
const song = JSON.parse(ui('songs/river.json')); song.tuning = { name: '19 EQUAL', scale: Array.from({ length: 19 }, (_, i) => 1200 * (i + 1) / 19), root: 60 }; song.ref = { n: 69, hz: 415 };
for (const kind of ['midi', 'musicxml']) { const files = self.S88Export.noteFiles({ song, name: 'RIVER', kind, [kind]: 'written' }); assert.ok(files, kind); }
process.stdout.write('ok   the export worker has all it asks for\n');
