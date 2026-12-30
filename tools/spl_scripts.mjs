// The scripts the Studio's library lists by folder: ui/spl/scripts.json, { kind: [{ id, name, path, about, makes, icon, gallery }] },
// made from the scripts themselves. `makes` is the effect or mangle a script defines; `icon` and `gallery` its @ lines.
//   node tools/spl_scripts.mjs           write it
//   node tools/spl_scripts.mjs --check   say if it is out of date
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const SPL = fileURLToPath(new URL('../ui/spl/', import.meta.url)), OUT = join(SPL, 'scripts.json');
const KINDS = ['effects', 'mangles', 'clip-mangles', 'lessons', 'lines', 'examples', 'panels', 'studios', 'racks', 'pictures', 'courses', 'instruments', 'voices', 'films'];
const files = dir => readdirSync(join(SPL, dir), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
  .flatMap(f => f.isDirectory() ? files(dir + '/' + f.name) : /(?<!\.test)\.spl$/.test(f.name) ? [dir + '/' + f.name] : []);
const plain = s => s.replace(/^\d+-/, '').replace(/^patch-/, '').replace(/[-_]/g, ' ').toUpperCase();
const entry = path => {
  const src = readFileSync(join(SPL, path), 'utf8'), id = basename(path, '.spl'), tag = t => (new RegExp('^#\\s*@' + t + '\\s+(.+)$', 'm').exec(src) || [])[1];
  const makes = (/^(?:effect|mangle)\s+(.+?)(?:\s+(?:makes|on|for)\b.*)?$/m.exec(src) || [])[1], said = (/^\s+about\s+"([^"]+)"/m.exec(src) || [])[1];
  const first = (/^#\s+(?!@)(.+)$/m.exec(src) || [])[1];
  const line = (/^song\.line\b.*?\btext="([^"]+)"/m.exec(src) || [])[1]; // (a song in one line: the prompt offers it)
  const folder = path.split('/').slice(1, -1).join(' ');
  return { id, name: (tag('title') || makes || plain(id)).toUpperCase(), path: 'spl/' + path, about: (tag('about') || tag('study') || said || first || '').replace(/^\d+ (?=[A-Z])/, ''), ...(folder && { folder }), ...(makes && { makes: makes.replace(/^"|"$/g, '') }), ...(tag('icon') && { icon: tag('icon') }), ...(line && { line }), ...(tag('gallery') && { gallery: tag('gallery') }) };
};
import { APP_TEMPLATES } from '../kits/spl-kit/builder.mjs';
// Browse needs only a stable ID and translation keys. Load the actual templates on open.
const apps = APP_TEMPLATES.map(({ id }) => ({ id, key: 'spl-app-starter-' + id }));
const text = JSON.stringify({ ...Object.fromEntries(KINDS.map(k => [k, files(k).map(entry)])), apps }, null, 1) + '\n';
if (process.argv.includes('--check')) {
  let was = ''; try { was = readFileSync(OUT, 'utf8'); } catch { /* none yet */ }
  if (was !== text) { console.error('ui/spl/scripts.json is out of date: node tools/spl_scripts.mjs'); process.exit(1); }
  console.log('ui/spl/scripts.json: up to date');
} else { writeFileSync(OUT, text); console.log(KINDS.map(k => k + ' ' + files(k).length).join(', ')); }
