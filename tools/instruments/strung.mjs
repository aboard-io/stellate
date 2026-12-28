import { fitted, point, cm, material, speed } from './core.mjs';

const courses = g => g.all('string').sort((a, b) => a.note - b.note);
const span = (p, parts) => Math.abs(parts[p.over].x - parts[p.from].x);

export function reference(g, parts) {
  const [player] = [...g.all('pick'), ...g.all('bow')];
  return {
    player: player.of, at: player.at,
    plates: g.all('plate').map(({ of, wall, length, width }) => ({ of, wall, length, width })),
    strings: courses(g).map(p => ({ of: p.of, diameter: p.diameter, length: span(p, parts) }))
  };
}

export function pitch(p, length, ref) {
  return (ref.length/length) * (ref.diameter/p.diameter) *
    Math.sqrt(material(ref.of).density/material(p.of).density);
}

// Extra stations sample the opening without changing the outline.
function arch(p, cut) {
  const edge = p.outline.map((_, i) => i / (p.outline.length - 1));
  if (cut) for (let i = 0; i <= 40; i++)
    edge.push(.5 + (cut.x + cut.length * (i/40 - .5)) / p.length);
  return [...new Set(edge)].sort((a,b) => a-b).map(t => {
    const u = t * (p.outline.length-1), i = Math.floor(u);
    const w = p.outline[i]*(1-u+i) + (p.outline[i+1] ?? 0)*(u-i);
    const x = (t-.5)*p.length;
    const row = [x, w*p.width/2, p.rise*Math.sin(Math.PI*t)];
    if (cut) row.push(...cut.gap((x-cut.x)*2/cut.length));
    return point(row);
  });
}

export function strung(parts, fit, g, shop, bodyDial, play, cut) {
  const [rib] = g.all('rib'), belly = parts[rib.after];
  const { block, box, weigh, add } = shop;
  const base = g.all('plate').find(p => p !== belly).rise, rim = base + rib.height;
  const { width, length } = belly;
  const anchors = g.all('anchor');
  // Centre the whole instrument, including the head, on its Room origin.
  const ends = [...g.all('scroll'), ...g.all('headstock')];
  const left = Math.min(...anchors.map(p => p.x-p.width/2),
    ...ends.map(p => parts[p.after].x-p.length));
  const dx = -(length/2 + left)/2;
  const edge = arch(belly);
  for (const side of [-1, 1]) {
    const line = edge.map(([x, w]) => [cm(dx)+x, cm(base + rib.height/2), side*w]);
    add(rib.of, [0, 0, 0], { line, radius: cm(rib.wall), depth: cm(rib.height) });
    weigh(rib.of, length * 1.24 * rib.height * rib.wall);
  }
  let body = 1;
  for (const [i,p] of g.all('plate').entries()) {
    const top = p === belly, ref = fit.data.plates[i];
    const stiffness = speed(p.of, ref.of) * (p.wall/ref.wall);
    body *= Math.sqrt(stiffness * (ref.length/p.length) * (ref.width/p.width));
    const rows = arch({ ...p, outline: belly.outline }, top && cut);
    add(p.of, [dx, top ? rim : base, 0], { arch: rows, side: top ? 1 : -1 });
    // The inside of the box is in shadow, even under the Room lights.
    if (!top && cut) add('blackLacquer', [dx,base+.0001,0], {
      arch: rows.map(([x,w,h]) => [x,w,-h]), side: 1
    });
    weigh(p.of, (p.length*p.width*.7 - (top && cut ? cut.area : 0)) * p.wall);
  }
  box(rib.of, [dx, (rim + belly.rise)/2, 0], [length, rim + belly.rise, width]);
  for (const p of anchors) {
    const size = [p.width, p.height, p.depth], at = [dx+p.x,p.y,p.z];
    block(p.of, at, size);
    box(p.of, at, size);
  }
  const strings = courses(g);
  const voices = strings.map((p, channel) => {
    const ends = [p.from, p.over, p.to].map(id => parts[id]);
    if (!ends.every(a => a?.type === 'anchor')) throw Error('A string needs three anchors');
    const line = ends.map(a => [dx+a.x, a.y + a.height/2,
      a.z + a.depth * .74 * (channel/Math.max(1, strings.length-1) - .5)]);
    const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
    add(p.of, [0, 0, 0], { line: line.map(point), radius: cm(p.diameter/2) },
      { channel, move: [0, .06, 0] });
    weigh(p.of, Math.PI * (p.diameter/2)**2 * (dist(line[0], line[1]) + dist(line[1], line[2])));
    shop.bounds(p.of, line, .001);
    const ratio = pitch(p, span(p, parts), fit.data.strings[channel]);
    return { note: p.note, part: Object.keys(parts).find(id => parts[id] === p), channel, ratio };
  });
  const first = strings[0], bridge = parts[first.over];
  const controls = play(strings.length, dx, bridge, span(first, parts));
  for (const v of voices) v.controls = { ...controls, [bodyDial]: body };
  return fitted(fit.type, fit.model, { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[dx, rim, 0]], voices, (note, force) => {
      const active = voices.findLast(v => v.note <= note) || voices[0];
      return [...voices.map(v => v === active ? force : 0), force];
    });
}
