// @ts-check
// ALL THAT CAN BE DONE TO THE MAP, once each (docs/ZUI.md, 8). A finger, a key, a screen reader, a script, an agent and a fuzz test do these and nothing else. A
// command says what it takes (a JSON Schema), when it can be done, and what it did. The keys, the help and an agent's tools are made from this list. MIT
import * as A from './math.js';
/** @typedef {import('./index').Command} Command */
const num = (/** @type {any} */ q = {}) => ({ type: 'number', ...q }), str = (/** @type {any} */ q = {}) => ({ type: 'string', maxLength: 400, ...q }), bool = { type: 'boolean' }, obj = (/** @type {any} */ p, /** @type {string[]} */ need = []) => ({ type: 'object', properties: p, required: need, additionalProperties: false });
const free = (/** @type {any} */ m) => m.lock.state === 'free' || m.lock.state === 'approach' || 'something is open: close it first', here = (/** @type {any} */ m) => !m.ready ? 'the map is not here yet' : free(m), inLock = (/** @type {any} */ m) => m.lock.state !== 'free' && m.lock.state !== 'approach' || 'nothing is open';
/** the file, or the part of one, that a thing is or is in */
const textOf = (/** @type {any} */ m, /** @type {any} */ a) => { let s = a && a.id ? m.scene.of(a.id) : m.chosen && m.scene.of(m.chosen) || m.facing(); while (s && !(s.more & 2)) s = s.up && m.scene.of(s.up); return s || null; };
const chosen = (/** @type {any} */ m) => m.chosen && m.scene.of(m.chosen) || null, about = (/** @type {any} */ s) => s.name + (s.size ? ', ' + s.size.toLocaleString('en') : '') + (s.note ? ', ' + s.note : '');
const centre = (/** @type {any} */ m) => ({ x: m.size.w / 2, y: (m.size.h + m.top) / 2 }), TYPE = [1, 1.25, 1.5, 2, 2.5, 3, 4], GROUNDS = ['paper', 'white', 'black'];
/** the thing is chosen, and brought into sight if it is not */
function pick(/** @type {any} */ m, /** @type {any} */ s) { m.choose(s.id); const w = m.size; if (s.x < 0 || s.y < m.top || s.x + s.w > w.w || s.y + s.h > w.h) m.fly(m.frameOf(m.worldOf(s), A.clamp(Math.max(s.w / w.w, s.h / w.h), 0.2, 0.86))); return about(s); }
function zoom(/** @type {any} */ m, /** @type {number} */ factor) {
  const b = m.way ? m.way.to : m.view;
  const { x, y } = centre(m);
  zoomAbout(m, A.clamp(b.z * factor, m.floor, 1e13), x, y);
}

/** What one zooms to is something that is there. On a map of fixed places, where the hand is over what lies between things, the
 * nearest one comes a little nearer to it with each step in, so that no gap ever grows to fill the window
 * @param {any} m @param {any} to the view that the zoom would give @param {number} x @param {number} y */
function guided(m, to, x, y) {
  const from = m.view, by = to.z / from.z;
  if (!m.keeps) return to;
  if (!(by > 1)) return m.within(to);
  const { shown } = m.scene, ups = new Set(shown.map((/** @type {any} */ s) => s.up));
  let dx = 0, dy = 0, best = Infinity;
  for (const s of shown) {
    if (ups.has(s.id) || s.a === 0) continue;
    const mx = Math.min(24, s.w / 3), my = Math.min(24, s.h / 3);
    const ax = A.clamp(x, s.x + mx, s.x + s.w - mx) - x, ay = A.clamp(y, s.y + my, s.y + s.h - my) - y, off = Math.hypot(ax, ay);
    if (off < best) { best = off; dx = ax; dy = ay; }
  }
  if (!best || best === Infinity) return m.within(to);
  const part = by - 1 / by;
  return m.within({ z: to.z, x: to.x + dx * part / to.z, y: to.y + dy * part / to.z });
}

/** Re-anchor each frame against the current layout. The wheel can change
 * direction or move to another box before the first notch has finished.
 * @param {any} m @param {number} z @param {number} x @param {number} y */
