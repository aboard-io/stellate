// The guided tutorials: a card that stays under the Studio while the person works in it, on the open song. A tutorial is
// ui/tutorials/NAME.spl, one `let tutorial = {...}` read as data (ui/tutorials/README.md). Each step says what to do and
// what to look for in the song itself, so any way of doing it counts, and Undo undoes it. The card has its own strip at the
// bottom and the Studio ends where it begins (as with ui/kit/window.js), so it never covers what it talks about.
// Defines window.S88Tutorial: open({id, source}), close(), host({...}: ui/lesson-room.js), read(source), problems(tutorial).
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const doc = root.document, K = () => root.S88Kit, h = (what, attrs, ...kids) => K().h(what, attrs, ...kids);
const KEEP = 's88.tutorial', TICK = 150, STEADY = 450; // (ms: a slider on its way past the right number is not there yet)
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], SCALE = { MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10] };
/** @type {any} */ let H = null; // {song, status, playing, steps, video, go, newSong, edit}
/** @type {any} */ let T = null; // the tutorial on the card: {id, t, p (progress), seen (this visit's), phase}

// ================================================================ WHAT A STEP CAN LOOK FOR
// Everything is counted from 1, as in the addresses. A test answers [how much there is, how much is wanted, what it says].
const canon = s => String(s || '').toUpperCase().split(',')[0].trim();
const track = (s, c) => s.tracks[(c.track || 1) - 1];
const patOf = (s, sec, t) => { const x = s.sections[sec - 1], sc = x && s.scenes.find(q => q.id === x.scene), i = sc && sc.pats ? sc.pats[t - 1] : -1, tr = s.tracks[t - 1]; return tr && i != null && i >= 0 ? tr.patterns[i] || null : null; };
const stepOf = n => Math.floor(n.s) + 1, notesOf = p => (p && p.notes) || [];
const all = (list, yes) => [list.filter(yes).length, list.length];
/** the tests on one pattern: of a section, or of any pattern the track plays */
const PATTERN = {
  notes: (c, p, s) => { const low = c.below ? Math.min(...s.sections.flatMap((x, i) => notesOf(patOf(s, i + 1, c.below)).map(n => n.n))) : Infinity;
    return [notesOf(p).filter(n => stepOf(n) >= (c.from || 1) && stepOf(n) <= (c.to || 256) && n.n < low).length, c.notes]; },
  on: (c, p) => { const has = notesOf(p).filter(n => !c.drum || n.n === c.drum - 1).map(stepOf); return all(c.on, x => has.includes(x)); },
  pitches: (c, p) => [new Set(notesOf(p).map(n => n.n)).size, c.pitches],
  beside: (c, p) => { const at = new Set(notesOf(p).map(stepOf)); return [[...at].some(x => at.has(x + 1)) ? 1 : 0, 1]; },
  apart: (c, p) => [notesOf(p).some(a => notesOf(p).some(b => stepOf(a) === stepOf(b) && b.n - a.n === c.apart)) ? 1 : 0, 1],
  len: (c, p) => [(p && p.len || 16) === c.len ? 1 : 0, 1, p ? 'The pattern is ' + (p.len || 16) + ' steps long' : ''],
  long: (c, p) => [notesOf(p).some(n => (n.l || 1) >= c.long) ? 1 : 0, 1],
  slides: (c, p) => [notesOf(p).filter(n => n.g).length, c.slides],
  accents: (c, p) => [notesOf(p).filter(n => n.a).length, c.accents],
  in_key: (c, p, s) => { const keys = SCALE[s.scale] || [...NOTES.keys()], l = notesOf(p); return [l.length && l.every(n => keys.includes((n.n - (s.key | 0) + 120) % 12)) ? 1 : 0, 1]; },
};
const mineOf = seen => H.video().scenes.filter(x => !(seen.scenes || []).includes(x.id));
const thingOf = sc => sc && (sc.objects || []).find(o => o.start && o.start.w < 90); // (a pattern that fills the picture is its background)
/** the others; `seen` is what the step has kept since it began */
const SONG = {
  bpm: (c, s) => [Math.round(s.bpm) === c.bpm ? 1 : 0, 1, 'Now ' + Math.round(s.bpm)],
  key: (c, s) => [NOTES[s.key | 0] === c.key ? 1 : 0, 1, 'Now ' + NOTES[s.key | 0] + ' ' + String(s.scale || '').toLowerCase()],
  scale: (c, s) => [s.scale === c.scale ? 1 : 0, 1],
  sound: (c, s) => { const tr = track(s, c); return [tr && [tr.name, tr.patch && tr.patch.name].some(n => canon(n) === canon(c.sound)) ? 1 : 0, 1]; },
  sections: (c, s) => [s.sections.length, c.sections, s.sections.length + ' of ' + c.sections + ' sections'],
  bars: (c, s) => { const x = s.sections[(c.section || 1) - 1]; return [x && x.bars === c.bars ? 1 : 0, 1, x ? 'Now ' + x.bars + (x.bars === 1 ? ' bar' : ' bars') : '']; },
  silent: (c, s) => [s.sections.length >= c.section && !notesOf(patOf(s, c.section, c.track)).length === c.silent ? 1 : 0, 1],
  own: (c, s) => { const p = patOf(s, c.section, c.track), same = q => q === p || JSON.stringify(notesOf(q)) === JSON.stringify(notesOf(p));
    return [p && s.sections.every((x, i) => i === c.section - 1 || !same(patOf(s, i + 1, c.track))) ? 1 : 0, 1]; },
  mixed: (c, s, seen) => [seen.mix && seen.mix !== mixOf(s) ? 1 : 0, 1],
  sweep: (c, s, seen) => [Math.min(c.sweep, (seen.hi || 0) - (seen.lo || 0)), c.sweep, seen.hi > seen.lo ? 'Moved by ' + (seen.hi - seen.lo) : ''],
  listen: (c, s, seen) => Array.isArray(c.listen) ? [seen.heard || 0, c.listen.length, (seen.heard || 0) + ' of ' + c.listen.length + ' sections heard']
    : [Math.min(c.listen, Math.floor((seen.steps || 0) / 16)), c.listen, Math.min(c.listen, Math.floor((seen.steps || 0) / 16)) + ' of ' + c.listen + (c.listen === 1 ? ' bar heard' : ' bars heard')],
  scenes: (c, s, seen) => [mineOf(seen).length, c.scenes],
  things: (c, s, seen) => [mineOf(seen).filter(thingOf).length ? 1 : 0, 1],
  side: (c, s, seen) => { const o = mineOf(seen).map(thingOf).find(Boolean), x = o ? Math.round(o.start.x) : 50; return [c.side === 'left' ? x <= 40 : x >= 60, 1, o ? 'Now ' + x : '']; },
  mirror: (c, s, seen) => { const x = mineOf(seen).map(thingOf).filter(Boolean).map(o => Math.round(o.start.x)); return [x.length > 1 && x[0] <= 45 && Math.abs(x[0] + x[1] - 100) <= 6 ? 1 : 0, 1, x.length > 1 ? x[0] + ' and ' + x[1] + ' make ' + (x[0] + x[1]) : '']; },
  change: (c, s, seen) => { const b = mineOf(seen)[1]; return [b && b.trans && b.trans.mode !== 'CROSSFADE' ? 1 : 0, 1]; },
  scene_bars: (c, s, seen) => { const a = mineOf(seen)[0]; return [a && a.bars === c.scene_bars ? 1 : 0, 1, a ? 'Now ' + a.bars + (a.bars === 1 ? ' bar' : ' bars') : '']; },
};
const WITH = ['track', 'section', 'drum', 'from', 'to', 'below'], EVENTS = ['listen', 'sweep']; // (heard or done, not left in the song: once is enough)
const mixOf = s => JSON.stringify([s.tracks.map(t => [t.level, t.eq]), s.mix || null]);

