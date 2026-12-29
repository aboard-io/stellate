// A FACE THAT IS ONE PICTURE OF ITS SOUND (docs/COMPLEX-VOICES.md): more than half of the panel is one drawing that moves as the sound
// does. What can be moved on it is blue, and nothing else is. Every knob stands beside it, in its group, and wears the colour of what
// it turns in the drawing; on a phone the groups are under it. Where they stand is ui/kit/classic-lay.js's to say.
//
//   S88Pictured.define(unit, { back, plate, word: the letters on it, cap, point, groups, desk: [a row of groups...], order (a phone's), tall: how high its picture is
//                              on a phone, say: { input: its name at a handle }, eyes, draw, grips, picks, live })
//     groups is ui/kit/classic-lay.js's: { hand: ['THE HAND', [[the unit's input, its word, { cap }]...]] }
//     draw(g, s)     the picture on canvas G. S: { w, h, small, v: the settings by name, seen: the eyes by name (null in silence), on: it
//                    sounds, wave: its last 512 samples at 12000 a second, loud, t: seconds the sound has gone on, dt, still, bpm, hold, keep }
//                    KEEP is the drawing's own memory from one picture to the next
//     grips(s)       what can be moved: [{ id, name, x, y, glyph, loose, keys: [input, input], drag(p, from, v) -> { input: value } }], P and FROM on
//                    the picture (go by what is between them: a handle too near another stands a little aside), V the settings as they were when it was taken hold of.
//                    A handle's values move it as far as the hand moved. LOOSE: they cannot, so while it is held it is under the hand, on a thread, and then goes back to its place
//     picks          one of several, along the top: { k: input, words: [...] }
//     glass          its picture is light on a display (ui/kit/display.js, docs/DISPLAYS.md): { kind, wide: [x, y, w, h], small: [x, y, w, h], more(s) }, where on the picture the glass is at a desk and on a
//                    phone. DRAW then gets the display's pen, and its places are the glass's; so are a grip's, which stands beside what it moves, a ring as every display has
//                    HOUSE: which housing, a window where nothing is said. O: more that the display is told
//     words(G)       what is written over the picture, as markup
//     write(s)       { name: text } for what has data-w="name" in it, as it is now
//     live(s)        whether what is drawn now is measured, or a drawing of the settings: it says LIVE when it is
//   S88Pictured.fold(x)       the folder's curve (src/stellate88/Coast.h), for a picture of a wave
//   S88Pictured.wound(wave, hz, n)  the last whole period of a wave, as N points
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const CL = () => root.S88Classics, T = () => root.S88True, H = () => root.S88Hosts, M = () => root.S88;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => root.S88L10n.t(id, o);
/** @param {unknown} s */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** @param {number} v @param {number} [lo] @param {number} [hi] */
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), TAU = 2 * Math.PI;
const SMALL = 380, WIDE = /** @type {const} */ ([700, 636]), WHOLE = /** @type {const} */ ([1180, 636]), APART = { small: 46, wide: 40 };
/** @type {Array<[number, number, number, number]>} */
const CELLS = [[.8333, .5, .6, -12], [.3768, 1.1281, 2.994, -27.777], [.2829, 1.5446, 5.46, -21.428], [.5743, 1.0338, 1.8, 17.647], [.2673, 1.0907, 4.08, 36.363]];
/** @param {number} x */
const fold = x => { let y = 5 * x; const a = Math.abs(x), s = x < 0 ? -1 : 1; for (const [slope, stop, past, gain] of CELLS) if (a > past) y += gain * (slope * a - stop) * s; return y; };
/** @param {Float32Array | null | undefined} x @param {number} hz @param {number} n @returns {Float32Array | null} */
const wound = (x, hz, n) => { // (from a rise through nought, so that it does not run round; or null, when a period is longer than what there is of it)
  const P = 12000 / hz; if (!x || !(P > 2) || P + 4 > x.length) return null; const last = x.length - 2 - P, back = Math.min(P, last - 1); let at = last;
  for (let i = 0; i < back; ++i) { const k = Math.floor(last - i); const prev = x[k - 1] ?? 0, cur = x[k] ?? 0; if (k > 0 && prev <= 0 && cur > 0) { at = k - 1 + prev / (prev - cur || 1); break; } }
  const out = new Float32Array(n); for (let i = 0; i < n; ++i) { const p = at + P * i / n, k = Math.floor(p), f = p - k, a = x[k] ?? 0, b = x[k + 1] ?? 0; out[i] = a + (b - a) * f; } const e = Math.floor(at + P), xe = x[e] ?? 0, xe1 = x[e + 1], step = xe + ((xe1 == null ? xe : xe1) - xe) * (at + P - e) - (out[0] ?? 0); for (let i = 0; i < n; ++i) out[i] = (out[i] ?? 0) - step * i / n; return out; // (a sound that is moving has not quite come back to where it was: that is shared out round it)
};

