// STELLATE 88: LO-RES NOTES (spec 13.6, 13.7). One track's pattern, one thing at a time; the VIEW button lists the
// rest. NOTES: a drum track as a 1980 drum machine has it (choose a pad, its sixteen steps as big keys, a TOOL for
// accents and loudness), a pitched track as a piano roll a finger can use (the scale's rows; drag the keys up and down
// to move through the octaves, a flick carries on and settles on a whole row; tap to draw or take away, drag to draw
// longer or move; SELECT, then the EDIT view's tools). STEPS: a mono track's steps. EDIT: what to do with the
// notes selected. LANES: velocity and the lanes, drawn with a finger. MANGLES: the pattern's chain. PATTERN and TRACK:
// their settings.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const ZOOM = [[10, 10], [16, 14], [24, 22]]; // a cell: [step width, row height]
const LENS = [1, 2, 4, 8, 16];
// the piano roll has no scroll bar (the scroll lint, tests/ui/scroll.js, is told why): it is panned directly, the keys
// dragged (a flick glides) and named as a ruler is; a bar a finger wide would take two of its eight rows
K.SCROLL_EXEMPT['^lo\\.n\\.(keys|grid)$'] = "LO-RES's piano roll: panned directly by its keys, which name the rows; a finger-wide bar would take two of eight rows";
const DTOOLS = ['HIT', 'ACCENT', 'ACCENT ALL', 'LOUDNESS', 'SUB', 'MUTE', 'SOLO'], FLAGS = ['TIE', 'SLIDE', 'ACCENT'];
const E=window.S88Edits;
// Follow the player's choices across eight-step pages and the shared flag row.
LO.stepFlag=cmd=>FLAGS.indexOf(cmd.split('.').at(-1)?.toUpperCase()||'');
LO.stepPrompt = ({focus,marks,hint}) => {
  if (focus.startsWith('trk.')) return {id:'',hint:'Choose track '+(Number(focus.slice(4))+1)+'.'};
  if (!focus) return {id:'',hint:'Choose MONO in Sound.'};
  if (focus==='pat.view.1') return {id:'lo.n.view',hint:'Tap here for Steps.'};
  if (focus==='st.accent' && !marks.length) return {id:'lo.n.sp0',hint:'Tap to add a note.'};
  if (focus==='st.gate' && hint && !marks.length) return {id:'lo.n.sp0',hint:'Tap two side by side.'};
  const start=8*U.lo.page, step=marks.find(n=>n>=start && n<start+8);
  if (marks.length && step==null) return {id:'lo.n.pg'+(marks[0]<start?'L':'R'),hint:'Go to step '+(marks[0]+1)+'.'};
  const tool=LO.stepFlag(focus);
  if (tool>=0 && activeTool(false)!==tool) return {id:'lo.n.tool',tool,hint:'Choose '+FLAGS[tool]+'.'};
  const col=step==null?0:step-start;
  return {id:(tool>=0?'lo.n.fl':'lo.n.sp')+col,
    hint:!hint?undefined:focus==='st.gate'?'Tap beside a note.':'Drag a note up or down.'};
};
const perPage = () => LO.viewOf('notes') === 'steps' ? 8 : 16;
C.defs('lores', [
  { id: 'lo.zoom', args: { d: 'int' }, label: (c, a) => a.d < 0 ? 'ZOOM OUT' : 'ZOOM IN', noIcon: 'its label, - or +', when: (c, a) => !!U.lo.fit || (U.lo.zoom + a.d >= 0 && U.lo.zoom + a.d < ZOOM.length), tip: (c, a) => U.lo.fit ? (a.d < 0 ? 'Back from the whole pattern to the zoom steps' : 'Zoom in from the whole pattern') : a.d < 0 ? 'Zoom out' : 'Zoom in', gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1 }), run: (c, a) => { if (U.lo.fit) { U.lo.fit = 0; U.lo.sy = -1; if (a.d < 0) return; } U.lo.zoom = clamp(U.lo.zoom + a.d, 0, ZOOM.length - 1); } },
  { id: 'lo.scroll', args: { axis: 'str', d: 'int?', to: 'num?' }, label: (c, a) => a.axis === 'y' ? (a.d < 0 ? 'LOWER NOTES' : 'HIGHER NOTES') : (a.d < 0 ? 'EARLIER STEPS' : 'LATER STEPS'), icon: (c, a) => a.axis === 'y' ? (a.d < 0 ? 'down' : 'up') : (a.d < 0 ? 'left' : 'right'),
    tip: (c, a) => a.axis === 'y' ? '' : (a.d < 0 ? 'The steps before' : 'The steps after'), gen: (c, r) => ({ axis: r() < 0.5 ? 'x' : 'y', d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { if (a.axis === 'y') { U.lo.vy = 0; U.lo.sy = a.to != null ? Math.max(0, a.to) : Math.max(0, (U.lo.sy < 0 ? 0 : U.lo.sy) + a.d * 3); } else U.lo.sx = Math.max(0, U.lo.sx + a.d * 8); } },
  { id: 'lo.len', args: { v: 'int?' }, label: 'NOTE LENGTH', noIcon: 'its label', short: () => 'LEN ' + LENS[U.lo.len | 0], tip: () => 'A tap draws a note ' + LENS[U.lo.len | 0] + ' step' + (LENS[U.lo.len | 0] > 1 ? 's' : '') + ' long. Tap for longer', gen: (c, r) => ({ v: rnd(r, LENS.length) }),
    run: (c, a) => { U.lo.len = a.v != null ? clamp(a.v, 0, LENS.length - 1) : ((U.lo.len | 0) + 1) % LENS.length; } },
  { id: 'lo.page', args: { d: 'int' }, label: (c, a) => a.d < 0 ? 'STEPS BEFORE' : 'STEPS AFTER', icon: (c, a) => a.d < 0 ? 'left' : 'right', when: (c, a) => { const n = Math.ceil((c.drum?E.padLength(c.pat,U.pad):c.pat.len) / perPage()); return U.lo.page + a.d >= 0 && U.lo.page + a.d < n; },
    tip: (c, a) => (a.d < 0 ? 'The steps before' : 'The next steps') + '. ' + (c.drum?E.padLength(c.pat,U.pad):c.pat.len) + ' in all', gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1 }), run: (c, a) => { U.lo.page = Math.max(0, U.lo.page + a.d); } },
  { id: 'lo.tool', args: { value: 'int' }, label: 'WHAT A TAP DOES', noIcon: 'each choice has its own icon',
    get: c => activeTool(c.drum),
    tip: c => c.drum ? 'Choose what to do with a hit or a pad' : 'Choose the row under the notes',
    gen: (c,r) => ({ value:rnd(r,c.drum ? DTOOLS.length : FLAGS.length) }),
    run: (c,a) => {
      if (c.drum) U.lo.dtool = clamp(a.value|0,0,DTOOLS.length-1);
      else U.lo.stepTool = clamp(a.value|0,0,FLAGS.length-1);
    } },
]);
// Remember the two rows independently. A drum pad action has no meaning on a mono step.
const activeTool = (/** @type {boolean} */ drum) => drum
  ? clamp(U.lo.dtool ?? 0,0,DTOOLS.length-1) : clamp(U.lo.stepTool ?? 0,0,FLAGS.length-1);
const drumActions = ['drum.hit','drum.accent','drum.accentStep','drum.velocity','roll.sub','pad.mute','pad.solo'];
LO.opts['lo.tool'] = () => {
  const drum = V.drum();
  return (drum ? DTOOLS : FLAGS).map((label,i) => {
    const cmd = drum ? drumActions[i] : 'step.'+label.toLowerCase();
    return { label, icon:C.iconOf(cmd), leads:cmd==='roll.sub' ? ['sub.add','sub.pick'] : [cmd] };
  });
};


// the pattern button: its name; a tap lists the patterns (and NEW)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function patternButton(x, y, w, h) {
  const p = V.pattern();
  LO.btn('lo.n.pat', x, y, w, h, { cmd: 'lo.sheet', args: { kind: 'patterns' }, label: G.fit(p.name, w - 32, 'small'), icon: 'pPattern', col: G.TRACK[U.track % 8], tip: 'Pattern ' + p.name + ', ' + p.len + ' steps' });
}

