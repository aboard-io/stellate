// THE SONG VIEW WITH NO PAGE, and a hand to work it. The page's own files run here (ui/daw.js and what the song is drawn by) in the
// gestures' glass (tests/gestures/glass.mjs): its rows, heads, clips, lanes, menus and keys are the page's elements and hear a real
// press. All that is made up here is where things stand, as the style sheets have it. The hand is the command-graph package's.
//   const d = await songDesk({ wide: 1440 }); d.hand.press('song', { t: 2, bar: 4 }); d.row('app-delete'); d.weigh()
// Places on the song: { t, bar, end? } a clip or an empty place, { part, end? }, { lane, bar, val }, { point, i }. On the ruler: { bar }, { loop }.
'use strict';
const { deskHost } = require('./host.cjs');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { begin } = require('./session.cjs');
const ROOT = path.join(__dirname, '../..'), SKIP = /^(video-engine|export-|kept-song|song-automation|genre-qualities)/;
const FIRST = ['lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js', 'music-labels.js', 'faults.js', 'keymaps.js', 'song-automation.js'];

/** what a page has round its scripts, for the few of them that look @param {boolean} phone */
function around(phone, /** @type {number} */ wide, /** @type {number} */ high) {
  /** @type {Record<string,string>} */
  const kept = {}, none = class { observe() {} unobserve() {} disconnect() {} };
  return { navigator: { platform: 'MacIntel', userAgent: '' }, location: { search: '', hash: '', href: '' }, __S88_APP__: {},
    localStorage: { getItem: (/** @type {string} */ k) => kept[k] ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => { kept[k] = String(v); }, removeItem: (/** @type {string} */ k) => { delete kept[k]; } },
    getComputedStyle: (/** @type {GlassNode} */ e) => ({ overflowX: 'visible', overflowY: 'visible', getPropertyValue: (/** @type {string} */ k) => e.style?.getPropertyValue(k) || '' }),
    matchMedia: (/** @type {string} */ q) => ({ matches: phone && /coarse/.test(q), addEventListener() {} }), setInterval: () => 0, clearInterval() {}, innerWidth: wide, innerHeight: high, devicePixelRatio: 1,
    MutationObserver: none, ResizeObserver: none, IntersectionObserver: none, fetch: async () => ({ ok: false }), URLSearchParams, URL, queueMicrotask, CSS: { escape: (/** @type {string} */ x) => x },
    S88KeptSong: { get: async () => null, bring: async () => null, soon() {}, flush() {} } };
}
/** what draws nothing: a canvas takes all that is asked of it */
/** @returns {object} */
const paper = () => new Proxy({ measureText: (/** @type {unknown} */ t) => ({ width: String(t).length * 7 }) }, { get: (o, k) => k === "measureText" ? o.measureText : (() => paper()), set: () => true });

