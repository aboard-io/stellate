// Shapes commands. A saved take is an ordinary pattern, independent of the lab.
(function (/** @type {any} */ W) {
'use strict';
const A=W.S88App, P=W.S88Shapes, E=W.S88Edits, Store=W.S88LabStore;
/** @typedef {{t:number,s:any,U:any}} Context */
/** @param {Context} c @param {{t?:number}} a */
const target=(c,a)=>A.labTrack(a.t,c.t);
const noTrack='Choose a pitched instrument track.';
const running=()=>P.pulse()>=0;
const sounding=()=>!!Store.state('shapes').mask;
const silent='Turn on a corner to make a sound.';
/** @param {Context} c @param {{t?:number}} a */
function unavailable(c,a){
  const t=target(c,a);
  if(t<0) return noTrack;
  if(!sounding()) return silent;
  if(c.s.tracks[t].patterns.length>=E.PATTERNS_MAX) return 'This track has no free pattern slots.';
  return '';
}
/** @param {Context} c @param {{t?:number}} a */
function keep(c,a){
  const t=target(c,a), k=c.U.arrange.at, tr=c.s.tracks[t];
  const take=P.snapshot(c.s,undefined,t);
  const ops=A.labNotes(t,'SHAPES '+take.seed,take.notes,take.len);
  const scene=E.sceneOf(c.s,k), old=tr.patterns[scene?.pats[t]];
  // On an occupied cell keep both the existing arrangement and the new take.
  const occupied=old && (old.shaped || old.transform || old.chalk ||
    ['notes','subs','lanes','mangles','spans','srcs','drawn'].some(key=>old[key]?.length));
  if(scene && !occupied){
    ops.push(...E.setCell(c.s,k,t,tr.patterns.length,E.sceneSections(c.s,k).length>1));
  }
  return ops;
}
A.labCommands('shapes',{what:'Shapes'},[
  {id:'shapes.vertex',act:'vertex',args:{shape:'int',index:'int',on:'bool?'},label:'Corner',icon:'pencil',
    tip:'Turn one note into a rest, or bring it back. Triangle is shape 0 and square is 1. Corners count from 0.',
    on:(/** @type {Context} */ _,/** @type {any} */ a)=>P.on(a.shape,a.index),
    gen:(/** @type {Context} */ _,/** @type {()=>number} */ r)=>({shape:Math.floor(r()*2),index:Math.floor(r()*3)})},
  {id:'shapes.vary',act:'vary',args:{},label:'New take',icon:'loop',
    tip:'Choose different passing notes on later turns. Keep the opening twelve pulses.'},
  {id:'shapes.play',args:{t:'int?'},label:'Play',icon:'play',writes:[],on:running,gen:()=>({}),
    tip:'Hear the two shapes on the selected instrument. Their starting corners meet every twelve pulses.',
    when:(/** @type {Context} */ c,/** @type {any} */ a)=>target(c,a)>=0 && sounding(),
    whyNot:(/** @type {Context} */ c,/** @type {any} */ a)=>target(c,a)<0?noTrack:silent,
    run:(/** @type {Context} */ c,/** @type {any} */ a)=>{ P.play(target(c,a)); return null; }},
  {id:'shapes.stop',args:{},label:'Stop',icon:'stop',writes:[],on:running,gen:()=>({}),
    tip:'Release the notes and reset both shapes to the start.',when:running,whyNot:'Shapes is stopped.',
    run:()=>{ P.stop(); return null; }},
  {id:'shapes.keep',args:{t:'int?'},label:'Keep notes',icon:'noteKeep',gen:()=>({}),
    tip:'Save four turns as an editable pattern. Place it in the current section if the cell is empty.',
    writes:['tracks.*.patterns','tracks.*.cur','scenes','sections'],
    when:(/** @type {Context} */ c,/** @type {any} */ a)=>!unavailable(c,a),whyNot:unavailable,run:keep}
]);
W.S88Doc.listeners.push((/** @type {string} */ why)=>{ if(why==='load') P.stop(); });
})(window);
