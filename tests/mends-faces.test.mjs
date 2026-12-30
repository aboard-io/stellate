import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, A, C, Doc, O, init } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };
/** @param {string} f */
const read = f => readFileSync(new URL('../ui/' + f + '.js', import.meta.url), 'utf8');
/** @typedef {{ tag: string; class?: string; transform?: string; k?: string; min?: number; max?: number; song?: string; stands?(): number; sees?(n: number): void; dataset: Record<string, string>; classList: { toggle(): void }; children: FakeNode[]; firstElementChild?: FakeNode | undefined; append(...a: FakeNode[]): void; replaceChildren(...a: FakeNode[]): void; querySelector(sel: string): FakeNode | undefined; prepend(...a: FakeNode[]): void; setAttribute(k: string, v: string): void; addEventListener(): void }} FakeNode */
/** @type {FakeNode[]} */
const all = [];
/** @param {string} tag @param {object} [attrs] @param {...(FakeNode | FakeNode[] | string)} kids @returns {FakeNode} */
function h(tag, attrs, ...kids) {
  /** @type {FakeNode[]} */
  const flatKids = [];
  for (const k of kids) {
    if (Array.isArray(k)) { for (const x of k) if (typeof x !== 'string') flatKids.push(x); }
    else if (typeof k !== 'string') flatKids.push(k);
  }
  /** @type {FakeNode} */
  const el = Object.assign({
    tag,
    dataset: {},
    classList: { toggle() {} },
    children: flatKids,
    /** @type {FakeNode | undefined} */
    firstElementChild: undefined,
    /** @param {...FakeNode} a */ append(...a) { this.children.push(...a); },
    /** @param {...FakeNode} a */ replaceChildren(...a) { this.children = a; this.firstElementChild = a[0]; },
    /** @param {string} sel */ querySelector(sel) { return sel === '.ml-face' ? this.children.find(c => c.class === 'ml-face') : undefined; },
    /** @param {...FakeNode} a */ prepend(...a) { this.children.unshift(...a); },
    /** @param {string} k @param {string} v */ setAttribute(k, v) { Reflect.set(this, k, v); },
    addEventListener() {},
  }, attrs);
  all.push(el);
  return el;
}
await import('../ui/music-labels.js');
/** @type {FakeNode[]} */
const bars = [];
const winObj = globalThis.window;
Reflect.set(winObj, 'S88Plain', { h, icon() {}, choice: () => h('div') });
Reflect.set(winObj, 'S88Controls', { ICONS: {}, HUES: {}, control(/** @type {{ value: number }} */ q) {
  let v = q.value;
  const bar = h('bar', { ...q, stands: () => v, sees: (/** @type {number} */ n) => { v = n; } });
  bars.push(bar);
  return bar;
} });
Reflect.set(winObj, 'S88MusicLabels', { noteName: String });
Function('window',read('kit/instrument-specs'))(window);
Function('window','document',read('kit/model-lab'))(window, { createElementNS: (/** @type {unknown} */ _, /** @type {string} */ tag) => h(tag) });
const msg = (/** @type {string} */ k) => k;
function lab(/** @type {string} */ id) {
  all.length = bars.length = 0;
  const specs = Object(Reflect.get(winObj, 'S88InstrumentSpecs'));
  /** @type {{ face(opts: object): { sync(vals: Record<string, number>): void } }} */
  const modelLab = Object(Reflect.get(winObj, 'S88ModelLab'));
  const spec = Reflect.get(specs, id);
  const view = modelLab.face({ spec, t: msg, art: {}, path: 'tracks.0.patch.instrument.controls' });
  return { view, grips: all.filter(e => e.class === 'ml-grip') };
}
for (const id of ['upright-piano','electric-grand','honky-tonk-piano','tine-piano','harpsichord','music-box','kalimba'])
  test(id + ' handles track their own value', () => {
    const { view, grips } = lab(id);
    bars.forEach((bar,i) => {
      const k = bar.k ?? '';
      view.sync({ [k]: bar.min ?? 0 });
      const before = grips[i]?.transform;
      view.sync({ [k]: bar.max ?? 0 });
      assert.notEqual(grips[i]?.transform, before, k);
    });
  });
