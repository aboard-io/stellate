// The lights, needles and moving pictures of the instruments show the sound that is playing (ui/kit/true-lamps.js): with the real
// engine, each stands still before it plays, moves while it sounds, is still again after Stop, and follows the level where it shows
// one. (A lamp of a sequencer or of a voice says that it is on, not how loud it is: turning the level down does not change it.)
//   node tests/browser/true-lamps.mjs [drone|quintet|lesson|west|book ...]      PICTURES=folder keeps pictures
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const only = process.argv.slice(2), errors = [], browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), context = () => browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: process.env.PICTURES ? 2 : 1 });
const part = async (name, run) => { if (only.length && !only.includes(name)) return; await run(); console.log('ok   ' + name); };
const keep = async (p, q, name) => { if (process.env.PICTURES) await p.locator(q).first().screenshot({ path: join(process.env.PICTURES, name + '.png') }); };
/** what LOOK says of the page, every 60 ms for MS */
const watch = (p, look, ms = 1500) => p.evaluate(async ([f, ms]) => { const look = eval(f), out = [], t0 = performance.now(); while (performance.now() - t0 < ms) { out.push(look()); await new Promise(r => setTimeout(r, 60)); } return out; }, ['(' + look + ')', ms]);
const kinds = list => new Set(list.map(x => JSON.stringify(x))).size, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const still = async (p, look, what) => { const l = await watch(p, look, 900); assert.equal(kinds(l), 1, what + ' stands still: ' + JSON.stringify(l.slice(0, 3)).slice(0, 300)); return l[0]; };
/** still at last: what falls is waited for */
const rests = async (p, look, what) => { for (let i = 0; i < 12; ++i) if (kinds(await watch(p, look, 500)) === 1) break; return still(p, look, what); };
const set = (p, lab, control, value) => p.evaluate(([l, c, v]) => window.S88LabStore.run(l, 'set', { control: c, value: v }), [lab, control, value]);
try {
  await part('drone', async () => {
    const p = await room(await context(), 'lab:drone', { errors }); await p.waitForSelector('.dl'); await p.evaluate(() => window.S88LabStore.run('drone', 'use', { value: 'unison' })); await p.getByRole('radio', { name: 'Clockwork', exact: true }).click(); await p.waitForFunction(() => window.S88DroneMachine.state.wheels[3].felt);
    const pic = () => { const c = document.querySelector('.dm-plate'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) | 0; return h; }, m = () => { const m = window.S88DroneMachine.state; return { high: m.high.slice(), loud: m.loud, phase: m.phase.slice(), theta: m.wheels.map(w => w.theta), bands: m.bands }; };
    await rests(p, pic, 'the machine, not yet played'); assert((await p.evaluate(m)).high.every(v => v === 0)); await keep(p, '.dm-plate', 'drone-machine-silent');
    await p.getByText('Play drone').click(); await p.waitForFunction(() => window.S88DroneMachine.state.loud > 0.1, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const on = await watch(p, m, 2000), a = on[0], b = on.at(-1); assert(kinds(await watch(p, pic, 500)) > 2, 'it moves'); assert(b.phase[0] > a.phase[0] && b.theta[0] !== a.theta[0], 'its waves and its wheels go round'); assert(b.bands && Math.max(...b.bands) > 0.01, 'the bands are measured');
    // (the four slowed alike: their phases go on as their real pitches do)
    const hz = await p.evaluate(() => window.S88DroneMachine.state.hz.slice()), gone = k => b.phase[k] - a.phase[k]; for (const k of [1, 2, 3]) if (hz[k] > 0) assert(Math.abs(gone(k) / gone(0) - hz[k] / hz[0]) < 0.02 * hz[k] / hz[0], 'voice ' + (k + 1) + ' at its own pitch: ' + gone(k) / gone(0) + ', ' + hz[k] / hz[0]);
    await keep(p, '.dm-plate', 'drone-machine-plays'); const loud = mean(on.map(x => x.loud)), was = await p.evaluate(() => window.S88DroneLab.runtime.state.level); await set(p, 'drone', 'level', Math.round(was / 5)); await p.waitForTimeout(900); const low = mean((await watch(p, m, 900)).map(x => x.loud)); assert(low < loud * 0.75, 'the level down: ' + loud + ', ' + low); await set(p, 'drone', 'level', was);
    // a voice shut off lies flat in its tube, the others go on
    await set(p, 'drone', 'voice2.mute', 1).catch(() => {}); await p.evaluate(() => { const s = window.S88DroneLab.runtime.state; if (!s.voices[1].mute) window.S88DroneMachine.state.api.push && (s.voices[1].mute = 1, window.S88DroneMachine.state.api.push()); }); await p.waitForTimeout(1200); { const h = (await p.evaluate(m)).high; assert(h[1] < 0.03 && h[0] > 0.05, 'voice 2 off: ' + h); }
    // less motion: the plate changes at most twice or three times a second, its wheels stand, and its lines are still the sound's
    await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForTimeout(700); { const l = await watch(p, m, 1500); assert.equal(kinds(l.map(x => x.phase)), 1, 'nothing goes round'); assert(l.at(-1).loud > 0.05, 'and the reading is right'); } await p.page.emulateMedia({ reducedMotion: 'no-preference' });
    await p.getByText('Stop drone').click(); await p.waitForTimeout(1200); await rests(p, pic, 'the machine, stopped'); assert((await p.evaluate(m)).high.every(v => v === 0));
    await p.getByRole('radio', { name: 'Panel', exact: true }).click(); await p.waitForTimeout(800); await rests(p, () => [...document.querySelectorAll('.dl canvas')].map(c => { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) | 0; return h; } catch { return 0; } }), 'the panel, stopped');
    // and nothing is drawn: a stopped drone costs no picture, as a panel and as a machine, until something is changed
    const drawn = ms => p.evaluate(async ms => { const C = CanvasRenderingContext2D.prototype, keep = C.fillRect, set = C.setTransform; let n = 0; C.fillRect = function (...a) { ++n; return keep.apply(this, a); }; C.setTransform = function (...a) { ++n; return set.apply(this, a); }; await new Promise(r => setTimeout(r, ms)); C.fillRect = keep; C.setTransform = set; return n; }, ms);
    for (const view of ['Panel', 'Clockwork']) { await p.getByRole('radio', { name: view, exact: true }).click(); await p.waitForTimeout(2500); assert.equal(await drawn(1000), 0, view + ', stopped, draws nothing'); const n = drawn(1000); await set(p, 'drone', 'space', view === 'Panel' ? 77 : 23); assert(await n > 0, view + ' shows a change'); }
    await p.page.close();
  });
  await part('quintet', async () => {
    const p = await room(await context(), 'rack:quintet', { errors }); await p.waitForFunction(() => document.querySelector('[data-cl-voice-lamp]') && !window.S88RackStudio.state.busy); await p.waitForTimeout(800);
    const lit = () => [...document.querySelectorAll('[data-cl-voice-lamp]')].map(e => +e.classList.contains('is-lit')), count = l => l.reduce((a, b) => a + b, 0); assert.equal(count(await still(p, lit, 'its jewels')), 0);
    const t = await p.evaluate(() => window.S88RackStudio.state.track); await p.evaluate(t => { for (const n of [48, 55, 60]) window.S88.noteOn(t, n, 100); }, t); await p.waitForTimeout(600); assert.equal(count(await p.evaluate(lit)), 3, 'three keys, three jewels'); await keep(p, '.cl-body, .rk-page', 'quintet');
    assert.deepEqual(await p.evaluate(lit), await p.evaluate(t => [0, 1, 2, 3, 4].map(i => +(window.S88.activity[t][i] >= 0.14)), t), 'the ones that the engine says');
    await p.evaluate(t => { for (const n of [48, 55, 60]) window.S88.noteOff(t, n); }, t); await p.waitForFunction(() => !document.querySelector('[data-cl-voice-lamp].is-lit'), null, { timeout: 15000 }); await p.page.close();
  });
  await part('lesson', async () => {
    const p = await room(await context(), 'studio:west-200', { errors }); await p.waitForFunction(() => window.S88LessonRoom.open === 'west-200' && document.querySelector('.lr-body') && window.S88LessonRoom.kernel.S88.libraryLoaded, null, { timeout: 60000 });
    const lit = () => [...document.querySelectorAll('.lrk .rkf-lamp')].map(e => Math.round(+e.style.getPropertyValue('--v') * 12) || 0); await p.waitForSelector('.lrk .rkf-lamp');
    // each step's cables put in by the keyboard, until one of its lamps follows the patch
    const cables = async () => { const list = await p.evaluate(() => { const w = window.S88LessonRoom.kernel, rack = window.S88Racks.rackOf(w.S88App.roomRack()), c = (w.S88App.roomStep() || {}).check || {}, jack = (name, dir) => { for (const m of rack.modules) for (const j of m.jacks) if (j.dir === dir && m.name + ' ' + j.name === name) return `.lrk [data-rk-jack="${dir}|${j.node}|${j.port}"]`; }; return (c.all || [c]).filter(q => q.cable).flatMap(q => [jack(q.cable[0], 'out'), jack(q.cable[1], 'in')]); }); for (const end of list) { await p.locator(end).focus(); await p.keyboard.press('Enter'); } return list.length; };
    let seen = 0; for (let i = 0; i < 8 && !seen; ++i) { await cables(); await p.waitForTimeout(1500); seen = kinds(await watch(p, lit, 1500)) > 2 ? 1 : 0; }
    assert(seen, 'its lamps go with the patch'); await keep(p, '.lrk', 'lesson'); await p.evaluate(() => { const K = window.S88LessonRoom.kernel; K.S88.call('stop'); }); await p.waitForTimeout(2500);
    { /* (a MODE lamp says how a switch stands) */ await rests(p, lit, 'its lamps, stopped'); const left = await p.evaluate(() => [...document.querySelectorAll('.lrk .rkf-lamp.is-lit:not(.is-mode)')].map(e => e.outerHTML.slice(0, 200))); assert.deepEqual(left, [], 'dark after Stop'); } await p.page.close();
  });
  await part('west', async () => {
    const p = await room(await context(), 'lab:west-distributor', { errors }); await p.waitForSelector('.wd-svg'); await p.waitForTimeout(500);
    const look = () => { const r = window.S88WestDistributor.runtime.rt; return { vu: +r.vu.toFixed(2), volts: r.volts.flat(), lpg: r.lpg.slice(), out: r.outLevel.slice(), leads: r.leadVolt.slice(), fast: r.fast.slice(), hand: r.hand.map(h => h && [h.x, h.y]) }; };
    const idle = await still(p, look, 'the Distributor, off'); assert(idle.vu === 0 && [...idle.volts, ...idle.lpg, ...idle.out].every(v => v === 0)); await keep(p, '.paper', 'west-off');
    for (let c = 1; c <= 4; ++c) await set(p, 'west', 'rate' + c, 0.05); await p.locator('.paper-bar [data-wd-btn=power]').click(); await p.waitForFunction(() => window.S88RackPlayer.of('west').on && window.S88WestDistributor.runtime.rt.vu > 0.02, null, { timeout: 60000 });
    const at48 = await p.evaluate(look); assert(!at48.fast.some(Boolean), 'the dials turn at their own rate, whatever the note'); await keep(p, '.paper', 'west-c3');
    await p.evaluate(() => window.S88C.exec('west.note', { value: 24 })); await p.waitForTimeout(700); const on = await watch(p, look, 2500); assert(!on[0].fast.some(Boolean)); assert(kinds(on.map(x => x.hand)) > 20 && kinds(on.map(x => x.leads)) > 20, 'an octave or two down they are seen to turn'); assert(kinds(on.map(x => x.vu)) > 5, 'the needle moves'); await keep(p, '.paper', 'west-c1');
    const loud = mean(on.map(x => x.vu)); await set(p, 'west', 'master', 0.1); await p.waitForTimeout(1200); const low = mean((await watch(p, look, 1500)).map(x => x.vu)); assert(low < loud * 0.6, 'the master down: ' + loud + ', ' + low);
    await p.locator('.paper-bar [data-wd-btn=power]').click(); await p.waitForFunction(() => window.S88WestDistributor.runtime.rt.vu === 0, null, { timeout: 20000 }); const off = await rests(p, look, 'the Distributor, switched off'); assert(off.vu < 1e-6 && [...off.volts, ...off.lpg, ...off.out].every(v => v === 0)); await p.page.close();
  });
  await part('book', async () => {
    const p = await room(await context(), 'lab:synthbook', { errors }); await p.waitForSelector('.bk-card');
    const go = async id => { // (a record of the book, and the synthesizer itself under it)
      await p.evaluate(id => window.S88C.exec('synthbook.record', { value: 'page:' + id, stay: true }), id);
      await p.locator('.bk-sketch').click(); await p.waitForSelector('.paper'); await p.waitForTimeout(400);
    };
    await go('theremin'); const look = () => { const r = window.S88Synthbook.runtime, n = document.querySelector('[data-sb-plot="vu"]'), s = document.querySelector('[data-sb-plot="scope"]'); return { vu: +r.vu.toFixed(2), x: n && (+n.getAttribute('x2')).toFixed(1), d: s && s.getAttribute('d') }; };
    assert.equal((await still(p, look, 'the page, off')).vu, 0); { const k = await p.locator('[data-sb-knob]').first().boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.mouse.move(k.x + k.width / 2, k.y - 10, { steps: 4 }); assert.equal((await p.evaluate(look)).vu, 0, 'a knob turned in silence moves no needle'); await p.mouse.up(); }
    await p.locator('[data-sb-act=power]').click(); await p.waitForFunction(() => window.S88RackPlayer.of('synthbook').step > 1, null, { timeout: 60000 }); const on = await watch(p, look, 3000); assert(kinds(on.map(x => x.vu)) > 3 && kinds(on.map(x => x.d)) > 5, 'needle and scope move: ' + on.map(x => x.vu)); await keep(p, '.paper', 'synthbook');
    const loud = mean(on.map(x => x.vu)), vol = await p.evaluate(() => Object.keys(window.S88LabStore.state('synthbook').sheets.theremin).find(k => /^(vol|master|level)/i.test(k)) || ''); assert(vol, 'the page has a level'); { const k = await p.locator(`[data-sb-knob="${vol}"]`).boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.mouse.move(k.x + k.width / 2, k.y + 90, { steps: 6 }); await p.mouse.up(); }
    await p.waitForTimeout(900); const low = mean((await watch(p, look, 2500)).map(x => x.vu)); assert(low < loud * 0.7, 'its level down: ' + loud + ', ' + low);
    await p.locator('[data-sb-act=power]').click(); await p.waitForTimeout(1200); assert((await rests(p, look, 'the page, off again')).vu < 1e-6);
    // the mono synth, on a track
    await go('model-d'); await p.waitForSelector('.md-svg'); const md = () => { const r = window.S88ModelD.runtime.rt; return { vu: +r.vu.toFixed(2), osc: r.oscLevels.slice(), scope: [...r.scope].map(v => +v.toFixed(4)) }; }; const off = await still(p, md, 'the mono synth, off'); assert(off.vu === 0 && off.osc.every(v => v === 0) && off.scope.every(v => v === 0));
    const key = p.locator('.md-key-white').nth(4), b = await key.boundingBox(); await p.mouse.move(b.x + 8, b.y + b.height - 20); await p.mouse.down(); await p.waitForFunction(() => window.S88ModelD.runtime.splReady && window.S88ModelD.runtime.rt.vu > 0.02, null, { timeout: 60000 }).catch(async () => { await p.mouse.up(); await p.mouse.down(); await p.waitForFunction(() => window.S88ModelD.runtime.rt.vu > 0.02, null, { timeout: 15000 }); });
    await p.waitForTimeout(600); const m1 = await watch(p, md, 1200); assert(Math.max(...m1[0].osc) > 0.2, 'its oscillators are lit'); assert(kinds(m1.map(x => x.vu)) > 1 && Math.max(...m1[5].scope) > 0.001, 'its needle and its scope show the sound'); await keep(p, '.paper', 'model-d');
    const l1 = mean(m1.map(x => x.vu)); await p.evaluate(() => { const D = window.S88ModelD, st = D.runtime.state; D.setParam(st, 'volume', 0.12); D.sync('volume', st); }); await p.waitForTimeout(900); const l2 = mean((await watch(p, md, 900)).map(x => x.vu)); assert(l2 < l1 * 0.75, 'its volume down: ' + l1 + ', ' + l2);
    await p.mouse.up(); await p.waitForTimeout(1500); if (await p.evaluate(() => window.S88ModelD.runtime.state.riff || window.S88ModelD.runtime.state.hold)) await p.locator('[data-md-action=power]').first().click(); await p.waitForTimeout(1500);
    const end = await rests(p, md, 'the mono synth, let go'); assert(end.vu < 1e-6 && end.osc.every(v => v === 0)); await p.page.close();
  });
  assert.deepEqual(errors, []); console.log('true lamps: OK');
} finally { await browser.close(); }
