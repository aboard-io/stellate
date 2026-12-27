// CAMSHAFT's face as a hand has it: steps drawn on the chosen lane with one stroke, its other ways, a lane's end, a pattern taken
// for one lane, on a desk and on a phone.
//   node tests/browser/run.mjs camshaft     PICTURES=folder keeps what it looks like
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
async function page(viewport, touch) {
  const p = await browser.newPage({ viewport, hasTouch: touch, deviceScaleFactor: process.env.PICTURES ? 2 : 1 });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home(''));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(() => {
    const t = window.S88.song.tracks.findIndex(x => x.mode === 0), C = window.S88C;
    while (window.S88.song.tracks[t].inserts?.length) if (C.exec('insert.remove', { t, slot: 0 }) === false) break;
    C.exec('insert.add', { t, type: 'CAMSHAFT' });
    const g = window.S88Surface.page.g, M = window.S88;
    M.watch = (place, kind, receive) => { const d = { live: true, in: new Float32Array(16).fill(-20), out: new Float32Array(16).fill(-18) }, c = setInterval(() => receive(d), 33); return () => clearInterval(c); };
    Object.assign(g.U, { t, tab: 'effects', shut: false });
    g.paint();
    return t;
  });
  const id = 'tracks.' + t + '.inserts.0.', key = k => p.locator('[data-k="' + id + k + '"]').first(), pic = k => p.locator('.ff [data-k="pic.' + id + k + '"]').first();
  await key('open').click(); await pic('step0.0').waitFor();
  return { p, t, key, pic };
}
try {
  await Promise.all([['desk', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]].map(async ([name, size, touch]) => {
    const { p, t, key, pic } = await page(size, touch);
    const keep = async what => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}-${what}.jpg`, quality: 70, type: 'jpeg' }); };
    const slot = () => p.evaluate(t => { const x = window.S88.song.tracks[t].inserts[0]; return { p: x.p.slice(), rows: window.S88.rowsOf(x) }; }, t), undo = () => p.evaluate(() => window.S88Doc.undo());
    const row = async l => (await slot()).rows[l], steps = async l => p.evaluate(([text, l]) => window.S88.readRow(text, l), [await row(l), l]), start = await slot();
    const place = async (l, k, up) => { const r = await pic('step' + l + '.' + k).boundingBox(); return [r.x + r.width / 2, r.y + r.height * (1 - up)]; };
    await keep('start');

    // one stroke over several steps, and one Undo; Escape puts it all back
    const a = await place(0, 2, 0.95), b = await place(0, 7, 0.3);
    await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 9 });
    let now = await steps(0); assert(now[2].much > now[4].much && now[4].much > now[6].much && now[7].much >= 20 && now[7].much <= 40, JSON.stringify(now.slice(0, 8)));
    await p.keyboard.press('Escape'); assert.deepEqual(await slot(), start); await p.mouse.up(); assert.deepEqual(await slot(), start);
    await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 9 }); await p.mouse.up();
    assert.notDeepEqual(await slot(), start); await undo(); assert.deepEqual(await slot(), start);
    // a tap is a step on or off
    await pic('step0.2').click(); assert.equal((await steps(0))[2].much, 0); await pic('step0.3').click(); assert((await steps(0))[3].much > 0); await undo(); await undo();
    // on the second of two held together it is the first that is meant; on a grey one, that which it repeats
    await pic('step0.5').click(); now = await steps(0); assert.deepEqual([now[4].much, now[5].much], [0, 100]); await undo();
    if (!touch) { await pic('lane1').click(); await pic('step1.9').click(); now = await steps(1); assert.deepEqual([now[1].much, now[9].much], [0, 0]); await undo(); assert.equal((await steps(1))[1].much, 60);
      await pic('step1.2').click({ button: 'right' }); assert.equal((await steps(1))[2].much, 0); await undo(); await pic('lane0').click(); assert.deepEqual(await slot(), start); }
    // by chance, tied, gliding: drawn the same way
    await pic('mode0.1').click(); await p.mouse.move(...await place(0, 6, 0.5)); await p.mouse.down(); await p.mouse.move(...await place(0, 7, 0.5), { steps: 4 }); await p.mouse.up();
    now = await steps(0); assert(now[6].likely < 65 && now[6].likely > 35 && now[6].likely === now[7].likely); await keep('chance');
    assert.equal(await pic('step0.6').textContent(), now[6].likely + '%');
    await pic('mode0.1').focus(); await p.keyboard.press('ArrowRight'); await p.locator('.ff [data-k$="mode0.2"][aria-checked=true]').waitFor(); await pic('step0.6').click(); assert((await steps(0))[6].tied);
    await pic('mode0.3').click(); await pic('step0.9').click(); assert((await steps(0))[9].glides); await pic('mode0.0').click();
    // the keys have every step
    await pic('step0.0').focus(); for (let k = 0; k < 3; ++k) await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.keyboard.press('ArrowDown'); assert.equal((await steps(0))[3].much, 75);
    assert.match(await pic('step0.3').getAttribute('aria-valuetext'), /75%/); await p.keyboard.press('Delete'); assert.equal((await steps(0))[3].much, 0);
    await p.keyboard.type('42'); assert.equal((await steps(0))[3].much, 42);
    // another lane; both ways from the middle; its length
    await pic('lane3').click(); await pic('step3.4').waitFor(); await p.mouse.move(...await place(3, 4, 0.5)); await p.mouse.down(); await p.mouse.move(...await place(3, 4, 0.88), { steps: 4 }); await p.mouse.up();
    assert((await steps(3))[4].much > 12, 'two octaves are in reach'); assert.match(await pic('step3.4').getAttribute('aria-valuetext'), /in key/); await keep('pitch');
    await key('take').click(); await p.locator('[role=menu] :text("One step later")').first().click(); assert((await steps(3))[5].much > 12 && !(await steps(3))[4].much); await undo();
    await pic('lane4').click(); await key('p.17').waitFor();
    if (!touch) { const e = await pic('end4').boundingBox(), w = (await pic('step4.0').boundingBox()).width; await p.mouse.move(e.x + 6, e.y + 40); await p.mouse.down(); await p.mouse.move(e.x + 6 + 4 * w, e.y + 40, { steps: 6 }); await p.mouse.up(); assert.equal(await p.evaluate(v => window.S88Camshaft.count(v), (await slot()).p[17]), 12); await undo(); }
    // a pattern for this lane alone, its settings with it, in one Undo
    const was = await slot(); await key('take').click(); await p.locator('[role=menu] :text("Slow tide")').first().click(); now = await slot();
    assert.equal(now.rows[4].split(' ').length, 7); assert.deepEqual(now.rows.filter((_, l) => l !== 4), was.rows.filter((_, l) => l !== 4)); assert.notEqual(now.p[17], was.p[17]); await undo(); assert.deepEqual(await slot(), was);
    // the lamp puts a lane out
    await pic('on1').click(); assert.equal((await slot()).p[7], 0); await undo();
    // what is under the finger, and what fits
    if (touch) assert.deepEqual(await p.locator('.ff .cs-lane button:visible, .ff .cs-step:visible, .ff .cs-take').evaluateAll(es => es.map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(([k, r]) => [k, r.width, r.height])), []);
    assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1) && await p.locator('.ff .fs-camshaft').evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'nothing runs off the side');
    // while it plays: the lit columns move, and nothing asks where things are
    await pic('lane0').click();
    const moved = await p.evaluate(t => new Promise(done => {
      const M = window.S88, x = M.song.tracks[t].inserts[0]; let n = 0;
      window.feed = setInterval(() => { M.status.mix ||= {}; n += 0.5; M.status.mix.insertNow = [[t, 0, 100, ...x.p, ...Array(100 - x.p.length).fill(0), Math.floor(n), n % 1, 1, .4, 0, 0, -.2, .5, 0, 0, 1, 1, .3, .3, .1, 0]]; }, 30);
      const seen = [new Set(), new Set()], html = document.querySelector('.ff .cs-art').innerHTML; let asked = 0;
      const box = Element.prototype.getBoundingClientRect, wide = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth'); Element.prototype.getBoundingClientRect = function () { if (this.closest('.fs-camshaft')) ++asked; return box.call(this); };
      const look = setInterval(() => document.querySelectorAll('.ff .cs-now').forEach((e, i) => { if (i < 2) seen[i].add(e.style.transform); }), 16);
      setTimeout(() => { clearInterval(look); Element.prototype.getBoundingClientRect = box; void wide; done([seen.map(s => s.size), asked, html === document.querySelector('.ff .cs-art').innerHTML]); }, 3000);
    }), t);
    assert(moved[0][0] > 8 && moved[0][1] === 8, 'the lanes go round, each at its own length: ' + JSON.stringify(moved)); assert.equal(moved[1], 0); assert(moved[2]); await keep('plays');
    // the presets, and the one that is on by its name
    await p.locator('.ff .ff-preset').click(); await p.locator('[role=menu] :text("Two bars up the hill")').first().click(); assert.equal((await row(1)).split(' ').length, 32); assert.match(await p.locator('.ff .ff-preset').textContent(), /Two bars/);
    await pic('lane1').click(); await keep('long'); await undo();
    // the page enlarged to twice its size: laid out again
    if (touch) { await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(200); assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1)); await keep('narrow'); }
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
