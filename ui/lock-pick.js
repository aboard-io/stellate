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
/** @type {Record<string, string>} */
const RH_SUFFIX = { d: 'rh-d', t: 'rh-t', q: 'rh-q' };
/** @type {Record<string, string>} */
const RH_GROUP = { straight: 'rh-straight', swung: 'rh-swung', world: 'rh-world', drums: 'rh-drums', yours: 'rh-yours' };
/** @type {Record<string, string>} */
const RH_ID = {
  own: 'rh-own', hold: 'rh-hold', offbeat: 'rh-offbeat', backbeat: 'rh-backbeat', swing55: 'rh-swing55', swing60: 'rh-swing60',
  swing65: 'rh-swing65', swing70: 'rh-swing70', shuffle: 'rh-shuffle', shuffle16: 'rh-shuffle16', gallop: 'rh-gallop',
  'reverse-gallop': 'rh-reverse-gallop', charleston: 'rh-charleston', 'son-32': 'rh-son-32', 'son-23': 'rh-son-23',
  'rumba-32': 'rh-rumba-32', 'rumba-23': 'rh-rumba-23', tresillo: 'rh-tresillo', cinquillo: 'rh-cinquillo', bossa: 'rh-bossa',
  samba: 'rh-samba', cascara: 'rh-cascara', 'bell-68': 'rh-bell-68', gahu: 'rh-gahu', shiko: 'rh-shiko', soukous: 'rh-soukous',
  dembow: 'rh-dembow', 'boom-bap': 'rh-boom-bap', 'two-step': 'rh-two-step', 'break-kick': 'rh-break-kick',
  'break-snare': 'rh-break-snare', 'half-time': 'rh-half-time', euclid: 'rh-euclid',
};
/** @param {BeatGrid | null} g */
function title(g) {
  if(!g) return msg('rh-hold');
  if(g.name) return g.name;
  if(g.id==='genre')return msg('rh-genre');
  if(g.id==='euclid' && g.n) return msg('rh-euclid')+' \u00b7 '+g.hits.length+'/'+g.n;
  if(g.id.startsWith('1/')) {
    const suffix=g.id.slice(-1), sk=RH_SUFFIX[suffix];
    return sk?g.id.slice(0,-1)+' '+msg(sk):g.id;
  }
  const ik=RH_ID[g.id];
  return g.id==='grid'?String(g.period):ik?msg(ik):g.id;
}
/**
 * @typedef {{
 *   song: () => Song;
 *   track: () => number;
 *   set: (args: object, gesture?: string) => void;
 *   choose: (args: object) => void;
 *   canvas?: boolean;
 *   roll?: boolean;
 *   snap?: HTMLElement;
 * }} RhythmOpts
 * @typedef {{ id?: string; k?: number; n?: number; turn?: number; source?: number; clip?: number; saved?: number; keep?: string }} RhythmArgs
 */
