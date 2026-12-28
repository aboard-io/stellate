// CHORDS: the one editor for them. It is a room of its own (room:harmony) and the Chords tab at the foot of the song, the same thing in
// both, laid out by the room it is given: 'tall' in a window, 'low' in the dock, 'phone' on a phone. From the top: what is done with all
// the chords; the chords along time, with a line to where each note goes; then what the chosen chord does and what it is, beside the
// chords that could stand after it, each with its reason; then the pictures (ui/room-harmony-maps.js) and who follows. Why a chord
// follows another is S88ChordWhy's to say, and the hands and keys on the chords are S88ChordFlow's, as in the row over the song.
// Every change is a chord.*, prog.* or track.follow command. Fills S88Rooms.made.harmony.
(function (W) {
'use strict';
const msg = W.S88L10n.t, listed = W.S88L10n.list;
const M = W.S88, A = W.S88App, O = W.S88Ops, H = W.S88Chords, P = W.S88Plain, Why = W.S88ChordWhy, { h, icon, choice, menu } = P;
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
const FOLLOW = W.S88L10n.table(() => ([msg('harmony-follow-as-written'), msg('harmony-follow-in-the-scale'), msg('harmony-follow-by-semitones'), msg('harmony-follow-chord-notes')]));
/** what a chord is offered for, and the colour of that */
const EFFECT = W.S88L10n.table(() => ({
  home: [msg('harmony-effect-home'), '#27855a'], away: [msg('harmony-effect-away'), '#3566bf'], tension: [msg('harmony-effect-tension'), '#a93a38'],
  surprise: [msg('harmony-effect-surprise'), '#7350bd'], colour: [msg('harmony-effect-colour'), '#8a5a06']
}));
const coarse = () => matchMedia('(pointer: coarse)').matches;
const button = (k, words, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, onclick: go, ...o }, words);
const select = (label, k, items, at, set, cls = '') => h('select', { class: 'pl-pick ' + cls, 'aria-label': label, title: label, 'data-k': k, onchange: e => set(e.currentTarget.value) },
  items.map(([v, t]) => h('option', { value: v, selected: String(v) === String(at) }, t)));

W.S88Rooms.made.harmony = async (el, g) => {
  await W.S88Rooms.need('room-harmony.css');
  const F = W.S88ChordFlow(g), act = g.act, st = { does: 'add', notes: null, turned: new Set(), told: '' };
  let tick = 0, lit = -2, size = '';
  /** where we are, read again for every picture: the part's chords, and the one that is chosen */
  let c = F.of(), i = F.at(c);
  const look = () => { c = F.of(); i = F.at(c); return c; }, now = () => c.list[i], name = F.name;
  const numeral = ch => { const d = String(ch.deg || H.chordAt(H.place(ch, S()), S()).deg), q = ch.q || (/^[b#]?[iv]/.test(d) ? 'MIN' : 'MAJ'), f = H.family(q), small = f.minor || f.dim;
    return d.replace(/[ivIV]+/, x => small ? x.toLowerCase() : x.toUpperCase()) + (f.dim ? '\u00b0' : ''); };
  const lasts = n => { const bar = F.barLong(); return n % bar ? msg('count-beats', { count: n }) : msg('count-bars', { count: n / bar }); };

  // ================================================================= what a press on a chord does, wherever it is offered
  const take = ch => {
    if (st.does === 'hear') { const l = c.list.slice(); l.splice(i + 1, 0, { ...ch, beats: 4 }); return F.hearMove(l, now() ? i + 1 : 0, now() ? i : -1); }
    if (st.does === 'add' || !now()) return F.add(c.k, i, ch);
    const was = now(), put = { deg: ch.deg, q: ch.q, inv: ch.inv || 0, beats: was.beats };
    if (was.addBass) put.addBass = 1; if (was.pedal) put.pedal = was.pedal;
    act('prog.chords', { p: c.p, chords: c.list.map((x, j) => j === i ? put : x) }); look(); F.hearMove(c.list, i, i ? i - 1 : -1);
  };

  // ================================================================= what is done with all of them
  const looping = () => A.chordLoop.on() && A.chordLoop.p() === c.p;
  const loop = () => { if (g.playing()) g.play(); act('prog.loop', { p: c.p }); g.paint(); };
  /** every chord turned so that the bass goes by the smallest steps, and what that changed */
  const smooth = () => {
    const was = c.list, far = l => Why.voiced(l, S()).map(v => v.notes[0]).reduce((a, n, j, all) => j ? a + Math.abs(n - all[j - 1]) : 0, 0), before = far(was);
    act('prog.smooth', { p: c.p }); look();
    st.turned = new Set(c.list.map((x, j) => (x.inv || 0) !== (was[j].inv || 0) ? j : -1).filter(j => j >= 0));
    st.told = st.turned.size ? msg('harmony-smoothed', { count: st.turned.size, chords: listed([...st.turned].map(j => name(c.list[j]))), before, now: far(c.list) }) : msg('harmony-smooth-already');
    st.after = JSON.stringify(c.list);
    paint();
  };
  const progressions = e => { const sets = A.chordSets(S()).filter(x => x.seqs.length);
    menu(e.currentTarget, sets.flatMap(x => [{ head: g.nice(x.name) }, ...x.seqs.slice(0, 24).map(q => ({ label: g.nice(q.name), note: q.chords.slice(0, 5).map(numeral).join(' ') + (q.chords.length > 5 ? '\u2026' : ''),
      go: () => { Object.assign(F.chosen, { p: c.p, sel: 0 }); act('prog.chords', { p: c.p, chords: O.clone(q.chords) }); F.hear(F.of(), 0); } }))]), { label: msg('harmony-known-progressions') }); };
  const parts = () => { const n = {}; return S().sections.map((_, k) => { const t = g.secName(k); n[t] = (n[t] || 0) + 1; return [k, t + (n[t] > 1 ? ' ' + n[t] : '')]; }); };
  const partIn = () => select(msg('harmony-part'), 'h-part', parts(), g.U.k, v => { g.U.k = +v; A.U.arrange.at = +v; A.chordLoop.stop(); st.told = ''; Object.assign(F.chosen, { p: F.of().p, sel: 0 }); g.paint(); });
  const keyIn = () => select(msg('harmony-key'), 'h-key', M.NOTE_NAMES.map((t, j) => [j, t]), S().key || 0, v => act('song.modulate', { key: +v, scale: S().scale }));
  const scaleIn = () => button('h-scale', W.S88ScalePick.name(), e => W.S88ScalePick.open(e.currentTarget), { 'aria-label': msg('app-scale') + ': ' + W.S88ScalePick.name(), 'aria-haspopup': 'dialog' });
  /** what is wanted less often. On a phone the key is there too, and what a wider bar has room for */
  const more = e => menu(e.currentTarget, [
    { label: W.S88C.labelOf('prog.find', {}), off: !W.S88C.when('prog.find', {}), go: () => act('prog.find', {}) },
    ...(size === 'phone' ? [h('div', { class: 'h-in-menu' }, keyIn(), scaleIn()), { label: msg('harmony-smooth-voices'), off: c.list.length < 2, go: smooth }, { label: msg('harmony-notes'), on: seen(), go: notes }, { label: msg('harmony-known-progressions'), note: '\u2026', go: () => progressions({ currentTarget: el.querySelector('[data-k=h-more]') }) }, '-'] : []),
    ...(g.enter ? [size !== 'tall' && { label: msg('harmony-fill-the-window'), go: () => g.enter('room:harmony') }, { label: msg('rooms-tuning'), go: () => g.enter('room:tuning') }, { label: msg('theory-title'), go: () => g.enter('room:theory') }] : [])], { label: msg('harmony-more') });
  const seen = () => st.notes ?? size === 'tall', notes = () => { st.notes = !seen(); paint(); };
  const bar = () => {
    const wide = size !== 'phone', none = !c.list.length;
    return h('div', { class: 'rbar h-bar' }, partIn(), wide && [keyIn(), scaleIn()],
      button('h-loop', [icon(looping() ? 'close' : 'loop', 16), looping() ? msg('harmony-stop') : msg('harmony-hear-them-round')], loop, { 'aria-pressed': String(looping()), disabled: none }),
      wide && [button('h-smooth', msg('harmony-smooth-voices'), smooth, { disabled: c.list.length < 2, title: msg('harmony-smooth-about') }), button('h-notes', msg('harmony-notes'), notes, { 'aria-pressed': String(seen()), title: msg('harmony-notes-about') }),
        h('span', { class: 'sp' }), button('known', [msg('harmony-known-progressions'), icon('down', 14)], progressions, { class: 'pl-b pl-q', 'aria-haspopup': 'menu' })],
      button('h-more', icon('more', 18), more, { class: 'pl-b pl-q pl-tool', 'aria-label': msg('harmony-more'), title: msg('harmony-more'), 'aria-haspopup': 'menu' }));
  };

  // ================================================================= the chords along time
  const HIGH = 156; // the height of the notes under them
  const focusOn = (k, scroll) => requestAnimationFrame(() => requestAnimationFrame(() => { const e = el.querySelector(`[data-k="${k}"]`); if (e) { e.focus({ preventScroll: true }); if (scroll) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }));
  /** The width of a beat: the part as wide as there is room, or wider, until every name is whole and a finger can hold every chord */
  const beatWide = () => {
    // (under a finger an inversion is noted in two lines: a chord has room for the longer word from the start, so that turning it moves nothing)
    const longest = Math.max(...['root', 'first', 'second', 'third'].flatMap(t => msg('harmony-turn-' + t).split(' ')).map(t => g.wideOf(t, 14))) * 1.08;
    const grip = coarse() ? 78 : 39, need = Math.max(...c.list.map(x => (Math.max(g.wideOf(name(x), 18) * 1.08, coarse() ? longest : 0) + 18 + grip) / (x.beats || 4)), 1), room = el.clientWidth - (size === 'phone' ? 24 : 36) - 24 - (coarse() ? 51 : 42);
    return Math.max(room / Math.max(1, c.total), need);
  };
  const line = () => {
    const wide = beatWide(), starts = F.starts(c.list), end = Math.min(c.total, c.room), row = h('div', { class: 'h-row', role: 'group', 'aria-label': msg('harmony-chords-along-the-part') });
    const view = { wide: () => wide, beat: x => { const r = el.querySelector('.h-row').getBoundingClientRect(); return (x - r.left) / wide; }, redraw: () => { look(); redraw(); } };
    c.list.forEach((x, j) => row.append(block(x, j, starts[j], wide, view)));
    // (what comes after the end of the part is written, and not heard)
    if (c.total > c.room) row.append(h('div', { class: 'h-past', style: { left: end * wide + 'px', width: (c.total - end) * wide + 'px' }, 'aria-hidden': 'true' }));
    row.append(button('h-add', icon('plus', 18), e => F.adding(e.currentTarget, c.k, c.list.length - 1), { class: 'h-add', style: { left: c.total * wide + 3 + 'px' }, 'aria-label': msg('chords-add'), title: msg('chords-add') }));
    return h('div', { class: 'h-line' }, h('div', { class: 'h-time', style: { width: c.total * wide + (coarse() ? 51 : 42) + 'px' } }, row, seen() && c.list.length > 0 && voices(wide, starts)));
  };
  const block = (x, j, start, wide, view) => {
    const w = (x.beats || 4) * wide - 3, on = j === i, t = F.turnOf(c, j), long = lasts(x.beats || 4), hold = { far: false };
    const inside = w - 24 - (coarse() ? on ? 66 : 18 : on ? 33 : 6), fits = (s, px) => g.wideOf(s, px) * 1.08 <= inside, [under, px] = (t ? [[t.brief, 14], [t.brief, 12], [t.short, 14]] : [[numeral(x), 14]]).find(([s, px]) => fits(s, px)) || [t && coarse() ? t.short : '', 14];
    const says = msg('harmony-beats', { chord: name(x), numeral: numeral(x), count: x.beats || 4 }) + (t ? '. ' + t.brief : '');
    const main = h('button', { type: 'button', class: 'h-ch', 'data-k': 'ch' + j, 'aria-pressed': String(on), 'aria-label': says, title: msg('harmony-chord-hands'), onclick: () => { if (!hold.far) F.pick(c.k, j); } },
      h('span', null, h('b', null, name(x)), g.wideOf(name(x), 18) * 1.08 + 12 + g.wideOf(long, 12) <= inside && h('i', null, long)), under && h('small', { style: { 'font-size': px + 'px' } }, under));
    // (the hand's own flag is read by the press that comes after it)
    W.S88Hold.over(main, ev => { hold.far = false; const was = F.body(ev, c.k, j, view); Object.defineProperty(hold, 'far', { configurable: true, get: () => was.far, set() {} }); });
    W.S88Hold.rests(main, () => F.actions(main, c.k, j));
    main.addEventListener('keydown', ev => F.keys(ev, c.k, j, { focus: to => focusOn('ch' + to, true) }));
    const edge = h('span', { class: 'h-edge', role: 'slider', tabindex: on ? 0 : -1, 'data-k': 'edge' + j, 'aria-label': msg('harmony-length-of', { name: name(x) }), title: msg('harmony-edge'), 'aria-valuemin': 1, 'aria-valuemax': 64, 'aria-valuenow': x.beats || 4, 'aria-valuetext': msg('harmony-how-many-beats', { count: x.beats || 4 }) });
    W.S88Hold.over(edge, ev => { ev.preventDefault(); F.edge(ev, c.k, j, view); });
    edge.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); F.beats(c.k, j, (x.beats || 4) + d, 'len' + j); } });
    const turn = d => { const can = W.S88C.when('chord.invert', { p: c.p, i: j, d }), label = d > 0 ? msg('chords-turn-up') : msg('chords-turn-down'); return button(S88L10n.t('ui-room-harmony-value-yes-up-no-dn-j-label', { value: (d > 0) ? 'yes' : 'no', j: String(j) }), icon(d > 0 ? 'up' : 'down', 16), () => { F.turn(c.k, j, d); }, { class: '', disabled: !can, 'aria-label': label, title: label }); };
    return h('div', { class: 'h-slot' + (on ? ' on' : '') + (st.turned.has(j) ? ' turned' : '') + (start >= c.room ? ' past' : ''), 'data-i': j, style: { left: start * wide + 'px', width: w + 'px' } }, main, on && h('span', { class: 'h-turns' }, turn(1), turn(-1)), edge);
  };
  /** every note of each chord, on the same beats, with a line to where it goes in the next. The notes of a chord can be moved one at a time */
  const voices = (wide, starts) => {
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
  /** under the chords: how they lie in the part, whose they are too, and what was done to all of them */
  const foot = () => {
    const part = g.secName(c.k), lost = c.total - c.room, times = c.room / Math.max(1, c.total), whole = Math.abs(times - Math.round(times)) < 0.01;
    const lies = !c.list.length ? '' : lost > 0 ? msg('harmony-past-the-end', { part, bars: lasts(c.room), lost: msg('count-beats', { count: lost }) }) : times > 1.01 ? msg('harmony-goes-round', { long: lasts(c.total), part, whole: whole ? 'yes' : 'no', times: Math.floor(times + 0.01) }) : msg('harmony-fits', { long: lasts(c.total), part });
    return h('div', { class: 'h-foot' }, h('p', { class: lost > 0 ? 'late' : '', role: lost > 0 ? 'status' : null }, lies), st.told && h('p', { class: 'told', role: 'status' }, st.told),
      c.shares.length > 1 && h('p', null, msg('harmony-shared', { count: c.shares.length, parts: listed([...new Set(c.shares.map(g.secName))]) }), ' ', button('own', msg('harmony-different-chords-for', { part }), () => F.own(c.k), { class: 'pl-b pl-q' })));
  };

  // ================================================================= the chord that is chosen
  /** the notes that stay, those that move and how far, and what the bass does */
  const farOf = by => msg('harmony-far', { by: Math.abs(by) });
  const factsOf = f => { if (!f) return null; const once = l => [...new Set(l)], stay = once(f.stay), moves = f.moves.filter((m, j, all) => all.findIndex(x => x.from === m.from && x.to === m.to) === j).slice(0, 3);
    return h('span', { class: 'h-facts' }, [stay.length && msg('harmony-stay', { count: stay.length, notes: listed(stay) }), ...moves.map(m => msg('harmony-moves', { from: m.from, to: m.to, way: m.by > 0 ? 'up' : 'down', far: farOf(m.by) })),
      f.come.length && !moves.length && msg('harmony-enters', { count: once(f.come).length, notes: listed(once(f.come)) }), msg('harmony-bass-goes', { from: f.bass.from, to: f.bass.to, way: f.bass.by > 0 ? 'up' : f.bass.by < 0 ? 'down' : 'stays', far: farOf(f.bass.by) })].filter(Boolean).map(t => h('span', null, t))); };
  /** the sounds of this part that play as written whatever the chord. (A pattern that reads the chords by itself follows them) */
  const still = () => { const q = S(), scene = q.scenes.find(x => x.id === q.sections[c.k]?.scene) || q.scenes[0];
    return A.unfollowing(q).filter(t => { const p = q.tracks[t].patterns?.[scene?.pats[t]]; return p?.notes.length && !(p.mangles || []).some(m => m.on !== 0 && /^(FOLLOW|PROGRESSION|THEME)$/.test(m.type)); }); };
  const follow = key => button(key, msg('harmony-make-every-sound-follow'), () => act('follow.adopt', {}));
  /** its inversions, from the lowest upwards, and what the chosen one does there */
  const lowest = ch => {
    const all = Why.inversions(c.list, S(), i, c), on = all.find(v => v.on), best = all.find(v => v.best), under = Why.under(c.list, S(), i), V = H.voiced(c.list, S())[i];
    return [h('h4', null, msg('harmony-lowest-note')), h('div', { class: 'h-lows', role: 'group', 'aria-label': msg('harmony-inversion'), style: { '--n': all.length } }, all.map(v =>
      button('inv' + v.inv, [h('b', null, v.name), h('small', null, msg('harmony-turn-' + v.turn)), v.best && all.length > 1 && h('i', null, msg('harmony-leads-best'))], () => { act('prog.chords', { p: c.p, chords: c.list.map((x, j) => j === i ? v.chord : x) }); F.hear(F.of(), i); }, { 'aria-pressed': String(v.on), title: msg(v.why.head, v.why.a) + '. ' + msg(v.why.says, v.why.a) }))),
    under ? h('p', null, msg('harmony-held-under', { note: under.note, how: under.how })) : on ? h('p', null, h('b', null, msg('harmony-now-is', { chord: on.name })), ' ', msg(on.why.says, on.why.a)) : h('p', null, msg(ch.voicing ? 'harmony-own-notes' : 'harmony-own-bass', { note: M.octave(S())?.name(V.tones[0], false) ?? Why.members(ch, S()).find(k => k.pc === V.tones[0] % 12)?.name ?? ch.bass ?? '' })),
    best && on && best !== on && !under && h('p', null, h('b', null, msg('harmony-best-is', { chord: best.name })), ' ', msg(best.why.says, best.why.a)),
    // (what follows plays the lowest note; what does not is named, only when there is such a note to play)
    (V.notes[0] - H.voicingRoot(ch, S())) % M.perOctave(S()) !== 0 && still().length > 0 && h('div', { class: 'h-still' }, h('p', null, msg('harmony-as-written', { count: still().length, names: listed(still().map(t => g.nice(S().tracks[t].name))) })), follow('still'))];
  };
  const hand = () => {
    const ch = now(); if (!ch) return null;
    const w = Why.at(c.list, S(), i, c), n = ch.beats || 4, more1 = d => button(d > 0 ? 'longer' : 'shorter', icon(d > 0 ? 'plus' : 'minus', 16), () => F.beats(c.k, i, n + d), { class: 'pl-b pl-tool', disabled: n + d < 1, 'aria-label': d > 0 ? msg('chords-longer') : msg('chords-shorter'), title: d > 0 ? msg('chords-longer') : msg('chords-shorter') });
    return h('section', { class: 'rcard h-hand', 'aria-label': msg('harmony-this-chord') },
      h('div', { class: 'h-top' }, h('h3', null, name(ch), h('small', null, Why.members(ch, S()).map(k => k.name).join(' '))), P.tools({ id: 'chord', name: name(ch), earlier: () => F.move(c.k, i, i - 1), later: () => F.move(c.k, i, i + 1), first: !i, last: i === c.list.length - 1, copy: () => F.copy(c.k, i), remove: () => F.remove(c.k, i) })),
      w && h('p', { class: 'h-does' }, h('b', null, msg(w.head, w.a) + '. '), msg(w.says, w.a)), w && factsOf(w.facts),
      h('div', { class: 'h-long' }, more1(-1), P.range({ id: 'long', label: msg('harmony-length'), value: n, min: 1, max: Math.max(16, n), step: 1, def: 4, color: '#7350bd', format: lasts, set: (v, id) => { F.beats(c.k, i, v, id); look(); redraw(); }, done: () => g.paint() }), more1(1)),
      lowest(ch));
  };
  /** the kinds of chord by family, and a field for any other: 7b9#11, or its notes, 0 4 7 10 */
  const kinds = (ch, p) => {
    const q = String(ch.q || 'MAJ'), own = !H.KIND_GROUPS.some(f => f.kinds.includes(q)), put = v => act('chord.kind', { p, i, q: v }), notes = k => M.chordTones(k).join(' ');
    const says = h('p', { class: 'h-says', role: 'status' }), field = h('input', { class: 'pl-in', type: 'text', 'data-k': 'kind-text', value: own ? H.suffix(q) : '', placeholder: S88L10n.t('ui-room-harmony-7b9-11-placeholder'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': msg('harmony-any-kind') });
    return h('div', { class: 'h-kinds', role: 'group', 'aria-label': msg('harmony-kind') },
      H.KIND_GROUPS.map(f => h('section', null, h('h4', null, FAMILY[f.id]), h('div', null, f.kinds.map(k => button('q' + k, KIND_NAME(k), () => put(notes(k)), { class: 'pl-b' + (q === k ? ' on' : ' pl-q'), 'aria-pressed': String(q === k) }))))),
      h('form', { class: 'h-any', onsubmit: e => { e.preventDefault(); const v = field.value.trim(), why = W.S88C.whyNot('chord.kind', { p, i, q: v }); if (why) says.textContent = why; else put(v); } }, h('label', null, msg('harmony-any-kind'), field), h('button', { class: 'pl-b' }, msg('scale-use')), says));
  };
  /** what it is made of: its kind, and what lies under it */
  const made = () => {
    const ch = now(); if (!ch) return null;
    const p = c.p, set = (cmd, o) => act(cmd, { p, i, ...o }), names = H.rootChoices(S()).map(q => [q.value, q.label]), run = H.pedalRuns(c.list)[i];
    return h('section', { class: 'rcard h-made', 'aria-label': msg('harmony-kind-of-chord') }, h('h3', null, msg('harmony-kind-of-chord')), kinds(ch, p),
      h('div', { class: 'h-low' }, h('label', null, msg('harmony-another-bass'), select(msg('harmony-bass-note'), 'bass', [[-1, msg('harmony-as-it-is')]].concat(names), ch.bass ? H.rootPlace(ch.bass, S()) : -1, v => set('chord.bass', { value: +v }))),
        h('label', null, msg('harmony-held-under-the-rest'), select(msg('harmony-held-bass'), 'pedal', [['', msg('harmony-none')]].concat(names), run ? H.rootPlace(run, S()) : '', v => set('chord.pedal', v === '' ? { note: null } : { note: +v, span: c.list.length - i })))),
      h('div', { class: 'h-acts' }, button('low', msg('harmony-root-below'), () => set('chord.addBass', {}), { 'aria-pressed': String(!!ch.addBass) }), ch.voicing && button('auto', msg('harmony-place-for-me'), () => set('chord.voicing', { notes: null }))));
  };

  // ================================================================= chords that could stand here, each with its reason
  const offered = () => Why.offers(c.list, S(), now() ? i : -1, { turns: c.turns, set: st.does === 'set' && !!now() });
  const does = () => choice(msg('harmony-pressing-a-chord'), [['add', now() ? msg('harmony-adds-after', { chord: name(now()) }) : msg('harmony-adds-it')], now() && ['set', msg('harmony-changes', { chord: name(now()) })], ['hear', msg('harmony-does-hears-it')]].filter(Boolean), st.does, v => { st.does = v; paint(); });
  const card = (f, j) => {
    const [effect, colour] = EFFECT[f.why.kind], head = msg(f.why.head, f.why.a), says = msg(f.why.says, f.why.a), t = f.turn, set = st.does === 'set' && now();
    const tried = () => { const l = c.list.slice(), at = now() ? set ? i : i + 1 : 0; l.splice(at, set ? 1 : 0, f.chord); F.hearMove(l, at, at - 1); };
    return h('div', { class: 'h-card', style: { '--c': colour } },
      h('button', { type: 'button', class: 'h-take', 'data-k': 'n' + j, onclick: () => take(f.chord) }, h('span', { class: 'h-what' }, h('b', null, f.name), h('i', null, effect)), h('strong', null, head), h('span', null, says),
        t && h('span', null, h('b', null, msg('harmony-why-below', { note: t.why.a.bass }) + ' '), msg(t.why.says, t.why.a)), factsOf(f.why.facts)),
      button('try' + j, icon('play', 16), tried, { class: 'pl-b pl-q pl-tool h-try', 'aria-label': msg('harmony-try', { chord: f.name }), title: msg('harmony-try', { chord: f.name }) }));
  };
  const nextOnes = l => h('section', { class: 'rcard h-next', 'aria-label': msg('harmony-what-next') }, h('div', { class: 'h-top' }, h('h3', null, !now() ? msg('harmony-to-start') : st.does === 'set' ? msg('harmony-instead') : msg('harmony-what-next')), does()), h('div', { class: 'h-cards' }, l.map(card)));

  const followers = () => { const q = S(), off = A.unfollowing(q);
    return h('section', { class: 'rcard h-who', 'aria-label': msg('harmony-how-each-sound-follows') }, h('h3', null, msg('harmony-how-each-sound-follows')), h('div', { class: 'h-sounds' }, q.tracks.map((t, j) => t.mode === 3 || t.mode === 4 ? null : h('label', { style: { '--c': g.color(j) } }, h('b', null, g.nice(t.name)),
      select(msg('harmony-how-follows-the-chords', { name: g.nice(t.name) }), 'fo' + j, FOLLOW.map((x, v) => [v, x]), Math.max(0, A.FOLLOWS.indexOf(t.follow || 'DEGREE')), v => { if (+v === 1 && t.follow === 'OFF') act('follow.adopt', { t: j }); else act('track.follow', { t: j, value: +v }); }))),
    off.length > 0 && follow('all'))); };

  // ================================================================= all of it
  const maps = W.S88HarmonyMaps({ g, name, numeral, take, now, list: () => c.list, i: () => i });
  const sizeNow = () => el.clientWidth <= 640 ? 'phone' : el.clientHeight < 480 ? 'low' : 'tall';
  /** the flow alone is drawn again while a hand is on it: it is on the window that the hand is heard */
  const redraw = () => { const was = el.querySelector('.h-line'); if (!was) return; const x = was.scrollLeft, l = line(); was.replaceWith(l); l.scrollLeft = x; el.querySelector('.h-foot')?.replaceWith(foot()); };
  let wide = 0, shown = '';
  const paint = () => {
    look(); size = sizeNow();
    if (st.told && st.after !== JSON.stringify(c.list)) { st.told = ''; st.turned.clear(); } // (said of the chords as they were)
    wide = el.clientWidth; lit = -2;
    for (const q of ['phone', 'low', 'tall']) el.classList.toggle(q, q === size);
    if (!S().progs.length) return el.replaceChildren(h('div', { class: 'h-head' }, F.line(c.k)));
    const was = el.querySelector('.h-line'), x = was ? was.scrollLeft : 0, top = el.scrollTop, on = document.activeElement, k = el.contains(on) && on.dataset ? on.dataset.k : '', l = offered();
    el.replaceChildren(h('div', { class: 'h-head' }, bar(), F.line(c.k), line()), foot(), h('div', { class: 'h-main' + (now() ? '' : ' none') }, now() && h('div', { class: 'h-side' }, hand(), made()), h('div', { class: 'h-side' }, nextOnes(l), maps.fitting())), maps.views(l.map(f => f.chord)), followers());
    const flow = el.querySelector('.h-line'); flow.scrollLeft = x; el.scrollTop = top;
    const same = k && el.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (same) { same.focus({ preventScroll: true }); if (same.type === 'text' && on.type === 'text') same.setSelectionRange(on.selectionStart, on.selectionEnd); }
    // (the chosen chord is in sight when it was chosen somewhere else)
    const here = c.p + '.' + i, slot = el.querySelector('.h-slot.on'); if (here !== shown && slot) { shown = here; const a = slot.offsetLeft, b = a + slot.offsetWidth; if (a < flow.scrollLeft || b > flow.scrollLeft + flow.clientWidth - 24) flow.scrollLeft = Math.max(0, a - 24); }
  };
  const sizes = new ResizeObserver(() => { if (el.isConnected && !P.dragging && (sizeNow() !== size || Math.abs(el.clientWidth - wide) > 1)) requestAnimationFrame(() => el.isConnected && paint()); });
  sizes.observe(el);
  const close = () => { cancelAnimationFrame(tick); sizes.disconnect(); A.chordLoop.stop(); };
  /** the chord that sounds now is lit on its beats. (in the dock nobody says when the editor goes: it sees that it is gone) */
  const beat = () => {
    if (!el.isConnected) return close();
    tick = requestAnimationFrame(beat);
    const j = A.playingChord(c.p); if (j === lit) return;
    lit = j; el.querySelectorAll('.h-slot').forEach(e => e.classList.toggle('now', +e.dataset.i === j));
  };
  beat();
  return { paint, close };
};
})(/** @type {any} */ (window));
