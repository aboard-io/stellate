// The trombone as it is drawn, from curves: it hangs bell down in a tall glass tank, its slide beside it, and is played by a pair of rubber lips
// on a small bellows. An arm on a post moves the slide. A carpenter's hammer hangs over the tank's edge. Where the slide, the lips, the
// water and the hammer are is the engine's (src/stellate88/table/Trombone.h, which has the same measures). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, RIM = 115, BOW = 66, BORE = 274, TOP = 142, ARCH = 169, IN = -16, OUT = -7, BELL = 7, W = 65, CX = 7.5, EDGE = 40, HITS = -0.205, D = 34, H = 142, POST = -13.2, HOOK = [22, 144], ARM = 25;
const out = semis => BORE * 0.5 * (Math.pow(2, semis / 12) - 1), wide = x => 10.8 * Math.pow(1 + Math.max(0, x) / 2.2, -0.7);
const arc = (cx, cy, r, from, to, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]; });
/** the middle of the tube, f of the way from the lips to the rim of the bell, with the slide so many cm out: [x, y, z] */
const along = (f, far) => {
  const low = BOW - far, r1 = (OUT - IN) / 2, r2 = (BELL - OUT) / 2, parts = [TOP - low, PI * r1, ARCH - low, PI * r2, ARCH - RIM], all = parts.reduce((s, v) => s + v, 0); let s = Math.max(0, Math.min(1, f)) * all;
  if (s <= parts[0]) return [IN, TOP - s, 0]; s -= parts[0]; if (s <= parts[1]) { const a = PI + s / r1; return [IN + r1 + Math.cos(a) * r1, low + Math.sin(a) * r1, 0]; }
  s -= parts[1]; if (s <= parts[2]) return [OUT, low + s, 0]; s -= parts[2]; if (s <= parts[3]) { const a = PI - s / r2; return [OUT + r2 + Math.cos(a) * r2, ARCH + Math.sin(a) * r2, 0]; } return [BELL, ARCH - (s - parts[3]), 0];
};
const parts = t => Math.round(t.at('PARTS') / 100 * 3), mute = t => Math.round(t.at('MUTE') / 25), pulled = t => { const semis = t.told.length ? t.eased(0) : t.v('SLIDE'); return out(Math.max(0, semis)); };
const face = t => RIM + (t.told.length ? t.eased(3) : t.v('WATER')), swing = t => (t.told.length > 6 ? t.eased(6) : 1) * 0.505;
S88TableLook('trombone', {
  ends: { in: [[-22, 157, -4]], out: [[40.4, 6, 12]] }, front: true,
  shapes(K) {
    const side = K.roll(PI / 2), glass = [-1, 1].flatMap(s => [[K.box(W, H, 0.5, 0.15), K.at(0, H / 2, s * D / 2)], [K.box(0.5, H, D, 0.15), K.at(s * W / 2, H / 2, 0)]]), r1 = (OUT - IN) / 2, r2 = (BELL - OUT) / 2;
    // the bell, from its rim up: outside, over the rolled rim, and inside again
    const flare = Array.from({ length: 44 }, (_, i) => { const x = Math.pow(i / 43, 2.2) * (ARCH - RIM); return [Math.max(0.78, wide(x)), x]; });
    const bell = K.lathe([...flare.slice().reverse().map(([r, x]) => [r, x]), [10.98, -0.1], [11.0, -0.35], [10.8, -0.42], ...flare.map(([r, x]) => [Math.max(0.6, r - 0.12), x])], 72);
    const cone = (list, n = 40) => K.lathe(list, n);
    return {
      tank: K.join(...glass), foot: K.join([K.box(W + 2, 1.6, D + 2, 0.4), K.at(0, 0.8, 0)]), water: K.box(W - 0.8, 1, D - 0.8, 0.02), face: K.box(W - 0.9, 0.1, D - 0.9, 0.02),
      post: K.join([K.lathe([[0.9, 1.6], [0.9, 176], [0.001, 176.4]], 20), K.at((IN + OUT) / 2, 0, POST)], [K.box(1.2, 1.2, -POST, 0.3), K.at(OUT, 150, POST / 2)], [K.box(1.2, 1.2, -POST, 0.3), K.at(OUT, 164, POST / 2)], [K.box(6, 1.2, 1.2, 0.3), K.at((IN + OUT) / 2 + 2, 150, POST)], [K.box(6, 1.2, 1.2, 0.3), K.at((IN + OUT) / 2 + 2, 164, POST)]),
      tube: K.lathe([[0.74, 0], [0.74, 1]], 20), sleeve: K.lathe([[0.98, 0], [0.98, 1]], 20), cuff: K.lathe([[1.0, -1.1], [1.25, -1], [1.25, 1], [1.0, 1.1]], 24),
      bow: K.join([K.tube(arc(0, 0, r1, PI, 2 * PI), 0.98, 18)], [K.lathe([[0.001, -1.1], [0.55, -1], [0.55, 0.2]], 16), K.at(0, -r1 - 0.6, 0)]), arch: K.join([K.tube(arc(0, 0, r2, PI, 0), 0.8, 18)], [K.tube([[-r2 * 0.82, r2 * 0.5, 0], [r2 * 0.82, r2 * 0.5, 0]], 0.3, 10)]),
      brace: K.join([K.lathe([[0.42, -r1 + 0.8], [0.42, r1 - 0.8]], 14), K.tip(PI / 2)]), grip: K.join([K.lathe([[0.001, -r1 + 1.1], [0.95, -r1 + 1.2], [1.1, 0], [0.95, r1 - 1.2], [0.001, r1 - 1.1]], 24), K.tip(PI / 2)]),
      stay: K.join([K.lathe([[0.35, 0], [0.35, BELL - OUT - 1.6]], 12), K.mul(K.at(OUT + 0.7, 0, 0), K.tip(-PI / 2))]), arm: K.join([K.box(1, 1, -POST - 1, 0.25), K.at(0, 0, POST / 2)], [K.lathe([[1.6, -1.6], [1.6, 1.6]], 24), K.at(0, 0, POST)]),
      // the water key on the slide's bow, the lock and the rest for a thumb, the weight behind the head, the four ferrules of the tuning slide
      spit: K.join([K.box(0.5, 4.2, 0.35, 0.12), K.mul(K.at(-r1 + 0.6, -r1 * 0.35, 1.5), K.tip(0.5))], [K.lathe([[0.62, 0], [0.62, 0.35], [0.001, 0.4]], 18), K.mul(K.at(-1.2, -r1 + 0.1, 1.1), side)], [K.box(1.4, 0.5, 0.5, 0.12), K.at(-r1 + 0.5, -r1 * 0.35, 1.2)]),
      lock: K.join([K.lathe([[0.98, -0.8], [1.45, -0.7], [1.45, 0.7], [0.98, 0.8]], 28)], [K.box(1.5, 0.5, 0.6, 0.15), K.at(1.7, 0, 0)]), weight: K.join([K.lathe([[0.001, -1.7], [2.1, -1.6], [2.3, -1.2], [2.3, 1.2], [2.1, 1.6], [0.001, 1.7]], 36), side], [K.box(0.9, 0.9, 2.6, 0.2), K.at(0, 0, 1.6)]),
      joints: K.join(...[[-r2, 0], [r2, 0], [-r2, -5.5], [r2, -5.5]].map(([x, y]) => [K.lathe([[0.8, -0.8], [1.12, -0.65], [1.12, 0.65], [0.8, 0.8]], 24), K.at(x, y, 0)]), ...[-r2, r2].map(x => [K.lathe([[0.93, -5.5], [0.93, 0]], 20), K.at(x, 0, 0)])),
      bell, ferrule: K.lathe([[0.8, -1.4], [1.35, -1.2], [1.35, 1.2], [0.8, 1.4]], 24),
      cup: K.lathe([[0.72, -1], [0.78, 0], [1.25, 2.6], [1.45, 3.4], [1.5, 3.8], [1.2, 3.9], [0.9, 3], [0.2, 1.2]], 32),
      lip: K.join([K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, Math.cos(a) * 0.95), Math.sin(a) * 2.3]; }), 24), side]),
      cheek: K.join([K.box(9, 1.2, 9, 0.4)], [K.lathe([[2.7, -2.4], [3.3, -0.6]], 32)]), lid: K.box(9, 1.2, 9, 0.4), fold: K.join([K.box(8.4, 0.35, 8.4, 0.1)]), pleat: K.box(7.4, 0.9, 7.4, 0.1), spout: K.lathe([[0.7, 0], [0.7, 1]], 16),
      straight: cone([[0.001, -6], [6.4, -6], [6.6, -5.6], [3.0, 7], [1.7, 13], [0.001, 13.2]].slice().reverse()), cupmute: cone([[0.001, -5.4], [7.6, -5.4], [8.0, -5], [8.2, -1.8], [7.7, -1.6], [4.6, -3.4], [3.0, 5], [1.7, 12], [0.001, 12.2]].slice().reverse()),
      harmon: cone([[0.001, -8.6], [1.2, -8.6], [1.2, -7], [4.4, -6.4], [5.4, -4.4], [5.0, -2], [3.0, 3], [2.2, 10], [0.001, 10]].slice().reverse()), plunger: cone([[7.0, -1.6], [7.4, -1.7], [7.2, -3], [5.4, -6.2], [1.6, -7.4], [1.5, -8.6], [0.001, -8.6], [0.001, -7], [5, -5.6], [6.8, -2.8], [7.0, -1.6]]), stick: K.lathe([[0.9, -22], [1.1, -21], [0.9, -8]], 16),
      haft: K.join([K.lathe([[0.75, -ARM], [0.65, -4], [0.95, 0], [0.95, 5], [0.7, 6], [0.001, 6]], 16)], [K.lathe([[0.8, -2.2], [0.8, 2.2]], 20), side]), hook: K.join([K.box(1.2, 1, D + 1.4, 0.2), K.at(2.4, -1.5, 0)], [K.box(3.4, 1, 6, 0.3), K.at(1.6, -1.6, 0)], [K.box(1, 5, 1, 0.2), K.at(0, 0, 2.6)], [K.box(1, 5, 1, 0.2), K.at(0, 0, -2.6)]),
      head: K.join([K.lathe([[0.001, -4.6], [1.35, -4.6], [1.5, -4.3], [1.5, -3], [1.05, -2.6], [1.15, 1], [0.95, 2]], 28), K.mul(K.at(0, -ARM, 0), K.tip(-PI / 2))], [K.box(4.5, 0.9, 2.2, 0.25), K.mul(K.at(3.6, -ARM - 0.7, 0), K.tip(-0.35))]),
      valve: K.join([K.lathe([[0.8, 0], [0.8, 5], [0.001, 5]], 18), K.tip(-PI / 2)], [K.lathe([[0.9, 0], [0.9, 7], [1.1, 7.2]], 18), K.at(5.6, -5, 0)]), riser: K.lathe([[0.9, 1.6], [0.9, H + 4.4]], 18), wheel: K.join([K.lathe([[2.1, -0.45], [2.7, 0], [2.1, 0.45]], 32)], [K.box(4.6, 0.6, 0.7, 0.2)], [K.box(0.7, 0.6, 4.6, 0.2)]),
      ball: K.lathe(Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + PI * i / 16; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 20), ring: K.lathe([[1.0, -0.16], [1.3, -0.16], [1.3, 0.16], [1.0, 0.16]], 24), dark: K.lathe([[0.001, 0.02], [1, 0.02], [1, 0]].reverse(), 20),
      sight: K.lathe([[1.35, -1], [1.35, 1]], 24), collar: K.lathe([[1.0, -0.7], [1.55, -0.5], [1.55, 0.5], [1.0, 0.7]], 24), squeezed: K.lathe([[1.02, -2.2], [0.9, -1], [0.55, 0], [0.9, 1], [1.02, 2.2]], 24), rag: K.lathe([[0.3, -1], [1.0, -0.8], [0.85, -0.3], [1.05, 0.1], [0.8, 0.5], [0.95, 0.9], [0.3, 1]], 14),
    };
  },
  draw(P, t) {
    const whole = parts(t), far = pulled(t), low = BOW - far, high = Math.max(1, face(t)), told = t.told.length > 9, ring = t.still ? 0 : told ? t.eased(7) : 0, shake = told && !t.still ? t.eased(8) : 0, blur = [Math.min(1, ring * 1.4)], tone = told && !t.still ? t.eased(10) : 0;
    const bell = whole === 0 || whole === 2, slide = whole === 0 || whole === 1, sunk = -(RIM - 2.4), fell = -(BOW - 12);
    P.part('foot', 'wood', 'walnut', { x: CX }); P.part('post', 'metal', 'steel');
    // ---- the player: a chest that is pressed, and two lips over the mouthpiece
    const mouth = slide ? IN : whole === 2 ? OUT : (IN + OUT) / 2 - 1, breath = told ? t.eased(2) : 0, tall = 11 - 5 * breath, open = told ? 0.12 + 0.5 * t.eased(1) : 0.12, from = TOP + 4.6;
    P.in({ x: mouth, y: shake * 0.4 }, () => {
      P.part('cup', 'metal', 'steel', { y: TOP });
      for (const s of [-1, 1]) P.part('lip', 'rubber', 'red', { x: s * (0.9 + open * 0.5), y: from, size: [1, 0.8, 1] });
      P.part('cheek', 'wood', 'beech', { y: from + 2.4 }); for (let i = 0; i < 5; ++i) { const y = from + 3 + tall * (i + 0.5) / 5; P.part('pleat', 'rubber', 'black', { y }); P.part('fold', 'rubber', 'red', { y: y + tall / 10 }); }
      P.part('lid', 'wood', 'beech', { y: from + 3.4 + tall });
    });
    // ---- the horn
    P.in({ y: whole === 3 ? fell : slide ? shake * 0.4 : fell, x: 0 }, () => {
      P.part('tube', 'metal', 'steel', { x: IN, y: BOW + 4, size: [1, TOP - BOW - 4, 1], how: blur }); P.part('tube', 'metal', 'steel', { x: OUT, y: BOW + 4, size: [1, TOP - BOW - 4, 1] });
      P.part('brace', 'metal', 'brass', { x: (IN + OUT) / 2, y: TOP - 5 }); P.part('cuff', 'metal', 'brass', { x: IN, y: TOP - 5 }); P.part('cuff', 'metal', 'brass', { x: OUT, y: TOP - 5 }); P.part('lock', 'metal', 'steel', { x: IN, y: TOP - 8.4 });
      P.in({ y: slide ? low : BOW }, () => {
        for (const x of [IN, OUT]) { P.part('sleeve', 'metal', 'brass', { x, size: [1, 66, 1] }); P.part('cuff', 'metal', 'brass', { x, y: 65 }); }
        P.part('bow', 'metal', 'brass', { x: (IN + OUT) / 2 }); P.part('spit', 'metal', 'steel', { x: (IN + OUT) / 2 }); P.part('grip', 'rubber', 'blue', { x: (IN + OUT) / 2, y: 58 });
        if (slide) P.part('arm', 'metal', 'steel', { x: (IN + OUT) / 2, y: 52 });
      });
    });
    P.in({ y: bell ? shake * 0.4 : sunk }, () => {
      P.part('tube', 'metal', 'brass', { x: OUT, y: TOP - 1, size: [1.04, ARCH - TOP + 1, 1.04] }); P.part('arch', 'metal', 'brass', { x: (OUT + BELL) / 2, y: ARCH }); P.part('joints', 'metal', 'steel', { x: (OUT + BELL) / 2, y: ARCH }); P.part('weight', 'metal', 'brass', { x: OUT + 2.4, y: ARCH - 8.5, z: -2.6 }); P.part('stay', 'metal', 'brass', { y: ARCH - 14 }); P.part('ferrule', 'rubber', 'blue', { x: OUT, y: TOP + 2 });
      P.part('bell', 'metal', 'brass', { x: BELL, y: RIM, how: blur });
      const m = mute(t); if (m === 1) P.part('straight', 'paper', 'blue', { x: BELL, y: RIM }); if (m === 2) P.part('cupmute', 'paper', 'blue', { x: BELL, y: RIM }); if (m === 3) P.part('harmon', 'metal', 'blue', { x: BELL, y: RIM }); if (m === 4) { P.part('plunger', 'rubber', 'blue', { x: BELL, y: RIM - 1 }); P.part('stick', 'wood', 'beech', { x: BELL, y: RIM - 1 }); }
    });
    // ---- what hands have done to it, on the tube where it was done. Where something is inside there is a glass sleeve to see it
    for (const [what, much, where] of t.lies) {
      const p = along(where / 100, slide ? far : 0), q = along(Math.min(1, where / 100 + 0.004), slide ? far : 0), lean = Math.atan2(q[1] - p[1], q[0] - p[0]) - PI / 2, up = p[0] === BELL ? p[1] - RIM : 99, r = Math.max(1, wide(up) / 1), onSlide = where / 100 < 0.62, y = (onSlide ? slide : bell) ? 0 : onSlide ? fell : sunk;
      P.in({ x: p[0], y: p[1] + y, tip: lean }, () => {
        if (what === 'hole') P.in({ z: r + 0.02, roll: PI / 2 }, () => { P.part('dark', 'flat', 'black', { size: [much / 20, 1, much / 20], y: 0.12 }); P.part('ring', 'rubber', 'blue', { size: Math.max(0.55, much / 20) }); });
        else if (what === 'dent') { P.part('squeezed', 'metal', 'brass', { size: [r * (1.25 - much / 400), 1, r * 1.1] }); P.part('collar', 'rubber', 'blue', { y: 2.6, size: [r, 0.6, r] }); P.part('collar', 'rubber', 'blue', { y: -2.6, size: [r, 0.6, r] }); }
        else {
          const long = what === 'rag' ? Math.min(12, 2 + much * 0.4) : Math.min(12, 2.4 + much * 0.35), n = Math.min(12, Math.ceil(much));
          P.part('sight', 'glass', [0.85, 0.92, 0.95], { size: [r, long, r] }); for (const s of [-1, 1]) P.part('collar', 'rubber', 'blue', { y: s * long, size: r });
          if (what === 'rag') P.part('rag', 'felt', 'red', { size: [r * 1.2, long * 0.92, r * 1.2] });
          else for (let i = 0; i < n; ++i) P.part('ball', 'enamel', [[0.1, 0.35, 0.3], [0.45, 0.06, 0.05], [0.75, 0.6, 0.2], [0.85, 0.86, 0.9]][i % 4], { x: 0.45 * r * (i % 2 ? 1 : -1) * 0.6, z: 0.5 * r, y: -long + 1 + (2 * long - 2) * (i + 0.5) / n + (t.still ? 0 : 0.18 * tone * Math.sin(t.secs * 31 + i * 2.4)), size: 0.62 });
        }
      });
    }
    // ---- the hammer, over the edge
    P.in({ x: HOOK[0], y: HOOK[1] }, () => { P.part('hook', 'metal', 'steel'); P.in({ tip: HITS + swing(t) }, () => { P.part('haft', 'wood', 'beech'); P.part('head', 'enamel', 'blue'); }); });
    // ---- the water, its tap, and what comes up through it
    P.part('valve', 'metal', 'brass', { x: EDGE - 4, y: H + 9, z: 13 }); P.part('wheel', 'rubber', 'blue', { x: EDGE - 3, y: H + 11.6, z: 13, turn: high * 0.35 });
    P.part('riser', 'metal', 'brass', { x: EDGE + 1.6, z: 13 });
    const gone = told ? t.told[9] : 0, k = t.keep; if (k.count !== gone) { if (k.count != null && gone) (k.air ||= []).push({ x: BELL + (t.dice(gone) - 0.5) * 18, z: 8 + 4 * t.dice(gone + 5), y: RIM - 0.5, r: 0.9 + 1.5 * t.dice(gone + 9) }); k.count = gone; }
    if (k.air) k.air = k.air.filter(q => { q.y += t.dt * 38; if (q.y > high - q.r) return false; for (const [dx, dy, s] of [[0, 0, 1], [1.4, -2.2, 0.5], [-1.1, -3.6, 0.35]]) if (q.y + dy > RIM - 1) P.part('ball', 'glass', [0.9, 0.97, 1], { x: q.x + dx + 0.4 * Math.sin(q.y * 0.6), y: q.y + dy, z: q.z, size: [q.r * s * 1.2, q.r * s * 0.85, q.r * s * 1.2] }); return true; });
    P.light(BELL, RIM - 6, 0, 34, 'sound', Math.min(0.5, tone * 0.6));
    P.part('tank', 'glass', [0.80, 0.90, 0.88], { x: CX }); P.part('water', 'blur', [0.05, 0.42, 0.46], { glow: 0.4, x: CX, y: 1.7 + (high - 1.7) / 2, size: [1.035, high - 1.7, 1.05] }); // (just outside the glass: of what is clear only the nearest is seen)
    P.part('face', 'water', [0.30, 0.95, 1], { x: CX, y: high, tip: told && !t.still ? Math.max(-0.03, Math.min(0.03, 0.006 * (t.eased(4) - 1) + 0.01 * tone * Math.sin(t.secs * 9))) : 0, how: [0, 0, 24] });
  },
  /** what a hand can take hold of: the slide, the hammer, the mute, the joint that takes it apart, the tap, and what was put in it */
  grips(t) {
    const whole = parts(t), far = pulled(t), slide = whole === 0 || whole === 1, bell = whole === 0 || whole === 2, list = [];
    if (slide) list.push({ dial: 'SLIDE', at: [(IN + OUT) / 2, BOW - far + 58, 1], by: [0, -out(6.02), 0] });
    list.push({ dial: 'WATER', at: [EDGE - 3, H + 11.6, 13], by: [0, 34, 0] }, { dial: 'PARTS', tap: true, at: [OUT, bell ? TOP + 2 : TOP + 2 - RIM + 2.4, 1] }, { dial: 'MUTE', tap: true, at: [BELL, (bell ? RIM : 2.4) - 4, 6], r: 26 });
    const a = HITS + swing(t); list.push({ dial: 'HAMMER', tap: true, at: [HOOK[0] + Math.sin(a) * ARM, HOOK[1] - Math.cos(a) * ARM, 2] });
    if (bell) list.push({ part: 0, along: 0.15, at: [BELL + 3, RIM + 9, 4], r: 34 });
    t.lies.forEach((q, i) => list.push({ lies: i, at: along(q[2] / 100, slide ? far : 0), way: f => along(f / 100, slide ? far : 0) }));
    return list;
  },
});
})();
