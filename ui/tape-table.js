// THE TAPE TABLE's page (docs/TAPE-TABLE.md): the room (ui/tape-room.js) with the hand on it, and under it what is chosen. It
// changes nothing itself: every press and drag runs one of ui/os/app/tape-table.js's commands, one step of undo a drag, so a
// script does the same by name. In the Studio it is a lab (#/open/lab/tape-table), on the DAW page the Tape button.
//   S88TapeTable.mount(element, { close() })     .stop()
// Drag a head along the tape, a post or a log anywhere, the ring round a chosen log to turn it, the dark to look round.
// Defines window.S88TapeTable. Its look is tape-table.css.
(function (root) {
'use strict';
let M = root.S88, A = root.S88App, C = root.S88C; // (the page's own song, or in the Studio a hidden page's: open() below)
const Path = root.S88TapePath, P = () => root.S88Plain, K = () => root.S88Controls;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), nice = t => t[0] + t.slice(1).toLowerCase();
let page = null, drags = 0;
const table = () => M.song && M.song.tapeTable, now = () => A.tapeNow() || {};
const isLog = t => !!t && Path.wraps(t) && t.kind !== 'POST';
const HEADS = { OFF: 'Off', PLAY: 'Play', RECORD: 'Record', ERASE: 'Erase', LOSS: 'Loss' };
const files = {};
const sheet = href => files[href] || (files[href] = new Promise(ok => { if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); }));

function stop() { if (!page) return; const q = page; page = null; q.off(); }

function mount(el, host = {}) {
  if (page && page.el === el && el.contains(page.box)) { if (page.paint) page.paint(); return page.opened; }
  stop(); sheet('kit/plain.css'); sheet('tape-table.css');
  if (root.S88App && root.S88App.tapeTables) { M = root.S88; A = root.S88App; C = root.S88C; build(el, host, root); return; }
  borrow(el, host);
}
/** in the Studio, whose own page has no commands: a hidden page with a copy of the open song (ui/kernel.js). What was done to
 *  the table goes back into the open song when the lab is left, tape and all, as one step of undo */
