// The Tape Table's studio (ui/tape-studio.js) on its own page (tape-studio.html): it draws without an error at every distance,
// is as bright as it says it is, never moves its ceiling or its bays when it grows, and says where a ray meets it.
// node tests/browser/tape-studio.mjs [folder]: with a folder, the pictures are kept there.
import assert from 'node:assert/strict';
import { chromium, serve, root } from './site.mjs';
const out = process.argv[2], site = await serve(root), b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }), errors = [];
const VIEWS = { rest: { d: 150, pitch: 0.27, yaw: 0 }, room: { d: 420, pitch: 0.2, yaw: 0.35 }, up: { d: 200, pitch: -0.5, yaw: 0.35 }, model: { d: 900, pitch: 0.62, yaw: 0.5 }, above: { d: 900, pitch: 1.45, yaw: 0 }, hall: { size: 3000, d: 700, pitch: 0.1, yaw: 0.6 }, far: { size: 9000, d: 30000, pitch: 0.62, yaw: 0.3 } };
try {
  for (const [name, w, h] of [['desktop', 1440, 900], ['phone', 390, 780]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 500))); p.on('console', m => { if (/WebGL|GL_/.test(m.text())) errors.push(m.text()); }); await p.goto(site + 'tests/browser/tape-studio.html'); await p.waitForFunction(() => window.page);
    for (const [k, v] of Object.entries(VIEWS)) {
      const m = await p.evaluate(v => { const P = window.page, g = P.studio, c = document.querySelector('canvas').getContext('webgl2'); P.held = true; g.still = true; P.size = v.size || 40; Object.assign(P.view, { x: 0, y: 0, d: v.d, pitch: v.pitch, yaw: v.yaw }); P.draw(); P.draw(); const W = c.drawingBufferWidth, H = c.drawingBufferHeight, u = new Uint8Array(W * H * 4); c.readPixels(0, 0, W, H, c.RGBA, c.UNSIGNED_BYTE, u); const L = []; for (let i = 0; i < u.length; i += 28) L.push(0.2126 * u[i] + 0.7152 * u[i + 1] + 0.0722 * u[i + 2]); L.sort((a, z) => a - z); return { err: c.getError(), mean: L.reduce((a, z) => a + z) / L.length, dark: L.filter(x => x < 20).length / L.length }; }, v);
      if (out) await p.screenshot({ path: `${out}/${name}-${k}.png` }); assert.equal(m.err, 0, k); assert(m.mean > 70 && m.mean < 150, `${name}, ${k}: mean brightness ${m.mean}`); assert(m.dark < 0.01, `${name}, ${k}: too dark in ${m.dark} of it`);
    }
    if (name === 'desktop') {
      const q = await p.evaluate(() => { const P = window.page, g = P.studio, hit = (px, py, what) => g.under(...P.ray(px, py), what), B = n => { g.bounds([-n, -n, n, n]); return g.room(); }; const small = B(40), large = B(500); B(40); Object.assign(P.view, { x: 0, y: 0, d: 200, yaw: 0, pitch: -1 }); const up = hit(720, 450); Object.assign(P.view, { d: 420, pitch: 0.2 }); const wall = hit(720, 60), floor = hit(720, 450); Object.assign(P.view, { d: 900, pitch: 1 }); return { small, large, up, wall, floor, over: hit(720, 450, 'ceiling'), in: g.height(0, 0), out: g.height(900, 0) }; });
      assert.deepEqual(q.small, [-180, -180, 180, 180]); assert(q.large.every(x => Math.abs(x) >= 585 && (Math.abs(x) - 60) % 120 === 0), 'a longer loop, whole bays: ' + q.large); assert.equal(q.in, 240); assert.equal(q.out, 0);
      assert.equal(q.up.on, 'ceiling'); assert.equal(q.up.z, 240); assert.equal((q.up.rail.y - 30) % 60 + 0, 0, 'on a rail'); assert.equal(q.wall.on, 'wall'); assert(Math.abs(q.wall.y + 180) < 1e-6 && q.wall.ny === 1); assert.equal(q.floor.on, 'floor'); assert.equal(q.over.on, 'ceiling', 'from above, through the drawn-up ceiling');
    }
    await p.close();
  }
  assert.deepEqual(errors, []); console.log('the studio: every check passed');
} finally { await b.close(); }
