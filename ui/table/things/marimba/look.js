// The marimba as it is drawn, from curves: two rows of bars, each on two cords that lie where it does not move, a tube under the middle of
// each, and four mallets on two carriages. Where a mallet is, when it falls, and which bar has shaken itself loose is the engine's
// (src/stellate88/table/Marimba.h). A finger plays any bar where it lies (touch, below; ui/table/piano-hand.js). What else a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, BARS = 37, LOW = 48, HIGH = 84, RAIL = [94, 37], WOOD = [0.30, 0.105, 0.05], SHARP = [1, 3, 6, 8, 10], END = 62.5, NODE = 0.224, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sharp = i => SHARP.includes(i % 12), white = i => Math.floor(i / 12) * 7 + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][i % 12], broad = i => (sharp(i) ? 0.92 : 1) * (5.2 - 1.2 * i / (BARS - 1)), barX = i => { const w = white(i) + 0.5; return -60 + 6 * w - 0.025 * w * w; }, long = i => 36 - 15 * i / (BARS - 1), barY = i => HIGH + (sharp(i) ? 3.4 : 0), barZ = i => (sharp(i) ? -long(i) / 2 - 1.2 : long(i) / 2 - 1.2), tube = i => Math.min(62, 8575 / (130.81 * Math.pow(2, i / 12)));
const ROWS = [0, 1].map(r => Array.from({ length: BARS }, (_, i) => i).filter(i => sharp(i) === !!r)), PALE = [0.62, 0.58, 0.46];
/** where a cord goes through a bar: its near end (1) or its far one (-1) */
const cord = (i, end) => barZ(i) + end * (0.5 - NODE) * long(i), railY = i => (sharp(i) ? 83 : 80);
/** the lid in the mouth of a tube, a little way down it */
const lid = i => [barX(i), barY(i) - 4.3, barZ(i)];
// what turns the lids: the slide on the leg carries a toothed rod past a wheel on the front row's shaft, and a link from crank to crank turns the other's.
// A quarter turn of it is as far as the slide goes
const COG = 3, TEETH = 18, GOES = COG * PI / 2, SIDE = -END - 3.4, SLIDE = 46, CRANK = 2.1, rackAt = open => [SIDE, SLIDE + GOES * open, lid(0)[2] + COG + 0.3];
const barAt = f => clamp(Math.round(f / 100 * (BARS - 1)), 0, BARS - 1), over = f => { const i = barAt(f); return [barX(i), barY(i) + 1.8, barZ(i)]; };
/** a bar that has shaken itself off its cords, u (0..1) of the way down: it tips off the rail, down past the tubes, and lies on the floor */
const falls = (i, u, chance) => {
  const s = sharp(i) ? -1 : 1, top = barY(i) - 2.4 * Math.min(1, u / 0.1), v = clamp((u - 0.1) / 0.55, 0, 1), hop = u > 0.65 ? 5 * Math.sin(PI * clamp((u - 0.65) / 0.2, 0, 1)) : 0, a = chance(i) - 0.5, b = chance(i + 50) - 0.5;
  return { x: barX(i) + 9 * a * v, y: top + (0.9 - top) * v * v + hop, z: barZ(i) + (s * (45 + 14 * b) - barZ(i)) * Math.pow(v, 0.8), turn: 1.9 * a * v, roll: s * (0.25 * Math.min(1, u / 0.1) + 1.1 * Math.sin(PI * v)) * (v < 1 ? 1 : 0) };
};
const beam = (P, name, material, colour, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])), size: [1, l, 1] })); };
/** @type {TablePlayMapSpec} */
const MARIMBA_PLAY = {
  kind: 'bars', player: 'builtin', selfWhy: 'Built-in four-mallet rail carriage',
  wide: 5.2, range: [LOW, LOW + BARS - 1], front: [0, 0, 1], up: [0, 1, 0],
  items: Array.from({ length: BARS }, (_, i) => [LOW + i, barX(i), barY(i), barZ(i), broad(i), 1.8, long(i), sharp(i) ? 1 : 0, 0]),
};
S88TableLook('marimba', {
  ends: { out: [[64, 6, 10]] }, front: true, overview: true,
  hull: () => S88OpticsKit.corners(71,98,39),
  shapes(K) {
    const ball = r => K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, r * Math.cos(a)), r * Math.sin(a)]; }), 22);
    const pipes = Array.from({ length: BARS }, (_, i) => [K.lathe([[1.75, 0], [2, 0.1], [2, tube(i)], [1.8, tube(i)], [1.75, 0.4], [0.001, 0.4]], 18), K.at(barX(i), barY(i) - 2.4 - tube(i), barZ(i))]);
    // under each row a shaft, from tube to tube, with a lid on it in every mouth; the slide on the leg turns the front one by a rack and a wheel
    const shaft = ROWS.map(row => [K.tube([[SIDE - 0.6, lid(row[0])[1], lid(row[0])[2]], ...row.map(lid), [END, lid(row[row.length - 1])[1], lid(row[row.length - 1])[2]]], 0.28, 8)]);
    // (a tooth of the wheel, and its fellow on the rod, half a tooth on)
    const pitch = 2 * PI * COG / TEETH, cog = [[K.lathe([[0.001, -0.45], [COG - 0.3, -0.45], [COG - 0.3, 0.45], [0.001, 0.45]], 36), K.tip(PI / 2)], ...Array.from({ length: TEETH }, (_, i) => [K.box(0.9, 0.42, 0.62, 0.04), K.mul(K.roll(2 * PI * i / TEETH), K.at(0, 0, COG))])];
    const up = lid(0)[1] - SLIDE, rod = [[K.box(0.9, up + 4, 0.6, 0.08), K.at(0, up / 2, 0.6)], ...Array.from({ length: 9 }, (_, i) => [K.box(0.9, 0.42, 0.62, 0.04), K.at(0, up + (i - 6.5) * pitch, 0.02)])], from = lid(0), to = lid(1);
    const end = s => [[K.box(3, 74, 3, 0.5), K.at(s * END, 41, 14)], [K.box(3, 78, 3, 0.5), K.at(s * END, 43, -14)], [K.box(3.4, 3, 40, 0.6), K.at(s * END, 4, 0)], [K.box(3, 3, 56, 0.5), K.at(s * END, 77.4, -1)], ...[-17, 17].map(z => [K.join([K.lathe([[2, -0.8], [2, 0.8]], 24), K.tip(PI / 2)]), K.at(s * END, 2, z)])];
    // a rail under each cord, from end to end of the frame, aslant as the bars grow shorter; its pins, one between every two bars; and the cord
    const lines = ROWS.flatMap(row => [1, -1].map(e => { const a = row[0], b = row[row.length - 1], by = (cord(b, e) - cord(a, e)) / (barX(b) - barX(a)); return { row, e, y: railY(a), z: x => cord(a, e) + by * (x - barX(a)) }; }));
    const rails = lines.map(l => { const a = l.z(-END), b = l.z(END); return [K.box(Math.hypot(2 * END, b - a), 2.4, 1.6, 0.35), K.mul(K.at(0, l.y, (a + b) / 2), K.turn(Math.atan2(b - a, 2 * END)))]; });
    const posts = l => l.row.flatMap((i, n) => { const next = l.row[n + 1], edge = barX(i) + broad(i) / 2, gap = next == null ? 9 : barX(next) - broad(next) / 2 - edge; return [...(n ? [] : [barX(i) - broad(i) / 2 - 0.4]), ...(gap < 2 ? [edge + gap / 2] : [edge + 0.4, ...(next == null ? [] : [edge + gap - 0.4])])]; });
    const pin = K.lathe([[0.17, 0], [0.17, 2.9], [0.3, 3], [0.3, 3.5], [0.001, 3.7]], 8), pins = lines.flatMap(l => posts(l).map(x => [pin, K.at(x, l.y + 1.2, l.z(x))]));
    const cords = lines.map(l => [K.tube(posts(l).map(x => [x, barY(l.row[0]), l.z(x)]), 0.2, 6)]);
    // a bar, one of each: hollow below between its cords, deep for the low ones and next to nothing for the high ones
    const bar = deep => {
      const R = 0.5 - NODE - 0.03, under = z => -0.5 + deep * (1 - (z / R) ** 2), side = s => [K.sheet((u, v) => { const z = (v * 2 - 1) * R; return [s * 0.497, under(z) + (deep - 0.5 - under(z)) * u, z]; }, 1, 14, 0.004)];
      return K.join([K.box(1, 1 - deep, 1, 0.05), K.at(0, deep / 2, 0)], ...[-1, 1].map(s => [K.box(1, 1, 0.5 - R, 0.05), K.at(0, 0, s * (0.5 + R) / 2)]), [K.sheet((u, v) => { const z = (v * 2 - 1) * R; return [u - 0.5, under(z), z]; }, 1, 14, 0.004)], side(1), side(-1));
    };
    return {
      frame: K.join(...rails, [K.box(122, 5, 2, 0.5), K.at(0, 14, 0)], ...end(-1), ...end(1)), pipes: K.join(...pipes), ...Object.fromEntries(pipes.map((p, i) => ['pipe' + i, K.join(p)])), shafts: K.join(...shaft), link: K.join([K.tube([[0, 0, 0], [0, to[1] - from[1], to[2] - from[2]]], 0.24, 8)]), crank: K.join([K.box(0.5, CRANK + 0.8, 0.8, 0.1), K.at(0, CRANK / 2, 0)]), lid: K.lathe([[0.001, -0.06], [1.7, -0.06], [1.7, 0.06], [0.001, 0.06]], 24), wheel: K.join(...cog), rack: K.join(...rod), bar0: bar(0.66), bar1: bar(0.5), bar2: bar(0.34), bar3: bar(0.18), pins: K.join(...pins), cords: K.join(...cords),
      rail: K.join([K.join([K.lathe([[0.75, -70], [0.75, 70]], 16), K.tip(PI / 2)])], ...[-1, 1].flatMap(s => [[K.box(2.4, 16, 2.4, 0.4), K.at(s * 69, -7, 0)], [K.box(2.2, 2.2, 25, 0.4), K.at(s * 69, -14, -12.5)], [K.box(8, 2.2, 2.4, 0.4), K.at(s * 65.8, -14, -23)]])), carriage: K.join([K.box(6, 3.4, 3.4, 0.6)], [K.lathe([[1.2, 0], [1.2, 3.4], [0.9, 3.6]], 18), K.at(0, 1.4, 0)]), knob: K.lathe([[0.7, 0], [1.6, 0.5], [1.7, 2], [0.001, 2.6]], 22),
      rod: K.lathe([[0.3, 0], [0.3, 1]], 10), head: K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, 1.75 * Math.pow(Math.cos(a), 0.7)), 1.4 * Math.sin(a)]; }), 26), clay: ball(1.3), cut: K.box(0.5, 1, 1, 0.05), tag: K.box(1.6, 1.4, 1.2, 0.35), cloth: K.sheet((u, v) => [(u - 0.5) * 18, 0.25 + 0.2 * Math.sin(u * 13) * Math.cos(v * 7) - 5 * Math.pow(Math.max(0, v - 0.86) / 0.14, 2), (v - 0.5) * 22], 36, 24, 0.2), slide: K.join([K.box(5, 2, 1.6, 0.5)]), arm: K.box(4.2, 0.9, 0.9, 0.15), tab: K.box(1.5, 0.5, 1.1, 0.15), ear: K.tube(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [2.45 + 1.7 * Math.cos(a), 3 + 1.8 * Math.sin(a), 0]; }), 0.32, 8), jug: K.lathe([[0.001, 0], [2.4, 0], [2.8, 5.5], [3.2, 6], [2.8, 6], [2.2, 0.6], [0.001, 0.6]], 28),
    };
  },
  piece(P, b, t) {
    ROWS[+b.form.at(-1)].forEach((i, j) => {
      if (!(b.parts >> j & 1)) return;
      if (b.form.startsWith('pipes')) P.part('pipe' + i, 'brass');
      else P.part('bar' + (i < 8 ? 0 : i < 16 ? 1 : i < 26 ? 2 : 3), t.made('BAR', i), WOOD,
        { x: barX(i), y: barY(i), z: barZ(i), size: [broad(i), 1.8, long(i)] });
    });
  },
  draw(P, t) {
    const told = t.told.length > 8 && !t.still, k = t.keep; k.m ||= [7, 14, 21, 28].map(i => ({ hits: null, since: 9, p: [barX(i), barY(i), barZ(i)] })); k.ring ||= new Float32Array(BARS);
    P.part('frame', 'walnut'); if (!t.told[11]) P.part('pipes', 'brass'); P.part('shafts', 'springSteel'); P.part('pins', 'springSteel'); P.part('cords', 'yarn', PALE);
    const off = new Set(); for (const [what, n, where] of t.lies) if (what === 'lifted') for (let i = 0; i < Math.round(n); ++i) off.add(barAt(where) + i);
    const place = t.v('PLACE') / 100, hard = t.v('HARD') / 100; let sum = 0;
    /** how a bar hangs: 0..99 how loose, 100..200 on its way down, 255 on the floor */
    const hangs = i => Math.min(t.flight && !t.told[10] ? 99 : 255, t.told.length > 8 ? t.more(i) : 0), bare = i => off.has(i) || hangs(i) >= 100;
    for (let j = 0; j < 4; ++j) {
      const m = k.m[j], bar = t.told.length > 8 ? t.told[j] : [7, 14, 21, 28][j], hits = t.told.length > 8 ? t.told[4 + j] : 0, s = sharp(bar) ? -1 : 1;
      // (where a bar is gone the head goes on down, to the rail beside where it lay)
      const to = bare(bar) ? [barX(bar), railY(bar) + 0.3, cord(bar, -s)] : [barX(bar), barY(bar), barZ(bar) + s * (place - 0.5) * long(bar) * 0.5];
      const hit = hits !== (m.hits ?? 0) && told; m.hits = hits; m.since = hit ? 0 : m.since + t.dt; if (hit) k.ring[bar] = 1;
      const f = hit || t.still ? 1 : 1 - Math.exp(-t.dt * 14); for (let i = 0; i < 3; ++i) m.p[i] += (to[i] - m.p[i]) * f; // (it is there when the note sounds, and goes up again after)
    }
    const open = t.v('TUBES') / 100; for (let i = 0; i < BARS; ++i) { const p = lid(i); P.part('lid', 'springSteel', null, { x: p[0], y: p[1], z: p[2], roll: -PI / 2 * open }); }
    const turned = -PI / 2 * open, front = lid(0), rack = rackAt(open); P.part('wheel', 'brass', null, { x: SIDE, y: front[1], z: front[2], roll: turned }); P.part('rack', 'springSteel', null, { x: rack[0], y: rack[1], z: rack[2] });
    for (const i of [0, 1]) P.part('crank', 'springSteel', null, { x: SIDE + 0.9, y: lid(i)[1], z: lid(i)[2], roll: turned }); P.part('link', 'springSteel', null, { x: SIDE + 1.3, y: front[1] + CRANK * Math.cos(turned), z: front[2] + CRANK * Math.sin(turned) });
    for (let i = 0; i < BARS; ++i) {
      k.ring[i] *= Math.exp(-t.dt * 5); sum += k.ring[i]; if (off.has(i) || t.told[10]) continue; const is = hangs(i), l = Math.max(0, Math.min(99, is) - 35) / 64, at = is === 255 ? falls(i, 1, t.dice) : is >= 100 ? falls(i, (is - 100) / 100, t.dice) : { x: barX(i), y: barY(i) + 0.14 * k.ring[i] * Math.sin(t.secs * 80) - 0.5 * l, z: barZ(i), roll: (t.dice(i) < 0.5 ? -1 : 1) * l * (0.045 + 0.03 * k.ring[i] * Math.sin(t.secs * 31)) };
      P.part('bar' + (i < 8 ? 0 : i < 16 ? 1 : i < 26 ? 2 : 3), t.made('BAR', i), t.made('BAR', i) === 'rosewood' ? WOOD : null, { ...at, size: [broad(i), 1.8, long(i)] });

    }
    P.in({ y: RAIL[0], z: RAIL[1] }, () => P.part('rail', 'springSteel'));
    for (const h of [0, 1]) {
      const [a, b] = [k.m[h * 2], k.m[h * 2 + 1]], x = Math.max(-64, Math.min(64, (a.p[0] + b.p[0]) / 2)); P.part('carriage', 'enamel', 'black', { x, y: RAIL[0], z: RAIL[1] });
      for (const m of [a, b]) { const lift = told ? 5 * (1 - Math.exp(-m.since * 11)) : 5, at = [m.p[0], m.p[1] + 2.3 + lift, m.p[2]]; beam(P, 'rod', 'beech', null, at, [x, RAIL[0] + 2, RAIL[1]]); P.part('head', hard > 0.8 ? 'beech' : hard > 0.55 ? 'rubber' : 'yarn', hard > 0.55 ? null : 'red', { x: at[0], y: at[1], z: at[2] }); }
    }
    P.part('knob', 'rubber', 'blue', { x: 64, y: RAIL[0], z: RAIL[1] }); P.part('arm', 'springSteel', null, { x: SIDE + 1.6, y: rack[1], z: rack[2] - 0.6 }); P.part('slide', 'rubber', 'blue', { x: -END, y: rack[1], z: rack[2] - 0.6 });
    for (const [what, much, where] of t.lies) {
      const p = over(where), i = barAt(where);
      if (what === 'clay') { const s = Math.cbrt(much / 12); P.part('clay', 'skin', [0.30, 0.17, 0.11], { x: p[0], y: p[1] - 0.7, z: p[2], size: [Math.min(1.3, 0.75 * s), 0.55 * s, s] }); P.part('tab', 'rubber', 'blue', { x: p[0], y: p[1] - 0.7 + 0.62 * s, z: p[2] }); }
      else if (what === 'saw') { P.part('tag', 'rubber', 'blue', { x: p[0], y: p[1] - 0.6, z: p[2] }); P.in({ x: p[0], y: barY(i) - 0.9 + much / 20, z: p[2] }, () => P.part('cut', 'flat', 'black', { turn: PI / 2, size: [1, 0.3 + much / 12, broad(i) + 0.06] })); }
      else if (what === 'cloth') { const y = p[1] + (sharp(i) ? -2.4 : 0.6); P.part('cloth', 'felt', 'grey', { x: p[0], y, z: 6 }); P.part('tab', 'rubber', 'blue', { x: p[0], y: y + 0.6, z: p[2] }); }
      else if (what === 'water') for (const [part, m, c] of [['jug', 'enamel', 'cream'], ['ear', 'rubber', 'blue']]) P.part(part, m, c, { x: p[0], y: 81.3, z: 18.6, size: 0.7 + much / 50 });
      else P.part('tag', 'rubber', 'blue', { x: p[0], y: barY(i) - 2.4, z: p[2] });
    }
    P.light(0, HIGH + 10, 10, 60, 'sound', told ? Math.min(0.4, sum * 0.2) : 0);
  },
  wide: 5.2, // (cm: a white bar)
  play: MARIMBA_PLAY,
  /** where a finger goes for a note: [along, high, toward the player] */
  spot(what, n) { const k = typeof n === 'number' ? n : LOW; return window.S88TablePlayMap ? window.S88TablePlayMap.spot(MARIMBA_PLAY, what, n) : [barX(clamp(k - LOW, 0, BARS - 1)), barY(clamp(k - LOW, 0, BARS - 1)) + 1, barZ(clamp(k - LOW, 0, BARS - 1))]; },
  /** close to some of its bars, seen from where one stands to play them */
  close(what, at, wide) { return window.S88TablePlayMap ? window.S88TablePlayMap.close(MARIMBA_PLAY, what, at, wide) : { pts: [[-60, HIGH, 34], [60, HIGH, 34], [-60, HIGH + 3, -30], [60, HIGH + 3, -30]], pitch: 0.98, turn: -PI / 2 }; },
  /** which bar is under a finger: up(h) is where it is, h over the floor. The black ones lie higher, so they are asked first */
  touch(up, t, only, ray) {
    const px = Math.max(0.5, t.px), near = (p, a, r) => p && Math.hypot(p[0] - a[0], p[1] - a[2]) < r;
    for (const [what, , where] of t.lies) if (what !== 'lifted') { const o = what === 'water' ? [over(where)[0], 84, 18.6] : over(where); if (near(up(o[1]), o, Math.max(1.6, 12 / px))) return null; } // (what lies there is carried)
    return window.S88TablePlayMap ? window.S88TablePlayMap.touch(MARIMBA_PLAY, up, t, only, ray) : null;
  },
  lid, rackAt, COG, broad, long, barX, barY, barZ, railZ: (row, end, x) => { const a = ROWS[row][0], b = ROWS[row].at(-1); return cord(a, end) + (cord(b, end) - cord(a, end)) / (barX(b) - barX(a)) * (x - barX(a)); }, // (what the engine has too: tests/table/marimba.test.mjs)
  /** what a hand can take hold of: the carriages' knob, the slide that shuts the tubes, the frame, which is hit, and what lies on the bars */
  parts: () => [{ part: 'BAR', key: LOW }], // (which of them: the one under the finger, by its key)
  grips(t) {
    const list = [{ dial: 'PLACE', at: [64, RAIL[0] + 1.6, RAIL[1]], by: [0, 24, 0] }, { dial: 'TUBES', at: [-END, rackAt(t.v('TUBES') / 100)[1], rackAt(0)[2]], by: [0, 16, 0] }, { part: 1, along: 1, at: [END, 46, 15.6], r: 26 }];
    t.lies.forEach((q, i) => { const way = q[0] === 'water' ? f => { const p = over(f); return [p[0], 84, 18.6]; } : q[0] === 'lifted' ? f => { const p = over(f); return [p[0], p[1] - 3, p[2]]; } : over; list.push({ lies: i, at: way(q[2]), way }); }); return list;
  },
});
})();
