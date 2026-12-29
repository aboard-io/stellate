// SPDX-License-Identifier: MIT
// Give the app's board one insert, backed by the host's parameter bank.
(function (W) {
'use strict';
const M = W.S88, V = W.S88PluginMoves, api = W.S88Face;
for (const q of W.S88Plugin.params) if (q.choices != null) {
  const source = W.S88Plugin.params[q.choices];
  q.names = source.names;
  q.sets[0].t = source.sets[0].t;
}
let blocks = 0, lastBlock = -Infinity;
let panel, page, rate = 48000, dirty = false;
const get = () => page.song.tracks[0].inserts[0];
const values = new Map();
const index = q => q.slot ?? q.key;
const update = i => {
  const q = page.about.params[i], v = V.value(q,q.sets[0],page.p[i]);
  if (q.wave != null) {
    const mask = q.shift ? 15 : 7, words = get().labClock;
    words[q.wave] = (words[q.wave] & ~(mask<<q.shift)) | (Math.round(v)<<q.shift);
    page.song.timing[q.key] = Math.round(v);
  } else if (q.slot == null) get()[q.key] = v;
  else get().p[q.slot] = v;
};
function turn(key, v) {
  const i = values.get(key), q = page.about.params[i];
  page.turn(i, V.where(q,q.sets[0],v));
}
function run(command, args) {
  const x = get();
  if (command === 'insert.param') turn(args.k,args.value);
  else if (command === 'insert.mix') turn('mix',args.value);
  else if (command === 'insert.bypass') turn('on',1-x.on);
  else {
    const edits = [];
    function set(key,v) {
      if (v == null) return;
      x[key] = v;
      edits.push([['tracks',0,'inserts',0,key],v]);
    }
    if (command === 'insert.row') {
      const rows = M.rowsOf(x);
      rows[args.k] = args.value;
      set('rows',rows);
    } else if (command === 'insert.lab') {
      args.p.forEach((v,k) => { if (v !== x.p[k]) turn(k,v); });
      for (const key of ['mix','on']) if (args[key] != null) turn(key,args[key]);
      set('rows',args.rows);
      if (args.labClock) for (const q of page.about.params) if (q.wave != null) {
        const v = (args.labClock[q.wave]>>q.shift) & (q.shift ? 15 : 7);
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
  page.p.forEach((v,i) => update(i));
  dirty = true;
};
api.measured = o => {
  if (o.blocks && o.blocks !== blocks) {
    blocks = o.blocks;
    lastBlock = performance.now();
  }
  rate = o.rate || rate;
  if (o.row) {
    M.status = {mix:{insertNow:[o.row]}};
    M.transport = {playing:o.playing,pos16:o.pos};
    page.song.bpm = o.bpm;
    if (o.bar) page.song.meter = {num:o.bar,den:16};
    get().key = o.hears ? 0 : -1;
    W.S88Frames.stir();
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
  api.opened();
  M.sampleRate = () => rate;
  M.call = (cmd,...args) => cmd === 'insertListen' && page.ask('listen',args[3]);
  M.start = () => {};
  W.S88C = {exec() { /* The host owns transport. */ }};
  W.S88App = {
    playing:() => !!M.transport?.playing,
    sung:{ pitches(song,tr,{to}) {
      const scale = M.scaleSteps(song.scale) || M.SCALES.MAJOR;
      return Array.from({length:128},(_,n)=>n).filter(n=>to==='semitone' || scale.includes(n%12));
    }}
  };
  const g = {U:{t:0},color:()=>p.about.accent, nice:s=>s,
    say:text=>{ el.querySelector('.ff-info').textContent = text; }};
  W.S88Surface = {page:{g:{...g,movers:{drag:W.S88ModDrag(g)}}}};
  W.S88ModLive = {each(node,draw) {
    W.S88Frames.on(node,now=>{ draw(now); return true; });
  }};
  // The single insert uses the shell's preset menu. Only the studio has
  // a second preview engine, a song recording shelf or a track budget.
  M.dspLoad = () => ({fits:[[true]]});
  const host = {single:true, measuring:()=>performance.now()-lastBlock < 300, id:'tracks.0.inserts.0', at:{t:0,slot:0},
    sheet:p.about.sheet, color:p.about.accent, nice:s=>s, song:()=>page.song,
    get, run, paint:()=>{dirty = true;}};
  el.classList.add('pl');
  panel = W.S88FxFace.face(host,{inline:true});
  panel.querySelector('.lab-compare')?.remove();
  el.replaceChildren(panel);
  if (p.about.insert === 'LOOPLAB') {
    const note = document.createElement('span');
    note.textContent = 'Recordings last only for this session.';
    document.querySelector('#head .gap').after(note);
  }
  panel.show();
};
})(window);
