// Selection tools follow the button ink. Rectangles are events on the roll.
// The two mirrors use the same contour on opposite sides of a dashed axis.
const frame = (p,x,y,w,h,t) => p.rect(x,y,w,h,'#').rect(x+t,y+t,w-2*t,h-2*t,'.');
function mirror(p,n,time) {
  const rect=(x,y,w,h)=>time ? p.rect(y,x,h,w,'#') : p.rect(x,y,w,h,'#');
  if (n===12) {
    for (let x=0;x<12;x+=4) rect(x,5,3,2);
    for (let i=0;i<2;i++) {
      rect(0,1+8*i,5,2);
      rect(6,2+6*i,5,2);
    }
  } else {
    for (let x=1;x<22;x+=6) rect(x,11,4,2);
    for (let i=0;i<2;i++) {
      rect(2,2+16*i,6,4);
      rect(9,4+12*i,6,4);
      rect(16,6+9*i,6,3);
    }
  }
  return p;
}
// The same four handles surround either a filled selection or an empty one.
function selection(p,n,all) {
  const m=n===12?0:1, w=n===12?5:10, t=n===12?2:4;
  for (const x of [m,n-m-w]) for (const y of [m,n-m-w]) {
    p.rect(x,y===m?y:y+w-t,w,t,'#').rect(x===m?x:x+w-t,y,t,w,'#');
  }
  if (all) {
    if (n===12) p.rect(3,3,4,2,'#').rect(5,7,4,2,'#');
    else p.rect(6,6,10,5,'#').rect(8,13,10,5,'#');
  }
  return p;
}
// A figure eight beside the arrow distinguishes octaves from single steps.
function octave(p,n,up) {
  const eight=['.###.','#####','##.##','##.##','.###.','##.##','##.##','##.##','#####','.###.'];
  const arrow=['..##..','.####.','######','######','..##..','..##..','..##..','..##..','..##..','..##..'];
  if (!up) arrow.reverse();
  if (n===12) return p.bits(0,1,eight).bits(6,1,arrow);
  p.bits(1,2,eight.flatMap(row=>Array(2).fill(row.replace(/./g,'$&$&'))));
  // Leave two pixels of background between the figure and the arrow.
  const large=['....##....','...####...','..######..','.########.','##########','##########',...Array(14).fill('..######..')];
  p.bits(13,2,up?large:large.reverse());
  return p;
}
export const icons = {
  noteAll:{preferred:true,is:'selection corners enclosing all the notes',
    12:p=>selection(p,12,true),24:p=>selection(p,24,true)},
  noteNone:{preferred:true,is:'empty selection corners to release the notes without deleting them',
    12:p=>selection(p,12,false),24:p=>selection(p,24,false)},
  noteOctaveUp:{preferred:true,is:'an eight and an upward arrow to raise notes one octave',
    12:p=>octave(p,12,true),24:p=>octave(p,24,true)},
  noteOctaveDown:{preferred:true,is:'an eight and a downward arrow to lower notes one octave',
    12:p=>octave(p,12,false),24:p=>octave(p,24,false)},
  noteSelect: { preferred:true, is:'a box around two notes to select them',
    12:p=>{
      for(const x of [0,8]) for(const y of [0,8]) {
        p.rect(x,y===0?0:10,4,2,'#').rect(x===0?0:10,y,2,4,'#');
      }
      return p.rect(2,6,4,2,'#').rect(6,4,4,2,'#');
    },
    24:p=>{
      for(const x of [2,15]) for(const y of [2,15]) {
        p.rect(x,y===2?2:20,7,2,'#').rect(x===2?2:20,y,2,7,'#');
      }
      return p.rect(4,13,8,5,'#').rect(12,6,8,5,'#');
    },
  },
  noteCopy: { preferred:true, is:'overlapping pages for copying notes to the clipboard',
    12:p=>frame(frame(p,1,1,8,8,1),4,3,7,8,1).rect(6,5,3,2,'#').rect(6,8,3,1,'#'),
    24:p=>frame(frame(p,2,2,13,16,2),8,6,14,16,2).rect(12,10,6,3,'#').rect(12,15,4,2,'#'),
  },
  noteCut: { preferred:true, is:'scissors for cutting notes to the clipboard',
    12:[
      '............',
      '###......###',
      '..##....##..',
      '...##..##...',
      '....####....',
      '.....##.....',
      '...######...',
      '..##.##.##..',
      '.##.####.##.',
      '.##.####.##.',
      '..###..###..',
      '............',
    ],
    24:p=>{
      p.poly([[2,2],[5,2],[18,14],[15,16]],'#').poly([[22,2],[19,2],[6,14],[9,16]],'#');
      for(const x of [7,17]) p.disc(x,17,5,'#').disc(x,17,2.5,'.');
      return p.disc(12,10,1,'.');
    },
  },
  notePaste: { preferred:true, is:'a clipboard holding two notes to paste',
    12:p=>frame(p,2,2,8,9,1).rect(3,1,6,3,'#').rect(4,5,4,2,'#').rect(4,8,4,1,'#'),
    24:p=>frame(p,3,4,18,18,2).rect(7,2,10,6,'#').rect(10,4,4,2,'.').rect(7,10,10,3,'#').rect(7,15,7,3,'#'),
  },
  noteRepeat: { preferred:true, is:'the same pair of notes twice, for a copy immediately after the selection',
    12:p=>{
      for(const x of [0,7]) p.rect(x,6,4,4,'#').rect(x+1,2,4,3,'#');
      return p;
    },
    24:p=>{
      for(const x of [1,13]) p.rect(x,13,7,6,'#').rect(x+3,5,7,6,'#');
      return p;
    },
  },
  noteFlip: { preferred:true, is:'notes reflected from high to low across the pitch axis',
    12:p=>mirror(p,12,false),24:p=>mirror(p,24,false) },
  noteReverse: { preferred:true, is:'notes reflected from right to left across the time axis',
    12:p=>mirror(p,12,true),24:p=>mirror(p,24,true) },
  noteQuantise: { preferred:true, is:'three notes aligned to the grid',
    12:p=>p.rect(1,1,2,10,'#').rect(3,2,3,2,'#').rect(3,7,3,2,'#').rect(7,1,2,10,'#').rect(9,4,3,2,'#'),
    24:p=>p.rect(2,2,3,20,'#').rect(5,4,6,4,'#').rect(5,15,6,4,'#').rect(13,2,3,20,'#').rect(16,9,6,4,'#'),
  },
  noteSplit: { preferred:true, is:'a blade dividing one long note into two',
    12:p=>p.rect(0,5,4,4,'#').rect(8,5,4,4,'#').rect(5,1,2,10,'#').rect(4,1,4,2,'#'),
    24:p=>p.rect(2,9,8,8,'#').rect(14,9,8,8,'#').rect(11,3,2,18,'#').rect(8,3,8,3,'#'),
  },
  noteJoin: { preferred:true, is:'two touching notes joined into one long note',
    12:p=>p.rect(1,2,4,3,'#').rect(7,2,4,3,'#').rect(1,7,10,3,'#'),
    24:p=>p.rect(2,4,9,6,'#').rect(13,4,9,6,'#').rect(2,14,20,6,'#'),
  },
};

