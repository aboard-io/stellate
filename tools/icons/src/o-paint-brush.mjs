// PAINT's brush you pick up, the colour picker and MAGNIFY (docs/STELLATE88.md 43.18): the tools' button glyphs, at 12 and 24.
// BRUSH a box of dashes round a red ball (that part of
// the picture picked up), PICK an eyedropper (its red rubber bulb, its glass, a drop at its tip), MAGNIFY a
// magnifying glass (a lens of blue glass with a glint, its handle down to the right).
export const icons = {
  pickup: { preferred:true, is: 'a box of dashes round a red ball: pick that part of the picture up as your brush',
    24: p => {
      p.disc(12,12,6,'r').outline().rect(9,9,3,2,'W');
      for(const x of [2,10,18]) for(const y of [2,20])
        p.rect(x,y,4,2,'K').rect(y,x,2,4,'K');
      return p;
    },
    12: P => P.bits(0, 0, [
      '###..##..###',
      '#..........#',
      '#...####...#',
      '...#rrrr#...',
      '..#rWrrrr#..',
      '#.#rrrrrr#.#',
      '#.#rrrrrr#.#',
      '..#rrrrrr#..',
      '...#rrrr#...',
      '#...####...#',
      '#..........#',
      '###..##..###']) },
  dropper: { preferred:true, is: 'an eyedropper, its red rubber bulb up to the right: take the colour under it',
    24: p => p.line(5,18,15,8,'m',5).line(10,5,18,13,'G',3).disc(17,7,5,'r')
      .rect(2,19,3,3,'K').outline().line(6,16,11,11,'W',2).rect(16,4,3,2,'W'),
    12: P => P.bits(0, 0, [
      '........###.',
      '.......#rrr#',
      '......#rrrr#',
      '......#rrrr#',
      '.....#S#rr#.',
      '....#WSS##..',
      '...#WWS#....',
      '..#WWW#.....',
      '.#WWW#......',
      '.#WW#.......',
      '.#K#........',
      '..#.........']) },
  magnifier: { preferred:true, is: 'a magnifying glass: see the picture bigger',
    24: p => p.line(14,14,19,19,'d',5).disc(10,10,8,'m').outline()
      .disc(10,10,6,'K').disc(10,10,5,'c').line(7,9,9,7,'W',2),
    12: P => P.bits(0, 0, [
      '..####......',
      '.#cccc#.....',
      '#cWWccc#....',
      '#cWcccc#....',
      '#cccccc#....',
      '#cccccc#....',
      '.#cccc#.....',
      '..####.##...',
      '.......#B#..',
      '........#B#.',
      '.........#B#',
      '..........##']) },
};
