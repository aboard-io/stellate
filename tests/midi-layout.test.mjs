// Read the same declarations the sheet and Plain use, including the inline editor.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = '\n'+readFileSync(new URL('../ui/midi-setup.css',import.meta.url),'utf8');
const plain = readFileSync(new URL('../ui/kit/plain.css',import.meta.url),'utf8');
const mod = Number(/--mod:\s*(\d+)px/.exec(plain)?.[1]);
assert.equal(mod,6);
/** @param {string} selector */
const rule = selector => {
  const start = css.indexOf('\n'+selector+' {');
  assert(start>=0,selector);
  const text = css.slice(css.indexOf('{',start)+1,css.indexOf('}',start));
  return Object.fromEntries(text.trim().split(';').map(v=>v.trim().split(/:\s*/)));
};
const targets = 'dialog.pl.midi-setup :is(.pl-b, .pl-seg button, select, .rg, .rg input, .rg output)';
const hit = rule(targets);
/** @param {string} name */
const minimum = name => Number(/^max\((\d+)px, var\(--tap\)\)$/.exec(hit[name])?.[1]);
const w = minimum('min-width'), h = minimum('min-height');
assert(w>=44 && h>=44);
assert.equal(hit['max-width'],'100%');
assert.equal(hit['white-space'],'normal');
assert.equal(hit['overflow-wrap'],'anywhere');
const body = rule('.midi-setup .ms-body'), group = rule('.midi-setup .ms-body, .midi-setup section');
const seg = rule('dialog.pl.midi-setup .pl-seg');
assert.equal(body.overflow,'hidden auto');
assert.equal(group['grid-template-columns'],'minmax(0, 1fr)');
assert.equal(rule('.midi-setup header, .midi-setup .ms-row')['flex-wrap'],'wrap');
assert.equal(seg['flex-wrap'],'wrap');
assert.equal(seg.gap,'var(--mod)');
assert.match(css, /@media \(max-width: 640px\)[^{]*\{[^}]*\.ms-row > :is\(\.pl-seg, select\)[^{]*\{[^}]*flex: 1 1 100%/);
/** @param {Record<string,string>} o */
const pad = o => 2*parseFloat(o.padding || '');
const margin = Number(/100vw - (\d+)px/.exec(rule('.midi-setup').width)?.[1]);
assert.equal(rule('.midi-setup')['max-width'],'calc(100vw - 24px)');
assert.equal(margin,24);
for (const phone of [320,360,390]) {
  const room = phone-margin-pad(body)-pad(rule('.midi-setup section'))-pad(seg);
  assert(room>=4*w+3*mod,phone+'px must fit A B C D');
  assert(room>=2*w+2*mod,phone+'px must fit range and number');
}
