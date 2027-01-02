// CHORDS: the one editor for them. It is a room of its own (room:harmony) and the Chords tab at the foot of the song, the same thing in
// both, and it is never higher than the room it is given: nothing in it is scrolled down to. From the top: one line for the part, its key
// and what is done with all the chords; the chords along time; then modules side by side, as the devices of a track are: the chosen
// chord with how the sounds follow it, its kind, its bass, the chords that could stand after it, the pictures of the key
// (ui/room-harmony-maps.js), and the notes from chord to chord. A module that has no room is folded to its name, standing at its place, and a press opens it
// where it stands. On a phone the names are tabs. Why a chord follows another is S88ChordWhy's to say, and the hands and keys on the
// chords are S88ChordFlow's, as in the row over the song. Every change is a chord.*, prog.* or track.follow command. Fills S88Rooms.made.harmony.
(function (W) {
'use strict';
const msg = W.S88L10n.t, listed = W.S88L10n.list;
const M = W.S88, A = W.S88App, O = W.S88Ops, H = W.S88Chords, P = W.S88Plain, Why = W.S88ChordWhy, { h, icon, menu } = P;
const S = () => M.song, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NS = 'http://www.w3.org/2000/svg', VOICES = ['#a93a38', '#b8740a', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80'];
const svg = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) e.setAttribute(k, v); e.append(...kids.flat()); return e; };
const KIND = W.S88L10n.table(() => ({
  MAJ: msg('harmony-kind-major'), MIN: msg('harmony-kind-minor'), DIM: msg('harmony-kind-dim'), AUG: msg('harmony-kind-aug'), 5: msg('harmony-kind-fifth'),
  SUS2: msg('harmony-kind-sus-2'), SUS4: msg('harmony-kind-sus-4'), '0 3.5 7': msg('harmony-kind-neutral'), '0 3.5 7 10.5': msg('harmony-kind-neutral-7'), [H.parseKind('7alt')]: '7alt'
}));
/** a kind on its button: the plain ones in words, the rest by the symbol a chart has */
const KIND_NAME = k => KIND[k] || H.suffix(k);
const FAMILY = W.S88L10n.table(() => ({
  triads: msg('harmony-family-triads'), sus: msg('harmony-family-sus'), sixths: msg('harmony-family-sixths'), sevenths: msg('harmony-family-sevenths'),
  stacked: msg('harmony-family-stacked'), altered: msg('harmony-family-altered'), stacks: msg('harmony-family-stacks'), clusters: msg('harmony-family-clusters')
}));
const FOLLOW = W.S88L10n.table(() => ([msg('harmony-follow-as-written'), msg('harmony-follow-in-the-scale'), msg('harmony-follow-by-semitones'), msg('harmony-follow-chord-notes'), msg('harmony-follow-notes')]));
/** what a chord is offered for, and the colour of that */
const EFFECT = W.S88L10n.table(() => ({
  home: [msg('harmony-effect-home'), '#27855a'], away: [msg('harmony-effect-away'), '#3566bf'], tension: [msg('harmony-effect-tension'), '#a93a38'],
  surprise: [msg('harmony-effect-surprise'), '#7350bd'], colour: [msg('harmony-effect-colour'), '#8a5a06']
}));
const coarse = () => matchMedia('(pointer: coarse)').matches;
const button = (k, words, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, onclick: go, ...o }, words);
const select = (label, k, items, at, set, cls = '') => h('select', { class: 'pl-pick ' + cls, 'aria-label': label, title: label, 'data-k': k, onchange: e => set(e.currentTarget.value) },
  items.map(([v, t]) => h('option', { value: v, selected: String(v) === String(at) }, t)));

/** which modules were asked for last, and what the picture of the key shows: the same when the editor is opened again */
const seen = { order: ['chord', 'next', 'kind', 'notes', 'key', 'circle', 'fits', 'bass', 'lattice'], tab: 'chord', key: 'fits' };

