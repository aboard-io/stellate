// THE TAPE WARREN's page (docs/TAPE-WARREN.md): the picture (ui/tape-page.js) with the hand on it, and under it the settings of
// what is chosen. It changes nothing itself: every press and drag runs one of ui/os/app/tape-warren.js's commands, one step of
// undo a drag, so a script does the same by name. In the Studio it is a lab (#/open/lab/tape-warren), on the DAW page the Tape
// button.
//   S88TapeWarren.mount(element, { close(), file(song) })     .stop()      (file: the song with its recordings in it, in the Studio)
// Drag a rabbit along the tape, or a post or a log anywhere. Defines window.S88TapeWarren. Its look is tape-warren.css.
(function (root) {
'use strict';
let M = root.S88, A = root.S88App, C = root.S88C; // (the page's own song, or in the Studio a hidden page's: open() below)
const Path = root.S88TapePath, P = () => root.S88Plain, K = () => root.S88Controls;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), nice = t => t[0] + t.slice(1).toLowerCase();
let page = null, drags = 0;
const table = () => M.song && M.song.tapeWarren, now = () => A.tapeNow() || {};
const isLog = t => !!t && Path.wraps(t) && t.kind !== 'POST';
const HEADS = { OFF: 'Off', PLAY: 'Play', RECORD: 'Record', ERASE: 'Erase', LOSS: 'Loss' };
const files = {};
const sheet = href => files[href] || (files[href] = new Promise(ok => { if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); }));

function stop() { if (!page) return; const q = page; page = null; q.off(); }

function mount(el, host = {}) {
  if (page && page.el === el && el.contains(page.box)) { if (page.paint) page.paint(); return page.opened; }
  stop(); sheet('kit/plain.css'); sheet('tape-warren.css');
  if (root.S88App && root.S88App.tapeWarrens) { M = root.S88; A = root.S88App; C = root.S88C; build(el, host, root); return; }
  borrow(el, host);
}
/** in the Studio, whose own page has no commands: a hidden page with a copy of the open song (ui/kernel.js). What was done to
 *  the table goes back into the open song when the lab is left, tape and all, as one step of undo */
function borrow(el, host) {
  const h = P().h, line = h('p', { role: 'status', class: 'tt-wait' }, 'Getting the table ready'), box = h('div', { class: 'pl tt' }, line), kernel = root.S88Kernel.open({ sound: true }); let w = null, had = '', first = null;
  el.replaceChildren(box); if (host.stopPlayback) host.stopPlayback();
  const bare = s => { const t = s.tapeWarren && Object.assign({}, s.tapeWarren, { always: 0 }); if (t) delete t.tape; return JSON.stringify([t || 0, s.fx]); };
  const home = async () => {
    if (!w) return; const was = w.S88.song, ran = w.S88App.tapeNow() || {}; if (bare(was) === had && !(ran.state === 'PLAY' && (ran.laps || 0) > 0)) return;
    w.S88App.playing() && w.S88C.exec('transport.stop'); const { song, media } = await w.S88L.songWithMedia(JSON.stringify(was)), map = await root.S88.audioIn(media || []); w.S88L.remapMedia(song, map);
    const O = root.S88Ops, t = song.tapeWarren; if (t) t.always = first ? first.always : 0; const ops = [O.set(['tapeWarren'], t)]; if (JSON.stringify(song.fx) !== JSON.stringify(root.S88.song.fx)) ops.push(O.set(['fx'], song.fx));
    root.S88Doc.dispatch(ops, { label: 'TAPE WARREN' }); if (host.changed) host.changed(-1); if (host.toast) host.toast(t ? 'The Tape Warren is in your song' : 'The Tape Warren is out of your song');
  };
  const me = page = { el, box, off() { home().catch(e => { console.error(e); if (host.toast) host.toast('The tape could not be brought over'); }).then(() => kernel.close()); } };
  me.opened = kernel.ready.then(async got => {
    if (page !== me) return; const { media, ...rest } = await host.file(root.S88.song), song = JSON.parse(JSON.stringify(rest)), map = await got.S88.audioIn(media || []); if (page !== me) return;
    got.S88L.remapMedia(song, map); first = song.tapeWarren || null; if (first) first = { always: first.always }; if (song.tapeWarren) song.tapeWarren.always = 1;
    got.S88App.setSong(song, 'TAPE WARREN'); got.S88Doc.clearHistory(); had = bare(got.S88.song); w = got; M = w.S88; A = w.S88App; C = w.S88C;
    build(el, host, w); const inner = page, quit = inner.off; inner.off = () => { quit(); me.off(); };
  }).catch(e => { console.error(e); line.textContent = 'It did not open: ' + String(e && e.message || e); });
}

