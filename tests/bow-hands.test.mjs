// What a string player's hands do besides the bow, heard in the engine (docs/SCORE-PLAYER.md): a note marked pizz. is plucked and
// rings away, on the same instrument and about as loud; arco after it is the bow as it always was; con sord. is darker and
// softer with its low notes kept; and a hand on the keys meanwhile has the bow.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url), offline = require('../tools/spl-engine.js');
const all = JSON.parse(fs.readFileSync(new URL('../ui/presets/patches.json', import.meta.url), 'utf8'));
const named = n => { const p = (all.patches || all).find(q => q.name === n); assert.ok(p, n); return p.patch || p; };
const RATE = 48000, PLUCKED = 4, MUTED = 8, say = (...a) => console.log('ok  ', ...a);

/** notes [step, key, length, how] on a track each @param {any[][]} parts @param {string} [sound] @param {any} [more] */
const song = (parts, sound = 'Violin, model', more = {}) => ({
  v: 5, name: 'T', bpm: 60, seed: 7,
  tracks: parts.map(notes => ({
    name: 'V', mode: 0, level: 80, patch: named(sound), ...more,
    patterns: [{ name: 'A', len: 64, notes: notes.map(([s, n, l, j = 0, v = 80]) => ({ s, n, l, v, ...(j ? { j } : {}) })) }],
  })),
  scenes: [{ id: 's', name: 'S', pats: parts.map(() => 0) }], sections: [{ scene: 's', bars: 4 }],
});
/** @param {any} s @param {number} secs @param {(e: any, i: number) => void} [at] told before each block */
async function play(s, secs, at = () => {}) {
  const e = await offline(RATE);
  e.call('setSong', JSON.stringify(s)); e.call('transport', { mode: 'SONG' }); e.call('play');
  const n = Math.floor(secs * RATE / 128), x = new Float32Array(n * 128);
  for (let i = 0; i < n; ++i) { at(e, i); const [l, r] = e.process(128); for (let k = 0; k < 128; ++k) x[i * 128 + k] = (l[k] + r[k]) / 2; }
  return x;
}
const level = (x, from, secs) => {
  let a = 0; const i = Math.round(from * RATE), n = Math.round(secs * RATE);
  for (let k = i; k < i + n; ++k) a += x[k] * x[k];
  return 10 * Math.log10(a / n + 1e-12);
};
/** how strong one frequency is, dB */
const tone = (x, from, secs, hz) => {
  let re = 0, im = 0; const i = Math.round(from * RATE), n = Math.round(secs * RATE), w = 2 * Math.PI * hz / RATE;
  for (let k = 0; k < n; ++k) { const g = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / n), y = x[i + k] * g; re += y * Math.cos(w * k); im += y * Math.sin(w * k); }
  return 10 * Math.log10((re * re + im * im) / (n * n) + 1e-14);
};
/** its sixth to twelfth harmonics, dB */
const top = (x, from, secs, hz) => {
  const list = []; for (let h = 6; h <= 12; ++h) list.push(10 ** (tone(x, from, secs, h * hz) / 10));
  return 10 * Math.log10(list.reduce((a, v) => a + v, 0) / list.length);
};
const falls = (x, at) => level(x, at + 0.03, 0.12) - level(x, at + 1.5, 0.2);
const HZ = n => 440 * 2 ** ((n - 69) / 12);

