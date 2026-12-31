// The scripts that make a whole song (ui/spl/films, ui/spl/songs): each runs to its end on a new song, without the page.
// node tests/film-scripts.test.mjs [part of a file name]
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import headless from './headless.js';

const H = headless.boot(); await H.ready;
const { S88App: A, S88C: C, S88Spl: Spl, S88Doc: Doc } = globalThis.window;
const at = path => new URL('../ui/spl/' + path, import.meta.url), only = process.argv[2];
const files = ['films', 'songs'].flatMap(folder => readdirSync(at(folder)).filter(f => f.endsWith('.spl')).map(f => folder + '/' + f)).filter(f => !only || f.includes(only));
assert.ok(files.length, 'there are scripts to run');
const wrong = [];
for (const file of files) {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  let r;
  Doc.begin();
  try { r = await Spl.run(readFileSync(at(file), 'utf8'), A.splHost); } catch (e) { r = { ok: false, error: String(e.stack).slice(0, 300) }; } finally { Doc.end(); }
  if (r.ok) console.log('ok   ' + file); else wrong.push(`${file}: ${r.error?.message || r.error || r.why || JSON.stringify(r).slice(0, 200)}`);
}
assert.deepEqual(wrong, []);
