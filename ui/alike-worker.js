// A SOUND PLAYED AND MEASURED, away from the song: an engine of its own plays one note of it, faster than it is heard, and
// ui/alike-ear.js listens. Runs as a worker of the page (ui/alike-page.js) and in node (tools/make_alike.mjs), so a sound
// of the library and a sound of the song are played and heard in the same way. Defines S88AlikeBench:
//   HELD, LASTS                       the seconds the note is held, and the seconds that are listened to
//   await sound(factory, roms, job)   the note itself, { left, right, late }. job: { song, media?, samples?, lasts? }
//   await play(factory, roms, job)    { print, loud } of a song of one note (S88Audition.probe makes it), or null for silence
// As a worker, for the Fork (ui/fork.js): { id, roms?, song, media?, fork, lasts? } or { id, pcm, rate, fork } -> { id, heard }: the
// sound in one channel and what S88ForkEar.hear has of it, { pcm, rate, tap, ring }.
// As a worker: { id, roms?, song, sort, note } or { id, left, right, rate } -> { id, heard } or { id, error }. The roms are kept.
(function (root) {
'use strict';
const inWorker = typeof importScripts === 'function' && typeof document === 'undefined';
if (inWorker) try { root.importScripts('lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js'); root.importScripts('faults.js'); } catch { /* it works without it */ }
if (inWorker) root.importScripts('s88engine.js?v=108', 'export-core.js', 'alike-ear.js');
const Ear = () => root.S88AlikeEar, Export = () => root.S88Export;
const RATE = 48000, BLOCK = 128, HELD = 1.25, LASTS = 2.75;

// (how loud a sound is with one note says little of how loud a tune on it is)
const TUNE = [[0, 48], [4, 55], [8, 60], [12, 64]];
/** what is heard of a sound: its numbers from one note, and its loudness, for one with a key, from a few */
async function play(factory, roms, job) {
  const heard = await listen(factory, roms, job);
  if (!heard || job.sort !== 'note') return heard;
  const song = JSON.parse(JSON.stringify(job.song)), p = song.tracks[0].patterns[0], [one] = p.notes;
  p.notes = TUNE.map(([s, n]) => ({ ...one, s, n, l: 4 }));
  const tune = await listen(factory, roms, { ...job, song });
  return { print: heard.print, loud: tune ? tune.loud : heard.loud };
}
/** a new engine for each sound: what the last one left ringing, or drew by chance, is not in it */
async function sound(factory, roms, { song, media, samples, lasts = LASTS }) {
  const engine = await Export().openEngine(factory, roms, RATE);
  Export().load(engine, { song, media, samples });
  const late = ((engine.status().mix || {}).latency || 0) / RATE;
  engine.call('transport', { mode: 'SONG', rec: false, metro: false });
  engine.call('locate', { bar: 0 });
  engine.call('play');
  const blocks = Math.ceil((lasts + late) * RATE / BLOCK);
  const left = new Float32Array(blocks * BLOCK), right = new Float32Array(blocks * BLOCK);
  for (let k = 0; k < blocks; ++k) {
    const [l, r] = engine.process(BLOCK);
    left.set(l, k * BLOCK);
    right.set(r, k * BLOCK);
    if (k % 12 === 0) engine.idle();
  }
  return { left, right, late };
}
async function listen(factory, roms, job) {
  const { left, right, late } = await sound(factory, roms, job), { sort, note } = job;
  // (a drum is not held, and has no key: it is heard as a recording of it would be)
  return Ear().measure(left, right, RATE, sort === 'note' ? { off: HELD + late, note } : {});
}

root.S88AlikeBench = { HELD, LASTS, sound, play };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88AlikeBench;
if (!inWorker) return;
let roms = null;
async function forFork(job) {
  if (!root.S88ForkEar) root.importScripts('os/app/fork-ear.js');
  let { pcm, rate = RATE } = job;
  if (job.song) {
    const { left, right } = await sound(root.S88Engine, roms, job);
    pcm = left.map((v, i) => (v + right[i]) / 2);
  }
  return { pcm, rate, ...root.S88ForkEar.hear(pcm, rate) };
}
root.onmessage = async ({ data: job }) => {
  try {
    roms = job.roms || roms;
    const heard = job.fork ? await forFork(job) : job.song ? await play(root.S88Engine, roms, job)
      : Ear().measure(job.left, job.right, job.rate);
    root.postMessage({ id: job.id, heard }, job.fork ? [heard.pcm.buffer] : []);
  } catch (e) { root.S88Faults?.error('', e); root.postMessage({ id: job.id, error: String(e && e.message || e) }); }
};
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
