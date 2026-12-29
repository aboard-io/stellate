// Canvas effect and movement notes. The document owns only the intervals on each track.
// Compile them over today's lanes and inserts in the playback copy (song-automation.js).
// Peeling a note never writes an old copy over a musician's more recent edits.
(function () {
'use strict';
const { S88: M, S88App: A, S88C: C, S88Ops: O, S88Automation: Auto, S88StickyData: data } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const recipes = new Map([...data.fxStickies, ...data.modStickies].map(r => [r.id, r]));
const isTxId = (/** @type {string} */ id) => typeof id === 'string' && id.startsWith('tx:');
const recipeOf = (/** @type {string} */ id) => recipes.get(id) || (isTxId(id) ? { id, bg: '#eef3ff', ink: '#142a66', edge: '#1d5bff', beats: 4, depth: 100, transform: true } : null);
const end = n => n.bar + n.beats / 4;
const wave = r => ({ shape: M.LFO_SHAPES.indexOf(r.shape), pts: r.pts });
const lines = new Map();
for (const r of recipes.values()) if (r.line) lines.set(r, { points: r.line.map(([bar, v, curve]) => ({ bar, val: v / 100, curve })) });

// One sampling of the app's LFO picture for both the rail and the engine. A single
// rising turn ends just before it wraps. Periodic waves keep their beat when stretched.
function picture(n) {
  const r = recipes.get(n.id), turns = r.period ? n.beats / r.period : 1;
  const count = Math.max(32, Math.ceil(turns * 16));
  const values = r.shape ? M.lfoPicture(wave(r), turns, count).map(x => (1 + x) / 2)
    : Array.from({ length: count + 1 }, (_, i) => Auto.eval(lines.get(r), i / count));
  if (r.shape && !r.period) values[count] = (1 + M.lfoShapeAt(wave(r).shape, .99999, wave(r))) / 2;
  return values;
}

// Keep whole legs verbatim. Only a curved leg cut by an edge needs sampling: a
// fraction of a smooth or exponential bend isn't the same bend over less time.
function outside(lane, from, to) {
  const pts = lane.points, out = [];
  if (from >= to) return out;
  const sample = bar => ({ bar, val: Auto.eval(lane, bar) });
  if (!pts.some(p => p.bar === from)) out.push(sample(from));
  for (let i = 0; i < pts.length; ++i) {
    const a = pts[i], b = pts[i + 1];
    if (a.bar > to) break;
    if (a.bar >= from) out.push({ ...a });
    if (!b || b.bar <= from || (a.bar >= from && b.bar <= to)) continue;
    const x = Math.max(from, a.bar), y = Math.min(to, b.bar);
    if (x >= y) continue;
    if (a.curve === 'step') out.at(-1).curve = 'step';
    else if (a.curve && a.curve !== 'linear') {
      out.at(-1).curve = 'linear';
      for (let j = 1; j < 64; ++j) out.push(sample(x + (y - x) * j / 64));
    }
  }
  if (Number.isFinite(to) && out.at(-1)?.bar !== to) out.push(sample(to));
  return out;
}

function overlay(lane, base, spans) {
  const { lo, hi } = lane.target, scale = hi - lo, norm = x => (x - lo) / scale;
  const home = norm(base);
  const at = bar => Auto.place(lane, bar, home) ?? home;
  const points = [];
  let last = 0;
  for (const { n, r, gate } of spans) {
    const a = n.bar, b = end(n), wet = n.amount / 100;
    points.push(...outside(lane, last, a));
    // Return a little inside the edges so the mixer's block glide ends within the paper.
    const fade = Math.min(.05, (b - a) / 6);
    const put = (bar, val) => points.push({ bar, val });
    put(a, at(a));
    const ys = gate ? [1, 1] : picture(n);
    ys.forEach((v, i) => {
      const bar = a + (b - a) * i / (ys.length - 1);
      if (i && i < ys.length - 1 && (bar <= a + fade / 4 || bar >= b - fade)) return;
      const x = i === 0 ? a + fade / 4 : i === ys.length - 1 ? b - fade : bar;
      const before = at(x), y = r.invert ? 1 - v : v;
      if (gate) put(x, wet);
      else if (r.knob != null) put(x, ((r.low ?? 0) + y * ((r.high ?? 100) - (r.low ?? 0))) / 100);
      else if (r.toward != null) put(x, before + (norm(r.toward) - before) * wet * y);
      else put(x, before + (y - before) * wet);
    });
    put(b - fade * .8, at(b - fade * .8));
    put(b, at(b));
    last = b;
  }
  return points.concat(outside(lane, last, Infinity));
}

// In the playback copy use absolute knob values over its full travel.
// Translate the dry line too, including where an offset hits a stop.
function absolute(old, range, base, lo, hi) {
  const norm = x => (x - lo) / (hi - lo);
  if (!range) return [{ bar: 0, val: norm(base) }];
  const span = range.hi - range.lo;
  if (!span) return [{ bar: 0, val: norm(range.lo) }];
  const shift = old.mode === 'offset' ? (base - range.lo) / span - .5 : 0;
  const value = v => norm(range.lo + Math.max(0, Math.min(1, v + shift)) * span);
  const out = [];
  old.points.forEach((a, i) => {
    const b = old.points[i + 1];
    out.push({ ...a, val: value(a.val) });
    if (!shift || !b || a.curve === 'step') return;
    const x = a.val + shift, y = b.val + shift;
    if (Math.min(x,y) >= 0 && Math.max(x,y) <= 1) return;
    if (Math.max(x,y) <= 0 || Math.min(x,y) >= 1) return;
    if (!a.curve || a.curve === 'linear') {
      const stop = Math.min(x,y) < 0 ? 0 : 1;
      out.push({ bar: a.bar + (b.bar - a.bar) * (stop - x) / (y - x), val: value(stop - shift) });
    } else {
      out.at(-1).curve = 'linear';
      for (let j = 1; j < 128; j++) {
        const bar = a.bar + (b.bar - a.bar) * j / 128;
        out.push({ bar, val: value(Auto.eval(old, bar)) });
      }
    }
  });
  return out;
}

function plan(s) {
  const lanes = [...(s.automation || [])], places = new Map(), bars = window.S88Edits.songBars(s);
  const tracks = s.tracks.map((tr, t) => {
    if (!tr.stickies?.length) return tr;
    const { stickies, ...played } = tr;
    if (tr.freeze || (tr.host && tr.host.id !== 'stand') || tr.mode === 4 || window.S88Edits.playsInto(s, t) >= 0) return played;
    const inserts = A.inserts(tr).slice(), groups = new Map(), txStickies = [];
    for (const n of [...tr.stickies].sort((a, b) => a.bar - b.bar)) {
      if (isTxId(n.id) && n.program && n.amount) { txStickies.push(n); continue; }
      const r = recipes.get(n.id);
      if (n.bar >= bars || !r || !n.amount || (r.pitched && tr.mode === 3)) continue;
      if (!groups.has(r.dst)) groups.set(r.dst, []);
      groups.get(r.dst).push({ n: end(n) > bars ? { ...n, beats: (bars - n.bar) * 4 } : n, r });
    }
    let patterns = played.patterns;
    const Tx = (/** @type {any} */ (window)).S88Transforms;
    if (txStickies.length && Tx && Array.isArray(patterns)) {
      patterns = patterns.map(pat => {
        if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) return pat;
        let curNotes = pat.notes.map(x => ({ ...x }));
        for (const st of txStickies) {
          const from = Math.round(st.bar * 16), to = Math.round(end(st) * 16);
          const inside = curNotes.filter(x => (x.s || 0) >= from && (x.s || 0) < to);
          if (!inside.length) continue;
          const outside = curNotes.filter(x => (x.s || 0) < from || (x.s || 0) >= to);
          const rel = inside.map(x => ({ ...x, s: Math.max(0, (x.s || 0) - from) }));
          const res = Tx.run(st.program, rel, { key: s.key || 0, scale: s.scale || 'MAJOR', barSteps: 16, beatSteps: 4, drums: tr.mode === 3 });
          const moved = res.notes.map(x => ({ ...x, s: Math.max(0, Math.min(255, Math.round((x.s || 0) + from))) })).filter(x => x.s < to);
          curNotes = outside.concat(moved).sort((a, b) => (a.s || 0) - (b.s || 0) || (a.n || 0) - (b.n || 0));
        }
        return { ...pat, notes: curNotes };
      });
    }
    for (const [param, spans] of groups) {
      const r = spans[0].r;
      const add = (path, base, lo, hi, gate = false) => {
        const i = r.lab ? -1 : lanes.findIndex(l => Auto.on(l) && !l.target.module && (l.target.pad ?? -1) < 0 && (l.target.track ?? 0) === t && l.target.param === param);
        const old = lanes[i], range = old && Auto.goes(s, old);
        const target = { track: t, param, ...old?.target, lo, hi };
        const lane = { id: 'sticky.' + t + '.' + param + (gate ? '.mix' : ''), on: 1, ...old, mode: 'override', target };
        const source = absolute(old, range, base, lo, hi);
        lane.points = overlay({ ...lane, points: source }, base, gate ? spans.map(q => ({ ...q, gate })) : spans);
        if (i < 0) lanes.push(lane); else lanes[i] = lane;
        if (r.lab) places.set(lane, { path: ['tracks', t, 'inserts', inserts.length - 1, ...path], lo, hi });
      };
      if (r.lab) {
        const p = M.labPart(r.lab, r.part);
        for (const [k, v] of r.settings || []) p[k] = v;
        inserts.push(M.insert({ type: r.lab, p, mix: 0 }));
        add(['mix'], 0, 0, 100, r.knob != null);
        if (r.knob != null) add(['p', r.knob], p[r.knob], 0, 100);
      } else {
        const def = M.TRACK_PARAMS.find(q => q.id === param);
        add(def.at, O.get(tr, def.at) ?? def.def, def.min, def.max);
      }
    }
    return { ...played, patterns, inserts };
  });
  return { tracks, lanes, places };
}

// The engine reads at most 64 lines of 4096 points each. Check hand edits too:
// adding a lane later must never silently push a note out of the playback copy.
function full(p, song) {
  if (p.lanes.length <= 64 && !p.lanes.some(l => l.points?.length > 4096)) return false;
  // Disabled, host and tempo lines don't occupy engine slots.
  const rows = Auto.forEngine(song, null, p);
  return rows.length > 64 || rows.some(row => row.pts.length > 4096 * 3);
}
const list = (c, a) => c.s.tracks[a.t ?? c.t]?.stickies || [];
function edit(c, a, action) {
  const t = a.t ?? c.t, s = c.s, tr = s.tracks[t], notes = list(c, a).slice();
  if (!tr) return { why: msg('hand-no-track') };
  const put = action === 'put', i = put ? notes.length : a.i, old = notes[i];
  if (!put && (!Number.isInteger(i) || !old)) return { why: msg('sticky-gone') };
  const ops = () => [O.set(['tracks', t, 'stickies'], notes.length ? notes : undefined)];
  if (action === 'remove') { notes.splice(i, 1); return { ops: ops() }; }
  const id = put || action === 'change' ? a.id : old.id, r = recipeOf(id);
  if (!r) return { why: msg('sticky-unknown') };
  if (tr.freeze || (tr.host && tr.host.id !== 'stand') || tr.mode === 4 || window.S88Edits.playsInto(s, t) >= 0) return { why: msg('sticky-track') };
  if (tr.mode === 3 && r.pitched) return { why: msg('sticky-pitched') };
  const n = { id, bar: put || action === 'move' ? a.bar : old.bar,
    beats: put ? a.beats ?? r.beats : action === 'size' ? a.beats : old.beats,
    amount: put ? a.amount ?? r.depth : action === 'amount' ? a.amount : old.amount,
    ...(isTxId(id) ? { program: a.program || old?.program || (/** @type {any} */ (window)).S88Transforms?.preset('call-answer') } : {}) };
  if (!Number.isInteger(n.beats) || n.beats < 1 || n.beats > 128 || !Number.isInteger(n.bar * 4) || n.bar < 0 || end(n) > window.S88Edits.songBars(s)) return { why: msg('sticky-range') };
  if (!Number.isFinite(n.amount) || n.amount < 0 || n.amount > 100) return { why: msg('sticky-depth') };
  if (!r.transform && notes.some((q, j) => j !== i && recipes.get(q.id)?.dst === r.dst && q.bar < end(n) && n.bar < end(q))) return { why: msg('sticky-overlap') };
  notes[i] = n;
  const next = O.applyAll(s, ops()), p = plan(next);
  if (notes.length > 256 || full(p, next)) return { why: msg('sticky-full') };
  if (r.lab && M.dspLoad({ ...s, tracks: p.tracks }).bypassed) return { why: msg('sticky-budget') };
  return { ops: ops() };
}
function first(c) {
  for (const id of recipes.keys()) {
    const a = { t: c.t, id, bar: 0, beats: 1 };
    if (!edit(c, a, 'put').why) return a;
  }
  return null;
}
function needs(c) {
  const a = !list(c, {}).length && first(c);
  return a ? ['sticky.put', a] : null;
}
function command(action, args, example) {
  const check = (c, a) => edit(c, a, action);
  return { id: 'sticky.' + action, args: { t: 'int?', ...args }, icon: 'pMod', writes: ['tracks.*.stickies'],
    label: () => msg('sticky-' + action), tip: () => msg('sticky-' + action + '-tip'),
    when: (c, a) => !check(c, a).why, whyNot: (c, a) => check(c, a).why,
    needs: action === 'put' ? undefined : needs,
    gen: c => {
      if (action === 'put') return first(c);
      for (const [i, n] of list(c, {}).entries()) {
        const a = { t: c.t, i, ...example(n) };
        if (!check(c, a).why) return a;
      }
      return null;
    },
    run: (c, a) => check(c, a).ops };
}
C.defs('chalk', [
  command('put', { id: 'str', bar: 'num', beats: 'int?', amount: 'num?', program: 'obj?' }),
  command('move', { i: 'int', bar: 'num' }, n => ({ bar: n.bar ? 0 : .25 })),
  command('size', { i: 'int', beats: 'int' }, n => ({ beats: n.beats === 1 ? 2 : 1 })),
  command('change', { i: 'int', id: 'str', program: 'obj?' }, n => ({ id: [...recipes.keys()].find(id => id !== n.id) })),
  command('amount', { i: 'int', amount: 'num' }, n => ({ amount: n.amount === 50 ? 75 : 50 })),
  command('remove', { i: 'int' }, () => ({})),
]);
A.sticky = { full, reason: (s, t, action, args) => edit({ s, t }, args, action).why, plan, picture, wave, recipe: id => recipeOf(id), end };
})();
