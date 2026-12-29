import test from 'node:test';
import assert from 'node:assert/strict';
import { T, Stand, Batch, clearMaterials, drawn as rawDrawn, outside } from './drawn.mjs';

/**
 * @typedef {[number, number, number]} Vec3
 * @typedef {{ name: string; material: string; colour: unknown; points: Vec3[]; faces: number[] }} DrawnPart
 * @typedef {{ singer?: number; told?: readonly number[]; still?: boolean; secs?: number }} DrawnOpts
 * @typedef {(kind: string, opts?: DrawnOpts) => DrawnPart[]} DrawnFn
 * @typedef {[{ i: { length: number } }, unknown, unknown, unknown, unknown, unknown, ({ kind?: string; batch?: string; id?: number } | undefined)?]} BatchRow
 * @typedef {readonly [number, number, number, number, number, number, number, number, number, number]} FootContact
 * @typedef {{ solids(a: number, b: number, fn: () => boolean): BatchRow[]; feet(a: number, b: number): { floor: readonly FootContact[] } }} GuestsHandle
 */

/** @param {unknown} fn @returns {fn is DrawnFn} */
function isDrawnFn(fn) { return typeof fn === 'function'; }
/** @type {unknown} */
const drawnValue = rawDrawn;
if (!isDrawnFn(drawnValue)) throw new Error('drawn unavailable');
const drawn = drawnValue;

const solos = ['singer','singer','singer','baritone','baritone','baritone'];
const vowels = /** @type {const} */ ([[.94,0,.08],[.62,.06,.28],[.22,.12,.54],[.56,.52,.12],[.22,.68,.14],[.04,1,0,1]]);
/** @param {DrawnPart[]} list @param {string} key @returns {Vec3[]} */
const part = (list, key) => {
  const hit = list.find(p => p.name.endsWith(key));
  assert.ok(hit, key);
  return hit.points;
};
/** @param {Vec3[]} points @param {0 | 1 | 2} axis */
const span = (points, axis) => {
  const values = points.map(p=>p[axis]);
  return Math.max(...values) - Math.min(...values);
};

test('each singing machine fits the body, stands on the floor and has controls at mouth and chest', () => {
  for (const [singer,kind] of [...solos,'choristers'].entries()) {
    const list = drawn(kind,{singer});
    const solids = T.solidsOf({kind,set:{}});
    assert.equal(Math.min(...part(list,'foot').map(p=>p[1])),0);
    assert.equal(list.filter(p=>p.name.endsWith('mouth')).length, singer===6 ? 3 : 1);
    for (const {points,name} of list) for (const p of points)
      assert(solids.some((/** @type {unknown} */ q)=>outside(q,p)<.7),name);
    assert.equal(list.filter(p=>p.name.endsWith('folds')).length,1);
    assert.equal(list.filter(p=>p.name==='foot').length,2);
    assert(list.every(p=>['walnut','brassLacquered','brassTarnished','springSteel','leather','redFelt'].includes(p.material)));
    const grips = Stand.LOOKS[kind].grips({singer});
    for (const g of grips) {
      if (g.dial==='LEVEL') assert(list.some(p=>p.name.endsWith('mouth') &&
        p.points.some(q=>Math.hypot(...q.map((v,i)=>v-g.at[i])) < 4)));
      else assert(g.dial==='CHEST' && g.part===0 && g.at[1]>55 && g.at[1]<90);
    }
  }
});

