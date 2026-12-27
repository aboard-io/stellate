// THE PROOF PROVED: faults put in on purpose, one at a time, on a copy of what the proof reads, and the quick form run there. Nothing of this checkout is touched.
//   node tools/room-proof.mjs faults [NUMBER …]
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CORE = 'ui/os/core/tabletop.js', APP = 'ui/os/app/tabletop.js', EDITS = 'ui/os/doc/edits.js';
/** [what is wrong now, file, what is there, what is put there] */
export const FAULTS = [
  ['a belt is laid though something stands in its way', CORE, "return why('belt-way'); }", '{} }'],
  ['things may stand in each other as long as one is not 20 cm higher', 'ui/table/solid.js', 'if (a.lo >= b.hi - 0.05 || b.lo >= a.hi - 0.05) return Infinity;', 'if (a.lo >= b.hi - 20 || b.lo >= a.hi - 20) return Infinity;'],
  ['what a tape machine needs is laid in a step of its own', APP, '...strung(c, d.next), d.first', "...(strung(c, d.next).length ? (window.S88Doc.dispatch(strung(c, d.next), { label: 'TAPE' }), []) : []), d.first"],
  ['the microphones creep a millimetre every time the song is read', CORE, 'return [r1(num(m[0], 0)), r1(num(m[1], 60))', 'return [r1(num(m[0], 0) + 0.1), r1(num(m[1], 60))'],
  ['a refusal has a text that was never written', CORE, "why('no-string')", "why('no-strng')"],
  ['who stood at a thing that is taken away goes on standing there', APP, "...(name === 'take' ? T.stands.left(c.s, d.next) : []), ", ''],
  ['a small wheel in the teeth of a large one is told to turn as fast', CORE, 'train: [train[t.slot].root, train[t.slot].ratio]', 'train: [train[t.slot].root, 1]'],
  ['no command of the Table says that it needs a Table', APP, "needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),\n  label: () => msg('tabletop-' + name)", "label: () => msg('tabletop-' + name)"],
  ["a belt goes round anything", CORE, "return belt ? (k.belt ? [[t.slot, 0]] : [])", "return belt ? [[t.slot, 0]]", "(belt ? !kind(f.kind).belt :", "(belt ? false :", "(belt ? !A.belt || !B.belt :", "(belt ? false :"],
  ['a copy of the room’s track is a second room', EDITS, "if (c.host?.id === 'tabletop') c.host = null;", ''],
  ['the notes do not reach the instrument they go to', CORE, 'chosen: s.chosen', 'chosen: -1'],
];
export function faults(root, only = []) {
  const dir = mkdtempSync(join(tmpdir(), 'room-proof-')), table = [], t = Date.now();
  try {
    for (const p of ['ui', 'tests/room', 'tests/headless.js', 'tools', 'src/stellate88/table', 'package.json', 'products']) if (existsSync(join(root, p))) cpSync(join(root, p), join(dir, p), { recursive: true });
    const run = () => { const r = spawnSync(process.execPath, [join(dir, 'tools/room-proof.mjs'), 'quick', '--json'], { encoding: 'utf8', maxBuffer: 1 << 28 }); try { return JSON.parse(r.stdout); } catch { return { faults: [{ part: 'all', rule: 'throws', says: (r.stderr || r.stdout).slice(-300), script: [] }] }; } };
    const whole = run(); if (whole.faults.length) { console.log('the copy is not clean to begin with:', JSON.stringify(whole.faults[0]).slice(0, 400)); return []; }
    for (const [i, [what, file, ...swaps]] of FAULTS.entries()) {
      if ((only.length && !only.includes(String(i + 1)))) continue; const f = join(dir, file), text = readFileSync(f, 'utf8'); let bad = text;
      for (let k = 0; k < swaps.length; k += 2) { if (!bad.includes(swaps[k])) throw new Error(`fault ${i + 1}: ${file} no longer has ${swaps[k]}`); bad = bad.replaceAll(swaps[k], () => swaps[k + 1]); }
      writeFileSync(f, bad); const r = run(); writeFileSync(f, text); const parts = {}; for (const q of r.faults) (parts[q.part] ||= new Set()).add(q.rule); const least = r.faults.filter(q => q.script.length).sort((a, b) => a.script.length - b.script.length)[0];
      table.push({ what, parts, least }); console.log(`${String(i + 1).padStart(2)}  ${what}\n      ${Object.keys(parts).length ? 'caught by ' + Object.entries(parts).map(([p, q]) => `${p} (${[...q].join(', ')})`).join(', ') : 'NOT CAUGHT'}${least ? `\n      ${least.script.join(' / ').slice(0, 220)}` : ''}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(`${table.filter(q => Object.keys(q.parts).length).length} of ${table.length} caught, in ${((Date.now() - t) / 1000).toFixed(0)} s`); return table;
}
