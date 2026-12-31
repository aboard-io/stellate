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
/** @type {S88TakesApi | null} */
let TK = null;
const P={t:-1,cur:0,comp:'',input:'off',round:0,count:1};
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

const editor = window.S88DawClips; // (the picture of a sound: ui/daw-clips.js)
async function room(el, g) {
  await Rooms.need('room-recording.css'); if (!window.S88Takes) await Rooms.need('takes.js'); TK = window.S88Takes; await TK.ready();
  let gone = false, rec = null, inputs = [];
  const say = t => { status.textContent = t; };
  // ======================================================================= the row, and its commands
  const rows = () => song().tracks.map((t, i) => (t.mode === 4 ? i : -1)).filter(i => i >= 0), track = () => song().tracks[P.t], isRow = () => !!track() && track().mode === 4;
  const clips = () => (isRow() ? track().clips || [] : []), comps = () => (isRow() && track().comps) || [], comp = () => comps().find(c => c.id === P.comp) || null;
  const sel = () => (A.U.audio && A.U.audio.clip != null ? A.U.audio.clip : -1), pickClip = k => { A.U.audio = { sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1, ...(A.U.audio || {}), clip: k }; }, chosen = () => clips()[sel()] || null;
  /** a command on this row. how: { merge, history, label } */
  function run(id, args, how) { const n = Doc.errors.length, ok = C.exec(id, args || {}, { at: { track: P.t }, ...(how || {}) }) !== false; if (!ok && Doc.errors.length > n) say(msg('recording-that-can-t-be-done-here')); return ok; }
  const takes = {
    quiet() { if (P.comp) editor.compAudition?.clear(P.t,P.comp); },
    make(len, label) { takes.quiet(); if (run('comp.make', { name: msg('recording-takes-numbered', { index: comps().length + 1 }), ...(len ? { len } : {}) }, label ? { label } : {})) { const l = comps(); if (l.length) { P.comp = l[l.length - 1].id; } panel(); } },
  };
  // ======================================================================= a row, a file, a recording
  function go(t) { takes.quiet(); P.t = t; pickClip(clips().length ? 0 : -1); P.comp = (comps()[0] || { id: '' }).id; g.U.t = A.U.track = t; }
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
  const time = h('b');
  const hear = () => {
    const choices = [['OFF',msg('recording-monitor-off')],['AUTO',msg('recording-monitor-auto')],['IN',msg('recording-monitor-in')]];
    const mode = track()?.monitor || 'AUTO', closed = mode === 'IN' && !M.mic.listening(P.t);
    if (closed) choices.push([null, msg('recording-monitor-in') + ' · ' + msg('recording-monitor-off')]);
    return list(msg('recording-hear-yourself'),choices,closed ? null : mode,monitor,warning);
  };
  const recorder = () => { const bar1 = Math.floor(P.cur / 16) + 1; time.textContent = rec ? msg('recording-stop') : msg('recording-record-at-bar', { bar: bar1 }); return h('div', { class: 'rec-go' }, h('button', { type: 'button', class: 'rec-b', 'data-k': 'rec.go', 'aria-pressed': String(!!rec), 'aria-label': rec ? msg('recording-stop-recording') : msg('recording-record-from-bar', { value: bar1 }), onclick: record }, h('span')), h('div', null, time, editor.inputMeter(P.t), hear())); };
  const ways = () => [['off', msg('recording-none')], ['any', msg('recording-computer-input')], ...inputs.map(d => [d.deviceId, d.label])];

  const bar=h('div',{class:'rbar'}), status=h('span',{class:'rec-say',role:'status'});
  const detail=h('div',{class:'rec-editor'}), controls=h('div',{class:'rec-io'});
  const passes=h('div',{class:'rec-passes'}), none=h('div',{class:'rec-none'});
  let ioState;
  function panel() {
    if(gone || Plain.dragging) return;
    M.mic.check();
    if (!rec && !M.mic.listening(P.t)) P.input = 'off';
    const clip=chosen();
    const choices=clips().flatMap((c,i)=>c.comp && clips().findIndex(x=>x.comp===c.comp)!==i ? [] :
      [[i,comps().find(x=>x.id===c.comp)?.name || c.name || msg('recording-clip')+' '+(i+1)]]);
    const selected=clip?.comp?clips().findIndex(x=>x.comp===clip.comp):sel();
    const state=JSON.stringify([P.t,P.cur,!!rec,g.bars(),track()?.monitor,P.input,ways(),P.round,P.count,choices,selected]);
    if(state!==ioState) {
      ioState=state;
      const place=h('input',{class:'pl-in',type:'number',min:1,max:g.bars(),value:1+Math.floor(P.cur/16),
        'aria-label':msg('recording-at-bar'),onchange:e=>{P.cur=16*(clamp(Math.round(+e.target.value),1,g.bars())-1);panel();}});
      controls.replaceChildren(recorder(),h('label',{},msg('hud-bar'),place),
        list(msg('recording-input'), ways(), P.input, input, msg('recording-input-what-is-recorded-a-microphone-or-what-is-plugged-i')), list(msg('recording-takes'), [[0, msg('recording-one')], [1, msg('recording-round-1-bar')], [2, msg('recording-round-2-bars')], [4, msg('recording-round-4-bars')], [8, msg('recording-round-8-bars')]], P.round, v => { P.round = v; }, msg('recording-input-go-round-some-bars-a-new-take-each-time')), list(msg('recording-count-in'), [[0, msg('recording-none')], [1, msg('recording-1-bar')], [2, msg('recording-2-bars')], [4, msg('recording-4-bars')]], P.count, v => { P.count = v; }));
      if (choices.length>1) controls.append(list(msg('recording-clip'),choices,selected,k=>{
        takes.quiet();
        run('audio.clip',{k});
        g.paint();
      }));
    }
    if (clip?.comp) {
      P.comp=clip.comp;
      editor.compPanel(passes,g,P.t,clip.comp,true);
    } else {
      editor.closeComp(passes);
      passes.replaceChildren();
    }
    detail.hidden=!clip || !!clip.comp;
    if(detail.hidden) {editor.closeEditors(detail);detail.replaceChildren();}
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
  el.append(bar,none,controls,detail,passes);
  const rowsHere=rows();
  P.t=rowsHere.includes(g.U.t)?g.U.t:rowsHere[0]??Math.min(g.U.t,song().tracks.length-1);
  if(isRow()) {
    if(P.t!==g.U.t || !chosen()) pickClip(clips().length?0:-1);
    g.U.t=A.U.track=P.t;
  }
  P.cur=0;
  const takesWere=M.onTakes;
  const onTakes=M.onTakes=()=>{takesWere?.();if(!gone) panel();};
  const paint = () => {
    if (g.U.t!==P.t && song().tracks[g.U.t]) go(g.U.t);
    if (P.t>=song().tracks.length) go(song().tracks.length-1);
    if (!chosen()) pickClip(clips().length-1);
    if (P.comp && P.comp!==chosen()?.comp) takes.quiet();
    P.comp=chosen()?.comp||'';
    top(); empty(); panel();
  };
  const tick = () => {
    if (gone) return; requestAnimationFrame(tick); watch(); const a = M.audioRec || {};
    if (rec) { const s = Math.floor((a.frames || 0) / (M.sampleRate ? M.sampleRate() : 48000)), t = rec.on ? msg('recording-stop-at', { time: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }) : msg('recording-counting-in'); if (time.textContent !== t) time.textContent = t; }
    else { const t = msg('recording-record-at-bar', { bar: Math.floor(P.cur / 16) + 1 }); if (time.textContent !== t) time.textContent = t; }
  };
  paint(); requestAnimationFrame(tick); const lost = TK.lost(song()); if (lost.length) say(msg('recording-restoring', { count: lost.length })); TK.sync(); look().then(() => { if (!gone) panel(); });
  return { paint, keys:()=>false, close: () => { if (rec) stop(); takes.quiet(); gone = true; M.mic.check(); P.input = 'off'; Plain.dragging = false; editor.closeComp(passes); editor.closeEditors(detail); if (M.onTakes === onTakes) M.onTakes = takesWere; } };
}
Rooms.made.recording = room;
})();