/** @param {{ wide?: number, high?: number, shut?: boolean }} [o] shut: nothing is open under the song */
async function songDesk({ wide = +(process.env.WIDE || 1440), high = wide < 640 ? 844 : 900, shut = false } = {}) {
  const b = await begin(), { C } = b, { deskGlass } = await import('./glass.mjs'), phone = wide < 640, kind = phone ? 'touch' : 'mouse';
  const window = deskHost();
  const own = Object.fromEntries(Object.keys(window).filter(k => /^S88/.test(k) && k !== 'S88L10n').map(k => [k, Reflect.get(window,k)]));
  const g = deskGlass({ ...own, ...around(phone, wide, high) }), { win, doc } = g, Thing = win.HTMLElement;
  const make = doc.createElement;
  doc.createElement = (/** @type {string} */ t) => { const e = make(t); if (t === 'canvas') e.getContext = paper; if (t === 'input') e.type = 'text'; return e; };
  doc.getElementById = (/** @type {string} */ id) => doc.querySelectorAll('[id]').find(e => e.getAttribute('id') === id) || null;
  // ---- the selectors that the page's files use, beyond the simple ones that the glass knows: A B, A > B, :is(), :not()
  const { matches: simple } = Thing.prototype, SPLIT = /,(?![^(\[]*[)\]])/;
  /** @returns {boolean} */
  const one = (/** @type {GlassNode} */ e, /** @type {string} */ s) => {
    const m = /^(.*?)(\s*>\s*|\s+)([^\s>]+(?:\([^)]*\))?)$/.exec(s.replace(/\s+/g, ' '));
    if (m && m[1] && m[2] && m[3] && !/\([^)]*$/.test(m[1])) { if (!one(e, m[3])) return false; if (/>/.test(m[2])) return !!e.parentElement && one(e.parentElement, m[1]); for (let up = e.parentElement; up; up = up.parentElement) if (one(up, m[1])) return true; return false; }
    let bare = s, ok = true;
    bare = bare.replace(/:(is|not)\(([^)]*)\)/g, (_, /** @type {string} */ k, /** @type {string} */ l) => { ok &&= l.split(SPLIT).some(x => one(e, x.trim())) === (k === 'is'); return ''; }).replace(/#([\w-]+)/g, (_, id) => { ok &&= e.getAttribute('id') === id; return ''; })
      .replace(/(\.[\w-]+)(?=\.)/g, c => { ok &&= e.classList.contains(c.slice(1)); return ''; });
    if (/:/.test(bare.replace(/\[[^\]]*\]/g, ''))) return false;
    return ok && (!bare || bare === '*' || simple.call(e, bare));
  };
  Thing.prototype.matches = function (list) { return list.split(SPLIT).some(s => one(this, s.trim())); };
  // ---- where things stand (ui/daw-tracks.css, ui/daw.css, ui/kit/plain.css)
  const BOX = { x: 0, y: phone ? 60 : 54, w: wide, h: phone ? high - 130 : shut ? high - 60 : 520 }, ITEM = phone ? 44 : 36, TAP = phone ? 44 : 24;
  const px = (/** @type {string|undefined} */ v) => parseFloat(v || '') || 0, at = (/** @type {number} */ left, /** @type {number} */ top, /** @type {number} */ width, /** @type {number} */ height) => ({ left, top, width, height });
  /** @type {GlassNode} */ let box;
  const U = () => win.S88Daw.ui, heads = () => win.S88DawTracks.headWide(box), rulerHigh = () => px(box.querySelector('.ruler')?.style.getPropertyValue('height')), rh = () => phone ? 72 : 60;
  /** @param {GlassNode|null|undefined} e */
  function present(e) {
    if (!e) throw Error('Missing song element');
    return e;
  }
  const surface = () => present(box.querySelector('.surface'));
  const rowHigh = (/** @type {GlassNode} */ e) => px(e.style.getPropertyValue('height')) || (e.matches('.head2') ? 0 : rh());
  /** a row of the song, from the top of what scrolls */
  function rowAt(/** @type {GlassNode} */ e) {
    const l = present(e.parentElement).children;
    let y = 0;
    for (const x of l) { if (x === e) break; y += rowHigh(x); }
    return l[0] === e ? y + BOX.y : y + BOX.y - (surface().scrollTop || 0);
  }
  const barsLeft = () => BOX.x + heads() - (box.querySelector('.surface')?.scrollLeft || 0);
  /** how high a thing on the ruler is, and how far down */
  /** @returns {[number,number]} */
  const ruled = (/** @type {GlassNode} */ e) => e.matches('.loops') ? [0, 18] : e.matches('.lp') ? [0, 18] : e.matches('.nums') ? [17, 24] : e.matches('.addsec') ? [40, phone ? 48 : 26] : e.matches('.grip') ? [38, 24] : e.matches('.secmore') ? [40, phone ? 44 : 18] : e.matches('.sec') ? [40, phone ? 44 : 24] : [38, 30];
  function menuAt(/** @type {GlassNode} */ e) {
    const pop = present(e.closest('.pl-pop')), left = px(pop.style.left), top = px(pop.style.top);
    /** @type {[GlassNode,DeskRect][]} */ const rows = [];
    // (what is not a row of the menu stands three or four across, as chips do)
    const lay = (/** @type {GlassNode} */ el, /** @type {number} */ y) => { for (const x of el.children) { const small = x.matches('h4') || x.matches('hr'), many = x.querySelectorAll('button').length + x.querySelectorAll('input').length;
      if (many && !x.matches('button')) { const l = [...x.querySelectorAll('input'), ...x.querySelectorAll('button')]; l.forEach((q, i) => rows.push([q, at(left + 8 + (i % 4) * 92, y + (i >> 2) * ITEM, 88, ITEM)])); y += Math.ceil(l.length / 4) * ITEM; }
      else { rows.push([x, at(left + 6, y, 228, small ? 28 : ITEM)]); y += small ? 28 : ITEM; } } return y; };
    const end = lay(pop, top + 6);
    return e === pop ? at(left, top, Math.min(400, wide - 16), Math.min(high - 16, end - top + 6)) : rows.find(([x]) => x === e || x.contains(e))?.[1] || at(left, top, 100, 36);
  }
  // The arranger positions cells in bars so zoom can resize them without repainting.
  // Resolve its two CSS lengths here, including the gap and minimum hit width.
  function length(/** @type {GlassNode} */ e, /** @type {string} */ value) {
    if (!String(value).includes('var(--bar)')) return px(value);
    const m = /^(?:max\(([\d.]+)px, )?calc\(var\(--bar\) \* ([\d.e+-]+)(?: - ([\d.]+)px)?\)\)?$/i.exec(value);
    if (!m) throw Error('Unknown bar length: ' + value);
    const bar = px(present(e.closest('.lane')).style.getPropertyValue('--bar'));
    const n = bar * Number(m[2]) - px(m[3]);
    return m[1] ? Math.max(px(m[1]), n) : n;
  }
  /** @returns {DeskRect} */
  function rect(/** @type {GlassNode} */ e) {
    if (e.closest('.pl-pop')) return menuAt(e);
    const up = () => (e.parentElement ? rect(e.parentElement) : at(0, 0, wide, high));
    if (e === box || e.matches('.surface')) return at(BOX.x, BOX.y, BOX.w, BOX.h);
    if (!e.closest('.surface')) return up();
    const { style } = e, left = length(e, style.left ?? style.getPropertyValue('left')), w = length(e, style.width ?? style.getPropertyValue('width'));
    if (e.matches('.left')) return at(BOX.x, BOX.y, heads(), BOX.h);
    if (e.matches('.lane')) return at(barsLeft(), BOX.y, w, BOX.h);
    if (e.parentElement?.matches('.lane')) return at(barsLeft(), rowAt(e), w || px(e.parentElement.style.getPropertyValue('width')), rowHigh(e));
    if (e.parentElement?.matches('.left')) return at(BOX.x, rowAt(e), heads(), e === e.parentElement.children[0] ? rulerHigh() : rowHigh(e));
    if (e.closest('.ruler')) { const [y, h] = ruled(e), x = e.closest('.lp') && e !== e.closest('.lp') ? null : barsLeft();
      if (x == null) { const r = rect(present(e.parentElement)); return at(e.dataset.end === 'to' ? r.left + r.width - 9 : r.left, r.top, 9, 18); }
      return at(x + left, BOX.y + y, w || (e.matches('.grip') ? 12 : 42), h); }
    if (e.matches('.dotp')) return at(up().left + left - 12, up().top + px(style.top) - 12, 24, 24);
    const row = e.closest('.left')?.children.find(x => x.contains(e));
    if (row) { // (a head: its buttons from the right, above, and mute and its like under the name)
      const r = rect(row), l = [...row.querySelectorAll('button'), ...row.querySelectorAll('[role=slider]')], i = Math.max(0, l.findIndex(x => x === e || x.contains(e) || e.contains(x))), under = !!e.closest('.keys');
      return e.matches('.name') ? at(r.left + 48, r.top + 6, 130, 24) : at(under ? r.left + 48 + i % 3 * (TAP + 3) : r.left + r.width - 6 - (l.length - i) * (TAP + 4), under ? r.top + 32 : r.top + 6, TAP, TAP);
    }
    if (left || w) return at(up().left + left, up().top + (e.matches('.cell') ? 2 : 0), w || up().width, e.matches('.cell') ? up().height - 5 : rowHigh(e) || up().height);
    return up();
  }
  Object.assign(Thing.prototype, {
    /** @this {GlassNode} */
    getBoundingClientRect() { const r = rect(this); return { ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top }; }, scrollIntoView() {},
    /** @this {GlassNode} */
    click() { doc.send(this, new win.Event('click', { detail: 0 })); } });
  for (const [k, of] of Object.entries(Object.freeze({offsetWidth:"width", clientWidth:"width", offsetHeight:"height", clientHeight:"height"}))) Object.defineProperty(Thing.prototype, k, { get() { return rect(this)[of === 'height' ? 'height' : 'width']; }, set() {}, configurable: true });
  // (a style that is written as a property and one that is set are the same thing in a browser)
  for (const k of ['left', 'top', 'width', 'height', 'transform', 'opacity', 'cursor']) Object.defineProperty(doc, 'styled:' + k, { value: k, configurable: true });
  const PRESSED = '.cell, .clip4, .dotp, .curve, .grip, .sec, .secmore, .addsec, .nums, .loops, .lp, button, input, [role=slider], .xrow, .track, .head';
  /** all that is under a point, the topmost first */
  const under = (/** @type {number} */ x, /** @type {number} */ y) => {
    const pop = doc.querySelector('.pl-pop'), inside = (/** @type {GlassNode} */ e) => { const r = rect(e); return x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height; };
    if (pop && inside(pop)) return [...pop.querySelectorAll('input, button'), pop].filter(inside);
    if (!inside(box)) return [doc.body];
    const side = x < BOX.x + heads() ? '.left' : '.lane', part = present(box.querySelector(side)), over = y < BOX.y + rulerHigh(), l = part.querySelectorAll(PRESSED).filter(e => inside(e) && (!!e.closest('.ruler, .rowtop') === over));
    const ends = part.querySelectorAll('[data-end]').filter(inside), first = (/** @type {GlassNode} */ e) => (e.matches('.dotp') || e.matches('.grip') || e.matches('.secmore') ? 0 : e.matches('.xrow') || e.matches('.track') || e.matches('.head') || e.matches('.loops') || e.matches('.nums') ? 2 : 1);
    return [...ends, ...l.reverse().sort((a, c) => first(a) - first(c)), part];
  };
  doc.elementsFromPoint = under;
  doc.elementFromPoint = (/** @type {number} */ x, /** @type {number} */ y) => under(x, y)[0];
  // ---- the page's files, in the order that the page has them
  /** @type {string[]} */
  const files = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/page.json'), 'utf8')).files, list = [...FIRST, ...files.slice(0, files.indexOf('daw.js') + 1).filter(f => !SKIP.test(f)), 'daw-clips.js', 'daw-marks.js', 'daw-voice.js', 'surface-bars.js', 'right-click.js'];
  win.PointerEvent = win.MouseEvent = win.Event;
  win.DOMRect = class { constructor(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ width, /** @type {number} */ height) { Object.assign(this, { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }); } };
  win.S88Later = { ran: () => true, told: [], waits: () => false, need() {}, sure: async () => {} };
  for (const f of list) vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', f), 'utf8'), win, { filename: path.join(ROOT, 'ui', f) });
  for (const n of ['S88FilterBox', 'S88EnvelopeBox']) win[n] ||= { lend() {} };
  for (const n of ['S88DawMixer', 'S88DawDevices']) win[n] ||= () => ({});
  box = doc.createElement('div');
  const all = doc.createElement('div');
  all.setAttribute('id', 'daw');
  all.setAttribute('class', 'pl');
  all.append(box);
  doc.body.append(all);
  /** @type {DeskView} */ let page;
  let painted = 0;
  const paint = () => { if (!page) return; ++painted; const l = page.arrange(box); box.replaceChildren(...l); const s = surface(); s.scrollTop = down; s.scrollLeft = Math.max(0, U().from * page.barWide(box)); };
  let down = 0;
  /** @type {string[]} */
  const said = [], say = window.S88Host.say;
  window.S88Host.say = (...a) => { said.push(String(a[0])); return say?.(...a); };
  U().from = 0;
  page = await win.S88Daw.lend(paint);
  page.keep = f => f();
  // (what the page round the song adds, ui/surface.js: what is said of a track's sound, and the places it can go to)
  Object.assign(page, { trackSaid: () => null, enter() {}, leave() {}, openPlace() {}, groupName: (/** @type {number} */ i) => 'Group ' + (i + 1), busName: (/** @type {string} */ id) => id, isEmpty: () => false, track: () => page.sceneAt && window.S88.song.tracks[U().t] });
  page.moves = win.S88DawMoves(page);
  page.marks = win.S88DawMarks(page);
  const bars = win.S88SurfaceBars.make(page);
  bars.show({ box, draw: paint, view: () => box, down() {} });
  window.S88App.nav = { ...window.S88App.nav, bars: by => bars.zoom(by) };
  U().docked = true; U().shut = shut;
  paint();

  // ======================================================================= the hand
  const { hand } = C, me = g.hand(kind), pause = (ms = 700) => g.wait(ms);
  hand.clear();
  /** @type {GlassNode|undefined} */ let on;
  /** @type {DeskPointer} */ let from;
  /** what a browser does of a pointer on the page: a press, the way, a click where it comes up on what it went down on */
  const held = (/** @type {DeskPointer} */ e) => ({ shiftKey: !!e.shiftKey, altKey: !!e.altKey, metaKey: !!e.metaKey, ctrlKey: !!e.ctrlKey }); // (whose finger it is, the glass says)
  const pointer = () => ({
    down(/** @type {DeskPointer} */ e) { on = under(e.clientX, e.clientY)[0]; from = e; me.down(on, e.clientX, e.clientY, held(e)); },
    move(/** @type {DeskPointer} */ e) { me.move(e.clientX, e.clientY, held(e), 1); },
    up(/** @type {DeskPointer} */ e) {
      const was = on; me.up(held(e)); on = undefined;
      const over = under(e.clientX, e.clientY)[0], still = Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) < 10;
      if (was?.isConnected && (still || over === was)) doc.send(was, new win.Event('click', { detail: 1, pointerType: kind, clientX: e.clientX, clientY: e.clientY, button: 0, shiftKey: !!e.shiftKey, altKey: !!e.altKey, metaKey: !!e.metaKey }));
    },
    twice(/** @type {DeskPointer} */ e) { doc.send(under(e.clientX, e.clientY)[0], new win.Event('dblclick', { detail: 2, clientX: e.clientX, clientY: e.clientY, button: 0 })); },
    menu(/** @type {DeskPointer} */ e) { if (phone) { me.down(under(e.clientX, e.clientY)[0], e.clientX, e.clientY); g.wait(560); me.up(); return; }
      const on = under(e.clientX, e.clientY)[0]; me.down(on, e.clientX, e.clientY, { button: 2 }); me.up({ button: 2 }); doc.send(under(e.clientX, e.clientY)[0], new win.Event('contextmenu', { clientX: e.clientX, clientY: e.clientY, button: 2 })); },
  });
  const middle = (/** @type {DeskRect} */ r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }), row = (/** @type {number} */ t) => box.querySelector(`.track[data-t="${t}"]`), curveOf = (/** @type {string} */ id) => laneRows().find(q => q.id === id)?.el;
  /** the lines that are shown, each with its element: the page lays them in the song's order */
  const laneRows = () => box.querySelectorAll('.curve').map(el => ({ el, id: el.dataset.lane })).filter(q => q.id);
  const SEEN = { box: () => ({ x: BOX.x + heads(), y: BOX.y + rulerHigh(), w: BOX.w - heads(), h: BOX.h - rulerHigh() }), relative(/** @type {DeskPoint|null|undefined} */ p) { const q = this.box(); return p ? { x: p.x - q.x, y: p.y - q.y } : null; } };
  /** the clip that plays at a bar of a track, and which of its ends */
  const clip = (/** @type {DeskPlace} */ q) => q.t == null ? undefined : page.TR.hand.clips(q.t).find(c => q.bar >= c.from - 1e-6 && q.bar < c.to - 1e-6);
  function placed(/** @type {DeskPlace} */ q) {
    const x = (/** @type {number} */ bar) => barsLeft() + bar * U().ppb;
    if (q.lane != null) { const el = curveOf(q.lane), p = el?.at?.point(q.bar, q.val); if (!el || !p) return null; const r = rect(el); return { x: r.left + p.x, y: r.top + p.y }; }
    if (q.t != null) { const el = row(q.t), r = el && rect(el), c = clip(q), edge = EDGE; return r && { x: q.end && c ? (q.end === 'from' ? x(c.from) + edge : x(c.to) - edge) : x(q.bar) + (q.on ?? 6), y: r.top + 34 }; }
    return null;
  }
  const scroll = (/** @type {number} */ x, /** @type {number} */ y) => { const s = surface(), most = Math.max(0, present(box.querySelector('.lane')).children.reduce((v, e) => v + rowHigh(e), 0) - BOX.h); down = s.scrollTop = Math.max(0, Math.min(most, down + y)); if (x) { bars.moved(null, Math.max(0, Math.min(bars.last(box), U().from + x / page.barWide(box)))); } };
  hand.put('song', { ...pointer(), box: SEEN.box, point: (/** @type {DeskPlace} */ q) => SEEN.relative(placed(q)), place: p => ({ x: p.x, y: p.y }), scroll,
    // (about what is between the fingers, as the page's own pinch is)
    pinch(by, p) { const x = p.x, bar = U().from + x / page.barWide(box); C.exec('song.zoom', { by }); bars.moved(null, Math.max(0, Math.min(bars.last(box), bar - x / page.barWide(box)))); } });
  hand.put('ruler', { ...pointer(), scroll, box: () => ({ x: BOX.x + heads(), y: BOX.y, w: BOX.w - heads(), h: rulerHigh() }),
    point: (/** @type {DeskPlace} */ q) => {
      const z = { x: BOX.x + heads(), y: BOX.y }, el = q.part != null && box.querySelector(q.end ? `[data-k="grip${q.part}"]` : `[data-k="sec${q.part}"]`), X = (/** @type {number} */ bar) => barsLeft() + bar * U().ppb - z.x;
      if (q.part != null) { if (!el) return null; const r = rect(el); return { x: (q.end ? r.left + r.width / 2 : r.left + Math.min(10, r.width / 2)) - z.x, y: r.top + Math.min(12, r.height / 2) - z.y }; }
      return { x: X(q.loop ?? q.bar), y: q.loop != null ? 9 : q.parts ? 50 : 29 };
    } });
  const EDGE = phone ? 9 : 4, worded = (/** @type {GlassNode} */ e) => (e.querySelector('span')?.textContent || e.textContent).replace(/…$/, '');
  /** any button that is seen, by its key in the page */
  const button = (/** @type {string} */ k) => { const e = doc.querySelector(`[data-k="${k}"]`); if (!e) return null; const side = !!e.closest('.left, .lane') && !e.closest('.ruler, .rowtop'); hand.put(k, { ...pointer(), scroll, box: () => (side ? { x: BOX.x, y: BOX.y + rulerHigh(), w: BOX.w, h: BOX.h - rulerHigh() } : { x: 0, y: 0, w: wide, h: high }), point: () => { const p = middle(rect(present(doc.querySelector(`[data-k="${k}"]`)))); return side ? { x: p.x - BOX.x, y: p.y - BOX.y - rulerHigh() } : p; } }); return k; };
  const d = {
    ...b, phone, hand, page, box, doc, win, said, U: U(), pause, clip, laneRows, redraw: paint, wide: BOX.w - heads(), get painted() { return painted; },
    /** press one of the page's buttons, scrolled to if it is out of sight */
    press(/** @type {string} */ k, /** @type {DeskKeys|undefined} */ keys = undefined) { if (!button(k)) return hand.press(k); hand.reach(k); const r = hand.press(k, undefined, keys); pause(); return r; },
    has: (/** @type {string} */ k) => !!doc.querySelector(`[data-k="${k}"]`),
    /** the menu that is open, as it reads */
    items: () => doc.querySelector('.pl-pop')?.querySelectorAll('button').map(worded) || [],
    /** a line of the menu that is open is pressed, by its words */
    pick(/** @type {string} */ words) {
      const find = () => doc.querySelector('.pl-pop')?.querySelectorAll('button').find(e => worded(e) === words), e = find();
      if (!e) { hand.press('menu > ' + words); return { ok: false, why: `There is no ${words} in ${d.items().join(', ') || 'no menu'}` }; }
      if (e.getAttribute('disabled') != null) return { ok: false, why: words + ' is off' };
      hand.put('menu > ' + words, { ...pointer(), box: () => ({ x: 0, y: 0, w: wide, h: high }), point: () => middle(rect(present(find()))) });
      const r = hand.press('menu > ' + words); pause(); return r;
    },
    /** a line of the menu that is open, by the page's own name for its words (ui/locales): so a row may be worded anew, and one that is gone is missed */
    row(/** @type {string} */ id) { const words = win.S88L10n.t(id); if (words === id) throw Error('The page has no words called ' + id); return d.pick(words.replace(/…$/, '')); },
    /** something is typed in the field that is open, and Enter */
    type(/** @type {string} */ text) { const i = doc.querySelector('.pl-pop input'); if (!i) return { ok: false, why: 'There is nowhere to type' }; return hand.saw({ hand: 'type', on: 'keyboard', by: text }, () => { i.value = text; doc.send(i.closest('form'), new win.Event('submit', {})); pause(); return { ok: true }; }); },
    /** the menu that stays open is shut: Escape, or a finger beside it */
    shut() { if (!d.items().length) return; if (!phone) return d.key('escape'); hand.put('beside', { ...pointer(), box: () => ({ x: 0, y: 0, w: wide, h: BOX.y }) }); hand.press('beside'); pause(); },
    /** a key: 'cmd+d', 'shift+arrowright' */
    key(/** @type {string} */ keys) { const l = keys.split('+'), key = { space: ' ', left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', delete: 'Delete', enter: 'Enter', escape: 'Escape' }[l.at(-1) ?? ''] || l.at(-1) || '';
      return hand.saw({ hand: 'key', on: 'keyboard', by: keys }, () => { g.key(key, { metaKey: l.includes('cmd'), shiftKey: l.includes('shift'), altKey: l.includes('alt'), code: /^[a-z]$/.test(key) ? 'Key' + key.toUpperCase() : key }); pause(); }); },
    /** a place on the song is reached and pressed, or dragged from one to another */
    at(/** @type {DeskPlace} */ q, /** @type {DeskKeys|undefined} */ keys = undefined) { hand.reach('song', q); const r = hand.press('song', q, keys); pause(); return r; },
    twice(/** @type {DeskPlace} */ q) { hand.reach('song', q); const r = hand.twice('song', q); pause(); return r; },
    rest(/** @type {string} */ on, /** @type {DeskPlace|undefined} */ q) { if (q == null) button(on); hand.reach(on, q); const r = hand.rest(on, q); pause(); return r; },
    drag(/** @type {DeskPlace} */ q, /** @type {DeskPlace} */ to, /** @type {DeskKeys} */ keys, /** @type {object[]} */ via) { // (a finger takes hold of the clip that is chosen already, so that it can scroll over the others)
      const c = phone && q.t != null && clip(q), mark = U().mark; if (c && q.t != null && !(mark?.t === q.t && mark.at >= c.from && mark.at < c.to)) d.at({ t: q.t, bar: q.end === 'to' ? c.to : c.from, on: q.end === 'to' ? -22 : 14 });
      if (q.end) to = { ...to, on: q.end === 'to' ? -EDGE : EDGE }; // (it goes as far as the hand does, wherever on it the hand is)
      for (const p of [q, to]) hand.reach('song', p); const r = hand.drag('song', q, to, keys, via); pause(); return r; },
    rule(/** @type {DeskPlace} */ q, /** @type {DeskPlace} */ to, /** @type {DeskKeys} */ keys) { hand.reach('ruler', q); if (to) hand.reach('ruler', to); const r = to ? hand.drag('ruler', q, to, keys) : hand.press('ruler', q, keys); pause(); return r; },
    weigh: (/** @type {DeskHand['log']} */ l) => hand.friction(l),
  };
  return d;
}
module.exports = { songDesk };
