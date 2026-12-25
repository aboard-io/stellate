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

// A load has one departure time. Its strongest voice chooses the tunnel.
function gather(pat, scale) {
  const rows = new Map();
  for (const q of pat.notes) {
    if (q.s >= pat.len) continue;
    if (!rows.has(q.s)) rows.set(q.s, []);
    rows.get(q.s).push({ ...q,n:nearest(scale,q.n) });
  }
  return [...rows.values()].map(voices => {
    const lead = voices.reduce((a,b) => (a.v ?? 100) >= (b.v ?? 100) ? a : b);
    const l = Math.max(...voices.map(q => q.l ?? 1));
    return { s:lead.s,n:lead.n,v:lead.v ?? 100,a:lead.a ?? 0,l,voices };
  }).sort((a,b) => a.s-b.s);
}

// Move every voice the same number of scale degrees, without folding
// voices together at the ends of the keyboard.
function carry(load, scale, n, s = load.s) {
  const shift = scale.indexOf(n)-scale.indexOf(load.n);
  const keys = load.voices.map(q => scale[scale.indexOf(q.n)+shift]);
  const fits = keys.every(k => k != null);
  const voices = load.voices.map((q,i) => ({ ...q,s,n:fits ? keys[i] : q.n }));
  return { ...load,s,n:fits ? n : load.n,voices };
}

function grid(song,div) {
  const { num = 4,den = 4 } = song.meter || {};
  const beat = 16/(den || 4)/(M._internal.DIV_STEPS[div] || 1);
  // On a coarse grid a bar can end between steps. Wait for a whole step.
  let span = beat*(num || 4);
  while (!Number.isInteger(span)) span *= 2;
  return { beat,span };
}

function lanesOf(pat, origins) {
  return (pat.lanes || []).map(lane => {
    // A lane with its own cycle runs independently of the pattern.
    if (lane.steps && lane.steps !== pat.len) return lane;
    const vals = lane.vals.map((v,i) => {
      const s = origins[i];
      if (s == null || s === i) return v;
      if (lane.vals[s] !== -1 || origins[i-1] === s-1) return lane.vals[s] ?? v;
      // A hold at the join needs the value from the old approach.
      return lane.vals.slice(0,s).findLast(x => x !== -1) ?? -1;
    });
    return { ...lane,vals };
  });
}

const slides = q => q?.voices.some(v => v.g);
const ends = q => q.s+q.l;
function helping(q,scale,n,s) {
  const extra = carry(q,scale,n,s);
  extra.echo = q.s;
  extra.cut = false;
  for (const v of extra.voices) v.v = Math.max(1,Math.round((v.v ?? 100)*.72));
  extra.v = Math.max(...extra.voices.map(v => v.v));
  return extra;
}

