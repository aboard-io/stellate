// STELLATE 88: LO-RES THE STUDIOS (docs/ROADMAP.md 1b; HI-RES's menu on DESIGN, ui/os/app/studios.js): a card of MORE.
// Each studio a heading, what it is, its tools a button each (a tap puts the tool on the track in front as a USER insert:
// studio.put; its four knobs are then the insert's, on MIX), its keyboards (a tap makes the track play the recording
// chosen on SAMPLE from the keys: studio.keys) and its pieces (a tap opens the script at THE CONSOLE, said
// line by line, with RUN). DESIGN itself is HI-RES's; here a tool is heard, not drawn.
(function () {
'use strict';
const V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, M = window.S88, U = V.U;
const btn = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {string | null} */ icon, /** @type {any} */ o = undefined) => ({ btn: Object.assign({ cmd, args, label, icon }, o || {}) });
/** a piece: its script opened at THE CONSOLE (open studios/NAME), the console shown */
const piece = (/** @type {string} */ file) => { C.exec('console.line', { value: 'open studios/' + file }); C.exec('lo.card', { card: 'console' }); };
const cards=A.editorStudios.filter(c=>c.id!=='loss');
LO.openStudio=id=>{
  if (!A.editorStudios.some(c=>c.id===id)) return;
  if (id==='loss') {
    LO.go('looper');
    if (!U.looper.loss) C.exec('loss.view');
    return;
  }
  LO.go('studios');
  C.exec('lo.view',{page:'studios',v:id});
};
LO.add({ key: 'studios', name: 'STUDIOS', icon: 'folder', tab: 'more', hi: null, tip: 'Open a studio or try a tool on the selected track',
  views: [{key:'cards',name:'ALL',covers:['studio.put','studio.keys']},
    ...cards.map(({id,title,icon,about})=>({key:id,name:title,icon,tip:about}))],
  draw(r, p) {
    const b = LO.header(r, p, { title: 'THE STUDIOS' }), tr = M.song.tracks[U.track];
    /** @type {any[]} */ const rows = [];
    const view=LO.viewOf('studios'), all=view==='cards';
    if (all && window.S88Host.openStudio) {
      const apps=A.splStudios.map(id=>{
        const name='studios/'+id, meta=A.splMetadata[name];
        return btn('spl.open',{name,preview:true},meta.title || id,meta.icon,{tip:meta.about});
      });
      for(let i=0;i<apps.length;i+=2) rows.push({row:apps.slice(i,i+2)});
    }
    const loss=A.editorStudios.find(c=>c.id==='loss');
    if (all && loss) rows.push(btn('lo.card',{card:'looper'},'Loss Studio',loss.icon,
      {tip:loss.about,click:()=>LO.openStudio(loss.id)}));
    A.STUDIOS.forEach((cd, card) => {
      if (!all && view!==cd.id) return;
      const info=cards.find(c=>c.id===cd.id);
      if (!all && info) rows.push({text:info.about,col:'g4'});
      rows.push({ head: cd.name }, { text: 'Tap a tool to add it to '+(tr?.name || 'this track')+'. Tap again to remove it. Adjust it in Mix.', col:'g5' });
      for (let i = 0; i < cd.tools.length; i += 2) rows.push({ row: /** @type {any[]} */ (cd.tools.slice(i, i + 2).map((f, j) => btn('studio.put', { card, tool: i + j }, f.name, 'link'))).concat(cd.tools.length - i === 1 ? [{ label: '' }] : []) });
      A.inserts(tr).forEach((_,slot)=>{
        const guide=A.studioGuide({t:U.track,slot});
        if (!guide?.choices.length || guide.id!==cd.id) return;
        rows.push({head:guide.name+' / '+guide.knob},{text:guide.hint,col:'g4'},
          {row:guide.choices.map(({args,label,...opts})=>btn('insert.param',args,label,null,opts))});
      });
      cd.keys.forEach((f, k) => rows.push(btn('studio.keys', { card, k }, f.name + ': ' + (U.sample.sel || 'A RECORDING') + ' FROM THE KEYS', 'oSAMPLE')));
      cd.pieces.forEach(pc => rows.push(btn('console.line', { value: 'open studios/' + pc.file }, pc.name, 'shText', { click: () => piece(pc.file), tip: pc.about })));
    });
    LO.form(all?'lo.studios':'lo.studios.'+view,b,rows);
  } });
})();
