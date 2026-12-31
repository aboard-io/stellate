// Closed slab in the x,z plane. The control polygon runs counterclockwise.
// Round the outline, then sweep a quarter circle onto each face. The two
// cutaways make a fan from the centre invalid, so clip ears on the inset rim.
/**
 * @param {{ outline: ReadonlyArray<readonly [number, number]>; thickness: number; edge: number }} spec
 * @param {boolean} fine
 * @returns {{ v: number[]; i: number[] }}
 */
export function carved({ outline, thickness, edge }, fine) {
  /** @type {ReadonlyArray<readonly [number, number]>} */
  let rim = outline;
  for (let step = 0; step < (fine ? 3 : 2); step++) {
    /** @type {Array<[number, number]>} */
    const next = [];
    rim.forEach(([x, z], i) => {
      const [u, v] = rim[(i + 1) % rim.length] ?? [x, z];
      for (const f of [.25, .75]) next.push([x + (u - x) * f, z + (v - z) * f]);
    });
    rim = next;
  }
  const n = rim.length;
  /** @type {{ v: number[]; i: number[] }} */
  const mesh = { v: [], i: [] };
  /** @type {Array<[number, number]>} */
  const normals = rim.map((_, i) => {
    const [a, b] = rim[(i + n - 1) % n] ?? [0, 0];
    const [c, d] = rim[(i + 1) % n] ?? [0, 0];
    const l = Math.hypot(c - a, d - b);
    return [(d - b) / l, (a - c) / l];
  });
  /** @type {Array<[number, number]>} */
  const inset = rim.map(([x, z], i) => {
    const nr = normals[i] ?? [0, 0];
    return [x - edge * nr[0], z - edge * nr[1]];
  });
  /** @param {number} i @param {number} j @param {number} k */
  const cross = (i, j, k) => {
    const [a, b] = inset[i] ?? [0, 0];
    const [c, d] = inset[j] ?? [0, 0];
    const [x, z] = inset[k] ?? [0, 0];
    return (c - a) * (z - b) - (d - b) * (x - a);
  };
  const rest = rim.map((_, i) => i);
  /** @type {Array<[number, number, number]>} */
  const cap = [];
  while (rest.length > 2) {
    const m = rest.length;
    const ear = rest.findIndex((b, i) => {
      const a = rest[(i + m - 1) % m] ?? 0;
      const c = rest[(i + 1) % m] ?? 0;
      if (cross(a, b, c) <= 0) return false;
      return !rest.some(k => k !== a && k !== b && k !== c &&
        cross(a, b, k) >= 0 && cross(b, c, k) >= 0 && cross(c, a, k) >= 0);
    });
    if (ear < 0) throw Error('Invalid carved rim');
    cap.push([rest[(ear + m - 1) % m] ?? 0, rest[ear] ?? 0, rest[(ear + 1) % m] ?? 0]);
    rest.splice(ear, 1);
  }
  const steps = fine ? 3 : 1;
  for (const side of [-1, 1]) for (let j = 0; j <= steps; j++) {
    const a = (side < 0 ? j - steps : j) * Math.PI / (2 * steps);
    const h = (side < 0 ? edge : thickness - edge) + edge * Math.sin(a);
    const start = mesh.v.length / 8;
    inset.forEach(([x, z], i) => {
      const [nx, nz] = normals[i] ?? [0, 0];
      const c = Math.cos(a);
      mesh.v.push(x + edge * c * nx, h, z + edge * c * nz, nx * c, Math.sin(a), nz * c, x, z);
      if (start) {
        const u = start + i, v = start + (i + 1) % n;
        mesh.i.push(u - n, u, v, v, v - n, u - n);
      }
    });
    if (Math.abs(Math.sin(a)) === 1) for (const [u, v, w] of cap)
      mesh.i.push(start + u, start + (side < 0 ? v : w), start + (side < 0 ? w : v));
  }
  return mesh;
}

// With the soundboard upright, local +z points down. The pad bears on
// the rounded lower bout halfway through the slab. The blank's half-width
// and the control polygon both miss the tangent when the neck is raised.
/** @param {{piece:number, at:[number,number,number], outline?:[number,number][], thickness?:number, edge?:number}[]} draw
 * @param {number} tip Neck angle in degrees. Returns the seat in metres. */
export function lapSeat(draw, tip) {
  const body = draw.find(q => q.piece === -1 && q.outline);
  if (!body?.outline || !body.thickness || !body.edge) throw Error('Missing solid body');
  const { outline, thickness, edge, at: [x,y,z] } = body;
  const { v } = carved({ outline, thickness, edge }, true);
  const angle = tip * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  let low = Infinity, u = 0, w = 0;
  for (let i = 0; i < v.length; i += 8) {
    const a = v[i] ?? 0, b = v[i+2] ?? 0;
    const height = a*s - b*c;
    if (height < low) { low = height; u = a; w = b; }
  }
  return [(x+u)/100, (y+thickness/2)/100, (z+w)/100];
}
