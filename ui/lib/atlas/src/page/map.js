// @ts-check
// THE MAP AS A VIEW. It is the map of ui/lib/atlas over the same things and the same state. What is opened on it is a place of
// the shell, on the stage, and not in the map: the map goes there, and comes back when the place is closed. MIT
import * as Atlas from '../../atlas.js';
import { joined } from '../core/joins.js';
import { overlaid } from '../core/overlay.js';
import { drawing, placed } from '../draw/pen.js';
import { h } from './dom.js';
import { createFaces } from './faces.js';

/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Json} Json */
/** @typedef {import('../../../../../types/plugin.js').Lens} Lens */
/** @typedef {import('../../../../../types/plugin.js').LiveAt} LiveAt */
/** @typedef {import('../../index.js').Chunk} Chunk */
/** @typedef {import('../../index.js').View} Eye */
/** @typedef {import('../core/places.js').Own} Own */
/** @typedef {import('./app.js').Marked} Marked */
/** @typedef {import('../../scene.js').Shown} Shown */
/** @typedef {{ w: number, h: number }} Size */
/** @typedef {import('../../atlas.js').Over} Over */

/** @param {HTMLElement} box @param {import('./app.js').App} app */
function mountMap(box, app) {
  const href = new URL('../../atlas.css', import.meta.url).href;
  if (!document.querySelector(`link[href="${href}"]`)) document.head.append(h('link', { rel: 'stylesheet', href }));
  const el = h('div', { class: 'za-map', 'data-key': 'map' }), legend = h('div', { class: 'za-legend', hidden: true });
  el.setAttribute('aria-description', app.words('mapHelp'));
  box.append(legend, el);
  /** the controls in things, each plug-in's in a box of its own @type {Map<string, HTMLElement>} */ const uses = new Map();
  /** what the map does because the state says so is not told back */ let led = false;
  /** what it was last sent to open */ let sent = '';
  /** what was chosen when it last went by that */ let was = /** @type {string | null} */ (null);
  // (a range, such as "1 – 200", is only for the eye: what is chosen in one that nobody has gone into is what it is a range of)
  const { thingOf } = app.source, chosen = () => map.chosen === null ? null : thingOf(map.chosen);
  const faces = createFaces(app, () => map.wake());
  /** what plug-ins said the last time @type {readonly Marked[] | null} */ let said = null;

  // ---- the things, as the map asks for them
  /** @param {string} id @param {AbortSignal} signal */
  async function chunk(id, signal) {
    const c = await app.source.chunk(id, signal);
    return mapChunk(c, app.thing, app.lenses(), app.valueOfLens);
  }
  /** what a kind reads out of a thing is a sheet, which the map sets at every size
   * @param {string} id @param {number} from @param {AbortSignal} signal */
  async function content(id, from, signal) {
    const t = app.thing(id), read = t ? app.kindAs(t).kind.read : undefined;
    const c = !read || app.source.has ? await app.source.content(id, from, signal) : null;
    const sheet = t && read?.(c, t);
    // (the map reads what it knows of this, by the same names. Of nothing it says that it could not be had)
    return /** @type {import('../../index.js').Content} */ (/** @type {unknown} */ (sheet ? { type: 'text', lines: [], total: 0, from: 0, ...c, sheet } : c));
  }

  // ---- what plug-ins say on things
  /** @type {Map<string, readonly string[]>} */ const ways = new Map();
  /** what a thing is in, as the map has it. What is not known is asked for @param {string} id @returns {readonly string[]} */
  function way(id) {
    const had = ways.get(id);
    if (had) return had;
    ways.set(id, []);
    app.source.path(id).then((/** @type {readonly string[]} */ l) => { ways.set(id, [...l, id]); map.wake(); }, () => {});
    return [];
  }
  /** @type {NonNullable<import('../../atlas.js').Options['over']>} */ const over = (shown, win, api) => {
    const now = app.overlays(), joins = now.flatMap(q =>
      q.joins.map(j => ({ ...j, color: app.look.names[q.whose + ':' + j.color] || app.look.names[j.color] || j.color }))), unit = api.model.unit * app.look.scale;
    /** @type {Over[]} */ const out = [];
    let more = false;
    if (joins.length) {
      const q = joined(joins, { shown, win, unit, way, colorOf: c => c });
      out.push(...q.ops);
      more = q.live;
    }
    for (const how of /** @type {const} */ (['live', 'ruler'])) for (const q of now) if (q[how]) more = lively(q, how, shown, win, unit, api.draw.measure, out) || more;
    more = used(now, shown, win, unit) || more;
    if (more) requestAnimationFrame(() => map.lively());
    return now.length ? out.concat(overlaid(now, { shown, win, unit: api.model.unit * app.look.scale, look: app.look, way,
      measure: api.draw.measure, sign: app.signOf })) : [];
  };

  /** the controls that plug-ins have in things, put where those are now. While something opens there are none
   * @param {readonly Marked[]} now @param {readonly Shown[]} shown @param {Size} win @param {number} unit */
  function used(now, shown, win, unit) {
    let more = false;
    // (what a plug-in says is made anew when the things change, and its controls stay)
    const mine = new Map(now.filter(q => q.controls).map((q, i) => [q.whose + ' ' + i, q]));
    for (const [name, e] of uses) if (!mine.has(name)) { e.remove(); uses.delete(name); }
    for (const [name, q] of mine) {
      let e = uses.get(name);
      if (!e) uses.set(name, e = el.appendChild(h('div', { class: 'atlas-uses' })));
      e.hidden = !['free', 'approach'].includes(map?.lock.state ?? '');
      if (e.hidden) continue;
      if (e.style.zoom !== String(unit)) e.style.zoom = String(unit);
      try {
        more = !!q.controls?.(e, placesOf(shown, win, unit)) || more;
      } catch (x) {
        q.controls = null;
        app.blame('overlay.throws', `${q.whose} controls`, x, '');
      }
    }
    return more;
  }
  /** where things are in px of the window at type 1 @param {readonly Shown[]} shown @param {Size} win @param {number} unit @returns {LiveAt} */
  function placesOf(shown, win, unit) {
    const by = new Map(shown.map(s => [s.id, s]));
    const of = (/** @type {string} */ id) => {
      const s = by.get(id);
      return s ? { x: s.x / unit, y: s.y / unit, w: s.w / unit, h: s.h / unit } : null;
    };
    return { of, w: win.w / unit, h: win.h / unit };
  }

  /** what a plug-in draws over the map at each frame. After a fault it draws no more
   * @param {Marked} q @param {'live' | 'ruler'} how @param {readonly Shown[]} shown @param {Size} win @param {number} unit
   * @param {import('../draw/ops.js').Measure} measure @param {Over[]} out */
  function lively(q, how, shown, win, unit, measure, out) {
    const { of, w, h } = placesOf(shown, win, unit);
    let more = false;
    try {
      const d = drawing(pen => { more = !!q[how]?.(pen, { of, w, h }); }, null, w, h, { measure, look: { type: app.look.type }, budget: 2000,
        paint: name => app.look.names[q.whose + ':' + name] || app.look.names[name] || name });
      if (d.marks.length) out.push(Object.assign(placed(d, { x: 0, y: 0, unit, id: `${q.whose} ${how}` }), how === 'ruler' && { top: true }));
    } catch (e) {
      q[how] = null;
      app.blame('overlay.throws', `${q.whose} ${how}`, e, '');
    }
    return more;
  }

  // (the things are the page's, and stay when the map goes)
  const source = { ...app.source, chunk, content, thing: app.thing, face: /** @type {NonNullable<import('../../index.js').Source['face']>} */ (faces.face), close() {} };
  const map = Atlas.create(el, {
    source, hosted: true, engine: app.engine, t: app.t, look: app.look, over,
    words: { map: app.words('view.map') }, icon: like => app.signOf(like, '') || '',
    traits(n) {
      const t = app.thing(n.id), q = t && app.openOf(t);
      return q && q.near !== false ? { width: q.width, height: q.height, scroll: q.scroll, ...q.panel === undefined ? {} : { panel: q.panel }, zoom: q.zoom || 'none' } : null;
    },
    // (it has arrived: what grew out of the map is there now)
    mount(n) { if (n.id !== sent && app.hasMap()) app.open(n.id); },
    moved() {
      if (led || !map?.ready || map.lock.state !== 'free' || app.state().front !== null) return;
      // (sent somewhere while a thing was still closing: now it can go)
      if (waits) { waits = false; show(); return; }
      if (chosen() !== app.state().chosen) app.choose(chosen());
    },
    told(t) { if (!led && app.state().front === null) app.say(t); },
    // (the eye has come to rest: where it is belongs to the state, so that an address and Back have it)
    address() { if (!led && app.hasMap() && app.state().front === null) eyeTold(); },
  });
  /** where the eye is as the state has it, as text */ let eyed = '';
  const same = (/** @type {Own['eye']} */ e) => e?.wide ? [e.id, e.x, e.y, e.wide].join() : '';
  function eyeTold() {
    // (a part of a long list is made up here: nobody else knows it by a name)
    const at = map.model.spot(id => !id.includes('\n')), [x, y, wide] = /** @type {[x: number, y: number, wide: number]} */ (at?.eye ?? [0, 0, 0]), eye = at ? { id: at.id, x, y, wide } : null;
    if (same(eye) === eyed) return;
    eyed = same(eye);
    app.eye(eye || { id: '' });
  }
  /** an address or a program put the eye somewhere else @param {NonNullable<Own['eye']>} eye */
  function eyeTo(eye) {
    eyed = same(eye);
    if (eyed) does('eye.over', { id: eye.id, x: eye.x, y: eye.y, wide: eye.wide, now: true });
    else does('eye.go', { id: map.space.source.root });
  }

  /** the library does it, and not a hand @param {string} c @param {Json} [a] */
  const does = (c, a) => map.model.tell('map:' + c, a);
  /** goes on from what the state says to what the map shows */
  let pending = '', waits = false;
  /** where the eye was before something opened that the map cannot open by itself @type {{ id: string, view: Eye } | null} */ let left = null;
  function show() {
    const target = app.state().chosen;
    if (target !== pending) pending = target !== null && app.immediate(target) ? target : '';
    if (!map.ready) return;
    const s = app.state(), id = app.hasMap() ? s.front : null, at = map.lock.state;
    led = true;
    try {
      key(s.look.layer);
      if (said !== (said = app.overlays())) map.wake();
      map.model.follow();
      // (one that has not come yet is gone to when it is here)
      if (id !== null && app.growing(id) && !app.openOf(app.thing(id))?.panel) return;
      if (id === null && left) {
        // (but not when something else has been chosen in it: that is gone to)
        if (at === 'free' && s.chosen === left.id) does('eye.fly', { ...left.view });
        left = null;
      }
      if (id !== null) into(id);
      else if (sent !== '' && at !== 'locked') {
        // (it was closed before the map had come to it: the map does not go on, or it would open it again when it arrives)
        sent = '';
        map.model.stop();
        if (at !== 'free') does('lock.close');
      } else if (at === 'locked') {
        sent = '';
        does('lock.close');
      } else if (at === 'free' && app.hasMap() && s.chosen !== null && app.afar(s.chosen) && app.thing(s.chosen)) {
        // (all of it is to be seen, with this in its frame, and it no longer goes where it was sent before)
        const { x, y, z } = map.model.home();
        does('eye.fly', { x, y, z, now: true });
        map.model.came(s.chosen);
        app.afar('');
      } else if (at === 'free' && s.chosen !== was && s.chosen !== chosen()) {
        // (only what was chosen since: what a hand chose on the map just now is on its way here)
        if (s.chosen === null) does('choose.none');
        else if (app.thing(s.chosen)) does('eye.go', { id: s.chosen, now: app.still() || pending === s.chosen });
      }
      if (at === 'free' && id === null && s.eye && same(s.eye) !== eyed) eyeTo(s.eye);
    } finally { led = false; }
    waits = id === null && at !== 'free' && s.chosen !== null && s.chosen !== was;
    if (!waits && (s.chosen === null || app.thing(s.chosen))) {
      was = s.chosen;
      pending = '';
    }
  }
  /** @param {string} id */
  function into(id) {
    const t = map.lock.id === id ? null : app.thing(id);
    if (!t) return;
    // A command or sibling tab already opened the panel on the stage.
    // Don't also send the camera to it. Release any previous full editor.
    if (app.openOf(t)?.panel) {
      if (map.lock.state !== 'free') does('lock.close');
      sent = '';
      return;
    }
    if (app.openOf(t)?.near === false || !app.openOf(t)) {
      // (it is never the map's own, so where the eye was is kept here)
      left = { id, view: left?.view || { x: map.view.x, y: map.view.y, z: map.view.z } };
      does('eye.go', { id, now: true });
      return;
    }
    left = null;
    sent = id;
    does('eye.go', { id, open: true, now: true });
  }
  /** what the colors say now, in words, over the map @param {string} name the lens */
  function key(name) {
    const lens = app.lenses().get(name);
    legend.hidden = !lens;
    if (!lens) return;
    const [least, most] = lens.ends;
    legend.replaceChildren(h('b', { text: lens.name }), h('span', { text: least }), h('i', { 'aria-hidden': 'true' }), h('span', { text: most }));
    legend.style.setProperty('--ramp', app.look.ramp.join());
  }
  el.addEventListener('atlas-ready', show);
  return {
    show, map, level: faces.level,
    /** another look */ renew() {
      el.setAttribute('aria-label', app.words('view.map'));
      el.setAttribute('aria-description', app.words('mapHelp'));
      map.model.dress(app.look);
      show();
    },
    /** things have come, or are elsewhere now */ news() { ways.clear(); if (app.overlays().length) map.wake(); },
    /** what is drawn or said on things is another */ again() { faces.clear(); ways.clear(); map.wake(); },
    /** something else is in front of it, or it is seen again */ rest() { map.rest(true); }, wake() { map.rest(false); },
    close() { map.close(); el.remove(); legend.remove(); },
  };
}
/** Preserve layout weights for rules. A missing lens value is -1.
 * @param {Chunk} chunk @param {(id: string) => Thing | null} thing @param {ReadonlyMap<string, Lens>} lenses
 * @param {(lens: Lens, thing: Thing | null) => number} value @returns {Chunk} */
function mapChunk(chunk, thing, lenses, value) {
  const things = chunk.ids.map(thing);
  const layers = Object.fromEntries([...lenses].map(([name, lens]) =>
    [name, things.map(t => value(lens, t))]));
  return { ...chunk, layers };
}
export { mapChunk, mountMap };
