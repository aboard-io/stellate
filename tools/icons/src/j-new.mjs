// SMART MIX (a fader and a spark over it), NEW NOTES (a page with a note and a plus), OPEN TABLE (the cube,
// an arrow out of it), SUB (variations on a phrase). On the grid, or placed by hand with bits() for each size.
const art = rows => P => P.bits(0, 0, rows.map(r => r.replace(/\./g, ' ')));

export const icons = {
  smartmix: { is: 'a fader and a spark over it: the mix set by itself',
    12: P => P.rect(1, 7, 3, 2, 'm').outline().rect(2, 1, 1, 6, '#').rect(2, 9, 1, 2, '#')
      .bits(4, 1, ['   J', '   J', '  JJJ', 'JJJJJJJ', '  JJJ', '   J', '   J']).outline() },
  newnotes: { is: 'a note and a green plus: a new pattern',
    12: P => P.rect(2, 1, 2, 8, 'v').bits(0, 7, ['  vv', ' vvvv', ' vvvv', '  vv']).outline().rect(7, 2, 2, 6, 'g').rect(5, 4, 6, 2, 'g').outline() },
  opentable: { is: 'the wavetable cube and an arrow out of it: open the table',
    12: P => art(['............', '......ggggg.', '.......gggg.', '......ggggg.', '.....ggg.gg.', '...ccgg.....', '..ccccN.....', '.bbbbNN.....', '.bbbbNN.....', '.bbbbNN.....', '.bbbbN......', '............'])(P).outline(),
    16: P => P.bits(0, 0, ['', '', '', '', '', '', '', '', '    cccccc', '   ccccccN', '  bbbbbbNN', '  bbbbbbNN', '  bbbbbbNN', '  bbbbbbN'])
      .bits(0, 0, ['', '', '        gggggg', '         ggggg', '        gggggg', '       gggg gg', '      gggg', '     gggg']).outline() },
  sub: { preferred:true, is:'a stack of variations with notes on the front',
    12:p=>p.rect(4,0,8,1,'#').rect(11,1,1,5,'#').rect(2,2,8,1,'#').rect(9,3,1,5,'#')
      .rect(0,4,8,8,'#').rect(1,5,6,6,'.').rect(2,8,2,2,'#').rect(4,6,2,2,'#'),
    24:p=>p.rect(8,1,15,2,'#').rect(21,3,2,11,'#').rect(4,5,15,2,'#').rect(17,7,2,11,'#')
      .rect(1,9,14,14,'#').rect(3,11,10,10,'.').rect(4,17,4,3,'#').rect(8,12,4,3,'#') },
  noteKeep: { preferred:true, is:'a check above two notes, keeping only the variation on screen',
    12:p=>art(['........###.','..##...###..','.####.###...','..######....','...####.....','....##......','............','......######','......######','......######','#####.......','#####.......'])(p),
    24:p=>p.poly([[4,6],[7,3],[11,7],[18,1],[21,4],[11,13]],'#').rect(1,19,10,4,'#').rect(13,14,10,4,'#') },
};

// the 24s (LO-RES at two dots a pixel shows its 12s with these): the same things, drawn for 24
icons.smartmix[24] = P => P.rect(3, 12, 8, 5, 'm').outline().rect(6, 2, 1, 10, '#').rect(6, 17, 1, 5, '#').rect(4, 14, 6, 1, 'E')
  .bits(10, 2, ['     yy', '     yy', '    yyyy', '  yyyyyyyy', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', '  yyyyyyyy', '    yyyy', '     yy', '     yy']).outline().rect(9, 3, 1, 3, 'J').rect(8, 4, 3, 1, 'J');
icons.newnotes[24] = P => P.rect(5, 3, 3, 15, 'v').disc(5, 18, 3, 'v').rect(5, 3, 7, 3, 'v').outline().rect(15, 5, 3, 10, 'g').rect(11, 8, 11, 3, 'g').outline();
icons.opentable[24] = P => { P.rect(3, 12, 9, 9, 'b').poly([[3, 12], [6, 9], [15, 9], [12, 12]], 'c').poly([[12, 12], [15, 9], [15, 18], [12, 21]], 'N').outline();
  for (let y = 6; y <= 13; ++y) P.rect(9 + (13 - y), y, 4, 1, 'g'); return P.poly([[13, 2], [21, 2], [21, 10]], 'g').keyline('g').outline(); };
