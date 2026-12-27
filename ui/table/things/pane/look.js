// A free edge on three sides, bedded on cork between two clamping plates.
(function () {
'use strict';
const G = S88OpticsKit;
S88TableLook('pane', {
  front: true, optical: true, ends: { out: [[23,1.2,0]] }, grips: G.grip(0,21,0,11,'COLOUR'),
  hull: () => G.corners(23,39,6),
  shapes(K) {
    const { join, box, at } = K;
    return { ...G.mount(K,46,12),
      clips: join(...[-1,1].flatMap(i => [-1,1].map(j => [box(5,4.6,.48,.12),at(i*16,5.22,j*1.25)]))),
      cork: box(5,4.2,1,.05) };
  },
  draw(P,t) {
    G.foot(P); P.part('clips','brass');
    const depth = G.dial(t,1,'THICK');
    for (const x of [-16,16]) for (const j of [-1,1])
      P.part('cork','cork',null,{x,y:5.1,z:j*(.515+depth/4),size:[1,1,1.04-depth/2]});
    P.in({y:21}, () => P.optic?.('pane',22,18,depth,G.dial(t,0,'COLOUR')));
  },
});
})();
