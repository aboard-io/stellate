// CAMERAS IN THE ROOM as pictures (ui/room/camera*.js): a film is the same however a picture of it is come to, a mirror and glass are in it as they
// are in the room, a camera that sees itself on a monitor goes eight deep and no deeper, and a table of them opens at a phone's size and a desk's.
//    SHOTS=folder node tests/browser/run.mjs camera
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = []; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const paged = async (width, height, who) => {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone }); page.setDefaultTimeout(60000); page.on('pageerror', e => errors.push(who + ' ' + String(e.stack || e).slice(0, 400)));
  page.on('console', m => { if (/GL_INVALID|GL ERROR|INVALID_/.test(m.text())) errors.push(who + ' ' + m.text().slice(0, 300)); }); return page;
};
const films = async () => {
  const page = await paged(1280, 800, 'films'); await page.goto(site); await whole(page);
  const said = await page.evaluate(async () => {
    const run = (id, a = {}) => { const no = S88C.can(id, a) ? '' : S88C.whyNot(id, a); if (no) throw new Error(id + ': ' + no); return S88C.exec(id, a); }, W = 256, H = 144, out = {}, T = S88Tabletop;
    const inv = (kind, k, v) => { const d = T.dial(T.kind(kind), k); if (d.curve === 'choice') return (v - d.lo) / (d.hi - d.lo) * 100; let lo = 0, hi = 100; for (let i = 0; i < 30; ++i) { const m = (lo + hi) / 2; if (T.meant(d, m) < v) lo = m; else hi = m; } return hi; };
    run('tabletop.use', { t: 1, preset: 'drums' });
    const put = (things, more = {}) => S88Doc.dispatch([S88Ops.set(['tracks', 1, 'host', 'state'], T.state({ from: 'KEYS', light: 50, mics: [[200, 200, 40], [220, 200, 40]], strings: [], things: things.map(([kind, x, y, set, turn = 0], slot) => ({ slot, kind, x, y, turn, set: Object.fromEntries(Object.entries(set).map(([k, v]) => [k, inv(kind, k, v)])) })), ...more }))], { label: 'TEST' });
    const shot = async (slot, frame = 0, playing = false) => { const f = S88Footage.film('camera:' + slot); await f.opened; if (f.state !== 'ready') throw new Error(f.trouble); const beat = S88RoomCamera.beatOf(frame, S88.song.bpm); let s; for (let i = 0; i < 200; ++i) { s = f.shot(beat, W, H, playing); if (s && !S88RoomFilm.waits()) break; await new Promise(ok => setTimeout(ok, 40)); } const g = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'); g.drawImage(s.image, 0, 0); return g.getImageData(0, 0, W, H).data; };
    const off = (a, b) => { let n = 0; for (let i = 0; i < a.length; ++i) n += Math.abs(a[i] - b[i]); return n / a.length; };
    // ---- a pane and a mirror are in the film: the pane's colour, and what stands behind the camera
    const down = ['camera', 0, 80, { HIGH: 30, LENS: 30, OPEN: 0, AIM: 2 }, -90], block = ['pegwheel', 0, 0, {}]; put([down, block]); const bare = await shot(0);
    const cast = d => { const c = [0, 0, 0]; for (let y = 50; y < 94; ++y) for (let x = 100; x < 156; ++x) for (const q of [0, 1, 2]) c[q] += d[4 * (y * W + x) + q]; return c; };
    put([down, block, ['pane', 0, 40, { COLOUR: 0, THICK: 2 }]]); const red = cast(await shot(0)); put([down, block, ['pane', 0, 40, { COLOUR: 240, THICK: 2 }]]); const blue = cast(await shot(0)), b = cast(bare); out.red = red[0] / red[2] / (b[0] / b[2]); out.blue = blue[2] / blue[0] / (b[2] / b[0]);
    const look = ['camera', 0, 30, { HIGH: 24, LENS: 30, OPEN: 0, AIM: 2 }, -90], glass = ['mirror', 0, -40, { TILT: 0 }]; put([look, glass]); const none = await shot(0); put([look, glass, ['snare', 0, 90, {}]]); out.mirror = off(none, await shot(0));
    // ---- moved by a wheel and a lane: played, jumped to, gone back to
    put([['camera', 0, 60, { HIGH: 40, BOOM: 40, GEARED: 4, AIM: 2, LAZY: 0.5 }, -90], ['mainspring', 0, 0, {}], ['pane', 30, 10, { COLOUR: 100 }]], { strings: [[1, 0, 0, 0, 0, 1]], gestures: [[2, 'COLOUR', [0, 0, 8, 100]]] });
    const played = []; for (let f = 10; f < 16; ++f) played.push(await shot(0, f, true)); await shot(0, 90); out.jumped = off(played[3], await shot(0, 13)); out.moves = off(played[0], played[5]);
    // ---- itself on a monitor. (There is none here yet: the pane is made to be one, and wears the colour of the picture it is given)
    put([['camera', 0, 60, { HIGH: 26, OPEN: 0, AIM: 2, LENS: 40 }, -90], ['pane', 0, 0, {}]]); await shot(0); const L = S88TableStand.LOOKS.pane, was = L.draw; let asked = 0, deep = [], now = 0; const depth = new WeakMap(), one = document.createElement('canvas').getContext('2d'); one.canvas.width = one.canvas.height = 1;
    L.draw = (P, t) => { ++asked; const s = S88Footage.film('camera:0').shot(now), n = s ? (depth.get(s.image) || 0) : 0; let c = [0.9, 0.9, 0.9]; if (s) { one.drawImage(s.image, 0, 0, 1, 1); c = [...one.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255); } deep.push(!!s); void n; P.part('base', 'enamel', c, { size: [1, 12, 1] }); };
    try { S88Doc.dispatch([S88Ops.set(['tracks', 1, 'name'], 'T2')], { label: 'TEST' }); const a = await shot(0, 40); out.asked = asked; out.given = deep.filter(Boolean).length; await shot(0, 77); out.again = off(a, await shot(0, 40)); for (let f = 30; f <= 40; ++f) var last = await shot(0, f, true); out.onward = off(a, last); out.light = a.reduce((x, y) => x + y) / a.length; } finally { L.draw = was; }
    // ---- in the song's film, and what the video hands it out as
    out.list = S88RoomFilm.list().map(q => q.ref); run('optics.film', { slot: 0, i: 0 }); out.clip = S88App.film.shotAt(S88.song, 0).objects.some(o => o.clip === 'camera:0'); return out;
  });
  console.log(JSON.stringify(said));
  assert(said.red > 1.3 && said.blue > 1.3, 'glass is in the film, in its colour'); assert(said.mirror > 0.3, 'a mirror shows what is behind the camera: ' + said.mirror);
  assert.equal(said.jumped, 0, 'jumped to is as played'); assert(said.moves > 0.5, 'the wheel and the lane move it: ' + said.moves);
  assert.equal(said.again, 0, 'on a monitor too, asked twice is the same'); assert(said.asked >= 9 && said.given >= 8 && said.given <= 9, `eight deep: asked ${said.asked}, given ${said.given}`); assert(said.onward < 1.5, 'played on, it is as when jumped to: ' + said.onward); assert(said.light > 12 && said.light < 245, 'light goes round and does not grow');
  assert.deepEqual(said.list, ['camera:0']); assert(said.clip); await page.close();
};
/** a table with a camera on it, opened as anybody opens it */
const open = async (preset, width, height) => {
  const page = await paged(width, height, preset); await page.goto(site + '#lab:table/in@' + preset); await whole(page); const f = await (await page.waitForSelector('.room iframe')).contentFrame(); await f.waitForFunction(() => window.S88Table?.page?.stand && window.S88RoomCamera?.live()?.on.cameras().length);
  await page.waitForTimeout(3000); await page.screenshot({ path: join(shots, `${preset}-${width}.png`) }); await page.close();
};
try { await films(); await open('glass-wheel', 390, 844); await open('glass-tube', 1440, 900); assert.deepEqual(errors, []); console.log('ok   cameras, as pictures'); } finally { await browser.close(); }
process.exit();
