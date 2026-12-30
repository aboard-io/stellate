// The screen's cache-busting tags: a file the page loads as 'name.js?4' is fetched past a copy the browser keeps (an
// AudioWorklet's module above all: a stale worklet.js runs the old code against the new engine). The tag only helps if
// it changes when the file does. tools/cache-tags.json keeps each tagged file's tag and a hash of the file as it was at
// that tag; this fails when the file has changed and its tag has not.
//   node tools/cache_tags.mjs           the check
//   node tools/cache_tags.mjs --bump    count up the tag of every file that changed, wherever ui/ names it, and record it
//   node tools/cache_tags.mjs --write   record the tags and hashes as they are now (after bumping a tag by hand)
// The files the Studio's page names (ui/index.html) need none of this: tools/build.mjs web tags them by build.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname, UI = join(ROOT, 'ui'), LIST = join(ROOT, 'tools/cache-tags.json');
const SKIP = new Set(['s88engine.js', 's88fit.js', 'vse88.js', 'stellate.js', 'iconpack.js', 'iconsvg.js', 'index.html']); // (built files: they load nothing tagged)
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n), st = statSync(p);
    if (st.isDirectory()) { if (n !== 'songs' && n !== 'clips' && n !== 'fonts') walk(p); }
    else if (/\.(js|html)$/.test(n) && !SKIP.has(n)) files.push(p);
  }
})(UI);

// every 'file.ext?tag' a script or page names: the file is ui/'s (the page's own folder)
const found = new Map(); // file -> { tag, where: [] }
const RE = /['"`]([A-Za-z0-9_./-]+\.(?:js|mjs|wasm|json|css))\?((?:v=)?[A-Za-z0-9._-]+)['"`]/g;
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(RE)) {
    const file = m[1].replace(/^\.\//, ''), line = text.slice(0, m.index).split('\n').length, where = relative(ROOT, f) + ':' + line;
    const have = found.get(file);
    if (have && have.tag !== m[2]) { console.error('cache tags: ' + file + ' is ?' + have.tag + ' at ' + have.where[0] + ' but ?' + m[2] + ' at ' + where); process.exitCode = 1; }
    if (have) have.where.push(where); else found.set(file, { tag: m[2], where: [where] });
  }
}
const hashOf = (/** @type {string} */ file) => createHash('sha256').update(readFileSync(join(UI, file))).digest('hex').slice(0, 16);
// fit-worker imports the profiles with its own query. Check both hashes
// independently so regenerating profiles alone advances the worker tag.
const snapshot = (/** @type {string} */ file, /** @type {string} */ tag) => ({
  tag, hash: hashOf(file),
  ...(file === 's88engine.js' ? { references: hashOf('s88engine.wasm') } : {}),
  ...(file === 'fit-worker.js' ? { references: hashOf('fit-references.js') } : {})
});
/** @param {{ hash?: string; references?: string }} a @param {{ hash?: string; references?: string }} b */
const changed = (a, b) => a.hash !== b.hash || a.references !== b.references;
const recorded = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {};
if (process.argv.includes('--bump')) {
  for (const [file, was] of Object.entries(recorded)) {
    const cur = found.get(file); if (!cur || cur.tag !== was.tag || !changed(snapshot(file, cur.tag), was)) continue;
    const next = cur.tag.replace(/\d+$/, n => String(+n + 1));
    if (next === cur.tag) { console.error('cache tags: ' + file + '?' + cur.tag + ' does not end in a number: bump it by hand'); process.exit(1); }
    // (a worker reads its own tag too, so its file is among them)
    for (const f of files) {
      const text = readFileSync(f, 'utf8'), self = f === join(UI, file) ? text.replaceAll("'?" + cur.tag + "'", "'?" + next + "'") : text;
      const out = self.replaceAll(file + '?' + cur.tag, file + '?' + next);
      if (out !== text) writeFileSync(f, out);
    }
    console.log('cache tags: ' + file + '?' + cur.tag + ' -> ?' + next);
    cur.tag = next;
  }
}
const now = {};
for (const [file, { tag }] of [...found].sort()) {
  if (!existsSync(join(UI, file))) { console.error('cache tags: ' + file + '?' + tag + ' names no file in ui/'); process.exitCode = 1; continue; }
  now[file] = snapshot(file, tag);
}

if (process.argv.includes('--write') || process.argv.includes('--bump')) {
  writeFileSync(LIST, JSON.stringify(now, null, 2) + '\n');
  console.log('cache tags: ' + Object.keys(now).length + ' recorded in tools/cache-tags.json');
} else {
  const was = recorded;
  let bad = 0;
  for (const [file, cur] of Object.entries(now)) {
    const old = was[file], at = found.get(file).where.join(', ');
    if (!old) { console.error('cache tags: ' + file + '?' + cur.tag + ' (' + at + ') is not recorded: node tools/cache_tags.mjs --write'); bad++; }
    else if (old.tag !== cur.tag) { console.error('cache tags: ' + file + ' is ?' + cur.tag + ' now, recorded at ?' + old.tag + ': node tools/cache_tags.mjs --write'); bad++; }
    else if (changed(old, cur)) { console.error('cache tags: ui/' + file + ' changed but is still ?' + cur.tag + ': node tools/cache_tags.mjs --bump (' + at + ')'); bad++; }
  }
  for (const file of Object.keys(was)) if (!now[file]) { console.error('cache tags: ' + file + ' is recorded but no longer tagged: node tools/cache_tags.mjs --write'); bad++; }
  if (bad) process.exitCode = 1;
  else if (!process.exitCode) console.log('cache tags: ' + Object.keys(now).length + ' tagged, each as recorded');
}
