// STELLATE 88 page: THE LOOPER (docs/STELLATE88.md 60). Four loops on the transport, recorded from the input: a row a
// loop (its number, the footswitch's when lit; its state and length; where it plays; REC, PLAY, DUB, STOP, UNDO, REDO,
// HALF, DOUBLE, REVERSE, CLEAR; its LEVEL, FADE, the track it plays through, KEEP). Above: the input's level, the
// FOOTSWITCH (F2) and its MIDI CC; below: KEEP AT, MONITOR, the round trip's TRIM. No tab: LOOPER by the keyboard opens it. The commands are the core's (os/app/looper.js).
(function () {
'use strict';
const U=window.S88State.U, M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, A = window.S88App;
V.add({ key: 'looper', name: 'LOOPER', icon: 'loop', parent: 'mix', tip: 'Four loops from the input, locked to the bars', draw });
/** @type {Record<string, Colour>} */
const COL = { EMPTY: 'g5', ARMED: 'amber', REC: 'rec', DUB: 'rec', PLAY: 'select', STOP: 'g4' };
// Keep direct numeric entry for odd loops beside the musical presets.
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} k */
function duration(id,x,y,w,h,k) {
  const tracks=M.song.loss?.[k]?.on, cmd=tracks?'loss.length':'loop.length';
  const binding=C.bind(cmd,{k}), steps=binding.get();
  K.field(id,x,y,w-21,h,{...binding,label:'',fmt:(/** @type {number} */ n)=>A.durationName(n).toUpperCase().replace('DOTTED ','DOT ').replace(/^(.{4,}) BEATS$/,'$1 BT')});
  const lengths=tracks?A.durationSteps:[0,...A.durationSteps];
  K.button(id+'.pick',x+w-20,y,20,h,{icon:'caret',label:'',disabled:binding.disabled,cmds:[cmd],
    tip:'Choose the next capture length. Type sixteenths in the field.',
    click:()=>K.openMenu(id+'.pick',x,y+h+1,132,lengths.map(value=>({label:A.durationName(value).toUpperCase()})),
      lengths.indexOf(steps),i=>binding.set(lengths[i]),1,cmd)});
}
const ACTS = ['loop.rec', 'loop.play', 'loop.dub', 'loop.stop', 'loop.undo', 'loop.redo', 'loop.half', 'loop.double', 'loop.reverse', 'loop.clear'];

/** @param {{ x: number, y: number, w: number, h: number }} r */
function draw(r) {
  const loss = !!U.looper.loss, lp = M.looper, view = (/** @type {boolean} */ want) => () => { if (!!U.looper.loss !== want) C.exec('loss.view'); };
  const b = V.header(r, 'LOOPER', 'loop', { views: [
      { id: 'lp.looper', cmd: 'loss.view', label: 'LOOPER', icon: 'loop', on: !loss, click: view(false), tip: 'The four loops' },
      { id: 'lp.loss', cmd: 'loss.view', label: 'LOSS STUDIO', icon: 'studioLoss', on: loss, click: view(true) }],
    actions: [loss && { id: 'loss.stopAll', cmd: 'loss.stopAll', label: 'STOP ALL', col: 'rec', w: 106 },
      { id: 'lp.cycle', cmd: 'loop.cycle', primary: true, label: 'FOOTSWITCH', font: 'small', w: 104 }] });
  const cycle=A.playing() && A.loopCycle();
  if (cycle) K.loopCount(b.hx,r.y+13,b.hw,cycle);
  if (loss) return studio(b);
  // (docs/HIG.md 1, 6) THE INPUT: its level and MONITOR; what is set once a studio (the bar KEEP lands on, the trim, the
  // pedal's CC) under its MORE, the fold 'looper', which also brings each loop's rarer buttons and its FADE
  const x0 = b.x + 6, w0 = b.w - 12, more = K.isMore('looper'), RH = K.H;
  let y = b.y;
  const inp = (M.audioRec && M.audioRec.input) || 0, ih = 18 + 12 + (more ? 2 : 1) * K.ROW;
  const ip = K.panel(x0, y, w0, ih, 'THE INPUT', { own: 'select', icon: 'loop', right: 64 });
  K.more('looper', x0 + w0 - 58, y + 2, 54, { tip: 'KEEP\'s bar, the trim, the pedal; each loop\'s HALF, DOUBLE, REVERSE and FADE' });
  const ic = K.cols(ip.x, ip.w, ['1fr', 90], 6);
  K.meter(ic[0][0], ip.y + 5, ic[0][1], 8, inp, {});
  K.region(ic[0][0], ip.y, ic[0][1], RH, { id: 'lp.in', tip: 'The input level: the microphone or the host\'s input' });
  K.button('lp.mon', ic[1][0], ip.y, ic[1][1], RH, { cmd: 'loop.monitor', label: 'MONITOR', font: 'small', col: 'amber' });
  if (more) { const sc = K.cols(ip.x, ip.w, ['1fr', '1fr', '1fr', 90], 6), sy = ip.y + K.ROW;
    K.field('lp.bar', sc[0][0], sy, sc[0][1], RH, Object.assign(C.bind('loop.bar'), { label: 'KEEP AT' }));
    K.field('lp.trim', sc[1][0], sy, sc[1][1], RH, Object.assign(C.bind('loop.trim'), { label: 'TRIM', fmt: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v + ' MS' }));
    K.field('lp.cc', sc[2][0], sy, sc[2][1], RH, Object.assign(C.bind('loop.cc'), { label: 'CC', fmt: (/** @type {number} */ v) => (v < 0 ? 'OFF' : String(v)) }));
    K.button('lp.learn', sc[3][0], sy, sc[3][1], RH, { cmd: 'loop.learn', font: 'small', col: 'amber', icon: null }); }
  y += ih + 8;
  // a loop a panel: its title says which and how it stands (a click picks it for the footswitch); where it plays, its
  // length and its buttons in a row; under them its level (a bar), what it plays through, and KEEP
  const acts = more ? ACTS : ACTS.filter(id => !/half|double|reverse/.test(id)), PH = 18 + 12 + 2 * K.ROW;
  for (let k = 0; k < 4; ++k) {
    const l = A.loopOf(k), a = { k }, py = y + k * (PH + 8), sel = (lp.sel | 0) === k;
    const p = K.panel(x0, py, w0, PH, 'LOOP ' + (k + 1) + ' · ' + A.loopWord(l) + (l.steps ? ' · ' + A.loopLen(l) : ''), { own: sel ? 'amber' : 'select', icon: 'loop' });
    K.region(x0, py, w0, 18, { id: 'lp.k' + k, cursor: 'finger', cmd: 'loop.pick', args: a, tip: C.tipOf('loop.pick', a), click: () => C.exec('loop.pick', a) });
    const cs = K.cols(p.x, p.w, ['1fr', 94].concat(acts.map(() => 22)), 4), px = cs[0][0], pw = cs[0][1];
    G.well(px, p.y + 3, pw, RH - 6, 'well');
    if (l.frames > 0) G.fill(px + 1, p.y + 4, Math.max(1, (pw - 2) * Math.max(0, Math.min(1, A.loopProgress(k)))), RH - 8, COL[l.state] || 'select');
    K.region(px, p.y, pw, RH, { id: 'lp.pos' + k, tip: l.frames > 0 ? 'Where loop ' + (k + 1) + ' plays' : 'Loop ' + (k + 1) + ' is empty' });
    duration('lp.length' + k, cs[1][0], p.y, cs[1][1], RH, k);
    acts.forEach((id, i) => K.button('lp.' + id.slice(5) + k, cs[2 + i][0], p.y, cs[2 + i][1], RH, { cmd: id, args: a, label: '', col: id === 'loop.reverse' ? 'select' : undefined }));
    const fy = p.y + K.ROW, fs = K.cols(p.x, p.w, more ? ['2fr', '1fr', '2fr', 90] : ['2fr', '2fr', 90], 6), n = fs.length;
    K.slider('lp.lv' + k, fs[0][0], fy, fs[0][1], RH, Object.assign(C.bind('loop.level', a), { label: 'LEVEL', lw: 44, vw: 40, fmt: (/** @type {number} */ v) => v + '%' }));
    if (more) K.field('lp.fd' + k, fs[1][0], fy, fs[1][1], RH, Object.assign(C.bind('loop.fade', a), { label: 'FADE', fmt: (/** @type {number} */ v) => v + '%' }));
    if (M.song.loss?.[k]?.on) K.button('lp.route' + k, fs[n - 2][0], fy, fs[n - 2][1], RH, { cmd: 'loss.view', label: 'TRACKS TO MASTER', font: 'small' });
    else K.pick('lp.tr' + k, fs[n - 2][0], fy, fs[n - 2][1], RH, Object.assign(C.bind('loop.track', a), { label: 'THROUGH', menuW: 150 }));
    K.button('lp.keep' + k, fs[n - 1][0], fy, fs[n - 1][1], RH, { cmd: 'loop.keep', args: a, font: 'small' });
  }
  K.owner(null);
}
// One column per loop. The row of a track is its four independent sends.
/** @param {{x:number,y:number,w:number,h:number}} b */
function studio(b) {
  const x=b.x+8,y=b.y+7,w=b.w-16,label=126;
  const columns=K.cols(x+label,w-label,['1fr','1fr','1fr','1fr'],6);
  const row=Math.min(23,Math.floor((b.h-275)/8)), foot=y+26+row*8;
  const text=(/** @type {string} */ id,/** @type {number} */ py,/** @type {string} */ value)=>K.elide('loss.'+id,x+3,py,label-10,value,'ink','ui');
  const edit=U.looper.deck, selected=U.looper.lfo;
  const lfo=selected!=null && M.song.loss?.[selected]?.on ? selected : undefined;
  const deck=edit!=null && M.song.loss?.[edit]?.medium && M.song.loss[edit].on ? edit : undefined;
  const machine=deck!=null?A.lossMachine(deck):null;
  text('tracks',y+10,lfo!=null?'LOOP '+(lfo+1)+' LFO':machine?.title.toUpperCase()||'TRACK SENDS');
  if (lfo!=null) motionView(x,y+26,w,row*8-3,lfo);
  else if (deck!=null) machineView(x,y+26,w,row*8-3,deck);
  else M.song.tracks.forEach((t,i)=>{
    const py=y+26+i*row;
    G.fill(x,py,label-6,row-3,i%2?'g10':'g11');
    G.fill(x,py,3,row-3,G.TRACK[i]);
    K.elide('loss.track'+i,x+8,py+(row-3)/2,label-17,t.name,'ink','ui');
  });
  text('inputs',foot+10,'INPUT / STATE');
  text('clock',foot+34,'START / LENGTH');
  const group=A.lossGroup();
  if (group) K.button('loss.capture',x,foot+49,label-6,18,{cmd:'loss.capture',label:'REC '+group.names,col:'rec',font:'small'});
  else text('loop',foot+59,'CAPTURE');
  text('position',foot+130,'LOOP POSITION');
  text('generation',foot+149,'GENERATION');
  text('medium',foot+171,'MACHINE');
  text('control',foot+194,'COPY / LISTEN');
  text('setting',foot+217,'SETTINGS');
  text('output',foot+84,'RETURN');
  text('listen',foot+110,'TO MASTER');
  columns.forEach(([cx,cw],k)=>{
    const route=M.song.loss?.[k], on=!!route?.on, l=A.loopOf(k), a={k};
    const half=Math.floor(cw/2)-2;
    K.button('loss.pick'+k,cx,y,half,18,{cmd:'loop.pick',args:a,label:'LOOP '+(k+1)});
    K.button('loss.source'+k,cx+half+4,y,half,18,{cmd:'loss.source',args:a,label:on?'TRACKS':'EXTERNAL',col:'amber',font:'small'});
    if (deck==null && lfo==null) M.song.tracks.forEach((t,i)=>{
      const level=t.lossSends?.[k]??0;
      K.slider('loss.send'+k+'.'+i,cx,y+26+i*row,cw,row-3,C.bind('loss.send',{k,t:i},{inside:true,label:'',col:on?G.TRACK[i]:'g4',fmt:()=>level?level+'%':'–'}));
    });
    const st=on || l.state!=='EMPTY'?A.loopWord(l):'EXTERNAL';
    K.elide('loss.state'+k,cx,foot+8,cw,st+(l.steps?'   '+A.loopLen(l):''),COL[l.state]||'ink','small');
    K.meter(cx,foot+15,cw,5,on?l.inputPeak||0:0,{});
    const gridW=Math.floor(cw*.35);
    K.button('loss.grid'+k,cx,foot+24,gridW,18,{cmd:'loss.grid',args:a,label:route?.grid===4?'BEAT':'BAR'});
    duration('loss.len'+k,cx+gridW+4,foot+24,cw-gridW-4,18,k);
    const acts=K.cols(cx,cw,['1fr','1fr','1fr','1fr','1fr','1fr'],2);
    ['rec','play','dub','stop','undo','clear'].forEach((id,j)=>{
      const [xx,ww]=acts[j];
      K.button('loss.'+id+k,xx,foot+49,ww,18,{cmd:'loop.'+id,args:a,label:'',col:id==='rec'?'rec':undefined});
    });
    K.slider('loss.return'+k,cx,foot+74,cw,18,C.bind('loop.level',a,{inside:true,label:'',col:'select',fmt:()=>l.level+'%'}));
    const switches=K.cols(cx,cw,['1fr','1fr','1fr'],2);
    ['monitor','solo','bypass'].forEach((key,j)=>{
      const [xx,ww]=switches[j];
      K.button('loss.'+key+k,xx,foot+100,ww,18,{cmd:'loss.listen',args:{k,key},label:['INPUT','SOLO','BYPASS'][j],font:'small',col:'amber'});
    });
    K.meter(cx,foot+95,cw,3,on && !route?.bypass ? (route?.monitor?(l.inputPeak||0)*l.level/100:l.peak) : 0,{});
    G.well(cx,foot+126,cw,8,'well');
    if (l.frames) G.fill(cx+1,foot+127,Math.max(1,(cw-2)*A.loopProgress(k)),6,COL[l.state]||'select');
    K.elide('loss.gen'+k,cx,foot+149,54,l.passFull?'NO ROOM':'PASS '+(l.generation||0),'ink','small');
    K.button('loss.reset'+k,cx+cw-21,foot+139,21,18,{cmd:'loss.reset',args:a,label:''});
    K.meter(cx+56,foot+146,Math.max(1,cw-125),6,l.copyPeak||0,{});
    K.button('loss.lfo'+k,cx+cw-65,foot+139,40,18,{cmd:'loss.lfo',args:a,label:lfo===k?'BACK':'LFO',col:'select',font:'small'});
    const details=!!route?.medium;
    const common=A.lossPanels.machines, controls=A.lossControls(k);
    const panel=[common[0],details?null:controls[2],common[1],common[2],controls[0],controls[1]];
    panel.forEach((o,i)=>{
      const py=foot+161+Math.floor(i/2)*23, px=cx+(i%2)*(half+4);
      if (!o) {
        K.button('loss.deck'+k,px,py,half,18,{cmd:'loss.deck',args:a,label:deck===k?'SENDS':A.lossMachine(k).button.toUpperCase(),col:'amber'});
        return;
      }
      K.pick('loss.'+o.key+k,px,py,half,18,Object.assign(C.bind('loss.set',{k,key:o.key}),{label:'',font:'small',menuW:104}));
    });

  });
  const focus=M.song.loss?.[M.looper.sel]?.on ? M.looper.sel : M.song.loss?.findIndex(r=>r.on)??-1;
  const help=lfo!=null?'Playback bends pitch live. Use Recopy for the other targets. Try a three-beat cycle on four beats.':
    machine?.detail || (focus>=0?A.lossMachine(focus).hint:'Raise a send to connect a track. Choose Input and Solo to hear the blend. Turn Input off to hear the loop.');
  const age=deck!=null && C.can('loss.age',{k:deck});
  // how much of the song is heard beside the loops
  K.slider('loss.dry',x+w-136,foot+232,136,18,C.bind('loss.dry',{},{label:'SONG',inside:true,fmt:v=>v+'%'}));
  if (age) K.button('loss.age',x+w-248,foot+232,108,18,{cmd:'loss.age',args:{k:deck},font:'small'});
  K.elide('loss.help',x,foot+241,w-(age?252:140),help,'ink','ui');
}

/** @param {number} x @param {number} y @param {number} display @param {number} h @param {number} k */
function tapeDeck(x,y,display,h,k) {
  const l=A.loopOf(k), cy=y+Math.round(h*.46);
  G.well(x,y,display,h,'well');
  const radius=Math.floor(Math.min(display*.203,(h-54)*.41));
  K.label('deck.title',x+5,y+13,display-10,'TAPE   '+(k+1)+'     PASS   '+(l.generation||0),'amber','ui','center');
  K.tapeReels(x,cy,display,radius,l,M.song.loss?.[k]?.speed||750);
  K.label('deck.meter',x+8,y+h-13,display-16,'INPUT                 COPY','wellText','small','center');
  K.meter(x+8,y+h-23,display/2-12,4,l.inputPeak||0,{});
  K.meter(x+display/2+4,y+h-23,display/2-12,4,l.copyPeak||0,{});
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} k */
function space(x,y,w,h,k) {
  const r=M.song.loss?.[k], times=A.roomTimes(k), sizes=times.map(t=>t.size);
  const [a,b,c]=sizes, scale=Math.min((w-40)/(a+b),(h-68)/(.35*(a+b)+c));
  const ox=x+(w+(b-a)*scale)/2, oy=y+(h-6+(.35*(a+b)+c)*scale)/2;
  const point=(/** @type {number} */ i)=>{
    const d=i&1?a:0, u=i&2?b:0, v=i&4?c:0;
    return [Math.round(ox+(d-u)*scale),Math.round(oy-(v+.35*(d+u))*scale)];
  };
  G.well(x,y,w,h,'well');
  K.label('room.title',x+5,y+12,w-10,'ROOM '+(k+1)+'    FIRST RESONANCES','white','small','center');
  G.fillPoly([0,1,3,2].map(point),'g3');
  G.fillPoly([3,7,6,2].map(point),'g4');
  G.fillPoly([1,5,7,3].map(point),'g5');
  for (let i=7;i>0;i--) for (const mask of [1,2,4]) if (!(i&mask)) {
    const [x1,y1]=point(i),[x2,y2]=point(i|mask);
    G.line(x1,y1,x2,y2,'g9');
  }
  const colours=['amber','t3','white'];
  times.forEach((time,i)=>{
    const [px,py]=point(1<<i), active=!r?.axis || r.axis===i+1;
    const col=active?colours[i]:'g7';
    G.line(ox,oy,px,py,col,active?2:1);
    G.disc(px,py,3,col);
    const bx=x+5+(w-10)*i/3, bw=(w-10)/3;
    K.region(bx,y+h-30,bw,28,{id:'room.select'+i,cmd:'loss.set',cursor:'finger',
      tip:'Select one direction. Select it again to hear all three.',
      click:()=>C.exec('loss.set',{k,key:'axis',value:r?.axis===i+1?0:i+1})});
    K.label('room.axis'+i,bx,y+h-22,bw,time.name,col,'small','center');
    K.label('room.hz'+i,bx,y+h-10,bw,time.hz,col,'ui','center');
  });
  G.disc(ox,oy,3,'white');
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} k */
function motionView(x,y,w,h,k) {
  const route=M.song.loss?.[k], l=A.loopOf(k);
  const display=Math.min(268,Math.floor(w*.36)), mid=y+h/2, amp=h/2-32;
  const left=x+12, span=display-24;
  G.well(x,y,display,h,'ink');
  K.lossWave(left,mid,span,amp,route,l);
  const hint=['Choose a target','Fade each pass','Move the read head','Print speed drift','Soften the highs',
    A.lossMachine(k).colour,'Bend playback live'][route?.target||0];
  K.elide('motion.hint',left,y+13,span,hint,'white','ui');
  K.elide('motion.clock',left,y+h-13,span,(route?.period??4)>0?'FOLLOWS TEMPO':'FREE CLOCK','amber','small');
  const cols=K.cols(x+display+10,w-display-10,['1fr','1fr'],8), dy=Math.floor(h/3);
  A.lossPanels.motion.forEach((o,i)=>{
    const [px,pw]=cols[i%2], py=y+Math.floor(i/2)*dy, lab=Math.round(pw*.4);
    K.elide('motion.lab'+i,px+2,py+dy/2,lab-4,o.label.toUpperCase(),'ink','ui');
    machineSetting('motion.',k,o,px+lab,py+8,pw-lab,dy-16);
  });
  K.button('motion.restart',cols[1][0],y+2*dy+8,cols[1][1],dy-16,{cmd:'loss.phase',args:{k},label:'RESTART CLOCK'});
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} k */
function optical(x,y,w,h,k) {
  const r=M.song.loss?.[k], l=A.loopOf(k), {fps,frames:count}=A.lossTiming(k);
  const at=l.pos*count;
  const mid=x+Math.floor(w/2), cy=y+Math.floor(h/2), width=1+Math.round((r?.slit??60)/16);
  G.well(x,y,w,h,'ink');
  K.label('film.head',x+6,y+14,w-12,'LOOP '+(k+1)+'    '+fps+' FPS','amber','ui','center');
  // Schematic of a two-track print moving under the fixed reader.
  const top=cy-36;
  G.fill(x+6,top,w-12,72,'g6');
  for(let i=0;i<w-12;i++){
    const u=at*36+i+6-Math.floor(w/2), px=x+6+i;
    if(Math.floor(u+360)%12<7) {
      G.fill(px,top+3,1,6,'ink'); G.fill(px,top+63,1,6,'ink');
    }
    const wobble=Math.round(Math.sin(u*Math.PI/18)*(r?.weave??10)*.025);
    for(let j=0;j<2;j++){
      const a=Math.round(5+3*Math.sin(u*.24+j)*Math.cos(u*.067-j));
      G.fill(px,cy+(j?12:-12)+wobble-a,1,2*a+1,'white');
    }
  }
  G.fill(mid-Math.floor(width/2),top-3,width,78,'amber');
  K.label('film.time',x+5,y+h-14,w-10,l.frames?'FRAME '+(Math.floor(at)%count+1)+' / '+count:'NO FILM','white','ui','center');
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} k */
function turntable(x,y,w,h,k) {
  const r=M.song.loss?.[k], l=A.loopOf(k), rpm=r?.rpm??333;
  const {turn,seconds}=A.lossTiming(k);
  const phase=2*Math.PI*l.pos*seconds/turn;
  const cx=x+Math.round(w*.5), cy=y+Math.round(h*.5), radius=Math.floor((h-48)/2);
  G.well(x,y,w,h,'well');
  K.label('disc.head',x+5,y+12,w-10,'LOOP '+(k+1)+'    '+(rpm===333?'33 1/3':String(rpm/10))+' RPM','amber','ui','center');
  G.disc(cx,cy,radius,'g9');
  const drift=(r?.eccentric??10)*.03, dx=cx+drift*Math.cos(phase), dy=cy+drift*Math.sin(phase);
  for(let i=radius-4; i>radius*.32; i-=3){
    G.disc(dx,dy,i,'g4'); G.disc(dx,dy,i-1,'ink');
  }
  G.disc(dx,dy,radius*.32,'select');
  G.disc(cx,cy,3,'white');
  const angle=phase-Math.PI/2;
  if(r?.scratch) G.line(dx+radius*.36*Math.cos(angle),dy+radius*.36*Math.sin(angle),
    dx+radius*.9*Math.cos(angle),dy+radius*.9*Math.sin(angle),'amber',2);
  G.disc(dx+radius*.22*Math.cos(angle),dy+radius*.22*Math.sin(angle),2,'white');
  const ax=x+w-30, ay=cy-radius*.65;
  G.line(ax,ay,cx+radius*.68,cy,'g10',4);
  G.disc(ax,ay,9,'ink'); G.disc(ax,ay,6,'g8');
  G.fill(cx+radius*.68-5,cy-3,13,7,'white');
  K.label('disc.time',x+4,y+h-13,w-8,r?.scratch && seconds && seconds<turn*.25?'LOOP ENDS BEFORE SCRATCH':'ONE TURN   '+turn.toFixed(3)+' s','white','ui','center');
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} k */
function machineView(x,y,w,h,k) {
  const display=Math.min(268,Math.floor(w*.36)), controls=A.lossControls(k);
  const panel=A.lossMachine(k).panel, room=panel==='room', compact=controls.length>6;
  if(room) space(x,y,display,h,k);
  else if(panel==='disc') turntable(x,y,display,h,k);
  else if(panel==='film') optical(x,y,display,h,k);
  else tapeDeck(x,y,display,h,k);
  const cols=K.cols(x+display+10,w-display-10,['1fr','1fr'],8);
  const dy=Math.floor(h/Math.ceil(controls.length/2));
  controls.forEach((o,i)=>{
    const [px,pw]=cols[i%2], py=y+Math.floor(i/2)*dy;
    const lab=Math.round(pw*.42);
    const dimension=['depth','width','height'].indexOf(o.key);
    if(room && dimension>=0) {
      K.elide('room.delay'+i,px+2,py+dy/2+9,lab-5,A.roomTimes(k)[dimension].delay,'g4','small');
    }
    K.elide('deck.lab'+i,px+2,py+dy/2-(dimension>=0?5:0),lab-4,o.label.toUpperCase(),'ink','ui');
    machineSetting('deck.',k,o,px+lab,py+(compact?2:11),pw-lab,dy-(compact?4:22));
  });
}
/** @param {string} prefix @param {number} k @param {S88AppApi['lossPanels'][string][number]} item
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function machineSetting(prefix,k,item,x,y,w,h) {
  const id=prefix+item.key, binding=C.bind('loss.set',{k,key:item.key});
  if (item.widget==='bar') K.slider(id,x,y,w,h,{...binding,...A.lossOption(k,item),label:'',inside:true});
  else K.pick(id,x,y,w,h,{...binding,label:'',menuW:132});
}
})();
