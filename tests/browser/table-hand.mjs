// THE HAND IN THE ROOM (docs/ROOM.md, docs/ROOM-PLAN.md): gestures across Room places at 1440 px (mouse)
// and 390 px (touch) in real Chrome. Checks what each gesture plays, runs, undoes, and how the view moves.
//   node tests/browser/run.mjs table-hand
//   WIDTH=390 PLACE=knob SHOTS=build/shots PRINT=1 node tests/browser/table-hand.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

/** @typedef {[number, number]} Pt */
/** @typedef {'floor' | 'foot' | 'body' | 'knob' | 'string' | 'keys' | 'drum' | 'cord' | 'console'} PlaceId */
/** @typedef {'press' | 'drag' | 'throw' | 'turn' | 'pinch' | 'add' | 'beside'} GestureId */
/** @typedef {{
 *   runs: readonly string[];
 *   view?: 'move' | 'still';
 *   plays?: boolean;
 *   writes?: 'none' | 'undo1' | 'throw' | 'choose';
 *   ring?: 'open' | 'closed';
 *   addMenu?: boolean;
 *   safeEye?: boolean;
 * }} Expectation */
/** @typedef {{
 *   view: number[];
 *   song: string;
 *   history: number;
 *   ring: number;
 *   menuOpen: boolean;
 *   menuSection: string;
 *   flying: boolean;
 *   minDist: number;
 *   nearId: string | null;
 *   thrownCount: number;
 *   withoutThrown: string;
 *   withoutChoice: string;
 * }} RoomSnapshot */
/** @typedef {{ x: number; y: number; width: number; height: number }} Box */
/** @typedef {{ send: (method: string, params: object) => Promise<unknown> }} CdpSession */
/** @typedef {{
 *   page: {
 *     mouse: {
 *       move: (x: number, y: number) => Promise<void>;
 *       down: (opts?: { button?: 'left' | 'right' | 'middle' }) => Promise<void>;
 *       up: (opts?: { button?: 'left' | 'right' | 'middle' }) => Promise<void>;
 *       wheel: (dx: number, dy: number) => Promise<void>;
 *     };
 *     keyboard: { down: (k: string) => Promise<void>; up: (k: string) => Promise<void> };
 *     waitForTimeout: (ms: number) => Promise<void>;
 *     screenshot: (opts: { path: string; animations?: 'disabled' | 'allow'; timeout?: number }) => Promise<Buffer>;
 *     context: () => { newCDPSession: (p: unknown) => Promise<CdpSession> };
 *   };
 *   locator: (sel: string) => { boundingBox: () => Promise<Box | null> };
 *   evaluate: <T, A = void>(fn: (arg: A) => T, arg?: A) => Promise<T>;
 *   place: <A = void, P extends [number, number, ...number[]] = Pt>(fn: (arg: A) => P | null, arg?: A) => Promise<P | null>;
 *   waitForFunction: (fn: () => unknown, arg?: unknown, opts?: { timeout?: number }) => Promise<unknown>;
 * }} RoomHandle */
/** @typedef {{
 *   window: unknown;
 *   S88: { song: object; liveNoteOn: (t: number, n: number, v: number) => void };
 *   S88C: {
 *     exec: (id: string, args?: object, ...more: unknown[]) => unknown;
 *     whyNot?: (id: string, args?: object) => string;
 *   };
 *   S88Doc: { history: unknown[]; undo: () => void };
 *   S88App: {
 *     standBy: (slot: number) => number[];
 *     tabletop: () => {
 *       chosen: number;
 *       things: Array<{ slot: number; kind: string; x: number; y: number }>;
 *       strings: number[][];
 *       thrown?: unknown[];
 *     };
 *     roomUi?: { menu?: { open?: boolean; section?: string } };
 *   };
 *   S88Tabletop: { plain: (kind: string) => boolean };
 *   S88TableThrow: { flying?: () => boolean };
 *   S88RoomSafe: {
 *     PHYSICAL_MIN: number;
 *     minDistance: (eye: number[], obs: unknown[]) => { distance: number; id: string | null };
 *   };
 *   S88RoomDesk: {
 *     entryOf: (t: { slot: number; kind: string }, r: unknown) => {
 *       panel?: {
 *         pose?: { y: number; z: number; roll: number };
 *         controls?: Array<{
 *           kind: string; x: number; z: number; r?: number; command?: string;
 *           label?: string; value?: number; min?: number; max?: number;
 *         }>;
 *       };
 *     } | null;
 *   };
 *   S88RoomHand: {
 *     panelAt: (
 *       tb: unknown, stand: unknown, r: unknown, xy: Pt, touch: boolean,
 *     ) => { t: { slot: number }; q: { zoom?: boolean; p?: unknown } } | null;
 *   };
 *   S88Table: {
 *     page: {
 *       sel: string;
 *       locked: { slot: number } | null;
 *       choose: (id: string, quiet?: boolean) => void;
 *       hud: { ringSlot: () => number; closeRing: () => void };
 *       stand: {
 *         look: (kind: string) => { spot?: (what: string, k?: number) => number[] } | undefined;
 *         spot: (slot: number, pt: number[]) => number[];
 *         touch: (slot: number, x: number, y: number) => { is?: string; key?: number } | null;
 *         grips: (slot: number) => Array<{ xy: Pt; dial?: string; tap?: boolean; part?: number; r?: number }>;
 *         wires: (slot: number) => Array<{ xy: Pt; to: Pt }>;
 *         near: (x: number, y: number, reach: number) => number;
 *         assembling?: () => boolean;
 *         sees: (slot: number, x: number, y: number) => boolean;
 *       };
 *       room: {
 *         state: {
 *           w: number; h: number; shown: boolean; follow?: boolean; fitted?: string; straight?: number; goal: RoomView | null;
 *           vp: Float32Array | number[] | null;
 *           view: { x: number; y: number; d: number; h?: number; yaw: number; pitch: number; lens?: number };
 *           guests: { obstacles: () => unknown[] };
 *         };
 *         eye: () => number[];
 *         at: (pt: number[]) => [number, number, number];
 *         middle: (id: string) => [number, number, number, number];
 *         pick: (x: number, y: number, reach: number) => { id: string } | null;
 *         all: (straight?: boolean) => void;
 *         still: (on: boolean) => void;
 *         draw: (secs: number) => void;
 *         zoom: (x: number, y: number, by: number) => void;
 *       };
 *     };
 *   };
 *   __handSent?: string[];
 *   __handNotes?: Array<{ t: number; n: number; v: number }>;
 *   __handPendingThrows?: number;
 * }} RoomGlobals */

