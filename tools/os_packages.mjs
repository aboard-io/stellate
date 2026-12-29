// DMAOS's packages (ui/os/packages.json; docs/STELLATE88.md 48; ui/os/README.md): the map kept true.
//   node tools/os_packages.mjs --check   every rule below; exit 1 on any
//   node tools/os_packages.mjs --graph   the packages and what each uses, as text
// The rules:
//   1. every .js under ui/os is in exactly one package, and every file a package lists is there
//   2. a package uses only itself and the packages it names in "uses", and those come before it
//   3. a package's "exports" are the window.S88* globals it defines, all of them, and no other package defines them
//   4. every package has a README.md that names each of its exports
// A global is used when a file names it (window.S88X or S88X, comments left out). The environment's own (set by the
// page or the host before anything loads) are ENV.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadList, packages } from './os_files.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UI = path.join(ROOT, 'ui'), OS = path.join(UI, 'os');
const ENV = new Set([
  'S88InstrumentSpecs', // ui/page.json loads kit/instrument-specs.js for optional model labels in mod and midi-knobs.
  'S88Movers', 'S88TableStand', 'S88Blitter', 'S88L10n', 'S88Trouble', 'S88Engine', 'S88Probe', 'S88Takes', 'S88SheetsWork',
  'S88SynthbookEar', 'S88SoundKinds', 'S88Audition', 'S88Surface', 'S88Faults', 'S88Glitches', 'S88Files', 'S88Later', 'S88Loading', 'S88Encoder', 'S88BenchPanel', 'S88VideoPlay', 'S88RoomFilm', 'S88DawBlank']); // (what is said of a fault, and the page's files, in every page and not in node; ui/script.html, the tests; the Synth Book's page and what it listens with; the page's own takes and tests/headless.js's sums, asked for only where they are; the oscilloscope's face and the pictures it draws, only where there is a page)
const pkgs = packages, byName = new Map(pkgs.map(p => [p.name, p]));
const fileOf = (p, f) => path.join(OS, p.dir, f);
const rel = f => path.relative(UI, f).split(path.sep).join('/');
// comments and strings out (one pass, so a quote in a comment or a // in a string cannot fool it)
const strip = src => src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, m => m[0] === '/' ? '' : m[0] + m[0]);
const errors = [];

const check = () => {
  // 1. every file in one package
  const listed = new Map();
  for (const p of pkgs) for (const f of p.files) {
    const full = fileOf(p, f);
    if (!fs.existsSync(full)) errors.push(p.name + ': ' + rel(full) + ' is listed and not there');
    if (listed.has(full)) errors.push(rel(full) + ' is in ' + listed.get(full) + ' and ' + p.name);
    listed.set(full, p.name);
  }
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
  for (const f of walk(OS)) if (!listed.has(f)) errors.push(rel(f) + ' is in no package (ui/os/packages.json)');
  // 2 and 3. what each defines and uses
  const definer = new Map();
  for (const p of pkgs) for (const f of p.files) {
    const src = strip(fs.readFileSync(fileOf(p, f), 'utf8'));
    // (X = X || {}: made by the first package that does it, added to by the ones after, which use it)
    for (const d of src.matchAll(/\b(?:window|root|globalThis|self|g)\.(S88[A-Za-z0-9]*)\s*=(?!=)\s*((?:window|root|globalThis|self|g)\.\1\s*\|\|)?/g)) { const g = d[1]; if (ENV.has(g)) continue;
      if (d[2]) { if (!definer.has(g)) definer.set(g, p.name); continue; }
      if (definer.has(g) && definer.get(g) !== p.name) errors.push(g + ' is defined by ' + definer.get(g) + ' and ' + p.name + ' (' + rel(fileOf(p, f)) + ')');
      definer.set(g, p.name); }
  }
  for (const p of pkgs) {
    const own = [...definer].filter(([, n]) => n === p.name).map(([g]) => g).sort(), said = [...p.exports].sort();
    for (const g of own) if (!said.includes(g)) errors.push(p.name + ' defines ' + g + ' and does not export it (packages.json)');
    for (const g of said) if (!own.includes(g)) errors.push(p.name + ' exports ' + g + ' and does not define it');
    const at = pkgs.indexOf(p);
        for (const u of p.uses) { const q = byName.get(u); if (!q) errors.push(p.name + ' uses ' + u + ', which is no package'); else if (pkgs.indexOf(q) > at) errors.push(p.name + ' uses ' + u + ', which loads after it'); }
    for (const f of p.files) {
      const src = strip(fs.readFileSync(fileOf(p, f), 'utf8'));
      for (const g of new Set([...src.matchAll(/\b(S88[A-Z][A-Za-z0-9]*)\b/g)].map(x => x[1]))) {
        if (ENV.has(g)) continue;
        const from = definer.get(g);
        if (!from) { if (!/^S88[A-Z][a-z]+Api$/.test(g)) errors.push(rel(fileOf(p, f)) + ' uses ' + g + ', which no package defines'); continue; }
        // (window.S88Spl?.WORDS, and nothing more: it is asked for where it is there, and done without where it is not)
        const needs = [...src.matchAll(new RegExp('\\b' + g + '\\b(?!\\?\\.)', 'g'))].some(m => !new RegExp('\\b' + g + '\\?\\.').test(src) || !/[?&]\s*(?:window|root)\.$/.test(src.slice(Math.max(0, m.index - 24), m.index)));
        if (needs && from !== p.name && !p.uses.includes(from)) errors.push(rel(fileOf(p, f)) + ' (' + p.name + ') uses ' + g + ' from ' + from + ', which ' + p.name + ' does not name in "uses"');
      }
    }
  }
  // 4. a README each, naming its exports
  for (const p of pkgs.filter(q => q.dir !== '..')) {
    const r = path.join(OS, p.dir, 'README.md');
    if (!fs.existsSync(r)) { errors.push(p.name + ': no README.md'); continue; }
    const t = fs.readFileSync(r, 'utf8');
    for (const g of p.exports) if (!t.includes(g)) errors.push(p.name + "'s README does not describe " + g);
  }
  if (!fs.existsSync(path.join(OS, 'README.md'))) errors.push('ui/os/README.md, the map, is missing');
};

const arg = process.argv[2] || '--check';
if (arg === '--graph') { for (const p of pkgs) console.log(p.name.padEnd(9) + ' ' + ((p.dir === '..' ? 'ui/' : 'ui/os/' + p.dir + '/') + (p.optional ? ' (optional)' : '')).padEnd(16) + ' exports ' + (p.exports.join(' ') || '-') + '\n          uses ' + (p.uses.join(' ') || 'nothing')); process.exit(0); }
check();
if (errors.length) { console.log('os packages: ' + errors.length + ' problem' + (errors.length > 1 ? 's' : '') + '\n  ' + errors.join('\n  ')); process.exit(1); }
console.log('os packages: ' + pkgs.length + ' packages, ' + pkgs.reduce((n, p) => n + p.files.length, 0) + ' files, every rule kept');
