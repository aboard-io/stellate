// WHAT MOVES A SOUND, SEEN MOVING. An LFO runs in its chip and on its line, and a shape and its handles follow it.
// A ring marks the setting, a line its reach. Numbers always show the setting.
//
// Where the numbers come from. While a note of a track sounds, the engine says some thirty times a second where each LFO of its newest
// voice is and what it gives (M.status.lfoNow), where the filter and the cube are read, and what the effects have. Between two of those the
// marks go evenly from one to the other, so they are one report late. While nothing sounds there is no voice to ask, and the LFOs go
// on from where they were by the page's clock, at their own speed. The pads of a kit always go by the page's clock: the engine does not say
// which pad its newest voice is. The envelopes, how hard and the like are of one note and are not told; their band is drawn, not where they are.
//
// One frame loop has all of it, only for what is in sight. It stops when the page is hidden, and after a while with no hand on the page and no
// sound. Where less movement is asked for it never runs: each band has a still mark at its far end.
// Defines window.S88ModLive:
//   start(g)                          with the page's helpers
//   lfo(t, pad, i)                    { phase, value } now
//   each(el, go)                      go(now) every frame while EL is in sight
//   moved(place)                      what moves a place in the song: { read(), far(): [low, high], now(time) }, or null
//   light(src)                        what a source moves is lit
//   cube(at), cubeFar(at)             where the wave cube of a layer is read, and how far each of its ways can be taken
(function () {
'use strict';
const W = window, M = W.S88, A = W.S88App, O = W.S88Ops, V = W.S88Movers, { h } = W.S88Plain;
/** the engine says where things are some thirty times a second, so no more is drawn than that. Each picture costs the browser more to
 *  paint than it costs to reckon, and a hand on the page is to have that time (a finger's moves come a frame at a time) */
const BEAT = 30;
const REST = 30000, LATE = 250; // ms: with nothing to see it for, the page rests; and a report older than this is no report
const still = W.matchMedia('(prefers-reduced-motion: reduce)');
let g = null, marks = [], due = 0, last = 0, hand = 0, dirty = true, was = '';
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** @param {number} a @param {number} b @param {number} f */
const mix = (a, b, f) => a + (b - a) * f;

// ======================================================================= the four LFOs of each sound
/** two reports, the newer last: { st, at } */
/** @typedef {{of:EngineStatus,at:number,st:ReturnType<typeof snapshot>}} Report */
/** @type {Report|null} */ let older=null;
/** @type {Report|null} */ let newer=null;
/** @param {EngineStatus} s */
function snapshot(s) {
  return {pool:s.pool,eq:s.eq,transport:s.transport,lfoNow:s.lfoNow,filtPos:s.filtPos,mix:{insertNow:s.mix?.insertNow}};
}
/** @param {number} now */
function hear(now) {
  const s = M.status;
  // (what is read here is kept as it was: a member that changes later is another object, ui/status.js)
  if (s && s !== newer?.of) { older = newer; newer = { of: s, at: now, st:snapshot(s) }; }
}
/** the engine is telling: one that has gone to sleep leaves its last report behind */
const tells = (/** @type {number} */ now) => !!newer && now - newer.at < LATE;
/** a track has a voice that sounds. (A report keeps what the last voice had, after it) */
/** @param {Report['st']} st @param {number} t */
const alive = (st, t) => (st.pool?.[t]??0)>0;
/** what a report says, between it and the one before. read(status): numbers, or null */
/** @template T @param {number} now @param {(st:Report['st'])=>T} read */
function between(now, read) {
  if (!newer || !tells(now)) return null;
  const b = read(newer.st), a = older && read(older.st);
  if (!b) return null;
  const gap=a && older ? newer.at-older.at : 0;
  const f=gap && gap<LATE ? clamp((now-newer.at)/clamp(gap,16,100),0,1) : 1;
  return {a:a||b,b,f,gap};
}
// (chance has no shape of its own: what it gave last is kept, so many times a turn, to be drawn)
const RANDOM = new Set([6, 7, 12]), HISTORY = 24, OFTEN = 8;
/** by sound, "t.pad": what each LFO does now */
const sounds = new Map();
const lfoOf = (p, i) => p?.lfo?.[i] || M.DEFAULTS.lfo;
function speed(l) {
  const bpm = Number(M.song.bpm) || 120;
  return l.div ? bpm / 60 / M._internal.LFO_DIV_BEATS[l.div] : 0.02 * 2 ** (clamp(l.rate, Math.min(0, l.rate), 127) / 127 * 12);
}
/** the LFOs of a sound at NOW, once a frame */
/** @param {number} t @param {number} pad @param {number} now */
function sound(t, pad, now) {
  const key = t + '.' + pad, p = V.sound({ t, pad });
  let s = sounds.get(key);
  // (another track that has come to this place has not been where this one was)
  const name = M.song.tracks[t]?.name;
  if (!s || s.name !== name) sounds.set(key, s = { name, at: now, l: [0, 1, 2, 3].map(() => ({ phase: 0, value: 0, lfoHold:[-0.5,0,0.4,0],lfoPh:[0], past: new Array(HISTORY).fill(0), step: 0 })) });
  const routes = M.song.tracks[t]?.mode === 4 ? null : p?.mod;
  if (s.at === now && s.made && routes === s.routes) return s.l;
  if (!s.made || routes !== s.routes) {
    s.routes = routes;
    s.used = V.LFOS.map(src => routes?.some(r => V.uses(r, src)));
  }
  const dt = Math.max(0,now - s.at) / 1000, told = pad < 0 && between(now, st => alive(st, t) && st.lfoNow?.[t]);
  s.at = now; s.made = true;
  s.l.forEach((x, i) => {
    if (!s.used[i]) { x.age=null; return; }
    const l = lfoOf(p, i), hz = speed(l);
    const offset=(l.phase||0)/360;
    if(x.age==null) { x.age=0; x.phase=offset%1; x.lfoPh[0]=0; x.smoothed=null; }
    // (one that moves nothing is not run by the engine)
    if (told) {
      const { a, b, f, gap } = told, step = ((b[i][0] - a[i][0]) % 1 + 1) % 1, on = hz * gap / 1000 % 1;
      // (a note has begun it again: it is there at once)
      const even = Math.min(Math.abs(step - on), 1 - Math.abs(step - on)) < 0.12;
      x.phase = even ? (a[i][0] + step * f) % 1 : b[i][0];
      x.value = even && Math.abs(b[i][1] - a[i][1]) < 0.7 ? mix(a[i][1], b[i][1], f) : b[i][1];
      x.lfoPh[0]=(x.phase-offset+1)%1;
      x.age+=dt;
    } else {
      const age=x.age;
      x.age+=dt;
      const wait=(l.wait||0)/1000;
      const elapsed=l.once || l.retrig ? Math.max(0,x.age-wait)-Math.max(0,age-wait) : dt;
      const step=l.once ? Math.min(elapsed,Math.max(0,.999999999-x.lfoPh[0])/hz) : elapsed;
      // The model owns waveform, skew, phase, random steps and polarity.
      // The held note owns the start delay and the smoothing history.
      const y=M._internal.lfoValue({...l,delay:0},0,x,0,step,Number(M.song.bpm)||120);
      x.phase=(x.lfoPh[0]+offset)%1;
      if(x.age<wait) x.value=0;
      else {
        const round=l.glide && l.shape!==12 && (l.shape!==11||l.pts?.length);
        x.smoothed=round && x.smoothed!=null ? mix(x.smoothed,y,1-Math.exp(-elapsed*hz/(.35*(l.glide/100)**2))) : y;
        const fade=l.delay?clamp((x.age-wait)*1000/l.delay,0,1):1;
        x.value=x.smoothed*(l.depth??100)/100*fade;
      }
    }
    if (!RANDOM.has(l.shape) || Math.floor(x.phase * OFTEN) === x.step) return;
    x.step = Math.floor(x.phase * OFTEN);
    x.past.shift(); x.past.push(x.value);
  });
  return s.l;
}

// ======================================================================= what a setting is now
/** the sum of what its routes say, 1 for one at its full amount. Null: nothing here knows any of them */
function moving(to, routes, now) {
  let x = 0, known = false;
  const l = sound(to.t, to.pad, now);
  const say = src => { const i = V.lfo(src); return i >= 0 ? l[i].value : M.MOD_SRCS[src] === 'MOD WHEEL' ? M.modWheel || 0 : M.MOD_SRCS[src]==='SINGER' ? M.singer : null; };
  for (const r of routes) {
    const v = say(r.src);
    if (v == null) continue;
    known = true;
    x += v * r.amt / 100 * (r.via ? say(r.via) ?? 1 : 1);
  }
  return known ? x : null;
}
/** what the engine itself says a setting is, while it does: the filter's, and an effect's */
function told(to, now) {
  if (to.pad >= 0) return null;
  const f = ['CUTOFF','RESONANCE'].indexOf(to.id), fx = /^INSERT (\d+) (?:P(\d+)|MIX)$/.exec(to.id);
  const eq=['EQ LOW','EQ MID','EQ MID FREQ','EQ HIGH'].indexOf(to.id);
  if(eq>=0) {
    const q=between(now,st=>st.transport?.playing || alive(st,to.t)?st.eq?.[to.t]:null);
    return q && Number.isFinite(q.b[eq]) ? mix(q.a[eq]??q.b[eq],q.b[eq],q.f) : null;
  }
  if (f<0 && !fx) return null;
  const slot=Number(fx?.[1])-1, i=f>=0?f:Number(fx?.[2]||0)+2;
  const x=between(now,st=>!alive(st,to.t)?null:f>=0?st.filtPos?.[to.t]
    : st.mix.insertNow?.find(r=>r[0]===to.t && r[1]===slot));
  return x && Number.isFinite(x.b[i]) ? mix(x.a[i] ?? x.b[i], x.b[i], x.f) : null;
}
// A change of clock starts at the last painted value. The correction
// disappears over two status intervals, without smoothing the wave itself.
function handoff() {
  /** @type {number|null} */ let last=null;
  let from=0, delta=0, engine=false;
  return (/** @type {number} */ now, /** @type {number} */ v, /** @type {boolean} */ real)=>{
    if(real!==engine) {from=now;delta=(last??v)-v;engine=real;}
    return last=v+delta*clamp(1-(now-from)/66,0,1);
  };
}
const reach = to => A.reachOf(V.sound(to), to.id);
/** a setting that something moves: { to, routes, far(): [low, high], now(time) } as numbers of the song, or null */
function moved(place) {
  if(!place || !g) return null;
  const lane=M.lanesPlayed?.findIndex(l=>l.at===place)??-1;
  const to = V.at(place, g.U) || (lane>=0 && {t:Number(place.split('.')[1]),pad:-1,id:''});
  if (!to) return null;
  const p=V.sound(to);
  const r = reach(to);
  // An all-layer route also drives the corresponding operator editor.
  if(/^OP . ENV [ADSR]$/.test(to.id)) {
    const all=A.reachOf(p,'AMP ENV '+to.id.slice(-1));
    r.routes.push(...all.routes);
    r.lo+=all.lo; r.hi+=all.hi;
  }
  const steps=M.song.tracks[to.t]?.patterns?.flatMap(pt=>pt.lanes?.filter(l=>to.id && l.on!==0 && l.dst===to.id)||[])||[];
  if (!r.routes.length && lane<0 && !steps.length) return null;
  const smooth=handoff();
  // (one knob for all the layers shows the first)
  const all = /^(?:tracks\.\d+\.env:([adsr])|pad\.len)$/.exec(place), first = all && M.layers(p).findIndex(o => o.env && o.type !== 'OFF' && o.level > 0);
  const path = all ? ['tracks', to.t, ...(to.pad >= 0 ? ['kit', to.pad] : ['patch']), 'ops', Math.max(0, first), 'env', all[1] || 'd'] : place.split('.').map(k=>/^\d+$/.test(k)?Number(k):k), rack = /^RACK (\d+)$/.exec(to.id);
  const read = () => rack ? p.rack?.[rack[1] - 1] ?? 50 : O.get(M.song, path) ?? W.S88Schema.at(path)?.def ?? 0;
  // Insert destinations are lanes of 0..100. Loop levels and pan are
  // stored and reported in their own units, including the extra gain.
  const loop=path[2]==='inserts' && path[4]==='p' && M.song.tracks[to.t]?.inserts?.[path[3]]?.type==='LOOPLAB';
  const k=Number(path[5]), scale=!loop?1:k>=48?2:k%12===5?1.5:1, bias=loop && k>=48?-100:0;
  const setting=(/** @type {number} */ n)=>bias+n*scale;
  const offset=(/** @type {number} */ v,/** @type {number} */ d)=>setting(A.movedTo(to.id,(v-bias)/scale,d));
  return { to, routes: r.routes, read,
    far: (v = read()) => {
      let lo=offset(v,r.lo), hi=offset(v,r.hi);
      const line=M.lanesPlayed?.[lane];
      if(line && Array.isArray(line.pts)) {
        const heights=line.pts.filter((_,i)=>i%3===1);
        for(const h of heights) {
          const at=(line.add?v:Number(line.lo))+(h-(line.add?.5:0))*(Number(line.hi)-Number(line.lo));
          lo=Math.min(lo,at); hi=Math.max(hi,at);
        }
      }
      if(steps.length) {
        const d=M.destOf(to.id);
        if(d) for(const l of steps) for(const n of l.vals||[]) if(n>=0) {
          const at=setting(d.min+n/127*(d.max-d.min));
          lo=Math.min(lo,at); hi=Math.max(hi,at);
        }
      }
      return [lo,hi];
    },
    now(/** @type {number} */ time,preview=false) {
      hear(time);
      const real=preview?null:told(to,time);
      if(real!=null) return smooth(time,real,true);
      const auto=lane>=0 && between(time,st=>st.transport?.playing && Reflect.get(st.transport,'autos'));
      const base=auto && auto.b.length===M.lanesPlayed?.length && auto.b[lane]!=null ? mix(auto.a[lane]??auto.b[lane],auto.b[lane],auto.f) : null;
      const x=r.routes.length?moving(to,r.routes,time):null;
      return x==null && base==null ? null : smooth(time,offset(base??read(),x??0),!!auto);
    } };
}

// ======================================================================= the marks
const place = e => e.dataset.song || e.dataset.k || '';
/** where a number of the song stands along a bar. (Most loudnesses go by a fader's law: which this one does, it shows itself) */
function along(e, v0) {
  const T = W.S88DawTracks, off = v => Math.abs(e.shareOf(v) - e.share);
  return T.isLevel(place(e)) && off(T.toUp(v0)) <= off(v0) ? v => e.shareOf(T.toUp(v)) : e.shareOf;
}
/** a bar: a band along its edge, and a mark that goes along it */
function bar(e) {
  const way = e.querySelector('.rg-way'), m = way && moved(place(e));
  // (a bar of an effect's sheet draws its own: ui/kit/fx-face.js)
  if (!m || !e.shareOf || way.querySelector('.ff-reach')) return null;
  const far = h('s', { class: 'mv-far' }), now = W.S88Frames.alone(h('s', { class: 'mv-now' })), up = () => e.classList.contains('up');
  way.append(far, now);
  const share = along(e, m.read());
  /** @type {number[]|undefined} */ let range;
  let at = null, shown = '', stood = null;
  return { e, m, off() { e.modulated?.(null); far.remove(); now.remove(); }, draw(time) {
    const v = m.read(), stands = up();
    if (v !== at) {
      at = v;
      const [a, b] = range = m.far(v).map(share);
      far.style.setProperty('--a', a.toFixed(4)); far.style.setProperty('--b', b.toFixed(4));
    }
    const x = time == null ? m.far(v)[1] : m.now(time), n = x == null ? '' : (share(x) * 100).toFixed(1);
    e.modulated?.(n ? +n/100 : null, range);
    if (now.hidden !== (n === '')) now.hidden = n === '';
    if (n !== shown || stands !== stood) { shown = n; stood = stands; if (n) now.style.transform = stands ? `translateY(-${n}%)` : `translateX(${n}%)`; }
  } };
}
/** a shape one line high: the line it has now, and a dot for each handle that is moved */
function strip(e) {
  if (!e.parts || !e.ghost) return null;
  const own = Object.entries(e.parts).map(([k, p]) => [k, p, moved(place(p))]).filter(q => q[2]);
  if (!own.length) return null;
  let previous='';
  return { e, fast:true, m: own[0][2], off() { if(e.isConnected) e.ghost(null); }, draw(time) {
    if(e.classList.contains('turning')) return;
    /** @type {Record<string,number[]>} */ const far={};
    /** @type {Record<string,number>} */ const now={};
    for (const [k, p, m] of own) {
      const share=p.shareOf || ((/** @type {number} */ v)=>v);
      far[k] = m.far().map(share);
      const v = time==null?null:m.now(time);
      if (v != null) now[k] = share(v);
    }
    const active=Object.keys(now).length>0;
    const key=active?'':JSON.stringify(far);
    if(active || key!==previous) e.ghost(now, far);
    previous=key;
    return active;
  } };
}
/** a handle of an effect's picture: a ring that opens and closes with what moves it (the picture has its reach already) */
function grip(e) {
  if(e.closest('.ff-lab')) return null;
  const m = moved(place(e)) || moved(e.dataset.songY);
  if (!m) return null;
  const ring = W.S88Frames.alone(h('s', { class: 'mv-ring' })), most = Math.max(0.01, ...m.routes.map(r => Math.abs(r.amt) / 100));
  e.append(ring);
  return { e, m, off() { ring.remove(); }, draw(time) {
    const x = time == null ? most : moving(m.to, m.routes, time) ?? 0;
    ring.style.transform = `scale(${(1.25 + clamp(x / most, -1, 1) * 0.3).toFixed(3)})`;
  } };
}
const KINDS = [['.rg[role=slider]', bar], ['.rg-strip', strip], ['.fs-grip, .fxp > u', grip]];
const seen = new WeakMap();
const visibleNow=e=>seen.get(e) && W.S88Frames?.sees?.(e)!==false;
const io = new IntersectionObserver(list => {
  for (const q of list) seen.set(q.target, q.isIntersecting);
  if (document.hidden || !list.some(q => q.isIntersecting)) return;
  if(still.matches) for(const m of marks) if(m.fast && visibleNow(m.e)) m.draw(null);
  wake();
});
/** what is on the page now and is moved by something, each with its mark */
let lanes;
function scan() {
  lanes=M.lanesPlayed;
  dirty = false;
  for (const m of marks) { m.off(); io.unobserve(m.e); }
  marks = [];
  if (!g || !M.song) return;
  for (const [sel, make] of KINDS) for (const e of document.querySelectorAll(sel)) {
    // (the settings of a shape that is one line are not shown)
    if (e.closest('.rg-in, .mv-quiet')) continue;
    const m = make(e);
    if (m) { marks.push(m); io.observe(m.e); }
  }
  // (at once, so that no mark is seen to jump)
  const now = still.matches ? null : performance.now();
  if (now != null) hear(now);
  for (const m of marks) if(!m.fast || visibleNow(m.e)) m.active=m.draw(now);
}

/** The page has other controls than it had? These lists are the browser's own and always as the page is, so it is told by comparing them,
 *  while the page is awake: nobody watches the document. Called too as the page is made again, so that its marks are there before it is seen */
const LISTS = ['rg', 'rg-strip', 'fs-grip', 'fxp'].map(c => document.getElementsByClassName(c)), had = LISTS.map(() => /** @type {Element[]} */ ([]));
function renewed() {
  if (!g || !M.song || document.hidden) return;
  let other = lanes!==M.lanesPlayed;
  LISTS.forEach((now, i) => {
    const was = had[i], n = now.length;
    let same = was.length === n;
    for (let k = 0; same && k < n; ++k) same = now[k] === was[k];
    if (!same) { had[i] = [...now]; other = true; }
  });
  if (other) { scan(); wake(); }
}

// ======================================================================= the one loop
/** the next, a beat after the last: by a timer, for a frame that is asked for is put on the screen whatever is in it */
const later = () => { W.clearTimeout(waits); waits = W.setTimeout(() => { waits = 0; due ||= requestAnimationFrame(frame); }, BEAT - 4); };
let waits = 0;
const each = new Map(), were = new WeakSet(), spent = { ms: 0, n: 0 };
const sounding = (/** @type {number} */ now) => tells(now) && (M.status?.transport?.playing || M.status?.pool?.some(n => n > 0));
function frame(/** @type {number} */ now) {
  due = 0;
  // (one that was asked for sooner is in place of the one that waits)
  W.clearTimeout(waits); waits = 0;
  const from = performance.now(), anew = dirty;
  if (document.hidden) return;
  if (still.matches) return rested();
  last = now;
  if (anew) scan();
  hear(now);
  if (sounding(now)) hand = now;
  let visible = false, fast=false;
  for (const [e, go] of each) if (!e.isConnected) { each.delete(e); io.unobserve(e); } else if (were.add(e) && visibleNow(e)) { visible = true; go(now); }
  for (const m of marks) if (m.e.isConnected && visibleNow(m.e)) { visible = true; if (!anew) m.active=m.draw(now); fast ||= m.fast && m.active; }
  spent.ms += performance.now() - from; spent.n++;
  // (a look over the page may have asked for the next one already)
  if (!due && !still.matches && !document.hidden && visible) {
    if(now-hand<REST) {
      if(fast) due=requestAnimationFrame(frame);
      else later();
    }
  }
}
/** the page is asked for less movement: nothing waits, and each says how far it can go. What is no more on the page is let go here too */
function rested() {
  W.clearTimeout(waits); W.cancelAnimationFrame(due); waits = due = 0;
  if (dirty) scan();
  // (one that has not been on the page yet is only on its way there)
  for (const [e, go] of each) if (e.isConnected || !were.has(e)) { if (e.isConnected) were.add(e); if(visibleNow(e)) go(null); } else { each.delete(e); io.unobserve(e); }
}
/** there is something to see: a hand, a sound, another page */
function wake() {
  if (document.hidden) return;
  if (still.matches) return rested();
  if (due || waits && !dirty || !dirty && !each.size && !marks.length) return;
  due = requestAnimationFrame(frame);
}
/** the routes and the LFOs of every sound: when they are others, so are the marks */
const written = () => JSON.stringify([M.song.automation,M.song.tracks.map(tr => [tr.patterns?.map(p=>p.lanes), tr.mode === 4 ? null : (tr.mode === 3 ? tr.kit : [tr.patch])?.map(p => p?.mod?.some(r => r?.amt) ? [p.mod, p.lfo] : 0)])]);
function start(page) {
  g = page;
  const stir = () => { hand = performance.now(); wake(); };
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) W.addEventListener(e, stir, { capture: true, passive: true });
  document.addEventListener('visibilitychange', stir);
  still.addEventListener('change', () => { dirty = true; wake(); });
  W.S88Frames.each(renewed);
  W.S88Doc.listeners.push((_why, _ops, _recorded, more) => {
    if (more?.played) return;
    const now = written();
    if (now !== was) { was = now; dirty = true; }
    stir();
  });
  // (what the engine plays by itself wakes it too: a clip that is started from a controller)
  const told = () => { if (due || waits) return; const now = performance.now(); hear(now); if (sounding(now)) stir(); };
  M.statusTo.add(told); W.addEventListener('pagehide', () => M.statusTo.delete(told));
  stir();
}
/** the page is asked for less movement, or rests */
const rests = () => still.matches || performance.now() - hand > REST;
const KEYS = ['pos', 'posY', 'posZ'];
W.S88ModLive = {
  start, wake, renewed, RANDOM, spent, moved, handoff,
  clock:(/** @type {number} */ t,/** @type {number} */ i)=>speed(lfoOf(V.sound({t,pad:-1}),i)),
  get still() { return still.matches; },
  lfo: (t, pad, i, now) => sound(t, pad, now)[i],
  each(e, go) {
    if (!go) { each.delete(e); io.unobserve(e); return; }
    each.set(e, go); io.observe(e); wake();
  },
  /** what a source of the chosen sound moves is lit, or nothing is */
  light(src) { for (const m of marks) m.e.classList.toggle('mvlit', src != null && !!m.m && m.m.to.t === g.U.t && m.m.routes.some(r => V.uses(r, src))); },
  /** what is marked now, for a test: [{ e, id }] */
  get marks() { return marks.map(m => ({ e: m.e, id: m.m?.to.id })); },
  cube(at) {
    if (still.matches || !g) return null;
    const [, t, of, what, k] = at, voice = of === 'patch' && tells(performance.now()) && alive(M.status, t) && (what === 'lfo' ? M.status.lfoPos : M.cubePos)?.[t]?.[k];
    const own = KEYS.map(q => O.get(M.song, [...at, q]) ?? 0), m = KEYS.map(q => moved([...at, q].join('.')));
    if (!voice && (rests() || !m.some(Boolean))) return null;
    const now = due || waits ? last : performance.now();
    // (a set that stands still on one of its frames is played as a plain oscillator, and then the engine says only where it was set)
    return m.map((q, i) => (voice && !(q && Math.abs(voice[i] - own[i]) < 0.01) ? voice[i] : clamp(q?.now(now) ?? own[i], 0, 127)));
  },
  cubeFar: at => g ? KEYS.map(q => moved([...at, q].join('.'))?.far().map(v => clamp(v, 0, 127)) || null) : [],
};
const frames = Reflect.get(W, 'S88Frames');
if (frames) frames.modLive = Reflect.get(W, 'S88ModLive');
})();