for (const [sound, keys] of /** @type {[string, number[]][]} */ ([['Violin, model', [62, 69, 76]], ['Viola, model', [55, 64]], ['Cello, model', [43, 55]], ['Violin section, model', [67]]])) {
  const bowed = await play(song([keys.map((n, i) => [i * 8, n, 7])], sound), keys.length * 2);
  const plucked = await play(song([keys.map((n, i) => [i * 8, n, 7, PLUCKED])], sound), keys.length * 2);
  keys.forEach((n, i) => {
    assert.ok(falls(bowed, i * 2) < 6, `${sound} ${n}: a bow holds its note, ${falls(bowed, i * 2)}`);
    assert.ok(falls(plucked, i * 2) > 12, `${sound} ${n}: a plucked string dies away, ${falls(plucked, i * 2)}`);
    const right = tone(plucked, i * 2 + 0.05, 0.3, HZ(n)), beside = tone(plucked, i * 2 + 0.05, 0.3, HZ(n + 1));
    assert.ok(right > beside + 6, `${sound} ${n}: on its note, ${right} against ${beside}`);
  });
  // (no two strokes are as loud, plucked or bowed, by 3 dB and more: the middle one of five songs')
  const loud = async (/** @type {number} */ seed, /** @type {number} */ how) => {
    const x = await play({ ...song([keys.map((n, i) => [i * 8, n, 7, how])], sound), seed }, keys.length * 2);
    return keys.map((_, i) => level(x, i * 2 + (how ? 0 : 0.3), how ? 0.15 : 0.5));
  };
  const seeds = [7, 11, 13, 17, 19], bows = [], plucks = []; for (const seed of seeds) { bows.push(await loud(seed, 0)); plucks.push(await loud(seed, PLUCKED)); }
  const middle = (/** @type {number[][]} */ of, /** @type {number} */ i) => of.map(v => v[i]).sort((p, q) => p - q)[2], by = keys.map((_, i) => middle(plucks, i) - middle(bows, i));
  keys.forEach((n, i) => assert.ok(Math.abs(by[i]) < 8, `${sound} ${n}: as loud as the bow or nearly, ${by[i].toFixed(1)}`));
  say(sound + ' plucked: falls ' + keys.map((_, i) => falls(plucked, i * 2).toFixed(0)).join(', ') + ' dB; against the bow ' + by.map(v => v.toFixed(1)).join(', '));
}
{ // a line that goes from one to the other; a short pizz. rings past its written end, and the bow leaves nothing of it
  const line = (how, long = 1.5) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i * 4, 57 + i % 3 * 2, long, how(i)]);
  for (const mode of [0, 1]) {
    const x = await play(song([line(i => i < 4 ? PLUCKED : 0)], undefined, { mode }), 9), y = await play(song([line(() => 0)], undefined, { mode }), 9);
    const held = await play(song([line(() => PLUCKED, 4)], undefined, { mode }), 3);
    const lost = level(held, 1.5, 0.1) - level(x, 1.5, 0.1);
    assert.ok(lost < 6, 'mode ' + mode + ': it rings past its end, ' + lost);
    for (const i of [5, 6, 7]) {
      const a = level(x, i + 0.05, 0.3), b = level(y, i + 0.05, 0.3);
      assert.ok(Math.abs(a - b) < 1.5, `mode ${mode}: arco is the bow again, ${a} against ${b}`);
    }
  }
  say('from pizz. to arco');
}
for (const [sound, n] of /** @type {[string, number][]} */ ([['Violin, model', 57], ['Cello, model', 45], ['Violin section, model', 57]])) {
  for (const how of [0, PLUCKED]) {
    const open = await play(song([[[0, n, 12, how]]], sound), 3), mute = await play(song([[[0, n, 12, how + MUTED]]], sound), 3);
    const at = how ? 0.02 : 0.5, high = top(open, at, 0.6, HZ(n)) - top(mute, at, 0.6, HZ(n)), soft = level(open, at, 0.6) - level(mute, at, 0.6);
    const low = tone(open, at, 0.6, HZ(n)) - tone(mute, at, 0.6, HZ(n));
    const what = sound + (how ? ' plucked' : '') + ' con sord.';
    assert.ok(high > 4, `${what}: darker, ${high}`);
    assert.ok(soft > 1 && soft < 12, `${what}: softer, ${soft}`);
    assert.ok(low < 4, `${what}: its low notes stay, ${low}`);
    say(`${what}: ${soft.toFixed(1)} dB softer, its top ${high.toFixed(1)} dB`);
  }
}
{ // a key played by hand while the score is plucked has the bow
  const s = song([[[0, 40, 1, PLUCKED], [4, 40, 1, PLUCKED]]]), hand = (e, i) => { if (i === 600) e.call('noteOn', 0, 76, 100); };
  const x = await play(s, 4, hand);
  assert.ok(level(x, 1.9, 0.15) - level(x, 3.6, 0.2) < 6, 'a hand on the keys holds its note');
  say('a hand on the keys has the bow');
}
{ // an edit while it stands: a note made pizz., and then its sound changed, as the page sends them
  const s = song([[[0, 45, 7], [8, 45, 7]]]), path = ['tracks', 0, 'patterns'];
  const made = JSON.parse(JSON.stringify(s)); made.tracks[0].patterns[0].notes[0].j = PLUCKED; made.tracks[0].patch = named('Cello, model');
  const e = await offline(RATE); e.call('setSong', JSON.stringify(s));
  assert.ok(e.call('editSong', [[path, made.tracks[0].patterns], [['tracks', 0, 'patch'], made.tracks[0].patch]]) !== false, 'the edit is taken');
  const go = f => { f.call('transport', { mode: 'SONG' }); f.call('play'); const x = new Float32Array(4 * RATE); for (let i = 0; i + 128 <= x.length; i += 128) x.set(f.process(128)[0], i); return x; };
  const f = await offline(RATE); f.call('setSong', JSON.stringify(made));
  const x = go(e), y = go(f);
  assert.ok(falls(x, 0) > 12 && falls(x, 2) < 6, `plucked, then bowed: ${falls(x, 0)}, ${falls(x, 2)}`);
  assert.ok(Math.abs(level(x, 0, 0.5) - level(y, 0, 0.5)) < 1, 'as one read again');
  say('an edit plucks a note, and changes what is plucked');
}
{ // only a score's pizz. rings past its written end: a plucked sound of one's own is stopped as the key is let go, however long its RELEASE
  const own = r => ({
    name: 'Pizzicato strings, raw', algo: 11, filter: 0, level: 90, slop: 0, player: 100, handling: 50, gain: 4.2,
    ops: [39, 40, 41, 42].map((wave, i) => ({ type: 'PHYS', wave, pos: 64, posY: 60, posZ: 110, level: 100, pan: [-22, 10, 24, -14][i], vel: 85, cons: 0, damp: 50, dens: 50, env: { a: 0, d: 300, s: 100, r } })),
  });
  const ends = async r => { const s = song([[[0, 55, 1]]]); s.tracks[0].patch = own(r); const x = await play(s, 2); return level(x, 0.05, 0.1) - level(x, 0.7, 0.1); };
  const short = await ends(260), long = await ends(1500);
  assert.ok(short > 65 && long > 65, `stopped with the key, ${short} and ${long} dB down`);
  say(`a long RELEASE is not a pizz.: ${short.toFixed(0)} and ${long.toFixed(0)} dB down`);
}
{ // the first pizz. in a song, by the page's own small edit: it sends the pattern whole, and never the song (ui/bridge.js)
  const { M } = await import('./hosts-kit.mjs');
  const s = song([[[0, 45, 7], [8, 45, 7]]]), made = JSON.parse(JSON.stringify(s)); made.tracks[0].patterns[0].notes[0].j = PLUCKED;
  const edits = M.editsBetween(s, made);
  assert.deepEqual(edits.map(x => x[0]), [['tracks', 0, 'patterns', 0]]);
  const x = await play(s, 4, (e, i) => { if (!i) assert.equal(e.call('setValues', edits), true); });
  assert.ok(falls(x, 0) > 12 && falls(x, 2) < 6, `plucked, then bowed: ${falls(x, 0)}, ${falls(x, 2)}`);
  say('the first pizz. drawn by hand is plucked');
}
process.exit(0);