W.S88Rooms.made.harmony = async (el, g) => {
  await W.S88Rooms.need('room-harmony.css');
  const F = W.S88ChordFlow(g), act = g.act, st = { does: 'add', turned: new Set(), after: '' };
  let lit = -2, size = '';
  /** where we are, read again for every picture: the part's chords, and the one that is chosen */
  let c = F.of(), i = F.at(c);
  const look = () => { c = F.of(); i = F.at(c); return c; }, now = () => c.list[i], name = F.name;
  const numeral = ch => { const d = H.numeral(ch, S()), q = ch.q || (/^[b#]?[iv]/.test(d) ? 'MIN' : 'MAJ'), f = H.family(q), small = f.minor || f.dim;
    return d.replace(/[ivIV]+/, x => small ? x.toLowerCase() : x.toUpperCase()) + (f.dim ? '\u00b0' : ''); };
  const lasts = n => { const bar = F.barLong(); return n % bar ? msg('count-beats', { count: n }) : msg('count-bars', { count: n / bar }); };

  // ================================================================= the room there is, in modules of the grid (docs/GRID.md)
  /** R: the module, a line, a line and the gap after it; how high the chords are, the notes under them, and what is under a module's name */
  let R = { m: 6, unit: 36, cell: 42, six: 246, flow: 48, under: 0, high: 0, wide: 0, rows: 3 };
  const measure = () => {
    size = el.clientWidth <= 640 ? 'phone' : 'tall';
    for (const q of ['phone', 'tall']) el.classList.toggle(q, q === size); // (its margins go with it)
    const st0 = getComputedStyle(el), { mod: m, unit, cell, six } = P.grid(st0), H0 = el.clientHeight - parseFloat(st0.paddingTop) - parseFloat(st0.paddingBottom), W0 = el.clientWidth - parseFloat(st0.paddingLeft) - parseFloat(st0.paddingRight);
    const flow = size === 'phone' ? (coarse() ? 96 : 60) : coarse() ? 96 : 60, under = size === 'tall' ? clamp(Math.round(H0 * 0.17), 108, 180) : 0;
    const left = H0 - unit - flow - (under ? under + 6 : 0) - 12 - (size === 'phone' ? cell : 0);
    R = { m, unit, cell, six, flow, under, wide: W0, left, high: 0, rows: 0 };
  };
  /** what a card of that height has under its name, and how many lines that is */
  const inside = high => { R.high = high - (coarse() || size === 'phone' ? R.unit : 30) - 3 - 18; R.rows = Math.max(1, Math.floor((R.high + R.m) / R.cell)); };
  /** so many lines, in as many columns as the height asks for */
  const across = n => Math.max(1, Math.ceil(n / R.rows)), linesWide = n => across(n) * (R.six + R.m) - R.m + 24;

  // ================================================================= what a press on a chord does, wherever it is offered
  const take = ch => {
    if (st.does === 'hear') { const l = c.list.slice(); l.splice(i + 1, 0, { ...ch, beats: 4 }); return F.hearMove(l, now() ? i + 1 : 0, now() ? i : -1); }
    if (st.does === 'add' || !now()) return F.add(c.k, i, ch);
    const was = now(), put = { ...ch, inv: ch.inv || 0, beats: was.beats }; // (by degree or by letter, as it came)
    if (was.addBass) put.addBass = 1; if (was.pedal) put.pedal = was.pedal;
    act('prog.chords', { p: c.p, chords: c.list.map((x, j) => j === i ? put : x) }); look(); F.hearMove(c.list, i, i ? i - 1 : -1);
  };

  // ================================================================= what is done with all of them
  /** the chords that go round stop, if any do */ const unloop = () => { if (A.chordLoop.on()) W.S88C.exec('prog.loopStop'); };
  const looping = () => A.chordLoop.on() && A.chordLoop.p() === c.p;
  const loop = () => { if (g.playing()) g.play(); act('prog.loop', { p: c.p }); g.paint(); };
  /** every chord turned so that the bass goes by the smallest steps, and what that changed */
  const smooth = () => {
    const was = c.list, far = l => Why.voiced(l, S()).map(v => v.notes[0]).reduce((a, n, j, all) => j ? a + Math.abs(n - all[j - 1]) : 0, 0), before = far(was);
    act('prog.smooth', { p: c.p }); look();
    st.turned = new Set(c.list.map((x, j) => (x.inv || 0) !== (was[j].inv || 0) ? j : -1).filter(j => j >= 0));
    st.after = JSON.stringify(c.list);
    g.say(st.turned.size ? msg('harmony-smoothed', { count: st.turned.size, chords: listed([...st.turned].map(j => name(c.list[j]))), before, now: far(c.list) }) : msg('harmony-smooth-already'));
    paint();
  };
  const progressions = e => { const sets = A.chordSets(S()).filter(x => x.seqs.length);
    menu(e.currentTarget, sets.flatMap(x => [{ head: g.nice(x.name) }, ...x.seqs.slice(0, 24).map(q => ({ label: g.nice(q.name),
      go: () => { Object.assign(F.chosen, { p: c.p, sel: 0 }); act('prog.chords', { p: c.p, chords: O.clone(q.chords) }); F.hear(F.of(), 0); } }))]), { label: msg('harmony-known-progressions') }); };
  const parts = () => { const n = {}; return S().sections.map((_, k) => { const t = g.secName(k); n[t] = (n[t] || 0) + 1; return [k, t + (n[t] > 1 ? ' ' + n[t] : '')]; }); };
  const partIn = () => select(msg('harmony-part'), 'h-part', parts(), g.U.k, v => { g.U.k = +v; window.S88C.front({ section: +v }); unloop(); Object.assign(F.chosen, { p: F.of().p, sel: 0 }); g.paint(); });
  const keyIn = () => select(msg('harmony-key'), 'h-key', M.NOTE_NAMES.map((t, j) => [j, t]), S().key || 0, v => act('song.modulate', { key: +v, scale: S().scale }));
  const scaleIn = () => button('h-scale', W.S88ScalePick.name(), e => g.keyMenu(e.currentTarget), { 'aria-label': msg('app-scale') + ': ' + W.S88ScalePick.name(), 'aria-haspopup': 'dialog' });
  /** a mark by the part's name: how many parts play these chords, and a way for this one to have its own */
  const shared = () => { const says = msg('harmony-shared', { count: c.shares.length, parts: listed([...new Set(c.shares.map(g.secName))]) });
    return c.shares.length > 1 && button('h-shared', [icon('link', 14), String(c.shares.length)], e => menu(e.currentTarget, [{ head: says }, { label: msg('harmony-different-chords-for'), go: () => F.own(c.k) }], { label: says }), { class: 'pl-b pl-q h-shared', 'aria-label': says, title: says, 'aria-haspopup': 'menu' }); };
  /** chords that go past the end of the part are not heard, and that is said */
  const late = () => { const lost = c.total - c.room, says = lost > 0 && msg('harmony-past-the-end', { part: g.secName(c.k), bars: lasts(c.room), lost: msg('count-beats', { count: lost }) });
    return says && h('span', { class: 'h-late', role: 'status', title: says, 'aria-label': says }, msg('harmony-past', { lost: msg('count-beats', { count: lost }) })); };
  /** what a narrower bar has no room for, and the ways to the rooms that belong to this one */
  const words = () => R.wide >= 960, smoothed = () => ({ label: msg('harmony-smooth-voices'), off: c.list.length < 2, go: smooth });
  const more = e => menu(e.currentTarget, [
    { label: W.S88C.labelOf('prog.find', {}), off: !W.S88C.when('prog.find', {}), go: () => act('prog.find', {}) },
    ...(size === 'phone' ? [h('div', { class: 'h-in-menu' }, keyIn(), scaleIn()), { label: msg('chords-line') + '\u2026', go: () => F.typing(el.querySelector('[data-k=h-more]'), c.k) }] : []),
    ...(words() ? [] : [smoothed(), { label: msg('harmony-known-progressions'), go: () => progressions({ currentTarget: el.querySelector('[data-k=h-more]') }) }, g.enter && '-']),
    ...(g.enter ? [{ label: msg('rooms-tuning'), go: () => g.enter('room:tuning') }, { label: msg('theory-title'), go: () => g.enter('room:theory') }] : [])], { label: msg('harmony-more') });
  const bar = () => {
    const wide = size !== 'phone', none = !c.list.length, says = looping() ? msg('harmony-stop') : msg('harmony-hear-them-round');
    return h('div', { class: 'h-bar' }, partIn(), shared(), wide && [keyIn(), scaleIn()],
      button('h-loop', [icon(looping() ? 'close' : 'loop', 16), R.wide >= 1100 && says], loop, { 'aria-pressed': String(looping()), disabled: none, 'aria-label': says, title: says }),
      wide && F.line(c.k, null, true), late(),
      words() && [button('h-smooth', msg('harmony-smooth-voices'), smooth, { disabled: c.list.length < 2, title: msg('harmony-smooth-about') }), button('known', [msg('harmony-known-progressions'), icon('down', 14)], progressions, { 'aria-haspopup': 'menu' })],
      button('h-more', icon('more', 18), more, { class: 'pl-b pl-q pl-tool', 'aria-label': msg('harmony-more'), title: msg('harmony-more'), 'aria-haspopup': 'menu' }));
  };

  // ================================================================= the chords along time
  const focusOn = (k, scroll) => requestAnimationFrame(() => requestAnimationFrame(() => { const e = el.querySelector(`[data-k="${k}"]`); if (e) { e.focus({ preventScroll: true }); if (scroll) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }));
  /** the two signs that turn a chord stand beside each other in a low row, and over each other in a high one */
  const besides = () => R.flow < 60, grip = () => (coarse() ? besides() ? 162 : 117 : besides() ? 93 : 66); // (with the sign that takes it out)
  /** The width of a beat: the part as wide as there is room, or wider, until every name is whole and a finger can hold every chord */
  const beatWide = () => {
    // (under a finger an inversion is noted in two lines: a chord has room for the longer word from the start, so that turning it moves nothing)
    const longest = Math.max(...['harmony-turn-root', 'harmony-turn-first', 'harmony-turn-second', 'harmony-turn-third'].flatMap(t => msg(t).split(' ')).map(t => g.wideOf(t, 14))) * 1.08;
    const need = Math.max(...c.list.map(x => (Math.max(g.wideOf(name(x), 18) * 1.08, coarse() ? longest : 0) + 24 + grip()) / (x.beats || 4)), 1), room = R.wide - R.unit - 6;
    return Math.max(room / Math.max(1, c.total), need);
  };
  const line = () => {
    const wide = beatWide(), starts = F.starts(c.list), end = Math.min(c.total, c.room), row = h('div', { class: 'h-row', role: 'group', 'aria-label': msg('harmony-chords-along-the-part'), style: { height: R.flow + 'px' } });
    const view = { wide: () => wide, by: F.barLong() % 2 ? 0.5 : 1, beat: x => { const r = el.querySelector('.h-row').getBoundingClientRect(); return (x - r.left) / wide; }, redraw: () => { look(); redraw(); } };
    c.list.forEach((x, j) => row.append(block(x, j, starts[j], wide, view)));
    // (what comes after the end of the part is written, and not heard)
    if (c.total > c.room) row.append(h('div', { class: 'h-past', style: { left: end * wide + 'px', width: (c.total - end) * wide + 'px' }, 'aria-hidden': 'true' }));
    row.append(button('h-add', icon('plus', 18), e => F.adding(e.currentTarget, c.k, c.list.length - 1), { class: 'h-add', style: { left: c.total * wide + 3 + 'px' }, 'aria-label': msg('chords-add'), title: msg('chords-add') }));
    return h('div', { class: 'h-line', 'data-side': 'flow' }, h('div', { class: 'h-time', style: { width: c.total * wide + R.unit + 6 + 'px' } }, row, R.under > 0 && c.list.length > 0 && voices(wide, starts, R.under)));
  };
  const block = (x, j, start, wide, view) => {
    const w = (x.beats || 4) * wide - 3, on = j === i, t = F.turnOf(c, j), long = lasts(x.beats || 4), hold = { far: false };
    const inside = w - 24 - (on ? grip() - 6 : coarse() ? 18 : 6), fits = (s, px) => g.wideOf(s, px) * 1.08 <= inside, [under, px] = (t ? [[t.brief, 14], [t.brief, 12], [t.short, 14], [t.short, 12]] : [[numeral(x), 14]]).find(([s, px]) => fits(s, px)) || [t && coarse() && !besides() ? t.short : '', 14];
    const says = msg('harmony-beats', { chord: name(x), numeral: numeral(x), count: x.beats || 4 }) + (t ? '. ' + t.brief : '');
    const main = h('button', { type: 'button', class: 'h-ch', 'data-k': 'ch' + j, 'aria-pressed': String(on), 'aria-label': says, title: msg('harmony-chord-hands'), onclick: () => { if (!hold.far) F.pick(c.k, j); } },
      h('span', null, h('b', null, name(x)), g.wideOf(name(x), 18) * 1.08 + 12 + g.wideOf(long, 12) <= inside && h('i', null, long)), under && h('small', { style: { 'font-size': px + 'px' } }, under));
    // (the hand's own flag is read by the press that comes after it)
    W.S88Hold.over(main, ev => { hold.far = false; const was = F.body(ev, c.k, j, view); Object.defineProperty(hold, 'far', { configurable: true, get: () => was.far, set() {} }); });
    W.S88Hold.rests(main, () => F.actions(main, c.k, j));
    main.addEventListener('keydown', ev => F.keys(ev, c.k, j, { focus: to => focusOn('ch' + to, true) }));
    const edge = h('span', { class: 'h-edge', role: 'slider', tabindex: on ? 0 : -1, 'data-k': 'edge' + j, 'aria-label': msg('harmony-length-of', { name: name(x) }), title: msg('harmony-edge'), 'aria-valuemin': 1, 'aria-valuemax': 64, 'aria-valuenow': x.beats || 4, 'aria-valuetext': msg('harmony-how-many-beats', { count: x.beats || 4 }) });
    W.S88Hold.over(edge, ev => { ev.preventDefault(); F.edge(ev, c.k, j, view); });
    edge.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); F.nudge(c.k, j, d, 'len' + j); } });
    const turn = d => { const can = W.S88C.when('chord.invert', { p: c.p, i: j, d }), label = d > 0 ? msg('chords-turn-up') : msg('chords-turn-down'); return button((d > 0 ? 'up' : 'dn') + j, icon(d > 0 ? 'up' : 'down', 16), () => { F.turn(c.k, j, d); }, { class: '', disabled: !can, 'aria-label': label, title: label }); };
    const gone = button('gone' + j, icon('close', 16), () => { F.remove(c.k, j); focusOn('ch' + Math.max(0, Math.min(j, F.of().list.length - 1))); }, { class: 'h-gone', 'aria-label': msg('fxface-remove', { name: name(x) }), title: msg('fxface-remove', { name: name(x) }) });
    return h('div', { class: 'h-slot' + (on ? ' on' : '') + (st.turned.has(j) ? ' turned' : '') + (start >= c.room ? ' past' : ''), 'data-i': j, style: { left: start * wide + 'px', width: w + 'px' } }, main, on && h('span', { class: 'h-turns' + (besides() ? ' beside' : '') }, turn(1), turn(-1)), on && gone, edge);
  };
  /** every note of each chord, on the same beats, with a line to where it goes in the next. The notes of a chord can be moved one at a time */
  const voices = (wide, starts, HIGH) => {
    const V = H.voiced(c.list, S()), all = V.flatMap(v => v.notes), lo = Math.min(...all) - 2, hi = Math.max(...all) + 2, step = (HIGH - 18) / (hi - lo), y = n => (hi - n) * step + 9, thick = clamp(step - 1, 4, 9), W2 = c.total * wide;
    const pic = svg('svg', { width: W2, height: HIGH, 'aria-hidden': 'true' }), out = h('div', { class: 'h-notes' }), gap = j => Math.min(36, (c.list[j].beats || 4) * wide * 0.22);
    V.forEach((v, j) => {
      const x0 = starts[j] * wide, x1 = x0 + (c.list[j].beats || 4) * wide, n = V[j + 1];
      if (j) pic.append(svg('path', { d: `M${x0} 0V${HIGH}`, class: 'h-bar-line' }));
      if (n) { const p = Why.pairs(v.notes.slice(1), n.notes.slice(1)), go = [[v.notes[0], n.notes[0]], ...p.stay.map(q => [q, q]), ...p.moves];
        for (const [a, b] of go) pic.append(svg('path', { d: `M${x1 - gap(j)} ${y(a)}C${x1} ${y(a)} ${x1} ${y(b)} ${x1 + gap(j + 1)} ${y(b)}`, fill: 'none', stroke: VOICES[v.notes.indexOf(a) % 7], 'stroke-width': a === b ? 4 : 2, opacity: j === i ? 1 : 0.5 })); }
      // (a name that would lie on the one under it stands beside it)
      let last = -99, aside = 0;
      v.notes.forEach((m, q) => { const near = Math.abs(y(m) - last) < 14; aside = near ? (aside + 1) % 3 : 0; last = y(m); out.append(note(v, j, m, q, { aside, left: x0 + (j ? gap(j) : 0), right: x1 - (n ? gap(j) : 6), y, thick, step })); });
    });
    return h('div', { class: 'h-voices', role: 'group', 'aria-label': msg('harmony-the-notes-of-each-chord-drag'), style: { height: HIGH + 'px' } }, pic, out);
  };
  const note = (v, j, n, q, o) => {
    const at = v.tones.indexOf(n), free = at >= 0 && n !== v.pedal && n !== v.bass, on = j === i, t = M.octave(S())?.name(n, false) ?? Why.members(c.list[j], S()).find(k => k.pc === n % 12)?.name ?? H.noteName(n, S());
    const e = h(free ? 'span' : 'i', { class: 'h-note' + (on ? ' on' : ''), style: { left: o.left + 'px', width: Math.max(6, o.right - o.left) + 'px', top: o.y(n) - o.thick / 2 + 'px', height: o.thick + 'px', '--c': VOICES[q % 7] } }, h('em', { style: { left: 6 + o.aside * 24 + 'px' } }, t));
    if (!free) return e;
    e.tabIndex = on ? 0 : -1;
    for (const [k, x] of Object.entries({ role: 'slider', 'data-k': 'v' + j + '.' + q, 'aria-label': msg('harmony-voice-of', { index: q + 1, name: name(c.list[j]) }), 'aria-valuemin': 24, 'aria-valuemax': 96, 'aria-valuenow': n, 'aria-valuetext': H.noteName(n, S(), t) })) e.setAttribute(k, x);
    const to = (m, id) => { Object.assign(F.chosen, { p: c.p, sel: j }); act('chord.voicing', { p: c.p, i: j, notes: v.tones.map((x, r) => r === at ? clamp(m, 0, 127) : x) }, id); };
    e.addEventListener('keydown', ev => { const d = { ArrowUp: 1, ArrowDown: -1 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); to(n + d * (ev.shiftKey ? M.perOctave(S()) : 1), 'voice' + j); } });
    W.S88Hold.over(e, ev => { ev.preventDefault(); const y0 = ev.clientY, id = 'voice' + performance.now(); let was = n;
      W.S88Hold.start(ev, { move: p => { const m = n - Math.round((p.clientY - y0) / o.step); if (m === was) return; was = m; to(m, id); look(); redraw(); }, end: () => g.paint(), cancel: () => { look(); redraw(); g.paint(); } }); });
    return e;
  };

  // ================================================================= why, in words
  /** the notes that stay, those that move and how far, and what the bass does */
  const farOf = by => msg('harmony-far', { by: Math.abs(by) });
  const factsOf = f => { if (!f) return []; const once = l => [...new Set(l)], stay = once(f.stay), moves = f.moves.filter((m, j, all) => all.findIndex(x => x.from === m.from && x.to === m.to) === j).slice(0, 3);
    return [stay.length && msg('harmony-stay', { count: stay.length, notes: listed(stay) }), ...moves.map(m => msg('harmony-moves', { from: m.from, to: m.to, way: m.by > 0 ? 'up' : 'down', far: farOf(m.by) })),
      f.come.length && !moves.length && msg('harmony-enters', { count: once(f.come).length, notes: listed(once(f.come)) }), msg('harmony-bass-goes', { from: f.bass.from, to: f.bass.to, way: f.bass.by > 0 ? 'up' : f.bass.by < 0 ? 'down' : 'stays', far: farOf(f.bass.by) })].filter(Boolean); };
  /** the sounds of this part that play as written whatever the chord. (A pattern that reads the chords by itself follows them) */
  const still = () => { const q = S(), scene = q.scenes.find(x => x.id === q.sections[c.k]?.scene) || q.scenes[0];
    return A.unfollowing(q).filter(t => { const p = q.tracks[t].patterns?.[scene?.pats[t]]; return p?.notes.length && !(p.mangles || []).some(m => m.on !== 0 && /^(FOLLOW|PROGRESSION|THEME)$/.test(m.type)); }); };
  /** why the chosen chord is there and what its lowest note does, as much as there is room for, and all of it for a hand that rests there */
  const about = (ch, lines) => {
    const w = Why.at(c.list, S(), i, c), all = Why.inversions(c.list, S(), i, c), on = all.find(v => v.on), best = all.find(v => v.best), under = Why.under(c.list, S(), i), V = H.voiced(c.list, S())[i];
    // (what follows plays the lowest note; what does not is named, only when there is such a note to play)
    const off = (V.notes[0] - H.voicingRoot(ch, S())) % M.perOctave(S()) !== 0 ? still() : [], unheard = off.length > 0 && msg('harmony-as-written', { count: off.length, names: listed(off.map(t => g.nice(S().tracks[t].name))) });
    const moved = W.S88ChordMove.doubled(S()), twice = moved.length > 0 && msg('harmony-moved-twice', { count: moved.length, names: listed(moved.map(t => g.nice(S().tracks[t].name))) });
    const does = w ? [[W.S88L10n.fromKey(w.head, w.a) + '.', W.S88L10n.fromKey(w.says, w.a)]] : [], facts = w ? factsOf(w.facts).join(', ') : '';
    const low = under ? ['', msg('harmony-held-under', { note: under.note, how: under.how })] : on ? [on.name + '.', W.S88L10n.fromKey(on.why.says, on.why.a)] : ['', ch.voicing ? msg('harmony-own-notes') : msg('harmony-own-bass', { note: M.octave(S())?.name(V.tones[0], false) ?? Why.members(ch, S()).find(k => k.pc === V.tones[0] % 12)?.name ?? ch.bass ?? '' })];
    const better = best && on && best !== on && !under && [msg('harmony-best-is', { chord: best.name }), W.S88L10n.fromKey(best.why.says, best.why.a)];
    const said = [...(ch.inv || under || !on ? [low, ...does] : [...does, low]), better, facts && ['', facts]].filter(Boolean);
    return h('div', { class: 'h-about', style: { '--lines': lines }, title: [twice, unheard, ...said.map(x => x.filter(Boolean).join(' '))].filter(Boolean).join('\n') },
      twice && h('p', { class: 'h-still' }, button('twice', msg('harmony-play-what-is-written'), () => act('follow.written', {}), { class: 'h-link', title: twice }), ' ', twice),
      unheard && h('p', { class: 'h-still' }, button('still', msg('harmony-make-every-sound-follow'), () => act('follow.adopt', {}), { class: 'h-link', title: unheard }), ' ', unheard),
      said.map(([b, t]) => h('p', null, b && h('b', null, b + ' '), h('span', null, t))));
  };
  /** no sentence is cut: those that have no room are left out, from the last, and are in the hint */
  const trimmed = () => { for (const e of el.querySelectorAll('.h-about, .h-rest')) { const over = () => e.scrollHeight > e.clientHeight + 1; while (e.children.length > 1 && over()) e.lastElementChild.remove(); if (over()) e.matches('.h-about') ? e.querySelector('p:not(.h-still) span')?.remove() : e.remove(); } };

  // ================================================================= the modules. Each: { id, name, title, tools, least, want, body(width) }
  /** settings as lines, down a column and then to the next (.rg-pile, ui/kit/plain.css) */
  const pile = (l, cls = '') => { l = l.flat().filter(Boolean); return h('div', { class: 'rg-pile h-pile ' + cls, style: { '--rows': size === 'phone' ? l.length : R.rows } }, l); };
  /** its inversions from the lowest upwards, each by its lowest note, as keys on one line */
  /** @type {Record<string, string>} */
  const TURN_KEY = { root: 'harmony-turn-root', first: 'harmony-turn-first', second: 'harmony-turn-second', third: 'harmony-turn-third' };
  /** @type {Record<string, string>} */
  const TURNED_KEY = { root: 'harmony-turned-root', first: 'harmony-turned-first', second: 'harmony-turned-second', third: 'harmony-turned-third' };
  const lowest = () => { const all = Why.inversions(c.list, S(), i, c);
    return h('div', { class: 'h-lows', role: 'group', 'aria-label': msg('harmony-inversion'), style: { '--n': all.length } }, all.map(v => { const best = v.best && all.length > 1, turn = msg((Object.hasOwn(TURN_KEY, v.turn) && TURN_KEY[v.turn]) || 'harmony-turn-root');
      return button('inv' + v.inv, [h('b', null, v.why.a.bass), h('small', null, msg((Object.hasOwn(TURNED_KEY, v.turn) && TURNED_KEY[v.turn]) || 'harmony-turned-root'))], () => { act('prog.chords', { p: c.p, chords: c.list.map((x, j) => j === i ? v.chord : x) }); F.hear(F.of(), i); },
        { class: best ? 'best' : '', 'aria-pressed': String(v.on), 'aria-label': v.name + ', ' + turn + (best ? ', ' + msg('harmony-leads-best') : ''), title: v.name + ', ' + turn + (best ? ' (' + msg('harmony-leads-best') + ')' : '') + '\n' + W.S88L10n.fromKey(v.why.head, v.why.a) + '. ' + W.S88L10n.fromKey(v.why.says, v.why.a) }); })); };
  const long = () => { const n = now().beats || 4; return P.range({ id: 'long', label: msg('harmony-length'), value: n, min: 1, max: Math.max(16, n), step: 1, def: 4, color: '#7350bd', format: lasts, set: (v, id) => { F.beats(c.k, i, v, id); look(); redraw(); }, done: () => g.paint() }); };
  /** what lies under it: a note of one's own, one that is held through the chords after it, its root once more; and its notes placed again */
  const basses = () => {
    const ch = now(), p = c.p, set = (cmd, o) => act(cmd, { p, i, ...o }), names = H.rootChoices(S()).map(q => [q.value, q.label]), run = H.pedalRuns(c.list)[i];
    const pick = (label, short, ...o) => h('label', { class: 'fld', title: label }, h('b', null, short), select(label, ...o));
    return [pick(msg('harmony-another-bass'), msg('harmony-bass-note'), 'bass', [[-1, msg('harmony-as-it-is')]].concat(names), ch.bass ? H.rootPlace(ch.bass, S()) : -1, v => set('chord.bass', { value: +v })),
      pick(msg('harmony-held-under-the-rest'), msg('harmony-held-bass'), 'pedal', [['', msg('harmony-none')]].concat(names), run ? H.rootPlace(run, S()) : '', v => set('chord.pedal', v === '' ? { note: null } : { note: +v, span: c.list.length - i })),
      h('div', { class: 'fld' }, h('button', { type: 'button', class: 'sw', role: 'switch', 'data-k': 'low', 'aria-checked': String(!!ch.addBass), 'aria-label': msg('harmony-root-below'), onclick: () => set('chord.addBass', {}) }, h('i')), h('b', null, msg('harmony-root-below'))),
      ch.voicing && button('auto', msg('harmony-place-for-me'), () => set('chord.voicing', { notes: null }))];
  };
  /** How each sound follows the chords, first of all: a line for each that plays here, the one in front first. Where there are more
   *  than MOST the last line has the rest of them, and one line alone has them all */
  const follows = most => {
    const q = S(), sc = q.scenes.find(x => x.id === q.sections[c.k]?.scene) || q.scenes[0], ts = q.tracks.map((_, j) => j).filter(j => q.tracks[j].mode < 3), rank = j => (j === g.U.t ? 0 : sc?.pats[j] >= 0 ? 1 : 2);
    const one = j => { const t = q.tracks[j], n = g.nice(t.name), label = msg('harmony-how-follows-the-chords', { name: n });
      return h('label', { class: 'fld h-follows', style: { '--c': g.color(j) }, title: label }, h('b', null, h('span', null, msg('harmony-follow')), ' ', n), select(label, 'fo' + j, [4, 1, 2, 3, 0].map(v => [v, FOLLOW[v]]), Math.max(0, A.FOLLOWS.indexOf(A.followOf(t))), v => { if (+v === 1 && t.follow === 'OFF') act('follow.adopt', { t: j }); else act('track.follow', { t: j, value: +v }); })); };
    const l = ts.sort((a, b) => rank(a) - rank(b) || a - b), some = l.length > most ? l.slice(0, most - 1) : l, rest = l.slice(some.length), off = A.unfollowing(q).filter(j => q.tracks[j].mode < 3);
    const all = e => menu(e.currentTarget, [{ head: msg('harmony-how-each-sound-follows') }, h('div', { class: 'rg-pile h-who h-rest-follow' }, rest.map(one)), { label: msg('harmony-make-every-sound-follow'), off: !off.length, go: () => act('follow.adopt', {}) }], { label: msg('harmony-how-each-sound-follows') });
    return [...some.map(one), rest.length > 0 && button('fo-rest', some.length ? msg('harmony-follow-more', { count: rest.length }) : [h('span', null, msg('harmony-follow')), ' ', g.nice(q.tracks[rest[0]].name), h('b', null, FOLLOW[Math.max(0, A.FOLLOWS.indexOf(A.followOf(q.tracks[rest[0]])))])], all, { 'aria-haspopup': 'menu', class: 'pl-b h-more-follow' + (some.length ? '' : ' alone'), title: msg('harmony-how-each-sound-follows') })].filter(Boolean);
  };
  const chordMod = whole => {
    const ch = now(), low = whole && ch ? basses().filter(Boolean) : [], own = ch ? 2 + low.length : 0;
    // (a dock so narrow that a second column would leave no room for another module has one, and Follow is one line in it)
    const tight = size === 'low' && R.wide < 3 * R.six + R.m + 48 + 6 * (R.m * 5 + 6);
    const who = follows(tight && ch ? 1 : size === 'phone' ? clamp(Math.floor((R.high + R.m) / R.cell) - own - 1, 2, 4) : R.rows >= 10 ? 4 : clamp(R.rows - 2, 2, 3)), n = who.length + own;
    if (!ch) { const w = linesWide(n); return { id: 'chord', name: msg('harmony-follow'), title: msg('harmony-how-each-sound-follows'), least: w, want: w, cls: 'h-who', body: () => pile(who) }; }
    const cols = size === 'phone' ? 1 : Math.max(1, Math.ceil((n + (tight ? 0 : 1)) / R.rows)), w = cols * (R.six + R.m) - R.m + 24, room = size === 'phone' ? R.high - n * R.cell : (R.rows - (n % R.rows || (n >= cols * R.rows ? R.rows : 0))) * R.cell - R.m;
    return { id: 'chord', name: msg('harmony-this-chord'), title: name(ch), least: w, want: w, cls: 'h-hand h-who',
      tools: P.tools({ id: 'chord', name: name(ch), earlier: () => F.move(c.k, i, i - 1), later: () => F.move(c.k, i, i + 1), first: !i, last: i === c.list.length - 1, copy: () => F.copy(c.k, i), remove: () => F.remove(c.k, i) }),
      body: () => { const l = [...who, long(), lowest(), ...low], say = about(ch, Math.max(1, Math.floor(room / 18))); say.style.gridRow = 'span ' + Math.max(1, Math.round((room + R.m) / R.cell)); return size === 'phone' ? h('div', { class: 'h-stack' }, pile(l), say) : pile(cols * R.rows > n ? [...l, say] : l); } };
  };
  const bassMod = () => { const l = basses(), w = linesWide(l.filter(Boolean).length); return { id: 'bass', name: msg('harmony-bass'), least: w, want: w, cls: 'h-low', body: () => pile(l) }; };

  /** the kinds of chord by family, the plain ones first, and a field for any other: 7b9#11, or its notes, 0 4 7 10 */
  const kindMod = () => {
    const p = c.p, q = String(now().q || 'MAJ'), own = !H.KIND_GROUPS.some(f => f.kinds.includes(q)), put = v => act('chord.kind', { p, i, q: v }), notes = k => M.chordTones(k).join(' ');
    const says = h('p', { class: 'h-says', role: 'status' }), field = h('input', { class: 'pl-in', type: 'text', 'data-k': 'kind-text', value: own ? H.suffix(q) : '', placeholder: '7b9#11', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': msg('harmony-any-kind'), title: msg('harmony-any-kind') });
    const form = h('form', { class: 'h-any', onsubmit: e => { e.preventDefault(); const v = field.value.trim(), why = W.S88C.whyNot('chord.kind', { p, i, q: v }); if (why) says.textContent = why; else put(v); } }, field, h('button', { class: 'pl-b' }, msg('scale-use')), says);
    const of = f => f.kinds.map(k => button('q' + k, KIND_NAME(k), () => put(notes(k)), { class: 'pl-b' + (q === k ? ' on' : ''), 'aria-pressed': String(q === k), title: msg('harmony-notes') + ': ' + Why.members({ ...now(), q: k, bass: undefined, inv: 0 }, S()).map(x => x.name).join(' ') }));
    const tall = coarse() ? R.unit : 30, rows = Math.max(1, Math.floor((R.high - 18 + 3) / (tall + 3))), broad = f => { const l = f.kinds.map(k => Math.max(tall, g.wideOf(KIND_NAME(k), 14) * 1.08 + 12)); let w = 0; for (let a = 0; a < l.length; a += rows) w += Math.max(...l.slice(a, a + rows)) + 3; return Math.max(w - 3, g.wideOf(FAMILY[f.id], 12) * 1.08); };
    const phone = () => { const f = H.KIND_GROUPS.find(x => x.id === st.family) || H.KIND_GROUPS.find(x => x.kinds.includes(q)) || H.KIND_GROUPS[0];
      return h('div', { class: 'h-stack' }, h('div', { class: 'h-families', role: 'group', 'aria-label': msg('harmony-kind-of-chord') }, H.KIND_GROUPS.map(x => button('fam' + x.id, FAMILY[x.id], () => { st.family = x.id; paint(); }, { 'aria-pressed': String(x === f), class: 'pl-b' + (x.kinds.includes(q) ? ' has' : '') }))), h('div', { class: 'h-kinds', role: 'group', 'aria-label': FAMILY[f.id] }, of(f))); };
    return { id: 'kind', name: msg('harmony-kind'), least: 459, want: H.KIND_GROUPS.reduce((n, f) => n + broad(f) + 12, 13), tools: form, cls: 'h-made', side: true,
      /** how many times the families go round in a card W wide */
      lines: (/** @type {number} */ W) => H.KIND_GROUPS.reduce((q, f) => { const w = broad(f) * 1.04 + 12; return q.at + w > W - 12 ? { n: q.n + 1, at: w } : { n: q.n, at: q.at + w }; }, { n: 1, at: 0 }).n,
      body: () => size === 'phone' ? phone() : h('div', { class: 'h-kinds', role: 'group', 'aria-label': msg('harmony-kind-of-chord'), style: { '--rows': rows } }, H.KIND_GROUPS.map(f => h('section', { 'aria-label': FAMILY[f.id] }, h('h4', null, FAMILY[f.id]), h('div', null, of(f))))) };
  };

  // ================================================================= chords that could stand here, each with its reason
  const offered = () => Why.offers(c.list, S(), now() ? i : -1, { turns: c.turns, set: st.does === 'set' && !!now() });
  /** what a press on any chord that is offered does, here and in the pictures */
  const does = () => h('div', { class: 'pl-seg', role: 'group', 'aria-label': msg('harmony-pressing-a-chord') }, [['add', msg('harmony-does-add'), now() ? msg('harmony-adds-after', { chord: name(now()) }) : msg('harmony-adds-it')], now() && ['set', msg('harmony-does-change'), msg('harmony-changes', { chord: name(now()) })], ['hear', msg('harmony-does-hear'), msg('harmony-does-hears-it')]].filter(Boolean)
    .map(([v, short, all]) => button('does-' + v, short, () => { st.does = v; paint(); }, { class: '', 'aria-pressed': String(st.does === v), 'aria-label': all, title: all })));
  /** a chord that could stand here: what it is, what it is for, and why in a few words; the rest of the why where the card has the lines for it */
  const card = (f, j, lines, wide) => {
    const [effect, colour] = EFFECT[f.why.kind], head = W.S88L10n.fromKey(f.why.head, f.why.a), says = W.S88L10n.fromKey(f.why.says, f.why.a), t = f.turn, set = st.does === 'set' && now();
    const all = [says, t && msg('harmony-why-below', { note: t.why.a.bass }) + ' ' + W.S88L10n.fromKey(t.why.says, t.why.a), factsOf(f.why.facts).join(', ')].filter(Boolean);
    const two = lines > 0 && g.wideOf(head, 14) * 1.08 > wide - 24; if (two) lines--; // (the reason is whole before anything is said after it)
    const tried = () => { const l = c.list.slice(), at = now() ? set ? i : i + 1 : 0; l.splice(at, set ? 1 : 0, f.chord); F.hearMove(l, at, at - 1); };
    const card = h('div', { class: 'h-card', style: { '--c': colour } },
      h('button', { type: 'button', class: 'h-take', 'data-k': 'n' + j, title: [head, ...all].join('\n'), onclick: () => take(f.chord) }, h('span', { class: 'h-what' }, h('b', null, f.name), h('i', null, effect)), h('strong', two && { class: 'two' }, head), lines > 0 && h('span', { class: 'h-rest', style: { '--lines': lines } }, all.map(t => h('span', null, t + ' ')))),
      button('try' + j, icon('play', 16), tried, { class: 'pl-b pl-q pl-tool h-try', 'aria-label': msg('harmony-try', { chord: f.name }), title: msg('harmony-try', { chord: f.name }) }));
    // (a finger that rests on it, or the right button, has the whole of the reason, and each thing that can be done with it)
    const put = v => () => { const was = st.does; st.does = v; take(f.chord); st.does = was; paint(); };
    W.S88Hold.rests(card.firstChild, () => menu(card, [{ head: f.name + ' \u00b7 ' + effect }, h('div', { class: 'h-why' }, [head + '.', ...all].map(t => h('p', null, t))),
      { label: now() ? msg('harmony-adds-after', { chord: name(now()) }) : msg('harmony-adds-it'), go: put('add') }, now() && { label: msg('harmony-changes', { chord: name(now()) }), go: put('set') }, { label: msg('harmony-try', { chord: f.name }), go: tried }], { label: f.name }));
    return card;
  };
  const nextMod = l => {
    const LEAST = coarse() ? 60 : 54, WIDE = 192, most = Math.max(1, Math.floor((R.high + 6) / (LEAST + 6))), n = l.length;
    // (as few rows as all of them fit in, so that each card has room for its reason)
    const rows = w => size === 'phone' ? Math.min(most, Math.ceil(n / 2)) : clamp(Math.ceil(n / Math.max(1, Math.floor((w - 24 + 6) / (WIDE + 6)))), 1, most);
    return { id: 'next', name: now() ? msg('harmony-next') : msg('harmony-to-start'), label: st.does === 'set' ? msg('harmony-instead') : msg('harmony-what-next'), least: 408, want: Math.ceil(n / most) * (WIDE + 24) + 18, most: n * 252, grows: 2, side: true, tools: does(), cls: 'h-next',
      body: w => { const r = rows(w), high = (R.high + 6) / r - 6; return h('div', { class: 'h-cards', style: { '--rows': r } }, l.map((f, j) => card(f, j, Math.floor((high - (size === 'phone' ? 72 : 54)) / 18), Math.max(size === 'phone' ? 0 : WIDE, (w - 18) / (size === 'phone' ? 2 : Math.ceil(n / r)) - 6)))); } };
  };

  // ================================================================= the key and the notes
  const VIEWS = [['fits', msg('harmony-chords')], ['circle', msg('harmony-circle')], ['lattice', msg('harmony-lattice')]];
  const keyMod = next => ({ id: 'key', name: msg('harmony-key'), label: VIEWS.find(x => x[0] === seen.key)[1], least: 480, want: 540, most: 780, grows: 1, side: true, cls: 'h-fitting',
    tools: h('div', { class: 'pl-seg', role: 'group', 'aria-label': msg('harmony-view') }, VIEWS.map(([v, t]) => button('view-' + v, t, () => { seen.key = v; paint(); }, { class: '', 'aria-pressed': String(seen.key === v) }))),
    body: w => maps[seen.key](next, w - 24, R.high) });
  const mapMod = (v, next) => ({ id: v, name: VIEWS.find(x => x[0] === v)[1], label: v === 'circle' ? msg('harmony-circle-of-fifths') : v === 'lattice' ? msg('harmony-lattice-of-fifths-and-thirds') : msg('harmony-chords-that-fit'), least: v === 'circle' ? Math.min(R.high, 402) + 24 : R.six + 24, want: v === 'circle' ? Math.min(R.high, 402) + 24 : 420, most: v === 'circle' ? 540 : 900, grows: 1, side: true, cls: { fits: 'h-fitting', circle: 'h-circle', lattice: 'h-net' }[v], body: w => maps[v](next, w - 24, R.high) });
  const notesMod = () => ({ id: 'notes', name: msg('harmony-notes'), label: msg('harmony-notes-about'), least: 420, want: Math.max(420, c.list.length * 90), most: 1200, grows: 1, side: true, cls: 'h-moving',
    body: w => { const starts = F.starts(c.list), wide = Math.max((w - 24) / Math.max(1, c.total), ...c.list.map(x => (g.wideOf(name(x), 12) * 1.08 + 9) / (x.beats || 4)));
      return h('div', { class: 'h-over' }, h('div', { class: 'h-names', 'aria-hidden': 'true', style: { width: c.total * wide + 'px' } }, c.list.map((x, j) => h('b', { class: j === i ? 'on' : '', style: { left: starts[j] * wide + 'px' } }, name(x)))), voices(wide, starts, Math.max(60, R.high - 24))); } });

  // ================================================================= side by side
  const cardOf = (m, w) => h('section', { class: 'rcard h-mod ' + m.cls, 'data-mod': m.id, 'aria-label': m.label || m.title || m.name, style: { width: w + 'px' } },
    h('header', null, h('h3', { title: m.label || m.title || null, tabindex: -1, 'data-k': 'mod-' + m.id }, m.title || m.name), h('div', { class: 'h-tools' }, m.tools)), h('div', { class: 'h-in' + (m.side ? ' h-side' : ''), 'data-side': m.side ? m.id : null }, m.body(w)));
  /** a folded module: its name, read from the foot up, where the module itself will stand */
  const spine = m => button('open-' + m.id, [icon('fwd', 14), h('span', null, m.name)], () => { seen.order = [m.id, ...seen.order.filter(x => x !== m.id)]; paint(); focusOn('mod-' + m.id); }, { class: 'h-spine', 'aria-expanded': 'false', 'aria-label': m.label || m.name, title: m.label || m.name });
  /** Modules in a row. Those asked for last are opened first, while there is room; the rest are names. The chosen
   *  chord stays, and the one asked for last is beside it even where it has less than it would like. What is left over goes to the open ones, until each has what it wants, and then to what can
   *  use more */
  const row = (all, high, W0 = R.wide) => {
    const GAP = 6, SPINE = R.m * 5, open = new Map(), stays = all[0].id === 'chord' && W0 >= all[0].least + R.six + 24 + (all.length - 1) * (SPINE + GAP), rank = m => stays && m.id === 'chord' ? -1 : seen.order.indexOf(m.id);
    const taken = () => all.reduce((n, m) => n + (open.has(m.id) ? open.get(m.id) : SPINE) + GAP, -GAP);
    for (const m of all.slice().sort((a, b) => rank(a) - rank(b))) { const room = W0 - taken() + SPINE, w = Math.min(m.least, room); if (w === m.least || !open.size || open.size === 1 && w >= R.six + 24) open.set(m.id, w); else if (open.size > 1) break; }
    const shown = all.filter(m => open.has(m.id)).sort((a, b) => rank(a) - rank(b));
    for (const to of ['want', 'most']) for (const m of to === 'want' ? shown : shown.slice().sort((a, b) => (b.grows || 0) - (a.grows || 0))) { const left = W0 - taken(), was = open.get(m.id), t = m[to] || m.want; if (left > 0 && t > was) open.set(m.id, Math.min(t, was + left)); }
    const left = W0 - taken(), flex = shown.filter(m => m.grows); if (left > 0) (flex.length ? flex : shown.filter(m => m.id !== 'chord').slice(0, 1)).forEach((m, j, l) => open.set(m.id, open.get(m.id) + left / l.length));
    return h('div', { class: 'h-mods', style: { height: high + 'px' } }, all.map(m => open.has(m.id) ? cardOf(m, Math.floor(open.get(m.id))) : spine(m)));
  };
  const modules = l => {
    const next = l.map(f => f.chord), has = !!now();
    if (size === 'tall') {
      // (the chosen chord with its bass is a column beside the two rows, and stays as it is)
      // (what the chord can be, and what can follow it, have the width beside it and all their rows. The page goes down as far as it needs)
      inside(Math.max(R.left, 660)); const w = chordMod(true).want, side = R.wide - w - 6;
      inside(201); const kinds = has ? 36 + 165 * kindMod().lines(side) : 0, more = 57 + 78 * Math.ceil(l.length / Math.max(1, Math.floor((side - 18) / 198))), b = Math.max(300, R.left - (kinds && kinds + 6) - more - 6), all = (kinds && kinds + 6) + more + 6 + b;
      inside(all); const at = cardOf(chordMod(true), w);
      inside(201); const kind = has && row([kindMod()], kinds, side);
      inside(more); const then = row([nextMod(l)], more, side);
      inside(b); return [h('div', { class: 'h-mods', style: { height: all + 'px' } }, at, h('div', { class: 'h-two' }, kind, then, row([mapMod('circle', next), mapMod('fits', next), mapMod('lattice', next)], b, side)))];
    }
    inside(R.left);
    const whole = size === 'phone' || R.rows >= 6; // (high enough: the bass is with the chord)
    const all = [chordMod(whole), has && kindMod(), has && !whole && bassMod(), nextMod(l), keyMod(next), has && notesMod()].filter(Boolean);
    if (size !== 'phone') return [row(all, R.left)];
    const on = all.find(m => m.id === seen.tab) || all[0], go = m => { seen.tab = m.id; paint(); };
    const tabs = h('div', { class: 'h-tabs', role: 'tablist', 'aria-label': msg('harmony-chords'), onkeydown: e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const m = all[(all.indexOf(on) + d + all.length) % all.length]; go(m); focusOn('open-' + m.id); } },
      all.map(m => h('button', { type: 'button', role: 'tab', 'data-k': 'open-' + m.id, 'aria-selected': String(m === on), tabindex: m === on ? 0 : -1, 'aria-label': m.label || m.name, onclick: () => go(m) }, m.id === 'chord' && has ? msg('harmony-chord') : m.name)));
    return [tabs, h('div', { class: 'h-mods', style: { height: R.left + 'px' } }, cardOf(on, R.wide))];
  };

  // ================================================================= all of it
  const maps = W.S88HarmonyMaps({ g, name, numeral, take, now, list: () => c.list, i: () => i });
  /** the flow alone is drawn again while a hand is on it: it is on the window that the hand is heard. (and a voice that is held under it) */
  const redraw = () => {
    const was = el.querySelector('.h-line'); if (!was) return; const x = was.scrollLeft, l = line(); was.replaceWith(l); l.scrollLeft = x;
    const moving = el.querySelector('.h-moving .h-in'); if (moving) { const at = moving.scrollLeft; moving.replaceChildren(notesMod().body(moving.parentElement.offsetWidth)); moving.scrollLeft = at; }
  };
  /** what goes on at its sides fades there, as the devices do */
  const edges = e => { const go = () => { e.classList.toggle('beyond', e.scrollLeft + e.clientWidth < e.scrollWidth - 4); e.classList.toggle('beyond-l', e.scrollLeft > 4); }; e.addEventListener('scroll', go, { passive: true }); go(); };
  let wide = 0, tall = 0, shown = '';
  const paint = () => {
    look();
    if (st.turned.size && st.after !== JSON.stringify(c.list)) st.turned.clear(); // (marked as they were)
    wide = el.clientWidth; tall = el.clientHeight; lit = -2;
    if (wide < 60 || tall < 60) return; // (not on the page yet, or folded away)
    measure();
    if (!S().progs.length) return el.replaceChildren(F.line(c.k));
    const sides = new Map([...el.querySelectorAll('[data-side]')].map(e => [e.dataset.side, e.scrollLeft])), on = document.activeElement, k = el.contains(on) && on.dataset ? on.dataset.k : '', l = offered(), here = c.p + '.' + i + '.' + (now()?.q || '') + '.' + (now()?.inv || 0);
    if (here !== shown) sides.delete('next'); // (they are others now, the best of them first)
    el.replaceChildren(bar(), line(), ...modules(l));
    trimmed();
    el.querySelectorAll('[data-side]').forEach(e => { e.scrollLeft = sides.get(e.dataset.side) || 0; edges(e); });
    const flow = el.querySelector('.h-line'), same = k && el.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (same) { same.focus({ preventScroll: true }); if (same.type === 'text' && on.type === 'text') same.setSelectionRange(on.selectionStart, on.selectionEnd); }
    // (the chosen chord is in sight when it was chosen somewhere else, and so is its kind)
    const slot = el.querySelector('.h-slot.on'); if (here !== shown && slot) { shown = here; const a = slot.offsetLeft, b = a + slot.offsetWidth; if (a < flow.scrollLeft || b > flow.scrollLeft + flow.clientWidth - 36) flow.scrollLeft = Math.max(0, a - 24);
      const kind = el.querySelector('.h-kinds .on'), box = kind?.closest('.h-side'); if (box) { const x = kind.getBoundingClientRect(), y = box.getBoundingClientRect(); if (x.left < y.left || x.right > y.right - 24) box.scrollLeft += x.left - y.left - 48; } }
  };
  const sizes = new ResizeObserver(() => { if (el.isConnected && !P.dragging && (Math.abs(el.clientWidth - wide) > 1 || Math.abs(el.clientHeight - tall) > 1)) requestAnimationFrame(() => el.isConnected && paint()); });
  sizes.observe(el);
  const close = () => { quiet(); sizes.disconnect(); unloop(); };
  /** the chord that sounds now is lit on its beats. (in the dock nobody says when the editor goes: it sees that it is gone) */
  const beat = () => {
    const j = A.playingChord(c.p); if (j === lit) return;
    lit = j; el.querySelectorAll('.h-slot').forEach(e => e.classList.toggle('now', +e.dataset.i === j));
  };
  const quiet = window.S88Frames.on(el, beat, close);
  return { paint, close };
};
})(/** @type {any} */ (window));
