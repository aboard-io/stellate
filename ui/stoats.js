// The room of Stoats (docs/STOATS.md): the hill, what is in the hand, the levels, and the same notes as a plain table. The
// notes and the rules are ui/os/app/stoats.js; the drawing is ui/stoats-stage.js. Opens at #lab:stoats/in.
(function (root) {
'use strict';
const msg = root.S88L10n.t, TOOLS = ['hit', 'loud', 'soft', 'roll', 'maybe', 'burrow'], ROLL = { 1: 2, 2: 3, 3: 4 }, MAYBE = { 100: 50, 50: 25, 25: 75 };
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
  cancelAnimationFrame(old.frame); root.S88App.stoats.listen(false); root.S88.flush(); old.dispose(); root.S88Plain.closeMenu();
}

/** what a cell becomes under a tool: a mark, a full stop for nothing @param {any} game */
function change(G, game, tool, c) {
  const say = x => G.text(game, [x]), was = c || { tile: 'hit', count: 1, chance: 100 };
  if (tool === 'burrow') return c?.tile === 'burrow' ? '.' : '|';
  if (c?.tile === 'burrow') return tool === 'none' ? '.' : null;
  if (tool === 'none') return '.';
  if (tool === 'roll') return say({ ...was, count: c ? ROLL[c.count] || 1 : 2 });
  if (tool === 'maybe') return say({ ...was, chance: c ? MAYBE[c.chance] || 100 : 50 });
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
  const { S88: M, S88App: A, S88C: C, S88Doc: Doc, S88Plain: P, S88Edits: E, S88Game: G, S88StoatsArt: Art, S88StoatsStage: Stage } = root;
  const { h } = P, St = A.stoats, calm = root.matchMedia('(prefers-reduced-motion: reduce)'), touch = root.matchMedia('(pointer: coarse)');
  const drums = () => M.song.tracks.map((t, i) => t.mode === 3 && t.name !== St.TRACK ? i : -1).filter(i => i >= 0);
  const chosen = host?.selectedTrack?.() ?? C.ctx().t;
  let t = drums().includes(chosen) ? chosen : drums()[0] ?? -1, tool = 'hit', plain = false, goal = false, bar = 0, follow = true, extra = new Set(), hint = 0;
  let stage = null, view = null, rows = [], plan = null, seen = '', at = { row: 0, step: 0 }, size = { w: 0, h: 0 }, broken = '', wanted = 0;
  const level = () => St.level(), here = () => { const l = level(); if (l) return St.place(); const tr = M.song.tracks[t]; if (tr?.mode !== 3) return null; const p = A.playing() ? M.status?.cur?.[t] : M.song.scenes[A.playingScene()]?.pats[t]; return { t, p: tr.patterns[p] ? p : tr.cur || 0 }; };
  const song = () => goal && level() && M.previewPattern ? M.previewPattern(M.song) || M.song : M.song;
  const say = s => { if (status.textContent !== s) status.textContent = s; };
  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  const nameOf = l => l.own ? l.name : msg(LEVELS[l.id]);

  // ------------------------------------------------------------ the bar at the top
  const pic = name => { const c = Art.canvas(name === 'burrow' ? Art.burrow() : Art.thing('tick', { loud: 'loud', soft: 'soft' }[name] || 'hit', { count: name === 'roll' ? 3 : 1, chance: name === 'maybe' ? 60 : 100 })); c.setAttribute('aria-hidden', 'true'); return c; };
  const tools = h('div', { class: 'st-tools', role: 'radiogroup', 'aria-label': msg('stoats-hand') }, TOOLS.map((id, i) => h('button', { type: 'button', role: 'radio', class: 'st-tool', 'data-k': id, title: msg(HOLD_TIP[id]), 'aria-keyshortcuts': String(i + 1), onclick: () => take(id) }, pic(id), h('span', null, msg(HOLD[id])))));
  function take(id) { tool = id; for (const b of tools.children) { const on = b.dataset.k === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } }
  tools.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = (TOOLS.indexOf(tool) + d + TOOLS.length) % TOOLS.length; take(TOOLS[i]); tools.children[i].focus(); });
  const levelName = h('span'), levels = h('button', { type: 'button', class: 'pl-b st-level', 'data-k': 'level', 'aria-haspopup': 'menu', onclick: () => {
    const now = level(), all = St.game().levels;
    P.menu(levels, [{ head: msg('stoats-own') }, ...(drums().length ? drums().map(i => ({ label: M.song.tracks[i].name, on: !now && t === i, go: () => open('own', i) })) : [{ label: msg('stoats-add-drums'), go: addDrums }]),
      { head: msg('stoats-levels') }, ...all.map((l, i) => ({ label: `${i + 1}. ${nameOf(l)}`, on: now?.id === l.id, note: done(l) ? msg('stoats-finished') : null, go: () => open(l.id) }))], { label: msg('stoats-level') });
  } }, levelName, P.icon('down', 14));
  const which = h('div', { class: 'st-which' });
  const more = h('button', { type: 'button', class: 'pl-b', 'data-k': 'more', 'aria-haspopup': 'menu', onclick: () => {
    const spot = here(), tr = spot && M.song.tracks[spot.t], missing = view ? view.lines.filter(q => !rows.includes(q)) : [];
    let shown; const shuffle = tr && h('div', { class: 'st-set' }, h('span', { class: 'st-amount' }, msg('stoats-shuffle-word'), shown = h('output', null, msg('stoats-shuffle-value', { value: tr.shuffle || 0 }))), P.slider({ id: 'stoats-shuffle', label: msg('stoats-shuffle-word'), min: 0, max: 100, value: tr.shuffle || 0, def: 0, format: n => msg('stoats-shuffle-value', { value: n }), set: (value, id) => { shown.textContent = msg('stoats-shuffle-value', { value }); if (goal) hear(false); C.exec('stoats.shuffle', { t: here().t, value }, { merge: 'stoats:' + id }); } }));
    P.menu(more, [{ label: msg('stoats-plain'), on: plain, go: () => flip(!plain) }, shuffle && '-', shuffle, ...(missing.length && !goal && !plain ? [{ head: msg('stoats-add') }, ...missing.map(q => ({ label: msg('stoats-row-name', { drum: drum(q), who: msg(WHO[q.who]) }), go: () => { extra.add(q.pad); refresh(); } }))] : []),
      level() && '-', level() && { label: msg('stoats-keep'), off: !C.can('stoats.keep', {}), go: keep }, level() && { label: msg('stoats-again'), go: () => { C.exec('stoats.level', { id: level().id, again: true }); hear(false, false); } }], { label: msg('stoats-more') });
  } }, msg('stoats-more'), P.icon('down', 14));
  const words = h('p', { class: 'st-words', id: 'st-words' }), count = h('span', { class: 'st-count' }), next = h('span', { class: 'st-next' }), bars = h('div', { class: 'st-bars' }), status = h('div', { class: 'st-sr', role: 'status', 'aria-live': 'polite' });
  const field = h('div', { class: 'st-field' }), grid = h('div', { class: 'st-grid', role: 'grid', 'aria-describedby': 'st-words' }), table = h('div', { class: 'st-plain', hidden: true }), wait = h('p', { class: 'st-wait' }, msg('stoats-opening'));
  field.append(wait, grid);
  const box = h('section', { class: 'pl st', 'aria-label': msg('stoats-title') }, h('div', { class: 'st-head' }, h('div', { class: 'st-row' }, levels, which, more), tools, h('div', { class: 'st-say' }, words, h('div', { class: 'st-near' }, count, next, bars))), field, table, status);
  el.replaceChildren(box); take(tool);

  // (a level's kit names its drums after itself: there the trade is the name)
  const drum = q => { if (level()) return msg(DRUMS[q.who]); const n = String(q.name).toLowerCase(); return n[0].toUpperCase() + n.slice(1); };
  const done = l => { const s = M.song, i = s.tracks.findIndex(x => x.mode === 3 && x.name === St.TRACK), p = i < 0 ? -1 : s.tracks[i].patterns.findIndex(x => x.name === l.name.slice(0, 16)); if (p < 0) return false; const n = St.near(s, l, i, p), was = l.id === level()?.id ? s.tracks[i].shuffle || 0 : St.state().shuffles?.[l.id] ?? 0; return n.right === n.of && !n.extra.length && !n.paths.length && Math.abs((l.set.shuffle || 0) - was) <= 6; };
  function open(id, track) { extra = new Set(); hint = 0; bar = 0; follow = true; at = { row: 0, step: 0 }; if (track != null) t = track; if (C.exec('stoats.level', { id }) === false) say(C.whyNot('stoats.level', { id })); hear(false, false); }
  function addDrums() { if (C.exec('track.addPreset', { kind: 'kit', name: 'Club machine kit' }) !== false) open('own', M.song.tracks.length - 1); }
  function keep() { if (C.exec('stoats.keep', {}) === false) say(C.whyNot('stoats.keep', {})); else say(msg('stoats-kept', { name: nameOf(level()) })); refresh(); }
  /** hear yours, or the pattern as it should be @param {boolean} on @param {boolean} [play] */
  function hear(on, play = true) { goal = on && !!level(); St.listen(!!level(), goal); refresh(); if (play && !A.playing()) C.exec('transport.play', {}); }
  function flip(on) { plain = on; field.hidden = on; table.hidden = !on; seen = ''; refresh(); if (on) table.querySelector('[tabindex="0"]')?.focus(); }

  // ------------------------------------------------------------ the notes, as they are now
  const per = v => v.length <= 16 ? v.length : v.length % 16 === 0 ? 16 : v.length % 12 === 0 ? 12 : 16;
  function refresh() {
    const l = level(), spot = here(); view = spot ? St.view(song(), spot.t, spot.p) : null;
    if (l && !A.audition?.holds?.('stoats')) St.listen(true, goal); // (a song loaded, or a step too far back: begun again)
    put(levelName, l ? nameOf(l) : spot ? msg('stoats-own-on', { track: M.song.tracks[spot.t].name }) : msg('stoats-own'));
    which.replaceChildren(...(l ? [P.choice(msg('stoats-hear'), [['yours', msg('stoats-yours')], ['goal', msg('stoats-goal')]], goal ? 'goal' : 'yours', v => hear(v === 'goal'))] : []));
    const g = l && St.beat(M.song.tracks[spot?.t] || { kit: [] }, l.goal), need = new Set(g ? g.notes.map(n => n.n) : []);
    rows = view ? view.lines.filter(q => q.hits || need.has(q.pad) || extra.has(q.pad)) : [];
    if (view && rows.length < 2 && !l) rows = view.lines.filter(q => rows.includes(q) || q.pad === St.padOf(M.song.tracks[spot.t], 'maud') || q.pad === St.padOf(M.song.tracks[spot.t], 'orrin') || q.pad === St.padOf(M.song.tracks[spot.t], 'tick'));
    put(words, l ? l.own ? l.name : msg(ABOUT[l.id]) + ' ' + msg('stoats-tempo', { tempo: l.set.tempo }) : spot ? msg('stoats-own-about') : msg('stoats-none'));
    tell(l, spot); const pages = view ? Math.ceil(view.length / per(view)) : 1; bar = Math.min(bar, pages - 1);
    bars.replaceChildren(...(pages > 1 ? [h('span', null, msg('stoats-part')), P.choice(msg('stoats-part'), Array.from({ length: pages }, (_, i) => [i, String(i + 1)]), bar, i => { bar = i; follow = false; refresh(); })] : []));
    at.row = Math.max(0, Math.min((plain ? view?.lines.length || 1 : rows.length) - 1, at.row)); lay();
  }
  const placeOf = s => { const beat = beatOf(); return msg('stoats-place', { bar: Math.floor(s / (beat * 4)) + 1, beat: Math.floor(s / beat) % 4 + 1, step: s % beat + 1 }); };
  const beatOf = () => { const tr = here() && M.song.tracks[here().t], D = M._internal.DIV_STEPS[tr?.div ?? 1] || 1; return Math.max(2, Math.round(4 / D)); };
  function tell(l, spot) {
    next.replaceChildren(); if (!l || !spot || goal) { put(count, l && goal ? msg('stoats-goal-now') : resting ? msg('stoats-resting') : ''); return; }
    const n = St.near(M.song, l, spot.t, spot.p); if (!n) return; const bits = [msg('stoats-right', { right: n.right, of: n.of })];
    if (n.missing.length) bits.push(msg('stoats-missing', { count: n.missing.length })); if (n.other.length) bits.push(msg('stoats-other', { count: n.other.length })); if (n.extra.length) bits.push(msg('stoats-extra', { count: n.extra.length }));
    if (n.paths.length) bits.push(msg('stoats-paths', { count: n.paths.length })); if (n.shuffle) bits.push(msg(n.shuffle > 0 ? 'stoats-more-shuffle' : 'stoats-less-shuffle'));
    put(count, n.done ? msg('stoats-done', { of: n.of }) : bits.join(', ') + '.'); box.dataset.done = String(n.done);
    const all = St.game().levels, i = all.findIndex(x => x.id === l.id), b = (id, go, label) => h('button', { type: 'button', class: 'pl-b', 'data-k': id, onclick: go }, label);
    if (n.done) next.append(...(all[i + 1] ? [b('next', () => open(all[i + 1].id), msg('stoats-next'))] : []), b('keep', keep, msg('stoats-keep-word')));
    else next.append(b('hint', () => { hint++; clue(n); }, msg('stoats-hint')));
  }
  function clue(n) {
    const pads = q => drum(view.lines.find(x => x.pad === q.pad)), size = q => msg(SIZES[q.tile]), sure = hint > 1; let s = '';
    const q = n.missing[0] || n.extra[0] || n.other[0] || n.paths[0];
    if (!q) s = msg(n.shuffle > 0 ? 'stoats-more-shuffle-hint' : 'stoats-less-shuffle-hint');
    else if (q === n.missing[0]) s = sure ? msg('stoats-hint-missing', { drum: pads(q), place: placeOf(q.s) }) : msg('stoats-hint-missing-row', { drum: pads(q) });
    else if (q === n.extra[0]) s = sure ? msg('stoats-hint-extra', { drum: pads(q), place: placeOf(q.s) }) : msg('stoats-hint-extra-row', { drum: pads(q) });
    else if (q === n.other[0]) s = msg('stoats-hint-other', { drum: pads(q), place: placeOf(q.s), size: q.count > 1 ? msg('stoats-count', { count: q.count }) : q.chance < 100 ? msg('stoats-chance', { chance: q.chance }) : size(q) });
    else s = msg('stoats-hint-path', { drum: pads(q), steps: q.wants });
    put(count, s); say(s);
  }

  // ------------------------------------------------------------ laid out
  const cellWords = c => !c ? msg('stoats-empty') : c.tile === 'burrow' ? msg('stoats-tool-burrow') : [msg(SIZES[c.tile]), c.count > 1 && msg('stoats-count', { count: c.count }), c.chance < 100 && msg('stoats-chance', { chance: c.chance })].filter(Boolean).join(', ');
  const kept = list => list?.length ? msg('stoats-kept-too', { things: list.map(k => msg(ALSO[k[0] === 'c' ? 'sometimes' : { f: 'flam', w: 'word', two: 'two' }[k] || 'line'])).join(', ') }) : '';
  const nameCell = (q, s) => { const extra = kept(q.extra?.[s]); return msg('stoats-cell', { drum: drum(q), place: placeOf(s), what: cellWords(q.cells[s] || null) }) + (extra ? '. ' + extra : ''); };
  function lay() {
    if (!view) { grid.replaceChildren(); if (plain) table.replaceChildren(); return; }
    if (plain) return drawTable(); if (!size.w || !size.h || document.hidden) return;
    const n = per(view), l = level(), look = l ? l.set.sky : 'spring', beat = beatOf(), tr = song().tracks[here().t];
    const p = Stage.layout(size.w, size.h, Math.max(1, rows.length), n, touch.matches || size.w < 700), notes = song().tracks[here().t].patterns[here().p].notes;
    const late = q => s => St.late(song(), tr, s) / (M._internal.DIV_STEPS[tr.div ?? 1] || 1) + (q.notes[s] >= 0 ? (notes[q.notes[s]].o || 0) / 100 : 0);
    const world = { look, seed: l ? St.game().levels.indexOf(l) : 50 + here().t, page: bar, beat, length: view.length, rows: rows.map(q => ({ pad: q.pad, who: q.who, len: q.len, cells: q.cells, labels: q.extra, late: late(q) })) };
    const sign = JSON.stringify([world, rows.map(q => q.cells.map((_, s) => late(q)(s))), p, goal]); if (sign === seen) { focusCell(); return; } seen = sign;
    // the names, and a place for the keys and the screen reader over every pace
    const px = v => v * p.k + 'px', mine = grid.contains(document.activeElement); grid.style.height = px(p.h); grid.style.width = px(p.w); grid.setAttribute('aria-label', msg('stoats-grid', { drums: rows.length })); grid.setAttribute('aria-readonly', String(goal));
    grid.replaceChildren(...rows.map((q, row) => h('div', { role: 'row', 'aria-label': drum(q) }, Array.from({ length: p.fold }, (_, f) => h('div', { class: 'st-name', role: f ? 'presentation' : 'rowheader', 'aria-hidden': f ? 'true' : null, title: msg('stoats-row-name', { drum: drum(q), who: msg(WHO[q.who]) }), style: { left: px(p.left), top: `calc(${px(p.y(row, f) + 4)} + 2px)` } }, drum(q))),
      Array.from({ length: n }, (_, i) => { const s = bar * n + i, f = Math.floor(i / p.cols), c = i - f * p.cols; return h('div', { role: 'gridcell', class: 'st-cell' + (s >= q.len && !(s === q.len && q.cells[s]) ? ' past' : ''), id: `st-${row}-${s}`, 'data-row': row, 'data-step': s, tabindex: -1, 'aria-label': nameCell(q, s), style: { left: px(p.left + c * p.pace), top: px(p.y(row, f) - p.pitch + 6), width: px(p.pace), height: px(p.pitch) } }); }))));
    for (let f = 0; f < p.fold; ++f) for (let c = 0; c < p.cols; ++c) if ((f * p.cols + c) % beat === 0 && f * p.cols + c < n) grid.append(h('i', { class: 'st-beat', 'aria-hidden': 'true', 'data-beat': f * p.cols + c, style: { left: px(p.left + c * p.pace), top: px(f * p.strip + 2), width: px(p.pace) } }, String((f * p.cols + c) / beat + 1)));
    focusCell(mine); if (!stage) return; const me = ++wanted; stage.set(world, p).then(ok => { if (ok && me === wanted) { plan = p; wait.hidden = true; stage.tall(field.scrollHeight > field.clientHeight + 4); box.dataset.ready = String(+(box.dataset.ready || 0) + 1); draw(performance.now()); } }, fail);
  }
  function drawTable() {
    const n = per(view), wide = box.clientWidth || 390, cols = Math.min(n, Math.max(4, Math.floor((wide - (wide < 700 ? 16 : 150)) / 46 / beatOf()) * beatOf())), mine = table.contains(document.activeElement);
    table.style.setProperty('--cols', cols); table.replaceChildren(h('div', { role: 'grid', 'aria-label': msg('stoats-grid', { drums: view.lines.length }), 'aria-readonly': String(goal) }, view.lines.map((q, row) => h('div', { role: 'row', class: 'st-line' }, h('div', { role: 'rowheader' }, drum(q)), h('div', { class: 'st-cells', role: 'presentation' }, Array.from({ length: n }, (_, i) => { const s = bar * n + i, c = q.cells[s] || null, past = s > q.len || (s === q.len && !c);
      return h('div', { role: 'gridcell', class: 'st-pick ' + (c ? c.tile : '') + (past ? ' past' : '') + (i % beatOf() === 0 ? ' beat' : ''), 'data-row': row, 'data-step': s, id: `st-${row}-${s}`, tabindex: -1, 'aria-label': nameCell(q, s) }, c ? h('span', null, c.tile === 'burrow' ? msg('stoats-tool-burrow') : msg(SIZES[c.tile])) : i % beatOf() === 0 ? h('small', null, String(i / beatOf() + 1)) : null, c && c.count > 1 && h('span', null, '×' + c.count), c && c.chance < 100 && h('span', null, msg('stoats-percent', { chance: c.chance })), q.extra[s] && h('span', null, '+')); }))))));
    focusCell(mine);
  }
  const lines = () => plain ? view?.lines || [] : rows, inside = () => plain ? table : grid;
  function focusCell(take) { const n = view ? per(view) : 1; if (Math.floor(at.step / n) !== bar) at.step = bar * n; const old = inside().querySelector('[tabindex="0"]'), e = inside().querySelector(`#st-${at.row}-${at.step}`); if (old && old !== e) old.tabIndex = -1; if (e) { e.tabIndex = 0; if (take) e.focus({ preventScroll: false }); } }

  // ------------------------------------------------------------ the hand
  let drag = null, dragMark = null, late = null;
  function edit(q, s, mark) {
    const spot = here(); if (!spot || !q || mark == null) return false; if (goal) { say(msg('stoats-goal-only')); put(count, msg('stoats-goal-only')); return false; }
    if (s > q.len || (s === q.len && mark !== '.')) { say(msg('stoats-past', { drum: drum(q) })); put(count, msg('stoats-past', { drum: drum(q) })); return false; }
    const args = { t: spot.t, p: spot.p, cells: [[q.pad, s, mark]] }; if (!C.can('stoats.put', args)) { const why = C.whyNot('stoats.put', args); say(why); put(count, why); return false; }
    extra.add(q.pad); hint = 0; if (C.exec('stoats.put', args) === false) return false;
    const now = St.view(M.song, spot.t, spot.p).lines.find(x => x.pad === q.pad), c = now.cells[s]; say(nameCell(now, s));
    if (c && c.tile !== 'burrow' && !A.playing()) { const v = M.song.tracks[spot.t].patterns[spot.p].notes[now.notes[s]]?.v || 100; M.start?.(); M.liveNoteOn(spot.t, 36 + q.pad, v); setTimeout(() => M.liveNoteOff(spot.t, 36 + q.pad), 120); }
    return true;
  }
  function touchAt({ type, at: where, sure }) {
    // (on a hill that scrolls, a finger that goes up or down is not a tap: wait to see)
    if (type === 'down' && !sure && touch.matches && field.scrollHeight > field.clientHeight + 4) { late = where; return; }
    if (late && type === 'cancel') { late = null; return; }
    if (late && (type === 'up' || (where && where.c !== late.c))) { const first = late; late = null; touchAt({ type: 'down', at: first, sure: true }); }
    if (type === 'down') { if (!where || !rows[where.row]) return; const q = rows[where.row], s = bar * per(view) + where.c, mark = change(G, St.game(), tool, q.cells[s] || null); follow = false; dragMark = Doc.mark(); drag = { pad: q.pad, mark, last: s, moved: false }; at = { row: where.row, step: s }; edit(q, s, mark); return; }
    if (type === 'move' && drag && where) { const q = rows.find(x => x.pad === drag.pad), s = bar * per(view) + where.c; if (!q || s === drag.last || tool === 'burrow') return; const step = Math.sign(s - drag.last); for (let i = drag.last + step; i !== s + step; i += step) if (i < q.len) edit(rows.find(x => x.pad === drag.pad), i, drag.mark); drag.last = s; at.step = s; return; }
    if ((type === 'up' || type === 'cancel') && drag) { drag = null; Doc.gather(dragMark); refresh(); }
  }
  function keys(e) {
    const cell = e.target.closest?.('[data-step]'); if (!cell || e.metaKey || e.ctrlKey || e.altKey) return; const n = per(view), total = Math.ceil(view.length / n) * n; at = { row: +cell.dataset.row, step: +cell.dataset.step };
    const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key], q = lines()[at.row]; let used = true;
    if (move) { at.row = Math.max(0, Math.min(lines().length - 1, at.row + move[0])); at.step = Math.max(0, Math.min(total - 1, at.step + move[1])); const to = Math.floor(at.step / n); if (to !== bar) { bar = to; follow = false; refresh(); } focusCell(true); }
    else if (e.key === 'Home' || e.key === 'End') { at.step = bar * n + (e.key === 'Home' ? 0 : n - 1); focusCell(true); }
    else if (e.key === ' ' || e.key === 'Enter') edit(q, at.step, change(G, St.game(), tool, q.cells[at.step] || null)); else if (e.key === 'Delete' || e.key === 'Backspace') { if (q.cells[at.step]) edit(q, at.step, '.'); }
    else if (/^[1-6]$/.test(e.key)) { take(TOOLS[+e.key - 1]); say(msg(HOLD[tool])); } else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  }
  grid.addEventListener('keydown', keys); table.addEventListener('keydown', keys);
  table.addEventListener('click', e => { const c = e.target.closest('[data-step]'); if (!c) return; at = { row: +c.dataset.row, step: +c.dataset.step }; const q = lines()[at.row]; edit(q, at.step, change(G, St.game(), tool, q.cells[at.step] || null)); focusCell(true); });

  // ------------------------------------------------------------ drawn, following what is heard
  const heard = ears(M); let shift = 0, lit = -1, still = false, where0 = '', resting = false;
  const active = () => { const spot = here(); if (!spot || !A.playing()) return false; if (!(M.playSteps[spot.t] >= 0)) return false; const cur = M.status?.cur?.[spot.t]; return cur == null || cur === spot.p; };
  function draw(ms) {
    if (!stage || !plan || !view) return; const spot = here(), on = active(), tr = song().tracks[spot.t], D = M._internal.DIV_STEPS[tr.div ?? 1] || 1, pace = 15000 * D / (M.transport.bpm || M.song.bpm);
    let pos = null;
    if (on) {
      // where the pattern's own first step is on the song's line: read in the late part of a step, when nothing swung is still to come
      const raw = (M.transport.posSteps || 0) / D, k = Math.floor(raw), len = tr.patterns[spot.p].len; if (raw - k > 0.55 || shift == null) shift = (M.trackState[spot.t]?.pass || 0) * len + M.playSteps[spot.t] - k;
      pos = heard(ms) / D + shift; if (pos < 0) pos = 0;
    } else shift = null;
    const bars16 = Math.round(16 / D), sounds = q => (s, lap) => { const k = lap * q.len + s - (shift || 0); return St.sounds(song(), spot.t, spot.p, q.notes[s], { bar: Math.floor(k / bars16), j: ((k % bars16) + bars16) % bars16, lap }); };
    const idle = !on && !level() && A.playing(); if (idle !== resting) { resting = idle; put(count, idle ? msg('stoats-resting') : ''); }
    if (on && follow && !drag) { const n = per(view), to = Math.floor(((pos % view.length) + view.length) % view.length / n); if (to !== bar && to < Math.ceil(view.length / n)) { bar = to; refresh(); } }
    stage.draw({ ms, calm: calm.matches, rows: rows.map(q => ({ pos, pace, sounds: sounds(q), blink: false })) });
    const beat = on ? Math.floor((((pos % view.length) + view.length) % view.length - bar * per(view)) / beatOf()) * beatOf() : -1;
    if (beat !== lit) { lit = beat; for (const e of grid.querySelectorAll('.st-beat')) e.classList.toggle('now', +e.dataset.beat === beat); }
    page.at = { pos, bar };
  }
  function tick(ms) {
    if (!box.isConnected) { stop(); return; } page.frame = requestAnimationFrame(tick); if (document.hidden || plain) return;
    const spot = here(), key = spot ? spot.t + ':' + spot.p : ''; if (key !== where0) { where0 = key; refresh(); }
    const on = active(); if (!on && still && resting === (!level() && A.playing())) return; still = !on; if (!on) follow = true; draw(ms);
  }
  const changed = () => { if (!page) return; const l = level(); if (goal && !l) goal = false; if (!l && M.song.tracks[t]?.mode !== 3) t = drums()[0] ?? -1; still = false; refresh(); };
  const visible = () => { if (document.hidden) { St.listen(false); M.flush(); } else { seen = ''; refresh(); } };
  function fail(e) { console.warn(e); broken = String(e?.message || e); wait.hidden = false; put(wait, msg('stoats-no-picture')); if (!plain) flip(true); }
  const watch = new ResizeObserver(([e]) => { const r = e.contentRect; if (Math.abs(r.width - size.w) + Math.abs(r.height - size.h) < 1) return; size = { w: r.width, h: r.height }; if (!field.hidden) lay(); }), still2 = () => { still = false; };
  page = { box, frame: 0, at: null, struck: [], get stage() { return stage; }, get broken() { return broken; }, dispose() { watch.disconnect(); Doc.listeners.splice(Doc.listeners.indexOf(changed) >>> 0, Doc.listeners.includes(changed) ? 1 : 0); document.removeEventListener('visibilitychange', visible); calm.removeEventListener('change', still2); stage?.stop(); stage = null; } };
  const me = page; watch.observe(field); Doc.listeners.push(changed); document.addEventListener('visibilitychange', visible); calm.addEventListener('change', still2);
  if (level()) St.listen(true, false); refresh(); page.frame = requestAnimationFrame(tick);
  Stage.create(field, { tap: touchAt, struck: q => { me.struck.push(q); if (me.struck.length > 400) me.struck.splice(0, 200); } }).then(s => { if (page !== me) { s.stop(); return; } stage = s; seen = ''; lay(); }, fail);
}
root.S88Stoats = { mount, stop, change, ears, get page() { return page; } };
})(window);
