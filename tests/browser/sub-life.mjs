// A LIFE SUB in the note editor: chosen in its strip, drawn by hand and by keyboard, its rule and first picture picked by
// looking, seen to grow while it plays and to begin again, sent from LifeLab, kept as notes (ui/kit/life.js).
// SHOTS=folder keeps pictures.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']}), errors = [], shots = process.env.SHOTS;
const open = async phone => {
  const c = await b.newContext(phone ? {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true} : {viewport: {width: 1280, height: 800}}), p = await c.newPage(); p.setDefaultTimeout(20000);
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /kit |SPL/.test(m.text())) errors.push(m.text()); });
  await p.goto(studio('#/?over=notes/3/2/1')); await p.waitForSelector('#ne-grid');
  await p.evaluate(() => { const e = S88SplHome.ui.editor, at = ['tracks', e.track, 'patterns', e.pat]; S88Doc.dispatch([S88Ops.set([...at, 'notes'], []), S88Ops.set([...at, 'subs'], [{s: 0, len: 16, lo: 40, hi: 55, sel: 0, vars: [{rep: 1, notes: []}]}])]); });
  await p.waitForSelector('.ne-subs-dock'); await p.waitForTimeout(500); return p;
};
const at = p => p.evaluate(() => { const e = S88SplHome.ui.editor, q = S88.song.tracks[e.track].patterns[e.pat]; return {u: (q.subs || [])[0], notes: q.notes, ok: [...S88Schema.validate(S88.song)], keys: q.subs ? S88SubLife.grid(S88.song, false, q.subs[0]).keys : []}; });
const shot = async (p, name) => { if (shots) await p.screenshot({path: shots + '/' + name + '.png'}); };
const life = async p => { await p.locator('.ne-subs-dock').getByRole('radio', {name: 'LIFE', exact: true}).click(); await p.waitForSelector('.ne-life .lf-board'); await p.waitForTimeout(250); };
const fold = async (p, i) => { await p.locator('.lf-pop > summary').nth(i).click(); await p.waitForTimeout(250); };
try {
  let p = await open(); await life(p); let x = await at(p); assert.equal(x.u.type, 'LIFE'); assert.deepEqual(x.ok, []);
  const box = await p.locator('.ne-life .lf-board').boundingBox(), xy = (c, r) => [box.x + (c + .5) * box.width / 16, box.y + (55 - x.keys[r] + .5) * box.height / 16];
  // drawn: a stroke makes cells, the same stroke takes them away; and by keyboard, where the hand was
  const was = x.u.life.cells; await p.mouse.move(...xy(12, 1)); await p.mouse.down(); await p.mouse.move(...xy(14, 1), {steps: 6}); await p.mouse.up(); await p.waitForTimeout(150);
  assert.deepEqual((await at(p)).u.life.cells.filter(v => !was.includes(v)), [12 + 256, 13 + 256, 14 + 256]);
  await p.mouse.move(...xy(12, 1)); await p.mouse.down(); await p.mouse.move(...xy(14, 1), {steps: 6}); await p.mouse.up(); await p.waitForTimeout(150); assert.deepEqual((await at(p)).u.life.cells, was);
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('Space'); await p.waitForTimeout(150); assert((await at(p)).u.life.cells.includes(12 + 512), 'by keyboard'); assert.equal(await p.evaluate(() => document.activeElement.className), 'lf-board', 'the focus stays');
  // a rule by looking, one's own, a first picture
  await fold(p, 0); assert.equal(await p.locator('.lf-rules .lab-pick-btn canvas').count(), 17, 'each rule a picture'); await shot(p, 'life-rules');
  await p.getByRole('radio', {name: 'FADES', exact: true}).click(); await p.getByRole('radio', {name: "BRIAN'S BRAIN"}).click(); await p.waitForTimeout(150); assert.equal((await at(p)).u.life.rule, 'B2/S/C3');
  await p.getByRole('radio', {name: 'YOURS', exact: true}).click(); await p.getByRole('button', {name: 'Stays with 3'}).click(); await p.waitForTimeout(150); assert.equal((await at(p)).u.life.rule, 'B2/S3/C3');
  await p.keyboard.press('Escape'); await fold(p, 1); await p.getByRole('button', {name: 'ACORN', exact: true}).click(); await p.waitForTimeout(150); assert.equal((await at(p)).u.life.cells.length, 7);
  await p.getByRole('button', {name: 'RANDOM', exact: true}).click(); await p.waitForTimeout(150); assert.equal((await at(p)).u.life.cells, undefined); await p.keyboard.press('Escape');
  // it plays: the pictures go by one after another, the same again after a stop
  const go = async () => { await p.evaluate(() => S88.locate(3)); await p.evaluate(() => { window.seen = []; window.eye = setInterval(() => { const t = document.querySelector('.lf-num').textContent; const k = S88.trackState[1]; if (S88.transport.playing && S88.playSteps[1] > 4 && k.before + k.pass > 0 && seen.at(-1) !== t) seen.push(t); }, 40); });
    await p.locator('.ne-head').getByText('PLAY').click(); await p.waitForFunction(() => window.seen.length >= 2, null, {timeout: 30000}); const l = await p.evaluate(() => { clearInterval(window.eye); return window.seen.slice(0, 2); }); await shot(p, 'life-plays'); await p.locator('.ne-head').getByText('STOP').click(); await p.waitForTimeout(300); return l; };
  const one = await go(); assert.equal(Number(one[1].match(/\d+/)) - Number(one[0].match(/\d+/)), 1, one.join()); assert.deepEqual(await go(), one, 'the same after a stop');
  // kept as notes; undone; and the variants are where they were
  await p.getByRole('button', {name: 'The next picture'}).click(); await p.getByRole('button', {name: 'KEEP NOTES'}).click(); await p.waitForTimeout(250); x = await at(p); assert.equal(x.u, undefined); assert(x.notes.length > 0);
  await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(250); assert.equal((await at(p)).u.type, 'LIFE'); await p.context().close();
  // a phone: every control inside the page, a tap makes a cell
  p = await open(true); await life(p); x = await at(p); const n = x.u.life.cells.length, q = await p.locator('.ne-life .lf-board').boundingBox(); await p.touchscreen.tap(q.x + 1.5 * q.width / 16, q.y + (55 - x.keys[5] + .5) * q.height / 16); await p.waitForTimeout(250); assert.equal(Math.abs((await at(p)).u.life.cells.length - n), 1, 'a tap');
  await shot(p, 'life-phone'); for (const i of [0, 1, 2, 3]) { await fold(p, i); const out = await p.evaluate(() => [...document.querySelectorAll('.ne-subs-dock *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className)); assert.deepEqual(out, []); await shot(p, 'life-phone-' + i); await p.keyboard.press('Escape'); }
  // from LifeLab into the box, and as a pattern of its own
  await p.context().close(); p = await open(); await p.goto(studio('#/open/lab/life')); await p.waitForSelector('.lf-lab'); await p.getByRole('radio', {name: 'ANTS', exact: true}).click(); await p.getByRole('radio', {name: 'SPIRAL'}).click(); await p.getByText('KEEP AS SUB').click(); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => S88.song.tracks.flatMap(t => t.patterns).filter(q => q.name === 'SPIRAL' && q.subs[0].type === 'LIFE' && /^TUR/.test(q.subs[0].life.rule)).length), 1); await shot(p, 'life-kept');
  assert.deepEqual(errors, []); console.log('sub-life: ok');
} finally { await b.close(); }
