// LIFELAB (#/open/lab/life): cells that live by a rule, played round and round as notes, a new picture each time.
// It is a LIFE SUB (ui/os/doc/sub-life.js) without a pattern: the same rules, settings, pictures and notes, so what is heard
// here is what KEEP AS SUB puts in a pattern, and the note editor's FROM LIFELAB takes it into a box. A tap changes the
// picture that is playing: it goes on from there. What it is set to is the song's (song.labs.life: ui/os/core/lab-life.js, which
// plays it too); the page draws it and runs its commands (ui/os/app/lab-life.js). Its controls are ui/kit/life.js. Nothing sounds
// before PLAY GRID.
// Defines window.S88LifeLab: mount(container, host), stop(), current() the life here, runtime.
'use strict';
(function (root) {
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const A = root.S88Automata, L = root.S88SubLife, Store = root.S88LabStore, P = root.S88LifePlay;
const state = () => Store.state('life'), box = () => P.box(state());
let page = null, opened = false;
const lab = { get life() { return state().life; }, get gen() { return P.gen(); }, get step() { return P.step; }, get playing() { return P.on; }, get auto() { return !!state().auto; } };
const command = id => { const C = root.S88C; return C && C.get(id) ? C : null; };
/** what the player came to is the lab's, where there is no command to say so */
function halt() { if (!P.on) return; const C = command('life.stop'); if (C) { C.exec('life.stop', {}); return; } const gen = P.stop(); if (gen !== state().gen) Store.run('life', 'set', { control: 'picture', value: gen }); }
function stop() { P.changed = null; halt(); if (page) { page.stop(); page = null; } }

function mount(container, host) {
  stop(); opened = true; page = Store.page('life', { moved: () => tell() });
  const K = root.S88LabKit, F = root.S88LifeKit, h = K.h, track = () => host.melodicTrack();
  const frame = () => { const u = box(); return L.run(host.getSong(), false, u).run.frame(P.gen()); }, grid = () => P.grid(state()), notes = () => P.notes(state(), P.gen());
  /** a change from the hand: a new first picture begins again, anything else goes on */
  const change = by => { const l = L.change(P.spare(state().life), by); if (!l) return; const s = page.now(); s.life = P.full(l); if ('cells' in by || by.rule) s.gen = 0; page.push(s); tell(); };
  const o = { life: () => L.of(box()), grid, at: () => P.gen(), now: frame, change,
    untouched: () => { const g = grid(), now = JSON.stringify(state().life.cells); return A.shapesFor(state().life.rule).some(s => { const c = A.shape(s.id, g.rows, g.cols, state().life.rule); return !!c && JSON.stringify(c.slice().sort((a, b) => a - b)) === now; }); } };
  const board = F.board({ name: 'Cells: keys by steps. The arrow keys move, Space makes or takes a cell', ground: true,
    look: () => { const u = box(), { l, g } = L.run(host.getSong(), false, u), f = frame(); return { life: P.gen() ? { ...l, cells: F.cellsOf(l, f, g.rows, g.cols) } : l, frame: f, rows: g.rows, cols: g.cols, notes: A.notes(f, g.rows, g.cols, l), first: true, now: P.step < 0 ? -1 : Math.floor(P.step / g.step), beat: Math.max(1, Math.round(4 / g.step)), label: r => K.noteName(g.keys[r]) }; },
    draw: cells => change({ cells }), toFirst() {}, hear: r => { if (!P.on) host.playNote(track(), grid().keys[r], 220, 96); } });
  const names = h('div.lf-keys', { 'aria-hidden': 'true' }), count = h('span.lab-say');
  const grow = () => { page.run('grow', command('life.grow') ? {} : { from: P.gen() }); tell(); };
  const play = K.button('', () => { if (P.on) halt(); else { const C = command('life.play'); if (C) C.exec('life.play', { t: track() }); else P.start(track()); } tell(); }, { main: true });
  const auto = K.button(msg('life-lab-every-time-round'), () => { page.run('set', { control: 'auto', value: state().auto ? 0 : 1 }); tell(); }, { icon: 'loop', pressed: !!state().auto, title: msg('life-lab-a-new-picture-each-time-the') });
  const keep = (name, list, subs) => host.commitNotes(name, list, state().len, { subs, track: track() });
  const size = (label, key, opts) => K.group(label, K.seg(label, opts.map(n => [n, String(n)]), state()[key], n => { page.run('choose', { control: key, value: String(n) }); tell(); }));
  const panels = { rules: F.rules(o), first: F.first(o), how: F.notes(o, false), grows: F.grows(o, false) };
  const full = (name, el) => { const g = K.group(name, el); g.classList.add('full'); return g; };
  let was = '';
  const tell = P.changed = () => {
    if (!page) return; if (P.on && !board.isConnected) return void setTimeout(stop, 0);
    play.set(P.on ? S88L10n.t('ui-life-lab-stop-grid-notice') : S88L10n.t('ui-life-lab-play-grid-notice'), P.on ? 'stop' : 'play', P.on); auto.set(S88L10n.t('ui-life-lab-every-time-round-notice'), 'loop', !!state().auto); count.textContent = msg('life-lab-picture',{index:P.gen() + 1});
    const g = grid(), now = g.keys.join(); if (now !== was) { was = now; names.replaceChildren(...g.keys.slice().reverse().map(n => h('span', null, K.noteName(n)))); }
    for (const p of Object.values(panels)) p.set(); if (!board.busy()) board.draw();
  };
  container.replaceChildren(h('div.lab.lf-lab', null,
    K.bar(play, K.button(msg('life-lab-grow'), grow, { icon: 'right', title: msg('life-lab-the-next-picture') }), auto, h('span.lab-gap'), count,
      K.button(msg('life-lab-keep-as-sub'), () => keep(A.nameOf(state().life.rule), [], [box()]), { icon: 'sub', title: msg('life-lab-a-pattern-with-a-life-sub') }),
      K.button(msg('life-lab-keep-notes'), () => keep(A.nameOf(state().life.rule), notes(), undefined), { icon: 'noteKeep', title: msg('life-lab-this-picture-as-a-pattern-of') })),
    h('div.lf-wrap', null, names, board), full('Rule', panels.rules), full(S88L10n.t('ui-life-lab-start-from-notice'), panels.first),
    h('div.lf-line', null, size(S88L10n.t('ui-life-lab-keys-high-label'), 'rows', [8, 12, 16]), size(S88L10n.t('ui-life-lab-steps-long-label'), 'len', [16, 32]), panels.grows, panels.how)));
  if (root.ResizeObserver) new ResizeObserver(() => { if (!board.busy()) board.draw(); }).observe(board);
  tell();
}
root.S88LifeLab = { mount, stop, current: () => (opened || Store.raw('life') ? { ...state().life } : null), runtime: lab, box };
})(window);
