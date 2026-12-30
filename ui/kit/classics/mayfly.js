// MAYFLY's panel (ui/kit/drum-bench.js): a little box of silver-green plastic with a window in it, and behind the window a grid of
// blue-green phosphor (ui/kit/display.js, docs/DISPLAYS.md). A drum is rings on the grid: how far they reach is how long the drum rings,
// and how close they lie is how high it is; when it is struck a front runs out along them and what it leaves dies away as the drum does. Over
// them run the six square waves of the hats and the cymbal, orange, one above the other, each as long as its own period is: pulled apart
// they part in pitch, and they move while one of the three sounds, the one that is heard. Under each drum, clear of its rings, is what a
// hand takes; the names and the sixteen steps under them are cut in the glass. After the small analogue machine of 1981 (docs/CLONES.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {Array<[number, string]>} */
const RINGS = [[0, 'KICK'], [1, 'SNARE'], [2, 'CLAP'], [5, 'LOW TOM'], [6, 'HIGH TOM']];
/** @type {Array<[string, number, number]>} */
const METAL = [['CLOSED HAT', 3, 0.045], ['OPEN HAT', 4, 0.30], ['CYMBAL', 7, 0.70]];
const HZ = [245, 306, 365, 415, 437, 619], MID = 384, TAU = Math.PI * 2;
/** @param {number} k @returns {string} */
const name = k => root.S88DrumMachines.defs.mayfly.voices[k][0];
/** @param {number} k */
const isMetal = k => METAL.some(q => q[1] === k);
/** @param {boolean} phone */
const pit = phone => (phone ? 4 : 5.3);
/** a drum's rings: their middle at LINE, LEAST and FAR px a mark of DECAY out. Its handle's middle at HAND, WIDE px a mark of DECAY and RISE one of TUNE.
 *  the six: from TOP, in ACROSS columns, LONG dots times Hz; their handle PAD from the right, AT down, OVER px a mark of APART and UP one of TUNE */
