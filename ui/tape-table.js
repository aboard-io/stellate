// THE TAPE TABLE's page (docs/TAPE-TABLE.md): the room (ui/tape-room.js) with the hand on it, and under it what is chosen. It
// changes nothing itself: every press and drag runs one of ui/os/app/tape-table.js's commands, one step of undo a drag, so a
// script does the same by name. In the Studio it is a lab (#/open/lab/tape-table), on the DAW page the Tape button.
//   S88TapeTable.mount(element, { close() })     .stop()
// Drag a head along the tape, a post or a log anywhere (the path is the length of the loop), the arrows beside a chosen post, hook, pulley or weight up and down, the ring round a chosen log to turn
// it, the tape itself to pull it along by hand, a marble to put it down or, let go on the move, to roll it; the floor to move over it, with the right button or Alt to turn the view. The wheel or two fingers zoom about where they are.
// Defines window.S88TapeTable. Its look is tape-table.css.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
let M = root.S88, A = root.S88App, C = root.S88C; // (the page's own song, or in the Studio a hidden page's: open() below)
const Path = root.S88TapePath, Time = root.S88TapeTime, P = () => root.S88Plain, K = () => root.S88Controls;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), nice = t => t[0] + t.slice(1).toLowerCase();
let page = null, drags = 0;
const table = () => M.song && M.song.tapeTable, now = () => A.tapeNow() || {};
const isLog = t => !!t && Path.LOGS.includes(t.kind), PLACED = ['MAGNET', 'HAMMER', 'PINCH', 'MARK'], LIFTS = ['POST', 'HOOK', 'PULLEY', 'WEIGHT'];
const NAMES = { SANDPAPER: 'Sandpaper', STONE: S88L10n.t('ui-tape-table-river-stone-notice'), IRON: S88L10n.t('ui-tape-table-rusty-iron-notice'), TIN: S88L10n.t('ui-tape-table-corrugated-tin-notice'), CAM: S88L10n.t('ui-tape-table-lumpy-wheel-notice'), ARM: S88L10n.t('ui-tape-table-sprung-arm-notice'), ROLLER: S88L10n.t('ui-tape-table-sticky-roller-notice') }, called = kind => NAMES[kind] || nice(kind), DOES = { HOLDS: 'Holds it', MARKS: 'Marks it', WEARS: 'Wears it', MOVES: 'Moves it' };
const HEADS = { OFF: 'Off', PLAY: 'Play', RECORD: 'Record', ERASE: 'Erase', LOSS: 'Loss' };
const files = {};
const sheet = href => files[href] || (files[href] = new Promise(ok => { if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); }));

function stop() { if (!page) return; const q = page; page = null; q.off(); }

function mount(el, host = {}) {
  if (page && page.el === el && el.contains(page.box)) { if (page.paint) page.paint(); return page.opened; }
  stop(); sheet('kit/plain.css'); sheet('tape-table.css');
  if (root.S88App && root.S88App.tapeTables) { M = root.S88; A = root.S88App; C = root.S88C; build(el, host, root); if (host.stopPlayback) leaves(); return; }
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
  const h = P().h, line = h('p', { role: 'status', class: 'tt-wait' }, msg('tape-table-getting-the-table-ready')), box = h('div', { class: 'pl tt' }, line), kernel = root.S88Kernel.open({ sound: true }); let w = null, had = '', first = null;
  el.replaceChildren(box); if (host.stopPlayback) host.stopPlayback();
  const bare = s => { const t = s.tapeTable && Object.assign({}, s.tapeTable, { always: 0 }); if (t) delete t.tape; return JSON.stringify([t || 0, s.fx]); };
  const home = async () => {
    if (!w) return; const was = w.S88.song, ran = w.S88App.tapeNow() || {}; if (bare(was) === had && !(ran.state === 'PLAY' && (ran.laps || 0) > 0)) return;
    w.S88App.playing() && w.S88C.exec('transport.stop'); const { song, media } = await w.S88L.songWithMedia(JSON.stringify(was)), map = await root.S88.audioIn(media || []); w.S88L.remapMedia(song, map);
    const O = root.S88Ops, t = song.tapeTable; if (t) t.always = first ? first.always : 0; const ops = [O.set(['tapeTable'], t)]; if (JSON.stringify(song.fx) !== JSON.stringify(root.S88.song.fx)) ops.push(O.set(['fx'], song.fx));
    root.S88Doc.dispatch(ops, { label: S88L10n.t('ui-tape-table-tape-table-label') }); if (host.changed) host.changed(-1); if (host.toast) host.toast(t ? msg('tape-table-the-tape-table-is-in-your') : msg('tape-table-the-tape-table-is-out-of'));
  };
  const me = page = { el, box, off() { home().catch(e => { root.S88Faults.error('the tape was not brought back', e); if (host.toast) host.toast(msg('tape-table-the-tape-could-not-be-brought')); }).then(() => kernel.close()); } };
  me.opened = kernel.ready.then(async got => {
    if (page !== me) return; const { media, ...rest } = await (host.file ? host.file(root.S88.song) : root.S88.song), song = JSON.parse(JSON.stringify(rest)), map = await got.S88.audioIn(media || []); if (page !== me) return;
    got.S88L.remapMedia(song, map); first = song.tapeTable || null; if (first) first = { always: first.always }; if (song.tapeTable) song.tapeTable.always = 1;
    got.S88App.setSong(song, 'TAPE TABLE'); got.S88Doc.clearHistory(); had = bare(got.S88.song); w = got; M = w.S88; A = w.S88App; C = w.S88C;
    build(el, host, w); const inner = page, quit = inner.off; inner.off = () => { quit(); me.off(); };
  }).catch(e => { root.S88Faults.error('the table did not open', e); line.textContent = msg('tape-table-did-not-open', { error: String(e && e.message || e) }); });
}

