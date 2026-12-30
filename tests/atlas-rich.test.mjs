// What a note is kept as, and what it is shown as. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as view from '../ui/lib/atlas/doc-view.js';
import * as rich from '../ui/lib/atlas/rich.js';

const W = vm.createContext({ URL, TextEncoder, TextDecoder, console });
/** @type {Parameters<typeof rich.toHtml>[1]} */
const reader = vm.runInContext(fs.readFileSync('ui/vendor/tlo/doc.js', 'utf8') + ';TLODoc', W);
const html = (/** @type {string} */ text) => rich.toHtml(view, reader, text);

assert.equal(rich.names('see #f:ui/my\\_long\\_file.js and @a\\_b, but \\*not\\* this'), 'see #f:ui/my_long_file.js and @a_b, but \\*not\\* this');
assert.match(html('**bold** and `x_y`'), /<strong>bold<\/strong>.*<code>x_y<\/code>/s);
assert.match(html('one\ntwo'), /one\s*<br\s*\/?>\s*two|one\s*\n\s*two/, 'a line that ends, ends');
assert.equal((html('- a\n- b').match(/<li/g) || []).length, 2);
assert.match(html('```js\na\n  b\n```'), /a\n {2}b/);

// nothing in it runs, and nothing is fetched
const bad = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](JaVaScRiPt:alert(1))', '[x](data:text/html,<b>)',
  '![x](https://example.com/seen.png)', '[x](https://a.b/"onmouseover="alert(1))', '`<b onclick=x>`', '```"><script>\n<script>\n```', '\uE0000\uE001<svg onload=x>', '| <img src=x> |\n|---|\n| <iframe> |'];
let seed = 11;
const any = (/** @type {number} */ n) => (seed = seed * 16807 % 2147483647) % n;
for (let k = 0; k < 3000; ++k) bad.push(Array.from({ length: 1 + any(4) }, () => bad[any(11)]).join(['', ' ', '\n', '**', '`'][any(5)]));
for (const text of bad) {
  // (a tag is only what the reader writes: with a known name, and none of a page's own ways to act)
  for (const [tag, name = ''] of html(text).matchAll(/<\/?([a-zA-Z][\w-]*)(?:"[^"]*"|[^">])*>/g)) {
    assert(!/^(script|img|svg|iframe|style|object|embed|form|input|link|meta)$/i.test(name), text + ' → ' + tag);
    assert(!/\son\w+\s*=/i.test(tag.replace(/"[^"]*"/g, '""')), text + ' → ' + tag);
    assert(!/href="\s*(?!https?:|mailto:|#)/i.test(tag), text + ' → ' + tag);
  }
}
console.log('notes: kept as text, shown with formatting,', bad.length, 'hostile ones shown and not run');
