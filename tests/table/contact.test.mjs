// Contact measurements in instrument cm, using the same transforms as Stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Stand, T, Robot, Play, display } from './drawn.mjs';

import { readParts, assembleRoom } from '../../tools/instrument.mjs';

/**
 * @typedef {ArrayLike<number>} Mat4
 * @typedef {[number, number, number]} Vec3
 * @typedef {{ x?: number; y?: number; z?: number; turn?: number; tip?: number; roll?: number; size?: number | readonly [number, number, number] }} DrawOpts
 * @typedef {{ pivot?: unknown; channel?: number; threshold?: number; vector?: number }} SpecMotion
 * @typedef {{ of?: string; motion?: SpecMotion | number; size?: number[]; at?: number[]; line?: number[][]; rod?: number[]; axis?: string; rings?: number[][] }} SpecPart
 */

const { K } = Stand;
/** @param {Mat4} m @returns {Vec3} */
const point = (m,x=0,y=0,z=0) => [
  (m[12]??0)+x*(m[0]??0)+y*(m[4]??0)+z*(m[8]??0),
  (m[13]??0)+x*(m[1]??0)+y*(m[5]??0)+z*(m[9]??0),
  (m[14]??0)+x*(m[2]??0)+y*(m[6]??0)+z*(m[10]??0),
];
/** @param {readonly number[]} a @param {readonly number[]} b */
const dist = (a,b) => Math.hypot(...a.map((v,i)=>v-(b[i]??0)));
/** @type {Record<string, { count: number; max: number; kind?: string; n?: number }>} */
const results = {};
/** @param {string} group @param {string} kind @param {number} n @param {number} error @param {number} limit */
function check(group,kind,n,error,limit) {
  const r = results[group] ||= {count:0,max:0};
  ++r.count;
  if (error > r.max) Object.assign(r,{max:error,kind,n});
  assert(error <= limit, [group,kind,n,error,limit].join(' '));
}
/** @param {Mat4} m @param {DrawOpts} o @returns {Mat4} */
function move(m,o) {
  m=K.mul(m,K.at(o.x||0,o.y||0,o.z||0));
  if(o.turn) m=K.mul(m,K.turn(o.turn));
  if(o.tip) m=K.mul(m,K.tip(o.tip));
  if(o.roll) m=K.mul(m,K.roll(o.roll));
  return m;
}
/** @param {string} kind */
function rig(kind) {
  const look=Stand.LOOKS[kind], t={kind,slot:0,set:{}}, state={things:[t]}, keep={};
  /** @param {number[]} notes @param {number[]} [told] */
  return (notes,told=[])=>{
    /** @type {{ keep: object; told: number[]; more(i?: number): number; eased(i: number): number; at(): number; eye: number[]; px: number; v(): number; lies: unknown[]; secs: number; dt: number; dice(): number; made(): string; action?: { channels: number[] } }} */
    const g={keep,told,more:()=>0,eased:i=>told[i]||0,at:()=>0,eye:[0,0,0],px:10,v:()=>0,lies:[],secs:0,dt:1/60,dice:()=>.5,made:()=>''};
    Robot.prepare(t,g,look,state,{heldNotes:[notes]});
    /** @type {Vec3[]} */ const pads=[];
    /** @type {Vec3[]} */ const sticks=[];
    /** @type {Map<string, Mat4>} */ const parts=new Map();
    /** @type {Mat4[]} */ const matrices=[];
    let m=K.at();
    const P={light(){},
      /** @param {DrawOpts} o @param {() => void} f */
      in(o,f) {const was=m; m=move(m,o); f(); m=was;},
      /** @param {string} id @param {unknown} _mat @param {unknown} _col @param {DrawOpts} [o] */
      part(id,_mat,_col,o={}) {
        const a=move(m,o);
        if(o.size!=null) matrices.push(K.mul(a,Array.isArray(o.size)?K.size(...o.size):K.size(o.size)));
        else matrices.push(a);
        if(id==='pad' && Array.isArray(o.size) && o.size[1]===.72) pads.push(point(a));
        if(id==='stick') { assert(Array.isArray(o.size)); sticks.push(point(a,0,o.size[1])); }
        parts.set(parts.has(id)?id+"-"+parts.size:id,a);
      }};
    Robot.draw(P,t,g,look,state);
    return {pads,sticks,parts,g,matrices,body(){ look.draw(P,g); return parts; }};
  };
}
// The software Room binds slot zero to track zero.
display()(T.state({things:[],strings:[]}),{things:[]},{held:[[]]});

