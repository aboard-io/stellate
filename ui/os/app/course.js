// STELLATE 88 core: COURSES, a guided way to learn (docs/STELLATE88.md 54.2). A course is an SPL script,
// ui/spl/courses/NAME.spl, in phases (the `course` library's words, ui/spl/libraries/course.spl): each phase a CARD (a few short
// lines: its one idea), an EXAMPLE written on the example's two tracks (HEAR plays it, SHOW puts it on NOTES with both
// voices coloured and the intervals figured under them), a TASK (what the learner writes, on the course's line track,
// against its cantus) and a CHECK (the rules of a species, S88Counterpoint, run on what they wrote: the marks on the
// notes, a line each on the card). NEXT goes on once the check holds; SKIP always does. Each phase is one undo step,
// as a lesson's step is (BACK takes it back, and what was changed after it); between phases the machine is the
// learner's. A task may offer several cantus (NEW CANTUS: the next one, its line cleared or its line to mend given). The
// check suggests, for each mark where it can, the nearest mend (S88Counterpoint.mends: one note moved), and TRY THE
// MEND makes it, one undo step. HEAR plays through the transport: the course's two scenes, EXAMPLE and YOURS (each its
// pair of tracks, the rest resting), looped once through and stopped, so the cursor runs and the mix applies. What is
// done of each course (passed, skipped), the cantus chosen and where the learner left off are kept between visits, as
// the machine keeps its other settings (s88.courses); RESUME goes back there. Run whole (tools/spl.js), the script
// makes the finished examples and the model answers. No drawing here:
// the card is drawn over any page by os/hires/course-card.js (both screens), the marks on the notes by the same file.
(function () {
'use strict';
const Host = window.S88Host, C = window.S88C, Doc = window.S88Doc, M = window.S88, A = window.S88App, U = window.S88State.U, P = window.S88Spl;
const CP = window.S88Counterpoint;
/** the courses shipped with the screen: ui/spl/courses/NAME.spl */
const COURSES = ['counterpoint', 'harmony', 'bass', 'drums'];
/** @typedef {{ src: string, species: number | string, wrong: boolean }} CExample */
/** @typedef {{ cf: string, answer: string, mend: string }} CChoice another cantus a task offers: its model answer, and the line given to mend over it (none: the line cleared) */
/** @typedef {{ title: string, focus?: string, guide?: {prompt:string,segments:number,duration:number}, card: string[], cues: string[], lead: string, example: CExample | null, task: string, given: string, answer: string, check: number | string, choices: CChoice[], unit: number }} CPhase */
/** @typedef {{ name: string, title: string, pre: string, voices: number[], phases: CPhase[] }} CCourse */
/** the course under way: its phases, the one shown (-1: none yet), the history's length before each ran, which passed,
 * the cantus up in each (0: the phase's own)
 * @type {(CCourse & { at: number, marks: number[], map?: boolean, jump?: number, passed: boolean[], exOk: boolean[], pick: number[] }) | null} */
let CO = null;
let sess = P.session(A.splHost); // (the course's names, from phase to phase)

// ============================================================ the script, cut into phases
const MARK = /^\s*(course|voices|phase|card|cue|guide|example|mistake|task|answer|check|cantus)\((.*)\)\s*(#.*)?$/;
/** a course's text read: what runs before the first phase, and its phases @param {string} name @param {string} text @returns {CCourse} */
const parse = (name, text) => {
  /** @type {CCourse} */ const co = { name, title: name.toUpperCase(), pre: '', voices: [1, 2, 3, 5], phases: [] };
  /** @type {string[]} */ const pre = []; /** @type {Record<string, string[]>} */ let parts = {}; let into = 'pre';
  /** @type {CPhase | null} */ let ph = null;
  const close = () => { if (!ph) return; ph.lead = (parts.lead || []).join('\n'); if (ph.example) ph.example.src = (parts.example || []).join('\n'); ph.given = (parts.given || []).join('\n'); ph.answer = (parts.answer || []).join('\n');
    const u = new RegExp('^\\s*voice\\(\\s*' + co.voices[0] + '\\s*,.*,\\s*(\\d+)\\s*\\)').exec((parts.given || []).find(l => new RegExp('^\\s*voice\\(\\s*' + co.voices[0] + '\\s*,').test(l)) || ''); if (u) ph.unit = Number(u[1]) || 8; };
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    const focus = /^# @focus (.+)$/.exec(raw);
    if (ph && focus) { ph.focus = focus[1].trim(); continue; }
    const m = MARK.exec(raw);
    if (!m) { if (into === 'pre') pre.push(raw); else (parts[into] = parts[into] || []).push(raw); continue; }
    /** @type {any[]} */ let a = []; try { a = JSON.parse('[' + m[2] + ']'); } catch (e) { a = []; }
    const w = m[1];
    if (w === 'course') { co.title = String(a[0] || co.title); continue; }
    if (w === 'voices') { if (a.length === 4) co.voices = a.map(Number); pre.push(raw); continue; }
    if (w === 'phase') { close(); ph = { title: String(a[0] || ''), card: [], cues: [], lead: '', example: null, task: '', given: '', answer: '', check: 0, choices: [], unit: 8 }; co.phases.push(ph); parts = {}; into = 'lead'; continue; }
    if (!ph) continue;
    if (w === 'card') ph.card.push(String(a[0] || ''));
    else if (w==='guide' && typeof a[0]==='string' && Number.isInteger(a[1]) && a[1]>0 && a[1]<=64 && [1,2,4,8,16].includes(a[2]))
      ph.guide={prompt:a[0],segments:a[1],duration:a[2]};
    else if (w === 'cue') ph.cues.push(String(a[0] || ''));
    else if (w === 'example' || w === 'mistake') { ph.example = { src: '', species: typeof a[0] === 'string' ? a[0] : Number(a[0]) || 0, wrong: w === 'mistake' }; into = 'example'; }
    else if (w === 'task') { ph.task = String(a[0] || ''); into = 'given'; }
    else if (w === 'answer') into = 'answer';
    else if (w === 'check') ph.check = typeof a[0] === 'string' ? a[0] : Number(a[0]) || 0;
    else if (w === 'cantus' && typeof a[0] === 'string') ph.choices.push({ cf: a[0], answer: String(a[1] || ''), mend: String(a[2] || '') });
  }
  close(); co.pre = pre.join('\n'); return co;
};
const fetchCourse = async (/** @type {string} */ name) => { const t = await window.S88L.fetchText('spl/courses/' + name + '.spl'); return typeof t === 'string' ? parse(name, t) : null; };

// ============================================================ what is done, kept between visits
// { NAME: { at (the phase left at), done: { PHASE: 'passed' | 'skipped' }, pick: { PHASE: the cantus up }, end: 1 once
// finished } }, under s88.courses as the machine keeps its other settings (the console's aliases, the boot): this
// browser's, or for this run where there is no storage
const KEY = 's88.courses';
/** @typedef {{ at: number, done: Record<string, string>, pick: Record<string, number>, end?: number, solved?: Record<string, boolean>, drafts?: Record<string, string> }} CProgress */
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
/** @type {Record<string, CProgress>} */ let kept = {};
try { kept = JSON.parse((store && store.getItem(KEY)) || '{}') || {}; } catch (e) { kept = {}; }
const keep = () => { try { if (store) store.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* kept for this run */ } };
/** @param {string} name @returns {CProgress} */
const progOf = name => { const k = kept[name]; return k && typeof k === 'object' ? { at: Math.max(0, Number(k.at) || 0), done: Object.assign({}, k.done), pick: Object.assign({}, k.pick), drafts: k.drafts, solved: k.solved, end: k.end ? 1 : 0 } : { at: 0, done: {}, pick: {}, end: 0 }; };
/** what is done of the course under way, written down (where it was left: the furthest phase reached) @param {(p: CProgress) => void} [f] */
const note = f => { const co = CO; if (!co) return; const p = progOf(co.name); p.at = Math.max(p.at, co.at, 0);
  co.pick.forEach((k, i) => { if (k) p.pick[i] = k; else delete p.pick[i]; });
  if (f) f(p); kept[co.name] = p; keep(); };

// ============================================================ the voices, as the pattern holds them
const notesOf = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; const p = tr && tr.patterns ? tr.patterns[tr.cur || 0] : null; return p ? p.notes.map(x => ({ s: x.s, n: x.n, l: x.l })) : []; };
/** the other courses' checkers, by the name before a check's colon (check("harmony:cadences")): each reads the song's
 * two tracks itself (docs/STELLATE88.md 54.20) */
const CHECKERS = /** @type {Record<string, () => any>} */ ({ harmony: () => window.S88Harmony, bass: () => window.S88Bass, drums: () => window.S88Drums });
const own = (/** @type {number | string} */ species) => { const m = typeof species === 'string' ? /^(\w+):/.exec(species) : null, f = m ? CHECKERS[m[1]] : null; return f ? f() : null; };
/** the rules of a species (or a named set of them, or another course's checker) run on track LT against track CT @param {number} ct @param {number} lt @param {number | string} species */
const judge = (ct, lt, species) => { const X = own(species); return X ? X.course({ rules: String(species).split(':')[1], cantus: ct, line: lt, song: M.song }) : CP.check({ cf: notesOf(ct), cp: notesOf(lt), species, key: M.song.key, scale: M.song.scale }); };
const ph = () => CO && CO.at >= 0 ? CO.phases[CO.at] : null;
/** the pair of tracks a part of the phase is on: [cantus, line] @param {string} which */
const pair = which => CO ? (which === 'example' ? [CO.voices[2], CO.voices[3]] : [CO.voices[0], CO.voices[1]]) : [0, 0];
// Keep the written notes with the exact exercise. A revised cantus cannot inherit an unrelated line.
// Remember what SPL actually put on the cello track, including timing.
// A variable in the course source may stand for a different melody next time.
/** @type {WeakMap<CPhase, Map<number, {pattern:number, len:number, notes:Note[]}>>} */
const fixed = new WeakMap();
const cantusPattern = () => {
  const tr = M.song.tracks[pair('task')[0]];
  return tr.patterns[tr.cur || 0];
};
/** @param {CPhase} phase @param {number} k */
const rememberCantus = (phase,k) => {
  if (CO?.name !== 'counterpoint') return;
  if (!fixed.has(phase)) fixed.set(phase,new Map());
  const pat = cantusPattern();
  fixed.get(phase)?.set(k, { pattern: M.song.tracks[pair('task')[0]].cur || 0, len: pat.len,
    notes: pat.notes.map(n => ({...n})).sort((a,b) => a.s-b.s) });
};
/** @param {number} i @param {number} k */
const draftKey = (i,k) => {
  const original = CO && fixed.get(CO.phases[i])?.get(k);
  return i + '/' + JSON.stringify(original?.notes.map(({s,n,l}) => ({s,n,l})) || notesOf(pair('task')[0]));
};
const linePattern = () => { const t = pair('task')[1], tr = M.song.tracks[t], p = tr.cur || 0; return { t, p, notes: tr.patterns[p].notes }; };
const saveLine = () => {
  if (!CO || CO.name !== 'counterpoint' || CO.at < 0 || running) return;
  const key = draftKey(CO.at,pickNow()), data = JSON.stringify(linePattern().notes);
  note(p => { (p.drafts ||= {})[key] = data; });
};
// The browser can suspend this tab before the learner chooses Check or Stop.
A.keepCourseDraft = () => {
  if (CO?.name !== 'counterpoint' || running || CO.at < 0) return;
  pickNow();
  saveLine();
};
const restoreLine = (/** @type {number} */ i, /** @type {number} */ k) => {
  if (!CO || CO.name !== 'counterpoint') return false;
  const data = kept[CO.name]?.drafts?.[draftKey(i,k)];
  if (!data) return false;
  const { t, p } = linePattern();
  let ns;
  try { ns = JSON.parse(data); } catch { return false; }
  const schema = window.S88Schema;
  if (!Array.isArray(ns) || ns.length > 4096 || ns.some(x => schema.check(schema.note, x).length)) return false;
  Doc.dispatch([window.S88Ops.set(['tracks', t, 'patterns', p, 'notes'], ns)], { label: 'RESTORE LINE' });
  return true;
};
let checkedLine = '';
// YOURS follows pattern insertions and deletions through the scene editor.
const taskScene = () => M.song.scenes.findIndex(s => s.name === 'YOURS');
const celloSlot = () => M.song.scenes[taskScene()]?.pats[pair('task')[0]];
const fingerprint = () => {
  const s=M.song;
  return JSON.stringify([s.key,s.scale,s.swing,s.swingDiv,celloSlot(),...pair('task').map(t=>{
    const tr=s.tracks[t],p=tr.patterns[tr.cur || 0];
    return [tr.cur,tr.mode,p.len,p.notes];
  })]);
};
const invalidate = () => {
  if (!checkedLine || !CO || CO.at < 0 || running || checkedLine === fingerprint()) return;
  CO.passed[CO.at] = false;
  const { open, shown } = U.course;
  fresh(); Object.assign(U.course, { open, shown });
};
const fresh = () => { if (CO) CO.map = false; checkedLine = ''; Object.assign(U.course, { open: 1, shown: '', mark: -1, target: null, marks: [], mends: [], lines: [], ok: 0, checked: 0 }); };
/** the lines that put cantus K of a phase up: its own (the phase's given lines), or another, the line cleared or given
 * to mend @param {CPhase} p @param {number} k */
const choiceSrc = (p, k) => { const c = p.choices[k - 1]; if (!c || !CO) return p.given; const [ct, lt] = pair('task');
  return 'voice(' + ct + ', ' + JSON.stringify(c.cf) + ', ' + p.unit + ')\n' + (c.mend ? 'voice(' + lt + ', ' + JSON.stringify(c.mend) + ', ' + p.unit + ')' : 'silence(' + lt + ')'); };
/** the pitches of a line as the course's words write it (c4 d4/2 ~ ...: the rests left out) @param {string} text */
const pitches = text => String(text).trim().split(/\s+/).map(w => /^([a-g])(#|b(?=-?\d))?(-?\d+)/i.exec(w)).filter(m => !!m).map(m => { const x = /** @type {RegExpExecArray} */ (m);
  return 'c d ef g a b'.indexOf(x[1].toLowerCase()) + (x[2] === '#' ? 1 : x[2] ? -1 : 0) + 12 * (Number(x[3]) + 1); }).join();
// Match the written notes in time order so Undo can revisit an earlier
// choice. An unfamiliar line still belongs to the last selected exercise.
/** @param {Note[]} expected @param {Note[]} actual */
const firstDifference = (expected,actual) => {
  const i = expected.findIndex((note,i) => note.s !== actual[i]?.s || note.n !== actual[i].n || note.l !== actual[i].l);
  return i >= 0 ? i : expected.length === actual.length ? -1 : expected.length;
};
const celloState = () => {
  const co = CO, phase = ph();
  if (!co || !phase || co.name !== 'counterpoint' || running) return null;
  const choices = fixed.get(phase), original = choices?.get(co.pick[co.at]);
  if (!choices || !original) return null;
  const tr = M.song.tracks[pair('task')[0]];
  const slot = celloSlot() ?? original.pattern;
  if (!tr.patterns[slot]) return { original, at: 0, unit: 1, text: 'THE YOURS SCENE HAS NO CELLO PATTERN.' };
  if (slot !== (tr.cur || 0))
    return { original, at: 0, unit: 1, text: 'A DIFFERENT CELLO PATTERN IS OPEN.' };
  const pat = cantusPattern();
  if (original.len !== pat.len) return { original, at: 0, unit: 1, text: 'THE CELLO PATTERN CHANGED LENGTH.' };
  const actual = pat.notes.slice().sort((a,b) => a.s-b.s);
  const i = firstDifference(original.notes,actual);
  if (i < 0) return null;
  for (const [k,other] of choices) {
    if (other !== original && firstDifference(other.notes,actual) < 0) { co.pick[co.at] = k; return null; }
  }
  return { original, at: Math.min(original.notes[i]?.s ?? Infinity, actual[i]?.s ?? Infinity), unit: i+1,
    text: 'CELLO NOTE ' + (i+1) + ' HAS CHANGED.' };
};
/** which cantus of the phase is up, read from the cantus track (so UNDO keeps it true): another's, or the phase's own */
const pickNow = () => { const co = CO, p = ph(); if (!co || !p || !p.choices.length) return 0;
  if (co.name === 'counterpoint') { celloState(); return co.pick[co.at]; }
  const now = notesOf(pair('task')[0]).sort((a, b) => a.s - b.s).map(x => x.n).join();
  const k = p.choices.findIndex(c => pitches(c.cf) === now); co.pick[co.at] = k + 1; return k + 1; };
/** the scenes HEAR plays: EXAMPLE and YOURS, each its pair of tracks, the rest resting; made where missing @returns {Op[]} */
const SCENES = /** @type {[string, string][]} */ ([['example', 'EXAMPLE'], ['task', 'YOURS']]);
const sceneOps = () => {
  const s = M.song, ops = /** @type {Op[]} */ ([]); let n = s.scenes.length; const ids = new Set(s.scenes.map(x => x.id));
  for (const [which, nm] of SCENES) { if (s.scenes.some(x => x.name === nm) || n >= 64) continue; const [a, b] = pair(which);
    let k = n + 1; while (ids.has('s' + k)) ++k; ids.add('s' + k);
    ops.push(window.S88Ops.insert(['scenes'], n++, { id: 's' + k, name: nm, color: 't' + (b % 8), pats: s.tracks.map((t, i) => i === a || i === b ? t.cur || 0 : -1) })); }
  return ops;
};

// ============================================================ a phase run: one undo step
/** @param {number} i @param {boolean} [whole] (with what runs before the first phase: the first phase, or a phase resumed)
 * @param {number} [choice] A direct visit from the map starts a new run of consecutive phases. */
const runPhase = async (i, whole = i === 0, choice) => {
  const co = CO; if (!co) return false; const p = co.phases[i], h0 = Doc.history.length;
  if (co.at >= 0) { pickNow(); saveLine(); note(); } // (the phase left: its cantus as it stands)
  C.exec('transport.stop', {}); hush(); demo.on = false; looped = false; // (FUX's loop starts again on the new phase)
  const k = Math.min(choice ?? (co.pick[i] || 0), p.choices.length);
  const src = (whole ? co.pre + '\n' : '') + [p.lead, p.example ? p.example.src : '', p.given, k ? choiceSrc(p, k) : ''].join('\n');
  Doc.seal(); Doc.begin(); let r; running++; try { r = await sess.run(src); if (r.ok) { rememberCantus(p,k); restoreLine(i,k); const ops = sceneOps(); if (ops.length) Doc.dispatch(ops, { label: 'SCENES' }); } } finally { running--; Doc.end(); }
  Doc.collapse(h0, ('COURSE ' + (i + 1) + ': ' + p.title).slice(0, 32));
  if (!r.ok) { while (Doc.history.length > h0 && Doc.canUndo()) A.undo(); Host.say('THE PHASE COULD NOT RUN' + (r.line ? ' (LINE ' + r.line + ')' : '') + ': ' + r.error); return false; }
  if (choice != null) { co.marks = []; co.jump = i; }
  co.marks[i] = h0; co.at = i; co.passed[i] = false; co.pick[i] = k; fresh();
  if (p.example && p.example.species) { const [ct, lt] = pair('example'), j = judge(ct, lt, p.example.species); co.exOk[i] = p.example.wrong ? !j.ok : j.ok; }
  else co.exOk[i] = true;
  note();
  Host.say(co.title + ', ' + (i + 1) + ' OF ' + co.phases.length + ': ' + p.title);
  if (choice==null) show(p.example?'example':'task');
  return true;
};
const finish = () => { const co = CO; if (!co) return; saveLine(); note(p => { p.end = 1; }); CO = null; fresh(); U.course.open = 0; hush(); Host.say(co.title + ': DONE. WHAT YOU WROTE STAYS; UNDO STEPS BACK.'); };
/** a course opened, at its first phase or (resumed) where it was left @param {string} name @param {number} at @param {boolean} [save] */
const begin = async (name, at, save = false) => {
  const song = M.song;
  const co = await fetchCourse(name); if (!co || !co.phases.length) { Host.say('NO COURSE CALLED ' + name.toUpperCase()); return false; }
  if (save) {
    const retry = (/** @type {string} */ message) => {
      K.err(message);
      K.links?.([['SAVE AS', 'lesson save'], ['RETRY', 'course ' + name + ' save']]);
      return false;
    };
    if (M.song !== song) return retry('The song changed. Check it before starting the course.');
    let copy;
    try { copy = await window.S88L.saveSongCopy(); }
    catch { return retry('Could not confirm the copy. Your music is still open. Check Files before retrying.'); }
    if (M.song !== song) return retry('Saved ' + copy + '. Your music changed, so the course did not start.');
    K.out('Saved ' + copy + ' in Files.');
  }
  saveLine();
  if (U.help.tut) C.exec('tutorial.stop',{});
  if (A.lessonStop) A.lessonStop(); // (one at a time: a lesson under way is left, as its STOP leaves it)
  if (!at && kept[name] && kept[name].end) { const { drafts, solved } = kept[name]; kept[name] = { at: 0, done: {}, pick: {}, drafts, solved }; keep(); } // (finished, begun again: a new go)
  const kp = progOf(name), pick = co.phases.map((p, i) => Math.min(Number(kp.pick[i]) || 0, p.choices.length));
  CO = Object.assign(co, { at: -1, marks: /** @type {number[]} */ ([]), passed: /** @type {boolean[]} */ ([]), exOk: /** @type {boolean[]} */ ([]), pick });
  sess = P.session(A.splHost);
  return runPhase(Math.max(0, Math.min(at, co.phases.length - 1)), true);
};

// ============================================================ hearing two voices once through, on the transport
// The pair's scene launched (its tracks on their patterns, the rest resting) and played; stopped when the pattern has
// gone once round. The transport's own playback: the cursor runs on NOTES, the mixer's levels and inserts apply.
/** @type {{ which: string, p0: number, len: number, began: boolean }} */ let hearing = { which: '', p0: -1, len: 0, began: false };
const hush = () => { if (hearing.which && M.transport && M.transport.playing) C.exec('transport.stop', {}); hearing = { which: '', p0: -1, len: 0, began: false }; U.course.hearing = ''; };
const cueTime=4800;
/** @param {string} which */
const hear = which => {
  hush(); C.exec('transport.stop', {});
  const s = M.song, nm = (SCENES.find(x => x[0] === which) || ['', ''])[1]; let k = s.scenes.findIndex(x => x.name === nm);
  if (k < 0) { const ops = sceneOps(); if (ops.length) Doc.dispatch(ops, { label: 'COURSE: ITS SCENES' }); k = M.song.scenes.findIndex(x => x.name === nm); }
  if (k < 0) { Host.say('NO ROOM FOR THE SCENE TO HEAR IT BY'); return false; }
  const [ct, lt] = pair(which), len = Math.max(...[ct, lt].map(t => { const tr = M.song.tracks[t], p = tr && tr.patterns[tr.cur || 0]; return p ? p.len : 16; }));
  if (M.start) M.start(); if (M.flush) M.flush();
  if (M.call) M.call('launchScene', M.song.scenes[k].id); // (not M.launchScene: that moves curScene in place, an undo step)
  if (M.transport) M.transport.mode = 'PATTERN';
  M.play(); A.followEngine();
  if (which==='example' && U.course.shown==='example') U.course.demoAt=Host.now();
  hearing = { which, p0: -1, len, began: false }; U.course.hearing = which;
  return true;
};
// the engine's status, each frame: where the transport is; once round, it stops (the learner's STOP stops it sooner)
const prevStatus = M.onStatus;
M.onStatus = st => { if (prevStatus) prevStatus(st); if (!hearing.which) return; const T = M.transport;
  if (!T.playing) { if (hearing.began) { hearing = { which: '', p0: -1, len: 0, began: false }; U.course.hearing = ''; } return; }
  hearing.began = true; if (hearing.p0 < 0) { hearing.p0 = T.posSteps; return; }
  if (hearing.which==='example' && U.course.shown==='example' && ph()?.cues.length)
    U.course.demoAt=Host.now()-Math.floor((T.posSteps-hearing.p0)/(ph()?.unit || 8))*cueTime;
  if (T.posSteps - hearing.p0 >= hearing.len) { C.exec('transport.stop', {}); hearing = { which: '', p0: -1, len: 0, began: false }; U.course.hearing = ''; } };
/** the page the notes are on, the line's track in front, the roll at its notes (on LO-RES, zoomed so the whole cantus fits) @param {string} which */
const show = which => {
  const [ct, lt] = pair(which); C.exec('track.select', { t: lt });
  if (!U.lo?.on && U.console.open) C.exec('console.open',{});
  U.course.staffTouch = false;
  if (CO) {
    U.course.demoAt=Host.now();
    if (which==='task') {
      U.roll.tool=0;
      const species=ph()?.check;
      const duration=ph()?.guide?.duration;
      if (U.lo?.on) U.lo.len=duration?Math.log2(duration):species===3?1:species===2?2:3;
    }
  }
  U.course.shown = which; U.course.open = 0; U.course.target = null;
  if (U.lo?.on) {
    Host.say(''); // The phase announcement would cover the course strip.
    if (C.get('lo.tab')) C.exec('lo.tab', { tab: 'notes' });
    if (C.get('lo.view')) C.exec('lo.view',{page:'notes',v:'grid'});
    U.lo.sy = -1; U.lo.sx = 0; U.lo.fit = 1;
    if (CO?.name==='drums') { U.lo.page=0; U.lo.dtool=0; U.pad=0; }
  }
  else if (C.get('go.notes')) C.exec('go.notes', {});
  const ns = notesOf(ct).concat(notesOf(lt)); if (ns.length) { const lo = Math.min(...ns.map(x => x.n)); U.roll.scroll = Math.max(0, lo - 3); }
  if (which==='task' && CO?.name==='bass') U.roll.scroll=26;
  if (which==='task' && CO?.name==='harmony') U.roll.scroll=40;
  U.roll.xs = 0;
};

// ============================================================ the check, and the nearest mends
// Point back into the learner's own line after a pass. Numbers refer to cello notes, as on the marks.
/** @param {CPNote[]} cf @param {CPNote[]} cp @param {number|string} species */
const listenBack = (cf, cp, species) => {
  const vs = CP.verticals(cf, cp);
  const unit = (/** @type {CPVert} */ v) => cf.filter(c => c.s <= v.at).length;
  const held = vs.findIndex(v => v.held && v.kind === 'dissonant');
  if (held >= 0 && vs[held + 1]) return 'AT CELLO NOTE ' + unit(vs[held]) + ', HEAR THE SUSPENSION RESOLVE FROM ' + vs[held].num + ' TO ' + vs[held + 1].num + '.';
  if (species === 5) return 'YOU USED ' + new Set(cp.map(x => x.l)).size + ' NOTE LENGTHS. WHERE DOES THE OBOE SOUND MOST AT REST?';
  const clash = vs.find(v => v.kind === 'dissonant');
  if (clash) return 'AT CELLO NOTE ' + unit(clash) + ', LISTEN FOR ' + clash.name + ' BETWEEN THE BEATS. SING THROUGH IT.';
  const contrary = vs.find(v => v.motion === 'contrary');
  if (contrary) return 'AT CELLO NOTE ' + unit(contrary) + ', FOLLOW THE TWO VOICES MOVING IN OPPOSITE DIRECTIONS.';
  return 'FOLLOW THE CELLO ONCE, THEN THE OBOE. CAN YOU HEAR EACH INTERVAL CHANGE?';
};

// Give one piece of feedback at the grid. Missing future attacks are
// invitations to keep writing, rather than errors on the first note.
/** @type {ReturnType<typeof A.courseGuide>} */
let guide=null;
let guideKey='';
A.courseGuide=()=>{
  const p=ph();
  if (!CO || !p || running || U.page!=='notes' || U.course.shown!=='task') return null;
  const [ct,lt]=pair('task');
  if (U.track!==lt && U.track!==ct) return null;
  const key=CO.name+'|'+CO.at+'|'+pickNow()+'|'+U.lo?.on+'|'+fingerprint();
  if (guide && key===guideKey) return guide;
  if (p.guide) {
    guideKey=key;
    return guide=guidedTask(CO.name,p.guide,ct,lt,p.check);
  }
  const cf=notesOf(ct).sort((a,b)=>a.s-b.s), cp=notesOf(lt), total=cf.length;
  const changed=celloState();
  if (changed || !total) return {done:0,total:total||8,ok:false,at:changed?.at||0,text:'The fixed cello part changed. Open Card and choose Restore.'};
  const result=CP.check({cf,cp,species:p.check,key:M.song.key,scale:M.song.scale});
  const last=Math.max(-1,...cp.map(n=>n.s));
  const tail=cp.find(n=>n.s===last);
  const next=p.check===5 && tail && last<cf[total-1].s ? tail.s+tail.l : null;
  // The checker judges a finished line. A partial florid line can continue
  // at the release of the last note. A passing tone still needs its exit.
  const issue=result.marks.find(m=>!(next!=null && m.at===last && m.text.startsWith('EXTEND THIS NOTE')) &&
    !(m.at===last && m.text.includes('OFF THE BEAT') && last<cf[total-1].s) && m.rule!=='empty' && m.at<=last && !m.text.startsWith('MIX AT LEAST') &&
    (!m.text.startsWith('MISSING ATTACK') || m.at<last)) ||
    result.marks.find(m=>m.text.startsWith('MIX AT LEAST') && last>=cf[total-1].s);
  const missing=result.marks.find(m=>m.at>last);
  const at=issue?.at ?? next ?? missing?.at ?? (p.check===4?4:0);
  const complete=cf.map((n,i)=>result.ok || (n.s<=last && !result.marks.some(m=>m.unit===i+1)));
  let text='';
  if (result.ok) text='Both voices fit. Listen to your line, then choose Next.';
  else if (!cp.length) {
    const length=p.unit/(p.check===3?4:p.check===2?2:1);
    text=p.check===4?'Leave 4 steps empty. Start at step 5 and hold for 8 steps.'
      : p.check===5?'Join short and long notes without gaps. Hold the final note for 8 steps.'
      : U.lo?.on?'Tap above the first cello note. Use LEN '+length+' for each oboe note.'
      : 'Draw above the first cello note. Drag right for '+length+' steps.';
  }
  else if (issue) text='Step '+(issue.at+1)+'. '+explain(issue);
  else if (next!=null || missing) text='Keep going. Start the next note at step '+(at+1)+'.';
  else text='Choose Check to review the line.';
  guideKey=key;
  return guide={done:complete.filter(Boolean).length,complete,total,ok:result.ok,issue,at,text};
};
// The musical rules can also recognize a cadence in a shorter phrase.
// Hold a course pass until the whole requested phrase is present.
/** @param {number} ct @param {number} lt @param {number|string} rules */
function taskResult(ct,lt,rules) {
  const result=judge(ct,lt,rules), spec=ph()?.guide;
  if (!spec) return result;
  if (rules==='bass:roots') for (const note of notesOf(lt)) {
    if (note.l===spec.duration) continue;
    result.ok=false;
    result.marks.push({rule:'hold',at:note.s,unit:0,voice:'cp',n:note.n,
      text:'Bar '+(Math.floor(note.s/16)+1)+'. Hold the root for '+spec.duration+' steps. This note lasts '+note.l+'.'});
  }
  if (!result.ok) return result;
  const harmony=CO?.name==='harmony', tr=M.song.tracks[lt];
  const count=harmony?result.verts.length:tr.patterns[tr.cur || 0].len/16;
  if (count!==spec.segments) {
    const text='Use '+spec.segments+(harmony?' chords. You have ':' bars. You have ')+count+'.';
    result.ok=false;
    result.marks.push({rule:'length',at:0,unit:0,voice:'both',text});
  }
  return result;
}
// Bars in the rhythm courses, chord changes in Harmony. Use the same
// judgment as Check, including velocity, swing and articulation.
/** @param {string} name @param {NonNullable<CPhase['guide']>} spec
  * @param {number} ct @param {number} lt @param {number|string} rules */
function guidedTask(name,spec,ct,lt,rules) {
  const harmony=name==='harmony', total=spec.segments;
  const result=taskResult(ct,lt,rules);
  const notes=harmony?notesOf(ct).concat(notesOf(lt)):notesOf(lt);
  const starts=[...new Set(notes.map(x=>x.s))].sort((a,b)=>a-b);
  const index=(/** @type {number} */ at)=>harmony?starts.indexOf(at):Math.floor(at/16);
  const marks=/** @type {CPMark[]} */ (result.marks);
  // A partial progression lacks its ending by design. Keep the already
  // finished chords green while the next chord is still being built.
  const building=harmony && (starts.length<total || marks.some(m=>m.rule==='count'));
  const waiting=(/** @type {CPMark} */ m)=>building &&
    (m.rule==='cadence' || m.rule==='length' || m.text.includes('CHORDS ARE ASKED FOR'));
  const complete=Array.from({length:total},(_,i)=>result.ok ||
    (starts.some(s=>index(s)===i) && !marks.some(m=>!waiting(m) && index(m.at)===i)));
  const last=starts[starts.length-1] ?? -1;
  const current=marks.filter(m=>m.at<=last && m.rule!=='empty' && !waiting(m));
  const issue=current.find(m=>!['density','need','count'].includes(m.rule)) || current[0];
  const pad=name==='drums' && issue && ['kick4','kick1','kick3','backbeat','half','offhat'].includes(issue.rule)
    ? /** @type {CPMark & {n?:number}} */ (issue).n : undefined;
  const at=issue?.at ?? marks.find(m=>!waiting(m))?.at ?? 0;
  let text=spec.prompt;
  if (result.ok) text='Ready. Choose Hear to listen, then Next.';
  else if (issue) {
    const bar=Math.floor(at/16)+1, step=at%16+1;
    if (rules==='harmony:melody' && !notesOf(ct).length && notes.length===total) text=spec.prompt;
    else if (harmony && issue.rule==='count') text='Chord '+(index(at)+1)+'. Add the missing voice on '+(issue.voice==='cf'?'Lower':'Upper')+'. Each track holds two notes.';
    else if (name==='drums' && issue.rule==='offhat') text='Bar '+bar+'. Add a hi-hat at step '+step+', halfway between the kicks.';
    else if (name==='drums' && issue.rule==='kick4') text='Bar '+bar+'. Add a kick at step '+step+' to keep the pulse.';
    else if (issue.rule==='cadence') text=issue.text.includes('HALF CADENCE')?'Pause on V at the end of the first phrase.':'End on I. Approach from V and listen for the return home.';
    else if (issue.rule==='hold' || issue.rule==='length') text=issue.text;
    else if (issue.rule==='swing') text='Set Swing to 56–72%. Include hats between the beats to hear the delay.';
    else if (issue.rule==='backbeat') text='Bar '+bar+'. Play a loud snare or clap only on beats two and four.';
    else text=issue.text.replace(/: /g,'. ').toLowerCase().replace(/(^|\. )\w/g,s=>s.toUpperCase());
  }
  return {ok:result.ok,total,done:complete.filter(Boolean).length,complete,issue,at,pad,text};
}
/** @param {CPMark} m */
function explain(m) {
  if (m.rule==='hidden') return 'Both voices rise or fall into a fifth or octave. Try opposite motion.';
  if (m.rule==='parallel') return 'Both voices move together in perfect intervals. Try changing the oboe’s direction.';
  if (m.rule==='one') return 'Two oboe notes overlap. Shorten the first note so the second can enter.';
  if (m.rule==='dissonance' && CO?.at===0) return 'This pair clashes. Try a third, fifth, sixth or octave.';
  if (m.rule==='cross') return 'The voices cross. Keep the oboe on the same side of the cello.';
  return m.text.replace(/CANTUS/g,'CELLO').replace(/: /g,'. ').toLowerCase().replace(/(^|\. )\w/g,s=>s.toUpperCase());
}

// An empty line needs an entry point. Lengths here are grid steps, not intervals.
/** @param {number|string} species @param {number} unit */
const firstEntry = (species, unit) => {
  if (species === 4) return 'Leave ' + unit/2 + ' steps empty. Start halfway through the first cello note and drag for ' + unit + ' steps.';
  if (species === 5) return 'Try a short note and a long one. Join their ends and listen to the rhythm against the cello.';
  const count = species === 3 ? 4 : species === 2 ? 2 : 1;
  return 'Start with the cello. Drag your first note for ' + unit/count + ' steps. Choose Hear Mine to listen to the pair.';
};

/** the check run on the learner's line: the marks, a line for each with its mend where there is one */
const checkNow = () => {
  const co = CO, p = ph(); if (!co || !p) return null; const [ct, lt] = pair('task'), o = { cf: notesOf(ct), cp: notesOf(lt), species: p.check, key: M.song.key, scale: M.song.scale };
  U.course.mark = -1; U.course.target = null;
  const changed = celloState();
  if (changed) {
    checkedLine = fingerprint(); saveLine(); co.passed[co.at] = false;
    const text = changed.text;
    const mark = { at: changed.at, unit: changed.unit, voice: /** @type {const} */ ('cf'), rule: 'cantus', text };
    Object.assign(U.course, { marks: [mark], mends: [], ok: 0, checked: 1, open: 1, shown: 'task',
      lines: [text, 'Restore the fixed cello melody, then check your oboe line again.'] });
    return { ok: false, marks: [mark] };
  }
  const X = own(p.check), r = X ? taskResult(ct,lt,p.check) : CP.check(o), ms = r.ok || X ? [] : CP.mends(o);
  checkedLine = fingerprint(); saveLine();
  co.passed[co.at] = r.ok; const sp = typeof p.check === 'string' ? 'THIS PHASE' : CP.SPECIES[p.check] || '';
  const counterpoint = co.name === 'counterpoint';
  const empty = counterpoint && !o.cp.length && o.cf.length >= 2;
  let lines;
  if (r.ok) lines = counterpoint ? ['IT HOLDS. HEAR MINE', listenBack(o.cf, o.cp, o.species)] : ['IT HOLDS: EVERY RULE OF ' + sp + ' KEPT. NEXT GOES ON.'];
  else if (empty) lines = ['CHOOSE WRITE', firstEntry(p.check, p.unit)];
  else {
    lines = [r.marks.length + (r.marks.length===1?' PLACE TO REVIEW':' PLACES TO REVIEW')];
    r.marks.forEach((/** @type {CPMark} */ m, /** @type {number} */ i) => {
      const where = m.unit ? (counterpoint ? 'CELLO NOTE ' : 'NOTE ') + m.unit + ': ' : '';
      const mend = ms[i];
      lines.push((i+1) + '. ' + where + m.text + (mend ? '. TRY: ' + mend.text : ''));
    });
  }
  if (counterpoint && !r.ok && !empty) U.course.mark = 0;
  // SHOW may have left the example in front. Marks belong to the task.
  Object.assign(U.course, { marks: r.marks, mends: ms, ok: r.ok ? 1 : 0, checked: 1, open: 1, shown: 'task', lines });
  if (r.ok) note(q => {
    q.done[co.at] = 'passed';
    if (counterpoint) (q.solved ||= {})[exerciseKey(p, pickNow())] = true;
  });
  return r;
};
/** the first mend found (or mark K's) @param {number} [k] */
const mendOf = k => { invalidate(); const ms = U.course.mends || []; const index = k ?? U.course.mark;
  return index >= 0 ? ms[index] || null : ms.find(m => !!m) || null; };

// ============================================================ the commands
const has = () => !!CO, noCourse = 'NO COURSE UNDER WAY: OPEN ONE (COURSES, OR course AT THE CONSOLE)';
const canNext = () => { invalidate(); const p = ph(); return !!CO && (!p || !p.check || !!CO.passed[CO.at] || !!A.courseGuide()?.ok); };
const WHICH = (/** @type {any} */ a) => a.which === 'example' || a.which === 'task' ? a.which : (ph() || { task: '' }).task ? 'task' : 'example';
/** where a course was left, to go back to: the phase (from 0), or -1 (never begun, finished, or at its first phase) @param {string} name */
const leftAt = name => { const p = kept[name] ? progOf(name) : null; return p && !p.end && (p.at > 0 || p.drafts) ? p.at : -1; };
const UP = (/** @type {any} */ a) => String(a.name || '').toUpperCase();
// A pass belongs to this particular task and melody. Reordering the alternatives
// in SPL should carry its check mark along, and a changed exercise starts fresh.
/** @param {CPhase} p @param {number} k */
const exerciseKey = (p, k) => JSON.stringify([p.title, p.check, p.unit, k ? p.choices[k-1].cf : p.given]);
const hasMap = () => CO?.name === 'counterpoint' && CO.at >= 0;
const validVisit = (/** @type {CommandArgs} */ a) => {
  const p = CO?.phases[a.phase-1];
  return hasMap() && !running && !!p && Number.isInteger(a.phase) && Number.isInteger(a.cantus) && a.cantus >= 1 && a.cantus <= p.choices.length+1;
};
A.courseMap = () => {
  const co = CO;
  if (!co || !hasMap()) return [];
  const solved = kept[co.name]?.solved;
  return co.phases.map(p => ({ title: p.title, focus: p.focus || '', passed: Array.from({length: p.choices.length+1}, (_, k) => !!solved?.[exerciseKey(p,k)]) }));
};
// what comes first (the command walk follows it): THE MOTIONS, COUNTERPOINT's third phase, whose line comes with a hidden
// fifth; its CHECK finds the mend, and once mended NEXT goes on
/** @returns {[string, CommandArgs] | null} */
const toMend = () => !CO || CO.name !== 'counterpoint' || CO.at > 2 ? ['course.open', { name: 'counterpoint' }] : CO.at < 2 ? ['course.skip', {}] : !U.course.checked ? ['course.check', {}] : null;
C.defs('global', [
  { id: 'course.open', args: { name: 'str' }, label: (c, a) => a.name ? String(a.name).toUpperCase() : 'A COURSE', icon: 'mCOURSE', tip: (c, a) => 'Start the course ' + UP(a) + ': a card a phase, an example, a task, a check',
    when: (c, a) => COURSES.includes(String(a.name)), whyNot: (c, a) => 'No course called ' + UP(a), gen: () => ({ name: 'counterpoint' }),
    run: async (c, a) => { await begin(String(a.name), 0); return null; } },
  { id: 'course.resume', args: { name: 'str' }, label: 'RESUME', icon: 'play', tip: (c, a) => { const k = leftAt(String(a.name)); return 'Go back to where you left ' + UP(a) + (k >= 0 ? ': phase ' + (k + 1) : ''); },
    when: (c, a) => COURSES.includes(String(a.name)) && leftAt(String(a.name)) >= 0 && !(CO && CO.name === a.name && CO.at === leftAt(String(a.name))),
    whyNot: (c, a) => !COURSES.includes(String(a.name)) ? 'No course called ' + UP(a) : leftAt(String(a.name)) < 0 ? 'Nothing to go back to in ' + UP(a) + ': it starts at its first phase' : 'You are there now',
    gen: () => ({ name: 'counterpoint' }),
    run: async (c, a) => { const name = String(a.name), at = leftAt(name); if (at < 0) return null;
      const co = CO; if (co && co.name === name && co.at === 0 && co.marks[0] != null) { hush(); saveLine(); co.at = -1; let n = 0; while (Doc.history.length > co.marks[0] && Doc.canUndo() && n++ < 400) A.undo(); } // (just opened: its first phase taken back)
      await begin(name, at); return null; } },
  { id: 'course.forget', args: { name: 'str' }, label: 'FORGET PROGRESS', icon: 'trash', tip: (c, a) => 'Forget what is done of ' + UP(a) + ': back to its first phase and first cantus',
    when: (c, a) => !!kept[String(a.name)], whyNot: (c, a) => 'Nothing kept of ' + UP(a), gen: () => ({ name: 'counterpoint' }),
    confirm: { title: 'FORGET PROGRESS', text: (c, a) => (CO?.name === a.name ? 'Close ' : 'Reset ') + UP(a) + ' and forget its progress and drafts? Your song stays.', ok: 'FORGET' },
    run: (c, a) => {
      // Close the card so a later Stop or page hide cannot recreate this draft.
      if (CO?.name === a.name) { hush(); CO = null; fresh(); U.course.open = 0; }
      delete kept[String(a.name)]; keep(); Host.say('FORGOT ' + UP(a) + ': IT STARTS AGAIN AT ITS FIRST PHASE'); } },
  { id: 'course.map', args: {}, label: 'MAP', icon: 'studyMap', tip: 'Choose a phase and cantus. Check marks show the exercises you have passed.',
    when: hasMap, whyNot: () => 'Open Counterpoint first', needs: () => hasMap() ? null : ['course.open', {name:'counterpoint'}], gen: () => ({}),
    run: () => { if (!CO) return; U.course.open = 1; CO.map = !CO.map; if (CO.map && U.lo?.scr) delete U.lo.scr['course.map.rows']; } },
  { id: 'course.visit', args: { phase: 'int', cantus: 'int' }, label: 'VISIT', icon: 'mCOURSE',
    tip: (c,a) => (CO?.phases[a.phase-1]?.title || 'Phase '+a.phase) + ', cantus ' + a.cantus + '. Return here to continue your line.',
    when: (c,a) => validVisit(a), whyNot: () => hasMap() ? 'Choose a phase and cantus from the map' : 'Open Counterpoint first',
    needs: () => hasMap() ? null : ['course.open', {name:'counterpoint'}], gen: () => ({phase:1,cantus:1}),
    run: async (c,a) => {
      const co = CO; if (!co || !validVisit(a)) return null;
      const i = a.phase-1, k = a.cantus-1;
      if (i === co.at && k === pickNow()) { co.map = false; U.course.open = 1; return null; }
      await runPhase(i, false, k); return null;
    } },
  { id: 'course.next', args: {}, label: 'NEXT', icon: 'right', tip: 'The next phase of the course (once your line holds: CHECK it, or SKIP)', when: canNext, needs: () => canNext() ? null : mendOf() ? ['course.mend', {}] : toMend(),
    whyNot: () => CO ? 'Check your line first: CHECK, or SKIP to go on' : noCourse, gen: () => ({}),
    run: async () => { const co = CO; if (!co) return null; if (!co.passed[co.at] && A.courseGuide()?.ok) checkNow(); if (co.at >= co.phases.length - 1) { finish(); return null; } await runPhase(co.at + 1); return null; } },
  { id: 'course.skip', args: {}, label: 'SKIP', icon: 'jump', tip: 'Go on to the next phase without the check', when: has, whyNot: noCourse, gen: () => ({}),
    run: async () => { const co = CO; if (!co) return null; note(p => { if (p.done[co.at] !== 'passed') p.done[co.at] = 'skipped'; });
      if (co.at >= co.phases.length - 1) { finish(); return null; } await runPhase(co.at + 1); return null; } },
  { id: 'course.back', args: {}, label: 'BACK', icon: 'left', tip: 'Return to the previous phase, each cantus keeping its own line', when: () => !!CO && CO.at > 0, whyNot: () => CO ? 'At the first phase' : noCourse, gen: () => ({}),
    run: async () => { const co = CO; if (!co) return null;
      // Map visits are independent of the previous page in undo history.
      if (co.jump === co.at) { const i = co.at-1; await runPhase(i, false, co.pick[i] || 0); return null; }
      hush(); saveLine(); const mark = co.marks[co.at]; let n = 0; while (Doc.history.length > mark && Doc.canUndo() && n++ < 400) A.undo();
      if (co.marks[co.at - 1] == null) { const prev = co.at - 1; co.at = -1; await runPhase(prev, true); return null; } // (resumed past it: it runs afresh)
      co.at--; co.passed[co.at] = false; fresh(); note(); Host.say('BACK TO ' + (co.at + 1) + ' OF ' + co.phases.length + ': ' + co.phases[co.at].title); return null; } },
  { id: 'course.cantus', args: {}, label: 'NEW CANTUS', icon: 'dice', tip: () => { const p = ph(); return 'Another cantus to write against' + (p && p.choices.length ? ' (' + ((pickNow() + 1) % (p.choices.length + 1) + 1) + ' of ' + (p.choices.length + 1) + ')' : '') + (CO?.name === 'counterpoint' ? ': return to a cantus to resume its line' : ': your line starts again'); },
    when: () => { const p = ph(); return !!p && !!p.task && p.choices.length > 0; }, whyNot: () => CO ? 'This phase has one cantus' : noCourse, gen: () => ({}),
    run: async () => { const co = CO, p = ph(); if (!co || !p) return null; hush(); saveLine(); const k = (pickNow() + 1) % (p.choices.length + 1), h0 = Doc.history.length;
      Doc.seal(); Doc.begin(); let r, restored = false; running++; try { r = await sess.run(choiceSrc(p, k)); if (r.ok) { rememberCantus(p,k); restored = restoreLine(co.at,k); } } finally { running--; Doc.end(); }
      Doc.collapse(h0, 'NEW CANTUS');
      if (!r.ok) { Host.say('THAT CANTUS COULD NOT BE WRITTEN: ' + r.error); return null; }
      co.pick[co.at] = k; co.passed[co.at] = false; const open = U.course.open, shown = U.course.shown; fresh(); U.course.open = open; U.course.shown = shown; note();
      Host.say('CANTUS ' + (k + 1) + ' OF ' + (p.choices.length + 1) + (restored ? ': LINE RESTORED' : p.choices[k - 1] && p.choices[k - 1].mend ? ': TRY CHANGING ONE NOTE' : ': READY TO WRITE')); return null; } },
  { id: 'course.hear', args: { which: 'str?' }, label: (c, a) => WHICH(a) === 'task' ? 'HEAR MINE' : 'HEAR', icon: 'speaker', tip: (c, a) => WHICH(a) === 'task' ? 'Hear the cantus and your line together, once through, on the mixer' : 'Hear the example: its two voices together, once through, on the mixer',
    when: (c, a) => { const p = ph(); return !!p && (WHICH(a) === 'task' ? !!p.task : !!p.example); }, whyNot: () => CO ? 'Nothing to hear in this phase' : noCourse, gen: () => ({}),
    run: (c, a) => { const w = WHICH(a); if (hear(w)) Host.say(w === 'task' ? 'HEARING YOUR LINE OVER THE CANTUS' : 'HEARING THE EXAMPLE'); } },
  { id: 'course.show', args: { which: 'str?' }, label: (c, a) => WHICH(a) === 'task' ? 'WRITE' : 'SHOW', icon: 'pPattern', tip: (c, a) => WHICH(a) === 'task' ? 'Write your line on NOTES, the cantus shown under it' : 'See the example on NOTES: both voices, the intervals figured',
    when: (c, a) => { const p = ph(); return !!p && (WHICH(a) === 'task' ? !!p.task : !!p.example); }, whyNot: () => CO ? 'Nothing to show in this phase' : noCourse, gen: () => ({}),
    run: (c, a) => show(WHICH(a)) },
  { id: 'course.mark', args: { number: 'int' }, label: 'MARK', icon: 'check',
    tip: (c,a) => 'Read mark ' + a.number, gen: () => ({number:1}),
    when: (c,a) => { invalidate(); return !!CO && U.course.mark >= 0 && !!U.course.marks[a.number-1]; },
    whyNot: () => 'Check your line first and choose a numbered mark',
    run: (c,a) => {
      U.course.mark = a.number-1; U.course.target = null; U.course.open = 1;
      if (U.lo) delete U.lo.scr['course.words'];
    } },
  { id: 'course.staff', args: {}, label: 'STAFF', icon:'chord', tip: 'Switch between reading both voices and editing the notes',
    when: () => !!A.courseScore(), gen: () => ({}),
    run: () => {
      if (!U.lo.on) { U.course.lanes = !U.course.lanes; return; }
      U.course.staffTouch = !U.course.staffTouch;
      if (!U.course.staffTouch && U.course.target) U.course.target.pending=true;
    } },
  { id: 'course.read', args: { step:'int' }, label:'READ', noIcon:'tap a note on the staff', tip:'Locate this step on the roll and the keys',
    when: (c,a) => !!A.courseScore() && a.step >= 0 && a.step < 64, gen: () => ({step:0}),
    run: (c,a) => {
      const score=A.courseScore(); if (!score) return;
      const at=a.step, notes=notesOf(U.track);
      const idxs=notes.flatMap((x,i)=>x.s<=at && at<x.s+x.l ? [i] : []);
      const pitch=notes[idxs[0]]?.n ?? [...score.cf,...score.cp].find(x=>x.s<=at && at<x.s+x.l)?.n ?? 60;
      C.exec('sel.set',{idxs});
      U.course.target={at,pitch,pending:true};
    } },
  { id: 'course.find', args: {}, label: 'FIND', icon: 'pPattern',
    tip: 'Find this mark on the grid and select the sounding oboe note',
    when: () => { invalidate(); return !!CO && U.course.mark >= 0; },
    whyNot: () => 'Check your line first and choose a numbered mark', gen: () => ({}),
    run: () => {
      const mark = U.course.marks[U.course.mark];
      if (!mark) return;
      Host.say(''); // The mark strip now tells the player where to look.
      show('task');
      U.course.lanes=false;
      U.roll.view = 0;
      const [ct,lt] = pair('task'), notes = notesOf(lt), at = mark.at;
      // A suspension may begin before the mark. In a gap leave the grid
      // ready to draw and use the cello for vertical positioning.
      const idxs = notes.flatMap((x,i) => x.s <= at && at < x.s+x.l ? [i] : []);
      const pitch = notes[idxs[0]]?.n ?? notesOf(ct).find(x => x.s <= at && at < x.s+x.l)?.n ?? 60;
      C.exec(idxs.length ? 'roll.select' : 'roll.draw',{});
      C.exec('sel.set',{idxs});
      U.course.target = {at,pitch,pending:true};
    } },
  { id: 'course.restore', args: {}, label: 'RESTORE CELLO', icon: 'undo', writes: ['tracks.*.patterns','tracks.*.cur','scenes.*.pats'],
    tip: 'Restore the fixed cello melody and keep your oboe line',
    when: () => !!celloState(), whyNot: () => 'The cello already plays the fixed melody', gen: () => ({}),
    run: () => {
      const changed = celloState(); if (!changed) return;
      const t = pair('task')[0], tr = M.song.tracks[t], original = changed.original;
      const p = celloSlot() ?? original.pattern;
      const ops = [], set = window.S88Ops.set;
      if (!tr.patterns[p]) {
        const scene = taskScene(), index = tr.patterns.length;
        if (index >= window.S88Edits.PATTERNS_MAX || scene < 0) {
          Host.say('Undo the deleted pattern or choose a cello pattern in Yours.'); return;
        }
        const pat = window.S88Edits.newPattern('CANTUS',original.len);
        pat.notes = original.notes.map(n => ({...n}));
        return [window.S88Ops.insert(['tracks',t,'patterns'],index,pat),
          set(['tracks',t,'cur'],index), set(['scenes',scene,'pats',t],index)];
      }
      if (p !== (tr.cur || 0)) ops.push(set(['tracks',t,'cur'],p));
      if (tr.patterns[p].len !== original.len) ops.push(...window.S88Edits.setPatternLength(M.song,t,p,original.len)); // (its lanes and SUBs with it)
      const notes = tr.patterns[p].notes.slice().sort((a,b) => a.s-b.s);
      if (firstDifference(original.notes,notes) >= 0)
        ops.push(set(['tracks',t,'patterns',p,'notes'],original.notes.map(n => ({...n}))));
      return ops;
    } },
  { id: 'course.check', args: {}, label: 'CHECK', icon: 'check', tip: 'Show one place to revise and explain why', when: () => !!(ph() || { check: 0 }).check,
    whyNot: () => CO ? 'Nothing to check in this phase: NEXT goes on' : noCourse, gen: () => ({}),
    run: () => { const r = checkNow(); if (r) Host.say(r.ok ? 'IT HOLDS' : U.course.lines.join(' ').slice(0, 160)); } },
  { id: 'course.mend', args: { k: 'int?' }, label: 'MOVE NOTE', icon: 'pencil', tip: () => { const m = mendOf(); return m ? 'Move ' + m.text.toLowerCase().replace(/^(\w+)/, s => s.toUpperCase()) + ': it clears mark ' + (m.mark + 1) + ' (UNDO takes it back)' : 'Move the suggested note, then check again'; },
    when: (c, a) => !!CO && !!mendOf(a.k), needs: () => mendOf() ? null : toMend(), whyNot: () => CO ? (U.course.checked ? 'Try moving the note by hand' : 'Choose Check to see a suggestion') : noCourse, gen: () => ({}),
    run: (c, a) => { const m = mendOf(a.k); if (!m) return; const [, lt] = pair('task'), cur = notesOf(lt)[m.i];
      if (!cur || cur.n !== m.from || cur.s !== m.s) { checkNow(); Host.say('YOUR LINE HAS CHANGED: CHECKED AGAIN'); return; }
      if (U.track !== lt) C.exec('track.select', { t: lt });
      const h0 = Doc.history.length; C.exec('note.edit', { i: m.i, n: m.to }); if (Doc.history.length > h0) Doc.history[Doc.history.length - 1].label = 'COURSE: MOVE NOTE';
      const r = checkNow(); Host.say('Moved one note. Undo to compare.'); } },
  { id: 'course.card', args: { open: 'bool?' }, label: () => U.course.open ? 'TUCK' : 'CARD', icon: 'fold', tip: () => U.course.open ? 'Tuck the card into a strip while you work' : 'Bring the card back', when: has, whyNot: noCourse, gen: () => ({}),
    run: (c, a) => { U.course.open = a.open === undefined ? (U.course.open ? 0 : 1) : a.open ? 1 : 0; } },
  { id: 'course.place', args: { s: 'int', n: 'int' }, label: 'PLACE A NOTE', noIcon: 'a place on the grid', writes: ['tracks.*.patterns.*.notes'],
    tip: (c, a) => 'Put ' + CP.noteName(a.n | 0) + ' here, or tap it again to take it out',
    when: (c, a) => { const g = A.fuxGrid('task'); return !!g && g.slots.includes(a.s) && Number.isInteger(a.n) && a.n >= 0 && a.n < 128; },
    whyNot: () => fuxOn() ? 'Tap a place in a bar of the grid' : 'Open the FUX studio first', gen: () => { const g = A.fuxGrid('task'); return g ? { s: g.slots[0], n: g.cols[0].n + 12 } : null; },
    run: (c, a) => { const g = A.fuxGrid('task'); if (!g) return;
      const tr = M.song.tracks[g.lt], k = tr.cur || 0, was = tr.patterns[k].notes.find(x => x.s === a.s), on = !was || was.n !== a.n;
      if (on) { try { if (M.start) M.start(); M.noteOn(g.lt, a.n, 100); setTimeout(() => { try { M.noteOff(g.lt, a.n); } catch (e) { /* no engine */ } }, 350); } catch (e) { /* no engine */ } }
      return [window.S88Ops.set(['tracks', g.lt, 'patterns', k, 'notes'], struck(g, a.s, a.n))]; } },
  { id: 'course.stop', args: {}, label: 'STOP', icon: 'stop', tip: 'Leave the course: what it made and what you wrote stay, and where you were (RESUME)', when: has, whyNot: noCourse, gen: () => ({}),
    run: () => leave() },
]);

/** the course left, where it was kept (RESUME goes back there) @param {string} [why] */
const leave = why => { const co = CO; if (!co) return; hush(); pickNow(); saveLine(); note(); CO = null; fresh(); U.course.open = 0; Host.say('LEFT ' + co.title + ' AT PHASE ' + (co.at + 1) + (why || '') + '. WHAT IT MADE STAYS: UNDO STEPS BACK.'); };
// another song put in place of the course's (a disk opened, a script run, an empty song) leaves the course, as its STOP
// does: the card would say a phase of a song no longer there. (A phase's own run makes the course's song: not that.)
let running = 0;
const setSong0 = A.setSong;
A.setSong = (json, name, o) => { if (CO && !running) leave(': ANOTHER SONG CAME IN'); return setSong0(json, name, o); };

// ============================================================ what the screens and the console read
A.courses = () => COURSES.slice();
/** what is done of a course, kept between visits: phases passed and skipped, where it was left (-1: nowhere to resume) */
A.courseProgress = name => { const p = progOf(name), d = Object.values(p.done); return { passed: d.filter(x => x === 'passed').length, skipped: d.filter(x => x === 'skipped').length, at: leftAt(name), finished: !!p.end, kept: !!kept[name], done: Object.assign({}, p.done) }; };
/** the course under way, as the card shows it */
A.course = () => { invalidate(); const co = CO; if (!co) return null; const p = co.phases[co.at], kp = progOf(co.name), left = leftAt(co.name);
  return { map: !!co.map, name: co.name, title: co.title, at: co.at, phases: co.phases.length, phase: p ? p.title : '', cues: p ? p.cues : [], card: p ? p.card.slice() : [], task: p ? p.task : '', check: p ? p.check : 0,
    example: !!(p && p.example), passed: !!co.passed[co.at], next: canNext(), exampleOk: !!co.exOk[co.at], voices: co.voices.slice(),
    cantus: p ? pickNow() : 0, cantusOf: p ? p.choices.length + 1 : 1, restore: !!celloState(), mend: !!mendOf(), resume: left > co.at && co.at === 0 ? left : -1, done: kp.done[co.at] || '' }; };
/** The staff, keyboard and interval readout share the same half-open note boundaries as the roll. */
A.courseCue=()=>{
  const start=U.course.demoAt, count=ph()?.cues.length;
  if (start==null || !count || U.course.shown!=='example') return -1;
  return Math.min(count-1,Math.max(0,Math.floor((Host.now()-start)/cueTime)));
};
A.courseScore = () => {
  if (CO?.name !== 'counterpoint' || !U.course.shown || U.page !== 'notes') return null;
  invalidate();
  const [c,l]=pair(U.course.shown);
  if (U.track!==c && U.track!==l) return null;
  const cf=notesOf(c), cp=notesOf(l), at=U.course.target?.at ?? -1;
  const keys=[...cf,...cp].filter(n=>n.s<=at && at<n.s+n.l).map(n=>n.n);
  const interval=keys.length===2 ? CP.verticals(cf,cp,true).reverse().find(v=>v.at<=at) : undefined;
  return {cf,cp,at,keys,interval};
};
A.courseOverlay = () => {
  invalidate(); const co = CO, p = ph(); if (!co || !p || !U.course.shown) return null;
  const [ct, lt] = pair(U.course.shown); if (U.track !== lt && U.track !== ct) return null;
  const other = U.track === lt ? ct : lt, cf = notesOf(ct), cp = notesOf(lt);
  const ex = U.course.shown === 'example' && p.example, marks = ex ? (p.example && p.example.species ? judge(ct, lt, p.example.species).marks : []) : U.course.marks;
  const sp = ex ? (p.example ? p.example.species : 0) : p.check;
  return { other, notes: notesOf(other), verts: own(sp) ? judge(ct, lt, sp).verts : CP.verticals(cf, cp, co.name==='counterpoint'), marks, cf: ct, cp: lt };
};
/** the card in words, for the console and a screen reader */
A.courseText = () => { const c = A.course(); if (!c) return []; const out = [c.title + ', ' + (c.at + 1) + ' OF ' + c.phases + ': ' + c.phase].concat(c.card);
  if (c.task) out.push('YOUR TURN: ' + c.task); return out.concat(U.course.lines); };
A.courseParse = parse; // (the tests' and the tools': a course's text read as the runner reads it)

// ============================================================ FUX: the course as a room that flows
// The FUX studio (ui/spl/studios/fux.spl) writes the line on a grid of its own, not on NOTES: a column a cantus note
// (a bar, as Fux wrote it), a row a note of the key, and in each column the places the species strikes: one whole note,
// two halves, four quarters, one struck halfway and held over the bar line, or (the florid) any quarter. A tap puts a
// note there, again takes it out, another pitch moves it; a note lasts its place, or (held over, florid) up to the
// next. The rules run on every change: the interval under each note, a bar good or not, the first broken rule in plain
// words. The pair loops on its scene the while (YOURS); SHOW ME plays the example once round in its place, then yours.
const GRAIN = /** @type {Record<number, number>} */ ({ 1: 8, 2: 4, 3: 2, 4: 4, 5: 2 });
/** the species a phase's check stands for (a named set of rules: its species) @param {number | string} c */
const speciesOf = c => typeof c === 'string' ? (CP.RULESETS[c] ? CP.RULESETS[c].species : 1) : Math.max(1, Math.min(5, Number(c) || 1));
const fuxOn = () => !!CO && CO.name === 'counterpoint' && CO.at >= 0 && !!U.room && !!U.room.id;
/** @type {{ on: boolean, p0: number, len: number }} */ const demo = { on: false, p0: -1, len: 0 };
let looped = false;
/** a rule broken, in a plain sentence for the room (the bar counted from 1) @param {CPMark} m @param {number} sp */
const plain = (m, sp) => {
  const bar = 'Bar ' + Math.max(1, m.unit) + ': ', t = m.text;
  const kind = /OCTAVE/.test(t) ? 'octaves' : /UNISON/.test(t) ? 'unisons' : 'fifths';
  switch (m.rule) {
    case 'dissonance': return /OFF THE BEAT/.test(t) ? bar + 'a clash off the beat must pass by step.' : sp > 1 ? bar + 'a clash on the beat. Make it a 3, 5, 6 or 8.' : bar + 'a clash. Pick a 3, 5, 6 or 8 above the cantus.';
    case 'parallel': return bar + 'two ' + kind + ' in a row. Move one note.';
    case 'hidden': return bar + 'both voices move one way into a 5 or 8. Go the other way.';
    case 'unison': return bar + 'a unison in the middle. Keep unisons for the ends.';
    case 'cross': return bar + 'your line dips under the cantus. Keep it above.';
    case 'begin': return 'Start on a 1, 5 or 8 above the cantus.';
    case 'end': return 'End on the same note as the cantus, or an octave above.';
    case 'cadence': return bar + 'come home by step, B up to C over D down to C.';
    case 'repeat': return sp === 4 ? bar + 'the same note struck again. Hold it over or move.' : bar + 'the same note twice. Move to another.';
    case 'leap': return bar + 'that leap is awkward to sing. Try a smaller one.';
    case 'recover': return bar + 'after a big leap, step back the other way.';
    case 'leaps': return bar + 'too many leaps in a row. Move by step.';
    case 'range': return 'Your line spans more than a tenth. Bring it closer.';
    case 'apart': return bar + 'the voices are more than a twelfth apart.';
    case 'key': return bar + 'that note is not in the key.';
    case 'suspension': return bar + 'a held clash must fall a step to a 3 or 6.';
    case 'count': case 'rhythm': return /MIX AT LEAST/.test(t) ? 'Mix the lengths: some quarters, some halves.' : /LAST NOTE|AT THE END/.test(t) ? 'Put one long note in the last bar.' : bar + 'fill each place in this bar.';
    default: return bar + t.charAt(0) + t.slice(1).toLowerCase().replace(/: /g, '. ').replace(/\.?$/, '.');
  }
};
/** the rule broken, in a word under its column @param {string} rule */
const TAG = /** @type {Record<string, string>} */ ({ dissonance: 'CLASH', parallel: 'PARALLEL', hidden: 'HIDDEN', unison: 'UNISON', cross: 'CROSSED', begin: 'START', end: 'END', cadence: 'CADENCE',
  repeat: 'REPEAT', leap: 'LEAP', recover: 'STEP BACK', leaps: 'LEAPS', range: 'RANGE', apart: 'TOO FAR', key: 'KEY', suspension: 'RESOLVE', count: 'NOTES', rhythm: 'NOTES' });
/** @type {any} */ let fuxMemo = null; let fuxKey = '';
/** the FUX grid as it stands: the cantus a column a note, the places to strike, the rows, the line, the intervals, the
 * bars good, the first rule broken. TASK: yours (the lesson's count); else what is shown (the example during SHOW ME)
 * @param {'task' | 'example'} [want] */
A.fuxGrid = want => {
  const co = CO, p = ph(); if (!fuxOn() || !co || !p || running) return null;
  const which = want || (demo.on && p.example ? 'example' : 'task'), [ct, lt] = pair(which);
  const coachMode = U.room.coach || 'guide';
  const key = which + '|' + co.at + '|' + coachMode + '|' + JSON.stringify([notesOf(ct), notesOf(lt), M.song.key, M.song.scale]);
  if (fuxMemo && key === fuxKey) return fuxMemo;
  const cf = notesOf(ct).sort((a, b) => a.s - b.s), cp = notesOf(lt).sort((a, b) => a.s - b.s);
  if (cf.length < 2) return null;
  const rules = which === 'example' ? (p.example ? p.example.species : 0) : p.check, sp = speciesOf(rules || 1), g = GRAIN[sp], last = cf.length - 1, end = cf[last].s + cf[last].l;
  const cols = cf.map((c, u) => ({ s: c.s, l: c.l, n: c.n, slots: u === last ? [c.s] : sp === 4 ? [c.s + c.l / 2] : Array.from({ length: Math.max(1, Math.round(c.l / g)) }, (_, k) => c.s + k * g) }));
  const slots = cols.flatMap(c => c.slots);
  const pcs = /** @type {number[]} */ (window.S88Phrase && window.S88Phrase.scaleOf ? /** @type {any} */ (window.S88Phrase).scaleOf(M.song.key | 0, M.song.scale || 'MAJOR') : [0, 2, 4, 5, 7, 9, 11].map(i => (i + (M.song.key | 0)) % 12));
  const lo = Math.min(...cf.map(c => c.n), ...cp.map(c => c.n)), hi = Math.max(Math.max(...cf.map(c => c.n)) + 17, lo + 24, ...cp.map(c => c.n));
  const rows = /** @type {number[]} */ ([]); for (let n = hi; n >= lo; --n) if (pcs.includes(((n % 12) + 12) % 12) || cf.some(c => c.n === n) || cp.some(c => c.n === n)) rows.push(n);
  const r = rules ? CP.check({ cf, cp, species: rules, key: M.song.key, scale: M.song.scale }) : { ok: true, marks: [] };
  const verts = CP.verticals(cf, cp).filter((/** @type {CPVert} */ v) => cp.some(x => v.at >= x.s && v.at < x.s + x.l));
  const lastOn = cp.length ? cp[cp.length - 1].s : -1, closed = cp.some(x => x.s === cf[last].s);
  const filled = cols.map((c, u) => sp === 5 ? cp.some(x => x.s < c.s + c.l && x.s + x.l > c.s) : c.slots.every((s, k) => cp.some(x => x.s === s) || (u === 0 && k === 0 && sp > 1 && sp < 4)));
  // (while you write, what lies ahead of your last note is not yet wrong: a place still to strike, the close)
  const ahead = (/** @type {CPMark} */ m) => !closed && (m.at > lastOn || (['count', 'rhythm'].includes(m.rule) && !/EXTRA|SHORTEN|ONE LONG/.test(m.text)) || (m.at === lastOn && /OFF THE BEAT/.test(m.text)));
  const live = /** @type {CPMark[]} */ (r.marks).filter(m => m.rule !== 'empty' && !ahead(m));
  const bad = cols.map((c, u) => live.filter(m => m.unit === u + 1));
  const bars = cols.map((c, u) => ({ ok: filled[u] && !bad[u].length, filled: filled[u], tag: bad[u].length ? TAG[bad[u][0].rule] || 'LOOK' : '' }));
  const issue = live[0] || null, next = filled.indexOf(false);
  // Lookahead coach: compute viable ghost paths, traps, and backtrack escape bar (cached in fuxMemo)
  const pathInfo = (which === 'task' && !r.ok && rules && CP.paths)
    ? CP.paths({ cf, cp, species: rules, key: M.song.key, scale: M.song.scale, slots, rows, grain: g })
    : { at: -1, unit: 0, ghosts: [], deadEnd: false, backtrack: null, best: null };
  const showGhosts = which === 'task' && !r.ok && (coachMode === 'guide' || (coachMode === 'hint' && (!!issue || pathInfo.deadEnd)));
  const coach = Object.assign({ mode: coachMode, showGhosts }, pathInfo);
  const say = r.ok ? 'Every bar holds. Listen to the two lines.'
    : coach.deadEnd && coach.backtrack ? coach.backtrack.text
    : issue ? plain(issue, sp)
    : next >= 0 ? (next === 0 && !cp.length ? 'Tap the grid above bar 1 to put your first note.'
      : showGhosts && coach.best ? 'Next: bar ' + (next + 1) + '. Green ghosts lead forward; hover one to preview ahead.'
      : 'Next: bar ' + (next + 1) + '.')
    : '';
  if (which === 'task' && r.ok && !co.passed[co.at]) { co.passed[co.at] = true; note(q => { q.done[co.at] = 'passed'; (q.solved ||= {})[exerciseKey(p, pickNow())] = true; }); }
  fuxKey = key;
  return fuxMemo = { which, species: sp, grain: g, end, cols, slots, rows, cf, cp, ct, lt, verts, marks: live, bars, issue, say, coach, ok: !!r.ok,
    have: r.ok ? cols.length : bars.filter(b => b.ok).length, need: cols.length, demo: which === 'example' };
};
/** Backtrack Fux line to the earliest bar with a viable escape path (one undo step) */
/** @type {any} */ (A).fuxBacktrack = () => {
  const g = A.fuxGrid('task');
  if (!g || !g.coach || !g.coach.backtrack) return [];
  const bt = g.coach.backtrack, tr = M.song.tracks[g.lt], pi = tr.cur || 0;
  const kept = (tr.patterns[pi].notes || []).filter((/** @type {Note} */ x) => x.s < bt.at);
  fuxMemo = null;
  Host.say('Backtracked to bar ' + bt.unit + ' — try a glowing green note');
  return [window.S88Ops.set(['tracks', g.lt, 'patterns', pi, 'notes'], kept)];
};
/** Audition the current clash or frontier bar followed by a clean legal resolution (does not edit the song) */
/** @type {any} */ (A).fuxHearFix = () => {
  const g = A.fuxGrid('task');
  if (!g || !M.song.tracks[g.ct] || !M.song.tracks[g.lt]) return false;
  const targetAt = g.issue ? g.issue.at : g.coach && g.coach.backtrack ? g.coach.backtrack.at : g.coach && g.coach.at >= 0 ? g.coach.at : g.cols[0].s;
  const cfNote = g.cf.find((/** @type {any} */ c) => targetAt >= c.s && targetAt < c.s + c.l) || g.cf[0];
  const fixPitch = g.coach && g.coach.backtrack ? g.coach.backtrack.alt
    : g.coach && g.coach.best ? g.coach.best.n
    : cfNote.n + 7;
  const playPair = (/** @type {number} */ delay, /** @type {number} */ cfN, /** @type {number} */ cpN) => {
    setTimeout(() => {
      try {
        if (M.start) M.start();
        if (M.noteOn) { M.noteOn(g.ct, cfN, 86); M.noteOn(g.lt, cpN, 98); }
      } catch (e) { /* headless */ }
      setTimeout(() => {
        try { if (M.noteOff) { M.noteOff(g.ct, cfN); M.noteOff(g.lt, cpN); } } catch (e) { /* headless */ }
      }, 360);
    }, delay);
  };
  const curNote = g.cp.find((/** @type {any} */ x) => x.s === targetAt);
  if (curNote && curNote.n !== fixPitch) {
    playPair(0, cfNote.n, curNote.n);
    playPair(480, cfNote.n, fixPitch);
    Host.say('Hearing yours (' + CP.noteName(curNote.n) + ') then clean resolution (' + CP.noteName(fixPitch) + ')');
  } else {
    playPair(0, cfNote.n, fixPitch);
    Host.say('Hearing suggested note ' + CP.noteName(fixPitch) + ' over ' + CP.noteName(cfNote.n));
  }
  return true;
};
/** the line with a note struck at S on N, or taken out (struck there on N already): each note's length its place's, or
 * held to the next (the fourth and fifth species, a whole note at most); the last bar one note to the end
 * @param {any} gr @param {number} s @param {number} n @returns {Note[]} */
const struck = (gr, s, n) => {
  const tr = M.song.tracks[gr.lt], had = /** @type {Note[]} */ (tr.patterns[tr.cur || 0].notes), at = had.find(x => x.s === s);
  let on = had.filter(x => x.s !== s).map(x => ({ s: x.s, n: x.n, v: x.v || 100 }));
  if (!at || at.n !== n) on.push({ s, n, v: (at && at.v) || 100 });
  on = on.filter(x => gr.slots.includes(x.s) || gr.species === 5).sort((a, b) => a.s - b.s);
  const fin = gr.cols[gr.cols.length - 1].s, cap = gr.species >= 4 ? gr.cols[0].l : gr.grain;
  const barEnd = (/** @type {number} */ t) => { const c = gr.cols.find((/** @type {any} */ q) => t >= q.s && t < q.s + q.l); return c ? c.s + c.l : gr.end; };
  return on.map((x, i) => ({ s: x.s, n: x.n, v: x.v, l: x.s >= fin ? gr.end - x.s : Math.min(on[i + 1] ? on[i + 1].s : gr.species === 5 ? barEnd(x.s) : gr.end, gr.end, x.s + cap) - x.s })); // (a florid line's last note so far: to its bar line)
};
/** the pair a scene of, launched on the transport and going round: the example's or yours @param {string} which */
const launch = which => {
  const nm = (SCENES.find(x => x[0] === which) || ['', ''])[1]; let k = M.song.scenes.findIndex(x => x.name === nm);
  if (k < 0) { const ops = sceneOps(); if (ops.length) Doc.dispatch(ops, { label: 'COURSE: ITS SCENES' }); k = M.song.scenes.findIndex(x => x.name === nm); }
  if (k < 0) return false;
  try { if (M.start) M.start(); if (M.flush) M.flush(); if (M.call) M.call('launchScene', M.song.scenes[k].id); if (M.transport) M.transport.mode = 'PATTERN'; if (!A.playing()) { M.play(); A.followEngine(); } } catch (e) { return false; }
  return true;
};
/** each frame while FUX's lesson flows: yours going round, and SHOW ME's example once round, then yours again */
A.fuxLoop = () => {
  if (!fuxOn() || running) return;
  const T = M.transport;
  if (demo.on) {
    if (!A.playing()) { demo.on = false; looped = false; return; }
    if (demo.p0 < 0) { demo.p0 = T ? T.posSteps : 0; return; }
    if (T && T.posSteps - demo.p0 >= demo.len) { demo.on = false; looped = launch('task'); }
    return;
  }
  if (!A.playing()) { looped = false; if (!U.room.paused) looped = launch('task'); return; }
  if (!looped) looped = launch('task'); // (the transport started some other way: yours, not every track at once)
};
/** SHOW ME: the example, seen and heard once round in place of yours; yours comes back by itself */
A.fuxDemo = () => {
  const p = ph(); if (!fuxOn() || !p || !p.example) return false;
  const [ct, lt] = pair('example'), len = Math.max(...[ct, lt].map(t => { const tr = M.song.tracks[t], q = tr && tr.patterns[tr.cur || 0]; return q ? q.len : 64; }));
  U.room.paused = 0;
  if (!launch('example')) return false;
  Object.assign(demo, { on: true, p0: -1, len }); fuxMemo = null;
  return true;
};
A.fuxShowing = () => demo.on;

// ============================================================ the console's word: course
const K = A.consoleParts;
if (K) {
  const WAYS = /** @type {Record<string, string>} */ ({ next: 'course.next', back: 'course.back', hear: 'course.hear', show: 'course.show', check: 'course.check', skip: 'course.skip', stop: 'course.stop', card: 'course.card', cantus: 'course.cantus', mend: 'course.mend' });
  const offer = () => { const c = A.course(); if (!c) return; /** @type {[string, string][]} */ const ls = [];
    if (c.resume >= 0) ls.push(['RESUME AT ' + (c.resume + 1), 'course resume ' + c.name]);
    if (U.course.mark >= 0) ls.push(['FIND MARK ' + (U.course.mark+1), 'course find']);
    if (c.restore) ls.push(['RESTORE CELLO', 'course restore']);
    if (c.mend) ls.push(['MOVE NOTE', 'course mend']);
    if (c.example) ls.push(['HEAR', 'course hear example']); if (c.task) ls.push(['WRITE', 'course show']); if (c.check) ls.push(['CHECK', 'course check']);
    ls.push([c.at >= c.phases - 1 ? 'FINISH' : 'NEXT', 'course next'], ['SKIP', 'course skip'], ['BACK', 'course back'], ['STOP', 'course stop']); if (K.links) K.links(ls.slice(0, 5)); };
  /** a course's progress in words @param {string} n @param {CCourse} co */
  const said = (n, co) => { const g = A.courseProgress(n); if (!g.kept) return 'NOT BEGUN';
    return (g.finished ? 'FINISHED' : g.at >= 0 ? 'LEFT AT ' + (g.at + 1) + ': ' + (co.phases[g.at] || { title: '' }).title : 'BEGUN') + ', ' + g.passed + ' PASSED' + (g.skipped ? ', ' + g.skipped + ' SKIPPED' : ''); };
  K.COMPLETE.course = words => {
    const [action, phase] = words;
    if (!action) return [...COURSES, 'resume', 'forget', ...(hasMap() ? ['map'] : []), ...(celloState() ? ['restore'] : []), ...(U.course.mark >= 0 ? ['mark','find'] : []), ...(CO ? Object.keys(WAYS) : [])];
    if (action === 'map' && hasMap()) {
      const rows=A.courseMap();
      if (words.length === 1) return rows.map((_,i)=>String(i+1));
      return words.length === 2 ? rows[Number(phase)-1]?.passed.map((_,i)=>String(i+1)) || [] : [];
    }
    if (words.length !== 1) return [];
    if (action === 'mark' && U.course.mark >= 0) return U.course.marks.map((_,i) => String(i+1));
    if (action === 'resume' || action === 'forget') return COURSES.filter(name=>C.when('course.'+action,{name}));
    if (action === 'hear' || action === 'show') return ['example','mine'];
    return COURSES.includes(action) ? ['save'] : [];
  };
  K.WORDS.course = async (/** @type {string[]} */ ws) => {
    const w = (ws[0] || '').toLowerCase();
    if (!w) { /** @type {[string, string][]} */ const ls = [];
      for (const n of COURSES) { const co = await fetchCourse(n); if (!co) continue; K.out('course ' + n + ': ' + co.title + ' (' + co.phases.length + ' PHASES), ' + said(n, co));
        ls.push([n.toUpperCase(), 'course ' + n]); if (A.courseProgress(n).at >= 0) ls.push(['RESUME ' + n.toUpperCase(), 'course resume ' + n]); }
      const c = A.course(); if (c) K.out('UNDER WAY: ' + c.title + ', PHASE ' + (c.at + 1) + ' OF ' + c.phases + '. course next GOES ON');
      if (K.links) K.links(ls); return; }
    if (w === 'map') {
      if (!hasMap()) return K.err('Open Counterpoint first.');
      if (ws.length === 1) {
        A.courseMap().forEach((row,i) => K.out((i+1) + '  ' + row.title + '   ' + row.passed.filter(Boolean).length + '/' + row.passed.length + ' passed'));
        K.out('Try course map 7 2 for fourth species, cantus 2.');
        if (!CO?.map) await C.exec('course.map', {});
        return;
      }
      const args = {phase:Number(ws[1]), cantus:Number(ws[2] ?? 1)};
      if (ws.length > 3 || !validVisit(args)) return K.err('Choose a phase and cantus. Try course map 7 2.');
      await C.exec('course.visit', args); for (const line of A.courseText().slice(1)) K.out(line); offer(); return;
    }
    if (w === 'resume' || w === 'forget') { const c = A.course(), n = (ws[1] || (c ? c.name : COURSES[0])).toLowerCase(), id = 'course.' + w;
      if (!C.when(id, { name: n })) return K.err((C.whyNot(id, { name: n }) || 'NOT NOW').toUpperCase());
      await C.exec(id, { name: n }, { confirmed: true }); if (w === 'forget') { K.out('FORGOT ' + n.toUpperCase() + '. course ' + n + ' BEGINS IT AGAIN'); return; }
      for (const l of A.courseText().slice(1)) K.out(l); offer(); return; }
    if (w === 'mark' || w === 'find') {
      const number = ws[1] == null ? U.course.mark+1 : Number(ws[1]);
      if (ws.length > 2 || !Number.isInteger(number) || !C.when('course.mark',{number}))
        return K.err('Choose a mark from the last check.');
      C.exec('course.mark',{number});
      K.out(U.course.lines[number]);
      if (w === 'find') C.exec('course.find',{});
      offer(); return;
    }
    if (w === 'restore' && celloState()) { await C.exec('course.restore', {}); if (!celloState()) K.out('Cello restored. Choose Check.'); offer(); return; }
    if (WAYS[w]) { const a = /** @type {Record<string, any>} */ ({}); if ((w === 'hear' || w === 'show') && ws[1]) a.which = ws[1].toLowerCase() === 'mine' ? 'task' : ws[1].toLowerCase();
      if (w === 'mend' && ws[1]) a.k = Number(ws[1]) - 1;
      if (!C.when(WAYS[w], a)) return K.err((C.whyNot(WAYS[w], a) || 'NOT NOW').toUpperCase());
      await C.exec(WAYS[w], a); if (A.course()) { for (const l of w === 'check' || w === 'mend' ? U.course.lines : A.courseText().slice(1)) K.out(l); offer(); } else K.out('THE COURSE IS OVER. course LISTS THEM.'); return; }
    if (!COURSES.includes(w)) return K.err('NO COURSE CALLED ' + w.toUpperCase() + '. course LISTS THEM');
    if (ws.length > 1) {
      if (ws.length !== 2 || ws[1].toLowerCase() !== 'save') return K.err('Try course ' + w + ' save to keep a copy first.');
      if (!await begin(w, 0, true)) return;
    } else await C.exec('course.open', { name: w });
    for (const l of A.courseText().slice(1)) K.out(l); offer();
  };
  // a course under way: next and back alone go on and back, as course next and course back (the console's cursor: > and <)
  K.before.push(async line => { const w = line.trim().toLowerCase(); if (!CO || (w !== 'next' && w !== 'back')) return false;
    K.out('= course ' + w); await K.WORDS.course([w], 'course ' + w); return true; });
  K.reset.push(() => { /* (a course outlives the console's session: it has its own) */ });
}
})();
