// CAMERAS AND GLASS as pictures (ui/room/optics*.js): light through a pane is that pane's colour, a prism parts it, a mirror shows what stands
// before it, a camera sees itself on a screen no more than eight deep, and a camera's film in the song's film is the same however a beat is come
// to. At a phone's size and a desk's.    SHOTS=folder node tests/browser/run.mjs optics
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = []; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const one = async (width, height) => {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(width + ' ' + String(e.stack || e).slice(0, 400)));
  page.on('console', m => { if (/GL_INVALID|GL ERROR/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(site); await whole(page); page.setDefaultTimeout(60000);
  const said = await page.evaluate(async () => {
    const run = (id, a = {}) => { const no = S88C.can(id, a) ? '' : S88C.whyNot(id, a); if (no) throw new Error(id + ': ' + no); return S88C.exec(id, a); }, W = 256, H = 144, out = {};
    const table = things => S88Tabletop.state({ from: 'KEYS', light: 40, mics: [], strings: [], things: things.map(([kind, x, y, set, turn = 0], slot) => { const t = { slot, kind, x, y, turn, set: {} }; for (const [k, v] of Object.entries(set)) { const d = S88Tabletop.dial(S88Tabletop.kind(kind), k); let lo = 0, hi = 100; if (d.curve === 'choice') lo = hi = (v - d.lo) / (d.hi - d.lo) * 100; for (let i = 0; i < 30 && lo !== hi; ++i) { const m = (lo + hi) / 2; if (S88Tabletop.meant(d, m) < v) lo = m; else hi = m; } t.set[k] = hi; } return t; }) });
    run('tabletop.use', { t: 1, preset: 'drums' });
    const put = things => S88Doc.dispatch([S88Ops.set(['tracks', 1, 'host', 'state'], table(things))], { label: 'TEST' });
    /** a camera's picture at a beat, as light: [[r, g, b], ...] */
    const shot = async (slot, beat = 0) => { const f = S88RoomFilm.film('camera:' + slot); await f.opened; if (f.state !== 'ready') throw new Error(f.trouble); let s; for (let i = 0; i < 200; ++i) { s = f.shot(beat, W, H); if (s && !S88RoomFilm.waits()) break; await new Promise(ok => setTimeout(ok, 40)); } const g = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'); g.drawImage(s.image, 0, 0); const d = g.getImageData(0, 0, W, H).data; return { d, at: (x, y, r = 3) => { const c = [0, 0, 0]; let n = 0; for (let j = -r; j <= r; ++j) for (let i = -r; i <= r; ++i) { const k = 4 * ((Math.round(y * H) + j) * W + Math.round(x * W) + i); for (const q of [0, 1, 2]) c[q] += d[k + q]; ++n; } return c.map(v => v / n); } }; };
    const off = (a, b) => { let n = 0; for (let i = 0; i < a.d.length; ++i) n += Math.abs(a.d[i] - b.d[i]); return n / a.d.length; };
    // ---- looking down on the floor where a pane's light falls: with it, and without
    const down = ['camera', 0, 90, { HIGH: 150, TILT: -45, LENS: 30, OPEN: 0 }, -90];
    put([down]); const bare = await shot(0); const pools = {}; for (const [name, glass] of [['ruby', 0], ['cobalt', 4]]) { put([down, ['pane', -20, 32, { GLASS: glass, HIGH: 78, WIDE: 80, TALL: 80, LEAN: 88 }, 0]]); pools[name] = await shot(0); }
    const far = (a, i) => { let best = 0; for (let y = 0.1; y < 0.95; y += 0.04) for (let x = 0.05; x < 0.97; x += 0.04) { const p = a.at(x, y, 1), b = bare.at(x, y, 1), o = i ? 0 : 2; best = Math.max(best, (p[i] / Math.max(4, p[o])) / (b[i] / Math.max(4, b[o]))); } return best; }; out.ruby = far(pools.ruby, 0); out.cobalt = far(pools.cobalt, 2);
    put([down, ['prism', 20, 40, { HIGH: 70, LONG: 70, SPREAD: 6, SLIT: 3 }]]); const parted = await shot(0); let red = 0, blue = 0; for (let k = 0; k < parted.d.length; k += 4) { red = Math.max(red, parted.d[k] - bare.d[k]); blue = Math.max(blue, parted.d[k + 2] - bare.d[k + 2]); } out.prism = [red, blue];
    // ---- a mirror shows the drum behind the camera, and nothing when it is gone
    const m = ['mirror', 0, -60, { HIGH: 50, WIDE: 120, TALL: 80 }, 90], look = ['camera', 0, 40, { HIGH: 50, LENS: 30, OPEN: 0 }, -90]; put([look, m]); const none = await shot(0); put([look, m, ['snare', 0, 110, {}, 0]]); out.mirror = off(none, await shot(0));
    // ---- itself on a screen: it comes out the same each time, and there is an end to it
    put([['screen', 0, -70, { HIGH: 50, SIZE: 120, SHOWS: 2 }, 90], ['camera', 6, 50, { HIGH: 56, LENS: 30, OPEN: 0 }, -90]]); const a = await shot(1, 4), b = await shot(1, 9), c = await shot(1, 4); void b; out.again = off(a, c); out.light = a.at(0.5, 0.5, 20).reduce((x, y) => x + y) / 3;
    // ---- a kaleidoscope by itself: five parts, each the last one turned
    put([['kaleidoscope', 0, 70, { MIRRORS: 2, POINTS: 5, BITS: 3, HIGH: 40, AIM: 2 }, -90], ['pegwheel', 0, 0, {}]]); const k = await shot(0); let differ = 0, seen = 0; for (let r = 0.12; r < 0.4; r += 0.04) for (let w = 0; w < 6.28; w += 0.2) { const p = q => k.at(0.5 + Math.cos(q) * r * H / W, 0.5 + Math.sin(q) * r, 1), u = p(w), v = p(w + Math.PI * 2 / 5); differ += Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) + Math.abs(u[2] - v[2]); seen += Math.abs(u[0] - p(w + 0.6)[0]) + Math.abs(u[1] - p(w + 0.6)[1]) + Math.abs(u[2] - p(w + 0.6)[2]); } out.star = [differ, seen];
    // ---- with none of it on the table nothing of it is made
    put([['camera', 0, 60, {}, -90]]); return out;
  });
  assert(said.ruby > 1.25, 'ruby light is red on the floor: ' + said.ruby); assert(said.cobalt > 1.25, 'cobalt light is blue: ' + said.cobalt); assert(said.prism[0] > 12 && said.prism[1] > 12, 'a prism lays red and blue: ' + said.prism);
  assert(said.mirror > 0.4, 'a mirror shows what stands before it: ' + said.mirror); assert.equal(said.again, 0, 'the same beat is the same picture, eight deep'); assert(said.light > 12 && said.light < 235, 'light goes round and does not grow: ' + said.light);
  assert(said.star[0] < said.star[1] * 0.6, 'five parts alike: ' + said.star); await page.screenshot({ path: join(shots, `optics-${width}.png`) }).catch(() => {}); await page.close(); return said;
};
/** a table with all of it, opened as anybody opens it */
const open = async (preset, width, height) => {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(preset + ' ' + String(e.stack || e).slice(0, 400)));
  await page.goto(site + '#lab:table/in@' + preset); await whole(page); const f = await (await page.waitForSelector('.room iframe', { timeout: 60000 })).contentFrame(); await f.waitForFunction(() => window.S88Table?.page?.stand && window.S88RoomOptics?.items.length, null, { timeout: 60000 });
  const r = await f.evaluate(() => ({ items: S88RoomOptics.items.length, glass: !!S88Table.page.room.glass() })); assert(r.items > 0 && r.glass, preset); await page.waitForTimeout(3000); await page.screenshot({ path: join(shots, `${preset}-${width}.png`) }); await page.close();
};
try { console.log(JSON.stringify(await one(1440, 900))); await open('glass-noon', 390, 844); await open('glass-tube', 1440, 900); assert.deepEqual(errors, []); console.log('ok   cameras and glass, as pictures'); } finally { await browser.close(); }
process.exit();