// ======================================================================= a drum track: pads, then the steps of the pad
const BEAT = ['t0', 't1', 'accent', 'paper']; // the four beats, as the classic drum machines colour their keys
/** @param {Rect} r */
function drums(r) {
  const t = U.track, tr = V.tr(), pat = V.pattern(), x = r.x + 2, w = r.w - 4, col = G.TRACK[t % 8];
  const length=E.padLength(pat,U.pad);
  const pages = Math.max(1, Math.ceil(length / 16)); U.lo.page = clamp(U.lo.page | 0, 0, pages - 1);
  const pg = U.lo.page, s0 = pg * 16, ps = V.playStep(t), now = ps != null ? ((M.status?.playPass?.[t]||0)*pat.len+ps) % length : -1, tool = activeTool(true), padTool = tool >= 5 ? DTOOLS[tool] : '';
  // the top row: the views, the steps page, what a tap does
  const y1 = r.y + 1, f = K.flow(x, y1, 2);
  LO.viewBtn('lo.n.view', f.take(72), y1, 72, 'notes');
  patternButton(f.take(58), y1, 58, 26);
  LO.btn('lo.n.pgL', f.take(28), y1, 28, 26, { cmd: 'lo.page', args: { d: -1 }, label: '' });
  const lw = 44, lx = f.take(lw); K.label('lo.n.pgl', lx, y1 + 13, lw, (s0 + 1) + '-' + Math.min(length, s0 + 16), 'ink', 'small', 'center');
  LO.btn('lo.n.pgR', f.take(28), y1, 28, 26, { cmd: 'lo.page', args: { d: 1 }, label: '' });
  LO.pick('lo.n.tool', f.x, y1, x + w - f.x, 26, { cmd:'lo.tool', showIcon:true, fmt:i=>i===2 ? 'ALL' : i===3 ? 'LEVEL' : DTOOLS[i] });
  // the eight pads: a tap plays one and chooses it (MUTE or SOLO chosen above: a tap mutes or solos it). A pad silent
  // now is dimmed, a muted one marked, a soloed one lit amber at its foot
  const guide=window.S88App.courseGuide(), study=window.S88App.studyGuide();
  const y2 = y1 + 28, cs = K.cols(x, w, Array(8).fill('1fr'), 2);
  for (let k = 0; k < 8; ++k) {
    const on = U.pad === k, act = M.activity && M.activity[t] ? M.activity[t][k] || 0 : 0, off = V.padOff(tr, k);
    const pa = /** @type {[string, CommandArgs]} */ (padTool === 'MUTE' ? ['pad.mute', { t, pad: k }] : padTool === 'SOLO' ? ['pad.solo', { t, pad: k }] : ['drum.pad', { pad: k, tap: true }]);
    LO.btn('lo.n.pad' + k, cs[k][0], y2, cs[k][1], 28, { cmd: pa[0], args: pa[1], label: '', icon: null, on, col, ink: 'ink', face: off && !on ? 'g9' : null });
    if (guide?.pad===k || study?.pad===k) G.frame(cs[k][0],y2,cs[k][1],28,'amber');
    const muted=V.padBit(tr,'padMute',k);
    if (act > 0.3) G.fill(cs[k][0] + 3, y2 + 2, cs[k][1] - 6, 2, 'rec');
    if (V.padBit(tr, 'padSolo', k)) G.fill(cs[k][0] + 3, y2 + 25, cs[k][1] - 6, 1, 'amber');
    LO.padCaption('lo.n.padl'+k,cs[k][0],y2,cs[k][1],28,tr,k,off?'g5':on?(G.look==='smooth'?'black':'ink'):(G.look==='smooth'?'mInk':'g3'),muted?'mixMute':null);
  }
  // the sixteen steps of the pad: two rows of eight
  const guided=study || (U.course.shown && window.S88App.courseOverlay());
  const y3 = y2 + 31, sh = guided || r.h<124 ? 26 : 30;
  for (let j = 0; j < 16; ++j) {
    const s = s0 + j, row = j >> 3, c = cs[j & 7], y = y3 + row * (sh + 2), id = 'lo.n.st' + j;
    if (s >= length) { G.fill(c[0], y, c[1], sh, 'g10'); continue; }
    const hi = pat.notes.findIndex(n => n.n === U.pad && n.s === s), hit = pat.notes[hi], pr = K.isDrag(id);
    K.bevel3(c[0], y, c[1], sh, pr, hit ? col : 'g12');
    G.fill(c[0] + 3, y + sh - 7, c[1] - 6, 3, BEAT[(s >> 2) & 3]);
    if (hit && hit.a) G.icon('noteAccent', c[0] + c[1] - 15, y + 3, 'ink');
    if (hit) G.fill(c[0] + 3, y + sh - 10, Math.round((c[1] - 6) * (hit.v || 100) / 127), 2, 'ink'); // (its loudness)
    K.label(id + '.n', c[0] + 4, y + 9, c[1] - 8, String(s + 1), hit ? 'ink' : 'g6', 'small');
    if (study?.targets.includes(hi)) V.studyTarget(c[0],y,c[1],sh,false);
    if (guide?.at===s && guide.pad===U.pad) G.frame(c[0],y,c[1],sh,'amber',2);
    if (s === now) G.frame(c[0] + 1, y + 1, c[1] - 2, sh - 2, K.PLAYHEAD, 2);
    if ((pat.subs || []).some(u => s >= u.s && s < u.s + u.len)) G.fill(c[0] + 2, y + 2, c[1] - 4, 2, 'amber'); // (in a SUB)
    if (tool === 4) { // SUB: drag across the steps to make a SUB of them, every pad; a tap on one in a SUB chooses it
      const stepAt = (/** @type {number} */ mx, /** @type {number} */ my) => { for (let jj = 0; jj < 16; ++jj) { const cc = cs[jj & 7], yy = y3 + (jj >> 3) * (sh + 2); if (mx >= cc[0] - 1 && mx < cc[0] + cc[1] + 1 && my >= yy - 1 && my < yy + sh + 1) return s0 + jj; } return s; };
      K.region(c[0], y, c[1], sh, { id, cursor: 'finger', cmds: ['sub.add', 'sub.pick'], args: { s }, tip: 'Step ' + (s + 1),
        up: (mx, my, d) => { const e = stepAt(mx, my), a = Math.min(s, e), b = Math.min(pat.len - 1, Math.max(s, e)), k = (pat.subs || []).findIndex(u => s >= u.s && s < u.s + u.len);
          if (d && !d.moved && k >= 0) { C.exec('sub.pick', { k }); return; } C.exec('sub.add', { s: a, len: b - a + 1, lo: 0, hi: 7 }); } });
      continue;
    }
    const run = /** @type {any[]} */ ([['drum.hit', { s, pad: U.pad }], ['drum.accent', { s, pad: U.pad }], ['drum.accentStep', { s }], ['drum.velocity', { i: hi, v: hit ? ((hit.v || 100) > 100 ? 40 : (hit.v || 100) > 64 ? 127 : 96) : 100 }]])[padTool ? 0 : tool]; // (MUTE, SOLO: a step's tap is a hit)
    K.region(c[0], y, c[1], sh, { id, cursor: 'finger', cmd: run[0], args: run[1], tip: 'Step ' + (s + 1) + ' of ' + (((tr.kit || [])[U.pad] || {}).name || 'the pad') + ': ' + ['add or remove a hit', 'tap to accent the hit', 'accent every hit on the step', 'louder or softer'][padTool ? 0 : tool],
      click: () => { if (tool === 4) return; if (padTool) { C.exec(run[0], run[1]); return; } if (tool === 1 && !hit) C.exec('drum.hit', { s, pad: U.pad }); else if (tool === 3 && !hit) C.exec('drum.hit', { s, pad: U.pad }); else C.exec(run[0], run[1]); } });
  }
  // the whole pattern, small: eight lanes, the page shown framed
  const y4 = y3 + 2 * (sh + 2), oh = r.y + r.h - y4 - 1, sw = w / pat.len, lh = Math.max(1, Math.floor(oh / 8));
  if (guided || oh < 3) return;
  G.fill(x, y4, w, oh, 'well');
  for (const n of pat.notes) if (n.n >= 0 && n.n < 8) G.fill(x + n.s * sw, y4 + n.n * lh, Math.max(1, sw - 1), Math.max(1, lh - (lh > 2 ? 1 : 0)), n.n === U.pad ? 'white' : col);
  for (const u of pat.subs || []) G.frame(Math.round(x + u.s * sw), y4, Math.max(2, Math.round(u.len * sw)), oh, 'accent');
  G.frame(x + s0 * sw, y4, Math.min(16, pat.len - s0) * sw, oh, 'amber');
  if (now >= 0) G.fill(x + now * sw, y4, Math.max(1, sw), oh, K.PLAYHEAD);
}

// ======================================================================= a pitched track: a piano roll for a finger
// Keep the scale keyboard for step entry and SUB ranges. The roll can
// also show all pitches, the chord track or only the rows in use.
const rowsOf = (/** @type {{notes:Note[]}} */ pat,fold=1) =>
  window.S88App.notesParts.rowsOf(pat,fold,108)?.reverse() ?? Array.from({length:128},(_,i)=>i);
