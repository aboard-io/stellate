// The clarinet as it is drawn, from curves: it stands on its bell in a glass jar, a pair of rubber lips on a small bellows over it. Eight rubber
// fingertips press a rail at its top, and from each a rod runs down to a pad over one hole. Where they, the reed and the water are is
// the engine's (src/stellate88/table/Clarinet.h, which has the same measures). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, LOW = 4, LONG = 58.4, TOP = 70, JAR = 9.6, H = 62, AT = [2.5, 4, 6, 7.5, 9.5, 11.5, 14, 16.5], JOINT = [0, LOW + 11, LOW + 33, LOW + 52], BLACK = [0.045, 0.04, 0.045], RAIL = 65, TAP = [-11.4, H + 5, 0];
const hole = semis => LOW + LONG * (1 - Math.pow(2, -semis / 12)), wide = y => y < 11 ? 1.45 + 2.1 * Math.pow(1 - Math.max(0, y) / 11, 2.4) : 1.45, side = i => (i % 2 ? 0.75 : -0.75) + (i < 3 ? 0.2 : 0), along = f => [0, LOW + LONG * (1 - f), 0];
const parts = t => Math.round(t.at('PARTS') / 100 * 3), face = t => LOW + (t.told.length ? t.eased(3) : t.v('WATER')), finger = i => [(i - 3.5) * 1.5, RAIL, 4.6];
S88TableLook('clarinet', {
  ends: { in: [[-6, 84, 0]], out: [[10.5, 1, 4]] }, front: true,
  shapes(K) {
    const ring = (r, y, h, fat = 0.12) => [[r, y - h], [r + fat, y - h + 0.06], [r + fat, y + h - 0.06], [r, y + h]];
    const pipe = (from, to) => K.lathe([[0.7, from], ...Array.from({ length: 25 }, (_, i) => { const y = from + (to - from) * i / 24; return [wide(y - LOW), y]; }), [0.74, to]], 36);
    return {
      foot: K.lathe([[0.001, 0], [11, 0], [11.4, 0.5], [11.4, 1.4], [11, 1.8], [0.001, 1.8]], 60), jar: K.lathe([[JAR, 1.8], [JAR, H], [JAR + 0.25, H + 0.3], [JAR + 0.5, H]], 60), water: K.lathe([[JAR + 0.12, 0], [JAR + 0.12, 1]], 60), face: K.lathe([[JAR - 0.1, 0], [0.001, 0.02]], 60),
      feet: K.join(...[0, 1, 2].map(i => [K.box(1, LOW - 1.4, 1, 0.2), K.at(Math.cos(i * 2.094) * 3, (LOW + 1.8) / 2, Math.sin(i * 2.094) * 3)])),
      bell: K.join([pipe(LOW, JOINT[1])], [K.lathe([[2.9, LOW + 0.2], [3.4, LOW - 0.1], [3.62, LOW], [3.6, LOW + 0.4]], 36)]), lower: pipe(JOINT[1], JOINT[2]), upper: pipe(JOINT[2], JOINT[3]), mouth: K.lathe([[1.45, JOINT[3]], [1.55, JOINT[3] + 4], [1.3, JOINT[3] + 4.4], [1.35, JOINT[3] + 11], [0.95, TOP - 0.6], [0.001, TOP]], 32),
      ferrule: K.lathe(ring(1.45, 0, 0.8, 0.2), 36), tie: K.join([K.lathe(ring(1.4, JOINT[3] + 7, 0.35), 32)], [K.lathe(ring(1.4, JOINT[3] + 9, 0.35), 32)]), reed: K.box(1.1, 8, 0.22, 0.08), nut: K.lathe([[1.7, -0.9], [2.0, -0.7], [2.0, 0.7], [1.7, 0.9]], 24),
      pad: K.join([K.lathe([[0.001, 0], [0.85, 0], [0.9, 0.12], [0.6, 0.35], [0.001, 0.4]], 24), K.tip(-PI / 2)]), under: K.join([K.lathe([[0.001, 0], [0.8, 0], [0.8, -0.18], [0.001, -0.18]].reverse(), 24), K.tip(-PI / 2)]), rim: K.join([K.lathe([[0.5, 0], [0.75, 0], [0.75, 0.1], [0.5, 0.14]], 20), K.tip(-PI / 2)]), rod: K.lathe([[0.14, 0], [0.14, 1]], 8), elbow: K.join([K.lathe([[0.12, 0], [0.12, 1]], 8), K.tip(-PI / 2)]),
      rail: K.join([K.box(14, 1, 1.4, 0.3), K.at(0, RAIL + 5.6, 4.6)], [K.box(1, 1, 4, 0.2), K.at(-6.4, RAIL + 5.6, 2.6)]), lever: K.box(1.2, 0.3, 2.4, 0.1), tip: K.lathe([[0.001, -0.9], [0.45, -0.75], [0.6, -0.2], [0.55, 1.4], [0.3, 1.6], [0.001, 1.6]], 20), stem: K.lathe([[0.2, 0], [0.2, 4]], 10),
      lip: K.join([K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, Math.cos(a) * 0.9), Math.sin(a) * 1.9]; }), 24), K.roll(PI / 2)]), cheek: K.join([K.box(8, 1.1, 8, 0.4)], [K.lathe([[1.9, -2.2], [2.8, -0.5]], 32)]), pleat: K.box(6.4, 0.8, 6.4, 0.1), fold: K.box(7.4, 0.3, 7.4, 0.1),
      post: K.join([K.lathe([[0.7, 1.8], [0.7, 88], [0.001, 88.4]], 18), K.at(0, 0, -11)], [K.box(1, 1, 9, 0.25), K.at(0, 86, -7)]), riser: K.lathe([[0.6, 0], [0.6, H + 6], [0.001, H + 6.2]], 18), spout: K.tube([[0, H + 3, 0], [1.6, H + 4.4, 0], [3.4, H + 4.2, 0], [3.8, H + 2.4, 0]], 0.5, 14), wheel: K.join([K.lathe([[1.7, -0.35], [2.2, -0.3], [2.2, 0.3], [1.7, 0.35]], 28)], [K.box(4, 0.3, 0.5, 0.1)], [K.box(0.5, 0.3, 4, 0.1)]),
      ball: K.lathe(Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + PI * i / 16; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 20), oring: K.join([K.lathe([[1.0, -0.16], [1.3, -0.16], [1.3, 0.16], [1.0, 0.16]], 24), K.roll(PI / 2)]), dark: K.join([K.lathe([[1, 0], [0.001, 0.02]], 20), K.roll(PI / 2)]), sight: K.lathe([[1.6, -1], [1.6, 1]], 24), collar: K.lathe([[1.4, -0.5], [1.95, -0.35], [1.95, 0.35], [1.4, 0.5]], 24), rag: K.lathe([[0.3, -1], [1.2, -0.9], [1.35, -0.4], [1.2, 0], [1.35, 0.5], [1.1, 0.95], [0.3, 1]], 20),
    };
  },
  draw(P, t) {
    const whole = parts(t), told = t.told.length > 8, high = Math.max(1.9, face(t)), shut = told ? t.told[0] : 0, shake = told && !t.still ? t.eased(6) : 0, breath = told ? t.eased(2) : 0, tone = t.still || !told ? 0 : t.told[8], k = t.keep; k.f ||= AT.map(() => 0);
    P.part('foot', 'wood', 'walnut'); P.part('post', 'metal', 'steel'); P.part('feet', 'rubber', 'black');
    // ---- the pipe, and what was taken off beside the jar
    P.in({ y: shake * 0.3 }, () => {
      if (whole === 0) P.part('bell', 'lacquer', BLACK); if (whole < 2) P.part('lower', 'lacquer', BLACK); if (whole < 3) P.part('upper', 'lacquer', BLACK); P.part('mouth', 'lacquer', BLACK);
      JOINT.slice(1).forEach((y, i) => { if (whole <= i) P.part('ferrule', 'metal', 'steel', { y }); });
      P.part('reed', 'wood', [0.72, 0.56, 0.30], { y: TOP - 4.6, z: 1.32 + 0.12 * (told ? t.eased(1) : 1), roll: -0.05 }); P.part('tie', 'metal', 'steel'); P.part('nut', 'rubber', 'blue', { y: JOINT[Math.min(3, whole + 1)] });
      // the pads, their rods, and the fingers that press them
      AT.forEach((semis, i) => {
        const on = k.f[i] += ((shut >> i & 1) - k.f[i]) * Math.min(1, t.dt * 28), y = hole(semis), there = y > JOINT[whole], a = side(i), r = wide(y - LOW), rod = [Math.sin(a) * (r + 0.7), Math.cos(a) * (r + 0.7)], q = finger(i), out = r + 0.15 + (1 - on) * 0.75;
        if (there) {
          P.in({ y, turn: a }, () => { P.part('rim', 'metal', 'steel', { z: r }); P.part('pad', 'metal', 'steel', { z: out + 0.15, roll: (1 - on) * -0.35 }); P.part('under', 'felt', 'paper', { z: out + 0.13, roll: (1 - on) * -0.35 }); });
          P.part('rod', 'metal', 'steel', { x: Math.sin(a + 0.55) * (r + 0.5), z: Math.cos(a + 0.55) * (r + 0.5), y, size: [1, RAIL - y - 0.6, 1] }); void rod;
        }
        P.part('lever', 'metal', 'steel', { x: q[0], y: RAIL - 0.5 * on, z: q[2] - 0.8 }); P.part('tip', 'rubber', 'red', { x: q[0], y: RAIL + 1.1 + 0.9 * (1 - on) - 0.5 * on, z: q[2] }); P.part('stem', 'metal', 'steel', { x: q[0], y: RAIL + 2.2 + 0.9 * (1 - on), z: q[2], size: [1, 0.8, 1] });
      });
      P.part('rail', 'wood', 'beech');
      // ---- what hands have done to it
      for (const [what, much, where] of t.lies) {
        const y = along(where / 100)[1], r = wide(y - LOW); if (y < JOINT[whole] - 0.5) continue;
        if (what === 'hole') { P.part('dark', 'flat', 'black', { y, z: r + 0.03, size: [much / 20, much / 20, 1] }); P.part('oring', 'rubber', 'blue', { y, z: r + 0.05, size: Math.max(0.5, much / 20) }); }
        else {
          const long = 1.2 + much * 0.35; P.part('sight', 'glass', [0.85, 0.92, 0.95], { y, size: [1, long, 1] }); for (const s of [-1, 1]) P.part('collar', 'rubber', 'blue', { y: y + s * long });
          if (what === 'rag') P.part('rag', 'felt', 'red', { y, size: [1.25, long * 0.92, 1.25] }); else for (let i = 0; i < Math.min(12, much); ++i) P.part('ball', 'enamel', [[0.1, 0.35, 0.3], [0.45, 0.06, 0.05], [0.75, 0.6, 0.2], [0.85, 0.86, 0.9]][i % 4], { x: 0.5 * (i % 2 ? 1 : -1), z: 1.25, y: y - long + 0.7 + (2 * long - 1.4) * (i + 0.5) / Math.min(12, Math.ceil(much)), size: 0.62 });
        }
      }
    });
    if (whole >= 1) P.in({ x: 15, y: 0 - LOW + 0.1 }, () => { P.part('bell', 'lacquer', BLACK); P.part('ferrule', 'metal', 'steel', { y: JOINT[1] }); });
    if (whole >= 2) P.in({ x: 17, z: 7, y: -JOINT[1] + 0.1 }, () => { P.part('lower', 'lacquer', BLACK); P.part('ferrule', 'metal', 'steel', { y: JOINT[2] }); });
    if (whole >= 3) P.in({ x: 15, z: -7, y: -JOINT[2] + 0.1 }, () => { P.part('upper', 'lacquer', BLACK); P.part('ferrule', 'metal', 'steel', { y: JOINT[3] }); });
    // ---- the player
    const tall = 9 - 4 * breath, from = TOP + 1.4; for (const s of [-1, 1]) P.part('lip', 'rubber', 'red', { y: from - 0.6, z: s * 1.25, turn: PI / 2, size: [1, 0.85, 1] });
    P.part('cheek', 'wood', 'beech', { y: from + 2.2 }); for (let i = 0; i < 5; ++i) { const y = from + 2.8 + tall * (i + 0.5) / 5; P.part('pleat', 'rubber', 'black', { y }); P.part('fold', 'rubber', 'red', { y: y + tall / 10 }); }
    // ---- the water and its tap
    P.in({ x: TAP[0] }, () => { P.part('riser', 'metal', 'brass'); P.part('spout', 'metal', 'brass'); P.part('wheel', 'rubber', 'blue', { y: TAP[1] + 2.2, turn: high * 0.35 }); });
    const gone = told ? t.told[7] : 0, y0 = high; if (k.count !== gone) { if (k.count != null && gone) (k.air ||= []).push({ a: t.dice(gone) * 1.6 - 0.8, y: Math.max(LOW, high - 14 - 10 * t.dice(gone + 5)), r: 0.45 + 0.7 * t.dice(gone + 9) }); k.count = gone; }
    if (k.air) k.air = k.air.filter(q => { q.y += t.dt * 32; if (q.y > y0 - q.r) return false; P.part('ball', 'glass', [0.9, 0.97, 1], { x: Math.sin(q.a) * 9.9, z: Math.cos(q.a) * 9.9, y: q.y, size: q.r }); return true; });
    P.light(0, Math.max(LOW + 8, high), 7, 30, 'sound', Math.min(0.45, tone * 0.6));
    P.part('jar', 'glass', [0.80, 0.90, 0.88]); P.part('water', 'blur', [0.05, 0.42, 0.46], { glow: 0.4, y: 1.9, size: [1, Math.max(0.01, high - 1.9), 1] }); P.part('face', 'water', [0.30, 0.95, 1], { y: high, how: [0, 0, 12] });
  },
  /** what a hand can take hold of: the tap, the ring that takes it apart, the pipe to be hit, and what was put in it */
  grips(t) {
    const whole = parts(t), list = [{ dial: 'WATER', at: [TAP[0], TAP[1] + 2.2, 0], by: [0, 20, 0] }, { dial: 'PARTS', tap: true, at: [0, JOINT[Math.min(3, whole + 1)], 2] }];
    if (whole < 3) list.push({ part: 0, along: 0.3, at: [0, LOW + LONG * 0.7, 2], r: 24 });
    t.lies.forEach((q, i) => list.push({ lies: i, at: along(q[2] / 100), way: f => along(f / 100) }));
    return list;
  },
});
})();
