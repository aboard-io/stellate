// The unified Handwriting Canvas (docs/HANDWRITING.md): whole tracks, drum grids, and duplicable Pieces of Paper
// together on one zoomable musical canvas. Every change goes through ui/os/app/chalk.js, ui/os/app/handwriting.js,
// and ui/os/app/lock.js. Drawing primitives live in ui/handwriting-art.js.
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

function audioLinks(tr,t,mark,host) {
  tr.clips?.forEach((clip,i) => {
    mark('clip-' + t + '-' + i,clip.name || msg('deck-audio',{n:i+1}),
      () => host?.openCard?.(t,'clip' + t + '.' + i,clip.at));
  });
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88App: A, S88C: C, S88Ops: O, S88Edits: E, S88Chalk: K, S88Lock: L, S88Cells: Cells, S88Plain: P, S88HandArt: art, S88LockPick: Pick, S88HandSticky: Sticky } = root;
  const { h } = P, calm = root.matchMedia('(prefers-reduced-motion: reduce)'), coarse = root.matchMedia('(pointer: coarse)');
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), mix = (a, b, f) => a + (b - a) * f;
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const papers = () => A.hand.boards(M.song);

  // ================================================================ state
  const T_SLICE = 4, T_RUB = 5, T_SEL = 6;
  let paperKind = 0, tool = 0, hand = null, sel = [], recent = [];
  let rubMode = 'slice', rubSize = 1, rubAll = false, stickyOn = true;
  let followPlay = true, sliceGrid = 'song', sliceCut = null, songNoteDrag = null, selNote = null;
  let paperOverlay = null, paperCtrl = null, paperPreviewFn = null;
  let chordRects = [], txRects = [], stickyBtnRect = null, stickyHover = -1, chordDrag = null;
  const playable = t => { const tr = M.song.tracks[t]; return !!tr && tr.mode !== 4 && tr.host?.id !== 'tabletop'; };
  const drawn = () => M.song.tracks.flatMap((tr, t) => (tr.chalk || tr.stickies?.length) && playable(t) ? [t] : []);
  const allSongTracks = () => M.song.tracks.flatMap((tr, t) => (playable(t) ? [t] : []));

  let madeOf = null;
  function song() {
    if (!hand?.fresh) return M.song;
    if (madeOf?.s !== M.song || madeOf.kind !== hand.fresh) {
      const ops = C.can('chalk.new', { kind: hand.fresh }) ? C.get('chalk.new').run({ ...C.ctx(), s: M.song }, { kind: hand.fresh }) : null;
      madeOf = { s: M.song, kind: hand.fresh, is: ops ? O.applyAll(M.song, ops) : null };
    }
    return madeOf.is || M.song;
  }
  const T = () => (hand.fresh ? song().tracks.length - 1 : hand.t);
  const track = () => song().tracks[T()] || song().tracks[0];
  const drums = () => track()?.mode === 3;
  const ink = () => ({ ...K.of(track()), ...track()?.chalk ? {} : { how: A.chalk.howOf(track()) } });
  const nice = n => (n === n.toUpperCase() ? n.charAt(0) + n.slice(1).toLowerCase() : n);
  const nameOf = t => nice(song().tracks[t]?.name ?? '');
  const colorOf = t => art.color(t, paperKind);

  // ================================================================ single audition hold (chalk + pending paper)
  let heardOf = null;
  const heard = s => {
    // Only live audition needs a temporary instrument for the first stroke.
    const source = paperOverlay ? s : song();
    if (heardOf?.of !== source || heardOf.paper !== paperPreviewFn) {
      heardOf = { of: source, paper: paperPreviewFn, is: K.played(paperPreviewFn ? paperPreviewFn(source) : source) };
    }
    return heardOf.is;
  };
  const listenIn = () => {
    // (the last notes of a take are still on their way: the next frame asks again)
    if (M.unheard?.() && !A.audition.holds('chalk')) return;
    const tr = M.song.tracks[0], p = tr.cur ?? 0;
    A.audition.hold('chalk', { t: 0, p, pat: tr.patterns[p], stays: true, always: true, play: heard, exportSong: K.played });
  };
  const setPaperPreview = fn => {
    paperPreviewFn = fn || null;
    heardOf = null;
    listenIn();
  };

  // ================================================================ live voice preview
  const REACH = 48;
  const voice = { t: -1, on: [], base: 0, bend: null };
  function hush() {
    clearTimeout(voice.off);
    voice.sample = voice.bend = null;
    for (const n of voice.on) M.noteOff(voice.t, n);
    voice.on = [];
  }
  function sounds(keys, v) {
    const t = T(), old = voice.on, was = voice.t;
    for (const n of keys) if (was !== t || !old.includes(n)) M.noteOn(t, n, clamp(Math.round(v * (A.playing() ? .6 : 1)), 1, 127));
    for (const n of old) if (was !== t || !keys.includes(n)) M.noteOff(was, n);
    voice.t = t;
    voice.on = keys;
  }
  const keyOf = (c, x) => L.write(song(), { ...track(), follow: 'OFF' }, x, c);
  function strike(pad, v) { const t = T(); M.noteOn(t, pad, Math.round(v * (A.playing() ? .6 : 1))); setTimeout(() => M.noteOff(t, pad), 140); }
  let struck = null;
  function audition(x, y, p, begins) {
    const s = song(), Q = K.paper(s, T()), k = Q.lock;
    if (Q.drum) {
      const pad = clamp(Math.floor(y / 100), 0, Q.rows - 1), grid = tool === 2 ? k.grid / 2 : k.grid, turn = tool === 3 && turned(y, 25);
      if (begins || turn || (tool !== 3 && Math.abs(x - struck) >= grid)) { struck = x; strike(pad, p); }
      return;
    }
    const lines = L.linesAt(s, Q.tr, k, x), semi = lines.length ? lines : L.linesAt(s, Q.tr, { ...k, to: 'semi' }, x);
    if (tool === 2) {
      const own = k.to === 'free' ? { ...k, to: 'key' } : k, r = K.read({ ...Q, lock: { ...own, time: 0 } }, K.stroke(2, [[x, y, p], [x + .6, y, p]]));
      return sounds([...new Set(r.notes.map(z => keyOf(z.c, x)?.n).filter(n => n != null))], p * .86);
    }
    if (tool === 1 || tool === 3) {
      if (begins || (tool === 1 ? Math.abs(x - struck) >= k.grid : turned(y, 40))) {
        struck = x; hush();
        const n = keyOf(semi[L.nearest(semi, y)].c, x)?.n;
        if (n != null) { sounds([n], p); if (tool === 1) voice.off = setTimeout(hush, 160); }
      }
      return;
    }
    const slide = Q.how === 'slide' && typeof M.pitchBend === 'function';
    if (!slide) { const n = keyOf(semi[L.nearest(semi, y)].c, x)?.n; if (n != null) sounds([n], p); return; }
    const c = L.pull(lines, y, k.pull);
    if (begins || !voice.on.length) { const w = keyOf(c, x); if (!w) return; voice.base = c - w.off; sounds([w.n], p); }
    voice.bend = clamp((c - voice.base) / 100, -REACH, REACH);
  }
  const way = { y: 0, d: 0 };
  function turned(y, least) { const d = Math.sign(y - way.y); if (Math.abs(y - way.y) < least) return false; const yes = d !== way.d; way.d = d; way.y = y; return yes; }

  // ================================================================ DOM
  const canvases = ['ground', 'rule', 'back', 'ink', 'live', 'heads'].map(c => h('canvas', { class: 'hs-' + c, 'aria-hidden': 'true' }));
  const [groundEl, ruleEl, backEl, inkEl, liveEl, headsEl] = canvases;
  const line = h('div', { class: 'hw-line hs-line' }), speech = h('div', { class: 'hw-read', role: 'status', 'aria-atomic': 'true' });
  const hint = h('div', { class: 'hw-hint hs-hint' }, h('span', null, msg('sheet-hint')), h('small', null, msg('sheet-hint-more')));
  const paperLayer = h('div', { class: 'hs-paper-wrap', hidden: true });
  const sheet = h('div', { class: 'hs-sheet', role: 'application', tabindex: 0, 'aria-label': msg('sheet-title'), 'aria-description': msg('sheet-help') }, canvases, hint, line, speech);
  let notePick = null, railKey = [];
  const rail = h('div', { class: 'hs-note-rail', role: 'group', 'aria-label': msg('sticky-put') });
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'contextmenu']) rail.addEventListener(type, e => {
    e.stopPropagation();
    if (type === 'contextmenu') e.preventDefault();
  });
  const targets = h('div', { class: 'hs-targets' });
  sheet.append(targets, rail);
  let until = 0;
  const say = text => { write(speech, text); write(line, text); until = performance.now() + 4200; };
  const button = (key, label, onclick, more = {}) => h('button', { class: 'pl-b', 'data-k': key, type: 'button', onclick, ...more }, label);
  const sign = (key, name, label, onclick, more) => button(key, P.icon(name, 18), onclick, { 'aria-label': label, title: label, class: 'pl-b hs-sign', ...more });

  let steps = 0;
  function run(id, args = {}, merge = 'chalk' + ++steps) {
    if (hand.fresh) {
      const a = { kind: hand.fresh };
      if (!C.can('chalk.new', a)) { say(C.whyNot('chalk.new', a)); return false; }
      if (C.exec('chalk.new', a, { merge }) === false) return false;
      take({ t: M.song.tracks.length - 1 }, true);
    }
    const a = { t: hand.t, ...args };
    if (!C.can(id,a)) { say(C.whyNot(id,a)); return false; }
    if (C.exec(id,a,{merge}) === false) { say(A.chalk.why() || C.whyNot(id,a)); return false; }
    return true;
  }
  function take(next, quiet) {
    closePaper();
    hush();
    notePick = null;
    selNote = null;
    hand = next;
    sel = [];
    if (next.t != null) { recent = [next.t, ...recent.filter(t => t !== next.t)]; M.select?.(next.t); host?.changed?.(next.t); }
    if (!quiet) { listenIn(); look(); }
    changed();
  }

  // ---------------------------------------------------------------- Piece of Paper overlay inside Canvas
  function openPaper({ track: pt = -1, fresh = false } = {}) {
    hush();
    closePaper();
    for (const child of box.children) if (child !== paperLayer) child.inert = true;
    paperLayer.hidden = false;
    paperOverlay = { t: pt, fresh, sources: new Map() };
    paperCtrl = root.S88HandPaper.mount(paperLayer, host, {
      track: pt >= 0 ? pt : undefined,
      fresh,
      onPreview: setPaperPreview,
      onTrack(nextT, source) {
        if (!paperOverlay) return;
        if (source != null) paperOverlay.sources.set(tracks[nextT].id, tracks[source].id);
        paperOverlay.t = nextT;
        paperOverlay.fresh = false;
        recent = [nextT, ...recent.filter(x => x !== nextT)];
        changed();
      },
      onClose() { closePaper(); changed(); sheet.focus({ preventScroll: true }); },
      onToast: say,
    });
    box.dataset.paperOpen = 'true';
    show();
    draw();
  }
  function closePaper() {
    if (!paperOverlay && !paperCtrl) return;
    paperOverlay = null;
    paperCtrl = null;
    root.S88HandPaper.stop();
    paperPreviewFn = null;
    paperLayer.hidden = true;
    for (const child of box.children) child.inert = false;
    paperLayer.replaceChildren();
    delete box.dataset.paperOpen;
    heardOf = null;
    listenIn();
  }
  // clicking outside the floating paper card pins it back to the canvas
  paperLayer.addEventListener('pointerdown', e => {
    if (e.target === paperLayer) { closePaper(); changed(); }
  });

  // ---------------------------------------------------------------- top bar
  const undo = sign('undo', 'undo', msg('sheet-undo'), () => { C.exec('edit.undo'); });
  const redo = sign('redo', 'redo', msg('app-redo'), () => { C.exec('edit.redo'); });
  const zoomOut = sign('zoom-out', 'zoomout', msg('sheet-zoom-out'), () => zoomBy(1 / 1.45));
  const zoomIn = sign('zoom-in', 'zoomin', msg('sheet-zoom-in'), () => zoomBy(1.45));
  const zoomFit = button('zoom-fit', [h('span', { class: 'full' }, msg('sheet-zoom-fit')), h('span', { class: 'short' }, msg('sheet-zoom-fit-short'))], () => fitAll(), { 'aria-label': msg('sheet-zoom-fit'), title: msg('sheet-zoom-fit') });
  const zoomGrp = h('div', { class: 'hs-zoom', role: 'group', 'aria-label': msg('notes-zoom') }, zoomOut, zoomIn, zoomFit);

  const loop = button('loop', [P.icon('loop', 18), h('span')], () => {
    if (loop.getAttribute('aria-pressed') === 'true') { C.exec('transport.loopOff'); if (A.playing()) C.exec('transport.stop'); show(); return; }
    let from, to;
    if (sel.length) {
      const b = K.box(sel.map(i => ink().strokes[i]).filter(Boolean));
      from = clamp(Math.floor(b.x0 / K.FINE / 16), 0, bars() - 1);
      to = clamp(Math.ceil(b.x1 / K.FINE / 16), from + 1, bars());
    } else {
      from = clamp(Math.round(Math.max(0, view.x) / 16), 0, bars() - 1);
      to = clamp(Math.round(Math.min(long(), Math.max(0, view.x) + across()) / 16), from + 1, bars());
    }
    M.start?.();
    C.exec('transport.loopBars', { from, to });
    C.exec('transport.from', { bar: from });
    show();
  }, { title: msg('sheet-loop-tip') });
  const paperBtn = sign('paper', 'paper', msg('sheet-paper'), () => { paperKind = 1 - paperKind; box.dataset.paper = paperKind; lookOf = ''; changed(); });

  const viewRange = () => [clamp(Math.floor(Math.max(0, view.x) / 16) * 16, 0, long()), clamp(Math.ceil(Math.min(long(), Math.max(0, view.x) + across()) / 16) * 16, 16, long())];
  function clearMenu(at) {
    const hasInk = ink().strokes.length > 0, can = (/** @type {CommandArgs} */ a) => C.can('chalk.remove', a);
    const [va, vb] = viewRange();
    const items = [];
    if (paperOverlay && paperOverlay.t >= 0) {
      const hasPaper = A.hand.board(M.song, paperOverlay.t).strokes.length > 0;
      items.push({ label: msg('hand-clean'), bad: true, off: !hasPaper, go: () => { C.exec('hand.wipe', { t: paperOverlay.t }); say(msg('hand-read-wiped')); changed(); } });
      items.push('-');
    }
    items.push(
      { label: msg('sheet-clear-sel'), off: !sel.length, go: () => { if (run('chalk.remove', { list: sel })) { sel = []; say(msg('sheet-cleared')); changed(); } } },
      { label: msg('sheet-clear-view', { from: va / 16 + 1, to: Math.max(va / 16 + 1, vb / 16) }), off: !hasInk, go: () => { if (run('chalk.remove', { from: va, to: vb })) { sel = []; say(msg('sheet-cleared')); changed(); } } },
    );
    if (drums()) {
      const pad = clamp(Math.floor((spotNow.y ?? 50) / 100), 0, rows() - 1), pn = padName(pad);
      items.push({ label: msg('sheet-clear-pad', { pad: pn }), off: !can({ t: T(), pad }), go: () => { if (run('chalk.remove', { pad })) { sel = []; say(msg('sheet-cleared')); changed(); } } });
    }
    items.push(
      '-',
      { label: msg('sheet-clear-track', { name: nameOf(T()) }), bad: true, off: !C.can('chalk.remove', { t: T() }), go: () => { if (run('chalk.remove')) { sel = []; say(msg('sheet-cleared')); changed(); } } },
      { label: msg('sheet-clear-all'), bad: true, off: !can({ all: true }), go: () => { if (C.can('chalk.remove', { all: true })) { C.exec('chalk.remove', { all: true }); sel = []; say(msg('sheet-cleared')); changed(); } } },
    );
    P.menu(at, items, { label: msg('sheet-clear') });
  }
  const clearBtn = button('clear-menu', [P.icon('bin', 16), h('span', { class: 'full' }, msg('sheet-clear'))], () => clearMenu(clearBtn), { title: msg('sheet-clear'), 'aria-haspopup': 'menu', 'aria-label': msg('sheet-clear') });

  // ---------------------------------------------------------------- chalk & paper tray
  const chalks = h('div', { class: 'hs-chalks', role: 'group', 'aria-label': msg('sheet-chalks') });
  const stub = t => h('i', { class: 'hs-stub', style: { '--c': colorOf(t) } });
  const paperStub = () => h('i', { class: 'hs-paper-stub', 'aria-hidden': 'true' });

  function duplicateChalk(t) {
    const src = M.song.tracks[t], ink0 = K.of(src);
    if (!ink0.strokes.length) return say(msg('chalk-none'));
    if (!C.can('track.duplicate', { t })) return say(C.whyNot('track.duplicate', { t }));
    if (C.exec('track.duplicate', { t }) === false) return;
    const nt = t + 1;
    take({ t: nt });
    say(msg('sheet-duplicated-chalk', { name: nameOf(nt) }));
  }
  function chalkMenu(at, t) {
    const s = M.song, tr = s.tracks[t], c = { ...K.of(tr), ...tr.chalk ? {} : { how: A.chalk.howOf(tr) } };
    const [va, vb] = viewRange();
    P.menu(at, [
      ...tr.mode === 3 ? [] : [{ head: msg('sheet-how') }, ...['slide', 'keys'].map(how => ({ label: msg('sheet-' + how), on: c.how === how, go: () => run('chalk.set', { how }) })), '-'],
      ...tr.mode === 3 ? [] : [
        { label: msg('sheet-octave-up'), off: !c.strokes.length, go: () => run('chalk.change', { up: 1200 }) },
        { label: msg('sheet-octave-down'), off: !c.strokes.length, go: () => run('chalk.change', { up: -1200 }) },
      ],
      { label: msg('sheet-dup-chalk'), off: !c.strokes.length, go: () => duplicateChalk(t) },
      { label: msg('sheet-hide'), check: true, on: !!c.hide, go: () => run('chalk.set', { hide: !c.hide }) },
      { label: msg('sheet-mute'), check: true, on: !!tr.mute, go: () => { C.exec('track.mute', { t }); show(); } },
      { label: msg('sheet-solo'), check: true, on: !!tr.solo, go: () => { C.exec('track.solo', { t }); show(); } },
      '-',
      { label: msg('sheet-clear-view', { from: va / 16 + 1, to: Math.max(va / 16 + 1, vb / 16) }), off: !c.strokes.length, go: () => { run('chalk.remove', { from: va, to: vb }); sel = []; changed(); } },
      { label: msg('sheet-wipe'), bad: true, off: !c.strokes.length, go: () => run('chalk.remove') },
    ], { label: nameOf(t) });
  }
  const more = button('more-chalks', [P.icon('plus', 18), h('span')], () => {
    const pList = papers(), out = drawn().filter(t => !shownChalks.includes(t) && !pList.includes(t));
    const listed = new Set([...drawn(), ...pList, hand.t]);
    const others = allSongTracks().filter(t => !listed.has(t));
    P.menu(more, [
      out.length && { head: msg('sheet-more-drawn') }, ...out.map(t => ({ label: nameOf(t), go: () => take({ t }) })),
      pList.length && { head: msg('hand-papers') }, ...pList.map(t => ({ label: nameOf(t), go: () => openPaper({ track: t }) })),
      { head: msg('sheet-new') },
      { label: msg('chalk-box-paper'), go: () => openPaper({ fresh: true }) },
      ...A.chalk.BOX.map(kind => ({ label: A.chalk.name(kind), off: !C.can('chalk.new', { kind }), go: () => take({ fresh: kind }) })),
      others.length && { head: msg('sheet-song-tracks') }, ...others.map(t => ({ label: nameOf(t), go: () => take({ t }) })),
    ], { label: msg('sheet-more-chalks') });
  }, { title: msg('sheet-more-chalks'), 'aria-haspopup': 'menu' });

  let shownChalks = [];
  const STARTERS = ['melody', 'chords', 'bass', 'drums'];
  function layChalks() {
    const all = allSongTracks(), pList = papers(), wide = el.clientWidth || root.innerWidth, room = wide < 700 ? 4 : 24;
    const nonPaper = all.filter(t => !pList.includes(t));
    const list = hand.t != null && !nonPaper.includes(hand.t) && !pList.includes(hand.t) ? [...nonPaper, hand.t] : nonPaper;
    shownChalks = list.length <= room ? list : [...new Set([hand.t, ...recent, ...list])].filter(t => list.includes(t)).slice(0, room).sort((a, b) => a - b);
    const showStarters = !list.length && !pList.length;
    const starters = showStarters ? STARTERS : (hand.fresh && !paperOverlay ? [hand.fresh] : []);
    const solo = M.song.tracks.some(tr => tr.solo);
    const focus = root.document.activeElement?.dataset?.k;

    const chalkBtns = shownChalks.map(t => {
      const tr = M.song.tracks[t], c = K.of(tr), on = !paperOverlay && hand.t === t, quiet = tr.mute || solo && !tr.solo;
      const says = [nameOf(t), quiet && msg('sheet-quiet'), c.hide && msg('sheet-hidden')].filter(Boolean).join(', ');
      return h('button', { type: 'button', class: 'hs-chalk' + (quiet ? ' quiet' : '') + (c.hide ? ' gone' : ''), 'data-k': 'chalk' + t, 'aria-pressed': String(on), 'aria-label': says, title: on ? msg('sheet-chalk-more') : says, onclick: e => (on ? chalkMenu(e.currentTarget, t) : take({ t })) },
        stub(t), h('span', null, nameOf(t)), tr.solo ? h('b', null, 'S') : tr.mute ? h('b', null, 'M') : null, on && P.icon('down', 12));
    });
    const paperBtns = pList.slice(0, wide < 700 ? 2 : 8).map(t => {
      const tr = M.song.tracks[t], on = !!paperOverlay && paperOverlay.t === t, quiet = tr.mute || solo && !tr.solo;
      return h('button', { type: 'button', class: 'hs-chalk hs-paper-pill' + (quiet ? ' quiet' : ''), 'data-k': 'paper' + t, 'aria-pressed': String(on), title: msg('hand-paper-tip'), onclick: () => openPaper({ track: t }) },
        paperStub(), h('span', null, nameOf(t)), tr.solo ? h('b', null, 'S') : tr.mute ? h('b', null, 'M') : null, on && P.icon('down', 12));
    });
    const starterBtns = starters.map((kind, i) => {
      const n = song().tracks.length - 1, t = hand.fresh === kind ? n : M.song.tracks.length + i;
      return h('button', { type: 'button', class: 'hs-chalk new', 'data-k': 'new-' + kind, 'aria-pressed': String(!paperOverlay && hand.fresh === kind), title: msg('chalk-about-' + kind), onclick: () => take({ fresh: kind }) }, h('i', { class: 'hs-stub', style: { '--c': colorOf(hand.fresh === kind ? n : t) } }), h('span', null, A.chalk.name(kind)));
    });
    const newPaperBtn = showStarters ? h('button', { type: 'button', class: 'hs-chalk new hs-paper-pill', 'data-k': 'new-paper', 'aria-pressed': String(!!paperOverlay?.fresh), title: msg('chalk-about-paper'), onclick: () => openPaper({ fresh: true }) }, paperStub(), h('span', null, msg('chalk-box-paper'))) : null;

    chalks.replaceChildren(...[...chalkBtns, ...paperBtns, ...starterBtns, newPaperBtn, more].filter(Boolean));
    write(more.lastChild, list.length > shownChalks.length ? msg('sheet-more-count', { count: list.length - shownChalks.length }) : msg('sheet-more'));
    if (focus && !root.document.activeElement?.dataset?.k) chalks.querySelector(`[data-k="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- lock & grid
  start();
  const lock = Pick.row({ song, track: () => T(), set: (args, merge) => run('track.lock', args, merge && 'lock' + merge) });

  // ---------------------------------------------------------------- loop & section navigator
  const loopsBar = h('div', { class: 'hs-loops', role: 'group', 'aria-label': msg('sheet-loops') });
  const spansBySong = new WeakMap();
  function sectionSpans(s = M.song) {
    if (spansBySong.has(s)) return spansBySong.get(s);
    const out = [];
    let atBar = 0;
    (s.sections || []).forEach((sec, k) => {
      const len = (sec.bars || 1) * (sec.repeat || 1);
      const sc = E.sceneOf(s, k);
      out.push({ k, from: atBar, to: atBar + len, bars: len, name: sc?.name || String(k + 1), scene: sc, sec });
      atBar += len;
    });
    spansBySong.set(s,out);
    return out;
  }
  let jumped = null, shownSection = -1;
  function activeSection(s = M.song) {
    if (jumped && jumped.x === view.x && !A.playing() && s.sections[jumped.k])
      return sectionSpans(s)[jumped.k];
    const bar = Math.max(0, Math.floor((A.playing() ? M.heardSteps() : Math.max(0, view.x)) / 16));
    const spans = sectionSpans(s);
    return spans.find(q => bar >= q.from && bar < q.to) || spans[0] || null;
  }
  function jumpSection(sp, zoomTo = false) {
    if (!sp) return;
    if (zoomTo) view.px = clamp((width - LEFT()) / Math.max(16, sp.bars * 16), minPx(), 64);
    view.x = sp.from * 16;
    keepIn();
    jumped = { k:sp.k, x:view.x };
    C.exec('transport.locate', { bar: sp.from });
    draw();
  }
  function changeSound(at,t) {
    const drum = M.song.tracks[t].mode === 3;
    const options = A.chalk.BOX.filter(kind => (kind === 'drums') === drum);
    P.menu(at,options.map(kind => ({
      label:A.chalk.name(kind),
      go() {
        const sound = A.chalk.instrument(kind);
        if (!sound) return say(msg('chalk-waits'));
        A.selectTrack(t);
        if (C.exec('sound.put',{sound}) !== false) changed();
      },
    })),{label:'Instrument'});
  }

  // One compact link for things edited elsewhere. Keep the identifiers,
  // even when several clips, cameras or effects have the same name.
  const roomAt = slot => host?.enter?.({ id:'room', table:'@plate=' + slot });
  function links(s,sec) {
    const list = [];
    const mark = (key,label,go) => list.push(button(key,
      [P.icon('pin',16), h('span',null,label)],go,{title:label}));
    s.tracks.forEach((tr,t) => {
      if (tr.host?.id === 'tabletop') {
        for (const o of tr.host.state.things) if (o.kind === 'camera')
          mark('camera-' + o.slot,'Camera ' + (o.slot+1),() => roomAt(o.slot));
      }
      audioLinks(tr,t,mark,host);
      tr.inserts?.forEach((fx,i) => {
        if (fx?.type && fx.type !== 'OFF')
          mark('fx-' + t + '-' + i,(t+1) + ' · ' + fx.type,() => host?.openCard?.(t,'fx' + t + '.' + i));
      });
      const p = tr.patterns?.[sec?.scene?.pats[t]];
      const words = p?.notes.filter(n => n.w).map(n => n.w);
      if (words?.length) mark('words-' + t,words.join(' ').slice(0,20),
        () => host?.openCard?.(t,'words',sec.from*16,sec.k));
    });
    for (const sq of A.roomSequencers?.(s) || []) {
      if (!sq.printCmd) continue;
      const {cmd,args} = sq.printCmd;
      list.push(button('print-' + sq.id,[P.icon('down',16),'Print ' + sq.title],() => {
        if (!C.can(cmd,args)) return say(C.whyNot(cmd,args));
        C.exec(cmd,args);
      },{title:msg('seq-print-notes')}));
    }
    return list;
  }
  /** A phone, and a long song, show one button for the sections, one for the patterns and one for the rest.
   * Each opens the same choices as a menu. @param {HTMLElement[]} all */
  function folded(all) {
    const narrow = (el.clientWidth || root.innerWidth) < 700;
    const of = name => all.filter(q => q.dataset?.k?.startsWith(name));
    const fold = (key,list,name) => {
      if (list.length < 2) return list;
      const now = list.find(q => q.ariaPressed === 'true');
      return [button(key,[h('span',null,now?.textContent || name),P.icon('down',12)],e => P.menu(e.currentTarget,
        list.map(q => ({ label:q.textContent, check:true, on:q === now, go:() => q.click() })),
        { label:name }),{ title:name, 'aria-label':now ? name + ', ' + now.textContent : name, 'aria-haspopup':'menu' })];
    };
    const sections = of('sec-').filter(q => /^sec-\d+$/.test(q.dataset.k)), patterns = of('pat-');
    if (!narrow && sections.length < 10 && patterns.length < 10) return all;
    const rest = all.filter(q => q.dataset?.k && q.dataset.k !== 'instrument' && !sections.includes(q) && !patterns.includes(q));
    const more = button('loop-more',P.icon('more',18),e => P.menu(e.currentTarget,rest.map(q => {
      const toggle = q.ariaPressed != null;
      return { label:q.textContent, ...(toggle ? { check:true, on:q.ariaPressed === 'true' } : {}),
        go:() => q.click() };
    }),{ label:msg('sheet-loop-more') }),{ title:msg('sheet-loop-more'), 'aria-haspopup':'menu' });
    return [...of('instrument'),...fold('sections',sections,msg('sheet-loop-sections')),
      ...fold('patterns',patterns,msg('sheet-loop-patterns')),more];
  }
  function layLoops() {
    const s = M.song, spans = sectionSpans(s), cur = activeSection(s), t = T(), tr = s.tracks[t];
    const items = [];
    shownSection = cur?.k;
    if (tr && playable(t)) {
      const title = tr.host?.name || tr.patch?.name || tr.name;
      items.push(button('instrument',[P.icon('keys',16),h('span',null,title)],
        e => changeSound(e.currentTarget,t),{ title:'Change instrument', 'aria-haspopup':'menu' }));
    }
    for (const sp of spans) {
      const on = cur && cur.k === sp.k;
      items.push(button('sec-' + sp.k, sp.name + ' (' + sp.bars + 'b)', () => jumpSection(sp, false), {
        'aria-pressed': String(!!on),
        ondblclick: () => jumpSection(sp, true),
      }));
    }
    items.push(button('sec-add', msg('sheet-loop-add'), () => {
      if (C.when('section.add', {})) { C.exec('section.add', {}); changed(); }
    }));
    items.push(h('i', { class: 'hs-loop-sep', 'aria-hidden': 'true' }));
    if (tr && tr.patterns?.length) {
      const curPat = cur?.scene?.pats?.[t] ?? tr.cur ?? 0;
      tr.patterns.forEach((p, pi) => {
        const where = spans.find(sp => sp.scene?.pats?.[t] === pi);
        items.push(button('pat-' + pi, (p.name || 'P' + (pi + 1)), () => {
          if (where) jumpSection(where, true);
          else if (cur && C.when('cell.set', { k: cur.k, t, p: pi })) { C.exec('cell.set', { k: cur.k, t, p: pi }); changed(); }
        }, { 'aria-pressed': String(pi === curPat) }));
      });
      items.push(h('i', { class: 'hs-loop-sep', 'aria-hidden': 'true' }));
    }
    items.push(
      button('loop-follow', msg('sheet-follow'), () => { followPlay = !followPlay; show(); }, { 'aria-pressed': String(followPlay), title: msg('sheet-follow-tip') }),
      button('loop-zoom', msg('sheet-loop-zoom'), () => jumpSection(activeSection(), true)),
      button('loop-open', msg('sheet-loop-open'), () => {
        const sp = activeSection();
        if (sp && host?.openPattern) host.openPattern(sp.k, t);
        else if (sp && C.when('cell.editNotes', { k: sp.k, t })) C.exec('cell.editNotes', { k: sp.k, t });
      }),
      button('loop-repeat', msg('sheet-loop-repeat'), () => {
        const sp = activeSection();
        if (sp && C.when('section.copy', { k: sp.k })) { C.exec('section.copy', { k: sp.k }); changed(); }
      }),
      button('loop-unique', msg('sheet-loop-unique'), () => {
        const sp = activeSection();
        if (sp && C.when('cell.copyNotes', { k: sp.k, t })) { C.exec('cell.copyNotes', { k: sp.k, t, open:false }); changed(); }
      }),
    );
    loopsBar.replaceChildren(...folded([...items,...links(s,cur)]));
  }

  // ---------------------------------------------------------------- tools & contextual action strips
  const TOOLS = ['line', 'dots', 'shade', 'scribble', 'slice', 'rubber', 'select'];
  const SIGNS = {
    line: '<path d="M3 17c4-12 7 4 11-5s5-7 7-7"/>', dots: '<g fill="currentColor" stroke="none"><circle cx="5" cy="16" r="2.200"/><circle cx="12" cy="8" r="2.200"/><circle cx="19" cy="13" r="2.200"/></g>',
    shade: '<path d="M3 14c6-6 12 4 18-4v6c-6 7-12-3-18 4z" fill="currentColor" opacity=".55" stroke="none"/><path d="M3 14c6-6 12 4 18-4"/>', scribble: '<path d="M3 18 6 6l3 12L12 6l3 12L18 6l3 12"/>',
    slice: '<path d="M4 18 20 6M7 7l3 3M14 14l3 3" /><circle cx="6" cy="7" r="2"/><circle cx="6" cy="17" r="2"/>',
    rubber: '<path d="M4 15 13 6l6 6-7 7H8zM9 10l6 6M12 19h8"/>', select: '<path d="M4 4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M4 9V4" /><path d="M10 9l7 4-3 1-1 3z" fill="currentColor"/>',
  };
  const SLICE_GRIDS = [
    ['song', msg('sheet-grid-song'), null, false],
    ['4', '1/4', 4, false],
    ['8', '1/8', 2, false],
    ['16', '1/16', 1, false],
    ['8t', '1/8T', 4 / 3, true],
    ['16t', '1/16T', 2 / 3, true],
  ];
  const sliceOpts = () => {
    const g = SLICE_GRIDS.find(q => q[0] === sliceGrid) || SLICE_GRIDS[0];
    return { ...(g[2] != null ? { grid: g[2] } : {}), ...(g[3] ? { triplets: true } : {}) };
  };
  function doSlice(extra = {}) {
    const before = ink().strokes.length;
    if (!run('chalk.slice', { ...sliceOpts(), ...extra })) return false;
    const after = ink().strokes.length;
    sel = [];
    say(msg('sheet-slice-done', { count: Math.max(1, after - before + 1) }));
    changed();
    return true;
  }
  function doUnslice(extra = {}) {
    if (!run('chalk.unslice', extra)) return false;
    sel = [];
    say(msg('sheet-unslice-done'));
    changed();
    return true;
  }
  const tools = h('div', { class: 'hs-tools', role: 'group', 'aria-label': msg('sheet-tools') }, TOOLS.map((id, i) =>
    h('button', { type: 'button', 'data-k': 'tool-' + id, 'aria-pressed': 'false', title: msg('sheet-' + id + '-tip'), onclick() { tool = i; if (i !== T_SEL) { sel = []; selNote = null; } show(); draw(); } },
      h('span', { html: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIGNS[id]}</svg>` }), msg('sheet-' + id))));

  // Clipboard actions (Cut / Copy / Paste / Duplicate / Select All)
  function doCopy(cut = false) {
    const n = selectedNote();
    if (n) {
      if (cut && !noteAction('remove', { i: notes().indexOf(n) })) return;
      A.chalk.clip = { sticky: { ...n }, nextAt: (cut ? n.bar : A.sticky.end(n)) * 16 };
      say(msg(cut ? 'sticky-cut' : 'sticky-copied', { name: noteName(n) }));
      return show();
    }
    const list = sel.length ? sel.map(i => ink().strokes[i]).filter(Boolean) : (cut ? [] : ink().strokes);
    if (!list.length) return say(msg('chalk-none'));
    const b = K.box(list), spanBars = Math.max(1, Math.ceil((b.x1 - b.x0) / K.FINE / 16 - .1)) * 16;
    A.chalk.clip = { strokes: O.clone(list), box: b, drum: drums(), fromTrack: T(), nextAt: cut ? Math.round(b.x0 / K.FINE) : Math.min(Math.max(0, long() - spanBars), Math.round(b.x0 / K.FINE) + spanBars) };
    if (cut) {
      if (run('chalk.remove', { list: sel })) { sel = []; say(msg('sheet-cut-done', { count: list.length })); changed(); }
    } else {
      say(msg('sheet-copied-clip', { count: list.length }));
      show();
    }
  }
  function doPaste(atStep = null) {
    const clip = A.chalk.clip;
    if (clip?.sticky) {
      const bar = Math.round((atStep ?? clip.nextAt) / 4) / 4;
      if (noteAction('put', { ...clip.sticky, bar })) clip.nextAt = bar * 16 + clip.sticky.beats * 4;
      return;
    }
    notePick = null;
    if (!clip?.strokes?.length) return say(msg('sheet-clip-empty'));
    const dest = atStep != null ? clamp(Math.round(atStep), 0, Math.max(0, long() - 1)) : clamp(clip.nextAt ?? Math.floor(Math.max(0, view.x) / 16) * 16, 0, Math.max(0, long() - 1));
    const n = ink().strokes.length;
    if (!run('chalk.paste', { strokes: clip.strokes, at: dest })) return;
    const m = ink().strokes.length;
    sel = Array.from({ length: m - n }, (_, i) => n + i);
    const span = Math.max(1, Math.ceil((clip.box.x1 - clip.box.x0) / K.FINE / 16 - .1)) * 16;
    clip.nextAt = dest + span < long() ? dest + span : dest;
    tool = T_SEL;
    say(msg('sheet-pasted', { count: m - n }));
    changed();
    reveal();
  }
  function doDuplicate() {
    const n = selectedNote();
    if (n) return noteAction('put', { ...n, bar: A.sticky.end(n) });
    const l = sel.length ? sel.map(i => ink().strokes[i]) : ink().strokes;
    if (!l.length) return say(msg('chalk-none'));
    const b = K.box(l), wide = Math.max(1, Math.ceil((b.x1 - b.x0) / K.FINE / 16 - .1)) * 16;
    change({ copy: true, by: b.x1 / K.FINE + wide <= long() ? wide : 0 }, msg('sheet-copied'));
    reveal();
  }
  function doSelectAll() {
    notePick = null;
    const n = ink().strokes.length;
    if (!n) return say(msg('chalk-none'));
    tool = T_SEL;
    sel = Array.from({ length: n }, (_, i) => i);
    changed();
  }

  const chosen = () => (sel.length ? { list: sel } : {});
  function change(args, says) {
    const n = ink().strokes.length;
    if (!run('chalk.change', { ...chosen(), ...args })) return;
    if (args.copy) { const m = ink().strokes.length; sel = Array.from({ length: m - n }, (_, i) => n + i); }
    say(says);
    changed();
  }
  const straight = P.range({ id: 'straighten', label: msg('chalk-straighten'), about: msg('chalk-straighten-tip'), min: 0, max: 100, def: 0, format: v => v + '%', set: (v, drag) => run('chalk.straighten', { ...chosen(), value: v }, 'straight' + drag) });
  const local = button('own-note',[P.icon('dup',16),msg('sheet-loop-local')],() => {
    if (selNote && run('chalk.noteLocal',{at:selNote.at,n:selNote.n})) changed();
  },{title:'Edit this pass on its own'});
  const selectActs = h('div', { class: 'hs-acts', role: 'group', 'aria-label': msg('sheet-acts') },
    local,
    button('slice-sel', [h('span', null, msg('sheet-slice'))], () => doSlice(chosen()), { title: msg('sheet-slice-tip') }),
    button('unslice-sel', [h('span', null, msg('sheet-unslice'))], () => doUnslice(chosen()), { title: msg('sheet-unslice-tip') }),
    button('cut', [h('span', null, msg('sheet-cut'))], () => doCopy(true), { title: msg('sheet-cut-tip') }),
    button('clip-copy', [h('span', null, msg('sheet-clip-copy'))], () => doCopy(false), { title: msg('sheet-clip-copy-tip') }),
    button('paste', [h('span', null, msg('sheet-paste'))], () => doPaste(), { title: msg('sheet-paste-tip') }),
    straight,
    button('copy', [P.icon('copy', 16), h('span', null, msg('sheet-copy'))], doDuplicate, { title: msg('sheet-copy-tip') }),
    button('flip', [P.icon('flip', 16), h('span', null, msg('sheet-flip'))], () => change({ flip: true }, msg('sheet-flipped')), { title: msg('sheet-flip-tip') }),
    button('back', [P.icon('left', 16), h('span', null, msg('sheet-back'))], () => change({ back: true }, msg('sheet-backed')), { title: msg('sheet-back-tip') }),
    button('remove', [P.icon('bin', 16), h('span', null, msg('sheet-remove'))], () => {
      if (selNote) { if (run('chalk.noteRemove', { at: selNote.at, n: selNote.n })) { selNote = null; changed(); } return; }
      if (run('chalk.remove', chosen())) { sel = []; changed(); }
    }, { title: msg('chalk-remove-tip') }));

  const sliceGridChoice = P.choice(msg('sheet-slice-grid'), SLICE_GRIDS.map(([k, lbl]) => [k, lbl]), sliceGrid, v => { sliceGrid = v; show(); });
  const sliceActs = h('div', { class: 'hs-acts hs-slice-acts', role: 'group', 'aria-label': msg('sheet-slice') },
    sliceGridChoice,
    button('slice-now', msg('sheet-slice'), () => doSlice(chosen()), { title: msg('sheet-slice-tip') }),
    button('unslice-now', msg('sheet-unslice'), () => doUnslice(chosen()), { title: msg('sheet-unslice-tip') }));

  const rubModeChoice = P.choice(msg('sheet-rubber'), [['slice', msg('sheet-rub-slice')], ['whole', msg('sheet-rub-whole')]], rubMode, v => { rubMode = v; show(); });
  const rubSizeChoice = P.choice(msg('sheet-rub-size'), [[0, msg('sheet-rub-small')], [1, msg('sheet-rub-med')], [2, msg('sheet-rub-large')]], rubSize, v => { rubSize = v; stale = true; });
  const rubScopeBtn = button('rub-scope', msg('sheet-rub-one'), () => { rubAll = !rubAll; show(); }, { 'aria-pressed': 'false' });
  const rubActs = h('div', { class: 'hs-acts hs-rub-acts', role: 'group', 'aria-label': msg('sheet-rubber') },
    rubModeChoice, rubSizeChoice, rubScopeBtn,
    button('rub-clear-view', msg('sheet-clear-view-short'), () => { const [va, vb] = viewRange(); if (run('chalk.remove', { from: va, to: vb })) { say(msg('sheet-cleared')); changed(); } }),
    button('rub-clear-track', msg('sheet-wipe'), () => { if (run('chalk.remove')) { say(msg('sheet-cleared')); changed(); } }),
    button('rub-clear-all', msg('sheet-clear-all-short'), () => { if (C.can('chalk.remove', { all: true })) { C.exec('chalk.remove', { all: true }); say(msg('sheet-cleared')); changed(); } }));

  const box = h('section', { class: 'pl hw hs', 'data-paper': 0 }, P.defs(),
    h('div', { class: 'hw-bar' }, undo, redo, zoomGrp, loop, paperBtn, clearBtn),
    h('div', { class: 'hs-tray' }, chalks, lock.el),
    loopsBar,
    sheet,
    h('div', { class: 'hw-tray hs-foot' }, selectActs, sliceActs, rubActs, tools),
    paperLayer);
  el.replaceChildren(box);

  // ================================================================ coordinates & zoom out
  let width = 0, height = 0, dpr = 1, lookOf = '';
  const view = { x: 0, px: 8, mid: 6300, py: .2, dy: 0, dh: 50 };
  const mids = new Map();
  const bars = () => Math.max(1, E.songBars(M.song)), long = () => bars() * 16;
  const MAP = 18, RULER_H = 22, TX_H = 22, CHORD_H = 44;
  const noteHeight = () => notes().length ? 48 : 44;
  const TOP = () => MAP + (stickyOn && Sticky ? RULER_H + TX_H + CHORD_H + noteHeight() : (coarse.matches ? 44 : 36));
  const LEFT = () => (width >= 700 ? 68 : hand && drums() ? 54 : 44), paperHigh = () => height - TOP();
  const across = () => (width - LEFT()) / view.px;
  // Leave room beside the centered song for the 74px extension control.
  const minPx = () => {
    const room = width - LEFT();
    return Math.max(.025, Math.min(room * .8, Math.max(32, room - 190)) / long());
  };
  const X = x => LEFT() + (x - view.x) * view.px, Yp = c => TOP() + paperHigh() / 2 - (c - view.mid) * view.py;
  const Yd = v => height - v / 100 * view.dh + view.dy, Y = v => (drums() ? Yd(v) : Yp(v));
  const atX = px => view.x + (px - LEFT()) / view.px, atY = py => (drums() ? (height + view.dy - py) / view.dh * 100 : view.mid + (TOP() + paperHigh() / 2 - py) / view.py);
  const rows = () => Math.min(M.padsOf(track()), 16);
  const padName = i => {
    const p = (track().kit || [])[i];
    return p?.name && p.name !== 'INIT' ? p.name.charAt(0) + p.name.slice(1).toLowerCase() : msg('sheet-pad', { n: i + 1 });
  };

  function keepIn() {
    view.px = clamp(view.px, minPx(), 64);
    const span = across();
    // Timeline, grid and arrangement share one locked coordinate system (never drift apart).
    view.x = span >= long() ? 0 : clamp(view.x, 0, Math.max(0, long() - span));
    host?.setViewBar?.(view.x / 16);
    view.py = clamp(view.py, .035, 1.2);
    const half = paperHigh() / 2 / view.py;
    view.mid = clamp(view.mid, Math.min(6300, 600 + half), Math.max(6300, 12000 - half));
    view.dh = clamp(view.dh, Math.max(18, paperHigh() / 16), 140);
    view.dy = clamp(view.dy, 0, Math.max(0, rows() * view.dh - paperHigh()));
  }
  function zoomBy(factor, cx = LEFT() + (width - LEFT()) / 2, cy = TOP() + paperHigh() / 2) {
    const u = atX(cx), v = atY(cy);
    view.px = clamp(view.px * factor, minPx(), 64);
    if (factor < 1) {
      if (drums()) view.dh = clamp(view.dh * Math.sqrt(factor), Math.max(18, paperHigh() / 16), 140);
      else view.py = clamp(view.py * Math.sqrt(factor), .035, 1.2);
    }
    keepIn();
    if (across() < long()) put(u, v, cx, cy);
    else draw();
  }
  function fitAll() {
    view.px = clamp((width - LEFT()) / Math.max(16, long() * 1.04), minPx(), 64);
    view.x = 0;
    if (drums()) {
      view.dh = clamp(paperHigh() / Math.max(1, rows()), 18, 84);
      view.dy = 0;
    } else {
      const l = drawn().flatMap(t => K.of(M.song.tracks[t]).strokes);
      if (l.length) {
        const b = K.box(l), span = Math.max(2400, (b.y1 - b.y0) * 1.35);
        view.py = clamp(paperHigh() / span, .035, 1.2);
        view.mid = (b.y0 + b.y1) / 2;
      } else {
        view.py = clamp(paperHigh() / 3600, .035, 1.2);
        view.mid = 6300;
      }
    }
    keepIn();
    draw();
  }
  function look() {
    if (!height) return;
    if (drums()) { view.dh = Math.max(coarse.matches ? 45 : 36, paperHigh() / Math.min(rows(), 8)); view.dy = 0; keepIn(); return; }
    const l = ink().strokes, b = l.length ? K.box(l) : null, known = mids.get(T());
    view.mid = known ?? (b ? (b.y0 + b.y1) / 2 : hand.fresh === 'bass' || track().role === 'BASS' ? 4300 : 6400);
    keepIn();
  }
  function reveal() {
    const l = sel.map(i => ink().strokes[i]).filter(Boolean); if (!l.length) return;
    const b = K.box(l), a = b.x0 / K.FINE, z = b.x1 / K.FINE;
    if (a < view.x || z > view.x + across()) { view.x = a - 1; keepIn(); draw(); }
  }

  // ---------------------------------------------------------------- paper card rects on canvas
  const paperRects = new Map();
  let addBarsRect = null;
  function paperRect(t, idx) {
    const b = A.hand.board(M.song, t);
    const meta = paperDrag?.preview?.t === t ? paperDrag.preview : b.prog?.hand || {};
    const at = meta.at ?? (idx * 16);
    const yFrac = meta.y ?? Math.min(.55, .08 + idx * .14);
    const w = Math.max(92, b.set.beats * 4 * view.px);
    const hh = clamp(paperHigh() * .34, 88, 175);
    const x = X(at);
    const y = TOP() + 14 + yFrac * Math.max(0, paperHigh() - hh - 28);
    return { x, y, w, h: hh, at, yFrac, b };
  }

  // ---------------------------------------------------------------- ghost notes from song clips
  const ghosts = new WeakMap();
  function ghost(s, t) {
    const tr = s.tracks[t], key = [s.sections, s.scenes, s.progs, s.key, s.scale, s.tuning, s.meter, tr.div];
    const was = ghosts.get(tr);
    if (was && was.key.every((x, i) => x === key[i])) return was.list;
    const list = [], rowsOf = tr.mode === 3 ? M.padsOf(tr) : 0, div = M._internal.DIV_STEPS[tr.div ?? 1];
    const owns = K.visibleInk(s,t);
    if (tr.mode !== 4) for (const c of Cells.clips(s, t)) for (const q of Cells.notes(s, t, c)) {
      if (q.quiet || (q.note.ink && owns(q.at))) continue;
      const at = (q.at + (q.note.o || 0) / 100) * div;
      if (rowsOf) list.push({ at, pad: M.padOf(tr, q.note.n), n: M.padOf(tr, q.note.n), len: 1, v: q.note.v });
      else { const y = L.tuned(s, tr, L.follow(s, tr, at, q.note.n)); if (y != null) list.push({ at, len: q.note.l * div, c: y, n: q.note.n, v: q.note.v, b: q.note.x?.b }); }
    }
    ghosts.set(tr, { key, list });
    return list;
  }

  // ================================================================ drawing
  const ctx = c => { const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g; };
  const clear = c => { const g = ctx(c); g.clearRect(0, 0, width, height); return g; };
  let spare = null;
  const strip = t => { const n = Math.min(16, M.padsOf(song().tracks[t])), high = Math.min(84, paperHigh() * .17); return { y: v => height - 6 - v / 100 * high / n, room: Math.max(6, high / n * 1.6) }; };
  const drumPlace = t => (t === T() && drums() ? { y: Yd, room: view.dh } : strip(t));
  const hoverPad = () => (drums() && cursor && cursor[1] >= TOP() ? clamp(Math.floor(atY(cursor[1]) / 100), 0, rows() - 1) : -1);

  function rule() {
    const g = clear(ruleEl), top = TOP(), left = LEFT(), dark = !paperKind, tone = a => (dark ? `rgba(233,240,230,${a})` : `rgba(58,52,84,${a})`), s = song();
    const songL = Math.max(left, X(0)), right = Math.min(width, X(long()));
    const k = L.of(track()), spans = L.spans(s, track(), { ...k, to: 'chord' }, Math.max(0, view.x), Math.min(long(), Math.max(0, view.x) + across()));

    // canvas desk margins when zoomed out past the song edges
    g.fillStyle = dark ? 'rgba(0,0,0,.32)' : 'rgba(90,70,40,.14)';
    if (songL > left) g.fillRect(left, 0, songL - left, height);
    if (right < width) g.fillRect(right, 0, width - right, height);

    // drum grid or pitch lines
    g.font = '600 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.textBaseline = 'middle';
    const names = [];
    if (drums()) {
      const hPad = hoverPad();
      const beatW = 4 * view.px;
      for (let i = 0; i < rows(); i++) {
        const y = Yd(i * 100 + 50), yTop = y - view.dh / 2;
        if (i === hPad) { g.fillStyle = dark ? 'rgba(255,244,200,.09)' : 'rgba(58,52,84,.08)'; g.fillRect(songL, yTop, right - songL, view.dh); }
        else if (i % 2) { g.fillStyle = tone(.045); g.fillRect(songL, yTop, right - songL, view.dh); }
        // alternating beat tint for immediate rhythmic readability
        if (beatW >= 16) {
          g.fillStyle = tone(.04);
          for (let b = Math.floor(Math.max(0, view.x) / 4) * 4; b < Math.min(long(), view.x + across()); b += 8) {
            const x0 = Math.max(songL, X(b)), x1 = Math.min(right, X(b + 4));
            if (x1 > x0) g.fillRect(x0, yTop + 1, x1 - x0, view.dh - 2);
          }
        }
        g.fillStyle = tone(.38); g.fillRect(songL, Math.round(y), right - songL, 1);
        names.push([y, padName(i), true, i === hPad]);
      }
    } else {
      const lines = k.to === 'free' ? [{ from: Math.max(0, view.x), to: Math.min(long(), view.x + across()), lines: L.linesAt(s, track(), { ...k, to: 'semi' }, 0).filter(q => q.main) }] : L.spans(s, track(), k, Math.max(0, view.x), Math.min(long(), view.x + across()));
      const strong = .16 + .34 * (k.to === 'free' ? .3 : k.pull / 100), seen = new Map();
      lines.forEach((q, i) => {
        const a = Math.max(songL, X(Math.max(q.from, view.x))), b = Math.min(right, X(q.to)), cut = i < lines.length - 1 ? 5 : 0, next = lines[i + 1]?.lines.map(z => z.c), prev = lines[i - 1]?.lines.map(z => z.c);
        for (const z of q.lines) {
          const y = Yp(z.c);
          if (y < top || y > height) continue;
          const from = prev && !prev.includes(z.c) ? a + 5 : a, to = next && !next.includes(z.c) ? b - cut : b;
          g.strokeStyle = tone(z.main ? strong + .2 : strong);
          g.lineWidth = z.main ? 1.8 : 1;
          g.setLineDash(z.up === false || z.down === false ? [7, 5] : []);
          g.beginPath(); g.moveTo(from, Math.round(y) + .5); g.lineTo(to, Math.round(y) + .5); g.stroke();
          if (i && y > top + 16 && !prev.includes(z.c) && b - a > 60) { g.font = '600 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = tone(.5); g.fillText(z.name, a + 8, y - 8); }
          if (!seen.has(z.c) && !i) { seen.set(z.c, 1); names.push([y, z.name + (z.up === false ? '↓' : z.down === false ? '↑' : ''), z.main, false]); }
        }
      });
      g.setLineDash([]);
    }

    // vertical time grid (shows exact drum grid resolution when zoomed enough)
    const gridEach = drums() && k.grid * view.px >= 7 ? k.grid : [1, 2, 4, 16, 32, 64, 128].find(n => n * view.px >= (n < 4 ? 13 : n < 16 ? 9 : 26)) || 256;
    const xStart = Math.max(0, Math.floor(view.x / gridEach) * gridEach);
    for (let x = xStart; x <= Math.min(long(), view.x + across()); x += gridEach) {
      const bar = Math.abs(x % 16) < 1e-4, beat = Math.abs(x % 4) < 1e-4;
      const px = X(x); if (px < left - 1 || px > width + 1) continue;
      g.fillStyle = tone(bar ? .36 : beat ? .17 : (drums() ? .11 : .06));
      g.fillRect(Math.round(px), bar ? 0 : top, 1, height);
    }

    // interactive "+ 4 bars" pill on canvas desk after song end
    addBarsRect = null;
    if (right <= width - 88 && E.songBars(s) < 252) {
      const bw = 74, bh = 32, bx = right + 14, by = top + Math.min(64, paperHigh() * .35);
      addBarsRect = { x: bx, y: by, w: bw, h: bh };
      g.save();
      g.fillStyle = dark ? 'rgba(245,233,210,.14)' : 'rgba(58,52,84,.12)';
      g.strokeStyle = tone(.42);
      g.lineWidth = 1;
      g.beginPath(); g.roundRect(bx, by, bw, bh, 8); g.fill(); g.stroke();
      g.fillStyle = tone(.9); g.textAlign = 'center'; g.font = '600 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
      g.fillText(msg('sheet-add-bars'), bx + bw / 2, by + bh / 2 + .5);
      g.restore();
    }

    // left margin labels (drum names are clickable to audition!)
    g.fillStyle = dark ? 'rgba(20,28,25,.72)' : 'rgba(226,217,196,.88)'; g.fillRect(0, top, left - 2, height);
    g.textAlign = 'right';
    names.sort((a, b) => Number(b[2]) - Number(a[2]));
    const taken = [];
    for (const [y, text, main, hi] of names) {
      if (y < top + 7 || y > height - 6 || taken.some(q => Math.abs(q - y) < 14)) continue;
      taken.push(y);
      g.fillStyle = hi ? (dark ? '#ffe082' : '#1c1e21') : tone(main ? .95 : .7);
      if (drums() && width < 700 && /\s/.test(text)) { const [one, ...rest] = text.split(' '); g.fillText(one, left - 5, y - 7, left - 7); g.fillText(rest.join(' '), left - 5, y + 7, left - 7); }
      else g.fillText(text, left - 6, y, left - 8);
    }

    // bar ruler + section labels + transition sticky notes + chord sticky notes + minimap
    g.fillStyle = dark ? 'rgba(18,24,22,.82)' : 'rgba(226,217,196,.94)'; g.fillRect(0, 0, width, top);
    map(g, tone);
    g.textAlign = 'left';
    const rulerMid = MAP + (stickyOn && Sticky ? RULER_H / 2 : (top - MAP) * .28);
    // named section dividers and headers across the whole song timeline
    let sb = 0;
    const named = new Set();
    for (const [kSec, sec] of (s.sections || []).entries()) {
      const len = (sec.bars || 1) * (sec.repeat || 1);
      const px0 = X(sb * 16), px1 = X((sb + len) * 16);
      const sc = E.sceneOf(s, kSec);
      const secName = sc?.name || String(kSec + 1);
      if (px1 >= left && px0 <= width) {
        if (sb > 0 && px0 >= left - 2) { g.fillStyle = tone(.48); g.fillRect(Math.round(px0), MAP, 1, top - MAP); }
        const lx = Math.max(left + 4, px0 + 5);
        if (px1 - lx > 24) {
          named.add(sb);
          g.save();
          g.font = '700 11px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
          g.fillStyle = tone(.92);
          g.fillText(secName, lx, rulerMid, Math.max(18, px1 - lx - 6));
          g.restore();
        }
      }
      sb += len;
    }
    const wide = 16 * view.px, skip = wide > 26 ? 1 : wide > 13 ? 2 : wide > 6 ? 4 : wide > 3 ? 8 : 16;
    for (let b = Math.max(0, Math.floor(view.x / 16)); b * 16 < Math.min(long(), view.x + across()); b++) {
      if (b % skip || named.has(b) || X(b * 16) < left - 4) continue; // a name takes the number's place
      g.fillStyle = tone(.66); g.font = '500 12px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.fillText(String(b + 1), X(b * 16) + 5, rulerMid);
    }

    chordRects = [];
    txRects = [];
    stickyBtnRect = null;
    if (stickyOn && Sticky) {
      const txY = MAP + RULER_H + 2;
      const chordY = MAP + RULER_H + TX_H + 2;
      // subtle transition sticky-note rail + left-margin label
      g.fillStyle = dark ? 'rgba(255,255,255,.04)' : 'rgba(58,52,84,.05)';
      g.fillRect(left, txY - 1, width - left, TX_H);
      g.fillStyle = tone(.55);
      g.font = '700 10px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
      g.textAlign = 'right'; g.textBaseline = 'middle';
      // left-margin sticky "Chords" progression button
      stickyBtnRect = { x: 4, y: chordY + 2, w: Math.max(28, left - 10), h: CHORD_H - 8 };
      g.save();
      g.fillStyle = dark ? 'rgba(247,229,148,.92)' : '#f7e594';
      g.strokeStyle = '#c9aa3b';
      g.lineWidth = 1;
      g.beginPath(); g.roundRect(stickyBtnRect.x, stickyBtnRect.y, stickyBtnRect.w, stickyBtnRect.h, 4); g.fill(); g.stroke();
      g.restore();

      // clip sticky lanes to canvas right of left margin
      g.save();
      g.beginPath(); g.rect(left, MAP, width - left, top - MAP); g.clip();

      // Transition sticky notes pinned at section boundaries
      for (const tx of Sticky.txSpans(s)) {
        const endX = X(tx.toStep);
        if (endX < left - 4 || X(tx.startBar * 16) > width + 4) continue;
        const rawW = tx.transition ? Math.max(46, (tx.toStep - tx.fromStep) * view.px) : 34;
        const maxW = Math.max(24, (tx.endBar - tx.startBar) * 16 * view.px);
        const w = Math.min(rawW, maxW);
        const r = { x: endX - w - 1, y: txY, w: Math.max(24, w - 2), h: TX_H - 4, k: tx.k, tx };
        const lenLabel = tx.transition ? (tx.transition.beat != null && tx.transition.beats ? msg('sticky-short-length', { length: tx.transition.beats }) : msg('sticky-short-length', { length: (tx.transition.length || '1 BAR').split(' ')[0] })) : '';
        art.txSticky(g, r, {
          label: tx.transition ? Sticky.modeName(tx.transition.mode) : '',
          tag: tx.feel?.tag || '',
          len: lenLabel,
          bg: tx.feel?.bg, edge: tx.feel?.edge, ink: tx.feel?.ink,
          empty: !tx.transition, dark,
        });
        txRects.push(r);
      }

      // Chord sticky notes showing name, Roman numeral, and emotional function
      const cSpans = Sticky.chordSpans(s, Math.min(long() + 16, Math.ceil(Math.max(0, view.x) + across() + 16)));
      cSpans.forEach((cs, idx) => {
        const x0 = X(cs.from), x1 = X(cs.to);
        if (x1 < left - 2 || x0 > width + 2) return;
        const resizing = chordDrag?.moved && chordDrag.r.idx === idx;
        const w = Math.max(18, (resizing ? chordDrag.beats * 4 * view.px : x1 - x0) - 3);
        const r = { x: x0 + 1, y: chordY + 1, w, h: CHORD_H - 6, cs, idx };
        art.chordSticky(g, r, {
          name: cs.name, roman: cs.info.roman, mood: cs.info.label,
          bg: cs.info.bg, edge: cs.info.edge, ink: cs.info.ink, tilt: cs.info.tilt,
          active: stickyHover === idx || (chordDrag && chordDrag.p === cs.p && chordDrag.i === cs.i),
          dark,
        });
        chordRects.push(r);
      });
      g.restore();
    } else {
      g.font = `${k.to === 'chord' ? 700 : 600} 14px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif`;
      let free = -1;
      chordNames(s, spans).forEach(([x, text]) => { const at = Math.max(left + 3, X(x) + 5); if (at < free || !text) return; g.fillStyle = tone(k.to === 'chord' ? 1 : .6); g.fillText(text, at, MAP + (top - MAP) * .72); free = at + g.measureText(text).width + 8; });
    }
  }
  const mapX = x => LEFT() + clamp(x / long(), 0, 1) * (width - LEFT());
  function map(g, tone) {
    const left = LEFT(), s = song(), mh = MAP - 6;
    g.fillStyle = tone(.14); g.fillRect(left, 3, width - left, mh);
    // loop bracket on minimap
    if (A.barLoop?.on() && A.barLoop.range) {
      const [lf, lt] = A.barLoop.range();
      g.fillStyle = 'rgba(127,220,164,.28)';
      g.fillRect(mapX(lf * 16), 3, Math.max(2, mapX(lt * 16) - mapX(lf * 16)), mh);
    }
    const l = K.drawn(s).filter(t => !K.of(s.tracks[t]).hide), pList = papers();
    const total = l.length + pList.length;
    l.forEach((t, i) => {
      g.fillStyle = colorOf(t);
      for (const q of K.of(s.tracks[t]).strokes) {
        const z = K.box([q]);
        g.fillRect(mapX(z.x0 / K.FINE), 3 + i * mh / total, Math.max(2, (z.x1 - z.x0) / K.FINE / long() * (width - left)), Math.max(1.5, mh / total - .5));
      }
    });
    pList.forEach((t, idx) => {
      const b = A.hand.board(s, t), at = b.prog?.hand?.at ?? idx * 16, row = l.length + idx;
      g.fillStyle = '#f4eee0';
      g.fillRect(mapX(at), 3 + row * mh / total, Math.max(4, b.set.beats * 4 / long() * (width - left)), Math.max(2, mh / total - .5));
    });
    if (across() < long() - .5) {
      const a = mapX(view.x), b = Math.max(a + 20, mapX(Math.min(long(), view.x + across())));
      g.strokeStyle = tone(.95); g.lineWidth = 2;
      g.beginPath(); g.roundRect(Math.min(a, width - 21), 2, Math.min(b, width - 1) - Math.min(a, width - 21), MAP - 4, 3); g.stroke();
    }
  }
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

  const shapeOf = r => ({ path: r.path ? r.path.map(z => [z[0], z[1], z[2]]) : null, dots: (r.dots || (r.path && r.notes.length > 1 && !r.roll ? r.notes : [])).map(z => [z.at, z.c ?? z.pad * 100 + 50, z.v]), hold: r.bands ? r.notes.map(z => ({ at: z.at, to: z.at + z.len, c: z.c })) : null, loud: r.loud, roll: r.roll });
  const at = (l, f) => { const u = f * (l.length - 1), i = Math.min(l.length - 2, Math.floor(u)); return l.length < 2 ? l[0] : [0, 1, 2].map(j => mix(l[i][j], l[i + 1][j], u - i)); };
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
  function layer(onto, t, alpha, small, ops) {
    if (!spare) spare = art.canvas(1, 1);
    if (spare.width !== inkEl.width || spare.height !== inkEl.height) { spare.width = inkEl.width; spare.height = inkEl.height; }
    const g = spare.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, width, height);
    ops(art.crayon(g, colorOf(t), small));
    onto.save(); onto.setTransform(1, 0, 0, 1, 0, 0); onto.globalAlpha = alpha; onto.drawImage(spare, 0, 0); onto.restore();
  }
  const clip = g => { g.beginPath(); g.rect(LEFT() - 2, TOP(), width, height); g.clip(); };

  function drawPapersOnCanvas(g) {
    paperRects.clear();
    const s = song(), pList = papers();
    if (!pList.length) return;
    g.save();
    clip(g);
    pList.forEach((t, idx) => {
      const r = paperRect(t, idx), b = r.b;
      if (r.x + r.w < LEFT() - 20 || r.x > width + 20) return;
      const meta = msg('hand-beats-value', { beats: b.set.beats });
      // ghost repeat frames across song when playing
      const unitW = b.set.beats * 4 * view.px;
      if (unitW >= 24 && b.strokes.length) {
        g.save();
        g.strokeStyle = paperKind ? 'rgba(58,52,84,.16)' : 'rgba(244,238,224,.14)';
        g.setLineDash([4, 4]);
        for (let rx = r.x + unitW; rx < Math.min(width, X(long())); rx += unitW) {
          g.strokeRect(rx + 1, r.y + 1, Math.min(unitW, X(long()) - rx) - 2, r.h - 2);
        }
        g.restore();
      }
      const hit = art.paperCard(g, r, {
        board: b.set.board, strokes: b.strokes, title: nameOf(t), meta,
        active: paperOverlay?.t === t, dpr, dark: !paperKind, color: colorOf(t),
      });
      if (hit) paperRects.set(t, { ...r, ...hit });
    });
    g.restore();
  }

  function back() {
    const g = clear(backEl), s = song(), mine = T(), solo = s.tracks.some(tr => tr.solo);
    g.save(); clip(g);
    s.tracks.forEach((tr, t) => {
      if (!playable(t)) return;
      const list = ghost(s, t); if (!list.length) return;
      const own = t === mine, drum = tr.mode === 3, place = drumPlace(t), quiet = tr.mute || solo && !tr.solo;
      layer(g, t, (own ? .92 : .48 * (drums() && !drum ? .65 : 1)) * (quiet ? .35 : 1), own ? 1 : .8, pen => {
        for (const q of list) {
          if (q.at > view.x + across() + 1 || q.at + (q.len || 1) < view.x) continue;
          if (drum) pen.tick(X(q.at), place.y(q.pad * 100 + 50), q.v, place.room); else { const y = Yp(q.c); pen.line([[X(q.at) + 1, y, q.v * .95], [Math.max(X(q.at) + 4, X(q.at + q.len) - 2), y, q.v * .8]]); }
        }
      });
    });
    for (const t of K.drawn(s)) {
      const tr = s.tracks[t], c = K.of(tr), quiet = tr.mute || solo && !tr.solo, drum = tr.mode === 3, place = drumPlace(t);
      if (t === mine || c.hide || !c.strokes.length || !K.saved(s,t)) continue;
      layer(g, t, quiet ? .16 : drums() && !drum ? .3 : .5, .74, pen => { for (const r of K.all(s, t)) mark(pen, shapeOf(r), drum ? place.y : Yp, drum ? place.room : 100, drum); });
    }
    drawPapersOnCanvas(g);
    drawRoomFigures(g);
    g.restore();
  }

  let seqRects = [];
  function drawRoomFigures(g) {
    seqRects = [];
    const s = song();
    const list = A.roomSequencers?.(s) || [];
    if (!list.length) return;
    const left = LEFT(), top = TOP(), total = long();
    const dark = paperKind === 0;
    list.forEach((sq, idx) => {
      const cyc = Math.max(.5, sq.cycleSteps || 16);
      const col = sq.ownTrack >= 0 ? colorOf(sq.ownTrack) : (sq.kind === 'tape' ? '#d48b35' : sq.kind === 'builder' ? '#3b82f6' : '#c89b44');
      const bandY = top + 12 + idx * 44;
      const startAt = Math.max(0, Math.floor(Math.max(0, view.x) / cyc) * cyc);
      const endAt = Math.min(total, Math.ceil((view.x + across()) / cyc) * cyc);
      // Labeled figure pill at the left edge of the visible band
      const badgeX = Math.max(left + 6, X(startAt) + 4);
      const label = `${sq.title} (${sq.summary})`;
      g.save();
      g.font = '700 11px "Avenir Next", Avenir, system-ui, sans-serif';
      const bw = Math.min(220, Math.max(76, g.measureText(label).width + 18)), bh = 22;
      g.fillStyle = dark ? 'rgba(20,24,30,0.88)' : 'rgba(255,252,244,0.92)';
      g.strokeStyle = col; g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(badgeX, bandY, bw, bh, 5); g.fill(); g.stroke();
      g.fillStyle = col;
      g.beginPath(); g.arc(badgeX + 8, bandY + bh / 2, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = dark ? '#f3efe6' : '#1c1e21';
      g.textBaseline = 'middle';
      g.fillText(label, badgeX + 16, bandY + bh / 2, bw - 22);
      seqRects.push({ x:badgeX, y:bandY-11, w:bw, h:44, sq });

      // Draw figure marks across every visible cycle
      const isPitch = ['comb', 'marbles', 'quills', 'roll', 'builder'].includes(sq.kind);
      for (const {off,cyc,hits} of A.figureCycles(sq,startAt,endAt)) {
        const x0 = X(off), x1 = X(Math.min(total, off + cyc));
        // Cycle boundary tick
        g.strokeStyle = col; g.globalAlpha = 0.28; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x0, bandY); g.lineTo(x0, bandY + bh); g.stroke();
        if (sq.kind === 'tape') {
          g.fillStyle = col; g.globalAlpha = 0.14;
          g.fillRect(x0, bandY + bh - 5, Math.max(2, x1 - x0 - 2), 4);
        }
        g.globalAlpha = 0.85;
        let prevPt = null;
        for (const h of hits) {
          if (h.at >= cyc) continue;
          const hx = X(off + h.at);
          if (hx < left - 4 || hx > width + 4) continue;
          const hy = isPitch && !drums() && h.n != null ? clamp(Yp(h.n * 100), top + 8, height - 12) : bandY + bh + 6;
          if (sq.kind === 'marbles' && prevPt && h.at - prevPt[2] <= 2) {
            g.strokeStyle = col; g.globalAlpha = 0.45; g.lineWidth = 1.2;
            g.beginPath(); g.moveTo(prevPt[0], prevPt[1]); g.quadraticCurveTo((prevPt[0] + hx) / 2, Math.min(prevPt[1], hy) - 8, hx, hy); g.stroke();
            g.globalAlpha = 0.88;
          }
          g.fillStyle = col;
          g.beginPath(); g.arc(hx, hy, sq.kind === 'marbles' ? 4 : 3.2, 0, Math.PI * 2); g.fill();
          prevPt = [hx, hy, h.at];
        }
      }
      g.restore();
    });
  }

  let trial = null, tween = null;
  const inHand = () => trial || song();
  let shapes = new Map();
  function front() {
    const g = clear(inkEl), s = inHand(), t = T(), c = K.of(s.tracks[t]), drum = drums(), f = tween ? tween.f : 1;
    if (c.hide || !trial && !K.saved(s,t)) return;
    g.save(); clip(g);
    const pen = art.crayon(g, colorOf(t));
    if (c.strokes.some(q => q.q)) {
      g.save(); g.strokeStyle = colorOf(t); g.globalAlpha = .34; g.lineWidth = 1; g.setLineDash([3, 4]);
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
      if (was && !O.equal([was.path?.at(-1), was.path?.[0], was.dots], [z.path?.at(-1), z.path?.[0], z.dots])) from.set(r.q.m, was);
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
    if (jumped && (jumped.x !== view.x || A.playing())) jumped = null;
    if (activeSection()?.k !== shownSection) layLoops();
    drawRail(); rule(); back(); front(); indexGlow(); drawTargets(); stale = true;
    const lf = clamp(Math.round(Math.max(0, view.x) / 16), 0, bars() - 1) + 1;
    const lt = clamp(Math.round(Math.min(long(), Math.max(0, view.x) + across()) / 16), lf, bars());
    write(loop.lastChild, msg(width < 700 ? 'sheet-loop-short' : 'sheet-loop', { from: lf, to: lt }));
  }
  let due = false;
  const soon = () => { due = true; };

  function show() {
    const s = song(), c = ink(), chosenOnes = sel.map(i => c.strokes[i]).filter(Boolean), some = chosenOnes.length ? chosenOnes : c.strokes;
    box.dataset.track = T(); box.dataset.strokes = c.strokes.length; box.dataset.tool = TOOLS[tool]; box.dataset.chosen = sel.length;
    layChalks();
    layLoops();
    lock.show();
    [...tools.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === tool)));
    selectActs.hidden = tool !== T_SEL;
    const p = selNote && E.sceneOf(s,selNote.k)?.pats[T()];
    const section = selNote && s.sections[selNote.k], pattern = s.tracks[T()]?.patterns[p];
    local.hidden = !section || !pattern || !(
      section.bars * (section.repeat || 1) * Cells.steps(s.tracks[T()]) > pattern.len ||
      s.sections.some((sec,k) => k !== selNote.k && E.sceneOf(s,k)?.pats[T()] === p));
    sliceActs.hidden = tool !== T_SLICE;
    rubActs.hidden = tool !== T_RUB;
    const hasSliced = !!(c.lines?.length || chosenOnes.some(q => q.sid));
    for (const b of selectActs.querySelectorAll('.pl-b')) {
      if (b === local) continue;
      if (b.dataset.k === 'paste') b.disabled = !A.chalk.clip?.sticky && !A.chalk.clip?.strokes?.length;
      else if (b.dataset.k === 'clip-copy' || b.dataset.k === 'copy') b.disabled = !selectedNote() && !c.strokes.length;
      else if (b.dataset.k === 'cut' && selectedNote()) b.disabled = false;
      else if (b.dataset.k === 'slice-sel') b.disabled = !c.strokes.length;
      else if (b.dataset.k === 'unslice-sel') b.disabled = !hasSliced;
      else if (b.dataset.k === 'remove') b.disabled = !chosenOnes.length && !selNote;
      else b.disabled = !chosenOnes.length;
    }
    sliceGridChoice.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(SLICE_GRIDS[i][0] === sliceGrid)));
    for (const b of sliceActs.querySelectorAll('.pl-b')) {
      if (b.dataset.k === 'slice-now') b.disabled = !c.strokes.length;
      else if (b.dataset.k === 'unslice-now') b.disabled = !hasSliced;
    }
    rubModeChoice.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0 ? 'slice' : 'whole') === rubMode)));
    rubSizeChoice.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === rubSize)));
    rubScopeBtn.setAttribute('aria-pressed', String(rubAll));
    write(rubScopeBtn, msg(rubAll ? 'sheet-rub-all' : 'sheet-rub-one'));
    straight.sees(some.length ? Math.round(some.reduce((n, q) => n + (q.q || 0), 0) / some.length) : 0);
    const anyNotes = allSongTracks().some(t => K.of(s.tracks[t]).strokes.length || ghost(s, t).length);
    hint.hidden = !!paperOverlay || anyNotes || papers().length > 0 || !!live;
    undo.disabled = !root.S88Doc.canUndo();
    redo.disabled = !root.S88Doc.canRedo();
    loop.setAttribute('aria-pressed', String(!!A.barLoop?.on() && A.playing()));
  }
  function changed() { show(); draw(); }

  // ================================================================ pointer interaction
  const pointers = new Map();
  let live = null, move = null, nav = null, box0 = null, rubbed = null, paperDrag = null, panDrag = null, spaceHeld = false, spaceDragged = false, stale = true, penned = 0, cursor = null;
  const spot = e => { const r = sheet.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function pressOf(e, speed) {
    if (e?.pointerType === 'pen' && e.pressure > 0) return clamp(Math.round(20 + 107 * e.pressure ** .8), 8, 127);
    return Math.round(104 - 52 * speed / (speed + .9));
  }
  const musicAt = (x, y) => [clamp(atX(x), 0, long()), drums() ? clamp(atY(y), 0, rows() * 100 - 1) : clamp(atY(y), 0, 12700)];
  const RUB_PX = [11, coarse.matches ? 24 : 18, 32];
  const RUB = () => RUB_PX[rubSize] ?? RUB_PX[1];
  const rubRadius = () => ({ wide: RUB() / view.px, high: RUB() / (drums() ? view.dh / 100 : view.py) });

  function extend() {
      const last = M.song.sections.length - 1;
      if (last >= 0) { C.exec('section.bars', { k: last, bars: Math.min(256, (M.song.sections[last].bars || 1) + 4) }); changed(); }
  }
  function duplicatePaper(t) {
        const was = papers();
        if (C.exec('hand.duplicate', { t }) !== false) {
          const nt = papers().find(k => !was.includes(k));
          say(msg('hand-duplicated', { name: nameOf(nt ?? t) }));
          changed();
        }
  }

  // Use the same clipped rectangles and actions for the drawing and its
  // controls. Pointer gestures bubble to the sheet, keyboard clicks use go.
  function drawTargets() {
    const old = new Map([...targets.children].map(b => [b.dataset.k, b]));
    const list = [], left = LEFT(), top = TOP();
    const add = (key, label, r, go, minX = left, minY = 0, icon = null) => {
      const x = Math.max(minX, r.x), y = Math.max(minY, r.y);
      const w = Math.min(width, r.x + r.w) - x, h1 = Math.min(height, r.y + r.h) - y;
      if (w <= 0 || h1 <= 0) return;
      const b = old.get(key) || button(key, icon, e => { if (!e.detail) b.go(b); }, { class: 'hs-target' });
      b.go = go;
      b.title = label;
      b.setAttribute('aria-label', label);
      Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h1 + 'px' });
      list.push(b);
    };
    for (let i = Math.max(0, Math.floor(view.x / 16)); i < Math.min(bars(), (view.x + across()) / 16); i++) {
      add('bar-' + i, msg('sticky-bar', { bar: i + 1 }), { x: X(i * 16), y: MAP, w: view.px * 16, h: RULER_H }, () => {
        C.exec('transport.locate', { bar: i }); say(msg('sheet-from-bar', { bar: i + 1 }));
      });
    }
    if (stickyBtnRect) {
      add('transitions', msg('sticky-tx'), { x: 0, y: MAP + RULER_H, w: left, h: TX_H },
        b => txMenu(b, Sticky.txSpans(song()).find(q => q.endBar * 16 > view.x)), 0, 0, P.icon('fwd', 16));
      add('progressions', msg('sticky-progressions'), stickyBtnRect, b => progMenu(b), 0, 0, P.icon('keys', 18));
    }
    for (const r of txRects) add('transition-' + r.k,
      [msg('sticky-tx'), r.tx.name, r.tx.transition && Sticky.modeName(r.tx.transition.mode)].filter(Boolean).join(', '),
      r, b => txMenu(b, r.tx));
    for (const r of chordRects) add('chord-' + r.idx,
      [msg('sticky-chords'), r.cs.name, r.cs.info.label, msg('sticky-bar', { bar: Math.floor(r.cs.from / 16) + 1 }),
        msg('sticky-beats', { beats: r.cs.ch.beats || 4 })].join(', '), r, b => chordMenu(b, r.cs));
    if (addBarsRect) add('add-bars', msg('sheet-add-bars'), addBarsRect, extend);
    for (const [t,r] of paperRects) {
      add('paper-' + t, msg('hand-paper') + ', ' + nameOf(t), r, () => openPaper({ track: t }), left, top);
      if (r.dup) add('paper-copy-' + t, msg('hand-duplicate') + ', ' + nameOf(t), r.dup, () => duplicatePaper(t), left, top);
    }
    for (const r of seqRects) {
      add('seq-' + r.sq.id, `${r.sq.title} (${r.sq.summary})`, r, () => {
        if (r.sq.kind !== 'builder') return roomAt(r.sq.slot);
        if (C.exec('builder.open',{ t:r.sq.track }) !== false)
          host?.enter?.('lab:machine-builder');
      }, left, top);
    }
    if (drums()) for (let i = 0; i < rows(); ++i) add('pad-' + i, padName(i),
      { x: 0, y: Yd((i + 1) * 100), w: left, h: view.dh }, () => { M.start?.(); strike(i, 100); }, 0, top);
    const focus = targets.contains(document.activeElement) && document.activeElement.dataset.k;
    P.fill(targets, list);
    if (focus && !targets.contains(document.activeElement)) (list.find(b => b.dataset.k === focus) || sheet).focus({ preventScroll: true });
  }

  function paperHit(x, y) {
    for (const [t, r] of [...paperRects.entries()].reverse()) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (r.dup && x >= r.dup.x && x <= r.dup.x + r.dup.w && y >= r.dup.y && y <= r.dup.y + r.dup.h) return { t, part: 'dup', r };
        if (y <= r.y + r.headH) return { t, part: 'head', r };
        return { t, part: 'body', r };
      }
    }
    return null;
  }

  function begin(x, y, e) {
    hush();
    M.start?.();
    if (!drums()) mids.set(T(), view.mid);
    const p = pressOf(e, 0), [a, b] = musicAt(x, y);
    const k = L.of(track());
    live = { px: [[x, y, p]], l: [[a, b, p]], at: performance.now(), speed: 0, x, y, startX: x, startY: y, far: 0 };
    if (drums() && (tool === 0 || tool === 1)) {
      const pad = clamp(Math.floor(b / 100), 0, rows() - 1);
      const qStep = L.quantise(a, k.grid, k.time);
      const existing = K.drumHitAt(song(), T(), qStep, pad, Math.max(.35, k.grid * .45));
      live.drumPad = pad;
      live.drumGrid = qStep;
      live.drumHit = existing;
      live.drumMode = 'pending'; // becomes 'paint', 'sweep-erase', or 'tick'
      live.painted = new Set();
      if (!existing) strike(pad, 92);
      show();
      return;
    }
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

    // Intuitive drum grid interaction
    if (drums() && (tool === 0 || tool === 1)) {
      const k = L.of(track());
      const dx = Math.abs(x - live.startX), dy = Math.abs(y - live.startY);
      if (live.drumMode === 'pending' && dx > Math.max(10, k.grid * view.px * .45) && dx >= dy) {
        if (live.drumHit) {
          live.drumMode = 'sweep-erase';
          rubbed = { path: [], x, y, pad: live.drumPad };
          rubTo(x, Yd(live.drumPad * 100 + 50));
          return;
        } else {
          live.drumMode = 'paint';
          live.painted.add(Math.round(live.drumGrid * 100));
        }
      } else if (live.drumMode === 'pending' && dy > 10 && dx < 12) {
        live.drumMode = 'tick';
      }
      if (live.drumMode === 'sweep-erase' && rubbed) {
        rubTo(x, Yd(live.drumPad * 100 + 50));
        return;
      }
      if (live.drumMode === 'paint') {
        const qStep = L.quantise(a, k.grid, k.time), key = Math.round(qStep * 100);
        if (!live.painted.has(key) && !K.drumHitAt(song(), T(), qStep, live.drumPad, Math.max(.35, k.grid * .45))) {
          live.painted.add(key);
          strike(live.drumPad, 92);
        }
        stale = true;
        return;
      }
    }

    if (live.far > 5) voice.sample = [a, b, p];
    stale = true;
  }
  function lift() {
    const q = live; live = null; hush();
    if (!q) return;

    if (drums() && (tool === 0 || tool === 1)) {
      const k = L.of(track()), padY = q.drumPad * 100 + 50;
      if (q.drumMode === 'sweep-erase') {
        rubEnd();
        return;
      }
      if (q.drumMode === 'paint') {
        const strokes = [...q.painted].sort((a, b) => a - b).map(s100 => K.stroke(1, [[s100 / 100, padY, 92]]));
        if (strokes.length) run('chalk.draw', { strokes });
        changed();
        return;
      }
      // Single click on existing drum hit: toggle it OFF effortlessly!
      if (q.drumHit && q.far < 7) {
        run('chalk.rub', { path: [[q.drumHit.at, padY]], wide: Math.max(.35, k.grid * .45), high: 48 });
        changed();
        return;
      }
      // Single click on empty cell: add a crisp hit on grid
      if (q.far < 7) {
        run('chalk.draw', { strokes: [K.stroke(1, [[q.drumGrid, padY, 94]])] });
        changed();
        return;
      }
    }

    let l = q.l;
    if (drums() && tool !== 3) {
      const xs = q.px.map(z => z[0]), ys = q.px.map(z => z[1]), high = Math.max(...ys) - Math.min(...ys), wide = Math.max(...xs) - Math.min(...xs);
      if (wide < Math.max(12, .7 * view.px)) {
        const pen = Math.max(...q.px.map(z => z[2]));
        const p = e0 === 'pen' ? pen : high < 6 ? 92 : clamp(Math.round(24 + 118 * high / view.dh), 24, 127);
        const mid = [l[0][0], (Math.max(...l.map(z => z[1])) + Math.min(...l.map(z => z[1]))) / 2, p];
        l = [mid];
      }
    } else if (q.far < 6) l = [[l[0][0], l[0][1], Math.max(...l.map(z => z[2]))]];
    const s = K.stroke(tool, l), raw = new Map([[s.m, { path: l.length > 1 ? l : null, dots: l.length > 1 ? [] : l }]]);
    fresh = raw;
    if (run('chalk.draw', { strokes: [s] })) {
      const strokes = K.of(M.song.tracks[hand.t]).strokes, i = strokes.length - 1;
      raw.set(strokes[i].m, raw.get(s.m));
    }
    fresh = null;
    changed();
  }
  let fresh = null, e0 = '';

  // ---------------------------------------------------------------- eraser
  function rubTo(x, y, forceWhole = false) {
    const [a, b] = musicAt(x, y), from = rubbed.path.at(-1) || [a, b];
    rubbed.path.push([a, b]); rubbed.x = x; rubbed.y = y;
    const base = trial || song(), size = rubRadius();
    const args = { path: [from, [a, b]], ...size, whole: forceWhole || rubMode === 'whole', ...(rubAll ? { all: true } : { t: T() }) };
    // The notes that came from Arrange are rubbed out too.
    if (!C.can('chalk.rub', args)) return;
    const ops = C.get('chalk.rub').run({ ...C.ctx(), s: base }, args);
    if (ops.length) {
      trial = O.applyAll(base, ops);
      front();
      if (rubAll) back();
    }
    stale = true;
  }
  function rubEnd() {
    const l = rubbed.path, whole = !!rubbed.whole; rubbed = null;
    const some = trial; trial = null; tween = null;
    if (some) {
      const args = { path: l, ...rubRadius(), whole: whole || rubMode === 'whole', ...(rubAll ? { all: true } : {}) };
      if (rubAll) C.exec('chalk.rub', args);
      else run('chalk.rub', args);
    }
    shapes = new Map();
    settle(); changed();
  }

  // ---------------------------------------------------------------- selecting & moving marks
  function markAt(t, x, y, near = coarse.matches ? 20 : 11) {
    const drum = song().tracks[t].mode === 3, up = drum ? drumPlace(t).y : Yp;
    let best = -1, far = near;
    if (!K.saved(song(),t)) return -1;
    for (const r of K.all(song(), t)) {
      const z = shapeOf(r), l = z.hold ? z.hold.flatMap(q => [[q.at, q.c], [q.to, q.c]]) : z.path || z.dots, seg0 = z.hold ? 2 : 1;
      for (let i = 0; i < l.length; i += seg0) {
        const a = [X(l[i][0]), up(l[i][1])], b = l[i + 1] && (z.path || z.hold) ? [X(l[i + 1][0]), up(l[i + 1][1])] : a, ux = b[0] - a[0], uy = b[1] - a[1], u = ux * ux + uy * uy, f = u ? clamp(((x - a[0]) * ux + (y - a[1]) * uy) / u, 0, 1) : 0, d = Math.hypot(x - a[0] - f * ux, y - a[1] - f * uy);
        if (d < far) { far = d; best = r.i; }
      }
    }
    return best;
  }
  function frame(s = inHand()) {
    if (!sel.length) return null;
    const out = [1e9, 1e9, -1e9, -1e9];
    for (const r of K.all(s, T())) if (sel.includes(r.i)) { const z = shapeOf(r); for (const [a, b] of [...z.path || [], ...z.dots, ...(z.hold || []).flatMap(q => [[q.at, q.c], [q.to, q.c]])]) { const x = X(a), y = Y(b); out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], y); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], y); } }
    return out[0] > 1e8 ? null : [out[0] - 10, out[1] - 10, out[2] + 10, out[3] + 10];
  }
  const onEdge = (x, y) => { const b = frame(), r = coarse.matches ? 24 : 12; return b && Math.abs(x - b[2]) < r && Math.abs(y - (b[1] + b[3]) / 2) < r + 8; };
  /** hit-test existing song pattern notes so Arrange/Room notes are directly grabbable in Canvas */
  function patternNoteAt(t, x, y, near = coarse.matches ? 20 : 12) {
    const s = song(), tr = s.tracks[t];
    if (!tr || !playable(t)) return null;
    const drum = tr.mode === 3, up = drum ? drumPlace(t).y : Yp;
    let best = null, far = near;
    for (const q of ghost(s, t)) {
      const a0 = X(q.at), a1 = drum ? a0 : Math.max(a0 + 6, X(q.at + (q.len || 1)));
      const ny = up(drum ? q.pad * 100 + 50 : q.c);
      const cx = clamp(x, a0, a1);
      const d = Math.hypot(x - cx, y - ny);
      if (d < far) { far = d; best = { t, ...q }; }
    }
    return best;
  }
  function pick(x, y, e) {
    selNote = null;
    if (onEdge(x, y)) { const l = sel.map(i => ink().strokes[i]), b = K.box(l); move = { x, y, wide: (b.x1 - b.x0) / K.FINE, stretch: true, args: null }; return; }
    let i = markAt(T(), x, y);
    if (i < 0) {
      const t = K.drawn(song()).filter(q => q !== T() && !K.of(song().tracks[q]).hide).find(q => markAt(q, x, y) >= 0);
      if (t != null) { take({ t }); i = markAt(t, x, y); }
    }
    if (i < 0) {
      // Grab an existing song pattern note (on active track first, then any other playable track)
      let pn = patternNoteAt(T(), x, y);
      if (!pn) {
        for (const t2 of allSongTracks()) if (t2 !== T()) { pn = patternNoteAt(t2, x, y); if (pn) { take({ t: t2 }); break; } }
      }
      if (pn) {
        sel = [];
        pn.k = A.sectionAtBar(Math.floor(pn.at / 16));
        selNote = pn;
        songNoteDrag = { pn, x, y, by: 0, up: 0 };
        show(); stale = true;
        return;
      }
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

  // ---------------------------------------------------------------- navigation
  const two = () => [...pointers.values()].slice(0, 2);
  function navFrom() {
    const l = two(), [a, b = a] = l, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    nav = { n: l.length, x: atX(cx), y: atY(cy), px: view.px, py: view.py, dh: view.dh, wx: Math.abs(a[0] - b[0]), wy: Math.abs(a[1] - b[1]) };
  }
  function put(x, y, cx, cy) {
    view.x = x - (cx - LEFT()) / view.px;
    if (drums()) view.dy = y / 100 * view.dh - height + cy; else view.mid = y + (cy - TOP() - paperHigh() / 2) / view.py;
    keepIn(); if (!drums()) mids.set(T(), view.mid);
    soon();
  }
  function navTo() {
    const [a, b = a] = two(), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    if (nav.n > 1) {
      if (nav.wx > 50) view.px = clamp(nav.px * Math.max(30, Math.abs(a[0] - b[0])) / nav.wx, minPx(), 64);
      if (nav.wy > 50) { const f = Math.max(30, Math.abs(a[1] - b[1])) / nav.wy; if (drums()) view.dh = nav.dh * f; else view.py = clamp(nav.py * f, .035, 1.2); }
    }
    put(nav.x, nav.y, cx, cy);
  }
  sheet.addEventListener('wheel', e => {
    if (paperOverlay) return;
    e.preventDefault();
    const [x, y] = spot(e), u = atX(x), v = atY(y), k = e.deltaMode ? 30 : 1;
    if (e.ctrlKey || e.metaKey) {
      const f = Math.exp(-e.deltaY * k * .004);
      if (e.shiftKey) { view.py *= f; view.dh *= f; }
      else { view.px = clamp(view.px * f, minPx(), 64); if (f < 1) { view.py = Math.max(.035, view.py * Math.sqrt(f)); view.dh = Math.max(18, view.dh * Math.sqrt(f)); } }
      keepIn();
      if (across() < long()) put(u, v, x, y); else draw();
      return;
    }
    const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX, dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
    view.x += dx * k / view.px;
    if (drums()) view.dy -= dy * k; else view.mid -= dy * k / view.py;
    keepIn(); if (!drums()) mids.set(T(), view.mid); soon();
  }, { passive: false });

  let going = false;
  const goTo = x => { view.x = (x - LEFT()) / (width - LEFT()) * long() - across() / 2; keepIn(); soon(); };
  function blurSheet() {
    spaceHeld = spaceDragged = false;
    pointers.clear(); nav = null;
    drop(); draw();
  }
  function drop() { chordDrag = null; going = false; hush(); live = null; sliceCut = null; songNoteDrag = null; paperDrag = null; panDrag = null; if (rubbed || move) { trial = null; front(); } rubbed = move = box0 = null; stale = true; show(); }

  sheet.addEventListener('pointerdown', e => {
    if (paperOverlay) return;
    if (e.target?.dataset?.k?.startsWith('seq-')) {
      e.preventDefault();
      e.target.go();
      return;
    }
    if (notePick) { notePick = null; show(); drawRail(); }
    const isPenErase = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32));
    const isMiddle = e.button === 1;
    if ((e.button && !isMiddle && !isPenErase) || nav && pointers.size > 1) return;
    e.preventDefault();
    P.closeMenu();
    sheet.focus({ preventScroll: true });
    const [x, y] = spot(e);
    pointers.set(e.pointerId, [x, y]);
    art.followPointer(sheet, e, dragPointer, up);
    if (e.pointerType === 'pen') penned = performance.now();
    if (pointers.size > 1) { if (!live || live.far < 26) { drop(); navFrom(); } return; }
    if (e.pointerType === 'touch' && penned && performance.now() - penned < 60000) { navFrom(); return; }
    e0 = e.pointerType;

    // 2D pan with middle-mouse or Space held
    if (isMiddle || spaceHeld) {
      if (spaceHeld) spaceDragged = true;
      panDrag = { x, y, vx: view.x, mid: view.mid, dy: view.dy };
      return;
    }

    // minimap scrub
    if (y < (e.pointerType === 'mouse' ? MAP + 2 : MAP + 6) && across() < long() - .5) { going = true; goTo(x); return; }
    // bar ruler locate + sticky notes (Chords button, Transition sticky notes, Chord sticky notes + resize)
    if (y < TOP()) {
      const anchorAt = r => {
        const sr = sheet.getBoundingClientRect();
        return { getBoundingClientRect: () => ({ left: sr.left + r.x, right: sr.left + r.x + r.w, top: sr.top + r.y, bottom: sr.top + r.y + r.h, width: r.w, height: r.h }), focus: () => sheet.focus() };
      };
      if (stickyOn && Sticky) {
        if (x < LEFT() && y >= MAP + RULER_H && y < MAP + RULER_H + TX_H) {
          txMenu(anchorAt({ x: 0, y: MAP + RULER_H, w: LEFT(), h: TX_H }), Sticky.txSpans(song()).find(q => q.endBar * 16 > view.x));
          return;
        }
        if (stickyBtnRect && x >= stickyBtnRect.x && x <= stickyBtnRect.x + stickyBtnRect.w && y >= stickyBtnRect.y && y <= stickyBtnRect.y + stickyBtnRect.h) {
          progMenu(anchorAt(stickyBtnRect), activeProgIdx());
          return;
        }
        const txHit = txRects.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
        if (txHit) {
          txMenu(anchorAt(txHit), txHit.tx);
          return;
        }
        const cHit = chordRects.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
        if (cHit) {
          const edgeHit = cHit.w >= 34 && x >= cHit.x + cHit.w - 10;
          chordDrag = { p: cHit.cs.p, i: cHit.cs.i, startX: x, origBeats: cHit.cs.ch.beats || 4, moved: false, resize: edgeHit, r: cHit, cs: cHit.cs };
          return;
        }
      }
      const bar = clamp(Math.floor(atX(x) / 16), 0, bars() - 1);
      C.exec('transport.locate', { bar });
      say(msg('sheet-from-bar', { bar: bar + 1 }));
      return;
    }
    // left margin drum pad click -> audition pad!
    if (drums() && x < LEFT() && y >= TOP()) {
      const pad = clamp(Math.floor(atY(y) / 100), 0, rows() - 1);
      M.start?.(); strike(pad, 100);
      return;
    }
    // "+ 4 bars" pill on canvas desk
    if (addBarsRect && x >= addBarsRect.x && x <= addBarsRect.x + addBarsRect.w && y >= addBarsRect.y && y <= addBarsRect.y + addBarsRect.h) {
      extend();
      return;
    }
    // hit test Pieces of Paper drawn on canvas
    const ph = paperHit(x, y);
    if (ph) {
      if (ph.part === 'head') {
        paperDrag = { t: ph.t, startX: x, startY: y, origAt: ph.r.at, origY: ph.r.yFrac, moved: false };
        return;
      }
      paperDrag = { t: ph.t, body: true, duplicate: ph.part === 'dup', startX: x, startY: y };
      return;
    }
    if (atX(x) > long() + .5 || atX(x) < -.5) { say(msg('sheet-ends')); return; }
    if (tool === T_RUB || isPenErase) { rubbed = { path: [], x, y, whole: isPenErase }; rubTo(x, y, isPenErase); }
    else if (tool === T_SLICE) { sliceCut = { px: [[x, y]], l: [musicAt(x, y)] }; stale = true; }
    else if (tool === T_SEL) pick(x, y, e);
    else begin(x, y, e);
  });
  sheet.addEventListener('pointermove', e => {
    const [x, y] = spot(e);
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'touch' && !paperOverlay) {
        cursor = [x, y]; stale = true;
        if (stickyOn && Sticky && y < TOP()) {
          const ci = chordRects.findIndex(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
          if (ci !== stickyHover) { stickyHover = ci; rule(); }
          const cr = ci >= 0 ? chordRects[ci] : null;
          const overTx = txRects.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
          const overBtn = stickyBtnRect && x >= stickyBtnRect.x && x <= stickyBtnRect.x + stickyBtnRect.w && y >= stickyBtnRect.y && y <= stickyBtnRect.y + stickyBtnRect.h;
          sheet.style.cursor = cr && cr.w >= 34 && x >= cr.x + cr.w - 10 ? 'ew-resize' : (cr || overTx || overBtn ? 'pointer' : '');
        } else {
          if (stickyHover >= 0) { stickyHover = -1; rule(); }
          if (sheet.style.cursor) sheet.style.cursor = '';
        }
      }
      return;
    }
  });
  function dragPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    const [x, y] = spot(e);
    pointers.set(e.pointerId, [x, y]); cursor = null;
    if (nav) return navTo();
    if (chordDrag) {
      if (chordDrag.resize && Math.abs(x - chordDrag.startX) > 4) chordDrag.moved = true;
      if (chordDrag.moved) {
        const beats = clamp(Math.round((chordDrag.origBeats + (x - chordDrag.startX) / view.px / 4) * 2) / 2, 1, 32);
        chordDrag.beats = beats;
        rule();
      }
      return;
    }
    if (panDrag) {
      view.x = panDrag.vx - (x - panDrag.x) / view.px;
      if (drums()) view.dy = panDrag.dy + (y - panDrag.y);
      else view.mid = panDrag.mid + (y - panDrag.y) / view.py;
      keepIn(); soon();
      return;
    }
    if (paperDrag) {
      if (Math.hypot(x - paperDrag.startX, y - paperDrag.startY) > 5) paperDrag.moved = true;
      if (paperDrag.moved && !paperDrag.body) {
        const at = clamp(paperDrag.origAt + (x - paperDrag.startX) / view.px, 0, Math.max(0, long() - 4));
        const yf = clamp(paperDrag.origY + (y - paperDrag.startY) / Math.max(120, paperHigh() * .66), .02, .78);
        paperDrag.preview = { t: paperDrag.t, at, y: yf };
        soon();
      }
      return;
    }
    if (going) return goTo(x);
    if (sliceCut) { sliceCut.px.push([x, y]); sliceCut.l.push(musicAt(x, y)); stale = true; return; }
    if (songNoteDrag) {
      const k = L.of(track()), grid = k.time > 0 && !e.altKey ? k.grid : 1;
      const d = (x - songNoteDrag.x) / view.px;
      songNoteDrag.by = grid ? Math.round(d / grid) * grid : d;
      songNoteDrag.up = e.shiftKey ? 0 : Math.round((songNoteDrag.y - y) / (drums() ? view.dh : view.py * 100));
      stale = true;
      return;
    }
    if (live) { const all = e.getCoalescedEvents?.() ?? []; for (const q of all.length ? all : [e]) onward(...spot(q), q); }
    else if (rubbed) rubTo(x, y, !!rubbed.whole);
    else if (move || box0) pickMove(x, y, e);
  }
  const up = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (e.type === 'pointercancel') { pointers.clear(); nav = null; drop(); draw(); return; }
    if (nav) { if (pointers.size) navFrom(); else nav = null; return; }
    if (panDrag) { panDrag = null; return; }
    if (chordDrag) {
      const cd = chordDrag; chordDrag = null;
      if (cd.moved) { C.exec('chord.beats', { p: cd.p, i: cd.i, value: cd.beats }); draw(); } else {
        const sr = sheet.getBoundingClientRect();
        const anchor = { getBoundingClientRect: () => ({ left: sr.left + cd.r.x, right: sr.left + cd.r.x + cd.r.w, top: sr.top + cd.r.y, bottom: sr.top + cd.r.y + cd.r.h, width: cd.r.w, height: cd.r.h }), focus: () => sheet.focus() };
        chordMenu(anchor, cd.cs);
      }
      return;
    }
    if (paperDrag) {
      const pd = paperDrag; paperDrag = null;
      if (pd.preview) C.exec('hand.place', pd.preview);
      else if (!pd.moved && pd.duplicate) duplicatePaper(pd.t);
      else if (!pd.moved) openPaper({ track: pd.t });
      return;
    }
    if (going) going = false;
    else if (sliceCut) {
      const cut = sliceCut.l; sliceCut = null;
      if (cut.length >= 2) doSlice({ cut });
      else { const i = markAt(T(), spot(e)[0], spot(e)[1]); if (i >= 0) doSlice({ list: [i] }); }
      stale = true;
    } else if (songNoteDrag) {
      const d = songNoteDrag; songNoteDrag = null;
      if (d.by || d.up) {
        if (run('chalk.noteMove', { at: d.pn.at, n: d.pn.n, by: d.by, up: d.up })) {
          const at = d.pn.at + d.by;
          selNote = { ...d.pn, at, k:A.sectionAtBar(Math.floor(at/16)),
            n:d.pn.n + d.up, c:d.pn.c + d.up*100, pad:d.pn.pad + d.up };
        }
      }
      changed();
    } else if (live) lift(); else if (rubbed) rubEnd(); else if (move || box0) pickEnd();
  };
  sheet.addEventListener('pointerleave', () => { cursor = null; if (stickyHover >= 0) { stickyHover = -1; rule(); } stale = true; });

  // A single rail. Stacked notes share a picker, so even the one behind can be
  // reached without changing zoom. The hand previews a drag and commits on lift.
  const empty = [];
  const notes = () => track()?.stickies || empty;
  const selectedNote = () => notes().includes(notePick) ? notePick : null;
  const noteName = n => n && typeof n.id === 'string' && n.id.startsWith('tx:') ? (n.program?.name || msg('tx-sticky-title')) : msg('sticky-' + n.id);
  const noteAt = x => clamp(Math.floor(atX(x) / 16), 0, bars() - 1);
  function noteAction(action, args) {
    if (hand.fresh) {
      const why = A.sticky.reason(song(), T(), action, args);
      if (why) { say(why); return false; }
    }
    if (!run('sticky.' + action, args)) return false;
    notePick = action === 'remove' ? null : notes()[args.i ?? notes().length - 1];
    if (notePick && (X(notePick.bar * 16) >= width - 16 || X(A.sticky.end(notePick) * 16) <= LEFT())) view.x = notePick.bar * 16;
    sel = [];
    changed();
    return true;
  }
  function drawRail() {
    rail.hidden = !stickyOn || !Sticky;
    if (rail.hidden) return;
    rail.style.top = (TOP() - noteHeight()) + 'px';
    rail.style.height = noteHeight() + 'px';
    const key = [T(), view.x, view.px, LEFT(), width, notePick, notes()];
    if (key.every((v, i) => v === railKey[i])) return;
    railKey = key;
    const add = button('sticky-add', '+', () => noteMenu(add, noteAt(LEFT() + 1)), {
      class: 'hs-note-add', 'aria-label': msg('sticky-put'), title: msg('sticky-put-tip'),
    });
    const row = h('div', { class: 'hs-notes', style: { left: LEFT() + 'px' }, title: msg('sticky-put-tip') });
    row.onclick = e => { if (e.target === row) noteMenu(add, noteAt(spot(e)[0])); };
    notes().forEach((n, i) => {
      const r = A.sticky.recipe(n.id), x = X(n.bar * 16), w = n.beats * 4 * view.px;
      if (!r || x + w <= LEFT() || x >= width) return;
      const behind = notes().find((other, j) => j !== i && other.bar < A.sticky.end(n) && n.bar < A.sticky.end(other));
      const b = h('button', { type: 'button', class: 'hs-note', 'data-k': 'sticky-' + i,
        'aria-pressed': String(n === notePick), title: noteName(n) + ' \u00b7 ' + msg('sticky-help'),
        'aria-label': [noteName(n), msg('sticky-bar', { bar: n.bar + 1 }), msg('sticky-beats', { beats: n.beats }),
          msg('sticky-amount') + ' ' + n.amount + '%'].join(', '),
        style: { left: x - LEFT() + 'px', width: w + 'px', '--paper': r.bg, '--ink': r.ink, '--edge': r.edge } },
        h('span', { class: 'hs-slip' }, h('b', null, noteName(n)), r.transform ? null : Sticky.trace(n)), h('i'));
      if (behind) {
        b.classList.add('stack');
        b.style.setProperty('--behind', A.sticky.recipe(behind.id)?.bg || r.edge);
      }
      b.onpointerdown = e => {
        if (e.button) return;
        e.preventDefault();
        sheet.focus({ preventScroll: true });
        const start = e.clientX, box = b.getBoundingClientRect();
        const edge = start > box.right - Math.min(box.width * .4, coarse.matches ? 44 : 14);
        let delta = 0, moved = false;
        art.followPointer(b, e, ev => {
          const dx = ev.clientX - start;
          if (!moved && Math.abs(dx) < 5) return;
          moved = true;
          delta = clamp(Math.round(dx / view.px / 4), edge ? 1 - n.beats : -n.bar * 4,
            Math.min((bars() - A.sticky.end(n)) * 4, edge ? 128 - n.beats : Infinity));
          if (edge) b.style.width = (n.beats + delta) * 4 * view.px + 'px';
          else b.style.transform = 'translateX(' + delta * 4 * view.px + 'px)';
        }, ev => {
          b.style.width = w + 'px'; b.style.transform = '';
          if (ev.type !== 'pointerup' || !b.isConnected || notes()[i] !== n) return;
          if (!moved) noteMenu(b, n.bar, i);
          else if (delta) edge ? noteAction('size', { i, beats: n.beats + delta }) : noteAction('move', { i, bar: n.bar + delta / 4 });
        });
      };
      b.onkeydown = e => {
        if (e.key !== 'Delete' && e.key !== 'Backspace') return;
        e.stopPropagation(); e.preventDefault();
        if (noteAction('remove', { i })) focusNote(i);
      };
      b.onclick = e => { if (!e.detail) noteMenu(b, n.bar, i); };
      row.append(b);
    });
    const focus = rail.contains(document.activeElement) && document.activeElement.dataset.k;
    rail.replaceChildren(row, add);
    if (focus) (rail.querySelector('[data-k="' + focus + '"]') || add).focus({ preventScroll: true });
  }
  function focusNote(i) {
    const key = i < 0 || !notes().length ? 'sticky-add' : 'sticky-' + Math.min(i, notes().length - 1);
    (rail.querySelector('[data-k="' + key + '"]') || sheet).focus({ preventScroll: true });
  }
  function noteMenu(anchor, bar, i = -1) {
    const n = notes()[i], pop = h('div', { class: 'hs-sticky-pop hs-note-pop' });
    const label = n ? noteName(n) : msg('sticky-put');
    notePick = n || null; sel = [];
    const rect = anchor.getBoundingClientRect(), pinned = { getBoundingClientRect: () => rect };
    const action = (key, text, tip, go) => button('sticky-' + key, text, () => { P.closeMenu(); go(); }, { title: tip });
    const tip = k => msg('sticky-' + k + '-tip');
    const other = notes().flatMap((q, j) => j !== i && (n ? Math.abs(X(q.bar * 16) - X(bar * 16)) < 44 ||
      q.bar < A.sticky.end(n) && bar < A.sticky.end(q) : q.bar <= bar && bar < A.sticky.end(q))
      ? [action('open-' + j, noteName(q), msg('sticky-help'), () => noteMenu(pinned, q.bar, j))] : []);
    const row = (...kids) => h('div', { class: 'hs-sticky-row' }, kids);
    pop.append(h('strong', null, label, ' · ', msg('sticky-bar', { bar: bar + 1 })));
    if (other.length) pop.append(row(other));
    if (n) {
      const out = h('output', null, n.amount + '%');
      pop.append(h('label', { title: tip('amount') }, msg('sticky-amount'),
        h('input', { type: 'range', min: 0, max: 100, value: n.amount, 'data-k': 'sticky-amount',
          oninput: e => write(out, e.target.value + '%'),
          'aria-label': msg('sticky-amount'),
          onchange: e => {
            if (!noteAction('amount', { i, amount: +e.target.value })) {
              e.target.value = notes()[i]?.amount ?? 0;
              write(out, e.target.value + '%');
            }
          } }), out));
      pop.append(row(action('cut', msg('sheet-cut'), tip('cut'), () => doCopy(true)),
        action('copy', msg('sheet-clip-copy'), tip('copy'), () => doCopy()),
        action('duplicate', msg('sticky-duplicate'), tip('duplicate'), doDuplicate),
        action('remove', msg('sticky-remove'), tip('remove'), () => noteAction('remove', { i }))));
      pop.append(h('div', { class: 'hs-sticky-sec' }, h('h5', { title: tip('size') }, msg('sticky-length')), row(
        ...[1, 2, 4, 8, 16].filter(beats => bar + beats / 4 <= bars()).map(beats =>
          action('beats-' + beats, beats, msg('sticky-beats', { beats }), () => noteAction('size', { i, beats }))))));
      pop.append(action('add-here', msg('sticky-add-here'), tip('put'), () => noteMenu(pinned, bar)));
    }
    if (A.chalk.clip?.sticky) pop.append(action('paste', msg('sheet-paste-here'), tip('paste'), () => doPaste(bar * 16)));
    if (root.S88TransformGrid) {
      const txBox = h('div', { class: 'hs-sticky-sec' });
      const openTxSticky = () => {
        const host = h('div', { style: { width: 'min(500px, 88vw)', 'max-width': '100%' } });
        const popEl = P.menu(pinned, [host], { label: msg('tx-sticky-title') });
        if (popEl) popEl.style.maxWidth = 'min(540px, 94vw)';
        const beats = n?.beats ?? Math.min(8, (bars() - bar) * 4);
        const ctx = A.transforms.ctxOf(song(), T());
        const fromStep = Math.round((n?.bar ?? bar) * ctx.barSteps);
        const toStep = fromStep + beats * ctx.beatSteps;
        const input = A.transforms.previewInput(song(), T(), track().cur || 0, { fromStep, toStep });
        root.S88TransformGrid.mount(host, {
          program: n?.program || root.S88Transforms?.preset('call-answer'),
          attached: !!n?.program,
          allowEmptyApply: true,
          previewOnMount: false,
          sourceNotes: input.notes,
          context: input.context,
          onApply(prog) {
            P.closeMenu();
            const what = n ? 'change' : 'put';
            const args = n ? { i, id: 'tx:' + prog.id, program: prog } : { bar, id: 'tx:' + prog.id, beats, amount: 100, program: prog };
            noteAction(what, args);
          },
          ...(n ? { onRemove: () => { P.closeMenu(); noteAction('remove', { i }); } } : {}),
          onClose: () => P.closeMenu(),
        });
      };
      txBox.append(h('h5', null, msg('tx-sticky-title')), row(button('sticky-tx', n?.program ? msg('tx-sticky-edit') : msg('tx-title'), openTxSticky)));
      pop.append(txBox);
    }
    const reasons = new Map();
    for (const [title, group] of [[msg('sticky-effects'), Sticky.FX_STICKIES], [msg('sticky-movement'), Sticky.MOD_STICKIES]]) {
      const choices = row();
      for (const r of group) {
        const id = r.id, what = n ? 'change' : 'put';
        const args = n ? { i, id } : { bar, id, beats: Math.min(r.beats, (bars() - bar) * 4) };
        const why = A.sticky.reason(song(), T(), what, args);
        if (why) {
          if (!reasons.has(why)) reasons.set(why, []);
          reasons.get(why).push(noteName(r));
          continue;
        }
        const b = action(id, noteName(r), tip(id), () => noteAction(what, args));
        b.classList.add('mood');
        b.setAttribute('aria-pressed', String(n?.id === id));
        b.style.setProperty('--m-bg', r.bg); b.style.setProperty('--m-ink', r.ink); b.style.setProperty('--m-edge', r.edge);
        if (r.shape) b.prepend(root.S88Moving.tile(A.sticky.wave(r)));
        choices.append(b);
      }
      if (choices.childElementCount) pop.append(h('div', { class: 'hs-sticky-sec' }, h('h5', null, title), choices));
    }
    for (const [why, names] of reasons) pop.append(h('small', null, reasons.size === 1 && !pop.querySelector('.mood') ? why : names.join(', ') + ' — ' + why));
    pop.append(h('p', { class: 'hs-sticky-why' }, n ? msg('sticky-help') : tip('put')));
    const menu = P.menu(pinned, [pop], { label, closed: () => { changed(); focusNote(i); } });
    menu.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && ['c', 'x', 'v', 'd'].includes(e.key.toLowerCase())) {
        e.stopPropagation(); e.preventDefault(); P.closeMenu();
        ({ c: () => doCopy(), x: () => doCopy(true), d: doDuplicate, v: () => doPaste(n ? null : bar * 16) })[e.key.toLowerCase()]();
      }
    });
  }

  // ---------------------------------------------------------------- Sticky notes: Chords & Transitions popovers
  function activeProgIdx() {
    const s = M.song, at = Math.max(0, view.x + 0.1);
    let pos = 0, sec = s.sections?.[0];
    for (const q of s.sections || []) {
      const end = pos + (q.bars || 1) * (q.repeat || 1) * 16;
      if (at < end) { sec = q; break; }
      pos = end;
      sec = q;
    }
    const sc = sec && s.scenes?.find(x => x.id === sec.scene);
    return Math.max(0, (s.progs || []).findIndex(pr => pr.id === sc?.prog));
  }
  function hearChord(ch) {
    if (!ch || !root.S88Chords?.spell) return;
    const s = M.song, t = s.tracks.findIndex((tr, i) => tr.mode !== 3 && tr.mode !== 4 && !tr.mute && (i === T() || !drawn().includes(i)));
    const pt = t >= 0 ? t : s.tracks.findIndex(tr => tr.mode !== 3 && tr.mode !== 4);
    if (pt < 0) return;
    try {
      const notes = root.S88Chords.spell(ch, s, 60).slice(0, 6);
      M.start?.();
      for (const n of notes) M.noteOn(pt, n, 76);
      setTimeout(() => { for (const n of notes) M.noteOff(pt, n); }, 420);
    } catch { /* silent fallback */ }
  }
  function progMenu(anchor, pIdx = activeProgIdx()) {
    const s = M.song;
    const pop = h('div', { class: 'hs-sticky-pop' });
    const groups = [['classical', 'sticky-classical'], ['dance', 'sticky-dance'], ['jazz', 'sticky-jazz']];
    const sections = groups.map(([gid, labelKey]) => h('div', { class: 'hs-sticky-sec' },
      h('h5', null, msg(labelKey)),
      h('div', { class: 'hs-sticky-row' }, Sticky.PROGRESSIONS.filter(x => x.group === gid).map(pr =>
        h('button', {
          type: 'button', class: 'pl-b hs-prog-btn',
          onclick: () => {
            C.exec('prog.chords', { p: pIdx, chords: O.clone(pr.chords) });
            say(msg('sticky-applied', { name: pr.name }));
            hearChord(pr.chords[0]);
            P.closeMenu();
            changed();
          },
        }, h('b', null, pr.name), h('small', null, pr.desc))))));
    const foot = h('div', { class: 'hs-sticky-row' },
      h('button', { type: 'button', class: 'pl-b', onclick: () => {
        const list = s.progs?.[pIdx]?.chords || [];
        C.exec('chord.add', { p: pIdx, i: list.length - 1, chord: { deg: 'I', q: 'MAJ', beats: 4 } });
        P.closeMenu(); changed();
      } }, msg('sticky-add-chord')),
      h('button', { type: 'button', class: 'pl-b', disabled: !(s.progs?.[pIdx]?.chords?.length > 1), onclick: () => { C.exec('prog.smooth', { p: pIdx }); P.closeMenu(); changed(); } }, msg('sticky-smooth-bass')),
      h('button', { type: 'button', class: 'pl-b', disabled: (s.sections?.length || 0) < 2, onclick: () => { C.exec('section.autoTx'); P.closeMenu(); changed(); } }, msg('sticky-tx-suggest')),
      h('button', { type: 'button', class: 'pl-b', onclick: () => { stickyOn = !stickyOn; P.closeMenu(); changed(); } }, msg(stickyOn ? 'sticky-hide' : 'sticky-show')));
    pop.replaceChildren(...sections, foot);
    P.menu(anchor, [pop], { label: msg('sticky-progressions') });
  }
  function replaceChoices(pop, children) {
    const key = pop.contains(document.activeElement) && document.activeElement.dataset.k;
    pop.replaceChildren(...children.filter(Boolean));
    if (key) {
      const buttons = [...pop.querySelectorAll('button')];
      (buttons.find(b => b.dataset.k === key) || buttons[0])?.focus({ preventScroll: true });
    }
  }
  function chordMenu(anchor, cs) {
    const { p, i } = cs;
    const pop = h('div', { class: 'hs-sticky-pop' });
    const render = () => {
      const s = M.song, list = s.progs?.[p]?.chords || [], ch = list[i];
      if (!ch) { P.closeMenu(); return; }
      const info = Sticky.classify(ch, list, s, i, true);
      const name = root.S88ChordWhy?.name ? root.S88ChordWhy.name(ch, s) : (ch.root || ch.deg || '');
      let whyText = '';
      try { if (info.why?.says) { const t = msg(info.why.says, info.why.a || {}); if (t !== info.why.says) whyText = t; } } catch { /* ignore */ }
      const roleTag = info.label.toLowerCase() === info.role.toLowerCase() ? info.label : info.label + ' · ' + info.role;
      const head = h('div', { class: 'hs-sticky-head', style: { '--sticky-bg': info.bg, '--sticky-edge': info.edge, '--sticky-ink': info.ink } },
        h('div', null, h('b', null, name + '  '), h('small', null, info.roman)),
        h('small', null, roleTag));

      const moods = h('div', { class: 'hs-sticky-sec' },
        h('h5', null, msg('sticky-mood')),
        h('div', { class: 'hs-sticky-row' }, Sticky.MOOD_LIST.map(mk => {
          const m = Sticky.MOODS[mk];
          return h('button', {
            type: 'button', class: 'pl-b mood', 'data-k': 'mood-' + mk, 'aria-pressed': String(info.key === mk),
            style: { '--m-bg': m.bg, '--m-edge': m.edge, '--m-ink': m.ink },
            onclick: () => {
              const next = Sticky.applyMood(ch, mk, s);
              const nextList = list.slice(); nextList[i] = next;
              C.exec('prog.chords', { p, chords: nextList });
              hearChord(next); changed(); render();
            },
          }, Sticky.MOOD_LABEL[mk]?.() || m.label);
        })));

      const degs = h('div', { class: 'hs-sticky-sec' },
        h('h5', null, msg('sticky-chords')),
        h('div', { class: 'hs-sticky-row' }, ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'bVI', 'bVII', 'bII'].map(deg =>
          h('button', {
            type: 'button', class: 'pl-b', 'data-k': 'degree-' + deg, 'aria-pressed': String((ch.deg || '').toUpperCase() === deg.toUpperCase() && !ch.root),
            onclick: () => {
              const nextList = list.slice(); nextList[i] = { ...ch, deg, root: '' };
              C.exec('prog.chords', { p, chords: nextList });
              hearChord(nextList[i]); changed(); render();
            },
          }, deg.replace('b', '♭')))));

      const quals = h('div', { class: 'hs-sticky-sec' }, Sticky.QUAL_GROUPS.map(([gName, ql]) => [
        h('h5', null, gName),
        h('div', { class: 'hs-sticky-row' }, ql.map(q =>
          h('button', {
            type: 'button', class: 'pl-b', 'data-k': 'quality-' + q, 'aria-pressed': String(String(ch.q || 'MAJ').toUpperCase() === q),
            onclick: () => { C.exec('chord.q', { p, i, value: Math.max(0, root.S88Chords.QUALS.indexOf(q)) }); hearChord(M.song.progs[p].chords[i]); changed(); render(); },
          }, q === 'MAJ' ? 'maj' : q === 'MIN' ? 'min' : q === 'M7' ? 'm7' : q === 'MAJ7' ? '△7' : q === 'M7B5' ? 'ø7' : q === 'MIN9' ? 'm9' : q.toLowerCase()))),
      ]).flat());

      const lens = h('div', { class: 'hs-sticky-sec' },
        h('h5', null, msg('sticky-length')),
        h('div', { class: 'hs-sticky-row' }, [1, 2, 4, 8, 16].map(b =>
          h('button', {
            type: 'button', class: 'pl-b', 'data-k': 'beats-' + b, 'aria-pressed': String((ch.beats || 4) === b),
            onclick: () => { C.exec('chord.beats', { p, i, value: b }); changed(); render(); },
          }, msg('hand-beats-value', { beats: b })))));

      let offers = [];
      try { if (root.S88ChordWhy?.offers) offers = root.S88ChordWhy.offers(list, s, i, { turns: true }).slice(0, 5); } catch { /* ignore */ }
      const nextSec = offers.length ? h('div', { class: 'hs-sticky-sec' },
        h('h5', null, msg('sticky-next')),
        h('div', { class: 'hs-sticky-row' }, offers.map(of => {
          const oName = root.S88ChordWhy.name(of.chord, s);
          const oi = Sticky.classify(of.chord, [...list, of.chord], s, list.length, true);
          return h('button', {
            type: 'button', class: 'pl-b mood',
            style: { '--m-bg': oi.bg, '--m-edge': oi.edge, '--m-ink': oi.ink },
            onclick: () => { C.exec('chord.add', { p, i, chord: { ...of.chord, beats: ch.beats || 4 } }); hearChord(of.chord); changed(); P.closeMenu(); },
          }, oName + ' · ' + oi.label);
        }))) : null;

      const foot = h('div', { class: 'hs-sticky-row' },
        h('button', { type: 'button', class: 'pl-b', onclick: () => { C.exec('chord.add', { p, i, chord: { ...ch, beats: ch.beats || 4 } }); changed(); P.closeMenu(); } }, msg('sticky-add-chord')),
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'smooth', onclick: () => { C.exec('prog.smooth', { p }); changed(); render(); } }, msg('sticky-smooth-bass')),
        h('button', { type: 'button', class: 'pl-b', onclick: () => { P.closeMenu(); progMenu(anchor, p); } }, msg('sticky-progressions') + '…'),
        list.length > 1 ? h('button', { type: 'button', class: 'pl-b bad', onclick: () => { C.exec('chord.remove', { p, i }); changed(); P.closeMenu(); } }, msg('sticky-remove-chord')) : null);

      replaceChoices(pop, [head, whyText ? h('p', { class: 'hs-sticky-why' }, whyText) : null, moods, degs, quals, lens, nextSec, foot]);
    };
    hearChord(cs.ch);
    render();
    P.menu(anchor, [pop], { label: msg('sticky-chords') });
  }
  function txMenu(anchor, tx) {
    const k = tx.k;
    const pop = h('div', { class: 'hs-sticky-pop' });
    const render = () => {
      const s = M.song, cur = s.sections?.[k]?.transition;
      const feel = cur ? Sticky.txFeel(cur.mode) : Sticky.TX_GROUPS[0];
      const head = h('div', { class: 'hs-sticky-head', style: { '--sticky-bg': feel.bg, '--sticky-edge': feel.edge, '--sticky-ink': feel.ink } },
        h('div', null, h('b', null, cur ? Sticky.modeName(cur.mode) : msg('sticky-tx')), h('small', null, '  ' + tx.name)),
        h('small', null, cur ? feel.tag : ''));
      const groups = Sticky.TX_GROUPS.map(grp => h('div', { class: 'hs-sticky-sec' },
        h('h5', null, grp.label()),
        h('div', { class: 'hs-sticky-row' }, grp.modes.map(mode =>
          h('button', {
            type: 'button', class: 'pl-b tx', 'data-k': 'mode-' + mode, 'aria-pressed': String(cur?.mode === mode),
            style: { '--t-bg': grp.bg, '--t-edge': grp.edge, '--t-ink': grp.ink },
            onclick: () => { C.exec('section.transition', { k, mode }); changed(); render(); },
          }, Sticky.modeName(mode))))));
      const lens = cur ? h('div', { class: 'hs-sticky-sec' },
        h('h5', null, msg('sticky-length')),
        h('div', { class: 'hs-sticky-row' }, ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS', '4 BARS'].map(l =>
          h('button', {
            type: 'button', class: 'pl-b', 'data-k': 'length-' + l, 'aria-pressed': String(!cur.beats && (cur.length || '1 BAR') === l),
            onclick: () => { C.exec('section.txLength', { k, value: M.REMIX_LENGTHS.indexOf(l) }); changed(); render(); },
          }, l.replace(' BARS', '').replace(' BAR', ''))))) : null;
      const foot = h('div', { class: 'hs-sticky-row' },
        cur ? h('button', { type: 'button', class: 'pl-b', onclick: () => {
          const lb = cur.beat != null && cur.beats ? cur.beats / 4 : (M.REMIX_BARS[Math.max(0, M.REMIX_LENGTHS.indexOf(cur.length || '1 BAR'))] || 1);
          M.start?.(); C.exec('transport.locate', { bar: Math.max(0, Math.floor(tx.endBar - lb - 1)) }); if (!A.playing()) C.exec('transport.play');
        } }, msg('sticky-tx-hear')) : null,
        (s.sections?.length || 0) > 1 ? h('button', { type: 'button', class: 'pl-b', 'data-k': 'suggest', onclick: () => { C.exec('section.autoTx'); changed(); render(); } }, msg('sticky-tx-suggest')) : null,
        cur ? h('button', { type: 'button', class: 'pl-b bad', onclick: () => { C.exec('section.transition', { k, mode: '' }); changed(); P.closeMenu(); } }, msg('sticky-tx-remove')) : null);
      replaceChoices(pop, [head, ...groups, lens, foot]);
    };
    render();
    P.menu(anchor, [pop], { label: msg('sticky-tx') });
  }

  // right-click context menu on canvas or drum margin
  sheet.addEventListener('contextmenu', e => {
    if (paperOverlay) return;
    e.preventDefault();
    const [x, y] = spot(e);
    const anchor = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }), focus: () => sheet.focus() };
    if (drums() && x < LEFT() && y >= TOP()) {
      const pad = clamp(Math.floor(atY(y) / 100), 0, rows() - 1), k = L.of(track());
      const fillEvery = step => {
        const strokes = [];
        for (let s = 0; s < long(); s += step) strokes.push(K.stroke(1, [[s, pad * 100 + 50, 96]]));
        run('chalk.draw', { strokes });
        changed();
      };
      P.menu(anchor, [
        { head: padName(pad) },
        { label: msg('sheet-drum-fill-beat'), go: () => fillEvery(4) },
        { label: msg('sheet-drum-fill-half'), go: () => fillEvery(2) },
        '-',
        { label: msg('sheet-clear-pad', { pad: padName(pad) }), bad: true, go: () => { run('chalk.remove', { pad }); changed(); } },
      ], { label: padName(pad) });
      return;
    }
    notePick = null; drawRail();
    const clickStep = Math.max(0, Math.round(atX(x) / Math.max(1, L.of(track()).grid)) * Math.max(1, L.of(track()).grid));
    const [va, vb] = viewRange(), hasInk = ink().strokes.length > 0;
    P.menu(anchor, [
      { label: msg('sheet-cut'), off: !sel.length, keys: '⌘X', go: () => doCopy(true) },
      { label: msg('sheet-clip-copy'), off: !hasInk, keys: '⌘C', go: () => doCopy(false) },
      { label: msg('sheet-paste-here'), off: !A.chalk.clip?.sticky && !A.chalk.clip?.strokes?.length, keys: '⌘V', go: () => doPaste(clickStep) },
      { label: msg('sheet-copy'), off: !hasInk, keys: '⌘D', go: doDuplicate },
      '-',
      { label: msg('sheet-select-all'), off: !hasInk, keys: '⌘A', go: doSelectAll },
      { label: msg('sticky-progressions') + '…', go: () => progMenu(anchor, activeProgIdx()) },
      { label: msg('sticky-tx-suggest'), off: (M.song.sections?.length || 0) < 2, go: () => { C.exec('section.autoTx'); changed(); } },
      { label: msg(stickyOn ? 'sticky-hide' : 'sticky-show'), go: () => { stickyOn = !stickyOn; changed(); } },
      { label: msg('sheet-flip'), off: !hasInk, go: () => change({ flip: true }, msg('sheet-flipped')) },
      { label: msg('sheet-back'), off: !hasInk, go: () => change({ back: true }, msg('sheet-backed')) },
      '-',
      { label: msg('sheet-clear-view', { from: va / 16 + 1, to: Math.max(va / 16 + 1, vb / 16) }), off: !hasInk, go: () => { run('chalk.remove', { from: va, to: vb }); sel = []; changed(); } },
      { label: msg('sheet-clear-track', { name: nameOf(T()) }), bad: true, off: !C.can('chalk.remove', { t: T() }), go: () => { run('chalk.remove'); sel = []; changed(); } },
      { label: msg('sheet-clear-all'), bad: true, off: !C.can('chalk.remove', { all: true }), go: () => { C.exec('chalk.remove', { all: true }); sel = []; changed(); } },
    ], { label: msg('sheet-title') });
  });

  // keyboard shortcuts
  const spotNow = { x: null, y: null }, WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  let typed = null;
  box.addEventListener('keydown', e => {
    if (paperOverlay || e.defaultPrevented || e.target.isContentEditable ||
        e.target.closest?.('input, textarea, select, [role="textbox"], [role="slider"], [role="menu"]') ||
        document.querySelector?.('.pl-pop')) return;
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase();
      if (key === 'x') { e.preventDefault(); e.stopPropagation(); doCopy(true); return; }
      if (key === 'c') { e.preventDefault(); e.stopPropagation(); doCopy(false); return; }
      if (key === 'v') { e.preventDefault(); e.stopPropagation(); doPaste(); return; }
      if (key === 'd') { e.preventDefault(); e.stopPropagation(); doDuplicate(); return; }
      if (key === 'a') { e.preventDefault(); e.stopPropagation(); doSelectAll(); return; }
      if (key === 'z') { e.preventDefault(); e.stopPropagation(); C.exec(e.shiftKey ? 'edit.redo' : 'edit.undo'); return; }
      if (key === 'y') { e.preventDefault(); e.stopPropagation(); C.exec('edit.redo'); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-7]$/.test(e.key)) {
      tool = Number(e.key) - 1; if (tool !== T_SEL) { sel = []; selNote = null; } show(); draw();
    } else if (e.key.toLowerCase() === 'x') { tool = T_SLICE; sel = []; selNote = null; show(); draw(); }
    else if (e.key.toLowerCase() === 'e') { tool = T_RUB; sel = []; selNote = null; show(); draw(); }
    else if (e.key.toLowerCase() === 'v') { tool = T_SEL; show(); draw(); }
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.45);
    else if (e.key === '=' || e.key === '+') zoomBy(1.45);
    else if (e.key === '0') fitAll();
    else if (e.key === '[') { rubSize = Math.max(0, rubSize - 1); show(); stale = true; }
    else if (e.key === ']') { rubSize = Math.min(2, rubSize + 1); show(); stale = true; }
    else if (e.key === ' ') {
      if (e.target.tagName === 'BUTTON' || e.target.closest?.('[role="button"]')) return;
      if (!e.repeat) { spaceHeld = true; spaceDragged = false; }
    } else {
      if (e.target !== sheet) return;
      return boardKey(e);
    }
    e.preventDefault(); e.stopPropagation();
  });
  function boardKey(e) {
    const k = L.of(track()), drum = drums(), way1 = WAY[e.key];
    if (spotNow.x == null || drum !== spotNow.drum) Object.assign(spotNow, { x: Math.max(0, Math.ceil(view.x / 4) * 4), y: drum ? 50 : Math.round(view.mid / 100) * 100, drum });
    const lines = drum ? null : L.linesAt(song(), track(), k.to === 'free' ? { ...k, to: 'semi' } : k, spotNow.x);
    if (selectedNote() && ['Delete', 'Backspace', 'Escape'].includes(e.key)) {
      if (e.key === 'Escape') { notePick = null; changed(); }
      else noteAction('remove', { i: notes().indexOf(notePick) });
    } else if (way1) {
      if (sel.length) {
        const l = sel.map(i => ink().strokes[i]), b = K.box(l);
        run('chalk.change', { list: sel, by: way1[0] * (b.x0 + way1[0] * k.grid * K.FINE < 0 ? 0 : k.grid), up: way1[1] * 100 }, 'nudge' + sel.join());
      } else {
        spotNow.x = clamp(spotNow.x + way1[0] * k.grid, 0, long());
        if (way1[1]) spotNow.y = drum ? clamp(spotNow.y + way1[1] * 100, 50, rows() * 100 - 50) : lines[clamp(L.nearest(lines, spotNow.y) + way1[1], 0, lines.length - 1)].c;
        else if (!drum) { const now = L.linesAt(song(), track(), k.to === 'free' ? { ...k, to: 'semi' } : k, spotNow.x); spotNow.y = now[L.nearest(now, spotNow.y)].c; }
        if (typed) typed.push([spotNow.x, spotNow.y, 90]);
        cursor = [X(spotNow.x), Y(spotNow.y)];
        const pitch = drum ? padName(Math.floor(spotNow.y / 100)) : M.noteName(Math.round(spotNow.y / 100), track());
        write(speech, msg('sheet-position', { pitch, bar: Math.min(bars(), Math.floor(spotNow.x / 16) + 1), beat: 1 + spotNow.x % 16 / 4 }));
        if (!drum) { hush(); sounds([keyOf(spotNow.y, spotNow.x)?.n].filter(n => n != null), 80); voice.off = setTimeout(hush, 160); }
        else strike(Math.floor(spotNow.y / 100), 80);
        if (spotNow.x < view.x || spotNow.x > view.x + across()) { view.x = spotNow.x - across() / 2; draw(); }
        stale = true;
      }
    } else if (e.key === 'Enter') {
      if (typed) { const l = typed; typed = null; if (l.length > 1) run('chalk.draw', { strokes: [K.stroke(Math.min(tool, 3), l)] }); }
      else typed = [[spotNow.x, spotNow.y, 90]];
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) {
      if (run('chalk.remove', { list: sel })) { sel = []; changed(); }
    } else if (e.key === 'Escape' && (sel.length || typed)) {
      sel = []; typed = null; changed();
    } else return;
    e.preventDefault(); e.stopPropagation();
  }
  box.addEventListener('keyup', e => {
    if (e.key === ' ' && spaceHeld) {
      const wasDragged = spaceDragged;
      spaceHeld = false;
      spaceDragged = false;
      if (!wasDragged && !paperOverlay && e.target === document.activeElement) {
        const k = L.of(track());
        run('chalk.draw', { strokes: [K.stroke(1, [[spotNow.x ?? Math.max(0, Math.ceil(view.x / 4) * 4), spotNow.y ?? (drums() ? 50 : Math.round(view.mid / 100) * 100), 90]])] });
        spotNow.x = clamp((spotNow.x ?? 0) + k.grid, 0, long());
      }
    }
  });

  // ================================================================ live overlay & animation loop
  let playing = false, lastAt = -1;
  function over() {
    const g = clear(liveEl), t = T(), pen = art.crayon(g, colorOf(t)), light = paperKind ? '#1c1e21' : '#fffdf2';
    g.save(); clip(g);

    // live drum hover cell ghost
    if (drums() && cursor && !live && !rubbed && !paperOverlay && cursor[0] >= LEFT() && cursor[1] >= TOP() && tool < 4) {
      const k = L.of(track()), qStep = L.quantise(clamp(atX(cursor[0]), 0, long()), k.grid, k.time);
      const pad = clamp(Math.floor(atY(cursor[1]) / 100), 0, rows() - 1);
      const existing = K.drumHitAt(song(), t, qStep, pad, Math.max(.35, k.grid * .45));
      const cx = X(qStep), cy = Yd(pad * 100 + 50);
      g.fillStyle = existing ? 'rgba(224,90,70,.24)' : colorOf(t);
      g.globalAlpha = existing ? .9 : .28;
      g.beginPath(); g.roundRect(cx - Math.max(4, k.grid * view.px * .35), cy - view.dh * .38, Math.max(8, k.grid * view.px * .7), view.dh * .76, 4); g.fill();
      g.globalAlpha = 1;
    }

    if (live) {
      if (drums() && live.drumMode === 'paint') {
        g.globalAlpha = .72;
        for (const s100 of live.painted) pen.tick(X(s100 / 100), Yd(live.drumPad * 100 + 50), 92, view.dh);
        g.globalAlpha = 1;
      } else if (live.drumMode !== 'sweep-erase') {
        g.globalAlpha = tool === 2 ? .5 : 1;
        if (tool === 2) { const l = live.px, w = q => 5 + 16 * q[2] / 127; if (l.length > 1) pen.wash(l.map(q => [q[0], q[1] - w(q)]), l.map(q => [q[0], q[1] + w(q)])); else pen.dab(l[0][0], l[0][1], 127, 1.5); }
        else if (live.px.length < 2 || live.far < 4) pen.dab(live.px[0][0], live.px[0][1], live.px[0][2]);
        else if (tool === 1) { const every = Math.max(9, L.of(track()).grid * view.px); let next = -1; for (const q of live.px) if (next < 0 || Math.abs(q[0] - next) >= every) { pen.dab(q[0], q[1], q[2]); next = q[0]; } }
        else pen.line(live.px);
        g.globalAlpha = 1;
      }
    }

    // selection frame & marquee box
    const b = sel.length && frame();
    if (b) { g.strokeStyle = light; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); g.setLineDash([]); g.fillStyle = light; g.beginPath(); g.roundRect(b[2] - 4, (b[1] + b[3]) / 2 - 13, 8, 26, 3); g.fill(); }
    if (box0) { g.strokeStyle = light; g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeRect(box0.x, box0.y, box0.x1 - box0.x, box0.y1 - box0.y); g.setLineDash([]); }
    if (typed) { pen.line(typed.concat([[spotNow.x, spotNow.y, 90]]).map(q => [X(q[0]), Y(q[1]), q[2]])); }

    // slice cut gesture line + grabbed pattern note preview
    if (sliceCut && sliceCut.px.length > 1) {
      g.save();
      g.strokeStyle = '#ff9f6e'; g.lineWidth = 2.2; g.setLineDash([6, 4]);
      g.beginPath();
      sliceCut.px.forEach(([px, py], idx) => (idx ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
      g.restore();
    }
    if (songNoteDrag) {
      const { pn, by, up } = songNoteDrag;
      const nx0 = X(pn.at + by), nx1 = drums() ? nx0 + 10 : Math.max(nx0 + 6, X(pn.at + by + (pn.len || 1)));
      const ny = drums() ? Yd((pn.pad + up) * 100 + 50) : Yp(pn.c + up * 100);
      g.save();
      g.strokeStyle = light; g.lineWidth = 3;
      g.beginPath(); g.moveTo(nx0, ny); g.lineTo(nx1, ny); g.stroke();
      if (!local.hidden) { g.fillStyle = light; g.fillText('Shared',nx0,ny-12); }
      g.restore();
    } else if (selNote) {
      const nx0 = X(selNote.at), nx1 = drums() ? nx0 + 10 : Math.max(nx0 + 6, X(selNote.at + (selNote.len || 1)));
      const ny = drums() ? Yd(selNote.pad * 100 + 50) : Yp(selNote.c);
      g.save();
      g.strokeStyle = light; g.lineWidth = 2; g.setLineDash([4, 3]);
      g.strokeRect(nx0 - 5, ny - 8, nx1 - nx0 + 10, 16);
      if (!local.hidden) { g.fillStyle = light; g.fillText('Shared',nx0,ny-12); }
      g.restore();
    }

    // cursor (rich eraser ring showing slice/whole/all!)
    const hover = rubbed ? [rubbed.x, rubbed.y] : cursor;
    if (hover && (tool === T_RUB || rubbed)) {
      g.strokeStyle = rubAll ? '#ff9f6e' : light;
      g.lineWidth = rubMode === 'whole' || rubbed?.whole ? 2 : 1.6;
      if (rubMode === 'whole' || rubbed?.whole) g.setLineDash([4, 3]);
      g.beginPath(); g.arc(hover[0], hover[1], RUB(), 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      if (rubbed) { g.fillStyle = rubAll ? 'rgba(255,159,110,.14)' : 'rgba(255,255,255,.12)'; g.fill(); }
    } else if (hover && tool < 4 && !paperOverlay) {
      g.fillStyle = colorOf(t); g.globalAlpha = .8; g.beginPath(); g.arc(hover[0], hover[1], 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      // subtle locked pitch badge for pitched tracks
      if (!drums() && hover[0] >= LEFT() && hover[1] >= TOP()) {
        const l = L.linesAt(song(), track(), L.of(track()), clamp(atX(hover[0]), 0, long()));
        if (l.length) {
          const hit = l[L.nearest(l, atY(hover[1]))];
          if (hit?.name) {
            g.font = '600 11px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
            g.fillStyle = paperKind ? 'rgba(28,30,33,.7)' : 'rgba(255,253,242,.75)';
            g.textAlign = 'left';
            g.fillText(hit.name, hover[0] + 10, hover[1] - 8);
          }
        }
      }
    }
    g.restore();
  }
  // The moving stripe has its own transparent layer. Index only visible
  // notes, once per view, so a frame visits just the beat under the needle.
  const beats = new Map();
  function indexGlow() {
    beats.clear();
    const s = song(), solo = s.tracks.some(tr => tr.solo);
    for (const u of K.drawn(s)) {
      const tr = s.tracks[u], c = K.of(tr);
      if (c.hide || tr.mute || solo && !tr.solo || !K.saved(s,u)) continue;
      const drum = tr.mode === 3, place = drumPlace(u), y = drum ? place.y : Yp;
      for (const r of K.all(s, u)) for (const z of r.notes) {
        const end = Math.min(view.x + across(), z.at + Math.max(z.len, 1.2));
        for (let i = Math.floor(Math.max(view.x, z.at) / 4); i <= end / 4; ++i) {
          if (!beats.has(i)) beats.set(i, []);
          beats.get(i).push({ u, drum, place, y, r, z });
        }
      }
    }
  }
  let dirty = [];
  function heads(step) {
    const g = ctx(headsEl), light = paperKind ? '#1c1e21' : '#fffdf2';
    for (const rect of dirty) g.clearRect(...rect);
    dirty = [];
    if (step < 0) return;
    g.save(); clip(g);
    for (const { b, head, y, h, headH } of paperRects.values()) if (head && b.x.on) {
      const left = head.ox + (step / 4 / b.set.beats % 1) * head.span;
      dirty.push([left - 2, y, 5, h + 1]);
      g.fillStyle = head.color; g.fillRect(left - .8, y + headH, 1.6, h - headH);
    }
    const x = X(step), span = 2 * view.px + 22;
    dirty.push([x - span - 2, TOP() - 10, span + 30, height]);
    g.beginPath(); g.rect(x - span, TOP(), span + 24, height); g.clip();
    for (const { u, drum, place, y, r, z } of beats.get(Math.floor(step / 4)) || []) {
      const tail = drum || r.dots ? 1.2 : 0;
      if (step < z.at || step > z.at + Math.max(z.len, tail)) continue;
      const glow = art.crayon(g, light, u === T() ? 1.15 : .85);
      const f = clamp((step - z.at) / Math.max(tail, .01), 0, 1), v = z.pad != null ? z.pad * 100 + 50 : z.c;
      if (tail) { g.globalAlpha = 1 - f; if (drum) glow.tick(X(z.at), y(v), z.v, place.room * 1.1); else glow.dab(X(z.at), y(v), z.v, 1.5); }
      else if (r.bands) { g.globalAlpha = .5; const a = X(Math.max(z.at, step - 2)), b = X(step); glow.wash([[a, y(v) - 1], [b, y(v) - 7]], [[a, y(v) + 1], [b, y(v) + 7]]); }
      else if (r.path) { const l = r.path.filter(q => q[0] > step - 1.6 && q[0] <= step).map(q => [X(q[0]), y(q[1]), q[2]]); g.globalAlpha = .95; if (l.length > 1) glow.line(l); }
      }
    g.globalAlpha = 1;
    g.fillStyle = paperKind ? 'rgba(40,30,60,.7)' : 'rgba(255,250,225,.75)';
    g.fillRect(x, TOP(), 1.5, height);
    g.restore();
    if (x >= LEFT() - 2) {
      g.fillStyle = light; g.beginPath();
      g.moveTo(x - 5, TOP() - 8); g.lineTo(x + 6, TOP() - 8); g.lineTo(x + .75, TOP()); g.fill();
    }
  }
  function tick(now) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden || !width) return;
    if (voice.sample) { audition(...voice.sample, false); voice.sample = null; }
    if (voice.bend != null) {
      M.pitchBend(voice.t, voice.bend, voice.on[0]);
      voice.bend = null;
    }
    if (!A.audition.holds('chalk')) listenIn(); // (a take is over)
    if (playing !== !!A.playing()) { playing = !!A.playing(); stale = true; due = true; show(); }
    if (now > until && line.textContent) write(line, '');
    if (tween) { const f = clamp((performance.now() - tween.began) / 240, 0, 1); tween.f = 1 - (1 - f) ** 3; if (f >= 1) tween = null; front(); }
    if (followPlay && playing && !live && !nav && !move && !rubbed && !sliceCut && !songNoteDrag && !paperOverlay && pointers.size === 0) {
      const at = M.heardSteps();
      if (at !== lastAt && at < long() && (at > view.x + across() || at < view.x - .5) && Math.abs(at - lastAt) < 64) { view.x = Math.floor(at / 16) * 16; keepIn(); due = true; }
      lastAt = at;
    }
    if (playing && activeSection()?.k !== shownSection) layLoops();
    if (due) { due = false; draw(); }
    if (stale) { stale = false; over(); }
    if (playing || dirty.length) heads(playing ? M.heardSteps() : -1);
  }

  const observer = new ResizeObserver(([entry]) => {
    const first = !width;
    ({ width, height } = entry.contentRect);
    dpr = Math.min(2, root.devicePixelRatio || 1);
    if (first) {
      const startBar = A.chalk.go?.bar ?? host?.viewBar?.() ?? 0;
      // Show the whole song from start to end when it fits, or stay locked to Arrange's bar.
      view.px = (width - LEFT()) / (16 * Math.min(bars(), width < 700 ? 4 : Math.max(8, Math.min(bars(), 32))));
      view.py = clamp(paperHigh() / (width < 700 ? 2600 : 3200), .035, 1.2);
      look();
      view.x = startBar * 16;
      keepIn();
      if (A.chalk.go) delete A.chalk.go;
    }
    layLoops(); layChalks();
    draw();
  });
  observer.observe(sheet);
  let tracks = root.S88Doc.whos();
  function listen(why, ops, recorded, news) {
    if (news?.played || why === 'played') return;
    // (New, Open and their Undo put a whole song in place of this one)
    if (ops?.some(op => !op.path.length)) why = 'load';
    // (a stroke waiting on the Paper was the last song's)
    if (why === 'load') { hush(); paperCtrl?.retarget(-1); }
    if (why === 'undo' || why === 'redo' || ops?.some(op =>
        op.path[0] === 'scenes' || op.path[0] === 'sections' ||
        op.path[0] === 'tracks' && (op.path.length < 3 || op.path[2] === 'patterns')))
      selNote = null;
    const next = root.S88Doc.whos();
    if (next !== tracks && why !== 'load') {
      const remap = t => next.findIndex(q => q.id === tracks[t]?.id);
      const old = [...mids]; mids.clear();
      for (const [t, mid] of old) if (remap(t) >= 0) mids.set(remap(t), mid);
      recent = recent.map(remap).filter(t => t >= 0);
      if (hand.t != null) hand.t = remap(hand.t);
      if (paperOverlay && !paperOverlay.fresh) {
        let t = remap(paperOverlay.t);
        if (t < 0 && why === 'undo') {
          const source = paperOverlay.sources.get(tracks[paperOverlay.t]?.id);
          t = next.findIndex(q => q.id === source);
        }
        if (t !== paperOverlay.t) paperCtrl?.retarget(t);
        if (t < 0) closePaper(); else paperOverlay.t = t;
      }
      sel = []; notePick = null;
    }
    tracks = next;
    if (paperOverlay && !paperOverlay.fresh && !papers().includes(paperOverlay.t)) closePaper();
    if (why === 'load') { shapes = new Map(); mids.clear(); closePaper(); start(); listenIn(); }
    if (hand.t != null && !playable(hand.t)) { sel = []; start(); look(); }
    trial = null;
    if (!A.audition.holds('chalk')) listenIn();
    const n = ink().strokes.length; sel = sel.filter(i => i < n);
    settle(fresh);
    changed();
  }
  function start() {
    notePick = null;
    selNote = null;
    const allP = allSongTracks(), go = A.chalk.go, at = go?.t ?? host?.selectedTrack?.() ?? C.ctx().t;
    const pickedT = playable(at) ? at : (allP[0] ?? -1);
    hand = pickedT >= 0 ? { t: pickedT } : C.can('chalk.new', { kind: 'melody' }) ? { fresh: 'melody' } : { t: 0 };
    recent = allP;
  }
  function dispose() {
    cancelAnimationFrame(own.frame);
    closePaper();
    hush();
    const list = root.S88Doc.listeners, i = list.indexOf(listen);
    if (i >= 0) list.splice(i, 1);
    A.audition.hold('chalk');
    M.flush?.();
    observer.disconnect();
    removeEventListener('blur', blurSheet);
    pointers.clear();
  }
  const own = page = { box, dispose, openPaper, closePaper, frame: 0 };
  root.S88Doc.listeners.push(listen);
  addEventListener('blur', blurSheet);
  listenIn(); settle(); show();
  // If a song has only Pieces of Paper and no chalk drawings yet, open right on that paper on the canvas!
  if (papers().length && !drawn().some(t => K.of(M.song.tracks[t]).strokes.length || M.song.tracks[t].stickies?.length)) {
    requestAnimationFrame(() => { if (page === own) openPaper({ track: papers()[0] }); });
  }
  A.chalk.ready().then(() => { if (page !== own) return; madeOf = heardOf = null; listenIn(); changed(); });
  A.worldReady?.().then(() => { if (page === own) show(); });
  page.frame = requestAnimationFrame(tick);
}

root.S88HandSheet = { mount, stop, audioLinks };
})(window);
