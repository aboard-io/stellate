// The post office (docs/POST-OFFICE.md): the insert POST OFFICE as a room. The people and the letters are the engine's; this
// draws what it says of them (S88App.postNow) and hands it what a finger does. Only a letter in the hand runs ahead of it.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const KNOBS = [ // (the insert's settings by their place; MIX is the insert's own)
  { id: 'sorting', k: 1, get name() { return msg('post-office-sorting'); }, get about() { return msg('post-office-sorting-help'); } },
  { id: 'again', k: 2, get name() { return msg('post-office-again'); }, get about() { return msg('post-office-again-help'); } },
  { id: 'stamp', k: 3, get name() { return msg('post-office-stamp'); }, get about() { return msg('post-office-stamp-help'); } },
  { id: 'wear', k: 4, get name() { return msg('post-office-wear'); }, get about() { return msg('post-office-wear-help'); } },
  { id: 'mistakes', k: 5, get name() { return msg('post-office-mistakes'); }, get about() { return msg('post-office-mistakes-help'); } },
  { id: 'mix', k: -1, get name() { return msg('post-office-mix'); }, get about() { return msg('post-office-mix-help'); } },
];
const FIRST = ['again', 'mistakes'], SWITCHES = 7; // (always at hand; and where the insert's six switches begin, in this order)
const PRESETS = { // (ui/spl/presets/inserts)
  'An ordinary day': () => msg('post-office-start-day'), 'Plain eighths by post': () => msg('post-office-start-eighths'), 'Plain quarters by post': () => msg('post-office-start-quarters'),
  'Dub by post': () => msg('post-office-start-dub'), 'Christmas rush': () => msg('post-office-start-rush'),
};
const MISTAKES = {
  SAW: { get may() { return msg('post-office-may-saw'); }, get name() { return msg('post-office-do-saw'); }, get card() { return msg('post-office-card-saw'); } },
  RETURN: { get may() { return msg('post-office-may-return'); }, get name() { return msg('post-office-do-return'); }, get card() { return msg('post-office-card-return'); } },
  NEXTDOOR: { get may() { return msg('post-office-may-nextdoor'); }, get name() { return msg('post-office-do-nextdoor'); }, get card() { return msg('post-office-card-nextdoor'); } },
  SNAIL: { get may() { return msg('post-office-may-snail'); }, get name() { return msg('post-office-do-snail'); }, get card() { return msg('post-office-card-snail'); } },
  CLOSING: { get may() { return msg('post-office-may-closing'); }, get name() { return msg('post-office-do-closing'); }, get card() { return msg('post-office-card-closing'); } },
  LOST: { get may() { return msg('post-office-may-lost'); }, get name() { return msg('post-office-do-lost'); }, card: null },
};
const RARE = { SAW: 1, RETURN: 1, NEXTDOOR: 1 }; // (these happen every few bars: a card now and then is enough)

/** the cards on the counter: one at a time, few and far between. tick(status, seconds) gives the text to show, or '' */
function cards() {
  let shown = '', until = 0, quiet = 0, bell = true, was = null, noSnail = false, asked = '';
  const at = {};
  const put = (text, now, id) => { shown = text; until = now + 5.5; quiet = now + 14; if (id) at[id] = now; };
  return {
    want(id) { asked = id; }, // (made by hand: it has its card whatever was last)
    rung() { if (bell) shown = ''; bell = false; },
    tick(s, now) {
      if (s && was) for (const who of ['frith', 'len']) {
        const id = s[who].do, d = MISTAKES[id];
        if (!d || (id === was[who].do && s[who].since === was[who].since)) continue;
        if (id !== asked && RARE[id] && (now < quiet || now - (at[id] ?? -1e9) < 75)) continue;
        put(id === 'LOST' ? msg('post-office-card-lost', { bar: s.bar }) : d.card, now, id);
        asked = '';
      }
      if (s && !noSnail && s.ate >= 7 && now > quiet) { noSnail = true; put(msg('post-office-card-no-snail'), now); }
      if (s?.letters.length) this.rung();
      was = s;
      if (bell) return msg('post-office-card-bell'); // (until there is something in the post)
      if (now > until) shown = '';
      return shown;
    },
  };
}

