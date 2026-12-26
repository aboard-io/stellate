// The Studio may repaint the surrounding page while a performance is running.
// Keep the controls and their current gesture until the player leaves the lab.
(function(root) {
'use strict';
const builders = {}, h = (...args) => root.S88Plain.h(...args);
let current;
function stop() {
  if (current) { const was=current; current=null; was.close?.(); }
}
function mount(id, container, host) {
  if (!builders[id]) return false;
  if (current?.id !== id) {
    stop();
    const el = h('section',{class:'lab ws ws-'+id});
    current = {id,el};
    current.close = builders[id](el,host);
  }
  if (!container.contains(current.el)) container.replaceChildren(current.el);
  return true;
}
const LK = root.S88LabKit;
/** kind: 'hot' is the one main thing to do */
const button = (label, onclick, kind='') => LK.button(label,onclick,{main:kind==='hot'});
const range = (name,min,max,value,change,step=1,format=v=>String(+v.toFixed(3))) => root.S88Controls.control({
  label:name,min,max,value,step,mid:min<0?0:undefined,format,set:change });
const pick = (name,items,value,change) => h('label',{class:'ws-pick'},h('b',{},name),
  h('select',{class:'p-field','aria-label':name,onchange:e=>change(e.target.value)},
    items.map(([id,label])=>h('option',{value:id,selected:id===value},label))));
const canvas = (width=384,height=216) => Object.assign(document.createElement('canvas'),{width,height});
const row = LK.bar;
/** a card with a name. Its ranges and picks that follow one another are lines of the grid (docs/GRID.md, "In a room") */
const panel = (name,...kids) => {
  const card = h('div',{class:'raw-card'},h('h3',{class:'lab-h'},name));
  let lines;
  for (const k of kids) {
    if (!k.matches('.rg, .ws-pick')) { lines=null; card.append(k); continue; }
    if (!lines) { lines=h('div',{class:'rg-lines fill'}); card.append(h('div',{class:'pl'},lines)); }
    const list=k.querySelector('select'); if (list) list.className='pl-pick';
    lines.append(k);
  }
  return card;
};
// The takes the benches share are ui/os/core/lab-takes.js: local to this tab.
root.S88Workshop = { keepTake: root.S88LabTakes.keep, builders, mount, stop, h, button, range, pick, canvas, row, panel };
})(window);
