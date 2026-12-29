import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { courses, measure, wire } from '../../parts/string/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g, parts) {
  const [neck] = g.all('bar');
  const [finger] = g.all('hammer');
  const strings = courses(g).map(s => measure(s, parts));
  return {
    neckOf: neck.of,
    neckLen: neck.length,
    fingerOf: finger.of,
    strings
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .84, width: .14, span: .46 });
  const [stand] = g.all('frame');
  const [neck] = g.all('bar');
  const [finger] = g.all('hammer');
  const { nut, bridge, tail } = parts;
  const wires = courses(g);
  if (!stand || !neck || !finger || !nut || !bridge || !tail || !wires.length)
    throw Error('Supply stand, neck, anchors, wound strings and felt finger');

  const { block, box, lathe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, of: wood } = stand;
  const footH = .006;
  const deckY = footH + H;
  const neckZ = .012;
  const neckY = deckY + .022;

  // Solid 0 (stays on holder): walnut bench base, rubber feet, and twin wooden neck-cradle blocks.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (W / 2 - .024), 0, sz * (D / 2 - .018)], .009, footH, 'y');
  // A hollow bench with a recessed underside.
  block(wood,[0,deckY-.005,0],[W,.010,D]);
  for (const side of [-1,1])
    block(wood,[side*(W/2-.024),footH+(H-.010)/2,0],[.038,H-.010,D]);
  for (const sx of [-.15, .15])
    block(wood, [sx, deckY + .0055, neckZ], [.032, .011, .062]);
  box(wood, [0, (deckY + .011) / 2, 0], [W, deckY + .011, D]);

  // Solid 1: Guitar neck section (maple shaft, rosewood fingerboard, 12 nickel-silver frets, nut, saddle, tailpiece & tuners).
  const nL = neck.length, nW = neck.width, nH = neck.height;
  const boardY = neckY + nH / 2 + .003;
  // Maple neck core & dark rosewood fingerboard
  block(neck.of, [0, neckY, neckZ], [nL, nH, nW]);
  block('rosewood', [0, boardY, neckZ], [nL, .006, nW]);
  // Short angled headstock stub & 3 chrome tuning pegs on the left (-x)
  block(neck.of, [-nL / 2 - .022, neckY - .002, neckZ], [.044, .016, nW * 1.04]);
  for (let i = 0; i < 3; i++) {
    const pz = neckZ + (i - 1) * .016;
    shaft('chrome', [-nL / 2 - .024, neckY + .006, pz], .0032, .022, 'y');
    block('chrome', [-nL / 2 - .024, neckY - .015, pz], [.005, .010, .016]);
  }
  // Real equal-temperament fret wires (scale 648 mm, 12 frets from the bone nut)
  const scale = .648;
  const fretTopY = boardY + .0036;
  for (let f = 1; f <= 12; f++) {
    const fx = nut.x + scale * (1 - 2 ** (-f / 12));
    if (fx < bridge.x - .012)
      rod('nickelSilver', [fx, fretTopY, neckZ - nW * .47], .0012, nW * .94, 'z');
  }
  block(neck.of,[tail.x,deckY+(tail.y-tail.height/2-deckY)/2,neckZ],
    [tail.width,tail.y-tail.height/2-deckY,tail.depth]);
  // Bone nut, bone saddle, and ebony tail anchor block
  block(nut.of, [nut.x, nut.y, nut.z], [nut.width, nut.height, nut.depth]);
  block(bridge.of, [bridge.x, bridge.y, bridge.z], [bridge.width, bridge.height, bridge.depth]);
  block(tail.of, [tail.x, tail.y, tail.z], [tail.width, tail.height, tail.depth]);
  box(neck.of, [-.010, neckY + .006, neckZ], [nL + .070, nH + .048, nW + .008]);

  // Solids 2..4: Three heavy wound copper guitar strings (uses shared parts/string/part.mjs!).
  const ref = fit.data;
  const ratios = wires.map((s,i) => {
    const z=nut.z+nut.depth*.37*(1-i);
    const r=s.diameter/2;
    const line = [[-nL/2-.021,.076,neckZ+(1-i)*.016],
      [nut.x,nut.y+nut.height/2+r,z],[bridge.x,bridge.y+bridge.height/2+r,z],
      [bridge.x+bridge.width/2,bridge.y+bridge.height/2+r,z],
      [tail.x,tail.y+tail.height/2+r,tail.z+tail.depth*.37*(1-i)]];
    const ratio=wire(shop,s,line,i,ref.strings[i],null,measure(s,parts).length);
    draw.at(-1).motion = {channel:i,osc:11,move:[0,0,.018]};
    return {note:s.note,part:Object.keys(parts).find(k=>parts[k]===s),channel:i,ratio};
  });

  // Solid 5: Steel guide rail & twin brass stanchions along the rear (-z) of the bench.
  const railZ = -.046, railY = boardY + .046;
  const railX0 = -W / 2 + .024, railL = W - .048;
  for (const rx of [railX0, railX0 + railL]) {
    block('brass', [rx, deckY + (railY - deckY + .006) / 2, railZ], [.010, railY - deckY + .006, .012]);
  }
  shaft('chrome', [railX0, railY, railZ], .0055, railL, 'x');
  // Secondary anti-rotation guide rod below the main rail
  shaft('springSteel', [railX0, railY - .020, railZ], .0032, railL, 'x');
  box('brass', [0, (deckY + railY + .008) / 2, railZ], [railL + .020, railY - deckY + .016, .020]);

  // Solid 6: Sliding brass carriage on the rail + articulated arm + felt fingertip that slides across the windings!
  // Cross feed selects a course, then a single stroke seats the felt.
  const carX = -.02;
  const slideMot = {channel:3,stroke:[[0,0],[.18,1]],move:[10.5,0,0]};
  const noteMot = {channel:4,unit:true,move:[11,0,0]};
  const select = {channel:5,unit:true,move:[0,0,shop.cm(nut.depth*.37)]};
  const press = {channel:3,stroke:[[0,0],[.018,1]],move:[0,-.5,0]};
  const carChain = [noteMot,slideMot];
  const tipChain = [...carChain,select,press,{channel:6,unit:true,move:[0,.1,0]}];
  block('brassLacquered',[carX,railY-.010,railZ],[.030,.034,.018],carChain);
  const armLen = neckZ-railZ;
  block(finger.stick,[carX,railY,railZ+.009+(armLen+.014)/2],[.012,.009,armLen+.014],carChain);
  const rF=finger.radius, tipY=nut.y+nut.height/2+.005;
  shaft(finger.stick,[carX,tipY+2*rF,neckZ],.003,railY+.009-tipY-2*rF,'y',tipChain);
  lathe(finger.of,[carX,tipY,neckZ],
    [[.001,0],[rF*.85,rF*.35],[rF,rF],[rF*.92,rF*1.65],[.003,rF*2]],
    tipChain,null,'y');
  draw.at(-1).glow={channel:3,stroke:[[0,0],[.018,1],[.18,1],[.27,0]]};
  weigh(finger.of,4*Math.PI*rF**3/3);
  box('brass',[carX+.0525,railY-.015,-.008],[.25,.054,.10]);

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Fret noise, model.
  const controls = {
    pos: +hardness(finger, ref.fingerOf).toFixed(12),
    damp: +((material(ref.neckOf).loss / material(neck.of).loss) ** .15).toFixed(12),
    posY: +(neck.length / ref.neckLen).toFixed(12)
  };
  const voices = ratios.map(r => ({
    ...r,
    ratio: +r.ratio.toFixed(12),
    controls
  }));

  return fitted(fit.type, fit.model,
    { frets: [scale] },
    [[0, nut.y + .006, neckZ]],
    voices,
    (note, force) => {
      const active = voices.findLast(v => v.note <= note) || voices[0];
      const pos = Math.max(-1, Math.min(1, (note - 60) / 24)) * .5;
      const i = voices.indexOf(active);
      return [...voices.map(v => v === active ? force : 0),force,force*pos,
        force*(1-i),force*wires[i].diameter*1000];
    });
}
