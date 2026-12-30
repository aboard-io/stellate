// THE PAGE ITSELF, WITH NO PAGE LOADED: the scripts of ui/page.json run on the glass of tests/gestures, on the song of the headless
// app. The rows of the song, the dock, the mixer, the cards of the devices, the chips of the LFOs and the finder draw themselves here
// as they do in the page, and a hand works them by their names. No rule of theirs is written here: only how large things are, from the
// page's own style sheets, so that how far the hand goes can be told.
//   const p = await page({ phone: true })
//   await p.press('dock.mixer'); await p.turn('t3', 70); await p.pick('mx.menu', /group/i); await p.carry('mover.2', 'cutoff')
// ui/kit/seen.js, the page's own, writes each motion into C.hand with the commands that came of it.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { begin } = require('./session.cjs');
const ui = path.join(__dirname, '../../ui'), read = (/** @type {string} */ f) => fs.readFileSync(path.join(ui, f), 'utf8');
const noop = () => {}, none = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
// (what the stage puts together itself, and what draws the world, the lessons and the pictures)
const NOT_HERE = /\.mjs$|^surface|^feedback|^home|^atlas|^chapter/;

/** @typedef {{h?:number|null,w?:number,row?:boolean,pad?:number,gap?:number,scroll?:"x"|"y",said?:boolean}} Size */
// HOW LARGE THINGS ARE: [what, { w, h, row, wrap, pad, gap }]. The last that fits is the one. What has no size shares what is left.
/** @type {[string, Size][]} */
const DESK = [
  ['*', { h: 24 }], ['i, u, em, small, svg, path, canvas, .lvl, .marks, .nolvl', { w: 12, h: 12 }],
  ['.rg', { h: 36, row: true }], ['.rg.up', { row: false }], ['.rg output', { w: 48 }], ['.rg-way', { w: 1, h: 6 }], [':is(.panr, .mxs) .rg output, .rg.up output', { w: 1, h: 0 }],
  ['.app', { row: true }], ['.finder', { w: 252, h: null }], ['.main', { h: null }],
  ['.song', { h: null }], ['.song > .surface', { h: null, scroll: 'y' }], ['.arr', { h: 540, row: true }], ['.song .left', { w: 230, h: null }], ['.rowtop', { h: 48, row: true }], ['.song .lane', { h: null }], ['.head', { h: 60, row: true }], ['.head > *', { h: null }],
  ['.dockhead', { h: 42, row: true }], ['.dktabs', { w: 210, h: 42, row: true }], ['.dkof', { w: 160 }], ['.mvbar', { row: true }], ['.pl-seg', { w: 78, row: true }], ['.dktools', { w: 260, row: true }],
  ['.draw', { h: 372 }], ['.mxwrap', { h: 372, row: true, pad: 6, gap: 6 }], ['.mxwrap > .body', { h: null, w: 0 }],
  ['.mxall', { h: null, row: true, gap: 3, scroll: 'x' }], ['.mxbuses', { w: 372, h: null, row: true, gap: 3, scroll: 'x' }], ['.mxlast', { w: 114, h: null, row: true }], ['.mxst', { w: 108, h: null }], ['.mxst.ofkit', { w: 84 }],
  ['.mxi', { row: true }], ['.mxi .on', { w: 18 }], ['.mxr.out', { h: 24 }], ['.mxgo', { h: 48, row: true, scroll: 'x' }], ['.mxs, .panr', { h: 30 }], [':is(.panr, .mxs, .mxi) .rg', { h: 24 }], ['.mxst .keys', { h: 30, row: true }], ['.mxf', { h: null, row: true }], ['.mxf *', { h: null }],
  ['.body', { h: null, row: true, gap: 12, pad: 12, scroll: 'x' }], ['.card, .g-el', { h: null, w: 150 }], ['.dvplus', { w: 30 }],
  ['header, h3, .fst-top', { h: 30, row: true }], ['.g-secs, .g-in', { h: null, row: true }], ['.g-sec, .g-cells, .g-body, .g-body > *', { h: null }],
  ['.found, .space', { h: null, scroll: 'y' }], ['[role=option]', { h: 30 }],
  ['.room', { h: null, scroll: 'y' }], ['.vthings, .vid-strip', { h: null, scroll: 'y' }], ['.stage', { h: null, w: 480 }], ['.vset, .vside', { h: null }],
  ['.pl-pop', { w: 260, h: null, scroll: 'y' }], ['.pl-pop *', { h: 30 }],
];
// (a finger wants 48, and one thing is open at a time)
/** @type {[string, Size][]} */
const PHONE = [...DESK.map(/** @returns {[string,Size]} */ ([q, o]) => [q, o.h === 24 || o.h === 30 ? { ...o, h: 48 } : o]),
  ['.song, .draw, .mxwrap', { h: null }], ['.finder', { h: null }], ['.dockhead', { h: 48 }], ['.mvbar', { w: 390 }], ['.mxwrap', { row: false, scroll: 'y' }], ['.mxall.lines', { row: false, scroll: 'y' }], ['.mxln', { h: 60, row: true }], ['.mxtop', { h: 48, row: true }], ['.mxst', { w: 390, h: 462 }], ['.body', { row: false, scroll: 'y', pad: 6, gap: 6 }],
  ['.card, .g-el', { w: 378, h: 330 }], ['.dvplus', { h: 48 }]];

