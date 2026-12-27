// Every setting a person could turn on the cards of the old plane is turned somewhere on the page: settings-reach.json holds
// what the cards had, song by song, and each is looked for in its place, with every More open.
//   node tests/browser/run.mjs settings-reach
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, home } from './site.mjs';

const WANT = JSON.parse(fs.readFileSync(new URL('./settings-reach.json', import.meta.url), 'utf8'));
/** where a control has another name than its setting: one that turns several, or a drawing with more than one in it */
const ALSO = [
  [/^tracks\.T\.level$/, 'fdT'],
  [/^tracks\.T\.pan$/, 'panT'],
  [/^(tracks\.T)\.eq\.(\w+)$/, 'tT.eq.$2'],
  [/^mix\.eq\.(\w+)$/, 'song.eq.$1'],
  [/^(.*\.ops\.N)\.pos[YZ]?$/, '$1.cube'],
  [/^tracks\.T\.patch\.mic(Pair|[LR][XY])$/, 'mics'],
  [/^tracks\.T\.patch\.micHeight$/, 'micT'],
  [/^tracks\.T\.patch\.micPattern$/, 'Pickup:1'],
];

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
p.on('pageerror', e => errors.push(e.message));
await p.goto(home('#map'));   // (from the Map each place opens whole; in the Song view the pane below has the first few and All settings)
await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });

/** the songs that are looked at: the one that opens, then a sound of each kind of layer, and a few more */
const kinds = await p.evaluate(() => window.S88.OPTYPES.filter(k => k !== 'OFF'));
const songs = ['', ...kinds, 'mics', 'second filter', 'lfo'];
assert.deepEqual(Object.keys(WANT).sort(), [...songs].sort(), 'settings-reach.json has every song');

const tracks = await p.evaluate(() => window.S88.song.tracks.map((_, t) => t));

const plain = k => k.replace(/tracks\.\d+/, 'tracks.T').replace(/\b(ops|kit|lfo|mod|fx|sends|inserts)\.\d+/g, '$1.N');

async function become(name) {
  await p.evaluate(name => {
    const song = window.S88.song, O = window.S88Ops, t = 3, at = ['tracks', t, 'patch'];
    const put = ops => window.S88App.editBy(ops, 'TEST');
    if (!name) return;
    if (name === 'mics') return put([O.set([...at, 'ops', 0, 'type'], 'PIANO'), O.set([...at, 'ops', 0, 'level'], 80), O.set([...at, 'micPair'], 1)]);
    if (name === 'second filter') return put([O.set([...at, 'filter'], 12), O.set([...at, 'filter2'], 12)]);   // (LADDER 24, which has a SHAPE)
    if (name === 'lfo') return put([O.set([...at, 'lfo', 0, 'shape'], 13)]);
    // (a new VOICE is THE SINGER's, who has only what she uses: the cards had the voice before her, a choir of it)
    const old = name === 'VOICE' ? [O.set([...at, 'ops', 0, 'engine'], 0), O.set([...at, 'ops', 0, 'choir'], 4)] : [];
    put([O.set([...at, 'ops', 0, 'type'], name), O.set([...at, 'ops', 0, 'level'], 80), ...old]);
  }, name);
}

