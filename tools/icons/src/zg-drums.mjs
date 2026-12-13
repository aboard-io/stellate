// Silver heads, red shells and brass bells. Leave space between the open hats.
const pad=(is,small,large)=>({preferred:true,is,12:small,24:large});
function hat(p,open) {
  const top=open?6:9, bottom=open?15:12;
  p.rect(11,1,2,22,'#').rect(8,top-3,8,3,'#')
    .poly([[2,top],[10,top-2],[14,top-2],[22,top],[22,top+2],[2,top+2]],'#')
    .rect(2,bottom,20,3,'#').rect(7,bottom+3,10,1,'#');
}
export const icons={
  drumKick:pad('a bass drum on two feet with a hole in its front head',
    p=>p.bits(0,0,['....####....','..##SSSS##..','.#SWWWWSSS#.','#SWWWWWWSSS#',
      '#SWWWWWWWSS#','#SWWWWWWWSS#','#SWWWWWKKSS#','#SSWWWWKKSS#',
      '.#SSSSSSSS#.','..##SSSS##..','.#..####..#.','##........##']),
    p=>p.line(6,18,3,21,'K',2).line(18,18,21,21,'K',2)
      .disc(12,11,10,'K').disc(12,11,9,'S').disc(12,11,7,'W').disc(15,13,2,'K')),
  drumSnare:pad('a shallow snare drum with crossed sticks',
    p=>p.bits(0,0,['.#........#.','..K#....#K..','...KK..KK...','....KKKK....',
      '..###KK###..','.#SSKSSKSS#.','#SSSSSSSSSS#','#KKKKKKKKKK#',
      '#ERWSRRWSRE#','#ERWSRRWSRE#','#SSSSSSSSSS#','.##########.']),
    p=>p.rect(1,10,22,12,'K').rect(2,11,20,3,'S').rect(2,15,20,4,'R').rect(2,20,20,1,'S')
      .rect(4,15,2,4,'W').rect(11,15,2,4,'W').rect(18,15,2,4,'W')
      .line(4,2,17,12,'K',3).line(20,2,7,12,'K',3)),
  drumClap:pad('two palms meeting with a burst above',
    p=>p.bits(0,0,['.....##.....','..#..##..#..','...#....#...','............',
      '....#..#....','...##..##...','.#.##..##.#.','.####..####.',
      '.####..####.','..###..###..','...##..##...','...##..##...']),
    p=>p.rect(11,1,2,5,'#').line(5,3,7,6,'#',2).line(19,3,17,6,'#',2)
      .poly([[7,23],[7,21],[2,17],[2,12],[4,12],[5,15],[7,15],[7,9],[9,8],[11,8],[11,23]],'#')
      .poly([[17,23],[17,21],[22,17],[22,12],[20,12],[19,15],[17,15],[17,9],[15,8],[13,8],[13,23]],'#')),
  drumHat:pad('a closed hi-hat with the cymbals pressed together',
    p=>p.rect(5,0,2,12,'#').rect(4,2,4,2,'#').rect(2,3,8,1,'#').rect(1,4,10,1,'#')
      .rect(5,5,2,1,'.').rect(1,6,10,1,'#').rect(3,7,6,1,'#'),p=>hat(p,false)),
  drumOpen:pad('an open hi-hat with space between the cymbals',
    p=>p.rect(5,0,2,12,'#').rect(4,1,4,2,'#').rect(2,2,8,1,'#').rect(1,3,10,1,'#')
      .rect(1,7,10,1,'#').rect(4,8,4,1,'#'),p=>hat(p,true)),
  drumTom:pad('a deep tom with a round head and two lugs',
    p=>p.bits(0,0,['...######...','.##SSSSSS##.','#SWWWWWWWWS#','#SSWWWWWWSS#',
      '.#KKSSSSKK#.','.#RRKKKKRR#.','.#ESREEERS#.','.#ESREEERS#.',
      '.#ERREEERR#.','.#RRREEERR#.','..#RRRRRR#..','...######...']),
    p=>p.rect(2,6,20,13,'K').ell(12,19,10,4,'K')
      .rect(4,7,16,10,'R').ell(12,17,8,4,'R').rect(9,10,5,10,'E')
      .ell(12,6,11,5,'K').ell(12,6,9,3,'S').ell(12,5,7,2,'W')
      .rect(6,10,2,5,'S').rect(16,10,2,5,'S')),
  drumRim:pad('a stick striking the rim of a drum',
    p=>p.bits(0,0,['.........##.','........##..','..#....##...','..#...##....',
      '#....##.....','.##.##......','............','..##########',
      '..##########','...##....##.','...##....##.','...##....##.']),
    p=>p.line(20,2,9,12,'#',3).rect(4,15,19,3,'#').rect(6,18,3,5,'#')
      .rect(18,18,3,5,'#').line(6,5,7,8,'#',2).line(2,10,5,12,'#',2)),
  drumBell:pad('a cowbell with a wide mouth and a loop at the top',
    p=>p.bits(0,0,['....####....','....#..#....','..########..','..#YJJJYY#..',
      '..#YJJJYY#..','.#YYJJJYYY#.','.#YYJJJYYY#.','.#YYJJJYYY#.',
      '#KKKKKKKKKK#','#YYYYYYYYYY#','#KKKKKKKKKK#','.##########.']),
    p=>p.rect(9,1,6,5,'K').rect(11,3,2,3,'.')
      .poly([[6,5],[18,5],[23,19],[1,19]],'K').poly([[7,6],[17,6],[21,18],[3,18]],'Y')
      .rect(9,6,4,10,'J').ell(12,19,11,4,'K').ell(12,19,8,2,'Y')),
  drumRide:pad('a single tilted cymbal on a stand',
    p=>p.bits(0,1,['.......#####','....########','..#######...','.######.....','###..##.....',
      '.....##.....','.....##.....','.....##.....','....####....','...##..##...','..##....##..']),
    p=>p.rect(11,6,2,14,'#').line(5,21,12,17,'#',2).line(19,21,12,17,'#',2)
      .poly([[1,9],[21,2],[23,6],[2,14]],'#').disc(12,6,3,'#'))
};
