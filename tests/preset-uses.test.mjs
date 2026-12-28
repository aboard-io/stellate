// Every preset the app names is in the library: in a script, a lesson, a course, a tutorial or a page (preset.load), in
// the repertoire, and in the band composer's tables, for each of its genres. A name that is not is a sound that will not load.
//   node tests/preset-uses.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), ROOT = new URL('..', import.meta.url), J = f => JSON.parse(readFileSync(new URL(f, ROOT), 'utf8'));
globalThis.window = globalThis; require('../ui/model.js');
const { named } = require('../ui/library.js'), B = require('../ui/stellate.js');
const KIND = { patch: 'patches', kit: 'kits', insert: 'inserts', chain: 'chains', mangles: 'mangles', mangle: 'mangles', grooves: 'grooves', groove: 'grooves', op: 'ops', fx: 'fx', space: 'fx' };
const lists = Object.fromEntries(['patches', 'kits', 'fx', 'inserts', 'chains', 'mangles', 'grooves', 'ops'].map(k => [k, J('ui/presets/' + k + '.json')]));
const missing = new Map(); let uses = 0;
const want = (kind, name, where) => { uses++; if (!named(lists[kind], name)) missing.set(kind + ' "' + name + '"', where); };

// ---- preset.load, wherever it is written
const files = dir => readdirSync(new URL(dir + '/', ROOT), { withFileTypes: true }).flatMap(d => d.isDirectory() ? files(dir + '/' + d.name) : /\.(spl|md|json|js|html)$/.test(d.name) ? [dir + '/' + d.name] : []);
for (const f of [...files('ui'), ...files('docs')]) {
  if (/^ui\/(presets|scripts|spl\/strings)|search\.json|\.min\.|s88engine/.test(f)) continue;
  const t = readFileSync(new URL(f, ROOT), 'utf8'); if (!t.includes('preset.load')) continue;
  for (const [, args] of t.matchAll(/preset\.load((?: +\w+=(?:\\?"[^"\\\n]*\\?"|[^\s"`]+))+)/g)) {
    const arg = k => (args.match(new RegExp('\\b' + k + '=\\\\?"([^"\\\\]*)\\\\?"')) || [])[1], k = KIND[arg('for')], n = arg('name');
    // This table records deliberately misspelt commands and their refusals.
    if (f === 'docs/SPL-REVIEW.md' && t.includes('preset.load' + args + '` | `preset.load REFUSED`')) continue;
    if (k && n && !/[{$<]|^NO SUCH/.test(n)) want(k, n, f);
  }
}
// a guided tutorial asks for a sound by its name, and the menus by theirs
for (const f of files('ui/tutorials')) if (f.endsWith('.spl')) for (const [, n] of readFileSync(new URL(f, ROOT), 'utf8').matchAll(/\bsound: "([^"]+)"/g)) want(named(lists.kits, n) ? 'kits' : 'patches', n, f);
// a demo song's tracks say which preset each one is
for (const f of files('ui/songs')) if (f.endsWith('.json')) for (const t of J(f).tracks || []) if (t.sound) want(t.mode === 3 ? 'kits' : 'patches', t.sound, f);
// a piece in the repertoire
for (const f of files('ui/spl/repertoire')) for (const [, n] of readFileSync(new URL(f, ROOT), 'utf8').matchAll(/\binstrument: "([^"]+)"/g)) want('patches', n, f);

// ---- the composer: what each genre plays, and every name in its tables
B.setGenres(J('ui/genres.json')); B.setCast(J('ui/cast.json')); B.usePresets(lists);
for (const g of B.genres()) for (const m of [0, 1, 2, 3]) want(m ? 'patches' : 'kits', B.soundFor(B.genre(g.name), m), 'the genre ' + g.name);
for (const [t, of] of Object.entries({ SOUNDS: B.SOUNDS, WHO: B.WHO, AMPS: B.AMPS })) for (const n of Object.values(of)) if (n) want('patches', n, 'B.' + t);
for (const n of Object.keys({ ...B.RANGES, ...B.REACH })) want('patches', n, 'B.RANGES');
// (KIT: the drummer's. A kit that another player has goes by its name alone)
for (const n of Object.keys(B.SOUND_TRIMS)) want(n.startsWith('KIT ') || named(lists.kits, n) ? 'kits' : 'patches', n.replace(/^KIT /, ''), 'B.SOUND_TRIMS');
for (const n of [...B.MACHINE_KITS, ...Object.values(B.KITS)]) want('kits', n, 'B.KITS');
for (const g of J('ui/genres.json').genres) {                              // (what the seed may choose, and the players some songs add)
  for (const [m, some] of Object.entries(g.choose?.sounds || {})) for (const [n] of some || []) want(+m ? 'patches' : 'kits', n, 'the genre ' + g.name);
  for (const x of g.extras || []) want(x.role === 'DRUMS' ? 'kits' : 'patches', x.sound, 'the genre ' + g.name);
}

assert.deepEqual([...missing].map(([n, f]) => n + ' in ' + f), []);
console.log('ok  ' + uses + ' uses of a preset by name, all in the library');
