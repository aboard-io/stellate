// The Matrix Cabinet's panels packed: one rule that lays out any module from a list of its slots and its controls
// (cabinet.json, which layout.mjs reads from the Studio), and draws it with the rendered parts and our own lettering.
//
//   S88Panel.pack(module)            where everything goes: {W, rows, items, slots, ink}. Pure: it runs in node too
//   S88Panel.html(module, at)        that as markup, for a page that has loaded rendered.js
//   S88Panel.lines(row element)      the matrix lines, straight through every module of a row
//   S88Panel.write(control, text)    the readout that takes the name's place while a control is touched
//   S88Panel.fill(boxes, w, h)       how much of a panel is used, and its largest blank
//
// The rule. A module is as wide as its slots (PITCH each, in steps of GRID). Its controls stand in rows from edge to edge: the
// main knobs first and largest, then what belongs to them, the sliders in one bank below. Each row's knobs are as large as
// their cell. Only if a knob would be under 30 px, or a blank strip be left between rows, is the module a step wider.
(function (root) {
'use strict';
const T = root.S88Type || (typeof require === 'function' ? require('./type.js') : null);
const GRID = 22, PITCH = 14, LINE = 12, TOP = 3, OFF = 7.5, N = 10, STRIP = 178, HEAD = 15, BODY = 280, FOOT = 12, PANEL = HEAD + BODY + FOOT, HIGH = STRIP * 2 + PANEL, EDGE = 2;
const NAME = 5, LABEL = 5.2, TITLE = 6.8, SMALL = 4.3, PEN = 0.72, RING = 6, RMIN = 15, UNDER = 13;
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const wide = (t, size = LABEL, track) => T.draw(t, { size, track }).w;
/** how a row's names are set so that the longest fits W: as drawn, then closer, then a little narrower; null when none does */
const SETS = [[LABEL, 0.26, 1], [5, 0.2, 1], [4.8, 0.16, 0.95], [4.8, 0.14, 0.86]];
const fit = (names, w, sets = SETS) => sets.find(([size, track, wide]) => names.every(t => T.draw(t, { size, track, wide }).w <= w)) || null;
/** a line's middle, from the top of its strip; line 0 is off, next to the name */
const lineY = (side, l) => { const y = l ? TOP + LINE * (l - 0.5) : TOP + LINE * N + OFF; return side === 'a' ? y : l ? STRIP - (TOP + LINE * (N - l + 0.5)) : STRIP - y; };

// ======================================================================= the packing
const MAIN = /^(TUNE|WIDTH|CUTOFF|FREQ|RES)$/, AFTER = [/^FINE/, /^RATE/, /^PWM/, /^RES CV/, /^F CV/, /^FM/];
const rank = n => { const i = AFTER.findIndex(r => r.test(n)); return i < 0 ? 99 : i; };
const split = (list, cols) => { const rows = Math.ceil(list.length / cols), out = []; for (let i = 0, at = 0; i < rows; ++i) { const n = Math.ceil((list.length - at) / (rows - i)); out.push(list.slice(at, at + n)); at += n; } return out; };
const unit = n => { const m = /^(.*\D) ?(\d)$/.exec(n); return m ? [m[1].trim(), +m[2]] : [n, 0]; };

const TITLES = [[TITLE, 0.3, 1], [6.2, 0.22, 1]];

/** the ways the knobs and switches may stand: lists of rows */
function ways(list) {
  const out = [], units = [...new Set(list.map(c => unit(c.name)[1]))], pairs = units.length === 2 && !units.includes(0) && list.length > 2 && units.every(u => list.filter(c => unit(c.name)[1] === u).length === list.length / 2);
  if (!list.length) return [[]];
  if (pairs) { // two of the same: one beside the other, or one under the other
    const [a, b] = units.map(u => list.filter(c => unit(c.name)[1] === u)); out.push(a.map((c, i) => [c, b[i]])); out.push([...a, ...b].map(c => [c])); return out;
  }
  const main = list.filter(c => MAIN.test(c.name)), rest = list.filter(c => !MAIN.test(c.name)).map((c, i) => [c, i]).sort((a, b) => rank(a[0].name) - rank(b[0].name) || a[1] - b[1]).map(x => x[0]);
  if (main.length === 2 && rest.length) for (let c = 2; c <= 4; ++c) out.push([main, ...split(rest, c)]);
  if (main.length !== 2 || list.length > 8) for (let c = 1; c <= 6; ++c) if (c <= list.length) out.push(split([...main, ...rest], c));
  return out;
}
/** the sliders in banks: [{head, list, names}] and how many banks may stand in a row */
function banks(list) {
  const env = list.filter(c => /^(ATTACK|DECAY|SUSTAIN|RELEASE)/.test(c.name));
  if (env.length === list.length && env.length) { const u = [...new Set(env.map(c => unit(c.name)[1]))].sort(); return u.map(n => ({ head: 'ENV ' + n, list: ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'].map(k => env.find(c => c.name === k + ' ' + n)), names: ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'] })); }
  const w = list.map(c => c.name.split(' ')), last = w.every(x => x.length > 1 && x[x.length - 1] === w[0][w[0].length - 1]), first = w.every(x => x.length > 1 && x[0] === w[0][0]);
  return list.length ? [{ head: last ? w[0][w[0].length - 1].replace('LVL', 'LEVELS') : first ? w[0][0] : '', list, names: w.map(x => (last ? x.slice(0, -1) : first ? x.slice(1) : x).join(' ')) }] : [];
}

function pack(m) {
  const n = Math.max(m.a.length, m.b.length), least = Math.ceil((n * PITCH) / GRID) * GRID, title = T.draw(m.name, { size: TITLES[1][0], track: TITLES[1][1] }).w + 3; let best = null;
  for (let W = Math.max(2 * GRID, least, Math.ceil(title / GRID) * GRID); !best && W < 40 * GRID; W += GRID) best = arrange(m, W);
  const { W } = best, items = [], heads = []; let y = HEAD;
  for (const r of best.rows) {
    const inner = W - 2 * EDGE - (r.gutter || 0); let x = EDGE + (r.gutter || 0);
    if (r.head) { let hx = EDGE; for (const [t, k] of r.head) { const w = (W - 2 * EDGE) * k; heads.push({ text: t, x: hx + 3, w: w - 6, y: y + 6.5 }); hx += w; } }
    if (r.cols) r.cells.forEach((c, i) => heads.push({ text: String(i + 1), x: x + inner * (i + 0.5) / r.cells.length, y: y + 6.5, middle: true }));
    if (r.side) heads.push({ side: r.side, x: EDGE + 2, y: y + r.off, h: r.h - r.off, ends: r.ends });
    r.cells.forEach((c, i) => { const w = inner / r.cells.length; items.push({ c, name: r.names ? r.names[i] : c.short || c.name, x, y: y + r.off, w, h: r.h - r.off, r: r.r, set: r.set, kind: c.kind, bare: r.bare }); x += w; });
    y += r.h;
  }
  const strip = (list, side) => list.map((s, i) => ({ ...s, side, x: W * (i + 0.5) / list.length, w: W / list.length }));
  return { m, W, H: HIGH, items, heads, rows: best.rows, least: Math.max(2 * GRID, least), slots: [...strip(m.a, 'a'), ...strip(m.b, 'b')] };
}

/** the best rows for a width, or null when it is too narrow for them */
function arrange(m, W) {
  const inner = W - 2 * EDGE, knobs = m.c.filter(c => c.kind !== 'slider'), sliders = m.c.filter(c => c.kind === 'slider'), fixed = [];
  let list = knobs, bank = [];
  const table = sliders.length && sliders.every(c => /^[A-C]\d+$/.test(c.name)), levels = knobs.filter(c => /^LEVEL \d$/.test(c.name)), eight = levels.length === 8;
  if (table) for (const k of ['A', 'B', 'C']) { const row = sliders.filter(c => c.name[0] === k); fixed.push({ cells: row, bare: true, side: k, ends: row[0].ends, gutter: 15, cols: k === 'A', off: k === 'A' ? 9 : 0, min: 58 + (k === 'A' ? 9 : 0), slide: true }); }
  if (eight) { // eight channels: two rows of four, each over its switches, as the two mixes have them
    const ons = knobs.filter(c => /^ON \d$/.test(c.name)); list = knobs.filter(c => !levels.includes(c) && !ons.includes(c));
    for (const k of [0, 4]) { fixed.push({ cells: levels.slice(k, k + 4), off: 0 }); fixed.push({ cells: ons.slice(k, k + 4), off: 0, low: true }); }
  }
  if (sliders.length && !table) bank = banks(sliders);
  const least = 24, many = bank.length > 1, across = many ? [1, 2].filter(k => bank.length % k === 0) : [1], sets = [];
  for (const rows of ways(list)) for (const k of bank.length ? across : [1]) {
    const all = [...fixed.map(r => ({ ...r })), ...rows.map(cells => ({ cells, off: 0, low: cells.every(c => c.kind === 'switch') }))]; let ok = true;
    for (let i = 0; i < bank.length; i += k) { const g = bank.slice(i, i + k), cells = g.flatMap(b => b.list); if (inner / cells.length < (cells.length <= 2 ? 19 : least)) ok = false; all.push({ cells, names: g.flatMap(b => b.names), head: g[0].head ? g.map(b => [b.head, 1 / k]) : null, off: g[0].head ? 9 : 0, min: 76, slide: true }); }
    if (m.name === 'KEYBOARD') all.push({ cells: [{ kind: 'keys', name: '' }], off: 2, min: 150, slide: true });
    if (!ok) continue;
    const max = all.some(r => r.slide) ? 25 : 32, need = r => (r.slide ? r.min : r.low ? 40 : 2 * r.r + RING + UNDER + 3);
    for (const r of all) if (!r.slide && !r.low) { r.r = Math.min(max, (inner / r.cells.length - 2 * RING - 1) / 2); if (r.r < RMIN) ok = false; }
    for (const r of all) if (!r.bare) { r.set = fit(r.names || r.cells.map(c => c.name), inner / r.cells.length - (r.slide ? 1.6 : 2.5)); if (!r.set) ok = false; }
    const sum = () => all.reduce((s, r) => s + need(r), 0);
    while (ok && sum() > BODY) { const top = Math.max(...all.filter(r => r.r).map(r => r.r), 0); if (top <= RMIN) ok = false; for (const r of all) if (r.r === top) r.r = Math.max(RMIN, top - 0.5); }
    if (!ok) continue;
    const soft = all.filter(r => r.slide), take = soft.length ? soft : all, spare = (BODY - sum()) / take.length; if (!soft.length && spare > 14) continue;
    all.forEach(r => { r.h = need(r) + (take.includes(r) ? spare : 0); });
    const round = all.filter(r => r.r), low = Math.min(...round.map(r => r.r), 99), len = soft.length ? soft[0].h : 99; sets.push([Math.min(low / 18, 1.2) + Math.min(len / 100, 1) - (soft.length ? 0 : spare / 40), all]);
  }
  sets.sort((a, b) => b[0] - a[0]); return sets.length ? { W, rows: sets[0][1] } : null;
}

// ======================================================================= the drawing
const spot = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)];
const arc = (r, a, b) => { if (Math.abs(b - a) < 0.6) return ''; const [x0, y0] = spot(r, a), [x1, y1] = spot(r, b); return `M${f(x0)},${f(y0)}A${f(r)},${f(r)} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${f(x1)},${f(y1)}`; };
const spoke = (a, b, deg) => { const p = spot(a, deg), q = spot(b, deg); return `M${f(p[0])},${f(p[1])}L${f(q[0])},${f(q[1])}`; };
const norm = (c, v) => { if (c.curve === 'log') return Math.max(0, Math.min(1, Math.log(Math.max(v, c.min) / c.min) / Math.log(c.max / c.min))); const u = Math.max(0, Math.min(1, (v - c.min) / Math.max(1e-9, c.max - c.min))); return c.curve === 'time' ? u ** 0.36 : u; };
const zero = c => (c.min < 0 && c.max > 0 ? norm(c, 0) : 0);
/** the value's line in the cap's own colour; a light cap's in a grey that shows on the metal */
const tint = hex => { const l = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return l[0] * 0.3 + l[1] * 0.59 + l[2] * 0.11 > 195 ? '#7d858e' : hex; };
const centre = p => (p.r ? RING + p.r + Math.max(0, (p.h - 2 * p.r - RING - UNDER) / 2) : 0);
const say = (t, o) => T.draw(t, o).d;
/** where a control's name goes: its baseline, from the cell's top */
const under = p => (p.r ? centre(p) + p.r + 4 + LABEL + (p.r > 20 ? 0.6 : 0) : p.kind === 'switch' ? p.h / 2 + 18.5 : p.h - 3);
/** a switch's middle: level with the knobs of its row, and its name with theirs */
const level = p => (p.r ? centre(p) : p.h / 2 - 4);
/** beside a main knob a switch is a size larger */
const size = p => (p.r > 21 ? Math.min(1.5, p.r / 18) : 1);

