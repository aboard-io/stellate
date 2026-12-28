// Generated from parts/look.js and the instrument's part list.
S88TableLook('INSTRUMENT', (() => {
'use strict';
const { path, buttons, travels, open, draw } = DESCRIPTION;
const names = ['FIRST', 'SECOND', 'THIRD', 'FOURTH'];
const down = (t, i) => {
  const v = t.v(names[i]);
  if (t.told.length) return t.eased(i === 3 ? 12 : i) || 0;
  return Math.min(1, 8 * Math.abs(v)) * (.5 + .5 * v);
};
const slide = t => (t.v('LENGTH') - 100) * open / 200;
const half = Math.PI / 2;
const bell = path.at(-1).slice(0, 3);
const lip = path[0].slice(0, 3);
const strap = draw.find(q => q.motion === 'bag' && q.colour);
const swell = t => .72 + .42 * (t.told[4] || 0);
const end = draw.find(q => q.motion === 'slide')?.line;
const nose = end && end[Math.floor(end.length / 2)];

function along(f) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (b[3] >= f) return a.slice(0, 3).map((v, k) =>
      v + (b[k] - v) * (f - a[3]) / (b[3] - a[3]));
  }
  return bell;
}
function dents(t) {
  const list = t.lies.map(([, depth, at]) => [at / 100, depth]);
  for (let i = 6; i < 12; i += 2)
    if (t.told[i + 1]) list.push([t.told[i], t.told[i + 1]]);
  return list;
}

// Only damaged meshes need intermediate rings on their straight runs.
function divide(rows, spacing) {
  const out = [rows[0]];
  for (let i = 1; i < rows.length; ++i) {
    const a = rows[i-1], b = rows[i];
    const n = Math.max(1, Math.ceil(Math.hypot(...b.map((v,k) => v-a[k])) / spacing));
    for (let j = 1; j <= n; ++j) out.push(b.map((v,k) => a[k]+(v-a[k])*j/n));
  }
  return out;
}

function shape(K, q, fine, damaged = false, tiny = false) {
  if (q.size) return K.box(...q.size, .15);
  if (q.line) {
    const points = fine ? q.line : q.line.filter((_, i) =>
      !i || i % (tiny ? 4 : 2) === 1 || i === q.line.length - 1);
    // Sweep the outboard loop in its own plane. The fixed normal in
    // K.tube would otherwise be parallel to both of its straight legs.
    const side = points.every(p => p[0] === points[0][0]);
    const line = side ? points.map(([x,y,z]) => [z,y,-x]) : points;
    const sides = fine ? 16 : 6;
    const mesh = K.tube(damaged ? divide(line, .7) : line, q.radius, sides);
    mesh.i.length -= 6 * sides;
    return side ? K.join([mesh, K.turn(half)]) : mesh;
  }
  if (q.rings) {
    const n = q.rings.length;
    const rings = q.rings.filter((_, i) => {
      if (fine || i === 0 || i === n - 1) return true;
      if (n < 20) return !tiny || i % 3 === 2;
      return i % (tiny ? 8 : 6) === 0 || Math.abs(i - (n-1)/2) < 3;
    });
    return K.lathe(damaged ? divide(rings, .7) : rings, fine ? 40 : tiny ? 8 : 12);
  }
  const [r, h] = q.rod, e = Math.min(.07, r / 4, h / 4);
  if (!fine) {
    const wall = [[r, 0], [r, h]];
    if (q.colour || r > 1) wall.push([.001, h]);
    return K.lathe(wall, tiny ? 5 : 6);
  }
  return K.lathe([[.001, 0], [r-e, 0], [r, e],
    [r, h-e], [r-e, h], [.001, h]], r < .6 ? 10 : 18);
}

function render(P, t, bits) {
  const fine = t.px > 7, tiny = t.px < 2.5;
  const damage = dents(t);
  draw.forEach((q, i) => {
    // Below 150 pixels, omit the narrow collars, stops and washers.
    if (tiny && q.rod && !q.colour && q.rod[1] < 1.3) return;
    if (bits != null && (q.piece < 0 || !(bits >> q.piece & 1))) return;
    const [x, y, z] = q.at, pos = { x, y, z };
    if (q.axis === 'x') pos.tip = -half;
    if (q.axis === 'z') pos.roll = half;
    const m = q.motion;
    if (typeof m === 'number') {
      pos.y -= travels[m] * down(t, m);
      if (q.of === 'springSteel' && q.axis === 'y') pos.size = [1, 1 + travels[m] * down(t, m) / q.rod[1], 1];
    }
    if (m === 'slide') pos.x += slide(t);
    if (m === 'bag') pos.size = [1, 1, swell(t)];
    if (m === 'upper' || m === 'lower') {
      const gap = .22 * (1 - t.at('LIPS') / 100) + .25 * (t.eased(3) || 0);
      pos.y += m === 'upper' ? gap : -gap;
    }
    let name = (fine ? 'near' : tiny ? 'tiny' : 'far') + i;
    if (damage.length && (q.line || q.rings) && m !== 'bag') {
      for (const [at, depth] of damage)
        name += '/' + Math.round(at * 200) + '/' + Math.round(depth / 5);
    }
    P.part(name, q.of, q.colour, pos);
  });
  if (bits == null) {
    if (nose) P.part('pull', 'rubber', 'blue', { x: nose[0]+slide(t), y: nose[1], z: nose[2] });
    for (const [, depth, at] of t.lies) {
      const [x, y, z] = along(at / 100);
      P.part('mark', 'rubber', 'blue', { x, y, z, size: 1 + depth / 200 });
    }
  }
}

return {
  ends: { out: [bell] },
  members: true, // use the actual detached members, including the thin bell
  shapes(K) {
    const list = { pull: K.box(1.9, 2.6, 2, .32), mark: K.box(1, 1.8, 1.8, .2) };
    draw.forEach((q, i) => { list['far' + i] = shape(K, q, false); });
    return list;
  },
  more(K, name) {
    const [id, ...marks] = name.split('/');
    const q = draw[+id.replace(/^\D+/, '')];
    const mesh = shape(K, q, id.startsWith('near'), marks.length > 0, id.startsWith('tiny'));
    if (!marks.length) return mesh;
    // Subdivide straight runs through a dent, then pinch the opposing walls.
    mesh.transient = true;
    const v = mesh.v;
    for (let j = 0; j < marks.length; j += 2) {
      const [x, y, z] = along(marks[j] / 200);
      for (let i = 0; i < v.length; i += 8) {
        const upright = q.axis === 'y';
        const dx = q.line ? v[i] - x : v[upright ? i : i+1] + q.at[0] - x;
        const dy = q.line ? v[i+1] - y : (upright ? v[i+1] : -v[i]) + q.at[1] - y;
        const dz = v[i+2] + q.at[2] - z;
        const distance = q.rings?.length > 20 && Math.abs(z-q.at[2]) < 1 ?
          (upright ? dy*dy : dx*dx) : dx*dx + dy*dy + dz*dz;
        const amount = Math.max(0, 1 - distance / 8);
        v[i + (q.line ? 1 : 0)] += (q.line ? -dy : upright ? -dx : dy) * marks[j+1] * .05 * amount;
      }
    }
    return mesh;
  },
  draw: (P, t) => render(P, t),
  piece: (P, b, t) => render(P, t, b.parts),
  grips(t) {
    const grips = buttons.map(([x, y, z], i) => ({
      dial: names[i], at: [x, y - travels[i] * down(t, i), z], by: [0, -travels[i] * 2, 0]
    }));
    if (nose) grips.push({ dial: 'LENGTH', at: [nose[0]+slide(t), nose[1], nose[2]],
      by: [open * .03, 0, 0] });
    if (draw.some(q => q.motion === 'upper')) grips.push({ dial: 'LIPS', at: lip, by: [0, 3, 0] });
    if (strap) {
      const [x, y, z] = strap.at, [[r, a], [, b]] = strap.rings;
      grips.push({ dial: 'BREATH', at: [x + (a+b)/2, y, z + r * swell(t)],
        by: [0, -2 * r, 0] });
    }
    t.lies.forEach((q, i) => grips.push({
      lies: i, at: along(q[2] / 100), way: v => along(v / 100)
    }));
    for (const at of [.1, .31, .5, .87, .99])
      grips.push({ part: 0, along: at, at: along(at), r: 26 });
    return grips;
  }
};
})());
