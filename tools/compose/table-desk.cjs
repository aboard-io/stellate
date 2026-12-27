// THE TABLE WITH NO SCREEN, and a hand to work it. The page itself runs (ui/table/page.js, and ui/tape-table.js where the hand goes there):
// its own buttons, menus and pointer code, over the elements of tests/gestures/glass.mjs. Written here are only the picture's stead, a flat
// table seen from above where a place is in centimetres, and how the controls lie in their panel, as ui/table/table.css has them.
//   const d = await table(); d.menu('start', 'Tape in the wind'); d.move('Fan', 20, -40); d.press('take'); d.choose('Tape machine')
'use strict';
const { begin } = require('./session.cjs');
const ROW = 50, PAD = 12, SCREENS = { desk: { wide: 1440, high: 900, stage: 640, touch: false }, phone: { wide: 390, high: 844, stage: 440, touch: true } }, UNIT = 900;

/** @param {{ screen?: 'desk' | 'phone', H?: any }} [o] */
async function table({ screen = 'desk', H } = {}) {
  const { glass } = await import('../../tests/gestures/glass.mjs'), b = H ? { H, C: window.S88C, M: window.S88, song: () => window.S88.song } : await begin();
  const { C, M } = b, A = window.S88App, T = window.S88Tabletop, Path = window.S88TapePath, g = glass([]), size = SCREENS[screen], w = window, hand = C.hand, state = { offers: 0, blank: 0, views: 0, list: null, down: 0, scroll: 0, drags: 0 };
  hand.clear();
  // ---- the window the page runs in
  const frames = []; g.doc.hidden = false; g.doc.querySelector = () => ({});
  const Thing = Object.getPrototypeOf(g.root).constructor;
  for (const [k, get] of Object.entries({ clientWidth() { return this.getBoundingClientRect().width; }, clientHeight() { return this.getBoundingClientRect().height; }, offsetWidth() { return 100; }, offsetHeight() { return 44; }, offsetLeft() { return size.wide - 58; }, offsetTop() { return 14; } })) if (!(k in Thing.prototype)) Object.defineProperty(Thing.prototype, k, { get });
  let clock = 1000; Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => clock } }); // (a second goes by with each step: no two touches are one double one)
  Object.assign(globalThis, { document: g.doc, requestAnimationFrame: f => frames.push(f), cancelAnimationFrame() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), HTMLElement: Thing, Node: Thing, Element: Thing });
  const tick = () => { for (const f of frames.splice(0)) f(performance.now()); for (const f of frames.splice(0)) f(performance.now()); };
  const load = f => require('../../ui/' + f);
  if (!w.S88Plain?.menu) load('kit/plain.js'); if (!w.S88Units) load('music-labels.js');
  const P = w.S88Plain;
  P.menu = (_at, items) => { state.list = items.filter(i => i && i !== '-' && (i.label || i.head)); state.down = 0; }; P.closeMenu = () => { state.list = null; };
  w.S88Controls = { ...w.S88Controls, control: o => { const e = P.h('div', { class: 'cu', 'data-k': o.k, 'aria-label': o.label }); e.control = o; return e; } };
  w.S88TableHands = { load() {}, ready: () => false, make: () => null }; // (no engine to shove with: a thing goes where the command puts it)
  w.S88VideoTape = { mount: () => ({ el: P.h('div'), paint() {}, tick() {}, stop() {}, off() {} }) };

  // ---- the picture's stead: from above, a place of the table is a place of the picture
  let laid = null, tape = null, over = '';
  const S = { view: { x: 0, y: 0, d: 150, yaw: 0, pitch: 1.2, h: 0 }, goal: null, w: size.wide, h: size.stage, unit: UNIT, over: '', follow: false };
  const at = ([x, z, y]) => { const k = UNIT / S.view.d; return [S.w / 2 + (x - S.view.x) * k, S.h / 2 + (y - S.view.y) * k - z * k * 0.35, S.view.d]; };
  const floor = (x, y) => { const k = UNIT / S.view.d; return [S.view.x + (x - S.w / 2) / k, S.view.y + (y - S.h / 2) / k]; };
  const bodies = () => !laid ? [] : [...laid.things.map(t => ({ id: 'g' + t.slot, x: t.x, y: t.y, r: Math.max(...T.sizeOf(t).slice(0, 2)) / 2, z: T.kind(t.kind).size[2] })), ...laid.mics.map((m, i) => ({ id: 'm' + i, x: m[0], y: m[1], r: 5, z: m[2] })),
    ...(tape?.things || []).map((q, i) => ({ id: 't' + i, x: q.x || 0, y: q.y || 0, r: Path.wraps(q) ? Path.radius(q) : 1, z: 8 }))];
  const fit = ids => { const l = bodies().filter(q => !ids || ids.includes(q.id)); if (!l.length) return; const x0 = Math.min(...l.map(q => q.x - q.r)), x1 = Math.max(...l.map(q => q.x + q.r)), y0 = Math.min(...l.map(q => q.y - q.r)), y1 = Math.max(...l.map(q => q.y + q.r)); S.view = { ...S.view, x: (x0 + x1) / 2, y: (y0 + y1) / 2, d: Math.max(40, UNIT * 1.2 * Math.max((x1 - x0 + 8) / S.w, (y1 - y0 + 8) / S.h)) }; };
  const room = { state: S, draw() {}, at, floor, marks: () => [], table(t) { tape = t; }, select(id) { S.sel = id; }, hover(id) { over = id; S.over = over; }, still() {}, pads() {}, held() {}, now() {}, end() {}, guests() {},
    pick(x, y, reach) { const [X, Y] = floor(x, y), k = UNIT / S.view.d; return bodies().map(q => ({ id: q.id, d: Math.max(0, Math.hypot(q.x - X, q.y - Y) - q.r) * k, m: Math.hypot(q.x - X, q.y - Y) })).filter(q => q.d < reach).sort((p, q) => p.d - q.d || p.m - q.m)[0] || null; },
    middle(id) { const q = bodies().find(e => e.id === id); return [q.x, q.z / 2, q.y, q.r]; }, all: () => fit(), go: fit, zoom(x, y, by) { S.view = { ...S.view, d: S.view.d / by }; }, turn() {}, step() {},
    pan(a, c) { const k = UNIT / S.view.d; S.view = { ...S.view, x: S.view.x - (c[0] - a[0]) / k, y: S.view.y - (c[1] - a[1]) / k }; } };
  w.S88TapeRoom = { make: () => (state.view === 'tape' ? null : room), feed: () => ({ now: () => ({}), map() {}, barks() {}, end() {} }) };
  const ends = q => [q[0], q[2]].map(s => laid.things.find(t => t.slot === s));
  const socket = (slot, side) => { const t = laid.things.find(q => q.slot === slot), z = T.sizeOf(t); return [t.x + (side === 'out' ? 1 : -1) * z[0] * 0.35, 3, t.y]; };
  w.S88TableStand = { make: () => ({ table(s) { laid = s; }, string() {}, draft() {}, grip() {}, now() {}, loud: () => 0, holes: () => null, step: () => 0, endAt: (slot, side) => socket(slot, side),
    near(x, y, reach) { let best = -1, d = reach; laid.strings.forEach((q, i) => { const [a, c] = ends(q).map(t => at([t.x, 0, t.y])), l = Math.max(1, (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2), u = Math.max(0, Math.min(1, ((x - a[0]) * (c[0] - a[0]) + (y - a[1]) * (c[1] - a[1])) / l)), far = Math.hypot(a[0] + u * (c[0] - a[0]) - x, a[1] + u * (c[1] - a[1]) - y); if (far < d) { d = far; best = i; } }); return best; } }) };
  if (!w.S88Table) load('table/page.js'); if (!w.S88TapeTable) load('tape-table.js');

  // ---- where the controls lie: buttons in a row till it is full, a new row for each group
  const wideOf = e => e.control ? 92 : Math.min(size.wide - PAD * 2, Math.max(44, 28 + e.textContent.length * 8));
  const leaves = e => e.hidden ? [] : e.control || e.tagName === 'BUTTON' ? [e] : e.children.flatMap(k => (k.tagName === 'SECTION' ? ['row', ...leaves(k)] : leaves(k)));
  const lay = () => {
    const top = page().children.find(e => e.classList.contains('tt-bar')), low = page().children.filter(e => !e.hidden && ['tb-keys', 'tt-panel', 'tt-time', 'tt-picks'].some(c => e.classList.contains(c)) && !e.classList.contains('tb-keys')), out = new Map();
    const flow = (l, x0, y0) => { let x = x0, y = y0; for (const e of l) { if (e === 'row') { if (x > x0) { x = x0; y += ROW; } y += 24; continue; } const n = wideOf(e); if (x > x0 && x + n > size.wide - PAD) { x = x0; y += ROW; } out.set(e, { x: x + n / 2, y: y + 22 }); x += n + 6; } return y + ROW; };
    if (top) flow(leaves(top), PAD, PAD); let y = state.view === 'tape' ? size.stage : size.stage + (screen === 'phone' ? 60 : 50); for (const e of low) y = flow(leaves(e), PAD, y);
    const ask = page().querySelector('.tb-ask'); if (ask && !ask.hidden) flow(leaves(ask), PAD, size.stage - 200); const h = page().querySelector('.tb-hands'); if (h) h.children.forEach((e, i) => { if (state.view === 'tape') return; const t = laid?.things.find(q => 'g' + q.slot === w.S88Table.page?.sel); if (t) out.set(e, e.dataset.what === 'turn' ? spot(at([t.x + 14, 0, t.y])) : spot(at(socket(t.slot, 'out')), +e.dataset.i * 44)); void i; });
    const v = page().querySelector('.tt-view'); if (v && !v.hidden) v.children.forEach((e, i) => out.set(e, { x: size.wide - 36, y: 36 + i * 46, fixed: true }));
    state.tall = y; return out;
  };
  const spot = (p, by = 0) => ({ x: p[0] + by, y: p[1], fixed: true });
  const named = k => [...lay().entries()].find(([e]) => e.dataset?.k === k || e.getAttribute('aria-label') === k || e.textContent === k);
  const page = () => (state.view === 'tape' ? el2 : el).children[0];
  const el = g.el('div'), el2 = g.el('div'); el.box = el2.box = { left: 0, top: 0, width: size.wide, height: size.stage }; g.root.append(el, el2);
  const run = (id, args = {}) => C.exec(id, args, { confirmed: true });
  const after = v => { clock += 1000; tick(); const l = C.help.next({ most: 3 }); ++state.offers; if (!l.some(h => /^(tabletop|tapeTable)\./.test(h.command))) ++state.blank; return v; };

  // ---- what the hand touches
  const canvas = () => el.querySelector('.tt-room'), send = (to, type, e, more = {}) => g.doc.send(to, new (Object.getPrototypeOf(g.key('Shift')).constructor)(type, { pointerId: 1, pointerType: size.touch ? 'touch' : 'mouse', button: 0, clientX: e.x, clientY: e.y, isPrimary: true, ...more }));
  const place = q => q.thing ? spot(at([thing(q.thing).x + (q.dx || 0), 0, thing(q.thing).y + (q.dy || 0)])) : spot(at([q.x, 0, q.y]));
  hand.put('table', { box: () => ({ x: 0, y: 0, w: size.wide, h: size.stage }), point: q => (q.end ? spot(at(socket(thing(q.end).slot, 'out'))) : place(q)), place: p => { const [x, y] = floor(p.x, p.y); return { x: Math.round(x), y: Math.round(y) }; },
    down(e) { const out = state.end && el.querySelector('.tb-hands').querySelector('.tb-out'); send(out || canvas(), 'pointerdown', e); }, move(e) { send(canvas(), 'pointermove', e); }, up(e) { send(canvas(), 'pointerup', e); tick(); },
    scroll(x, y) { const k = UNIT / S.view.d; S.view = { ...S.view, x: S.view.x + x / k, y: S.view.y + y / k }; } });
  hand.put('controls', { box: () => ({ x: 0, y: 0, w: size.wide, h: size.high }), point: ({ press, up }) => { const q = named(press)?.[1]; if (!q) return null; return { x: q.x, y: Math.max(0, Math.min(size.high, q.y - state.scroll - (up || 0))) }; }, scroll(x, y) { state.scroll = Math.max(0, Math.min(Math.max(0, state.tall - size.high), state.scroll + y)); }, up() {} });
  hand.put('menu', { box: () => ({ x: Math.min(40, size.wide - 340), y: 60, w: 320, h: Math.min(size.high - 120, (state.list?.length || 0) * 44) }), point: ({ pick }) => { const i = (state.list || []).findIndex(q => q.label === pick); return i < 0 ? null : { x: 100, y: i * 44 + 22 - state.down }; }, scroll(x, y) { state.down += y; }, up() {} });

  /** a thing on the table by its name, as the page calls it @param {string} n */
  const thing = n => { const s = A.tabletop(), t = s.things.find(q => called(q) === n); if (!t) throw Error(`There is no ${n} on the table. There is ${s.things.map(called).join(', ')}`); return t; };
  const called = t => { const s = A.tabletop(), struck = q => { const k = T.kind(q.kind), d = k.pins && T.dial(k, 'STRIKES'); return d ? T.shown(d, T.value(q, 'STRIKES')) : k.title; }, same = s.things.filter(x => x.kind === t.kind && struck(x) === struck(t)); return struck(t) + (same.length > 1 ? ' ' + (same.indexOf(t) + 1) : ''); };
  const need = l => { if (l && !l.ok) throw Error(`${JSON.stringify(l.at || l.on)}: ${l.why}`); return l; };
  const d = {
    b, C, state, room, tick,
    /** eight bars with a tune on the first track, and the table's page open on another */
    async begin({ bpm = 100 } = {}) {
      await b.H.ready; run('song.bpm', { value: bpm }); state.view = 'table'; w.S88Table.stop(); await run('track.add', { mode: 0 }); state.t = b.song().tracks.length - 1; A.U.track = state.t;
      w.S88Table.mount(el, { selectedTrack: () => state.t }); hand.clear(); state.offers = state.blank = 0; C.help.asked?.splice?.(0); after(); return d;
    },
    has: k => !!named(k), called, thing,
    /** a button of the bar, the panel or the clock */
    press(k) { const to = named(k)?.[0]; if (!to) throw Error('No button ' + k + '. There is ' + [...lay().keys()].map(e => e.dataset?.k || e.textContent).join(', ')); hand.reach('controls', { press: k }); state.click = to;
      const surface = hand.press('controls', { press: k }); need(surface); to.hear({ type: 'click', currentTarget: to, target: to, preventDefault() {}, stopPropagation() {} }); return after(d); },
    /** a line of the menu that is open */
    pick(label) { const i = state.list?.find(q => q.label === label); if (!i) throw Error(`No ${label} in the menu. There is ${state.list?.map(q => q.label || q.head).join(', ')}`); hand.reach('menu', { pick: label }); need(hand.press('menu', { pick: label })); state.list = null; i.go(); return after(d); },
    menu(k, label) { d.press(k); return d.pick(label); },
    /** a control turned to a value, by a drag as long as it takes */
    turn(k, value) { const c = named(k)?.[0]?.control; if (!c) throw Error('No control ' + k); hand.reach('controls', { press: k }); const by = Math.round((value - c.value) / (c.max - c.min) * 160); need(hand.drag('controls', { press: k }, { press: k, up: by }, { touch: size.touch })); c.set(value, ++state.drags); c.done?.(); return after(d); },
    /** a thing or its string's end chosen by a touch */
    choose(n) { hand.reach('table', { thing: n }); need(hand.press('table', { thing: n })); return after(d); },
    move(n, x, y) { hand.reach('table', { thing: n }); need(hand.drag('table', { thing: n }, { x, y })); return after(d); },
    /** a string from a chosen thing's socket to another thing */
lead(from, to) {
      if (w.S88Table.page.sel !== 'g' + thing(from).slot) d.choose(from);
      const seen = p => p.x > 0 && p.y > 0 && p.x < size.wide && p.y < size.stage, out = el.querySelector('.tb-out'), can = out && !out.hidden && seen(spot(at(socket(thing(from).slot, 'out')))) && seen(place({ thing: to }));
      if (!can) return d.menu('lead0', to); // (a socket too small to take hold of, or the other end out of sight: by the panel)
      state.end = true; need(hand.drag('table', { end: from }, { thing: to })); state.end = false; return after(d);
    },
    /** the tape's own page, and back */
    open() { ++state.views; state.view = 'tape'; state.scroll = 0; w.S88TapeTable.mount(el2, {}); return after(d); },
    back() { ++state.views; w.S88TapeTable.stop(); state.view = 'table'; state.scroll = 0; w.S88Table.mount(el, { selectedTrack: () => state.t }); return after(d); },
    /** done by nobody's hand; and the count begun again */
    quiet(id, args) { run(id, args); tick(); }, fresh() { hand.clear(); state.offers = state.blank = state.views = 0; },
    /** the floor, where nothing is: nothing is chosen, and the panel is the whole table's */
    none() { hand.press('table', { x: S.view.x, y: S.view.y - S.h / 2 * S.view.d / UNIT * 0.95 }); return after(d); },
    undo() { hand.saw({ hand: 'press', on: 'keyboard', at: 'undo' }, () => run('edit.undo')); return after(d); },
    weigh() { const f = hand.friction(); return { motions: f.motions, idle: f.idle, refused: f.refused, switches: f.between + state.views, scrolls: f.scrolls, travel: f.travel, 'no help': `${state.blank} of ${state.offers}` }; },
    table: () => A.tabletop(), tape: () => b.song().tapeTable, run, hand,
    end() { w.S88Table.stop(); w.S88TapeTable.stop(); },
  };
  return d;
}
module.exports = { table };
