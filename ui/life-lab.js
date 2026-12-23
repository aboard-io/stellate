// LIFELAB (#/open/lab/life): cells that live by a rule, played round and round as notes, a new picture each time.
// It is a LIFE SUB (ui/os/doc/sub-life.js) without a song: the same rules, settings, pictures and notes, so what is heard
// here is what KEEP AS SUB puts in a pattern, and the note editor's FROM LIFELAB takes it into a box. A tap changes the
// picture that is playing: it goes on from there. Its controls are ui/kit/life.js. Nothing sounds before PLAY GRID.
// Defines window.S88LifeLab: mount(container, host), stop(), current() the life here, runtime.
'use strict';
(function (root) {
const A = root.S88Automata, L = root.S88SubLife;
const KEYS = { 8: 57, 12: 48, 16: 45 }; // (how many rows: the lowest key)
const lab = { life: null, rows: 8, len: 16, gen: 0, count: 0, step: -1, playing: false, auto: true, timer: 0, box: null, tell: null };
const song = () => (root.S88 && root.S88.song) || { key: 0, scale: 'MAJOR', bpm: 120 };
/** the box it would be: as many keys as there are rows */
function box() {
  if (!lab.life) lab.life = { rule: 'B3/S23', keys: 'FIVE', cells: A.shape('gliders', lab.rows, lab.len, 'B3/S23') };
  const u = { type: 'LIFE', s: 0, len: lab.len, lo: KEYS[lab.rows], hi: KEYS[lab.rows], sel: 0, vars: [{ rep: 1, notes: [] }], life: lab.life };
  while (u.hi < 127 && L.grid(song(), false, u).rows < lab.rows) u.hi++;
  return u;
}
function stop() { lab.playing = false; lab.step = -1; clearTimeout(lab.timer); if (lab.tell) lab.tell(); }

function mount(container, host) {
  const K = root.S88LabKit, F = root.S88LifeKit, h = K.h, track = () => host.melodicTrack();
  const frame = () => { const u = box(); return L.run(song(), false, u).run.frame(lab.gen); }, grid = () => L.grid(song(), false, box()), notes = () => L.notesOf(song(), false, box(), lab.gen);
  /** a change from the hand: a new first picture begins again, anything else goes on */
  const change = by => { const l = L.change(lab.life, by); if (!l) return; lab.life = l; if ('cells' in by || by.rule) { lab.gen = 0; lab.count = 0; } tell(); };
  const o = { life: () => L.of(box()), grid, at: () => lab.gen, now: frame, change,
    untouched: () => { const g = grid(), now = JSON.stringify(lab.life.cells); return A.shapesFor(lab.life.rule).some(s => { const c = A.shape(s.id, g.rows, g.cols, lab.life.rule); return !!c && JSON.stringify(c.slice().sort((a, b) => a - b)) === now; }); } };
  const board = F.board({ name: 'Cells: keys by steps. The arrow keys move, Space makes or takes a cell', ground: true,
    look: () => { const u = box(), { l, g } = L.run(song(), false, u), f = frame(); return { life: lab.gen ? { ...l, cells: F.cellsOf(l, f, g.rows, g.cols) } : l, frame: f, rows: g.rows, cols: g.cols, notes: A.notes(f, g.rows, g.cols, l), first: true, now: lab.step < 0 ? -1 : Math.floor(lab.step / g.step), beat: Math.max(1, Math.round(4 / g.step)), label: r => K.noteName(g.keys[r]) }; },
    draw: cells => { const n = lab.count; change({ cells }); lab.count = n; tell(); }, toFirst() {}, hear: r => { if (!lab.playing) host.playNote(track(), grid().keys[r], 220, 96); } });
  const names = h('div.lf-keys', { 'aria-hidden': 'true' }), count = h('span.lab-say');
  const grow = () => { lab.gen++; lab.count++; tell(); };
  const ms = () => 15000 / (song().bpm || 120);
  let due = 0;
  const step = () => {
    if (!board.isConnected) return stop(); if (!lab.playing) return;
    lab.step = (lab.step + 1) % lab.len; if (lab.step === 0 && lab.auto && lab.began) grow(); lab.began = true;
    for (const n of notes()) if (n.s === lab.step) host.playNote(track(), n.n, Math.max(60, n.l * ms() * 0.95), n.v);
    if (!board.busy()) board.draw(); due = Math.max(due + ms(), performance.now() - 60); lab.timer = setTimeout(step, Math.max(0, due - performance.now()));
  };
  const play = K.button('', () => { if (lab.playing) return stop(); lab.playing = true; lab.began = false; due = performance.now(); tell(); step(); }, { main: true });
  const auto = K.button('EVERY TIME ROUND', () => { lab.auto = !lab.auto; tell(); }, { icon: 'loop', pressed: lab.auto, title: 'A new picture each time the grid comes round' });
  const keep = (name, list, subs) => host.commitNotes(name, list, lab.len, { subs, track: track() });
  const size = (label, key, opts) => K.group(label, K.seg(label, opts.map(n => [n, String(n)]), lab[key], n => { lab[key] = n; if (lab.step >= lab.len) lab.step = -1; tell(); }));
  const panels = { rules: F.rules(o), first: F.first(o), how: F.notes(o, false), grows: F.grows(o, false) };
  const full = (name, el) => { const g = K.group(name, el); g.classList.add('full'); return g; };
  let was = '';
  const tell = lab.tell = () => {
    play.set(lab.playing ? 'STOP GRID' : 'PLAY GRID', lab.playing ? 'stop' : 'play', lab.playing); auto.set('EVERY TIME ROUND', 'loop', lab.auto); count.textContent = 'Picture ' + (lab.count + 1);
    const g = grid(), now = g.keys.join(); if (now !== was) { was = now; names.replaceChildren(...g.keys.slice().reverse().map(n => h('span', null, K.noteName(n)))); }
    for (const p of Object.values(panels)) p.set(); if (!board.busy()) board.draw();
  };
  container.replaceChildren(h('div.lab.lf-lab', null,
    K.bar(play, K.button('GROW', grow, { icon: 'right', title: 'The next picture' }), auto, h('span.lab-gap'), count,
      K.button('KEEP AS SUB', () => keep(A.nameOf(lab.life.rule), [], [box()]), { icon: 'sub', title: 'A pattern with a LIFE Sub in it: it goes on growing in the song' }),
      K.button('KEEP NOTES', () => keep(A.nameOf(lab.life.rule), notes(), undefined), { icon: 'noteKeep', title: 'This picture as a pattern of ordinary notes' })),
    h('div.lf-wrap', null, names, board), full('Rule', panels.rules), full('Start from', panels.first),
    h('div.lf-line', null, size('Keys high', 'rows', [8, 12, 16]), size('Steps long', 'len', [16, 32]), panels.grows, panels.how)));
  if (root.ResizeObserver) new ResizeObserver(() => { if (!board.busy()) board.draw(); }).observe(board);
  tell();
}
root.S88LifeLab = { mount, stop, current: () => (lab.life ? { ...L.DEFAULTS, cells: null, ...lab.life } : null), runtime: lab, box };
})(window);
