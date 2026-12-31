// The DAW page's rows (ui/daw-rows.js): the chords, a part stretched, a transition, the tempo, the feel, a sound's level drawn over
// the song (played with no step of undo, put back at rest, and in the export), and the video.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
const k = s => p.locator(`[data-k="${s}"]`), ev = (f, a) => p.evaluate(f, a), settle = () => p.waitForTimeout(150), item = n => p.locator('.pl-pop [role^=menuitem]').filter({ hasText: n }).first().click();
const drag = async (x, y, x2, y2) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + x2) / 2, (y + y2) / 2, { steps: 4 }); await p.mouse.move(x2, y2, { steps: 4 }); await p.mouse.up(); await settle(); };
const mid = async l => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, undo = async () => { await p.getByRole('button', { name: 'Undo', exact: true }).click(); await settle(); };
const song = () => ev(() => JSON.stringify({ ...window.S88.song, curScene: 0, tracks: window.S88.song.tracks.map(t => ({ ...t, cur: 0 })) }));
try {
  await p.goto(home('#t0.notes')); await p.waitForFunction(() => window.S88Surface?.whole && document.querySelector('.draw'), null, { timeout: 60000 }); await settle();
  const start = await song(), ppb = await ev(() => document.querySelector('[data-k=sec2]').offsetWidth + 2) / await ev(() => window.S88.song.sections[2].bars);
  const same = async why => assert.ok((await song()) === start, why);
  // a part, stretched by its edge: one step
  const bars = await ev(() => window.S88.song.sections[2].bars); let [x, y] = await mid(k('grip2')); await drag(x, y, x + ppb * 3, y);
  assert.equal(await ev(() => window.S88.song.sections[2].bars), bars + 3); await undo(); await same('stretching is one step');
  // a transition, chosen, lengthened and taken out
  // (this song has none: their lane is not there until it is asked for, in Lanes)
  const lane = async name => { await k('rows').click(); await item(name); await settle(); }, seen = name => p.locator('.rh b').filter({ hasText: new RegExp('^' + name + '$') }).count();
  assert.equal(await seen('Transitions'), 0); await lane('Transitions'); assert.equal(await seen('Transitions'), 1);
  await k('tn2').click(); await p.getByRole('button', { name: 'Filter drop' }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections[2].transition.mode), 'FILTER DROP');
  assert.equal(await ev(() => window.S88App.playing()), true, 'it is heard'); await p.locator('.pl-pop [aria-label="Transition length"] button').nth(3).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections[2].transition.length), '2 BARS');
  await p.getByRole('button', { name: 'Remove', exact: true }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections[2].transition), null); await k('play').click(); await settle(); for (let i = 0; i < 3; i++) await undo(); await same('three steps');
  // the chords' row: each chord on its bars, however far out the song is, and a press opens the editor at the one that lies under the hand
  const chords = () => ev(() => window.S88.song.progs[0].chords), before = JSON.stringify(await chords()), put = async why => { await undo(); assert.equal(JSON.stringify(await chords()), before, why); };
  const lane1 = await p.locator('.xrow.chords').boundingBox(), third = await ev(() => { let at = 0; const l = window.S88.song.progs[0].chords; for (const c of l.slice(0, 2)) at += c.beats; return (at + l[2].beats / 2) / 4; });
  await p.mouse.click(lane1.x + ppb * third, lane1.y + 10); await p.locator('.r-harmony .h-slot.on[data-i="2"]').waitFor(); assert.equal(await p.locator('.r-harmony').count(), 1, 'the one editor');
  // made wider, each is a thing of its own. (a round of them that is in sight, in the part with the most of them)
  for (let i = 0; i < 4; i++) { await k('wide').click(); await settle(); } 
  // (the blocks are where the clips under them are: a part's first chord begins with the part's clip)
  assert.ok(await p.locator('.chd').count() > 4); assert.deepEqual(await ev(() => { const x = e => e.getBoundingClientRect().left, of = k => document.querySelector(`[data-k="ch${k}.0"]`); return window.S88.song.sections.map((_, k) => [of(k), document.querySelector(`[data-k="sec${k}"]`)]).filter(q => q[0] && q[1] && Math.abs(x(q[0]) - x(q[1])) > 1.01).length; }), 0);
  const lane0 = await p.locator('.xrow.chords').boundingBox(), one = await ev(() => { const all = [...document.querySelectorAll('.chd')].map(e => ({ id: e.dataset.k, r: e.getBoundingClientRect() })), len = window.S88.song.progs[0].chords.length;
    return all.find(q => +q.id.split('.')[1] % len === 0 && q.r.left > 620 && q.r.left + q.r.width * 6 < innerWidth).id; }), [part, nth] = one.slice(2).split('.').map(Number), at = i => k('ch' + part + '.' + (nth + i));
  assert.ok(lane0.height >= 28); const r0 = await at(0).boundingBox(), r2 = await at(2).boundingBox(), beat = r0.width / 4;
  // the line after it, dragged: longer, the next one shorter, and one step. With Alt the rest go along. A chord along the others: another place. With Alt, a copy
  await drag(r0.x + r0.width - 4, r0.y + 10, r0.x + r0.width - 4 + beat * 3, r0.y + 10); { const b = JSON.parse(before), l = await chords(); assert.equal(l[0].beats, b[0].beats + 3); assert.equal(l[1].beats, b[1].beats - 3); assert.deepEqual(l.slice(2), b.slice(2)); } assert.match(await p.locator('.toast, .pl-toast, [role=status]').allInnerTexts().then(l => l.join(' ')), /parts|not heard/); await put('a line is one step');
  await p.keyboard.down('Alt'); await drag(r0.x + r0.width - 4, r0.y + 10, r0.x + r0.width - 4 + beat * (nth / 4 + 1), r0.y + 10); await p.keyboard.up('Alt'); { const b = JSON.parse(before), l = await chords(); assert.equal(l[0].beats, b[0].beats + 1, 'the rounds before it are longer too'); assert.deepEqual(l.slice(1), b.slice(1)); } await put('and so is a length');
  await drag(r0.x + r0.width, r0.y + 10, r0.x + 1, r0.y + 10); assert.equal((await chords()).length, 3); await put('a line on the other end takes the chord out');
  await p.mouse.dblclick(r0.x + beat * 2, r0.y + 10); await settle(); assert.deepEqual((await chords()).map(c => c.beats).slice(0, 2), [2, JSON.parse(before)[0].beats - 2]); await put('pressed twice it is two');
  await drag(r0.x + 12, r0.y + 10, r2.x + 16, r0.y + 10); assert.equal((await chords())[2].deg, JSON.parse(before)[0].deg); await put('a move is one step');
  await p.keyboard.down('Alt'); await drag(r0.x + 12, r0.y + 10, r2.x + 16, r0.y + 10); await p.keyboard.up('Alt'); assert.equal((await chords()).length, 5); await put('a copy is one step');
  // up: turned, one inversion at a time, and never past the last
  await drag(r0.x + 12, r0.y + 10, r0.x + 12, r0.y - 16); assert.equal((await chords())[0].inv, 1); await put('a turn is one step');
  // pressed, it is the one in the editor; then the keys
  const on = async (i, o) => { const r = await at(i).boundingBox(); await p.mouse.click(r.x + 12, r.y + 10, o); }; await on(1); await p.locator('.r-harmony .h-slot.on[data-i="1"]').waitFor();
  await at(1).focus(); await p.keyboard.press('Shift+ArrowRight'); await settle(); assert.deepEqual((await chords()).map(c => c.beats).slice(1, 3), [5, 3]); await put('longer by a key');
  await at(1).focus(); await p.keyboard.press('Alt+ArrowRight'); await settle(); assert.equal((await chords())[2].deg, JSON.parse(before)[1].deg); await put('moved by a key');
  await at(1).focus(); await p.keyboard.press('Delete'); await settle(); assert.equal((await chords()).length, 3); await put('taken out by a key');
  // and by the sign that comes to it under the pointer
  await p.mouse.move(r0.x + 14, r0.y + 10); await p.locator('.chd-x').click(); await settle(); assert.equal((await chords()).length, 3); await put('taken out by its cross');
  // Right goes on, past the end of the progression: into its next round, or the next part
  { const next = await ev(id => { const l = [...document.querySelectorAll('.chd')].sort((a, b) => a.offsetLeft - b.offsetLeft); return l[l.findIndex(e => e.dataset.k === id) + 1].dataset.k; }, 'ch' + part + '.' + (nth + 3));
    await at(3).focus(); await p.keyboard.press('ArrowRight'); await p.waitForFunction(id => document.activeElement.dataset.k === id, next, { timeout: 5000 }); }
  // the right button has all of it in words, and adds a chord with a reason
  await on(1, { button: 'right' }); await item('Add chord after'); await settle(); assert.ok(await p.locator('.pl-pop [role^=menuitem]').count() >= 5); await p.locator('.pl-pop [role^=menuitem]').nth(1).click(); await settle(); assert.equal((await chords()).length, 5); await put('added');
  // a part always has one chord: the last is not taken out
  await ev(() => { window.S88Doc.dispatch([window.S88Ops.set(['progs', 0, 'chords'], window.S88.song.progs[0].chords.slice(0, 1))], { history: false }); window.S88Daw.paint(); }); await settle(); await p.locator('.chd').nth(3).focus(); await p.keyboard.press('Delete'); await settle(); assert.equal((await chords()).length, 1); await ev(l => { window.S88Doc.dispatch([window.S88Ops.set(['progs', 0, 'chords'], JSON.parse(l))], { history: false }); window.S88Daw.paint(); }, before); await settle();
  for (let i = 0; i < 4; i++) { await k('narrow').click(); await settle(); } await same('the chords are as they were');
  // the tempo: a point put on its line
  await lane('Tempo'); let r = await p.locator('.curve').first().boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + 12); await settle(); assert.equal(await ev(() => window.S88.song.tempo.length), 1); assert.ok(await ev(() => window.S88.song.tempo[0].bpm > window.S88.song.bpm)); await undo(); await same('a tempo point is one step'); await k('rows').click(); await item('Tempo'); await settle();
  // a pause in the tempo: its far end is a step, two points at one bar. One goes up and down, both go along, and it stays a step
  {
    const was = await ev(() => { const s = window.S88.song, had = JSON.stringify(s.tempo) || ''; window.S88Doc.dispatch([window.S88Ops.set(['tempo'], [{ bar: 0, bpm: 100, to: 'LINE' }, { bar: 3.75, bpm: 100, to: 'LINE' }, { bar: 4, bpm: 20, to: 'LINE' }, { bar: 4, bpm: 100, to: 'LINE' }])], { history: false }); window.S88Daw.paint(); return had; }); await settle();
    const dots = p.locator('.curve').first().locator('.dotp'), tempo = () => ev(() => window.S88.song.tempo.map(q => [q.bar, Math.round(q.bpm)]));
    [x, y] = await mid(dots.nth(3)); await drag(x, y, x, y + 14); let t = await tempo(); assert.deepEqual(t.map(q => q[0]), [0, 3.75, 4, 4]); assert.equal(t[2][1], 20); assert.ok(t[3][1] < 95, 'the speed after it: ' + t[3][1]);
    [x, y] = await mid(dots.nth(3)); await drag(x, y, x + ppb * 2, y); t = await tempo(); assert.deepEqual(t.map(q => q[0]), [0, 3.75, 6, 6], 'the step goes along whole'); assert.equal(t[2][1], 20);
    await undo(); await undo(); await ev(had => { window.S88Doc.dispatch([window.S88Ops.set(['tempo'], had ? JSON.parse(had) : undefined)], { history: false }); window.S88Daw.paint(); }, was); await settle();
  }
  // the feel: drawn, and one step however long the drag
  await lane('Feel'); [x, y] = await mid(p.locator('.curve .dotp').first()); await drag(x, y, x, y - 18); assert.notEqual(await song(), start, 'the parts follow the line'); await undo(); await same('the feel is one step'); await k('rows').click(); await item('Feel'); await settle();
  // the bass's level, drawn: a flat line at what it is, one point pulled down
  const was = await ev(() => window.S88.song.tracks[1].level);
  // (its own button, in its head: a track that has no line yet asks what is to move)
  await k('tr1.lanes').click(); await p.getByRole('menuitem', { name: 'Level', exact: true }).click(); await settle();
  const pts = () => ev(() => window.S88.song.automation.at(-1).points.map(q => [q.bar, Math.round(q.val * 100)])); assert.deepEqual((await pts()).map(q => q[1]), [Math.round(was), Math.round(was)]);
  [x, y] = await mid(p.locator('.curve .dotp').first()); await drag(x, y, x, y + 60); assert.equal((await pts())[0][1], 0); const drawn = await song();
  await ev(() => { window.steps = 0; window.S88Doc.listeners.push((w, o, rec) => { if (rec && rec.length) window.steps++; }); }); await k('start').click(); await k('play').click(); await p.waitForFunction(() => window.S88App.playing()); await p.waitForTimeout(1200);
  assert.ok(await ev(() => window.S88.song.tracks[1].level) < was, 'it moves'); await k('play').click(); await p.waitForTimeout(400); assert.equal(await ev(() => window.S88.song.tracks[1].level), was, 'and comes back'); assert.equal(await ev(() => window.steps), 0, 'with no step of undo'); assert.ok(await song() === drawn);
  assert.ok(await ev(() => window.S88ExportPage.plan(window.S88.song, { mix: true, tail: 0 }).song.autos.length) > 0, 'export plays it'); await undo(); await undo(); await same('a lane is two steps');
  // the video: composed to fit, a scene stretched, something taken out of it, undone
  await lane('Video'); await k('vs1').waitFor({ timeout: 30000 }); assert.equal(await p.locator('.vsc').count(), await ev(() => window.S88.song.sections.length));
  // (its edge is dragged on its lane. A press on it opens the video over the song)
  const vb = await k('vs1').boundingBox(); [x, y] = [vb.x + vb.width - 1, vb.y + 28]; await drag(x, y, x + ppb * 2, y); assert.ok((await k('vs1').boundingBox()).width > vb.width + ppb * 1.5); await undo(); assert.equal((await k('vs1').boundingBox()).width, vb.width);
  await k('vs1').click(); await settle();
  await p.waitForFunction(() => { const c = document.querySelector('.stage'); return c && c.getContext('2d') && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 < 3 && v > 60); }, null, { timeout: 20000 });
  const n = await p.locator('.vth').count(); await p.locator('.vth button[aria-label^=Remove]').first().click(); await settle(); assert.equal(await p.locator('.vth').count(), n - 1); await undo(); assert.equal(await p.locator('.vth').count(), n); await same('the video is beside the song');
  await p.keyboard.press('Escape'); await k('vs1').waitFor(); await lane('Video'); await lane('Transitions');
  // what a song has is seen without asking, at both sizes; put away it is back with the next song, so that it never looks lost
  const load = name => ev(async name => { window.S88Doc.load(window.S88Schema.readSong(await (await fetch('songs/' + name + '.json')).json())); }, name);
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 900 }); await settle(); if (width === 390) await k('dock.tracks').click(); // (Clip was open, and a phone shows one thing at a time)
    await load('euclid'); await settle(); await settle();
    for (const name of ['Transitions', 'Tempo', 'Feel', 'Video']) assert.equal(await seen(name), 0, name + ': this song has none');
    await load('quarterly-results'); await settle(); await settle(); assert.equal(await seen('Transitions'), 1, 'its transitions are seen'); assert.equal(await seen('Tempo'), 0);
    assert.equal(await p.locator('.trn:not(.none1)').count(), await ev(() => window.S88.song.sections.filter(q => q.transition?.mode).length));
    await lane('Transitions'); assert.equal(await seen('Transitions'), 0, 'put away'); await load('chant-beat'); await settle(); await settle(); assert.equal(await seen('Tempo'), 1); assert.equal(await seen('Transitions'), 0);
    await load('quarterly-results'); await settle(); await settle(); assert.equal(await seen('Transitions'), 1, 'and back');
    await p.locator('.trn:not(.none1)').nth(1).click(); await p.locator('.pl-pop [aria-label="Transition length"]').waitFor(); await p.keyboard.press('Escape');
  }
  // a line and a wave are seen under their track from wherever they are added, the head says that something moves, and Undo takes them away
  await p.setViewportSize({ width: 1440, height: 900 }); await load('quarterly-results'); await settle(); await settle();
  // (a melodic track in which nothing moves yet)
  const T = await ev(() => window.S88.song.tracks.findIndex((q, i) => q.mode < 3 && !document.querySelector(`[data-k="tr${i}.lanes"]`).matches('.has')));
  assert.ok(T >= 0); const under = () => p.locator('.rh.sub b').allTextContents(), had = await under(), curve = () => k(`tr${T}.lanes`).getAttribute('aria-label'), plain = await curve();
  await k(`tr${T}.menu`).click(); await item('Add automation…'); await item('Drive'); await settle(); assert.deepEqual(await under(), [...had, 'Drive']);
  await k(`tr${T}.addlane`).click(); await item('Add an LFO…'); await item('Pitch'); await settle(); assert.deepEqual(await under(), [...had, 'Drive', 'Pitch']);
  assert.equal(await curve(), plain + ': Drive, Pitch');
  await p.keyboard.press('ControlOrMeta+z'); await settle(); await p.keyboard.press('ControlOrMeta+z'); await settle(); assert.deepEqual(await under(), had); assert.equal(await curve(), plain);
  await p.setViewportSize({ width: 390, height: 844 }); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 390);
  // under a finger every transition is 44 px by 44, and each is its own part's
  const f = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  f.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await f.goto(home('#song'));
  await f.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await f.evaluate(async () => { window.S88Doc.load(window.S88Schema.readSong(await (await fetch('songs/quarterly-results.json')).json())); });
  await f.locator('.trn').first().waitFor();
  await f.waitForTimeout(400);
  const press = await f.evaluate(() => {
    const row = document.querySelector('.trn').closest('.xrow');
    row.scrollIntoView({ block: 'center' });
    return [...row.querySelectorAll('.trn')].map((e, k) => {
      const q = e.getBoundingClientRect(), is = (x, y) => document.elementFromPoint(x, y)?.closest('.trn') === e, y = q.top + q.height / 2;
      if (q.right > innerWidth || q.right - 44 < document.querySelector('.rh').getBoundingClientRect().right) return null;
      let left = q.right - 1, top = y, foot = y;
      while (is(left - 1, y)) --left;
      while (is(q.right - 3, top - 1)) --top;
      while (is(q.right - 3, foot + 1)) ++foot;
      return { k, drawn: Math.round(q.width), wide: Math.round(q.right - left), high: Math.round(foot - top) + 1, part: Math.round(document.querySelector(`[data-k=sec${k}]`).offsetWidth) };
    }).filter(Boolean);
  });
  assert.ok(press.length > 1 && press.some(q => q.drawn < 44), JSON.stringify(press));
  for (const q of press) assert.ok(q.wide >= Math.min(44, q.part) && q.wide <= Math.max(q.drawn, q.part + 2) && q.high >= 43, JSON.stringify(q));
  assert.deepEqual(errors, []); console.log('the rows of the DAW: ok');
} catch (e) { console.error(errors.join('\n')); throw e; } finally { await b.close(); }
