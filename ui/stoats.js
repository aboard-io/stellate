// The room of Stoats (docs/STOATS.md): the hill, what is in the hand, a pattern heard and built by ear, and the same notes as a
// plain table. The notes and the rules are ui/os/app/stoats.js; the patterns ui/stoats-book.js; what is said of them
// ui/stoats-coach.js; the drawing ui/stoats-stage.js. Opens at #lab:stoats/in.
(function (root) {
'use strict';
const msg = root.S88L10n.t, TOOLS = ['hit', 'loud', 'soft', 'roll', 'maybe', 'burrow'], ROLL = { 1: 2, 2: 3, 3: 4 }, MAYBE = { 100: 50, 50: 25, 25: 75 };
const ROUND = { hit: 'loud', loud: 'soft' }, HOLD_MS = 450, LOOK_MS = 4200; // (a press goes round hit, loud, soft and nothing; a long one is a roll)
// Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
const LEVELS = {
  four: 'stoats-level-four', backbeat: 'stoats-level-backbeat', offbeat: 'stoats-level-offbeat',
  tresillo: 'stoats-level-tresillo', clave: 'stoats-level-clave', onedrop: 'stoats-level-onedrop',
  boombap: 'stoats-level-boombap', breakbeat: 'stoats-level-breakbeat', halftime: 'stoats-level-halftime',
  twostep: 'stoats-level-twostep', trap: 'stoats-level-trap', dembow: 'stoats-level-dembow', euclid: 'stoats-level-euclid',
  maybe: 'stoats-level-maybe', polymeter: 'stoats-level-polymeter',
};
const ABOUT = {
  four: 'stoats-about-four', backbeat: 'stoats-about-backbeat', offbeat: 'stoats-about-offbeat',
  tresillo: 'stoats-about-tresillo', clave: 'stoats-about-clave', onedrop: 'stoats-about-onedrop',
  boombap: 'stoats-about-boombap', breakbeat: 'stoats-about-breakbeat', halftime: 'stoats-about-halftime',
  twostep: 'stoats-about-twostep', trap: 'stoats-about-trap', dembow: 'stoats-about-dembow', euclid: 'stoats-about-euclid',
  maybe: 'stoats-about-maybe', polymeter: 'stoats-about-polymeter',
};
const WHO = {
  maud: 'stoats-who-maud', orrin: 'stoats-who-orrin', alder: 'stoats-who-alder', tick: 'stoats-who-tick', fenn: 'stoats-who-fenn',
  nettie: 'stoats-who-nettie', bram: 'stoats-who-bram', otto: 'stoats-who-otto',
};
const DRUMS = {
  maud: 'stoats-drum-maud', orrin: 'stoats-drum-orrin', alder: 'stoats-drum-alder', tick: 'stoats-drum-tick',
  fenn: 'stoats-drum-fenn', nettie: 'stoats-drum-nettie', bram: 'stoats-drum-bram', otto: 'stoats-drum-otto',
};
const HOLD = {
  hit: 'stoats-tool-hit', loud: 'stoats-tool-loud', soft: 'stoats-tool-soft', roll: 'stoats-tool-roll',
  maybe: 'stoats-tool-maybe', burrow: 'stoats-tool-burrow',
};
const HOLD_TIP = {
  hit: 'stoats-tool-hit-tip', loud: 'stoats-tool-loud-tip', soft: 'stoats-tool-soft-tip',
  roll: 'stoats-tool-roll-tip', maybe: 'stoats-tool-maybe-tip', burrow: 'stoats-tool-burrow-tip',
};
const SIZES = {
  hit: 'stoats-size-hit', loud: 'stoats-size-loud', soft: 'stoats-size-soft', burrow: 'stoats-size-burrow',
};
const ALSO = {
  sometimes: 'stoats-also-sometimes', flam: 'stoats-also-flam', word: 'stoats-also-word', two: 'stoats-also-two',
  line: 'stoats-also-line',
};
let page = null;
function stop() {
  if (!page) return; const old = page; page = null;
  cancelAnimationFrame(old.frame); if (old.playing) root.S88C.exec('transport.stop', {}); root.S88C.exec('stoats.aside', { on: false }); root.S88.flush(); old.dispose(); root.S88Plain.closeMenu();
}

/** what a cell becomes under a tool: a mark, a full stop for nothing @param {any} game */
function change(G, game, tool, c) {
  const say = x => G.text(game, [x]), was = c || { tile: 'hit', count: 1, chance: 100 };
  if (tool === 'burrow') return c?.tile === 'burrow' ? '.' : '|';
  if (c?.tile === 'burrow') return tool === 'none' ? '.' : null;
  if (tool === 'none') return '.';
  if (tool === 'roll') return say({ ...was, count: c ? ROLL[c.count] || 1 : 2 });
  if (tool === 'maybe') return say({ ...was, chance: c ? MAYBE[c.chance] || 100 : 50 });
  if (tool === 'hit') return !c ? say(was) : ROUND[c.tile] ? say({ ...was, tile: ROUND[c.tile] }) : '.';
  return c && c.tile === tool ? '.' : say({ ...was, tile: tool });
}
/** where the song is as it is heard, between the thirty times a second the engine says so. A late word is a word delayed, so the
 *  earliest of late is believed, and the way out to the ears is taken off */
function ears(M) {
  let base = null, was = -1, tempo = 0, held = 0;
  return now => {
    const pos = M.transport.posSteps || 0, ms = 15000 / (M.transport.bpm || M.song.bpm || 120);
    if (pos !== was || ms !== tempo) { const at = now - pos * ms; base = base == null || ms !== tempo || Math.abs(at - base) > 90 ? at : at < base ? at : base + (at - base) * 0.04; was = pos; tempo = ms; held = now; }
    const ac = root.S88Web?.context?.(), late = ((ac?.outputLatency || 0) + (ac?.baseLatency || 0)) * 1000 + (M.lateSteps?.() || 0) * ms;
    if (now - held > 250) return pos; // (it says nothing new: it has stopped, or it waits)
    return Math.max(0, (now - base - late) / ms);
  };
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88App: A, S88C: C, S88Doc: Doc, S88Plain: P, S88Edits: E, S88Game: G, S88StoatsArt: Art, S88StoatsStage: Stage, S88StoatsBook: Book, S88StoatsCoach: Coach, S88StoatsShelf: Shelf } = root;
  const { h } = P, St = A.stoats, calm = root.matchMedia('(prefers-reduced-motion: reduce)'), touch = root.matchMedia('(pointer: coarse)');
  const ACTOR = St.DRUMS, DRUM = Object.fromEntries(Object.entries(ACTOR).map(([k, v]) => [v, k]));
  const drums = () => M.song.tracks.map((t, i) => t.mode === 3 && t.name !== St.TRACK ? i : -1).filter(i => i >= 0);
  const chosen = host?.selectedTrack?.() ?? C.ctx().t;
  let t = drums().includes(chosen) ? chosen : drums()[0] ?? -1, tool = 'hit', plain = false, bar = 0, follow = true, extra = new Set();
  let stage = null, view = null, rows = [], plan = null, seen = '', at = { row: 0, step: 0 }, size = { w: 0, h: 0 }, broken = '', wanted = 0;
  // what is heard: '' nothing of ours, 'goal' the pattern as it goes, 'mine' what is built. And what is seen of the pattern, for a moment
  let book = null, hears = '', only = '', slow = false, began = 0, peek = null, asked = { key: '', n: 0 }, help = { hints: 0, looks: 0 }, last = '', finished = false, pair = null;
  const level = () => St.level(), here = () => { const l = level(); if (l) return St.place(); const tr = M.song.tracks[t]; if (tr?.mode !== 3) return null; const p = A.playing() ? M.status?.cur?.[t] : M.song.scenes[A.playingScene()]?.pats[t]; return { t, p: tr.patterns[p] ? p : tr.cur || 0 }; };
  const say = s => { if (status.textContent !== s) status.textContent = s; };
  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  const info = l => (l?.book ? book?.get(l.id) : null);
  const nameOf = l => l.own ? l.name : l.book ? info(l)?.name || l.title : msg(LEVELS[l.id]);
  /** the level as the coach reads it: its paths, its bar and its beats */
  function lesson(l) {
    if (pair?.l === l) return pair.p; const g = St.game(), q = {}; let len = l.len || 1;
    for (const [who, row] of Object.entries(l.goal)) { const c = G.row(g, row), short = c.at(-1)?.tile === 'burrow'; if (short) c.pop(); else len = Math.max(len, c.length); q[DRUM[who]] = Object.assign(c, { short }); }
    pair = { l, p: { id: l.id, drums: q, len, bar: l.bar || 16, groups: l.groups || [4, 4, 4, 4], whole: l.div === 0 ? 8 : l.div === 3 ? 12 : 16, swing: 50 + (l.set.shuffle || 0) / 4 } }; return pair.p;
  }

  // ------------------------------------------------------------ the bar at the top
  const pic = name => { const c = Art.canvas(Art.sign(name)); c.setAttribute('aria-hidden', 'true'); return c; };
  const tools = h('div', { class: 'st-tools', role: 'radiogroup', 'aria-label': msg('stoats-hand') }, TOOLS.map((id, i) => h('button', { type: 'button', role: 'radio', class: 'st-tool', 'data-k': id, title: msg(HOLD_TIP[id]), 'aria-keyshortcuts': String(i + 1), onclick: () => take(id) }, pic(id), h('span', null, msg(HOLD[id])))));
  function take(id) { tool = id; for (const b of tools.children) { const on = b.dataset.k === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } }
  tools.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = (TOOLS.indexOf(tool) + d + TOOLS.length) % TOOLS.length; take(TOOLS[i]); tools.children[i].focus(); });
  // what one can ask for. Each is a picture and a word
  const LINES = { listen: 'M4 14v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', drum: P.ICONS.drum, slow: 'M3 17h15a3 3 0 0 0 3-3v-3M3 17c0-9 13-9 13 0M8 17c0-4 4-4 4 0M21 11V8M18 8v3h3', mine: 'M7 4l13 8-13 8z', hush: 'M6 6h12v12H6z', hint: 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3z', show: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' };
  const sign = d => h('span', { 'aria-hidden': 'true', class: 'st-sign', html: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>` });
  const doer = (id, line, label, tip, go, more) => h('button', { type: 'button', class: 'st-tool st-act', 'data-k': id, title: tip, onclick: go, ...more }, sign(LINES[line]), h('span', null, label));
  const does = { listen: doer('listen', 'listen', msg('stoats-listen'), msg('stoats-listen-tip'), () => (hears === 'goal' ? hush() : hearGoal(''))), alone: doer('alone', 'drum', msg('stoats-alone'), msg('stoats-alone-tip'), () => aloneMenu(), { 'aria-haspopup': 'menu' }), slow: doer('slow', 'slow', msg('stoats-slow'), msg('stoats-slow-tip'), () => slowly(!slow), { 'aria-pressed': 'false' }),
    mine: doer('mine', 'mine', msg('stoats-mine'), msg('stoats-mine-tip'), () => (playing() ? hush() : hearMine())), hint: doer('hint', 'hint', msg('stoats-hint'), msg('stoats-hint-tip'), () => hint()), show: doer('show', 'show', msg('stoats-show'), msg('stoats-show-tip'), () => showMenu(), { 'aria-haspopup': 'menu' }) };
  const dos = h('div', { class: 'st-tools st-do', role: 'group', 'aria-label': msg('stoats-do') }, Object.values(does));
  function face(b, line, label, tip) { if (b.dataset.face === line) return; b.dataset.face = line; b.firstChild.replaceWith(sign(LINES[line])); b.lastChild.textContent = label; b.title = tip; }
  const levelName = h('span'), levels = h('button', { type: 'button', class: 'pl-b st-level', 'data-k': 'level', title: msg('stoats-book-tip'), onclick: () => shelf.open() }, P.icon('rows', 18), levelName);
  const range = (label, value, lo, hi, format, set) => h('div', { class: 'st-set' }, P.range({ id: 'stoats-shuffle', label, min: lo, max: hi, value, def: lo, format, set }));
  /** the swing of a pattern in per cent, as players say it; a track's own shuffle as the song keeps it */
  function swing() { const spot = here(), tr = M.song.tracks[spot.t], book = level()?.book, set = (value, id) => { C.exec('stoats.shuffle', { t: here().t, value }, { merge: 'stoats:' + id }); judged(null); };
    return book ? range(msg('stoats-swing-word'), 50 + Math.round((tr.shuffle || 0) / 4), 50, 75, n => msg('stoats-swing-value', { value: n }), (v, id) => set(Math.round((v - 50) * 4), id)) : range(msg('stoats-shuffle-word'), tr.shuffle || 0, 0, 100, n => msg('stoats-shuffle-value', { value: n }), set); }
  const more = h('button', { type: 'button', class: 'pl-b', 'data-k': 'more', 'aria-haspopup': 'menu', onclick: () => {
    const spot = here(), l = level(), missing = view ? view.lines.filter(q => !rows.includes(q)) : [];
    P.menu(more, [l?.book && { label: msg('stoats-about-this'), go: () => shelf.open(l.id) }, { label: msg('stoats-plain'), on: plain, go: () => flip(!plain) }, spot && '-', spot && swing(), ...(missing.length && !plain ? [{ head: msg('stoats-add') }, ...missing.map(q => ({ label: msg('stoats-row-name', { drum: drum(q), who: msg(WHO[q.who]) }), go: () => { extra.add(q.pad); refresh(); } }))] : []),
      l && '-', l && { label: msg('stoats-keep'), off: !C.can('stoats.keep', {}), go: keep }, l && { label: msg('stoats-again'), go: () => open(l.id, null, true) }], { label: msg('stoats-more') });
  } }, msg('stoats-more'), P.icon('down', 14));
  const words = h('p', { class: 'st-words', id: 'st-words' }), count = h('span', { class: 'st-count' }), next = h('span', { class: 'st-next' }), bars = h('div', { class: 'st-bars' }), status = h('div', { class: 'st-sr', role: 'status', 'aria-live': 'polite' }), who = h('div', { class: 'st-face', 'aria-hidden': 'true' });
  const field = h('div', { class: 'st-field' }), grid = h('div', { class: 'st-grid', role: 'grid', 'aria-describedby': 'st-words' }), table = h('div', { class: 'st-plain', hidden: true }), wait = h('p', { class: 'st-wait' }, msg('stoats-opening'));
  field.append(wait, grid);
  const shelf = Shelf.make({ cover: yes => { for (const e of box.children) if (e !== shelf.el && e !== status) e.inert = yes; }, open: (id, track) => open(id, track), grade: Book.grade, now: () => ({ level: level()?.id || '', track: t }), tracks: () => drums().map(i => ({ t: i, name: M.song.tracks[i].name })), addDrums, retry: fetchBook, others: () => St.game().levels.filter(l => !l.book).map(l => ({ id: l.id, name: nameOf(l), done: done(l) })), shut: () => { levels.focus(); } });
  const box = h('section', { class: 'pl st', 'aria-label': msg('stoats-title') }, h('div', { class: 'st-head' }, h('div', { class: 'st-row' }, levels, more), dos, tools, h('div', { class: 'st-say' }, who, h('div', { class: 'st-told' }, words, h('div', { class: 'st-near' }, count, next, bars)))), field, table, shelf.el, status);
  el.replaceChildren(box); take(tool);

  // (a level's kit names its drums after itself: there the trade is the name, unless the pattern has a name of its own for it)
  const label = who => level()?.names?.[who] || msg(DRUMS[who]);
  const drum = q => { if (level()) return label(q.who); const n = String(q.name).toLowerCase(); return n[0].toUpperCase() + n.slice(1); };
  const small = k => { const n = label(ACTOR[k]); return n[0].toLowerCase() + n.slice(1); };
  const done = l => { const s = M.song, i = s.tracks.findIndex(x => x.mode === 3 && x.name === St.TRACK), p = i < 0 ? -1 : s.tracks[i].patterns.findIndex(x => x.name === l.name.slice(0, 16)); if (p < 0) return false; const n = St.near(s, l, i, p), was = l.id === level()?.id ? s.tracks[i].shuffle || 0 : St.state().shuffles?.[l.id] ?? 0; return n.right === n.of && !n.extra.length && !n.paths.length && Math.abs((l.set.shuffle || 0) - was) <= (l.book ? 16 : 6); };
  /** a pattern, or one's own beat. A pattern is played at once, and what was built of it before is there again, unless it was finished */
  function open(id, track, again = false) {
    hush(true); shelf.shut(); extra = new Set(); bar = 0; follow = true; at = { row: 0, step: 0 }; peek = null; asked = { key: '', n: 0 }; help = { hints: 0, looks: 0 }; last = ''; finished = false; if (track != null) t = track;
    const l = St.game().levels.find(x => x.id === id); if (C.exec('stoats.level', { id, ...(l && (again || done(l)) ? { again: true } : {}) }) === false) { tell(C.whyNot('stoats.level', { id })); return; }
    C.exec('stoats.aside', { on: !!level() }); refresh(); if (level()) hearGoal(''); else welcome();
  }
  function addDrums() { if (C.exec('track.addPreset', { kind: 'kit', name: 'Club machine kit' }) !== false) open('own', M.song.tracks.length - 1); }
  function keep() {
    const l = level(); if (C.exec('stoats.keep', {}) === false) { tell(C.whyNot('stoats.keep', {})); return; }
    refresh(); tell(l.book ? msg('stoats-kept-at', { name: nameOf(l), tempo: l.set.tempo, song: Math.round(M.song.bpm) }) : msg('stoats-kept', { name: nameOf(l) }), finished ? ends(true) : []);
  }

  // ------------------------------------------------------------ what is heard
  const playing = () => A.playing() && hears !== 'goal', halt = () => { if (A.playing()) C.exec('transport.stop', {}); };
  const start = () => { began = performance.now(); C.exec('transport.play', {}); };
  /** the pattern as it goes, twice round, and then silence. one: a single drum of it, by its actor */
  function hearGoal(one) {
    const l = level(); if (!l) return; peek = null; hears = 'goal'; only = one; began = performance.now(); C.exec('stoats.hear', { goal: true, ...(only ? { only } : {}), slow }); buttons(); refresh();
    tell(one ? msg('stoats-listening-one', { drum: small(DRUM[one]) }) : l.book ? msg('stoats-listening') + (help.hints || judgement()?.found ? '' : ' ' + info(l).listen) : msg('stoats-listening'), [], one || '');
  }
  function hearMine() { if (level()) { hears = 'mine'; began = performance.now(); C.exec('stoats.hear', { slow }); } else start(); buttons(); }
  function hush(quiet) { const was = hears; hears = ''; only = ''; if (level()) { if (was || A.playing()) C.exec('stoats.hear', { on: false, slow }); } else if (A.playing() && !quiet) halt(); buttons(); if (was === 'goal' && !quiet) { refresh(); advise(); } }
  function slowly(on) { slow = on; if (hears === 'goal') hearGoal(only); else if (level()) C.exec('stoats.hear', { on: A.playing(), slow }); buttons(); }
  function buttons() {
    const l = level(); for (const k of ['listen', 'alone', 'slow', 'hint', 'show']) does[k].hidden = !l; dos.classList.toggle('own', !l); does.slow.setAttribute('aria-pressed', String(slow));
    const g = hears === 'goal', m = playing(); face(does.listen, g ? 'hush' : 'listen', msg(g ? 'stoats-hush' : 'stoats-listen'), msg(g ? 'stoats-hush-tip' : 'stoats-listen-tip')); face(does.mine, m ? 'hush' : 'mine', msg(m ? 'stoats-hush' : 'stoats-mine'), msg(m ? 'stoats-hush-tip' : 'stoats-mine-tip'));
    does.listen.classList.toggle('on', g); does.mine.classList.toggle('on', m); if (page) page.playing = A.playing() && !!hears;
  }
  const order = l => Coach.order(lesson(l)).map(k => ACTOR[k]);
  function aloneMenu() { const l = level(); P.menu(does.alone, order(l).map(who => ({ label: label(who), go: () => hearGoal(who) })).concat({ label: msg('stoats-alone-all'), go: () => hearGoal('') }), { label: msg('stoats-alone-tip') }); }

  // ------------------------------------------------------------ the pattern, for a moment
  function showMenu() { const l = level(); P.menu(does.show, order(l).map(who => ({ label: label(who), go: () => look([who]) })).concat({ label: msg('stoats-show-all'), go: () => look(order(l)) }), { label: msg('stoats-show-tip') }); }
  function look(who) { help.looks++; const me = peek = { who, drawn() { me.drawn = () => {}; setTimeout(away, LOOK_MS); } }, away = () => { if (peek !== me || !page) return; peek = null; refresh(); tell(msg('stoats-looked'), [], who[0]); };
    tell(msg('stoats-look')); refresh(); if (plain) me.drawn(); else setTimeout(() => me.drawn(), 3000); } // (it lasts from when it can be seen, which on a slow machine is later)
  /** the song as it is seen: with some of the pattern's own paths in it while one looks */
  function song() {
    const l = level(), spot = here(); if (!peek || !l || !spot) return M.song;
    const tr = M.song.tracks[spot.t], pat = tr.patterns[spot.p], pads = new Set(peek.who.map(w => St.padOf(tr, w))), goal = St.beat(tr, Object.fromEntries(peek.who.map(w => [w, l.goal[w]]))), steps = Array.from({ length: M.padsOf(tr) }, (_, k) => pads.has(k) ? goal.padSteps?.[k] || 0 : pat.padSteps?.[k] || 0);
    const seenAs = { ...pat, padSteps: steps, notes: pat.notes.filter(n => !pads.has(n.n)).concat(goal.notes).sort((a, b) => a.s - b.s) };
    return { ...M.song, tracks: M.song.tracks.map((x, i) => i === spot.t ? { ...x, shuffle: l.set.shuffle || 0, patterns: x.patterns.map((q, k) => k === spot.p ? seenAs : q) } : x) };
  }

  // ------------------------------------------------------------ what is said
  /** words, buttons under them, and the stoat who says them */
  function tell(text, more = [], from = '') {
    put(words, text); say(text); next.replaceChildren(...more.filter(Boolean)); const w = from || (level() ? order(level())[0] : 'maud');
    if (who.dataset.who !== w) { who.dataset.who = w; who.replaceChildren(Art.canvas(Art.portrait(w))); }
  }
  const steps = () => touch.matches ? msg('stoats-steps-touch') : msg('stoats-steps-mouse', { key: /Mac/.test(root.navigator.platform) ? 'Command' : 'Ctrl' });
  const button = (id, go, label, main) => h('button', { type: 'button', class: 'pl-b' + (main ? ' main' : ''), 'data-k': id, onclick: go }, label);
  const alone = k => k && level()?.goal[ACTOR[k]] ? button('hear', () => hearGoal(ACTOR[k]), msg('stoats-hear-one', { drum: small(k) })) : null;
  const how = () => ({ msg, name: small, last });
  /** what is built, against what it should be */
  function judgement() {
    const l = level(), spot = l && St.place(); if (!spot) return null; const p = lesson(l), v = St.view(M.song, spot.t, spot.p), mine = {};
    for (const q of v.lines) if (q.hits || l.goal[q.who]) mine[DRUM[q.who]] = Object.assign(q.cells.filter(c => c?.tile !== 'burrow'), { short: q.len < v.length });
    return { ...Coach.judge(p, mine, St.near(M.song, l, spot.t, spot.p).shuffle), mine };
  }
  function welcome() { const spot = here(); tell(level() ? about(level()) : spot ? msg('stoats-own-about') + ' ' + steps() : msg('stoats-none'), !level() && !spot ? [button('add', addDrums, msg('stoats-add-drums'), true)] : []); }
  const about = l => l.book ? msg('stoats-book-about') + ' ' + info(l).listen : l.own ? l.name : msg(ABOUT[l.id]) + ' ' + msg('stoats-tempo', { tempo: l.set.tempo });
  /** what to do now, when nobody asked: how to begin, or nothing new */
  function advise() { const j = judgement(), l = level(); if (!j) return; if (j.built) return ending(j); if (!l.book) return tell(about(l), [alone(Coach.matter(lesson(l), j, last)?.drum)]); if (j.empty) { const q = Coach.hint(lesson(l), j, 1, how()); asked = { key: q.key, n: 1 }; tell(q.text + ' ' + steps(), [alone(q.hear)], ACTOR[q.hear]); return; } const m = Coach.matter(lesson(l), j, last); tell(msg('stoats-found', { found: j.found, of: j.of }) + '. ' + info(l).listen, [alone(m?.drum)], ACTOR[m?.drum]); }
  function hint() {
    const l = level(), j = judgement(); if (!j) return; const p = lesson(l), first = Coach.hint(p, j, 1, how()); if (!first) return ending(j);
    asked = { key: first.key, n: first.key === asked.key ? asked.n + 1 : 1 }; if (!j.built) help.hints++; const q = asked.n > 1 ? Coach.hint(p, j, asked.n, how()) : first;
    tell(q.text, [alone(q.hear), ['swing', 'straight'].includes(q.kind) && swing(), q.plain && !j.built && q.hear && button('look', () => look([ACTOR[q.hear]]), msg('stoats-show')), ...(j.built ? ends(false) : [])], ACTOR[q.hear]);
  }
  /** after a change, by hand or by Undo. edit: { drum, s, had, has } when it was one step */
  function judged(edit) {
    const l = level(), j = judgement(); if (!j) return; meter(j); if (peek) return; const p = lesson(l);
    if (j.built) { if (!finished) { finished = true; finish(j); } else if (edit) ending(j); return; } finished = false;
    if (edit) { last = edit.drum; const strokes = book && l.book ? Book.strokes({ ...p, drums: Object.fromEntries(Object.entries(j.mine).filter(([, c]) => c.some(Boolean))) }) : null, known = strokes && strokes.size >= 5 ? book.known(strokes, p.whole, p.len, l.id) : null, q = Coach.answer(p, j, edit, { ...how(), known });
      if (q) return tell(q.text, [alone(q.hear)], ACTOR[q.hear || edit.drum]); }
    if (j.notes && j.swing) { const q = Coach.hint(p, j, 1, how()); if (!next.querySelector('.st-set')) tell(q.text, [swing()]); return; }
    if (edit && !edit.has) { const m = Coach.matter(p, j, last); tell(msg('stoats-found', { found: j.found, of: j.of }) + '.', [alone(m?.drum)], ACTOR[m?.drum]); }
  }
  function finish(j) { const l = level(); if (l.book) Book.keep(l.id, help.looks ? 1 : help.hints ? 2 : 3); if (!A.playing()) hearMine(); ending(j); box.dataset.won = String(+(box.dataset.won || 0) + 1); }
  function ending(j) { const l = level(), p = info(l); finished = true; tell(p ? [msg(help.looks ? 'stoats-built-look' : help.hints ? 'stoats-built-hints' : 'stoats-built-ear'), msg('stoats-learned', { adds: p.adds }), p.why].join(' ') : msg('stoats-done', { of: j.of }), ends(false), order(l).at(-1)); }
  function ends(kept) {
    const l = level(), was = id => Book.grade(id) > 0, spl = St.game().levels.filter(x => !x.book); let on = null, like = null;
    if (l.book) { on = book.next(l.id, was); like = book.like(l.id, q => !was(q.id) && q !== on) || book.like(l.id); } else { const q = spl[spl.findIndex(x => x.id === l.id) + 1]; on = q && { id: q.id, name: nameOf(q) }; }
    return [on && button('next', () => open(on.id), msg('stoats-next-is', { name: on.name }), true), like && button('like', () => open(like.id), msg('stoats-like')), !kept && button('keep', keep, msg('stoats-in-song'))];
  }
  function meter(j = judgement()) { put(count, !level() ? (resting ? msg('stoats-resting') : '') : j ? msg('stoats-found', { found: j.found, of: j.of }) : ''); box.dataset.done = String(!!j?.built); }

  // ------------------------------------------------------------ the notes, as they are now
  const beatOf = () => { const tr = here() && M.song.tracks[here().t], D = M._internal.DIV_STEPS[tr?.div ?? 1] || 1; return Math.max(2, Math.round(4 / D)); };
  /** the metre of what is open: the steps of a bar, and its beats in steps */
  const metre = () => { const l = level(); if (l) return lesson(l); const b = beatOf(); return { len: view?.length || 16, bar: b * 4, groups: [b, b, b, b] }; };
  const per = v => { if (level()) { const { bar: n } = metre(); return Math.min(v.length, Math.max(1, Math.floor(16 / n)) * n); } return v.length <= 16 ? v.length : v.length % 16 === 0 ? 16 : v.length % 12 === 0 ? 12 : 16; };
  function refresh() {
    const l = level(), spot = here(); view = spot ? St.view(song(), spot.t, spot.p) : null;
    if (l && !A.audition?.holds?.('stoats')) C.exec('stoats.aside', { on: true, goal: hears === 'goal', rounds: hears === 'goal' ? 2 : 0, ...(only ? { only } : {}), slow }); // (a song loaded, or a step too far back: begun again)
    put(levelName, l ? nameOf(l) : spot ? msg('stoats-own-on', { track: M.song.tracks[spot.t].name }) : msg('stoats-own'));
    const need = new Set(l && spot ? Object.keys(l.goal).map(w => St.padOf(M.song.tracks[spot.t], w)) : []);
    rows = view ? view.lines.filter(q => q.hits || need.has(q.pad) || extra.has(q.pad)) : [];
    if (view && rows.length < 2 && !l) rows = view.lines.filter(q => rows.includes(q) || q.pad === St.padOf(M.song.tracks[spot.t], 'maud') || q.pad === St.padOf(M.song.tracks[spot.t], 'orrin') || q.pad === St.padOf(M.song.tracks[spot.t], 'tick'));
    meter(); const pages = view ? Math.ceil(view.length / per(view)) : 1; bar = Math.min(bar, pages - 1);
    bars.replaceChildren(...(pages > 1 ? [h('span', null, msg('stoats-part')), P.choice(msg('stoats-part'), Array.from({ length: pages }, (_, i) => [i, String(i + 1)]), bar, i => { bar = i; follow = false; refresh(); })] : []));
    at.row = Math.max(0, Math.min((plain ? view?.lines.length || 1 : rows.length) - 1, at.row)); lay();
  }
  function flip(on) { plain = on; field.hidden = on; table.hidden = !on; seen = ''; refresh(); if (on) table.querySelector('[tabindex="0"]')?.focus(); }
  const placeOf = s => { const q = Coach.spot(metre(), s); return msg('stoats-place', { bar: q.bar + 1, beat: q.beat + 1, step: q.off + 1 }); };

  // ------------------------------------------------------------ laid out
  const cellWords = c => !c ? msg('stoats-empty') : c.tile === 'burrow' ? msg('stoats-tool-burrow') : [msg(SIZES[c.tile]), c.count > 1 && msg('stoats-count', { count: c.count }), c.chance < 100 && msg('stoats-chance', { chance: c.chance })].filter(Boolean).join(', ');
  const kept = list => list?.length ? msg('stoats-kept-too', { things: list.map(k => msg(ALSO[k[0] === 'c' ? 'sometimes' : { f: 'flam', w: 'word', two: 'two' }[k] || 'line'])).join(', ') }) : '';
  const nameCell = (q, s) => { const extra = kept(q.extra?.[s]); return msg('stoats-cell', { drum: drum(q), place: placeOf(s), what: cellWords(q.cells[s] || null) }) + (extra ? '. ' + extra : ''); };
  /** where the beats begin on a page, and which beat of its bar each is: [[pace, number], ...] */
  const beats = n => Array.from({ length: n }, (_, i) => [i, Coach.spot(metre(), bar * n + i)]).filter(([, q]) => q.off === 0).map(([i, q]) => [i, q.beat + 1]);
  function lay() {
    if (!view) { grid.replaceChildren(); if (plain) table.replaceChildren(); return; }
    if (plain) return drawTable(); if (!size.w || !size.h || document.hidden) return;
    const n = per(view), l = level(), look = l ? l.set.sky : 'spring', on = beats(n), now = song(), tr = now.tracks[here().t], good = l && !peek ? judgement() : null, seed = l ? [...l.id].reduce((a, c) => a * 31 + c.charCodeAt(0) & 1023, 7) : 50 + here().t;
    const p = Stage.layout(size.w, size.h, Math.max(1, rows.length), n, touch.matches || size.w < 700, on.map(q => q[0])), notes = now.tracks[here().t].patterns[here().p].notes;
    const late = q => s => St.late({ ...now, swing: l ? 50 : now.swing }, tr, s) / (M._internal.DIV_STEPS[tr.div ?? 1] || 1) + (q.notes[s] >= 0 ? (notes[q.notes[s]].o || 0) / 100 : 0);
    const world = { look, seed, page: bar, starts: on.map(q => q[0]), length: view.length, rows: rows.map(q => ({ pad: q.pad, who: q.who, len: q.len, cells: q.cells, labels: q.extra, late: late(q) })) };
    const clear = q => { const d = good?.drums[DRUM[q.who]]; return !!(d && l.goal[q.who] && Coach.clean(d)); };
    const sign = JSON.stringify([world, rows.map(q => [clear(q), q.cells.map((_, s) => late(q)(s))]), p, !!peek]); if (sign === seen) { focusCell(); return; } seen = sign;
    // the names, and a place for the keys and the screen reader over every pace
    const px = v => v * p.k + 'px', mine = grid.contains(document.activeElement); grid.style.height = px(p.h); grid.style.width = px(p.w); grid.style.marginLeft = p.side + 'px'; grid.setAttribute('aria-label', msg('stoats-grid-keys', { drums: rows.length })); grid.setAttribute('aria-readonly', String(!!peek));
    grid.classList.toggle('peek', !!peek);
    grid.replaceChildren(...rows.map((q, row) => h('div', { role: 'row', 'aria-label': drum(q) }, p.lines.map((_, f) => h('div', { class: 'st-name' + (clear(q) ? ' done' : ''), role: f ? 'presentation' : 'rowheader', 'aria-hidden': f ? 'true' : null, 'aria-label': clear(q) ? msg('stoats-path-done', { drum: drum(q) }) : null, title: msg('stoats-row-name', { drum: drum(q), who: msg(WHO[q.who]) }), style: { left: px(p.left), top: `calc(${px(p.y(row, f) + 8)} + 2px)` } }, drum(q))),
      Array.from({ length: n }, (_, i) => { const s = bar * n + i, f = p.line(i), c = i - p.lines[f].from; return h('div', { role: 'gridcell', class: 'st-cell' + (s >= q.len && !(s === q.len && q.cells[s]) ? ' past' : ''), id: `st-${row}-${s}`, 'data-row': row, 'data-step': s, tabindex: -1, 'aria-label': nameCell(q, s), style: { left: px(p.left + c * p.pace), top: px(p.y(row, f) - p.pitch + 12), width: px(p.pace), height: px(p.pitch) } }); }))));
    for (const [i, num] of on) { const f = p.line(i); grid.append(h('i', { class: 'st-beat', 'aria-hidden': 'true', 'data-beat': i, style: { left: px(p.left + (i - p.lines[f].from) * p.pace), top: px(f * p.strip + 4), width: px(p.pace) } }, String(num))); }
    focusCell(mine); if (!stage) return; const me = ++wanted; stage.set(world, p).then(ok => { if (ok && me === wanted) { plan = p; wait.hidden = true; stage.tall(field.scrollHeight > field.clientHeight + 4); box.dataset.ready = String(+(box.dataset.ready || 0) + 1); still = false; draw(performance.now()); peek?.drawn(); } }, fail);
  }
  function drawTable() {
    const n = per(view), wide = box.clientWidth || 390, first = new Map(beats(n)), g = metre().groups, unit = new Set(g).size === 1 ? g[0] : 1, room = Math.floor((wide - (wide < 700 ? 16 : 150)) / 46), cols = Math.min(n, Math.max(unit, Math.floor(room / unit) * unit)), mine = table.contains(document.activeElement);
    table.style.setProperty('--cols', cols); table.replaceChildren(h('div', { role: 'grid', 'aria-label': msg('stoats-grid-keys', { drums: view.lines.length }), 'aria-readonly': String(!!peek) }, view.lines.map((q, row) => h('div', { role: 'row', class: 'st-line' }, h('div', { role: 'rowheader' }, drum(q)), h('div', { class: 'st-cells', role: 'presentation' }, Array.from({ length: n }, (_, i) => { const s = bar * n + i, c = q.cells[s] || null, past = s > q.len || (s === q.len && !c);
      return h('div', { role: 'gridcell', class: 'st-pick ' + (c ? c.tile : '') + (past ? ' past' : '') + (first.has(i) ? ' beat' : ''), 'data-row': row, 'data-step': s, id: `st-${row}-${s}`, tabindex: -1, 'aria-label': nameCell(q, s) }, c ? h('span', null, c.tile === 'burrow' ? msg('stoats-tool-burrow') : msg(SIZES[c.tile])) : first.has(i) ? h('small', null, String(first.get(i))) : null, c && c.count > 1 && h('span', null, '×' + c.count), c && c.chance < 100 && h('span', null, msg('stoats-percent', { chance: c.chance })), q.extra[s] && h('span', null, '+')); }))))));
    focusCell(mine);
  }
  const lines = () => plain ? view?.lines || [] : rows, inside = () => plain ? table : grid;
  function focusCell(take) { const n = view ? per(view) : 1; if (Math.floor(at.step / n) !== bar) at.step = bar * n; const old = inside().querySelector('[tabindex="0"]'), e = inside().querySelector(`#st-${at.row}-${at.step}`); if (old && old !== e) old.tabIndex = -1; if (e) { e.tabIndex = 0; if (take) e.focus({ preventScroll: false }); } }

  // ------------------------------------------------------------ the hand
  let drag = null, dragMark = null, held = null;
  function edit(q, s, mark) {
    const spot = here(); if (!spot || !q || mark == null) return false; if (peek) { tell(msg('stoats-only-looking')); return false; }
    if (s > q.len || (s === q.len && mark !== '.')) { tell(msg('stoats-past', { drum: drum(q) }), [], q.who); return false; }
    const args = { t: spot.t, p: spot.p, cells: [[q.pad, s, mark]] }; if (!C.can('stoats.put', args)) { tell(C.whyNot('stoats.put', args)); return false; }
    extra.add(q.pad); const had = !!q.cells[s]; mineNow = true; try { if (C.exec('stoats.put', args) === false) return false; } finally { mineNow = false; }
    const now = St.view(M.song, spot.t, spot.p).lines.find(x => x.pad === q.pad), c = now.cells[s];
    if (level()) judged({ drum: DRUM[q.who], s, had, has: !!c && c.tile !== 'burrow' }); say(nameCell(now, s) + (level() ? '. ' + words.textContent : ''));
    if (c && c.tile !== 'burrow' && !A.playing()) { const v = M.song.tracks[spot.t].patterns[spot.p].notes[now.notes[s]]?.v || 100; C.exec('keys.hear', { t: spot.t, notes: [36 + q.pad], ms: 120, vel: v }); }
    return true;
  }
  const press = (q, s, roll) => edit(q, s, change(G, St.game(), roll ? 'roll' : tool, q.cells[s] || null));
  function touchAt({ type, at: where, touch: finger, roll }) {
    // (a finger that rests makes a roll, one that slides paints, one that scrolls the hill does nothing: so it waits to see)
    if (type === 'down' && finger) { if (!where || !rows[where.row]) return; const me = held = { at: where, timer: setTimeout(() => { if (held !== me) return; held = null; root.navigator.vibrate?.(12); at = { row: where.row, step: bar * per(view) + where.c }; press(rows[where.row], at.step, true); }, HOLD_MS) }; return; }
    if (held) {
      if (type === 'cancel') { clearTimeout(held.timer); held = null; return; }
      if (type === 'move' && where && where.row === held.at.row && where.c !== held.at.c || type === 'up') { const first = held.at; clearTimeout(held.timer); held = null; touchAt({ type: 'down', at: first }); if (type === 'move') touchAt({ type, at: where }); }
      else if (type === 'move' && where && where.row !== held.at.row) { clearTimeout(held.timer); held = null; } if (type !== 'up') return;
    }
    if (type === 'down') { if (!where || !rows[where.row]) return; const q = rows[where.row], s = bar * per(view) + where.c; at = { row: where.row, step: s }; follow = false; if (roll) { press(q, s, true); return; } const mark = change(G, St.game(), tool, q.cells[s] || null); dragMark = Doc.mark(); drag = { pad: q.pad, mark, last: s }; edit(q, s, mark); return; }
    if (type === 'move' && drag && where) { const q = rows.find(x => x.pad === drag.pad), s = bar * per(view) + where.c; if (!q || s === drag.last || tool === 'burrow') return; const step = Math.sign(s - drag.last); for (let i = drag.last + step; i !== s + step; i += step) if (i < q.len) edit(rows.find(x => x.pad === drag.pad), i, drag.mark); drag.last = s; at.step = s; return; }
    if ((type === 'up' || type === 'cancel') && drag) { drag = null; Doc.gather(dragMark); refresh(); }
  }
  function keys(e) {
    const cell = e.target.closest?.('[data-step]'), press1 = e.key === ' ' || e.key === 'Enter'; if (!cell || e.altKey || ((e.metaKey || e.ctrlKey) && !press1)) return; const n = per(view), total = Math.ceil(view.length / n) * n; at = { row: +cell.dataset.row, step: +cell.dataset.step };
    const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key], q = lines()[at.row]; let used = true;
    if (move) { at.row = Math.max(0, Math.min(lines().length - 1, at.row + move[0])); at.step = Math.max(0, Math.min(total - 1, at.step + move[1])); const to = Math.floor(at.step / n); if (to !== bar) { bar = to; follow = false; refresh(); } focusCell(true); }
    else if (e.key === 'Home' || e.key === 'End') { at.step = bar * n + (e.key === 'Home' ? 0 : n - 1); focusCell(true); }
    else if (press1) press(q, at.step, e.metaKey || e.ctrlKey); else if (e.key === 'r' || e.key === 'R') press(q, at.step, true); else if (e.key === 'Delete' || e.key === 'Backspace') { if (q.cells[at.step]) edit(q, at.step, '.'); }
    else if (/^[1-6]$/.test(e.key)) { take(TOOLS[+e.key - 1]); say(msg(HOLD[tool])); } else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  }
  grid.addEventListener('keydown', keys); table.addEventListener('keydown', keys);
  let rest = 0, rolled = false; const pickAt = (e, roll) => { const c = e.target.closest('[data-step]'); if (!c) return; at = { row: +c.dataset.row, step: +c.dataset.step }; press(lines()[at.row], at.step, roll); focusCell(true); };
  table.addEventListener('click', e => { if (rolled) { rolled = false; return; } pickAt(e, e.metaKey || e.ctrlKey); });
  table.addEventListener('pointerdown', e => { rolled = false; clearTimeout(rest); if (e.pointerType !== 'mouse') rest = setTimeout(() => { rolled = true; pickAt(e, true); }, HOLD_MS); });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) table.addEventListener(k, () => clearTimeout(rest)); table.addEventListener('contextmenu', e => { e.preventDefault(); if (e.ctrlKey && e.button === 0) pickAt(e, true); });

  // ------------------------------------------------------------ drawn, following what is heard
  const heard = ears(M); let shift = 0, lit = -1, still = false, where0 = '', resting = false, was = false, mineNow = false;
  const active = () => { const spot = here(); if (!spot || !A.playing()) return false; if (!(M.playSteps[spot.t] >= 0)) return false; const cur = M.status?.cur?.[spot.t]; return cur == null || cur === spot.p; };
  function draw(ms) {
    if (!stage || !plan || !view) return; const spot = here(), on = active(), goal = hears === 'goal', tr = M.song.tracks[spot.t], D = M._internal.DIV_STEPS[tr.div ?? 1] || 1, pace = 15000 * D / (M.transport.bpm || M.song.bpm), long = goal ? view.length * 3 : tr.patterns[spot.p].len;
    let pos = null;
    if (on) {
      // where the pattern's own first step is on the song's line: read in the late part of a step, when nothing swung is still to come
      const raw = (M.transport.posSteps || 0) / D, k = Math.floor(raw); if (raw - k > 0.55 || shift == null) shift = (M.trackState[spot.t]?.pass || 0) * long + M.playSteps[spot.t] - k;
      pos = heard(ms) / D + shift; if (pos < 0) pos = 0;
    } else shift = null;
    const bars16 = Math.round(16 / D), sounds = q => (s, lap) => { const k = lap * q.len + s - (shift || 0); return St.sounds(M.song, spot.t, spot.p, q.notes[s], { bar: Math.floor(k / bars16), j: ((k % bars16) + bars16) % bars16, lap }); };
    const idle = !on && !level() && A.playing(); if (idle !== resting) { resting = idle; meter(null); }
    if (on && follow && !drag && !held && !peek) { const n = per(view), to = Math.floor(((pos % view.length) + view.length) % view.length / n); if (to !== bar && to < Math.ceil(view.length / n)) { bar = to; refresh(); } }
    const since = ms - began, ear = goal ? { since, beat: pos == null ? since / 500 : pos / Math.max(1, metre().groups[0]) } : null;
    stage.draw({ ms, calm: calm.matches, listen: ear, rows: rows.map(q => ({ pos: goal || peek ? null : pos, pace, sounds: sounds(q), blink: false })) });
    const at = on && pos < (goal ? view.length * 2 : Infinity) ? (((pos % view.length) + view.length) % view.length) - bar * per(view) : -1, beat = at < 0 ? -1 : world0(at);
    if (beat !== lit) { lit = beat; for (const e of grid.querySelectorAll('.st-beat')) e.classList.toggle('now', +e.dataset.beat === beat); }
    page.at = { pos, bar };
    // twice round, and quiet again (or it never began: the sound is not here)
    if (goal && ((on && since > 700 && pos >= view.length * 2 + 0.2) || since > view.length * 2 * pace * 1.2 + 6000)) hush();
  }
  const world0 = x => { let b = -1; for (const e of grid.querySelectorAll('.st-beat')) if (+e.dataset.beat <= x) b = Math.max(b, +e.dataset.beat); return b; };
  function tick(ms) {
    if (!box.isConnected) { stop(); return; } page.frame = requestAnimationFrame(tick);
    const now = A.playing(); if (now !== was) { was = now; if (!now && hears && ms - began > 400) { const h0 = hears; hears = ''; C.exec('stoats.aside', { on: !!level(), slow }); if (h0 === 'goal') advise(); } buttons(); }
    if (document.hidden) return; if (plain || shelf.shown()) { if (hears === 'goal') { const spot = here(); if (spot && ms - began > 700 && M.playSteps[spot.t] >= view.length * 2) hush(); } return; }
    const spot = here(), key = spot ? spot.t + ':' + spot.p : ''; if (key !== where0) { where0 = key; refresh(); }
    const on = active() || hears === 'goal'; if (!on && still && resting === (!level() && A.playing())) return; still = !on; if (!on) follow = true; draw(ms);
  }
  const changed = () => { if (!page) return; const l = level(); if (!l && M.song.tracks[t]?.mode !== 3) t = drums()[0] ?? -1; still = false; refresh(); buttons(); if (!mineNow && l) judged(null); };
  const visible = () => { if (document.hidden) { C.exec('stoats.aside', { on: false }); M.flush(); } else { seen = ''; refresh(); } };
  function fail(e) { root.S88Faults.error('the hillside is not drawn, so the plain table is shown', e); broken = String(e?.message || e); wait.hidden = false; put(wait, msg('stoats-no-picture')); if (!plain) flip(true); }
  /** the patterns, once. Then the room begins: where one was, or with the book open */
  async function fetchBook() {
    try { const got = await Book.load(); if (page !== me) return; St.learn(got.text); book = got.book; pair = null; shelf.set(book); refresh(); buttons(); if (level()) { C.exec('stoats.aside', { on: true }); advise(); } else { welcome(); if (!St.state().level) shelf.open(); } }
    catch (e) { root.S88Faults.error('the book of patterns did not come', e); if (page === me) { shelf.lost(); welcome(); } }
  }
  const watch = new ResizeObserver(([e]) => { const r = e.contentRect; if (Math.abs(r.width - size.w) + Math.abs(r.height - size.h) < 1) return; size = { w: r.width, h: r.height }; if (!field.hidden) lay(); }), still2 = () => { still = false; };
  page = { box, frame: 0, at: null, struck: [], playing: false, get stage() { return stage; }, get broken() { return broken; }, get book() { return book; }, dispose() { watch.disconnect(); Doc.listeners.splice(Doc.listeners.indexOf(changed) >>> 0, Doc.listeners.includes(changed) ? 1 : 0); document.removeEventListener('visibilitychange', visible); calm.removeEventListener('change', still2); stage?.stop(); stage = null; } };
  const me = page; watch.observe(field); Doc.listeners.push(changed); document.addEventListener('visibilitychange', visible); calm.addEventListener('change', still2);
  if (level()) C.exec('stoats.aside', { on: true }); refresh(); buttons(); if (level()) welcome(); else tell(msg('stoats-book-wait')); page.frame = requestAnimationFrame(tick); fetchBook();
  Stage.create(field, { tap: touchAt, again: () => { seen = ''; lay(); }, struck: q => { me.struck.push(q); if (me.struck.length > 400) me.struck.splice(0, 200); } }).then(s => { if (page !== me) { s.stop(); return; } stage = s; seen = ''; lay(); }, fail);
}
root.S88Stoats = { mount, stop, change, ears, get page() { return page; } };
})(window);
