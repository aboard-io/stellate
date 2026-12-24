// The songs are SPL (ui/song-runner.js): every one runs in the page and makes the song it is listed as, and the open song is
// written as SPL that makes it again. (A script written and run in the page: room-script.mjs.)
import assert from 'node:assert';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, home, root} from './site.mjs';
import {whole} from './room.mjs';

const browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1440,height:900}});
const errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto(home()); await whole(page); await page.evaluate(() => S88Rooms.need('kernel.js', 'song-runner.js'));

for (const f of readdirSync(join(root,'ui/spl/songs')).filter(f => f.endsWith('.spl'))) {
  const id = f.replace('.spl',''), made = JSON.parse(readFileSync(join(root,'ui/songs',id+'.json'),'utf8'));
  const r = await page.evaluate(async id => { const t = performance.now(), r = await S88Songs.run(await S88Songs.original(id)); return {...r, ms:Math.round(performance.now()-t)}; }, id);
  assert(r.ok, f + ', line ' + r.line + ': ' + r.error);
  const is = {name:made.name, bpm:made.bpm, tracks:made.tracks.length, notes:made.tracks.flatMap(t => t.patterns).reduce((n,p) => n+p.notes.length,0)};
  const got = {name:r.song.name, bpm:r.song.bpm, tracks:r.song.tracks.length, notes:r.song.tracks.flatMap(t => t.patterns).reduce((n,p) => n+p.notes.length,0)};
  assert.deepEqual(got, is, f);
  console.log(f.padEnd(24), r.ms + ' ms');
}

// ---- the open song, written now, and changed there: one that fails changes nothing (the page's own room for a script is room-script.mjs)
const kept = await page.evaluate(async () => { const { run } = S88Songs, count = s => s.tracks.flatMap(t => t.patterns).reduce((n, p) => n + p.notes.length, 0), text = S88SongSpl.write(S88.song); return { text, name: S88.song.name, bpm: S88.song.bpm, notes: count(S88.song), again: count((await run(text)).song), same: (await run(text)).song.name, bad: await run(text.replace(/\[0, "[A-G](#?b?\d)/, '[0, "H$1')), fast: (await run(text.replace(/bpm: [\d.]+/, 'bpm: 141'))).song.bpm, after: S88.song.bpm }; });
assert(kept.text.startsWith('# ' + kept.name)); assert.equal(kept.same, kept.name); assert.equal(kept.again, kept.notes); assert.equal(kept.fast, 141);
assert(!kept.bad.ok && /is not a pitch/.test(kept.bad.error) && kept.bad.line, JSON.stringify(kept.bad).slice(0, 200)); assert.equal(kept.after, kept.bpm, 'the open song is as it was');
assert.deepEqual(errors, []);
await browser.close();
console.log('songs in SPL: ok');
