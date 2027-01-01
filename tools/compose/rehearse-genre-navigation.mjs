// The fixtures supply the request and the expected result, never placement IDs.
import assert from 'node:assert/strict';
import {openEditor,sure} from './genre-stage.mjs';
import {scoreView,suggestions} from './genre-score.mjs';

const {open,win}=await openEditor(),app=win.S88App;
const original=JSON.stringify(win.S88.song);
const factoryNames=new Set(win.S88.band.genres().map(g=>g.name));
for(const [genre,player,request] of /** @type {const} */ ([
  ['AFROBEATS','SECOND VOICE','section lyrics'],
  ['ACID HOUSE','Bass','bass filter'],
  ['MINUET','VIOLA','mute viola'],
  ['SHAABI','MIZMAR','mute mizmar'],
  ['DRONE','GONG','mute gong']
])){
  const map=await open(genre);
  /** @param {string} key @param {StageJson} [values] */
  async function play(key,values){
    const r=await map.run(key,values);
    assert(r.ok,key+(r.ok?'':' '+r.why));
    await app.designGenreSettled();
    assert(app.designGenreHearing(),key+' stopped the take');
  }
  await play('studio-hear');
  try{
    const view=scoreView(map),take=map.voices(),before=JSON.stringify(take);
    // Discover the instrument from the same placements as Atlas. Stroke the
    // entire contour in one edit, and check the compiled take, not the form.
    const stroke=sure(map.read().find(i=>i.meta.kind==='contour'),genre+' contour');
    const levels=()=>Object.fromEntries(map.read().filter(i=>i.meta.dial).map(i=>[String(i.meta.dial),i.fields[0]?.value]));
    const home=levels(), keys=Object.keys(home);
    assert(keys.length>1);
    const shape=Object.fromEntries(keys.map((k,j)=>[k,j%2?32:85]));
    assert(!(await map.run(stroke.key,{shape:{...shape,unknown:50}})).ok);
    assert(!(await map.run(stroke.key,{shape:{...shape,[keys[0]||'']:101}})).ok);
    assert.deepEqual(levels(),home);
    await play(stroke.key,{shape});
    assert.deepEqual(levels(),shape);
    const altered=sure(map.impact(),'contour impact').changes.length;
    assert(altered>0,genre+' contour did nothing');
    await play('studio-undo');
    assert.deepEqual(levels(),home);
    assert.equal(JSON.stringify(map.voices()),before,genre+' stroke undo');
    console.log(genre,keys.length,'axes →',altered,'bars changed → restored with one Undo');
    const lyrics=request==='section lyrics',filter=request==='bass filter';
    // Bar boundaries are shared geometrically, but each sounding note belongs
    // to one bar at the cursor, including across a 3/4 bar line.
    for(const b of take){
      const window=view.between(b.absolute,b.absolute);
      assert.equal(window.length,Object.values(b.playing).reduce((sum,p)=>sum+(p?.notes.length||0),0));
      assert(window.every(h=>h.item.bar===b));
    }
    const hit=sure(view.between(1,map.voices().length).find(({item:i})=>
      i.name===player&&(!lyrics||i.note.w)&&(!filter||i.sweeping)),request);
    const {seat,bar}=hit.item, y=hit.minY+.5;
    const here=sure(view.at(hit.minX,y).find(i=>i===hit.item),'hit the part');
    const section=sure(map.read().find(i=>i.enabled&&i.meta.index===bar.index),'section');
    await play(section.key);
    const edit=sure(suggestions(map,[here],request)[0],request);
    assert.equal(edit.meta.kind,lyrics?'lyrics':filter?'sweep':'monitor',edit.key);
    if(lyrics) assert.equal(edit.meta.source,'form.sections.words');
    if(filter){
      const song=win.S88.song,track=sure(song.tracks[song.band.members[1]??-1],'bass');
      const slot=track.inserts.findIndex(x=>x.type==='FILTERLAB'&&x.mix===0);
      assert(slot>=0&&track.patterns.some(p=>p.lanes.some(l=>l.dst==='INSERT '+(slot+1)+' MIX'&&l.vals.some(v=>v>0))),
        'the console disconnected filter automation');
    }
    await play(edit.key,lyrics?{value:'silver moon'}:filter?{bars:-1}:{});
    const changes=sure(map.impact(),'impact').changes;
    assert(changes.some(c=>c.absolute===bar.absolute&&c.players.some(p=>p.seat===seat)),request);
    const after=scoreView(map).at(hit.minX,y);
    if(lyrics||filter) assert(changes.every(c=>map.voices()[c.absolute-1]?.index===bar.index));
    if(lyrics){
      assert(after.some(i=>i.note.w==='silver'));
    }else if(filter){
      assert(after.length&&after.every(i=>!i.sweeping));
      assert.deepEqual(map.voices().map(b=>b.playing[seat]?.notes),take.map(b=>b.playing[seat]?.notes));
    }else assert.equal(after.length,0);
    await play('studio-undo');
    assert.equal(JSON.stringify(map.voices()),before,genre+' undo');
    console.log(genre,request,'→',bar.section,'bar',bar.absolute,'→',edit.key,'·',changes.length,'bars changed, undone');
  }finally{
    assert((await map.run('studio-stop')).ok);
    assert.equal(JSON.stringify(win.S88.song),original,genre+' changed the open song');
  }
}

