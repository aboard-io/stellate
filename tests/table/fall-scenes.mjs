import { T, table } from './harness.mjs';

export const landing = () => table([['piano', 0, 0, { LID: 0 }], ['piano', 380, 0, { LID: 0, WEAR: 100 }]], [],
  { bars: 32, chosen: 0, flings: [[1, 101, 24, 14, 305, 0, 0, -55]] });

// The film budget, and a smaller volley for measuring the life of a leg.
// A quarter second per step. The training ball weighs 400 g.
export function volley(full = false, lid = 66) {
  const flings = [], bricks = full ? 40 : 25, balls = full ? 60 : 20, steps = full ? 400 : 320;
  for (let i = 0; i < bricks; ++i) {
    const x = i % 6 === 2 ? -129 : -97 + i * 37 % 80, y = -56 + i * 23 % 104;
    const j = i + 1;
    // In the longer take two in three land towards the tail.
    const shot = full && j % 3 ? [48 + j * 13 % 49, -53 + j * 19 % 55, 230, 180, -42, j >= 24 ? -1200 : -750]
      : [x - 66, y + 11, 230, 485, -80, -930];
    flings.push([1 + i * steps / bricks, 0, ...shot, 2, i % 4, 1]);
  }
  for (let i = 0; i < balls; ++i)
    flings.push([3 + i * steps / balls, 5, -42 + i * 19 % 140, -47 + i * 27 % 83, 222, -440, -125, -1290]);
  for (let i = 0; i < 150; ++i)
    flings.push([.4 + i * steps / 150, 2, -88 + i * 59 % 171, -105 + i * 39 % 127, 211, -300, 480, -680, 2, 3, 7]);
  return table([['piano', 0, 0, { LID: lid }]], [], { bars: 32, chosen: 0, flings });
}

export const crash = kind => table([['cello'], [kind, 330, 0, { WEAR: 100, CORDS: 100 }]], [],
  { bars: 8, chosen: 1, knocks: 0, flings: [[1, 101, ...(kind === 'piano' ? [114, 223, 25] : [0, 158, 56]), 0, -900, 80]] });

export function point(row, [x, y, z]) {
  const [, , , a, b, c, i, j, k, w] = row;
  const u = 2 * (j * z - k * y), v = 2 * (k * x - i * z), t = 2 * (i * y - j * x);
  return [a + x + w * u + j * t - k * v, b + y + w * v + k * u - i * t, c + z + w * t + i * v - j * u];
}
export function centre(kind, row) {
  if (row[2] < 0) return row.slice(3, 6);
  const parts = T.kind(kind).bodies[row[2]].slice(1).filter((_, i) => row[14] >> i & 1);
  return point(row, [1, 2, 3].map(i => parts.reduce((sum, p) => sum + p[i] + (i === 3 ? (p[6] ?? p[5] ?? 2 * p[4]) / 2 : 0), 0) / parts.length));
}
