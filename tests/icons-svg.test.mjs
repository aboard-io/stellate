// The drawn icons (tools/icons/svg, docs/HIG.md 15): every icon a command, a page or a view names has its SVG, so
// SMOOTH never falls back to a bitmap; every icon and pointer there is has one; every file keeps the style; and
// ui/os/toolkit/iconsvg.js is what the files make.
//   node tests/icons-svg.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { ROOT, loadG, usage } from '../tools/icons/lib.mjs';
import { build, parse, fileOf, nameOf } from '../tools/make_icon_svgs.mjs';

let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const G = loadG(), win = { S88G: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui/os/toolkit/iconsvg.js'), 'utf8'), { window: win });
const S = win.S88G.SVG;

T('every icon a command, a page tab, a view or a studio names has an SVG', () => {
  const used = usage(G);
  assert(used.size > 300, 'the icons in use were found (' + used.size + ')');
  const none = [...used].filter(([k]) => !S.icons[k]).map(([k, who]) => k + ' (' + who.slice(0, 3).join(', ') + ')');
  assert.deepStrictEqual(none, [], 'icons in use with no SVG: draw tools/icons/svg/<name>.svg, then node tools/make_icon_svgs.mjs');
});

T('every icon and every pointer there is has an SVG, and every SVG is an icon or a pointer', () => {
  assert.deepStrictEqual(Object.keys(G.ICONS).filter(k => !S.icons[k]), [], 'icons with no SVG');
  assert.deepStrictEqual(Object.keys(G.POINTERS).filter(k => !S.pointers[k]), [], 'pointers with no SVG');
  assert.deepStrictEqual(Object.keys(S.icons).filter(k => !G.ICONS[k]), [], 'SVGs that name no icon');
});

T('iconsvg.js is what the files make, and every file keeps the style (24 grid, round 2-unit stroke, currentColor, one accent)', () => {
  const b = build();
  assert.deepStrictEqual(b.errs, []);
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'ui/os/toolkit/iconsvg.js'), 'utf8'), b.js, 'stale: run node tools/make_icon_svgs.mjs');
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
  for (const k of Object.keys(G.ICONS)) assert.strictEqual(nameOf(fileOf(k)), k);
  assert.strictEqual(fileOf('fx:TAPE ECHO'), 'fx.TAPE+ECHO.svg');
});

T('drawing: under SMOOTH G.icon draws the SVG in the box the bitmap takes, tinted; PIXEL and no Path2D draw the bitmap', () => {
  const g2 = loadG(); vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui/os/toolkit/iconsvg.js'), 'utf8'), { window: { S88G: g2 } });
  const vec = [], pix = [];
  g2.vec = (ops, x, y, s, v, ink, acc, pal) => { vec.push({ x, y, s, v, ink, acc, pal }); return true; };
  const pm = g2.pixmap; g2.pixmap = (key, w, h, sc, cell, x, y) => pix.push({ w: w * sc, x, y });
  try {
    g2.look = 'pixel'; g2.icon('play', 10, 20, 'ink', null, 16); assert.strictEqual(vec.length, 0); assert.strictEqual(pix.length, 1, 'PIXEL: the bitmap');
    const box = pix[0];
    g2.look = 'smooth'; g2.icon('play', 10, 20, 'ink', null, 16);
    assert.strictEqual(vec.length, 1, 'SMOOTH: the drawing'); assert.strictEqual(pix.length, 1, 'and no bitmap');
    assert.deepStrictEqual([vec[0].x, vec[0].y, vec[0].s], [box.x, box.y, box.w], 'in the bitmap\'s box');
    assert.strictEqual(vec[0].acc, S.icons.play.a, 'its own accent'); assert.strictEqual(vec[0].v, 24);
    g2.icon('play', 0, 0, 'ink', 'amber', 12); assert.strictEqual(vec[1].acc, 'amber', 'the accent passed in');
    g2.icon('play', 0, 0, 'g8', null, 12); assert(/^g\d+$/.test(vec[2].acc), 'dimmed: the accent greyed (' + vec[2].acc + ')');
    g2.icon('play', 0, 0, 'white', null, 12, true); assert.strictEqual(vec[3].acc, 'white', 'solid: all ink');
    g2.vec = () => false; g2.icon('stop', 0, 0, 'ink', null, 12); assert.strictEqual(pix.length, 2, 'no Path2D: the bitmap');
  } finally { g2.pixmap = pm; }
});
console.log(n + ' passed');
