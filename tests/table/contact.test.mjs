// Contact measurements in instrument cm, using the same transforms as Stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Stand, T, Robot, Play, display } from './drawn.mjs';

import { readParts, assembleRoom } from '../../tools/instrument.mjs';

const { K } = Stand;
const point = (m,x=0,y=0,z=0) => [0,1,2].map(i => m[12+i]+x*m[i]+y*m[i+4]+z*m[i+8]);
const dist = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]));
const results = {};
function check(group,kind,n,error,limit) {
  const r = results[group] ||= {count:0,max:0};
  ++r.count;
  if (error > r.max) Object.assign(r,{max:error,kind,n});
  assert(error <= limit, [group,kind,n,error,limit].join(' '));
}
function move(m,o) {
  m=K.mul(m,K.at(o.x||0,o.y||0,o.z||0));
  if(o.turn) m=K.mul(m,K.turn(o.turn));
  if(o.tip) m=K.mul(m,K.tip(o.tip));
  if(o.roll) m=K.mul(m,K.roll(o.roll));
  return m;
}
function rig(kind) {
  const look=Stand.LOOKS[kind], t={kind,slot:0,set:{}}, state={things:[t]}, keep={};
  return (notes,told=[])=>{
    const g={keep,told,more:()=>0,eased:i=>told[i]||0,at:()=>0,eye:[0,0,0],px:10,v:()=>0,lies:[],secs:0,dt:1/60,dice:()=>.5,made:()=>''};
    Robot.prepare(t,g,look,state,{heldNotes:[notes]});
    const pads=[],sticks=[],parts=new Map(),matrices=[];
    let m=K.at();
    const P={light(){},in(o,f) {const was=m; m=move(m,o); f(); m=was;},
      part(id,mat,col,o={}) {
        const a=move(m,o);
        if(o.size!=null) matrices.push(K.mul(a,Array.isArray(o.size)?K.size(...o.size):K.size(o.size)));
        else matrices.push(a);
        if(id==='pad' && o.size?.[1]===.72) pads.push(point(a));
        if(id==='stick') sticks.push(point(a,0,o.size[1]));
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
      assert(dist(point(closest[1]),a)<.4,kind+' '+n);
      caps.set(item,closest[0]);
    }
    const jumps=keys.flatMap((n,i)=>[n,keys.at(-1-i)]).slice(0,keys.length);
    for(const notes of [...jumps.map(n=>[n]),keys.slice(-10),keys.slice(0,10)]) {
      const active=draw(notes), body=active.body();
      assert.equal(active.pads.length,notes.length,kind);
      for(const n of notes) {
        const left=notes.length===1 ? n<Math.round((keys[0]+keys.at(-1))/2) : notes.indexOf(n)<5;
        const manual=p.manuals>1 && left ? 1 : 0;
        const cap=p.items.find(it=>it[0]===n && it[8]===manual);
        const axis=p.axis==='z'?2:p.player==='accordion'?1:0;
        let target=cap.slice(1,4);
        if(look.frames) {
          const id=caps.get(cap), m=body.get(id);
          target=point(m);
          const movement=dist(target,point(idle.get(id)));
          assert(movement>.02,kind+' stationary '+n);
          if(p.player==='keys') {
            const surface=point(m,0,cap[5]/2,(cap[7]&1)?0:cap[6]*.29);
            const miss=Math.min(...active.pads.map(([x,y,z])=>dist([x,y-.45,z],surface)));
            check('key surface',kind,n,miss,cap[4]/2);
          }
        } else {
          const key=[...body].find(([id,m])=>/^(black|white|w[0-9]|wLow|wTop)/.test(id) && Math.abs(m[14]-cap[3])<.02);
          assert(key && key[1][1]>.03,kind+' stationary '+n);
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
      const i=spec.draw.findIndex(q=>q.motion?.pivot && q.size && q.at[1]<15);
      for(const notes of [[],Play.notes(p),[]]) {
        const parts=draw(notes).body(), board=parts.get('near'+i);
        for(const x of [-7,7]) {
          const sole=point(parts.get('shoe'),x);
          const surface=point(board,x,spec.draw[i].size[1]/2);
          check('pedal',kind,notes[0],dist(sole,surface),.01);
        }
      }
    }
    for(const n of Play.notes(p)) {
      // Exercise both ends of a native valve's travel independently of
      // note choice. Fitted players get their actual generated frame.
      const v=draw([n],[1,1,1,0,0,0,0,0,0,0,0,0,n%2,6]), {pads,sticks,g}=v;
      const nearest=target=>Math.min(...pads.map(a=>dist(a,target)));
      if(p.strings && !p.grips) {
        const pick=Play.pickString(p,n), s=pick.s;
        if(pick.semi>0) {
          const ratio=2**((s[0]-n)/12);
          const stop=s.slice(4,7).map((x,i)=>x+(s[i+1]-x)*ratio);
          check(p.player,kind,n,nearest(stop),.37);
        }
        if(!p.bow) check('pluck',kind,n,nearest(s.slice(7,10)),.37);
        else {
          const parts=v.body();
          const i=spec.draw.findIndex(q=>q.of==='ebony' && q.motion && (q.size || q.line));
          const q=spec.draw[i], m=parts.get('near'+i);
          const at=q.line?point(m,...q.line[2].map((x,i)=>(x+q.line[0][i])/2)):point(m);
          check('bow grip',kind,n,nearest(at),1.1);
        }
      }
      if(p.holes) {
        const parts=v.body();
        for(const h of p.holes) {
          if(g.action.channels[h[6]]<=.5) continue;
          const i=spec.draw.findLastIndex(q=>q.rod && ['leather','rubber','ivorySubstitute'].includes(q.of) &&
            (q.motion?.channel===h[6] || q.motion?.threshold===h[6]));
          const pad=i<0 ? h.slice(0,3) : point(parts.get('near'+i),0,spec.draw[i].rod[1]/2);
          check('pad',kind,n,nearest(pad),Math.max(.45,h[3]));
        }
      }
      if(p.valves) {
        const parts=v.body();
        p.valves.forEach((valve,i)=>{
          if(g.action.channels[i+1]<=.5) return;
          const j=spec.draw.findIndex(q=>q.rod && q.of==='rubber' &&
            (q.motion===i || q.motion?.channel===i+1));
          const at=point(parts.get('near'+j),0,spec.draw[j].rod[1]);
          at[1]+=.45;
          check('valve',kind,n,nearest(at),.02);
        });
      }
      if(p.slide) {
        const i=spec.draw.findIndex(q=>q.rod && q.axis==='y' && q.motion?.channel===1);
        const at=point(v.body().get('near'+i),0,spec.draw[i].rod[1]/2);
        check('slide',kind,n,nearest(at),.01);
      }
      if(p.player==='sticks' && !p.grips) {
        const head=p.heads.find(h=>h[0]===n);
        check('stick',kind,n,Math.min(...sticks.map(a=>dist(a,head.slice(1,4)))),.01);
      }
      if(!p.grips) continue;
      assert(!sticks.length && !v.parts.has('mallet'),kind+' extra striker');
      const parts=v.body();
      const hit=[];
      for(const {channel,vector} of p.grips) {
        const active=vector==null ? g.more(channel) : g.more(vector)||g.more(vector+1)||g.more(vector+2);
        if(!active) continue;
        const members=spec.draw.flatMap((q,i)=>{
          const m=q.motion;
          if(!m || (vector==null ? !m.pivot || m.channel!==channel : m.vector!==vector)) return [];
          return [{q,m:parts.get('near'+i)}];
        });
        // Either the shaped end of the stick or the separate felt head.
        const {q,m}=members.find(({q})=>q.rings && (q.of!=='bronze' && q.of!=='brassLacquered'))
          || members.find(({q})=>q.rod && q.rod[0]>1 && q.of!=='rubber') || members[0];
        if(q.line) hit.push(point(m,...q.line.at(-1)));
        else if(q.of==='cane') hit.push(point(m,0,q.rings.at(-1)[1]));
        else hit.push(point(m,0,q.rod && members.length>1 ? q.rod[1]/2 : 0));
      }
      const bar=p.items?.find(x=>x[0]===n), head=p.heads?.find(x=>x[0]===n);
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
    let guests;
    const rows=notes=>render(state,{things:[[]]},{held:[notes],observe:(_,__,g)=>{ guests=g; }})
      .filter(r=>r[6]?.kind==='room-player');
    for(const notes of [[60],[69,71],[]]) {
      const expected=draw(notes).matrices, actual=rows(notes);
      assert.equal(actual.length,expected.length,kind);
      actual.forEach((r,i)=>r[1].forEach((x,j)=>assert(Math.abs(x-expected[i][j])<.0001,kind+' '+i+' '+j)));
      const again=rows(notes);
      actual.forEach((r,i)=>assert.equal(r,again[i]));
      const x=actual[0][1][12];
      guests.solids(13,7,()=>false);
      assert(Math.abs(actual[0][1][12]-x+13)<.0001,kind+' camera origin');
    }
  }
});
