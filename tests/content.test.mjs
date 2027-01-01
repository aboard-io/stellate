// What is written in SPL and built for the page (tools/content.mjs, docs/SPL-CONTENT.md): the page's files are what the scripts
// make; each thing says what it said when it was moved here, or what somebody has meant it to say since (tests/golden/content.txt);
// the page reads the same thing that the script says; and a mistake is named with its line.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, meant, prints, PRINTS } from '../tools/content.mjs';
import { rooms } from './content-page.mjs';

const ROOT = join(import.meta.dirname, '..'), require = createRequire(import.meta.url), ok = s => console.log('ok   ' + s), plain = v => JSON.parse(JSON.stringify(v));

// the same songs from the styles as their scripts have them and as the page does: a process for each, since a generator keeps its styles
if (process.argv[2] === 'songs') {
  if (process.argv[3] === 'scripts') { const S = {}; for (const [k, v] of Object.entries((await build('styles')).items)) { const [, id, name] = /^styles (\S+) (.+)$/.exec(k); (S[id] ??= {})[name] = v; } globalThis.window = { S88Styles: S }; }
  const { band } = await import('../tools/genre_songs.mjs'), B = band(), all = require('../ui/genres.json').genres.filter((g, i) => i % 24 === 0);
  if (process.argv[3] === 'scripts') assert.ok(!Object.keys(require.cache).some(f => f.endsWith('styles.js'))); // (the page's file was never asked)
  writeFileSync(1, all.map(g => JSON.stringify(B.build(null, { genre: g.name, seed: 7 })) + '\n').join('')); process.exit(0);
}

const { files, items } = await build();
for (const [f, text] of Object.entries(files)) assert.ok(readFileSync(join(ROOT, f), 'utf8') === text, f + ' is not what its scripts make: node tools/content.mjs');
ok(Object.keys(files).length + ' files are what the scripts make');

const page = await rooms(ROOT), now = new Map(prints(meant(items, page)).trim().split('\n').map(l => l.split('\t'))), was = new Map(readFileSync(PRINTS, 'utf8').trim().split('\n').map(l => l.split('\t')));
const other = [...new Set([...was.keys(), ...now.keys()])].filter(k => was.get(k) !== now.get(k));
assert.deepEqual(other, [], 'these say something else than they did. If that was meant: node tools/content.mjs --prints');
ok(was.size + ' things say what they said');

// ---- as the page reads them
for (const id of ['bassline', 'comping', 'melody', 'beat', 'flow']) {
  const { STYLES } = require('../ui/generators/' + id + '.js'), mine = Object.entries(items).filter(([k]) => k.startsWith('styles ' + id + ' '));
  assert.deepEqual(Object.keys(STYLES), mine.map(([k]) => k.slice(id.length + 8)), id);
  for (const [k, v] of mine) assert.equal(JSON.stringify(plain(STYLES[k.slice(id.length + 8)])), JSON.stringify(v), k);
}
const songs = how => execFileSync(process.execPath, [import.meta.filename, 'songs', how], { encoding: 'utf8', maxBuffer: 1 << 28 }), one = songs('page');
assert.ok(one === songs('scripts') && one.split('\n').length > 20); ok('the styles: ' + (one.split('\n').length - 1) + ' genres make the same songs, note for note, from the scripts and from the page\'s file');

// ---- a mistake is named, with its line
const tmp = mkdtempSync(join(tmpdir(), 's88-content-'));
try {
  for (const d of ['styles', 'rooms', 'stoats', 'film', 'band', 'starts', 'sounds']) cpSync(join(ROOT, 'ui/spl', d), join(tmp, d), { recursive: true });
  const says = (file, from, to) => { const f = join(tmp, file), src = readFileSync(f, 'utf8'); assert.ok(src.includes(from), from); writeFileSync(f, src.replace(from, to));
    const r = spawnSync(process.execPath, [join(ROOT, 'tools/content.mjs'), '--check'], { encoding: 'utf8', env: { ...process.env, S88_CONTENT_SPL: tmp } }); writeFileSync(f, src); assert.equal(r.status, 1); return r.stderr; };
  assert.match(says('styles/flow.spl', 'breath: 45', 'breath: 450'), /styles\/flow\.spl:\d+: old school breath needs a number from 0 to 100/);
  assert.match(says('styles/flow.spl', 'breath: 45', 'breathe: 45'), /has breathe, which is not one of/);
  assert.match(says('styles/flow.spl', 'breath: 45', 'breath: 46'), /not what the scripts make/);
  assert.match(says('rooms/west.spl', 'spring: 0.42', 'sprung: 0.42'), /rooms\/west\.spl:\d+: sf1966 has sprung, which is not one of/);
  assert.match(says('stoats/odd.spl', 'metre: ', 'meter: '), /stoats\/odd\.spl:\d+: odd-seven has meter, which is not one of/);
  assert.match(says('film/transitions.spl', 'steps: ', 'step: '), /film\/transitions\.spl:\d+: stutter has step, which is not one of/i);
  assert.match(says('band/drummers.spl', '"DOUBLEKICK"', '"DOUBLEKICKS"'), /band\/drummers\.spl:\d+: there is no fill called DOUBLEKICKS/);
  assert.match(says('sounds/rooms.spl', 'title: "Plate"', 'name: "Plate"'), /sounds\/rooms\.spl:\d+: plate has name, which is not one of/);
  ok('a mistake in a script is named, with its line');
} finally { rmSync(tmp, { recursive: true, force: true }); }
