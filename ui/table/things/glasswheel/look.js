// Six pieces in a brass wheel on a tall standard, driven from below by a pair of bevel gears.
(function () {
'use strict';
const G = S88OpticsKit;
S88TableLook('glasswheel', {
  accessories: ['socket', 'stem', 'gear', 'nut', 'upright'],
  front:true, optical:true, ends:{out:[[3,1,0]],wheel:[0,13,0,1.6]}, grips:G.grip(0,128,0,12,'TURN'),
  shapes(K) {
    const { join, lathe, box, at, mul, tip, roll } = K, side = roll(Math.PI/2);
    const radial = (n,r,z,part) => Array.from({length:n},(_,i) => [part,mul(tip(K.TAU*i/n),at(r,0,z))]);
    return { ...G.wheel(K,44),
      upright:join([lathe([[.8,15],[1.6,16],[1.6,18],[1.1,19],[.85,114],[1.2,115],[1.2,124.5]]),at(0,0,-4)],
        [K.tube([[0,15,0],[0,15.3,-.5],[0,16,-3.9]],.76,16)]),
      rim:join([lathe([[21,-1.15],[22.3,-1.15],[22.65,-.8],[22.65,.8],[22.3,1.15],[21,1.15],[21,-1.15]],144),side],
        [lathe([[.001,-2],[2,-2],[2.6,-1.4],[2.6,1.4],[2,2],[.001,2]]),side],
        ...radial(6,11.7,0,box(19,.42,2.1,.08))),
      rivets:join(...radial(6,21.7,1.13,join([lathe([[.28,0],[.28,.16],[.01,.28]],16),side]))),
      edge:join([lathe([[20.8,1.1],[21.4,1.1],[21.4,1.25],[20.8,1.25],[20.8,1.1]],144),side]),
      wheel:K.gear(5,2.86,-.36,.36), axle:lathe([[.65,-5.1],[.65,2.6],[.5,2.75],[.001,2.75]],24) };
  },
  draw(P,t) {
    G.train(P,t); P.part('upright','brassTarnished');
    const tip = G.drive(t)+G.dial(t,0,'TURN')*Math.PI/180;
    P.part('wheel','brass',null,{y:125.1,z:-4,turn:tip});
    P.in({y:128,tip,z:G.shake(t)}, () => {
      P.part('wheel','brass',null,{z:-1.15,roll:Math.PI/2});
      P.part('axle','springSteel',null,{roll:Math.PI/2});
      P.part('rim','brassLacquered'); P.part('rivets','springSteel'); P.part('edge','enamel','blue');
      P.optic?.('glasswheel',21,21,G.dial(t,1,'THICK'),G.runs(t,6));
    });
  },
});
})();
