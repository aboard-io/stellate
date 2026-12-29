// THE FIT (docs/FIT.md): a modelled instrument fitted to recorded notes by one command, unattended.
//   node tools/fit/fit.mjs <instrument|ref-dir> [--ref <dir>] [--kind brass|wind] [--name <name>]
//        [--budget <seconds>] [--evals N] [--apply] [--out <dir>] [--threads N] [--seed N] [--from <report.json>]
//   node tools/fit/fit.mjs all <instrument> ... -- [--budget <seconds>] [--apply]
// One command from a folder of recordings (or a named description in tools/fit/instruments/) to a fitted preset
// (`preset.json`) with a report (`report.md`, `report.json`) and before/after WAVs.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, basename, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { referenceRoot } from '../reference-root.mjs';
import { analyse, readAudio, releaseClick, segmentNotes } from '../wind_measure.mjs';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILD = join(root, existsSync(join(root, 'build/CMakeCache.txt')) ? 'build' : 'build/engine');
const BIN = join(BUILD, 's88fit');
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const median = a => { a = a.filter(Number.isFinite); if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };
const say = (...a) => { if (!process.env.FIT_QUIET) console.error(...a); };

// ---- the native engine ---------------------------------------------------------------------------------------------

export function buildNative() {
  if (!existsSync(join(BUILD, 'CMakeCache.txt'))) execFileSync('cmake', ['-S', root, '-B', BUILD, '-DS88_PLUGINS=OFF', '-DS88_NATIVE=OFF', '-DCMAKE_BUILD_TYPE=Release'], { stdio: 'ignore' });
  const r = spawnSync('cmake', ['--build', BUILD, '--target', 's88fit', '-j', '8'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('building s88fit failed:\n' + (r.stdout + r.stderr).split('\n').filter(l => /error/.test(l)).slice(0, 10).join('\n'));
}
export function native(cmd, job, extra = [], cacheDir = job.cache) {
  mkdirSync(cacheDir, { recursive: true });
  const p = join(cacheDir, `job-${process.pid}-${cmd}.json`);
  writeFileSync(p, JSON.stringify(job));
  const out = execFileSync(BIN, [cmd, p, ...extra], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });
  return out.trim() ? JSON.parse(out) : null;
}

// ---- the shipped values: tools/fit/fitted/<TABLE>.json, and FitTables.h written from them --------------------------

export function readTable(table) { return JSON.parse(readFileSync(join(root, 'tools/fit/fitted', table + '.json'), 'utf8')); }
export function tablesHeader(tables) {
  const f = v => { const s = String(+(+v).toPrecision(5)); return (s.includes('.') || s.includes('e') ? s : s + '.') + 'f'; };
  const out = [
    '// FitTables.h: written by node tools/fit/fit.mjs --apply from tools/fit/fitted/*.json (docs/FIT.md). Not edited by hand.',
    '// Each value is a line over a model\'s keys: lo at its lowest note, hi at its highest. Read through Fit.h\'s FITP.',
    '#pragma once', '', 'namespace s88 {', 'namespace fitted {', 'struct Line { float lo, hi; };', ''];
  for (const t of tables) {
    out.push(`// ${t.table} (${t.file}): ${t.models.join(', ')}`);
    for (const [name, p] of Object.entries(t.params))
      out.push(`constexpr Line ${t.table}_${name}[${t.models.length}] = { ${p.rows.map(([lo, hi]) => `{ ${f(lo)}, ${f(hi)} }`).join(', ')} };`);
    for (const [name, p] of Object.entries(t.keys ?? {}))
      out.push(`constexpr float ${t.table}_${name}[${t.models.length}][${p.keys[0].length}] = {\n${p.keys.map(r => `    { ${r.map(f).join(', ')} },`).join('\n')}\n};`);
    out.push('');
  }
  out.push('} // namespace fitted', '} // namespace s88', '');
  return out.join('\n');
}
export function writeTables() {
  const dir = join(root, 'tools/fit/fitted');
  const names = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  const order = ['BRASS', 'WIND', ...names.filter(n => n !== 'BRASS' && n !== 'WIND').sort()].filter(n => names.includes(n));
  writeFileSync(join(root, 'src/stellate88/FitTables.h'), tablesHeader(order.map(readTable)));
}

// ---- the recordings ------------------------------------------------------------------------------------------------

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else if (/\.(aiff?|wav)$/i.test(e.name)) out.push(p);
  }
  return out.sort();
}

