import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const [bowl] = g.all('shell'), [stick] = g.all('mallet');
  return { of: bowl.of, radius: bowl.radius, wall: bowl.wall, height: bowl.height, stick: stick.of };
}

// Circle-of-fifths angular slot (0..11) for chromatic pitch class 0..11 (C=0, G=1, D=2, ...).
const FIFTH_SLOT = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), [bowl] = g.all('shell'), sticks = g.all('mallet');
  if (!bowl || parts[bowl.after] !== stand) throw Error('Join bowl to stand');
  if (!sticks.length) throw Error('Supply pan sticks');

  const { height, of } = stand;
  const { radius: R, height: skirt, wall } = bowl;
  const { add, block, box, lathe, rod, shaft, weigh } = shop;
  const ref = fit.data;
  const rimY = height;
  const sink = Math.min(skirt * .62, R * .34);
  const bowlY = r => rimY - sink * (1 - (r / R) ** 2);

  // Solid 0 (stays on floor): three splayed tripod legs with rubber feet & center collar.
  const legR = .30, footH = .028, hubY = .24;
  for (let k = 0; k < 3; k++) {
    const a = k * (2 * Math.PI / 3) + Math.PI / 6;
    const fx = legR * Math.cos(a), fz = legR * Math.sin(a);
    shaft('rubber', [fx, 0, fz], .014, footH, 'y');
    // Angled leg strut via swept tube
    add('chrome', [0, 0, 0], {
      line: [point([fx, footH, fz]), point([0, hubY, 0])],
      radius: shop.cm(.010)
    });
    weigh('iron', Math.PI * .018 * .0016 * Math.hypot(legR, hubY - footH));
  }
  rod('blackLacquer', [0, hubY - .02, 0], .024, .05, 'y');
  box(of, [0, (hubY + .03) / 2, 0], [2 * legR + .04, hubY + .03, 2 * legR + .04]);

  // Solid 1: vertical telescoping column, T-bar cradle, and dual suspension posts with hooks.
  const colBot = hubY, cradleY = rimY - skirt - .055;
  rod('chrome', [0, colBot, 0], .014, cradleY - colBot, 'y');
  weigh('iron', Math.PI * .026 * .0018 * (cradleY - colBot));
  // Horizontal T-bar spanning across diameter of the steel pan
  const armSpan = 2 * R + .06;
  rod('chrome', [-armSpan / 2, cradleY, 0], .011, armSpan, 'x');
  weigh('iron', Math.PI * .020 * .0018 * armSpan);
  for (const sx of [-1, 1]) {
    const x = sx * (R + .026);
    rod('chrome', [x, cradleY, 0], .009, rimY + .035 - cradleY, 'y');
    weigh('iron', Math.PI * .016 * .0016 * (rimY + .035 - cradleY));
    // Rubber-sleeved suspension hook gripping the pan rim
    rod('rubber', [sx < 0 ? x : R, rimY, 0], .007, .026, 'x');
  }
  box('chrome', [0, (colBot + rimY + .035) / 2, 0], [armSpan + .014, rimY + .035 - colBot, .06]);

  // Solid 2: hammered steel drum skirt and deeply sunken concave playing face.
  // Rotate about the two suspension hooks. The player stands at +z.
  const roll = Math.PI/12, c = Math.cos(roll), s = Math.sin(roll);
  const tilt = ([x,y,z]) => [x,rimY+c*(y-rimY)-s*z,s*(y-rimY)+c*z];
  const mount = { roll, y:shop.cm(rimY*(1-c)), z:shop.cm(-rimY*s) };
  const first = shop.draw.length;
  const panMat = bowl.of === 'springSteel' ? 'chrome' : bowl.of;
  const rings = [];
  // Outer skirt bottom up to rolled rim bead
  rings.push([R - wall, rimY - skirt], [R, rimY - skirt], [R, rimY - .008],
    [R + .006, rimY - .004], [R + .006, rimY + .004], [R - .004, rimY + .004]);
  // Concave sunken bowl curving smoothly down to center
  for (let s = 1; s <= 12; s++) {
    const frac = 1 - s / 12, r = Math.max(.002, R * frac);
    rings.push([r, bowlY(r)]);
  }
  // Underside thickness return back to inner skirt
  for (let s = 12; s >= 1; s--) {
    const frac = 1 - s / 12, r = Math.max(.002, (R - wall) * frac);
    rings.push([r, bowlY(r) - wall]);
  }
  rings.push([R - wall, rimY - skirt]);
  lathe(panMat, [0, 0, 0], rings, null, null, 'y');
  // Mass of skirt + concave face
  const area = 2 * Math.PI * R * skirt + Math.PI * (R * R + sink * sink);
  weigh(bowl.of, area * wall);

  // The note fields are hammered into one sheet. They flex separately
  // but stay on the bowl when it breaks free of the stand.
  const count = 24;
  const notes = Array.from({ length: count }, (_, i) => {
    const oct = Math.floor(i / 12), pc = i % 12;
    const slot = FIFTH_SLOT[pc];
    const angle = (slot / 12) * 2 * Math.PI + Math.PI / 2; // C at front-bottom of circle
    const ringR = oct === 0 ? R * .72 : R * .38;
    const x = ringR * Math.cos(angle), z = ringR * Math.sin(angle);
    const y = bowlY(ringR);
    const padR = oct === 0 ? R * .155 : R * .095;
    return { i, oct, slot, x, y, z, padR, ringR };
  });

  const ratio = +(speed(bowl.of, ref.of) * (ref.radius / R) ** 2 * (wall / ref.wall)).toFixed(12);
  const decay = (material(ref.of).loss / material(bowl.of).loss) ** .12;
  const outlets = [], voices = [];

  for (const row of notes) {
    const { i, x, y, z, padR } = row;
    const mot = { channel: i, move: [0, -.12, 0] };
    // Slightly convex hammered note panel dome & grooved boundary ring
    lathe(panMat, [x, y + .001, z],
      [[.001, .005], [padR * .75, .004], [padR, .001], [padR, 0]], mot, null, 'y');
    // Subtle dark groove border ring so the spiderweb note pattern reads clearly from 3 m
    lathe('iron', [x, y + .0006, z],
      [[padR * .96, 0], [padR * 1.04, 0], [padR * 1.04, .0014], [padR * .96, .0014]], mot, null, 'y');
    for (const q of shop.draw.slice(-2)) q.curvature = sink/(100*R*R);
    const stick = sticks[i % sticks.length];
    voices.push({
      note: fit.low + i, part: 'bowl' + i, channel: i, ratio,
      controls: { pos: hardness(stick, ref.stick), damp: decay }
    });
    outlets.push(tilt([x,y,z]));
  }
  const radius = R+.006;
  box(bowl.of,tilt([0,rimY-skirt/2,0]),
    [2*radius,c*(skirt+.01)+2*s*radius,2*c*radius+s*(skirt+.01)]);

  // Both sticks travel in the local frame of the tilted bowl.
  // Put the round rubber nose on the field normal. Even the steepest
  // wall rises less than the shaft on its way out over the rolled rim.
  const angle = Math.PI/4, dy = Math.cos(angle), dz = Math.sin(angle);
  function target(p,row) {
    const k = 2*sink/(R*R), d = p.radius/Math.hypot(1,k*row.ringR);
    return [row.x*(1-k*d),row.y+.005+d,row.z*(1-k*d)];
  }
  sticks.forEach((p, idx) => {
    const mot = { vector:count + 3*idx };
    const at = [p.x,rimY+.09,p.z], r = p.radius;
    shaft(p.stick,at,.0042,p.length,'y',mot);
    shop.draw.at(-1).angle = angle;
    const nose = Array.from({length:9},(_,i)=>[Math.max(.0001,r*Math.sin(i*Math.PI/16)),-r*Math.cos(i*Math.PI/16)]);
    lathe(p.of,at,[...nose,[r,.022],[.0042,.022]],mot,'blue','y');
    shop.draw.at(-1).angle = angle;
    weigh(p.of, Math.PI*r*r*(.022+2*r/3));
    const ends = [at,...notes.filter(row=>(row.x<0 ? 0 : 1)===idx).map(row=>target(p,row))];
    shop.bounds(p.stick,ends.flatMap(([x,y,z])=>[tilt([x,y,z]),tilt([x,y+p.length*dy,z+p.length*dz])]),r);
  });
  for (const q of shop.draw.slice(first)) q.mount = mount;

  const result = fitted(fit.type, fit.model,
    { radius: [R] },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(count, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(count - 1, note - fit.low))];
      const activeStick = row.x < 0 ? 0 : Math.min(1, sticks.length - 1);
      const vecs = sticks.flatMap((p,idx) => idx === activeStick ?
        target(p,row).map((v,i)=>100*(v-[p.x,rimY+.09,p.z][i])*force) : [0,0,0]);
      return keys.concat(vecs);
    });
  // The two resting tips are the handles for the player's loudness.
  result.handles = sticks.map(p=>({dial:'LOUD',at:point(tilt([p.x,rimY+.09,p.z])),by:[0,12,0]}));
  return result;
}
