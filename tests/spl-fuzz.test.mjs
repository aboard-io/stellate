// SPL against scripts nobody would write (tools/spl/programs.mjs, from the grammar the manual prints). Each is read, laid
// out, checked by the linter and run in three places that must agree: at the top of a script, in a loop and in a
// function, which are run by two back ends. Then every script of the library with a word spoilt. A script may be wrong:
// what it may not do is end in anything but a sentence of SPL's, with its line.
//   node tests/spl-fuzz.test.mjs              the same scripts each time, half a minute
//   node tests/spl-fuzz.test.mjs 5000 20000   20000 more, from seed 5000; what fails is printed with its seed
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { grammar, program, spoilt } from '../tools/spl/programs.mjs';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
globalThis.window = globalThis.window || {};
for (const f of ['micro', 'spl', 'spl-lint', 'spl-fmt']) require(ui + 'os/core/' + f + '.js');
const { S88Spl: Spl, S88SplFmt: Fmt, S88SplLint: Lint } = window;
const [from = 1, many = 6000] = process.argv.slice(2).map(Number), rules = grammar(), t0 = Date.now();
const song = { bpm: 120, name: 'x', tracks: [{ name: 'DRUMS', notes: [{ s: 0, n: 1 }] }] };
const host = () => ({ song: () => structuredClone(song), here: () => ({ track: 0 }), has: () => false, check: () => [], exec: () => false, whyNot: () => 'no commands here', lib: () => null, steps: 20000 });
const lintHost = { parse: Spl.parse, near: Spl.nearby, builtins: Spl.FUNCS, lib: () => null, command: () => undefined, commands: () => [], natives: [] };
/** words of JavaScript's own in an error: something got through that SPL did not look at */
const LEAK = /undefined(?! in SPL)|is not a function|not iterable|Cannot (read|set|convert|mix|access)|Invalid (array|string|count)|\[object|Unexpected|before initialization|Assignment to|reading '/;
const bad = [], no = (seed, what, src) => { if (bad.length < 12) bad.push('seed ' + seed + ': ' + what + '\n' + src.split('\n').map(l => '    ' + l).join('\n')); };
/** a parsed script as text, without its lines and how it was written */
const shape = src => JSON.stringify(Spl.parse(src), (k, v) => (k === 'line' || k === 'raw' || k === 'text' ? undefined : v));
const sentence = (seed, r, src) => { const n = src.split('\n').length; if (!r.error || LEAK.test(r.error) || !(r.line >= 1 && r.line <= n)) no(seed, 'line ' + r.line + ' of ' + n + ': ' + r.error, src); };
const said = (r, off) => (r.ok ? 'ok' : (r.line - off) + ': ' + r.error.replace(/ here\. A function sees.*/, '')) + ' | ' + r.out.join(' | ');

let ran = 0, whole = 0;
for (let seed = from; seed < from + many; ++seed) {
  let src; try { src = program(seed, { rules }); } catch (e) { no(seed, 'the maker: ' + e.message, ''); continue; }
  try {
    const p = Spl.parse(src); if (!p.ok) { no(seed, 'a script of the grammar is not read: line ' + p.line + ': ' + p.error, src); continue; }
    const tidy = Fmt.format(src); if (Fmt.format(tidy) !== tidy) no(seed, 'laid out twice, it changes', src); if (shape(tidy) !== shape(src)) no(seed, 'laid out, it is another script', src);
    for (const f of Lint.lint(src, lintHost)) if (LEAK.test(f.text)) no(seed, 'the linter: ' + f.text, src);
    const r = await Spl.run(src, host()); ++ran; if (r.ok) ++whole; else sentence(seed, r, src);
    // the same lines in a loop, and in a function
    if (!/^def /m.test(src) && !/more than \d+ steps|deep at most|without an end/.test(r.error || '')) for (const [head, tail] of [['for turn_ in [0]\n', 'end\n'], ['def whole_()\n', 'end\nwhole_()\n']]) {
      const q = await Spl.run(head + src + tail, host()); if (/more than \d+ steps/.test(q.error || '')) continue;
      if (said(q, 1) !== said(r, 0)) no(seed, 'at the top it says\n  ' + said(r, 0).slice(0, 300) + '\nand after "' + head.trim() + '"\n  ' + said(q, 1).slice(0, 300), src);
    }
  } catch (e) { no(seed, 'it threw ' + String(e.stack).split('\n').slice(0, 3).join(' '), src); }
}
if (whole < many / 12) bad.push('too few of the scripts run to their end to say much: ' + whole + ' of ' + ran);

// the library's own scripts, a word of each spoilt
let spoiled = 0;
const files = readdirSync(ui + 'spl', { recursive: true }).filter(f => f.endsWith('.spl')).sort();
for (const [i, f] of files.entries()) for (let k = 0; k < 2; ++k) {
  const seed = from * 7919 + i * 2 + k, src = spoilt(readFileSync(ui + 'spl/' + f, 'utf8').slice(0, 6000), seed); ++spoiled;
  try { const p = Spl.parse(src); if (!p.ok) sentence(f, p, src.length > 900 ? src.split('\n').map((l, n) => (Math.abs(n + 1 - p.line) < 3 ? l : '')).join('\n') : src); else Lint.lint(src, lintHost); Fmt.format(src); }
  catch (e) { no(f + ' ' + seed, 'it threw ' + String(e.stack).split('\n').slice(0, 3).join(' '), src.slice(0, 200)); }
}
if (bad.length) console.log(bad.join('\n\n'));
console.log((bad.length ? 'FAIL ' : 'ok   ') + ran + ' scripts from the grammar read, laid out, checked and run three ways (' + whole + ' to their end), ' + spoiled + ' spoilt ones, in ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(bad.length ? 1 : 0);
