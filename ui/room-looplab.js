// Looplab edits one track insert. Only its processor owns and advances the takes.
(function (W) {
'use strict';
const { h } = W.S88Plain, M = W.S88, A = W.S88App, C = W.S88C;
const text = (key, args) => W.S88L10n.t('looplab-' + key, args);
const options = list => list.map(([v, name]) => h('option', { value:String(v) }, name));
const select = (list, change) => h('select', { class:"pl-pick", onchange:e => change(e.target.value) }, ...options(list));
W.S88Rooms.made.looplab = (el, g) => {
  let t = g.U.t, slot = A.U.mix.slot, choices = '';
  const at = () => ({ t, slot });
  const insert = () => M.song.tracks[t]?.inserts?.[slot];
  const track = select([], v => {
    [t,slot] = v.split('/').map(Number);
    paint();
  });
  const add = h('button',{type:'button',class:'pl-b','data-k':'looplab-add',onclick:()=>{
    slot = A.insertFree(M.song.tracks[t].inserts);
    C.exec('insert.add', {t,type:'LOOPLAB'});
    paint();
  }},W.S88Plain.icon('plus',18));
  W.S88Labs.help(add,text('add'),'loop-add');
  W.S88Labs.help(track,text('track'),'loop-track');
  const panel = h('div',{class:'ll-panel'}), intro = h('p',null,text('intro'));
  let face, showing;
  el.replaceChildren(h('div',{class:'rbar ll-bar'},track,add),intro,panel);
  function paint() {
    const list = M.song.tracks.flatMap((tr,i) => {
      const name = (i+1)+' · '+g.nice(tr.name);
      const found = (tr.inserts || []).flatMap((x,j) => x.type === 'LOOPLAB' ? [[i+'/'+j,name+' · FX '+(j+1)]] : []);
      return found.length ? found : [[i+'/-1',name]];
    });
    const key = JSON.stringify(list);
    if (key !== choices) { choices = key; track.replaceChildren(...options(list)); }
    if (insert()?.type !== 'LOOPLAB') [t,slot] = (list.find(([id]) => id.startsWith(t+'/')) || list[0])[0].split('/').map(Number);
    track.value = t+'/'+slot;
    add.hidden = slot >= 0;
    intro.hidden = slot >= 0;
    if (showing !== track.value) {
      showing = track.value;
      face?.end();
      face = slot >= 0 ? W.S88FxFace.face(g.fxHost(at(),g.color(t)),{inline:true}) : null;
      panel.replaceChildren(...(face ? [face] : []));
    }
    face?.show();
  }
  paint();
  return {paint,close:()=>face?.end()};
};
})(window);
