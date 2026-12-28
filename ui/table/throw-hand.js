// THROWING, as it is seen and done by hand: the tray of things to throw, the one that is held, the one that flies and those that lie
// about. What they do on their way is ui/table/throw.js's, and every throw is the command room.throw.
//   S88TableThrow.make(o) -> { box, paint, begin, move, end, busy, off }: the page's hand for it
//   .look what the stand draws them with. .shown(way) what has just been thrown. .flying() where it is by now, or null
(function () {
'use strict';
const root = /** @type {any} */ (window), Throw = root.S88TableThrow, { load, KINDS, WHAT, roof: roofOf, placed, spun, poseOf } = Throw;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v)), r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
Throw.roofs = (/** @type {any} */ t) => { const l = root.S88TableStand?.LOOKS.piano; return l && t.kind === 'piano' ? root.S88PianoLife.roofs(l, clamp(Math.round(root.S88Tabletop.value(t, 'LID') / 100 * 3), 0, 3)) : []; };

Throw.hangs = (/** @type {any} */ t) => {
  const table = root.S88?.status?.tabletop, now = table?.things?.[t.slot];
  const off = now ? now[5] : root.S88Tabletop.asWorn(t).told[2];
  const data = now && root.S88Tabletop.more(table, t.slot);
  return root.S88PianoLife.hangs(off | 0, data && ((/** @type {number} */ i) => data[i]));
};

