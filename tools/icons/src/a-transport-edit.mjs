// Transport, edit, arrows and files: the twelve-pixel glyphs that sit in buttons. Two or three big shapes each, a
// black outline round them, the material shaded by the run time (top-left light, bottom-right shade). Every shape is
// on the grid (whole-pixel rects, polys with whole-pixel corners) or placed by hand with bits() for twelve pixels;
// strokes two or three pixels wide, so the material can be shaded; anything one pixel wide is black.

// rows of characters, pasted at (0, 0): ' ' and '.' leave the pixel clear
const art = rows => P => P.bits(0, 0, rows.map(r => r.replace(/\./g, ' ')));
// the arrow up, turned to point the other three ways
const UP = ['............', '.....bb.....', '....bbbb....', '...bbbbbb...', '..bbbbbbbb..', '.bbbbbbbbbb.', '....bbbb....', '....bbbb....', '....bbbb....', '....bbbb....', '....bbbb....', '............'];
const turn = rows => rows[0].split('').map((_, x) => rows.map(r => r[x]).join('')); // transpose: up becomes left
// two links of a chain at size n: a ring t thick round a hole h square, the second d further on, the first over it
const links = (P, a, t, h, d) => {
  const L = 2 * t + h, ring = o => P.rect(o, o, L, L, 'm').rect(o + t, o + t, h, h, '.');
  ring(a + d); P.outline(); P.rect(a - 1, a - 1, L + 2, L + 2, '.'); ring(a); return P.outline();
};
// a clean page, its corner turned (c pixels), from (x0, y0) to (x1, y1) inclusive
const page = (P, x0, y0, x1, y1, c) => {
  P.poly([[x0, y0], [x1 + 1 - c, y0], [x1 + 1, y0 + c], [x1 + 1, y1 + 1], [x0, y1 + 1]], 'w').outline();
  P.rect(x1 + 1 - c, y0, 1, c, '#').rect(x1 + 1 - c, y0 + c - 1, c, 1, '#');
  for (let j = 0; j < c - 1; ++j) for (let i = x1 + 2 - c; i <= x1 - (c - 2 - j); ++i) if (P.get(i, y0 + j) !== '.') P.px(i, y0 + j, 'S');
  return P;
};
// a green plus, arms t thick and s long, its top-left at (x, y)
const plus = (P, x, y, s, t) => { const o = (s - t) >> 1; return P.rect(x + o, y, t, s, 'g').rect(x, y + o, s, t, 'g').keyline('g').outline(); };

// One round arrow for playback. The pair of straight arrows belongs to Repeat in Arrange.
function loop(P, n) {
  if (n === 12) return art([
    '.......#....',
    '...#####....',
    '..#######...',
    '.###...###..',
    '.##....##...',
    '.##....#..##',
    '.##.......##',
    '.##.......##',
    '.###.....###',
    '..###...###.',
    '...#######..',
    '....#####...',
  ])(P);
  const [r, t, tip, neck, mid, wing] = n === 16 ? [6, 3, 14, 9, 5, 4] :
    n === 24 ? [9, 4, 22, 14, 6, 5] : [12, 5, 30, 19, 9, 7];
  const x = n / 2, y = mid + r - Math.ceil(t / 2);
  return P.ring(x, y, r, t, '#', 0, 4.86)
    .rect(x, y - r, neck - x, t, '#')
    .poly([[neck, mid - wing], [tip, mid], [neck, mid + wing]], '#');
}

