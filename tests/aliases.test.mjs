// Every name a preset ever had still loads the sound it named (docs/PRESET-LIBRARY.md). tests/fixtures/preset-names.json
// holds the 817 names before the library, each with a hash of its sound data and its level, made from the presets as they
// were; here each is looked up through ui/library.js, as the app does, and the two compared. What was changed on purpose is
// listed in the fixture (`changed`), with why.
//   node tests/aliases.test.mjs                 the check
//   node tests/aliases.test.mjs --make DIR OUT  the fixture's names from DIR (a ui/presets of before)
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import library from '../ui/library.js';

const HERE = new URL('.', import.meta.url).pathname, FIXTURE = join(HERE, 'fixtures/preset-names.json');
const KINDS = ['patches', 'kits', 'fx', 'inserts', 'chains', 'mangles', 'grooves', 'ops'];
const BODY = ['patch', 'kit', 'fx', 'insert', 'sound', 'inserts', 'sends', 'feeds', 'fxOrder', 'width', 'notes', 'len', 'bpm', 'mangles', 'drums', 'bass', 'swing', 'groove', 'op', 'tracks', 'type', 'lyric', 'card'];
/** the sound alone: no names (nor the ten letters an FM voice keeps of its own), no patch gain (its level is held apart) */
function sound(v, key, op) {
  if (Array.isArray(v)) {
    if (key === 'fm' && op) { const at = op === 'FM6' ? 145 : 77; return v.map((x, i) => i >= at && i < at + 10 ? 0 : x); }
    return v.map(x => sound(x));
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().filter(k => k !== 'name' && !(k === 'gain' && v.ops)).map(k => [k, sound(v[k], k, v.type)]));
  return v;
}
const read = (dir, kind) => JSON.parse(readFileSync(join(dir, kind + '.json'), 'utf8'));
const load = dir => Object.fromEntries(KINDS.map(k => [k, read(dir, k)]));
/** a chain names its sound and effects: what it loads, not the words */
const resolved = (p, kind, all) => {
  const o = Object.fromEntries(BODY.filter(k => k in p).map(k => [k, p[k]]));
  if (kind !== 'chains') return o;
  const of = (k, n) => { const q = n == null ? null : library.named(all[k], n); assert(n == null || q, `${p.name}: no ${k} ${n}`); return q && sound(resolved(q, k, all)); };
  o.sound = p.sound.patch ? of('patches', p.sound.patch) : of('kits', p.sound.kit);
  o.inserts = (p.inserts || []).map(n => of('inserts', n)); if (p.fx) o.fx = p.fx.map(n => of('fx', n));
  return o;
};
const hash = (p, kind, all) => createHash('sha256').update(JSON.stringify(sound(resolved(p, kind, all)))).digest('hex').slice(0, 16);
const level = p => p.level ?? null;

const [flag, dir, out] = process.argv.slice(2);
if (flag === '--make') {
  const all = load(dir), names = {};
  for (const k of KINDS) names[k] = Object.fromEntries(all[k].map(p => [p.name, [hash(p, k, all), level(p)]]));
  writeFileSync(out, '{\n "changed": {},\n "names": {\n' + KINDS.map(k => `  "${k}": {\n` + Object.entries(names[k]).map(([n, v]) => '   ' + JSON.stringify(n) + ': ' + JSON.stringify(v)).join(',\n') + '\n  }').join(',\n') + '\n }\n}\n');
} else {
  const all = load(join(HERE, '../ui/presets')), { names, changed } = JSON.parse(readFileSync(FIXTURE, 'utf8')), used = new Set(), wrong = [];
  let n = 0;
  for (const kind of KINDS) for (const [name, [was, lev]] of Object.entries(names[kind])) {
    n++;
    const p = library.named(all[kind], name), id = kind + ':' + name, said = changed[id] || {};
    if (!p) { wrong.push(`${id}: nothing loads`); continue; }
    if (hash(p, kind, all) !== was) { if (said.sound) used.add(id); else wrong.push(`${id} loads ${p.name}: another sound`); }
    if (level(p) !== lev) { if (said.level) used.add(id); else wrong.push(`${id} loads ${p.name}: level ${level(p)}, was ${lev}`); }
  }
  for (const id of Object.keys(changed)) if (!used.has(id)) wrong.push(`${id}: listed as changed, and it is as it was`);
  assert.deepEqual(wrong, []);
  console.log(`aliases: ${n} old names load, ${n - used.size} as they were, ${used.size} changed on purpose`);
}
