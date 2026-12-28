// S88Mangle: a mangle written in SPL (docs/STELLATE88.md 55; roadmap 5, "designs written in it too"). A block of
// formulas, one a line, over the note going past and the mangle's four knobs:
//
//   mangle THIN                          a mangle that changes notes (mangle NAME makes: one that makes them, a step at a time)
//     about "NOTES DROPPED BY CHANCE"    what it is, in a line
//     knob CHANCE = 30                   a knob (four at most, in order), and where it starts, 0 to 127
//     go = dice(index) < CHANCE          a name for a value, to use below
//     note = pick(min(start % 48, go), -1, note)      what the note becomes: note, vel, shift, len
//     copies = 2                         how many notes of one: the block run again for each, `copy` 0, 1 ...
//   end
//
// It is not run: it is compiled, off the audio thread, to the graph MANGLER DESIGN patches (S88Note.NODES), each
// operator and function the node it spells, and that graph to the note microcode the engine runs (S88Note.compile).
// The formulas are read by the FORMULA node's parser (S88Micro.formula, given the note's words), and opened into
// plain nodes as S88Micro.flatten opens a FORMULA. SPL runs the block (S88Spl.block) as calls of the `mangles`
// library (ui/spl/libraries/mangles.spl), which builds the design by the design commands, as if patched by hand.
// text(graph) is the other way: any MANGLER design, patched or written, as the block that makes it.
'use strict';
(function () {
  const NT = window.S88Note;
  /** @param {number} line @param {string} m */
  const bad = (line, m) => { const e = /** @type {Error & { line: number }} */ (new Error(m)); e.line = line; return e; };
  // the note's words: what a formula may read (the node each stands for), and the four things it becomes
  const READS = /** @type {Record<string, string>} */ ({ note: 'NOTE', vel: 'VELOCITY', velocity: 'VELOCITY', start: 'START', len: 'LENGTH', length: 'LENGTH', index: 'INDEX', count: 'COUNT',
    accent: 'ACCENT', bar: 'BAR', steps: 'STEPS', root: 'ROOT', copy: 'COPY' });
  const ENDS = ['note', 'vel', 'shift', 'len', 'copies'];
  // the functions: [node, fewest arguments, most]. A number where a node has a setting of that name is the setting
  const FNS = /** @type {Record<string, [string, number, number]>} */ ({ min: ['MIN', 2, 2], max: ['MAX', 2, 2], abs: ['ABS', 1, 1], mod: ['MOD', 2, 2], less: ['LESS', 2, 2], same: ['SAME', 2, 2],
    pick: ['PICK', 3, 3], and: ['AND', 2, 2], or: ['OR', 2, 2], xor: ['XOR', 2, 2], shift: ['SHIFT', 2, 2], dice: ['DICE', 1, 2], snap: ['SNAP', 1, 1], degrees: ['DEGREES', 2, 2],
    tone: ['TONE', 2, 2], digit: ['DIGIT', 2, 2], fade: ['FADE', 2, 2], not: ['SAME', 1, 1] });
  const BINS = /** @type {Record<string, string>} */ ({ '+': 'ADD', '-': 'SUB', '*': 'MULT', '/': 'DIV', '%': 'MOD', '<': 'LESS', '==': 'SAME' });
  const LIMIT = 2147483647;
  // a formula's numbers worked out as the microcode would: whole, a division by 0 is 0, MOD floored
  const FOLD = /** @type {Record<string, (a: number, b: number) => number>} */ ({ '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => b === 0 ? 0 : Math.trunc(a / b),
    '%': (a, b) => b === 0 ? 0 : ((a % b) + b) % b, '<': (a, b) => a < b ? 1 : 0, '==': (a, b) => a === b ? 1 : 0 });

  /**
   * A block read: { name, graph } (the graph as MANGLER DESIGN keeps it: knobs, defaults, about, nodes, wires), or an
   * Error thrown with the line it is at. name: the design's; makes: MAKE at its end, not OUT; lines: as written
   * @param {string} name @param {boolean} makes @param {{ line: number, text: string }[]} lines @param {number} at the block's own line
   */
  function read(name, makes, lines, at) {
    /** @type {MicroNode[]} */ const nodes = []; /** @type {MicroWire[]} */ const wires = [];
    /** @type {string[]} */ const knobs = []; /** @type {number[]} */ const starts = []; let about = '';
    /** @typedef {{ v: number } | { from: string }} Val */
    /** @type {Map<string, Val>} */ const names = new Map(); // (the block's own names)
    /** @type {Map<string, string>} */ const sources = new Map(); // (one node for each thing read: NOTE, INDEX, a knob)
    /** @type {Set<string>} */ const done = new Set(); // (what the note becomes, each set once)
    const used = new Set(['out']);
    const knobAt = (/** @type {string} */ n) => { const k = /^k([1-4])$/.exec(n); return k ? +k[1] - 1 : knobs.findIndex(q => q.toLowerCase() === n); };
    const lang = { fns: Object.fromEntries(Object.entries(FNS).map(([k, f]) => [k, [f[1], f[2]]])), hint: S88L10n.t('ui-spl-mangle-the-note-s-note-vel-start-tip'),
      name: (/** @type {string} */ n) => names.has(n) || knobAt(n) >= 0 || !!READS[n] };
    let line = at;
    const fresh = (/** @type {string} */ base) => { let id = base, k = 1; while (used.has(id)) id = base + (++k); used.add(id); return id; };
    const add = (/** @type {string} */ type, /** @type {Record<string, number>} */ p, /** @type {string} */ id) => { if (nodes.length >= 64) throw bad(line, S88L10n.t('ui-spl-mangle-a-mangle-of-64-nodes-at-error')); nodes.push({ id, type, x: 0, y: 0, p }); return id; };
    const whole = (/** @type {number} */ v) => { if (v !== Math.round(v)) throw bad(line, S88L10n.t('ui-spl-mangle-whole-numbers-only-v-error', { v: String(v) })); if (Math.abs(v) > LIMIT) throw bad(line, S88L10n.t('ui-spl-mangle-a-number-from-limit-to-limit2-error', { LIMIT: String(LIMIT), LIMIT2: String(LIMIT), v: String(v) })); return v; };
    /** a node of a kind, its inputs given: a number into an input with a setting of its name is the setting @param {string} type @param {(Val | null)[]} ins @param {Record<string, number>} [p0] @returns {Val} */
    const node = (type, ins, p0) => {
      const T = NT.NODES[type], p = Object.assign({}, p0), id = fresh(type.toLowerCase()), feeds = /** @type {[string, string][]} */ ([]);
      ins.forEach((x, k) => {
        if (!x) return; const nm = T.ins[k][0];
        if ('v' in x) { const q = T.params.find(z => z[0] === nm); if (q && whole(x.v) >= q[2] && x.v <= q[3]) { p[nm] = x.v; return; } x = { from: add('NUMBER', { v: whole(x.v) }, fresh('number')) }; } // (past the setting's range: a NUMBER)
        feeds.push([x.from, nm]);
      });
      add(type, p, id); feeds.forEach(([from, nm]) => wires.push({ from, out: 'v', to: id, in: nm }));
      return { from: id };
    };
    const source = (/** @type {string} */ key, /** @type {string} */ type, /** @type {Record<string, number>} */ p) => { if (!sources.has(key)) sources.set(key, add(type, p, fresh(key))); return /** @type {Val} */ ({ from: sources.get(key) }); };
    const num = (/** @type {Val} */ x) => 'v' in x;
    const isNot = (/** @type {Val} */ x) => node('SAME', [x, { v: 0 }]);
    /** @param {any} e @returns {Val} */
    const ev = e => {
      if (e.k === 'num') return { v: e.v };
      if (e.k === 'var') {
        if (names.has(e.n)) return /** @type {Val} */ (names.get(e.n));
        const k = knobAt(e.n); if (k >= 0) return source('k' + (k + 1), 'SETTING', { k });
        if (makes && ['NOTE', 'VELOCITY', 'LENGTH', 'ACCENT'].includes(READS[e.n])) throw bad(line, S88L10n.t('ui-spl-mangle-making-notes-there-is-no-note-error', { value: String(e.n.toUpperCase()) }));
        return source(e.n === 'velocity' ? 'vel' : e.n === 'length' ? 'len' : e.n, READS[e.n], {});
      }
      if (e.k === 'neg') { const a = ev(e.a); return 'v' in a ? { v: -a.v } : node('SUB', [{ v: 0 }, a]); }
      if (e.k === 'bin') {
        const a = ev(e.a), b = ev(e.b);
        if ('v' in a && 'v' in b) { const o = e.op, f = FOLD[o]; return { v: whole(f ? f(a.v, b.v) : o === '>' ? +(a.v > b.v) : o === '<=' ? +(a.v <= b.v) : o === '>=' ? +(a.v >= b.v) : +(a.v !== b.v)) }; }
        if (BINS[e.op]) return node(BINS[e.op], [a, b]);
        if (e.op === '>') return node('LESS', [b, a]);
        return isNot(e.op === '<=' ? node('LESS', [b, a]) : e.op === '>=' ? node('LESS', [a, b]) : node('SAME', [a, b]));
      }
      const f = FNS[e.f], args = /** @type {Val[]} */ (e.args.map(ev));
      if (e.f === 'not') return isNot(args[0]);
      if (e.f === 'shift') { if (!num(args[1])) throw bad(line, S88L10n.t('ui-spl-mangle-shift-by-a-number-31-to-error')); return node('SHIFT', [args[0]], { n: Math.max(-31, Math.min(31, whole(/** @type {{ v: number }} */ (args[1]).v))) }); }
      return node(f[0], args);
    };
    for (const l of lines) {
      line = l.line;
      const t = l.text.replace(/#.*$/, '').trim(); if (!t) continue;
      let m = /^about\s+"([^"]*)"$/i.exec(l.text.trim());
      if (m) { about = m[1].toUpperCase().slice(0, 160); continue; }
      m = /^knob\s+(?:"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*))\s*(?:=\s*(\d+))?$/i.exec(t);
      if (m) {
        const nm = (m[1] || m[2]).toUpperCase().trim().slice(0, 10), v = m[3] == null ? 64 : +m[3];
        if (knobs.length >= 4) throw bad(line, S88L10n.t('ui-spl-mangle-four-knobs-at-most-error'));
        if (!nm || knobs.includes(nm)) throw bad(line, S88L10n.t('ui-spl-mangle-a-knob-wants-a-name-of-error'));
        if (v > 127) throw bad(line, S88L10n.t('ui-spl-mangle-a-knob-starts-at-0-to-error'));
        if (nodes.length) throw bad(line, S88L10n.t('ui-spl-mangle-the-knobs-come-before-the-formulas-error'));
        knobs.push(nm); starts.push(v); continue;
      }
      if (/^(knob|about)\b/i.test(t)) throw bad(line, /^knob/i.test(t) ? S88L10n.t('ui-spl-mangle-knob-name-0-to-127-error') : S88L10n.t('ui-spl-mangle-about-what-it-is-error'));
      m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)\s*(.*)$/.exec(t);
      if (!m) throw bad(line, S88L10n.t('ui-spl-mangle-a-line-of-a-mangle-is-error'));
      const to = m[1].toLowerCase(), r = window.S88Micro.formula(m[2], lang);
      if (r.error) throw bad(line, r.error);
      const end = ENDS.includes(to);
      if (end ? done.has(to) : names.has(to)) throw bad(line, S88L10n.t('ui-spl-mangle-value-is-set-twice-error', { value: String(to.toUpperCase()) }));
      if (!end && (FNS[to] || READS[to] || knobAt(to) >= 0)) throw bad(line, S88L10n.t('ui-spl-mangle-value-is-a-word-of-the-error', { value: String(to.toUpperCase()) }));
      const n0 = nodes.length, w0 = wires.length, v = ev(r.e);
      if (end) { done.add(to); wires.push({ from: 'v' in v ? add('NUMBER', { v: whole(v.v) }, fresh('number')) : v.from, out: 'v', to: 'out', in: to }); continue; }
      // a name: the node this line ends in takes it, where the name is free
      if (!('v' in v) && nodes.length > n0 && nodes[nodes.length - 1].id === v.from && !used.has(to) && !/^k[1-4]$/.test(to) && ![...sources.values()].includes(v.from)) {
        const old = v.from; used.delete(old); used.add(to); nodes[nodes.length - 1].id = to;
        for (let i = w0; i < wires.length; ++i) if (wires[i].to === old) wires[i].to = to;
        names.set(to, { from: to });
      } else names.set(to, v);
    }
    if (!done.size) throw bad(at, S88L10n.t('ui-spl-mangle-a-mangle-sets-what-the-note-error'));
    nodes.push({ id: 'out', type: makes ? 'MAKE' : 'OUT', x: 0, y: 0, p: {} });
    // laid out as a patch: each node a column past what feeds it, the columns filled downward
    /** @type {Map<string, number>} */ const col = new Map(); /** @type {Record<number, number>} */ const rows = {};
    for (const n of nodes) { let c = 0; for (const w of wires) if (w.to === n.id) c = Math.max(c, (col.get(w.from) || 0) + 1); col.set(n.id, c); }
    for (const n of nodes) { const c = /** @type {number} */ (col.get(n.id)); n.x = 30 + c * 120; n.y = 20 + (rows[c] || 0) * 70; rows[c] = (rows[c] || 0) + 1; }
    while (knobs.length < 4) { knobs.push('K' + (knobs.length + 1)); starts.push(0); }
    const graph = /** @type {MicroGraph} */ ({ knobs, defaults: starts, nodes, wires });
    const c = NT.compile(graph, name);
    if (!c.ok) throw bad(at, c.error);
    return { name: String(name).toUpperCase().slice(0, 24), about, makes, graph };
  }

  /** the calls that build it: mangles.spl's mangle_build(name, what); spl, the block as written (its comments too), kept
   * on the design as what its SPL view shows @param {ReturnType<typeof read>} r @param {string} [spl] */
  const calls = (r, spl) => [['mangle_build', r.name, Object.assign({ makes: r.makes, about: r.about, knobs: r.graph.knobs, starts: r.graph.defaults,
    nodes: r.graph.nodes.map(n => [n.id, n.type, n.x, n.y, n.p || {}]), wires: r.graph.wires.map(w => [w.from, w.to, w.in]) }, spl ? { spl: spl.slice(0, 20000) } : {})]];

  // ---- the other way: a MANGLER design as the block that makes it (what DESIGN shows beside the patch)
  const WORD = /** @type {Record<string, string>} */ ({ NOTE: 'note', VELOCITY: 'vel', START: 'start', LENGTH: 'len', INDEX: 'index', COUNT: 'count', ACCENT: 'accent', BAR: 'bar', STEPS: 'steps', ROOT: 'root', COPY: 'copy' });
  const SIGN = /** @type {Record<string, [string, number]>} */ ({ ADD: ['+', 3], SUB: ['-', 3], MULT: ['*', 4], DIV: ['/', 4], MOD: ['%', 4], LESS: ['<', 2], SAME: ['==', 1] });
  const CALL = /** @type {Record<string, string>} */ ({ MIN: 'min', MAX: 'max', ABS: 'abs', PICK: 'pick', AND: 'and', OR: 'or', XOR: 'xor', DICE: 'dice', SNAP: 'snap', DEGREES: 'degrees', TONE: 'tone', DIGIT: 'digit', FADE: 'fade' });
  /**
   * A design's graph as a block: its lines, or [] where it has no end. A node that feeds more than one input gets a
   * line and a name of its own (its id on the board); the rest are written where they are used.
   * @param {MicroGraph} graph @param {string} name @param {string} [about] @param {number[]} [defaults]
   */
  function text(graph, name, about, defaults) {
    if (!graph || !Array.isArray(graph.nodes)) return [];
    const end = graph.nodes.find(n => n.type === 'OUT' || n.type === 'MAKE'); if (!end) return [];
    const byId = new Map(graph.nodes.map(n => [n.id, n]));
    const feed = (/** @type {MicroNode} */ n, /** @type {string} */ inp) => { const T = NT.NODES[n.type], k = T.ins.findIndex(q => q[0] === inp), w = (graph.wires || []).find(x => x.to === n.id && (x.in === inp || x.in === k)); return w ? byId.get(w.from) || null : null; };
    const knobs = (graph.knobs || []).slice(0, 4), starts = defaults || graph.defaults || [];
    const P = (/** @type {MicroNode} */ n, /** @type {string} */ nm) => { const q = NT.NODES[n.type].params.find(z => z[0] === nm); return Math.round(n.p && n.p[nm] != null ? +n.p[nm] : q ? q[1] : 0); };
    // which nodes are reached, in the order they are needed, and how many inputs each feeds
    /** @type {MicroNode[]} */ const order = []; const uses = new Map(), seen = new Set(), open = new Set();
    let loop = false;
    const visit = (/** @type {MicroNode} */ n) => {
      if (open.has(n.id)) { loop = true; return; } if (seen.has(n.id)) return; open.add(n.id);
      for (const q of NT.NODES[n.type].ins) { const f = feed(n, q[0]); if (f && NT.NODES[f.type]) { uses.set(f.id, (uses.get(f.id) || 0) + 1); visit(f); } }
      open.delete(n.id); seen.add(n.id); order.push(n);
    };
    if (!NT.NODES[end.type]) return []; visit(end); if (loop) return [];
    // a knob is written by its name where that is one word, and not the word of something the design reads
    const reads = new Set(order.map(n => WORD[n.type]).filter(Boolean));
    const plain = (/** @type {string} */ k) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && !/^k[1-4]$/i.test(k) && !reads.has(k.toLowerCase()) && !(reads.has('vel') && /^velocity$/i.test(k)) && !(reads.has('len') && /^length$/i.test(k));
    const taken = new Set(Object.keys(READS).concat(Object.keys(FNS), ENDS, knobs.map(k => k.toLowerCase()), ['k1', 'k2', 'k3', 'k4', 'knob', 'about', 'end']));
    /** @type {Map<string, string>} */ const named = new Map();
    const nameOf = (/** @type {MicroNode} */ n) => { let b = /^[a-z_][a-z0-9_]*$/.test(n.id) ? n.id : n.type.toLowerCase(), id = b, k = 1; while (taken.has(id)) id = b + '_' + (++k); taken.add(id); return id; };
    /** @param {MicroNode} n @param {number} pr the operator it sits under @returns {string} */
    const say = (n, pr) => {
      if (named.has(n.id)) return /** @type {string} */ (named.get(n.id));
      const s = write(n, 0); if (s.length <= 80 || WORD[n.type] || n.type === 'SETTING' || n.type === 'NUMBER') return s.length <= 80 ? write(n, pr) : s;
      const id = nameOf(n); named.set(n.id, id); out.push('  ' + id + ' = ' + s); return id; // (a long one: a line of its own, so no line is too long)
    };
    /** @param {MicroNode} n @param {string} inp @param {number} pr */
    const arg = (n, inp, pr) => { const f = feed(n, inp); if (f) return say(f, pr); const v = P(n, inp); return v < 0 && pr > 0 ? '(' + v + ')' : String(v); };
    /** @param {MicroNode} n @param {number} pr @returns {string} */
    const write = (n, pr) => {
      const T = n.type;
      if (WORD[T]) return WORD[T];
      if (T === 'SETTING') { const k = Math.max(0, Math.min(3, P(n, 'k'))), nm = knobs[k]; return nm && plain(nm) && knobs.findIndex(q => q.toLowerCase() === nm.toLowerCase()) === k ? nm : 'K' + (k + 1); }
      if (T === 'NUMBER') { const v = P(n, 'v'); return v < 0 && pr > 0 ? '(' + v + ')' : String(v); }
      if (SIGN[T]) { const [o, p] = SIGN[T], s = arg(n, 'a', p - 1) + ' ' + o + ' ' + arg(n, 'b', p); return p <= pr ? '(' + s + ')' : s; }
      if (T === 'SHIFT') return 'shift(' + arg(n, 'a', 0) + ', ' + P(n, 'n') + ')';
      if (T === 'DICE' && !feed(n, 'b') && P(n, 'b') === 0) return 'dice(' + arg(n, 'a', 0) + ')';
      return (CALL[T] || T.toLowerCase()) + '(' + NT.NODES[T].ins.map(q => arg(n, q[0], 0)).join(', ') + ')';
    };
    const out = ['mangle ' + (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : '"' + String(name).replace(/"/g, '') + '"') + (end.type === 'MAKE' ? ' makes' : '')];
    if (about) out.push('  about "' + String(about).replace(/"/g, '\'') + '"');
    let last = -1; knobs.forEach((k, i) => { if (k !== 'K' + (i + 1) || (starts[i] | 0)) last = i; });
    for (let i = 0; i <= last; ++i) out.push('  knob ' + (/^[A-Za-z_][A-Za-z0-9_]*$/.test(knobs[i]) ? knobs[i] : '"' + knobs[i] + '"') + ' = ' + (starts[i] | 0));
    for (const n of order) {
      if (n === end) break;
      if ((uses.get(n.id) || 0) < 2 || WORD[n.type] || n.type === 'SETTING' || n.type === 'NUMBER') continue;
      const s = write(n, 0), id = nameOf(n); named.set(n.id, id); out.push('  ' + id + ' = ' + s);
    }
    for (const e of ENDS) { const f = feed(end, e); if (f) out.push('  ' + e + ' = ' + say(f, 0)); }
    out.push('end');
    return out;
  }

  window.S88Mangle = { READS, ENDS, FNS, read, calls, text };
  // SPL's block: mangle NAME [makes] ... end
  if (window.S88Spl && window.S88Spl.block) window.S88Spl.block('mangle', {
    vocabulary: makes => ({
      names: Object.keys(READS).filter(n => !makes || !['NOTE', 'VELOCITY', 'LENGTH', 'ACCENT'].includes(READS[n])).concat('K1','K2','K3','K4'),
      funcs: Object.keys(FNS), words: ENDS.concat('about', 'knob', 'end')
    }),
    read: (/** @type {any[]} */ head, /** @type {{ line: number, text: string }[]} */ lines, /** @type {number} */ line, /** @type {string} */ text) => {
      const makes = !!head[1] && head[1].t === 'id' && head[1].v === 'makes';
      if (head.length > (makes ? 2 : 1) || (head[0].t === 'id' && head[0].v.includes('.'))) throw bad(line, S88L10n.t('ui-spl-mangle-mangle-name-or-mangle-name-makes-error'));
      return { lib: 'mangles', calls: calls(read(String(head[0].v), makes, lines, line), text) };
    },
  });
})();
