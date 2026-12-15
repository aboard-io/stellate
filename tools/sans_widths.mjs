#!/usr/bin/env node
// SMOOTH's widths for the node tests (tests/ui/fonts/sans-widths.json, read by tests/ui/harness.js): every character a
// field takes (ui/os/toolkit/text.js) in each face gfx.js's SMOOTH tables use (its sans(weight, size) calls), as
// Chrome on a Mac measures them (the system sans, SF Pro: the widest of the stack). Run it on a Mac after the faces
// change: node tools/sans_widths.mjs (it needs Playwright's Chromium)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const R = /const RANGES = '([^']+)'/.exec(readFileSync(join(ROOT, 'ui/os/toolkit/text.js'), 'utf8'))[1];
const cps = []; for (const r of R.split(',')) { const [a, b] = r.split('-'); for (let c = parseInt(a, 16); c <= parseInt(b || a, 16); ++c) cps.push(c); }
const gfx = readFileSync(join(ROOT, 'ui/os/toolkit/gfx.js'), 'utf8'), fam = /const SANS = '([^']+)'/.exec(gfx)[1];
const faces = [...new Set([...gfx.matchAll(/sans\((\d+), (\d+)\)/g)].map(m => m[1] + '/' + m[2]))].sort();
const b = await chromium.launch(); const p = await b.newPage();
const w = await p.evaluate(({ cps, fam, faces }) => { const g = document.createElement('canvas').getContext('2d'), out = {};
  for (const f of faces) { const [wt, sz] = f.split('/'); g.font = wt + ' ' + sz + 'px ' + fam; out[f] = cps.map(c => Math.round(g.measureText(String.fromCodePoint(c)).width * 100)); }
  return out; }, { cps, fam, faces });
await b.close();
writeFileSync(join(ROOT, 'tests/ui/fonts/sans-widths.json'), JSON.stringify({ about: 'SMOOTH (ui/os/toolkit/gfx.js): each drawable character (cps, ui/os/toolkit/text.js) as Chrome on macOS measures it in the system sans (SF Pro), per weight/size, in hundredths of a pixel. Made by tools/sans_widths.mjs', cps: cps.join(','), w }));
console.log('sans widths: ' + faces.join(' '));
