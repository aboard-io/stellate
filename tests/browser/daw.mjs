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
  assert.equal((await row(3)).length, 0, 'an empty row'); await p.mouse.click(...await at(4, 3)); await settle(); assert.deepEqual(await row(3), [4]); await p.mouse.click(...await at(4, 3)); await settle(); assert.deepEqual(await row(3), [], 'pressed again, it goes'); await undo(); await undo();
  await drag(await at(8, 3), await at(12, 3)); assert.deepEqual(await row(3), [8, 9, 10, 11, 12], 'dragged along the row'); await tool('4', 'roll.eraser'); await drag(await at(9, 3), await at(11, 3)); assert.deepEqual(await row(3), [8, 12]);
  await tool('1', 'roll.select'); await drag(await at(7, 3), await at(13, 3)); assert.equal(await ev(() => window.S88Daw.ui.sel.length), 2, 'a box round them'); await drag(await at(8, 3), await at(10, 3)); assert.deepEqual(await row(3), [10, 14], 'moved together');
  await p.keyboard.press('ArrowRight'); await settle(); assert.deepEqual(await row(3), [11, 15]); await p.keyboard.press('ControlOrMeta+d'); await settle(); assert.deepEqual(await row(3), [11, 15, 16, 20]); await p.keyboard.press('Delete'); await settle(); assert.deepEqual(await row(3), [11, 15]);
  const [lx, ly] = await at(11, 3), lb = await k('loud').boundingBox(); await k('row3').click(); await settle(); await p.mouse.click(lx, lb.y + lb.height - 12); await settle(); assert((await pat()).find(n => n.n === 3 && n.s === 11).v < 50, 'quieter, from the lane'); await tool('7', 'roll.loudness'); await drag([lx, ly], [lx, ly - 40]); assert((await pat()).find(n => n.n === 3 && n.s === 11).v > 50);
  await k('rowmenu3').click(); await p.getByRole('menuitem', { name: 'Fill every beat' }).click(); await settle(); assert.deepEqual(await row(3), [0, 4, 8, 12, 16, 20, 24, 28]); await k('rowmenu3').click(); await p.getByRole('menuitem', { name: 'Shift a step later' }).click(); await settle(); assert.deepEqual((await row(3))[0], 1); await k('rowmenu3').click(); await p.getByRole('menuitem', { name: 'Clear the row' }).click(); await settle(); assert.deepEqual(await row(3), []);
  await tool('2', 'roll.draw'); await k('more').click(); await settle(); await k('double').click(); await settle(); assert.equal((await pat()).length, n0.length * 2); await k('more').click(); await settle(); for (let i = 0; i < 40 && await ev(() => window.S88Doc.canUndo()); ++i) await undo(); await same('every tool on the drums, undone');
  await k('c3.2').click(); await settle(); const top = await ev(() => { const r = document.querySelector('.roll'); r.scrollTop = 180; return [...document.querySelectorAll('.nekey')].slice(0, 9).map(e => window.S88.NOTE_NAMES.length && e.getAttribute('aria-label')); }), len = await ev(() => { const U = window.S88Daw.ui, s = window.S88.song, sc = s.scenes.find(x => x.id === s.sections[U.k].scene); return s.tracks[U.t].patterns[sc.pats[U.t]].len; }), m0 = await pat(), put = (s, r) => cell(s, r, 15, len), mine = () => pat().then(l => l.filter(n => !m0.some(q => q.s === n.s && q.n === n.n)).map(n => [n.s, n.l]).sort((a, b) => a[0] - b[0])); assert(top[0]);
  await drag(await put(2, 14), await put(9, 14)); assert.deepEqual(await mine(), [[2, 8]], 'the pencil draws a length'); await tool('5', 'roll.scissors'); await p.mouse.click(...await put(5.5, 14)); await settle(); assert.deepEqual(await mine(), [[2, 4], [6, 4]]); await tool('6', 'roll.glue'); await p.mouse.click(...await put(3, 14)); await settle(); assert.deepEqual(await mine(), [[2, 8]]);
  await tool('1', 'roll.select'); await p.keyboard.down('Alt'); await drag(await put(4, 14), await put(4, 17)); await p.keyboard.up('Alt'); assert.deepEqual(await mine(), [[2, 8], [2, 8]], 'Alt copies'); { const c = (await pat()).find(n => n.id === 0 && n.s === 2), key = await ev(() => document.querySelectorAll('.nekey')[17].getAttribute('aria-label')); assert.deepEqual([c.n, key], [79, 'G5'], 'a copy lands in the row under the pointer'); } await k('snap').selectOption('Off'); await settle(); await drag(await put(4, 17), await put(4.4, 17)); assert((await pat()).some(n => n.o > 20), 'off the grid'); await k('snap').selectOption('Step'); await settle(); await tool('2', 'roll.draw');
  for (let i = 0; i < 40 && await ev(() => window.S88Doc.canUndo()); ++i) await undo(); await same('every tool on the notes, undone'); assert.deepEqual(await ev(() => window.S88C.argErrors), []); }
  // a knob: one drag is one step
  await k('tr4').click(); await settle(); await tab('sound'); await settle(); await k('tracks.4.patch.cut').first().scrollIntoViewIfNeeded(); await settle(); const kn = await k('tracks.4.patch.cut').first().boundingBox(); await p.mouse.move(kn.x + 40, kn.y + 40); await p.mouse.down(); await p.mouse.move(kn.x + 40, kn.y + 90, { steps: 12 }); await p.mouse.up(); await settle();
  assert.notEqual(await ev(() => window.S88.song.tracks[4].patch.cut), JSON.parse(start).tracks[4].patch.cut); await undo(); await same('a knob turned is one step');
  // a sound from the list
  await k('sound').click(); await p.locator('.finder input[type=search]').first().fill('marimba'); await p.locator('.finder .row').filter({ hasText: /marimba/i }).first().click(); await p.locator('.finder [data-k=use]').first().click(); await settle(); assert.match(await ev(() => window.S88.song.tracks[4].patch.name), /marimba/i); await k('side').click(); await settle(); await undo(); await same('a sound chosen is one step');
  // a part, copied to vary: the first stays as it was
  await k('sec2').click({ button: 'right' }); await p.getByRole('menuitem', { name: /Copy to vary/ }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections.length), JSON.parse(start).sections.length + 1); await undo(); await same('a part copied is one step');
  // the editor's grid: the same height for every sound tab, every module on whole columns, the last at the right edge or past it, no control on another
  { for (const [t, tab] of [[3, 'mix'], [3, 'chords'], [3, 'moves'], [3, 'video']]) { await p.evaluate(([t, tab]) => { const U = window.S88Daw.ui; U.t = t; U.tab = tab; U.console = tab === 'mix'; window.S88Daw.paint(); }, [t, tab]); await settle(); await settle();
    const g = await ev(() => { const B = document.querySelector('.grid-lay'), r = B.getBoundingClientRect(), x0 = r.left + 20 - B.scrollLeft, pitch = (r.width - 40 + 10) / B.dataset.cols, l = [...B.children].map(e => e.getBoundingClientRect()), over = [...B.querySelectorAll('.g-cells')].some(c => { const q = [...c.children].map(e => e.getBoundingClientRect()); return q.some((a, i) => q.some((b, j) => j < i && a.left < b.right - 3 && b.left < a.right - 3 && a.top < b.bottom - 3 && b.top < a.bottom - 3)); });
      return { h: Math.round(r.height), off: Math.max(...l.map(q => Math.abs((q.left - x0) / pitch - Math.round((q.left - x0) / pitch)))), end: Math.round(l.at(-1).right + B.scrollLeft - r.right + 20), over, word: /\b(false|undefined|NaN)\b/.test(B.innerText) }; });
    assert(g.off < 0.02, tab + ' on the columns'); assert(g.end >= -2, tab + ' fills the width: ' + g.end); assert(!g.over && !g.word, tab); } }
  // the dock keeps its height, with a few settings in it and with all of them
  { const high = async wide => { await p.evaluate(wide => { Object.assign(window.S88Daw.ui, { t: 3, tab: 'sound', console: false, wide }); window.S88Daw.paint(); }, wide); await settle(); return ev(() => document.querySelector('.dv.grid-lay').offsetHeight); }; assert.equal(await high(true), await high(false), 'one height'); }
  // everything opens, and nothing goes past the page's edge, or nearer than 6 px to its own card's
  // (of a list that scrolls inside its card, it is the list that keeps off the card's edge)
  const spills = () => [...document.querySelectorAll('.body .card')].flatMap(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('.pl-knob, .pl-knob > span > svg, .pl-knob b, .pc-fd, .pc-fd b, .pl-fd, button, select, svg.mp, .eqpic')].filter(e => e.offsetWidth !== 0 && !e.closest('[data-scroll="desk"]')).map(e => { let s = e.parentElement; while (s !== c && !/auto|scroll/.test(getComputedStyle(s).overflowY)) s = s.parentElement; return [e, (s === c ? e : s).getBoundingClientRect()]; }).filter(([, q]) => q.width && (q.top < r.top + 5.5 || q.bottom > r.bottom - 5.5 || q.left < r.left + 3.5 || q.right > r.right - 3.5)).map(([e]) => (c.querySelector('h3')?.textContent || 'card') + ': ' + (e.textContent || e.tagName).slice(0, 20)); });
  for (const id of ['chords', 'mix', 'console', 'moves', 'effects', 'sound']) { await ev(id === 'console' ? () => { window.S88Daw.ui.console = true; } : () => { window.S88Daw.ui.console = false; }); await tab(id === 'console' ? 'mix' : id); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 1740, id); assert.deepEqual(await ev(spills), [], id + ': all inside its card'); }
  await same('looking changes nothing');
  // more opens sideways, on every sound: nothing is under the drawer's edge
  const flat = async why => { await settle(); assert(await ev(() => { const b = document.querySelector('.body'); return b.scrollHeight - b.clientHeight; }) < 2, why + ': sideways only'); assert.deepEqual(await ev(spills), [], why); };
  const patch = n => p.evaluate(n => { const D = window.S88Daw, A = window.S88App; D.ui.t = 3; D.ui.tab = 'sound'; D.ui.wide = true; D.ui.shut = false; const r = A.presetPicker({ t: 3, for: 'patch' }).named(n); window.S88Doc.dispatch(A.presetOps({ t: 3, for: 'patch' }, r.rec || r), { label: 'SOUND' }); D.paint(); }, n);
  // a modelled instrument is drawn, with every setting its model has and its microphones, opened or not
  await patch('Grand piano, model'); await flat('the piano'); for (const m of ['model3.0', 'filter3', 'shape3', 'env3', 'eq3']) { await k('open' + m).click(); await flat('the piano, ' + m); }
  await ev(() => { window.S88Daw.ui.open.clear(); window.S88Daw.paint(); }); await settle(); await ev(() => { document.querySelector('.body').scrollLeft = 0; }); await settle(); const inst = p.locator('[data-card=device3]'); assert.match(await inst.innerText(), /Grand piano/); assert(await inst.locator('svg.mp-near path').count() > 5, 'drawn');
  assert(await p.locator('[data-card="model3.0"] [role=slider]').count() > await ev(() => window.S88.kindFields(window.S88.song.tracks[3].patch.ops[0]).length), 'its own settings, and with More the rest');
  await inst.locator('[data-k="instrument.menu"]').click(); await p.getByRole('menuitem', { name: 'Put up two microphones' }).click(); await settle();
  const left = inst.getByRole('slider', {name: 'Left microphone, across'}), was = await ev(() => window.S88.song.tracks[3].patch.micLX ?? null), lb = await left.boundingBox(); await p.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2); await p.mouse.down(); await p.mouse.move(lb.x + 70, lb.y + 30, { steps: 5 }); await p.mouse.up(); await settle();
  assert.equal(await ev(() => window.S88.song.tracks[3].patch.micPair), 1, 'the pair is up'); assert.notEqual(await ev(() => window.S88.song.tracks[3].patch.micLX), was); assert.equal(await p.locator('[data-card=mics] .lamp').getAttribute('aria-pressed'), 'true'); await undo(); await undo(); await undo(); await same('an instrument, its microphones and a move of one are a step each');
  // a channel: mute, an effect put on and turned off and on, each a step; its settings are in Devices
  await ev(() => { Object.assign(window.S88Daw.ui, { t: 1, wide: false, console: false }); });
  await tab('mix');
  await settle();
  {
    const strip = p.locator('[data-strip=t1]'), mute = strip.getByRole('button', { name: /^Mute/ }), first = () => ev(() => window.S88.song.tracks[1].inserts.filter(x => x && x.type !== 'OFF').map(x => [x.type, x.on !== 0]));
    const had = await first();
    await mute.click();
    await settle();
    assert.equal(await mute.getAttribute('aria-pressed'), 'true');
    await undo();
    assert.equal(await mute.getAttribute('aria-pressed'), 'false');
    await k('mxt1.add').click();
    await p.getByRole('menuitem', { name: /^Noise gate/ }).click();
    await settle();
    assert.deepEqual(await first(), [...had, ['NOISE GATE', true]]);
    await tab('mix');
    await settle();
    const lamp = strip.getByRole('button', { name: /^Noise gate on/ });
    await lamp.click();
    await settle();
    assert.equal(await lamp.getAttribute('aria-pressed'), 'false');
    assert.deepEqual((await first()).at(-1), ['NOISE GATE', false]);
    await tab('sound');
    await flat('the devices of a channel');
    await undo();
    await undo();
    await same('an effect put on, and turned off, are a step each');
  }
  await ev(() => { window.S88Daw.ui.console = true; });
  await tab('mix');
  await settle();
  // the whole song's compressor: lit when in, its settings by their commands, and its lights show what it takes off
  { const lampB = p.locator('[data-card=song]').getByRole('button', { name: /^Compressor/ }), ids = () => ev(() => window.S88C.ran.slice(-1).map(r => r.id)[0]);
    await lampB.click(); await settle(); assert.equal(await lampB.getAttribute('aria-pressed'), 'true'); assert.equal(await ev(() => window.S88.song.mix.bus), 1);
    await ev(() => window.S88App.editBy([window.S88Ops.set(['mix', 'busThr'], -40)], 'THRESHOLD')); assert.equal(await ids(), 'mix.busThr');
    await k('play').click(); await p.waitForFunction(() => document.querySelectorAll('.gr[data-gr=bus] i.on').length > 0, null, { timeout: 20000 }); await k('play').click(); await settle();
    await undo(); await undo(); await same('the compressor and its threshold are a step each'); }
  // a BBD from the Echo list is an echo, says so, and can be a chorus
  await ev(() => { window.S88Daw.ui.t = 2; window.S88Daw.paint(); }); await settle(); await tab('effects'); await settle(); await k('addfx').click(); await p.getByRole('menuitem', { name: 'BBD' }).click(); await settle();
  const bbd = () => ev(() => window.S88.song.tracks[2].inserts.find(x => x.type === 'BBD').mode); assert.equal(await bbd(), 3); await p.getByRole('combobox', { name: 'BBD mode' }).selectOption('Chorus 1'); await settle(); assert.equal(await bbd(), 0); assert.deepEqual(await ev(spills), []); await undo(); await undo(); await same('an effect and its mode are a step each');
  // a console: chosen, turned, read, taken off, and one step each
  await tab('mix'); await settle(); await k('desk').click(); await p.getByRole('menuitemradio', { name: /Dry layers/ }).click(); await p.waitForFunction(() => window.S88.song.console && !document.querySelector('.say')?.textContent.includes('Mixing'), null, { timeout: 30000 }); await settle();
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