const SHOTS_DIR = process.env.SHOTS || join(root, 'build/shots');
const SAVE_SHOTS = Boolean(process.env.SHOTS);
const PRINT_TABLE = Boolean(process.env.PRINT);
const CHROME_ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--autoplay-policy=no-user-gesture-required',
];

const VIEW_MOVE = /** @type {const} */ ({ runs: [''], view: 'move', writes: 'none' });
const PINCH_SAFE = /** @type {const} */ ({ runs: [''], view: 'move', writes: 'none', safeEye: true });
const THROW_OK = /** @type {const} */ ({ runs: ['room.throw'], writes: 'throw' });
const CONSOLE_COMMANDS = /** @type {const} */ ([
  'track.level', 'track.pan', 'track.width', 'track.send', 'track.vca', 'track.eq', 'track.out',
  'bus.level', 'bus.pan', 'bus.width', 'bus.send', 'bus.vca', 'bus.eq',
  'song.master', 'mix.gain', 'mix.width', 'mix.monoHz', 'mix.ceiling', 'mix.glue', 'mix.tape',
  'mix.summingDrive', 'mix.bits', 'mix.busThr', 'mix.busRatio', 'mix.busAtk', 'mix.busRel',
  'mix.busMake', 'mix.busMix', 'mix.busHp', 'mix.eq', 'insert.mix',
]);

/** Expected outcomes derived from docs/ROOM.md and the owner's requirements.
 * @type {Record<PlaceId, Partial<Record<GestureId, Expectation>>>} */
