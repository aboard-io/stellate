// The lock as a page shows it: which lines a pitch is drawn to and how strongly, and the same for time. One component, for the
// sheet of the Handwriting room and for the note editor (ui/os/app/lock.js has the choices, ui/os/doc/lock.js what they do).
//   S88LockPick.menu(at, { song, t, set, on })       the choices, in groups, under a button
//   S88LockPick.row({ song, track, set })            { el, show }: Lock, Pull, Grid and Snap in one row
// set(args, gesture) runs track.lock with them.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
// Keep one popup open while browsing, turning the wheel or auditioning.
// Only a choice touches the song. The preview uses the track in hand.
function title(g) {
  if(!g) return msg('rh-hold');
  if(g.name) return g.name;
  if(g.id.startsWith('1/')) {
    const suffix=g.id.at(-1);
    return /[dtq]/.test(suffix)?g.id.slice(0,-1)+' '+msg('rh-'+suffix):g.id;
  }
  return g.id==='grid'?String(g.period):msg('rh-'+g.id);
}
function rhythm(at,o) {
  const {S88Plain:P,S88Rhythm:R,S88:M,S88App:A}=root,{h}=P;
  const s=o.song(), t=o.track(), tr=s.tracks[t], current=root.S88Lock.of(tr).rhythm;
  const {bar,num,den}=root.S88Piece.metre(s);
  const tabs=h('div',{class:'rg-tabs'}), list=h('div',{class:'rg-list'});
  const btn=(key,text,go,attrs={})=>h('button',{type:'button','data-k':'rh-'+key,onclick:go,...attrs},text);
  let timers=[];
  function stop() { timers.forEach(clearTimeout); timers=[]; }
  function preview(g) {
    stop(); M.start?.();
    const n=tr.mode===3?A.chalk.kick(tr):60, ms=15000/(s.bpm||120);
    for(const {at,weight} of R.beats(g,0,Math.min(64,Math.max(g.period,bar)),128)) {
      timers.push(setTimeout(()=>{
        M.noteOn(t,n,Math.min(127,Math.round(90*weight)));
        setTimeout(()=>M.noteOff(t,n),Math.min(90,ms*.7));
      },at*ms));
    }
  }
  const keep=h('input',{type:'text',maxlength:80,placeholder:msg('rh-keep'),'aria-label':msg('rh-keep')});
  const choose=args=>{
    const name=keep.value.trim();
    P.closeMenu();
    o.choose({...args,...(name&&args.id!=='hold'?{keep:name}:{})});
  };
  function row(g,args,label=title(g)) {
    const span=Math.max(g.period,Math.ceil(bar/g.period)*g.period);
    const dots=R.beats(g,0,span,4096);
    const pic=h('span',{'aria-hidden':'true',class:'rg-dots',html:
      '<svg viewBox="0 0 320 24" width="100%" height="24" preserveAspectRatio="none">'+
      '<path d="M6 12H314" stroke="currentColor" opacity=".22"/>'+
      dots.map(d=>'<circle cx="'+(6+308*d.at/span)+'" cy="12" r="'+(d.weight>1?6:4)+'" fill="currentColor" opacity="'+(d.weight>1?1:.74)+'"/>').join('')+'</svg>'});
    const fit=span%bar<1e-6?msg('rh-bars',{n:span/bar}):msg('rh-repeat',{n:+g.period.toFixed(3)});
    return h('div',{class:'rg-pair'},btn('pick-'+g.id,[h('span',null,label),h('small',null,fit),pic],()=>choose(args),
      {'aria-pressed':String(!!current && root.S88Ops.equal(g,current))}),
      btn('hear-'+g.id,P.icon('play',18),()=>preview(g),{'aria-label':msg('rh-hear',{name:label})}));
  }
  function yours() {
    const custom=h('div'), capture=h('div'), wheel=h('div',{class:'rg-wheel',role:'slider',tabindex:0,'aria-label':msg('rh-turn'),'aria-valuemin':0});
    let turn=0,start;
    const number=(name,value)=>h('input',{type:'number',min:1,max:64,value,'aria-label':msg('rh-'+name),oninput:update});
    const k=number('hits',3), n=number('slots',8);
    function update() {
      const count=Math.max(1,Math.min(64,Math.floor(+n.value)));
      turn=((turn%count)+count)%count;
      wheel.style.setProperty('--turn',turn*360/count+'deg');
      wheel.setAttribute('aria-valuenow',turn); wheel.setAttribute('aria-valuemax',count-1);
      wheel.textContent=turn;
      const args={id:'euclid',k:+k.value,n:+n.value,turn},g=A.chalk.rhythm(s,args);
      custom.replaceChildren(g?row(g,args,msg('rh-euclid')+' · '+args.k+'/'+args.n):msg('chalk-bad-rhythm'));
    }
    wheel.onpointerdown=e=>{wheel.setPointerCapture(e.pointerId); start=[e.clientX-e.clientY,turn];};
    wheel.onpointermove=e=>{
      if(!wheel.hasPointerCapture(e.pointerId)) return;
      turn=start[1]+Math.round((e.clientX-e.clientY-start[0])/8); update();
    };
    wheel.onkeydown=e=>{
      if(e.key.startsWith('Arrow')) { e.stopPropagation(); e.preventDefault(); turn+=['ArrowLeft','ArrowDown'].includes(e.key)?-1:1; update(); }
    };
    update();
    const source=h('select',{'aria-label':msg('rh-from')},s.tracks.map((q,i)=>h('option',{value:i,selected:i===t},q.name)));
    source.value=String(t);
    const clip=h('select',{'aria-label':msg('rh-clip')});
    function showSource() {
      const args={source:+source.value,...(clip.value?{clip:+clip.value}:{})}, g=A.chalk.rhythm(s,args);
      capture.replaceChildren(g?row(g,args):msg('rh-empty'));
    }
    source.onchange=()=>{
      clip.replaceChildren(h('option',{value:''},msg('rh-track')),...A.chalk.sources(s,+source.value).map((c,i)=>
        h('option',{value:i},msg('rh-clip-n',{n:i+1}))));
      showSource();
    };
    for(const el of [k,n,source,clip]) el.onkeydown=e=>{ if(e.key.startsWith('Arrow')) e.stopPropagation(); };
    clip.onchange=showSource; source.onchange();
    return [h('div',{class:'rg-fields'},k,msg('rh-in'),n,msg('rh-turn'),wheel),custom,
      h('h4',null,msg('rh-from')),h('div',{class:'rg-fields'},source,clip),capture,
      ...(s.rhythms||[]).map((g,saved)=>row(g,{saved}))];
  }
  function page(group) {
    stop();
    for(const b of tabs.children) b.setAttribute('aria-pressed',String(b.dataset.k==='rh-'+group));
    const items=group==='yours'?yours():R.grids[group].map(id=>row(R.cycle(id,bar),{id}));
    if(group==='straight' && tr.mode!==3 && !o.roll) items.unshift(btn('hold',msg('rh-hold'),()=>choose({id:'hold'})));
    list.replaceChildren(...items); list.scrollTop=0;
  }
  for(const group of [...Object.keys(R.grids),'yours']) tabs.append(btn(group,msg('rh-'+group),()=>page(group)));
  page(Object.keys(R.grids).find(group=>R.grids[group].includes(current?.id))||'straight');
  return P.menu(at,[tabs,h('div',{class:'rg-heading'},msg('lock-rhythm')+' · '+num+'/'+den,keep),list],{label:msg('lock-rhythm'),cls:'rg-picker',closed:stop});
}
const said = o => { const s = o.song(), t = o.track(), k = root.S88Lock.of(s.tracks[t]); return root.S88App.lock.nameOf(s, k); };
/** the choices: the song's own first, then a list for each kind and part of the world, which opens in its place */
function menu(at, o, open) {
  const { S88Plain: P, S88App: A, S88Lock: L } = root, s = o.song(), k = L.of(s.tracks[o.track()]), groups = A.lock.choices(s);
  const has = groups.find(g => g.list.some(q => q.to === k.to))?.id, now = open ?? null;
  const item = q => ({ label: q.label, on: q.to === k.to, go: () => o.set({ to: q.to }) });
  if (now) {
    const g = groups.find(x => x.id === now);
    const box = P.menu(at, [{ label: msg('library-back'), go: () => menu(at, o) }, { head: g.name }, ...g.list.map(item)], { label: g.name });
    [...box.querySelectorAll('[role=menuitemradio]')].forEach((b, i) => { b.title = g.list[i].about || ''; });
    return box;
  }
  const [own, ...rest] = groups, box = P.menu(at, [...own.list.map(item), '-', ...rest.map(g => ({ label: g.name, sub: true, go: () => menu(at, o, g.id) })), { label: msg('lock-type') + '…', go: () => typing(at, o) }], { label: msg('lock-title') });
  [...box.querySelectorAll('[role=menuitemradio]')].forEach((b, i) => { b.title = own.list[i].about || ''; });
  // (the scales and tunings of the world come after the page: the list has them as soon as they do)
  if (!root.S88World.all('scale').length) A.worldReady().then(() => { if (box.isConnected && root.S88World.all('scale').length) menu(at, o); });
  return box;
}
/** lines typed as a tuning, for this track's notes only */
function typing(at, o) {
  const { S88Plain: P, S88Lock: L, S88C: C } = root, k = L.of(o.song().tracks[o.track()]), now = k.steps?.length ? { name: k.name || 'OWN', scale: k.steps.slice(1).concat(k.period || 1200), root: 60 } : null;
  P.menu(at, [root.S88TuningUi.line({ where: 'lock', now, put: text => o.write ? o.write(text) : C.exec('tuning.write', { text, where: 'lock' }, { at: { track: o.track() } }), done: () => { P.closeMenu?.(); if (o.shown) o.shown(); } })], { label: msg('lock-type') });
  requestAnimationFrame(() => root.document.querySelector('.tu-type')?.focus());
}
function button(o) {
  const { S88Plain: P } = root, { h } = P, b = h('button', { type: 'button', class: 'pl-b lock-b', 'data-k': 'lock', 'aria-haspopup': 'menu', title: msg('lock-set-tip'), onclick: () => menu(b, o) }, h('small', null, msg('lock-title')), h('span'), P.icon('down', 12));
  b.show = () => { const n = said(o); b.children[1].textContent = n; b.setAttribute('aria-label', msg('lock-title') + ', ' + n); };
  b.show();
  return b;
}
function row(o) {
  const { S88Plain: P, S88Lock: L } = root, { h } = P, b = button(o);
  const range = (id, key, label, about) => P.range({ id, label, about, min: 0, max: 100, def: key === 'pull' ? 100 : 0, format: v => v + '%', set: (v, g) => o.set({ [key]: v }, key + g) });
  const pull = range('lock-pull', 'pull', msg('lock-pull'), msg('lock-pull-about')), time = range('lock-time', 'time', msg('lock-snap'), msg('lock-time-about'));
  const grid = h('button',{type:'button',class:'pl-b rg-choice','data-k':'lock-grid','aria-haspopup':'menu',
    onclick:()=>rhythm(o.anchor?.()||grid,o)});
  const el = h('div', { class: 'lock-row' }, b, pull, grid, time);
  const show = () => {
    const tr = o.song().tracks[o.track()], k = L.of(tr), drum = tr.mode === 3;
    b.show(); b.hidden = pull.hidden = drum; pull.classList.toggle('off', k.to === 'free'); pull.sees(k.pull); time.sees(k.time);
    grid.textContent=msg('lock-rhythm')+' · '+(k.rhythm?title(k.rhythm):drum?'1/16':msg('rh-hold'));
    grid.title=grid.textContent;
  };
  return { el, show };
}
/** for the note editor's bar (ui/daw-notes.js): the track's lock. Drums have none */
root.S88NoteLock = ctx => ctx.drum ? null : button({ song: () => root.S88.song, track: () => ctx.t, set: a => { ctx.run('track.lock', { ...a, t: ctx.t }); ctx.redraw(); } });
root.S88LockPick = { menu, button, row, rhythm, title };
})(window);
