// Shared tooling. Coordinates are in cm. On the sloping deck +y is out of the plate and +z towards the player.
(function (root) {
'use strict';
// tools/blender/parts.py and hundred.py, in tenths of the skirt radius. Flutes, depth, body,
// insert (where fitted). A third coordinate gives the depth of the cut at that ring.
const profiles = {
  tall: [12, .85, [[10,0],[10,1.5],[9.4,2.1],[7.9,2.9],[7.35,4.4,.7],[6.95,11.2,1],[6.8,12.2,1],[6.3,12.6,.2],[0,12.6]], [[5.62,12.5],[5.2,12.8],[3.5,12.74],[3.3,12.62],[3.1,12.74],[0,12.74]]],
  dial: [0, 0, [[10,0],[10,1.6],[9.2,2.3],[7.3,3.6],[6.6,6],[6.2,11.2],[5.6,11.5],[0,11.5]], [[5,11.45],[4.5,11.75],[0,11.65]]],
  ring: [0, 0, [[10,0],[10,2.4],[9.2,3.1],[0,3.1]], [[7.9,3],[7.9,9.6],[7.75,10.6],[7,11.1],[0,11]]],
  knurl: [40, .42, [[10,0],[10,1.4],[9.7,2,1],[9.25,9.4,1],[9,10.5,1],[8.1,11],[0,11]], [[7.55,10.9],[7.55,11.3],[6.8,11.75],[3,11.95],[0,12]]],
  ribs: [18, .62, [[9.6,0],[9.6,1.6],[9.2,2.2,1],[8.3,11.6,1],[8,12.8,.8],[7.1,13.3],[5.9,13.2],[5,12.8],[0,12.7]]],
  lobes: [8, 1.2, [[10,0],[10,1.5],[9.5,2],[8.5,2.5,.2],[8.1,3.4,1],[7.65,10.2,1],[7.35,11.4,1],[6.4,11.9,.5],[4.6,11.8],[0,11.5]]],
  dome: [24, .5, [[10,0],[9.9,2],[9,2.7,1],[8.2,9.2,1],[7.5,10],[0,10]], [[7.6,9.9],[7,11],[5,12.5],[3,13.15],[0,13.4]]],
  bell: [48, .28, [[10,0],[10,2],[8,4,1],[7.5,10,1],[7,11],[5,12],[0,12.5]]],
  selector: [0, 0, [[8.7,0],[8.7,1.5],[7.9,2.3],[0,2.5]]]
};
const top = model => model === 'selector' ? 1 : Math.max(...(profiles[model][3] || profiles[model][2]).map(a => a[1])) / 10;
function grip(K, model, part, simple) {
  const [n, depth, body, cap] = profiles[model], h = top(model);
  if (part === 'mark') {
    const skirt = model === 'tall' || model === 'dial';
    const line = (w, y, a, b) => [K.box(w, .028, b - a, .008), K.at(0, y, -(a + b) / 2)];
    if (skirt) return K.join(line(.09, h + .01, .16, .50));
    // The painted index follows a domed or dished top.
    if (model === 'selector') return K.join(line(.10, h, .02, .91));
    const rings = cap || body, out = model === 'ring' ? 7 : model === 'knurl' ? 7.4 : model === 'dome' ? 7.6 : 8;
    const marks = [];
    for (let i = 1; i < rings.length; ++i) {
      const [a, ya] = rings[i - 1], [b, yb] = rings[i], l = Math.min(a, out), r = Math.max(b, 1.5);
      if (l <= r) continue;
      const y = u => (ya + (yb - ya) * (a - u) / (a - b)) / 10 + .014;
      marks.push([K.box(.105, .027, Math.hypot((l-r)/10, y(l)-y(r)) + .008, .004),
        K.mul(K.at(0, (y(l)+y(r))/2, -(l+r)/20), K.roll(Math.atan2(y(l)-y(r), (l-r)/10)))]);
    }
    return K.join(...marks);
  }
  const rings = part === 'cap' ? cap : body, sides = simple ? 14 : part === 'cap' || !n ? 40 : Math.max(40, n * (n > 30 ? 3 : 5));
  const m = K.lathe(rings.map(([r,y]) => [r / 10, y / 10]), sides);
  // The derivative of the flute belongs in the normal too. Otherwise the grip looks smooth at grazing incidence.
  if (!simple && n && part === 'body') for (let i = 0; i < m.v.length; i += 8) {
    const v = m.v, k = i / 8, ring = Math.floor(k / (2 * (sides + 1))) + k % 2;
    const [r,, f] = rings[ring]; if (!f) continue;
    const a = Math.PI * 2 * v[i + 6], b = n * (a + Math.PI / 2), d = f * depth * .5 / r;
    const scale = 1 - d * (1 - Math.cos(b)), slope = d * n * Math.sin(b);
    v[i] *= scale; v[i+2] *= scale; v[i+3] -= slope * Math.sin(a); v[i+5] += slope * Math.cos(a);
  }
  if (model !== 'selector') return m;
  const handle = K.box(.68, .82, 1.81, .105);
  for (let i = 0; i < handle.v.length; i += 8) handle.v[i] *= .72 + handle.v[i+2] * .38;
  return K.join([m], [handle, K.at(0, .58, -.13)]);
}

// A vector picture, assembled in runs of one ink. Each stroke is two triangles, including on the glass.
function print() {
  const v = [], i = [];
  const point = (x, y, z) => v.push(x, y, z, 0, 1, 0, x, z);
  const line = (x, z, a, b, w, y) => {
    const d = Math.hypot(a-x, b-z); if (!d) return;
    const u = (a-x) * w / (2*d), t = (b-z) * w / (2*d), n = v.length / 8;
    point(x-t-u*.5, y, z+u-t*.5); point(x+t-u*.5, y, z-u-t*.5);
    point(a-t+u*.5, y, b+u+t*.5); point(a+t+u*.5, y, b-u+t*.5);
    i.push(n,n+1,n+2,n+2,n+1,n+3);
  };
  const rect = (x, z, w, d, y) => {
    const n = v.length/8;
    for (const dz of [-d/2,d/2]) for (const dx of [-w/2,w/2]) point(x+dx,y,z+dz);
    i.push(n,n+1,n+2,n+2,n+1,n+3);
  };
  // A row viewed at a distance. Keep the raised fronts, the gaps, and the key lengths.
  const key = ({x,y,z,w,h,d}) => {
    rect(x,z,w,d,y+h/2);
    for (const [s,t] of [[0,1],[1,0],[-1,0],[0,-1]]) {
      const n = v.length/8;
      for (const k of [-1,1]) for (const j of [-1,1])
        v.push(x+(s+j*t)*w/2,y+k*h/2,z+(t-j*s)*d/2,s,0,t,j,k);
      i.push(n,n+1,n+2,n+2,n+1,n+3);
    }
  };
  const disc = (x, z, r, y, sides = 10) => {
    const n = v.length / 8;
    for (let j = 0; j < sides; ++j) {
      const a = 2*Math.PI*j/sides; point(x+r*Math.cos(a), y, z+r*Math.sin(a));
      if (j > 1) i.push(n,n+j-1,n+j);
    }
  };
  const word = (text, x, z, h, y, face, width = Infinity, anchor = 'middle') => {
    const glyph = root.S88Type.draw(text, { size: 40, track: .14, anchor, face });
    const sx = Math.min(h / 40, width / glyph.w), sy = h / 40;
    for (const path of root.S88Display.strokes(glyph.d)) for (let j = 2; j < path.length; j += 2)
      line(x + path[j-2]*sx, z + path[j-1]*sy, x + path[j]*sx, z + path[j+1]*sy, Math.min(h*.145, sx*7), y);
  };
  return { v, i, line, rect, disc, word, key };
}

// The side of the folded case follows the deck, including the change of rake at the key shelf.
// The fan starts at the rear foot, which sees the entire profile. Two inset end faces meet the long faces at a mitred bevel.
function extrusion(w, section, bevel) {
  const v = [], i = [], n = section.length;
  const edge = section.map(([z,y], j) => {
    const [a,b] = section[(j+1)%n], d = Math.hypot(a-z,b-y); return [(y-b)/d,(a-z)/d];
  });
  const inner = section.map(([z,y], j) => {
    const [a,b] = edge[j], [c,d] = edge[(j+n-1)%n], k = bevel/(1+a*c+b*d);
    return [z-k*(a+c), y-k*(b+d)];
  });
  const face = (points, nx, ny, nz) => {
    const base = v.length/8;
    points.forEach(([x,[z,y]],j) => {
      v.push(x,y,z,nx,ny,nz,z,y);
      if (j > 1) i.push(base,base+j-1,base+j);
    });
  };
  for (const sign of [-1,1]) face(inner.map(q => [sign*w/2,q]), sign,0,0);
  const X = w/2-bevel;
  for (let j = 0; j < n; ++j) {
    const k = (j+1)%n, [a,b] = edge[j], l = section[j], r = section[k];
    face([[-X,l],[X,l],[X,r],[-X,r]],0,b,a);
    for (const s of [-1,1]) face([[s*X,l],[s*X,r],[s*w/2,inner[k]],[s*w/2,inner[j]]],s,b,a);
  }
  return { v, i };
}
root.S88SynthParts = { profiles, top, grip, print, extrusion };
})(typeof window !== 'undefined' ? window : globalThis);
