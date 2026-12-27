// A DRAWING THAT IS A CONTROL (docs/CLONES.md): the middle of a monosynth's panel, where its circuit is drawn as something else and
// taken hold of there. What the drawing says it says with the unit's own values, so a knob, a lane, an undo or a script that
// moves one moves the drawing; and what is pulled in it are the same knobs, by the same command.
//   const S = S88Scene.make({ box: [x, y, w, h], art(V), grips: [...], live(V, seen, at) })
//     V('cutoff') is where a value stands, 0 to 1; V.raw('cutoff') what it is
//     a grip is { id, say, x, y: the values it moves across and up, at(V): [x, y], art(V): drawn about its middle, to(px, py, V): { name: 0..1 },
//       hit: how far round it a finger still finds it, press(V): { name: 0..1 } for a tap }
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
  V.put = (name, v) => { now.set(name, v); };
  /** a value as the song's commands take it: a level is 0 to 100 there */
  V.told = (name, v) => { if (!scale.size) V.fresh(); return v * (scale.get(name) || 1); };
  return V;
}
function make(def) {
  const [X, Y, W, H] = def.box, gripsOf = V => (typeof def.grips === 'function' ? def.grips(V) : def.grips), place = (g, V) => { const [x, y] = g.at(V); return `translate(${f(x)},${f(y)})`; };
  const reach = g => { const [a, b] = Array.isArray(g.hit) ? g.hit : [g.hit || 26, g.hit || 26]; return `<rect class="sc-hit" x="${-a}" y="${-b}" width="${2 * a}" height="${2 * b}" rx="8"/>`; };
  const text = (face, g, V) => [g.x, g.y, ...(g.also || [])].filter(Boolean).map(n => { const q = inOf(face, n); return g.words && g.words[n] ? g.words[n][Math.round(V.raw(n) - q.lo)] : said(q, V.raw(n)); }).join(', ');
  const grip = (face, g, V) => `<g class="sc-grip" data-sc="${g.id}" tabindex="0" role="${g.x || g.y ? 'slider' : 'button'}" aria-label="${esc(face.name + ' ' + g.say)}"${g.x || g.y ? ` aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100 * V(g.x || g.y))}" aria-valuetext="${esc(text(face, g, V))}"` : ''} transform="${place(g, V)}"><title>${esc(g.say)}</title>${reach(g)}<g class="sc-look">${g.art(V)}</g></g>`;
  const still = face => { const V = reader(face, -1), none = (def.eyes || []).map(() => null); return `<svg class="sc-scene" viewBox="0 0 ${W} ${H}" style="left:${X}px;top:${Y}px;width:${W}px;height:${H}px" role="group" aria-label="${esc(face.name)}"><g class="sc-art">${def.art(V)}</g><g class="sc-live">${def.live ? def.live(V, none, 0) : ''}</g><g class="sc-over">${def.over ? def.over(V) : ''}</g>${gripsOf(V).map(g => grip(face, g, V)).join('')}</svg>`; };
  function tick(box, track, face) {
    const svg = box.querySelector('.sc-scene'); if (!svg) return () => {}; const V = reader(face, track), art = svg.querySelector('.sc-art'), over = svg.querySelector('.sc-over'), alive = svg.querySelector('.sc-live'), els = new Map([...svg.querySelectorAll('.sc-grip')].map(e => [e.dataset.sc, e])), list = gripsOf(V); let held = null, was = null, count = 0;
    const draw = () => { art.innerHTML = def.art(V); if (def.over) over.innerHTML = def.over(V); for (const g of list) { const e = els.get(g.id); e.setAttribute('transform', place(g, V)); e.querySelector('.sc-look').innerHTML = g.art(V); if (g.x || g.y) { e.setAttribute('aria-valuenow', Math.round(100 * V(g.x || g.y))); e.setAttribute('aria-valuetext', text(face, g, V)); } } };
    /** NORMS, { name: 0..1 }, by the hand that is ID */
    const put = (norms, g, id) => {
      const set = {}; for (const [n, v] of Object.entries(norms)) { const q = inOf(face, n), step = g.step && g.step[n]; let x = fromNorm(q, v); if (step) x = Math.round(x / step) * step; if (Math.abs(x - V.raw(n)) < 1e-6 * (q.hi - q.lo)) continue; set[V.key(n)] = V.told(n, x); V.put(n, x); }
      if (!Object.keys(set).length) return; draw(); root.S88Keep?.stale(box); // (an undo makes the panel again)
      root.S88C.exec('track.knobs', { t: track, set }, { label: face.name + ' ' + g.say, merge: 'scene ' + track + ' ' + face.name + ' ' + g.id + ' ' + id });
      const at = root.S88Hosts.at(root.S88.song, track); if (at) root.S88RackStudio.state.seen = root.S88.song.micro[at.design]; // (the panel stays as it is under the hand)
    };
    const spot = ev => { const r = svg.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H]; };
    for (const g of list) {
      const el = els.get(g.id);
      root.S88Hold.over(el, ev => {
        if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); el.classList.add('is-held'); const p = spot(ev), o = g.at(V), off = [o[0] - p[0], o[1] - p[1]]; let moved = false; const id = ++count; held = g.id;
        const move = e => { if (e.pointerId !== ev.pointerId) return; const q = spot(e); if (!moved && Math.hypot(q[0] - p[0], q[1] - p[1]) < 3) return; moved = true; if (g.to) put(g.to(clamp(q[0] + off[0], 0, W), clamp(q[1] + off[1], 0, H), V), g, id); };
        const up = e => { if (e.pointerId !== ev.pointerId) return; for (const t of ['pointermove', 'pointerup', 'pointercancel']) el.removeEventListener(t, t === 'pointermove' ? move : up); el.classList.remove('is-held'); held = null; if (!moved && g.press && e.type === 'pointerup') put(g.press(V), g, id); };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      });
      el.addEventListener('keydown', ev => {
        const big = ev.shiftKey ? 5 : 1, way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], PageUp: [0, 6], PageDown: [0, -6] }[ev.key];
        if ((ev.key === 'Enter' || ev.key === ' ') && g.press) put(g.press(V), g, ++count);
        else if (way) { const n = way[0] ? g.x || g.y : g.y || g.x; if (!n) return; const q = inOf(face, n), step = g.step && g.step[n], by = (way[0] || way[1]) * big; put({ [n]: V(n) + (step ? step / (q.hi - q.lo) : 1 / 60) * by }, g, 'keys'); }
        else return; ev.preventDefault(); ev.stopPropagation();
      });
    }
    return () => {
      if (!held && V.fresh()) draw();
      if (!def.live) return; const seen = (def.eyes || []).map((_, i) => (face.seen ? face.seen[i] ?? null : null)), s = def.live(V, seen, root.performance.now() / 1000); if (s !== was) { was = s; alive.innerHTML = s; }
    };
  }
  return { still, tick };
}
// ---- the plain knobs round it, in named groups: [title, x, y, [[name, label, more], ...], space between]
const knob = (cap, point) => (k, x, y, label, more = {}) => ({ k, x, y, r: 16, model: more.names ? 'selector' : 'knurl', cap, point, label, w: 62, ...more, ...(more.names ? { nums: more.names.map((t, i, l) => [i / (l.length - 1), t]) } : {}) });
const groups = (list, one) => list.flatMap(([, x, y, ks, by = 66]) => ks.map(([k, label, more], i) => one(k, x + by * (i + .5), y + 52, label, more)));
const titles = (P, list) => list.map(([t, x, y, ks, by = 66]) => P.word(t, x + 4, y, { size: 6, track: 0.28, anchor: 'start' }) + P.line(x + 4, y + 9, x + by * ks.length - 4, y + 9)).join('');
/** lettering inside a drawing, in COLOUR */
const word = (t, x, y, colour, size = 6, more = {}) => `<g class="sc-ink" style="--sc:${colour}">${root.S88Classics.kit.word(t, x, y, { size, track: 0.16, ...more })}</g>`;

root.S88Scene = { make, knob, groups, titles, word, f, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
