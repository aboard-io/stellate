// @ts-check
// THE STAGE (decision 17 of docs/LIBRARY.md). Each open place and each view is one element, a child of the stage from when it
// is mounted until it is closed. It is never moved in the page and never made again: only where it stands, how large it is
// and whether it is seen changes. So the caret, the scroll and the sound go on through every change of shell. MIT
import { plain } from '../../../command-graph/json.js';
import { uniqueId, SIGNS, h, renew, sign, stops } from './dom.js';
/** @typedef {import('../core/shell.js').Box} Box */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Json} Json */
/** @typedef {import('../core/shell.js').Rect} Rect */
/** @typedef {ReturnType<typeof import('../core/shell.js').resolve>} Resolved */
/** a part can be pulled to another size here. type: how large the type is. max: the most px that it may have @typedef {Resolved['grips'][number] & { type: number, max: number }} Grip */
/** where everything stands in a window of w by h. said: the size of type that was asked for, without the look's own @typedef {Omit<Resolved, 'grips'> & { w: number, h: number, type: number, said: number, grips: readonly Grip[] }} Laid */
/** what the library's own views have, and those of plug-ins some of @typedef {{ show?: (place: import('../../../../../types/shell.js').Place) => void, update?: () => void, renew?: () => void }
 *   & Partial<Pick<ReturnType<typeof import('./map.js').mountMap>, 'map' | 'level' | 'news' | 'again'>>} View */
/** what is in a frame @typedef {import('../../../../../types/body.js').Body & Omit<View, 'update'>} Inside */
/** owner: whose body or view is in it, '' for the library's, null when nothing could be put in it
 * @typedef {{ key: string, place: string | null, view: string | null, el: HTMLElement, head: HTMLElement, box: HTMLElement, body: Inside | null, box0: Box | null, owner: string | null,
 *   resting: boolean, last: HTMLElement | null, seen: number, thing: Thing | null, watch: ResizeObserver, was: string, scrolls: Map<Element, [number, number]> }} Frame */
/** how many may rest at once. Of more, the one that was seen longest ago is put away, if nothing in it would be lost */
const REST = 8;

/** @param {HTMLElement} root @param {{ mount: (f: Frame, kept: Json | undefined) => Inside, title: (id: string) => string, holds: (id: string) => readonly { why: string }[],
 *   close: (id: string) => void, front: (id: string) => void, tab: (region: string, id: string) => void, instead: (id: string, of: string) => void, size: (region: string, px: number) => void, returns: (id: string) => string,
 *   from: (id: string) => Rect | null, grown: () => void,
 *   words: (k: string, name?: string) => string, motion: () => number, fault: (e: unknown, f: Frame) => void }} o
 * from: where the thing is on the map that is seen, in px of the root. grown: one that grew out of it is whole */
