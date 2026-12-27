// The manual's cells run without a browser: each chapter's in order, as the reader runs them (ui/doc-run.js), on the machine
// without a screen. No sound is made, so whether a cell can be heard is tests/browser/docs.mjs's to say.
//   node tools/manual/cells.mjs NAME ...     run them, and print what each says
//   node tools/manual/cells.mjs --write NAME ...   put what each wrong script says now under it
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { machine } from './machine.mjs';
import { splNames, splRead } from '../spl_files.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url)), require = createRequire(import.meta.url), docs = join(root, 'ui/docs');
let set = null;
const ready = () => set || (set = (async () => {
  const { w, quiet, H } = await machine();
  // (the runner opens the commands in a hidden page of its own: here they are this one)
  w.S88V = w.S88V || { ready: Promise.resolve() }; w.S88Kernel = { open: () => ({ ready: Promise.resolve(w) }) };
  for (const f of ['doc-cells.js', 'repl-engine.js', 'song-runner.js', 'doc-run.js']) if (!(f === 'doc-cells.js' && w.S88DocCells)) require(join(root, 'ui', f));
  await w.S88Songs.machine();
  const json = f => JSON.parse(readFileSync(join(root, 'ui', f), 'utf8')), list = (d, k) => (Array.isArray(d) ? d : d[k] || []);
  const libs = Object.fromEntries(Object.entries(json('docs/libraries.json')).map(([n, m]) => [n, new Map(Object.entries(m))]));
  return { w, quiet, H, libs, shelf: { patches: list(json('presets/patches.json'), 'patches'), kits: list(json('presets/kits.json'), 'kits') } };
})());
void splNames; void splRead;
export const pathOf = name => { const a = join(docs, name + '.md'); return existsSync(a) ? a : join(docs, 'ref', name + '.md'); };
/** run a chapter's cells: [{ n, line, ok, error, out, alone, result (the fence under it), src }] */
export async function runChapter(name, text = readFileSync(pathOf(name), 'utf8')) {
  const { w, quiet, libs, shelf } = await ready(), d = w.S88DocCells.read(text, name), cells = d.cells.map(cell => ({ cell, src: cell.src, values: {} })), out = [];
  const b = w.S88DocRun.book({ cells: () => cells, libs, run: w.S88Songs.cell, live: () => true, show() {}, shelf: async () => shelf }); b.replan();
  for (const c of cells) { const r = await quiet(() => b.made(c.cell.i)); out.push({ n: c.cell.i + 1, line: c.cell.line, ok: r.ok, error: r.ok ? '' : (r.line ? 'line ' + r.line + ': ' : '') + r.error, out: r.out || [], log: r.log || null, alone: c.cell.alone, odd: c.cell.odd, src: c.src }); }
  return out;
}
/** the scripts that are wrong on purpose: a "text wrong" fence, and the message in the result fence under it: [{ line, src, want, got }] */
async function tutorial(src) { globalThis.S88TutorialCard || require(join(root, 'ui/tutorials/card.js')); try { await globalThis.S88TutorialCard.read(src); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }
const WRONG = /^```text wrong\n([\s\S]*?)\n```\s*\n+```result\n([\s\S]*?)\n```/gm;
export async function runWrong(text) {
  const { run } = await machine(), out = [];
  for (const m of text.matchAll(WRONG)) { const r = /^let tutorial\b/m.test(m[1]) ? await tutorial(m[1]) : await run(m[1], { script: true }); out.push({ line: text.slice(0, m.index).split('\n').length, src: m[1], want: m[2].trim(), got: r.ok ? 'it runs' : (r.line ? 'Line ' + r.line + ': ' : '') + r.error }); }
  return out;
}
if (process.argv[1] && process.argv[1].endsWith('cells.mjs')) {
  let bad = 0; const names = process.argv.slice(2).filter(a => a !== '--write'), write = process.argv.includes('--write');
  if (write) { for (const name of names) { const text = readFileSync(pathOf(name), 'utf8'), says = await runWrong(text); let i = 0;
    const now = text.replace(WRONG, (all, src, want) => { const { got } = says[i++]; return got ? all.slice(0, all.length - want.length - 4) + got + '\n```' : all; });
    if (now !== text) { writeFileSync(pathOf(name), now); console.log(name + ': ' + says.filter(x => x.got !== x.want).length + ' written'); } for (const x of says) if (!x.got) { ++bad; console.log('FAIL ' + name + ' line ' + x.line + ': this script is right'); } } process.exit(bad ? 1 : 0); }
  for (const name of names) { const text = readFileSync(pathOf(name), 'utf8');
    for (const c of await runChapter(name, text)) { if (!c.ok) ++bad; console.log((c.ok ? 'ok   ' : 'FAIL ') + name + ' cell ' + c.n + ' (line ' + c.line + ')' + (c.error ? ': ' + c.error : '') + (c.out.length ? '\n     ' + c.out.slice(0, 6).join('\n     ').slice(0, 400) : '')); }
    for (const x of await runWrong(text)) if (x.got !== x.want) { ++bad; console.log('FAIL ' + name + ' line ' + x.line + ': the message is "' + x.got + '", the page says "' + x.want + '"'); } }
  process.exit(bad ? 1 : 0);
}
