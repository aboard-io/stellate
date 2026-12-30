// ONE THING OF THE TABLE, DRAWN ALONE: a picture of it, or how long a frame of it takes, with no song and no engine. For who makes
// a look or a material (ui/table/materials.json, ui/tape-materials.js), and to hold two builds of the drawing against each other.
//
//   node tools/table-look.mjs piano snare             pictures of those, near, at a desk and on a phone, in build/look
//   node tools/table-look.mjs --all                   of all the instruments
//   UI=../other/ui OUT=build/was node tools/table-look.mjs piano      the same of another copy of the page
//   MADE='{"BELL":"spruce"}' node tools/table-look.mjs trombone       with a part of another material
//   VIEW='[x, high, y, how many cm across, from which side, from how high]' SET='{"LID":100}'     another place, other dials
//   node tools/table-look.mjs --cost piano            how long a frame takes, at 390 and 1440, near and all of it: the middle of 9
//   FINE=1                                            as many points to a picture as a real screen gets (four times as slow)
// Here no graphics card draws it, so what --cost says is worth something only beside the same of another build.
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, root, serve } from '../tests/browser/site.mjs';

const INSTRUMENTS = ['piano', 'trombone', 'clarinet', 'cello', 'guitar', 'snare', 'marimba', 'clavkeys'];
const args = process.argv.slice(2), cost = args.includes('--cost'), json = k => (process.env[k] ? JSON.parse(process.env[k]) : null);
const kinds = args.filter(a => a[0] !== '-'), list = kinds.length ? kinds : args.includes('--all') || cost ? INSTRUMENTS : [], ui = resolve(process.env.UI || join(root, 'ui')), out = resolve(process.env.OUT || join(root, 'build/look'));
const SIZES = [['desk', 1440, 900, 1], ['phone', 390, 844, 2]].filter(q => !process.env.SIZE || process.env.SIZE === q[0]), WHERE = (process.env.WHERE || 'near,all').split(',');
if (!list.length) { console.log('which? ' + INSTRUMENTS.join(' ')); process.exit(1); }
await mkdir(out, { recursive: true });
const site = await serve(ui), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SCRIPTS = ['lib/l10n/index.js', 'os/core/tape-path.js', 'os/core/tape-heads.js', 'tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js', 'table/things.js', 'table/solid.js', 'table/throw.js', 'os/core/tabletop.js', 'table/play-map.js', 'table/robot-kit.js', 'table/stand.js', 'room/optics-kit.js', 'room/optics.js', 'table/works.js', 'table/figures.js', 'table/piano-life.js', 'table/throw-hand.js'];

async function one(kind, [size, w, h, dpr]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/blank', r => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#000"><canvas style="width:100vw;height:100vh;display:block"></canvas>' }));
  await page.goto(site + 'blank'); await page.evaluate(q => { if (q) Object.defineProperty(window, 'devicePixelRatio', { value: q }); window.requestIdleCallback ||= f => setTimeout(f, 1); }, cost || process.env.FINE ? 0 : size === 'desk' ? 0.75 : 1);
  for (const f of [...SCRIPTS, `table/things/${kind}/look.js`]) await page.addScriptTag({ url: site + f }).catch(() => { if (f !== 'tape-stuffs.js') throw new Error('no ' + f); });
  const says = await page.evaluate(async ([kind, set, made, view, where, cost]) => {
    const T = S88Tabletop, room = S88TapeRoom.make(document.querySelector('canvas')), stand = S88TableStand.make(room, T); room.pads(14, 14, 14, 14); room.still(true);
    let start = T.START.find(p => p.things.length === 2 && p.things.some(t => t.kind === kind)); void start;
    const state = T.state({ things: [{ slot: 0, kind, x: 0, y: 0, turn: T.kind(kind).faces || 0, set: set || {}, ...(made ? { made } : {}) }], strings: [], mics: [[-400, 300, 100], [400, 300, 100]], light: 80 });
    room.table({ things: [], heads: [], way: [], light: 80 }); stand.table(state); let t = 0; const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
    // (drawn, and really drawn: a pixel is asked for)
    const draw = () => { t += 0.2; stand.now(null, t, 0.1, true); room.draw(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    draw(); for (let i = 0; i < 100 && stand.waits; ++i) { await new Promise(ok => setTimeout(ok, 50)); draw(); }
    const pics = {}, ms = {};
    for (const at of where) {
      room.all(true); draw(); if (view) { const [x, h, y, wide, side = 0, down = 30] = view, turn = (T.kind(kind).faces || 0) * Math.PI / 180, yaw = side * Math.PI / 180 - turn, c = Math.cos(turn), z = Math.sin(turn), w = [x * c - y * z, x * z + y * c]; room.near([-1, 1].map(i => [w[0] + i * wide / 2 * Math.cos(yaw), w[1] - i * wide / 2 * Math.sin(yaw), h]), yaw, down * Math.PI / 180); } else if (at === 'near') stand.goNear(0);
      for (let i = 0; i < 2 || room.state.goal && i < 12; ++i) draw();
      if (!cost) { draw(); pics[at] = document.querySelector('canvas').toDataURL('image/jpeg', 0.95); } else { const l = []; for (let i = 0; i < 9; ++i) { const a = performance.now(); draw(); l.push(performance.now() - a); } ms[at] = l.sort((a, b) => a - b)[4]; }
    }
    return { pics, ms, calls: gl.calls };
  }, [kind, json('SET'), json('MADE'), json('VIEW'), WHERE, cost]);
  for (const [at, url] of Object.entries(says.pics)) { const f = join(out, `${kind}-${size}${at === 'near' ? '-near' : ''}`); await page.setContent(`<body style="margin:0"><img style="width:100vw;height:100vh;display:block" src="${url}">`); await page.screenshot({ path: f + '.jpg', type: 'jpeg', quality: 88 }); }
  await page.close(); if (errors.length) throw new Error(kind + ': ' + errors.join(' | ')); return says.ms;
}
try {
  const all = {}, jobs = list.flatMap(k => SIZES.map(s => [k, s]));
  const next = async () => { for (let j; (j = jobs.shift());) { const ms = await one(...j); if (cost) for (const [at, v] of Object.entries(ms)) { all[`${j[0]} ${j[1][0]} ${at}`] = Math.round(v * 10) / 10; console.log(`${j[0]} ${j[1][0]} ${at}: ${v.toFixed(1)} ms`); } else console.log(`${j[0]} ${j[1][0]}`); } };
  await Promise.all(Array.from({ length: cost ? 1 : 3 }, next)); // (what is timed is timed alone)
  if (cost) await writeFile(join(out, 'cost.json'), JSON.stringify(all, null, 1) + '\n');
} finally { await browser.close(); }