function createStage(root, o) {
  /** @type {Map<string, Frame>} */ const frames = new Map();
  /** what a body gave when it was put away @type {Map<string, Json>} */ const kept = new Map();
  /** @type {Map<string, HTMLElement>} */ const shades = new Map();
  /** @type {Map<string, HTMLElement>} */ const grips = new Map();
  /** what each of them pulls now @type {Map<string, Grip>} */ const pulls = new Map();
  let turn = 0, narrow = false;
  /** @type {readonly Box[]} */ let shown = [];

  /** @param {Box} b @returns {Frame} */
  function make(b) {
    const head = h('header', { class: 'za-h' }), box = h('div', { class: 'za-in' }), el = h('section', { class: 'za-f', 'data-key': b.key, 'data-place': b.place, 'data-view': b.view }, head, box);
    /** @type {Frame} */ const f = { key: b.key, place: b.place, view: b.view, el, head, box, body: null, box0: null, resting: false, last: null, seen: 0, thing: null, owner: null, was: '', scrolls: new Map(),
      watch: new ResizeObserver(() => { if (!f.resting) { scrolled(f); call(f, b => b.resize?.({ w: box.clientWidth, h: box.clientHeight })); } }) };
    el.addEventListener('focusin', (/** @type {Event} */ e) => { f.last = /** @type {HTMLElement} */ (e.target); });
    // Where a person scrolled to. A box that has become larger may not go as far: that is not a person's doing, and is not kept
    el.addEventListener('scroll', (/** @type {Event} */ e) => {
      const t = /** @type {Element} */ (e.target), was = f.scrolls.get(t);
      // (one that was drawn again is another element: the one before is let go, with all that was in it)
      if (!was) for (const old of f.scrolls.keys()) if (!old.isConnected) f.scrolls.delete(old);
      if (f.resting || !(t instanceof Element)) return;
      const at = (/** @type {number} */ now, /** @type {number} */ most, /** @type {number} */ before) => now >= most - 1 && before > now ? before : now;
      f.scrolls.set(t, [at(t.scrollLeft, t.scrollWidth - t.clientWidth, was?.[0] ?? 0), at(t.scrollTop, t.scrollHeight - t.clientHeight, was?.[1] ?? 0)]);
    }, { capture: true, passive: true });
    frames.set(b.key, f);
    return f;
  }
  /** @param {Frame} f */
  function begin(f) {
    try { f.body = o.mount(f, kept.get(f.key)); } catch (e) {
      o.fault(e, f);
      f.body = {};
      f.box.replaceChildren(h('div', { class: 'za-bad', role: 'alert' }, h('p', { text: o.words('broken') }), h('button', { type: 'button', class: 'za-b edged', text: o.words('again'), onclick: () => { f.box.replaceChildren(); begin(f); } })));
    }
    kept.delete(f.key);
    f.watch.observe(f.box);
    if (f.body?.tools && f.box0) dressed(f, f.box0);
  }
  /** @template T @param {Frame} f @param {(body: Inside) => T} does @returns {T | undefined} */
  function call(f, does) { try { return f.body ? does(f.body) : undefined; } catch (e) { o.fault(e, f); return undefined; } }
  /** @param {Frame} f */
  function scrolled(f) {
    for (const [e, [x, y]] of f.scrolls) {
      if (!e.isConnected) { f.scrolls.delete(e); continue; }
      if (Math.abs(e.scrollLeft - x) > 1) e.scrollLeft = x;
      if (Math.abs(e.scrollTop - y) > 1) e.scrollTop = y;
    }
  }
  /** what its next `mount` is given. It is data, and nothing that holds on to the page @param {Frame} f */
  function keeps(f) {
    const k = call(f, b => b.keep?.());
    if (k === undefined) return;
    try { kept.set(f.key, plain(k, 'what keep() gives')); } catch (e) { o.fault(e, f); }
  }
  /** @param {Frame} f @param {boolean} keep */
  function away(f, keep) {
    if (keep) keeps(f); else kept.delete(f.key);
    f.watch.disconnect();
    if (grows.delete(f)) under(f, false);
    call(f, b => b.close?.());
    f.el.remove();
    frames.delete(f.key);
  }
  /** whether something in it would be lost, or is still heard @param {Frame} f */
  const lives = f => f.view !== null || o.holds(/** @type {string} */ (f.place)).length > 0 || f.el.contains(document.activeElement) ||
    [...f.el.querySelectorAll('audio,video')].some(m => !(/** @type {HTMLMediaElement} */ (m).paused));

  /** @param {Frame} f @param {Box} b */
  function dressed(f, b) {
    const id = b.place, small = narrow && b.layer, holds = id === null ? [] : o.holds(id), tabs = b.tabs.length > 1 ? b.tabs : [];
    const tools = f.body?.tools || null;
    if (tools) tools.dataset['key'] = 'tools';
    const key = JSON.stringify([!!tools, b.head, b.tabs, b.of, b.of !== null && o.title(b.of), small, holds, b.layer, id !== null && o.returns(id), id !== null && o.title(id)]);
    if (key === f.was) return;
    f.was = key;
    f.el.classList.toggle('bare', !b.head);
    if (!tabs.length || !b.head) {
      f.box.removeAttribute('role');
      f.box.removeAttribute('aria-labelledby');
    }
    if (!b.head || id === null) {
      f.el.removeAttribute('aria-labelledby');
      if (id !== null) f.el.setAttribute('aria-label', o.title(id));
      return;
    }
    const had = f.head.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement).dataset['key'] : null;
    const name = o.title(id), closes = b.layer || tabs.some(t => t.how === 'front') || o.returns(id) !== '';
    const title = h('h2', { id: uniqueId(), tabindex: -1, 'data-key': 'title', text: name });
    const pick = (/** @type {string} */ t) => {
      const n = /** @type {Box} */ (f.box0), how = n.tabs.find(q => q.id === t)?.how;
      if (how === 'front') o.front(t); else if (how === 'instead') { if (t !== id) o.instead(t, id); } else o.tab(n.in, t);
    };
    const selected = uniqueId();
    if (tabs.length) {
      f.box.id ||= uniqueId();
      f.box.setAttribute('role', 'tabpanel');
      f.box.setAttribute('aria-labelledby', selected);
    }
    const list = tabs.length ? h('div', { class: 'za-tabs', 'data-key': 'tabs', role: 'tablist', 'aria-label': o.words(tabs[0]?.how === 'front' ? 'open' : 'parts') }, tabs.map(t => h('button', {
      type: 'button', role: 'tab', id: t.on ? selected : null,
      'aria-controls': f.box.id, 'aria-selected': t.on, tabindex: t.on ? 0 : -1, 'data-key': 'tab ' + t.id, text: t.name,
      onclick: () => pick(t.id) }))) : null;
    list?.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const tabs = f.box0?.tabs || [], i = tabs.findIndex(t => t.on), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : undefined;
      const t = n === undefined ? undefined : tabs[(n + tabs.length) % tabs.length];
      if (!t) return;
      e.preventDefault();
      pick(t.id);
      // (it may be another place's head that is seen now)
      const next = [...root.querySelectorAll('.za-f:not(.rest) [role=tab][aria-selected=true]')].find(q => /** @type {HTMLElement} */ (q).dataset['key'] === 'tab ' + t.id);
      if (next instanceof HTMLElement) next.focus();
    });
    const shut = (/** @type {boolean} */ back) => h('button', { type: 'button', class: 'za-b sq', 'data-key': 'close', 'aria-label': back ? o.words('backTo', o.returns(id) || o.words('all')) : o.words('closeIt', name), title: back ? null : o.words('close'), onclick: () => o.close(id) }, sign(back ? SIGNS.back : SIGNS.close));
    f.head.className = 'za-h' + (small && closes ? ' small' : '');
    if (tabs.length) title.className = 'za-out';
    // (the name of a tab says too little when what it is a part of is not said)
    const whole = b.of === null ? null : h('b', { class: 'za-of', 'data-key': 'of', text: o.title(b.of) });
    renew(f.head, [small && closes ? shut(true) : null, title, whole, list, holds.length ? h('span', { class: 'held', 'data-key': 'held', text: o.words('unsaved') }) : null, h('span', { class: 'za-gap', 'data-key': 'gap' }), tools, !small && closes ? shut(false) : null].filter(q => q !== null));
    f.el.setAttribute('aria-labelledby', title.id);
    if (had && !f.head.contains(document.activeElement)) { const e = [...f.head.querySelectorAll('[data-key]')].find(q => /** @type {HTMLElement} */ (q).dataset['key'] === had); if (e instanceof HTMLElement) e.focus(); }
  }

  /** @param {Map<string, HTMLElement>} have @param {string} key @param {() => HTMLElement} build */
  const once = (have, key, build) => { let e = have.get(key); if (!e) { e = build(); have.set(key, e); root.append(e); } return e; };
  /** @param {Map<string, HTMLElement>} have @param {Set<string>} want */
  const rid = (have, want) => { for (const [k, e] of have) if (!want.has(k)) { e.remove(); have.delete(k); } };

  /** Puts everything where it belongs. closed: the places that were closed since
   * @param {Laid} r @param {readonly string[]} closed @param {boolean} asked whether a question is over it all */
  function place(r, closed, asked) {
    ++turn;
    narrow = r.w / r.type < 600;
    const now = new Set(r.boxes.map(b => b.key)), modal = r.boxes.find(b => b.key === r.modal);
    // (one that was put away before and is closed now begins anew the next time)
    for (const p of closed) kept.delete('place ' + p);
    // (what is still there gives its room up first)
    for (const f of [...frames.values()]) if (!now.has(f.key)) { if (f.place !== null && closed.includes(f.place)) away(f, false); else rest(f, true); }
    for (const b of r.boxes) {
      const old = frames.get(b.key), f = old || make(b), s = f.el.style;
      const was = f.box0;
      s.transform = `translate(${b.x}px,${b.y}px)`;
      s.width = b.w + 'px';
      s.height = b.h + 'px';
      s.zIndex = String(b.z);
      f.el.dataset['in'] = b.in;
      if (b.from) f.el.dataset['from'] = b.from; else delete f.el.dataset['from'];
      f.el.classList.toggle('framed', b.framed);
      f.el.classList.toggle('edge-l', b.x > 0 && !b.framed);
      f.el.classList.toggle('edge-t', b.in === 'drawer' || b.layer && !b.framed && r.boxes.some(q => q !== b && q.in === b.in && q.y + q.h === b.y));
      f.el.setAttribute('role', b.modal ? 'dialog' : 'region');
      if (b.modal) f.el.setAttribute('aria-modal', 'true'); else f.el.removeAttribute('aria-modal');
      if (b.view) f.el.setAttribute('aria-label', o.words('view.' + b.view));
      f.box0 = b;
      f.seen = turn;
      dressed(f, b);
      if (!old) { root.append(f.el); begin(f); }
      rest(f, b.covered);
      f.el.inert = asked || b.covered || !!modal && b.z < modal.z;
      if (!b.covered && was && (was.w !== b.w || was.h !== b.h)) scrolled(f);
      if (!old && b.from === 'end' && o.motion() > 0) f.el.animate([
        { transform: `translate(${b.x + Math.min(80, b.w / 4)}px,${b.y}px)`, opacity: 0 },
        { transform: s.transform, opacity: 1 }], { duration: 160 * o.motion(), easing: 'ease-out' });
      else if (b.from === 'place' && (!old) && o.motion() > 0) grow(f, b);
      else if (!old && b.layer && o.motion() > 0) f.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 * o.motion() });
    }
    for (const s of r.shades) {
      const e = once(shades, String(s.z), () => h('div', { class: 'za-shade', 'aria-hidden': 'true', onclick: () => e.dataset['close'] ? o.close(e.dataset['close']) : e.dispatchEvent(new CustomEvent('za-peek', { bubbles: true })) }));
      Object.assign(e.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px', zIndex: String(s.z) });
      e.dataset['close'] = s.close;
    }
    rid(shades, new Set(r.shades.map(s => String(s.z))));
    for (const g of r.grips) grip(g, asked || !!modal);
    rid(grips, new Set(r.grips.map(g => g.region)));
    // the oldest that rest are put away
    const l = [...frames.values()].filter(f => f.resting && f.place !== null && !lives(f)).sort((a, b) => a.seen - b.seen);
    const all = [...frames.values()].filter(f => f.resting && f.place !== null).length;
    for (const f of l.slice(0, Math.max(0, all - REST))) away(f, true);
    shown = [...r.boxes].sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
    // (what a screen reader goes through is in the order in which it stands, and the elements stay where they are)
    root.setAttribute('aria-owns', shown.map(b => { const e = /** @type {Frame} */ (frames.get(b.key)).el; return (e.id ||= uniqueId()); }).join(' '));
  }
  /** those that grow, and how to end it @type {Map<Frame, Animation>} */ const grows = new Map();
  /** what a place lies over is seen while the place is not whole. It rests all the same @param {Frame} f @param {boolean} on */
  function under(f, on) {
    for (const q of frames.values()) if (q.view !== null && q !== f) {
      const seen = on && (q.box0?.in === f.box0?.in || q.view === 'map' && f.box0?.from === 'place') && (q.box0?.z ?? 0) < (f.box0?.z ?? 0);
      q.el.classList.toggle('under', seen);
      if (q.resting) call(q, b => seen ? b.wake?.() : b.rest?.());
    }
  }
  /** out of where it is on the map @param {Frame} f @param {Box} b */
  function grow(f, b) {
    const q = o.from(/** @type {string} */ (f.place)), to = f.el.style.transform;
    if (!q) return;
    const k = q.w / b.w, a = f.el.animate([
      { transformOrigin: '0 0', transform: `translate(${q.x}px,${q.y}px) scale(${k})`, clipPath: `inset(0 0 ${Math.max(0, b.h - q.h / k)}px 0)`, opacity: 0 },
      { opacity: 1, offset: 0.35 },
      { transformOrigin: '0 0', transform: `${to} scale(1)`, clipPath: 'inset(0 0 0 0)', opacity: 1 }],
    { duration: 240 * o.motion(), easing: 'cubic-bezier(.2,.7,.2,1)' });
    grows.set(f, a);
    under(f, true);
    const done = () => { if (grows.get(f) !== a) return; grows.delete(f); under(f, false); o.grown(); };
    a.finished.then(done, done);
  }
  /** @param {Frame} f @param {boolean} on */
  function rest(f, on) {
    if (f.resting === on) return;
    // (its size stays while it is not seen, and so does everything that is scrolled in it)
    f.resting = on;
    f.el.classList.toggle('rest', on);
    f.el.inert = on;
    call(f, b => on ? b.rest?.() : b.wake?.());
    if (!on) scrolled(f);
  }
  /** @param {Grip} g @param {boolean} off */
  function grip(g, off) {
    pulls.set(g.region, g);
    const e = once(grips, g.region, () => {
      const q = h('div', { class: 'za-grip ' + (g.wide ? 'wide' : 'tall'), role: 'separator', tabindex: 0, 'aria-orientation': g.wide ? 'vertical' : 'horizontal', 'aria-label': o.words('size') });
      let from = 0, px = 0;
      const at = (/** @type {PointerEvent} */ v) => (now().wide ? v.clientX : v.clientY), now = () => /** @type {Grip} */ (pulls.get(g.region));
      q.addEventListener('pointerdown', (/** @type {PointerEvent} */ v) => { q.setPointerCapture(v.pointerId); from = at(v); px = now().px; v.preventDefault(); });
      q.addEventListener('pointermove', (/** @type {PointerEvent} */ v) => { if (q.hasPointerCapture(v.pointerId)) o.size(g.region, px + (at(v) - from) * (now().end ? -1 : 1) / now().type); });
      q.addEventListener('keydown', (/** @type {KeyboardEvent} */ v) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[v.key];
        if (d) { v.preventDefault(); o.size(g.region, now().px + d * (now().end ? -16 : 16)); }
      });
      return q;
    });
    e.inert = off;
    const frame = [...frames.values()].find(f => f.box0?.in === g.region && !f.resting);
    if (frame) e.setAttribute('aria-controls', frame.el.id ||= uniqueId());
    else e.removeAttribute('aria-controls');
    e.setAttribute('aria-valuemin', String(Math.min(80, Math.floor(g.px))));
    e.setAttribute('aria-valuemax', String(g.max));
    e.setAttribute('aria-valuenow', String(Math.round(g.px)));
    Object.assign(e.style, { left: g.x + 'px', top: g.y + 'px', [g.wide ? 'height' : 'width']: g.long + 'px' });
  }

  const api = {
    place, frames, under,
    /** whether it is still on its way out of the map @param {string} id */ growing: id => [...grows.keys()].some(f => f.place === id),
    /** @param {string} id */ of: id => frames.get('place ' + id) || null,
    /** the frame that an element is in @param {Node | null} e */ holding: e => [...frames.values()].find(f => f.el.contains(e)) || null,
    /** the elements that Tab goes to, as they stand in the window */
    stops() {
      return shown.flatMap(b => {
        const f = /** @type {Frame} */ (frames.get(b.key)), g = [...grips].filter(([n]) => n === b.in).map(([, e]) => e).filter(e => !e.inert);
        return f.resting || f.el.inert ? [] : [...stops(f.el), ...g];
      });
    },
    /** gives a frame the focus: what had it last, or the first thing to do. By touch its name, so that no keyboard comes up @param {Frame} f @param {boolean} touch
     * @param {boolean} [came] what is in it has just come: then its head is not enough */
    focus(f, touch, came = false) {
      const last = f.last;
      if (last?.isConnected && f.el.contains(last) && last.getClientRects().length && !(/** @type {{ disabled?: boolean }} */ (last).disabled)) last.focus({ preventScroll: true });
      if ((came ? f.box : f.el).contains(document.activeElement)) return;
      const e = f.box.querySelector('[data-focus]') || (touch ? null : stops(f.box)[0]) || f.head.querySelector('[aria-selected=true]')
        || (f.box0?.head && f.head.querySelector('h2')) || f.box;
      if (e === f.box) f.box.tabIndex = -1;
      /** @type {HTMLElement} */ (e).focus({ preventScroll: true });
    },
    /** the regions that F6 goes round */
    round: () => shown.map(b => /** @type {Frame} */ (frames.get(b.key))).filter(f => !f.resting && !f.el.inert),
    /** things have other facts */
    changed(/** @type {(id: string) => Thing | null} */ thing) {
      for (const f of frames.values()) {
        if (f.place === null) { call(f, b => /** @type {View} */ (b).update?.()); continue; }
        const t = thing(f.place);
        if (!t || t === f.thing) continue;
        f.thing = t;
        call(f, b => b.update?.(t));
        if (f.box0) dressed(f, f.box0);
      }
    },
    /** What is in a frame is made anew, as when a thing has come that others waited for. The frame stays @param {Frame} f
     * @param {boolean} [keep] with what it keeps */
    anew(f, keep = false) {
      const had = f.box.contains(document.activeElement);
      f.watch.unobserve(f.box);
      if (keep) keeps(f);
      call(f, b => b.close?.());
      f.box.replaceChildren();
      f.last = null;
      begin(f);
      if (f.resting) call(f, b => b.rest?.());
      return had;
    },
    /** the words have changed */
    renew() { for (const f of frames.values()) f.was = ''; },
    heads() { for (const f of frames.values()) if (f.box0) dressed(f, f.box0); },
    close() { for (const f of [...frames.values()]) away(f, false); for (const e of [...shades.values(), ...grips.values()]) e.remove(); },
  };
  return api;
}
export { createStage };