const WANT = {
  floor: {
    press: { runs: [''], writes: 'none', ring: 'closed' },
    drag: VIEW_MOVE,
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
    add: { runs: ['room.menu'], writes: 'none', addMenu: true },
  },
  foot: {
    press: { runs: ['', 'room.choose'], writes: 'choose', ring: 'open' },
    drag: { runs: ['room.place', 'room.move'], writes: 'undo1' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  body: {
    press: { runs: ['', 'room.choose'], writes: 'choose', ring: 'open' },
    drag: { runs: ['room.set'], writes: 'undo1' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  knob: {
    press: { runs: [''], writes: 'none', ring: 'closed' },
    drag: { runs: ['room.set'], writes: 'undo1' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  string: {
    press: { runs: ['', 'room.pluck'], plays: true, writes: 'none', ring: 'closed' },
    drag: { runs: ['', 'room.pluck'], plays: true, writes: 'none', ring: 'closed' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  keys: {
    press: { runs: [''], plays: true, writes: 'none', ring: 'closed' },
    drag: { runs: [''], plays: true, writes: 'none', ring: 'closed' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  drum: {
    press: { runs: ['', 'room.hit'], plays: true, writes: 'none', ring: 'closed' },
    drag: { runs: ['', 'room.hit'], plays: true, writes: 'none', ring: 'closed' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  cord: {
    press: { runs: [''], writes: 'none', ring: 'closed' },
    drag: { runs: ['room.string'], writes: 'undo1' },
    throw: THROW_OK,
    turn: VIEW_MOVE,
    pinch: PINCH_SAFE,
  },
  console: {
    drag: { runs: CONSOLE_COMMANDS, view: 'still', writes: 'undo1' },
    beside: { runs: [''], view: 'still', writes: 'none' },
  },
};

/** @type {PlaceId[]} */
const ALL_PLACES = Object.keys(WANT).filter(/** @returns {s is PlaceId} */ s => Object.hasOwn(WANT, s));
const SOUND_CMDS = new Set(['room.pluck', 'room.hit']);

/** @param {Pt} a @param {number} dx @param {number} dy @returns {Pt} */
const offset = (a, dx, dy) => [a[0] + dx, a[1] + dy];

/** @param {number[]} a @param {number[]} b @returns {number} */
function maxViewDelta(a, b) {
  let max = 0;
  for (let i = 0; i < a.length; ++i) max = Math.max(max, Math.abs((a[i] ?? 0) - (b[i] ?? 0)));
  return max;
}

/** @param {RoomHandle} p */
async function setupRoom(p) {
  await p.evaluate(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88 || !g.S88App || !g.S88C || !g.S88Tabletop) throw new Error('Room globals missing');
    const C = g.S88C;
    const run = (/** @type {string} */ id, /** @type {object} */ args) => {
      const why = C.whyNot?.(id, args);
      if (C.exec(id, args) === false) throw new Error(id + ': ' + why);
    };
    run('room.use', { t: 0, preset: 'first' });
    for (const t of [...g.S88App.tabletop().things]) {
      if (!g.S88Tabletop.plain(t.kind)) run('room.take', { slot: t.slot });
    }
    run('room.add', { kind: 'fan', x: -160, y: 30 });
    run('room.add', { kind: 'guitar', x: -55, y: 30 });
    run('room.add', { kind: 'harpsichord', x: 75, y: -20 });
    run('room.add', { kind: 'snare', x: 185, y: 35 });
    run('room.add', { kind: 'desk', x: -210, y: -160 });
    const fanThing = g.S88App.tabletop().things.find(t => t.kind === 'fan');
    const harpThing = g.S88App.tabletop().things.find(t => t.kind === 'harpsichord');
    if (fanThing && harpThing && !g.S88App.tabletop().strings.length) {
      run('room.tie', { from: fanThing.slot, to: harpThing.slot });
    }
    g.__handSent = [];
    g.__handNotes = [];
    g.__handPendingThrows = 0;
    const origExec = g.S88C.exec;
    g.S88C.exec = function patchedExec(id, args, ...more) {
      g.__handSent?.push(id);
      const res = origExec.call(this, id, args, ...more);
      if (id === 'room.throw' && res && res instanceof Promise) {
        g.__handPendingThrows = (g.__handPendingThrows || 0) + 1;
        res.catch(() => null).finally(() => {
          g.__handPendingThrows = Math.max(0, (g.__handPendingThrows || 1) - 1);
        });
      }
      return res;
    };
    const origNoteOn = g.S88.liveNoteOn;
    g.S88.liveNoteOn = function patchedNoteOn(t, n, v) {
      g.__handNotes?.push({ t, n, v });
      return origNoteOn.call(this, t, n, v);
    };
  });
  await p.waitForFunction(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    const stand = g.S88Table?.page?.stand;
    if (!stand || stand.assembling?.()) return false;
    return ['fan', 'guitar', 'harpsichord', 'snare', 'desk'].every(k => Boolean(stand.look(k)));
  }, null, { timeout: 45000 });
}

/** @param {RoomHandle} p @returns {Promise<boolean>} */
async function waitStill(p) {
  return p.evaluate(() => new Promise(done => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88Table) throw new Error('Room globals missing');
    const R = g.S88Table.page.room;
    let lastView = '';
    let lastVp = '';
    let same = 0;
    const t0 = performance.now();
    const step = () => {
      const st = R.state;
      const curView = JSON.stringify(st.view);
      const curVp = st.vp ? Array.from(st.vp, v => Math.round(v * 1e4)).join(',') : '';
      same = !st.goal && curVp && curView === lastView && curVp === lastVp ? same + 1 : 0;
      lastView = curView;
      lastVp = curVp;
      if (same >= 4 || performance.now() - t0 > 9000) done(same >= 4);
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }));
}

/** @typedef {{ x: number; y: number; d: number; h?: number; yaw: number; pitch: number; lens?: number }} RoomView */

/** @param {RoomHandle} p @param {string} msg @param {string[]} wrong @param {RoomView | null} [homeView] */
async function resetRoomView(p, msg, wrong, homeView = null) {
  await p.evaluate(saved => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88App || !g.S88C || !g.S88Table) throw new Error('Room globals missing');
    const R = g.S88Table.page.room;
    if (g.S88Table.page.locked) g.S88C.exec('room.lock', { on: false });
    if (g.S88App.roomUi?.menu?.open) g.S88C.exec('room.menu', { open: false });
    if (g.S88App.tabletop().thrown?.length) g.S88C.exec('room.gather', {});
    g.S88C.exec('room.look', { at: 'all' });
    g.S88Table.page.hud.closeRing();
    g.S88Table.page.choose('', true);
    if (saved) {
      R.state.follow = false;
      R.state.straight = 0;
      R.state.goal = null;
      R.state.shown = true;
      R.state.view = { ...saved };
      R.draw(performance.now() / 1000);
      return;
    }
    R.all(true);
    R.state.straight = 0;
    R.state.shown = false;
    R.state.fitted = '';
  }, homeView);
  if (!await waitStill(p)) wrong.push(`${msg}: the picture does not come to rest`);
}

/** @param {RoomHandle} p @returns {Promise<RoomSnapshot>} */
function snapshot(p) {
  return p.evaluate(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88 || !g.S88App || !g.S88Doc || !g.S88RoomSafe || !g.S88Table || !g.S88TableThrow) throw new Error('Room globals missing');
    const R = g.S88Table.page.room;
    const v = R.state.view;
    const tb = g.S88App.tabletop();
    const { thrown, ...restTb } = tb;
    const obs = R.state.guests.obstacles();
    const md = g.S88RoomSafe.minDistance(R.eye(), obs);
    const menu = g.S88App.roomUi?.menu;
    return {
      view: [v.x, v.y, v.d, v.h || 0, v.yaw, v.pitch, v.lens || 1],
      song: JSON.stringify(g.S88.song),
      history: g.S88Doc.history.length,
      ring: g.S88Table.page.hud.ringSlot(),
      menuOpen: Boolean(menu?.open),
      menuSection: String(menu?.section || ''),
      flying: Boolean(g.S88TableThrow.flying?.()),
      minDist: md.distance,
      nearId: md.id,
      thrownCount: Array.isArray(thrown) ? thrown.length : 0,
      withoutThrown: JSON.stringify(restTb),
      withoutChoice: JSON.stringify({ ...tb, chosen: 0 }),
    };
  });
}

/** Find a screen coordinate (in viewport space) for a Room place.
 * @param {RoomHandle} p @param {PlaceId} place @returns {Promise<Pt | null>} */
function findPlace(p, place) {
  return p.place(target => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88App || !g.S88Table) throw new Error('Room globals missing');
    const s = g.S88App.tabletop();
    const { room: R, stand } = g.S88Table.page;
    const el = document.querySelector('.rh-canvas');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    /** @param {string} kind */
    const byKind = kind => s.things.find(t => t.kind === kind);
    /** @param {Pt | null | undefined} a @returns {Pt | null} */
    const toWin = a => (a ? [rect.left + a[0], rect.top + a[1]] : null);
    /** @param {[number, number, ...number[]]} a */
    const inside = a => a[0] > 28 && a[1] > 76 && a[0] < rect.width - 28 && a[1] < rect.height - 130
      && document.elementFromPoint(rect.left + a[0], rect.top + a[1]) === el;

    const fan = byKind('fan');
    const guitar = byKind('guitar');
    const harpsichord = byKind('harpsichord');
    const snare = byKind('snare');

    if (target === 'keys' && harpsichord) {
      const look = stand.look('harpsichord');
      for (const note of [60, 62, 64, 57, 67, 55, 52]) {
        const pt3 = look?.spot?.('key', note);
        if (!pt3) continue;
        const sc = R.at(stand.spot(harpsichord.slot, pt3));
        if (sc[2] > 5 && inside(sc) && stand.touch(harpsichord.slot, sc[0], sc[1])?.is === 'key') {
          return toWin([sc[0], sc[1]]);
        }
      }
      return null;
    }

    if (target === 'drum' && snare) {
      const look = stand.look('snare');
      const pt3 = look?.spot?.('key', 38);
      if (!pt3) return null;
      const sc = R.at(stand.spot(snare.slot, pt3));
      if (sc[2] > 5 && inside(sc) && stand.touch(snare.slot, sc[0], sc[1])?.is === 'key') {
        return toWin([sc[0], sc[1]]);
      }
      return null;
    }

    if (target === 'string' && guitar) {
      const look = stand.look('guitar');
      for (const note of [50, 55, 45, 59, 40, 64]) {
        const pt3 = look?.spot?.('contact', note);
        if (!pt3) continue;
        const sc = R.at(stand.spot(guitar.slot, pt3));
        if (sc[2] > 5 && inside(sc) && stand.touch(guitar.slot, sc[0], sc[1])) {
          return toWin([sc[0], sc[1]]);
        }
      }
      return null;
    }

    if (target === 'knob' && guitar) {
      const list = stand.grips(guitar.slot).filter(q => q.dial && !q.tap && inside(q.xy));
      const pick = list.find(q => q.dial === 'PLACE') || list[0];
      return toWin(pick?.xy);
    }

    if (target === 'cord') {
      /** @type {Pt | null} */
      let best = null;
      let bestClear = -1;
      for (let y = 84; y < rect.height - 134; y += 4) {
        for (let x = 32; x < rect.width - 32; x += 4) {
          if (!inside([x, y])) continue;
          if (stand.near(x, y, 6) < 0 || R.pick(x, y, 24)) continue;
          const clear = Math.min(
            999,
            ...s.things.map(t => {
              const m = R.middle('g' + t.slot);
              if (!m) return 999;
              const sc = R.at([m[0], m[1], m[2]]);
              return sc[2] > 5 ? Math.hypot(sc[0] - x, sc[1] - y) : 999;
            }),
            ...s.things.flatMap(t => stand.grips(t.slot).map(q => Math.hypot(q.xy[0] - x, q.xy[1] - y))),
          );
          if (clear > 28 && clear > bestClear) { bestClear = clear; best = [x, y]; }
        }
      }
      return toWin(best);
    }

    /** @param {(x: number, y: number) => boolean} ok @param {number[]} xs @param {number[]} ys */
    const scan = (ok, xs, ys) => {
      for (const y of ys) for (const x of xs) if (inside([x, y]) && ok(x, y)) return toWin([x, y]);
      return null;
    };

    if ((target === 'foot' || target === 'body') && fan) {
      const mid = R.middle('g' + fan.slot);
      const foot = R.at([fan.x, 0, fan.y]);
      const head = R.at([mid[0], mid[1] * 1.8, mid[2]]);
      const h = foot[1] - head[1];
      const onFan = (/** @type {number} */ x, /** @type {number} */ y) => R.pick(x, y, 2)?.id === 'g' + fan.slot;
      const xs = [0, -4, 4, -8, 8, -14, 14].map(d => foot[0] + d);
      const fracs = target === 'foot' ? [0.08, 0.14, 0.2, 0.02, 0.26] : [0.6, 0.7, 0.55, 0.8, 0.5];
      return scan(onFan, xs, fracs.map(f => foot[1] - h * f));
    }

    const free = (/** @type {number} */ x, /** @type {number} */ y) => x > 64 && x < rect.width - 64
      && y > 110 && y < rect.height - 170
      && document.elementFromPoint(rect.left + x - 44, rect.top + y) === el
      && document.elementFromPoint(rect.left + x + 44, rect.top + y) === el
      && !R.pick(x, y, 26)
      && stand.near(x, y, 26) < 0
      && !s.things.some(t => stand.touch(t.slot, x, y) || stand.grips(t.slot).some(q => Math.hypot(q.xy[0] - x, q.xy[1] - y) < 40));
    const xs = Array.from({ length: 10 }, (_, i) => rect.width * (0.2 + i * 0.066));
    const ys = Array.from({ length: 10 }, (_, i) => rect.height * (0.72 - i * 0.055));
    return scan(free, xs, ys);
  }, place);
}

/** Find a draggable knob/fader on the locked console (`t.kind === 'desk'`) and a point beside it.
 * @param {RoomHandle} p @returns {Promise<{ control: Pt | null; beside: Pt | null; dragDy: number }>} */
async function findConsoleTargets(p) {
  const controlHit = await p.place(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88App || !g.S88RoomDesk || !g.S88RoomHand || !g.S88Table) throw new Error('Room globals missing');
    const desk = g.S88App.tabletop().things.find(t => t.kind === 'desk');
    if (!desk) return null;
    const { room: R, stand } = g.S88Table.page;
    const el = document.querySelector('.rh-canvas');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const entry = g.S88RoomDesk.entryOf(desk, R);
    const pose = entry?.panel?.pose;
    const controls = entry?.panel?.controls || [];
    if (!pose) return null;
    const touch = R.state.w < 700;
    const c = Math.cos(pose.roll);
    const s = Math.sin(pose.roll);
    const ordered = [
      ...controls.filter(q => q.kind === 'slider' && q.z < 26),
      ...controls.filter(q => q.kind === 'knob' && q.z < 26),
    ];
    for (const q of ordered) {
      if (!q.command) continue;
      const h = q.kind === 'knob' ? 0.18 + 1.2 * (q.r || 0) : 0.5;
      const pt3 = stand.spot(desk.slot, [q.x, pose.y + c * h - s * q.z, pose.z + s * h + c * q.z]);
      const sc = R.at(pt3);
      if (sc[2] <= 5 || sc[0] < 24 || sc[0] > rect.width - 24 || sc[1] < 70 || sc[1] > rect.height - 90) continue;
      const hit = g.S88RoomHand.panelAt(g.S88App.tabletop(), stand, R, [sc[0], sc[1]], touch);
      if (hit && !hit.q.zoom && hit.q.p === q) {
        const mid = ((q.min ?? 0) + (q.max ?? 100)) / 2;
        const dy = (q.value ?? mid) > mid ? 56 : -56;
        return [rect.left + sc[0], rect.top + sc[1], dy];
      }
    }
    return null;
  });

  const beside = await p.place(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88App || !g.S88RoomHand || !g.S88Table) throw new Error('Room globals missing');
    const desk = g.S88App.tabletop().things.find(t => t.kind === 'desk');
    if (!desk) return null;
    const { room: R, stand } = g.S88Table.page;
    const el = document.querySelector('.rh-canvas');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const touch = R.state.w < 700;
    const xs = [0.04, 0.96, 0.08, 0.92, 0.14, 0.86, 0.5].map(f => rect.width * f);
    const ys = [0.16, 0.24, 0.34, 0.45, 0.55].map(f => rect.height * f);
    for (const y of ys) {
      for (const x of xs) {
        if (y < 72 || y > rect.height - 96) continue;
        const hit = g.S88RoomHand.panelAt(g.S88App.tabletop(), stand, R, [x, y], touch);
        if (!hit && !stand.sees(desk.slot, x, y)) return [rect.left + x, rect.top + y];
      }
    }
    for (const y of ys) {
      for (const x of xs) {
        if (y < 72 || y > rect.height - 96) continue;
        const hit = g.S88RoomHand.panelAt(g.S88App.tabletop(), stand, R, [x, y], touch);
        if (!hit || !hit.q.p) return [rect.left + x, rect.top + y];
      }
    }
    return null;
  });

  /** @type {Pt | null} */
  const control = controlHit ? [controlHit[0], controlHit[1]] : null;
  const dragDy = controlHit && typeof controlHit[2] === 'number' ? controlHit[2] : 56;
  return { control, beside, dragDy };
}

