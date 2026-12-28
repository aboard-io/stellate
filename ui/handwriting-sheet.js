// The Sheet of the Handwriting room (docs/HANDWRITING.md): whole tracks and drum lines, drawn in coloured chalk on lines that know the
// harmony. A chalk is a track. What a mark is as notes is ui/os/doc/chalk.js, what the lines are ui/os/doc/lock.js, and every change goes
// through the commands of ui/os/app/chalk.js. This file is the paper, the tray and the hand. The picture is ui/handwriting-art.js.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
let page = null;
function stop() {
  if (!page) return;
  const old = page;
  page = null;
  old.dispose();
  root.S88Plain.closeMenu();
}

function mount(el, host, seg) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88App: A, S88C: C, S88Ops: O, S88Edits: E, S88Chalk: K, S88Lock: L, S88Cells: Cells, S88Plain: P, S88HandArt: art, S88LockPick: Pick } = root;
  const { h } = P, calm = root.matchMedia('(prefers-reduced-motion: reduce)'), coarse = root.matchMedia('(pointer: coarse)');
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), mix = (a, b, f) => a + (b - a) * f;
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };

  // ================================================================ the chalk in hand: a track, or one that is made when it first draws
  let paperKind = 0, tool = 0, hand = null, sel = [], recent = [];
  const playable = t => { const tr = M.song.tracks[t]; return !!tr && tr.mode !== 4; };
  const drawn = () => K.drawn(M.song).filter(playable);
  /** the song with the chalk that is in hand but not made yet, so that it can be seen and heard */
  let madeOf = null;
  function song() {
    if (!hand?.fresh) return M.song;
    if (madeOf?.s !== M.song || madeOf.kind !== hand.fresh) {
      const ops = C.can('chalk.new', { kind: hand.fresh }) ? C.get('chalk.new').run({ ...C.ctx(), s: M.song }, { kind: hand.fresh }) : null;
      madeOf = { s: M.song, kind: hand.fresh, is: ops ? O.applyAll(M.song, ops) : null };
    }
    return madeOf.is || M.song;
  }
  const T = () => (hand.fresh ? song().tracks.length - 1 : hand.t), track = () => song().tracks[T()], drums = () => track()?.mode === 3;
  const ink = () => ({ ...K.of(track()), ...track().chalk ? {} : { how: A.chalk.howOf(track()) } });
  /** a track's name as it is read: a name all in capitals is the engine's way to write one */
  const nice = n => (n === n.toUpperCase() ? n.charAt(0) + n.slice(1).toLowerCase() : n);
  const nameOf = t => nice(song().tracks[t]?.name ?? '');
  const colourOf = t => art.colour(t, paperKind);

  // ================================================================ heard while the room is open: the song, and all that is drawn
  let heardOf = null;
  const heard = s => {
    if (heardOf?.of !== s || heardOf.hand !== (hand?.fresh || '')) {
      let w = s;
      if (hand?.fresh) { const ops = C.can('chalk.new', { kind: hand.fresh }) ? C.get('chalk.new').run({ ...C.ctx(), s }, { kind: hand.fresh }) : null; if (ops) w = O.applyAll(s, ops); }
      heardOf = { of: s, hand: hand?.fresh || '', is: K.played(w) };
    }
    return heardOf.is;
  };
  const listenIn = () => { const tr = M.song.tracks[0], p = tr.cur ?? 0; A.audition.hold('chalk', { t: 0, p, pat: tr.patterns[p], stays: true, play: heard }); };

  /** the note under the hand, straight to the engine. While the song stands still a line slides; while it plays, and on keys, it steps */
  const REACH = 48;
  const voice = { t: -1, on: [], ch: 0, base: 0 };
  const wheel = (ch, semis) => { const v = clamp(Math.round(8192 + semis / REACH * 8191), 0, 16383); root.S88Web?.midi?.(0xE0 | ch - 1, v & 127, v >> 7); };
  const reach = (ch, n) => { for (const [d1, d2] of [[101, 0], [100, 0], [6, n], [38, 0], [101, 127], [100, 127]]) root.S88Web?.midi?.(0xB0 | ch - 1, d1, d2); };
  function hush() {
    for (const n of voice.on) M.noteOff(voice.t, n);
    voice.on = [];
    if (voice.ch) { const ch = voice.ch; voice.ch = 0; wheel(ch, 0); reach(ch, 2); }
  }
  function sounds(keys, v, bends) {
    const t = T(), same = voice.t === t && keys.length === voice.on.length && keys.every(n => voice.on.includes(n));
    if (same) return;
    const old = voice.on.slice(), was = voice.t;
    voice.t = t;
    if (bends && !voice.ch) { voice.ch = track().midiCh || t + 1; reach(voice.ch, REACH); wheel(voice.ch, 0); }
    for (const n of keys) if (was !== t || !old.includes(n)) M.noteOn(t, n, clamp(Math.round(v * (A.playing() ? .6 : 1)), 1, 127));
    for (const n of old) if (was !== t || !keys.includes(n)) M.noteOff(was, n);
    voice.on = keys;
  }
  const keyOf = (c, x) => L.write(song(), { ...track(), follow: 'OFF' }, x, c);
  function strike(pad, v) { const t = T(); M.noteOn(t, pad, Math.round(v * (A.playing() ? .6 : 1))); setTimeout(() => M.noteOff(t, pad), 140); }
  /** what the hand is on: at X (sixteenths), Y (cents), P */
  let struck = null;
  function audition(x, y, p, begins) {
    const s = song(), t = T(), Q = K.paper(s, t), k = Q.lock;
    if (Q.drum) {
      const pad = clamp(Math.floor(y / 100), 0, Q.rows - 1), grid = tool === 2 ? k.grid / 2 : k.grid, turn = tool === 3 && turned(y, 25);
      if (begins || turn || (tool !== 3 && Math.abs(x - struck) >= grid)) { struck = x; strike(pad, p); }
      return;
    }
    const lines = L.linesAt(s, Q.tr, k, x), semi = lines.length ? lines : L.linesAt(s, Q.tr, { ...k, to: 'semi' }, x);
    if (tool === 2) {
      const own = k.to === 'free' ? { ...k, to: 'key' } : k, r = K.read({ ...Q, lock: { ...own, time: 0 } }, K.stroke(2, [[x, y, p], [x + .6, y, p]]));
      return sounds([...new Set(r.notes.map(z => keyOf(z.c, x)?.n).filter(n => n != null))], p * .86, false);
    }
    if (tool === 1 || tool === 3) {
      if (begins || (tool === 1 ? Math.abs(x - struck) >= k.grid : turned(y, 40))) { struck = x; hush(); const n = keyOf(semi[L.nearest(semi, y)].c, x)?.n; if (n != null) { sounds([n], p, false); clearTimeout(voice.off); if (tool === 1) voice.off = setTimeout(hush, 160); } }
      return;
    }
    const slide = Q.how === 'slide' && !A.playing() && root.S88Web?.midi;
    if (!slide) { const n = keyOf(semi[L.nearest(semi, y)].c, x)?.n; if (n != null) sounds([n], p, false); return; }
    const c = L.pull(lines, y, k.pull);
    if (begins || !voice.on.length) { const w = keyOf(c, x); if (!w) return; voice.base = c - w.off; sounds([w.n], p, true); }
    wheel(voice.ch, clamp((c - voice.base) / 100, -REACH, REACH));
  }
  const way = { y: 0, d: 0 };
  function turned(y, least) { const d = Math.sign(y - way.y); if (Math.abs(y - way.y) < least) return false; const yes = d !== way.d; way.d = d; way.y = y; return yes; }

  // ================================================================ the page
  const canvases = ['ground', 'rule', 'back', 'ink', 'live'].map(c => h('canvas', { class: 'hs-' + c, 'aria-hidden': 'true' }));
  const [groundEl, ruleEl, backEl, inkEl, liveEl] = canvases;
  const line = h('div', { class: 'hw-line hs-line' }), speech = h('div', { class: 'hw-read', role: 'status', 'aria-atomic': 'true' });
  const hint = h('div', { class: 'hw-hint hs-hint' }, h('span', null, msg('sheet-hint')), h('small', null, msg('sheet-hint-more')));
  const sheet = h('div', { class: 'hs-sheet', role: 'application', tabindex: 0, 'aria-label': msg('sheet-title'), 'aria-description': msg('sheet-help') }, canvases, hint, line, speech);
  let until = 0;
  const say = text => { write(speech, text); write(line, text); until = performance.now() + 4200; };
  const button = (key, label, onclick, more = {}) => h('button', { class: 'pl-b', 'data-k': key, type: 'button', onclick, ...more }, label);
  const sign = (key, name, label, onclick, more) => button(key, P.icon(name, 20), onclick, { 'aria-label': label, title: label, class: 'pl-b hs-sign', ...more });

  let steps = 0;
  /** a command on the chalk in hand. A chalk that is not made yet is made with it, as one step */
  function run(id, args = {}, merge = 'chalk' + ++steps) {
    if (hand.fresh) {
      const a = { kind: hand.fresh };
      if (!C.can('chalk.new', a)) { say(C.whyNot('chalk.new', a)); return false; }
      C.exec('chalk.new', a, { merge });
      take({ t: M.song.tracks.length - 1 }, true);
    }
    const a = { t: hand.t, ...args };
    if (!C.can(id, a) || C.exec(id, a, { merge }) === false) { say(C.whyNot(id, a) || A.chalk.why()); return false; }
    return true;
  }
  function take(next, quiet) {
    hush();
    hand = next;
    sel = [];
    if (next.t != null) recent = [next.t, ...recent.filter(t => t !== next.t)];
    if (!quiet) { listenIn(); look(); }
    changed();
  }

  // ---------------------------------------------------------------- the bar: the halves, undo, the loop, the paper, the grid
  const undo = sign('undo', 'undo', msg('sheet-undo'), () => { C.exec('edit.undo'); });
  const loop = button('loop', [P.icon('loop', 18), h('span')], () => {
    if (loop.getAttribute('aria-pressed') === 'true') { C.exec('transport.loopOff'); if (A.playing()) C.exec('transport.stop'); show(); return; }
    const from = clamp(Math.round(view.x / 16), 0, bars() - 1), to = clamp(Math.round((view.x + across()) / 16), from + 1, bars());
    M.start?.();
    C.exec('transport.loopBars', { from, to });
    C.exec('transport.from', { bar: from });
    show();
  }, { title: msg('sheet-loop-tip') });
  const paperBtn = sign('paper', 'paper', msg('sheet-paper'), () => { paperKind = 1 - paperKind; box.dataset.paper = paperKind; lookOf = ''; changed(); });
  const save = button('save', [P.icon('togrid', 18), h('span', { class: 'full' }, msg('sheet-save')), h('span', { class: 'short' }, msg('sheet-save-short'))], () => {
    const l = drawn().filter(t => !K.saved(M.song, t));
    if (l.length < 2) return keep(l[0]);
    P.menu(save, [{ label: msg('sheet-save-all'), go: () => keep() }, '-', ...l.map(t => ({ label: nameOf(t), go: () => keep(t) }))], { label: msg('sheet-save') });
  }, { title: msg('chalk-save-tip'), 'aria-label': msg('sheet-save') });
  function keep(t) {
    const args = t == null ? {} : { t }, l = t == null ? drawn().filter(q => !K.saved(M.song, q)) : [t];
    if (!C.can('chalk.save', args)) return say(C.whyNot('chalk.save', args));
    if (C.exec('chalk.save', args) === false) return say(A.chalk.why());
    const put = l.flatMap(q => { const c = K.of(M.song.tracks[q]).put; return c.length ? [c[0], c.at(-2) + c.at(-1)] : []; });
    say(put.length ? msg(l.length > 1 ? 'sheet-saved-all' : 'sheet-saved', { track: nameOf(l[0]), tracks: l.length, from: Math.min(...put) + 1, to: Math.max(...put) }) : msg('sheet-saved-none'));
  }

  // ---------------------------------------------------------------- the chalks, in a row like the ones in a tray
  const chalks = h('div', { class: 'hs-chalks', role: 'group', 'aria-label': msg('sheet-chalks') });
  const stub = t => h('i', { class: 'hs-stub', style: { '--c': colourOf(t) } });
  function chalkMenu(at, t) {
    const s = M.song, tr = s.tracks[t], c = { ...K.of(tr), ...tr.chalk ? {} : { how: A.chalk.howOf(tr) } };
    P.menu(at, [
      ...tr.mode === 3 ? [] : [{ head: msg('sheet-how') }, ...['slide', 'keys'].map(how => ({ label: msg('sheet-' + how), note: msg('sheet-' + how + '-note'), on: c.how === how, go: () => run('chalk.set', { how }) })), '-'],
      { label: msg('sheet-hide'), check: true, on: !!c.hide, go: () => run('chalk.set', { hide: !c.hide }) },
      { label: msg('sheet-mute'), check: true, on: !!tr.mute, go: () => { C.exec('track.mute', { t }); show(); } },
      { label: msg('sheet-solo'), check: true, on: !!tr.solo, go: () => { C.exec('track.solo', { t }); show(); } },
      '-', { label: msg('sheet-wipe'), bad: true, off: !c.strokes.length, go: () => run('chalk.remove') },
    ], { label: nameOf(t) });
  }
  const more = button('more-chalks', [P.icon('plus', 18), h('span')], () => {
    const out = drawn().filter(t => !shownChalks.includes(t)), others = M.song.tracks.map((_, t) => t).filter(t => playable(t) && !drawn().includes(t) && t !== hand.t);
    P.menu(more, [
      out.length && { head: msg('sheet-more-drawn') }, ...out.map(t => ({ label: nameOf(t), go: () => take({ t }) })),
      { head: msg('sheet-new') }, ...A.chalk.BOX.map(kind => ({ label: A.chalk.name(kind), note: msg('chalk-about-' + kind), off: !C.can('chalk.new', { kind }), go: () => take({ fresh: kind }) })),
      others.length && { head: msg('sheet-song-tracks') }, ...others.map(t => ({ label: nameOf(t), go: () => take({ t }) })),
    ], { label: msg('sheet-more-chalks') });
  }, { title: msg('sheet-more-chalks'), 'aria-haspopup': 'menu' });
  let shownChalks = [];
  const STARTERS = ['melody', 'chords', 'bass', 'drums'];
  function layChalks() {
    const all = drawn(), wide = el.clientWidth || root.innerWidth, room = wide < 700 ? 3 : 16, list = hand.t != null && !all.includes(hand.t) ? [...all, hand.t] : all;
    shownChalks = list.length <= room ? list : [...new Set([hand.t, ...recent, ...list])].filter(t => list.includes(t)).slice(0, room).sort((a, b) => a - b);
    const starters = list.length ? (hand.fresh ? [hand.fresh] : []) : STARTERS, solo = M.song.tracks.some(tr => tr.solo);
    const focus = root.document.activeElement?.dataset?.k;
    chalks.replaceChildren(...shownChalks.map(t => {
      const tr = M.song.tracks[t], c = K.of(tr), on = hand.t === t, quiet = tr.mute || solo && !tr.solo, fresh = c.strokes.length && !K.saved(M.song, t);
      const says = [nameOf(t), quiet && msg('sheet-quiet'), c.hide && msg('sheet-hidden'), fresh && msg('sheet-unsaved')].filter(Boolean).join(', ');
      return h('button', { type: 'button', class: 'hs-chalk' + (quiet ? ' quiet' : '') + (c.hide ? ' gone' : ''), 'data-k': 'chalk' + t, 'aria-pressed': String(on), 'aria-label': says, title: on ? msg('sheet-chalk-more') : says, onclick: e => (hand.t === t ? chalkMenu(e.currentTarget, t) : take({ t })) },
        stub(t), h('span', null, nameOf(t)), tr.solo ? h('b', null, S88L10n.t('ui-handwriting-sheet-s-label')) : tr.mute ? h('b', null, S88L10n.t('ui-handwriting-sheet-m-label')) : fresh ? h('u') : null, on && P.icon('down', 12));
    }), ...starters.map((kind, i) => {
      const n = song().tracks.length - 1, t = hand.fresh === kind ? n : M.song.tracks.length + i;
      return h('button', { type: 'button', class: 'hs-chalk new', 'data-k': 'new-' + kind, 'aria-pressed': String(hand.fresh === kind), title: msg('chalk-about-' + kind), onclick: () => take({ fresh: kind }) }, h('i', { class: 'hs-stub', style: { '--c': colourOf(hand.fresh === kind ? n : t) } }), h('span', null, A.chalk.name(kind)));
    }), more);
    write(more.lastChild, list.length > shownChalks.length ? msg('sheet-more-count', { count: list.length - shownChalks.length }) : msg('sheet-more'));
    if (focus && !root.document.activeElement?.dataset?.k) chalks.querySelector(`[data-k="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- the lock and the grid
  start();
  const lock = Pick.row({ song, track: () => T(), set: (args, merge) => run('track.lock', args, merge && 'lock' + merge) });

  // ---------------------------------------------------------------- the tools, and what is done to marks that are chosen
  const TOOLS = ['line', 'dots', 'shade', 'scribble', 'rubber', 'select'];
  const SIGNS = {
    line: '<path d="M3 17c4-12 7 4 11-5s5-7 7-7"/>', dots: '<g fill="currentColor" stroke="none"><circle cx="5" cy="16" r="2.200"/><circle cx="12" cy="8" r="2.200"/><circle cx="19" cy="13" r="2.200"/></g>',
    shade: '<path d="M3 14c6-6 12 4 18-4v6c-6 7-12-3-18 4z" fill="currentColor" opacity=".55" stroke="none"/><path d="M3 14c6-6 12 4 18-4"/>', scribble: '<path d="M3 18 6 6l3 12L12 6l3 12L18 6l3 12"/>',
    rubber: '<path d="M4 15 13 6l6 6-7 7H8zM9 10l6 6M12 19h8"/>', select: '<path d="M4 4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M4 9V4" /><path d="M10 9l7 4-3 1-1 3z" fill="currentColor"/>',
  };
  const tools = h('div', { class: 'hs-tools', role: 'group', 'aria-label': msg('sheet-tools') }, TOOLS.map((id, i) =>
    h('button', { type: 'button', 'data-k': 'tool-' + id, 'aria-pressed': 'false', title: msg('sheet-' + id + '-tip'), onclick() { tool = i; sel = []; show(); draw(); } },
      h('span', { html: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIGNS[id]}</svg>` }), msg('sheet-' + id))));
  const chosen = () => (sel.length ? { list: sel } : {});
  function change(args, says) {
    const n = ink().strokes.length;
    if (!run('chalk.change', { ...chosen(), ...args })) return;
    if (args.copy) { const m = ink().strokes.length; sel = Array.from({ length: m - n }, (_, i) => n + i); }
    say(says);
    changed();
  }
  const straight = P.range({ id: 'straighten', label: msg('chalk-straighten'), about: msg('chalk-straighten-tip'), min: 0, max: 100, def: 0, format: v => v + '%', set: (v, drag) => run('chalk.straighten', { ...chosen(), value: v }, 'straight' + drag) });
  const acts = h('div', { class: 'hs-acts', role: 'group', 'aria-label': msg('sheet-acts') }, straight,
    button('copy', [P.icon('copy', 18), h('span', null, msg('sheet-copy'))], () => {
      const l = sel.length ? sel.map(i => ink().strokes[i]) : ink().strokes; if (!l.length) return say(msg('chalk-none'));
      const b = K.box(l), wide = Math.max(1, Math.ceil((b.x1 - b.x0) / K.FINE / 16 - .1)) * 16; // (to the next bars, in the same place of the bar)
      change({ copy: true, by: b.x1 / K.FINE + wide <= long() ? wide : 0 }, msg('sheet-copied'));
      reveal();
    }, { title: msg('sheet-copy-tip') }),
    button('flip', [P.icon('flip', 18), h('span', null, msg('sheet-flip'))], () => change({ flip: true }, msg('sheet-flipped')), { title: msg('sheet-flip-tip') }),
    button('back', [P.icon('left', 18), h('span', null, msg('sheet-back'))], () => change({ back: true }, msg('sheet-backed')), { title: msg('sheet-back-tip') }),
    button('remove', [P.icon('bin', 18), h('span', null, msg('sheet-remove'))], () => { if (run('chalk.remove', chosen())) { sel = []; changed(); } }, { title: msg('chalk-remove-tip') }));

  const box = h('section', { class: 'pl hw hs', 'data-paper': 0 }, P.defs(),
    h('div', { class: 'hw-bar' }, seg, undo, loop, paperBtn, save), h('div', { class: 'hs-tray' }, chalks, lock.el), sheet, h('div', { class: 'hw-tray hs-foot' }, acts, tools));
  el.replaceChildren(box);

  // ================================================================ where things are on the paper
  let width = 0, height = 0, dpr = 1, lookOf = '';
  const view = { x: 0, px: 8, mid: 6300, py: .2, dy: 0, dh: 50 }; // the first sixteenth and px for one; the cents in the middle and px for one; the drums' scroll and row
  const mids = new Map(); // (where each chalk was last looked at)
  const bars = () => Math.max(1, E.songBars(M.song)), long = () => bars() * 16;
  const MAP = 12, TOP = () => MAP + (coarse.matches ? 44 : 36), LEFT = () => (width >= 700 ? 66 : hand && drums() ? 52 : 34), paperHigh = () => height - TOP();
  const across = () => (width - LEFT()) / view.px;
  const X = x => LEFT() + (x - view.x) * view.px, Yp = c => TOP() + paperHigh() / 2 - (c - view.mid) * view.py;
  const Yd = v => height - v / 100 * view.dh + view.dy, Y = v => (drums() ? Yd(v) : Yp(v));
  const atX = px => view.x + (px - LEFT()) / view.px, atY = py => (drums() ? (height + view.dy - py) / view.dh * 100 : view.mid + (TOP() + paperHigh() / 2 - py) / view.py);
  const rows = () => Math.min(M.padsOf(track()), 16);
  function keepIn() {
    view.px = clamp(view.px, Math.max(.6, (width - LEFT()) / Math.max(16, long())), 64);
    view.x = clamp(view.x, 0, Math.max(0, long() - across()));
    view.py = clamp(view.py, .05, 1.2);
    const half = paperHigh() / 2 / view.py;
    view.mid = clamp(view.mid, Math.min(6300, 1200 + half), Math.max(6300, 11400 - half));
    view.dh = clamp(view.dh, Math.max(24, paperHigh() / 16), 160);
    view.dy = clamp(view.dy, 0, Math.max(0, rows() * view.dh - paperHigh()));
  }
  /** look at the chalk in hand: at what is drawn with it, or else where its voice is */
  function look() {
    if (!height) return;
    if (drums()) { view.dh = Math.max(coarse.matches ? 45 : 36, paperHigh() / Math.min(rows(), 8)); view.dy = 0; keepIn(); return; }
    const l = ink().strokes, b = l.length ? K.box(l) : null, known = mids.get(T());
    view.mid = known ?? (b ? (b.y0 + b.y1) / 2 : hand.fresh === 'bass' || track().role === 'BASS' ? 4300 : 6400);
    keepIn();
  }
  /** the chosen marks, or the last drawn ones, brought into sight */
  function reveal() { const l = sel.map(i => ink().strokes[i]).filter(Boolean); if (!l.length) return; const b = K.box(l), a = b.x0 / K.FINE, z = b.x1 / K.FINE; if (a < view.x || z > view.x + across()) { view.x = a - 1; keepIn(); draw(); } }

  // ---------------------------------------------------------------- the rest of the song, as faint chalk
  const ghosts = new WeakMap();
  function ghost(s, t) {
    const tr = s.tracks[t], key = [s.sections, s.scenes, s.progs, s.key, s.scale, s.tuning];
    const was = ghosts.get(tr);
    if (was && was.key.every((x, i) => x === key[i])) return was.list;
    const list = [], rowsOf = tr.mode === 3 ? M.padsOf(tr) : 0, div = M._internal.DIV_STEPS[tr.div ?? 1];
    if (tr.mode !== 4) for (const c of Cells.clips(s, t)) for (const q of Cells.notes(s, t, c)) {
      if (q.quiet || q.note.ink || list.length > 6000) continue;
      const at = (q.at + (q.note.o || 0) / 100) * div;
      if (rowsOf) list.push({ at, pad: M.padOf(tr, q.note.n), v: q.note.v });
      else { const y = L.tuned(s, tr, L.follow(s, tr, at, q.note.n)); if (y != null) list.push({ at, len: q.note.l * div, c: y, v: q.note.v, b: q.note.x?.b }); }
    }
    ghosts.set(tr, { key, list });
    return list;
  }

  // ================================================================ drawn
  const ctx = c => { const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g; };
  const clear = c => { const g = ctx(c); g.clearRect(0, 0, width, height); return g; };
  let spare = null;
  /** the drums, when another chalk is in hand: low on the paper, small, and still in their order */
  const strip = t => { const n = Math.min(16, M.padsOf(song().tracks[t])), high = Math.min(84, paperHigh() * .17); return { y: v => height - 6 - v / 100 * high / n, room: Math.max(6, high / n * 1.6) }; };
  const drumPlace = t => (t === T() && drums() ? { y: Yd, room: view.dh } : strip(t));

  function rule() {
    const g = clear(ruleEl), top = TOP(), left = LEFT(), dark = !paperKind, tone = a => (dark ? `rgba(233,240,230,${a})` : `rgba(58,52,84,${a})`), s = song();
    const right = Math.min(width, X(long())), k = L.of(track()), spans = L.spans(s, track(), { ...k, to: 'chord' }, view.x, Math.min(long(), view.x + across()));
    if (!dark) { g.fillStyle = 'rgba(90,70,40,.10)'; g.fillRect(right, 0, width, height); } else { g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(right, 0, width, height); }
    // time
    const each = [1, 2, 4, 16, 32, 64, 128].find(n => n * view.px >= (n < 4 ? 13 : n < 16 ? 9 : 26)) || 256, metre = 16;
    for (let x = Math.floor(view.x / each) * each; x <= view.x + across() && x <= long(); x += each) {
      const bar = x % metre === 0;
      g.fillStyle = tone(bar ? .32 : x % 4 === 0 ? .13 : .06);
      g.fillRect(Math.round(X(x)), bar ? 0 : top, 1, height);
    }
    // pitch, or the lines of the kit
    g.font = '600 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.textBaseline = 'middle';
    const names = [];
    if (drums()) {
      const pads = (track().kit || []).map((p, i) => (p?.name && p.name !== 'INIT' ? p.name.charAt(0) + p.name.slice(1).toLowerCase() : msg('sheet-pad', { n: i + 1 })));
      for (let i = 0; i < rows(); i++) {
        const y = Yd(i * 100 + 50);
        if (i % 2) { g.fillStyle = tone(.045); g.fillRect(left, y - view.dh / 2, right - left, view.dh); }
        g.fillStyle = tone(.42); g.fillRect(left, Math.round(y), right - left, 1);
        names.push([y, pads[i] || msg('sheet-pad', { n: i + 1 }), true]);
      }
    } else {
      const lines = k.to === 'free' ? [{ from: view.x, to: view.x + across(), lines: L.linesAt(s, track(), { ...k, to: 'semi' }, 0).filter(q => q.main) }] : L.spans(s, track(), k, view.x, Math.min(long(), view.x + across()));
      const strong = .16 + .34 * (k.to === 'free' ? .3 : k.pull / 100), seen = new Map();
      lines.forEach((q, i) => {
        const a = X(Math.max(q.from, view.x)), b = Math.min(right, X(q.to)), cut = i < lines.length - 1 ? 5 : 0, next = lines[i + 1]?.lines.map(z => z.c), prev = lines[i - 1]?.lines.map(z => z.c);
        for (const z of q.lines) {
          const y = Yp(z.c);
          if (y < top || y > height) continue;
          // (a note of both chords goes straight on; the others stop short of the change, so the new paper is seen to begin)
          const from = prev && !prev.includes(z.c) ? a + 5 : a, to = next && !next.includes(z.c) ? b - cut : b;
          g.strokeStyle = tone(z.main ? strong + .2 : strong);
          g.lineWidth = z.main ? 1.8 : 1;
          g.setLineDash(z.up === false || z.down === false ? [7, 5] : []);
          g.beginPath(); g.moveTo(from, Math.round(y) + .5); g.lineTo(to, Math.round(y) + .5); g.stroke();
          if (i && y > top + 16 && !prev.includes(z.c) && b - a > 60) { g.font = '600 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = tone(.5); g.fillText(z.name, a + 8, y - 8); }
          if (!seen.has(z.c) && !i) { seen.set(z.c, 1); names.push([y, z.name + (z.up === false ? '↓' : z.down === false ? '↑' : ''), z.main]); }
        }
      });
      g.setLineDash([]);
    }
    // the names, beside the paper, where there is room for them
    g.fillStyle = dark ? 'rgba(20,28,25,.62)' : 'rgba(226,217,196,.8)'; g.fillRect(0, top, left - 2, height);
    g.textAlign = 'right';
    names.sort((a, b) => Number(b[2]) - Number(a[2]));
    const taken = [];
    for (const [y, text, main] of names) {
      if (y < top + 7 || y > height - 6 || taken.some(q => Math.abs(q - y) < 14)) continue;
      taken.push(y);
      g.fillStyle = tone(main ? .95 : .7);
      if (drums() && width < 700 && /\s/.test(text)) { const [one, ...rest] = text.split(' '); g.fillText(one, left - 5, y - 7, left - 7); g.fillText(rest.join(' '), left - 5, y + 7, left - 7); }
      else g.fillText(text, left - 6, y, left - 8);
    }
    // the bars, and the chords over them
    g.fillStyle = dark ? 'rgba(18,24,22,.78)' : 'rgba(226,217,196,.92)'; g.fillRect(0, 0, width, top); map(g, tone);
    g.textAlign = 'left';
    const wide = 16 * view.px, skip = wide > 26 ? 1 : wide > 13 ? 2 : wide > 6 ? 4 : 8;
    for (let b = Math.floor(view.x / 16); b * 16 < Math.min(long(), view.x + across()); b++) {
      if (b % skip || X(b * 16) < left - 4) continue;
      g.fillStyle = tone(.62); g.font = '500 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.fillText(String(b + 1), X(b * 16) + 5, MAP + (top - MAP) * .27);
    }
    g.font = `${k.to === 'chord' ? 700 : 600} 14px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif`;
    let free = -1;
    chordNames(s, spans).forEach(([x, text]) => { const at = Math.max(left + 3, X(x) + 5); if (at < free || !text) return; g.fillStyle = tone(k.to === 'chord' ? 1 : .6); g.fillText(text, at, MAP + (top - MAP) * .7); free = at + g.measureText(text).width + 8; });
  }
  /** the whole song in a line at the very top: what is drawn in it, and which bars are in sight. It is dragged to go to others */
  const mapX = x => LEFT() + x / long() * (width - LEFT());
  function map(g, tone) {
    const left = LEFT(), s = song(), a = mapX(view.x), b = Math.max(a + 22, mapX(Math.min(long(), view.x + across())));
    g.fillStyle = tone(.14); g.fillRect(left, 3, width - left, MAP - 5);
    const l = K.drawn(s).filter(t => !K.of(s.tracks[t]).hide);
    l.forEach((t, i) => { g.fillStyle = colourOf(t); for (const q of K.of(s.tracks[t]).strokes) { const z = K.box([q]); g.fillRect(mapX(z.x0 / K.FINE), 3 + i * (MAP - 5) / l.length, Math.max(2, (z.x1 - z.x0) / K.FINE / long() * (width - left)), Math.max(1.5, (MAP - 5) / l.length - .5)); } });
    if (across() < long() - .5) { g.strokeStyle = tone(.95); g.lineWidth = 2; g.beginPath(); g.roundRect(Math.min(a, width - 23), 2, Math.min(b, width - 1) - Math.min(a, width - 23), MAP - 3, 3); g.stroke(); }
  }
  /** the chords in sight, by the names they are known by: [[from, name], ...] */
  function chordNames(s, spans) {
    const out = [];
    for (const q of spans) {
      let start = 0;
      for (const sec of s.sections) {
        const n = sec.bars * (sec.repeat || 1) * 16;
        if (q.from >= start + n) { start += n; continue; }
        const sc = s.scenes.find(x => x.id === sec.scene), prog = (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0], l = prog?.chords || [], sum = l.reduce((a, c) => a + (c.beats || 4) * 4, 0);
        if (sum) { let at = (q.from - start) % sum; for (const c of l) { const w = (c.beats || 4) * 4; if (at < w - 1e-6) { out.push([q.from, root.S88ChordWhy.name(c, s)]); break; } at -= w; } }
        break;
      }
    }
    return out;
  }

  /** what a mark looks like, in music: a path, places, and held bands. It is what is heard, for it is read from the same place */
  const shapeOf = r => ({ path: r.path ? r.path.map(z => [z[0], z[1], z[2]]) : null, dots: (r.dots || (r.path && r.notes.length > 1 && !r.roll ? r.notes : [])).map(z => [z.at, z.c ?? z.pad * 100 + 50, z.v]), hold: r.bands ? r.notes.map(z => ({ at: z.at, to: z.at + z.len, c: z.c })) : null, loud: r.loud, roll: r.roll });
  const at = (l, f) => { const u = f * (l.length - 1), i = Math.min(l.length - 2, Math.floor(u)); return l.length < 2 ? l[0] : [0, 1, 2].map(j => mix(l[i][j], l[i + 1][j], u - i)); };
  /** the way from one shape to another */
  function between(a, b, f) {
    const go = (from, to) => (from?.length && to ? to.map((z, i) => { const w = at(from, to.length > 1 ? i / (to.length - 1) : 0); return [mix(w[0], z[0], f), mix(w[1], z[1], f), z[2]]; }) : to);
    return { ...b, path: go(a.path, b.path), dots: a.dots?.length === b.dots.length || !a.dots?.length && !a.path ? go(a.dots, b.dots) : a.dots?.length ? b.dots : go(a.path, b.dots) };
  }
  function mark(pen, z, y, room, drum) {
    const inSight = (a, b) => b >= view.x - 2 && a <= view.x + across() + 2;
    if (z.hold) {
      const loud = z.loud, p = x => { let i = 0; while (i < loud.length - 2 && loud[i + 1][0] < x) i++; const a = loud[i], b = loud[i + 1] || a; return mix(a[1], b[1], b[0] > a[0] ? clamp((x - a[0]) / (b[0] - a[0]), 0, 1) : 0); };
      for (const q of z.hold) {
        if (!inSight(q.at, q.to)) continue;
        const n = clamp(Math.ceil((q.to - q.at) * view.px / 14), 2, 120), top = [], foot = [];
        for (let i = 0; i <= n; i++) { const x = mix(q.at, q.to, i / n), w = (3 + 11 * p(x) / 127) * (room < 40 ? .5 : 1) * Math.min(1, .55 + Math.min(i, n - i) * .3); top.push([X(x), y(q.c) - w]); foot.push([X(x), y(q.c) + w]); }
        pen.wash(top, foot);
      }
      return;
    }
    if (z.path && z.path.length > 1 && inSight(Math.min(z.path[0][0], z.path.at(-1)[0]) - 4, Math.max(z.path[0][0], z.path.at(-1)[0]) + 4)) {
      const l = []; let was = null;
      for (const q of z.path) { const x = X(q[0]), v = y(q[1]); if (was && q !== z.path.at(-1) && Math.abs(x - was[0]) + Math.abs(v - was[1]) < 2) continue; l.push(was = [x, v, drum ? q[2] * .4 : z.dots.length ? q[2] * .7 : q[2]]); }
      if (!drum || z.roll) pen.line(l);
    }
    for (const q of z.dots) if (inSight(q[0], q[0])) { if (drum) pen.tick(X(q[0]), y(q[1]), q[2], room); else pen.dab(X(q[0]), y(q[1]), q[2]); }
  }
  /** one track's drawing on a clear sheet, laid on another */
  function layer(onto, t, alpha, small, ops) {
    if (!spare) spare = art.canvas(1, 1);
    if (spare.width !== inkEl.width || spare.height !== inkEl.height) { spare.width = inkEl.width; spare.height = inkEl.height; }
    const g = spare.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, width, height);
    ops(art.crayon(g, colourOf(t), small));
    onto.save(); onto.setTransform(1, 0, 0, 1, 0, 0); onto.globalAlpha = alpha; onto.drawImage(spare, 0, 0); onto.restore();
  }
  const clip = g => { g.beginPath(); g.rect(LEFT() - 2, TOP(), width, height); g.clip(); };
  function back() {
    const g = clear(backEl), s = song(), mine = T(), solo = s.tracks.some(tr => tr.solo);
    g.save(); clip(g);
    // the song itself, very faint, and then the sheets that lie over it
    s.tracks.forEach((tr, t) => {
      const list = ghost(s, t); if (!list.length) return;
      const own = t === mine, drum = tr.mode === 3, place = drumPlace(t), quiet = tr.mute || solo && !tr.solo;
      layer(g, t, (own ? .42 : (drawn().length ? .24 : .34) * (drums() && !drum ? .6 : 1)) * (quiet ? .4 : 1), .8, pen => {
        for (const q of list) {
          if (q.at > view.x + across() + 1 || q.at + (q.len || 1) < view.x) continue;
          if (drum) pen.tick(X(q.at), place.y(q.pad * 100 + 50), q.v, place.room); else { const y = Yp(q.c); pen.line([[X(q.at) + 1, y, q.v * .8], [Math.max(X(q.at) + 3, X(q.at + q.len) - 2), y, q.v * .6]]); }
        }
      });
    });
    for (const t of K.drawn(s)) {
      const tr = s.tracks[t], c = K.of(tr), quiet = tr.mute || solo && !tr.solo, drum = tr.mode === 3, place = drumPlace(t);
      if (t === mine || c.hide || !c.strokes.length) continue;
      layer(g, t, quiet ? .16 : drums() && !drum ? .3 : .5, .74, pen => { for (const r of K.all(s, t)) mark(pen, shapeOf(r), drum ? place.y : Yp, drum ? place.room : 100, drum); });
    }
    g.restore();
  }

  /** the drawing in hand while it is being changed: what it will be, before the hand has let go */
  let trial = null, tween = null;
  const inHand = () => trial || song();
  let shapes = new Map(); // (by the mark's own points: straightened, it is the same mark in another place)
  function front() {
    const g = clear(inkEl), s = inHand(), t = T(), c = K.of(s.tracks[t]), drum = drums(), f = tween ? tween.f : 1;
    if (c.hide) return;
    g.save(); clip(g);
    const pen = art.crayon(g, colourOf(t));
    if (c.strokes.some(q => q.q)) { // (what the hand did, under what is made of it)
      g.save(); g.strokeStyle = colourOf(t); g.globalAlpha = .34; g.lineWidth = 1; g.setLineDash([3, 4]);
      for (const q of c.strokes) if (q.q) { const l = K.points(q); g.beginPath(); l.forEach((z, i) => (i ? g.lineTo(X(z[0]), Y(z[1])) : g.moveTo(X(z[0]), Y(z[1])))); g.stroke(); }
      g.restore();
    }
    for (const r of K.all(s, t)) { const now = shapeOf(r), was = tween?.from.get(r.q.m); g.globalAlpha = r.bands ? .62 : 1; mark(pen, was && f < 1 ? between(was, now, f) : now, Y, view.dh, drum); }
    g.restore();
  }
  function settle(raw) {
    const s = song(), t = T(), next = new Map(), from = new Map();
    for (const r of K.all(s, t)) {
      const z = shapeOf(r), was = shapes.get(r.q.m) || raw?.get(r.q.m);
      next.set(r.q.m, z);
      if (was && JSON.stringify([was.path?.at(-1), was.path?.[0], was.dots]) !== JSON.stringify([z.path?.at(-1), z.path?.[0], z.dots])) from.set(r.q.m, was);
    }
    shapes = next;
    tween = from.size && !calm.matches ? { from, began: performance.now(), f: 0 } : null;
  }
  function draw() {
    if (!width || !height) return;
    keepIn();
    for (const c of canvases.slice(1)) if (c.width !== Math.round(width * dpr) || c.height !== Math.round(height * dpr)) { c.width = Math.round(width * dpr); c.height = Math.round(height * dpr); }
    const key = [paperKind, width, height, dpr].join();
    if (key !== lookOf) { art.sheet(groundEl, width, height, dpr, paperKind); lookOf = key; }
    rule(); back(); front(); stale = true;
    write(loop.lastChild, msg(width < 700 ? 'sheet-loop-short' : 'sheet-loop', { from: clamp(Math.round(view.x / 16), 0, bars() - 1) + 1, to: clamp(Math.round((view.x + across()) / 16), 1, bars()) }));
  }
  let due = false;
  const soon = () => { due = true; };

  /** everything that says how things are */
  function show() {
    const s = song(), c = ink(), chosenOnes = sel.map(i => c.strokes[i]).filter(Boolean), some = chosenOnes.length ? chosenOnes : c.strokes;
    box.dataset.track = T(); box.dataset.strokes = c.strokes.length; box.dataset.tool = TOOLS[tool]; box.dataset.chosen = sel.length;
    layChalks();
    lock.show();
    [...tools.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === tool)));
    acts.hidden = tool !== 5;
    for (const b of acts.querySelectorAll('.pl-b')) b.disabled = !chosenOnes.length;
    straight.sees(some.length ? Math.round(some.reduce((n, q) => n + (q.q || 0), 0) / some.length) : 0);
    hint.hidden = drawn().some(t => K.of(s.tracks[t]).strokes.length) || !!live;
    save.disabled = !C.can('chalk.save', {});
    undo.disabled = !root.S88Doc.canUndo();
    loop.setAttribute('aria-pressed', String(!!A.barLoop?.on() && A.playing()));
  }
  function changed() { show(); draw(); }

  // ================================================================ the hand
  const pointers = new Map();
  let live = null, move = null, nav = null, box0 = null, rubbed = null, stale = true, penned = 0, cursor = null;
  const spot = e => { const r = sheet.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /** how hard: a pen says so itself. A finger or a mouse that goes slowly presses harder, as a hand does */
  function pressOf(e, speed) {
    if (e?.pointerType === 'pen' && e.pressure > 0) return clamp(Math.round(20 + 107 * e.pressure ** .8), 8, 127);
    return Math.round(104 - 52 * speed / (speed + .9));
  }
  const musicAt = (x, y) => [clamp(atX(x), 0, long()), drums() ? clamp(atY(y), 0, rows() * 100 - 1) : clamp(atY(y), 0, 12700)];
  function begin(x, y, e) {
    M.start?.();
    if (!drums()) mids.set(T(), view.mid);
    const p = pressOf(e, 0), [a, b] = musicAt(x, y);
    live = { px: [[x, y, p]], l: [[a, b, p]], at: performance.now(), speed: 0, x, y, far: 0 };
    way.y = b; way.d = 0; struck = a;
    if (tool < 4) { if (voice.t < 0 || hand.fresh) M.flush?.(); audition(a, b, drums() ? 90 : p, true); }
    show();
  }
  function onward(x, y, e) {
    const now = performance.now(), ms = Math.max(1, now - live.at), d = Math.hypot(x - live.x, y - live.y);
    if (d < 1) return;
    live.speed += (d / ms - live.speed) * (1 - Math.exp(-ms / 30));
    live.far += d;
    const last = live.px.at(-1)[2], p = Math.round(last + (pressOf(e, live.speed) - last) * (1 - Math.exp(-ms / 60))), [a, b] = musicAt(x, y);
    Object.assign(live, { x, y, at: now });
    live.px.push([x, y, p]); live.l.push([a, b, p]);
    if (live.far > 5) audition(a, b, p, false);
    stale = true;
  }
  function lift() {
    const q = live; live = null; hush();
    if (!q) return;
    let l = q.l;
    if (drums() && tool !== 3) { // (a tick: its length is how hard it is hit. A dot is a good firm hit)
      const xs = q.px.map(z => z[0]), ys = q.px.map(z => z[1]), high = Math.max(...ys) - Math.min(...ys), wide = Math.max(...xs) - Math.min(...xs);
      if (wide < Math.max(12, .7 * view.px)) { const pen = Math.max(...q.px.map(z => z[2])), p = e0 === 'pen' ? pen : high < 6 ? 92 : clamp(Math.round(24 + 118 * high / view.dh), 24, 127), mid = [l[0][0], (Math.max(...l.map(z => z[1])) + Math.min(...l.map(z => z[1]))) / 2, p]; l = [mid]; }
    } else if (q.far < 6) l = [[l[0][0], l[0][1], Math.max(...l.map(z => z[2]))]];
    const s = K.stroke(tool, l), raw = new Map([[s.m, { path: l.length > 1 ? l : null, dots: l.length > 1 ? [] : l }]]);
    fresh = raw;
    if (run('chalk.draw', { strokes: [s] })) { const strokes = K.of(M.song.tracks[hand.t]).strokes, i = strokes.length - 1; raw.set(strokes[i].m, raw.get(s.m)); }
    fresh = null;
    changed();
  }
  let fresh = null, e0 = '';
  // ---------------------------------------------------------------- the rubber: what it takes is gone at once, and is one step
  const RUB = () => (coarse.matches ? 17 : 13);
  const size = () => ({ wide: RUB() / view.px, high: RUB() / (drums() ? view.dh / 100 : view.py) });
  function rubTo(x, y) {
    const [a, b] = musicAt(x, y), from = rubbed.path.at(-1) || [a, b];
    rubbed.path.push([a, b]); rubbed.x = x; rubbed.y = y;
    const base = trial || song(), args = { t: T(), path: [from, [a, b]], ...size() };
    if (!K.of(base.tracks[T()]).strokes.length) return;
    const ops = C.get('chalk.rub').run({ ...C.ctx(), s: base }, args);
    if (ops.length) { trial = O.applyAll(base, ops); front(); }
    stale = true;
  }
  function rubEnd() {
    const l = rubbed.path; rubbed = null;
    const some = trial; trial = null; tween = null;
    if (some) run('chalk.rub', { path: l, ...size() });
    shapes = new Map();
    settle(); changed();
  }
  // ---------------------------------------------------------------- choosing marks, and moving them
  /** the mark under a place, of a track: its number, -1 none */
  function markAt(t, x, y, near = coarse.matches ? 20 : 11) {
    const drum = song().tracks[t].mode === 3, up = drum ? drumPlace(t).y : Yp;
    let best = -1, far = near;
    for (const r of K.all(song(), t)) {
      const z = shapeOf(r), l = z.hold ? z.hold.flatMap(q => [[q.at, q.c], [q.to, q.c]]) : z.path || z.dots, seg0 = z.hold ? 2 : 1;
      for (let i = 0; i < l.length; i += seg0) {
        const a = [X(l[i][0]), up(l[i][1])], b = l[i + 1] && (z.path || z.hold) ? [X(l[i + 1][0]), up(l[i + 1][1])] : a, ux = b[0] - a[0], uy = b[1] - a[1], u = ux * ux + uy * uy, f = u ? clamp(((x - a[0]) * ux + (y - a[1]) * uy) / u, 0, 1) : 0, d = Math.hypot(x - a[0] - f * ux, y - a[1] - f * uy);
        if (d < far) { far = d; best = r.i; }
      }
    }
    return best;
  }
  /** the chosen marks' frame on the page, where they are seen: [x0, y0, x1, y1] */
  function frame(s = inHand()) {
    if (!sel.length) return null;
    const out = [1e9, 1e9, -1e9, -1e9];
    for (const r of K.all(s, T())) if (sel.includes(r.i)) { const z = shapeOf(r); for (const [a, b] of [...z.path || [], ...z.dots, ...(z.hold || []).flatMap(q => [[q.at, q.c], [q.to, q.c]])]) { const x = X(a), y = Y(b); out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], y); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], y); } }
    return out[0] > 1e8 ? null : [out[0] - 10, out[1] - 10, out[2] + 10, out[3] + 10];
  }
  const onEdge = (x, y) => { const b = frame(), r = coarse.matches ? 24 : 12; return b && Math.abs(x - b[2]) < r && Math.abs(y - (b[1] + b[3]) / 2) < r + 8; };
  function pick(x, y, e) {
    if (onEdge(x, y)) { const l = sel.map(i => ink().strokes[i]), b = K.box(l); move = { x, y, wide: (b.x1 - b.x0) / K.FINE, stretch: true, args: null }; return; }
    let i = markAt(T(), x, y);
    if (i < 0) {
      // (a mark of another chalk: that chalk is taken up)
      const t = K.drawn(song()).filter(q => q !== T() && !K.of(song().tracks[q]).hide).find(q => markAt(q, x, y) >= 0);
      if (t != null) { take({ t }); i = markAt(t, x, y); }
    }
    const b = frame(), inside = b && x > b[0] && x < b[2] && y > b[1] && y < b[3];
    if (i >= 0 && e.shiftKey) sel = sel.includes(i) ? sel.filter(q => q !== i) : [...sel, i];
    else if (i >= 0 && !sel.includes(i)) sel = [i];
    if (i >= 0 || inside) move = { x, y, args: null }; else { sel = []; box0 = { x, y, x1: x, y1: y }; }
    show(); stale = true;
  }
  function pickMove(x, y, e) {
    if (box0) { Object.assign(box0, { x1: x, y1: y }); stale = true; return; }
    if (!move.args && Math.hypot(x - move.x, y - move.y) < 5) return;
    const k = L.of(track()), grid = k.time > 0 && !e.altKey ? k.grid : 0, d = (x - move.x) / view.px, by = grid ? Math.round(d / grid) * grid : d;
    if (move.stretch) move.args = { wide: clamp((move.wide + by) / Math.max(.25, move.wide), .1, 16) };
    else { const up = drums() ? Math.round((move.y - y) / view.dh) * 100 : (move.y - y) / view.py; const l = sel.map(i => ink().strokes[i]), b = K.box(l); move.args = { by: clamp(by, -b.x0 / K.FINE, long() - b.x1 / K.FINE), up: e.shiftKey ? 0 : clamp(up, -b.y0, 12700 - b.y1) }; }
    const args = { t: T(), list: sel, ...move.args };
    trial = O.applyAll(song(), C.get('chalk.change').run({ ...C.ctx(), s: song() }, args));
    front(); stale = true;
  }
  function pickEnd() {
    if (box0) {
      const b = [Math.min(box0.x, box0.x1), Math.min(box0.y, box0.y1), Math.max(box0.x, box0.x1), Math.max(box0.y, box0.y1)];
      box0 = null;
      sel = K.all(song(), T()).filter(r => { const z = shapeOf(r); return [...z.path || [], ...z.dots, ...(z.hold || []).flatMap(q => [[q.at, q.c], [q.to, q.c]])].some(([u, v]) => { const x = X(u), y = Y(v); return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]; }); }).map(r => r.i);
    } else if (move?.args) {
      const args = move.args; trial = null; shapes = new Map();
      run('chalk.change', { list: sel, ...args });
    }
    move = null; trial = null;
    changed();
  }

  // ---------------------------------------------------------------- two fingers, or the wheel, move the paper
  const two = () => [...pointers.values()].slice(0, 2);
  function navFrom() {
    const l = two(), [a, b = a] = l, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    nav = { n: l.length, x: atX(cx), y: atY(cy), px: view.px, py: view.py, dh: view.dh, wx: Math.abs(a[0] - b[0]), wy: Math.abs(a[1] - b[1]) };
  }
  /** a place of the music put at a place of the page */
  function put(x, y, cx, cy) {
    view.x = x - (cx - LEFT()) / view.px;
    if (drums()) view.dy = y / 100 * view.dh - height + cy; else view.mid = y + (cy - TOP() - paperHigh() / 2) / view.py;
    keepIn(); if (!drums()) mids.set(T(), view.mid);
    soon();
  }
  function navTo() {
    const [a, b = a] = two(), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    if (nav.n > 1) {
      // (fingers apart across the paper stretch the time, fingers one over the other the pitch)
      if (nav.wx > 50) view.px = clamp(nav.px * Math.max(30, Math.abs(a[0] - b[0])) / nav.wx, .6, 64);
      if (nav.wy > 50) { const f = Math.max(30, Math.abs(a[1] - b[1])) / nav.wy; if (drums()) view.dh = nav.dh * f; else view.py = clamp(nav.py * f, .05, 1.2); }
    }
    put(nav.x, nav.y, cx, cy);
  }
  sheet.addEventListener('wheel', e => {
    e.preventDefault();
    const [x, y] = spot(e), u = atX(x), v = atY(y), k = e.deltaMode ? 30 : 1;
    if (e.ctrlKey || e.metaKey) { const f = Math.exp(-e.deltaY * k * .004); if (e.shiftKey) { view.py *= f; view.dh *= f; } else view.px = clamp(view.px * f, .6, 64); keepIn(); put(u, v, x, y); return; }
    const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX, dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
    view.x += dx * k / view.px;
    if (drums()) view.dy -= dy * k; else view.mid -= dy * k / view.py;
    keepIn(); if (!drums()) mids.set(T(), view.mid); soon();
  }, { passive: false });

  /** the bars in sight are those round a place of the line at the top */
  let going = false;
  const goTo = x => { view.x = (x - LEFT()) / (width - LEFT()) * long() - across() / 2; keepIn(); soon(); };
  function drop() { going = false; hush(); live = null; if (rubbed || move) { trial = null; front(); } rubbed = move = box0 = null; stale = true; show(); }
  sheet.addEventListener('pointerdown', e => {
    if (e.button || nav && pointers.size > 1) return;
    e.preventDefault();
    P.closeMenu();
    sheet.focus({ preventScroll: true });
    const [x, y] = spot(e);
    pointers.set(e.pointerId, [x, y]);
    try { sheet.setPointerCapture(e.pointerId); } catch { /* it is up already */ }
    if (e.pointerType === 'pen') penned = performance.now();
    if (pointers.size > 1) { if (!live || live.far < 26) { drop(); navFrom(); } return; }
    // (with a pen in the hand, a finger or the side of the hand only moves the paper)
    if (e.pointerType === 'touch' && penned && performance.now() - penned < 60000) { navFrom(); return; }
    e0 = e.pointerType;
    if (y < (e.pointerType === 'mouse' ? MAP + 2 : MAP + 6) && across() < long() - .5) { going = true; goTo(x); return; }
    if (y < TOP()) { const bar = clamp(Math.floor(atX(x) / 16), 0, bars() - 1); C.exec('transport.locate', { bar }); say(msg('sheet-from-bar', { bar: bar + 1 })); return; }
    if (atX(x) > long() + .5) { say(msg('sheet-ends')); return; }
    if (tool === 4) { rubbed = { path: [], x, y }; rubTo(x, y); } else if (tool === 5) pick(x, y, e); else begin(x, y, e);
  });
  sheet.addEventListener('pointermove', e => {
    const [x, y] = spot(e);
    if (!pointers.has(e.pointerId)) { if (e.pointerType !== 'touch') { cursor = [x, y]; stale = true; } return; }
    pointers.set(e.pointerId, [x, y]); cursor = null;
    if (nav) return navTo();
    if (going) return goTo(x);
    if (live) { const all = e.getCoalescedEvents?.() ?? []; for (const q of all.length ? all : [e]) onward(...spot(q), q); } else if (rubbed) rubTo(x, y); else if (move || box0) pickMove(x, y, e);
  });
  const up = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (nav) { if (pointers.size) navFrom(); else nav = null; return; }
    if (e.type === 'pointercancel') return drop();
    if (going) going = false; else if (live) lift(); else if (rubbed) rubEnd(); else if (move || box0) pickEnd();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) sheet.addEventListener(type, up);
  sheet.addEventListener('pointerleave', () => { cursor = null; stale = true; });
  // by keyboard: the arrows go from line to line and along the grid, Space puts a dot, Enter begins a line and ends it
  const spotNow = { x: null, y: null }, WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  let typed = null;
  sheet.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = L.of(track()), drum = drums(), way1 = WAY[e.key];
    if (spotNow.x == null || drum !== spotNow.drum) Object.assign(spotNow, { x: Math.ceil(view.x / 4) * 4, y: drum ? 50 : Math.round(view.mid / 100) * 100, drum });
    const lines = drum ? null : L.linesAt(song(), track(), k.to === 'free' ? { ...k, to: 'semi' } : k, spotNow.x);
    if (way1) {
      if (sel.length) { const l = sel.map(i => ink().strokes[i]), b = K.box(l); run('chalk.change', { list: sel, by: way1[0] * (b.x0 + way1[0] * k.grid * K.FINE < 0 ? 0 : k.grid), up: way1[1] * 100 }, 'nudge' + sel.join()); } else {
        spotNow.x = clamp(spotNow.x + way1[0] * k.grid, 0, long());
        if (way1[1]) spotNow.y = drum ? clamp(spotNow.y + way1[1] * 100, 50, rows() * 100 - 50) : lines[clamp(L.nearest(lines, spotNow.y) + way1[1], 0, lines.length - 1)].c;
        else if (!drum) { const now = L.linesAt(song(), track(), k.to === 'free' ? { ...k, to: 'semi' } : k, spotNow.x); spotNow.y = now[L.nearest(now, spotNow.y)].c; }
        if (typed) typed.push([spotNow.x, spotNow.y, 90]);
        cursor = [X(spotNow.x), Y(spotNow.y)];
        if (!drum) { hush(); sounds([keyOf(spotNow.y, spotNow.x)?.n].filter(n => n != null), 80, false); clearTimeout(voice.off); voice.off = setTimeout(hush, 160); } else strike(Math.floor(spotNow.y / 100), 80);
        if (spotNow.x < view.x || spotNow.x > view.x + across()) { view.x = spotNow.x - across() / 2; draw(); }
        stale = true;
      }
    } else if (e.key === ' ' && document.activeElement === sheet) { run('chalk.draw', { strokes: [K.stroke(1, [[spotNow.x, spotNow.y, 90]])] }); spotNow.x = clamp(spotNow.x + k.grid, 0, long()); }
    else if (e.key === 'Enter') { if (typed) { const l = typed; typed = null; if (l.length > 1) run('chalk.draw', { strokes: [K.stroke(Math.min(tool, 3), l)] }); } else typed = [[spotNow.x, spotNow.y, 90]]; }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { if (run('chalk.remove', { list: sel })) { sel = []; changed(); } }
    else if (e.key === 'Escape' && (sel.length || typed)) { sel = []; typed = null; changed(); } else return;
    e.preventDefault(); e.stopPropagation();
  });

  // ================================================================ every frame: the mark being made, what sounds, and the hand itself
  let playing = false, lastAt = -1;
  function over() {
    const g = clear(liveEl), t = T(), pen = art.crayon(g, colourOf(t)), step = A.playing() ? M.heardSteps() : -1, light = paperKind ? '#1c1e21' : '#fffdf2';
    g.save(); clip(g);
    if (live) {
      g.globalAlpha = tool === 2 ? .5 : 1;
      if (tool === 2) { const l = live.px, w = q => 5 + 16 * q[2] / 127; if (l.length > 1) pen.wash(l.map(q => [q[0], q[1] - w(q)]), l.map(q => [q[0], q[1] + w(q)])); else pen.dab(l[0][0], l[0][1], 127, 1.5); }
      else if (live.px.length < 2 || live.far < 4) pen.dab(live.px[0][0], live.px[0][1], live.px[0][2]);
      else if (tool === 1) { const every = Math.max(9, L.of(track()).grid * view.px); let next = -1; for (const q of live.px) if (next < 0 || Math.abs(q[0] - next) >= every) { pen.dab(q[0], q[1], q[2]); next = q[0]; } }
      else pen.line(live.px);
      g.globalAlpha = 1;
    }
    // what sounds is lit
    if (step >= 0) {
      const s = song(), solo = s.tracks.some(tr => tr.solo);
      for (const u of K.drawn(s)) {
        const tr = s.tracks[u], c = K.of(tr); if (c.hide || tr.mute || solo && !tr.solo) continue;
        const drum = tr.mode === 3, place = drumPlace(u), y = drum ? place.y : Yp, own = u === t, glow = art.crayon(g, light, own ? 1.15 : .85);
        for (const r of K.all(s, u)) for (const z of r.notes) {
          const tail = drum || r.dots ? 1.2 : 0; if (step < z.at || step > z.at + Math.max(z.len, tail)) continue;
          const f = clamp((step - z.at) / Math.max(tail, .01), 0, 1), v = z.pad != null ? z.pad * 100 + 50 : z.c;
          if (tail) { g.globalAlpha = 1 - f; if (drum) glow.tick(X(z.at), y(v), z.v, place.room * 1.1); else glow.dab(X(z.at), y(v), z.v, 1.5); }
          else if (r.bands) { g.globalAlpha = .5; const a = X(Math.max(z.at, step - 2)), b = X(step); glow.wash([[a, y(v) - 1], [b, y(v) - 7]], [[a, y(v) + 1], [b, y(v) + 7]]); }
          else if (r.path) { const l = r.path.filter(q => q[0] > step - 1.6 && q[0] <= step).map(q => [X(q[0]), y(q[1]), q[2]]); g.globalAlpha = .95; if (l.length > 1) glow.line(l); }
        }
      }
      g.globalAlpha = 1;
      const x = X(step); g.fillStyle = paperKind ? 'rgba(40,30,60,.7)' : 'rgba(255,250,225,.75)'; g.fillRect(x, TOP(), 1.5, height);
    }
    // the marks that are chosen
    const b = sel.length && frame();
    if (b) { g.strokeStyle = light; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.strokeRect(...[b[0], b[1], b[2] - b[0], b[3] - b[1]]); g.setLineDash([]); g.fillStyle = light; g.beginPath(); g.roundRect(b[2] - 4, (b[1] + b[3]) / 2 - 13, 8, 26, 3); g.fill(); }
    if (box0) { g.strokeStyle = light; g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeRect(box0.x, box0.y, box0.x1 - box0.x, box0.y1 - box0.y); g.setLineDash([]); }
    if (typed) { pen.line(typed.concat([[spotNow.x, spotNow.y, 90]]).map(q => [X(q[0]), Y(q[1]), q[2]])); }
    const hover = rubbed ? [rubbed.x, rubbed.y] : cursor;
    if (hover && tool === 4) { g.strokeStyle = light; g.lineWidth = 1.5; g.beginPath(); g.arc(hover[0], hover[1], RUB(), 0, Math.PI * 2); g.stroke(); }
    else if (hover && tool < 4) { g.fillStyle = colourOf(t); g.globalAlpha = .8; g.beginPath(); g.arc(hover[0], hover[1], 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    g.restore();
    if (step >= 0) { g.fillStyle = light; g.beginPath(); const x = X(step); if (x >= LEFT() - 2) { g.moveTo(x - 5, TOP() - 8); g.lineTo(x + 6, TOP() - 8); g.lineTo(x + .75, TOP()); g.fill(); } }
  }
  function tick(now) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden || !width) return;
    if (playing !== !!A.playing()) { playing = !!A.playing(); stale = true; show(); }
    if (now > until && line.textContent) write(line, '');
    if (tween) { const f = clamp((performance.now() - tween.began) / 240, 0, 1); tween.f = 1 - (1 - f) ** 3; if (f >= 1) tween = null; front(); }
    // (the paper is turned when the song comes to its edge, unless a hand is on it)
    if (playing && !live && !nav && !move && !rubbed && pointers.size === 0) { const at = M.heardSteps(); if (at !== lastAt && at < long() && (at > view.x + across() || at < view.x - .5) && Math.abs(at - lastAt) < 64) { view.x = Math.floor(at / 16) * 16; keepIn(); due = true; } lastAt = at; }
    if (due) { due = false; draw(); }
    if (playing || stale) { stale = false; over(); }
  }

  const observer = new ResizeObserver(([entry]) => {
    const first = !width;
    ({ width, height } = entry.contentRect);
    dpr = Math.min(2, root.devicePixelRatio || 1);
    if (first) {
      view.px = (width - LEFT()) / (16 * Math.min(bars(), width < 700 ? 2 : 8));
      view.py = clamp(paperHigh() / (width < 700 ? 2600 : 3200), .05, 1.2);
      look();
      if (A.chalk.go) { view.x = A.chalk.go.bar * 16; keepIn(); delete A.chalk.go; }
    }
    layChalks();
    draw();
  });
  observer.observe(sheet);
  function listen(why) {
    if (why === 'load') { shapes = new Map(); mids.clear(); start(); }
    if (hand.t != null && !playable(hand.t)) start();
    trial = null;
    const n = ink().strokes.length; sel = sel.filter(i => i < n);
    settle(fresh);
    changed();
  }
  function start() {
    const l = drawn().filter(t => K.of(M.song.tracks[t]).strokes.length), go = A.chalk.go, at = go?.t ?? host?.selectedTrack?.() ?? C.ctx().t;
    hand = l.length ? { t: l.includes(at) ? at : l[0] } : C.can('chalk.new', { kind: 'melody' }) ? { fresh: 'melody' } : { t: playable(at) ? at : Math.max(0, M.song.tracks.findIndex((_, t) => playable(t))) };
    recent = l;
  }
  function dispose() {
    cancelAnimationFrame(own.frame);
    hush();
    const left = drawn().filter(t => !K.saved(M.song, t));
    A.audition.hold('chalk');
    M.flush?.();
    observer.disconnect();
    removeEventListener('blur', drop);
    const list = root.S88Doc.listeners, i = list.indexOf(listen);
    if (i >= 0) list.splice(i, 1);
    if (left.length) host?.toast?.(msg('sheet-left', { tracks: left.map(nameOf).join(', ') }));
  }
  const own = page = { box, dispose, frame: 0 };
  root.S88Doc.listeners.push(listen);
  addEventListener('blur', drop);
  listenIn(); settle(); show();
  // (the sounds of the new chalks, and the scales of the world, come after the page)
  A.chalk.ready().then(() => { if (page !== own) return; madeOf = heardOf = null; if (!drawn().length && hand.t != null && C.can('chalk.new', { kind: 'melody' })) take({ fresh: 'melody' }); else { listenIn(); changed(); } });
  A.worldReady?.().then(() => { if (page === own) show(); });
  page.frame = requestAnimationFrame(tick);
}

root.S88HandSheet = { mount, stop };
})(window);
