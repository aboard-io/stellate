// A control that writes a field the engine does not have does nothing, and looks as if it did. Every patch and kit path
// the Studio writes, in its views and in its code, is one the song's schema knows.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const at = f => new URL('../ui/' + f, import.meta.url), text = f => readFileSync(at(f), 'utf8');
globalThis.window = globalThis; const need = createRequire(import.meta.url);
need('../ui/model.js');
const patch = need('../ui/os/doc/schema.js').patch, bad = [];
const has = path => {
  let n = patch;
  for (const x of path) {
    if (n.t === 'or') n = n.alts.find(a => a.t === 'obj' || a.t === 'arr') || n;
    if (n.t === 'arr') { n = n.of || n.item; if (!n) return true; continue; } // (an index)
    if (n.t !== 'obj') return false;
    if (/[^a-zA-Z0-9]/.test(x) || !n.fields) return true;
    if (!(x in n.fields)) return !!n.open;
    n = n.fields[x];
  }
  return true;
};
assert(has(['cut']) && has(['ops', '0', 'env', 'd']) && !has(['cutoff']) && !has(['filter', 'cutoff']) && !has(['env', 'd']), 'the check itself');
const check = (list, where) => { const path = list.split(',').map(x => x.trim().replace(/['"]/g, '')).filter(Boolean); if (!has(path)) bad.push(where + ': ' + path.join('.')); };
let n = 0;
for (const f of readdirSync(at('spl/libraries')).filter(f => /^ui-.*\.spl$/.test(f))) text('spl/libraries/' + f).split('\n').forEach((l, i) => {
  for (const m of l.matchAll(/do: "se_patch_field"[^}]*?path: \[([^\]]*)\]/g)) { ++n; check(m[1], f + ':' + (i + 1)); }
});
text('spl-ui.js').split('\n').forEach((l, i) => {
  for (const m of l.matchAll(/\['tracks', [^\],]*, '(patch|kit)'([^\]]*)\]/g)) { ++n; check(m[1] === 'kit' ? m[2].replace(/^,[^,]*/, '') : m[2], 'spl-ui.js:' + (i + 1)); }
  for (const m of l.matchAll(/'patch\.value', \{ key: '(\w+)'/g)) { ++n; check(m[1], 'spl-ui.js:' + (i + 1)); }
});
assert(n > 20, 'found ' + n); assert.deepEqual(bad, []);
console.log('patch fields: ' + n + ' written, each one the engine reads');
