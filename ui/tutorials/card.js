// THE TUTORIALS: a small card that stays on the page while the person works. A tutorial is ui/tutorials/NAME.spl, one `let tutorial = {...}`
// read as data (README.md beside it). Each step says one thing to do and what to look for in the song itself, so any way of doing it
// counts, and Undo undoes it. What the step talks about has a ring round it when it is on the screen; Show me goes there.
// Loaded by ui/room-learn.js when one is opened. Defines window.S88TutorialCard: open(id, g, source), close(), now, read(source), problems(t).
(function (root) {
'use strict';
const msg = (root.S88L10n || require('../lib/l10n/index.js')).t;
const doc = root.document, KEEP = 's88.tutorials', TICK = 150, STEADY = 450, WRITING = 1500; // (ms: a slider on its way past the right number is not there yet, and who has written enough notes may have more to write)
const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], SCALE = { MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10] };
/** @type {any} */ let T = null; // the tutorial that is open: {id, t, p (its progress), phase, okAt, fresh, score, was, won (its step was just done, and is being heard)}
/** @type {any} */ let g = null; let C = null, timer = 0;
/** the page's own element maker, there once a card is open @type {S88PlainApi['h']} */ let H;

// ================================================================ WHAT A STEP CAN LOOK FOR
// Everything is counted from 1, as on the screen. A test answers [how much there is, how much is wanted, what it says].
const song = () => root.S88.song, canon = (/** @type {unknown} */ s) => (String(s || '').toUpperCase().split(',')[0] ?? '').trim(), notesOf = (/** @type {Pattern | null | undefined} */ p) => (p && p.notes) || [], stepOf = (/** @type {{ s: number }} */ n) => Math.floor(n.s) + 1, bars = (/** @type {number} */ n) => n + (n === 1 ? ' bar' : ' bars');
/** @param {Song} s @param {number} part @param {number} t @returns {Pattern | null} */
const patOf = (s, part, t) => { const x = s.sections[part - 1], sc = x && s.scenes.find(q => q.id === x.scene), i = sc && sc.pats ? sc.pats[t - 1] : -1, tr = s.tracks[t - 1]; return tr && i != null && i >= 0 ? tr.patterns[i] || null : null; };
/** the tests on the notes of a sound: in one part, or in any part */
const PATTERN = {
  anchor: (c,p) => [notesOf(p).some(n=>n.s===0 && n.n===c.anchor[0] && n.l>=c.anchor[1])?1:0,1],
  soft: (c, p) => {
    const hits = notesOf(p).filter(n => !c.drum || n.n === c.drum - 1);
    return [hits.filter(n => (n.v ?? 100) <= c.soft).length, Math.max(1, hits.length)];
  },
  // Count changed pitch positions, ignoring velocity, duration and selection order.
  changed: (c, p, s) => {
    const first = notesOf(patOf(s, 1, c.track));
    const moved = new Set(notesOf(p).filter(n => first.some(a => a.s === n.s) && !first.some(a => a.s === n.s && a.n === n.n)).map(n => n.s));
    return [moved.size, c.changed];
  },
  off: (c, p) => {
    const hits = notesOf(p).filter(n => !c.drum || n.n === c.drum - 1).map(stepOf);
    return [c.off.filter(x => !hits.includes(x)).length, c.off.length];
  },
  rest: (c, p) => [p && !notesOf(p).some(n => n.s + (n.l || 1) > p.len - c.rest) ? 1 : 0, 1],
  notes: (c, p, s) => { const low = c.below ? Math.min(...s.sections.flatMap((x, i) => notesOf(patOf(s, i + 1, c.below)).map(n => n.n))) : Infinity; return [notesOf(p).filter(n => (!c.drum || n.n === c.drum - 1) && stepOf(n) >= (c.from || 1) && stepOf(n) <= (c.to || 256) && n.n < low).length, c.notes]; },
  on: (c, p) => { const has = notesOf(p).filter(n => !c.drum || n.n === c.drum - 1).map(stepOf); return [c.on.filter(x => has.includes(x)).length, c.on.length]; },
  pitches: (c, p) => [new Set(notesOf(p).map(n => n.n)).size, c.pitches],
  beside: (c, p) => { const at = new Set(notesOf(p).map(stepOf)); return [[...at].some(x => at.has(x + 1)) ? 1 : 0, 1]; },
  // (off the beat, where a kick on every beat leaves room; and the letter the last one lands on)
  between: (c, p) => [new Set(notesOf(p).map(stepOf).filter(x => x % 4 !== 1)).size, c.between],
  ends: (c, p) => { const last = Math.max(-1, ...notesOf(p).map(n => n.s)); return [notesOf(p).some(n => n.s === last && [].concat(c.ends).includes(KEYS[n.n % 12])) ? 1 : 0, 1]; },
  apart: (c, p) => [notesOf(p).some(a => notesOf(p).some(b => stepOf(a) === stepOf(b) && b.n - a.n === c.apart)) ? 1 : 0, 1],
  len: (c, p) => [(p && p.len || 16) === c.len ? 1 : 0, 1, p ? 'Now ' + (p.len || 16) + ' steps' : ''],
  long: (c, p) => [notesOf(p).some(n => (n.l || 1) >= c.long) ? 1 : 0, 1],
  slides: (c, p) => [notesOf(p).filter(n => n.g).length, c.slides], accents: (c, p) => [notesOf(p).filter(n => n.a).length, c.accents],
  in_key: (c, p, s) => { const keys = SCALE[s.scale] || [...KEYS.keys()], l = notesOf(p); return [l.length && l.every(n => keys.includes((n.n - (s.key | 0) + 120) % 12)) ? 1 : 0, 1]; },
};
const film = () => { try { return g.tutorial?.scenes() || []; } catch { return []; } }; // (the video is loaded when it is first shown)
const mine = seen => { if (!seen.scenes) { const l = film(); if (l.length) seen.scenes = l.map(x => x.id); return []; } return film().filter(x => !seen.scenes.includes(x.id)); };
const thingOf = sc => sc && (sc.objects || []).find(o => o.start && o.start.w < 90), across = o => Math.round(o.start.x); // (a pattern that fills the picture is its background)
const padsOf = kit => (Array.isArray(kit) ? kit : (kit && kit.kit) || []).map(x => canon(x && x.name)).join('|') || 'none', kitCalled = name => { const l = root.S88L && root.S88L.loadPresets('kits') || []; return l.find(k => k.name === name) || l.find(k => canon(k.name) === canon(name)); };
/** the others; `seen` is what the step has kept since it began */
// A named variant (e.g. sampled) matters even when the instrument names match.
const matchesSound = (tr, name) => String(name).includes(',')
  ? String(tr.patch?.name || '').trim().toLowerCase() === name.trim().toLowerCase()
  : [tr.name, tr.patch?.name].some(n => canon(n) === canon(name));
