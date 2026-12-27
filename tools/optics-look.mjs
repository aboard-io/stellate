// GLASS AND CAMERAS, DRAWN ALONE: a picture of a table with them on it, or the film of a camera, or how long either takes, with no song and
// no engine. For who makes a look of glass, and to say what it costs. As tools/table-look.mjs, for a whole table.
//
//   node tools/optics-look.mjs FILE.json ...       the table in it: { things, light?, pos?, near?: [[x, y, high], ...], yaw?, down?, film?: slot, secs? }
//   OUT=folder  SIZE=desk|phone|film  FINE=1       pictures at a real screen's points (QUICK=1: at half a desk's)
//   node tools/optics-look.mjs --cost FILE.json    the middle of 5 pictures, at 390 and 1440
//   UI=../other/ui                                 the same of another copy of the page
// Here no graphics card draws it, so what --cost says is worth something only beside another table or another build.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { chromium, root, serve } from '../tests/browser/site.mjs';

const args = process.argv.slice(2), cost = args.includes('--cost'), files = args.filter(a => a[0] !== '-'), ui = resolve(process.env.UI || join(root, 'ui')), out = resolve(process.env.OUT || join(root, 'build/look'));
const SIZES = { desk: process.env.QUICK ? [720, 450] : [1440, 900], phone: [390, 844], film: process.env.QUICK ? [640, 360] : [1280, 720] }, dpr = process.env.FINE ? 2 : 1;
export const SCRIPTS = ['lib/l10n/index.js', 'os/core/tape-path.js', 'os/core/tape-heads.js', 'tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js', 'table/things.js', 'table/solid.js', 'table/throw.js', 'os/core/tabletop.js', 'table/stand.js', 'table/works.js', 'table/piano-life.js', 'table/throw-hand.js'];
await mkdir(out, { recursive: true });
const site = await serve(ui), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function one(file, size) {
  const table = JSON.parse(await readFile(file, 'utf8')), [w, h] = SIZES[size], page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (/WebGL|GL_|error/i.test(m.text()) && !/Performance/.test(m.text())) errors.push(m.text().slice(0, 900)); });
  await page.route('**/blank', r => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#000"><canvas style="width:100vw;height:100vh;display:block"></canvas>' }));
  await page.goto(site + 'blank'); await page.evaluate(() => { window.requestIdleCallback ||= f => setTimeout(f, 1); });
  const glass = await readFile(join(ui, 'room/optics.js')).catch(() => null); for (const f of [...SCRIPTS, ...(glass ? ['room/optics.js', 'room/optics-gl.js'] : []), ...new Set(table.things.map(t => `table/things/${t.kind}/look.js`))]) await page.addScriptTag({ url: site + f }).catch(() => { if (f !== 'tape-stuffs.js') throw new Error('no ' + f); });
  const says = await page.evaluate(async ([table, cost, size]) => {
    const T = S88Tabletop, O = window.S88RoomOptics, canvas = document.querySelector('canvas'), room = S88TapeRoom.make(canvas), stand = S88TableStand.make(room, T); room.pads(14, 14, 14, 14); room.still(true);
    const state = T.state({ things: table.things.map((t, slot) => ({ slot, turn: 0, set: {}, ...t })), strings: table.strings || [], mics: [], light: table.light ?? 80 }), on = O?.from(state, { bpm: 120 }); let pos = table.pos ?? null, t = 0;
    room.table({ things: [], heads: [], way: [], light: table.light ?? 80 }); stand.table(state); const gl = canvas.getContext('webgl2'), px = new Uint8Array(4);
    const set = () => { if (O) O.scene = { on, pos }; stand.now(on ? on.told(pos) : null, t, 0.1, true); }, draw = () => { t += 0.2; set(); room.draw(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    draw(); for (let i = 0; i < 100 && stand.waits; ++i) { await new Promise(ok => setTimeout(ok, 50)); draw(); }
    room.all(true); draw(); const phone = size === 'phone' && table.phone; if (table.near) room.near((phone?.near || table.near), (phone?.yaw ?? table.yaw ?? 0) * Math.PI / 180, (phone?.down ?? table.down ?? 25) * Math.PI / 180); for (let i = 0; i < 2 || room.state.goal && i < 12; ++i) draw();
    { const e = gl.getError(); if (e) console.log('GL_ error ' + e); }
    if (cost) { const l = [], N = 5; draw(); for (let i = 0; i < N; ++i) { if (pos != null) pos += 0.25; const a = performance.now(); draw(); l.push(performance.now() - a); } return { ms: l.sort((a, b) => a - b)[N >> 1], counts: room.glass?.()?.counts() }; }
    if (table.film != null) { const g = room.glass(true); g.shoot(table.film, on, pos, [canvas.width, canvas.height]); }
    return { url: canvas.toDataURL('image/jpeg', 0.95) };
  }, [table, cost, size]);
  const name = basename(file, '.json'); if (says.url) await writeFile(join(out, `${name}-${size}.jpg`), Buffer.from(says.url.split(',')[1], 'base64'));
  await page.close(); if (errors.length) throw new Error(name + ': ' + [...new Set(errors)].slice(0, 4).join('\n')); console.log(`${name} ${size}: ${says.ms ? says.ms.toFixed(1) + ' ms ' + JSON.stringify(says.counts || {}) : says.why || 'drawn'}`);
}
try {
  const jobs = []; for (const f of files) { const t = JSON.parse(await readFile(f, 'utf8')); for (const s of process.env.SIZE ? process.env.SIZE.split(',') : t.film != null && !cost ? ['film'] : ['desk', 'phone']) jobs.push([f, s]); }
  const next = async () => { for (let j; (j = jobs.shift());) await one(...j).catch(e => { console.log(String(e.message)); process.exitCode = 1; }); }; await Promise.all(Array.from({ length: cost ? 1 : 3 }, next));
} finally { await browser.close(); }
process.exit();
