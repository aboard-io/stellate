// Scripts nobody would write, made at random from the grammar the manual prints (ui/docs/spl-grammar.md), so the page is
// what the language is: tests/spl-fuzz.test.mjs. The same seed makes the same script.
import { readFileSync } from 'node:fs';

/** the page's rules: { name: a part }, a part being { lit } | { ref } | { seq } | { or } | { opt } | { many } */
export function grammar(page = readFileSync(new URL('../../ui/docs/spl-grammar.md', import.meta.url), 'utf8')) {
  const rules = {};
  for (const [, text] of page.matchAll(/^```text\n([\s\S]*?)^```/gm)) for (const [, name, body] of text.matchAll(/^(\w+)\s+= ((?:.*\n)(?:[ \t]+.*\n|\n(?=[ \t]))*)/gm)) {
    const tk = [...body.matchAll(/"([^"]*)"|'([^']*)'|(\w+)|([|[\]{}()])|\.\.\./g)].map(m => (m[1] ?? m[2]) !== undefined ? { lit: m[1] ?? m[2] } : m[3] ? { ref: m[3] } : { op: m[4] });
    let i = 0;
    const or = () => { const ways = [seq()]; while (tk[i]?.op === '|') { ++i; ways.push(seq()); } return ways.length > 1 ? { or: ways } : ways[0]; };
    const seq = () => { const seq = []; while (tk[i] && tk[i].op !== '|' && !/^[\])}]$/.test(tk[i].op || '')) { const t = tk[i++]; if (!t.op) seq.push(t); else { const e = or(); ++i; seq.push(t.op === '[' ? { opt: e } : t.op === '{' ? { many: e } : e); } } return { seq }; };
    rules[name] = or();
  }
  return rules;
}

