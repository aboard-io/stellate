// The manual (ui/docs, docs/MANUAL-STANDARD.md): that it is to the standard, that the pages made from the code are what
// the code makes now, that nothing in the program is without its entry, that every example runs, and that the search finds
// things. Without a browser: that the reader works in one is tests/browser/docs.mjs.
//   node tests/manual.test.mjs            all of it, some minutes: the examples of the reference are run again, every one
//   node tests/manual.test.mjs NAME ...   those chapters: the standard, and their cells
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { root } from '../tools/manual/facts.mjs';
import { check, chapters } from '../tools/manual/check.mjs';
import { runChapter, runWrong, pathOf } from '../tools/manual/cells.mjs';
import { lists, order, index, search } from '../tools/docs_index.mjs';

const only = process.argv.slice(2), text = n => readFileSync(pathOf(n), 'utf8'), bad = [], docs = root + '/ui/docs/';
const say = (what, l) => { bad.push(...l); console.log((l.length ? 'NOT  ' : 'ok   ') + what + (l.length ? '\n  ' + l.slice(0, 40).join('\n  ') + (l.length > 40 ? '\n  and ' + (l.length - 40) + ' more' : '') : '')); };
const own = only.length ? only : chapters(), made = only.length ? [] : readdirSync(docs + 'ref').map(f => f.slice(0, -3));

say(own.length + ' chapters and ' + made.length + ' pages of the reference are to the standard', [...own.map(n => [n, false]), ...made.map(n => [n, true])].flatMap(([n, generated]) => check(text(n), n, { generated }).map(b => n + ':' + b.line + ' ' + b.why)));
{ const wrong = []; let cells = 0, said = 0;
  for (const n of own) { for (const r of await runChapter(n)) { ++cells; if (!r.ok) wrong.push(n + ' cell ' + r.n + ' (line ' + r.line + '): ' + r.error); } for (const r of await runWrong(text(n))) { ++said; if (r.got !== r.want) wrong.push(n + ' line ' + r.line + ': the message is "' + r.got + '", the page says "' + r.want + '"'); } }
  say(cells + ' cells of the chapters run, and ' + said + ' wrong scripts give the message the page says', wrong); }

if (!only.length) {
  const inBook = new Set(order().map(o => o.name)); say('every chapter is in the book, and every one the book names is written', [...chapters().filter(n => !inBook.has(n)).map(n => n + ' is not in ui/docs/book.json'), ...JSON.parse(readFileSync(docs + 'book.json', 'utf8')).parts.flatMap(p => (p.groups || [p]).flatMap(g => g.chapters || [])).filter(n => !inBook.has(n)).map(n => n + ' is not written')]);
  say('the index, the search and the lists are up to date (npm run manual)', lists().filter(([f, t]) => !existsSync(docs + f) || readFileSync(docs + f, 'utf8') !== t).map(([f]) => f));
  const list = index(), heads = new Map(list.map(d => [d.name, new Set(['', ...window.S88DocCells.read(text(d.name), d.name).heads.map(h => h.id), ...window.S88DocCells.read(text(d.name), d.name).cells.map(c => c.id)])])), lost = [];
  for (const d of list) for (const b of window.S88DocCells.read(text(d.name), d.name).blocks) for (const m of String(b.html || '').matchAll(/href="#\/docs\/([\w-]+)(?:\/([\w-]+))?"|src="docs\/(img\/[^"]+)"/g)) if (m[3] ? !existsSync(docs + m[3]) : !heads.has(m[1]) ? !['contents', 'search'].includes(m[1]) : !heads.get(m[1]).has(m[2] || '')) lost.push(d.name + ': ' + m[0]);
  say('every link leads to a chapter and a section, and every figure is there', [...new Set(lost)]);
  // (the engine of the search, on the text it has)
  createRequire(import.meta.url)('../ui/doc-search.js'); const S = window.S88DocSearch.make(list, search()), top = (q, n = 5) => S.find(q, { limit: n }).list.map(h => list[h.at].name + '/' + h.id), finds = (q, want, n) => (top(q, n).some(x => want.test(x)) ? [] : ['"' + q + '" gives ' + top(q, n).join(', ')]);
  say('the search finds a command, a function, a task, an effect, a word mistyped and the start of a word', [...finds('note.add', /^cmd-pattern\/note-add/, 1), ...finds('euclid', /^(functions|lib-|rhythm)/), ...finds('transpose notes', /^(notes|cmd-pattern|lib-notes)/), ...finds('reverb', /inserts|effects|mixing/), ...finds('revreb', /./), ...finds('how do I change the length of a pattern', /^notes\//, 3), ...finds('side chain', /./), ...(top('zzqqxx').length ? ['nonsense is found'] : [])]);
  // (these two run the program from the start, with the kept results put aside)
  const tool = (what, ...a) => { const r = spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }), out = (r.stdout + r.stderr).trim().split('\n'); say(what + ': ' + out[out.length - 1], r.status ? out.slice(0, 60) : []); return out; };
  const c = tool('nothing in the program is without its entry', 'tools/manual/coverage.mjs', '--list'), left = c.filter(l => /^(\w[\w ]*: |nothing is called)/.test(l)); say('coverage', left.map(l => 'no sentence, and no reason in tools/manual/data/explained.json: ' + l));
  tool('the song format is what the schema says', 'tools/manual/format.mjs', '--check');
  tool('the reference is what the code makes, and every example in it runs', 'tools/manual/ref.mjs', '--check', '--all');
}
console.log(bad.length ? bad.length + ' to put right' : 'the manual is right'); assert.ok(!bad.length); process.exit(0);