/** @param {string} id @param {string} k */
const inputOf = (id, k) => root.S88NetUnits.get(id)?.in.find(i => i.name === k);
/** the settings of FACE as its module has them @param {PicturedSpec} spec @param {ClassicFace} face @returns {Record<string, number>} */
const settings = (spec, face) => {
  /** @type {Record<string, number>} */
  const v = {};
  const unit = spec.unit ? root.S88NetUnits.get(spec.unit) : null;
  if (unit) for (const i of unit.in) v[i.name] = i.def;
  for (const q of face.module.knobs) { const k = /\.i_(.+)$/.exec(q.node); if (k && k[1]) v[k[1]] = q.value; }
  return v;
};
/** what a picture is drawn from: every part of it there, at rest @param {PicturedSpec} spec @param {Record<string, number>} v @param {{ w: number; pic: number }} size @returns {PicturedState} */
const state = (spec, v, size) => ({ w: size.w, h: size.pic, small: size.w === SMALL, v, seen: Object.fromEntries(spec.eyes.map(k => [k, null])), on: false, wave: null, loud: 0, t: 0, dt: 0, still: true, bpm: (M() && M().song ? M().song.bpm : 0) || 120, hold: '', keep: {} });

/** @type {Map<string, string>} */
const pictures = new Map(); // (a panel in a list, or not yet under a hand: its picture as it stands)
/** @param {PicturedSpec} spec @param {ClassicFace} face @param {{ w: number; pic: number }} size */
function print(spec, face, size) {
  if (spec.glass || !root.document || !root.document.createElement || !root.HTMLCanvasElement) return '';
  const v = settings(spec, face), key = (spec.unit ?? '') + size.w + JSON.stringify(v); const hit = pictures.get(key); if (hit !== undefined) return hit;
  const c = root.document.createElement('canvas'); c.width = size.w; c.height = size.pic; const g = c.getContext && c.getContext('2d'); if (!g) return '';
  let url = ''; try { spec.draw(g, state(spec, v, size)); url = c.toDataURL('image/webp', .7); } catch { return ''; }
  if (pictures.size > 90) { const first = pictures.keys().next().value; if (first !== undefined) pictures.delete(first); } pictures.set(key, url); return url;
}

