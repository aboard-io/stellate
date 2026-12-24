// Every picture script, drawn as the page draws one for its video (ui/daw-video.js): it runs, it moves, and an effect or a wipe shown to change the picture it is given.
//   node tests/browser/pictures.mjs [name ...]      SHOTS=folder keeps a picture of each
import { readdirSync, writeFileSync } from 'node:fs';
import { chromium, home, root } from './site.mjs';
import { whole } from './room.mjs';
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(root + 'ui/spl/pictures').filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 860 } }); let bad = 0;
await page.goto(home()); await whole(page); await page.evaluate(async () => { await window.S88Rooms.need('kernel.js', 'song-runner.js'); await window.S88Rooms.need('picture-page.js'); });
for (const name of names) try {
  const seen = await page.evaluate(async name => { // (the frames a beat apart, and the same with the design taken off)
    const { cell, picture } = window.S88Songs, r = await cell(await (await fetch('spl/pictures/' + name + '.spl')).text()); if (!r.ok) throw new Error('line ' + r.line + ': ' + r.error); const { song, on } = window.S88PicturePage.dress(r.song, 'CUBE'), bare = JSON.parse(JSON.stringify(song));
    for (const c of bare.video.channels) c.fx = c.wprog = -1;
    const sum = async s => { const out = []; for (let i = 1; i < 16; i += 3) { const f = await picture(s, i); let n = 0; for (const x of f.px) n = (n * 31 + x) | 0; out.push(n); } return out; };
    const a = await sum(song), b = on ? await sum(bare) : null; const f = await picture(song, 6), c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.px), f.w, f.h), 0, 0); return { shot: c.toDataURL(), moves: new Set(a).size > 1, changes: !on || a.some((x, i) => x !== b[i]) };
  }, name);
  if (process.env.SHOTS) writeFileSync(process.env.SHOTS + '/' + name + '.png', Buffer.from(seen.shot.split(',')[1], 'base64'));
  if (!seen.moves && name !== 'title-card') throw new Error('it does not move'); if (!seen.changes) throw new Error('it changes nothing in the picture it is given');
  console.log('ok   ' + name);
} catch (e) { bad++; console.log('FAIL ' + name + ': ' + String(e.message || e).split('\n')[0]); }
await browser.close(); process.exit(bad ? 1 : 0);
