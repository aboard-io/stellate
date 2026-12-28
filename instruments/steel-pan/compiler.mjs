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
  const colBot = hubY, cradleY = rimY - skirt - .03;
  rod('chrome', [0, colBot, 0], .014, cradleY - colBot, 'y');
  weigh('iron', Math.PI * .026 * .0018 * (cradleY - colBot));
  // Horizontal T-bar spanning across diameter of the steel pan
  const armSpan = 2 * R + .06;
  rod('chrome', [-armSpan / 2, cradleY, 0], .011, armSpan, 'x');
  weigh('iron', Math.PI * .020 * .0018 * armSpan);
  for (const sx of [-1, 1]) {
    const x = sx * (R + .026);
    rod('chrome', [x, cradleY, 0], .009, skirt + .065, 'y');
    weigh('iron', Math.PI * .016 * .0016 * (skirt + .065));
    // Rubber-sleeved suspension hook gripping the pan rim
    rod('rubber', [x - sx * .018, rimY + .018, 0], .007, .026, 'x');
  }
  box('chrome', [0, (colBot + rimY + .03) / 2, 0], [armSpan + .03, rimY + .03 - colBot, .06]);

  // Solid 2: hammered steel drum skirt and deeply sunken concave playing face.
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
  box(bowl.of, [0, rimY - skirt / 2, 0], [2 * R + .016, skirt + .012, 2 * R + .016]);

  // Solids 3..14: 24 hammered note panels (C4–B5) arranged in circle-of-fifths outer & inner rings!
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

  for (let slot = 0; slot < 12; slot++) {
    const pair = notes.filter(n => n.slot === slot);
    const corners = [];
    for (const row of pair) {
      const { i, x, y, z, padR } = row;
      const mot = { channel: i, move: [0, -.12, 0] };
      // Slightly convex hammered note panel dome & grooved boundary ring
      lathe(panMat, [x, y + .001, z],
        [[.001, .005], [padR * .75, .004], [padR, .001], [padR, 0]], mot, null, 'y');
      // Subtle dark groove border ring so the spiderweb note pattern reads clearly from 3 m
      lathe('iron', [x, y + .0006, z],
        [[padR * .96, 0], [padR * 1.04, 0], [padR * 1.04, .0014], [padR * .96, .0014]], mot, null, 'y');
      corners.push([x - padR, y - .002, z - padR], [x + padR, y + .006, z + padR]);

      const stick = sticks[i % sticks.length];
      voices.push({
        note: fit.low + i, part: 'bowl' + i, channel: i, ratio,
        controls: { pos: hardness(stick, ref.stick), damp: decay }
      });
      outlets.push([x, y, z]);
    }
    shop.bounds(bowl.of, corners, 0);
  }
  voices.sort((a, b) => a.note - b.note);

  // Solids 15 & 16: Two rubber-tipped pan sticks (blue moving tips)
  sticks.forEach((p, idx) => {
    const vector = count + 3 * idx;
    const at = [p.x, rimY + .09, p.z], mot = { vector };
    shaft(p.stick, at, .0042, p.length, 'z', mot);
    // Surgical-rubber wrapped playing tip (blue)
    rod(p.of, [p.x, at[1], p.z - .022], p.radius, .032, 'z', mot, 'blue');
    weigh(p.of, Math.PI * p.radius * p.radius * .032);
    box(p.stick, [p.x, at[1], p.z + p.length / 2], [2 * p.radius, 2 * p.radius, p.length + .04]);
  });

  return fitted(fit.type, fit.model,
    { radius: [R] },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(count, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(count - 1, note - fit.low))];
      const activeStick = row.x < 0 ? 0 : Math.min(1, sticks.length - 1);
      const vecs = sticks.flatMap((p, idx) => idx === activeStick ? [
        100 * (row.x - p.x),
        100 * force * (row.y + p.radius - (rimY + .09)),
        100 * (row.z - p.z)
      ] : [0, 0, 0]);
      return keys.concat(vecs);
    });
}
