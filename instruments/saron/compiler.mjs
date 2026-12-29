import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

const SCALE = [0, 2, 4, 5, 7, 9, 11];

export function reference(g) {
  const [tabuh] = g.all('mallet');
  const keys = g.all('bar').map(({ of, length, height }) => ({
    of, length, height, head: tabuh.of
  }));
  return { keys };
}

export function compile(parts, fit, g, shop) {
  const [trough] = g.all('frame'), [tabuh] = g.all('mallet'), keys = g.all('bar');
  if (!tabuh) throw Error('Supply a tabuh mallet');
  if (keys.length < 2) throw Error('Supply at least two bronze keys');

  const { width, height, depth, wall, of } = trough;
  const { add, block, box, rod, shaft, weigh } = shop;
  const halfW = width / 2, innerW = width - .16;
  const baseH = .022;

  // Solid 0 (stays on floor): stepped wide wooden plinth of the Javanese rancakan.
  block(of, [0, baseH / 2, 0], [width - .06, baseH, depth + .02]);
  block('brass', [0, baseH + .003, depth / 2 + .008], [width - .08, .005, .005]);
  block('brass', [0, baseH + .003, -depth / 2 - .008], [width - .08, .005, .005]);
  box(of, [0, (baseH + .006) / 2, 0], [width - .06, baseH + .006, depth + .02]);

  // Solids 1 & 2: left and right flared, stepped Javanese boat-prow end pieces with gilded trim.
  const endH = height - baseH + .035;
  for (const sx of [-1, 1]) {
    const x0 = sx * (innerW / 2 + .020);
    // Lower pedestal block (hollowed side cheek)
    block(of, [x0, baseH + .055, 0], [.032, .11, depth]);
    // Flared upper carved wing rising above the bars
    block(of, [x0 + sx * .022, baseH + .14, 0], [.028, .085, depth * .92]);
    block(of, [x0 + sx * .042, height + .018, 0], [.022, .048, depth * .78]);
    // Gilded brass ornamental ridge along each wing
    block('brass', [x0 + sx * .042, height + .044, 0], [.024, .006, depth * .80]);
    box(of, [x0 + sx * .020, baseH + endH / 2, 0], [.07, endH + .026, depth]);
  }

  // Solid 3: hollow wooden resonator trough walls, felt cushions, and brass keeper pins.
  const wallH = height - baseH - .01;
  const wallY = baseH + wallH / 2;
  for (const sz of [-1, 1]) {
    block(of, [0, wallY, sz * (depth / 2 - wall / 2)], [innerW, wallH, wall]);
    // Gold/brass decorative bead along upper trough side
    block('brass', [0, height - .022, sz * (depth / 2 + .002)], [innerW, .008, .005]);
    // Red felt cushion rails under the bar nodal points
    const inner = Math.min(...keys.map(k=>k.length))*.28-.008;
    block(of,[0,height-.016,sz*(depth/2-wall+inner)/2],[innerW,.012,depth/2-wall-inner]);
    block('redFelt',[0,height-.005,sz*(depth/2+inner)/2],[innerW,.010,depth/2-inner]);
  }
  // Dark resonance chamber floor inside the trough
  add('blackLacquer', [0, baseH + .004, 0], { size: point([innerW - .01, .004, depth - 2 * wall - .01]) });
  box(of, [0, wallY, 0], [innerW, wallH + .01, depth]);

  // Solids 4..10: 7 thick forged, arched-top bronze wilah bars (each breaks away individually!).
  const barY = height + .003;
  const span = innerW - .08;
  const notes = keys.map((b, i) => {
    if (parts[b.after] !== trough) throw Error('Key without trough');
    const x = (i / (keys.length - 1) - .5) * span;
    const midi = fit.low + (SCALE[i] ?? i);
    return { b, i, x, midi };
  });

  const outlets = [], voices = [];
  for (const row of notes) {
    const { b, i, x, midi } = row, stock = fit.data.keys[i];
    const mot = { channel: i, move: [0, -.12, 0] };
    // Heavy forged bronze bar with flat base + gently arched/beveled top crown
    block(b.of, [x, barY, 0], [b.width, b.height * .65, b.length], mot);
    block(b.of, [x, barY + b.height * .48, 0], [b.width * .72, b.height * .38, b.length * .96], mot);
    // Two iron/brass nodal mounting pins protruding slightly through the bar
    for (const sz of [-1, 1]) {
      const pz = sz * b.length * .28;
      rod('iron', [x, height - .006, pz], .0028, b.height + .018, 'y');
    }
    box(b.of, [x, barY, 0], [b.width + .002, .03, b.length + .004]);

    const ratio = speed(b.of, stock.of) * (stock.length / b.length) ** 2 * (b.height / stock.height);
    // HAND (Struck.cpp): higher damp = faster decay (higher material loss).
    const damp = (material(b.of).loss / material(stock.of).loss) ** .15;
    voices.push({
      note: midi, part: b.bank + b.index, channel: i,
      ratio: +ratio.toFixed(12),
      controls: { pos: hardness(tabuh, stock.head), damp }
    });
    outlets.push([x, barY + b.height, 0]);
  }

  // Solid 11: Traditional T-shaped wooden tabuh hammer (blue hammer head so what moves is blue)
  const mAt = [tabuh.x, barY + .095, tabuh.z];
  const mMot = { vector: notes.length };
  shaft(tabuh.stick, mAt, .0075, tabuh.length, 'z', mMot);
  // Cylindrical wooden hammer barrel mounted transversely along x
  rod(tabuh.of, [tabuh.x - .046, mAt[1], tabuh.z], tabuh.radius, .092, 'x', mMot, 'blue');
  weigh(tabuh.of, Math.PI * tabuh.radius * tabuh.radius * .092);
  box(tabuh.stick, [tabuh.x, mAt[1], tabuh.z + (tabuh.length-tabuh.radius) / 2],
    [.096, 2 * tabuh.radius, tabuh.length + tabuh.radius]);

  return fitted(fit.type, fit.model,
    { bars: keys.map(b => b.length) },
    outlets, voices,
    (note, force) => {
      let best = 0;
      for (let i = 0; i < notes.length; i++) if (notes[i].midi <= note) best = i;
      const keyCh = Array.from({ length: notes.length }, (_, i) => i === best ? force : 0);
      const row = notes[best];
      const vec = [
        100 * (row.x - tabuh.x),
        100 * force * (barY + .67*row.b.height + tabuh.radius - mAt[1]),
        100 * (-tabuh.z)
      ];
      return keyCh.concat(vec);
    });
}