export const icons = {
  // ---------------------------------------------------------------- transport
  play: { preferred: true, is: 'a green triangle to play the song',
    12: P => art(['............','..gg........','..gggg......','..gggggg....','..gggggggg..','..ggggggggg.','..ggggggggg.','..gggggggg..','..gggggg....','..gggg......','..gg........','............'])(P).outline() },
  stop: { preferred: true, is: 'a solid square to stop playback', 12: P => P.rect(2, 2, 8, 8, 'd').outline().rect(3, 3, 6, 1, 'S') },
  rec: { preferred: true, is: 'a red disc to record a performance', 12: P => P.disc(6, 6, 5, 'r').outline().rect(3, 3, 2, 1, 'W').px(3, 4, 'W') },
  loop: { preferred: true, is: 'a circular arrow to loop the current scene',
    12: loop, 16: loop, 24: loop, 32: loop },
  metro: { preferred: true, is: 'a metronome with a swinging brass weight',
    12: P => P.poly([[5,1],[7,1],[10,9],[2,9]], 'n').rect(1,9,10,2,'n').outline()
      .rect(5,3,2,6,'K').line(5,8,8,2,'W').rect(6,4,2,2,'J') },
  plus: { preferred: true, is: 'a green plus to add an item',
    12: P => P.rect(4, 1, 4, 10, 'g').rect(1, 4, 10, 4, 'g').outline(),
    24: P => P.rect(9, 2, 6, 20, 'g').rect(2, 9, 20, 6, 'g').outline() },
  del: { preferred: true, is: 'a red cross to remove an item',
    12: P => art(['............', '.rr......rr.', '.rrr....rrr.', '..rrr..rrr..', '...rrrrrr...', '....rrrr....', '....rrrr....', '...rrrrrr...', '..rrr..rrr..', '.rrr....rrr.', '.rr......rr.', '............'])(P).outline() },
  trash: { preferred: true, is: 'a lidded bin to delete the selection',
    12: P => P.rect(1, 3, 10, 2, 'm').rect(2, 6, 8, 5, 'm').outline().rect(4, 1, 4, 1, 'N')
      .rect(4, 6, 1, 4, 'N').rect(7, 6, 1, 4, 'N') },
  dup: { preferred: true, is: 'two sheets with matching lines to make a copy',
    12: P => P.rect(1, 1, 6, 7, 'w').outline().rect(4, 4, 8, 8, '#').rect(5, 5, 6, 6, 'W').rect(6, 6, 4, 1, 'N').rect(6, 8, 3, 1, 'N') },
  undo: { preferred: true, is: 'a left arrow to undo the last change',
    12: P => art(['............','....#.......','...##.......','..########..','###########.','.###########','..###....###','...##....###','....#...####','......#####.','......####..','............'])(P) },
  redo: { preferred: true, is: 'a right arrow to restore an undone change', 12: 'undo' },
  init: { is: 'a broom, standing on its bristles: sweep it back to plain',
    12: P => P.rect(5, 1, 2, 5, 'n').bits(0, 6, ['   yyyyyy', '  yyyyyyyy', ' yyyyyyyyyy', ' yyyyyyyyyy', ' yyyyyyyyyy']).outline().rect(3, 9, 1, 2, 'Y').rect(5, 9, 1, 2, 'Y').rect(7, 9, 1, 2, 'Y').rect(9, 9, 1, 2, 'Y') },
  rename: { is: 'a name field and the text cursor: type a new name',
    12: P => P.rect(1, 3, 10, 6, 'w').outline().rect(2, 5, 2, 2, 'K').rect(5, 5, 1, 2, 'K').rect(8, 1, 1, 10, '#').rect(7, 0, 3, 1, '#').rect(7, 11, 3, 1, '#') },
  check: { is: 'a green tick: done', lint: { weight: 'a tick is two strokes and the air between them' },
    12: P => art(['............', '............', '.........ggg', '........gggg', '.......gggg.', '..gg..gggg..', '..ggggggg...', '..gggggg....', '...gggg.....', '....gg......', '............', '............'].map(r => r.slice(1) + '.'))(P).outline(),
    24: P => { for (let y = 11; y <= 16; ++y) P.rect(y - 9, y, 6, 1, 'g'); for (let y = 6; y <= 16; ++y) P.rect(22 - y, y, 6, 1, 'g'); return P.rect(7, 17, 5, 1, 'g').outline(); } },
  power: { is: 'the power switch sign: on and off',
    12: P => art(['............', '.....gg.....', '..gg.gg.gg..', '.ggg.gg.ggg.', '.ggg.gg.ggg.', '.ggg.gg.ggg.', '.ggg....ggg.', '.gggg..gggg.', '..gggggggg..', '...gggggg...', '............', '............'])(P).outline() },
  gear: { is: 'a steel cog: settings',
    12: P => P.disc(6, 6, 4, 'm').rect(5, 1, 2, 10, 'm').rect(1, 5, 10, 2, 'm').rect(2, 2, 2, 2, 'm').rect(8, 2, 2, 2, 'm').rect(2, 8, 2, 2, 'm').rect(8, 8, 2, 2, 'm').outline().rect(5, 5, 2, 2, '#') },
  link: { is: 'two links of a chain: joined',
    12: P => { const ring = (x, y, w, h) => P.rect(x, y, w, h, 'm').rect(x + 2, y + 2, w - 4, h - 4, '.'); ring(5, 4, 6, 7); P.outline(); P.rect(0, 0, 8, 9, '.'); ring(1, 1, 6, 7); return P.outline(); }, 16: P => links(P, 2, 2, 3, 5), 24: P => { // two oval links, the second through the first: over it at the top, under it at the bottom
      const pill = (x, y, ch) => P.bits(x, y, ['  mmmmmmmmm  ', ' mmmmmmmmmmm ', 'mm         mm', 'mm         mm', 'mm         mm', 'mm         mm', 'mm         mm', ' mmmmmmmmmmm ', '  mmmmmmmmm  '].map(r => r.replace(/m/g, ch)));
      pill(2, 4, 'm'); P.outline(); pill(9, 10, 'c'); P.keyline('c').outline();
      return P.bits(13, 10, ['aa', 'aa']).keyline('a').swap('a', 'm').swap('c', 'm').px(12, 13, '.'); } },
  random: { is: 'two arrows crossing: shuffled',
    12: P => art(['............', '.......v....', '.vv....vv...', '..vv.vvvvv..', '...vvvvvv...', '....vvvv....', '....vvvv....', '...vvvvvv...', '..vv.vvvvv..', '.vv....vv...', '.......v....', '............'])(P).outline() },
  dice: { is: 'a die showing five: at random',
    12: P => P.rect(1, 1, 10, 10, 'w').outline().pxs([[3, 3], [8, 3], [3, 8], [8, 8]], '#').rect(5, 5, 2, 2, 'R') },
  bake: { is: 'a loaf of bread: bake into notes',
    12: P => P.ell(6, 6, 5, 4, 'n').rect(1, 6, 10, 4, 'n').outline().line(3, 4, 4, 6, '#').line(6, 3, 7, 5, '#').line(9, 4, 9, 5, '#'),
    24: P => P.ell(12, 11, 10, 7, 'n').rect(2, 11, 20, 9, 'n').outline().line(6, 8, 8, 12, '#', 2).line(11, 6, 13, 10, '#', 2).line(16, 7, 18, 11, '#', 2) },
  fill: { is: 'two drumsticks over a drum: a fill',
    12: P => P.rect(1, 4, 10, 2, 'w').rect(1, 6, 10, 4, 'r').outline().line(1, 0, 4, 3, '#').line(10, 0, 7, 3, '#').rect(3, 7, 1, 2, '#').rect(8, 7, 1, 2, '#') },
  more16: { is: 'three dots: there is more', lint: { weight: 'an ellipsis: three dots in a row, light by nature' },
    16: P => P.rect(2, 7, 3, 3, 'm').rect(6, 7, 3, 3, 'm').rect(10, 7, 3, 3, 'm').outline(),
    12: P => P.rect(2, 5, 2, 2, 'm').rect(5, 5, 2, 2, 'm').rect(8, 5, 2, 2, 'm').outline(),
    24: P => P.rect(2, 10, 4, 4, 'm').rect(10, 10, 4, 4, 'm').rect(18, 10, 4, 4, 'm').outline(),
    32: P => P.disc(7, 16, 3, 'm').disc(16, 16, 3, 'm').disc(25, 16, 3, 'm').outline().px(5, 14, 'W').px(14, 14, 'W').px(23, 14, 'W') },

  // ---------------------------------------------------------------- arrows: one blue arrow, four ways
  up: { is: 'a blue arrow up', 12: P => art(UP)(P).outline() },
  down: { is: 'a blue arrow down', 12: P => art(UP.slice().reverse())(P).outline() },
  left: { is: 'a blue arrow left', 12: P => art(turn(UP))(P).outline() },
  right: { is: 'a blue arrow right', 12: P => art(turn(UP).map(r => [...r].reverse().join('')))(P).outline() },
  caret: { is: 'a small black triangle: a menu opens here', lint: { weight: 'the menu caret is meant small, beside a label', size: 'the menu caret is meant small, beside a label' },
    12: P => P.poly([[2, 4], [10, 4], [6, 8]], '#') },

  // ---------------------------------------------------------------- files
  save: { is: 'a 3.5" floppy disk: keep it',
    12: P => P.poly([[1, 1], [10, 1], [11, 2], [11, 11], [1, 11]], 'b').outline().rect(3, 1, 5, 3, 'M').rect(6, 1, 1, 2, '#').rect(3, 6, 6, 5, 'W').rect(4, 7, 4, 1, 'S').rect(4, 9, 4, 1, 'S') },
  open: { is: 'a yellow folder, open',
    12: P => P.rect(2, 1, 4, 2, 'o').rect(2, 2, 8, 8, 'o').outline().poly([[4, 5], [11, 5], [9, 10], [1, 10]], 'y').keyline('y').outline() },
  export: { is: 'a green arrow out of a tray: send it out',
    12: P => P.rect(1, 8, 10, 3, 'd').rect(1, 6, 2, 2, 'd').rect(9, 6, 2, 2, 'd').outline()
      .bits(0, 0, ['', '     gg', '    gggg', '   gggggg', '    gggg', '    gggg', '    gggg']).outline() },
  import: { is: 'a blue arrow into a tray: bring it in',
    12: P => P.rect(1, 8, 10, 3, 'd').rect(1, 6, 2, 2, 'd').rect(9, 6, 2, 2, 'd').outline()
      .bits(0, 0, ['', '    bbbb', '    bbbb', '    bbbb', '   bbbbbb', '    bbbb', '     bb']).outline() },
  newdoc: { is: 'a clean page, its corner turned, and a green plus: a new one',
    12: P => P.bits(0, 0, [' ######', ' #wwww##', ' #wwww#S#', ' #wwww#SS#', ' #wwww###', ' #wwww#', ' #wwww#', ' #wwww#', ' #wwww#', ' #wwww#', ' #wwww#', ' ########']).rect(7, 5, 2, 6, 'g').rect(5, 7, 6, 2, 'g').keyline('g').outline(),
    16: P => plus(page(P, 3, 2, 10, 13, 4), 7, 8, 6, 2),
    24: P => { P.poly([[3, 2], [13, 2], [18, 7], [18, 22], [3, 22]], 'w').outline().rect(13, 2, 1, 5, '#').rect(13, 6, 5, 1, '#').poly([[14, 3], [17, 6], [14, 6]], 'S');
      for (const [y, w] of [[9, 9], [12, 7], [15, 5]]) P.rect(6, y, w, 1, 'S');
      return P.rect(15, 13, 3, 9, 'g').rect(12, 16, 9, 3, 'g').keyline('g').outline(); } },
  folder: { is: 'a yellow folder: a category', 12: P => P.rect(1, 1, 4, 2, 'y').rect(1, 3, 10, 8, 'y').outline().rect(1, 5, 10, 1, '#'),
    16: P => P.rect(2, 2, 5, 2, 'y').rect(2, 4, 12, 10, 'y').outline().rect(2, 6, 12, 1, '#').rect(3, 7, 1, 2, 'W'),
    32: P => P.rect(4, 5, 9, 4, 'y').rect(4, 8, 24, 19, 'y').outline().rect(4, 12, 24, 1, '#').rect(6, 14, 1, 4, 'W').rect(6, 14, 4, 1, 'W').rect(5, 26, 22, 1, 'Y') },
  star: { is: 'a gold star: a preset, a favourite', 12: P => { const pts = []; for (let k = 0; k < 10; ++k) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 2.4 : 5.8; pts.push([6 + Math.cos(a) * r, 6.6 + Math.sin(a) * r]); } return P.poly(pts, 'y').outline(); },
    16: P => { const pts = []; for (let k = 0; k < 10; ++k) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 2.9 : 6.8; pts.push([8, 8.6].map((c, i) => c + (i ? Math.sin(a) : Math.cos(a)) * r)); } return P.poly(pts, 'y').outline(); }, // (GALLERY's tab on the CUBE page)
    24: P => { const pts = []; for (let k = 0; k < 10; ++k) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 4.4 : 10.6; pts.push([12 + Math.cos(a) * r, 12.8 + Math.sin(a) * r]); } return P.poly(pts, 'y').outline().px(11, 7, 'W').px(11, 8, 'W'); } },
};
// redo is undo seen in a mirror
icons.redo[12] = P => { const u = icons.undo[12](P); return u.flipX(); };

