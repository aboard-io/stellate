// MAYFLY's panel (ui/kit/drum-bench.js): a little silver box with a pond in it. A drum is a ring on the water: how far it
// reaches is how long the drum rings, and how close its ripples lie is how high it is. Over the pond hang six mayflies, one for each
// square wave of the cymbal; pulled apart they part in pitch. After the small analogue machine of 1981 (docs/CLONES.md).
(function (root) {
'use strict';
const RINGS = [[0, .15, .62, 'BD'], [1, .34, .82, 'SD'], [2, .5, .62, 'CP'], [5, .66, .82, 'LT'], [6, .855, .62, 'HT']], METAL = [['CLOSED HAT', 3], ['OPEN HAT', 4], ['CYMBAL', 7]], HZ = [245, 306, 365, 415, 437, 619], TAU = Math.PI * 2;
const name = k => root.S88DrumMachines.defs.mayfly.voices[k][0], far = c => (c.phone ? 2.5 : 5.5), rise = c => (c.phone ? 2.6 : 5), reach = (c, k) => 13 + c.knob(name(k), 'DECAY') * far(c), lie = (c, k) => 15 - (k === 2 ? 5 : c.knob(name(k), 'TUNE')) * 1.05, in10 = v => Math.max(0, Math.min(10, v)), isMetal = k => METAL.some(q => q[1] === k);
/** how high a ring lies on the water: a high drum is further off */
const lies = (c, k) => RINGS.find(q => q[0] === k)[2] * c.h - (k === 2 ? 0 : (c.knob(name(k), 'TUNE') - 5) * rise(c)), TALL = Math.log2(HZ[5] / 390);
const flies = c => { const t = c.knob('CYMBAL', 'TUNE'), a = c.knob('CYMBAL', 'APART'), cx = c.w * .5, cy = c.h * (.28 - (t - 5) * .014); return HZ.map((hz, i) => { const o = Math.log2(hz / 390); return [cx + (i - 2.5) * (c.w * .035 + a * c.w * .0095), cy - o * c.h * (.09 + a * .008)]; }); };
root.S88DrumBench.make('mayfly', { face: 'square', case: '#b7c1a1', ink: '#23301f', finish: 'satin', level: '#7a5478', knob: '#eef0dc', point: '#23301f', on: '#f2d75c', keys: '#eef0dc', colours: ['#e3e8cd', '#cfd8b8', '#e3e8cd', '#cfd8b8'],
  picture: { h: 360, small: 214,
    draw(g, c) {
      const { w, h } = c, sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#e2b27a'); sky.addColorStop(.3, '#8d8f84'); sky.addColorStop(.46, '#2c4a4c'); sky.addColorStop(1, '#0d2023'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(8,24,25,.55)'; g.beginPath(); g.moveTo(0, h * .46); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (.415 + .02 * Math.sin(x * .031) + .012 * Math.sin(x * .11 + 2))); g.lineTo(w, h * .46); g.fill();
      for (let i = 0; i < 26; ++i) { const x = (i * 97.3) % w, l = 12 + i * 7 % 23; g.strokeStyle = 'rgba(12,34,33,.7)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, h * .47); g.quadraticCurveTo(x + 2, h * .47 - l * .6, x + (i % 3 - 1) * 5, h * .47 - l); g.stroke(); }
      for (const [k, fx, , word] of RINGS) {
        const x = fx * w, y = lies(c, k), R = reach(c, k), gap = lie(c, k), age = c.hit(k) / 1000, life = .12 + c.knob(name(k), 'DECAY') * .09, front = R * Math.min(1, age / life * 1.3), up = Math.exp(-age / life * 1.1), held = c.voice === k;
        for (let r = gap; r <= R + .01; r += gap) { const a = .2 + .12 * held + (r < front && !c.still ? .75 * up * (.5 + .5 * Math.sin((front - r) / gap * TAU * .5)) : 0); g.strokeStyle = `rgba(190,238,222,${a.toFixed(3)})`; g.lineWidth = held ? 1.5 : 1.1; g.beginPath(); g.ellipse(x, y, r, r * .42, 0, 0, TAU); g.stroke(); }
        g.strokeStyle = held ? '#f2d75c' : 'rgba(190,238,222,.6)'; g.lineWidth = held ? 1.8 : 1.1; g.beginPath(); g.ellipse(x, y, R, R * .42, 0, 0, TAU); g.stroke(); root.S88DrumBench.letters(g, 'square', word, x, y, 'rgba(224,244,234,.95)');
      }
      const age = Math.min(...METAL.map(([, k]) => c.hit(k))) / 1000, beat = c.still ? 0 : Math.exp(-age * 5);
      flies(c).forEach(([x, y0], i) => {
        const y = y0 + (beat > .02 ? Math.sin(c.now / (90 - i * 7)) * 3 * beat : 0), open = .5 + .45 * (beat > .02 ? Math.sin(c.now / (17 - i)) : .4);
        g.strokeStyle = 'rgba(20,30,28,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 5, y + 3, x + 10, y - 1); g.stroke(); g.lineWidth = .7; for (const d of [-2, 0, 2]) { g.beginPath(); g.moveTo(x + 10, y - 1); g.lineTo(x + 21, y - 6 + d * 2.4); g.stroke(); }
        g.fillStyle = `rgba(255,${230 - i * 8},${170 + i * 10},${(.5 + .45 * beat).toFixed(2)})`; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + 3 + s * 3 * open, y - 7, 3.4, 9, s * open * .9, 0, TAU); g.fill(); }
        g.strokeStyle = `rgba(255,236,190,${(.1 + .3 * beat).toFixed(2)})`; g.beginPath(); g.ellipse(x + 3, h * .5 + i % 2 * 3, 6, 1.5, 0, 0, TAU); g.stroke();
      });
    },
    // (the swarm: along, how far apart; up, how high. The hats and the cymbal are the same six)
    hands: c => { const [x, y] = flies(c)[5]; return [...RINGS.map(([k, fx]) => ({ id: k, x: fx * c.w + reach(c, k), y: lies(c, k), way: k === 2 ? 'across' : 'both', held: c.voice === k })), { id: 'swarm', x: x - 2, y: y + 14, way: 'both', held: isMetal(c.voice) }]; },
    grab(c, h) {
      if (h.id === 'swarm') {
        if (!isMetal(c.voice)) c.pick(7); const was = METAL.map(([v]) => c.knob(v, 'TUNE')), id = 'swarm ' + c.grip;
        return { move(u, v) { const wide = in10(((u + 2 - c.w / 2) / 2.5 / c.w - .035) / .0095), up = in10(5 + (.28 - (v - 14) / c.h - TALL * (.09 + wide * .008)) / .014) - was[2]; c.set(METAL.flatMap(([q], i) => [[q, 'APART', wide], [q, 'TUNE', was[i] + up]]), 'SWARM', id); } };
      }
      const k = h.id, v = name(k), [, fx, fy] = RINGS.find(q => q[0] === k), id = 'ring ' + c.grip; if (c.voice !== k) c.pick(k);
      return { move(u, w) { c.set([[v, 'DECAY', (u - fx * c.w - 13) / far(c)], ...(k === 2 ? [] : [[v, 'TUNE', 5 + (fy * c.h - w) / rise(c)]])], v, id); }, up() { if (!c.playing) c.pick(k); } };
    },
    tap(c, x, y) { c.pick(y < c.h * .47 ? 7 : RINGS.map(([k, fx]) => [Math.hypot(x - fx * c.w, (y - lies(c, k)) * 1.6), k]).sort((a, b) => a[0] - b[0])[0][1]); } } });
})(typeof window !== 'undefined' ? window : globalThis);
