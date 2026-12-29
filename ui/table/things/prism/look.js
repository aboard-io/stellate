// Standing triangular wedge, 36 cm across the long face.
(function () {
'use strict';
const G = S88OpticsKit;
S88TableLook('prism', {
  front:true, optical:true, ends:{out:[[20,1.2,0]]}, grips:G.grip(0,19,0,10,'SPREAD'),
  hull: () => G.corners(20,36,8),
  shapes(K) {
    const pads = [[-16,-5],[-16,5],[15,0]];
    return { ...G.mount(K,40,16), seats:K.join(...pads.map(([x,z]) => [K.box(3,1,2),K.at(x,3.4,z)])) };
  },
  draw(P,t) {
    G.foot(P); P.part('seats','cork',null,{z:G.shake(t)});
    P.in({y:19.9,z:G.shake(t)}, () => P.optic?.('prism',18,16,14,G.dial(t,0,'SPREAD')*.01));
  },
});
})();
