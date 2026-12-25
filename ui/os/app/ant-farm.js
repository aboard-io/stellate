// S88App.ants (docs/ANT-FARM.md). One score for the print, the engine
// and Keep. No transport in the vote.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88C: C } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const policies = ['stores', 'short', 'tea'];
const valid = n => Number.isInteger(n) && n >= 0 && n <= 65535;
const settings = (song, args = {}) => {
  const saved = song.labs?.ants;
  return {
    seed: args.seed ?? (valid(saved?.seed) ? saved.seed : 7),
    preset: args.preset ?? (policies.includes(saved?.preset) ? saved.preset : 'stores'),
  };
};

function nearest(pool, n) {
  return pool.reduce((a, b) => Math.abs(b-n) < Math.abs(a-n) ? b : a);
}

// One carrier. A held chord can send its other voices out on later beats.
function gather(pat, song, seed) {
  const scale = Array.from({ length: 128 }, (_, i) => i).filter(n => M.inScale(n, song));
  const groups = new Map();
  for (const q of pat.notes) {
    if (q.s >= pat.len) continue;
    if (!groups.has(q.s)) groups.set(q.s, []);
    groups.get(q.s).push(q);
  }
  const starts = [...groups.keys()].sort((a,b) => a-b);
  const line = [];
  let chord = false;
  for (const [i, s] of starts.entries()) {
    const row = groups.get(s).sort((a,b) => (b.v ?? 100)-(a.v ?? 100) || a.n-b.n);
    const span = (starts[i+1] ?? pat.len)-s;
    const stride = span >= 8 ? 4 : span;
    chord ||= row.length > 1;
    for (let j = 0; j < span; j += stride) {
      const held = row.filter(q => (q.l ?? 1) >= j+.01);
      if (!held.length || (j && held.length < 2)) break;
      const k = j ? (seed + i + j/stride - 1) % (held.length-1) + 1 : 0;
      const q = held[k];
      line.push(M.note({
        s: s+j, n: nearest(scale, q.n), l: Math.max(.01, Math.min((q.l ?? 1)-j, span-j)),
        v: q.v ?? 100, a: q.a ?? 0,
      }));
    }
  }
  return { line, chord };
}

function plan(pat, song, options = {}) {
  const { seed, preset } = settings(song, options);
  const { line, chord } = gather(pat, song, seed);
  if (!line.length) return null;
  const weights = new Map();
  for (const q of line) {
    const weight = q.v + (q.s % 4 ? 0 : 30) + q.a*30;
    weights.set(q.n, (weights.get(q.n) || 0) + weight);
  }
  const first = line[0].n;
  const rooms = [first, ...[...weights.keys()].filter(n => n !== first)
    .sort((a,b) => weights.get(b)-weights.get(a)).slice(0, 4)];
  let state = seed;
  function vote() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const limit = preset === 'short' ? 4 : 8;
  const span = pat.len >= 48 ? 16 : pat.len >= 16 ? 8 : Math.max(1, pat.len >> 1);
  const runs = Array.from({ length: Math.ceil(pat.len/span) }, (_, i) => ({
    id: i, notes: [], buried: [], cuts: [], score: 0,
  }));
  // Split the held voices before picking rests. Burying a crumb must
  // never lengthen the one before it.
  line.forEach((q,i) => { q.l = Math.min(q.l,(line[i+1]?.s ?? pat.len)-q.s); });
  let last = first;
  for (const q of line) {
    const run = runs[Math.floor(q.s/span)];
    const far = Math.abs(last-q.n) > limit;
    const between = rooms.filter(n => (last-n)*(q.n-n) < 0);
    const n = far && between.length ? nearest(between, (last+q.n)/2) : nearest(rooms, q.n);
    if (Math.abs(last-n) < Math.abs(last-q.n)) run.cuts.push(q.s);
    q.n = n;
    run.notes.push(q);
    last = n;
  }

  // The weakest offbeat in each stretch can go. Keep the head of the phrase.
  for (const run of runs) {
    const weakness = q => (q.s%4 ? 28 : 0) - q.v - 30*q.a + vote()*22;
    const ranked = run.notes.slice(1).map(q => ({ q, rank: weakness(q) }))
      .sort((a,b) => b.rank-a.rank);
    const count = preset === 'tea' ? Math.floor(run.notes.length/2)
      : Number(run.notes.length >= 3 && (ranked[0].rank > -65 || vote() < 0.4));
    for (const { q } of ranked.slice(0, count)) {
      run.notes.splice(run.notes.indexOf(q), 1);
      run.buried.push(q.s);
    }
    // On a sparse line there may be nothing to vote on. Send one smaller
    // helping along the same path, halfway to the next beat.
    if (!count && preset === 'stores' && run.notes.length <= 2) {
      const end = Math.min((run.id+1)*span,pat.len);
      const spaces = run.notes.filter((q,i) => (run.notes[i+1]?.s ?? end)-q.s >= 4);
      const q = spaces.length && spaces[(seed+run.id)%spaces.length];
      if (q) {
        const v = Math.max(1,Math.round(q.v*.72));
        const extra = M.note({ s:q.s+2, n:q.n, l:Math.min(q.l,2), v });
        q.l = Math.min(2,q.l);
        run.notes.splice(run.notes.indexOf(q)+1,0,extra);
      }
    }
    for (const [i, q] of run.notes.entries()) {
      const hop = i ? Math.abs(q.n-run.notes[i-1].n) : 0;
      run.score += 1 + q.v/100 + q.a - hop/12;
      q.l = Math.min(q.l, span-q.s%span);
    }
    run.score += new Set(run.notes.map(q => q.n)).size*2 + vote()*2;
  }

  // Award a return contract within each four phrases, never across the seam.
  const used = runs.slice();
  for (let i = 0; i < runs.length; i += 4) {
    const full = runs.slice(i, i+4).filter(r => (r.id+1)*span <= pat.len);
    if (full.length < 2) continue;
    const source = full.slice(0,-1).sort((a,b) => b.score-a.score)
      .find(r => r.notes.length >= 2);
    if (!source) continue;
    const later = full.filter(r => r.id > source.id);
    const target = later[Math.floor(vote()*later.length)];
    used[target.id] = source;
    if (preset === 'stores' && later.length > 1) {
      const extra = later.find(r => r !== target);
      used[extra.id] = source;
    }
  }

  const notes = [], buried = [], cuts = [], visits = new Map();
  const phrases = used.map((run, i) => {
    const offset = (i-run.id)*span;
    const pass = (visits.get(run.id) || 0)+1;
    visits.set(run.id, pass);
    for (const q of run.notes) {
      notes.push({ ...q, s: q.s+offset });
      if (run.cuts.includes(q.s)) cuts.push(q.s+offset);
    }
    buried.push(...run.buried.map(s => s+offset));
    return { pass, id: run.id };
  });
  notes.forEach((q,i) => { q.l = Math.min(q.l, (notes[i+1]?.s ?? pat.len)-q.s); });
  return { notes, len: pat.len, buried, cuts, chord, phrases, span, seed, preset };
}