export function indexRecordings(desc, refDir, cacheDir) {
  mkdirSync(cacheDir, { recursive: true });
  const notes = [];
  for (const file of walk(refDir)) {
    const name = basename(file), rule = desc.recordings.find(r => r.match.test(name));
    if (!rule) continue;
    const st = statSync(file), key = createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}|idx4`).digest('hex').slice(0, 16);
    const cp = join(cacheDir, `index-${key}.json`);
    let found;
    if (existsSync(cp)) found = JSON.parse(readFileSync(cp, 'utf8'));
    else {
      const a = readAudio(readFileSync(file));
      let peak = 0; for (const v of a.data) peak = Math.max(peak, Math.abs(v));
      found = [];
      const segs = segmentNotes(a.data, a.sr);
      for (const [si, s] of segs.entries()) {
        const x = a.data.subarray(Math.round(s.start * a.sr), Math.round(s.end * a.sr));
        const nx = segs[si + 1], tail = nx ? Math.min(nx.start, s.end + 0.3) : Math.min(a.data.length / a.sr, s.end + 0.3);
        const rc = tail > s.end + 0.15 ? releaseClick(a.data.subarray(Math.round(s.start * a.sr), Math.round(tail * a.sr)), a.sr) : null;
        const res = analyse(x.subarray(0, Math.min(x.length, Math.round(2.5 * a.sr))), a.sr, {});
        const S = res.summary;
        if (!(S.f0 > 0)) continue;
        const k = 69 + 12 * Math.log2(S.f0 / 440);
        found.push({ start: r2(s.start), end: r2(s.end), sr: a.sr, f0: S.f0, key: Math.round(k), cents: r1(100 * (k - Math.round(k))), attackMs: S.attack?.ms ?? null, leadMs: S.attack?.noiseLeadMs ?? null, level: S.level, nhr: S.nhrDb, centroid: S.centroid?.hz, peakDb: r1(20 * Math.log10(peak + 1e-12)), release: rc ? { jumpDb: rc.jumpDb, hfDb: rc.hfDb, decayMs: rc.decayMs } : null });
      }
      writeFileSync(cp, JSON.stringify(found));
    }
    const dynTag = desc.dynOf ? desc.dynOf(name) : (name.match(/(?:^|[._-])(pp|p|mp|mf|f|ff)(?:[._-]|$)/i) || [])[1]?.toLowerCase();
    const dyn = dynTag === 'p' || dynTag === 'pp' ? 'pp' : dynTag === 'mp' || dynTag === 'mf' ? 'mf' : dynTag === 'f' || dynTag === 'ff' ? 'ff' : null;
    if (!found.length && !existsSync(cp)) continue;
    for (const n of found) notes.push({ ...n, file, dyn: dyn ?? 'ff', dynGuessed: !dyn, model: rule.model, vib: /\.vib\./i.test(name), source: basename(dirname(file)) });
  }
  // If recordings had no dynamic in their filenames, split by steady level tertiles when spread > 8 dB.
  const guessed = notes.filter(n => n.dynGuessed && Number.isFinite(n.level));
  if (guessed.length >= 6 && guessed.length === notes.length) {
    const lv = guessed.map(n => n.level).sort((a, b) => a - b);
    if (lv.at(-1) - lv[0] > 8) {
      const q1 = lv[Math.floor(lv.length / 3)], q2 = lv[Math.floor(lv.length * 2 / 3)];
      for (const n of guessed) n.dyn = n.level <= q1 ? 'pp' : n.level <= q2 ? 'mf' : 'ff';
    }
  }
  return notes;
}

export function levelledSources(all) {
  const out = {};
  for (const src of new Set(all.map(n => n.source))) {
    const ns = all.filter(n => n.source === src && Number.isFinite(n.peakDb));
    const peaks = [...new Map(ns.map(n => [n.file, n.peakDb])).values()];
    if (peaks.length < 3) continue;
    const spread = Math.max(...peaks) - Math.min(...peaks), dyns = new Set(ns.map(n => n.dyn)).size;
    const lv = ns.map(n => n.level).filter(Number.isFinite), lspread = lv.length ? Math.max(...lv) - Math.min(...lv) : 0;
    if (spread < 4 && (dyns > 1 || lspread > 2 * spread)) out[src] = { A: 0, T: 0, N: 0, L: 0, R: 0 };
  }
  return out;
}

export function chooseNotes(desc, all) {
  const ok = all.filter(n => {
    const [lo, hi] = desc.range[n.model];
    return n.key >= lo && n.key <= hi && Math.abs(n.cents) < 40 && n.end - n.start > 0.9 && (n.attackMs ?? 0) < 400 && !(n.nhr > -10);
  });
  const plainKeys = new Set(ok.filter(n => !n.vib).map(n => `${n.model}:${n.key}:${n.dyn}:${n.source}`));
  const pick = ok.filter(n => !n.vib || !plainKeys.has(`${n.model}:${n.key}:${n.dyn}:${n.source}`));
  const seen = new Set(), uniq = [];
  for (const n of pick) { const k = `${n.model}:${n.key}:${n.dyn}:${n.source}`; if (!seen.has(k)) { seen.add(k); uniq.push(n); } }
  uniq.sort((a, b) => a.model - b.model || a.key - b.key || a.dyn.localeCompare(b.dyn));
  const max = desc.maxNotes ?? 48;
  const step = Math.max(1, uniq.length / max);
  const chosen = [];
  for (let i = 0; i < uniq.length && chosen.length < max; i += step) chosen.push(uniq[Math.floor(i)]);
  const rank = new Map();
  if (!desc.heldOut) {
    const by = new Map();
    for (const n of chosen) { const k = `${n.model}:${n.dyn}`; (by.get(k) ?? by.set(k, []).get(k)).push(n); }
    for (const list of by.values()) list.sort((a, b) => a.key - b.key).forEach((n, i) => rank.set(n, i));
  }
  return chosen.map(n => ({ ...n, group: (desc.heldOut ? desc.heldOut(n) : rank.get(n) % 5 === 1) ? 'held' : 'fit' }));
}

// ---- the job ------------------------------------------------------------------------------------------------------

const lineName = p => p.fitp ?? p.name.toLowerCase();
const rowOf = (table, desc, p, modelIdx = desc.models[0]) => table && table.params[p.name] ? table.params[p.name].rows[modelIdx] : [p.x0, p.x0];

export function dimsFor(desc, table, which = p => !p.linear, startRows = null) {
  const dims = [];
  for (const p of desc.params.filter(which)) {
    const row = startRows?.[p.name] ?? rowOf(table, desc, p);
    const [lo, hi] = p.search ?? p.rail;
    const clamp = v => Math.min(hi, Math.max(lo, v));
    if (p.line) {
      dims.push({ param: lineName(p), at: 0, lo, hi, log: p.log ? 1 : 0, x0: clamp(row[0]) });
      dims.push({ param: lineName(p), at: 1, lo, hi, log: p.log ? 1 : 0, x0: clamp(row[1]) });
    } else dims.push({ param: lineName(p), at: -1, lo, hi, log: p.log ? 1 : 0, x0: clamp((row[0] + row[1]) / 2) });
  }
  for (const g of desc.play ?? []) dims.push({ param: g.name, at: -1, lo: g.rail[0], hi: g.rail[1], log: 0, x0: g.x0 });
  return dims;
}

export function jobFor(desc, notes, dims, opts) {
  const ops = desc.op ?? {};
  return {
    kind: desc.kind, sr: notes[0]?.sr ?? 44100, threads: opts.threads, budget: opts.budget ?? 0,
    maxEvals: opts.maxEvals ?? 0, fast: opts.fast ?? 1, seed: opts.seed ?? 1, sigma0: desc.sigma0 ?? 0.2, cDead: desc.cDead ?? 15,
    cache: opts.cache, weights: desc.weights ?? {}, dims, set: opts.set ?? {},
    ...(opts.batch ? { batch: opts.batch } : {}),
    notes: notes.map(n => {
      const [lo, hi] = desc.range[n.model];
      const dur = Math.min(desc.dur ?? 1.6, n.end - n.start - 0.05);
      return {
        id: n.id ?? `${desc.modelNames[n.model]}-${n.key}-${n.dyn}-${n.source}`.replace(/[^A-Za-z0-9-]/g, ''),
        model: n.model, wave: (desc.waveOffset ?? 0) + n.model, key: n.key, frac: (n.key - lo) / Math.max(1, hi - lo), f0: 440 * 2 ** ((n.key - 69) / 12), group: n.group, weight: n.weight ?? 1,
        dur: r2(dur), ref: n.file ? { file: n.file, start: Math.max(0, n.start - 0.05), end: n.start - 0.05 + dur } : undefined,
        op: ops[n.model] ?? {}, gesture: desc.gesture(n),
        ...(n.set ? { set: n.set } : {}),
        ...(desc.masks?.[n.source] ? { mask: desc.masks[n.source] } : {}),
      };
    }).concat((desc.musts ?? []).map((m, i) => {
      const [lo, hi] = desc.range[m.model] ?? desc.tuneRange[m.model];
      return { id: `must-${i}-${m.model}-${m.key}`, model: m.model, wave: (desc.waveOffset ?? 0) + m.model, key: m.key, frac: (m.key - lo) / Math.max(1, hi - lo), f0: 440 * 2 ** ((m.key - 69) / 12), group: 'must', must: m.minLevel, ...(m.brighterThan != null ? { brighterThan: notes.length + m.brighterThan, ratio: m.ratio } : m.brighterThanMust != null ? { brighterThan: notes.length + m.brighterThanMust, ratio: m.ratio } : {}), dur: 1.4, op: ops[m.model] ?? {}, gesture: { breath: m.breath, vel: 100, tongue: (ops[m.model] ?? {}).cons ?? 50, attack: m.attack ?? (ops[m.model] ?? {}).a ?? 30 } };
    })),
  };
}

// ---- the checks ----------------------------------------------------------------------------------------------------

export function attackMs(att) {
  const i10 = att.findIndex(v => v >= -20), i90 = att.findIndex(v => v >= -6);
  return i10 < 0 || i90 < 0 ? NaN : Math.max(0, (i90 - i10) * 5);
}
export function noteNumbers(f, mask = {}) {
  const H = Math.min(f.ref.harm.length, f.model.harm.length);
  let s = 0;
  for (let h = 0; h < H; ++h) s += (f.model.harm[h] - f.ref.harm[h]) ** 2;
  return {
    centroid: [f.ref.centroid, f.model.centroid], nhr: mask.N === 0 ? [NaN, NaN] : [f.ref.nhr, f.model.nhr], attack: mask.A === 0 ? [NaN, NaN] : [attackMs(f.ref.att), attackMs(f.model.att)],
    cents: f.model.cents - (Number.isFinite(f.ref.cents) ? f.ref.cents : 0), harmRms: Math.sqrt(s / Math.max(1, H)), level: [f.ref.level, f.model.level],
  };
}
export const TOL = { centroid: 0.25, harm: 6, attackFrac: 0.5, attackMin: 10, noise: 6, cents: 15 };
export function checks(job, feats, tol = TOL) {
  const by = new Map();
  const offC = {};
  for (const m of new Set(job.notes.map(n => n.model))) offC[m] = median(feats.filter((f, i) => job.notes[i].model === m && job.notes[i].group !== 'must').map(f => noteNumbers(f).cents));
  feats.forEach((f, i) => {
    const n = job.notes[i], dyn = n.id.split('-')[2], k = `${n.group} ${dyn}`;
    if (n.group === 'must') return;
    const x = noteNumbers(f, n.mask);
    x.cents -= offC[n.model] || 0;
    (by.get(k) ?? by.set(k, []).get(k)).push(x);
  });
  const out = [];
  for (const [k, list] of [...by.entries()].sort()) {
    const cr = median(list.map(x => x.centroid[1] / x.centroid[0]));
    out.push({ name: `${k}: centroid`, value: `${Math.round(median(list.map(x => x.centroid[1])))} Hz against ${Math.round(median(list.map(x => x.centroid[0])))} Hz`, miss: Math.abs(cr - 1) / tol.centroid });
    const hr = median(list.map(x => x.harmRms));
    out.push({ name: `${k}: harmonic envelope`, value: `${r1(hr)} dB rms`, miss: hr / tol.harm });
    const am = median(list.map(x => x.attack[1])), ar = median(list.map(x => x.attack[0]));
    if (Number.isFinite(am) && Number.isFinite(ar)) out.push({ name: `${k}: attack`, value: `${Math.round(am)} ms against ${Math.round(ar)} ms`, miss: Math.abs(am - ar) / Math.max(tol.attackMin, tol.attackFrac * ar) });
    const nd = median(list.map(x => x.nhr[1] - Math.max(-45, x.nhr[0])));
    if (Number.isFinite(nd)) out.push({ name: `${k}: noise between harmonics`, value: `${r1(median(list.map(x => x.nhr[1])))} dB against ${r1(median(list.map(x => x.nhr[0])))} dB`, miss: Math.abs(nd) / tol.noise });
    const worst = Math.max(...list.map(x => Math.abs(x.cents)));
    out.push({ name: `${k}: pitch as recorded`, value: `worst ${Math.round(worst)} c`, miss: worst / tol.cents });
  }
  for (const c of out) c.pass = c.miss < 1;
  return out;
}
export function residuals(job, feats) {
  const bands = [[0, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 11000]];
  const by = new Map();
  feats.forEach((f, i) => {
    const n = job.notes[i], dyn = n.id.split('-')[2], f0 = f.ref.f0;
    if (n.group === 'must') return;
    for (let h = 0; h < Math.min(f.ref.harm.length, f.model.harm.length); ++h) {
      const b = bands.findIndex(([a, z]) => (h + 1) * f0 >= a && (h + 1) * f0 < z);
      if (b < 0 || (f.ref.harm[h] <= -60 && f.model.harm[h] <= -60)) continue;
      const k = `${dyn} ${bands[b][0]}-${bands[b][1]} Hz`;
      (by.get(k) ?? by.set(k, []).get(k)).push(f.model.harm[h] - f.ref.harm[h]);
    }
  });
  return [...by.entries()].map(([k, v]) => ({ where: k, dB: r1(median(v)), n: v.length })).sort((a, b) => Math.abs(b.dB) - Math.abs(a.dB));
}

// ---- auto-description from a folder of recordings & warm-start from nearest already-fitted instrument --------------

const BRASS_RANGES = [[52, 84], [52, 82], [40, 77], [35, 77], [26, 65]];
const WIND_RANGES = [[56, 88], [49, 81], [44, 76], [37, 69], [58, 91], [52, 84], [34, 72], [22, 58], [50, 89], [34, 72]];

/** Build a complete instrument description straight from a folder of recordings (no hand-written .mjs file needed). */
export async function inferDescription(refDir, opts = {}) {
  const folderName = opts.name || basename(resolve(refDir)).replace(/[^A-Za-z0-9_-]+/g, '-').toLowerCase();
  const files = walk(refDir);
  if (!files.length) throw new Error(`no WAV or AIFF files under ${refDir}`);
  const text = (folderName + ' ' + files.slice(0, 8).map(f => basename(f)).join(' ')).toLowerCase();
  const isBrass = opts.kind ? opts.kind === 'brass' : /(trumpet|horn|trombone|tuba|flugel|cornet|euphonium|brass)/.test(text);
  // Quick pitch probe on up to 12 evenly spaced files to place the instrument in its family's size table.
  const probe = { recordings: [{ match: /.*/, model: 0 }] };
  const sampleNotes = indexRecordings(probe, refDir, opts.cache).filter(n => Math.abs(n.cents) < 45 && n.end - n.start > 0.5);
  const ks = sampleNotes.map(n => n.key).sort((a, b) => a - b);
  const lo = ks.length ? ks[0] : (isBrass ? 52 : 49), hi = ks.length ? ks.at(-1) : (isBrass ? 84 : 81);
  const mid = (lo + hi) / 2;
  const pickModel = ranges => {
    let best = 0, bd = 1e9;
    ranges.forEach(([a, b], i) => { const d = Math.abs((a + b) / 2 - mid) + 0.3 * Math.abs((b - a) - (hi - lo)); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  if (isBrass) {
    const { brass } = await import(pathToFileURL(join(root, 'tools/fit/instruments/brass.mjs')).href);
    const model = pickModel(BRASS_RANGES);
    const presets = ['Trumpet, model', 'Flugelhorn, model', 'Trombone, model', 'French horn, model', 'Tuba, model'];
    const d = brass({ model, preset: presets[model], match: /.*/ });
    return { ...d, name: folderName, ref: refDir, range: { [model]: [Math.min(lo, BRASS_RANGES[model][0]), Math.max(hi, BRASS_RANGES[model][1])] }, inferred: true };
  }
  const saxMod = await import(pathToFileURL(join(root, 'tools/fit/instruments/sax.mjs')).href);
  const { presetOp } = await import(pathToFileURL(join(root, 'tools/fit/instruments/brass.mjs')).href);
  const model = pickModel(WIND_RANGES);
  const presets = ['Soprano sax, model', 'Alto sax, model', 'Tenor sax, model', 'Baritone sax, model', 'Oboe, model', 'English horn, model', 'Bassoon, model', 'Contrabassoon, model', 'Clarinet, model', 'Bass clarinet, model'];
  const names = ['soprano', 'alto', 'tenor', 'baritone', 'oboe', 'englishhorn', 'bassoon', 'contrabassoon', 'clarinet', 'bassclarinet'];
  return {
    name: folderName, kind: 'wind', table: 'WIND', modelNames: names, models: [model], carry: [],
    range: { [model]: [Math.min(lo, WIND_RANGES[model][0]), Math.max(hi, WIND_RANGES[model][1])] },
    tuneRange: { [model]: [WIND_RANGES[model][0], WIND_RANGES[model][1]] },
    op: { [model]: presetOp(presets[model]) }, ref: refDir,
    recordings: [{ match: /.*/, model }],
    params: saxMod.SAX_PARAMS, play: saxMod.SAX_PLAY, gesture: saxMod.saxGesture,
    maxNotes: 48, cpu: { nsPerSample: 120, slack: 1.15 }, inferred: true,
  };
}

/**
 * Start from the nearest already-fitted sibling in the same table when it scores better than the default row.
 * Evaluates the current row and every fitted sibling in one parallel eval-batch call.
 */
function pickWarmStart(desc, notes, table, opts) {
  if (!table || !desc.models?.length || desc.kind === 'synth') return null;
  const fitNotes = notes.filter(n => n.group === 'fit');
  const own = desc.models[0];
  const siblings = table.models.map((_, i) => i).filter(i => i !== own);
  if (!siblings.length) return null;
  const searchParams = desc.params.filter(p => !p.linear);
  const dims = dimsFor(desc, table, p => !p.linear).filter(d => !d.param.startsWith('play.'));
  const gest = Object.fromEntries((desc.play ?? []).map(g => [g.name, g.x0]));
  const rowVec = m => {
    const v = [];
    for (const p of searchParams) {
      const row = rowOf(table, desc, p, m);
      const [lo, hi] = p.search ?? p.rail;
      const clamp = x => Math.min(hi, Math.max(lo, x));
      if (p.line) { v.push(clamp(row[0]), clamp(row[1])); }
      else v.push(clamp((row[0] + row[1]) / 2));
    }
    return v;
  };
  const candidates = [own, ...siblings];
  const batch = candidates.map(rowVec);
  const job = jobFor({ ...desc, musts: [] }, fitNotes, dims, { ...opts, set: { ...opts.set, ...gest }, batch });
  const scores = native('eval-batch', job);
  const ownScore = scores[0].fit;
  let bestIdx = 0;
  for (let i = 1; i < scores.length; ++i) if (scores[i].fit < scores[bestIdx].fit) bestIdx = i;
  // Use the nearest sibling when the instrument is newly inferred or the sibling beats the current start cleanly.
  if (bestIdx > 0 && (desc.inferred || scores[bestIdx].fit < ownScore * 0.98)) {
    const m = candidates[bestIdx];
    const rows = Object.fromEntries(desc.params.map(p => [p.name, rowOf(table, desc, p, m)]));
    say(`  warm-start from nearest fitted sibling ${table.models[m]} (fit loss ${r2(ownScore)} -> ${r2(scores[bestIdx].fit)})`);
    return { from: table.models[m], model: m, ownLoss: r2(ownScore), startLoss: r2(scores[bestIdx].fit), rows };
  }
  return null;
}

// ---- the command ---------------------------------------------------------------------------------------------------

export async function loadDescription(name) {
  const p = existsSync(name) ? name : join(root, 'tools/fit/instruments', name + '.mjs');
  return (await import(pathToFileURL(p).href)).default;
}
const valsAsSet = vals => { const set = {}, lo = {}, hi = {}; for (const v of vals) { if (v.at < 0) set[v.param] = v.value; else if (v.at === 0) lo[v.param] = v.value; else hi[v.param] = v.value; } return { set, lo, hi }; };

/** Linear parts first: 2 batched grids + parabolic peak (2 eval-batch calls instead of 14 sequential spawns). */
function solveLinear(desc, notes, table, opts, prevSolved = {}, onlyNames = null) {
  const solved = { ...prevSolved };
  for (const p of desc.params.filter(q => q.linear && (!onlyNames || onlyNames.has(q.name)))) {
    const use = notes.filter(n => n.group === 'fit' && (!p.linear.dyn || p.linear.dyn.includes(n.dyn)));
    if (!use.length) continue;
    const w = { H: 0, T: 0, A: 0, N: 0, B: 0, C: 0, L: 0, ...p.linear.weights };
    const [lo, hi] = p.rail, logs = p.log;
    const at = u => logs ? lo * (hi / lo) ** u : lo + (hi - lo) * u;
    const evalU = us => {
      const dim = [{ param: lineName(p), at: -1, lo, hi, log: logs ? 1 : 0, x0: at(us[0]) }];
      const job = jobFor({ ...desc, weights: w, musts: [] }, use, dim, { ...opts, set: { ...opts.set, ...solved }, batch: us.map(u => [at(u)]) });
      return native('eval-batch', job).map(s => s.fit);
    };
    let a = 0, b = 1, bestU = 0.5, bestC = Infinity;
    for (const nPts of [6, 5]) {
      const us = Array.from({ length: nPts }, (_, i) => a + (b - a) * i / (nPts - 1));
      const cs = evalU(us);
      let bi = 0;
      cs.forEach((c, i) => { if (c < cs[bi]) bi = i; });
      if (cs[bi] < bestC) { bestC = cs[bi]; bestU = us[bi]; }
      // Parabolic refinement on final grid if interior minimum.
      if (nPts === 5 && bi > 0 && bi < nPts - 1) {
        const y0 = cs[bi - 1], y1 = cs[bi], y2 = cs[bi + 1], den = y0 - 2 * y1 + y2;
        if (den > 1e-9) bestU = Math.min(1, Math.max(0, us[bi] + 0.5 * (y0 - y2) / den * (us[1] - us[0])));
      }
      const step = (b - a) / (nPts - 1);
      a = Math.max(0, us[bi] - step);
      b = Math.min(1, us[bi] + step);
    }
    solved[lineName(p)] = r2(at(bestU) * 100) / 100;
    say(`  ${p.name} solved on its own: ${solved[lineName(p)]} (was ${rowOf(table, desc, p).join('..')})`);
  }
  return solved;
}

/** Recordings' repeatability from cached reference features only (does not render the model). */
export function repeatability(desc, notes, opts) {
  const job = jobFor({ ...desc, musts: [] }, notes, [], { ...opts, set: {} });
  const ref = native('ref-features', job).map(f => f.ref);
  const d = { H: [], T: [], A: [], N: [], B: [], L: [], C: [], centroid: [], harm: [], attack: [] };
  const masked = (n, k) => desc.masks?.[n.source]?.[k] === 0;
  const meanAbs = (a, b, skip) => { let s = 0, c = 0; for (let i = 0; i < Math.min(a.length, b.length); ++i) { if (skip && a[i] <= skip && b[i] <= skip) continue; s += Math.min(30, Math.abs(a[i] - b[i])); ++c; } return c ? s / c : NaN; };
  for (let i = 0; i < notes.length; ++i) for (let j = i + 1; j < notes.length; ++j) {
    const a = notes[i], b = notes[j], fa = ref[i], fb = ref[j];
    if (a.model !== b.model || a.dyn !== b.dyn || a.source !== b.source || Math.abs(a.key - b.key) < 1 || Math.abs(a.key - b.key) > 2 || !fa.ok || !fb.ok) continue;
    d.H.push(meanAbs(fa.harm, fb.harm)); d.B.push(meanAbs(fa.band, fb.band, -60));
    const H = Math.min(fa.harm.length, fb.harm.length); let s2 = 0; for (let h = 0; h < H; ++h) s2 += (fa.harm[h] - fb.harm[h]) ** 2;
    d.harm.push(Math.sqrt(s2 / Math.max(1, H))); d.centroid.push(Math.abs(fa.centroid / fb.centroid - 1));
    d.C.push(Math.abs(fa.cents - fb.cents));
    if (!masked(a, 'T')) d.T.push(meanAbs(fa.early, fb.early, -60));
    if (!masked(a, 'A')) { d.A.push(meanAbs(fa.att, fb.att)); const x = attackMs(fa.att), y = attackMs(fb.att); if (Number.isFinite(x) && Number.isFinite(y)) d.attack.push({ diff: Math.abs(x - y), of: (x + y) / 2 }); }
    if (!masked(a, 'N')) d.N.push(Math.abs(Math.max(-45, fa.nhr) - Math.max(-45, fb.nhr)));
    if (!masked(a, 'L')) d.L.push(Math.abs(fa.level - fb.level));
  }
  const m = k => median(d[k]);
  const sp = { H: m('H'), T: m('T'), A: m('A'), N: m('N'), B: m('B'), L: m('L'), C: m('C'), centroid: m('centroid'), harm: m('harm') };
  const af = d.attack.length ? median(d.attack.map(x => x.diff / Math.max(10, x.of))) : NaN, am = d.attack.length ? median(d.attack.map(x => x.diff)) : NaN;
  const w = {};
  for (const k of ['H', 'T', 'A', 'N', 'B', 'L']) w[k] = Number.isFinite(sp[k]) && sp[k] > 0 ? r2(Math.min(3, Math.max(0.1, sp.H / sp[k]))) : 0;
  w.C = 1;
  const tol = {
    centroid: r2(Math.max(TOL.centroid, sp.centroid || 0)), harm: r1(Math.max(TOL.harm, sp.harm || 0)), attackFrac: r2(Math.max(TOL.attackFrac, af || 0)), attackMin: Math.max(TOL.attackMin, Math.round(am || 0)),
    noise: r1(Math.max(TOL.noise, sp.N || 0)), cents: Math.round(Math.max(TOL.cents, sp.C || 0)),
  };
  return { pairs: d.H.length, spread: Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, r2(v)])), weights: w, cDead: Math.max(5, Math.round(sp.C || 15)), tol };
}

/** Sensitivity check: evaluates base + every +-25% rail perturbation in ONE parallel eval-batch call. */
function insensitive(desc, notes, table, opts, startRows = null) {
  const fitNotes = notes.filter(n => n.group === 'fit');
  const all = dimsFor(desc, table, p => !p.linear, startRows).filter(x => !x.param.startsWith('play.'));
  const gest = Object.fromEntries((desc.play ?? []).map(g => [g.name, g.x0]));
  const names = [...new Set(all.map(x => x.param))];
  const baseVec = all.map(x => x.x0);
  const batch = [baseVec];
  for (const name of names) {
    for (const dir of [-1, 1]) {
      batch.push(all.map(x => x.param !== name ? x.x0 : Math.min(x.hi, Math.max(x.lo, x.x0 + dir * 0.25 * (x.hi - x.lo)))));
    }
  }
  const scores = native('eval-batch', jobFor({ ...desc, musts: [] }, fitNotes, all, { ...opts, set: { ...opts.set, ...gest }, batch }));
  const base = scores[0].fit, out = [];
  names.forEach((name, idx) => {
    const worst = Math.max(Math.abs(scores[1 + idx * 2].fit - base), Math.abs(scores[2 + idx * 2].fit - base));
    if (worst < 0.005 * base) out.push({ param: name, change: r2(worst) });
  });
  return out;
}

function ruleMusts(desc, opts) {
  if (!desc.play?.length || desc.kind === 'synth') return [];
  const musts = [], probe = [], BR = [15, 25, 40, 60];
  const thirds = (lo, hi) => [Math.round(lo + (hi - lo) / 3), Math.round((lo + hi) / 2)];
  for (const m of [...desc.models, ...(desc.carry ?? [])]) {
    const [lo, hi] = desc.range[m] ?? desc.tuneRange[m], tr = desc.tuneRange?.[m] ?? [lo, hi], op = desc.op[m] ?? desc.op[desc.models[0]];
    for (const key of [lo, hi, ...(hi + 2 <= tr[1] ? [hi + 2] : [])]) musts.push({ model: m, key, breath: op.pos, minLevel: -40 });
    if (desc.models.includes(m)) {
      musts.push({ model: m, key: lo + 2, breath: 'play.breath.pp', attack: 150, minLevel: -70 }, { model: m, key: lo + 5, breath: 'play.breath.pp', attack: 150, minLevel: -70 });
      musts.push({ model: m, key: lo, breath: 'play.breath.ff', attack: 60, minLevel: -40 });
    }
    const note = (id, key, b) => ({ id, model: m, wave: (desc.waveOffset ?? 0) + m, key, frac: (key - lo) / Math.max(1, hi - lo), f0: 440 * 2 ** ((key - 69) / 12), dur: 1.0, op, gesture: { breath: b, vel: 100, tongue: op.cons ?? 50, attack: op.a ?? 30 } });
    for (const key of thirds(lo, hi)) for (const b of BR) probe.push(note(`probe-${m}-${key}-${b}`, key, b));
    for (const b of [60, 127]) probe.push(note(`bright-${m}-${b}`, Math.round((lo + hi) / 2), b));
  }
  const f = native('features', { kind: desc.kind, sr: 44100, threads: opts.threads, cache: opts.cache, dims: [], set: {}, notes: probe });
  const got = Object.fromEntries(probe.map((p, i) => [p.id, f[i].model]));
  const speaks = x => x && x.level > -60 && x.nhr < -10 && Math.abs(x.cents) < 40;
  for (const m of [...desc.models, ...(desc.carry ?? [])]) {
    const [lo, hi] = desc.range[m] ?? desc.tuneRange[m];
    for (const key of thirds(lo, hi)) {
      const b = BR.find(b => speaks(got[`probe-${m}-${key}-${b}`]));
      if (b != null) musts.push({ model: m, key, breath: b, minLevel: Math.floor(got[`probe-${m}-${key}-${b}`].level - 1) });
    }
    const c60 = got[`bright-${m}-60`]?.centroid, c127 = got[`bright-${m}-127`]?.centroid;
    if (c60 > 0 && c127 > 0) {
      const mid = Math.round((lo + hi) / 2), i60 = musts.length;
      musts.push({ model: m, key: mid, breath: 60, minLevel: -60 });
      musts.push({ model: m, key: mid, breath: 127, minLevel: -40, brighterThanMust: i60, ratio: r2(Math.max(1, 0.95 * c127 / c60)) });
    }
  }
  return musts;
}

/** Build a ready-to-play Stellate 88 patch preset JSON from a finished fit. */
export function buildPreset(desc, rows, tune) {
  const m = desc.models[0];
  const o = desc.op?.[m] ?? {};
  const opType = desc.kind === 'wind' ? 'WIND' : desc.kind === 'brass' ? 'BRASS' : desc.kind.toUpperCase();
  return {
    name: `${desc.name}, fitted`,
    kind: desc.kind,
    model: m,
    table: desc.table,
    fitted: rows,
    ...(tune ? { tune: tune[m] } : {}),
    patch: {
      name: `${desc.name}, fitted`.slice(0, 24),
      algo: 11, filter: 0, player: 58,
      ops: [{
        type: opType, wave: m, ratio: 3, level: 100, keytrack: 1, vel: 50,
        pos: o.pos ?? 90, posY: o.posY ?? 64, posZ: o.posZ ?? 0,
        damp: o.damp ?? 50, snap: o.snap ?? 0, cons: o.cons ?? 60, breath: o.breath ?? 0,
        env: { a: o.a ?? 30, d: o.d ?? 400, s: o.s ?? 100, r: o.r ?? 120 },
      }],
    },
  };
}

export async function run(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const first = argv[0];
  const hasRefFlag = argv.includes('--ref');
  if (!first && !hasRefFlag) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); return null; }
  const cacheDefault = arg('cache', join(referenceRoot, 'fit-cache'));
  let desc;
  if (typeof first === 'object') desc = { ...first };
  else if (!first || first.startsWith('--') || (existsSync(first) && statSync(first).isDirectory())) {
    const dir = (first && !first.startsWith('--')) ? first : arg('ref');
    if (!dir || !existsSync(dir)) throw new Error(`no recordings folder (${dir})`);
    desc = await inferDescription(dir, { kind: arg('kind'), name: arg('name'), cache: cacheDefault });
  } else {
    desc = { ...(await loadDescription(first)) };
  }
  const refDir = arg('ref', desc.ref);
  if (!refDir || !existsSync(refDir)) throw new Error(`${desc.name}: no recordings folder (${refDir}): give --ref or the description's ref`);
  const budget = +arg('budget', 120);
  // Deterministic eval budget (derived from --evals or --budget) so identical seeds produce identical results.
  const maxEvals = arg('evals') != null ? +arg('evals') : Math.max(120, Math.round(budget * 10));
  const opts = {
    budget, maxEvals, fast: argv.includes('--slow') ? 0 : 1,
    threads: +arg('threads', Math.max(1, availableParallelism() - 2)), seed: +arg('seed', 1),
    cache: cacheDefault, set: {},
  };
  const out = arg('out', join(referenceRoot, 'fit-reports', desc.name));
  mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  if (!process.env.FIT_NO_BUILD) buildNative();
  const table = desc.table ? (arg('base') ? JSON.parse(readFileSync(arg('base'), 'utf8')) : readTable(desc.table)) : null;

  // 1. the recordings
  const all = indexRecordings(desc, refDir, opts.cache);
  const levelled = levelledSources(all);
  desc.masks = { ...levelled, ...(desc.masks ?? {}) };
  const notes = chooseNotes(desc, all);
  if (!notes.length) throw new Error('no recorded notes for ' + desc.name + ' under ' + refDir);
  say(`${desc.name}: ${all.length} recorded notes found, ${notes.filter(n => n.group === 'fit').length} to fit, ${notes.filter(n => n.group === 'held').length} held out`);

  // 2. measure first: repeatability, musts, warm-start from nearest fitted sibling, linear params, sensitivity
  const measured = {
    recordedCents: r1(median(notes.map(n => n.cents))), recordedCentsSpread: r1(Math.max(...notes.map(n => Math.abs(n.cents)))),
  };
  const from = arg('from') ? JSON.parse(readFileSync(arg('from'), 'utf8')) : null;
  const rep = desc.weights ? null : repeatability(desc, notes, opts);
  if (rep) { desc.weights = rep.weights; desc.cDead = rep.cDead; }
  const tol = rep?.tol ?? TOL;
  if (rep) say(`  repeatability (${rep.pairs} pairs of neighbours): weights ${JSON.stringify(rep.weights)}, pitch forgiven ${rep.cDead} c, tolerances ${JSON.stringify(rep.tol)}`);
  desc.musts = [...ruleMusts(desc, opts), ...(desc.musts ?? [])];

  const warm = from ? null : pickWarmStart(desc, notes, table, opts);
  let solved = {};
  if (!from) {
    const lin = desc.params.filter(p => p.linear);
    solved = solveLinear(desc, notes, table, opts);
    // Second pass only for linear params that share a loss term (e.g. AIR/NOISE and LEAK both own N).
    const coupled = new Set();
    for (const a of lin) for (const b of lin) if (a !== b && Object.keys(a.linear.weights ?? {}).some(k => (b.linear.weights ?? {})[k] > 0)) coupled.add(a.name);
    if (coupled.size > 1) solved = solveLinear(desc, notes, table, opts, solved, coupled);
  }
  opts.set = { ...opts.set, ...solved };
  const pinned = from || desc.kind === 'synth' ? [] : insensitive(desc, notes, table, opts, warm?.rows ?? null);
  if (pinned.length) say(`  not seen by the recordings, left as shipped: ${pinned.map(p => p.param).join(', ')}`);

  // 3. the search (cheap-first + active-note skipping + early stopping + deterministic maxEvals)
  const dims = dimsFor(desc, table, p => !p.linear && !pinned.some(q => q.param === lineName(p)), warm?.rows ?? null);
  const job = jobFor(desc, notes, dims, opts);
  if (!from) say(`  searching ${dims.length} dimensions (maxEvals ${opts.maxEvals}, seed ${opts.seed}) on ${opts.threads} threads`);
  const res = from ? { vals: [], evals: 0, fullEvals: 0, runs: 0, generations: 0, seconds: 0 } : native('fit', job);
  const { set: fset, lo: flo, hi: fhi } = valsAsSet(res.vals);
  if (from) {
    for (const [name, [lo, hi]] of Object.entries(from.rowsAfter)) { const p = desc.params.find(q => q.name === name); if (p) { flo[lineName(p)] = lo; fhi[lineName(p)] = hi; } }
    Object.assign(fset, from.gesture.after);
  }

  const rows = {};
  for (const p of desc.params) {
    const k = lineName(p);
    const old = warm?.rows?.[p.name] ?? rowOf(table, desc, p);
    let row = old;
    if (k in solved) row = [solved[k], solved[k]];
    else if (k in fset) row = [fset[k], fset[k]];
    else if (k in flo) row = [flo[k], fhi[k] ?? flo[k]];
    rows[p.name] = row.map(v => +(+v).toPrecision(4));
  }
  const gestureFound = Object.fromEntries(Object.entries(fset).filter(([k]) => k.startsWith('play.')).map(([k, v]) => [k, r2(v)]));

  const tuned = retune(desc, rows, table, opts);
  if (tuned) say(`  retuned: the worst key ${tuned.worst} c off after`);

  // 4. acceptance: combined eval+features in one pass per before/after
  const gest = desc.play ? Object.fromEntries(desc.play.map(g => [g.name, gestureFound[g.name] ?? g.x0])) : {};
  const fixedJob = (rowsOf, gesture) => {
    const d = [];
    for (const p of desc.params) { const [lo, hi] = rowsOf[p.name]; d.push({ param: lineName(p), at: 0, lo: Math.min(lo, hi) - 1, hi: Math.max(lo, hi) + 1, x0: lo }, { param: lineName(p), at: 1, lo: Math.min(lo, hi) - 1, hi: Math.max(lo, hi) + 1, x0: hi }); }
    return jobFor(desc, notes, d, { ...opts, set: { ...gesture } });
  };
  const withTune = (job, tune) => { if (tune) job.notes.forEach(n => { const lo = (desc.tuneRange?.[n.model] ?? desc.range[n.model])[0]; n.set = { ...(n.set ?? {}), tune: keyAt(tune[n.model], n.key - lo) }; }); return job; };
  const oldRows = Object.fromEntries(desc.params.map(p => [p.name, rowOf(table, desc, p)]));
  const oldGesture = desc.play ? Object.fromEntries(desc.play.map(g => [g.name, g.x0])) : {};
  const gBefore = desc.play?.length ? fitGestureOnly(desc, notes, oldRows, opts) : oldGesture;
  const jb = fixedJob(oldRows, gBefore), ja = withTune(fixedJob(rows, gest), tuned?.tune);
  const eb = native('eval-features', jb), ea = native('eval-features', ja);
  const fb = eb.features, fa = ea.features, sb = eb.score, sa = ea.score;
  const cb = checks(jb, fb, tol), ca = checks(ja, fa, tol);
  const cbBy = new Map(cb.map(c => [c.name, c])), none = { pass: false, miss: NaN, value: 'not measured' };
  const broke = ca.filter(c => (cbBy.get(c.name) ?? none).pass && c.miss > 1.1);
  const railMiss = [];
  for (const p of desc.params) if (rows[p.name].some((v, i) => Math.abs(v - oldRows[p.name][i]) > 1e-9)) for (const v of rows[p.name]) if (v < p.rail[0] - 1e-9 || v > p.rail[1] + 1e-9) railMiss.push(`${p.name} ${v} outside ${p.rail.join('..')}`);
  const tb = native('time', { ...jb, notes: jb.notes.slice(0, 4) }).nsPerSample, ta = native('time', { ...ja, notes: ja.notes.slice(0, 4) }).nsPerSample;
  const reasons = [];
  if (!(sa.held < sb.held)) reasons.push(`the held-out notes did not improve (${r2(sb.held)} to ${r2(sa.held)})`);
  if (!(sa.fit < sb.fit)) reasons.push(`the fitted notes did not improve (${r2(sb.fit)} to ${r2(sa.fit)})`);
  for (const c of broke) reasons.push(`a check that passed fails: ${c.name} (${c.value})`);
  for (const c of ca) { const b = cbBy.get(c.name); if (b && !b.pass && c.miss > 1.5 * b.miss + 0.5) reasons.push(`a failing check got much worse: ${c.name} (${b.value} to ${c.value})`); }
  ja.notes.forEach((n, i) => { if (n.group === 'must') return; const was = fb[i].model, now = fa[i].model; if (was.nhr < -10 && !(now.nhr < -10)) reasons.push(`${n.id} no longer sounds a note (noise ${r1(now.nhr)} dB against the harmonics)`); });
  for (const r of railMiss) reasons.push(`outside its guard rail: ${r}`);
  if (tuned?.bad.length) reasons.push(`keys that do not play their note at the preset: ${tuned.bad.join(', ')}`);
  ja.notes.forEach((n, i) => {
    if (n.group !== 'must') return;
    const s = sa.notes[i];
    if (!(s.level >= n.must) || !(Math.abs(s.cents) <= 40) || !(s.nhr < -10)) reasons.push(`${n.id} does not play its note: ${r1(s.level)} dB (at least ${n.must}), ${Math.round(s.cents)} c, noise ${r1(s.nhr)} dB`);
    if (n.brighterThan != null) { const r = s.centroid / sa.notes[n.brighterThan].centroid; if (!(r >= n.ratio)) reasons.push(`${n.id} is not brighter blown harder: its centroid ${r2(r)} times the softer's, at least ${n.ratio}`); }
  });
  if (desc.cpu && ta > Math.max(desc.cpu.nsPerSample, tb * (desc.cpu.slack ?? 1.15))) reasons.push(`over its CPU bound: ${Math.round(ta)} ns a sample (before ${Math.round(tb)}, bound ${desc.cpu.nsPerSample})`);
  const relAfter = releaseCheck(desc, rows, gest, all, opts), relBefore = releaseCheck(desc, oldRows, gBefore, all, opts);
  if (relAfter?.bad.length) reasons.push(`releases that click past the recordings' own (${relAfter.bound.jumpDb} dB corner, ${relAfter.bound.hfDb} dB highs): ${relAfter.bad.join(', ')}`);
  const accepted = reasons.length === 0;

  // 5. the report, preset and WAVs
  const wavJob = j => ({ ...j, notes: j.notes.filter((n, i) => n.group !== 'must' && i % Math.max(1, Math.floor(j.notes.length / 12)) === 0) });
  native('render', wavJob(jb), [join(out, 'before')]);
  native('render', wavJob(ja), [join(out, 'after')]);
  const atRail = [];
  for (const d of res.vals) { const dim = dims.find(x => x.param === d.param && x.at === d.at); if (dim && (Math.abs(d.value - dim.lo) < 0.02 * (dim.hi - dim.lo) || Math.abs(d.value - dim.hi) < 0.02 * (dim.hi - dim.lo))) atRail.push(`${d.param}${d.at >= 0 ? (d.at ? ' (top)' : ' (bottom)') : ''} at ${r2(d.value)}, its rail ${dim.lo}..${dim.hi}`); }
  const preset = buildPreset(desc, rows, tuned?.tune);
  writeFileSync(join(out, 'preset.json'), JSON.stringify(preset, null, 2));
  const report = {
    instrument: desc.name, when: new Date().toISOString(), seconds: r2((Date.now() - t0) / 1000), ref: refDir, preset: join(out, 'preset.json'),
    notes: { fit: notes.filter(n => n.group === 'fit').map(n => `${n.key} ${n.dyn}`), held: notes.filter(n => n.group === 'held').map(n => `${n.key} ${n.dyn}`) },
    measured, warmStart: warm ? { from: warm.from, ownLoss: warm.ownLoss, startLoss: warm.startLoss } : null,
    solvedFirst: solved, repeatability: rep, pinned, levelled: Object.keys(levelled),
    unsourced: desc.params.filter(p => !p.src).map(p => p.name), musts: desc.musts.length,
    heldSE: (() => { const h = sb.notes.filter((x, i) => jb.notes[i].group === 'held').map(x => x.total); const mu = h.reduce((a, b) => a + b, 0) / Math.max(1, h.length); return r2(Math.sqrt(h.reduce((a, b) => a + (b - mu) ** 2, 0) / Math.max(1, h.length - 1) / Math.max(1, h.length))); })(),
    retuned: tuned ? { worst: tuned.worst, bad: tuned.bad } : null,
    search: { dims: dims.length, evals: res.evals, fullEvals: res.fullEvals ?? res.evals, runs: res.runs, generations: res.generations, seconds: r1(res.seconds), seed: opts.seed },
    loss: { before: { fit: r2(sb.fit), held: r2(sb.held) }, after: { fit: r2(sa.fit), held: r2(sa.held) } },
    accepted, reasons, rowsBefore: oldRows, rowsAfter: rows, gesture: { before: gBefore, after: gest },
    cpu: { before: Math.round(tb), after: Math.round(ta), bound: desc.cpu?.nsPerSample },
    release: { before: relBefore, after: relAfter },
    checks: ca.map(c => { const b = cbBy.get(c.name) ?? none; return { name: c.name, before: b.value, after: c.value, passBefore: b.pass, pass: c.pass, missBefore: r2(b.miss), miss: r2(c.miss) }; }).sort((a, b) => b.miss - a.miss),
    residuals: residuals(ja, fa), atRail,
    mustNotes: ja.notes.map((n, i) => n.group === 'must' ? { id: n.id, least: n.must, before: r1(sb.notes[i].level ?? NaN), after: r1(sa.notes[i].level ?? NaN) } : null).filter(Boolean),
    perNote: ja.notes.map((n, i) => n.group === 'must' ? null : ({ id: n.id, group: n.group, before: noteNumbers(fb[i]), after: noteNumbers(fa[i]), lossBefore: r2(sb.notes[i].total), lossAfter: r2(sa.notes[i].total) })).filter(Boolean),
  };
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
  writeFileSync(join(out, 'report.md'), markdown(report));
  say(markdown(report).split('\n').slice(0, 14).join('\n'));

  // 6. apply
  if (argv.includes('--apply')) {
    if (!accepted) say(`  not applied: ${reasons.join('; ')}`);
    else if (desc.table) report.applied = apply(desc, rows, tuned?.tune, ja, sa);
    writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
    writeFileSync(join(out, 'report.md'), markdown(report));
  }
  return report;
}