/** Pointer and touch gesture driver for one Room page.
 * @param {RoomHandle} p @param {CdpSession | null} cdp @param {number} width @param {number} height */
function makeHand(p, cdp, width, height) {
  const { mouse, keyboard } = p.page;
  const wait = (/** @type {number} */ ms) => p.page.waitForTimeout(ms);

  /** @param {'touchStart' | 'touchMove' | 'touchEnd'} type @param {...Pt} pts */
  const touch = (type, ...pts) => {
    assert(cdp);
    return cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: pts.map((q, id) => ({ x: q[0], y: q[1], id })),
    });
  };

  /** Keep a touch point inside the safe canvas area (away from edges and throw tray).
   * @param {Pt} q @returns {Pt} */
  const clampTouch = q => [
    Math.max(24, Math.min(width - 62, q[0])),
    Math.max(110, Math.min(height - 130, q[1])),
  ];

  /** @param {Pt[]} pts @param {(() => Promise<unknown>) | null} [restBeforeMove] */
  async function stroke(pts, restBeforeMove = null) {
    const start = pts[0];
    if (!start) return;
    if (cdp && pts.length === 1 && !restBeforeMove) {
      await Promise.all([touch('touchStart', start), wait(20).then(() => touch('touchEnd'))]);
      return;
    }
    if (cdp) await touch('touchStart', start);
    else { await mouse.move(start[0], start[1]); await mouse.down(); }
    if (restBeforeMove) { await restBeforeMove(); await wait(900); }
    const steps = 3;
    for (let i = 1; i < pts.length; ++i) {
      const a = pts[i - 1];
      const b = pts[i];
      if (!a || !b) continue;
      for (let k = 1; k <= steps; ++k) {
        const f = k / steps;
        /** @type {Pt} */
        const q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        if (cdp) await touch('touchMove', q);
        else await mouse.move(q[0], q[1]);
        await wait(12);
      }
    }
    await wait(cdp && pts.length === 1 ? 15 : 40);
    if (cdp) await touch('touchEnd');
    else await mouse.up();
  }

  /** Two fingers starting on q and extending inward, spreading from a to b and turning by angle w.
   * @param {Pt} q @param {number} a @param {number} b @param {number} w */
  async function twoFingers(q, a, b, w) {
    // Keep the second finger off keys and grips. Two keys must play a chord.
    const rect = await p.locator('.rh-canvas').boundingBox();
    assert(rect);
    const inward = Math.atan2(height * 0.48 - q[1], width * 0.44 - q[0]);
    const base = await p.evaluate(({ x, y, inward, a }) => {
      /** @type {Partial<RoomGlobals>} */ const g = window;
      if (!g.S88App || !g.S88Table) throw new Error('Room globals missing');
      const { stand, room } = g.S88Table.page;
      for (const radius of [a, 76, 110]) for (const turn of [0, 1, -1, 2, -2, 3]) {
        const angle = inward + turn, u = x + radius * Math.cos(angle), v = y + radius * Math.sin(angle);
        if (u < 24 || v < 110 || u > room.state.w - 62 || v > room.state.h - 130) continue;
        if (!room.pick(u, v, 28) && !g.S88App.tabletop().things.some(t => stand.touch(t.slot, u, v)
          || stand.grips(t.slot).some(h => Math.hypot(u - h.xy[0], v - h.xy[1]) < 30))) return { angle, radius };
      }
      return null;
    }, { x: q[0] - rect.x, y: q[1] - rect.y, inward, a });
    assert(base, 'no free second finger position for navigation');
    if (a === b) b = base.radius;
    a = base.radius;
    /** @param {number} span @param {number} ang @returns {[Pt, Pt]} */
    const pair = (span, ang) => [
      clampTouch(q),
      clampTouch(offset(q, Math.cos(base.angle + ang) * span, Math.sin(base.angle + ang) * span)),
    ];
    const [p0, p1] = pair(a, 0);
    await Promise.all([touch('touchStart', p0), touch('touchStart', p0, p1)]);
    for (let k = 1; k <= 4; ++k) {
      const [m0, m1] = pair(a + ((b - a) * k) / 4, (w * k) / 4);
      await touch('touchMove', m0, m1);
      await wait(12);
    }
    await touch('touchEnd');
  }

  return {
    wait,
    /** @param {Pt} q */
    press: q => stroke([q]),
    /** @param {Pt} q @param {PlaceId} place @param {(() => Promise<unknown>) | null} [rest] @param {number} [dyOverride] */
    drag(q, place, rest = null, dyOverride = undefined) {
      const dx = place === 'cord' || place === 'body' || place === 'knob' || place === 'console' ? 4 : 36;
      const dy = dyOverride ?? (place === 'foot' ? 12 : place === 'cord' ? 60 : place === 'keys' || place === 'string' ? 4 : -48);
      return stroke([q, offset(q, dx, dy)], rest);
    },
    /** @param {Pt} q */
    beside: q => stroke([q, offset(q, 42, -42)]),
    /** @param {Pt} q */
    async throwBall(q) {
      await p.evaluate(() => {
        /** @type {Partial<RoomGlobals>} */ const g = window;
        if (!g.S88C) throw new Error('Room globals missing');
        return g.S88C.exec('room.menu', { section: 'throw', open: true });
      });
      const box = await p.locator('.tb-tray [data-k="throwball"]').boundingBox();
      assert(box, 'throwball button missing from .tb-tray');
      /** @type {Pt} */
      const start = [box.x + box.width / 2, box.y + box.height / 2];
      if (cdp) await touch('touchStart', start);
      else { await mouse.move(start[0], start[1]); await mouse.down(); }
      for (let k = 1; k <= 3; ++k) {
        const f = k / 3;
        /** @type {Pt} */
        const pt = [start[0] + (q[0] - start[0]) * f, start[1] + (q[1] - start[1]) * f];
        if (cdp) await touch('touchMove', pt);
        else await mouse.move(pt[0], pt[1]);
        await wait(12);
      }
      await wait(130);
      if (cdp) await touch('touchEnd');
      else await mouse.up();
    },
    /** @param {Pt} q */
    async turn(q) {
      if (cdp) { await twoFingers(q, 76, 76, 0.85); return; }
      await keyboard.down('Alt');
      await stroke([q, offset(q, 70, 0)]);
      await keyboard.up('Alt');
    },
    /** Full-strength zoom/pinch at q, checking eye safety at every burst.
     * @param {Pt} q @param {() => Promise<number>} sampleDist */
    async pinchFull(q, sampleDist) {
      let lowest = Infinity;
      if (cdp) {
        for (let rep = 0; rep < 2; ++rep) {
          await twoFingers(q, 28, 220, 0);
          await wait(40);
          lowest = Math.min(lowest, await sampleDist());
        }
        return lowest;
      }
      await mouse.move(q[0], q[1]);
      for (let rep = 0; rep < 4; ++rep) {
        await mouse.wheel(0, -1500);
        await wait(80);
        lowest = Math.min(lowest, await sampleDist());
      }
      await p.evaluate(() => new Promise(done => {
        const el = document.querySelector('.rh-canvas');
        let timer = setTimeout(finish, 240);
        const bump = () => { clearTimeout(timer); timer = setTimeout(finish, 240); };
        function finish() { el?.removeEventListener('wheel', bump); done(true); }
        el?.addEventListener('wheel', bump);
      }));
      return lowest;
    },
    /** Right click (mouse) or long hold (touch) on empty floor to open Add.
     * @param {Pt} q */
    async addOnFloor(q) {
      if (cdp) {
        await touch('touchStart', q);
        await wait(850);
        await touch('touchEnd');
        return;
      }
      await mouse.move(q[0], q[1]);
      await mouse.down({ button: 'right' });
      await wait(60);
      await mouse.up({ button: 'right' });
    },
  };
}

