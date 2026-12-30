// A silvered plate on trunnions. Both faces reflect.
(function () {
'use strict';
const G = S88OpticsKit;
S88TableLook('mirror', {
  front: true, optical: true, ends: { out: [[23,1.2,0]] }, grips: G.grip(0,21,0,11,'TILT'),
  hull: () => G.corners(23,39,6),
  shapes(K) {
    const { join, box, at, lathe, mul, tip } = K;
    const edge = [], post = [], screw = [];
    for (const i of [-1,1]) {
      edge.push([box(39,1.2,1.5),at(0,i*16.9,0)],[box(1.1,35,1.5),at(i*19.95,0,0)]);
      post.push([lathe([[1,2.95],[1,4],[.6,4.4],[.5,19],[.85,20],[.85,21.8],[.01,22.1]],24),at(i*21.25,0,0)]);
      screw.push([lathe([[.36,19.9],[.36,21.85],[1,21.9],[1,22.7],[.8,22.85],[.01,22.85]],24),mul(at(0,21,0),tip(-i*Math.PI/2))]);
    }
    return { ...G.mount(K,46,12), edge:join(...edge), post:join(...post), screw:join(...screw) };
  },
  draw(P,t) {
    G.foot(P); P.part('post','springSteel'); P.part('screw','enamel','blue');
    P.in({y:21,z:G.shake(t),roll:-G.dial(t,0,'TILT')*Math.PI/180}, () => {
      P.part('edge','brassLacquered'); P.optic?.('mirror',19.5,16.4,.9);
    });
  },
});
})();
