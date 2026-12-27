// SOUNDS LIKE THIS (ui/alike-page.js), at a desk and on a phone: asked for from the library, a track, a drum, a clip and a
// file. What is heard is really played, all of it about as loud, and the song stays as it was until one is used.
// SHOTS=folder keeps pictures.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';

const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

/** a drum of the library as a sound file */
function wav(data, rate) {
  const out = Buffer.alloc(44 + data.length * 2);
  out.write('RIFF'); out.writeUInt32LE(out.length - 8, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(data.length * 2, 40);
  data.forEach((v, i) => out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 30000))), 44 + i * 2));
  return out;
}

async function visit(width) {
  const phone = width < 500, c = await b.newContext({ viewport: { width, height: phone ? 844 : 800 }, deviceScaleFactor: 2,
    hasTouch: phone, isMobile: phone, reducedMotion: phone ? 'reduce' : 'no-preference' });
  const p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  // (what reaches the speakers, from every context of the page)
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect, ears = [];
    AudioNode.prototype.connect = function (to, ...rest) {
      const r = connect.call(this, to, ...rest);
      if (to === this.context.destination && this.context instanceof AudioContext) {
        const a = this.context.createAnalyser(); a.fftSize = 2048;
        connect.call(this, a); ears.push(a);
      }
      return r;
    };
    window.rms = () => {
      let most = 0;
      for (const a of ears) { const x = new Float32Array(2048); a.getFloatTimeDomainData(x); most = Math.max(most, Math.sqrt(x.reduce((s, v) => s + v * v, 0) / 2048)); }
      return most;
    };
  });
  await p.goto(home()); await whole(p);
  const shot = name => shots && p.screenshot({ path: `${shots}/${name}-${width}.png` });
  const press = sel => phone ? p.locator(sel).first().tap() : p.locator(sel).first().click();
  /** the loudest moment in what is heard now, in decibels */
  const level = async () => {
    let most = 0;
    for (let i = 0; i < 26; ++i) { most = Math.max(most, await p.evaluate(() => window.rms())); await p.waitForTimeout(50); }
    return 20 * Math.log10(most + 1e-9);
  };
  const near = () => p.waitForFunction(() => document.querySelector('.finder.liking .alike:not([aria-busy]) [role=option][aria-selected=true]'), null, { timeout: 60000 });
  const song = () => p.evaluate(() => JSON.stringify(window.S88.song));
  const rows = () => p.$$eval('.alike [role=option]', l => l.map(r => ({ name: r.querySelector('b').textContent, words: r.title, id: r.dataset.item })));
  const title = () => p.textContent('.finder .way');
  const cmd = (id, a) => p.evaluate(([id, a]) => window.S88C.exec(id, a), [id, a]);

  // ---- from the library
  const was = await song();
  await p.evaluate(() => { const g = window.S88Surface.page.g; g.U.t = window.S88.song.tracks.findIndex(t => t.mode !== 3 && t.mode !== 4); g.find('patches:grand-piano-sampled'); });
  await p.waitForSelector('.finder .row[aria-selected=true][data-item="patches:grand-piano-sampled"]', { timeout: 60000 });
  await p.waitForTimeout(400);
  await shot('0-library');
  await press('.finder .likes');
  await press('.pl-pop [role=menuitem]');
  await near();
  assert.match(await title(), /like Grand piano/i);
  const first = await rows();
  assert(first.length > 20 && first[0].name.startsWith('Grand piano'), JSON.stringify(first.slice(0, 4)));
  assert(first.slice(1, 9).some(r => /piano|grand/i.test(r.name)), JSON.stringify(first.slice(0, 9)));
  assert(first.slice(1).every(r => r.words), 'each says how it differs');
  // the arrows hear them, all about as loud. The song stays
  const louds = [], names = [];
  for (let i = 0; i < 6; ++i) {
    await p.keyboard.press('ArrowDown');
    await p.waitForFunction(() => window.rms() > 0.002, null, { timeout: 60000 }).catch(() => {});
    louds.push(await level());
    names.push(await p.evaluate(() => document.activeElement.textContent));
    if (i === 1) await shot('1-near');
  }
  console.log('  ' + width + ': heard at ' + louds.map(v => v.toFixed(1)).join(', ') + ' dB');
  assert(louds.every(v => v > -50), 'each is heard: ' + louds);
  // (they are made as loud as each other to the ear; this measures power, which a dark sound needs more of than a bright one)
  assert(Math.max(...louds) - Math.min(...louds) < 15, 'about as loud: ' + louds + names);
  assert.equal(new Set(names).size, 6);
  assert.equal(await song(), was, 'hearing changes nothing');
  // steered, and one of a kind
  await press('.steer [data-k=way-darker]');
  await p.waitForFunction(() => document.querySelector('.steer [data-k=way-darker]').getAttribute('aria-pressed') === 'true');
  const dark = (await rows()).slice(1);
  assert(dark.length && dark.every(r => /^darker/i.test(r.words)), JSON.stringify(dark.slice(0, 5)));
  assert.notDeepEqual(dark.slice(0, 5), first.slice(1, 6));
  await press('.steer [data-k=way-shorter]');
  await shot('2-steered');
  const box = await p.evaluate(() => {
    const el = document.querySelector('.alike'), wide = [...el.querySelectorAll('*')].filter(x => !x.matches('.said') && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible' && x.clientWidth);
    return { page: document.documentElement.scrollWidth - innerWidth, wide: wide.map(x => x.className), small: [...el.querySelectorAll('button, [role=option]')].concat(...document.querySelectorAll('.finder .where-in button, .finder .top button:not(.likes)')).filter(x => x.offsetParent).map(x => [x.textContent, Math.round(x.getBoundingClientRect().height), Math.round(x.getBoundingClientRect().width)]) };
  });
  assert(box.page <= 0 && !box.wide.length, JSON.stringify(box));
  if (phone) assert(box.small.every(([, h, w]) => h >= 44 && w >= 44), JSON.stringify(box.small.filter(([, h, w]) => h < 44 || w < 44)));
  await press('.steer [data-k=way-darker]'); await press('.steer [data-k=way-shorter]');
  // used: one Undo takes it back
  const past = await p.evaluate(() => window.S88Doc.history.length);
  await press('.alike [role=option]:nth-child(2)');
  await p.waitForFunction(n => window.S88Doc.history.length === n + 1, past);
  assert.notEqual(await song(), was);
  await cmd('edit.undo');
  assert.equal(await song(), was, 'one Undo');
  // one press back to where it was
  await press('.finder .where-in > button:not(.closer)');
  await p.waitForSelector('.finder:not(.liking)');
  assert.equal(await p.evaluate(() => location.hash), '#patches:grand-piano-sampled');

  // ---- what a track plays, by the key; and by its menu
  await p.evaluate(() => window.S88Surface.page.g.find(null));
  await p.keyboard.press('Escape');
  for (let i = 0; i < 5 && await p.evaluate(() => document.body.classList.contains('finding')); ++i) await p.keyboard.press('Escape');
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('.');
  await near();
  const track = await rows();
  assert(track.length > 20);
  await p.keyboard.press('ArrowDown');
  assert(await level() > -50, 'heard with the notes of the track');
  await shot('3-track');
  await press('.finder .where-in > button:not(.closer)');
  assert(!await p.evaluate(() => document.body.classList.contains('finding')), 'back to the song');

  // ---- a kit, and one drum
  const t = await p.evaluate(() => window.S88.song.tracks.findIndex(x => x.mode === 3));
  assert(t >= 0);
  const kits = await cmd('library.alike', { t });
  assert(kits.items.length > 5);
  // (two of the racks are drum machines)
  assert.deepEqual(kits.items.map(x => x.id).filter(x => !/^(kits:|rack:(club|boom|mayfly|sideboard|jacquard|glass|cascade)$)/.test(x)), [], 'kits only');
  const drum = await cmd('library.alike', { t, pad: 0 });
  assert(drum.items.length > 10 && !drum.items.some(x => x.id.startsWith('kits:')));
  await near();
  await p.locator('.alike [role=option]').first().focus();
  await p.keyboard.press('ArrowDown');
  assert(await level() > -50, 'a drum is heard');
  await shot('4-drum');
  const before = await p.evaluate(t => window.S88.song.tracks[t].kit.map(x => JSON.stringify(x)), t);
  await p.keyboard.press('Enter');
  await p.waitForFunction(([t, k]) => JSON.stringify(window.S88.song.tracks[t].kit[0]) !== k, [t, before[0]]);
  const after = await p.evaluate(t => window.S88.song.tracks[t].kit.map(x => JSON.stringify(x)), t);
  assert.deepEqual(after.slice(1), before.slice(1), 'only that pad');
  assert.equal(JSON.parse(after[0]).note, JSON.parse(before[0]).note);
  await cmd('edit.undo');
  assert.equal(await song(), was);

  // ---- a file dropped on the library, and picked
  const snare = await p.evaluate(async () => { await window.S88Web?.exportRoms?.(); const s = window.S88.samples.find(x => (x.group || x.name) === 'STD SNARE'); const data = await window.S88.sampleData(s); return data?.length ? { rate: s.rate, data: [...data] } : null; });
  assert(snare, 'the drum is here');
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), (async () => {
    await press('.finder .where-in > button:not(.closer)');
    await p.evaluate(() => window.S88Surface.page.g.find('sounds'));
    await press('.finder .likes');
    await p.waitForSelector('.pl-pop [role=menuitem]');
    await shot('5-menu');
    await p.locator('.pl-pop [role=menuitem]').last().click();
  })()]);
  await chooser.setFiles({ name: 'My snare.wav', mimeType: 'audio/wav', buffer: wav(snare.data, snare.rate) });
  await p.waitForFunction(() => /My snare/.test(document.querySelector('.finder .way').textContent), null, { timeout: 30000 });
  const like = await rows();
  assert(like.slice(1, 6).some(r => /snare/i.test(r.name)), JSON.stringify(like.slice(0, 6)));
  await p.locator('.alike [role=option]').first().click();
  assert(await level() > -50, 'the file is heard');
  await shot('6-file');
  assert.equal(await song(), was, 'it is not put in the song');

  // ---- a recording in the song: another takes its place
  await cmd('track.add', { mode: 4 });
  const a = await p.evaluate(async ({ rate, data }) => {
    const id = await window.S88Takes.fromFile(new File([new Uint8Array(data)], 'hit.wav', { type: 'audio/wav' })), t = window.S88.song.tracks.length - 1; void rate;
    window.S88C.exec('clip.add', { clip: { media: id, at: 16, lock: 0, bpm: window.S88.song.bpm, name: 'My hit', gain: -3 } }, { at: { track: t } });
    return t;
  }, { rate: snare.rate, data: [...wav(snare.data, snare.rate)] });
  const clip = await cmd('library.alike', { t: a, clip: 0 });
  assert(clip.items.length > 10 && clip.items.every(x => x.id.startsWith('recordings:')), JSON.stringify(clip).slice(0, 300));
  const old = await p.evaluate(a => window.S88.song.tracks[a].clips[0], a), steps = await p.evaluate(() => window.S88Doc.history.length);
  await press('.alike [role=option]:nth-child(2)');
  await p.waitForFunction(([a, m]) => window.S88.song.tracks[a].clips[0].media !== m, [a, old.media], { timeout: 20000 });
  const now = await p.evaluate(a => window.S88.song.tracks[a].clips[0], a);
  assert.deepEqual([now.at, now.gain], [old.at, old.gain]);
  assert.equal(await p.evaluate(() => window.S88Doc.history.length), steps + 1);
  await shot('7-clip');
  assert.deepEqual(errors, []);
  await c.close();
}
try {
  for (const width of process.env.WIDTH ? [+process.env.WIDTH] : [1280, 390]) await visit(width);
  console.log('sounds like this: ok');
} finally { await b.close(); }