// ---------------------------------------------------------------- the 24s: the same things drawn for 24 pixels
// (LO-RES at two dots a pixel shows its 12s with these, one dot a pixel: finer lines, more in them, never a 12 doubled)
const rowsOf = n => Array.from({ length: n }, () => ' '.repeat(n));
const runs = (rows, list, ch) => { for (const [x, y, w] of list) rows[y] = rows[y].slice(0, x) + ch.repeat(w) + rows[y].slice(x + w); return rows; };
// the arrow up at 24: a head eighteen wide, a shaft six wide
const UP24 = runs(rowsOf(24), Array.from({ length: 10 }, (_, i) => [11 - i, 2 + i, 2 + 2 * i]).concat(Array.from({ length: 10 }, (_, i) => [9, 12 + i, 6])), 'b');
// a stroke at 45 degrees, rows of w pixels: from (x, y), one pixel along each row, n rows (dx -1 or +1)
const diag45 = (P, x, y, n, dx, w, ch) => { for (let i = 0; i < n; ++i) P.rect(x + dx * i, y + i, w, 1, ch); return P; };
const BIG = {
  play: P => P.poly([[5, 2], [21, 12], [5, 22]], 'g').outline().rect(7, 6, 1, 9, 'W'),
  stop: P => P.rect(3, 3, 18, 18, 'd').outline().rect(5, 5, 14, 1, 'S'),
  rec: P => P.disc(12, 12, 10, 'r').outline().rect(6, 6, 4, 2, 'W').rect(6, 8, 2, 2, 'W'),
  metro: P => P.poly([[9, 3], [15, 3], [20, 19], [4, 19]], 'n').rect(3, 19, 18, 2, 'n').outline()
    .poly([[10, 6], [14, 6], [16, 16], [8, 16]], 'K').line(12, 16, 14, 8, 'W').rect(13, 10, 2, 2, 'J').px(12, 16, 'S').rect(5, 20, 14, 1, 'Y'),
  del: P => { for (let i = 0; i < 15; ++i) P.rect(3 + i, 4 + i, 4, 1, 'r').rect(17 - i, 4 + i, 4, 1, 'r'); return P.outline(); },
  trash: P => P.rect(3, 5, 18, 3, 'm').poly([[5, 9], [19, 9], [18, 21], [6, 21]], 'm').outline().rect(9, 2, 6, 1, '#').rect(9, 3, 1, 2, '#').rect(14, 3, 1, 2, '#')
    .rect(9, 11, 2, 8, 'N').rect(13, 11, 2, 8, 'N').rect(4, 6, 6, 1, 'W'),
  dup: P => P.rect(3, 2, 11, 14, 'w').outline().rect(5, 5, 7, 1, 'S').rect(5, 8, 3, 1, 'S').rect(8, 7, 14, 16, '#').rect(9, 8, 12, 14, 'w')
    .rect(11, 11, 8, 1, 'N').rect(11, 14, 8, 1, 'N').rect(11, 17, 5, 1, 'N'),
  undo: P => P.poly([[2, 9], [10, 2], [10, 16]], '#').rect(9, 7, 9, 4, '#')
    .rect(17, 8, 3, 4, '#').rect(18, 10, 4, 8, '#').rect(16, 16, 5, 4, '#').rect(11, 18, 8, 4, '#'),
  init: P => P.rect(11, 2, 2, 9, 'n').rect(9, 11, 6, 2, 'm').rect(8, 13, 8, 2, 'y').rect(6, 15, 12, 2, 'y').rect(5, 17, 14, 4, 'y').outline()
    .rect(7, 17, 1, 4, 'Y').rect(10, 17, 1, 4, 'Y').rect(13, 17, 1, 4, 'Y').rect(16, 17, 1, 4, 'Y'),
  rename: P => P.rect(3, 7, 17, 10, 'w').outline().rect(5, 10, 3, 4, 'K').rect(9, 10, 3, 4, 'K').rect(16, 3, 1, 18, '#').rect(14, 2, 5, 1, '#').rect(14, 21, 5, 1, '#'),
  power: P => P.ring(12, 13, 8, 3, 'g', 0, 4.05).ring(12, 13, 8, 3, 'g', 5.37, 7).rect(11, 2, 2, 10, 'g').outline(),
  gear: P => P.disc(12, 12, 6, 'm').rect(10, 3, 4, 4, 'm').rect(10, 17, 4, 4, 'm').rect(3, 10, 4, 4, 'm').rect(17, 10, 4, 4, 'm')
    .rect(6, 6, 3, 3, 'm').rect(15, 6, 3, 3, 'm').rect(6, 15, 3, 3, 'm').rect(15, 15, 3, 3, 'm').outline().rect(10, 10, 4, 4, '#').rect(11, 11, 2, 2, '.'),
  random: P => { diag45(P, 2, 5, 13, 1, 4, 'v').poly([[16, 13], [21, 17.5], [16, 22]], 'v').outline();
    diag45(P, 14, 5, 13, -1, 4, 'q').poly([[16, 2], [21, 6.5], [16, 11]], 'q'); return P.keyline('q').swap('q', 'v').outline(); },
  dice: P => { P.rect(3, 3, 18, 18, 'w').outline(); for (const [x, y] of [[5, 5], [15, 5], [5, 15], [15, 15]]) P.bits(x, y, [' KK ', 'KKKK', 'KKKK', ' KK ']); return P.bits(10, 10, [' RR ', 'RRRR', 'RRRR', ' RR ']); },
  fill: P => P.rect(3, 10, 18, 9, 'r').ell(12, 18, 9, 3, 'r').ell(12, 10, 9, 3, 'w').outline().ell(12, 10, 9, 3, 'w').keyline('w')
    .rect(6, 13, 1, 6, 'S').rect(12, 14, 1, 6, 'S').rect(17, 13, 1, 6, 'S').line(4, 2, 10, 8, 'n', 2).line(20, 2, 14, 8, 'n', 2).outline(),
  caret: P => P.poly([[4, 8], [20, 8], [12, 16]], '#'),
  save: P => P.poly([[3, 3], [19, 3], [21, 5], [21, 21], [3, 21]], 'b').outline().rect(7, 3, 10, 6, 'M').rect(13, 4, 2, 4, '#').rect(6, 12, 12, 9, 'W')
    .rect(8, 14, 8, 1, 'S').rect(8, 17, 8, 1, 'S').rect(4, 19, 1, 2, '#'),
  open: P => P.rect(3, 4, 7, 3, 'o').rect(3, 6, 15, 14, 'o').outline().poly([[6, 11], [21, 11], [18, 20], [3, 20]], 'y').keyline('y').outline().px(3, 15, 'o').px(3, 16, 'o'),
  export: P => { P.rect(2, 16, 20, 5, 'd').rect(2, 13, 3, 3, 'd').rect(19, 13, 3, 3, 'd').outline();
    for (let i = 0; i < 7; ++i) P.rect(11 - i, 3 + i, 2 + 2 * i, 1, 'g'); return P.rect(9, 10, 6, 5, 'g').keyline('g').outline(); },
  import: P => { P.rect(2, 16, 20, 5, 'd').rect(2, 13, 3, 3, 'd').rect(19, 13, 3, 3, 'd').outline();
    for (let i = 0; i < 7; ++i) P.rect(5 + i, 9 + i, 14 - 2 * i, 1, 'b'); return P.rect(9, 2, 6, 7, 'b').keyline('b').outline(); },
  folder: P => P.rect(3, 4, 7, 3, 'y').rect(3, 6, 18, 14, 'y').outline().rect(3, 9, 18, 1, '#'),
  up: P => art(UP24)(P).outline(),
  down: P => art(UP24.slice().reverse())(P).outline(),
  left: P => art(turn(UP24))(P).outline(),
  right: P => art(turn(UP24).map(r => [...r].reverse().join('')))(P).outline(),
};
for (const [k, f] of Object.entries(BIG)) icons[k][24] = f;
icons.redo[24] = P => icons.undo[24](P).flipX();
