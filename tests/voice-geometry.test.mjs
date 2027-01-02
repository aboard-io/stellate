// Exercise the actual widgets, including SVG coordinates, keyboard handlers and
// the canvas paint/hit order, without a browser or the sound engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Node } from './lab-dom.mjs';

const words = new Map(readFileSync('ui/locales/en/studio.ftl', 'utf8').split('\n').map(line => {
  const [key, value] = line.split(' = ');
  return [key, value];
}));
/** @param {string} key @param {Record<string,string>} vars */
function t(key, vars = {}) {
  return (words.get(key) || key).replace(/\{ \$(\w+) \}/g, (_, k) => vars[k] ?? '');
}
/** @param {Node} root @param {string} sel */
function find(root, sel) {
  const node = root.querySelector(sel);
  assert.ok(node, sel);
  return node;
}
/** @param {Node} node @param {string} event @param {object} data */
function fire(node, event, data = {}) {
  const fn = Reflect.get(node, 'on' + event);
  assert.equal(typeof fn, 'function');
  fn({ preventDefault() {}, stopPropagation() {}, ...data });
}
/** @param {Node} el @param {string} k */
const css = (el, k) => parseFloat(Reflect.get(el.style, k));
/** @typedef {{name:string, x:number, y:number, w:number, h:number}} Rect */
/** @param {number} width @param {number} height @param {Rect[]} rects */
function clear(width, height, rects) {
  for (const [i, a] of rects.entries()) {
    assert.ok(a.x >= a.w/2 && a.x <= width-a.w/2 && a.y >= a.h/2 && a.y <= height-a.h/2,
      JSON.stringify({width, height, a}));
    for (const b of rects.slice(i+1)) {
      assert.ok(Math.abs(a.x-b.x)*2 >= a.w+b.w || Math.abs(a.y-b.y)*2 >= a.h+b.h,
        JSON.stringify({width, height, a, b}));
    }
  }
}

let width = 0, height = 0;
/** @type {Rect[]} */
const labels = [];
const ctx = new Proxy({
  measureText(/** @type {string} */ text) { return { width: 8*text.length }; },
  fillText(/** @type {string} */ name, /** @type {number} */ x, /** @type {number} */ y) {
    labels.push({name, x, y, w: this.measureText(name).width + 12, h: 20});
  },
  createRadialGradient() { return { addColorStop() {} }; }
}, { get: (obj, key) => Reflect.get(obj, key) ?? (() => {}) });
class Element extends Node {
  isConnected = true;
  getBoundingClientRect() { return {left: 0, top: 0, width, height}; }
  getContext() { return ctx; }
}
/** @param {string} tag @param {Record<string,string>} attrs @param {...(Node|string)} children */
function h(tag, attrs, ...children) {
  const el = new Element(tag);
  for (const [k,v] of Object.entries(attrs || {})) el.setAttribute(k,v);
  el.append(...children.filter(Boolean));
  return el;
}
const state = { pos: 64, posY: 64, nasal: 0, pull: 0, len: 14.6, larynxX: .5 };
/** @type {(time:number|null)=>void} */
let follow = () => assert.fail('missing modulation callback');
/** @type {()=>void} */
let draw = () => assert.fail('missing frame callback');
const page = vm.createContext({
  Node, performance, document: {
    createElement: (/** @type {string} */ tag) => new Element(tag),
    createElementNS: (/** @type {string} */ _ns, /** @type {string} */ tag) => new Element(tag)
  },
  S88L10n: {t}, S88Plain: { h, icon: () => new Node('svg'), range: () => new Node('div') },
  S88Hold: { start(/** @type {object} */ _ev, /** @type {{end():void}} */ gesture) { gesture.end(); } },
  S88Frames: {
    on(/** @type {Node} */ _el, /** @type {()=>void} */ fn) { draw = fn; },
    modLive: {
      moved(/** @type {string} */ path) {
        const envelope = path.endsWith('.nasal');
        return { read: () => 0, far: () => [0, 100], now: () => envelope ? null : 100 };
      },
      each(/** @type {Node} */ _el, /** @type {typeof follow} */ fn) { follow = fn; }
    }
  }
});
page.window = page;
for (const file of ['widgets', 'tract-box', 'space-cube']) {
  vm.runInContext(readFileSync('ui/kit/' + file + '.js', 'utf8'), page);
}
const tractBox = page.S88TractBox, spaceCube = page.S88SpaceCube;
assert.ok(tractBox && typeof tractBox === 'object' && 'tract' in tractBox && typeof tractBox.tract === 'function');
assert.ok(spaceCube && typeof spaceCube === 'object' && 'create' in spaceCube && typeof spaceCube.create === 'function');
/** @type {Node & {sync():void}} */
const box = tractBox.tract({
  track: 3, operator: 1, singer: true, read: () => state, done() {},
  setSquare(/** @type {number} */ pos, /** @type {number} */ posY) { Object.assign(state, {pos, posY, pull:100}); },
  setNasal(/** @type {number} */ nasal) { state.nasal = nasal; },
  setLarynx(/** @type {number} */ len, /** @type {number} */ x) { Object.assign(state,{len, larynxX:x}); }
});
const tract = find(box, '.vl-pane-tract'), square = find(box, '.vl-pane-square');
const grips = tract.querySelectorAll('.vl-handle');
assert.equal(grips.length, 3);
for (const b of grips) {
  assert.ok(b.attrs['aria-label'] && b.attrs['aria-description'] && b.title && b.textContent);
  assert.ok(b.dataset.song?.startsWith('tracks.3.patch.ops.1.'));
  const before = b.attrs['aria-valuetext'];
  fire(b, 'keydown', {key: 'ArrowUp'});
  assert.notEqual(b.attrs['aria-valuetext'], before);
}
const nose = find(tract,'.vl-h-velum'), throat = find(tract,'.vl-h-larynx');
const saved = {...state}, x = css(throat,'left'), y = css(nose,'top');
follow(10);
assert.notEqual(css(throat,'left'), x);
assert.equal(css(nose,'top'), y);
assert.deepEqual(state, saved);
follow(null);
assert.equal(css(throat,'left'), x);
assert.ok(find(tract,'.vl-reach').attrs.d);

