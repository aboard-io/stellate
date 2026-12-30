// WHAT CAN BE MADE OF A NOTE: the menu of a note, of what is chosen, and of the empty grid (ui/daw-notes.js asks for it with the
// right button, a long press, and the dots beside what is chosen). What there is to do stands on the left, each kind with its sign,
// and its choices beside it, so nothing is more than one step in. While a choice is under the pointer it is tried: its notes are
// seen in the grid as outlines, and heard, and nothing is in the song until it is pressed (S88Doc's trial). Every one is a command
// (ui/os/app/notes.js, note-make.js). Defines window.S88DawNoteMenu.
(function () {
'use strict';
const msg = window.S88L10n.t, M = window.S88, A = window.S88App, C = window.S88C, Doc = window.S88Doc, P = window.S88Plain, { h, icon, menu, choice } = P;
Object.assign(P.ICONS, {
  nmrepeat: { lines: 'M3 9h3v6H3zM9 9h3v6H9zM15 9h3v6h-3zM21 10v4' }, nmarp: { lines: 'M3 18h4v-3H3zM8 14h4v-3H8zM13 10h4V7h-4zM18 6h3V3h-3z' }, nmchord: { lines: 'M5 5h14v3H5zM5 10.500h14v3H5zM5 16h14v3H5z' },
  nmroll: { lines: 'M3 8h18v8H3zM7.500 8v8M12 8v8M16.500 8v8' }, nmstrum: { lines: 'M4 17h16M7 12h13M10 7h10M4 17L10 7' }, nmoctave: { lines: 'M5 17h6v3H5zM5 5h6v3H5zM16 18V6M13 9l3-3 3 3' },
  nmloud: { lines: 'M5 20v-5M10 20V9M15 20V4M20 20v-9' }, nmchance: { lines: 'M5 5h14v14H5zM9 9v.1M15 15v.1M15 9v.1M9 15v.1' }, nmsplit: { lines: 'M3 9h7v6H3zM14 9h7v6h-7zM12 5v14' }, nmjoin: { lines: 'M3 9h18v6H3zM8 5l4 3 4-3' },
  nmslide: { lines: 'M3 15h5v4H3zM16 5h5v4h-5zM8 17c6 0 2-10 8-10' }, nmhuman: { lines: 'M3 8h6v3H3zM11 13h6v3h-6zM17 6h4v3h-4zM5 18h5' }, nmword: { lines: 'M4 6h16M12 6v13M9 19h6' }, nmall: { lines: 'M4 4h3M10 4h4M17 4h3v3M20 10v4M20 17v3h-3M14 20h-4M7 20H4v-3M4 14v-4M4 7V4' },
  nmpaste: { lines: 'M8 5H5v15h14V5h-3M8 3h8v4H8zM8 13h8' }, nmone: { lines: 'M4 9h16v6H4z' },
});
document.head.append(h('style', null, `
.pl-pop.nempop { max-width: min(540px, 96vw); max-height: min(560px, 92vh); padding: 6px }
.nem2 { display: grid; grid-template-columns: 198px 288px; gap: 6px 12px; align-items: start; font-size: 14px } .nem2.one { grid-template-columns: 240px } .nem2 .quick { grid-column: 1 / -1; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; border-bottom: 1px solid var(--pl-line); padding-bottom: 6px }
.pl .nem2 .quick button { display: grid; justify-items: center; gap: 1px; min-height: 48px; padding: 5px 3px; border-radius: 6px; font-size: 12px; font-weight: 600 }
.pl .nem2 button:hover:not(:disabled), .pl .nem2 button:focus-visible { background: #eceeee } .pl .nem2 button.bad { color: #b3260a }
.nem2 .kinds { display: grid } .pl .nem2 .kinds button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 36px; padding: 0 9px; border-radius: 6px; text-align: start } .nem2 .kinds .w { flex: 1; min-width: 0 } .pl .nem2 .kinds button[aria-expanded=true] { background: #dfe5e5; font-weight: 700 }
.nem2 .kinds hr { width: calc(100% - 12px) } .nem2 .ways { display: grid; gap: 9px; padding: 3px 3px 6px } .nem2 .ways h4 { margin: 0; font-size: 15px; font-weight: 700; color: var(--pl-ink) } .nem2 .ways label { display: grid; gap: 3px; font-weight: 600; font-size: 13px; color: var(--pl-soft) }
.nem2 .ways .pl-seg { display: flex } .pl .nem2 .ways .pl-seg button { flex: 1 1 auto; min-height: 32px; padding: 0 6px; font-size: 13px } .nem2 .tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px } .nem2 .tiles.wide { grid-template-columns: repeat(2, minmax(0, 1fr)) }
.pl .nem2 .tiles button { min-height: 36px; padding: 0 6px; border-radius: 6px; background: linear-gradient(#fff, #eceeee); box-shadow: var(--pl-lift); font-weight: 600 } .pl .nem2 .tiles button:hover:not(:disabled), .pl .nem2 .tiles button:focus-visible { background: #1c1e21; color: #fff }
@media (pointer: coarse) { .pl .nem2 .kinds button, .pl .nem2 .tiles button, .pl .nem2 .ways .pl-seg button { min-height: var(--tap) } }
@media (max-width: 600px) { .pl-pop.nempop { max-height: 94vh } .nem2 { grid-template-columns: min(300px, 84vw) } .nem2.in .kinds, .nem2.in .quick, .nem2:not(.in) .ways, .nem2.in .ways h4 { display: none } }
@media (min-width: 601px) { .nem2 .ways .backto { display: none } }`));

/** what the choices are set to: they stay as they were for the next note */
const V = { to: 'NOTE', shape: 'LEVEL', way: 'UP', octaves: 1, seed: 1 };

/** g: the page's helpers. The function it gives opens the menu at a place of the window, for X, the open editor:
 * note: the note it is about, or -1 for the empty grid; s, n: where that is */
window.S88DawNoteMenu = g => (x, place, { note, s, n }) => {
  x.run('sel.set', { idxs: x.sel().slice() }); // (the commands are about this pattern from here)
  const { drum, tr } = x, q = x.beat, on = note >= 0, roll = A.U.roll, many = x.sel().length;
  // ---- a choice that is tried
  let base = null, timers = [], kind = '';
  const quiet = () => { for (const t of timers) clearTimeout(t); timers = []; };
  const off = () => {
    quiet();
    if (!base) return;
    Doc.tried(); roll.sel = base.sel; roll.selKey = base.key; base = null;
    x.preview(null);
  };
  const same = a => [a.n, a.s, a.o || 0, x.drum ? 1 : a.l, a.v, a.r || 1, a.p ?? 100, a.g || 0].join();
  const look = (id, args) => {
    off();
    if (!x.can(id, args)) return;
    base = { sel: roll.sel.slice(), key: roll.selKey };
    const was = x.pat().notes.slice();
    x.run(id, args, null, null, true);
    roll.sel = base.sel; roll.selKey = base.key;
    const now = x.pat().notes, had = new Map(was.map(a => [same(a), a])), made = new Set();
    now.forEach((a, i) => { if (!had.delete(same(a))) made.add(i); });
    // (what goes is seen faintly, under what comes in its place)
    const gone = [...had.values()].filter(a => !now.some(b => b.n === a.n && b.s === a.s && (b.o || 0) === (a.o || 0)));
    x.preview({ notes: now.concat(gone), made, out: new Set(gone.map((_, i) => now.length + i)) });
    if (!g.playing()) hear(now.filter((_, i) => made.has(i)));
  };
  /** what it comes to, once, at the song's speed, and no longer than two bars of it */
  const hear = l => {
    if (!l.length) return;
    const at = a => a.s + (a.o || 0) / 100, first = Math.min(...l.map(at)), ms = 60000 / (M.song.bpm || 120) / q;
    for (const a of l.filter(a => at(a) - first < 8 * q).slice(0, 64)) timers.push(setTimeout(() => g.heard(x.t, a.n, a.v, Math.min(900, (drum ? 1 : a.l) * ms * 0.95)), (at(a) - first) * ms));
  };
  const does = (id, args) => () => { off(); P.closeMenu(); x.run(id, args); g.paint(); };
  /** a button that is one command: tried under the pointer, done by a press */
  const press = (label, id, args = {}, o = {}) => h('button', { type: 'button', role: 'menuitem', class: o.cls || '', disabled: !x.can(id, args), 'data-k': 'nm:' + (o.k || id), onclick: does(id, args),
    ...(o.still ? {} : { onpointerenter: e => { if (e.pointerType !== 'touch') look(id, args); }, onpointerleave: off, onfocus: e => { if (e.currentTarget.matches(':focus-visible')) look(id, args); }, onblur: off }) }, o.sign && icon(o.sign, 18, 1.9), h('span', { class: 'w' }, label), o.key && h('small', null, o.key));

  // ---- the choices of each kind
  const RATES = [['1/4', q], ['1/8', q / 2], ['1/16', q / 4], ['1/8T', q / 3], ['1/16T', q / 6], ['1/32', q / 8]].map(([w, v]) => [w, Math.round(v * 1e4) / 1e4]);
  const rates = (id, args) => h('div', { class: 'tiles', role: 'group', 'aria-label': msg('notes-every') }, RATES.map(([w, every]) => press(/T$/.test(w) ? msg('notes-rate-triplet', { rate: w.slice(0, -1) }) : w, id, { ...args, every }, { k: 'every:' + w })));
  const seg = (label, k, list) => h('label', null, label, choice(label, list, V[k], v => { V[k] = v; if (k === 'way' && v === 'RANDOM') V.seed = 1 + Math.floor(Math.random() * 9999); open(kind); }));
  const until = () => seg(msg('notes-until'), 'to', [!drum && ['NOTE', msg('notes-until-note')], ['BAR', msg('notes-until-bar')], ['PART', msg('notes-until-part')]].filter(Boolean));
  const tiles = (list, wide) => h('div', { class: 'tiles' + (wide ? ' wide' : '') }, list);
  const arp = (id, more) => [seg(msg('notes-arp-way'), 'way', [['UP', '↑'], ['DOWN', '↓'], ['UP DOWN', '↑↓'], ['PLAYED', msg('notes-way-played')], ['RANDOM', msg('notes-way-random')]]),
    seg(msg('notes-octaves'), 'octaves', [1, 2, 3, 4].map(v => [v, String(v)])), until(), rates(id, { way: V.way, octaves: V.octaves, to: V.to, ...(V.way === 'RANDOM' && { seed: V.seed }), ...more })];
  if (drum && V.to === 'NOTE') V.to = 'BAR';
  /** @type {Record<string, string>} */
  const CHORDS = { TRIAD: msg('writing-chords-triad'), SEVENTH: msg('writing-chords-seventh'), SUS: msg('writing-chords-suspended'), OPEN: msg('writing-chords-open'), OCTAVE: msg('writing-chords-octave'), POWER: msg('writing-chords-power') };
  /** @type {[number, string][]} */
  const STRUMS = [[8, 'notes-strum-close-up'], [-8, 'notes-strum-close-down'], [25, 'notes-strum-wide-up'], [-25, 'notes-strum-wide-down']];
  /** @type {[number, string][]} */
  const LOUDS = [[10, 'notes-louder'], [-10, 'notes-softer'], [30, 'notes-much-louder'], [-30, 'notes-much-softer']];
  const here = !drum && A.noteChordAt(s, n, C.ctx(), x.heardAt);
  const per = drum ? 12 : M.perOctave(M.song, x.tr);
  /** kind: [its name, its sign, its choices] */
  const KINDS = on ? {
    repeat: [msg('notes-make-repeat'), 'nmrepeat', () => [until(), seg(msg('notes-loudness'), 'shape', [['LEVEL', msg('notes-shape-level')], ['RISING', msg('notes-shape-rising')], ['FALLING', msg('notes-shape-falling')]]), rates('sel.repeat', { to: V.to, shape: V.shape })]],
    ...(!drum && { arp: [msg('notes-make-arp'), 'nmarp', () => arp('sel.arp')],
      chord: [msg('notes-make-chord'), 'nmchord', () => [tiles(M.CHORDS.filter(c => c !== 'NOTE').map(c => press(CHORDS[c] || g.nice(c), 'sel.chord', { shape: c }, { k: 'chord:' + c })), true)]] }),
    roll: [msg('notes-make-roll'), 'nmroll', () => [tiles([1, 2, 3, 4, 6, 8].map(v => press(v === 1 ? msg('notes-roll-off') : msg('notes-roll-times', { count: v }), 'sel.field', { k: 'r', value: v }, { k: 'roll:' + v })))]],
    ...(!drum && { strum: [msg('notes-make-strum'), 'nmstrum', () => [tiles(STRUMS.map(([by, w]) => press(msg(w), 'sel.strum', { by }, { k: 'strum:' + by })), true)]],
      octave: [msg('notes-make-octave'), 'nmoctave', () => [tiles([press(msg('notes-octave-double-up'), 'sel.copyTo', { ds: 0, dn: per }, { k: 'double:12' }), press(msg('notes-octave-double-down'), 'sel.copyTo', { ds: 0, dn: -per }, { k: 'double:-12' }), press(msg('notes-octave-up'), 'sel.nudge', { dn: per }, { k: 'octave:12' }), press(msg('notes-octave-down'), 'sel.nudge', { dn: -per }, { k: 'octave:-12' })], true)]] }),
    loud: [msg('notes-loudness'), 'nmloud', () => [tiles(LOUDS.map(([by, w]) => press(msg(w), 'sel.louder', { by }, { k: 'louder:' + by })), true)]],
    chance: [msg('notes-chance'), 'nmchance', () => [tiles([100, 90, 75, 50, 25, 10].map(v => press(window.S88Units.percent(v), 'sel.field', { k: 'p', value: v }, { k: 'chance:' + v })))]],
  } : drum ? {} : { arp: [here?.name ? msg('notes-arp-of', { chord: here.name }) : msg('notes-make-arp'), 'nmarp', () => arp('note.arp', { s, n, to: V.to === 'NOTE' ? 'BAR' : V.to })] };
  const quick = (label, id, sign, cls) => press(label, id, {}, { sign, cls, still: true });
  const len = Math.max(0.1, Math.min(g.U.len || q, x.pat().len - s)), write = notes => ({ notes: notes.map(v => ({ s, n: v, l: drum ? 1 : len })) });
  const rest = on ? [!drum && press(msg('notes-split-in-two'), 'sel.split', {}, { sign: 'nmsplit' }), !drum && press(msg('notes-join'), 'sel.join', {}, { sign: 'nmjoin' }), !drum && press(msg('notes-slide-next'), 'sel.slide', {}, { sign: 'nmslide' }),
    press(msg('writing-humanise'), 'sel.humanize', { seed: 1 + Math.floor(Math.random() * 9999), amount: 18 }, { sign: 'nmhuman' }), x.words && press(msg('voice-type-word'), 'words.edit', { i: note }, { sign: 'nmword', still: true })]
    : [press(msg('notes-paste-here'), 'sel.paste', { at: s }, { sign: 'nmpaste', key: '⌘V' }), press(drum ? msg('notes-a-hit') : msg('notes-a-note'), 'note.add', write([n]), { sign: 'nmone', k: 'one' }),
      !drum && tr.mode === 0 && press(msg('notes-a-chord'), 'note.add', write(here.notes), { sign: 'nmchord', k: 'here' })];
  const after = on ? [] : [press(msg('notes-select-all'), 'sel.all', {}, { sign: 'nmall', key: '⌘A', still: true })];
  const rows = Object.entries(KINDS).map(([k, [w, sign]]) => h('button', { type: 'button', role: 'menuitem', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'data-kind': k, 'data-k': 'nm:' + k, onpointerenter: e => { if (e.pointerType === 'touch') return; if (kinds.contains(document.activeElement)) e.currentTarget.focus({ preventScroll: true }); open(k); }, onclick: () => { open(k); ways.querySelector('button:not(.backto)')?.focus(); }, onfocus: e => { if (e.currentTarget.matches(':focus-visible') && innerWidth > 600) open(k); } }, icon(sign, 18, 1.9), h('span', { class: 'w' }, w), icon('fwd', 11)));
  const kinds = h('div', { class: 'kinds' }, on ? rows : rest, on ? h('hr') : rows, on ? rest : after);
  const ways = h('div', { class: 'ways' }), body = h('div', { class: 'nem2' + (rows.length ? '' : ' one') },
    on && h('div', { class: 'quick' }, quick(msg('notes-cut'), 'sel.cut', 'tscissors'), quick(msg('notes-copy'), 'sel.copy', 'copy'), quick(msg('notes-duplicate'), 'sel.duplicate', 'nmjoin'), quick(msg('notes-delete'), 'sel.remove', 'bin', 'bad')),
    kinds, rows.length > 0 && ways);
  function open(k) {
    off(); kind = k;
    const [w, , f] = KINDS[k];
    for (const r of rows) r.setAttribute('aria-expanded', String(r.dataset.kind === k));
    ways.replaceChildren(h('button', { type: 'button', class: 'pl-b backto', onclick: () => { body.classList.remove('in'); rows.find(r => r.dataset.kind === k).focus(); } }, icon('back1', 14), ' ', w), h('h4', null, w), ...f().filter(Boolean));
    if (innerWidth <= 600) body.classList.add('in');
  }
  body.addEventListener('keydown', e => {
    const row = e.target.closest('[data-kind]'), inside = ways.contains(e.target);
    if (row && e.key === 'ArrowRight') { open(row.dataset.kind); ways.querySelector('.tiles button, .pl-seg button')?.focus(); } else if (inside && e.key === 'ArrowLeft' && !e.target.closest('.pl-seg')) rows.find(r => r.dataset.kind === kind)?.focus(); else return;
    e.preventDefault(); e.stopPropagation();
  });
  if (rows.length && innerWidth > 600) open(rows[0].dataset.kind); // (before it is placed: it is as large as it will be)
  P.dragging = true; // (the grid is not made again while it is shown what will be)
  menu({ getBoundingClientRect: () => new DOMRect(place.x, place.y, 0, 0), focus: () => x.focus() }, [body], { label: on ? msg(drum ? 'count-hits' : 'count-notes', { count: many }) : msg('notes-notes'), cls: 'nempop', closed: () => { off(); P.dragging = false; g.paint(); } });
  rows[0]?.focus({ preventScroll: true });
};
})();
