import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { shell } from '../../parts/tube/part.mjs';

export const optional = ['length'];

export function reference(g, parts) {
  const { tether, fuselage, rotor, tailrotor } = parts;
  return {
    rotorOf: rotor.of,
    rotorLen: rotor.length,
    tailLen: tailrotor.length,
    tetherLen: tether.length,
    fuselageOf: fuselage.of
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('peg', { height: .86, seat: [0, 0, 0] });
  const { hub, tether, fuselage, boom, rotor, tailrotor } = parts;
  if (!hub || !tether || !fuselage || !boom || !rotor || !tailrotor)
    throw Error('Supply hub, tether, fuselage, boom, rotor and tailrotor');

  const { add, block, box, lathe, rod, shaft, weigh, draw, cm } = shop;
  const orbitR = tether.length; // 0.29 m -> rotor tip clears center post by 8 cm
  const swivY = fuselage.radius + .022 + .0032 + .012;
  const heliX = orbitR, heliY = swivY, heliZ = 0;

  // Orbit around center tether post at [0, swivY, 0], lifting gently when flying.
  const orbitMot = {
    channel: 0, osc: .11142, feedback: 5, wave: 'spin',
    pivot: point([0, swivY, 0]),
    turn: 2 * Math.PI
  };
  const liftMot = {
    channel: 0, feedback: 7, pivot: point([.022,swivY,0]), tip: .12
  };
  // Helicopter pitches nose-down (+z forward) and banks outward as it flies circles.
  const tiltMot = {
    channel: 0, feedback: 7,
    pivot: point([heliX, heliY, heliZ]),
    roll: .16,
    tip: .02
  };
  const heliFrame = [orbitMot, liftMot, tiltMot];

  // A thin perimeter ring marks the flight circle. Two transverse
  // rails support the skids when the arm is level.
  const radius = orbitR + Math.hypot(rotor.length/2,rotor.width/2) + .003;
  const inner = radius-.005;
  lathe('aluminium',[0,0,0],[[inner,0],[radius,0],[radius,.006],[inner,.006],[inner,0]],null,null,'y');
  weigh('aluminium',shell(2*inner,.005,.006));
  for (const z of [-.05,.05]) {
    const span = Math.sqrt(inner**2-z*z);
    block('aluminium',[0,.003,z],[2*span,.006,.012]);
    const r=orbitR+Math.sign(z)*.032;
    lathe('rubber',[0,.006,0],[[r-.006,0],[r+.008,0],[r+.008,.006],[r-.006,.006],[r-.006,0]],null,null,'y');
    weigh('rubber',shell(2*(r-.006),.014,.006));
  }
  block('aluminium',[0,.003,0],[.036,.006,.088]);
  box('aluminium',[0,.006,0],[2*radius,.012,2*radius]);
  lathe('brass',[0,.006,0],[[.018,0],[.016,.010],[.012,swivY-.012]],null,null,'y');
  weigh('brass',.000028);
  box('brass',[0,swivY/2,0],[.036,swivY,.036]);

  // The tether pivots at the edge of the swivel.
  rod('brassLacquered', [0, swivY - .006, 0], .022, .012, 'y', orbitMot);
  // Small opposite brass balance stub so the tether swivel turns smoothly
  rod('springSteel', [-.081, swivY, 0], .0025, .059, 'x', orbitMot);
  lathe('brass', [-.105, swivY, 0], [[.004, 0], [.015, .006], [.015, .018], [.004, .024]], orbitMot, null, 'x');
  weigh('brass', .000038);
  // Taut nylon tether cord from swivel collar to helicopter fuselage bridle
  const cordPts = [[.022, swivY, 0], [heliX - fuselage.radius + .001, heliY, heliZ]];
  add(tether.of, [0, 0, 0], { line: cordPts.map(point), radius: cm(tether.diameter / 2) }, [orbitMot, liftMot]);
  weigh(tether.of, Math.PI * (tether.diameter / 2) ** 2 * orbitR);
  box('brass',[0,swivY+.008,0],[2*orbitR,.052,2*orbitR]);

  // Solid 2: Model helicopter fuselage (nose along +z), glass canopy, skids, and turbine exhaust.
  const fR = fuselage.radius, fL = fuselage.length;
  const paint = [0.06, 0.16, 0.08]; // dark forest-green enamel fuselage (not draggable blue)
  // Turned fuselage body along z (rear -z to nose +z)
  lathe(fuselage.of, [heliX, heliY, -fL * .42], [
    [.008, 0], [fR * .72, fL * .14], [fR, fL * .38], [fR * .96, fL * .68],
    [fR * .72, fL * .88], [fR * .34, fL * .97], [.004, fL]
  ], heliFrame, paint, 'z');
  // Clear glass cockpit bubble forward & upper
  lathe('glass', [heliX, heliY + .016, fL * .14], [
    [.003, 0], [fR * .76, .014], [fR * .82, .042], [fR * .62, .072], [.004, .088]
  ], heliFrame, null, 'z');
  // Turbine cowling and brass exhaust nozzle on upper aft deck (orange glow when running!)
  rod('iron', [heliX, heliY + fR * .76, -fL * .24], .014, .054, 'z', heliFrame);
  rod('brass', [heliX, heliY + fR * .76, -fL * .32], .009, .016, 'z', heliFrame);
  add('brass', [heliX, heliY + fR * .76, -fL * .33], { size: point([.012, .012, .005]) }, heliFrame, [0.96, 0.44, 0.08]);
  draw.at(-1).glow = { channel: 0, osc: 12, wave: 'pulse' };
  // Landing skids under the fuselage
  const skidY = heliY - fR - .022;
  for (const sx of [-1, 1]) {
    const x = heliX + sx * .032;
    rod('iron', [x, skidY, -fL * .36], .0032, fL * .86, 'z', heliFrame);
    for (const sz of [-.045, .045])
      shop.pipe({of:'iron',finish:'iron',bore:.003,wall:.0009},
        [[x,skidY+.003,sz],[heliX+sx*.018,heliY-.024,sz]],.042,heliFrame);
  }
  weigh(fuselage.of, 2 * Math.PI * fR * fL * fuselage.wall * 2.4);
  weigh('iron', .000045); // motor & gearbox mass inside fuselage
  box(fuselage.of,[0,.093,0],[.74,.164,.74]);

  // Solid 3: Tapered aluminum tail boom, vertical stabilizer fin, and spinning tail rotor!
  const boomZ0 = -fL * .40;
  const tailZ = boomZ0 - boom.length;
  const boomPts = [[heliX, heliY + .006, boomZ0], [heliX, heliY + .010, tailZ]];
  add(boom.of, [0, 0, 0], {
    line: boomPts.map(point),
    radius: cm(boom.bore / 2 + boom.wall),
    radii: [cm(boom.bore + boom.wall),cm(boom.bore / 2 + boom.wall)]
  }, heliFrame);
  weigh(boom.of, shell(boom.bore, boom.wall, boom.length));
  // Vertical tail fin and horizontal stabilizer
  block(boom.of, [heliX, heliY + .034, tailZ + .006], [.004, .062, .036], heliFrame);
  draw.at(-1).colour = paint;
  block(boom.of, [heliX, heliY + .010, tailZ + .065], [.088, .004, .022], heliFrame);
  // Two blades on each shaft. Six tail passes per main pass.
  const trAt = [heliX + .017, heliY + .018, tailZ];
  const tailSpin = {
    channel: 0, feedback: 6, osc: 5.45053, pitch: true, wave: 'spin',
    pivot: point(trAt), roll: 12 * Math.PI
  };
  rod('brass', [heliX + .002, trAt[1], trAt[2]], .004, .01375, 'x', heliFrame);
  block(tailrotor.of, trAt, [tailrotor.height, tailrotor.length, tailrotor.width], [...heliFrame, tailSpin]);
  rod('chrome', [trAt[0] + tailrotor.height/2, trAt[1], trAt[2]], .0055, .004, 'x', [...heliFrame, tailSpin]);
  const reach = Math.hypot(heliX+.024,tailZ-tailrotor.length/2);
  box(boom.of,[0,.135,0],[2*reach,.22,2*reach]);

  // Mast, swashplate and two blades share the flight frame.
  const mastBaseY = heliY + fR - .004;
  const hubY = mastBaseY + .062;
  const mainSpin = {
    channel: 0, feedback: 6, osc: 5.45053, pitch: true, wave: 'spin',
    pivot: point([heliX, hubY, heliZ]), turn: 2 * Math.PI
  };
  shaft('springSteel', [heliX, mastBaseY, heliZ], .005, .068, 'y', heliFrame);
  rod('brassLacquered', [heliX, mastBaseY + .028, heliZ], .016, .008, 'y', heliFrame);
  // Rotor hub + 2 spruce/aluminum blades along z at rest (so they don't reach back toward the post along -x!)
  const rotorChain = [...heliFrame, mainSpin];
  rod('chrome', [heliX, hubY - .006, heliZ], .014, .016, 'y', rotorChain);
  for (const side of [-1,1])
    block(rotor.of,[heliX,hubY+.002,side*(rotor.length/4-.005)],
      [rotor.width,rotor.height,rotor.length/2-.038],rotorChain);
  // Brass tip weights on both rotor blade ends
  for (const sz of [-1, 1])
    block('brass', [heliX, hubY + .002, heliZ + sz * (rotor.length / 2 - .012)],
      [rotor.width * 1.05, rotor.height * 1.2, .024], rotorChain);
  box(rotor.of,[0,.19,0],[2*radius,.16,2*radius]);

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Helicopter, model.
  const ref = fit.data;
  const ratio = +(speed(rotor.of, ref.rotorOf) * (ref.rotorLen / rotor.length)).toFixed(12);
  const controls = {
    pos: +(rotor.length / ref.rotorLen).toFixed(12),
    posZ: +(tether.length / ref.tetherLen).toFixed(12),
    cons: +(ref.tailLen / tailrotor.length).toFixed(12),
    damp: +((material(ref.fuselageOf).loss / material(fuselage.of).loss) ** .12).toFixed(12)
  };

  return fitted(fit.type, fit.model,
    { rotor: [rotor.length], tether: [tether.length] },
    [[heliX, hubY, heliZ]],
    [{ note: 0, part: 'rotor', channel: 0, ratio, controls }],
    (_, force) => [force]);
}
