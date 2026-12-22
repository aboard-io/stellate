// Finds a working example for each command a script may run, by running it: the steps its own `needs` asks for, then the
// command with arguments its own `gen` draws. What it finds is kept in data/examples.json, which ref.mjs prints and
// tests/manual.test.mjs runs again. An example written by hand in that file ("by": "hand") is never replaced.
//   node tools/manual/probe.mjs            the commands that have none
//   node tools/manual/probe.mjs --again    all but the ones written by hand
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { diff, lit, machine } from './machine.mjs';

const FILE = new URL('./data/examples.json', import.meta.url), kept = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const again = process.argv.includes('--again'), only = process.argv.slice(2).find(a => !a.startsWith('--'));
const { C, A, H, w, Doc, run, quiet } = await machine(), U = w.S88State.U;
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const line = (id, a) => id + Object.entries(a || {}).filter(([, v]) => v !== undefined && typeof v !== 'function').map(([k, v]) => ' ' + k + '=' + lit(v)).join('');
const STARTS = [[], ['track.select t=7', 'track.remove'], ['track.select t=1'], ['track.select t=0'], ['track.select t=1', 'note.add notes=[{s: 0, n: 48, l: 4, v: 100}, {s: 8, n: 55, l: 4, v: 90}]'], ['track.select t=0', 'note.add notes=[{s: 0, n: 0, l: 1, v: 110}, {s: 4, n: 2, l: 1, v: 100}]']];
const page = c => (C.get('go.' + c.scope) ? ['go.' + c.scope] : []);

async function attempt(c, start, seed) {
  await run(start.join('\n')); const script = start.slice(), r = seeded(seed);
  for (let step = 0; step < 6; ++step) {
    const ctx = C.ctx(); let a = null; for (let k = 0; k < 12 && !a; ++k) { let g; try { g = c.gen ? c.gen(ctx, r) : {}; } catch (e) { g = null; } if (g && C.when(c.id, g, ctx) && !C.checkArgs(c.id, g).length) a = g; }
    if (a) { script.push(line(c.id, a)); const x = await run(script.join('\n')); if (!x.ok) return null; const bare = await run(script.slice(0, -1).join('\n')); const d = diff(JSON.parse(bare.after), JSON.parse(x.after)); return { src: script.join('\n'), changes: d.total }; }
    let n = null; try { n = c.needs && c.needs(ctx); } catch (e) { n = null; } if (!n || !A.splHost.has(n[0])) return null;
    const l = line(n[0], n[1]); if (script.includes(l)) return null; script.push(l); try { await quiet(() => C.exec(n[0], n[1] || {}, { confirmed: true })); } catch (e) { return null; } H.frames(1);
  }
  return null;
}
let made = 0; const none = [];
for (const c of C.all().filter(c => A.splHost.has(c.id) && (!only || c.id.startsWith(only)))) {
  if (kept[c.id] && (kept[c.id].by === 'hand' || !again)) continue; let best = null;
  find: for (const start of STARTS) for (const p of [[], page(c)]) for (let seed = 1; seed < 4; ++seed) {
    if (p.length === 0 && page(c).length === 0 && seed > 2) continue; let x = null; try { x = await attempt(c, [...start, ...p], seed * 88); } catch (e) { x = null; }
    if (x && (!best || (x.changes && !best.changes))) best = x; if (best && best.changes) break find;
  }
  if (best) { kept[c.id] = { src: best.src }; ++made; } else none.push(c.id);
}
writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(kept).sort((a, b) => (a[0] < b[0] ? -1 : 1))), null, 1) + '\n');
console.log(made + ' found, ' + Object.keys(kept).length + ' kept, ' + none.length + ' with none' + (none.length ? ':\n' + none.join(' ') : '')); process.exit(0);
