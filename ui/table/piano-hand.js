// A hand at a piano on THE TABLE (ui/table/things/piano): its keys and pedals played, its strings touched, its lid opened, and things
// carried onto the strings. What is under a finger is the look's to say (stand.touch). Several fingers play at once, so this has its
// own list of them, and ui/table/page.js asks here first. Any other thing with keys, strings or bars (its look has `touch`: the clavinet,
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
(function (root) {
'use strict';
const ROLLS = 0.28; // cm: a finger that only rolls over a key's edge stays on the key it is on
const RESTS = 170, FAR = 7, ALONG = 44, WIDE = 43, PEDALS = ['SOFT', 'SOSTENUTO', 'PEDAL'], LIDS = [0, 33.3, 66.7, 100], SLOWLY = 3; // ms before a still finger is a resting one; px that are no longer still; px that a white key is wide, close by
/** @param {any} o */
function make(o) {
  const { S88: M, S88C: C, S88Tabletop: T, S88Plain: P } = root, msg = root.S88L10n.t, { h } = P, hands = new Map(), { run, stand, room } = o; let count = 0, picked = 0, pinch = null, bar = null, win = 0; const open = new Map(); let silent = false; // (the keys that were put down without a sound, and whose they are)
  const pianos = () => (o.table()?.things || []).filter(t => stand.look(t.kind)?.touch), look = (slot = bar?.slot) => stand.look(T.at(o.table(), slot)?.kind || 'piano'); // (the thing's own: a clavinet's keys are not where a grand's are)
  /** the piano under a point, and what of it: { t, q } */
  const under = xy => { for (const t of pianos()) { const q = stand.touch(t.slot, xy[0], xy[1]); if (q) return { t, q }; } return null; };
  const words = (what, key) => msg('tabletop-lying', { what: msg('tabletop-lays-' + what), note: M.noteName(key) });
  const touch = (name, args) => { if (C.when('tabletop.' + name, args)) C.exec('tabletop.' + name, args); };
  /** a place on the strings under a finger, kept to where things may lie; null off them */
  const place = (g, xy) => { const q = stand.touch(g.slot, xy[0], xy[1], 'strings'); return q && { key: T.clamp(q.key, ...T.KEYS), along: Math.round(T.clamp(q.along, ...T.LAY) * 10) / 10 }; };

  // ---------------------------------------------------------------- near and far
  const its = slot => stand.look(T.at(o.table(), slot)?.kind) || look(slot), seen = (slot, ...a) => room.at(stand.spot(slot, its(slot).spot(...a))), apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** whether a part is close enough to be played with a finger */
  const near = (slot, what) => (!its(slot).spot || !its(slot).close ? true : what === 'pedal' ? apart(seen(slot, 'pedal', 'SOFT'), seen(slot, 'pedal', 'SOSTENUTO')) >= 40 : what === 'key' ? apart(seen(slot, 'key', 60), seen(slot, 'key', 62)) >= 24 : apart(seen(slot, 'string', 60), seen(slot, 'string', 61)) >= 12);
  const wide = slot => Math.min(124, room.state.w / WIDE * (its(slot).wide || 2.35));
  /** close to what was touched, with that still under the finger, as near as may be */
  const go = (slot, q, xy) => {
    o.kept(); const w = wide(slot), aside = (xy[0] / room.state.w - 0.5) * w;
    if (q.is === 'pedal') stand.close(slot, 'pedals', 0, 36); else if (q.is === 'key') stand.close(slot, 'keys', q.z - aside, w); else stand.close(slot, 'strings', [q.x, q.z], w * 0.9);
  };
  /** what a finger means that comes down from far off, where a key is as thin as a straw: the nearest thing that plays */
  const meant = (xy, touch) => {
    const hit = under(xy); if (hit && hit.q.is !== 'wood') return hit; if (!touch) return hit;
    for (let r = 4; r < 28; r += 4) for (let i = 0; i < 12; ++i) { const n = under([xy[0] + r * Math.cos(i * Math.PI / 6), xy[1] - r * Math.sin(i * Math.PI / 6)]); if (n && (n.q.is === 'key' || n.q.is === 'pedal') && !near(n.t.slot, n.q.is)) return n; }
    return hit;
  };

  // ---------------------------------------------------------------- what a finger does
  const rest = g => { if (g.rests || !g.on) return; g.rests = true; touch('finger', { slot: g.slot, key: g.on.key, along: Math.round(g.on.along), press: 60 }); o.says(g.at, msg('tabletop-finger-on', { note: M.noteName(g.on.key) })); };
  const lift = g => { if (g.rests) touch('finger', { slot: g.slot, key: g.on.key, along: Math.round(g.on.along), press: 0 }); g.rests = false; };
  const pluck = (g, q, how) => touch('pluck', { slot: g.slot, key: q.key, along: Math.round(q.along), how });
  const paper = root.S88PianoRoll.make(o), drop = g => { clearTimeout(g.wait); if (g.is === 'roll') paper.free(g); lift(g); if (g.is === 'key') o.press(g.key, false); if (g.pedal) { back(g.pedal); g.pedal = null; } };
  /** another instrument has the keys (a trombone beside the piano): then its notes are shown. A machine that has been chosen leaves the piano its own */
  const another = () => { const s = o.table(), t = s && T.at(s, s.chosen), k = t && T.kind(t.kind); return !!(k?.near && k.dials.some(d => d.id === 'LOUD') && !stand.look(t.kind).works); };
  const ears = slot => { if (o.table().chosen !== slot) run('tabletop.choose', { slot }); };
  /** a pedal goes down; what is done when it is let go is in up() */
  const down = (slot, key, id) => { const was = T.value(T.at(o.table(), slot), key) > 50; if (!was) run('tabletop.set', { slot, key, value: 100 }, id); return { slot, key, id, was, t0: performance.now() }; };
  const up = d => { if (d.was || performance.now() - d.t0 > 350) run('tabletop.set', { slot: d.slot, key: d.key, value: 0 }, d.id); };
  /** what was not meant for a pedal leaves it as it was */
  const back = d => { if (!d.was) run('tabletop.set', { slot: d.slot, key: d.key, value: 0 }, d.id); };
  const lidTo = (g, n) => { const value = LIDS[T.clamp(n, 0, 3)]; if (value !== g.now) { g.now = value; run('tabletop.set', { slot: g.slot, key: 'LID', value }, g.id); } o.says(g.at, T.shown(T.dial(T.kind('piano'), 'LID'), value)); };
  const shut = () => { for (const k of open.keys()) o.press(k, false); open.clear(); };
  return {
    /** @returns {boolean} the finger is on a piano, and this has it */
    begin(ev, xy, others) {
      if (ev.button || ev.altKey || others) return false; const hit = meant(xy, ev.pointerType === 'touch'), all = [...hands.values()]; if (!hit && !all.length) return false;
      // (a second finger: a chord close by; but on the case, or from far off, the two of them pinch)
      if (all.length === 1) { const a = all[0], young = performance.now() - a.t0 < 260 && !a.moved; if (a.is === 'pan' || (a.far && young) || (a.is === 'string' && young && !near(a.slot, 'string') && !(hit && hit.q.is === 'key'))) { drop(a); a.is = 'pinch'; const g = { is: 'pinch', slot: a.slot, from: xy, at: xy, t0: 0, id: a.id }; hands.set(ev.pointerId, g); pinch = [a, g]; o.hush(); return true; } }
      if (win && xy[1] < win) { const g = { is: 'pan', slot: bar.slot, from: xy, at: xy, last: xy, looks: true, t0: performance.now(), id: 'pn' + (++count) }; hands.set(ev.pointerId, g); ev.preventDefault(); return true; }
      if (!hit) return false; const { t, q } = hit, what = q.is === 'lies' || q.is === 'tray' ? 'string' : q.is, plays = q.is === 'key' || q.is === 'string' || q.is === 'pedal', far = plays && !near(t.slot, what);
      if (q.is === 'wood' && !near(t.slot, 'key') && !near(t.slot, 'string')) return false; // (from far off, the case is what it is moved by)
      const g = { ...q, slot: t.slot, from: xy, at: xy, last: xy, far, q, t0: performance.now(), id: 'pn' + (++count) }; hands.set(ev.pointerId, g); ev.preventDefault(); if (q.is === 'wood') { g.is = 'pan'; return true; }
      if (plays && q.is !== 'pedal') ears(t.slot); // (a foot on the pedal leaves the keys to whoever has them)
      if (g.is === 'roll' && [...hands.values()].some(x => x !== g && x.is === 'roll' && x.slot === g.slot)) g.is = 'rests'; // (one finger has the paper, and not two)
      else if (g.is === 'roll') { g.at0 = q.at; paper.begin(g, xy); } else if (g.is === 'key' && silent && !q.vel) { g.is = 'rests'; const was = open.has(g.key); o.press(g.key, !was, null, SLOWLY); if (was) open.delete(g.key); else open.set(g.key, t.slot); o.says(xy, msg(was ? 'tabletop-key-up' : 'tabletop-key-open', { note: M.noteName(g.key) })); }
      else if (g.is === 'key') { g.vel = q.vel ?? Math.round(52 + 62 * (q.how ?? 0.6)); o.press(g.key, true, null, g.vel); o.says(xy, M.noteName(g.key)); }
      else if (g.is === 'string') { g.on = q; if (far) { pluck(g, q, 62); g.done = true; } else g.wait = setTimeout(() => rest(g), RESTS); }
      else if (g.is === 'pedal') { g.pedal = down(t.slot, g.key, g.id); o.says(xy, T.dial(T.kind(t.kind), g.key).name); }
      else if (g.is === 'lid') { g.start = LIDS.reduce((b, v, i) => (Math.abs(v - T.value(t, 'LID')) < Math.abs(LIDS[b] - T.value(t, 'LID')) ? i : b), 0); g.now = LIDS[g.start]; }
      else room.held(true);
      if (far) g.wait = setTimeout(() => { if (!g.moved && g.is !== 'pinch') { g.went = true; go(g.slot, g.q, g.from); } }, 200);
      return true;
    },
    has: id => hands.has(id), /** whether one is close to a piano */ close: () => !!bar && !!T.at(o.table(), bar.slot) && (near(bar.slot, 'key') || near(bar.slot, 'string') || near(bar.slot, 'pedal')),
    /** what a mouse is over, for its arrow */ over: xy => { const hit = under(xy); return hit && hit.q.is !== 'wood' ? hit.q.is : ''; },
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; const was = g.at; g.at = xy; const far = apart(xy, g.from);
      if (g.is === 'pinch') { if (!pinch) return true; const [a, b] = pinch, other = g === a ? b : a, mid = p => [(p[0] + other.at[0]) / 2, (p[1] + other.at[1]) / 2], m = mid(xy); room.pan(mid(was), m); room.pinch(m[0], m[1], Math.max(12, apart(xy, other.at)) / Math.max(12, apart(was, other.at)), 0); return true; }
      if (g.is === 'pan') { if (!g.moved) { if (far < FAR) return true; g.moved = true; g.flat = g.looks || Math.abs(xy[0] - g.from[0]) > Math.abs(xy[1] - g.from[1]) * 1.3; } const to = g.flat ? [xy[0], g.last[1]] : xy; room.pan(g.last, to); g.last = to; return true; }
      if (g.is === 'roll') { paper.move(g, xy, far); return true; }
      if (g.went) return true; // (the picture went under the finger, and not the finger over the picture)
      if (g.is === 'lid') { if (far > FAR) g.moved = true; if (g.moved) lidTo(g, g.start + Math.round((g.from[1] - xy[1]) / 56)); return true; }
      if (g.is === 'key') { if (far > FAR) g.moved = true; // (each key on the way, however fast the finger went: those it only passed are let go a moment after)
        const steps = T.clamp(Math.ceil(apart(was, xy) / 5), 1, 64), from = g.key;
        for (let i = 1; i <= steps; ++i) { const q = stand.touch(g.slot, was[0] + (xy[0] - was[0]) * i / steps, was[1] + (xy[1] - was[1]) * i / steps); if (!q || q.is !== 'key' || q.key === g.key || q.deep < ROLLS) continue; const last = g.key; if (last === from) o.press(last, false); else setTimeout(() => { if (![...hands.values()].some(x => x.is === 'key' && x.key === last)) o.press(last, false); }, 50); g.key = q.key; o.press(g.key, true, null, g.vel); }
        if (g.key !== from) o.says(xy, M.noteName(g.key)); return true; }
      if (g.is === 'string') {
        const q = stand.touch(g.slot, xy[0], xy[1], 'strings'), from = g.trail || was; if (!q) { g.trail = from; return true; } g.trail = null; // (over a gap: what is crossed there is plucked on the other side)
        if (g.rests) { if (q.key !== g.on.key) lift(g); g.rests = true; g.on = q; touch('finger', { slot: g.slot, key: q.key, along: Math.round(q.along), press: 60 }); o.says(xy, msg('tabletop-finger-on', { note: M.noteName(q.key) })); return true; }
        if (far > FAR && far < ALONG && !g.moved && !g.far && q.key === g.on.key) { clearTimeout(g.wait); g.wait = setTimeout(() => rest(g), RESTS); return true; } // (along the string, or across it? A finger that goes far on one string rests on it)
        if (far > FAR && !g.moved) { g.moved = true; clearTimeout(g.wait); if (q.key === g.on.key && !g.far) { rest(g); return true; } if (!g.done) { g.done = true; pluck(g, g.on, 62); } }
        if (g.moved && (q.key !== g.on.key || far > FAR)) { // (each string on the way, as fast as it is passed)
          const passed = [], steps = Math.min(48, Math.ceil(apart(from, xy) / 3)); let last = g.on;
          for (let i = 1; i <= steps; ++i) {
            const p = stand.touch(g.slot, from[0] + (xy[0] - from[0]) * i / steps, from[1] + (xy[1] - from[1]) * i / steps, 'strings'); if (!p || p.key === last.key) continue;
            const way = Math.sign(p.key - last.key), same = (p.key < 41) === (last.key < 41); // (the bass lies over the others: from one to the other nothing is between)
            for (let k = same ? last.key + way : p.key; k !== p.key; k += way) passed.push({ key: k, along: p.along }); passed.push(p); last = p;
          }
          if (passed.length) { const now = performance.now(), how = T.clamp(Math.round(34 + 900 * passed.length / Math.max(12, now - (g.when || now - 60))), 25, 95); g.when = now; for (const p of passed) pluck(g, p, how); g.on = last; o.says(xy, M.noteName(last.key)); }
        }
        return true;
      }
      if (g.is === 'pedal' || g.is === 'rests' || (far < FAR && !g.moved)) return true; g.moved = true; P.dragging = true; const p = place(g, xy), t = T.at(o.table(), g.slot);
      if (g.is === 'tray') {
        if (!p) { o.says(xy, msg('tabletop-lays-' + g.what)); return true; }
        if (run('tabletop.lay', { slot: g.slot, what: g.what, ...p }, g.id) === false) { hands.delete(ev.pointerId); return true; }
        g.is = 'lies'; g.one = T.at(o.table(), g.slot).lies.length - 1; g.on = p; picked = g.one; o.says(xy, words(g.what, p.key)); return true;
      }
      const it = t.lies[g.one]; if (!it) return true; g.off = !p; o.says(xy, p ? words(it[0], p.key) : msg('tabletop-lift'));
      if (p && (!g.on || g.on.key !== p.key || Math.abs(g.on.along - p.along) > 0.4)) { g.on = p; picked = g.one; run('tabletop.carry', { slot: g.slot, one: g.one, ...p }, g.id); }
      return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); const tapped = ev.type === 'pointerup' && !g.moved, foot = g.pedal, lay = g.rests; if (ev.type === 'pointerup') g.pedal = null; drop(g); if (g.is === 'roll') paper.end(g, ev.type === 'pointerup');
      if (g.is === 'pinch') { pinch = null; for (const [id, x] of hands) if (x.is === 'pinch') { x.is = 'pan'; x.moved = true; x.flat = false; x.last = x.at; void id; } return true; }
      if (g.is === 'string' && tapped && !g.done && !lay) pluck(g, g.on, 62); // (one that did not come to rest has plucked, however long a slow picture made it seem)
      if (g.looks && tapped) { const k = look(), a = seen(g.slot, 'key', 62), b = seen(g.slot, 'key', 64), z = k.keyAt(62) + (g.from[0] - a[0]) / (b[0] - a[0]) * (k.keyAt(64) - k.keyAt(62)), q = k.works(id => T.value(T.at(o.table(), g.slot), id), z); if (q) { o.kept(); const n = k.STRINGS.reduce((a, b) => (Math.abs(k.keyAt(b.k) - z) < Math.abs(k.keyAt(a.k) - z) ? b : a)).k, to = k.place(n, 0.35); stand.close(g.slot, 'strings', [to[0], to[2]], wide(g.slot) * 0.9); } return true; } // (a tap on that look goes there)
      if (g.is === 'pedal' && ev.type === 'pointerup') up(foot);
      if (g.is === 'lid' && tapped) lidTo(g, g.start === 2 ? 0 : g.start === 3 ? 2 : g.start + 1);
      if (g.far && tapped && !g.went) go(g.slot, g.q, g.from);
      if (g.is === 'lies' && g.off && ev.type === 'pointerup') run('tabletop.lift', { slot: g.slot, one: g.one }, g.id);
      if ((g.is === 'tray' || g.is === 'lies') && tapped) { if (g.is === 'lies') picked = g.one; o.says(g.at, g.is === 'lies' ? words(T.at(o.table(), g.slot).lies[g.one][0], T.at(o.table(), g.slot).lies[g.one][1]) : msg('tabletop-lays-' + g.what + '-tip')); o.linger(); o.choose('g' + g.slot); }
      else if (g.is === 'lid') o.linger(); else if (!hands.size) o.hush();
      if (!hands.size) { P.dragging = false; room.held(false); o.paint(); } return true;
    },

    ruin: paper.ruin, retell: paper.retell, /** a player's own: its paper, how worn it is, and mending */ sets: paper.sets,
    // ---------------------------------------------------------------- under the picture: the whole keyboard, small, with what is seen of it; and the pedals
    /** @returns {HTMLElement | null} */
    bar() {
      const t = pianos().find(x => stand.look(x.kind).works); if (!t || another()) { if (bar) { win = 0; room.window(null); } return (bar = null); } if (bar && bar.slot === t.slot) return bar.e;
      const k = look(), end = 61.1, at = z => (z + end) / (2 * end) * 100, keys = Array.from({ length: k.KEYS }, (_, i) => k.LOW + i);
      const pic = keys.filter(n => k.isBlack(n)).map(n => `<rect x="${at(k.keyAt(n) - 0.62).toFixed(2)}" width="1" height="62"/>`).join('') + keys.filter(n => !k.isBlack(n) && n > k.LOW).map(n => `<rect x="${at(k.keyAt(n) - 1.2).toFixed(2)}" width=".12" height="100" opacity=".5"/>`).join('');
      const glass = h('i'), strip = h('div', { class: 'tb-strip', role: 'slider', tabindex: 0, 'aria-label': msg('tabletop-keyboard'), title: msg('tabletop-keyboard-tip'), 'aria-valuemin': k.LOW, 'aria-valuemax': k.LOW + k.KEYS - 1, 'data-k': 'strip' }, h('b', { html: `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${pic}</svg>` }), glass);
      const to = z => { bar.z = T.clamp(z, -60, 60); stand.close(t.slot, 'keys', bar.z, wide(t.slot)); }; let from = null;
      strip.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); strip.setPointerCapture(ev.pointerId); from = strip.getBoundingClientRect(); if (!near(t.slot, 'key')) o.kept(); to(((ev.clientX - from.left) / from.width * 2 - 1) * end); });
      strip.addEventListener('pointermove', ev => { if (from) to(((ev.clientX - from.left) / from.width * 2 - 1) * end); }); for (const n of ['pointerup', 'pointercancel']) strip.addEventListener(n, () => { from = null; });
      strip.addEventListener('keydown', ev => { const by = { ArrowLeft: -8.2, ArrowRight: 8.2, PageDown: -32.9, PageUp: 32.9, Home: -200, End: 200 }[ev.key]; if (!by) return; ev.preventDefault(); ev.stopPropagation(); if (!near(t.slot, 'key')) o.kept(); to((bar.z ?? 0) + by); });
      const pedals = PEDALS.map(key => {
        const e = h('button', { type: 'button', class: 'tb-pedal', title: T.dial(T.kind(t.kind), key).hint, 'data-k': 'pedal' + key }, msg('tabletop-pedal-' + key.toLowerCase())); let d = null;
        e.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); e.setPointerCapture(ev.pointerId); ears(t.slot); d = down(t.slot, key, 'pn' + (++count)); }); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => { if (d) (n === 'pointerup' ? up : back)(d); d = null; });
        e.addEventListener('keydown', ev => { if ((ev.key !== 'Enter' && ev.key !== ' ') || ev.repeat) return; ev.preventDefault(); ev.stopPropagation(); const v = T.value(T.at(o.table(), t.slot), key); run('tabletop.set', { slot: t.slot, key, value: v > 50 ? 0 : 100 }); });
        e.addEventListener('click', ev => { if (ev.detail === 0 && ev.pointerType === '') { const v = T.value(T.at(o.table(), t.slot), key); run('tabletop.set', { slot: t.slot, key, value: v > 50 ? 0 : 100 }); } }); return e; // (a screen reader's press)
      });
      const quiet = h('button', { type: 'button', class: 'tb-pedal tb-quiet', title: msg('tabletop-silent-tip'), 'aria-pressed': String(silent), 'data-k': 'silent', onclick: () => { silent = !silent; if (!silent) shut(); quiet.setAttribute('aria-pressed', String(silent)); } }, msg('tabletop-silent'));
      bar = { slot: t.slot, strip, glass, pedals, at, e: h('div', { class: 'tb-piano' }, strip, h('div', { class: 'tb-feet', role: 'group', 'aria-label': msg('tabletop-pedals') }, quiet, pedals)) }; return bar.e;
    },
    /** what is seen of the keyboard, and which pedals are down: each time the picture is drawn */
    follow() {
      if (!bar) return; const t = T.at(o.table(), bar.slot), k = look(); if (!t || !T.kind(t.kind).lays) { room.window(null); return; } let lo = 0, hi = 0;
      for (let n = k.LOW; n < k.LOW + k.KEYS; ++n) if (!k.isBlack(n)) { const p = seen(t.slot, 'key', n); if (p[2] > 0.5 && p[0] > 0 && p[0] < room.state.w && p[1] > 0 && p[1] < room.state.h) { lo ||= n; hi = n; } }
      // (close to the keys on a telephone, the board behind them is all there is over them: there one looks in at the hammers and the strings of the same keys, each over its own)
      const c = k.keyAt(62), W = room.state.w, a = seen(t.slot, 'key', 62), b = seen(t.slot, 'key', 64), px = (b[0] - a[0]) / (k.keyAt(64) - c), board = room.at(stand.spot(t.slot, [-117, 78, k.keyAt(62)])), hammers = room.at(stand.spot(t.slot, [-81, 88, k.keyAt(62)])), dark = board[1] - 16;
      win = lo && near(t.slot, 'key') && !(hammers[2] > 0.5 && hammers[1] > 40) && dark > 90 && stand.works(t.slot, c + (W / 2 - a[0]) / px, W / px, [0, 0, W, dark]) ? dark : 0; if (!win) room.window(null);
      const is = lo + '.' + hi + PEDALS.map(q => (T.value(t, q) > 50 ? 1 : 0)).join(''); if (is === bar.is) return; bar.is = is; const mid = Math.round((lo + hi) / 2) || 64; bar.glass.hidden = !lo;
      if (lo) { const a = bar.at(k.keyAt(lo) - 1.2), b = bar.at(k.keyAt(hi) + 1.2); bar.glass.style.left = a + '%'; bar.glass.style.width = b - a + '%'; bar.strip.setAttribute('aria-valuenow', String(mid)); bar.strip.setAttribute('aria-valuetext', lo === hi ? M.noteName(lo) : msg('tabletop-keys-from', { from: M.noteName(lo), to: M.noteName(hi) })); }
      PEDALS.forEach((q, i) => bar.pedals[i].setAttribute('aria-pressed', String(T.value(t, q) > 50)));
    },
    /** all fingers off */ off() { shut(); silent = false; for (const g of hands.values()) drop(g); hands.clear(); pinch = null; },
    /** what lies on the strings of a piano, for its panel: each by name, and the one in hand with where it is */
    set(t, { btn, set, byDrag }) {
      const list = t.lies, one = Math.min(picked, list.length - 1), it = list[one], k = T.kind(t.kind);
      const lay = at => P.menu(at, k.lays.map(what => ({ label: msg('tabletop-lays-' + what), go: () => { const free = [60, 48, 55, 67, 63, 52, 72, 43, 58, 75, 40, 70].find(n => !list.some(q => Math.abs(q[1] - n) < 2)) ?? 60; picked = list.length; run('tabletop.lay', { slot: t.slot, what, key: free, along: 34 }); } })), { label: msg('tabletop-lay') });
      const e = set(msg('tabletop-on-strings'), ...list.map((q, i) => btn(words(q[0], q[1]), null, () => { picked = i; o.paint(); }, { on: i === one, k: 'lies' + i })),
        btn(msg('tabletop-lay'), 'plus', lay, { menu: true, k: 'lay', off: list.length >= T.LAID }),
        it ? byDrag(msg('tabletop-lies-string'), it[1], ...T.KEYS, v => M.noteName(Math.round(v)), (key, g) => run('tabletop.carry', { slot: t.slot, one, key }, g), { def: 60 }) : null,
        it ? byDrag(msg('tabletop-lies-along'), it[2], ...T.LAY, v => root.S88Units.percent(v), (along, g) => run('tabletop.carry', { slot: t.slot, one, along }, g), { def: 34, about: msg('tabletop-lies-along-tip') }) : null,
        it ? btn(msg('tabletop-lift'), 'bin', () => run('tabletop.lift', { slot: t.slot, one }), { k: 'lift' }) : null,
        list.length > 1 ? btn(msg('tabletop-lift-all'), null, () => run('tabletop.lift', { slot: t.slot }), { k: 'liftAll' }) : null);
      e.classList.add('tb-lies'); return [e, ...paper.sets(t, { btn, set })];
    },
  };
}
root.S88TablePiano = { make };
})(window);