/** what the engine said, as the picture wants it @param {any} n @param {number} now */
function scene(n, now) {
  const doing = d => ({ do: d?.[0] || '', since: d?.[1] || 0, for: d?.[2] || 0 });
  if (!n) return { now, hole: 2, letters: [], snail: { row: 3, col: 0, size: 0, out: 1 }, ate: 0, frith: doing(), len: doing(), shut: 0, weighed: { id: 0, at: -1e9, weight: 0 }, rung: -1e9, lost: 0, bar: 0, quiet: 0 };
  return {
    now, hole: n.hole || 2, ate: n.ate, shut: n.shut, rung: n.rung, lost: n.lost, bar: n.bar, quiet: n.quiet > 0.5 ? n.quiet + Math.max(0, now - n.now) : 0,
    letters: n.letters.map(([id, due, row, weight, times, eaten, flags]) => ({ id, due, row, weight, times, eaten, flags })),
    snail: { row: n.snail[0], col: n.snail[1], size: n.snail[2], out: n.snail[3] },
    frith: doing(n.frith), len: doing(n.len), weighed: { id: n.weighed[0], at: n.weighed[1], weight: n.weighed[2] },
  };
}

/** what is over each hole: the beat it is on, or the part of the beat, for a hole of so many sixteenths @returns {string[]} */
function counts(now, hole) {
  const round = hole * 8, from = Math.floor(now / round + 1e-6) * round, part = ['', msg('post-office-count-e'), msg('post-office-count-and'), msg('post-office-count-a')];
  return Array.from({ length: 8 }, (_, k) => { const at = from + k * hole; return at % 4 ? part[at % 4] : String((((at / 4) % 4) + 4) % 4 + 1); });
}

let page;
function stop() { page?.off(); page = null; }

