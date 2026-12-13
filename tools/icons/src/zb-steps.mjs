// The same marks appear in the step rows, on the tool buttons and on the pads.
// Black follows the button's ink, including the reversed colours of a selection.
function accent(p,n,all) {
  if (all) for (const y of [1,5,9]) p.rect(n-1,y*n,3*n,2*n,'#');
  for (let i=0; i<5*n; i++) {
    const start = all ? 4*n : n;
    const x = start + Math.max(0, Math.floor((i-n)*(all ? 1.25 : 1.8)));
    const end = Math.min(n===1?12:22, start + (all ? 3 : 4)*n + Math.floor(i*(all ? 1.25 : 1.8)));
    p.rect(x,n+i,end-x,1,'#').rect(x,11*n-1-i,end-x,1,'#');
  }
  return p;
}
// Keep pitch edits distinct from changes to the size of the grid.
function pitch(p,n,up) {
  const a=['..##..','.####.','######','######','..##..','..##..','..##..','..##..'];
  if (!up) a.reverse();
  if (n===12) return p.rect(3,1,2,9,'#').bits(0,7,['.####','#####','####.']).bits(6,2,a);
  p.rect(7,2,3,17,'#').bits(1,15,['...######','..#######','.########','#########','########.','#######..','.####....']);
  return p.bits(11,4,a.flatMap(row=>Array(2).fill(row.replace(/./g,'$&$&'))));
}
function zoom(p,n,vertical,plus) {
  const k=n/12, inset=k-1;
  const arrow=['..##....##..','.###....###.','############','############','.###....###.','..##....##..'];
  arrow.forEach((row,y)=>[...row].forEach((bit,x)=>{
    if (bit==='.') return;
    const along=Math.round(inset+x*(n-2*inset-k)/11), across=inset+k*y-Math.round(y*inset/5);
    p.rect(vertical?across:along,vertical?along:across,k,k,'#');
  }));
  const x=vertical?7*k-inset:3*k, y=vertical?3*k:7*k-inset;
  p.rect(x,y+2*k+(plus?0:inset),vertical?5*k:6*k,2*k,'#');
  if (plus) p.rect(x+2*k,y,2*k,5*k,'#');
  return p;
}
export const icons = {
  noteLower: { preferred:true, is:'a note moving down a semitone', 12:p=>pitch(p,12,false), 24:p=>pitch(p,24,false) },
  noteRaise: { preferred:true, is:'a note moving up a semitone', 12:p=>pitch(p,12,true), 24:p=>pitch(p,24,true) },
  stepNarrow: { preferred:true, is:'narrower steps', 12:p=>zoom(p,12,false,false), 24:p=>zoom(p,24,false,false) },
  stepWiden: { preferred:true, is:'wider steps', 12:p=>zoom(p,12,false,true), 24:p=>zoom(p,24,false,true) },
  rowShorten: { preferred:true, is:'shorter rows', 12:p=>zoom(p,12,true,false), 24:p=>zoom(p,24,true,false) },
  rowHeighten: { preferred:true, is:'taller rows', 12:p=>zoom(p,12,true,true), 24:p=>zoom(p,24,true,true) },
  noteHit: { preferred:true, is:'a drum pad struck by a stick',
    12:p=>p.rect(0,7,12,4,'#').rect(3,8,6,1,'.').bits(4,0,['.....##','....##.','...##..','..##...','###....','##.....']),
    24:p=>p.rect(2,14,20,8,'#').rect(5,16,14,2,'.').poly([[9,10],[19,1],[22,4],[11,12]],'#').rect(7,8,5,5,'#')
  },
  noteVelocity: { preferred:true, is:'three rising bars for the strength of a hit',
    12:p=>p.rect(0,8,3,3,'#').rect(4,5,3,6,'#').rect(9,1,3,10,'#'),
    24:p=>p.rect(2,16,5,6,'#').rect(10,10,4,12,'#').rect(17,2,5,20,'#')
  },
  noteTie: { preferred:true, is:'two steps held together under one arc',
    12:p=>p.rect(0,7,5,3,'#').rect(7,7,5,3,'#').bits(1,1,['...####...','.########.','###....###','##......##','##......##']),
    24:p=>p.rect(1,14,10,6,'#').rect(13,14,10,6,'#').rect(8,3,8,3,'#').rect(5,5,4,3,'#').rect(15,5,4,3,'#').rect(3,7,3,5,'#').rect(18,7,3,5,'#')
  },
  noteSlide: { preferred:true, is:'a glide from a low step to a high one',
    12:p=>p.rect(0,8,5,4,'#').rect(7,0,5,4,'#').poly([[2,8],[7,3],[10,3],[5,8]],'#'),
    24:p=>p.rect(1,16,10,6,'#').rect(13,2,10,6,'#').poly([[5,16],[14,7],[19,7],[10,16]],'#')
  },
  noteAccent: { preferred:true, is:'an accent mark for a stronger attack',12:p=>accent(p,1,false),24:p=>accent(p,2,false) },
  noteAccentAll: { preferred:true, is:'one accent across every pad on a step',12:p=>accent(p,1,true),24:p=>accent(p,2,true) }
};
