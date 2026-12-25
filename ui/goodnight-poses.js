// How Nell and Bert act (docs/GOODNIGHT.md): poses as data, and tracks of them in time. Pure: no canvas, no clock.
// A pose is a flat list of numbers, in units from between the feet, y upwards negative: Nell is 62 tall and Bert 80, ears not
// counted. Left and right are the viewer's. Nell's Bert is to the right; Bert's Nell is to the left.
//   dx dy sq lean     the body: where its weight is, off the ground, squat, bent over (radians, + to the right)
//   lx ly tilt        the head: turned -1..1, nodded, tipped          gx gy lid wide brow   the eyes: where, shut, big, worried
//   mouth open puff   -1 sad .. 1 glad, open, cheeks full             ea eb fa fb           the ears, left then right: out, curl
//   hl* hr* bl br     the hands, and whether each is behind the back  fl* fr* toe           the feet, and where they point
//   lift              Bert's nightshirt, up                           go  door              towards his place of work, the door
//   p q               what the trick holds: breath, coil, moth
// A track is a list of keys [at, pose, over, ease]: from then the body goes to that pose, over so long. It is not a film: any
// moment can be asked for. The eyes go first, then the head, the body, the hands, and the ears last and a little too far. That
// overlap is most of the acting.
//   S88GoodnightPoses.trick(who, id, since, length, still) -> pose, laid over base
//   S88GoodnightPoses.idle(who, name, t, still)            t in ticks: a sixteenth, near enough
// Defines window.S88GoodnightPoses.
(function (root) {
'use strict';
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

const NELL = {
  dx: 0, dy: 0, sq: 0, lean: 0, lx: 0.5, ly: 0, tilt: 0, gx: 0.7, gy: -0.1, lid: 0.12, wide: 0, brow: 0.45,
  mouth: 0.3, open: 0, puff: 0, ea: 1.5, eb: 1.9, fa: 1.5, fb: 1.9,
  hlx: -4, hly: -23, hrx: 5, hry: -22, bl: 0, br: 0,
  flx: -8, fly: 0, frx: 8, fry: 0, toe: 0.3, lift: 0, go: 0, door: 0, p: 0, q: 0,
};
const BERT = {
  dx: 0, dy: 0, sq: 0, lean: 0, lx: -0.5, ly: 0, tilt: 0, gx: -0.7, gy: -0.1, lid: 0.3, wide: 0, brow: 0.1,
  mouth: 0.15, open: 0, puff: 0, ea: 0.1, eb: -0.22, fa: 0.16, fb: 0.4,
  hlx: -13, hly: -17, hrx: 13, hry: -17, bl: 0, br: 0,
  flx: -7, fly: 0, frx: 7, fry: 0, toe: -0.3, lift: 0, go: 0, door: 0, p: 0, q: 0,
};
const REST = { nell: NELL, bert: BERT };

// ---------------------------------------------------------------- the poses: only what differs from standing there
const N = {
  // the wave: a small one from the wrist, and the big one that can be seen from a doorway
  up: { hrx: 30, hry: -66, dx: 1, tilt: -0.08, mouth: 0.7, lid: 0.05, brow: 0.3, ea: 1.35, fa: 1.2 },
  in: { hrx: 24, hry: -70, tilt: 0.02 }, out: { hrx: 37, hry: -59, tilt: -0.13 },
  small: { hrx: 27, hry: -46, mouth: 0.5 }, smallIn: { hrx: 23, hry: -48 }, smallOut: { hrx: 31, hry: -43 },
  half: { hrx: 25, hry: -44, mouth: 0, brow: 0.9 },
  tiptoe: { dy: -4, hrx: 9, hry: -34, hlx: -2, hly: -33, ly: -0.3, gy: -0.5, lid: 0, brow: 0.7, ea: 1.0, eb: 1.5, fa: 0.95, fb: 1.5, toe: 0 },
  worry: { hlx: -3, hly: -32, hrx: 3, hry: -31, brow: 1, mouth: -0.4, tilt: 0.08, ea: 1.6, fa: 1.65 },
  yawn: { hrx: 6, hry: -39, lid: 0.95, open: 0.9, ly: -0.35, mouth: 0, sq: -1, ea: 1.75, fa: 1.75, brow: 0.6 },
  sigh: { sq: 2, ly: 0.25, lid: 0.45, mouth: -0.1, ea: 1.7, eb: 1.9, fa: 1.7, fb: 1.9 },
  shawl: { hlx: -9, hly: -36, hrx: 8, hry: -36, sq: -1, lx: 0.1, ly: 0.35, gx: 0, gy: 0.7 },
  listen: { fa: 0.35, fb: 0.1, hrx: 21, hry: -50, tilt: 0.14, lid: 0.15, gx: 0.3, gy: -0.5, lean: 0.08 },

  // AWAY
  wince: { ea: 0.6, eb: -0.5, fa: 0.6, fb: -0.5, sq: 4, lid: 0.85, hlx: -15, hly: -48, hrx: 15, hry: -48, mouth: -0.5, brow: 1, lean: -0.05 },
  push: { lean: -0.3, lx: -0.7, gx: -0.8, hlx: -28, hly: -27, hrx: -22, hry: -26, mouth: 0, brow: 0.6, toe: -0.8, frx: 12, flx: -4, fa: 0.7, fb: 1.4 },
  over: { lean: -0.12, lx: 0.8, gx: 1, hlx: -27, hly: -27, hrx: 29, hry: -64, mouth: 0.7, brow: 0.5, toe: -0.8, tilt: -0.08, lid: 0 },
  overIn: { hrx: 22, hry: -69, tilt: 0.03 }, overOut: { hrx: 36, hry: -56, tilt: -0.12 },

  // AFTERYOU
  offer: { lean: 0.2, hrx: 40, hry: -29, hlx: -6, hly: -30, ly: 0.25, tilt: 0.12, mouth: 0.6, lid: 0.3, sq: 2, brow: 0.2 },
  offerLow: { lean: 0.42, hrx: 41, hry: -21, hlx: -14, hly: -14, ly: 0.35, tilt: 0.18, mouth: 0.6, lid: 0.5, sq: 6, brow: 0.2 },
  start: { dx: 7, lean: 0.1, frx: 16, fry: -4, hrx: 17, hry: -30, mouth: 0.2 },
  halt: { dx: 3, lean: -0.1, hrx: 13, hry: -38, hlx: -8, hly: -36, wide: 0.7, lid: 0, open: 0.3, ea: 0.7, fa: 0.7, brow: 0.8, mouth: 0 },

  // WINDING: the forearm is the bobbin, the other hand goes round it
  wind: { hlx: 4, hly: -31, hrx: 20, hry: -36, lx: 0.2, ly: 0.2, gx: 0.2, gy: 0.4, mouth: 0.4, lid: 0.3, brow: 0 },
  seen: { hlx: 4, hly: -31, hrx: 19, hry: -30, lx: 0.1, ly: 0.35, gx: 0.2, gy: 0.9, wide: 0.6, lid: 0, mouth: -0.2, brow: 0.9, ea: 0.8, fa: 0.8 },
  oh: { hlx: 4, hly: -31, hrx: 9, hry: -34, lx: 0.8, gx: 1, wide: 0.7, lid: 0, open: 0.35, mouth: 0, brow: 1, ea: 0.8, fa: 0.8 },

  // POLISH is Bert's: she is a lady and sees nothing. Then she looks
  avert: { lx: -0.55, gx: -0.7, gy: -0.6, hrx: 6, hry: -50, tilt: -0.1, lean: -0.08, mouth: -0.1, brow: 0.6, lid: 0.7, toe: -0.6 },
  peek: { lx: -0.2, gx: 1, gy: 0, hrx: 9, hry: -43, lid: 0, wide: 0.4, tilt: -0.04, mouth: 0, fa: 0.55, fb: 0.5 },

  // MOTH
  spot: { lx: 0.4, gx: 0.6, gy: -0.7, lid: 0, wide: 0.3, fa: 0.55, fb: 0.6, hrx: 12, hry: -34, mouth: 0, brow: 0.2 },
  poise: { lx: 0.25, ly: -0.2, gx: 0.4, gy: -0.8, hrx: 26, hry: -62, hlx: -8, hly: -34, dy: -2, lid: 0.3, mouth: 0, brow: -0.3, fa: 0.45, fb: 0.4, ea: 0.7 },
  poiseOut: { gx: 0.9, lx: 0.5, hrx: 31, hry: -61 },
  snatch: { gx: 0.5, gy: -0.9, lx: 0.3, ly: -0.3, hrx: 24, hry: -73, dy: -5, wide: 0.6, lid: 0, mouth: 0, brow: -0.2, p: 1, fa: 0.3, fb: 0, ea: 0.5, eb: 1 },
  pinch: { gx: 0.65, gy: -0.15, lx: 0.3, ly: 0, hrx: 26, hry: -49, wide: 0.5, lid: 0, mouth: 0.2, brow: 0, p: 1, fa: 0.7, tilt: 0.06 },
  letGo: { gx: 0.7, gy: -0.9, lx: 0.45, ly: -0.3, hrx: 28, hry: -56, mouth: 0.6, lid: 0.05, p: 0, q: 1, tilt: -0.05 },

  pleased: { hlx: -4, hly: -33, hrx: 4, hry: -33, tilt: 0.14, mouth: 0.8, lid: 0.3, brow: 0.6, ly: -0.05 },
  watch: { lx: 0.6, gx: 0.9, gy: 0.5, lean: 0.12, tilt: 0.06, hlx: -5, hly: -30, brow: 0.7, mouth: 0, lid: 0.05 },

  // the hand, the word and the hour
  dragged: { dy: -9, sq: -3, lx: 0, gx: -0.2, gy: 0.75, wide: 0.6, lid: 0, brow: 1, mouth: -0.3, hlx: -7, hly: -21, hrx: 7, hry: -21, flx: -6, fly: 2, frx: 5, fry: 3, toe: 0, ea: 1.45, eb: 0.3, fa: 1.45, fb: 0.3 },
  stay: { lx: 0, gx: 0, gy: 0, wide: 0.35, lid: 0, brow: 0.3, mouth: 0, hlx: -14, hly: -17, hrx: 14, hry: -17, flx: -10, frx: 10, toe: 0, ea: 1.5, fa: 1.5 },
  stayed: { lx: -0.35, ly: -0.2, gx: -0.8, gy: -0.6, lid: 0.15, brow: 0.3, mouth: 0.1, hlx: -14, hly: -17, hrx: 14, hry: -17, flx: -10, frx: 10, toe: 0 },
  asleep: { lx: 0.3, ly: 0.5, tilt: 0.42, lid: 1, brow: 0, mouth: 0.25, lean: 0.12, hlx: 13, hly: -30, hrx: 25, hry: -34, ea: 1.75, eb: 1.6, fa: 1.2, fb: 2.0, sq: 3 },
};

const B = {
  // he waves as if giving evidence: elbow in, one polite palm
  up: { hlx: -25, hly: -64, mouth: 0.6, lid: 0.15, brow: 0.2, ea: 0.25, eb: -0.4 },
  in: { hlx: -20, hly: -66 }, out: { hlx: -31, hly: -60 },
  small: { hlx: -19, hly: -49, mouth: 0.4 }, smallIn: { hlx: -15, hly: -50 }, smallOut: { hlx: -24, hly: -47 },
  // he has turned to go; he has not gone
  leaving: { lx: 0.65, gx: 0.8, lean: 0.06, toe: 0.7, mouth: 0, lid: 0.45, hlx: -10, hrx: 15 },
  back: { lx: 0.35, gx: -1, lean: 0.04, toe: 0.7, lid: 0.05, wide: 0.2, ea: 0.5, eb: -0.6, mouth: 0 },
  swallow: { puff: 0.7, lid: 0.55, wide: 0.1, brow: 0.6, ly: 0.1, mouth: 0, ea: 0.55, fa: 0.6, sq: -1 },
  slipper: { ly: 0.55, gx: 0.6, gy: 1, frx: 12, fry: -5, lx: 0.2, lid: 0.35, mouth: -0.2, ea: 0.5, fa: 0.5, tilt: 0.05 },
  hush: { hlx: -4, hly: -38, bl: 0, lid: 0.3, gy: 0.2, tilt: 0.05 },
  clockwatch: { lx: -0.75, ly: -0.15, gx: -1, gy: -0.3, lid: 0.05, brow: 0.7, mouth: -0.35, ea: 0.35, fa: 0.35 },

  // at the door: his whole career
  // (door here is how far he has pulled it to. He has to stoop: it is a small door, and there are the ears)
  gap: { sq: 6, lean: -0.42, dx: 2, lx: -0.6, gx: -0.8, lid: 0.3, hlx: -19, hly: -37, hrx: 10, hry: -30, ea: 0.95, eb: -0.5, fa: 1.9, fb: 0.7, mouth: 0.2, brow: 0.4, frx: 8, flx: -5 },
  shutting: { door: 1, sq: 21, lean: -0.3, dx: 9, lx: -0.35, gx: -0.9, lid: 0.5, hlx: 4, hly: -36, hrx: 12, hry: -30, ea: 1.2, eb: -0.4, fa: 1.9, fb: 0.7, mouth: 0.35, brow: 0.5, flx: 0, frx: 12 },
  heard: { door: 0, sq: 5, lean: -0.6, dx: 0, lx: -0.8, gx: -1, lid: 0, wide: 0.6, hlx: -22, hly: -41, hrx: 8, hry: -34, ea: 0.35, eb: -0.2, fa: 1.7, fb: 0.7, mouth: 0, brow: 0.3 },

  // NEARER: going in, all but one arm
  catch: { lx: 0.55, gx: -1, lid: 0, wide: 0.4, ea: 0.95, eb: -0.5, fa: 0.1, fb: 0.1, mouth: 0, toe: 0.7 },
  reach: { lx: 0.75, gx: -1, gy: 0.1, lean: 0.2, dx: 3, hlx: -47, hly: -43, hrx: 17, hry: -46, frx: 15, fry: -7, toe: 0.8, lid: 0.2, mouth: -0.1, ea: 1.15, eb: -0.35, fa: 0.2, fb: 0.5 },
  reachMore: { lx: 0.85, gx: -1, gy: 0.2, lean: 0.3, dx: 5, hlx: -54, hly: -42, hrx: 21, hry: -47, frx: 20, fry: -13, toe: 0.9, lid: 0.05, mouth: -0.3, brow: 0.5, ea: 1.3, eb: -0.3, fa: 0.3, fb: 0.5 },

  // STEPS: which bit of grass is it
  search: { br: 1, hlx: -21, hly: -37, hrx: -2, hry: -31, lean: -0.42, ly: 0.7, lx: -0.25, gx: -0.2, gy: 1, lid: 0.25, brow: -0.6, mouth: -0.3, ea: 0.6, eb: 0.9, fa: 0.1, fb: -1.2, toe: -0.2, flx: -4, frx: 4 },
  prod: { br: 1, hlx: -19, hly: -40, hrx: -2, hry: -31, lean: 0.1, ly: 0.55, lx: -0.4, gx: -0.6, gy: 1, lid: 0.1, brow: -0.4, mouth: 0, flx: -20, fly: -3, frx: 6, toe: -0.9, ea: 0.3, eb: 0.9, fa: 0.2, fb: -0.7 },
  eureka: { br: 1, hlx: -18, hly: -40, hrx: -2, hry: -31, lx: 0, ly: 0.1, gx: 0, gy: 0, lid: 0.35, mouth: 0.5, brow: -0.3, ea: 0, eb: 0, fa: 0, fb: 0 },

  // AFTERYOU
  offer: { lean: -0.35, hlx: -39, hly: -33, hrx: 5, hry: -39, ly: 0.35, lid: 0.5, mouth: 0.5, sq: 2, ea: 0.5, fa: 0.2, fb: -0.5 },
  offerLow: { lean: -0.85, hlx: -46, hly: -22, hrx: 10, hry: -30, ly: 0.5, lid: 0.8, mouth: 0.5, sq: 5, ea: 0.9, fa: 0.3, fb: -0.8 },
  start: { dx: -7, lean: -0.08, flx: -18, fly: -5, hlx: -14, hly: -36, mouth: 0.2 },
  halt: { dx: -2, lean: 0.12, hlx: -14, hly: -46, hrx: 12, hry: -42, wide: 0.6, lid: 0, open: 0.25, ea: -0.1, eb: 0, fa: -0.1, fb: 0, mouth: 0 },
  nudge: { lx: 0.5, gx: 0.6, gy: -0.8, hlx: -20, hly: -56, hrx: 4, hry: -28, br: 1, lid: 0.25, mouth: 0.2, puff: 0.35, lean: -0.05 },

  // WINDING
  tug: { lean: 0.26, dx: 2, hlx: -26, hly: -50, hrx: -19, hry: -47, flx: -14, frx: 3, toe: -0.9, sq: 4, wide: 0.5, lid: 0, brow: 0.9, mouth: -0.3, ea: 0.9, eb: -0.6, fa: 0.6, fb: -0.6, ly: 0 },
  tugged: { lean: -0.22, dx: -6, dy: -2, hlx: -33, hly: -53, hrx: -26, hry: -51, flx: -12, frx: 6, fry: -4, ea: 0.3, eb: 0.9, fa: 0.3, fb: 0.9, open: 0.2 },
  sprung: { lean: 0.42, dx: 7, hlx: -15, hly: -52, hrx: 24, hry: -56, flx: -12, fly: -7, frx: 10, toe: -0.6, wide: 0.8, lid: 0, open: 0.4, mouth: 0, ea: 0.9, eb: 0.7, fa: -0.2, fb: 0.6 },

  // POLISH: considerable underpants
  inspect: { lean: -0.2, lx: -0.6, ly: -0.1, gx: -0.7, gy: -0.6, lid: 0.55, brow: -0.6, hlx: -12, hly: -44, br: 1, hrx: 2, hry: -30, mouth: -0.2 },
  inhale: { lean: 0.12, puff: 1, lid: 0.8, sq: -2, ly: -0.2, hlx: -14, hly: -44, mouth: 0, ea: 0.4, fa: 0.45 },
  huff: { lean: -0.26, open: 1, mouth: 0, ly: -0.2, lid: 0.5, gy: -0.6, hlx: -13, hly: -42, p: 1, ea: 0.8, eb: 0.6, fa: 0.5 },
  rub: { lift: 1, hlx: -21, hly: -59, hrx: 11, hry: -38, lean: -0.06, ly: -0.15, gy: -0.7, lid: 0.35, mouth: 0.35, puff: 0.2, flx: -9, frx: 9, toe: -0.4 },
  rubUp: { hlx: -18, hly: -63 }, rubDown: { hlx: -25, hly: -56 },
  caught: { lift: 1, hlx: -21, hly: -59, hrx: 11, hry: -38, lx: 0, ly: 0, gx: 0, gy: 0.05, lid: 0, wide: 0.6, mouth: 0, brow: 0.6, ea: -0.02, eb: 0, fa: -0.02, fb: 0, flx: -9, frx: 9 },

  // BASKET: one ear goes right in
  bend: { lean: -0.6, ly: 0.6, gy: 1, lid: 0.1, hlx: -26, hly: -24, hrx: 6, hry: -26, ea: 1.0, eb: 0.6, fa: 0.4, fb: -0.4, sq: 5 },
  ear: { lean: -1.05, tilt: -0.62, lx: 0.25, ly: 0.1, gx: 0.5, gy: 0.1, lid: 0.92, sq: 9, hlx: -24, hly: -16, hrx: 13, hry: -22, ea: 1.55, eb: 0.75, fa: -0.12, fb: 0, mouth: 0, brow: 0.5, flx: -9, frx: 11 },
  earOpen: { lid: 0, wide: 0.3, gx: -0.3, gy: -0.7, fa: 0.3, fb: 0.6, mouth: 0.3 },
  hmm: { lean: -0.15, hlx: -7, hly: -47, lx: -0.55, gx: -0.8, lid: 0.5, brow: 0.8, mouth: 0.3, tilt: -0.1, ea: 0.6, eb: 0.8, fa: 0.4 },

  puzzled: { tilt: 0.16, lx: -0.6, gx: -0.8, brow: 0.5, mouth: -0.1, ea: 0.8, eb: 0.6, fa: 0, fb: 0, lid: 0.15 },
  hold: { sq: -2, lid: 0, wide: 0.4, puff: 0.6, ea: -0.05, eb: 0, fa: 0, fb: 0, mouth: 0, hlx: -10, hly: -30, hrx: 10, hry: -30 },

  dragged: { dy: -13, sq: -5, lx: 0, gx: 0.3, gy: 0.75, wide: 0.7, lid: 0, brow: 0.7, mouth: -0.25, hlx: -6, hly: -29, hrx: 5, hry: -27, flx: -5, fly: 3, frx: 4, fry: 5, toe: 0, ea: 0.04, eb: 0, fa: 0.06, fb: 0 },
  stay: { lx: 0, gx: 0, gy: 0, wide: 0.35, lid: 0, brow: 0.2, mouth: 0, hlx: -12, hly: -17, hrx: 12, hry: -17, flx: -9, frx: 9, toe: 0, ea: 0.02, eb: 0, fa: 0.02, fb: 0 },
  stayed: { lx: 0.4, ly: -0.25, gx: 0.8, gy: -0.6, lid: 0.15, brow: 0.2, mouth: 0.1, puff: 0.3, hlx: -12, hly: -17, hrx: 12, hry: -17, flx: -9, frx: 9, toe: 0, ea: 0.1, fa: 0.1 },
  // five o'clock: lunch in one hand, the other very gently on the bell
  five: { hlx: -25, hly: -37, hrx: 17, hry: -24, lean: -0.1, lx: -0.55, gx: -0.8, gy: 0.2, lid: 0.35, mouth: 0.45, brow: 0.7, dy: 0, ea: 0.3, fa: 0.3 },
  fiveTip: { hlx: -31, hly: -48, hrx: 17, hry: -24, lean: -0.16, lx: -0.55, ly: 0.2, gx: -0.8, gy: 0.3, lid: 0.55, mouth: 0.5, brow: 0.7 },
};
const POSES = { nell: N, bert: B };

// ---------------------------------------------------------------- the easing, and who goes first
const soft = t => t * t * (3 - 2 * t);
const quick = t => 1 - (1 - t) ** 3;
const heavy = t => t * t * t * (t * (6 * t - 15) + 10);
/** past it and back, twice, smaller */
const over = t => t >= 1 ? 1 : 1 - Math.cos(t * TAU * 1.25) * Math.exp(-4.2 * t) * (1 - t);
const EASE = { soft, quick, heavy };
/** how long after the eyes each part follows, in sixteenths */
const LAG = {
  gx: 0, gy: 0, lid: 0, wide: 0, brow: 0.2, lx: 0.35, ly: 0.35, tilt: 0.5, mouth: 0.4, open: 0.3, puff: 0.3,
  ea: 1.1, eb: 1.5, fa: 1.3, fb: 1.7, hlx: 0.8, hly: 0.7, hrx: 0.8, hry: 0.7, lift: 0.8,
};
const EARS = { ea: 1, eb: 1, fa: 1, fb: 1 }, FIELDS = Object.keys(NELL);

/** a track at a moment, over a base pose. Each key says how far to go; what it leaves out goes back to the base */
function sample(keys, t, base, still) {
  const out = { ...base };
  for (const [at, pose, len = 2, ease = 'soft', loop] of keys) {
    if (still && loop || t < at) continue;
    for (const f of FIELDS) {
      const u = still ? 1 : clamp((t - at - (LAG[f] ?? 0.6)) / len);
      if (u <= 0) continue;
      const to = pose && pose[f] != null ? pose[f] : base[f];
      out[f] = mix(out[f], to, EARS[f] ? over(clamp((t - at - LAG[f]) / (len * 1.6))) : EASE[ease](u));
    }
  }
  return out;
}

// ---------------------------------------------------------------- the tracks
/** a few wags of a raised hand, never quite even: n of them from `at`, each so long */
const wags = (at, n, each, a, b, seed = 0) => Array.from({ length: n * 2 }, (_, i) => {
  const late = 0.25 * Math.sin(i * 2.1 + seed * 1.7);
  return [at + (i + late) * each / 2, i % 2 ? a : b, each * 0.55, 'soft', 1];
});
const join = (...l) => Object.assign({}, ...l);
/** something over and over from a to b: go(when, how many) -> keys */
const every = (a, b, step, go) => { const l = []; for (let t = a, i = 0; t + step * 0.6 <= b; t += step, ++i) l.push(...go(t, i)); return l; };

const AT = { go: 1 };
const TRICKS = {
  NEARER: {
    bert: n => [
      [0, join(AT, B.leaving), 2.5], [2.5, join(AT, B.catch), 1, 'quick'],
      [5, join(AT, B.reach), 3.5, 'heavy'],
      ...every(11, n - 4, 8, t => [[t, join(AT, B.reachMore), 3, 'heavy', 1], [t + 4.5, join(AT, B.reach), 2.5, 'soft', 1]]),
      [n - 4, join(AT, B.catch), 1.5], [n - 2.2, null, 2.2],
    ],
    nell: n => [[3, N.watch, 2], [8, N.pleased, 3], [n - 3, null, 3]],
  },
  AWAY: {
    nell: n => [
      [0, N.wince, 1, 'quick'], [1.5, join(AT, N.wince, { lid: 0.2 }), 5], [6, join(AT, N.push), 2, 'heavy'],
      [9.5, join(AT, N.over), 2],
      ...every(12, n - 4, 6, (t, i) => wags(t, 2, 2, join(AT, N.over, N.overOut), join(AT, N.over, N.overIn), i)),
      [n - 4.5, join(AT, N.push), 1.8, 'heavy'], [n - 2.5, null, 2.5],
    ],
    bert: n => [[4, B.puzzled, 1.5], [12, join(B.puzzled, B.small), 2], ...wags(14, 2, 2.4, join(B.puzzled, B.smallOut), join(B.puzzled, B.smallIn), 3), [n - 4, B.puzzled, 2], [n - 2.5, null, 2.5]],
  },
  STEPS: {
    bert: n => {
      const l = [[0, join(B.halt, { dx: 0 }), 1, 'quick'], [1, join(AT, B.search), 4]];
      let x = 0, k = 0;
      // (three little steps, a look, and a toe put on it. Then the other way, as it was not that one)
      for (let t = 5; t + 2 <= n - 6; t += 2, ++k) {
        const c = k % 4, way = Math.floor(k / 4) % 2 ? 1 : -1, s = join(AT, B.search);
        if (c === 3) { l.push([t, join(AT, B.prod, { dx: x }), 1.2, 'quick', 1]); continue; }
        const foot = way < 0 ? 'fl' : 'fr';
        l.push([t, { ...s, dx: x + way * 2, [foot + 'x']: (way < 0 ? -4 : 4) + way * 7, [foot + 'y']: -4 }, 0.7, 'quick', 1]);
        x += way * 6; l.push([t + 0.9, { ...s, dx: x }, 0.7, 'quick', 1]);
      }
      l.push([n - 6, join(AT, B.eureka, { dx: x }), 1.5], [n - 2.5, null, 2.5]);
      return l;
    },
    nell: n => [[2, N.watch, 2], ...every(5, n - 4, 8, t => [[t, join(N.watch, { lx: 0.45, gx: 0.6 }), 3, 'soft', 1], [t + 4, N.watch, 3, 'soft', 1]]), [n - 3, null, 3]],
  },
  AFTERYOU: {
    // both offer; both go; both stop; both are mortified; both offer, lower
    nell: n => [[0, AT, 4], ...every(4, n - 6, 12, (t, i) => [
      [t, join(AT, i % 2 ? N.offerLow : N.offer), 1.8], [t + 5, join(AT, N.start), 0.8, 'quick'], [t + 6, join(AT, N.halt), 0.6, 'quick'], [t + 8.5, AT, 2]]),
      [n - 5, join(AT, N.pleased), 1.5], [n - 2.5, null, 2.5]],
    bert: n => [[0, AT, 4], ...every(4, n - 6, 12, (t, i) => [
      [t + 2, join(AT, i % 2 ? B.offerLow : B.offer), 1.8], [t + 5.1, join(AT, B.start), 0.8, 'quick'], [t + 6.1, join(AT, B.halt), 0.6, 'quick'], [t + 8, AT, 2]]),
      [n - 6, join(AT, B.nudge), 1.6], [n - 2.5, null, 2.5]],
  },
  WINDING: {
    nell: n => [
      [0, N.wind, 2], ...every(2, n - 5, 0.5, (t, i) => {
        const a = i * TAU / 6;
        const hand = { hrx: 9 + 11 * Math.cos(a), hry: -28 + 8 * Math.sin(a),
          tilt: 0.04 * Math.sin(a) };
        return [[t, join(N.wind, hand), 0.7, 'soft', 1]];
      }),
      [n - 5, N.seen, 0.8, 'quick'], [n - 4, N.oh, 0.8, 'quick'],
      [n * 0.85 - 0.8, join(N.oh, { hrx: 20, hry: -30 }), 0.7, 'quick'],
      [n - 1.6, null, 1.6],
    ],
    bert: n => [
      [1, B.tug, 1.5], ...every(4, n - 6, 4, (t, i) => [[t, join(B.tugged, { dx: -5 - i * 2 }), 1, 'quick', 1], [t + 2, join(B.tug, { dx: 1 - i * 2 }), 1.6, 'heavy', 1]]),
      [n - 5, B.tug, 1], [n * 0.85 - 0.6, B.sprung, 0.5, 'quick'], [n - 0.9, null, 2],
    ],
  },
  POLISH: {
    bert: n => [
      [0, join(AT, B.inspect), 4], [4, join(AT, B.inhale), 1.6, 'heavy'], [6.2, join(AT, B.huff), 0.6, 'quick'], [8, join(AT, B.inspect), 0.8],
      [9, join(AT, B.rub), 1.2, 'quick'],
      ...every(10.5, n - 5.5, 1, (t, i) => [[t, join(AT, B.rub, i % 2 ? B.rubUp : B.rubDown), 0.8, 'soft', 1]]),
      // (it has gone quiet. He looks round. He is still holding it up)
      [n - 5, join(AT, B.caught), 0.6, 'quick'], [n - 2.2, join(AT, { lift: 0, gx: 0.9, gy: -0.7, lx: 0.3, mouth: 0, puff: 0.3 }), 0.5, 'quick'], [n - 1.2, null, 2],
    ],
    nell: n => [[9.5, N.halt, 0.6, 'quick'], [11, N.avert, 1.6], ...every(15, n - 5, 9, t => [[t, N.peek, 0.7, 'quick'], [t + 2.2, N.avert, 0.7, 'quick']]), [n - 1.5, null, 2.5]],
  },
  MOTH: {
    nell: n => [
      [0, join(AT, N.spot), 1.5], [2.5, join(AT, N.poise), 2], [5, join(AT, N.poise, N.poiseOut), 1.6, 'soft', 1],
      [n * 0.45 - 1.2, join(AT, N.snatch), 0.4, 'quick'], [11, join(AT, N.pinch), 1.6],
      [n - 5, join(AT, N.letGo), 0.8], [n - 2, null, 2],
    ],
    bert: n => [[2, B.hold, 1.5], [10, B.puzzled, 2], [n - 3, null, 3]],
  },
  BASKET: {
    bert: n => [
      [0, join(AT, B.bend, { lean: -0.2 }), 4], [3.5, join(AT, B.bend), 2], [5, join(AT, B.ear), 2.5, 'heavy'],
      ...every(11, n - 6, 9, t => [[t, join(AT, B.ear, B.earOpen), 0.8, 'quick', 1], [t + 3, join(AT, B.ear), 2, 'soft', 1]]),
      [n - 5.5, join(AT, B.hmm), 2, 'heavy'], [n - 2.2, null, 2.2],
    ],
    nell: n => [[4, N.watch, 2], [7, N.listen, 2], [n - 3, null, 3]],
  },
};
/** where each goes to do it. What is not here is done where they stand */
const PLACE = {
  NEARER: { bert: 'door' }, AWAY: { nell: 'pram' }, STEPS: { bert: 'stick' }, AFTERYOU: { nell: 'peg', bert: 'peg' },
  POLISH: { bert: 'peg' }, MOTH: { nell: 'line' }, BASKET: { bert: 'basket' },
};
const LEAST = { NEARER: 14, AWAY: 20, STEPS: 18, AFTERYOU: 22, WINDING: 18, POLISH: 20, MOTH: 18, BASKET: 18 };

/** what they do when there is nothing to do. Waves come most often, as that is what she is there for */
const IDLE = {
  nell: {
    wave: s => [[2, N.up, 3], ...wags(5, 3 + s % 2, 3.2 - (s % 3) * 0.35, join(N.up, N.out), join(N.up, N.in), s), [18 + s % 3, N.half, 2], [24 + s % 3, null, 3]],
    little: s => [[4, N.small, 2.5], ...wags(7, 2, 2.6, join(N.small, N.smallOut), join(N.small, N.smallIn), s), [14, null, 3]],
    // (down it goes. No, he may not have seen)
    twice: s => [[1, N.up, 3], ...wags(4, 2, 3, join(N.up, N.out), join(N.up, N.in), s), [11, join(N.half, { hry: -36 }), 3], [17, N.up, 1.4, 'quick'], ...wags(19, 2, 2.4, join(N.up, N.out), join(N.up, N.in), s + 1), [25, null, 4]],
    tiptoe: () => [[4, N.tiptoe, 3], [12, join(N.tiptoe, { lx: 0.7, dx: 3 }), 3], [20, N.worry, 3], [31, null, 4]],
    yawn: () => [[6, N.yawn, 4], [15, N.sigh, 3], [24, null, 4]],
    shawl: () => [[5, N.shawl, 2.5], [9, join(N.shawl, { sq: 1 }), 1.2, 'quick'], [14, null, 3]],
    stand: () => [],
  },
  bert: {
    wave: s => [[15, B.up, 3], ...wags(18, 2 + s % 2, 2.8, join(B.up, B.out), join(B.up, B.in), s), [27, null, 3]],
    little: s => [[13, B.small, 2], ...wags(15, 2, 2.4, join(B.small, B.smallOut), join(B.small, B.smallIn), s), [22, B.leaving, 4], [33, B.back, 0.8, 'quick'], [37, null, 3]],
    leaving: s => [[6, B.leaving, 5, 'heavy'], [18, B.back, 0.8, 'quick'], [23, B.small, 2], ...wags(25, 2, 2.6, join(B.small, B.smallOut), join(B.small, B.smallIn), s), [32, null, 3]],
    swallow: () => [[8, B.swallow, 3], [18, null, 3]],
    slipper: () => [[8, B.slipper, 2.5], [12, join(B.slipper, { fry: -7, frx: 15 }), 1], [14, join(B.slipper, { fry: -4, frx: 11 }), 1], [18, B.clockwatch, 2], [26, null, 3]],
    stand: () => [],
    // in the doorway. It is nearly shut. He has nearly gone in
    gap: () => [[5, B.shutting, 9, 'heavy'], [27, B.heard, 0.7, 'quick'], [36, null, 5]],
  },
};
const NAMES = { nell: ['wave', 'twice', 'wave', 'tiptoe', 'little', 'wave', 'shawl', 'yawn'], bert: ['wave', 'leaving', 'little', 'wave', 'slipper', 'wave', 'swallow', 'little'] };

const cache = new Map();
/** the keys of a trick, made once for each length */
function keys(who, id, length) {
  const k = who + id + length;
  if (!cache.has(k)) { if (cache.size > 200) cache.clear(); const f = TRICKS[id] && TRICKS[id][who]; cache.set(k, f ? f(length) : []); }
  return cache.get(k);
}
/** how a trick is spread over the sixteenths it has: a short one is done faster rather than cut */
function span(id, since, length) {
  const n = length > 0 ? length : 32, least = LEAST[id] || 16;
  // Keep these gestures in proportion even on a longer take.
  if (id === 'WINDING' || id === 'POLISH' || id === 'MOTH')
    return { t: since * least / n, n: least };
  return n >= least ? { t: since, n } : { t: since * least / n, n: least };
}
function trick(who, id, since, length, base, still) {
  const s = span(id, since, Math.round(length * 4) / 4);
  const p = sample(keys(who, id, s.n), s.t, base || REST[who], still);
  const part = s.t / s.n;
  if (who === 'nell' && id === 'WINDING') {
    // The last coil slips off just as the pitch breaks.
    p.p = part < 0.85 ? part / 0.85 : 1 - soft(clamp((part - 0.85) / 0.06));
  }
  if (who === 'nell' && id === 'MOTH') {
    const caught = s.t + 1e-9 >= 0.45 * s.n && p.q < 0.5;
    p.p = caught ? 1 : 0;
    const close = still ? p.p : soft((clamp(part, 0.35, 0.45) - 0.35) * 10) * (1 - p.q);
    p.hlx = mix(p.hlx, p.hrx - 6, close);
    p.hly = mix(p.hly, p.hry + 2, close);
  }
  return p;
}
function idle(who, name, t, seed, base, still) { return sample((IDLE[who][name] || IDLE[who].stand)(seed), t, base || REST[who], still); }
/** the pose with its left and right changed over */
function flip(p) {
  const q = { ...p };
  for (const f of ['dx', 'lean', 'lx', 'gx', 'tilt', 'toe']) q[f] = -p[f];
  for (const [a, b] of [['ea', 'fa'], ['eb', 'fb'], ['bl', 'br'], ['hly', 'hry'], ['fly', 'fry']]) { q[a] = p[b]; q[b] = p[a]; }
  for (const [a, b] of [['hlx', 'hrx'], ['flx', 'frx']]) { q[a] = -p[b]; q[b] = -p[a]; }
  return q;
}
const blend = (a, b, t) => { if (t <= 0) return a; if (t >= 1) return b; const o = {}; for (const f of FIELDS) o[f] = mix(a[f], b[f], t); return o; };
const each = f => (a, b) => { const o = {}; for (const k of FIELDS) o[k] = f(a[k], b[k]); return o; };
const plus = each((a, b) => a + b), less = each((a, b) => a - b), times = (a, k) => { const o = {}; for (const f of FIELDS) o[f] = a[f] * k; return o; };

root.S88GoodnightPoses = { REST, POSES, TRICKS, PLACE, IDLE, NAMES, LEAST, FIELDS, sample, trick, idle, span, flip, blend, plus, less, times };
})(typeof window === 'undefined' ? globalThis : window);
