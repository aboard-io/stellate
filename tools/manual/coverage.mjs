// How much of the program the manual covers: each thing facts.mjs finds, and whether it has a sentence, an example and an
// entry. What is left out on purpose is in data/explained.json with its reason, and is counted apart.
//   node tools/manual/coverage.mjs              the counts, and what is missing
//   node tools/manual/coverage.mjs --sheet cmd-note    all that is known of one page's items, to write their sentences from
import { existsSync, readFileSync } from 'node:fs';
import { pages, words } from './ref.mjs';
import { facts, root } from './facts.mjs';

const said = new URL('./data/explained.json', import.meta.url), explained = existsSync(said) ? JSON.parse(readFileSync(said, 'utf8')) : [];
export async function coverage() {
  const made = await pages(), F = await facts(), total = {}, add = (k, n) => { total[k] = (total[k] || 0) + n; };
  add('command', F.commands.length); add('argument', F.commands.filter(c => c.spl).reduce((n, c) => n + c.args.length, 0)); add('example', F.commands.filter(c => c.spl).length + F.functions.length + Object.values(F.libraries).filter(l => !l.screen).reduce((n, l) => n + Object.keys(l.funcs).length, 0));
  add('function', F.functions.length); add('library function', Object.values(F.libraries).filter(l => !l.screen).reduce((n, l) => n + Object.keys(l.funcs).length, 0)); add('REPL command', F.repl.length);
  for (const t of Object.values(F.tables)) { add(t.name, t.items.length); const n = t.items.reduce((n, i) => n + (i.params || []).length, 0); if (n) add(t.name + ' control', n); }
  const by = {}, out = []; for (const [k, id] of made.miss) { const e = explained.find(x => (x.kind === k || x.kind === '*') && new RegExp('^(?:' + x.match + ')$').test(id)); if (e) { (by[k] = by[k] || { missing: 0, explained: 0 }).explained++; continue; } (by[k] = by[k] || { missing: 0, explained: 0 }).missing++; out.push([k, id]); }
  return { total, by, missing: out, left: made.left, pages: made.pages, explained };
}
if (process.argv[1] && process.argv[1].endsWith('coverage.mjs')) {
  const at = process.argv.indexOf('--sheet');
  if (at > 0) {
    const F = await facts(), name = process.argv[at + 1], out = {};
    if (name.startsWith('cmd-')) for (const c of F.commands.filter(c => (name === 'cmd-screen' ? !c.spl : c.spl && 'cmd-' + c.page === name))) out[c.id] = { label: c.label, tip: c.tip, args: Object.fromEntries(c.args), range: c.range || undefined, example: (words.examples[c.id] || {}).src || null };
    else if (name.startsWith('lib-')) { const L = F.libraries[name.slice(4)]; console.log(L.comment); for (const [f, d] of Object.entries(L.funcs)) out[f] = { params: d.params, comment: d.comment, source: d.source.slice(0, 700) }; }
    else for (const i of (F.tables[name.replace(/^(ref|words)-/, '')] || F.tables[name.replace(/^words-/, '') + '-words'] || { items: F.repl }).items) out[i.name || i.cmd] = i;
    console.log(JSON.stringify(out, null, 1));
  } else {
    const r = await coverage(), n = r.missing.length, sum = Object.values(r.total).reduce((a, b) => a + b, 0);
    for (const k of new Set([...Object.keys(r.total), ...Object.keys(r.by)])) { const b = r.by[k] || { missing: 0, explained: 0 }; console.log(k.padEnd(22) + String(r.total[k] ?? '').padStart(6) + String(b.missing).padStart(7) + ' missing' + (b.explained ? ', ' + b.explained + ' explained' : '')); }
    if (process.argv.includes('--list')) for (const [k, id] of r.missing) console.log(k + ': ' + id);
    for (const [k, id] of r.left) console.log('nothing is called this: ' + k + ' ' + id);
    console.log(sum + ' items, ' + n + ' sentences missing, ' + r.left.length + ' for things that are not there');
    if (process.argv.includes('--check') && (n || r.left.length)) process.exit(1);
  }
  process.exit(0);
}