function rowSet(desc, rows, frac) {
  const o = {};
  for (const p of desc.params) { const [lo, hi] = rows[p.name]; o[lineName(p)] = lo + (hi - lo) * Math.min(1, Math.max(0, frac)); }
  return o;
}
const keyAt = (row, d) => { const x = Math.min(row.length - 1, Math.max(0, d)), j = Math.min(row.length - 2, Math.floor(x)); return row[j] + (row[j + 1] - row[j]) * (x - j); };

export function retune(desc, rows, table, opts) {
  const T = table?.keys?.TUNE;
  if (!T) return null;
  const tune = {}, models = [...desc.models, ...(desc.carry ?? [])], bad = [];
  let worst = 0;
  for (const m of models) tune[m] = [...T.keys[m]];
  for (let pass = 0; pass < 3; ++pass) {
    const notes = [];
    for (const m of models) {
      const [lo, hi] = desc.tuneRange?.[m] ?? desc.range[m] ?? desc.range[desc.models[0]];
      const op = desc.op[m] ?? desc.op[desc.models[0]];
      for (let k = lo; k <= Math.min(hi, lo + tune[m].length - 1); ++k) notes.push({ id: `${desc.modelNames[m]}-${k}-tune`, model: m, wave: (desc.waveOffset ?? 0) + m, key: k, frac: (k - lo) / Math.max(1, hi - lo), f0: 440 * 2 ** ((k - 69) / 12), dur: 1.0, op, set: { ...rowSet(desc, rows, (k - lo) / Math.max(1, hi - lo)), tune: tune[m][k - lo] ?? tune[m].at(-1) }, gesture: { breath: op.pos ?? 90, vel: 100, tongue: op.cons ?? 50, attack: op.a ?? 30 } });
    }
    const f = native('features', { kind: desc.kind, sr: 44100, threads: opts.threads, cache: opts.cache, dims: [], set: {}, notes });
    worst = 0;
    const needWide = pass === 2 || (pass === 1 && f.every(x => Math.abs(x.model.cents) < 3));
    if (needWide) {
      // Wide-range slot-jump check runs in parallel C++ (wideCents); only confirm flagged keys by JS YIN if any.
      const flagged = [];
      f.forEach((x, i) => {
        const wc = x.model.wideCents ?? x.model.cents;
        if (!x.model.ok || !(Math.abs(wc) < 50)) flagged.push(notes[i]);
      });
      if (flagged.length) {
        const dir = join(opts.cache, `tune-${process.pid}`);
        native('render', { kind: desc.kind, sr: 44100, threads: opts.threads, cache: opts.cache, dims: [], set: {}, notes: flagged }, [dir]);
        for (const n of flagged) {
          const a = readAudio(readFileSync(join(dir, n.id + '.wav')));
          const S = analyse(a.data.subarray(Math.round(0.3 * a.sr), Math.round(0.95 * a.sr)), a.sr, {}).summary;
          const c = S.f0 > 0 ? 1200 * Math.log2(S.f0 / n.f0) : NaN;
          if (!(Math.abs(c) < 50)) bad.push(`${desc.modelNames[n.model]} ${n.key} (${Number.isFinite(c) ? Math.round(c) + ' c' : 'no pitch'})`);
        }
      }
    }
    f.forEach((x, i) => {
      const n = notes[i], c = x.model.cents, lo = (desc.tuneRange?.[n.model] ?? desc.range[n.model] ?? desc.range[desc.models[0]])[0];
      if (!Number.isFinite(c) || Math.abs(c) > 150 || x.model.level < -80) { if (needWide) bad.push(`${desc.modelNames[n.model]} ${n.key}`); return; }
      if (!needWide) tune[n.model][n.key - lo] = r1(tune[n.model][n.key - lo] + c);
      worst = Math.max(worst, Math.abs(c));
    });
    for (const m of models) { const [lo, hi] = desc.tuneRange?.[m] ?? desc.range[m] ?? desc.range[desc.models[0]]; for (let d = hi - lo + 1; d < tune[m].length; ++d) tune[m][d] = tune[m][hi - lo]; }
    if (needWide) break;
  }
  return { tune, worst: r1(worst), bad: [...new Set(bad)] };
}

