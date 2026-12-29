import { fitted, groups, point, speed, material } from '../../tools/instruments/core.mjs';
import { keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const [drum] = g.all('resonator');
  const teeth = g.all('bar').map(({ of, length, height }) => ({
    of, length, height, pin: drum.of
  }));
  return { teeth };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand',{ height:.78,width:.11,span:.17 });
  const [cab] = g.all('frame'), [drum] = g.all('resonator'), teeth = g.all('bar');
  if (!drum) throw Error('Supply a pinned cylinder');
  if (teeth.length < 2) throw Error('Supply at least two comb teeth');

  const { width, height, depth, wall, of } = cab;
  const { add, block, box, lathe, rod, shaft, weigh } = shop;
  const footH = .006;
  const floorY = footH + wall;
  const bedY = floorY + .008;
  const cylY = bedY + .024, cylZ = -.018;
  const cylX0 = -drum.length / 2 - .006;

  // Solid 0 (stays): four brass ball feet and walnut cabinet base.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('brass', [sx * (width / 2 - .018), 0, sz * (depth / 2 - .018)], .007, footH, 'y');
  block(of, [0, footH + wall / 2, 0], [width, wall, depth]);
  box(of, [0, (footH + wall) / 2, 0], [width, footH + wall, depth]);

  // Solid 1: walnut box walls and front brass clasp.
  const wallH = height - floorY, wallMidY = floorY + wallH / 2;
  for (const sx of [-1, 1]) block(of, [sx * (width / 2 - wall / 2), wallMidY, 0], [wall, wallH, depth]);
  for (const sz of [-1, 1]) block(of, [0, wallMidY, sz * (depth / 2 - wall / 2)], [width - 2 * wall, wallH, wall]);
  block('brass', [0, wallMidY + .004, depth / 2 + .002], [.024, .016, .004]);
  box(of, [0, wallMidY, 0], [width, wallH, depth]);

  // Solid 2: open hinged walnut lid angled up behind the box so the movement is clearly visible.
  const lidH = depth * .92;
  block(of, [0, height + lidH / 2, -depth / 2 + .006], [width, lidH, wall]);
  for (const sx of [-.055, .055])
    block('brass', [sx, height + .002, -depth / 2 + .002], [.018, .014, .008]);
  box(of, [0, height + lidH / 2, -depth / 2 + .006], [width, lidH, wall + .01]);

  // Solid 3: cast-iron movement bedplate, pillow blocks, and mainspring barrel on the left.
  block('castIron', [0, floorY + .002, .002], [.126, .0035, .074]);
  // Mainspring barrel (thin-walled brass housing) + bearing pillars on cylinder ends
  add('brass', [-.068, bedY - .004, cylZ], { rod: [shop.cm(.014), shop.cm(.020)], axis: 'y' });
  weigh('brass', .000004);
  block('brass', [cylX0 - .004, bedY + .011, cylZ], [.005, .024, .016]);
  block('brass', [cylX0 + drum.length + .004, bedY + .011, cylZ], [.005, .024, .016]);
  box('castIron', [0, bedY + .008, 0], [width - .026, .030, depth - .026]);

  // A wound spring drives one revolution in 20 s. The fly runs
  // through an estimated 80:1 gear train. Only the comb follows notes.
  const rpm = 3;
  const cylMot = { rpm, pivot: point([0, cylY, cylZ]), roll: 2*Math.PI };
  const cylMat = drum.of === 'brass' ? 'brassLacquered' : drum.of;
  // Main brass drum
  rod(cylMat, [cylX0, cylY, cylZ], drum.radius, drum.length, 'x', cylMot);
  weigh(drum.of, Math.PI * (drum.radius ** 2 - Math.max(0, drum.radius - drum.wall) ** 2) * drum.length);
  // Blue end caps & steel axle so rotation is visually crisp
  rod('springSteel', [cylX0 - .016, cylY, cylZ], .0028, drum.length + .046, 'x', cylMot, 'blue');
  rod('brass', [cylX0 - .001, cylY, cylZ], drum.radius + .0015, .004, 'x', cylMot, 'blue');
  rod('brass', [cylX0 + drum.length - .003, cylY, cylZ], drum.radius + .0015, .004, 'x', cylMot, 'blue');
  // 60 radial pins distributed around the turning brass cylinder across all 30 comb tracks!
  for (let p = 0; p < 60; p++) {
    const track = p % teeth.length;
    const px = cylX0 + .004 + (track / (teeth.length - 1)) * (drum.length - .008);
    const angle = (p * 2.39996) % (2 * Math.PI); // golden-angle spiral pattern
    const r = drum.radius + .0014;
    const py = cylY + r * Math.cos(angle);
    const pz = cylZ + r * Math.sin(angle);
    add('springSteel', [px, py, pz], { size: point([.0014, .0024, .0024]) }, cylMot, 'blue');
  }
  weigh('springSteel', .000002);
  box(drum.of, [cylX0 + drum.length / 2 + .007, cylY, cylZ], [drum.length + .046, 2 * drum.radius + .006, 2 * drum.radius + .006]);

  // Solid 5: brass gear train, spinning fly-governor vane, and external blue winding crank.
  const gearX = cylX0 + drum.length + .018;
  rod('brass', [gearX, cylY, cylZ], .014, .004, 'x', cylMot);
  // High-speed vertical fly-governor spinning beside the cylinder
  const govAt = [gearX + .012, bedY + .018, .008];
  const govMot = { rpm: rpm*80, pivot: point(govAt), turn: 2*Math.PI };
  rod('springSteel', [govAt[0], bedY, govAt[2]], .0015, .028, 'y', govMot);
  add('brass', [govAt[0], govAt[1], govAt[2]], { size: point([.016, .011, .0015]) }, govMot, 'blue');
  weigh('brass', .000015);
  // External side winding crank sticking out the right cabinet wall (blue handle)
  const crankX = width / 2 + .006;
  // A ratchet isolates the winding handle from the running train.
  rod('chrome', [width / 2 - .004, cylY, cylZ], .0028, .016, 'x');
  add('chrome', [crankX + .006, cylY + .010, cylZ], { size: point([.004, .024, .006]) }, null, 'blue');
  rod('brass', [crankX + .008, cylY + .020, cylZ], .0045, .016, 'x', null, 'blue');
  weigh('brass', .000008);
  box('brass', [(gearX + crankX + .014) / 2, cylY + .006, cylZ + .010],
    [crankX - gearX + .03, .061, .052]);

  // Solid 6: steel comb mounting base & brass hold-down screws.
  const combY = cylY + .001;
  const tipZ = cylZ + drum.radius + .002;
  const rootZ = tipZ + teeth[0].length;
  block('springSteel', [cylX0 + drum.length / 2, combY - .0025, rootZ + .005], [drum.length + .004, .005, .012]);
  for (const sx of [-.036, 0, .036])
    rod('brass', [cylX0 + drum.length / 2 + sx, combY + .001, rootZ + .005], .003, .003, 'y');
  box('springSteel', [cylX0 + drum.length / 2, combY - .0025, rootZ + .005], [drum.length + .006, .010, .014]);

  // Solids 7..16: 30 graduated spring-steel comb teeth (grouped in 3s = 10 pieces)
  const notes = teeth.map((b, i) => {
    if (parts[b.after] !== cab) throw Error('Tooth without cabinet');
    const x = cylX0 + .004 + (i / (teeth.length - 1)) * (drum.length - .008);
    return { b, i, x };
  });

  const outlets = [], voices = [];
  groups(notes, 3, group => {
    const corners = [];
    for (const row of group) {
      const { b, i, x } = row, stock = fit.data.teeth[i];
      const toothRootZ = tipZ + b.length;
      const mot = { channel: i, pivot: point([x, combY, toothRootZ]), roll: .09 };
      // Comb base fill behind shorter treble teeth so the comb forms one curved steel blade
      if (toothRootZ < rootZ) {
        block(b.of, [x, combY - .001, (toothRootZ + rootZ) / 2], [b.width * 1.1, .0024, rootZ - toothRootZ]);
      }
      // Vibrating cantilevered tooth extending to the cylinder pins
      block(b.of, [x, combY, tipZ + b.length / 2], [b.width, b.height, b.length], mot);
      // Bass tuning weight soldered underneath the longest 10 teeth
      if (i < 10) {
        block('brass', [x, combY - .0022, tipZ + .005], [b.width * .95, .0032, .008], mot);
      }
      corners.push([x - b.width, combY - .004, tipZ], [x + b.width, combY + .003, rootZ]);

      const ratio = speed(b.of, stock.of) * (stock.length / b.length) ** 2 * (b.height / stock.height);
      const decay = (material(stock.of).loss / material(b.of).loss) ** .12;
      voices.push({
        note: fit.low + i, part: b.bank + b.index, channel: i,
        ratio: +ratio.toFixed(12),
        controls: { pos: hardness(drum, stock.pin), damp: decay }
      });
      outlets.push([x, combY, tipZ]);
    }
    shop.bounds(group[0].b.of, corners, 0);
  });

  return fitted(fit.type, fit.model,
    { teeth: teeth.map(t => t.length) },
    outlets, voices,
    (note, force) => keyFrame(notes.length, fit.low, note, force));
}
