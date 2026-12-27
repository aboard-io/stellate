// The DAW page (ui/index.html): a song played, a note written, moved and taken out, a knob turned as one step of undo, a
// sound chosen, parts repeated and varied, a remix recorded, a song written from nothing, kept over a reload, and exported.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1740, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
const url = home('#t0.notes'), k = s => p.locator(`[data-k="${s}"]`), ev = f => p.evaluate(f), ready = () => p.waitForFunction(() => window.S88Surface?.whole && document.querySelector('.draw'), null, { timeout: 60000 }), settle = () => p.waitForTimeout(250);
const tab = name => p.evaluate(n => { const U = window.S88Daw.ui; U.tab = n; U.shut = false; window.S88Surface.page.g.paint(); }, name);
const undo = async () => { await p.getByRole('button', { name: 'Undo', exact: true }).click(); await settle(); };
try {
  await p.goto(url); await ready(); await settle();
  // (the drums of its second part cut to two bars, which is what the notes below are counted in; then opened again, so that nothing is to undo)
  await ev(() => { const M = window.S88, s = JSON.parse(JSON.stringify(M.song)), sc = s.scenes.find(x => x.id === s.sections[1].scene), q = s.tracks[0].patterns[sc.pats[0]]; q.len = 32; q.notes = q.notes.filter(n => n.s < 32); window.S88C.exec('song.load', { song: s, fresh: true }); }); await p.waitForTimeout(2500); await p.reload(); await ready(); await settle();
  // (the scene and patterns playing last are a place in the song, not the song)
  const song = () => ev(() => JSON.stringify({ ...window.S88.song, curScene: 0, tracks: window.S88.song.tracks.map(t => ({ ...t, cur: 0 })) })), start = await song();
  const same = async why => { const now = await song(); if (now === start) return; const A = JSON.parse(start), B = JSON.parse(now), d = Object.keys({ ...A, ...B }).filter(q => JSON.stringify(A[q]) !== JSON.stringify(B[q])); assert.fail(why + ': ' + d.join() + ' differ'); };
  // it plays, and it stops
  await k('play').click(); await p.waitForFunction(() => window.S88.masterMeter > 0.01, null, { timeout: 20000 }); await k('play').click(); await settle(); assert.equal(await ev(() => window.S88App.playing()), false);
  // a note: written, moved, taken out
  await k('c1.0').click(); await settle();
  const pat = () => ev(() => { const s = window.S88.song, U = window.S88Daw.ui, sc = s.scenes.find(x => x.id === s.sections[U.k].scene); return s.tracks[U.t].patterns[sc.pats[U.t]].notes; });
  // (the notes: every tool, on the drums and on a sound with pitches; each is a command of the graph, and one step of undo)
  { const ran = () => ev(() => window.S88C.ran.map(x => x.id)), tool = async (n, id) => { await p.keyboard.press(n); await settle(); assert.equal((await ran()).at(-1), id); }, cell = async (s, r, rh, len) => { const b = await k('roll').boundingBox(); return [b.x + (s + 0.5) * b.width / len, b.y + (r + 0.5) * rh]; };
  const drag = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(...b, { steps: 6 }); await p.mouse.up(); await settle(); };
  const n0 = await pat(), rh = await ev(() => document.querySelector('.nerow').getBoundingClientRect().height), at = (s, r) => cell(s, r, rh, 32), row = r => pat().then(l => l.filter(n => n.n === r).map(n => n.s).sort((a, b) => a - b));
  assert.equal((await row(3)).length, 0, 'an empty row'); await p.mouse.click(...await at(4, 3)); await settle(); assert.deepEqual(await row(3), [4]); await p.waitForTimeout(450); await p.mouse.click(...await at(4, 3)); await settle(); assert.deepEqual(await row(3), [], 'pressed again, it goes'); await undo(); await undo();
  await tool('3', 'roll.brush'); await drag(await at(8, 3), await at(12, 3)); assert.deepEqual(await row(3), [8, 9, 10, 11, 12], 'the brush along the row'); await tool('4', 'roll.eraser'); await drag(await at(9, 3), await at(11, 3)); assert.deepEqual(await row(3), [8, 12]);
  await tool('1', 'roll.select'); await drag(await at(7, 3), await at(13, 3)); assert.equal(await ev(() => window.S88Daw.ui.sel.length), 2, 'a box round them'); await drag(await at(8, 3), await at(10, 3)); assert.deepEqual(await row(3), [10, 14], 'moved together');
  await p.keyboard.press('ArrowRight'); await settle(); assert.deepEqual(await row(3), [11, 15]); await p.keyboard.press('ControlOrMeta+d'); await settle(); assert.deepEqual(await row(3), [11, 15, 16, 20]); await p.keyboard.press('Delete'); await settle(); assert.deepEqual(await row(3), [11, 15]);
  const [lx, ly] = await at(11, 3), lb = await k('loud').boundingBox(); await k('row3').click(); await settle(); await p.mouse.click(lx, lb.y + lb.height - 12); await settle(); assert((await pat()).find(n => n.n === 3 && n.s === 11).v < 50, 'quieter, from the lane'); await tool('7', 'roll.loudness'); await drag([lx, ly], [lx, ly - 40]); assert((await pat()).find(n => n.n === 3 && n.s === 11).v > 50);
  await k('rowmenu3').click(); await p.getByRole('menuitem', { name: 'Fill every beat' }).click(); await settle(); assert.deepEqual(await row(3), [0, 4, 8, 12, 16, 20, 24, 28]); await k('rowmenu3').click(); await p.getByRole('menuitem', { name: 'Shift a step later' }).click(); await settle(); assert.deepEqual((await row(3))[0], 1); await k('rowmenu3').click(); await p.getByRole('menuitem', { name: 'Clear the row' }).click(); await settle(); assert.deepEqual(await row(3), []);
  await tool('2', 'roll.draw'); await k('length').click(); await p.getByRole('menuitemradio', { name: new RegExp(`^${await ev(() => { const g = window.S88Daw, u = g.ui, s = window.S88.song, tr = s.tracks[u.t]; return tr.patterns[g.patAt ? g.patAt(u.k, u.t) : 0].len / 16 * 2; })} bars`) }).click(); /* (a beat that is made longer goes round again) */ await settle(); assert.equal((await pat()).length, n0.length * 2); for (let i = 0; i < 40 && await ev(() => window.S88Doc.canUndo()); ++i) await undo(); await same('every tool on the drums, undone');
  await k('c3.2').click(); await settle(); const top = await ev(() => { const r = document.querySelector('.roll'); r.scrollTop = 180; return [...document.querySelectorAll('.nekey')].slice(0, 9).map(e => window.S88.NOTE_NAMES.length && e.getAttribute('aria-label')); }), len = await ev(() => { const U = window.S88Daw.ui, s = window.S88.song, sc = s.scenes.find(x => x.id === s.sections[U.k].scene); return s.tracks[U.t].patterns[sc.pats[U.t]].len; }), m0 = await pat(), put = (s, r) => cell(s, r, 15, len), mine = () => pat().then(l => l.filter(n => !m0.some(q => q.s === n.s && q.n === n.n)).map(n => [n.s, n.l]).sort((a, b) => a[0] - b[0])); assert(top[0]);
  await drag(await put(2, 15), await put(9, 15)); assert.deepEqual(await mine(), [[2, 8]], 'the pencil draws a length'); await tool('5', 'roll.scissors'); await p.mouse.click(...await put(5.5, 15)); await settle(); assert.deepEqual(await mine(), [[2, 4], [6, 4]]); await tool('6', 'roll.glue'); await p.mouse.click(...await put(3, 15)); await settle(); assert.deepEqual(await mine(), [[2, 8]]);
  await tool('1', 'roll.select'); await p.keyboard.down('Alt'); await drag(await put(4, 15), await put(4, 17)); await p.keyboard.up('Alt'); assert.deepEqual(await mine(), [[2, 8], [2, 8]], 'Alt copies'); { const c = (await pat()).find(n => n.s === 2 && n.n === 79) || {}, key = await ev(() => document.querySelectorAll('.nekey')[17].getAttribute('aria-label')); assert.deepEqual([c.n, key], [79, 'G5'], 'a copy lands in the row under the pointer'); } await k('snap').selectOption('Off'); await settle(); await drag(await put(4, 17), await put(4.4, 17)); assert((await pat()).some(n => n.o > 20), 'off the grid'); await k('snap').selectOption('Step'); await settle(); await tool('2', 'roll.draw');
  for (let i = 0; i < 40 && await ev(() => window.S88Doc.canUndo()); ++i) await undo(); await same('every tool on the notes, undone'); assert.deepEqual(await ev(() => window.S88C.argErrors), []); }
  // the filter is one point on its curve, for its brightness and its edge: one drag is one step
  await k('tr2').click(); await settle(); await tab('sound'); await settle(); // (the Keys: a filter that is off has no point)
  const point = p.locator('[role=slider][data-song="tracks.2.patch.cut"]').first();
  await point.scrollIntoViewIfNeeded(); await settle();
  const kn = await point.boundingBox(), kx = kn.x + kn.width / 2, ky = kn.y + kn.height / 2;
  await p.mouse.move(kx, ky); await p.mouse.down(); await p.mouse.move(kx - 40, ky, { steps: 12 }); await p.mouse.up(); await settle();
  assert.notEqual(await ev(() => window.S88.song.tracks[2].patch.cut), JSON.parse(start).tracks[2].patch.cut); await undo(); await same('a setting dragged is one step');
  await k('tr4').click(); await settle();
  // a sound from the list
  await k('sound').click(); await p.locator('.finder input[type=search]').first().fill('marimba'); await p.locator('.finder .row').filter({ hasText: /marimba/i }).first().click(); await settle(); assert.match(await ev(() => window.S88.song.tracks[4].patch.name), /marimba/i); await undo(); await same('a sound chosen is one step');
  // a part, copied to vary: the first stays as it was
  await k('sec2').click(); await settle(); await k('sec2.menu').click(); await p.getByRole('menuitem', { name: 'Duplicate', exact: true }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections.length), JSON.parse(start).sections.length + 1); await undo(); await same('a part copied is one step');
  // the editor's grid: one height for every tab that goes sideways, every card on whole columns, the row full, no control on another
  const grid = () => {
    const B = document.querySelector('.grid-lay'), r = B.getBoundingClientRect(), style = getComputedStyle(B), gap = parseFloat(style.columnGap);
    const starts = [], ends = [];
    let x = r.left + parseFloat(style.paddingLeft) - B.scrollLeft;
    for (const w of style.gridTemplateColumns.split(' ').map(parseFloat)) { starts.push(x); ends.push(x + w); x += w + gap; }
    const near = (l, at) => l.some(q => Math.abs(q - at) < 1.5), cards = [...B.children].map(e => e.getBoundingClientRect());
    const on = (p, q) => p.left < q.right - 3 && q.left < p.right - 3 && p.top < q.bottom - 3 && q.top < p.bottom - 3;
    const over = [...B.querySelectorAll('.g-cells')].some(c => {
      const l = [...c.children].map(e => e.getBoundingClientRect());
      return l.some((p, i) => l.some((q, j) => j < i && on(p, q)));
    });
    // (in a window the cards go in rows: each begins a row, or is a gap after the one before it)
    const rows = B.classList.contains('rows'), first = r.left + parseFloat(style.paddingLeft);
    const after = (q, i) => Math.abs(q.left - first) < 1.5 || i > 0 && Math.abs(q.left - cards[i - 1].right - gap) < 1.5;
    return { sideways: !rows, height: Math.round(r.height), over,
      columns: rows ? cards.every(after) : cards.every(q => near(starts, q.left) && near(ends, q.right)),
      end: Math.round(Math.max(...cards.map(q => q.right)) + B.scrollLeft - r.right + parseFloat(style.paddingRight)),
      word: /\b(false|undefined|NaN)\b/.test(B.innerText) };
  };
  {
    const heights = new Set();
    for (const [t, name] of [[0, 'sound'], [3, 'sound'], [4, 'effects'], [3, 'video']]) {
      await p.evaluate(t => { window.S88Daw.ui.t = t; }, t); await tab(name); await settle(); await settle();
      const seen = await ev(grid);
      if (seen.sideways) heights.add(seen.height);
      assert(seen.columns, name + ' on the columns'); assert(!seen.sideways || seen.end >= -2, name + ' fills the width: ' + seen.end);
      assert(!seen.over, name + ': no control on another'); assert(!seen.word, name + ': every word is one');
    }
    assert.equal(heights.size, 1, 'one height');
  }
  // everything opens, and nothing goes past the page's edge, or nearer than 6 px to its own card's
  const spills = () => [...document.querySelectorAll('.body .card')].flatMap(c => {
    const r = c.getBoundingClientRect(), out = q => q.top < r.top + 5.5 || q.bottom > r.bottom - 5.5 || q.left < r.left + 3.5 || q.right > r.right - 3.5;
    // (the lyrics scroll in their own list: that is what has to be inside, and its rows are cut by it)
    // (a handle in a picture is in it by its middle: the place for a finger round it may be past the edge)
    return [...c.querySelectorAll('[role=slider]:not(u), button, select, svg.mp, .eqpic, .ly-list')].filter(e => !e.closest('[data-scroll="desk"]') && !e.parentElement.closest('.ly-list'))
      .filter(e => { const q = e.getBoundingClientRect(); return q.width && out(q); })
      .map(e => (c.querySelector('h3')?.textContent || 'card') + ': ' + (e.textContent || e.getAttribute('aria-label') || e.tagName).slice(0, 20));
  });
  for (const id of ['chords', 'mix', 'effects', 'sound']) { await tab(id); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 1740, id); assert.deepEqual(await ev(spills), [], id + ': all inside its card'); }
  await same('looking changes nothing');
  // more opens sideways, on every sound: nothing is under the drawer's edge
  const flat = async why => { await settle(); assert(await ev(() => { const b = document.querySelector('.body'); return b.scrollHeight - b.clientHeight; }) < 2, why + ': sideways only'); assert.deepEqual(await ev(spills), [], why); };
  const patch = n => p.evaluate(n => { const D = window.S88Daw, A = window.S88App; D.ui.t = 3; D.ui.tab = 'sound'; const r = A.presetPicker({ t: 3, for: 'patch' }).named(n); window.S88Doc.dispatch(A.presetOps({ t: 3, for: 'patch' }, r.rec || r), { label: 'SOUND' }); D.paint(); }, n);
  // a modelled instrument is drawn, and has every setting that its model has
  await patch('Grand piano, model'); await flat('the piano');
  const device = p.locator('[data-card=device3]'), menuOf = async (key, name, role = 'menuitem') => { await k(key).click(); await p.getByRole(role, { name }).click(); await settle(); };
  assert.match(await device.innerText(), /Grand piano/); assert(await device.locator('svg.mp-near path').count() > 5, 'drawn');
  await k('all').click(); await flat('all of the piano');
  for (const m of ['model3.0', 'play3', 'filter3', 'shape3', 'colour3']) { await k('open' + m).click(); await flat('the piano, ' + m); }
  assert(await p.locator('[data-card="model3.0"] [role=slider]').count() >= await ev(() => window.S88.kindFields(window.S88.song.tracks[3].patch.ops[0]).length), 'its own settings');
  await ev(() => { window.S88Daw.ui.open.clear(); }); await k('all').click(); await settle();
  // its room has two microphones, which are put up and moved
  await menuOf('instrument.menu', 'Open the instrument');
  const mics = () => p.locator('[data-k=mics]').first(), left = p.getByRole('slider', { name: 'Left microphone, across' }).first();
  await mics().click(); await settle(); assert.equal(await ev(() => window.S88.song.tracks[3].patch.micPair), 1, 'the pair is up');
  const place = () => ev(() => { const { micLX, micLY } = window.S88.song.tracks[3].patch; return [micLX, micLY].join(); });
  const was = await place(), mic = await left.boundingBox(), midX = mic.x + mic.width / 2, midY = mic.y + mic.height / 2;
  await p.mouse.move(midX, midY); await p.mouse.down(); await p.mouse.move(midX + 40, midY + 30, { steps: 5 }); await p.mouse.up(); await settle();
  assert.notEqual(await place(), was, 'and one is moved');
  await ev(() => window.S88App.nav.song()); await settle(); await undo(); await undo(); await undo(); await same('an instrument, its microphones and a move of one are a step each');
  // a strip of the mixer: muted, and an effect put in, taken out of the sound and in again
  await tab('mix'); await settle();
  const strip = p.locator('[data-strip=t1]'), mute = strip.getByRole('button', { name: /^Mute/ }), lit = e => e.getAttribute('aria-pressed');
  await mute.click(); await settle(); assert.equal(await lit(mute), 'true'); await undo(); assert.equal(await lit(mute), 'false');
  const slot = await ev(() => window.S88.song.tracks[1].inserts.length);
  await menuOf('mxt1.add', 'Noise gate'); const gate = k('mxt1.on' + slot); assert.equal(await lit(gate), 'true');
  assert.equal(await ev(() => window.S88.song.tracks[1].inserts.at(-1).type), 'NOISE GATE');
  await gate.click(); await settle(); assert.equal(await lit(gate), 'false'); await undo(); await undo(); await same('in and out are a step each');
  // every track has its EQ and its channel among its devices, and with the EQ open nothing spills
  for (const t of await ev(() => window.S88.song.tracks.map((_, t) => t))) {
    await p.evaluate(t => { const { ui } = window.S88Daw; ui.t = t; ui.open.add('eq' + t); }, t); await tab('sound'); await flat('the devices of track ' + (t + 1));
    assert.equal(await p.locator(`[data-card=eq${t}], [data-card=channelt${t}]`).count(), 2);
  }
  await ev(() => { window.S88Daw.ui.open.clear(); });
  // the whole song's compressor: lit when in, its settings by their commands, and its lights show what it takes off
  await tab('mix'); await settle(); await k('stmaster').dblclick(); await settle();
  {
    const on = k('mix.bus').first();
    await on.click(); await settle(); assert.equal(await lit(on), 'true'); assert.equal(await ev(() => window.S88.song.mix.bus), 1);
    await ev(() => window.S88App.editBy([window.S88Ops.set(['mix', 'busThr'], -40)], 'THRESHOLD')); assert.equal(await ev(() => window.S88C.ran.at(-1).id), 'mix.busThr');
    await k('play').click(); await p.waitForFunction(() => document.querySelectorAll('.gr[data-gr=bus] i.on').length > 0, null, { timeout: 20000 }); await k('play').click(); await settle();
    await undo(); await undo(); await same('the compressor and its threshold are a step each');
  }
  // a BBD from the Echo list is an echo, says so, and can be a chorus
  await k('tr2').click(); await settle(); await tab('effects'); await settle(); await k('addfx').click(); await p.getByRole('menuitem', { name: 'BBD' }).click(); await settle();
  const bbd = () => ev(() => window.S88.song.tracks[2].inserts.find(x => x.type === 'BBD').mode); assert.equal(await bbd(), 3); await p.getByRole('combobox', { name: 'BBD mode' }).selectOption('Chorus 1'); await settle(); assert.equal(await bbd(), 0); assert.deepEqual(await ev(spills), []); await undo(); await undo(); await same('an effect and its mode are a step each');
  // a console: chosen, turned, read, taken off, and one step each
  await tab('mix'); await settle(); await menuOf('mx.menu', 'Console'); await k('desk').click(); await p.getByRole('menuitemradio', { name: /Dry layers/ }).click(); await p.waitForFunction(() => window.S88.song.console && !document.querySelector('.say')?.textContent.includes('Mixing'), null, { timeout: 30000 }); await settle();
  assert.equal(await ev(() => window.S88.song.console.name), 'Dry layers'); await k('openconsole').click(); await settle(); assert((await p.locator('.g-read').innerText()).length > 200); await k('openconsole').click(); await settle();
  await k('desk').click(); await p.getByRole('menuitemradio', { name: 'No console' }).click(); await p.waitForFunction(() => !window.S88.song.console); await settle(); await undo(); assert.equal(await ev(() => window.S88.song.console.name), 'Dry layers'); await undo(); await same('a console is one step');
  // the song heard on something else, a master by era, a microphone: chosen, and gone again
  await k('listen').click(); await p.getByRole('menuitemradio', { name: /AM radio/ }).click(); await settle(); assert.equal(await ev(() => window.S88App.listening), 'AM radio'); await same('listening changes nothing'); await k('listen').click(); await p.getByRole('menuitemradio', { name: 'These speakers' }).click(); await settle();
  await k('era').click(); await p.getByRole('menuitemradio', { name: /LP, 1975/ }).click(); await p.waitForFunction(() => window.S88.song.console?.era === 'LP, 1975'); await settle(); await undo(); await same('a master is one step');
  await k('desk').click(); await p.getByRole('menuitemradio', { name: /Live room/ }).click(); await p.waitForFunction(() => window.S88.song.console); await settle(); await k('openconsole').click(); await settle(); await k('mic1').click(); await p.getByRole('menuitemradio', { name: /Ribbon/ }).click(); await p.waitForFunction(() => window.S88.song.tracks[1].mic); await settle(); await k('openconsole').click(); await settle(); await undo(); await undo(); await same('a microphone is one step');
  // a remix, recorded: it is the arrangement, and undo brings the old one back
  await p.evaluate(() => window.S88Surface.visit('room:remix/in')); await p.locator('.rec').waitFor(); await settle(); await p.locator('.rec').click(); await p.waitForFunction(() => window.S88App.playing()); await k('sc3').click(); await p.waitForFunction(() => window.S88Daw.ui.rec && window.S88Daw.ui.rec.bars.length > 3, null, { timeout: 30000 });
  const mv = await k('mv0').boundingBox(); await p.mouse.move(mv.x + 30, mv.y + 30); await p.mouse.down(); await p.waitForTimeout(500); await p.mouse.up();
  await p.locator('.rec').click(); await settle(); const made = await ev(() => window.S88.song.sections); assert(made.length >= 2 && made.length < 6, JSON.stringify(made)); await p.evaluate(() => window.S88App.nav.song()); await settle(); await undo(); await same('a remix is one step');
  // a song from nothing, still there after a reload, and out as a MIDI file and sound
  await k('song').click(); await p.getByRole('menuitem', { name: 'New song', exact: true }).click(); await settle(); assert.equal(await ev(() => window.S88.song.tracks.length), 4);
  const r2 = await k('roll').boundingBox(); await p.mouse.click(r2.x + 8, r2.y + 12); await p.waitForTimeout(1000); await p.reload(); await ready(); await settle();
  assert.deepEqual(await ev(() => [window.S88.song.name, window.S88.song.tracks[0].patterns[0].notes.length]), ['NEW SONG', 1]);
  for (const o of [{ mix: false, midi: 'written' }, { mix: true, format: '24' }]) { const f = await p.evaluate(async o => { const r = await window.S88ExportPage.run(o, { keep: true }); return [r.name, r.blob.size]; }, o); assert(f[1] > 60, f.join()); }
  // on a phone
  await p.setViewportSize({ width: 390, height: 844 }); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errors, []); console.log('the DAW: ok');
} catch (e) { console.error(errors.join('\n')); throw e; } finally { await b.close(); }