function borrow(el, host) {
  const h = P().h, line = h('p', { role: 'status', class: 'tt-wait' }, 'Getting the table ready'), box = h('div', { class: 'pl tt' }, line), kernel = root.S88Kernel.open({ sound: true }); let w = null, had = '', first = null;
  el.replaceChildren(box); if (host.stopPlayback) host.stopPlayback();
  const bare = s => { const t = s.tapeTable && Object.assign({}, s.tapeTable, { always: 0 }); if (t) delete t.tape; return JSON.stringify([t || 0, s.fx]); };
  const home = async () => {
    if (!w) return; const was = w.S88.song, ran = w.S88App.tapeNow() || {}; if (bare(was) === had && !(ran.state === 'PLAY' && (ran.laps || 0) > 0)) return;
    w.S88App.playing() && w.S88C.exec('transport.stop'); const { song, media } = await w.S88L.songWithMedia(JSON.stringify(was)), map = await root.S88.audioIn(media || []); w.S88L.remapMedia(song, map);
    const O = root.S88Ops, t = song.tapeTable; if (t) t.always = first ? first.always : 0; const ops = [O.set(['tapeTable'], t)]; if (JSON.stringify(song.fx) !== JSON.stringify(root.S88.song.fx)) ops.push(O.set(['fx'], song.fx));
    root.S88Doc.dispatch(ops, { label: 'TAPE TABLE' }); if (host.changed) host.changed(-1); if (host.toast) host.toast(t ? 'The Tape Table is in your song' : 'The Tape Table is out of your song');
  };
  const me = page = { el, box, off() { home().catch(e => { console.error(e); if (host.toast) host.toast('The tape could not be brought over'); }).then(() => kernel.close()); } };
  me.opened = kernel.ready.then(async got => {
    if (page !== me) return; const { media, ...rest } = await root.S88Takes.file(root.S88.song), song = JSON.parse(JSON.stringify(rest)), map = await got.S88.audioIn(media || []); if (page !== me) return;
    got.S88L.remapMedia(song, map); first = song.tapeTable || null; if (first) first = { always: first.always }; if (song.tapeTable) song.tapeTable.always = 1;
    got.S88App.setSong(song, 'TAPE TABLE'); got.S88Doc.clearHistory(); had = bare(got.S88.song); w = got; M = w.S88; A = w.S88App; C = w.S88C;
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
  const canvas = h('canvas', { class: 'tt-room', tabindex: 0, role: 'application', 'aria-label': 'The table. Comma and period choose what is on it, the arrows move it, brackets turn a log' });
  const top = h('div', { class: 'tt-bar' }), facts = h('div', { class: 'tt-facts', 'aria-hidden': 'true' }), ask = h('div', { class: 'tt-ask' }), line = h('p', { class: 'tt-say', role: 'status' });
  const picks = h('div', { class: 'tt-picks', role: 'group', 'aria-label': 'On the table' }), panel = h('div', { class: 'tt-panel' });
  const box = h('div', { class: 'pl tt' }, P().defs(), top, h('div', { class: 'tt-stage' }, canvas, facts, ask, line), picks, panel);
  el.replaceChildren(box);

  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)'), room = root.S88TapeRoom.make(canvas), view = { yaw: 0, pitch: 0.62, near: 1 };
  if (!room) ask.replaceChildren(h('p', null, 'The picture needs WebGL 2. Everything below still works.'));
  let sel = 'tape', wants = 0, live = true, was = null, shown = '', mapAt = 0, asking = false;
  const preview = A.tapeBuild(A.tapeTables[0]);

  // ------------------------------------------------------------------ what can be chosen
  const name = id => { const t = table(); if (id === 'tape') return 'Tape'; const k = +id.slice(1); if (id[0] === 'h') return 'Head ' + (k + 1); const x = t.things[k], same = t.things.filter(q => q.kind === x.kind); return nice(x.kind) + (same.length > 1 ? ' ' + (same.indexOf(x) + 1) : ''); };
  const all = () => { const t = table(); return t ? ['tape', ...t.heads.map((_, k) => 'h' + k), ...t.things.map((_, k) => 't' + k)] : []; };
  const choose = id => { sel = id; if (room) room.select(id === 'tape' ? '' : id); paint(); };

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
      const from = btn(t.from === -1 ? 'The song' : t.from === -2 ? 'Nothing' : (tracks[t.from] || {}).name || 'Track ' + (t.from + 1), 'down', ev => P().menu(ev.currentTarget, [{ head: 'Records' }, { label: 'The song', on: t.from === -1, go: () => run('tapeTable.from', { value: -1 }) }, ...tracks.map((x, i) => ({ label: x.name || 'Track ' + (i + 1), on: t.from === i, go: () => run('tapeTable.from', { value: i }) })), { label: 'Nothing', on: t.from === -2, go: () => run('tapeTable.from', { value: -2 }) }], { label: 'What it records' }), { k: 'from', name: 'What it records', tip: C.tipOf('tapeTable.from') });
      return [
        set('Next loop', h('label', { class: 'tt-lab' }, 'Records', from), choice('Length', 'tapeTable.lock', {}, [['BARS', 'Bars'], ['FREE', 'Free']], t.lock), free ? dial('tapeTable.secs', {}, 'Length', { min: 0.5, max: 120, look: 'time', icon: 'clock' }) : dial('tapeTable.bars', {}, 'Bars', { min: 1, max: 32, shape: 'cog', format: v => Math.round(v), icon: 'loop' }), dial('tapeTable.cut', {}, 'Splice', { look: 'time', icon: 'sides' }), h('span', { class: 'tt-note' }, secs())),
        set('Sound', dial('tapeTable.level', {}, 'Level', { size: 'big' }), dial('tapeTable.hiss', {}, 'Hiss', { look: 'grit', hue: 'grit', icon: 'dots' }), dial('tapeTable.speed', {}, 'Speed', { min: 4.75, max: 38.1, look: 'speed', format: v => (Math.round(v * 10) / 10) + '' }), rec && dial('tapeTable.feed', {}, 'Feedback'), rec && dial('tapeTable.keep', {}, 'Keep', { icon: 'copies', hue: 'move' })),
        set('Effects', ...[0, 1, 2].filter(k => fx[k] && fx[k].type !== 'OFF').map(slot => dial('tapeTable.send', { slot }, nice(fx[slot].type), { look: 'sends', shape: 'cap' })), !fx.some(f => f && f.type !== 'OFF') && h('span', { class: 'tt-note' }, 'The song has no effects on')),
      ];
    },
    head(k) {
      const x = table().heads[k], a = { k };
      const about = { OFF: 'Lifted off the tape.', PLAY: 'Hears the tape as it is where the head stands.', RECORD: 'Writes on the tape what the table records, and what the other heads play by Feedback.', ERASE: 'Wipes the tape as it passes.', LOSS: 'Plays only what was lost since the play head before it.' }[x.kind];
      return [set(name('h' + k), h('div', { class: 'tt-wide' }, choice('Head', 'tapeTable.headKind', a, Object.entries(HEADS), x.kind), h('p', { class: 'tt-note' }, about)), dial('tapeTable.headLevel', a, 'Level', { size: 'big', look: 'level' }), (x.kind === 'PLAY' || x.kind === 'LOSS') && dial('tapeTable.headPan', a, 'Pan', { mid: true, look: 'pan', def: 0 }),
        dial('tapeTable.headAt', a, 'Place', { look: 'time', icon: 'x', format: v => Math.round(v * 100) + '%' }))];
    },
    thing(k) {
      const t = table(), x = t.things[k], a = { k }, away = btn('Take away', 'close', () => { const id = sel; if (run('tapeTable.take', a) !== false && sel === id) choose('tape'); }, { ...doc('tapeTable.take', a), cls: 'pl-q', k: 'take' });
      if (x.kind === 'MAGNET') return [set('Magnet', dial('tapeTable.strength', a, 'Strength', { size: 'big', look: 'level', icon: 'drive', hue: 'grit' }), dial('tapeTable.dist', a, 'Height', { min: 0.5, icon: 'y', hue: 'space' }), dial('tapeTable.period', a, 'Swing time', { min: 0.5, max: 30, icon: 'clock', hue: 'time' }), dial('tapeTable.swing', a, 'Swing', { look: 'wide', icon: 'wide' }), dial('tapeTable.magnetAt', a, 'Place', { look: 'time', icon: 'x', format: v => Math.round(v * 100) + '%' }), away)];
      if (x.kind === 'POST') return [set(name('t' + k), dial('tapeTable.size', a, 'Size', { icon: 'wide', hue: 'space' }), away)];
      return [set(name('t' + k), choice('Wood', 'tapeTable.wood', a, [['PINE', 'Pine'], ['BIRCH', 'Birch'], ['OAK', 'Oak']], x.kind), dial('tapeTable.press', a, 'Press', { size: 'big', look: 'drive', icon: 'touch' }), dial('tapeTable.rough', a, 'Rough', { look: 'grit', icon: 'grit', hue: 'grit' }), dial('tapeTable.spin', a, 'Turning', { min: -10, max: 10, mid: true, def: 0, look: 'speed', icon: 'loop' }), dial('tapeTable.turn', a, 'Face', { look: 'time', icon: 'dial' }), dial('tapeTable.size', a, 'Size', { icon: 'wide', hue: 'space' }), away)];
    },
  };
  const tables = ev => P().menu(ev.currentTarget, [{ head: 'Starting tables' }, ...A.tapeTables.map(t => ({ label: t.name, on: table() && table().name === t.id, go: () => { sel = 'tape'; run('tapeTable.use', { value: t.id }); choose('tape'); say(t.about); } }))], { label: 'Starting tables' });
  const sounds = ev => { const D = root.S88DroneVoices, drone = at => P().menu(at, [{ head: 'Drone Lab' }, ...(D ? D.PRESETS.map(p => ({ label: p.name, go: () => run('tapeTable.drone', { value: p.id }) })) : [])], { label: 'A drone' }), at = ev.currentTarget;
    P().menu(at, [{ head: 'A held chord' }, ...A.tapeChords.map(c => ({ label: nice(c.name), go: () => run('tapeTable.chord', { value: c.id }) })), '-', { label: 'A drone from the Drone Lab\u2026', go: () => drone(at) }], { label: 'A sound for the tape' }); };
  const more = ev => P().menu(ev.currentTarget, [{ label: 'Erase', note: 'Start again brings it back', off: !C.when('tapeTable.erase'), go: () => run('tapeTable.erase') }, { label: 'Take the tape off', off: !C.when('tapeTable.clear'), go: () => run('tapeTable.clear') }, { label: 'Turn when the song is stopped', on: !!table().always, go: () => run('tapeTable.always') }, '-', { label: 'Put the table away', bad: true, go: () => { run('tapeTable.remove'); choose('tape'); } }], { label: 'More' });

  // ------------------------------------------------------------------ painted from the song
  let soon = 0; const paintSoon = () => { if (!soon) soon = root.requestAnimationFrame(() => { soon = 0; paint(); }); };
  function paint() {
    if (!live) return; if (P().dragging) return;
    const t = table(), n = now(), st = n.state || 'EMPTY', ids = all(); if (t && !ids.includes(sel)) sel = 'tape'; const held = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const mine = t && A.tapeTables.find(x => x.id === t.name), rec = st === 'ARMED' || st === 'REC', on = st === 'PLAY';
    top.replaceChildren(...(t ? [btn(A.playing() ? 'Stop' : 'Play', A.playing() ? 'stop' : 'play', () => run('transport.play'), { tip: A.playing() ? 'Stop the song' : 'Play the song', on: A.playing(), k: 'playSong' }), btn(mine ? mine.name : 'Table', 'down', tables, { k: 'tables', name: 'Starting tables', tip: 'The starting tables' }),
      btn(rec ? (st === 'ARMED' ? 'Waiting for the bar' : 'Recording') : 'Record', null, () => run('tapeTable.record'), { ...doc('tapeTable.record'), cls: 'tt-rec', on: rec, k: 'record' }), btn('Add a sound', 'plus', sounds, { k: 'sounds', off: !C.when('tapeTable.chord', {}), tip: C.when('tapeTable.chord', {}) ? 'Record a chord or a drone on the tape' : C.whyNot('tapeTable.chord', {}) }),
      h('span', { class: 'tt-gap' }), btn(t.run ? 'Turning' : 'Stopped', 'loop', () => run('tapeTable.run'), { ...doc('tapeTable.run'), on: !!t.run, k: 'run' }), btn('Overdub', null, () => run('tapeTable.dub'), { ...doc('tapeTable.dub'), on: !!n.dub, k: 'dub' }), btn('Hold', null, () => run('tapeTable.hold'), { ...doc('tapeTable.hold'), on: !!t.hold, k: 'hold' }),
      btn('Start again', 'undo', () => run('tapeTable.again'), { ...doc('tapeTable.again'), k: 'again' }), btn('', 'more', more, { k: 'more', tip: 'More' })] : [h('span', { class: 'tt-gap' })]), host.close ? btn('Close', 'close', host.close, { k: 'close', cls: 'pl-q' }) : '');
    if (room) { room.table(t || preview); room.select(t && sel !== 'tape' ? sel : ''); }
    asking = !!room && (!t || (!on && !rec));
    if (room) ask.replaceChildren(...(!t ? [h('h3', null, 'Tape Table'), h('p', null, 'A loop of tape runs over bark and past a magnet, and wears a little every lap.'), h('div', { class: 'tt-cards' }, A.tapeTables.map(x => h('button', { type: 'button', class: 'tt-card', 'data-k': 'use.' + x.id, onclick: () => { run('tapeTable.use', { value: x.id }); choose('tape'); } }, h('b', null, x.name), h('span', null, x.about))))]
      : !on && !rec ? [h('p', null, 'Nothing on the tape yet'), h('div', { class: 'tt-first' }, C.when('tapeTable.chord', {}) && btn('Record a chord', 'plus', () => run('tapeTable.chord', { value: 'PAD' }), { k: 'chord', tip: C.tipOf('tapeTable.chord') }), btn('Record the song', null, () => run('tapeTable.record'), { k: 'record1', cls: 'tt-rec', tip: C.tipOf('tapeTable.record') }))] : []).filter(Boolean));
    ask.hidden = room ? !asking : false; box.classList.toggle('bare', !t);
    picks.replaceChildren(...(t ? [...ids.map(id => h('button', { type: 'button', class: 'tt-pick' + (id[0] === 'h' ? ' k' + t.heads[+id[1]].kind : ''), 'aria-pressed': String(id === sel), 'data-k': 'pick.' + id, onclick: () => choose(id) }, name(id))), btn('Add', 'plus', ev => P().menu(ev.currentTarget, A.tapeKinds.things.map(kind => ({ label: nice(kind), go: () => { const k = table().things.length; if (run('tapeTable.add', { kind }) !== false) choose('t' + k); } })), { label: 'Add to the table' }), { ...doc('tapeTable.add', { kind: 'POST' }), k: 'add', cls: 'tt-add' })] : []));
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
  const at = ev => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }, fingers = new Map(); let hand = null;
  /** the nearest place on the tape to a point, but not across to another stretch of it that only passes by */
  const along = (path, xy, from) => { const q = Path.nearest(path, xy[0], xy[1]); if (from == null) return q.s; let e = q.s - from; e -= Math.round(e); if (Math.abs(e) < 0.12) return q.s; let best = from, d = Infinity; for (let i = -60; i <= 60; ++i) { const s = from + i / 1000, p = Path.point(path, s), l = Math.hypot(p.x - xy[0], p.y - xy[1]); if (l < d) { d = l; best = s; } } return d < q.d + 6 ? best : q.s; };
  const down = ev => {
    if (!room || ev.button) return; if (M.start) M.start(); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(ev.pointerId); const xy = at(ev); fingers.set(ev.pointerId, xy);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; hand = { what: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), near: view.near }; return; }
    const t = table(), touch = ev.pointerType === 'touch', got = t && room.pick(xy[0], xy[1], touch ? 26 : 12), f0 = room.floor(xy[0], xy[1]); hand = { what: 'look', from: xy, yaw: view.yaw, pitch: view.pitch };
    if (!t) return; const s = sel[0] === 't' && sel !== 'tape' ? t.things[+sel.slice(1)] : null;
    if (isLog(s) && f0 && (!got || got.id === sel)) { const d = Math.hypot(f0[0] - s.x, f0[1] - s.y), r = Path.radius(s); if (d > r + 0.1 && d < r + (touch ? 5 : 3.4) && !(got && got.d < 0)) { hand = { what: 'turn', k: +sel.slice(1), a: Math.atan2(f0[1] - s.y, f0[0] - s.x), turn: s.turn || 0, id: 'tape' + (++drags) }; ev.preventDefault(); return; } }
    if (!got) return; ev.preventDefault(); if (got.id !== sel) choose(got.id);
    const k = +got.id.slice(1), id = 'tape' + (++drags), x = got.id[0] === 'h' ? t.heads[k] : t.things[k];
    if (got.id[0] === 'h' || x.kind === 'MAGNET') { const mid = room.floor(xy[0], xy[1], 5.3), path = Path.solve(t.things), p = Path.point(path, x.at); hand = { what: got.id[0] === 'h' ? 'head' : 'magnet', k, id, dx: mid ? p.x - mid[0] : 0, dy: mid ? p.y - mid[1] : 0, moved: false, from: xy }; }
    else { const mid = room.floor(xy[0], xy[1], 5); hand = { what: 'move', k, id, dx: mid ? x.x - mid[0] : 0, dy: mid ? x.y - mid[1] : 0, moved: false, from: xy }; }
  };
  const move = ev => {
    if (!room) return; const xy = at(ev), t = table();
    if (!fingers.has(ev.pointerId)) { const got = t && room.pick(xy[0], xy[1], 12); room.hover(got && got.id !== sel ? got.id : ''); canvas.style.cursor = got ? 'grab' : ''; return; }
    fingers.set(ev.pointerId, xy); if (!hand) return;
    if (hand.what === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()]; view.near = clamp(hand.near * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(20, hand.d), 0.8, 3); room.look(view.yaw, view.pitch, view.near); return; }
    if (hand.what === 'look') { view.yaw = hand.yaw - (xy[0] - hand.from[0]) * 0.006; view.pitch = clamp(hand.pitch + (xy[1] - hand.from[1]) * 0.005, 0.2, 1.5); room.look(view.yaw, view.pitch, view.near); return; }
    if (!hand.moved && hand.from && Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) < 3) return; hand.moved = true; canvas.style.cursor = 'grabbing'; P().dragging = true;
    if (hand.what === 'turn') { const f = room.floor(xy[0], xy[1]), s = t.things[hand.k]; if (f) { const a = Math.atan2(f[1] - s.y, f[0] - s.x); run('tapeTable.turn', { k: hand.k, value: ((hand.turn + (hand.a - a) * 180 / Math.PI) % 360 + 360) % 360 }, hand.id); } return; }
    const f = room.floor(xy[0], xy[1], hand.what === 'move' ? 5 : 5.3); if (!f) return; const to = [f[0] + hand.dx, f[1] + hand.dy];
    if (hand.what === 'move') { run('tapeTable.move', { k: hand.k, x: to[0], y: to[1] }, hand.id); return; }
    const path = Path.solve(t.things), head = hand.what === 'head', x = head ? t.heads[hand.k] : t.things[hand.k]; run(head ? 'tapeTable.headAt' : 'tapeTable.magnetAt', { k: hand.k, value: along(path, to, x.at) }, hand.id);
  };
  const up = ev => { fingers.delete(ev.pointerId); if (hand && hand.moved) { P().dragging = false; paintSoon(); } hand = null; canvas.style.cursor = ''; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, up);
  canvas.addEventListener('pointerleave', () => room && room.hover(''));
  canvas.addEventListener('dblclick', ev => { const xy = at(ev); if (room && !room.pick(xy[0], xy[1], 12)) { Object.assign(view, { yaw: 0, pitch: 0.62, near: 1 }); room.look(0, 0.62, 1); } });
  canvas.addEventListener('wheel', ev => { if (!room || !ev.ctrlKey) return; ev.preventDefault(); view.near = clamp(view.near * Math.exp(-ev.deltaY * 0.01), 0.8, 3); room.look(view.yaw, view.pitch, view.near); }, { passive: false });
  canvas.addEventListener('keydown', ev => {
    const t = table(); if (!t || ev.metaKey || ev.ctrlKey || ev.altKey) return; const l = all(), i = l.indexOf(sel), k = +sel.slice(1), big = ev.shiftKey ? 5 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; let did = true;
    if (ev.key === ',' || ev.key === '.') choose(l[(i + (ev.key === '.' ? 1 : -1) + l.length) % l.length]);
    else if (sel === 'tape') did = false;
    else if (d && sel[0] === 'h') run('tapeTable.headAt', { k, value: t.heads[k].at + (d[0] - d[1]) * 0.004 * big }, 'key:h' + k);
    else if (d && t.things[k].kind === 'MAGNET') run('tapeTable.magnetAt', { k, value: t.things[k].at + (d[0] - d[1]) * 0.004 * big }, 'key:t' + k);
    else if (d) run('tapeTable.move', { k, x: t.things[k].x + d[0] * big, y: t.things[k].y + d[1] * big }, 'key:t' + k);
    else if ((ev.key === '[' || ev.key === ']') && sel[0] === 't' && isLog(t.things[k])) run('tapeTable.turn', { k, value: ((t.things[k].turn || 0) + (ev.key === ']' ? 5 : -5) * big + 360) % 360 }, 'key:turn' + k);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel[0] === 't') { if (run('tapeTable.take', { k }) !== false) choose('tape'); }
    else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  });

  // ------------------------------------------------------------------ each frame
  const bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; ++i) u[i] = t.charCodeAt(i); return u; }; let asked = false, drawn = 0;
  const barks = () => { if (!room) return; for (const kind of A.tapeKinds.barks) Promise.resolve(M.call('tableBark', kind, 512)).then(l => { if (live && Array.isArray(l) && l.length === 1024) room.bark(kind, l.slice(0, 512), l.slice(512)); }).catch(() => {}); };
  const frame = t => {
    if (!live) return; if (!box.isConnected) { if (page && page.box === box) stop(); return; } wants = root.requestAnimationFrame(frame);
    if (w !== root) { w.S88Host.nextFrame(); A.beat(w.S88Host.now()); }
    if (root.document.hidden) return; if (M.song !== was || key() !== shown) paint();
    const n = now(), quiet = calm && calm.matches; n.rate = M.sampleRate(); n.age = w.performance.now() - (n.when || 0); if (!room) return;
    if (quiet && !hand && t - drawn < 250) return; drawn = t; room.still(quiet); room.now(table() ? n : null); if (table() && P().dragging) room.table(table());
    if (table() && n.state !== 'EMPTY' && !asked && t - mapAt > 140) { asked = true; mapAt = t; Promise.resolve(M.call('tableMap', room.BINS)).then(s => { if (live && typeof s === 'string') { const u = bytes(s); if (u.length === room.BINS * 5) room.map(u); } }).catch(() => {}).then(() => { asked = false; }); }
    room.draw(t / 1000);
    const text = !table() || n.state === 'EMPTY' || !n.state ? '' : n.state === 'REC' ? 'Recording ' + Math.round((n.done || 0) * 100) + '%' : n.state === 'ARMED' ? 'Waiting for the bar' : 'Lap ' + (Math.floor(n.laps || 0) + 1) + '\u2002' + Math.round((n.left ?? 1) * 100) + '% left' + (table().hold ? '\u2002Held' : ''); if (facts.textContent !== text) facts.textContent = text;
  };
  page = { el, box, w, paint, room, choose, off() { live = false; document.removeEventListener('keydown', keys, true); root.cancelAnimationFrame(wants); root.cancelAnimationFrame(soon); clearTimeout(said); P().closeMenu(); P().dragging = false; if (room) room.end(); } };
  Object.defineProperty(page, 'sel', { get: () => sel });
  Promise.resolve(M.ready).then(barks); paint(); wants = root.requestAnimationFrame(frame);
}
root.S88TapeTable = { mount, stop, page: () => page };
})(window);
