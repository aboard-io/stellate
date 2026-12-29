import { point, cm, material } from '../../tools/instruments/core.mjs';
import { span } from '../bridge/part.mjs';

export const courses = g => g.all('string').sort((a, b) => a.note - b.note);
export const measure = (p, parts) => ({ of: p.of, diameter: p.diameter, length: p.length ?? span(p, parts) });

export function pitch(p, length, ref) {
  return (ref.length/length) * (ref.diameter/p.diameter) *
    Math.sqrt(material(ref.of).density/material(p.of).density);
}

// A two-point wire can stand upright or run over a saddle. Grouped
// actions collect their corners into one breakable solid per bank.
export function wire(shop, p, line, channel, ref, corners, length = p.length) {
  const dist = (a,b) => Math.hypot(...a.map((x,i) => x-b[i]));
  const r = p.diameter/2;
  if (p.length && line.length === 2) {
    shop.shaft(p.of, line[0], r, p.length, 'y', { channel, move: [0,0,-.06] });
  } else {
    shop.add(p.of, [0,0,0], { line: line.map(point), radius: cm(r) }, { channel, move: [0,.06,0] });
    shop.weigh(p.of, Math.PI*r*r*line.slice(1).reduce((sum,b,i) => sum+dist(line[i],b),0));
  }
  if (corners) corners.push(...line.map(([x,y,z]) => [x,y,z-r]));
  else shop.bounds(p.of, line, Math.max(.001,r));
  return pitch(p, length, ref);
}

export function course(shop, p, parts, dx, channel, count, ref, lap = false) {
  const ends = [p.from, p.over, p.to].map(id => parts[id]);
  if (!ends.every(a => a?.type === 'anchor')) throw Error('A string needs three anchors');
  const line = ends.map(a => [dx+a.x, a.y + a.height/2,
    a.z + a.depth * (lap ? -.74 : .74) * (.5 - channel/Math.max(1, count-1))]);
  const ratio = wire(shop,p,line,channel,ref,null,span(p,parts));
  return { note: p.note, part: Object.keys(parts).find(id => parts[id] === p), channel, ratio };
}

export function stringFrame(voices, note, force) {
  const active = voices.findLast(v => v.note <= note) || voices[0];
  return [...voices.map(v => v === active ? force : 0), force];
}