const SONG = {
  transition: (c, s) => [s.sections[c.part - 1]?.transition?.mode === c.transition ? 1 : 0, 1],
  span: (c, s) => [s.sections[c.part - 1]?.transition?.length === c.span ? 1 : 0, 1],
  meter: (c, s) => [((s.meter?.num || 4) + '/' + (s.meter?.den || 4)) === c.meter ? 1 : 0, 1],
  bpm: (c, s) => [Math.round(s.bpm) === c.bpm ? 1 : 0, 1, 'Now ' + Math.round(s.bpm)], key: (c, s) => [KEYS[s.key | 0] === c.key ? 1 : 0, 1, 'Now ' + KEYS[s.key | 0] + ' ' + String(s.scale || '').toLowerCase()], scale: (c, s) => [s.scale === c.scale ? 1 : 0, 1],
  sound: (c, s) => { const tr = s.tracks[(c.track || 1) - 1]; return [tr && (tr.mode === 3 ? padsOf(tr.kit) === padsOf(kitCalled(c.sound)) : matchesSound(tr, c.sound)) ? 1 : 0, 1]; }, // (a kit is known by its drums: a track keeps its own name)
  parts: (c, s) => [s.sections.length, c.parts, s.sections.length + ' of ' + c.parts], bars: (c, s) => { const x = s.sections[(c.part || 1) - 1]; return [x && x.bars === c.bars ? 1 : 0, 1, x ? 'Now ' + bars(x.bars) : '']; },
  silent: (c, s) => [s.sections.length >= c.part && !notesOf(patOf(s, c.part, c.track)).some(n => !c.drum || n.n === c.drum - 1) === c.silent ? 1 : 0, 1],
  own: (c, s) => { const p = patOf(s, c.part, c.track), same = q => q === p || JSON.stringify(notesOf(q)) === JSON.stringify(notesOf(p)); return [p && s.sections.every((x, i) => i === c.part - 1 || !same(patOf(s, i + 1, c.track))) ? 1 : 0, 1]; },
  mixed: (c, s, seen) => [seen.mix && seen.mix !== mixOf(s) ? 1 : 0, 1], sweep: (c, s, seen) => [Math.min(c.sweep, (seen.hi || 0) - (seen.lo || 0)), c.sweep, seen.hi > seen.lo ? 'Moved by ' + Math.round(seen.hi - seen.lo) : ''],
  listen: (c, s, seen) => { const all = Array.isArray(c.listen), n = all ? c.listen.length : c.listen, x = Math.min(n, all ? seen.heard || 0 : Math.floor((seen.steps || 0) / root.S88Piece.metre(s).bar)); return [x, n, x + ' of ' + (all ? n + ' parts' : bars(n)) + ' heard']; },
  scenes: (c, s, seen) => [mine(seen).length, c.scenes], things: (c, s, seen) => [mine(seen).some(thingOf) ? 1 : 0, 1],
  side: (c, s, seen) => { const o = mine(seen).map(thingOf).find(Boolean); return [o && (c.side === 'left' ? across(o) <= 40 : across(o) >= 60) ? 1 : 0, 1]; },
  mirror: (c, s, seen) => { const x = mine(seen).map(thingOf).filter(Boolean).map(across); return [x.length > 1 && x[0] <= 45 && Math.abs(x[0] + x[1] - 100) <= 8 ? 1 : 0, 1, x.length > 1 ? x[0] + ' from the left, ' + (100 - x[1]) + ' from the right' : '']; },
  change: (c, s, seen) => { const b = mine(seen)[1], m = b && (b.trans ? b.trans.mode : 'CUT'); if (m && !seen.change) seen.change = m; return [m && m !== seen.change ? 1 : 0, 1]; }, // (what it was is noted when the step is first looked at)
  scene_bars: (c, s, seen) => { const a = mine(seen)[0]; return [a && a.bars === c.scene_bars ? 1 : 0, 1, a ? 'Now ' + bars(a.bars) : '']; },
};
const WITH = ['track', 'part', 'drum', 'from', 'to', 'below'], EVENTS = ['listen', 'sweep', 'mixed'], mixOf = s => JSON.stringify([s.tracks.map(t => [t.level, t.eq]), s.mix || null]); // (EVENTS: heard or done, not left in the song. Once is enough)
const more = st => [].concat(st.check).some(c => c.notes || c.changed || c.pitches);
const far = list => list.reduce((a, r) => a + Math.min(1, Number(r[0]) / Number(r[1])), 0), isEvent = check => [].concat(check).some(c => EVENTS.some(k => k in c));
/** how far a step is: {ok, have, need, say} */
function score(check, s, seen) { let have = 0, need = 0, say = ''; const add = r => { const n = Number(r[1]), got = Math.max(0, Math.min(n, Number(r[0]))); have += got; need += n; if (!say && got < n) say = r[2] || (n > 1 ? got + ' of ' + n : ''); };
  for (const c of [].concat(check)) { const inPat = Object.keys(c).filter(k => PATTERN[k]); if (inPat.length) { const t = c.track || 1, pats = c.part ? [patOf(s, c.part, t)] : [...new Set(s.sections.map((x, i) => patOf(s, i + 1, t)))]; (pats.length ? pats : [null]).map(p => inPat.map(k => PATTERN[k](c, p, s))).sort((a, b) => far(b) - far(a))[0].forEach(add); } for (const k of Object.keys(c)) if (SONG[k]) add(SONG[k](c, s, seen)); } // (the notes that come nearest)
  return { ok: have >= need, have, need, say }; }

