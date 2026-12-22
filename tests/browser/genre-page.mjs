// The page of a genre (ui/genre-page.js): a change to each picture is in the script, a change to the script is in the
// pictures, and what plays is the song of the script as it is now. Then a mistake, completion, UNDO, a genre between two,
// a reload, 390 px and the keys.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const thrown = []; page.on('pageerror', e => { if (/genre-|doc-page/.test(e.stack || '')) thrown.push(e.stack); });
const ok = s => console.log('ok   ' + s), src = () => page.locator('.gp-code textarea').inputValue(), k = n => page.locator('[data-k="' + n + '"]');
const now = f => page.evaluate(f), ready = async () => { await page.waitForFunction(() => { const n = window.S88GenrePage?.now; return n && n.song && n.near && n.whole; }, null, { timeout: 60000 }); };
const rest = () => page.waitForTimeout(150), whole = async p => { await rest(); return page.evaluate(p => window.S88GenreSpl.get(window.S88GenrePage.now.whole, p), p); };
try {
  await page.goto(studio() + '#/open/genre/house'); await ready();

  await k('kick2').click(); assert.deepEqual(await whole('drums.kick'), [0, 2, 4, 8, 12]); assert.match(await src(), /kick: \[0, 2, 4, 8, 12\]/);
  await k('kick2').click(); assert.deepEqual((await whole('drums.kick'))[1], { at: 2, hard: true });
  await k('chance').click(); await k('kick2').click(); assert.deepEqual((await whole('drums.kick'))[1], { at: 2, hard: true, chance: 75 });
  await k('kick2').press('3'); assert.equal((await whole('drums.kick'))[1].chance, 30); await k('kick2').press('ArrowRight'); assert.equal(await now(() => document.activeElement.dataset.k), 'kick3');
  await k('never').click(); await k('kick5').click(); assert.deepEqual(await whole('drums.never'), { kick: [5] });
  ok('the drums: a hit, how hard, how often, never, and the keys');

  await k('tempo').fill('126'); await k('tempo+').fill('4'); assert.deepEqual(await whole('tempo'), [122, 130]);
  await k('swing').fill('60'); assert.equal(await whole('feel.swing'), 60);
  await k('deg4').click(); await k('deg1').press('Enter'); assert.deepEqual((await whole('harmony.verse'))[0].slice(0, 2), [4, 1]);
  ok('tempo, swing and a progression');
  await k('fills').click(); assert.equal(await whole('drums.steady'), true); await k('fills').click(); assert.equal(await whole('drums.steady'), false);
  await k('hit').click(); await k('round+').click(); await k('kick6').click(); assert.ok((await whole('drums.then'))[1].kick.includes(6)); assert.ok(!(await whole('drums.kick')).includes(6)); await k('round-').click(); assert.equal((await whole('drums.then')).length, 1); await k('never').click();
  await k('bar1').click(); await k('quality').selectOption('m7'); await k('then').selectOption('5'); const rich = (await whole('harmony.verse'))[0][1]; assert.equal(rich.as, 'm7'); assert.equal(rich.then.chord ?? rich.then, 5); await k('quality').selectOption(''); await k('then').selectOption('');
  assert.equal((await whole('harmony.verse'))[0][1], 1); await k('basswrite').click(); assert.equal(await whole('bassline'), undefined); const bars = async () => Math.ceil(Math.max(...(await whole('bass.line')).map(n => n[0] + n[2])) / 16); await k('basslong').selectOption('2'); assert.equal(await bars(), 2); await k('basslong').selectOption('4'); assert.equal(await bars(), 4); await k('basslong').selectOption('1'); assert.equal(await bars(), 1);
  ok('a groove and a line over more bars, a chord with a quality and a second one in its bar');

  await k('en3').press('ArrowUp'); assert.equal((await whole('form.energy')).length, 8); await k('fix').click(); await rest(); await k('len0').selectOption('4'); assert.equal((await whole('form.sections'))[0].bars, 4);
  ok('energy and sections');

  const line = page.locator('.gp-lines.bass'); await line.evaluate(x => x.scrollIntoView({ block: 'center' })); const b = await line.boundingBox(), rows = await line.evaluate(x => x.viewBox.baseVal.height / 9), at5 = Math.max(8, ...(await whole('bass.line')).map(n => n[1])) - 5 + 0.5; await page.mouse.move(b.x + b.width * 0.5 / 16, b.y + b.height * at5 / rows); await page.mouse.down(); await page.mouse.move(b.x + b.width * 1.5 / 16, b.y + b.height * at5 / rows); await page.mouse.up();
  assert.deepEqual((await whole('bass.line'))[0], [0, 5, 2]); await line.focus(); await line.press('ArrowUp'); await line.press('Shift+ArrowRight'); await line.press('Space'); assert.ok((await whole('bass.line')).some(n => n[1] === 6));
  await k('bassSub bass').click(); await k('find').fill('acid'); await k('pickAcid bass').click(); assert.equal(await whole('bass.sound'), 'Acid bass'); await k('bass+').click(); await k('pickFM bass').click(); assert.deepEqual(await whole('bass.sound'), { 'Acid bass': 1, 'FM bass': 1 });
  ok('a line drawn, a sound picked, and a second one for some songs');

  // the melody engine: other tunes, the kind of tune, a rhythm, how far it leaps, and a line written in its place
  const T = () => now(() => window.S88GenrePage.now.song.tracks[window.S88GenrePage.now.song.band.members[3]].patterns.map(p => p.notes.map(n => [n.s, n.n]))), lead = await T(), drums = await now(() => JSON.stringify(window.S88GenrePage.now.song.tracks[0].patterns)); await now(() => { window.__song = window.S88GenrePage.now.song; });
  await k('tune3').click(); await page.waitForFunction(() => window.S88GenrePage.now.song !== window.__song); assert.notDeepEqual(await T(), lead); assert.equal(await now(() => JSON.stringify(window.S88GenrePage.now.song.tracks[0].patterns)), drums);
  await k('leaps').fill('70'); assert.equal(await whole('melody.leaps'), 70); await k('by line').click(); assert.ok((await whole('melody.by')).line); await k('r0-1').click(); assert.ok((await whole('melody.rhythms'))[0].includes(1)); await k('tunestyle').selectOption('acid'); assert.deepEqual(await whole('melody'), { style: 'acid' });
  await k('leadwrite').click(); assert.ok((await whole('lead.line')).length); assert.equal(await whole('melody'), undefined); await k('maketunes').click(); assert.equal(await whole('melody.style'), 'song');
  const drummed = () => now(() => JSON.stringify(window.S88GenrePage.now.song.tracks[0].patterns)); await rest(); const beatWas = await drummed(); await k('part beat').click(); await now(() => { window.__song = window.S88GenrePage.now.song; }); await k('tune2').click(); await page.waitForFunction(() => window.S88GenrePage.now.song !== window.__song); assert.notEqual(await drummed(), beatWas); await k('kicks').fill('80'); assert.equal(await whole('beat.kicks'), 80);
  await k('part bassline').click(); await k('maketunes').click(); assert.equal(await whole('bassline.style'), 'song'); assert.equal((await whole('bass')).line, undefined); await k('chordspart').click(); await k('by pads').click(); assert.ok((await whole('comping.by')).pads);
  ok('the generators: another tune, or beat, under the same song, their parameters, and a written line in place of one');

  await page.waitForFunction(() => window.S88GenrePage.now.on && window.S88GenrePage.now.player.peak() > 0.01, null, { timeout: 60000 });
  await k('snare3').click(); // (with NEVER on: a tap marks it)
  await k('hit').click(); await now(() => { window.__sent = 0; const p = window.S88GenrePage.now.player, f = p.engine.call.bind(p.engine); p.engine.call = (n, ...a) => { if (n === 'setSong' && !window.__sent && JSON.parse(a[0]).tracks[0].patterns.some(x => x.notes.some(y => y.s % 16 === 6 && y.n === 1))) window.__sent = performance.now(); return f(n, ...a); }; window.__t = performance.now(); });
  await now(() => { window.__t = performance.now(); }); await k('snare6').click(); await page.waitForFunction(() => window.__sent, // (the song with this change, not the one before it still on its way)
    null, { timeout: 5000 }); const late = await now(() => window.__sent - window.__t); assert.ok(late < 1900, 'a change is heard in ' + late + ' ms');
  ok('a change is in the song that sounds after ' + Math.round(late) + ' ms, and it is heard');

  const area = page.locator('.gp-code textarea'); await area.evaluate(a => { a.value = a.value.replace(/tempo: \[122, 130\]/, 'tempo: 999'); a.dispatchEvent(new Event('input')); });
  await page.waitForFunction(() => document.querySelector('.gp-error')); assert.match(await page.locator('.gp-error').innerText(), /Line \d+: tempo needs/);
  await area.evaluate(a => { a.value = a.value.replace('tempo: 999', 'tempo: 118'); a.dispatchEvent(new Event('input')); }); await page.waitForFunction(() => !document.querySelector('.gp-error')); await page.waitForTimeout(300); assert.equal(await k('tempo').inputValue(), '118');
  await area.evaluate(a => { const i = a.value.indexOf('bass: {') + 7; a.focus(); a.setSelectionRange(i, i); }); await page.keyboard.type(' wal'); await page.locator('.gp-words button', { hasText: 'walks' }).waitFor(); await page.keyboard.press('Tab'); await page.keyboard.type(': true,'); await page.waitForFunction(() => window.S88GenrePage.now.whole.bass.walks === true, null, { timeout: 5000 }).catch(async e => { throw Error((await src()).slice(0, 900) + await now(() => JSON.stringify(window.S88GenrePage.now.errors))); });
  ok('typed: a mistake named at its line, the slider follows, and completion');

  await k('play').click(); const was = await src(); await k('undo').click(); await rest(); assert.notEqual(await src(), was); await k('redo').click(); await rest(); assert.equal(await src(), was);
  await k('vdiffers').click(); assert.ok(await page.locator('.gp-differs tr').count() > 5); await k('vscript').click();
  await page.reload(); await ready(); assert.equal(await src(), was); await k('back').click(); await rest(); assert.equal(await now(() => window.S88GenreBook.written('house')), false);
  ok('UNDO, what is unlike its parent, kept over a reload, and as it came');

  await k('mapfind').fill('SAMBA'); await k('mapfind').press('Enter'); await k('blend').click(); await page.waitForFunction(() => /samba/i.test(location.hash)); await ready(); assert.match(await src(), /from: "HOUSE"[\s\S]*blend: \{SAMBA: 50\}/);
  await k('mixSAMBA').fill('80'); assert.deepEqual(await whole('blend'), { SAMBA: 80 }); await k('drop').click(); await k('drop').click(); await page.waitForFunction(() => location.hash === '#/open/genre/house');
  ok('a genre between two, more of the second, and deleted');

  await now("location.hash='#/open/genre/minuet'"); await page.waitForFunction(() => window.S88GenrePage.now?.whole?.name === 'MINUET' && window.S88GenrePage.now.song); const steps = () => now(() => { const p = window.S88GenrePage.now, t = p.song.tracks[p.song.band.members[3]]; return t.patterns.flatMap(x => x.notes).length; }), few = await steps();
  await k('dial-trills').fill('100'); assert.equal(await whole('dials.trills'), 100); assert.match(await src(), /trills: 100/); assert.match(await page.locator('.gp-about').innerText(), /shake/); await page.waitForFunction(n => { const p = window.S88GenrePage.now; return p.song.tracks[p.song.band.members[3]].patterns.flatMap(x => x.notes).length > n; }, few);
  await k('dial+').selectOption('pauses'); await rest(); assert.equal(await whole('dials.pauses'), 0); assert.equal(await now(() => document.activeElement.dataset.k), 'dial-pauses'); await k('dial-pauses').press('ArrowRight'); assert.equal(await whole('dials.pauses'), 1);
  await k('dialx-hands').click(); assert.equal(await whole('dials.hands'), undefined); await k('back').click(); await rest(); assert.equal(await whole('dials.hands'), 25);
  ok('the dials: turned, told, heard, added and taken out');

  await page.setViewportSize({ width: 390, height: 844 }); await rest(); assert.ok(await page.locator('.gp').evaluate(g => g.scrollWidth <= g.clientWidth), 'it fits 390 px');
  for (const m of ['TAQSIM', 'WALTZ', 'JIG', 'KRITI']) { await now(`location.hash='#/open/genre/${m.toLowerCase()}'`); await page.waitForFunction(m => window.S88GenrePage.now?.whole?.name === m && window.S88GenrePage.now.song, m); assert.deepEqual(await now(() => window.S88GenrePage.now.errors), []); }
  ok('390 px, and other meters');

  await page.setViewportSize({ width: 1440, height: 900 }); await now("location.hash='#/source/genres/bossa'"); const code = page.locator('#wb-code-area'); await page.waitForFunction(() => /let genre/.test(document.querySelector('#wb-code-area')?.value || ''));
  const type = (a, b) => code.evaluate((x, [a, b]) => { x.value = x.value.replace(new RegExp(a), b); x.dispatchEvent(new Event('input', { bubbles: true })); }, [a, b]), accept = () => page.getByText('APPLY', { exact: true }).click();
  await type('tempo: [^,]+(, ?\\d+\\])?', 'tempo: 9000'); await accept(); await page.getByText(/Line \d+: tempo needs/).first().waitFor();
  await type('tempo: 9000', 'tempo: 141'); await accept(); await page.getByText(/^Kept/).first().waitFor(); assert.equal(await now(() => window.S88.band.genre('BOSSA').bpm), 141);
  await code.evaluate(x => { const i = x.value.indexOf('bass: {') + 7; x.focus(); x.setSelectionRange(i, i); }); await page.keyboard.type(' wal'); await page.keyboard.press('Control+Space'); await page.locator('.wb-ac-item', { hasText: 'walks' }).first().waitFor(); await page.keyboard.press('Escape');
  await page.keyboard.type('ks: true,'); await page.locator('.src').getByText('HEAR', { exact: true }).click(); await page.waitForFunction(() => location.hash === '#/open/genre/bossa' && window.S88GenrePage.now?.on && window.S88GenrePage.now.whole?.bass.walks === true && window.S88GenrePage.now.player.peak() > 0.01, null, { timeout: 60000 });
  ok('the source browser: a mistake at its line, kept, completed, and run to hear');

  const at = await now(() => window.S88GenreBook.at); assert.equal(at, 'bossa'); await now("location.hash='#/row/repl'"); await page.locator('#wb-repl-inp').first().waitFor(); const say = async (t, want) => { const q = page.locator('#wb-repl-inp').first(); await q.fill(t); await q.press('Escape'); await q.press('Enter'); await page.getByText(want).first().waitFor({ timeout: 20000 }); };
  await say('genre house', /HOUSE from DISCO/); await say('genre tempo [119, 127]', /HOUSE tempo: \[119, 127\]/); assert.deepEqual(await now(() => window.S88GenreBook.of('HOUSE').tempo), [119, 127]);
  await say('genre dials.claps 60', /HOUSE dials claps: 60/); await say('genre dials.clap 60', /No genre or field called dials.clap.*Try dials.claps/); await say('genre tempo 9', /tempo needs a number/); await say('genre differs', /style mix: "HOUSE"/); await say('genre drums.kick', /drums kick: \[0, 4, 8, 12\]/); await say('genre hear', /A song of HOUSE/); assert.equal(await now(() => window.S88.song.band.form[0].genre), 'HOUSE'); await say('genre back', /HOUSE from DISCO/);
  ok('the REPL: pick, change, a mistake, what differs, hear, and back');

  await now("location.hash='#/open/genre/house'"); await page.waitForFunction(() => window.S88GenrePage.now?.whole?.name === 'HOUSE' && window.S88GenrePage.now.song); await k('counteradd').click(); await page.waitForFunction(() => window.S88GenrePage.now.song.tracks.some(t => t.name === 'COUNTER'));
  await k('counterplays').selectOption('thirds'); await page.waitForFunction(() => /counter: \{[^}]*plays: "thirds"/.test(window.S88GenrePage.now.src)); await k('counteroff').click(); await page.waitForFunction(() => !window.S88GenrePage.now.song.tracks.some(t => t.name === 'COUNTER'));
  ok('another player called in, told how to join, and sent home');

  await page.goto(page.url().split('#')[0] + '#/?over=compose'); const dial = page.locator('#genre-strip input').first(), song = () => now(() => (window.zzNotes = () => JSON.stringify(window.S88.song.tracks.map(t => t.patterns.map(q => q.notes))))()); await dial.waitFor(); await page.waitForFunction(() => document.querySelectorAll('.cw-cand').length > 1 && window.S88.song.band?.genre === document.querySelector('.cw-genre').textContent);
  await page.waitForTimeout(500); const before = await song(); await dial.focus(); await dial.fill('100'); await page.waitForFunction(was => window.zzNotes() !== was, before); assert.equal(await now(() => document.activeElement.closest('#genre-strip') !== null), true);
  await page.locator('#genre-strip button').click(); await page.waitForFunction(was => window.zzNotes() === was, before); ok('COMPOSE: a dial turned makes the ideas anew, and as it comes brings the first ones back');
  assert.deepEqual(thrown, []);
} finally { await browser.close(); }
