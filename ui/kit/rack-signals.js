// What a rack's control signals are doing, worked out on the page: the lamps of SYS > RACK (ui/kit/rack-lamps.js) are lit
// by it. The engine says which notes sound and how loud, and nothing from inside a voice; but a patch's control side
// (key, sequencer, function, clock, sum, comparison) follows from the patch and the moment the key went down, so it is
// run here from the same graph, in plain numbers at a thousand steps a second (twelve thousand where a patch counts its
// pulses with an oscillator, as the 245's does).
//
//   const run = S88RackSignals.reader(graph, probes, {note, vel})   probes: [{node, port}], the outputs to be read
//   run.to(secs, gate)  -> Float64Array, a value a probe SECS after the key went down, GATE 1 while it is held. SECS never
//                          goes back. NaN: it cannot be known here (it comes of noise, a wander, or a sound).
//   run.chance           true for each that comes of noise or a wander
//   run.top              the highest each was in the last call: a pulse shorter than a frame of the screen is not missed
// Held to the machine itself by tests/rack-lamps.test.mjs.
(function (root) {
'use strict';
const SLOW = 1000, FAST = 12000;
const micro = () => root.S88Micro;
const at = (list, x) => (typeof x === 'number' ? x : Math.max(0, list.findIndex(p => p[0] === x)));

function reader(graph, probes, { note = 60, vel = 0.8 } = {}) {
  const M = micro(), N = M.NODES;
  // a probe is a node of its own on what it reads, so that a formula opened into its nodes is still found
  const flat = M.flatten({ nodes: graph.nodes.concat(probes.map((_, i) => ({ id: 'probe:' + i, type: 'GAIN', p: { amt: 1 } }))), wires: (graph.wires || []).concat(probes.map((p, i) => ({ from: p.node, out: p.port, to: 'probe:' + i, in: 0 }))) });
  if (typeof flat === 'string') return { to: () => new Float64Array(probes.length).fill(NaN) };
  const by = new Map(flat.nodes.map(n => [n.id, n])), into = new Map();
  for (const w of flat.wires) { const n = by.get(w.to); if (n && N[n.type]) into.set(w.to + ':' + at(N[n.type].ins, w.in), w); }
  const f0 = 440 * Math.pow(2, (note - 69) / 12), S = { gate: 1 }, run = [], made = new Map(), doing = new Set();

  // the nodes the probes need; one that counts (an oscillator steered through its FM) wants the finer step
  const need = new Set(), reach = id => { if (need.has(id) || !by.has(id)) return; need.add(id); for (const w of flat.wires) if (w.to === id) reach(w.from); };
  probes.forEach((_, i) => reach('probe:' + i));
  // what comes of chance will not be known, even while it has not yet had its first throw
  const chance = (id, been = new Set()) => { const n = by.get(id); if (!n || been.has(id)) return false; been.add(id); if (n.type === 'NOISE' || n.type === 'DRIFT') return true;
    if (n.type === 'SH' && !into.has(id + ':1') || /^(GAIN|Cx|MULT)$/.test(n.type) && [0, 1].some(i => { const w = into.get(id + ':' + i), q = w ? by.get(w.from) : null; return w ? !!q && q.type === 'NUMBER' && Number(q.p && q.p.v) === 0 : i === 1 && setting(n, N[n.type].ins[1][0]) === 0; })) return false;
    return flat.wires.some(w => w.to === id && chance(w.from, been)); };
  const RATE = [...need].some(id => by.get(id).type === 'VCO' && into.has(id + ':2')) ? FAST : SLOW, STEP = 1 / RATE;

  /** N's input I as a function: what is cabled to it, else its setting of that name, else 0 */
  const input = (n, i) => {
    const w = into.get(n.id + ':' + i), src = w && by.get(w.from);
    if (src) { const out = build(src), o = at(N[src.type].outs, w.out); return () => out[o]; }
    const name = N[n.type].ins[i][0], d = N[n.type].params.find(p => p[0] === name), v = d ? setting(n, name) : 0; return () => v;
  };
  const wired = (n, i) => into.has(n.id + ':' + i);
  const setting = (n, name) => { const d = N[n.type].params.find(p => p[0] === name), v = n.p && n.p[name]; return Number(v == null ? (d ? d[1] : 0) : v); };
  /** the node's outputs, an array filled again at each step */
  function build(n) {
    if (made.has(n.id)) return made.get(n.id);
    const out = [NaN, NaN, NaN, NaN]; made.set(n.id, out);
    if (doing.has(n.id)) return out;
    doing.add(n.id);
    const make = NODE[n.type], step = make ? make(n, i => input(n, i), k => setting(n, k), i => wired(n, i), out) : null;
    if (step) run.push(step); // (what feeds it was built, and so pushed, first)
    return out;
  }
  const times = (a, b) => (a === 0 || b === 0 ? 0 : a * b); // (nothing of an unknown is nothing)
  const pure = fn => (n, inp, p, w, out) => { const a = inp(0), b = N[n.type].ins.length > 1 ? inp(1) : () => 0; return () => { out[0] = fn(a(), b()); }; };
    /** a phase run at HZ cycles of the note; what is too fast to see is not worked out */
  const phase = (hz, more) => { let ph = 0; return () => { const f = hz() * f0 * (more ? Math.pow(2, more()) : 1); if (!(f <= 60)) return NaN; const now = ph; ph = (ph + f * STEP) % 1; return now; }; };
  const NODE = {
    NUMBER: (n, inp, p, w, out) => { out[0] = p('v'); return null; },
    KNOB: (n, inp, p, w, out) => { const x = w(0) ? inp(0) : () => NaN, lo = p('lo'), hi = p('hi'), exp = p('curve') >= 0.5; return () => { const u = x(); out[0] = exp && lo > 0 && hi > 0 ? lo * Math.pow(hi / lo, u) : lo + (hi - lo) * u; }; },
    GATE: (n, inp, p, w, out) => () => { out[0] = S.gate; },
    VELOCITY: (n, inp, p, w, out) => { out[0] = vel; return null; },
    HERTZ: (n, inp, p, w, out) => { const hz = inp(0); return () => { out[0] = hz() / f0; }; },
    'C+': pure((a, b) => a + b), ADD: pure((a, b) => a + b), 'Cx': pure(times), MULT: pure(times), 'C/': pure((a, b) => (b === 0 ? 0 : a / b)), GAIN: pure(times),
    MIX: (n, inp, p, w, out) => { const a = inp(0), b = inp(1), x = inp(2); return () => { const u = x(); out[0] = u === 0 ? a() : u === 1 ? b() : a() + (b() - a()) * u; }; },
    DRIVE: pure((a, b) => Math.tanh(a * b)), CONTROL: pure(a => a), RECTIFY: pure(a => Math.abs(a)), SINE: pure(a => Math.sin(2 * Math.PI * a)),
    // (scale 0 is the song's own, not asked for here: to the nearest semitone, near enough for a lamp)
    QUANT: (n, inp, p, w, out) => { const a = inp(0), mask = [0, 1, 129, 145, 137, 2741, 1453, 4095][p('grid')] || p('scale') & 4095 || 4095, key = p('key');
      return () => { const x = a() * 12, r = Math.round(x); if (Number.isNaN(x)) { out[0] = NaN; return; } let best = r, far = 99; for (let k = r - 7; k <= r + 7; k++) if (mask >> (((k - key) % 12 + 12) % 12) & 1 && Math.abs(k - x) <= far) { far = Math.abs(k - x); best = k; } out[0] = best / 12; }; },
    CLIP: (n, inp, p, w, out) => { const a = inp(0), l = p('level'); return () => { const v = a(); out[0] = v > l ? l : v < -l ? -l : v; }; },
    AND: pure((a, b) => (a <= 0.5 || b <= 0.5 ? 0 : Number.isNaN(a + b) ? NaN : 1)), OR: pure((a, b) => (a > 0.5 || b > 0.5 ? 1 : Number.isNaN(a + b) ? NaN : 0)),
    MIN: pure((a, b) => Math.min(a, b)), MAX: pure((a, b) => Math.max(a, b)), ROUND: pure(a => Math.round(a)), FLOOR: pure(a => Math.floor(a)),
    PICK: (n, inp, p, w, out) => { const a = inp(0), b = inp(1), on = inp(2); return () => { const g = on(); out[0] = Number.isNaN(g) ? NaN : g > 0.5 ? a() : b(); }; },
    GREATER: pure((a, b) => (Number.isNaN(a + b) ? NaN : a > b ? 1 : 0)),
    SMOOTH: (n, inp, p, w, out) => { const a = inp(0), k = 1 - Math.exp(-STEP * 1000 / p('ms')); let y = 0; return () => { y += (a() - y) * k; out[0] = y; }; },
    LFO: (n, inp, p, w, out) => { const ph = phase(inp(0)), d = inp(1); return () => { out[0] = Math.sin(2 * Math.PI * ph()) * d(); }; },
    RAMP: (n, inp, p, w, out) => { const ph = phase(inp(0)), from = p('phase'); return () => { out[0] = (ph() + from) % 1; }; },
    VCO: (n, inp, p, w, out) => {
      const hz = inp(0), pitch = inp(1), fm = inp(2), sync = inp(3), wide = inp(4), amt = p('fmamt'); let ph = 0, was = 0, quick = 0;
      return () => {
        const f = hz() * f0 * Math.pow(2, pitch()) * (1 + fm() * amt), sy = sync();
        if (sy > 0 && !(was > 0)) ph = 0; was = sy;
        // (a sound is not looked at: what runs faster than the eye for a tenth of a second, and not only for a pulse)
        quick = Math.abs(f) > 60 ? quick + STEP : f === 0 || !quick ? 0 : quick; if (quick > 0.1 || Number.isNaN(f + sy)) ph = NaN;
        const u = ph; out[0] = 2 * u - 1; out[1] = Number.isNaN(u) ? NaN : u < wide() ? 1 : -1; out[2] = 1 - 4 * Math.abs(u - 0.5);
        ph = (ph + f * STEP) % 1; if (ph < 0) ph += 1;
      };
    },
    SLEW: (n, inp, p, w, out) => { const a = inp(0), rise = inp(1), fall = inp(2), t = v => (v > 0 ? STEP / v : Infinity); let y = 0, first = !w(0) || (by.get(into.get(n.id + ':0').from) || {}).type === 'NUMBER'; return () => { const v = a(); if (first) { y = v; first = false; } y += Math.max(-t(fall()), Math.min(t(rise()), v - y)); out[0] = y; }; },
    SH: (n, inp, p, w, out) => { const a = inp(0), t = inp(1); let h = 0, was = 0; return () => { const g = t(); if (Number.isNaN(g)) h = NaN; else if (g > 0.5 && !(was > 0.5)) h = a(); was = g; out[0] = h; }; },
    FUNC: (n, inp, p, w, out) => {
      const trig = inp(0), rise = inp(1), fall = inp(2), mode = Math.round(p('mode')), bend = 2 ** (4 * p('shape')) - 1; let y = 0, st = 0, was = 0;
      return () => {
        const t = trig(); if (Number.isNaN(t) && mode !== 1) { out[0] = NaN; return; }
        const hi = t > 0.5; if (hi && !(was > 0.5)) st = 1; else if (mode === 1 && !st) st = 1; was = t;
        // (a step here is long beside the quickest rise: what is left of it goes to the fall)
        let left = STEP;
        if (st === 1) { if (mode === 2 && !hi) st = 2; else { const r = Math.max(0.0002, rise()), need = (1 - y) * r; if (need > left) { y += left / r; left = 0; } else { y = 1; left -= need; if (mode !== 2) st = 2; else left = 0; } } }
        if (st === 2 && left > 0) { y -= left / Math.max(0.0002, fall()); if (!(y > 0)) { y = 0; st = mode === 1 ? 1 : 0; } }
        out[0] = bend ? y * (1 + bend) / (1 + bend * y) : y;
      };
    },
    STEPS: (n, inp, p, w, out) => {
      const hz = inp(0), pulse = inp(1), reset = inp(2), most = inp(3), count = Math.round(p('stages')), once = p('once') >= 0.5, timing = p('timing'), play = [], v = [];
      for (let k = 1; k <= count; k++) { play.push(p('play' + k) >= 0.5); v.push(p('v' + k)); }
      const first = Math.max(0, play.indexOf(true)); let st = first, ph = 0, lp = 1, lr = 1, lost = false;
      const next = () => { for (let s = st + 1, end = Math.min(count, Math.max(1, Math.round(most()))); s < end; s++) if (play[s]) return s; return -1; };
      return () => {
        const pu = pulse(), rs = reset(), f = hz() * f0; if (Number.isNaN(pu + rs + f)) lost = true;
        if (lost) { out[0] = out[1] = NaN; return; }
        if (rs > 0.5 && !(lr > 0.5)) { st = first; ph = 0; } else if (pu > 0.5 && !(lp > 0.5)) { const s = next(); st = s < 0 ? first : s; ph = 0; }
        lp = pu; lr = rs; out[0] = st + ph; out[1] = v[st];
        ph += Math.max(0, f * STEP * (timing ? Math.pow(2, timing * v[st]) : 1));
        for (let guard = 0; ph >= 1 && guard < 16; guard++) { const s = next(); if (s < 0 && once) { ph = 0.999999; break; } ph -= 1; st = s < 0 ? first : s; }
      };
    },
    ROW: (n, inp, p, w, out) => { const a = inp(0), count = Math.round(p('stages')), v = Array.from({ length: count }, (_, k) => p('v' + (k + 1))); return () => { const x = a(), i = Math.max(0, Math.min(count - 1, Math.floor(x))); out[0] = Number.isNaN(x) ? NaN : v[i]; out[1] = Number.isNaN(x) ? NaN : v[i] + (v[(i + 1) % count] - v[i]) * (x - Math.floor(x)); }; },
    STAGE: (n, inp, p, w, out) => { const a = inp(0), s = Math.round(p('stage')); return () => { const x = a(), f = Math.floor(x); out[0] = Number.isNaN(x) ? NaN : s > 0 ? (f === s - 1 ? 1 : 0) : x - f < 0.5 ? 1 : 0; }; },
  };
  const outs = probes.map((_, i) => { const n = by.get('probe:' + i); return into.has(n.id + ':0') ? build(n) : null; });
  let steps = 0; const values = new Float64Array(probes.length).fill(NaN), top = new Float64Array(probes.length).fill(NaN);
  return { top, chance: probes.map((_, i) => chance('probe:' + i)), to(secs, gate = 1) {
    S.gate = gate; const want = Math.max(1, Math.floor(secs * RATE + 1e-6) + 1);
    if (want - steps > 20 * RATE) steps = want - 20 * RATE; // (a page left for minutes does not run them all)
    top.fill(-Infinity);
    for (; steps < want; steps++) { for (const s of run) s(); outs.forEach((o, i) => { if (o && o[0] > top[i]) top[i] = o[0]; }); }
    outs.forEach((o, i) => { values[i] = o ? o[0] : NaN; }); return values;
  } };
}
root.S88RackSignals = { reader };
})(typeof window !== 'undefined' ? window : globalThis);