function mount(el) {
  if (page && el.contains(page.box)) return;
  stop();
  const M = root.S88, A = root.S88App, C = root.S88C, P = root.S88Plain, { h, icon } = P;
  const { COLS, ROWS } = root.S88PostOfficeArt;
  let here = A.postOffice(M.song)?.t ?? null, live = true, frame = 0, art, view = null, hand = null, picked = null, asked = 0, focus = null;
  const at = () => (here == null ? null : A.postOffice(M.song, here));
  const insert = () => { const q = at(); return q && A.inserts(M.song.tracks[q.t])[q.slot]; };
  const trackName = t => M.song.tracks[t]?.name || msg('post-office-track', { index: t + 1 });
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = h('canvas', { 'aria-hidden': 'true' }), speech = h('div', { class: 'po-read', role: 'status', 'aria-atomic': 'true' });
  const card = h('div', { class: 'po-card', hidden: true, 'aria-hidden': 'true' });
  const days = h('b'), notice = h('div', { class: 'po-notice' }, h('span', null, msg('post-office-notice')), days); // (on the counter's front, when no card is)
  let width = 0, height = 0, scale = 0;
  const paint = () => { art = root.S88PostOfficeArt.make(canvas, { still: calm.matches }); width = 0; };
  paint(); calm.addEventListener('change', paint);
  const say = text => { if (speech.textContent !== text) speech.textContent = text; };
  const aria = (e, key, v) => { if (e.getAttribute('aria-' + key) !== String(v)) e.setAttribute('aria-' + key, v); };
  function run(cmd, args = {}, merge) {
    M.start?.();
    const all = cmd.startsWith('post.') && here != null ? { t: here, ...args } : args, r = C.exec(cmd, all, merge ? { merge } : {});
    if (r === false) say(C.whyNot(cmd, all) || msg('post-office-try-again'));
    r?.catch?.(e => say(e.message));
    asked = asked || performance.now();
    return r;
  }

  // ------------------------------------------------------------------ the controls
  const button = (id, label, go, more = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': id, onclick: go, ...more }, label);
  const ring = () => { said.rung(); if (run('post.bell') !== false) say(msg('post-office-rang')); };
  const bell = button('bell', msg('post-office-bell'), ring, { title: msg('post-office-bell-help') });
  const list = (id, label, items, about) => {
    const words = h('span'), b = button(id, [words, icon('down', 14)], () => P.menu(b, items(), { label }), { 'aria-haspopup': 'menu', title: about });
    b.show = text => { const all = msg('post-office-setting', { name: label, value: text }); if (words.textContent !== all) words.textContent = all; };
    return b;
  };
  function open(t) {
    // (looked at, until something in the song is changed)
    const has = () => !!A.postOffice(M.song, t);
    if (root.S88Doc.look(msg('post-office-title'), () => run('post.use', { t }), has) === false) return false;
    here = t; return true;
  }
  const track = list('track', msg('post-office-on'), () => M.song.tracks.map((_, t) => ({
    label: trackName(t), on: t === here, off: !A.postOffice(M.song, t) && !C.can('post.use', { t }), go() { open(t); track.focus(); } })), msg('post-office-on-help'));
  const rounds = () => [msg('post-office-half-bar'), ...[1, 2, 4].map(count => msg('count-bars', { count }))];
  const holes = () => [msg('post-office-holes-sixteenths'), msg('post-office-holes-eighths'), msg('post-office-holes-quarters'), msg('post-office-holes-halves')];
  const round = list('round', msg('post-office-round'), () => rounds().map((label, value) => ({
    label, note: holes()[value], on: (insert()?.p[0] ?? 1) === value, go() { const q = at(); run('insert.param', { ...q, k: 0, value }); round.focus(); } })), msg('post-office-round-help'));
  const door = list('door', msg('post-office-next-door'), () => [{ label: msg('post-office-nobody'), on: !insert()?.p[6], go() { run('post.nextDoor'); door.focus(); } },
    ...M.song.tracks.map((_, t) => ({ label: trackName(t), t, on: insert()?.p[6] === t + 1, go() { run('post.nextDoor', { track: t }); door.focus(); } })).filter(x => x.t !== here)], msg('post-office-next-door-help'));
  const mistake = button('make', [msg('post-office-make'), icon('down', 14)], () => P.menu(mistake, Object.entries(MISTAKES).map(([id, d]) => ({
    label: d.name, off: id === 'LOST' ? !view?.lost : id !== 'SNAIL' && !view?.letters.length, // (there must be something to do it to)
    go() { said.want(id); run('post.do', { id }); mistake.focus(); } })), { label: msg('post-office-make') }), { 'aria-haspopup': 'menu', title: msg('post-office-make-help') });
  const sliders = KNOBS.map(({ id, k, name, about }) => {
    const words = h('span', { 'aria-hidden': 'true' });
    const e = P.slider({ id, label: name, about, min: 0, max: 100, format: v => root.S88Units.percent(Math.round(v)),
      set: (v, drag) => { const q = at(); if (q) run(k < 0 ? 'insert.mix' : 'insert.param', { ...q, ...(k < 0 ? {} : { k }), value: Math.round(v) }, 'post.' + id + '.' + drag); } });
    aria(e, 'description', about); e.append(words);
    e.show = v => { e.sees(v); words.textContent = msg('post-office-amount', { name, value: root.S88Units.percent(Math.round(v)) }); };
    e.now = x => (k < 0 ? x.mix : x.p[k]) ?? 0;
    return e;
  });
  const start = button('start', [msg('post-office-start'), icon('down', 14)], () => P.menu(start, Object.entries(PRESETS).map(([name, label]) => ({
    label: label(), go() { const q = at(); if (q) run('preset.load', { for: 'insert', name, ...q }); start.focus(); } })),
  { label: msg('post-office-start') }), { 'aria-haspopup': 'menu', title: msg('post-office-start-help') });
  const may = Object.values(MISTAKES).map((d, i) => {
    const k = SWITCHES + i, b = button('may' + i, d.may, () => { const q = at(); if (q) run('insert.param', { ...q, k, value: insert().p[k] === 0 ? 1 : 0 }); });
    b.show = x => aria(b, 'pressed', x.p[k] !== 0); return b;
  });
  // The bell, a mistake, and the two sliders that change it most stay out. The rest is behind one button; on a desk the
  // track and the round are out as well
  const more = button('more', [msg('post-office-more'), icon('down', 14)], () => { fold.hidden = !fold.hidden; aria(more, 'expanded', !fold.hidden); }, { 'aria-expanded': 'false', 'aria-controls': 'po-more' });
  const first = h('div', null, bell, mistake), wide = root.matchMedia('(min-width: 700px)'), lists = h('div', null, start, door);
  const fold = h('div', { class: 'po-more', id: 'po-more', hidden: true }, lists, h('div', null, sliders.filter(e => !FIRST.includes(e.dataset.k))),
    h('div', { class: 'po-may', role: 'group', 'aria-labelledby': 'po-may' }, h('span', { id: 'po-may' }, msg('post-office-may')), may));
  const bar = h('div', { class: 'rbar', role: 'group', 'aria-label': msg('post-office-controls') }, first, h('div', { class: 'po-two' }, sliders.filter(e => FIRST.includes(e.dataset.k))), fold);
  const place = () => { if (wide.matches) first.append(track, round, more); else { first.append(more); lists.prepend(track, round); } };
  place(); wide.addEventListener('change', place);

  // ------------------------------------------------------------------ what the picture shows, for keys and for a reader
  const spots = [];
  const spot = (id, props, tag = 'button') => { const e = h(tag, { ...(tag === 'button' ? { type: 'button' } : {}), class: 'po-spot', 'data-k': id, ...props }); spots.push({ id, e }); return e; };
  const cells = [], keyCell = { row: 0, col: 0 };
  const inHole = (row, col) => (view ? view.letters.filter(l => l.row === row && art.colOf(l.due) === col) : []);
  function choose(row, col) {
    const l = inHole(row, col).pop();
    if (picked) { const from = picked; picked = null; run('post.move', { row: from.row, col: from.col, toRow: row, toCol: col }); say(msg('post-office-moved', { row: row + 1, hole: col + 1 })); }
    else if (l) { picked = { letter: l.id, row, col }; say(msg('post-office-picked')); }
    else if (run('post.put', { row, col }) !== false) say(msg('post-office-put', { row: row + 1, hole: col + 1 }));
  }
  const arrows = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
  const wall = h('div', { class: 'po-wall', role: 'grid', 'aria-label': msg('post-office-wall'), 'aria-description': msg('post-office-wall-help') }, Array.from({ length: ROWS }, (_, row) =>
    h('div', { role: 'row' }, Array.from({ length: COLS }, (_, col) => {
      const e = spot('hole', { role: 'gridcell', tabindex: row || col ? -1 : 0, onclick: () => choose(row, col),
        onfocus() { cells.forEach(x => { x.e.tabIndex = x.e === e ? 0 : -1; }); Object.assign(keyCell, { row, col }); focus = e.matches(':focus-visible') ? { row, col } : null; }, onblur() { focus = null; },
        onkeydown(ev) {
          if (ev.key === 'Escape' && picked) { ev.preventDefault(); ev.stopPropagation(); picked = null; say(msg('post-office-put-back')); return; }
          const d = arrows[ev.key]; if (!d || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          ev.preventDefault(); ev.stopPropagation(); const r = row + d[0], c = col + d[1];
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) cells[r * COLS + c].e.focus();
        } });
      cells.push({ e, row, col }); return e;
    }))));
  const last = () => { if (run('post.do', { id: 'CLOSING' }) !== false) say(msg('post-office-do-closing')); };
  const len = spot('len', { onclick: last, 'aria-label': msg('post-office-len') });
  const snail = spot('snail', { 'aria-label': msg('post-office-snail'), 'aria-description': msg('post-office-snail-help'), onkeydown(ev) {
    const d = arrows[ev.key]; if (!d || !view) return;
    ev.preventDefault(); ev.stopPropagation(); const row = view.snail.row + d[0], col = view.snail.col + d[1];
    if (row >= 0 && row < ROWS && col >= 0 && col < COLS) run('post.snail', { row, col });
  } });
  const stage = h('div', { class: 'po-stage', role: 'group', 'aria-label': msg('post-office-stage') }, canvas, wall, len, snail, notice, card);
  const box = h('section', { class: 'pl po', 'aria-label': msg('post-office-title') }, P.defs(), bar, stage, speech);
  el.replaceChildren(box);

  const words = new Map();
  function name(e, text) { if (words.get(e) !== text) { words.set(e, text); e.setAttribute('aria-label', text); } }
  let named = -1e9;
  function position(ms) {
    const put = (e, q) => { if (!q) return; const s = e.style, v = [q.x, q.y, q.w, q.h].map(x => Math.round(x) + 'px'); if (s.left !== v[0]) s.left = v[0]; if (s.top !== v[1]) s.top = v[1]; if (s.width !== v[2]) s.width = v[2]; if (s.height !== v[3]) s.height = v[3]; };
    put(len, art.where('len')); put(snail, art.where('snail'));
    if (len.hidden !== !!view.shut) len.hidden = !!view.shut;
    if (ms - named < 400) return;
    named = ms;
    for (const { e, row, col } of cells) {
      put(e, art.where('hole', row, col)); const n = inHole(row, col).length;
      name(e, msg('post-office-hole', { row: row + 1, hole: col + 1, count: n }));
    }
    const q = art.where('card'); if (q) { card.style.top = Math.min(height - 38, q.y + q.h / 2) + 'px'; notice.style.top = q.y + q.h / 2 + 'px'; }
  }

  // ------------------------------------------------------------------ a finger
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (hand?.dropped) hand = null;
    if (e.button || hand || !view) return;
    const p = point(e), what = art.at(p.x, p.y); if (!what) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    if (what.id === 'bell') ring(); // (a bell rings when it is hit)
    hand = { ...what, pointer: e.pointerId, from: p, x: p.x, y: p.y, moved: false };
  };
  canvas.onpointermove = e => {
    const p = point(e);
    if (!hand) { canvas.style.cursor = { bell: 'pointer', hole: 'pointer', len: 'pointer', letter: 'grab', snail: 'grab' }[art.at(p.x, p.y)?.id] || ''; return; }
    if (hand.pointer !== e.pointerId || hand.dropped) return;
    if (Math.hypot(p.x - hand.from.x, p.y - hand.from.y) > 6) hand.moved = true;
    hand.x = p.x; hand.y = p.y;
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (!hand || hand.pointer !== e.pointerId || hand.dropped) return;
    const done = hand; hand = null; if (e.type === 'pointercancel') return;
    if (!done.moved) {
      if (done.id === 'hole' || done.id === 'letter') run('post.put', { row: done.row, col: done.col });
      else if (done.id === 'len') last();
      return;
    }
    if (done.id !== 'letter' && done.id !== 'snail') return;
    const hole = cells.find(q => { const r = art.where('hole', q.row, q.col); return done.x >= r.x && done.x < r.x + r.w && done.y >= r.y && done.y < r.y + r.h; });
    if (!hole) return;
    if (done.id === 'snail') run('post.snail', { row: hole.row, col: hole.col });
    else { const l = view.letters.find(q => q.id === done.letter); if (l) run('post.move', { row: l.row, col: art.colOf(l.due), toRow: hole.row, toCol: hole.col }); }
    hand = { ...done, dropped: performance.now() }; // (it stays where it was let go until the engine has it there)
  };

  // ------------------------------------------------------------------ every frame
  let step, previous, seconds = 0, drawn = -1e9, seen = null, counted = '';
  const said = cards();
  /** the engine says a few times a second which sixteenth it is; between two readings the clock runs on by itself */
  function clock(n, dt) {
    const bpm = M.song.bpm || 120;
    if (step == null) step = n ? n.now : 0;
    step += dt * bpm / 15;
    if (n) { const off = n.now + Math.min(1, (performance.now() - n.when) / 1000) * bpm / 15 - step; step += Math.abs(off) > 2 ? off : off * Math.min(1, dt * 4); }
    return step;
  }
  let lastNow = null;
  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    frame = requestAnimationFrame(tick);
    if (document.hidden) { previous = null; return; }
    const dt = previous == null ? 0 : Math.min(0.5, (ms - previous) / 1000); previous = ms; seconds += dt;
    if (here != null && !at()) here = A.postOffice(M.song)?.t ?? null; // (undone, or the track has gone)
    const x = insert(), n = here == null ? null : A.postNow(M.song, here);
    if (n && n !== lastNow) { n.when = performance.now(); lastNow = n; }
    const state = x ? JSON.stringify([here, x.p, x.mix, M.song.tracks.map(t => t.name)]) : 'none';
    if (state !== seen) {
      seen = state; for (const b of [bell, mistake, round, door, start, ...may, ...sliders]) { b.disabled = !x; aria(b, 'disabled', !x); }
      track.show(here == null ? msg('post-office-nobody') : trackName(here));
      if (x) { round.show(rounds()[x.p[0]] || ''); door.show(x.p[6] ? trackName(x.p[6] - 1) : msg('post-office-nobody')); sliders.forEach(e => e.show(e.now(x))); may.forEach(b => b.show(x)); }
    }
    view = scene(n, clock(n, dt));
    if (hand?.dropped) { const l = hand.id === 'letter' && view.letters.find(q => q.id === hand.letter); if (performance.now() - hand.dropped > 420 || (hand.id === 'letter' && !l)) hand = null; }
    if (hand?.moved && (hand.id === 'letter' || hand.id === 'snail')) view.held = { id: hand.id, letter: hand.letter, x: hand.x, y: hand.y };
    else if (picked) { const q = art.where('hole', keyCell.row, keyCell.col); view.held = { id: 'letter', letter: picked.letter, x: q.x + q.w / 2, y: q.y + q.h * 0.45 }; if (!view.letters.some(l => l.id === picked.letter)) { picked = null; say(msg('post-office-went')); } }
    view.focus = focus; view.sign = msg('post-office-sign'); view.counts = counts(view.now, view.hole);
    const clear = msg('post-office-notice-bars', { count: view.snail.out ? 0 : 1 }); if (days.textContent !== clear) days.textContent = clear;
    const resized = width !== stage.clientWidth || height !== stage.clientHeight || scale !== root.devicePixelRatio;
    if (resized) { width = stage.clientWidth; height = stage.clientHeight; scale = root.devicePixelRatio; named = -1e9; if (width && height) art.size(width, height, scale); }
    if (!width || !height || (calm.matches && !hand && !resized && ms - drawn < 200)) return;
    drawn = ms; art.draw(view, seconds); position(ms);
    const text = !n && asked && ms - asked > 5000 ? msg('post-office-no-engine') : said.tick(n ? view : null, seconds);
    if (text !== counted) { counted = text; card.hidden = !text; notice.hidden = !!text; if (text) { card.textContent = text; say(text); } }
  }

  page = { box, get art() { return art; }, get scene() { return view; }, get track() { return here; }, off() {
    live = false; cancelAnimationFrame(frame); calm.removeEventListener('change', paint); wide.removeEventListener('change', place); P.closeMenu();
  } };
  if (here == null) { // (on the chosen track, or the first with room for it)
    const all = [A.U.track || 0, ...M.song.tracks.keys()], t = all.find(k => C.can('post.use', { t: k }));
    if (t != null) open(t); else say(msg('post-office-no-room'));
  }
  if (live) frame = requestAnimationFrame(tick);
}

root.S88PostOffice = { mount, stop, page: () => page, scene, cards, counts };
})(window);
