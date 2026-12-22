// The Studio's songs are SPL (ui/song-runner.js): every one runs in the page and makes the song it is listed as, the open
// song is written as SPL, and one edited in SYS plays, is kept over a reload, and can be put back.
import assert from 'node:assert';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, root, studio} from './site.mjs';

const browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1440,height:900}});
const errors = []; page.on('pageerror', e => errors.push(String(e)));
const started = () => page.waitForFunction(() => window.S88Songs && window.S88SplHome && window.S88Doc && window.S88.song?.tracks, null, {timeout:60000});
await page.goto(studio()); await started();

if (!process.env.ONLY_EDIT) for (const f of readdirSync(join(root,'ui/spl/songs')).filter(f => f.endsWith('.spl'))) {
  const id = f.replace('.spl',''), made = JSON.parse(readFileSync(join(root,'ui/songs',id+'.json'),'utf8'));
  const r = await page.evaluate(async id => { const t = performance.now(), r = await S88Songs.run(await S88Songs.original(id)); return {...r, ms:Math.round(performance.now()-t)}; }, id);
  assert(r.ok, f + ', line ' + r.line + ': ' + r.error);
  const is = {name:made.name, bpm:made.bpm, tracks:made.tracks.length, notes:made.tracks.flatMap(t => t.patterns).reduce((n,p) => n+p.notes.length,0)};
  const got = {name:r.song.name, bpm:r.song.bpm, tracks:r.song.tracks.length, notes:r.song.tracks.flatMap(t => t.patterns).reduce((n,p) => n+p.notes.length,0)};
  assert.deepEqual(got, is, f);
  console.log(f.padEnd(24), r.ms + ' ms');
}

// ---- opened from its address (the old one, too), changed, and heard as changed
const area = '#wb-code-area', message = '.wb-msg-bar', button = name => page.locator('button', {has:page.locator('.p-lbl', {hasText:new RegExp('^'+name+'$')})});
await page.goto(studio('#/source/songs/river.json')); await page.reload(); await started();
await page.waitForFunction(a => /song\.put value=data/.test(document.querySelector(a)?.value||''), area);
const text = await page.inputValue(area);
assert(text.startsWith('# RIVER: 104 BPM'));
await page.fill(area, text.replace('bpm: 104','bpm: 97'));
await button('APPLY LIVE').click();
await page.waitForFunction(() => S88.song.bpm === 97 && S88.song.name === 'RIVER');
await page.fill(area, text.replace('[0, "D2", 3]','[0, "H2", 3]')); await button('APPLY LIVE').click();
await page.waitForFunction(m => /"H2" is not a pitch/.test([...document.querySelectorAll(m)].map(x => x.textContent).join()), message);
assert.equal(await page.evaluate(() => S88.song.bpm), 97, 'a script that fails changes nothing');
await page.reload(); await started();
await page.waitForFunction(a => /bpm: 97/.test(document.querySelector(a)?.value||''), area);
await button('REVERT').click();
await page.waitForFunction(a => /bpm: 104/.test(document.querySelector(a)?.value||''), area);
assert.equal(await page.evaluate(() => S88Songs.edited('river')), false);

// ---- the open song, written now
await page.goto(studio('#/source/songs/this-song')); await page.reload(); await started();
await page.waitForFunction(a => /^# RIVER: 97 BPM/.test(document.querySelector(a)?.value||''), area);
await page.fill(area, (await page.inputValue(area)).replace('name: "RIVER", bpm: 97','name: "MINE", bpm: 140'));
await button('RUN / OPEN').click();
await page.waitForFunction(() => S88.song.name === 'MINE' && S88.song.bpm === 140);
assert(!/\/source\//.test(page.url()), 'RUN / OPEN goes to the song');
assert.deepEqual(errors, []);
await browser.close();
console.log('songs in SPL: ok');
