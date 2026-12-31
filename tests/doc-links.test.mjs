// Every relative link in the repository's Markdown leads somewhere: the file is there, and so is the heading a # names.
// Run: node tests/doc-links.test.mjs
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SKIP = /(^|\/)(node_modules|build|third_party|found)\//;
// Written elsewhere, or being rewritten: the file a link names must be there, its headings are not checked.
const LOOSE = new Set(['docs/ROADMAP.md', 'docs/STELLATE88.md', 'docs/BOWED-STRINGS.md']);

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.md'], {cwd: root, encoding: 'utf8'})
  .split('\n').filter(f => f && !SKIP.test(f) && existsSync(join(root, f)));

/** the text with its code left out (blank, so the line numbers hold): a link in a sample is not a link */
const prose = text => text
  .replace(/^( *)(```|~~~)[\s\S]*?^ *\2 *$/gm, m => m.replace(/[^\n]/g, ''))
  .replace(/`[^`\n]*`/g, m => ' '.repeat(m.length));

/** the anchors a file's headings make, as GitHub makes them, and the ones written by hand. The manual's own (ui/docs) are made
 *  by its reader (ui/doc-cells.js), where a run of other signs is one dash */
function anchors(text, manual) {
  const out = new Set(), seen = new Map();
  const body = text.replace(/^( *)(```|~~~)[\s\S]*?^ *\2 *$/gm, '');
  for (const m of body.matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)) {
    const slug = manual ? m[1].toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part' : m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    const n = seen.get(slug) || 0; seen.set(slug, n + 1);
    out.add(n ? slug + '-' + (manual ? n + 1 : n) : slug);
  }
  for (const m of body.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) out.add(m[1]);
  return out;
}

const kits = JSON.parse(readFileSync(join(root, 'kits/manifest.json'), 'utf8')).kits;
/** the scripts of the library that #spl:KIND/NAME opens */
const scripts = new Set(Object.entries(JSON.parse(readFileSync(join(root, 'ui/spl/scripts.json'), 'utf8')))
  .flatMap(([kind, list]) => Array.isArray(list) ? list.map(e => `spl:${kind}/${e.id}`) : []));
const made = new Map(), bad = [];
let links = 0;
for (const file of files) {
  const text = prose(readFileSync(join(root, file), 'utf8'));
  const found = [...text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g), ...text.matchAll(/^\s*\[[^\]]+\]:\s*<?([^\s>]+)>?/gm)];
  for (const m of found) {
    const to = m[1];
    if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(to)) continue; // (the web's, a mail address: not checked here)
    ++links;
    const [path, hash = ''] = to.split('#');
    const line = text.slice(0, m.index).split('\n').length, say = why => bad.push(`${file}:${line}: ${to} (${why})`);
    if (hash.startsWith('spl:') && !path) {
      if (!scripts.has(hash.replace(/\/in$/, ''))) say('no such script in the library');
      continue;
    }
    if (file.startsWith('ui/docs/') && /^#(\/|\w+[.:])/.test(to)) continue; // (a place in the app, #room:export/in or #t3.sound: tests/browser/docs.mjs presses those)
    if (file.startsWith('docs/handbook/') && to.startsWith('#/')) continue; // build.mjs checks reader routes and sections
    if (file.startsWith('kits/') && to.startsWith('#/')) {
      if (!kits.some(({id = ''}) => to === '#/' + id)) say('unknown handbook route');
      continue;
    }
    const at = path ? join(root, dirname(file), decodeURIComponent(path)) : join(root, file);
    if (!existsSync(at)) { say('no such file'); continue; }
    if (!hash || LOOSE.has(file) || !/\.md$/.test(at) || statSync(at).isDirectory()) continue;
    if (!made.has(at)) made.set(at, anchors(readFileSync(at, 'utf8'), at.startsWith(join(root, 'ui/docs/'))));
    if (!made.get(at).has(decodeURIComponent(hash).toLowerCase())) say('no such heading in ' + relative(root, at));
  }
}
if (bad.length) { console.error(bad.join('\n') + `\n${bad.length} of ${links} links lead nowhere`); process.exit(1); }
console.log(`doc links: ${links} in ${files.length} files, all lead somewhere`);