function control(p) {
  const { c, w, h } = p, mid = w / 2, u = norm(c, c.value), z = zero(c), colour = c.colour, name = p.bare ? '' : say(p.name, { x: mid, y: under(p), size: (p.set || SETS[0])[0], track: (p.set || SETS[0])[1], wide: (p.set || SETS[0])[2], anchor: 'middle' }), place = `left:${f(p.x)}px;top:${f(p.y)}px;width:${f(w)}px;height:${f(h)}px`;
  if (p.kind === 'keys') return `<svg class="pn-ink" style="${place}" aria-hidden="true"><path d="${keys(w, h)}"/></svg>`;
  if (p.kind === 'switch') return `<button type="button" class="pn-sw${c.on ? ' is-on' : ''}" aria-pressed="${!!c.on}" aria-label="${esc(c.label)}" style="${place};--y:${f(level(p))}px;--k:${f(size(p))}"><i style="--r3-cap:var(--r3-thumb-${c.job.slice(1)})"></i><svg class="pn-ink" aria-hidden="true"><path d="${name}"/></svg></button>`;
  const attrs = `role="slider" tabindex="0" aria-label="${esc(c.label)}" aria-valuemin="${c.min}" aria-valuemax="${c.max}" aria-valuenow="${c.value}" aria-valuetext="${esc(c.text)}" data-hw-min="${c.min}" data-hw-max="${c.max}" data-hw-step="${c.step}" data-hw-def="${c.def}" data-hw-curve="${c.curve}" data-hw-bipolar="${c.min < 0 && c.max > 0 ? 1 : 0}" data-hw-notches="${c.notches || 0}" data-hw-unit="${esc(c.unit)}" data-at="${f(mid)},${f(p.bare ? h - 1 : under(p))}" title="${esc(c.label)}"`;
  const words = `<g class="pn-name"><path d="${name}"/></g><path class="pn-says"/>`;
  if (p.kind === 'knob') {
    const r = p.r, cy = centre(p), deg = v => -135 + 270 * v, steps = c.notches ? c.notches - 1 : 10; let marks = '';
    for (let i = 0; i <= steps; ++i) { const v = i / steps, long = i === 0 || i === steps || Math.abs(v - (z || 0.5)) < 0.01; marks += spoke(r + 3.6, r + (long ? 6 : 4.9), deg(v)); }
    let ends = ''; if (c.ends && r > 20) { const [x, y] = spot(r + 8, 135), tw = c.ends.map(t => wide(t, SMALL)); if (mid - x - Math.max(...tw) > 1 && wide(p.name) / 2 < x - 1) ends = say(c.ends[0], { x: mid - x, y: cy + y + 4.4, size: SMALL, anchor: 'end' }) + say(c.ends[1], { x: mid + x, y: cy + y + 4.4, size: SMALL }); }
    return `<div class="hw-ctl pn-ctl pn-knob" data-hw-knob="1" data-r="${f(r)}" ${attrs} style="${place};--ink-of:${tint(colour)}"><svg class="pn-ink" aria-hidden="true"><path transform="translate(${f(mid)} ${f(cy)})" d="${marks}"/><path class="pn-arc" transform="translate(${f(mid)} ${f(cy)})" d="${arc(r + 2.2, deg(z), deg(u))}"/>${ends ? `<path class="pn-ends" d="${ends}"/>` : ''}${words}</svg><span class="pn-seat" style="left:${f(mid)}px;top:${f(cy)}px;transform:scale(${f(r / 10)})">${root.S88Rendered ? root.S88Rendered.knob(colour) : ''}</span><span class="hw-val">${esc(c.text)}</span></div>`;
  }
  const top = 6.5, end = p.bare ? h - 6.5 : h - 14, len = end - top; let marks = ''; const steps = p.bare ? 4 : 10;
  for (let i = 0; i <= steps; ++i) { const y = top + len * i / steps, long = i === 0 || i === steps || Math.abs(1 - i / steps - (z || 0.5)) < 0.01, a = 4.4, b = p.bare || w < 24 ? (long ? 7.4 : 6) : long ? 9 : 6.6; marks += `M${f(mid - b)},${f(y)}H${f(mid - a)}M${f(mid + a)},${f(y)}H${f(mid + b)}`; }
  return `<div class="hw-ctl pn-ctl pn-slider" data-hw-slider="1" ${attrs} style="${place};--p:${f(u * 100) / 100};--a:${Math.min(u, z).toFixed(4)};--n:${Math.abs(u - z).toFixed(4)};--ink-of:${colour}"><svg class="pn-ink" aria-hidden="true"><path d="${marks}"/>${words}</svg><span class="hw-sl-body pn-body" style="top:${top}px;height:${f(len)}px"><span class="hw-sl-rail pn-rail"><span class="pn-slot"></span><span class="pn-fill"></span><span class="hw-sl-cap pn-cap" style="--r3-cap:var(--r3-cap-${colour.slice(1)})"></span></span></span><span class="hw-val">${esc(c.text)}</span></div>`;
}
/** three octaves of keys, printed: what the KEYBOARD module sends */
function keys(w, h) {
  const n = 21, k = (h - 4) / n, x0 = 10, x1 = w - 18, cut = x0 + (x1 - x0) * 0.6; let d = `M${f(x0)},2H${f(x1)}V${f(2 + n * k)}H${f(x0)}V2`;
  for (let i = 1; i < n; ++i) { const y = f(2 + i * k), low = (n - i) % 7, black = low !== 0 && low !== 3; d += black ? `M${f(cut)},${y}H${f(x1)}M${f(x0)},${f(2 + i * k - k * 0.29)}H${f(cut)}V${f(2 + i * k + k * 0.29)}H${f(x0)}` : `M${f(x0)},${y}H${f(x1)}`; }
  for (let o = 0; o < 3; ++o) d += say('C' + (3 + o), { x: x1 + 3, y: 2 + (n - o * 7 - 0.5) * k + 2.2, size: SMALL }); return d;
}

