// How SPL is written: which words, forms, functions, commands and arguments the scripts use, and which nothing does.
//   node tools/spl-survey.mjs           the counts, as docs/SPL-REVIEW.md gives them
//   node tools/spl-survey.mjs --json    all of them, by name
// It reads every script under ui/spl with the language's own reader, and runs none.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), DIR = join(ROOT, 'ui/spl');
const files = d => readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? files(join(d, f.name)) : f.name.endsWith('.spl') ? [join(d, f.name)] : []));

const count = () => { const m = new Map(); return { add: (k, n = 1) => m.set(k, (m.get(k) || 0) + n), of: k => m.get(k) || 0, all: () => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), size: () => m.size }; };

export async function survey() {
  const H = createRequire(import.meta.url)('../tests/headless.js').boot();
  await H.ready;
  const { S88Spl: P, S88App: A } = globalThis.window;
  const S = { files: 0, lines: 0, bad: [], words: count(), forms: count(), funcs: count(), commands: count(), args: count(), argOf: new Map(), blocks: count(), uses: count(), own: count(), calls: count(), libs: new Map(), wordValues: count() };
  const walk = (x, f) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { for (const y of x) walk(y, f); return; } if (x.k) f(x); for (const k of Object.keys(x)) if (!['cs', 'lets', 'params'].includes(k)) walk(x[k], f); };
  for (const path of files(DIR)) {
    const src = readFileSync(path, 'utf8'), rel = path.slice(DIR.length + 1, -4), p = P.parse(src);
    S.files++; S.lines += src.split('\n').length;
    if (!p.ok) { S.bad.push(rel + ':' + p.line + ' ' + p.error); continue; }
    // (what the reader takes apart, such as a pipe or an f-string's sign, is counted in the text, its strings and comments out)
    const code = src.split('\n').map(l => l.replace(/f"(?:\\.|[^"\\])*"/g, 'FSTRING').replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/#.*$/, ''));
    for (const l of code) {
      const w = /^\s*([a-z]\w*)\b(?!\s*[=.(])/.exec(l)?.[1]; if (w) S.words.add(w);
      const b = /^\s*(effect|mangle|clipmangle|panel|rack|voice|game|dsp)\s+(?:""|\w)/.exec(l)?.[1]; if (b) S.blocks.add(b);
      for (const [name, re] of [['pipe |', / \| /g], ['f"..."', /FSTRING/g], ['a..b', /\w\.\.[=\w(]/g], ['range()', /\brange\(/g], ['lambda =>', /=>/g], ['call(f, x)', /\bcall\(/g], ['"" + x', /"" \+|\+ ""/g], ['str(x)', /\bstr\(/g], ['spread ...', /\.\.\.\w|\.\.\.[[{(]/g], ['use as', /^\s*use "" as/g], ['export', /^\s*export /g], ['type hint', /\w: (num|str|list|map|bool|fn|any)\b/g], ['let [a, b]', /^\s*let\s*[[{]/g], ['x ?? y', /\?\?/g], ['a ? b : c', / \? /g], ['none', /\bnone\b/g]])
        { const n = (l.match(re) || []).length; if (n) S.forms.add(name, n); }
    }
    for (const u of p.uses) S.uses.add(u);
    const lib = rel.startsWith('libraries/') && !rel.endsWith('.test') ? rel.slice(10) : null;
    if (lib) S.libs.set(lib, Object.keys(p.defs));
    S.own.add('def', Object.keys(p.defs).length); S.own.add('test', p.tests.length);
    const see = n => {
      if (n.k === 'fn') S.funcs.add(n.f);
      if (n.k === 'arrop') { S.funcs.add(n.f); if (n.fn?.k === 'var') S.calls.add(n.fn.n); }
      if (n.k === 'var') S.calls.add(n.n);
      if (n.k === 'call') { S.calls.add(n.f); if (n.kw) S.forms.add('f(x, name=y)'); }
      if (n.k === 'comp') S.forms.add('[e for x in xs]');
      if (['if', 'for', 'while', 'repeat'].includes(n.k)) S.forms.add('loop or choice: ' + n.k);
      if (n.k === 'cmd') {
        S.commands.add(n.id);
        for (const [k, e] of Object.entries(n.args)) {
          S.args.add(k); (S.argOf.get(k) || S.argOf.set(k, count()).get(k)).add(n.id);
          if (k === 'value' && e.k === 'lit') S.wordValues.add(typeof e.v);
        }
      }
    };
    walk(p.prog, see); for (const d of Object.values(p.defs)) { walk(d.body, see); walk((d.params || []).map(x => x.default), see); }
    for (const t of p.tests) { const q = P.parse(t.text); if (q.ok) { walk(q.prog, see); } }
  }
  S.known = A.splCommands().slice(); S.builtins = P.FUNCS; S.info = globalThis.window.S88C;
  return S;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const S = await survey(), top = (c, n) => c.all().slice(0, n).map(([k, v]) => k + ' ' + v).join(', ');
  const print = (k, v) => console.log(k + '\n  ' + v + '\n');
  const defined = new Map(); for (const [l, fs] of S.libs) for (const f of fs) (defined.get(f) || defined.set(f, []).get(f)).push(l);
  if (process.argv.includes('--json')) {
    process.stdout.write(JSON.stringify({ ...Object.fromEntries(['words', 'forms', 'funcs', 'commands', 'args', 'blocks', 'uses', 'calls'].map(k => [k, Object.fromEntries(S[k].all())])), argOf: Object.fromEntries([...S.argOf].map(([k, c]) => [k, Object.fromEntries(c.all())])), libraries: Object.fromEntries(S.libs) }, null, 1) + '\n', () => process.exit(0));
  } else {
    print('Files', S.files + ' scripts, ' + S.lines + ' lines, ' + S.own.of('def') + ' functions, ' + S.own.of('test') + ' tests; not read: ' + (S.bad.join('; ') || 'none'));
    print('Words that begin a line', top(S.words, 60)); print('Forms', top(S.forms, 60)); print('Blocks', top(S.blocks, 20));
    print('Built-in functions', top(S.funcs, 80)); print('Built-in functions nothing uses', S.builtins.filter(f => !S.funcs.of(f)).join(', '));
    print('Commands', S.commands.size() + ' of ' + S.known.length + ' used: ' + top(S.commands, 50));
    print('Commands used that there are not', S.commands.all().map(x => x[0]).filter(c => !S.known.includes(c)).join(', ') || 'none');
    print('Arguments', top(S.args, 60));
    print('One letter', [...S.argOf].filter(([k]) => k.length === 1).map(([k, c]) => k + ' (' + S.args.of(k) + ' in ' + c.size() + ' commands: ' + top(c, 6) + ')').join('\n  '));
    print('A literal value', top(S.wordValues, 5)); print('Libraries used', top(S.uses, 120));
    print('Libraries nothing uses', [...S.libs.keys()].filter(l => !S.uses.of(l) && !S.uses.of(l.replace('modular/', ''))).join(', '));
    print('One name in two libraries', [...defined].filter(([f, l]) => l.length > 1 && !f.startsWith('_')).map(([f, l]) => f + ' (' + l.join(', ') + ')').join('; '));
    const dead = [...defined.keys()].filter(f => !S.calls.of(f)); print('Library functions no script or library calls by name', dead.length + ' of ' + defined.size + ': ' + dead.slice(0, 80).join(', '));
    process.exit(0);
  }
}
