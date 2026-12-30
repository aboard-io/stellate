// The trombone as it is drawn, from curves: it hangs bell down in a tall glass tank, its slide beside it, and is played by a pair of rubber lips
// on a small bellows. An arm on a post holds the slide by its brace. A carpenter's hammer hangs from a bar over the tank and falls square on the
// bell. An eccentric wheel stands behind, with a rod to the water's valve and one to the slide's arm. Where they all are is the engine's
// (src/stellate88/table/Trombone.h, which has the same measures). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, RIM = 115, BOW = 66, BORE = 274, TOP = 142, ARCH = 169, IN = -16, OUT = -7, BELL = 7, W = 65, CX = 7.5, EDGE = 40, D = 34, H = 142, POST = -13.2, ARM = 30;
// the hammer: its face meets the flare 2.5 cm over the rim, where that leans 43 degrees, and it is drawn back along the same line. Its pin is thirty
// centimetres off, aside of the tube
const LEAN = 43 * PI / 180, PIN = [-1.8, 140.5, 12.7], ASIDE = 0.4376, BACK = 0.505;
// the wheel: where it stands, how far out its two pins are, and what its rods go to
const HUB = [18, 163, -14.5], CRANK = 7, VALVE = [EDGE - 4, H + 9];
const TAG = [11, 6.9, 9.2, 6.3, 8.4]; // how far out in front the blue of each mute is
const out = semis => BORE * 0.5 * (Math.pow(2, semis / 12) - 1), wide = x => 10.8 * Math.pow(1 + Math.max(0, x) / 2.2, -0.7);
const arc = (cx, cy, r, from, to, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]; });
/** the middle of the tube, f of the way from the lips to the rim of the bell, with the slide so many cm out: [x, y, z] */
const along = (f, far) => {
  const low = BOW - far, r1 = (OUT - IN) / 2, r2 = (BELL - OUT) / 2, parts = [TOP - low, PI * r1, ARCH - low, PI * r2, ARCH - RIM], all = parts.reduce((s, v) => s + v, 0); let s = Math.max(0, Math.min(1, f)) * all;
  if (s <= parts[0]) return [IN, TOP - s, 0]; s -= parts[0]; if (s <= parts[1]) { const a = PI + s / r1; return [IN + r1 + Math.cos(a) * r1, low + Math.sin(a) * r1, 0]; }
  s -= parts[1]; if (s <= parts[2]) return [OUT, low + s, 0]; s -= parts[2]; if (s <= parts[3]) { const a = PI - s / r2; return [OUT + r2 + Math.cos(a) * r2, ARCH + Math.sin(a) * r2, 0]; } return [BELL, ARCH - (s - parts[3]), 0];
};
// what the engine says of a dial's part. While it rests (the song stands still, so it says the same again) it is where a hand has just put it
const live = (t, id, i, most, speed) => {
  const to = Math.min(most, t.v(id)), q = (t.keep.live ||= {})[id] ||= { to, quiet: 0 }; if (!t.told.length) return to;
  const said = t.told.join(); if (to !== q.to) { q.to = to; q.hand = true; } if (said !== q.said) { q.said = said; q.quiet = 0; } else q.quiet += t.dt;
  if (Math.abs(t.told[i] - to) < 0.3) q.hand = false; if (!q.hand || q.quiet < 0.3) { q.at = null; return t.eased(i); }
  q.at ??= t.eased(i); return (q.at += Math.max(-speed * t.dt, Math.min(speed * t.dt, to - q.at)));
};
// what blows have done to it, as the engine says it (Trombone.h, tell): the joints that let go, the hole in the tank, the worst dent
const hurt = t => { const n = t.told.length > 10 ? Math.floor(t.told[9] / 1000) : 0, d = t.told.length > 10 ? Math.floor(t.told[10]) : 0; return { off: n & 3, leak: n >> 2 ? (n >> 2) * 10 - 5 : 0, dent: (d >> 5) * 10, at: (d & 31) / 31 }; };
const parts = t => Math.round(t.at('PARTS') / 100 * 3) | hurt(t).off, mute = t => Math.round(t.at('MUTE') / 25), pulled = t => out(Math.max(0, t.action?.notes.length && t.told.length ? t.told[0] : live(t, 'SLIDE', 0, 99, 14)));
// (the tank is only filled as the dial goes up: its lowest six centimetres, where the bell is well clear of it, fill it from its foot)
const face = t => { const w = live(t, 'WATER', 6, 26, 60); return w > -4 ? RIM + w : 7 + Math.max(0, w + 10) / 6 * (RIM - 11); }, swing = t => (t.told.length > 5 && t.v('HAMMER') > 0 && parts(t) % 2 === 0 ? t.stroke(0.085) : 1) * BACK;
/** a place on the haft, so far from its pin, as it is swung */
const haft = (far, a) => { const x = Math.sin(a) * far, y = -Math.cos(a) * far, Y = y * Math.cos(ASIDE), z = y * Math.sin(ASIDE), c = Math.cos(LEAN), s = Math.sin(LEAN); return [PIN[0] + x * c - Y * s, PIN[1] + x * s + Y * c, PIN[2] + z]; };
S88TableLook('trombone', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'brass', player: 'builtin', selfWhy: 'Built-in rubber lips, bellows, and eccentric slide arm',
    wide: 3.5, range: [40, 72], front: [0, 0, 1], mouth: [IN, TOP, 0], hold: [OUT, 125, 0],
    slide: { at: [(IN + OUT) / 2, BOW + 58, 0], dir: [0, -1, 0], span: out(6.02) },
  }) : {}),
  ends: { in: [[-22, 157, -4], [40.4, 12, 8]], out: [[40.4, 6, 12]] }, front: true,
  shapes(K) {
    const side = K.roll(PI / 2), glass = [-1, 1].flatMap(s => [[K.box(W, H, 0.5, 0.15), K.at(0, H / 2, s * D / 2)], [K.box(0.5, H, D, 0.15), K.at(s * W / 2, H / 2, 0)]]), r1 = (OUT - IN) / 2, r2 = (BELL - OUT) / 2;
    // the bell, from its rim up: outside, over the rolled rim, and inside again
    const flare = Array.from({ length: 44 }, (_, i) => { const x = Math.pow(i / 43, 2.2) * (ARCH - RIM); return [Math.max(0.78, wide(x)), x]; });
    const bell = K.lathe([...flare.slice().reverse().map(([r, x]) => [r, x]), [10.98, -0.1], [11.0, -0.35], [10.8, -0.42], ...flare.map(([r, x]) => [Math.max(0.6, r - 0.12), x])], 72);
    const cone = (list, n = 40) => K.lathe(list, n);
    return {
      tank: K.join(...glass), foot: K.join([K.box(W + 2, 1.6, D + 2, 0.4), K.at(0, 0.8, 0)]), water: K.box(W - 0.8, 1, D - 0.8, 0.02), face: K.box(W - 0.9, 0.1, D - 0.9, 0.02),
      crack: K.join(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = i * 0.698 + 0.3 * Math.sin(i * 5), l = 2.2 + 1.8 * Math.abs(Math.sin(i * 7)); return [K.box(l, 0.16, 0.12, 0.03), K.mul(K.tip(a), K.at(0.9 + l / 2, 0, 0))]; })), guide: K.lathe([[0.5, 0], [0.5, 1]], 14),
      post: K.join([K.box(1.1, 1.1, 2 - POST, 0.3), K.at(IN, 170, POST / 2)], [K.box(6, 1.1, 1.1, 0.3), K.at((IN + OUT) / 2 - 2, 170, POST)], [K.lathe([[0.9, 1.6], [0.9, 176], [0.001, 176.4]], 20), K.at((IN + OUT) / 2, 0, POST)], [K.box(1.2, 1.2, -POST, 0.3), K.at(OUT, 150, POST / 2)], [K.box(1.2, 1.2, -POST, 0.3), K.at(OUT, 164, POST / 2)], [K.box(6, 1.2, 1.2, 0.3), K.at((IN + OUT) / 2 + 2, 150, POST)], [K.box(6, 1.2, 1.2, 0.3), K.at((IN + OUT) / 2 + 2, 164, POST)]),
      tube: K.lathe([[0.74, 0], [0.74, 1]], 20), sleeve: K.lathe([[0.98, 0], [0.98, 1]], 20), cuff: K.lathe([[1.0, -1.1], [1.25, -1], [1.25, 1], [1.0, 1.1]], 24),
      bow: K.join([K.tube(arc(0, 0, r1, PI, 2 * PI), 0.98, 18)], [K.lathe([[0.001, -1.1], [0.55, -1], [0.55, 0.2]], 16), K.at(0, -r1 - 0.6, 0)]), arch: K.join([K.tube(arc(0, 0, r2, PI, 0), 0.8, 18)], [K.tube([[-r2 * 0.82, r2 * 0.5, 0], [r2 * 0.82, r2 * 0.5, 0]], 0.3, 10)]),
      brace: K.join([K.lathe([[0.42, -r1 + 0.8], [0.42, r1 - 0.8]], 14), K.tip(PI / 2)]), grip: K.join([K.lathe([[0.001, -r1 + 1.1], [0.95, -r1 + 1.2], [1.1, 0], [0.95, r1 - 1.2], [0.001, r1 - 1.1]], 24), K.tip(PI / 2)]),
      stay: K.join([K.lathe([[0.35, 0], [0.35, BELL - OUT - 1.6]], 12), K.mul(K.at(OUT + 0.7, 0, 0), K.tip(-PI / 2))]), arm: K.join([K.box(1.1, 1.1, -POST - 1.4, 0.25), K.at(0, 0, POST / 2 - 0.7)], [K.join([K.lathe([[1.12, -1.1], [1.7, -1], [1.7, 1], [1.12, 1.1], [1.12, -1.1]], 28), K.tip(PI / 2)])], [K.box(1.5, 0.9, 1.6, 0.15), K.at(0, 1.5, 0.6)], [K.join([K.lathe([[0.22, -0.4], [0.22, 1.5], [0.55, 1.6], [0.55, 2.0], [0.001, 2.0]], 14), K.roll(PI / 2)]), K.at(0, 1.5, 1.2)], [K.lathe([[1.6, -1.6], [1.6, 1.6]], 24), K.at(0, 0, POST)]),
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
      haft: K.join([K.lathe([[0.001, -ARM - 1.2], [0.8, -ARM - 1.2], [0.85, -ARM + 2], [0.72, -ARM + 6], [0.9, -14], [1.0, -7], [0.85, -1], [0.7, 1.2], [0.001, 1.3]], 18)]), sleeve_: K.lathe([[1.0, -13], [1.32, -12.8], [1.4, -10], [1.28, -7], [1.36, -4.2], [1.0, -4]], 24),
      head: K.join([K.lathe([[0.001, -4.6], [1.35, -4.6], [1.5, -4.35], [1.5, -3], [1.05, -2.5], [1.2, -1.2], [1.25, 1.2], [1.0, 2]], 32), K.mul(K.at(0, -ARM, 0), K.tip(-PI / 2))], ...[-0.62, 0.62].map(z => [K.tube([[1.6, 0, z * 0.7], [3.2, -0.15, z * 0.8], [4.8, -0.9, z], [6.0, -2.2, z * 1.15]], 0.45, 10), K.at(0, -ARM, 0)])),
      gantry: K.join([K.box(1.2, 1.2, D + 1.6, 0.25), K.at(PIN[0], H + 1, 0)], ...[-1, 1].map(q => [K.box(3, 2.6, 0.7, 0.2), K.at(PIN[0], H, q * (D / 2 + 0.6))]), ...[-1, 1].map(q => [K.box(1.4, 4.4, 0.35, 0.1), K.at(PIN[0], PIN[1] + 1, PIN[2] + q * 1.4)])), pin: K.join([K.lathe([[0.001, -2.1], [0.55, -2.1], [0.55, -1.7], [0.35, -1.6], [0.35, 1.6], [0.55, 1.7], [0.55, 2.1], [0.001, 2.1]], 18), side], ...[-1, -0.6, 0.6, 1].map(z => [K.lathe([[0.55, -0.13], [0.8, -0.13], [0.8, 0.13], [0.55, 0.13]], 20), K.mul(K.at(0, 0, z * 1.1), side)])),
      disc: K.join([K.lathe([[7.6, -0.7], [9, -0.7], [9.15, 0], [9, 0.7], [7.6, 0.7], [7.6, -0.7]], 64), side], ...[0, 1, 2].map(i => [K.box(15.6, 1.4, 0.8, 0.2), K.roll(0), K.tip(i * PI / 3)]).map(([m, , q]) => [m, q]), [K.lathe([[0.001, -1], [1.7, -1], [1.7, 1], [0.001, 1]], 28), side]), rim_: K.join([K.tube(arc(0, 0, 9.3, 0, 2 * PI, 60), 0.42, 10)]),
      knob: K.join([K.lathe([[0.001, 0], [0.75, 0], [0.75, 1.5], [0.95, 1.6], [0.95, 2.1], [0.001, 2.1]], 20), side]), rod: K.lathe([[0.34, 0], [0.34, 1]], 12), tele: K.lathe([[0.36, -0.2], [0.62, 0], [0.62, 13], [0.36, 13.3]], 16), eye: K.join([K.lathe([[0.7, -0.35], [1.15, -0.3], [1.15, 0.3], [0.7, 0.35], [0.7, -0.35]], 22), side]), shaft: K.join([K.lathe([[0.45, HUB[2] - 1], [0.45, 13]], 14), side]), crank: K.join([K.box(0.9, 7, 0.7, 0.2), K.at(0, 3, 0)], [K.lathe([[0.001, -0.8], [1.1, -0.8], [1.1, 0.8], [0.001, 0.8]], 20), side]),
      bracket: K.join([K.box(1.4, 1.4, 3.6, 0.3), K.at(HUB[0], HUB[1], HUB[2] - 1.6)]), board: K.box(W + 1, 178, 0.8, 0.3), behind: K.box(W - 1.4, 1, 0.1, 0.02), line: K.join(...[-1, 1].flatMap(q => [[K.box(W + 0.5, 0.32, 0.12, 0.03), K.at(0, 0, q * (D / 2 + 0.32))], [K.box(0.12, 0.32, D + 0.5, 0.03), K.at(q * (W / 2 + 0.32), 0, 0)]])),
      // where a mute goes: a clip on the rim. And the tag that one is taken out by
      socket: K.join([K.box(2.6, 1.7, 0.45, 0.18), K.at(0, 0.5, 11.35)], [K.box(2.6, 0.4, 1.8, 0.15), K.at(0, -0.55, 10.6)]), tag: K.join([K.box(2.6, 1.9, 0.5, 0.2)], [K.box(1.2, 0.8, 1.6, 0.2), K.at(0, 0, -0.9)]),
      valve: K.join([K.lathe([[0.8, 0], [0.8, 5], [0.001, 5]], 18), K.tip(-PI / 2)], [K.lathe([[0.9, 0], [0.9, 7], [1.1, 7.2]], 18), K.at(5.6, -5, 0)]), riser: K.lathe([[0.9, 1.6], [0.9, H + 4.4]], 18), wheel: K.join([K.lathe([[2.1, -0.45], [2.7, 0], [2.1, 0.45]], 32)], [K.box(4.6, 0.6, 0.7, 0.2)], [K.box(0.7, 0.6, 4.6, 0.2)]),
      ball: K.lathe(Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + PI * i / 16; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 20), ring: K.lathe([[1.0, -0.16], [1.3, -0.16], [1.3, 0.16], [1.0, 0.16]], 24), dark: K.lathe([[0.001, 0.02], [1, 0.02], [1, 0]].reverse(), 20),
      sight: K.lathe([[1.35, -1], [1.35, 1]], 24), collar: K.lathe([[1.0, -0.7], [1.55, -0.5], [1.55, 0.5], [1.0, 0.7]], 24), squeezed: K.lathe([[1.02, -2.2], [0.9, -1], [0.55, 0], [0.9, 1], [1.02, 2.2]], 24), rag: K.lathe([[0.3, -1], [1.0, -0.8], [0.85, -0.3], [1.05, 0.1], [0.8, 0.5], [0.95, 0.9], [0.3, 1]], 14),
    };
  },
  more(K, name) {
    if (name !== 'tornSlide' && name !== 'tornBell') return null;
    const slide = name === 'tornSlide', r = slide ? 0.74 : 0.77;
    return K.torn((a, h, dent) => [(r + dent) * Math.cos(a), h, (r + dent) * Math.sin(a)],
      slide ? TOP - BOW - 4 : ARCH - TOP, slide ? 18 : 10, slide ? 2 : 1);
  },
  draw(P, t) {
    const whole = parts(t), far = pulled(t), low = BOW - far, high = Math.max(1, face(t)), told = t.told.length > 9, ring = t.still || !told ? 0 : t.told[10] % 1, shake = told && !t.still ? t.eased(11) : 0, blur = [Math.min(1, ring * 1.4)], breath = told ? t.eased(4) : 0, tone = t.still ? 0 : Math.min(1, 0.7 * breath + 0.5 * ring), k = t.keep;
    const broken = hurt(t).off;
    const bell = whole === 0 || whole === 2, slide = whole === 0 || whole === 1, sunk = -(RIM - 2.4), fell = -(BOW - 12);
    if (!t.bare) {
      P.part('foot', 'walnut', null, { x: CX }); P.part('board', 'ivorySubstitute', [0.80, 0.79, 0.74], { x: CX, y: 90.6, z: -D / 2 - 1.1 }); P.part('post', 'springSteel');
      // ---- the player: a chest that is pressed, and two lips over the mouthpiece
      const mouth = slide ? IN : whole === 2 ? OUT : (IN + OUT) / 2 - 1, tall = 11 - 5 * breath, open = told ? 0.12 + 0.5 * t.eased(1) : 0.12, from = TOP + 4.6;
      P.in({ x: mouth, y: shake * 0.4 }, () => {
        P.part('cup', 'springSteel', null, { y: TOP });
        for (const s of [-1, 1]) P.part('lip', 'rubber', 'red', { x: s * (0.9 + open * 0.5), y: from, size: [1, 0.8, 1] });
        P.part('cheek', 'beech', null, { y: from + 2.4 }); for (let i = 0; i < 5; ++i) { const y = from + 3 + tall * (i + 0.5) / 5; P.part('pleat', 'rubber', null, { y, size: [1, tall / 4.4, 1] }); P.part('fold', 'rubber', 'red', { y: y + tall / 10 }); }
        P.part('lid', 'beech', null, { y: from + 3.4 + tall });
      });
      P.part('guide', 'springSteel', null, { x: mouth, y: from + 4 + tall, size: [1, 169.5 - from - 4 - tall, 1] }); // (its lid is held from above, and slides there)
    } else P.part('cup', 'springSteel', null, { x: IN, y: TOP });
    // ---- the horn
    P.in({ y: whole === 3 ? fell : slide ? shake * 0.4 : fell, x: 0 }, () => {
      P.part('tube', 'springSteel', null, { x: IN, y: BOW + 4, size: [1, TOP - BOW - 4, 1], how: blur }); if (broken) P.part('tornSlide', 'springSteel', null, { x: OUT, y: BOW + 4 });
      else P.part('tube', 'springSteel', null, { x: OUT, y: BOW + 4, size: [1, TOP - BOW - 4, 1] });
      P.part('brace', 'brass', null, { x: (IN + OUT) / 2, y: TOP - 5 }); P.part('cuff', 'brass', null, { x: IN, y: TOP - 5 }); P.part('cuff', 'brass', null, { x: OUT, y: TOP - 5 }); P.part('lock', 'springSteel', null, { x: IN, y: TOP - 8.4 });
      P.in({ y: slide ? low : BOW }, () => {
        for (const x of [IN, OUT]) { P.part('sleeve', 'brass', null, { x, size: [1, 66, 1] }); P.part('cuff', 'brass', null, { x, y: 65 }); }
        P.part('bow', 'brass', null, { x: (IN + OUT) / 2 }); P.part('spit', 'springSteel', null, { x: (IN + OUT) / 2 }); P.part('grip', 'rubber', slide ? 'blue' : 'black', { x: (IN + OUT) / 2, y: 58 });
        if (slide && !t.bare) P.part('arm', 'springSteel', null, { x: (IN + OUT) / 2, y: 58 });
      });
    });
    P.in({ y: bell ? shake * 0.4 : sunk }, () => {
      if (broken) P.part('tornBell', 'brass', null, { x: OUT, y: TOP });
      else P.part('tube', 'brass', null, { x: OUT, y: TOP - 1, size: [1.04, ARCH - TOP + 1, 1.04] });
      P.part('arch', 'brass', null, { x: (OUT + BELL) / 2, y: ARCH }); P.part('joints', 'springSteel', null, { x: (OUT + BELL) / 2, y: ARCH }); P.part('weight', 'brass', null, { x: OUT + 2.4, y: ARCH - 8.5, z: -2.6 }); P.part('stay', 'brass', null, { y: ARCH - 14 }); P.part('ferrule', 'rubber', 'blue', { x: OUT, y: TOP + 2 });
      { const of = t.made('BELL'); P.part('bell', of, null, { x: BELL, y: RIM, how: of === 'maple' ? null : blur }); }
      const m = mute(t); if (m === 0 && bell) P.part('socket', 'rubber', 'blue', { x: BELL, y: RIM - 0.1 }); if (m === 1) P.part('straight', 'aluminium', null, { x: BELL, y: RIM }); if (m === 2) P.part('cupmute', 'card', [0.50, 0.13, 0.09], { x: BELL, y: RIM }); if (m === 3) P.part('harmon', 'bronze', 'copper', { x: BELL, y: RIM }); if (m === 4) { P.part('plunger', 'rubber', [0.42, 0.13, 0.08], { x: BELL, y: RIM - 1 }); P.part('stick', 'beech', null, { x: BELL, y: RIM - 1 }); } if (m) P.part('tag', 'rubber', 'blue', { x: BELL, y: RIM - 4, z: TAG[m] });
    });
    // ---- what hands have done to it, on the tube where it was done. Where something is inside there is a glass sleeve to see it
    const harm = hurt(t); for (const [what, much, where, blow] of harm.dent ? [...t.lies, ['dent', harm.dent, harm.at * 100, true]] : t.lies) {
      const p = along(where / 100, slide ? far : 0), q = along(Math.min(1, where / 100 + 0.004), slide ? far : 0), lean = Math.atan2(q[1] - p[1], q[0] - p[0]) - PI / 2, up = p[0] === BELL ? p[1] - RIM : 99, r = Math.max(1, wide(up) / 1), onSlide = where / 100 < 0.62, y = (onSlide ? slide : bell) ? 0 : onSlide ? fell : sunk;
      P.in({ x: p[0], y: p[1] + y, tip: lean }, () => {
        if (what === 'hole') P.in({ z: r + 0.02, roll: PI / 2 }, () => { P.part('dark', 'flat', 'black', { size: [much / 20, 1, much / 20], y: 0.12 }); P.part('ring', 'rubber', 'blue', { size: Math.max(0.55, much / 20) }); });
        else if (what === 'dent') { P.part('squeezed', 'brass', null, { size: [r * (1.25 - much / 400), 1, r * 1.1] }); if (blow) return; P.part('collar', 'rubber', 'blue', { y: 2.6, size: [r, 0.6, r] }); P.part('collar', 'rubber', 'blue', { y: -2.6, size: [r, 0.6, r] }); }
        else {
          const long = what === 'rag' ? Math.min(12, 2 + much * 0.4) : Math.min(12, 2.4 + much * 0.35), n = Math.min(12, Math.ceil(much));
          P.part('sight', 'glass', [0.85, 0.92, 0.95], { size: [r, long, r] }); for (const s of [-1, 1]) P.part('collar', 'rubber', 'blue', { y: s * long, size: r });
          if (what === 'rag') P.part('rag', 'damperFelt', 'red', { size: [r * 1.2, long * 0.92, r * 1.2] });
          else for (let i = 0; i < n; ++i) P.part('ball', 'enamel', [[0.1, 0.35, 0.3], [0.45, 0.06, 0.05], [0.75, 0.6, 0.2], [0.85, 0.86, 0.9]][i % 4], { x: 0.45 * r * (i % 2 ? 1 : -1) * 0.6, z: 0.5 * r, y: -long + 1 + (2 * long - 2) * (i + 0.5) / n + (t.still ? 0 : 0.18 * tone * Math.sin(t.secs * 31 + i * 2.4)), size: 0.62 });
        }
      });
    }
    if (t.bare) return;
    // ---- the hammer, on its bar. Drawn back it is out of the way of the bell, and without a bell it hangs there
    P.part('gantry', 'springSteel'); P.in({ x: PIN[0], y: PIN[1], z: PIN[2], tip: LEAN, roll: ASIDE }, () => { P.part('pin', 'brass'); P.in({ tip: swing(t) }, () => { P.part('haft', 'beech'); P.part('sleeve_', 'rubber', 'blue'); P.part('head', 'springSteel'); }); });
    // ---- the wheel. Each rod slides in a tube with a spring in it, so it gives where the two ends come nearer: one pin draws the slide's arm up as the other shuts the valve. When the breath bursts out it kicks the valve over
    const want = told ? (t.told[9] % 1) / 0.99 : 0, d = want - (k.wheel ?? want); k.wheel = (((k.wheel ?? want) + (d - Math.round(d)) * Math.min(1, t.dt * 14)) % 1 + 1) % 1; const spun = 2 * PI * k.wheel + 0.45, kick = told && !t.still ? Math.max(0, Math.min(1, (t.eased(8) - 0.7) / 2)) : 0;
    const link = (x0, y0, x1, y1, z) => { const l = Math.hypot(x1 - x0, y1 - y0), tip = Math.atan2(y1 - y0, x1 - x0) - PI / 2; P.in({ x: x0, y: y0, z, tip }, () => { P.part('eye', 'springSteel'); P.part('rod', 'springSteel', null, { y: 0.9, size: [1, Math.max(0.1, l - 1.8), 1] }); { const s = Math.min(1, l / 34); P.part('tele', 'brass', null, { y: l * 0.45, size: [1, s, 1] }); } P.part('eye', 'springSteel', null, { y: l }); }); };
    P.part('bracket', 'springSteel'); P.in({ x: HUB[0], y: HUB[1], z: HUB[2] + 0.4, tip: spun }, () => { P.part('disc', 'iron'); P.part('rim_', 'rubber', 'blue'); for (const q of [-1, 1]) P.part('knob', 'springSteel', null, { x: q * CRANK, z: 0.5 }); });
    const lever = -0.5 + (high - RIM) * 0.028 - 0.8 * kick + (kick > 0 ? 0.12 * Math.sin(t.secs * 40) * kick : 0), top = [VALVE[0] - Math.sin(lever) * 6, VALVE[1] + Math.cos(lever) * 6]; P.part('shaft', 'springSteel', null, { x: VALVE[0], y: VALVE[1] }); P.in({ x: VALVE[0], y: VALVE[1], z: HUB[2] + 1.6, tip: lever }, () => P.part('crank', 'brass'));
    link(HUB[0] + Math.cos(spun) * CRANK, HUB[1] + Math.sin(spun) * CRANK, top[0], top[1], HUB[2] + 2.4); if (slide) link(HUB[0] - Math.cos(spun) * CRANK, HUB[1] - Math.sin(spun) * CRANK, (IN + OUT) / 2 + 1.6, low + 58, HUB[2] + 2.4);
    // ---- the water, its tap, and what comes up through it
    P.part('valve', 'brass', null, { x: EDGE - 4, y: H + 9, z: 13 }); P.part('wheel', 'rubber', 'blue', { x: EDGE - 3, y: H + 11.6, z: 13, turn: high * 0.35 });
    P.part('riser', 'brass', null, { x: EDGE + 1.6, z: 13 });
    const gone = told ? Math.floor(t.told[9]) % 1000 : 0; if (k.count !== gone) { if (k.count != null && gone) { const a = t.dice(gone) * PI, big = t.told[8] > 1.4 ? 2.2 : 1; (k.air ||= []).push({ x: BELL + Math.cos(a) * 11.5, z: Math.sin(a) * 11.5, y: RIM - 0.8, r: big * (0.55 + 0.8 * t.dice(gone + 9)) }); } k.count = gone; }
    if (k.air) k.air = k.air.filter(q => { q.y += t.dt * 34; if (q.y > high - q.r) return false; for (const [dx, dy, s] of [[0, 0, 1], [1.4, -2.2, 0.5], [-1.1, -3.6, 0.35]]) if (q.y + dy > RIM - 1) P.part('ball', 'steel', [0.86, 0.95, 0.97], { x: q.x + dx + 0.4 * Math.sin(q.y * 0.6), y: q.y + dy, z: q.z, size: [q.r * s * 1.25, q.r * s * 0.8, q.r * s * 1.25] }); return true; });
    P.light(BELL, RIM - 6, 0, 34, 'sound', Math.min(0.5, tone * 0.6));
    // (clear water has no colour of its own on a picture: what is behind it takes it, as a white bath does)
    P.part('behind', 'enamel', [0.56, 0.67, 0.64], { x: CX, y: 1.7 + (high - 1.7) / 2, z: -D / 2 + 0.75, size: [1, high - 1.7, 1] });
    if (harm.leak) { P.part('crack', 'enamel', [0.92, 0.97, 0.98], { x: CX + 14, y: harm.leak, z: D / 2 + 0.5, size: [1.6, 1.6, 1] }); if (high > harm.leak + 0.6) P.part('guide', 'steel', [0.80, 0.93, 0.95], { x: CX + 14, y: 1.7, z: D / 2 + 1.6, size: [1.2, harm.leak - 1.7, 1.2] }); }
    P.part('tank', 'glass', [0.94, 0.98, 0.97], { x: CX }); P.part('line', 'enamel', [0.70, 0.86, 0.86], { x: CX, y: high, glow: 0.5 }); P.part('water', 'glass', [0.20, 0.44, 0.44], { glow: 0.3, x: CX, y: 1.7 + (high - 1.7) / 2, size: [1.035, high - 1.7, 1.05] }); // (just outside the glass: of what is clear only the nearest is seen)
    P.part('face', 'water', [0.55, 0.86, 0.88], { x: CX, y: high, tip: told && !t.still ? Math.max(-0.03, Math.min(0.03, 0.006 * Math.min(4, t.eased(7) - 1) + 0.01 * tone * Math.sin(t.secs * 9))) : 0, how: [0, 0, 24] });
  },
  /** what a hand can take hold of: the slide, the hammer, the mute, the joint that takes it apart, the tap, and what was put in it */
  parts: t => (parts(t) === 0 || parts(t) === 2 ? [{ part: 'BELL', at: [BELL, RIM + 8, 6], r: 70 }] : []),
  grips(t) {
    const whole = parts(t), far = pulled(t), slide = whole === 0 || whole === 1, bell = whole === 0 || whole === 2, list = [];
    if (slide) list.push({ dial: 'SLIDE', at: [(IN + OUT) / 2, BOW - far + 58, 1], by: [0, -out(6.02), 0] });
    list.push({ dial: 'WATER', at: [EDGE - 3, H + 11.6, 13], by: [0, 34, 0] }, { dial: 'PARTS', tap: true, at: [OUT, bell ? TOP + 2 : TOP + 2 - RIM + 2.4, 1] }, { dial: 'WHEEL', tap: true, at: [HUB[0], HUB[1] + 9.3, HUB[2] + 1] }, { dial: 'HAMMER', tap: true, at: haft(9, swing(t)) });
    if (bell) list.push({ dial: 'MUTE', tap: true, at: [BELL, RIM - (mute(t) ? 4 : 0), TAG[mute(t)]], r: 26 });
    if (bell) list.push({ part: 0, along: 0.15, at: [BELL + 3, RIM + 9, 4], r: 34 });
    t.lies.forEach((q, i) => list.push({ lies: i, at: along(q[2] / 100, slide ? far : 0), way: f => along(f / 100, slide ? far : 0) }));
    return list;
  },
});
})();