export function releaseCheck(desc, rows, gesture, recNotes, opts) {
  if (!desc.kind || desc.kind === 'synth') return null;
  const masks = desc.masks ?? {};
  const rel = recNotes.filter(n => n.release && !(masks[n.source]?.R === 0)).map(n => n.release);
  const q90 = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * 0.9))] : NaN; };
  const rec = { n: rel.length, jumpDb: q90(rel.map(r => r.jumpDb)), hfDb: q90(rel.map(r => r.hfDb)) };
  const bound = { jumpDb: Math.max(3, Number.isFinite(rec.jumpDb) ? rec.jumpDb : 3) + 3, hfDb: Math.max(3, Number.isFinite(rec.hfDb) ? rec.hfDb : 3) + 3 };
  const notes = [];
  for (const m of [...desc.models, ...(desc.carry ?? [])]) {
    const [lo, hi] = desc.tuneRange?.[m] ?? desc.range[m], key = Math.round((lo + hi) / 2), op = desc.op[m] ?? desc.op[desc.models[0]];
    for (const dyn of ['pp', 'mf', 'ff']) for (const [len, hold] of [['short', 0.3], ['long', 1.2], ['inattack', 0.03]]) {
      const breath = gesture['play.breath.' + dyn] ?? { pp: 45, mf: 85, ff: 125 }[dyn];
      notes.push({ id: `rel-${desc.modelNames[m]}-${dyn}-${len}`, model: m, wave: (desc.waveOffset ?? 0) + m, key, frac: (key - lo) / Math.max(1, hi - lo), f0: 440 * 2 ** ((key - 69) / 12), dur: hold + 0.25, op, set: rowSet(desc, rows, (key - lo) / Math.max(1, hi - lo)), gesture: { breath, vel: 100, tongue: op.cons ?? 50, attack: op.a ?? 30, hold } });
    }
  }
  if (!notes.length) return null;
  const dir = join(opts.cache, `rel-${process.pid}`);
  native('render', { kind: desc.kind, sr: 44100, threads: opts.threads, cache: opts.cache, dims: [], set: {}, notes }, [dir]);
  const got = {}, bad = [];
  let worst = { jumpDb: -99, hfDb: -99 };
  for (const n of [...notes].sort((a, b) => (a.id.endsWith('inattack') ? 1 : 0) - (b.id.endsWith('inattack') ? 1 : 0))) {
    const a = readAudio(readFileSync(join(dir, n.id + '.wav')));
    const c = releaseClick(a.data, a.sr, { tOff: n.gesture.hold, ref: got[n.id.replace('inattack', 'long')] });
    got[n.id] = c;
    if (!c) continue;
    const hf = c.riseDb > -20 ? c.hfDb : -99;
    worst = { jumpDb: Math.max(worst.jumpDb, c.jumpDb), hfDb: Math.max(worst.hfDb, hf) };
    if (c.jumpDb > bound.jumpDb || hf > bound.hfDb) bad.push(`${n.id} (corner ${c.jumpDb} dB, highs ${c.hfDb} dB)`);
  }
  return { worst, bound, rec, bad };
}

