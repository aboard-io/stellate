// Run the photographer in Node. Replace the GPU and canvas with recorders,
// keeping the real look, draw list, Room projection, wave bank and cube.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Stand, T } from './table/drawn.mjs';
import { inNode, panelPhotographs, indexPhotos, projections, read, UI } from '../tools/shelf_catalog.mjs';
import { subject } from '../tools/shelf_subject.mjs';
import { portrait } from '../tools/shelf_portrait.mjs';
import { assembleRoom, instruments, readParts } from '../tools/instrument.mjs';

const noop = () => {};
class Bounds {
  left = Infinity; right = -Infinity; top = Infinity; bottom = -Infinity;
  /** @param {number} x @param {number} y */
  point(x,y) {
    this.left = Math.min(this.left,x); this.right = Math.max(this.right,x);
    this.top = Math.min(this.top,y); this.bottom = Math.max(this.bottom,y);
  }
  /** @param {Bounds} b @param {number} x @param {number} y @param {number} scale */
  include(b,x,y,scale) {
    this.point(x + b.left*scale, y + b.top*scale);
    this.point(x + b.right*scale, y + b.bottom*scale);
  }
}

let tile = new Bounds(), projected = new Bounds(), cube = new Bounds();
let id = '', vertices = 0;
const traces = new Set(), colors = new Set();
/** @typedef {Array<[{v:number[]},Float32Array,number,number[]]>} Rows */
const tape = read('tape-room.js');
const method = tape.slice(tape.indexOf('    portrait(rows) {'), tape.indexOf('    table: t =>'));
const S = { studio: {clear:[.2,.3,.4]}, unit:900, view:{d:200} };
const gl = new Proxy({drawingBufferWidth:1280,drawingBufferHeight:860}, {get: (obj,k) => Reflect.get(obj,k) ?? noop});
const batch = {
  /** @type {Rows} */
  rows: [],
  /** @param {Rows} rows */
  set(rows) { this.rows = rows; }
};
const room = vm.runInNewContext('({state:S, mesh:m=>m, guests(){}, eye:()=>[0,40,300],'+method+'})', {
  S, gl, canvas:{height:860}, isClear:noop, hudBatch:batch,
  document:{createElement:()=>({getContext:()=>({drawImage:noop})})},
  /** @param {{rows:Rows}} batch @param {Float32Array} vp @param {boolean} clear */
  drawHudBatch(batch,vp,clear) {
    if (clear) return;
    projected = new Bounds();
    for (const [{v},m,material,colour] of batch.rows) {
      assert.ok(Number.isFinite(material) && colour?.length === 3, id);
      for (let i=0;i<v.length;i+=8) {
        /** @param {number} k */
        const at = k => ((m[k]??0)*(v[i]??0)+(m[k+4]??0)*(v[i+1]??0)+(m[k+8]??0)*(v[i+2]??0)+(m[k+12]??0))*(vp[k*5]??0)+(vp[k+12]??0);
        const x = at(0), y = at(1), z = at(2);
        if (!(Math.max(Math.abs(x),Math.abs(y),Math.abs(z)) < 1)) assert.fail(id+' clipped in Room');
        projected.point((1+x)/2,(1-y)/2);
        vertices++;
      }
    }
  },
});
const stand = Stand.make(room,T);

// Same 256 samples per frame as loadTables, from the actual local RIFF bank.
const bank = readFileSync(UI+'/tables.wav').subarray(44);
/** @type {number[]} */
const trace = [];
const pen = new Proxy({
  /** @param {number} x @param {number} y */
  lineTo(x,y) { cube.point(x,y); },
  /** @param {number} x @param {number} y */
  moveTo(x,y) { cube.point(x,y); },
  createRadialGradient:()=>({addColorStop:noop}),
}, {get:(obj,k)=>Reflect.get(obj,k) ?? noop});
const cv = {clientWidth:400, clientHeight:400, style:{},getContext:()=>pen,setAttribute:noop};
const parent = vm.createContext({
  performance, console, document:{body:{append:noop}},
  S88Plain:{h:(/** @type {string} */ tag)=>tag==='canvas'?cv:{querySelector:()=>cv,remove:noop}},
  ResizeObserver:class { observe() {} },
});
parent.window = parent;
for (const f of ['model.js','tape-stuffs.js','kit/cube.js','kit/controls.js']) vm.runInContext(read(f),parent,{filename:f});
const model = parent.S88;
assert.ok(model && typeof model === 'object');
Object.assign(model,{
  bankIndex: () => read('tables.json'),
  bank: () => ({bytes:bank.length,read:(/** @type {number} */ start,/** @type {number} */ n)=>Uint8Array.from(bank.subarray(start,start+n)).buffer}),
});
let density = 0, attempts = 0;
const output = {
  /** @param {number} x @param {number} y */
  scale(x,y) { assert.equal(x,y); if (!density) density=x; },
  /** @param {object} image @param {number} x @param {number} y @param {number} w @param {number} h */
  drawImage(image,x,y,w,h) {
    if (image === cv) tile.include(cube,x,y,w/cv.clientWidth);
    else {
      tile.point(x+w*projected.left,y+h*projected.top);
      tile.point(x+w*projected.right,y+h*projected.bottom);
    }
  },
  fillRect:noop,beginPath:noop,strokeStyle:'',
  /** @param {number} x @param {number} y */
  lineTo(x,y) { tile.point(x,y); trace.push(y); },
  stroke() { colors.add(this.strokeStyle); traces.add(trace.join()); },
};

