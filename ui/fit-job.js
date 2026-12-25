// WHAT IS FITTED, WHEN A MODEL IS MADE FROM A RECORDING (docs/FIT.md, "In the browser"). An instrument's preset is one
// physical model and its settings; the search moves those settings, and the two filters after the voice, and nothing
// else, so what it finds is an ordinary preset that the engine already plays. No screen, no workers, no recordings here.
//   S88FitJob.catalog(presets)              the library's modelled instruments the fitter can render: [{ name, group, op, patch }]
//   S88FitJob.job(model, notes, held, o)    the fitter's job (tools/fit/fit_core.h) for one instrument
//   S88FitJob.ranking(models, notes)        jobs that play several instruments as they are, to choose where to begin
//   S88FitJob.preset(model, values, o)      the preset with the values found
//   S88FitJob.cut(samples, note)            one note's samples, out of a recording at RATE
//   S88FitJob.choices(ranked)               four of what S88FitSearch.nearest gives, to choose from
//   S88FitJob.distance(parts, job)          how far a note is from its recording, dB: 0 is the same
(function (root) {
'use strict';
const RATE = 48000, PARTS = 15;
// a score's numbers, in fit_wasm.cpp's order
const PART = { H: 0, T: 1, A: 2, N: 3, B: 4, C: 5, L: 6, D: 7, total: 8, dCents: 9, level: 10 };
const TILT = 11, PEAK = 10; // (ui/model.js FILTERS)
// Every setting that is part of the instrument and not of one performance: [setting, least, most, for these models]
const SETTINGS = {
  WIND: [['pos', 62, 126], ['posY', 8, 118], ['damp', 8, 92], ['posZ', 0, 110, w => w < 10], ['cons', 0, 100], ['breath', 0, 90]],
  BRASS: [['pos', 62, 126], ['posY', 48, 80], ['damp', 4, 98], ['cons', 0, 100]],
  GUITAR: [['pos', 4, 124], ['posY', 4, 124], ['damp', 12, 90], ['snap', 2, 98], ['cons', 0, 100], ['posZ', 0, 118, w => ![6, 12, 13].includes(w)]],
  STRUCK: [['pos', 4, 124], ['posY', 6, 122], ['damp', 10, 90], ['snap', 0, 100], ['posZ', 4, 122, w => [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 16, 17].includes(w)]],
  PIANO: [['pos', 4, 124], ['posY', 10, 118], ['posZ', 20, 108], ['damp', 14, 90], ['snap', 4, 98], ['sub', 0, 100]],
  PHYS: [['pos', 18, 124], ['posY', 8, 120], ['posZ', 12, 124, w => w >= 9 && w <= 12], ['damp', 0, 90], ['dens', 4, 120, w => w >= 9 && w <= 12], ['breath', 0, 100, w => w >= 9 && w <= 12]]
};
const FITTED = { WIND: w => w < 16, BRASS: w => w < 5, GUITAR: w => w < 14, STRUCK: w => w < 18, PIANO: w => w === 0,
  PHYS: w => w === 3 || w >= 9 && w <= 15 || w >= 32 && w <= 34 };
const BARS = new Set([6, 7, 8, 9, 10, 11, 12, 13, 14, 15]); // STRUCK's, whose partials are not harmonics
const sounding = patch => (patch?.ops || []).filter(o => o && o.type && o.type !== 'OFF');
const inharmonic = op => op.type === 'STRUCK' && BARS.has(op.wave) || op.type === 'PHYS' && op.wave === 3;
/** The fitter can render this operator. */
const fits = op => !!FITTED[op?.type]?.(op.wave);
const catalog = presets => (presets || []).flatMap(p => {
  const ops = sounding(p.patch);
  return ops.length === 1 && fits(ops[0]) && !p.patch.filter && /, model$/.test(p.name) ? [{ name: p.name.replace(/, model$/, ''), full: p.name, group: p.group || p.cat, cat: p.cat, op: ops[0], patch: p.patch }] : [];
});
/** what each part of the difference weighs: a bar's harmonics say little, its bands and its ringing much */
function weights(op) {
  return inharmonic(op) ? { H: 0.25, T: 0.1, A: 0.3, N: 0.1, B: 1, C: 0.2, L: 0.1, D: 0.8 }
    : { H: 1, T: 0.25, A: 0.25, N: 0.2, B: 0.8, C: 0.3, L: 0.15, D: 0.5 };
}
const COUNTED = ['H', 'T', 'A', 'N', 'B', 'D'];
function distance(parts, w, at = 0) {
  if (!parts[at + 14]) return 60;
  let sum = 0, all = 0;
  for (const k of COUNTED) { sum += w[k] * parts[at + PART[k]]; all += w[k]; }
  return sum / all;
}
/** the operator's settings and envelope, and the player's hand, by the fitter's names */
function fixed({ op, patch }) {
  const set = { 'play.player': patch.player || 0, 'play.handling': patch.handling ?? 50 };
  for (const k of ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath', 'dens', 'detune', 'sub', 'vel', 'level']) if (Number.isFinite(op[k])) set['op.' + k] = op[k];
  for (const k of ['a', 'd', 's', 'r']) if (Number.isFinite(op.env?.[k])) set['env.' + k] = op.env[k];
  return set;
}
/** How hard each note was played, from how loud it is among the others: nobody wrote it down. */
function touch(notes) {
  const by = notes.map(n => n.level).sort((a, b) => a - b), mid = by[by.length >> 1] ?? 0;
  return notes.map(n => Math.round(Math.max(56, Math.min(122, 96 + 1.6 * (n.level - mid)))));
}
const seconds = n => Math.round(Math.max(0.45, Math.min(n.sustained ? 1.6 : 2.4, n.end - n.start)) * 1000) / 1000;
/** one note's samples out of a recording at RATE, with a breath of what was before it */
function cut(x, note) {
  const a = Math.max(0, Math.round((note.start - 0.02) * RATE));
  return x.slice(a, a + Math.round(Math.max(0.6, seconds(note)) * RATE));
}
function lines(notes, held) {
  const vel = touch(notes);
  return notes.map((n, i) => ({ id: String(i), group: held.includes(i) ? 'held' : 'fit', key: n.key, dur: seconds(n), gesture: { vel: vel[i] } }));
}
/** Where a search may go: [setting, least, most, start], the start always inside. */
function dims(op) {
  const out = SETTINGS[op.type].filter(d => !d[3] || d[3](op.wave)).map(([k, lo, hi]) => ({ param: 'op.' + k, lo, hi, x0: op[k] ?? (/^pos/.test(k) ? 64 : 50) }));
  if (op.type === 'PHYS') out.push({ param: 'env.a', lo: 1, hi: 260, x0: Math.max(1, op.env?.a || 1), log: 1 });
  if (op.type === 'PHYS' && op.wave === 3) out.push({ param: 'env.d', lo: 300, hi: 9000, x0: op.env?.d || 3000, log: 1 });
  // The colour of the instrument that was recorded, its room and its microphone: a tilt, and one broad rise or dip.
  out.push({ param: 'tone.tilt', lo: 14, hi: 114, x0: 64.5 }, { param: 'tone.pivot', lo: 44, hi: 96, x0: 68 },
    { param: 'tone.peak', lo: 20, hi: 108, x0: 64.5 }, { param: 'tone.at', lo: 46, hi: 118, x0: 84 }, { param: 'tone.wide', lo: 0, hi: 60, x0: 14 });
  for (const d of out) d.x0 = Math.min(d.hi, Math.max(d.lo, d.x0));
  return out;
}
function job(model, notes, held = [], { evals = 3000, seed = 1, stale = 3, pull = 2 } = {}) {
  const w = weights(model.op);
  // threads is fixed: the search's first step depends on it, and the same recording is to give the same model anywhere
  return { kind: 'op', type: model.op.type, sr: RATE, threads: 12, seed, sigma0: 0.22, budget: 1, gens: 60, maxEvals: evals, stale, pull, cDead: 15,
    weights: w, dims: dims(model.op), set: fixed(model), notes: lines(notes, held).map(n => ({ ...n, model: model.op.wave })) };
}
/** Common weights across all families when comparing candidate instruments (Stage 1 lighter on D/A before damp is fitted). */
const STAGE1_WEIGHTS = { H: 1, T: 0.5, A: 0.25, N: 0.4, B: 1, C: 0, L: 0, D: 0.35 };
const RANK_WEIGHTS = { H: 0.9, T: 0.4, A: 0.4, N: 0.4, B: 1, C: 0, L: 0, D: 0.7 };
/** Several instruments as they are, by type: each job's `who` says which instrument and note a line of it is. */
function ranking(models, notes) {
  const by = new Map();
  models.forEach((m, k) => { const l = by.get(m.op.type) || []; l.push([m, k]); by.set(m.op.type, l); });
  const plain = lines(notes, []);
  return [...by].map(([type, l]) => ({ who: l.flatMap(([, k]) => notes.map((_, i) => [k, i])),
    job: { kind: 'op', type, sr: RATE, threads: 12, dims: [], weights: STAGE1_WEIGHTS,
      set: {}, notes: l.flatMap(([m]) => plain.map(n => ({ ...n, model: m.op.wave, set: fixed(m) }))) } }));
}
// what is seldom what a person has recorded, though it may sound like it
const SELDOM = /pipe organ|tonewheel|harpsichord|accordion|melodica|growl|subtone|funk alto|electric grand|clav|bell plate|pluck-reed|tine|shakuhachi/i;
/** Continuous sustain evidence in 0..1: 1 held, 0 dying away, smooth across the gray zone (slow piano or tapering wind). */
function heldness(notes) {
  if (!notes.length) return 0.5;
  let s = 0;
  for (const n of notes) {
    if (Number.isFinite(n.drop)) s += n.rise > 0.22 ? 1 : Math.max(0, Math.min(1, (9.5 - n.drop) / 6));
    else s += n.sustained ? 1 : 0;
  }
  return s / notes.length;
}
/** What the ear and good sense know at once: something held is not a plucked thing, nor the other way, and standard
 * presets break ties over specialist variants. dB added to how far away an instrument is. */
function unlike({ name, op }, notes) {
  const holds = op.type === 'WIND' || op.type === 'BRASS' || op.type === 'PHYS' && op.wave !== 3, kept = heldness(notes);
  return 2.2 * (holds ? 1 - kept : kept) + (SELDOM.test(name) ? 0.7 : 0);
}
const familyOf = m => m.op.type + (m.op.type === 'PHYS' ? (m.op.wave === 3 ? 'bar' : m.op.wave >= 9 && m.op.wave <= 12 ? 'bow' : 'reed') : '');
const modelKey = m => m.op.type + ':' + m.op.wave + (m.op.type === 'BRASS' && (m.op.snap || 0) > 50 ? ':m' : '');
/** Up to `limit` diverse candidates for the short search: top overall (one per physical model), plus nearest of other families. */
function shortlist(ranked, limit = 10) {
  const out = [], seen = new Set(), top = ranked[0]?.distance ?? 0;
  const take = q => { const k = modelKey(q.model); if (seen.has(k)) return false; seen.add(k); out.push(q); return true; };
  for (const q of ranked) { if (out.length >= Math.max(1, limit - 2)) break; take(q); }
  for (const q of ranked) if (out.length < limit && q.distance <= top + 5 && !out.some(o => familyOf(o.model) === familyOf(q.model))) take(q);
  for (const q of ranked) if (out.length < limit) take(q);
  return out;
}
/** four to choose from, nearest first: the nearest two, and then the nearest of other families, since what is next to an
 * instrument is often its sister and what is wrong is often the family */
function choices(ranked) {
  const out = ranked.slice(0, 2);
  for (const q of ranked) if (out.length < 4 && !out.some(o => familyOf(o.model) === familyOf(q.model))) out.push(q);
  for (const q of ranked) if (out.length < 4 && !out.includes(q)) out.push(q);
  return out;
}
/** The library's preset with what was found in it: an ordinary patch of one voice. */
function preset(model, values, { name = model.name, from = '' } = {}) {
  const patch = JSON.parse(JSON.stringify(model.patch)), op = patch.ops.find(o => o.type === model.op.type), tone = {};
  const round = v => Math.round(v * 10) / 10;
  if (values) dims(model.op).forEach((d, i) => {
    const [where, k] = d.param.split('.'), v = round(values[i]);
    if (where === 'op') op[k] = v;
    else if (where === 'env') op.env = { ...op.env, [k]: v };
    else tone[k] = v;
  });
  if (values) Object.assign(patch, { filter: TILT, cut: tone.pivot, res: 0, fshape: tone.tilt, fenv: 0, keytrack: 0,
    filter2: PEAK, cut2: tone.at, res2: tone.wide, fshape2: tone.peak, fenv2: 0 });
  patch.name = name;
  if (from) patch.from = from;
  return patch;
}
const api = { RATE, PARTS, PART, RANK_WEIGHTS, catalog, fits, inharmonic, job, ranking, preset, distance, dims, weights, seconds, touch, unlike, cut, shortlist, choices };
root.S88FitJob = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
