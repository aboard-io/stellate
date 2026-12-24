// WHICH EXAMPLES OF THE MANUAL CAN BE HEARD: runs every cell in the page and writes ui/docs/heard.json, a chapter's name to the
// keys of its cells that make a sound (S88DocRun.heard). Their button says Hear, the others' Run (ui/doc-cells-plane.js). A cell
// changed since says Run, and still sounds when it is run. A few minutes for all of it, seconds for a chapter:
//   node tools/manual/heard.mjs [chapter ...]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, home, root } from '../../tests/browser/site.mjs';

const FILE = root + 'ui/docs/heard.json', only = process.argv.slice(2), was = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const all = JSON.parse(readFileSync(root + 'ui/docs/index.json', 'utf8')).filter(x => x.cells).map(x => x.name), heard = only.length ? was : {};
const b = await chromium.launch(), p = await b.newPage(); await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
await p.evaluate(async () => {
  await S88Rooms.need('doc-cells.js', 'doc-run.js', 'spl-bridge.js', 'spl-next.js', 'repl-engine.js', 'kernel.js', 'song-runner.js'); await S88SplBridge.ensureReady();
  window.LIBS = Object.fromEntries(Object.entries(await (await fetch('docs/libraries.json')).json()).map(([n, m]) => [n, new Map(Object.entries(m))]));
});
let n = 0, of = 0;
for (const name of only.length ? only : all) {
  const at = ['', 'ref/'].map(d => root + 'ui/docs/' + d + name + '.md').find(existsSync); if (!at) continue;
  const r = await p.evaluate(async ({ md, name }) => {
    const cells = S88DocCells.read(md.replace(/<!--[\s\S]*?-->/g, ''), name).cells.map(cell => ({ cell, src: cell.src, values: {} })), shelf = async () => ({ patches: S88L.loadPresets('patches') || [], kits: S88L.loadPresets('kits') || [] });
    const B = S88DocRun.book({ cells: () => cells, libs: window.LIBS, run: (...a) => S88Songs.cell(...a), live: () => true, show() {}, shelf }); B.replan(); const base = (await B.empty()).song, keys = [], bad = [];
    for (let i = 0; i < cells.length; ++i) { try { const r = await B.made(i), f = B.plan()[i].facts.last; if (!r.ok) { bad.push(i + 1 + ': ' + r.error); continue; } if (S88DocRun.heard(r, base, f && r.vars && r.vars.get(f))) keys.push(cells[i].cell.key); } catch (e) { bad.push(i + 1 + ': ' + (e && e.message || e)); } }
    return { keys, bad, n: cells.length };
  }, { md: readFileSync(at, 'utf8'), name });
  if (r.keys.length) heard[name] = r.keys; else delete heard[name]; n += r.keys.length; of += r.n; for (const x of r.bad) console.log(name, x);
}
writeFileSync(FILE, '{\n' + Object.keys(heard).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(heard[k])).join(',\n') + '\n}\n'); console.log(n + ' of ' + of + ' examples can be heard'); await b.close(); process.exit(0);
