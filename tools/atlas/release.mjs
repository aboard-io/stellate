// THE MAP'S OWN REPOSITORY, made from this one: its module, its page, its server, its tests and its
// notes, in the same folders, and nothing about Stellate. This repository stays the source: change
// things here, and run this again.
//   node tools/atlas/release.mjs <folder>
// It writes over the files it made last time (.made says which), and touches nothing else there. MIT
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TAKE = [
  'LICENSE', 'ui/lib/atlas/', 'ui/lib/surface/camera.js', 'ui/vendor/tlo/',
  'ui/atlas.html', 'ui/atlas-page.', 'ui/atlas-time.', 'tools/atlas/',
  'tests/atlas', 'tests/browser/atlas-', 'tests/fixtures/atlas/', 'tests/fixtures/kinds/',
  'docs/ZUI.md', 'docs/ZUI-DESIGN.md', 'docs/ZUI-KINDS.md',
  'docs/ZUI-LINKS.md', 'docs/ZUI-LIVE.md', 'docs/ZUI-MATH.md', 'docs/ZUI-SPACES.md'
];
// (what reads this repository's own files, adapts to Stellate, or tests it)
const LEAVE = [
  'ui/lib/atlas/kinds/stellate/', 'tests/fixtures/kinds/stellate/',
  'tests/atlas-kinds-stellate.test.mjs', 'tests/atlas-on-stellate',
  'ui/lib/atlas/source-song.js', 'tests/atlas-song.test.mjs',
  'tools/atlas/adapters/',
  // (these look for places in Stellate)
  'tests/browser/atlas-address.mjs', 'tests/browser/atlas-open.mjs',
  'tests/browser/atlas-page.mjs', 'tests/browser/atlas-ways.mjs',
  'tools/atlas/release.mjs', 'tools/atlas/release/'
];

const out = process.argv[2] && path.resolve(process.argv[2]);
if (!out) throw Error('Say which folder: node tools/atlas/release.mjs <folder>');
if (out === ROOT || out.startsWith(ROOT + path.sep)) throw Error('The folder is inside this repository');
const LIST = path.join(out, '.made');
if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(LIST)) {
  throw Error(out + ' has files that this did not make');
}

function listRepoFiles() {
  try {
    const raw = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore']
    });
    return [...new Set(raw.split('\0').filter(Boolean))].filter(f => fs.existsSync(path.join(ROOT, f)));
  } catch {
    const out = [];
    const skip = new Set(['.git', 'node_modules', '.atlas', 'dist', '__pycache__']);
    const walk = dir => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (skip.has(e.name) || (dir === ROOT && e.name.startsWith('build')) || e.name === '.DS_Store') continue;
        const abs = path.join(dir, e.name);
        if (e.isDirectory()) walk(abs);
        else if (e.isFile()) out.push(path.relative(ROOT, abs).split(path.sep).join('/'));
      }
    };
    walk(ROOT);
    return out.sort();
  }
}

const tracked = listRepoFiles();
const files = tracked.filter(f => TAKE.some(t => f.startsWith(t)) && !LEAVE.some(t => f.startsWith(t)));
const made = new Map(files.map(f => [f, fs.readFileSync(path.join(ROOT, f))]));
for (const [f, from] of [['README.md', 'readme.txt'], ['.gitignore', 'gitignore.txt']]) {
  made.set(f, fs.readFileSync(path.join(ROOT, 'tools/atlas/release', from)));
}
const { devDependencies: dev = {}, dependencies: dep = {} } =
  JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const need = name => ({ [name]: dep[name] || dev[name] });
made.set('package.json', Buffer.from(JSON.stringify({
  name: 'zoom-atlas', version: '0.1.0', private: true, license: 'MIT',
  description: 'A zoomable map of anything: folders, code, documents, time.',
  scripts: {
    start: 'node tools/atlas/spaces/serve.mjs repo --root .',
    test: 'node tools/atlas/test.mjs'
  },
  dependencies: need('typescript')
}, null, 2) + '\n'));

const before = fs.existsSync(LIST) ? fs.readFileSync(LIST, 'utf8').split('\n').filter(Boolean) : [];
for (const f of before) if (!made.has(f)) fs.rmSync(path.join(out, f), { force: true });
for (const [f, bytes] of made) {
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
  fs.writeFileSync(path.join(out, f), bytes);
}
fs.writeFileSync(LIST, [...made.keys()].sort().join('\n') + '\n');
console.log(made.size + ' files in ' + out);
