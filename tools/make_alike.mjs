// The fingerprint of every sound of the library, measured by playing it (ui/alike-ear.js says what the numbers are):
//   node tools/make_alike.mjs            writes ui/presets/alike.json, measuring only the sounds that changed
//   node tools/make_alike.mjs --all      measures all of them again, and makes the scale of each number again
//   node tools/make_alike.mjs --check    writes nothing, and fails when a sound has changed or has none
// Each sound is played in the built engine (ui/s88engine.wasm): one note at the key its family is heard at, held for 1.25
// seconds. A drum of a kit is played alone; a hit or a noise among the recordings is played whole, at its own pitch. What is not heard (a
// rack that is an effect) has no fingerprint. Run it when presets, racks or recordings change, and with --all when the
// engine or the ear does.
import { createHash } from 'node:crypto';
import { fork } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url), ui = new URL('ui/', root), require = createRequire(import.meta.url);
const FILE = new URL('presets/alike.json', ui), read = f => readFileSync(new URL(f, ui));
// (S88_ENGINE_DIR: an engine built apart, as tests/headless.js takes it)
const built = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(ui), 's88engine');
const hash = (...of) => of.reduce((h, x) => h.update(x), createHash('sha256')).digest('base64url');
const bytes = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

// ---- a process that plays: { id, song, note } in, { id, heard } out
if (process.argv[2] === '--player') {
  for (const f of ['export-core.js', 'alike-ear.js', 'alike-worker.js']) await import(new URL(f, ui));
  const card = name => ({ name, json: existsSync(new URL('cards/' + name + '.json', ui)) ? read('cards/' + name + '.json').toString() : '{}', buf: bytes(read('cards/' + name + '.bin')) });
  const roms = { wasm: readFileSync(built + '.wasm'), lib: { json: read('samples.json').toString(), buf: bytes(read('samples.wav')) },
    tables: { json: read('tables.json').toString(), buf: bytes(read('tables.wav')) },
    cards: ['vox-ml', 'singer-soprano', 'singer-mezzo-soprano', 'singer-contralto', 'singer-tenor', 'singer-baritone', 'singer-bass', 'player-brass', 'player-wind', 'player-bow', 'ddsp-gm',
      ...Array.from({ length: 16 }, (_, i) => 'ddsp-fam-' + i)].map(card) };
  const gm = card('gm'), factory = require(built + '.js');
  process.on('message', async job => {
    try {
      const heard = await globalThis.S88AlikeBench.play(factory, job.song.machine?.gm ? { ...roms, cards: [...roms.cards, gm] } : roms, job);
      process.send({ id: job.id, heard });
    } catch (e) { process.send({ id: job.id, error: String(e?.stack || e) }); }
  });
}

/** the jobs done by as many processes as there is room for: a map of id to what was heard, null for silence */
export async function measure(jobs, told = () => {}) {
  const out = new Map();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 4)) }, () => new Promise((done, fail) => {
    const player = fork(fileURLToPath(import.meta.url), ['--player'], { serialization: 'advanced' });
    const give = () => { if (next < jobs.length) player.send(jobs[next++]); else { player.kill(); done(); } };
    player.on('message', r => {
      if (r.error) { player.kill(); return fail(new Error(r.id + ': ' + r.error)); }
      out.set(r.id, r.heard);
      told(out.size);
      give();
    });
    player.on('error', fail);
    give();
  })));
  return out;
}

/** the app in node, with all that makes a sound of the library */
export async function app() {
  const kit = await import(new URL('tests/hosts-kit.mjs', root));
  for (const f of ['sound-kinds.js', 'audition.js', 'spl-bridge.js', 'model-tuning.js', 'model-kit.js']) await import(new URL(f, ui));
  const W = window, bridge = W.S88SplBridge;
  W.S88RackStudio = { ready: async () => {}, fetchText: async p => read(p).toString(), lib: kit.lib };
  await Promise.all([W.S88Library.ready(), W.S88L.presetsReady('patches'), W.S88L.presetsReady('kits'), bridge.ensureReady()]);
  W.S88SoundKinds.connect({ kits: () => W.S88L.loadPresets('kits'), patches: () => W.S88L.loadPresets('patches'),
    program: i => bridge.programPatch(bridge.meta.n9SoundPresets.find(p => p.name === i.name), null) });
  return kit;
}
/** the key a sound is played at: its own; where it has none, that of its namesake in another library, or the one that a good
 * part of its group is played at; and else its family's */