/** @param {Element} at @param {RhythmOpts} o */
function rhythm(at,o) {
  const {S88Plain:P,S88Rhythm:R,S88:M,S88App:A,S88Ops:O}=root,{h}=P;
  const s=o.song(), t=o.track(), tr=s.tracks[t];
  if(!tr) return null;
  const {bar,num,den}=root.S88Piece.metre(s);
  const current=(o.canvas?root.S88Chalk.brush(s,t):root.S88Lock.of(tr).rhythm) ?? (tr.mode===3 ? R.cycle('1/16',bar) : null);
  /** @type {BeatGrid[]} */
  const saved=s.rhythms||[];
  const selected=saved.findIndex(g=>O.equal(g,current));
  // Named copies belong to Yours even when their base id is a preset.
  const preset=selected<0 && current && Object.keys(R.grids).find(group=>
    R.grids[group]?.includes(current.id) && O.equal(R.cycle(current.id,bar),current));
  const groupAtOpen=!current||current.id==='genre'?'straight':preset||'yours';
  const tabs=h('div',{class:'rg-tabs'}), list=h('div',{class:'rg-list'});
  /** @param {string} key @param {unknown} text @param {() => void} go @param {Record<string, string>} [attrs] */
  const btn=(key,text,go,attrs={})=>h('button',{type:'button','data-k':'rh-'+key,onclick:go,...attrs},text);
  /** @type {ReturnType<typeof setTimeout>[]} */
  let timers=[];
  function stop() { timers.forEach(clearTimeout); timers=[]; }
  /** @param {BeatGrid} g */
  function preview(g) {
    stop(); M.start?.();
    const n=tr.mode===3?A.chalk.kick(tr):60, ms=15000/(s.bpm||120);
    for(const {at,weight} of R.beats(g,0,Math.min(64,Math.max(g.period,bar)),128)) {
      timers.push(setTimeout(()=>{
        root.S88C.exec('keys.hear',{t,notes:[n],ms:Math.min(90,ms*.7),vel:Math.min(127,Math.round(90*weight))});
      },at*ms));
    }
  }
  /** @param {unknown} el @returns {el is HTMLInputElement | HTMLSelectElement} */
  const hasValue = el => !!el && typeof el === 'object' && 'value' in el;
  const keep=h('input',{type:'text',maxlength:80,placeholder:msg('rh-keep'),'aria-label':msg('rh-keep')});
  /** @param {RhythmArgs} args */
  const choose=args=>{
    const name=hasValue(keep) ? String(keep.value || '').trim() : '';
    P.closeMenu();
    o.choose({...args,...(name&&args.id!=='hold'?{keep:name}:{})});
  };
  /** @param {BeatGrid} g @param {object} args @param {string} key @param {boolean} on */
  function row(g,args,key,on) {
    const label=title(g);
    // Show one cycle for dense grids, otherwise repeat to fill a bar.
    const repeats=Math.ceil(bar/g.period);
    const span=g.hits.length*repeats>32?g.period:repeats*g.period;
    // Dense captures show activity across the whole phrase. Bound the
    // drawing cost and leave gaps between columns even on a narrow phone.
    const dots=R.beats(g,0,span,33);
    let marks;
    if(dots.length>32) {
      const bins=Array(48).fill(0);
      for(const at of g.hits) bins[Math.min(47,Math.floor(at*48/span))]++;
      const peak=Math.max(...bins);
      marks=bins.map((n,i)=>{
        const height=20*Math.sqrt(n/peak);
        return '<rect x="'+(6+i*6.4)+'" y="'+(12-height/2)+'" width="4" height="'+height+'"/>';
      }).join('');
    } else marks=dots.map(d=>'<circle cx="'+(6+308*d.at/span)+'" cy="12" r="'+(d.weight>1?6:4)+'" opacity="'+(d.weight>1?1:.74)+'"/>').join('');
    const pic=h('span',{'aria-hidden':'true',class:'rg-dots',html:
      '<svg viewBox="0 0 320 24" width="100%" height="24" preserveAspectRatio="none" fill="currentColor">'+
      '<path d="M6 12H314" stroke="currentColor" opacity=".22"/>'+marks+'</svg>'});
    const fit=span%bar<1e-6?msg('rh-bars',{n:span/bar}):msg('rh-repeat',{n:+g.period.toFixed(3)});
    return h('div',{class:'rg-pair'},btn('pick-'+key,[h('span',null,label),h('small',null,fit),pic],()=>choose(args),
      {'aria-pressed':String(on)}),
      btn('hear-'+key,P.icon('play',18),()=>preview(g),{'aria-label':msg('rh-hear',{name:label})}));
  }
  function yours() {
    const custom=h('div'), capture=h('div'), wheel=h('div',{class:'rg-wheel',role:'slider',tabindex:0,'aria-label':msg('rh-turn'),'aria-valuemin':0});
    const euclid=current?.id==='euclid'?current:null;
    let turn=euclid?.turn??0;
    /** @type {[number,number]} */
    let start=[0,0];
    /** @param {HTMLElement} el */
    const readVal=el=>hasValue(el)?String(el.value ?? ''):'';
    /** @param {string} labelId @param {number} value */
    const number=(labelId,value)=>h('input',{type:'number',min:1,max:64,value,'aria-label':msg(labelId),oninput:update});
    const k=number('rh-hits',euclid?.hits.length??3), n=number('rh-slots',euclid?.n??8);
    // Keep a snapshot visible if a capture's source changes, a meter
    // changes, or the wheel is turned away from its committed setting.
    const pinned=h('div');
    const snapshot=current && selected<0 && !preset ? row(current,{id:'current'},'current',true) : null;
    let wheelChosen=false, sourceChosen=false;
    function pin() {
      pinned.replaceChildren(...(snapshot && !wheelChosen && !sourceChosen?[snapshot]:[]));
    }
    function update() {
      const count=Math.max(1,Math.min(64,Math.floor(+readVal(n))));
      turn=((turn%count)+count)%count;
      wheel.style.setProperty('--turn',turn*360/count+'deg');
      wheel.setAttribute('aria-valuenow',String(turn)); wheel.setAttribute('aria-valuemax',String(count-1));
      wheel.textContent=String(turn);
      const args={id:'euclid',k:+readVal(k),n:+readVal(n),turn},g=A.chalk.rhythm(s,args);
      wheelChosen=!!g && selected<0 && O.equal(g,current);
      custom.replaceChildren(g?row(g,args,'euclid',wheelChosen):msg('chalk-bad-rhythm'));
      pin();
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
    if(hasValue(source)) source.value=String(t);
    const clip=h('select',{'aria-label':msg('rh-clip')});
    function showSource() {
      const clipVal=readVal(clip);
      const args={source:+readVal(source),...(clipVal?{clip:+clipVal}:{})}, g=A.chalk.rhythm(s,args);
      sourceChosen=!!g && selected<0 && O.equal(g,current);
      capture.replaceChildren(g?row(g,args,'source',sourceChosen):msg('rh-empty'));
      pin();
    }
    function onSource() {
      clip.replaceChildren(h('option',{value:''},msg('rh-track')),...A.chalk.sources(s,+readVal(source)).map((_c,i)=>
        h('option',{value:i},msg('rh-clip-n',{n:i+1}))));
      showSource();
    }
    source.onchange=onSource;
    for(const el of [k,n,source,clip]) el.onkeydown=e=>{ if(e.key.startsWith('Arrow')) e.stopPropagation(); };
    clip.onchange=showSource; onSource();
    return [pinned,h('div',{class:'rg-fields'},k,msg('rh-in'),n,msg('rh-turn'),wheel),custom,
      h('h4',null,msg('rh-from')),h('div',{class:'rg-fields'},source,clip),capture,
      ...saved.map((g,i)=>row(g,{saved:i},'saved-'+i,i===selected))];
  }
  function page(/** @type {string} */ group) {
    stop();
    /** @param {Element} el @returns {el is HTMLElement} */
    const hasDataset = el => 'dataset' in el;
    for(const b of tabs.children) b.setAttribute('aria-pressed',String(hasDataset(b) && b.dataset.k==='rh-'+group));
    const items=group==='yours'?yours():(R.grids[group]||[]).flatMap(id=>{
      const g=R.cycle(id,bar);
      return g?[row(g,{id},id,group===preset && id===current?.id)]:[];
    });
    if(group==='straight' && tr.mode!==3 && !o.roll) items.unshift(btn('hold',msg('rh-hold'),()=>choose({id:'hold'}),{'aria-pressed':String(!current)}));
    if(o.canvas && group==='straight'){
      const active=current?.id==='genre',turn=active?((current?.turn||0)+1)%64:0;
      if(tr?.mode===3)items.unshift(btn('pads',msg('rh-pads'),()=>choose({id:'hold'})));
      items.unshift(btn('genre',msg(active?'rh-variation':'rh-genre'),()=>choose({id:'genre',turn})),
        h('small',null,msg(tr?.mode===3?'rh-drum-tip':'rh-genre-tip')));
    }
    list.replaceChildren(...items); list.scrollTop=0;
    if(list.isConnected) list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  for(const group of [...Object.keys(R.grids),'yours']) { const gk=RH_GROUP[group]; tabs.append(btn(group,gk?msg(gk):group,()=>page(group))); }
  page(groupAtOpen);
  const snap=o.snap && h('div',{class:'rg-fields'},o.snap,btn('snap-full','100%',()=>o.set({time:100}),{'aria-label':msg('lock-snap')+' 100%'}));
  const box=P.menu(at,[tabs,snap,h('div',{class:'rg-heading'},msg('lock-rhythm')+' · '+num+'/'+den,keep),list],{label:msg('lock-rhythm'),cls:'rg-picker',closed:stop});
  if(box) {
    // Anchor the ledge menu by its bottom so shorter groups shrink toward the button.
    if(snap && box.style.top) {
      const bottom=Math.max(8,innerHeight-box.getBoundingClientRect().bottom);
      box.style.bottom=bottom+'px';
      box.style.maxHeight='min(620px, calc(100dvh - '+(bottom+8)+'px))';
      box.style.top='auto';
    }
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  return box;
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
    onclick:()=>rhythm(grid,{...o,snap:time})});
  const el = h('div', { class: 'lock-row' }, b, pull, grid, time);
  const show = () => {
    const tr = o.song().tracks[o.track()], k = L.of(tr), drum = tr.mode === 3;
    if(o.canvas)k.rhythm=root.S88Chalk.brush(o.song(),o.track());
    b.show(); b.hidden = pull.hidden = drum; pull.classList.toggle('off', k.to === 'free'); pull.sees(k.pull); time.sees(k.time);
    const name=k.rhythm?title(k.rhythm):drum?'1/16':msg('rh-hold'), snap=msg('lock-snap')+' '+k.time+'%';
    grid.title=msg('lock-rhythm')+' · '+name+', '+snap;
    grid.setAttribute('aria-label',grid.title);
    grid.replaceChildren(h('span',null,name.startsWith('1/') && h('span',{class:'rg-label'},msg('lock-rhythm')+' · '),name),h('small',null,snap));
  };
  return { el, show };
}
/** for the note editor's bar (ui/daw-notes.js): the track's lock. Drums have none */
root.S88NoteLock = ctx => ctx.drum ? null : button({ song: () => root.S88.song, track: () => ctx.t, set: a => { ctx.run('track.lock', { ...a, t: ctx.t }); ctx.redraw(); } });
root.S88LockPick = { menu, button, row, rhythm, title };
})(window);