function zoomAbout(m, z, x, y) {
  const start = m.view, to = guided(m, A.zoomTo(start, z, x, y), x, y);
  m.stop();
  if (m.still()) { m.look(to); return; }
  m.zooming({
    ms: 150, to,
    at(/** @type {number} */ t) {
      const p = 1 - (1 - t) ** 3;
      return guided(m, A.zoomTo(m.view, start.z * Math.pow(z / start.z, p), x, y), x, y);
    }
  });
}
const step = (/** @type {number} */ dx, /** @type {number} */ dy) => (/** @type {any} */ m) => { const s = chosen(m), all = m.scene.shown.filter((/** @type {any} */ q) => q.depth === (s ? s.depth : 1) && A.inSight(q, m.size)); if (!s) return all[0] ? pick(m, all[0]) : 'Nothing is in sight'; const i = A.nextTo(s, all, dx, dy); return i >= 0 ? pick(m, all[i]) : 'Nothing more that way'; };
/** the name of a column makes it fill the window beside the names of the rows, and the next press shows all again
 * @param {any} m @param {{ x: number, y: number, w: number, left: number }} c @param {number} y where it was pressed */
function fill(m, c, y) {
  const v = m.view, z = v.z * (m.size.w - c.left) / c.w * .98;
  if (Math.abs(z / v.z - 1) < .05 && Math.abs(c.x - c.left) < m.size.w * .1) { m.fly(m.home()); return 'All of it'; }
  // (from its own top where that is seen, and otherwise about the place one is at)
  const seen = c.y > m.top - 1, at = seen ? v.y + (c.y - m.top) / v.z - m.top / z : v.y + y / v.z - y / z;
  m.fly({ z, x: v.x + c.x / v.z - c.left / z, y: at });
  return undefined;
}
/** a thing worked by hand opens; anything else is walked up to, a step at a time */
function enter(/** @type {any} */ m, /** @type {any} */ s, press = false) { if (s.kind === 'bundle') { if (A.cover(s, m.size) > 0.6) m.go(s.holds[0]); else { m.choose(s.holds[0]); m.fly(m.frameOf(m.worldOf(s))); } return s.name; } m.choose(s.id); if (m.traits(s)) { m.stop(); m.send(press ? { type: 'press', id: s.id } : { type: 'key', key: 'Enter', id: s.id }); return; } const kid = m.scene.shown.find((/** @type {any} */ q) => q.up === s.id), big = A.cover(s, m.size) * 15 * m.unit / Math.max(1e-6, Math.min(s.head, A.head(s))); if (!s.near && s.more & 1 && big > 0.86) { m.fly(m.frameOf(m.worldOf(s), Math.min(8, big))); return about(s); } // (large type: it is gone up to until its heading can be read, and so opens)
  if (s.depth === 0 || A.cover(s, m.size) > 0.82) { if (kid && !press) return pick(m, kid); return up(m); } m.fly(m.frameOf(m.worldOf(s))); return about(s); }
function up(/** @type {any} */ m) { const s = chosen(m) || m.facing(), u = s && s.up && m.scene.of(s.up); if (!u || u.depth === 0) { m.choose(null); m.fly(m.home()); return 'All of it'; } m.choose(u.id); m.fly(m.frameOf(m.worldOf(u))); return about(u); }

const open1 = (/** @type {any} */ m) => m.lock.state === 'locked' || 'nothing is open';
function along(/** @type {any} */ m, /** @type {number} */ way) { const l = m.beside(), i = l.findIndex((/** @type {any} */ q) => q.id === m.L.id || q.id === m.space.text(m.L.id, 0, 0).whole), n = l[i + way]; return i >= 0 && n && m.trade(n.id) ? n.name + ', open' : way > 0 ? 'This is the last one' : 'This is the first one'; }

