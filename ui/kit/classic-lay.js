// WHERE THINGS STAND ON A CLASSIC'S PANEL (docs/synths/ROUND-2.md, The shared layout). A face says what belongs together, and what
// its picture is; where each knob stands follows from that, twice: at a desk in the areas the face gives, and on a phone in one
// column 380 wide, the picture first and whole, then the programs, then the groups, wrapped. Nothing is ever beside the screen.
//
//   L.define(id, { name, face, ink, knob: a cap's colour, point, key: a text key's cap, lit: when it is on, keyInk, list: its programs,
//     groups: { ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 24 }], ...]], ... },   ('|' among them begins a new line, and '¦' does at a desk)
//     desk:  { w, h, draw: [x, y, w, h] of the picture, areas: [[x, y, w, h, ['ladder', 'loud filter']], ...], keys, programs, line, ... },
//     phone: { h: how high the picture is, order: ['ladder loud filter', ...], line, ... },
//     scene(G): a picture of ui/kit/scene.js's, S88Scene.make({ box: G.box, least: G.Z.finger / 2, ... }), or a face's own in body and over
//     body(P, face, G): the case, print(P, face, G), over(P, face, o, G), tick(box, track, face, hand, G) })
//       G is { phone, w, h, box: the picture's }: for what differs between the two
//   a control is [the unit's input, its name on the panel, { as, r, R: its r on a phone, w, h, names: it chooses, and says what, ... }]
//     as: 'knob' (none), 'key': on or off, its name in it, or GLYPH; 'keys' ({ keys: [[input, word, glyph]] }): several of those under one name; 'pick' ({ words, tips }): one of several keys; 'fader', 'slider', 'wheel' ({ back }), 'paddle'; 'place' ({ w, h }): room under its name for what the face draws there itself, G.places[input]
(function (root) {
'use strict';
const CL = () => root.S88Classics, PT = () => root.S88Parts, W = 380, EDGE = 10, WIDE = W - 2 * EDGE, gap = Z => (Z.finger > 40 ? 8 : 14);
/** type: a name's height in capitals (12 px of type is 8.7 of them). finger: the least a thing to press may be */
const SIZE = { desk: { type: 10.2, title: 10.2, finger: 36, r: 16 }, phone: { type: 10.2, title: 10.2, finger: 44, r: 20 } };
const sum = (l, f) => l.reduce((a, q) => a + f(q), 0), most = (l, f) => l.reduce((a, q) => Math.max(a, f(q)), 0);

/** what a control is called aloud: its group and its name, and an envelope's letters whole */
const LETTER = { A: 'ATTACK', D: 'DECAY', S: 'SUSTAIN', R: 'RELEASE' }, spoken = (title, [, label]) => (title && label && title !== label ? title + ' ' : '') + (LETTER[label] || label || title);
/** one control's room: { w, up, down (from its middle), put(x, y, to) } */
function cell(q, [k, label, o = {}], Z, phone) {
  const type = o.type || Z.type, long = t => PT().wide(t, type, 0.08), as = phone && o.as === 'paddle' ? 'key' : o.as, F = Z.finger;
  if (as === 'key') { const w = o.w || Math.max(F, long(label) + 14); return { w: w + 6, up: F / 2, down: F / 2, put: (x, y, to) => to.controls.push({ cap: q.key, lit: q.lit, ink: q.keyInk, onInk: q.litInk, type, ...o, as: 'key', k, label, x, y, w, h: F }) }; }
  if (as === 'pick') {
    const each = o.words.map(t => (o.each ? o.each : Math.max(F, long(t) + 16))), rows = phone && o.rows || 1, per = Math.ceil(each.length / rows), w = most(Array.from({ length: rows }, (_, r) => each.slice(r * per, r * per + per)), l => sum(l, x => x) + 4 * (l.length - 1)), h = rows * F + 4 * (rows - 1), head = label ? type + 7 : 0;
    return { w: Math.max(w, label ? long(label) : 0), up: h / 2 + head, down: h / 2, put: (x, y, to) => { if (label) to.words.push([label, x, y - h / 2 - 7, type]); o.words.forEach((t, i) => { const r = Math.floor(i / per), row = each.slice(r * per, r * per + per); to.picks.push({ cap: q.key, lit: q.lit, ink: q.keyInk, onInk: q.litInk, ...o, k, to: i, t, tip: (o.tips || o.words)[i], type, x: x - (sum(row, a => a) + 4 * (row.length - 1)) / 2 + sum(row.slice(0, i - r * per), a => a + 4), y: y - h / 2 + r * (F + 4), w: each[i], h: F }); }); } };
  }
  if (as === 'keys') {
    const each = o.keys.map(([, t]) => Math.max(F, long(t || '') + 12)), all = sum(each, x => x) + 4 * (each.length - 1), head = label ? type + 7 : 0;
    return { w: Math.max(all + 6, label ? long(label) + 6 : 0), up: F / 2 + head, down: F / 2, put: (x, y, to) => { if (label) to.words.push([label, x, y - F / 2 - 7, type]); let px = x - all / 2; o.keys.forEach(([key, t, glyph], i) => { to.controls.push({ cap: q.key, lit: q.lit, ink: q.keyInk, onInk: q.litInk, type, as: 'key', k: key, says: glyph ? '' : `${o.says} ${t}`, label: t, glyph, x: px + each[i] / 2, y, w: each[i], h: F }); px += each[i] + 4; }); } };
  }
  if (as === 'place') { const head = label ? type + 7 : 0, h = Math.max(F, o.h || 0); return { w: Math.max(o.w, long(label)) + 6, up: h / 2 + head, down: h / 2, put: (x, y, to) => { if (label) to.words.push([label, x, y - h / 2 - 7, type]); to.places[k] = [x - o.w / 2, y - h / 2, o.w, h]; } }; }
  if (as === 'wheel') return { w: Math.max(F, long(label) + 8), up: 51, down: 51 + type + 6, put: (x, y, to) => { to.wheels.push({ cap: q.wheel || q.knob, ...o, k, x, y }); to.words.push([label, x, y + 51 + type + 4, type]); } };
  if (as === 'fader' || as === 'slider') { const w = Math.max(o.w || 0, F, as === 'slider' ? long(label) + 6 : 0), h = o.h || 120; return { w, up: h / 2, down: h / 2, put: (x, y, to) => to.controls.push({ cap: q.fader || q.knob, type, ...o, as, k, label, x, y, w, h }) }; }
  if (as === 'paddle') return { w: Math.max(56, long(label) + 8), up: 54, down: 43 + type + 4, put: (x, y, to) => to.controls.push({ cap: q.key, ...o, type, as, k, label, x, y }) };
  const r = phone ? Math.max(Z.r, o.R || 0) : o.r || Z.r, w = Math.max(2 * r + 12, long(label) + 10), up = r + 7 + (o.names ? 14 : 0), down = r + type + 11;
  return { w, up, down, knob: true, put: (x, y, to) => to.controls.push({ model: o.names ? 'selector' : q.model || 'knurl', cap: q.knob, point: q.point, ...o, as: undefined, k, label, type, x, y, r, w, h: r + 7 + down, now: !!o.names }) };
}
/** cells in as many lines as they need in W, as even as they go: [{ row, per, even: in columns }]. SEGS: the pieces that begin a line */
const lines = (segs, w) => segs.flatMap(cells => { const l = wrapped(cells, w); return l.out.map(row => ({ row, per: l.per, even: l.even })); });
function wrapped(cells, w) {
  for (let n = 1; ; ++n) {
    const per = Math.ceil(cells.length / n), out = []; for (let i = 0; i < cells.length; i += per) out.push(cells.slice(i, i + per));
    if (per === 1 || out.every(l => sum(l, c => c.w) <= w + 0.5)) return { out, per, even: most(cells, c => c.w) <= w / per + 0.5 };
  }
}
const nat = (segs, w) => Math.min(w, most(segs, cells => { const l = wrapped(cells, w); return l.even && l.out.length > 1 ? w : most(l.out, x => sum(x, c => c.w)); })), count = g => most(g[1], s => s.length);
const HEAD = Z => Z.title + (Z.finger > 40 ? 14 : 12);
/** a group at X, Y in W: how high it is. With TO it is put there */
function group(g, x, y, w, Z, to, lead = 0) {
  const [title, segs] = g, l = lines(segs, w); let at = title ? HEAD(Z) : 0; if (to && title) to.titles.push([title, x, y, w]);
  for (const { row, per, even } of l) {
    const up = most(row, c => (c.knob ? Math.max(row === l[0].row ? lead : 0, c.up) : c.up)), down = most(row, c => c.down), more = (w - sum(row, c => c.w)) / row.length; let px = x;
    if (to) row.forEach((c, i) => { c.put(even ? x + w / per * (i + 0.5) : px + (c.w + more) / 2, y + at + up, to); px += c.w + more; });
    at += up + down + 6;
  }
  return at - 6;
}
/** groups beside each other in W; what is over is shared among them */
function row(list, x, y, w, Z, to) {
  const wide = list.map(g => Math.max(nat(g[1], w), g[0] ? PT().wide(g[0], Z.title, 0.16) + 4 : 0)), over = w - sum(wide, q => q) - gap(Z) * (list.length - 1), all = sum(list, count); const lead = most(list.flatMap(g => g[1][0].filter(c => c.knob)), c => c.up); let px = x, h = 0; // (the knobs of a row stand on one line)
  list.forEach((g, i) => { const own = wide[i] + over * count(g) / all; h = Math.max(h, group(g, px, y, own, Z, to, lead)); px += own + gap(Z); }); return h;
}
const packed = (list, Z) => { const out = []; let now = [], w = 0; for (const g of list) { const n = Math.max(nat(g[1], WIDE), g[0] ? PT().wide(g[0], Z.title, 0.16) : 0); if (now.length && w + gap(Z) + n > WIDE + 0.5) { out.push(now); now = []; w = 0; } now.push(g); w += n + (now.length > 1 ? gap(Z) : 0); } if (now.length) out.push(now); return out; };

const fresh = () => ({ controls: [], wheels: [], picks: [], words: [], titles: [], places: {} });
function made(id, q, phone) {
  const Z = { ...SIZE[phone ? 'phone' : 'desk'], ...(phone ? q.phone.size : q.desk.size) }, own = phone ? q.phone : q.desk, to = fresh(), of = k => { const g = q.groups[k]; if (!g) throw new Error(id + ': no group ' + k); const segs = [[]]; for (const c of g[1]) if (c === '|' || c === '¦') { if (c === '|' || !phone) segs.push([]); } else segs[segs.length - 1].push(cell(q, [c[0], c[1], { says: spoken(g[0], c), ...c[2] }], Z, phone)); return [g[0], segs]; };
  const G = { phone, places: to.places, w: phone ? W : own.w, h: own.h, Z, box: phone ? [0, 0, W, own.h] : own.draw }; let programs = null; if (q.scene) G.scene = q.scene(G);
  if (phone) {
    let y = own.h + 8; G.top = own.h; if (q.list) { programs = { form: 'phone', x: EDGE, y, w: WIDE, h: 44, cap: q.key, ink: q.keyInk, list: q.list, per: q.per || 6, of: q.name || id }; y += 44 + 12; }
    if (own.room) { G.room = y; y += own.room + 12; } // (what a face puts there itself)
    for (const l of own.order.flatMap(t => packed(t.split(' ').map(of), Z))) y += row(l, EDGE, y, WIDE, Z, to) + 14;
    G.h = Math.ceil(y);
  } else {
    if (q.list) programs = { form: 'desk', y: 7, h: 36, cap: q.key, ink: q.keyInk, lit: q.lit, onInk: q.litInk, list: q.list, per: q.per || 6, x: q.noName ? own.w - 20 - 40 * (q.per || 6) - 150 : 20, ...own.programs };
    G.over = [];
    for (const [x, y, w, h, rows] of own.areas) {
      const l = rows.map(t => t.split(' ').map(of)), tall = l.map(g => row(g, x, 0, w, Z)), over = h - sum(tall, t => t), gap = over / Math.max(1, l.length - (l.length > 1 ? 1 : 0)); let at = y; if (over < 0) G.over.push([rows.join('/'), Math.round(over)]);
      l.forEach((g, i) => { row(g, x, at, w, Z, to); at += tall[i] + Math.min(gap, 40); });
    }
  }
  const band = (x, y) => (own.bands || []).find(b => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]), T = (P, t, x, y, size) => { const d = P.word(t, x, y, { size, track: 0.08 }), b = band(x, y); return b ? `<g style="--pt-ink:${b[4]}">${d}</g>` : d; };
  return { face: q.face, w: G.w, h: G.h, long: phone, pen: root.S88Type.nib(Z.type), ink: q.ink, laneInk: q.laneInk, bands: own.bands, eyes: q.eyes, lay: G, made: q.made, controls: to.controls.concat((typeof own.controls === 'function' ? own.controls(G) : own.controls) || []), wheels: to.wheels, programs, keys: own.keys, line: typeof own.line === 'function' ? own.line(G) : own.line, jacks: own.jacks, voices: q.voices,
    tick: G.scene ? G.scene.tick : q.tick && ((box, track, face, hand) => q.tick(box, track, face, hand, G)),
    body: (P, face) => q.body(P, face, G) + (G.scene ? (phone || G.scene.light ? '' : P.plate(...G.box, '#22242a', 'satin', 4, 'cl-inset')) + G.scene.still(face) : ''),
    // (its name is over the page already, and the programs begin where it stood)
    print: (P, face) => to.titles.map(([t, x, y, w]) => P.word(t, x + 2, y + Z.title, { size: Z.title, track: 0.16, anchor: 'start', pen: 1.9 }) + P.line(x + 2, y + Z.title + 6, x + w - 2, y + Z.title + 6)).join('') + to.words.map(([t, x, y, size]) => T(P, t, x, y, size)).join('') + (q.print ? q.print(P, face, G) : ''),
    over: (P, face, o) => to.picks.map(c => pick(face, c)).join('') + (q.over ? q.over(P, face, o, G) : '') };
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** one key of several: C is { k, to, t: its word, tip, x, y, w, h, cap, ink, lit, onInk, type } */
const pick = (face, c) => { const q = face.module.knobs.find(x => x.node.endsWith('.i_' + c.k)); return CL().kit.key({ ...c, name: c.tip || c.t, on: Math.round(q.value) === c.to, attr: `data-cl-pick="${q.node}.${q.param}" data-to="${c.to}"` }); };
function define(id, q) {
  let desk = null, phone = null; // (made when it is first wanted: the letters it is measured in come after it)
  CL().lazy(id, () => desk || (root.S88Type.use(q.face, () => { desk = made(id, q, false); phone = made(id, q, true); }), Object.defineProperty(desk, 'small', { get: () => phone, enumerable: true })));
}
root.S88ClassicLay = { define, pick, esc, W };
})(typeof window !== 'undefined' ? window : globalThis);
