// The writing room, in the page: node tests/browser/room-compose.mjs
// A genre is heard with the song untouched, written as the song, into one part and into one sound; its dials change what is
// written; it is kept as one's own and removed. An idea is drawn, grown and written. Each change of the song is one Undo.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(new URL('surface.html', studio()).href);
await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
const ev = (f, a) => page.evaluate(f, a), song = () => ev(() => JSON.stringify(S88.song)), undo = async () => { await page.getByRole('button', { name: 'Undo', exact: true }).first().click(); await page.waitForTimeout(250); };
const first = await song(), notes = (t, k) => ev(([t, k]) => { const s = S88.song, sc = s.scenes.find(x => x.id === s.sections[k].scene), p = s.tracks[t].patterns[sc.pats[t]]; return p ? JSON.stringify(p.notes.map(n => [n.s, n.n])) : ''; }, [t, k]);

await ev(() => S88Surface.visit('room:compose?genre=DUB/in', 0));
await page.waitForSelector('.w-shape i', { timeout: 30000 });
assert.equal(await page.locator('.w-head h3').innerText(), 'Dub');
// heard, and the song as it was
await page.locator('[data-k=hear-song]').click();
await page.waitForFunction(() => S88Audition.page.on && S88Audition.page.peak() > 0.01, null, { timeout: 60000 });
await page.locator('[data-k=hear-song]').click(); assert.equal(await song(), first, 'hearing changes nothing');

// one part: this part's notes change, another part's do not
const bass = await ev(() => S88.band.membersOf(S88.song).indexOf(1)), secs = await ev(() => S88.song.sections.length), part = 5, other = await notes(bass, 9), was = await notes(bass, part);
await page.locator('[data-k=w-part]').selectOption(String(part)); await page.locator('[data-k=put-part]').click();
await page.waitForFunction(j => JSON.stringify(S88.song) !== j, first);
assert.notEqual(await notes(bass, part), was); assert.equal(await notes(bass, 9), other); assert.equal(await ev(() => S88.song.sections.length), secs);
await undo(); assert.equal(await song(), first, 'one Undo');
// one sound: only its track changes
await page.locator('[data-k=w-sound]').selectOption(String(bass)); await page.locator('[data-k=put-sound]').click();
await page.waitForFunction(j => JSON.stringify(S88.song) !== j, first);
assert.deepEqual(await ev(j => { const a = JSON.parse(j), b = S88.song; return b.tracks.map((t, i) => JSON.stringify(t) !== JSON.stringify(a.tracks[i]) ? i : -1).filter(i => i >= 0); }, first), [bass]);
const keys = await ev(t => S88.song.tracks[t].patterns.flatMap(p => p.notes).filter(n => !S88.inScale(n.n, S88.song)).length / S88.song.tracks[t].patterns.flatMap(p => p.notes).length, bass); assert.ok(keys < 0.2, 'in this song\u2019s key: ' + keys);
await undo(); assert.equal(await song(), first);

// the dials: a player left out, one part long; then written as the song
await page.locator('[data-k=m0]').click(); await page.locator('[aria-label=Length]').getByText('One part').click();
await page.locator('[data-k=curve1]').click(); await page.waitForTimeout(2500);
await page.locator('[data-k=put-song]').click(); await page.waitForFunction(j => S88.song.tracks.length !== JSON.parse(j).tracks.length || S88.song.bpm !== JSON.parse(j).bpm, first);
assert.equal(await ev(() => S88.song.band.genre), 'DUB'); assert.equal(await ev(() => S88.band.membersOf(S88.song).includes(0) && S88.song.tracks[0].mode === 3 && S88.song.tracks[0].name === 'DRUMS'), false, 'no drums');
await undo(); assert.equal(await song(), first);

// the players' dials, and a genre of one's own: kept, found, removed
await page.locator('[data-k=w-more]').click(); await page.locator('[data-k=w-every]').click();
assert.ok(await page.locator('.w-more .pc-mod').count() > 3); assert.equal(await ev(() => S88C.exec('design.genre.dial', { name: 'trills', value: 60 })), true); assert.equal(await ev(() => S88State.U.design.g.dials.trills), 60);
await page.locator('[data-k=ownname]').fill('Slow smoke'); await page.locator('[data-k=keep]').click();
await page.waitForSelector('[data-k="gSLOW SMOKE"].on'); assert.equal(await ev(() => S88L.user.genres.length), 1);
await page.locator('[data-k=del]').click(); await page.locator('[data-k=del]').click(); await page.waitForFunction(() => S88L.user.genres.length === 0);

// ---- an idea
await page.getByRole('button', { name: 'From an idea' }).click();
await page.locator('[data-k=wipe]').click();
const cell = async (d, i) => { const r = await page.locator(`[data-k="cell${d}.${i}"]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const [x0, y0] = await cell(0, 0), [x1, y1] = await cell(0, 3); await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 5 }); await page.mouse.up();
await page.mouse.click(...await cell(2, 6)); await page.locator('[data-k="cell4.8"]').focus(); await page.keyboard.press('ArrowUp'); 
assert.equal(await page.locator('.w-cell.first').count(), 2);
await page.locator('[data-k=b1]').click(); await page.locator('[data-k=kup]').click(); assert.equal(await page.locator('.w-blocks .pl-b').count(), 5);
const lead = await ev(() => S88.song.tracks.findIndex(t => t.name === 'LEAD'));
await page.locator('[data-k=w-sound]').selectOption(String(lead)); await page.locator('[data-k=w-part]').selectOption('4');
await page.locator('[data-k=put-idea]').click(); const got = JSON.parse(await notes(lead, 4)); assert.equal(got.length, 8, 'two notes, four times'); assert.ok(got.every(n => Number.isInteger(n[1])));
assert.ok(await ev(([t]) => { const s = S88.song; return s.tracks[t].patterns.at(-1).notes.every(n => S88.inScale(n.n, s)); }, [lead]));
await page.locator('[data-k=hear-idea]').click(); await page.waitForFunction(() => S88Audition.page.peak() > 0.005, null, { timeout: 60000 }); await page.locator('[data-k=hear-idea]').click();
await undo(); assert.equal(await song(), first, 'one Undo');

// the growing itself
assert.deepEqual(await ev(() => S88Compose.grow([{ s: 0, l: 2, d: 0 }, { s: 8, l: 2, d: 3 }], 16, ['same', 'turn', 'back', 'answer']).map(n => [n.s, n.l, n.d])), [[0, 2, 0], [8, 2, 3], [16, 2, 0], [24, 2, -3], [38, 2, 3], [46, 2, 0], [48, 2, 0], [56, 4, 0]]);
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
for (const t of ['From an idea', 'From a genre']) { await ev(x => [...document.querySelectorAll('.r-compose .rbar button')].find(b => b.textContent === x).click(), t); assert.ok(await ev(() => { const e = document.querySelector('.r-compose'); return e.scrollWidth <= e.clientWidth + 1; }), t + ' fits a phone'); }
assert.deepEqual(errors, []);
await browser.close();
console.log('songs written from a genre and from an idea');