/** every control in a place, once all of it is open */
async function controls(id) {
  await p.evaluate(id => window.S88Surface.visit(id), id);
  return p.evaluate(async () => {
    const wait = ms => new Promise(ok => setTimeout(ok, ms)), box = () => document.querySelector('.draw') || document.querySelector('.mv') || document.body;
    // (until the place stands still: a fixed wait is too short on a busy machine)
    const still = async () => {
      for (let same = 0, was = '', i = 0; same < 4 && i < 100; ++i) {
        await wait(30);
        const now = [...box().querySelectorAll('[data-k]')].map(e => e.dataset.k).join();
        same = now === was && now ? same + 1 : 0;
        was = now;
      }
    };
    await wait(120);
    await still();
    for (let i = 0; i < 60; ++i) {
      const more = box().querySelector('.g-more[aria-expanded=false]');
      if (!more) break;
      more.click();
      await wait(10);
    }
    await still();
    const found = [];
    for (const pad of [...box().querySelectorAll('.padb')].map(e => e.dataset.k)) {
      box().querySelector(`[data-k=${pad}]`).click();
      await wait(20);
      found.push(...[...box().querySelectorAll('[data-k]')].map(e => e.dataset.k));
    }
    found.push(...[...box().querySelectorAll('[data-k]')].map(e => e.dataset.k));
    // (an effect's whole face, where it has one)
    for (const k of found.filter(k => /inserts\.\d+\.open$/.test(k))) {
      box().querySelector(`[data-k="${k}"]`)?.click();
      await wait(40);
      found.push(...[...document.querySelectorAll('.ff [data-k]')].map(e => e.dataset.k));
      window.S88FxFace.close(true);
    }
    for (const more of document.querySelectorAll('.mvhead .pl-q')) {
      more.click();
      await wait(20);
      found.push(...[...document.querySelectorAll('.mvpop [data-k]')].map(e => e.dataset.k));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(20);
    }
    return found;
  });
}

/** what does nothing in most sounds, and is shown where it does something: in which songs it is looked for */
const ONLY = [[/\.patch\.mic/, ['mics']], [/\.lfo\.N\.(pos|table)/, ['lfo']], [/\.patch\.fshape/, ['second filter']],
  [/\.ops\.N\.(voiceType|harmony|vowel|glottis|len|rd|open|tongue|nasal|growl|fry|style|vibReg|scoop|overshoot|diction|legato|just|scatter|spread|blend|stage|inhale|whistle|wharm|shape|vsq)$/, ['VOICE']],   // (River is sung by THE SINGER)
  [/\.kit\.N\.fshape/, []]];   // (a drum's: tests/browser/filter-types.mjs)
/** what is not in these places: the name is in the menu of the track, the words are over the notes that sing them */
const ELSEWHERE = ['tracks.T.name', 'tracks.T.lyric'];
/** what an envelope with points has, in its window: tests/browser/envelope-kinds.mjs */
const POINTS = /\.m?env\.(sus|ls|le|loop|inv)$/;

const missing = {};
let looked = 0;
for (const name of songs) {
  await become(name);
  const places = name ? ['t3.sound', 't3.lines'] : ['mix', ...tracks.flatMap(t => ['sound', 'effects', 'lines'].map(x => `t${t}.${x}`))];
  const have = new Set();
  for (const id of places) for (const k of await controls(id)) have.add(plain(k)).add(k.replace(/^(t|fd|pan|mic)\d+/, '$1T'));
  for (const k of WANT[name]) {
    if (ELSEWHERE.includes(k) || POINTS.test(k) || ONLY.some(([a, where]) => a.test(k) && !where.includes(name))) continue;
    ++looked;
    const also = ALSO.filter(([a]) => a.test(k)).map(([a, to]) => k.replace(a, to));
    if (![k, ...also].some(x => have.has(x))) (missing[k] ||= []).push(name || 'River');
  }
}
console.log(`     ${looked} settings looked for in ${songs.length} songs`);
assert.deepEqual(missing, {}, 'a setting has no control');
// (and from the pane under the song one press opens the same whole place)
await p.locator('.bar').getByRole('button', { name: 'Song', exact: true }).click();
await p.waitForTimeout(600);
await p.evaluate(() => window.S88Surface.visit('t3.sound'));
const few = await p.locator('[data-k^="tracks.3.patch"]').count();
await p.getByRole('button', { name: /^All (the )?settings/ }).first().click();
await p.waitForTimeout(600);
assert.ok(await p.locator('[data-k^="tracks.3.patch"]').count() > few, 'All settings has more than the pane');
assert.deepEqual(errors, []);
console.log('ok   every setting the plane\'s cards had has its control in a place');
await b.close();
