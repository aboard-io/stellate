// Looplab edits one track insert. Only its processor owns and advances the takes.
(function (W) {
'use strict';
const { h } = W.S88Plain, M = W.S88, A = W.S88App, C = W.S88C;
const text = (key, args) => W.S88L10n.t('looplab-' + key, args);
const decks = [0,1,2,3];
const states = { EMPTY:'empty', ARMED:'wait', REC:'recording', DUB:'dubbing', PLAY:'playing', STOP:'stopped' };
const action = { EMPTY:'take', ARMED:'cancel', REC:'close', DUB:'close', PLAY:'dub', STOP:'play' };
const lock = l => ['REC','ARMED','DUB'].includes(l.state);
const button = (name, run) => h('button', { type:'button', class:'pl-b', 'data-k':'looplab-' + name, onclick:run }, text(name));
const send = (id, args, merge) => C.exec(id, args, merge ? { merge } : {});
const start = () => { M.start(); if (!A.playing()) send('transport.play', {on:true}); };
// A family of curves in each voice. The head travels along the curve in
// recorded time. The contour spacing follows signal level and each completed
// generation bends the whole family a little further from the first one.
function drawing(k, canvas) {
  const ctx = canvas.getContext('2d'), plate = document.createElement('canvas');
  const ink = plate.getContext('2d'), tau = Math.PI * 2;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let last = '', frame = '', drawnAt = 0, width = 0, height = 0, spine = [];
  function point(t, band, drift, amplitude) {
    const a = t * tau, { sin, cos } = Math;
    const bend = drift * .22 * sin(5*a + band*2);
    const u = a + band * .28 + bend, f = .86 + amplitude*.11;
    switch (k) {
      case 0: return [f * (.7*cos(u) + .22*cos(3*a + band)), .62*sin(2*u) + .22*band*cos(a)];
      case 1: return [.67*cos(u) + .23*sin(7*a + band*.62), f * (.63*sin(u) + .19*cos(7*a + band*.62))];
      case 2: return [.78*sin(2*a + band*.64) + bend*.4, f * (.66*cos(3*u) + .16*band)];
      default: {
        const r = .60 + .26*cos(5*u) + band*.12;
        return [f*r*cos(a), r*sin(a)];
      }
    }
  }
  return (pos, l, r) => {
    if (!canvas.clientWidth) return;
    const size = Math.min(720, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    const wear = Math.min(1, Math.log2(1 + (l.generation || 0)) / 6);
    const amplitude = Math.min(1, l.generation ? l.copyPeak || 0 : l.peak || 0);
    const key = [size,wear,Math.round(amplitude*8),r.medium,l.layers].join();
    // Limit the expensive redraws to changes in the material. The head
    // travels at the display rate even between new contour drawings.
    if (key !== last && (!last || performance.now() - drawnAt > 100)) {
      drawnAt = performance.now();
      last = key;
      frame = '';
      width = canvas.width = plate.width = size;
      height = canvas.height = plate.height = Math.round(size * .66);
      const color = getComputedStyle(canvas).getPropertyValue('--ink').trim();
      const px = width / 300;
      const drift = wear * (.75 + (r.medium || 0)*.18);
      ink.lineWidth = px;
      ink.strokeStyle = color;
      ink.globalAlpha = .18;
      for (let x = 0; x < width; x += 12*px)
        for (let y = 0; y < height; y += 12*px) ink.fillRect(x,y,px,px);
      const n = 16 + Math.min(5, l.layers || 0);
      spine = [];
      for (let j = -n; j <= n; j++) {
        const band = j/n;
        ink.globalAlpha = j === 0 ? 1 : .8 - Math.abs(band)*.24;
        ink.lineWidth = px * (j === 0 ? 1.65 : .94);
        ink.strokeStyle = j === 0 ? '#191e1a' : color;
        ink.beginPath();
        for (let i = 0; i <= 240; i++) {
          const [x,y] = point(i/240, band, drift, amplitude);
          const X = width*.5 + x*height*.55, Y = height*(.5+y*.50);
          if (!j) spine.push([X,Y]);
          if (!i || (j && wear && Math.sin(19*i + 5*j) > 1 - .18*wear)) ink.moveTo(X,Y);
          else ink.lineTo(X,Y);
        }
        ink.stroke();
      }
    }
    const at = Math.round(pos*240), active = lock(l) || l.state === 'PLAY';
    const signal = Math.round(Math.min(1, (l.state === 'REC' ? l.inputPeak : l.peak) || 0)*12);
    const next = active && !quiet.matches ? at + '/' + signal : 'still';
    if (next === frame) return;
    frame = next;
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(plate,0,0);
    if (frame === 'still') return;
    const [x,y] = spine[at];
    ctx.beginPath();
    ctx.arc(x,y,(5 + .55*signal)*width/300,0,tau);
    ctx.fillStyle = '#161c18';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = width/160;
    ctx.stroke();
  };
}

const letter = k => 'ABCD'[k];
function picture(ctx,el,choose) {
  const {t,slot} = ctx.host.at;
  const views = decks.map(k => {
    const canvas = h('canvas',{'aria-hidden':'true'}), draw = drawing(k,canvas);
    const state = h('span'), pass = h('span');
    const tile = choose ? h('button',{type:'button',class:'pl-b pl-q ll-deck','data-deck':k,onclick:()=>choose(k)},
      canvas,h('span',null,h('b',null,letter(k)),state,pass)) : h('span',{class:'ll-deck'},canvas);
    el.append(tile);
    return {tile,draw,state,pass};
  });
  const loops = decks.map(()=>({state:'EMPTY'}));
  function update() {
    const x = ctx.x();
    if (!x || x.type !== 'LOOPLAB') return false;
    const row = x.on !== 0 && M.status?.mix?.insertNow?.find(r => r[0] === t && r[1] === slot && r.length === 67);
    for (const k of decks) {
      const j = 51+4*k, code = row?.[j] || 0, peak = (row?.[j+3] || 0)/100;
      const l = loops[k], view = views[k];
      const state = ['EMPTY','REC','PLAY','DUB','STOP','ARMED'][code%10], generation = row?.[j+2] || 0;
      if (view.tile.dataset.state !== state || l.running !== A.playing()) {
        view.tile.dataset.state = state;
        view.state.textContent = text(state === 'PLAY' && !A.playing() ? 'stopped' : states[state]);
      }
      if (generation !== l.generation) view.pass.textContent = text('pass',{n:generation});
      Object.assign(l,{state,generation,peak,inputPeak:peak,copyPeak:peak,undo:code>=10,running:A.playing()});
      view.draw((row?.[j+1] || 0)/1000,l,{medium:x.p[12*k+2]});
    }
    return A.playing();
  }
  el.show = update;
  update();
  if (!choose) W.S88Frames.on(el,update);
  return {loops,update,views};
}

// The same face and controls serve the strip, the map and the studio.
function board(ctx,el,pic,control,status) {
  const front = h('div',{class:'lab-front'}), detail = h('div',{class:'lab-detail'});
  const tabs = h('div',{class:'lab-tabs'}), pane = h('div',{class:'lab-pane'});
  const global = [...decks.map(k=>control(12*k+5)),control('mix')];
  front.append(...global);
  let selected = -1, pending = 0, fields = [], previous = '';
  const {loops,update,views} = picture(ctx,pic,choose);
  const put = (i,v) => ctx.put(selected*12+i,v,'looplab.'+performance.now());
  function choose(k) {
    if (selected === k) return;
    selected = k; pending = 0; previous = '';
    decks.forEach(i=>{
      tabs.children[i].setAttribute('aria-pressed',String(i===k));
      views[i].tile.setAttribute('aria-pressed',String(i===k));
    });
    fields = [2,1,3,4,9,10,6,7].map(i => control(k*12+i));
    pane.replaceChildren(...fields);
    show();
  }
  decks.forEach(k=>tabs.append(h('button',{type:'button',class:'pl-b pl-q',onclick:()=>choose(k)},letter(k))));
  const take = button('take',()=>{
    const l = loops[selected];
    if (l.state === 'PLAY' && !A.playing()) return start();
    put(0,({EMPTY:1,ARMED:0,PLAY:3})[l.state] ?? 2);
    if (l.state !== 'ARMED') start();
    if (l.state === 'EMPTY') status(text('record-tip'));
  });
  const stop = button('stop-one',()=>put(0,4));
  const trigger = i => {
    const p = ctx.full();
    p[12*selected] = 2;
    p[12*selected+i] = +!p[12*selected+i];
    ctx.many(p,'looplab.restore.'+performance.now());
  };
  const restore = button('reset',()=>trigger(8)), undo = button('undo',()=>trigger(11));
  const clear = button('clear',()=>{
    if (pending > performance.now()) { put(0,0); pending = 0; }
    else pending = performance.now()+2600;
    refresh();
  });
  function group(record) {
    const p = ctx.full();
    for (const k of decks) {
      const s = loops[k].state;
      if (record && s === 'EMPTY') p[12*k] = 1;
      if (!record && s !== 'EMPTY') p[12*k] = s === 'ARMED' ? 0 : 4;
    }
    ctx.many(p,'looplab.group.'+performance.now());
    if (record) { start(); status(text('record-tip')); }
  }
  const together = button('together',()=>group(true)), stopAll = button('stop',()=>group(false));
  function presets(at) {
    const apply = clean => {
      const p = ctx.full();
      for (const k of decks) {
        p[12*k+2] = clean ? 0 : [2,4,3,5][k];
        p[12*k+3] = clean ? 40 : [60,35,50,40][k];
        p[12*k+7] = 0;
        p[12*k+9] = clean ? 0 : [5,10,20,10][k];
        p[12*k+10] = clean ? 16 : [16,6,12,8][k];
      }
      ctx.many(p,'looplab.preset.'+performance.now());
      status(text(clean ? 'intro':'palette-tip'));
      show();
    };
    W.S88Plain.menu(at,[{label:text('palette'),go:()=>apply(false)},{label:text('clean'),go:()=>apply(true)}],
      {label:W.S88L10n.t('fxface-preset')});
  }
  tabs.append(take,stop);
  detail.append(tabs,pane,h('div',{class:'lab-tabs'},restore,undo,clear));
  front.append(h('div',{class:'lab-tabs ll-group'},together,stopAll));
  el.append(front,detail);
  function refresh() {
    const running = update(), x = ctx.x();
    if (!x || x.type !== 'LOOPLAB') return false;
    const l = loops[selected], confirm = pending > performance.now();
    const key = [selected,x.on,confirm,running,l.undo,l.generation,...loops.map(v=>v.state)].join();
    if (key !== previous) {
      previous = key;
      const off = x.on === 0;
      take.textContent = text(l.state === 'PLAY' && !running ? 'play' : action[l.state]);
      take.disabled = off;
      stop.disabled = off || !['REC','DUB','PLAY'].includes(l.state);
      undo.disabled = off || !l.undo;
      restore.disabled = off || !l.generation;
      clear.textContent = text(confirm ? 'confirm':'clear');
      clear.disabled = off || l.state === 'EMPTY';
      together.hidden = !loops.some(q=>q.state === 'EMPTY');
      together.disabled = off;
      stopAll.disabled = off || loops.every(q=>q.state === 'EMPTY' || q.state === 'STOP');
      fields[1].inert = l.state !== 'EMPTY';
    }
    return running || confirm;
  }
  function show() {
    for (const c of [...global,...fields]) c.show();
    refresh();
  }
  choose(0);
  status(text('intro'));
  return {show,presets,close:W.S88Frames.on(el,refresh)};
}
W.S88Looplab = {board,picture};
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
  const add = button('add', () => {
    slot = A.insertFree(M.song.tracks[t].inserts);
    send('insert.add', {t,type:'LOOPLAB'});
    paint();
  });
  track.setAttribute('aria-label',text('track'));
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
