// Finds a working example for each command a script may run, by running it: the steps its own `needs` asks for, then the
// command with arguments its own `gen` draws. What it finds is kept in data/examples.json, which ref.mjs prints and
// tests/manual.test.mjs runs again. An example written by hand in that file ("by": "hand") is never replaced.
//   node tools/manual/probe.mjs            the commands that have none
//   node tools/manual/probe.mjs --again    all but the ones written by hand
//   node tools/manual/probe.mjs --part 1/4 one of four parts, to a file of its own; --join puts them together
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { diff, lit, machine } from './machine.mjs';

const FILE = new URL('./data/examples.json', import.meta.url), kept = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const again = process.argv.includes('--again'), only = process.argv.slice(2).find(a => /^[a-z]/.test(a)), part = /(\d+)\/(\d+)/.exec(process.argv.join(' '));
const pieceAt = n => new URL('./data/examples.' + n + '.tmp.json', import.meta.url);
if (process.argv.includes('--join')) { for (let n = 1; existsSync(pieceAt(n)); ++n) { Object.assign(kept, JSON.parse(readFileSync(pieceAt(n), 'utf8'))); rmSync(pieceAt(n)); } save(FILE, kept); console.log(Object.keys(kept).length + ' kept'); process.exit(0); }
function save(at, all) { writeFileSync(at, JSON.stringify(Object.fromEntries(Object.entries(all).sort((a, b) => (a[0] < b[0] ? -1 : 1))), null, 1) + '\n'); }
const { C, A, H, w, Doc, run, quiet } = await machine(), U = w.S88State.U;
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const line = (id, a) => id + Object.entries(a || {}).filter(([, v]) => v !== undefined && typeof v !== 'function').map(([k, v]) => ' ' + C.wordOf(id, k) + '=' + lit(v)).join('');
const STARTS = [[], ['track.select track=7', 'track.remove'], ['track.select track=1'], ['track.select track=0'], ['track.select track=1', 'note.add notes=[{s: 0, n: 48, l: 4, v: 100}, {s: 8, n: 55, l: 4, v: 90}]'], ['track.select track=0', 'note.add notes=[{s: 0, n: 0, l: 1, v: 110}, {s: 4, n: 2, l: 1, v: 100}]']];
const page = c => (C.get('go.' + c.scope) ? ['go.' + c.scope] : []);

/** (a command that waits for something the machine without a screen never does) */
const within = job => { let t; return Promise.race([job, new Promise(ok => { t = setTimeout(() => ok(null), 4000); })]).finally(() => clearTimeout(t)); };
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
let made = 0, nth = 0; const none = [], mine = {};
for (const c of C.all().filter(c => A.splHost.has(c.id) && (!only || c.id.startsWith(only)))) {
  if (part && nth++ % +part[2] !== +part[1] - 1) continue; let tries = 0;
  if (kept[c.id] && (kept[c.id].by === 'hand' || !again)) continue; let best = null;
  find: for (const start of STARTS) for (const p of [[], page(c)]) for (let seed = 1; seed < 4; ++seed) {
    if (best && ++tries > 3) break find; // (it changes no song: a view, a file)
    if (p.length === 0 && page(c).length === 0 && seed > 2) continue; let x = null; try { x = await within(attempt(c, [...start, ...p], seed * 88)); } catch (e) { x = null; }
    if (x && (!best || (x.changes && !best.changes))) best = x; if (best && best.changes) break find;
  }
  if (best) { kept[c.id] = mine[c.id] = { src: best.src }; ++made; if (part && made % 20 === 0) save(pieceAt(part[1]), mine); } else none.push(c.id);
}
save(part ? pieceAt(part[1]) : FILE, part ? mine : kept);
console.log(made + ' found, ' + Object.keys(kept).length + ' kept, ' + none.length + ' with none' + (none.length ? ':\n' + none.join(' ') : '')); process.exit(0);
