// The notes that a pattern plays, step by step, as the engine has them: Mangles.cpp (buildBar, rulePass, ruleBits),
// Model.cpp (rulesFor) and Song3.cpp (laneValue) written again here. The tests of clips (cells-fuzz.test.mjs) hold the
// program against it, and cells.test.mjs holds it against the engine itself. It knows nothing of ui/os/doc/cells.js.
import { createRequire } from 'node:module';
const { hash32 } = createRequire(import.meta.url)('../ui/os/music/automata.js');
export const mod = (a, n) => ((a % n) + n) % n;
const f = Math.fround, sum = l => l.reduce((a, b) => a + b, 0);
/** a throw of the dice, 0 to 1, as Mangles.h has it */
const chance = (a, b, c, d) => f((hash32(a, b, c, d) >>> 8) / 16777216);
const inside = (u, q) => q.s >= u.s && q.s < u.s + u.len && q.n >= u.lo && q.n <= u.hi;
const chain = u => u.vars.flatMap((v, i) => Array(v.rep || 1).fill(i));
/** the variant of a SUB on a time round, and how many times that one has played before */
export const variant = (u, n) => { const l = chain(u); return u.type === 'LIFE' || l.length < 2 ? u.sel || 0 : l[mod(n, l.length)]; };
function visits(u, v, n) {
  if (u.vars.length < 2) return n;
  const l = chain(u), k = mod(n, l.length);
  return Math.floor(n / l.length) * (u.vars[v].rep || 1) + l.slice(0, k).filter(x => x === v).length;
}
/** the lines and groups of a variant's notes, in the order that they are decided in. null: it has none */
function rules(notes, groups = []) {
  const l = notes.map((q, i) => ({ q, i })).filter(x => x.q.id > 0 || x.q.group > 0 || x.q.lines?.length), at = x => x.q.s + (x.q.o || 0) / 100;
  if (!l.length) return null;
  const lines = l.map((x, i) => (x.q.lines || []).filter(y => y.from > 0).flatMap(y => l.flatMap((z, k) => (z.q.id === y.from ? [{ from: k, rests: y.when === 'RESTS', stops: y.then === 'STOP', before: k === i || at(z) > at(x) + 1e-6 }] : []))));
  const order = [];
  while (order.length < l.length) {
    const left = l.map((_, i) => i).filter(i => !order.includes(i)), first = c => c.reduce((a, b) => (at(l[b]) < at(l[a]) - 1e-6 ? b : a), c[0]);
    const can = left.filter(i => lines[i].every(y => y.before || order.includes(y.from))), next = first(can.length ? can : left);
    if (!can.length) for (const y of lines[next]) if (!order.includes(y.from)) y.before = true;
    order.push(next);
  }
  const list = order.map(i => ({ ...l[i], lines: lines[i].map(y => ({ ...y, from: order.indexOf(y.from) })) }));
  const sets = Array.from({ length: 8 }, (_, g) => ({ how: groups[g]?.how || 'RANDOM', n: groups[g]?.n || 1, notes: list.flatMap((x, i) => (x.q.group === g + 1 ? [i] : [])).sort((a, b) => (list[a].q.place || 0) - (list[b].q.place || 0) || a - b) }));
  return { list, sets, back: list.some(x => x.lines.some(y => y.before)) };
}
/** one time round of them: which play */
function pass(R, seed, who, n, start, visit, before) {
  const picked = new Set(), now = [];
  R.sets.forEach((G, g) => {
    const size = G.notes.length, many = Math.min(G.n, size);
    for (let k = 0; k < many; ++k) {
      if (G.how === 'RANDOM') {
        const left = G.notes.filter(m => !picked.has(m)), all = f(sum(left.map(m => R.list[m].q.p ?? 100)));
        if (all <= 0) return;
        let x = f(chance(seed, who + g + 1, start, 0x5B00 + k) * all), last = -1;
        for (const m of left) { const p = R.list[m].q.p ?? 100; if (p <= 0) continue; last = m; x = f(x - p); if (x < 0) break; }
        picked.add(last);
      } else {
        const turn = visit * many + k, o = G.notes.map((_, i) => i);
        if (G.how === 'SHUFFLE') for (let q = size - 1; q > 0; --q) { const j = hash32(seed, who + g + 1, Math.floor(turn / size), 0x5C00 + q) % (q + 1); [o[q], o[j]] = [o[j], o[q]]; }
        picked.add(G.notes[o[mod(turn, size)]]);
      }
    }
  });
  R.list.forEach(({ q, lines }, i) => {
    now[i] = false;
    if (q.c >= 1 && q.c <= 3 && mod(n, q.c + 1)) return;
    const hit = lines.filter(y => !!(y.before ? before : now)[y.from] !== y.rests), p = q.p ?? 100;
    const plays = q.group > 0 ? picked.has(i) : p >= 100 || f(chance(seed, who, start, 0x5D000 + i) * 100) < p;
    now[i] = !hit.some(y => y.stops) && (hit.length > 0 || plays);
  });
  return now;
}
/** The notes of a pattern on its steps a to b, going round for ever: [{ x, q, id, quiet }]. id: which note it is of those written.
 * quiet: the dice, or the notes linked to it, have it rest. plays: the times it went round before, which only LIFE counts.
 * die: where the dice see it: track, pattern, and the step of the song that its step 0 is on */
