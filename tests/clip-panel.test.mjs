import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { clipPanel } from '../tools/clip_panel.mjs';

const read=path=>readFileSync(new URL('../ui/'+path,import.meta.url),'utf8');
const ctx=vm.createContext({ S88L10n,window:{}});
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
const shuttle=read('spl/clip-mangles/22-shuttle.spl');
const panel=compile(shuttle);
assert.deepEqual(panel.controls.map(c=>c.key),['repeat','stride','rate','alternate','crop','flip']);
assert.deepEqual(panel.args,{repeat:4,stride:1,rate:100,alternate:1,crop:100,flip:1,reset:1});
assert.throws(()=>compile(shuttle.replace('zoom, sides]','zoom, zoom]')),/once/);
assert.throws(()=>compile(shuttle.replace('flip=sides.value','flip=turn.value')),/matching/);
const hold=read('spl/clip-mangles/09-hold.spl');
const mixed=compile(hold);
assert.deepEqual(mixed.args,{hold:1,repeat:0});
assert.deepEqual(Array.from(mixed.controls[1].options),['Loop','Freeze']);
assert.equal(mixed.controls[1].max,1);
for(const [names,error] of [
  ['["Loop"]',/distinct/],['["Loop"," loop "]',/distinct/],['["Loop",3]',/distinct/],
  ['["Loop","Freeze","Bounce"]',/range/],['["Loop",foo]',/literal/],
  ['["Loop","Freeze for a long time"]',/distinct/]
]) assert.throws(()=>compile(hold.replace('["Loop", "Freeze"]',names)),error);
assert.throws(()=>compile(hold.replace('], 1)','], 2)')),/range/);
const adjust=read('spl/clip-mangles/23-adjust.spl'), dynamic=compile(adjust);
assert.equal(dynamic.controls.length,12);
assert(dynamic.controls.every(c=>c.initial===null));
assert.deepEqual(dynamic.args,{});
assert.throws(()=>compile(adjust.replace('here.clip.rate','here.clip.offset')),/full range/);
assert.throws(()=>compile(adjust.replace('here.clip.rate','here.clip.rate.extra')),/full range/);
assert.throws(()=>compile(adjust.replace('25, 400','50, 400')),/full range/);
assert.throws(()=>compile(adjust.replace('here.clip.rate','song.bpm')),/literal/);
assert.throws(()=>compile(adjust.replace('here.clip.rate','here.clip.rate + 1')),/literal/);
console.log('ok   clip panels preserve defaults and order, reject invalid bindings, bounds and extra commands');