// ================================================================ WHERE THINGS ARE
const key = k => '[data-k="' + k + '"]', named = (sel, text) => [...doc.querySelectorAll(sel)].filter(e => (e.querySelector('span') || e).textContent.trim() === text || e.textContent.trim() === text), mineAt = n => { const m = T && T.p && mine(T.p.seen)[n - 1]; return m ? film().indexOf(m) : -1; };
/** what the bar at the top has, or the menu of the song where the bar is a phone's and has no room for it */
const top = k => { const l = [...doc.querySelectorAll('.bar ' + key(k))]; return l.length ? l : [...doc.querySelectorAll('.bar ' + key('song'))]; };
/** the notes on the screen are those of more than one part */
/** @param {Song} s @param {number} k @param {number} t */
const isShared = (s,k,t) => {
  const p=patOf(s,k+1,t+1);
  return !!p && s.sections.some((_,i)=>i!==k && patOf(s,i+1,t+1)===p);
};
const shared = () => isShared(song(),g.U.k,g.U.t);
/** a sound in the browser by its name, and once it is chosen the button that puts it on the track */
const found = name => {
  const rows = [...doc.querySelectorAll('.finder .row')].filter(e => e.querySelector('b')?.textContent === name && there(e));
  return rows.some(e => e.getAttribute('aria-selected') === 'true') ? [...doc.querySelectorAll('.finder ' + key('use')), ...rows] : rows;
};
/** a place by its name: the selector it is at, or the elements */
const PLACES = {
  play: () => '.bar ' + key('play'), start: () => g.playing() || g.where() < 0.01 ? [] : top('start'), // (there already: nothing to press)
  tempo: () => top('tempo-menu'), key: () => top('key-menu'), metre: () => top('metre-menu'), library: () => '.bar ' + key('side') + ', ' + key('dock.browser'),
  part: n => key('sec' + (n - 1)), end: n => key('grip' + (n - 1)), 'add part': () => key('addsec'), transition: n => key('tn' + (n - 1)),
  tab: k => key('dock.' + k), sound: () => { const l = [...doc.querySelectorAll('.draw ' + key('sound'))]; return l.length ? l : '.draw ' + key('instrument.menu'); }, // (a phone has it in the menu)
  pick: found, 
  // (the point on the filter's curve; a bar where its settings are laid out)
  cut: () => '.draw :is(.rg-strip i[data-song$=".patch.cut"], .rg:not(.rg-in *)[data-k$=".patch.cut"])',
  notes: () => key('roll'), drum: n => key('row' + (n - 1)), fill: n => key('rowmenu' + (n - 1)), under: () => key('loud'),
  // (a phone has the second in the menu of the first)
  double: () => key('length'), only: () => shared() && !doc.querySelector(key('different')) ? key('length') : key('different'),
  transforms: () => key('notes:transforms') + '[aria-pressed=false]',
  lane: k => doc.querySelector(key('lane:' + k) + '[aria-pressed=true]') ? key('loud') : key('lane:' + k), // (its button, then the lane it opens)
  console: () => key('mx.menu') + ', ' + key('mx.console'), balance: () => named('button', msg('daw-balance-it-for-me')),
  'new scene': () => named('button', 'Add'), 'copy scene': () => named('button', 'Copy').slice(0, 1), shapes: () => key('vid.shelf'), circle: () => '[data-k^="vid.picCIRCLE"]', place: () => key('vid.pad'), scene: n => key('vs' + mineAt(n)) + ', ' + key('vid.sc' + mineAt(n)), change: () => named('b, span', 'Comes in by').map(e => e.nextElementSibling).filter(Boolean).slice(0, 1), bars: n => (g.tutorial?.scene() - 1 === mineAt(1) ? key('Scene length:' + n) : []),
  thing: () => { const o = T && T.p && mine(T.p.seen).map(thingOf).filter(Boolean).pop(); return o ? key('vt' + o.id) : []; },
};
const place = f => { const m = /^([^:]+)(?::(.*))?$/.exec(f); return m && PLACES[m[1]] ? [PLACES[m[1]], /^\d+$/.test(m[2]) ? +m[2] : m[2]] : null; };
/** the part of a thing that is on the screen: what its scrolling boxes leave of it */
function shown(el) { if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); let l = Math.max(0, r.left), t = Math.max(0, r.top), R = Math.min(root.innerWidth, r.right), B = Math.min(root.innerHeight, r.bottom); for (let e = el.parentElement; e && e !== doc.body; e = e.parentElement) if (getComputedStyle(e).overflow !== 'visible') { const q = e.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom); } return R - l > 4 && B - t > 4 ? { left: l, top: t, right: R, bottom: B } : null; }
/** on the screen, and nothing lies over it but this card, or a button of its own: a part's menu (sec1.menu) covers most of the part on a phone */
function there(el) {
  const r = shown(el); if (!r) return false;
  const top = doc.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2), k = el.dataset.k;
  return !!top && (el === top || el.contains(top) || top.contains(el) || !!top.closest('.tcard') || !!k && !!top.closest('[data-k^="' + root.CSS.escape(k) + '."]'));
}
/** into view, moving only what is meant to scroll: the page itself stays where it is. On a phone the card is over the foot of the page, so what is brought comes to rest above it */
function bring(el) {
  const card = C && C.el.getBoundingClientRect(), over = q => !!card && card.left <= q.left + 20 && card.right >= q.right - 20 && card.top > q.top + 80 ? Math.min(q.bottom, card.top) : q.bottom;
  for (let e = el.parentElement; e && e !== doc.body; e = e.parentElement) {
    const c = getComputedStyle(e), r = el.getBoundingClientRect(), q = e.getBoundingClientRect(), foot = over(q);
    if (/auto|scroll/.test(c.overflowX) && e.scrollWidth > e.clientWidth && r.width < q.width && (r.left < q.left || r.right > q.right)) e.scrollLeft += (r.left + r.right - q.left - q.right) / 2;
    if (/auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight && r.height < q.height && (r.top < q.top || r.bottom > foot)) e.scrollTop += (r.top + r.bottom - q.top - foot) / 2;
  }
}
const all = f => { const p = place(f), got = p ? p[0](p[1]) : []; return (typeof got === 'string' ? [...doc.querySelectorAll(got)] : got).filter(e => e.offsetWidth && !e.closest('.za-f.rest')); }; // (what is covered is still in the page)
/** the furthest of the step's places that is on the screen: the first is where to begin, the last the thing itself */
function target(st) { const l = [].concat(st.focus || []); for (let i = l.length - 1; i >= 0; i--) for (const el of all(l[i])) if (there(el)) return el; return null; }
const wait = async (yes, ms = 2600) => { const end = root.performance.now() + ms; while (!yes() && root.performance.now() < end) await new Promise(r => setTimeout(r, 60)); return yes(); };
/** go to where a step happens: "top", "part 2", "notes 1 3" (part, sound), "sound 2", "mix", "video" */
async function where() {
  C.el.classList.remove('tells');
  const st = step(), [what, a, b] = String(st.at || 'top').split(' '), page = g.tutorial, was = T, { U } = g;
  g.leave();
  if (what === 'top') return;
  const k = Math.min(song().sections.length, what === 'notes' || what === 'part' ? +a : U.k + 1) - 1;
  const t = Math.min(song().tracks.length, what === 'notes' ? +b : what === 'sound' ? +a : U.t + 1) - 1;
  U.k = Math.max(0, k);
  U.t = Math.max(0, t);
  U.sel = [];
  // (on a phone the browser, once open, stays over what is visited)
  if (doc.querySelector(key('dock.browser') + '[aria-selected=true]')) doc.querySelector(key('dock.tracks')).click();
  page.visit({ notes: 't' + U.t + '.p' + U.k, sound: 't' + U.t + '.sound', part: 'part' + (U.k + 1) }[what] || what);
  await wait(() => [].concat(st.focus || []).some(f => all(f).length));
  if (T !== was || T.phase !== 'step' || step() !== st) return;
  for (const f of [].concat(st.focus || []).slice().reverse()) {
    const el = all(f)[0];
    if (el) { bring(el); break; }
  }
  if (what === 'notes') { // (the notes find their own place a moment after they are drawn)
    await wait(() => doc.querySelector('.roll')?.onscroll);
    if (T !== was || T.phase !== 'step' || step() !== st) return;
    rows();
  }
  mark();
}
/** the rows a step is about, in sight and clear of the card: those of its example, or of the notes that are there */
function rows() {
  const roll = doc.querySelector('.roll'), pat = patOf(song(), g.U.k + 1, g.U.t + 1);
  if (!step().at.startsWith('notes') || !roll || song().tracks[g.U.t].mode === 3) return;
  const eg = [].concat(step().do || []).flatMap(d => d.notes || []).map(n => written(n).n), l = eg.length ? eg : notesOf(pat).map(n => n.n);
  const at = n => doc.querySelector('.nekey[aria-label="' + KEYS[n % 12] + (Math.floor(n / 12) - 1) + '"]')?.getBoundingClientRect(), a = l.length && at(Math.max(...l)), b = l.length && at(Math.min(...l));
  if (!a || !b) return;
  const q = roll.getBoundingClientRect(), card = C.el.getBoundingClientRect(), loud = doc.querySelector(key('loud'))?.getBoundingClientRect();
  const foot = Math.min(q.bottom, loud ? loud.top : q.bottom, card.top > q.top + 80 && card.left < q.right - 80 && card.right > q.left + 80 ? card.top : q.bottom), head = q.top + 24;
  if (a.top < head || b.bottom > foot) roll.scrollTop += (a.top + b.bottom - head - foot) / 2;
}

