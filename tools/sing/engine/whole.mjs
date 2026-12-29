// Whole songs with THE SINGER, to be heard beside the old voice (docs/SINGER.md, "In whole songs").
//   node tools/sing/engine/whole.mjs make NAME OUT.json [before]     the song as the app makes it, sung by her, or by the old voice
//   node tools/sing/engine/whole.mjs take SONG.json OUT.wav BAR SECONDS [solo=T | mute=T]     from a bar on
// ENGINE=folder: the engine that has her (S88_ENGINE_DIR of wasm/build.sh). NAME: a script of ui/spl/songs, or a genre.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start, wav } from './hear.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..'), read = f => JSON.parse(readFileSync(f, 'utf8'));
const [what, name, out, ...rest] = process.argv.slice(2);
const players = ['brass', 'wind', 'bow'].map(x => 'player-' + x), families = Array.from({ length: 16 }, (_, i) => 'ddsp-fam-' + i);
const cards = ['singer-soprano', 'singer-mezzo-soprano', 'singer-contralto', 'singer-tenor', 'singer-baritone', 'singer-bass', 'vox-ml', 'GM', 'ARCHIVE', 'ddsp-gm', ...players, ...families];

/** a song's script, or a genre at seed 88, with SUNG switched to her (ui/model.js M.SUNG) and SMART MIX at work */
async function make(of, before) {
  const { boot } = createRequire(import.meta.url)(join(root, 'tests/headless.js')), H = boot();
  await H.ready;
  const w = globalThis.window, script = join(root, `ui/spl/songs/${of}.spl`);
  const sung = before ? w.S88.SING_DEFAULTS.engine : w.S88.SINGER_DEFAULTS.engine;
  w.S88.SUNG = sung;
  const song = existsSync(script);
  if (!song) { // (a song's levels are in its script, and tools/make_songs.js has no engine either)
    const engine = await start({ cards });
    H.replyOverride = (cmd, a) => cmd === 'smartMix' && a[0]?.song ? engine.call('smartMix', a[0]) : undefined;
    w.S88.smartListen = async opts => engine.call('smartMixHeard', opts);
  }
  await w.S88C.exec('song.init', {}, { confirmed: true });
  H.frames(1);
  const did = await w.S88Spl.run(song ? readFileSync(script, 'utf8') : `band.seed value=88\nband.newSong genre="${of}"\n`, w.S88App.splHost);
  if (!did.ok) throw Error(`${of}, line ${did.line}: ${did.error}`);
  await w.S88App.settling; // (SMART MIX, behind the song)
  return JSON.parse(JSON.stringify(w.S88.song));
}

/** the song from the top, and what comes before the bar is thrown away */
async function take(song, from, seconds, only = '') {
  const engine = await start({ cards });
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

if (what === 'make') { writeFileSync(out, JSON.stringify(await make(name, rest[0] === 'before'))); process.exit(0); }
if (what === 'take') { wav(out, await take(read(name), +rest[0], +rest[1], rest[2]), 48000); process.exit(0); }
console.log('make NAME OUT.json [before] | take SONG.json OUT.wav BAR SECONDS [solo=T | mute=T]');
