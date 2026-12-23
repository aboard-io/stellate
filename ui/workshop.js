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
    const el = h('section',{class:'ws ws-'+id});
    current = {id,el};
    current.close = builders[id](el,host);
  }
  if (!container.contains(current.el)) container.replaceChildren(current.el);
  return true;
}
const button = (label, onclick, cls='') => h('button',{type:'button',class:cls,onclick},label);
const range = (name,min,max,value,change,step=1) => {
  const out = h('output',{},value);
  return h('label',{class:'ws-field'},h('span',{},name),out,h('input',{type:'range','aria-label':name,min,max,value,step,oninput:e=>{
    out.textContent=e.target.value; change(+e.target.value);
  }}));
};
const pick = (name,items,value,change) => h('label',{class:'ws-pick'},name,h('select',{'aria-label':name,onchange:e=>change(e.target.value)},items.map(([id,label])=>h('option',{value:id,selected:id===value},label))));
const canvas = (width=384,height=216) => Object.assign(document.createElement('canvas'),{width,height});
const row = (...kids) => h('div',{class:'ws-row'},...kids);
const panel = (name,...kids) => h('div',{class:'ws-panel'},h('h3',{},name),...kids);
// Local to this tab. Long audio buffers stay out of song undo and autosave.
const takes=[];
let serial=0;
function keepTake(title,data) {
  const take={name:(++serial)+' · '+title,data};
  takes.push(take);
  while(takes.reduce((n,t)=>n+t.data.length,0)>48000*240) takes.shift();
  return take;
}
root.S88Workshop = { takes,keepTake,builders, mount, stop, h, button, range, pick, canvas, row, panel };
})(window);
