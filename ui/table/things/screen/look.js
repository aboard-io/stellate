// A television as it is drawn: a walnut case on a foot, and behind its glass the picture that ui/videotape.js has for it.
(function () {
'use strict';
const RAD = Math.PI / 180;
/** the face of a tube, 1 by 1, a little rounder in the middle. Its uv is the picture's */
const keys=['SHOWS','BRIGHT','CONTRAST','COLOR','HOLD'];
const grips=t=>{
  const w=t.v('SIZE'),h=w*9/16,s=Math.min(1,w/38),a=t.v('LEAN')*RAD;
  const y=-h/2-1.45,z=Math.min(19,w*.42)/2+.5;
  return keys.map((dial,i)=>({dial,at:[(i-2)*7*s,Math.max(t.v('RISE'),h/2+5)+y*Math.cos(a)+z*Math.sin(a),z*Math.cos(a)-y*Math.sin(a)],by:[0,14,0]}));
};
function labels(){
  const ink=window.S88SynthParts.print();
  ['CHANNEL','BRIGHT','CONTRAST','COLOR','HOLD'].forEach((text,i)=>ink.word(text,(i-2)*7,-.72,.53,.04,'guide',6));
  return ink;
}
const face = K => K.sheet((u, v) => [u - 0.5, v - 0.5, 0.9 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)], 18, 12, 0.002);
S88TableLook('screen', {
  front: true, ends: {},grips,
  shapes: K => ({
    labels:labels(), knob:K.lathe([[.66,0],[.66,.5],[.58,.62],[.01,.62]],24),mark:K.box(.1,.08,.43,.02),
    foot: K.lathe([[0.001, 0.02], [9, 0], [9, 0.5], [8.4, 1], [2.6, 1.6], [1.6, 2.6], [0.001, 2.6]], 56), pole: K.lathe([[1.1, 0], [1.1, 1]], 24), case: K.box(1, 1, 1, 0.03), bezel: K.box(1, 1, 1, 0.05), lamp: K.lathe([[0.001, 0.5], [0.4, 0.3], [0.5, 0], [0.001, 0]], 20),
  }),
  face,
  draw(P, t) {
    const w = t.v('SIZE'), h = w * 9 / 16, high = Math.max(t.v('RISE'), h / 2 + 5), deep = Math.min(19, w * 0.42), s = Math.max(0.75, Math.min(2, w / 44)), tape = t.v('HEAD') ? window.S88VideoTape?.picture(t) : null;
    const film = t.slot<0 || !P.room?.gl || (t.v('HEAD')&&!tape) ? null : window.S88Host?.pictures?.()?.tv(P.room.gl,t,t.px*w,tape);
    P.part('foot', 'iron', null, { size: [s, 1, s] }); P.part('pole', 'springSteel', null, { y: 1.5, size: [s, high - 1.5, s] });
    P.in({ y: high, roll: -t.v('LEAN') * RAD }, () => {
      P.part('case', 'walnut', null, { size: [w + 4, h + 4, deep] }); P.part('bezel', 'enamel', 'black', { z: deep / 2 - 0.1, size: [w + 2.2, h + 2.2, 1] });
      const scale=Math.min(1,w/38);
      P.in({y:-h/2-1.45,z:deep/2+.42,roll:Math.PI/2},()=>{
        P.part('labels','enamel','cream',{size:scale,how:[0,0,-1]});
        keys.forEach((key,i)=>P.in({x:(i-2)*7*scale,turn:(t.at(key)-50)*.048},()=>{
          P.part('knob','enamel','black',{size:scale});
          P.part('mark','enamel','white',{how:[0,0,-1],y:.63*scale,z:-.32*scale,size:scale});
        }));
      });
      if (film) P.light(0,0,deep/2+w*.23,Math.max(24,w*1.3),[.46,.68,1],t.at('BRIGHT')*.014);
      P.picture('face', film, { z: deep / 2 + 0.45, size: [w, h, 1] });
      P.part('lamp', 'lamp', 'sound', { x: w / 2 + 1.55, y: -h / 2 - 1.4, z: deep / 2, tip: 0, roll: Math.PI / 2, glow: film?.on ? 1 : 0.05, size: Math.min(1.2, s) });
    });
  },
});
})();
