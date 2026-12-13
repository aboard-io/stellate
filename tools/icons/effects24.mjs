// Touch drawings for the effects originally drawn at 12 and 16. The larger
// grid has room for tape hubs, comb teeth, piano keys and room reflections.
function scope(p,points,col='A') {
  p.rect(2,4,20,16,'m').outline().rect(4,6,16,12,'N');
  points.forEach(([x,y],i)=>{ if (i) p.line(...points[i-1],x,y,col,2); });
  return p;
}
function bars(p,x,y,w,h,inks) {
  h.forEach((v,i)=>p.rect(x+i*(w+1),y-v,w,v,inks[i] || inks[0]));
  return p;
}
function reel(p,x,y,r) {
  return p.disc(x,y,r,'d').disc(x,y,r-2,'m').disc(x,y,2,'#').rect(x-1,y-r+2,2,2,'#');
}
function people(p) {
  for(const x of [5,19,12]) {
    const y=x===12?7:10;
    p.disc(x,y,3,'y').rect(x-3,y+4,6,16-y,x===12?'r':'b');
  }
  return p.outline().rect(11,12,2,3,'W');
}
export const effects24={
  'TRANCE GATE':p=>p.rect(3,6,5,15,'m').rect(2,4,20,5,'W').outline()
    .rect(4,4,3,5,'r').rect(10,4,3,5,'r').rect(16,4,3,5,'r').rect(4,12,3,3,'#'),
  FILTER:p=>p.poly([[2,3],[22,3],[22,6],[14,14],[14,19],[10,21],[10,14],[2,6]],'c')
    .outline().rect(3,5,18,2,'W').line(6,8,10,12,'W'),
  DRIVE:p=>p.poly([[3,15],[8,6],[8,11],[13,2],[14,9],[17,6],[21,15],[17,21],[7,21]],'r')
    .outline().poly([[8,18],[12,10],[13,16],[16,13],[16,19],[12,21]],'y'),
  CRUSHER:p=>scope(p,[[5,14],[8,14],[8,11],[12,11],[12,8],[16,8],[16,14],[18,14]]),
  AUTOPAN:p=>{
    for(const x of [3,14]) p.rect(x,11,7,10,'d').disc(x+3.5,16.5,2.5,'m');
    return p.poly([[2,6],[7,2],[7,5],[17,5],[17,2],[22,6],[17,9],[17,7],[7,7],[7,9]],'y').outline();
  },
  HALL:p=>{
    p.poly([[2,8],[12,2],[22,8]],'b').rect(2,8,20,2,'m').rect(2,19,20,3,'m');
    for(const x of [3,8,13,18]) p.rect(x,10,3,9,'m');
    return p.outline().rect(11,5,2,2,'W');
  },
  PLATE:p=>p.rect(5,4,14,16,'m').rect(2,6,20,3,'d').rect(2,15,20,3,'d').rect(5,4,14,16,'m')
    .outline().line(7,12,13,6,'W',2).line(9,16,16,9,'W'),
  ROOM:p=>p.rect(3,3,18,18,'m').outline().rect(9,7,9,14,'K').poly([[10,8],[16,10],[16,21],[10,20]],'b')
    .rect(13,14,2,2,'W').line(4,4,8,8,'#').line(19,4,16,7,'#'),
  GATED:p=>{
    p.rect(2,9,20,3,'B').rect(2,16,20,3,'B');
    for(const x of [3,10,17]) p.poly([[x,21],[x,6],[x+2,3],[x+4,6],[x+4,21]],'y');
    return p.outline();
  },
  ECHO:p=>bars(p,3,21,4,[18,13,8,4],['b','c','c','m']).outline(),
  'PING-PONG':p=>p.line(4,19,12,11,'n',4).disc(10,10,7,'r').disc(19,17,3,'W').outline()
    .line(6,10,10,6,'W'),
  ENSEMBLE:people,
  FLANGER:p=>{
    p.rect(2,4,20,5,'b');
    for(let x=2;x<22;x+=3) p.rect(x,8,2,12,'b');
    return p.outline().rect(4,5,16,1,'W');
  },
  PHASER:p=>p.ring(12,12,10,3,'c',0,5.6).ring(12,12,6,4,'b',3,8.4)
    .disc(12,12,2,'y').outline(),
  'TAPE ECHO':p=>reel(p,12,12,10).outline().rect(5,11,3,2,'#').rect(16,11,3,2,'#')
    .rect(11,16,2,3,'#').line(15,20,21,20,'K',2),
  SHIMMER:p=>p.poly([[10,2],[13,11],[21,14],[13,16],[10,22],[8,16],[2,14],[8,11]],'y')
    .rect(16,3,3,7,'c').rect(14,5,7,3,'c').outline().rect(9,12,3,3,'W'),
  COMPRESSOR:p=>p.rect(3,3,18,4,'m').rect(3,17,18,4,'m')
    .rect(7,7,10,10,'N').line(7,7,16,10,'r',2).line(16,10,7,13,'r',2).line(7,13,16,16,'r',2).outline(),
  TRANSIENT:p=>scope(p,[[5,15],[7,7],[10,11],[13,14],[18,15]],'Y'),
  'NOISE GATE':p=>p.rect(2,3,4,18,'G').rect(18,3,4,18,'d').rect(6,6,12,4,'m')
    .rect(6,15,12,4,'m').line(7,16,16,7,'m',3).outline().rect(14,11,4,3,'y'),
  FUZZ:p=>p.disc(12,12,10,'r').outline().disc(8,9,3,'#').disc(16,9,3,'#')
    .rect(7,7,2,2,'W').rect(16,7,2,2,'W').disc(12,16,3,'m'),
  DOUBLER:p=>scope(p,[[5,13],[8,8],[12,14],[16,8]],'A').line(7,15,10,10,'W')
    .line(10,10,14,16,'W').line(14,16,18,10,'W'),
  REVERSE:p=>scope(p,[[5,15],[10,14],[14,11],[17,7],[17,15]],'Y'),
  WIDTH:p=>p.rect(11,3,2,18,'d')
    .poly([[2,12],[8,6],[8,10],[16,10],[16,6],[22,12],[16,18],[16,14],[8,14],[8,18]],'b').outline(),
  HARMONIZER:p=>p.ell(6,18,4,3,'b').ell(17,12,4,3,'c')
    .rect(8,7,2,11,'d').rect(19,2,2,10,'d').outline(),
  VOCODER:p=>{
    p.rect(2,12,20,9,'W').line(18,12,13,5,'d',2).rect(6,3,9,4,'m').outline();
    for(const x of [6,10,14,18]) p.rect(x,12,1,9,'K');
    for(const x of [5,9,17]) p.rect(x,12,3,5,'K');
    return p;
  },
  SPRING:p=>{
    for(const x of [6,10,14,18]) p.ell(x,12,4,8,'m').ell(x,12,2,4,'K');
    return p.outline().line(3,12,6,6,'W');
  },
  ROTARY:p=>p.rect(4,9,16,12,'n').rect(10,5,4,6,'m')
    .poly([[3,2],[12,5],[21,2],[21,9],[12,6],[3,9]],'y').outline()
    .disc(12,15,5,'#').disc(12,15,3,'d').disc(12,15,1,'W'),
  WAH:p=>p.rect(2,15,20,5,'d').poly([[4,16],[12,9],[19,16]],'m')
    .poly([[2,10],[20,4],[21,8],[3,14]],'G').outline().line(4,10,18,5,'W'),
  TREMOLO:p=>scope(p,[[5,12],[7,8],[9,15],[11,12],[13,12],[15,8],[17,15],[18,12]]),
  EXCITER:p=>p.disc(12,9,7,'y').rect(8,14,8,7,'S').outline().rect(8,17,8,1,'#')
    .rect(8,19,8,1,'#').line(8,8,10,5,'W',2),
  FORMANT:p=>p.ell(12,12,10,8,'r').outline().ell(12,12,7,5,'#').rect(8,8,8,2,'W')
    .ell(12,15,4,2,'r'),
  'DE-ESSER':p=>p.rect(5,3,14,4,'m').rect(4,6,4,6,'m').rect(5,10,14,4,'m')
    .rect(16,12,4,6,'m').rect(5,17,14,4,'m').line(3,19,19,3,'r',3).outline(),
  'RING MOD':p=>p.ring(12,12,10,3,'b').line(6,6,17,17,'m',2).line(6,17,17,6,'m',2).outline(),
  SPACE:p=>{
    p.rect(2,5,20,14,'d').outline().rect(4,7,16,3,'#');
    for(const x of [4,8,12,16]) p.rect(x,12,3,5,x===12?'y':'m');
    return p;
  },
  TAPE:p=>p.rect(2,5,20,14,'m').outline().rect(4,7,16,7,'#').disc(8,10,3,'d')
    .disc(16,10,2,'W').disc(8,10,1,'W').rect(6,16,12,2,'d'),
  RESONATOR:p=>p.rect(5,2,4,12,'m').rect(15,2,4,12,'m').rect(6,12,12,4,'m')
    .rect(10,15,4,7,'d').outline().rect(6,3,1,9,'W'),
  VINYL:p=>p.disc(10,12,8,'G').rect(18,4,4,4,'S').rect(19,8,2,6,'S')
    .line(19,13,15,17,'S',2).outline().disc(10,12,4,'r').disc(10,12,1,'W').ring(10,12,6,1,'S',3.5,5),
  'LO-FI':p=>p.ring(4,20,16,5,'r',4.7,6.29).rect(2,2,6,8,'r').rect(14,15,8,6,'r')
    .outline().rect(3,3,4,1,'W'),
};

export function addTouchSizes(icons) {
  for (const [id, glyph] of Object.entries(icons)) {
    if (!id.startsWith('fx:') || glyph[24]) continue;
    glyph[24] = effects24[id.slice(3)];
  }
}
