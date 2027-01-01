// @ts-check
// THE EARTH, DRAWN: coasts and marks on a canvas, names as buttons over it, and time as a line to drag along. It keeps nothing but what is on its way: where
// the eye is and what time it is, the state of the part says (part.js), and all that a hand does here is a command. MIT
import { earthGround } from './part.js';
import { unpacked } from './land.js';
import { CLOSEST, START, along, cardAt, hold, least, named, opening, round, seenAt } from './math.js';
import coarse from './coarse.js';

/** @typedef {import('./math.js').Eye} Eye */
/** @typedef {import('./math.js').Q} Q */
/** @typedef {import('./math.js').XY} XY */
/** @typedef {import('./math.js').Window} Window */
/** @typedef {import('../../../../../types/earth.js').Seen} Seen */
/** @typedef {{ rings: Path2D, edge: Path2D, box: Q }} Piece */
/** What an element hears. (Safari alone has the last) @typedef {{ [K in keyof HTMLElementEventMap]?: (e: HTMLElementEventMap[K]) => void } & { gesturestart?: (e: Event) => void }} Hears */

/** so many doublings from all of the earth, a card opens where there is room for it; and always the one in the middle */ const OPENS = 2, ALWAYS = 3;
const REST = 180, still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
/** A pointer's log, when there is one: command-graph's hand, or what a page has round it @type {import('../../../../../types/earth.js').EarthPointer} */ const NOBODY = { lasts() {}, end() {}, drop() {}, saw: (_, f) => f() };
const nth = (/** @type {Float64Array} */ r, /** @type {number} */ i) => /** @type {number} */ (r[i]);
/** its line, less where the map itself is cut: a shape on both sides of the date line has no coast there @param {Float64Array[]} rings */
const shore = rings => { const p = new Path2D(), cut = (/** @type {number} */ x) => x < 1e-6 || x > 1 - 1e-6; for (const r of rings) for (let i = 0, on = false; i < r.length; i += 2) { const j = (i + 2) % r.length; if (cut(nth(r, i)) && cut(nth(r, j))) { on = false; continue; } if (!on) p.moveTo(nth(r, i), nth(r, i + 1)); p.lineTo(nth(r, j), nth(r, j + 1)); on = true; } return p; };
/** @param {string} text @param {number} fine @returns {Piece[]} */
const pieces = (text, fine) => unpacked(text, fine).map(({ rings, box }) => { const p = new Path2D(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) if (i) p.lineTo(nth(r, i), nth(r, i + 1)); else p.moveTo(nth(r, i), nth(r, i + 1)); p.closePath(); } return { rings: p, edge: shore(rings), box }; });
/** @param {HTMLCanvasElement} c @param {number} w @param {number} h */
const sized = (c, w, h) => { const d = Math.min(3, globalThis.devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c.style.width = w + 'px'; c.style.height = h + 'px'; } const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g; };
/** each with its name; and a pointer that is taken away is one that is lifted @param {Hears & { pointerup: (e: PointerEvent) => void }} hear */
const all = hear => /** @type {Array<[string, EventListener]>} */ (Object.entries({ ...hear, pointercancel: hear.pointerup }));
/** its colors: --earth-land, --earth-sea, --earth-coast, --earth-ink, --earth-accent @param {Element} el */
const inks = el => { const css = getComputedStyle(el), of = (/** @type {string} */ k, /** @type {string} */ or) => css.getPropertyValue('--earth-' + k).trim() || or; return { land: of('land', '#e8e6e0'), sea: of('sea', '#f8f7f5'), coast: of('coast', '#c9c6be'), ink: of('ink', '#17181a'), accent: of('accent', '#2b45c9') }; };

