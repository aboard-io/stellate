// One inventory for the interpreter and generated functions. Seed a session
// outside the measurement so making a big input cannot pay for reading it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const window = { S88Chords: { parseKind: () => null } };
vm.runInNewContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), { window });
const P = window.S88Spl;
const walks = [
  'list(n,0)', 'slice(xs,0)', 'join(xs)', 'split(s,"0")', 'reverse(xs)', 'reverse(s)', 'sum(xs)',
  'sort(xs)', 'keys(m)', 'len(m)', 'copy(m)', 'copy(xs)', 'fill(m,m)', 'fill(xs,xs)',
  'fill(shared,shared)', 'copy(shared)', 'join(shared)', 'sort(shared)', 'str(shared)',
  'fill(tree,tree)', 'copy(tree)', 'str(tree)', 'join([tree])', 'f"{tree}"', '"" + tree',
  'xs + xs', 's + s', 'xs["absent"]', 'has(xs,1)', 'index(xs,1)', 'has(s,"x")', 'index(s,"x")',
  'm[s]', 'has(m,s)', 'upper(s)', 'lower(s)', 'trim(s)', 'num(s)', 'read_kind(s)', 'kind_tones(s)', 'scale_steps(s)',
  'knobvalue(c,s)', '0..n', '[...xs]', '{...m}', '[v for v in xs]', '[v for v in m]', '[v for v in s]',
  ...['<','>','<=','>=','==','!='].map(op => 's ' + op + ' other'),
  ...['map','filter','find','any','all'].map(f => f + '(xs, abs)'),
];
const fixed = [
  'type(tree)', 'pick(xs)', 'len(xs)', 'len(s)', 'xs[0]', 's[0]', 'push([],tree)', 'pop([tree])',
  'rand()', 'seed(1)', 'randint(1,n)', 'n - 1', 'n * 2', 'n / 2', 'n % 2', '-n', 'not tree',
  'tree ? n : 0', 'n | abs', 'tree and true', 'tree or false', 'tree ?? 0', ...P.NUMS.map(f => f + '(1,1,2)'),
];
function input(n, steps = P.MAX_STEPS_LIVE, leaf = 0) {
  const session = P.session({ steps });
  let tree = [leaf];
  for (let i = 1; i < n; i *= 2) tree = [tree,tree];
  const s = '0'.repeat(n);
  const values = { n, tree, shared: Array(n).fill([0]), s, other: s.slice(1)+'1', xs: Array(n).fill(0),
    m: Object.fromEntries(Array.from({length:n}, (_,i) => [i,i])),
    c: {low:0,high:10,unit:'',scale:'steps'} };
  for (const [k,v] of Object.entries(values)) session.sess().vars.set(k,v);
  return session;
}
test('every built-in is classified by cost', () => {
  const names = [...walks,...fixed].flatMap(e => [...e.matchAll(/\b(\w+)\(/g)].map(m => m[1]));
  assert.deepEqual([...P.FUNCS].filter(f => !names.includes(f)), []);
});
for (const compiled of [false,true]) test('work scales with visits, compiled=' + compiled, async () => {
  const small = input(128), big = input(4096), errors = [];
  for (const expr of [...walks,...fixed]) {
    const body = 'let result = ' + expr;
    const src = compiled ? 'repeat 1\n' + body + '\nend' : body;
    const start = performance.now();
    const a = await small.run(src), middle = performance.now();
    const b = await big.run(src), end = performance.now();
    const smallMs = middle - start, bigMs = end - middle;
    // Allow for compilation, GC and scheduler jitter on a shared machine.
    const timeLimit = 50 + (smallMs + 0.05) * Math.max(1, b.steps / a.steps) * 4;
    if (!a.ok || !b.ok || (walks.includes(expr) ? b.steps < 4096/64 || b.steps < 8*a.steps || b.steps > 100*a.steps : b.steps > a.steps + 10)
        || bigMs > timeLimit) errors.push({expr, small:a.steps, big:b.steps, error:b.error, smallMs, bigMs});
  }
  assert.deepEqual(errors, []);
});
test('shared values cannot escape through coercion, lookup or nested comparison', async () => {
  for (const expr of ['m[tree] = 1','let v = m[tree]','say num(tree)','say read_kind(tree)','say knobvalue(c,tree)',
    'say slice(xs,tree)','say map([tree],abs)','let v = fill(tree,tree)','let v = xs["absent"]',
    'let v = has([s,s],other)','let v = index([s,s],other)','let v = [{name:s}][other]']) {
    const r = await input(8192,100).run(expr);
    assert.ok(!r.ok && /steps|number|text/.test(r.error), expr+' '+r.error);
  }
  for (const expr of ['m[tree] = 1','say m[tree]','say upper(s)','say str([s])','say s + "!"','say f"{s}!"']) {
    const run = input(16384, P.MAX_STEPS_LIVE, '12345678');
    run.sess().vars.set('s','ß'.repeat(P.MAX_LEN));
    const r = await run.run(expr);
    assert.match(r.error || '',/text holds/,expr);
  }
});

test('text and collection boundaries hold before expansion', async () => {
  const run = input(256);
  const top = 'a'.repeat(P.MAX_LEN);
  assert.match((await run.run('let literal = "'+top+'!"')).error || '', /text holds/);
  assert.match((await run.run('let many = split("'+','.repeat(P.MAX_LEN)+'", ",")')).error || '', /list holds/);
  assert.equal((await run.run('let m1 = {}\nm1[[1,2]] = 9\nsay [m1[[1,2]], has(m1,[1,2]), keys(m1)]')).out[0], '[9, true, ["1,2"]]');
  assert.equal(P.show(['\n', '"', '😀', '\udc00']), '["\\n", "\\"", "😀", "\\udc00"]');
  for (const src of ['let v = ['+'1,'.repeat(300)+'1]', 'let v = {'+Array.from({length:300},(_,i)=>'k'+i+':1').join(',')+'}']) {
    for (const code of [src, 'repeat 1\n'+src+'\nend']) assert.match((await input(1,100).run(code)).error || '', /steps/);
  }
});

test('join pays for every copy of its separator', async () => {
  const r = await input(256, 2000).run('let v = join(list(256,""),s)');
  assert.match(r.error || '', /steps/);
});

test('work in a saved callable still belongs to its run', async () => {
  const r = await P.run('let f = x => fill(x,x)', { steps:100 }, input(1).sess());
  assert.ok(r.ok);
  assert.throws(() => r.call('fill',[Array(200),Array(200)]), /steps/);
});

test('a run that resumes after a command pays for its own work', async () => {
  for (const compiled of [false, true]) {
    const gate = Promise.withResolvers(), pending = Promise.withResolvers();
    const host = (steps, wait) => ({ steps, has: () => true, check: () => [], exec: () => wait.promise });
    const body = 'song.init\nlet v = fill(tree,tree)';
    const a = P.run(compiled ? 'repeat 1\n'+body+'\nend' : body, host(100,gate), input(256).sess());
    const b = P.run('song.init', host(100000,pending));
    gate.resolve(true);
    const r = await a;
    pending.resolve(true);
    assert.ok((await b).ok);
    assert.match(r.error || '', /steps/);
  }
});

vm.runInNewContext(readFileSync(new URL('../ui/os/core/spl-test.js', import.meta.url), 'utf8'), { window });
for (const compiled of [false, true]) test('expect pays for shared subtrees and text, compiled=' + compiled, async () => {
  const run = input(4096, 100);
  const vars = run.sess().vars;
  vars.set('twin', structuredClone(vars.get('tree')));
  for (const expr of ['tree is twin', 'tree == twin', '[tree] has twin', 's is s', 's == s', 's != other',
    's < other', 's <= other', 'other > s', 'other >= s', '"text" has tree', 'm has tree', 's has "0"']) {
    const code = 'expect ' + expr;
    const r = await run.run(compiled ? 'repeat 1\n' + code + '\nend' : code);
    assert.match(r.error || '', /more than 100 steps/, expr + ': ' + r.error);
  }
});
test('expect bounds nesting, including cycles and partial maps', async () => {
  const run = input(1);
  for (const expr of ['a is b', 'a has b', 'a == b']) {
    const r = await run.run('let a = {}\na.x = a\nlet b = {}\nb.x = b\nexpect ' + expr);
    assert.match(r.error || '', /deep/, expr + ': ' + r.error);
  }
  const r = await run.run('let a = []\npush(a,a)\nlet b = []\npush(b,b)\nexpect a is b');
  assert.match(r.error || '', /deep/);
});
test('expect bounds rendering before coercion', async () => {
  const run = input(16384, P.MAX_STEPS_LIVE, '12345678');
  for (const expr of ['1 near 2 within tree', '1 between tree and 2', '(1 / 0) fails tree', '"abc" has tree', '{} has tree', '[[0,tree]] plays [[0,60]]']) {
    const r = await run.run('expect ' + expr);
    assert.match(r.error || '', /text holds/, expr + ': ' + r.error);
  }
});


test('expect uses the same text and key rules as expressions', async () => {
  const run = input(1);
  const result = await run.run('expect {a:{b:1,c:2}} has {a:{b:1}}\nexpect "[1, 2]" has [1,2]\nexpect {"1,2":3} has [1,2]');
  assert.ok(result.ok, result.error);
  run.sess().vars.set('letters', 'İ'.repeat(P.MAX_LEN));
  assert.match((await run.run('expect (1 / 0) fails letters')).error || '', /text holds/);
});
