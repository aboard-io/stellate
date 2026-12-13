// Read left to right, like the roll. A dark outline keeps the moving notes
// legible on both the blue selection and the grey menu face.
export const icons = {
  noteEmphasis: {
    preferred:true, is:'an accent above the tallest of three velocity bars',
    12:p=>p.rect(1,8,3,3,'b').rect(5,5,2,6,'y').rect(8,8,3,3,'b').outline()
      .line(3,0,8,1,'#').line(8,1,3,2,'#'),
    24:p=>p.rect(2,15,5,7,'b').rect(10,9,4,13,'y').rect(17,15,5,7,'b').outline()
      .line(7,2,16,4,'N',2).line(16,4,7,6,'N',2)
  },
  noteDrift: {
    preferred:true, is:'two rows of beats with the second row sliding to the right',
    12:p=>p.rect(1,1,3,2,'b').rect(7,1,3,2,'b').rect(2,9,3,2,'y').rect(8,9,3,2,'y').outline()
      .line(2,6,9,6,'#').line(7,4,9,6,'#').line(8,7,9,6,'#'),
    24:p=>p.rect(2,2,6,4,'b').rect(12,2,6,4,'b').rect(6,18,6,4,'y').rect(16,18,6,4,'y').outline()
      .rect(4,11,15,2,'N').line(15,8,18,11,'N',2).line(15,15,18,12,'N',2)
  },
  noteFold: {
    preferred:true, is:'a high note reflected below a dotted pitch line',
    12:p=>p.rect(1,1,5,2,'b').rect(1,9,5,2,'y').outline()
      .rect(0,5,2,1,'#').rect(4,5,2,1,'#').rect(9,1,1,9,'#')
      .line(7,7,9,9,'#').line(9,9,11,7,'#'),
    24:p=>p.rect(2,2,10,5,'b').rect(2,17,10,5,'y').outline()
      .rect(1,11,3,2,'N').rect(6,11,3,2,'N').rect(11,11,3,2,'N')
      .rect(18,4,2,16,'N').line(15,16,18,19,'N',2).line(19,19,21,16,'N',2)
  },
  noteOrbit: {
    preferred:true, is:'three pitches trading places around a ring',
    12:p=>p.disc(6,6,5,'#').disc(6,6,4,'.')
      .rect(4,0,4,4,'#').rect(5,1,2,2,'y')
      .rect(0,6,5,4,'#').rect(1,7,3,2,'b').rect(7,6,5,4,'#').rect(8,7,3,2,'b'),
    24:p=>p.disc(12,12,10,'#').disc(12,12,9,'.')
      .rect(8,1,8,7,'#').rect(9,2,6,5,'y')
      .rect(1,14,9,7,'#').rect(2,15,7,5,'b').rect(14,14,9,7,'#').rect(15,15,7,5,'b')
  },
  noteRipple: {
    preferred:true, is:'one long note followed by three shrinking echoes',
    12:p=>p.rect(1,1,6,2,'y').rect(4,6,4,2,'b').rect(7,9,2,2,'b').outline()
      .rect(11,10,1,2,'#'),
    24:p=>p.rect(2,2,12,3,'y').rect(6,8,9,4,'b').rect(11,15,6,3,'b').rect(18,20,4,2,'b').outline()
  }
};
