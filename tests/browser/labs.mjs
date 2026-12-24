// The labs: each opens with a picture and silent until PLAY, nothing passes a phone's edge, and the keyboard alone picks
// a program, plays the grid, plants, drops a ball, rides a route and moves a player.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const home = studio('index.html'), browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
try {
  const p = await browser.newPage({viewport: {width: 1280, height: 900}}), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(60000);
  const open = async id => { await p.goto('about:blank'); await p.goto(home + '#/open/lab/' + id); await p.waitForSelector('.lab'); await p.waitForTimeout(400); };
  const at = f => p.evaluate(f), runtime = f => p.evaluate(`(${f})(window.S88StudioLabs.runtime)`);
  const press = async (...keys) => { for (const k of keys) await p.keyboard.press(k); };
  const ink = sel => p.evaluate(s => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4 * 97) seen.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return seen.size; }, sel);

  // the Drone Lab
  await open('drone');
  assert.equal(await at(() => !!window.S88DroneLab.runtime.run), false, 'silent until PLAY');
  for (const n of [1, 2, 3, 4, 5, 6]) assert(await ink(`.dl-pics .dl-pic:nth-child(${n}) canvas`) > 3, 'picture ' + n + ' is drawn before it sounds');
  const st = () => at(() => JSON.parse(JSON.stringify(window.S88DroneLab.runtime.state))), mid = async sel => { const l = p.locator(sel).first(); await l.evaluate(e => e.scrollIntoView({block: 'center'})); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const drag = async (a, b) => { const to = await mid(b), from = await p.locator(a).first().boundingBox(); await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await p.mouse.down(); await p.mouse.move(from.x + 20, from.y + 30, {steps: 3}); await p.mouse.move(...to, {steps: 6}); await p.mouse.up(); };
  await drag('[data-hand="lfo:6"]', '[data-ctl="v2.ratio"]'); assert((await st()).routes.some(r => r.lfo === 6 && r.to === 'v2.ratio'), 'an LFO dragged onto a ratio');
  await p.locator('.dl-lfo:nth-child(8) .dl-jack').focus(); await press('Enter'); await p.locator('[data-ctl="v3.pan"] [role=slider]').first().focus(); await press('Enter'); assert((await st()).routes.some(r => r.lfo === 8 && r.to === 'v3.pan'), 'by the keyboard');
  await p.locator('[data-key=orbit0]').click(); assert.equal((await st()).voices[0].orbit, 1); const far = (await st()).voices[0].turn; await p.locator('[data-key=end0]').focus(); await press('ArrowRight'); assert.notEqual((await st()).voices[0].turn, far, 'its far end turned'); await drag('[data-key=side0]', '.dl-me'); assert((await st()).voices[0].stretch > 45, 'its side dragged in');
  await mid('.dl-ring:not(.dl-sky)'); await p.locator('[data-node=v2]').click(); await p.locator('[data-node=f5]').click(); assert((await st()).ties.some(t => t.from === 'v2' && t.to === 'f5'), 'a feedback line, tapped');
  await mid('[data-key="add v1"]'); await p.locator('[data-key="add v1"]').click(); await p.locator('.dl-fx:has-text("PHASER")').click(); await mid('[data-in=i1]'); assert((await st()).wires.some(w => w.from === 'v1' && w.to === 'i1'), 'its own insert is in its way'); await drag('[data-out=v2]', '[data-in=i1]'); assert((await st()).wires.some(w => w.from === 'v2' && w.to === 'i1'), 'another voice dragged into it');
  await p.locator('.dl-prog').click(); await p.locator('.dl-pop [data-v=tanpura]').click(); assert.equal((await st()).preset, 'tanpura'); assert.equal(await p.locator('.dl-pop').count(), 0);
  await p.getByRole('radio', {name: 'F#', exact: true}).click(); assert.equal(await at(() => window.S88DroneLab.runtime.state.root), 6);
  await p.getByRole('radio', {name: 'F#', exact: true}).focus(); await press('ArrowRight'); assert.equal(await at(() => window.S88DroneLab.runtime.state.root), 7);
  for (const [id, text, shows] of [['v1.ratio', '3/2', '3/2'], ['lfo8.rate', '600', '10.0 min'], ['v1.fine', '1.23', '+1.23ct']]) { const k = p.locator(`[data-ctl="${id}"] [role=slider]`).first(); await k.focus(); await p.keyboard.type(text); await press('Enter'); assert.equal(await k.getAttribute('aria-valuetext'), shows, 'typed ' + id); }
  await p.waitForTimeout(500); const left = await st(); await p.locator('.dl-prog').click(); await p.locator('.dl-pop [data-v=bronze]').click(); await at(() => window.S88Doc.undo()); assert.deepEqual(await st(), left, 'Undo brings back what a program took the place of');
  const key = k => p.locator(`[data-key="${k}"]`).click(), on = () => at(() => { const r = window.S88DroneLab.runtime.run, d = r && r.status && r.status.drone && r.status.drone[0]; return d ? d.moved : null; });
  await key('store A'); await p.locator('.dl-prog').click(); await p.locator('.dl-pop [data-v=bronze]').click(); await key('store B'); await p.locator('[data-key="travel.time"]').focus(); await p.keyboard.type('6'); await press('Enter'); assert.equal((await st()).secs, 6);
  await p.getByText('PLAY DRONE').click(); await p.waitForFunction(() => window.S88DroneLab.runtime.run); await key('go A'); await p.waitForFunction(() => /\d s left/.test(document.querySelector('.dl-road-t').textContent) && parseFloat(document.querySelector('.dl-road-bar i').style.width) > 15); await key('hold'); await p.waitForTimeout(400); const stood = await on(); await p.waitForTimeout(400); assert.equal(await on(), stood, 'held'); await key('hold'); await key('back'); await p.waitForFunction(() => /^(At B|Back)/.test(document.querySelector('.dl-road-t').textContent)); await key('stay'); assert.equal((await st()).travel, null);
  await p.getByText('STOP DRONE').click();
  assert.equal(await at(() => !!window.S88DroneLab.runtime.run), false);

  // the West Distributor: the song's lab, its rack on a track where there are commands to put it there
  { await at(() => { location.hash = '#/open/lab/west-distributor'; }); await p.waitForSelector('.wd-svg'); const st = () => at(() => JSON.parse(JSON.stringify(window.S88LabStore.state('west')))), was = await st();
    await p.locator('[data-wd-preset=tides]').click(); assert.equal((await st()).preset, 'tides'); await p.locator('[data-wd-src="0:4"]').click(); await p.locator('[data-wd-target="mix:1:1"]').click(); assert.deepEqual((await st()).leads.filter(l => l.toKind === 'mix').map(l => [l.fromCh, l.fromOut, l.toCh, l.toIdx]), [[0, 4, 1, 1]], 'a lead');
    const wired = await at(() => !!(window.S88C && window.S88C.get('west.play'))); await p.locator('.wd-mbtn[data-wd-btn=power]').click(); if (wired) { await p.waitForFunction(() => window.S88RackPlayer.of('west').on && window.S88WestLab.track() >= 0, null, {timeout: 60000}); const loud = await at(async () => { const ac = window.S88Web.context(), an = ac.createAnalyser(), x = new Float32Array(an.fftSize = 8192); window.S88Web.output().connect(an); let m = 0; for (let i = 0; i < 25; ++i) { await new Promise(r => setTimeout(r, 120)); an.getFloatTimeDomainData(x); m = Math.max(m, Math.sqrt(x.reduce((q, v) => q + v * v, 0) / x.length)); } return m; }); assert(loud > 0.0005, 'it is heard: ' + loud); }
    const box = await p.locator('[data-wd-knob="dist:0"]').boundingBox(), y = box.y + box.height / 2, before = await st(); await p.mouse.move(box.x + box.width / 2, y); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, y + 40, {steps: 5}); await p.mouse.up(); const level = (await st()).distLevel[0]; assert(level < before.distLevel[0] - 0.1, 'a knob');
    const rack = () => at(() => { const s = window.S88.song, q = window.S88Racks.rackAt(s, window.S88WestLab.track()); return s.micro[q.design].graph.nodes.find(n => n.id === 'distributor.level1').p.amt; }); if (wired) assert(Math.abs(await rack() - level) < 1e-6, 'its rack turns with it');
    await at(() => window.S88Doc.undo()); assert.deepEqual(await st(), before, 'one drag, one step'); if (wired) assert(Math.abs(await rack() - before.distLevel[0]) < 1e-6);
    await p.locator('.wd-mbtn[data-wd-btn=orbit]').click(); assert.equal((await st()).running, 0); assert.notEqual((await st()).compass[0].x, was.compass[0].x, 'the dials are kept where they stopped'); await p.locator('.wd-mbtn[data-wd-btn=power]').click(); if (wired) assert.equal(await at(() => window.S88RackPlayer.of('west').on), false); }

  // the Synthbook: a page turned, a knob, a pin and a step, each the song's; its rack plays its riff
  { await at(() => { location.hash = '#/open/lab/synthbook'; }); await p.waitForSelector('.sb-root'); const st = () => at(() => JSON.parse(JSON.stringify(window.S88LabStore.state('synthbook'))));
    await p.locator('.sb-toc-item[data-sb-goto=vcs3]').click(); await p.waitForSelector('.sb-knob'); assert.equal((await st()).page, 'vcs3'); const was = (await st()).sheets.vcs3;
    const k = await p.locator('[data-sb-knob=cutoff]').boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 3); await p.mouse.down(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 3 - 30, {steps: 4}); await p.mouse.up(); assert((await st()).sheets.vcs3.cutoff > was.cutoff + 0.1, 'a knob'); await at(() => window.S88Doc.undo()); assert.deepEqual((await st()).sheets.vcs3, was, 'one drag, one step');
    await p.locator('[data-sb-pin="pins:3:3"]').click(); assert.equal((await st()).sheets.vcs3['pins.4.4'], 1, 'a pin'); await p.locator('[data-sb-select]').selectOption('tr808'); await p.waitForSelector('.sb-step'); await p.locator('[data-sb-step="bd:1"]').click(); const drum = (await st()).sheets.tr808; assert.equal(drum['bd.2'], 1, 'a step');
    if (await at(() => !!(window.S88C && window.S88C.get('synthbook.play')))) {
      await p.locator('[data-sb-select]').selectOption('dx7'); await p.locator('[data-sb-act=power]').click(); await p.waitForFunction(() => { const q = window.S88RackPlayer.of('synthbook'); return q.on && q.step > 1; }, null, {timeout: 60000});
      const loud = await at(async () => { const ac = window.S88Web.context(), an = ac.createAnalyser(), x = new Float32Array(an.fftSize = 8192); window.S88Web.output().connect(an); let m = 0; for (let i = 0; i < 20; ++i) { await new Promise(r => setTimeout(r, 100)); an.getFloatTimeDomainData(x); m = Math.max(m, Math.sqrt(x.reduce((q, v) => q + v * v, 0) / x.length)); } return m; }); assert(loud > 0.0005, 'the page is heard: ' + loud);
      await p.locator('[data-sb-act=power]').click(); assert.equal(await at(() => window.S88RackPlayer.of('synthbook').on), false); } }

  // the Visual Lab
  await open('visuals'); assert(await ink('.lab-stage') > 2);
  assert.equal(await p.locator('.lab-pick-btn canvas').count(), 16, 'ten pictures and six sets of colours, each shown');
  await p.getByRole('radio', {name: 'PAINT', exact: true}).click(); await p.locator('.lab-stage').focus();
  const was = await runtime(r => r.vis.paintGrid.join()); await press('ArrowLeft', 'Space'); assert.notEqual(await runtime(r => r.vis.paintGrid.join()), was, 'Space paints');
  await p.getByRole('button', {name: 'Undo the last stroke'}).click(); assert.equal(await runtime(r => r.vis.paintGrid.join()), was);

  // the play studios: still until PLAY
  const life = f => p.evaluate(`(${f})(window.S88LifeLab.runtime)`);
  await open('life'); await p.locator('.lf-board').focus(); await press('ArrowRight', 'ArrowUp', 'Space');
  assert.equal(await life(r => r.life.cells.includes(1 + 256)), true, 'Space makes a cell'); assert.equal(await life(r => r.playing), false);
  await p.getByText('PLAY GRID').click(); await p.waitForFunction(() => window.S88LifeLab.runtime.step > 1); await p.getByText('STOP GRID').click(); assert.equal(await life(r => r.step), -1);
  await p.getByText('GROW').click(); assert.equal(await life(r => r.gen), 1);
  await p.getByRole('radio', {name: 'LINES', exact: true}).click(); await p.getByRole('radio', {name: 'RULE 110', exact: true}).click(); assert.equal(await life(r => r.life.rule), 'W110');
  await p.getByRole('radio', {name: 'YOURS', exact: true}).click(); await p.getByRole('textbox', {name: 'The rule as text'}).fill('b36s23'); await press('Enter'); assert.equal(await life(r => r.life.rule), 'B36/S23');
  await at(() => window.S88Doc.undo()); assert.equal(await life(r => r.life.rule), 'W110', 'undo is the song\'s'); await p.locator('.lf-board').focus(); await at(() => window.S88LabStore.run('life', 'rule', {value: 'B2/S'})); assert.equal(await p.getByRole('textbox', {name: 'The rule as text'}).inputValue(), 'B2/S', 'a script moves the page');
  await p.getByText('PLAY GRID').click(); await p.waitForFunction(() => window.S88LifeLab.runtime.gen > 0, null, {timeout: 15000}); await p.getByText('STOP GRID').click(); assert(await at(() => window.S88LabStore.state('life').gen > 0), 'it stays where it came to'); await p.getByText('PLAY GRID').click();
  await open('gravity'); assert.equal(await life(r => r.playing), false, 'gone from the page, it stops'); const balls = () => runtime(r => JSON.stringify(r.gravity.balls.map(b => [b.x, b.y]))), first = await balls();
  await p.waitForTimeout(300); assert.equal(await balls(), first, 'the balls wait for PLAY'); await p.locator('.lab-stage').focus(); await press('ArrowUp', 'Space'); assert.equal(await runtime(r => r.gravity.balls.length), 4);
  await open('garden'); await p.locator('.lab-stage').focus(); await press('ArrowUp', 'ArrowUp', 'Space'); assert.equal(await runtime(r => r.garden.items.length), 5);
  await open('solar'); await p.getByRole('spinbutton', {name: 'kick notes'}).focus(); await press('ArrowUp'); assert.equal(await runtime(r => r.solar.planets[0].hits), 5);
  await open('subway'); await p.getByRole('button', {name: 'Em, Lantern'}).focus(); await press('Enter'); assert.equal(await p.locator('.lab-route li').count(), 5);

  // the bandstand moves the song's own track, one undo step a gesture
  await open('bandstand'); const song = () => at(() => ({pan: window.S88.song.tracks[0].pan, level: window.S88.song.tracks[0].level})), from = await song();
  await p.locator('.lab-band-p').first().focus(); await press('ArrowRight', 'ArrowRight', 'ArrowRight'); assert.equal((await song()).pan, from.pan + 15);
  await p.waitForTimeout(700); const heldAt = await p.locator('.lab-band-p').first().getAttribute('aria-label'); await at(() => window.S88Doc.undo()); assert.deepEqual(await song(), from);
  await p.waitForFunction(q => document.querySelector('.lab-band-p').getAttribute('aria-label') !== q, heldAt); // (the player follows at the next frame, and is taken hold of where it stands)

  const box = await p.locator('.lab-band-p').first().boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, floor = await p.locator('.lab-band').boundingBox();
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + floor.width * 0.21, y, {steps: 8}); await p.mouse.up();
  const moved = await song(); assert(Math.abs(moved.pan - from.pan - 50) <= 2, 'half way right is pan 50, not ' + moved.pan); assert(Math.abs(moved.level - from.level) < 2);
  await at(() => window.S88Doc.undo()); assert.deepEqual(await song(), from);

  // the racks have addresses
  await open('racks'); await p.getByRole('radio', {name: 'WEST VOCODER'}).click(); await p.getByText('OPEN RACK').click(); await p.waitForTimeout(800);
  assert.equal(await at(() => location.hash), '#/open/room/west-cabinet-vocoder');

  // a phone: nothing past the edge
  await p.setViewportSize({width: 390, height: 844});
  for (const id of ['drone', 'visuals', 'solar', 'life', 'gravity', 'garden', 'subway', 'bandstand', 'racks']) {
    await open(id);
    const out = await at(() => [...document.querySelectorAll('.lab *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg') && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 3));
    assert.deepEqual(out, [], id);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