/** Fit only the gesture dims (putting fixed rows in note.set instead of dummy pinned CMA-ES dimensions). */
function fitGestureOnly(desc, notes, rowsOf, opts) {
  const withFixed = notes.map(n => {
    const [lo, hi] = desc.range[n.model];
    return { ...n, set: { ...(n.set ?? {}), ...rowSet(desc, rowsOf, (n.key - lo) / Math.max(1, hi - lo)) } };
  });
  const playDims = desc.play.map(g => ({ param: g.name, at: -1, lo: g.rail[0], hi: g.rail[1], log: 0, x0: g.x0 }));
  const job = jobFor({ ...desc, musts: [] }, withFixed, playDims, { ...opts, budget: Math.max(5, Math.round(opts.budget / 6)), maxEvals: 56, fast: 1 });
  const res = native('fit', job);
  const out = {};
  for (const v of res.vals) if (v.param.startsWith('play.')) out[v.param] = r2(v.value);
  return out;
}

function apply(desc, rows, tune, ja, sa) {
  const p = join(root, 'tools/fit/fitted', desc.table + '.json');
  const before = readFileSync(p, 'utf8'), header = readFileSync(join(root, 'src/stellate88/FitTables.h'), 'utf8');
  const t = JSON.parse(before);
  for (const m of [...desc.models, ...(desc.carry ?? [])]) for (const q of desc.params) t.params[q.name].rows[m] = rows[q.name];
  if (tune) for (const [m, row] of Object.entries(tune)) t.keys.TUNE.keys[m] = row;
  writeFileSync(p, JSON.stringify(t, null, 1) + '\n');
  writeTables();
  const undo = why => { writeFileSync(p, before); writeFileSync(join(root, 'src/stellate88/FitTables.h'), header); buildNative(); say('  undone: ' + why); return { done: false, why }; };
  try { buildNative(); } catch (e) { return undo(`the build failed: ${e.message.split('\n')[1] ?? e.message}`); }
  const plain = { ...ja, dims: [], set: Object.fromEntries(Object.entries(ja.set).filter(([k]) => k.startsWith('play.'))), notes: ja.notes.map(n => ({ ...n, set: {} })) };
  const s = native('eval', plain);
  if (Math.abs(s.fit - sa.fit) > 0.05 + 0.01 * sa.fit) return undo(`the build scores ${s.fit}, the fit ${sa.fit}`);
  const wasm = () => spawnSync('sh', [join(root, 'wasm/build.sh')], { cwd: root, encoding: 'utf8' });
  if (desc.tests?.length && spawnSync('sh', ['-c', 'command -v em++'], { encoding: 'utf8' }).status === 0) {
    const w = wasm();
    if (w.status !== 0) return undo('the wasm build failed');
  }
  for (const cmd of desc.tests ?? []) {
    say('  ' + cmd.join(' '));
    const r = spawnSync(cmd[0], cmd.slice(1), { cwd: root, encoding: 'utf8', env: { ...process.env, SOFT: '' } });
    if (r.status !== 0) { const u = undo(`${cmd.join(' ')} failed: ${(r.stdout + r.stderr).split('\n').filter(l => /FAIL|Error|assert/i.test(l)).slice(0, 4).join(' | ')}`); if (desc.tests?.length) wasm(); return u; }
  }
  return { done: true };
}