// ======================================================================= the picture
/** @type {any} */ let flight = null, /** @type {any} */ held = null;
const secs = () => performance.now() / 1000, matrix = (/** @type {any} */ p, /** @type {any} */ q) => { const { x, y, z, w } = q; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0, p.x, p.y, p.z, 1]); };
/** where the one that flies is by now, or null when it lies */
const flying = () => { if (!flight) return null; const f = (secs() - flight.t0) * 60, p = flight.path, n = p.length / 7, i = Math.floor(f); if (i >= n - 1) { flight = null; return null; } const u = f - i, at = (/** @type {number} */ e) => p[i * 7 + e] + (p[i * 7 + 7 + e] - p[i * 7 + e]) * u; let d = 0; for (let e = 3; e < 7; ++e) d += p[i * 7 + e] * p[i * 7 + 7 + e]; const s = d < 0 ? -1 : 1, q = [3, 4, 5, 6].map(e => p[i * 7 + e] * (1 - u) + s * p[i * 7 + 7 + e] * u), l = Math.hypot(...q) || 1; return { x: at(0), y: at(1), z: at(2), q: { x: q[0] / l, y: q[1] / l, z: q[2] / l, w: q[3] / l } }; };
/** burnt clay: three holes right through it, and no face of it quite even */
const clay = () => {
  const m = { v: /** @type {number[]} */ ([]), i: /** @type {number[]} */ ([]) }, W = 21.5, H = 6.5, D = 10.2, R0 = 1.75, N = 32, some = (/** @type {number} */ n) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s) - 0.5; }; let n = 0;
  const put = (/** @type {number[]} */ p, /** @type {number[]} */ q, u = 0, v = 0) => { const a = [0, 1, 2].map(k => q[k] + some(++n) * 0.34), l = Math.hypot(...a); m.v.push(...p, a[0] / l, a[1] / l, a[2] / l, u, v); return m.v.length / 8 - 1; }, four = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => m.i.push(a, b, c, c, b, d);
  for (const x of [-W / 3, 0, W / 3]) for (const s of [-1, 1]) for (let i = 0, was = null; i <= N; ++i) { // (the faces about the holes, and the holes)
    const a = i / N * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), far = 1 / Math.max(Math.abs(c) / (W / 6), Math.abs(z) / (D / 2)), row = [put([x + c * far, s * H / 2, z * far], [0, s, 0]), put([x + c * (R0 + 0.25), s * H / 2, z * (R0 + 0.25)], [0, s, 0]), put([x + c * R0, s * (H / 2 - 0.25), z * R0], [-c, s, -z]), put([x + c * R0, 0, z * R0], [-c, 0, -z])]; if (was) for (let k = 0; k < 3; ++k) four(was[k], was[k + 1], row[k], row[k + 1]); was = row;
  }
  for (const s of [-1, 1]) for (const [far, wide, end] of [[D / 2, W, 0], [W / 2, D, 1]]) for (let i = 0, was = null, k = Math.round(wide); i <= k; ++i) { const row = [0, 1, 2, 3, 4].map(j => { const e = (i / k - 0.5) * wide, y = (j / 4 - 0.5) * H, o = s * (far + (i && i < k && j && j < 4 ? some(i * 9 + j + s) * 0.09 : 0)); return put(end ? [o, y, e] : [e, y, o], end ? [s, 0, 0] : [0, 0, s]); }); if (was) for (let j = 0; j < 4; ++j) four(was[j], was[j + 1], row[j], row[j + 1]); was = row; }
  return m;
};
const CLAY = [0.36, 0.115, 0.062];
const look = {
  shapes: (/** @type {any} */ K) => ({
    brick: clay(), band: K.join(...[-1, 1].flatMap(s => [[K.box(3.4, 0.12, 10.5, 0.05), K.at(3.58, s * 3.27, 0)], [K.box(3.4, 6.7, 0.12, 0.05), K.at(3.58, 0, s * 5.17)]])),
    ball: K.lathe(Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 24; return [Math.max(0.0005, Math.cos(a) * 3.3), Math.sin(a) * 3.3]; }), 40), seam: K.tube(Array.from({ length: 81 }, (_, i) => { const a = i / 80 * K.TAU, b = 0.44, p = [Math.cos(a) + b * Math.cos(3 * a), Math.sin(a) - b * Math.sin(3 * a), 2 * Math.sqrt(b) * Math.sin(2 * a)], l = 3.3 / Math.hypot(...p); return p.map(v => v * l); }), 0.13, 6),
    coin: K.lathe([[0.001, -0.1], [1.2, -0.1], [1.25, -0.06], [1.25, 0.06], [1.2, 0.1], [1.05, 0.1], [1, 0.06], [0.001, 0.06]], 40),
    handle: K.join([K.tube([[-19, 0, 0], [6, 0, 0]], 0.8, 14)]), maul: K.join([K.lathe([[0.001, -5.25], [2.7, -5.25], [3.1, -4.6], [3.1, 4.6], [2.7, 5.25], [0.001, 5.25]], 36), K.mul(K.at(8.5, 0, 0), K.roll(Math.PI / 2))]), hoop: K.join(...[-1, 1].map(q => [K.lathe([[3.05, -0.5], [3.2, -0.5], [3.2, 0.5], [3.05, 0.5]], 36), K.mul(K.at(8.5, 0, q * 3.7), K.roll(Math.PI / 2))])),
    wrap: K.join([K.lathe([[0.95, -5], [1.02, -4.8], [1.02, 4.8], [0.95, 5]], 20), K.mul(K.at(-13, 0, 0), K.tip(Math.PI / 2))]), rim: K.lathe([[1.27, -0.08], [1.3, 0], [1.27, 0.08], [1.2, 0.11], [1.2, -0.11], [1.27, -0.08]], 40),
    grip: K.join([K.tube(Array.from({ length: 10 }, (_, i) => { const u = i / 9 * 0.42; return [-30.2 + 47 * u, 0, 0.9 * Math.sin(u * 5.4)]; }), 1.32, 14)]), haft: K.join([K.tube(Array.from({ length: 24 }, (_, i) => { const u = i / 23; return [-30 + 47 * u, 0, 0.9 * Math.sin(u * 5.4)]; }), 1.15, 14)]),
    blade: (() => { const m = K.box(1, 1, 1, 0.02); for (let i = 0; i < m.v.length; i += 8) { const u = m.v[i + 2] + 0.5; m.v[i] = 18 + m.v[i] * (6.2 + 6.2 * u * u); m.v[i + 1] *= 2.7 * (1 - 0.93 * u); m.v[i + 2] = -5.5 + 14 * u; } return m; })(),
  }),
  draw(/** @type {any} */ P, /** @type {any} */ t) {
    const { T, state, frame } = t, one = (/** @type {string} */ what, /** @type {any} */ p) => { P.M = frame(matrix(p, p.q)); const B = 'blue';
      if (what === 'brick') { P.part('brick', 'card', CLAY); P.part('band', 'rubber', B); } else if (what === 'ball') { P.part('ball', 'damperFelt', [0.50, 0.56, 0.10]); P.part('seam', 'rubber', B); } else if (what === 'coin') { P.part('coin', 'bronze', 'copper'); P.part('rim', 'enamel', B); }
      else if (what === 'mallet') { P.part('handle', 'beech'); P.part('wrap', 'rubber', B); P.part('maul', 'beech'); P.part('hoop', 'brass'); } else { P.part('haft', 'beech'); P.part('grip', 'rubber', B); P.part('blade', 'springSteel'); } };
    const now = flying(), list = state.thrown || []; list.forEach((/** @type {any} */ q, /** @type {number} */ i) => { if (held && held.one === i) return; const p = now && flight && i === list.length - 1 ? now : placed(T, state, q); if (p) one(q[0], p); });
    if (held && held.at) one(held.what, held.at);
  },
};