// ================================================================ READING ONE
/** a note of an example as it is written, [step, "A1", length, velocity], or of one row of a kit, [step]: as the song keeps it, or null */
function written(x, drum) {
  if (drum && typeof x === 'number') x = [x];
  if (!Array.isArray(x) || !(x[0] >= 1)) return null;
  const m = drum ? null : /^([A-G]#?)(\d)$/.exec(String(x[1]));
  if (!drum && !m) return null;
  return { s: x[0] - 1, n: drum ? drum - 1 : KEYS.indexOf(m[1]) + 12 * (+m[2] + 1), l: drum ? 1 : x[2] || 2, v: x[drum ? 1 : 3] || 100 };
}
const FIELDS = ['plans', 'copy', 'title', 'order', 'about', 'finish', 'song', 'start', 'steps'], STEP = ['priority', 'fact', 'after', 'goal', 'why', 'ask', 'at', 'focus', 'check', 'recap', 'do'];
/** what is wrong with a tutorial, in sentences */
function problems(t) {
  const bad = [], text = v => typeof v === 'string' && !!v.trim(), odd = (o, ok, w) => { for (const k of Object.keys(o)) if (!ok.includes(k)) bad.push(w + ' has no field called ' + k); }; if (!t || typeof t !== 'object' || Array.isArray(t)) return ['Write let tutorial = {title, about, finish, steps}'];
  odd(t, FIELDS, 'A tutorial'); for (const k of ['title', 'about', 'finish']) if (!text(t[k])) bad.push('Give the tutorial its ' + k); if (t.song != null && t.song !== 'yours') bad.push('song is "yours", or left out for a new song'); if (!Array.isArray(t.steps) || !t.steps.length) return [...bad, 'Give the tutorial its steps'];
  if (t.start) { odd(t.start, ['bpm', 'key', 'scale', 'len', 'bars', 'chords', 'sounds'], 'start'); for (const x of t.start.sounds || []) if (!Array.isArray(x) || !(x[0] >= 1) || !text(x[1]) || x[2] != null && !(x[2] >= 0 && x[2] <= 100)) bad.push('A sound of start is [track, name] or [track, name, level from 0 to 100]'); }
  t.steps.forEach((s, i) => { const at = 'Step ' + (i + 1); if (!s || typeof s !== 'object') { bad.push(at + ' is not {goal, ask, check}'); return; } odd(s, STEP, at); for (const k of ['goal', 'ask', 'recap']) if (!text(s[k])) bad.push(at + ' needs its ' + k); if (!/^(top|mix|video|part \d+|sound \d+|notes \d+ \d+)$/.test(s.at || '')) bad.push(at + ' needs where it happens: top, mix, video, part 1, sound 2 or notes 1 3');
    for (const f of [].concat(s.focus || [])) if (!place(f)) bad.push(at + ' points at ' + f + ', which is none of: ' + Object.keys(PLACES).join(', ')); for (const d of [].concat(s.do || [])) { if (!text(d.say) || !text(d.run) && !Array.isArray(d.notes)) bad.push(at + ' has a button without its say, or its run or notes'); for (const n of d.notes || []) if (!written(n, d.drum)) bad.push(at + ' has a note that is not [step, note, length]: ' + JSON.stringify(n)); } const checks = [].concat(s.check || []).filter(c => c && typeof c === 'object'); if (!checks.length) bad.push(at + ' needs a check'); for (const c of checks) { odd(c, [...WITH, ...Object.keys(PATTERN), ...Object.keys(SONG)], 'The check of step ' + (i + 1)); if (!Object.keys(c).some(k => PATTERN[k] || SONG[k])) bad.push(at + ' checks nothing'); } });
  return bad;
}
// A planned lesson can supply just observable checks and musical material.
// Infer the ordinary editor location and gesture here. Explicit fields still win.
/** @param {string} prefix @param {LessonDraft} step @returns {LessonStep} */
function bindStep(prefix, step) {
  const {fact, check:c, example, ...overrides}=step;
  const key=prefix+'-'+fact+'-';
  let at='top';
  /** @type {string[]|undefined} */
  let focus;
  /** @type {LessonMove|undefined} */
  let edit;
  if (example) {
    at='notes '+(c.part||1)+' '+c.track;
    focus=['tab:clip','notes',...(c.own?['only']:[])];
    edit={notes:example,own:c.own,from:Math.min(...example.map(n=>n[0]))};
  } else if (c.meter) {
    const [num,den]=c.meter.split('/').map(Number);
    focus=['metre']; edit={run:'song.meter',args:{num,den}};
  } else if (c.listen) {
    const whole=Array.isArray(c.listen);
    if(whole) at='part 1';
    focus=whole?['play','start']:['play'];
    edit={run:'transport.from',args:{bar:0}};
  } else if (c.parts && c.parts>=2) {
    at='part '+(c.parts-1); focus=['add part'];
    edit={run:'section.copy',args:{k:c.parts-2}};
  } else if (!step.do) throw Error('Missing command binding for '+fact);
  return {fact,check:c,at,focus,do:{...edit,say:key+'say'},
    goal:key+'goal',why:key+'why',ask:key+'ask',recap:key+'recap',...overrides};
}
/** the tutorial a script declares; it runs no commands */
async function read(src) {
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }, r = await root.S88Spl.run(src, { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => 'A tutorial declares its steps; it runs no commands.', lib: () => null }, sess);
  if (!r.ok) throw new Error((r.line ? 'Line ' + r.line + ': ' : '') + r.error); const t = sess.vars.get('tutorial');
  if(t?.plans && t.copy) t.steps=t.steps.map(s=>bindStep(t.copy,s));
  const bad = problems(t); if (bad.length) throw new Error(bad[0] + '.'); return t;
}

// ================================================================ HOW FAR IT IS
const store = () => { try { return JSON.parse(root.localStorage.getItem(KEEP) || '{}') || {}; } catch { return {}; } }, keep = () => { const s = store(); if (T && T.p) s[T.id] = T.p; try { root.localStorage.setItem(KEEP, JSON.stringify(s)); } catch { /* not kept */ } };
const step = () => T.t.steps[T.p.at], here = () => (T.t.song === 'yours' && T.id !== 'bigger') || !!(T.p && T.p.song && song().id === T.p.song), hasNotes = () => song().tracks.some(t => (t.patterns || []).some(p => notesOf(p).length) || (t.clips || []).length);
/** go to a step */
function at(i,back=false) {
  const progress=T.p;
  if(T.goal && !back && T.phase==='step' && progress.at!==i) (progress.trail??=[]).push(progress.at);
  const p = T.p, tr = song().tracks[(([].concat(T.t.steps[i].check)[0].track) || 1) - 1], cut = tr && tr.patch ? tr.patch.cut : 0; p.at = i; p.end = false; T.won = null; T.okAt = 0; T.fresh = true; T.score = null; T.was = null; g.U.len = 0; /* (a note pressed is two squares again, not as long as the last one that was held) */ if(T.goal) p.done[i]=false; p.seen = { scenes: p.seen ? p.seen.scenes : null, mix: mixOf(song()), lo: cut, hi: cut, change: p.seen ? p.seen.change : null }; keep(); draw(); C.el.classList.toggle('tells', !!T.t.steps[i].why); look(); } // (looked at once: what is done from here on is done for this step)
/** the new song a tutorial works in. What is written is what is heard: no sound of it follows the chords, which would move the notes */
function prepared(s, o) {
  const lib = root.S88L;
  for (const [t, name, level] of o.sounds || []) {
    const tr = s.tracks[t - 1];
    if (tr.mode === 3) tr.kit = structuredClone(lib.presetNamed('kits', name).kit); else tr.patch = lib.patchFrom(lib.presetNamed('patches', name));
    if (level != null) tr.level = level;
  }
  for (const tr of s.tracks) { if (tr.mode !== 3) tr.follow = 'OFF'; if (o.len) for (const p of tr.patterns) p.len = o.len; }
  if (o.bpm) s.bpm = o.bpm;
  if (o.key) s.key = KEYS.indexOf(o.key);
  if (o.scale) s.scale = o.scale;
  if (o.bars) s.sections[0].bars = o.bars;
  // (the lane of chords says what the notes make: [degree, quality, beats])
  if (o.chords) { const l = o.chords.map(([deg, q, beats]) => ({ deg, q, inv: 0, beats: beats || 4 })); Object.assign(s.progs[0], { chords: l, home: { ...l[0] } }); }
  return s;
}
// Materialize against the current song. Both hands and cards get the same
// command arguments, selection and copy-on-write operations.
/** @param {LessonStep} st @param {Song} s @param {LessonMove} [d] @returns {LessonGesture|null} */
function gesture(st,s,d=st.do) {
  const [where,part,track]=st.at.split(' ');
  /** @type {LessonGesture['commands']} */
  const commands=[];
  /** @type {LessonGesture['front']} */
  let front;
  if(where==='notes'){
    const k=Number(part)-1,t=Number(track)-1;
    if(!s.sections[k] || !s.tracks[t]) return null;
    const pat=patOf(s,k+1,t+1), pattern=pat?s.tracks[t].patterns.indexOf(pat):-1;
    if(!pat || pattern<0) return null;
    front={section:k,track:t,pattern};
    if(d.own && isShared(s,k,t)) commands.push({id:'cell.copyNotes',args:{k,t}});
    if(d.notes){
      const keep=notesOf(pat).filter(n=>d.drum?n.n!==d.drum-1:stepOf(n)<(d.from||1));
      commands.push({id:'notes.put',args:{notes:[...keep,...d.notes.map(n=>written(n,d.drum))]}});
    }
  }
  if(d.run) commands.push({id:d.run,args:d.args||{}});
  return {front,commands};
}
function press(d) {
  const action=gesture(step(),song(),d);
  if(!action) return false;
  const {front,commands}=action;
  if(front) { g.U.k=front.section; g.U.t=front.track; }
  for(const {id,args} of commands){
    if(front) {
      g.N.run(id,args);
      if(id==='cell.copyNotes' && shared()) return false;
    } else if(g.act(id,args)===false) return false;
  }
  if(front) where();
  g.paint();
  return true;
}
function begin() {
  if (T.t.song !== 'yours') {
    g.openSong(prepared(g.blankSong(), T.t.start || {}), T.t.title);
  }
  T.p = { count: T.t.steps.length, song: song().id, done: [], at: 0 }; T.phase = 'step'; at(0); }