/** @template {Seen} M @param {HTMLElement} el @param {import('../../../../../types/earth.js').EarthOptions<M>} o @returns {import('../../../../../types/earth.js').EarthView<M>} */
function mountEarth(el, o) {
  const canvas = document.createElement('canvas'), names = document.createElement('div'), size = o.size ?? { w: 158, h: 50 }, name = o.name ?? 'earth', p = o.pointer ?? NOBODY;
  canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;inset:0;pointer-events:none'; names.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'; names.className = 'earth-names'; const cards = document.createElement('div'); cards.style.cssText = names.style.cssText; cards.className = 'earth-wholes'; el.append(canvas, names, cards);
  let raf = 0, last = 0, gone = false, quiet = 0, /** @type {M[]} */ marks = [], key = '', /** @type {Array<1 | -1 | 0>} */ sides = [];
  /** what is seen, on its way to what the state says @type {{ eye: Eye | null, at: number, long: number }} */ const now = { eye: null, at: NaN, long: NaN };
  /** @type {Map<string, { m: M, r: number, to: number }>} */ const dots = new Map(), /** @type {Map<string, { b: HTMLButtonElement, over: HTMLElement, title: HTMLElement }>} */ labels = new Map();
  /** those that stand open now, or would if they were known: where, and what for @type {Array<{ m: M, q: Q, front: boolean, side: 1 | -1 | 2 | 0 }>} */ let open = []; let roomy = /** @type {Array<1 | -1 | 2 | 0>} */ ([]); let middle1 = '', side1 = /** @type {1 | -1 | 2 | 0} */ (0);
  /** @type {Map<string, HTMLElement>} */ const hosts = new Map(), /** how high each was, for when it comes again @type {Map<string, number>} */ highs = new Map();
  const rough = { land: pieces(coarse.land, coarse.fine), lakes: pieces(coarse.lakes, coarse.fine) }; let fine = /** @type {typeof rough | null} */ (null), asked = false;
  const win = () => ({ w: el.clientWidth, h: el.clientHeight }), wake = () => { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  /** how far it goes in so many ms */ const part = (/** @type {number} */ ms, /** @type {number} */ slow) => still() ? 1 : 1 - Math.exp(-ms / slow);

  const goOn = (/** @type {number} */ ms) => {
    const s = o.state(), w = win(), to = hold(s.eye ?? START, w), e = now.eye; let more = false;
    if (!e || !s.softly) now.eye = to; else {
      const k = part(ms, 110), dx = to.x - e.x, x = dx - Math.round(dx), z = e.z + (to.z - e.z) * k;
      // (as it comes closer the ground runs faster: what is to be in the middle goes there on a straight way)
      const f = Math.abs(to.z - e.z) < 1e-4 ? k : (2 ** -e.z - 2 ** -z) / (2 ** -e.z - 2 ** -to.z), far = Math.hypot(x, to.y - e.y) * 2 ** e.z + Math.abs(to.z - e.z) * 200;
      if (far < 0.4) now.eye = to; else { now.eye = { x: e.x + x * f, y: e.y + (to.y - e.y) * f, z }; more = true; }
    }
    if (Number.isNaN(now.at)) { now.at = s.at; now.long = s.long; }
    if (s.plays) { now.at += now.long * ms / 1000 * 0.45; more = true; } else { const k = s.held ? 1 : part(ms, 60); now.at += (s.at - now.at) * k; if (Math.abs(s.at - now.at) < s.long * 1e-3) now.at = s.at; else more = true; }
    now.long += (s.long - now.long) * (s.held ? 1 : part(ms, 60)); if (Math.abs(s.long - now.long) < s.long * 1e-3) now.long = s.long; else more = true;
    return more;
  };
  const land = (/** @type {CanvasRenderingContext2D} */ g, /** @type {Eye} */ e, /** @type {Window} */ w, /** @type {ReturnType<typeof inks>} */ ink) => {
    const s = 2 ** e.z, l = fine && e.z > 10.2 ? fine : rough, x0 = e.x - w.w / 2 / s, x1 = e.x + w.w / 2 / s, y0 = e.y - w.h / 2 / s, y1 = e.y + w.h / 2 / s;
    if (e.z > 10 && !asked) { asked = true; void import('./fine.js').then(m => { fine = { land: pieces(m.default.land, m.default.fine), lakes: pieces(m.default.lakes, m.default.fine) }; wake(); }, () => { asked = false; }); }
    for (const [some, color] of /** @type {Array<[Piece[], string]>} */ ([[l.land, ink.land], [l.lakes, ink.sea]])) for (let k = Math.floor(x0); k <= Math.floor(x1); ++k) {
      g.save(); g.translate(w.w / 2 - (e.x - k) * s, w.h / 2 - e.y * s); g.scale(s, s); g.fillStyle = color; g.strokeStyle = ink.coast; g.lineWidth = 0.8 / s; g.lineJoin = 'round';
      for (const q of some) if (q.box[0] + k < x1 && q.box[2] + k > x0 && q.box[1] < y1 && q.box[3] > y0) { g.fill(q.rings, 'evenodd'); g.stroke(q.edge); } g.restore();
    }
  };
  const draw = (/** @type {number} */ ms) => {
    const w = win(), e = /** @type {Eye} */ (now.eye), g = sized(canvas, w.w, w.h), ink = inks(el), chosen = o.state().open; let more = false; g.fillStyle = ink.sea; g.fillRect(0, 0, w.w, w.h); land(g, e, w, ink);
    marks = o.marks(e.z, now.at, now.long); const /** @type {Set<string>} */ had = new Set(), k = part(ms, 55);
    for (const m of marks) { had.add(m.id); const d = dots.get(m.id); if (d) { d.m = m; d.to = round(m.n); } else dots.set(m.id, { m, r: 0, to: round(m.n) }); }
    for (const [id, d] of dots) { if (!had.has(id)) d.to = 0; d.r += (d.to - d.r) * k; if (Math.abs(d.to - d.r) < 0.15) d.r = d.to; else more = true; if (!d.r && !d.to) dots.delete(id); }
    // the small ones over the large ones; one that a name lies over is faint, so that the name can be read
    choose(e); stand(e, w); const under = marks.flatMap((m, i) => { const side = sides[i]; if (!side || covered(m, side, e, w)) return []; const q = seenAt(e, w, m.x, m.y), r = round(m.n) + 6; return [{ id: m.id, x: side > 0 ? q.x + r : q.x - r - size.w, y: q.y }]; });
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 10px ${getComputedStyle(el).fontFamily}`;
    for (const d of [...dots.values()].sort((a, b) => b.to - a.to)) {
      const q = seenAt(e, w, d.m.x, d.m.y); if (q.x < -20 || q.y < -20 || q.x > w.w + 20 || q.y > w.h + 20) continue;
      const faint = d.m.id !== chosen && under.some(u => u.id !== d.m.id && q.x + d.r > u.x && q.x - d.r < u.x + size.w && Math.abs(q.y - u.y) < size.h / 2 + d.r * 0.4);
      g.beginPath(); g.arc(q.x, q.y, d.r, 0, 7); g.globalAlpha = faint ? 0.24 : 0.86; g.fillStyle = d.m.color; g.fill(); g.globalAlpha = 1; g.lineWidth = d.m.id === chosen ? 3 : 1; g.strokeStyle = d.m.id === chosen ? ink.accent : ink.sea; g.stroke();
      if (d.r > 9.5 && d.m.n > 1 && !faint) { g.fillStyle = ink.sea; g.fillText(d.m.n > 999 ? Math.round(d.m.n / 1000) + 'k' : String(d.m.n), q.x, q.y + 0.5); }
    }
    write(e, w); return more;
  };
  /** Which have a name is worked out for a whole quarter of a doubling at a time (a half where nearly all stand alone, and there is more to do), and for all of the earth, so that it does not change with every step */
  const choose = (/** @type {Eye} */ e) => { const part = e.z > 15 ? 2 : 4, z = Math.floor(e.z * part) / part, s = 2 ** z, k = z + ' ' + marks.map(m => m.id + m.n).join(); if (k === key) return; key = k; const l = marks.map(m => ({ x: m.x * s, y: m.y * s, r: round(m.n), worth: m.worth })); sides = named(l, size);
    const w = win(), W = wide(w); roomy = o.whole && e.z >= least(w) + OPENS - 0.25 ? opening(l, sides, i => tall(/** @type {M} */ (marks[i]).id, w), { w: W, name: size, under: w.w < W * 2.2 }) : [];
  };
  const wide = (/** @type {{ w: number }} */ w) => Math.min(340, w.w - 24), tall = (/** @type {string} */ id, /** @type {{ h: number }} */ w) => Math.min(highs.get(id) ?? 240, w.h - 16);
  /** ALL OF IT, WHERE IT STANDS. From quite close each that has room for its card has it; and closer still, the one that is nearest to the middle has it whatever is about it, and keeps it in the window */
  const stand = (/** @type {Eye} */ e, /** @type {Window} */ w) => {
    open = []; if (!o.whole || o.state().plays || e.z < least(w) + OPENS) { middle1 = ''; return; } const W = wide(w), small = w.w < W * 2.2;
    let best = -1, d = Math.min(w.w, w.h) * 0.4; if (e.z >= Math.min(CLOSEST - 1, least(w) + ALWAYS)) marks.forEach((m, i) => { const q = seenAt(e, w, m.x, m.y), far = Math.hypot(q.x - w.w / 2, q.y - w.h / 2) * (m.id === middle1 ? 0.7 : 1); if (far < d) { d = far; best = i; } });
    const nearest = marks[best]; if (nearest) {
      const m = nearest, q = { ...seenAt(e, w, m.x, m.y), r: round(m.n) }, box = { w: W, h: tall(m.id, w) }, fits = (/** @type {Q} */ b) => b[0] >= 8 && b[2] <= w.w - 8;
      // (where it stood it stays, as long as it can. Up and down it gives way to the edge)
      const all = /** @type {Array<1 | -1 | 2>} */ ([m.id === middle1 && side1 || roomy[best] || 1, 1, -1, 2]).filter(s => s !== 2 || !small), side = small ? 2 : all.find(s => fits(cardAt(q, s, box))) ?? 2, b = cardAt(q, side, box); middle1 = m.id; side1 = side;
      if (side === 2 && b[3] > w.h - 8 && q.y > w.h / 2) { b[1] = q.y - q.r - 8 - box.h; } const x = Math.max(8, Math.min(w.w - 8 - W, b[0])), y = Math.max(8, Math.min(w.h - 8 - box.h, b[1])); open.push({ m, q: [x, y, x + W, y + box.h], front: true, side });
    } else middle1 = '';
    const front = open[0]?.q; marks.forEach((m, i) => { const side = roomy[i]; if (!side || i === best) return; const b = cardAt({ ...seenAt(e, w, m.x, m.y), r: round(m.n) }, side, { w: W, h: tall(m.id, w) }); if (b[0] < w.w && b[2] > 0 && b[1] < w.h && b[3] > 0 && !(front && meet(front, b))) open.push({ m, q: b, front: false, side }); });
    /** @type {Set<string>} */ const there = new Set(); for (const c of open) {
      let h = hosts.get(c.m.id); if (!h) { h = document.createElement('div'); h.className = 'earth-whole'; h.dataset['mark'] = c.m.id; h.style.cssText = 'position:absolute;left:0;top:0;pointer-events:auto;overflow:auto;overscroll-behavior:contain;box-sizing:border-box'; hosts.set(c.m.id, h); }
      if (!o.whole(c.m, h)) { h.remove(); continue; } there.add(c.m.id); if (!h.isConnected) { cards.append(h); seer.observe(h); }
      h.style.width = W + 'px'; h.style.maxHeight = w.h - 16 + 'px'; h.style.zIndex = c.front ? '2' : '1'; h.style.touchAction = h.scrollHeight > h.clientHeight + 1 ? 'pan-y' : 'none'; h.style.transform = `translate3d(${Math.round(c.q[0])}px,${Math.round(c.q[1])}px,0)`;
    }
    for (const [id, h] of hosts) if (!there.has(id) && h.isConnected || !open.some(c => c.m.id === id)) { if (h.contains(document.activeElement)) el.focus({ preventScroll: true }); seer.unobserve(h); h.remove(); hosts.delete(id); }
  };
  const meet = (/** @type {Q} */ a, /** @type {Q} */ b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  /** no name where a card lies, nor beside a mark that has one */
  const covered = (/** @type {Seen} */ m, /** @type {1 | -1} */ side, /** @type {Eye} */ e, /** @type {Window} */ w) => { if (!open.length) return false; const p = seenAt(e, w, m.x, m.y), x = side > 0 ? p.x + round(m.n) + 6 : p.x - round(m.n) - 6 - size.w, q = /** @type {Q} */ ([x, p.y - size.h / 2, x + size.w, p.y + size.h / 2]); return open.some(c => hosts.get(c.m.id)?.isConnected && (c.m.id === m.id || meet(c.q, q))); };
  const write = (/** @type {Eye} */ e, /** @type {Window} */ w) => {
    /** @type {Set<string>} */ const there = new Set(); marks.forEach((m, i) => {
      const side = sides[i]; if (!side || covered(m, side, e, w)) return; const q = seenAt(e, w, m.x, m.y), x = side > 0 ? q.x + round(m.n) + 6 : q.x - round(m.n) - 6 - size.w; if (x > w.w || x + size.w < 0 || q.y < -size.h || q.y > w.h + size.h) return; there.add(m.id);
      let l = labels.get(m.id); if (!l) { const b = document.createElement('button'), over = document.createElement('small'), title = document.createElement('b'); b.type = 'button'; b.dataset['mark'] = m.id; b.dataset['does'] = 'map.open'; b.style.cssText = `position:absolute;left:0;top:0;width:${size.w}px;height:${size.h}px;pointer-events:auto`; b.append(over, title); names.append(b); l = { b, over, title }; labels.set(m.id, l); }
      const t = o.words(m); if (l.over.textContent !== t.over) l.over.textContent = t.over; if (l.title.textContent !== t.title) l.title.textContent = t.title;
      l.b.classList.toggle('left', side < 0); l.b.style.transform = `translate3d(${Math.round(x)}px,${Math.round(q.y - size.h / 2)}px,0)`;
    });
    for (const [id, l] of labels) if (!there.has(id)) { if (l.b === document.activeElement) el.focus({ preventScroll: true }); l.b.remove(); labels.delete(id); }
  };
  function frame(/** @type {number} */ t) {
    raf = 0; if (gone || !el.clientWidth || !el.clientHeight) return; const ms = Math.max(1, Math.min(100, t - last)); last = t; const a = goOn(ms), b = draw(ms); o.went?.(now.at, now.long);
    const s = o.state(); if (s.plays && now.at >= end) { o.ended(); } clearTimeout(quiet); if (a || b) raf = requestAnimationFrame(frame); else quiet = window.setTimeout(() => o.rests?.(), 140);
  }
  let end = Infinity;

  // ---- hands
  const at = (/** @type {{ clientX: number, clientY: number }} */ e) => { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const ground = earthGround({ box: () => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, eye: () => now.eye ?? hold(START, win()), coarse: () => matchMedia('(pointer: coarse)').matches, run: o.run,
    marks: () => { const e = now.eye, w = win(); return e ? marks.map(m => ({ id: m.id, ...seenAt(e, w, m.x, m.y), r: round(m.n) })).filter(m => m.x >= 0 && m.y >= 0 && m.x <= w.w && m.y <= w.h) : []; } });
  /** the fingers, or the mouse, that are down @type {Map<number, XY>} */ const down = new Map(); let /** @type {import('../../../../../types/earth.js').EarthPlace} */ from = { x: 0, y: 0 }; const nameOf = (/** @type {Event} */ e) => /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-mark]'))?.dataset['mark'] ?? ''; /** what is pressed for itself, within a card; and a card that is moved by a finger, for it is too long */ const own = (/** @type {Event} */ e) => { const t = /** @type {Element} */ (e.target), h = /** @type {HTMLElement | null} */ (t.closest('.earth-whole')); return !!h && (!!t.closest('a, button, audio, video, iframe, input, summary, [contenteditable]') || h.scrollHeight > h.clientHeight + 1); }; let two = false, by = 1, way = 0, first = { x: 0, y: 0 }, rolled = { x: 0, y: 0 };
  const middle = () => { const l = [...down.values()], n = l.length || 1, [a, b] = l; return { x: l.reduce((s, q) => s + q.x, 0) / n, y: l.reduce((s, q) => s + q.y, 0) / n, apart: a && b ? Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)) : 0 }; };
  const closer = (/** @type {number} */ k, /** @type {XY} */ q, rest = 0, soft = false) => { let fresh = false; p.lasts('pinch', () => { fresh = true; return { hand: 'pinch', on: name, at: ground.place(q) }; }, () => ({ by }), rest); by = fresh ? k : by * k; ground.pinch(k, q, soft); };
  const touch = (/** @type {PointerEvent} */ e, /** @type {XY} */ q) => ({ ...q, timeStamp: e.timeStamp, pointerType: e.pointerType });
  /** @satisfies {Hears} */ const hear = {
    pointerdown(e) {
      if (e.button || own(e)) return; const q = at(e), b = nameOf(e); down.set(e.pointerId, q); el.setPointerCapture?.(e.pointerId); stopped();
      if (down.size === 1) { first = q; way = 0; from = b ? { mark: b } : ground.place(q); p.lasts('drag', () => ({ hand: 'drag', on: name, at: from }), () => ({ to: from, travel: way })); ground.down(touch(e, q)); } else { two = true; ground.let(); p.drop('drag'); o.run('map.hold', { on: true }); }
    },
    pointermove(e) {
      if (!down.has(e.pointerId)) return; const was = middle(), q = at(e); down.set(e.pointerId, q); const is = middle();
      if (!two) { way = Math.max(way, Math.hypot(q.x - first.x, q.y - first.y)); ground.move(touch(e, q)); el.classList.toggle('held', ground.moving); return; }
      if (down.size > 1 && was.apart) { closer(is.apart / was.apart, is); } if (is.x !== was.x || is.y !== was.y) o.run('map.pan', { x: is.x - was.x, y: is.y - was.y });
    },
    pointerup(e) {
      if (!down.delete(e.pointerId)) return; const q = at(e); if (two) { if (!down.size) { two = false; o.run('map.hold', { on: false }); p.end('pinch'); } return; }
      el.classList.remove('held'); const there = 'mark' in from ? from : ground.place(q); if (ground.lift(touch(e, q))) p.end('drag'); else { p.drop('drag'); if (e.type === 'pointerup') p.saw({ hand: 'press', on: name, at: there }, () => ground.tap(there)); }
    },
    wheel(e) {
      e.preventDefault(); const k = e.deltaMode === 1 ? 18 : e.deltaMode ? 400 : 1, y = e.deltaY * k, x = e.deltaX * k;
      // (a wheel goes closer; two fingers on a trackpad that go sideways take the map along)
      if (!e.ctrlKey && !e.metaKey && Math.abs(x) > Math.abs(y)) { let fresh = false; p.lasts('scroll', () => { fresh = true; return { hand: 'scroll', on: name }; }, () => ({ by: { x: Math.round(rolled.x), y: Math.round(rolled.y) }, travel: Math.hypot(rolled.x, rolled.y) }), REST); rolled = fresh ? { x, y } : { x: rolled.x + x, y: rolled.y + y }; ground.scroll(x, y); return; }
      closer(2 ** (-Math.max(-90, Math.min(90, y)) / (e.ctrlKey && Math.abs(y) < 50 ? 55 : 170)), at(e), REST, true);
    },
    // (a press is told by the pointer; one with no count is a key's, or a screen reader's)
    click(e) { const id = nameOf(e); if (id && !e.detail && !own(e)) o.run('map.open', { id }); },
    dblclick(e) { if (!(/** @type {Element} */ (e.target).closest('button, .earth-whole'))) o.run('map.zoom', { by: 1, at: at(e), soft: true }); },
    gesturestart(e) { e.preventDefault(); }
  };
  const heard = all(hear);
  /** a finger on it stops what goes by itself, where it is */ const stopped = () => { const e = now.eye, s = o.state().eye; if (e && s && o.state().softly && Math.hypot(e.x - s.x, e.y - s.y) * 2 ** e.z > 1) o.run('map.pan', (d => ({ x: d.x, y: d.y }))(far(s, e))); };
  const far = (/** @type {Eye} */ a, /** @type {Eye} */ b) => { const d = b.x - a.x; return { x: -(d - Math.round(d)) * 2 ** a.z, y: -(b.y - a.y) * 2 ** a.z }; };
  for (const [k, f] of heard) el.addEventListener(k, f, { passive: false }); el.style.touchAction = 'none';
  const seer = new ResizeObserver(l => { for (const q of l) { const id = /** @type {HTMLElement} */ (q.target).dataset['mark']; if (id && q.target.isConnected) { if (highs.size > 3000) highs.clear(); highs.set(id, Math.ceil(q.target.scrollHeight + /** @type {HTMLElement} */ (q.target).offsetHeight - q.target.clientHeight)); } } key = ''; if (l.every(q => q.target !== el)) { wake(); return; } const e = o.state().eye; if (e && now.eye) now.eye = along(now.eye, 0, 0, win()); wake(); }); seer.observe(el); wake();
  return { wake, ground, /** the time that is seen */ get at() { return Number.isNaN(now.at) ? o.state().at : now.at; }, get eye() { return now.eye; }, win, until(/** @type {number} */ v) { end = v; }, /** the marks in the window that have a name now */ named: () => marks.filter(m => labels.has(m.id)), /** and that stand open, or would if they were known */ opens: () => open.map(c => c.m), /** be there at once */ jump() { now.eye = null; now.at = NaN; now.long = NaN; key = ''; wake(); },
    close() { gone = true; cancelAnimationFrame(raf); clearTimeout(quiet); seer.disconnect(); for (const [k, f] of heard) el.removeEventListener(k, f); canvas.remove(); names.remove(); cards.remove(); } };
}

/** TIME, AS A LINE to drag along: how much there is all along it, and the stretch that is seen, with a handle at each end to make it longer or shorter
 * @param {HTMLElement} el @param {import('../../../../../types/earth.js').SliderOptions} o @returns {import('../../../../../types/earth.js').SliderView} */
function mountSlider(el, o) {
  const canvas = document.createElement('canvas'), hand = document.createElement('div'), p = o.pointer ?? NOBODY, name = o.name ?? 'slider'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  hand.className = 'earth-now'; hand.tabIndex = 0; hand.setAttribute('role', 'slider'); hand.setAttribute('aria-label', o.label); hand.style.cssText = 'position:absolute;top:0;left:0'; 
  /** the handles stand outside the stretch, so that one can take hold of it however short it is; there is room for them at both ends of the line */ const GRIP = 24;
  const grips = /** @type {const} */ (['from', 'to']).map(end => { const b = document.createElement('div'); b.className = 'earth-end ' + end; b.tabIndex = 0; b.setAttribute('role', 'slider'); b.setAttribute('aria-label', `${o.label}, ${end}`); b.style.cssText = `position:absolute;top:0;left:0;width:${GRIP}px;cursor:ew-resize`; return { end, el: b, x: 0 }; });
  el.append(canvas, hand, ...grips.map(q => q.el)); el.style.touchAction = 'none';
  const wide = () => Math.max(1, el.clientWidth - 2 * GRIP), xOf = (/** @type {number} */ v) => { const { begin, end } = o.range(); return GRIP + (v - begin) / (end - begin) * wide(); }, vOf = (/** @type {number} */ x) => { const { begin, end } = o.range(); return begin + (x - GRIP) / wide() * (end - begin); };
  /** @param {number} at @param {number} long */
  const draw = (at, long) => {
    const w = wide(), h = el.clientHeight; if (!el.clientWidth || !h) return; const g = sized(canvas, el.clientWidth, h), ink = inks(el), { begin, end } = o.range(), foot = h - 16, n = Math.max(1, Math.floor(w / 3)), l = o.bars(n, begin, end); let most = 1; for (let i = 0; i < l.length; ++i) most = Math.max(most, /** @type {number} */ (l[i]));
    const a = xOf(at - long / 2), b = xOf(at + long / 2); for (let i = 0; i < l.length; ++i) { const v = l[i]; if (!v) continue; const x = GRIP + i * w / n, high = Math.max(1.5, Math.sqrt(v / most) * (foot - 8)); g.globalAlpha = x + 2 >= a && x <= b ? 1 : 0.55; g.fillStyle = x + 2 >= a && x <= b ? ink.accent : ink.coast; g.fillRect(x, foot - high, 2, high); }
    g.globalAlpha = 1; g.fillStyle = ink.coast; g.fillRect(GRIP, foot, w, 1); g.fillStyle = ink.ink; g.font = `11px ${getComputedStyle(el).fontFamily}`; g.textBaseline = 'bottom'; let last = -Infinity;
    for (const t of o.ticks(w)) { const x = xOf(t.v), half = g.measureText(t.name).width / 2, q = Math.max(half, Math.min(el.clientWidth - half, x)); if (x < GRIP || x > GRIP + w || q - half < last + 10) continue; last = q + half; g.globalAlpha = 0.72; g.fillText(t.name, q - half, h); g.globalAlpha = 0.4; g.fillRect(x, foot, 1, 4); }
    g.globalAlpha = 1; const least = Math.max(10, b - a); hand.style.width = least + 'px'; hand.style.height = foot + 'px'; const mid = (a + b) / 2; hand.style.transform = `translate3d(${mid - least / 2}px,0,0)`;
    for (const q of grips) { q.x = q.end === 'from' ? mid - least / 2 - GRIP : mid + least / 2; q.el.style.height = foot + 'px'; q.el.style.transform = `translate3d(${q.x}px,0,0)`; const v = q.end === 'from' ? at - long / 2 : at + long / 2; for (const [k, n] of Object.entries({ 'aria-valuemin': begin, 'aria-valuemax': end, 'aria-valuenow': v })) q.el.setAttribute(k, String(Math.round(n * 1000) / 1000)); q.el.setAttribute('aria-valuetext', o.say(at, long)); }
    for (const [k, v] of Object.entries({ 'aria-valuemin': begin, 'aria-valuemax': end, 'aria-valuenow': at })) hand.setAttribute(k, String(Math.round(v * 1000) / 1000)); hand.setAttribute('aria-valuetext', o.say(at, long));
  };
  // (one takes hold of the stretch where it is; beside it, it comes to the finger)
  let off = 0, id = -1, first = 0, way = 0, rolled = 0; const at = (/** @type {{ clientX: number }} */ e) => e.clientX - el.getBoundingClientRect().left, place = (/** @type {number} */ x) => ({ at: Math.round(vOf(x) * 1e4) / 1e4 });
  /** the handle that is there */ const gripAt = (/** @type {number} */ x) => grips.find(q => x >= q.x && x < q.x + GRIP) ?? null;
  /** the one that is held, and how far from its end of the stretch it was taken hold of @type {{ end: 'from' | 'to', off: number } | null} */ let held = null; const endOf = (/** @type {'from' | 'to'} */ end) => { const s = o.state(); return xOf(end === 'from' ? s.at - s.long / 2 : s.at + s.long / 2); };
  const take = (/** @type {number} */ x) => { const q = gripAt(x); return held = q && { end: q.end, off: endOf(q.end) - x }; }, pull = (/** @type {number} */ x) => { if (held) o.run('time.edge', { end: held.end, to: vOf(x + held.off) }); };
  /** @satisfies {Hears} */ const hear = {
    pointerdown(e) { if (e.button || id >= 0) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture?.(id); const x = at(e), end = take(x)?.end; (grips.find(q => q.end === end)?.el ?? hand).focus({ preventScroll: true }); const s = o.state(), mid = xOf(s.at), half = Math.max(8, (xOf(s.at + s.long) - mid) / 2); off = Math.abs(x - mid) <= half + 6 ? mid - x : 0; first = x; way = 0; const from = place(x); p.lasts('scrub', () => ({ hand: 'drag', on: name, at: from }), () => ({ to: place(end ? endOf(end) : xOf(o.state().at)), travel: way })); o.run('map.hold', { on: true }); if (!off && !end) o.run('time.scrub', { to: vOf(x) }); el.classList.add('held'); },
    pointermove(e) { if (e.pointerId !== id) return; const x = at(e); way = Math.max(way, Math.abs(x - first)); if (!way) return; if (held) pull(x); else o.run('time.scrub', { to: vOf(x + off) }); },
    pointerup(e) { if (e.pointerId !== id) return; id = -1; held = null; el.classList.remove('held'); o.run('map.hold', { on: false }); p.end('scrub'); },
    // (with a handle in focus the arrows move that end, by a tenth of what is seen)
    keydown(e) { const end = grips.find(q => q.el === e.target)?.end, d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!end || !d || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); const s = o.state(); o.run('time.edge', { end, to: (end === 'from' ? s.at - s.long / 2 : s.at + s.long / 2) + d * s.long / 10 }); },
    wheel(e) { e.preventDefault(); const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 18 : 1); let fresh = false; p.lasts('roll', () => { fresh = true; return { hand: 'scroll', on: name }; }, () => ({ by: { x: Math.round(rolled) }, travel: Math.abs(rolled) }), REST); rolled = fresh ? d : rolled + d; o.run('time.scrub', { to: o.state().at + vOf(d / 3) - vOf(0) }); }
  };
  const heard = all(hear); for (const [k, f] of heard) el.addEventListener(k, f, { passive: false });
  /** for a hand: a place is a time */
  const ground = { box: () => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, place: (/** @type {{ x: number }} */ q) => place(q.x), point: (/** @type {{ at: number }} */ q) => ({ x: xOf(q.at), y: el.clientHeight / 2 }), down: (/** @type {{ x: number }} */ q) => { if (!take(q.x)) o.run('time.scrub', { to: vOf(q.x) }); }, move: (/** @type {{ x: number }} */ q) => { if (held) pull(q.x); else o.run('time.scrub', { to: vOf(q.x) }); }, up: () => { held = null; }, scroll: (/** @type {number} */ x, /** @type {number} */ y) => { o.run('time.scrub', { to: o.state().at + vOf((x || y) / 3) - vOf(0) }); } };
  return { draw, ground, close() { for (const [k, f] of heard) el.removeEventListener(k, f); canvas.remove(); hand.remove(); for (const q of grips) q.el.remove(); } };
}
export { mountEarth, mountSlider };
