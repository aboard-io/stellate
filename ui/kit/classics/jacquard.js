// JACQUARD's panel (ui/kit/drum-bench.js): the beat is a card with holes in it, on a lamp. Light through a hole is a hit, and the card can be
// done to as a card can: turned over, turned round, moved along, or laid on another, when only what is through both is through.
// After the first machine one could write one's own rhythms on, of 1972 (docs/CLONES.md).
(function (root) {
'use strict';
const ORDER = [4, 7, 3, 11, 2, 6, 10, 9, 8, 5, 1, 0], ROWS = ORDER.length, side = c => (c.phone ? 24 : 34), step = c => (c.w - side(c) - 8) / 16, foot = c => (c.phone ? 50 : 36), row = c => (c.h - 14 - foot(c)) / ROWS, D = () => root.S88ClassicDrums;
const now = c => D().pattern(c.place).pat, asHits = (c, f) => { const p = now(c), hits = p.notes.filter(n => n.s < p.len).flatMap(n => { const at = f(n, p.len); return at ? [[at[0], at[1], { v: n.v, a: n.a ? 1 : 0, r: n.r || 1, p: n.p, ...(n.f ? { f: n.f } : {}) }]] : []; }); return { hits, len: p.len }; };
const other = pad => ORDER[ROWS - 1 - ORDER.indexOf(pad)];
/** the card that would lie under this one: the next of the book after the last taken */
const laid = c => { const i = c.beat(), l = c.beats; if (i >= 0) c.state.under = i; return l[((c.state.under ?? -1) + 1) % l.length]; };
root.S88DrumBench.make('jacquard', { title: 'JACQUARD', face: 'plain', case: '#2f4a52', finish: 'satin', ink: '#efe6cf', level: '#e2622e', knob: '#ece2c8', point: '#24383e', on: '#ffb648', keys: '#ece2c8', colours: ['#ece2c8', '#e2a24a', '#d96a3a', '#7fa8a2'], lit: '#ffc766', hard: '#fff3cf', glass: '#142126', order: [0, 1, 5, 8, 9, 10, 6, 2, 11, 3, 7, 4], model: 'tall',
  picture: { h: 250, small: 270, keys: [['over', 'FLIP', 'Turn the card over: the bar runs backwards', c => c.put(asHits(c, (n, len) => [n.n, (len - n.s) % len]))], ['round', 'TURN', 'Turn the card round: the lowest row is the highest', c => c.put(asHits(c, n => (n.n < ROWS ? [other(n.n), n.s] : null)))],
    ['along', 'SHIFT', 'Move the card one hole along', c => c.put(asHits(c, (n, len) => [n.n, (n.s + 1) % len]))], ['lay', 'STACK', 'Lay it on the next card of the book: only what is through both is through', c => { const u = root.S88DrumBeats.read(c.machine, laid(c)), has = new Set(u.hits.map(([k, s]) => k + ' ' + s)); c.state.under = ((c.state.under ?? -1) + 1) % c.beats.length; c.put(asHits(c, n => (has.has(n.n + ' ' + n.s % u.len) ? [n.n, n.s] : null))); }]],
    print: (P, w, h, phone) => { const c = { w, h, phone }; return `<g style="--pt-ink:#3c3427">${ORDER.map((k, r) => P.word(root.S88DrumMachines.defs.jacquard.voices[k][1], side(c) / 2 + 3, 9 + (r + .5) * row(c) + 2, { size: phone ? 4.2 : 4.6 })).join('')}</g>`; },
    draw(g, c) {
      const { w, h } = c, S = side(c), cw = step(c), rh = row(c), bot = h - foot(c), from = (c.state.page || 0) * 16; g.fillStyle = '#0d1518'; g.fillRect(0, 0, w, h); const paper = g.createLinearGradient(0, 0, w, bot); paper.addColorStop(0, '#e6d6ac'); paper.addColorStop(.5, '#dcc995'); paper.addColorStop(1, '#cdb67e'); g.fillStyle = paper; g.beginPath(); g.moveTo(16, 4); g.lineTo(w - 4, 4); g.lineTo(w - 4, bot); g.lineTo(4, bot); g.lineTo(4, 16); g.fill();
      const col = c.step >= 0 ? c.step - from : -1; if (col >= 0 && col < 16) { g.fillStyle = 'rgba(255,250,226,.5)'; g.fillRect(S + col * cw, 4, cw, bot - 4); }
      const all = D().read(c.pat, root.S88.padsOf(D().trackOf(c.place)));
      ORDER.forEach((k, r) => { const y = 9 + r * rh, held = k === c.voice; if (held) { g.fillStyle = 'rgba(226,98,46,.2)'; g.fillRect(4, y, w - 8, rh); }
        for (let i = 0; i < 16; ++i) { const s = from + i, x = S + i * cw + cw / 2, q = all[k] && all[k][s], bw = cw * .5, bh = rh * .66, yy = y + rh * .17; if (s >= c.pat.len) continue; if (!q) { g.fillStyle = i % 4 ? 'rgba(90,70,40,.28)' : 'rgba(90,70,40,.5)'; g.fillRect(x - 1, y + rh / 2 - 1, 2, 2); continue; }
          const live = c.step === s, likely = (q.was.p ?? 100) / 100, n = Math.min(4, q.r || 1), each = (bw - (n - 1) * 1.6) / n; for (let j = 0; j < n; ++j) { const xx = x - bw / 2 + j * (each + 1.6); g.fillStyle = '#2b2013'; g.fillRect(xx - .8, yy - .8, each + 1.6, bh + 1.6); g.globalAlpha = .3 + .7 * likely; g.fillStyle = live ? '#ffffff' : q.a ? '#fff0bd' : '#ffb648'; g.fillRect(xx, yy + bh * (1 - likely), each, bh * likely); g.globalAlpha = 1; }
          if (live && !c.still) { const l = g.createRadialGradient(x, yy + bh / 2, 1, x, yy + bh / 2, 22); l.addColorStop(0, 'rgba(255,240,190,.75)'); l.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = l; g.fillRect(x - 22, yy - 18, 44, bh + 36); } } });
      g.fillStyle = 'rgba(60,45,20,.25)'; g.fillRect(4, bot - 2, w - 8, 2);
    },
    grab(c, x, y) {
      const cell = (u, v) => { const i = Math.floor((u - side(c)) / step(c)), r = Math.floor((v - 9) / row(c)), s = (c.state.page || 0) * 16 + i; return r < 0 || r >= ROWS || i > 15 ? null : { k: ORDER[r], s: i < 0 ? -1 : s }; }, a = cell(x, y); if (!a) return null; if (a.s < 0) { c.pick(a.k); return null; } if (a.s >= c.pat.len) return null;
      const has = q => now(c).notes.some(n => n.n === q.k && n.s === q.s), on = !has(a), done = new Set(), id = 'card ' + c.grip, punch = q => { const t = q.k + ' ' + q.s; if (done.has(t) || q.s < 0 || q.s >= now(c).len) return; done.add(t); if (has(q) !== on) c.run('drum.hit', { pad: q.k, s: q.s, on }, { label: 'CARD', merge: id }); };
      punch(a); return { move(u, v) { const q = cell(u, v); if (q) punch(q); }, up() { if (on && !c.playing || c.voice !== a.k) c.pick(a.k); } };
    } } });
})(typeof window !== 'undefined' ? window : globalThis);