export function played(s, t, pat, a, b, { plays = 0, die }, life) {
  const out = [], drum = s.tracks[t].mode === 3, subs = pat.subs || [], own = drum && pat.padSteps || [], each = q => own[q.n] || pat.len, spb = STEPS[s.tracks[t].div ?? 1];
  const mine = pat.notes.map((q, i) => ({ q, id: 'n' + i })).filter(x => x.q.s < each(x.q)), whose = subs.map((u, k) => u.vars.map((v, i) => (i === (u.sel || 0) ? mine.filter(x => inside(u, x.q)) : v.notes.map((q, j) => ({ q: { ...q, s: q.s + u.s, n: q.n + u.lo }, id: k + '/' + i + '/' + j })).filter(x => inside(u, x.q)))));
  const linked = subs.map((u, k) => (u.type === 'LINKS' ? u.vars.map((v, i) => rules(whose[k][i].map(x => x.q), v.groups)) : null));
  const seed = s.seed ?? 1;
  for (let n = Math.floor(a / pat.len); n * pat.len < b; ++n) {
    const now = subs.map(u => variant(u, n)), swapped = subs.map((u, k) => now[k] !== (u.sel || 0));
    const all = [...mine.map((x, i) => ({ ...x, i })).filter(x => !subs.some((u, k) => swapped[k] && inside(u, x.q))), ...subs.flatMap((u, k) => (swapped[k] ? whose[k][now[k]] : [])).map((x, i) => ({ ...x, i: mine.length + i }))];
    const ruled = new Map();
    subs.forEach((u, k) => {
      const R = linked[k]?.[now[k]], v = now[k];
      if (!R) return;
      const who = die.t * 977 + die.p * 131072 + (k * 16 + v) * 64, at = q => die.zero + q * pat.len, one = (q, before) => pass(R, seed, who, q, at(q), visits(u, v, q), before);
      let before = [];
      if (R.back) { const l = []; for (let q = n - 1; l.length < 16 && (n < 0 ? q > n - 300 : q >= 0); --q) if (variant(u, q) === v) l.unshift(q); for (const q of l) before = one(q, before); }
      const plays = one(n, before);
      R.list.forEach((x, i) => ruled.set(whose[k][v][x.i].id, plays[i]));
    });
    if (life) subs.forEach(u => { if (u.type === 'LIFE') all.push(...life(u, plays + n).map(q => ({ q, id: 'life' }))); });
    for (const { q, id, i } of all) if (q.s < each(q)) for (let x = n * pat.len + mod(q.s - n * pat.len, each(q)); x < (n + 1) * pat.len; x += each(q)) {
      if (x < a || x >= b) continue;
      const sometimes = q.c >= 1 && q.c <= 3, at = die.zero + x;
      if (!ruled.has(id) && sometimes && mod(Math.floor(x / each(q)), q.c + 1)) continue;
      const quiet = ruled.has(id) ? !ruled.get(id) : (q.p ?? 100) < 100 && f(chance(seed, die.t * 977 + die.p, Math.floor(at / spb) * 64 + mod(at, spb), i) * 100) >= q.p;
      out.push({ x, q: { ...q, ...sometimes ? { c: 0 } : {} }, id, quiet });
    }
  }
  return out;
}
/** a lane's value on a step, -1 none */
export function laneValue(l, len, x) {
  const n = l.steps || len, turn = Math.floor(x / n), v = i => l.vals[i] ?? -1;
  if (l.play === 'ONCE' && turn > 0) { for (let i = n - 1; i >= 0; --i) if (v(i) >= 0) return v(i); return -1; }
  return v(l.play === 'PINGPONG' && mod(turn, 2) ? n - 1 - mod(x, n) : mod(x, n));
}

