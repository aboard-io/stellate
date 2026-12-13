// Piano roll in miniature. The gold root and blue notes above it show
// the relative spacing of each voicing. Rows are listed top to bottom.
const shapes={
  DrawSingle:['one gold note on the roll',[[3,6]],[[8,8]]],
  DrawTriad:['three evenly spaced notes with the root in gold',[[1,3],[5,2],[8,3]],[[3,4],[10,4],[17,4]]],
  DrawSeventh:['four stacked notes reaching up to the seventh',[[1,2],[4,2],[6,2],[9,2]],[[2,3],[8,3],[14,4],[19,3]]],
  DrawSus:['a fourth tucked just under the fifth above a gold root',[[1,2],[4,2],[9,2]],[[3,4],[8,4],[17,4]]],
  DrawOpen:['a third lifted above the octave to open up the chord',[[1,2],[6,2],[9,2]],[[2,4],[12,5],[18,4]]],
  DrawOctave:['two notes an octave apart',[[1,2],[9,2]],[[2,4],[18,4]]],
  DrawPower:['a root and fifth with an empty space between them',[[2,2],[8,2]],[[5,5],[14,5]]],
};
function stack(p,d,rows) {
  rows.forEach(([y,h],i)=>{
    const x=d===1 ? 2 : 4;
    p.rect(x,y,d*8,h,i===rows.length-1?'y':d===1&&rows.length===4?'U':'b');
  });
  p.outline();
  if (rows.length===4 && d===1) p.rect(2,6,8,1,'N');
}
function keys(p,d,kind) {
  const white=kind==='Scale'?'b':'w';
  for (const i of [0,1,2]) {
    const y=d===1?[1,5,8][i]:(1+4*i)*d, h=d===1?[3,2,3][i]:4;
    if (kind==='Used') p.rect((i===1?5:1)*d,y,(i===2?4:6)*d,h,i===1?'y':'b');
    else {
      p.rect(1*d,y,10*d,h,white);
      if (kind==='Harmony') p.rect(6*d,y,5*d,h,'y');
    }
  }
  p.outline();
  if (kind==='All') for (const i of [0,1]) p.rect(d,d===1?3+4*i:5+8*i,4*d,d===1?1:3,'N');
}
export const icons={};
for (const [name,[is,small,large]] of Object.entries(shapes))
  icons['note'+name]={preferred:true,is,12:p=>stack(p,1,small),24:p=>stack(p,2,large)};
for (const [kind,is] of Object.entries({
  All:'the full keyboard with white and black keys',
  Scale:'blue rows for the notes of the scale',
  Harmony:'gold rows for the notes in the chord track',
  Used:'just the rows that contain notes'
})) icons['noteRows'+kind]={preferred:true,is,12:p=>keys(p,1,kind),24:p=>keys(p,2,kind)};
