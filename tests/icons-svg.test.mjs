// The icons (tools/icons/svg, docs/HIG.md 15): every icon a command, a preset, a shelf card or a page names is drawn, every
// file keeps the style, and ui/kit/iconsvg.js is what the files make.
//   node tests/icons-svg.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { ROOT, build, parse, fileOf, nameOf } from '../tools/make_icon_svgs.mjs';

let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui/kit/iconsvg.js'), 'utf8'), { window: win });
const S = win.S88IconSvgs;
const H = createRequire(import.meta.url)('./headless').boot(); await H.ready;

T('every icon a command names is drawn', () => {
  const all = globalThis.window.S88C.all(), named = all.filter(c => typeof c.icon === 'string');
  assert(named.length > 300, 'the commands were found (' + named.length + ')');
  assert.deepStrictEqual(named.filter(c => !S.icons[c.icon]).map(c => c.icon + ' (' + c.id + ')'), [], 'draw tools/icons/svg/<name>.svg, then node tools/make_icon_svgs.mjs');
});

T('every icon an SPL file names is drawn', () => {
  const none = [];
  (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else if (f.name.endsWith('.spl')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/^\/\/ @icon (\S.*)$/gm)) if (!S.icons[m[1].trim()]) none.push(m[1].trim() + ' (' + path.relative(ROOT, p) + ')'); } })(path.join(ROOT, 'ui/spl'));
  assert.deepStrictEqual(none, []);
});

T('iconsvg.js is what the files make, and every file keeps the style (24 grid, round 2-unit stroke, currentColor, one accent)', () => {
  const b = build();
  assert.deepStrictEqual(b.errs, []);
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'ui/kit/iconsvg.js'), 'utf8'), b.js, 'stale: run node tools/make_icon_svgs.mjs');
});

T('the style is held: a fill not in currentColor, two accents, another stroke, a stray element or a missing coordinate fail', () => {
  const head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  assert.deepStrictEqual(parse(head + '<path d="M3 3h18"/></svg>', 'ok').errs, []);
  assert(parse(head + '<path d="M3 3h18" fill="#f00"/></svg>', 'x').errs.length, 'a raw colour');
  assert(parse(head + '<circle cx="3" cy="3" r="1" style="fill:var(--accent,#f00)"/><circle cx="6" cy="3" r="1" style="fill:var(--accent,#0f0)"/></svg>', 'x').errs.length, 'two accents');
  assert(parse(head + '<g><path d="M3 3h18"/></g></svg>', 'x').errs.length, 'a group');
  assert(parse(head.replace('stroke-width="2"', 'stroke-width="1"') + '<path d="M3 3h18"/></svg>', 'x').errs.length, 'another stroke');
  assert(parse(head + '<line x1="3" y1="3" x2="9"/></svg>', 'x').errs.length, 'a missing coordinate');
  const c = parse(head + '<circle cx="12" cy="12" r="4" style="fill:var(--accent,#2c3)"/></svg>', 'ok');
  assert.deepStrictEqual(c.ops[0].slice(1), [2, 1, 2, 1, 0], 'a circle: path data, the accent filled, the ink stroked'); assert.strictEqual(c.acc, '#22cc33', 'as six digits');
  const mc = parse(head + '<rect x="2" y="2" width="20" height="20" style="fill:var(--shade,#334)"/><circle cx="12" cy="12" r="4" style="fill:var(--accent,#f82)"/><path d="M6 6h4" style="stroke:var(--hi,#ffc)"/></svg>', 'mc');
  assert.deepStrictEqual(mc.errs, [], 'semantic multi-color layers pass');
  assert.deepStrictEqual(mc.pal, ['#333344', '#ffffcc'], 'extra palette colours extracted');
  assert.strictEqual(mc.ops[0][1], 3, 'first extra colour at slot 3');
  assert.strictEqual(mc.ops[2][2], 4, 'second extra colour at slot 4');
});

T('file names: ":" as ".", " " as "+", both ways', () => {
  for (const k of Object.keys(S.icons)) assert.strictEqual(nameOf(fileOf(k)), k);
  assert.strictEqual(fileOf('fx:TAPE ECHO'), 'fx.TAPE+ECHO.svg');
});
console.log(n + ' passed');
process.exit(0);