LO.rowsOf = pat=>rowsOf(pat,U.lo.fold);
// the keys glide after a flick and settle on a whole row
/** @param {number} maxR */
function glide(maxR) {
  const l = U.lo, now = K.now();
  if (!K.isDrag('lo.n.keys') && l.vy) {
    const dt = Math.min(100, Math.max(0, now - (l.vyt || now)));
    l.sy += l.vy * dt; l.vy *= Math.pow(0.86, dt / 16);
    if (Math.abs(l.vy) < 0.002 || l.sy <= 0 || l.sy >= maxR) { l.vy = 0; l.sy = Math.round(l.sy); }
  } else if (!K.isDrag('lo.n.keys') && l.sy !== Math.round(l.sy)) l.sy = Math.round(l.sy);
  l.vyt = now; l.sy = clamp(l.sy, 0, maxR);
}
let framedNote='';
/** @param {Rect} r */
function roll(r, wordT = false) { // (wordT: the WORDS view, spec 21.x: the notes with their syllables, a tap types one)
  const score = !wordT && window.S88App.courseScore();
  if (score && U.course.staffTouch) return V.courseStaff(score,r.x,r.y,r.w);
  const course=!wordT && U.course.shown && window.S88App.courseOverlay();
  const study=!wordT && window.S88App.studyGuide();
  if (course || study) r={...r,h:r.h-30}; // Keep the grid clear of the course strip.
  const t = U.track, pat = V.pattern(), x = r.x + 2, w = r.w - 4, col = G.TRACK[t % 8], mono = V.mono(), sel = !wordT && U.roll.tool === 1, subT = !wordT && U.roll.tool === 2;
  const ctx = C.ctx(), W = V.W, words = pat.notes.some(n => n.w || n.ph) || W.sings(V.tr());
  const y1 = r.y + 1, f = K.flow(x, y1, 2);
  LO.viewBtn('lo.n.view', f.take(72), y1, 72, 'notes');
  LO.btn('lo.n.l', f.take(28), y1, 28, 26, { cmd: 'lo.scroll', args: { axis: 'x', d: -1 }, label: '' });
  LO.btn('lo.n.r', f.take(28), y1, 28, 26, { cmd: 'lo.scroll', args: { axis: 'x', d: 1 }, label: '' });
  LO.btn('lo.n.zo', f.take(28), y1, 28, 26, { cmd: 'lo.zoom', args: { d: -1 }, label: '-', font: 'title' });
  LO.btn('lo.n.zi', f.take(28), y1, 28, 26, { cmd: 'lo.zoom', args: { d: 1 }, label: '+', font: 'title' });
  if (wordT) { // WORDS: LYRIC for the whole line, and the word picked (its sounds, how early, SAY IT AS ...)
    LO.btn('lo.n.lyric', f.take(56), y1, 56, 26, { cmd: 'words.open', label: 'LYRIC', icon: null });
    const pk = pat.notes[U.words.pick], lab = pk ? (V.W.label(C.ctx(), U.words.pick) || '-').toUpperCase() : 'A WORD';
    LO.btn('lo.n.word', f.x, y1, x + w - f.x, 26, { cmd: 'lo.sheet', args: { kind: 'word' }, label: lab, icon: 'caret', col: 'select', leads: ['words.pron', 'words.unpron', 'note.lead', 'track.lang', 'track.wordsFrom', 'voice.say', 'words.pick'], tip: 'The word picked: its sounds, how early, how it is said' });
  } else {
  LO.btn('lo.n.len', f.take(50), y1, 50, 26, { cmd: 'lo.len', label: 'LEN ' + LENS[U.lo.len | 0] });
  const shape=!mono && !U.roll.tool && U.roll.chord;
  LO.btn('lo.n.sel', f.x, y1, x + w - f.x, 26, { cmd: 'lo.sheet', args: { kind: 'rollTool' }, label: shape ? M.CHORDS[shape] : ['DRAW', 'SELECT', 'SUB'][U.roll.tool | 0] || 'DRAW', icon: shape ? C.iconOf('roll.chord') : C.iconOf(['roll.draw','roll.select','roll.sub'][U.roll.tool | 0]), leads: ['sel.toggle', 'sel.set', 'sel.move', 'sub.add', 'sub.pick'], col: 'select', tip: 'Tool: DRAW, SELECT or SUB' });
  }
  // the grid: the keys down the left (drag them up and down), then the cells
  const reading = sel && !score && !ctx.drum ? window.S88App.selectedKeys(ctx) : null;
  const analysis=reading && window.S88App.readSelection(ctx);
  if (analysis) K.elide('lo.n.read',x+2,y1+35,w-4,analysis,'ink','small');
  // Keep the whole target chord on the keyboard, even outside the song scale.
  // The extra rows belong to this exercise and leave the track settings alone.
  const lesson=U.help.tut && !wordT ? window.S88App.help : null;
  const guide=lesson?.noteGoal(), step=guide && lesson?.step();
  const targetNotes=step?.part?.check==='notes' ? /** @type {Note[]} */ (step.try?.notes) : [];
  const gy = y1 + (analysis ? 42 : 28), gh = r.y + r.h - gy - 1, kx = x, kw = 28, gx = x + kw + 1, gw = w - kw - 1, rows = rowsOf(targetNotes.length ? {notes:pat.notes.concat(targetNotes)} : pat,score || course || study ? 1 : U.lo.fold);
  if (!rows.length) {
    LO.btn('lo.n.unfold',gx,gy,gw,26,{cmd:'roll.fold',args:{value:1},label:'NO NOTES YET   SHOW SCALE'});
    return;
  }
  // zoomed to fit (a course's SHOW, while its voices are shown): the whole pattern across, the rows its notes and the
  // other voice's span as tall as will go; - or + goes back to the zoom steps
  const other = U.lo.fit && course ? course : null, fit = !!other || !!(study && U.lo.fit);
  const span = (fit ? pat.notes.concat(other ? other.notes : []) : []).map(n => rows.indexOf(n.n)).filter(i => i >= 0);
  if (other && U.course.shown==='task' && !score) {
    const bass=window.S88App.course()?.name==='bass';
    span.push(rows.indexOf(bass?29:40),rows.indexOf(bass?41:72));
  }
  let [cw, rh] = ZOOM[clamp(U.lo.zoom | 0, 0, ZOOM.length - 1)];
  if (fit) { cw = gw / Math.max(1, pat.len); if (span.length) rh = clamp(Math.floor(gh / (Math.max(...span) - Math.min(...span) + 3)), score || study ? 4 : 2, 22); }
  const stack=guide && targetNotes.length ? targetNotes.filter(n=>n.s===guide.first-1).map(n=>rows.indexOf(n.n)) : [];
  const low=stack.length ? Math.min(...stack) : 0, high=stack.length ? Math.max(...stack) : 0;
  if (high>low) rh=Math.min(rh,Math.max(10,Math.floor(gh/(1+high-low))));
  if (guide && guide.count<guide.total) cw=Math.min(cw,gw/(guide.last-guide.first+1));
  const vr = Math.max(1, Math.floor(gh / rh)), vs = Math.max(1, Math.floor(gw / cw + 1e-6)), maxR = Math.max(0, rows.length - vr);
  const target = U.course.target;
  if (target?.pending && !wordT && (other || score)) {
    U.lo.vy = 0;
    U.lo.sx = Math.max(0, target.at - Math.floor(vs/2));
    const row = rows.indexOf(target.pitch);
    const both = span.length && Math.max(...span) - Math.min(...span) + 3 <= vr;
    U.lo.sy = both && span.includes(row) ? -1 : Math.max(0, row - Math.floor(vr/2));
    target.pending = false;
  }
  // where it opens: the notes in the middle (zoomed to fit: both voices'), else around middle C
  if (U.lo.sy < 0 && fit && span.length) U.lo.sy = Math.max(0, Math.round((Math.min(...span) + Math.max(...span)) / 2) - Math.floor(vr / 2));
  if (U.lo.sy < 0) { const ns = pat.notes.map(n => rows.indexOf(n.n)).filter(i => i >= 0), mid = ns.length ? Math.round((Math.min(...ns) + Math.max(...ns)) / 2) : Math.max(0, rows.indexOf(/** @type {number} */ (rows.find(n => n >= 60)))); U.lo.sy = mid - Math.floor(vr / 2); }
  if (U.help.tut) U.lo.sx=window.S88App.help.noteScroll(U.lo.sx,vs);
  const pitch=guide?.pitch, cue=pitch==null?'':[U.help.tut,U.help.step,pitch,vr].join('/');
  if (!K.drag) {
    if (pitch!=null && cue!==framedNote) {
      const row=rows.indexOf(pitch);
      if (high>low && high-low<vr) {
        U.lo.vy=0; U.lo.sy=Math.max(0,Math.floor((low+high+1-vr)/2));
      } else if (row>=0 && (row<U.lo.sy || row>=U.lo.sy+vr)) {
        U.lo.vy=0; U.lo.sy=Math.max(0,row-Math.floor(vr/2));
      }
    }
    framedNote=cue;
  }
  glide(maxR); U.lo.sx = clamp(U.lo.sx, 0, Math.max(0, pat.len - vs));
  const sy = U.lo.sy, r0 = Math.floor(sy), off = Math.round((sy - r0) * rh), s0 = U.lo.sx, rowY = (/** @type {number} */ i) => gy + gh - (i - r0 + 1) * rh + off, ps = V.playStep(t), now = ps != null ? ps % pat.len : -1;
  if (U.help.tut) V.tutorialGrid={x:gx-s0*cw,step:cw,row:n=>rowY(rows.indexOf(n)),height:rh};
  const drawAt=(/** @type {number} */ n)=>window.S88App.notesParts.drawPitches(
    // Folded rows include written pitches and lesson targets outside the scale.
    !U.lo.fold && !guide && !course && !study && !score && V.tr().snap ? M.snapToScale(n,/** @type {{key:number,scale:string}} */(M.song)) : n,mono);
  const held=K.drag?.h.id==='lo.n.grid' && !wordT && !sel && !subT && K.drag.on<0 ? K.drag.cell : null;
  const preview=held && rows[held.i]!=null ? drawAt(rows[held.i]) : [];
  G.fill(kx, gy, kw, gh, 'g11'); G.fill(gx, gy, gw, gh, 'well');
  G.clip(kx, gy, w, gh);
  for (let i = Math.max(0, r0 - 1); i < Math.min(rows.length, r0 + vr + 2); ++i) {
    const n = rows[i], y = rowY(i), root = ((n - /** @type {number} */ (M.song.key)) % 12 + 12) % 12 === 0, c = n % 12 === 0;
    if (root) G.fill(gx, y, gw, rh, 'well2');
    G.fill(gx, y + rh - 1, gw, 1, c ? 'wellLine2' : 'wellLine');
    // the keys: white and black as a piano has them, the octaves named on every C (and every row when they fit)
    const black = /** @type {any[]} */ ([1, 3, 6, 8, 10]).includes(n % 12);
    const lit=score ? score.keys.includes(n) : preview.includes(n) || reading?.has(n) || (study && study.keys.has(n));
    G.fill(kx, y, kw, rh - 1, lit ? 'amber' : black ? 'g4' : root ? 'paper' : 'g13');
    if (rh<10) continue;
    if (c) { G.fill(kx, y + rh - 1, kw, 1, 'ink'); K.label('lo.n.oct' + n, kx + 2, y + rh / 2, kw - 3, 'C' + (Math.floor(n / 12) - 1), 'ink', 'small'); }
    else if (rh >= 14) K.elide('lo.n.k' + n, kx + 2, y + rh / 2, kw - 3, M.noteName(n), lit ? 'ink' : black ? 'white' : 'g5', 'small');
  }
  // At overview scale a name spans several rows. Paint it after the keys.
  if (rh<10) for (let i=r0;i<Math.min(rows.length,r0+vr);i++) {
    const n=rows[i], y=rowY(i);
    if (n%12!==0 || y<gy+4 || y+8>gy+gh) continue;
    G.fill(kx,y-4,kw-9,12,study && study.keys.has(n)?'amber':'paper');
    K.label('lo.n.oct'+n,kx+2,y+2,kw-11,M.noteName(n),'ink','small');
  }
  for (let s = s0; s <= Math.min(pat.len, s0 + vs); ++s) if (s % 4 === 0) G.fill(gx + (s - s0) * cw, gy, 1, gh, s % 16 === 0 ? 'wellLine2' : 'wellLine');
  if (pat.len - s0 < vs) G.dither(gx + (pat.len - s0) * cw, gy, gw - (pat.len - s0) * cw, gh, 'g2', 'well'); // past the end
  if (held) for (const n of preview) {
    const i=rows.indexOf(n);
    if (i>=0) G.frame(gx+(held.s-s0)*cw+1,rowY(i)+1,Math.max(2,cw-2),rh-2,'amber');
  }
  const { noteStart } = window.S88Edits;
  /** @type {(Note & { l: number })[]} */ (pat.notes).forEach((nt, k) => {
    const i = rows.indexOf(nt.n); if (i < r0 - 1 || i >= r0 + vr + 2 || noteStart(nt) + nt.l <= s0 || noteStart(nt) >= s0 + vs + 1) return;
    const nx = gx + (noteStart(nt) - s0) * cw, ny = rowY(i);
    G.fill(nx + 1, ny + 1, Math.max(2, nt.l * cw - 2), rh - 2, U.roll.sel.includes(k) ? 'white' : col);
    if (rh>=7) G.frame(nx + 1, ny + 1, Math.max(2, nt.l * cw - 2), rh - 2, 'black');
    if (study && study.targets.includes(k)) V.studyTarget(nx,ny,nt.l*cw,rh,study.targets[0]===k);
    const sy = words ? W.label(ctx, k) : ''; if (sy && nt.l * cw >= 12 && rh >= 9) G.text(nx + 3, ny + rh / 2, G.fit(sy, nt.l * cw - 5, 'small'), U.roll.sel.includes(k) ? 'ink' : 'white', 'small'); // (its syllable)
  });
  // the SUBs: amber frames, from the highest row they hold to the lowest
  (pat.subs || []).forEach((u, k) => { const is = rows.map((n, i) => n >= u.lo && n <= u.hi ? i : -1).filter(i => i >= 0); if (!is.length) return; const top = Math.max(gy, rowY(is[is.length - 1])), bot = Math.min(gy + gh, rowY(is[0]) + rh);
    if (bot > top) G.frame(Math.round(gx + (u.s - s0) * cw), Math.round(top), Math.round(u.len * cw), Math.round(bot - top), k === (U.roll.sub | 0) ? 'white' : 'amber'); });
  if (now >= s0 && now < s0 + vs) G.fill(gx + (now - s0) * cw, gy, 2, gh, K.PLAYHEAD);
  // the box being dragged out (SELECT, SUB)
  const dg = K.drag; if (dg && dg.h.id === 'lo.n.grid' && dg.box && dg.moved) { const bx0 = Math.min(dg.x0, dg.lx), by0 = Math.min(dg.y0, dg.ly); G.frame(bx0, by0, Math.abs(dg.lx - dg.x0), Math.abs(dg.ly - dg.y0), 'amber'); }
  if (V.rollOverlay) V.rollOverlay({ X: s => gx + (s - s0) * cw, Y: n => { const i = rows.indexOf(n); return i < 0 ? null : rowY(i); }, rh, sw: cw }); // (a course's other voice and marks: os/hires/course-card.js)
  if (held && dg && !mono && U.roll.chord) V.rollHint(gx,gy,gw,gh,dg.lx,dg.ly,preview);
  G.unclip();
  // where the steps shown are in the pattern: a thin bar along the bottom (a picture; the arrows and a drag move it)
  if (pat.len > vs) { const tx = gx + Math.round(s0 / pat.len * gw), tw = Math.max(6, Math.round(Math.min(vs, pat.len - s0) / pat.len * gw));
    G.fill(gx, gy + gh - 3, gw, 3, 'g3'); G.fill(Math.min(tx, gx + gw - tw), gy + gh - 3, tw, 3, 'amber'); }
  // the keys: a drag up or down moves through the rows (a flick glides); a tap plays the row's note
  const rowAt = (/** @type {number} */ my) => clamp(Math.floor(sy + (gy + gh - my) / rh), 0, rows.length - 1);
  K.region(kx, gy, kw, gh, { id: 'lo.n.keys', cursor: 'ns', cmd: 'lo.scroll', cmds: ['lo.scroll', 'keys.play'], args: { axis: 'y' }, tip: 'Tap a key to hear it',
    down: () => { U.lo.vy = 0; /** @type {KitDrag} */ (K.drag).lt = K.now(); },
    move: (mx, my, dx, dy) => { const d = /** @type {KitDrag} */ (K.drag), tm = K.now(), dt = Math.max(16, tm - (d.lt || tm)); U.lo.sy = clamp(U.lo.sy + dy / rh, 0, maxR); U.lo.vy = 0.5 * U.lo.vy + 0.5 * (dy / rh / dt); d.lt = tm; },
    up: (mx, my, d) => { if (d && d.moved) { if (Math.abs(U.lo.vy) < 0.002) { U.lo.vy = 0; U.lo.sy = Math.round(U.lo.sy); } C.exec('lo.scroll', { axis: 'y', to: U.lo.sy }); U.lo.vy = U.lo.vy || 0; } },
    click: (mx, my, d) => { if (d && d.moved) return; const n = rows[rowAt(my)]; C.exec('keys.play', { n, vel: 100, tap: true, own: true }); },
    wheel: dd => C.exec('lo.scroll', { axis: 'y', to: clamp(Math.round(U.lo.sy) + dd, 0, maxR) }) });
  // the grid: DRAW: a tap draws or takes away; a drag from empty draws a longer note; a drag of a note moves it.
  // SELECT: a tap chooses a note (again: not); a drag of a chosen one moves them all; a drag from empty boxes them
  const cell = (/** @type {number} */ mx, /** @type {number} */ my) => ({ s: clamp(s0 + Math.floor((mx - gx) / cw), 0, pat.len - 1), i: rowAt(my) });
  const noteAt = (/** @type {number} */ s, /** @type {number} */ n) => /** @type {(Note & { l: number })[]} */ (pat.notes).findIndex(q => q.n === n && s >= noteStart(q) && s < noteStart(q) + q.l);
  K.region(gx, gy, gw, gh, { id: 'lo.n.grid', cursor: 'pencil', spots: () => pat.notes.map(nt => [gx + (noteStart(nt) - s0 + 0.5) * cw, rowY(rows.indexOf(nt.n)) + rh / 2]), // (where the notes are: for a finger that is told, as the touch walk)
    cmds: wordT ? ['words.edit'] : subT ? ['sub.add', 'sub.pick'] : sel ? ['sel.toggle', 'sel.set', 'sel.move'] : ['note.add', 'note.remove', 'note.edit'],
    tip: wordT ? 'Tap a note to type its syllable' : subT ? 'Box notes to make a SUB' : sel ? 'Select notes' : 'Draw or remove notes',
    down: (mx, my) => { const c = cell(mx, my); /** @type {KitDrag} */ (K.drag).cell = c; /** @type {KitDrag} */ (K.drag).on = noteAt(s0 + (mx - gx) / cw, rows[c.i]); /** @type {KitDrag} */ (K.drag).box = (sel && /** @type {KitDrag} */ (K.drag).on < 0) || subT; },
    wheel: d => C.exec('lo.scroll', { axis: 'y', to: clamp(Math.round(U.lo.sy) + d, 0, maxR) }), hwheel: px => C.exec('lo.scroll', { axis: 'x', d: px > 0 ? 1 : -1 }),
    up: (mx, my, d) => {
      if (!d || !d.cell) return;
      const a = d.cell, b = cell(mx, my), n = rows[a.i];
      if (wordT) { if (d.on >= 0 && !d.moved) C.exec('words.edit', { i: d.on }); return; } // WORDS: a tap types its word there (space and a hyphen go on)
      if (subT) { // SUB: a drag boxes steps and rows into a new SUB; a tap inside one chooses it
        const sA = Math.min(a.s, b.s), sB = Math.max(a.s, b.s), nA = Math.min(rows[a.i], rows[b.i]), nB = Math.max(rows[a.i], rows[b.i]), k = (pat.subs || []).findIndex(u => a.s >= u.s && a.s < u.s + u.len && n >= u.lo && n <= u.hi);
        if (!d.moved) { if (k >= 0) C.exec('sub.pick', { k }); return; }
        if (k >= 0) { const u = /** @type {Sub[]} */ (pat.subs)[k], to = /** @type {SubRect} */ (window.S88Edits.subReach(pat, k, /** @type {SubRect} */ ({ s: u.s + b.s - a.s, lo: u.lo + rows[b.i] - n }), 127, true)); C.exec('sub.move', { k, s: to.s, lo: to.lo }); return; } // (a drag from inside one moves it)
        C.exec('sub.add', { s: sA, len: sB - sA + 1, lo: nA, hi: nB }); return;
      }
      if (sel) {
        if (d.on >= 0 && !d.moved) { C.exec('sel.toggle', { i: d.on }); return; }
        if (d.on >= 0) { if (!U.roll.sel.includes(d.on)) C.exec('sel.set', { idxs: [d.on] }); C.exec('sel.move', { ds: b.s - a.s, dn: rows[b.i] - rows[a.i] }); return; }
        if (d.moved) { const sA = Math.min(a.s, b.s), sB = Math.max(a.s, b.s), iA = Math.min(a.i, b.i), iB = Math.max(a.i, b.i);
          C.exec('sel.set', { idxs: pat.notes.map((q, k) => { const qi = rows.indexOf(q.n); return noteStart(q) >= sA && noteStart(q) < sB + 1 && qi >= iA && qi <= iB ? k : -1; }).filter(k => k >= 0) }); }
        else C.exec('sel.set', { idxs: [] });
        return;
      }
      if (d.on >= 0) { // a note: a tap takes it away; a drag moves it
        if (!d.moved) C.exec('note.remove', { i: d.on }); else C.exec('note.edit', { i: d.on, s: clamp(pat.notes[d.on].s + b.s - a.s, 0, pat.len - 1), n: rows[b.i] });
        return;
      }
      const l = d.moved && b.s > a.s ? b.s - a.s + 1 : LENS[U.lo.len | 0];
      const pitches=drawAt(n);
      if (!pitches.length) { Host.say(window.S88App.notesParts.drawHint(pitches)); return; }
      C.exec('note.add',{notes:pitches.map(n=>({s:a.s,n,l:Math.min(l,pat.len-a.s)})),mono});
      if (M.liveNoteOn) for (const pitch of pitches) { M.liveNoteOn(t,pitch,100); M.liveNoteOff(t,pitch); }
    } });
}