export const random = seed => () => { let t = (seed = (seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const NAMES = ['a', 'b', 'beat', 'x', 'xs', 'n', 'note_', 'Step'], WORDS = ['kick', 'C4', '', 'a b', '3', 'MAJ', 'ünï', 'x\\n', '\\"'], NUMBERS = ['0', '1', '2', '3', '7', '16', '60', '0.5', '.25', '1e3', '127', '1000000'];
/** the built-in functions, with what each takes: n a number, s text, l a list, m a map, f a function, * anything */
const BUILTINS = { abs: 'n', floor: 'n', round: 'n', min: 'nn', max: 'nnn', clamp: 'nnn', sqrt: 'n', pow: 'nn', sin: 'n', len: '*', str: '*', num: 's', upper: 's', lower: 's', trim: 's', type: '*', slice: 'lnn', join: 'ls', split: 'ss', keys: 'm', has: 'l*', index: 'l*', push: 'l*', pop: 'l', list: 'n*', sort: 'l', reverse: 'l', sum: 'l', seed: 'n', rand: '', randint: 'nn', pick: 'l', copy: '*', fill: 'mm', map: 'lf', filter: 'lf', find: 'lf', any: 'lf', all: 'lf' };
/** how often each of a rule's ways is taken, where they are not alike */
const OFTEN = { not: [1, 14], sign: [1, 9], value: [6, 4, 2, 1, 1, 1, 1, 14], first: [1, 1, 12, 9, 4, 3, 3] };
const LISTED = ['map', 'filter', 'find', 'any', 'all'];

/**
 * A script. Its words come from the grammar; a few rules it states in sentences are kept here: names are made before they
 * are read, BREAK is in a loop, RETURN in a function, and a function is mostly given the kinds of thing it takes.
 * @param {number} seed @param {{ rules: any, commands?: (r: () => number) => string, size?: number, tests?: boolean }} o
 */
export function program(seed, { rules, commands, size = 6, tests = false }) {
  const r = random(seed), pick = xs => xs[Math.floor(r() * xs.length)], chance = p => r() < p;
  /** @type {{ vars: string[], loop: boolean, def: boolean }} */ let at = { vars: [], loop: false, def: false };
  const defs = [], out = []; let deep = 0, fresh = 0, pad = '', madeFn = '';
  const within = (change, f) => { const was = at; at = { ...at, vars: at.vars.slice(), ...change }; try { return f(); } finally { at = was; } };
  const newName = () => pick(NAMES) + (++fresh);
  const make = (name = newName()) => { at.vars.push(name); return name; };
  const kinds = {
    n: () => chance(0.7) ? pick(NUMBERS) : gen('sum'), s: () => '"' + pick(WORDS) + '"', '*': () => gen('expr'),
    l: () => chance(0.5) ? '[' + Array.from({ length: Math.floor(r() * 4) }, kinds.n).join(', ') + ']' : chance(0.5) ? '(' + kinds.n() + ')..' + pick(['4', '8', '3']) : gen('list'),
    m: () => gen('map'), f: () => chance(0.3) && defs.length ? pick(defs).f : gen('function'),
  };
  const call = () => {
    const own = defs.filter(d => d.done); // (one that calls itself runs to the bound, and says nothing new)
    if (own.length && chance(0.5)) { const d = pick(own), n = d.need + Math.floor(r() * (d.ps.length - d.need + 1)); return d.f + '(' + d.ps.slice(0, n).map(() => kinds[pick(['n', 'n', '*'])]()).join(', ') + ')'; }
    const f = pick(Object.keys(BUILTINS)); return f + '(' + [...BUILTINS[f]].map(k => kinds[chance(0.06) ? '*' : k]()).join(', ') + ')';
  };
  const params = () => { const n = 1 + Math.floor(r() * 3), names = []; let set = false; return { names, text: Array.from({ length: n }, () => { const nm = newName(); set = set || chance(0.2); names.push({ nm, set }); return nm + (chance(0.15) ? ': any' : '') + (set ? '=' + kinds.n() : ''); }).join(', ') }; };
  const block = (change, first) => within(change, () => { first?.(); const was = pad; pad += '  '; const n = 1 + Math.floor(r() * 3), lines = []; for (let i = 0; i < n; ++i) lines.push(pad + gen('statement')); pad = was; return lines.join('\n'); });
  /** the rules whose words mean something together: written here, in the forms the page gives */
  const own = {
    name: () => at.vars.length && !chance(0.03) ? pick(at.vars) : 'song',
    number: () => pick(NUMBERS), string: () => '"' + pick(WORDS) + '"', type: () => pick(['any', 'num']),
    fstring: () => 'f"' + pick(WORDS) + '{' + gen('expr') + '}' + pick(['', '{{', ' }}', ' bars']) + '"',
    value: () => { madeFn = ''; const v = grammarOf('value'); return v === madeFn ? '(' + v + ')' : v; },
    call, use: () => 'say 0', block: () => 'say 0', test: () => 'say 0',
    function: () => { const p = params(); return madeFn = within({ vars: at.vars.concat(p.names.map(x => x.nm)) }, () => (p.names.length === 1 && !/[:=]/.test(p.text) ? p.text : '(' + p.text + ')') + ' => ' + gen('expr')); },
    pipe: () => { let s = gen('none_or'); if (chance(0.12)) { const f = pick(['len', 'str', 'sort', 'reverse', 'type']); s = '(' + s + ') | ' + (chance(0.3) ? pick(LISTED) + '(' + kinds.f() + ')' : f); } return s; },
    list: () => chance(0.2) ? (() => { const v = newName(), xs = kinds.l(); return within({ vars: at.vars.concat(v) }, () => '[' + gen('expr') + ' for ' + v + ' in ' + xs + (chance(0.2) ? ' as ' + make() : '') + (chance(0.3) ? ' if ' + gen('expr') : '') + ']'); })() : '[' + Array.from({ length: Math.floor(r() * 4) }, () => chance(0.05) ? '...' + kinds.l() : gen('expr')).join(', ') + ']',
    let: () => { const v = gen('expr'); if (chance(0.06)) { const a = newName(), b = newName(); at.vars.push(a, b); return `let [${a}, ${b}] = [${v}, 1]`; } if (chance(0.06)) return `let {${make()}} = {a: ${v}}`; const t = 'let ' + newName(); at.vars.push(t.slice(4)); return t + ' = ' + v; },
    assign: () => at.vars.length ? pick(at.vars) + (chance(0.7) ? '' : pick(['[0]', '.a', '[' + gen('expr') + ']'])) + ' = ' + gen('expr') : own.let(),
    if: () => 'if ' + gen('expr') + '\n' + block({}) + (chance(0.3) ? '\n' + pad + 'elif ' + gen('expr') + '\n' + block({}) : '') + (chance(0.4) ? '\n' + pad + 'else\n' + block({}) : '') + '\n' + pad + 'end',
    repeat: () => 'repeat ' + pick(['0', '1', '3', gen('expr')]) + '\n' + block({ loop: true }) + '\n' + pad + 'end',
    for: () => { const xs = chance(0.8) ? kinds.l() : gen('expr'), v = newName(), i = chance(0.3) ? newName() : ''; return 'for ' + v + ' in ' + xs + (i ? ' as ' + i : '') + '\n' + block({ loop: true, vars: at.vars.concat(v, i || []) }) + '\n' + pad + 'end'; },
    while: () => { const v = newName(); at.vars.push(v); return 'let ' + v + ' = ' + pick(['0', '3']) + '\n' + pad + 'while ' + v + ' > 0\n' + pad + '  ' + v + ' = ' + v + ' - 1\n' + block({ loop: true }) + '\n' + pad + 'end'; },
    def: () => { const f = newName(), p = params(), d = { f, ps: p.names, need: p.names.filter(x => !x.set).length, done: false }; const body = within({ loop: false, def: true, vars: p.names.map(x => x.nm) }, () => block({})); defs.push(d); d.done = true; return 'def ' + f + '(' + p.text + ')\n' + body + '\n' + pad + 'end'; },
    command: () => commands ? commands(r) : 'say ' + gen('expr'),
    statement: () => {
      if (at.loop && chance(0.05)) return pick(['break', 'continue']); if (at.def && chance(0.25)) return chance(0.1) ? 'return' : 'return ' + gen('expr');
      const ways = ['let', 'let', 'let', 'assign', 'say', 'say', 'command', 'call'].concat(deep < 3 ? ['if', 'for', 'repeat', 'while'] : []), w = pick(ways); ++deep;
      try { return w === 'say' ? (chance(0.02) ? 'fail ' : 'say ') + gen('expr') : gen(w); } finally { --deep; }
    },
  };
  const word = (a, b) => a && b && (/[\w"]$/.test(a) && /^[\w"]/.test(b) || a.endsWith('.') && b[0] === '.') ? a + ' ' + b : /[,:?=<>+*/%|!]$/.test(a) || /^[?=<>+*/%|!]/.test(b) || /^(for|in|as|if|and|or|not|by)\b/.test(b) ? a + ' ' + b : a + b;
  let nest = 0; // (how many expressions, one in another: past three, the plainest)
  function gen(name) {
    const inner = name === 'expr' || name === 'sum' || name === 'or';
    if (inner && nest > 2) return chance(0.5) ? own.name() : own.number();
    if (inner) ++nest; try { return own[name] ? own[name]() : grammarOf(name); } finally { if (inner) --nest; }
  }
  function grammarOf(name) {
    if (!rules[name]) throw Error('the grammar has no rule ' + name); const often = OFTEN[name], p = rules[name]; if (!often) return part(p); let n = r() * often.reduce((a, b) => a + b, 0), i = 0; while ((n -= often[i]) > 0) ++i; return part(p.or[i]);
  }
  function part(p) {
    if (p.lit !== undefined) return /^[a-z]+$/.test(p.lit) && !/^(true|false|none|song|here)$/.test(p.lit) ? ' ' + p.lit + ' ' : p.lit;
    if (p.ref) return gen(p.ref);
    if (p.seq) return p.seq.map(part).reduce(word, '');
    if (p.or) return part(pick(p.or));
    if (p.opt) return chance(0.12) ? part(p.opt) : '';
    let s = ''; if (p.many) while (chance(0.15)) s = word(s, part(p.many)); return s;
  }
  const n = 2 + Math.floor(r() * size);
  for (let i = 0; i < n; ++i) { out.push(chance(0.2) ? gen('def') : gen('statement')); }
  if (tests && chance(0.5)) out.push('test "' + newName() + '"\n  expect ' + gen('or') + '\nend');
  return out.join('\n').replace(/(?<=\S) +/g, ' ') + '\n';
}
/** a script with one of its words gone, said twice, changed for another, or two changed about */
export function spoilt(src, seed) {
  const r = random(seed), tk = src.match(/"(?:\\.|[^"\\\n])*"|\w+|\s+|[^\w\s]/g) || [], i = Math.floor(r() * tk.length), j = Math.floor(r() * tk.length), how = Math.floor(r() * 4);
  if (how === 0) tk.splice(i, 1); else if (how === 1) tk.splice(i, 0, tk[i]); else if (how === 2) tk[i] = tk[j]; else [tk[i], tk[j]] = [tk[j], tk[i]];
  return tk.join('');
}

/** what a command of the graph (ui/spl/commands.json) is given, by the kind the graph says: mostly right, sometimes not */
export function commandMaker(commands) {
  const TEXT = ['""', '"BASS"', '"0"', '"nowhere"', '"3 beats"', '"C4 E4"'], WILD = ['none', '-1', '1e9', '0.5', '"x"', '[]', '{}', '[none]', '{a: [1]}', 'true', '1..4'];
  return (id, r) => {
    const pick = xs => xs[Math.floor(r() * xs.length)], c = commands[id];
    const value = a => {
      if (r() < 0.12) return pick(WILD);
      if (a.choices?.length && r() < 0.9) { const v = pick(a.choices); return JSON.stringify(v?.value ?? v?.label ?? v); }
      const kind = pick(String(a.type).replace('?', '').split('|')), low = a.min ?? 0, high = Math.min(a.max ?? low + 4, low + 127);
      return kind === 'int' ? String(Math.floor(low + r() * (high - low + 1))) : kind === 'num' ? String(+(low + r() * (high - low)).toFixed(2)) : kind === 'bool' ? pick(['true', 'false'])
        : kind === 'list' ? (/note/i.test(a.name) ? '[{s: 0, n: ' + pick([0, 3, 60, 67]) + ', l: 2, v: 100}]' : pick(['[]', '[0, 1]', '["BASS"]', '[[0, 60, 2]]'])) : kind === 'obj' ? pick(['{}', '{value: 3}', '{name: "X"}']) : kind === 'str' ? pick(TEXT) : pick(['0', '1', ...TEXT]);
    };
    return id + (c.args || []).filter(a => !a.optional || r() < 0.4).map(a => ' ' + (a.word || a.name) + '=' + value(a)).join('');
  };
}
