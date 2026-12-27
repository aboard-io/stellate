// Which things of the theory room click? Every rhythm, scale, tuning and example of its shelf, and every step of its lessons
// (ui/spl/studios/theory-*), made as the page makes them and heard track by track (tools/clicks.mjs). It prints what clicks, by thing and
// by sound, and answers 1 if anything does.
//   node tools/click_sweep.mjs                 all of it, some minutes
//   node tools/click_sweep.mjs melody/ chords- only the things and lessons whose names have one of these in them
//   node tools/click_sweep.mjs --part 0/4      every fourth of them, for one core of four
//   S88_ENGINE_DIR=build/heap node ...         with an engine of your own
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { heard } from './clicks.mjs';

const want = process.argv.slice(2), cut = want.indexOf('--part'), [part, parts] = cut < 0 ? [0, 1] : want.splice(cut, 2)[1].split('/').map(Number);
let nth = 0; // (a lesson is one: its steps share their tracks)
const wanted = (/** @type {string} */ id) => (!want.length || want.some(w => id.includes(w))) && nth++ % parts === part;
const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
const W = /** @type {any} */ (globalThis).window, A = W.S88App, M = W.S88, seen = new Map(), by = new Map();
let things = 0, bad = 0;
/** @param {string} name @param {any} song */
async function hear(name, song) {
  const said = [];
  for (const r of await heard(JSON.parse(M.songForEngine(song)), { seen })) {
    if (!r.clicks.length) continue;
    const worst = r.clicks.reduce((a, b) => (b.over > a.over ? b : a));
    said.push(`${r.name} (${r.sound}) ${r.clicks.length}, the worst at ${worst.at.toFixed(2)} s, ${worst.db.toFixed(0)} dB, x${worst.over.toFixed(0)}`);
    by.set(r.sound, (by.get(r.sound) || 0) + r.clicks.length);
  }
  ++things;
  if (said.length) { ++bad; console.log(name + ': ' + said.join('; ')); }
}
await A.worldReady();
for (const kind of ['example', 'rhythm', 'scale', 'tuning'])
  for (const x of W.S88World.all(kind)) if (wanted(x.id)) await hear(x.id, await A.worldSong(x));
const studios = new URL('../ui/spl/studios/', import.meta.url);
for (const dir of readdirSync(studios).filter(d => d.startsWith('theory-')))
  for (const file of readdirSync(new URL(dir, studios)).filter(f => f.endsWith('.spl')).sort()) {
    const id = file.slice(0, -4);
    if (!wanted(id)) continue;
    await W.S88C.exec('room.open', { name: id }); H.frames(1);
    if (W.S88State.U.room.id !== id) { console.log(id + ' did not open'); bad++; continue; }
    const n = A.room().lesson.length;
    for (let k = 0; k < n; ++k) { await W.S88C.exec('room.step', { k }); H.frames(1); await hear(`${id} step ${k + 1}`, M.song); }
    await W.S88C.exec('room.leave');
  }
console.log(`${things} heard, ${bad} of them click${by.size ? ': ' + [...by].sort((a, b) => b[1] - a[1]).map(([s, n]) => s + ' ' + n).join(', ') : ''}`);
process.exit(bad ? 1 : 0);
