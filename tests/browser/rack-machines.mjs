// The drum machines in a rack (docs/RACKS.md, Whole instruments): two of a kind beside each other are two, each with its beat, its kit
// and its knobs under the hand; one gesture is one step back; a drum track's own machine stays as it is when a module is put beside
// it; what the keys play changes hands from its menu; a rack that is only looked at leaves nothing; and a phone holds it.
// SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs rack-machines
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.screenshot({ path: join(DIR, name + '.png') });
const add = async (p, def) => { const n = await p.locator('.rk-case .rk-mod, .rk-case .wh-unit').count(); await p.evaluate(async d => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: typeof d === 'string' ? RS.state.data.modules.find(x => x.title === d) : d }); }, def); await p.waitForFunction(k => document.querySelectorAll('.rk-case .rk-mod, .rk-case .wh-unit').length > k, n); };
const undo = async p => { await p.evaluate(() => { window.S88RackStudio.act('undo'); }); await p.waitForTimeout(200); }, depth = p => p.evaluate(() => window.S88Doc.history.length);
const unit = name => `.wh-unit[data-wh="${name}"]`;
/** what the machine NAME of the shown track plays, and its kick's length */
const beat = (p, name) => p.evaluate(n => { const s = window.S88.song, t = window.S88RackStudio.state.track, T = window.S88RackTracks, l = T.list(s, t).find(q => q.node.mod === n), tr = T.seen(s, t, l.id).tracks[t]; return { beat: tr.patterns[tr.cur || 0].notes.map(q => q.n + '@' + q.s + (q.a ? '!' : '')).join(' '), long: tr.kit[0].ops[0].env.d }; }, name);
const mid = async (p, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); const b = await p.locator(sel).first().boundingBox(); assert(b, sel + ' is on the page'); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (p, sel, dy) => { const [x, y] = await mid(p, sel); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 5; ++i) await p.mouse.move(x, y + dy * i / 5); await p.mouse.up(); await p.waitForTimeout(300); };
const step = (name, i) => unit(name) + ` [data-cl-step="${i}"]`, lit = (p, name) => p.evaluate(n => [...document.querySelectorAll(`.wh-unit[data-wh="${n}"] [data-cl-step].is-on`)].map(b => b.dataset.clStep).join(), name);
try {
  const errors = [], p = await room(browser, 'rack:sb-fm6', { errors, viewport: { width: 1440, height: 900 } });
  await p.waitForSelector('.wh-sheet'); await add(p, { whole: 'boom' }); await add(p, { whole: 'boom' }); const [A, B] = await p.evaluate(() => [...document.querySelectorAll('.wh-unit:has(.cl-boom)')].map(e => e.dataset.wh)); assert(A && B && A !== B, 'two, each with its name');

  // ---- two of a kind: each its own beat, voice, accents and knobs, and one Undo for one gesture
  const d0 = await depth(p); await p.locator(step(A, 0)).click(); await p.locator(step(A, 4)).click(); await p.locator(step(B, 2)).click(); assert.equal(await depth(p), d0 + 3);
  assert.equal((await beat(p, A)).beat, '0@0 0@4'); assert.equal((await beat(p, B)).beat, '0@2'); await p.waitForTimeout(150); assert.equal(await lit(p, A), '0,4'); assert.equal(await lit(p, B), '2', 'each shows its own');
  await p.locator(unit(B) + ' [data-cl-voice="1"]').click(); await p.locator(step(B, 6)).click(); await p.locator(step(A, 8)).click(); assert.equal((await beat(p, B)).beat, '0@2 1@6'); assert.equal((await beat(p, A)).beat, '0@0 0@4 0@8', 'the voice in hand is one machine’s');
  const la = (await beat(p, A)).long, lb = (await beat(p, B)).long, d1 = await depth(p), knob = `[data-rk-node="KICK"][data-rk-param="DECAY"] .pt-hit`; await drag(p, unit(B) + ' ' + knob, -40);
  assert((await beat(p, B)).long > lb * 1.1, 'its kick is longer'); assert.equal((await beat(p, A)).long, la, 'and the other’s is not'); assert.equal(await depth(p), d1 + 1, 'one step'); await undo(p); assert.equal((await beat(p, B)).long, lb);
  await undo(p); assert.equal((await beat(p, A)).beat, '0@0 0@4'); assert.equal(await lit(p, A), '0,4', 'and its panel says so'); await shot(p, 'two');
  // by key, and a control of every kind has a name
  await p.locator(step(B, 6)).focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space'); assert.equal((await beat(p, B)).beat, '0@2 1@6 1@7'); assert.equal(await p.evaluate(() => [...document.querySelectorAll('.wh-unit button, .wh-unit [role=slider]')].filter(e => !(e.getAttribute('aria-label') || e.textContent || '').trim()).length), 0);

  // ---- its jacks have their names
  const jack = (name, j) => unit(name) + ` [data-rk-jack][aria-label^="${name} ${j},"]`; assert.equal(await p.locator(jack(A, 'OUT L')).count(), 1); assert.equal(await p.locator(jack(A, 'STRIKE BD')).count() + await p.locator(jack(A, 'BD')).count() > 0, true);

  // ---- its menu: its kit, and who has the keys
  await p.locator(unit(B) + ' .wh-name').click(); await p.waitForSelector(unit(B) + '.is-sel'); await p.waitForSelector('[data-rk-unit=keys]'); await shot(p, 'menu');
  await p.locator('[data-rk-unit=keys]').click(); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => window.S88RackTracks.front(window.S88.song, window.S88RackStudio.state.track) !== 'rack'), true, 'it has the keys'); assert.equal((await beat(p, B)).beat, '0@2 1@6 1@7', 'and its beat'); assert.equal((await beat(p, A)).beat, '0@0 0@4');
  await p.locator(step(B, 9)).click(); assert.equal((await beat(p, B)).beat, '0@2 1@6 1@7 1@9', 'still its own under the hand'); await undo(p); await undo(p); assert.equal(await p.evaluate(() => window.S88RackTracks.front(window.S88.song, window.S88RackStudio.state.track)), 'rack');

  // ---- taken out, it is gone with its beat, and back with one Undo
  if (!await p.locator(unit(B) + '.is-sel').count()) await p.locator(unit(B) + ' .wh-name').click(); await p.locator('[data-rk-act=remove]').click(); await p.waitForSelector(unit(B), { state: 'detached' }); assert.equal(await p.evaluate(() => Object.keys(window.S88.song.tracks[window.S88RackStudio.state.track].units).length), 1); await undo(p); await p.waitForSelector(unit(B)); assert.equal((await beat(p, B)).beat, '0@2 1@6 1@7');

  // ---- a phone
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(700); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the page keeps still'); await p.locator(unit(A)).scrollIntoViewIfNeeded(); await shot(p, 'phone');
  await p.setViewportSize({ width: 1440, height: 900 });

  // ---- a drum track's own machine: a module beside it leaves it as it is, and it is the same track after Undo
  await p.enter('room:face'); await p.evaluate(async () => { const k = (await fetch('presets/kits.json').then(r => r.json())).find(x => x.name === 'Boom machine kit'), M = window.S88, s = JSON.parse(JSON.stringify(M.song)), t = M.newTrack(0, { name: 'BEAT', mode: 3, level: 80, kit: k.kit.map(M.patch) }); s.tracks = [t]; s.scenes = s.scenes.map(x => ({ ...x, pats: [0] })); window.S88Doc.load(s); const g = window.S88Surface.page.g; g.U.t = 0; g.paint(); });
  await p.waitForSelector('.cl-boom .hw-ctl'); await p.waitForTimeout(500); await shot(p, 'alone'); const track = () => p.evaluate(() => JSON.stringify(window.S88.song.tracks[0])), was = await track();
  const face = () => p.evaluate(() => { const f = document.querySelector('.cl-boom'), a = f.getBoundingClientRect(), k = a.width / f.offsetWidth; return [...f.querySelectorAll('[data-rk-node], [data-cl-step], [data-cl-voice]')].map(e => { const r = e.getBoundingClientRect(); return [(r.left - a.left) / k, (r.top - a.top) / k, r.width / k].map(v => Math.round(v)).join(' '); }).join('|'); });
  const f0 = await face(); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit .cl-boom'); await p.waitForTimeout(400); const f1 = await face(); assert.equal(f1.split('|').length, f0.split('|').length); f1.split('|').forEach((v, i) => v.split(' ').forEach((x, j) => assert(Math.abs(x - f0.split('|')[i].split(' ')[j]) <= 1, 'where it was: ' + v + ' ' + f0.split('|')[i]))); await shot(p, 'beside');
  await p.locator('.cl-boom [data-cl-step="3"]').click(); assert.equal(await p.evaluate(() => window.S88.song.tracks[0].patterns[0].notes.map(q => q.n + '@' + q.s).join()), '0@3'); await undo(p); await undo(p); await p.waitForSelector('.wh-unit', { state: 'detached' }); assert.equal(await track(), was, 'as it was');

  // ---- from the shelf of racks, opened only to look at: nothing of it stays in the song; a step pressed on it does
  const song = () => p.evaluate(() => { const s = window.S88Doc.song || window.S88.song; return JSON.stringify([s.tracks.map(t => [t.name, t.mode]), s.micro.filter(Boolean).length]); }), s0 = await song();
  await p.enter('rack:club'); await p.waitForSelector('.cl-club [data-cl-step="0"]'); await shot(p, 'shelf'); assert.equal(await p.evaluate(() => window.S88.song.tracks.length), 2); await p.enter('room:face'); await p.waitForTimeout(300); assert.equal(await song(), s0, 'only looked at');
  await p.enter('rack:club'); await p.waitForSelector('.cl-club [data-cl-step="0"]'); await add(p, { whole: 'boom' }); await p.locator('.cl-club [data-cl-step="0"]').click(); await p.locator('.cl-boom [data-cl-step="1"]').click();
  assert.deepEqual(await p.evaluate(() => { const s = window.S88.song, t = window.S88RackStudio.state.track; return [0, 1].map(i => window.S88RackTracks.list(s, t)[i]).map(q => window.S88RackTracks.seen(s, t, q.id).tracks[t].patterns[0].notes.map(n => n.n + '@' + n.s).join()); }), ['0@0', '0@1']);
  // both play by the song’s clock: the lamp that is turned over goes along both, a jump moves both, and Stop leaves none
  const heads = () => p.evaluate(() => [...document.querySelectorAll('.wh-unit [data-cl-head]')].map(e => e.getAttribute('visibility'))); await p.locator('.cl-club [data-cl-run="start"]').click(); await p.waitForFunction(() => window.S88.status.transport.playing); await p.waitForTimeout(400); await shot(p, 'plays');
  assert.deepEqual(await heads(), ['visible', 'visible']); await p.locator('.cl-club [data-cl-run="stop"]').click(); await p.waitForFunction(() => [...document.querySelectorAll('.wh-unit [data-cl-head]')].every(e => e.getAttribute('visibility') === 'hidden'));
  await p.enter('room:face'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => window.S88.song.tracks.length), 2, 'changed, it is the song’s'); await p.enter('rack:club'); await p.waitForSelector('.cl-club'); assert.equal(await p.evaluate(() => window.S88.song.tracks.length), 2, 'and opened again it is that one'); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(700); await shot(p, 'shelf-390');

  assert.deepEqual(errors, []); console.log('the drum machines in a rack: OK');
} finally { await browser.close(); }
