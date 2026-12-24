// A NOTE DRAWN, MOVED OR TAKEN OUT goes to the engine as its own pattern, not as the whole song (which held the browser's
// audio thread for longer than a block lasts). Played on from the same place, it has to sound as the whole song sent
// again does, to the last bit: the words, the curves, the lanes and the passes before each section with it.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { M, engine, clone } from './hosts-kit.mjs';
const dir = new URL('../ui/songs/', import.meta.url), names = process.argv.slice(2).length ? process.argv.slice(2) : ['river', 'choir', 'turnstile'];
const all = readdirSync(dir), songs = names.filter(n => all.includes(n + '.json')).map(n => [n, JSON.parse(readFileSync(new URL(n + '.json', dir), 'utf8'))]);
assert(songs.length, 'songs to try');
const EDITS = {
  'a note moved': p => { const n = p.notes[0]; n.s = n.s ? n.s - 1 : 1; },
  'a note added': p => { p.notes.push(Object.assign(clone(p.notes[0]), { s: Math.max(0, p.len - 2) })); },
  'a note taken out': p => { p.notes.shift(); },
  'a word sung': p => { p.notes[0].w = 'river'; },
  'the pattern shorter': p => { p.len = Math.max(1, p.len / 2 | 0); },
};
let tried = 0;
for (const [name, song] of songs) for (const [what, change] of Object.entries(EDITS)) {
  const now = clone(song), at = now.tracks.map((t, i) => [t, i]).filter(([t]) => (t.patterns || []).some(p => p.notes && p.notes.length));
  for (const [t] of at) change(t.patterns.find(p => p.notes && p.notes.length));
  const edits = M.editsBetween(song, now); assert(edits && edits.length === at.length, `${name}, ${what}: ${edits ? edits.length : 'the whole song'} for ${at.length} patterns`);
  const out = [];
  for (const send of [e => e.call('setSong', JSON.stringify(now)), e => e.call('setValues', edits)]) {
    const e = await engine(clone(song)); e.call('transport', { mode: 'SONG' }); e.call('play'); e.play(1.5);
    assert.notEqual(String(send(e)), 'false', `${name}, ${what}: taken`); const x = e.stereo(4); out.push(new Float32Array([...x.l, ...x.r]));
  }
  const [a, b] = out; if (!a.some(v => Math.abs(v) > 1e-4)) { console.log(`none ${name}: silent here (its library is not in this test's engine)`); break; }
  let far = 0; for (let i = 0; i < a.length; ++i) far = Math.max(far, Math.abs(a[i] - b[i])); assert.equal(far, 0, `${name}, ${what}: the same samples`);
  ++tried; console.log(`ok   ${name}: ${what}, ${edits.length} patterns, the same to the last bit`);
}
assert(tried, "songs heard"); console.log(`${tried} edits, each the same as the whole song sent again`);
