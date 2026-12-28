import { fitted, point, cm, material, speed } from './core.mjs';

// Half-widths along the two bouts, shared by ribs and arching.
const outline = [.02,.52,.71,.79,.8,.74,.64,.54,.51,.55,.7,.9,.99,1,.94,.78,.55,.02];

export function strung(parts, fit, g, shop, type, bodyDial, play) {
  const [rib] = g.all('rib'), belly = parts[rib.after];
  const { block, box, weigh, add } = shop;
  const base = .014, rim = base + rib.height;
  const { width, length } = belly;
  const edge = outline.map((v, i) => [length * (i / (outline.length - 1) - .5), width * v / 2]);
  for (const side of [-1, 1]) {
    const line = edge.map(([x, z]) => [x, base + rib.height/2, side*z]);
    add(rib.of, [0, 0, 0], { line: line.map(point), radius: cm(rib.wall), depth: cm(rib.height) });
    weigh(rib.of, length * 1.24 * rib.height * rib.wall);
  }
  let body = 1;
  for (const p of g.all('plate')) {
    const top = p === belly;
    const area = (fit.plate ?? .355) * (fit.width ?? .205);
    const stiffness = speed(p.of, top ? 'spruce' : 'maple') * p.wall/(top ? .003 : .004);
    body *= Math.sqrt(stiffness * area / (p.length*p.width));
    add(p.of, [0, top ? rim : base, 0], { arch: edge.map(point), rise: cm(top ? p.rise : -p.rise) });
    weigh(p.of, p.length * p.width * .7 * p.wall);
  }
  box(rib.of, [0, (rim + belly.rise)/2, 0], [length, rim + belly.rise, width]);
  const centre = p => [p.x, p.y, p.z];
  for (const p of g.all('anchor')) {
    const size = [p.width, p.height, p.depth];
    block(p.of, centre(p), size);
    box(p.of, centre(p), size);
  }
  const strings = g.all('string').sort((a, b) => a.note - b.note);
  const voices = strings.map((p, channel) => {
    const anchors = [p.from, p.over, p.to].map(id => parts[id]);
    if (!anchors.every(a => a?.type === 'anchor')) throw Error('A string needs three anchors');
    const line = anchors.map(a => [a.x, a.y + a.height/2,
      a.z + a.depth * .74 * (channel/Math.max(1, strings.length-1) - .5)]);
    const span = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
    add(p.of, [0, 0, 0], { line: line.map(point), radius: cm(p.diameter/2) },
      { channel, move: [0, .06, 0] });
    weigh(p.of, Math.PI * (p.diameter/2)**2 * (span(line[0], line[1]) + span(line[1], line[2])));
    shop.bounds(p.of, line, .001);
    const scale = Math.abs(anchors[1].x - anchors[0].x);
    const density = material(p.of).density;
    const ref = material(p.stock);
    const ratio = +(fit.length / scale).toFixed(12) * Math.sqrt(ref.density / density) *
      p.gauge / p.diameter;
    return { note: p.note, part: Object.keys(parts).find(id => parts[id] === p), channel, ratio: +ratio.toFixed(12) };
  });
  const controls = play(shop, strings.length, fit);
  for (const v of voices) v.controls = { ...controls, [bodyDial]: body };
  return fitted(type, fit.model, { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[0, rim, 0]], voices, (note, force) => {
      const active = voices.findLast(v => v.note <= note) || voices[0];
      return [...voices.map(v => v === active ? force : 0), force];
    });
}