/** Run one gesture on one place and check every invariant.
 * @param {{
 *   p: RoomHandle;
 *   hand: ReturnType<typeof makeHand>;
 *   width: number;
 *   phone: boolean;
 *   place: PlaceId;
 *   gesture: GestureId;
 *   want: Expectation;
 *   q: Pt;
 *   dragDy?: number | undefined;
 *   wrong: string[];
 *   table: Array<[number, GestureId, PlaceId, string]>;
 *   homeSong: string;
 * }} ctx */
async function checkGesture(ctx) {
  const { p, hand, width, phone, place, gesture, want, q, dragDy, wrong, table, homeSong } = ctx;
  const fail = (/** @type {string} */ msg) => wrong.push(`${width} px, ${gesture} on ${place}: ${msg}`);

  await p.evaluate(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (g.__handSent) g.__handSent.length = 0;
    if (g.__handNotes) g.__handNotes.length = 0;
  });

  // The unselected cluster's first tap is covered by mount.test. Here tap the dial itself.
  if (gesture === 'press' && place === 'knob') await p.evaluate(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88App || !g.S88Table) throw new Error('Room globals missing');
    const guitar = g.S88App.tabletop().things.find(t => t.kind === 'guitar');
    if (guitar) g.S88Table.page.choose('g' + guitar.slot, true);
  });
  const before = await snapshot(p);
  let lowestDist = Infinity;
  const sampleDist = async () => (await snapshot(p)).minDist;

  if (gesture === 'press') await hand.press(q);
  else if (gesture === 'drag') {
    const rest = phone && place === 'knob' ? async () => {
      if (!await waitStill(p)) fail('the knob did not come to rest');
    } : null;
    await hand.drag(q, place, rest, dragDy);
  } else if (gesture === 'beside') await hand.beside(q);
  else if (gesture === 'throw') await hand.throwBall(q);
  else if (gesture === 'turn') await hand.turn(q);
  else if (gesture === 'pinch') lowestDist = await hand.pinchFull(q, sampleDist);
  else if (gesture === 'add') await hand.addOnFloor(q);

  await hand.wait(gesture === 'throw' ? 200 : 90);
  if (gesture === 'throw') {
    await p.waitForFunction(() => {
      /** @type {Partial<RoomGlobals>} */ const g = window;
      if (!g.S88TableThrow) throw new Error('Room globals missing');
      return !(g.__handPendingThrows || 0) && !g.S88TableThrow.flying?.();
    }, null, { timeout: 16000 }).catch(() => fail('what was thrown flies on'));
    await hand.wait(80);
  }

  const after = await snapshot(p);
  lowestDist = Math.min(lowestDist, after.minDist);
  const { sent, notes } = await p.evaluate(() => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    return { sent: [...new Set(g.__handSent || [])], notes: [...(g.__handNotes || [])] };
  });

  const movedView = maxViewDelta(after.view, before.view) > 1e-3;
  const fallback = want.view === 'move' && movedView ? '(the view)'
    : notes.length ? '(note)'
      : after.ring >= 0 ? '(ring)'
        : movedView ? '(the view)' : '(nothing)';
  const summary = sent.join(' ') || fallback;
  table.push([width, gesture, place, summary]);
  if (PRINT_TABLE) console.log(table.at(-1)?.join('\t'));

  const okCmds = sent.length === 0
    ? want.runs.includes('')
    : sent.length === 1 && sent.every(cmd => want.runs.includes(cmd));
  if (!okCmds) {
    fail(`ran ${sent.join(', ') || 'nothing'}, expected ${want.runs.filter(Boolean).join(' or ') || 'nothing'}`);
  }

  if (want.view === 'move' && !movedView) fail('the view did not move');
  if (want.view === 'still' && maxViewDelta(after.view, before.view) > 1e-5) {
    const delta = maxViewDelta(after.view, before.view).toFixed(4);
    fail(`the view moved by ${delta} while locked (${before.view.map(n => +n.toFixed(2))} -> ${after.view.map(n => +n.toFixed(2))})`);
  }

  if (want.plays && !sent.some(c => SOUND_CMDS.has(c))) {
    const track = await p.evaluate(kind => {
      /** @type {Partial<RoomGlobals>} */ const g = window;
      if (!g.S88App) throw new Error('Room globals missing');
      const t = g.S88App.tabletop().things.find(t => t.kind === kind);
      return t && g.S88App.standBy(t.slot)[0];
    }, place === 'string' ? 'guitar' : place === 'drum' ? 'snare' : 'harpsichord');
    if (!notes.some(note => note.t === track)) fail('no note on the intended instrument');
  }

  if (want.ring === 'open' && after.ring < 0) fail('options ring did not open');
  if (want.ring === 'closed' && after.ring >= 0) fail(`options ring opened on slot ${after.ring}`);

  if (want.addMenu && !(after.menuOpen && after.menuSection === 'add')) {
    fail(`Add menu did not open (open=${after.menuOpen}, section=${after.menuSection})`);
  }

  if (want.safeEye && lowestDist < 0) {
    fail(`camera entered body ${after.nearId} (minDist=${lowestDist.toFixed(2)} cm)`);
  }

  if (want.writes === 'none') {
    if (after.song !== before.song || after.history !== before.history) {
      fail(`wrote into song (history ${before.history} -> ${after.history}, sent ${sent.join(', ')})`);
    }
  } else {
    if (want.writes === 'throw') {
      if (after.thrownCount !== before.thrownCount + 1) fail('throw did not land one new object');
      if (after.withoutThrown !== before.withoutThrown) fail('throw changed the rest of the Table');
    } else if (want.writes === 'choose') {
      if (after.withoutChoice !== before.withoutChoice) fail('selection changed the rest of the Table');
      if (after.song !== before.song && !sent.includes('room.choose')) fail('song changed without room.choose');
    } else if (place !== 'console' && after.withoutChoice === before.withoutChoice) {
      fail('drag changed nothing on the Table');
    }
    if (after.song === before.song) {
      if (want.writes !== 'choose') fail('changed nothing in the song');
      if (after.history !== before.history) fail('added undo history without changing the song');
    } else {
      await p.evaluate(() => new Promise(done => {
        /** @type {Partial<RoomGlobals>} */ const g = window;
        if (!g.S88Doc) throw new Error('Room globals missing');
        g.S88Doc.undo();
        requestAnimationFrame(() => requestAnimationFrame(() => done(true)));
      }));
      const undone = await snapshot(p);
      if (undone.song !== before.song || undone.history !== before.history) {
        fail(`not one Undo (history ${before.history} -> ${after.history} -> ${undone.history})`);
        await restoreSong(p, homeSong);
      }
    }
  }

  if (SAVE_SHOTS && want.addMenu && after.menuOpen) {
    await p.page.screenshot({ path: join(SHOTS_DIR, `room-${width}-add.png`), animations: 'disabled', timeout: 60000 });
  }
  if (SAVE_SHOTS && wrong.length) {
    await p.page.screenshot({ path: join(SHOTS_DIR, `hand-${width}-${gesture}-${place}.png`), animations: 'disabled', timeout: 60000 });
  }
}

