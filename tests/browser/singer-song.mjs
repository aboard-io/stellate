// A SONG WITH WORDS, SUNG BY HER, IN THE PAGE: Compose writes a country song, its voice is given to THE SINGER, Play is pressed,
// and what reaches the speakers is measured with only her track on. One wasm, one card, one path: what a person does.
//   S88_ENGINE_DIR=build/wasm node tests/browser/run.mjs singer-song
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(String(e.stack)));
  await page.goto(home());
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  const before = await page.evaluate(() => S88.song.name + S88.song.tracks.length);

  await page.evaluate(() => S88Surface.visit('room:compose?genre=COUNTRY/in', 0));
  await page.waitForSelector('[data-k=put-song]', { timeout: 30000 });
  await page.locator('[data-k=put-song]').click();
  await page.waitForFunction(was => S88.song.band?.genre === 'COUNTRY' && S88.song.name + S88.song.tracks.length !== was, before, { timeout: 30000 });

  const hers = await page.evaluate(() => {
    const t = S88.song.tracks.findIndex(x => x.patch?.ops?.some(o => o.type === 'VOICE') && x.patterns?.some(p => p.notes.some(n => n.w)));
    if (t < 0) return null;
    S88C.exec('track.select', { t });
    S88C.exec('voice.engine', { value: 6 });
    const op = S88.song.tracks[t].patch.ops.find(o => o.type === 'VOICE'), words = S88.song.tracks[t].patterns.flatMap(p => p.notes).filter(n => n.w && n.w !== '-').length;
    return { t, words, engine: op.engine, phrasing: op.phrasing ?? 80 /* (what a song that leaves it out has: ui/os/doc/schema.js, Model.cpp) */, as: op.phraseAs };
  });
  assert.ok(hers, 'the song has a part with words');
  assert.ok(hers.words > 10, hers.words + ' words');
  assert.deepEqual([hers.engine, hers.phrasing, hers.as], [6, 80, 1], 'hers, phrased as folk is');
  await page.waitForFunction(async t => (await S88.call('singer')).tracks.includes(t), hers.t, { timeout: 20000 }); // (the engine has the song a moment later)

  await page.waitForFunction(() => (S88.herCard || S88.hisCard)?.state === 'in', null, { timeout: 30000 }); // (the card comes with the song)

  // that it is she who sings: PHRASING moves nobody else
  const [sung, plain, quiet] = await page.evaluate(async ({ t }) => {
    const given = S88.songForEngine(), song = typeof given === 'string' ? JSON.parse(given) : given, out = [];
    song.tracks.forEach((x, i) => { x.mute = i === t ? 0 : 1; });
    for (const how of [80, 0, null]) {
      const s = structuredClone(song), e = await S88Web.offline(48000);
      if (how == null) s.tracks[t].mute = 1; else s.tracks[t].patch.ops.find(o => o.type === 'VOICE').phrasing = how;
      e.call('setSong', JSON.stringify(s)); e.call('setMode', 1); e.call('play');
      const x = [];
      for (let i = 0; i < 48000 * 24; i += 128) { const l = e.process(128)[0]; for (let k = i % 16; k < 128; k += 16) x.push(l[k]); }
      out.push(x);
    }
    return out;
  }, hers);
  const size = x => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length), apart = sung.map((x, i) => x - plain[i]);
  assert.ok(size(quiet) < 1e-4, 'her track off, nothing is heard');
  assert.ok(size(sung) > 0.003, 'she is heard: ' + size(sung));
  assert.ok(size(apart) > 0.2 * size(sung), 'and PHRASING moves her');

  // Play, as it is played, everyone else silent
  await page.evaluate(({ t }) => {
    S88.song.tracks.forEach((x, i) => { if (i !== t) S88C.exec('track.mute', { t: i }); });
    const node = S88Web.output(), a = node.context.createAnalyser(); a.fftSize = 8192; node.connect(a);
    window.top1 = 0; window.at = setInterval(() => { const x = new Float32Array(a.fftSize); a.getFloatTimeDomainData(x); for (const v of x) window.top1 = Math.max(window.top1, Math.abs(v)); }, 100);
    S88.call('setMode', 1); S88.call('play');
  }, hers);
  await page.waitForFunction(() => window.top1 > 0.01, null, { timeout: 60000 });
  assert.deepEqual(errors, []);
  console.log(`A country song in the page: ${hers.words} words, sung by her on track ${hers.t + 1}`);
} finally { await browser.close(); }
