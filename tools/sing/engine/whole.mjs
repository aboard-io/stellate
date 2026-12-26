// Whole songs with THE SINGER, to be heard beside the old voice (docs/SINGER.md, "In whole songs").
//   node tools/sing/engine/whole.mjs make NAME OUT.json [before]     the song: hers and mended, or as it was, with SUNG
//   node tools/sing/engine/whole.mjs take SONG.json OUT.wav BAR SECONDS [solo=T | mute=T]     from a bar on
// ENGINE=folder: the engine that has her (S88_ENGINE_DIR of wasm/build.sh). NAME: one of SONGS, below.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SINGER, start, wav } from './hear.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..'), read = f => JSON.parse(readFileSync(f, 'utf8'));
const [what, name, out, ...rest] = process.argv.slice(2);

// What each song needed for her: a file, or a genre at seed 88; her track; levels by the track's name; and what else.
// The levels were set by ear, blind: her words are followed, and the band is still there.
const SONGS = {
  'new-river': { file: 'new-river', singer: 6 },
  'river-road': { file: 'band-river-road', singer: 3, down: 5, most: 76,   // (E major down to B: it lay a fourth too high)
    levels: { BASS: 54, GUITAR: 21, 'GUITAR WASH': 14, SYNTH: 17, 'HER VOICES': 9, 'GUITAR 2': 24, DRUMS: 21 },
    more(song, track) {
      Object.assign(song.mix, { glue: 20, tape: 20 });
      Object.assign(track.eq, { on: 1, mid: 75, midF: 80, midQ: 45, high: 74, highF: 88 });
      track.sends[0] = 8; track.sends[1] = 26;   // (the shimmer made an organ of her)
    } },
  'delta-blues': { genre: 'DELTA BLUES', singer: 2, as: 3, levels: { SINGER: 61, GUITAR: 58, THUMB: 22, SLIDE: 56 } },
  qawwali: { genre: 'QAWWALI', singer: 3, levels: { 'LEAD QAWWAL': 38, CLAPS: 34, DRONE: 30, HARMONIUM: 22, 'HARMONIUM 2': 16, 'THE PARTY': 24, 'SECOND VOICE': 30 } },
  'tin-pan': { genre: 'TIN PAN', singer: 3, as: 3, levels: { PLUGGER: 55 } },
};

/** her voice on a track, all as she is at rest; as: whose phrasing */
function give(song, track, defaults, as = 1) {
  const patch = song.tracks[track].patch, op = patch.ops.find(o => o.type === 'VOICE');
  for (const k of ['breath', 'effort', 'singRing', 'cons', 'vel', 'vibRate', 'vibDelay', 'phrasing']) op[k] = defaults[k];
  Object.assign(op, { engine: SINGER, choir: 1, harmony: 0, style: undefined, phraseAs: as });
  Object.assign(patch, { filter: 0, speech: { ...patch.speech, vib: 0, glide: 0 } });
}
/** the whole song in another key: every pitched note `by` semitones down */
function lower(song, by) {
  song.key = (song.key + 12 - by) % 12;
  for (const t of song.tracks) if (t.mode !== 3) for (const p of t.patterns) {
    for (const n of p.notes) n.n -= by;
    for (const s of p.subs || []) { s.lo -= by; s.hi -= by; }
  }
}

async function make(plan, before) {
  const { boot } = createRequire(import.meta.url)(join(root, 'tests/headless.js')), H = boot();
  await H.ready;
  const w = globalThis.window, engine = await start();
  // SMART MIX listens, and she is in the song it hears
  H.replyOverride = (cmd, a) => {
    if (cmd !== 'smartMix' || !a[0]?.song) return undefined;
    const song = JSON.parse(a[0].song);
    if (!before) give(song, plan.singer, H.M.SINGER_DEFAULTS, plan.as);
    return engine.call('smartMix', { ...a[0], song: JSON.stringify(song) });
  };
  let song;
  if (plan.file) song = read(join(root, `ui/songs/${plan.file}.json`));
  else {
    await w.S88C.exec('song.init', {}, { confirmed: true });
    H.frames(1);
    await w.S88Spl.run(`band.seed value=88\nband.newSong genre="${plan.genre}"\n`, w.S88App.splHost);
    song = JSON.parse(JSON.stringify(w.S88.song));
  }
  if (before) return song;
  give(song, plan.singer, H.M.SINGER_DEFAULTS, plan.as);
  if (plan.down) lower(song, plan.down);
  if (plan.most) for (const p of song.tracks[plan.singer].patterns) for (const n of p.notes) if (n.n > plan.most) n.n -= 12;
  song = w.S88Ops.applyAll(song, w.S88App.voiceRoomOps(song));   // (nothing, where there is room already)
  for (const t of song.tracks) if (plan.levels?.[t.name] != null) t.level = plan.levels[t.name];
  plan.more?.(song, song.tracks[plan.singer]);
  return song;
}

/** the song from the top, and what comes before the bar is thrown away */
async function take(song, from, seconds, only = '') {
  const players = ['brass', 'wind', 'bow'].map(x => 'player-' + x), families = Array.from({ length: 16 }, (_, i) => 'ddsp-fam-' + i);
  const engine = await start({ cards: ['singer', 'vox-ml', 'GM', 'ARCHIVE', 'ddsp-gm', ...players, ...families] });
  const [how, t] = only.split('=');
  if (how) song.tracks.forEach((x, i) => { if (how === 'solo') x.solo = i === +t ? 1 : 0; else if (i === +t) x.mute = 1; });
  engine.call('setSong', JSON.stringify(song));
  engine.call('transport', { mode: 'SONG' });
  engine.process(9600);
  engine.call('play');
  const steps = () => { const s = engine.call('status'); return (typeof s === 'string' ? JSON.parse(s) : s).transport.posSteps; };
  if (from > 1) do engine.process(1280); while (steps() < (from - 1) * 16 - 0.02);
  return engine.process(Math.round(seconds * 48000));
}

if (what === 'make') { writeFileSync(out, JSON.stringify(await make(SONGS[name], rest[0] === 'before'))); process.exit(0); }
if (what === 'take') { wav(out, await take(read(name), +rest[0], +rest[1], rest[2]), 48000); process.exit(0); }
console.log(`make NAME OUT.json [before] | take SONG.json OUT.wav BAR SECONDS [solo=T | mute=T]   (${Object.keys(SONGS).join(', ')})`);