const ROOM = STRIP - (TOP + LINE * N + OFF + 6.4) - 1.5; // (from the cap when it is off to the panel)
function ink(q) {
  const { m, W } = q; const big = fit([m.name], W - 3, TITLES); const word = (t, o) => `<path data-t="${esc(t)}" d="${say(t, o)}"/>`; let d = word(m.name, { x: W / 2, y: STRIP + 11.4, size: big[0], track: big[1], anchor: 'middle' }), fine = '';
  for (const s of q.slots) { // the names stand between the slots' ends and the panel, read upward; an arrow says which way the signal goes
    const a = s.side === 'a', y0 = a ? STRIP - ROOM - 1.5 : HIGH - STRIP + ROOM + 1.5, dir = a ? 1 : -1, tip = (s.out ? -1 : 1) * dir, y = y0 + dir * 2.4;
    fine += `M${f(s.x - 1.7)},${f(y - tip * 0.9)}L${f(s.x)},${f(y + tip * 0.9)}L${f(s.x + 1.7)},${f(y - tip * 0.9)}`;
    d += word(s.name, { x: s.x + NAME / 2, y: y0 + dir * 5.4, size: NAME, track: 0.2, turn: -90, anchor: a ? 'end' : 'start' });
  }
  for (const h of q.heads) {
    const y = STRIP + h.y; if (h.middle) { d += word(h.text, { x: h.x, y, size: SMALL + 0.5, anchor: 'middle' }); continue; }
    if (h.side) { d += word(h.side, { x: h.x + 1, y: y + h.h / 2 + 3, size: 6 }); if (h.ends) d += word(h.ends[1], { x: h.x - 1, y: y + 9, size: SMALL, track: 0.12 }) + word(h.ends[0], { x: h.x - 1, y: y + h.h - 4.5, size: SMALL, track: 0.12 }); continue; }
    const t = T.draw(h.text, { x: h.x + h.w / 2, y, size: SMALL + 0.4, track: 0.34, anchor: 'middle' }), gap = t.w / 2 + 3.5; d += `<path data-t="${esc(h.text)}" d="${t.d}"/>`; if (h.w / 2 - gap > 3) fine += `M${f(h.x)},${f(y - 2.3)}H${f(h.x + h.w / 2 - gap)}M${f(h.x + h.w / 2 + gap)},${f(y - 2.3)}H${f(h.x + h.w)}`;
  }
  return `<svg class="pn-ink" width="${W}" height="${HIGH}" aria-hidden="true">${d}<path d="${fine}"/></svg>`;
}