/** @param {RoomHandle} p @param {string} homeSong */
async function restoreSong(p, homeSong) {
  await p.evaluate(target => {
    /** @type {Partial<RoomGlobals>} */ const g = window;
    if (!g.S88 || !g.S88Doc) throw new Error('Room globals missing');
    for (let i = 0; i < 12 && JSON.stringify(g.S88.song) !== target; ++i) g.S88Doc.undo();
  }, homeSong);
}

/** Run a slice of places at one viewport width.
 * @param {number} width
 * @param {PlaceId[]} places
 * @param {{ errors: string[]; wrong: string[]; table: Array<[number, GestureId, PlaceId, string]>; shotOverview: boolean }} state */
async function runSlice(width, places, state) {
  const browser = await chromium.launch({ args: CHROME_ARGS });
  try {
    const phone = width === 390;
    const height = phone ? 844 : 900;
    /** @type {RoomHandle} */
    const p = await room(browser, 'room', {
      errors: state.errors,
      viewport: { width, height },
      deviceScaleFactor: SAVE_SHOTS ? 0.5 : 0.2,
      hasTouch: phone,
    });
    const cdp = phone ? await p.page.context().newCDPSession(p.page) : null;
    const hand = makeHand(p, cdp, width, height);

    await setupRoom(p);
    await resetRoomView(p, `${width} px setup`, state.wrong);
    const homeView = await p.evaluate(() => {
      /** @type {Partial<RoomGlobals>} */ const g = window;
      if (!g.S88Table) throw new Error('Room globals missing');
      return { ...g.S88Table.page.room.state.view };
    });
    const homeSong = (await snapshot(p)).song;

    if (SAVE_SHOTS && state.shotOverview) {
      await p.page.screenshot({ path: join(SHOTS_DIR, `room-${width}-overview.png`), animations: 'disabled', timeout: 60000 });
    }

    for (const place of places) {
      const specs = WANT[place];
      const gestures = Object.keys(specs).filter(/** @returns {s is GestureId} */ s => Object.hasOwn(specs, s));

      if (place === 'console') {
        for (const gesture of gestures) {
          const want = specs[gesture];
          if (!want) continue;
          await resetRoomView(p, `${width} px ${gesture} on console`, state.wrong, homeView);
          await p.evaluate(() => {
            /** @type {Partial<RoomGlobals>} */ const g = window;
            if (!g.S88App || !g.S88C || !g.S88Table) throw new Error('Room globals missing');
            const desk = g.S88App.tabletop().things.find(t => t.kind === 'desk');
            if (!desk) throw new Error('no console (desk) found in Room');
            g.S88C.exec('room.lock', { slot: desk.slot, on: true });
            if (g.S88Table.page.locked?.slot !== desk.slot) throw new Error('console did not lock');
          });
          if (!await waitStill(p)) state.wrong.push(`${width} px: locked console did not settle`);
          if (SAVE_SHOTS && gesture === 'drag') {
            await p.page.screenshot({ path: join(SHOTS_DIR, `room-${width}-console.png`), animations: 'disabled', timeout: 60000 });
          }
          const targets = await findConsoleTargets(p);
          const q = gesture === 'beside' ? targets.beside : targets.control;
          if (!q) { state.wrong.push(`${width} px, ${gesture} on console: target not found`); continue; }
          await checkGesture({
            p, hand, width, phone, place, gesture, want, q,
            dragDy: gesture === 'drag' ? targets.dragDy : undefined,
            wrong: state.wrong, table: state.table, homeSong,
          });
        }
        continue;
      }

      for (const gesture of gestures) {
        const want = specs[gesture];
        if (!want) continue;
        await resetRoomView(p, `${width} px ${gesture} on ${place}`, state.wrong, homeView);
        const q = await findPlace(p, place);
        if (!q) { state.wrong.push(`${width} px, ${gesture} on ${place}: place not in view`); continue; }
        await checkGesture({
          p, hand, width, phone, place, gesture, want, q,
          wrong: state.wrong, table: state.table, homeSong,
        });
      }
    }
  } finally {
    await browser.close();
  }
}