// ======================================================================= STEPS: a mono track's steps, eight at a time
/** @param {Rect} r */
function steps(r) {
  const t = U.track, pat = V.pattern(), x = r.x + 2, w = r.w - 4, col = G.TRACK[t % 8], tool = activeTool(false);
  const pages = Math.max(1, Math.ceil(pat.len / 8)); U.lo.page = clamp(U.lo.page | 0, 0, pages - 1);
  const s0 = U.lo.page * 8, ps = V.playStep(t), now = ps != null ? ps % pat.len : -1;
  const y1 = r.y + 1, f = K.flow(x, y1, 2);
  LO.viewBtn('lo.n.view', f.take(72), y1, 72, 'notes');
  patternButton(f.take(58), y1, 58, 26);
  LO.btn('lo.n.pgL', f.take(28), y1, 28, 26, { cmd: 'lo.page', args: { d: -1 }, label: '' });
  const lx = f.take(40); K.label('lo.n.pgl', lx, y1 + 13, 40, (s0 + 1) + '-' + Math.min(pat.len, s0 + 8), 'ink', 'small', 'center');
  LO.btn('lo.n.pgR', f.take(28), y1, 28, 26, { cmd: 'lo.page', args: { d: 1 }, label: '' });
  LO.pick('lo.n.tool', f.x, y1, x + w - f.x, 26, { cmd:'lo.tool', showIcon:true });
  const cs = K.cols(x, w, Array(8).fill('1fr'), 2), y2 = y1 + 28, nh = 56, y3 = y2 + nh + 2, key = FLAGS[tool].toLowerCase();
  const sc = rowsOf({ notes: [] });
  for (let j = 0; j < 8; ++j) {
    const s = s0 + j, c = cs[j]; if (s >= pat.len) { G.fill(c[0], y2, c[1], nh + 28, 'g10'); continue; }
    const nt = /** @type {(Note & { l: number }) | undefined} */ (pat.notes.find(q => q.s === s)), id = 'lo.n.sp' + j;
    K.bevel3(c[0], y2, c[1], nh, K.isDrag(id), nt ? col : 'g12');
    K.label(id + '.s', c[0] + 3, y2 + 7, c[1] - 6, String(s + 1), 'g5', 'small');
    if (nt) K.elide(id + '.n', c[0] + 3, y2 + nh / 2 + 4, c[1] - 6, M.noteName(nt.n), 'ink', 'small', 'center');
    if (nt) {
      if (nt.l > 1) G.icon('noteTie', c[0] + c[1] - 15, y2 + 3, 'ink');
      if (nt.g) G.icon('noteSlide', c[0] + 3, y2 + nh - 15, 'ink');
      if (nt.a) G.icon('noteAccent', c[0] + c[1] - 15, y2 + nh - 15, 'ink');
    }
    if (s === now) G.frame(c[0] + 1, y2 + 1, c[1] - 2, nh - 2, K.PLAYHEAD, 2);
    // the note: drag up or down through the scale; a tap plays or rests the step
    K.region(c[0], y2, c[1], nh, { id, cursor: 'ns', cmds: ['step.pitch', 'step.gate'], args: { s }, tip: 'Step ' + (s + 1),
      down: () => { /** @type {KitDrag} */ (K.drag).n0 = nt ? nt.n : 36 + /** @type {number} */ (M.song.key); },
      move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag), i0 = sc.findIndex(n => n >= d.n0), i = clamp(i0 + Math.round((d.y0 - my) / 8), 0, sc.length - 1); if (Math.abs(my - d.y0) > 4) C.exec('step.pitch', { s, n: sc[i] }, { merge: 'drag:' + d.t0 }); },
      click: (mx, my, d) => { if (d && d.moved) return; C.exec('step.gate', { s }); } });
    const on = nt && (key === 'tie' ? nt.l > 1 : key === 'slide' ? !!nt.g : !!nt.a);
    LO.btn('lo.n.fl' + j, c[0], y3, c[1], 26, { cmd: 'step.' + key, args: { s }, label: '', on, col: 'amber', ink: 'ink' });
  }
}

// Pattern destinations shared by the grid, tools and pattern picker.
function showSection() {
  LO.go('arrange'); C.exec('lo.view',{page:'arrange',v:'section'});
  U.lo.scr['lo.ar.sec']={y:0,v:0};
}
LO.patternUses=places=>{
  const t=U.track,p=V.patternIndex(t);
  const n=(places || window.S88App.patternPlaces(M.song,t,p)).length;
  return {cmd:'lo.sheet',args:{kind:'places',t,p},label:n ? n+' USE'+(n===1?'':'S') : 'PLACE…',icon:'pSong',tip:'Place this pattern, find it in the song or copy it for one section'};
};
LO.SHEETS.places=sh=>{
  if (sh.mode==='panel') return {title:'APPLY TO ONE SECTION',items:window.S88App.panelPlaces()};
  const app=window.S88App,t=sh.t ?? U.track,p=sh.p ?? (V.patternIndex(U.track)),copy=sh.mode==='copy', share=sh.mode==='share';
  const places=app.patternPlaces(M.song,t,p);
  const rows=share ? app.patternDestinations(M.song,t,p) : app.placeItems(places,t,copy);
  const items=/** @type {LoItem[]} */ (rows.map(it=>({
    ...it,disabled:!C.when(it.cmd,it.args),
    act:()=>{
      if (C.exec(it.cmd,it.args)===false) return;
      if (share) return;
      if (!copy) showSection();
      else C.exec('lo.view',{page:'notes',v:'grid'});
    }
  })));
  if (share) return {title:'SHARE NOTES WITH ONE SECTION',items};
  const focus=app.patternFocus(places,t,p);
  if (!copy) {
    const variation=app.variation(focus.origin?.k ?? (places.length===1 ? places[0].k : undefined),t);
    if (variation) items.unshift(variation);
    items.unshift({label:'ADD SECTION',hint:'4 BARS · ALL UNMUTED',icon:'plus',cmd:'section.add',args:{}});
  }
  if (!copy && places.length<M.song.sections.length) items.unshift({label:'USE IN…',icon:'pPattern',cmd:'lo.sheet',args:{kind:'places',mode:'share',t,p}});
  if (!places.length) items.push({label:'OPEN ARRANGE',hint:'NO USES',cmd:'go.arrange',act:()=>LO.go('arrange')});
  else if (!copy) items.unshift({label:'COPY NOTES FOR…',icon:'dup',cmd:'lo.sheet',args:{kind:'places',mode:'copy',t,p}});
  if (!copy && focus.copy) items.unshift(focus.copy);
  return {title:copy?'COPY NOTES FOR':focus.copy?places.length+' SECTIONS SHARE THESE NOTES':places.length?'PATTERN USES':'PLACE PATTERN',items};
};
/** @param {PatternAction} back */
function backToSection(back) {
  if (C.exec(back.cmd,back.args)!==false) showSection();
}
LO.patternActions=()=>{
  const app=window.S88App,t=U.track,p=V.patternIndex(t);
  const places=app.patternPlaces(M.song,t,p), {origin,copy,back}=app.patternFocus(places,t,p);
  const items=/** @type {LoItem[]} */ ([LO.patternUses(places)]);
  if (copy && origin) items.push({...copy,short:()=> 'COPY FOR SEC '+(origin.k+1)});
  if (back) items.push({...back,act:()=>backToSection(back)});
  return items;
};
// Keep the section and the reach of a note edit visible while drawing.
// A lesson already owns the space around the grid.
/** @param {Rect} r */
function sectionGrid(r) {
  const app=window.S88App,t=U.track;
  if (U.roll.editCell?.t!==t || app.help.tut() || U.course.shown || app.studyGuide()) return r;
  const p=V.patternIndex(t), places=app.patternPlaces(M.song,t,p);
  const {origin,copy,back,reach}=app.patternFocus(places,t,p);
  if (!origin || !back || !reach) return r;
  const x=r.x+2, y=r.y+1, w=r.w-4;
  const next=copy ? {...copy,label:'COPY NOTES'} : app.variation(origin.k,t) || LO.patternUses(places);
  LO.btn('lo.n.back',x,y,90,26,{...back,label:origin.k>=9?'BACK '+(origin.k+1):back.label,click:()=>backToSection(back)});
  LO.btn('lo.n.part',x+w-92,y,92,26,next);
  K.elide('lo.n.trackName',x+94,y+7,w-190,V.tr().name,'ink','small','center');
  K.elide('lo.n.reach',x+94,y+19,w-190,reach,copy?'recDk':'g3','small','center');
  return {...r,y:r.y+28,h:r.h-28};
}
LO.SHEETS.rollTool = () => ({ title: 'NOTE TOOLS', items: [{ label: 'DRAW', icon: 'pencil', cmd: 'roll.draw', on: (U.roll.tool | 0) === 0, leads: ['note.add', 'note.remove', 'note.edit'] }, { label: 'SELECT', icon: C.iconOf('roll.select'), cmd: 'roll.select', on: U.roll.tool === 1, leads: ['sel.toggle', 'sel.set', 'sel.move'] }, { label: 'SUB', icon: 'sub', cmd: 'roll.sub', on: U.roll.tool === 2, leads: ['sub.add', 'sub.pick'] },
  ...(V.mono()?['roll.fold']:['roll.fold','roll.chord']).map(cmd=>{
    const choice=LO.optsOf(cmd)[LO.getOf(cmd)];
    return {cmd:'lo.sheet',args:{kind:'pick',cmd},label:cmd==='roll.chord'?'CHORDS':C.labelOf(cmd),icon:C.iconOf(cmd),
      hint:typeof choice==='string'?choice:choice?.label};
  }),
  ...LO.patternActions()] });