const world = vm.createContext({
  window:{parent,S88Table:{page:{room,stand}},S88TableStand:Stand,S88TableMaterials:parent.S88TableMaterials},
  document:{createElement:()=>({
    width:0,height:0,getContext:()=>output,
    toDataURL() {
      assert.equal(this.width,640*density);
      assert.equal(this.height,400*density);
      // First try exceeds 90,000 bytes. The second fits exactly.
      const length = density===2 ? (++attempts===1 ? 120004 : 120000) : 4;
      return 'data:image/webp;base64,'+'A'.repeat(length);
    }
  })},
  fetch:(/** @type {string} */ path)=>({ok:true,arrayBuffer:()=>Uint8Array.from(readFileSync(UI+'/'+path)).buffer}),
});
const run = vm.runInContext('('+portrait.toString()+')',world);
assert.ok(typeof run === 'function');
const coverage = [];
const shots=panelPhotographs();
const update = process.argv.includes('--write-points');
/** @param {number[][]} points */
function checkPoints(points) {
  assert.equal(points.length,4,id);
  const key = id.slice(5);
  if (shots.get(id)?.startsWith('room/model-panel/') && key === shots.get(id)?.split('/')[2]) {
    if (update) projections[key] = points;
    else {
      const kept = projections[key];
      // The page and node round a projected vertex a pixel or two apart.
      assert.ok(kept && points.every((p,i) => p.every((v,j) => Math.abs(v - (kept[i]?.[j] ?? NaN)) <= 3)), id);
    }
  }
}