const keys = () => {
  const items = JSON.parse(read('presets/library.json')).items, median = l => l.sort((a, b) => a - b)[l.length >> 1];
  const bare = i => i.name.toLowerCase().replace(/,.*/, ''), names = new Map(), groups = new Map();
  for (const i of items) if (i.kind === 'patches') {
    if (i.home != null) names.set(bare(i), (names.get(bare(i)) || []).concat(i.home));
    groups.set(i.family + i.group, (groups.get(i.family + i.group) || []).concat(i.home ?? []));
  }
  const many = i => items.filter(x => x.kind === 'patches' && x.family + x.group === i.family + i.group).length;
  const own = new Map(items.map(i => [i.id, i.home]));
  return i => {
    if (own.get(i.id) != null) return i.home;
    if (names.has(bare(i))) return median(names.get(bare(i)));
    const group = groups.get(i.family + i.group);
    return group?.length * 3 >= many(i) && group.length > 1 ? median(group) : i.home ?? 60;
  };
};
const KINDS = ['patches', 'programs', 'models', 'gm', 'drones', 'waves', 'racks', 'recordings'];
/** what is played for each sound: [{ id, sort, song, note }] */
export async function jobsOf(kit) {
  const { S88Library: Lib, S88SoundKinds: SK, S88Audition: Audition } = window, M = kit.M, out = [];
  const song = s => JSON.parse(M.songForEngine(s)), keyOf = keys();
  for (const i of Lib.items()) {
    if (i.family === 'Init' || /:(off|init|init-kit)$/.test(i.id)) continue;
    if (i.kind === 'kits') {
      const ops = await SK.itemOps(0, i), pads = Lib.named(window.S88L.loadPresets('kits'), i.name).kit;
      pads.forEach((p, pad) => out.push({ id: 'pad:' + i.id.slice(5) + '/' + pad, sort: 'hit', song: song(Audition.probe(ops, { pad })) }));
    }
    if (!KINDS.includes(i.kind)) continue;
    const take = i.kind === 'recordings' && M.samples.find(q => (q.group || q.name) === i.ref);
    if (take && ['DRUM', 'PERC', 'FOUND'].includes(take.cat)) {
      const s = Audition.probe(SK.whole(i.name, i.ref), { note: take.root });
      s.tracks[0].patterns[0].notes[0].l = 22; // (as long as is listened to)
      out.push({ id: i.id, sort: 'hit', note: take.root, song: song(s) });
      continue;
    }
    const note = keyOf(i);
    // (a model of a drum is a drum, though the keys play it)
    out.push({ id: i.id, sort: i.family === 'Drums' ? 'hit' : 'note', note, song: song(Audition.probe(await SK.itemOps(0, i), { note })) });
  }
  for (const j of out) j.hash = hash(j.sort + (j.note ?? ''), JSON.stringify(j.song)).slice(0, 5);
  return out;
}

/** each kit's kick, snare, closed and open hat, by number: what it is compared with other kits by */
const kitsOf = () => window.S88Library.items().filter(i => i.kind === 'kits' && !/init/.test(i.id)).map(i =>
  [i.id.slice(5), ...window.S88Audition.roles(window.S88Library.named(window.S88L.loadPresets('kits'), i.name).kit)]);
