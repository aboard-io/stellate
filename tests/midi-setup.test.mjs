// Exercise the actual Plain controls and command registry without a MIDI device.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {M,A,C,init} from './hosts-kit.mjs';
const need = createRequire(import.meta.url);
await init(3);
let detached = 0;
class Element extends EventTarget {
  constructor(tag) {
    super();
    this.tag = tag;
    this.attrs = {};
    this.style = {setProperty(){}};
    this.classList = {toggle(){},add(){},remove(){}};
    this.dataset = {};
    this.children = [];
  }
  setAttribute(k,v) { this.attrs[k]=v; if (k==='data-k') this.dataset.k=v; }
  append(...kids) { this.children.push(...kids); }
  get lastChild() { return this.children.at(-1); }
  get textContent() { return this.children.map(x=>x.textContent??x).join(''); }
  set textContent(v) { this.children=[v]; }
  replaceChildren(...kids) {
    if (this.children.some(e=>e.attrs?.role==='status')) detached++;
    this.children=kids;
  }
  querySelector(q) { return this.querySelectorAll(q)[0]; }
  select() {}
  focus() { document.activeElement=this; }
  showModal() { this.open=true; }
  close() { this.dispatchEvent(new Event('close')); }
  remove() { this.open=false; }
  querySelectorAll(q) {
    return this.children.flatMap(e=>{
      if (!(e instanceof Element)) return [];
      const match = q.split(',').includes(e.tag) || q.includes('[role=slider]') && e.attrs.role==='slider';
      return [...(match?[e]:[]),...e.querySelectorAll(q)];
    });
  }
}
global.document = {body:new Element('body'),createElement:t=>new Element(t),querySelectorAll:()=>[]};
global.addEventListener = ()=>{};
global.innerWidth = 390;
navigator.requestMIDIAccess = ()=>{};
M.plugin = false;
let requests = 0;
M.enableMidi = async()=>++requests>1;
const devices = {inputs:[{name:'Keyboard',id:'a'}],outputs:[{name:'Output',id:'b'}]};
M.midiPorts = ()=>devices;
/** @type {(() => void) | undefined} */
let poll;
const interval = global.setInterval;
global.setInterval = fn=>{poll=fn;};
for (const file of ['kit/plain','midi-knobs','daw-files']) need('../ui/'+file+'.js');
const g = {U:{t:0},nice:n=>n,paint(){},say(){}};
S88MidiKnobs.dress(g);
global.S88Rooms = {need:async()=>need('../ui/midi-setup.js')};
const menu = S88DawFiles.items(g).filter(q=>q.label==='MIDI setup…');
assert.equal(menu.length,1);
assert(!global.S88MidiSetup);
await menu[0].go();
global.setInterval = interval;
const sheet = document.body.lastChild;
const press = async label=>{
  const b = sheet.querySelectorAll('button').find(b=>(b.attrs['aria-label']||b.textContent)===label);
  assert(b,label+' in '+sheet.textContent);
  b.focus();
  b.dispatchEvent(new Event('click'));
  await new Promise(ok=>setImmediate(ok));
};
try {
  assert.equal(requests,0);
  await press('Web MIDI');
  assert.match(sheet.textContent,/Allow MIDI/);
  await press('Web MIDI');
  assert.match(sheet.textContent,/Keys/);
  assert.equal(sheet.querySelectorAll('select').length,0);
  await press('2 · '+M.song.tracks[1].name);
  assert.equal(A.U.track,1);
  await press('1 · '+M.song.tracks[0].name);
  await press('Keys by channel');
  await press('Upper');
  await press('12');
  assert(A.keysByChannel() && A.mpe.upper===15 && A.mpe.bend===12);
  const channel = sheet.querySelectorAll('[role=slider]')[1];
  assert.equal(+channel.attrs['aria-valuemax'],16);
  channel.put(6);
  assert.equal(M.song.tracks[1].midiCh,6);
  const right = new Event('keydown');
  right.key = 'ArrowRight';
  channel.dispatchEvent(right);
  assert.equal(M.song.tracks[1].midiCh,7);
  const long = 'Keyboard — Super extended controller USB Port 16';
  const port=devices.inputs[0];
  assert(port);
  port.name=long;
  poll?.();
  /** @param {string} tag */
  const tip=tag=>Object(sheet).querySelectorAll(tag).find((/** @type {{attrs:{title:string}}} */ e)=>e.attrs.title===long);
  const listed=tip('p');
  assert.equal(listed?.textContent,'Keyboard … Port 16');
  await press('Clock');
  const named=tip('button');
  assert.equal(named?.textContent,listed.textContent);
  assert.equal(named?.attrs['aria-label'],long);
  devices.inputs.push(...Array.from({length:4},(_,i)=>({name:'Port '+i,id:'p'+i})));
  poll?.();
  const option=tip('option');
  assert.equal(option?.textContent,listed.textContent);
  devices.inputs.length=1;
  port.name='Keyboard';
  poll?.();
  for (const label of ['MIDI','Keyboard','D','Output','Clock out']) await press(label);
  sheet.querySelectorAll('[role=slider]')[0].put(-12);
  const m = A.U.midi;
  assert.deepEqual([m.src,m.clockIn,m.out[3],m.clock[3],m.offset[3]],[1,'a','b',1,-12]);
  const plugged = devices.inputs;
  const connect = on=>{ devices.inputs=on?plugged:[]; poll(); };
  connect(false);
  const focus = document.activeElement.attrs['aria-label'];
  const offset = sheet.querySelectorAll('[role=slider]')[0];
  offset.typed();
  connect(true);
  const typing = sheet.querySelector('input')===S88Plain.typing;
  const escape = new Event('keydown',{cancelable:true});
  escape.key='Escape';
  S88Plain.typing.dispatchEvent(escape);
  assert(!S88Plain.typing && sheet.open);
  poll();
  await press('Controllers');
  await press('Learn a controller');
  connect(false);
  const canceled = !S88MidiKnobs.waiting && sheet.textContent.includes('No MIDI inputs found.');
  connect(true);
  if (S88MidiKnobs.waiting) await press('Cancel');
  const at = 'tracks.0.patch.ops.0.level';
  assert(C.exec('midi.learn',{cc:22,at}));
  poll();
  const nested = sheet.textContent.includes('patch.ops.0.level');
  await press('Forget CC 22');
  assert.deepEqual({focus,typing,escape:escape.defaultPrevented,canceled,nested,detached},
    {focus:'Clock out',typing:true,escape:true,canceled:true,nested:true,detached:0});
  await press('Learn a controller');
  M.onMidiIn(0xb0,21,45);
  await press('Controllers');
  assert.equal(M.song.tracks[0].midiKnobs[21],'level');
  await press('Forget CC 21');
  assert.deepEqual(A.knobsLearned(),[]);
  // Removing the selected track clamps the Controllers target instead of rendering "undefined · Level"
  const last = M.song.tracks.length - 1;
  const lastTrack = M.song.tracks[last];
  assert(lastTrack);
  await press((last + 1) + ' · ' + lastTrack.name);
  assert(C.exec('track.remove', { t: last }));
  poll?.();
  assert(!(sheet?.textContent || '').includes('undefined'), 'track removal must clamp midi-setup track index: ' + (sheet?.textContent || ''));
  /** @type {{ readFileSync(u: URL, enc: string): string }} */
  const fsMod = Object(need('node:fs'));
  const midiCss = fsMod.readFileSync(new URL('../ui/midi-setup.css', import.meta.url), 'utf8');
  assert.match(midiCss, /dialog\.pl\.midi-setup\s+\.pl-b\s*\{[^}]*padding:\s*6px\s+12px/, 'midi-setup.css gives wrapped buttons vertical padding');
  await press('Learn a controller');
  await press('Done');
  assert(!sheet.open && !S88MidiKnobs.waiting);
  assert.deepEqual(C.argErrors,[]);
  await C.exec('midi.web');
  delete navigator.requestMIDIAccess;
  await menu[0].go();
  const unsupported = document.body.lastChild;
  try {
    assert.match(unsupported.textContent,/doesn’t support Web MIDI/);
    assert.equal(requests,2);
  } finally { unsupported.close(); }
} finally { if (sheet.open) sheet.close(); }
