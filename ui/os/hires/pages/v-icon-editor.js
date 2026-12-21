// One drawing surface for both displays. On the small screen only the tools scroll.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, E = window.S88App.iconEditor;
E.sizes = G.iconSizes; E.source = G.iconSource; E.install = G.setIcon; E.load();
E.names = Object.keys(G.ICONS).filter(name=>{
  const sizes=E.sizes(name);
  return sizes.includes(12) && sizes.includes(24);
}).sort();
const palette = ['#181924','#545669','#999bac','#ffffff','#b83247','#ff6038','#ffb935','#fff28a',
  '#1c7755','#59da74','#33ccc2','#84edff','#2c62cf','#579dff','#964cd7','#f883c4'];
/** @type {{d:IconDraft, pts:number[][], erase:boolean}|null} */
let drag = null;
V.iconEditor = (r, small) => {
  const d = E.current; if (!d) return;
  const c = small ? r : V.header(r, 'EDIT ICON', 'pencil'), n = d.n;
  const side = Math.min(c.h - (small ? 4 : 28), small ? 136 : 448);
  const step = Math.floor(side/n), len = step*n;
  const x = c.x + Math.floor((side-len)/2) + (small ? 2 : 14), y = c.y + Math.floor((c.h-len)/2);
  const pos = (/** @type {number} */ v) => Math.max(0,Math.min(n-1,Math.floor(v/step)));
  const px = drag && drag.d === d && E.tool !== 'PICK' ? E.traced(d,drag.pts,E.tool,drag.erase ? '.' : E.ink) : d.pixels;
  G.fill(x-1,y-1,len+2,len+2,'g7');
  px.forEach((value,i) => {
    const a = i%n, b = Math.floor(i/n), size = step - (step >= 6 ? 1 : 0);
    G.fill(x+a*step,y+b*step,size,size,G.iconColour(value,'ink','amber') || ((a+b)%2 ? 'g11' : 'g13'));
  });
  K.region(x,y,len,len,{ id:'icon.grid', cmd:'icon.stroke', cursor:'pencil', tip:C.tipOf('icon.stroke',{}),
    down: (u,v,e) => { drag = {d, pts:[[pos(u-x),pos(v-y)]], erase: /** @type {MouseEvent|undefined} */ (e)?.button === 2}; },
    move: (u,v) => {
      if (!drag || drag.d !== d || E.tool === 'FILL' || E.tool === 'PICK') return;
      const a = pos(u-x), b = pos(v-y), last = drag.pts[drag.pts.length-1];
      if (last[0] !== a || last[1] !== b) drag.pts.push([a,b]);
    },
    up: () => {
      const stroke = drag; drag = null;
      if (stroke && stroke.d === E.current) C.exec('icon.stroke',{pts:stroke.pts,erase:stroke.erase});
    } });
  const left = c.x + side + (small ? 5 : 40), width = c.x + c.w - left - (small ? 1 : 20);
  const h = small ? 26 : 28;
  /** @typedef {(x:number,y:number,w:number,h:number)=>void} Row */
  /** @param {string} cmd @param {string[]} labels @returns {Row} */
  const buttons = (cmd, labels) => (x,y,w,h) => {
    const bw = Math.floor((w+2)/labels.length);
    labels.forEach((label,i) => {
      const args = cmd === 'icon.edit' ? {name:d.name,size:Number(label)} : cmd === 'icon.tool' ? {tool:label} :
        cmd === 'icon.ink' ? {colour:label === 'ERASE' ? '.' : label.toLowerCase()} : {action:label};
      const icon = ({DRAW:'pencil',LINE:'shLine',FILL:'fill',PICK:'dropper',TURN:'quarterTurn',ERASE:'eraser',UNDO:'undo',REDO:'redo',FLIP:'flip',CLEAR:'trash'}[label]);
      K.button(cmd+'.'+label,x+i*bw,y,bw-2,h,{cmd,args,label:small && label === 'ORIGINAL' ? 'ORIG' : label,
        icon:small ? null : icon || null, font:small ? 'small' : 'ui', primary:label === 'APPLY',
        on:cmd === 'icon.edit' ? n === Number(label) : cmd === 'icon.ink' ? args.colour === E.ink : label === E.tool});
    });
  };
  /** @type {Row} */
  const preview = (x,y,w,h) => {
    ['NORMAL','ACTIVE','DISABLED'].forEach((label,k) => {
      const bw = Math.floor(w/3), left = x+k*bw;
      G.fill(left,y,bw-3,h,k===1?'select':'g13'); G.frame(left,y,bw-3,h,'g7');
      px.forEach((v,i) => {
        const colour = G.iconColour(v,k===1?'white':k===2?'g8':'ink','amber',k===2);
        if (colour) G.fill(left+Math.floor(((small ? bw : 52)-n)/2)+i%n,y+Math.floor((h-n)/2)+Math.floor(i/n),1,1,colour);
      });
      if (!small) G.text(left+52,y+h/2,label,k===1?'white':'ink','small');
    });
  };
  /** @param {number} start @returns {Row} */
  const swatches = start => (x,y,w,h) => {
    const count = small ? 4 : 8, bw = Math.floor(w/count);
    palette.slice(start,start+count).forEach((colour,i) => {
      const a = x+bw*i;
      G.fill(a,y,bw-2,h,colour); G.frame(a,y,bw-2,h,'ink');
      if (E.ink === colour) { G.frame(a+1,y+1,bw-4,h-2,'white'); G.frame(a+2,y+2,bw-6,h-4,'ink'); }
      K.region(a,y,bw-2,h,{id:'icon.swatch.'+(i+start),cmd:'icon.ink',args:{colour},tip:C.tipOf('icon.ink',{colour}),cursor:'finger',click:()=>C.exec('icon.ink',{colour})});
    });
  };
  const rows = [
    {draw:buttons('icon.edit',E.sizes(d.name).map(String)),h},
    {draw:preview,h:small?36:52},
    {draw:buttons('icon.tool',['DRAW','LINE','FILL','PICK']),h},
    {draw:buttons('icon.ink',['INK','ACCENT','ERASE']),h},
    ...(small ? [0,4,8,12] : [0,8]).map(i => ({draw:swatches(i),h})),
    {draw:buttons('icon.action',['UNDO','REDO','FLIP','TURN']),h},
    {draw:buttons('icon.action',['CLEAR','REVERT','ORIGINAL']),h},
  ];
  const end = buttons('icon.action',['APPLY','DONE']);
  if (small) {
    end(left,c.y,width,h);
    const lo = /** @type {S88LoRes} */ (V.lo);
    lo.form('lo.icon',{x:left,y:c.y+h+2,w:width,h:c.h-h-2},[{head:d.name.toUpperCase()},...rows],{pair:false,snap:0});
  } else {
    let top = c.y+20;
    G.text(left,top,d.name.toUpperCase()+'   /   '+n+' X '+n,'ink','head');
    G.text(left+width-142,top,'COLOUR   '+E.ink.toUpperCase(),'ink','ui');
    top += 20;
    for (const row of rows) { row.draw(left,top,width,row.h); top += row.h+6; }
    G.text(left,top+12,'APPLY saves this size on this device.','ink','ui');
    end(left,top+30,width,32);
  }
};
})();