function build(el, host, w) {
  const { h, icon } = P(), run = (id, args, merge) => { const r = C.exec(id, args || {}, merge ? { merge } : {}); if (r && r.catch) r.catch(e => { say(String(e && e.message || e)); }); paintSoon(); return r; };
  const say = t => { t = t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t; line.textContent = t; clearTimeout(said); said = setTimeout(() => { line.textContent = ''; }, 5000); }; let said = 0;
  const btn = (label, ic, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), title: o.tip, 'aria-label': o.name || (label ? null : o.tip), 'aria-pressed': o.on == null ? null : String(!!o.on), disabled: o.off, 'data-k': o.k, onclick: go }, ic === 'play' || ic === 'stop' ? tri(ic === 'stop') : ic && icon(ic, 18), label && h('span', null, label));
  const tri = on => h('span', { 'aria-hidden': 'true', html: `<svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">${on ? '<rect x="4" y="4" width="12" height="12" rx="2"/>' : '<path d="M5 3l12 7-12 7z"/>'}</svg>` });
  const doc = (id, args) => ({ tip: C.tipOf(id, args), off: !C.when(id, args) });

  if (w !== root) w.S88Host.use({ say });
  const top = h('div', { class: 'tt-bar' }), ask = h('div', { class: 'tt-ask' }), stage = h('div', { class: 'tt-stage' }), line = h('p', { class: 'tt-say', role: 'status' });
  const panel = h('div', { class: 'tt-panel' });
  const box = h('div', { class: 'pl tt' }, P().defs(), top, stage, panel);
  el.replaceChildren(box);

  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)'), pic = root.S88TapePage.make(stage); stage.append(ask, line);
  let sel = 'tape', wants = 0, live = true, frames = 0, was = null, shown = '', mapAt = 0, asking = false;
  const preview = A.tapeBuild(A.tapeWarrens[0]);

  // ------------------------------------------------------------------ what can be chosen
  const name = id => { const t = table(); if (id === 'tape') return 'Tape'; if (id === 'splice') return 'Splice'; if (id === 'dust') return 'Wear'; if (!t) return ''; const k = +id.slice(1); if (id[0] === 'h') return 'Head ' + (k + 1) + ', ' + HEADS[t.heads[k].kind]; const x = t.things[k]; if (!x) return ''; const same = t.things.filter(q => q.kind === x.kind); return nice(x.kind) + (same.length > 1 ? ' ' + (same.indexOf(x) + 1) : ''); };
  pic.names(name);
  const all = () => { const t = table(); return t ? ['tape', ...t.heads.map((_, k) => 'h' + k), ...t.things.map((_, k) => 't' + k)] : []; };
  const choose = id => { sel = id === 'splice' || id === 'dust' ? 'tape' : id; pic.select(sel); paint(); };

  // ------------------------------------------------------------------ the controls
  /** a control for a value command */
  const dial = (id, args, label, o = {}) => {
    const c = C.get(id), v = c.value, r = v ? C.range(id, args) : c.range, get = v ? C.getValue(id, args) : c.get(C.ctx(), args), fmt = v && v.fmt;
    return K().control({ k: o.look || id.split('.')[1], id: id + (args.k != null ? '.' + args.k : args.slot != null ? '.' + args.slot : ''), label, value: get, min: o.min ?? r.min, max: o.max ?? r.max, def: o.def ?? r.def, step: o.step || (v && v.step) || r.step || 1, about: C.tipOf(id, args), mid: o.mid, size: o.size, shape: o.shape, icon: o.icon, hue: o.hue,
      format: o.format || fmt || undefined, set: (value, drag) => run(id, { ...args, value: o.put ? o.put(value) : value }, 'tape' + drag), done: () => paintSoon() });
  };
  const choice = (label, id, args, items, is) => P().choice(label, items, is, value => run(id, { ...args, value }));
  const set = (title, ...kids) => h('section', { class: 'tt-set', role: 'group', 'aria-label': title }, h('h4', null, title), h('div', null, kids.filter(Boolean)));
  const secs = () => { const s = A.tapeSecs(); return s >= 60 ? Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s' : Math.round(s * 10) / 10 + ' s'; };
  const panels = {
    tape() {
      const t = table(), free = t.lock === 'FREE', rec = t.heads.some(x => x.kind === 'RECORD'), tracks = M.song.tracks, fx = M.song.fx || [];
      const from = btn(t.from === -1 ? 'The song' : t.from === -2 ? 'Nothing' : (tracks[t.from] || {}).name || 'Track ' + (t.from + 1), 'down', ev => P().menu(ev.currentTarget, [{ head: 'Records' }, { label: 'The song', on: t.from === -1, go: () => run('tapeWarren.from', { value: -1 }) }, ...tracks.map((x, i) => ({ label: x.name || 'Track ' + (i + 1), on: t.from === i, go: () => run('tapeWarren.from', { value: i }) })), { label: 'Nothing', on: t.from === -2, go: () => run('tapeWarren.from', { value: -2 }) }], { label: 'What it records' }), { k: 'from', name: 'What it records', tip: C.tipOf('tapeWarren.from') });
      return [
        set('Next loop', h('label', { class: 'tt-lab' }, 'Records', from), choice('Length', 'tapeWarren.lock', {}, [['BARS', 'Bars'], ['FREE', 'Free']], t.lock), free ? dial('tapeWarren.secs', {}, 'Length', { min: 0.5, max: 120, look: 'time', icon: 'clock' }) : dial('tapeWarren.bars', {}, 'Bars', { min: 1, max: 32, shape: 'cog', format: v => Math.round(v), icon: 'loop' }), dial('tapeWarren.cut', {}, 'Splice', { look: 'time', icon: 'sides' }), h('span', { class: 'tt-note' }, secs())),
        set('Sound', dial('tapeWarren.level', {}, 'Level', { size: 'big' }), dial('tapeWarren.hiss', {}, 'Hiss', { look: 'grit', hue: 'grit', icon: 'dots' }), dial('tapeWarren.speed', {}, 'Speed', { min: 4.75, max: 38.1, look: 'speed', format: v => (Math.round(v * 10) / 10) + '' }), rec && dial('tapeWarren.feed', {}, 'Feedback'), rec && dial('tapeWarren.keep', {}, 'Keep', { icon: 'copies', hue: 'move' })),
        set('Effects', ...[0, 1, 2].filter(k => fx[k] && fx[k].type !== 'OFF').map(slot => dial('tapeWarren.send', { slot }, nice(fx[slot].type), { look: 'sends', shape: 'cap' })), !fx.some(f => f && f.type !== 'OFF') && h('span', { class: 'tt-note' }, 'The song has no effects on')),
      ];
    },
    head(k) {
      const x = table().heads[k], a = { k };
      const about = { OFF: 'Lifted off the tape.', PLAY: 'Hears the tape as it is where the head stands.', RECORD: 'Writes on the tape what the table records, and what the other heads play by Feedback.', ERASE: 'Wipes the tape as it passes.', LOSS: 'Plays only what was lost since the play head before it.' }[x.kind];
      return [set('Head ' + (k + 1), h('div', { class: 'tt-wide' }, choice('Head', 'tapeWarren.headKind', a, Object.entries(HEADS), x.kind), h('p', { class: 'tt-note' }, about)), dial('tapeWarren.headLevel', a, 'Level', { size: 'big', look: 'level' }), (x.kind === 'PLAY' || x.kind === 'LOSS') && dial('tapeWarren.headPan', a, 'Pan', { mid: true, look: 'pan', def: 0 }),
        dial('tapeWarren.headAt', a, 'Place', { look: 'time', icon: 'x', format: v => Math.round(v * 100) + '%' }))];
    },
    thing(k) {
      const t = table(), x = t.things[k], a = { k }, away = btn('Take away', 'close', () => { const id = sel; if (run('tapeWarren.take', a) !== false && sel === id) choose('tape'); }, { ...doc('tapeWarren.take', a), cls: 'pl-q', k: 'take' });
      if (x.kind === 'MAGNET') return [set('Magnet', dial('tapeWarren.strength', a, 'Strength', { size: 'big', look: 'level', icon: 'drive', hue: 'grit' }), dial('tapeWarren.dist', a, 'Height', { min: 0.5, icon: 'y', hue: 'space' }), dial('tapeWarren.period', a, 'Swing time', { min: 0.5, max: 30, icon: 'clock', hue: 'time' }), dial('tapeWarren.swing', a, 'Swing', { look: 'wide', icon: 'wide' }), dial('tapeWarren.magnetAt', a, 'Place', { look: 'time', icon: 'x', format: v => Math.round(v * 100) + '%' }), away)];
      if (x.kind === 'POST') return [set(name('t' + k), dial('tapeWarren.size', a, 'Size', { icon: 'wide', hue: 'space' }), away)];
      return [set(name('t' + k), choice('Wood', 'tapeWarren.wood', a, [['PINE', 'Pine'], ['BIRCH', 'Birch'], ['OAK', 'Oak']], x.kind), dial('tapeWarren.press', a, 'Press', { size: 'big', look: 'drive', icon: 'touch' }), dial('tapeWarren.rough', a, 'Rough', { look: 'grit', icon: 'grit', hue: 'grit' }), dial('tapeWarren.spin', a, 'Turning', { min: -10, max: 10, mid: true, def: 0, look: 'speed', icon: 'loop' }), dial('tapeWarren.turn', a, 'Face', { look: 'time', icon: 'dial' }), dial('tapeWarren.size', a, 'Size', { icon: 'wide', hue: 'space' }), away)];
    },
  };
  const tables = ev => P().menu(ev.currentTarget, [{ head: 'Starting pages' }, ...A.tapeWarrens.map(t => ({ label: t.name, on: table() && table().name === t.id, go: () => { sel = 'tape'; run('tapeWarren.use', { value: t.id }); choose('tape'); say(t.about); } }))], { label: 'Starting pages' });
  const sounds = ev => { const D = root.S88DroneVoices, drone = at => P().menu(at, [{ head: 'Drone Lab' }, ...(D ? D.PRESETS.map(p => ({ label: p.name, go: () => run('tapeWarren.drone', { value: p.id }) })) : [])], { label: 'A drone' }), at = ev.currentTarget;
    P().menu(at, [{ head: 'A held chord' }, ...A.tapeChords.map(c => ({ label: nice(c.name), go: () => run('tapeWarren.chord', { value: c.id }) })), '-', { label: 'A drone from the Drone Lab\u2026', go: () => drone(at) }], { label: 'A sound for the tape' }); };
  const more = ev => P().menu(ev.currentTarget, [{ label: 'Erase', note: 'Start again brings it back', off: !C.when('tapeWarren.erase'), go: () => run('tapeWarren.erase') }, { label: 'Take the tape off', off: !C.when('tapeWarren.clear'), go: () => run('tapeWarren.clear') }, { label: 'Turn when the song is stopped', on: !!table().always, go: () => run('tapeWarren.always') }, '-', { label: 'Put it away', bad: true, go: () => { run('tapeWarren.remove'); choose('tape'); } }], { label: 'More' });

  // ------------------------------------------------------------------ painted from the song
  let soon = 0; const paintSoon = () => { if (!soon) soon = root.requestAnimationFrame(() => { soon = 0; paint(); }); };
  function paint() {
    if (!live) return; if (P().dragging) return;
    const t = table(), n = now(), st = n.state || 'EMPTY', ids = all(); if (t && !ids.includes(sel)) sel = 'tape'; const held = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const mine = t && A.tapeWarrens.find(x => x.id === t.name), rec = st === 'ARMED' || st === 'REC', on = st === 'PLAY';
    top.replaceChildren(...(t ? [btn(A.playing() ? 'Stop' : 'Play', A.playing() ? 'stop' : 'play', () => run('transport.play'), { tip: A.playing() ? 'Stop the song' : 'Play the song', on: A.playing(), k: 'playSong' }), btn(mine ? mine.name : 'Page', 'down', tables, { k: 'tables', name: 'Starting pages', tip: 'The starting pages' }),
      btn(rec ? (st === 'ARMED' ? 'Waiting for the bar' : 'Recording') : 'Record', null, () => run('tapeWarren.record'), { ...doc('tapeWarren.record'), cls: 'tt-rec', on: rec, k: 'record' }), btn('Sounds', 'down', sounds, { k: 'sounds', off: !C.when('tapeWarren.chord', {}), tip: C.when('tapeWarren.chord', {}) ? 'Record a chord or a drone on the tape' : C.whyNot('tapeWarren.chord', {}) }),
      h('span', { class: 'tt-gap' }), btn(t.run ? 'Turning' : 'Stopped', 'loop', () => run('tapeWarren.run'), { ...doc('tapeWarren.run'), on: !!t.run, k: 'run' }), btn('Overdub', null, () => run('tapeWarren.dub'), { ...doc('tapeWarren.dub'), on: !!n.dub, k: 'dub' }), btn('Hold', null, () => run('tapeWarren.hold'), { ...doc('tapeWarren.hold'), on: !!t.hold, k: 'hold' }),
      btn('Start again', 'undo', () => run('tapeWarren.again'), { ...doc('tapeWarren.again'), k: 'again' }), btn('Add', 'plus', ev => P().menu(ev.currentTarget, A.tapeKinds.things.map(kind => ({ label: nice(kind), go: () => { const k = table().things.length; if (run('tapeWarren.add', { kind }) !== false) { choose('t' + k); pic.show('t' + k); } } })), { label: 'Add to the page' }), { ...doc('tapeWarren.add', { kind: 'POST' }), k: 'add' }), btn('', 'more', more, { k: 'more', tip: 'More' })] : [h('span', { class: 'tt-gap' })]), host.close ? btn('Close', 'close', host.close, { k: 'close', cls: 'pl-q' }) : '');
    if (t || !P().dragging) pic.table(t || preview); pic.select(t ? sel : '');
    asking = !t || (!on && !rec);
    ask.replaceChildren(...(!t ? [h('h3', null, 'Tape Warren'), h('p', null, 'The rabbits run a loop of tape over bark and past a magnet. It wears a little every lap.'), h('div', { class: 'tt-cards' }, A.tapeWarrens.map(x => h('button', { type: 'button', class: 'tt-card', 'data-k': 'use.' + x.id, onclick: () => { run('tapeWarren.use', { value: x.id }); choose('tape'); } }, h('b', null, x.name), h('span', null, x.about))))]
      : !on && !rec ? [h('p', null, 'Nothing on the tape yet'), h('div', { class: 'tt-first' }, C.when('tapeWarren.chord', {}) && btn('Record a chord', 'plus', () => run('tapeWarren.chord', { value: 'PAD' }), { k: 'chord', tip: C.tipOf('tapeWarren.chord') }), btn('Record the song', null, () => run('tapeWarren.record'), { k: 'record1', cls: 'tt-rec', tip: C.tipOf('tapeWarren.record') }))] : []).filter(Boolean));
    ask.hidden = !asking; box.classList.toggle('bare', !t);
    panel.replaceChildren(...(t ? sel === 'tape' ? panels.tape() : sel[0] === 'h' ? panels.head(+sel.slice(1)) : panels.thing(+sel.slice(1)) : []));
    if (held) { const e = [...box.querySelectorAll('[data-k]')].find(q => q.dataset.k === held); if (e && e !== document.activeElement) e.focus({ preventScroll: true }); }
    was = M.song; shown = key();
  }
  const key = () => { const n = now(); return [n.state, n.dub, !!table(), A.playing()].join(); };

  // (Space and undo are this song's while it is open, not the one underneath)
  const keys = e => {
    const on = e.target; if (w === root || (on !== document.body && !el.contains(on)) || on.closest?.('input,textarea,[contenteditable]')) return;
    if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !(on.matches('button,select') && on.matches(':focus-visible'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) run('transport.play'); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) w.S88Doc.redo(); else w.S88Doc.undo(); paintSoon(); }
  };
  document.addEventListener('keydown', keys, true);

  // ------------------------------------------------------------------ the hand
  let hand = null;
  /** the nearest place on the tape to a point, but not across to another stretch of it that only passes by */
  const along = (path, xy, from) => { const q = Path.nearest(path, xy[0], xy[1]); let e = q.s - from; e -= Math.round(e); if (Math.abs(e) < 0.12) return q.s; let best = from, d = Infinity; for (let i = -60; i <= 60; ++i) { const s = from + i / 1000, p = Path.point(path, s), l = Math.hypot(p.x - xy[0], p.y - xy[1]); if (l < d) { d = l; best = s; } } return d < q.d + 9 ? best : q.s; };
  const down = ev => {
    const t = table(); if (!t || ev.button || hand) return; if (M.start) M.start(); const e = ev.target.closest && ev.target.closest('[data-id]'), xy = pic.point(ev), id = e ? e.dataset.id : pic.tape(xy[0], xy[1]) < 1 ? 'tape' : ''; if (!id) return;
    choose(id); const k = +id.slice(1), n = pic.node(id); if (n) n.focus({ preventScroll: true }); if (!/^[ht]\d+$/.test(id)) return;
    const x = id[0] === 'h' ? t.heads[k] : t.things[k], on = id[0] === 'h' || x.kind === 'MAGNET', p = on ? Path.point(Path.solve(t.things), x.at) : x; ev.preventDefault();
    hand = { what: id[0] === 'h' ? 'head' : on ? 'magnet' : 'move', k, id: 'tape' + (++drags), pointer: ev.pointerId, dx: p.x - xy[0], dy: p.y - xy[1], from: [ev.clientX, ev.clientY], moved: false }; stage.setPointerCapture(ev.pointerId);
  };
  const move = ev => {
    if (!hand || ev.pointerId !== hand.pointer) return; if (!hand.moved && Math.hypot(ev.clientX - hand.from[0], ev.clientY - hand.from[1]) < 4) return; hand.moved = true; stage.classList.add('held'); P().dragging = true;
    const t = table(), xy = pic.point(ev), to = [xy[0] + hand.dx, xy[1] + hand.dy], k = hand.k; if (hand.what === 'move') { run('tapeWarren.move', { k, x: to[0], y: to[1] }, hand.id); return; }
    const head = hand.what === 'head'; run(head ? 'tapeWarren.headAt' : 'tapeWarren.magnetAt', { k, value: along(Path.solve(t.things), to, (head ? t.heads[k] : t.things[k]).at) }, hand.id);
  };
  const up = ev => { if (!hand || ev.pointerId !== hand.pointer) return; if (hand.moved) { P().dragging = false; paintSoon(); } hand = null; stage.classList.remove('held'); };
  stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, up);
  stage.addEventListener('focusin', ev => { const id = ev.target.dataset && ev.target.dataset.id; if (id && !hand && ev.target.matches(':focus-visible')) pic.show(id); });
  stage.addEventListener('keydown', ev => {
    const t = table(), id = ev.target.dataset && ev.target.dataset.id; if (!t || !id || ev.metaKey || ev.ctrlKey || ev.altKey) return; const k = +id.slice(1), big = ev.shiftKey ? 5 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], one = /^[ht]\d+$/.test(id), x = one && (id[0] === 'h' ? t.heads[k] : t.things[k]); let did = true;
    if (ev.key === 'Enter' || ev.key === ' ') choose(id);
    else if (!one) did = false;
    else if (d && (id[0] === 'h' || x.kind === 'MAGNET')) { const p = Path.point(Path.solve(t.things), x.at), way = d[0] * p.ux + d[1] * p.uy; if (sel !== id) choose(id); run(id[0] === 'h' ? 'tapeWarren.headAt' : 'tapeWarren.magnetAt', { k, value: x.at + (way < -0.01 ? -1 : 1) * 0.004 * big }, 'key:' + id); } // (the way it points on the page)
    else if (d) { if (sel !== id) choose(id); run('tapeWarren.move', { k, x: x.x + d[0] * big, y: x.y + d[1] * big }, 'key:' + id); }
    else if ((ev.key === '[' || ev.key === ']') && id[0] === 't' && isLog(x)) run('tapeWarren.turn', { k, value: ((x.turn || 0) + (ev.key === ']' ? 5 : -5) * big + 360) % 360 }, 'key:turn' + k);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && id[0] === 't') { if (run('tapeWarren.take', { k }) !== false) choose('tape'); }
    else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  });

  // ------------------------------------------------------------------ each frame
  const bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; ++i) u[i] = t.charCodeAt(i); return u; }; let asked = false, drawn = 0, was2 = null;
  const barks = () => { for (const kind of A.tapeKinds.barks) Promise.resolve(M.call('warrenBark', kind, 512)).then(l => { if (live && Array.isArray(l) && l.length === 1024) pic.bark(kind, l.slice(0, 512)); }).catch(() => {}); };
  const frame = t => {
    if (!live) return; if (!box.isConnected) { if (page && page.box === box) stop(); return; } wants = root.requestAnimationFrame(frame);
    if (w !== root) { w.S88Host.nextFrame(); A.beat(w.S88Host.now()); }
    if (root.document.hidden) return; if (M.song !== was || key() !== shown) paint();
    const n = now(), quiet = calm && calm.matches; n.rate = M.sampleRate(); n.age = w.performance.now() - (n.when || 0); ++frames;
    if (quiet && !hand && t - drawn < 500) return; drawn = t; pic.still(quiet); pic.now(table() ? n : null); if (table() && P().dragging && was2 !== M.song) { was2 = M.song; pic.table(table()); }
    if (table() && n.state !== 'EMPTY' && !asked && t - mapAt > 140) { asked = true; mapAt = t; Promise.resolve(M.call('warrenMap', pic.BINS)).then(s => { if (live && typeof s === 'string') { const u = bytes(s); if (u.length === pic.BINS * 5) pic.map(u); } }).catch(() => {}).then(() => { asked = false; }); }
    pic.draw(t / 1000);
  };
  page = { el, box, w, paint, pic, choose, off() { live = false; document.removeEventListener('keydown', keys, true); root.cancelAnimationFrame(wants); root.cancelAnimationFrame(soon); clearTimeout(said); P().closeMenu(); P().dragging = false; pic.end(); } };
  Object.defineProperty(page, 'sel', { get: () => sel });
  Promise.resolve(M.ready).then(barks); paint(); wants = root.requestAnimationFrame(frame);
}
root.S88TapeWarren = { mount, stop, page: () => page };
})(window);
