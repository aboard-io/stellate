// The host owns the score and fader. Show the loaded sound and its track controls.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88ModelPictures' in w; }
if (!ready(win)) throw Error('Missing S88ModelPictures');
const root = win;
const pg = Reflect.get(root,'S88Page'), {h} = Reflect.get(root,'S88Plain'), pictures = Reflect.get(root,'S88ModelPictures');
/** @type {HTMLElement} */
let title;
/** @type {HTMLElement} */
let view;
function opened() {
  if (!title) return;
  const tr = pg.song.tracks[0], patch = tr.patch;
  title.textContent = tr.mode === 3 ? tr.name : patch?.name || tr.name;
  view.replaceChildren();
  if (tr.mode === 3) {
    view.append(h('div', {class:'kn'}, (tr.kit||[]).map((/** @type {{name:string}} */ pad, /** @type {number} */ i) => h('button', {type:'button',class:'pl-b',
      onpointerdown:()=>pg.note(36+i,100), onpointerup:()=>pg.note(36+i,0),
      onpointerleave:()=>pg.note(36+i,0)}, pad.name || String(i+1)))));
  } else if (patch?.instrument?.family === 'model' || Reflect.get(root,'S88').layers(patch)[0]?.type === 'PHYS') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','mp');
    svg.setAttribute('data-mp','0');
    view.append(svg);
  }
}
Object.assign(Reflect.get(root,'S88Face'),{
  mount(/** @type {HTMLElement} */ el) {
    title = h('h3');
    view = h('div',{class:'md-pics'});
    view.style.gridTemplateColumns='minmax(0,1fr)';
    const panel=h('div',{class:'md pl'},title,view,h('div',{class:'kn'},Array.from({length:6},(_,i)=>pg.control(i))));
    panel.style.gridTemplateRows='auto minmax(0,1fr) auto';
    el.append(panel);
    pictures.host({song:()=>pg.song,command(/** @type {string} */ id,/** @type {{fields:[string|(string|number)[],number][]}} */ a) {
      if (id !== 'patch.set') return;
      /** @type {[(string|number)[],number][]} */
      const edits = a.fields.map(([key,v])=>[['tracks',0,'patch',...[key].flat()],v]);
      for (const [path,v] of edits) {
        let o=pg.song;
        for (const k of path.slice(0,-1)) o=Reflect.get(o,k);
        const key=path.at(-1);
        if (key!=null) Reflect.set(o,key,v);
      }
      pg.edit(edits,null,pg.turned(pg.song));
    },render(){}});
    opened();
  },
  opened, tick(){pictures.tick();}
});
})(window);