export function markdown(R) {
  const L = [];
  L.push(`# THE FIT: ${R.instrument}`, '', `${R.when}, ${R.seconds} s. Recordings: ${R.ref}. Preset: ${R.preset}.`, '');
  L.push(`**${R.accepted ? 'Accepted' : 'Rejected'}.** ${R.reasons.length ? R.reasons.join('. ') + '.' : ''}`, '');
  if (R.applied) L.push(R.applied.done ? 'Applied: the values written, the build rebuilt and its tests passed.' : `Not applied, the old values kept: ${R.applied.why}.`, '');
  L.push(`Loss (lower is better): fitted notes ${R.loss.before.fit} to ${R.loss.after.fit}, held-out notes ${R.loss.before.held} to ${R.loss.after.held}.`, '');
  L.push(`Notes: ${R.notes.fit.length} fitted, ${R.notes.held.length} held out (${R.notes.held.join(', ')}).`, '');
  L.push(`Search: ${R.search.dims} dimensions, ${R.search.evals} candidates (${R.search.fullEvals} full), ${R.search.runs} runs, ${R.search.seconds} s (seed ${R.search.seed}). CPU: ${R.cpu.before} to ${R.cpu.after} ns a sample (bound ${R.cpu.bound ?? 'none'}).`, '');
  if (R.warmStart) L.push(`Warm-started from nearest already-fitted sibling ${R.warmStart.from} (fit loss ${R.warmStart.ownLoss} -> ${R.warmStart.startLoss}).`, '');
  if (R.release?.after) L.push(`Releases (the sharpest corner and the high share after the note off, against the note's own: dB): the recordings' 90th percentile ${R.release.after.rec.jumpDb} and ${R.release.after.rec.hfDb} (${R.release.after.rec.n} releases), the model's worst ${R.release.before?.worst.jumpDb} and ${R.release.before?.worst.hfDb} before, ${R.release.after.worst.jumpDb} and ${R.release.after.worst.hfDb} after (bound ${R.release.after.bound.jumpDb} and ${R.release.after.bound.hfDb}).`, '');
  if (R.repeatability) L.push(`Repeatability (${R.repeatability.pairs} pairs of neighbouring recorded notes): spreads ${JSON.stringify(R.repeatability.spread)}; the loss's weights ${JSON.stringify(R.repeatability.weights)}, the pitch forgiven ${R.repeatability.cDead} c, the checks' tolerances ${JSON.stringify(R.repeatability.tol)}.`, '');
  if (R.levelled?.length) L.push(`Levelled recordings found and masked off level, attack, noise and release: ${R.levelled.join(', ')}.`, '');
  if (R.pinned?.length) L.push(`Not seen by the recordings (the loss moved under half a percent a quarter of the rail either way), left as shipped: ${R.pinned.map(p => p.param).join(', ')}.`, '');
  if (R.unsourced?.length) L.push(`Rails with no source in the literature (set by judgement): ${R.unsourced.join(', ')}.`, '');
  L.push(`The held-out loss's standard error (its notes' spread): ${R.heldSE}.`, '');
  L.push(`Measured first: the recordings sit ${R.measured.recordedCents} c off the keys (the worst ${R.measured.recordedCentsSpread} c). Solved alone and held: ${Object.entries(R.solvedFirst).map(([k, v]) => `${k} ${v}`).join(', ') || 'nothing'}.`, '');
  L.push('## Checks, by size of miss (miss over 1 fails)', '', '| check | before | after | miss before | miss after |', '|---|---|---|---|---|');
  for (const c of R.checks) L.push(`| ${c.pass ? '' : 'FAIL '}${c.name} | ${c.before} | ${c.after} | ${c.missBefore} | ${c.miss} |`);
  L.push('', '## What the fit could not fix', '', 'Harmonics against the recordings after the fit (median dB, model less recording, by dynamic and band):', '');
  for (const r of R.residuals.slice(0, 12)) L.push(`- ${r.where}: ${r.dB > 0 ? '+' : ''}${r.dB} dB (${r.n} harmonics)`);
  L.push('', R.atRail.length ? 'Values the search pushed against their guard rails (the model wants more than the physics allows here: a missing part):' : 'No value ended at its guard rail.', '');
  for (const a of R.atRail) L.push(`- ${a}`);
  L.push('', '## Values', '', '| value | before | after |', '|---|---|---|');
  for (const [k, v] of Object.entries(R.rowsAfter)) L.push(`| ${k} | ${R.rowsBefore[k].join(' .. ')} | ${v.join(' .. ')} |`);
  L.push('', `Gesture (how the recordings were played, fitted, not shipped): before ${JSON.stringify(R.gesture.before)}, after ${JSON.stringify(R.gesture.after)}.`, '');
  return L.join('\n');
}

