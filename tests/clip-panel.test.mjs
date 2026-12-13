import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { clipPanel } from '../tools/clip_panel.mjs';

const read=path=>readFileSync(new URL('../ui/'+path,import.meta.url),'utf8');
const ctx=vm.createContext({window:{}});
for (const module of ['micro-pix','spl']) vm.runInContext(read('os/core/'+module+'.js'),ctx);
const {S88Spl,S88Pix}=ctx.window;
function compile(src) {
  const parsed=S88Spl.parse(src);
  assert(parsed.ok,parsed.error);
  return clipPanel(parsed,S88Pix.literalArgs);
}
const src=read('spl/clip-mangles/14-backspin.spl');
assert.deepEqual(compile('vid.mangle mirror=1'),{args:{mirror:1}});
const result=compile(src.replace('[rate, span]','[span, rate]'));
assert.deepEqual(result.args,{rate:200,repeat:4,reset:1,reverse:1,mirror:1});
assert.deepEqual(result.controls.map(c=>c.key),['repeat','rate']);
for (const [find,replace,message] of [
  ['[rate, span]','[rate, rate]',/once/],
  ['repeat=span.value','repeat=rate.value',/matching/],
  ['25, 400','24, 400',/range/],
  ['25, 400, 200','25, 400, 500',/range/],
  ['Speed %','Speed in percent',/label/],
  ['mirror=1','k=3',/setting/],
  ['use "controls"','use "panels"',/controls/],
  ['let span =','vid.mangle hold=1\nlet span =',/sliders/]
]) {
  const bad=src.replace(find,replace);
  assert.notEqual(bad,src);
  assert.throws(()=>compile(bad),message);
}
console.log('ok   clip panels preserve defaults and order, reject invalid bindings, bounds and extra commands');
