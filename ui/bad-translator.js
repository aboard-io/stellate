(function (root) {
'use strict';
const msg = root.S88L10n.t;
// Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
const NAMES = {
  pell: 'mishear-pell', moss: 'mishear-moss', abbott: 'mishear-abbott', fitch: 'mishear-fitch',
  colin: 'mishear-colin',
};
const RULES = {
  pell: 'mishear-pell-rule', moss: 'mishear-moss-rule', abbott: 'mishear-abbott-rule', fitch: 'mishear-fitch-rule',
  colin: 'mishear-colin-rule',
};
const ONE = {
  pell: 'mishear-pell-one', moss: 'mishear-moss-one', abbott: 'mishear-abbott-one', fitch: 'mishear-fitch-one',
  colin: 'mishear-colin-one',
};
const TWO = {
  pell: 'mishear-pell-two', moss: 'mishear-moss-two', abbott: 'mishear-abbott-two', fitch: 'mishear-fitch-two',
  colin: 'mishear-colin-two',
};
const LINES = {
  usual: 'mishear-line-usual', word: 'mishear-line-word', late: 'mishear-line-late',
  dance: 'mishear-line-dance', short: 'mishear-line-short', own: 'mishear-line-own',
};
const HOWS = { turn: 'mishear-how-turn', round: 'mishear-how-round' };
const HELP = {
  on: 'mishear-on-help', pattern: 'mishear-pattern-help', lines: 'mishear-lines-help', how: 'mishear-how-help',
};
const nameOf = who => msg(NAMES[who]);

/** who the line is, and what became of the tune, in two sentences */
function describe(r, track, name) {
  if (!r) return msg('mishear-empty');
  const last = r.players.at(-1);
  return msg('mishear-account',{
    track,name,seed:r.seed,
    line:r.players.map(q => nameOf(q.who)).join(', '),
    notes:msg('count-notes',{ count:r.written.length }),
    last:nameOf(last.who),end:msg('count-notes',{ count:last.loads.length }),
  });
}
/** one player's version, for a person who chose it */
function version({ who,loads,left }) {
  return msg('mishear-version',{
    rule:msg(RULES[who]),notes:msg('count-notes',{ count:loads.length }),
    changed:loads.filter(q => q.new).length,left:left.length,
  });
}

/** What a player says about the job they are doing, at a step of it. Nobody
 * claims a mistake that was not made. */
function remark(r, k, at) {
  const { who,loads,left } = r.players[k];
  const same = !left.length && !loads.some(q => q.new);
  if (same) return msg(who === 'fitch' ? 'mishear-fitch-right' : 'mishear-same');
  let second = at >= r.len/2;
  if (who === 'moss') {
    const q = loads.findLast(q => q.s <= at);
    second = !!q && !q.new;
    if (second && !left.length) return msg('mishear-moss-two-all');
  }
  return msg((second ? TWO : ONE)[who]);
}

let page;
function stop() {
  if (!page) return;
  cancelAnimationFrame(page.frame);
  root.S88App.mishear.listen();
  root.S88.flush();
  const old = page;
  page = null;
  old.dispose();
  root.S88Plain.closeMenu();
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88:M, S88App:A, S88C:C, S88Plain:P, S88TranslatorArt:Art } = root;
  const { h } = P, X = A.mishear;
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const tracks = () => M.song.tracks;
  const scene = () => A.playing() ? M.song.scenes?.[A.playingScene()]
    : root.S88Edits.sceneOf(M.song,A.U.arrange.at ?? 0);
  const best = k => {
    const tr = tracks()[k];
    return tr && [scene()?.pats[k],tr.cur,...tr.patterns.keys()].find(p => X.usable(tr,p));
  };
  // A tune first: single notes, a good many of them, and high ones.
  function tune(k) {
    const p = best(k), tr = tracks()[k];
    if (p == null) return -2;
    const { notes } = tr.patterns[p], starts = new Set(notes.map(q => q.s)).size;
    if (starts < 5 || notes.length > starts*1.4 || A.trackListen(M.song,tr).silent) return -1;
    return notes.reduce((n,q) => n+q.n,0)/notes.length+Math.min(12,starts);
  }
  const chosen = host?.selectedTrack?.() ?? C.ctx().t;
  const order = [...tracks().keys()].sort((a,b) => tune(b)-tune(a));
  let t = tune(chosen) >= 0 ? chosen : order[0] ?? 0, p = best(t) ?? 0;
  const track = () => tracks()[t], pattern = () => track()?.patterns[p];

  const write = (el,s) => { if (el.textContent !== s) el.textContent = s; };
  const button = (id,onclick,label) =>
    h('button',{ type:'button',class:'pl-b','data-k':id,onclick },label);
  function picker(id,items) {
    const title = msg(HELP[id]);
    const b = button(id,() => P.menu(b,items().map(item => ({
      ...item,go() { item.go(); b.focus(); },
    })),{ label:title }),[h('span'),P.icon('down',14)]);
    b.setAttribute('aria-haspopup','menu');
    b.title = title;
    return b;
  }

  // who: null is the whole line, 'written' the pattern as it is.
  let on = true, who = null, route, source, signature;
  let width = 0, height = 0, drawn = false, place;
  let remarkNow = '', until = 0, spoken = 0;
  function aside(line,ms = 2600) {
    remarkNow = line;
    until = performance.now()+ms;
  }
  const signatureOf = () => {
    const { seed,line,how } = X.settings(M.song);
    return [seed,line,how,X.tuning(M.song,t)].join('/');
  };
  function audition() {
    X.listen(t,p,source,on ? route : null,who);
    if (route && !M.previewing('mishear')) on = false;
    box.dataset.mode = on ? 'on' : 'off';
    box.dataset.who = who ?? '';
    stage.classList.toggle('off',!on);
    stage.classList.toggle('empty',!route);
    stage.classList.toggle('alone',on && who != null);
    written.setAttribute('aria-pressed',String(on && who === 'written'));
    for (const [id,q] of people) {
      q.el.setAttribute('aria-pressed',String(on && who === id));
      q.el.classList.toggle('chosen',on && who === id);
      q.frame.classList.toggle('chosen',on && who === id);
    }
    written.classList.toggle('chosen',on && who === 'written');
    const all = who == null;
    write(keep,msg(all ? 'mishear-keep-all' : 'mishear-keep'));
    keep.title = msg(all ? 'mishear-keep-all-help' : 'mishear-keep-help');
    keep.disabled = !route || who === 'written' || !on;
    const next = all ? 'mishear-add' : who === 'written' ? 'mishear-compare' : 'mishear-replace';
    write(guide,!route ? '' : !on ? msg('mishear-off') : msg(next));
    guide.hidden = !route;
    keep.setAttribute('aria-description',keep.title);
    lastX = undefined;
    until = spoken = 0;
  }
  function refresh() {
    source = pattern();
    signature = signatureOf();
    const now = X.settings(M.song);
    route = X.usable(track(),p) ? X.pass(source,M.song,{ t }) : null;
    if (who && who !== 'written' && !now.line.includes(who)) who = null;
    drawn = false;
    audition();
    const name = track()?.name ?? '';
    Object.assign(box.dataset,{ track:t,pattern:p,seed:now.seed,line:now.line.join(' ') });
    box.setAttribute('aria-label',msg('mishear-track',{ track:name }));
    write(onMenu.firstChild,msg('mishear-on',{ track:name }));
    write(which.firstChild,msg('mishear-pattern',{ name:source?.name || '' }));
    const preset = Object.keys(X.presets).find(id => X.presets[id].join() === now.line.join());
    write(lines.firstChild,msg('mishear-lines',{ name:msg(LINES[preset ?? 'own']) }));
    write(how.firstChild,msg(HOWS[now.how]));
    write(account,describe(route,name,source?.name));
    again.disabled = lines.disabled = how.disabled = !route;
    which.disabled = !track()?.patterns.some((_,i) => X.usable(track(),i));
  }
  function move(k,i) {
    t = k; p = i; on = true;
    if (who === 'written') who = null;
    refresh();
    write(status,account.textContent);
  }
  /** a change to the line, by any hand, heard at once */
  function tell(id,args,line,said) {
    if (C.exec(id,args) === false) { write(status,C.whyNot(id,args)); return false; }
    on = true;
    if (who === 'written') who = null;
    refresh();
    if (line) aside(msg(line));
    write(status,said?.() ?? account.textContent);
    return true;
  }
  function choose(id) {
    if (!route) return;
    const off = on && who === id;
    who = off ? null : id;
    on = true;
    audition();
    const r = route.players.find(q => q.who === id);
    const text = off ? msg('mishear-all') : r ? version(r) : msg('mishear-written-says');
    aside(off ? msg('mishear-all') : r ? msg(RULES[id]) : msg('mishear-written-says'),4200);
    write(status,text);
  }
  const seatSaid = id => () => {
    const { line } = X.settings(M.song);
    return msg('mishear-seat',{ name:nameOf(id),at:line.indexOf(id)+1,count:line.length });
  };
  function step(id,by) {
    const { line } = X.settings(M.song), to = line.indexOf(id)+by;
    if (to >= 0 && to < line.length) tell('mishear.move',{ who:id,to },'mishear-moved',seatSaid(id));
  }
  function goHome(id) {
    const { line } = X.settings(M.song), next = line[line.indexOf(id)+1] ?? line[line.indexOf(id)-1];
    if (!tell('mishear.move',{ who:id,to:-1 },'mishear-left',() => msg('mishear-went',{ name:nameOf(id) })))
      return aside(msg('mishear-last'));
    people.get(next)?.el.focus({ preventScroll:true });
  }

  // ----------------------------------------------------------- the controls
  const onMenu = picker('on',() => tracks().map((tr,k) => ({
    label:tr.name,on:k === t,off:best(k) == null,go:() => move(k,best(k)),
  })));
  const which = picker('pattern',() => track().patterns.map((pat,i) => ({
    label:pat.name,on:i === p,off:!X.usable(track(),i),go:() => move(t,i),
  })));
  const lines = picker('lines',() => Object.keys(X.presets).map(id => ({
    label:msg(LINES[id]),on:X.presets[id].join() === X.settings(M.song).line.join(),
    go:() => tell('mishear.line',{ line:id },'mishear-moved'),
  })));
  const how = picker('how',() => X.hows.map(id => ({
    label:msg(HOWS[id]),on:X.settings(M.song).how === id,
    go() { who = null; tell('mishear.how',{ how:id },id === 'round' ? 'mishear-round-says' : null); },
  })));
  const again = button('again',() => tell('mishear.again',{},'mishear-again-says'),msg('mishear-again'));
  again.title = msg('mishear-again-help');
  const keep = button('keep',() => {
    const all = who == null, args = all ? { t,p } : { t,p,who };
    const id = all ? 'mishear.keepAll' : 'mishear.keep';
    if (!M.previewing('mishear') || pattern() !== source || signatureOf() !== signature) {
      retire();
      refresh();
      return;
    }
    if (C.exec(id,args) === false) {
      const why = C.whyNot(id,args);
      write(status,why);
      write(guide,why);
      return;
    }
    const said = all ? msg('mishear-kept-all',{ count:route.players.length,track:track().name })
      : msg('mishear-kept',{ name:nameOf(who) });
    if (all) {
      const phone = root.matchMedia('(max-width: 1040px)').matches;
      const next = msg(phone ? 'mishear-next-phone' : 'mishear-next');
      write(guide,next);
      aside(said,4200);
      write(status,said+' '+next);
    } else {
      who = 'written';
      refresh();
      write(guide,said);
      write(status,said);
    }
  },msg('mishear-keep'));
  const extra = h('div',{ class:'bt-extra',id:'bt-extra' },how,lines,which);
  const more = button('more',() => {
    more.setAttribute('aria-expanded',String(extra.classList.toggle('open')));
  },[msg('mishear-more'),P.icon('down',14)]);
  more.setAttribute('aria-controls','bt-extra');
  more.setAttribute('aria-expanded','false');

  // ------------------------------------------------------------ the people
  const picture = h('div',{ class:'bt-print','aria-hidden':'true' });
  const speech = h('div',{ class:'bt-speech','aria-hidden':'true' },h('b'),h('span'));
  const status = h('div',{ class:'bt-read',role:'status','aria-atomic':'true' });
  const account = h('div',{ class:'bt-read',id:'bt-account' });
  const written = h('button',{ type:'button',class:'bt-frame bt-written','data-k':'written',
    title:msg('mishear-written-help'),onclick:() => choose('written') },
    h('b',null,msg('mishear-written')),h('div'));
  const door = h('div',{ class:'bt-door','aria-hidden':'true' },h('i'),h('b',null,msg('mishear-home')));
  const hall = h('div',{ class:'bt-hall' });
  const home = h('div',{ class:'bt-home',role:'group','aria-label':msg('mishear-home') },door,hall);
  const people = new Map(X.cast.map(id => {
    const el = h('button',{ type:'button',class:'bt-person','data-who':id,
      'aria-label':nameOf(id),'aria-description':msg(RULES[id])+' '+msg('mishear-keys'),
      'aria-keyshortcuts':'ArrowLeft ArrowRight Delete',html:Art.person(id) });
    const frame = h('div',{ class:'bt-frame','data-of':id,'aria-hidden':'true',onclick:() => choose(id) },
      h('b',null,nameOf(id)),h('div'));
    hands(id,el);
    return [id,{ el,frame }];
  }));
  function hands(id,el) {
    let from = null, moved = false;
    el.addEventListener('click',() => { if (!moved) choose(id); moved = false; });
    el.addEventListener('keydown',ev => {
      const by = { ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1 }[ev.key];
      const out = ev.key === 'Delete' || ev.key === 'Backspace';
      if (!by && !out || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (out) goHome(id);
      else step(id,by);
    });
    el.addEventListener('pointerdown',ev => {
      moved = false;
      if (ev.button || !route || !place) return;
      const line = [...route.line], { left,top } = stage.getBoundingClientRect();
      from = { x:ev.clientX,y:ev.clientY,line,to:line.indexOf(id),left,top };
      el.setPointerCapture(ev.pointerId);
    });
    el.addEventListener('pointermove',ev => {
      if (!from) return;
      const dx = ev.clientX-from.x, dy = ev.clientY-from.y;
      if (!moved && Math.hypot(dx,dy) < 8) return;
      moved = true;
      el.classList.add('carried');
      el.style.setProperty('--by',`${dx}px ${dy}px`);
      const at = { x:ev.clientX-from.left,y:ev.clientY-from.top };
      from.to = slot(at);
      home.classList.toggle('over',from.to < 0);
      const rest = from.line.filter(x => x !== id);
      if (from.to >= 0) rest.splice(from.to,0,id);
      else rest.splice(from.line.indexOf(id),0,id);
      seatAll(rest,id);
    });
    function drop(cancel) {
      if (!from) return;
      const { to,line } = from;
      from = null;
      el.classList.remove('carried');
      el.style.removeProperty('--by');
      home.classList.remove('over');
      if (!moved) return;
      const same = to === line.indexOf(id);
      if (!cancel && to < 0) goHome(id);
      else if (!cancel && !same) tell('mishear.move',{ who:id,to },'mishear-moved',seatSaid(id));
      seatAll(X.settings(M.song).line);
    }
    el.addEventListener('pointerup',() => drop());
    el.addEventListener('pointercancel',() => { drop(true); moved = false; });
  }
  /** the step nearest to a place, or -1 for the door */
  function slot({ x,y }) {
    const { home:d,seats,tall } = place;
    if (y > d.y && x < d.x+d.w) return -1;
    const far = s => tall ? Math.abs(s.y+s.h/2-y) : Math.abs(s.x+s.w/2-x);
    return seats.reduce((a,s,i) => far(s) < far(seats[a]) ? i : a,0);
  }

  const stage = h('div',{ class:'bt-stage' },picture,written,
    [...people.values()].map(q => q.frame),home,[...people.values()].map(q => q.el),speech,status,account);
  const guide = h('div',{ class:'bt-guide',id:'bt-guide' });
  const box = h('section',{ class:'pl bt','aria-describedby':'bt-guide bt-account' },
    h('div',{ class:'bt-bar' },onMenu,again,keep,more,extra),guide,stage);
  el.replaceChildren(box);

  // ----------------------------------------------------------- the drawing
  function put(el,{ x,y,w,h }) {
    Object.assign(el.style,{ left:x+'px',top:y+'px',width:w+'px',height:h+'px' });
  }
  function seatAll(line,held) {
    line.forEach((id,i) => {
      const q = people.get(id);
      if (id !== held) put(q.el,place.seats[i]);
      put(q.frame,place.frames[i]);
    });
  }
  let sheets = new Map(), shape, speaker = -1, speakerAt = 0;
  function print() {
    drawn = true;
    const line = X.settings(M.song).line, n = line.length;
    place = Art.layout(width,height,n);
    const fresh = [width,height,n].join();
    if (fresh !== shape) {
      shape = fresh;
      picture.innerHTML = Art.stairs(width,height,place);
      stage.classList.toggle('tall',place.tall);
    }
    put(written,place.written);
    put(speech,place.speech);
    put(home,place.home);
    seatAll(line);
    // Tab goes down the stairs in the order that they stand.
    for (const id of line) if (stage.lastElementChild !== people.get(id).el) {
      const { el } = people.get(id), focus = document.activeElement === el;
      stage.append(el);
      if (focus) el.focus({ preventScroll:true });
    }
    for (const [id,q] of people) q.el.hidden = q.frame.hidden = !line.includes(id);
    const gone = X.cast.filter(id => !line.includes(id));
    if (hall.dataset.gone !== gone.join()) {
      hall.dataset.gone = gone.join();
      hall.replaceChildren(...gone.length ? gone.map(id => h('button',{ type:'button',class:'bt-face',
        'data-home':id,'aria-label':msg('mishear-back',{ name:nameOf(id) }),
        title:msg('mishear-back',{ name:nameOf(id) }),html:Art.face(id),
        onclick() {
          const at = X.settings(M.song).line.length;
          if (tell('mishear.move',{ who:id,to:at },'mishear-returned',seatSaid(id)))
            people.get(id).el.focus({ preventScroll:true });
        } })) : [h('span',null,msg('mishear-drag'))]);
    }
    sheets = new Map();
    for (const e of [written,...[...people.values()].flatMap(q => [q.el,q.frame])])
      e.classList.remove('playing','toot','hears');
    speaker = -1;
    const sheet = (id,el,loads,left,area) => {
      el.lastElementChild.innerHTML = route ? Art.paper(loads,left,route,area) : '';
      sheets.set(id,{ loads,el,now:el.querySelector('.bt-now'),
        notes:[...el.querySelectorAll('[data-i]')],wide:Art.span(area),lit:-1,at:null });
    };
    sheet('written',written,route?.written ?? [],[],place.written);
    if (route) route.players.forEach((q,i) =>
      sheet(q.who,people.get(q.who).frame,q.loads,q.left,place.frames[i]));
    lastX = undefined;
  }

  // Where the engine is in all of it: the line plays on tracks after the song's own.
  let lastStep, then = 0, lastX;
  function clock(ms) {
    if (!on || !route || !A.playing()) return null;
    const first = X.first(M.song,route,who,t), s = M.playSteps[first];
    if (!(s >= 0) || (M.status?.tracks ?? 8) <= first) return null;
    const { pass } = M.trackState[first], x = pass*route.len+s;
    if (x !== lastStep) { lastStep = x; then = ms; }
    const div = M._internal.DIV_STEPS[track().div ?? 1];
    const part = calm.matches ? 0 : Math.min(.98,(ms-then)*(M.transport.bpm || M.song.bpm)/15000/div);
    return x+part;
  }
  function show(id,at) {
    const q = sheets.get(id);
    if (!q) return;
    const i = at == null ? -1 : q.loads.findLastIndex(n => n.s <= at && n.s+n.l > at);
    if (i !== q.lit) {
      q.notes[q.lit]?.classList.remove('lit');
      q.notes[i]?.classList.add('lit');
      people.get(id)?.el.classList.toggle('toot',i >= 0);
      q.lit = i;
    }
    if ((at == null) !== (q.at == null)) {
      q.el.classList.toggle('playing',at != null);
      people.get(id)?.el.classList.toggle('playing',at != null);
    }
    if (at != null) q.now?.setAttribute('transform',`translate(${at/route.len*q.wide} 0)`);
    q.at = at;
  }
  function play(ms) {
    const x = clock(ms);
    if (x === lastX) return;
    lastX = x;
    const round = route.len*X.timing(route).passes;
    const at = route.players.map((q,k) => x == null ? null
      : who == null ? X.whereIs(route,k,x%round) : who === q.who ? x%route.len : null);
    show('written',x != null && who === 'written' ? x%route.len : null);
    route.players.forEach((q,k) => {
      show(q.who,at[k]);
      const hears = at[k] == null && (k ? at[k-1] != null : false);
      people.get(q.who).el.classList.toggle('hears',hears);
    });
    // The last to begin has the floor.
    speaker = x == null ? -1 : at.findLastIndex(q => q != null);
    speakerAt = at[speaker] ?? 0;
  }
  function talk(ms) {
    const k = route ? speaker : -1;
    const line = !route ? msg('mishear-empty') : ms < until ? remarkNow : !on ? msg('mishear-idle')
      : who === 'written' ? msg('mishear-written-says')
      : k >= 0 ? remark(route,k,speakerAt)
      : who ? msg(RULES[who]) : msg('mishear-start');
    if (speech.lastElementChild.textContent === line || spoken && ms-spoken < 1500 && ms >= until) return;
    spoken = ms;
    write(speech.lastElementChild,line);
    write(speech.firstElementChild,route && ms >= until && on && k >= 0 && who !== 'written'
      ? nameOf(route.line[k]) : '');
  }

  // ------------------------------------------------- when it stops being so
  function retire() {
    A.mishear.listen();
    on = false;
    signature = null;
  }
  function visibility() {
    if (!document.hidden) return;
    retire();
    M.flush();
  }
  function changed(why,ops) {
    if (why === 'load' || ops.some(op => !op.path.length)) retire();
  }
  const observer = new ResizeObserver(([entry]) => {
    ({ width,height } = entry.contentRect);
    drawn = false;
  });
  observer.observe(stage);
  document.addEventListener('visibilitychange',visibility);
  root.S88Doc.listeners.push(changed);
  function dispose() {
    observer.disconnect();
    document.removeEventListener('visibilitychange',visibility);
    const i = root.S88Doc.listeners.indexOf(changed);
    if (i >= 0) root.S88Doc.listeners.splice(i,1);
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
    if (pattern() !== source || route && on && !M.previewing('mishear')) retire();
    if (signatureOf() !== signature) refresh();
    if (!width || !height) return;
    if (!drawn) print();
    if (route) play(ms);
    talk(ms);
  }
  page = { box,dispose,frame:requestAnimationFrame(tick) };
  try { refresh(); }
  catch (error) { stop(); throw error; }
}

root.S88BadTranslator = { mount,stop,describe,version,remark };
})(window);