function build(el, host, w) {
  const { h, icon } = P(), run = (id, args, merge) => { const r = C.exec(id, args || {}, merge ? { merge } : {}); if (r && r.catch) r.catch(e => { say(String(e && e.message || e)); }); paintSoon(); return r; };
  const say = t => { t = t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t; line.textContent = t; clearTimeout(said); said = setTimeout(() => { line.textContent = ''; }, 5000); }; let said = 0;
  const btn = (label, ic, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), title: o.tip, 'aria-label': o.name || (label ? null : o.tip), 'aria-pressed': o.on == null ? null : String(!!o.on), disabled: o.off, 'data-k': o.k, onclick: go }, ic === 'play' || ic === 'stop' ? tri(ic === 'stop') : ic && icon(ic, 18), label && h('span', null, label));
  const tri = on => h('span', { 'aria-hidden': 'true', html: `<svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">${on ? '<rect x="4" y="4" width="12" height="12" rx="2"/>' : '<path d="M5 3l12 7-12 7z"/>'}</svg>` });
  const doc = (id, args) => ({ tip: C.tipOf(id, args), off: !C.when(id, args) });

  if (w !== root) w.S88Host.use({ say });
  const canvas = h('canvas', { class: 'tt-room', tabindex: 0, role: 'application', 'aria-label': msg('tape-table-the-table-comma-and-period-choose') });
  const top = h('div', { class: 'tt-bar' }), facts = h('div', { class: 'tt-facts', 'aria-hidden': 'true' }), ask = h('div', { class: 'tt-ask' }), line = h('p', { class: 'tt-say', role: 'status' });
  const marks = h('div', { class: 'tt-marks', 'aria-hidden': 'true' }), lift = h('button', { type: 'button', class: 'tt-lift', hidden: true, title: msg('tape-table-up-and-down'), 'aria-label': msg('tape-table-drag-up-and-down'), tabindex: -1, html: '<svg width="18" height="26" viewBox="0 0 18 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v20M3.5 8.5L9 3l5.5 5.5M3.5 17.5L9 23l5.5-5.5"/></svg>' }), long = h('div', { class: 'tt-long', hidden: true, 'aria-hidden': 'true' });
  const glass = (label, d, go, k) => h('button', { type: 'button', title: label, 'aria-label': label, 'data-k': k, onclick: go, html: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>` });
  const views = h('div', { class: 'tt-view', role: 'group', 'aria-label': msg('tape-table-view') }, glass(S88L10n.t('ui-tape-table-closer-label'), 'M12 5v14M5 12h14', () => room.zoom(room.state.w / 2, room.state.h / 2, 1.8), 'closer'), glass(S88L10n.t('ui-tape-table-farther-label'), 'M5 12h14', () => room.zoom(room.state.w / 2, room.state.h / 2, 1 / 1.8), 'farther'),
    glass(S88L10n.t('ui-tape-table-show-the-whole-loop-label'), 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', () => room.all(true), 'all'), glass(S88L10n.t('ui-tape-table-go-to-what-is-chosen-label'), 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', () => goTo(), 'goto'));
  const picks = h('div', { class: 'tt-picks', role: 'group', 'aria-label': msg('tape-table-on-the-table') }), panel = h('div', { class: 'tt-panel' });
  const video = root.S88VideoTape.mount({ h, engine:M, table, say, open:host.video });
  const clock = h('div', { class: 'tt-time', role: 'group', 'aria-label': msg('tape-table-time') });
  const box = h('div', { class: 'pl tt' }, P().defs(), top, h('div', { class: 'tt-stage' }, canvas, marks, lift, views, long, facts, ask, line), video.el, clock, picks, panel);
  el.replaceChildren(box);

  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)'), room = root.S88TapeRoom.make(canvas); views.hidden = !room;
  let sel = 'tape', wants = 0, live = true, was = null, shown = '', asking = false;
  const preview = A.tapeBuild(A.tapeTables[0]);

  // ------------------------------------------------------------------ what can be chosen
  const name = id => { const t = table(); if (id === 'tape') return msg('tape-table-tape'); const k = +id.slice(1); if (id[0] === 'h') return msg('tape-table-head-number', { index: k + 1 }); const x = t.things[k]; if (!x) return ''; const same = t.things.filter(q => q.kind === x.kind); return called(x.kind) + (same.length > 1 ? ' ' + (same.indexOf(x) + 1) : ''); };
  const all = () => { const t = table(); return t ? ['tape', ...t.heads.map((_, k) => 'h' + k), ...t.things.map((_, k) => 't' + k)] : []; };
  const goTo = () => { if (!room) return; if (sel === 'tape') room.all(); else room.go([sel]); };
  const choose = id => { sel = id; if (room) room.select(id === 'tape' ? '' : id); paint(); };

  // ------------------------------------------------------------------ the controls
  /** a control for a value command */
  const dial = (id, args, label, o = {}) => {
    const c = C.get(id), v = c.value, r = v ? C.range(id, args) : c.range, get = v ? C.getValue(id, args) : c.get(C.ctx(), args), fmt = v && v.fmt;
    return K().control({ k: o.look || id.split('.')[1], id: id + (args.what ? '.' + args.what : '') + (args.k != null ? '.' + args.k : args.slot != null ? '.' + args.slot : ''), label, value: get, min: o.min ?? r.min, max: o.max ?? r.max, def: o.def ?? r.def, step: o.step || (v && v.step) || r.step || 1, about: C.tipOf(id, args), mid: o.mid, size: o.size, shape: o.shape, icon: o.icon, hue: o.hue,
      format: o.format || fmt || undefined, set: (value, drag) => run(id, { ...args, value: o.put ? o.put(value) : value }, 'tape' + drag), done: () => paintSoon() });
  };
  const choice = (label, id, args, items, is) => P().choice(label, items, is, value => run(id, { ...args, value }));
  const set = (title, ...kids) => h('section', { class: 'tt-set', role: 'group', 'aria-label': title }, h('h4', null, title), h('div', null, kids.filter(Boolean)));
  const time = s => {
    const all = Math.round(s), minutes = Math.floor(all / 60), seconds = all % 60;
    if (s < 59.95) return root.S88Units.seconds(s, { upTo: 1 });
    return seconds ? msg('tape-table-minutes-seconds', { minutes, seconds }) : msg('tape-table-minutes', { minutes });
  };
  const metres = cm => { const m = cm / 100; return msg('unit-m', { value: root.S88Units.number(m, { places: m < 10 ? 2 : m < 100 ? 1 : 0 }) }); };
  /** how long the loop is, as tape and as time: what the path says, and in BARS what it is rounded to */
  const lasts = () => { const t = table(); return metres(A.tapeLength()) + '\u2002' + (t.lock === 'FREE' ? time(A.tapeSecs()) : Time.say(A.tapeSteps()) + '\u2002' + time(A.tapeSecs())); };
  const how = x => (A.tapeSteps() ? Time.say(x.steps) : time(x.secs)), before = id => A.tapeSections([id]).find(x => x.b === id && x.a !== id);
  /** the lengths a stretch may be made */
  const lengths = (at_, a, b) => { const x = A.tapeSections([a, b]).find(q => q.a === a && q.b === b), n = A.tapeSteps(), of = table(), part = x ? x.steps : Time.gap(Time.item(of, a).at, Time.item(of, b).at, n), kept = C.get('tapeTable.section').get(C.ctx(), { from: a, to: b }), go = value => run('tapeTable.section', { from: a, to: b, value }), g = of.grid || 4, near = Math.max(g, Time.near(part, g)), beat = kept || near;
    if (!n) { P().menu(at_, [{ head: msg('tape-table-from-to', { from: name(a), to: name(b) }) }, { label: msg('tape-table-keep-it-in-beats-go-by'), go: () => run('tapeTable.lock', { value: 'BARS' }) }], { label: msg('tape-table-how-long') }); return; }
    P().menu(at_, [{ head: msg('tape-table-from-to', { from: name(a), to: name(b) }) }, ...(Math.abs(part - near) > 0.01 && near < n ? [{ label: Time.say(near), note: 'the nearest', go: () => go(near) }] : []), { label: msg('tape-table-a-beat-more'), off: beat + 4 >= n, note: Time.say(beat + 4), go: () => go(beat + 4) }, { label: msg('tape-table-a-beat-less'), off: beat - 4 <= 0, note: beat > 4 ? Time.say(beat - 4) : '', go: () => go(beat - 4) }, '-', ...Time.LENGTHS.filter(l => l[1] < n).map(([label, v]) => ({ label, note: time(v / n * A.tapeSecs()), on: Math.abs(kept - v) < 1e-3, go: () => go(v) })), '-', { label: msg('tape-table-let-it-go'), note: 'it stays by its post', off: !kept, go: () => go(0) }], { label: msg('tape-table-how-long') }); };
  /** what is chosen, as so long after another */
  const timing = id => { const t = table(), x = Time.item(t, id); if (!A.tapeSteps() || !x || Path.free(x) || x.off) return null; const from = x.after && Time.item(t, x.after) ? x.after : (before(id) || {}).a; if (!from) return null;
    const part = Time.gap(Time.item(t, from).at, x.at, A.tapeSteps()), kept = x.after === from ? (x.gap < 0 ? x.gap + A.tapeSteps() : x.gap) : 0, off = kept && Math.abs(part - kept) > 0.01;
    return set(S88L10n.t('ui-tape-table-in-time-notice'), h('label', { class: 'tt-lab' }, msg('tape-table-after'), btn(name(from), 'down', ev => P().menu(ev.currentTarget, Time.stops(t, all().filter(q => q !== 'tape' && !(t.things[+q.slice(1)]?.kind === 'POST' && q[0] === 't'))).filter(q => q !== id).map(q => ({ label: name(q), on: q === from, go: () => run('tapeTable.section', { from: q, to: id, value: Math.max(t.grid || 1, Time.near(Time.gap(Time.item(t, q).at, x.at, A.tapeSteps()), t.grid || 1)) }) })), { label: msg('tape-table-after-what') }), { k: 'after', name: 'After', tip: msg('tape-table-what-it-is-counted-from') })),
      h('label', { class: 'tt-lab' }, msg('tape-table-by'), btn(Time.say(kept || part), 'down', ev => lengths(ev.currentTarget, from, id), { k: 'gap', on: !!kept, name: 'How long', tip: C.tipOf('tapeTable.section') })), h('span', { class: 'tt-note' + (off ? ' bad' : '') }, off ? msg('tape-table-does-not-fit', { length: Time.say(part) }) : kept ? msg('tape-table-kept-whatever-moves') : msg('tape-table-not-kept'))); };
  /** a tap, a turn or a swing: by the song, or by its own seconds */
  const often = (k, x, label = 'Every') => { const c = C.get('tapeTable.every'), a = { k }, opts = c.opts(C.ctx(), a), is = opts.find(o => Math.abs(o.value - (x.every || 0)) < 1e-3), say_ = l => nice(l).replace(/^By seconds$/, 'Own time'); return h('label', { class: 'tt-lab' }, label, btn(is ? say_(is.label) : Time.say(x.every), 'down', ev => P().menu(ev.currentTarget, opts.map(o => ({ label: say_(o.label), on: o === is, go: () => run('tapeTable.every', { k, value: o.value }) })), { label: msg('tape-table-how-often') }), { k: 'every', on: x.every > 0, name: 'How often', tip: C.tipOf('tapeTable.every') })); };
  const place = v => { const cm = v * A.tapeLength(); return cm < 100 ? Math.round(cm) + ' cm' : metres(cm); };
  /** the table itself, for what rolls on it */
  const floor = () => set('Table', dial('tapeTable.tilt', {}, S88L10n.t('ui-tape-table-tape-table-tilt-label'), { max: 6, icon: 'y', hue: 'space' }), !(table().rocks > 0) && dial('tapeTable.rock', {}, S88L10n.t('ui-tape-table-tape-table-rock-label'), { max: 30, look: 'time', icon: 'clock', hue: 'time' }), h('label', { class: 'tt-lab' }, msg('tape-table-rocks-every'), btn(table().rocks > 0 ? Time.say(table().rocks) : msg('tape-table-own-time'), 'down', ev => P().menu(ev.currentTarget, C.get('tapeTable.rocks').opts(C.ctx(), {}).map(o => ({ label: o.value ? nice(o.label) : msg('tape-table-own-time'), on: Math.abs(o.value - (table().rocks || 0)) < 1e-3, go: () => run('tapeTable.rocks', { value: o.value }) })), { label: msg('tape-table-how-often') }), { k: 'rocks', on: table().rocks > 0, tip: C.tipOf('tapeTable.rocks') })), dial('tapeTable.lean', {}, S88L10n.t('ui-tape-table-tape-table-lean-label'), { look: 'time', icon: 'dial' }), dial('tapeTable.dish', {}, S88L10n.t('ui-tape-table-tape-table-dish-label'), { look: 'wide', icon: 'wide' }));
  /** a marble sent off without a hand on it: each time another way */
  const fling = k => { const n = (table().flicks || []).length, w = 0.9 + n * 2.4; return run('tapeTable.flick', { k, vx: Math.cos(w) * 85, vy: Math.sin(w) * 85 }); };
  /** what can be wrong with a head: its name, its dial, and what it starts as */
  const BIASED = ['bias', 'dc', 'unsteady', 'drive'], kept = { k: -1, has: new Set() }, FAULTS = {
    bias: ['Bias', { size: 'big', icon: 'drive', hue: 'level' }, 1], drive: ['Drive', { icon: 'drive', hue: 'grit', format: v => '+' + Math.round(v) + ' dB' }, 8], dc: ['Constant', { icon: 'dial' }, 0.5], unsteady: ['Unsteady', { icon: 'dots', hue: 'move' }, 0.5],
    worn: ['Worn', { icon: 'grit', hue: 'grit' }, 0.5], dirt: ['Dirt', { icon: 'dots', hue: 'grit' }, 0.4], cakes: ['Cakes up', { icon: 'dots', hue: 'grit' }, 0.5], tilt: [S88L10n.t('ui-tape-table-out-of-line-tip'), { mid: true, def: 0, icon: 'dial', hue: 'space', format: v => Math.round(v * 100) / 100 + '\u00b0' }, 0.4], magnet: ['Magnetised', { icon: 'touch' }, 0.5], loose: ['Loose', { icon: 'dial', hue: 'move' }, 0.5], crack: ['Cracked', { icon: 'grit', hue: 'grit' }, 0.5],
    left: [S88L10n.t('ui-tape-table-left-side-tip'), { icon: 'sides', hue: 'level' }, 0], right: [S88L10n.t('ui-tape-table-right-side-tip'), { icon: 'sides', hue: 'level' }, 0], hum: ['Hum', { icon: 'dots', hue: 'grit' }, 0.4], cross: [S88L10n.t('ui-tape-table-leaks-across-tip'), { icon: 'sides' }, 0.5] };
  const panels = {
    tape() {
      const t = table(), free = t.lock === 'FREE', rec = t.heads.some(x => x.kind === 'RECORD'), tracks = M.song.tracks, fx = M.song.fx || [];
      const from = btn(t.from === -1 ? msg('tape-table-the-song') : t.from === -2 ? msg('tape-table-nothing') : (tracks[t.from] || {}).name || msg('tape-table-track', { index: t.from + 1 }), 'down', ev => P().menu(ev.currentTarget, [{ head: msg('tape-table-records') }, { label: msg('tape-table-the-song'), on: t.from === -1, go: () => run('tapeTable.from', { value: -1 }) }, ...tracks.map((x, i) => ({ label: x.name || msg('tape-table-track', { index: i + 1 }), on: t.from === i, go: () => run('tapeTable.from', { value: i }) })), { label: msg('tape-table-nothing'), on: t.from === -2, go: () => run('tapeTable.from', { value: -2 }) }], { label: msg('tape-table-what-it-records') }), { k: 'from', name: 'What it records', tip: C.tipOf('tapeTable.from') });
      return [
        set('Loop', h('label', { class: 'tt-lab' }, msg('tape-table-records'), from), free ? dial('tapeTable.secs', {}, S88L10n.t('ui-tape-table-tape-table-secs-label'), { min: 5, max: Math.max(120, Math.min(3600, A.tapeSecs() * 2)), look: 'time', icon: 'clock', format: time }) : dial('tapeTable.bars', {}, S88L10n.t('ui-tape-table-tape-table-bars-label'), { min: 0.25, max: Math.max(32, t.bars * 2), step: 0.25, shape: 'cog', format: v => Math.round(v * 100) / 100, icon: 'loop' }), btn(msg('tape-table-more-tape'), 'plus', longer, { ...doc('tapeTable.more', { value: 10 }), k: 'more-tape' }), dial('tapeTable.cut', {}, S88L10n.t('ui-tape-table-tape-table-cut-label'), { look: 'time', icon: 'sides' }), h('span', { class: 'tt-note' }, (free ? msg('tape-table-length-free', { length: metres(A.tapeLength()), time: time(A.tapeSecs()) }) : msg('tape-table-length-song', { length: metres(A.tapeLength()), time: time(A.tapeSecs()), speed: root.S88Units.number(A.tapeSpeed(), { upTo: 1 }) })))),
        set('Sound', dial('tapeTable.level', {}, S88L10n.t('ui-tape-table-tape-table-level-label'), { size: 'big' }), dial('tapeTable.hiss', {}, S88L10n.t('ui-tape-table-tape-table-hiss-label'), { look: 'grit', hue: 'grit', icon: 'dots' }), (free || !t.tape) && dial('tapeTable.speed', {}, S88L10n.t('ui-tape-table-tape-table-speed-label'), { min: 4.75, max: 38.1, look: 'speed', format: v => (Math.round(v * 10) / 10) + '' }), rec && dial('tapeTable.feed', {}, S88L10n.t('ui-tape-table-tape-table-feed-label')), rec && dial('tapeTable.keep', {}, S88L10n.t('ui-tape-table-tape-table-keep-label'), { icon: 'copies', hue: 'move' })),
        ...(t.things.some(Path.free) ? [floor()] : []),
        set('Room', dial('tapeTable.light', {}, S88L10n.t('ui-tape-table-tape-table-light-label'), { look: 'level', icon: 'dial', hue: 'time' })),
        set('Effects', ...[0, 1, 2].filter(k => fx[k] && fx[k].type !== 'OFF').map(slot => dial('tapeTable.send', { slot }, nice(fx[slot].type), { look: 'sends', shape: 'cap' })), !fx.some(f => f && f.type !== 'OFF') && h('span', { class: 'tt-note' }, msg('tape-table-the-song-has-no-effects-on'))),
      ];
    },
    head(k) {
      const x = table().heads[k], a = { k };
      const about = { OFF: S88L10n.t('ui-tape-table-lifted-off-the-tape-notice'), PLAY: S88L10n.t('ui-tape-table-hears-the-tape-as-it-is-notice'), RECORD: S88L10n.t('ui-tape-table-writes-on-the-tape-what-the-notice'), ERASE: S88L10n.t('ui-tape-table-wipes-the-tape-as-it-passes-notice'), LOSS: S88L10n.t('ui-tape-table-plays-only-what-was-lost-since-notice') }[x.kind];
      const H = w.S88TapeHeads || root.S88TapeHeads, is = { ...H.GOOD, ...x.set }, writes = x.kind === 'RECORD' || x.kind === 'ERASE', could = Object.keys(FAULTS).filter(q => (writes ? !['cakes', 'hum', 'cross', 'magnet'].includes(q) : !BIASED.includes(q)) && !(x.kind === 'ERASE' && ['tilt', 'unsteady'].includes(q)));
      const shows = could.filter(q => is[q] !== H.GOOD[q] || (kept.k === k && kept.has.has(q)) || (writes && q === 'bias')); if (kept.k !== k) { kept.k = k; kept.has = new Set(); } shows.forEach(q => kept.has.add(q)); // (one turned back to nothing stays while this head is chosen)
      const states = H.PRESETS[x.kind] || {}, state = A.tapeHeadState(x), called2 = n => n[0] + n.slice(1).toLowerCase().replace('dc', 'DC'), caked = (now().works || []).slice(k * 4, k * 4 + 2);
      const wrong = (x.kind === 'PLAY' || writes) && set(writes ? S88L10n.t('ui-tape-table-bias-and-condition-reason') : 'Condition', h('label', { class: 'tt-lab' }, writes ? msg('tape-table-set-up') : msg('tape-table-it-is'), btn(state ? called2(state) : msg('tape-table-by-hand'), 'down', ev => P().menu(ev.currentTarget, Object.keys(states).map(n => ({ label: called2(n), on: n === state, go: () => { kept.has.clear(); run('tapeTable.headState', { k, value: n }); } })), { label: msg('tape-table-condition') }), { k: 'state', name: 'Condition', tip: C.tipOf('tapeTable.headState') })),
        ...shows.map(q => { const [label, o] = FAULTS[q]; return dial('tapeTable.headSet', { k, what: q }, label, { look: 'drive', ...o, format: o.format || (v => Math.round(v * 100) + '%') }); }),
        shows.length < could.length && btn(msg('tape-table-fault'), 'plus', ev => P().menu(ev.currentTarget, could.filter(q => !shows.includes(q)).map(q => ({ label: FAULTS[q][0], go: () => run('tapeTable.headSet', { k, what: q, value: FAULTS[q][2] }) })), { label: msg('tape-table-something-wrong-with-it') }), { k: 'fault', name: 'Something wrong with it', tip: msg('tape-table-something-wrong-with-it') }),
        ((is.dirt > 0) || caked.some(v => v > 0.5)) && btn(msg('tape-table-clean'), 'clear', () => run('tapeTable.clean', { k }), { tip: C.tipOf('tapeTable.clean'), k: 'clean' }));
      return [set(name('h' + k), h('div', { class: 'tt-wide' }, choice(msg('tape-table-head'), 'tapeTable.headKind', a, Object.entries(HEADS), x.kind), h('p', { class: 'tt-note' }, about)), dial('tapeTable.headLevel', a, S88L10n.t('ui-tape-table-tape-table-head-level-label'), { size: 'big', look: 'level' }), (x.kind === 'PLAY' || x.kind === 'LOSS') && dial('tapeTable.headPan', a, S88L10n.t('ui-tape-table-tape-table-head-pan-label'), { mid: true, look: 'pan', def: 0 }),
        dial('tapeTable.headAt', a, S88L10n.t('ui-tape-table-tape-table-head-at-label'), { look: 'time', icon: 'x', format: place })), timing('h' + k), wrong].filter(Boolean);
    },
    thing(k) {
      const high = q => ({ min: q.kind === 'POST' ? 5.3 : 20, max: q.kind === 'POST' ? 120 : 225, size: 'big', look: 'wide', icon: 'y', hue: 'space', format: v => (v < 99.5 ? Math.round(v * 10) / 10 + ' cm' : metres(v)) });
      const t = table(), x = t.things[k], a = { k }, away = btn(msg('tape-table-take-away'), 'close', () => { const id = sel; if (run('tapeTable.take', a) !== false && sel === id) choose('tape'); }, { ...doc('tapeTable.take', a), cls: 'pl-q', k: 'take' });
      if (x.kind === 'MAGNET') return [set('Magnet', dial('tapeTable.strength', a, S88L10n.t('ui-tape-table-tape-table-strength-label'), { size: 'big', look: 'level', icon: 'drive', hue: 'grit' }), dial('tapeTable.dist', a, S88L10n.t('ui-tape-table-tape-table-dist-label'), { min: 0.5, icon: 'y', hue: 'space' }), !(x.every > 0) && dial('tapeTable.period', a, S88L10n.t('ui-tape-table-tape-table-period-label'), { min: 0.5, max: 30, icon: 'clock', hue: 'time' }), often(k, x, S88L10n.t('ui-tape-table-swings-every-notice')), dial('tapeTable.swing', a, S88L10n.t('ui-tape-table-tape-table-swing-label'), { look: 'wide', icon: 'wide' }), dial('tapeTable.place', a, S88L10n.t('ui-tape-table-tape-table-place-label'), { look: 'time', icon: 'x', format: place }), away)];
      if (x.kind === 'POST' || x.kind === 'HOOK' || x.kind === 'PULLEY') return [set(name('t' + k), dial('tapeTable.height', a, S88L10n.t('ui-tape-table-tape-table-height-label'), high(x)), x.kind !== 'HOOK' && dial('tapeTable.size', a, S88L10n.t('ui-tape-table-tape-table-size-label'), { icon: 'wide', hue: 'space' }), away)];
      if (x.kind === 'WEIGHT') return [set(name('t' + k), dial('tapeTable.press', a, S88L10n.t('ui-tape-table-tape-table-press-label'), { size: 'big', look: 'drive', icon: 'touch' }), dial('tapeTable.height', a, S88L10n.t('ui-tape-table-tape-table-height-label'), { ...high(x), size: undefined }), away)];
      const push = (label, o = {}) => dial('tapeTable.press', a, label, { size: 'big', look: 'drive', icon: 'touch', ...o }), size = () => dial('tapeTable.size', a, S88L10n.t('ui-tape-table-tape-table-size-label'), { icon: 'wide', hue: 'space' }), at = () => dial('tapeTable.place', a, S88L10n.t('ui-tape-table-tape-table-place-label'), { look: 'time', icon: 'x', format: place });
      if (x.kind === 'MARBLE') return [set(name('t' + k), push(S88L10n.t('ui-tape-table-weight-label')), size(), btn(msg('tape-table-flick'), 'fwd', () => fling(k), { tip: C.tipOf('tapeTable.flick'), k: 'flick' }), away), floor()];
      if (x.kind === 'CAM') return [set(name('t' + k), push(S88L10n.t('ui-tape-table-lump-label')), !(x.every > 0) && dial('tapeTable.spin', a, S88L10n.t('ui-tape-table-tape-table-spin-label'), { min: 0, max: 60, def: 22, look: 'speed', icon: 'loop' }), often(k, x, S88L10n.t('ui-tape-table-strikes-every-notice')), size(), away)];
      if (x.kind === 'ARM') return [set(name('t' + k), push(S88L10n.t('ui-tape-table-slack-spring-label')), size(), away)];
      if (x.kind === 'ROLLER') return [set(name('t' + k), push(S88L10n.t('ui-tape-table-stick-label')), size(), away)];
      if (x.kind === 'HAMMER' || x.kind === 'PINCH') return [set(name('t' + k), push(x.kind === 'HAMMER' ? S88L10n.t('ui-tape-table-force-label') : S88L10n.t('ui-tape-table-bunch-label')), often(k, x), !(x.every > 0) && dial('tapeTable.period', a, S88L10n.t('ui-tape-table-tape-table-period-label-2'), { min: 0.2, max: 30, icon: 'clock', hue: 'time' }), at(), away)];
      if (x.kind === 'MARK') return [set(name('t' + k), at(), away)];
      const made = btn(called(x.kind), 'down', ev => P().menu(ev.currentTarget, Path.LOGS.map(kind => ({ label: called(kind), on: kind === x.kind, go: () => run('tapeTable.material', { k, value: kind }) })), { label: msg('tape-table-made-of') }), { k: 'material', name: 'Made of', tip: C.tipOf('tapeTable.material') });
      return [set(name('t' + k), h('label', { class: 'tt-lab' }, msg('tape-table-made-of'), made), push(S88L10n.t('ui-tape-table-press-label-2')), dial('tapeTable.rough', a, x.kind === 'STONE' ? S88L10n.t('ui-tape-table-tape-table-rough-label') : S88L10n.t('ui-tape-table-tape-table-rough-label-2'), { look: 'grit', icon: 'grit', hue: 'grit' }), !(x.every > 0) && dial('tapeTable.spin', a, S88L10n.t('ui-tape-table-tape-table-spin-label'), { min: -10, max: 10, mid: true, def: 0, look: 'speed', icon: 'loop' }), often(k, x, S88L10n.t('ui-tape-table-turns-every-notice')), dial('tapeTable.turn', a, S88L10n.t('ui-tape-table-tape-table-turn-label'), { look: 'time', icon: 'dial' }), size(), away)];
    },
  };
  const tables = ev => P().menu(ev.currentTarget, [{ head: msg('tape-table-starting-tables') }, ...A.tapeTables.map(t => ({ label: t.name, on: table() && table().name === t.id, go: () => { sel = 'tape'; run('tapeTable.use', { value: t.id }); choose('tape'); if (room) room.all(true); say(t.about); } }))], { label: msg('tape-table-starting-tables') });
  const sounds = ev => { const D = root.S88DroneVoices, drone = at => P().menu(at, [{ head: msg('tape-table-drone-lab') }, ...(D ? D.PRESETS.map(p => ({ label: p.name, go: () => run('tapeTable.drone', { value: p.id }) })) : [])], { label: msg('tape-table-a-drone') }), at = ev.currentTarget;
    P().menu(at, [{ head: msg('tape-table-a-held-chord') }, ...A.tapeChords.map(c => ({ label: nice(c.name), go: () => run('tapeTable.chord', { value: c.id }) })), '-', { label: msg('tape-table-a-drone-from-the-drone-lab'), go: () => drone(at) }], { label: msg('tape-table-a-sound-for-the-tape') }); };
  const longer = ev => P().menu(ev.currentTarget, [{ head: msg('tape-table-folds-back-and-forth') }, ...[10, 50, 150, 340].map(m => ({ label: msg('tape-table-metres-more', { metres: m }), note: time(m * 100 / table().speed), go: () => { run('tapeTable.more', { value: m }); if (room) room.all(); } })), { head: msg('tape-table-one-long-run') }, ...[10, 50, 150].map(m => ({ label: msg('tape-table-metres-out-and-back', { metres: m }), note: time(m * 100 / table().speed), go: () => { run('tapeTable.more', { value: m, folds: 1 }); if (room) room.all(); } }))], { label: msg('tape-table-more-tape') });
  const ahead = ev => { if ((now().later || 0) > 0) { run('tapeTable.later'); return; } P().menu(ev.currentTarget, [{ head: msg('tape-table-let-laps-go-by-unheard') }, ...[1, 5, 20, 100].map(v => ({ label: v === 1 ? msg('tape-table-laps', { count: 1 }) : msg('tape-table-laps', { count: v }), note: time(v * A.tapeSecs()), go: () => run('tapeTable.later', { value: v }) }))], { label: msg('tape-table-run-on') }); };
  const more = ev => P().menu(ev.currentTarget, [{ label: msg('tape-table-erase'), note: S88L10n.t('ui-tape-table-start-again-brings-it-back-notice'), off: !C.when('tapeTable.erase'), go: () => run('tapeTable.erase') }, { label: msg('tape-table-take-the-tape-off'), off: !C.when('tapeTable.clear'), go: () => run('tapeTable.clear') }, { label: msg('tape-table-turn-when-the-song-is-stopped'), on: !!table().always, go: () => { page.told = true; run('tapeTable.always'); } }, '-', { label: msg('tape-table-put-the-table-away'), bad: true, go: () => { run('tapeTable.remove'); choose('tape'); } }], { label: msg('app-more') });

  // ------------------------------------------------------------------ painted from the song
  let soon = 0; const paintSoon = () => { if (!soon) soon = root.requestAnimationFrame(() => { soon = 0; paint(); }); };
  function paint() {
    if (!live) return; if (P().dragging) return;
    const t = table(), n = now(), st = n.state || 'EMPTY', ids = all(); if (t && !ids.includes(sel)) sel = 'tape'; const held = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const mine = t && A.tapeTables.find(x => x.id === t.name), rec = st === 'ARMED' || st === 'REC', on = st === 'PLAY';
    top.replaceChildren(...(t ? [btn(A.playing() ? msg('app-stop') : msg('app-play'), A.playing() ? 'stop' : 'play', () => run('transport.play'), { tip: A.playing() ? msg('tape-table-stop-the-song') : msg('tape-table-play-the-song'), on: A.playing(), k: 'playSong' }), btn(mine ? mine.name : msg('tape-table-table'), 'down', tables, { k: 'tables', name: 'Starting tables', tip: msg('tape-table-the-starting-tables') }),
      btn(rec ? (st === 'ARMED' ? S88L10n.t('ui-tape-table-waiting-for-the-bar-label') : S88L10n.t('ui-tape-table-recording-label')) : msg('tape-table-record'), null, () => run('tapeTable.record'), { ...doc('tapeTable.record'), cls: 'tt-rec', on: rec, k: 'record' }), btn(msg('tape-table-add-a-sound'), 'plus', sounds, { k: 'sounds', off: !C.when('tapeTable.chord', {}), tip: C.when('tapeTable.chord', {}) ? msg('tape-table-record-a-chord-or-a-drone') : C.whyNot('tapeTable.chord', {}) }),
      h('span', { class: 'tt-gap' }), btn(t.run ? msg('tape-table-turning') : msg('tape-table-stopped'), 'loop', () => run('tapeTable.run'), { ...doc('tapeTable.run'), on: !!t.run, k: 'run' }), btn(msg('tape-table-backwards'), 'undo', () => run('tapeTable.back'), { ...doc('tapeTable.back'), on: !!t.back, k: 'back' }), btn(msg('tape-table-overdub'), null, () => run('tapeTable.dub'), { ...doc('tapeTable.dub'), on: !!n.dub, k: 'dub' }), btn(msg('tape-table-hold'), null, () => run('tapeTable.hold'), { ...doc('tapeTable.hold'), on: !!t.hold, k: 'hold' }),
      btn(n.later > 0 ? msg('tape-table-running-on') : msg('tape-table-run-on'), 'fwd', ahead, { ...doc('tapeTable.later'), on: n.later > 0, k: 'later' }), btn(msg('tape-table-start-again'), 'undo', () => run('tapeTable.again'), { ...doc('tapeTable.again'), k: 'again' }), btn('', 'more', more, { k: 'more', tip: msg('app-more') })] : [h('span', { class: 'tt-gap' })]), host.close ? btn(msg('app-close'), 'close', host.close, { k: 'close', cls: 'pl-q' }) : '');
    top.prepend(btn(msg('tape-table-videotape'), null, () => { video.el.hidden = !video.el.hidden; paintSoon(); }, { k:'videotape', on:!video.el.hidden }));
    if (room) { room.table(t || preview); room.select(t && sel !== 'tape' ? sel : ''); }
    marked = '';
    asking = !!room && (!t || (!on && !rec));
    ask.replaceChildren(...(room ? [] : [h('p', null, msg('tape-table-the-picture-needs-webgl-2-everything'))]), ...(!t ? [h('h3', null, msg('tape-table-tape-table')), h('p', null, msg('tape-table-a-loop-of-tape-runs-over')), h('div', { class: 'tt-cards' }, A.tapeTables.map(x => h('button', { type: 'button', class: 'tt-card', 'data-k': 'use.' + x.id, onclick: () => { run('tapeTable.use', { value: x.id }); choose('tape'); if (room) room.all(true); } }, h('b', null, x.name), h('span', null, x.about))))]
      : !on && !rec ? [h('p', null, msg('tape-table-nothing-on-the-tape-yet')), h('div', { class: 'tt-first' }, C.when('tapeTable.chord', {}) && btn(mine && mine.sound === 'WALK' ? msg('tape-table-record-a-slow-walk-of-chords') : msg('tape-table-record-a-chord'), 'plus', () => run('tapeTable.chord', { value: mine && mine.sound || 'PAD' }), { k: 'chord', tip: C.tipOf('tapeTable.chord') }), btn(msg('tape-table-record-the-song'), null, () => run('tapeTable.record'), { k: 'record1', cls: 'tt-rec', tip: C.tipOf('tapeTable.record') }))] : []).filter(Boolean));
    ask.hidden = room ? !asking : false; views.hidden = !room || !t; if (room) { const small = canvas.clientWidth < 600; room.pads(small ? 16 : 40, small ? 66 : 20, small ? 16 : 70, asking && t ? (small ? 170 : 110) : 40); } box.classList.toggle('bare', !t);
    const posts = ids.filter(id => id[0] === 't' && id !== 'tape' && t.things[+id.slice(1)].kind === 'POST'), many = posts.length > 6;
    picks.replaceChildren(...(t ? [...ids.filter(id => !many || id === sel || !posts.includes(id)).map(id => h('button', { type: 'button', class: 'tt-pick' + (id[0] === 'h' ? ' k' + t.heads[+id[1]].kind : ''), 'aria-pressed': String(id === sel), 'data-k': 'pick.' + id, onclick: () => choose(id), ondblclick: goTo }, name(id))), many && btn(msg('tape-table-posts-count', { count: posts.length }), 'down', ev => P().menu(ev.currentTarget, posts.map(id => ({ label: name(id), on: id === sel, go: () => { choose(id); goTo(); } })), { label: msg('tape-table-posts') }), { k: 'posts', cls: 'tt-add' }), btn(msg('app-add'), 'plus', ev => P().menu(ev.currentTarget, A.tapeKinds.does.flatMap(([does, kinds]) => [{ head: DOES[does] }, ...kinds.map(kind => ({ label: called(kind), go: () => { const k = table().things.length; if (run('tapeTable.add', { kind }) !== false && table().things.length > k) choose('t' + k); } }))]), { label: msg('tape-table-add-to-the-table') }), { ...doc('tapeTable.add', { kind: 'POST' }), k: 'add', cls: 'tt-add' })].filter(Boolean) : []));
    panel.replaceChildren(...(t ? sel === 'tape' ? panels.tape() : sel[0] === 'h' ? panels.head(+sel.slice(1)) : [...panels.thing(+sel.slice(1)), timing(sel)].filter(Boolean) : []));
    rule();
    if (held) { const e = [...box.querySelectorAll('[data-k]')].find(q => q.dataset.k === held); if (e && e !== document.activeElement) e.focus({ preventScroll: true }); }
    was = M.song; shown = key();
  }
  // ------------------------------------------------------------------ the loop as a length of time, from the first head round to it again
  /** @type {{text: string, kept: boolean, a: number, part: number}[]} */ let spans = [];
  /** a stretch with no room for its length on it has it in its title */
  const wordy = () => { for (const e of clock.querySelectorAll('.tt-span span')) e.hidden = e.parentNode.clientWidth < e.textContent.length * 7.4 + 28; };
  if (root.ResizeObserver) new root.ResizeObserver(wordy).observe(clock);
  const rule = () => {
    const t = table(); clock.hidden = !t; if (!t) return; const n = A.tapeSteps(), l = A.tapeSections(sel === 'tape' ? [] : [sel]), h0 = l.findIndex(x => x.a[0] === 'h'), first = l.length ? l[Math.max(0, h0)].at : 0, from = x => { const d = x - first; return d - Math.floor(d); };
    const parts = l.length > 1 ? l.flatMap(x => { const a = from(x.at), b = a + x.part; return b > 1 + 1e-9 ? [{ x, a, b: 1, big: 1 - a >= b - 1 }, { x, a: 0, b: b - 1, big: b - 1 > 1 - a }] : [{ x, a, b, big: true }]; }) : [];
    const lane = h('div', { class: 'tt-lane' + (n ? '' : ' free') }, ...parts.map(({ x, a, b, big }) => h('button', { type: 'button', class: 'tt-span' + (x.kept ? ' kept' : '') + (Math.abs(x.off) > 0.01 ? ' bad' : '') + ([x.a, x.b].includes(sel) ? ' on' : ''), style: `left:${a * 100}%;width:${(b - a) * 100}%`, 'data-k': 'span.' + x.a + '.' + x.b + (big ? '' : '+'), tabindex: big ? 0 : -1, title: (Math.abs(x.off) > 0.01 ? msg('tape-table-stretch-off', { from: name(x.a), to: name(x.b), length: how(x), kept: Time.say(x.kept) }) : x.kept ? msg('tape-table-stretch-kept', { from: name(x.a), to: name(x.b), length: how(x) }) : msg('tape-table-stretch', { from: name(x.a), to: name(x.b), length: how(x) })), 'aria-label': (x.kept ? msg('tape-table-stretch-kept-say', { from: name(x.a), to: name(x.b), length: how(x) }) : msg('tape-table-stretch-say', { from: name(x.a), to: name(x.b), length: how(x) })), onclick: ev => lengths(ev.currentTarget, x.a, x.b) }, big ? h('span', null, how(x)) : '')),
      ...l.map(x => h('button', { type: 'button', class: 'tt-stop k' + Time.item(t, x.a).kind + (x.a === sel ? ' on' : ''), style: `left:${from(x.at) * 100}%`, 'data-k': 'stop.' + x.a, title: name(x.a), 'aria-label': name(x.a), onclick: () => choose(x.a) }, x.a[0] === 'h' ? String(+x.a.slice(1) + 1) : '')));
    if (n) { const beats = n / 4; lane.style.setProperty('--beat', beats <= 64 ? 100 / beats + '%' : '100%'); lane.style.setProperty('--bar', beats <= 1024 ? 400 / beats + '%' : '100%'); lane.classList.toggle('beats', beats <= 64); }
    const loops = ev => P().menu(ev.currentTarget, n ? [{ head: msg('tape-table-the-whole-loop') }, ...[3, 4, 5, 7, 8, 12, 13, 16, 32, 64, 128].map(b => ({ label: Time.say(b * 4), on: b * 4 === n, note: time(b * 60 / M.song.bpm), go: () => { run('tapeTable.bars', { value: b / 4 }); if (room) room.all(); } })), '-', { label: msg('tape-table-a-beat-more'), go: () => run('tapeTable.bars', { value: (n + 4) / 16 }) }, { label: msg('tape-table-a-beat-less'), off: n <= 4, go: () => run('tapeTable.bars', { value: (n - 4) / 16 }) }, { label: msg('tape-table-whole-bars'), off: !C.when('tapeTable.even', {}), go: () => run('tapeTable.even') }] : [{ head: msg('tape-table-the-whole-loop') }, ...[5, 10, 30, 60, 300].map(v => ({ label: time(v), go: () => { run('tapeTable.secs', { value: v }); if (room) room.all(); } }))], { label: msg('tape-table-how-long-the-loop-is') });
    const grid = Time.GRIDS.find(g => Math.abs(g[1] - (t.grid ?? 4)) < 1e-3);
    clock.replaceChildren(h('div', { class: 'tt-lab' }, msg('tape-table-clock'), choice(msg('tape-table-clock'), 'tapeTable.lock', {}, [['BARS', S88L10n.t('ui-tape-table-the-song-s-tip')], ['FREE', S88L10n.t('ui-tape-table-its-own-tip')]], t.lock === 'FREE' ? 'FREE' : 'BARS')), lane, h('label', { class: 'tt-lab' }, msg('tape-table-loop'), btn(n ? Time.say(n) : time(A.tapeSecs()), 'down', loops, { k: 'loop', name: 'How long the loop is', tip: C.tipOf('tapeTable.bars') })),
      n ? h('label', { class: 'tt-lab' }, msg('tape-table-snap'), btn(grid ? grid[0] : Time.say(t.grid), 'down', ev => P().menu(ev.currentTarget, [...Time.GRIDS.map(([label, value]) => ({ label, on: value === (grid && grid[1]), go: () => run('tapeTable.grid', { value }) })), '-', { label: msg('tape-table-shift-while-you-drag-free'), off: true }], { label: msg('tape-table-snap-to') }), { k: 'grid', tip: C.tipOf('tapeTable.grid') })) : '');
    spans = n && l.length > 1 ? l.map(x => ({ text: how(x), kept: x.kept > 0, a: x.at, part: x.part })) : []; wordy();
  };
  const key = () => { const n = now(); return [n.state, n.dub, !!table(), A.playing(), n.later > 0, !!n.dry].join(); };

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
  const along = (path, xy, from) => { const q = Path.nearest(path, xy[0], xy[1]); if (from == null) return q.s; let e = q.s - from; e -= Math.round(e); const wide = Math.min(0.12, Math.max(36, room.state.view.d / 4) / path.length); if (Math.abs(e) < wide) return q.s; let best = from, d = Infinity; for (let i = -60; i <= 60; ++i) { const s = from + i / 120 * wide, p = Path.point(path, s), l = Math.hypot(p.x - xy[0], p.y - xy[1]); if (l < d) { d = l; best = s; } } return d < q.d + 6 ? best : q.s; };
  /** up in the air there is no floor to go by: the place on the tape nearest to a point of the picture, near where it was */
  const beside = (path, xy, from) => { let best = from, d = Infinity; const wide = Math.min(0.12, Math.max(36, room.state.view.d / 4) / path.length); for (let i = -80; i <= 80; ++i) { const s = from + i / 80 * wide, p = Path.point(path, s), [x, y, w] = room.at([p.x, p.z, p.y]); if (w < 0.5) continue; const l = Math.hypot(x - xy[0], y - xy[1]) + Math.abs(i) * 0.02; if (l < d) { d = l; best = s; } }
    const h_ = wide / 80, see = s => { const p = Path.point(path, s); return room.at([p.x, p.z, p.y]); }, a = see(best - h_), b = see(best + h_), x = b[0] - a[0], y = b[1] - a[1], l2 = x * x + y * y; return l2 > 0.01 ? best + h_ * (2 * clamp(((xy[0] - a[0]) * x + (xy[1] - a[1]) * y) / l2, 0, 1) - 1) : best; };
  /** the tape under the pointer, if it is near enough to take hold of */
  const onTape = (xy, px) => { const path = Path.solve(table()), n = Math.min(6000, Math.ceil(path.length / 2)); let best = null, d = px; for (let i = 0; i < n; ++i) { const p = Path.point(path, i / n), [x, y, w] = room.at([p.x, p.z, p.y]); if (w < 0.5 || room.state.unit / w < 1.5) continue; const l = Math.hypot(x - xy[0], y - xy[1]) - 2.5 * room.state.unit / w; if (l < d) { d = l; best = { s: i / n, path }; } } return best; };
  const hold = cm => { hand.held = true; canvas.style.cursor = 'grabbing'; run('tapeTable.pull', { cm, hold: true }); };
  /** the handle over what is chosen: up and down */
  const lifts = () => { const t = table(), k = +sel.slice(1), x = t && sel[0] === 't' && sel !== 'tape' && t.things[k]; if (!room || !x || !LIFTS.includes(x.kind)) { lift.hidden = true; return; } const m = room.middle(sel), at_ = m && room.at([m[0], m[1], m[2]]); if (!at_ || at_[2] < 0.5) { lift.hidden = true; return; } const r = Math.max(18, (m[3] + 2) * room.state.unit / at_[2]); lift.hidden = false; lift.style.transform = `translate(${Math.round(clamp(at_[0] + r + 8, 4, canvas.clientWidth - 48))}px, ${Math.round(clamp(at_[1] - 24, 4, canvas.clientHeight - 52))}px)`; };
  lift.addEventListener('pointerdown', ev => { const k = +sel.slice(1), x = table().things[k], m = room.middle(sel), w = room.at([m[0], m[1], m[2]])[2]; ev.preventDefault(); lift.setPointerCapture(ev.pointerId); hand = { what: 'lift', k, z: Path.height(x), y: ev.clientY, by: w / room.state.unit / Math.max(0.35, Math.cos(room.state.view.pitch)), id: 'tape' + (++drags), moved: true }; P().dragging = true; room.held(true); });
  lift.addEventListener('pointermove', ev => { if (!hand || hand.what !== 'lift') return; run('tapeTable.height', { k: hand.k, value: hand.z + (hand.y - ev.clientY) * hand.by, snap: !ev.shiftKey }, hand.id); const x = table().things[hand.k], r = canvas.getBoundingClientRect(); long.hidden = false; long.textContent = msg('tape-table-hangs', { height: Math.round(Path.height(x)), length: lasts() }); const w_ = long.offsetWidth; long.style.transform = `translate(${clamp(ev.clientX - r.left - w_ - 40, 8, Math.max(8, canvas.clientWidth - w_ - 8))}px, ${clamp(ev.clientY - r.top - 20, 8, canvas.clientHeight - 48)}px)`; });
  for (const n of ['pointerup', 'pointercancel']) lift.addEventListener(n, () => { if (hand && hand.what === 'lift') { hand = null; let_go(); } });
  const down = ev => {
    if (!room || ev.button > 2) return; if (M.start) M.start(); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(ev.pointerId); const xy = at(ev); fingers.set(ev.pointerId, xy);
    if (fingers.size === 2) { if (hand && hand.held) run('tapeTable.pull', { cm: 0 }); if (hand && hand.moved) let_go(); hand = { what: 'pinch', was: [...fingers.values()] }; return; } if (fingers.size > 2) return;
    if (ev.button || ev.altKey) { hand = { what: 'turning', from: xy, yaw: room.state.view.yaw, pitch: room.state.view.pitch }; ev.preventDefault(); return; }
    const t = table(), touch = ev.pointerType === 'touch', got = t && room.pick(xy[0], xy[1], touch ? 26 : 12), f0 = room.floor(xy[0], xy[1]); hand = { what: 'pan', from: xy, last: xy };
    if (!t) return; const s = sel[0] === 't' && sel !== 'tape' ? t.things[+sel.slice(1)] : null;
    if (isLog(s) && f0 && (!got || got.id === sel)) { const d = Math.hypot(f0[0] - s.x, f0[1] - s.y), r = Path.radius(s); if (d > r + 0.1 && d < r + (touch ? 5 : 3.4) && !(got && got.d < 0)) { hand = { what: 'turn', k: +sel.slice(1), a: Math.atan2(f0[1] - s.y, f0[0] - s.x), turn: s.turn || 0, id: 'tape' + (++drags) }; ev.preventDefault(); return; } }
    if (!got) { const by = now().state === 'PLAY' && onTape(xy, touch ? 16 : 8); if (by) { ev.preventDefault(); const mine = hand = { what: 'rock', s: by.s, path: by.path, from: xy }; hand.wait = setTimeout(() => { if (hand === mine) hold(0); }, 160); } return; }
    ev.preventDefault(); if (got.all.length > 1 && got.id !== sel) { hand.group = got.all; return; } /* (what is chosen can be moved, however near the others are) */ if (got.id !== sel) choose(got.id);
    const k = +got.id.slice(1), id = 'tape' + (++drags), x = got.id[0] === 'h' ? t.heads[k] : t.things[k];
    if (got.id[0] === 'h' || PLACED.includes(x.kind)) { const path = Path.solve(t), p = Path.point(path, x.at), mid = room.floor(xy[0], xy[1], p.z), air = path.parts.some(q => q.z0 !== Path.MID || q.z1 !== Path.MID), on = air && room.at([p.x, p.z, p.y]); hand = { up: p.z, air: on && [on[0] - xy[0], on[1] - xy[1]], what: got.id[0] === 'h' ? 'head' : 'place', k, id, dx: mid ? p.x - mid[0] : 0, dy: mid ? p.y - mid[1] : 0, moved: false, from: xy }; }
    else { const ball = Path.free(x), up = ball ? 1.7 : Path.hangs(x) || x.z > 0 ? Path.height(x) : 5, mid = room.floor(xy[0], xy[1], up), is = ball ? room.where(k) : x; hand = { what: 'move', ball, up, k, id, dx: mid ? is.x - mid[0] : 0, dy: mid ? is.y - mid[1] : 0, moved: false, from: xy }; }
  };
  const move = ev => {
    if (!room) return; const xy = at(ev), t = table();
    if (!fingers.has(ev.pointerId)) { const got = t && room.pick(xy[0], xy[1], 12); room.hover(got && got.id !== sel ? got.id : ''); canvas.style.cursor = got ? 'grab' : ''; return; }
    fingers.set(ev.pointerId, xy); if (!hand) return;
    if (hand.what === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()]; const [c, d] = hand.was, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l0 = Math.max(12, Math.hypot(c[0] - d[0], c[1] - d[1])), l1 = Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), m = mid(a, b); let twist = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(d[1] - c[1], d[0] - c[0]); twist -= Math.round(twist / 6.2832) * 6.2832; hand.was = [a, b];
      room.pan(mid(c, d), m); room.pinch(m[0], m[1], l1 / l0, l0 > 60 ? twist : 0); return; }
    if (hand.what === 'turning') { room.turn(hand.yaw - (xy[0] - hand.from[0]) * 0.006, hand.pitch + (xy[1] - hand.from[1]) * 0.005); return; }
    if (hand.what === 'rock') { if (!hand.held && Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) < 3) return; const s = beside(hand.path, xy, hand.s), cm = (s - hand.s) * hand.path.length; if (hand.held && Math.abs(cm) < 0.02) return; hand.s = s; hold(cm); return; }
    if (hand.what === 'pan') { if (!hand.far && Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) < 4) return; hand.far = true; canvas.style.cursor = 'move'; room.pan(hand.last, xy); hand.last = xy; return; }
    if (!hand.moved && hand.from && Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) < 3) return; hand.moved = true; canvas.style.cursor = 'grabbing'; P().dragging = true; room.held(true);
    if (hand.what === 'turn') { const f = room.floor(xy[0], xy[1]), s = t.things[hand.k]; if (f) { const a = Math.atan2(f[1] - s.y, f[0] - s.x); run('tapeTable.turn', { k: hand.k, value: ((hand.turn + (hand.a - a) * 180 / Math.PI) % 360 + 360) % 360 }, hand.id); } return; }
    const f = room.floor(xy[0], xy[1], hand.up ?? 5.3); if (!f && !hand.air) return; const to = f && [f[0] + hand.dx, f[1] + hand.dy];
    if (hand.ball) { (hand.trail = hand.trail || []).push([ev.timeStamp, ...to]); run('tapeTable.move', { k: hand.k, x: to[0], y: to[1] }, hand.id); return; }
    const says = text => { long.hidden = false; long.textContent = text; const w = long.offsetWidth; long.style.transform = `translate(${clamp(xy[0] - w / 2, 8, Math.max(8, canvas.clientWidth - w - 8))}px, ${xy[1] > 110 ? xy[1] - 84 : xy[1] + 40}px)`; };
    if (hand.what === 'move') { run('tapeTable.move', { k: hand.k, x: to[0], y: to[1], snap: !ev.shiftKey }, hand.id); says(lasts()); rule(); return; }
    if (hand.what === 'lift') return; const path = Path.solve(t), head = hand.what === 'head', x = head ? t.heads[hand.k] : t.things[hand.k], id = (head ? 'h' : 't') + hand.k, s = hand.air ? beside(path, [xy[0] + hand.air[0], xy[1] + hand.air[1]], hand.s ?? x.at) : along(path, to, hand.s ?? x.at); hand.s = s; run(head ? 'tapeTable.headAt' : 'tapeTable.place', { k: hand.k, value: ev.shiftKey ? s : A.tapeSnap(id, s) }, hand.id); const q = before(id); if (q) says(how(q) + ' after ' + name(q.a)); rule();
  };
  const let_go = () => { P().dragging = false; long.hidden = true; if (room) room.held(false); paintSoon(); };
  /** let go of on the move, a marble goes on as it was going */
  const thrown = ev => { const l = (hand.trail || []).filter(q => ev.timeStamp - q[0] < 110); if (l.length < 2) return; const a = l[0], b = l.at(-1), s = Math.max(0.016, (b[0] - a[0]) / 1000), vx = (b[1] - a[1]) / s, vy = (b[2] - a[2]) / s; if (Math.hypot(vx, vy) > 6) run('tapeTable.flick', { k: hand.k, vx, vy }, hand.id); };
  const up = ev => { fingers.delete(ev.pointerId); if (hand && hand.what === 'rock') { clearTimeout(hand.wait); if (hand.held) run('tapeTable.pull', { cm: 0 }); } if (hand && hand.moved) { if (hand.ball) thrown(ev); let_go(); } if (hand && hand.what === 'pan' && hand.group && !hand.far && ev.type === 'pointerup') room.go(hand.group); hand = null; canvas.style.cursor = ''; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, up);
  canvas.addEventListener('pointerleave', () => room && room.hover(''));
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());
  canvas.addEventListener('dblclick', ev => { const xy = at(ev), got = room && table() && room.pick(xy[0], xy[1], 12); if (!room) return; if (got) room.go(got.all); else room.zoom(xy[0], xy[1], ev.shiftKey ? 1 / 2.5 : 2.5); });
  // (as far off as it goes, a pinch outward is what is around it's: it leaves for the map)
  const leaves = outward => outward && !!room?.farthest;
  canvas.addEventListener('touchmove', ev => { if (!leaves(true)) ev.stopPropagation(); }, { passive: true });
  canvas.addEventListener('wheel', ev => { if (!room || (ev.ctrlKey || ev.metaKey) && leaves(ev.deltaY > 0)) return; ev.preventDefault(); const xy = at(ev), by = ev.deltaY * (ev.deltaMode === 1 ? 30 : ev.deltaMode === 2 ? 400 : 1); room.zoom(xy[0], xy[1], Math.exp(-clamp(by * (ev.ctrlKey ? 0.012 : 0.0028), -0.9, 0.9))); }, { passive: false });
  const nudge = () => Math.max(0.5, Math.round(room.state.view.d / 200 * 2) / 2); // (centimetres an arrow moves: more from farther off)
  canvas.addEventListener('keydown', ev => {
    const t = table(); if (!t || ev.metaKey || ev.ctrlKey || ev.altKey) return; const l = all(), i = l.indexOf(sel), k = +sel.slice(1), big = ev.shiftKey ? 5 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; let did = true;
    if (!room) did = false;
    else if (ev.key === '+' || ev.key === '=' || ev.key === '-' || ev.key === '_') room.zoom(room.state.w / 2, room.state.h / 2, '+='.includes(ev.key) ? 1.4 : 1 / 1.4);
    else if (ev.key === '0' || ev.key === 'Home') room.all(true);
    else if (ev.key === 'Enter') goTo();
    else if (ev.key === ',' || ev.key === '.') choose(l[(i + (ev.key === '.' ? 1 : -1) + l.length) % l.length]);
    else if (sel === 'tape' && d) { if (ev.shiftKey) { const v = room.state.view; room.turn(v.yaw + d[0] * 0.12, v.pitch - d[1] * 0.08); } else room.step(d[0], -d[1]); }
    else if (sel === 'tape' && (ev.key === '[' || ev.key === ']')) run('tapeTable.pull', { cm: (ev.key === ']' ? 2 : -2) * big });
    else if (sel === 'tape') did = false;
    else if (d && (sel[0] === 'h' || PLACED.includes(t.things[k].kind)) && A.tapeSteps() && t.grid !== 0) { const x = Time.item(t, sel), by = (d[0] - d[1]) * (t.grid ?? 4) * big / A.tapeSteps(), s = A.tapeSnap(sel, x.at + by); if (Math.abs(s - x.at) > 1e-9) run(sel[0] === 'h' ? 'tapeTable.headAt' : 'tapeTable.place', { k, value: s }, 'key:' + sel); }
    else if (d && sel[0] === 'h') run('tapeTable.headAt', { k, value: t.heads[k].at + (d[0] - d[1]) * nudge() * big / A.tapeLength() }, 'key:h' + k);
    else if (d && Path.free(t.things[k])) run('tapeTable.flick', { k, vx: d[0] * 30 * big, vy: d[1] * 30 * big });
    else if (d && PLACED.includes(t.things[k].kind)) run('tapeTable.place', { k, value: t.things[k].at + (d[0] - d[1]) * nudge() * big / A.tapeLength() }, 'key:t' + k);
    else if (d) run('tapeTable.move', { k, x: t.things[k].x + d[0] * nudge() * big, y: t.things[k].y + d[1] * nudge() * big }, 'key:t' + k);
    else if ((ev.key === 'PageUp' || ev.key === 'PageDown') && sel[0] === 't' && LIFTS.includes(t.things[k].kind)) run('tapeTable.height', { k, value: Path.height(t.things[k]) + (ev.key === 'PageUp' ? 1 : -1) * nudge() * big }, 'key:up' + k);
    else if ((ev.key === '[' || ev.key === ']') && sel[0] === 't' && isLog(t.things[k])) run('tapeTable.turn', { k, value: ((t.things[k].turn || 0) + (ev.key === ']' ? 5 : -5) * big + 360) % 360 }, 'key:turn' + k);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel[0] === 't') { if (run('tapeTable.take', { k }) !== false) choose('tape'); }
    else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  });

  // ------------------------------------------------------------------ each frame
  const heard = room && root.S88TapeRoom.feed(room, w); let drawn = 0;
  const barks = () => { if (heard) heard.barks(); };
  /** marks of one size on what has grown too small to see, and names for as many as there is room for */
  const kinds = new Map(); let marked = '';
  const mark = () => {
    const list = room.marks(), t = table() || preview; if (!list.length && !(spans.length && table()) && marked === '-') return; marked = list.length || spans.length ? '' : '-'; const seen = new Set(), taken = canvas.clientWidth < 600 ? [[canvas.clientWidth - 220, 0, canvas.clientWidth, 64]] : [[canvas.clientWidth - 64, 0, canvas.clientWidth, 200]], h0 = t.heads.findIndex(x => x.kind === 'PLAY'), W = canvas.clientWidth;
    for (const m of list) {
      const k = +m.id.slice(1), kind = m.id[0] === 'h' ? t.heads[k].kind : t.things[k].kind; let e = kinds.get(m.id); if (!e) { e = h('div', {}, h('i'), h('span')); kinds.set(m.id, e); marks.append(e); } seen.add(m.id);
      let text = !table() ? '' : m.post && m.id !== sel ? '' : name(m.id); if (text && m.id[0] === 'h' && k !== h0 && h0 >= 0 && kind !== 'OFF') { const s = ((((t.heads[k].at - t.heads[h0].at) * (t.back ? -1 : 1)) % 1) + 1) % 1 * A.tapeSecs(); text += ' \u00b7 ' + (A.tapeSteps() ? Time.say(s / A.tapeSecs() * A.tapeSteps()) : time(s)) + ' on'; } const more = m.all.filter(id => id[0] === 'h' ? t.heads[+id.slice(1)].kind !== 'OFF' : t.things[+id.slice(1)].kind !== 'POST').length - 1; if (text && more > 0) text += ' +' + more;
      let wide = text.length * 7.2 + 14, side = 0; if (text) { const box = s => (s ? [m.x - 12 - wide, m.y - 11, m.x - 12, m.y + 11] : [m.x + 12, m.y - 11, m.x + 12 + wide, m.y + 11]), free = b => b[0] > 2 && b[2] < W - 2 && taken.every(o => b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]) && list.every(o => o === m || o.x < b[0] - 5 || o.x > b[2] + 5 || o.y < b[1] - 3 || o.y > b[3] + 3 ); const fits = () => (free(box(0)) ? 0 : free(box(1)) ? 1 : -1); side = fits(); if (side < 0 && text !== name(m.id)) { text = name(m.id); wide = text.length * 7.2 + 14; side = fits(); } if (side < 0) text = ''; else taken.push(box(side)); }
      const cls = 'k' + kind + (m.id === sel ? ' on' : '') + (m.post ? ' post' : '') + (side === 1 ? ' left' : ''); if (e.className !== cls) e.className = cls; if (e.lastChild.textContent !== text) e.lastChild.textContent = text; e.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
    }
    const path = room.state.path; if (table() && path) spans.forEach((q, i) => { // (how long each stretch is, over the middle of it)
      const see = s => { const p = Path.point(path, s - Math.floor(s)); return room.at([p.x, 10.5 + p.z - Path.MID, p.y]); }, a = see(q.a), b = see(q.a + q.part), [x, y, d] = see(q.a + q.part / 2), wide = q.text.length * 7.2 + 14, box = [x - wide / 2, y - 26, x + wide / 2, y - 4]; if (d < 0.5 || a[2] < 0.5 || b[2] < 0.5 || Math.max(Math.hypot(a[0] - x, a[1] - y), Math.hypot(b[0] - x, b[1] - y)) < wide * 0.6 || box[0] < 2 || box[2] > W - 2 || box[1] < 2 || !taken.every(o => box[2] < o[0] || box[0] > o[2] || box[3] < o[1] || box[1] > o[3])) return;
      taken.push(box); const id = 'span' + i; let e = kinds.get(id); if (!e) { e = h('div', {}, h('b')); kinds.set(id, e); marks.append(e); } seen.add(id); const cls = 'span' + (q.kept ? ' kept' : ''); if (e.className !== cls) e.className = cls; if (e.lastChild.textContent !== q.text) e.lastChild.textContent = q.text; e.style.transform = `translate(${x.toFixed(1)}px, ${(y - 15).toFixed(1)}px)`; });
    for (const [id, e] of kinds) if (!seen.has(id)) { e.remove(); kinds.delete(id); }
  };
  const frame = t => {
    if (!live) return; if (!box.isConnected) { if (page && page.box === box) stop(); return; } wants = root.requestAnimationFrame(frame);
    if (w !== root) { w.S88Host.nextFrame(); A.beat(w.S88Host.now()); }
    if (root.document.hidden) return; if (M.song !== was || key() !== shown) paint();
    const n = heard ? heard.now() : now(), quiet = calm && calm.matches; video.tick(t, n); if (!room) return;
    if (quiet && !hand && t - drawn < 250) return; drawn = t; room.still(quiet); room.state.bpm = M.song.bpm; room.now(table() ? n : null); if (table() && P().dragging) room.table(table());
    if (table()) heard.map(t, n);
    room.draw(t / 1000); mark(); lifts();
    const text = !table() || n.state === 'EMPTY' || !n.state ? '' : n.state === 'REC' ? 'Recording ' + Math.round((n.done || 0) * 100) + '%' : n.state === 'ARMED' ? S88L10n.t('ui-tape-table-waiting-for-the-bar-notice') : (n.later > 0 ? 'Running on, ' + (n.later >= 1 ? Math.ceil(n.later) + (n.later > 1 ? ' laps' : ' lap') : 'the last of it') + ' to go\u2002' : 'Lap ' + (Math.floor(n.laps || 0) + 1) + '\u2002') + Math.round((n.left ?? 1) * 100) + '% left' + (table().hold ? '\u2002Held' : ''); const all = !table() ? '' : lasts() + (text ? '\u2002\u2002' + text : '') + (n.dry ? '\u2002The memory ran out: the rest is blank' : ''); if (facts.textContent !== all) facts.textContent = all;
  };
  page = { el, box, w, paint, room, choose, off() { live = false; video.stop(); document.removeEventListener('keydown', keys, true); root.cancelAnimationFrame(wants); root.cancelAnimationFrame(soon); clearTimeout(said); P().closeMenu(); P().dragging = false; if (room) { heard.end(); room.end(); } } };
  Object.defineProperty(page, 'sel', { get: () => sel });
  Promise.resolve(M.ready).then(barks); paint(); wants = root.requestAnimationFrame(frame);
}
root.S88TapeTable = { mount, stop, page: () => page };
})(window);
