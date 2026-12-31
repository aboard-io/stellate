/** @returns {number[]} */
function emptyMore() { return []; }
// A thing as its look draws it, in node, with no screen: where every corner of every part is. For the checks of its solids.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** @param {string} f */
const ui = f => readFileSync(new URL('../../ui/' + f, import.meta.url), 'utf8');
const w = { console, performance, setTimeout: /** @param {() => void} f */ f => setImmediate(f), Math, Float32Array, Uint32Array, S88TapePath: {}, S88TapeHeads: {} };
Object.assign(w, { window: w, globalThis: w }); vm.createContext(w);
/** @param {string} f */
const run = f => vm.runInContext(ui(f), w, { filename: f });
for (const f of ['tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js', 'table/things.js', 'table/solid.js', 'table/throw.js', 'os/core/tabletop.js', 'table/play-map.js', 'table/robot-kit.js', 'table/stand.js']) run(f);
export const Robot = w.S88TableRobot, Play = w.S88TablePlayMap;
export const Batch = Reflect.get(w, 'S88TapeBatch'), clearMaterials = Reflect.get(w, 'S88TapeMaterials').CLEAR;
export const T = w.S88Tabletop, Solid = w.S88TableSolid, Stand = w.S88TableStand, Throw = w.S88TableThrow;
w.S88DawTracks ||= { toUp: (/** @type {number} */ v) => v, toLevel: (/** @type {number} */ v) => v, dbText: (/** @type {number} */ v) => String(v), meterOf: () => 0, peak: () => 0 }; run('kit/lettering.js'); run('kit/display.js'); w.S88App = { U: { mix: {} }, deskSel: () => ({t:0}), playing: () => false }; // (the desk's faders ask the mixer)
w.TextDecoder = TextDecoder; w.DataView = DataView; w.Uint8Array = Uint8Array;
w.S88 = { song: { tracks: [] } }; vm.runInContext(ui('model.js'), w, { filename: 'model.js' }); w.S88.song = { tracks: [] };
const loop = { state: 'EMPTY', pend: '', frames: 0, steps: 0, pos: 0, level: 100, fade: 100, track: -1 }; // (four empty loops, for the looper's face)
w.S88L10n ||= { t: (/** @type {string} */ key) => key }; w.S88C ||= { can: () => true, whyNot: () => '', find: () => null };
// Give Glitch its real control layout, with the video transport stopped.
Object.assign(w.S88C, { defs() {} });
run('os/app/picture-bus.js');
Object.assign(w, { S88Host: { pictures: () => ({ time: () => 0, settings: () => Reflect.get(w, 'S88PictureBus').defaults }) } });
w.S88.looper = { sel: 0, loops: [loop, loop, loop, loop] }; w.S88App.loopOf = () => loop;
w.S88Tabletop.stands ||= { at: () => [], deskWidth: () => 192 }; // (an empty song: nobody stands at anything)
for (const f of ['camera', 'synth-look-panel', 'synth-look-parts', 'synth-look', 'synth-look-console', 'synth-panel', 'synth-live', 'synth', 'desk', 'machine', 'seq']) run(`room/${f}.js`);
run('room/optics-kit.js'); run('table/works.js'); run('table/figures.js'); run('table/piano-life.js'); run('table/throw-hand.js');
for (const k of T.THINGS) run(`table/things/${k.id}/look.js`);
{ const b = readFileSync(new URL('../../ui/table/things/piano/case.bin', import.meta.url)); Stand.LOOKS.piano.take(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }

export const RoomCamera = Reflect.get(w, 'S88RoomCamera');
const { K } = Stand, meshes = {};
/** all the parts of a kind of thing: [{ name, material, points: [[x, height, y]] }]. set: its dials; told: what the engine says */
export function drawn(kind, { set = {}, pins = [[0, 90], [4, 40]], told = [], loud = 0, more = emptyMore(), lies = [], px = 10, stroke = 1, keep = {}, made: of = {}, bodies = [], view, flight = false, instrument, detached, include, singer, still = false, secs = 1 } = {}) {
  const look = Stand.LOOKS[kind], k = T.kind(kind), made = meshes[kind] ||= look.shapes(K), out = [];
  const at = id => set[id] ?? T.dial(k, id)?.rest ?? 0, move = (M, o) => { M = K.mul(M, K.at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = K.mul(M, K.turn(o.turn)); if (o.tip) M = K.mul(M, K.tip(o.tip)); return o.roll ? K.mul(M, K.roll(o.roll)) : M; };
  const P = { M: K.at(), light() {}, picture(name, _film, o = {}) { made[name] ||= look[name](K); P.part(name, 'glass', null, o); }, in(o, fn) { const was = P.M; P.M = move(was, o); fn(); P.M = was; },
    cut(form, parts, finish) {
      const all = K.fracture(k.bodies.find(b => b[0] === form), look.surfaces(form), n => made[n] ||= look.more(K, n));
      all.forEach((cell, i) => {
        if (parts >> i & 1) for (const p of cell) {
          const { material, colour } = p.role === 'face' && finish ? finish : p;
          P.part(p.name, material, colour, {}, p.shape);
        }
      });
    },
    part(name, material, colour, o = {}, cut) {
      if (include && !include(name)) return;
      const m = cut || (made[name] === undefined ? (made[name] = look.more ? look.more(K, name) : null) : made[name]); if (!m) return; let M = move(P.M, o); if (o.size != null) M = K.mul(M, Array.isArray(o.size) ? K.size(...o.size) : K.size(o.size));
      if (view) return view.inspect(name, m, M);
      const points = []; for (let i = 0; i < m.v.length; i += 8) points.push([0, 1, 2].map(e => M[e] * m.v[i] + M[4 + e] * m.v[i + 1] + M[8 + e] * m.v[i + 2] + M[12 + e])); out.push({ name, material, colour, points, faces: m.i });
    } };
  if (view) Object.assign(P, {room:view.room, optic() {}});
  const own = { kind, set }, rim = k.gear ? { at: 3.3, sign: 1, jam: false, steps: T.steps(own), r: T.rim(own), arm: T.arm(own), teeth: 0, arbors: k.gear.arbors.map(q => ({ x: q[0], y: q[1], k: q[2], teeth: 0 })), pace: 6 } : null;
  look.draw(P, { flight, instrument, detached, made: (part, one) => T.material({ kind, made: of }, part, one), rim, pins, dice: () => 0.5, v: id => { const d = T.dial(k, id); return d ? T.meant(d, at(id)) : 0; }, at, loud, wind: [0, 0], told, eased: i => told[i] || 0, goes: i => told[i] || 0, secs, singer, still, chosen: false, px, slot:view?.slot, eye: view?.eye || [0, 40, 300], keep, dt: 0, roll: null, stroke: () => stroke, body: i => bodies[i] || null, more: i => more[i] || 0, lies });
  return out;
}
/** how far a point is outside a solid, 0 inside */
export function outside(q, [x, h, y]) {
  const [what, px, py, low] = q, over = (v, half) => Math.max(0, Math.abs(v) - half);
  if (what === 'cylinder') return Math.hypot(Math.max(0, Math.hypot(x - px, y - py) - q[4]), Math.max(0, low - h, h - low - q[5]));
  if (what === 'sphere') return Math.max(0, Math.hypot(x - px, y - py, h - low - q[4]) - q[4]);
  const a = (q[what === 'box' ? 7 : 6] || 0) * Math.PI / 180, u = (x - px) * Math.cos(a) + (y - py) * Math.sin(a), v = (y - py) * Math.cos(a) - (x - px) * Math.sin(a);
  if (what === 'capsule') return Math.max(0, Math.hypot(over(u, q[5] / 2), v, h - low - q[4]) - q[4]);
  const t = (q[8] || 0) * Math.PI / 180, high = Math.abs(q[4] * Math.sin(t)) + Math.abs(q[6] * Math.cos(t)), e = h - low - high / 2;
  return Math.hypot(over(u * Math.cos(t) + e * Math.sin(t), q[4] / 2), over(v, q[5] / 2), over(e * Math.cos(t) - u * Math.sin(t), q[6] / 2));
}

/** The complete display list, including pieces in their engine frames. Keep a stand
 * across calls to check what survives a second hit and what is freed on mend. */
export function display() {
  let guests;
  const room = { state: { unit: 1000, view: { d: 130 } }, eye: () => [0, 40, 300],
    guests: g => { guests = g; }, mesh: m => ({ ...m, drop() { this.dropped = true; } }) };
  const stand = Stand.make(room, T);
  /**
   * @param {unknown} state
   * @param {unknown} now
   * @param {{ held?: unknown; secs?: number; tracks?: Record<number, number[]>; observe?: (stand: unknown, room: unknown, guests: { solids(a: number, b: number, fn: () => boolean): unknown[] }) => void }} [opts]
   */
  return (state, now, { held, secs = 0, tracks, observe } = {}) => {
    w.S88.status = { tabletop: now, heldNotes: held };
    w.S88App.standBy = (/** @type {number} */ slot) => tracks?.[slot] ?? (held ? [slot] : []);
    if (observe) observe(stand, room, guests);
    stand.table(state); stand.now(now, secs, 1 / 60, !held);
    return guests.solids(0, 0, () => false);
  };
}
