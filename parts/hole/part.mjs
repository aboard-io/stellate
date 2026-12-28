// The hole and its hinged finger stay on their parent when it breaks.
export function covers(shop, holes, path, t, start) {
  const { rod, draw, point } = shop;
  const body = draw.find(q => q.line && q.line.length > 2) || draw.find(q => q.line);
  for (const [index, hole] of holes.entries()) {
    if (!(hole.at > 0 && hole.at < 1)) throw Error('Hole outside the bore');
    const i = path.findIndex(v => v[3] >= hole.at);
    const a = path[i-1], b = path[i], f = (hole.at - a[3]) / (b[3] - a[3]);
    const place = a.slice(0, 3).map((v, j) => (v + f * (b[j] - v)) / 100);
    const r = hole.diameter / 2;
    const depth = t.wall + (t.bore + ((t.outlet ?? t.bore) - t.bore) * hole.at / start) / 2;
    const first = draw.length;
    rod(hole.of, place, r, depth + .0005, 'z');
    const hinge = [place[0], place[1] + .014, depth + .001];
    const press = { told: 13, threshold: index + 1, pivot: point(hinge), roll: .45 };
    rod('brass', [place[0], place[1], depth - .003], .001, .017, 'y');
    rod('brass', [place[0] - .005, hinge[1], depth - .001], .0025, .01, 'x');
    rod('brass', [place[0], place[1], depth + .008], .0012, .016, 'y', press);
    draw.at(-1).angle = -.45;
    rod('rubber', [place[0], place[1], depth + .007], r * 1.2, .003, 'z', press);
    for (const q of draw.slice(first)) q.piece = body.piece;
  }
}
