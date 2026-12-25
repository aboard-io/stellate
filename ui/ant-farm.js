(function (root) {
'use strict';
const msg = root.S88L10n.t;
// Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
const POLICIES = { stores: 'ants-stores', short: 'ants-short', tea: 'ants-tea' };
const HELP = { on: 'ants-on-help', pattern: 'ants-pattern-help', policy: 'ants-policy-help' };

function describe(r, track, name) {
  if (!r) return msg('ants-empty');
  return msg('ants-account',{
    seed:r.seed,track,name,
    notes:msg('count-notes',{ count:r.notes.length }),
    returns:msg('ants-returns',{ count:r.phrases.filter(q => q.pass > 1).length }),
  });
}

function minutes(r, step) {
  if (!r) return msg('ants-idle');
  if (r.notes.every(q => q.n === r.notes[0].n)) return msg('ants-local');
  const i = Math.floor(step/r.span);
  const pass = r.phrases[i]?.pass;
  if (pass > 1) return msg('ants-agree');
  const here = s => Math.floor(s/r.span) === i;
  if (r.preset === 'tea' && r.buried.filter(here).length > 1) return msg('ants-teatime');
  if (r.phrases.some(q => q.id === i && q.pass > 1)) return msg('ants-vote');
  if (r.cuts.some(here)) return msg('ants-cut');
  if (r.buried.some(here)) return msg('ants-buried');
  return msg(r.chord ? 'ants-chord' : 'ants-vote');
}

// The carrier leaves the last attack and reaches the next on its own step.
function position(r, step) {
  const notes = r.loads ?? r.notes;
  const last = notes.findLastIndex(q => q.s <= step);
  const index = last < 0 ? notes.length-1 : last;
  const next = notes[(index+1)%notes.length];
  const start = notes[index].s - (last < 0 ? r.len : 0);
  const end = next.s + (next.s <= start ? r.len : 0);
  return { index,next,progress:(step-start)/(end-start),lit:step < start+notes[index].l };
}

let page;
function stop() {
  if (!page) return;
  cancelAnimationFrame(page.frame);
  root.S88App.ants.listen();
  root.S88.flush();
  const old = page;
  page = null;
  old.dispose();
  root.S88Plain.closeMenu();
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
    if (!tr) return;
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
  const button = (id, onclick, label) =>
    h('button', { type:'button', class:'pl-b', 'data-k':id, onclick }, label);
  function picker(id, items) {
    const label = h('span');
    const title = msg(HELP[id]);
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
  }
  function signatureOf() {
    const { seed,preset } = ants.settings(M.song);
    return [seed,preset,ants.tuning(M.song,t)].join('/');
  }
  function audition() {
    ants.listen(t,p,source,before || kept ? null : route);
    if (route && !kept && !M.previewing('ants')) before = true;
    box.dataset.mode = kept ? 'kept' : before ? 'original' : 'plan';
    stage.classList.toggle('original',before);
    write(compare,msg(before ? 'ants-listen' : 'ants-original'));
    compare.disabled = !route || !!kept;
    keep.disabled = !route || !!kept || before;
    until = lastLine = 0;
  }
  function refresh() {
    source = pattern();
    const { seed,preset } = ants.settings(M.song);
    signature = signatureOf();
    if (!kept || source !== kept) {
      kept = null;
      route = ants.usable(track(),p) ? ants.plan(source,M.song,{ t }) : null;
      art = null;
    }
    audition();
    box.dataset.track = t;
    box.dataset.pattern = p;
    box.dataset.seed = seed;
    const name = track()?.name ?? '';
    box.setAttribute('aria-label',msg('ants-track',{ track:name }));
    write(on.firstChild,msg('ants-on',{ track:name }));
    write(which.firstChild,msg('ants-pattern',{ name:source?.name || '' }));
    write(policy.firstChild,msg('ants-policy',{ name:msg(POLICIES[preset]) }));
    write(number,msg('ants-seed',{ seed }));
    write(account,describe(route,name,source?.name));
    redraw.disabled = policy.disabled = !route;
    which.disabled = !track()?.patterns.some((_,i) => ants.usable(track(),i));
  }
  function move(k,i) {
    t = k;
    p = i;
    kept = null;
    before = false;
    refresh();
    write(status,account.textContent);
  }
  function revise(args) {
    if (C.exec('ants.plan',args) === false) return;
    kept = null;
    before = false;
    refresh();
    aside('ants-redraw');
    write(status,policy.textContent+' '+number.textContent);
  }
  const on = picker('on',() => tracks().map((tr,k) => ({
    label:tr.name, on:k === t, off:best(k) == null, go:() => move(k,best(k)),
  })));
  const which = picker('pattern',() => track().patterns.map((pat,i) => ({
    label:pat.name, on:i === p, off:!ants.usable(track(),i), go:() => move(t,i),
  })));
  const policy = picker('policy',() => ants.policies.map(preset => ({
    label:msg(POLICIES[preset]), on:ants.settings(M.song).preset === preset,
    go:() => revise({ preset }),
  })));
  const compare = button('original',() => {
    before = !before;
    audition();
    write(status,before ? msg('ants-before') : account.textContent);
  },msg('ants-original'));
  compare.title = msg('ants-compare');
  const keep = button('keep',() => {
    if (!M.previewing('ants') || pattern() !== source || signatureOf() !== signature) {
      retire();
      refresh();
      return;
    }
    if (C.exec('ants.keep',{ t,p }) === false) {
      write(status,C.whyNot('ants.keep',{ t,p }));
      return;
    }
    kept = pattern();
    refresh();
    aside('ants-kept');
    write(status,remark);
    redraw.focus({ preventScroll:true });
  },msg('ants-keep'));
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
  let path, light, lastStep, then, label, written, lastLine = 0;
  function print() {
    art = root.S88AntArt.drawing(width,height,route,M.noteName);
    picture.innerHTML = art.svg;
    const ids = new Map([...picture.querySelectorAll('[id]')].map(el => [el.id,el]));
    for (const leg of art.walk) {
      leg.road = ids.get('af-road'+leg.edge.key);
      leg.lamp = ids.get('af-lit'+leg.from);
      leg.sign = ids.get('af-pitch'+leg.from);
    }
    for (const id of ['carrier','solo','plank','eyes']) art[id] = ids.get('af-'+id);
    art.typeSize = Math.max(18,12*60/art.place.r);
    place(redraw,art.place.button);
    place(speech,art.place.caption);
    stage.classList.toggle('tall',art.place.tall);
    light = path = label = null;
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
    const { index,next,lit } = pos;
    const leg = art.walk[index];
    const { road,lamp,sign } = leg;
    // The plank follows the strongest voice. Its sign gives the pitches
    // the engine actually gated, including the track's chord following.
    const held = M.status?.heldNotes?.[t];
    const sounding = go && lit && (!held || held.length > 0);
    light = show(sounding ? lamp : null,light);
    if (label && (!sounding || label !== sign)) {
      write(label,written);
      label.setAttribute('font-size',String(art.typeSize));
    }
    label = sounding ? sign : null;
    written = M.noteName(route.loads[index].n);
    if (label) {
      const keys = held ?? route.loads[index].voices.map(q => q.n);
      write(label,keys.map(M.noteName).join(' '));
      label.setAttribute('font-size',String(art.typeSize/Math.sqrt(keys.length)));
    }
    path = show(go ? road : null,path);
    const progress = !go || calm.matches ? .5 : pos.progress;
    const draw = calm.matches || leg.pass > 1 ? 1 : progress;
    road.setAttribute('stroke-dasharray',draw+' 1');
    road.setAttribute('stroke-dashoffset',leg.reverse ? String(draw-1) : '0');
    const at = f => root.S88AntArt.pointAt(leg.edge,leg.reverse ? 1-f : f);
    const a = at(progress), b = at(progress+.005);
    const k = art.place.r/60, dx = b.x<a.x ? -1 : 1;
    const turn = Math.atan2((b.y-a.y)*dx,Math.abs(b.x-a.x))*25;
    if (art.load !== next) {
      art.load = next;
      const team = next.voices.length > 1;
      const target = (index+1)%route.loads.length;
      art.plank.setAttribute('href',team ? '#af-team'+target : '');
      art.solo.setAttribute('opacity',team ? '0' : '1');
      art.solo.setAttribute('transform','scale('+(.56+.54*next.v/127)+')');
    }
    art.carrier.setAttribute('transform',
      `translate(${a.x} ${a.y}) rotate(${turn}) scale(${dx*k} ${k})`);
    const look = !go || calm.matches ? 0 : Math.sign(art.place.nodes[leg.to].y-height/2);
    art.eyes.setAttribute('transform',`translate(0 ${look*4})`);
  }
  function retire() {
    A.ants.listen();
    before = true;
    kept = null;
    signature = null;
  }
  function visibility() {
    if (document.hidden) {
      retire();
      M.flush();
    }
  }
  function changed(why,ops) {
    if (why === 'load' || ops.some(op => !op.path.length)) retire();
  }
  const observer = new ResizeObserver(([entry]) => {
    ({ width,height } = entry.contentRect);
    art = null;
  });
  observer.observe(stage);
  document.addEventListener('visibilitychange',visibility);
  root.S88Doc.listeners.push(changed);
  function dispose() {
    observer.disconnect();
    document.removeEventListener('visibilitychange',visibility);
    const listeners = root.S88Doc.listeners;
    const index = listeners.indexOf(changed);
    if (index >= 0) listeners.splice(index,1);
  }
  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (!track() && tracks().length) {
      retire();
      t = 0;
      p = best(t) ?? 0;
    }
    if (pattern() !== source || (route && !before && !kept && !M.previewing('ants'))) retire();
    if (signatureOf() !== signature) refresh();
    if (!width || !height) return;
    if (!art) print();
    const current = M.transport.mode === 'SONG' && M.song.sections.length
      ? scene()?.pats[t] : M.status?.cur?.[t];
    const active = track() && current === p && !A.trackListen(M.song,track()).silent;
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
  page = { box,dispose,frame:requestAnimationFrame(tick) };
  try { refresh(); }
  catch (error) { stop(); throw error; }
}

root.S88AntFarm = { mount,stop,minutes,position,describe };
})(window);
