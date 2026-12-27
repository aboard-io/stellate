// What the page costs, and what it may cost: node tests/browser/speed.mjs [desk,large,phone] [parts of situations' names, with | between]
// A song of 24 tracks and more than 200 clips is opened, played, scrolled, dragged and changed, and Chromium says what its own
// thread did for each: ms of script, of style and layout, of painting, of rubbish; the area drawn, and the memory asked for. The
// phone's processor is made four times slower. It plays with no sound card (silent.mjs).
//   JSON=file       keeps the numbers          PICTURES=folder  keeps a picture of each situation, to lay beside another tree's
//   ONLY=measure    prints, and never fails    TRACE=file       keeps what Chromium said
// The limits are LIMITS, below. They have room in them for another computer: a page that passes one is at least half as slow again.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, home } from './site.mjs';
import { silent } from './silent.mjs';

const words = process.argv.slice(2).filter(q => !/^https?:/.test(q));
const SHAPES = {
  desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  large: { viewport: { width: 3008, height: 1692 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, slow: 4 },
};
const shapes = Object.keys(SHAPES).filter(q => !words[0] || words[0].split(',').includes(q)), only = words[1] || '';
assert.ok(shapes.length, 'desk, large or phone');
// A page at rest does nothing. While the song scrolls, what is ours of a frame (script, style and layout) is a few ms. Nothing that a
// hand does at a desk is one piece of work of more than 50 ms, but for the few that open a whole room. (A phone's numbers are of a
// processor four times slower, with all of the painting done by it. The Map and what is drawn there is measured, and has no limit yet)
// What moves by itself while it plays, or for an LFO, is put in its place and not painted (S88Frames.alone and pen). One mark that is
// not makes the browser go over the layers of the whole page: that is seen in `frame`, and in `paints`
const REST = { script: 2, layout: 0.5, paints: 0 }, PLAYS = { script: 60, layout: 40, paint: 260, paints: 60, frame: 8, longest: 30 },
  LARGE = { ...PLAYS, paint: 800, frame: 30, longest: 40 }, SCROLLS = { ours: 6, longest: 90 }, ALONG = { ...SCROLLS, longest: 65 };
const LIMITS = {
  desk: {
    'idle, the song': REST, 'idle, the notes': { script: 20, layout: 12, paints: 5, frame: 5 }, 'idle, a sound': { script: 20, layout: 18, paints: 5, frame: 5.5 },
    'playing, the song': PLAYS, 'playing, the notes': PLAYS, 'playing, a sound': PLAYS, 'playing, the mixer': PLAYS,
    'scroll along': ALONG, 'scroll down': SCROLLS, zoom: { script: 450, layout: 450, longest: 90 },
    'drag a volume': { script: 220, layout: 110, longest: 50, pressed: 96 }, 'drag a clip': { longest: 50, pressed: 96 }, 'drag a note': { longest: 60, pressed: 112 },
    'type in the search': { script: 50, longest: 60, pressed: 80 }, 'open the mixer': { longest: 90 }, 'open a sound': { longest: 130 }, 'open the notes': { longest: 90 },
    'press another track': { longest: 60, pressed: 96 }, 'press mute': { longest: 50, pressed: 80 }, 'open a menu': { longest: 50, pressed: 64 }, 'one Undo': { longest: 50 },
    'open a room': { longest: 150 }, 'back to the song': { longest: 120 },
  },
  large: {
    'idle, the song': REST, 'idle, the notes': { script: 20, layout: 12, paints: 5 }, 'idle, a sound': { script: 20, layout: 18, paints: 5 },
    'playing, the song': LARGE, 'playing, the notes': LARGE, 'playing, a sound': LARGE, 'playing, the mixer': LARGE,
    'scroll along': { ours: 6, layerMB: 1000, longest: 150 }, 'scroll down': { ours: 6 }, zoom: { script: 700, layout: 560 },
    'drag a volume': { script: 260, longest: 70, pressed: 160 }, 'drag a clip': { longest: 90, pressed: 240 }, 'type in the search': { longest: 60, pressed: 140 },
    'press another track': { longest: 90, pressed: 200 }, 'press mute': { longest: 80, pressed: 200 }, 'open a menu': { longest: 50, pressed: 80 }, 'one Undo': { longest: 80 },
  },
  phone: {
    'idle, the song': { script: 8, layout: 1, paints: 0 }, 'idle, the notes': { script: 75, layout: 45 }, 'idle, a sound': { script: 75, layout: 45 },
    'playing, the song': { script: 220, layout: 90, paints: 90, longest: 70 }, 'playing, the notes': { script: 220, layout: 90, paints: 90, longest: 70 }, 'playing, a sound': { script: 240, layout: 70, paints: 90, longest: 70 }, 'playing, the mixer': { script: 260, layout: 75, paints: 90, frame: 20, longest: 60 },
    'scroll along': SCROLLS, 'scroll down': SCROLLS, zoom: { script: 1000, layout: 1100, longest: 350 },
    'drag a volume': { script: 1200, layout: 1000, longest: 200, pressed: 100 }, 'type in the search': { longest: 200, pressed: 250 },
    'press another track': { longest: 220, pressed: 330 }, 'press mute': { longest: 220, pressed: 330 }, 'open a menu': { pressed: 200 }, 'one Undo': { longest: 220 },
  },
};

const SCRIPT = /^(FunctionCall|EvaluateScript|v8\.|V8\.|TimerFire|FireAnimationFrame|FireIdleCallback|EventDispatch|HandlePostMessage|RunMicrotasks|ParseHTML|XHR|ResourceReceive|IntersectionObserver)/;
const LAYOUT = /^(UpdateLayoutTree|Layout|HitTest|ScheduleStyleRecalculation|InvalidateLayout)$/, PAINT = /^(PrePaint|Paint|PaintImage|Layerize|Commit|UpdateLayer|Decode Image)$/, GC = /^(MinorGC|MajorGC|V8\.GC)/;
const sort = name => GC.test(name) ? 'gc' : LAYOUT.test(name) ? 'layout' : PAINT.test(name) ? 'paint' : SCRIPT.test(name) ? 'script' : '';
const threadOf = e => e.pid + '.' + e.tid;
/** what the page's own thread did: each piece of time belongs to the innermost thing that has a sort */
function read(events, mine) {
  const sum = { script: 0, layout: 0, paint: 0, gc: 0 }, stack = [];
  let longest = 0, long = 0, frames = 0, paints = 0, freed = 0, tasks = 0;
  const all = events.filter(e => threadOf(e) === mine && e.ph === 'X').sort((a, b) => a.ts - b.ts || (b.dur || 0) - (a.dur || 0));
  for (const e of all) {
    const ms = (e.dur || 0) / 1000;
    if (e.name === 'RunTask') { longest = Math.max(longest, ms); if (ms > 50) ++long; ++tasks; continue; }
    if (e.name === 'Layerize') ++frames;
    if (e.name === 'Paint') ++paints;
    if (GC.test(e.name) && e.args.usedHeapSizeBefore) freed += Math.max(0, e.args.usedHeapSizeBefore - e.args.usedHeapSizeAfter);
    const is = sort(e.name);
    if (!is) continue;
    while (stack.length && stack.at(-1).end <= e.ts) stack.pop();
    if (stack.length) sum[stack.at(-1).is] -= ms;
    sum[is] += ms;
    stack.push({ is, end: e.ts + (e.dur || 0) });
  }
  return { ...sum, longest, long, frames, paints, freed, tasks };
}

/** three times the eight tracks of River that play notes: 24, with their clips in each of its 20 parts */
const grow = () => {
  const s = JSON.parse(JSON.stringify(S88.song)), eight = s.tracks.slice(0, 8), g = S88Surface.page.g;
  s.tracks = [0, 1, 2].flatMap(n => eight.map(tr => ({ ...JSON.parse(JSON.stringify(tr)), name: tr.name + (n ? ' ' + (n + 1) : '') })));
  for (const q of s.scenes) q.pats = [0, 1, 2].flatMap(() => q.pats.slice(0, 8));
  for (const q of s.sections) delete q.pc;
  s.automation = []; s.routes = [];
  if (!g.openSong(s, 'SPEED')) throw new Error('the large song was refused');
  return [S88.song.tracks.length, s.sections.reduce((n, q) => n + s.scenes.find(x => x.id === q.scene).pats.filter(p => p >= 0).length, 0)];
};

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [], all = {};
async function shape(name) {
  const { slow, ...options } = SHAPES[name], context = await browser.newContext(options), page = await context.newPage(), cdp = await context.newCDPSession(page);
  const phone = name === 'phone', dpr = options.deviceScaleFactor, out = all[name] = {};
  page.on('pageerror', e => errors.push(name + ': ' + e.message));
  await silent(page);
  // (the browser's own measure of a press: from the hand to the picture that answers it)
  await page.addInitScript(() => {
    window.PRESSED = [];
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.interactionId) window.PRESSED.push(e.duration); }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 25000 });
  const [tracks, clips] = await page.evaluate(grow);
  assert.ok(tracks === 24 && clips >= 200, tracks + ' tracks, ' + clips + ' clips');
  // (the rehearsal of the sounds, and all that a start leaves for later, is over)
  await page.waitForTimeout(3500);
  await cdp.send('Performance.enable');
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  let layers = [];
  cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) layers = e.layers; });
  const heap = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'JSHeapUsedSize').value;
  const looksAt = async () => { layers = []; await cdp.send('LayerTree.enable'); await page.waitForTimeout(60); await cdp.send('LayerTree.disable'); return new Map(layers.map(l => [l.layerId, l])); };

  const START = { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8'], excludedCategories: ['*'] } };
  const traced = async act => {
    const events = [], more = e => events.push(...e.value);
    cdp.on('Tracing.dataCollected', more);
    const t0 = Date.now();
    await cdp.send('Tracing.start', START);
    await act();
    const over = new Promise(done => cdp.once('Tracing.tracingComplete', done));
    await cdp.send('Tracing.end');
    const secs = (Date.now() - t0) / 1000;
    await over;
    cdp.off('Tracing.dataCollected', more);
    return { events, secs };
  };
  // (the page's own thread: it says so once. The sound has threads of its own)
  const own = threadOf((await traced(() => page.evaluate(() => console.timeStamp('S88')))).events.find(e => e.name === 'TimeStamp'));

  /** times: how many gestures ACT is. 0: it goes on, and is counted by the second. changes: it has to change the song, which is put back */
  const steps = () => page.evaluate(() => S88Doc.history.length);
  const watch = async (what, act, { times = 1, before, after, rest = 250, changes = false } = {}) => {
    if (only && !only.split('|').some(q => what.includes(q))) return;
    await before?.();
    const written = await steps();
    await page.waitForTimeout(before ? 450 : 100);
    const were = await looksAt();
    await page.evaluate(() => { window.PRESSED.length = 0; });
    const held = await heap(), { events, secs } = await traced(async () => { await act(); if (times) await page.waitForTimeout(rest); });
    if (process.env.TRACE) writeFileSync(process.env.TRACE, JSON.stringify(events));
    const r = read(events, own), kept = await heap(), now = await looksAt(), pressed = await page.evaluate(() => Math.max(0, ...window.PRESSED));
    if (process.env.PICTURES) await page.screenshot({ path: join(process.env.PICTURES, name + '-' + what.replace(/\W+/g, '-') + '.png'), scale: 'css' });
    // (a tile is 256 by 256, but for a layer that is small enough to be one)
    let area = 0;
    for (const e of events) if (e.name === 'RasterTask' && e.ph !== 'E') {
      const l = now.get(String(e.args.tileData?.layerId)) || were.get(String(e.args.tileData?.layerId)), w = (l?.width || 256) * dpr, h = (l?.height || 256) * dpr;
      area += w <= 512 && h <= 512 ? w * h : 256 * 256;
    }
    const per = times || secs, seen = [...now.values()].filter(l => l.drawsContent), one = n => Math.round(n * 10) / 10;
    out[what] = { by: times ? 'each' : 'a second', script: one(r.script / per), layout: one(r.layout / per), paint: one(r.paint / per), gc: one(r.gc / per), megapixels: one(area / 1e6 / per), paints: one(r.paints / per),
      MB: one((kept - held + r.freed) / 1048576 / per), frame: one((r.script + r.layout + r.paint + r.gc) / Math.max(1, r.frames)), ours: one((r.script + r.layout) / Math.max(1, r.frames)), longest: one(r.longest), long: r.long, pressed, layers: seen.length, layerMB: one(seen.reduce((n, l) => n + l.width * l.height * 4 * dpr * dpr, 0) / 1048576) };
    await after?.();
    if (changes) {
      assert.ok(await steps() > written, name + ', ' + what + ': nothing was changed ' + JSON.stringify(await page.evaluate(() => S88C.ctx()?.pat?.notes?.slice(0, 2))));
      await page.evaluate(n => { while (S88Doc.history.length > n) S88C.exec('edit.undo'); }, written);
      await page.waitForTimeout(200);
    }
  };

  const visit = at => page.evaluate(a => { S88Surface.visit(a); }, at), wait = ms => page.waitForTimeout(ms);
  const middle = async (sel, fx = .5, fy = .5) => { const r = await page.locator(sel).first().boundingBox(); if (!r) throw new Error(name + ': no ' + sel); return [r.x + r.width * fx, r.y + r.height * fy]; };
  const press = async sel => { const [x, y] = await middle(sel); if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  /** a hand that takes hold and moves, a step a frame */
  const drag = async ([x, y], dx, dy, hold = 0, steps = 30) => {
    const to = i => [x + dx * i / steps, y + dy * i / steps];
    if (!phone) {
      await page.mouse.move(x, y); await page.mouse.down();
      for (let i = 1; i <= steps; ++i) { await page.mouse.move(...to(i)); await wait(16); }
      return page.mouse.up();
    }
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await touch('touchStart', [x, y]); await wait(hold);
    for (let i = 1; i <= steps; ++i) { await touch('touchMove', to(i)); await wait(16); }
    await touch('touchEnd');
  };
  const scroll = async (sel, dx, dy, n = 40) => {
    const [x, y] = await middle(sel, .7);
    if (phone) return cdp.send('Input.synthesizeScrollGesture', { x: Math.round(x), y: Math.round(y), xDistance: -dx, yDistance: -dy, speed: 900, gestureSourceType: 'touch' });
    await page.mouse.move(x, y);
    for (let i = 0; i < n; ++i) { await page.mouse.wheel(dx / n, dy / n); await wait(16); }
  };
  const shut = () => page.evaluate(() => { const { g } = S88Surface.page; S88Surface.page.leave(); g.U.shut = true; g.paint(); });
  const play = on => page.evaluate(async on => { const { g } = S88Surface.page; if (g.playing() !== on) g.play(); for (let i = 0; i < 80 && g.playing() !== on; ++i) await new Promise(r => setTimeout(r, 25)); }, on);
  const zoom = z => page.evaluate(z => { const { g } = S88Surface.page; g.U.zoom = z; g.paint(); }, z);
  const shell = s => page.evaluate(s => S88App.nav.shell(s), s);

  await shut(); await wait(500);
  await watch('idle, the song', () => wait(3000), { times: 0 });
  await watch('idle, the notes', () => wait(3000), { times: 0, before: () => visit('t2.notes') });
  await watch('idle, a sound', () => wait(3000), { times: 0, before: () => visit('t2.sound') });
  for (const [what, at] of [['the song', ''], ['the notes', 't2.notes'], ['a sound', 't2.sound'], ['the mixer', 'mix']]) {
    await watch('playing, ' + what, () => wait(1800), { times: 0, before: async () => { if (at) await visit(at); else await shut(); await play(true); await wait(500); }, after: () => play(false) });
  }
  await watch('scroll along', () => scroll('.surface', phone ? 500 : 1500, 0), { before: async () => { await shut(); await zoom(3); } });
  await watch('scroll down', () => scroll('.surface', 0, 700), { after: () => page.evaluate(() => { document.querySelector('.surface').scrollTo(0, 0); }) });
  await watch('zoom', async () => {
    if (phone) return page.evaluate(async () => { for (let i = 0; i < 10; ++i) { S88App.nav.bars(i < 5 ? 1.15 : 1 / 1.15); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); } });
    await page.mouse.move(...await middle('.surface', .6)); await page.keyboard.down('Control');
    for (let i = 0; i < 20; ++i) { await page.mouse.wheel(0, i < 10 ? -30 : 30); await wait(24); }
    await page.keyboard.up('Control');
  }, { before: () => zoom(1) });
  await watch('drag a volume', async () => drag(await middle(phone ? '.draw [role=slider][data-k^=mx]' : '.arr .head[data-t="1"] .rg'), 50, 0), { changes: true, before: () => phone ? visit('mix') : shut() });
  // (a finger takes a clip that is chosen)
  await watch('drag a clip', async () => drag(await middle('.cell.full[data-k="c0.3"]'), 90, 0), { changes: true, before: async () => { await shut(); await zoom(phone ? 1 : 1.5); await page.evaluate(() => { const { g } = S88Surface.page; document.querySelector('.surface').scrollLeft = 0; g.TR.chooseCell(0, 3); }); } });
  // (and a note once it has rested on it)
  const note = () => page.evaluate(() => {
    const cv = document.querySelector('.draw .neg[data-k=roll]'), R = cv.closest('.roll'), c = S88C.ctx(), n = c.pat.notes[0], rh = parseFloat(R.style.getPropertyValue('--rh'));
    const row = [...R.querySelectorAll('.nekey')].findIndex(e => e.getAttribute('aria-label') === S88MusicLabels.noteName(n.n));
    R.scrollTop = (row + .5) * rh - R.clientHeight / 2;
    const q = cv.getBoundingClientRect();
    return [q.left + (n.s + n.l / 2) * q.width / S88Edits.gridLength(c.pat, c.drum), q.top + (row + .5) * rh];
  });
  await watch('drag a note', async () => drag(await note(), 110, -78, 330, 16), { changes: true, before: async () => { await zoom(1); await visit('t5.notes'); await wait(1200); await page.evaluate(() => { S88C.exec('roll.select'); }); } });
  await watch('type in the search', async () => { for (const c of 'warm piano') { await page.keyboard.type(c); await wait(70); } }, { times: 10, rest: 500, before: async () => { await shut(); await page.evaluate(() => S88Surface.finder.open('', '')); await wait(1500); await page.locator('.finder input').first().focus(); }, after: () => page.evaluate(() => { S88Surface.finder.close(); }) });
  await watch('open the mixer', () => visit('mix'), { before: shut, rest: 600 });
  await watch('open a sound', () => visit('t2.sound'), { before: shut, rest: 600 });
  await watch('open the notes', () => visit('t4.notes'), { before: shut, rest: 600 });
  await watch('press another track', () => press('.arr .head[data-t="3"] .name'), { before: async () => { if (phone) return shut(); await visit('t2.sound'); await wait(300); }, rest: 500 });
  await watch('press mute', () => press('.arr .head[data-t="1"] .m'), { before: shut, rest: 500, changes: true });
  await watch('open a menu', () => press('header.bar [data-k=song], header.bar [data-k="bar-master"], header.bar [data-k=master]'), { before: shut, rest: 500, after: () => page.evaluate(() => { S88Plain.closeMenu(); }) });
  await watch('one Undo', () => page.evaluate(() => { S88C.exec('edit.undo'); }), { before: () => page.evaluate(() => { S88C.exec('track.mute', { t: 3 }); }), rest: 500 });
  await watch('open a room', () => page.evaluate(() => S88Surface.page.enter('room:harmony')), { before: shut, rest: 900, after: () => page.evaluate(() => S88Surface.page.leave()) });
  await watch('to the map', () => shell('map'), { rest: 1200, before: shut });
  await watch('idle, the map', () => wait(1200), { times: 0, before: async () => { await shell('map'); await wait(1500); } });
  await watch('playing, the map', () => wait(1500), { times: 0, before: async () => { await play(true); await wait(400); }, after: () => play(false) });
  await watch('back to the song', () => shell('classic'), { rest: 900 });
  await context.close();
}
const COLUMNS = ['script', 'layout', 'paint', 'gc', 'frame', 'ours', 'megapixels', 'paints', 'MB', 'longest', 'long', 'pressed', 'layers', 'layerMB'];
for (const s of shapes) {
  await shape(s);
  const l = all[s];
  console.log('\n' + s.padEnd(22) + COLUMNS.map(c => c.padStart(11)).join(''));
  for (const [what, r] of Object.entries(l)) console.log((what + (r.by === 'each' ? '' : ' /s')).padEnd(22) + COLUMNS.map(c => String(r[c]).padStart(11)).join(''));
}
if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(all, null, 1));
await browser.close();
assert.deepEqual(errors, []);
if (process.env.ONLY !== 'measure') {
  const bad = [];
  for (const [s, l] of Object.entries(all)) for (const [what, r] of Object.entries(l)) for (const [k, most] of Object.entries(LIMITS[s]?.[what] || {})) if (r[k] > most) bad.push(`${s}, ${what}: ${k} is ${r[k]}, and may be ${most}`);
  assert.equal(bad.length, 0, '\n' + bad.join('\n'));
}
console.log('ok   speed');
process.exit();
