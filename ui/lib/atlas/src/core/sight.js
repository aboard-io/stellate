// @ts-check
// WHAT IS SEEN OF A MAP, and where things are: all that a command may ask of it (commands.js). Nothing here changes anything, and the same
// map from the same place gives the same answers, on a page, in a terminal or in a proof (src/core/prove.js). No page in it. MIT
import * as A from '../../math.js';
import { heldWide, namesEnd } from './heads.js';
import { kindIn } from './look.js';
/** @typedef {import('../../math.js').View} View */
/** @typedef {import('../../index.js').Rect} Rect */
/** @typedef {import('../../space.js').Held} Tree */
/** @typedef {import('./walk.js').Shown} Shown */
/** Where a thing is. at: the same at another scale. beside: the names of its rows are held at the left of it
 * @typedef {Rect & { at?: (z: number) => Rect, beside?: boolean }} Target */
const FILL = 0.86, EDGE = 0.06;
/** what a loop inside a list reads of it, which is there @param {readonly number[]} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);

/** b: a map as it is now. held: what is open. v: the eye. to: where it is going. size, top, foot: the window, and what bars take of it. unit: the size of type
 * @typedef {{ space: import('../../space.js').Space, scene: import('../../scene.js').Scene, v: View, to: View, size: { w: number, h: number }, top: number, foot: number, floor: number, unit: number,
 *   ready: boolean, still: boolean, edge: boolean, only: boolean, canTurn: boolean, canScope: boolean, likes: readonly import('../../commands.js').Like[], total: number | null, lit?: ReadonlySet<string> | undefined,
 *   held?: { id: string | null, n: Shown | null, going: string } | null,
 *   traits: (n: Shown, text: boolean) => import('../../index.js').LockTraits | null }} Seeing */

