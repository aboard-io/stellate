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
function label(name, control, tip) {
  control.setAttribute('aria-label', name);
  return h('label', { title:tip || '' }, h('span', null, name), control);
}
const options = list => list.map(([v, name]) => h('option', { value:String(v) }, name));
const select = (list, change) => h('select', { onchange:e => change(e.target.value) }, ...options(list));
function slider(name, max, change, tip) {
  const out = h('output'), input = h('input', { type:'range', min:0, max, step:1, oninput:() => change(+input.value) });
  const el = label(text(name), input, tip);
  el.append(out);
  return { el, set(v) { if (+input.value !== v) input.value = String(v); out.textContent = v + '%'; }, input };
}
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

W.S88Rooms.made.looplab = (el, g) => {
  let t = g.U.t, slot = A.U.mix.slot, choices = '';
  const at = () => ({ t, slot });
  const insert = () => M.song.tracks[t]?.inserts?.[slot];
  const enabled = () => insert()?.type === 'LOOPLAB' && insert().on !== 0;
  const say = h('p', {role:'status'}, text('intro'));
  const track = select([], v => {
    [t,slot] = v.split('/').map(Number);
    say.textContent = text('intro');
    paint();
  });
  const add = button('add', () => {
    slot = A.insertFree(M.song.tracks[t].inserts);
    send('insert.add', {t,type:'LOOPLAB'});
    paint();
  });
  const power = button('enable', () => send('insert.bypass',at()));
  const wet = slider('wet',100,value => send('insert.mix',{...at(),value},'looplab.mix.'+t+'.'+slot));
  function set(k,i,value,merge) {
    if (enabled()) send('insert.param',{...at(),k:k*12+i,value},merge);
  }
  const palette = button('palette', () => {
    const merge = 'looplab.palette.' + performance.now();
    decks.forEach(k => {
      set(k,2,[2,4,3,5][k],merge);
      set(k,3,[60,35,50,40][k],merge);
      set(k,9,[5,10,20,10][k],merge);
      set(k,10,[16,6,12,8][k],merge);
    });
    say.textContent = text('palette-tip');
  });
  palette.title = text('palette-title');
  const together = button('together', () => {
    const merge = 'looplab.arm.' + performance.now();
    for (const c of cards) if (c.state === 'EMPTY') set(c.k,0,1,merge);
    start();
    say.textContent = text('record-tip');
  });
  const stop = button('stop', () => {
    const merge = 'looplab.stop.' + performance.now();
    for (const c of cards) if (c.state !== 'EMPTY') set(c.k,0,c.state === 'ARMED' ? 0 : 4,merge);
  });
  const media = A.lossPanels.machines.find(c => c.key === 'medium');
  const defaults = M.insert({type:'LOOPLAB'});
  const cards = decks.map(k => {
    let p, pending = 0, owner = '', last = '';
    const card = { k, state:'EMPTY', refresh, box:null };
    const material = select([[0,text('clean')],...media.options.map((s,i) => [i+1,s])], v => {
      set(k,2,+v);
      say.textContent = text(['intro','tip-digital','tip-tape','tip-room','tip-film','tip-disc'][+v]);
    });
    material.setAttribute('aria-label',text('machine'));
    const timing = i => select([1,2,4,6,8,12,16,24,32,48,64].map(n => [n,text('steps',{n})]),v => set(k,i,+v));
    const length = timing(1), period = timing(10);
    const main = button('take', () => {
      if (card.state === 'PLAY' && !A.playing()) return start();
      set(k,0,({EMPTY:1,ARMED:0,PLAY:3})[card.state] ?? 2);
      if (card.state !== 'ARMED') start();
      say.textContent = text('record-tip');
    });
    const stopOne = button('stop-one', () => set(k,0,4));
    const toggle = (key,i) => button(key, () => set(k,i,+!p[i]));
    const reverse = toggle('reverse',6), hold = toggle('frozen',7);
    const trigger = i => {
      const merge = 'looplab.restore.'+performance.now();
      set(k,0,2,merge);
      set(k,i,+!p[i],merge);
    };
    const reset = button('reset', () => trigger(8)), undo = button('undo', () => trigger(11));
    const clear = button('clear', () => {
      if (pending > performance.now()) { set(k,0,0); pending = 0; }
      else pending = performance.now()+2600;
      paint();
    });
    const range = (key,i,max=100,tip) => slider(key,max,v => set(k,i,v,['looplab',t,slot,k,i].join('.')),tip);
    const level = range('level',5,150), feedback = range('return',4,100,text('return-tip'));
    const wear = range('wear',3), dip = range('breathe',9,100,text('pulse-tip'));
    const meter = h('div',{class:'ll-meter'}), state = h('b'), pass = h('span');
    const canvas = h('canvas', {'aria-hidden':'true'}), draw = drawing(k,canvas);
    card.box = h('fieldset',{class:'ll-deck','data-deck':k,'aria-label':text('title')+' '+(k+1)},
      h('header',null,h('strong',null,'0'+(k+1)),material),
      h('div',{class:'ll-display'},canvas,meter,h('div',null,state,pass)),
      h('div',{class:'ll-row'},main,stopOne),label(text('length'),length),level.el,feedback.el,
      h('hr'),wear.el,dip.el,label(text('period'),period),h('div',{class:'ll-row'},hold,reset),
      h('footer',null,reverse,undo,clear));
    function refresh(x,row,max) {
      if (owner !== track.value) { owner = track.value; pending = 0; }
      p = x.p.slice(k*12,k*12+12);
      const j = 51+k*4, code = row?.[j] || 0, peak = (row?.[j+3] || 0)/100;
      const generation = row?.[j+2] || 0;
      card.state = ['EMPTY','REC','PLAY','DUB','STOP','ARMED'][code%10];
      const l = {state:card.state,generation,peak,inputPeak:peak,copyPeak:peak};
      draw((row?.[j+1] || 0)/1000,l,{medium:p[2]});
      meter.style.transform = 'scaleX('+Math.min(1,peak)+')';
      const confirm = pending > performance.now();
      const key = [code,generation,p,confirm,A.playing(),max,enabled()].join();
      if (key === last) return;
      last = key;
      card.box.disabled = !enabled();
      card.box.dataset.state = l.state;
      const paused = l.state === 'PLAY' && !A.playing();
      state.textContent = text(paused ? 'stopped' : states[l.state]);
      pass.textContent = text('pass',{n:generation});
      main.textContent = text(paused ? 'play' : action[l.state]);
      clear.textContent = text(confirm ? 'confirm' : 'clear');
      clear.disabled = l.state === 'EMPTY';
      stopOne.disabled = !['PLAY','DUB','REC'].includes(l.state);
      undo.disabled = code < 10;
      reset.disabled = !generation;
      length.disabled = l.state !== 'EMPTY';
      for (const o of length.options) o.disabled = +o.value > max;
      length.value = String(p[1]);
      material.value = String(p[2]);
      level.set(p[5]); feedback.set(p[4]); wear.set(p[3]); dip.set(p[9]);
      period.value = String(p[10]);
      period.disabled = !p[9] || !p[2];
      wear.input.disabled = dip.input.disabled = hold.disabled = !p[2];
      hold.setAttribute('aria-pressed',String(!!p[7]));
      reverse.setAttribute('aria-pressed',String(!!p[6]));
    }
    return card;
  });
  const page = h('div',{class:'ll-lab'},h('div',{class:'ll-bar'},h('h2',null,text('title')),
    label(text('track'),track),add,power,palette,together,stop,wet.el),say,
    h('div',{class:'ll-decks'},...cards.map(c => c.box)));
  el.replaceChildren(page);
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
    power.hidden = slot < 0 || enabled();
    const x = insert() || defaults;
    const row = enabled() && M.status?.mix?.insertNow?.find(r => r[0] === t && r[1] === slot && r.length === 67);
    const max = Math.floor(384000*M.song.bpm/(15*(M.sampleRate() || 48000)));
    cards.forEach(c => c.refresh(x,row,max));
    palette.disabled = wet.input.disabled = !enabled();
    together.disabled = !enabled() || !cards.some(c => c.state === 'EMPTY');
    stop.disabled = !enabled() || cards.every(c => ['STOP','EMPTY'].includes(c.state));
    wet.set(x.mix);
  }
  paint();
  const close = W.S88Frames.on(page, () => { paint(); return A.playing(); });
  return { paint, close };
};
})(window);
