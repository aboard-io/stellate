// node tests/browser/addresses.mjs
// The address says where a person is: the place, and where in it. It is written when a movement has come to rest and never
// while it goes on; what is copied from it lands on the same view in a window of another size; and a room that lets one move
// on inside it (a rack's patches, a lesson's steps, the records of the Synth Book, a studio's presets) says that too.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
const open = async (hash, width = 1280, height = 800) => {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => errors.push(hash + ': ' + e.message));
  await page.addInitScript(() => {
    window.wrote = [];
    const { replaceState } = history;
    history.replaceState = function (s, t, u) { window.wrote.push([Math.round(performance.now()), String(u)]); return replaceState.call(this, s, t, u); };
  });
  await page.goto(home(hash && '#' + hash.replace(/^#/, '')));
  await page.waitForFunction(() => window.S88Surface?.whole);
  return page;
};
const hash = p => p.evaluate(() => decodeURIComponent(location.hash));
const becomes = async (p, want, why) => {
  await p.waitForFunction(s => new RegExp(s).test(decodeURIComponent(location.hash)), want.source, { timeout: 15000 })
    .catch(async () => assert.fail(`${why}: ${want} is not ${await hash(p)}`));
  return hash(p);
};
const near = (a, b, by, why) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${why}: ${a} is not ${b}`));
const range = s => /@([\d.]+)-([\d.]+)/.exec(s).slice(1, 3).map(Number);
const go = (p, h) => p.evaluate(h => { location.hash = h; }, h);
const still = p => p.waitForTimeout(600);
const only = process.argv[2] || '';
const test = async (name, f) => { if (name.includes(only)) { await f(); console.log('ok   ' + name); } };

await test('song', async () => {
  const p = await open('song');
  await p.evaluate(() => { S88Surface.page.g.U.shut = true; S88Surface.page.g.paint(); });
  await still(p);
  assert.equal(await hash(p), '#song', 'nobody has moved it');
  await p.locator('[data-k=wide]').click();
  await p.locator('[data-k=wide]').click();
  await still(p);
  await p.evaluate(() => { window.wrote.length = 0; window.went = []; addEventListener('wheel', () => window.went.push(performance.now()), true); });
  // (a scroll writes nothing until it rests, however long that is on a busy machine)
  await p.locator('.surface').hover({ position: { x: 600, y: 120 } });
  for (let i = 0; i < 20; ++i) { await p.mouse.wheel(40, 6); await p.waitForTimeout(40); }
  const soon = await p.evaluate(() => window.wrote.map(([at]) => at - window.went.findLast(w => w <= at)).filter(ms => ms < 100));
  assert.deepEqual(soon, [], 'written while it goes');
  const link = await becomes(p, /^#song@[\d.]+-[\d.]+/, 'the bars in view');
  await still(p);
  const said = await hash(p), seen = range(said);
  for (const [w, h] of [[1280, 800], [1600, 1000], [390, 844]]) {
    const q = await open(said, w, h);
    await still(q);
    assert.equal(await hash(q), said, 'an address that is followed stays as it is');
    const now = await q.evaluate(() => { const v = document.querySelector('.surface'), lane = v.querySelector('.track'), wide = (lane.offsetWidth - 52) / S88Surface.page.g.bars();
      return [v.scrollLeft / wide + 1, (v.scrollLeft + v.clientWidth - v.querySelector('.left').offsetWidth) / wide]; });
    near(now, seen, .6, `${link} at ${w}`);
    await q.reload();
    await q.waitForFunction(() => window.S88Surface?.whole);
    await still(q);
    assert.equal(await hash(q), said, 'and it is there after a reload');
    await q.close();
  }
  await p.close();
});

await test('notes', async () => {
  const p = await open('t3.notes');
  await p.locator('.roll').waitFor();
  await still(p);
  assert.equal(await hash(p), '#t3.notes');
  for (let i = 0; i < 4; ++i) await p.locator('.nezoom [data-k="Zoom in"]').click();
  await still(p);
  await p.locator('.roll').hover();
  await p.mouse.wheel(120, 60);
  await still(p);
  const said = await becomes(p, /^#t3\.notes@[\d.]+-[\d.]+,[a-g]b?\d-[a-g]b?\d$/, 'the bars and the pitches');
  for (const [w, h] of [[1500, 1000], [390, 844]]) {
    const q = await open(said, w, h);
    await q.locator('.roll').waitFor();
    await still(q);
    assert.equal(await hash(q), said);
    const top = await q.evaluate(() => { const r = document.querySelector('.roll'), y = r.getBoundingClientRect().top + 30;
      return [...r.querySelectorAll('.nekey')].find(k => k.getBoundingClientRect().bottom > y)?.getAttribute('aria-label'); });
    assert.ok(top, 'the keys are there');
    // (nudged and put back, it says the same again)
    await q.evaluate(() => { document.querySelector('.roll').scrollLeft += 40; });
    await still(q);
    near(range(await hash(q)), range(said), 1, 'at ' + w);
    await q.close();
  }
  await p.close();
});

await test('both', async () => {
  const p = await open('t3.notes');
  await p.locator('[data-k=wide]').click();
  await p.locator('[data-k=wide]').click();
  await still(p);
  await p.evaluate(() => { document.querySelector('.surface').scrollLeft = 700; });
  const said = await becomes(p, /^#t3\.notes&song@[\d.]+-[\d.]+$/, 'the song behind the notes'), q = await open(said, 1500, 900);
  await still(q);
  assert.equal(await hash(q), said);
  assert.ok(await q.evaluate(() => document.querySelector('.surface').scrollLeft > 300));
  await p.close();
  await q.close();
});

await test('part', async () => {
  const p = await open('');
  // (a part this track plays in: the notes of one it is silent in are those of the next it plays in)
  await p.evaluate(() => { const g = S88Surface.page.g; g.U.k = 3; g.U.t = 2; g.U.tab = 'notes'; g.U.shut = false; g.paint(); });
  const said = await becomes(p, /^#t2\.notes@/, 'the notes of another part say so'), q = await open(said);
  await still(q);
  assert.equal(await q.evaluate(() => S88Surface.page.g.U.k), 3);
  await p.close();
  await q.close();
});

await test('cards', async () => {
  const p = await open('mix');
  await still(p);
  assert.equal(await hash(p), '#mix');
  await p.evaluate(() => { document.querySelector('.draw .mxall').scrollLeft = 110; });
  const said = await becomes(p, /^#mix@\w+$/, 'the card in view'), q = await open(said, 390, 844);
  await still(q);
  const seen = await q.evaluate(id => {
    const r = document.querySelector(`[data-card="${id}"]`).getBoundingClientRect(), box = document.querySelector('.draw .mxall').getBoundingClientRect();
    return Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
  }, said.split('@')[1]);
  assert.ok(seen > 40, 'the card is in view on a phone: ' + seen);
  await go(q, 'master.limit');
  await q.locator('[data-card] [data-k="mix.limiter"]').first().waitFor();
  await p.close();
  await q.close();
});

await test('map', async () => {
  const p = await open('');
  await p.evaluate(() => S88App.nav.shell('map'));
  await still(p);
  const { x, y, width, height } = await p.locator('.za-map').boundingBox();
  await p.mouse.move(x + width * .3, y + height * .4);
  // (nearer than the whole map is in the other window)
  for (let i = 0; i < 3; ++i) { await p.mouse.wheel(0, -240); await p.waitForTimeout(60); }
  await p.waitForTimeout(400);
  await p.mouse.wheel(60, 30);
  await p.waitForTimeout(900);
  const said = await becomes(p, /^#[\w.:]+@-?[\d.]+,-?[\d.]+,[\d.]+$/, 'the camera'), eye = await p.evaluate(() => S88Surface.app.place.eye);
  await still(p);
  const q = await open(said, 900, 800);
  await q.waitForTimeout(900);
  assert.match(await q.evaluate(() => S88Surface.app.shell.effective), /map/);
  const there = await q.evaluate(() => S88Surface.app.place.eye);
  near([there.x, there.y], [eye.x, eye.y], .05, 'the same thing in the middle');
  assert.equal(await hash(q), said);
  await p.close();
  await q.close();
});

// ---- the rooms: each opened, moved on inside, and its address opened in a page of its own
const frame = p => p.frameLocator('#daw iframe');
const ROOMS = {
  rack: { at: 'rack:west-208', move: p => p.evaluate(() => { document.querySelector('#daw iframe').contentWindow.S88RackStudio.mountRack('eurorack-acid', { fresh: true }); }),
    ready: p => frame(p).locator('.rk-case').first().waitFor(), says: /^#rack:eurorack-acid\/in$/ },
  book: { at: 'lab:synthbook', ready: p => frame(p).locator('[data-bk-open], .bk-record, .bk-contents, main, article').first().waitFor(),
    move: p => p.evaluate(() => document.querySelector('#daw iframe').contentWindow.S88SynthbookDesk.open('model/struck/kenong')), says: /^#lab:synthbook\/in@model\/struck\/kenong$/ },
  course: { at: 'course:drums', ready: p => p.locator('.lesson').waitFor(), move: p => p.locator('.rbar button').nth(2).click(), says: /^#course:drums\/in@3$/ },
  ear: { at: 'learn:ear', ready: p => p.locator('.ears').waitFor(), move: p => p.locator('.rbar button').nth(3).click(), says: /^#learn:ear\/in@4$/ },
  theory: { at: 'room:theory', ready: p => p.locator('.rbar').waitFor(), move: p => p.locator('.rbar button').nth(2).click(), says: /^#room:theory\/in@scale\.\S+$/ },
  lesson: { at: 'studio:melody-bend', ready: p => frame(p).locator('.lr-dots button').first().waitFor(), move: p => frame(p).locator('.lr-dots button').nth(2).click(), says: /^#studio:melody-bend\/in@3$/ },
  drone: { at: 'lab:drone', ready: p => frame(p).locator('.dl-prog').waitFor(), move: p => p.evaluate(() => {
    const w = document.querySelector('#daw iframe').contentWindow, D = w.S88DroneLab.runtime.state, P = [...new Set(w.S88DroneVoices.PRESETS.map(q => q.id))].filter(id => id !== D.preset)[3];
    window.picked = P; w.S88C.exec('drone.use', { value: P }); }), says: /^#lab:drone\/in@\S+$/ },
  chapter: { at: 'manual.mixing', ready: p => p.locator('.read h2').first().waitFor(), move: p => p.locator('.read nav button').nth(1).click(), says: /^#manual\.mixing\/in@\S+$/ },
};
for (const [name, r] of Object.entries(ROOMS)) await test('room ' + name, async () => {
  const p = await open(r.at + '/in');
  await r.ready(p);
  await still(p);
  const before = await hash(p);
  await r.move(p);
  await p.waitForFunction(h => decodeURIComponent(location.hash) !== h, before, { timeout: 15000 }).catch(() => assert.fail(name + ': the address is still ' + before));
  const said = await becomes(p, r.says, name + ' moved on');
  assert.notEqual(said, before);
  const q = await open(said);
  await r.ready(q);
  await q.waitForTimeout(1200);
  assert.equal(await hash(q), said, name + ' is there again');
  assert.ok(await q.evaluate(() => S88Surface.room), 'and the room is open');
  // (Back leaves the room, as before)
  await p.evaluate(() => S88Surface.page.leave());
  await p.waitForFunction(() => !S88Surface.room);
  await p.close();
  await q.close();
});

await test('there and back', async () => {
  const p = await open('');
  await p.evaluate(() => S88Surface.page.enter('rack:west-208'));
  await frame(p).locator('.rk-page').waitFor();
  // (one rack is made at a time: while the first is, another is not begun)
  await p.waitForFunction(() => { const R = document.querySelector('#daw iframe').contentWindow.S88RackStudio; return R?.state.rack === 'west-208' && !R.state.busy; });
  await ROOMS.rack.move(p);
  await becomes(p, ROOMS.rack.says, 'the case');
  await go(p, 'rack:west-208/in');
  await p.waitForFunction(() => document.querySelector('#daw iframe')?.contentWindow.S88RackStudio?.state.rack === 'west-208', null, { timeout: 15000 });
  await still(p);
  assert.equal(await hash(p), '#rack:west-208/in');
  await p.close();
});
// #song is the Song view and #map the map, from wherever one comes: a page just opened, the other of the two, or a room over either
await test('song and map', async () => {
  const view = p => p.evaluate(() => [S88Surface.app.shell.effective.replace(/^.*:/, ''), !!S88Surface.room].join());
  const p = await open('song'), song = await view(p);
  await go(p, 'map');
  await p.waitForFunction(() => S88Surface.app.shell.effective.endsWith('map'));
  const map = await view(p);
  assert.notEqual(song, map);
  for (const [from, to] of [['map', 'song'], ['song', 'map'], ['map', 'map'], ['song', 'song']]) for (const room of ['', 'lab:drone', 'manual.acid']) {
    await go(p, from);
    await still(p);
    if (room) {
      await p.evaluate(id => S88Surface.page.enter(id), room);
      await p.waitForFunction(() => S88Surface.app.state.open.length && !/^#(map|song)$/.test(location.hash), null, { timeout: 15000 })
        .catch(async () => assert.fail(`${room} over #${from}: ${await hash(p)}`));
    }
    await go(p, to);
    await still(p);
    assert.equal(await view(p), to === 'map' ? map : song, `#${to} from ${room || 'nothing'} over #${from}`);
    assert.equal(await hash(p), '#' + to);
    assert.equal(await p.locator('#daw iframe').count(), 0, 'the room is closed');
  }
  await p.close();
});
// The browser changes an address first and says so a moment later. Whatever the page does every moment is done just then
await test('a link that is followed is never undone', async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await p.addInitScript(() => {
    const every = window.setInterval;
    window.often = [];
    window.setInterval = (f, ms, ...rest) => {
      if (ms <= 250) window.often.push(f);
      return every(f, ms, ...rest);
    };
  });
  await p.goto(home('#t1.sound'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.evaluate(() => addEventListener('popstate', () => window.often.forEach(f => f())));
  for (const to of ['t2.notes', 't3.notes', 't1.notes']) {
    // (a hand has gone somewhere, so the address is the page's to write)
    await p.getByRole('tab', { name: 'Mix', exact: true }).click();
    await p.waitForFunction(() => /mix/.test(location.hash));
    await still(p);
    await p.evaluate(to => { location.hash = '#' + to; }, to);
    await p.waitForFunction(id => S88Surface.app.state.open.some(q => q.id === id), to, { timeout: 5000 })
      .catch(() => assert.fail(to + ' was not gone to'));
  }
  await p.close();
});
assert.deepEqual(errors, []);
await browser.close();
process.exit();