/** @type {Command[]} */ const LIST = [
  // ---- the eye
  { id: 'eye.home', touch: 'more', keys: '0 / Home', doc: 'Shows the whole space, closing what is open', when: m => m.ready || 'the map is not here yet', does(m) { m.choose(null); m.change({ one: false, follow: null }); if (m.lock.state !== 'free' && m.lock.state !== 'approach') { m.away(); m.send({ type: 'close' }); } else m.fly(m.home()); return 'All of it'; } },
  { id: 'eye.closer', touch: 'pinch', keys: '+ / =', doc: 'Zooms in on the middle', when: here, does(m) { zoom(m, 1.6); } },
  { id: 'eye.farther', touch: 'pinch', keys: '-', doc: 'Zooms out from the middle', when: here, does(m) { zoom(m, 1 / 1.6); } },
  { id: 'eye.zoom', touch: 'pinch', doc: 'Zooms by a factor about a point of the window, at once: a pinch, a trackpad', input: obj({ factor: num({ exclusiveMinimum: 0, maximum: 1000 }), x: num(), y: num() }, ['factor', 'x', 'y']), when: here, does(m, a) { m.stop(); m.look(guided(m, A.zoomTo(m.view, A.clamp(m.view.z * a.factor, m.floor, 1e13), a.x, a.y), a.x, a.y)); } },
  { id: 'eye.notch', touch: 'gesture', doc: 'Zooms by notches of a wheel about a point, in 150 ms',
    input: obj({ n: { type: 'integer', minimum: -20, maximum: 20 }, x: num(), y: num() },
      ['n', 'x', 'y']), when: here,
    does(m, a) {
      const b = m.way ? m.way.to : m.view;
      zoomAbout(m, A.clamp(b.z * A.notch(a.n), m.floor, 1e13), a.x, a.y);
    } },
  { id: 'eye.look', touch: 'gesture', doc: 'Puts the eye at a view: the world point at the top left, and how many pixels the whole is wide', input: obj({ x: num(), y: num(), z: num({ exclusiveMinimum: 0 }) }, ['x', 'y', 'z']), when: here, does(m, a) { m.stop(); m.look(a); } },
  { id: 'eye.pan', touch: 'drag', doc: 'Moves the eye by pixels', input: obj({ dx: num(), dy: num() }, ['dx', 'dy']), when: here, does(m, a) { m.stop(); const v = m.view; m.look({ z: v.z, x: v.x + a.dx / v.z, y: v.y + a.dy / v.z }); } },
  { id: 'eye.throw', touch: 'drag', doc: 'Lets go while moving, at pixels a second: it goes on a little', input: obj({ vx: num({ minimum: -50000, maximum: 50000 }), vy: num({ minimum: -50000, maximum: 50000 }) }, ['vx', 'vy']), when: here, does(m, a) { if (m.still()) return; m.slide(a.vx, a.vy); } },
  { id: 'eye.over', touch: 'find', doc: 'Goes to a place over a thing, as an address has it: where the middle of the window is in it, in parts of its width and height, and how many pixels wide it is',
    input: obj({ id: str({ minLength: 1 }), x: num({ minimum: -1e6, maximum: 1e6 }), y: num({ minimum: -1e6, maximum: 1e6 }), wide: num({ exclusiveMinimum: 0, maximum: 1e13 }), now: bool }, ['id', 'x', 'y', 'wide']), when: here,
    does(m, a) { m.go(a.id, { eye: [a.x, a.y, a.wide], now: a.now }); } },
  { id: 'eye.go', touch: 'find', doc: 'Goes to a thing by its id, from anywhere, and opens it if asked', input: obj({ id: str({ minLength: 1 }), open: bool, now: bool, share: num({ minimum: 0.05, maximum: 1 }) }, ['id']), when: here, does(m, a) { m.go(a.id, { lock: a.open, now: a.now, share: a.share }); } },
  // ---- what is chosen
  ...[['left', 'ArrowLeft', -1, 0], ['right', 'ArrowRight', 1, 0], ['up', 'ArrowUp', 0, -1], ['down', 'ArrowDown', 0, 1]].map(([n, k, x, y]) => /** @type {Command} */ ({ id: 'choose.' + n, touch: 'tap', keys: /** @type {string} */ (k), doc: 'Chooses the next thing ' + n, when: here, does: step(+x, +y) })),
  { id: 'choose.enter', touch: 'tap', keys: 'Enter', doc: 'Opens what is chosen, or goes up to it, or into it', when: m => { const h = here(m); return h !== true ? h : !!chosen(m) || 'nothing is chosen'; }, does: m => enter(m, chosen(m)) },
  { id: 'choose.in', touch: 'tap', keys: ']', doc: 'Chooses the first thing in it', when: here, does(m) { const s = chosen(m); if (s && s.kind === 'bundle') return enter(m, s); const k = m.scene.shown.find((/** @type {any} */ q) => s ? q.up === s.id : q.depth === 1); if (k) return pick(m, k); if (s && s.more & 1) { m.fly(m.frameOf(m.worldOf(s), 0.98)); return; } return 'Nothing is in it'; } },
  { id: 'choose.out', touch: 'bar', keys: '[', doc: 'Goes out to what holds it', when: here, does: up },
  { id: 'choose.file', touch: 'bar', keys: 'F', doc: 'Shows a file, or a part of one, as the text that it is', input: obj({ id: str() }), when: m => { const h = here(m); return h !== true ? h : !!textOf(m, null) || 'this is not a file'; }, does(m, a) { const s = textOf(m, a) || textOf(m, null); m.choose(s.id); m.asText(s.id); return s.name + ' as text'; } },
  { id: 'choose.at', touch: 'tap', doc: 'Presses the thing at a point of the window', input: obj({ x: num(), y: num() }, ['x', 'y']), when: here, does(m, a) { const b = m.scene.bar(a.x, a.y), on = m.scene.barAt(a.x, a.y); if (on?.column) return fill(m, on.column, a.y); if (b && on?.opens) return enter(m, b, true); /* (a heading held at the top is the way back out to what it names) */ if (b && b.depth > 0) { m.choose(b.id); m.fly(m.frameOf(m.worldOf(b))); return about(b); } const s = m.scene.at(a.x, a.y); return s ? enter(m, s, true) : undefined; } },
  { id: 'choose.it', touch: 'gesture', doc: 'Chooses a thing that is in sight, and moves nothing', input: obj({ id: str({ minLength: 1 }) }, ['id']), when: here, does(m, a) { const s = m.scene.of(a.id); if (!s) return 'That is not in sight'; m.choose(s.id); return about(s); } },
  { id: 'choose.none', touch: 'tap', doc: 'Lets go of what is chosen', when: here, does(m) { m.choose(null); } },
  // ---- the lock
  { id: 'back', touch: 'bar', keys: 'Escape', doc: 'Undoes the last step in: closes what is open, or goes out by one', does(m) { if (m.lock.state !== 'free' && m.lock.state !== 'approach') { m.send({ type: 'key', key: 'Escape' }); return; } if (m.set.follow) { m.change({ follow: null }); return 'No longer following'; } if (m.set.one) { m.change({ one: false }); return 'The map'; } if (!m.ready) return; const s = chosen(m) || m.facing(); if (m.only && (!s || !s.up)) { m.change({ scope: null, calm: 'lit' }); return 'All of it'; } return up(m); } },
  { id: 'lock.close', touch: 'view', doc: 'Closes what is open and goes back to the map', when: inLock, does(m) { m.send({ type: 'close' }); } },
  { id: 'lock.swap', touch: 'bar', doc: 'Opens another thing in place of what is open, with no way out and in between', input: obj({ id: str({ minLength: 1 }) }, ['id']), when: open1, does(m, a) { return m.trade(a.id) ? m.L.n.name + ', open' : 'That cannot be opened from here'; } },
  { id: 'lock.next', touch: 'bar', keys: 'Alt+ArrowRight', doc: 'Opens the next thing beside the one that is open', when: open1, does: m => along(m, 1) },
  { id: 'lock.before', touch: 'bar', keys: 'Alt+ArrowLeft', doc: 'Opens the thing before the one that is open', when: open1, does: m => along(m, -1) },
  { id: 'lock.gesture', touch: 'pinch', doc: 'A zoom gesture so far, for the lock to judge: its whole factor, and whether it has ended', input: obj({ factor: num({ exclusiveMinimum: 0, maximum: 1e6 }), ended: bool, edge: bool }, ['factor']), when: m => m.ready || 'the map is not here yet', does(m, a) { const inn = m.isLocked(), s = inn ? null : m.facing(); m.send({ type: 'zoom', factor: a.factor, ended: !!a.ended, edge: a.edge == null ? m.edge : a.edge, facing: inn ? m.lock.id : s && s.id, cover: inn ? 1 : s ? A.faced(s, m.size) : 0 }); } },
  // ---- seeing less, seeing more
  { id: 'see.layer', touch: 'more', doc: 'Colors everything by a layer, or by its own color with none', input: obj({ name: str({ maxLength: 40 }) }, ['name']), does(m, a) { m.change({ layer: a.name }); return a.name ? 'Colored by ' + a.name : 'Its own colors'; } },
  { id: 'see.like', touch: 'bar', doc: 'Lights one kind of thing everywhere, or all of them again', input: obj({ like: str({ maxLength: 40 }) }, ['like']), when: here, does(m, a) { const l = m.set.like === a.like ? '' : a.like, k = m.likes.find((/** @type {any} */ q) => q.id === l); m.change({ like: l }); return !l ? 'All kinds' : k ? `${k.name}, in ${k.n} ${k.n === 1 ? 'place' : 'places'}` : l; } },
  { id: 'see.turn', touch: 'bar', keys: 'T', doc: 'Turns the map about: grouped by what a thing belongs to, or by what kind it is', input: obj({ turn: { enum: ['', 'kind'] } }), when: m => { const h = here(m); return h !== true ? h : m.canTurn || 'this space has one way only'; }, does(m, a) { const t = a.turn == null ? m.set.turn ? '' : 'kind' : a.turn; m.change({ turn: t }); return t ? 'Grouped by kind' : 'Grouped by product'; } },
  { id: 'see.scope', touch: 'find', doc: 'Shows a scope: lit in its place, sparse in its place, or only what is in it', input: obj({ scope: { type: 'object', properties: { name: str(), within: { type: 'array', items: str(), maxItems: 40 }, kinds: { type: 'array', items: str(), maxItems: 40 }, words: str(), layer: obj({ name: str(), min: num() }, ['name', 'min']), doing: bool, running: bool, notes: bool, since: num() }, additionalProperties: false }, calm: { enum: ['lit', 'sparse', 'only'] } }, ['scope']), when: here, does(m, a) { m.change({ scope: a.scope, calm: a.calm || m.set.calm }); } },
  { id: 'see.calm', touch: 'find', keys: 'S', doc: 'Goes on from lit to sparse to only', input: obj({ calm: { enum: ['lit', 'sparse', 'only'] } }), when: m => { const h = here(m); return h !== true ? h : !!m.set.scope || 'there is no scope'; }, does(m, a) { const l = ['lit', 'sparse', 'only'], c = a.calm || l[(l.indexOf(m.set.calm) + 1) % 3]; m.change({ calm: c }); return { lit: 'The rest is pale', sparse: 'The rest is empty', only: 'Only what was found' }[/** @type {'lit'} */ (c)]; } },
  { id: 'see.all', touch: 'find', keys: 'A', doc: 'Ends the scope: all of it again', when: m => { const h = here(m); return h !== true ? h : !!m.set.scope || 'there is no scope'; }, does(m) { m.change({ scope: null, calm: 'lit' }); return 'All of it'; } },
  { id: 'see.links', touch: 'more', keys: 'L', doc: 'Shows or hides what the chosen thing uses and what uses it', input: obj({ on: bool }), when: here, does(m, a) { const on = a.on == null ? !m.set.links : a.on; m.change({ links: on }); return on ? 'Connections shown' : 'Connections hidden'; } },
  { id: 'see.quiet', touch: 'more', keys: 'Q', doc: 'Turns off all news, flags and other people, or on again', input: obj({ on: bool }), does(m, a) { const on = a.on == null ? !m.set.quiet : a.on; m.change({ quiet: on }); return on ? 'Quiet' : 'News is on'; } },
  // ---- for the eyes
  { id: 'type.larger', touch: 'more', keys: '>', doc: 'Makes all type larger, up to 4 times', when: m => m.set.type < 4 || 'it is as large as it goes', does(m) { const n = TYPE.find(q => q > m.set.type + 0.01) || 4; m.change({ type: n }); return 'Type at ' + n * 100 + ' percent'; } },
  { id: 'type.smaller', touch: 'more', keys: '<', doc: 'Makes all type smaller again', when: m => m.set.type > 1 || 'it is at its own size', does(m) { const n = [...TYPE].reverse().find(q => q < m.set.type - 0.01) || 1; m.change({ type: n }); return 'Type at ' + n * 100 + ' percent'; } },
  { id: 'type.size', touch: 'more', doc: 'Sets the size of all type, 1 to 4 times', input: obj({ times: num({ minimum: 1, maximum: 4 }) }, ['times']), does(m, a) { m.change({ type: a.times }); } },
  { id: 'type.ground', touch: 'more', keys: 'C', doc: 'Goes on from paper to white to black', input: obj({ name: { enum: GROUNDS } }), does(m, a) { const n = a.name || GROUNDS[(GROUNDS.indexOf(m.set.ground) + 1) % 3]; m.change({ ground: n }); return 'On ' + n; } },
  { id: 'one.toggle', touch: 'more', keys: 'O', doc: 'Shows the chosen thing alone, as text and as large as it goes, or the map again', when: here, does(m) { const on = !m.set.one; if (on && !m.chosen) { const s = m.facing(); m.choose(s ? s.id : m.space.source.root); } m.change({ one: on }); return on ? 'One at a time' : 'The map'; } },
  // ---- people
  { id: 'people.follow', touch: 'more', doc: 'Goes where someone goes, until a hand of your own', input: obj({ who: str({ minLength: 1, maxLength: 80 }) }, ['who']), when: here, does(m, a) { m.change({ follow: a.who, quiet: false }); return 'Following ' + a.who; } },
  { id: 'people.leave', touch: 'more', doc: 'Stops following', when: m => !!m.set.follow || 'nobody is followed', does(m) { m.change({ follow: null }); return 'No longer following'; } },
  { id: 'undo', touch: 'more', keys: 'U / Mod+Z', doc: 'Takes back the last change to what is shown and how', when: m => { const h = here(m); return h !== true ? h : m.canUndo || 'there is nothing to take back'; }, does(m) { m.undo(); return 'Taken back'; } },
  { id: 'retry', touch: 'more', doc: 'Asks again for all that did not load', does(m) { m.space.retry(); return 'Trying again'; } },
  { id: 'where', touch: 'bar', keys: 'W', reads: true, doc: 'Says where the eye is, what is chosen and what is open', does(m) { const out = []; let s = m.isLocked() ? m.L.n : chosen(m) || m.facing(); const first = s; while (s) { out.unshift(s.name); s = s.up && m.scene.of(s.up); } return (out.join(', ') || 'Nowhere yet') + (m.isLocked() ? ', open' : '') + (first && first.size ? '. ' + first.size.toLocaleString('en') + ' in it' : '') + (m.set.scope && m.lit ? `. Showing ${m.lit.total} matches` : ''); } },
];

