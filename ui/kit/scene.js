// A DRAWING THAT IS A CONTROL (docs/CLONES.md): the middle of a monosynth's panel, where its circuit is drawn as something else and
// taken hold of there. What the drawing says it says with the unit's own values, so a knob, a lane, an undo or a script that
// moves one moves the drawing; and what is pulled in it are the same knobs, by the same command.
//   const S = S88Scene.make({ box: [x, y, w, h], art(V), grips: [...], live(V, seen, at) })
//     V('cutoff') is where a value stands, 0 to 1; V.raw('cutoff') what it is
//     a grip is { id, say, x, y: the values it moves across and up, at(V): [x, y], art(V): drawn about its middle, to(px, py, V): { name: 0..1 },
//       hit: how far round it a finger still finds it, press(V): { name: 0..1 } for a tap, always(V): what a pull or a key sets beside }
//     apart: two grips of a drawing that may meet ([id, id]) and how far from each other they stay, { of, by }: the one that is not in the hand steps aside
//       across, and its art(V, shift) is told by how much. pressed(V): whether a key is on
//   Every pull is held by ui/kit/hold.js: Escape or a second finger, and it is as if it had never been.
//     least: half of the smallest place a grip has; edge: how far from the border its middle stays (15, or LEAST where that is more: ui/kit/reach.js)
//   What can be pulled is drawn in the one blue (bead, tab), and what is pressed is a cream key: nothing else in a drawing is that blue.
//   Its value is over the finger while it is held, and in silence a pull plays a note, or nobody would hear what it does.
//     light: a display behind the drawing (ui/kit/display.js): { html, tick(box, track, V) -> each(seen, held), with a pause }
//     live: what moves by itself, from what the unit says of itself (the panel's eyes; null in silence); at, seconds
//   S.still(face)             the drawing as it stands, for the panel's body
//   S.tick(box, track, face)  under the hand, for the panel's tick
(function (root) {
'use strict';
const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), f = v => String(Math.round(v * 10) / 10);
const inOf = (face, name) => root.S88RackNet.unitOf(face.node).in.find(q => q.name === name);
const toNorm = (q, v) => clamp(q.log ? Math.log(Math.max(1e-9, v) / q.lo) / Math.log(q.hi / q.lo) : (v - q.lo) / (q.hi - q.lo)), fromNorm = (q, n) => (q.log ? q.lo * Math.pow(q.hi / q.lo, clamp(n)) : q.lo + (q.hi - q.lo) * clamp(n));
/** a value, said: two figures and what they are of */
const said = (q, v) => (q.unit === 'Hz' && v >= 1000 ? (v / 1000).toPrecision(2) + ' kHz' : q.unit === 's' && v < 1 ? Math.round(v * 1000) + ' ms' : (q.hi - q.lo <= 2 && !q.unit ? Math.round(v * 100) + '%' : String(+v.toPrecision(3)) + (q.unit ? ' ' + (q.unit === 'semitones' ? 'st' : q.unit) : '')));
/** face's values by name: from the song on TRACK, or as the face was made */
function reader(face, track) {
  const keys = new Map(face.module.knobs.map(k => [/\.i_(.+)$/.exec(k.node), k]).filter(q => q[0]).map(([m, k]) => [m[1], k])); let from = null; const scale = new Map(), now = new Map([...keys].map(([n, k]) => [n, k.value]));
  const rackOf = () => { const S = root.S88, at = track >= 0 && root.S88Hosts.at(S.song, track); return at ? S.song.micro[at.design] : null; };
  const raw = name => now.get(name) ?? 0, V = name => { const q = inOf(face, name); return q ? toNorm(q, raw(name)) : 0; };
  V.raw = raw; V.key = name => { const k = keys.get(name); return k ? k.node + '.' + k.param : ''; };
  /** whether they have moved since it was last asked */
  V.fresh = () => { const r = rackOf(); if (!r || r === from) return false; from = r; const by = new Map(root.S88Hosts.params(root.S88.song, track).map(p => [p.key, p])); let moved = false; for (const n of keys.keys()) { const p = by.get(V.key(n)); if (!p) continue; const v = p.value / (p.scale || 1); scale.set(n, p.scale || 1); if (Math.abs(v - now.get(n)) > 1e-9) { now.set(n, v); moved = true; } } return moved; };
  V.put = (name, v) => { now.set(name, v); from = null; }; // (what it was read from is no longer what it says: taken back, it is read again)
  /** a value as the song's commands take it: a level is 0 to 100 there */
  V.told = (name, v) => { if (!scale.size) V.fresh(); return v * (scale.get(name) || 1); };
  return V;
}
/** a note while something is pulled, when nothing sounds: { on(note), off() }. It comes after a moment, so a flick of the hand makes none */
function audition(hand) {
  let mine = false, soon = 0; const E = () => root.S88.status && root.S88.status.transport && root.S88.status.transport.playing;
  return { on: (note = 48) => { root.clearTimeout(soon); soon = root.setTimeout(() => { if (mine || !hand || !hand.note || E() || root.S88RackStudio.state.key) return; mine = true; hand.note(note, 100); }, 140); }, off: () => { root.clearTimeout(soon); if (!mine) return; mine = false; hand.off(); } };
}
/** what is held, said over the finger: SAY(text, x, y) in px of the panel, and nothing to take it away */
function sayer(box) {
  let el = null; return (t, x, y) => { if (!t) { if (el) el.remove(); el = null; return; } if (!el) { el = root.document.createElement('div'); el.className = 'cl-said'; el.setAttribute('aria-hidden', 'true'); box.append(el); } if (el.textContent !== t) el.textContent = t; const w = el.offsetWidth / 2 + 4; el.style.left = f(clamp(x, w, box.offsetWidth - w)) + 'px'; el.style.top = f(Math.max(26, y)) + 'px'; };
}
function make(def) {
  const R = root.S88Reach, [X, Y, W, H] = def.box, L = def.least || 0, E = def.edge == null ? Math.max(15, L) : def.edge, gripsOf = V => (typeof def.grips === 'function' ? def.grips(V) : def.grips), aside = new Map(), bare = (g, V) => R.stay(g.at(V), [W, H], E), shift = g => aside.get(g.id) || 0, stand = (g, V) => { const [x, y] = bare(g, V); return [clamp(x + shift(g), E, W - E), y]; };
  /** of two that would lie on one another, the one that is not HELD steps aside. The one that is goes to its own place as the hand moves: LEAN is what is left of what it stood aside when it was taken */
  const settle = (list, V, held, lean = 0) => { if (!def.apart) return; const { of, by } = def.apart, one = list.find(g => g.id === (of.includes(held) ? held : of[0])), two = list.find(g => of.includes(g.id) && g !== one); if (of.includes(held) && lean) aside.set(one.id, lean); else aside.delete(one.id); const a = stand(one, V), b = bare(two, V); aside.set(two.id, R.clear(a, b, by, E, W - E)); };
  const place = (g, V) => { const [x, y] = stand(g, V); return `translate(${f(x)},${f(y)})`; };
  const reach = g => { const [a, b] = R.half(g.hit || 26, L); return `<rect class="sc-hit" x="${-a}" y="${-b}" width="${2 * a}" height="${2 * b}" rx="8"/>`; };
  const text = (face, g, V) => [g.x, g.y, ...(g.also || [])].filter(Boolean).map(n => { const q = inOf(face, n); return g.words && g.words[n] ? g.words[n][Math.round(V.raw(n) - q.lo)] : said(q, V.raw(n)); }).join(', ');
  const grip = (face, g, V) => `<g class="sc-grip" data-sc="${g.id}" tabindex="0" role="${g.x || g.y ? 'slider' : 'button'}"${g.pressed ? ` aria-pressed="${!!g.pressed(V)}"` : ''} aria-label="${esc(face.name + ' ' + g.say)}"${g.x || g.y ? ` aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100 * V(g.x || g.y))}" aria-valuetext="${esc(text(face, g, V))}"` : ''} transform="${place(g, V)}"><title>${esc(g.say)}</title>${reach(g)}<g class="sc-look">${g.art(V, shift(g))}</g></g>`;
  const still = face => { const V = reader(face, -1), none = (def.eyes || []).map(() => null); settle(gripsOf(V), V, null); return `${def.light ? def.light.html : ''}<svg class="sc-scene${def.light ? ' is-glass' : ''}" viewBox="0 0 ${W} ${H}" style="left:${X}px;top:${Y}px;width:${W}px;height:${H}px" role="group" aria-label="${esc(face.name)}"><g class="sc-art">${def.art(V)}</g><g class="sc-live">${def.live ? def.live(V, none, 0) : ''}</g><g class="sc-over">${def.over ? def.over(V) : ''}</g>${gripsOf(V).map(g => grip(face, g, V)).join('')}</svg>`; };
  function tick(box, track, face, hand) {
    const sound = audition(hand), tell = sayer(box), svg = box.querySelector('.sc-scene'); if (!svg) return () => {}; const V = reader(face, track), art = svg.querySelector('.sc-art'), over = svg.querySelector('.sc-over'), alive = svg.querySelector('.sc-live'), els = new Map([...svg.querySelectorAll('.sc-grip')].map(e => [e.dataset.sc, e])), list = gripsOf(V); let held = null, lean = 0, was = null, count = 0; const lit = def.light && def.light.tick(box, track, V);
    const draw = () => { settle(list, V, held, lean); art.innerHTML = def.art(V); if (def.over) over.innerHTML = def.over(V); for (const g of list) { const e = els.get(g.id); e.setAttribute('transform', place(g, V)); e.querySelector('.sc-look').innerHTML = g.art(V, shift(g)); if (g.pressed) e.setAttribute('aria-pressed', String(!!g.pressed(V))); if (g.x || g.y) { e.setAttribute('aria-valuenow', Math.round(100 * V(g.x || g.y))); e.setAttribute('aria-valuetext', text(face, g, V)); } } };
    /** NORMS, { name: 0..1 }, by the hand that is ID */
    const put = (norms, g, id) => {
      const set = {}; for (const [n, v] of Object.entries(norms)) { const q = inOf(face, n), step = g.step && g.step[n]; let x = fromNorm(q, v); if (step) x = Math.round(x / step) * step; if (Math.abs(x - V.raw(n)) < 1e-6 * (q.hi - q.lo)) continue; set[V.key(n)] = V.told(n, x); V.put(n, x); }
      if (!Object.keys(set).length) return false; draw(); root.S88Keep?.stale(box); // (an undo makes the panel again)
      root.S88C.exec('track.knobs', { t: track, set }, { label: face.name + ' ' + g.say, merge: 'scene ' + track + ' ' + face.name + ' ' + g.id + ' ' + id });
      const at = root.S88Hosts.at(root.S88.song, track); if (at) root.S88RackStudio.state.seen = root.S88.song.micro[at.design]; /* (the panel stays as it is under the hand) */ return true;
    };
    const over1 = g => { if (!g.x && !g.y) return; const [x, y] = stand(g, V); tell(text(face, g, V), X + x, Y + y - (Array.isArray(g.hit) ? Math.min(g.hit[1], 30) : 26)); };
    const spot = ev => { const r = svg.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H]; };
    for (const g of list) {
      const el = els.get(g.id);
      root.S88Hold.over(el, ev => {
        if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); const p = spot(ev), o = g.at(V), off = [o[0] - p[0], o[1] - p[1]], aside0 = shift(g), slop = g.press && ev.pointerType === 'touch' ? 8 : 3; let moved = false; const id = ++count; // (OFF: from the hand to the place itself, wherever its handle stands)
        const move = e => { const q = spot(e), far = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!g.to || !moved && far < slop) return; if (!moved) sound.on(); moved = true; const was = lean; lean = aside0 * Math.max(0, 1 - far / R.TOUCH); if (!put({ ...(g.always ? g.always(V) : {}), ...g.to(clamp(q[0] + off[0], 0, W), clamp(q[1] + off[1], 0, H), V) }, g, id) && lean !== was) draw(); over1(g); };
        const over = () => { el.classList.remove('is-held'); held = null; lean = 0; sound.off(); tell(''); };
        // (a button is pressed when it is let go on it, however the finger rolled)
        const on = e => { if (g.to) return !moved; const r = el.getBoundingClientRect(); return !e || e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
        if (!root.S88Hold.start(ev, { move, end: e => { over(); if (g.press && on(e)) put(g.press(V), g, id); else draw(); }, cancel: () => { over(); V.fresh(); draw(); } })) return;
        el.classList.add('is-held'); held = g.id; lean = aside0;
      }, () => { el.focus({ preventScroll: true }); if (g.press) put(g.press(V), g, ++count); });
      el.addEventListener('keydown', ev => {
        const big = ev.shiftKey ? 5 : 1, way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], PageUp: [0, 6], PageDown: [0, -6] }[ev.key];
        if ((ev.key === 'Enter' || ev.key === ' ') && g.press) put(g.press(V), g, ++count);
        else if (way) { const n = way[0] ? g.x || g.y : g.y || g.x; if (!n) return; const q = inOf(face, n), step = g.step && g.step[n], by = (way[0] || way[1]) * big; put({ ...(g.always ? g.always(V) : {}), [n]: V(n) + (step ? step / (q.hi - q.lo) : 1 / 60) * by }, g, 'keys'); }
        else return; ev.preventDefault(); ev.stopPropagation();
      });
    }
    const see = () => {
      if (!held && V.fresh()) draw(); if (lit) lit(face.seen || [], held);
      if (!def.live) return; const seen = (def.eyes || []).map((_, i) => (face.seen ? face.seen[i] ?? null : null)), s = def.live(V, seen, root.performance.now() / 1000); if (s !== was) { was = s; alive.innerHTML = s; }
    }; see.pause = lit && lit.pause; return see;
  }
  return { still, tick, light: !!def.light };
}
// ---- the plain knobs round it, in named groups: [title, x, y, [[name, label, more], ...], space between]
const knob = (cap, point) => (k, x, y, label, more = {}) => ({ k, x, y, r: 16, model: more.names ? 'selector' : 'knurl', cap, point, label, w: 62, ...more, ...(more.names ? { nums: more.names.map((t, i, l) => [i / (l.length - 1), t]) } : {}) });
const groups = (list, one) => list.flatMap(([, x, y, ks, by = 66]) => ks.map(([k, label, more], i) => one(k, x + by * (i + .5), y + 52, label, more)));
const titles = (P, list) => list.map(([t, x, y, ks, by = 66]) => P.word(t, x + 4, y, { size: 6, track: 0.28, anchor: 'start' }) + P.line(x + 4, y + 9, x + by * ks.length - 4, y + 9)).join('');
/** lettering inside a drawing, in COLOUR */
const word = (t, x, y, colour, size = 6, more = {}) => `<g class="sc-ink" style="--sc:${colour}">${root.S88Classics.kit.word(t, x, y, { size, track: 0.16, ...more })}</g>`;

