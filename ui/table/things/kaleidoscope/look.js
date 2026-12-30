// The eyepiece stays put as the tube telescopes towards the subject. Its front lip is the optical aperture.
(function () {
'use strict';
const G = S88OpticsKit, pitch = -.306;
const tubes = new Map();
S88TableLook('kaleidoscope', {
  /** a chip in the cell, where the engine has it: across the tube, up it, and turned so far */
  body(P,b) {
    const o = tubes.get(P.own.id); if (b.form!=='chip' || !o || !P.optic) return;
    const m = o.model, M = P.M, on = (k,x,y,z) => m[4*k]*x+m[4*k+1]*y+m[4*k+2]*z, d = [M[12]-m[12],M[13]-m[13],M[14]-m[14]];
    o.chips.push([on(0,...d),on(1,...d),Math.atan2(on(1,M[0],M[1],M[2]),on(0,M[0],M[1],M[2]))]);
  },
  front:true, optical:true, ends:{out:[[3,1,0]],wheel:[0,13,0,1.6]}, grips:G.grip(0,27,14,6,'TURN'),
  shapes(K) {
    const { lathe, join, roll, at, mul, tip, box } = K, side = roll(Math.PI/2);
    const round = p => join([lathe(p,112),side]);
    const band = (r,z,w) => round([[r-.48,z],[r-.14,z],[r,z+.14],[r,z+w-.14],[r-.14,z+w],[r-.48,z+w],[r-.48,z]]);
    return { ...G.wheel(K,36),
      sleeve:round([[7.55,-1],[8,-1],[8,0],[7.55,0],[7.55,-1]]),
      barrel:round([[8,-15],[8.7,-15],[8.7,-.65],[8,-.65],[8,-15]]),
      brass:join([band(9.15,-15,1.32)],[band(8.92,-12,.45)],[band(8.92,-4.3,.42)],[band(9.1,-2.8,1.9)],
        [round([[7.32,-1.6],[8.6,-1.6],[8.6,-.18],[8.39,.05],[7.36,.05],[7.32,-.1],[7.32,-1.6]])]),
      bezel:round([[6.95,-.6],[7.35,-.6],[7.35,.08],[7.27,.16],[7.04,.16],[6.95,.06],[6.95,-.6]]),
      cell:join([band(8.4,-.52,2.6)],[band(8.18,2.42,.42)]),
      scale:join(...Array.from({length:72},(_,i) => [box(i%6 ? .21 : .61,.046,.028,.01),mul(tip(i*K.TAU/72),at(i%6 ? 8.2 : 8,0,.056))])),
      line:round([[7.47,.05],[7.5,.08],[7.6,.08],[7.63,.05]]),
      flutes:join(...Array.from({length:72},(_,i) => [box(.24,.24,i%6 ? 1.08 : 1.62,.055),mul(tip(i*K.TAU/72),at(9,0,-1.84))])),
      support:join([box(4,3,3),at(0,15.3,0)],[band(9.3,-15.7,1.2),mul(at(0,27,14),roll(pitch))]),
    };
  },
  draw(P,t) {
    G.train(P,t); P.part('support','springSteel');
    const turn = G.drive(t)*.25 + G.dial(t,0,'TURN')*Math.PI/180, length = G.dial(t,4,'LENGTH');
    P.in({y:27,z:14+G.shake(t),roll:pitch}, () => {
      P.in({tip:turn}, () => {
        P.part('sleeve','brassTarnished',null,{size:[1,1,length]});
        P.part('barrel','enamel',[.024,.049,.048]); P.part('brass','brassLacquered');
        P.part('scale','enamel',[.015,.026,.029]); P.part('line','brass');
        P.part('bezel','springSteel'); P.part('flutes','enamel','blue');
        P.part('cell','brassLacquered',null,{z:-length});
      });
      const o = P.optic?.('kaleidoscope',7,7,length,turn,G.dial(t,1,'MIRRORS'),G.dial(t,2,'SLIP')*.01,G.dial(t,3,'BITS'));
      if (o) { o.chips = []; tubes.set(P.own.id,o); }
    });
  },
});
})();