/** what is wrong with some arguments, in words, or '' @param {any} s @param {any} v @param {string} [at] @returns {string} */
function wrong(s, v, at = '') {
  if (!s) return v && typeof v === 'object' && Object.keys(v).length ? 'it takes nothing' : ''; const me = at || 'the arguments';
  if (s.enum) return s.enum.includes(v) ? '' : `${me}: one of ${s.enum.join(', ')}`;
  if (s.type === 'object') { if (!v || typeof v !== 'object' || Array.isArray(v)) return me + ' must be an object'; for (const k of s.required || []) if (v[k] === undefined) return `${k} is missing`; for (const k of Object.keys(v)) { if (v[k] === undefined) continue; const q = Object.prototype.hasOwnProperty.call(s.properties || {}, k) ? s.properties[k] : null; if (!q) { if (s.additionalProperties === false) return `there is no ${k}`; continue; } const w = wrong(q, v[k], k); if (w) return w; } return ''; }
  if (s.type === 'array') { if (!Array.isArray(v)) return me + ' must be a list'; if (v.length > (s.maxItems ?? Infinity)) return me + ' is too long'; for (const q of v) { const w = wrong(s.items, q, at); if (w) return w; } return ''; }
  if (s.type === 'string') return typeof v !== 'string' ? me + ' must be text' : v.length > (s.maxLength ?? Infinity) ? me + ' is too long' : v.length < (s.minLength || 0) ? me + ' is empty' : '';
  if (s.type === 'boolean') return typeof v === 'boolean' ? '' : me + ' must be true or false';
  if (s.type === 'number' || s.type === 'integer') return typeof v !== 'number' || !Number.isFinite(v) ? me + ' must be a number' : s.type === 'integer' && !Number.isInteger(v) ? me + ' must be whole' : v < (s.minimum ?? -Infinity) || v <= (s.exclusiveMinimum ?? -Infinity) || v > (s.maximum ?? Infinity) ? me + ' is out of its range' : '';
  return '';
}
/** arguments a command takes, by chance @param {any} s @param {() => number} rnd @param {(hint: string) => string} [word] @param {string} [name] @returns {any} */
function made(s, rnd, word = () => 'x', name = '') {
  if (!s) return {}; if (s.enum) return s.enum[Math.floor(rnd() * s.enum.length)];
  if (s.type === 'object') { const o = /** @type {any} */ ({}); for (const [k, q] of Object.entries(s.properties || {})) if ((s.required || []).includes(k) || rnd() < 0.5) o[k] = made(q, rnd, word, k); return o; }
  if (s.type === 'array') return Array.from({ length: Math.floor(rnd() * Math.min(4, s.maxItems ?? 4)) }, () => made(s.items, rnd, word, name)); if (s.type === 'string') return word(name).slice(0, s.maxLength ?? 400) || 'x'; if (s.type === 'boolean') return rnd() < 0.5;
  const lo = s.minimum ?? s.exclusiveMinimum ?? -2000, hi = s.maximum ?? 2000, x = s.exclusiveMinimum === 0 ? Math.exp((rnd() - 0.5) * 6) : lo + rnd() * (hi - lo); return s.type === 'integer' ? Math.round(x) : Math.min(hi, x);
}
/** @param {any[]} [more] a host's own. An id that is there already is an error, unless the command says `replaces: true` */
function all(more) {
  const l = new Map(LIST.map(c => [c.id, c]));
  for (const c of more || []) {
    if (l.has(c.id) && !c.replaces) throw Error(`There are two commands ${c.id}. Give yours another id, or write replaces: true in it to put it in place of the other`);
    if (!l.has(c.id) && c.replaces) throw Error(`${c.id} replaces a command that is not there. Leave replaces out, or give the id of one that is`);
    l.set(c.id, c);
  }
  return l;
}
/** one key as it is written in a list: Mod is Ctrl, and Command on a Mac @param {{ key: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean }} e */
const keyOf = e => (e.ctrlKey || e.metaKey ? 'Mod+' : '') + (e.altKey ? 'Alt+' : '') + (e.key.length === 1 ? e.key.toUpperCase() : e.key);
/** the command a key runs @param {Map<string, Command>} list @param {string} key */
const byKey = (list, key) => { for (const c of list.values()) if (c.keys && c.keys.split(' / ').includes(key)) return c; return null; };
/** as tools for an agent @param {Map<string, Command>} list */
const tools = list => [...list.values()].map(c => ({ name: c.id.replace(/\./g, '_'), description: c.doc, inputSchema: c.input || obj({}) }));
export { guided, LIST, all, wrong, made, keyOf, byKey, tools, TYPE };