// Time moves the whole block. Duration leaves the attack on its rail.
function shift(p,n,later) {
  const k=n/12;
  const r=(x,y,w,h)=>p.rect((later?x:12-x-w)*k,y*k,w*k,h*k,'#');
  r(1,1,7,3);
  const inset=k-1;
  p.rect(inset,7*k-inset,12*k-2*inset,2*k,'#');
  for (let i=0;i<3*k;i++) {
    const x=7*k+i-inset;
    for (const y of [5*k+i,10*k-i]) p.rect(later?x:12*k-x-2*k,y-inset,2*k,2*k,'#');
  }
  return p;
}
function duration(p,n,more) {
  const k=n/12;
  p.rect(k,k,2*k,10*k,'#').rect(3*k,7*k,(more?8:5)*k,4*k,'#');
  p.rect(5*k,2*k,6*k,2*k,'#');
  if(more) p.rect(7*k,k-1,2*k,6*k-1,'#');
  return p;
}
for (const [key,is,draw,positive] of [
  ['noteEarlier','a note sliding left to play earlier',shift,false],
  ['noteLater','a note sliding right to play later',shift,true],
  ['noteShorten','a minus above a shorter note with its start fixed',duration,false],
  ['noteLengthen','a plus above a longer note with its start fixed',duration,true]
]) icons[key]={preferred:true,is,12:p=>draw(p,12,positive),24:p=>draw(p,24,positive)};
