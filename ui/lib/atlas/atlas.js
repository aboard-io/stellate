// @ts-check
// THE MAP ON A PAGE: hands, clock, the renderer, and the lock. All that is decided is in math.js, space.js, scene.js and lock.js; this turns
// a page's events into numbers and puts a locked thing's elements over the canvas, at a scale of 1 and on whole pixels. MIT
//   const map = S88Atlas.create(el, { source, traits: s => ({ width, height, scroll, zoom }), mount: (node, box) => ({ close() }) })
(function (root) {
'use strict';
const R = /** @type {any} */ (root), A = R.S88AtlasMath, REST = 180;
/** @typedef {import('./index').View} View */
/** @param {HTMLElement} el @param {{ source: import('./index').Source, traits?: (n: any) => import('./index').LockTraits | null, mount?: (n: any, box: HTMLElement, map: any) => { close?: () => void, scale?: () => boolean } | void, words?: Record<string, string>, code?: Record<string, string>, top?: number, address?: boolean, plain?: boolean, layer?: string, moved?: (m: any) => void, ground?: string }} o */
function create(el, o) {
  const words = Object.assign({ close: 'Close', letGo: 'Let go to leave', map: 'Map' }, o.words), top = o.top || 0, still = matchMedia('(prefers-reduced-motion: reduce)');
  const cv = document.createElement('canvas'), box = document.createElement('div'), say = document.createElement('div'), hint = document.createElement('div');
  el.classList.add('atlas'); cv.className = 'atlas-cv'; cv.setAttribute('aria-hidden', 'true'); box.className = 'atlas-lock'; box.hidden = true; say.className = 'atlas-say'; say.setAttribute('role', 'status'); hint.className = 'atlas-hint'; hint.hidden = true; el.tabIndex = 0; el.setAttribute('role', 'application'); el.setAttribute('aria-label', words.map); el.append(cv, box, hint, say);
  /** what is happening now, going cold @type {Map<string, number>} */ const heat = new Map();
  const draw = R.S88AtlasGL.create(cv, { woke: () => wake(), plain: o.plain }), space = R.S88AtlasSpace.create(o.source, { changed: () => wake(), live: (/** @type {any} */ e) => { heat.set(e.id, Math.max(heat.get(e.id) || 0, A.clamp(e.heat, 0, 1))); wake(); } }), scene = R.S88AtlasScene.create({ space, measure: draw.measure, top, code: o.code, heat, ground: o.ground });
  /** @type {View} */ let v = { x: 0, y: 0, z: 1 }; let size = { w: 1, h: 1 }, chosen = /** @type {string | null} */ (null), found = /** @type {Set<string> | null} */ (null), layer = o.layer || '', ready = false, asked = false, last = 0, frames = 0, shut = false, floor = 0.001;
  /** @type {{ f: any, t0: number, to: View, then?: () => void } | null} */ let way = null; /** @type {{ vx: number, vy: number, t0: number, x: number, y: number, z: number } | null} */ let slide = null;
  const stats = { frames: 0, work: /** @type {number[]} */ ([]), holes: 0, ops: 0 };
  const home = () => { const h = space.peek(o.source.root); return A.hold({ x: 0, y: 0, w: 1, h: h ? 1 / h.c.aspect : 0.6 }, size, { share: 0.96, insets: { top } }); };
  const wake = () => { if (!asked && !shut) { asked = true; requestAnimationFrame(frame); } };
  const look = (/** @type {View} */ n) => { v = { x: n.x, y: n.y, z: Math.max(n.z, floor) }; wake(); };

  // ---- the lock
  /** what is locked, or on its way: its node, its place on the map in the world, and the view it was entered from @type {any} */ let L = null;
  const lock = R.S88AtlasLock.create({ traits: (/** @type {string} */ id) => { const n = L && L.id === id ? L.n : scene.of(id); return n && o.traits ? o.traits(n) : null; } });
  const frameBox = () => ({ x: 0, y: top, w: size.w, h: size.h - top }), onMap = (/** @type {any} */ w) => A.place(v, w), worldOf = (/** @type {any} */ s) => ({ x: v.x + s.x / v.z, y: v.y + s.y / v.z, w: s.w / v.z, h: s.h / v.z });
  /** the box is in the page at its real size for all of it. While it goes in or out only its edge is moved, over the map's own drawing, and what is in it is not seen until it is still */
  function put(/** @type {any} */ r, /** @type {number} */ seen) { box.hidden = false; box.style.clipPath = ''; box.style.transform = `translate(${r.x}px, ${r.y}px)`; box.style.width = r.w + 'px'; box.style.height = r.h + 'px'; const c = /** @type {HTMLElement} */ (box.firstElementChild); if (c) c.style.opacity = String(seen); }
  function begin(/** @type {string} */ id) {
    const n = scene.of(id); if (!n) { lock.lose(); return; } const w = worldOf(n), was = lock.by === 'press' ? { ...v } : null; stop(); L = { id, n: { ...n }, w, from: was, t0: performance.now(), a: onMap(w), view: { ...v }, going: 'in', m: null }; chosen = id; box.replaceChildren(); el.classList.add('locking'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', n.name); wake();
  }
  function arrive() { // locked: the elements, at 1, on whole pixels
    const b = frameBox(); put({ x: 0, y: b.y, w: Math.round(b.w), h: Math.round(b.h) }, 1); const x = document.createElement('button'), inn = document.createElement('div'); x.type = 'button'; x.className = 'atlas-x'; x.textContent = words.close; x.onclick = () => act({ type: 'close' }); inn.className = 'atlas-in'; box.replaceChildren(inn); inn.append(x); const body = document.createElement('div'); body.className = 'atlas-body'; inn.append(body); L.going = ''; L.m = (o.mount && o.mount(L.n, body, api)) || {}; act({ type: 'arrived' }); el.classList.remove('locking'); el.classList.add('locked'); if (!inn.contains(document.activeElement)) x.focus({ preventScroll: true }); say.textContent = L.n.name; address(); wake();
  }
  function leave() { if (!L) return; const b = frameBox(); if (L.m && L.m.close) L.m.close(); const p = L.going === 'in' ? L.p || 0 : 1; box.replaceChildren(); box.style.transition = ''; hint.hidden = true; el.classList.remove('locked'); el.classList.add('locking');
    // back to where it was come from; if it was come near to, to where it is 62% of the window
    const to = L.from || A.hold(L.w, { w: size.w, h: size.h }, { share: 0.62 * size.h / Math.max(1, size.h - top) > 0.9 ? 0.9 : 0.62, insets: { top } }); L = { ...L, going: 'out', t0: performance.now(), p0: p, to, start: { ...v } }; el.focus({ preventScroll: true }); wake(); void b; }
  function act(/** @type {any} */ e) { const was = lock.state, id = lock.id, r = lock.send(e); if (!r.changed) { if (r.state === 'pulling') pull(); return r; } if (r.state === 'locking') { if (was === 'leaving') land(); begin(r.id); } else if (r.state === 'leaving') leave(); else if (r.state === 'pulling') pull(); else if (r.state === 'locked' && was === 'pulling') { spring(); } else if (r.state === 'free' && (was === 'locking' || was === 'leaving')) land(); void id; if (o.moved) o.moved(api); wake(); return r; }
  function pull() { const k = A.give(lock.pull, lock.line()), b = frameBox(); box.style.transition = ''; box.style.transform = `translate(${b.x}px, ${b.y}px) scale(${k})`; box.style.transformOrigin = '50% 50%'; hint.hidden = !lock.goes; hint.textContent = words.letGo; }
  function spring() { hint.hidden = true; const b = frameBox(); box.style.transition = still.matches ? '' : 'transform 160ms ease-out'; box.style.transform = `translate(${b.x}px, ${b.y}px)`; }
  function land() { L = null; box.hidden = true; box.replaceChildren(); el.classList.remove('locking', 'locked'); address(); }
  /** the way in and out, a frame at a time. The camera goes with it by the same amount, so the map does not slide under it */
  function going(/** @type {number} */ now) {
    if (!L || !L.going) return; const b = frameBox();
    if (L.going === 'in') { const p = still.matches ? 1 : A.smooth((now - L.t0) / 220), to = A.hold(L.w, size, { share: 1, insets: { top } }); L.p = p; v = p >= 1 ? to : A.flight(L.view, to, size).at((now - L.t0) / 220); put(A.between(L.a, b, p), 1); if (p >= 1) arrive(); else wake(); }
    else { const t = still.matches ? 1 : (now - L.t0) / 260, p = 1 - A.smooth(t), q = L.p0 * p; v = t >= 1 ? L.to : A.flight(L.start, L.to, size).at(t); put(A.between(onMap(L.w), b, q), 1); if (t >= 1) { const r = lock.send({ type: 'arrived' }); if (r.state === 'locking') { land(); begin(r.id); if (!L) fly(home()); } else { land(); if (o.moved) o.moved(api); } } wake(); }
  }

  // ---- a frame
  function frame(/** @type {number} */ now) {
    asked = false; if (shut) return; const dt = Math.min(64, now - last || 16); last = now; const t0 = performance.now(); size = { w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) }; let more = false;
    if (way) { const t = (now - way.t0) / Math.max(1, way.f.ms); v = way.f.at(t); if (t >= 1) { const f = way.then; way = null; address(); if (f) f(); } else more = true; }
    if (slide) { const c = A.coast(slide.vx, now - slide.t0), d = A.coast(slide.vy, now - slide.t0); v = { z: slide.z, x: slide.x - c.d / slide.z, y: slide.y - d.d / slide.z }; if (c.done && d.done) { slide = null; address(); } else more = true; }
    going(now); keep();
    for (const [id, x] of heat) { const n = x * Math.exp(-dt / 900); if (n < 0.02) heat.delete(id); else { heat.set(id, n); more = true; } }
    if (!(L && !L.going && lock.state === 'locked')) { const s = scene.build(v, size, dt, { layer, chosen, found, still: still.matches, end: way ? way.to : null }); draw.draw(s.list, size.w, size.h, o.ground); more = more || s.busy; stats.holes += ready && s.holes ? 1 : 0; stats.ops = s.list.length; }
    if (!ready && space.peek(o.source.root)) { ready = true; floor = home().z * 0.6; if (!start) v = home(); else go(start.id, { ms: 0, lock: start.lock }); el.dispatchEvent(new CustomEvent('atlas-ready')); more = true; }
    ++frames; ++stats.frames; stats.work.push(performance.now() - t0); if (stats.work.length > 4000) stats.work.shift(); if (more) wake();
  }
  /** never so far off that there is nothing to be seen */
  function keep() { const h = space.peek(o.source.root); if (!h || way || L) return; const wh = 1 / h.c.aspect; v.x = A.clamp(v.x, -size.w / v.z * 0.7, 1 - size.w / v.z * 0.3); v.y = A.clamp(v.y, -size.h / v.z * 0.7, wh - size.h / v.z * 0.3); }
  const stop = () => { way = null; slide = null; };
  /** @param {View} to @param {{ ms?: number, then?: () => void }} [q] */
  function fly(to, q = {}) { slide = null; const f = A.flight(v, to, size); if (still.matches || q.ms === 0 || !f.ms) { way = null; look(to); address(); if (q.then) q.then(); return; } way = { f, to, t0: performance.now(), then: q.then }; wake(); }

  // ---- to a thing, wherever it is: the chunks on the way to it are asked for first, and its place is known from them
  /** @param {string} id @param {string} [inn] the chunk to look in @returns {{ x: number, y: number, w: number, h: number } | null} */
  function placeOf(id, inn) {
    const at = inn || space.outer(id) || path.find(k => { const q = space.peek(k); return !!q && (q.at.get(id) || 0) > 0; }) || '', h = id === o.source.root ? space.peek(id) : at ? space.peek(at) : null; if (!h) return null;
    if (id === o.source.root) return { x: 0, y: 0, w: 1, h: 1 / h.c.aspect };
    const b = placeOf(h.c.id), i = h.at.get(id), r = h.c.rects; return b && i ? { x: b.x + r[4 * i] * b.w, y: b.y + r[4 * i + 1] * b.h, w: r[4 * i + 2] * b.w, h: r[4 * i + 3] * b.h } : null;
  }
  /** @type {string[]} */ let path = [];
  /** @param {string} id @param {{ ms?: number, lock?: boolean, share?: number }} [q] */
  async function go(id, q = {}) { const b = scene.of(id); if (b && b.kind === 'bundle') { chosen = null; fly(A.hold(worldOf(b), size, { share: 0.86, insets: { top } }), q); return true; } if (id === o.source.root) { chosen = null; fly(home(), q); return true; } const p = await o.source.path(id).catch(() => []); path = p; for (const k of p) for (let i = 0; i < 400 && !space.peek(k); ++i) { if (shut) return false; wanted.add(k); wake(); await new Promise(r => setTimeout(r, 15)); if (space.gone(k)) return false; } for (const k of p) wanted.delete(k); const r = placeOf(id); if (!r) return false; chosen = id; await new Promise(y => fly(A.hold(r, size, { share: q.share || 0.86, insets: { top } }), { ms: q.ms, then: () => y(0) })); if (q.lock) { for (let i = 0; i < 40 && !scene.of(id); ++i) { wake(); await new Promise(r1 => setTimeout(r1, 16)); } act({ type: 'press', id }); } return true; }
  const wanted = new Set(), end0 = space.end; space.end = () => { for (const k of wanted) space.soon(k, 0); end0(); };

  // ---- the hands
  /** @type {Map<number, { x: number, y: number }>} */ const fingers = new Map(); /** @type {any} */ let two = null, one = null, wheelT = 0, wheelF = 1, edge = /** @type {boolean | null} */ (null); /** @type {Array<[number, number, number]>} */ let trail = [];
  const at = (/** @type {any} */ e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, isLocked = () => lock.state === 'locked' || lock.state === 'pulling';
  const zoomed = (/** @type {number} */ factor, /** @type {boolean} */ ended) => { if (isLocked()) { if (edge == null) edge = !(L && L.m && L.m.scale) || L.m.scale(); const e = edge; if (ended) edge = null; return act({ type: 'zoom', factor, facing: lock.id, cover: 1, ended, edge: e }); } if (ended) edge = null; const s = facing(); return act({ type: 'zoom', factor, facing: s && s.id, cover: s ? A.faced(s, size) : 0, ended }); };
  const facing = () => { const s = scene.facing(size); if (!s) return null; const n = scene.of(s.id); return n; };
  const down = (/** @type {PointerEvent} */ e) => { if (isLocked() && e.pointerType !== 'touch' || /** @type {HTMLElement} */ (e.target).closest('.atlas-x')) return; const p = at(e); fingers.set(e.pointerId, p); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; stop(); two = { a: { ...a }, b: { ...b }, v: { ...v }, f: 1 }; one = null; } else if (fingers.size === 1 && !isLocked()) { stop(); one = { p, v: { ...v }, far: false }; trail = [[performance.now(), p.x, p.y]]; } };
  const move = (/** @type {PointerEvent} */ e) => { if (!fingers.has(e.pointerId)) return; const p = at(e); fingers.set(e.pointerId, p);
    if (two && fingers.size >= 2) { const [a, b] = [...fingers.values()], q = (/** @type {any} */ t) => [t.x, t.y], d = (/** @type {any} */ s, /** @type {any} */ t) => Math.max(24, Math.hypot(t.x - s.x, t.y - s.y)); two.f = d(a, b) / d(two.a, two.b); if (!isLocked() && !(L && L.going)) look(A.pinch(two.v, q(two.a), q(two.b), q(a), q(b), floor)); zoomed(two.f, false); e.preventDefault(); return; }
    if (one && !(L && L.going)) { const dx = p.x - one.p.x, dy = p.y - one.p.y; if (!one.far && Math.hypot(dx, dy) < 6) return; if (!one.far) { one.far = true; try { el.setPointerCapture(e.pointerId); } catch { /* it has gone */ } el.classList.add('moving'); } look({ z: v.z, x: one.v.x - dx / v.z, y: one.v.y - dy / v.z }); trail.push([performance.now(), p.x, p.y]); if (trail.length > 12) trail.shift(); } };
  const up = (/** @type {PointerEvent} */ e) => { if (!fingers.delete(e.pointerId)) return; if (two) { if (fingers.size < 2) { const f = two.f; two = null; zoomed(f, true); const l = [...fingers.values()][0]; if (l && !isLocked()) { one = { p: l, v: { ...v }, far: true }; trail = []; } else address(); } return; } if (!one) return; const o1 = one; one = null; el.classList.remove('moving');
    if (o1.far) { const now = performance.now(), t = trail.filter(q => now - q[0] < 90); if (t.length > 1 && !still.matches && now - t[t.length - 1][0] < 50) { const a = t[0], b = t[t.length - 1], s = Math.max(1, b[0] - a[0]) / 1000; slide = { vx: (b[1] - a[1]) / s, vy: (b[2] - a[2]) / s, t0: now, x: v.x, y: v.y, z: v.z }; wake(); } else address(); return; } if (e.type === 'pointerup') press(o1.p); };
  /** a press: a thing worked by hand locks; anything else is walked up to, a step at a time */
  function press(/** @type {any} */ p) { const s = scene.at(p.x, p.y); if (!s) return; chosen = s.id; say.textContent = s.name; if (o.traits && o.traits(s)) { act({ type: 'press', id: s.id }); return; } if (s.id === o.source.root || A.cover(s, size) > 0.82) { fly(home()); return; } fly(A.hold(worldOf(s), size, { share: 0.86, insets: { top } })); }
  const wheel = (/** @type {WheelEvent} */ e) => { const inn = isLocked(); if (inn && !e.ctrlKey) return; e.preventDefault(); if (L && L.going) return; const p = at(e), k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1, mouse = !e.ctrlKey && classify.isMouseWheel(e);
    if (!e.ctrlKey && !mouse && !e.metaKey) { stop(); look({ z: v.z, x: v.x + e.deltaX * k / v.z, y: v.y + e.deltaY * k / v.z }); clearTimeout(wheelT); wheelT = +setTimeout(address, REST); return; }
    const f = mouse && !e.ctrlKey ? A.notch(-Math.sign(e.deltaY)) : A.wheelFactor(e.deltaY * k); wheelF *= f; clearTimeout(wheelT); wheelT = +setTimeout(() => { const g = wheelF; wheelF = 1; zoomed(g, true); address(); }, REST);
    if (!inn) { if (mouse && !still.matches) { const b = way ? way.to : v, to = A.zoomTo(b, Math.max(floor, b.z * f), p.x, p.y); way = { f: { ms: 150, at: ease(v, to, p) }, to, t0: performance.now() }; wake(); } else { stop(); look(A.zoomTo(v, Math.max(floor, v.z * f), p.x, p.y)); } } zoomed(wheelF, false); };
  /** a notch of a wheel, with what is under the pointer staying there all the way */
  const ease = (/** @type {View} */ a, /** @type {View} */ b, /** @type {any} */ p) => (/** @type {number} */ t) => t >= 1 ? b : A.zoomTo(a, a.z * Math.pow(b.z / a.z, 1 - (1 - A.clamp(t, 0, 1)) ** 3), p.x, p.y);
  const classify = R.S88SurfaceCore ? R.S88SurfaceCore.createWheelClassifier() : { isMouseWheel: (/** @type {WheelEvent} */ e) => e.deltaMode === 1 || Math.abs(e.deltaY) >= 100 && e.deltaX === 0 };
  const DIRS = /** @type {Record<string, number[]>} */ ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] });
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.defaultPrevented) return; if (e.key === 'Escape') { if (L) { e.preventDefault(); act({ type: 'key', key: 'Escape' }); } else { e.preventDefault(); out(); } return; } if (isLocked() || e.metaKey || e.ctrlKey || e.altKey || /** @type {HTMLElement} */ (e.target).closest('input, textarea, select')) return; const d = DIRS[e.key];
    if (d) { e.preventDefault(); const s = chosen && scene.of(chosen), all = scene.shown.filter((/** @type {any} */ q) => q.depth === (s ? s.depth : 1) && A.inSight(q, size)); if (!s) { if (all[0]) pick(all[0]); return; } const i = A.nextTo(s, all, d[0], d[1]); if (i >= 0) pick(all[i]); }
    else if (e.key === 'Enter') { e.preventDefault(); const s = chosen && scene.of(chosen); if (!s) return; if (o.traits && o.traits(s)) act({ type: 'press', id: s.id }); else if (A.cover(s, size) > 0.8) { const k = scene.shown.find((/** @type {any} */ q) => q.up === s.id); if (k) pick(k); } else fly(A.hold(worldOf(s), size, { share: 0.86, insets: { top } })); }
    else if (e.key === '+' || e.key === '=' || e.key === '-') { e.preventDefault(); const c = { x: size.w / 2, y: (size.h + top) / 2 }; fly(A.zoomTo(way ? way.to : v, Math.max(floor, (way ? way.to : v).z * (e.key === '-' ? 1 / 1.6 : 1.6)), c.x, c.y)); } else if (e.key === '0') { chosen = null; fly(home()); } };
  function pick(/** @type {any} */ s) { chosen = s.id; say.textContent = s.name + (s.note ? ', ' + s.note : ''); if (s.x < 0 || s.y < top || s.x + s.w > size.w || s.y + s.h > size.h) fly(A.hold(worldOf(s), size, { share: Math.min(0.86, Math.max(s.w / size.w, s.h / size.h)), insets: { top } })); wake(); }
  /** out to what this is in */
  function out() { const s = chosen && scene.of(chosen) || facing(), u = s && s.up && scene.of(s.up); if (!u || u.depth === 0) { chosen = null; fly(home()); return; } chosen = u.id; say.textContent = u.name; fly(A.hold(worldOf(u), size, { share: 0.86, insets: { top } })); }

  // ---- the address: where, and whether it is locked. A lock is a step of its own, so that Back undoes it
  let start = /** @type {any} */ (null), wrote = '';
  const read = () => { const m = /^#(at|in)\/(.+)$/.exec(location.hash); return m ? { id: decodeURIComponent(m[2]), lock: m[1] === 'in' } : null; };
  function address() { if (!o.address || way || L && L.going || !ready) return; const inn = lock.state === 'locked', s = inn ? L.n : facing(), a = s && s.id !== o.source.root ? `#${inn ? 'in' : 'at'}/${encodeURIComponent(s.id)}` : ' '; if (a === wrote) return; const push = inn && !wrote.startsWith('#in'); wrote = a; history[push ? 'pushState' : 'replaceState'](null, '', a === ' ' ? location.pathname + location.search : a); if (o.moved) o.moved(api); }
  const popped = () => { const a = read(); wrote = location.hash || ' '; if (lock.state === 'locked' && !(a && a.lock)) { act({ type: 'close' }); return; } if (a) go(a.id, { lock: a.lock }); else fly(home()); };
  const sized = new ResizeObserver(() => { const was = size; size = { w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) }; if (ready && !L && was.w > 1) { const c = A.toWorld(v, was.w / 2, was.h / 2), z = v.z * size.w / was.w; v = { z, x: c.x - size.w / 2 / z, y: c.y - size.h / 2 / z }; } if (L && !L.going) { const b = frameBox(); box.style.width = Math.round(b.w) + 'px'; box.style.height = Math.round(b.h) + 'px'; } wake(); });
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('keydown', key); const noTouch = (/** @type {TouchEvent} */ e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }; el.addEventListener('touchmove', noTouch, { passive: false }); sized.observe(el); if (o.address) { start = read(); addEventListener('popstate', popped); }
  const api = { go, fly, home: () => { chosen = null; fly(home()); }, out, act, lock, space, scene, stats, draw, get view() { return { ...v }; }, look: (/** @type {View} */ n) => { stop(); look(n); }, get size() { return size; }, get ready() { return ready; }, get moving() { return !!wanted.size || !!way || !!slide || !!(L && L.going) || asked; }, get chosen() { return chosen; },
    /** what is found is lit, and the rest goes pale @param {string[] | null} ids */ find(ids) { found = ids && new Set(ids); wake(); }, /** @param {string} n */ color(n) { layer = n; wake(); }, facing, heat,
    close() { shut = true; sized.disconnect(); space.close(); draw.close(); removeEventListener('popstate', popped); for (const [t, f] of /** @type {any} */ ([['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel], ['keydown', key], ['touchmove', noTouch]])) el.removeEventListener(t, f); el.replaceChildren(); } };
  wake(); return api;
}
R.S88Atlas = { create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