/** how far a step is: {ok, have, need, say} */
function score(check, s, seen) {
  let have = 0, need = 0, say = '';
  for (const c of [].concat(check)) {
    const add = r => { const n = Number(r[1]), got = Math.max(0, Math.min(n, Number(r[0]))); have += got; need += n; if (!say && got < n) say = r[2] || (n > 1 ? got + ' of ' + n : ''); };
    const inPat = Object.keys(c).filter(k => PATTERN[k]);
    if (inPat.length) { // (the pattern that comes nearest)
      const t = c.track || 1, pats = c.section ? [patOf(s, c.section, t)] : [...new Set(s.sections.map((x, i) => patOf(s, i + 1, t)))];
      const best = (pats.length ? pats : [null]).map(p => inPat.map(k => PATTERN[k](c, p, s))).sort((a, b) => far(b) - far(a))[0]; best.forEach(add);
    }
    for (const k of Object.keys(c)) if (SONG[k]) add(SONG[k](c, s, seen));
  }
  return { ok: have >= need, have, need, say };
}
const far = list => list.reduce((a, r) => a + Math.min(1, Number(r[0]) / Number(r[1])), 0);
const isEvent = check => [].concat(check).some(c => EVENTS.some(k => k in c));

// ================================================================ READING ONE
const FIELDS = ['title', 'order', 'about', 'finish', 'song', 'steps'], STEP = ['goal', 'ask', 'at', 'focus', 'check', 'recap'];
/** what is wrong with a tutorial, in sentences (tools/spl_catalog.mjs asks too) */
function problems(t) {
  const bad = [], text = v => typeof v === 'string' && !!v.trim(), odd = (o, ok, where) => { for (const k of Object.keys(o)) if (!ok.includes(k)) bad.push(where + ' has no field called ' + k); };
  if (!t || typeof t !== 'object' || Array.isArray(t)) return ['Write let tutorial = {title, about, finish, steps}'];
  odd(t, FIELDS, 'A tutorial');
  for (const k of ['title', 'about', 'finish']) if (!text(t[k])) bad.push('Give the tutorial its ' + k);
  if (t.song != null && t.song !== 'yours') bad.push('song is "yours", or left out for a new song');
  if (!Array.isArray(t.steps) || !t.steps.length) return [...bad, 'Give the tutorial its steps'];
  t.steps.forEach((s, i) => {
    const at = 'Step ' + (i + 1);
    if (!s || typeof s !== 'object') { bad.push(at + ' is not {goal, ask, check}'); return; }
    odd(s, STEP, at);
    for (const k of ['goal', 'ask', 'recap']) if (!text(s[k])) bad.push(at + ' needs its ' + k);
    if (!/^#\//.test(s.at || '')) bad.push(at + ' needs the address it happens at, like "#/track/2"');
    for (const f of [].concat(s.focus || [])) if (!PLACES[String(f).replace(/( \d+)+$/, '')]) bad.push(at + ' points at ' + f + ', which is none of: ' + Object.keys(PLACES).join(', '));
    const checks = [].concat(s.check || []).filter(c => c && typeof c === 'object');
    if (!checks.length) bad.push(at + ' needs a check');
    for (const c of checks) { odd(c, [...WITH, ...Object.keys(PATTERN), ...Object.keys(SONG)], 'The check of step ' + (i + 1)); if (!Object.keys(c).some(k => PATTERN[k] || SONG[k])) bad.push(at + ' checks nothing'); }
  });
  return bad;
}
/** the tutorial a script declares; it runs no commands */
async function read(src) {
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await root.S88Spl.run(src, { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => 'A tutorial declares its steps; it runs no commands.', lib: () => null }, sess);
  if (!r.ok) throw new Error((r.line ? 'Line ' + r.line + ': ' : '') + r.error);
  const t = sess.vars.get('tutorial'), bad = problems(t); if (bad.length) throw new Error(bad[0] + '.');
  return t;
}

// ================================================================ WHERE THINGS ARE
// A place by its name: the selectors it may be at, the first one on screen is it.
const inTrack = (t, sel) => { const v = doc.querySelector('.m-trlvl-' + (t - 1) + '.raw-head-vol'); let e = v; while (e && !e.querySelector(sel)) e = e.parentElement; return e ? [e.querySelector(sel)] : []; };
const videoAt = k => H.video().scenes.findIndex(x => x === mineOf(T.p.seen)[k]);
const PLACES = {
  play: () => ['.ne-modal [aria-label="Play / Stop"]', '[aria-label^="Play or stop"]'],
  tempo: () => ['.raw-bpm-isl'], key: () => ['[data-raw-menu=key_scale]'], repl: () => ['#wb-repl-inp'], mix: () => ['[data-raw-menu=master_menu]'],
  clip: (k, t) => ['.track-cell[data-sec="' + (k - 1) + '"][data-track="' + (t - 1) + '"]'],
  clips: t => inTrack(t, '[aria-label="Switch track to Arrange"]'), sound: t => inTrack(t, '[aria-label="Switch track to Sound & Mix"]'), 'sound menu': () => ['[data-raw-menu=track_inst]'], cut: () => ['[aria-label=CUTOFF]'],
  notes: () => ['#ne-grid'], drum: n => ['.ne-row.drum[data-pitch="' + (n - 1) + '"]'], steps: () => ['.ne-len-inp'], 'pattern menu': () => ['[data-raw-menu=ne_pat]', '[data-raw-menu=ne_more]'],
  section: k => ['.scene-block[data-sec="' + (k - 1) + '"]'], shorter: k => ['.scene-block[data-sec="' + (k - 1) + '"] [aria-label^="Decrease section"]'], copy: k => ['.scene-block[data-sec="' + (k - 1) + '"] [aria-label="Duplicate section"]'],
  'new scene': () => ['.vd [data-key=new]'], 'add thing': () => ['.vd [data-key=add]'], across: () => ['.vd [data-key=slACROSS]'], thing: () => ['.vd .vd-open'],
  scene: () => ['.vd-scene[data-key=s' + videoAt(0) + ']'], 'copy scene': () => (doc.querySelector('.vd [data-key=longer]') ? ['.vd-settings [data-key="Another like it"]'] : []), 'shorter scene': () => ['.vd [data-key=less]'],
  change: () => ['.vd [data-key="change:' + videoAt(1) + '"]'], 'swap change': () => (doc.querySelector('.vd [data-key=show]') ? ['.vd [data-key=swap]'] : []),
};
/** on the page, and nothing lies over it (off the edge of what scrolls is still here: `near`) */
function there(el, near) {
  const r = el && el.getClientRects().length && el.getBoundingClientRect(); if (!r || !r.width || !r.height) return false;
  const x = Math.max(1, Math.min(root.innerWidth - 2, (Math.max(0, r.left) + Math.min(root.innerWidth, r.right)) / 2)), y = (r.top + r.bottom) / 2, top = doc.elementFromPoint(x, y);
  if (top && (el === top || el.contains(top) || top.contains(el))) return true;
  return !!near && !doc.querySelector('.ne-modal, .raw-modal') ;
}
/** out from under what stays at the top of a page that scrolls (the video page keeps its picture there on a phone) */
function clear(el) {
  const r = el.getBoundingClientRect(), over = doc.elementFromPoint(Math.max(1, Math.min(root.innerWidth - 2, (r.left + r.right) / 2)), r.top + 2); if (!over || el.contains(over)) return;
  let c = over, box = el.parentElement;
  while (c && getComputedStyle(c).position !== 'sticky') c = c.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  if (c && box) box.scrollTop -= c.getBoundingClientRect().bottom + 12 - r.top;
}
function targetOf(step, near) {
  const list = [].concat(step.focus || []);
  for (let i = list.length - 1; i >= 0; i--) {
    const m = /^(.*?)((?: \d+)*)$/.exec(list[i]), got = PLACES[m[1]](...m[2].trim().split(' ').map(Number));
    for (const g of got) for (const el of typeof g === 'string' ? doc.querySelectorAll(g) : [g]) if (there(el, near)) return { el, name: m[1], i, last: i === list.length - 1 };
  }
  return null;
}

// ================================================================ PROGRESS
const store = () => { try { return JSON.parse(root.localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { return {}; } };
const keep = () => { const s = store(); s.open = T ? T.id : ''; s.all = s.all || {}; if (T && T.p) s.all[T.id] = T.p; try { root.localStorage.setItem(KEEP, JSON.stringify(s)); } catch (e) { /* not kept */ } };
const step = () => T.t.steps[T.p.at];
const here = () => T.t.song === 'yours' || (T.p && T.p.song && H.song().id === T.p.song);
const hasNotes = () => H.song().tracks.some(t => (t.patterns || []).some(p => notesOf(p).length) || (t.clips || []).length);

/** go to a step. `learned`: the one just done, whose recap is shown over this one's words */
function at(i, learned) {
  const p = T.p; p.at = i; p.end = false; T.learned = learned == null ? -1 : learned; T.okAt = 0; T.fresh = true; T.ring = false; T.score = null;
  const s = H.song(), tr = track(s, [].concat(step().check)[0]);
  p.seen = { scenes: p.seen ? p.seen.scenes : H.video().scenes.map(x => x.id), mix: mixOf(s), cut: tr && tr.patch ? tr.patch.cut : 0 }; T.was = null;
  keep(); draw();
}
function begin() {
  const go = song => { T.p = { song: song || '', done: [], at: 0, src: T.src || '' }; T.phase = 'step'; at(0); K().announce('Step 1. ' + step().goal + '. ' + step().ask); };
  if (T.t.song === 'yours') return go('');
  T.phase = 'wait'; draw();
  const was = T; return H.newSong(T.t.title).then(id => { if (T === was) go(id); }, e => { if (T === was) { T.phase = 'bad'; T.err = String(e && e.message || e); draw(); } });
}

let timer = 0;
function tick() {
  if (!T || !T.t || !H.ready()) return;
  if (T.phase === 'open') { // (the song is here now)
    if (T.p && here()) { T.phase = T.p.end ? 'end' : 'step'; if (!T.p.end) { T.fresh = true; T.okAt = 0; T.learned = -1; } draw(); }
    else if (T.t.song === 'yours' || !hasNotes()) { begin(); return; }
    else { T.phase = 'ask'; draw(); }
  }
  if (T.phase === 'ask' && T.p && here()) { T.phase = 'open'; return; } // (Undo and Redo go in and out of it)
  if ((T.phase === 'step' || T.phase === 'end') && !here()) { T.phase = 'ask'; draw(); return; }
  if (T.phase === 'step') look();
  ring();
}
/** what has been heard and turned since the step began */
function follow(c, s, seen) {
  if (c.sweep) { const tr = track(s, c), v = tr && tr.patch ? tr.patch.cut : 0; seen.lo = Math.min(seen.lo == null ? v : seen.lo, v); seen.hi = Math.max(seen.hi == null ? v : seen.hi, v); }
  if (!c.listen) return;
  const on = H.playing(), pos = on ? H.steps() : null, was = T.was; T.was = pos;
  if (!on) return;
  if (was != null && pos > was && pos - was < 32) seen.steps = (seen.steps || 0) + pos - was;
  if (!Array.isArray(c.listen)) return;
  const bars = s.sections.map(x => x.bars * (x.repeat || 1) * 16), total = bars.reduce((a, b) => a + b, 0) || 1; let left = pos % total, k = 0;
  while (k < bars.length - 1 && left >= bars[k]) left -= bars[k++];
  if (c.listen[seen.heard || 0] === k + 1) seen.heard = (seen.heard || 0) + 1;
}
function look() {
  const s = H.song(), p = T.p, st = step(), now = root.performance.now();
  for (const c of [].concat(st.check)) follow(c, s, p.seen);
  const sc = score(st.check, s, p.seen), before = T.learned >= 0 ? T.t.steps[T.learned] : null;
  if (before && !p.done[p.at] && !isEvent(before.check) && !score(before.check, s, p.seen).ok && !('mixed' in [].concat(before.check)[0])) { // (Undo: the last one is to do again)
    const i = T.learned; p.done[i] = false; at(i); K().announce('That was undone. ' + step().goal); return;
  }
  if (p.done[p.at] && !sc.ok && !isEvent(st.check) && !('mixed' in [].concat(st.check)[0])) { p.done[p.at] = false; T.fresh = false; keep(); }
  if (sc.ok && !p.done[p.at]) {
    T.okAt = T.okAt || now;
    if (T.fresh || now - T.okAt >= STEADY) { // (fresh: it was so already when the step came up: said, and left for the person to go on)
      p.done[p.at] = true;
      if (!T.fresh) { const i = p.at; if (i + 1 < T.t.steps.length) { at(i + 1, i); K().announce('Done. ' + T.t.steps[i].recap + ' Next: ' + step().goal + '. ' + step().ask); } else end(i); return; }
      keep();
    }
  } else if (!sc.ok) T.okAt = 0;
  T.fresh = false; T.score = sc; draw();
}
function end(i) { T.p.end = true; T.phase = 'end'; T.learned = i; T.ring = false; keep(); draw(); K().announce('That is ' + T.t.title + '. ' + T.t.finish); }

// ================================================================ THE CARD
/** @type {any} */ let C = null; // its parts
const live = (el, key, fn) => { if (el._live !== key) { el._live = key; fn(); } };
function build() {
  const k = root.S88LabKit, name = h('h2.tut-name'), count = h('span.tut-count'), dots = h('ol.tut-dots', { 'aria-hidden': 'true' }), goal = h('h3.tut-goal'), ask = h('p.tut-ask'), learned = h('p.tut-learned'), say = h('span.tut-say'), bar = h('i'), meter = h('div.tut-meter', { role: 'meter', 'aria-valuemin': 0 }, bar), far = h('div.tut-far', null, meter, say);
  const show = k.button(msg('tutorial-show-me-where'), where, { title: msg('tutorial-go-there-and-mark-it') }), back = k.button(msg('tutorial-back'), () => at(Math.max(0, T.p.at - 1))), next = k.button(msg('tutorial-skip'), () => { if (T.phase === 'ask') return begin(); if (T.phase === 'end') { T.p = null; T.phase = 'open'; if (T.t.song === 'yours' || !hasNotes()) begin(); else { T.phase = 'ask'; draw(); } return; } if (T.p.at + 1 < T.t.steps.length) at(T.p.at + 1); else end(-1); }, { main: true });
  const shut = h('button.p-btn.ico-only.tut-x', { type: 'button', title: msg('tutorial-close-it-opens-again-where-you'), 'aria-label': msg('tutorial-close-the-tutorial'), onclick: close, html: root.S88Icons ? root.S88Icons.svg('del', 14) : 'x' });
  const el = h('section.tut', { 'aria-label': msg('tutorial-tutorial'), 'aria-keyshortcuts': 'F8', tabindex: '-1' }, h('header.tut-head', null, name, count, dots, shut), h('div.tut-body', null, learned, goal, ask, far), h('footer.tut-foot', null, back, show, next));
  const mark = h('div.tut-ring', { 'aria-hidden': 'true', hidden: true });
  doc.body.append(el, mark); doc.body.classList.add('has-tut');
  const size = () => { const v = el.offsetHeight; if (v !== C.h) { C.h = v; doc.documentElement.style.setProperty('--tut-h', v + 'px'); if (!doc.querySelector('.raw-deep-menu')) root.dispatchEvent(new Event('resize')); } }; // (a menu closes when the window changes)
  C = { el, mark, name, count, dots, goal, ask, learned, say, bar, meter, far, show, back, next, h: 0, watch: new ResizeObserver(size) }; C.watch.observe(el);
}
function draw() {
  if (!T) return; if (!C) build();
  const { t, p, phase } = T, stepping = phase === 'step', st = stepping ? step() : null, done = stepping && p.done[p.at], sc = stepping ? T.score || { have: 0, need: 1, say: '' } : null;
  live(C.name, t ? t.title : T.id, () => { C.name.textContent = t ? t.title : ''; });
  live(C.count, phase + (p ? p.at : ''), () => { C.count.textContent = stepping ? msg('tutorial-step-of',{step:p.at + 1,count:t.steps.length}) : ''; });
  live(C.dots, phase + (p ? p.at + ':' + p.done.join() : ''), () => C.dots.replaceChildren(...(stepping ? t.steps.map((s, i) => h('li' + (p.done[i] ? '.is-done' : '') + (i === p.at ? '.is-at' : ''))) : [])));
  const words = phase === 'bad' ? ['It did not open', T.err] : phase === 'wait' ? ['A new song', 'One moment.'] : phase === 'end' ? ['That is the end', t.finish]
    : phase === 'ask' ? [p ? 'Its song is not open' : 'Start in a new song?', (p ? 'This tutorial goes on in the song it began with. You can start again in a new one. ' : t.about + ' It begins in a new, empty song. ') + 'Undo brings the open song back.'] : st ? [st.goal, st.ask] : ['', ''];
  live(C.goal, words.join('|'), () => { C.goal.textContent = words[0]; C.ask.textContent = words[1]; });
  const recap = done ? st.recap : phase !== 'ask' && t && T.learned >= 0 ? t.steps[T.learned].recap : '';
  live(C.learned, (done ? 'd' : '') + recap, () => { C.learned.hidden = !recap; C.learned.textContent = recap; });
  C.el.classList.toggle('is-done', !!done); C.el.classList.toggle('is-bad', phase === 'bad');
  C.far.hidden = !stepping || done;
  live(C.say, sc ? [sc.have, sc.need, sc.say].join() : '', () => { if (!sc) return; C.say.textContent = sc.say; C.bar.style.width = 100 * sc.have / sc.need + '%'; C.meter.hidden = !(sc.need > 1); C.meter.setAttribute('aria-valuemax', String(sc.need)); C.meter.setAttribute('aria-valuenow', String(sc.have)); C.meter.setAttribute('aria-valuetext', sc.say || msg('tutorial-count-of',{count:sc.have,all:sc.need})); });
  C.show.hidden = !stepping || done; C.show.setAttribute('aria-pressed', String(!!T.ring)); C.back.hidden = !stepping || !p.at;
  C.next.hidden = phase === 'bad' || phase === 'wait' || phase === 'open'; const label = phase === 'ask' ? msg('tutorial-start-in-a-new-song') : phase === 'end' ? msg('tutorial-start-again') : done ? (p.at + 1 < t.steps.length ? msg('tutorial-next') : msg('tutorial-finish')) : msg('tutorial-skip');
  live(C.next, label, () => { C.next.set(label); C.next.classList.toggle('is-won', !!done || phase === 'ask'); });
}

// ---- Show me where: the page it is on, the control brought into view, a ring round it that follows it about
async function where() {
  if (T.ring) { T.ring = false; draw(); ring(); return; }
  const mine = T, st = step(); let f = targetOf(st, true);
  if (!f || !f.last) {
    const video = /^#\/video/.test(st.at), there = video && doc.querySelector('.vd');
    if (!there || !f) { await H.go(video && videoAt(0) >= 0 ? '#/video/' + (videoAt(/^(thing|change)/.test([].concat(st.focus)[0]) && videoAt(1) >= 0 ? 1 : 0) + 1) : st.at); await new Promise(ok => root.setTimeout(ok, 120)); }
    if (T !== mine || T.phase !== 'step' || step() !== st) return; f = targetOf(st, true);
    const w = doc.querySelector('.arrange-wrap'); if (!(f && f.last) && w && w.scrollLeft) { w.scrollLeft = 0; await new Promise(ok => root.setTimeout(ok, 200)); if (T !== mine || T.phase !== 'step' || step() !== st) return; f = targetOf(st, true); } // (scrolled along, a phone folds the heads of the rows away)
  }
  T.ring = true; draw();
  if (f) { f.el.scrollIntoView({ block: f.el.offsetHeight > root.innerHeight / 2 ? 'nearest' : 'center', inline: 'nearest', behavior: 'auto' }); clear(f.el); K().announce('Marked: ' + f.name + '. ' + (f.el.getAttribute('aria-label') || '')); }
  ring();
}
function ring() {
  if (!C) return; const f = T && T.ring && T.phase === 'step' && !T.p.done[T.p.at] ? targetOf(step(), false) : null;
  C.mark.hidden = !f; if (!f) return;
  const r = f.el.getBoundingClientRect(); let right = r.right; if (f.name === 'drum') { const g = doc.getElementById('ne-grid'); if (g) right = Math.max(right, g.getBoundingClientRect().right); }
  const x = Math.max(2, r.left - 4), y = Math.max(2, r.top - 4), w = Math.min(root.innerWidth - 2, right + 4) - x, z = Math.min(root.innerHeight - C.h - 2, r.bottom + 4) - y;
  Object.assign(C.mark.style, { left: x + 'px', top: y + 'px', width: Math.max(8, w) + 'px', height: Math.max(8, z) + 'px' });
}

// ================================================================ OPENING AND CLOSING
/** @param {{ id: string, source?: string }} what (source: its script as edited in the Studio) */
async function open(what) {
  const old = (store().all || {})[what.id], src = what.source || (what.again && old && old.src) || '', mine = T = { id: what.id, src, t: null, p: null, phase: 'open', learned: -1 };
  try {
    const text = src || await fetch('tutorials/' + encodeURIComponent(what.id) + '.spl').then(r => { if (!r.ok) throw new Error('There is no tutorial called ' + what.id); return r.text(); });
    const t = await read(text); if (T !== mine) return;
    if (old && old.at < t.steps.length && Array.isArray(old.done)) mine.p = Object.assign(old, { src }); mine.t = t;
  } catch (e) { if (T !== mine) return; mine.t = null; mine.phase = 'bad'; mine.err = String(e && e.message || e); draw(); return; }
  keep(); draw(); if (!timer) timer = root.setInterval(tick, TICK); tick();
}
function close() {
  if (C) { const inside = C.el.contains(doc.activeElement); C.watch.disconnect(); C.el.remove(); C.mark.remove(); C = null; doc.body.classList.remove('has-tut'); doc.documentElement.style.setProperty('--tut-h', '0px'); root.dispatchEvent(new Event('resize')); if (inside) { const b = doc.querySelector('[aria-label^="Play or stop"]'); if (b) b.focus({ preventScroll: true }); } }
  if (T) { keep(); T = null; const s = store(); s.open = ''; try { root.localStorage.setItem(KEEP, JSON.stringify(s)); } catch (e) { /* not kept */ } }
  root.clearInterval(timer); timer = 0;
}
if (doc) root.addEventListener('keydown', ev => {
  if (!C) return;
  if (ev.key === 'F8') { ev.preventDefault(); if (C.el.contains(doc.activeElement)) { if (C.from && C.from.isConnected) C.from.focus(); else doc.activeElement.blur(); } else { C.from = doc.activeElement; (C.show.hidden ? C.next : C.show).focus(); } }
  else if (ev.key === 'Tab' && C.el.contains(doc.activeElement) && doc.querySelector('.raw-modal')) { // (a dialog keeps Tab to itself, and the card is not in it)
    const l = [...C.el.querySelectorAll('button:not([hidden]):not([disabled])')], i = l.indexOf(doc.activeElement) + (ev.shiftKey ? -1 : 1); ev.preventDefault(); ev.stopImmediatePropagation(); l[(i + l.length) % l.length].focus();
  }
}, true);

root.S88Tutorial = { open, close, read, problems,
  host(o) { H = o; const id = store().open; if (id) open({ id, again: true }); },
  get now() { return T && { id: T.id, phase: T.phase, at: T.p ? T.p.at : 0, done: T.p ? T.p.done.slice() : [], steps: T.t ? T.t.steps : [] }; } };
})(typeof window !== 'undefined' ? window : globalThis);