/** @param {ClassicLayoutG} G */
const sizeOf = G => ({ w: G.box[2], pic: G.box[3] }), DP = () => root.S88Display;
/** the glass, in its housing @param {PicturedGlassSpec} specGlass @param {ClassicLayoutG} G */
const glass = (specGlass, G) => { const at = G.phone ? specGlass.small : specGlass.wide; return DP().screen(at, ' data-pc-light') + DP().shine(at, 'is-flat') + DP().house(specGlass.house || 'window', at); };
/** @param {string} unit @param {PicturedSpec} spec */
function define(unit, spec) {
  spec.unit = unit; spec.known = new Map([...Object.values(spec.groups).flatMap(q => q[1].flatMap(c => (typeof c === 'string' ? [] : [/** @type {[string, string]} */ ([c[0], c[1]])]))), ...Object.entries(spec.say || {})]);
  const X = WIDE[0] + 18;
  /** @param {ClassicFace} face */
  const picks = face => {
    const q = spec.picks, k = q && face.module.knobs.find(x => x.node.endsWith('.i_' + q.k)); if (!q || !k) return ''; const now = Math.round(k.value);
    return `<div class="pc-picks" role="group" aria-label="${esc(face.name + ' ' + q.name)}">${q.words.map((t, i) => `<button type="button" class="pc-pick${i === now ? ' is-in' : ''}" data-cl-pick="${k.node}.${k.param}" data-to="${i}" aria-pressed="${i === now}">${esc(t)}</button>`).join('')}</div>`;
  };
  root.S88ClassicLay.define(unit, { name: '', noName: true, face: 'geo', ink: spec.word, knob: spec.cap, point: spec.point, key: '#f4efe6', keyInk: '#26201c', lit: spec.cap, litInk: spec.point, made: !!spec.glass, eyes: spec.eyes, groups: spec.groups,
    desk: { w: WHOLE[0], h: WHOLE[1], draw: [0, 0, ...WIDE], areas: [[X, 20, WHOLE[0] - X - 16, WHOLE[1] - 36, spec.desk]] }, phone: { h: spec.tall, order: spec.order },
    body: (P, face, G) => { const [, , w, h] = G.box, url = print(spec, face, sizeOf(G));
      return P.plate(0, 0, G.w, G.h, spec.plate, spec.glass ? 'paint' : 'satin', 6, 'cl-body') + `<div class="pc-pic${G.phone ? ' is-small' : ''}${spec.glass ? ' is-glass' : ''}" data-near style="left:0;top:0;width:${w}px;height:${h}px;background:${spec.back}${url ? ` url(${url}) 0 0/100% 100%` : ''}">${spec.glass ? glass(spec.glass, G) : '<canvas aria-hidden="true"></canvas>'}${spec.words ? spec.words(G) : ''}<span class="pc-is" hidden style="color:${spec.ink}">${esc(msg('rack-pictured-live'))}</span>${picks(face)}</div>`; },
    tick: (box, track, face, _hand, G) => alive(spec, box, track, face, G) });
}
/** handles that stand nearer to each other than a finger is wide are moved apart, and the one that is HELD stays where it is
 * @param {PicturedGrip[]} list @param {PicturedState} s */
function apart(list, s) {
  if (!s.within) return list;
  const least = s.small ? APART.small : APART.wide, [x0, y0, x1, y1] = s.within;
  for (let n = 0; n < 40; ++n) { let done = true;
    for (let i = 0; i < list.length; ++i) for (let j = i + 1; j < list.length; ++j) { const a = list[i], b = list[j]; if (!a || !b) continue; let x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y); if (d >= least - .3) continue; done = false; if (d < .5) { x = 0; y = 1; d = 1; }
      const by = (least - Math.min(d, least)) || 1, wa = s.hold === a.id ? 0 : s.hold === b.id ? 1 : .5; a.x -= x / d * by * wa; a.y -= y / d * by * wa; b.x += x / d * by * (1 - wa); b.y += y / d * by * (1 - wa); }
    for (const q of list) { q.x = clamp(q.x, x0, x1); q.y = clamp(q.y, y0, y1); } if (done) break; }
  return list;
}

/** @typedef {{ key: string; value: number; scale: number; min: number; max: number; step?: number; unit?: string; curve?: string }} HostParam */
/** @typedef {{ el: HTMLDivElement; q: PicturedGrip; t?: ReturnType<typeof setTimeout> }} GripHold */