// ======================================================================= the hand
const ICON = { brick: 'M3 8h18v9H3zM8 11v3M12 11v3M16 11v3', ball: 'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M6 6.500c4 3 4 8 0 11M18 6.500c-4 3-4 8 0 11', coin: 'M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 9v6', mallet: 'M11 3h9v7h-9zM13 10L4 21', axe: 'M5 21L16 5M11 4c4-3 8-1 10 4l-7 4z' };
/** @param {any} o { run, room, stand, table, solids, says, hush, chosen, paint, host } */
function make(o) {
  const T = root.S88Tabletop, C = root.S88C, P = root.S88Plain, { h } = P, msg = root.S88L10n.t, { room } = o; let g = /** @type {any} */ (null), let_go = -1; load();
  /** over what is under the finger, as high as a hand carries: [x, y, z] */
  const over = (/** @type {number[]} */ xy) => { const s = o.table(); let z = 14, p = room.floor(xy[0], xy[1], z); for (let i = 0; p && i < 3; ++i) { const up = roofOf(T, s, p[0], p[1]) + 13; if (Math.abs(up - z) < 1) break; z = i < 2 ? up : Math.max(z, up); p = room.floor(xy[0], xy[1], z); } return p && [p[0], p[1], z]; };
  const carry = (/** @type {number[]} */ xy) => { const p = over(xy); if (!p || !g) return; const now = secs(); if (!g.z) g.z = p[2]; g.z += (p[2] - g.z) * 0.4; const f = room.floor(xy[0], xy[1], g.z) || p; g.trail.push([now, f[0], f[1]]); while (g.trail.length > 2 && now - g.trail[0][0] > 0.09) g.trail.shift(); held = { what: g.what, one: g.one, at: { x: f[0], y: g.z, z: f[1], q: g.q } }; };
  const away = () => { if (g) let_go = g.id; g = null; held = null; box.classList.remove('takes'); room.held(false); P.dragging = false; o.hush(); o.paint(); };
  const inTray = (/** @type {any} */ ev) => { const r = box.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };
  const name = (/** @type {string} */ what) => msg('tabletop-throws-' + what);
  // (one finger has it: Escape, a second finger or a call that comes in puts it back, as if it had not been taken. ui/kit/hold.js)
  const start = (/** @type {any} */ ev, /** @type {string} */ what, /** @type {number} */ one, /** @type {any} */ e, /** @type {any} */ q) => { let_go = -1; if (!root.S88Hold.start(ev, { waits: true, end: end_, cancel: away })) return false; g = { what, one, q: q || poseOf(what), trail: [], from: [ev.clientX, ev.clientY], z: 0, id: ev.pointerId }; e.setPointerCapture(ev.pointerId); ev.preventDefault(); return true; };
  const move = (/** @type {any} */ ev) => {
    if (!g || ev.pointerId !== g.id) return false; if (!g.moved && Math.hypot(ev.clientX - g.from[0], ev.clientY - g.from[1]) < 7) return true; if (!g.moved) { g.moved = true; P.dragging = true; room.held(true); if (g.one >= 0) box.classList.add('takes'); }
    const r = o.stage.getBoundingClientRect(), xy = [ev.clientX - r.left, ev.clientY - r.top]; carry([xy[0], xy[1] - (ev.pointerType === 'touch' ? 34 : 0)]); if (held) o.says(xy, name(g.what)); return true; // (over the finger, not under it)
  };
  /** what the canvas asks when a finger goes up: was it ours? */
  const end = (/** @type {any} */ ev) => { if (let_go !== ev.pointerId) return false; let_go = -1; return true; };
  const end_ = (/** @type {any} */ ev) => {
    if (!g) return true; let_go = g.id; const was = g, back = inTray(ev), now = held; away(); if (ev.type !== 'pointerup') return true;
    if (!was.moved) { if (was.one < 0) lob(was.what); return true; } if (back || !now) { if (was.one >= 0) o.run('room.gather', { one: was.one }); return true; }
    const a = was.trail[0], b = was.trail.at(-1), dt = Math.max(0.016, b[0] - a[0]), late = secs() - b[0] > 0.08; let vx = late ? 0 : (b[1] - a[1]) / dt, vy = late ? 0 : (b[2] - a[2]) / dt; const l = Math.hypot(vx, vy), f = Math.min(1, 900 / Math.max(1, l)); vx *= f; vy *= f;
    o.run('room.throw', { what: was.what, from: [now.at.x, now.at.z, now.at.y].map(r2), way: [vx, vy, l > 60 ? 40 + Math.min(l, 900) * 0.16 : 0].map(r2), ...(was.one >= 0 ? { one: was.one } : {}) }); return true;
  };
  /** a tap: at what is chosen, or what is in the middle */
  const lob = (/** @type {string} */ what) => { const s = o.table(), slot = o.chosen() ?? s.things.find((/** @type {any} */ t) => !T.plain(t.kind))?.slot; o.run('room.throw', { what, ...(slot == null ? {} : { slot }) }); };
  const svg = (/** @type {string} */ d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const pieces = KINDS.map(what => { const e = h('button', { type: 'button', class: 'tb-throw', title: msg('tabletop-throw-tip'), 'aria-label': msg('tabletop-throw-one', { what: name(what) }), 'data-k': 'throw' + what, html: svg(ICON[what]) }); e.addEventListener('pointerdown', (/** @type {any} */ ev) => { if (!ev.button && !g) start(ev, what, -1, e, null); }); e.addEventListener('pointermove', move); e.addEventListener('click', (/** @type {any} */ ev) => { if (ev.detail === 0) lob(what); }); return e; });
  const clear = h('button', { type: 'button', class: 'tb-throw bin', title: msg('tabletop-gather-tip'), 'aria-label': msg('tabletop-gather'), 'data-k': 'gather', onclick: () => o.run('room.gather', {}), html: svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13') });
  const box = h('div', { class: 'tb-tray', role: 'group', 'aria-label': msg('tabletop-throw') }, pieces, clear); void C;
  return {
    box, /** what has changed: whether there is a table, and whether anything lies about */ paint(/** @type {any} */ s, /** @type {boolean} */ hidden) { box.hidden = !s || hidden; clear.hidden = !s?.thrown?.length; },
    /** a finger on something that lies about takes it up again @returns {boolean} */
    begin(/** @type {any} */ ev, /** @type {number[]} */ xy, /** @type {any} */ canvas) {
      const s = o.table(); if (g || ev.button || ev.altKey || !s?.thrown?.length) return false; let best = -1, d = ev.pointerType === 'touch' ? 24 : 12;
      s.thrown.forEach((/** @type {any} */ q, /** @type {number} */ i) => { const p = placed(T, s, q); if (!p) return; const a = room.at([p.x, p.y, p.z]); if (!(a[2] > 0.5)) return; for (const c of [[0, 0, 0], ...Throw.corners(q[0])]) { const v = spun(p.q, c), b = room.at([p.x + v[0] * 0.7, p.y + v[1] * 0.7, p.z + v[2] * 0.7]), l = Math.hypot(b[0] - xy[0], b[1] - xy[1]); if (l < d) { d = l; best = i; } } });
      return best >= 0 && start(ev, s.thrown[best][0], best, canvas, placed(T, s, s.thrown[best])?.q);
    }, move, end, busy: () => !!g || !!flying(),
    off() { g = null; held = null; },
  };
}
Object.assign(Throw, { make, look, shown: (/** @type {any} */ way) => { flight = { ...way, t0: secs() }; }, flying });
})();
