// The DAW page (ui/daw.html): a song played, a note written, moved and taken out, a knob turned as one step of undo, a
// sound chosen, parts repeated and varied, a remix recorded, a song written from nothing, kept over a reload, and exported.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
const url = new URL('daw.html', studio()).href, k = s => p.locator(`[data-k="${s}"]`), ev = f => p.evaluate(f), ready = () => p.waitForFunction(() => window.S88Daw?.ready && document.querySelector('.draw'), null, { timeout: 60000 }), settle = () => p.waitForTimeout(250);
const undo = async () => { await p.getByRole('button', { name: 'Undo' }).click(); await settle(); };
try {
  await p.goto(url); await ready(); await settle();
  // (the scene and patterns playing last are a place in the song, not the song)
  const song = () => ev(() => JSON.stringify({ ...window.S88.song, curScene: 0, tracks: window.S88.song.tracks.map(t => ({ ...t, cur: 0 })) })), start = await song();
  const same = async why => { const now = await song(); if (now === start) return; const A = JSON.parse(start), B = JSON.parse(now), d = Object.keys({ ...A, ...B }).filter(q => JSON.stringify(A[q]) !== JSON.stringify(B[q])); assert.fail(why + ': ' + d.join() + ' differ'); };
  // it plays, and it stops
  await k('play').click(); await p.waitForFunction(() => window.S88.masterMeter > 0.01, null, { timeout: 20000 }); await k('play').click(); await settle(); assert.equal(await ev(() => window.S88App.playing()), false);
  // a note: written, moved, taken out
  await k('c1.0').click(); await settle();
  const pat = () => ev(() => { const s = window.S88.song, U = window.S88Daw.ui, sc = s.scenes.find(x => x.id === s.sections[U.k].scene); return s.tracks[U.t].patterns[sc.pats[U.t]].notes; });
  const n0 = await pat(), box = await k('roll').boundingBox(), w = (box.width - 104) / 32, at = (s, r) => [box.x + 104 + (s + 0.5) * w, box.y + (r + 0.5) * 31];
  const free = Array.from({ length: 30 }, (_, s) => s).find(s => !n0.some(n => n.n === 3 && Math.abs(n.s - s) < 3)); assert(free >= 0);
  await p.mouse.click(...at(free, 3)); await settle(); let n = await pat(); assert.equal(n.length, n0.length + 1); assert(n.some(x => x.s === free && x.n === 3));
  await p.mouse.move(...at(free, 3)); await p.mouse.down(); await p.mouse.move(...at(free + 1, 3), { steps: 4 }); await p.mouse.move(...at(free + 1, 1), { steps: 4 }); await p.mouse.up(); await settle();
  assert((await pat()).some(x => x.s === free + 1 && x.n === 1), 'moved'); await p.keyboard.press('Delete'); await settle(); assert.equal((await pat()).length, n0.length);
  await undo(); await undo(); await undo(); await same('three edits of a note are three steps');
  // a knob: one drag is one step
  await k('tr4').click(); await settle(); await k('This sound:sound').click(); await settle(); const kn = await k('tracks.4.patch.cut').first().boundingBox(); await p.mouse.move(kn.x + 40, kn.y + 40); await p.mouse.down(); await p.mouse.move(kn.x + 40, kn.y + 90, { steps: 12 }); await p.mouse.up(); await settle();
  assert.notEqual(await ev(() => window.S88.song.tracks[4].patch.cut), JSON.parse(start).tracks[4].patch.cut); await undo(); await same('a knob turned is one step');
  // a sound from the list
  await k('sound').click(); await p.getByRole('searchbox').fill('marimba'); await p.locator('.browse li button').first().click(); await settle(); assert.match(await ev(() => window.S88.song.tracks[4].patch.name), /marimba/i); await p.getByRole('button', { name: 'Done' }).click(); await settle(); await undo(); await same('a sound chosen is one step');
  // a part, copied to vary: the first stays as it was
  await k('sec2').click(); await settle(); await k('sec2').click(); await p.getByRole('menuitem', { name: /Copy to vary/ }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections.length), JSON.parse(start).sections.length + 1); await undo(); await same('a part copied is one step');
  // everything opens, and nothing goes past the page's edge, or nearer than 6 px to its own card's
  const spills = () => [...document.querySelectorAll('.body .card')].flatMap(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('.pl-knob, .pl-knob > span > svg, .pl-knob b, .pc-fd, .pc-fd b, .pl-fd, button, select, svg.mp, .eqpic')].filter(e => e.offsetWidth !== 0 && !e.closest('[data-scroll="desk"]')).map(e => [e, e.getBoundingClientRect()]).filter(([, q]) => q.width && (q.top < r.top + 5.5 || q.bottom > r.bottom - 5.5 || q.left < r.left + 3.5 || q.right > r.right - 3.5)).map(([e]) => (c.querySelector('h3')?.textContent || 'card') + ': ' + (e.textContent || e.tagName).slice(0, 20)); });
  for (const id of ['Whole song:chords', 'Whole song:mix', 'Whole song:moves', 'This sound:effects', 'This sound:sound', 'How much to show:1', 'How much to show:2']) { await k(id).click(); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 1440, id); assert.deepEqual(await ev(spills), [], id + ': all inside its card'); }
  await same('looking changes nothing');
  // more opens sideways, on every sound: nothing is under the drawer's edge
  const flat = async why => { await settle(); assert(await ev(() => { const b = document.querySelector('.body'); return b.scrollHeight - b.clientHeight; }) < 2, why + ': sideways only'); assert.deepEqual(await ev(spills), [], why); };
  const patch = n => p.evaluate(n => { const D = window.S88Daw, A = window.S88App; D.ui.t = 3; D.ui.tab = 'sound'; const r = A.presetPicker({ t: 3, for: 'patch' }).named(n); window.S88Doc.dispatch(A.presetOps({ t: 3, for: 'patch' }, r.rec || r), { label: 'SOUND' }); D.paint(); }, n);
  // a modelled instrument is drawn, with every setting its model has and its microphones, in Simple too
  await patch('Grand piano, model'); for (const m of [0, 1, 2]) { await p.evaluate(m => { window.S88Daw.ui.more = m; window.S88Daw.paint(); }, m); await flat('the piano, ' + m); }
  await ev(() => { window.S88Daw.ui.more = 0; window.S88Daw.paint(); }); await settle(); const inst = p.locator('[data-card=instrument]'); assert.match(await inst.innerText(), /Grand piano/); assert(await inst.locator('svg.mp-near path').count() > 5, 'drawn');
  assert.equal(await p.locator('[data-card=model0] [role=slider]').count(), await ev(() => window.S88.kindFields(window.S88.song.tracks[3].patch.ops[0]).length));
  const left = inst.getByRole('slider', { name: 'Left microphone' }), was = await ev(() => window.S88.song.tracks[3].patch.micLX ?? null), lb = await left.boundingBox(); await p.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2); await p.mouse.down(); await p.mouse.move(lb.x + 70, lb.y + 30, { steps: 5 }); await p.mouse.up(); await settle();
  assert.equal(await ev(() => window.S88.song.tracks[3].patch.micPair), 1, 'a microphone moved is on'); assert.notEqual(await ev(() => window.S88.song.tracks[3].patch.micLX), was); assert.equal(await p.locator('[data-card=mics] .lamp').getAttribute('aria-pressed'), 'true'); await undo(); await undo(); await same('an instrument and its microphone are a step each');
  // a channel: lit buttons put its EQ, gate and compressor in and out, and it opens sideways
  await k('Whole song:mix').click(); await settle(); const ch = p.locator('[data-card=ch1]'), lit = n => ch.getByRole('button', { name: n }), on = n => lit(n).getAttribute('aria-pressed');
  await lit(/^Mute/).click(); await settle(); assert.equal(await on(/^Mute/), 'true'); await undo(); assert.equal(await on(/^Mute/), 'false'); await lit(/^Noise gate/).click(); await settle(); assert.equal(await on(/^Noise gate/), 'true'); assert.equal(await ev(() => window.S88.song.tracks[1].inserts[0].type), 'NOISE GATE'); assert.equal(await ch.getByRole('region', { name: /^EQ/ }).getByRole('slider').count(), 8); await flat('a channel open');
  await lit(/^Noise gate/).click(); await settle(); assert.equal(await on(/^Noise gate/), 'false'); await undo(); await undo(); await same('in and out are a step each'); await k('How much to show:1').click(); await flat('every channel open'); assert.equal(await p.getByRole('region', { name: /^EQ/ }).count(), (await ev(() => window.S88.song.tracks.length)) + 1); await k('How much to show:0').click(); await settle();
  // a BBD from the Echo list is an echo, says so, and can be a chorus
  await ev(() => { window.S88Daw.ui.t = 2; window.S88Daw.paint(); }); await settle(); await k('This sound:effects').click(); await settle(); await k('addfx').click(); await p.getByRole('menuitem', { name: 'BBD' }).click(); await settle();
  const bbd = () => ev(() => window.S88.song.tracks[2].inserts.find(x => x.type === 'BBD').mode); assert.equal(await bbd(), 3); await p.getByRole('combobox', { name: 'BBD mode' }).selectOption('Chorus 1'); await settle(); assert.equal(await bbd(), 0); assert.deepEqual(await ev(spills), []); await undo(); await undo(); await same('an effect and its mode are a step each');
  // a console: chosen, turned, read, taken off, and one step each
  await k('Whole song:mix').click(); await settle(); await k('desk').click(); await p.getByRole('menuitemradio', { name: /Dry layers/ }).click(); await p.waitForFunction(() => window.S88.song.console && !document.querySelector('.say')?.textContent.includes('Mixing'), null, { timeout: 30000 }); await settle();
  assert.equal(await ev(() => window.S88.song.console.name), 'Dry layers'); await k('deskWhy').click(); await settle(); assert((await p.locator('[data-card="console-why"]').innerText()).length > 200); await k('deskWhy').click(); await settle();
  await k('desk').click(); await p.getByRole('menuitemradio', { name: 'No console' }).click(); await p.waitForFunction(() => !window.S88.song.console); await settle(); await undo(); assert.equal(await ev(() => window.S88.song.console.name), 'Dry layers'); await undo(); await same('a console is one step');
  // the song heard on something else, a master by era, a microphone: chosen, and gone again
  await k('listen').click(); await p.getByRole('menuitemradio', { name: /AM radio/ }).click(); await settle(); assert.equal(await ev(() => window.S88App.listening), 'AM radio'); await same('listening changes nothing'); await k('listen').click(); await p.getByRole('menuitemradio', { name: 'These speakers' }).click(); await settle();
  await k('era').click(); await p.getByRole('menuitemradio', { name: /LP, 1975/ }).click(); await p.waitForFunction(() => window.S88.song.console?.era === 'LP, 1975'); await settle(); await undo(); await same('a master is one step');
  await k('desk').click(); await p.getByRole('menuitemradio', { name: /Live room/ }).click(); await p.waitForFunction(() => window.S88.song.console); await settle(); await k('deskWhy').click(); await settle(); await k('mic1').click(); await p.getByRole('menuitemradio', { name: /Ribbon/ }).click(); await p.waitForFunction(() => window.S88.song.tracks[1].mic); await settle(); await k('deskWhy').click(); await settle(); await undo(); await undo(); await same('a microphone is one step');
  // a remix, recorded: it is the arrangement, and undo brings the old one back
  await k('View:remix').click(); await settle(); await p.locator('.rec').click(); await p.waitForFunction(() => window.S88App.playing()); await k('sc3').click(); await p.waitForFunction(() => window.S88Daw.ui.rec && window.S88Daw.ui.rec.bars.length > 3, null, { timeout: 30000 });
  const mv = await k('mv0').boundingBox(); await p.mouse.move(mv.x + 30, mv.y + 30); await p.mouse.down(); await p.waitForTimeout(500); await p.mouse.up();
  await p.locator('.rec').click(); await settle(); const made = await ev(() => window.S88.song.sections); assert(made.length >= 2 && made.length < 6, JSON.stringify(made)); await undo(); await same('a remix is one step');
  // a song from nothing, still there after a reload, and out as a MIDI file and sound
  await k('song').click(); await p.getByRole('menuitem', { name: 'New song' }).click(); await settle(); assert.equal(await ev(() => window.S88.song.tracks.length), 4);
  const r2 = await k('roll').boundingBox(); await p.mouse.click(r2.x + 104 + 8, r2.y + 12); await p.waitForTimeout(1000); await p.reload(); await ready(); await settle();
  assert.deepEqual(await ev(() => [window.S88.song.name, window.S88.song.tracks[0].patterns[0].notes.length]), ['NEW SONG', 1]);
  for (const o of [{ mix: false, midi: 'written' }, { mix: true, format: '24' }]) { const f = await p.evaluate(async o => { const r = await window.S88ExportPage.run(o, { keep: true }); return [r.name, r.blob.size]; }, o); assert(f[1] > 60, f.join()); }
  // on a phone
  await p.setViewportSize({ width: 390, height: 844 }); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errors, []); console.log('the DAW: ok');
} catch (e) { console.error(errors.join('\n')); throw e; } finally { await b.close(); }
