import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26, 28];

export function reference(g) {
  const thumbs = g.all('mallet');
  const tines = g.all('bar').map(({ of, length, height }, i) => ({
    of, length, height, head: thumbs[i % thumbs.length].of
  }));
  return { tines };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand',{ height:.81,width:.14,span:.11 });
  const [body] = g.all('frame'), thumbs = g.all('mallet'), tines = g.all('bar');
  if (!thumbs.length) throw Error('Supply thumb pluckers');
  if (tines.length < 2) throw Error('Supply at least two tines');

  const { width, height, depth, wall, of } = body;
  const { add, block, box, lathe, rod, shaft, weigh } = shop;
  const topW = width * .85, botW = width;
  const widthAt = z => topW + (botW - topW) * ((z + depth / 2) / depth);
  const footH = .003;
  const topY = footH + height;

  // Solid 0 (stays): cork pads and trapezoidal bottom plate.
  for (const sz of [-1, 1]) {
    const z = sz * (depth / 2 - .018), w = widthAt(z);
    for (const sx of [-1, 1]) shaft('cork', [sx * (w / 2 - .016), 0, z], .008, footH, 'y');
  }
  const segs = 6;
  for (let s = 0; s < segs; s++) {
    const um = (s + .5) / segs, z = (um - .5) * depth;
    block(of, [0, footH + wall / 2, z], [widthAt(z), wall, depth / segs + .001]);
  }
  box(of, [0, (footH + wall) / 2, 0], [botW, footH + wall, depth]);

  // Solid 1: hollow trapezoidal side walls, top/bottom end blocks, dark soundbox interior.
  const sideH = height - 2 * wall, sideY = footH + wall + sideH / 2;
  for (let s = 0; s < segs; s++) {
    const um = (s + .5) / segs, z = (um - .5) * (depth - .02);
    const w = widthAt(z), segD = (depth - .02) / segs + .002;
    for (const sx of [-1, 1]) block(of, [sx * (w / 2 - .007), sideY, z], [.014, sideH, segD]);
  }
  block(of, [0, sideY, -depth / 2 + .009], [topW, sideH, .018]);
  block(of, [0, sideY, depth / 2 - .009], [botW, sideH, .018]);
  // Dark interior behind the soundhole
  add('blackLacquer', [0, footH + wall + .001, .036], { rod: [shop.cm(.022), shop.cm(.002)], axis: 'y' });
  box(of, [0, sideY, 0], [botW, sideH, depth]);

  // Solid 2: top soundboard with circular soundhole & decorative maple rosette ring.
  const holeZ = .038, holeR = .019;
  for (let s = 0; s < segs; s++) {
    const um = (s + .5) / segs, z = (um - .5) * depth, segD = depth / segs + .001;
    const w = widthAt(z);
    if (Math.abs(z - holeZ) < holeR) {
      // Split left/right around the circular soundhole
      const half = Math.sqrt(Math.max(0, holeR * holeR - (z - holeZ) ** 2));
      const sideW = Math.max(.008, w / 2 - half);
      for (const sx of [-1, 1])
        block(of, [sx * (half + sideW / 2), topY - wall / 2, z], [sideW, wall, segD]);
    } else {
      block(of, [0, topY - wall / 2, z], [w, wall, segD]);
    }
  }
  // Soundhole dark rim & maple rosette ring
  lathe('maple', [0, topY - .0005, holeZ],
    [[holeR, 0], [holeR + .0045, 0], [holeR + .0045, .0016], [holeR, .0016]], null, null, 'y');
  weigh('maple', Math.PI * ((holeR + .0045) ** 2 - holeR ** 2) * .0016);
  box(of, [0, topY - wall / 2, 0], [botW, wall + .003, depth]);

  // Solid 3: wooden backstop, steel pressure crossbar, screws, and front saddle bridge.
  const backZ = -depth / 2 + .026;
  const barZ = backZ + .014;
  const bridgeZ = barZ + .015;
  const tineY = topY + .011;
  block('maple', [0, topY + .004, backZ], [topW - .018, .008, .010]);
  block('maple', [0, topY + .0045, bridgeZ], [topW - .016, .009, .009]);
  rod('chrome', [-(topW - .018) / 2, topY + .0095, bridgeZ], .0018, topW - .018, 'x');
  // Steel pressure bar holding tines down between backstop and bridge
  block('chrome', [0, tineY + .0035, barZ], [topW - .014, .005, .009]);
  for (let s = -2; s <= 2; s++) {
    rod('brass', [s * .022, tineY + .006, barZ], .0022, .003, 'y');
  }
  box('chrome', [0, topY + .009, barZ], [topW - .012, .020, .042]);

  // Solids 4..20: 17 spring-steel tines fanned left & right from the long center tine!
  const pitchStep = .0060;
  const notes = tines.map((b, i) => {
    if (parts[b.after] !== body) throw Error('Tine without box');
    const slot = i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.ceil(i / 2);
    const x = slot * pitchStep;
    const midi = fit.low + (SCALE[i] ?? i);
    // Free length of an equal-gauge tongue scales as the inverse
    // square root of frequency, measured from the front bridge.
    const free = .054 * 2**((fit.low-midi)/24) * b.length/fit.data.tines[i].length;
    const tipZ = bridgeZ+free;
    return { b, i, slot, x, midi, tipZ };
  });

  const outlets = [], voices = [];
  for (const row of notes) {
    const { b, i, x, midi, tipZ } = row, stock = fit.data.tines[i];
    const mot = { channel: i, pivot: point([x, tineY, bridgeZ]), roll: .085 };
    const freeLen = tipZ-bridgeZ;
    // Rear clamped shank + vibrating cantilevered blade + curled thumb tip
    block(b.of, [x, tineY, (backZ + bridgeZ) / 2], [b.width, b.height, bridgeZ - backZ]);
    block(b.of, [x, tineY, bridgeZ + freeLen / 2], [b.width, b.height, freeLen], mot);
    block(b.of, [x, tineY - .0018, tipZ + .0025], [b.width, b.height * 1.1, .006], mot);
    box(b.of, [x, tineY, (backZ+tipZ)/2], [b.width + .001, .005, tipZ-backZ+.006]);

    const ratio = speed(b.of, stock.of) * (stock.length / b.length) ** 2 * (b.height / stock.height);
    const decay = (material(stock.of).loss / material(b.of).loss) ** .12;
    const thumb = thumbs[row.slot < 0 ? 0 : 1 % thumbs.length];
    voices.push({
      note: midi, part: b.bank + b.index, channel: i,
      ratio: +ratio.toFixed(12),
      controls: { pos: hardness(thumb, stock.head), damp: decay }
    });
    outlets.push([x, tineY, tipZ]);
  }

  // Solids 21 & 22: Left and right blue thumb pluckers at the box sides
  thumbs.forEach((p, idx) => {
    const vector = notes.length + 3 * idx;
    const side = idx === 0 ? -1 : 1;
    const at = [p.x, topY + .024, p.z], mot = { vector };
    // Thumb shaft angled from side + rounded blue thumbnail/tip
    add(p.stick, [p.x + side * .014, at[1], at[2]], { size: point([p.length, .012, .014]) }, mot, 'blue');
    weigh(p.stick, p.length * .012 * .014);
    lathe(p.of, [p.x, at[1] - p.radius, at[2]],
      [[.001, 0], [p.radius, p.radius * .7], [p.radius * .9, p.radius * 1.6], [.001, p.radius * 2]],
      mot, 'blue', 'y');
    weigh(p.of, (4 / 3) * Math.PI * p.radius ** 3);
    box(p.of, [p.x + side * .012, at[1], at[2]], [p.length + .02, .022, .022]);
  });

  return fitted(fit.type, fit.model,
    { tines: tines.map(t => t.length) },
    outlets, voices,
    (note, force) => {
      let best = 0;
      for (let i = 0; i < notes.length; i++) if (notes[i].midi <= note) best = i;
      const keys = Array.from({ length: notes.length }, (_, i) => i === best ? force : 0);
      const row = notes[best];
      const activeThumb = row.slot < 0 ? 0 : Math.min(1, thumbs.length - 1);
      const vecs = thumbs.flatMap((p, idx) => idx === activeThumb ? [
        100 * (row.x - p.x),
        100 * force * (tineY - (topY + .024) + .004),
        100 * (row.tipZ - p.z)
      ] : [0, 0, 0]);
      return keys.concat(vecs);
    });
}
