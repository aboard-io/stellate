// HOW LOUD A PART IS that its notes do not say (docs/CONSOLES.md, "How it works"): the band's own songs, each played by the
// engine and metered part by part, held against SMART MIX's rule. What is left over is laid to each part's role, its
// sound, its effects and a level that moves; what the whole comes to is laid to the limiter and the console. The answer is
// ui/presets/heard.json, and ui/consoles.js puts a new song at its loudness by it, with nothing played.
//   node tools/heard_lab.mjs hear FILE.jsonl [--genres A,B] [--every 1] [--from 0] [--seed 88] [--jobs 8] [--sung]
//        (--sung: only those that a new singer sings, and she sings them all)
//   node tools/heard_lab.mjs fit FILE.jsonl... [--write]     what it comes to, tried on songs it has not met
//   node tools/heard_lab.mjs aim FILE.jsonl...               how far each song came out from the loudness it was made for
// ENGINE=folder uses a test build of the engine in place of ui/.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const need = createRequire(import.meta.url), here = fileURLToPath(import.meta.url), ui = fileURLToPath(new URL('../ui/', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const what = args[0], files = args.filter(a => a.endsWith('.jsonl')), BOOK = ui + 'presets/heard.json';
const rows = f => existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
const r1 = x => Math.round(x * 10) / 10, db = p => 10 * Math.log10(Math.max(p, 1e-12));

// ======================================================================= the songs, heard
async function hear() {
  const all = JSON.parse(readFileSync(ui + 'genres.json', 'utf8')).genres.map(g => g.name), named = opt('--genres');
  const list = named ? named.split(',') : all.filter((_, i) => i % +opt('--every', 1) === +opt('--from', 0));
  const jobs = Math.min(list.length, +opt('--jobs', 8)), part = opt('--part');
  if (part == null) {
    await Promise.all(Array.from({ length: jobs }, (_, k) => new Promise(done => spawn(process.execPath, [here, ...args, '--part', k], { stdio: 'inherit' }).on('exit', done))));
    return;
  }
  const { start } = await import('./sing/engine/hear.mjs'), H = need('../tests/headless.js').boot();
  await H.ready;
  const w = globalThis.window, seed = +opt('--seed', 88), had = new Set(rows(files[0]).map(r => r.genre + r.seed));
  const cards = ['singer-soprano', 'singer-mezzo-soprano', 'singer-contralto', 'singer-tenor', 'singer-baritone', 'singer-bass', 'vox-ml', 'GM', 'ARCHIVE', 'ddsp-gm', 'player-brass', 'player-wind', 'player-bow', ...Array.from({ length: 16 }, (_, i) => 'ddsp-fam-' + i)];
  let e = await start({ cards }), n = 0;
  H.replyOverride = (cmd, a) => cmd === 'smartMix' && a[0]?.song ? e.call('smartMix', a[0]) : undefined;
  for (const [i, genre] of list.entries()) {
    if (i % jobs !== +part || had.has(genre + seed)) continue;
    try {
      if (n++ % 6 === 5) e = await start({ cards }); // (the engine keeps what every song brought)
      const sung = args.includes('--sung') || (i + seed) % 3 ? 6 : 5;
      w.S88.SUNG = sung; // (whoever sings, their loudness is their own)
      await w.S88C.exec('song.init', {}, { confirmed: true });
      const made = await w.S88Spl.run(`band.seed value=${seed}\nband.newSong genre="${genre}"\n`, w.S88App.splHost);
      if (!made.ok) throw new Error(made.error);
      w.S88.stop(); H.frames(1);
      if (args.includes('--sung') && w.S88App.leadVoice(w.S88.song) < 0) continue;
      const s = JSON.parse(JSON.stringify(w.S88.song)), song = JSON.stringify(s), P = w.S88Consoles;
      const rule = e.call('smartMix', { song, eq: 0, inserts: 0 }).report.tracks, heard = e.call('smartMixHeard', { song, set: 0, most: 40, enough: 12 }).report.heard;
      const parts = s.tracks.map((t, k) => ({ name: t.name, sound: P.keyOf(t), role: rule[k].role, rule: rule[k].loudness, heard: heard.tracks[k], plays: rule[k].activity, level: t.level,
        moves: +P.moves(t), strips: t.mode === 3 && t.kit ? r1(P.strips(t, p => p?.strip?.level ?? 100)) : 0, inserts: (t.inserts || []).filter(q => q && q.type !== 'OFF' && q.on).map(q => [q.type, q.mix]) }));
      // (and how far over the band her words are followed: SMART MIX's ears again, as they hear the song behind the music)
      const at = await w.S88App.consoleAim(s), words = parts.some(p => p.sound.endsWith(', singer')) ? e.call('smartMixHeard', { song, ...at, first: 12, most: 40, enough: 12 }).report.words : null;
      appendFileSync(files[0], JSON.stringify({ genre, seed, sung, console: s.console?.name || '', aim: at?.target, gain: s.mix.gain, out: heard.master, ...(words ? { over: P.OVER + words.up } : {}), parts }) + '\n');
    } catch (x) { console.error(genre + ': ' + String(x.message || x).slice(0, 160)); e = await start({ cards }); }
  }
  process.exit(0);
}