function end() { T.p.end = true; T.phase = 'end'; T.won = null; keep(); draw(); }
/** what has been heard and turned since the step began */
function follow(c, s, seen) {
  if (c.sweep) { const tr = s.tracks[(c.track || 1) - 1], v = tr && tr.patch ? tr.patch.cut : 0; seen.lo = Math.min(seen.lo, v); seen.hi = Math.max(seen.hi, v); } if (!c.listen) return;
  const on = g.playing(), pos = on ? g.barNow() * 16 : null, was = T.was; T.was = pos; if (!on) return; if (was != null && pos > was && pos - was < 32) seen.steps = (seen.steps || 0) + pos - was; if (!Array.isArray(c.listen)) return;
  const l = s.sections.map(x => x.bars * (x.repeat || 1) * 16), total = l.reduce((a, b) => a + b, 0) || 1; let left = pos % total, k = 0; if (left < 4) seen.top = true; if (!seen.top) return; /* (it plays on from the step before: what counts is a hearing from the top) */ while (k < l.length - 1 && left >= l[k]) left -= l[k++]; // A timer tick can skip the final sixteenth, especially while rendering models.
  // Count the final beat, when the cadence is audible, even on slower devices.
  const threshold = T.t.plans ? l[k]-Math.min(4,l[k]/2) : Math.min(12,l[k]/2);
  if (c.listen[seen.heard || 0] === k + 1 && left >= threshold) seen.heard = (seen.heard || 0) + 1;
}
function tick() {
  if (!T || !T.t) return; if (T.phase === 'ask' && T.p && here()) { T.phase = T.p.end ? 'end' : 'step'; T.fresh = true; draw(); } if ((T.phase === 'step' || T.phase === 'end') && !here()) { T.phase = 'ask'; T.won = null; draw(); } // (Undo and Redo go in and out of its song)
  if (T.phase === 'ask' && T.id === 'bigger' && readyForDrop(song())) begin();
  if (T.phase === 'step') look(); if (T.won && !T.goal) hearing(); mark();
}
function look() {
  const s = song(), p = T.p, st = step(), now = root.performance.now(); for (const c of [].concat(st.check)) follow(c, s, p.seen); const sc = score(st.check, s, p.seen);
  if(T.goal && p.done[p.at] && !sc.ok) {
    p.done[p.at]=false; T.won=null; T.score=sc; keep(); draw();
  }
  // (what is done stays done, whatever is then changed or undone. Fresh: it was so already when the step came up, and is left for the person to go on)
  if (sc.ok && !p.done[p.at]) { const edits = root.S88Doc.history.length; if (!T.okAt || edits !== T.edits) T.okAt = now; T.edits = edits; if (T.fresh || now - T.okAt >= (more(st) ? WRITING : STEADY) && !root.S88Plain.dragging) { p.done[p.at] = true; if (!T.fresh || T.goal) { won(sc); return; } keep(); } } else if (!sc.ok) T.okAt = 0;
  T.fresh = false; const said = JSON.stringify([sc, p.done[p.at]]); T.score = sc; if (said !== T.said) { T.said = said; meter(); }
}

// ================================================================ A STEP IS DONE
// It is said at once, where it was done and on the card. Then what was made is heard to a musical end (os/core/ending.js), and only
// then the next step comes, by itself. Next goes on at once, Stay stays, and a hand that is busy is waited for.
function won(sc) {
  const st = step(), last = T.p.at + 1 >= T.t.steps.length; T.score = sc; T.fresh = false;
  T.won = { w: null, stay: false, heard: [].concat(st.check).some(c => c.listen), read: root.S88Ending.read([T.goal?msg(st.recap):st.recap, last ? T.t.finish : ''].join(' ')) };
  keep(); draw();
  const h = heard(), step1 = 15000 / h.bpm;
  root.S88Done.mark({ bpm: h.bpm, at: target(st), next: h.playing ? (4 - inBeat(h.pos)) * step1 : null });
  if (last) overAll(h);
}
const inBeat = n => (n % 4 + 4) % 4;
/** the end of a tutorial: the light goes over what was made, the clips with something in them, or the scenes of a video */
function overAll(h) {
  const lane = doc.querySelector('.surface .lane'), page = lane && shown(lane), s = song();
  let things = [...doc.querySelectorAll('.surface .cell.full')].filter(e => { const m = /^c(\d+)\.(\d+)/.exec(e.dataset.k || ''); return m && notesOf(patOf(s, +m[1] + 1, +m[2] + 1)).length; }), over = page && { ...page, left: Math.max(page.left, doc.querySelector('.surface .head')?.getBoundingClientRect().right || 0) }; // (the names of the tracks lie over what has scrolled under them)
  if (!things.length || !over) { things = [...doc.querySelectorAll('[data-k^="vid.sc"], [data-k^="vs"]')].filter(e => shown(e)); const l = things.map(shown); over = l.length ? { left: Math.min(...l.map(q => q.left)), top: Math.min(...l.map(q => q.top)), right: Math.max(...l.map(q => q.right)), bottom: Math.max(...l.map(q => q.bottom)) } : null; }
  const named = e => { const m = /^c\d+\.(\d+)/.exec(e.dataset.k || ''), head = m && doc.querySelector('.surface .head[data-t="' + m[1] + '"]'); return head ? { el: e, color: getComputedStyle(head).getPropertyValue('--c').trim() } : e; }; // (a clip has the colour of its track)
  if (over) root.S88Done.whole({ bpm: h.bpm, bar: h.bar / 4, over, things: things.map(named) });
}
/** where the music is, and how long what goes round is: the notes of the step where it is about notes, or else the part */
function heard() {
  const s = song(), bar = root.S88Piece.metre(s).bar, at = g.barNow(), x = root.S88Edits.sectionAt(s, at), k = x ? x.k : 0, from = x ? x.start * 16 : 0, sec = s.sections[k], long = sec ? sec.bars * (sec.repeat || 1) * 16 : 16;
  const [w, , b] = String(step().at).split(' '), pat = w === 'notes' ? patOf(s, k + 1, +b) : null;
  return { playing: g.playing(), pos: at * 16 - (from % bar ? 0 : from), loop: pat && notesOf(pat).length ? Math.min(long, pat.len) : long, bar, bpm: s.bpm };
}
function hearing() {
  const W = T.won, p = T.p, newest = root.S88Doc.history.at(-1), all = root.S88Doc.history.length; if (W.stay) return;
  if (newest !== W.newest || all !== W.all) { W.newest = newest; W.all = all; W.edits = (W.edits || 0) + 1; }
  const held = root.S88Done.held() || root.S88Plain.dragging || !!doc.querySelector('.pl-pop') || !!doc.activeElement?.matches?.('input:not([type=range]), textarea, [contenteditable=true]');
  W.w = root.S88Ending.next(W.w, { ...heard(), now: root.performance.now(), held, edits: W.edits, read: W.read, heard: W.heard });
  if (W.w.go) { if (p.at + 1 < T.t.steps.length) at(p.at + 1); else end(); return; }
  C.foot.querySelector('[data-k=tnext]')?.style.setProperty('--part', W.w.part.toFixed(3));
  if (!held && W.w.left * 1000 < TICK) { clearTimeout(W.soon); W.soon = setTimeout(() => { if (T && T.won === W) hearing(); }, Math.max(0, W.w.left * 1000)); } // (on the bar line, and not a moment after)
}

