// The specification keeps its promises: every section number a comment in the code cites is a heading of
// docs/STELLATE88.md or docs/machine/*.md, the contents by number match those headings, and every relative link in
// those files (with its #heading) leads somewhere.
//   node tests/spec-sections.test.mjs            check
//   node tests/spec-sections.test.mjs --write    write the contents by number again, then check
//   node tests/spec-sections.test.mjs --run      also run every spl example through tools/spl.js (a minute or so)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FRONT = 'docs/STELLATE88.md', PARTS = 'docs/machine';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let failures = 0;
const check = (ok, what, list = []) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + what);
  if (!ok) { ++failures; list.slice(0, 40).forEach(x => console.log('     ' + x)); }
};

// ---- the headings, as GitHub links them: a repeated one gets -1, -2
const slugOf = h => h.trim().toLowerCase().replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const unfenced = text => { let on = false; return text.split('\n').map(l => { if (/^\s*```/.test(l)) { on = !on; return ''; } return on ? '' : l; }); };
const headingsOf = text => {
  const seen = new Map(), out = [];
  unfenced(text).forEach(l => {
    const m = /^(#{1,6})\s+(.*?)\s*$/.exec(l); if (!m) return;
    const base = slugOf(m[2]), n = seen.get(base) || 0; seen.set(base, n + 1);
    const num = /^(\d+(?:\.\d+)*)\.?\s+(.*)$/.exec(m[2]);
    out.push({ level: m[1].length, slug: n ? base + '-' + n : base, num: num ? num[1] : null, title: num ? num[2] : m[2] });
  });
  return out;
};
const parts = fs.readdirSync(path.join(ROOT, PARTS)).filter(f => f.endsWith('.md')).sort().map(f => PARTS + '/' + f);
const files = [FRONT, ...parts];

// ---- the contents by number
const sections = files.flatMap(f => headingsOf(read(f)).filter(h => h.num !== null).map(h => ({ ...h, file: f })));
const href = s => (s.file === FRONT ? '' : path.relative('docs', s.file)) + '#' + s.slug;
const byNumber = (a, b) => { const x = a.num.split('.').map(Number), y = b.num.split('.').map(Number); for (let i = 0; i < 4; ++i) { const d = (x[i] ?? -1) - (y[i] ?? -1); if (d) return d; } return 0; };
const tops = sections.filter(s => !s.num.includes('.')).sort(byNumber);
const twice = new Set(tops.filter((s, i) => i && tops[i - 1].num === s.num).map(s => s.num));
// a part belongs to the section it stands under in its file (17 and 50 are each two sections)
const under = new Map(tops.map(t => [t, []]));
files.forEach(f => { let top = null; sections.filter(s => s.file === f).forEach(s => { if (!s.num.includes('.')) top = s; else if (top && under.has(top)) under.get(top).push(s); }); });
const table = ['| No. | Section | Parts |', '| --- | --- | --- |', ...tops.map(t =>
  `| ${t.num}${twice.has(t.num) ? ' (used twice)' : ''} | [${t.title}](${href(t)}) | ${under.get(t).sort(byNumber).map(s => `[${s.num}](${href(s)})`).join(' ')} |`)].join('\n');
const MARK = /(<!-- sections -->\n)[\s\S]*?(<!-- \/sections -->)/;
if (process.argv.includes('--write')) fs.writeFileSync(path.join(ROOT, FRONT), read(FRONT).replace(MARK, (_, a, b) => a + '\n' + table + '\n\n' + b));
check((MARK.exec(read(FRONT)) || [''])[0].includes('\n' + table + '\n'), 'the contents by number match the headings (--write makes them again)');

// ---- what the code cites: "docs/STELLATE88.md 43.8", "spec 13.6, 13.7", "section 60.4"
const NOT_OURS = [/^ui\/components\.js$/, /^tests\/daw\//, /^tools\/vox2_train\//, /^tools\/deploy\//, /^tests\/spec-sections/]; // ("section" there is another document's, or a sample text)
const NUMS = String.raw`(\d{1,2}(?:\.\d{1,2})*(?:(?:,\s*(?:and\s+)?|\s+and\s+|\s+to\s+)\d{1,2}(?:\.\d{1,2})+)*)(?![\d.]*\d|%)`;
const CITES = [new RegExp(String.raw`STELLATE88\.md[,)]?\s+(?:§|sections?\s+)?` + NUMS, 'g'), new RegExp(String.raw`\b(?:spec|[Ss]ections?|§)\s*` + NUMS, 'g')];
const have = new Set(sections.map(s => s.num)), missing = new Map();
let cited = 0;
execFileSync('git', ['ls-files', 'src', 'ui', 'tools', 'tests', 'wasm', 'CMakeLists.txt'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n')
  .filter(f => /\.(c|cpp|h|inc|mm|js|mjs|ts|py|sh|css|html|spl|s88|md|txt)$/.test(f) && !NOT_OURS.some(re => re.test(f)) && fs.existsSync(path.join(ROOT, f))).forEach(f => {
    const text = read(f).replace(/\n[ \t]*(?:\/\/|#|\*)[ \t]*/g, ' ');
    CITES.forEach((re, k) => {
      for (const m of text.matchAll(re)) {
        const before = text.slice(Math.max(0, m.index - 40), m.index);
        if (k && /[A-Z]\.md\)?[,;:]?\s*[^.]{0,20}$/.test(before) && !/STELLATE88\.md/.test(before)) continue; // (another document's section)
        for (const n of m[1].match(/\d+(?:\.\d+)*/g)) { ++cited; if (!have.has(n)) missing.set(n, [...(missing.get(n) || []), f]); }
      }
    });
  });
check(cited > 500, 'citations are found in the code (' + cited + ')');
check(!missing.size, 'every section the code cites is in the specification', [...missing].map(([n, fs_]) => n + ': ' + [...new Set(fs_)].slice(0, 4).join(', ')));

// ---- the links
const bad = [];
files.forEach(f => {
  const own = headingsOf(read(f)).map(h => h.slug);
  for (const m of unfenced(read(f)).join('\n').replace(/`[^`\n]*`/g, '').matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(m[1])) continue;
    const [to, hash] = m[1].split('#'), at = to ? path.posix.join(path.posix.dirname(f), to) : f;
    if (!fs.existsSync(path.join(ROOT, at))) { bad.push(f + ': ' + m[1]); continue; }
    if (hash && !(to ? headingsOf(read(at)).map(h => h.slug) : own).includes(hash)) bad.push(f + ': ' + m[1] + ' (no such heading)');
  }
});
check(!bad.length, 'every link leads somewhere', bad);

// ---- the examples
if (process.argv.includes('--run')) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88spec-')), wrong = [];
  let n = 0;
  files.forEach(f => { for (const m of read(f).matchAll(/```spl\n([\s\S]*?)```/g)) {
    const at = path.join(dir, 'x' + ++n); fs.writeFileSync(at + '.spl', m[1]);
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/spl.js'), at + '.spl', at + '.json'], { encoding: 'utf8', cwd: ROOT });
    if (r.status !== 0) wrong.push(f + ', example ' + n + ': ' + (r.stdout + r.stderr).trim().split('\n')[0]);
  } });
  fs.rmSync(dir, { recursive: true, force: true });
  check(n > 0 && !wrong.length, 'every spl example runs (' + n + ')', wrong);
}
console.log(failures ? failures + ' failed' : 'all passed');
process.exit(failures ? 1 : 0);
