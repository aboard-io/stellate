// Stellate-specific atlas links & scope tests: real Stellate module graph, ui/os/packages.json,
// S88* globals, command symbol edges, and Stellate product scopes. MIT
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { buildIndex } from '../tools/atlas/index.mjs';
import { buildLinks, CERTAINTY, MIN_CERTAINTY } from '../tools/atlas/links.mjs';
import { match as matchScope } from '../tools/atlas/scope.mjs';
import { yardstick } from './atlas/yardstick.mjs';

const require = createRequire(import.meta.url);
const A = require('../ui/lib/atlas/math.js');
const LinksLib = require('../ui/lib/atlas/links.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ys = yardstick();

let checks = 0, failed = 0;
/** @param {unknown} cond @param {string} msg */
function ok(cond, msg) {
  ++checks;
  if (!cond) { ++failed; console.error('FAIL:', msg); }
}

/** @param {ReturnType<typeof repoLinks.all>} linksObj @param {string} fromId @param {string} toId @param {string} [kind] */
function hasEdge(linksObj, fromId, toId, kind) {
  const fi = linksObj.ids.indexOf(fromId);
  const ti = linksObj.ids.indexOf(toId);
  if (fi < 0 || ti < 0) return false;
  for (let e = 0; e < linksObj.from.length; ++e) {
    if (linksObj.from[e] === fi && linksObj.to[e] === ti && (!kind || linksObj.kinds[linksObj.kind[e] ?? -1] === kind)) return true;
  }
  return false;
}

/** @param {Array<{ points: Array<[number, number]> }>} routes @param {Array<{ x: number, y: number, w: number, h: number }>} nameRects */
function countNameCrossings(routes, nameRects) {
  let hits = 0;
  for (const r of routes) {
    for (let j = 0; j + 1 < r.points.length; ++j) {
      const a = r.points[j], b = r.points[j + 1];
      if (!a || !b) continue;
      for (const nr of nameRects) if (LinksLib.segHitsRect(a[0], a[1], b[0], b[1], nr, 0)) ++hits;
    }
  }
  return hits;
}

// 1. Real Stellate repository links & module graph
const repoIdx = buildIndex(ROOT);
const repoLinks = buildLinks(repoIdx);
const repoStats = repoLinks.stats();
const repoAll = repoLinks.all();

ok(repoAll.v === 1 && typeof repoAll.rev === 'string' && repoAll.rev.length > 0, 'real repo Links has v=1 and rev');
ok(repoStats.edges > 3000, `real repo extracted ${repoStats.edges} verified edges`);
for (const k of ['import', 'script', 'package', 'global', 'include', 'cmake', 'command', 'test']) {
  ok((repoStats.byKind[k] || 0) > 0, `real repo has '${k}' links (count=${repoStats.byKind[k] || 0})`);
}

let badId = 0, selfLoop = 0, symbolTargets = 0;
for (const id of repoAll.ids) {
  if (!repoIdx.nodes.has(id)) ++badId;
  if (id.startsWith('s:')) ++symbolTargets;
}
for (let e = 0; e < repoAll.from.length; ++e) if (repoAll.from[e] === repoAll.to[e]) ++selfLoop;
ok(badId === 0 && selfLoop === 0, `all endpoints valid and zero self-loops (bad=${badId}, self=${selfLoop})`);
ok(symbolTargets > 20, `certain symbol-level command links extracted (count=${symbolTargets})`);

ok(hasEdge(repoAll, 'f:tools/atlas/index.mjs', 'f:tools/atlas/tokens.mjs', 'import'), 'index.mjs -> tokens.mjs import');
ok(hasEdge(repoAll, 'f:tools/atlas/index.mjs', 'f:ui/lib/atlas/math.js', 'import'), 'index.mjs -> math.js require');
ok(hasEdge(repoAll, 'f:ui/atlas.html', 'f:ui/lib/atlas/bridge.js', 'script'), 'atlas.html -> bridge.js script');
ok(hasEdge(repoAll, 'f:ui/export-page.js', 'f:ui/export-worker.js', 'script'), 'export-page.js -> export-worker.js');
ok(hasEdge(repoAll, 'f:ui/export-worker.js', 'f:ui/export-core.js', 'script'), 'export-worker.js -> export-core.js');
ok(hasEdge(repoAll, 'f:ui/web-backend.js', 'f:ui/worklet.js', 'script'), 'web-backend.js -> worklet.js');
ok(hasEdge(repoAll, 'f:ui/index.html', 'f:ui/os/packages.json', 'package'), 'ui/index.html -> packages.json');
ok(hasEdge(repoAll, 'f:ui/os/packages.json', 'f:ui/os/core/commands.js', 'package'), 'packages.json -> commands.js');
ok(hasEdge(repoAll, 'f:src/stellate88/Engine.cpp', 'f:src/stellate88/EngineRt.h', 'include'), 'Engine.cpp -> EngineRt.h');
ok(hasEdge(repoAll, 'f:src/stellate88/EngineRt.h', 'f:src/stellate88/EngineImpl.h', 'include'), 'EngineRt.h -> EngineImpl.h');
ok(hasEdge(repoAll, 'f:src/stellate88/Engine.cpp', 'f:CMakeLists.txt', 'cmake'), 'Engine.cpp -> CMakeLists.txt');
ok(hasEdge(repoAll, 'f:tests/atlas-math.test.mjs', 'f:ui/lib/atlas/math.js', 'test'), 'atlas-math.test.mjs -> math.js');
ok(hasEdge(repoAll, 'f:ui/surface.js', 'f:ui/os/core/commands.js', 'global'), 'surface.js -> commands.js via S88C');

const updateLimit = ys.limit(20);
for (const rel of ['ui/lib/atlas/math.js', 'ui/os/core/commands.js', 'ui/model.js', 'CMakeLists.txt', 'ui/os/app/song.js']) {
  const u = repoLinks.updateFile(rel);
  ok(u.changed && u.ms < updateLimit, `incremental updateFile(${rel}) took ${u.ms.toFixed(2)} ms (< ${updateLimit.toFixed(1)} ms)`);
}

const prodNodes = [...repoIdx.nodes.values()].filter(n => n.kind === 'product');
const prodModules = prodNodes.map(n => ({ id: n.id, size: n.size }));
const prodLinks = repoLinks.between();
LinksLib.between(prodLinks, prodModules);
const realMatrix = LinksLib.matrix(prodLinks, prodModules);
ok(realMatrix.order.length === prodModules.length, 'matrix covers all Stellate products');
ok(realMatrix.belowWeight + realMatrix.aboveWeight === realMatrix.totalWeight, 'matrix weight accounting exact');
ok(realMatrix.belowWeight > realMatrix.aboveWeight, 'matrix puts majority of Stellate links below diagonal');

{
  const rootChunk = repoIdx.chunk('system');
  if (!rootChunk) throw new Error('missing system chunk');
  const win = { w: 1280, h: 720 };
  const view = A.hold({ x: 0, y: 0, w: 1, h: 1 / rootChunk.aspect }, win, { share: 0.94 });
  const prodRects = new Map();
  const prodNameRects = [];
  for (let i = 1; i < rootChunk.ids.length; ++i) {
    const id = rootChunk.ids[i];
    if (!id || !id.startsWith('p:')) continue;
    const r = { x: rootChunk.rects[4 * i] ?? 0, y: (rootChunk.rects[4 * i + 1] ?? 0) / rootChunk.aspect, w: rootChunk.rects[4 * i + 2] ?? 0, h: (rootChunk.rects[4 * i + 3] ?? 0) / rootChunk.aspect };
    const sr = A.place(view, r);
    const nr = { x: sr.x + 0.08 * sr.w, y: sr.y + 0.14 * sr.h, w: 0.84 * sr.w, h: 0.72 * sr.h };
    prodRects.set(id, { ...sr, nameRect: nr });
    prodNameRects.push(nr);
  }
  const parentMap = new Map();
  for (const n of repoIdx.nodes.values()) if (n.parent) parentMap.set(n.id, n.parent.id);
  const studioLinks = repoLinks.forNode('p:studio');
  if (!studioLinks) throw new Error('missing studio links');
  const rolled = LinksLib.roll(studioLinks, prodRects, 'p:studio', { parentOf: parentMap });
  const routed = LinksLib.route(rolled, prodRects, win, { chosen: 'p:studio', names: prodNameRects, view });
  ok(routed.length > 0 && countNameCrossings(routed, prodNameRects) === 0, 'zero name crossings on Stellate product map');
}

const atlasScope = matchScope(repoIdx, { within: ['p:studio'], kinds: ['code'], words: 'atlas' });
ok(atlasScope.total > 10 && atlasScope.ids.includes('f:ui/lib/atlas/math.js'), `Stellate studio+code+atlas scope matched ${atlasScope.total}`);

// 2. Stellate adapter fixture: ui/os/packages.json, S88* globals, command symbol, ambiguous global drop
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-stellate-links-'));
try {
  fs.mkdirSync(path.join(tmpDir, 'products'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'ui/os/core'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'ui/os/app'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'products/products.json'), JSON.stringify({
    order: ['app', 'core'],
    products: {
      app: { name: 'App', does: 'UI', files: ['ui/index.html', 'ui/os/app/**', 'ui/os/packages.json'] },
      core: { name: 'Core', does: 'Logic', files: ['ui/os/core/**', 'tests/**'] },
    },
  }));
  fs.writeFileSync(path.join(tmpDir, 'ui/os/packages.json'), JSON.stringify({
    packages: [
      { name: 'core', dir: 'core', exports: ['S88Core'], uses: [], files: ['core.js'] },
      { name: 'app', dir: 'app', exports: ['S88Ui'], uses: ['core'], files: ['main.js', 'dup1.js', 'dup2.js'] },
    ],
  }));
  fs.writeFileSync(path.join(tmpDir, 'ui/index.html'), '<script src="os/core/core.js"></script><script>fetch("os/packages.json");</script>\n');
  fs.writeFileSync(path.join(tmpDir, 'ui/os/core/core.js'), 'window.S88Core = { ping() {} };\nC.def("core.ping", () => 1);\n');
  fs.writeFileSync(path.join(tmpDir, 'ui/os/app/main.js'), 'import "../core/core.js";\nwindow.S88Ui = { go() { S88Core.ping(); S88C.exec("core.ping"); S88Ambig.x(); } };\n');
  fs.writeFileSync(path.join(tmpDir, 'ui/os/app/dup1.js'), 'window.S88Ambig = { x() {} };\n');
  fs.writeFileSync(path.join(tmpDir, 'ui/os/app/dup2.js'), 'window.S88Ambig = { x() {} };\n');
  fs.writeFileSync(path.join(tmpDir, 'tests/core.test.mjs'), 'import "../ui/os/core/core.js";\nconst x = read("nonexistent_guess.js");\n');

  const fxIdx = buildIndex(tmpDir);
  const fxLinks = buildLinks(fxIdx);
  const fxAll = fxLinks.all();
  ok(hasEdge(fxAll, 'f:ui/os/app/main.js', 'f:ui/os/core/core.js', 'global'), 'adapter unique global edge');
  ok(hasEdge(fxAll, 'f:ui/os/app/main.js', 's:ui/os/core/core.js#core.ping', 'command'), 'adapter exact command symbol edge');
  ok(!hasEdge(fxAll, 'f:ui/os/app/main.js', 'f:ui/os/app/dup1.js', 'global') &&
     !hasEdge(fxAll, 'f:ui/os/app/main.js', 'f:ui/os/app/dup2.js', 'global'), 'ambiguous multi-definer S88Ambig dropped');
  ok(fxLinks.stats().dropped >= 2, `low-certainty guesses dropped (dropped=${fxLinks.stats().dropped}, threshold=${MIN_CERTAINTY}, guess=${CERTAINTY.guess})`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`atlas-on-stellate-links: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`} (${repoStats.edges} edges, yardstick ${ys.scale.toFixed(2)}x)`);
process.exit(failed ? 1 : 0);
