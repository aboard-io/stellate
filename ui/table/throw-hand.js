// THROWING, as it is seen and done by hand: the tray of things to throw, the one that is held, the one that flies and those that lie
// about. What they do on their way is the engine's, and every throw is the command room.throw.
//   S88TableThrow.make(o) -> { box, paint, begin, move, end, busy, off }: the page's hand for it
//   .look what the stand draws them with. .flying() is anything in the air
(function () {
'use strict';
const root = window, Throw = root.S88TableThrow, { KINDS, roof: roofOf, spun, poseOf } = Throw;
const r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
// ======================================================================= the picture
/** @type {{ what: TableThrowKind, one: number, at: ThrowPlaced } | null} */
let held = null;
const secs = () => performance.now() / 1000;
/** @param {{ x: number, y: number, z: number }} p @param {TableQuat} q @returns {TableMat4} */
const matrix = (p, q) => { const { x, y, z, w } = q; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0, p.x, p.y, p.z, 1]); };
/** what was thrown, as the engine has it: a row for each (StudioStatus.cpp). Its slot is -1 while it is in the air, and else -2 less which of the song's it is @returns {number[][]} */
const rows = () => {
  const status = /** @type {TableStatus | null | undefined} */ (root.S88?.status?.tabletop);
  return (status?.bodies || []).filter(b => (b[1] ?? 0) < 0 && (b[2] ?? -1) >= 0);
};
const flying = () => rows().some(b => b[1] === -1);
/** burnt clay: three holes right through it, and no face of it quite even @returns {RoomMeshData} */
const clay = () => {
  /** @type {RoomMeshData} */
  const m = { v: [], i: [] };
  const W = 21.5, H = 6.5, D = 10.2, R0 = 1.75, N = 32, some = (/** @type {number} */ n) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s) - 0.5; }; let n = 0;
  /** @param {TableVec3} p @param {TableVec3} q */
  const put = (p, q, u = 0, v = 0) => {
    const a0 = q[0] + some(++n) * 0.34, a1 = q[1] + some(++n) * 0.34, a2 = q[2] + some(++n) * 0.34, l = Math.hypot(a0, a1, a2);
    m.v.push(p[0], p[1], p[2], a0 / l, a1 / l, a2 / l, u, v); return m.v.length / 8 - 1;
  };
  const four = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => m.i.push(a, b, c, c, b, d);
  for (const x of [-W / 3, 0, W / 3]) for (const s of [-1, 1]) for (let i = 0, /** @type {number[] | null} */ was = null; i <= N; ++i) { // (the faces about the holes, and the holes)
    const a = i / N * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), far = 1 / Math.max(Math.abs(c) / (W / 6), Math.abs(z) / (D / 2));
    const row = [put([x + c * far, s * H / 2, z * far], [0, s, 0]), put([x + c * (R0 + 0.25), s * H / 2, z * (R0 + 0.25)], [0, s, 0]), put([x + c * R0, s * (H / 2 - 0.25), z * R0], [-c, s, -z]), put([x + c * R0, 0, z * R0], [-c, 0, -z])];
    if (was) for (let k = 0; k < 3; ++k) four(was[k] ?? 0, was[k + 1] ?? 0, row[k] ?? 0, row[k + 1] ?? 0);
    was = row;
  }
  /** @type {Array<[number, number, number]>} */
  const sides = [[D / 2, W, 0], [W / 2, D, 1]];
  for (const s of [-1, 1]) for (const [far, wide, end] of sides) for (let i = 0, /** @type {number[] | null} */ was = null, k = Math.round(wide); i <= k; ++i) {
    const row = [0, 1, 2, 3, 4].map(j => { const e = (i / k - 0.5) * wide, y = (j / 4 - 0.5) * H, o = s * (far + (i && i < k && j && j < 4 ? some(i * 9 + j + s) * 0.09 : 0)); return put(end ? [o, y, e] : [e, y, o], end ? [s, 0, 0] : [0, 0, s]); });
    if (was) for (let j = 0; j < 4; ++j) four(was[j] ?? 0, was[j + 1] ?? 0, row[j] ?? 0, row[j + 1] ?? 0);
    was = row;
  }
  return m;
};
/** @type {TableRgb} */
const CLAY = [0.36, 0.115, 0.062];
const look = {
  /** @param {StandShapeKit} K */
  shapes: K => ({
    brick: clay(), band: K.join(...[-1, 1].flatMap(s => /** @type {Array<[RoomMeshData, TableMat4]>} */ ([[K.box(3.4, 0.12, 10.5, 0.05), K.at(3.58, s * 3.27, 0)], [K.box(3.4, 6.7, 0.12, 0.05), K.at(3.58, 0, s * 5.17)]]))),
    ball: K.lathe(Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 24; return /** @type {TableVec2} */ ([Math.max(0.0005, Math.cos(a) * 3.3), Math.sin(a) * 3.3]); }), 40),
    seam: K.tube(Array.from({ length: 81 }, (_, i) => { const a = i / 80 * K.TAU, b = 0.44, p0 = Math.cos(a) + b * Math.cos(3 * a), p1 = Math.sin(a) - b * Math.sin(3 * a), p2 = 2 * Math.sqrt(b) * Math.sin(2 * a), l = 3.3 / Math.hypot(p0, p1, p2); return /** @type {TableVec3} */ ([p0 * l, p1 * l, p2 * l]); }), 0.13, 6),
    coin: K.lathe([[0.001, -0.1], [1.2, -0.1], [1.25, -0.06], [1.25, 0.06], [1.2, 0.1], [1.05, 0.1], [1, 0.06], [0.001, 0.06]], 40),
    handle: K.join([K.tube([[-19, 0, 0], [6, 0, 0]], 0.8, 14)]), maul: K.join([K.lathe([[0.001, -5.25], [2.7, -5.25], [3.1, -4.6], [3.1, 4.6], [2.7, 5.25], [0.001, 5.25]], 36), K.mul(K.at(8.5, 0, 0), K.roll(Math.PI / 2))]), hoop: K.join(...[-1, 1].map(q => /** @type {[RoomMeshData, TableMat4]} */ ([K.lathe([[3.05, -0.5], [3.2, -0.5], [3.2, 0.5], [3.05, 0.5]], 36), K.mul(K.at(8.5, 0, q * 3.7), K.roll(Math.PI / 2))]))),
    wrap: K.join([K.lathe([[0.95, -5], [1.02, -4.8], [1.02, 4.8], [0.95, 5]], 20), K.mul(K.at(-13, 0, 0), K.tip(Math.PI / 2))]), rim: K.lathe([[1.27, -0.08], [1.3, 0], [1.27, 0.08], [1.2, 0.11], [1.2, -0.11], [1.27, -0.08]], 40),
    grip: K.join([K.tube(Array.from({ length: 10 }, (_, i) => { const u = i / 9 * 0.42; return /** @type {TableVec3} */ ([-30.2 + 47 * u, 0, 0.9 * Math.sin(u * 5.4)]); }), 1.32, 14)]), haft: K.join([K.tube(Array.from({ length: 24 }, (_, i) => { const u = i / 23; return /** @type {TableVec3} */ ([-30 + 47 * u, 0, 0.9 * Math.sin(u * 5.4)]); }), 1.15, 14)]),
    blade: (() => { const m = K.box(1, 1, 1, 0.02); for (let i = 0; i < m.v.length; i += 8) { const u = (m.v[i + 2] ?? 0) + 0.5; m.v[i] = 18 + (m.v[i] ?? 0) * (6.2 + 6.2 * u * u); m.v[i + 1] = (m.v[i + 1] ?? 0) * 2.7 * (1 - 0.93 * u); m.v[i + 2] = -5.5 + 14 * u; } return m; })(),
  }),
  /** @param {StandDrawPen} P @param {ThrowLookDrawArg} t */
  draw(P, t) {
    const { T, state, frame } = t;
    /** @param {string} what @param {ThrowPlaced} p */
    const one = (what, p) => { P.M = frame(matrix(p, p.q)); const B = 'blue';
      if (what === 'brick') { P.part('brick', 'card', CLAY); P.part('band', 'rubber', B); } else if (what === 'ball') { P.part('ball', 'damperFelt', [0.50, 0.56, 0.10]); P.part('seam', 'rubber', B); } else if (what === 'shot') { P.part('ball', 'springSteel'); } else if (what === 'coin') { P.part('coin', 'bronze', 'copper'); P.part('rim', 'enamel', B); }
      else if (what === 'mallet') { P.part('handle', 'beech'); P.part('wrap', 'rubber', B); P.part('maul', 'beech'); P.part('hoop', 'brass'); } else { P.part('haft', 'beech'); P.part('grip', 'rubber', B); P.part('blade', 'springSteel'); } };
    const now = rows(), list = state.thrown || [];
    if (now.length) for (const [, slot = 0, which = -1, x = 0, y = 0, z = 0, qx = 0, qy = 0, qz = 0, qw = 1] of now) { const kind = KINDS[which]; if (kind && !(held && held.one === -2 - slot)) one(kind, { x, y: z, z: y, q: Throw.turned({ x: qx, y: qy, z: qz, w: qw }) }); }
    else list.forEach((q, i) => { const p = held && held.one === i ? null : T.lying(state, q); if (p) one(q[0], p); });
    if (held && held.at) one(held.what, held.at);
  },
};