test('a playing slider moves the drawing too', () => {
  const { grips } = lab('upright-piano'), bar = bars[1];
  assert.ok(bar && grips[1]);
  const before = grips[1].transform;
  bar.sees?.(bar.max ?? 0);
  assert.notEqual(grips[1].transform, before);
  assert.equal(bar.song, 'tracks.0.patch.instrument.controls.' + bar.k);
});
await init();
const use = p => Doc.dispatch([O.set(['tracks',0,'mode'],0), O.set(['tracks',0,'patch'],M.patch(p))],{label:'TEST'});
test('repainting an instrument preserves its scroll container', () => {
  use(bank.find(q => q.patch?.instrument?.id === 'flute').patch);
  const box = h('dock');
  const source = read('daw-devices').split('function modelLab')[1].split('/** ID:')[0];
  let target = -1;
  const u = { t: 0 };
  const tracks = { midiInto:()=>target, midiTo:()=>h('banner') };
  const paint = Function('W','M','S','U','TR','msg','paint','button','icon','h',
    'const labViews = new Map();return function modelLab'+source)(window,M,()=>M.song,u,tracks,msg,()=>{},
    (k,name,fn,more)=>h('button',{k,onclick:fn,...more},name),(name,size)=>h('icon',{name,size}),h);
  paint(box);
  const before = box.children[0];
  paint(box);
  assert.ok(before === box.children[0]);
  u.t = 1; target = 0;
  paint(box);
  assert.equal(box.children[0].class,'dvmidi');
  assert.ok(box.children[0].children.some(c=>c.tag==='banner'));
  const forwarded = box.children[1];
  assert.ok(forwarded);
  paint(box);
  assert.ok(forwarded === box.children[1]);
});
test('all faces receive phone rules and keep their header layout', () => {
  const css = readFileSync('ui/kit/model-lab.css','utf8');
  assert.ok(css.includes('.model-lab .ml-tabs { grid-template-columns: repeat(2'));
  assert.ok(!readFileSync('ui/kit/fx-face.css','utf8').includes('.ff-lab .ff-head button:not(.mvchip)'));
});
window.S88DawLyrics = () => [];
Function('window',read('daw-singer'))(window);
const singer = window.S88DawSinger;
function sing() {
  use(bank.find(q => q.name === 'Soprano, sung').patch);
  A.U.track = 0;
}
test('the actual singer panel exposes editable paths', () => {
  sing();
  C.exec('filter.type',{which:1,value:1});
  bars.length = 0;
  for (const card of singer.panel({ nice:String },0)) card.sections[0].body();
  for (const [label,path] of [['Effort','ops.0.effort'],['Cutoff','cut']])
    assert.equal(bars.find(b => b.label === label)?.song,'tracks.0.patch.'+path);
});
test('singer knob resets follow the recorded defaults', () => {
  sing();
  C.exec('voice.vib',{k:0,value:20});
  const rows = singer.settings(M.song.tracks[0],0);
  for (const [label,v] of Object.entries({Consonants:50,Breath:50,Air:100,Depth:0,Delay:500})) {
    const row = rows.find(r => r.label === label);
    assert.equal(row.def,v,label);
    if(label==='Consonants') assert.equal(row.max,100);
  }
});
test('switching singer changes air and selects a vowel', () => {
  sing();
  C.exec('voice.singer',{k:0,value:5});
  assert.equal(M.song.tracks[0].patch.ops[0].singRing,M.SINGERS[5].singRing);
  C.exec('voice.singer',{k:0,value:0});
  assert.equal(M.song.tracks[0].patch.ops[0].singRing,100);
  C.exec('voice.engine',{k:0,value:0});
  C.exec('track.vowel',{value:'EE'});
  C.exec('voice.engine',{k:0,value:6});
  assert.equal(M.song.tracks[0].vowel,'EE');
});
test('a changed instrument uses its own automation limits', () => {
  use(bank.find(q => q.patch?.instrument?.id === 'electric-grand').patch);
  const f = read('daw-rows').split('function standsAt')[1].split('function addDrumLane')[0];
  const now = Function('S','AU','A','M','O','sendOf','rampId','clamp','return function standsAt'+f)
    (()=>M.song,window.S88Automation,A,M,O,()=>-1,()=>'',x=>x);
  const lane = {target:{track:0,param:'model:level',lo:0,hi:127}};
  assert.equal(now(lane),(M.song.tracks[0].patch.instrument.controls.level-45)/65);
});
test('track menu skips graph editing and replaces the sounding track',()=>{
  window.S88Daw={plug(){}};
  Function('window',read('daw-voice'))(window);
  const box={U:{toSounds:t=>t},nice:String,Z:{shapeOf:()=>null}};
  const entries=window.S88DawVoice.items(box,0);
  assert.ok(!entries.some(e=>e.label==='Edit sound'));
  assert.equal(entries[0].go(),0);
});
test('character voice, pan and help',()=>{
  sing();
  C.exec('voice.engine',{k:0,value:0});
  C.exec('voice.type',{k:0,value:5});
  const rows=singer.settings(M.song.tracks[0],0);
  assert.ok(rows.find(q=>q.id==='voice.type').choices.some(([v])=>v===5));
  assert.equal(rows.find(q=>q.label==='Pan').format(0),window.S88Units.pan(0));
  assert.ok(!rows.some(q=>/SINGER|modulation amount/.test(q.help)));
});
test('whole lyric stays open on a rejected edit',async()=>{
  const code=read('daw-lyrics').split('function verses()')[1].split('/** Offer a retry')[0];
  const area={value:'one line',addEventListener(){},dispatchEvent(){}}, whole=new Set([0]);
  let put;
  const env={h:tag=>tag==='textarea'?area:{},button:(id,label,fn)=>{if(id==='vocal.apply')put=fn;},
    whole,t:0,W:{verses:()=>['one line'],splitNow:()=>[],lang:msg},tr:{},line:msg,msg,
    g:{paint(){}},P:{},act:()=>false};
  Function(...Object.keys(env),'return function verses()'+code)(...Object.values(env))();
  await put();
  assert.ok(whole.has(0));
});
test('a mixed choir warns about either card',()=>{
  const code=read('daw-lyrics').split('function whoSings()')[1].split('function language')[0];
  const tr={patch:bank.find(q=>q.name==='Chorus, sung').patch};
  const [one,two]=M.trackSingers(tr);
  const model={...M,singerCards:{[one]:{state:'ready'},[two]:{state:'missing'}}};
  const fn=Function('M','tr','h','msg','window','return function whoSings()'+code)(model,tr,h,msg,{});
  assert.ok(fn());
});
test('panel strings resolve through the current language',()=>{
  sing();
  const w={...window,S88L10n:{t:k=>'translated '+k,fromKey:k=>'translated '+k}};
  Function('window',read('daw-singer'))(w);
  bars.length=0;
  const cards=w.S88DawSinger.panel({nice:String},0);
  for(const card of cards)card.sections[0].body();
  assert.ok(cards.slice(1).every(c=>c.name.startsWith('translated ')));
  assert.ok(bars.every(b=>b.label.startsWith('translated ')&&b.about.startsWith('translated ')));
});
test('old knob values still produce valid SPL and finite drawings',()=>{
  for(const {patch} of bank){
    if(!patch.instrument) continue;
    const spec=window.S88InstrumentSpecs[patch.instrument.id];
    const values=Object.fromEntries(spec.controls.map(({key},i)=>[key,[NaN,Infinity,1e8,-1,.3][i%5]]));
    const source=controls=>window.S88InstrumentKit.instrumentToSpl({...patch.instrument,controls},spec);
    all.length=bars.length=0;
    const view=window.S88ModelLab.face({spec,t:msg,art:{},values});
    view.sync({...values,retired:1});
    for(const e of all) for(const k of ['r','height','width','transform','d']){
      assert.doesNotMatch(String(e[k]),/NaN|Infinity/,spec.id);
      if(typeof e[k]==='number') assert.ok(e[k]>=0,spec.id);
    }
    window.S88ModelLab.face({spec,t:msg,art:{},values,state:{mode:'spl'},source});
  }
});