// ================================================================ THE CARD
function build() {
  const head = H('header', { title: msg('card-drag-to-move-it') }), body = H('div', { class: 'tbody', 'aria-live': 'polite' }), foot = H('footer'), el = H('section', { class: 'pl tcard', role: 'region', 'aria-label': msg('card-tutorial') }, head, body, foot), ring = H('div', { class: 'tring', 'aria-hidden': 'true', hidden: true }); doc.body.append(ring, el); C = { el, head, body, foot, ring };
  // (on a phone a new step has the room to be read. A press on the page, or Show me, and the card is small again)
  C.away = e => { if (el.contains(e.target)) return; el.classList.remove('tells'); if (T) T.okAt = 0; /* (a hand still at work is waited for) */ }; doc.addEventListener('pointerdown', C.away, true); C.unwatch = root.S88Done.watch();
  for (const k of ['keydown', 'wheel', 'pointerdown']) el.addEventListener(k, e => { if (k !== 'keydown' || e.target.closest('button') && [' ', 'Enter'].includes(e.key)) e.stopPropagation(); });
  head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; head.setPointerCapture(e.pointerId); const move = q => { C.placed = true; el.classList.remove('goes'); Object.assign(el.style, { left: Math.max(4, Math.min(root.innerWidth - r.width - 4, q.clientX - x)) + 'px', top: Math.max(4, Math.min(root.innerHeight - 50, q.clientY - y)) + 'px', right: 'auto', bottom: 'auto', width: r.width + 'px' }); }; head.addEventListener('pointermove', move); const off = () => head.removeEventListener('pointermove', move); head.addEventListener('pointerup', off, { once: true }); head.addEventListener('pointercancel', off, { once: true }); });
}
const button = (label, k, go, o = {}) => H('button', { type: 'button', class: 'pl-b' + (o.go ? ' go' : ''), 'data-k': k, disabled: o.off || null, onclick: go }, label);
const meter = () => { const p = T.p, sc = T.score || { have: 0, need: 1, say: '' }, box = C.body.querySelector('.tfar'), done = p.done[p.at]; if (!box) return; box.replaceChildren(H('div', { role: 'progressbar', 'aria-label': msg('card-this-step'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(sc.have / sc.need * 100) }, H('i', { style: { width: sc.have / sc.need * 100 + '%' } })), H('span', null, done ? msg('card-done') : sc.say)); const n = C.foot.querySelector('[data-k=tnext]'); if (n) { n.textContent = done ? msg('card-next') : msg('card-skip'); n.classList.toggle('go', !!done); } };
// One introduction for every tutorial. Its diagram never edits the open song.
const HIDE_BASICS = 's88.tutorials.hideBasics';
let hiddenHere = false;
function offerBasics() {
  try { if (root.localStorage.getItem(HIDE_BASICS) === '1') return startLesson(); } catch { /* use session choice */ }
  if (hiddenHere) return startLesson();
  T.phase = 'offer'; draw();
}
// The follow-up edits a particular song. A re-opened disk can have a new id.
function readyForDrop(s) {
  const row = (part, track, pad) => notesOf(patOf(s, part, track)).filter(n => pad == null || n.n === pad);
  return s.sections.length >= 3 && s.sections[1].bars === 2 && s.tracks[0]?.mode === 3 &&
    row(1, 1, 0).length >= 8 && row(2, 1, 1).length >= 8 && !row(2, 2).length &&
    row(3, 1, 0).length >= 8 && row(3, 2).length && patOf(s, 3, 3) &&
    patOf(s, 1, 1) !== patOf(s, 3, 1) && !row(1, 3).length && !row(2, 3).length;
}
function startLesson() {
  if (T.p && here()) { T.phase = T.p.end ? 'end' : 'step'; draw(); }
  else if (T.id === 'bigger' && !readyForDrop(song())) { T.phase = 'ask'; draw(); }
  else if (T.t.song === 'yours' || !hasNotes()) begin();
  else { T.phase = 'ask'; draw(); }
}
function dismissBasics() {
  hiddenHere = true;
  try { root.localStorage.setItem(HIDE_BASICS, '1'); } catch { /* keep it for this session */ }
  startLesson();
}
function basicsPage(i) { T.phase = 'basics'; T.page = i; T.tried = false; draw(); }
function basics() {
  C.body.scrollTop = 0;
  if (T.phase === 'offer') {
    C.body.replaceChildren(H('h3', null, 'New to Stellate?'),
      H('p', null, 'Try a quick tour of tracks, bars, patterns and parts before this tutorial. Your song stays as it is.'),
      button(msg('card-take-the-tour'), 'ttour', () => basicsPage(0), { go: true }));
    C.foot.replaceChildren(button(msg('card-skip-for-now'), 'tskip', startLesson), button(msg('card-dismiss-and-don-t-show-again'), 'tdismiss', dismissBasics));
    return;
  }
  const i = T.page, tried = T.tried;
  const [title, detail, action, result] = [
    ['Tracks play together', 'Stellate is a music studio. Read a song from left to right. Each row is a track for one sound. Here, drums and bass play together.', 'Hide the bass', 'Only the drums are left. You can change one track without changing the others.'],
    ['Bars count time', 'A beat is the pulse you tap along to. A bar is a group of beats. Count four beats in each bar of this example.', 'Count in three', 'In 3/4, count 1, 2, 3 and start again. There are still two bars here.'],
    ['Patterns repeat', 'A pattern is a short set of notes or drum hits on one track. Here the same one-bar drum pattern, A, repeats in bar 2.', 'Change pattern A', 'Both bars changed because they share a pattern. In Notes, choose Make this one different to edit just one.'],
    ['Parts shape the song', 'A part is a stretch of the song that includes all tracks. Here the verse lasts two bars. Add a chorus after it.', 'Add a chorus', 'The chorus uses the same drum pattern and brings in bass. Read across for what changes, down for what plays together.']
  ][i];
  const row = (name, cells, kind) => H('div', { class: 'tour-row ' + kind }, H('b', null, name), cells.map(x => H('span', x === '–' ? { class: 'silent', 'aria-label': msg('card-silent') } : null, x)));
  const chart = H('div', { class: 'tour-chart' });
  if (i === 1) {
    chart.append(row('Bar', ['1', '2'], 'labels'), row('Beat', Array(2).fill(tried ? '1  2  3' : '1  2  3  4'), 'drums'));
  } else if (i === 3) {
    chart.append(row('Part', tried ? ['Verse', 'Chorus'] : ['Verse'], 'labels'),
      row('Bar', tried ? [1, 2, 3, 4] : [1, 2], 'labels'),
      row('Drums', tried ? ['A', 'A', 'A', 'A'] : ['A', 'A'], 'drums'),
      row('Bass', tried ? ['–', '–', 'B', 'B'] : ['–', '–'], 'bass'));
  } else {
    chart.append(row('Bar', [1, 2], 'labels'), row('Drums', Array(2).fill(i === 2 && tried ? 'A edited' : 'A'), 'drums'));
    if (!i && !tried) chart.append(row('Bass', ['B', 'B'], 'bass'));
  }
  C.body.replaceChildren(H('h3', null, title), H('p', null, tried ? result : detail), chart,
    button(tried ? msg('card-reset-example') : action, 'ttry', () => { T.tried = !tried; draw(); }));
  C.foot.replaceChildren(button(msg('card-back'), 'tprev', () => { if (i) basicsPage(i - 1); else { T.phase = 'offer'; draw(); } }),
    H('span', { class: 'sp' }), button(i === 3 ? msg('card-start-tutorial') : msg('card-next'), 'tforward', i === 3 ? startLesson : () => basicsPage(i + 1), { go: true }));
}

const study = {
  drop: ['A break thins the texture. Listen for what disappears first, then notice what the return adds.', 'Beat lab', 'beatlab'],
  bigger: ['Compare the same passage at the same speaker volume. A wider contrast can feel louder even when the peak stays the same.', 'Song structure', 'first-song'],
  minuet: ['A dance bar has a strong first beat and two lighter ones. Tap that pattern while listening to the long string note.', 'Meter', 'https://www.musictheory.net/lessons/12'],
  acid: ['The filter changes brightness. A slide joins two pitches. An accent makes one stand out. Change just one control per listen.', 'Synth book', 'synth-book'],
  rock: ['The kick and bass can agree on the pulse while the snare answers. Listen to what happens between those anchors.', 'Bass and rhythm', 'rhythm'],
  return: ['A motif is a short, recognisable idea. Change only the ending so the listener can spot both the return and the surprise.', 'Melody lab', 'notes'],
  mirror: ['A cut on a strong beat reinforces the pulse. A cut just before it can make the next beat feel inevitable.', 'Video transitions', 'video']
};
// A lesson is one consumer of the same action descriptions a custom surface can draw.
/** @param {Lesson} t @param {string} id @returns {CompiledGoal} */
function compile(t,id) {
  /** @type {GoalAction[]} */
  let actions=t.steps.map(s=>({
    id:s.fact, widget:'example', command:s.do.run||'notes.put', args:s.do.args, requires:s.after, gives:[s.fact],
    copy:{title:s.goal,tip:s.why,instruction:s.ask,label:s.do.say,recap:s.recap}
  }));
  if(t.plans){
    const plans=t.plans.map(path=>({given:[],steps:path.map(x=>
      typeof x==='string'?{take:x}:{take:x.wait,withhold:true})}));
    const draft=root.S88C.goals.draftPath(actions,plans);
    if(draft.notes.length) throw Error(JSON.stringify(draft.notes));
    actions=draft.actions;
  }
  /** @type {Record<string,number>} */
  const priority={};
  for(const s of t.steps) if(s.priority!=null) priority[s.fact]=s.priority;
  return root.S88C.goals.compose([{id,priority,must:actions.map(a=>a.id)}],actions);
}
/** @param {LessonStep} st @param {Song} s @param {boolean} done */
function achieved(st,s,done) {
  return st.check.listen ? !!done : score(st.check,s,{}).ok;
}
/** @param {string} fact */
function holds(fact) {
  const i=T.goal.actions.findIndex(/** @param {GoalAction} a */ a=>a.id===fact);
  const st=T.t.steps[i];
  return !!st && achieved(st,song(),T.p.done[i]);
}
/** @param {CompiledGoal} goal @param {Lesson} lesson @param {Song} s @param {(fact:string)=>boolean|undefined} observe */
function assess(goal,lesson,s,observe) {
  // Check the actual notes and any copy required by the target section.
  return root.S88C.goals.assess(goal,observe,a=>{
    const st=lesson.steps.find(x=>x.fact===a.id), move=st && gesture(st,s);
    return !!move && move.commands.every(c=>root.S88C.when(c.id,c.args));
  });
}
function advice() {
  return assess(T.goal,T.t,song(),holds);
}
function advance() {
  const plan=advice();
  if(plan.status==='complete') return end();
  if(!plan.next) return blocked();
  return at(T.goal.actions.indexOf(plan.next));
}
function blocked() {
  C.body.querySelector('[role=alert]')?.remove();
  C.body.append(H('p',{role:'alert'},msg('guide-blocked')));
}
function guide() {
  const {p,t,goal}=T, a=goal.actions[p.at], st=step(), done=p.done[p.at];
  const G=root.S88C.goals, d=G.describe(a);
  const apply=()=>{
    if(holds(st.fact)) return;
    if(!a.requires.every(holds)) return advance();
    if(press(st.do)===false) blocked();
  };
  const choices=done?[]:advice().ranked||[];
  const other=choices.find(x=>x.action.id!==a.id);
  const plain=root.S88Plain;
  const kit=plain.goalKit(apply);
  kit.example={min:160,draw:x=>plain.action(x.label,{'data-k':'tdo',onclick:apply},{variant:'primary',command:x.id})};
  kit.reveal={min:100,draw:x=>plain.action(x.label,{'data-k':'tshow',onclick:where},{variant:'quiet'})};
  const reveal={...a,widget:'reveal',copy:{label:'card-show-me'}};
  const rows=G.render([a,reveal],Math.max(1,(C.body.clientWidth||340)-32),kit);
  const k=Number(st.at.split(' ')[1]||1)-1;
  const from=song().sections.slice(0,k).reduce((n,s)=>n+s.bars*(s.repeat||1),0);
  const hear=()=>g.act('transport.from',{bar:from});
  C.body.scrollTop=0;
  C.body.replaceChildren(...[
    H('h3',null,done && root.S88Done.tick(22),d.title),
    (done||st.why) && H('p',{class:done?'got':'why'},done?d.recap:d.tip),
    !done && H('p',{class:'ask'},d.instruction),
    ...(!done?rows.map(row=>H('div',{class:'tdos'},row)):[]),
    other && plain.action(msg('guide-other',{move:G.describe(other.action).title}),{
      'data-k':'tother',onclick:()=>at(goal.actions.indexOf(other.action))},{variant:'quiet'}),
    H('div',{class:'tfar','aria-live':'polite'})
  ].filter(Boolean));
  C.foot.replaceChildren(...[
    p.trail?.length && button(msg('card-back'),'tback',()=>at(p.trail.pop(),true)),
    done && button(msg(from?'guide-hear':'guide-repeat'),'thear',hear),
    H('span',{class:'sp'}),
    done && button(msg(p.at===t.steps.length-1?'guide-complete':'guide-next'),'tgo',advance,{go:true})
  ].filter(Boolean));
  meter();
}
function draw() {
  if (!T) return; if (!C) build(); const { t, p, phase } = T, name = phase === 'basics' ? 'Stellate basics' : t ? t.title : 'Tutorial', shut = C.el.classList.contains('shut'), focused = doc.activeElement && C.el.contains(doc.activeElement) ? doc.activeElement.dataset.k : ''; T.said = '';
  C.head.replaceChildren(H('b', null, name), H('span', null, phase === 'basics' ? T.page + 1 + ' of 4' : phase === 'step' ? (T.goal ? Math.min(t.steps.length,p.done.filter(Boolean).length+(p.done[p.at]?0:1)) : p.at + 1) + ' of ' + t.steps.length : ''), H('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'tfold', 'aria-expanded': String(!shut), 'aria-label': shut ? msg('card-open-the-card') : msg('card-fold-the-card'), onclick: () => { C.el.classList.toggle('shut'); draw(); } }, root.S88Plain.icon(shut ? 'down' : 'up', 16)), H('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'tclose', 'aria-label': msg('card-close-the-tutorial'), title: msg('card-it-opens-again-where-you-left'), onclick: close }, root.S88Plain.icon('close', 16)));
  C.el.classList.toggle('guided', !!T.goal && phase==='step');
  C.el.classList.toggle('tour-offer', phase === 'offer'); C.el.classList.toggle('won', phase === 'step' && !!T.won);
  if (phase === 'offer' || phase === 'basics') basics();
  else if (phase === 'bad') { C.body.replaceChildren(H('h3', null, 'It did not open'), H('p', { class: 'bad' }, T.err)); C.foot.replaceChildren(); }
  else if (phase === 'ask' && T.id === 'bigger') {
    C.body.replaceChildren(H('h3', null, 'Start with A big drop'), H('p', null, 'Part 2 builds on the kick, snare roll and bass line from part 1. Finish that lesson or open its saved disk from the song menu.'));
    C.foot.replaceChildren(button(msg('card-go-to-part-1'), 'tfirst', () => open('drop', g), { go: true }));
  }
  else if (phase === 'ask') { C.body.replaceChildren(H('p', null, t.about), H('p', null, p ? 'Its song is not open now.' : 'It starts a new song. Undo brings this one back.')); C.foot.replaceChildren(H('span', { class: 'sp' }), button(msg('card-start-in-a-new-song'), 'tstart', begin, { go: true })); }
  else if (phase === 'end') { C.body.replaceChildren(H('h3', null, root.S88Done.tick(22), 'That is the end'), H('p', null, t.finish)); if (T.id === 'drop') C.body.append(button(msg('card-part-2-make-the-drop-much'), 'tbigger', () => open('bigger', g), { go: true }));
    C.foot.replaceChildren(button(msg('card-save-as-a-disk'), 'tsave', () => g.saveDisk()), button(msg('card-again'), 'tagain', () => { T.p = null; offerBasics(); }), H('span', { class: 'sp' }), button(msg('app-close'), 'tdone', close, { go: true })); }
  else if (T.goal) guide();
  else {
    const st = step(), won = T.won, last = p.at + 1 >= t.steps.length;
    C.body.replaceChildren(...[H('h3', null, won && root.S88Done.tick(22), st.goal), won && H('p', { class: 'got' }, st.recap), st.why && H('p', { class: 'why' }, st.why), !won && H('p', { class: 'ask' }, st.ask), !won && st.do && H('p', { class: 'tdos' }, [].concat(st.do).map(d => button(d.say, 'tdo', () => press(d)))), H('div', { class: 'tfar' })].filter(Boolean)); C.body.scrollTop = 0;
    C.foot.replaceChildren(...[button(msg('card-back'), 'tback', () => at(p.at - 1), { off: !p.at }), won ? !won.stay && button(msg('card-stay'), 'tstay', () => { won.stay = true; draw(); }) : button(msg('card-show-me'), 'tshow', where), H('span', { class: 'sp' }), button(msg('card-skip'), 'tnext', () => { if (!last) at(p.at + 1); else end(); })].filter(Boolean)); meter();
  }
  if (study[T.id] && (phase === 'step' || phase === 'end')) {
    const [tip,label,path] = study[T.id];
    C.body.append(H('details',null,H('summary',null,'Listening tip and further reading'), H('p',null,tip),
      H('a',{href:path.startsWith('https:') ? path : 'index.html#manual.'+path,target:'_blank',rel:'noopener noreferrer'},label+' ↗')));
  }
  if (focused) { const e = C.el.querySelector(key(focused)); if (e) e.focus({ preventScroll: true }); } mark();
}
/** the card stands clear of what the step talks about, and of the panel that is in, unless a hand has put it where it is. On a phone it is at the foot */
function aside(el, thing) {
  const { style, classList } = C.el;
  if (root.innerWidth < 700) { if (!C.placed) for (const k of ['left', 'top', 'right']) style[k] = ''; return; }
  if (C.placed || root.S88Plain.dragging) return;
  const W = root.innerWidth, Y = root.innerHeight, c = C.el.getBoundingClientRect();
  let panel = thing;
  for (let e = el.parentElement; e && e !== doc.body; e = e.parentElement) {
    const q = shown(e);
    if (!q) continue;
    if ((q.right - q.left) * (q.bottom - q.top) > W * Y * .3) break;
    panel = q;
  }
  const over = (q, x, y) => Math.max(0, Math.min(q.right, x + c.width) - Math.max(q.left, x)) * Math.max(0, Math.min(q.bottom, y + c.height) - Math.max(q.top, y));
  /** what a place costs: the thing itself covered most of all, then its panel. A short way is better than a long one */
  const cost = (x, y) => over(thing, x, y) * 20 + over(panel, x, y) + Math.hypot(x - c.left, y - c.top) * 5;
  const now = cost(c.left, c.top);
  if (now < 200) return;
  let best = now * .6, to = null;
  for (let i = 0; i <= 8; ++i) for (let j = 0; j <= 6; ++j) {
    const x = 14 + (W - c.width - 28) * i / 8, y = 64 + Math.max(0, Y - c.height - 78) * j / 6, q = cost(x, y);
    if (q < best) { best = q; to = [x, y]; }
  }
  if (!to) return;
  Object.assign(style, { left: c.left + 'px', top: c.top + 'px', right: 'auto' });
  C.el.getBoundingClientRect(); // (it goes from where it is)
  classList.add('goes');
  Object.assign(style, { left: Math.round(to[0]) + 'px', top: Math.round(to[1]) + 'px' });
}
/** the ring round the thing the step talks about */
function mark() { if (!C || !T) return; const el = T.phase === 'step' && !C.el.classList.contains('shut') && !T.p.done[T.p.at] && !doc.querySelector('.pl-pop') ? target(step()) : null; C.ring.hidden = !el; if (!el) return; const r = shown(el), x = Math.max(2, r.left - 5), y = Math.max(2, r.top - 5); Object.assign(C.ring.style, { left: x + 'px', top: y + 'px', width: Math.min(root.innerWidth - 2, r.right + 5) - x - 6 + 'px', height: Math.min(root.innerHeight - 2, r.bottom + 5) - y - 6 + 'px' }); aside(el, r); }
function close() { keep(); clearTimeout(T?.won?.soon); clearInterval(timer); timer = 0; T = null; if (C) { doc.removeEventListener('pointerdown', C.away, true); C.unwatch(); C.el.remove(); C.ring.remove(); C = null; } }
/** put a tutorial's card up: where it was left, or at the start. `source`: a script of the person's own */
async function open(id, page, source) {
  close(); g = page; H = root.S88Plain.h; await root.S88Rooms.need('tutorials/card.css', 'kit/done.js'); const me = T = { id, t: null, p: null, phase: 'wait', won: null, okAt: 0, fresh: true };
  try { if (!source) { const r = await fetch('tutorials/' + encodeURIComponent(id) + '.spl'); if (!r.ok) throw new Error('There is no tutorial called ' + id + '.'); source = await r.text(); } const t = await read(source); if (T !== me) return; if(t.steps.some(s=>s.fact)){
    T.goal=compile(t,id);
    const plan=root.S88C.goals.explore(T.goal,[]);
    if(!plan.next) throw Error(msg('guide-blocked'));
  }
  T.t = t; } catch (e) { if (T !== me) return; T.phase = 'bad'; T.err = String(e && e.message || e); draw(); return; }
  const old = store()[id]; if (old && (old.count ? old.count === T.t.steps.length : !['drop', 'minuet'].includes(id)) && old.at < T.t.steps.length && old.seen) T.p = old;
  if (T.p && here()) startLesson();
  else offerBasics();
  timer = setInterval(tick, TICK);
}
root.S88Lesson = {read,prepared,compile,gesture,achieved,assess};
root.S88TutorialCard = { get advice(){return T?.goal && T.phase==='step'?advice():null;}, get goal(){return T?.goal;}, open, close, read, problems, get now() { return T && { id: T.id, phase: T.phase, at: T.p ? T.p.at : 0, done: T.p ? T.p.done.slice() : [], won: !!T.won, steps: T.t ? T.t.steps.length : 0 }; } };
})(window);
