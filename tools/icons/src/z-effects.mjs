// Inserts. At 12 pixels the silhouette carries the idea. At 24 there's room for the controls.
const fx = (is, small, medium, large) => ({ is, 12:small, 16:medium, 24:large });
function screen(p,large,points) {
  if(large) p.rect(2,4,20,16,'m').outline().rect(4,6,16,12,'N');
  else p.rect(1,2,10,8,'N').outline();
  points.forEach(([x,y],i)=>{ if(i) p.line(...points[i-1],x,y,'A',large?2:1); });
  return p;
}
export const icons = {
  'fx:WIDER':fx('a pair of speakers facing outwards',
    p=>p.bits(1,2,['.bb....rr.','.bb....rr.','bbb....rrr','bbb....rrr','bbb....rrr','bbb....rrr','.bb....rr.','.bb....rr.']).outline(),
    p=>p.poly([[2,6],[4,3],[6,3],[6,13],[4,13],[2,10]],'b')
      .poly([[14,6],[12,3],[10,3],[10,13],[12,13],[14,10]],'r').outline(),
    p=>p.poly([[2,9],[8,4],[10,4],[10,20],[8,20],[2,15]],'b')
      .poly([[22,9],[16,4],[14,4],[14,20],[16,20],[22,15]],'r').outline()
      .rect(4,9,2,6,'W').rect(18,9,2,6,'W')),
  'fx:PING-PONG II':fx('two paddles trading a bounce',
    p=>p.rect(1,2,2,7,'r').rect(9,3,2,7,'b').disc(6,6,2,'W').outline(),
    p=>p.rect(2,3,3,9,'r').rect(11,4,3,9,'b').disc(8,8,2,'W').outline(),
    p=>p.rect(2,3,4,15,'r').rect(18,6,4,15,'b').disc(12,11,3,'W').outline()),
  'fx:MAIL ECHO':fx('a letter on its way back',
    p=>p.rect(1,2,10,8,'W').outline().line(1,3,5,7,'N').line(6,7,10,3,'N'),
    p=>p.rect(2,3,12,10,'W').outline().line(2,4,7,9,'N').line(8,9,13,4,'N').rect(7,8,2,2,'E'),
    p=>p.rect(2,5,20,14,'W').outline().line(2,6,11,13,'U',2).line(11,13,20,6,'U',2)
      .line(3,17,8,12,'S').line(20,17,15,12,'S').disc(12,14,2,'r')),
  'fx:SPONSOR DUCK':fx('a yellow duck with an orange bill',
    p=>p.disc(7,4,3,'y').rect(9,4,2,2,'O').rect(1,6,9,4,'y').outline().rect(7,3,1,1,'K'),
    p=>p.disc(9,5,3,'y').rect(11,5,3,2,'O').rect(2,7,10,6,'y').outline().rect(9,4,1,1,'K').rect(4,9,5,2,'J'),
    p=>p.disc(14,8,5,'y').rect(17,8,5,3,'o').ell(11,16,8,5,'y').rect(2,11,5,5,'y')
      .outline().rect(14,6,2,2,'K').ell(9,15,4,2,'J')),
  'fx:LAUGH TRACK':fx('a grinning face',
    p=>p.disc(6,6,5,'y').outline().rect(3,4,2,1,'K').rect(7,4,2,1,'K').rect(3,6,6,2,'K').rect(4,8,4,1,'E'),
    p=>p.disc(8,8,6,'y').outline().rect(4,5,2,1,'K').rect(10,5,2,1,'K').rect(4,8,8,3,'K').rect(5,8,6,1,'W').rect(6,11,4,1,'E'),
    p=>p.disc(12,12,10,'y').outline().rect(6,8,4,2,'K').rect(14,8,4,2,'K').ell(12,15,6,4,'K')
      .rect(6,12,12,2,'W').ell(12,17,3,1,'E')),
  'fx:VHS':fx('a video cassette with two spool windows',
    p=>p.rect(1,2,10,8,'d').outline().rect(2,4,2,3,'W').rect(8,4,2,3,'W').rect(5,4,2,3,'E'),
    p=>p.rect(2,3,12,10,'d').outline().rect(2,6,4,4,'W').rect(10,6,4,4,'W').rect(6,6,4,4,'E').pxs([[4,8],[11,8]],'K'),
    p=>p.rect(2,5,20,14,'d').outline().rect(3,6,18,1,'S').disc(6,12,3,'W').disc(18,12,3,'W')
      .disc(6,12,1,'K').disc(18,12,1,'K').rect(9,9,6,6,'E').rect(9,10,6,2,'W')),
  'fx:AUTO-TALENT':fx('a tuning needle pointing to the centre mark',
    p=>p.rect(1,2,10,8,'W').outline().rect(5,2,2,2,'L').line(5,8,6,4,'K').rect(4,8,3,2,'K'),
    p=>p.rect(2,3,12,10,'W').outline().rect(6,3,4,3,'L').rect(2,5,2,2,'E').rect(12,5,2,2,'E').rect(7,5,1,6,'K').rect(6,10,3,2,'K'),
    p=>p.rect(2,4,20,16,'m').outline().rect(4,6,16,11,'W').rect(10,6,4,4,'L')
      .rect(4,8,3,2,'E').rect(17,8,3,2,'E').line(11,15,11,8,'K',2).disc(12,16,3,'K')),
  'fx:SHOEBOX':fx('a small box with a wide lid',
    p=>p.rect(2,4,8,6,'o').rect(1,2,10,3,'y').outline().rect(5,6,2,2,'K'),
    p=>p.rect(3,6,10,7,'o').rect(2,3,12,4,'y').outline().rect(3,7,10,1,'K').rect(6,9,4,2,'W'),
    p=>p.rect(4,7,16,12,'o').rect(2,5,20,5,'y').outline().rect(4,10,16,1,'K').rect(9,13,6,3,'W')),
  'fx:USER':fx('a programmable chip with a prompt',
    p=>p.rect(1,2,10,8,'d').outline().line(3,3,5,5,'A').line(5,5,3,7,'A').rect(6,7,3,1,'A'),
    p=>p.rect(4,2,2,12,'m').rect(10,2,2,12,'m').rect(2,4,12,8,'d').outline().line(4,6,6,8,'A').line(6,8,4,10,'A').rect(8,10,4,1,'A'),
    p=>{
      for(let x=5;x<21;x+=6) p.rect(x,2,2,20,'m');
      return p.rect(2,5,20,14,'d').outline().line(5,8,8,11,'A',2).line(8,11,5,14,'A',2).rect(12,14,6,2,'A');
    }),
  'fx:MULTIMODE':fx('two crossing filter curves',
    p=>screen(p,false,[[2,3],[5,3],[9,8]]).line(2,8,7,3,'J').line(7,3,9,3,'J'),
    p=>p.rect(2,3,12,10,'N').outline().line(3,5,6,5,'A').line(6,5,12,11,'A').line(3,11,9,5,'J').line(9,5,12,5,'J'),
    p=>screen(p,true,[[5,8],[10,8],[17,15]]).line(5,15,12,8,'J',2).line(12,8,17,8,'J',2)),
  'fx:CONVOLVER':fx('a sharp impulse and its fading tail',
    p=>screen(p,false,[[2,8],[3,3],[4,8],[6,5],[7,8],[9,7]]),
    p=>p.rect(2,3,12,10,'N').outline().line(3,11,4,4,'A').line(4,4,5,11,'A').line(5,11,7,7,'A').line(7,7,9,11,'A').line(9,11,11,9,'A').line(11,9,12,11,'A'),
    p=>screen(p,true,[[5,15],[6,7],[8,15],[10,10],[12,15],[14,13],[18,15]])),
  'fx:FIR ECHO':fx('eight taps at different levels',
    p=>{ p.rect(1,2,10,8,'N').outline(); [6,3,4,2,5,3,2,1].forEach((h,i)=>p.rect(2+i,9-h,1,h,i%2?'J':'A')); return p; },
    p=>{ p.rect(2,3,12,10,'N').outline(); [8,4,5,2,7,4,3,1].forEach((h,i)=>p.rect(4+i,12-h,1,h,i%2?'J':'A')); return p; },
    p=>{ p.rect(2,4,20,16,'N').outline(); [12,6,8,4,10,6,4,2].forEach((h,i)=>p.rect(4+2*i,18-h,2,h,i%2?'J':'A')); return p; }),
  'fx:BBD':fx('a bucket brigade passing the signal along',
    p=>p.rect(1,2,4,7,'S').rect(6,3,5,7,'S').outline().rect(1,5,4,3,'U').rect(6,7,5,2,'U'),
    p=>p.rect(2,3,6,10,'S').rect(9,3,5,10,'S').outline().rect(3,4,3,2,'N').rect(10,4,3,2,'N').rect(3,6,3,6,'U').rect(10,9,3,3,'U'),
    p=>{ for(const x of [2,9,16]) p.rect(x,5,6,14,'S').rect(x,6,6,3,'N').rect(x,9,6,8-(x-2)/7*3,'b'); return p.outline(); }),
  'fx:HALL 16':fx('twin towers and a vaulted door',
    p=>p.rect(1,1,3,10,'m').rect(8,1,3,10,'m').rect(4,4,4,7,'m').outline().rect(5,7,2,4,'N'),
    p=>p.rect(2,2,4,12,'m').rect(10,2,4,12,'m').rect(6,6,4,8,'m').outline().rect(6,9,4,5,'N').rect(3,4,2,3,'J').rect(11,4,2,3,'J'),
    p=>p.rect(2,3,5,18,'m').rect(17,3,5,18,'m').rect(7,8,10,13,'m').outline()
      .disc(12,14,3,'N').rect(9,14,6,7,'N').rect(3,6,3,4,'J').rect(18,6,3,4,'J')),
  'fx:TANK':fx('two feedback loops joined in a figure eight',
    p=>p.disc(4,6,3,'b').disc(8,6,3,'b').outline().rect(3,5,2,2,'W').rect(7,5,2,2,'W'),
    p=>p.disc(5.5,8,3.5,'b').disc(10.5,8,3.5,'c').outline().rect(4,7,2,2,'N').rect(10,7,2,2,'N'),
    p=>p.disc(7,12,5,'b').rect(9,9,6,6,'b').disc(17,12,5,'c').outline().disc(7,12,2,'N').disc(17,12,2,'N')),
  'fx:CLOUD':fx('a billowing cloud',
    p=>p.disc(6,5,3,'W').rect(1,5,10,4,'W').outline().rect(2,8,8,1,'A'),
    p=>p.disc(8,7,4,'W').disc(5,10,3,'W').disc(11,10,3,'W').rect(5,10,6,3,'W').outline().rect(5,11,6,1,'A'),
    p=>p.disc(12,10,6,'W').disc(7,14,5,'W').disc(17,14,5,'W').rect(7,13,10,6,'W').outline().rect(6,16,12,2,'A')),
  'fx:MULTIBAND':fx('three separate level controls',
    p=>{ for(const x of [2,5,8]) p.rect(x,1,2,10,'d').rect(x-1,x===5?3:7,4,2,x===5?'J':'A'); return p.outline(); },
    p=>{ for(const x of [3,7,11]) p.rect(x,2,3,12,'d').rect(x-1,x===7?4:x===3?9:8,4,3,x===7?'J':'A'); return p.outline(); },
    p=>{ for(const x of [4,11,18]) p.rect(x,3,2,18,'d').rect(x-2,x===11?5:x===4?14:10,6,5,x===11?'y':'b'); return p.outline(); }),
  'fx:LIMITER':fx('peaks held under a ceiling',
    p=>screen(p,false,[[2,8],[4,5],[6,8],[8,5],[9,8]]).rect(1,3,10,1,'E'),
    p=>p.rect(2,3,12,10,'N').outline().rect(3,5,10,1,'E').line(3,11,5,7,'A').line(5,7,8,11,'A').line(8,11,10,7,'A').line(10,7,12,11,'A'),
    p=>screen(p,true,[[5,15],[8,10],[10,10],[12,15],[15,10],[17,10],[18,15]]).rect(4,7,16,2,'E')),
  'fx:FREQ SHIFT':fx('a spectrum moving to the right',
    p=>p.rect(1,2,10,8,'N').outline().rect(2,6,2,3,'A').rect(5,5,2,4,'A').rect(7,3,3,1,'J').rect(9,4,1,2,'J'),
    p=>p.rect(2,3,12,10,'N').outline().rect(3,8,2,4,'A').rect(6,7,2,5,'A').rect(9,10,2,2,'A').rect(8,6,5,1,'J').line(10,4,12,6,'J').line(12,6,10,8,'J'),
    p=>p.rect(2,4,20,16,'N').outline().rect(4,12,3,6,'A').rect(8,10,3,8,'A').rect(12,14,3,4,'A')
      .rect(12,8,7,2,'J').poly([[16,5],[21,9],[16,13]],'J')),
  'fx:DIODE CLIP':fx('a diode with a striped cathode',
    p=>p.rect(1,5,10,2,'m').rect(3,3,6,6,'E').outline().rect(7,3,1,6,'W'),
    p=>p.rect(2,7,12,2,'m').rect(4,4,8,8,'r').outline().rect(8,4,2,8,'W'),
    p=>p.rect(2,10,20,4,'m').rect(5,6,14,12,'r').outline().rect(14,6,3,12,'W').rect(6,8,6,2,'J')),
  'fx:GRANULAR':fx('a strip of sound breaking into grains',
    p=>p.rect(2,2,2,8,'b').rect(7,2,3,2,'A').rect(7,7,3,3,'J').outline(),
    p=>p.rect(2,3,3,10,'b').rect(9,3,4,3,'A').rect(9,10,4,3,'J').outline(),
    p=>p.rect(3,3,4,18,'b').disc(12,7,2,'A').disc(18,12,2,'y').disc(12,17,2,'J').outline()),
  'fx:AMP':fx('a guitar amplifier: its knobs over its speaker',
    p=>p.rect(1,3,10,7,'m').outline().rect(3,4,2,2,'J').rect(7,4,2,2,'J').rect(3,7,6,2,'b'),
    p=>p.rect(2,3,12,10,'m').outline().rect(4,5,2,2,'J').rect(8,5,2,2,'J').rect(4,8,8,4,'b'),
    p=>p.rect(3,4,18,15,'m').outline().rect(6,6,2,2,'J').rect(11,6,2,2,'J').rect(16,6,2,2,'J').disc(12,13,4,'b')),
};