/** @param {Rect} r */
function subs(r) {
  const x = r.x + 2, w = r.w - 4, y1 = r.y + 1, pat = V.pattern(), list = pat.subs || [], drum = V.drum();
  LO.viewBtn('lo.n.view', x, y1, 72, 'notes');
  if (U.roll.sub >= list.length) U.roll.sub = Math.max(0, list.length - 1);
  const k = U.roll.sub | 0, u = list[k], B = /** @type {LoBtnCell} */ ((cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) }));
  if (u?.panel) LO.btn('lo.n.subsource',x+w-82,y1,82,26,u.sel
    ? {cmd:'sub.show',args:{k,v:0},label:'SHOW A',icon:'left',tip:'Show A to revise this SUB from its source'}
    : {cmd:'spl.recall',args:{k},label:'SOURCE',icon:'shText',tip:'Open the SPL that made this SUB'});
  const space=w-(u?.panel?158:74), drawW=u?30:space;
  if (u) {
    const pos=V.subPosition(C.ctx(),k), letter=window.S88App.notesParts.LETTER;
    const steps=(u.len===1?'STEP '+(u.s+1):'STEPS '+(u.s+1)+'-'+(u.s+u.len));
    K.elide('lo.n.subedit',x+108,y1+7,space-drawW-6,'EDIT '+letter(u.sel||0)+'   '+steps,'ink','small');
    const status=pos?'PLAY '+letter(pos.index)+'   '+pos.repeat+'/'+pos.count:u.vars.length===1?'ONE VARIATION':u.vars.length+' VARIATIONS';
    K.elide('lo.n.subplay',x+108,y1+20,space-drawW-6,status,'ink','small');
  }
  LO.btn('lo.n.subdraw', x + 74, y1, drawW, 26, { cmd: drum ? 'lo.tool' : 'roll.sub', args: drum ? { value: 4 } : {}, label: u?'':'DRAW A SUB', icon: 'sub', primary: true, leads: ['sub.add'], tip: drum ? 'Drag across steps to make a SUB' : 'Box notes to make a SUB',
    click: () => { if (drum) C.exec('lo.tool', { value: 4 }); else C.exec('roll.sub'); C.exec('lo.view', { page: 'notes', v: 'grid' }); } });
  const rows = /** @type {LoRow[]} */ ([]);
  if (!list.length) rows.push({ text: 'Draw a box around the notes you want to vary. Copy A, then edit B. The two take turns as the pattern loops.' });
  else {
    rows.push({ row: list.map((q, j) => B('sub.pick', { k: j }, (list.length>4?'':'SUB ') + (j + 1), null, { on: j === k, col: 'amber', ink: 'ink' })).concat(Array(Math.max(0, 4 - list.length)).fill({ draw() {} })).slice(0, Math.max(4, list.length)) });
    const sel = u.sel || 0, A = { k, v: sel };
    const letter=window.S88App.notesParts.LETTER;
    for (let i = 0; i < u.vars.length; i += 4) rows.push({ row: u.vars.slice(i, i + 4).map((v, j) => B('sub.show', { k, v: i + j }, letter(i+j) + ' x' + v.rep, null, { on: sel === i + j, col: 'select' })).concat(Array(Math.max(0, 4 - (u.vars.length - i))).fill({ draw() {} })) });
    rows.push({ row: [B('sub.addVar', { k }, 'NEW', 'plus'), B('sub.dupVar', { k }, 'COPY', 'dup'), B('sub.delVar', A, '', 'trash'), B('sub.moveVar', { k, v: sel, to: sel - 1 }, '', 'left'), B('sub.moveVar', { k, v: sel, to: sel + 1 }, '', 'right')] });
    rows.push({ h: 30, row: [{ draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.num('lo.n.rep', xx, y, ww, h, { cmd: 'sub.rep', get: () => ((list[k] || {}).vars || [])[sel] ? list[k].vars[sel].rep : 1, set: v => C.exec('sub.rep', Object.assign({ value: v }, A)), min: 1, max: 16, step: 1, def: 1, fmt: v => v + (v > 1 ? ' TIMES' : ' TIME'), tip: 'How many times ' + String.fromCharCode(65 + sel) + ' plays before the next', label: 'REPEATS' }) },
      B('sub.dissolve', { k }, C.labelOf('sub.dissolve',{k}), C.iconOf('sub.dissolve'))] });
    // its box: each edge a step or a row at a time, or the whole box (a button that would overlap or leave the pattern is off)
    const R = { k, s: u.s, len: u.len, lo: u.lo, hi: u.hi }, X = (/** @type {Partial<SubRect>} */ o) => Object.assign({}, R, o), sc = rowsOf(pat);
    const row = (/** @type {number} */ n, /** @type {number} */ d) => { if (drum) return n + d; const m = d > 0 ? sc.find(x => x > n) : sc.filter(x => x < n).pop(); return m != null ? m : n + d; }; // (the next of the scale's rows)
    const up = drum ? -1 : 1; // (up the screen: a higher note, or the pad above)
    rows.push({ head: drum ? 'ITS BOX: PADS ' + (u.lo + 1) + ' TO ' + (u.hi + 1) : 'ITS BOX: ' + M.noteName(u.lo) + ' TO ' + M.noteName(u.hi) });
    rows.push({ row: [B('sub.resize', X({ s: u.s - 1, len: u.len + 1 }), 'START', 'left'), B('sub.resize', X({ s: u.s + 1, len: u.len - 1 }), 'START', 'right'), B('sub.resize', X({ len: u.len - 1 }), 'END', 'left'), B('sub.resize', X({ len: u.len + 1 }), 'END', 'right')] });
    const tf = drum ? 'lo' : 'hi', bf = drum ? 'hi' : 'lo';
    rows.push({ row: [B('sub.resize', X({ [tf]: row(u[tf], up) }), 'TOP', 'up'), B('sub.resize', X({ [tf]: row(u[tf], -up) }), 'TOP', 'down'), B('sub.resize', X({ [bf]: row(u[bf], up) }), 'BOTTOM', 'up'), B('sub.resize', X({ [bf]: row(u[bf], -up) }), 'BOTTOM', 'down')] });
    rows.push({ row: [B('sub.move', { k, s: u.s - 1, lo: u.lo }, 'MOVE', 'left'), B('sub.move', { k, s: u.s + 1, lo: u.lo }, 'MOVE', 'right'), B('sub.move', { k, s: u.s, lo: row(u.lo, up) }, 'MOVE', 'up'), B('sub.move', { k, s: u.s, lo: row(u.lo, -up) }, 'MOVE', 'down')] });
  }
  LO.form('lo.n.sb', { x: r.x + 2, y: r.y + 29, w: r.w - 4, h: r.h - 30 }, rows);
}

// ======================================================================= EDIT: what to do with the notes chosen
const selN = () => window.S88App.notesSel().map(i => V.pattern().notes[i]).filter(Boolean);
const selAvg = (/** @type {string} */ k) => { const ns = selN(); return ns.length ? Math.round(ns.reduce((a, n) => a + (/** @type {Record<string, number>} */ (/** @type {unknown} */ (n))[k] == null ? /** @type {Record<string, number>} */ ({ v: 100, p: 100, c: 0, r: 1, g: 0, a: 0, rv: 64 })[k] : /** @type {Record<string, number>} */ (/** @type {unknown} */ (n))[k]), 0) / ns.length) : 0; };
const fieldBind = (/** @type {string} */ k, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ max) => ({ cmd: 'sel.field', get: () => selAvg(k), set: (/** @type {number} */ v) => C.exec('sel.field', { k, value: v }), min, max, step: 1, def: /** @type {Record<string, number>} */ ({ v: 100, p: 100, c: 0, r: 1, rv: 64 })[k], tip: C.tipOf('sel.field', { k }), label });
// the word picked (WORDS): its sounds and where they came from, how early its consonants come, how it is said, the
// language, the words of another track, SAY IT
LO.SHEETS.word = () => {
  const c = C.ctx(), W = V.W, i = U.words.pick, n = c.pat.notes[i], x = /** @type {Partial<WordInfo>} */ (n ? (W.notes(c.t, c.p)[i] || {}) : {}), word = x.word || '', items = [];
  if (n) {
    const lead = n.cl != null ? n.cl : Math.round(Math.min(x.stress === 1 ? 200 : 150, x.onset || 0));
    items.push({ label: 'TYPE IT', icon: 'rename', cmd: 'words.edit', args: { i } }, { label: 'EARLIER', hint: lead + 'MS', cmd: 'note.lead', args: { i, value: lead + 20 } },
      { label: 'LATER', cmd: 'note.lead', args: { i, value: Math.max(0, lead - 20) } }, { label: 'AS THEY COME', cmd: 'note.lead', args: { i, value: -1 } });
    if (word) {
      items.push({ label: 'SAY IT AS', hint: x.ph || '', cmd: 'words.pron', args: { word } }, { label: 'AS THE DICTIONARY HAS IT', cmd: 'words.unpron', args: { word } });
      (W.pron(word, W.lang(c.tr)).alts || []).filter(a => a !== x.wph).slice(0, 4).forEach(a => items.push({ label: a, cmd: 'words.pron', args: { word, value: a } }));
    }
  }
  W.LANGS.forEach((l, k) => items.push({ label: W.LANG_NAMES[k], hint: 'LANGUAGE', cmd: 'track.lang', args: { value: l }, on: W.lang(c.tr) === l }));
  items.push({ label: 'ITS OWN WORDS', hint: 'SAME WORDS AS', cmd: 'track.wordsFrom', args: { value: 0 }, on: !(/** @type {number} */ (c.tr.wordsFrom) >= 0) });
  M.song.tracks.forEach((t, k) => { if (k !== c.t && t.mode !== 3) items.push({ label: t.name, hint: 'SAME WORDS AS', cmd: 'track.wordsFrom', args: { value: k + 1 }, on: c.tr.wordsFrom === k }); });
  items.push({ label: 'SAY IT', icon: 'speaker', cmd: 'voice.say' });
  if (n) items.push({ label: 'PUT IT AWAY', icon: 'del', cmd: 'words.pick', args: { i: -1 } });
  return { title: n ? (word || x.w || 'A WORD').toUpperCase() + (x.ph ? '  ' + x.ph : '') : 'TAP A NOTE FOR ITS WORD', items };
};
// Transpose falls back to the whole pattern when the selection is empty.
/** @param {number} d */
function transposeButton(d) {
  const scope = window.S88App.notesSel().length ? 'SEL' : 'ALL';
  return { btn: { cmd:'notes.transpose', args:{ d }, label:scope+(d<0?' -1':' +1'), icon:C.iconOf('notes.transpose',{d}) } };
}
/** @param {Rect} r */
function edit(r) {
  const x = r.x + 2, w = r.w - 4, n = window.S88App.notesSel().length, y1 = r.y + 1;
  LO.viewBtn('lo.n.view', x, y1, 72, 'notes');
  const status=window.S88App.pasteStatus();
  const count=n ? n+' NOTE'+(n===1?'':'S') : 'NONE SELECTED';
  K.elide('lo.n.selc',x+78,y1+13,w-78,status?count+'   '+status:count,'ink','small');
  /** @type {LoBtnCell} */
  const B = (cmd, args, label, icon) => ({ btn: { cmd, args, label, icon: icon || null } });
  // Keep the same glyphs as the selection strip. Drop the word only when it won't fit.
  const tool = (/** @type {string} */ cmd, /** @type {string} */ word, count=5, short='') => {
    const width=Math.floor((w-K.SB()-count*LO.GAP)/count);
    return B(cmd,{},G.tw(word,'small')+19<=width ? word : short,C.iconOf(cmd));
  };
  const beat=window.S88App.arrangeParts.stepsPerBar(V.tr().div)/4;
  /** @param {string} cmd @param {CommandArgs} args */
  const editButton=(cmd,args,label='')=>B(cmd,args,label,C.iconOf(cmd,args));
  LO.form('lo.n.ed', { x: r.x + 2, y: r.y + 29, w: r.w - 4, h: r.h - 30 }, [
    { row: [B('roll.draw', {}, 'DRAW', 'pencil'), B('roll.select', {}, 'SELECT', C.iconOf('roll.select')), editButton('sel.all',{},'ALL'), editButton('sel.none',{},'NONE')] },
    { row: [editButton('sel.nudge',{ds:-1}),editButton('sel.nudge',{ds:1}),editButton('sel.nudge',{dn:-1}),editButton('sel.nudge',{dn:1}),
      editButton('sel.nudge',{dn:-12},'OCT'),editButton('sel.nudge',{dn:12},'OCT')] },
    { row: [editButton('sel.length',{dl:-1},'SHORT'),editButton('sel.length',{dl:1},'LONG'),
      editButton('sel.move',{ds:-beat,dn:0},'BEAT'),editButton('sel.move',{ds:beat,dn:0},'BEAT'),tool('sel.quantize','SNAP')] },
    { row: [tool('sel.copy', 'COPY', 4), tool('sel.cut', 'CUT', 4), tool('sel.paste', 'PASTE', 4), tool('sel.dup', 'DUP', 4)] },
    { row: [tool('sel.delete', 'DELETE',5,'DEL'), tool('sel.flip', 'FLIP'), tool('sel.reverse', 'REVERSE',5,'REV'), tool('sel.split', 'SPLIT'), tool('sel.join', 'JOIN')] },
    { row: [transposeButton(-1), transposeButton(1), B('words.open', {}, 'LYRIC', 'pVoice')] },
    { head: 'SELECTED NOTES' },
    { draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.bar('lo.n.vel', xx, y, ww, h, { cmd: 'sel.velocity', args: {}, get: () => selAvg('v'), set: v => C.exec('sel.velocity', { v }), min: 1, max: 127, step: 1, def: 100, tip: C.tipOf('sel.velocity') }, 'VELOCITY', 'select') },
    { draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.bar('lo.n.rvel', xx, y, ww, h, fieldBind('rv', 'RELEASE VEL', 0, 127), 'RELEASE VEL', 'select') },
    { draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.bar('lo.n.chance', xx, y, ww, h, fieldBind('p', 'CHANCE', 0, 100), 'CHANCE', 'select') },
    { row: [{ draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.num('lo.n.cond', xx, y, ww, h, fieldBind('c', 'CONDITION', 0, 5)) }, { draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.num('lo.n.rep', xx, y, ww, h, fieldBind('r', 'REPEAT', 1, 8)) },
      B('sel.field', { k: 'g', value: selAvg('g') ? 0 : 1 }, 'GLIDE', 'noteSlide'), B('sel.field', { k: 'a', value: selAvg('a') ? 0 : 1 }, 'ACCENT', 'noteAccent')], h: 30 },
  ]);
}

