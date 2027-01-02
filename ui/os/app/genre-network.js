// STELLATE 88 core: how the genres are near one another, and a genre pulled toward its neighbours. It draws nothing.
// Learn from the factory options once, independently of the user's songs.
// No genre names, genre families, dates, places or tags enter the clustering.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
/** @typedef {Record<string,number>} Vector */
/** @param {Vector} v */
function unit(v){
  const norm=Math.hypot(...Object.values(v))||1;
  for(const [k,x] of Object.entries(v)) v[k]=x/norm;
  return v;
}
const thresholds=[55,70,35,85];
const patches=['drums.kit','bass.sound','chords.sound','lead.sound'];
/** @param {GenreMap} m @returns {Vector} */
function features(m){
  /** @type {Vector} */
  const v={};
  for(const path of [...patches,'comping.style','melody.style','bassline.style','beat.style']){
    const bank=W.S88GenreSpl.get(m,path);
    if(!bank||path==='drums.kit'&&!m.drums?.plays)continue;
    const names=typeof bank==='string'?[bank]:Object.keys(bank);
    for(const name of names)v[path+'='+name]=1/names.length;
  }
  for(const [name,amt] of Object.entries(m.dials||{})){
    const q=(Number(amt)-(W.S88App.designGenreParts.dialOf(name)?.rest??0))/50;
    if(q)v['dials.'+name]=Math.sign(q)*Math.min(1,Math.abs(q));
  }
  if(m.feel?.loose)v.loose=.75;
  if(m.feel?.swing>55)v.swing=.75;
  return v;
}
// Shared options are weighted edges. Separate lenses change the cost of
// travelling them, never the coordinates or the identity of a genre.
/** @param {GenreMap[]} maps @param {Vector[]} rows @param {BandGenre[]} genres */
function network(maps,rows,genres){
  const C=W.S88CommandGraph;
  const ids=genres.map(g=>g.name), n=ids.length;
  const tones=maps.map(m=>{
    /** @type {Vector} */
    const v={};
    for(const k of ['scale','tune_scale']){
      const s=m[k];
      v[k+'='+s]=1;
      const steps=Array.isArray(s)?s:W.S88GenreSpl.SEMIS[s]||[];
      for(const pitch of steps)if(pitch)v[k+':'+pitch]=.34;
    }
    if(m.theory?.tuning||m.tuning)v['tuning='+(m.theory?.tuning||m.tuning)]=1;
    if(m.harmony?.voicing)v['chords='+m.harmony.voicing]=.4;
    return v;
  });
  const traditions=genres.map((g,i)=>{
    /** @type {Vector} */
    const v={};
    if(g.tradition)v['tradition='+g.tradition]=1;
    if(g.theory?.rhythm)v['cycle='+g.theory.rhythm]=1;
    if(g.practice)v['practice='+g.practice]=.65;
    v['meter='+maps[i]?.meter]=.42;
    for(const [k,x] of Object.entries(rows[i]||{}))if(k.includes('.sound=')||k.includes('.kit='))v[k]=x*.42;
    return v;
  });
  const axes=[rows,tones,traditions].map(list=>list.map(v=>unit({...v})));
  const names=ids.map((_,i)=>String(i).padStart(5,'0'));
  /** @type {StudioLink[][]} */
  const near=ids.map(()=>[]);
  for(let i=0;i<n;i++){
    const terms=axes.map(list=>Object.entries(list[i]||{}));
    for(let j=i+1;j<n;j++){
      const [sound=0,tone=0,world=0]=terms.map((keys,k)=>{
        const v=axes[k]?.[j];
        return keys.reduce((sum,[id,x])=>sum+x*(v?.[id]||0),0);
      });
      const w=.55*sound+.2*tone+.25*world;
      const link={i,j,w,sound,tone,world};
      near[i]?.push(link);near[j]?.push(link);
    }
  }
  const edges=new Set(near.flatMap(list=>list.sort((a,b)=>b.w-a.w).slice(0,7)));
  // Connect isolated traditions by their closest available bridge.
  const pair=(/** @type {StudioLink} */ e)=>({from:String(names[e.i]),to:String(names[e.j]),weight:e.w**2});
  for(;;){
    const components=C.connectedComponents(names,[...edges].map(pair));
    if(components.length<2)break;
    for(const group of components){
      const members=new Set(group.map(Number));
      const best=group.flatMap(id=>near[+id]?.find(e=>!members.has(e.i)||!members.has(e.j))||[]).sort((a,b)=>b.w-a.w)[0];
      if(best)edges.add(best);
    }
  }
  const graph=C.clusterMap(names,[...edges].map(pair));
  const groups=graph.clusters.map(c=>c.vertices.map(Number)).sort((a,b)=>b.length-a.length);
  const points=genres.map((g,i)=>{
    const m=maps[i]||{}, k=groups.findIndex(a=>a.includes(i));
    const a=2*Math.PI*k/groups.length;
    // Keep dates out of clustering. Only a whole-band blend uses them.
    const production=[...new Set((g.motion||[]).flatMap(x=>x.part?[x.part,x.type]:[x.type]))];
    return {name:g.name,year:g.year,production,group:k,x:Math.cos(a)*.36+Math.cos(i*2.4)*.1,y:Math.sin(a)*.36+Math.sin(i*2.4)*.1,
      tradition:g.tradition||'',tone:String(m.tune_scale),tuning:String(m.tuning||m.theory?.tuning||''),meter:String(m.meter)};
  });
  const links=[...edges];
  place(points,links,groups);
  const paths=links.flatMap(({i,j,w,sound,tone,world})=>[i,j].map(k=>({
    id:k+'-'+(k===i?j:i),from:String(ids[k]),to:String(ids[k===i?j:i]),w,sound,tone,world
  })));
  /** @param {string} from @param {string} goal @param {StudioLens} lens */
  function route(from,goal,lens){
    return C.findPaths(paths,{from,goal,weight:e=>.05+(1-e[lens])**2+.25*(1-e.w)})[0]?.vertices||[];
  }
  // Inverse square weights in the actual plot rectangle, snapping on a dot.
  /** @param {number} x @param {number} y @param {number} aspect */
  function blend(x,y,aspect){
    const closest=points.map(p=>({p,d:((p.x-x)*aspect)**2+(p.y-y)**2})).sort((a,b)=>a.d-b.d).slice(0,3);
    const hit=closest[0];
    if(!hit)return {};
    if(hit.d<.00004)return {[hit.p.name]:100};
    const total=closest.reduce((n,r)=>n+1/r.d,0);
    return Object.fromEntries(closest.map(({p,d})=>[p.name,100/d/total]));
  }
  // Re-weight the existing neighbourhood for one musician. Connect peers
  // sharing a playing rule even if their full ensembles are far apart.
  /** @type {Map<FieldLens,FieldPoint[]>} */
  const fields=new Map();
  /** @param {FieldLens} lens */
  function field(lens){
    const cached=fields.get(lens);if(cached)return cached;
    const paths={drums:['beat.style','drums.kit'],bass:['bassline.style','bass.sound'],
      melody:['melody.style','lead.sound'],harmony:['comping.style','chords.sound'],
      voice:['lead.sings','chant.kind','melody.style','lead.sound'],production:['style.mix','style.sound']};
    const dots=points.map((p,i)=>{
      const map=maps[i],g=genres[i];
      const tags=lens==='all'||lens==='world'||lens==='tone'||!map?[]:paths[lens].map(k=>W.S88GenreSpl.get(map,k));
      const label=tags.find(t=>typeof t==='string'&&t);
      const tag=lens==='tone'?p.tone:lens==='world'?p.tradition:lens==='all'?'':String(label||g?.family||'').split(',')[0]||'';
      return {...p,cluster:p.group,tag,bpm:g?.bpm||120};
    });
    if(lens!=='all'){
      const projected=links.map(e=>{
        const same=dots[e.i]?.tag===dots[e.j]?.tag;
        const cost=lens==='world'||lens==='tone'?e[lens]:e.sound;
        return {...e,w:.16*e.w+.44*cost+(same ? .4 : 0)};
      });
      /** @type {Map<string,number[]>} */
      const peers=new Map();
      dots.forEach((p,i)=>{
        const traits=lens==='production'?[p.tag,...p.production]:[p.tag];
        for(const tag of traits){
          if(!tag)continue;
          const prev=peers.get(tag)||[];
          for(const j of prev.slice(-3))projected.push({i,j,w:.85,tone:0,sound:0,world:0});
          prev.push(i);peers.set(tag,prev);
        }
      });
      const communities=C.clusterMap(names,projected.map(pair)).clusters.map(c=>c.vertices.map(Number));
      communities.forEach((list,k)=>list.forEach(i=>{const p=dots[i];if(p)p.group=p.cluster=k;}));
      place(dots,projected,communities);
      dots.forEach((p,i)=>{p.group=points[i]?.group??0;});
    }
    fields.set(lens,dots);return dots;
  }
  // Interpolate in screen distance, using the active projection. Keep
  // the ends in the same order when the closest neighbour switches.
  /** @type {StudioNetwork['between']} */
  function between(lens,x,y,aspect){
    let from='',to='',first=Infinity,second=Infinity;
    for(const p of field(lens)){
      const d=Math.hypot((p.x-x)*aspect,p.y-y);
      if(d<first){second=first;to=from;first=d;from=p.name;}
      else if(d<second){second=d;to=p.name;}
    }
    const amount=Math.round(100*first/(first+second||1));
    if(!to||amount===0)return {from,to:from,amount:0};
    return from<to?{from,to,amount}:{from:to,to:from,amount:100-amount};
  }
  return {points,links,groups,route,blend,field,between};
}
/** Short, deterministic spring layout. No work in the playback loop.
 * @param {StudioDot[]} points @param {StudioLink[]} links @param {number[][]} groups */
