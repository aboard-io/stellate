// A free edge on three sides, bedded on cork between two clamping plates.
(function () {
'use strict';
const G = S88OpticsKit;
const colours = new Map();
/** the shards it still has as one glass, about the middle of them */
function glass(P,parts) {
  const all = S88Tabletop.kind('pane').bodies[0].slice(1).filter((_,i) => parts>>i&1).map(q => q.slice(7));
  if (!all.length) return;
  const X = all.flatMap(q => [q[0],q[2],q[4]]), Y = all.flatMap(q => [q[1],q[3],q[5]]), l = Math.min(...X), r = Math.max(...X), b = Math.min(...Y), t = Math.max(...Y), x = (l+r)/2, y = (b+t)/2;
  const [colour,depth] = colours.get(P.own.id) || [0,1.06];
  P.in({x,y}, () => { const o = P.optic?.('pane',(r-l)/2,(t-b)/2,depth,colour); if (o) o.cells = S88RoomOptics.cells(all.map(q => q.map((v,i) => v-(i&1 ? y : x)))); });
}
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
    G.foot(P); P.part('clips','brass',null,{z:G.shake(t)});
    const depth = G.dial(t,1,'THICK');
    const whole = 0xffffff, left = t.told[2] ? t.told[3+t.told[2]] ?? whole : whole;
    for (const x of [-16,16]) for (const j of [-1,1])
      P.part('cork','cork',null,{x,y:5.1,z:j*(.515+depth/4),size:[1,1,1.04-depth/2]});
    if (P.own) colours.set(P.own.id, [G.dial(t,0,'COLOUR'),depth]);
    if (left === whole) P.in({y:21,z:G.shake(t)}, () => P.optic?.('pane',22,18,depth,G.dial(t,0,'COLOUR')));
    else if (left) glass(P,left);
  },
  // what broke off it, where the engine has it
  piece: (P,b) => glass(P,b.parts),
});
})();