await mkdir(SHOTS_DIR, { recursive: true });
const widths = process.env.WIDTH ? [+process.env.WIDTH] : [1440, 390];
const selectedPlaces = process.env.PLACE
  ? process.env.PLACE.split(',').map(s => {
    const place = ALL_PLACES.find(id => id === s.trim());
    assert(place, 'Unknown place ' + s);
    return place;
  })
  : ALL_PLACES;

/** @type {Array<{ width: number; places: PlaceId[]; shotOverview: boolean }>} */
const jobs = widths.flatMap(width => {
  if (width === 390 && !SAVE_SHOTS && selectedPlaces.length > 5) {
    const mid = Math.ceil(selectedPlaces.length / 2);
    return [
      { width, places: selectedPlaces.slice(0, mid), shotOverview: true },
      { width, places: selectedPlaces.slice(mid), shotOverview: false },
    ];
  }
  return [{ width, places: selectedPlaces, shotOverview: true }];
});

/** @type {{ errors: string[]; wrong: string[]; table: Array<[number, GestureId, PlaceId, string]> }} */
const state = { errors: [], wrong: [], table: [] };
await Promise.all(jobs.map(job => runSlice(job.width, job.places, { ...state, shotOverview: job.shotOverview })));

assert.deepEqual(state.wrong, []);
assert.deepEqual(state.errors, []);
console.log('ok');
