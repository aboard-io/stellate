// THE MAP LIBRARY, ZOOM ATLAS, COPIED FROM ITS OWN REPOSITORY. The library is the original: what is copied here is never
// changed by hand. A fault in it is mended there, with a test, and copied again.
//   node tools/atlas-vendor.mjs <folder of the library>   copies what is committed there, and takes away what is gone
//   node tools/atlas-vendor.mjs --check                    says which copied files are not as they came
// ui/lib/atlas/RELEASE.json has the version, the commit and a sum for each file. What is STELLATE's own stands elsewhere:
// ui/library-kinds (its kinds of files), ui/library-song.js, ui/atlas-parts.mjs and tools/atlas/adapters.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RECORD = 'ui/lib/atlas/RELEASE.json';
const WHOLE = [
  /^ui\/lib\/atlas\//, /^ui\/lib\/command-graph\//, /^ui\/lib\/surface\/camera\.js$/, /^ui\/vendor\/tlo\//, /^ui\/atlas(-page|-time)?\.(html|css|js)$/,
  /^types\//, /^tools\/atlas\//, /^tests\/atlas\//, /^tests\/fixtures\/(atlas|kinds)\//, /^docs\/LIBRARY\.md$/
];
/** the programs that show the library off stay with it, and so does how its tests are served */
const NOT = /^ui\/lib\/atlas\/src\/page\/demo\/|^tests\/browser\/(site|run)\.mjs$/;
/** of its tests and its papers, those that are here already */
const HERE = /^tests\/(browser\/)?atlas-[\w.-]+$|^docs\/ZUI[\w-]*\.md$/;

const at = (/** @type {string} */ f) => path.join(ROOT, f);
const sum = (/** @type {Buffer} */ data) => createHash('sha256').update(data).digest('hex').slice(0, 16);

/** @returns {{ version: string, commit: string, files: Record<string, string> } | null} */
export function release() {
  return fs.existsSync(at(RECORD)) ? JSON.parse(fs.readFileSync(at(RECORD), 'utf8')) : null;
}

/** the copied files that are gone, or not as they came @returns {string[]} */
export function changed() {
  const { files } = release() || { files: {} };
  return Object.keys(files).filter(f => !fs.existsSync(at(f)) || sum(fs.readFileSync(at(f))) !== files[f]);
}

/** The command graph as a plain script: STELLATE's commands are scripts that load in order, in a page and in node (ui/os/packages.json) */
export async function script() {
  const { rolldown } = await import('rolldown');
  const made = await rolldown({ input: at('ui/lib/command-graph/index.js') });
  const { output: [{ code }] } = await made.generate({ format: 'iife', name: 'S88CommandGraph' });
  const to = code.replace(/^var S88CommandGraph = /m, 'window.S88CommandGraph = ');
  fs.writeFileSync(at('ui/os/core/command-graph.js'), '// MADE by tools/atlas-vendor.mjs from ui/lib/command-graph (Zoom Atlas, MIT). Do not change it here.\n' + to);
}

/** @param {string} from the library's folder */
export function vendor(from) {
  const git = (/** @type {string[]} */ ...a) => execFileSync('git', ['-C', from, ...a], { maxBuffer: 1 << 28 });
  if (git('status', '--porcelain').toString().trim()) throw Error(from + ' has changes that are not committed');
  const { name, version } = JSON.parse(git('show', 'HEAD:package.json').toString());
  if (name !== 'zoom-atlas') throw Error(from + ' is not the library');
  // (a part that has a repository of its own, such as the command graph, is copied as that one has it, at the commit that is asked for)
  const parts = git('ls-files', '--stage').toString().split('\n').filter(l => l.startsWith('160000')).map(l => l.split('\t')[1]);
  const inPart = (/** @type {string} */ p, /** @type {string[]} */ ...a) => execFileSync('git', ['-C', path.join(from, p), ...a], { maxBuffer: 1 << 28 });
  for (const p of parts) if (!fs.existsSync(path.join(from, p, '.git'))) throw Error(`${p} is not there: git submodule update --init in ${from}`);
  const all = [...git('ls-files').toString().trim().split('\n').filter(f => !parts.includes(f)), ...parts.flatMap(p => inPart(p, 'ls-files').toString().trim().split('\n').filter(f => f !== '.gitignore').map(f => p + '/' + f))];
  const list = all
    .filter(f => !NOT.test(f) && (WHOLE.some(w => w.test(f)) || HERE.test(f) && fs.existsSync(at(f))));
  const old = release();
  /** @type {Record<string, string>} */ const files = {};
  for (const f of list.sort()) {
    const part = parts.find(p => f.startsWith(p + '/')), data = part ? inPart(part, 'show', 'HEAD:' + f.slice(part.length + 1)) : git('show', 'HEAD:' + f);
    files[f] = sum(data);
    fs.mkdirSync(path.dirname(at(f)), { recursive: true });
    fs.writeFileSync(at(f), data);
  }
  const gone = Object.keys(old?.files || {}).filter(f => !files[f]);
  for (const f of gone) fs.rmSync(at(f), { force: true });
  // (the program itself is no package of modules, so the library's folder says that it is one)
  fs.writeFileSync(at('ui/lib/atlas/package.json'), '{ "type": "module" }\n');
  const commit = git('rev-parse', 'HEAD').toString().trim();
  fs.writeFileSync(at(RECORD), JSON.stringify({ version, commit, files }, null, 1) + '\n');
  return { version, commit, count: list.length, gone };
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const [from] = process.argv.slice(2);
  if (from === '--check') {
    const bad = changed();
    for (const f of bad) console.log(f + ' is not as it came from the library');
    process.exitCode = bad.length ? 1 : 0;
  } else if (from) {
    const r = vendor(path.resolve(from));
    await script();
    console.log(`Zoom Atlas ${r.version} at ${r.commit.slice(0, 12)}: ${r.count} files${r.gone.length ? ', ' + r.gone.length + ' taken away' : ''}`);
  } else {
    console.log('node tools/atlas-vendor.mjs <folder of the library> | --check');
    process.exitCode = 1;
  }
}