function html(m, at = 0) {
  const q = pack(m), sl = s => `<div class="pn-mx${s.out ? ' is-out' : ' is-in'}${s.line ? ' is-on' : ''}" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${s.line}" aria-valuetext="${s.line ? 'line ' + s.line : 'off'}" aria-label="${esc(`${m.name} ${s.name} ${s.out ? 'output' : 'input'}, ${s.side === 'a' ? 'above' : 'below'}`)}" data-side="${s.side}" data-mx-line="${s.line}" data-x="${f(s.x)}" style="left:${f(s.x - s.w / 2)}px;width:${f(s.w)}px;top:${s.side === 'a' ? 0 : HIGH - STRIP}px;height:${STRIP}px"><span></span><i style="top:${lineY(s.side, s.line)}px"></i></div>`;
  const y = HIGH - STRIP - FOOT / 2, screws = q.W < 60 ? [[q.W / 2, y]] : [[8, y], [q.W - 8, y]];
  return `<section class="pn-mod r3 r3-plate" data-name="${esc(m.name)}" data-w="${q.W}" style="width:${q.W}px;height:${HIGH}px;--rk-cap:${m.job};--gx:${-(at * 97) % 256}px;--gy:${-(at * 41) % 128}px"><svg class="pn-lines" width="${q.W}" height="${HIGH}" aria-hidden="true"></svg><b class="pn-bar" style="top:${STRIP}px"></b>${ink(q)}${q.slots.map(sl).join('')}<div class="pn-panel" style="top:${STRIP}px;height:${PANEL}px">${q.items.map(control).join('')}</div>${screws.map(([x, sy], i) => `<i class="r3-screw pn-screw" style="left:${x - 9}px;top:${sy - 9}px;--n:${(at + i) % 4}"></i>`).join('')}</section>`;
}
/** the ten lines of both sides, printed on the metal under the slots: a faint one all the way, a full one from the first switch on it to the last */
function lines(row) {
  const mods = [...row.querySelectorAll('.pn-mod')], at = []; let x = 0; for (const m of mods) { at.push(x); x += Number(m.dataset.w); }
  const C = root.S88Rendered.LINES, used = {}; mods.forEach((m, i) => m.querySelectorAll('.pn-mx').forEach(s => { const l = Number(s.dataset.mxLine); if (l) (used[s.dataset.side + l] = used[s.dataset.side + l] || []).push(at[i] + Number(s.dataset.x)); }));
  mods.forEach((m, i) => { const W = Number(m.dataset.w); let faint = '', full = '';
    for (const side of ['a', 'b']) for (let l = 1; l <= N; ++l) { const y = f(lineY(side, l) + (side === 'b' ? HIGH - STRIP : 0)), u = used[side + l]; faint += `<path stroke="${C[l - 1]}" d="M0,${y}H${W}"/>`; if (u) { const a = Math.max(0, Math.min(...u) - at[i]), b = Math.min(W, Math.max(...u) - at[i]); if (b > a) full += `<path stroke="${C[l - 1]}" d="M${f(a)},${y}H${f(b)}"/>`; } }
    m.querySelector('.pn-lines').innerHTML = `<g class="pn-faint">${faint}</g><g class="pn-full">${full}</g>`; });
}
/** a slot's cap brought to a line (0: off) */
function put(s, line) {
  s.dataset.mxLine = line; s.classList.toggle('is-on', !!line); s.setAttribute('aria-valuenow', line); s.setAttribute('aria-valuetext', line ? 'line ' + line : 'off'); const i = s.querySelector('i');
  i.style.top = lineY(s.dataset.side, line) + 'px'; root.S88Rendered.seat(s); const t = line ? T.draw(String(line), { x: 6, y: 7, size: 4.4, anchor: 'middle', track: 0.2 }).d : ''; i.innerHTML = t && `<svg class="pn-num" viewBox="0 0 12 10"><path d="${t}"/></svg>`;
}
/** which line a point of a slot's own height is on */
const lineAt = (side, y) => { let best = 0, d = 1e9; for (let l = 0; l <= N; ++l) { const q = Math.abs(lineY(side, l) - y); if (q < d) { d = q; best = l; } } return best; };
function write(el, text) {
  const p = el.querySelector('.pn-says'); if (!p) return; const [x, y] = el.dataset.at.split(',').map(Number), w = el.offsetWidth - 2; let size = LABEL, t = T.draw(text, { size }); if (t.w > w) size *= w / t.w;
  p.setAttribute('d', T.draw(text, { x, y, size, anchor: 'middle' }).d); const d = el.dataset, c = { min: +d.hwMin, max: +d.hwMax, curve: d.hwCurve }, v = +el.getAttribute('aria-valuenow'), r = +d.r; if (r) el.querySelector('.pn-arc').setAttribute('d', arc(r + 2.2, -135 + 270 * zero(c), -135 + 270 * norm(c, v)));
}