export async function runAll(argv) {
  const cut = argv.indexOf('--'), names = argv.slice(1, cut < 0 ? undefined : cut), rest = cut < 0 ? [] : argv.slice(cut + 1);
  const rows = [];
  for (const name of names) {
    let R = null, tries = 0;
    for (const seed of [1, 2]) {
      ++tries;
      try { R = await run([name, ...rest.filter((a, i) => a !== '--seed' && rest[i - 1] !== '--seed'), '--seed', String(seed)]); } catch (e) { R = { instrument: name, accepted: false, reasons: [e.message], loss: { before: {}, after: {} } }; }
      if (R.accepted && (!rest.includes('--apply') || R.applied?.done)) break;
    }
    rows.push(`| ${name} | ${R.accepted ? (R.applied?.done ? 'shipped' : rest.includes('--apply') ? 'accepted, not applied: ' + (R.applied?.why ?? '') : 'accepted') : 'rejected'} | ${R.loss.before.fit} to ${R.loss.after.fit} | ${R.loss.before.held} to ${R.loss.after.held} | ${tries} | ${(R.reasons ?? []).join('; ')} |`);
    say(rows.at(-1));
  }
  const i = rest.indexOf('--out'), dir = i >= 0 ? dirname(rest[i + 1]) : join(referenceRoot, 'fit-reports');
  writeFileSync(join(dir, 'summary.md'), ['# THE FIT: a family', '', `${new Date().toISOString()}`, '', '| instrument | result | fitted loss | held-out loss | runs | why not |', '|---|---|---|---|---|---|', ...rows, ''].join('\n'));
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2);
  (a[0] === 'all' ? runAll(a) : run(a)).catch(e => { console.error(e.message); process.exit(1); });
}