function usable(track, p) {
  const pat = track?.patterns?.[p];
  return !!pat && [0,1].includes(track.mode) && !pat.subs?.length
    && !pat.mangles?.some(m => m.on !== 0) && pat.notes.some(q => q.s < pat.len);
}
function target(c, a) {
  const t = a.t === undefined ? c.t : a.t;
  const tr = c.s.tracks[t];
  const p = a.p === undefined ? (t === c.t ? c.p : tr?.cur ?? 0) : a.p;
  return { t, p, tr, pat: tr?.patterns?.[p] };
}
function problem(c, a) {
  if (a.seed !== undefined && !valid(a.seed)) return msg('ants-invalid');
  if (a.preset !== undefined && !policies.includes(a.preset)) return msg('ants-invalid');
  return '';
}
function keepError(c, a) {
  const { t, p, tr } = target(c, a);
  if (!Number.isInteger(t) || !Number.isInteger(p) || !usable(tr, p))
    return msg('ants-empty');
  return problem(c, a);
}
function write(t, p, pat, route) {
  const result = { ...pat, notes: route.notes };
  delete result.shaped;
  return O.set(['tracks', t, 'patterns', p], result);
}

// Only the open pane can audition. An edit or Undo replaces the source
// object and retires its plan, even if the new pattern has the same name.
let preview;
function listen(t, p, pat, route) {
  preview = route ? { t, p, pat, route } : null;
  M.commit?.();
}
M.previewPattern = song => {
  if (!preview) return song;
  const { t, p, pat, route } = preview;
  if (song.tracks[t]?.patterns[p] !== pat) return song;
  return O.apply(song, write(t, p, pat, route));
};
Object.assign(A, { ants: { settings, policies, plan, usable, listen } });

const args = { seed: 'int?', preset: 'str?' };
C.defs('ants', [
  { id: 'ants.plan', args, writes: ['labs'], icon: 'noteRepeat',
    label: () => msg('ants-plan'), tip: () => msg('ants-plan-help'),
    when: (c,a) => !problem(c,a), whyNot: problem,
    gen: (c,r) => ({ seed: Math.floor(r()*65536) }),
    run(c,a) {
      const next = settings(c.s, a);
      if (a.seed == null && a.preset == null) next.seed = (next.seed+1)%65536;
      return [O.get(c.s, ['labs']) ? O.set(['labs','ants'], next) : O.set(['labs'], { ants: next })];
    } },
  { id: 'ants.keep', args: { t: 'int?', p: 'int?', ...args },
    writes: ['tracks.*.patterns'], icon: 'noteRepeat',
    label: () => msg('ants-keep'), tip: () => msg('ants-keep-help'),
    when: (c,a) => !keepError(c,a), whyNot: keepError,
    gen(c) {
      const t = c.s.tracks.findIndex(tr => usable(tr, tr.cur ?? 0));
      return t < 0 ? null : { t, p: c.s.tracks[t].cur ?? 0 };
    },
    run(c,a) {
      const { t, p, pat } = target(c,a);
      const ops = [write(t, p, pat, plan(pat, c.s, a))];
      return c.t === t && c.p === p ? A.selectAfterEdit(c, ops, []) : ops;
    } },
]);
})();
