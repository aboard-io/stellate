// CASCADE's panel (ui/kit/drum-bench.js): eight falls. A drum falls from its lip to its pool, and so does its pitch: how high the lip stands
// is how far it falls, where the pool lies is where it comes to rest, and how wide the pool is is how long it is heard. The spray is
// its noise. After the drum synthesiser of 1981 with a module a drum (docs/CLONES.md).
(function (root) {
'use strict';
const TAU = Math.PI * 2, ORDER = [0, 1, 2, 6, 5, 3, 4, 7], TINT = ['#ff5a5a', '#ffd23f', '#59d0ff', '#4fe0a8', '#8f8cff', '#d6e3ea', '#d6e3ea', '#ffb0e0'], name = k => root.S88DrumMachines.defs.cascade.voices[k][0], wide = c => c.w / 8;
const at = (c, k) => { const i = ORDER.indexOf(k), x = (i + .5) * wide(c), pool = c.h * (.86 - .036 * c.knob(name(k), 'TUNE')), fall = c.h * (.05 + .042 * c.knob(name(k), 'BEND')); return { x, pool, lip: Math.max(16, pool - fall), r: 5 + c.knob(name(k), 'DECAY') * wide(c) * .041 }; };
root.S88DrumBench.make('cascade', { title: 'CASCADE', face: 'wide', wide: 1, case: '#16181d', finish: 'satin', ink: '#eef1f4', level: '#ff5a5a', knob: '#e9edf0', point: '#16181d', on: '#59d0ff', keys: '#e9edf0', colours: ['#ff5a5a', '#ffd23f', '#59d0ff', '#e9edf0'], lit: '#59d0ff', hard: '#ffffff', glass: '#07090c', order: ORDER, model: 'tall',
  picture: { h: 250, small: 230,
    print: (P, w, h) => `<g style="--pt-ink:rgba(230,240,246,.85)">${ORDER.map((k, i) => P.word(root.S88DrumMachines.defs.cascade.voices[k][1], (i + .5) * w / 8, h - 7, { size: 5.4 })).join('')}</g>`,
    draw(g, c) {
      const { w, h } = c, W = wide(c), back = g.createLinearGradient(0, 0, 0, h); back.addColorStop(0, '#1b2530'); back.addColorStop(1, '#06090d'); g.fillStyle = back; g.fillRect(0, 0, w, h);
      for (const k of ORDER) {
        const { x, pool, lip, r } = at(c, k), held = k === c.voice, age = c.hit(k) / 1000, ring = .08 + c.knob(name(k), 'DECAY') * .12, up = c.still ? 0 : Math.exp(-age / ring), snap = c.knob(name(k), 'SNAP'), tone = c.knob(name(k), 'TONE'), col = TINT[k], ww = W * .2 * (1.15 - snap * .07);
        // the rock it falls over
        g.fillStyle = held ? '#33404d' : '#222c36'; g.beginPath(); g.moveTo(x - W * .47, h); g.lineTo(x - W * .47, lip + 7); g.lineTo(x - W * .3, lip); g.lineTo(x + W * .3, lip); g.lineTo(x + W * .47, lip + 7); g.lineTo(x + W * .47, h); g.fill(); g.fillStyle = 'rgba(5,9,13,.6)'; g.fillRect(x - W * .36, lip + 5, W * .72, h - lip);
        // the water: as bright as the drum is loud, and thin where it is mostly noise
        const water = g.createLinearGradient(0, lip, 0, pool); water.addColorStop(0, col); water.addColorStop(1, 'rgba(235,248,255,.9)'); g.globalAlpha = .28 + .55 * up + .1 * held; g.fillStyle = water; g.beginPath(); g.moveTo(x - ww, lip - 2); g.lineTo(x + ww, lip - 2); g.lineTo(x + ww * .75, pool); g.lineTo(x - ww * .75, pool); g.fill(); g.globalAlpha = 1;
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; for (const s of [-.45, 0, .45]) { g.beginPath(); g.moveTo(x + s * ww * 1.5, lip); g.lineTo(x + s * ww * 1.2, pool); g.stroke(); }
        g.fillStyle = col; g.globalAlpha = .35 + .5 * up; g.beginPath(); g.ellipse(x, pool, r, 3 + r * .16, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = held ? '#fff' : 'rgba(230,244,255,.55)'; g.lineWidth = held ? 1.8 : 1; g.stroke();
        for (let i = 0, n = Math.round(snap * 4.5); i < n; ++i) { const a = i * 2.399, q = .35 + (i * .618 % 1) * .8, rise = 5 + (1 + tone * .32) * 5 * q + up * 9 * q; g.fillStyle = `rgba(235,248,255,${(.3 + .6 * up).toFixed(2)})`; g.fillRect(x + Math.cos(a) * W * .4 * q, pool - Math.abs(Math.sin(a)) * rise, 1.7, 1.7); }
        // the drop: where its pitch is now
        if (up > .02 && age < 3) { const y = pool - (pool - lip) * Math.exp(-age / (.02 + ring * .28)), l = g.createRadialGradient(x, y, 0, x, y, 13); l.addColorStop(0, `rgba(255,255,255,${up.toFixed(2)})`); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x - 13, y - 13, 26, 26); }
        g.fillStyle = held ? '#fff' : 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(x - 6, lip - 5); g.lineTo(x + 6, lip - 5); g.lineTo(x, lip - 11); g.fill();
      }
    },
    grab(c, x, y) {
      const k = ORDER[Math.max(0, Math.min(7, Math.floor(x / wide(c))))], q = at(c, k), v = name(k), top = y < (q.lip + q.pool) / 2, d = c.knob(v, 'DECAY'), was = c.knob(v, top ? 'BEND' : 'TUNE'), id = 'fall ' + c.grip; c.pick(k);
      return { move(u, w) { c.set([[v, top ? 'BEND' : 'TUNE', was + (y - w) / (c.h * (top ? .042 : .036))], [v, 'DECAY', d + (u - x) / (wide(c) * .12)]], v, id); }, up() { if (!c.playing) c.pick(k); } };
    } } });
})(typeof window !== 'undefined' ? window : globalThis);
