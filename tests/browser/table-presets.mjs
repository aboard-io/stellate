// THE PRESETS LOOKED AT (docs/ROOM-PLAN.md, "Testing through the graph", 6). Until each has a camera of its own, it is the Table's own view of the whole
// room, while the song plays. Checked are facts: everything is in the picture, it is neither black nor burnt out, and it moves when a machine is in it.
// With SHOTS a contact sheet is made, for people to look at: SHOTS/presets.png.
//   JOBS=1 ONLY='block|march' SHOTS=folder node tests/browser/run.mjs table-presets
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
import { list } from '../room/scripts.mjs';

const W = 760, H = 700, errors = [], wrong = [], shown = [], todo = list().filter(p => new RegExp(process.env.ONLY || '').test(p.id)), launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const worker = async () => {
  const browser = await launch(), p = await room(browser, 'lab:table', { errors, viewport: { width: W, height: H }, deviceScaleFactor: process.env.SHOTS ? 1 : 0.5 });
  /** two pictures: how bright, how even, how much of it burnt out, and how much differs from the one to the other */
  const facts = (...two) => p.evaluate(async l => { const of = async b => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = new OffscreenCanvas(190, 150), g = c.getContext('2d'); g.drawImage(i, 0, 0, 190, 150); const d = g.getImageData(0, 0, 190, 150).data, o = []; for (let k = 0; k < d.length; k += 4) o.push((d[k] + d[k + 1] + d[k + 2]) / 765); return o; }; const [a, b] = await Promise.all(l.map(of)), n = a.length, mid = a.reduce((x, y) => x + y) / n; return { mid, even: Math.sqrt(a.reduce((s, v) => s + (v - mid) ** 2, 0) / n), burnt: a.filter(v => v > 0.985).length / n, moved: a.filter((v, i) => Math.abs(v - b[i]) > 0.03).length / n }; }, two.map(b => b.toString('base64')));
  let before = null;
  for (let q; (q = todo.shift());) {
    const say = t => wrong.push(`${q.id}: ${t}`), r = await p.evaluate(async src => { const r = await S88Spl.run(src, S88App.splHost, undefined); return { ok: r.ok, error: r.error }; }, q.src); if (!r.ok) { say(r.error); continue; }
    await p.page.waitForTimeout(1500); await p.evaluate(() => { document.querySelector('.tb').scrollIntoView(); S88Table.page.choose('', true); S88Table.page.room.state.shown = false; S88Table.page.room.all(true); }); await p.page.waitForTimeout(1600);
    const away = await p.evaluate(() => { const { room: R } = S88Table.page, r = document.querySelector('.tb canvas').getBoundingClientRect(); return S88App.tabletop().things.filter(t => { const m = R.middle('g' + t.slot), a = m && R.at(m); return !a || a[0] < 0 || a[1] < 0 || a[0] > r.width || a[1] > r.height; }).map(t => t.kind); }); if (away.length) say(`not in the picture: ${away.join(', ')}`);
    await p.evaluate(() => S88C.exec('transport.play')); await p.page.waitForTimeout(700); const box = p.locator('.tb canvas').first(); let one = await box.screenshot({ type: 'png' });
    // (a drum is built when it is first drawn, and the last picture stays until then)
    for (let k = 0; before && k < 8 && (await facts(before, one)).moved < 0.05; ++k) { if (k === 7) say('the picture is still that of the one before'); await p.page.waitForTimeout(800); one = await box.screenshot({ type: 'png' }); } before = one; await p.page.waitForTimeout(500); const two = await box.screenshot({ type: 'png' }); await p.evaluate(() => S88C.exec('transport.stop'));
    const f = await facts(one, two);
    if (f.mid < 0.03 || f.even < 0.015) say(`there is nothing to see: ${f.mid.toFixed(3)} bright, ${f.even.toFixed(3)} apart`); if (f.burnt > 0.1) say(`${Math.round(f.burnt * 100)} % of it is burnt out`); if (f.moved < 0.0003) say('nothing in it moves');
    shown.push({ ...q, png: one.toString('base64'), f }); console.log(`${q.id}\tbright ${f.mid.toFixed(2)}\tapart ${f.even.toFixed(2)}\tmoves ${(f.moved * 100).toFixed(2)} %`);
  }
  await browser.close();
};
await Promise.all(Array.from({ length: Math.min(+process.env.JOBS || 3, todo.length) }, worker));
if (process.env.SHOTS && shown.length) {
  await mkdir(process.env.SHOTS, { recursive: true }); const browser = await launch(), p = await browser.newPage({ viewport: { width: 1500, height: 900 } }); shown.sort((a, b) => (a.id < b.id ? -1 : 1));
  await p.setContent(`<body style="margin:16px;background:#161616;color:#ddd;font:13px sans-serif;display:grid;grid-template-columns:repeat(5,1fr);gap:12px">${shown.map(q => `<div><img style="width:100%" src="data:image/png;base64,${q.png}"><b>${q.title}</b><br>${q.about}</div>`).join('')}`); await writeFile(join(process.env.SHOTS, 'presets.png'), await p.screenshot({ fullPage: true })); await browser.close();
}
assert.deepEqual([...wrong, ...new Set(errors)], []); console.log('ok');