/** @param {Node} el */
const centre = el => ({ x: css(el,'left')*width/100, y: css(el,'top')*height/100 });
// Nothing is stretched: both drawings are square, with one scale across and down.
for (const svg of box.querySelectorAll('.vl-svg')) {
  const [,, across, down] = svg.attrs.viewBox?.split(' ').map(Number) ?? [];
  assert.ok(across && across === down && !svg.attrs.preserveAspectRatio);
}
for (const viewport of [320,390,520,1440]) {
  // Two 12px card insets and the tract's 6px inset on each side.
  // (a square, 240 units each way)
  width = height = viewport === 1440 ? 360 : Math.min(360, viewport-60);
  const unit = width/240;
  // The two view choices share a full row with a 6px gutter.
  const tabs = find(box, '.vl-view-tabs').querySelectorAll('button');
  assert.equal(tabs.length,2);
  for (const tab of tabs) assert.ok(tab.textContent.length*8 + 12 <= (width-6)/2);
  for (const pos of [0,64,127]) for (const posY of [0,64,127])
  for (const nasal of [0,100]) for (const len of [13,14.6,19]) for (const larynxX of [0,.5,1]) {
    Object.assign(state,{pos,posY,nasal,len,larynxX});
    box.sync();
    const rects = tract.querySelectorAll('.vl-anat').map(el => ({name: el.textContent,...centre(el),w:48,h:18}));
    for (const el of grips) {
      const {x,y} = centre(el);
      const [dx,dy] = el === throat ? [0,-32] : el === nose ? [0,32] : [47,0];
      rects.push({name: el.className,x,y,w:44,h:44}, {name: el.textContent,x:x+dx,y:y+dy,w:48,h:18});
    }
    const lip = find(tract,'.vl-lip');
    rects.push({ name:'upper lip', x:(Number(lip.attrs.x)+4)*unit, y:(Number(lip.attrs.y)+2)*unit,
      w:8*unit, h:4*unit });
    const wave = find(tract,'.vl-glot-wave').attrs.d?.match(/[\d.]+/g)?.map(Number) ?? [];
    const xs = wave.filter((_,i)=>!(i%2)), ys = wave.filter((_,i)=>i%2);
    rects.push({ name: 'wave', x:(Math.min(...xs)+Math.max(...xs))*unit/2,
      y:(Math.min(...ys)+Math.max(...ys))*unit/2, w:(Math.max(...xs)-Math.min(...xs))*unit+2,
      h:(Math.max(...ys)-Math.min(...ys))*unit+2 });
    clear(width,height,rects);
    const sq = find(square,'.vl-handle');
    clear(width,height,[{name:'square',...centre(sq),w:44,h:44},
      ...square.querySelectorAll('.vl-sq-lbl').filter(el => el.attrs.visibility !== 'hidden').map(el => ({
        name:el.textContent, x:Number(el.attrs.x)*unit,y:Number(el.attrs.y)*unit,w:18*unit,h:13*unit
      }))]);
  }

  width = viewport === 1440 ? 672 : viewport-12;
  height = viewport === 1440 ? 222 : 288;
  let chosen = 0;
  const voices = ['Alto','Tenor','Bass'].map((name,t) => ({
    name, key: 't'+t, strip:{t}, lfo:{shape:0}, x:0, height:0, depth:25, color:'#a26318',
    get selected() { return chosen === t; }
  }));
  /** @type {Node} */
  const cube = spaceCube.create({
    small: viewport !== 1440, voices: () => voices, wings: () => [], selected: () => voices[chosen],
    readAspect: () => 50, readEar: () => 30, readWalls: () => 40, meter: () => 0, stageOn: () => false, inCanon: () => ({ can: false, on: false, tip: '' }),
    choose(/** @type {{t:number}} */ strip) { chosen = strip.t; },
    place() { assert.fail('cycling a stack must not move a track'); }
  });
  for (const v of voices) {
    labels.length = 0;
    draw();
    const hit = find(cube,'.sc-hit');
    const x = css(hit,'left')+18, y = css(hit,'top')+18;
    assert.equal(labels[0]?.name, v.name+' +2');
    assert.equal(labels.filter(q => q.name.includes('+')).length, 1);
    clear(width,height,[...labels,{name:'orb',x,y,w:32,h:32},{name:'height',x,y:y-29,w:18,h:18}]);
    const target = chosen === 1 ? labels[0] : {x,y};
    assert.ok(target);
    fire(find(cube,'canvas'),'pointerdown',{clientX:target.x,clientY:target.y});
  }
  assert.equal(chosen,0);
  console.log('ok   Voice Lab and Space Cube at',viewport);
}