// Keep exercising both original camera setups now that these entries
// have offline portraits. This retains all 103 browser projection checks.
shots.set('inst-muted-electric-guitar','room/model-panel/muted-guitar');
shots.set('inst-wave-cube-brass','room/wave-cube-panel/BRASS');
for (const [key,address] of shots) {
  if (inNode(address)) continue;
  if (!key.startsWith('inst-')) continue;
  id = key;
  density = attempts = 0;
  tile = new Bounds(); cube = new Bounds(); trace.length = 0;
  const plan = subject(address), k = plan.kind;
  if (k && !plan.meshes && !plan.study) {
    const look = Stand.LOOKS[k], draw = look.draw;
    const spec = instruments.has(k) && read("table/things/"+k+"/look.js").startsWith("// Generated from parts") ? assembleRoom(readParts(k)) : null;
    // Observe which named parts actually reached the list, after miniSkip.
    const seen = new Set();
    /** @param {{part:(name:string,...args:unknown[])=>void,list:unknown[]}} p @param {unknown} t */
    look.draw = (p,t) => {
      const part = p.part;
      p.part = (name,...args) => {
        const n = p.list.length;
        part(name,...args);
        if (p.list.length > n) seen.add(name);
      };
      try { draw.call(look,p,t); } finally { p.part = part; }
    };
    try { checkPoints((await run(plan)).points); } finally { look.draw = draw; }
    assert.ok(seen.size,id);
    if (id === 'inst-kettle-drum') {
      assert.ok(seen.has('bowl') && seen.has('hide') && seen.has('pedal'));
      assert.ok(!seen.has('pot') && !seen.has('spout'));
    }
    if (id === 'inst-clarinet') {
      assert.ok(seen.has('bell') && seen.has('reed') && seen.has('posts2'));
      for (const name of seen) assert.doesNotMatch(name,/^(jar|arm|tip|puff|mouth|cheek|pleat|post$|water)/);
    }
    if (id === 'inst-alto-sax') assert.equal(k,'alto-sax');
    if (id === 'inst-cello') assert.equal(k,'bowed-cello');
    if (['inst-trombone','inst-plunger-trombone'].includes(id)) {
      assert.equal(k,'tenor-trombone');
      assert.ok(tile.right-tile.left > 530);
      assert.ok(batch.rows.some(r=>r[2]===Stand.MATERIAL.silver), 'mouthpiece');
      const cup = plan.extras?.find(q=>q.material===Stand.MATERIAL.rubber);
      if (id === 'inst-trombone') assert.ok(!cup);
      else {
        assert.ok(cup && plan.bell);
        for (let j=0;j<3;j++) assert.ok(Math.abs((cup.matrix[12+j]??0)-(plan.bell[j]??0)) < .01);
      }
    }
    if (id === 'inst-harmonica') {
      assert.equal(plan.extras?.filter(q=>q.material===Stand.MATERIAL.aluminium).length,2);
      // The openings are between successive teeth. Screw slots on the
      // covers are also black but outside the ten playing channels.
      const holes = plan.extras?.filter(q=>q.material===Stand.MATERIAL.ebony && Math.abs(q.matrix[12]??Infinity)<4);
      assert.equal(holes?.length,10);
      for (const [i,q] of (holes||[]).entries()) {
        assert.ok(Math.max(...q.colour)<.05);
        assert.ok(Math.abs((q.matrix[12]??Infinity)-(.8*i-3.6))<.01);
      }
      assert.ok(tile.right-tile.left > 2*(tile.bottom-tile.top));
    }
    if (['inst-agogo','inst-bell-plate','inst-finger-snaps'].includes(id))
      assert.ok(batch.rows.some(r=>r[2]===Stand.MATERIAL.enamel && Math.min(...r[3])>.2 && Math.max(...r[3])<.6),id+' neither dark nor burned out');
    if (['violin','plucked-cello','steel-guitar'].includes(k)) {
      assert.ok(plan.extras?.some(q=>q.mesh.v.length>2000),id);
      for (const name of seen) {
        const q = spec.draw[Number(name.slice(4))];
        assert.ok(!(q.of==='ebony' && q.size?.[2]>=5),id+' anchor block');
      }
    }
    if (k === 'pipes') assert.deepEqual([...seen].sort(),['gauze','pipe']);
    if (['gong','vibraphone'].includes(k)) assert.ok(seen.has('frame'),id);
    if (['finger-bass','fretless-bass'].includes(k)) {
      const frets = [...seen].filter(name=>{
        const q = spec.draw[Number(name.slice(4))];
        return q.of === 'nickelSilver' && q.size;
      });
      assert.equal(frets.length, k === 'finger-bass' ? 20 : 0,id);
    }
    if (plan.source === 'picked-bass') assert.ok(batch.rows.some(r=>r[2]===Stand.MATERIAL.celluloid));
    if (plan.source === 'muted-guitar') assert.ok(batch.rows.some(r=>r[2]===Stand.MATERIAL.redFelt));
    for (const name of seen) {
      assert.ok(!['hand','stand','mic','upright','stem','socket'].includes(name),id+' '+name);
      assert.ok(!look.accessories?.includes(name),id+' '+name);
      if (!spec) continue;
      assert.match(name,/^near\d+$/,id);
      const q = spec.draw[Number(name.slice(4))];
      assert.ok(q && !q.holder && !plan.skip.includes(name),id+' '+name);
      if (['harmonica','bongo','woodblock','agogo','bagpipe-trumpet'].includes(k)) assert.ok(q.piece >= 0,id);
      if (k === 'conch') assert.equal(q.piece,0,id+' microphone or turntable');
      if (k === 'cowbell') assert.ok(q.piece > 0,id);
      if (k === 'helicopter') assert.ok(q.piece > 1,id);
      if (['ocarina','shakuhachi','recorder','shehnai'].includes(k)) assert.notEqual(q.of,'rubber',id);
    }
  } else {
    if (k) checkPoints((await run(plan)).points);
    else await run(plan);
  }
  if (address.startsWith('room/model-panel/')) {
    assert.equal(density,2,id);
    assert.equal(attempts,2,id);
  }
  const {left,right,top,bottom} = tile;
  const w = k ? 640 : 480, h = k ? 400 : 300;
  const fill = Math.max((right-left)/w,(bottom-top)/h);
  const info = id+' '+JSON.stringify(tile);
  assert.ok(left>=0 && right<=w && top>=0 && bottom<=h,info);
  assert.ok(fill>=.70 && fill<=.92, info);
  if (k) assert.ok(Math.abs(left+right-w)<.01 && Math.abs(top+bottom-h)<.01,info);
  else assert.ok(Math.abs(left+right-w)<1 && Math.abs(top+bottom-h)<10,info);
  if (process.argv.includes('--list')) console.log(id,(fill*100).toFixed(1),Math.round(right-left),Math.round(bottom-top));
  coverage.push(fill);
}
assert.ok(coverage.length >= 103);
assert.equal(traces.size,15);
assert.equal(colors.size,15);
console.log('ok',coverage.length,'portraits,',vertices,'vertices,',Math.min(...coverage).toFixed(3),'to',Math.max(...coverage).toFixed(3),'coverage');

if (update) indexPhotos();