const LAY = { desk: { least: 16, far: 4, line: 203, hand: 289, wide: 5.6, rise: 2.8, top: 2, across: 1, long: 7000, end: 88, pad: 44, at: 70, over: 3.2, up: 6, foot: 344, names: 329, size: 10.2 }, phone: { least: 11, far: 1.9, line: 88, hand: 144, wide: 2.4, rise: 2.5, top: 1, across: 2, long: 6000, end: 74, pad: 36, at: 34, over: 2.4, up: 2, foot: 197, names: 184, size: 8.8 } };
/** @param {{ phone: boolean }} c */
const lay = c => (c.phone ? LAY.phone : LAY.desk);
/** @param {typeof LAY.desk} L */
const tall = L => L.names - L.size - 5;
/** @param {DrumBenchContext} c @param {number} k */
const middle = (c, k) => c.w * (RINGS.findIndex(q => q[0] === k) + 0.5) / 5;
/** @param {DrumBenchContext} c @param {number} k */
const reach = (c, k) => lay(c).least + c.knob(name(k), 'DECAY') * lay(c).far;
/** where a drum's handle is, under its rings @param {DrumBenchContext} c @param {number} k @returns {[number, number]} */
const spot = (c, k) => { const L = lay(c), v = name(k); return [middle(c, k) + (c.knob(v, 'DECAY') - 5) * L.wide, L.hand - (k === 2 ? 0 : (c.knob(v, 'TUNE') - 5) * L.rise)]; };
/** the six oscillators of a hat or the cymbal, as the engine has them: an octave of TUNE either way, and APART from their middle @param {DrumBenchContext} c @param {string} v */
const six = (c, v) => HZ.map(hz => MID * (hz / MID) ** (1 + 0.16 * c.knob(v, 'APART')) * 2 ** (c.knob(v, 'TUNE') / 5 - 1));
/** the one of the three that is in hand, and the one that is heard, if one is */
/** @param {DrumBenchContext} c @returns {[string, number, number]} */
const chosen = c => METAL.find(q => q[1] === c.voice) ?? METAL[2] ?? ['CYMBAL', 7, 0.70];
/** @param {DrumBenchContext} c @returns {[[string, number, number], number]} */
const heard = c => METAL.map(q => /** @type {[[string, number, number], number]} */ ([q, c.hit(q[1])])).sort((a, b) => a[1] - b[1])[0] ?? [chosen(c), 1e9];
/** @param {DrumBenchContext} c @param {[string, number, number]} q */
const falls = (c, q) => q[2] / 2.3 * 6 ** (c.knob(q[0], 'DECAY') / 5 - 1);
/** @param {DrumBenchContext} c @returns {[number, number]} */
const pad = c => { const L = lay(c), v = chosen(c)[0]; return [c.w - L.pad + (c.knob(v, 'APART') - 5) * L.over, L.at - (c.knob(v, 'TUNE') - 5) * L.up]; };
root.S88DrumBench.make('mayfly', { face: 'square', case: '#b2bca0', ink: '#23301f', finish: 'moulded', level: '#7a5478', knob: '#eef0dc', point: '#23301f', on: '#f2d75c', keys: '#eef0dc', colours: ['#e3e8cd', '#cfd8b8', '#e3e8cd', '#cfd8b8'], made: true,
  dials: { r: 19, w: 164, h: 128, across: 3 },
  picture: { h: 366, small: 214,
    light: { kind: 'grid', house: 'lens',
      o(w, _h, phone) {
        const L = lay({ phone }), step = (w - 24) / 16, words = root.S88Type.use('square', () => RINGS.map(([, t], i) => ({ d: root.S88Type.draw(t, { x: w * (i + 0.5) / 5, y: L.names, size: L.size, track: phone ? 0.04 : 0.12, anchor: 'middle' }).d, pen: phone ? 1.4 : 1.6 })));
        return { cols: Math.round(w / pit(phone)), rows: Math.round(tall(L) / pit(phone)), tall: tall(L), segments: [...words, ...Array.from({ length: 16 }, (_, i) => `M${(12 + i * step + 1.5).toFixed(1)},${L.foot}h${(step - 3 - (i % 4 === 3 ? 3 : 0)).toFixed(1)}v${phone ? 6 : 7}H${(12 + i * step + 1.5).toFixed(1)}z`)] };
      },
      put(c, cells, seg) {
        const L = lay(c), p = pit(c.phone), cols = Math.round(c.w / p), rows = Math.round(tall(L) / p), px = c.w / cols, py = tall(L) / rows;
        RINGS.forEach(([k], n) => {
          const x = middle(c, k), y = L.line, R = reach(c, k), tune = k === 2 ? 5 : c.knob(name(k), 'TUNE'), gap = c.phone ? 12.5 - tune * 0.42 : 19 - tune * 0.75, age = c.hit(k) / 1000, life = 0.12 + c.knob(name(k), 'DECAY') * 0.09, up = c.still ? 0 : Math.exp(-age / life * 1.1), front = R * Math.min(1.15, age / Math.min(0.32, life) * 1.05), mine = c.voice === k, hot = up > 0.01, top = mine ? 0.86 : 0.58;
          const x0 = Math.max(0, Math.floor((x - R) / px) - 1), x1 = Math.min(cols - 1, Math.ceil((x + R) / px) + 1), y0 = Math.max(0, Math.floor((y - R) / py) - 1), y1 = Math.min(rows - 1, Math.ceil((y + R) / py) + 1), out = (R + px * 0.5) ** 2;
          for (let r = y0; r <= y1; ++r) { const b = (r + 0.5) * py - y; for (let q = x0; q <= x1; ++q) {
            const a = (q + 0.5) * px - x, dd = a * a + b * b; if (dd > out) continue; const d = Math.sqrt(dd), wave = 0.5 + 0.5 * Math.cos((d - R) / gap * TAU); let v = Math.max(0, wave - 0.3) * 1.43 * top;
            if (hot && d < front + px) { const o = (d - front) / (px * 1.3); v += up * (0.92 * Math.exp(-o * o) + 0.85 * Math.max(0, wave - 0.2) * Math.exp(-(front - d) / R * 0.9)); }
            const i = 2 * (q + r * cols); if (v > (cells[i] ?? 0)) cells[i] = Math.min(1, v); } }
          seg[2 * (n + 1)] = Math.min(1, (mine ? 0.8 : 0.45) + 0.6 * up);
        });
        // the six square waves: a period is as long as the wave is, and they run at one speed while they are heard, and slow as they die away
        const [last, ago] = heard(c), beat = c.still ? 0 : Math.exp(-ago / 1000 / falls(c, last)), on = beat > 0.03, which = on && c.hold !== 'swarm' ? last : chosen(c), level = (on || isMetal(c.voice) ? 0.80 : 0.55) + 0.4 * (on ? beat : 0), wide = Math.floor((c.w - L.end) / px / L.across);
        c.gone = (c.gone || 0) + (on ? Math.min(0.1, (c.now - (c.ran || c.now)) / 1000) * 34 * Math.min(1, beat * 3) : 0); c.ran = c.now;
        six(c, which[0]).forEach((hz, i) => {
          const long = Math.max(5, L.long / hz), y = L.top + Math.floor(i / L.across) * 4, x = 2 + i % L.across * wide; let was = -1;
          for (let q = 0; q < wide - 2; ++q) { const t = (q + (c.gone ?? 0)) / long, high = t - Math.floor(t) < 0.5 ? 0 : 2, at = 2 * (x + q + (y + high) * cols) + 1; cells[at] = level; if (was >= 0 && was !== high) for (let r = 0; r < 3; ++r) cells[2 * (x + q + (y + r) * cols) + 1] = level; was = high; }
        });
        for (let i = 0; i < 16; ++i) { const s = 2 * (i + 6), from = Math.floor(Math.max(0, c.state.page || 0)) * 16, has = c.pat && c.pat.notes.some(q => q.s === from + i && q.n === c.voice), now = c.step === from + i; seg[s] = now ? 1 : has ? 0 : i % 4 ? 0.10 : 0.2; if (has && !now) seg[s + 1] = 0.72; }
      } },
    // (the six: along, how far apart; up, how high. The hats and the cymbal are the same six)
    hands: c => { const [x, y] = pad(c); return [...RINGS.map(([k]) => { const [u, v] = spot(c, k); return /** @type {DrumBenchHand} */ ({ id: k, x: u, y: v, way: k === 2 ? 'across' : 'both', held: c.voice === k }); }), { id: 'swarm', x, y, way: 'both', held: isMetal(c.voice) }]; },
    grab(c, h) {
      const L = lay(c);
      if (h.id === 'swarm') {
        // (all three go as far as the hand does, each from where it is: what one is from another stays. Up is TUNE alone and across APART alone, until the hand has clearly gone both ways)
        const was = METAL.map(([v]) => /** @type {[number, number]} */ ([c.knob(v, 'APART'), c.knob(v, 'TUNE')])), id = 'swarm ' + c.grip, goes = [false, false]; if (!isMetal(c.voice)) c.pick(7);
        return { move(u, v) { const by = /** @type {[number, number]} */ ([u - h.x, h.y - v]); by.forEach((d, i) => { if (Math.abs(d) >= 4) goes[i] = true; }); const set = /** @type {Array<[string, string, number]>} */ ([]); METAL.forEach(([q], i) => { const w0 = was[i] ?? [0, 0]; if (goes[0]) set.push([q, 'APART', w0[0] + by[0] / L.over]); if (goes[1]) set.push([q, 'TUNE', w0[1] + by[1] / L.up]); }); c.set(set, 'SWARM', id); } };
      }
      const k = Number(h.id), v = name(k), x = middle(c, k), id = 'ring ' + c.grip; if (c.voice !== k) c.pick(k);
      return { move(u, w) { const set = /** @type {Array<[string, string, number]>} */ ([[v, 'DECAY', 5 + (u - x) / L.wide]]); if (k !== 2) set.push([v, 'TUNE', 5 + (L.hand - w) / L.rise]); c.set(set, v, id); }, up() { if (!c.playing) c.pick(k); } };
    },
    tap(c, x, y) { c.pick(y < lay(c).line - lay(c).least - 10 * lay(c).far ? chosen(c)[1] : (RINGS[Math.max(0, Math.min(4, Math.floor(x / c.w * 5)))]?.[0] ?? 0)); } } });
})(typeof window !== 'undefined' ? window : globalThis);
