// Leave the channel strip background showing between the three bands.
const bands = (P,n) => {
  const s = n/12;
  for (const [x,h] of [[0,8],[4,10],[8,6]]) {
    P.rect(x*s+1,(11-h)*s,3*s,h*s,'#');
    if (s===2) for(let y=19;y>(11-h)*s;y-=4) P.rect(x*s+1,y,6,1,'.');
  }
  return P;
};
export const icons = {
  eqBands: { preferred:true, is:'three frequency bands at different levels for the equalizer',12:bands,24:bands },
  quarterTurn: { preferred:true, is:'a bent arrow turning a drawing clockwise',
    12: P => P.bits(0,0,[
      '            ',
      '   #####    ',
      '  #######   ',
      ' ###   ###  ',
      ' ###   ###  ',
      ' ##  #######',
      ' ##   ##### ',
      ' ###   ###  ',
      ' ###    #   ',
      ' ###        ',
      ' ###        ',
      '            ',
    ]),
    24: P => P.ring(11,11,9,5,'#',Math.PI,Math.PI*2).rect(2,11,5,11,'#').rect(15,9,5,3,'#').poly([[10,11],[23,11],[16.5,19]],'#') },
};