/** the panel under the hand, and moving @param {PicturedSpec} spec @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicLayoutG} G @returns {ClassicTickReturn} */
function alive(spec, box, track, face, G) {
  const picNode = /** @type {HTMLElement | null} */ (box.querySelector('.pc-pic')), canvasNode = picNode && picNode.querySelector('canvas'), g = !spec.glass && canvasNode ? canvasNode.getContext('2d') : null; if (!picNode || !canvasNode || !spec.glass && !g) return () => {};
  const pic = picNode, canvas = canvasNode;
  const size = sizeOf(G), at0 = spec.glass ? (G.phone ? spec.glass.small : spec.glass.wide) : /** @type {[number, number, number, number]} */ ([0, 0, 0, 0]);
  const lit = spec.glass ? DP().view(canvas, spec.glass.kind, { ...spec.glass.o, w: at0[2], h: at0[3] }) : null;
  const s = state(spec, settings(spec, face), size), head = root.S88Wholes.headOf(face.node), unitId = spec.unit ?? '';
  const pace = T().pace(() => lit ? lit.canvas : canvas);
  const own = () => (T().sounds(track) ? { t: track } : null), wave = T().wave(own), level = T().level(own), word = /** @type {HTMLElement | null} */ (pic.querySelector('.pc-is'));
  s.within = lit ? [at0[0] + 22, at0[1] + 22, at0[0] + at0[2] - 22, at0[1] + at0[3] - 22] : [24, 24, s.w - 24, s.h - 24];
  /** @type {Map<string, HostParam>} */
  const list = new Map();
  /** @type {unknown} */
  let entry = null;
  let dirty = true, count = 0, stroke = 0, said = '', was = 0;
  /** @type {{ x: number; y: number; by: [number, number] } | null} */ let held = null; // (HELD: where the hand has a handle, and how far that one stood aside when it was taken)
  /** the settings as the song has them */
  const read = () => { const at = H().at(M().song, track), e = at && M().song.micro?.[at.design]; if (!e || e === entry) return; entry = e; list.clear(); for (const p of /** @type {HostParam[]} */ (H().params(M().song, track))) if (p.key.startsWith(head + '.i_')) { const k = p.key.slice(head.length + 3, -2); list.set(k, p); s.v[k] = p.value / p.scale; } dirty = true; ++count; };
  /** @param {string} k */
  const text = k => { const p = list.get(k); return p ? CL().read({ dataset: { rkNode: head + '.i_' + k, rkParam: 'v' }, closest: () => box }, p.value) || String(p.value) : ''; };
  /** @param {string} k */
  const say = k => spec.known?.get(k) || spec.picks && spec.picks.k === k && spec.picks.name || k;
  /** @param {Record<string, number>} set @param {string} id */
  const put = (set, id) => {
    /** @type {Record<string, number>} */
    const to = {}; for (const [k, x] of Object.entries(set)) { const p = list.get(k), i = inputOf(unitId, k); if (!p || !i) continue; const y = clamp(x, i.lo, i.hi); if (Math.abs(y - (s.v[k] ?? 0)) < 1e-5 * (i.hi - i.lo)) continue; s.v[k] = y; to[p.key] = y * p.scale; ++count; } if (!Object.keys(to).length) return;
    root.S88Keep?.stale(box); root.S88C.exec('track.knobs', { t: track, set: to }, { label: face.name + ' ' + Object.keys(set).map(say).join(', '), merge: 'pictured ' + track + ' ' + face.name + ' ' + id + ' ' + stroke });
    const now = H().at(M().song, track); if (now && root.S88RackStudio) root.S88RackStudio.state.seen = M().song.micro?.[now.design]; read(); dirty = true;
  };
  // ---- the handles
  /** @type {Map<string, GripHold>} */
  const grips = new Map(), bubble = root.document.createElement('output'); bubble.className = 'pc-says'; bubble.hidden = true; pic.append(bubble);
  /** @param {PicturedGrip} q */
  const tell = q => { bubble.textContent = q.keys.map(k => say(k) + ' ' + text(k)).join('   '); bubble.hidden = false; bubble.style.left = clamp(q.x, 84, s.w - 84) + 'px'; bubble.style.top = (q.y < 74 ? q.y + 34 : q.y - 58) + 'px'; };
  const hush = () => { bubble.hidden = true; s.hold = ''; held = null; dirty = true; };
  /** @param {{ clientX: number; clientY: number }} p */
  const place = p => { const r = pic.getBoundingClientRect(), k = r.width / s.w || 1; return { x: (p.clientX - r.left) / k, y: (p.clientY - r.top) / k }; };
  /** @param {PicturedGrip} q @returns {GripHold} */
  function make(q) {
    const el = root.document.createElement('div'); el.className = 'pc-grip'; el.dataset.pc = q.id;
    el.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true">${spec.glass ? DP().ring('', 10, 'pc-bead') + `<path class="dp-way" d="${q.glyph ?? ''}"/>` : `<circle r="11"/><path d="${q.glyph || 'M-4,0H4M0,-4V4'}"/>`}</svg>` + q.keys.map((k, i) => `<span role="slider" tabindex="0" data-pc-key="${k}" aria-label="${esc(face.name + ' ' + say(k))}" aria-orientation="${i ? 'horizontal' : 'vertical'}"></span>`).join(''); pic.append(el);
    /** @type {GripHold} */ const hold = { el, q };
    el.addEventListener('pointerdown', ev => {
      if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); const done = () => { el.classList.remove('is-held'); read(); look(); hush(); }; if (!root.S88Hold.start(ev, { move: e => move(e), end: done, cancel: done })) return; read(); ++stroke; el.querySelector('span')?.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); el.classList.add('is-held'); s.hold = q.id; const from = place(ev), v0 = { ...s.v }, at = { x: hold.q.x, y: hold.q.y }, own0 = hold.q.own ?? [at.x, at.y]; held = { x: at.x, y: at.y, by: [at.x - own0[0], at.y - own0[1]] }; tell(hold.q);
      const past = root.S88Doc ? root.S88Doc.history : []; let most = 0; // (another song, or an Undo, comes in the middle: the hand lets go)
      /** @param {PointerEvent} e */
      const move = e => { if (s.hold !== q.id || !held) return; if (past.length < most) { root.S88Hold.finish(e); return; } const p = place(e); held.x = at.x + p.x - from.x; held.y = at.y + p.y - from.y; put(hold.q.drag({ x: held.x, y: held.y }, at, v0, s), q.id); most = past.length; look(); tell(hold.q); };
    });
    el.addEventListener('keydown', ev => {
      const target = ev.target instanceof HTMLElement ? ev.target : null, k = target && target.dataset.pcKey; if (!k || !list.has(k)) return; const i = inputOf(unitId, k); if (!i) return; const log = i.log && i.lo > 0;
      /** @param {number} v */ const u = v => (log ? Math.log(v / i.lo) / Math.log(i.hi / i.lo) : (v - i.lo) / (i.hi - i.lo));
      /** @param {number} x */ const back = x => (log ? i.lo * (i.hi / i.lo) ** x : i.lo + (i.hi - i.lo) * x);
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); type(hold, k); return; }
      const by = /** @type {Record<string, number>} */ ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 })[ev.key], whole = i.unit === 'semitones' ? 1 / (i.hi - i.lo) : .01, to = by ? clamp(u(s.v[k] ?? i.def) + by * whole * (ev.shiftKey ? 5 : 1)) : ev.key === 'Home' ? 0 : ev.key === 'End' ? 1 : null; if (to == null) return;
      ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) ++stroke; put({ [k]: back(to) }, q.id + k); look(); tell({ ...hold.q, keys: [k] }); clearTimeout(hold.t); hold.t = setTimeout(hush, 1400);
    });
    el.addEventListener('focusout', () => { if (s.hold !== q.id) hush(); });
    el.addEventListener('dblclick', ev => { ev.preventDefault(); const k0 = q.keys[0]; if (k0) type(hold, k0); });
    return hold;
  }
  /** a value typed @param {GripHold} hold @param {string} k */
  function type(hold, k) {
    const p = list.get(k); if (!p) return; const box_ = root.document.createElement('input'); box_.className = 'pc-type'; box_.setAttribute('aria-label', say(k)); box_.value = String(Math.round(p.value * 1000) / 1000); box_.style.left = clamp(hold.q.x, 60, s.w - 60) + 'px'; box_.style.top = clamp(hold.q.y - 22, 4, s.h - 48) + 'px'; pic.append(box_); box_.focus(); box_.select(); let over = false;
    /** @param {boolean} take */
    const end = take => { if (over) return; over = true; const x = root.S88Typed ? root.S88Typed.read({ min: p.min, max: p.max, step: p.step, unit: p.unit, curve: p.curve, value: p.value }, box_.value, v => CL().read({ dataset: { rkNode: head + '.i_' + k, rkParam: 'v' }, closest: () => box }, v) || String(v)) : parseFloat(box_.value); box_.remove(); if (take && Number.isFinite(x)) { ++stroke; put({ [k]: x / p.scale }, 'typed'); look(); } const span = /** @type {HTMLElement | null} */ (hold.el.querySelector(`[data-pc-key="${k}"]`)); span?.focus({ preventScroll: true }); };
    box_.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') end(true); if (ev.key === 'Escape') end(false); }); box_.addEventListener('blur', () => end(true));
  }
  function settle() {
    const l = spec.grips(s); if (lit) for (const q of l) { const drag = q.drag, inner = (/** @type {{ x: number; y: number }} */ p) => ({ x: p.x - at0[0], y: p.y - at0[1] }); q.x += at0[0]; q.y += at0[1]; q.drag = (p, from, v, st) => drag(inner(p), inner(from), v, st); } for (const q of l) { q.own = [q.x, q.y]; if (s.hold !== q.id || !held) continue; if (!q.loose) { q.x += held.by[0]; q.y += held.by[1]; continue; } q.x = held.x; q.y = held.y; if (!g) continue;
      g.save(); g.beginPath(); g.moveTo(...q.own); g.lineTo(q.x, q.y); g.lineWidth = 2; g.setLineDash([2, 5]); g.lineCap = 'round'; g.strokeStyle = spec.ink; g.stroke(); g.restore(); }
    for (const q of apart(l, s)) { let h = grips.get(q.id); if (h && h.q.keys.join() !== q.keys.join()) { h.el.remove(); h = undefined; } /* (it moves something else now) */ if (!h) grips.set(q.id, h = make(q)); h.q = q; h.el.style.transform = `translate(${(q.x - 23).toFixed(1)}px,${(q.y - 23).toFixed(1)}px)`; h.el.querySelectorAll('span').forEach(e => { const k = e.dataset.pcKey; if (!k) return; const i = inputOf(unitId, k), t = text(k); if (i && e.getAttribute('aria-valuetext') !== t) { e.setAttribute('aria-valuemin', String(i.lo)); e.setAttribute('aria-valuemax', String(i.hi)); e.setAttribute('aria-valuenow', String(+(s.v[k] ?? 0).toPrecision(4))); e.setAttribute('aria-valuetext', t); } }); }
  }
  /** the picture, now */
  function look() {
    if (lit && spec.glass) { settle(); lit.tick(count, s.on, pen => spec.draw(pen, s), !!s.hold); dirty = false; } else if (g && !spec.glass) {
    const dense = Math.min(3, Math.max(1, pic.getBoundingClientRect().width / s.w * (root.devicePixelRatio || 1))), W = Math.round(s.w * dense), Hh = Math.round(s.h * dense); if (canvas.width !== W || canvas.height !== Hh) { canvas.width = W; canvas.height = Hh; }
    g.setTransform(W / s.w, 0, 0, Hh / s.h, 0, 0); g.clearRect(0, 0, s.w, s.h); spec.draw(g, s); settle(); g.setTransform(1, 0, 0, 1, 0, 0); dirty = false; }
    if (spec.write) for (const [k, t] of Object.entries(spec.write(s))) { const e = pic.querySelector(`[data-w="${k}"]`); if (e && e.textContent !== t) e.textContent = t; }
    const now = spec.live(s) ? 'live' : 'settings'; if (now !== said) { said = now; pic.dataset.now = now; if (word) word.hidden = now !== 'live'; }
  }
  read(); look(); let asleep = false;
  const tick = () => {
    if (lit && !lit.visible()) return;
    read(); const ts = root.performance.now(), dt = pace.due(ts, !!s.hold); if (!dt) return; const on = !!T().sounds(track); spec.eyes.forEach((k, i) => { s.seen[k] = face.seen ? (face.seen[i] ?? null) : null; });
    const eye0 = spec.eyes[0], heard = on && eye0 != null && s.seen[eye0] != null; s.dt = Math.min(.1, dt); s.still = T().still(); s.on = heard; s.bpm = M().song.bpm || 120;
    s.wave = heard ? wave.samples() : null;
    s.rate = wave.rate;
    s.loud = heard ? level.rms() : 0; if (heard) s.t += s.dt;
    if (heard) was = ts; if (!heard && !dirty && !s.hold && ts - was > 1200 && lit && spec.glass) { lit.tick(count, false, pen => spec.draw(pen, s)); return; }
    if (!heard && !dirty && !s.hold && ts - was > 1200) { if (!asleep) { asleep = true; look(); } return; } asleep = false; look(); // (it draws while it sounds, a second after, and when it is moved)
  };
  tick.pause = () => { wave.stop(); level.stop(); if (lit) lit.pause(); };
  return tick;
}
root.S88Pictured = { define, fold, wound, clamp, TAU, state, settings };
})(typeof window !== 'undefined' ? window : globalThis);