/** the scale of each number: from the second of a hundred sounds to the ninety-eighth, so that a freak does not set it */
const scaleOf = prints => prints[0].map((_, k) => {
  const l = prints.map(p => p[k]).sort((a, b) => a - b), at = p => l[Math.round(p * (l.length - 1))];
  return [at(0.02), Math.max(at(0.98), at(0.02) + 1e-3)].map(v => Number(v.toFixed(4)));
});
const text = file => '{\n' + Object.entries(file).map(([k, v]) => JSON.stringify(k) + ': ' +
  (k === 'sounds' || k === 'kits' ? '[\n' + v.map(x => JSON.stringify(x)).join(',\n') + '\n]' : JSON.stringify(v))).join(',\n') + '\n}\n';

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] !== '--player') {
  const all = process.argv.includes('--all'), check = process.argv.includes('--check');
  const jobs = await jobsOf(await app()), Alike = window.S88Alike, wide = Alike.NAMES.length;
  const ear = hash(...['alike-ear.js', 'alike-worker.js'].map(read)).slice(0, 8), engine = hash(readFileSync(built + '.wasm')).slice(0, 8);
  const old = existsSync(FILE) && !all ? JSON.parse(readFileSync(FILE)) : null, had = new Map();
  if (old) {
    const prints = Buffer.from(old.prints, 'base64'), louds = Buffer.from(old.louds, 'base64');
    let k = 0;
    for (const [, start, names] of old.sounds) for (const name of names.split(' ')) {
      had.set(start + name, { hash: old.hashes.slice(k * 5, k * 5 + 5), bytes: [...prints.subarray(k * wide, (k + 1) * wide)], loud: louds[k] });
      ++k;
    }
    for (const id of old.silent) had.set(id.slice(0, -5), { hash: id.slice(-5), bytes: null });
  }
  const changed = jobs.filter(j => had.get(j.id)?.hash !== j.hash), gone = had.size - (jobs.length - jobs.filter(j => !had.has(j.id)).length);
  const warn = old && [['ear', ear], ['engine', engine]].filter(([k, v]) => old[k] !== v).map(([k]) => 'the ' + k);
  if (warn?.length) console.log(warn.join(' and ') + ' changed since the file was made: --all measures everything again');
  if (check) {
    if (changed.length || gone) { console.error('ui/presets/alike.json is out of date: ' + changed.length + ' changed or new, ' + gone + ' gone. Run node tools/make_alike.mjs'); process.exit(1); }
    console.log(jobs.length + ' sounds are as they were measured');
    process.exit(0);
  }
  const at = Date.now(), got = await measure(changed);
  const scale = old?.scale || scaleOf([...got.values()].filter(Boolean).map(h => h.print));
  Alike.use({ scale, sounds: [], kits: [], keys: '', louds: '', prints: '' });
  const groups = new Map(), silent = [];
  for (const j of jobs) {
    const heard = got.get(j.id), start = j.id.slice(0, j.id.indexOf('/') + 1 || j.id.indexOf(':') + 1);
    const row = got.has(j.id) ? heard && Alike.packed(heard.print) : had.get(j.id).bytes;
    const loud = got.has(j.id) ? heard && Math.max(0, Math.min(255, Math.round((heard.loud + 100) * 2))) : had.get(j.id).loud;
    if (!row) { silent.push(j.id + j.hash); continue; }
    const key = j.sort + ' ' + start;
    if (!groups.has(key)) groups.set(key, { sort: j.sort, start, rows: [] });
    groups.get(key).rows.push({ name: j.id.slice(start.length), hash: j.hash, key: j.note ?? 0, loud, row });
  }
  const list = [...groups.values()], rows = list.flatMap(g => g.rows);
  const out = text({ about: 'Made by tools/make_alike.mjs. Do not edit.', ear, engine, scale, silent,
    sounds: list.map(g => [g.sort, g.start, g.rows.map(r => r.name).join(' ')]), kits: kitsOf(),
    hashes: rows.map(r => r.hash).join(''), keys: Buffer.from(rows.map(r => r.key)).toString('base64'),
    louds: Buffer.from(rows.map(r => r.loud)).toString('base64'), prints: Buffer.from(rows.flatMap(r => r.row)).toString('base64') });
  writeFileSync(FILE, out);
  console.log(changed.length + ' measured in ' + Math.round((Date.now() - at) / 1000) + ' s, ' + rows.length + ' sounds, ' + Math.round(out.length / 1024) + ' KB');
  process.exit(0);
}
