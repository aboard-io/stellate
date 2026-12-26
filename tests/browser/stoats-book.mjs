// Stoats and its book of patterns, at a phone's width and a desk's: look for one, hear it twice round while the stoats listen,
// build it by ear, ask for hints and for a look, finish it, and put it in the song. SHOTS=folder node tests/browser/run.mjs stoats-book
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'); await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
async function play([width, height]) {
  const phone = width < 700, context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 }), asked = [];
  context.on('request', q => { if (/\/stoats\/\w+\.json/.test(q.url())) asked.push(q.url()); });
  const p = await room(context, 'lab:stoats', { errors }), shot = name => p.page.screenshot({ path: join(shots, `stoats-book-${name}-${width}.png`) }), words = () => p.locator('.st-words').textContent();
  const press = async at => { const b = await p.locator(at).first(); if (phone) await b.tap(); else await b.click(); };
  // big enough for a thumb, and nothing runs off the side
  const fits = async what => { const bad = await p.evaluate(phone => { const small = [...document.querySelectorAll('.st button, .st input')].filter(e => e.checkVisibility() && !e.closest('[hidden], [inert]')).map(e => [e.dataset.k || e.dataset.id || e.dataset.family || e.textContent.slice(0, 20), e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < (phone ? 44 : 36) || r.width < (phone ? 44 : 36) || r.right > innerWidth + 1 || r.left < -1)).map(([k, r]) => `${k} ${Math.round(r.width)}x${Math.round(r.height)}`), wide = [document.documentElement, ...document.querySelectorAll('.st-pages, .st-head')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className || 'page'); return small.concat(wide); }, phone); assert.deepEqual(bad, [], what + ' at ' + width); };
  // the book: opened by itself, by family, by a word and by a filter
  await p.waitForSelector('.st-tile'); assert.equal(new Set(asked).size, 25); await fits('the shelf'); await shot('shelf'); assert.equal(await p.locator('.st-tile').count(), 24);
  await press('[data-k=path]'); assert(await p.locator('.st-one').count() >= 200); assert.match(await p.locator('.st-one').first().textContent(), /Four on the floor/); await fits('the path'); await press('[data-k=back]');
  await p.fill('[data-k=find]', 'dembow'); assert(await p.locator('.st-one').count() >= 1); await p.fill('[data-k=find]', ''); await press('[data-k=by-metre]'); await p.getByRole('menuitemradio', { name: 'Fives, sevens and others' }).click(); assert(await p.locator('.st-one').count() >= 10); await fits('what is found'); await shot('found'); await press('[data-k=clear]');
  await press('[data-family=rock]'); await fits('a family'); await shot('family'); await press('[data-id=rock-first]');
  // it is heard twice round, everybody listens, and the hill is bare
  await p.waitForFunction(() => S88App.playing()); assert.match(await words(), /^Listen\./); assert.equal(await p.locator('[data-k=listen].on').count(), 1); await p.waitForTimeout(2500); await shot('listen'); await fits('the hill');
  const paths = () => p.evaluate(() => { const s = S88App.stoats, at = s.place(), v = s.view(S88.song, at.t, at.p); return Object.fromEntries(v.lines.filter(q => q.hits).map(q => [q.who, s.text(q)])); });
  const goal = await p.evaluate(() => S88App.stoats.level().goal); assert.deepEqual(await paths(), {}); assert.equal(await p.locator('.st-cell[aria-label$="Nothing"]').count(), await p.locator('.st-cell').count(), 'the pattern is told before it is asked for');
  const t0 = Date.now(); await p.waitForFunction(() => !S88App.playing(), null, { timeout: 15000 }); assert(Date.now() - t0 < 9000); await p.waitForTimeout(150); assert.match(await words(), /Tap your foot/);
  // hints: how to hear it, whereabouts, plainly
  const said = [await words()]; for (let i = 0; i < 2; ++i) { await press('[data-k=hint]'); said.push(await words()); } assert.equal(new Set(said).size, 3); assert.doesNotMatch(said[0] + said[1], /^Put a/); assert.match(said[2], /^Put a \w+ on \d/); await shot('hint');
  // one drum alone and slowly
  await press('[data-k=slow]'); await press('[data-k=alone]'); await p.getByRole('menuitem', { name: 'Snare' }).click(); await p.waitForTimeout(300); assert.match(await words(), /Just the snare/);
  const heard = await p.evaluate(() => { const s = S88.previewPattern(S88.song), at = S88App.stoats.place(); return [s.bpm, new Set(s.tracks[at.t].patterns[at.p].notes.map(n => n.n)).size]; }); assert.equal(heard[1], 1); assert(heard[0] < 80); await press('[data-k=listen]'); await press('[data-k=slow]'); await p.waitForFunction(() => !S88App.playing(), null, { timeout: 3000 });
  // a look: the pattern is there, cannot be written on, and goes away
  await press('[data-k=show]'); await p.getByRole('menuitem', { name: 'All of the drums' }).click(); await p.waitForTimeout(400); assert(await p.locator('.st-cell[aria-label$=": Hit"], .st-cell[aria-label$=": Loud"]').count() >= 6); assert.deepEqual(await paths(), {}); await shot('look');
  await p.waitForFunction(() => !document.querySelector('.st-grid.peek'), null, { timeout: 8000 }); assert.equal(await p.locator('.st-cell[aria-label$="Nothing"]').count(), await p.locator('.st-cell').count());
  // built with a finger or a mouse. What is done is answered
  const names = { maud: 'Kick', orrin: 'Snare', tick: 'Hat' }, tap = async (who, s) => { const b = await p.locator(`.st-cell[aria-label^="${names[who]}, "][data-step="${s}"]`); await b.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(60); const q = await b.boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2; if (phone) await p.page.touchscreen.tap(x, y); else await p.page.mouse.click(x, y); await p.waitForTimeout(60); };
  let first = true; for (const who of ['orrin', 'maud', 'tick']) for (const [s, c] of [...goal[who]].entries()) if (c !== '.') { await tap(who, s); if (c === 'X' || c === 'o') await tap(who, s); if (c === 'o') await tap(who, s); if (first) { first = false; assert.match(await words(), /Your snare on \d is right/); } if (who === 'maud' && s === 0) await shot('build'); }
  assert.deepEqual(await paths(), goal); await p.waitForFunction(() => document.querySelector('.st').dataset.won === '1'); assert.match(await words(), /You built it/); await p.waitForTimeout(500); await shot('built'); await fits('the end'); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('s88.stoats'))['rock-first']), 1);
  // into the song, as a clip of its own
  await press('[data-k=mine]'); await press('.st-next [data-k=keep]'); const clip = await p.evaluate(() => { const tr = S88.song.tracks.find(x => x.name === 'ROCK FIRST'); return tr && [tr.patterns[0].notes.length, S88.song.scenes.filter(x => x.pats[S88.song.tracks.indexOf(tr)] === 0).length]; }); assert.deepEqual(clip, [Object.values(goal).join('').replace(/\./g, '').length, 1]); assert.match(await words(), /track of its own/);
  // on to the next: another pattern, bare, and heard at once
  await press('[data-k=next]'); await p.waitForFunction(() => S88App.playing()); assert.notEqual(await p.evaluate(() => S88App.stoats.level().id), 'rock-first'); assert.deepEqual(await paths(), {}); await press('[data-k=listen]');
  // from three drums to five: the picture is made anew, and nothing is drawn on the old one
  await press('[data-k=level]'); await p.fill('[data-k=find]', 'Batucada'); await press('[data-id=samba-batucada]'); await p.waitForFunction(() => S88App.playing()); await p.waitForTimeout(1200); assert.deepEqual(errors, []); await press('[data-k=listen]');
  // a bar of seven, folded where a beat begins; and about it
  await press('[data-k=level]'); await p.fill('[data-k=find]', 'Seven-eight rock'); await press('[data-id=odd-seven-rock]'); await p.waitForTimeout(700); await press('[data-k=listen]'); const beats = await p.locator('.st-beat').allTextContents(); assert.deepEqual(beats.slice(0, 3), ['1', '2', '3']); await shot('seven');
  await press('[data-k=more]'); await p.getByRole('menuitem', { name: 'About this pattern' }).click(); assert.match(await p.locator('.st-about').textContent(), /What to listen for.*Why it moves people.*It comes from/s); await fits('about it'); await shot('about');
  await p.page.keyboard.press('Escape'); await p.page.keyboard.press('Escape'); assert.equal(await p.locator('.st-shelf').isVisible(), false);
  await context.close();
}
try { await Promise.all([[390, 844], [1440, 900]].map(play)); assert.deepEqual(errors, []); console.log('stoats: patterns heard and built at both sizes'); } finally { await browser.close(); }
