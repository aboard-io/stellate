// MAYFLY's panel (ui/kit/drum-bench.js): a little box of silver-green plastic with a window in it, and behind the window a grid of
// blue-green phosphor (ui/kit/display.js, docs/DISPLAYS.md). A drum is rings on the grid: how far they reach is how long the drum rings,
// and how close they lie is how high it is; when it is struck a front runs out along them and what it leaves dies away as the drum does. Over
// them stand the six square waves of the cymbal, orange, each as wide as its own period: pulled apart they part in pitch, and they run
// while a hat or the cymbal sounds. The names and the sixteen steps under them are cut in the glass. After the small analogue machine of 1981 (docs/CLONES.md).
(function (root) {
'use strict';
const RINGS = [[0, 'BD'], [1, 'SD'], [2, 'CP'], [5, 'LT'], [6, 'HT']], METAL = [['CLOSED HAT', 3], ['OPEN HAT', 4], ['CYMBAL', 7]], HZ = [245, 306, 365, 415, 437, 619], TAU = Math.PI * 2;
const name = k => root.S88DrumMachines.defs.mayfly.voices[k][0], in10 = v => Math.max(0, Math.min(10, v)), isMetal = k => METAL.some(q => q[1] === k), pit = phone => (phone ? 4 : 5.3);
/** the drums stand on one line, a fifth of the glass each. FAR px for a mark of DECAY, RISE for one of TUNE */
const lay = c => (c.phone ? { far: 1.7, rise: 2.6, line: 121, least: 15, top: 35, tall: 36, foot: 197, names: 184 } : { far: 3.6, rise: 6, line: 216, least: 20, top: 70, tall: 70, foot: 344, names: 329 });
const spot = (c, k) => { const L = lay(c), i = RINGS.findIndex(q => q[0] === k); return [c.w * (i + 0.5) / 5 - (c.phone ? 8 : 7), L.line - (k === 2 ? 0 : (c.knob(name(k), 'TUNE') - 5) * L.rise)]; }, reach = (c, k) => lay(c).least + c.knob(name(k), 'DECAY') * lay(c).far;
/** the six: where each stands, along and up */
const six = c => { const L = lay(c), t = c.knob('CYMBAL', 'TUNE'), a = c.knob('CYMBAL', 'APART'); return HZ.map((hz, i) => [c.w / 2 + (i - 2.5) * c.w * (0.100 + 0.0060 * a), L.top - (t - 5) * (c.phone ? 1.7 : 3.4), hz * 2 ** ((t - 5) / 8 + (i - 2.5) * a * 0.012)]); };
const TIP = c => (c.phone ? 15 : 27);
root.S88DrumBench.make('mayfly', { face: 'square', case: '#b2bca0', ink: '#23301f', finish: 'moulded', level: '#7a5478', knob: '#eef0dc', point: '#23301f', on: '#f2d75c', keys: '#eef0dc', colours: ['#e3e8cd', '#cfd8b8', '#e3e8cd', '#cfd8b8'], made: true,
  dials: { r: 19, w: 164, h: 128, across: 3 },
  picture: { h: 366, small: 214,
    light: { kind: 'grid', house: 'lens',
      o(w, h, phone) {
        const L = lay({ phone }), size = phone ? 8.8 : 10.2, step = (w - 24) / 16, words = root.S88Type.use('square', () => RINGS.map(([, t], i) => ({ d: root.S88Type.draw(t, { x: w * (i + 0.5) / 5 - (phone ? 8 : 7), y: L.names, size, track: 0.12, anchor: 'middle' }).d, pen: phone ? 1.4 : 1.6 })));
        return { cols: Math.round(w / pit(phone)), rows: Math.round((L.names - size - 5) / pit(phone)), tall: L.names - size - 5, segments: [...words, ...Array.from({ length: 16 }, (_, i) => `M${(12 + i * step + 1.5).toFixed(1)},${L.foot}h${(step - 3 - (i % 4 === 3 ? 3 : 0)).toFixed(1)}v${phone ? 6 : 7}H${(12 + i * step + 1.5).toFixed(1)}z`)] };
      },
      put(c, cells, seg) {
        const p = pit(c.phone), L = lay(c), cols = Math.round(c.w / p), rows = Math.round((L.names - (c.phone ? 8.8 : 10.2) - 5) / p), px = c.w / cols, py = (L.names - (c.phone ? 8.8 : 10.2) - 5) / rows, light = (x, y, v, o) => { if (x < 0 || y < 0 || x >= cols || y >= rows) return; const i = 2 * (x + y * cols) + o; if (v > cells[i]) cells[i] = v; };
        RINGS.forEach(([k], n) => {
          const [x, y] = spot(c, k), R = reach(c, k), tune = k === 2 ? 5 : c.knob(name(k), 'TUNE'), gap = (c.phone ? 9.5 : 15) - tune * (c.phone ? 0.36 : 0.62), age = c.hit(k) / 1000, life = 0.12 + c.knob(name(k), 'DECAY') * 0.09, up = c.still ? 0 : Math.exp(-age / life * 1.1), front = R * Math.min(1.15, age / Math.min(0.32, life) * 1.05), mine = c.voice === k;
          const x0 = Math.max(0, Math.floor((x - R) / px) - 1), x1 = Math.min(cols - 1, Math.ceil((x + R) / px) + 1), y0 = Math.max(0, Math.floor((y - R) / py) - 1), y1 = Math.min(rows - 1, Math.ceil((y + R) / py) + 1);
          for (let r = y0; r <= y1; ++r) for (let q = x0; q <= x1; ++q) { const d = Math.hypot((q + 0.5) * px - x, (r + 0.5) * py - y); if (d > R + px * 0.5) continue; const wave = 0.5 + 0.5 * Math.cos((d - R) / gap * TAU), rest = Math.max(0, wave - 0.35) * (mine ? 0.72 : 0.46), hot = up > 0.01 && d < front + px ? up * (0.92 * Math.exp(-(((d - front) / (px * 1.3)) ** 2)) + 0.85 * Math.max(0, wave - 0.2) * Math.exp(-(front - d) / R * 0.9)) : 0; light(q, r, Math.min(1, rest + hot), 0); }
          seg[2 * (n + 1)] = Math.min(1, (mine ? 0.75 : 0.38) + 0.6 * up);
        });
        // the six square waves, one under the other's side: a period high as the wave is long, and running while they sound
        const age = Math.min(...METAL.map(([, k]) => c.hit(k))) / 1000, long = 0.10 + 0.07 * c.knob(age * 1000 === c.hit(3) ? 'CLOSED HAT' : age * 1000 === c.hit(4) ? 'OPEN HAT' : 'CYMBAL', 'DECAY'), beat = c.still ? 0 : Math.exp(-age / long), mine = isMetal(c.voice), wide = c.phone ? 1 : 2;
        for (const [x, y, hz] of six(c)) { const q = Math.round(x / px - 0.5), top = Math.max(1, Math.round((y - L.tall / 2) / py)), foot = Math.round((y + L.tall / 2) / py), long_ = 2600 / hz, go = beat > 0.02 ? age * 60 / long_ : 0; let was = null; for (let r = top; r <= foot; ++r) { const side = ((r - top) / long_ + go) % 1 < 0.5 ? -wide : wide, v = (mine ? 0.85 : 0.6) + 0.5 * beat; light(q + side, r, v, 1); if (was != null && was !== side) for (let s = -wide; s <= wide; ++s) light(q + s, r, v, 1); was = side; } }
        for (let i = 0; i < 16; ++i) { const s = 2 * (i + 6), from = Math.floor(Math.max(0, c.state.page || 0)) * 16, has = c.pat && c.pat.notes.some(q => q.s === from + i && q.n === c.voice), now = c.step === from + i; seg[s] = now ? 1 : has ? 0.62 : i % 4 ? 0.10 : 0.2; if (has && !now) { seg[s] = 0; seg[s + 1] = 0.72; } }
      } },
    // (the six: along, how far apart; up, how high. The hats and the cymbal are the same six)
    hands: c => { const [x, y] = six(c)[5]; return [...RINGS.map(([k]) => { const [u, v] = spot(c, k); return { id: k, x: u + reach(c, k), y: v, way: k === 2 ? 'across' : 'both', held: c.voice === k }; }), { id: 'swarm', x: x + TIP(c), y, way: 'both', held: isMetal(c.voice) }]; },
    grab(c, h) {
      const L = lay(c);
      if (h.id === 'swarm') {
        if (!isMetal(c.voice)) c.pick(7); const was = METAL.map(([v]) => c.knob(v, 'TUNE')), id = 'swarm ' + c.grip;
        return { move(u, v) { const wide = in10(((u - TIP(c) - c.w / 2) / 2.5 / c.w - 0.100) / 0.0060), up = in10(5 + (L.top - v) / (c.phone ? 1.7 : 3.4)) - was[2]; c.set(METAL.flatMap(([q], i) => [[q, 'APART', wide], [q, 'TUNE', was[i] + up]]), 'SWARM', id); } };
      }
      const k = h.id, v = name(k), [x] = spot(c, k), id = 'ring ' + c.grip; if (c.voice !== k) c.pick(k);
      return { move(u, w) { c.set([[v, 'DECAY', (u - x - L.least) / L.far], ...(k === 2 ? [] : [[v, 'TUNE', 5 + (L.line - w) / L.rise]])], v, id); }, up() { if (!c.playing) c.pick(k); } };
    },
    tap(c, x, y) { c.pick(y < lay(c).top + lay(c).tall * 0.6 ? 7 : RINGS.map(([k]) => { const [u, v] = spot(c, k); return [Math.hypot(x - u, (y - v) * 0.5), k]; }).sort((a, b) => a[0] - b[0])[0][1]); } } });
})(typeof window !== 'undefined' ? window : globalThis);