// ======================================================================= what is left over, and whose it is
const HOLD = { role: 0.3, sound: 1, insert: 0.5, moves: 0.5 }; // (how hard each is held to nothing: a sound met once is mostly its role's)
const sounds = p => p.rule != null && p.heard > -60;
const causes = p => [['role ' + p.role, 1], ['sound ' + p.sound, 1], ...(p.moves ? [['moves', 1]] : []), ...p.inserts.map(([t, mix]) => ['insert ' + t, mix / 100])];
/** the parts' causes, a little at a time until they stop moving; a part far from the others pulls less */
function partsOf(songs) {
  const list = songs.flatMap(s => s.parts.filter(sounds)).map(p => ({ y: p.heard - p.rule - p.strips, c: causes(p) })), dB = new Map(), of = new Map();
  for (const x of list) for (const [k, v] of x.c) { dB.set(k, 0); of.set(k, [...(of.get(k) || []), [x, v]]); }
  let all = 0; for (const x of list) x.left = x.y;
  const pull = x => 1 / Math.max(1, Math.abs(x.left) / 3);
  for (let i = 0; i < 300; ++i) {
    let a = 0, b = 0; for (const x of list) { a += pull(x) * x.left; b += pull(x); }
    all += a / b; for (const x of list) x.left -= a / b;
    for (const [k, l] of of) {
      const was = dB.get(k); let up = 0, down = HOLD[k.split(' ')[0]];
      for (const [x, v] of l) { up += pull(x) * v * (x.left + was * v); down += pull(x) * v * v; }
      const now = up / down; dB.set(k, now); for (const [x, v] of l) x.left += (was - now) * v;
    }
  }
  return { all, dB };
}
const told = (m, p) => p.rule + p.strips + m.all + causes(p).reduce((a, [k, v]) => a + (m.dB.get(k) || 0) * v, 0);
const inAll = (m, s) => db(s.parts.filter(sounds).reduce((a, p) => a + p.plays * 10 ** (told(m, p) / 10), 0)) + s.gain;
/** what comes out for what goes in: as much, until the limiter holds it under `top` */
const outOf = (o, x) => o.top - o.soft * Math.log(1 + Math.exp((o.from - x) / o.soft));
/** the limiter's curve, and what each console adds to what goes in */
function wholeOf(m, songs) {
  const x = songs.map(s => inAll(m, s)), names = [...new Set(songs.map(s => s.console))], add = Object.fromEntries(names.map(n => [n, 0]));
  let o = { top: -6, from: -6, soft: 5 };
  const cost = q => songs.reduce((a, s, i) => { const e = Math.abs(s.out - outOf(q, x[i] + add[s.console])); return a + (e < 1.5 ? e * e / 2 : 1.5 * (e - 0.75)); }, 0);
  for (let round = 0; round < 40; ++round) {
    for (let step = 2; step > 0.02; step /= 2) for (const k of ['top', 'from', 'soft']) for (const by of [step, -step]) { const q = { ...o, [k]: o[k] + by }; if (q.soft > 0.5 && q.top < 0 && cost(q) < cost(o)) o = q; }
    for (const n of names) { // (as a part's cause: held to nothing by one song)
      let up = 0, down = 1;
      songs.forEach((s, i) => { if (s.console !== n) return; const at = x[i] + add[n], g = (outOf(o, at + 0.1) - outOf(o, at)) / 0.1, e = s.out - outOf(o, at), w = 1 / Math.max(1, Math.abs(e) / 1.5); up += w * g * (e + g * add[n]); down += w * g * g; });
      add[n] = up / down;
    }
  }
  return { o, add };
}
/** what is still left over in each genre, over its songs: its parts', the whole's, and where her words were followed
 * @param {number} hold how many songs' worth it is held to nothing by */
