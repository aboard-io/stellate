// The recording room: a row is made, a sound file goes on it and is moved, trimmed, faded, split and turned round, each one step
// of undo; it is heard; the input is recorded round a bar and the best of the takes is swiped into one. The file is a tone made
// here and the input is the browser's own test one, never a real microphone.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const rate = 44100, n = rate * 4, wav = Buffer.alloc(44 + n * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(i / rate * 2 * Math.PI * (110 + 55 * (Math.floor(i / (rate / 2)) % 4))) * Math.exp(-(i % (rate / 2)) / rate * 7) * 26000), 44 + i * 2); // (a note every half second, four to a bar: 120)
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] })).newPage(), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const key = k => p.locator(`[data-k="rec.${k}"]`), row = f => p.evaluate(`(${f})(window.S88.song.tracks.at(-1))`), clips = () => row('t => t.clips'), steps = () => p.evaluate(() => window.S88Doc.history.length);
  await p.evaluate(() => { const s = window.S88Surface.page.g; window.S88C.exec('track.remove', { t: 8 }); s.enter('room:recording'); }); // (without River's own recordings, a song that has none)
  await key('new').click(); await p.waitForFunction(() => window.S88.song.tracks.at(-1).mode === 4);
  await p.locator('.r-recording input[type=file]').setInputFiles({ name: 'Beats.wav', mimeType: 'audio/wav', buffer: wav }); await p.waitForFunction(() => window.S88.song.tracks.at(-1).clips.length === 1);
  const editor=p.locator('.r-recording .wave-editor'), wave=editor.getByRole('application');
  const press=(/** @type {string} */ name)=>editor.getByRole('button',{name,exact:true}).click();
  await press('Warp');
  await press('Find its tempo'); await p.waitForFunction(() => window.S88.song.tracks.at(-1).clips[0].lock === 1, null, { timeout: 15000 }); let c = (await clips())[0]; assert.ok(Math.abs(c.bpm - 120) < 0.5, 'its tempo is found'); assert.equal(c.at, 0);
  assert.ok(c.hits.length>=4);
  const drag=async(/** @type {import('playwright-core').Locator} */ el,/** @type {number} */ from,/** @type {number} */ to,y=.5)=>{
    const r=await el.boundingBox();
    assert.ok(r);
    const move=(/** @type {number} */ x,steps=1)=>p.mouse.move(r.x+r.width*x,r.y+r.height*y,{steps});
    await move(from);await p.mouse.down();await move(to,6);await p.mouse.up();
  };
  const total=await p.evaluate(()=>S88.song.sections.reduce((/** @type {number} */ n,/** @type {{ bars: number; repeat?: number }} */ s)=>n+16*s.bars*(s.repeat||1),0));
  let was=await steps();
  await drag(editor.locator('.wave-overview'),8/total,40/total);
  assert.equal((await clips())[0].at,32,'moved two bars');
  assert.equal(await steps(),was+1,'a drag is one step');
  await press('Edit');
  await press('Free ▾');
  await p.getByRole('menuitem',{name:'Beat',exact:true}).click();
  await drag(wave,.001,.75);await press('Trim');
  assert.ok(Math.abs((await clips())[0].len-rate*3)<4,'its end trimmed by two beats');
  await press('Fade');await drag(wave,.01,.18,.25);
  assert.ok((await clips())[0].fadeIn>rate/4,'faded in');
  await press('Edit');await drag(wave,.5,.5);await press('Split');await press('Reverse');
  c = await clips(); assert.equal(c.length, 2, 'split'); assert.equal(c[1].rev, 1, 'turned round');
  was = await steps(); await p.evaluate(() => window.S88C.exec('edit.undo')); await p.evaluate(() => window.S88C.exec('edit.undo')); assert.equal((await clips()).length, 1, 'undone');
  // it is heard: every other row silent
  await p.evaluate(() => { const t = window.S88.song.tracks.length - 1; window.S88C.exec('track.solo', { t }); window.S88Surface.page.g.goBar(2); window.S88Surface.page.g.play(); }); await p.waitForFunction(() => window.S88.meters[window.S88.song.tracks.length - 1] > 0.05, null, { timeout: 10000 }); await p.evaluate(() => window.S88Surface.page.g.play());
  // round a bar, and the best of the takes
  await key('Takes').selectOption({ label: 'Round 1 bar' }); await key('Count in').selectOption({ label: 'None' }); const start=p.getByRole('spinbutton',{name:'Record at bar'});
  await start.fill('9');await start.press('Tab'); await key('go').click(); await p.waitForFunction(() => window.S88.audioRec.state === 2, null, { timeout: 10000 }); await p.waitForTimeout(6200); await key('go').click();
  await p.waitForFunction(() => (window.S88.song.tracks.at(-1).comps || []).length === 1, null, { timeout: 15000 }); let k = (await row('t => t.comps'))[0]; assert.ok(k.lanes.length >= 2, 'a take each time round'); assert.equal(k.at, 128); assert.equal(k.parts.length, 1);
  const other=k.parts[0].lane?0:1;
  const lane=p.locator('.rec-lanes canvas').nth(other);
  await lane.scrollIntoViewIfNeeded();
  await drag(lane,.4,.55);
  k = (await row('t => t.comps'))[0]; assert.ok(k.parts.some(q => q.lane === other), 'swiped'); await key('Make one clip').click(); await p.waitForFunction(() => !(window.S88.song.tracks.at(-1).comps || []).length);
  // the song's file carries the recording, and it is still there when the page is opened again
  const back = await p.evaluate(async () => { const T = window.S88Takes, was = window.S88.song.tracks.at(-1).clips[0].media, f = JSON.parse(JSON.stringify(await T.file(window.S88.song))), s = await T.open(f), id = s.tracks.at(-1).clips[0].media, a = await T.whole(id), b = await T.whole(was); return { n: f.media.length, id, was, same: a.length > 1000 && a.length === b.length && a.every((x, i) => x === b[i]) }; }); assert(back.n > 0 && back.same && back.id !== back.was, 'the same samples come back from a file');
  const long = () => p.evaluate(async () => { const c = window.S88.song.tracks.at(-1).clips[0]; return [c.media, (await window.S88Takes.whole(c.media)).length]; }), kept = await long(); await p.evaluate(() => window.S88Takes.sync()); await p.waitForTimeout(1500);
  await p.reload(); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); assert.deepEqual(await long(), kept, 'kept');
  assert.deepEqual(errors, []); console.log('the recording room: ok');
} finally { await browser.close(); }