test('white and black caps, low to high jumps and ten simultaneous contacts',()=>{
  for(const [kind,look] of Object.entries(Stand.LOOKS)) {
    const p=look.play;
    if(p?.player!=='keys' && p?.player!=='accordion') continue;
    const draw=rig(kind), keys=Play.notes(p), idle=draw([]).body();
    const caps=new Map();
    if(look.frames) for(const item of p.items) {
      const [n,x,y,z]=item;
      const a=[x,y,z];
      const closest=[...idle].sort((u,v)=>dist(point(u[1]),a)-dist(point(v[1]),a))[0];
      assert(closest);
      assert(dist(point(closest[1]),a)<.4,kind+' '+n);
      caps.set(item,closest[0]);
    }
    const jumps=keys.flatMap((/** @type {number} */ n,/** @type {number} */ i)=>[n,keys.at(-1-i)]).slice(0,keys.length);
    for(const notes of [...jumps.map((/** @type {number} */ n)=>[n]),keys.slice(-10),keys.slice(0,10)]) {
      const active=draw(notes), body=active.body();
      assert.equal(active.pads.length,notes.length,kind);
      for(const n of notes) {
        const left=notes.length===1 ? n<Math.round((keys[0]+keys.at(-1))/2) : notes.indexOf(n)<5;
        const manual=p.manuals>1 && left ? 1 : 0;
        const cap=p.items.find((/** @type {number[]} */ it)=>it[0]===n && it[8]===manual);
        const axis=p.axis==='z'?2:p.player==='accordion'?1:0;
        let target=cap.slice(1,4);
        if(look.frames) {
          const id=caps.get(cap), m=body.get(id), im=idle.get(id);
          assert(m && im);
          target=point(m);
          const movement=dist(target,point(im));
          assert(movement>.02,kind+' stationary '+n);
          if(p.player==='keys') {
            const surface=point(m,0,cap[5]/2,(cap[7]&1)?0:cap[6]*.29);
            const miss=Math.min(...active.pads.map(([x,y,z])=>dist([x,y-.45,z],surface)));
            check('key surface',kind,n,miss,cap[4]/2);
          }
        } else {
          const key=[...body].find(([id,m])=>/^(black|white|w[0-9]|wLow|wTop)/.test(id) && Math.abs((m[14]??0)-cap[3])<.02);
          assert(key && (key[1][1]??0)>.03,kind+' stationary '+n);
        }
        const error=Math.min(...active.pads.map(a=>Math.abs(a[axis]-target[axis])));
        check(p.player,kind,n,error,cap[axis+4]/2);
      }
    }
    assert.equal(draw([]).pads.length,0);
  }
});

