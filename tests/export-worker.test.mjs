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
const small = { bpm:120,key:0,scale:'MAJOR',tracks:[{mode:0,follow:'DEGREE',patterns:[{len:16,notes:[{n:60,s:0,l:4,v:90}]}]}],
  sections:[{scene:'s',bars:1,repeat:2}],scenes:[{id:'s',pats:[0],prog:'p'}],
  progs:[{id:'p',chords:['I','V'].map(deg=>({deg,q:'MAJ',beats:4}))}] };
const {files} = self.S88Export.noteFiles({song:small,name:'TEST',midi:'written',musicxml:'written',mxl:true});
for (const page of [self.S88MidiFile.read(files[0].bytes),await self.S88MusicXml.open(files[1].bytes,'test.mxl'),await self.S88MusicXml.open(files[2].bytes,'test.musicxml')])
  assert.deepEqual(Array.from(page.parts[0].notes,n=>n.n),[60,55]);
const page = { S88:self.S88,S88Export:self.S88Export,S88L10n:{t:x=>x} };
new Function('window',ui('export-page.js'))(page);
const missing=await page.S88ExportPage.plan(small,{midi:'written'});
assert.match(missing.error,/pitch/i);
let ready=false;
page.S88Later={async sure() {
  await Promise.resolve();
  for(const name of ['S88Heard','S88Lock','S88Octave','S88TuningLine']) page[name]=self[name];
  ready=true;
}};
const job=await page.S88ExportPage.plan(small,{midi:'written'});
assert.ok(ready && job.heard);
self.S88Lock=undefined;
assert.throws(()=>self.S88Export.noteFiles({song:small,midi:'written'}),/pitch/i);
process.stdout.write('ok   the export worker has all it asks for\n');