// ----------------------------------------------------------------------- the clips of a song, each a stretch of time over such notes
// A clip: { from, to } in steps of its track, pat its music, at the step of that it starts with, plays and die as above, stop where
// its notes are cut, mute the pads that are silent from a step on, hand and drawn the steps that were changed by hand
export const STEPS = [8, 16, 32, 12, 24]; // (the steps of a bar for each division)
const w = () => globalThis.window, padOf = (s, t, n) => w().S88.padOf(s.tracks[t], n), seen = (list, x) => list.findLast(q => q[0] <= x) || list[0];
const life = (s, t) => (u, n) => w().S88SubTypes.of(u).notes(s, s.tracks[t].mode === 3, u, n);
/** the notes of a clip: as the engine has those of its pattern, but where a step was changed by hand, and not a pad that is mute there */
export function events(s, t, c) {
  const a = c.at, b = a + c.to - c.from, l = played(s, t, c.pat, a, b, c, life(s, t)).filter(h => !h.quiet && !c.hand?.[h.x]);
  for (const x in c.hand || {}) if (+x >= a && +x < b) l.push(...c.hand[x].map((q, i) => ({ x: +x, q, id: 'hand' + i })));
  return s.tracks[t].mode === 3 ? l.filter(h => !(seen(c.mute, h.x)[1] >> padOf(s, t, h.q.n) & 1)) : l;
}
/** a note in full, without what is only said where it is not the usual, and what only its SUB needs */
const USUAL = { p: 100, c: 0, r: 1, o: 0, g: 0, a: 0, f: 0, j: 0 };
export const full = q => Object.keys(q).filter(k => q[k] !== undefined && q[k] !== USUAL[k] && !['s', 'p', 'id', 'lines', 'group', 'place'].includes(k)).sort().map(k => k + (k === 'l' ? +q.l.toFixed(4) : typeof q[k] === 'object' ? JSON.stringify(q[k]) : q[k])).join(',');
export const hear = (s, t, c) => events(s, t, c).map(({ x, q }) => x - c.at + c.from + ' ' + full(c.stop != null && x + q.l > c.stop ? { ...q, l: c.stop - x } : q));
export const laneName = l => [l.dst, l.on === 0 ? 'off' : 'on', l.shape || 'STEP', l.intensity ?? 50].join(' ');
const lanesAt = (c, x) => [...new Set([...(c.pat.lanes || []).map(laneName), ...Object.keys(c.drawn?.[x] || {})])].map(k => { const l = (c.pat.lanes || []).find(q => laneName(q) === k); return [k, c.drawn?.[x]?.[k] ?? laneValue(l, c.pat.len, x)]; }).filter(q => q[1] >= 0);
export const barsOf = x => x.bars * (x.repeat || 1), songBars = s => sum(s.sections.map(barsOf));
export const sceneAt = (s, k) => s.scenes.find(q => q.id === s.sections[k].scene), patAt = (s, t, k) => sceneAt(s, k).pats[t] ?? -1;
/** what each part of a song has a track play, and how it is put on the line of time: every pattern as if it were a clip */
export function parts(s, t) {
  const tr = s.tracks[t], spb = STEPS[tr.div ?? 1], times = {}, out = [];
  let from = 0;
  s.sections.forEach((x, k) => {
    const to = from + barsOf(x) * spb, p = patAt(s, t, k), pat = tr.patterns[p], at = tr.clock === 'FREE' ? from : 0;
    if (pat) { out.push({ from, to, k, p, pat, at, plays: tr.clock === 'FREE' ? 0 : times[p] || 0, die: { t, p, zero: from - at }, mute: [[at, sceneAt(s, k).padMute?.[t] || 0]], own: t + ' ' + p, name: pat.name }); times[p] = (times[p] || 0) + Math.ceil((to - from) / pat.len); }
    from = to;
  });
  return out;
}
/** what the lanes of clips do */
export const moved = clips => clips.flatMap(c => Array.from({ length: c.to - c.from }, (_, i) => lanesAt(c, c.at + i).map(([k, v]) => c.from + i + ' ' + k + ' = ' + v)).flat());
/** the transitions and the sound changes of a song, where they are on the line of time */
export const signs = s => { let at = 0; return s.sections.flatMap(x => {
  const from = at, size = 16 * barsOf(x), { beat, ...tx } = x.transition || {}, long = Math.min(size, tx.beats ? tx.beats * 4 : [4, 8, 16, 32, 64, 128][w().S88.REMIX_LENGTHS.indexOf(tx.length)] || 16);
  at += size;
  return [...x.pc?.some(v => v >= 0) ? [from + ' sounds ' + x.pc] : [], ...x.transition ? [at - long - (beat != null ? Math.max(0, size - 4 * beat - long) : 0) + ' for ' + long + ' ' + JSON.stringify(tx)] : []];
}); };