// ======================================================================= LANES: velocity and the lanes, a finger draws them
LO.opts['lane.shape'] = () => window.S88App.laneShapeChoices;
LO.opts['lane.tab'] = () => ['VELOCITY'].concat(V.pattern().lanes.map(l => V.laneDstLabel(l.dst)), ['RELEASE VEL']);
LO.gets['lane.tab'] = () => U.roll.lane === -2 ? V.pattern().lanes.length + 1 : (U.roll.lane | 0) + 1;   // (RELEASE VEL, -2, listed last)
/** @param {Rect} r */
function lanes(r) {
  const pat = V.pattern(), x = r.x + 2, w = r.w - 4, y1 = r.y + 1, col = G.TRACK[U.track % 8];
  if (U.roll.lane >= pat.lanes.length || U.roll.lane < -2) U.roll.lane = -1;
  const j = U.roll.lane, ln = pat.lanes[j], len = ln?.vals.length || (V.drum()?E.padLength(pat,U.pad):pat.len);
  LO.viewBtn('lo.n.view', x, y1, 72, 'notes');
  // which lane: VELOCITY or one of the pattern's (a sheet of them); add one
  LO.btn('lo.n.lane', x + 74, y1, w - 74 - 60, 26, { cmd: 'lo.sheet', args: { kind: 'lanes' }, label: j === -2 ? 'RELEASE VEL' : j < 0 ? 'VELOCITY' : G.fit(V.laneDstLabel(ln.dst), w - 74 - 60 - 32, 'small'), icon: 'caret', leads: ['lane.dst', 'lane.on', 'lane.play', 'lane.remove'], tip: 'Which lane' });
  LO.btn('lo.n.ladd', x + w - 58, y1, 58, 26, { cmd: 'lo.sheet', args: { kind: 'laneAdd' }, label: 'ADD', icon: 'plus', primary: true, tip: 'Add a lane' });
  const vals = j < 0 ? Array.from({ length: len }, (_, s) => { const ns = pat.notes.filter(n => n.s === s && (!V.drum()||n.n===U.pad)); return ns.length ? Math.max(...ns.map(n => j === -2 ? (n.rv == null ? 64 : n.rv) : n.v || 100)) : -1; }) : ln.vals;   // (-2: each note's release velocity, spec 57.7)
  const B = /** @type {LoBtnCell} */ ((cmd, args, label, icon) => ({ btn: { cmd, args, label, icon: icon || null } })), A = { j };
  LO.form('lo.n.ln', { x: r.x + 2, y: r.y + 29, w: r.w - 4, h: r.h - 30 }, [
    { h: ln?52:60, draw: (/** @type {number} */ gx, /** @type {number} */ gy, /** @type {number} */ gw, /** @type {number} */ gh) => {
      G.fill(gx, gy, gw, gh, 'well'); G.frame(gx, gy, gw, gh, 'wellLine2');
      const sw = gw / len;
      const bars=ln?.on===0 ? 'g6' : ln?.shape && ln.shape!=='STEP' ? col+'d' : col;
      vals.forEach((v,s)=>{
        if (s%4===0) G.fill(gx+s*sw,gy,1,gh,s%16===0?'wellLine2':'wellLine');
        if (v<0) return;
        const hh=Math.max(1,Math.round(v/127*(gh-2)));
        G.fill(gx+s*sw+1,gy+gh-1-hh,Math.max(1,sw-1),hh,bars);
      });
      let ps=window.S88App.laneStep(U.track,ln);
      if (!ln && V.drum() && ps!=null) ps=((M.trackState?.[U.track]?.pass||0)*pat.len+ps)%len;
      if (ln) K.laneCurve(window.S88App.notesParts,ln,gx,gy,sw,gh);
      G.clip(gx,gy,gw,gh); K.laneCursor(gx,gy,sw,gh,ps); G.unclip();
      const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ s: clamp(Math.floor((mx - gx) / sw), 0, len - 1), v: clamp(Math.round((gy + gh - my) / gh * 127), 0, 127) });
      K.region(gx, gy, gw, gh, { id: 'lo.n.lgraph', cursor: 'pencil', cmds: ['lane.set', 'lane.line'], args: A, tip: U.roll.ltool ? 'Draw a line' : 'Draw values',
        down: (mx, my) => { const p = at(mx, my); /** @type {KitDrag} */ (K.drag).p0 = p; if (!U.roll.ltool) C.exec('lane.set', { j, s: p.s, v: p.v }, { merge: 'drag:' + /** @type {KitDrag} */ (K.drag).t0 }); },
        move: (mx, my) => { if (U.roll.ltool) return; const p = at(mx, my); C.exec('lane.set', { j, s: p.s, v: p.v }, { merge: 'drag:' + /** @type {KitDrag} */ (K.drag).t0 }); },
        up: (mx, my, d) => { if (!U.roll.ltool || !d || !d.p0) return; const p = at(mx, my), a = d.p0.s <= p.s ? [d.p0, p] : [p, d.p0]; C.exec('lane.line', { j, s0: a[0].s, s1: a[1].s, v0: a[0].v, v1: a[1].v }); } });
    } },
    ln ? {row:[{num:'lane.length',args:A,label:'STEPS',o:{fmt:(/** @type {number} */ n)=>n?String(n):'PART'}},
      B('lane.length',{j,value:0},'FOLLOW PART','steps')]} : null,
    ln ? { row: [0,1,2].map(v=>({btn:{cmd:'lane.play',args:{j,v}}})) } : null,
    ln ? { row: [
      { pick:'lane.shape',args:A,label:'SHAPE',showIcon:true },
      ...(ln.shape && ln.shape!=='STEP' ? [{ bar:'lane.intensity', args:A, label:'INTENSITY', col:'g3',
        o:{ min:0, max:100, def:50, step:1, fmt:K.pct } }] : [])
    ] } : null,
    { row: [B('lane.tool', { v: 0 }, 'DRAW', 'pencil'), B('lane.tool', { v: 1 }, 'LINE', 'ruler'), B('lane.ramp', A, 'RAMP'), B('lane.smooth', A, 'SMOOTH')] },
    { row: [B('lane.invert', A, 'INVERT'), B('lane.clear', A, 'CLEAR'), B('lane.randomize', Object.assign({ seed: 1 + (pat.lanes.length * 31 + (j + 2) * 17) % 999 }, A), 'RANDOM'), B('lane.humanize', Object.assign({ seed: 2 + (pat.lanes.length * 37 + (j + 2) * 13) % 997, amount: 8 }, A), 'HUMAN')] },
    ln ? { head: 'THIS LANE' } : null,
    ln ? { row: [{ btn: { cmd: 'lo.sheet', args: { kind: 'laneDst' }, label: 'MOVES ' + V.laneDstLabel(ln.dst), icon: 'caret' } }] } : null,
    ln ? { row: [B('lane.on', A, 'ON', 'power'), B('lane.remove', A, 'REMOVE', 'trash')] } : null,
  ]);
}
LO.SHEETS.lanes = () => ({ title: 'LANES', items: [{ label: 'VELOCITY', cmd: 'lane.tab', args: { j: -1 }, on: U.roll.lane === -1 }, { label: 'RELEASE VEL', hint: 'KEY UP', cmd: 'lane.tab', args: { j: -2 }, on: U.roll.lane === -2 }].concat(V.pattern().lanes.map((l, j) => ({ label: V.laneDstLabel(l.dst), hint: l.on === 0 ? 'OFF' : l.play, cmd: 'lane.tab', args: { j }, on: U.roll.lane === j }))) });
LO.SHEETS.laneAdd = () => ({ title: 'ADD A LANE', items: V.laneDsts().map(dst => ({ label: V.laneDstLabel(dst), cmd: 'lane.add', args: { dst } })) });
LO.SHEETS.laneDst = () => { const j = U.roll.lane; return { title: 'THE LANE MOVES', items: V.laneDsts().map(dst => ({ label: V.laneDstLabel(dst), cmd: 'lane.dst', args: { j, dst }, on: (V.pattern().lanes[j] || {}).dst === dst })) }; };