test('the lips show five distinct vowels, M closes, and reduced motion leaves only articulation', () => {
  /** @param {readonly number[]} told @param {boolean} [still] @param {number} [secs] */
  const pose = (told, still=true, secs=1) => drawn('baritone',{singer:3,told,still,secs});
  const [ah,eh,ee,oh,oo,m] = vowels.map(v=>{
    const mouth = part(pose(v),'mouth');
    return {w:span(mouth,2),h:span(mouth,1),x:Math.max(...mouth.map(p=>p[0]))};
  });
  assert.ok(ah && eh && ee && oh && oo && m);
  assert(ah.h>eh.h && eh.h>ee.h && ee.w>eh.w && eh.w>ah.w);
  assert(oh.w<ah.w && oo.w<oh.w && oo.h<oh.h && oo.x>oh.x && oh.x>ah.x);
  assert(m.h<.3);
  const air=[.17,.08,.05,.15,.92,0,0,.25,0,0,0,.6];
  const fixed=pose(air), live=pose(air,false), quiet=pose([],false);
  assert.deepEqual(quiet,pose([],false,3));
  for (const key of ['folds','link','bend']) assert.deepEqual(part(fixed,key),part(quiet,key));
  assert.notDeepEqual(part(fixed,'lip'),part(quiet,'lip'));
  assert.deepEqual(live,pose(air,false,3));
  assert(span(part(live,'folds'),1)>span(part(quiet,'folds'),1)+8);
  const high=pose([...air.slice(0,8),.92],false);
  /** @param {DrawnPart[]} list @returns {Vec3[]} */
  const collar=list=>{
    const hit=list.filter(p=>p.name.endsWith('plate') && p.material==='leather')[0];
    assert.ok(hit);
    return hit.points;
  };
  const hiCollar=collar(high)[0], liveCollar=collar(live)[0];
  assert.ok(hiCollar && liveCollar);
  assert(hiCollar[1]>liveCollar[1]+10);
  assert(span(part(pose([.9,0,0,0,0,.6],false),'mouth'),1)>span(part(pose([.9],false),'mouth'),1));

});

test('six soloists fit one grand, including actual batch padding and a change of distance', () => {
  let calls = 0, triangles = 0;
  /** @type {GuestsHandle | undefined} */
  let guests;
  const gl = new Proxy({
    /** @param {number} _ @param {number} n @param {number} _type @param {number} _offset @param {number} count */
    drawElementsInstanced(_,n,_type,_offset,count) { calls++; triangles+=count*n/3; },
  }, { get: (o, k) => (k === 'drawElementsInstanced' ? o.drawElementsInstanced : () => ({})) });
  const batch = Batch.make(gl);
  const room = {state:{unit:900,view:{d:200}}, eye:()=>[0,40,300], mesh:batch.mesh, guests:(/** @type {GuestsHandle} */ g)=>{guests=g;}};
  const stand = Stand.make(room,T);
  const state = T.state({things:[...solos,'choristers','piano'].map((kind,slot)=>({kind,slot,x:slot*250,y:0,turn:90,set:{}}))});
  T.stands.figure = (/** @type {number} */ slot) => slot;
  try {
    stand.table(state);
    stand.now({things:state.things.map(()=>[0,0,0,...vowels[0]])},1,.016,false);
    const frame = () => { assert.ok(guests); return guests.solids(0,0,()=>false); };
    /** @param {BatchRow[]} rows */
    const measure = rows => {
      calls=triangles=0;
      batch.set(rows,(/** @type {string} */ m)=>clearMaterials.includes(m));
      for (const clear of [false,true]) batch.each(clear,{u:()=>0},(/** @type {() => void} */ draw)=>draw());
      return {calls,triangles};
    };
    for (let i=0;i<4;i++) frame(); // Progressive first builds.
    const all = frame();
    const rows = all.filter(r=>r[6]?.kind!=='choristers');
    const grand = measure(rows.filter(r=>r[6]?.kind==='piano'));
    /** @param {BatchRow[]} list */
    const cast = list => list.filter(r=>r[6]?.batch==='figures');
    assert.equal(new Set(cast(rows).map(r=>r[6]?.id)).size,6);
    const near = measure(cast(rows));
    assert(near.calls===1 && near.calls<=grand.calls && near.triangles<=grand.triangles);
    assert.equal(near.triangles,cast(rows).reduce((n,r)=>n+r[0].i.length/3,0));
    room.state.view.d=1400;
    const far = measure(cast(frame().filter(r=>r[6]?.kind!=='choristers')));
    assert(far.triangles>0 && far.triangles<near.triangles/2);
    room.state.view.d=200;
    assert.deepEqual(measure(cast(frame().filter(r=>r[6]?.kind!=='choristers'))),near);
    const choir = measure(cast(all));
    assert.equal(new Set(cast(all).map(r=>r[0])).size,new Set(cast(rows).map(r=>r[0])).size);
    assert.ok(guests);
    const contacts=guests.feet(0,0).floor.filter(f=>f[9]<7);
    assert.equal(contacts.length,14);
    assert(contacts.every(f=>f[6]>0 && f[7]>0));
    assert(choir.triangles>near.triangles && choir.triangles<=grand.triangles && choir.calls===1);
    console.log({grand,near,far,choir});
  } finally {
    delete T.stands.figure;
    batch.end();
  }
});
