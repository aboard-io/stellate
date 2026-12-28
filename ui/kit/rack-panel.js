// THE PACKED PANELS of the Matrix Cabinet (docs/MATRIX-CABINET.md): one rule that lays out any module from its jacks and its
// controls, and draws it with the rendered parts (ui/kit/parts.js) and our own lettering (ui/kit/lettering.js).
//
//   P.spec(m, o)          what a module of S88Racks.rackOf has to be drawn: {name, a, b, c}; o: {g, types, corded, dial}
//   P.pack(spec)          where everything goes: {W, items, heads, slots}. Pure, and kept: it runs in node too
//   P.html(spec, o)       that as markup; o: {at (its place in the row), sel, job, reading, jack, lamps (its own), style}
//   P.picture(rows, looks, wires)   the same packing in a few shapes, for the small pictures of a patch
//   P.HIGH, STRIP, PANEL  a panel's height with its matrices, a matrix's, the panel's between them
//
// The rule. A module is as wide as its slots (PITCH each, in steps of GRID). Its controls stand in rows from edge to edge: the
// main knobs first and largest, then what belongs to them, the sliders in one bank below, a jack with a cord in it last. Each
// row's knobs are as large as their cell. Only if a knob would be under 30 px, a name not fit, or a blank strip be left
// between rows, is the module a step wider.
(function (root) {
'use strict';
if (!root.S88Parts && typeof require === 'function') require('./parts.js');
const PT = root.S88Parts, T = root.S88Type, F = () => root.S88RackFaces, HW = () => root.S88HwControls, X = () => root.S88RackMatrix;
const { RING, UNDER, LABEL, SMALL, STRIP, LINE, TOP, REST, N } = PT, GRID = 22, PITCH = 14, HEAD = 15, BODY = 280, FOOT = 12, PANEL = HEAD + BODY + FOOT, HIGH = STRIP * 2 + PANEL, EDGE = 2, NAME = 5, RMIN = 15;
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** how a row's names are set so that the longest fits W: as drawn, or a little closer; null when neither does, and the row has to be wider */
const SETS = [[LABEL, 0.26, 1], [5, 0.2, 1]], TITLES = [[6.8, 0.3, 1], [6.2, 0.22, 1], [5.2, 0.16, 1]];
const fit = (names, w, sets = SETS) => sets.find(([size, track, wide]) => names.every(t => T.draw(t, { size, track, wide }).w <= w)) || null;

// ======================================================================= what a module has
/** o: g the graph (its matrix says which side a jack's slots are on), types, corded: the jacks with a cord in them, dial(m, knob): its dial */
function spec(m, o) {
  const set = (o.g.matrix && o.g.matrix.set) || {}, side = s => m.jacks.filter(j => (o.g.matrix ? X().sidesOf(o.g, j.dir, j.node, j.port) : 'b').includes(s)).map(j => { const key = `${s}|${j.dir}|${j.node}|${j.port}`; return { name: j.name, out: j.dir === 'out', line: set[key] || 0, key }; });
  const c = m.knobs.map(knob => { const dial = o.dial(m, knob); return { name: knob.name, kind: dial.kind === 'choice' ? 'knob' : dial.kind, knob, dial, ends: dial.names ? null : [F().short(dial.min, dial.unit), F().short(dial.max, dial.unit)] }; });
  for (const j of m.jacks) if (o.corded && o.corded.has(j)) c.push({ name: j.name, kind: 'jack', jack: j });
  return { name: m.name, m, a: side('a'), b: side('b'), c, keys: /^KEYBOARD/.test(m.name), staged: ((F().of(m) || {}).lamps || []).some(l => l[1] === 'stage') };
}

// ======================================================================= the packing
const MAIN = /^(TUNE|WIDTH|CUTOFF|FREQ|FREQUENCY|RES)$/, AFTER = [/^FINE/, /^RATE/, /^PWM/, /^RES CV/, /^F CV/, /^FM/];
const rank = n => { const i = AFTER.findIndex(r => r.test(n)); return i < 0 ? 99 : i; };
const split = (list, cols) => { const rows = Math.ceil(list.length / cols), out = []; for (let i = 0, at = 0; i < rows; ++i) { const n = Math.ceil((list.length - at) / (rows - i)); out.push(list.slice(at, at + n)); at += n; } return out; };
const unit = n => { const m = /^(.*\D) ?(\d)$/.exec(n); return m ? [m[1].trim(), +m[2]] : [n, 0]; };
const PHASES = ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'];

/** the ways the knobs and switches may stand: lists of rows */
function ways(list) {
  const out = [], units = [...new Set(list.map(c => unit(c.name)[1]))], pairs = units.length === 2 && !units.includes(0) && list.length > 2 && units.every(u => list.filter(c => unit(c.name)[1] === u).length === list.length / 2);
  if (!list.length) return [[]];
  if (pairs) { // two of the same: one beside the other, or one under the other
    const [a, b] = units.map(u => list.filter(c => unit(c.name)[1] === u)); out.push(a.map((c, i) => [c, b[i]])); out.push([...a, ...b].map(c => [c])); return out;
  }
  const main = list.filter(c => MAIN.test(c.name)), rest = list.filter(c => !MAIN.test(c.name)).map((c, i) => [c, i]).sort((a, b) => rank(a[0].name) - rank(b[0].name) || a[1] - b[1]).map(x => x[0]);
  if (main.length === 2 && rest.length) for (let c = 2; c <= 4; ++c) out.push([main, ...split(rest, c)]);
  if (main.length !== 2 || list.length > 8) for (let c = 1; c <= Math.max(6, Math.ceil(list.length / 2)); ++c) if (c <= list.length) out.push(split([...main, ...rest], c));
  return out;
}
/** the sliders in banks: [{head, list, names}], the envelopes one each */
function banks(list) {
  if (!list.length) return [];
  const env = [...new Set(list.map(c => unit(c.name)[1]))].sort();
  if (list.every(c => PHASES.includes(unit(c.name)[0])) && list.length === 4 * env.length && env.every(n => PHASES.every(k => list.some(c => c.name === (n ? k + ' ' + n : k))))) return env.map(n => ({ head: n ? 'ENV ' + n : '', list: PHASES.map(k => list.find(c => c.name === (n ? k + ' ' + n : k))), names: PHASES }));
  const w = list.map(c => c.name.split(' ')), end = w.length > 3 && w[w.length - 1][0] === 'MASTER' ? w.pop() : null, many = list.length > 1, last = many && w.every(x => x.length > 1 && x[x.length - 1] === w[0][w[0].length - 1]), first = many && w.every(x => x.length > 1 && x[0] === w[0][0]);
  const bank = { head: last ? w[0][w[0].length - 1].replace('LVL', 'LEVELS') : first ? w[0][0] : '', list, names: w.map(x => (last ? x.slice(0, -1) : first ? x.slice(1) : x).join(' ')).concat(end ? end.join(' ') : []) }; // (a mix's MASTER stands after its levels)
  if (list.length <= 10) return [bank]; // (more than ten stand in two banks)
  const half = Math.ceil(list.length / 2); return [0, half].map(i => ({ ...bank, list: list.slice(i, i + half), names: bank.names.slice(i, i + half) }));
}

const kept = new Map();
function pack(m) {
  const key = JSON.stringify([m.name, m.a.map(s => s.name), m.b.map(s => s.name), m.keys, m.c.map(c => [c.name, c.kind, c.ends])]); let q = kept.get(key);
  if (!q) { q = place(m); if (kept.size > 400) kept.clear(); kept.set(key, q); }
  // (the places are the same for the same parts; what stands in them is this module's own)
  return { ...q, items: q.items.map(p => ({ ...p, c: p.c < 0 ? { kind: 'keys', name: '' } : m.c[p.c] })), slots: q.slots.map(s => ({ ...s, ...m[s.side][s.i] })) };
}
function place(m) {
  const n = Math.max(m.a.length, m.b.length), least = Math.max(2 * GRID, Math.ceil((n * PITCH) / GRID) * GRID), words = TITLES.map(([size, track]) => T.draw(m.name, { size, track }).w + 3), from = Math.max(least, Math.ceil(words[words[1] > least + GRID ? 2 : 1] / GRID) * GRID); let best = null;
  for (const loose of [false, true]) for (let W = from; !best && W < from + (loose ? 90 : 10) * GRID; W += GRID) best = arrange(m, W, loose);
  const { W } = best, items = [], heads = []; let y = HEAD;
  for (const r of best.rows) {
    const inner = W - 2 * EDGE - (r.gutter || 0); let x = EDGE + (r.gutter || 0);
    if (r.head) { let hx = EDGE; for (const [t, k] of r.head) { const w = (W - 2 * EDGE) * k; heads.push({ text: t, x: hx + 3, w: w - 6, y: y + 6.5 }); hx += w; } }
    if (r.cols) r.cells.forEach((c, i) => heads.push({ text: /\d+$/.exec(c.name)[0], x: x + inner * (i + 0.5) / r.cells.length, y: y + 6.5, middle: true }));
    if (r.side) heads.push({ side: r.side, x: EDGE + 2, y: y + r.off, h: r.h - r.off, ends: r.ends });
    r.cells.forEach((c, i) => { const w = inner / r.cells.length; items.push({ c: m.c.indexOf(c), name: r.names ? r.names[i] : c.name, x, y: y + r.off, w, h: r.h - r.off, r: r.r, set: r.set, kind: c.kind, bare: r.bare }); x += w; });
    y += r.h;
  }
  const strip = side => m[side].map((_, i) => ({ side, i, x: W * (i + 0.5) / m[side].length, w: W / m[side].length }));
  return { W, items, heads, least, slots: [...strip('a'), ...strip('b')] };
}

/** the best rows for a width, or null when it is too narrow for them (or, unless LOOSE, too wide) */
function arrange(m, W, loose) {
  const inner = W - 2 * EDGE, jacks = m.c.filter(c => c.kind === 'jack'), knobs = m.c.filter(c => c.kind === 'knob' || c.kind === 'switch'), fixed = [];
  let list = knobs, sliders = m.c.filter(c => c.kind === 'slider');
  const row = k => m.c.filter(c => c.kind !== 'jack' && new RegExp('^' + k + ' ?\\d+$').test(c.name)), table = ['A', 'B', 'C', 'D'].map(k => [k, row(k)]).filter(([, r]) => r.length > 3 && r.every(c => c.kind === 'slider')), low = table.length > 3 ? 40 : 58;
  for (const [k, cells] of table) { const top = k === table[0][0]; sliders = sliders.filter(c => !cells.includes(c)); fixed.push({ cells, bare: true, side: k, ends: cells[0].ends, gutter: 15, cols: top, off: top ? 9 : 0, min: low + (top ? 9 : 0), slide: true }); }
  const levels = knobs.filter(c => /^LEVEL \d$/.test(c.name)), ons = knobs.filter(c => /^ON \d$/.test(c.name));
  if (levels.length === 8 && ons.length === 8) { // eight channels: two rows of four, each over its switches, as the two mixes have them
    list = knobs.filter(c => !levels.includes(c) && !ons.includes(c));
    for (const k of [0, 4]) { fixed.push({ cells: levels.slice(k, k + 4), off: 0 }); fixed.push({ cells: ons.slice(k, k + 4), off: 0, low: true }); }
  }
  const bank = banks(sliders), across = bank.length > 1 ? [1, 2].filter(k => bank.length % k === 0) : [1], sets = [];
  for (const rows of ways(list)) for (const k of across) {
    const all = [...fixed.map(r => ({ ...r })), ...rows.map(cells => ({ cells, off: 0, low: cells.every(c => c.kind === 'switch') }))]; let ok = true;
    for (let i = 0; i < bank.length; i += k) { const g = bank.slice(i, i + k), cells = g.flatMap(b => b.list); if (inner / cells.length < (cells.length <= 2 ? 19 : 24)) ok = false; all.push({ cells, names: g.flatMap(b => b.names), head: g[0].head ? g.map(b => [b.head, 1 / k]) : null, off: g[0].head ? 9 : 0, min: 76, slide: true }); }
    if (m.keys) all.push({ cells: [{ kind: 'keys', name: '' }], off: 2, min: 150, slide: true });
    for (const cells of split(jacks, Math.max(1, Math.floor(inner / 34)))) if (cells.length) { all.push({ cells, off: 0, jack: true, min: 32 }); if (inner / cells.length < 30) ok = false; }
    if (!ok) continue;
    const max = all.some(r => r.slide) ? 25 : 32, need = r => (r.min ? r.min : r.low ? 40 : 2 * r.r + RING + UNDER + 3);
    for (const r of all) if (!r.min && !r.low) { r.r = Math.min(max, (inner / r.cells.length - 2 * RING - 1) / 2); if (r.r < RMIN) ok = false; }
    for (const r of all) if (!r.bare) { r.set = fit(r.names || r.cells.map(c => c.name), inner / r.cells.length - (r.slide ? 1.6 : 2.5)); if (!r.set) ok = false; }
    const sum = () => all.reduce((s, r) => s + need(r), 0);
    while (ok && sum() > BODY) { const top = Math.max(...all.filter(r => r.r).map(r => r.r), 0); if (top <= RMIN) ok = false; for (const r of all) if (r.r === top) r.r = Math.max(RMIN, top - 0.5); }
    if (!ok) continue;
    const soft = all.filter(r => r.slide), take = soft.length ? soft : all, spare = (BODY - sum()) / Math.max(1, take.length); if (!soft.length && spare > 14 && all.length && !loose) continue;
    all.forEach(r => { r.h = need(r) + (take.includes(r) ? spare : 0); });
    const round = all.filter(r => r.r), small = Math.min(...round.map(r => r.r), 99), len = soft.length ? soft[0].h : 99; sets.push([Math.min(small / 18, 1.2) + Math.min(len / 100, 1) - (soft.length ? 0 : spare / 40), all]);
  }
  sets.sort((a, b) => b[0] - a[0]); return sets.length ? { W, rows: sets[0][1] } : null;
}

// ======================================================================= the drawing
/** a switch's middle: level with the knobs of its row, and its name with theirs; beside a main knob it is a size larger */
const level = p => (p.r ? PT.middle(p.r, p.h) : p.h / 2 - 4), size = p => (p.r > 21 ? Math.min(1.5, p.r / 18) : 1);
/** o.reading(value, dial): a control's words; o.jack(jack, name): a corded jack */
function control(m, p, o) {
  const { c } = p, at = [p.x, p.y], w = p.w, h = p.h;
  if (c.kind === 'keys') return PT.keys({ low: 48, octaves: 3, w, h, at, attr: 'data-mx-key', name: m.name });
  if (c.kind === 'jack') return `<div class="mx-jack" style="left:${f(p.x)}px;top:${f(p.y)}px;width:${f(w)}px;height:${f(h)}px">${o.jack(c.jack, p.name)}</div>`;
  const k = c.knob, d = c.dial, attrs = { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale == null ? 1 : d.scale }, name = m.name + ' ' + k.name, hue = F().hue(m.m, k.name);
  if (c.kind === 'switch') { const on = k.value >= 0.5; return HW().renderToggleHtml({ part: true, on, label: p.name, name, tip: S88L10n.t('ui-rack-panel-name-value-yes-on-no-off-tip', { name: String(name), value: (on) ? 'yes' : 'no' }), cap: F().job(m.m), at, w, h, y: level(p), low: p.r ? PT.under(p.r, h) : h / 2 + 18.5, k: size(p), set: p.set, attrs }); }
  const v = k.value * (d.scale == null ? 1 : d.scale), q = { part: true, cap: hue, label: p.bare ? '' : p.name, name, min: d.min, max: d.max, step: d.step, value: v, def: v, unit: d.unit, curve: d.curve, stepped: !!d.names, valueText: o.reading ? o.reading(v, d) : null, attrs, at, w, h, set: p.set, ends: c.ends };
  return (p.kind === 'knob' ? HW().renderKnobHtml({ ...q, r: p.r }) : HW().renderSliderHtml({ ...q, bare: p.bare }));
}
const ROOM = STRIP - (TOP + LINE * N + REST + 6.4) - 1.5; // (from the cap when it is off to the panel)
/** all that is printed on the metal but the controls' own names */
function ink(m, q, o) {
  const { W } = q, big = fit([m.name], W - 3, TITLES) || TITLES[2]; let d = PT.print(m.name, { x: W / 2, y: STRIP + 11.4, size: big[0], track: big[1], anchor: 'middle' }), fine = '';
  for (const s of q.slots) { // the names stand between the slots' ends and the panel, read upward; an arrow says which way the signal goes
    const a = s.side === 'a', y0 = a ? STRIP - ROOM - 1.5 : HIGH - STRIP + ROOM + 1.5, dir = a ? 1 : -1, tip = (s.out ? -1 : 1) * dir, y = y0 + dir * 2.4, room = ROOM - 6.5, w = T.draw(s.name, { size: NAME, track: 0.2 }).w;
    fine += `M${f(s.x - 1.7)},${f(y - tip * 0.9)}L${f(s.x)},${f(y + tip * 0.9)}L${f(s.x + 1.7)},${f(y - tip * 0.9)}`;
    d += PT.print(s.name, { x: s.x + NAME / 2, y: y0 + dir * 5.4, size: NAME, track: w > room ? 0.1 : 0.2, wide: w > room ? Math.max(0.7, room / w) : 1, turn: -90, anchor: a ? 'end' : 'start' });
  }
  for (const h of q.heads) {
    const y = STRIP + h.y; if (h.middle) { d += PT.print(h.text, { x: h.x, y, size: SMALL + 0.5, anchor: 'middle' }); continue; }
    if (h.side) { d += PT.print(h.side, { x: h.x + 1, y: y + h.h / 2 + 3, size: 6 }); if (h.ends) d += PT.print(h.ends[1], { x: h.x - 1, y: y + 9, size: SMALL, track: 0.12 }) + PT.print(h.ends[0], { x: h.x - 1, y: y + h.h - 4.5, size: SMALL, track: 0.12 }); continue; }
    const at = { x: h.x + h.w / 2, y, size: SMALL + 0.4, track: 0.34, anchor: 'middle' }, gap = T.draw(h.text, at).w / 2 + 3.5; d += PT.print(h.text, at); if (h.w / 2 - gap > 3) fine += `M${f(h.x)},${f(y - 2.3)}H${f(h.x + h.w / 2 - gap)}M${f(h.x + h.w / 2 + gap)},${f(y - 2.3)}H${f(h.x + h.w)}`;
  }
  return `<svg class="pt-ink" aria-hidden="true">${d}<path d="${fine}"/></svg>`;
}
const slot = (m, s) => PT.slot({ side: s.side, dir: s.out ? 'out' : 'in', line: s.line, w: s.w, x: s.x - s.w / 2, y: s.side === 'a' ? 0 : HIGH - STRIP, cls: 'mx-slot', name: `${m.name} ${s.name} ${s.out ? 'output' : 'input'}, ${s.side === 'a' ? 'above' : 'below'}`, attrs: { 'data-mx': s.key, 'data-mx-line': s.line, 'data-mx-name': m.name + ' ' + s.name, 'data-x': f(s.x) } });
function html(m, o) {
  const q = pack(m), at = o.at || 0, y = HIGH - STRIP - FOOT / 2, screws = q.W < 60 ? [[q.W / 2, y]] : [[8, y], [q.W - 8, y]];
  // (a stage's lamp is before its number; the others are in a row along the foot, between the screws, where every module has room)
  const all = o.lamps || [], over = q.heads.filter(h => h.middle), stages = all.filter(l => l.kind === 'stage'), foot = all.filter(l => l.kind !== 'stage'), step = Math.min(14, (q.W - 28) / Math.max(1, foot.length)), narrow = q.W < 60;
  const put = stages.flatMap(l => { const h = over.find(x => x.text === String(l.stage)); return h ? [{ lamp: l, x: h.x - 11.5, y: STRIP + h.y - 2 }] : []; });
  foot.forEach((lamp, i) => put.push({ lamp, x: narrow ? q.W / 2 + (i % 2 ? -14 : 14) : q.W / 2 + step * (i - (foot.length - 1) / 2), y }));
  const lit = root.S88LampPlaces.html(put);
  return `<section class="mx-mod pt-plate${o.sel ? ' is-sel' : ''}" data-rk-module="${esc(m.name)}" style="width:${q.W}px;--job:${F().job(m.m)};${PT.plate(o.plate, at)}${o.style || ''}"><b class="mx-bar"></b>${ink(m, q, o)}${q.slots.map(s => slot(m, s)).join('')}<div class="mx-panel">${q.items.map(p => control(m, p, o)).join('')}</div>${lit}`
    + `<button type="button" class="mx-title" data-rk-title="${esc(m.name)}" aria-label="${esc(m.name)}" title="${esc(m.name)}. Click to pick it; drag it to another place."></button>${screws.map(([x, sy], i) => PT.screw(x, sy, at + i)).join('')}</section>`;
}

/** the same packing in a few shapes: ROWS of specs; plate and line are colours; joins [[row, side, line, x0, x1]] in a row's own pixels */
function picture(rows, look, joins, big) {
  const gap = 10, body = []; let y = 0, wide = 0; const box = (x, y, w, h, fill) => body.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}"/>`), dot = (x, y, r, fill) => body.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>`);
  rows.forEach((row, r) => { let x = 0; const at = [];
    for (const m of row) { const q = pack(m); at.push([m, q, x]); box(x, y, q.W - 1.5, HIGH, look.plate); box(x, y + STRIP, q.W - 1.5, 5, F().job(m.m)); x += q.W; }
    const used = {}; for (const [, q, x0] of at) for (const s of q.slots) if (s.line) (used[s.side + s.line] = used[s.side + s.line] || []).push(x0 + s.x);
    for (const [k, xs] of Object.entries(used)) { const l = +k.slice(1), ly = y + PT.lineY(k[0], l) + (k[0] === 'b' ? HIGH - STRIP : 0); if (xs.length > 1 && joins) box(Math.min(...xs), ly - (big ? 2 : 4), Math.max(...xs) - Math.min(...xs), big ? 4 : 8, PT.LINES[l - 1]); }
    for (const [m, q, x0] of at) {
      for (const s of q.slots) { const oy = y + (s.side === 'b' ? HIGH - STRIP : 0); if (big) box(x0 + s.x - 1, oy + 5, 2, STRIP - 48, '#8a9098'); if (s.line || big) box(x0 + s.x - 5, oy + PT.lineY(s.side, s.line) - 4.5, 10, 9, s.line ? PT.LINES[s.line - 1] : s.out ? '#4b5159' : '#ffffff'); }
      for (const p of q.items) { const px = x0 + p.x, py = y + STRIP + p.y, cx = px + p.w / 2, hue = p.c.knob ? F().hue(m.m, p.c.name) : '';
        if (p.kind === 'knob') { const cy = py + PT.middle(p.r, p.h); dot(cx, cy, p.r, '#1b1c20'); dot(cx, cy, p.r * 0.5, hue); }
        else if (p.kind === 'switch') { box(cx - 6, py + level(p) - 11, 12, 22, '#2b2e33'); box(cx - 5, py + level(p) - (p.c.knob.value >= 0.5 ? 10 : 0), 10, 10, F().job(m.m)); }
        else if (p.kind === 'slider') { const v = p.c.knob.value * (p.c.dial.scale == null ? 1 : p.c.dial.scale), d = p.c.dial, u = HW().normFor(v, d.min, d.max, d.curve || 'lin'), a = 6.5, b = p.bare ? p.h - 6.5 : p.h - 14; box(cx - 1.5, py + a, 3, b - a, '#5a6068'); box(cx - 8, py + b - (b - a) * u - 4, 16, 8, hue); }
        else if (p.kind === 'keys') box(px + 10, py + 2, p.w - 28, p.h - 4, '#ffffff'); }
    }
    wide = Math.max(wide, x); y += HIGH + gap; });
  return `<svg viewBox="-4 -4 ${f(wide + 8)} ${f(Math.max(1, y - gap) + 8)}"${big ? ' width="100%" style="max-height:230px"' : ' width="104" height="44"'}><rect x="-4" y="-4" width="${f(wide + 8)}" height="${f(Math.max(1, y - gap) + 8)}" fill="${look.rail}"/>${body.join('')}</svg>`;
}
root.S88RackPanel = { spec, pack, html, picture, HIGH, STRIP, PANEL, HEAD, BODY, FOOT, GRID };
})(typeof window !== 'undefined' ? window : globalThis);
