// One score, seven placements of the same command. Geometry is just metadata.
// A player, a custom instrument and an ordinary command atlas get the same map.
(function(W) {
'use strict';
/** @typedef {import('./lib/command-graph/index.js').JsonObject} JsonObject */
/** @typedef {import('./lib/command-graph/index.js').MapField} MapField */
/** @typedef {import('./lib/command-graph/index.js').MapItem} MapItem */
/** @typedef {import('./lib/command-graph/index.js').MapPlacement} MapPlacement */
const C=W.S88C, msg=W.S88L10n.t;
/** @param {() => number} track @returns {ShapesMap} */
function surface(track){
  C.get('shapes.vertex'); // bring the lab in a split build
  const score=()=>W.S88Shapes.snapshot(undefined,undefined,track());
  /** @returns {MapPlacement[]} */
  function placements(){
    const s=score(), voice={t:s.track};
    /** @param {string} key @param {string} command @param {JsonObject} [bind] @param {string} [group]
     * @returns {MapPlacement} */
    function control(key,command,bind={},group='rules'){
      const d=C.goals.describe({id:key,command,args:bind,gives:[],
        copy:{label:'shapes-'+key,tip:'shapes-'+key+'-tip'}});
      const f=d.args.find(a=>a.name==='value');
      /** @type {MapField[]|undefined} */
      const fields=f?.choices?[{name:f.name,label:d.label,value:f.now,required:true,
        kind:'choice',choices:f.choices.map(({value})=>({
          value,label:msg('shapes-'+value.toLowerCase())
        }))}]:undefined;
      return {key,command,bind,group:msg('shapes-group-'+group),label:d.label,tip:d.tip,
        ...fields&&{fields},meta:{group,icon:d.icon||'',unit:f?.unit||'',def:f?.def??null}};
    }
    return [
      ...s.shapes.flatMap(shape=>shape.vertices.map(v=>{
        const group=msg('shapes-'+shape.name.toLowerCase());
        return {key:'point-'+shape.index+'-'+v.index,command:'shapes.vertex',
          bind:{shape:shape.index,index:v.index},group,fields:[],
          label:msg('shapes-point',{shape:group,number:v.index+1,note:W.S88.noteName(v.n,W.S88.song.tracks[s.track])}),
          tip:msg('shapes-instruction'),meta:{point:{x:v.x,y:v.y,n:v.n}}};
      })),
      // Keep the open Atlas editor and keyboard focus on the same transport.
      {...(s.playing?control('stop','shapes.stop',{},'play'):control('play','shapes.play',voice,'play')),
        key:'transport'},
      control('motion','shapes.choose',{control:'motion'}),
      control('variation','shapes.set',{control:'variation'}),
      control('vary','shapes.vary'),
      control('undo','edit.undo',{},'finish'),
      control('keep','shapes.keep',voice,'finish')
    ];
  }
  // These are the addresses on the map. A page can add a drawing or a
  // whole editor without changing what a rehearsal can see or do.
  /** @returns {ShapesView[]} */
  function views(){
    return [
      {key:'score',label:msg('shapes-title'),tip:msg('shapes-about'),observe:()=>{
        const {mask,motion,variation,seed,track}=score();
        return {mask,motion,variation,seed,track};
      }},
      ...['triangle','square'].map((name,index)=>({
        key:name,label:msg('shapes-'+name),tip:msg('shapes-instruction'),
        select:(/** @type {MapItem} */ i)=>i.bind.shape===index || i.key==='transport'
      })),
      {key:'rules',label:msg('shapes-group-rules'),tip:msg('shapes-variation-tip'),
        select:['transport','motion','variation','vary']},
      {key:'take',label:msg('shapes-group-finish'),tip:msg('shapes-keep-tip'),
        select:['transport','undo','keep']}
    ];
  }
  return {...C.surface({placements}),score,views};
}
W.S88ShapesMap=surface;
})(window);