// Keep the pickup, turn the middle by a scale step and land on the tonic.
// A new chamber can take the place of one lost with the old ending.
function answer(runs,{ target,span,scale,home,seed,preset,beat }) {
  const free = i => {
    const seam = i*span;
    return !slides(runs[i]?.loads[0]) && !runs.some(r =>
      r.loads.some(q => q.s < seam && ends(q) > seam));
  };
  if (target < 1 || !free(target) || !free(target+1)) return;
  const source = runs.slice(0,target)
    .filter(r => r.loads.length >= 2 && free(r.id) && free(r.id+1))
    .sort((a,b) => b.score-a.score)[0];
  if (!source) return;
  const rooms = new Set([home]);
  for (const run of runs) if (run.id !== target)
    for (const q of run.loads) rooms.add(q.n);
  const fits = n => n != null && (rooms.has(n) || rooms.size < 5);
  const offset = (target-source.id)*span;
  const dir = seed%2 ? 1 : -1;
  const loads = [];
  for (const [i,q] of source.loads.entries()) {
    let n = q.n;
    if (i === source.loads.length-1) n = home;
    else if (i >= (source.loads.length > 3 ? 2 : 1)) {
      const k = scale.indexOf(q.n);
      const choices = [scale[k+dir],scale[k-dir]].filter(fits);
      n = choices.find(x => x !== loads.at(-1).n) ?? choices[0] ?? q.n;
    }
    const moved = carry(q,scale,n,q.s+offset);
    loads.push(moved);
    rooms.add(moved.n);
  }
  const buried = source.buried.map(s => s+offset);
  const from = loads.at(-2), to = loads.at(-1);
  if (preset === 'stores' && from.voices.length === 1 && !slides(from) && !slides(to)) {
    const between = scale.filter(n => (from.n-n)*(to.n-n) < 0 && fits(n));
    const s = Math.ceil(ends(from)/beat)*beat;
    if (between.length && Number.isInteger(s) && s < to.s && !buried.includes(s)) {
      const n = nearest(between,(from.n+to.n)/2);
      const passing = helping(from,scale,n,s);
      passing.l = passing.voices[0].l = Math.min(to.s-s,Math.ceil(beat/2));
      passing.echo = from.echo ?? from.s-offset;
      loads.splice(-1,0,passing);
    }
  }
  if (loads.some((q,i) => q.n !== source.loads[i]?.n))
    runs[target] = { ...source,pass:2,loads,buried };
}

function plan(pat, song, options = {}) {
  const { seed,preset } = settings(song, options);
  const tr = song.tracks?.[options.t] ?? song.tracks?.find(t => t.patterns.includes(pat));
  const { beat,span } = grid(song,options.div ?? tr?.div);
  const scale = Array.from({ length:128 },(_,i) => i).filter(n => M.inScale(n,song));
  const line = gather(pat,scale);
  if (!line.length) return null;
  let state = seed;
  function vote() {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    return state/4294967296;
  }
  const first = line[0].n;
  const roots = scale.filter(n => n%12 === song.key);
  const home = roots.length ? nearest(roots,first) : first;
  const weights = new Map();
  for (const q of line) {
    const weight = q.v + (q.s%beat ? 0 : 30) + q.a*30;
    weights.set(q.n,(weights.get(q.n) || 0)+weight);
  }
  // Prefer an opening pitch to an equally useful pitch in the bar we may replace.
  const opening = new Set(line.filter(q => q.s < span).map(q => q.n));
  const rank = n => weights.get(n) + (opening.has(n) ? 32 : 0);
  const ranked = [...weights.keys()].sort((a,b) => rank(b)-rank(a));
  const rooms = [...new Set([first,home,...ranked])].slice(0,5);
  const runs = Array.from({ length:Math.ceil(pat.len/span) },(_,id) => ({
    id, loads:[], buried:[], score:0, pass:1,
  }));
  const limit = preset === 'short' ? 4 : 8;
  let last = first;
  for (const q of line) {
    const run = runs[Math.floor(q.s/span)];
    const far = Math.abs(last-q.n) > limit;
    const between = rooms.filter(n => (last-n)*(q.n-n) < 0);
    const n = far && between.length ? nearest(between,(last+q.n)/2) : nearest(rooms,q.n);
    const load = carry(q,scale,n);
    load.cut = Math.abs(last-load.n) < Math.abs(last-q.n);
    run.loads.push(load);
    last = load.n;
  }

  const half = Math.ceil(beat/2);
  for (const run of runs) {
    const row = run.loads;
    const following = i => row[i+1] ?? runs[run.id+1]?.loads[0];
    // Never break the approach to a slide or bury part of a plank.
    const weak = row.filter((q,i) => i && q.voices.length === 1 &&
      !slides(q) && !slides(following(i)) && ends(q) <= (run.id+1)*span)
      .map(q => ({ q,rank:(q.s%beat ? 28 : 0)-q.v-30*q.a+vote()*22 }))
      .sort((a,b) => b.rank-a.rank);
    const count = preset === 'tea' ? Math.floor(row.length/2)
      : Number(row.length >= 3 && weak.length && (weak[0].rank > -65 || vote() < .4));
    for (const { q } of weak.slice(0,count)) {
      row.splice(row.indexOf(q),1);
      run.buried.push(q.s);
    }
    if (!count && preset === 'stores' && row.length <= 4) {
      const end = Math.min((run.id+1)*span,pat.len);
      const spaces = row.filter((q,i) => !slides(following(i)) && !slides(q)
        && ends(q) <= q.s+half && ends(q)+half <= (row[i+1]?.s ?? end)
        && (row[i+1]?.s ?? end)-q.s >= beat);
      const q = spaces.length && spaces[(seed+run.id)%spaces.length];
      if (q) {
        const extra = helping(q,scale,q.n,q.s+half);
        row.splice(row.indexOf(q)+1,0,extra);
      }
    }
    for (const [i,q] of row.entries()) {
      const hop = i ? Math.abs(q.n-row[i-1].n) : 0;
      run.score += 1 + q.v/100 + q.a - hop/12;
    }
    run.score += new Set(row.map(q => q.n)).size*2 + vote()*2;
  }

  const target = Math.floor(pat.len/span)-1;
  answer(runs,{ target,span,scale,home,seed,preset,beat });
  const origins = Array.from({ length:pat.len },(_,s) => {
    const i = Math.floor(s/span);
    return s+(runs[i].id-i)*span;
  });
  const loads = runs.flatMap(r => r.loads);
  for (const q of loads) if (q.echo != null) origins[q.s] = q.echo;
  const notes = loads.flatMap(q => q.voices);
  const lanes = lanesOf(pat,origins);
  const phrases = runs.map(({ id,pass }) => ({ id,pass }));
  const cuts = loads.filter(q => q.cut).map(q => q.s);
  const buried = runs.flatMap(r => r.buried);
  const chord = loads.some(q => q.voices.length > 1);
  return { notes,loads,lanes,len:pat.len,buried,cuts,chord,phrases,span,seed,preset };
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
  const result = { ...pat, notes:route.notes, lanes:route.lanes };
  delete result.shaped;
  return O.set(['tracks', t, 'patterns', p], result);
}