// (what the style sheets do not show)
const UNSEEN = '.rg-in, .rg-strip > output', AT_DESK = ', .dockhead .mvchip.one', ON_PHONE = ', .dockhead .mvchip.lfo, .dockhead .mvchip.more';

/** @param {{phone?:boolean, song?:((b:DeskSession)=>Promise<void>)|null, title?:string}} [options] */
async function page({ phone = false, song = null, title = '' } = {}) {
  const b = await begin(), { deskGlass } = await import('./glass.mjs');
  const more = Object.fromEntries(Object.getOwnPropertyNames(global)
    .filter(k => /^(S88|VSE88|s88)/.test(k)).map(k => [k, Reflect.get(global, k)]));
  const wide = phone ? 390 : 1440, high = phone ? 844 : 900;
  /** @type {Map<string,string>} */
  const kept = new Map();
  const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h });
  Object.assign(more, {
    innerWidth: wide, innerHeight: high, devicePixelRatio: 1, setInterval: noop, clearInterval: noop, scrollTo: noop,
    matchMedia: (/** @type {string} */ q) => ({ matches: phone && /coarse|max-width/.test(q), addEventListener: noop, removeEventListener: noop }),
    MutationObserver: none, IntersectionObserver: none, ResizeObserver: none,
    CSS: { escape: (/** @type {string} */ s) => String(s).replace(/([^\w-])/g, '\\$1'), supports: () => false },
    localStorage: { getItem: (/** @type {string} */ k) => kept.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => kept.set(k, String(v)), removeItem: (/** @type {string} */ k) => kept.delete(k) },
    location: { hash: '', search: '', href: '' }, navigator: { language: 'en', platform: '', userAgent: '' }, history: { replaceState: noop },
    URLSearchParams, URL, structuredClone, fetch: global.fetch, Blob, queueMicrotask, AbortController,
    DOMRect: class { constructor(/** @type {[number,number,number,number]} */ ...a) { Object.assign(this, box(...a)); } }, __JUCE__: true });
  const g = deskGlass(more), W = g.win, Node = W.Node;
  /** @type {string[]} */ const faults = [];
  W.document.getElementsByClassName = c => g.root.querySelectorAll('.' + c);
  // (a canvas is drawn on, and nobody looks)
  /** @type {() => void} */
  const brush = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : brush, set: () => true, apply: () => brush });
  Object.assign(Node.prototype, { scrollLeft: 0, scrollTop: 0 });
  Node.prototype.getContext = () => brush;
  Node.prototype.toDataURL = () => 'data:,';
  Node.prototype.animate = () => ({ cancel: noop, finished: Promise.resolve() });
  /** @type {(k:string, of:(r:DeskRect,e:GlassNode)=>number)=>void} */
  const size = (k, of) => Object.defineProperty(Node.prototype, k, { get() { const r = this.getBoundingClientRect(); return of(r, this); }, configurable: true });
  size('clientWidth', r => r.width); size('clientHeight', r => r.height); size('offsetWidth', r => r.width); size('offsetHeight', r => r.height);
  size('scrollWidth', (r, e) => Math.max(r.width, e.long?.[0] || 0)); size('scrollHeight', (r, e) => Math.max(r.height, e.long?.[1] || 0));
  const style = W.getComputedStyle; W.getComputedStyle = (/** @type {GlassNode} */ e) => ({ paddingLeft: '0', paddingRight: '0', paddingTop: '0', paddingBottom: '0', fontSize: '16px', getPropertyValue: (/** @type {string} */ k) => k === '--mod' ? phone ? '7.5' : '6' : '', ...style(e) });
  // (a script that is asked for later is run, and says that it was)
  const plain = Node.prototype.append;
  Node.prototype.append = function (...l) {
    plain.apply(this, l);
    for (const e of l) if (e?.tagName === 'SCRIPT') {
      const f = String(e.src || e.getAttribute('src')).replace(/[?#].*/, '');
      // (the columns and the previews of the finder are drawings: its first list and its search are here without them)
      if (!/\.mjs$|^library-(source|view)/.test(f)) try { vm.runInContext(read(f), W, { filename: f }); } catch (x) { faults.push(f + ': ' + (x instanceof Error ? x.message : String(x))); }
      setImmediate(() => e.dispatchEvent(new W.Event('load')));
    } else if (e?.tagName === 'LINK') setImmediate(() => e.dispatchEvent(new W.Event('load')));
  };
  Node.prototype.appendChild = function (e) { this.append(e); return e; };
  for (const f of ['faults.js', 'music-labels.js', 'keymaps.js', 'kit/frames.js', ...JSON.parse(read('page.json')).files]) {
    if (NOT_HERE.test(f)) continue;
    try { vm.runInContext(read(f), W, { filename: f }); } catch (e) { faults.push(f + ': ' + (e instanceof Error ? e.message : String(e))); }
  }
  // (a part of the page that is not there is a fault to be told, not a riddle later)
  if (!W.S88Daw) throw Error('the page did not start: ' + faults.slice(0, 5).join(' | '));
  if (song) await song(b); else await b.C.run('song.init');

  const { el } = g, make = (/** @type {string} */ tag, /** @type {string} */ cls) => { const e = el(tag); e.setAttribute('class', cls); return e; };
  const app = make('div', 'app pl surface' + (phone ? ' small' : '')), main = make('div', 'main'), rows = make('div', 'song'), draw = make('div', 'draw');
  const sky = make('div', 'sky'); g.root.append(app); app.append(main);
  /** @type {DeskView} */ let G;
  /** @type {DeskDock} */ let dock;
  /** @type {DeskFinder} */ let finder;
  /** @type {DeskBar} */ let bar;
  // ---- where things are
  const RULES = phone ? PHONE : DESK, rule = (/** @type {GlassNode} */ e) => {
    /** @type {Size} */
    const o = {};
    for (const [q, r] of RULES) if (e.matches(q)) { Object.assign(o, r); o.said = q !== '*' && r.h != null; }
    return o;
  };
  const px = (/** @type {string|undefined} */ v) => { const m = /^(?:0 0 )?(-?[\d.]+)px$/.exec(v || ''); return m ? Number(m[1]) : null; };
  const shown = (/** @type {GlassNode} */ e) => !e.hidden && !e.hasAttribute('hidden') && !e.classList.contains('left-out') && e.style.display !== 'none' && !e.matches(UNSEEN + (phone ? ON_PHONE : AT_DESK));
  const kids = (/** @type {GlassNode} */ e) => e.children.filter(k => shown(k) && !k.matches('.pl-pop'));
  /** @type {(e:GlassNode)=>number} */
  const tall = (/** @type {GlassNode} */ e) => { const o = rule(e), k = kids(e); if (o.h != null && (o.said || !k.length)) return o.h; return k.length ? o.row ? Math.max(...k.map(tall)) : k.reduce((n, x) => n + tall(x), 0) : o.h ?? 0; };
  /** E has this room, and gives it to what is in it */
  function put(/** @type {GlassNode} */ e, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
    e.box = box(x, y, w, h); const o = rule(e), l = kids(e); if (!l.length) return;
    const pad = o.pad || 0, gap = o.gap || 0, W0 = w - 2 * pad, H0 = h - 2 * pad, at = (/** @type {GlassNode} */ k) => px(k.style.props.flex) ?? px(k.style.props.width);
    x += pad - (o.scroll === 'x' && e.scrollLeft || 0); y += pad - (o.scroll === 'y' && e.scrollTop || 0);
    if (e.matches('.g-cells')) { // (the page has said which cell each is in)
      const cells = l.map(/** @returns {[number,number,number,number]} */ k => {
        const [row = 1, col = 1, height = 1, width = 1] = String(k.style.gridArea || '').split('/').map(v => parseInt(v.replace('span', ''), 10) || 1);
        return [row, col, height, width];
      }), C1 = Math.max(...cells.map(c => c[1] + Math.max(1, c[3]) - 1)), R1 = Math.max(...cells.map(c => c[0] + Math.max(1, c[2]) - 1));
      l.forEach((k, i) => { const cell = cells[i]; if (!cell) return; const [r, c, d, s] = cell; put(k, x + (c - 1) * W0 / C1, y + (r - 1) * H0 / R1, W0 * Math.max(1, s) / C1, H0 * Math.max(1, d) / R1); }); return;
    }
    const own = l.map(k => { const r = rule(k); if (o.row) return at(k) ?? (k.matches('.card, .g-el') && kids(k).length ? kids(k).filter(q => !q.matches('header')).flatMap(q => q.matches('.g-secs') ? kids(q) : [q]).reduce((n, q) => n + (at(q) || 0), 0) || r.w : r.w) ?? null; return r.h != null ? tall(k) : null; });
    const room = (o.row ? W0 : H0) - gap * (l.length - 1), used = own.reduce((/** @type {number} */ n, v) => n + (v || 0), 0), free = own.filter(v => v == null).length;
    const each = free ? Math.max(o.row ? 24 : o.scroll ? 120 : 24, (room - used) / free) : 0; let go = 0;
    l.forEach((k, i) => { const v = own[i] ?? each; if (o.row) put(k, x + go, y, v, H0); else put(k, x, y + go, W0, v); go += v + gap; });
    if (o.scroll) e.long = o.row ? [go + 2 * pad, h] : [w, go + 2 * pad];
  }
  function lay() {
    if (finder) { finder.el.hidden = finder.shut; if (phone && !finder.shut) rows.hidden = draw.hidden = true; } // (on a phone it is one of the tabs)
    put(app, 0, 0, wide, high);
    for (const m of g.root.querySelectorAll('.pl-pop')) put(m, parseFloat(m.style.left) || 8, parseFloat(m.style.top) || 8, 260, Math.min(high - 40, kids(m).reduce((n, k) => n + Math.max(30, tall(k)), 0)));
  }

  const { C } = b, U = () => G.U;
  const paint = () => {
    if (!bar) return;
    G.TR.mend(); G.keep(() => {
      const seen = phone ? finder.shut && dock.now() === 'tracks' : true;
      if (seen) { rows.hidden = false; rows.replaceChildren(...G.TR.arrange(rows)); } else { rows.hidden = true; rows.replaceChildren(); }
      draw.hidden = U().shut || phone && !finder.shut || !!room; rows.hidden ||= !!room; lay(); // (the cards ask how much room there is)
      if (U().shut) draw.replaceChildren();
      else if (U().tab === 'video') G.work('video', draw); // (a window over the song: the page's own cards)
      else if (U().tab === 'mix') G.MX.draw(draw);
      else if (/^(sound|mods|effects)$/.test(U().tab)) G.DV.draw(draw, null, U().tab);
      else draw.replaceChildren();
    });
    dock.paint(); bar.again(); room?.view?.paint?.(); lay();
  };
  /** the room that is over the song: its own files, on the page's own song */
  /** @type {{id:string, box:GlassNode, view:DeskRoom|null}|null} */
  let room = null;
  const enter = async (/** @type {string} */ id) => {
    leave(); const box = make('div', 'room'); main.append(box); room = { id, box, view: null }; paint();
    try { room.view = await W.S88Rooms.mount(id, box, G); } catch (e) { faults.push(id + ': ' + (e instanceof Error ? e.stack : String(e))); }
    paint();
  };
  const leave = () => { if (!room) return; room.view?.close?.(); room.box.remove(); room = null; paint(); };
  G = await W.S88Daw.lend(paint);
  const S = () => b.M.song;
  // (what ui/surface.js says of itself, as start() there does)
  G.browse = W.S88Browse(G); const openSong = G.openSong;
  Object.assign(G, { paint, tick: 0, enter, leave, openPlace: noop, openClip: noop, handAt: noop, onMap: () => false, shelvesChanged: noop, trackSaid: () => '',
    openSong: (/** @type {unknown[]} */ ...a) => { const r = openSong(...a); paint(); return r; }, heardNow: () => finder?.paint(),
    isEmpty: () => S().tracks.every(tr => !tr.clips?.length && tr.patterns.every(q => !q.notes.length)), track: () => S().tracks[U().t] || S().tracks[0],
    find: (/** @type {string} */ id) => finder.open(id, ''), toSounds: (/** @type {number} */ t) => { if (t != null) U().t = t; finder.replace(G.track().mode === 3 ? 'sounds.drum-kits' : 'sounds'); } });
  U().toSounds = G.toSounds;
  // (what lies over the song: the video, as ui/surface.js opens it)
  W.S88App.nav = { ...W.S88App.nav, open: (/** @type {string} */ tab) => { if (/^room:/.test(tab)) return enter(tab); leave(); U().tab = tab; U().shut = false; if (phone && !finder.shut) finder.close(); paint(); return undefined; } };
  W.S88MidiKnobs?.dress(G); G.moves = W.S88DawMoves(G); G.marks = W.S88DawMarks(G);
  finder = W.S88Finder(G, { pictures: null, chapters: () => [], enter: noop, own: () => [], dirty: noop, rooms: () => [], room: () => { if (phone) paint(); else lay(); }, show: noop, open: noop, done: (/** @type {boolean} */ gone) => { if (gone && phone) finder.close(); }, drag: noop });
  (phone ? main : app).append(finder.el); G.movers = W.S88ModBar(G);
  dock = W.S88DawDock(G, { isPhone: () => phone, isWhole: () => false, whole: noop, browser: (/** @type {boolean} */ on) => on ? finder.open(null) : !finder.shut,
    song() { if (!finder.shut) finder.close(); U().shut = true; paint(); }, open(/** @type {string} */ tab) { if (phone && !finder.shut) finder.close(); G.TR.openAt(tab, U().t); }, close() { U().shut = true; paint(); } });
  Object.assign(U(), { tab: 'sound', shut: phone, docked: true });
  main.append(...(phone ? [] : [rows])); main.append(sky);
  W.S88Feedback ||= { told() {}, buttons: () => [] }; // (what sends us a word draws itself, and is not needed)
  bar = W.S88DawBar(G, { side: { on: () => !finder.shut, turn: () => finder.shut ? finder.open(null) : finder.close() }, view: () => 'classic', go: noop });
  bar.view(sky); main.prepend(sky); dock.view(main); main.append(...(phone ? [rows] : []), draw); if (phone) main.append(finder.el);
  let there = false; G.browse.ready().then(() => { there = true; }, e => { faults.push('browse: ' + (e instanceof Error ? e.stack : String(e))); there = true; }); for (let i = 0; i < 400 && !there; ++i) { await new Promise(ok => setImmediate(() => ok(undefined))); g.wait(50); }
  if (!there) faults.push('the lists were not read');

  // ---- the hand
  /** @type {{watch?:()=>void}} */ const me = {};
  const touch = phone ? 'touch' : 'mouse', hand = g.hand(touch), idle = async (n = 6) => { for (let i = 0; i < n; ++i) { await new Promise(ok => setImmediate(() => ok(undefined))); g.wait(40); } lay(); me.watch?.(); };
  /** @typedef {string|GlassNode|null|undefined} Target */
  const find = (/** @type {Target} */ on) => { if (on && typeof on === 'object') return on; const q = String(on); return g.root.querySelectorAll(`[data-k="${W.CSS.escape(q)}"]`).find(up) || null; };
  const up = (/** @type {GlassNode} */ e) => {
    /** @type {GlassNode|null} */
    let x = e;
    for (; x; x = x.parentElement) if (!shown(x)) return false;
    return e.isConnected;
  };
  /** @returns {[number,number]} */
  const mid = (/** @type {GlassNode} */ e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  /** what cannot be seen is scrolled to first, as a person must */
  async function reach(/** @type {GlassNode} */ e) {
    for (let up = e.parentElement; up; up = up.parentElement) {
      const way = rule(up).scroll; if (!up.box || !way || !up.long || (way === 'x' ? up.long[0] - up.box.width : up.long[1] - up.box.height) < 2) continue;
      const r = e.getBoundingClientRect(), q = up.getBoundingClientRect(), dx = way !== 'x' ? 0 : r.left < q.left ? r.left - q.left - 6 : r.right > q.right ? Math.min(r.left - q.left - 6, r.right - q.right + 6) : 0, dy = way !== 'y' ? 0 : r.top < q.top ? r.top - q.top - 6 : r.bottom > q.bottom ? Math.min(r.top - q.top - 6, r.bottom - q.bottom + 6) : 0;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      g.win.document.send(up, new W.Event('wheel', { deltaX: dx, deltaY: dy }));
      up.scrollLeft = (up.scrollLeft || 0) + dx; up.scrollTop = (up.scrollTop || 0) + dy; up.hear(new W.Event('scroll')); g.wait(220); lay();
    }
  }
  /** @returns {never} */
  function lost(/** @type {unknown} */ on) { throw Error(`${on} is not there`); }
  const names = () => [...new Set(g.root.querySelectorAll('[data-k]').filter(up).map(e => e.dataset.k))];
  const clock = () => ({ timeStamp: W.performance.now() });
  async function press(/** @type {Target} */ on, /** @type {DeskKeys} */ o = {}) {
    const e = find(on); if (!e) lost(on); await reach(e); const [x, y] = mid(e);
    // (the keys go to what is pressed first, so that what it opens can take them)
    hand.down(e, x, y, { ...clock(), ...o }); e.focus?.(); g.wait(60); hand.up(clock());
    if (e.isConnected) W.document.send(e, new W.Event(o.button === 2 ? 'contextmenu' : 'click', { clientX: x, clientY: y, button: o.button || 0, detail: 1, pointerType: touch, ...clock() }));
    await idle(); return e;
  }
  /** what a menu has, by its words, and one of them pressed */
  const menu = () => { const m = g.root.querySelectorAll('.pl-pop').at(-1); return m ? m.querySelectorAll('button, [role=option]').filter(up) : []; };
  const words = () => menu().map(e => e.textContent.trim().replace(/\s+/g, ' '));
  async function choose(/** @type {string|RegExp} */ what) { const e = menu().find(q => what instanceof RegExp ? what.test(q.textContent) : q.textContent.trim().startsWith(what)); if (!e) lost(`“${what}” in ${JSON.stringify(words())}`); return press(e); }
  async function pick(/** @type {Target} */ on, /** @type {(string|RegExp)[]} */ ...what) { await press(on); for (const w of what) await choose(w); }
  /** a slider dragged until it says VALUE: it goes the way there and mends it, as an eye and a hand do in one drag */
  async function turn(/** @type {Target} */ on, /** @type {number} */ value, /** @type {{near?:number}} */ o = {}) {
    const e = find(on); if (!e) lost(on); await reach(e);
    const s = e.matches('[role=slider]') ? e : e.querySelector('[role=slider]') || e, now = () => +(s.getAttribute('aria-valuenow') ?? s.value);
    const lo = +(s.getAttribute('aria-valuemin') ?? 0), hi = +(s.getAttribute('aria-valuemax') ?? 100), high0 = e.classList.contains('up') || s.getAttribute('aria-orientation') === 'vertical', r = s.getBoundingClientRect();
    const long = high0 ? r.height : r.width, from = (now() - lo) / (hi - lo), [mx, my] = mid(s); let x = high0 ? mx : r.left + from * r.width, y = high0 ? r.bottom - from * r.height : my;
    hand.down(s, x, y, { ...clock(), ...o }); let step = high0 ? 0 : 1;
    for (let i = 0; i < 60 && Math.abs(now() - value) > (o.near ?? 1); ++i) {
      const d = (value - now()) / (hi - lo) * long * (i ? .6 : 1) || step; if (high0) y -= Math.abs(d) < .5 ? Math.sign(d) * .5 : d; else x += Math.abs(d) < .5 ? Math.sign(d) * .5 : d;
      hand.move(x, y, clock(), 2); g.wait(16);
    }
    const got = now(); hand.up(clock()); await idle(); return got;
  }
  /** one thing carried to another and let go of there */
  async function carry(/** @type {Target} */ from, /** @type {Target} */ to) {
    const a = find(from), z = find(to); if (!a) lost(from); if (!z) lost(to); await reach(z); const [x, y] = mid(a), [u, v] = mid(z);
    hand.down(a, x, y, clock()); g.wait(30); W.document.elementFromPoint = (p, q) => under(p, q);
    hand.move(x + (u - x) / 3, y + (v - y) / 3, clock()); g.wait(30); hand.move(u, v, clock()); g.wait(60); hand.up(clock()); await idle();
  }
  const under = (/** @type {number} */ x, /** @type {number} */ y) => { let best = g.root; const look = (/** @type {GlassNode} */ e) => { for (const k of e.children) { if (!shown(k)) continue; const r = k.getBoundingClientRect(); if (k.box && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) best = k; look(k); } }; look(g.root); return best; };
  W.document.elementFromPoint = under;
  W.document.elementsFromPoint = (/** @type {number} */ x, /** @type {number} */ y) => { const l = []; for (let e = under(x,y); ; ) { l.push(e); if (!e.parentElement) break; e = e.parentElement; } return l; };
  let letters = 0;
  /** letters typed into the field that has the keys, and Return */
  async function type(/** @type {string} */ text, enter = true) {
    let e = W.document.activeElement;
    // (a field that did not take the keys by itself, as on a phone, is pressed first)
    if (!e?.matches('input, textarea') || !up(e)) {
      e = [...g.root.querySelectorAll('.pl-pop').slice(-1), finder.el, g.root].map(q => up(q) && q.querySelectorAll('input[type=search], input[type=text], textarea').find(up)).find(Boolean) || null;
      if (!e) lost('a field to type in'); await press(e);
    }
    e.value = text; letters += text.length; W.document.send(e, new W.Event('input')); await idle(8); if (enter) { await key('Enter'); if (e.isConnected && !e.closest('form')) { W.document.send(e, new W.Event('change')); await idle(); } } // (as a browser does)
  }
  /** a list of a <select>, and one of its choices */
  async function select(/** @type {Target} */ on, /** @type {RegExp} */ what) { const e = await press(on), i = e.options.findIndex(q => what.test(q.textContent)); const option = e.options[i]; if (!option) lost(`${what} in ${e.options.map(q => q.textContent).join(' | ')}`); e.selectedIndex = i; e.value = option.getAttribute('value') ?? option.textContent; W.document.send(e, new W.Event('change')); await idle(); }
  /** what the finder lists, by its words, and one of them pressed */
  const listed = () => finder.el.querySelectorAll('[role=option]').filter(up);
  async function row(/** @type {number|RegExp} */ what) { const e = typeof what === 'number' ? listed()[what] : listed().find(q => what.test(q.textContent)); if (!e) lost(`${what} in ${listed().slice(0, 12).map(q => q.textContent).join(' | ')}`); return press(e); }
  async function key(/** @type {string} */ k, o = {}) {
    const e = g.key(k, { ...clock(), ...o }), form = k === 'Enter' && !e.defaultPrevented && W.document.activeElement?.closest?.('form');
    if (form) W.document.send(form, new W.Event('submit')); // (as a browser does)
    W.document.send(W.document.activeElement, new W.Event('keyup', { key: k, ...clock() })); await idle(); }
  const view = () => [room?.id || (!U().shut && U().tab === 'video' ? 'video' : dock.now()), U().t, U().bus || '', finder.shut ? '' : 'finder'].join(' ');
  paint(); await idle();
  const result = Object.assign(me, { ...b, title, phone, G, W, g, faults, finder, dock, view, find, names, press, menu, words, choose, listed, row, pick, select, turn, carry, type, key, idle, lay, paint, enter, leave, S, log: () => C.hand.log });
  return Object.defineProperty(result, 'letters', { get: () => letters });
}
module.exports = { page };