// ======================================================================= MANGLES: the pattern's chain
/** @param {Rect} r */
function mangles(r) {
  const pat = V.pattern(), x = r.x + 2, w = r.w - 4, y1 = r.y + 1, mg = pat.mangles || [];
  if (U.roll.mangle >= mg.length) U.roll.mangle = -1;
  LO.viewBtn('lo.n.view', x, y1, 72, 'notes');
  LO.btn('lo.n.madd', x + 74, y1, (w - 74) / 2 - 1, 26, { cmd: 'lo.sheet', args: { kind: 'mangleAdd' }, label: 'ADD', icon: 'plus', primary: true, tip: 'Add a generator or a rewriter to the pattern' });
  LO.btn('lo.n.mchain', x + 74 + (w - 74) / 2 + 1, y1, (w - 74) / 2 - 1, 26, { cmd: 'lo.sheet', args: { kind: 'mangleChains' }, label: 'SETS', icon: 'star', tip: 'Load a set of mangles, or save this one' });
  LO.form('lo.n.mg', { x: r.x + 2, y: r.y + 29, w: r.w - 4, h: r.h - 30 }, LO.mangleRows(mg, {}, 'lo.n.mp.'));
}
// a mangle chain's rows: the pattern's (at {}), or an operator's (at { op: k }, SOUND's OPERATOR view, its MANGLE tab): the same
// rows, the same mangle commands (v-notes.js), each with the chain's place in its args
LO.mangleRows = (mg, at, idp) => {
  /** @type {LoBtnCell} */
  const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args: Object.assign({}, at, args), label, icon: icon || null }, o || {}) });
  const op = at && at.op != null, sel = op ? ((U.opMangle || {})[/** @type {number} */ (at.op)] === undefined ? 0 : /** @type {Record<number, number>} */ (U.opMangle)[/** @type {number} */ (at.op)]) : U.roll.mangle;
  const rows = /** @type {LoRow[]} */ (mg.length ? [] : [{ text: 'NO MANGLES', col: 'g5' }]);
  mg.forEach((m, i) => {
    rows.push({ row: [B('mangle.select', { i }, (i + 1) + ' ' + m.type, G.mangleIcon ? G.mangleIcon(m.type) : null, { on: sel === i, col: 'select', w: '3fr' }), B('mangle.bypass', { i }, '', 'power', { col: 'amber', ink: 'ink' }), B('mangle.left', { i }, '', 'left'), B('mangle.right', { i }, '', 'right'), B('mangle.remove', { i }, '', 'trash')] });
    if (sel !== i) return;
    const d = D.mangleDef(m.type), pp = m.p || {};
    (d ? D.mangleParams(M.song, m) : []).forEach(([k, label, kind, a, b, def]) => {
      const args = Object.assign({}, at, { i, k }), get = () => pp[k] === undefined ? def : pp[k], set = (/** @type {number | string} */ v) => C.exec('mangle.param', Object.assign({ value: v }, args)), tip = label + (kind === 'n' ? ', ' + a + ' to ' + b : '');
      if (kind === 'n') rows.push({ draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.bar(idp + k, xx, y, ww, h, { cmd: 'mangle.param', get, set, min: a, max: b, step: 1, def, tip }, label, 'select') });
      else if (kind === 'o') rows.push({ pick: 'mangle.param', args, label });
      else rows.push({ row: [{ label, w: 70 }, { draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => K.textField(idp + k, xx, y, ww, h, { cmd: 'mangle.param', get, set, tip: label, upper: false, max: 48, font: 'small', elide: true, title: label }) }] });
    });
  });
  return rows.map(rw => rw.row ? Object.assign(rw, { row: /** @type {LoCell[]} */ (rw.row).map(c => c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw);
};
const mlistOf = (/** @type {CommandArgs} */ a) => a && a.op != null ? (((V.patch().ops || [])[a.op] || {}).mangles || []) : (V.pattern().mangles || []);
LO.opts['mangle.param'] = a => { const m = mlistOf(a)[a.i], d = m && D.mangleDef(m.type), q = d && d.p.find((/** @type {MangleParam} */ x) => x[0] === a.k); return q && q[2] === 'o' ? D.optsOf(q[3]).slice() : []; };
LO.gets['mangle.param'] = a => { const m = mlistOf(a)[a.i], d = m && D.mangleDef(m.type), q = d && d.p.find((/** @type {MangleParam} */ x) => x[0] === a.k); return m && q ? ((m.p || {})[a.k] === undefined ? q[5] : m.p[a.k]) : 0; };
// (sh.op: an operator's MANGLE chain, whose layer is polyphonic: a POLY track's mangles)
LO.SHEETS.mangleAdd = sh => ({ title: 'ADD A MANGLE', items: D.manglesFor(sh && sh.op != null ? 0 : V.tr().mode).map(d => ({ label: d.type, hint: d.kind === 'gen' ? 'MAKES' : 'CHANGES', icon: G.mangleIcon ? G.mangleIcon(d.type) : null, cmd: 'mangle.add', args: Object.assign({ type: d.type }, sh && sh.op != null ? { op: sh.op } : {}) })) });
LO.SHEETS.mangleChains = sh => { const at = sh && sh.op != null ? { op: sh.op } : {}, pk = V.presetPicker(/** @type {PresetContext} */ (Object.assign({ for: 'mangles' }, at))); return { title: 'MANGLE SETS', items: /** @type {LoItem[]} */ (pk.items.map(it => ({ label: it.name, hint: it.src === 'USER' ? 'YOURS' : it.kind === 'ALL' ? 'ANY' : it.kind, cmd: 'preset.load', args: Object.assign({ for: 'mangles', name: it.name }, at) }))).concat(V.mangleChain(null, at).length ? [{ label: 'SAVE THIS SET', icon: 'save', cmd: 'mangle.saveSet', args: at }] : []) }; };

// ======================================================================= PATTERN and TRACK: their settings
/** @param {Rect} r */
function pattern(r) {
  const x = r.x + 2, w = r.w - 4, y1 = r.y + 1, tr = V.tr(), drum = V.drum();
  LO.viewBtn('lo.n.view', x, y1, 72, 'notes');
  LO.btn('lo.n.uses',x+w-82,y1,82,26,LO.patternUses());
  K.textField('lo.n.pname', x + 74, y1, w - 158, 26, Object.assign(C.bind('pattern.name'), { max: 10, font: 'small', elide: true, title: 'PATTERN NAME' }));
  /** @type {LoBtnCell} */
  const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
  const pats = []; for (let i = 0; i < tr.patterns.length; i += 4) pats.push({ row: tr.patterns.slice(i, i + 4).map((p, k) => B('pattern.launch', { i: i + k }, p.name, null, { on: V.patternIndex(U.track) === i + k, col: G.TRACK[U.track % 8], ink: 'ink' })).concat(Array(Math.max(0, 4 - (tr.patterns.length - i))).fill({ draw() {} })) });
  LO.form('lo.n.pt', { x: r.x + 2, y: r.y + 29, w: r.w - 4, h: r.h - 30 }, [
    { h: 34, row: [{ num: 'pattern.len', label: 'STEPS' }, { pick: 'track.div', label: 'A STEP IS' }] },
    // the rhythm cube (docs/CUBE.md part two, HIG 13): the row's bar as a place, its named places big; the feel and the clock
    ...LO.cube('lo.n.rc', rhythmCube(), { h: r.h - 30 - 34 - LO.ROW - 3 * LO.GAP }),
    { row: [B('lo.sheet', { kind: 'rhythmCube' }, 'FEEL', 'steps'), { pick: 'track.clock', label: 'AT A SECTION', w: '2fr' }] },
    ...(drum ? [{h:34,row:[{draw:(/** @type {number} */ x,/** @type {number} */ y,/** @type {number} */ w,/** @type {number} */ h)=>
      LO.num('lo.n.padLength',x,y,w,h,{cmd:'drum.length',args:{pad:U.pad},label:V.padName(tr,U.pad)+' STEPS',
        min:0,max:256,def:0,get:()=>V.pattern().padSteps?.[U.pad]||0,fmt:v=>v?String(v):'KIT',
        set:value=>C.exec('drum.length',{pad:U.pad,value}),tip:C.tipOf('drum.length',{pad:U.pad})})},
      B('drum.length',{pad:U.pad,value:0},'FOLLOW KIT','steps',{on:!V.pattern().padSteps?.[U.pad]})]}] : []),
    { h: 34, row: [{ num: 'track.human', label: 'HUMAN' }, { num: 'track.groove', label: 'LATE' }] },
    { head: tr.name + ' PATTERNS' }, ...pats,
    { row: [B('pattern.new', {}, 'NEW', 'plus'), B('pattern.dup', {}, 'DUPLICATE', 'dup'), B('pattern.clear', {}, 'INIT', 'init'), B('pattern.delete', {}, '', 'trash')] },
    { row: [B('lo.sheet', { kind: 'grooves' }, 'GROOVES', 'star'), B('groove.save', {}, 'SAVE AS GROOVE', 'save')] },
    { row: [B('library.open', {}, 'THE LIBRARY', 'pPattern'), B('library.keep', {}, 'KEEP IN LIBRARY', 'save')] },
    drum ? null : { row: [transposeButton(-1), transposeButton(1), B('track.snap', {}, 'IN SCALE', 'scale', { col: 'select' })] },
    drum ? null : { row: [{ pick: 'roll.fold', label: 'FOLD', showIcon:true }, { pick: 'roll.chord', label: 'DRAW', showIcon:true }] },
  ]);
}
// the rhythm cube of the row (the lowest note's, the pad's), HI-RES NOTES's: DENSITY, SYNCOPATION, TURN; a place is a bar
// written over the row's (rhythm.make, one undo a drag); Euclid's, the beat and the 3-3-2 its named places
const RS = { key: '', at: [0, 0, 0] }; // (the place last set: it stands while the row's bar is the one it made)
/** @returns {CubeDesc} */
function rhythmCube() {
  const app = window.S88App, c = C.ctx(), drum = V.drum(), rw = app.rhythmRow(c), keyOf = (/** @type {{ row: number, n: number, hits: number[] }} */ q) => q.row + ':' + q.n + ':' + q.hits.join(',') + ':' + U.track + ':' + c.p;
  if (RS.key !== keyOf(rw)) { RS.key = keyOf(rw); RS.at = app.rhythmPlace(c, {}).at.slice(); }
  const pad = drum ? { pad: rw.row } : { n: rw.row }, want = RS.at.slice();
  const put = (/** @type {number} */ a) => (/** @type {number} */ v, /** @type {string | undefined} */ mg) => { want[a] = v;
    C.exec('rhythm.make', Object.assign({ x: want[0], y: want[1], z: want[2] }, pad), mg ? { merge: mg } : {}); RS.key = keyOf(app.rhythmRow(C.ctx())); RS.at = want.slice(); };
  const pb = (/** @type {number} */ a) => ({ get: () => RS.at[a], set: (/** @type {number} */ v) => put(a)(v, undefined), min: 0, max: 127, cmd: 'rhythm.make', args: Object.assign({ x: RS.at[0], y: RS.at[1], z: RS.at[2] }, pad), put: put(a) });
  const places = app.rhythmItems(c).filter(it => 'cmd' in it && it.cmd === 'rhythm.make').map(it => { const a = /** @type {any} */ (it).args; return { name: /** @type {any} */ (it).label, at: [a.x, a.y | 0, a.z | 0] }; });
  // (its path, HI-RES's: the row bar by bar, made by REC and a drag or WANDER, a density sweep; playing, the bar now)
  const rp = app.rhythmPath(c), ps = rp && V.playing() ? app.playStep(U.track) : null, lv = rp && ps != null ? rp.places[Math.floor(ps / rp.bar) % rp.bars] : null;
  return { dims: [5, 3, 4], wrap: [false, false, true], axes: ['DENSITY', 'SYNCOPATION', 'TURN'], col: G.TRACK[U.track % 8], views: ['slices'], point: [pb(0), pb(1), pb(2)],
    marks: places.map(q => ({ name: q.name, at: q.at })), title: rw.hits.length + ' IN ' + rw.n,
    paths: rp ? [{ places: rp.places, loop: 0, name: 'BAR BY BAR', live: lv ? [lv.x, lv.y, lv.z] : null }] : [], record: { cmd: 'rhythm.path', args: pad }, wander: { cmd: 'rhythm.path', args: Object.assign({ sweep: true }, pad) },
    read: (px, py, pz) => { const b = app.rhythmBar(c, [px, py, pz]), set = new Set(b.hits), n = Math.max(1, b.n);
      return { label: b.hits.length + ' IN ' + n, short: b.hits.length + '/' + n, wave: q => set.has(Math.min(n - 1, Math.floor(q * n))) && (q * n) % 1 < 0.55 ? 0.9 : -0.9 }; } };
}
// what the cube does not: the feel (the clock at a section is the row's pick beside it)
LO.SHEETS.rhythmCube = () => ({ title: 'THE FEEL', items: window.S88App.rhythmItems(C.ctx()).filter(it => 'cmd' in it && it.cmd === 'rhythm.feel').map(it => ({ label: /** @type {any} */ (it).label, cmd: /** @type {any} */ (it).cmd, args: /** @type {any} */ (it).args })) });
LO.EXCLUDE['rhythm.density'] = "a hit fewer or more: LO-RES PATTERN's rhythm cube moves the row's bar along DENSITY under a finger";
LO.opts['track.clock'] = () => ['RESET', 'FREE'];
LO.opts['track.follow'] = () => V.FOLLOWS.slice();
LO.gets['track.follow'] = a => Math.max(0, V.FOLLOWS.indexOf((M.song.tracks[a.t] || {}).follow || 'DEGREE'));
/** @param {Rect} r */
function track(r) {
  const x = r.x + 2, w = r.w - 4, y1 = r.y + 1, t = U.track, n = M.song.tracks.length, drum = V.drum();
  LO.viewBtn('lo.n.view', x, y1, 72, 'notes');
  LO.trackHeader(x + 74, y1, w - 74, 26, { noMS: true });
  /** @type {LoBtnCell} */
  const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
  LO.form('lo.n.tk', { x: r.x + 2, y: r.y + 29, w: r.w - 4, h: r.h - 30 }, [
    { row: [B('track.rename', { t }, 'RENAME', 'rename'), B('track.dup', {}, 'DUPLICATE', 'dup'), B('track.remove', {}, 'REMOVE', 'trash')] },
    { row: [B('track.move', { from: t, to: t - 1 }, 'EARLIER', 'up'), B('track.move', { from: t, to: t + 1 }, 'LATER', 'down'), B('lo.sheet', { kind: 'tracks' }, 'ADD A TRACK', 'plus')] },
    drum ? { row: [B('drum.sound', { pad: U.pad }, 'EDIT THE SOUND OF PAD ' + (U.pad + 1), 'pSound')] } : null,
    drum ? null : { head: 'THE CHORDS' },
    drum ? null : { pick: 'track.follow', args: { t }, label: 'FOLLOWS' },
    drum ? null : { row: [B('follow.adopt', { t }, 'FOLLOW CHORDS', 'follow'), B('follow.adopt', {}, 'EVERY TRACK', 'follow')] },
    { text: n + ' TRACKS. ' + D.MODE_NAME(V.tr().mode) + ' ON MIDI CHANNEL ' + (V.tr().midiCh || t + 1), col: 'g5' },
  ]);
}

// The script decides which controls appear and in what order. Keep the
// selection and the exit visible even while the form scrolls.
/** @param {Rect} r */
function notePanel(r) {
  const app=window.S88App, view=app.scriptPanel();
  const x=r.x+2, y=r.y+1, w=r.w-4;
  LO.viewBtn('lo.n.view',x,y,72,'notes');
  const body={x,y:y+28,w,h:r.h-30};
  const rows=/** @type {LoRow[]} */ ([]);
  if (!view) {
    LO.btn('lo.n.source',x+74,y,w-74,26,{cmd:'lo.card',args:{card:'script'},label:'OPEN SCRIPT',icon:'shText'});
    const count=app.notesSel().length;
    rows.push({text:U.spl.err || (count ? 'Try on '+count+' selected '+(count===1?'note':'notes') : 'Try on the whole pattern')});
    /** @type {LoCell[]} */
    const buttons=app.panelItems().filter(item=>item.cmd && item.cmd!=='go.design').map(item=>({
      btn:{cmd:item.cmd,args:item.args,label:item.label,icon:item.icon,tip:item.tip,align:'left'}
    }));
    const cols=w>=300 ? 2 : 1;
    for (let i=0;i<buttons.length;i+=cols) rows.push({row:buttons.slice(i,i+cols)});
    LO.form('lo.n.tools',body,rows,{pair:false});
    return;
  }
  const choices=app.panelScope(view);
  if (choices.length) rows.push({row:choices.map(btn=>({btn:btn.cmd==='menu.places' ?
    {...btn,cmd:'lo.sheet',args:{kind:'places',mode:'panel'}} : btn}))});
  const target=app.panelTarget(view);
  const where=!view.only?'ALL USES':target<0?'CHOOSE SECTION':'SEC '+(target+1);
  const scope=view.study?'STUDY':(view.selection ? app.notesSel().length+' SELECTED' : 'ALL NOTES')+
    (choices.length?' · '+where:'');
  const icon=app.splIcon(U.spl.src);
  const inset=icon && G.iconSizes(icon).includes(12) && G.tw(view.title,'small')<=w-157 ? 15 : 0;
  if (icon && inset) G.icon(icon,x+77,y+1,'ink');
  K.elide('lo.n.title',x+78+inset,y+7,w-142-inset,view.title,'ink','small');
  K.elide('lo.n.scope',x+78,y+20,w-142,scope,'ink','small');
  LO.btn('lo.n.source',x+w-58,y,28,26,{cmd:'lo.card',args:{card:'script'},label:'',icon:'shText',tip:'Edit this tool in Script'});
  LO.btn('lo.n.close',x+w-28,y,28,26,{cmd:'spl.panel',label:'',icon:'windowClose',tip:'Close without changing the notes'});
  // Keep a single chart visible while the player drags the controls.
  // A narrow display or a review needs the whole width for its buttons.
  const charts=view.widgets.filter(o=>o.kind==='levels' || o.kind==='keylights');
  const piano=charts[0]?.kind==='keylights';
  const width=Math.min(160,Math.floor(w*(piano?0.48:0.36))), left=x+w-width;
  const lines=charts.length===1 ? G.wrap(charts[0].label,width,'small') : [];
  const pinned=!view.review && lines.length && lines.length<=2 && w>=(piano?280:300) ? charts[0] : null;
  if (pinned) {
    body.w-=width+3;
    const top=body.y+lines.length*12+2;
    lines.forEach((line,i)=>G.text(left,body.y+6+i*12,line,'ink','small'));
    if (pinned.kind==='keylights') V.scriptKeys(pinned,left,top,width,body.y+body.h-top);
    else V.scriptLevels(view,left,top,width,body.y+body.h-top);
  }
  view.widgets.forEach((o,i)=>{
    if (o===pinned) return;
    if (view.revising && (o.kind==='apply' || o.kind==='loop')) return;
    if (o.kind==='steps' || o.kind==='slider' || o.kind==='choice' || o.kind==='field') rows.push(...LO.controlRows([o],'lo.n.control.'));
    else if (o.kind==='caption') rows.push({text:o.label});
    else if (o.kind==='roll' || o.kind==='levels' || o.kind==='keylights') {
      rows.push({head:o.label},{h:60,draw:(xx,yy,ww,hh)=>{
        G.clip(xx,yy,ww,hh);
        if (o.kind==='keylights') V.scriptKeys(o,xx,yy,ww,hh);
        else if (o.kind==='levels') V.scriptLevels(view,xx,yy,ww,hh);
        else V.consoleRoll?.(xx+1,yy+1,ww-2,hh-2,app.panelRoll(view));
        G.unclip();
      }});
    } else rows.push({btn:app.panelAction(view,i)});
  });
  if (view.review) {
    const review=view.review;
    rows.push({text:review.different.some(Boolean) ? 'Choose which letters to change. The others stay as saved.' : 'No differences yet. Try moving a slider.'});
    review.different.forEach((changed,i)=>{
      if (changed) rows.push({btn:{cmd:'spl.compare',args:{action:'toggle',i},label:(i>=review.proposed.vars.length?'REMOVE ':i>=review.saved.vars.length?'ADD ':'REPLACE ')+String.fromCharCode(65+i),on:review.use[i],icon:review.use[i]?'check':null}});
    });
    if (review.different.some(Boolean)) rows.push({btn:{cmd:'spl.compare',args:{action:'all'},label:review.use.some(Boolean)?'CLEAR CHOICES':'CHOOSE ALL'}});
    rows.push({row:[{btn:{cmd:'spl.compare',args:{action:'saved'},label:'SAVED',icon:'speaker'}},
      {btn:{cmd:'spl.compare',args:{action:'mix'},label:'DRAFT',icon:'speaker'}},{btn:{cmd:'spl.compare',args:{action:'stop'},label:'STOP',icon:'stop'}}]},
      {btn:{cmd:'spl.update',args:{token:review.token},label:'UPDATE SUB',primary:true}});
    const picks=review.use.flatMap((use,i)=>use ? [String.fromCharCode(65+i)] : []);
    rows.push({text:picks.length ? 'Changing '+picks.join(' ') : 'Keeping all saved variations'});
  } else if (!view.study) rows.push({text:view.problem || (!view.pat.notes.length && !view.preview.length ? 'Draw notes first, then run again.'
    : view.added || view.removed.size ? view.added+' added, '+view.removed.size+' removed'
    : view.edits.length ? view.edits.length+(view.edits.length===1?' edit':' edits') : 'No changes')});
  LO.form('lo.n.panel.'+view.title,body,rows,{pair:false});
}

LO.PATHS = LO.PATHS || {}; LO.PATHS['drum.length'] = [['lo.view', { page: 'notes', v: 'pattern' }, { track: 'drum' }]]; // (a pad's own steps: PATTERN on a drum track)
LO.add({ key: 'notes', name: 'NOTES', icon: 'pPattern', tab: 'notes', hi: 'notes', covers: ['lo.sheet', 'pattern.new', 'pattern.dup', 'pattern.clear', 'pattern.delete', 'pattern.queue', 'cell.newNotes', 'preset.load'],
  views: [{ key: 'grid', name: 'NOTES', covers: ['course.staff', 'course.read', 'lo.zoom', 'lo.scroll', 'lo.len', 'lo.page', 'lo.tool', 'sub.add', 'sub.pick', 'roll.sub', 'note.add', 'note.remove', 'note.edit', 'drum.hit', 'drum.accent', 'drum.accentStep', 'drum.velocity', 'drum.pad', 'pad.mute', 'pad.solo', 'keys.play', 'roll.draw', 'roll.select', 'sel.toggle', 'sel.set', 'sel.move'] },
    { key: 'panel', name: 'TOOLS', tip: 'Try a tool on the selected notes or the whole pattern', covers: ['spl.panel','spl.tool','spl.control','spl.field','spl.action','spl.scope','spl.compare','spl.update'] },
    { key: 'steps', name: 'STEPS', track: 'mono', covers: ['step.*', 'lo.page', 'lo.tool'] },
    { key: 'words', name: 'WORDS', track: 'pitched', covers: ['words.edit', 'note.word', 'words.open', 'words.set', 'voice.say', 'track.lang', 'track.wordsFrom', 'words.pick', 'note.lead', 'words.pron', 'words.unpron', 'lo.zoom', 'lo.scroll'] },
    { key: 'edit', name: 'EDIT', track: 'pitched', covers: ['sel.*', 'roll.draw', 'roll.select', 'notes.transpose', 'words.open'] },
    { key: 'subs', name: 'SUBS', covers: ['spl.recall','sub.*', 'roll.sub', 'lo.tool'] },
    { key: 'lanes', name: 'LANES', covers: ['lane.*'] },
    { key: 'mangles', name: 'MANGLES', covers: ['mangle.*'] },
    { key: 'pattern', name: 'PATTERN', covers: ['pattern.*', 'cube.focus', 'drum.length', 'track.div', 'track.human', 'track.groove', 'rhythm.*', 'track.clock', 'groove.save', 'library.open', 'library.keep', 'notes.transpose', 'track.snap', 'roll.fold', 'roll.chord'] },
    { key: 'track', name: 'TRACK', covers: ['track.rename', 'track.dup', 'track.remove', 'track.move', 'track.select', 'track.add', 'track.addPreset', 'track.follow', 'follow.adopt', 'drum.sound', 'lo.track'] }],
  draw(r) { const v = LO.viewOf('notes'); if (v === 'panel') notePanel(r); else if (v === 'steps') steps(r); else if (v === 'subs') subs(r); else if (v === 'edit') edit(r); else if (v === 'words') roll(r, true); else if (v === 'lanes') lanes(r); else if (v === 'mangles') mangles(r); else if (v === 'pattern') pattern(r); else if (v === 'track') track(r); else if (V.drum()) drums(sectionGrid(r)); else roll(sectionGrid(r)); } });
LO.EXCLUDE['notes.abc'] = "the pattern copied as ABC text for other programs: HI-RES NOTES's export, nothing to play or edit";
})();
