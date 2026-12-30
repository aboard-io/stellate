// A hand at a piano on THE TABLE (ui/table/things/piano): its keys and pedals played, its strings touched, its lid opened, and things
// carried onto the strings. What is under a finger is the look's to say (stand.touch). Several fingers play at once, so this has its
// own list of them, and ui/table/page.js asks here first. Any other thing with keys, strings or bars (its look has `touch`: the electric clavichord,
// the marimba) is played by the same fingers, each by its own measures. What has no close view of its own (`close`, `spot`) is always near enough.
//   from far off  a touch on the keys, the strings or the pedals sounds, and brings that part close: there a key is as wide as a finger.
//                 The way back is the page's own. The keyboard under the picture goes there too, and along it
//   a key         plays while it is held; drawn along the keyboard, the finger plays each key it comes to. Any number at once
//   a string      a tap plucks it. Across the strings, each is plucked as it is passed. Held still, the finger rests there: the string
//                 is stopped, or sings its overtones, until the finger is lifted; along the string it slides
//   the tray      has one of everything: carried onto the strings it lies there. What lies there is carried on, or off again
//   silent keys   (under the picture) a key that is touched goes down so slowly that no hammer strikes, and stays until it is touched again: its
//                 string is open, to be plucked, or to answer the others
//   a pedal       a tap puts it down, and the next one lets it up; held, it is down for as long as it is held
//   the lid       a tap opens it further, and from open shuts it; up and down it is lifted as far as one likes, and off
//   the case      close by, what does not play is drawn along to look elsewhere. Two fingers there pinch
// What is laid, and how pedals and lid are, is the song's, one gesture one step of undo. A touch is the engine's alone.
// Defines window.S88TablePiano.make({ run, says, hush, stand, room, table, choose, press, paint, kept }).
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';
const ROLLS = 0.28; // cm: a finger that only rolls over a key's edge stays on the key it is on
const RESTS = 170, FAR = 7, ALONG = 44, WIDE = 43, LIDS = [0, 33.3, 66.7, 100], SLOWLY = 0; // ms before a still finger is a resting one; px that are no longer still; px that a white key is wide, close by
/** @typedef {{ slot: number, key: string, id: string, was: boolean, t0: number }} PianoPedalHold */
/** @typedef {{ is: string, slot: number, from: TableVec2, at: TableVec2, last?: TableVec2, far?: boolean, mine?: boolean, q: StandTouchHit, t0: number, id: string, key?: number | string, key2?: number, along?: number, across?: number, at0?: number, vel?: number, how?: number, deep?: number, what?: string, one?: number, x?: number, y?: number, z?: number, moved?: boolean, flat?: boolean, looks?: boolean, went?: boolean, done?: boolean, rests?: boolean, off?: boolean, on?: StandTouchHit | { key: number, along: number }, trail?: TableVec2 | null, wait?: ReturnType<typeof setTimeout>, pedal?: PianoPedalHold | null, start?: number, now?: number, when?: number, ran?: number, goes?: number, set?: number | null, had?: number, pulls?: ReturnType<typeof setInterval>, lost?: boolean, tears?: boolean, place?: number, wide?: number }} PianoGesture */
/** @param {TableHandsContext & { quietClose?: () => void; hasGrip?: (xy: TableVec2) => boolean }} o @returns {TablePianoController} */
function make(o) {
  const { S88: M, S88C: C, S88Tabletop: T, S88Plain: P } = root, msg = root.S88L10n.t;
  /** @type {Map<number, PianoGesture>} */
  const hands = new Map();
  const { run, stand, room } = o;
  const setVisibleKeys = (/** @type {TableLookSpec | null | undefined} */ lk, /** @type {number} */ slot, /** @type {[number, number] | null} */ range) => {
    const fn = lk && lk['setVisibleKeys'];
    if (typeof fn === 'function') fn(slot, range);
  };
  const setWindowTarget = (/** @type {number} */ slot) => {
    if ('windowTarget' in room && typeof room.windowTarget === 'function') room.windowTarget(slot);
  };
  let count = 0, picked = 0;
  /** @type {[PianoGesture, PianoGesture] | null} */
  let pinch = null;
  let winSlot = -1, win = 0, lastCulledSlot = -1;
  /** @type {TableLookSpec | null | undefined} */
  let lastCulledLook = null;
  const clearCulled = () => {
    if (lastCulledSlot >= 0) {
      setVisibleKeys(lastCulledLook || look(lastCulledSlot), lastCulledSlot, null);
      lastCulledSlot = -1;
      lastCulledLook = null;
    }
  };
  /** @type {Map<number, number>} */
  const open = new Map();
  let silent = false; // (the keys that were put down without a sound, and whose they are)
  const pianos = () => (o.table()?.things || []).filter(t => stand.look(t.kind)?.touch);
  const look = (slot = winSlot) => stand.look(T.at(o.table(), slot)?.kind || 'piano'); // (the thing's own: the electric clavichord and grand have different key positions)
  /** the piano under a point, and what of it: { t, q } @param {TableVec2} xy */
  const under = xy => { for (const t of pianos()) { const q = stand.touch(t.slot, xy[0], xy[1]); if (q) return { t, q }; } return null; };
  /** @type {Record<string, string>} */
  const LAY_KEY = { bolt: 'tabletop-lays-bolt', screw: 'tabletop-lays-screw', eraser: 'tabletop-lays-eraser', felt: 'tabletop-lays-felt', coin: 'tabletop-lays-coin', paper: 'tabletop-lays-paper', chain: 'tabletop-lays-chain', ball: 'tabletop-lays-ball' };
  /** @type {Record<string, string>} */
  const LAY_TIP = { bolt: 'tabletop-lays-bolt-tip', screw: 'tabletop-lays-screw-tip', eraser: 'tabletop-lays-eraser-tip', felt: 'tabletop-lays-felt-tip', coin: 'tabletop-lays-coin-tip', paper: 'tabletop-lays-paper-tip', chain: 'tabletop-lays-chain-tip', ball: 'tabletop-lays-ball-tip' };
  const words = (/** @type {string} */ what, /** @type {number} */ key) => { const lk = Object.hasOwn(LAY_KEY, what) ? LAY_KEY[what] : ''; return msg('tabletop-lying', { what: lk ? msg(lk) : what, note: M.noteName(key) }); };
  const touch = (/** @type {string} */ name, /** @type {Record<string, unknown>} */ args) => { if (C.when('room.' + name, args)) C.exec('room.' + name, args); };
  /** a place on the strings under a finger, kept to where things may lie; null off them @param {PianoGesture} g @param {TableVec2} xy */
  const place = (g, xy) => { const q = stand.touch(g.slot, xy[0], xy[1], 'strings'); return q && typeof q.key === 'number' ? { key: T.clamp(q.key, ...T.KEYS), along: Math.round(T.clamp(q.along ?? 0, ...T.LAY) * 10) / 10 } : null; };

  const its = (/** @type {number} */ slot) => stand.look(T.at(o.table(), slot)?.kind || '') || look(slot);
  /** @param {number} slot @param {string} a @param {number | string} b @returns {TableVec3} */
  const seen = (slot, a, b) => { const sp = its(slot)?.spot?.(a, b); const pt = sp ? stand.spot(slot, sp) : null; return pt ? room.at(pt) : [0, 0, 0]; };
  const apart = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
  /** whether a part is close enough to be played with a finger @param {number} slot @param {string} what */
  const near = (slot, what) => {
    const l = its(slot);
    if (!l || !l.spot || !l.close) return true;
    if (what === 'pedal') return apart(seen(slot, 'pedal', 'SOFT'), seen(slot, 'pedal', 'SOSTENUTO')) >= 40;
    if (what === 'string') return apart(seen(slot, 'string', 60), seen(slot, 'string', 61)) >= 12;
    const pm = l.play;
    if (pm) {
      if (pm.items && pm.items.length >= 2) {
        const whites = pm.items.filter(it => !((it[7] ?? 0) & 1) && (it[8] || 0) === 0);
        const list = whites.length >= 2 ? whites : pm.items;
        const idx = Math.min(list.length - 2, Math.floor(list.length / 2));
        const aItem = list[idx], bItem = list[idx + 1];
        if (aItem && bItem) return apart(seen(slot, 'key', aItem[0] ?? 60), seen(slot, 'key', bItem[0] ?? 62)) >= 24;
      }
      const b = root.S88TablePlayMap.bounds(pm);
      const sp0 = stand.spot(slot, b.lo), sp1 = stand.spot(slot, b.hi);
      const p0 = sp0 ? room.at(sp0) : [0, 0, 0], p1 = sp1 ? room.at(sp1) : [0, 0, 0];
      return apart(p0, p1) >= Math.min(220, room.state.w * 0.38);
    }
    return apart(seen(slot, 'key', 60), seen(slot, 'key', 62)) >= 24;
  };
  const wide = (/** @type {number} */ slot) => Math.min(124, room.state.w / WIDE * (its(slot)?.wide || 2.35));
  const touchCount = (/** @type {number} */ slot) => [...hands.values()].filter(x => x.slot === slot && (x.is === 'key' || x.is === 'string')).length;
  const syncUserTouch = (/** @type {number} */ slot) => { if (slot >= 0) stand.userTouch?.(slot, touchCount(slot) > 0); };
  /** close to what was touched, with that still under the finger, as near as may be @param {number} slot @param {StandTouchHit} q @param {TableVec2} xy */
  const go = (slot, q, xy) => {
    if (room.state.locked) return;
    o.kept(); const w = wide(slot), aside = (xy[0] / room.state.w - 0.5) * w;
    const kind = T.at(o.table(), slot)?.kind || '';
    if (q.is === 'pedal') stand.close(slot, 'pedals', 0, 36);
    else if (q.is === 'key' && ['marimba', 'pipe-organ'].includes(kind)) stand.goNear(slot);
    else if (q.is === 'key') stand.close(slot, 'keys', (q.z ?? q.x ?? 0) - aside, w);
    else stand.close(slot, 'strings', [q.x ?? 0, q.z ?? 0], w * 0.9);
  };
  /** what a finger means that comes down from far off, where a key is as thin as a straw: the nearest thing that plays @param {TableVec2} xy @param {boolean} isTouch */
  const meant = (xy, isTouch) => {
    const hit = under(xy); if (hit && hit.q.is !== 'wood') return hit; if (!isTouch || o.hasGrip?.(xy)) return hit;
    for (let r = 4; r < 28; r += 4) for (let i = 0; i < 12; ++i) { const n = under([xy[0] + r * Math.cos(i * Math.PI / 6), xy[1] - r * Math.sin(i * Math.PI / 6)]); if (n && (n.q.is === 'key' || n.q.is === 'pedal') && !near(n.t.slot, n.q.is)) return n; }
    return hit;
  };

  // ---------------------------------------------------------------- what a finger does
  const rest = (/** @type {PianoGesture} */ g) => { if (g.rests || !g.on || typeof g.on.key !== 'number') return; g.rests = true; touch('finger', { slot: g.slot, key: g.on.key, along: Math.round(g.on.along ?? 0), press: 60 }); o.says(g.at, msg('tabletop-finger-on', { note: M.noteName(g.on.key) })); };
  const lift = (/** @type {PianoGesture} */ g) => { if (g.rests && g.on && typeof g.on.key === 'number') touch('finger', { slot: g.slot, key: g.on.key, along: Math.round(g.on.along ?? 0), press: 0 }); g.rests = false; };
  const pluck = (/** @type {PianoGesture} */ g, /** @type {{ key?: number | string, along?: number }} */ q, /** @type {number} */ how) => { if (typeof q.key === 'number') touch('pluck', { slot: g.slot, key: q.key, along: Math.round(q.along ?? 0), how }); };
  const paper = root.S88PianoRoll.make(o);
  /** @param {PianoGesture} g @returns {g is PianoGesture & PianoRollGesture} */
  const isRoll = g => g.is === 'roll';
  const drop = (/** @type {PianoGesture} */ g) => { clearTimeout(g.wait); if (isRoll(g)) paper.free(g); lift(g); if (g.is === 'key' && typeof g.key === 'number') o.press(g.key, false, g.slot); if (g.pedal) { back(g.pedal); g.pedal = null; } };
  /** another instrument has the keys (a trombone beside the piano): then its notes are shown. A machine that has been chosen leaves the piano its own */
  const another = () => { const s = o.table(), t = s && T.at(s, s.chosen), k = t && T.kind(t.kind); return !!(t && k?.near && k.dials.some(d => d.id === 'LOUD') && !stand.look(t.kind)?.works); };
  const ears = (/** @type {number} */ slot) => { o.quietClose?.(); if (o.takes) o.takes(slot); else if (o.table()?.chosen !== slot) run('room.choose', { slot }); };
  /** a pedal goes down; what is done when it is let go is in up() @param {number} slot @param {string} key @param {string} id @returns {PianoPedalHold} */
  const down = (slot, key, id) => { const t = T.at(o.table(), slot), was = !!t && T.value(t, key) > 50; if (!was) run('room.set', { slot, key, value: 100 }, id); return { slot, key, id, was, t0: performance.now() }; };
  const up = (/** @type {PianoPedalHold | null | undefined} */ d) => { if (d && (d.was || performance.now() - d.t0 > 350)) run('room.set', { slot: d.slot, key: d.key, value: 0 }, d.id); };
  /** what was not meant for a pedal leaves it as it was @param {PianoPedalHold} d */
  const back = d => { if (!d.was) run('room.set', { slot: d.slot, key: d.key, value: 0 }, d.id); };
  const lidTo = (/** @type {PianoGesture} */ g, /** @type {number} */ n) => { const value = LIDS[T.clamp(n, 0, 3)] ?? 0; if (value !== g.now) { g.now = value; run('room.set', { slot: g.slot, key: 'LID', value }, g.id); } o.says(g.at, T.shown(T.dial(T.kind('piano'), 'LID'), value)); };
  const shut = () => { for (const [k, slot] of open) o.press(k, false, slot); open.clear(); };
  return {
    /** @returns {boolean} the finger is on a piano, and this has it */
    begin(ev, xy, others) {
      if (ev.button || ev.altKey || others) return false; const hit = meant(xy, ev.pointerType === 'touch'), all = [...hands.values()]; if (!hit && !all.length) return false;
      // Two keys are a chord at every distance. A second finger off the keys can navigate.
      const a = all.length === 1 && all[0];
      if (a && !room.state.locked && (a.is === 'pan' ||
          (a.far && !a.moved && performance.now() - a.t0 < 260 && hit?.q.is !== 'key' && hit?.q.is !== 'pedal'))) {
        drop(a); a.is = 'pinch'; syncUserTouch(a.slot);
        /** @type {PianoGesture} */
        const g = { is: 'pinch', slot: a.slot, from: xy, at: xy, t0: 0, id: a.id, q: a.q };
        hands.set(ev.pointerId, g); pinch = [a, g]; o.hush(); return true;
      }
      if (win && winSlot >= 0 && xy[1] < win) { /** @type {PianoGesture} */ const g = { is: 'pan', slot: winSlot, from: xy, at: xy, last: xy, looks: true, t0: performance.now(), id: 'pn' + (++count), q: { is: 'pan' } }; hands.set(ev.pointerId, g); ev.preventDefault(); return true; }
      if (!hit) return false; const { t, q } = hit, what = q.is === 'lies' || q.is === 'tray' ? 'string' : q.is, plays = q.is === 'key' || q.is === 'string' || q.is === 'pedal', far = plays && !near(t.slot, what);
      if (q.is === 'wood' && !near(t.slot, 'key') && !near(t.slot, 'string')) return false; // (from far off, the case is what it is moved by)
      /** @type {PianoGesture} */
      const g = { ...q, slot: t.slot, from: xy, at: xy, last: xy, far, mine: !o.mine || o.mine(t.slot), q, t0: performance.now(), id: 'pn' + (++count) }; hands.set(ev.pointerId, g); ev.preventDefault(); if (q.is === 'wood') { g.is = 'pan'; return true; }
      if (plays && q.is !== 'pedal') ears(t.slot); // (a foot on the pedal leaves the keys to whoever has them)
      if (g.is === 'roll' && [...hands.values()].some(x => x !== g && x.is === 'roll' && x.slot === g.slot)) g.is = 'rests'; // (one finger has the paper, and not two)
      else if (isRoll(g)) { g.at0 = q.at ?? 0; paper.begin(g, xy); } else if (g.is === 'key' && silent && !q.vel && typeof g.key === 'number') { g.is = 'rests'; const was = open.has(g.key); o.press(g.key, !was, t.slot, SLOWLY); if (was) open.delete(g.key); else open.set(g.key, t.slot); o.says(xy, msg(was ? 'tabletop-key-up' : 'tabletop-key-open', { note: M.noteName(g.key) })); }
      else if (g.is === 'key' && typeof g.key === 'number') { g.vel = q.vel ?? Math.round(52 + 62 * (q.how ?? 0.6)); o.press(g.key, true, t.slot, g.vel); o.says(xy, M.noteName(g.key)); syncUserTouch(t.slot); }
      else if (g.is === 'string') { g.on = q; syncUserTouch(t.slot); if (far) { pluck(g, q, 62); g.done = true; } else g.wait = setTimeout(() => rest(g), RESTS); }
      else if (g.is === 'pedal' && typeof g.key === 'string') { g.pedal = down(t.slot, g.key, g.id); o.says(xy, T.dial(T.kind(t.kind), g.key).name); }
      else if (g.is === 'lid') { g.start = LIDS.reduce((b, v, i) => (Math.abs(v - T.value(t, 'LID')) < Math.abs((LIDS[b] ?? 0) - T.value(t, 'LID')) ? i : b), 0); g.now = LIDS[g.start] ?? 0; }
      else room.held(true);
      // From afar, the first press on a key/string/pedal sounds immediately and brings the playing area near (never opens options).
      if (far && plays) g.wait = setTimeout(() => { if (!g.moved && g.is !== 'pinch') { g.went = true; go(g.slot, g.q, g.from); } }, 180);
      return true;
    },
    has: id => hands.has(id), /** whether one is close to a piano */ close: () => pianos().some(t => near(t.slot, 'key') || near(t.slot, 'string') || near(t.slot, 'pedal')),
    /** what a mouse is over, for its arrow */ over: xy => { const hit = under(xy); return hit && hit.q.is !== 'wood' ? hit.q.is : ''; },
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; const was = g.at; g.at = xy; const far = apart(xy, g.from);
      if (room.state.locked && (g.is === 'pinch' || g.is === 'pan')) return true;
      if (g.is === 'pinch') { if (!pinch) return true; const [a, b] = pinch, other = g === a ? b : a, mid = (/** @type {TableVec2} */ p) => /** @type {TableVec2} */ ([(p[0] + other.at[0]) / 2, (p[1] + other.at[1]) / 2]), m = mid(xy); let w = Math.atan2(xy[1] - other.at[1], xy[0] - other.at[0]) - Math.atan2(was[1] - other.at[1], was[0] - other.at[0]); w -= Math.round(w / 6.2832) * 6.2832; room.pan(mid(was), m); room.pinch(m[0], m[1], Math.max(12, apart(xy, other.at)) / Math.max(12, apart(was, other.at)), apart(was, other.at) > 60 ? w : 0); return true; }
      if (g.is === 'pan') { const lastPos = g.last || g.from; if (!g.moved) { if (far < FAR) return true; g.moved = true; g.flat = g.looks || Math.abs(xy[0] - g.from[0]) > Math.abs(xy[1] - g.from[1]) * 1.3; } const to = /** @type {TableVec2} */ (g.flat ? [xy[0], lastPos[1]] : xy); room.pan(lastPos, to); g.last = to; return true; }
      if (isRoll(g)) { paper.move(g, xy, far); return true; }
      if (g.went) return true; // (the picture went under the finger, and not the finger over the picture)
      if (g.is === 'lid') { if (far > FAR) g.moved = true; if (g.moved) lidTo(g, (g.start ?? 0) + Math.round((g.from[1] - xy[1]) / 56)); return true; }
      if (g.is === 'key' && typeof g.key === 'number') { if (far > FAR) g.moved = true; // (each key, bar, string, hole, valve or slide position on the way)
        const steps = T.clamp(Math.ceil(apart(was, xy) / 5), 1, 64), from = g.key;
        for (let i = 1; i <= steps; ++i) { const q = stand.touch(g.slot, was[0] + (xy[0] - was[0]) * i / steps, was[1] + (xy[1] - was[1]) * i / steps); if (!q || q.is !== 'key' || typeof q.key !== 'number' || q.key === g.key || (q.mode === 'key' && (q.deep ?? 0) < ROLLS)) continue; const last = g.key; if (last === from) o.press(last, false, g.slot); else setTimeout(() => o.press(last, false, g.slot), 50); g.key = q.key; g.vel = q.vel ?? Math.round(52 + 62 * (q.how ?? 0.6)); o.press(g.key, true, g.slot, g.vel); }
        if (g.key !== from) o.says(xy, M.noteName(g.key)); return true; }
      if (g.is === 'string' && g.on && typeof g.on.key === 'number') {
        const q = stand.touch(g.slot, xy[0], xy[1], 'strings'), from = g.trail || was; if (!q || typeof q.key !== 'number') { g.trail = from; return true; } g.trail = null; // (over a gap: what is crossed there is plucked on the other side)
        if (g.rests) { if (q.key !== g.on.key) lift(g); g.rests = true; g.on = q; touch('finger', { slot: g.slot, key: q.key, along: Math.round(q.along ?? 0), press: 60 }); o.says(xy, msg('tabletop-finger-on', { note: M.noteName(q.key) })); return true; }
        if (far > FAR && far < ALONG && !g.moved && !g.far && q.key === g.on.key) { clearTimeout(g.wait); g.wait = setTimeout(() => rest(g), RESTS); return true; } // (along the string, or across it? A finger that goes far on one string rests on it)
        if (far > FAR && !g.moved) { g.moved = true; clearTimeout(g.wait); if (q.key === g.on.key && !g.far) { rest(g); return true; } if (!g.done) { g.done = true; pluck(g, g.on, 62); } }
        if (g.moved && (q.key !== g.on.key || far > FAR)) { // (each string on the way, as fast as it is passed)
          /** @type {Array<{ key: number, along: number }>} */
          const passed = [];
          const steps = Math.min(48, Math.ceil(apart(from, xy) / 3));
          /** @type {{ key: number, along: number }} */
          let last = { key: g.on.key, along: g.on.along ?? 0 };
          for (let i = 1; i <= steps; ++i) {
            const p = stand.touch(g.slot, from[0] + (xy[0] - from[0]) * i / steps, from[1] + (xy[1] - from[1]) * i / steps, 'strings'); if (!p || typeof p.key !== 'number' || p.key === last.key) continue;
            const way = Math.sign(p.key - last.key), same = (p.key < 41) === (last.key < 41); // (the bass lies over the others: from one to the other nothing is between)
            for (let k = same ? last.key + way : p.key; k !== p.key; k += way) passed.push({ key: k, along: p.along ?? 0 }); passed.push({ key: p.key, along: p.along ?? 0 }); last = { key: p.key, along: p.along ?? 0 };
          }
          if (passed.length) { const now = performance.now(), how = T.clamp(Math.round(34 + 900 * passed.length / Math.max(12, now - (g.when || now - 60))), 25, 95); g.when = now; for (const p of passed) pluck(g, p, how); g.on = last; o.says(xy, M.noteName(last.key)); }
        }
        return true;
      }
      if (g.is === 'pedal' || g.is === 'rests' || (far < FAR && !g.moved)) return true; g.moved = true; P.dragging = true; const p = place(g, xy), t = T.at(o.table(), g.slot);
      if (g.is === 'tray' && g.what) {
        if (!p) { const lk = Object.hasOwn(LAY_KEY, g.what) ? LAY_KEY[g.what] : ''; o.says(xy, lk ? msg(lk) : g.what); return true; }
        if (run('room.lay', { slot: g.slot, what: g.what, ...p }, g.id) === false) { hands.delete(ev.pointerId); return true; }
        const cur = T.at(o.table(), g.slot);
        g.is = 'lies'; g.one = (cur?.lies.length ?? 1) - 1; g.on = p; picked = g.one; o.says(xy, words(g.what, p.key)); return true;
      }
      const it = t && g.one != null ? t.lies[g.one] : undefined; if (!it || g.one == null) return true; g.off = !p; o.says(xy, p ? words(it[0], p.key) : msg('tabletop-lift'));
      if (p && (!g.on || g.on.key !== p.key || Math.abs((g.on.along ?? 0) - p.along) > 0.4)) { g.on = p; picked = g.one; run('room.carry', { slot: g.slot, one: g.one, ...p }, g.id); }
      return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); const tapped = ev.type === 'pointerup' && !g.moved, foot = g.pedal, lay = g.rests; if (ev.type === 'pointerup') g.pedal = null; drop(g); syncUserTouch(g.slot); if (isRoll(g)) paper.end(g, ev.type === 'pointerup');
      if (g.is === 'pinch') { pinch = null; for (const [id, x] of hands) if (x.is === 'pinch') { x.is = 'pan'; x.moved = true; x.flat = false; x.last = x.at; void id; } return true; }
      if (g.is === 'string' && tapped && !g.done && !lay && g.on) pluck(g, g.on, 62); // (one that did not come to rest has plucked, however long a slow picture made it seem)
      if (g.looks && tapped) { const k = look(), slotThing = T.at(o.table(), g.slot); if (k?.keyAt && k.works && k.STRINGS?.length && k.place && slotThing) { const keyAt = k.keyAt, a = seen(g.slot, 'key', 62), b = seen(g.slot, 'key', 64), z = keyAt(62) + (Math.abs(b[0] - a[0]) > 1e-3 ? (g.from[0] - a[0]) / (b[0] - a[0]) : 0) * (keyAt(64) - keyAt(62)), q = k.works(id => T.value(slotThing, id), z); if (q) { o.kept(); const n = k.STRINGS.reduce((pa, pb) => (Math.abs(keyAt(pb.k) - z) < Math.abs(keyAt(pa.k) - z) ? pb : pa)).k, to = k.place(n, 0.35); stand.close(g.slot, 'strings', [to[0], to[2]], wide(g.slot) * 0.9); } } return true; } // (a tap on that look goes there)
      if (g.is === 'pedal' && ev.type === 'pointerup') up(foot);
      if (g.is === 'lid' && tapped) { const start = g.start ?? 0; lidTo(g, start === 2 ? 0 : start === 3 ? 2 : start + 1); }
      // From far off, a press on what is played sounds and brings it near — never opens the options ring.
      if (g.far && tapped && !g.went && (g.is === 'key' || g.is === 'string' || g.is === 'pedal')) go(g.slot, g.q, g.from);
      if (g.is === 'lies' && g.off && ev.type === 'pointerup') run('room.lift', { slot: g.slot, one: g.one }, g.id);
      if ((g.is === 'tray' || g.is === 'lies') && tapped) { if (g.is === 'lies' && g.one != null) picked = g.one; const lie = g.is === 'lies' && g.one != null ? T.at(o.table(), g.slot)?.lies[g.one] : undefined; const tipKey = g.what && Object.hasOwn(LAY_TIP, g.what) ? LAY_TIP[g.what] : ''; o.says(g.at, lie ? words(lie[0], lie[1]) : (tipKey ? msg(tipKey) : '')); o.linger(); if (!g.mine && o.chosen) o.chosen(g.slot); else o.choose('g' + g.slot); }
      else if (g.is === 'lid') o.linger(); else if (!hands.size) o.hush();
      if (!hands.size) { P.dragging = false; room.held(false); o.paint(); } return true;
    },

    ruin: paper.ruin, retell: paper.retell, /** a player's own: its paper, how worn it is, and mending */ sets: paper.sets,
    /** close to the keys on a telephone, open the cutaway works window over the board and cull off-screen keys */
    follow() {
      const t = pianos().find(x => stand.look(x.kind)?.works);
      if (!t || another()) {
        clearCulled();
        if (win) { win = 0; winSlot = -1; setWindowTarget(-1); room.window(null); }
        return;
      }
      const k = look(t.slot);
      if (lastCulledSlot >= 0 && (lastCulledSlot !== t.slot || lastCulledLook !== k)) clearCulled();
      if (!T.kind(t.kind).lays || !k || k.LOW == null || k.KEYS == null || !k.isBlack || !k.keyAt) {
        clearCulled();
        win = 0; winSlot = -1; setWindowTarget(-1); room.window(null); return;
      }
      const W = room.state.w, H = room.state.h;
      const narrow = W < 700 || W / Math.max(1, H) < 0.95;
      const closeKeys = near(t.slot, 'key');
      if (!closeKeys) {
        clearCulled();
        if (win) { win = 0; winSlot = -1; setWindowTarget(-1); room.window(null); }
        return;
      }
      const cull = narrow && closeKeys;
      let lo = 0, minK = k.LOW + k.KEYS, maxK = k.LOW - 1;
      for (let n = k.LOW; n < k.LOW + k.KEYS; ++n) {
        if (!cull && lo) break;
        const p = seen(t.slot, 'key', n);
        if (!lo && !k.isBlack(n) && p[2] > 0.5 && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) lo = n;
        if (cull && p[2] > 0.5 && p[0] >= -40 && p[0] <= W + 40 && p[1] >= -40 && p[1] <= H + 40) {
          if (n < minK) minK = n;
          if (n > maxK) maxK = n;
        }
      }
      if (cull && minK <= maxK) {
        setVisibleKeys(k, t.slot, [Math.max(k.LOW, minK - 2), Math.min(k.LOW + k.KEYS - 1, maxK + 2)]);
        lastCulledSlot = t.slot;
        lastCulledLook = k;
      } else {
        clearCulled();
      }
      const c = k.keyAt(62), a = seen(t.slot, 'key', 62), b = seen(t.slot, 'key', 64), px = (b[0] - a[0]) / (k.keyAt(64) - c), boardPt = stand.spot(t.slot, [-117, 78, k.keyAt(62)]), hammersPt = stand.spot(t.slot, [-81, 88, k.keyAt(62)]);
      /** @type {TableVec3} */
      const board = boardPt ? room.at(boardPt) : [0, 0, 0];
      /** @type {TableVec3} */
      const hammers = hammersPt ? room.at(hammersPt) : [0, 0, 0];
      const dark = board[1] - 16;
      winSlot = t.slot;
      setWindowTarget(winSlot);
      win = lo && closeKeys && !(hammers[2] > 0.5 && hammers[1] > 40) && dark > 90 && stand.works(t.slot, c + (W / 2 - a[0]) / px, W / px, [0, 0, W, dark]) ? dark : 0;
      if (!win) { setWindowTarget(-1); room.window(null); }
    },
    /** all fingers off */ off() {
      clearCulled();
      shut(); silent = false; for (const g of hands.values()) drop(g); hands.clear(); pinch = null;
    },
    /** what lies on the strings of a piano, for its panel: each by name, and the one in hand with where it is */
    set(t, { btn, set, byDrag }) {
      const list = t.lies, one = Math.min(picked, list.length - 1), it = list[one], k = T.kind(t.kind), lays = k.lays || [];
      const lay = (/** @type {HTMLElement} */ at) => P.menu(at, lays.map(what => { const lk = Object.hasOwn(LAY_KEY, what) ? LAY_KEY[what] : ''; return { label: lk ? msg(lk) : what, go: () => { const free = [60, 48, 55, 67, 63, 52, 72, 43, 58, 75, 40, 70].find(n => !list.some(q => Math.abs(q[1] - n) < 2)) ?? 60; picked = list.length; run('room.lay', { slot: t.slot, what, key: free, along: 34 }); } }; }), { label: msg('tabletop-lay') });
      const e = set(msg('tabletop-on-strings'), ...list.map((q, i) => btn(words(q[0], q[1]), null, () => { picked = i; o.paint(); }, { on: i === one, k: 'lies' + i })),
        btn(msg('tabletop-lay'), 'plus', lay, { menu: true, k: 'lay', off: list.length >= T.LAID }),
        it ? byDrag(msg('tabletop-lies-string'), it[1], ...T.KEYS, v => M.noteName(Math.round(v)), (key, g) => run('room.carry', { slot: t.slot, one, key }, g), { def: 60 }) : null,
        it ? byDrag(msg('tabletop-lies-along'), it[2], ...T.LAY, v => root.S88Units.percent(v), (along, g) => run('room.carry', { slot: t.slot, one, along }, g), { def: 34, about: msg('tabletop-lies-along-tip') }) : null,
        it ? btn(msg('tabletop-lift'), 'bin', () => run('room.lift', { slot: t.slot, one }), { k: 'lift' }) : null,
        list.length > 1 ? btn(msg('tabletop-lift-all'), null, () => run('room.lift', { slot: t.slot }), { k: 'liftAll' }) : null);
      e.classList.add('tb-lies'); return [e, ...paper.sets(t, { btn, set })];
    },
  };
}
root.S88TablePiano = { make };
})(window);
