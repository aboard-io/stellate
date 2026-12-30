(function () {
'use strict';
const G = S88OpticsKit;
S88TableLook('lens', {
  front: true, optical: true, ends: { out: [[13,1.2,0]] }, grips: G.grip(0,22,0,11,'POWER'),
  hull: () => G.corners(17.5,40,7),
  shapes(K) {
    const hoop = pts => K.join([K.lathe(pts,128),K.roll(Math.PI/2)]);
    return { ...G.mount(K,26,14), foot:K.lathe([[5,2.95],[5,3.5],[3,4],[2,5.7],[.01,5.7]]),
      barrel:hoop([[15,-2],[16.9,-2],[17.4,-1.6],[17.4,1.6],[16.9,2],[15,2],[15,-2]]),
      rim:hoop([[15.1,1.8],[15.8,1.8],[15.8,2.3],[15.5,2.5],[15.2,2.5],[15.1,2.2],[15.1,1.8]]),
      grip:hoop([[16.3,2],[16.8,2],[16.8,2.08],[16.3,2.08]]) };
  },
  draw(P,t) {
    G.foot(P); P.part('foot','brass'); P.in({y:22,z:G.shake(t)}, () => {
      P.part('barrel','brassTarnished'); P.part('grip','enamel','blue');
      for (const roll of [0,Math.PI]) P.part('rim','brassLacquered',null,{roll});
      P.optic?.('lens',15.1,15.1,1.2,G.dial(t,0,'POWER'));
    });
  },
});
})();