function place(points,links,groups){
  const n=points.length,dx=new Float64Array(n),dy=new Float64Array(n);
  for(let pass=0;pass<90;pass++){
    dx.fill(0);dy.fill(0);
    for(let i=0;i<n;i++){
      const a=points[i];if(!a)continue;
      for(let j=0;j<i;j++){
        const b=points[j];if(!b)continue;
        const x=a.x-b.x,y=a.y-b.y,r=x*x+y*y+.000001;
        const f=(a.group===b.group ? .000018 : .000044)/r+(r<.00055 ? .22 : 0);
        dx[i]=(dx[i]||0)+(x*f);dy[i]=(dy[i]||0)+(y*f);dx[j]=(dx[j]||0)-(x*f);dy[j]=(dy[j]||0)-(y*f);
      }
    }
    for(const e of links){
      const a=points[e.i],b=points[e.j];if(!a||!b)continue;
      const f=(a.group===b.group ? .048 : .15)*e.w**2,x=(a.x-b.x)*f,y=(a.y-b.y)*f;
      dx[e.i]=(dx[e.i]||0)-x;dy[e.i]=(dy[e.i]||0)-y;dx[e.j]=(dx[e.j]||0)+x;dy[e.j]=(dy[e.j]||0)+y;
    }
    // A weak spring to the community centre keeps dense neighbourhoods
    // legible without hiding the links between them.
    for(const group of groups){
      let x=0,y=0;
      for(const i of group){x+=points[i]?.x||0;y+=points[i]?.y||0;}
      for(const i of group){
        const p=points[i];if(!p)continue;
        dx[i]=(dx[i]||0)+.24*(x/group.length-p.x);
        dy[i]=(dy[i]||0)+.24*(y/group.length-p.y);
      }
    }
    const speed=.5-.004*pass;
    points.forEach((p,i)=>{p.x+=speed*((dx[i]||0)-p.x*.035);p.y+=speed*((dy[i]||0)-p.y*.035);});
  }
  for(const k of /** @type {const} */ (['x','y'])){
    const v=points.map(p=>p[k]),lo=Math.min(...v),range=Math.max(...v)-lo||1;
    for(const p of points)p[k]=(p[k]-lo)/range;
  }
}
/** @type {ReturnType<typeof network>|undefined} */
let net;
/** @type {Map<string,StudioTendency>} */
const byName=new Map();
/** @returns {StudioTendency[]} */
function learn(){
  const B=W.S88.band;
  if(!B)return [];
  const genres=B.genres().filter(g=>B.isFactoryGenre(g.name)).flatMap(({name})=>B.stellateGenre(name)||[]);
  const maps=genres.map(g=>W.S88GenreSpl.read(g));
  const rows=maps.map(features);
  net=network(maps,rows,genres);
  genres.forEach((g,i)=>{
    const rolled=B.rollGenre(g,88);
    byName.set(g.name,{id:'@'+g.name,count:1,traits:[],examples:[g.name],thresholds,
      sounds:rolled.sounds.map((s,m)=>m===0&&!maps[i]?.drums?.plays?'':s.slice(m?6:4)),
      dials:g.dials||{},sends:(g.colour||[]).map(c=>c.slice(3,6).map(Number)),
      swing:rolled.feel?.swing??50,glue:g.glue??4});
  });
  /** @param {number[]} ids */
  function means(ids){
    /** @type {Vector} */
    const v={};
    for(const i of ids)for(const [k,x] of Object.entries(rows[i]||{}))v[k]=(v[k]||0)+x/ids.length;
    return v;
  }
  const avg=means(rows.map((_,i)=>i));
  return net.groups.flatMap((ids,j)=>{
    if(!ids.length)return [];
    const group=means(ids);
    // Prefer common, distinguishing choices to one-off curiosities.
    const ranked=Object.keys(group).filter(k=>k.includes('=')||k.startsWith('dials.'));
    /** @param {string} k */
    const lift=k=>Math.abs((group[k]||0)-(avg[k]||0))*Math.sqrt(Math.abs(group[k]||0));
    ranked.sort((a,b)=>lift(b)-lift(a));
    const signs=ranked.filter(k=>k.includes('=')&&(group[k]||0)>(avg[k]||0));
    const traits=[...new Set(signs.map(k=>k.split('=')[1]?.split(',')[0]||''))].slice(0,3);
    const sounds=patches.map(path=>{
      const patch=signs.find(k=>k.startsWith(path+'='));
      return patch&&(group[patch]||0)>=.055?patch.slice(path.length+1):'';
    });
    /** @param {string} path @param {number} fallback */
    function mean(path,fallback){
      return Math.round(ids.reduce((s,i)=>{
        const v=W.S88GenreSpl.get(maps[i],path);
        return s+(typeof v==='number'?v:fallback);
      },0)/ids.length);
    }
    /** @type {Vector} */
    const dials={};
    for(const k of ranked.filter(k=>k.startsWith('dials.')).slice(0,4)){
      const name=k.slice(6),rest=W.S88App.designGenreParts.dialOf(name)?.rest??0;
      const level=mean(k,rest);
      if(Math.abs(level-rest)>=2)dials[name]=level;
    }
    const sends=patches.map(path=>['chorus','echo','reverb'].map(key=>mean(path.split('.')[0]+'.'+key,0)));
    return [{id:'cluster'+j,count:ids.length,traits,thresholds,
      examples:ids.slice(0,4).map(i=>String(maps[i]?.name)),sounds,dials,sends,
      swing:mean('feel.swing',50),glue:mean('style.glue',4)}];
  });
}
/** @type {StudioTendency[]|undefined} */
let cache;
const tendencies=()=>cache??=learn();
// A mix is a reversible editing gesture, not a second song format. Only
// ordinary genre fields go to Save and Arrange. Undo carries the starting
// values too. A manual change to those fields starts a new blend.
const design=()=>W.S88State.U.design;
/** @param {BandGenre} g */
function capture(g){
  return JSON.stringify({sounds:g.sounds,options:g.choose?.sounds,dials:g.dials,
    colour:g.colour,glue:g.glue,feel:g.feel,swing:g.choose?.swing,
    mode:g.mode,subj:g.subj,tuning:g.tuning,theory:g.theory});
}
/** @param {BandGenre} g */
function mixOf(g){
  const saved=design().gpull, current=capture(g);
  /** @type {Vector} */
  const amounts={};
  return saved?.last===current?saved:{base:current,last:current,amounts};
}
/** @type {StudioNetworkApi['validBlend']} */
const validBlend=mix=>{tendencies();return !!mix&&typeof mix==='object'&&!Array.isArray(mix)&&Object.keys(mix).length<=3&&
  Object.entries(mix).every(([k,v])=>byName.has(k)&&Number.isFinite(v)&&v>0&&v<=100)&&
  Object.values(mix).reduce((s,v)=>s+v,0)<=100.001;};
