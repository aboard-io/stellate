// THE TAPE MOUNTAIN's page (docs/TAPE-MOUNTAIN.md): the picture (ui/tape-hill.js) with the hand on it, and under it what is
// chosen. It changes nothing itself: every press and drag runs a command of ui/os/app/tape-table.js or tape-mountain.js, one step
// of undo a drag. In the Studio it is a lab (#/open/lab/tape-mountain), beside the Tape Table and on the same tape.
//   S88TapeMountain.mount(element, { close() })     .stop()
// Drag a head along the tape, and a loudspeaker, a microphone or a wheel over the ground; the ring round a chosen loudspeaker
// turns it; the ground moves you over it, with the right button or Alt it turns the view, and the wheel or two fingers zoom.
// Defines window.S88TapeMountain. Its look is tape-mountain.css.
(function (root) {
'use strict';
let M = root.S88, A = root.S88App, C = root.S88C; // (the page's own song, or in the Studio a hidden page's: open() below)
const Path = root.S88TapePath, G = root.S88TapeGround, P = () => root.S88Plain, K = () => root.S88Controls;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), nice = t => t[0] + t.slice(1).toLowerCase();
let page = null, drags = 0;
const table = () => M.song && M.song.tapeTable, now = () => A.tapeNow() || {};
const isLog = t => !!t && Path.wraps(t) && t.kind !== 'POST', LIST = { h: 'heads', t: 'things', s: 'speakers', m: 'mics' }, HOWL = 0.5;
/** the table, if there is a mountain under it */
const hilly = () => { const t = table(); return t && t.hill ? t : null; };
const HEADS = { OFF: 'Off', PLAY: 'Play', RECORD: 'Record', ERASE: 'Erase', LOSS: 'Loss' };
const files = {};
const sheet = href => files[href] || (files[href] = new Promise(ok => { if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); }));

function stop() { if (!page) return; const q = page; page = null; q.off(); }

function mount(el, host = {}) {
  if (page && page.el === el && el.contains(page.box)) { if (page.paint) page.paint(); return page.opened; }
  stop(); sheet('kit/plain.css'); sheet('tape-mountain.css');
  if (root.S88App && root.S88App.tapeHills) { M = root.S88; A = root.S88App; C = root.S88C; build(el, host, root); if (host.stopPlayback) leaves(); return; }
  borrow(el, host);
}
/** a lab of the Studio is left: a table put there in it turns with the song from then on, and not in a stopped one, unless it was
 *  told to there. (The DAW page's table is part of its song, and turns on) */
function leaves() {
  const inner = page, quit = inner.off, had = M.song.tapeTable && M.song.tapeTable.always; inner.off = () => { quit(); const t = M.song.tapeTable; if (t && t.always && !had && !inner.told) C.exec('tapeTable.always', { value: 0 }); };
}
/** in the Studio, whose own page has no commands: a hidden page with a copy of the open song (ui/kernel.js). What was done to
 *  the table goes back into the open song when the lab is left, tape and all, as one step of undo */
