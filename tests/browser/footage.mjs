// The film clips are films: a picture is read by its time, forward, back and from anywhere; what is kept stays under its
// limit; a person's own film is kept in the browser, goes with a song's file and comes back out of it; and a frame drawn
// for an export is the frame drawn again after a jump.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const p = await context.newPage(),
    errors = [];
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });

  // the first clock clip has a hand that turns: each time has a picture of its own, the same however it is come to
  const read = await p.evaluate(async () => {
    const F = window.S88Footage,
      film = F.film('f-clock'),
      c = document.createElement('canvas');
    c.width = 64;
    c.height = 40;
    const g = c.getContext('2d', { willReadFrequently: true });
    const at = async (t, dir) => {
      const shot = await film.exact(t, dir);
      g.drawImage(shot.image, 0, 0, 64, 40);
      return {
        i: shot.i,
        sum: [...g.getImageData(0, 0, 64, 40).data].reduce((a, v, k) => (a * 31 + v * (k % 7)) >>> 0, 7),
      };
    };
    const there = [],
      back = [];
    for (let k = 0; k < 40; k++) there.push(await at(k / 12, 1));
    for (let k = 39; k >= 0; k--) back.unshift(await at(k / 12, -1));
    await film.exact(5, 1);
    const jump = await at(1, 1);
    return { there, back, jump, secs: film.secs, fps: film.fps, ref: F.cards().length };
  });
  assert.equal(read.ref, 26, 'every clip is in the list');
  assert.ok(
    Math.abs(read.secs - 128 / 24) < 0.01 && Math.abs(read.fps - 24) < 0.01,
    'as long and as fast as it was made'
  );
  assert.deepEqual(
    read.there.map(x => x.i),
    Array.from({ length: 40 }, (_, k) => k * 2),
    'the picture of that time'
  );
  assert.deepEqual(read.back, read.there, 'backwards gives the same pictures');
  assert.deepEqual(read.jump, read.there[12], 'so does a jump');
  assert.ok(new Set(read.there.map(x => x.sum)).size > 30, 'they differ from one another');

  // two pictures asked for at once by the same one: neither is forgotten
  const both = await p.evaluate(() => {
    const film = window.S88Footage.film('f-clock');
    const all = Promise.all([4.6, 2.2, 4.9, 2.6].map(t => film.exact(t, 1, 'one').then(x => x.i)));
    return Promise.race([all, new Promise(ok => setTimeout(() => ok('forgotten'), 5000))]);
  });
  assert.deepEqual(both, [110, 52, 117, 62]);

  // every clip opens, and shows a picture
  const all = await p.evaluate(async () => {
    const F = window.S88Footage,
      bad = [];
    F.room(48 << 20);
    for (const c of F.cards()) {
      const film = F.film(c.id),
        shot = await film.exact(1, 1).catch(() => null);
      if (!shot || shot.w < 500) bad.push(c.id);
    }
    return { bad, bytes: F.stats.bytes };
  });
  assert.deepEqual(all.bad, []);
  assert.ok(all.bytes <= 48 << 20, 'no more is kept than there is room for');

  // a person's own film
  const file = readFileSync(new URL('../../ui/clips/f-flag.mp4', import.meta.url)).toString('base64');
  const own = await p.evaluate(async b64 => {
    const F = window.S88Footage,
      blob = await (await fetch('data:video/mp4;base64,' + b64)).blob();
    const card = await F.add(blob, 'My flag.mov'),
      again = await F.add(blob, 'My flag.mov');
    const song = { film: { scenes: [{ objects: [{ kind: 'CLIP', clip: card.ref }] }] } },
      packed = await F.pack(song);
    const said = await F.add(new Blob(['not a film'], { type: 'video/mp4' }), 'No').catch(e =>
      String(e.message)
    );
    return { card, again: again.ref, packed, said, mine: (await F.mine()).length };
  }, file);
  assert.match(own.card.ref, /^own:[0-9a-f]{16}$/);
  assert.equal(own.again, own.card.ref, 'the same film twice is one film');
  assert.equal(own.mine, 1, 'what is no film is not kept');
  assert.equal(typeof own.said, 'string', 'and is said to be none');
  assert.equal(own.card.name, 'My flag');
  // a decoder the browser takes back is begun again; one that always breaks gives way to a <video>. Nobody is left waiting
  const fell = await p.evaluate(async () => {
    const F = window.S88Footage,
      Real = window.VideoDecoder,
      made = [],
      late = p => Promise.race([p.then(x => !!x), new Promise(ok => setTimeout(() => ok('never came'), 12000))]);
    window.VideoDecoder = class extends Real {
      constructor(o) {
        super(o);
        made.push(o);
      }
    };
    const a = F.film('goldengate'),
      first = await late(a.exact(0.2));
    made.forEach(o => o.error(new DOMException('taken back', 'QuotaExceededError')));
    const next = await late(a.exact(3));
    window.VideoDecoder = class extends Real {
      decode() {
        throw new Error('broken');
      }
    };
    const b = F.film('marketst'),
      two = await Promise.all([late(b.exact(0.5)), late(b.exact(2))]);
    window.VideoDecoder = Real;
    return { first, next, video: !!a.el, two, other: !!b.el, state: b.state };
  });
  assert.deepEqual(fell, { first: true, next: true, video: false, two: [true, true], other: true, state: 'ready' });
  // another browser, which has only the song's file
  const other = await (await browser.newContext()).newPage();
  await other.goto(home());
  await other.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  const there = await other.evaluate(async song => {
    const F = window.S88Footage,
      s = await F.unpack(song),
      shot = await F.film(s.film.scenes[0].objects[0].clip).exact(1, 1);
    return { kept: 'footage' in s, w: shot.w };
  }, own.packed);
  assert.deepEqual(there, { kept: false, w: 640 }, 'the film came in the song');
  assert.deepEqual(errors, []);
  console.log('PASS footage');
} finally {
  await browser.close();
}
