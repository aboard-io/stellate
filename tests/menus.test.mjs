// A menu has names and nothing else. What a row gives to P.menu (ui/kit/plain.js) has no words for beside or under it: no note,
// about, tip or hint. The keys that do the same are its one other thing. node tests/menus.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ui = new URL('../ui/', import.meta.url).pathname, SKIP = /^(lib|docs|locales|spl|songs|loops|tutorials)$/;
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? SKIP.test(f.name) ? [] : files(path.join(dir, f.name))
  : /\.js$/.test(f.name) ? [path.join(dir, f.name)] : []);
/** the names that the object which begins at AT has, itself. The names of what is in it are its own */
function names(text, at) {
  const out = [];
  let deep = 0, quote = '', key = '', open = true;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (/['"`]/.test(c)) { quote = c; continue; }
    if (/[([{]/.test(c)) { deep++; continue; }
    if (/[)\]}]/.test(c)) { if (!--deep) return out; continue; }
    if (deep !== 1) continue;
    if (c === ',') { open = true; key = ''; } else if (c === ':' && open) { out.push(key.trim()); open = false; } else if (open) key += c;
  }
  return out;
}
const bad = [];
let rows = 0;
for (const file of files(ui)) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\{\s*label\s*:/g)) {
    const has = names(text, m.index);
    if (!has.includes('go')) continue; // (a row of a menu is what has something to do)
    rows++;
    const more = has.filter(k => /^(note|about|tip|hint|says|sub_?text|description)$/.test(k));
    if (more.length) bad.push(`${path.relative(ui, file)}:${text.slice(0, m.index).split('\n').length} ${more}`);
  }
}
assert(rows > 300, 'the rows of the menus are found: ' + rows);
assert.deepEqual(bad, [], 'words beside a name in a menu. If a name needs them, it is the wrong name');
const plain = fs.readFileSync(path.join(ui, 'kit/plain.js'), 'utf8'), body = plain.slice(plain.indexOf('function menu(at'), plain.indexOf('closeMenu', plain.indexOf('function menu(at') + 200));
assert.doesNotMatch(body, /i\.(note|about|tip|hint)|'small'/);
console.log(`ok   ${rows} rows of menus, names only`);