// ======================================================================= the hand
/** @type {Record<TableThrowKind, string>} */
const ICON = { shot: 'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M6 10h12M6 14h12', brick: 'M3 8h18v9H3zM8 11v3M12 11v3M16 11v3', ball: 'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M6 6.500c4 3 4 8 0 11M18 6.500c-4 3-4 8 0 11', coin: 'M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 9v6', mallet: 'M11 3h9v7h-9zM13 10L4 21', axe: 'M5 21L16 5M11 4c4-3 8-1 10 4l-7 4z' };
/** @param {ThrowHandOptions} o @returns {ThrowHandController} */
function make(o) {
  const T = root.S88Tabletop, C = root.S88C, P = root.S88Plain, { h } = P, msg = root.S88L10n.t, { room } = o;
  /** @type {{ what: TableThrowKind, one: number, q: TableQuat, trail: Array<[number, number, number]>, from: TableVec2, z: number, id: number, moved?: boolean } | null} */
  let g = null;
  /** @type {PointerEvent | null} */
  let let_go = null;
  /** over what is under the finger, as high as a hand carries: [x, y, z] @param {TableVec2} xy @returns {TableVec3 | null} */
  const over = xy => { const s = o.table(); if (!s) return null; let z = 14, p = room.floor(xy[0], xy[1], z); for (let i = 0; p && i < 3; ++i) { const up = roofOf(T, s, p[0], p[1]) + 13; if (Math.abs(up - z) < 1) break; z = i < 2 ? up : Math.max(z, up); p = room.floor(xy[0], xy[1], z); } return p && [p[0], p[1], z]; };
  /** @param {TableVec2} xy */
  const carry = xy => { const p = over(xy); if (!p || !g) return; const now = secs(); if (!g.z) g.z = p[2]; g.z += (p[2] - g.z) * 0.4; const f = room.floor(xy[0], xy[1], g.z) || [p[0], p[1]]; g.trail.push([now, f[0], f[1]]); while (g.trail.length > 2 && g.trail[0] && now - g.trail[0][0] > 0.09) g.trail.shift(); held = { what: g.what, one: g.one, at: { x: f[0], y: g.z, z: f[1], q: g.q } }; };
  const away = () => { g = null; held = null; box.classList.remove('takes'); room.held(false); P.dragging = false; o.hush(); o.paint(); };
  const inTray = (/** @type {PointerEvent} */ ev) => { const r = box.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };
  /** @type {Record<string, string>} */
  const THROW_KEY = { shot: 'tabletop-throws-shot', brick: 'tabletop-throws-brick', ball: 'tabletop-throws-ball', coin: 'tabletop-throws-coin', mallet: 'tabletop-throws-mallet', axe: 'tabletop-throws-axe' };
  const name = (/** @type {string} */ what) => { const k = Object.hasOwn(THROW_KEY, what) ? THROW_KEY[what] : ''; return k ? msg(k) : what; };
  // (one finger has it: Escape, a second finger or a call that comes in puts it back, as if it had not been taken. ui/kit/hold.js)
  /** @param {PointerEvent} ev @param {TableThrowKind} what @param {number} one @param {Element} e @param {TableQuat | null | undefined} q */
  const start = (ev, what, one, e, q) => { let_go = null; if (!root.S88Hold.start(ev, { waits: true, end: end_, cancel: away })) return false; g = { what, one, q: q || poseOf(what), trail: [], from: [ev.clientX, ev.clientY], z: 0, id: ev.pointerId }; e.setPointerCapture(ev.pointerId); ev.preventDefault(); return true; };
  /** @param {PointerEvent} ev */
  const move = ev => {
    if (!g || ev.pointerId !== g.id) return false; if (!g.moved && Math.hypot(ev.clientX - g.from[0], ev.clientY - g.from[1]) < 7) return true; if (!g.moved) { g.moved = true; P.dragging = true; room.held(true); if (g.one >= 0) box.classList.add('takes'); }
    const r = o.stage.getBoundingClientRect();
    /** @type {TableVec2} */
    const xy = [ev.clientX - r.left, ev.clientY - r.top]; carry([xy[0], xy[1] - (ev.pointerType === 'touch' ? 34 : 0)]); if (held) o.says(xy, name(g.what)); return true; // (over the finger, not under it)
  };
  /** what the canvas asks when a finger goes up: was it ours? @param {PointerEvent} ev */
  const end = ev => { if (let_go !== ev) return false; let_go = null; return true; };
  /** @param {PointerEvent | undefined} ev */
  const end_ = ev => {
    if (!g || !ev) return true; let_go = ev; const was = g, back = inTray(ev), now = held; away(); if (ev.type !== 'pointerup') return true;
    if (!was.moved) { if (was.one < 0) lob(was.what); return true; } if (back || !now) { if (was.one >= 0) o.run('room.gather', { one: was.one }); return true; }
    const a = was.trail[0], b = was.trail.at(-1); if (!a || !b) return true; const dt = Math.max(0.016, b[0] - a[0]), late = secs() - b[0] > 0.08; let vx = late ? 0 : (b[1] - a[1]) / dt, vy = late ? 0 : (b[2] - a[2]) / dt; const l = Math.hypot(vx, vy), f = Math.min(1, 900 / Math.max(1, l)); vx *= f; vy *= f;
    o.run('room.throw', { what: was.what, from: [now.at.x, now.at.z, now.at.y].map(r2), way: [vx, vy, l > 60 ? 40 + Math.min(l, 900) * 0.16 : 0].map(r2), ...(was.one >= 0 ? { one: was.one } : {}) }); return true;
  };
  /** a tap: at what is chosen, or what is in the middle */
  const lob = (/** @type {TableThrowKind} */ what) => { const s = o.table(), slot = o.chosen() ?? s?.things.find(t => !T.plain(t.kind))?.slot; o.run('room.throw', { what, ...(slot == null ? {} : { slot }) }); };
  const svg = (/** @type {string} */ d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const pieces = KINDS.map(what => { const e = h('button', { type: 'button', class: 'tb-throw', title: msg('tabletop-throw-tip'), 'aria-label': msg('tabletop-throw-one', { what: name(what) }), 'data-k': 'throw' + what, html: svg(ICON[what]) }); e.addEventListener('pointerdown', ev => { if (!ev.button && !g) start(ev, what, -1, e, null); }); e.addEventListener('pointermove', move); e.addEventListener('click', ev => { if (ev.detail === 0) lob(what); }); return e; });
  const clear = h('button', { type: 'button', class: 'tb-throw bin', title: msg('tabletop-gather-tip'), 'aria-label': msg('tabletop-gather'), 'data-k': 'gather', onclick: () => o.run('room.gather', {}), html: svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13') });
  const box = h('div', { class: 'tb-tray', role: 'group', 'aria-label': msg('tabletop-throw') }, pieces, clear,
    h('button', { type: 'button', class: 'tb-throw shut', title: msg('app-close'), 'aria-label': msg('app-close'), 'data-k': 'throw-close', onclick: () => o.run('room.menu', { section: 'throw', open: false }), html: svg('M6 6l12 12M18 6L6 18') })); void C;
  return {
    box, /** what has changed: whether there is a table, whether the Menu has brought these out, and whether anything lies about */ paint(s, hidden) { box.hidden = !s || hidden || !root.S88App.roomUi?.throwing; clear.hidden = !s?.thrown?.length; },
    /** a finger on something that lies about takes it up again @returns {boolean} */
    begin(ev, xy, canvas) {
      const s = o.table(); if (g || ev.button || ev.altKey || !s?.thrown?.length) return false; let best = -1, d = ev.pointerType === 'touch' ? 24 : 12;
      s.thrown.forEach((q, i) => { const p = Throw.placed(T, s, q); if (!p) return; const a = room.at([p.x, p.y, p.z]); if (!(a[2] > 0.5)) return; /** @type {TableVec3[]} */ const pts = [/** @type {TableVec3} */ ([0, 0, 0]), ...Throw.corners(q[0])]; for (const c of pts) { const v = spun(p.q, c), b = room.at([p.x + v[0] * 0.7, p.y + v[1] * 0.7, p.z + v[2] * 0.7]), l = Math.hypot(b[0] - xy[0], b[1] - xy[1]); if (l < d) { d = l; best = i; } } });
      const chosen = best >= 0 ? s.thrown[best] : undefined;
      return !!(chosen && start(ev, /** @type {TableThrowKind} */ (chosen[0]), best, canvas, Throw.placed(T, s, chosen)?.q));
    }, move, end, busy: () => !!g || flying(),
    off() { g = null; held = null; },
  };
}
Object.assign(Throw, { make, look, flying });
})();
