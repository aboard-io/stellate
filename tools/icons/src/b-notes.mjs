// The NOTES tools and the music things, twelve pixels (and the chord and the scene at 16 and 24 too, for the CHORDS
// page header and the INIT grid): the pencil, the eraser, the hand, the keys, the step keys, a chord (three note
// heads on one stem), a magnet (snap to the scale), an accordion (fold), the accent mark, a playground slide, the
// iron (smooth), the lightning (at once), the stairs (in steps), the clapperboard (a scene), the speaker, the
// speaker crossed out (mute), the headphones (solo), the ruler (a straight line), a shape and its reflection (flip),
// the footprints (follow).
//
// Drawn for the grid (tools/icons/pen.mjs, the house style): what the pen cannot hint, a diagonal, a note head, a
// hand, is placed by hand with bits(), each size for itself; then outline() and the black details.

// a thing along a diagonal from (x0, y0) to (x1, y1): [t0, t1, width, material] pieces, t from 0 to 1 (e-table and
// g-remix use it)
const along = (P, x0, y0, x1, y1, parts) => {
  const dx = x1 - x0, dy = y1 - y0;
  for (const [a, b, w0, ch, w1 = w0] of parts) {
    const L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, A = [x0 + dx * a, y0 + dy * a], B = [x0 + dx * b, y0 + dy * b];
    P.poly([[A[0] + nx * w0 / 2, A[1] + ny * w0 / 2], [B[0] + nx * w1 / 2, B[1] + ny * w1 / 2], [B[0] - nx * w1 / 2, B[1] - ny * w1 / 2], [A[0] - nx * w0 / 2, A[1] - ny * w0 / 2]], ch);
  }
  return P;
};
export { along };

// a loudspeaker, its box and its cone, metal (speaker and mute share it)
const cone = P => P.bits(1, 1, [
  '....m',
  '...mm',
  '..mmm',
  'mmmmm',
  'mmmmm',
  'mmmmm',
  'mmmmm',
  '..mmm',
  '...mm',
  '....m']).outline();

// three note heads stacked on one stem, on the staff: a chord. Each size placed by hand: the heads lean like written
// ones; the staff lines run through the gaps between them, past them on both sides
const staff = (P, ys, x0, x1) => { for (const y of ys) for (let x = x0; x <= x1; ++x) if (P.get(x, y) === '.') P.px(x, y, 'G'); return P; };
const chordAt = {
  12: P => { for (const y of [2, 5, 8]) P.bits(3, y, ['.vvvv', 'vvvvv']); return staff(P.outline().rect(8, 0, 1, 10, '#'), [1, 4, 7, 10], 1, 10); },
  16: P => { for (const y of [6, 9, 12]) P.bits(5, y, ['.vvvvv', 'vvvvvv']); return staff(P.outline().rect(11, 1, 1, 13, '#'), [2, 5, 8, 11, 14], 1, 14); },
  24: P => { for (const y of [8, 13, 18]) P.bits(6, y, ['..vvvvvvvv', '.vvvvvvvvv', 'vvvvvvvvvv', '.vvvvvvvvv']); return staff(P.outline().rect(16, 1, 1, 21, '#'), [2, 7, 12, 17, 22], 2, 21); },
  32: P => { for (const y of [9, 15, 21]) P.bits(7, y, ['..vvvvvvvvvv', '.vvvvvvvvvvv', 'vvvvvvvvvvvv', 'vvvvvvvvvvvv', 'vvvvvvvvvvv.']); return staff(P.rect(19, 5, 2, 21, 'v').outline(), [8, 14, 20, 26], 3, 28); },
};

