// The film exported is the film seen: a frame of every glitch and wipe is the same when it is asked for again after others have
// been, and no two glitches make the same one. MS=1 prints how long a frame takes while it plays.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [],
});
const errors = [];
try {
  const p = await room(browser, 'room:video', { errors, viewport: { width: 1200, height: 800 } });
  const r = await p.evaluate(async () => {
    const VE = window.S88VideoEngine,
      film = window.S88App.film,
      GL = window.S88VideoGlitch;
    await GL.load();
    window.S88VideoGPU && (await window.S88VideoGPU.ready);
    const pose = { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 100 };
    const clip = (id, more) => ({ kind: 'CLIP', clip: id, layer: 3, start: pose, end: pose, ...more });
    const master = { trails: 0, bloom: 0, vignette: 0, scan: false },
      canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const opts = bar => ({
      secs: x => x * 2,
      songBar: bar,
      syncPlayhead: true,
      playing: true,
      audio: { level: 0.4, bpm: 120 },
    });
    const sum = () => {
      const d = new Uint32Array(g.getImageData(0, 0, 1280, 720).data.buffer);
      let a = 7;
      for (let i = 0; i < d.length; i += 3) a = (Math.imul(a, 31) + d[i]) | 0;
      return a;
    };
    const frame = async (project, bar) => {
      await VE.exactFrame(project, opts(bar), canvas);
      return sum();
    };
    const codecs = VE.TRANS_MODES.filter(m => m.id in VE.CODEC).map(m => m.id),
      effects = film.FX.map(f => f.id);
    const webgl = !!document.createElement('canvas').getContext('webgl2');
    const untried = [],
      bad = [],
      same = [],
      ms = {};
    const film1 = VE.normalizeProject({
      master,
      scenes: [
        { name: '-', bars: 1, objects: [clip('citydrive')] },
        ...codecs.map((mode, i) => ({
          name: mode,
          bars: 1,
          trans: { mode, beats: 3, seed: 4 },
          objects: [clip(i % 2 ? 'citydrive' : 'splash')],
        })),
      ],
    });
    const film2 = VE.normalizeProject({
      master,
      scenes: effects.map(type => ({
        name: type,
        bars: 1,
        objects: [
          clip('splash', {
            rate: 1.5,
            rev: true,
            fx: [{ type, amount: 70, a: 50, b: 50, drive: 'HELD', seed: 3, colour: '#4a90d9' }],
          }),
        ],
      })),
    });
    for (const [names, project, first] of [
      [codecs, film1, 1],
      [effects, film2, 0],
    ]) {
      const was = [];
      for (let i = 0; i < names.length; i++) was.push(await frame(project, first + i + 0.42));
      for (let i = names.length - 1; i >= 0; i--)
        if ((await frame(project, first + i + 0.42)) !== was[i]) bad.push(names[i]);
      for (let i = 0; i < names.length; i++) if (was.indexOf(was[i]) !== i) (window.S88VideoFx.has(names[i]) && !webgl ? untried : same).push(names[i]);
    }
    // while it plays: the pictures are here already, thirty a second — worker never stalls main thread
    const workerBefore = GL.workerStats ? GL.workerStats.sent : 0;
    for (const [names, project, first] of [
      [codecs, film1, 1],
      [effects, film2, 0],
    ]) {
      for (let i = 0; i < names.length; i++) {
        const l = [];
        for (let k = 0; k < 14; k++) {
          const t = performance.now();
          VE.renderFrame(project, opts(first + i + 0.1 + k / 60), canvas, null);
          g.getImageData(0, 0, 1, 1);
          l.push(performance.now() - t);
          await new Promise(ok => setTimeout(ok, 4));
        }
        ms[names[i]] = Math.round(l.sort((a, b) => a - b)[7] * 10) / 10;
      }
    }
    const workerSent = GL.workerStats ? GL.workerStats.sent - workerBefore : 0;

    // Double-export determinism (with trails enabled + slow stateful glitches + wipes)
    const trailProj = VE.normalizeProject({
      master: { trails: 30, bloom: 20, vignette: 20, scan: false },
      scenes: [
        {
          name: 'A',
          bars: 2,
          objects: [
            clip('citydrive', {
              fx: [{ type: 'datamosh', amount: 80, drive: 'HELD', seed: 5 }],
            }),
          ],
        },
        {
          name: 'B',
          bars: 2,
          trans: { mode: 'motion-theft', beats: 2, seed: 9 },
          objects: [
            clip('splash', {
              fx: [{ type: 'lost-p-frames', amount: 75, drive: 'HELD', seed: 7 }],
            }),
          ],
        },
      ],
    });
    const exportPass = async () => {
      const hashes = [];
      for (let k = 0; k < 10; k++) {
        await VE.exactFrame(trailProj, { ...opts(1.9 + k / 24), making: true, reset: k === 0 }, canvas);
        hashes.push(sum());
      }
      return hashes;
    };
    const exp1 = await exportPass();
    const exp2 = await exportPass();
    const doubleExportMatch = exp1.length === exp2.length && exp1.every((v, i) => v === exp2[i]);

    // Cancelled midway via AbortSignal resolves cleanly and leaves engine healthy
    const ac = new AbortController();
    const cancelP = VE.exactFrame(trailProj, { ...opts(2.1), making: true, signal: ac.signal }, canvas);
    ac.abort();
    const cancelRes = await cancelP;
    await VE.exactFrame(trailProj, { ...opts(1.9), making: true, reset: true }, canvas);
    const afterCancelOk = sum() === exp1[0];

    // a film that is not to be had says so, in the language of the page
    const says = [], F = window.S88Footage, of = F.film, write = CanvasRenderingContext2D.prototype.fillText;
    F.film = () => ({ state: 'lost', secs: 1, at: () => null, has: () => true });
    CanvasRenderingContext2D.prototype.fillText = function (t, ...at) { says.push(t); return write.call(this, t, ...at); };
    try {
      VE.renderFrame(VE.normalizeProject({ master, scenes: [{ name: '-', bars: 1, objects: [clip('gone', { name: 'Gull' })] }] }), opts(0.5), canvas, null);
    } catch (e) { says.push(String(e)); }
    F.film = of;
    CanvasRenderingContext2D.prototype.fillText = write;

    return {
      says,
      untried,
      bad,
      same,
      ms,
      workerSent,
      backend: GL.backend ? GL.backend() : 'unknown',
      doubleExportMatch,
      cancelRes,
      afterCancelOk,
      n: codecs.length + effects.length,
    };
  });
  if (process.env.MS) console.log(r.ms);
  if (r.untried.length) console.log('No WebGL2 here, so these were not tried: ' + r.untried.join(', '));
  assert.deepEqual(r.says, ['Missing film: Gull', 'Drop the file in again']);
  assert.deepEqual(r.bad, [], 'these are not the same twice');
  assert.deepEqual(r.same, [], 'no two are alike');
  assert.ok(r.workerSent > 0, 'library glitches must run via worker during playback');
  assert.equal(r.backend, 'wasm', 'single backend decided once');
  assert.equal(r.doubleExportMatch, true, 'exporting the same film twice must give the same bytes');
  assert.equal(r.cancelRes, null, 'cancelled exactFrame returns null cleanly');
  assert.equal(r.afterCancelOk, true, 'engine recovers identically after cancellation');
  for (const slow of ['motion-theft', 'vector-freeze', 'datamosh', 'lost-p-frames']) {
    if (r.ms[slow] != null) {
      assert.ok(r.ms[slow] < 24, `${slow} main-thread playback frame too slow: ${r.ms[slow]} ms`);
    }
  }
  assert.ok(r.n >= 40, r.n + ' glitches');
  assert.deepEqual(errors, []);
  console.log('PASS film-frames, ' + r.n + ' glitches');
} finally {
  await browser.close();
}
