// FEVER's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/RACK-MACHINES.md): a dark indigo case with twelve wires in it, one to a voice, hot where that
// voice has sound (ui/kit/display-boards.js, 'wires'; docs/DISPLAYS.md). From left to right is pitch, low to high; where there is more of it the wire is hotter and stands
// further out, and what the engine measured is what is drawn. Over and under them two blue tabs are the two filters, and a thread from each goes to where it is now. The coil at the
// side is TEMPERATURE. Along the foot are the sixteen steps of the arpeggio: as high as they are hard and as long as they last.
// Beside it is everything that moves anything, all of it at once: a row for each mover, a column for each thing moved, and a lamp where two of them meet, as bright as
// it is far and hollow where it is the other way. Pull one up or down; pull an empty place and there is a new one.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, DP = () => root.S88Display, NIGHT = '#211a45', DEEP = '#120e2b', ROSE = '#f3d9d2', HOT = '#ff5a36', BLACK = '#17112f', VOICES = 12, BANDS = 24, ROUTES = 16, NAME = 'fever', ALL = Array.from({ length: 16 }, (_, i) => i);
const clamp = (/** @type {number} */ v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// in the engine's order (src/stellate88/UnitFever.cpp)
const FROM = ['ENV 1', 'ENV 2', 'ENV 3', 'LFO 1', 'LFO 2', 'LFO 3', 'KEY', 'TOUCH', 'PRESS', 'WHEEL', 'DICE', 'STEP'], TO = ['PITCH', 'PITCH 2', 'WAVE 1', 'WAVE 2', 'WIDTH', 'MIX', 'FM', 'RING', 'NOISE', 'CUT 1', 'CUT 2', 'PEAK', 'DRIVE', 'LOUD', 'PLACE', 'SPEED'];
const WAVES = ['ORGAN', 'VOWEL', 'GLASS', 'BELL', 'COMB', 'HOLLOW', 'SWEEP', 'TEETH', 'BITS', 'PINCH', 'METAL', 'TALK', 'OCTAVE', 'RUST', 'REED', 'CHOIR'], LENGTH = [0, 0.25, 0.5, 0.75, 1];
/** the picture's measures: the wires run from X0 to X1, the first at TOP and BY from one to the next; the filters' tabs are at ONE and TWO; the steps stand in lines of PER, from FOOT, TALL from soft to hard */
const desk = { X0: 24, X1: 556, TOP: 62, BY: 11, RISE: 26, ONE: 20, TWO: 208, COIL: 584, HAND: 616, UP: 28, DOWN: 202, PER: 16, FOOT: 238, LINE: 0, TALL: 30, S0: 16, S1: 624, TW: 26, TH: 17 };
const phone = { X0: 18, X1: 288, TOP: 66, BY: 10, RISE: 23, ONE: 22, TWO: 200, COIL: 310, HAND: 338, UP: 28, DOWN: 192, PER: 8, FOOT: 232, LINE: 66, TALL: 26, S0: 10, S1: 350, TW: 32, TH: 18 };
/** how far along HZ is, 0 at 20 Hz and 1 at 20 kHz */ const along = (/** @type {number} */ hz) => clamp(Math.log(Math.max(1, hz) / 20) / Math.log(1000));
/** the pitch of the middle of a band of the engine's */ const bandHz = (/** @type {number} */ j) => 50 * 2 ** (8.25 * (j + 0.5) / BANDS);

/** the crossbar: where its crossings are, in the panel's measure. On a phone it is turned on its side @param {ClassicLayoutG} G */
function bar(G) {
  /** @type {readonly number[]} */ const place = G.phone ? G.places.from1 || [10, 0, 360, 500] : [676, 52, 594, 300]; const [x = 0, y = 0, w = 0, h = 0] = place, left = G.phone ? 58 : 56, top = G.phone ? 48 : 34, cols = G.phone ? FROM.length : TO.length, rows = G.phone ? TO.length : FROM.length, cw = (w - left - 6) / cols, rh = (h - top - 6) / rows;
  /** @param {number} f @param {number} t @returns {[number, number]} */ const at = (f, t) => [left + cw * ((G.phone ? f : t) + 0.5), top + rh * ((G.phone ? t : f) + 0.5)];
  /** @param {number} px @param {number} py @returns {[number, number]} */ const of = (px, py) => { const c = clamp(Math.floor((px - left) / cw), 0, cols - 1), r = clamp(Math.floor((py - top) / rh), 0, rows - 1); return G.phone ? [c, r] : [r, c]; };
  return { x, y, w, h, cols, rows, cw, rh, left, top, at, of };
}
/** a lamp as bright as V, hollow below nothing */
const lamp = (/** @type {number} */ v) => { const a = Math.abs(v), r = 3.4 + 4.8 * Math.sqrt(a), ink = `rgb(255,${Math.round(58 + 150 * a * a)},${Math.round(40 + 120 * a ** 4)})`; return `<circle r="${(r + 4.5).toFixed(1)}" fill="${HOT}" opacity="${(0.1 + 0.16 * a).toFixed(2)}"/><circle r="${(v < 0 ? r - 1.1 : r).toFixed(1)}" fill="${v < 0 ? '#1a0d1e' : ink}"${v < 0 ? ` stroke="${ink}" stroke-width="2.2"` : ''}/>${v < 0 ? '' : `<circle cx="${(-r * 0.28).toFixed(1)}" cy="${(-r * 0.32).toFixed(1)}" r="${(r * 0.3).toFixed(1)}" fill="#fff" opacity=".55"/>`}`; };
const barHtml = (/** @type {ClassicLayoutG} */ G) => { const B = bar(G); let holes = ''; for (let c = 0; c < B.cols; ++c) for (let r = 0; r < B.rows; ++r) holes += `<circle cx="${(B.left + B.cw * (c + 0.5)).toFixed(1)}" cy="${(B.top + B.rh * (r + 0.5)).toFixed(1)}" r="1.9"/>`;
  return `<div data-fv="bar" style="position:absolute;left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${B.h}px;touch-action:none;cursor:ns-resize;pointer-events:auto" role="slider" tabindex="0" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-label="What moves what"><svg viewBox="0 0 ${B.w} ${B.h}" width="${B.w}" height="${B.h}" style="display:block;overflow:visible" aria-hidden="true"><g fill="#07051a" stroke="#4a3f7c" stroke-width=".8">${holes}</g><g data-fv="cross"></g><g data-fv="lamps"></g></svg></div>`; };
/** the hands of the crossbar @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicLayoutG} G */
function crossing(box, track, face, G) {
  const el = box.querySelector('[data-fv="bar"]'); if (!(el instanceof HTMLElement)) return () => {};
  const B = bar(G), lamps = el.querySelector('[data-fv="lamps"]'), cross = el.querySelector('[data-fv="cross"]'), tell = S.sayer(box), HS = root.S88Hosts, mine = new Map(face.module.knobs.map(k => [(/\.i_(.+)$/.exec(k.node) || [])[1] || '', k])); let /** @type {[number, number]} */ now = [3, 9], /** @type {unknown} */ seen = null, count = 0, held = false;
  /** @type {Array<{ i: number; f: number; t: number; v: number }>} */ let routes = [];
  const keyOf = (/** @type {string} */ n) => { const k = mine.get(n); return k ? k.node + '.' + k.param : ''; }, scale = new Map();
  const on = () => routes.filter(q => q.f >= 0 && q.t >= 0), at = (/** @type {number} */ f, /** @type {number} */ t) => routes.find(q => q.f === f && q.t === t);
  const draw = () => {
    if (lamps) lamps.innerHTML = on().filter(q => q.v !== 0).map(q => { const [x, y] = B.at(q.f, q.t); return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${lamp(q.v)}</g>`; }).join('');
    const [x, y] = B.at(...now), v = at(...now)?.v || 0, lit = held || el.matches(':focus-visible'); if (cross) cross.innerHTML = lit ? `<path d="M${B.left - 2},${y.toFixed(1)}H${(x - 12).toFixed(1)}M${x.toFixed(1)},${B.top - 2}V${(y - 11).toFixed(1)}" stroke="${ROSE}" stroke-width="1.1" opacity=".75"/><rect x="${(x - B.cw / 2 + 1).toFixed(1)}" y="${(y - B.rh / 2 + 1).toFixed(1)}" width="${(B.cw - 2).toFixed(1)}" height="${(B.rh - 2).toFixed(1)}" rx="5" fill="none" stroke="${ROSE}" stroke-width="1.2"/>` : '';
    el.setAttribute('aria-valuenow', String(Math.round(100 * v))); el.setAttribute('aria-valuetext', `${FROM[now[0]]} to ${TO[now[1]]}, ${Math.round(100 * v)}`);
  };
  const look = (force = false) => {
    const s = root.S88.song, a = HS.at(s, track), g = a && s.micro?.[a.design]; if (!force && g === seen) return; seen = g; const by = new Map(HS.params(s, track).map((/** @type {{ key: string }} */ p) => [p.key, p]));
    const val = (/** @type {string} */ n) => { const p = by.get(keyOf(n)); if (!p) return mine.get(n)?.value ?? 0; scale.set(n, p.scale || 1); return p.value / (p.scale || 1); }; routes = Array.from({ length: ROUTES }, (_, i) => ({ i: i + 1, f: Math.round(val('from' + (i + 1))) - 1, t: Math.round(val('to' + (i + 1))) - 1, v: val('by' + (i + 1)) })); draw();
  };
  /** the crossing in the hand is set to V: by its own route, or by the first that is free */
  const set = (/** @type {number} */ v, /** @type {string} */ merge) => {
    const [f, t] = now, q = at(f, t) || routes.find(r => r.f < 0 || r.t < 0) || routes.find(r => r.v === 0); if (!q) { tell('All sixteen are in use', B.x + B.w / 2, B.y + 30); return; }
    const to = { ['from' + q.i]: v || held ? f + 1 : 0, ['to' + q.i]: v || held ? t + 1 : 0, ['by' + q.i]: v }; root.S88Keep?.stale(box);
    root.S88C.exec('track.knobs', { t: track, set: Object.fromEntries(Object.entries(to).map(([n, x]) => [keyOf(n), x * (scale.get(n) || 1)])) }, { label: `${face.name} ${FROM[f]} to ${TO[t]}`, merge }); const a = HS.at(root.S88.song, track); if (a && root.S88RackStudio) root.S88RackStudio.state.seen = root.S88.song.micro?.[a.design]; look(true);
  };
  const words = () => { const [x, y] = B.at(...now), v = at(...now)?.v || 0; tell(`${FROM[now[0]]} to ${TO[now[1]]} ${v > 0 ? '+' : ''}${Math.round(100 * v)}`, B.x + x, B.y + y - 16); };
  root.S88Hold.over(el, (/** @type {PointerEvent} */ ev) => {
    if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); const r = el.getBoundingClientRect(), k = r.width / B.w; now = B.of((ev.clientX - r.left) / k, (ev.clientY - r.top) / k); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); const was = at(...now)?.v || 0, y0 = ev.clientY, id = 'fever route ' + track + ' ' + ++count; let gone = false;
    const over = () => { held = false; tell(''); draw(); };
    if (!root.S88Hold.start(ev, { move: (/** @type {PointerEvent} */ e) => { const far = (y0 - e.clientY) / k; if (!gone && Math.abs(far) < 3) return; gone = true; let v = clamp(was + far / 90, -1, 1); if (Math.abs(v) < 0.03) v = 0; v = Math.round(v * 100) / 100; if (v !== (at(...now)?.v || 0)) set(v, id); words(); }, end: () => { const q = at(...now); held = false; if (gone && q && q.v === 0) set(0, id); over(); }, cancel: () => { over(); look(true); } })) return; held = true; draw(); words();
  });
  el.addEventListener('dblclick', () => { if (at(...now)) set(0, 'fever off ' + ++count); });
  el.addEventListener('focus', draw); el.addEventListener('blur', () => { tell(''); draw(); });
  /** @type {Map<string, [number, number]>} */ const WAYS = new Map([['ArrowRight', [1, 0]], ['ArrowLeft', [-1, 0]], ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]]); const NUDGE = new Map([['+', 0.05], ['=', 0.05], ['-', -0.05], ['PageUp', 0.25], ['PageDown', -0.25]]);
  el.addEventListener('keydown', ev => {
    const way = WAYS.get(ev.key), by = NUDGE.get(ev.key);
    if (way) { const [c, r] = G.phone ? [way[0], way[1]] : [way[1], way[0]]; now = [clamp(now[0] + c, 0, FROM.length - 1), clamp(now[1] + r, 0, TO.length - 1)]; draw(); words(); } else if (by) { set(Math.round(clamp((at(...now)?.v || 0) + by, -1, 1) * 100) / 100, 'fever key ' + track); words(); } else if (ev.key === 'Delete' || ev.key === 'Backspace') { if (at(...now)) set(0, 'fever off ' + ++count); } else return; ev.preventDefault(); ev.stopPropagation();
  });
  look(true); return () => { if (!held) look(); };
}

/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, [, , W, H] = G.box, at = G.box, X = (/** @type {number} */ u) => D.X0 + (D.X1 - D.X0) * u, one = (D.S1 - D.S0) / D.PER, left = (/** @type {number} */ i) => D.S0 + one * (i % D.PER) + 3, foot = (/** @type {number} */ i) => D.FOOT + D.LINE * Math.floor(i / D.PER);
  const hard = (/** @type {ClassicSceneReader} */ V, /** @type {number} */ i) => V.raw('force' + (i + 1)), long = (/** @type {ClassicSceneReader} */ V, /** @type {number} */ i) => V.raw('long' + (i + 1)), high = (/** @type {number} */ i, /** @type {number} */ v) => foot(i) + D.TALL * (1 - v);
  const used = (/** @type {ClassicSceneReader} */ V, /** @type {number} */ i) => i < Math.round(V.raw('arp_steps'));
  /** how much of pitch HZ the two filters let through, as they are set (for the picture in silence) */
  const passes = (/** @type {ClassicSceneReader} */ V, /** @type {number} */ hz) => { const f = [1, 2].map(n => { const w = hz / V.raw('cutoff' + n), k = 1.41 * 2 ** (-5 * V.raw('peak' + n)), re = 1 - w * w, d = Math.hypot(re, k * w), two = V.raw('steep' + n) >= 0.5 ? 1 / Math.sqrt(1 + w ** 4) : 1; return [two, w * w * two, k * w * two, Math.abs(re)].map(a => a / d)[Math.round(V.raw('type' + n))] ?? 1; }); return Math.round(V.raw('route')) === 0 ? (f[0] ?? 1) * (f[1] ?? 1) : 0.5 * ((f[0] ?? 1) + (f[1] ?? 1)); };
  const now = new Float32Array(VOICES * BANDS);
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-fv="wires"')}<i aria-hidden="true" style="position:absolute;left:${at[0]}px;top:${at[1]}px;width:${W}px;height:${H}px;background:linear-gradient(#140d3c,#0c0728);mix-blend-mode:screen;pointer-events:none"></i>${DP().shine(at, 'is-flat')}${DP().house('window', at)}`, tick(box, track, V) {
    const T = root.S88True, glow = DP().view(box.querySelector('[data-fv="wires"]'), 'wires', { w: W, h: H }), U = T.units(() => (T.sounds(track) ? { t: track } : null)); let was = '';
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { pause?: () => void }} */
    const each = (_seen, held) => {
      const said = T.sounds(track) ? U.said('FEVER') || U.said(NAME) : null, heat = V.raw('heat'), arp = V.raw('arp') >= 0.5, step = said ? Math.round(said[1] ?? -1) : -1; let moving = false;
      // (a thread heats at once and takes longer to go dark)
      for (let i = 0; i < VOICES; ++i) for (let j = 0; j < BANDS; ++j) {
        let to = 0; if (said) { const a = said[6 + 27 * i + 3 + j] ?? 0; to = a > 1e-5 ? clamp((20 * Math.log10(a) + 66) / 58) : 0; } else if (i === 6) { const hz = bandHz(j); to = hz < 90 ? 0 : clamp(0.72 + 0.24 * Math.log10(passes(V, hz) + 1e-4) * 1.6 - 0.05 * Math.log2(hz / 130)) * 0.72; }
        const k = i * BANDS + j, v = now[k] ?? 0, next = v + (to - v) * (to > v ? 0.55 : 0.16); if (Math.abs(next - v) > 0.004) moving = true; now[k] = Math.abs(next - to) < 0.004 ? to : next;
      }
      const freq = (/** @type {number} */ n) => { const g = said && (said[0] ?? 0) > 0 ? said[3 + n] ?? 0 : 0; return g > 0 ? Math.atan(g) * 2 * (said?.[5] || 48000) / Math.PI : V.raw('cutoff' + (n + 1)); }, f1 = freq(0), f2 = freq(1);
      const key = [heat.toFixed(3), step, arp, along(f1).toFixed(3), along(f2).toFixed(3), held, ...ALL.map(i => [hard(V, i), long(V, i), used(V, i)].map(Number).map(v => v.toFixed(2)).join())].join(); const same = key === was && !moving; was = key; if (!same || said) ++beat;
      glow.tick(beat, moving || Boolean(said), (/** @type {{ wire(at: number[], heat: number[], wide: number): void; bead(x: number, y: number, size: number): void }} */ pen) => {
        for (let i = 0; i < VOICES; ++i) {
          const y = D.TOP + D.BY * i, own = said ? said[6 + 27 * i + 1] ?? 0 : heat, loud = said ? (said[6 + 27 * i] ?? 0) : 0, rest = 0.05 + 0.22 * heat + (loud > 0 ? 0.16 * own : 0); /** @type {number[]} */ const p = [D.X0, y], /** @type {number[]} */ h = [rest]; // (each end is at its bead)
          for (let j = 0; j < 2 * BANDS - 1; ++j) { const k = (j & 1 ? j - 1 : j) / 2, of = (/** @type {number} */ n) => (n < 0 || n >= BANDS ? 0 : now[i * BANDS + n] ?? 0), even = (/** @type {number} */ n) => 0.5 * of(n) + 0.25 * (of(n - 1) + of(n + 1)), v = j & 1 ? 0.5625 * (even(k) + even(k + 1)) - 0.0625 * (even(k - 1) + even(k + 2)) : even(k); p.push(X(along(bandHz(j / 2))), y - D.RISE * v * v); h.push(clamp(rest + v * (0.62 + 0.38 * own))); } p.push(D.X1, y); h.push(rest); pen.wire(p, h, 2.1); pen.bead(D.X0 - 4, y, 8.5); pen.bead(D.X1 + 4, y, 8.5);
        }
        // the filters, where they are now, and the coil
        const lo = D.TOP + D.BY * (VOICES - 1) + 9; const x1 = X(along(f1)), x2 = X(along(f2)); pen.wire([x1, D.ONE + 13, x1, D.ONE + 24], [0.75, 0.45], 2.4); pen.wire([x2, lo, x2, D.TWO - 12], [0.75, 0.45], 2.4);
        const n = 34, tall = D.DOWN - D.UP, /** @type {number[]} */ c = [], /** @type {number[]} */ ch = []; for (let i = 0; i <= n; ++i) { const u = i / n; c.push(D.COIL + (i % 2 ? 7 : -7) * (i === 0 || i === n ? 0 : 1), D.DOWN - tall * u); ch.push(u <= heat + 0.02 ? 0.4 + 0.55 * heat : 0.06); } pen.wire(c, ch, 2.4); pen.bead(D.COIL, D.DOWN + 5, 9); pen.bead(D.COIL, D.UP - 5, 9);
        // the steps
        for (const i of ALL) { const l = clamp(long(V, i)), y = high(i, hard(V, i)), x = left(i), far = one - 6, is = i === step, on = used(V, i); if (l < 0.02) { pen.wire([x + far / 2 - 2, y, x + far / 2 + 2, y], [0.08, 0.08], 2); continue; } const h = !on ? 0.04 : is ? 1 : (arp ? 0.28 : 0.08) + 0.3 * hard(V, i) * (arp ? 1 : 0.3); pen.wire([x, y, x + far * l + (l > 0.97 ? 5 : 0), y], [h, h * (l > 0.97 ? 1 : 0.8)], is ? 4 : 3); }
      }, !!held);
    };
    let beat = 0; each.pause = () => glow.pause(); return each;
  } };
  /** @param {1 | 2} n @returns {ClassicSceneGrip} */ const grip = n => ({ id: 'cut' + n, say: 'Cutoff ' + n, x: 'cutoff' + n, hit: [26, 18], at: V => [X(along(V.raw('cutoff' + n))), n === 1 ? D.ONE : D.TWO], art: () => DP().tab(String(n), 32, 19), to: px => ({ ['cutoff' + n]: clamp((px - D.X0) / (D.X1 - D.X0)) }) });
  const made = S.make({ box: G.box, least: G.Z.finger / 2, edge: 15, light, art: () => '', grips: [grip(1), grip(2),
    { id: 'heat', say: 'Temperature', y: 'heat', hit: [20, 22], at: V => [D.HAND, D.DOWN - (D.DOWN - D.UP) * V('heat')], art: () => DP().ring('v', 11), to: (_px, py) => ({ heat: (D.DOWN - py) / (D.DOWN - D.UP) }) },
    ...ALL.map(/** @returns {ClassicSceneGrip} */ i => ({ id: 'step' + i, say: 'Step ' + (i + 1), y: 'force' + (i + 1), also: ['long' + (i + 1)], hit: [19, 17], at: V => [left(i) + one / 2 - 3, high(i, hard(V, i)) + 17], art: V => `<g opacity="${used(V, i) ? 1 : 0.34}">${DP().tab(long(V, i) < 0.02 ? '–' : 'v', D.TW, D.TH)}</g>`, to: (_px, py) => ({ ['force' + (i + 1)]: 1 - (py - 17 - foot(i)) / D.TALL }), press: V => ({ ['long' + (i + 1)]: LENGTH[(LENGTH.findIndex(l => l >= long(V, i) - 0.05) + 1) % LENGTH.length] ?? 0.5 }) }))] });
  /** @type {ClassicSceneInstance} */
  const both = { light, still: made.still, tick(box, track, face, hand) { const a = made.tick(box, track, face, hand), b = crossing(box, track, face, G), t = () => { a(); b(); }; t.pause = () => ('pause' in a && typeof a.pause === 'function' ? a.pause() : undefined); return t; } }; return both;
}
const KEY = { as: 'key' }, osc = /** @returns {ClassicControlSpec[]} */ (/** @type {number} */ n) => [['kind' + n, '', { as: 'pick', words: ['SAW', 'SWARM', 'DRAWN'], tips: ['A saw, or a pulse', 'Up to nine saws at once', 'A wave drawn from 64 partials'] }], ['table' + n, 'DRAWING', { names: WAVES, now: 1 }], ['wave' + n, 'WAVE'], ['width' + n, 'WIDTH'], ['saws' + n, 'SAWS'], ['semi' + n, 'TUNE'], ['fine' + n, 'FINE'], ['vol' + n, 'LEVEL']];
const filter = /** @returns {ClassicControlSpec[]} */ (/** @type {number} */ n) => [['type' + n, 'KIND', { names: ['LOW', 'HIGH', 'BAND', 'NOTCH'] }], ['cutoff' + n, 'CUTOFF', { r: 19, R: 24 }], ['peak' + n, 'PEAK'], ['opens' + n, 'ENV 2'], ['keys' + n, 'KEYS'], ['steep' + n, '24 DB', KEY]];
const env = /** @returns {ClassicControlSpec[]} */ (/** @type {number} */ n) => ['attack', 'decay', 'sustain', 'release'].map(/** @returns {ClassicControlSpec} */ k => [k + n, (k[0] || '').toUpperCase()]), lfo = /** @returns {ClassicControlSpec[]} */ (/** @type {number} */ n) => [['lfo' + n + '_rate', 'RATE'], ['lfo' + n + '_shape', 'SHAPE', { names: ['SINE', 'TRI', 'SAW', 'SQR', 'STEP', 'DRIFT'] }], ['lfo' + n + '_beat', 'BEAT', KEY], ['lfo' + n + '_again', 'KEY', KEY]];
root.S88ClassicLay.define(NAME, { name: 'FEVER', face: 'geo', ink: ROSE, knob: '#2c2453', point: '#ff8a66', model: 'dome', wheel: HOT, key: '#3a3068', keyInk: ROSE, lit: HOT, litInk: '#26090a', made: true, scene,
  list: 'fever fever-fathom fever-parley fever-icework fever-long-road fever-sawmill fever-warehouse fever-gatehouse fever-slow-thaw fever-night-service fever-gristle fever-brownout fever-underpass fever-tinsmith fever-high-noon fever-papercut'.split(' '),
  groups: {
    heat: ['TEMPERATURE', [['heat', 'HEAT', { r: 24, R: 28, cap: HOT, point: '#26090a' }], ['hot_spread', 'SPREAD'], ['hot_drive', 'DRIVE'], ['hot_short', 'SHORTEN'], ['hot_reach', 'REACH'], ['hot_open', 'OPEN'], ['sweat', 'SWEAT', { cap: HOT, point: '#26090a' }]]],
    one: ['ONE', osc(1)], two: ['TWO', osc(2)], between: ['BETWEEN', [['synced', 'SYNC', KEY], ['fm', 'FM'], ['ring', 'RING']]],
    three: ['THREE', [['kind3', 'KIND', { names: ['SAW', 'SQR', 'SINE', 'COPY'] }], ['semi3', 'TUNE'], ['fine3', 'FINE'], ['vol3', 'LEVEL']]], sub: ['SUB', [['sub_shape', 'ROUND', KEY], ['sub', 'LEVEL']]], noise: ['NOISE', [['color', 'COLOR'], ['noise', 'LEVEL']]],
    first: ['FILTER 1', filter(1)], second: ['FILTER 2', filter(2)], shape: ['SHAPE', [['route', 'ROUTE', { names: ['ROW', 'SIDE', 'SPLIT', 'EARS'] }], ['balance', 'BALANCE'], ['shape', 'BEND', { names: ['SOFT', 'HARD', 'FOLD', 'TURN', 'BITS', 'RATE'] }], ['drive', 'DRIVE', { r: 18, R: 22 }]]],
    env1: ['ENV 1 LOUDNESS', env(1)], env2: ['ENV 2 FILTERS', env(2)], env3: ['ENV 3', env(3)], lfo1: ['LFO 1', lfo(1)], lfo2: ['LFO 2', lfo(2)], lfo3: ['LFO 3', lfo(3)],
    arp: ['ARPEGGIO', [['arp', 'WAY', { names: ['OFF', 'UP', 'DOWN', 'BOTH', 'PLAYED', 'ANY', 'CHORD'] }], ['arp_rate', 'STEP', { names: ['1/4', '1/8.', '1/8', '1/12', '1/16', '1/24', '1/32'] }], ['arp_octaves', 'OCTAVES'], ['arp_gate', 'GATE'], ['arp_swing', 'SWING'], ['arp_steps', 'STEPS'], ['hold', 'HOLD', KEY]]],
    chorus: ['CHORUS', [['chorus', 'MIX'], ['chorus_rate', 'RATE']]], phaser: ['PHASER', [['phaser', 'MIX'], ['phaser_rate', 'RATE'], ['phaser_back', 'AGAIN']]], delay: ['DELAY', [['delay', 'MIX'], ['delay_time', 'TIME', { names: ['1/16', '1/12', '1/8', '1/6', '1/8.', '1/4', '1/4.', '1/2'] }], ['delay_back', 'AGAIN'], ['delay_tone', 'TONE']]], room: ['ROOM', [['room', 'MIX'], ['room_size', 'SIZE']]],
    play: ['PLAY', [['play', 'VOICES', { names: ['TWELVE', 'ONE', 'TIED'] }], ['glide', 'GLIDE'], ['tune', 'TUNE'], ['apart', 'APART'], ['touch', 'TOUCH'], ['volume', 'VOLUME', { r: 18, R: 22 }]]], wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }], ['wheel', 'WHEEL', { as: 'wheel', name: 'second wheel' }]]],
    bar: ['WHAT MOVES WHAT', [['from1', '', { as: 'place', w: 354, h: 540 }]]],
  },
  desk: { w: 1290, h: 1036, draw: [20, 52, 640, 300], areas: [[20, 366, 1250, 528, ['one two', 'between three sub noise heat', 'first shape second play', 'env1 env2 env3 lfo1 lfo2 lfo3', 'arp chorus phaser delay room']], [20, 906, 126, 122, ['wheels']]], keys: { x: 166, y: 906, low: 24, high: 108, white: '#f3e6e2', black: '#17112f' } },
  phone: { h: 366, order: ['heat', 'one', 'two', 'between sub noise', 'three', 'first', 'second', 'shape', 'env1', 'env2', 'env3', 'lfo1', 'lfo2', 'lfo3', 'bar', 'arp', 'chorus phaser', 'delay', 'room', 'play', 'wheels'] },
  body: (P, _face, G) => { const B = bar(G); return P.plate(0, 0, G.w, G.h, NIGHT, 'satin', 6, 'cl-body') + P.plate(B.x, B.y, B.w, B.h, DEEP, 'satin', 4, 'cl-inset') + (G.phone ? '' : P.plate(154, 900, 1116, 128, BLACK, 'satin', 8, 'cl-inset')); },
  print: (P, _face, G) => { const B = bar(G), rows = G.phone ? TO : FROM, cols = G.phone ? FROM : TO, size = G.phone ? 10.2 : 8.8; return rows.map((t, i) => P.word(t, B.x + B.left - 4, B.y + B.top + B.rh * (i + 0.5) + size * 0.5, { size, track: 0.04, anchor: 'end' })).join('') + cols.map((t, i) => { const lines = G.phone ? 3 : 2, x = B.x + B.left + B.cw * (i + 0.5), y = B.y + 14 + 13 * (i % lines); return P.word(t, x, y, { size, track: 0.02 }); }).join(''); },
  over: (_P, _face, _o, G) => barHtml(G) });
})(typeof window !== 'undefined' ? window : globalThis);