// a clapperboard: its striped clapper, the slate under it with two lines of writing
const sceneAt = {
  12: P => P.rect(1, 2, 10, 2, 'W').rect(1, 5, 10, 6, 'd').outline()
    .pxs([[3, 2], [6, 2], [9, 2], [2, 3], [5, 3], [8, 3]], 'K').rect(3, 7, 6, 2, 'W'),
  16: P => P.rect(2, 2, 12, 3, 'W').rect(2, 6, 12, 8, 'd').outline()
    .pxs([[4, 2], [5, 2], [8, 2], [9, 2], [12, 2], [13, 2], [3, 3], [4, 3], [7, 3], [8, 3], [11, 3], [12, 3], [2, 4], [3, 4], [6, 4], [7, 4], [10, 4], [11, 4]], 'K')
    .rect(4, 9, 8, 2, 'W'),
  24: P => { P.rect(3, 3, 18, 4, 'W').rect(3, 8, 18, 13, 'd').outline();
    for (let j = 0; j < 4; ++j) for (let s = 0; s < 4; ++s) for (const x of [5 + s * 5 - j, 6 + s * 5 - j]) if (x >= 3 && x <= 20) P.px(x, 3 + j, 'K');
    return P.rect(6, 12, 12, 3, 'W'); },
};

