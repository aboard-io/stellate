// HOW MUCH OF THE STYLES IS ON THE GRID (docs/GRID.md, "The scales"): each size in a style sheet that is none of the grid's is counted.
//   node tools/grid-check.mjs            the count for each sheet, most first, and what is off by kind
//   node tools/grid-check.mjs --check    fails when a sheet has more of them than it had (tools/grid-off.json)
//   node tools/grid-check.mjs --write    keeps today's counts
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), KEPT = path.join(root, 'tools/grid-off.json');
const SPACE = [0, 1, 2, 3, 6, 12, 18, 24, 30, 36, 42, 48];
/** what each property may be: [which properties, their sizes] */
const KINDS = {
  type: [/^font(-size)?$/, [12, 14, 15, 18, 24, 30]],
  space: [/^(gap|(row|column)-gap|padding.*|margin.*)$/, SPACE],
  corner: [/^border-radius$/, [0, 1, 2, 3, 6, 12]],
  height: [/^(min-)?height$/, [0, 1, 2, 3, 6, 12, 18, 24, 30, 36, 42, 45, 48, 60, 72, 84]],
};
const sheets = ['ui', 'ui/kit'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.css')).map(f => d + '/' + f)).sort();

const off = {}, kinds = {};
let all = 0;
for (const f of sheets) {
  const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  off[f] = 0;
  for (const [, name, value] of text.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/g)) {
    const kind = Object.keys(KINDS).find(k => KINDS[k][0].test(name));
    if (!kind) continue;
    // (in calc a number is a part of a sum, and a font's second number is the height of its line)
    for (const [, n] of value.replace(/\/\s*[\d.]+px/g, '').matchAll(/(?<![\w.])(\d+(?:\.\d+)?)px/g)) {
      all++;
      if (KINDS[kind][1].includes(Number(n)) || (kind === 'height' && n > 84 && n % 6 === 0)) continue;
      off[f]++;
      kinds[kind] = (kinds[kind] || 0) + 1;
    }
  }
}
const sum = Object.values(off).reduce((a, b) => a + b, 0), how = process.argv[2];
if (how === '--write') fs.writeFileSync(KEPT, JSON.stringify(off, null, 1) + '\n');
if (how === '--check') {
  const kept = JSON.parse(fs.readFileSync(KEPT, 'utf8')), more = Object.keys(off).filter(f => off[f] > (kept[f] ?? 0));
  for (const f of more) console.log(`${f}: ${off[f]} sizes off the grid, ${kept[f] ?? 0} before`);
  process.exitCode = more.length ? 1 : 0;
} else for (const [f, n] of Object.entries(off).sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(String(n).padStart(5), f);
console.log(`${all - sum} of ${all} sizes are on the grid (${Math.round((all - sum) / all * 100)} %). Off:`, kinds);
