// The Drone Lab as a machine (ui/drone-machine.js): every part of the plate taken by the hand moves the setting it stands for,
// pegs make the sound beat in time, the keyboard reaches the same, and a phone's page still scrolls. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';
const browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']}), home = studio('index.html'), errors = [];
const open = async o => { const c = await browser.newContext(o), p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(e.message)); await p.goto(home + '#/open/lab/drone'); await p.waitForSelector('.dl'); await p.getByRole('radio', {name: 'MACHINE', exact: true}).click(); await p.waitForFunction(() => S88DroneMachine.state.wheels[3].felt && S88.TABLE_ROM.some(x => x.name === 'VOWEL CUBE')); await p.waitForTimeout(700); return p; };
const snap = async (p, name) => { if (process.env.PICTURES) await p.locator('.dm-plate').screenshot({path: join(process.env.PICTURES, name + '.png')}); };
try {
  const p = await open({viewport: {width: 1400, height: 1100}}), st = () => p.evaluate(() => JSON.parse(JSON.stringify(S88DroneLab.runtime.state))), get = f => p.evaluate(`(${f})(S88DroneMachine.state)`);
  await p.locator('.dm-plate').evaluate(e => e.scrollIntoView({block: 'start'}));
  const at = async q => { const b = await p.locator('.dm-plate').boundingBox(), k = await get('m => m.scale'); return [b.x + q[0] * k, b.y + q[1] * k]; };
  const tap = async f => { await p.mouse.click(...await at(await get(f))); await p.waitForTimeout(120); };
  const pull = async (f, dx, dy, {steps = 6, rest = 120} = {}) => { const [x, y] = await at(await get(f)), k = await get('m => m.scale'); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx * k, y + dy * k, {steps}); if (rest) await p.waitForTimeout(rest); await p.mouse.up(); await p.waitForTimeout(500); };
  const hole = (k, i) => `m => { const w = m.wheels[${k}], v = m.api.st().voices[${k}], a = w.disc - Math.PI / 2 + ${i} / v.holes * 2 * Math.PI; return [w.x + w.ring * Math.cos(a), w.y + w.ring * Math.sin(a)]; }`;
  let s = await st(), was = s; const changed = async (what, f) => { const now = await st(); assert.notDeepEqual(f(now), f(was), what); was = now; return f(now); };

  await tap(hole(0, 2)); assert.deepEqual(await changed('a peg', x => [x.voices[0].shut, x.voices[0].pegs[2], x.voices[0].pegs[0]]), [100, 100, 0]);
  await tap(hole(0, 2)); assert.equal((await st()).voices[0].shut, 0, 'the last peg out: it sounds on'); was = await st();
  await pull('m => [m.wheels[0].x, m.wheels[0].y]', 0, 28); assert(await changed('fewer holes', x => x.voices[0].holes) < 8);
  await pull('m => [m.wheels[0].x - m.wheels[0].r, m.wheels[0].y]', -30, 0); assert(await changed('the rim', x => x.voices[0].ratio) < s.voices[0].ratio, 'larger is lower');
  await pull('m => [m.wheels[1].x - m.wheels[1].hub - 8, m.wheels[1].y]', 0, 60); await changed('swung round', x => x.arrange[1]);
  await pull('m => { const a = m.wheels[0], b = m.wheels[1], d = Math.hypot(a.x - b.x, a.y - b.y), r = b.hub + 8; return [b.x + (b.x - a.x) / d * r, b.y + (b.y - a.y) / d * r]; }', -30, 0); assert((await st()).ties.some(t => t.from === 'v1' && t.to === 'v2'), 'pressed in, one feeds the other'); was = await st();
  await pull('m => [m.wheels[2].felt[0], m.wheels[2].felt[1] - 10]', 0, 25); await changed('the damper', x => x.voices[2].shut);
  await pull('m => m.bob', 0, 60); await changed('the pendulum', x => x.pulse.rate); await pull('m => m.rider', 25, 0); await changed('the swing', x => x.pulse.swing);
  await tap('m => m.bob'); assert.equal(await changed('in time', x => x.pulse.div), 9); await tap('m => m.bob'); was = await st();
  await tap('m => [m.L.note[0], m.L.note[1] - m.L.note[2] + 15]'); await changed('the note', x => [x.root, x.oct]);
  await pull('m => [m.gate.x + m.gate.d / 2, (m.L.bank[0] + m.L.bank[1]) / 2]', 0, was.bank[0] > 50 ? 30 : -30); await changed('a throttle', x => x.bank[0]);
  await pull('m => [m.L.room[0] + (m.R + 6) * Math.cos(2.6), m.L.room[1] + (m.R + 6) * Math.sin(2.6)]', was.space > 50 ? 25 : -25, 0); await changed('the wall', x => x.space);
  await pull('m => [m.L.room[0], m.L.room[1] + m.far + 6]', 0, -30); await changed('the board', x => x.delay.time); await pull('m => [m.L.room[0] + m.half - 3, m.L.room[1] + m.far + 6]', 40, 0); await changed('how much of it', x => x.delay.mix);
  // the seismograph: its line pulled goes to a nearer wave, its weights and papers, and its rod to another wheel
  { const spot = 'm => [m.seis.x0 + (m.seis.x1 - m.seis.x0) * 0.75, m.seis.mid]', high = () => get('m => m.wheels[m.sel].want[72]'), a = await high(); await get('m => { m.sel = 0; }'); const from = await get('m => m.wheels[0].want[72]'); await pull(spot, 0, -36); const to = await get('m => m.wheels[0].want[72]'); assert(to > from + 0.15, 'the line follows the hand: ' + [a, from, to]); await changed('and the voice has moved among its waves', x => [x.voices[0].x, x.voices[0].y, x.voices[0].z]); }
  await pull('m => m.bend[1]', 0, was.voices[0].y > 63 ? -25 : 25); await changed('a weight', x => x.voices[0].y); await tap('m => m.papers[4]'); assert.equal(await changed('a paper', x => x.voices[0].cube), 'ORGAN CUBE');
  { const [a, b] = await get('m => [m.rod[0], m.wheels[2].x]'); await pull('m => m.rod', b - a, 0); assert.equal(await get('m => m.sel'), 2, 'the rod on another wheel'); assert.equal(await p.locator('.dl-under .dl-num').first().textContent(), '3', 'and its card below'); assert.equal(await p.locator('.dl-under .dl-cube').count(), 0); }
  // a voice: put down it stays, let go while it moves it goes round that way, and one going round can be taken hold of
  const voice3 = async () => (await st()).voices[3], put = async () => get('m => [m.wheels[3].goalAt[0] - m.L.room[0], m.wheels[3].goalAt[1] - m.L.room[1]]');
  { const a = await put(); await pull('m => m.wheels[3].at', 60, 30); const b = await put(), v = await voice3(); assert.deepEqual([v.orbit, v.still], [1, 1], 'put down, it stays'); assert(Math.hypot(b[0] - a[0] - 60, b[1] - a[1] - 30) < 4, 'where it was put: ' + a + ' ' + b); }
  await pull('m => m.wheels[3].at', 0, -70, {steps: 12, rest: 0}); { const v = await voice3(); assert.deepEqual([v.orbit, v.still, v.back], [1, 0, 1], 'up on the right: round to the left'); }
  { const [x, y] = await get('m => [m.wheels[3].end[0] - m.L.room[0], m.wheels[3].end[1] - m.L.room[1]]'), l = Math.hypot(x, y); await pull('m => m.wheels[3].end', x / l * 40, y / l * 40); } assert((await voice3()).stretch > 0, 'its far end'); await tap('m => m.wheels[3].at'); assert.equal((await voice3()).still, 1); await tap('m => m.wheels[3].at'); assert.equal((await voice3()).still, 0); was = await st();
  await tap('m => m.adds[0]'); await p.locator('.dl-fx:has-text("PHASER")').click(); await p.waitForTimeout(400); s = await st(); const plate = s.inserts.at(-1); assert(['v1', 'v2'].every(v => s.wires.some(w => w.from === v && w.to === 'i' + plate.id)), 'a new plate is in the way of the sound');
  await pull('m => { const l = m.wheels[0].line; return [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]; }', 0, 0, {steps: 1}); { const [a, b] = await get('m => { const l = m.wheels[0].line; return [[(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], [m.gate.x + 300, (m.L.bank[0] + m.L.bank[1]) / 2]]; }'); await pull(`() => [${a}]`, b[0] - a[0], b[1] - a[1]); } assert((await st()).wires.some(w => w.from === 'v1' && w.to === 'bank'), 'a line dropped on the throttles'); was = await st();
  await pull('m => { const q = m.stations[0]; return [q.cx + q.half - 1, q.y + 6]; }', -30, 0); await changed('an effect made shorter', x => x.inserts.map(q => q.mix)); await tap('m => [m.stations[0].cx, m.stations[0].y]'); assert.equal((await st()).inserts[0].on, 0); await tap('m => [m.stations[0].cx, m.stations[0].y]'); assert.equal((await st()).inserts[0].on, 1);
  // under a heavy weight the part stays and its dashed outline goes with the hand; an effect comes off by its cross, or lifted out
  await tap('m => m.stations[0].cut'); assert.equal((await st()).inserts.length, 0, 'taken out by its cross'); await tap('m => m.adds[1]'); await p.locator('.dl-fx:has-text("HALL")').first().click(); await p.waitForTimeout(400); assert.equal((await st()).inserts.length, 1); await pull('m => [m.stations[0].cx, m.stations[0].y]', 10, 70); assert.equal((await st()).inserts.length, 0, 'lifted out'); was = await st();
  await pull('m => [m.L.hang[0], m.low + 30]', 0, 60); { const w = (await st()).weight; assert(w > 0.5 && w <= 600, 'the weight'); } await snap(p, 'silent');
  await p.evaluate(() => { S88DroneLab.runtime.state.weight = 0; });

  // it beats: the level follows the pegs, at the clock's own rate
  await p.getByText('PLAY DRONE').click(); await p.waitForFunction(() => S88DroneLab.runtime.run && S88DroneLab.runtime.run.status);
  await p.evaluate(() => { const l = S88DroneLab.runtime, D = S88DroneVoices; l.state = D.preset('cab55'); Object.assign(l.state, {space: 0, routes: []}); Object.assign(l.state.pulse, {rate: D.rateFor(120), swing: 0}); l.state.voices.forEach((v, k) => { v.mute = k ? 1 : 0; v.holes = 4; v.fall = 10; }); D.peg(l.state.voices[0], 0); D.peg(l.state.voices[0], 2); S88DroneMachine.state.api.push(); }); await p.waitForTimeout(2500);
  const beat = await p.evaluate(async () => { const r = S88DroneLab.runtime.run, x = new Float32Array(1024), out = []; const t0 = performance.now(); while (performance.now() - t0 < 6000) { r.left.getFloatTimeDomainData(r.l); x.set(r.l.subarray(-1024)); out.push([r.ac.currentTime, Math.sqrt(x.reduce((a, q) => a + q * q, 0) / 1024)]); await new Promise(q => setTimeout(q, 12)); } const top = Math.max(...out.map(q => q[1])), low = Math.min(...out.map(q => q[1])), hits = []; let up = false; for (const [t, v] of out) { if (v > top * 0.5 && !up) { hits.push(t); up = true; } if (v < top * 0.25) up = false; } return {top, low, hits}; });
  const gap = (beat.hits.at(-1) - beat.hits[0]) / (beat.hits.length - 1); assert(beat.top > 0.02 && beat.low < beat.top * 0.15, 'it opens and shuts: ' + JSON.stringify(beat)); assert(Math.abs(gap - 1) < 0.04, 'two ticks of 120 a minute from peg to peg: ' + gap); await snap(p, 'beating');
  await p.evaluate(() => { S88DroneLab.runtime.state.weight = 120; }); await p.waitForTimeout(200); { const r = await get('m => m.wheels[0].R'); await pull('m => [m.wheels[0].x - m.wheels[0].r, m.wheels[0].y]', -50, 0); const [now, to, n] = await get('m => [m.wheels[0].R, m.wheels[0].goal, m.ghosts.length]'); assert(to > r + 12 && now < r + 4 && n > 0, 'the wheel is slow, the dashed one is there: ' + [r, now, to, n]); await snap(p, 'heavy'); }

  // the keyboard, Undo, and back to the panel with the same sound
  await p.locator('[data-part="Voice 2, pegs"]').focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); assert.equal((await st()).voices[1].pegs[1], 100); await p.locator('[data-part="Note"]').focus(); const n = (await st()).root; await p.keyboard.press('ArrowUp'); assert.equal((await st()).root, (n + 1) % 12);
  await p.waitForTimeout(500); await p.evaluate(() => S88Doc.undo()); assert.equal((await st()).root, n, 'Undo'); await p.getByText('STOP DRONE').click();
  await p.getByRole('radio', {name: 'PANEL', exact: true}).click(); assert.equal(await p.locator('.dl-pulse .dl-hole.on').count() >= 2, true, 'the pegs are on the panel'); await p.locator('[data-key="peg0.1"]').click(); assert.equal((await st()).voices[0].pegs[1], 100);

  // a phone: a finger on a part moves it, on the paper it scrolls, and nothing passes the edge
  const q = await open({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true}); assert(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await q.locator('.dm-plate').evaluate(e => e.scrollIntoView({block: 'start'}));
  const takes = xy => q.evaluate(([x, y]) => { const c = document.querySelector('.dm-plate'), r = c.getBoundingClientRect(), k = S88DroneMachine.state.scale, t = new Touch({identifier: 1, target: c, clientX: r.left + x * k, clientY: r.top + y * k}); return !c.dispatchEvent(new TouchEvent('touchstart', {touches: [t], cancelable: true, bubbles: true})); }, xy);
  assert.equal(await takes(await q.evaluate(() => S88DroneMachine.state.bob)), true); assert.equal(await takes([420, 228]), false); await snap(q, 'phone');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
