// The Mac plug-ins' sounds, worked out before they are built: each preset of plugins/catalog.json as the song the engine plays, and
// each of its knobs as the numbers in that song the host's parameter moves (docs/TARGETS.md, The plug-ins).
//   node plugins/bake.mjs OUT [ID ...]     OUT/ID/plugin.json (what it is, its parameters, its presets' names) and
//                                          OUT/ID/bank.txt (one preset a line: {song, doc?, p: [where each parameter stands, 0..1]})
// A parameter: { id, since (plugins/param-ids.json), name, unit, min, max, curve, names?, sets: [{ path, sub?, t }] }. T is the value in the song at even steps from 0 to 1.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { idOf, meaning, table } from './param-ids.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), UI = path.join(ROOT, 'ui');
const [out, ...only] = process.argv.slice(2); if (!out) { console.error('node plugins/bake.mjs OUT [ID ...]'); process.exit(2); }
const catalog = JSON.parse(fs.readFileSync(path.join(HERE, 'catalog.json'), 'utf8'));
const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
const W = globalThis.window, M = W.S88, A = W.S88App, C = W.S88C, HS = W.S88Hosts, O = W.S88Ops, clone = x => JSON.parse(JSON.stringify(x));
const patches = new Map(JSON.parse(fs.readFileSync(path.join(UI, 'presets/patches.json'), 'utf8')).map(x => [x.name, x.patch])), kits = new Map(JSON.parse(fs.readFileSync(path.join(UI, 'presets/kits.json'), 'utf8')).map(x => [x.name, x]));
const at = (o, p) => p.reduce((q, k) => (q == null ? undefined : q[k]), o), nice = s => { s = String(s).replace(/_/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s; };

/** a song of one track, with nothing on the master but a limiter that catches what would clip */
function single(track, more = {}) {
  const s = M.initSong(1), tr = Object.assign(s.tracks[0], track); s.id = 'plugin'; s.name = 'PLUGIN'; delete s.host;
  tr.level = 80; tr.pan = 0; tr.color = 'RED'; tr.midiCh = 1; tr.cur = 0; delete tr.mute; delete tr.solo;
  tr.patterns = [Object.assign(clone(M.initSong(1).tracks[0].patterns[0]), { notes: [] })]; tr.inserts = (tr.inserts || []).filter(x => x && x.type !== 'OFF');
  Object.assign(s.mix, { comp: 0, glue: 0, tape: 0, monoBass: 0, limiter: 1, ceiling: -0.3, dither: 0 }); s.fx = s.fx.map(f => Object.assign(f, { type: 'OFF', ret: 0 }));
  return Object.assign(s, more);
}
const near = (t, v) => { // (where V is on a table, 0..1)
  let best = 0, d = Infinity; for (let i = 0; i < t.length - 1; ++i) { const a = t[i], b = t[i + 1], x = b === a ? 0 : Math.max(0, Math.min(1, (v - a) / (b - a))), e = Math.abs(a + (b - a) * x - v); if (e < d - 1e-12) { d = e; best = (i + x) / (t.length - 1); } } return best; };
const read = (song, s) => { const v = at(song, s.path); return s.sub ? at(JSON.parse(v), s.sub) : v; };
const where = (params, song) => params.map(p => Math.round(near(p.sets[0].t, +read(song, p.sets[0])) * 1e6) / 1e6);
const bank = (params, songs) => songs.map(({ name, song, doc }) => ({ name, line: { song, ...(doc ? { doc } : {}), p: where(params, song) } }));

const KINDS = {
  west(e) {
    const D = W.S88WestDistributorDsp || (createRequire(import.meta.url)('../ui/west-distributor-dsp.js'), globalThis.S88WestDistributorDsp || W.S88WestDistributorDsp);
    const list = Object.values(D.PRESETS), P = [['Master', ['master']], ['Spring', ['spring']], ...[0, 1, 2, 3].map(c => ['Channel ' + (c + 1) + ' level', ['distLevel', c]]), ...[0, 1, 2, 3].map(c => ['Dial ' + (c + 1) + ' rate', ['rates', c]]), ['Fold', ['mixer', 0, 1]], ['FM', ['mixer', 0, 2]]];
    const params = P.map(([name, p]) => ({ name, unit: '%', min: 0, max: 100, sets: [{ path: p, t: [0, 1] }] }));
    return { params, presets: bank(params, list.map(p => { const s = D.createState(p.id); if (s.preset !== p.id) D.applyPreset(s, p.id); return { name: nice(p.name), song: Object.assign(clone(s), { power: false }) }; })) };
  },
  drone(e) {
    const D = W.S88DroneVoices, box = ['tracks', 0, 'inserts', 0, 'drone'], P = [['Drive', 'drive'], ['Space', 'space'], ['Level', 'level'], ['Feedback', 'feed'], ['Glide', 'glide'], ['Spread', 'spread']];
    const params = [...P.map(([name, k]) => ({ name, unit: '%', min: 0, max: 100, sets: [{ path: box, sub: [k], t: [0, 100] }] })), ...[0, 1, 2, 3].map(i => ({ name: 'Voice ' + (i + 1), unit: '%', min: 0, max: 100, sets: [{ path: box, sub: ['voices', i, 'level'], t: [0, 100] }] })),
      { name: 'Orbit speed', unit: '%', min: 0, max: 100, sets: [{ path: box, sub: ['orbit', 'speed'], t: [0, 100] }] }];
    return { params, presets: bank(params, e.drones.map(id => { const s = D.preset(id), song = D.song(s), p = D.PRESETS.find(x => x.id === id); song.id = 'plugin'; return { name: nice(p.name), song, doc: s }; })), root: D.root(D.preset(e.drones[0])) };
  },
  model(e) {
    const songs = e.presets.map(q => {
      const patch = clone(patches.get(q.from) || (() => { throw new Error('No sound called ' + q.from); })()), full = M.patch(patch), { env, ...op } = q.op; Object.assign(full.ops[0], op); Object.assign(full.ops[0].env, env || {});
      full.name = q.name; full.filter = 1; full.cut = 127; full.res = 0; Object.assign(full, q.patch); return { name: q.name, song: single({ name: q.name.toUpperCase().slice(0, 14), mode: e.mono && !q.poly ? 1 : 0, patch: full }) };
    });
    // each number of the instrument has a name for what is played: one parameter for them all, called by each
    const words = new Map(); for (const { song } of songs) { const o = song.tracks[0].patch.ops[0]; for (const [k, label, , mask] of M.KINDS[o.type].fields) { if (mask && !(Math.floor(mask / 2 ** o.wave) % 2)) continue; if (!words.has(k)) words.set(k, new Set()); words.get(k).add(nice(label)); } }
    const op = ['tracks', 0, 'patch', 'ops', 0], top = k => (['pos', 'posY', 'posZ'].includes(k) ? 127 : 100), pct = { unit: '%', min: 0, max: 100 };
    const params = [...['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath', 'dens', 'detune', 'sub'].filter(k => words.has(k)).map(k => ({ name: [...words.get(k)].slice(0, 3).join(' / '), field: k, ...pct, sets: [{ path: [...op, k], t: [0, top(k)] }] })),
      { name: 'Tone', ...pct, sets: [{ path: ['tracks', 0, 'patch', 'cut'], t: [30, 127] }] }, ...(e.mono || e.id === 'stellate-strings' ? [{ name: 'Attack', unit: 'ms', min: 0, max: 2000, curve: 'square', sets: [{ path: [...op, 'env', 'a'], t: Array.from({ length: 33 }, (_, i) => Math.round(2000 * (i / 32) ** 2)) }] }] : []),
      { name: 'Release', unit: 'ms', min: 0, max: 4000, curve: 'square', sets: [{ path: [...op, 'env', 'r'], t: Array.from({ length: 33 }, (_, i) => Math.round(4000 * (i / 32) ** 2)) }] }, { name: 'Play', unit: '', min: 0, max: 1, names: ['Chords', 'One note'], sets: [{ path: ['tracks', 0, 'mode'], t: [0, 1] }] }, { name: 'Level', ...pct, sets: [{ path: ['tracks', 0, 'level'], t: [0, 100] }] }].filter(p => !(e.without || []).includes(p.name));
    return { params, presets: bank(params, songs) };
  },
  async rack(e) {
    const ids = [...e.racks, ...fs.readdirSync(path.join(UI, 'spl/racks')).filter(f => f.startsWith(e.rackPrefix)).map(f => f.slice(0, -4)).sort()], songs = []; let params = null;
    for (const id of ids) {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const r = await A.splRun(fs.readFileSync(path.join(UI, 'spl/racks', id + '.spl'), 'utf8')); H.frames(1); if (r && r.ok === false) throw new Error(id + ': ' + r.error);
      const whole = M.song, t = whole.tracks.findIndex((_, i) => HS.at(whole, i)), tr = clone(whole.tracks[t]); if (t < 0) throw new Error(id + ': no rack');
      let doc = single({ name: e.name.toUpperCase(), mode: tr.mode, patch: tr.patch, inserts: tr.inserts }, { tables: clone(whole.tables), micro: clone(whole.micro) });
      (e.assign || []).forEach((key, i) => { const q = HS.assignOps(doc, 0, key, i); if (q.error) throw new Error(id + ' ' + key + ': ' + q.error); doc = O.applyAll(doc, q.ops); });
      if (!params) params = HS.panelParams(doc, 0).filter(p => p.slot >= 0)
        .sort((a, b) => a.slot - b.slot).map(p => ({
          name: e.names ? e.names[p.slot] : NAMES[p.label] || nice(p.label),
          key: p.key, unit: p.unit || '', min: p.min, max: p.max,
          ...(p.curve === 'log' ? { curve: 'log' } : {}),
          ...(p.names ? { names: p.names.map(nice) } : {}),
          sets: [{ path: ['tracks', 0, 'patch', 'rack', p.slot], t: [0, 100] }]
        }));
      const song = clone(HS.expand(doc)); delete song.micro; if (song.tracks[0].patch.ops[0].type === 'NET') song.tables = []; else song.micro = doc.micro;
      const meta = A.splMetadata['racks/' + id] || {}, title = String(meta.title || id).replace(new RegExp('^' + e.name + '\\s*', 'i'), '') || e.name; songs.push({ name: nice(title), song, doc });
    }
    return { params, ids, presets: bank(params, songs) };
  },
  drums(e) {
    const DM = W.S88DrumMachines, songs = e.kits.map(([name, from]) => { const k = kits.get(from); if (!k) throw new Error('No kit called ' + from); let s = single({ name: e.name.toUpperCase().slice(0, 14), mode: 3, kit: clone(k.kit || k.pads || k.patches) }); for (const p of DM.params(s.tracks[0])) if (p.label === 'LEVEL' && p.pad >= 0) s = O.applyAll(s, DM.ops(s, 0, p.key, p.value).ops); return { name, song: s }; });
    const base = songs[0].song, leaves = (a, b, p = []) => (b && typeof b === 'object' ? Object.keys(b).flatMap(k => leaves(a && a[k], b[k], [...p, Array.isArray(b) ? +k : k])) : a === b ? [] : [[p, b]]);
    const params = DM.params(base.tracks[0]).filter(p => p.pad >= 0 || p.key === 'ACCENT.LEVEL').map(p => { const N = 40, sets = new Map(); for (let i = 0; i <= N; ++i) for (const o of DM.ops(base, 0, p.key, p.min + (p.max - p.min) * i / N).ops) for (const [q, v] of leaves(null, o.value, o.path)) { if (typeof v !== 'number') continue; const k = q.join('.'); if (!sets.has(k)) sets.set(k, { path: q, t: [] }); sets.get(k).t[i] = v; }
      return { name: p.pad < 0 ? 'Accent' : nice(p.name), key: p.key, unit: '', min: 0, max: 10, sets: [...sets.values()].filter(s => new Set(s.t).size > 1) }; });
    return { params, presets: bank(params, songs) };
  },
  effect(e) {
    if (e.face) {
      const sheet = W.S88Effect.sheet(W.S88Micro.NATIVE_FACES[e.face]);
      const presets = [{ name: 'Flat', values: {} }, ...sheet.presets];
      const ins = ['tracks', 0, 'inserts', 0];
      const songs = presets.map(({ name, values }) => {
        const p = sheet.params.map(q => values[q.k] ?? q.def);
        const song = single({ name: e.face, inserts: [M.insert({ type: e.face, p })] });
        Object.assign(song.mix, { limiter: 0, consoleOn: 0 });
        song.tracks[0].level = 90.5;
        return { name, song };
      });
      const params = sheet.params.map(q => ({
        key: q.id, name: q.label, group: 'Band ' + (1 + Math.floor(q.k / 10)),
        unit: q.unit, min: q.low, max: q.high,
        ...(q.scale === 'exp' && { curve: 'log' }),
        ...(q.marks && { names: Object.values(q.marks) }),
        sets: [{ path: [...ins, 'p', q.k], t: [0, 100] }]
      }));
      params.push({ name: 'Mix', unit: '%', min: 0, max: 100,
        sets: [{ path: [...ins, 'mix'], t: [0, 100] }] },
        { name: 'On', unit: '', min: 0, max: 1, names: ['Off', 'On'],
          sets: [{ path: [...ins, 'on'], t: [0, 1] }] });
      return { params, sheet, presets: bank(params, songs) };
    }
    const songs = e.presets.map(q => ({ name: q.name, song: single({ name: e.name.toUpperCase().slice(0, 14), inserts: q.chain.map((x, i) => ({ type: e.effect[i], p: x.p, steps: 65535, mix: x.mix, ...(x.mode == null ? {} : { mode: x.mode }) })) }) }));
    for (const s of songs) { s.song.mix.limiter = 0; s.song.mix.consoleOn = 0; s.song.tracks[0].level = 90.5; }
    const params = e.effect.flatMap((type, k) => { const d = M.INSERT_TYPES.find(x => x.name === type), ins = ['tracks', 0, 'inserts', k], lead = k ? nice(type === 'VHS' ? 'Video' : type) + ' ' : '', word = s => (lead ? lead + String(s).toLowerCase() : nice(s));
      return [...(d.modes ? [{ name: word('Mode'), unit: '', min: 0, max: d.modes.length - 1, names: d.modes.map(x => (/^[IV+]+$/.test(x) ? x : nice(x).replace(/ (i+)$/i, m => m.toUpperCase()))), sets: [{ path: [...ins, 'mode'], t: [0, d.modes.length - 1] }] }] : []),
        ...d.params.map((p, i) => ({ name: word(p.label), unit: p.list ? '' : '%', min: p.min, max: p.max, ...(p.list ? { names: p.list.map(nice) } : {}), sets: [{ path: [...ins, 'p', i], t: [p.min, p.max] }] })), { name: word('Mix'), unit: '%', min: 0, max: 100, sets: [{ path: [...ins, 'mix'], t: [0, 100] }] }]; });
    params.push({ name: 'Output', unit: '%', min: 0, max: 100, sets: [{ path: ['tracks', 0, 'level'], t: [0, 90.5] }] }); return { params, presets: bank(params, songs) };
  },
};
const NAMES = { ENV2_RELEA: 'Release', ENV1_DECAY: 'Filter decay', LFO1_RATE: 'Slow rate', ENV_CUT: 'Contour', FM1_SH: 'Random pitch', VCF_ENV: 'Filter contour', VCF_SINE: 'Filter wobble', VOL1: 'Oscillator 1', VOL2: 'Oscillator 2', VOL3: 'Oscillator 3', FREQ1: 'Oscillator 1', FREQ2: 'Oscillator 2', FREQ3: 'Oscillator 3', FREQ_A: 'Frequency A', WIDTH_A: 'Width A', MIX_B: 'Oscillator B', ENV_AMOUNT: 'Contour', POLY_ENV: 'Envelope to pitch', POLY_B: 'B to pitch', LFO: 'Slow rate', FM: 'FM', ENV: 'Contour', WIDE: 'Width' };

const IDS = table();
for (const e of catalog.plugins) {
  if (only.length && !only.includes(e.id)) continue; const b = await KINDS[e.kind](e), dir = path.join(out, e.id); fs.mkdirSync(dir, { recursive: true });
  const names = new Set(); for (const p of b.params) { if (names.has(p.name)) throw new Error(e.id + ': two knobs called ' + p.name); names.add(p.name); } const { presets: _p, racks: _r, rackPrefix: _x, kits: _k, drones: _d, assign: _a, names: _n, without: _o, ...about } = e;
  if (!process.env.S88_NEW_IDS) b.params = b.params.map(p => { const known = idOf(IDS, e.id, p); if (!known) throw new Error(`${e.id}: ${p.name} has no id (${meaning(p)}). node plugins/param-ids.mjs gives it one`); return { ...known, ...p }; });
  const meta = JSON.stringify({ ...about, version: catalog.version, ...(b.sheet && { sheet: b.sheet }), ...(b.root == null ? {} : { root: b.root }), ...(b.ids ? { ids: b.ids } : {}), params: b.params, presets: b.presets.map(p => p.name) }), lines = b.presets.map(p => JSON.stringify(p.line)).join('\n') + '\n';
  for (const [f, t] of [['plugin.json', meta], ['bank.txt', lines]]) { const to = path.join(dir, f); if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== t) fs.writeFileSync(to, t); }
  console.log(e.id.padEnd(18), String(b.params.length).padStart(3), 'knobs', String(b.presets.length).padStart(3), 'presets', String(Math.round(lines.length / 1024)).padStart(5), 'KB');
}
process.exit(0);
