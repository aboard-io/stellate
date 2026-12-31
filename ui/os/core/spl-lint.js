// What is wrong or left over in a script, said without running it: the linter. It reads the parse that the interpreter
// reads (spl.js), the commands the graph knows, and the libraries a script uses. The same rules in the editor and in
// `npm run spl -- lint`; docs/SPL.md lists them. Nothing here draws, and nothing is changed.
(function () {
  'use strict';

  /** what the program reads from a script when it has run: a studio's room, a genre, a panel @type {Set<string>} */
  const READ = new Set(['backdrops', 'book', 'changes', 'chips', 'drones', 'drummers', 'envelopes', 'family', 'fills', 'focus', 'genre', 'instrument', 'loss', 'lyrics', 'makers', 'mixes', 'panel', 'phrases', 'piece', 'pictures', 'section', 'presets', 'progressions', 'reading', 'room', 'skies', 'sounds', 'spaces', 'studio', 'study', 'styles', 'title', 'transitions', 'tree', 'tunings', 'tutorial', 'wipes']);

  /** the functions a library gives, and those it has of its own @type {Map<string, SplLintParseResult>} */
  const LIBS = new Map();
  /** @param {SplLintHost} host @param {string} name @param {Set<string>} [seen] @returns {{ gives: Map<string, SplLintDef>, error?: string } | null} */
  function library(host, name, seen = new Set()) {
    if (seen.has(name)) return { gives: new Map() };
    seen.add(name);
    if (host.gives) { const gives = host.gives(name); return gives && { gives }; }
    const text = host.lib?.(name);
    if (typeof text !== 'string') return null;
    let p = LIBS.get(text);
    if (!p) { p = host.parse(text); if (LIBS.size > 200) LIBS.clear(); LIBS.set(text, p); }
    if (!p.ok) return { gives: new Map(), error: 'line ' + p.line + ': ' + p.error };
    /** @type {Map<string, SplLintDef>} */
    const gives = new Map();
    for (const u of p.imports || []) if (!u.alias) for (const [f, d] of library(host, u.path, seen)?.gives || []) gives.set(f, d);
    for (const [f, d] of Object.entries(p.defs || {})) if (!p.hasExport || d.exported) gives.set(f, Object.assign({ from: name }, d));
    return { gives };
  }

  /** @param {unknown} v @returns {v is SplLintExpr} */
  const isExpr = v => typeof v === 'object' && v !== null && !Array.isArray(v) && 'k' in v && typeof v.k === 'string';
  /** @param {unknown} v @returns {v is string} */
  const isStr = v => typeof v === 'string';

  /** @param {string} src @param {SplLintHost} host @returns {SplLintFinding[]} */
  function lint(src, host) {
    /** @type {SplLintFinding[]} */
    const out = [];
    const say = (/** @type {number} */ line, /** @type {string} */ rule, /** @type {string} */ text, bad = false) => {
      if (!out.some(f => f.line === line && f.text === text)) out.push({ line, rule, bad, text });
    };
    const near = (/** @type {string} */ w, /** @type {string[]} */ from) => { const h = host.near?.(w, from); return h ? '. Did you mean ' + h + '?' : ''; };
    const p = host.parse(src);
    if (!p.ok) return [{ line: p.line, rule: 'parse', bad: true, text: p.error }];

    // what `use` brings: each function's name to the libraries that give it
    /** @type {Map<string, { d: SplLintDef, from: string[] }>} */
    const given = new Map();
    /** @type {{ path: string, alias: string | null, line: number, gives: Map<string, SplLintDef>, used: boolean }[]} */
    const uses = [];
    for (const u of p.imports || []) {
      const lib = library(host, u.path);
      if (!lib) { say(u.line, 'use', 'There is no library "' + u.path + '"', true); continue; }
      if (lib.error) { say(u.line, 'use', 'The library "' + u.path + '" does not parse, ' + lib.error, true); continue; }
      if (uses.some(x => x.path === u.path && x.alias === u.alias)) { say(u.line, 'use', '"' + u.path + '" is used twice'); continue; }
      uses.push({ path: u.path, alias: u.alias, line: u.line, gives: lib.gives, used: false });
      if (u.alias) continue;
      for (const [f, d] of lib.gives) {
        const g = given.get(f), from = d.from || u.path;
        if (!g) given.set(f, { d, from: [from] }); else { g.d = d; if (!g.from.includes(from)) g.from.push(from); }
      }
    }
    const defs = p.defs || {}, natives = new Set([...(host.natives || []), ...(host.builtins || [])]);
    /** @type {Set<string>} */
    const called = new Set();
    /** a name of a library's, or an alias, was said @param {string} n */
    const touch = n => { for (const u of uses) if (u.alias ? u.alias === n : u.gives.has(n)) u.used = true; };

    /** @typedef {{ line: number, used: boolean, kind: string }} Name
     * @typedef {{ names: Map<string, Name>, up: Scope | null }} Scope */
    /** @param {Scope | null} s @param {string} n @returns {Name | null} */
    const find = (s, n) => { for (; s; s = s.up) { const x = s.names.get(n); if (x) return x; } return null; };
    /** @type {Scope} */
    const top = { names: new Map(), up: null };
    const all = (/** @type {Scope | null} */ s) => {
      /** @type {string[]} */
      const names = [];
      for (; s; s = s.up) names.push(...s.names.keys());
      return [...names, ...Object.keys(defs), ...given.keys(), ...natives];
    };
    /** the arguments given to a def the linter can see @param {SplLintDef} d @param {string} f @param {SplLintExpr} e @param {number} line */
    const arity = (d, f, e, line) => {
      if (!d.params && !d.ps) return; // (known by name alone)
      /** @type {SplLintParam[]} */
      const ps = d.params || (d.ps || []).map(n => ({ name: n }));
      const eargs = e.args || [];
      if (eargs.some(a => a.k === 'spread') || ps.some(q => q.rest || q.spread)) return;
      if (eargs.length > ps.length) say(line, 'arguments', f + ' takes ' + ps.length + ', not ' + eargs.length, true);
      for (const [k] of e.kw || []) if (!ps.some(q => q.name === k)) say(line, 'arguments', f + ' takes no ' + k + near(k, ps.map(q => q.name)), true);
      const missing = ps.slice(eargs.length).filter(q => !q.default && !(e.kw || []).some(kv => kv[0] === q.name));
      if (missing.length) say(line, 'arguments', f + ' wants ' + missing.map(q => q.name).join(', ') + ' too', true);
    };
    /** a name said as a value or called @param {string} n @param {Scope} s @param {number} line @param {boolean} call */
    const name = (n, s, line, call) => {
      const x = find(s, n);
      if (x) { x.used = true; return; }
      if (defs[n]) { called.add(n); return; }
      const g = given.get(n);
      if (g) {
        touch(n);
        if (g.from.length > 1) {
          const first = g.from[0] || '';
          say(line, 'two-libraries', n + ' is in ' + g.from.map(l => '"' + l + '"').join(' and ') + ': use one of them with a name of its own (use "' + first + '" as ' + first.replace(/^.*\/|\W/g, '') + ')');
        }
        return;
      }
      if (uses.some(u => u.alias === n)) { touch(n); return; }
      if (natives.has(n)) return;
      if (top.names.has(n)) say(line, 'name', n + ' is outside this function: give it as a parameter', true);
      else say(line, call ? 'function' : 'name', 'There is no ' + (call ? 'function ' : 'name ') + n + near(n, all(s)), true);
    };
    /** @param {unknown} e @param {Scope} s @param {number} line */
    function expr(e, s, line) {
      if (!e || typeof e !== 'object') return;
      if (Array.isArray(e)) { for (const x of e) expr(x, s, line); return; }
      if (!isExpr(e)) return;
      const at = e.line || line;
      switch (e.k) {
        case 'lit': return;
        case 'var': if (e.n) name(e.n, s, at, false); return;
        case 'call': {
          if (typeof e.f === 'string') {
            name(e.f, s, at, true);
            const d = find(s, e.f) ? null : defs[e.f] || given.get(e.f)?.d;
            if (d) arity(d, e.f, e, at);
          }
          break;
        }
        case 'lambda': {
          /** @type {Scope} */
          const inner = { names: new Map(), up: s };
          for (const q of e.ps || []) inner.names.set(q, { line: at, used: true, kind: 'parameter' });
          for (const q of e.params || []) expr(q.default, s, at);
          expr(e.body, inner, at); return;
        }
        case 'comp': {
          expr(e.iter, s, at);
          /** @type {Scope} */
          const inner = { names: new Map(typeof e.v === 'string' ? [[e.v, { line: at, used: true, kind: 'loop' }]] : []), up: s };
          if (e.as) inner.names.set(e.as, { line: at, used: true, kind: 'loop' });
          expr(e.e, inner, at); expr(e.cond, inner, at); return;
        }
      }
      if (e.k === 'dcall' && isExpr(e.f) && e.f.k === 'get' && isExpr(e.f.a) && e.f.a.k === 'var' && e.f.a.n && !find(s, e.f.a.n)) {
        const u = uses.find(x => x.alias === (isExpr(e.f) && isExpr(e.f.a) ? e.f.a.n : '')), f = e.f.path?.[0];
        if (u && typeof f === 'string' && e.f.path?.length === 1) { const d = u.gives.get(f); if (!d) say(at, 'function', '"' + u.path + '" has no function ' + f + near(f, [...u.gives.keys()]), true); else arity(d, f, e, at); }
      }
      for (const [k, v] of Object.entries(e)) if (k !== 'cs' && k !== 'ty' && typeof v === 'object') expr(v, s, at);
    }
    /** a command and what it is given @param {SplLintStmt} c @param {Scope} s @param {boolean} [meant] it is a test that it fails */
    function command(c, s, meant) {
      const cargs = c.args || {}, cid = c.id || '';
      for (const k of Object.keys(cargs)) expr(cargs[k], s, c.line);
      if (!host.command || meant) return;
      const spec = host.command(cid);
      if (!spec) { say(c.line, 'command', 'There is no command ' + cid + near(cid, host.commands?.() || []), true); return; }
      // (the map is how a note is read; it is written one way)
      const notesArg = cargs.notes;
      if (/^(note\.add|notes\.put)$/.test(cid) && notesArg?.k === 'list' && notesArg.items?.length && notesArg.items.every(x => x.k === 'map' && ['s', 'n'].every(k => x.kv?.some(kv => kv[0] === k))))
        say(c.line, 'command', 'A note is written as a row: [step, pitch, length, velocity], as in [0, "C4", 4, 100]');
      const args = spec.args || [], words = args.map(a => a.word || a.name);
      for (const [k, v] of Object.entries(cargs)) {
        const a = args.find(x => (x.word || x.name) === k);
        if (!a) {
          if (k === 'value' && (spec.kind !== 'action' || spec.asks)) continue;
          const own = args.find(x => x.name === k);
          say(c.line, 'command', cid + ' takes no ' + k + (own ? '. Its word is ' + own.word : near(k, words) || (words.length ? '. It takes ' + words.join(', ') : ''))); continue;
        }
        const lit = v.k === 'lit' ? v.v : v.k === 'neg' && v.a?.k === 'lit' && typeof v.a.v === 'number' ? -v.a.v : undefined;
        if (lit === undefined || lit === null || k === 'value') continue; // (a value is read as a person writes it: "70%", "1.5 s")
        const types = String(a.type || '').split('|');
        if (typeof lit === 'string' && !/^(tracks|scenes|progs|sections|groups|patterns|pads|operators)$/.test(a.of || '') && types.every(t => /^(int|num|bool|list|map)$/.test(t))) say(c.line, 'command', cid + ' ' + k + '= wants ' + (types[0] === 'int' ? 'a whole number' : types[0] === 'num' ? 'a number' : types[0] === 'bool' ? 'true or false' : 'a ' + types[0]) + ', not ' + JSON.stringify(lit), true);
        else if (typeof lit === 'string' && a.choices?.length && a.choices.every(isStr) && !a.choices.some(x => x.toLowerCase() === lit.toLowerCase())) say(c.line, 'command', cid + ' has no ' + k + ' ' + JSON.stringify(lit) + near(lit, a.choices), true);
        else if (typeof lit === 'number' && types.every(t => t === 'str')) say(c.line, 'command', cid + ' ' + k + '= wants text, not ' + lit, true);
      }
    }
    /** @param {Scope} s @param {string} n @param {number} line @param {string} kind */
    const make = (s, n, line, kind) => {
      if (s.names.get(n)?.kind !== 'let' || kind !== 'let') s.names.set(n, { line, used: n.startsWith('_') || kind !== 'let', kind });
    };
    /** @param {SplLintDef} d @param {Scope | null} up */
    function def(d, up) {
      /** @type {Scope} */
      const s = { names: new Map(), up };
      const at = d.line || 1;
      for (const q of d.params || []) expr(q.default, s, at);
      for (const q of d.ps || []) s.names.set(q, { line: at, used: true, kind: 'parameter' });
      body(d.body || [], s); left(s);
    }
    /** names made and never read @param {Scope} s */
    const left = s => { for (const [n, x] of s.names) if (!x.used) say(x.line, 'unused', n + ' is never used'); };
    /** @param {SplLintStmt[]} list @param {Scope} s */
    function body(list, s) {
      // (a def in a body is known in all of it)
      for (const st of list) if (st.k === 'def' && st.f) s.names.set(st.f, { line: st.line, used: false, kind: 'def' });
      /** @type {Set<string>} */
      const here = new Set();
      let over = '';
      for (const st of list) {
        if (over) { say(st.line, 'never-runs', 'Nothing after ' + over + ' runs'); over = ''; }
        switch (st.k) {
          case 'let':
            expr(st.e, s, st.line);
            if (st.n) {
              if (here.has(st.n)) say(st.line, 'name', st.n + ' is already a name here: set it without let', true);
              here.add(st.n); make(s, st.n, st.line, 'let');
              // (a name for what a call did, a module put in a rack, says what it is even when nothing reads it)
              if (st.e?.k === 'call' || st.e?.k === 'dcall') { const x = s.names.get(st.n); if (x) x.used = true; }
            }
            break;
          case 'let_list': expr(st.e, s, st.line); for (const n of [...(st.names || []), st.rest]) if (n) make(s, n, st.line, 'let'); break;
          case 'let_map': expr(st.e, s, st.line); for (const f of st.fields || []) make(s, f.name, st.line, 'let'); break;
          case 'set': {
            expr(st.e, s, st.line);
            if (st.n && !find(s, st.n)) say(st.line, 'name', top.names.has(st.n) ? st.n + ' is outside this function, which can only return a value' : 'There is no name ' + st.n + near(st.n, all(s)) + (/Did you/.test(near(st.n, all(s))) ? '' : '. Make it with let'), true);
            break;
          }
          case 'put': expr(st.a, s, st.line); expr(st.path, s, st.line); expr(st.e, s, st.line); break;
          case 'if':
            expr(st.e, s, st.line); body(st.yes || [], s); body(st.no || [], s);
            if (st.e?.k === 'lit') say(st.line, 'always', 'This if is always ' + (st.e.v ? 'true' : 'false'));
            break;
          case 'repeat': case 'for': case 'while': {
            /** @type {Scope} */
            const inner = { names: new Map(), up: s };
            if (st.k === 'while') expr(st.e, inner, st.line); else expr(st.e, s, st.line);
            if (st.v) make(inner, st.v, st.line, 'loop');
            if (st.as) make(inner, st.as, st.line, 'loop');
            body(st.body || [], inner); left(inner); break;
          }
          case 'def': def(st, s); break;
          case 'cmd': command(st, s); break;
          case 'expect': for (const x of st.xs || []) expr(x, s, st.line); if (st.act) command(st.act, s, st.how === 'fails'); break;
          default: expr(st.e, s, st.line);
        }
        if (st.k === 'return' || st.k === 'fail' || st.k === 'break' || st.k === 'continue') over = st.k;
      }
    }

    body(p.prog || [], top);
    for (const d of Object.values(defs)) def(d, null);
    // a test's rows, then its body, which sees the file's functions and what its rows give
    for (const t of p.tests || []) {
      /** @type {Scope} */
      const s = { names: new Map(), up: top };
      const b = host.parse(t.text);
      if (!b.ok) { say(t.from + b.line - 1, 'parse', b.error, true); continue; }
      const from = out.length;
      for (const x of t.head) if (x.t === 'id' && !x.v.includes('.')) { const y = top.names.get(x.v); if (y) y.used = true; called.add(x.v); touch(x.v); s.names.set(x.v, { line: t.line, used: true, kind: 'loop' }); }
      for (const x of t.head) if (x.t === 'id' && x.v.includes('.')) { const head = x.v.split('.')[0]; if (head) touch(head); }
      body(b.prog || [], s); left(s);
      for (const f of out.slice(from)) f.line += t.from - 1;
    }
    // (a script that makes a room, a genre or a panel says so by what it uses)
    let kind = false;
    for (const [n, x] of top.names) if (READ.has(n)) kind = x.used = true;
    left(top);
    const program = !kind && ((p.prog || []).length || (p.tests || []).length);
    for (const [f, d] of Object.entries(defs)) {
      if (!called.has(f) && (program || (p.hasExport && !d.exported))) say(d.line || 1, 'unused', 'Nothing calls ' + f);
    }
    for (const u of uses) if (!u.used && program) say(u.line, 'unused', 'Nothing of "' + u.path + '" is used');
    // (`# lint: why` on a line says that it is meant)
    const lines = src.split('\n');
    return out.filter(f => f.bad || !/#\s*lint:\s*\S/.test(lines[f.line - 1] || '')).sort((a, b) => a.line - b.line);
  }

  window.S88SplLint = { lint };
})();
