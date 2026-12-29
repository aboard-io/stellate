import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export const optional = ['length'];

export function reference(g) {
  const [chassis] = g.all('frame');
  const [coil] = g.all('keyboardpickup');
  const [left, right] = g.all('bell');
  const [clapper] = g.all('mallet');
  return {
    bellOf: left.of,
    leftRim: left.rim,
    rightRim: right.rim,
    clapperOf: clapper.of,
    chassisOf: chassis.of,
    coilRadius: coil.radius
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .78, width: .16, span: .20 });
  const [chassis] = g.all('frame');
  const [coil] = g.all('keyboardpickup');
  const [left, right] = g.all('bell');
  const [clapper] = g.all('mallet');
  const [handset] = g.all('bar');
  const [cord] = g.all('tube');
  if (!chassis || !coil || !left || !right || !clapper || !handset || !cord)
    throw Error('Supply chassis, coil, two bells, clapper, handset and cord');

  const { add, block, box, lathe, rod, shaft, weigh, draw, cm } = shop;
  const { width: W, height: H, depth: D, wall, of: bodyMat } = chassis;
  const footH = .008;
  const baseY = footH;

  // Pressed steel chassis, stepped case and a vertical number wheel.
  const baseTop = baseY + .042, cradleY = baseY + H;
  const liftMot = { dial:'HANDSET', factor:1, move:[0,14,0] };
  for (const sx of [-1,1]) for (const sz of [-1,1])
    shaft('rubber',[sx*(W/2-.020),0,sz*(D/2-.018)],.010,footH,'y');
  block('castIron',[0,baseY+.001,0],[W-.008,.002,D-.008]);
  add(bodyMat,[0,baseY+.022,0],{size:point([W,.04,D])});
  add(bodyMat,[0,(baseTop+cradleY)/2,-.006],{size:point([W*.82,cradleY-baseTop,.112])});
  weigh(bodyMat,2*(W+D)*H*wall+W*D*wall);
  const dialY = baseTop+.033;
  rod('ivorySubstitute',[0,dialY,.050],.033,.006,'z');
  rod('chrome',[0,dialY,.056],.029,.003,'z');
  for (let i=0;i<10;i++) {
    const a=-.35+i*.51;
    rod('blackLacquer',[Math.cos(a)*.022,dialY+Math.sin(a)*.022,.059],.0042,.002,'z');
  }
  rod('ivorySubstitute',[0,dialY,.059],.014,.001,'z');
  block('chrome',[.021,dialY-.016,.062],[.012,.005,.006]);
  weigh('iron',.000060);
  box(bodyMat,[0,(dialY+.033)/2,0],[W,dialY+.033,D]);

  // Leave the ringer exposed on the rear shelf. Its rim is the
  // striking surface. Set the two throws from the actual rim radii.
  const bellZ = -D/2-.025, pivotY = baseY+.022;
  const bellY = pivotY + clapper.length - .002;
  const gap = clapper.radius+.004;
  block('iron',[0,baseY+.003,bellZ],[.150,.002,.050]);
  for (const sx of [-.016,.016])
    shaft(coil.of,[sx,baseY+.004,bellZ],coil.radius,coil.length*.68,'y');
  shaft('iron',[0,baseY+.004,bellZ],.003,.018,'y');
  for (const [side,b] of [[-1,left],[1,right]]) {
    const R=b.rim, x=side*(R+gap), h=R*.72;
    const rings=[[R,0],[R*.98,h*.35],[R*.84,h*.68],[R*.52,h*.92],
      [.005,h],[.005,h-.002],[R*.82,h*.64],[R-.002,0],[R,0]];
    lathe(b.finish,[x,bellY,bellZ],rings,null,null,'y');
    draw.at(-1).glow={channel:0,osc:19.94,wave:'pulse',phase:side<0?0:Math.PI,period:6,on:2};
    shaft('iron',[x,baseY+.004,bellZ],.0035,bellY+h-baseY-.004,'y');
    rod('brass',[x,bellY+h,bellZ],.005,.005,'y');
    weigh(b.of,2*Math.PI*R*h*.0022);
  }
  const cr=clapper.radius;
  const clapMot={channel:0,osc:19.94,full:true,period:6,on:2,pivot:point([0,pivotY,bellZ]),
    // The turned head meets the rim just below its widest section.
    tip:Math.asin((gap-cr+.000128)/clapper.length)};
  shaft(clapper.stick,[0,pivotY,bellZ],.0018,clapper.length-cr,'y',clapMot);
  lathe(clapper.of,[0,pivotY+clapper.length-cr,bellZ],
    [[.001,0],[cr*.8,cr*.3],[cr,cr],[cr*.8,cr*1.7],[.001,2*cr]],clapMot,null,'y');
  weigh(clapper.of,4*Math.PI*cr**3/3);
  box('brass',[0,.055,bellZ+.006],[.152,.098,.080]);

  const forkX=handset.length*.20, forkZ=0;
  for (const side of [-1,1]) {
    block('chrome',[side*forkX,cradleY+.008,0],[.012,.016,.036]);
    for (const z of [-.016,.016])
      block('chrome',[side*forkX,cradleY+.024,z],[.010,.016,.004]);
    shaft('chrome',[side*forkX,cradleY+.016,0],.004,.006,'y',
      {dial:'HANDSET',factor:1,scale:[0,1,0]});
  }
  box('chrome',[0,cradleY+.016,0],[.108,.032,.036]);

  // Solid 3: Draggable handset (ONLY blue part on the telephone! Drag up to lift off the hook).
  const handY = cradleY + .026744;
  const handZ = forkZ;
  const handL = handset.length;
  const handMot = liftMot;
  // Curved handset handle bar spanning between earpiece (-x) and mouthpiece (+x)
  const gripCurve = [
    [-handL * .38, handY - .006, handZ],
    [-handL * .20, handY + .008, handZ],
    [0, handY + .012, handZ],
    [handL * .20, handY + .008, handZ],
    [handL * .38, handY - .006, handZ]
  ];
  add(handset.of, [0, 0, 0], { line: gripCurve.map(point), radius: cm(handset.height * .46) }, handMot, 'blue');
  weigh(handset.of, Math.PI * (handset.height * .46) ** 2 * handL * .85);
  // Earpiece (-x) and mouthpiece (+x) acoustic cups (axis='y', facing slightly down)
  for (const sx of [-1, 1]) {
    const cx = sx * (handL * .43);
    const cupR = sx < 0 ? .026 : .028;
    lathe(handset.of, [cx, handY - .022, handZ], [
      [.001, 0], [cupR, 0], [cupR, .007], [cupR * .72, .022], [.011, .030], [.002, .030]
    ], handMot, 'blue', 'y');
    weigh(handset.of, Math.PI * cupR * cupR * .018);
  }
  box(handset.of, [0, handY + .071, handZ], [handL + .028, .192, .058]);

  // A straight extensible lead runs from the side jack to the ear cup.
  const jackX = -handL*.43, jackY=baseY+.022;
  shaft(cord.of,[jackX,jackY,0],.004,-W/2-jackX,'x');
  const run=handY-.022-jackY;
  shaft(cord.of,[jackX,jackY,0],cord.bore/2+cord.wall,run,'y',
    {dial:'HANDSET',factor:1,scale:[0,.14/run,0]});
  box(cord.of,[jackX,jackY+(run+.14)/2,0],[.016,run+.15,.010]);

  const handles = [{
    dial: 'HANDSET',
    at: point([0, handY + .012, handZ]),
    by: [0, 14, 0],
    motion: handMot
  }];

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Telephone, model.
  const ref = fit.data;
  const ratio = +(speed(left.of, ref.bellOf) * (ref.leftRim / left.rim)).toFixed(12);
  const controls = {
    pos: +hardness(clapper, ref.clapperOf).toFixed(12),
    damp: +((material(ref.bellOf).loss / material(left.of).loss) ** .15).toFixed(12),
    snap: +((material(ref.chassisOf).loss / material(chassis.of).loss) ** .12).toFixed(12),
    dens: +(ref.coilRadius / coil.radius).toFixed(12)
  };

  return {
    ...fitted(fit.type, fit.model,
      { bells: [left.rim, right.rim] },
      [[0, bellY + .020, bellZ]],
      [{ note: 0, part: 'left', channel: 0, ratio, controls }],
      (_, force) => [force]),
    handles
  };
}