/** @param {Seeing} b */
function sight(b) {
  /** ends: where the things on it begin and end, once it was asked @typedef {Tree & { ends?: { x: number, y: number, x1: number, y1: number } }} Root */
  const rootId = () => b.space.source.root, rooted = () => /** @type {Root | null} */ (b.space.peek(rootId()));
  const tall = () => { const h = rooted(); return h ? 1 / h.c.aspect : 0.6; };
  function home() {
    const all = A.hold({ x: 0, y: 0, w: 1, h: tall() }, b.size, { share: 0.96, insets: { top: b.top, bottom: b.foot } });
    const z = b.size.w * 0.96;
    // A short phone: as wide as it will go, from the top, and the rest is a scroll away. A narrow column is no use to anyone
    // (and so is a map that is made higher than its window)
    if (all.z >= z || b.size.w >= b.size.h * 0.8 && !(rooted()?.c.tall)) return all;
    return { z, x: -(b.size.w - z) / 2 / z, y: -(b.top + b.size.w * 0.02) / z };
  }
  /** a map of fixed places, each with a name of its own */
  const keeps = () => !!(rooted()?.c.keeps);
  /** how far off one can go. All of such a map is its end: farther off there is nothing more to see */
  const least = () => home().z * (keeps() ? 1 : 0.6);

  // A destination keeps its route. The same chunk can contain several
  // ancestors, each with its own cap. Following only cuts misses those.
  /** @param {string} id @returns {Target | null} */
  function placeOf(id) {
    const root = rooted();
    if (!root) return null;
    /** @type {{ h: Tree, i: number, k: number }[]} */ const steps = [];
    while (id !== rootId()) {
      const at = b.space.holder(id), h = at && b.space.peek(at);
      if (!h) return null;
      let k = h.at.get(id);
      if (!k) return null;
      while (k > 0) {
        const i = num(h.c.up, k);
        steps.push({ h, i, k });
        k = i;
      }
      id = h.c.id;
    }
    steps.reverse();
    const at = (/** @type {number} */ z) => {
      let s = { x: 0, y: 0, w: 1, h: 1 / root.c.aspect };
      /** @type {import('../../math.js').NodeRef} */ let owner = { h: root, i: 0 };
      let depth = 0, edge = -Infinity;
      for (const { h, i, k } of steps) {
        const f = A.inner(h, i, s, depth, b.unit / z, owner);
        if (!f.join) { s = A.child(f, h, k); ++depth; }
        edge = Math.max(edge, namesEnd(h.c.heads, f));
        owner = { h, i: k };
      }
      return { ...s, beside: s.x >= edge - 1e-9 && edge > 0 };
    };
    return { ...at(b.v.z), at };
  }

  /** @param {Rect & { id?: string, holds?: string[] }} s @returns {Target} */
  function worldOf(s) {
    if (s.id && !s.holds) {
      const w = placeOf(s.id);
      if (w) return w;
    }
    if (s.holds) {
      const members = s.holds.flatMap(id => placeOf(id) || []);
      if (members.length) {
        const at = (/** @type {number} */ z) => {
          let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
          for (const m of members) {
            const r = atScale(m, z);
            x = Math.min(x, r.x);
            y = Math.min(y, r.y);
            right = Math.max(right, r.x + r.w);
            bottom = Math.max(bottom, r.y + r.h);
          }
          return { x, y, w: right - x, h: bottom - y };
        };
        return { ...at(b.v.z), at };
      }
    }
    return { x: b.v.x + s.x / b.v.z, y: b.v.y + s.y / b.v.z, w: s.w / b.v.z, h: s.h / b.v.z };
  }

  /** @param {Target} w @param {number} z */
  const atScale = (w, z) => w.at ? w.at(z) : w;

  // Width and height grow monotonically, gaining the unused part of
  // each ancestor's band and edges. Fit both at the landing scale.
  /** @param {Target} w */
  function frameOf(w, share = FILL, lock = false) {
    const height = Math.max(1, b.size.h - b.top);
    // (the names of the rows are held at the left of it)
    const names = !lock && w.beside ? heldWide(b.size.w, b.unit) : 0, wide = b.size.w - names;
    const maxAspect = lock ? Math.max(1, b.size.w / 200) : Infinity;
    const fit = (/** @type {number} */ z) => {
      const r = atScale(w, z);
      const most = lock ? r.w * Math.max(1, b.size.h / 200) : Infinity;
      return Math.max(Math.min(r.w, r.h * maxAspect) / wide, Math.min(r.h, most) / height) * z;
    };
    let lo = 0, hi = Math.min(1e13, share * wide / w.w);
    while (hi < 1e13 && fit(hi) < share - 1e-12) hi = Math.min(1e13, hi * 2);
    // The common width-limited case already fits.
    if (Math.abs(fit(hi) - share) < 1e-12) lo = hi;
    for (let i = 0; i < 48 && lo < hi; ++i) {
      const z = (lo + hi) / 2;
      if (fit(z) < share) lo = z;
      else hi = z;
    }
    // (on a map of fixed places a thing as wide as all of it is gone to and not away from: no farther off than the whole)
    const kept = !lock && rooted()?.c.keeps;
    const z = Math.max(b.floor, hi, kept ? home().z : 0), r = atScale(w, z);
    const to = { z, x: r.x + (r.w - (b.size.w + names) / z) / 2, y: r.y + (r.h - (b.size.h + b.top) / z) / 2 };
    return kept ? within(to) : to;
  }

  /** What there is fills the window: past an edge of the map there is only as much as shows that it is the edge. (A map that could be pushed nearly away left
   * people in a blank window) @param {View} n @returns {View} */
  function within(n) {
    if (keeps()) return inside(n);
    const W = b.size.w / n.z, H = (b.size.h - b.top) / n.z, y0 = -b.top / n.z, e = ends(), low = (/** @type {number} */ a, /** @type {number} */ z, /** @type {number} */ s) => Math.min(a, z - s) - EDGE * s;
    return { z: n.z, x: A.clamp(n.x, low(e.x, e.x1, W), Math.max(e.x, e.x1 - W) + EDGE * W), y: y0 + A.clamp(n.y - y0, low(e.y, e.y1, H), Math.max(e.y, e.y1 - H) + EDGE * H) };
  }
  /** the same on a map of fixed places. Its margins are the share of the window that they have when all of it is seen, so that
   * going out ends in that view, wherever one comes from @param {View} n @returns {View} */
  function inside(n) {
    const h = home(), e = ends(), sides = (/** @type {number} */ at, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ at0, /** @type {number} */ all, /** @type {number} */ seen) => {
      const low = from - (from - at0) / all * seen, high = to + Math.max(.02, (at0 + all - to) / all) * seen - seen;
      return A.clamp(at, low, Math.max(low, high));
    };
    const W = b.size.w / n.z, H = (b.size.h - b.top) / n.z, y0 = b.top / n.z, hy = h.y + b.top / h.z;
    return { z: n.z, x: sides(n.x, e.x, e.x1, h.x, b.size.w / h.z, W), y: sides(n.y + y0, e.y, e.y1, hy, (b.size.h - b.top) / h.z, H) - y0 };
  }
  /** where the things on the map begin and end: its own margin, close to, is as wide as a window */
  function ends() {
    const h = rooted(), t = tall();
    if (!h) return { x: 0, y: 0, x1: 1, y1: t };
    if (h.ends) return h.ends;
    const r = h.c.rects, e = { x: 1, y: t, x1: 0, y1: 0 };
    for (const k of h.kids[0] ?? []) {
      const x = num(r, 4 * k), y = num(r, 4 * k + 1);
      e.x = Math.min(e.x, x); e.y = Math.min(e.y, y * t); e.x1 = Math.max(e.x1, x + num(r, 4 * k + 2)); e.y1 = Math.max(e.y1, (y + num(r, 4 * k + 3)) * t);
    }
    return h.ends = e.x1 > e.x ? e : { x: 0, y: 0, x1: 1, y1: t };
  }

  /** the view from a place over a thing: where the middle of the window is in it, in parts of its box, and how many pixels wide it is, so that as much is open in it on any window @param {Target} w @param {readonly number[]} e @returns {View} */
  const eyeOn = (w, e) => {
    const ex = num(e, 0), ey = num(e, 1), span = num(e, 2);
    let z = span / w.w;
    // (the edges of what it is in are of one width, so it is not quite in proportion: a few steps are enough)
    for (let i = 0; i < 40; ++i) {
      const wide = atScale(w, z).w * z;
      if (Math.abs(wide / span - 1) < 1e-13) break;
      z *= span / wide;
    }
    const r = atScale(w, z);
    return { z, x: r.x + ex * r.w - b.size.w / 2 / z, y: r.y + ey * r.h - b.size.h / 2 / z };
  };
  /** What the eye is over and from where, so that it can be come back to: by what is there and not by where that is, which changes with the files and with the window. null: it is at home. OK: what may be named @param {((id: string) => boolean) | null} [ok] */
  function spot(ok = null) {
    const h = home();
    if (Math.abs(b.v.z / h.z - 1) < 0.01 && Math.abs(b.v.x - h.x) * b.v.z < 4 && Math.abs(b.v.y - h.y) * b.v.z < 4) return null;
    const f = b.scene.facing(b.size, ok), s = f || { id: rootId(), ...A.place(b.v, { x: 0, y: 0, w: 1, h: tall() }) };
    const at = (/** @type {number} */ n, /** @type {number} */ px) =>
      +n.toFixed(A.clamp(Math.ceil(Math.log10(Math.max(1, px))) + 1, 2, 15));
    return { id: s.id, eye: [
      at((b.size.w / 2 - s.x) / s.w, s.w),
      at((b.size.h / 2 - s.y) / s.h, s.h),
      +s.w.toPrecision(12)
    ] };
  }

  /** a thing, as the scene has it, or as its chunk does when it is not drawn: with large type, or gathered with others. What is named can
   * always be opened @param {string} id @returns {Shown | null} */
  function known(id) {
    const s = b.scene.of(id);
    if (s) return s;
    const at = b.space.holder(id), h = at && b.space.peek(at);
    const i = h ? h.at.get(id) : null, w = h ? placeOf(id) : null;
    if (!h || i == null || !w) return null;
    const c = h.c, more = num(c.more, i);
    return { id, name: /** @type {string} */ (c.names[i]), kind: kindIn(c, i), chunk: c.id, i, ...A.place(b.v, w), depth: 1, near: false, head: 0, parts: !!(more & 1) || !!h.kids[i]?.length, like: c.like && c.likes ? /** @type {string} */ (c.likes[num(c.like, i)]) : '', more, up: c.ids[num(c.up, i)] ?? null, size: num(c.size, i), note: /** @type {string} */ (c.notes[i]) };
  }

  /** what is beside a thing and can be opened as it is, in the map's order. Of a part of a file: what is beside the file @param {string} it */
  function beside(it) {
    const id = b.space.text(it, 0, 0).whole || it, at = b.space.holder(id), c = at && b.space.peek(at)?.c;
    const i = c ? c.ids.indexOf(id) : -1;
    return !c || i < 0 ? [] : c.ids.flatMap((q, k) => k && c.up[k] === c.up[i] && num(c.more, k) & 2 ? [{ id: q, name: /** @type {string} */ (c.names[k]), here: k === i }] : []);
  }
  return Object.freeze({
    home, least, keeps, placeOf, worldOf, atScale, frameOf, within, eyeOn, spot, known, beside,
    facing: (/** @type {((id: string) => boolean) | null} */ ok = null) => b.scene.facing(b.size, ok), of: (/** @type {string} */ id) => b.scene.of(id), at: (/** @type {number} */ x, /** @type {number} */ y) => b.scene.at(x, y),
    bar: (/** @type {number} */ x, /** @type {number} */ y) => b.scene.barAt(x, y),
    /** how a thing is opened, or null. text: as the text that it is, though it has parts to go into @param {string} id */
    traits: (id, text = false) => { const n = b.held?.id === id ? b.held.n : known(id); return n && b.traits(n, text); },
    get view() { return A.camera(b.v, b.space, b.unit); }, get to() { return A.camera(b.to, b.space, b.unit); }, get shown() { return b.scene.shown; }, get root() { return rootId(); },
    get size() { return b.size; }, get top() { return b.top; }, get floor() { return b.floor; }, get unit() { return b.unit; }, get ready() { return b.ready; }, get still() { return b.still; },
    /** of what a scope found the next after one of them, or the first @param {string | null} after @returns {string | null} */
    found(after) { let on = !after || !b.lit?.has(after); for (const id of b.lit || []) { if (on) return id; on = id === after; } return null; },
    get edge() { return b.edge; }, get only() { return b.only; }, get canTurn() { return b.canTurn; }, get canScope() { return b.canScope; }, get likes() { return b.likes; }, get total() { return b.total; },
    /** the id of what is open, once the way in is over */ get held() { return b.held && !b.held.going ? b.held.id : null; },
  });
}
export { FILL, sight };
