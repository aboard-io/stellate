// node tests/browser/run.mjs mortar     PICTURES=folder keeps what it looks like
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [], KIND = 0, DRIVE = 1, ATTACK = 2, SUSTAIN = 3, UNDER = 6, NOTE = 7, RING = 9;
async function page(name, viewport, touch) {
  const p = await browser.newPage({ viewport, hasTouch: touch, deviceScaleFactor: process.env.PICTURES ? 2 : 1 });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home(''));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(() => {
    const M = window.S88, t = M.song.tracks.findIndex(x => x.mode === 0), C = window.S88C, step = 64 / 48000;
    while (M.song.tracks[t].inserts?.length) if (C.exec('insert.remove', { t, slot: 0 }) === false) break;
    C.exec('insert.add', { t, type: 'MORTAR' });
    // a kick each 0.7 s with a hat between, its front higher and its rest lower going out, and the low note from 25 ms on
    M.watch = (place, kind, on) => { let n = 0; const c = setInterval(() => { if (kind === 'gain') return on({ live: !window.dead, at: n++ * step * 8, gr: new Float32Array(25).fill(-6) }); const k = 25, d = { live: !window.dead, at: n * step * 8, in: new Float32Array(k), out: new Float32Array(k), key: new Float32Array(k) };
      for (let i = 0; i < k; ++i, ++n) { const s = (n * step) % 0.7, a = 0.5 * Math.exp(-s / 0.09) + 0.05 * (s > .35) * Math.exp(-(s - .35) / 0.02) + 0.0004, z = v => 20 * Math.log10(v); d.in[i] = z(a); d.out[i] = z(Math.min(0.9, a * (0.65 + 0.8 * Math.exp(-s / 0.03)))); d.key[i] = z((s > .025) * 0.36 * Math.exp(-s / 0.14) + 1e-9); } on(d); }, 33); return () => clearInterval(c); };
    const g = window.S88Surface.page.g; Object.assign(g.U, { t, tab: 'effects', shut: false }); g.paint();
    return t;
  });
  const key = k => p.locator('[data-k="tracks.' + t + '.inserts.0.' + k + '"]').first(), pic = k => p.locator('.ff [data-k="pic.tracks.' + t + '.inserts.0.' + k + '"]').first();
  const settings = () => p.evaluate(t => window.S88.song.tracks[t].inserts[0].p.slice(), t), undo = () => p.evaluate(() => window.S88Doc.undo());
  const preset = n => p.evaluate(([t, n]) => { const x = window.S88.song.tracks[t].inserts[0], s = window.S88D.effectSheet(x, window.S88.song), q = s.presets.find(z => z.name === n); s.params.forEach((z, k) => window.S88C.exec('insert.param', { t, slot: 0, k, value: q.values[k] ?? z.def })); window.S88Surface.page.g.paint(); }, [t, n]);
  await key('open').click(); await pic('ATTACK').waitFor();
  return { p, key, pic, settings, undo, preset };
}
async function drag(p, e, dx, dy) {
  await e.scrollIntoViewIfNeeded(); const r = await e.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 6 }); await p.mouse.up();
}
try {
  await Promise.all([['desk', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]].map(async ([name, size, touch]) => {
    const { p, key, pic, settings, undo, preset } = await page(name, size, touch), start = await settings();
    // each handle moves its own setting, the way it is dragged, and one gesture is one Undo
    const only = (now, k) => assert.deepEqual(now.map((v, i) => (i === k ? 0 : v)), start.map((v, i) => (i === k ? 0 : v)));
    for (const [id, k, dx, dy, up] of [['ATTACK', ATTACK, 0, -24, 1], ['ATTACK', ATTACK, 0, 24, -1], ['SUSTAIN', SUSTAIN, 0, -24, 1], ['SUSTAIN', SUSTAIN, 0, 24, -1], ['UNDER', UNDER, 0, 24, 1]]) {
      await drag(p, pic(id), dx, dy); const now = await settings(); assert((now[k] - start[k]) * up > 2, `${id}: ${start[k]} to ${now[k]}`); only(now, k); await undo(); assert.deepEqual(await settings(), start);
    }
    assert.equal(await pic('RING').isVisible(), false); // (no note, so no end of one)
    await preset('Trap low end'); await pic('RING').waitFor(); const trap = await settings(); await drag(p, pic('RING'), -40, 0); assert((await settings())[RING] < trap[RING] - 2);
    if (touch) { const r = await p.locator('.fs-mortar .fs-grip:visible').evaluateAll(es => es.map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })); assert.equal(r.length, 4); for (let i = 0; i < 4; ++i) for (let j = 0; j < i; ++j) assert(Math.max(Math.abs(r[i][0] - r[j][0]), Math.abs(r[i][1] - r[j][1])) >= 44, JSON.stringify(r)); }
    // by the keys too, each a slider with a name and a value
    for (const id of ['ATTACK', 'SUSTAIN', 'UNDER', 'RING']) { const e = pic(id); await e.focus(); assert(await e.getAttribute('aria-label') && await e.getAttribute('aria-valuetext'), id); const was = (await settings()).join(); await e.press('ArrowUp'); assert.notEqual((await settings()).join(), was, id); }
    // what can be dragged is blue, and nothing else on the picture is
    const blue = await p.evaluate(() => getComputedStyle(document.querySelector('.fs-mortar .fs-grip i')).borderTopColor);
    assert.deepEqual(await p.locator('.fs-mortar .fs-art *').evaluateAll((es, blue) => es.filter(e => [getComputedStyle(e).fill, getComputedStyle(e).stroke].includes(blue)).length, blue), 0); assert.match(blue, /29, 91, 255/);
    // what the engine says, drawn: in, out, and the note under them; and the settings alone when it says nothing
    await p.locator('.ff .fs-mortar[data-word="live"]').waitFor(); await p.waitForTimeout(900);
    // live, the picture is the hit alone: none that is only reckoned, and none before it. Each dot has its name
    assert.equal(await p.locator('.ff .fs-mortar .fs-rule').count(), 0); 
    await p.waitForFunction(() => document.querySelectorAll('.ff .fs-mortar .mo-own').length >= 1, null, { timeout: 5000 });
    await preset('Rumble under techno'); await p.locator('.ff .fs-mortar .mo-took').waitFor();
    // the note that sounds is named: G1 in the key of D is D1
    { const [says, is] = await p.evaluate(() => { const M = window.S88, s = M.song, n = 31, d = (((s.key || 0) - n) % 12 + 12) % 12; return [document.querySelector('.ff .fs-mortar .mo-note').textContent, M.noteName(n + (d > 6 ? d - 12 : d))]; }); assert.equal(says, is); }
    // the setting says both, the picture has its scale, and the glue its number
    assert.match(await key('p.' + NOTE).evaluate(e => e.getAttribute('aria-valuetext') + ' ' + e.textContent), /G1 \u2192 D1/);
    assert.deepEqual(await p.locator('.ff .fs-mortar .mo-high').allTextContents(), ['0 dB', '\u221212', '\u221224', '100%']); assert.match(await p.locator('.ff .fs-mortar .mo-less').textContent(), /^\u22126\.0 dB$/);
    // which line is which, and what the glue takes: half of its 12 dB. The points stand on the settings' own line, and no line falls as a wall
    assert.deepEqual((await p.locator('.ff .fs-mortar .fs-art text').allTextContents()).filter(t => ['In', 'Out', 'Glue'].includes(t)), ['In', 'Out', 'Glue']);
    assert(Math.abs(await p.locator('.ff .fs-mortar .mo-took').getAttribute('width') - 24) < 4);
    const off = await p.evaluate(() => { const pic = document.querySelector('.ff .fs-mortar'), own = [...pic.querySelectorAll('.mo-own')], z = pic.querySelector('.fs-art').getBoundingClientRect(); return ['ATTACK', 'SUSTAIN', 'UNDER'].map(id => { const r = pic.querySelector(`[data-k$=".${id}"]`).getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return Math.min(...own.map(e => { let d = 1e9; for (let i = 0, n = e.getTotalLength(); i <= n; i += 1) { const q = e.getPointAtLength(i).matrixTransform(e.getScreenCTM()); d = Math.min(d, Math.hypot(q.x - x, q.y - y)); } return d; })); }); });
    assert(off.every(d => d < 4), `the points stand off their line by ${off}`);
    const wall = await p.evaluate(() => Math.max(...['.fs-in', '.fs-out:not(.thin)'].map(c => { const q = document.querySelector('.ff .fs-mortar g ' + c).getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map(z => z.split(' ').map(Number)); return Math.max(...q.slice(1).map((z, i) => (z[1] - q[i][1]) - 3 * (z[0] - q[i][0]))); }))); assert(wall < 12, `the picture falls as a wall of ${wall}`);
    assert.deepEqual((await p.locator('.ff .fs-mortar .mo-name').allTextContents()).sort(), ['Attack', 'Ring', 'Sustain', 'Under']);
    // the hat between two kicks is no part of the kick: the line of what came in only goes down
    const rises = await p.evaluate(() => { const y = document.querySelector('.ff .fs-mortar g .fs-in').getAttribute('d').match(/ [\d.]+/g).map(Number); return Math.max(...y.map((v, i) => (i ? y[i - 1] - v : 0))); }); assert(rises < 12, `the picture rises by ${rises}`);
    // the end of the note is held where it ends, on the line; and with Listen on nothing else says that it sounds
    assert(await p.evaluate(() => { const r = document.querySelector('.ff .fs-mortar [data-k$=".RING"]').getBoundingClientRect(), f = document.querySelector('.ff .fs-mortar .fs-floor').getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - f.top) < 2; }));
    const word = p.locator('.ff .ff-word'), listen = key('listen'); assert.equal(await word.isVisible(), true);
    await p.evaluate(() => { const M = window.S88, call = M.call.bind(M); M.call = (n, ...a) => (n === 'insertListen' ? true : call(n, ...a)); });
    await listen.click(); assert.equal(await listen.getAttribute('aria-pressed'), 'true'); assert.equal(await word.isVisible(), false); await listen.click(); assert.equal(await word.isVisible(), true);
    // a desk shows every setting at once; on both they stand in the order of the sound
    const tops = await p.locator('.mo-parts section').evaluateAll(es => es.map(e => [e.getAttribute('aria-label'), e.getBoundingClientRect().top, e.getBoundingClientRect().bottom]));
    assert.deepEqual([...tops].sort((a, b) => a[1] - b[1] || 0).map(z => z[0]), ['Drive', 'Punch', 'Top', 'Low note', 'Glue', 'Output']); if (!touch) assert(tops.every(z => z[2] <= size.height), JSON.stringify(tops));
    assert(await p.locator('.fs-mortar .fs-in').count() >= 1 && await p.locator('.fs-mortar .fs-does.strong').count() >= 1);
    if (process.env.PICTURES) { await preset('Rumble under techno'); await p.mouse.move(5, 5); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(1500); await p.screenshot({ path: `${process.env.PICTURES}/mortar-${name}.jpg`, quality: 60, type: 'jpeg' }); }
    await p.evaluate(() => { window.dead = true; }); await p.locator('.ff .fs-mortar[data-word="settings"]').waitFor();
    // every setting is there, in the order of the sound; big enough for a finger, and nothing hangs over the side
    const ids = await p.locator('.mo-parts [data-k*=".inserts.0."]').evaluateAll(es => [...new Set(es.map(e => (/\.inserts\.0\.(p\.\d+|mix)/.exec(e.dataset.k) || [])[1]).filter(Boolean))]);
    assert.deepEqual(ids, [...Array(13).keys()].map(k => 'p.' + k).concat('mix'));
    const small = await p.locator('.fs-mortar .fs-grip:visible' + (touch ? ', .mo-parts [role=slider]:visible, .mo-parts button:visible' : '')).evaluateAll((es, least) => es.map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.width < least || r.height < least).map(([k, r]) => [k, r.width, r.height]), touch ? 44 : 30);
    assert.deepEqual(small, []); assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    const cut = await p.locator('.mo-parts *').evaluateAll(es => es.filter(e => e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis').map(e => e.textContent)); assert.deepEqual(cut, []); // (every name whole)
    const kind = key('p.' + KIND + ':50'); await kind.scrollIntoViewIfNeeded(); await kind.click(); assert.equal((await settings())[KIND], 50);
    assert.match(await key('p.' + NOTE).getAttribute('aria-valuetext') || '', /^[A-G]#?\d( \u2192 [A-G]#?\d)?$/); assert.match(await key('p.' + DRIVE).getAttribute('aria-valuetext') || '', /dB$/);
    if (touch) { await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(200); assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1)); }
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