test('stops, plucks, pads, valves, slide, sticks and fitted beaters',()=>{
  for(const [kind,look] of Object.entries(Stand.LOOKS)) {
    const p=look.play;
    if(!p || ['keys','accordion','self','builtin'].includes(p.player)) continue;
    const draw=rig(kind);
    const spec=p.grips || p.bow || p.slide || p.valves || p.holes || p.pedal ? assembleRoom(readParts(kind)) : null;
    if(p.pedal) {
      const i=spec.draw.findIndex((/** @type {SpecPart} */ q)=>typeof q.motion==='object' && q.motion?.pivot && q.size && (q.at?.[1]??0)<15);
      for(const notes of [[],Play.notes(p),[]]) {
        const parts=draw(notes).body(), board=parts.get('near'+i), shoe=parts.get('shoe');
        assert(board && shoe);
        for(const x of [-7,7]) {
          const sole=point(shoe,x);
          const surface=point(board,x,spec.draw[i].size[1]/2);
          check('pedal',kind,notes[0],dist(sole,surface),.01);
        }
      }
    }
    for(const n of Play.notes(p)) {
      // Exercise both ends of a native valve's travel independently of
      // note choice. Fitted players get their actual generated frame.
      const v=draw([n],[1,1,1,0,0,0,0,0,0,0,0,0,n%2,6]), {pads,sticks,g}=v;
      /** @param {readonly number[]} target */
      const nearest=target=>Math.min(...pads.map(a=>dist(a,target)));
      if(p.strings && !p.grips) {
        const pick=Play.pickString(p,n), s=pick.s;
        if(pick.semi>0) {
          const ratio=2**((s[0]-n)/12);
          const stop=s.slice(4,7).map((/** @type {number} */ x,/** @type {number} */ i)=>x+(s[i+1]-x)*ratio);
          check(p.player,kind,n,nearest(stop),.37);
        }
        if(!p.bow) check('pluck',kind,n,nearest(s.slice(7,10)),.37);
        else {
          const parts=v.body();
          const i=spec.draw.findIndex((/** @type {SpecPart} */ q)=>q.of==='ebony' && q.motion && (q.size || q.line));
          const q=spec.draw[i], m=parts.get('near'+i);
          assert(m);
          const at=q.line?point(m,...q.line[2].map((/** @type {number} */ x,/** @type {number} */ i)=>(x+q.line[0][i])/2)):point(m);
          check('bow grip',kind,n,nearest(at),1.1);
        }
      }
      if(p.holes) {
        const parts=v.body();
        for(const h of p.holes) {
          if((g.action?.channels[h[6]]??0)<=.5) continue;
          const i=spec.draw.findLastIndex((/** @type {SpecPart} */ q)=>q.rod && ['leather','rubber','ivorySubstitute'].includes(q.of??'') &&
            typeof q.motion==='object' && (q.motion?.channel===h[6] || q.motion?.threshold===h[6]));
          const partM=i<0 ? undefined : parts.get('near'+i);
          const pad=i<0 ? h.slice(0,3) : (assert(partM), point(partM,0,spec.draw[i].rod[1]/2));
          check('pad',kind,n,nearest(pad),Math.max(.45,h[3]));
        }
      }
      if(p.valves) {
        const parts=v.body();
        p.valves.forEach((/** @type {unknown} */ _valve,/** @type {number} */ i)=>{
          if((g.action?.channels[i+1]??0)<=.5) return;
          const j=spec.draw.findIndex((/** @type {SpecPart} */ q)=>q.rod && q.of==='rubber' &&
            (q.motion===i || (typeof q.motion==='object' && q.motion?.channel===i+1)));
          const partM=parts.get('near'+j);
          assert(partM);
          const at=point(partM,0,spec.draw[j].rod[1]);
          at[1]+=.45;
          check('valve',kind,n,nearest(at),.02);
        });
      }
      if(p.slide) {
        const i=spec.draw.findIndex((/** @type {SpecPart} */ q)=>q.rod && q.axis==='y' && typeof q.motion==='object' && q.motion?.channel===1);
        const partM=v.body().get('near'+i);
        assert(partM);
        const at=point(partM,0,spec.draw[i].rod[1]/2);
        check('slide',kind,n,nearest(at),.01);
      }
      if(p.player==='sticks' && !p.grips) {
        const head=p.heads.find((/** @type {number[]} */ h)=>h[0]===n);
        check('stick',kind,n,Math.min(...sticks.map(a=>dist(a,head.slice(1,4)))),.01);
      }
      if(!p.grips) continue;
      assert(!sticks.length && !v.parts.has('mallet'),kind+' extra striker');
      const parts=v.body();
      /** @type {Vec3[]} */
      const hit=[];
      for(const {channel,vector} of p.grips) {
        const active=vector==null ? g.more(channel) : g.more(vector)||g.more(vector+1)||g.more(vector+2);
        if(!active) continue;
        /** @type {Array<{ q: SpecPart; m: Mat4 | undefined }>} */
        const members=spec.draw.flatMap((/** @type {SpecPart} */ q,/** @type {number} */ i)=>{
          const m=q.motion;
          if(!m || typeof m!=='object' || (vector==null ? !m.pivot || m.channel!==channel : m.vector!==vector)) return [];
          return [{q,m:parts.get('near'+i)}];
        });
        // Either the shaped end of the stick or the separate felt head.
        const picked=members.find(({q})=>q.rings && (q.of!=='bronze' && q.of!=='brassLacquered'))
          || members.find(({q})=>q.rod && (q.rod[0]??0)>1 && q.of!=='rubber') || members[0];
        assert(picked && picked.m);
        const {q,m}=picked;
        if(q.line) {
          const end=q.line.at(-1);
          assert(end);
          hit.push(point(m,end[0],end[1],end[2]));
        } else if(q.of==='cane') hit.push(point(m,0,q.rings?.at(-1)?.[1]));
        else hit.push(point(m,0,q.rod && members.length>1 ? (q.rod[1]??0)/2 : 0));
      }
      const bar=p.items?.find((/** @type {number[]} */ x)=>x[0]===n), head=p.heads?.find((/** @type {number[]} */ x)=>x[0]===n);
      if(bar) {
        const error=Math.min(...hit.map(a=>Math.abs(a[0]-bar[1])));
        check('bar',kind,n,error,bar[4]/2);
      } else if(head) {
        const error=Math.min(...hit.map(a=>dist(a,head.slice(1,4))));
        check('skin',kind,n,error,head[4]);
      }
    }
  }
  console.log(results);
});

