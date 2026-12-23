// The EQ curve the Studio draws (M.eqCurve, ui/model.js) is the engine's own response. The points are measured from the
// engine by tools/eq_points.cpp, which says how to make them again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.window = globalThis;
await import('../ui/model.js');
const M = globalThis.S88, KEYS = ['cut', 'low', 'lowF', 'mid', 'midF', 'midQ', 'high', 'highF'];
const {rows} = JSON.parse(readFileSync(new URL('./fixtures/eq-response.json', import.meta.url), 'utf8'));
const cases = rows.map(r => ({ sr: r[0], eq: Object.fromEntries(KEYS.map((k, i) => [k, r[i + 1]])), db: r.slice(9).map(x => x / 1000) }));
const worst = f => { let w = {by: 0}; for (const c of cases) { const g = f(c); c.db.forEach((d, i) => { const by = Math.abs(g(i / (c.db.length - 1), i) - d); if (!(by <= w.by)) w = {by, hz: 20 * 1000 ** (i / 40), sr: c.sr, eq: c.eq}; }); } return w; };

test('the curve is the engine\'s response, within 0.01 dB', () => {
  assert(cases.length > 250);
  const w = worst(c => { const f = M.eqCurve(c.eq, c.sr); return x => f(20 * 1000 ** x); });
  assert(w.by < 0.01, JSON.stringify(w));
});

test('the line drawn through its points is within 0.1 dB, a narrow bell at its full height', () => {
  const w = worst(c => { const p = M.eqPoints(c.eq, c.sr); return x => { const i = Math.max(1, p.findIndex(q => q[0] >= x - 1e-12)), [a, u] = p[i - 1], [b, v] = p[i]; return u + (v - u) * (x - a) / (b - a); }; });
  assert(w.by < 0.1, JSON.stringify(w));
  let gap = 0; // (between the points measured too: against the curve itself, at eighths of each line)
  for (const c of cases) { const p = M.eqPoints(c.eq, c.sr), f = M.eqCurve(c.eq, c.sr);
    for (let i = 1; i < p.length; ++i) for (let k = 1; k < 8; ++k) gap = Math.max(gap, Math.abs(p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 8 - f(20 * 1000 ** (p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 8)))); }
  assert(gap < 0.1, 'between two points: ' + gap);
  const peak = Math.max(...M.eqPoints({mid: 127, midF: 71, midQ: 127}).map(q => q[1]));
  assert(Math.abs(peak - 15) < 0.01, 'peak ' + peak);
});

test('off, flat or missing is 0 dB', () => {
  for (const eq of [null, {}, {on: 0, low: 127}, {on: false, cut: 90}]) assert.equal(M.eqCurve(eq)(1000), 0);
});
