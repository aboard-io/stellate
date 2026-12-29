import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { section } from '../../parts/tube/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const [beater] = g.all('mallet');
  const bells = g.all('resonator').map(({ of, radius, wall, length }) => ({
    of, radius, wall, length, head: beater.of
  }));
  return { bells };
}

export function compile(parts, fit, g, shop) {
  const mounted = shop.hold('stand',{ height:.70,width:.13,span:.13 });
  const [stand] = g.all('frame'), [beater] = g.all('mallet');
  const bells = g.all('resonator');
  if (!beater) throw Error('Supply a beater stick');
  if (bells.length !== 2) throw Error('Agogo requires two bells');

  const { width, height, depth, wall, of } = stand;
  const { add, block, box, pipe, rod, shaft, weigh } = shop;
  const bellY = height + .035;
  const lowPos = [-.068, bellY, -.025];
  const highPos = [.062, bellY + .018, -.015];

  // Solid 0 (stays on table): compact studio stand base, rubber pads, vertical mount rod & clamp.
  if (!mounted) for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (width / 2 - .016), 0, sz * (depth / 2 - .016)], .009, .006, 'y');
  if (!mounted) block(of, [0, .006 + wall / 2, 0], [width, wall, depth]);
  rod('chrome', [0, .006 + wall, -.068], .008, height - wall + .02, 'y');
  weigh('iron', Math.PI * .008 * .008 * height);
  // Rubber clamp jaws holding the rear bend of the agogo U-handle
  block('rubber', [0, bellY + .004, -.072], [.032, .026, .026]);
  if (mounted) box('chrome',[0,(bellY+.026+wall)/2,-.068],[.04,bellY+.014-wall,.04]);
  else box(of, [0, (bellY + .02) / 2, -.003], [width, bellY + .02, depth+.006]);

  // Solid 1: Iconic curved U-shaped spring-steel connecting bow between the two bell apices!
  const bowPts = [];
  for (let k = 0; k <= 16; k++) {
    const a = Math.PI * k / 16; // sweeps from left bell apex around rear U-curve to right bell apex
    const x = -.068 * Math.cos(a) * (a < Math.PI / 2 ? 1 : .91);
    const z = -.025 - .115 * Math.sin(a);
    const y = bellY + .009 * (1 - Math.cos(a));
    bowPts.push([x, y, z]);
  }
  pipe({ of: 'springSteel', finish: 'chrome', bore: .006, wall: .0025 }, bowPts, .36);
  // The last 68 mm of steel stock runs from the bend into the jaw.
  const [,midY,midZ] = bowPts[8];
  rod('chrome', [0,midY,midZ], .0055, -.072-midZ, 'z');
  // Welded collar ferrules at each bell apex
  rod('chrome', [lowPos[0], lowPos[1], lowPos[2] - .012], .011, .014, 'z');
  rod('chrome', [highPos[0], highPos[1], highPos[2] - .012], .0095, .014, 'z');
  shop.bounds('springSteel', bowPts, .012);

  // Solids 2 & 3: The two conical sheet-metal agogo bells (low bell and high bell), flaring forward (+z)!
  const bellSpecs = [
    { b: bells[0], pos: lowPos, note: 0, idx: 0, part: 'lowbell' },
    { b: bells[1], pos: highPos, note: 67, idx: 1, part: 'highbell' }
  ];
  const outlets = [], voices = [];
  for (const { b, pos, note, idx, part } of bellSpecs) {
    if (parts[b.after] !== stand) throw Error('Bell without stand');
    const stock = fit.data.bells[idx];
    const [bx, by, bz] = pos;
    const apexD = b.radius * .42;
    const mouthD = 2 * (b.radius - b.wall);
    const stations = [
      [0, apexD],
      [b.length * .35, apexD + (mouthD - apexD) * .32],
      [b.length * .72, apexD + (mouthD - apexD) * .70],
      [b.length, mouthD]
    ];
    const mot = { channel: idx, pivot: point([bx, by, bz]), roll: .045 };
    const finish = b.of === 'iron' ? 'chrome' : b.of;
    // Conical hollow bell along axis='z' (closed at apex bz, flaring wide open toward +z)
    section(shop, { ...b, finish }, [bx, by, bz], stations, true, 'z');
    shop.draw.at(-1).motion = mot;
    // Rolled lip bead at the open mouth of the cone
    add(finish, [bx, by, bz + b.length], {
      rings: [
        [b.radius - b.wall, -.003], [b.radius + .0025, -.003],
        [b.radius + .0025, .003], [b.radius - b.wall, .003]
      ].map(point),
      axis: 'z'
    }, mot);
    box(b.of, [bx, by, bz + b.length / 2], [2 * b.radius + .008, 2 * b.radius + .008, b.length + .01]);

    const ratio = speed(b.of, stock.of) * (stock.radius / b.radius) *
      (stock.length / b.length) * (b.wall / stock.wall);
    // PHYS (Struck.cpp): higher material loss -> higher damp (shorter decay).
    const damp = (material(b.of).loss / material(stock.of).loss) ** .15;
    voices.push({
      note, part, channel: idx,
      ratio: +ratio.toFixed(12),
      controls: { pos: hardness(beater, stock.head), damp }
    });
    outlets.push([bx, by + b.radius * .6, bz + b.length * .75]);
  }

  // Solid 4: Hardwood agogo beater stick (blue so what moves is blue)
  const sAt = [beater.x, bellY + .095, beater.z];
  const sMot = { vector: 2 };
  add(beater.of, sAt, { rod: [shop.cm(beater.radius), shop.cm(beater.length)], axis: 'z' }, sMot, 'blue');
  weigh(beater.of, Math.PI * beater.radius * beater.radius * beater.length);
  box(beater.of, [beater.x, sAt[1], beater.z + beater.length / 2],
    [2 * beater.radius + .004, 2 * beater.radius + .004, beater.length + .006]);

  return fitted(fit.type, fit.model,
    { lengths: bells.map(b => b.length) },
    outlets, voices,
    (note, force) => {
      const idx = note >= 67 ? 1 : 0;
      const target = bellSpecs[idx];
      const [bx, by, bz] = target.pos;
      const vec = [
        100 * (bx - beater.x),
        100 * force * (by + target.b.radius + .0025 + beater.radius - sAt[1]),
        100 * (bz + target.b.length - beater.z)
      ];
      return [idx === 0 ? force : 0, idx === 1 ? force : 0, ...vec];
    });
}