test('cached rows agree with ordinary matrices and stay put between attacks',()=>{
  for(const kind of ['harpsichord','violin','taiko','oboe','trumpet','tenor-trombone','bandoneon']) {
    const state=T.state({things:[{slot:0,kind,x:0,y:0,turn:0,set:{}}],strings:[]});
    const render=display(), draw=rig(kind);
    /** @type {{ solids(a: number, b: number, fn: () => boolean): unknown[] } | undefined} */
    let guests;
    /** @param {number[]} notes @returns {Array<[unknown, number[], unknown, unknown, unknown, unknown, ({ kind?: string } | undefined)?]>} */
    const rows=notes=>render(state,{things:[[]]},{held:[notes],observe:(/** @type {unknown} */ _,/** @type {unknown} */ __,/** @type {{ solids(a: number, b: number, fn: () => boolean): unknown[] }} */ g)=>{ guests=g; }})
      .filter((/** @type {[unknown, number[], unknown, unknown, unknown, unknown, ({ kind?: string } | undefined)?]} */ r)=>r[6]?.kind==='room-player');
    for(const notes of [[60],[69,71],[]]) {
      const expected=draw(notes).matrices, actual=rows(notes);
      assert.equal(actual.length,expected.length,kind);
      actual.forEach((r,i)=>r[1].forEach((x,j)=>assert(Math.abs(x-(expected[i]?.[j]??0))<.0001,kind+' '+i+' '+j)));
      const again=rows(notes);
      actual.forEach((r,i)=>assert.equal(r,again[i]));
      const first=actual[0];
      assert(first && guests);
      const x=first[1][12]??0;
      guests.solids(13,7,()=>false);
      assert(Math.abs((first[1][12]??0)-x+13)<.0001,kind+' camera origin');
    }
  }
});
