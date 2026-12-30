// MANY PARTS, ONE DRAW: how the Tape Table's room and the Table (ui/tape-room.js, ui/table/stand.js) put hundreds of parts on
// the screen with a handful of draw calls. WebGL 2, no library.
//
// All parts of one kind of thing are kept in one mesh, each corner marked with the number of its part. Where a part is, what
// it is made of and its colour stand in a small texture, written once a frame, and the vertex shader looks them up there. Two
// fans are the same mesh drawn twice in one call. A part that is not wanted this frame has no size, so nothing is built again
// when a lamp goes out; the mesh is made anew only when a part turns up that was never there before.
//
//   const batch = S88TapeBatch.make(gl)
//   batch.mesh({ v, i }) -> mesh       a shape (position, normal, uv: eight numbers a corner). mesh.drop() when it is done with
//   batch.set(solids, clear)           this frame's parts: [[mesh, matrix, material, colour, glow, texture, own, how], ...]
//                                      own: { kind, one }, whose part it is (none: the room's own). An optional batch name
//                                      groups different meshes in one draw without instancing. how: three more numbers for
//                                      the shader (PART.how). clear(material): is it seen through, and so drawn last?
//   batch.each(clear, pr, draw)        the groups that are clear, or are not: binds each and calls draw(go, texture); go() draws it
//   batch.end()                        its memory given back
//   S88TapeBatch.VERT                  GLSL for a vertex shader: readPart(), and then PART.at, .turn, .size, .mat, .col, .glow, .how,
//                                      .seed (another for each part), .who (its thing's `id`, -1 of none); along(p), a corner's place on the part, its longest side along x; board(p), the same with the broader of the others along y
//   S88TapeBatch.count(gl)             from now on gl.calls counts what is drawn with it
// Defines window.S88TapeBatch.
(function (root) {
'use strict';
const WIDE = 320, TEXELS = 6, NUMBERS = TEXELS * 4, CORNER = 12; // CORNER: numbers for each corner of the one mesh

const VERT = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in vec3 grain; layout(location=4) in float part;
uniform highp sampler2D parts; uniform int base, stride;
struct Part { mat3 turn; vec3 at, size; vec3 col, how; int mat, axis, second; float glow, seed, who; } PART;
vec4 partText(int i) { return texelFetch(parts, ivec2(i % ${WIDE}, i / ${WIDE}), 0); }
void readPart() {
  int i = (base + gl_InstanceID * stride + int(part + .5)) * ${TEXELS};
  vec4 a = partText(i), b = partText(i + 1), c = partText(i + 2), d = partText(i + 3), e = partText(i + 4), f = partText(i + 5);
  PART.turn = transpose(mat3(a.xyz, b.xyz, c.xyz)); PART.at = vec3(a.w, b.w, c.w);
  PART.size = vec3(length(PART.turn[0]), length(PART.turn[1]), length(PART.turn[2]));
  PART.col = d.rgb; PART.mat = int(floor(d.a + .5)); PART.glow = e.x; PART.how = e.yzw; PART.axis = int(f.x + .5); PART.seed = f.y; PART.who = f.z; PART.second = int(f.w + .5); }
/** a corner's own place on the part, in centimetres, x along the longest side of it: the way wood grows */
vec3 along(vec3 p) { vec3 o = p * PART.size; return PART.axis == 0 ? o : PART.axis == 1 ? o.yzx : o.zxy; }
/** the same, y along the broader of the other two sides and z through it: the way a board is cut */
vec3 board(vec3 p) { return vec3(p[PART.axis], p[PART.second], p[3 - PART.axis - PART.second]); }
/** and a way on the board as a way on the part */
vec3 unboard(vec2 d) { vec3 o = vec3(0.); o[PART.axis] = d.x; o[PART.second] = d.y; return o; }
`;

/** which way the grain runs at every corner: along u, and flat on the face */
function grainOf(v, idx) {
  const many = v.length / 8, out = new Float32Array(many * 3);
  for (let k = 0; k + 2 < idx.length; k += 3) {
    const [a, b, c] = [idx[k] * 8, idx[k + 1] * 8, idx[k + 2] * 8];
    const s = v[b + 7] - v[a + 7], t = v[c + 7] - v[a + 7], det = (v[b + 6] - v[a + 6]) * t - (v[c + 6] - v[a + 6]) * s;
    if (!det) continue;
    for (let j = 0; j < 3; ++j) {
      const d = ((v[b + j] - v[a + j]) * t - (v[c + j] - v[a + j]) * s) * Math.sign(det);
      for (const e of [a, b, c]) out[e / 8 * 3 + j] += d;
    }
  }
  for (let i = 0; i < many; ++i) {
    const n = [v[i * 8 + 3], v[i * 8 + 4], v[i * 8 + 5]], g = [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]];
    const off = g[0] * n[0] + g[1] * n[1] + g[2] * n[2];
    for (let j = 0; j < 3; ++j) g[j] -= off * n[j];
    const l = Math.hypot(...g), q = l > 1e-9 ? g.map(e => e / l) : Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0];
    out.set(q, i * 3);
  }
  return out;
}

/** how large a shape is, side by side */
const sizeOf = v => [0, 1, 2].map(k => { let lo = Infinity, hi = -Infinity; for (let i = k; i < v.length; i += 8) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); } return hi - lo; });

function make(gl) {
  const groups = new Map(), texIds = new WeakMap(); let numbers = 0, texSeq = 0, text = null, high = 0, data = new Float32Array(0), age = 0;
  const texKey = t => { if (!t) return ''; let id = texIds.get(t); if (!id) texIds.set(t, id = ++texSeq); return ' @' + id; };

  /** @param {{version:number,slots:Map<string,{mesh:{in:Set<unknown>}}>}} g */
  const clearSlots = g => {
    g.version++;
    for (const s of g.slots.values()) s.mesh.in.delete(g);
    g.slots.clear();
  };
  const mesh = shape => {
    const own = { number: ++numbers, v: shape.v, i: shape.i, grain: grainOf(shape.v, shape.i), size: sizeOf(shape.v), gone: false, in: new Set(), drop() { own.gone = true; for (const g of own.in) clearSlots(g); } };
    // Fixed-capacity vector displays. The indices and stroke normals stay
    // put. Only the occupied part of the vertex buffer needs rewriting.
    if (shape.strokes) {
      const scratch = new Float32Array(shape.v.length / 8 * CORNER);
      let used = shape.used;
      own.write = points => {
        const count = Math.min(points.length / 8, scratch.length / CORNER);
        const end = Math.max(used,count);
        for (let i = 0; i < end; i++) {
          const x = i < count ? points[i*8] : 0, z = i < count ? points[i*8+2] : 0;
          own.v[i*8] = own.v[i*8+6] = x;
          own.v[i*8+2] = own.v[i*8+7] = z;
        }
        for (const g of own.in) {
          const slot = g.slots.get(own.number + '.0');
          if (!slot || slot.start == null) continue;
          for (let i = 0; i < end; i++) {
            for (let j = 0; j < 8; j++) scratch[i*CORNER+j] = own.v[i*8+j];
            scratch[i*CORNER+8] = 1;
            scratch[i*CORNER+11] = slot.slot;
          }
          gl.bindBuffer(gl.ARRAY_BUFFER,g.corners);
          if (end) gl.bufferSubData(gl.ARRAY_BUFFER,slot.start*CORNER*4,scratch,0,end*CORNER);
        }
        used = count;
      };
    }
    return own;
  };

  /** all the parts of a group as one mesh, each corner marked with its part's number */
  const build = g => {
    const list = [...g.slots.values()].filter(s => !s.spare), corners = list.reduce((n, s) => n + s.mesh.v.length / 8, 0), edges = list.reduce((n, s) => n + s.mesh.i.length, 0);
    const v = new Float32Array(corners * CORNER), idx = new Uint32Array(edges); let at = 0, to = 0;
    for (const entry of list) {
      const { mesh:m, slot } = entry;
      entry.start = at;
      for (const k of m.i) idx[to++] = k + at;
      for (let i = 0; i < m.v.length / 8; ++i, ++at) {
        for (let j = 0; j < 8; ++j) v[at * CORNER + j] = m.v[i * 8 + j];
        for (let j = 0; j < 3; ++j) v[at * CORNER + 8 + j] = m.grain[i * 3 + j];
        v[at * CORNER + 11] = slot;
      }
    }
    if (!g.vao) { g.vao = gl.createVertexArray(); g.corners = gl.createBuffer(); g.edges = gl.createBuffer(); }
    gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.corners); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    [[3, 0], [3, 3], [2, 6], [3, 8], [1, 11]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, CORNER * 4, o * 4); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.edges); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    g.n = edges; g.built = g.slots.size;
  };
  const drop = g => { clearSlots(g); g.ones.clear(); if (g.vao) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.corners); gl.deleteBuffer(g.edges); } };

  const packed = new Float32Array(NUMBERS);
  let previous = [], dirty = new Uint8Array(0);
  const set = (solids, clear) => {
    ++age; const put = [];
    for (const g of groups.values()) { g.ones.clear(); if (!g.slots.size) g.built = -1; }
    for (const s of solids) {
      const saved = s.batch;
      if (s.fixed && saved && saved.version === saved.group.version && saved.groups === groups) {
        const g = saved.group;
        g.age = age;
        if (!g.ones.has(saved.who)) {
          saved.one.at = g.ones.size;
          g.ones.set(saved.who,saved.one);
        }
        put.push(saved);
        continue;
      }
      const [m, , mat, , , tex, own] = s, seen = clear(mat), key = (own ? own.batch || own.kind : tex ? 'texture ' + m.number : 'room') + texKey(tex) + (seen ? ' clear' : '');
      let g = groups.get(key); if (!g) groups.set(key, g = { version: 0, slots: new Map(), ones: new Map(), clear: seen, built: -1 });
      // A cast shares one draw but each singer has different meshes. Put
      // them side by side in the batch, keeping own.id for hit testing.
      const who = own && !own.batch ? own.one : 0; let one = g.ones.get(who); if (!one) g.ones.set(who, one = { at: g.ones.size, times: new Map() });
      // A keyboard shares its group with other moving parts. Count mesh
      // occurrences even on a hit (a missing key renumbers its neighbours).
      const nth = one.times.get(m) || 0;
      one.times.set(m, nth + 1);
      if (s.joint && saved && saved.group === g && saved.version === g.version &&
          saved.nth === nth && saved.who === who) {
        saved.one = one;
        g.age = age;
        put.push(saved);
        continue;
      }
      const name = m.number + '.' + nth;
      let part = g.slots.get(name);
      if (!part) { // (of what comes one after another, scratches or drops, room is kept for as many again, so that it is not all built anew for each)
        // Preserve the slot numbers used for grain and colour, but never
        // submit spare triangles for a keyboard of known size.
        m.in.add(g); for (let k = nth; k < (own?.batch || nth < 8 ? nth + 1 : nth * 2); ++k) g.slots.set(m.number + '.' + k, { mesh: m, slot: g.slots.size, spare: (s.joint || own?.exact) && k !== nth });
        part = g.slots.get(name);
      }
      if (part.spare) { part.spare = false; g.built = -1; }
      if (own?.batch) { g.compact = true; part.age = age; }
      g.tex = tex; g.age = age;
      const item = { group:g, one, slot:part.slot, s, who, groups, version:g.version, nth };
      if ((s.joint || s.fixed) && !own?.batch) s.batch = item;
      put.push(item);
    }
    let base = 0;
    for (const [key, g] of groups) {
      if (g.age !== age) { if (age - g.age > 600) { drop(g); groups.delete(key); } continue; } // (not seen for some ten seconds)
      // Cached rows retain their instance index, but counts are frame-local.
      for (const one of g.ones.values()) one.times.clear();
      // Retire replaced costumes and detail levels. Leaving zero-size
      // instances in this batch would still submit their triangles.
      if (g.compact) {
        let slot = 0;
        for (const [name, part] of g.slots) {
          if (part.age === age) part.slot = slot++;
          else {
            // Occurrences of a mesh are numbered from zero without gaps.
            if (name.endsWith('.0')) part.mesh.in.delete(g);
            g.slots.delete(name);
            g.built = -1;
          }
        }
      }
      if (g.built !== g.slots.size) build(g);
      g.stride = g.slots.size; g.base = base; base += g.stride * g.ones.size;
    }
    // ---- where each part is, and what it is made of
    const rows = Math.max(1, Math.ceil(base * TEXELS / WIDE)), pitch = WIDE * 4, size = rows * pitch;
    // Reuse the part texture only while every occupied slot stays put.
    // In particular, hiding a part must zero the slot it just left.
    let stable = previous.length === put.length && size <= data.length && !!text;
    for (let i = 0; i < put.length; i++) {
      const item = put[i], g = item.group;
      const offset = (g.base + item.one.at * g.stride + item.slot) * NUMBERS;
      if (stable && (previous[i].offset !== offset || (item.s.fixed || item.s.joint) && previous[i] !== item)) stable = false;
      item.offset = offset;
    }
    previous = put;
    if (data.length < size) { data = new Float32Array(size); dirty = new Uint8Array(rows); }
    else if (!stable) data.fill(0,0,size);
    dirty.fill(stable ? 0 : 1);
    for (const item of put) {
      const one = item.one.at, slot = item.slot, s = item.s, o = item.offset;
      if (stable) {
        if (item.revision === s.revision && item.matrix === s[1] && item.colour === s[3] && item.glow === s[4] &&
            item.material === s[2] && item.how === s[7]) continue;
      }
      const [m,M,mat,col,glow,,own,how] = s;
      for (let r = 0; r < 3; ++r) for (let c = 0; c < 4; ++c) packed[r * 4 + c] = M[c * 4 + r];
      packed[12] = col[0]; packed[13] = col[1]; packed[14] = col[2]; packed[15] = mat; packed[16] = glow;
      packed[17] = how?.[0] || 0; packed[18] = how?.[1] || 0; packed[19] = how?.[2] || 0;
      const x = m.size[0]*Math.hypot(M[0],M[1],M[2]), y = m.size[1]*Math.hypot(M[4],M[5],M[6]), z = m.size[2]*Math.hypot(M[8],M[9],M[10]);
      const a = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
      packed[20] = a;
      packed[23] = a === 0 ? (y >= z ? 1 : 2) : a === 1 ? (z >= x ? 2 : 0) : (x >= y ? 0 : 1);
      packed[21] = (slot * 7 + one * 3) % 61; packed[22] = own?.id ?? -1;
      // Ordinary parts may share a texture line with the keys. Compare
      // at texture precision before dirtying their neighbours.
      let j = 0;
      if (stable) while (j < NUMBERS && packed[j] === data[o+j]) j++;
      if (j < NUMBERS) {
        data.set(packed, o);
        dirty[Math.floor(o/pitch)] = dirty[Math.floor((o+NUMBERS-1)/pitch)] = 1;
      }
      if (s.fixed || s.joint) {
        item.revision = s.revision; item.material = mat; item.how = how;
        item.matrix = M; item.colour = col; item.glow = glow;
      }
    }
    gl.activeTexture(gl.TEXTURE3);
    if (rows > high) {
      if (text) gl.deleteTexture(text);
      high = rows + 4; text = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, text); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, WIDE, high);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else gl.bindTexture(gl.TEXTURE_2D, text);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (let i = 0; i < rows;) {
      if (!dirty[i]) { i++; continue; }
      const start = i++;
      while (i < rows && dirty[i]) i++;
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,start,WIDE,i-start,gl.RGBA,gl.FLOAT,data.subarray(start*pitch,i*pitch));
    }
    gl.activeTexture(gl.TEXTURE0);
  };

  const each = (clear, pr, draw) => {
    if (!text) return; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, text); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(pr.u('parts'), 3);
    for (const g of groups.values()) {
      if (g.age !== age || g.clear !== clear) continue;
      gl.uniform1i(pr.u('base'), g.base); gl.uniform1i(pr.u('stride'), g.stride); gl.bindVertexArray(g.vao);
      draw(() => gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, g.ones.size), g.tex);
    }
  };
  return { mesh, set, each, end() { previous = []; for (const g of groups.values()) drop(g); groups.clear(); if (text) gl.deleteTexture(text); text = null; high = 0; } };
}

/** what is drawn is counted, for the tests and for whoever adds a thing */
function count(gl) {
  gl.calls = 0;
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const was = gl[f].bind(gl); gl[f] = (...a) => { ++gl.calls; was(...a); }; }
}
root.S88TapeBatch = { VERT, make, count };
})(window);
