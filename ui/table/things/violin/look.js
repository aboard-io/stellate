// Generated from parts/look.js and the instrument's part list.
S88TableLook('violin', (() => {
'use strict';
const { path, draw, motions, handles, wear, outlets, frames } = {
 "draw": [
  {
   "of": "maple",
   "at": [0,0,0],
   "line": [
    [-17.75,2.95,-0.205],
    [-15.66176,2.95,-5.33],
    [-13.57353,2.95,-7.2775],
    [-11.48529,2.95,-8.0975],
    [-9.39706,2.95,-8.2],
    [-7.30882,2.95,-7.585],
    [-5.22059,2.95,-6.56],
    [-3.13235,2.95,-5.535],
    [-1.04412,2.95,-5.2275],
    [1.04412,2.95,-5.6375],
    [3.13235,2.95,-7.175],
    [5.22059,2.95,-9.225],
    [7.30882,2.95,-10.1475],
    [9.39706,2.95,-10.25],
    [11.48529,2.95,-9.635],
    [13.57353,2.95,-7.995],
    [15.66176,2.95,-5.6375],
    [17.75,2.95,-0.205]
   ],
   "radius": 0.13,
   "depth": 3.1,
   "piece": -1
  },
  {
   "of": "maple",
   "at": [0,0,0],
   "line": [
    [-17.75,2.95,0.205],
    [-15.66176,2.95,5.33],
    [-13.57353,2.95,7.2775],
    [-11.48529,2.95,8.0975],
    [-9.39706,2.95,8.2],
    [-7.30882,2.95,7.585],
    [-5.22059,2.95,6.56],
    [-3.13235,2.95,5.535],
    [-1.04412,2.95,5.2275],
    [1.04412,2.95,5.6375],
    [3.13235,2.95,7.175],
    [5.22059,2.95,9.225],
    [7.30882,2.95,10.1475],
    [9.39706,2.95,10.25],
    [11.48529,2.95,9.635],
    [13.57353,2.95,7.995],
    [15.66176,2.95,5.6375],
    [17.75,2.95,0.205]
   ],
   "radius": 0.13,
   "depth": 3.1,
   "piece": -1
  },
  {
   "of": "spruce",
   "at": [0,4.5,0],
   "arch": [
    [-17.75,0.205],
    [-15.66176,5.33],
    [-13.57353,7.2775],
    [-11.48529,8.0975],
    [-9.39706,8.2],
    [-7.30882,7.585],
    [-5.22059,6.56],
    [-3.13235,5.535],
    [-1.04412,5.2275],
    [1.04412,5.6375],
    [3.13235,7.175],
    [5.22059,9.225],
    [7.30882,10.1475],
    [9.39706,10.25],
    [11.48529,9.635],
    [13.57353,7.995],
    [15.66176,5.6375],
    [17.75,0.205]
   ],
   "rise": 1.3,
   "piece": -1
  },
  {
   "of": "maple",
   "at": [0,1.4,0],
   "arch": [
    [-17.75,0.205],
    [-15.66176,5.33],
    [-13.57353,7.2775],
    [-11.48529,8.0975],
    [-9.39706,8.2],
    [-7.30882,7.585],
    [-5.22059,6.56],
    [-3.13235,5.535],
    [-1.04412,5.2275],
    [1.04412,5.6375],
    [3.13235,7.175],
    [5.22059,9.225],
    [7.30882,10.1475],
    [9.39706,10.25],
    [11.48529,9.635],
    [13.57353,7.995],
    [15.66176,5.6375],
    [17.75,0.205]
   ],
   "rise": -1.4,
   "piece": -1
  },
  {
   "of": "maple",
   "at": [-20.5,6.3,0],
   "size": [25,2.4,3],
   "piece": 0
  },
  {
   "of": "ebony",
   "at": [-18,7.9,0],
   "size": [25,0.9,3.6],
   "piece": 1
  },
  {
   "of": "ebony",
   "at": [-31,8.1,0],
   "size": [4.5,1.2,3.1],
   "piece": 2
  },
  {
   "of": "maple",
   "at": [1.8,8.9,0],
   "size": [0.5,6,4.5],
   "piece": 3
  },
  {
   "of": "ebony",
   "at": [13.1,6.2,0],
   "size": [9,1.4,4.2],
   "piece": 4
  },
  {
   "of": "gut",
   "at": [0,0,0],
   "line": [
    [-31,8.7,-1.147],
    [1.8,11.9,-1.665],
    [13.1,6.9,-1.554]
   ],
   "radius": 0.043,
   "motion": {
    "channel": 0,
    "move": [0,0.06,0]
   },
   "piece": 5
  },
  {
   "of": "gut",
   "at": [0,0,0],
   "line": [
    [-31,8.7,-0.38233],
    [1.8,11.9,-0.555],
    [13.1,6.9,-0.518]
   ],
   "radius": 0.0385,
   "motion": {
    "channel": 1,
    "move": [0,0.06,0]
   },
   "piece": 6
  },
  {
   "of": "gut",
   "at": [0,0,0],
   "line": [
    [-31,8.7,0.38233],
    [1.8,11.9,0.555],
    [13.1,6.9,0.518]
   ],
   "radius": 0.0325,
   "motion": {
    "channel": 2,
    "move": [0,0.06,0]
   },
   "piece": 7
  },
  {
   "of": "springSteel",
   "at": [0,0,0],
   "line": [
    [-31,8.7,1.147],
    [1.8,11.9,1.665],
    [13.1,6.9,1.554]
   ],
   "radius": 0.0135,
   "motion": {
    "channel": 3,
    "move": [0,0.06,0]
   },
   "piece": 8
  },
  {
   "of": "horsehair",
   "at": [-1.8,11.8,-36.75],
   "rod": [0.2,73.5],
   "axis": "z",
   "motion": {
    "channel": 4,
    "move": [0,0,9]
   },
   "piece": 9
  },
  {
   "of": "maple",
   "at": [-1.8,14,-36.75],
   "rod": [0.4,73.5],
   "axis": "z",
   "motion": {
    "channel": 4,
    "move": [0,0,9]
   },
   "piece": 9
  },
  {
   "of": "ebony",
   "at": [-1.8,13,-36.75],
   "size": [1.2,2.2,1.6],
   "motion": {
    "channel": 4,
    "move": [0,0,9]
   },
   "piece": 9
  },
  {
   "of": "ebony",
   "at": [-1.8,13,36.75],
   "size": [1.2,2.2,1.6],
   "motion": {
    "channel": 4,
    "move": [0,0,9]
   },
   "piece": 9
  }
 ],
 "motions": {},
 "handles": [],
 "wear": {
  "low": {
   "channel": 0,
   "note": 55,
   "loss": 1
  },
  "middle": {
   "channel": 1,
   "note": 62,
   "loss": 1
  },
  "high": {
   "channel": 2,
   "note": 69,
   "loss": 1
  },
  "top": {
   "channel": 3,
   "note": 76,
   "loss": 1
  }
 },
 "outlets": [
  [0,4.5,0]
 ],
 "frames": [
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [0,1,4,1],
  [1,1,4,1],
  [1,1,4,1],
  [1,1,4,1],
  [1,1,4,1],
  [1,1,4,1],
  [1,1,4,1],
  [1,1,4,1],
  [2,1,4,1],
  [2,1,4,1],
  [2,1,4,1],
  [2,1,4,1],
  [2,1,4,1],
  [2,1,4,1],
  [2,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1],
  [3,1,4,1]
 ]
};
const half = Math.PI / 2;
const pinch = Object.values(wear || {}).find(q => q.count);
const bell = path?.at(-1).slice(0, 3);
const motion = key => typeof key === 'object' ? key : motions[key];

function value(t, m) {
  if (m.centre) {
    if (t.told.length) return t.eased(m.told) || 0;
    const v = t.v(m.dial);
    return Math.min(1, 8 * Math.abs(v)) * (.5 + .5 * v);
  }
  const live = m.channel != null ? t.more(m.channel) :
    m.raw ? t.told[m.told] : m.told != null ? t.eased(m.told) : 0;
  if (m.threshold != null) return +(live >= m.threshold);
  return (m.bias || 0) + (live || 0) * (m.gain ?? 1) +
    (m.dial ? (t.v(m.dial) - (m.rest || 0)) * m.factor : 0);
}

function pose(t, at, m) {
  if (!m) return at;
  if (m.vector != null) return at.map((x, i) => x + t.more(m.vector + i));
  const u = value(t, m);
  if (m.pivot) {
    const [x, y, z] = at.map((v, i) => v - m.pivot[i]);
    // Same order and handedness as K.turn * K.tip * K.roll.
    const rotate = (a, b, angle = 0) => {
      const c = Math.cos(u * angle), s = Math.sin(u * angle);
      return [c*a - s*b, s*a + c*b];
    };
    const [up, near] = rotate(y, z, m.roll);
    const [across, height] = rotate(x, up, m.tip);
    const [left, depth] = rotate(across, near, m.turn);
    return [left, height, depth].map((v, i) => v + m.pivot[i]);
  }
  return at.map((v, i) => v + (m.move?.[i] || 0) * u);
}

function along(f) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (b[3] >= f) return a.slice(0, 3).map((v, k) =>
      v + (b[k] - v) * (f - a[3]) / (b[3] - a[3]));
  }
  return bell;
}
function dents(t) {
  if (!pinch) return [];
  const list = t.lies.map(([, depth, at]) => [at / 100, depth]);
  for (let i = pinch.slot; i < pinch.slot + 2 * pinch.count; i += 2)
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
  if (q.arch) {
    // A strip between each pair of stations. The arch falls to the
    // rib on either side and flattens at the two ends.
    const mesh = { v: [], i: [] }, n = fine ? 16 : 6;
    q.arch.forEach(([x, w], i) => {
      const rise = q.rise * Math.sin(Math.PI * i / (q.arch.length - 1));
      for (let j = 0; j <= n; j++) {
        const u = 2*j/n - 1, a = mesh.v.length/8;
        const slope = 2 * rise * u / w, scale = Math.sign(q.rise) / Math.hypot(1, slope);
        mesh.v.push(x, rise * (1 - u*u), w*u, 0, scale, scale*slope, x, w*u);
        if (i && j) {
          const b = a - n - 1;
          const face = [a, b, b-1, a, b-1, a-1];
          mesh.i.push(...(q.rise > 0 ? face.reverse() : face));
        }
      }
    });
    return mesh;
  }
  if (q.size) return K.box(...q.size, Math.min(.15, ...q.size.map(v => v / 4)));
  if (q.line) {
    const points = fine ? q.line : q.line.filter((_, i) =>
      !i || i % (tiny ? 4 : 2) === 1 || i === q.line.length - 1);
    // Sweep the outboard loop in its own plane. The fixed normal in
    // K.tube would otherwise be parallel to both of its straight legs.
    const side = points.every(p => p[0] === points[0][0]);
    const line = side ? points.map(([x,y,z]) => [z,y,-x]) : points;
    const sides = fine ? 16 : 6;
    const run = damaged ? divide(line, .7) : line;
    const mesh = K.tube(run, q.radius, sides);
    if (q.depth) {
      for (let i = 1; i < mesh.v.length; i += 8) mesh.v[i] =
        run[0][1] + (mesh.v[i] - run[0][1]) * q.depth / (2*q.radius);
    }
    if (q.inlet) {
      let d = 0;
      const lengths = run.map((p, i) => {
        if (i) d += Math.hypot(...p.map((v, k) => v - run[i-1][k]));
        return d;
      });
      for (let i = 0; i < run.length; i++) {
        const scale = 1 + (q.inlet / q.radius - 1) * (1 - lengths[i] / d);
        for (let j = 0; j <= sides; j++) for (let k = 0; k < 3; k++) {
          const index = ((sides + 1) * i + j) * 8 + k;
          mesh.v[index] = run[i][k] + (mesh.v[index] - run[i][k]) * scale;
        }
      }
    }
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
  if (frames && t.told.length) {
    const row = frames[t.told[0]] || [], channels = [];
    for (let i = 0; i < row.length; i += 2) channels[row[i]] = row[i+1] * t.told[1];
    t = { ...t, more: i => channels[i] || 0 };
  }
  const fine = t.px > 7, tiny = t.px < 2.5;
  const damage = dents(t);
  draw.forEach((q, i) => {
    // Below 150 pixels, omit the narrow collars, stops and washers.
    if (tiny && q.rod && !q.colour && q.rod[1] < 1.3) return;
    if (bits != null && (q.piece < 0 || !(bits >> q.piece & 1))) return;
    const m = motion(q.motion);
    const [x, y, z] = pose(t, q.at, m), pos = { x, y, z };
    if (q.axis === 'x') pos.tip = -half + (q.angle || 0);
    if (q.axis === 'z') pos.roll = half;
    if (q.axis === 'y' && q.angle) pos.roll = q.angle;
    if (m) {
      const u = value(t, m);

      if (m.scale) pos.size = m.scale.map(v => 1 + v * u);
      if (q.stretch) pos.size = [1, 1 - m.move[1] * u / q.rod[1], 1];
    }
    let name = (fine ? 'near' : tiny ? 'tiny' : 'far') + i;
    if (damage.length && (q.line || q.rings) && !m?.scale) {
      for (const [at, depth] of damage)
        name += '/' + Math.round(at * 200) + '/' + Math.round(depth / 5);
    }
    const part = () => {
      if (!m?.roll && !m?.turn && !m?.tip) return P.part(name, q.of, q.colour, pos);
      const u = value(t, m);
      P.in({ x, y, z, roll: u*m.roll || 0, turn: u*m.turn || 0, tip: u*m.tip || 0 },
        () => P.part(name, q.of, q.colour, { ...pos, x: 0, y: 0, z: 0 }));
    };
    if (q.turn) P.in({ turn: q.turn }, part);
    else part();
  });
  if (bits == null) {
    for (const h of handles) if (h.shape) {
      const [x, y, z] = pose(t, h.at, motion(h.motion));
      P.part(h.shape, 'rubber', 'blue', { x, y, z });
    }
    if (!path) return;
    for (const [, depth, at] of t.lies) {
      const [x, y, z] = along(at / 100);
      P.part('mark', 'rubber', 'blue', { x, y, z, size: 1 + depth / 200 });
    }
  }
}

return {
  ends: { out: outlets },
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
    const grips = handles.map(h => ({
      dial: h.dial, by: h.by, at: pose(t, h.at, motion(h.motion))
    }));
    if (!path) return grips;
    t.lies.forEach((q, i) => grips.push({
      lies: i, at: along(q[2] / 100), way: v => along(v / 100)
    }));
    for (const at of [.1, .31, .5, .87, .99])
      grips.push({ part: 0, along: at, at: along(at), r: 26 });
    return grips;
  }
};
})());
