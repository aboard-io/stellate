// The packed panels (ui/kit/rack-panel.js): every module there is, of any cabinet, finds a place in the Matrix Cabinet, with
// each control inside its panel, over no other, and its name no wider than its place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { R, lib, root } from './hosts-kit.mjs';
const need = createRequire(import.meta.url), at = (/** @type {string} */ p) => need(fileURLToPath(new URL(p, root)));
at('ui/hw-controls.js'); at('ui/kit/lettering.js'); at('ui/kit/parts.js'); at('ui/kit/rack-faces.js'); at('ui/kit/rack-panel.js');
const S = /** @type {any} */ (globalThis).S88RackPanel ? globalThis : window, P = S.S88RackPanel, F = S.S88RackFaces, T = S.S88Type;
const data = JSON.parse(readFileSync(new URL('ui/spl/racks.json', root), 'utf8'));
/** module I in a matrix rack, as the page asks for it */
async function one(i, corded) {
  const g = R.blank(); g.matrix = { set: {}, sides: {}, links: [] }; const r = await R.addModule(g, data.modules[i], 0, lib); if (!r.ok) return null; // (what cannot be added at all is not this test's)
  const types = new Map(r.graph.nodes.map(n => [n.id, n.type])), m = R.rackOf(r.graph).modules.find(q => q.name === r.name);
  return P.spec(m, { g: r.graph, types, corded: new Set(corded ? m.jacks.slice(0, corded) : []), dial: (m, k) => F.dial(m, k, R.dial(k, types.get(k.node) || '', m.name)) });
}
function check(s) {
  const q = P.pack(s), name = s.name; assert.equal(q.items.filter(p => p.c.kind !== 'keys').length, s.c.length, name + ' has all its controls'); assert.equal(q.W % P.GRID, 0);
  for (const p of q.items) {
    assert.ok(p.x >= 0 && p.x + p.w <= q.W + 0.01 && p.y >= P.HEAD && p.y + p.h <= P.HEAD + P.BODY + 0.01, `${name}: ${p.name} is inside`);
    if (p.r) assert.ok(p.r >= 15 && 2 * p.r + 12 <= p.w + 0.01, `${name}: ${p.name} is large enough and clear of the next`);
    if (p.set && !p.bare) assert.ok(T.draw(p.name, { size: p.set[0], track: p.set[1], wide: p.set[2] }).w <= p.w, `${name}: ${p.name} fits its place`);
    for (const o of q.items) if (o !== p) assert.ok(o.x >= p.x + p.w - 0.01 || p.x >= o.x + o.w - 0.01 || o.y >= p.y + p.h - 0.01 || p.y >= o.y + o.h - 0.01, `${name}: ${p.name} over ${o.name}`);
  }
  for (const x of q.slots) assert.ok(x.w >= 14 - 0.01, name + ': a slot is wide enough to take hold of');
  return q;
}
test('every module packs, and with cords in it', async () => {
  const wide = []; for (let i = 0; i < data.modules.length; ++i) { const s = await one(i, 0); if (!s) continue; const q = check(s); wide.push([data.modules[i].title, q.W, q.items.length]); check(await one(i, 3)); }
  if (process.env.WIDTHS) for (const w of wide.sort((a, b) => b[1] - a[1])) console.log(...w);
  assert.ok(wide.length > 180); assert.ok(Math.max(...wide.map(w => w[1])) < 1000, 'none is absurdly wide');
});
test('its envelopes are named in full, in the letters of everything else', async () => {
  for (const [i, m] of data.modules.entries()) if (/^MATRIX (1003|1033|1045|1046)/.test(m.title)) { const q = P.pack(await one(i, 0)), env = q.items.filter(p => /^(ATTACK|DECAY|SUSTAIN|RELEASE)$/.test(p.name)); assert.ok(env.length >= 8, m.title); for (const p of env) assert.equal(p.set[2], 1); }
});