/** @type {StudioNetworkApi['pull']} */
const pull=(g,id,value,blend)=>{
  const {base,amounts}=mixOf(g),next={...amounts};
  if(blend){
    for(const k of Object.keys(next))if(k.startsWith('@'))delete next[k];
    for(const [k,w] of Object.entries(blend))next['@'+k]=w;
  }else if(value)next[id]=value;
  else delete next[id];
  const original=JSON.parse(base);
  for(const key of ['sounds','dials','colour','glue','feel','mode','subj','tuning','theory']){
    if(Object.hasOwn(original,key))Reflect.set(g,key,original[key]);
    else Reflect.deleteProperty(g,key);
  }
  if(g.choose){
    if(original.options)g.choose.sounds=original.options;else delete g.choose.sounds;
    if(original.swing)g.choose.swing=original.swing;else delete g.choose.swing;
  }
  const pulls=tendencies().filter(p=>next[p.id]);
  const nodes=Object.keys(next).filter(k=>k.startsWith('@')).flatMap(k=>byName.get(k.slice(1))||[])
    .sort((a,b)=>(next[b.id]||0)-(next[a.id]||0));
  pulls.push(...nodes);
  // A tuning is a single system. Never average two incompatible pitch tables.
  // Keep the composer's tonic, notes, rhythm cycle and meter.
  const tonal=nodes[0]&&W.S88.band?.stellateGenre(nodes[0].id.slice(1));
  if(tonal){
    g.mode=tonal.mode;g.subj=tonal.subj;
    if(tonal.tuning)g.tuning=structuredClone(tonal.tuning);else delete g.tuning;
    for(const key of /** @type {const} */ (['scale','tuning'])){
      const v=tonal.theory?.[key];
      if(v)(g.theory??={})[key]=v;else if(g.theory)delete g.theory[key];
    }
  }
  const total=pulls.reduce((s,p)=>s+(next[p.id]||0),0);
  /** Simultaneous weighted targets, with the unused weight at the starting
   * position. No drift and no dependence on which slider moved first.
   * @param {number} from @param {(p:StudioTendency)=>number} target */
  const mix=(from,target)=>Math.round(from+pulls.reduce((s,p)=>s+(next[p.id]||0)*(target(p)-from),0)/Math.max(100,total));
  if(pulls.length){
    for(const key of new Set(pulls.flatMap(p=>Object.keys(p.dials)))){
      const rest=W.S88App.designGenreParts.dialOf(key)?.rest??0,from=g.dials?.[key]??rest;
      const v=mix(from,p=>p.dials[key]??from);
      if(v!==from)(g.dials??={})[key]=v;
    }
    g.glue=mix(g.glue,p=>p.glue);
    if(g.feel){
      g.feel.swing=mix(g.feel.swing,p=>p.swing);
      if(g.choose?.swing)g.choose.swing=[mix(g.choose.swing[0],p=>p.swing),mix(g.choose.swing[1],p=>p.swing)];
    }
    for(let m=0;m<4;m++){
      const color=g.colour?.[m];
      if(color)for(const n of /** @type {const} */ ([3,4,5])){
        const from=color[n];
        color[n]=mix(from,p=>p.sends[m]?.[n-3]??from);
      }
      // Patches are categorical. Bring in one chair at a time, keeping
      // singers and their words. Break ties in stable catalogue order.
      const threshold=thresholds[m]??100;
      // Sample the weighted patch banks at staggered positions. A 50/50
      // pull borrows two chairs from each neighbour instead of giving
      // the slightly louder neighbour all four.
      let cursor=12.5+25*m;
      const node=nodes.find(p=>(cursor-=next[p.id]||0)<=0);
      const top=pulls.filter(p=>p.sounds[m]&&(p.id.startsWith('@')?p===node:(next[p.id]||0)>=threshold))
        .sort((a,b)=>(next[b.id]||0)-(next[a.id]||0))[0];
      const sound=top?.sounds[m];
      if(!sound||W.S88.band?.singsWords(sound)||W.S88.band?.singsWords((g.sounds[m]||'').slice(6)))continue;
      g.sounds[m]=(m?'PATCH:':'KIT:')+sound;
      if(g.choose?.sounds)delete g.choose.sounds[m];
    }
  }
  design().gpull={base,last:capture(g),amounts:next};
};
W.S88GenreNetwork={tendencies,network:()=>{tendencies();return net;},amounts:g=>mixOf(g).amounts,validBlend,pull};
})(window);