export const icons = {
  pencil: { is: 'a yellow pencil: draw', lint: { weight: 'a pencil is a thin thing on the diagonal; it already runs corner to corner' },
    12: P => P.bits(1, 1, [
      '........pp',
      '.......Spp',
      '......ySS.',
      '.....yyy..',
      '....yyy...',
      '...yyy....',
      '..yyy.....',
      '.BBy......',
      '.BB.......',
      'K.........']).outline() },
  eraser: { is: 'a pink and blue eraser: rub it out',
    12: P => P.rect(1, 3, 6, 6, 'p').rect(8, 3, 3, 6, 'b').outline().rect(7, 3, 1, 6, '#'),
    24: P => P.rect(2, 6, 12, 12, 'p').rect(15, 6, 7, 12, 'b').outline().rect(14, 6, 1, 12, '#').rect(3, 7, 10, 2, 'W').rect(16, 7, 5, 2, 'c') },
  hand: { is: 'an open hand: pick it up, move it',
    12: P => P.bits(1, 1, [
      '.....ss...',
      '..ss.ss.ss',
      '..ss.ss.ss',
      '..ss.ss.ss',
      '..ss.ss.ss',
      'ssssssssss',
      'ssssssssss',
      'ssssssssss',
      '..ssssssss',
      '..ssssssss']).outline() },
  piano: { is: 'piano keys: play it on the keys',
    12: P => P.rect(1, 2, 10, 8, 'W').outline().rect(4, 7, 1, 3, '#').rect(7, 7, 1, 3, '#').rect(3, 2, 2, 5, 'K').rect(7, 2, 2, 5, 'K'),
    16: P => P.rect(2, 3, 11, 10, 'W').outline().rect(5, 9, 1, 4, '#').rect(9, 9, 1, 4, '#').rect(4, 3, 3, 6, 'K').rect(8, 3, 3, 6, 'K').rect(2, 12, 11, 1, 'S'),
    // at 32: six keys and their four black ones (C# D#, F# G#), each black key lit down its left, the white keys' fronts in shade
    32: P => { P.rect(4, 6, 23, 20, 'W').outline();
      for (const x of [7, 11, 15, 19, 23]) P.rect(x, 6, 1, 20, '#');
      P.rect(4, 24, 23, 2, 'S'); for (const x of [7, 11, 15, 19, 23]) P.rect(x, 24, 1, 2, '#');
      for (const x of [6, 10, 18, 22]) P.rect(x, 6, 3, 12, 'K').rect(x, 6, 1, 11, 'G').rect(x, 17, 3, 1, 'G');
      return P; } },
  steps: { is: 'two rows of step keys, some lit: the step grid',
    12: P => { P.rect(1, 2, 10, 9, '#'); [[2, 3, 'o'], [5, 3, 'm'], [8, 3, 'o'], [2, 7, 'm'], [5, 7, 'o'], [8, 7, 'm']].forEach(([x, y, m]) => P.rect(x, y, 2, 3, m)); return P; },
    // at 24: three keys a row, lit as the 12's, one pixel between; centred across, a row lower than high as the 12 is
    24: P => { P.rect(1, 4, 22, 17, '#'); for (let j = 0; j < 2; ++j) for (let i = 0; i < 3; ++i) P.rect(2 + 7 * i, 5 + 8 * j, 6, 7, (i + j) % 2 ? 'm' : 'o'); return P; } },
  chord: { is: 'three note heads on one stem, on the staff: a chord', ...chordAt },
  scale: { is: 'a horseshoe magnet: snap to the scale',
    12: P => P.bits(1, 1, [
      '..rrrrrr..',
      '.rrrrrrrr.',
      'rrr....rrr',
      'rr......rr',
      'rr......rr',
      'rr......rr',
      'rr......rr',
      'mm......mm',
      'mm......mm']).outline() },
  fold: { is: 'an accordion, its bellows pressed shut: fold the rows away',
    12: P => { P.rect(1, 1, 2, 10, 'r').rect(9, 1, 2, 10, 'r'); for (let x = 3; x < 9; ++x) P.rect(x, 2, 1, 8, x % 2 ? 'W' : 'S'); return P.outline(); },
    24: P => { P.rect(2, 3, 4, 18, 'r').rect(18, 3, 4, 18, 'r'); for (let x = 6; x < 18; ++x) P.rect(x, 6, 1, 12, x % 2 ? 'S' : 'W'); return P.outline().rect(3, 4, 1, 6, 'W').rect(19, 4, 1, 6, 'W'); } },
  accent: { is: 'the accent mark: play it harder', lint: { weight: 'a chevron is two strokes and the air between them' },
    12: P => P.bits(1, 2, [
      'oooo......',
      '..oooo....',
      '....oooo..',
      '......oooo',
      '........oo',
      '......oooo',
      '....oooo..',
      '..oooo....',
      'oooo......']).outline(),
    24: P => P.bits(2, 4, ['oooooo', '  oooooo', '    oooooo', '      oooooo', '        oooooo', '          oooooo', '            oooooo', '              oooooo', '            oooooo', '          oooooo', '        oooooo', '      oooooo', '    oooooo', '  oooooo', 'oooooo']).outline() },
  slide: { is: 'a playground slide: one note slides into the next (the acid slide)',
    12: P => P.bits(2, 1, [
      'qqq......',
      'qqqq.....',
      '.qqqq....',
      '..qqqq...',
      '...qqqq..',
      '....qqqq.',
      '.....qqqq',
      '......qqq']).outline().rect(1, 3, 1, 8, '#').rect(3, 6, 1, 5, '#').rect(2, 6, 1, 1, '#').rect(2, 8, 1, 1, '#').rect(2, 10, 1, 1, '#'),
    // at 24: the ladder up (two rails, five rungs), the chute down at 45 degrees, a run-out at the foot
    24: P => { for (let y = 4; y <= 15; ++y) P.rect(4 + y - 4, y, 7, 1, 'q'); P.rect(15, 16, 7, 3, 'q').outline();
      P.rect(1, 6, 1, 16, '#').rect(4, 6, 1, 16, '#'); for (const y of [8, 11, 14, 17, 20]) P.rect(2, y, 2, 1, '#');
      return P.rect(1, 5, 4, 1, '#'); } },
  smooth: { is: 'a clothes iron: smooth it out',
    12: P => P.poly([[1, 10], [3, 6], [11, 6], [11, 10]], 'm').rect(4, 2, 7, 2, 'd').rect(9, 4, 2, 2, 'd').rect(4, 4, 2, 2, 'd').outline() },
  jump: { is: 'a lightning bolt: at once',
    12: P => P.bits(2, 1, [
      '....oooo',
      '...oooo.',
      '..oooo..',
      '.ooooooo',
      '...oooo.',
      '..oooo..',
      '.oooo...',
      '.ooo....',
      'oo......']).swap('o', 'y').outline(),
    24: P => { for (let y = 2; y <= 10; ++y) P.rect(14 - (y - 2), y, 6, 1, 'y'); P.rect(4, 11, 14, 2, 'y');
      for (let y = 13; y <= 21; ++y) P.rect(14 - (y - 13), y, Math.max(2, 6 - ((y - 13) >> 1)), 1, 'y'); return P.outline(); } },
  stairs: { is: 'a staircase: in steps', 12: P => P.poly([[1, 11], [1, 8], [4, 8], [4, 5], [7, 5], [7, 2], [10, 2], [10, 11]], 'g').outline(),
    24: P => P.poly([[2, 21], [2, 17], [7, 17], [7, 13], [12, 13], [12, 9], [17, 9], [17, 4], [22, 4], [22, 21]], 'g').outline() },
  scene: { is: 'a clapperboard: a scene', ...sceneAt },
  mute: { is: 'a loudspeaker with a red cross: silent',
    12: P => cone(P).pxs([[7, 4], [10, 4], [8, 5], [9, 5], [8, 6], [9, 6], [7, 7], [10, 7]], 'E') },
  speaker: { is: 'a loudspeaker and its sound: hear it',
    12: P => cone(P).pxs([[7, 4], [8, 5], [8, 6], [7, 7], [8, 2], [9, 3], [10, 4], [10, 5], [10, 6], [10, 7], [9, 8], [8, 9]], '#') },
  solo: { is: 'headphones: hear this one alone',
    12: P => P.ring(6, 7, 5, 2, 'd', Math.PI, 2 * Math.PI).rect(1, 6, 3, 5, 'r').rect(8, 6, 3, 5, 'r').outline() },
  ruler: { is: 'a wooden ruler: a straight line',
    12: P => { P.rect(1, 4, 10, 5, 'y').outline(); for (let x = 2; x <= 8; x += 2) P.rect(x, 4, 1, x % 4 ? 1 : 2, '#'); return P; } },
  flip: { is: 'a shape and its reflection: flip it over',
    12: P => P.bits(2, 2, ['..bbbb..', '.bbbbbb.', 'bbbbbbbb']).bits(2, 8, ['wwwwwwww', '.wwwwww.', '..wwww..']).outline().pxs([[0, 6], [1, 6], [10, 6], [11, 6]], '#') },
  follow: { is: 'two notes riding a chord line as it steps up: the notes follow the chords',
    12: P => P.rect(1, 9, 6, 2, 'e').rect(6, 5, 2, 6, 'e').rect(7, 5, 4, 2, 'e').outline().rect(1, 6, 2, 2, 'K').rect(3, 2, 1, 6, '#').rect(8, 2, 2, 2, 'K').rect(10, 0, 1, 4, '#'),
    16: P => P.rect(2, 12, 6, 2, 'e').rect(7, 7, 2, 7, 'e').rect(8, 7, 6, 2, 'e').outline().rect(1, 9, 3, 2, 'K').rect(4, 4, 1, 7, '#').rect(9, 4, 3, 2, 'K').rect(12, 1, 1, 5, '#') },
  stutter: { is: 'a rubber stamp: the same slice again and again (small)', 12: 'rx:STUTTER@12', 24: 'rx:STUTTER@24' },
};

