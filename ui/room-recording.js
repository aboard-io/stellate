// The recording room shares the Clip editor with the dock. Only microphone
// controls and the choice between passes belong to this room.
(function () {
'use strict';
const msg = window.S88L10n.t;
const { h, icon } = window.S88Plain, Plain = window.S88Plain, Rooms = window.S88Rooms;
const M = window.S88, C = window.S88C, A = window.S88App, Doc = window.S88Doc, K = window.S88Clips;

/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const song = () => M.song;
const LANES = ['#3566bf', '#27855a', '#b8740a', '#b83e80', '#7350bd', '#1b7d90', '#a93a38', '#555a60']; // (a take's colour, so its part can be found in the row above)
/** @type {S88TakesApi | null} */
let TK = null;
const P={t:-1,cur:0,comp:'',lane:-1,solo:-1,input:'off',round:0,count:1};
const T = {
  rate: (/** @type {number} */ id) => { const t = TK?.info(id); return t ? t.rate : 48000; },
  len: (/** @type {number} */ id) => { const t = TK?.info(id); return t ? t.frames : 0; },
};
/** @type {Song | null} */
let clockOf = null;
/** @type {ClipClock | null} */
let clockNow = null;
const clock = () => { if (clockOf !== song() || !clockNow) { clockOf = song(); clockNow = K.clock(clockOf, M.tempoMap ? M.tempoMap(clockOf) : null); } return clockNow; };
/** @param {AudioClip} c */
const here = c => !!TK?.info(c.media);
/** @param {AudioClip} c */
const geo = c => (here(c) ? K.geo(c, T, clock()) : null);

const Pic = window.S88DawClips.picture, wave = (...a) => Pic.wave(...a); // (the picture of a sound: ui/daw-clips.js)
async function room(el, g) {
  await Rooms.need('room-recording.css'); if (!window.S88Takes) await Rooms.need('takes.js'); TK = window.S88Takes; await TK.ready();
  let gone = false, rec = null, inputs = [];
  const say = t => { status.textContent = t; };
  // ======================================================================= the row, and its commands
  const rows = () => song().tracks.map((t, i) => (t.mode === 4 ? i : -1)).filter(i => i >= 0), track = () => song().tracks[P.t], isRow = () => !!track() && track().mode === 4;
  const clips = () => (isRow() ? track().clips || [] : []), comps = () => (isRow() && track().comps) || [], comp = () => comps().find(c => c.id === P.comp) || null;
  const sel = () => (A.U.audio && A.U.audio.clip != null ? A.U.audio.clip : -1), pickClip = k => { A.U.audio = { sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1, ...(A.U.audio || {}), clip: k }; }, chosen = () => clips()[sel()] || null;
  /** a command on this row. how: { merge, history, label } */
  function run(id, args, how) { const n = Doc.errors.length, ok = C.exec(id, args || {}, { at: { track: P.t }, ...(how || {}) }) !== false; if (!ok && Doc.errors.length > n) say(msg('recording-that-can-t-be-done-here')); draw(); return ok; }
  const takes = {
    quiet() { if (P.solo >= 0) takes.solo(P.solo); },
    solo(k) { const c = comp(); if (!c) return; P.solo = P.solo === k ? -1 : k; run('comp.audition', { id: c.id, ...(P.solo < 0 ? {} : { lane: P.solo }) }, { history: false }); say(P.solo < 0 ? msg('recording-the-parts-you-chose-play') : msg('recording-plays-alone', { name: c.lanes[k].name })); panel(); },
    choose(lane, from, to) { takes.quiet(); run('comp.choose', { id: P.comp, lane, ...(from == null ? {} : { from, to }) }); },
    make(len, label) { takes.quiet(); if (run('comp.make', { name: msg('recording-takes-numbered', { index: comps().length + 1 }), ...(len ? { len } : {}) }, label ? { label } : {})) { const l = comps(); if (l.length) { P.comp = l[l.length - 1].id; P.lane = 0; pickClip(-1); } panel(); draw(); } },
    async one() {
      const c = comp(), t = P.t; if (!c) return; takes.quiet(); say(msg('recording-making-it-one-clip'));
      try { if (!await window.S88C.exec('comp.flatten', { id:c.id }, {at:{track:t}}) || gone || P.t !== t) return; P.comp = ''; panel(); say(msg('recording-one-clip-now-undo-brings-the')); } catch (e) { say(msg('recording-that-did-not-work', { error: String((e && e.message || e)) })); }
    },
    remove() { const c = comp(); if (!c) return; takes.quiet(); P.comp = ''; run('comp.remove', { id: c.id }); },
  };
  // ======================================================================= a row, a file, a recording
  function go(t) { takes.quiet(); P.t = t; pickClip(clips().length ? 0 : -1); P.lane = -1; P.comp = (comps()[0] || { id: '' }).id; g.U.t = A.U.track = t; }
  function addRow() { const n = song().tracks.length; g.act('track.add', { mode: 4 }); if (song().tracks.length === n) return false; go(song().tracks.length - 1); g.paint(); return true; }
  async function files(list, at) {
    const good = [...list].filter(f => /^audio\//.test(f.type) || /\.(wav|aif|aiff|mp3|m4a|aac|ogg|oga|flac|opus|webm)$/i.test(f.name)); if (!good.length) return say(msg('recording-that-is-not-a-sound-file')); if (!isRow() && !addRow()) return say(msg('recording-the-song-is-full'));
    const t = P.t; let s = Math.max(0, at), got = 0, bad = '';
    for (const f of good) { say(msg('recording-loading', { name: f.name })); try { const id = await TK.fromFile(f); if (gone || P.t !== t) return; if (!run('clip.add', { clip: { media: id, at: s, lock: 0, bpm: song().bpm, name: String(f.name).replace(/\.[^.]*$/, '').slice(0, 40) } })) break; got++; const e = geo(chosen()).end; s = Math.ceil(e / 4 - 1e-6) * 4; } catch (e) { bad = String(e && e.message || e); } }
    say(bad || (got ? msg('recording-files-added', { count: got }) : '')); TK.sync(); g.paint();
  }
  /** what can be recorded from. Their names are only given once one has been allowed */
  async function look() { try { inputs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.label); } catch { inputs = []; } }
  const warning = msg('recording-input-plays-the-input-back-to-you-wear-headphones');
  function release() { P.input = 'off'; M.mic.leave(); }
  /** @param {string} id @param {()=>void} [enable] */
  async function input(id, enable) {
    const t = P.t;
    if (id === 'off') { release(); return panel(); }
    if (id !== P.input) release();
    M.start();
    const ok = await M.mic.listen(t, () => !gone && P.t === t && g.U.t === t, enable, id === 'any' ? undefined : id);
    if (ok === null) return;
    if (!ok) { ioState = ''; say(msg('recording-there-is-no-microphone-here-or')); }
    else {
      P.input = id;
      if (enable) say(warning);
      else if (!track()?.arm) run('io.track.arm',{t,value:true});
      void look().then(panel);
    }
    panel();
    return ok;
  }
  /** @param {string} value */
  async function monitor(value) {
    const t = P.t, set = () => {
      if ((track()?.monitor || 'AUTO') !== value) run('io.track.monitor',{t,value});
    };
    if (value === 'IN') return input(P.input === 'off' ? 'any' : P.input, set);
    release();
    set();
    panel();
  }
  async function record() {
    if (rec) return stop(); if (!isRow() && !addRow()) return; const from = Math.floor(P.cur / 16), to = P.round ? from + P.round : -1, bars = g.bars();
    if (from >= bars) return say(msg('recording-the-song-ends-at-bar-start', { count: bars })); if (to > bars) return say(msg('recording-the-song-ends-before-that-start'));
    if (g.playing()) C.exec('transport.stop'); takes.quiet();
    const temporary = P.input === 'off';
    if (temporary && !await input('any')) return;
    rec = { t: P.t, from, to, clips: clips().length, on: false, waited: 0, late: 0, prev: -1, armed: false }; M.transport.mode = 'SONG';
    const taking = C.exec('audio.record', { from, count: P.count }, { at: { track: P.t } });
    // The take now owns input. Keep showing its source and meter while it runs.
    if (temporary) M.mic.leave();
    const ok = await taking;
    if (!ok) { rec = null; panel(); return say(msg('recording-it-can-t-record-here')); }
    say(P.count ? msg('recording-counting-in') : msg('recording-recording')); panel();
  }
  const stop = () => { C.exec('audio.recStop'); if (g.playing()) C.exec('transport.stop'); };
  /** round and round: once the last bar is reached the engine is told where to go at its end, which it does to the sample */
  function round() {
    const r = rec; if (r.to < 0 || !g.playing()) return; const bar = (M.heardSteps ? M.heardSteps() : 0) / 16 % g.bars();
    if (r.prev >= 0 && (bar < r.prev - 0.3 || (r.prev < r.from - 0.05 && bar >= r.from - 0.05))) r.armed = false;
    if (!r.armed && r.on && bar >= r.to - 1 + 0.05 && bar < r.to - 0.02) { r.armed = true; M.locate({ bar: r.from }); } r.prev = bar;
  }
  /** it is over when the engine says so, its clip is in the song and its sound is known here */
  function watch() {
    const r = rec; if (!r) return; round(); const a = M.audioRec || {}; if (a.state === 2 && !r.on) { r.on = true; say(msg('recording-recording')); }
    if (a.state !== 0 || a.armed || !(r.on || r.waited++ > 200)) return;
    const l = song().tracks[r.t] ? song().tracks[r.t].clips || [] : []; if (l.length <= r.clips && r.late++ < 120) return; if (l.some(c => !here(c)) && r.late++ < 600) return;
    rec = null; if (gone || P.t !== r.t) return; let k = -1; l.forEach((c, i) => { if (Math.abs(c.at - r.from * 16) < 1e-6 && (k < 0 || c.media > l[k].media)) k = i; }); if (l.length <= r.clips) k = -1; pickClip(k);
    if (k >= 0 && r.to > 0 && (l[k].passes || []).length) { takes.make((r.to - r.from) * 16, 'RECORD TAKES'); const n = comp(); if (n) say(msg('recording-takes-swipe-over-the-best-of', { count: n.lanes.length })); } else say(k >= 0 ? msg('recording-recorded') : msg('recording-nothing-was-recorded')); TK.sync(); g.goBar(r.from); g.paint();
  }
  const list = (label, items, now, pick, about) => h('label', { title: about }, label, h('select', { class: 'pl-pick', 'data-k': 'rec.' + label, onchange: e => pick(items[e.target.selectedIndex][0]) }, items.map(([v, t]) => h('option', { disabled: v === null, selected: String(v) === String(now) }, t))));
  const lamp = (label, on, press, l = '#ffd023', about) => h('button', { type: 'button', class: 'lamp', 'data-k': 'rec.' + label, 'aria-pressed': String(!!on), style: { '--l': l }, title: about, onclick: press }, label), big = (label, press, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'rec.' + label, title: o.about, disabled: o.off, onclick: press }, o.icon && icon(o.icon, 16), label);
  const level = h('i'), meter = h('div', { class: 'rec-meter', role: 'meter', 'aria-label': msg('recording-how-loud-the-input-is'), 'aria-valuemin': -60, 'aria-valuemax': 0 }, level), time = h('b');
  const hear = () => {
    const choices = [['OFF',msg('recording-monitor-off')],['AUTO',msg('recording-monitor-auto')],['IN',msg('recording-monitor-in')]];
    const mode = track()?.monitor || 'AUTO', closed = mode === 'IN' && !M.mic.listening(P.t);
    if (closed) choices.push([null, msg('recording-monitor-in') + ' · ' + msg('recording-monitor-off')]);
    return list(msg('recording-hear-yourself'),choices,closed ? null : mode,monitor,warning);
  };
  const recorder = () => { const bar1 = Math.floor(P.cur / 16) + 1; time.textContent = rec ? msg('recording-stop') : msg('recording-record-at-bar', { bar: bar1 }); return h('div', { class: 'rec-go' }, h('button', { type: 'button', class: 'rec-b', 'data-k': 'rec.go', 'aria-pressed': String(!!rec), 'aria-label': rec ? msg('recording-stop-recording') : msg('recording-record-from-bar', { value: bar1 }), onclick: record }, h('span')), h('div', null, time, meter, hear())); };
  const ways = () => [['off', msg('recording-none')], ['any', msg('recording-computer-input')], ...inputs.map(d => [d.deviceId, d.label])];

  const bar=h('div',{class:'rbar'}), status=h('span',{class:'rec-say',role:'status'});
  const detail=h('div',{class:'rec-editor'}), controls=h('div',{class:'rec-io'});
  const lanes=h('div',{class:'rec-lanes'}), none=h('div',{class:'rec-none'});
  let laneView={start:0,span:1};
  function draw() {
    const group=comp();
    if(!group || !lanes.isConnected || group.lanes.length!==lanes.querySelectorAll('canvas').length) return;
    const q0=laneView.start*group.len, qSpan=laneView.span*group.len, q1=q0+qSpan;
    lanes.querySelectorAll('canvas').forEach((canvas,i)=>{
      const lane=group.lanes[i], w=canvas.width=canvas.clientWidth, h=canvas.height=52;
      const c={media:lane.media,at:group.at,from:lane.from,lock:group.lock,bpm:group.bpm};
      const G=geo(c);
      if(!G || !w) return;
      const ink=canvas.getContext('2d'), color=LANES[lane.col||0];
      const x=q=>(q-q0)*w/qSpan;
      ink.fillStyle=color;ink.globalAlpha=.22;
      group.parts.forEach((part,j)=>{
        const p0=part.q, p1=group.parts[j+1]?.q??group.len;
        if(part.lane===i && p1>q0 && p0<q1) {
          const lo=Math.max(p0,q0), hi=Math.min(p1,q1);
          ink.fillRect(x(lo),0,x(hi)-x(lo),h);
        }
      });
      ink.globalAlpha=1;
      wave(ink,c,G,0,w,0,h,v=>group.at+q0+v*qSpan/w,w,color);
    });
  }
  const rowsByLane=[];
  let groupId,swipe;
  function choices(k) {
    // A take notification can arrive between down and up. The canvases
    // belong to lane positions, not the immutable snapshot of their parts.
    if(swipe) {draw();return;}
    if(groupId!==k?.id) {
      groupId=k?.id;
      laneView={start:0,span:1};
      lanes.replaceChildren();
      rowsByLane.length=0;
      if(k) lanes.append(big(msg('recording-make-one-clip'),takes.one),
        big(msg('recording-delete-the-takes'),()=>{takes.remove();g.paint();}));
    }
    if(!k) return;
    while(rowsByLane.length>k.lanes.length) rowsByLane.pop().row.remove();
    k.lanes.forEach((lane,i)=>{
      const color=LANES[lane.col||0];
      if(!rowsByLane[i]) {
        const cv=h('canvas',{tabindex:0}), button=lamp(lane.name,false,()=>takes.solo(i),color);
        const row=h('div',{},button,cv);
        const q=e=>clamp(laneView.start+clamp((e.clientX-cv.getBoundingClientRect().left)/cv.clientWidth,0,1)*laneView.span,0,1);
        cv.onpointerdown=e=>{
          if(swipe||!e.isPrimary||window.S88Hold?.several) return;
          cv.setPointerCapture(e.pointerId);
          swipe={id:e.pointerId,start:q(e),len:comp().len,group:groupId,media:comp().lanes[i].media};
        };
        cv.onpointerup=e=>{
          if(swipe?.id!==e.pointerId) return;
          const {start,len,group,media}=swipe,last=q(e);
          swipe=null;
          if(comp()?.id===group && comp().lanes[i]?.media===media && comp().len===len) {
            if(Math.abs(last-start)*len>.02) takes.choose(i,Math.min(start,last)*len,Math.max(start,last)*len);
            else takes.choose(i);
          }
          g.paint();
        };
        cv.onpointercancel=e=>{if(swipe?.id===e.pointerId) {swipe=null;panel();}};
        cv.onkeydown=e=>{if(e.key==='Enter') {takes.choose(i);g.paint();}};
        lanes.insertBefore(row,lanes.children[i]);
        rowsByLane.push({row,button,cv});
      }
      const {button,cv}=rowsByLane[i];
      button.setAttribute('aria-pressed',String(P.solo===i));
      button.style.setProperty('--l',color);
      if(button.textContent!==lane.name) button.textContent=lane.name;
      button.dataset.k='rec.'+lane.name;
      cv.setAttribute('aria-label',lane.name);
    });
    requestAnimationFrame(draw);
  }
  let ioState;
  function panel() {
    if(gone || Plain.dragging) return;
    M.mic.check();
    if (!rec && !M.mic.listening(P.t)) P.input = 'off';
    const clip=chosen(), k=comp();
    const state=JSON.stringify([P.t,P.cur,!!rec,g.bars(),track()?.monitor,P.input,ways(),P.round,P.count]);
    if(state!==ioState) {
      ioState=state;
      const place=h('input',{class:'pl-in',type:'number',min:1,max:g.bars(),value:1+Math.floor(P.cur/16),
        'aria-label':msg('recording-at-bar'),onchange:e=>{P.cur=16*(clamp(Math.round(+e.target.value),1,g.bars())-1);panel();}});
      controls.replaceChildren(recorder(),h('label',{},msg('hud-bar'),place),
        list(msg('recording-input'), ways(), P.input, input, msg('recording-input-what-is-recorded-a-microphone-or-what-is-plugged-i')), list(msg('recording-takes'), [[0, msg('recording-one')], [1, msg('recording-round-1-bar')], [2, msg('recording-round-2-bars')], [4, msg('recording-round-4-bars')], [8, msg('recording-round-8-bars')]], P.round, v => { P.round = v; draw(); }, msg('recording-input-go-round-some-bars-a-new-take-each-time')), list(msg('recording-count-in'), [[0, msg('recording-none')], [1, msg('recording-1-bar')], [2, msg('recording-2-bars')], [4, msg('recording-4-bars')]], P.count, v => { P.count = v; }));
    }
    choices(k);
    detail.hidden=!clip || !!clip.comp;
    if(detail.hidden) detail.replaceChildren();
    else window.S88DawClips.editor(detail,g,P.t,true);
  }
  const file = h('input', { type: 'file', accept: 'audio/*,.wav,.aif,.aiff,.flac', multiple: true, hidden: true, onchange: e => { files(e.target.files, P.cur); e.target.value = ''; } });
  function top() {
    const l = rows(), nm = i => g.nice(song().tracks[i].name); bar.replaceChildren(h('h2', null, isRow() ? nm(P.t) : msg('recording-title')), status,
      l.length > 1 ? h('select', { class: 'pl-pick', 'aria-label': msg('recording-row'), 'data-k': 'rec.row', onchange: e => { go(+e.target.value); g.paint(); } }, l.map(i => h('option', { value: i, selected: i === P.t }, nm(i)))) : '',
      h('button',{type:'button',class:'pl-b','data-k':'rec.file',onclick:()=>file.click()},icon('plus',16),msg('recording-add-file')),file);
  }
  function empty() {
    const l = rows(); none.hidden = isRow() && clips().length > 0; none.classList.toggle('soft', isRow());
    none.replaceChildren(...(isRow() ? [h('p', null, msg('recording-press-record-or-drop-a-sound'))] : [h('p', null, l.length ? msg('recording-plays-notes-not-recordings', { name: g.nice(track()?.name||"") }) : msg('recording-no-row-of-this-song-plays')), ...l.map(i => h('button', { type: 'button', class: 'pl-b', onclick: () => { go(i); g.paint(); } }, msg('recording-open', { name: g.nice(song().tracks[i].name) }))), h('button', { type: 'button', class: 'pl-b', 'data-k': 'rec.new', disabled: song().tracks.length >= A.maxTracks(), onclick: addRow }, icon('plus', 16), msg('recording-add-a-row-for-recordings'))]));
  }
  el.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';});
  el.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();files(e.dataTransfer.files,P.cur);});
  el.append(bar,none,controls,detail,lanes);
  const rowsHere=rows();
  P.t=rowsHere.includes(g.U.t)?g.U.t:rowsHere[0]??Math.min(g.U.t,song().tracks.length-1);
  if(isRow()) {
    if(P.t!==g.U.t || !chosen()) pickClip(clips().length?0:-1);
    g.U.t=A.U.track=P.t;
  }
  P.cur=0;
  const size=new ResizeObserver(draw),unwatch=Pic.watch(draw);
  size.observe(lanes);
  const cancelSwipeOnPinch=e=>{if(e.touches?.length>=2) swipe=null;};
  lanes.addEventListener('touchstart',cancelSwipeOnPinch,{passive:true});
  const stopPinch=window.S88Pinch?.on?.(lanes,{
    can:times=>!!comp() && (times>1?laneView.span>1/64+1e-6:laneView.span<1-1e-6),
    by:(times,x,_y,x0)=>{
      const cv=lanes.querySelector('canvas')||lanes, r=cv.getBoundingClientRect(), w=r.width||1;
      const p=clamp((x-r.left)/w,0,1), p0=clamp((x0-r.left)/w,0,1);
      const anchor=laneView.start+p0*laneView.span;
      const span=clamp(times!==1?laneView.span/times:laneView.span,1/64,1);
      laneView.span=span;
      laneView.start=clamp(anchor-p*span,0,1-span);
      draw();
    }
  });
  const takesWere=M.onTakes;
  const onTakes=M.onTakes=()=>{takesWere?.();if(!gone) panel();};
  const paint = () => { if (g.U.t !== P.t && song().tracks[g.U.t]) { if (song().tracks[g.U.t].mode === 4) go(g.U.t); else { takes.quiet(); P.t = g.U.t; P.comp = ''; } } if (P.t >= song().tracks.length) P.t = song().tracks.length - 1; if (sel() >= clips().length || (sel()<0 && !comps().length)) pickClip(clips().length - 1); if (P.comp && !comp()) P.comp = ''; if (!P.comp && comps().length) P.comp = comps()[0].id; if (P.lane >= 0 && !comp()) P.lane = -1; top(); empty(); panel(); draw(); };
  const tick = () => {
    if (gone) return; requestAnimationFrame(tick); watch(); const a = M.audioRec || {};
    const db = P.input === 'off' && !a.state ? -60 : clamp(20 * Math.log10(Math.max(a.input || 0, 1e-3)), -60, 0); level.style.transform = `scaleX(${(1 + db / 60).toFixed(3)})`; level.classList.toggle('hot', db > -1); meter.setAttribute('aria-valuenow', Math.round(db));
    if (rec) { const s = Math.floor((a.frames || 0) / (M.sampleRate ? M.sampleRate() : 48000)), t = rec.on ? msg('recording-stop-at', { time: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }) : msg('recording-counting-in'); if (time.textContent !== t) time.textContent = t; }
    else { const t = msg('recording-record-at-bar', { bar: Math.floor(P.cur / 16) + 1 }); if (time.textContent !== t) time.textContent = t; }
  };
  paint(); requestAnimationFrame(tick); const lost = TK.lost(song()); if (lost.length) say(msg('recording-restoring', { count: lost.length })); TK.sync(); look().then(() => { if (!gone) panel(); });
  return { paint, keys:()=>false, close: () => { if (rec) stop(); takes.quiet(); gone = true; M.mic.check(); P.input = 'off'; Plain.dragging = false; stopPinch?.(); lanes.removeEventListener('touchstart',cancelSwipeOnPinch); size.disconnect(); unwatch(); if (M.onTakes === onTakes) M.onTakes = takesWere; } };
}
Rooms.made.recording = room;
})();
