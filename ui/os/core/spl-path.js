// An effect's signal path, read from its script (docs/STELLATE88.md 74.3): S88Path.graph(read) turns what S88Effect.read
// made of an effect into boxes and wires, and S88Path.layout(graph, w) places them in a column W wide. A box is a line
// the sound goes through. A line that only works out a setting has no box: its knobs are marked on the boxes it reaches.
// The DESIGN page draws it.
'use strict';
(function () {
  // What a call says on its box when it is the line's work, the first of these found; the rest is arithmetic.
  const FILTER = ['lowpass', 'highpass', 'bandpass', 'allpass', 'lowpassWhen', 'highpassWhen', 'bandpassWhen', 'allpassWhen', 'svfLow', 'svfBand', 'svfHigh', 'svfNotch', 'lag'];
  const DELAY = ['feedbackDelay', 'delaySamples', 'tap', 'tapSamples', 'cubicTap', 'blockTap', 'write'];
  const SOURCE = ['noise', 'noiseHz', 'noiseBlock', 'phaseHz', 'phaseFrom', 'phaseStep', 'blockPhaseHz', 'syncPhase', 'beatPhase', 'songPhase', 'blockPhase', 'beatCycle', 'tickHz', 'drawn'];
  const LEVEL = ['follow', 'peakHold', 'sampleHold', 'levelled', 'bandLevels'];
  const BANDS = ['bands', 'keyBands', 'rotateBands', 'multiplyBands', 'mixBands', 'bandState', 'sawPair'];
  const SHAPE = ['saturate', 'cubicSat', 'softClip', 'waveFold', 'softLimit', 'clamp', 'sinTurns', 'cosTurns', 'fastSinTurns', 'round', 'floor', 'sign', 'sqrt', 'pow', 'abs', 'max', 'min', 'mono'];
  /** @type {[string, string[]][]} */
  const WORK = [['filter', FILTER], ['delay', DELAY], ['source', SOURCE], ['level', LEVEL], ['bands', BANDS], ['shape', SHAPE]];
  /** @type {Map<string, {kind: string, order: number}>} */
  const work = new Map();
  for (const [kind, names] of WORK) for (const f of names) work.set(f, { kind, order: work.size });
  // calls whose value changes on its own, whatever is given to them
  const LIVE = new Set([...DELAY, ...SOURCE, ...LEVEL, ...BANDS]);
  // calls on the whole sound, on a line of their own: lowpass(900, 0.7)
  const WHOLE = new Set(['lowpass', 'highpass', 'bandpass', 'allpass', 'softClip', 'waveFold', 'mono']);
  const IN = new Set(['left', 'right', 'delayedLeft', 'delayedRight']), SIDE = 'inputB';

  /**
   * @typedef {{ k: string, f?: string, n?: string, o?: string, v?: number, a?: AstExpr, b?: AstExpr, c?: AstExpr, args?: AstExpr[], items?: AstExpr[], yes?: AstExpr, no?: AstExpr, path?: AstExpr, if?: AstExpr }} AstExpr
   * @typedef {{ k: string, line: number, n?: string, v?: string, e?: AstExpr, yes?: AstStmt[], no?: AstStmt[], body?: AstStmt[] }} AstStmt
   * @typedef {{ body: AstStmt[] }} AstDef
   */
  /** @param {unknown} v @returns {v is AstExpr} */
  const isExpr = v => !!v && typeof v === 'object' && typeof Reflect.get(v, 'k') === 'string';
  /** @param {unknown} v @returns {v is AstStmt} */
  const isStmt = v => !!v && typeof v === 'object' && typeof Reflect.get(v, 'k') === 'string' && typeof Reflect.get(v, 'line') === 'number';
  /** @param {unknown} v @returns {AstStmt[]} */
  const stmtList = v => (Array.isArray(v) ? v.filter(isStmt) : []);

  const EXPR_KEYS = ['a', 'b', 'c', 'args', 'items', 'yes', 'no', 'path', 'if'];
  /** each part of an expression, itself first @param {unknown} e @param {(e: AstExpr) => void} f */
  function each(e, f) {
    if (!e || typeof e !== 'object') return;
    if (Array.isArray(e)) { for (const x of e) each(x, f); return; }
    if (isExpr(e)) f(e);
    for (const key of EXPR_KEYS) { const sub = Reflect.get(e, key); if (sub) each(sub, f); }
  }

  /** @param {S88EffectRead} read @returns {PathGraph} */
  function graph(read) {
    const { at } = read.tree, lineOf = (/** @type {number} */ k) => at[k - 1] || 0;
    const body = stmtList(read.tree.body);
    /** @type {Map<string, AstDef>} */
    const defs = new Map();
    /** @type {unknown} */
    const rawDefs = read.tree.defs;
    if (rawDefs && typeof rawDefs === 'object') {
      for (const k of Object.keys(rawDefs)) {
        const d = Reflect.get(rawDefs, k);
        if (d && typeof d === 'object') defs.set(k, { body: stmtList(Reflect.get(d, 'body')) });
      }
    }
    /** @type {PathBox[]} */
    const boxes = [];
    /** @type {PathWire[]} */
    const wires = [];
    /** @type {PathGroup[]} */
    const groups = [];
    /** @typedef {{ from: Set<number>, knobs: Set<string>, live: boolean }} Now */
    /** @type {Map<string, Now>} */
    let env = new Map();
    const knobs = new Set(read.knobs), lines = new Set(read.lines.map(l => l[0])), states = new Set(read.states.map(s => s[0]));
    /** @type {{ name: string, box: number }[]} */
    const early = []; // (a state read before the line that sets it: last sample's)
    /** @type {Map<string, number[]>} */
    const writes = new Map(), taps = new Map(), sets = new Map();
    const push = (/** @type {Map<string, number[]>} */ m, /** @type {string} */ k, /** @type {number} */ v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    const add = (/** @type {Partial<PathBox>} */ b) => { boxes.push({ id: boxes.length, line: 0, name: '', op: '', kind: 'sum', knobs: [], keeps: false, group: -1, ...b }); return boxes.length - 1; };
    const wire = (/** @type {number} */ from, /** @type {number} */ to, back = false) => { if (from !== to && !wires.some(w => w.from === from && w.to === to)) wires.push({ from, to, back }); };
    // a function that keeps something, or listens to the input itself
    const keeps = (/** @type {AstDef} */ d) => {
      let is = false;
      const see = (/** @type {AstStmt[]} */ list) => {
        for (const s of list) {
          each(s.e, e => { if (e.k === 'call' && e.f && (e.f === 'state_' || e.f === 'line_' || LIVE.has(e.f)) || e.k === 'var' && e.n && IN.has(e.n)) is = true; });
          if (s.body) see(s.body); if (s.yes) see(s.yes); if (s.no) see(s.no);
        }
      };
      see(d.body); return is;
    };
    /** @type {Set<string>} */
    const kept = new Set();
    for (const [f, d] of defs) if (keeps(d)) kept.add(f);
    const input = add({ name: 'IN', kind: 'end' });
    let side = -1;
    for (const n of IN) env.set(n, { from: new Set([input]), knobs: new Set(), live: true });

    let group = -1;
    /** @type {{ from: Set<number>, knobs: Set<string> }[]} */
    const asked = []; // (the IFs a line is inside)

    /** what an expression reads @param {unknown} e @param {string} [self] the name the line sets */
    function reads(e, self) {
      /** @type {Now & { early: Set<string>, taps: Set<string>, self: boolean }} */
      const r = { from: new Set(), knobs: new Set(), live: false, early: new Set(), taps: new Set(), self: false };
      each(e, x => {
        if (x.k === 'call' || x.k === 'fn') {
          if (x.f && (LIVE.has(x.f) || kept.has(x.f))) r.live = true;
          const l = x.args?.[0];
          if (l?.k === 'var' && l.n && lines.has(l.n) && x.f !== 'write') r.taps.add(l.n);
          return;
        }
        if (x.k !== 'var' || !x.n) return;
        if (knobs.has(x.n)) { r.knobs.add(x.n); return; }
        if (x.n === SIDE) { if (side < 0) side = add({ name: 'IN B', kind: 'end' }); r.from.add(side); r.live = true; return; }
        const v = env.get(x.n);
        if (v) { for (const f of v.from) r.from.add(f); for (const k of v.knobs) r.knobs.add(k); r.live = r.live || v.live; }
        else if (states.has(x.n)) { r.live = true; if (x.n === self) r.self = true; else r.early.add(x.n); }
      });
      return r;
    }
    /** what a line does, for its box @param {AstExpr | undefined} e */
    function does(e) {
      /** @type {{ best: { f: string, kind: string, order: number } | null }} */
      const pick = { best: null };
      each(e, x => {
        if ((x.k !== 'call' && x.k !== 'fn') || !x.f) return;
        const w = defs.has(x.f) ? { kind: 'own', order: -1 } : work.get(x.f);
        // (a function of settings alone is no part of the path)
        if (!w || (pick.best && pick.best.order <= w.order) || !(LIVE.has(x.f) || reads(x).live)) return;
        pick.best = { f: x.f, ...w };
      });
      if (pick.best) return { op: pick.best.f, kind: pick.best.kind };
      let o = e; while (o?.k === 'neg') o = o.a;
      if (o?.k === 'bin' && o.o) return o.o === '*' || o.o === '/' ? { op: o.o === '*' ? '×' : '÷', kind: 'gain' } : { op: o.o === '-' ? '−' : o.o, kind: 'sum' };
      return { op: '', kind: 'sum' };
    }
    /** a line's box, wired to what it reads @param {AstStmt} s @param {string} name @param {AstExpr} e @param {ReturnType<typeof reads>} r */
    function box(s, name, e, r) {
      const { op, kind } = e.k === 'call' && e.f && WHOLE.has(e.f) ? { op: e.f, kind: work.get(e.f)?.kind || 'shape' } : does(e);
      const ks = new Set(r.knobs);
      for (const q of asked) for (const k of q.knobs) ks.add(k);
      const id = add({ line: lineOf(s.line), name, op, kind, group, keeps: r.self, knobs: [...ks] });
      for (const f of r.from) wire(f, id);
      for (const q of asked) for (const f of q.from) wire(f, id);
      for (const n of r.early) early.push({ name: n, box: id });
      for (const l of r.taps) push(taps, l, id);
      return id;
    }
    /** @param {string} n @param {AstStmt} s @param {AstExpr} e @param {boolean} fresh a LET */
    function set(n, s, e, fresh) {
      if (e.k === 'call' && (e.f === 'state_' || e.f === 'line_')) { (e.f === 'line_' ? lines : states).add(n); env.delete(n); return; }
      const r = reads(e, n), was = env.get(n);
      const live = r.live || asked.some(q => q.from.size > 0) || (!fresh && asked.length > 0 && !!was?.live);
      if (states.has(n) && !fresh) r.live = true;
      if (!live && !(states.has(n) && !fresh)) {
        const ks = new Set(r.knobs); for (const q of asked) for (const k of q.knobs) ks.add(k);
        env.set(n, { from: new Set(), knobs: ks, live: false }); return;
      }
      // (a name for something already drawn: no box of its own)
      if (e.k === 'var' && !asked.length && !r.early.size && !r.self) { env.set(n, { from: r.from, knobs: r.knobs, live: true }); if (states.has(n)) for (const f of r.from) push(sets, n, f); return; }
      const id = box(s, n, e, r);
      if (states.has(n)) push(sets, n, id);
      env.set(n, { from: new Set([id]), knobs: new Set(), live: true });
    }
    /** two ways a name can have been made @param {Map<string, Now>} a @param {Map<string, Now>} b */
    const either = (a, b) => {
      /** @type {Map<string, Now>} */
      const m = new Map(a);
      for (const [n, v] of b) { const w = a.get(n); m.set(n, w && w !== v ? { from: new Set([...w.from, ...v.from]), knobs: new Set([...w.knobs, ...v.knobs]), live: w.live || v.live } : v); }
      return m;
    };
    const within = (/** @type {PathGroup['kind']} */ kind, /** @type {AstStmt} */ s, /** @type {string} */ label, /** @type {() => void} */ run) => {
      const outer = group; groups.push({ id: groups.length, line: lineOf(s.line), kind, label, outer }); group = groups.length - 1; run(); group = outer;
    };
    /** @param {AstStmt[]} list */
    function walk(list) {
      for (const s of list) {
        if ((s.k === 'let' || s.k === 'set') && s.n && s.e) set(s.n, s, s.e, s.k === 'let');
        else if (s.k === 'if') {
          const r = reads(s.e), before = env; asked.push(r);
          env = new Map(before); walk(s.yes || []); const yes = env;
          env = new Map(before); walk(s.no || []); asked.pop();
          env = either(yes, env);
        } else if (s.k === 'repeat') {
          const rate = read.tree.fast[s.line], n = s.e?.k === 'lit' ? (s.e.v || 0) : 0;
          if (rate) within('fast', s, 'OVERSAMPLE ' + rate, () => walk(s.body || []));
          else if (n === 1) walk(s.body || []);
          else within('repeat', s, 'REPEAT' + (n ? ' ' + n : ''), () => walk(s.body || []));
        } else if (s.k === 'for' && s.v) {
          const left = env.get('left'), right = env.get('right');
          const v = left && right ? either(new Map([['x', left]]), new Map([['x', right]])).get('x') : (left || right);
          if (v) env.set(s.v, v);
          within('stereo', s, 'LEFT, RIGHT', () => walk(s.body || []));
          const now = env.get(s.v); if (now) { env.set('left', now); env.set('right', now); }
        } else if (s.k === 'expr' && s.e) {
          const f = s.e.f, l = s.e.args?.[0];
          if (f === 'write' && l?.k === 'var' && l.n) { const r = reads(s.e.args?.[1]); push(writes, l.n, box(s, l.n, { k: 'call', f: 'write', args: [] }, r)); }
          else if (f && WHOLE.has(f)) {
            const r = reads(s.e.args);
            for (const n of IN) for (const q of env.get(n)?.from || []) r.from.add(q);
            const id = box(s, '', s.e, r);
            for (const n of IN) env.set(n, { from: new Set([id]), knobs: new Set(), live: true });
          } else if (f === 'mixBands') {
            const r = reads(s.e), id = box(s, '', s.e, r);
            for (const n of ['left', 'right']) env.set(n, { from: new Set([...(env.get(n)?.from || []), id]), knobs: new Set(), live: true });
          }
        }
      }
    }
    walk(body);
    // what comes round again: a state's last value, a delay line's
    for (const { name, box: b } of early) for (const from of (sets.get(name) || []).slice(-1)) {
      if (from === b) { const bx = boxes[b]; if (bx) bx.keeps = true; } else wire(from, b, from > b);
    }
    for (const [l, to] of taps) for (const from of writes.get(l) || []) for (const t of to) wire(from, t, from > t);
    const out = add({ name: 'OUT', kind: 'end' });
    for (const n of ['left', 'right']) for (const f of env.get(n)?.from || []) wire(f, out);
    return { boxes, wires, groups };
  }

  // ---------------------------------------------------------------- placed
  const BOX_H = 15, TRACK = 3, LANE = 4, GAP = 6, PAD = 5, HEAD = 11;
  /**
   * The boxes in rows from top to bottom, each below what it reads; a group's rows are its own. Wires run in the gaps
   * between rows, one track a source; what comes round again goes up the lanes at the right.
   * @param {PathGraph} g @param {number} width @param {number} [most] a box's widest @returns {PathLayout}
   */
  function layout(g, width, most = 100) {
    const n = g.boxes.length, across = Math.max(1, Math.floor(width / 72));
    const rowOf = new Int32Array(n).fill(-1);
    const atRow = (/** @type {number} */ i) => rowOf[i] ?? -1;
    /** @type {number[]} */
    const used = [];
    const outerOf = (/** @type {number} */ k) => g.groups[k]?.outer ?? -1;
    const inside = (/** @type {number} */ k, /** @type {number} */ of) => { for (; k >= 0; k = outerOf(k)) if (k === of) return true; return of < 0; };
    let floor = 0, last = -1; // (the first row a box here may take; the group the row before belongs to)
    let top = 0;
    g.boxes.forEach((b, i) => {
      if (b.group !== last) { floor = top; last = b.group; }
      if (i === n - 1) floor = top;
      let row = floor;
      for (const w of g.wires) { const rf = atRow(w.from); if (w.to === i && !w.back && rf >= 0) row = Math.max(row, rf + 1); }
      while ((used[row] || 0) >= across) ++row;
      used[row] = (used[row] || 0) + 1; rowOf[i] = row; top = Math.max(top, row + 1);
    });
    // (the rows as filled: no empty one)
    const rows = [...new Set(rowOf)].sort((a, b) => a - b);
    for (let i = 0; i < n; ++i) rowOf[i] = rows.indexOf(atRow(i));
    const count = rows.length;
    const backs = g.wires.filter(w => w.back), lanes = Math.min(8, backs.length), right = width - (lanes ? lanes * LANE + 4 : 0);
    /** how far down each source's trunk goes */
    const reach = new Int32Array(n).fill(-1);
    const atReach = (/** @type {number} */ i) => reach[i] ?? -1;
    for (const w of g.wires) if (!w.back) reach[w.from] = Math.max(atReach(w.from), atRow(w.to));
    /** @type {{ box: number, trunk: boolean, x: number, w: number, want: number }[][]} */
    const items = Array.from({ length: count }, () => []);
    g.boxes.forEach((_b, i) => {
      const ri = atRow(i), row = items[ri];
      if (row) row.push({ box: i, trunk: false, x: 0, w: 0, want: 0 });
      for (let r = ri + 1; r < atReach(i); ++r) { const rr = items[r]; if (rr) rr.push({ box: i, trunk: true, x: 0, w: 4, want: 0 }); }
    });
    const xAt = (/** @type {number} */ r, /** @type {number} */ b) => items[r]?.find(q => q.box === b)?.x ?? right / 2;
    items.forEach((row, r) => {
      const real = row.filter(q => !q.trunk).length, trunks = row.length - real;
      // (closer where many wires pass; wires may touch each other, never a box)
      const even = Math.min(GAP, (right - real * 24 - trunks * 4) / Math.max(1, row.length - 1)), gap = Math.max(1, even);
      const tight = even >= 1 ? gap : Math.max(0, (right - real * 26) / row.length);
      if (even < 1) for (const q of row) if (q.trunk) q.w = 0;
      const apart = (/** @type {number} */ i) => (row[i]?.trunk && row[i + 1]?.trunk ? tight : gap); // (from the i-th to the next)
      const w = Math.max(24, Math.min(most, 2 * Math.floor((right - trunks * 4 - (row.length - 1) * gap) / Math.max(1, real) / 2)));
      for (const q of row) {
        if (!q.trunk) q.w = g.boxes[q.box]?.kind === 'end' ? Math.min(44, w) : w;
        const from = r ? (q.trunk ? [q.box] : g.wires.filter(k => k.to === q.box && !k.back).map(k => k.from)) : [];
        q.want = from.length ? from.reduce((s, f) => s + xAt(r - 1, f), 0) / from.length : right / 2;
      }
      row.sort((a, b) => a.want - b.want || a.box - b.box);
      // side by side near where each wants to be, inside the column
      let edge = 0; row.forEach((q, i) => { q.x = Math.max(q.want, edge + q.w / 2); edge = q.x + q.w / 2 + apart(i); });
      edge = right; for (let i = row.length - 1; i >= 0; --i) { const q = row[i]; if (!q) continue; q.x = Math.min(q.x, edge - q.w / 2); edge = q.x - q.w / 2 - apart(i - 1); }
      for (const q of row) q.x = Math.round(q.x);
    });
    // each gap's tracks: a source's own height in it
    /** @type {Map<string, number>[]} */
    const tracks = Array.from({ length: count + 1 }, () => new Map());
    const track = (/** @type {number} */ gap, /** @type {string} */ key) => {
      const m = tracks[gap]; if (!m) return 0;
      const cur = m.get(key); if (cur !== undefined) return cur;
      const next = m.size; m.set(key, next); return next;
    };
    /** @type {{ from: number, to: number, row: number, a: number, b: number }[]} */
    const hops = [];
    g.boxes.forEach((_, i) => {
      for (let r = atRow(i); r < atReach(i); ++r) {
        const a = xAt(r, i), to = r + 1 < atReach(i) ? [xAt(r + 1, i)] : []; // (its trunk, then the boxes that read it)
        /** @type {Map<number, number>} */
        const heard = new Map();
        for (const w of g.wires) if (w.from === i && !w.back && atRow(w.to) === r + 1) { const x = xAt(r + 1, w.to); to.push(x); heard.set(x, w.to); }
        for (const b of to) { hops.push({ from: i, to: heard.get(b) ?? -1, row: r, a, b }); if (a !== b) track(r + 1, 'f' + i); }
      }
    });
    backs.forEach((w, k) => { track(atRow(w.from) + 1, 'b' + k); track(atRow(w.to), 'b' + k); });
    // the groups' heads and feet take room of their own
    const first = g.groups.map(() => count), final = g.groups.map(() => -1);
    g.boxes.forEach((b, i) => {
      const ri = atRow(i);
      for (let k = b.group; k >= 0; k = outerOf(k)) { first[k] = Math.min(first[k] ?? count, ri); final[k] = Math.max(final[k] ?? -1, ri); }
    });
    const heads = items.map((_, r) => g.groups.filter((_, k) => first[k] === r).length), feet = items.map((_, r) => g.groups.filter((_, k) => final[k] === r).length);
    /** @type {number[]} */
    const y = [];
    /** @type {number[]} */
    const gapY = [];
    let at = 0;
    for (let r = 0; r <= count; ++r) {
      const wide = tracks[r]?.size ?? 0;
      if (r) at += (feet[r - 1] ?? 0) * PAD;
      gapY[r] = at + 3; at += (r || wide) ? 7 + wide * TRACK : 0;
      if (r < count) { at += (heads[r] ?? 0) * HEAD; y[r] = at; at += BOX_H; }
    }
    const depth = (/** @type {number} */ k) => { let d = 0; for (k = outerOf(k); k >= 0; k = outerOf(k)) ++d; return d; };
    const deep = (/** @type {number} */ k) => { let d = 0; g.groups.forEach((_, j) => { if (j !== k && inside(j, k) && first[j] === first[k]) ++d; }); return d; };
    const under = (/** @type {number} */ k) => { let d = 0; g.groups.forEach((_, j) => { if (j !== k && inside(j, k) && final[j] === final[k]) ++d; }); return d; };
    /** @type {PathLayout['wires']} */
    const paths = [];
    for (const h of hops) {
      const y0 = (y[h.row] ?? 0) + (items[h.row]?.find(q => q.box === h.from)?.trunk ? 0 : BOX_H), y1 = y[h.row + 1] ?? 0;
      const t = (gapY[h.row + 1] ?? 0) + (tracks[h.row + 1]?.get('f' + h.from) || 0) * TRACK;
      paths.push({ from: h.from, to: h.to, back: false, points: h.a === h.b ? [[h.a, y0], [h.b, y1]] : [[h.a, y0], [h.a, t], [h.b, t], [h.b, y1]] });
    }
    // (a wire that comes round again leaves and arrives a little to the right of the middle, so the two ends stay apart)
    backs.forEach((w, k) => {
      const rf = atRow(w.from), rt = atRow(w.to);
      const lane = right + 4 + (k % 8) * LANE, a = items[rf]?.find(q => q.box === w.from), b = items[rt]?.find(q => q.box === w.to);
      if (!a || !b) return;
      const ax = Math.round(a.x + a.w / 4), bx = Math.round(b.x + b.w / 4);
      const t0 = (gapY[rf + 1] ?? 0) + (tracks[rf + 1]?.get('b' + k) || 0) * TRACK, t1 = (gapY[rt] ?? 0) + (tracks[rt]?.get('b' + k) || 0) * TRACK;
      paths.push({ from: w.from, to: w.to, back: true, points: [[ax, (y[rf] ?? 0) + BOX_H], [ax, t0], [lane, t0], [lane, t1], [bx, t1], [bx, y[rt] ?? 0]] });
    });
    return {
      h: at, wires: paths,
      boxes: g.boxes.map((b, i) => {
        const r = atRow(i), q = items[r]?.find(k => k.box === i && !k.trunk);
        return { ...b, x: q ? Math.round(q.x - q.w / 2) : 0, y: y[r] ?? 0, w: q ? q.w : 0, h: BOX_H };
      }),
      groups: g.groups.map((q, k) => {
        const y0 = (y[first[k] ?? 0] ?? 0) - HEAD * (1 + deep(k));
        const y1 = (y[final[k] ?? 0] ?? 0) + BOX_H + PAD * (1 + under(k)) - 1;
        return { ...q, x: depth(k) * 2, w: right - depth(k) * 4, y: y0, h: y1 - y0 };
      }).filter((_, k) => (final[k] ?? -1) >= 0),
    };
  }
  window.S88Path = { graph, layout };
})();
