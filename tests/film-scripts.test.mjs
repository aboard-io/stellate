// The scripts that make a whole song (ui/spl/films, ui/spl/songs): each runs to its end on a new song, without the page.
// node tests/film-scripts.test.mjs [part of a file name]
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import headless from './headless.js';

const H = headless.boot(); await H.ready;
/** @typedef {{ ok: boolean, why?: string, error?: string | { message: string } }} Ran */
const app = globalThis.window;
/** @type {{ splHost: object }} */
const A = Reflect.get(app, 'S88App');
/** @type {{ exec(id: string, args: object, how: { confirmed: boolean }): unknown }} */
const C = Reflect.get(app, 'S88C');
/** @type {{ run(script: string, host: object): Promise<Ran> }} */
const Spl = Reflect.get(app, 'S88Spl');
/** @type {{ begin(): void, end(): void }} */
const Doc = Reflect.get(app, 'S88Doc');
const at = (/** @type {string} */ path) => new URL('../ui/spl/' + path, import.meta.url), only = process.argv[2];
const files = ['films', 'songs'].flatMap(folder => readdirSync(at(folder)).filter(f => f.endsWith('.spl')).map(f => folder + '/' + f)).filter(f => !only || f.includes(only));
assert.ok(files.length, 'there are scripts to run');
const wrong = [];
for (const file of files) {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  /** @type {Ran} */
  let r;
  Doc.begin();
  try { r = await Spl.run(readFileSync(at(file), 'utf8'), A.splHost); } catch (e) { r = { ok: false, error: String(e instanceof Error ? e.stack : e).slice(0, 300) }; } finally { Doc.end(); }
  if (r.ok) console.log('ok   ' + file); else wrong.push(`${file}: ${(typeof r.error === 'object' ? r.error.message : r.error) || r.why || JSON.stringify(r).slice(0, 200)}`);
}
assert.deepEqual(wrong, []);