// Learn the space from the map, then use ordinary placements for each
// audition. No dependency on the layout, cluster IDs or a fixed catalogue.
{
  const map=await open('ACID HOUSE'),net=sure(map.network(),'genre network');
  const {points,groups,links}=net;
  assert.deepEqual(new Set(points.map(p=>p.name)),factoryNames);
  assert.equal(groups.flat().length,points.length);
  const connected=new Set([0]);
  for(const [i,p] of points.entries()){
    assert(groups[p.group]?.includes(i));
    assert.equal(net.blend(p.x,p.y,2.5)[p.name],100,p.name);
  }
  for(const i of connected)for(const e of links){
    if(e.i===i)connected.add(e.j);
    if(e.j===i)connected.add(e.i);
  }
  assert.equal(connected.size,points.length);
  /** @param {string} kind */
  const find=kind=>sure(map.read().find(i=>i.meta.kind===kind),kind);
  /** @param {string} key @param {StageJson} [values] */
  async function play(key,values){
    const r=await map.run(key,values);
    assert(r.ok,key+(r.ok?'':' '+r.why));
    await app.designGenreSettled();
    assert(app.designGenreHearing(),key+' stopped the take');
  }
  const take=()=>JSON.stringify(map.voices());
  const pull=find('graph').key;
  assert(!(await map.run(pull,{mix:{MINUET:120}})).ok);
  assert(!(await map.run(pull,{mix:{'not a genre':100}})).ok);
  await play('studio-hear');
  try{
    const initial=take();
    for(const lens of /** @type {const} */ (['w','tone','world','sound'])){
      const route=net.route('ACID HOUSE','SHAABI',lens);
      assert.equal(route[0],'ACID HOUSE');assert.equal(route.at(-1),'SHAABI');
      if(lens==='w')for(const stop of route.slice(1)){
        await play(pull,{mix:{[stop]:100}});
        assert.notEqual(take(),initial,stop);
      }
      console.log(lens,route.join(' → '));
    }
    await play(pull,{mix:{}});
    assert(take()===initial,'clear should restore original take');
    const current=()=>sure(app.designGenreParts.current().genre,'draft');
    await play(pull,{mix:{SHAABI:100}});
    const first=current().sounds.slice(0,2),mode=current().mode;
    await play(pull,{mix:{MINUET:100}});
    const second=current().sounds.slice(2);
    await play(pull,{mix:{SHAABI:51,MINUET:49}});
    assert.deepEqual(current().sounds,[...first,...second]);
    assert.equal(current().mode,mode);
    const mix=net.blend(.4,.55,2.5);
    assert(Math.abs(Object.values(mix).reduce((s,v)=>s+v,0)-100)<.001);
    await play(pull,{mix});
    const blended=take();
    assert(blended!==initial);
    await play(find('tendency').key,{value:95});
    assert(take()!==blended);
    await play('studio-undo');
    assert(take()===blended);
    await play(find('energy').key,{value:[5,15,95,100]});
    assert(take()!==blended);
    await play('studio-undo');
    assert(take()===blended);
    await play(find('visit').key,{name:'GAMELAN'});
    assert.equal(app.designGenreParts.current().genre?.parent,'GAMELAN');
    await play('studio-undo');
    assert(take()===blended);
    console.log(points.length,'genres,',groups.length,'communities,',links.length,'links · blend, energy, visit, undo passed');
  }finally{
    assert((await map.run('studio-stop')).ok);
    assert.equal(JSON.stringify(win.S88.song),original);
  }
}