/** what of a panel is used: BOXES of [x0, y0, x1, y1] or [cx, cy, r], one mark a pixel. The largest blank rectangle no thinner than THIN, and the largest blank square */
function fill(boxes, w, h, thin = 12) {
  w = Math.round(w); h = Math.round(h); const g = new Uint8Array(w * h); let n = 0;
  for (const b of boxes) { const c = b.length === 3, [x0, y0, x1, y1] = c ? [b[0] - b[2], b[1] - b[2], b[0] + b[2], b[1] + b[2]] : b; for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, y1); ++y) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, x1); ++x) if (!c || (x + 0.5 - b[0]) ** 2 + (y + 0.5 - b[1]) ** 2 <= b[2] ** 2) g[y * w + x] = 1; }
  for (const v of g) n += v; const up = new Int32Array(w); let best = [0, 0, 0, 0, 0], sq = 0;
  for (let y = 0; y < h; ++y) { for (let x = 0; x < w; ++x) up[x] = g[y * w + x] ? 0 : up[x] + 1; for (let x = 0; x < w; ++x) { let t = 1e9; for (let q = x; q < w && (t = Math.min(t, up[q])) > 0; ++q) { const a = q - x + 1; sq = Math.max(sq, Math.min(a, t)); if (Math.min(a, t) >= thin && a * t > best[0]) best = [a * t, x, y - t + 1, a, t]; } } }
  return { share: n / (w * h), blank: { x: best[1], y: best[2], w: best[3], h: best[4] }, square: sq };
}
/** a packed panel as the numbers parts.py wants */
function parts(m) {
  const q = pack(m), y0 = STRIP, slots = [], caps = [], knobs = [];
  for (const p of q.items) { const x = p.x + p.w / 2, y = y0 + p.y, u = p.c.min == null ? 0 : norm(p.c, p.c.value);
    if (p.kind === 'knob') knobs.push({ x, y: y + centre(p), k: p.r / 10, turn: -135 + 270 * u, colour: p.c.colour });
    else if (p.kind === 'switch') { slots.push({ x, y: y + level(p), w: 14, h: 24, r: 1.5 }); caps.push({ kind: 'thumb', x, y: y + level(p) + (p.c.on ? -6.2 : 6.2), colour: p.c.job }); }
    else if (p.kind === 'slider') { const a = 6.5, b = p.bare ? p.h - 6.5 : p.h - 14; slots.push({ x, y: y + (a + b) / 2, w: 4.6, h: b - a + 6, r: 2.3 }); caps.push({ kind: 'slider', x, y: y + b - (b - a) * u, colour: p.c.colour }); } }
  for (const s of q.slots) { const o = s.side === 'b' ? HIGH - STRIP : 0, a = lineY(s.side, s.side === 'a' ? 1 : 0), b = lineY(s.side, s.side === 'a' ? 0 : 10); slots.push({ x: s.x, y: o + (a + b) / 2, w: 3.8, h: b - a + 8, r: 1.9 }); caps.push({ kind: 'matrix', x: s.x, y: o + lineY(s.side, s.line), colour: s.line ? ['#d3281f', '#c85a00', '#8f6b00', '#2f7d14', '#007a5e', '#0070a8', '#2b4fd8', '#7a2fd0', '#c01c80', '#14171b'][s.line - 1] : s.out ? '#4b5159' : '#f4f4f2' }); }
  const y = HIGH - STRIP - FOOT / 2; return { size: [q.W, HIGH], colour: m.job, knobs, slots, caps, screws: [{ x: 8, y }, { x: q.W - 8, y }] };
}
root.S88Panel = { pack, html, lines, put, lineAt, lineY, write, fill, parts, GRID, STRIP, HEAD, BODY, FOOT, PANEL, HIGH, LINE, ROOM, PEN };
})(typeof window !== 'undefined' ? window : globalThis);