/** what a hand takes, in the one blue: a bead of radius R, a tab W by H; WAY is how it goes: 'v', 'h', 'x' (both), or a word on it */
const WAYS = { v: 'M0,-7V7M-3.6,-3.6L0,-7.2L3.6,-3.6M-3.6,3.6L0,7.2L3.6,3.6', h: 'M-7,0H7M-3.6,-3.6L-7.2,0L-3.6,3.6M3.6,-3.6L7.2,0L3.6,3.6', x: 'M0,-7V7M-7,0H7M-2.4,-5L0,-7.4L2.4,-5M-2.4,5L0,7.4L2.4,5M-5,-2.4L-7.4,0L-5,2.4M5,-2.4L7.4,0L5,2.4' };
const mark = way => (!way ? '' : WAYS[way] ? `<path class="sc-way" d="${WAYS[way]}"/>` : word(String(way), 0, 4.4, '#fff', 8.8, { track: 0.04, pen: 1.7 }));
const bead = (way, r = 13) => `<circle class="sc-bead" r="${r}"/>${mark(way)}`, tab = (w, h, way) => `<rect class="sc-bead" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"/>${mark(way)}`;
const key = (w, h, inside = '', fill = '') => `<rect class="sc-key"${fill ? ` style="fill:${fill}"` : ''} x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5"/>${inside}`;

root.S88Scene = { audition, sayer, mark, bead, tab, key, make, knob, groups, titles, word, f, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