function borrow(el, host) {
  const h = P().h, line = h('p', { role: 'status', class: 'tm-wait' }, 'Waking the rabbits'), box = h('div', { class: 'pl tm' }, line), kernel = root.S88Kernel.open({ sound: true }); let w = null, had = '', first = null;
  el.replaceChildren(box); if (host.stopPlayback) host.stopPlayback();
  const bare = s => { const t = s.tapeTable && Object.assign({}, s.tapeTable, { always: 0 }); if (t) delete t.tape; return JSON.stringify([t || 0, s.fx]); };
  const home = async () => {
    if (!w) return; const was = w.S88.song, ran = w.S88App.tapeNow() || {}; if (bare(was) === had && !(ran.state === 'PLAY' && (ran.laps || 0) > 0)) return;
    w.S88App.playing() && w.S88C.exec('transport.stop'); const { song, media } = await w.S88L.songWithMedia(JSON.stringify(was)), map = await root.S88.audioIn(media || []); w.S88L.remapMedia(song, map);
    const O = root.S88Ops, t = song.tapeTable; if (t) t.always = first ? first.always : 0; const ops = [O.set(['tapeTable'], t)]; if (JSON.stringify(song.fx) !== JSON.stringify(root.S88.song.fx)) ops.push(O.set(['fx'], song.fx));
    root.S88Doc.dispatch(ops, { label: 'TAPE MOUNTAIN' }); if (host.changed) host.changed(-1); if (host.toast) host.toast(t ? 'The Tape Mountain is in your song' : 'The Tape Mountain is out of your song');
  };
  const me = page = { el, box, off() { home().catch(e => { console.error(e); if (host.toast) host.toast('The tape could not be brought over'); }).then(() => kernel.close()); } };
  me.opened = kernel.ready.then(async got => {
    if (page !== me) return; const { media, ...rest } = await (host.file ? host.file(root.S88.song) : root.S88.song), song = JSON.parse(JSON.stringify(rest)), map = await got.S88.audioIn(media || []); if (page !== me) return;
    got.S88L.remapMedia(song, map); first = song.tapeTable || null; if (first) first = { always: first.always }; if (song.tapeTable) song.tapeTable.always = 1;
    got.S88App.setSong(song, 'TAPE MOUNTAIN'); got.S88Doc.clearHistory(); had = bare(got.S88.song); w = got; M = w.S88; A = w.S88App; C = w.S88C;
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
  const canvas = h('canvas', { class: 'tm-room', tabindex: 0, role: 'application', 'aria-label': 'The mountain. Comma and period choose what is there, the arrows move it, brackets turn a loudspeaker or a log, plus and minus zoom, 0 shows it all, Enter goes to what is chosen' });
  const top = h('div', { class: 'tm-bar' }), facts = h('div', { class: 'tm-facts', 'aria-hidden': 'true' }), ask = h('div', { class: 'tm-ask' }), line = h('p', { class: 'tm-say', role: 'status' });
  const marks = h('div', { class: 'tm-marks', 'aria-hidden': 'true' }), long = h('div', { class: 'tm-long', hidden: true, 'aria-hidden': 'true' });
  const glass = (label, d, go, k) => h('button', { type: 'button', title: label, 'aria-label': label, 'data-k': k, onclick: go, html: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>` });
  const views = h('div', { class: 'tm-view', role: 'group', 'aria-label': 'View' }, glass('Closer', 'M12 5v14M5 12h14', () => room.zoom(room.state.w / 2, room.state.h / 2, 1.8), 'closer'), glass('Farther', 'M5 12h14', () => room.zoom(room.state.w / 2, room.state.h / 2, 1 / 1.8), 'farther'),
    glass('Show the whole mountain', 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', () => room.all(), 'all'), glass('Go to what is chosen', 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', () => goTo(), 'goto'));
  const picks = h('div', { class: 'tm-picks', role: 'group', 'aria-label': 'On the mountain' }), panel = h('div', { class: 'tm-panel' });
  const box = h('div', { class: 'pl tm' }, P().defs(), top, h('div', { class: 'tm-stage' }, canvas, marks, views, long, facts, ask, line), picks, panel);
  el.replaceChildren(box);

  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)'), room = root.S88TapeHill.make(canvas); views.hidden = !room;
  if (!room) ask.replaceChildren(h('p', null, 'The picture needs WebGL 2. Everything below still works.'));
  let sel = 'tape', wants = 0, live = true, was = null, shown = '', mapAt = 0, asking = false;
  const preview = A.tapeHillBuild(A.tapeHills[0]);

  // ------------------------------------------------------------------ what can be chosen
  const name = id => { const t = table(); if (id === 'tape') return 'Tape'; if (id === 'hill') return 'Mountain'; const k = +id.slice(1); if (id[0] === 'h') return 'Head ' + (k + 1); if (id[0] === 's' || id[0] === 'm') return (id[0] === 's' ? 'Loudspeaker' : 'Microphone') + ((t.air?.[LIST[id[0]]] || []).length > 1 ? ' ' + (k + 1) : ''); const x = t.things[k]; if (!x) return ''; if (x.kind === 'POST') return 'Wheel ' + (t.things.filter(q => q.kind === 'POST').indexOf(x) + 1); const same = t.things.filter(q => q.kind === x.kind); return nice(x.kind) + (same.length > 1 ? ' ' + (same.indexOf(x) + 1) : ''); };
  const all = () => { const t = hilly(); return t ? ['tape', 'hill', ...t.heads.map((_, k) => 'h' + k), ...(t.air ? [...t.air.speakers.map((_, k) => 's' + k), ...t.air.mics.map((_, k) => 'm' + k)] : []), ...t.things.map((_, k) => 't' + k)] : []; };
  const whole = id => id === 'tape' || id === 'hill';
  const goTo = () => { if (!room) return; if (whole(sel)) room.all(); else room.go(sel); };
  const choose = id => { sel = id; if (room) room.select(whole(id) ? '' : id); paint(); };

  // ------------------------------------------------------------------ the controls
  /** a control for a value command */
  const dial = (id, args, label, o = {}) => {
    const c = C.get(id), v = c.value, r = v ? C.range(id, args) : c.range, get = v ? C.getValue(id, args) : c.get(C.ctx(), args), fmt = v && v.fmt;
    return K().control({ k: o.look || id.split('.')[1], id: id + (args.k != null ? '.' + args.k : args.slot != null ? '.' + args.slot : ''), label, value: get, min: o.min ?? r.min, max: o.max ?? r.max, def: o.def ?? r.def, step: o.step || (v && v.step) || r.step || 1, about: C.tipOf(id, args), mid: o.mid, size: o.size, shape: o.shape, icon: o.icon, hue: o.hue,
      format: o.format || fmt || undefined, set: (value, drag) => run(id, { ...args, value: o.put ? o.put(value) : value }, 'tape' + drag), done: () => paintSoon() });
  };
  const choice = (label, id, args, items, is) => P().choice(label, items, is, value => run(id, { ...args, value }));
  const set = (title, ...kids) => h('section', { class: 'tm-set', role: 'group', 'aria-label': title }, h('h4', null, title), h('div', null, kids.filter(Boolean)));
  const time = s => (s >= 59.95 ? Math.floor(Math.round(s) / 60) + ' min' + (Math.round(s) % 60 ? ' ' + Math.round(s) % 60 + ' s' : '') : Math.round(s * 10) / 10 + ' s'), metres = cm => { const m = cm / 100; return (m < 10 ? m.toFixed(2) : m < 100 ? m.toFixed(1) : String(Math.round(m))) + ' m'; };
  /** how long the loop is, as tape and as time: what the path says, and in BARS what it is rounded to */
  const lasts = () => { const t = table(); return metres(A.tapeLength()) + '\u2002' + (t.lock === 'FREE' ? time(A.tapeSecs()) : t.bars + (t.bars === 1 ? ' bar' : ' bars') + '\u2002' + time(A.tapeSecs())); };
  const place = v => { const cm = v * A.tapeLength(); return cm < 100 ? Math.round(cm) + ' cm' : metres(cm); };
  /** how far one is from the nearest of the others, and how long sound takes over it (343 m a second) */
  const distances = (what, x) => { const l = (table().air || {})[what === 's' ? 'mics' : 'speakers'] || []; if (!l.length) return what === 's' ? 'No microphone hears it' : 'No loudspeaker to hear'; const d = Math.min(...l.map(q => Math.hypot(q.x - x.x, q.y - x.y, (q.z || 0) - (x.z || 0)))), ms = d / 34.3; return metres(d) + (what === 's' ? ' to the microphone, ' : ' to the loudspeaker, ') + (ms < 10 ? ms.toFixed(1) : Math.round(ms)) + ' ms'; };
  const panels = {
    tape() {
      const t = table(), free = t.lock === 'FREE', rec = t.heads.some(x => x.kind === 'RECORD'), tracks = M.song.tracks, fx = M.song.fx || [];
      const from = btn(t.from === -1 ? 'The song' : t.from === -2 ? 'Nothing' : (tracks[t.from] || {}).name || 'Track ' + (t.from + 1), 'down', ev => P().menu(ev.currentTarget, [{ head: 'Records' }, { label: 'The song', on: t.from === -1, go: () => run('tapeTable.from', { value: -1 }) }, ...tracks.map((x, i) => ({ label: x.name || 'Track ' + (i + 1), on: t.from === i, go: () => run('tapeTable.from', { value: i }) })), { label: 'Nothing', on: t.from === -2, go: () => run('tapeTable.from', { value: -2 }) }], { label: 'What it records' }), { k: 'from', name: 'What it records', tip: C.tipOf('tapeTable.from') });
      return [
        set('Loop', h('label', { class: 'tm-lab' }, 'Records', from), choice('Length', 'tapeTable.lock', {}, [['BARS', 'Bars'], ['FREE', 'Free']], t.lock), free ? dial('tapeTable.secs', {}, 'Time', { min: 5, max: Math.max(120, Math.min(3600, A.tapeSecs() * 2)), look: 'time', icon: 'clock', format: time }) : dial('tapeTable.bars', {}, 'Bars', { min: 1, max: Math.max(32, t.bars * 2), shape: 'cog', format: v => Math.round(v), icon: 'loop' }), dial('tapeTable.cut', {}, 'Splice', { look: 'time', icon: 'sides' }), h('span', { class: 'tm-note' }, metres(A.tapeLength()) + ' of tape, ' + time(A.tapeSecs()) + ' a lap. ' + 'A longer lap is a higher mountain.')),
        set('Sound', dial('tapeTable.level', {}, 'Level', { size: 'big' }), dial('tapeTable.hiss', {}, 'Hiss', { look: 'grit', hue: 'grit', icon: 'dots' }), dial('tapeTable.speed', {}, 'Speed', { min: 4.75, max: 76.2, look: 'speed', format: v => (Math.round(v * 10) / 10) + '' }), rec && dial('tapeTable.feed', {}, 'Feedback'), rec && dial('tapeTable.keep', {}, 'Keep', { icon: 'copies', hue: 'move' })),
        set('Effects', ...[0, 1, 2].filter(k => fx[k] && fx[k].type !== 'OFF').map(slot => dial('tapeTable.send', { slot }, nice(fx[slot].type), { look: 'sends', shape: 'cap' })), !fx.some(f => f && f.type !== 'OFF') && h('span', { class: 'tm-note' }, 'The song has no effects on')),
      ];
    },
    hill() {
      const t = table(), a = t.air;
      return [set('Mountain', dial('tapeHill.height', {}, 'Height', { size: 'big', look: 'time', icon: 'y', hue: 'space', min: 2, max: Math.max(60, Math.min(250, t.hill.h / 50)), format: v => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' m' }), btn('Another shape', 'redo', () => run('tapeHill.shape', { value: (t.hill.seed + 1) % 1000 }), { ...doc('tapeHill.shape', { value: 1 }), k: 'shape' }), h('span', { class: 'tm-note' }, metres(A.tapeLength()) + ' of tape, ' + time(A.tapeSecs()) + ' a lap')),
        a && set('Air', dial('tapeAir.amp', {}, 'Amplifier', { size: 'big', look: 'drive', hue: 'grit' }), dial('tapeAir.hear', {}, 'Microphones', { look: 'level' }), dial('tapeAir.echo', {}, 'Echo', { look: 'sends' }))].filter(Boolean);
    },
    speaker(k) {
      const a = { k }, x = table().air.speakers[k];
      return [set(name('s' + k), dial('tapeAir.speakerLevel', a, 'Level', { size: 'big', look: 'level' }), dial('tapeAir.speakerTurn', a, 'Faces', { look: 'time', icon: 'dial', min: 0, max: 360 }), h('span', { class: 'tm-note' }, distances('s', x)), btn('Take away', 'close', () => { choose('hill'); run('tapeAir.speakerTake', a); }, { ...doc('tapeAir.speakerTake', a), cls: 'pl-q', k: 'take' })), set('Air', dial('tapeAir.amp', {}, 'Amplifier', { look: 'drive', hue: 'grit' }), dial('tapeAir.echo', {}, 'Echo', { look: 'sends' }))];
    },
    mic(k) {
      const a = { k }, x = table().air.mics[k];
      return [set(name('m' + k), dial('tapeAir.micLevel', a, 'Level', { size: 'big', look: 'level' }), h('span', { class: 'tm-note' }, distances('m', x)), btn('Take away', 'close', () => { choose('hill'); run('tapeAir.micTake', a); }, { ...doc('tapeAir.micTake', a), cls: 'pl-q', k: 'take' })), set('Air', dial('tapeAir.amp', {}, 'Amplifier', { look: 'drive', hue: 'grit' }), dial('tapeAir.hear', {}, 'Heard by you', { look: 'level' }))];
    },
    head(k) {
      const x = table().heads[k], a = { k };
      const about = { OFF: 'Lifted off the tape.', PLAY: 'Hears the tape as it is where the head stands.', RECORD: 'Writes on the tape what is recorded, what the other heads play by Feedback, and what the microphones hear.', ERASE: 'Wipes the tape as it passes.', LOSS: 'Plays only what was lost since the play head before it.' }[x.kind];
      return [set(name('h' + k), h('div', { class: 'tm-wide' }, choice('Head', 'tapeTable.headKind', a, Object.entries(HEADS), x.kind), h('p', { class: 'tm-note' }, about)), dial('tapeTable.headLevel', a, 'Level', { size: 'big', look: 'level' }), (x.kind === 'PLAY' || x.kind === 'LOSS') && dial('tapeTable.headPan', a, 'Pan', { mid: true, look: 'pan', def: 0 }),
        dial('tapeTable.headAt', a, 'Place', { look: 'time', icon: 'x', format: place }))];
    },
    thing(k) {
      const t = table(), x = t.things[k], a = { k }, away = btn('Take away', 'close', () => { const id = sel; if (run('tapeTable.take', a) !== false && sel === id) choose('tape'); }, { ...doc('tapeTable.take', a), cls: 'pl-q', k: 'take' });
      if (x.kind === 'MAGNET') return [set('Magnet', dial('tapeTable.strength', a, 'Strength', { size: 'big', look: 'level', icon: 'drive', hue: 'grit' }), dial('tapeTable.dist', a, 'Height', { min: 0.5, icon: 'y', hue: 'space' }), dial('tapeTable.period', a, 'Swing time', { min: 0.5, max: 30, icon: 'clock', hue: 'time' }), dial('tapeTable.swing', a, 'Swing', { look: 'wide', icon: 'wide' }), dial('tapeTable.magnetAt', a, 'Place', { look: 'time', icon: 'x', format: place }), away)];
      if (x.kind === 'POST') return [set(name('t' + k), dial('tapeTable.size', a, 'Size', { icon: 'wide', hue: 'space' }), away)];
      return [set(name('t' + k), choice('Wood', 'tapeTable.wood', a, [['PINE', 'Pine'], ['BIRCH', 'Birch'], ['OAK', 'Oak']], x.kind), dial('tapeTable.press', a, 'Press', { size: 'big', look: 'drive', icon: 'touch' }), dial('tapeTable.rough', a, 'Rough', { look: 'grit', icon: 'grit', hue: 'grit' }), dial('tapeTable.spin', a, 'Turning', { min: -10, max: 10, mid: true, def: 0, look: 'speed', icon: 'loop' }), dial('tapeTable.turn', a, 'Face', { look: 'time', icon: 'dial' }), dial('tapeTable.size', a, 'Size', { icon: 'wide', hue: 'space' }), away)];
    },
  };
  const use = x => { sel = 'tape'; run('tapeHill.use', { value: x.id }); choose('tape'); if (room) room.all(); };
  const tables = ev => P().menu(ev.currentTarget, [{ head: 'Mountains' }, ...A.tapeHills.map(t => ({ label: t.name, on: table() && table().name === t.id, go: () => use(t) }))], { label: 'Mountains' });
  const sounds = ev => { const D = root.S88DroneVoices, drone = at => P().menu(at, [{ head: 'Drone Lab' }, ...(D ? D.PRESETS.map(p => ({ label: p.name, go: () => run('tapeTable.drone', { value: p.id }) })) : [])], { label: 'A drone' }), at = ev.currentTarget;
    P().menu(at, [{ head: 'A held chord' }, ...A.tapeChords.map(c => ({ label: nice(c.name), go: () => run('tapeTable.chord', { value: c.id }) })), '-', { label: 'A drone from the Drone Lab\u2026', go: () => drone(at) }], { label: 'A sound for the tape' }); };
  const ahead = ev => { if ((now().later || 0) > 0) { run('tapeTable.later'); return; } P().menu(ev.currentTarget, [{ head: 'Let laps go by unheard' }, ...[1, 5, 20, 100].map(v => ({ label: v === 1 ? '1 lap' : v + ' laps', note: time(v * A.tapeSecs()), go: () => run('tapeTable.later', { value: v }) }))], { label: 'Run on' }); };
  const more = ev => P().menu(ev.currentTarget, [{ label: 'Erase', note: 'Start again brings it back', off: !C.when('tapeTable.erase'), go: () => run('tapeTable.erase') }, { label: 'Take the tape off', off: !C.when('tapeTable.clear'), go: () => run('tapeTable.clear') }, { label: 'Turn when the song is stopped', on: !!table().always, go: () => { page.told = true; run('tapeTable.always'); } }, { label: 'Overdub', on: !!now().dub, off: !C.when('tapeTable.dub'), go: () => run('tapeTable.dub') }, '-', { label: 'Put it all away', bad: true, go: () => { run('tapeTable.remove'); choose('tape'); } }], { label: 'More' });

  // ------------------------------------------------------------------ painted from the song
  /** where a new one is put down: in the middle of what is seen, if that is by the start */
  const spot = () => { const f = room && room.floor(room.state.w / 2, room.state.h * 0.72); return f && Math.hypot(f[0], f[1]) < 5000 ? { x: Math.round(f[0]), y: Math.round(f[1]) } : {}; };
  let soon = 0; const paintSoon = () => { if (!soon) soon = root.requestAnimationFrame(() => { soon = 0; paint(); }); };
  function paint() {
    if (!live) return; if (P().dragging) return;
    const t = hilly(), n = now(), st = n.state || 'EMPTY', ids = all(); if (t && !ids.includes(sel)) sel = 'tape'; const held = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const mine = t && A.tapeHills.find(x => x.id === t.name), rec = st === 'ARMED' || st === 'REC', on = st === 'PLAY';
    top.replaceChildren(...(t ? [btn(A.playing() ? 'Stop' : 'Play', A.playing() ? 'stop' : 'play', () => run('transport.play'), { tip: A.playing() ? 'Stop the song' : 'Play the song', on: A.playing(), k: 'playSong' }), btn(mine ? mine.name : 'Mountain', 'down', tables, { k: 'tables', name: 'Mountains', tip: 'The mountains to start from' }),
      btn(rec ? (st === 'ARMED' ? 'Waiting for the bar' : 'Recording') : 'Record', null, () => run('tapeTable.record'), { ...doc('tapeTable.record'), cls: 'tm-rec', on: rec, k: 'record' }), btn('Add a sound', 'plus', sounds, { k: 'sounds', off: !C.when('tapeTable.chord', {}), tip: C.when('tapeTable.chord', {}) ? 'Record a chord or a drone on the tape' : C.whyNot('tapeTable.chord', {}) }),
      h('span', { class: 'tm-gap' }), btn(t.run ? 'Turning' : 'Stopped', 'loop', () => run('tapeTable.run'), { ...doc('tapeTable.run'), on: !!t.run, k: 'run' }), btn('Hold', null, () => run('tapeTable.hold'), { ...doc('tapeTable.hold'), on: !!t.hold, k: 'hold' }),
      btn(n.later > 0 ? 'Running on' : 'Run on', 'fwd', ahead, { ...doc('tapeTable.later'), on: n.later > 0, k: 'later' }), btn('Start again', 'undo', () => run('tapeTable.again'), { ...doc('tapeTable.again'), k: 'again' }), btn('', 'more', more, { k: 'more', tip: 'More' })] : [h('span', { class: 'tm-gap' })]), host.close ? btn('Close', 'close', host.close, { k: 'close', cls: 'pl-q' }) : '');
    if (room) { room.table(t || preview); room.select(t && !whole(sel) ? sel : ''); }
    marked = '';
    asking = !!room && (!t || (!on && !rec));
    if (room) ask.replaceChildren(...(!t ? [h('p', null, 'Rabbits carry a loop of tape over a mountain and back. Loudspeakers play it to microphones, and it goes on the tape again.'), h('div', { class: 'tm-cards' }, A.tapeHills.map(x => h('button', { type: 'button', class: 'tm-card', 'data-k': 'use.' + x.id, onclick: () => use(x) }, h('b', null, x.name), h('span', null, x.about))))]
      : !on && !rec ? [h('p', null, 'Nothing on the tape yet'), h('div', { class: 'tm-first' }, C.when('tapeTable.chord', {}) && btn(mine && mine.sound === 'WALK' ? 'Record a slow walk of chords' : 'Record a chord', 'plus', () => run('tapeTable.chord', { value: mine && mine.sound || 'PAD' }), { k: 'chord', tip: C.tipOf('tapeTable.chord') }), btn('Record the song', null, () => run('tapeTable.record'), { k: 'record1', cls: 'tm-rec', tip: C.tipOf('tapeTable.record') }))] : []).filter(Boolean));
    ask.hidden = room ? !asking : false; views.hidden = !room || !t; if (room) { const small = canvas.clientWidth < 600; room.pads(small ? 16 : 40, small ? 66 : 20, small ? 16 : 70, asking && t ? (small ? 170 : 110) : 40); } box.classList.toggle('bare', !t);
    const posts = ids.filter(id => id[0] === 't' && id !== 'tape' && t.things[+id.slice(1)].kind === 'POST'), add = (label, id, args, list, at) => ({ label, off: !C.when(id, args), go: () => { const k = (list() || []).length; if (run(id, args) !== false) choose(at + k); } });
    picks.replaceChildren(...(t ? [...ids.filter(id => id === sel || !posts.includes(id)).map(id => h('button', { type: 'button', class: 'tm-pick' + (id[0] === 'h' && id !== 'hill' ? ' k' + t.heads[+id[1]].kind : ''), 'aria-pressed': String(id === sel), 'data-k': 'pick.' + id, onclick: () => choose(id), ondblclick: goTo }, name(id))), btn('Wheels', 'down', ev => P().menu(ev.currentTarget, posts.map(id => ({ label: name(id), on: id === sel, go: () => { choose(id); goTo(); } })), { label: 'Wheels' }), { k: 'posts', cls: 'tm-add' }),
      btn('Add', 'plus', ev => P().menu(ev.currentTarget, [add('Loudspeaker', 'tapeAir.speaker', spot(), () => table().air?.speakers, 's'), add('Microphone', 'tapeAir.mic', spot(), () => table().air?.mics, 'm'), '-', ...A.tapeKinds.things.map(kind => add(kind === 'POST' ? 'Wheel' : nice(kind), 'tapeTable.add', { kind }, () => table().things, 't'))], { label: 'Add to the mountain' }), { k: 'add', cls: 'tm-add' })] : []));
    panel.replaceChildren(...(t ? sel === 'tape' ? panels.tape() : sel === 'hill' ? panels.hill() : sel[0] === 's' ? panels.speaker(+sel.slice(1)) : sel[0] === 'm' ? panels.mic(+sel.slice(1)) : sel[0] === 'h' ? panels.head(+sel.slice(1)) : panels.thing(+sel.slice(1)) : []));
    if (held) { const e = [...box.querySelectorAll('[data-k]')].find(q => q.dataset.k === held); if (e && e !== document.activeElement) e.focus({ preventScroll: true }); }
    was = M.song; shown = key();
  }
  const key = () => { const n = now(); return [n.state, n.dub, !!hilly(), A.playing(), n.later > 0, !!n.dry].join(); };

  // (Space and undo are this song's while it is open, not the one underneath)
  const keys = e => {
    const on = e.target; if (w === root || (on !== document.body && !el.contains(on)) || on.closest?.('input,textarea,[contenteditable]')) return;
    if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !(on.matches('button,select') && on.matches(':focus-visible'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) run('transport.play'); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) w.S88Doc.redo(); else w.S88Doc.undo(); paintSoon(); }
  };
  document.addEventListener('keydown', keys, true);

  // ------------------------------------------------------------------ the hand
  const at = ev => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }, fingers = new Map(); let hand = null;
  const way = t => G.on(t.hill), solved = t => { const key = JSON.stringify([t.hill, t.things]); if (solved.key !== key) { solved.key = key; solved.is = way(t).solve(t.things); } return solved.is; };
  /** the nearest place on the tape to a point, but not across to another stretch of it that only passes by */
  const along = (t, xy, from) => { const W = way(t), path = solved(t), len = path.length, near = W.nearest(path, xy[0], xy[1]); let e = near.s - from; e -= Math.round(e); if (Math.abs(e) * len < 400) return near.s; const far = Math.max(400, room.state.view.d); let best = from, d = Infinity; for (let i = -80; i <= 80; ++i) { const s = from + i / 80 * far / len, p = W.point(path, s), l = Math.hypot(p.x - xy[0], p.y - xy[1]); if (l < d) { d = l; best = s; } } return d < near.d + 60 ? best : near.s; };
  const item = id => { const t = table(), k = +id.slice(1); return id[0] === 's' || id[0] === 'm' ? t.air[LIST[id[0]]][k] : t[LIST[id[0]]][k]; };
  const UP = id => (id[0] === 't' ? G.LIFT : id[0] === 'h' ? 30 : id[0] === 's' ? 48 : 34);
  const down = ev => {
    if (!room || ev.button > 2) return; if (M.start) M.start(); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(ev.pointerId); const xy = at(ev); fingers.set(ev.pointerId, xy);
    if (fingers.size === 2) { if (hand && hand.moved) let_go(); hand = { what: 'pinch', was: [...fingers.values()] }; return; } if (fingers.size > 2) return;
    if (ev.button || ev.altKey) { hand = { what: 'turning', from: xy, yaw: room.state.view.yaw, pitch: room.state.view.pitch }; ev.preventDefault(); return; }
    const t = hilly(), touch = ev.pointerType === 'touch', got = t && room.pick(xy[0], xy[1], touch ? 22 : 8), f0 = room.floor(xy[0], xy[1]); hand = { what: 'pan', from: xy, last: xy };
    if (!t) return; const s = !whole(sel) && (sel[0] === 's' || sel[0] === 't' && isLog(item(sel))) ? item(sel) : null;
    if (s && f0 && (!got || got.id === sel)) { const d = Math.hypot(f0[0] - s.x, f0[1] - s.y), r = sel[0] === 's' ? 46 : Path.radius(s) + 12; if (Math.abs(d - r) < (touch ? 14 : 8) && !(got && got.d < -4)) { hand = { what: 'turn', id: sel, a: Math.atan2(f0[1] - s.y, f0[0] - s.x), turn: s.turn || 0, merge: 'tape' + (++drags), from: xy }; ev.preventDefault(); return; } }
    if (!got) return; ev.preventDefault(); if (got.id !== sel) choose(got.id);
    const x = item(got.id), slides = got.id[0] === 'h' || x.kind === 'MAGNET', p = slides ? way(t).point(solved(t), x.at) : x, mid = room.floor(xy[0], xy[1], UP(got.id)); hand = { what: slides ? 'slide' : 'move', id: got.id, k: +got.id.slice(1), merge: 'tape' + (++drags), dx: mid ? p.x - mid[0] : 0, dy: mid ? p.y - mid[1] : 0, moved: false, from: xy };
  };
  const label = (text, xy) => { long.hidden = false; long.textContent = text; const w = long.offsetWidth; long.style.transform = `translate(${clamp(xy[0] - w / 2, 8, Math.max(8, canvas.clientWidth - w - 8))}px, ${xy[1] > 110 ? xy[1] - 84 : xy[1] + 40}px)`; };
  const move = ev => {
    if (!room) return; const xy = at(ev), t = hilly();
    if (!fingers.has(ev.pointerId)) { const got = t && room.pick(xy[0], xy[1], 8); room.hover(got && got.id !== sel ? got.id : ''); canvas.style.cursor = got ? 'grab' : ''; return; }
    fingers.set(ev.pointerId, xy); if (!hand) return;
    if (hand.what === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()]; const [c, d] = hand.was, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l0 = Math.max(12, Math.hypot(c[0] - d[0], c[1] - d[1])), l1 = Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), m = mid(a, b); let twist = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(d[1] - c[1], d[0] - c[0]); twist -= Math.round(twist / 6.2832) * 6.2832; hand.was = [a, b];
      room.pan(mid(c, d), m); room.pinch(m[0], m[1], l1 / l0, l0 > 60 ? twist : 0); return; }
    if (hand.what === 'turning') { room.turn(hand.yaw - (xy[0] - hand.from[0]) * 0.006, hand.pitch + (xy[1] - hand.from[1]) * 0.005); return; }
    if (hand.what === 'pan') { if (!hand.far && Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) < 4) return; hand.far = true; canvas.style.cursor = 'move'; room.pan(hand.last, xy); hand.last = xy; return; }
    if (!t || (!hand.moved && Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) < 3)) return; hand.moved = true; canvas.style.cursor = 'grabbing'; P().dragging = true; room.held(true); const kind = hand.id[0], k = +hand.id.slice(1);
    if (hand.what === 'turn') { const f = room.floor(xy[0], xy[1]), s = item(hand.id); if (f) { const a = (hand.a - Math.atan2(f[1] - s.y, f[0] - s.x)) * 180 / Math.PI, to = kind === 's' ? hand.turn - a : hand.turn + a; run(kind === 's' ? 'tapeAir.speakerTurn' : 'tapeTable.turn', { k, value: (to % 360 + 360) % 360 }, hand.merge); } return; }
    const f = room.floor(xy[0], xy[1], UP(hand.id)); if (!f) return; const to = [f[0] + hand.dx, f[1] + hand.dy], v = room.state.view; if (Math.hypot(to[0] - v.x, to[1] - v.y) > v.d * 8 + 400) return; // (past the brow it would fly off)
    if (hand.what === 'move') { run(kind === 't' ? 'tapeTable.move' : kind === 's' ? 'tapeAir.speakerMove' : 'tapeAir.micMove', { k, x: to[0], y: to[1] }, hand.merge); label(kind === 't' ? lasts() : distances(kind, item(hand.id)), xy); return; }
    run(kind === 'h' ? 'tapeTable.headAt' : 'tapeTable.magnetAt', { k, value: along(t, to, item(hand.id).at) }, hand.merge);
  };
  const let_go = () => { P().dragging = false; long.hidden = true; if (room) room.held(false); paintSoon(); };
  const up = ev => { fingers.delete(ev.pointerId); if (hand && hand.moved) let_go(); hand = null; canvas.style.cursor = ''; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, up);
  canvas.addEventListener('pointerleave', () => room && room.hover(''));
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());
  canvas.addEventListener('dblclick', ev => { const xy = at(ev), got = room && hilly() && room.pick(xy[0], xy[1], 10); if (!room) return; if (got) room.go(got.id); else room.zoom(xy[0], xy[1], ev.shiftKey ? 1 / 2.5 : 2.5); });
  canvas.addEventListener('wheel', ev => { if (!room) return; ev.preventDefault(); const xy = at(ev), by = ev.deltaY * (ev.deltaMode === 1 ? 30 : ev.deltaMode === 2 ? 400 : 1); room.zoom(xy[0], xy[1], Math.exp(-clamp(by * (ev.ctrlKey ? 0.012 : 0.0028), -0.9, 0.9))); }, { passive: false });
  const nudge = () => Math.max(1, Math.round(room.state.view.d / 80)); // (centimetres an arrow moves: more from farther off)
  canvas.addEventListener('keydown', ev => {
    const t = hilly(); if (!t || ev.metaKey || ev.ctrlKey || ev.altKey) return; const l = all(), i = l.indexOf(sel), k = +sel.slice(1), big = ev.shiftKey ? 5 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; let did = true;
    if (!room) did = false;
    else if (ev.key === '+' || ev.key === '=' || ev.key === '-' || ev.key === '_') room.zoom(room.state.w / 2, room.state.h / 2, '+='.includes(ev.key) ? 1.4 : 1 / 1.4);
    else if (ev.key === '0' || ev.key === 'Home') room.all();
    else if (ev.key === 'Enter') goTo();
    else if (ev.key === ',' || ev.key === '.') choose(l[(i + (ev.key === '.' ? 1 : -1) + l.length) % l.length]);
    else if (whole(sel) && d) { if (ev.shiftKey) { const v = room.state.view; room.turn(v.yaw + d[0] * 0.12, v.pitch - d[1] * 0.08); } else room.step(d[0], -d[1]); }
    else if (whole(sel)) did = false;
    else if (d && sel[0] === 'h') run('tapeTable.headAt', { k, value: t.heads[k].at + (d[0] - d[1]) * nudge() * big / A.tapeLength() }, 'key:h' + k);
    else if (d && (sel[0] === 's' || sel[0] === 'm')) { const x = item(sel); run(sel[0] === 's' ? 'tapeAir.speakerMove' : 'tapeAir.micMove', { k, x: x.x + d[0] * nudge() * big, y: x.y + d[1] * nudge() * big }, 'key:' + sel); }
    else if ((ev.key === '[' || ev.key === ']') && sel[0] === 's') run('tapeAir.speakerTurn', { k, value: ((item(sel).turn || 0) + (ev.key === ']' ? 5 : -5) * big + 360) % 360 }, 'key:turn' + sel);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && (sel[0] === 's' || sel[0] === 'm')) { const id = sel; choose('hill'); run(id[0] === 's' ? 'tapeAir.speakerTake' : 'tapeAir.micTake', { k }); }
    else if (d && t.things[k].kind === 'MAGNET') run('tapeTable.magnetAt', { k, value: t.things[k].at + (d[0] - d[1]) * nudge() * big / A.tapeLength() }, 'key:t' + k);
    else if (d) run('tapeTable.move', { k, x: t.things[k].x + d[0] * nudge() * big, y: t.things[k].y + d[1] * nudge() * big }, 'key:t' + k);
    else if ((ev.key === '[' || ev.key === ']') && sel[0] === 't' && isLog(t.things[k])) run('tapeTable.turn', { k, value: ((t.things[k].turn || 0) + (ev.key === ']' ? 5 : -5) * big + 360) % 360 }, 'key:turn' + k);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel[0] === 't') { if (run('tapeTable.take', { k }) !== false) choose('tape'); }
    else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  });

  // ------------------------------------------------------------------ each frame
  const bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; ++i) u[i] = t.charCodeAt(i); return u; }; let asked = false, drawn = 0;
  /** marks of one size on what has grown too small to see, and names for as many as there is room for */
  const kinds = new Map(); let marked = '';
  const mark = () => {
    const list = room.marks(), t = hilly() || preview; if (!list.length && marked === '-') return; marked = list.length ? '' : '-'; const seen = new Set(), taken = canvas.clientWidth < 600 ? [[canvas.clientWidth - 220, 0, canvas.clientWidth, 64]] : [[canvas.clientWidth - 64, 0, canvas.clientWidth, 200]], h0 = t.heads.findIndex(x => x.kind === 'PLAY'), W = canvas.clientWidth;
    for (const m of list) {
      const k = +m.id.slice(1), kind = m.id[0] === 'h' ? t.heads[k].kind : m.id[0] === 's' ? 'SPEAKER' : m.id[0] === 'm' ? 'MIC' : t.things[k].kind, post = kind === 'POST'; let e = kinds.get(m.id); if (!e) { e = h('div', {}, h('i'), h('span')); kinds.set(m.id, e); marks.append(e); } seen.add(m.id);
      let text = !hilly() ? '' : post && m.id !== sel ? '' : name(m.id); if (text && m.id[0] === 'h' && k !== h0 && h0 >= 0 && kind !== 'OFF') { const s = (((t.heads[k].at - t.heads[h0].at) % 1) + 1) % 1 * A.tapeSecs(); text += ' \u00b7 ' + time(s) + ' on'; } const more = m.all.filter(id => id[0] === 'h' ? t.heads[+id.slice(1)].kind !== 'OFF' : id[0] !== 't' || t.things[+id.slice(1)].kind !== 'POST').length - 1; if (text && more > 0) text += ' +' + more;
      let wide = text.length * 7.2 + 14, side = 0; if (text) { const box = s => (s ? [m.x - 12 - wide, m.y - 11, m.x - 12, m.y + 11] : [m.x + 12, m.y - 11, m.x + 12 + wide, m.y + 11]), free = b => b[0] > 2 && b[2] < W - 2 && taken.every(o => b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]) && list.every(o => o === m || o.x < b[0] - 5 || o.x > b[2] + 5 || o.y < b[1] - 3 || o.y > b[3] + 3 ); const fits = () => (free(box(0)) ? 0 : free(box(1)) ? 1 : -1); side = fits(); if (side < 0 && text !== name(m.id)) { text = name(m.id); wide = text.length * 7.2 + 14; side = fits(); } if (side < 0) text = ''; else taken.push(box(side)); }
      const cls = 'k' + kind + (m.id === sel ? ' on' : '') + (post ? ' post' : '') + (side === 1 ? ' left' : ''); if (e.className !== cls) e.className = cls; if (e.lastChild.textContent !== text) e.lastChild.textContent = text; e.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
    }
    for (const [id, e] of kinds) if (!seen.has(id)) { e.remove(); kinds.delete(id); }
  };
  const frame = t => {
    if (!live) return; if (!box.isConnected) { if (page && page.box === box) stop(); return; } wants = root.requestAnimationFrame(frame);
    if (w !== root) { w.S88Host.nextFrame(); A.beat(w.S88Host.now()); }
    if (root.document.hidden) return; if (M.song !== was || key() !== shown) paint();
    const n = now(), quiet = calm && calm.matches; n.rate = M.sampleRate(); n.age = w.performance.now() - (n.when || 0); if (!room) return;
    if (quiet && !hand && t - drawn < 250) return; drawn = t; room.still(quiet); room.now(hilly() ? n : null); if (hilly() && P().dragging) room.table(table());
    if (table() && n.state !== 'EMPTY' && !asked && t - mapAt > 140) { asked = true; mapAt = t; const ask = room.asks(); Promise.resolve(M.call('tableMap', ask[0], ask[1], ask[2])).then(s => { if (live && typeof s === 'string') { const u = bytes(s); if (u.length === ask[0] * 5) room.map(u, ask); } }).catch(() => {}).then(() => { asked = false; }); }
    room.draw(t / 1000); mark();
    const howl = (n.speakers || []).some(v => v > HOWL) && (n.mics || []).some(v => v > HOWL), text = !hilly() || n.state === 'EMPTY' || !n.state ? '' : n.state === 'REC' ? 'Recording ' + Math.round((n.done || 0) * 100) + '%' : n.state === 'ARMED' ? 'Waiting for the bar' : (n.later > 0 ? 'Running on, ' + (n.later >= 1 ? Math.ceil(n.later) + (n.later > 1 ? ' laps' : ' lap') : 'the last of it') + ' to go\u2002' : 'Lap ' + (Math.floor(n.laps || 0) + 1) + '\u2002') + Math.round((n.left ?? 1) * 100) + '% left' + (table().hold ? '\u2002Held' : '') + (howl ? '\u2002Howling' : ''); const all = !hilly() ? '' : lasts() + (text ? '\u2002\u2002' + text : '') + (n.dry ? '\u2002The memory ran out: the rest is blank' : ''); if (facts.textContent !== all) facts.textContent = all;
  };
  page = { el, box, w, paint, room, choose, off() { live = false; document.removeEventListener('keydown', keys, true); root.cancelAnimationFrame(wants); root.cancelAnimationFrame(soon); clearTimeout(said); P().closeMenu(); P().dragging = false; if (room) room.end(); } };
  Object.defineProperty(page, 'sel', { get: () => sel });
  paint(); wants = root.requestAnimationFrame(frame);
}
root.S88TapeMountain = { mount, stop, page: () => page };
})(window);
