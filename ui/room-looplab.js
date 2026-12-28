// Looplab shares the four transport loops with Playing. The engine copies
// each generation, even with this page closed. No audio clock lives here.
(function (W) {
'use strict';
const { h } = W.S88Plain, M = W.S88, A = W.S88App, C = W.S88C;
const text = (key, args) => W.S88L10n.t('looplab-' + key, args);
const decks = [0, 1, 2, 3], route = k => M.song.loss?.[k] || {};
const process = [
  { hz: 16000, bits: 10 }, { speed: 375, wear: 60, hiss: 5, wow: 25, dropout: 5 },
  { reflections: 60, damping: 40 }, { contrast: 40, grain: 30, weave: 20, dust: 5 },
  { groove: 40, scratch: 10, eccentric: 20, crackle: 5 },
];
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
function connect(k, merge) {
  if (!route(k).on) send('loss.source', { k }, merge);
}
function adjust(k, key, value, merge) {
  connect(k, merge);
  send('loss.set', { k, key, value }, merge);
}
function machine(k, medium, merge = 'looplab.machine.' + performance.now()) {
  if (medium < 0) {
    if (!route(k).on) return;
    adjust(k, 'copy', 0, merge);
    adjust(k, 'listen', 1, merge);
    return;
  }
  adjust(k, 'medium', medium, merge);
  for (const [key, v] of Object.entries(process[medium])) adjust(k, key, v, merge);
  adjust(k, 'listen', 0, merge);
  adjust(k, 'copy', 2, merge);
}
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
  const say = h('p', { role:'status' }, text('intro'));
  const dry = slider('song', 100, value => send('loss.dry', { value }, 'looplab.dry'));
  const palette = button('palette', () => {
    const merge = 'looplab.palette.' + performance.now();
    decks.forEach(k => {
      machine(k, [1,3,2,4][k], merge);
      adjust(k, 'target', 1, merge);
      adjust(k, 'amount', [5,10,20,10][k], merge);
      adjust(k, 'period', [16,6,12,8][k], merge);
    });
    say.textContent = text('palette-tip');
  });
  palette.title = text('palette-title');
  const together = button('together', () => {
    const free = cards.filter(c => c.available());
    if (free.length < 2) { say.textContent = text('no-source'); return; }
    const merge = 'looplab.arm.' + performance.now();
    for (const c of free) c.prepare(merge);
    if (!A.lossGroup()) { say.textContent = text('no-source'); return; }
    start();
    send('loss.capture', {});
    say.textContent = text('record-tip');
  });
  const stop = button('stop', () => {
    if (M.song.loss?.some(r => r.on)) send('loss.stopAll', {});
    for (const k of decks) if (!route(k).on && C.when('loop.stop', {k})) send('loop.stop', {k});
  });
  const cards = decks.map(k => {
    const loop = () => A.loopOf(k);
    const exec = id => send('loop.' + id, { k });
    const source = select([], v => {
      if (v === 'mic') say.textContent = text('input-tip');
      // A previous track send must not arm a microphone slot during a group capture.
      if (loop().state !== 'EMPTY' || v === 'mic' && route(k).on) prepare('looplab.source.' + performance.now());
      refresh();
    });
    const steps = route(k).length || route(k).inputSteps || 16;
    const lengths = [...new Set([4,8,12,16,24,32,48,64,steps])].sort((a,b) => a-b);
    const length = h('select', null, ...options(lengths.map(n => [n, text('steps',{n})])));
    length.value = String(steps);
    let names = '', prev = '', pending = 0, machineKey = '';
    function sources() {
      const tracks = M.song.tracks, key = tracks.map(t => t.id + '/' + t.name).join('|');
      if (key === names) return;
      names = key;
      const sends = tracks.flatMap((t,i) => t.lossSends?.[k] ? [i] : []);
      const blend = sends.length > 1 || sends.some(i => tracks[i].lossSends[k] !== 100);
      source.replaceChildren(...options([...tracks.map((t,i) => [i, (i+1) + ' · ' + g.nice(t.name)]),
        ...(blend ? [['blend',text('blend')]] : []), ['mic',text('input')]]));
      source.value = !route(k).on && loop().state !== 'EMPTY' ? 'mic' : blend ? 'blend' : String(sends[0] ?? (k % tracks.length));
    }
    function prepare(merge) {
      const value = +length.value;
      if (source.value === 'mic') {
        if (route(k).on) send('loss.source', {k}, merge);
        send('loop.length', {k,value}, merge);
        return;
      }
      if (source.value !== 'blend') M.song.tracks.forEach((t,i) => {
        const level = i === +source.value ? 100 : 0;
        if ((t.lossSends?.[k] || 0) !== level) send('loss.send', {k,t:i,value:level}, merge);
      });
      connect(k, merge);
      if (loop().state === 'EMPTY') send('loss.length', {k,value,tracks:1}, merge);
    }
    const main = button('take', () => {
      const state = loop().state;
      if (state === 'PLAY' && !A.playing()) return start();
      send('loop.pick', {k});
      if (state === 'EMPTY' || state === 'PLAY') prepare('looplab.record.' + performance.now());
      if (state !== 'ARMED') start();
      exec(({EMPTY:'rec',ARMED:'clear',PLAY:'dub'})[state] || 'play');
      say.textContent = text(source.value === 'mic' ? 'input-tip' : 'record-tip');
    });
    const stopOne = button('stop-one', () => exec('stop')), reverse = button('reverse', () => exec('reverse'));
    const undo = button('undo', () => exec('undo'));
    const clear = button('clear', () => {
      if (pending > performance.now()) { exec('clear'); pending = 0; }
      else pending = performance.now() + 2600;
      refresh();
    });
    const level = slider('level', 150, value => send('loop.level',{k,value}));
    const feedback = slider('return', 100, value => send('loop.fade',{k,value}), text('return-tip'));
    const amount = A.lossPanels.motion.find(c => c.key === 'amount');
    const dip = select(amount.values.map((v,i) => [v,amount.options[i]]), value => {
      const merge = 'looplab.dip.' + performance.now();
      adjust(k,'target',+value ? 1 : 0,merge);
      adjust(k,'amount',+value,merge);
    });
    const dipRow = label(text('breathe'),dip,text('pulse-tip'));
    const media = A.lossPanels.machines.find(c => c.key === 'medium');
    const material = select([[-1,text('clean')], ...media.options.map((s,i) => [i,s])], v => {
      machine(k,+v);
      if (+v >= 0) say.textContent = text('tip-' + A.lossMachine(k).panel);
      refresh();
    });
    const hold = button('frozen', () => adjust(k,'copy',route(k).copy === 2 ? 0 : 2));
    const reset = button('reset', () => {
      adjust(k,'copy',0);
      send('loss.reset',{k});
    });
    const settings = h('div',{class:'ll-settings'});
    const details = h('details', null, h('summary',null,text('settings')),settings);
    const meter = h('div',{class:'ll-meter'}), state = h('b'), pass = h('span');
    const canvas = h('canvas', {'aria-hidden':'true'});
    const draw = drawing(k,canvas);
    const display = h('div',{class:'ll-display'},canvas,meter,h('div',null,state,pass));
    const box = h('section',{class:'ll-deck','data-deck':k,'aria-label':text('title')+' '+(k+1)},
      h('header',null,h('strong',null,'0'+(k+1)),source),display,
      h('div',{class:'ll-row'},main,stopOne),label(text('length'),length),level.el,feedback.el,
      h('hr'),label(text('machine'),material),dipRow,h('div',{class:'ll-row'},hold,reset),details,
      h('footer',null,reverse,undo,clear));
    source.setAttribute('aria-label',text('track'));
    function refresh() {
      sources();
      const l = loop(), r = route(k), active = !!r.on, has = !!l.frames;
      const pos = Math.min(1, Math.max(0, A.loopProgress(k) || 0));
      draw(pos,l,r);
      meter.style.transform = 'scaleX('+pos+')';
      const key = [source.value,l.state,l.pend,l.generation,l.passFull,l.rev,l.undo,l.level,l.fade,JSON.stringify(r),pending > performance.now(),has,A.playing()].join();
      if (key === prev) return;
      prev = key;
      box.dataset.state = l.state;
      state.textContent = text(states[l.state] || 'empty');
      pass.textContent = l.passFull ? text('full') : text('pass',{n:l.generation || 0});
      const paused = l.state === 'PLAY' && !A.playing();
      if (paused) state.textContent = text('stopped');
      main.textContent = text(paused ? 'play' : action[l.state]);
      stopOne.disabled = !C.when('loop.stop',{k});
      source.disabled = lock(l);
      length.disabled = l.state !== 'EMPTY';
      if (length.disabled && l.steps) {
        if (![...length.options].some(o => +o.value === l.steps)) length.append(...options([[l.steps,text('steps',{n:l.steps})]]));
        length.value = String(l.steps);
      }
      reverse.disabled = !C.when('loop.reverse',{k});
      reverse.setAttribute('aria-pressed',String(!!l.rev));
      undo.disabled = !l.undo;
      clear.disabled = l.state === 'EMPTY';
      clear.textContent = text(pending > performance.now() ? 'confirm' : 'clear');
      level.set(l.level ?? 100);
      feedback.set(l.fade ?? 100);
      const clean = !active || (!r.copy && (r.listen === 1 || r.medium == null));
      material.value = clean ? '-1' : String(r.medium || 0);
      material.disabled = !active && lock(l) || source.value === 'mic' && !has;
      hold.disabled = clean || !!l.passFull;
      hold.textContent = text(r.copy === 2 ? 'frozen' : 'age');
      reset.disabled = !C.when('loss.reset',{k});
      dip.disabled = clean;
      dip.value = r.target === 1 ? String(r.amount ?? 40) : '0';
      details.hidden = clean;
      const panel = A.lossMachine(k).panel;
      if (machineKey !== panel) {
        machineKey = panel;
        const controls = [A.lossPanels.machines.find(c => c.key === 'listen'), ...A.lossControls(k), ...A.lossPanels.motion];
        settings.replaceChildren(...controls.map(c => {
          const picker = select(c.values.map((v,i) => [v,c.options[i]]), v => adjust(k,c.key,+v));
          picker.dataset.key = c.key;
          picker.dataset.initial = c.initial;
          return label(c.key === 'target' ? text('pulse') : c.label,picker,c.key === 'target' ? text('pulse-tip') : c.tip);
        }));
      }
      for (const item of settings.querySelectorAll('select')) item.value = String(r[item.dataset.key] ?? item.dataset.initial);
    }
    const mic = () => source.value === 'mic';
    return {box, refresh, prepare, mic, available:() => loop().state === 'EMPTY' && !mic()};
  });
  const page = h('div',{class:'ll-lab'},h('div',{class:'ll-bar'},h('h2',null,text('title')),palette,together,stop,dry.el),say,
    h('div',{class:'ll-decks'},...cards.map(c => c.box)));
  el.replaceChildren(page);
  const paint = () => {
    cards.forEach(c => c.refresh());
    palette.disabled = decks.some(k => lock(A.loopOf(k)) || cards[k].mic() && !A.loopOf(k).frames);
    dry.input.disabled = !M.song.loss?.some(r => r.on);
    dry.set(M.song.lossDry ?? 100);
  };
  paint();
  const close = W.S88Frames.on(page, () => { paint(); return A.playing() || decks.some(k => lock(A.loopOf(k))); });
  return { paint, close };
};
})(window);
