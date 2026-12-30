// WHAT COMES NEXT IN SPL (docs/SPL-NEXT.md): counts it, and scores it.
//   node tools/spl_next.mjs           writes ui/spl/next.json from every tracked .spl file
//   node tools/spl_next.mjs --score   learns from nine files in ten and guesses the names in the tenth, beside the list the
//                                     Studio's editor offers now (ui/wb-ide.js getCompletions), at 0 to 3 letters typed
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), R = path.join(path.dirname(new URL(import.meta.url).pathname), '..'); globalThis.window = globalThis;
const N = need('../ui/spl-next.js'), files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.spl'], { cwd: R, maxBuffer: 1e8 }).toString().trim().split('\n').filter(f => fs.existsSync(path.join(R, f))).sort(), read = f => fs.readFileSync(path.join(R, f), 'utf8');
// a run of words is kept when three files or more have it, twelve times or more in all: what one file does is not a habit
/** @param {string[]} list */
function learn(list) {
  const all = new Map(), seen = new Map(); for (const f of list) { const one = new Map(); N.count(one, N.words(read(f))); for (const [k, m] of one) { seen.set(k, (seen.get(k) || 0) + 1); const to = all.get(k) || new Map(); for (const [x, v] of m) to.set(x, (to.get(x) || 0) + Math.min(v, 8)); all.set(k, to); } }
  /** @type {Record<string, (string | number)[]>} */
  const next = {};
  for (const [k, m] of [...all].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { let sum = 0; for (const v of m.values()) sum += v; if (seen.get(k) < 3 || sum < 12 || k.length > 60) continue; const top = [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).filter(([x, v]) => v > 1 && x.length < 40).slice(0, 6).map(([x, v]) => [x, Math.round(100 * v / sum)]).filter(x => x[1] > 0); if (top.length) next[k] = top.flat(); }
  // the common names on their own, for what is half typed: each in a share of 1000 files
  const own = new Map(); for (const f of list) for (const x of new Set(N.words(read(f)))) if (/^[A-Za-z_]\w{2,}$/.test(x)) own.set(x, (own.get(x) || 0) + 1);
  next[''] = [...own].filter(x => x[1] > 3).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 1500).flatMap(([x, v]) => [x, Math.max(1, Math.round(1000 * v / list.length))]);
  // a longer run that says no more than the shorter one it ends with is left out
  for (const k of Object.keys(next)) { const short = k.split(' ').slice(1).join(' '); if (short && next[short] && next[short][0] === next[k][0] && next[short].length === next[k].length && Math.abs(next[short][1] - next[k][1]) < 8) delete next[k]; }
  // Punctuation still counts in the context and in each probability.
  // Remove it only after ranking and shortening, so every visible word
  // keeps its original weight and all of its contexts.
  for (const [key, values] of Object.entries(next)) {
    const shown = values.filter((_, i) => /^[\w"]/.test(String(values[i - i % 2])));
    if (shown.length) next[key] = shown;
    else delete next[key];
  }
  // A few phrases have left the training set since the previous release.
  // Keep their published suggestions without double-counting a returning word.
  /** @type {Record<string, (string | number)[]>} */
  const previous = JSON.parse(read('tools/spl-next-legacy.json'));
  for (const [key, pairs] of Object.entries(previous)) {
    const row = next[key] ||= [];
    for (let i = 0; i < pairs.length; i += 2) {
      const word = pairs[i], weight = pairs[i + 1];
      if (typeof word === 'string' && typeof weight === 'number' && !row.includes(word))
        row.push(word, weight);
    }
  }
  return { about: 'which word follows which in the SPL here, in %: node tools/spl_next.mjs', next };
}
if (!process.argv.includes('--score')) {
  const b = learn(files), text = '{"about":' + JSON.stringify(b.about) + ',"next":{\n' + Object.entries(b.next).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}}\n';
  fs.writeFileSync(path.join(R, 'ui/spl/next.json'), text); console.log('ui/spl/next.json: ' + Object.keys(b.next).length + ' runs of words from ' + files.length + ' files, ' + Math.round(text.length / 1024) + ' KB');
} else {
  const test = files.filter((f, i) => i % 10 === 0), known = files.filter((f, i) => i % 10); N.use(learn(known)); delete window.S88SplNext; // (the editor's own list, as it was without this)
  window.S88L10n = (await import('../ui/lib/l10n/index.js')).default;
  for (const f of ['ui/os/core/spl.js', 'ui/wb-ide.js']) (0, eval)(read(f));
  const libs = known.filter(f => f.includes('/libraries/')); window.S88SplBridge = { LIB_NAMES: libs.map(f => path.basename(f, '.spl')), getLibSource: n => { const f = libs.find(x => path.basename(x, '.spl') === n); return f ? read(f) : ''; } };
  const groups = { 'every kind': () => true, 'without genres and scores': f => !/\/(genres|scores)\//.test(f) };
  for (const [name, ok] of Object.entries(groups)) {
    const tally = {}; let n = 0;
    for (const f of test.filter(ok)) {
      const text = read(f), spots = [...text.replace(/"(?:[^"\\\n]|\\.)*"|\/\/[^\n]*|#[^\n]*/g, m => ' '.repeat(m.length)).matchAll(/[A-Za-z_]\w{2,}/g)], step = Math.max(1, Math.floor(spots.length / 24));
      for (let i = step >> 1; i < spots.length; i += step) { ++n; const at = spots[i].index, word = spots[i][0];
        for (let l = 0; l < 4 && l < word.length; ++l) { const before = text.slice(0, at + l), now = window.S88Ide.getCompletions(before, before.length, before, '', 'music', 'spl').items.map(x => x.label), guess = N.next(before, { most: 14, names: true }).map(x => x.word), both = [...new Set(guess.concat(now))];
          for (const [who, list] of [['now', now], ['learnt', guess], ['together', both]]) { const t = (tally[who + l] ||= [0, 0, 0]); ++t[0]; if (list[0] === word) ++t[1]; if (list.slice(0, 5).includes(word)) ++t[2]; } } }
    }
    console.log('\n' + name + ': ' + n + ' names in ' + test.filter(ok).length + ' files it has not read. First / in the first five');
    for (const who of ['now', 'learnt', 'together']) console.log('  ' + who.padEnd(10) + [0, 1, 2, 3].map(l => { const t = tally[who + l]; return l + ' letters ' + Math.round(100 * t[1] / t[0]) + '% / ' + Math.round(100 * t[2] / t[0]) + '%'; }).join('   '));
  }
}