// Only the open pane can audition. An edit or Undo replaces the source
// object and retires its plan, even if the new pattern has the same name.
let preview;
function tuning(song,t) {
  const { key,scale,meter } = song;
  return [key,scale,meter?.num,meter?.den,song.tracks[t]?.div].join('/');
}
function listen(t, p, pat, route) {
  const recording = M.transport?.rec || M.rec || M.audioRec?.state
    || ['ARMED','REC'].includes(M.tapeTable?.state) || M.tapeTable?.dub
    || M.looper?.loops.some(l => ['REC','DUB'].includes(l.state) || l.pend === 'REC');
  preview = route && !recording && !globalThis.document?.hidden
    ? { t,p,pat,route, tuning:tuning(M.song,t) } : null;
  M.commit?.();
}
M.previewing = () => !!preview;
M.stopPreview = () => { if (preview) listen(); };
M.previewPattern = song => {
  if (!preview) return song;
  const { t,p,pat,route } = preview;
  if (song.tracks[t]?.patterns[p] !== pat || tuning(song,t) !== preview.tuning)
    return song;
  return O.apply(song, write(t, p, pat, route));
};
window.S88Doc.listeners.push((why,ops) => {
  if (!preview) return;
  const { t,p,pat } = preview;
  if (why === 'load' || ops.some(op => !op.path.length)
      || M.song.tracks[t]?.patterns[p] !== pat) M.stopPreview();
});
Object.assign(A, { ants: { settings, policies, plan, usable, listen, tuning } });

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
      const ops = [write(t, p, pat, plan(pat, c.s, { ...a,t }))];
      return c.t === t && c.p === p ? A.selectAfterEdit(c, ops, []) : ops;
    } },
]);
})();