// the 24s: LO-RES at two dots a pixel draws its 12-px icons with these, one dot a pixel (the same size on the glass,
// twice the detail), each drawn for 24 with more in it than the 12
const N24 = {
  hand: P => { for (const [x, y] of [[4, 7], [8, 3], [12, 4], [16, 7]]) P.rect(x, y, 3, 12 - y, 's');
    return P.rect(4, 11, 15, 8, 's').rect(2, 9, 3, 4, 's').rect(3, 12, 3, 4, 's').rect(6, 19, 11, 3, 's').outline()
      .rect(5, 8, 1, 1, 'W').rect(9, 4, 1, 1, 'W').rect(13, 5, 1, 1, 'W').rect(17, 8, 1, 1, 'W').rect(8, 15, 6, 1, 'S').shift(1, 0); },
  speaker: P => P.rect(2, 9, 5, 6, 'm').poly([[7, 9], [13, 3], [13, 21], [7, 15]], 'm').outline().rect(3, 10, 3, 1, 'W')
    .ring(13, 12, 5, 1, '#', 5.6, 7).ring(13, 12, 5, 1, '#', 0, 0.7).ring(13, 12, 8, 1, '#', 5.4, 7).ring(13, 12, 8, 1, '#', 0, 0.9).shift(1, 0),
  mute: P => P.rect(2, 9, 5, 6, 'm').poly([[7, 9], [13, 3], [13, 21], [7, 15]], 'm').outline().rect(3, 10, 3, 1, 'W')
    .line(15, 8, 20, 13, 'E', 2).line(15, 13, 20, 8, 'E', 2),
  solo: P => P.ring(12, 13, 9, 2, 'd', Math.PI, 2 * Math.PI).rect(2, 12, 5, 9, 'r').rect(17, 12, 5, 9, 'r').outline()
    .rect(6, 13, 1, 7, 'K').rect(17, 13, 1, 7, 'K').rect(3, 13, 1, 2, 'W').rect(18, 13, 1, 2, 'W'),
  ruler: P => { P.rect(2, 8, 20, 8, 'y').outline(); for (let x = 4; x <= 20; x += 2) P.rect(x, 8, 1, x % 4 ? 2 : 4, '#'); return P.rect(3, 13, 18, 1, 'Y'); },
  scale: P => P.ring(12, 11, 9, 4, 'r', Math.PI, 2 * Math.PI).rect(3, 11, 4, 6, 'r').rect(17, 11, 4, 6, 'r').rect(3, 17, 4, 4, 'm').rect(17, 17, 4, 4, 'm')
    .outline().rect(3, 17, 4, 1, '#').rect(17, 17, 4, 1, '#').rect(5, 8, 1, 2, 'W'),
  piano: P => P.rect(2, 4, 19, 16, 'W').outline().rect(5, 4, 1, 16, '#').rect(9, 4, 1, 16, '#').rect(13, 4, 1, 16, '#').rect(17, 4, 1, 16, '#')
    .rect(4, 4, 3, 9, 'K').rect(8, 4, 3, 9, 'K').rect(16, 4, 3, 9, 'K').rect(2, 18, 3, 2, 'S').rect(6, 18, 3, 2, 'S').rect(10, 18, 3, 2, 'S').rect(14, 18, 3, 2, 'S').rect(18, 18, 3, 2, 'S'),
  pencil: P => { for (let i = 0; i < 18; ++i) { const cx = 3 + i, cy = 20 - i, m = i < 3 ? 'K' : i < 5 ? 'n' : i < 13 ? 'y' : i < 15 ? 'm' : 'p', t = i < 1 ? 1 : i < 3 ? 2 : 3;
      P.rect(cx - (t >> 1), cy - (t >> 1), t, t, m); } return P.outline(); },
  follow: P => P.rect(2, 17, 10, 3, 'e').rect(10, 9, 3, 11, 'e').rect(10, 9, 12, 3, 'e').outline()
    .bits(3, 12, [' KKK', 'KKKK', 'KKK ']).rect(7, 5, 1, 9, '#').bits(13, 4, [' KKK', 'KKKK', 'KKK ']).rect(17, 1, 1, 6, '#').rect(18, 2, 1, 1, '#').shift(0, 1),
  // the iron: its sole plate coming to a point, a handle on two posts with the hand's gap between, a glint on the plate
  smooth: P => P.poly([[2, 21], [2, 17], [8, 11], [22, 11], [22, 21]], 'm').rect(9, 4, 13, 2, 'd').rect(9, 6, 3, 5, 'd').rect(19, 6, 3, 5, 'd')
    .outline().rect(6, 15, 5, 1, 'W'),
  // the shape and its reflection, a mirror line's two ends between them
  flip: P => { for (let i = 0; i < 7; ++i) P.rect(11 - i, 3 + i, 2 + 2 * i, 1, 'b').rect(5 + i, 13 + i, 14 - 2 * i, 1, 'w');
    return P.outline().rect(1, 11, 3, 1, '#').rect(20, 11, 3, 1, '#'); },
};
for (const [k, f] of Object.entries(N24)) icons[k][24] = f;
