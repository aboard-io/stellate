// CASCADE's panel (ui/kit/drum-bench.js): eight falls. A drum falls from its lip to its pool, and so does its pitch: how high the lip stands
// is how far it falls, where the pool lies is where it comes to rest, and how wide the pool is is how long it is heard. The spray is
// its noise. After the drum synthesiser of 1981 with a module a drum (docs/CLONES.md).
(function (root) {
'use strict';
const TAU = Math.PI * 2, ORDER = [0, 1, 2, 6, 5, 3, 4, 7], TINT = ['#c65f45', '#d99a57', '#7fae92', '#c9cf9c', '#a9b98a', '#4f8d7c', '#64a08a', '#eadfb8'], name = k => root.S88DrumMachines.defs.cascade.voices[k][0], wide = c => c.w / 8, deep = c => (c.h * .5 - 68) / 10;
const at = (c, k) => { const i = ORDER.indexOf(k), x = (i + .5) * wide(c), pool = c.h * (.86 - .036 * c.knob(name(k), 'TUNE')), fall = 46 + c.knob(name(k), 'BEND') * deep(c); /* (a finger's height at the least: its two hands stand on its lip and its pool) */ return { x, pool, lip: pool - fall, r: 5 + c.knob(name(k), 'DECAY') * wide(c) * .041 }; };
/** the side of the pool its hand is on: the one towards the middle */
const side = k => (ORDER.indexOf(k) < 4 ? 1 : -1);
root.S88DrumBench.make('cascade', { face: 'wide', case: '#d9d1bd', finish: 'satin', ink: '#24372f', level: '#c65f45', knob: '#2f5146', point: '#f0ead8', on: '#f0a37f', keys: '#f3eddd', colours: ['#c9d3bb', '#c9d3bb', '#c9d3bb', '#c9d3bb'], order: ORDER, model: 'tall', step: i => i % 4 * 6,
  picture: { h: 360, small: 236,
    print: (P, w, h) => `<g style="--pt-ink:#f6efdd">${ORDER.map((k, i) => P.word(root.S88DrumMachines.defs.cascade.voices[k][1], (i + .5) * w / 8, h - 6, { size: 9.2, track: .1 })).join('')}</g>`,
    draw(g, c) {
      const { w, h } = c, W = wide(c), back = g.createLinearGradient(0, 0, 0, h); back.addColorStop(0, '#f0e3c8'); back.addColorStop(1, '#b9c4a4'); g.fillStyle = back; g.fillRect(0, 0, w, h);
      for (const k of ORDER) {
        const { x, pool, lip, r } = at(c, k), held = k === c.voice, age = c.hit(k) / 1000, ring = .08 + c.knob(name(k), 'DECAY') * .12, up = c.still ? 0 : Math.exp(-age / ring), snap = c.knob(name(k), 'SNAP'), tone = c.knob(name(k), 'TONE'), col = TINT[k], ww = W * .2 * (1.15 - snap * .07);
        // the rock it falls over
        g.fillStyle = held ? '#8f9a7a' : '#a8ad92'; g.beginPath(); g.moveTo(x - W * .47, h); g.lineTo(x - W * .47, lip + 7); g.lineTo(x - W * .3, lip); g.lineTo(x + W * .3, lip); g.lineTo(x + W * .47, lip + 7); g.lineTo(x + W * .47, h); g.fill(); g.fillStyle = 'rgba(30,52,44,.72)'; g.fillRect(x - W * .36, lip + 5, W * .72, h - lip);
        // the water: as bright as the drum is loud, and thin where it is mostly noise
        const water = g.createLinearGradient(0, lip, 0, pool); water.addColorStop(0, col); water.addColorStop(1, 'rgba(235,248,255,.9)'); g.globalAlpha = .62 + .35 * up; g.fillStyle = water; g.beginPath(); g.moveTo(x - ww, lip - 2); g.lineTo(x + ww, lip - 2); g.lineTo(x + ww * .75, pool); g.lineTo(x - ww * .75, pool); g.fill(); g.globalAlpha = 1;
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; for (const s of [-.45, 0, .45]) { g.beginPath(); g.moveTo(x + s * ww * 1.5, lip); g.lineTo(x + s * ww * 1.2, pool); g.stroke(); }
        g.fillStyle = col; g.globalAlpha = .35 + .5 * up; g.beginPath(); g.ellipse(x, pool, r, 3 + r * .16, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = held ? '#fff' : 'rgba(230,244,255,.55)'; g.lineWidth = held ? 1.8 : 1; g.stroke();
        for (let i = 0, n = Math.round(snap * 4.5); i < n; ++i) { const a = i * 2.399, q = .35 + (i * .618 % 1) * .8, rise = 5 + (1 + tone * .32) * 5 * q + up * 9 * q; g.fillStyle = `rgba(235,248,255,${(.3 + .6 * up).toFixed(2)})`; g.fillRect(x + Math.cos(a) * W * .4 * q, pool - Math.abs(Math.sin(a)) * rise, 1.7, 1.7); }
        // the drop: where its pitch is now
        if (up > .02 && age < 3) { const y = pool - (pool - lip) * Math.exp(-age / (.02 + ring * .28)), l = g.createRadialGradient(x, y, 0, x, y, 13); l.addColorStop(0, `rgba(255,255,255,${up.toFixed(2)})`); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x - 13, y - 13, 26, 26); }
      }
    },
    // (the fall in hand, and no other: a press on another takes it up)
    hands: c => { if (c.voice < 0) return []; const { x, pool, lip, r } = at(c, c.voice); return [{ id: 'lip', x, y: lip, way: 'up', held: true }, { id: 'pool', x: x + side(c.voice) * r, y: pool, way: 'both', held: true }]; },
    grab(c, h) {
      const k = c.voice, v = name(k), { x, pool } = at(c, k), id = 'fall ' + c.grip;
      return { move(u, w) { c.set(h.id === 'lip' ? [[v, 'BEND', (pool - w - 46) / deep(c)]] : [[v, 'TUNE', (.86 - w / c.h) / .036], [v, 'DECAY', (side(k) * (u - x) - 5) / (wide(c) * .041)]], v, id); }, up() { if (!c.playing) c.pick(k); } };
    },
    tap(c, x) { c.pick(ORDER[Math.max(0, Math.min(7, Math.floor(x / wide(c))))]); } } });
})(typeof window !== 'undefined' ? window : globalThis);