function genresOf(m, w, songs, hold = 0.3) {
  const by = new Map(), mean = l => l.reduce((a, b) => a + b, 0) / (l.length + hold);
  for (const s of songs) by.set(s.genre, [...(by.get(s.genre) || []), s]);
  return Object.fromEntries([...by].map(([genre, l]) => {
    const parts = {}, lists = l.map(own);
    for (const [i, s] of l.entries()) s.parts.forEach((p, k) => { if (sounds(p)) { const [n, at] = lists[i][k]; ((parts[n] ??= [])[at] ??= []).push(p.heard - told(m, p)); } });
    const whole = mean(l.map(s => s.out - outOf(w.o, db(s.parts.filter(sounds).reduce((a, p) => a + p.plays * 10 ** (p.heard / 10), 0)) + s.gain + (w.add[s.console] || 0))));
    const mine = l.filter(s => s.over != null), hers = mine.filter(s => s.sung === 6), over = (hers.length ? hers : mine).map(s => s.over);   // (the old voice is followed at another loudness)
    return [genre, { whole: r1(whole), ...(over.length ? { over: r1(over.reduce((a, b) => a + b, 0) / over.length) } : {}), parts: Object.fromEntries(Object.entries(parts).map(([n, a]) => [n, Array.from(a, q => q ? r1(mean(q)) : 0)])) }];
  }));
}
/** each part's place in its genre's book: its sound (whichever voice sings), and which of the tracks with that sound */
const own = s => { const met = new Map(); return s.parts.map(p => { const n = p.sound.replace(/, singer$/, ''), at = met.get(n) || 0; met.set(n, at + 1); return [n, at]; }); };
const say = (name, l) => { const a = l.map(Math.abs).sort((p, q) => p - q), at = q => a[Math.min(a.length - 1, Math.floor(q * a.length))].toFixed(1); console.log(name.padEnd(28) + a.length + ': half within ' + at(0.5) + ' dB, nine in ten ' + at(0.9) + ', the worst ' + at(1) + '; within 2 dB ' + Math.round(100 * a.filter(x => x <= 2).length / a.length) + '%'); };
function fit() {
  const songs = files.flatMap(rows), kinds = [...new Set(songs.map(s => s.genre))], parts = [], whole = [];
  for (let k = 0; k < 8; ++k) {
    const mine = s => kinds.indexOf(s.genre) % 8 === k, m = partsOf(songs.filter(s => !mine(s))), w = wholeOf(m, songs.filter(s => !mine(s)));
    for (const s of songs.filter(mine)) { parts.push(...s.parts.filter(sounds).map(p => p.heard - told(m, p))); whole.push(s.out - outOf(w.o, inAll(m, s) + (w.add[s.console] || 0))); }
  }
  say('parts, by the notes alone', songs.flatMap(s => s.parts.filter(sounds).map(p => p.heard - p.rule)));
  say('parts it has not met', parts); say('songs it has not met', whole);
  const m = partsOf(songs), w = wholeOf(m, songs), G = genresOf(m, w, songs);
  { // (a genre's other songs, by what is known of it: every seed in turn left out)
    const parts = [], whole = [], over = [];
    for (const seed of new Set(songs.map(s => s.seed))) {
      const g = genresOf(m, w, songs.filter(s => s.seed !== seed));
      for (const s of songs) if (s.seed === seed && g[s.genre]) {
        const k = g[s.genre], at = own(s), knows = p => { const [n, i] = at[s.parts.indexOf(p)]; return told(m, p) + ((k.parts[n] || [])[i] || 0); };
        parts.push(...s.parts.filter(sounds).map(p => p.heard - knows(p)));
        whole.push(s.out - k.whole - outOf(w.o, db(s.parts.filter(sounds).reduce((a, p) => a + p.plays * 10 ** (knows(p) / 10), 0)) + s.gain + (w.add[s.console] || 0)));
        if (s.over != null && s.sung === 6 && k.over != null) over.push(s.over - k.over);
      }
    }
    if (parts.length) { say('parts, its genre met', parts); say('songs, its genre met', whole); say('the singer over the band', over); }
  }
  if (!args.includes('--write')) return;
  const of = k => Object.fromEntries([...m.dB].filter(([n]) => n.startsWith(k + ' ')).map(([n, v]) => [n.slice(k.length + 1), r1(v)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  const tidy = q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, r1(v)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  writeFileSync(BOOK, JSON.stringify({ about: 'dB each part is heard above what SMART MIX works out from its notes, and what the master makes of them all: node tools/heard_lab.mjs, from ' + songs.length + ' songs',
    all: r1(m.all), roles: of('role'), inserts: of('insert'), lanes: r1(m.dB.get('moves') || 0), out: tidy(w.o), consoles: tidy(w.add), sounds: of('sound'), genres: 0 }, null, 1).replace('"genres": 0', '"genres": {\n' + Object.keys(G).sort().map(g => '  ' + JSON.stringify(g) + ': ' + JSON.stringify(G[g])).join(',\n') + '\n }') + '\n');
}
function aim() {
  const songs = files.flatMap(rows).filter(s => s.aim != null), off = songs.map(s => ({ n: s.genre, by: s.out - s.aim })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  say('songs, from their loudness', off.map(x => x.by)); console.log('the furthest: ' + off.slice(0, 8).map(x => x.n + ' ' + (x.by > 0 ? '+' : '') + x.by.toFixed(1)).join(', '));
}
const does = { hear, fit, aim }[what];
if (!does || !files.length) { console.error('usage: node tools/heard_lab.mjs hear|fit|aim FILE.jsonl'); process.exit(1); }
await does();
