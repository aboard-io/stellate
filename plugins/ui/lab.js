// SPDX-License-Identifier: MIT
// Give the app's board one insert, backed by the host's parameter bank.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88FxFace' in w; }
if (!ready(win)) throw Error('Missing S88FxFace');
const W = win;
const M = W.S88, V = W.S88PluginMoves, api = W.S88Face;
for (const q of W.S88Plugin.params) if (q.choices != null) {
  const source = W.S88Plugin.params[q.choices];
  if (!source?.names || !source.sets[0] || !q.sets[0]) throw Error(q.name);
  q.names = source.names;
  q.sets[0].t = source.sets[0].t;
}
let blocks = 0, lastBlock = -Infinity;
/** @type {HTMLElement & {show():void}} */
let panel;
/** @type {PlugOpenPage} */
let page;
let rate = 48000, dirty = false;
const get = () => page.song.tracks[0].inserts[0];
const values = new Map();
const index = (/** @type {PlugParam} */ q) => q.slot ?? q.key;
const update = (/** @type {number} */ i) => {
  const q = page.param(i), move=q.sets[0];
  if (!move || !q.key) throw Error(q.name);
  const v = Number(V.value(q,move,Number(page.p[i])));
  if (q.wave != null) {
    const mask = q.shift ? 15 : 7, words = get().labClock;
    words[q.wave] = (Number(words[q.wave]) & ~(mask<<(q.shift || 0))) | (Math.round(v)<<(q.shift || 0));
    page.song.timing[q.key] = Math.round(v);
  } else if (q.slot == null) Reflect.set(get(),q.key,v);
  else get().p[q.slot] = v;
};
/** @param {string|number} key @param {number} v */
function turn(key, v) {
  const i = values.get(key), q = page.param(i);
  if (!q.sets[0]) throw Error(q.name);
  page.turn(i, V.where(q,q.sets[0],v));
}
/** @param {string} command @param {{k:number,value:number,p:number[],mix?:number,on?:number,rows?:number[],labClock?:number[],recall?:boolean}} args */
function run(command, args) {
  const x = get();
  if (command === 'insert.param') turn(args.k,args.value);
  else if (command === 'insert.mix') turn('mix',args.value);
  else if (command === 'insert.bypass') turn('on',1-x.on);
  else {
    /** @type {PlugEdit[]} */
    const edits = [];
    /** @param {string} key @param {unknown} v */
    function set(key,v) {
      if (v == null) return;
      Reflect.set(x,key,v);
      edits.push([['tracks',0,'inserts',0,key],v]);
    }
    if (command === 'insert.row') {
      const rows = M.rowsOf(x);
      rows[args.k] = args.value;
      set('rows',rows);
    } else if (command === 'insert.lab') {
      args.p.forEach((v,k) => { if (v !== x.p[k]) turn(k,v); });
      for (const key of /** @type {const} */ (['mix','on'])) if (args[key] != null) turn(key,args[key]);
      set('rows',args.rows);
      if (args.labClock) for (const q of page.about.params) if (q.wave != null && q.key) {
        const v = (Number(args.labClock[q.wave])>>(q.shift || 0)) & (q.shift ? 15 : 7);
        if (v !== page.song.timing[q.key]) turn(q.key,v);
      }
      if (args.recall) set('labRecall',(x.labRecall || 0)+1);
    } else return false;
    page.edit(edits);
  }
  return true;
}
api.moved = i => { update(i); dirty = true; };
api.opened = () => {
  if (!page) return;
  M.song = page.song;
  page.p.forEach((_,i) => update(i));
  dirty = true;
};
/** @type {(number|number[])[]} */
const picture=[0,0,0];
/** @type {number[]} */
let previous=[];
api.measured = o => {
  if (o.blocks && o.blocks !== blocks) {
    blocks = o.blocks;
    lastBlock = performance.now();
  }
  rate = o.rate || rate;
  if (o.row) {
    const idle=page.about.insert==='LOOPLAB' && !o.playing;
    if(idle && M.transport?.playing===false && !o.rings?.length &&
        o.bpm===page.song.bpm && o.bar===page.song.meter?.num &&
        o.row.every((v,i)=>previous[i]===v)) return;
    previous=o.row;
    for(const line of o.rings || []) {
      const [i,version,...bins]=line;
      if(i==null || version==null) continue;
      picture[3+2*i]=version;
      picture[4+2*i]=bins;
    }
    picture[2]=o.hot||0;
    M.status = {mix:{insertNow:[o.row],loopPictures:[picture]}};
    M.transport = {playing:o.playing,pos16:o.pos};
    page.song.bpm = o.bpm;
    if (o.bar) page.song.meter = {num:o.bar,den:16};
    get().key = o.hears ? 0 : -1;
    if(idle) dirty=true;
    else W.S88Frames.stir();
  }
};
api.tick = () => { if (dirty) { dirty = false; panel.show(); } };
api.mount = (el,p) => {
  page = p;
  // The selected part or step already identifies these sliders. Keep
  // the numbered names on the part selectors and host parameters.
  for (const q of p.about.sheet.params) {
    if (p.about.insert === 'BEATLAB' && /^KIND[1-8]$/.test(q.id)) q.label = q.group;
    if ((p.about.insert === 'PITCHLAB' && /^Part \d+$/.test(q.group) && !q.id.startsWith('KIND')) ||
        (p.about.insert === 'BEATLAB' && /^SEAM\d+$/.test(q.id)))
      q.label = q.label.replace(/ \d+$/, '');
  }
  page.about.params.forEach((q,i) => values.set(index(q),i));
  api.opened?.();
  M.sampleRate = () => rate;
  M.call = (cmd,...args) => cmd === 'insertListen' && page.ask('listen',args[3]);
  M.start = () => {};
  W.S88C = {exec() { /* The host owns transport. */ }};
  W.S88App = {
    playing:() => !!M.transport?.playing,
    sung:{ pitches(song,_tr,{to}) {
      const scale = M.scaleSteps(song.scale) || M.SCALES.MAJOR;
      return Array.from({length:128},(_,n)=>n).filter(n=>to==='semitone' || scale.includes(n%12));
    }}
  };
  const g = {U:{t:0},color:()=>p.about.accent, nice:(/** @type {string} */ s)=>s,
    say:(/** @type {string} */ text)=>{ const info=el.querySelector('.ff-info'); if(info) info.textContent = text; }};
  W.S88Surface = {page:{g:{...g,movers:{drag:W.S88ModDrag(g)}}}};
  /** @type {WeakMap<Node,()=>void>} */ const waves=new WeakMap();
  W.S88ModLive = {each(node,draw) {
    waves.get(node)?.();
    if(!draw) { waves.delete(node); return; }
    waves.set(node,W.S88Frames.on(node,now=>{
      if(p.about.insert==='LOOPLAB' && !M.transport?.playing) return false;
      draw(now); return true;
    }));
  }};
  // The single insert uses the shell's preset menu. Only the studio has
  // a second preview engine, a song recording shelf or a track budget.
  M.dspLoad = () => ({fits:[[true]]});
  const host = {single:true, measuring:()=>performance.now()-lastBlock < 300, id:'tracks.0.inserts.0', at:{t:0,slot:0},
    sheet:p.about.sheet, color:p.about.accent, nice:(/** @type {string} */ s)=>s, song:()=>page.song,
    get, run, paint:()=>{dirty = true;}};
  el.classList.add('pl');
  panel = W.S88FxFace.face(host,{inline:true});
  panel.querySelector('.lab-compare')?.remove();
  el.replaceChildren(panel);
  if (p.about.insert === 'LOOPLAB') {
    const note = document.createElement('span');
    note.textContent = W.S88L10n.t('plugin-recordings-session');
    document.querySelector('#head .gap')?.after(note);
  }
  panel.show();
};
})(window);
