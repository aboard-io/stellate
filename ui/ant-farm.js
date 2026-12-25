(function (root) {
'use strict';
const msg = root.S88L10n.t;

function describe(r, track, name, pitch) {
  if (!r) return msg('ants-empty');
  const notes = r.notes.map(q => msg('ants-entry', { step:q.s+1, pitch:pitch(q.n) }));
  const lines = [msg('ants-account', { seed:r.seed, track, name, notes:notes.join(', ') })];
  r.phrases.forEach(({ id, pass }, i) => {
    if (pass > 1) lines.push(msg('ants-return', { from:id*r.span+1, to:i*r.span+1 }));
  });
  const list = steps => steps.slice().sort((a,b) => a-b).map(s => s+1).join(', ');
  if (r.buried.length) lines.push(msg('ants-rests', { steps:list(r.buried) }));
  if (r.cuts.length) lines.push(msg('ants-cuts', { steps:list(r.cuts) }));
  return lines.join(' ');
}

function minutes(r, step) {
  if (!r) return msg('ants-idle');
  if (r.notes.every(q => q.n === r.notes[0].n)) return msg('ants-local');
  const i = Math.floor(step/r.span);
  const pass = r.phrases[i]?.pass;
  if (pass > 1) return msg(pass === 2 ? 'ants-agree' : 'ants-third');
  const here = s => Math.floor(s/r.span) === i;
  if (r.preset === 'tea' && r.buried.filter(here).length > 1) return msg('ants-teatime');
  if (r.phrases.some(q => q.id === i && q.pass > 1)) return msg('ants-vote');
  if (r.cuts.some(here)) return msg('ants-cut');
  if (r.buried.some(here)) return msg('ants-buried');
  return msg(r.chord ? 'ants-chord' : 'ants-vote');
}

// The carrier leaves the last attack and reaches the next on its own step.
function position(r, step) {
  const notes = r.notes;
  const last = notes.findLastIndex(q => q.s <= step);
  const index = last < 0 ? notes.length-1 : last;
  const next = notes[(index+1)%notes.length];
  const start = notes[index].s - (last < 0 ? r.len : 0);
  const end = next.s + (next.s <= start ? r.len : 0);
  return { index, next, progress:(step-start)/(end-start), lit:step < start+notes[index].l };
}

let page;
function stop() {
  if (!page) return;
  cancelAnimationFrame(page.frame);
  root.S88Plain.closeMenu();
  root.S88App.ants.listen();
  page = null;
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88:M, S88App:A, S88C:C, S88Plain:P } = root;
  const { h } = P, ants = A.ants;
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const tracks = () => M.song.tracks;
  const scene = () => {
    if (A.playing()) return M.song.scenes[A.playingScene()];
    const k = A.U.arrange.at ?? 0;
    return root.S88Edits.sceneOf(M.song,k);
  };
  const best = k => {
    const tr = tracks()[k];
    return [scene()?.pats[k], tr.cur, ...tr.patterns.keys()].find(p => ants.usable(tr,p));
  };
  const chosen = host?.selectedTrack?.() ?? C.ctx().t;
  const order = [chosen, ...tracks().keys()].filter(k => tracks()[k]);
  let t = order.find(k => !A.trackListen(M.song,tracks()[k]).silent
    && ants.usable(tracks()[k],scene()?.pats[k])) ?? order.find(k => best(k) != null) ?? 0;
  let p = best(t) ?? 0;
  const track = () => tracks()[t];
  const pattern = () => track()?.patterns[p];
  const picture = h('div', { class:'af-print', 'aria-hidden':'true' });
  const speech = h('div', { class:'af-speech' });
  const status = h('div', { class:'af-read', role:'status', 'aria-atomic':'true' });
  const account = h('div', { class:'af-read', id:'af-account' });
  const write = (el, s) => { if (el.textContent !== s) el.textContent = s; };
  const button = (id, onclick, label = msg('ants-'+id)) =>
    h('button', { type:'button', class:'pl-b', 'data-k':id, onclick }, label);
  function picker(id, items) {
    const label = h('span');
    const title = msg('ants-'+id+'-help');
    const b = button(id, () => {
      P.menu(b, items().map(item => ({
        ...item, go() { item.go(); b.focus(); },
      })), { label:title });
    }, [label,P.icon('down',14)]);
    b.setAttribute('aria-haspopup','menu');
    b.title = title;
    return b;
  }

  let route, source, signature, art, kept, before = false, width, height;
  let remark = '', until = 0;
  function aside(line) {
    remark = msg(line);
    until = performance.now()+2300;
    write(status,remark);
  }
  function refresh() {
    source = pattern();
    const { seed, preset } = ants.settings(M.song);
    signature = [seed,preset,M.song.key,M.song.scale].join('/');
    if (source !== kept) {
      kept = null;
      route = ants.usable(track(),p) ? ants.plan(source,M.song) : null;
    }
    ants.listen(t,p,source,before || kept ? null : route);
    art = null;
    box.dataset.track = t;
    box.dataset.pattern = p;
    box.dataset.seed = seed;
    box.dataset.mode = kept ? 'kept' : before ? 'original' : 'plan';
    box.setAttribute('aria-label',msg('ants-track', { track:track().name }));
    write(on.firstChild,msg('ants-on',{ track:track().name }));
    write(which.firstChild,msg('ants-pattern',{ name:source?.name || '' }));
    write(policy.firstChild,msg('ants-'+preset));
    write(compare,msg(before ? 'ants-listen' : 'ants-original'));
    write(number,msg('ants-seed',{ seed }));
    write(account,describe(route,track().name,source?.name,M.noteName));
    write(status,before ? msg('ants-before') : !route ? msg('ants-empty')
      : msg('ants-track',{ track:track().name })+' '+number.textContent);
    compare.disabled = !route || !!kept;
    keep.disabled = !route || !!kept || before;
    redraw.disabled = policy.disabled = !route;
    which.disabled = !track().patterns.some((_,i) => ants.usable(track(),i));
    until = 0;
  }
  function move(k,i) {
    t = k;
    p = i;
    kept = null;
    before = false;
    refresh();
  }
  function revise(args) {
    if (C.exec('ants.plan',args) === false) return;
    move(t,p);
    aside('ants-redraw');
  }
  const on = picker('on',() => tracks().map((tr,k) => ({
    label:tr.name, on:k === t, off:best(k) == null, go:() => move(k,best(k)),
  })));
  const which = picker('pattern',() => track().patterns.map((pat,i) => ({
    label:pat.name, on:i === p, off:!ants.usable(track(),i), go:() => move(t,i),
  })));
  const policy = picker('policy',() => ants.policies.map(preset => ({
    label:msg('ants-'+preset), on:ants.settings(M.song).preset === preset,
    go:() => revise({ preset }),
  })));
  const compare = button('original',() => { before = !before; refresh(); });
  compare.title = msg('ants-compare');
  const keep = button('keep',() => {
    if (C.exec('ants.keep',{ t,p }) === false) {
      write(status,C.whyNot('ants.keep',{ t,p }));
      return;
    }
    kept = pattern();
    refresh();
    aside('ants-kept');
    redraw.focus({ preventScroll:true });
  });
  keep.title = msg('ants-keep-help');
  const redraw = h('button', {
    type:'button', class:'af-plan', title:msg('ants-plan-help'),
    'aria-description':msg('ants-plan-help'), onclick:() => revise({}),
  },msg('ants-plan'));
  const number = h('span', { class:'af-number' });
  const extra = h('div', { class:'af-extra', id:'af-extra' }, which,policy,number);
  const more = button('more',() => {
    more.setAttribute('aria-expanded',String(extra.classList.toggle('open')));
  },[msg('ants-more'),P.icon('down',14)]);
  more.setAttribute('aria-controls','af-extra');
  more.setAttribute('aria-expanded','false');
  const stage = h('div', { class:'af-stage' },picture,speech,redraw,status,account);
  const box = h('section', { class:'pl af', 'aria-describedby':'af-account' },
    h('div', { class:'af-bar' },on,compare,keep,more,extra),stage);
  el.replaceChildren(box);

  function place(el, { x,y,w,h }) {
    el.style.left = x+'px';
    el.style.top = y+'px';
    el.style.width = w+'px';
    if (h) el.style.height = h+'px';
  }
  let path, light, lastStep, then, lastPhrase, label, written, lastLine = 0;
  function print() {
    art = root.S88AntArt.drawing(width,height,route,M.noteName);
    picture.innerHTML = art.svg;
    place(redraw,art.place.button);
    place(speech,art.place.caption);
    stage.classList.toggle('tall',art.place.tall);
    stage.classList.toggle('original',before);
    light = path = lastPhrase = label = null;
    lastStep = undefined;
    lastLine = 0;
  }
  function show(node, old) {
    if (node !== old) {
      old?.setAttribute('opacity','0');
      node?.setAttribute('opacity','1');
    }
    return node;
  }
  function walk(step,ms) {
    if (step !== lastStep) { then = ms; lastStep = step; }
    const go = step != null;
    const div = M._internal.DIV_STEPS[track().div ?? 1];
    const duration = 15000*div/(M.transport.bpm || M.song.bpm);
    const fraction = go && !calm.matches ? Math.min(.98,(ms-then)/duration) : 0;
    const pos = position(route,(step ?? 0)+fraction);
    const leg = art.walk[pos.index];
    const road = picture.querySelector('#af-road'+leg.edge.key);
    const lamp = picture.querySelector('#af-lit'+leg.from);
    // A track can follow the chords. The stored pitch owns the chamber,
    // but its sign reads the gated pitch while the voice sounds.
    const held = M.status?.heldNotes?.[t];
    const sounding = go && pos.lit && (!held || held.length > 0);
    light = show(sounding ? lamp : null,light);
    const sign = sounding ? picture.querySelector('#af-pitch'+leg.from) : null;
    if (label && label !== sign) write(label,written);
    label = sign;
    written = M.noteName(route.notes[pos.index].n);
    const heard = held?.length === 1 ? M.noteName(held[0]) : written;
    if (label) write(label,heard);
    path = show(go ? road : null,path);
    const progress = !go || calm.matches ? .5 : pos.progress;
    // On the first journey the ant draws the line. On the return the
    // whole line is waiting. A seek gives the same print as a walk.
    const draw = calm.matches || leg.pass > 1 ? 1 : progress;
    road.setAttribute('stroke-dasharray',draw+' 1');
    road.setAttribute('stroke-dashoffset',leg.reverse ? String(draw-1) : '0');
    const length = road.getTotalLength();
    const at = f => road.getPointAtLength(length*(leg.reverse ? 1-f : f));
    const a = at(progress), b = at(progress+.005);
    const k = art.place.r/60, dx = b.x<a.x ? -1 : 1;
    const turn = Math.atan2((b.y-a.y)*dx,Math.abs(b.x-a.x))*25;
    const weight = .56+.54*pos.next.v/127;
    picture.querySelector('#af-load use').setAttribute('transform',
      `translate(-4 -12) scale(${weight}) translate(4 12)`);
    const carrier = picture.querySelector('#af-carrier');
    carrier.setAttribute('transform',`translate(${a.x} ${a.y}) rotate(${turn}) scale(${dx*k} ${k})`);
    const look = !go || calm.matches ? 0 : Math.sign(art.place.nodes[leg.to].y-height/2);
    picture.querySelector('#af-eyes').setAttribute('transform',`translate(0 ${look*4})`);
    const phrase = go ? Math.floor(step/route.span) : -1;
    if (phrase !== lastPhrase && ms >= until) {
      lastPhrase = phrase;
      if (go) write(status,sounding && heard !== written
        ? msg('ants-follow',{ written, heard })
        : msg('ants-walk',{ pitch:M.noteName(pos.next.n),step:pos.next.s+1 }));
    }
  }
  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (!track()) move(0,best(0) ?? 0);
    const { seed,preset } = ants.settings(M.song);
    if (pattern() !== source) {
      before = true;
      refresh();
    } else if ([seed,preset,M.song.key,M.song.scale].join('/') !== signature) move(t,p);
    if (document.hidden) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    if (!art || width !== w || height !== h) {
      width = w;
      height = h;
      print();
    }
    const current = M.transport.mode === 'SONG' && M.song.sections.length
      ? scene()?.pats[t] : M.status?.cur?.[t];
    const active = current === p && !A.trackListen(M.song,track()).silent;
    const step = active && route && !before ? A.playStep(t) : null;
    const waiting = A.playing() && step == null;
    const line = !route ? msg('ants-empty') : before ? msg('ants-before')
      : ms < until ? remark : waiting ? msg('ants-wait',{ name:source.name })
      : minutes(route,step ?? 0);
    if (speech.textContent !== line && (!lastLine || ms-lastLine>1650 || ms<until)) {
      write(speech,line);
      lastLine = ms;
    }
    if (route && (step !== lastStep || (step != null && !calm.matches)))
      walk(step,ms);
  }
  refresh();
  page = { box,frame:requestAnimationFrame(tick) };
}

root.S88AntFarm = { mount,stop,minutes,position,describe };
})(window);
