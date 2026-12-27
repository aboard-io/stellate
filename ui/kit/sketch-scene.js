// ANY DRAWING OF THE APP, SKETCHED: what it is made of (lines, shapes, words) is taken from the drawing itself and drawn again by one
// hand (ui/kit/sketch-paper.js), or, with S88Sketch.plain, in clean lines. So a page of the Synth Book needs no drawing of its own.
// It touches no page: text in, text out. Defines S88SketchScene. A SCENE is { w, h, parts }, in px:
//   model(op, patch, w, h, key)   the shape of a model (ui/kit/model-pictures.js)
//   panel(spec, w)                the face of an instrument, as it is told to ui/kit/classic-panel.js
//   solids(list, w, h)            a thing of the Table, from the solids it is built of (S88Tabletop.solidsOf)
//   chain(patch)                  a synthesizer's patch as BLOCKS: what makes the sound, the filter, the envelope
//   blocks(list, w, value, now)   small drawings in a row. LIST is [[block, setting, ...], ...]; a setting is a name, or a number 0 to 1;
//                                 value(name) is 0 to 1; NOW is { t: seconds, on, vu: 0 to 1 } or null at rest. BLOCKS has their names
//   svg(scene, { label })         the scene as SVG text
//   fromSvg(text)                 the parts of any SVG text. A part is { line: [[x, y], ...], closed, fill, weight, faint, live } or { text, x, y, size, align, turn }
(function (root) {
'use strict';
const SK = () => root.S88Sketch, msg = id => root.S88L10n.t(id);
const f1 = n => (Math.round(n * 10) / 10).toString(), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), TAU = Math.PI * 2;
const INK = '#221e19', RED = '#b3341a', BLUE = '#2f6079';

// ------------------------------------------------------------------------------------------------- lines out of a drawing
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
/** a path's letters as lines: [{ line, closed }] */
function lines(d) {
  const out = [], put = (x, y) => { cur.line.push([x, y]); }; let cur = null, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, was = '';
  const bend = (n, at) => { for (let i = 1; i <= n; ++i) put(...at(i / n)); };
  for (const [, letter, rest] of d.matchAll(/([a-z])([^a-df-z]*)/gi)) {
    const k = letter.toUpperCase(), rel = letter !== k, SIZE = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[k];
    if (k === 'Z') { if (cur) { cur.closed = true; x = sx; y = sy; } was = k; continue; }
    // (the two flags of an arc may be written with nothing between them)
    const n = k === 'A' ? [...rest.matchAll(/([\d.e-]+)[\s,]+([\d.e-]+)[\s,]+([\d.e-]+)[\s,]*([01])[\s,]*([01])[\s,]*(-?[\d.]+(?:e-?\d+)?)[\s,]*(-?[\d.]+(?:e-?\d+)?)/gi)].flatMap(m => m.slice(1).map(Number)) : (rest.match(NUMBER) || []).map(Number);
    for (let i = 0; i + SIZE <= n.length; i += SIZE) {
      const a = n.slice(i, i + SIZE), X = rel ? x : 0, Y = rel ? y : 0, x0 = x, y0 = y;
      if (k === 'M' && !i) { cur = { line: [], closed: false }; out.push(cur); x = sx = X + a[0]; y = sy = Y + a[1]; put(x, y); was = k; continue; }
      if (!cur || (was === 'Z')) { cur = { line: [[x, y]], closed: false }; out.push(cur); }
      if (k === 'L' || k === 'M' || k === 'T' && !/[QT]/.test(was)) { x = X + a[0]; y = Y + a[1]; put(x, y); }
      else if (k === 'H') { x = X + a[0]; put(x, y); }
      else if (k === 'V') { y = Y + a[0]; put(x, y); }
      else if (k === 'C' || k === 'S') {
        const s = k === 'S' ? [...(/[CS]/.test(was) ? [2 * x - px, 2 * y - py] : [x, y]), X + a[0], Y + a[1], X + a[2], Y + a[3]] : a.map((v, j) => v + (j % 2 ? Y : X));
        bend(10, t => { const u = 1 - t; return [0, 1].map(j => u * u * u * (j ? y0 : x0) + 3 * u * u * t * s[j] + 3 * u * t * t * s[2 + j] + t * t * t * s[4 + j]); });
        [px, py, x, y] = s.slice(2);
      } else if (k === 'Q' || k === 'T') {
        const s = k === 'T' ? [2 * x - px, 2 * y - py, X + a[0], Y + a[1]] : a.map((v, j) => v + (j % 2 ? Y : X));
        bend(8, t => { const u = 1 - t; return [0, 1].map(j => u * u * (j ? y0 : x0) + 2 * u * t * s[j] + t * t * s[2 + j]); });
        [px, py, x, y] = s;
      } else if (k === 'A') {
        const [r1, r2, , big, sweep] = a, x1 = X + a[5], y1 = Y + a[6], dx = (x0 - x1) / 2, dy = (y0 - y1) / 2; let rx = Math.abs(r1), ry = Math.abs(r2);
        const over = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry); if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over); }
        const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx) / (rx * rx * dy * dy + ry * ry * dx * dx || 1))) * (big === sweep ? -1 : 1);
        const mx = q * rx * dy / ry + (x0 + x1) / 2, my = -q * ry * dx / rx + (y0 + y1) / 2, from = Math.atan2((y0 - my) / ry, (x0 - mx) / rx); let turn = Math.atan2((y1 - my) / ry, (x1 - mx) / rx) - from;
        if (sweep && turn < 0) turn += TAU; if (!sweep && turn > 0) turn -= TAU;
        bend(Math.max(3, Math.ceil(Math.abs(turn) / 0.4)), t => [mx + rx * Math.cos(from + turn * t), my + ry * Math.sin(from + turn * t)]); x = x1; y = y1;
      }
      was = k;
    }
  }
  return out;
}
const ring = (cx, cy, rx, ry = rx, n = 28) => Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(i / n * TAU), cy + ry * Math.sin(i / n * TAU)]);
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const ONE = [1, 0, 0, 1, 0, 0], times = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
function moved(text) {
  let m = ONE;
  for (const [, name, args] of (text || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = (args.match(NUMBER) || []).map(Number), r = a[0] * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    if (name === 'matrix') m = times(m, a);
    else if (name === 'translate') m = times(m, [1, 0, 0, 1, a[0], a[1] || 0]);
    else if (name === 'scale') m = times(m, [a[0], 0, 0, a[1] ?? a[0], 0, 0]);
    else if (name === 'rotate') m = times(times(times(m, [1, 0, 0, 1, a[1] || 0, a[2] || 0]), [c, s, -s, c, 0, 0]), [1, 0, 0, 1, -(a[1] || 0), -(a[2] || 0)]);
  }
  return m;
}
/** LOOK(attributes, tag): how a shape is drawn, { fill, weight, faint, live }, or null to leave it out */
function fromSvg(text, look = a => ({ fill: a.fill && a.fill !== 'none' ? a.fill : '', weight: +a['stroke-width'] || 1.4 }), start = ONE) {
  const out = [], stack = [start], pairs = s => { const n = (s.match(NUMBER) || []).map(Number); return Array.from({ length: n.length >> 1 }, (_, i) => [n[2 * i], n[2 * i + 1]]); };
  for (const [, end, tag, said, self, words] of text.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>([^<]*)/g)) {
    if (end) { if (/^(g|svg)$/.test(tag) && stack.length > 1) stack.pop(); continue; }
    const a = Object.fromEntries([...said.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])), m = times(stack[stack.length - 1], moved(a.transform)), n = k => +a[k] || 0;
    if (/^(g|svg)$/.test(tag)) { if (!self) stack.push(m); continue; }
    const put = ([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], how = look(a, tag); if (!how) continue;
    if (tag === 'text') { const [x, y] = put([n('x'), n('y')]); if (words.trim()) out.push({ text: words.trim().replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), x, y, size: (+a['font-size'] || 10) * Math.hypot(m[0], m[1]), align: a['text-anchor'], turn: Math.atan2(m[1], m[0]) * 180 / Math.PI, ...how }); continue; }
    const got = tag === 'path' ? lines(a.d || '') : tag === 'rect' ? [{ line: box(n('x'), n('y'), n('width'), n('height')), closed: true }]
      : tag === 'circle' ? [{ line: ring(n('cx'), n('cy'), n('r')), closed: true }] : tag === 'ellipse' ? [{ line: ring(n('cx'), n('cy'), n('rx'), n('ry')), closed: true }]
        : tag === 'line' ? [{ line: [[n('x1'), n('y1')], [n('x2'), n('y2')]], closed: false }] : /^poly/.test(tag) ? [{ line: pairs(a.points || ''), closed: tag === 'polygon' }] : [];
    for (const l of got) if (l.line.length > 1) out.push({ line: l.line.map(put), closed: l.closed, ...how, fill: l.closed || how.fill && tag === 'path' ? how.fill : '' });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------- the pen
/** a line walked in short steps, each a little beside where it should be: slowly, as a hand strays, not as a hand shakes */
function stray(line, closed, seed, far) {
  const pts = closed ? [...line, line[0]] : line, at = k => { const v = Math.sin((k + 1) * 127.1 + seed * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const wave = s => { const k = Math.floor(s), t = s - k, e = t * t * (3 - 2 * t); return at(k) * (1 - e) + at(k + 1) * e; }; let gone = 0, d = '';
  const put = (x, y) => { d += (d ? 'L' : 'M') + f1(x + far * wave(gone / 34)) + ' ' + f1(y + far * wave(gone / 34 + 500)); };
  put(...pts[0]);
  for (let i = 1; i < pts.length; ++i) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], long = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(long / 11));
    if (long < 1.2 && i < pts.length - 1) { pts[i] = [x0, y0]; continue; }
    for (let k = 1; k <= n; ++k) { gone += long / n; put(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); }
  }
  return d;
}
const straight = (line, closed) => 'M' + line.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + (closed ? 'Z' : '');
const lengthOf = l => l.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
function svg(scene, { label = '', cls = '' } = {}) {
  const K = SK(), plain = K.plain, esc = K.esc, w = Math.round(scene.w), h = Math.round(scene.h);
  const art = scene.parts.map((p, i) => {
    const seed = i * 7 + 3, live = p.live ? ` data-live="${p.live}"` : '', ink = p.ink || INK;
    if (p.text != null) return K.handWrite(p.text, p.x, p.y, { size: p.size, align: p.align, rotate: p.turn || 0, stroke: ink, opacity: p.faint ? 0.6 : 0.95, seed, classPrefix: 'sk' });
    const long = lengthOf(p.line), weight = p.weight ?? 1.6, d = plain ? straight(p.line, p.closed) : stray(p.line, p.closed, seed, clamp(long / 90, 0.3, 1.7)), op = p.faint ? 0.5 : 0.92;
    // (a shape hides what is behind it: paper first, then its wash)
    const wash = p.fill ? `<path d="${plain || p.closed ? straight(p.line, true) : d}" fill="#fbf7ee"/><path d="${d}" fill="${p.fill}" fill-opacity="${p.wash ?? (plain ? 0.3 : 0.24)}"/>` : '';
    const twice = !plain && weight >= 1.5 && long > 260 && !p.live ? `<path d="${stray(p.line, p.closed, seed + 50, 2.4)}" fill="none" stroke="${ink}" stroke-width="${f1(weight * 0.55)}" opacity="0.32"/>` : '';
    return wash + twice + (weight ? `<path${live} d="${d}" fill="none" stroke="${ink}" stroke-width="${(plain ? weight * 0.9 : weight).toFixed(2)}" opacity="${op}"${p.dash ? ` stroke-dasharray="${p.dash}"` : ''}/>` : '');
  }).join('');
  return `<svg class="sk ${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" stroke-linecap="round" stroke-linejoin="round"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}>${art}</svg>`;
}

// ------------------------------------------------------------------------------------------------- the models
const WASH = { w: '#b98a4e', W: '#5d3b1c', m: '#7d8c98', b: '#c0912c', k: '#221e19', s: '#e9e1cc', d: '#221e19', red: RED, hot: RED, stop: RED, hit: RED, cy: '#3fa0bd', press: RED, pickup: '#221e19', lid: '', bg: '' };
const THIN = { t: 0.7, g: 0.8, gr: 0.9, fret: 0.8, l: 0.9, s: 0.9 }, THICK = { bow: 3.2, stick: 2.4, rod: 3, bridge: 2.4, stay: 2, play: 2.6 };
function model(op, patch, w, h, key = 60) {
  const P = root.S88ModelPictures, look = a => {
    const c = (/(?:^| )mp-(\w+)(?: |$)/.exec(a.class || '') || [])[1] || 'l'; if (c === 'air') return { weight: 1.4, ink: BLUE, live: 'air' };
    return { fill: WASH[c] || '', wash: { k: 0.72, d: 0.72, W: 0.4, s: 0.5 }[c], weight: c === 'd' ? 0 : THICK[c] || THIN[c] || 1.6, faint: 't g'.includes(c), ...(/^(play|hit|hot|press|stop)$/.test(c) ? { ink: RED, live: 'sound' } : {}) };
  };
  return { w, h, parts: fromSvg(P.draw(op, patch || {}, w, h, { key, bare: true, dry: true, still: true }), look) };
}

// ------------------------------------------------------------------------------------------------- the faces
const e2 = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), R = (x, y, w, h, c = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${c}"/>`, C = (x, y, r, c = '') => `<circle cx="${x}" cy="${y}" r="${r}" class="${c}"/>`;
/** what a face's file draws with, each thing as the few lines that a pen would give it */
const PEN = { esc: e2, word: (t, x, y, o = {}) => `<text x="${x}" y="${y}" font-size="${(o.size || 5.2) * 1.5}" text-anchor="${o.anchor || 'middle'}">${e2(t)}</text>`, line: (a, b, c, d) => `<path d="M${a} ${b}L${c} ${d}"/>`, path: d => `<path d="${d}"/>`,
  plate: (x, y, w, h) => R(x, y, w, h, 'plate'), key: o => R(o.x, o.y, o.w, o.h, 'key') + (o.t ? PEN.word(o.t, o.x + o.w / 2, o.y + o.h / 2 + 3, { size: 6 }) : ''), glow: (x, y) => C(x, y, 4, 'lamp'), jewel: (x, y) => C(x, y, 9, 'lamp'), screw: (x, y) => C(x, y, 3), ink: t => t };
function face(c, at) {
  const { x, y } = c, r = c.r || 15, w = c.w || (c.as === 'across' ? 100 : 28), h = c.h || (c.as === 'slider' ? 110 : 92), v = clamp(at(c), 0, 1), a = (v * 270 - 225) * Math.PI / 180;
  const name = c.label ? PEN.word(c.label, x, y + (/fader|slider/.test(c.as) ? h / 2 + 10 : c.as === 'across' ? 20 : r + 14), { size: 5.6 }) : '';
  if (c.as === 'across') return `<path d="M${x - w / 2} ${y}h${w}"/>` + R(x - w / 2 + v * (w - 14), y - 8, 14, 16, 'cap') + name;
  if (/fader|slider/.test(c.as)) return `<path d="M${x} ${y - h / 2}v${h}"/>` + R(x - 9, y + h / 2 - 12 - v * (h - 12), 18, 12, 'cap') + name;
  if (c.as === 'lamp') return C(x, y, 5, 'lamp') + name;
  if (c.as && !/knob/.test(c.as)) return R(x - 12, y - 14, 24, 28, 'cap') + name;
  return C(x, y, r, 'cap') + `<path class="hand" d="M${f1(x + Math.cos(a) * r * 0.25)} ${f1(y + Math.sin(a) * r * 0.25)}L${f1(x + Math.cos(a) * r * 0.92)} ${f1(y + Math.sin(a) * r * 0.92)}"/>` + name;
}
/** VALUE(k): where a control stands, 0 to 1 */
function panel(spec, w, value = () => 0.5) {
  const k = w / spec.w, part = f => { try { return typeof f === 'function' ? String([f(PEN)].flat(3).join('')) : ''; } catch { return ''; } }; // (what a face draws with more than a pen has is left out)
  const text = R(0, 0, spec.w, spec.h, 'case') + part(spec.body) + part(spec.print) + (spec.controls || []).map(c => face(c, q => value(q.k) ?? 0.5)).join('') + part(spec.over);
  const parts = fromSvg(text, (a, tag) => (tag === 'text' ? {} : { fill: { case: '#b98a4e', plate: '#7d8c98', key: '#c0912c', cap: '#5d3b1c', lamp: RED }[a.class] || '', wash: { case: 0.14, plate: 0.1, key: 0.14 }[a.class], weight: { case: 2.2, hand: 2.2 }[a.class] || 1.2, faint: !a.class }), [k, 0, 0, k, 0, 0])
    .filter(p => p.text == null || (p.size = Math.max(p.size, 8)) && p.text.length * p.size * 0.62 < w); // (a word as small as a panel's cannot be read by hand)
  const taken = [], clear = parts.filter(p => { if (p.text == null) return true; const l = p.text.length * p.size * 0.62, x = p.align === 'middle' ? p.x - l / 2 : p.x, b = [x, p.y - p.size, x + l, p.y]; if (taken.some(q => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3])) return false; taken.push(b); return true; });
  return { w, h: spec.h * k, parts: clear };
}

// ------------------------------------------------------------------------------------------------- the Table's things
function solids(list, w, h) {
  const see = (x, y, z) => [y + x * 0.42, -z + x * 0.3], parts = [], add = (line, fill, near, more) => parts.push({ line, closed: true, fill, weight: 1.6, near, ...more });
  const spin = (x, y, t) => { const a = (t || 0) * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
  for (const [kind, x, y, z, a, b, c, t] of list) {
    if (kind === 'box') {
      const P = (i, j, k) => { const [u, v] = spin(i * a / 2, j * b / 2, t); return see(x + u, y + v, z + (k ? c : 0)); };
      add([P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1)], '#b98a4e', x); add([P(-1, 1, 1), P(1, 1, 1), P(1, 1, 0), P(-1, 1, 0)], '#5d3b1c', x); add([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], '#e9d3a8', x);
    } else if (kind === 'cylinder') {
      const turn = ring(0, 0, 1, 1, 24), top = turn.map(([u, v]) => see(x + u * a, y + v * a, z + b)), low = turn.map(([u, v]) => see(x + u * a, y + v * a, z)), l = Math.min(...top.map(p => p[0])), r = Math.max(...top.map(p => p[0])), end = (q, e) => q.find(p => p[0] === e) || q[0];
      add([end(top, l), ...low.filter(p => p[1] >= end(low, l)[1]).sort((m, n) => m[0] - n[0]), end(top, r)], '#7d8c98', x); add(top, '#e9e1cc', x + 0.01);
    } else if (kind === 'sphere') { const m = see(x, y, z + a); add(ring(m[0], m[1], a), '#c0912c', x); }
    else { const [u, v] = spin(b / 2, 0, t), p = see(x - u, y - v, z + a), q = see(x + u, y + v, z + a), g = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2, arc = (m, from) => Array.from({ length: 9 }, (_, i) => [m[0] + a * Math.cos(from + i / 8 * Math.PI), m[1] + a * Math.sin(from + i / 8 * Math.PI)]); add([...arc(p, g), ...arc(q, g + Math.PI)], '#7d8c98', x); }
  }
  return fit({ parts: parts.sort((p, q) => p.near - q.near) }, w, h);
}
function fit({ parts }, w, h, pad = 14) {
  const all = parts.flatMap(p => p.line || [[p.x, p.y]]), xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), wide = Math.max(...xs) - x0 || 1, high = Math.max(...ys) - y0 || 1, k = Math.min((w - 2 * pad) / wide, (h - 2 * pad) / high);
  const put = ([x, y]) => [(x - x0) * k + (w - wide * k) / 2, (y - y0) * k + (h - high * k) / 2];
  return { w, h, parts: parts.map(p => (p.line ? { ...p, line: p.line.map(put) } : p)) };
}

// ------------------------------------------------------------------------------------------------- the blocks
/** each is drawn in a cell W by H, from its settings V, 0 to 1. AT: { t, on, vu }, and at rest t 0, vu 0 */
const over = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), L = (line, more) => ({ line, weight: 2, ...more }), T = (text, x, y, more) => ({ text, x, y, size: 11, faint: true, align: 'middle', ...more });
const axes = (w, h) => [L([[0, h], [w, h]], { weight: 1.2, faint: true }), L([[0, 0], [0, h]], { weight: 1.2, faint: true })];
const dot = (x, y, r = 5, more) => L(ring(x, y, r, r, 14), { closed: true, fill: RED, wash: 0.85, ink: RED, weight: 1.2, ...more });
/** a hanging or lying coil: N turns from x0 to x1 */
const coil = (x0, x1, y, r, n, push = () => 0) => over(n * 14, u => [x0 + (x1 - x0) * (u + push(u)) + r * 0.45 * Math.cos(u * n * TAU), y + r * Math.sin(u * n * TAU)]);
const bell = (hz, at, wide) => Math.exp(-(((hz - at) / wide) ** 2));
const BLOCKS = {
  wave: ([shape = 0], w, h, at) => [L([[0, h / 2], [w, h / 2]], { weight: 1, faint: true }), L(over(90, u => { const p = (u * 3 + at.t * 0.6) % 1, saw = 1 - 2 * p, sin = Math.sin(p * TAU); return [u * w, h / 2 - (sin * (1 - shape) + saw * shape) * h * (0.3 + 0.12 * at.vu)]; }), { live: 'sound' })],
  noise: ([air = 0.5], w, h, at) => [L(over(110, u => { const r = Math.sin((Math.floor(u * 110) + Math.floor(at.t * 14)) * 91.7) * 43758.5; return [u * w, h / 2 + ((r - Math.floor(r)) - 0.5) * h * (0.25 + 0.6 * air) * (at.on ? 0.4 + at.vu : 1)]; }), { weight: 1.4, live: 'sound' })],
  sway: ([rate = 0.4, depth = 0.6], w, h, at) => { const hz = 0.12 * 40 ** rate, y = u => h / 2 - Math.sin(u * TAU * (1 + rate * 4) ) * h * 0.42 * depth, u = at.t * hz / (1 + rate * 4) % 1; return [L([[0, h / 2], [w, h / 2]], { weight: 1, faint: true }), L(over(90, u => [u * w, y(u)])), dot(u * w, y(u))]; },
  filter: ([cut = 0.6, res = 0], w, h, at) => { const y = u => { const o = (u - cut) * 8; return h - h * 0.62 * Math.min(1.5, 1 / Math.sqrt(1 + 2 ** (o * 2.2)) + res * 0.75 * bell(o, 0, 0.55)); }; return [...axes(w, h), ...(at.on ? [L([...over(60, u => [u * w, y(u) + (h - y(u)) * (1 - 0.35 - 0.6 * at.vu)]), [w, h], [0, h]], { closed: true, fill: RED, wash: 0.2, weight: 0 })] : []), L(over(80, u => [u * w, y(u)]), { weight: 2.4 }), T(msg('sketch-low'), 14, h + 15), T(msg('sketch-high'), w - 16, h + 15)]; },
  peak: ([at0 = 0.5, q = 0.5], w, h) => [...axes(w, h), L(over(90, u => [u * w, h - h * (0.05 + 0.85 * bell(u, 0.1 + 0.75 * at0, 0.28 - 0.2 * q))]), { weight: 2.4 }), L([[w * (0.1 + 0.75 * at0), h], [w * (0.1 + 0.75 * at0), h * 0.12]], { dash: '4 6', weight: 1.2, ink: RED }), T(msg('sketch-low'), 14, h + 15), T(msg('sketch-high'), w - 16, h + 15)],
  peaks: ([vowel = 0, size = 0.5], w, h) => { const V = [[0.42, 0.55, 0.8], [0.3, 0.68, 0.83], [0.2, 0.74, 0.88], [0.3, 0.44, 0.78], [0.2, 0.38, 0.76]], p = clamp(vowel, 0, 1) * 4, k = Math.min(3, Math.floor(p)), f = V[k].map((v, i) => (v + (V[k + 1][i] - v) * (p - k)) - (size - 0.5) * 0.12); return [...axes(w, h), L(over(120, u => [u * w, h - h * Math.max(0.04, 0.9 * bell(u, f[0], 0.05), 0.65 * bell(u, f[1], 0.045), 0.4 * bell(u, f[2], 0.05))]), { weight: 2.4 }), ...f.map((v, i) => T(String(i + 1), v * w, h - h * [0.9, 0.65, 0.4][i] - 8, { faint: false, ink: RED }))]; },
  comb: ([wait = 0.5, back = 0.4], w, h, at) => { const gap = 2.5 + (1 - wait) * 7, slide = at.on ? Math.sin(at.t * 1.1) * 0.12 : 0; return [...axes(w, h), L(over(170, u => [u * w, h - h * (0.86 * Math.abs(Math.cos(Math.PI * gap * (u + slide * u))) ** (0.7 + 2 * back) + 0.03)]))]; },
  bend: ([drive = 0.5], w, h, at) => { const g = 1 + drive * 14, y = v => h / 2 - Math.tanh(v * g) / Math.tanh(g) * h * 0.44; return [L([[0, h / 2], [w, h / 2]], { weight: 1, faint: true }), L([[w / 2, 0], [w / 2, h]], { weight: 1, faint: true }), L([[0, h * 0.94], [w, h * 0.06]], { weight: 1.2, dash: '4 6', faint: true }), L(over(70, u => [u * w, y(u * 2 - 1)]), { weight: 2.6 }), ...(at.on ? [dot(w / 2 + at.vu * w * 0.46, y(at.vu * 0.92))] : [])]; },
  steps: ([bits = 0.5, rate = 0.5], w, h) => { const n = Math.round(3 + bits * 14), m = Math.round(5 + rate * 40), y = u => Math.sin(u * TAU * 1.5), line = []; for (let i = 0; i < m; ++i) { const v = Math.round(y(i / m) * n) / n; line.push([i / m * w, h / 2 - v * h * 0.42], [(i + 1) / m * w, h / 2 - v * h * 0.42]); } return [L(over(70, u => [u * w, h / 2 - y(u) * h * 0.42]), { faint: true, dash: '4 6', weight: 1.4 }), L(line, { weight: 2.2 })]; },
  ring: ([freq = 0.4, shape = 0], w, h, at) => { const n = 4 + Math.round(freq * 22), sq = v => (shape > 0.5 ? Math.sign(v) * 0.9 : v), slow = u => Math.sin(u * TAU * 1.5 - at.t * 2), fast = u => sq(Math.sin(u * TAU * n)); return [L(over(60, u => [u * w * 0.3, h * 0.26 - slow(u) * h * 0.17])), L(over(150, u => [u * w * 0.3, h * 0.78 - fast(u) * h * 0.15]), { ink: BLUE }), L(ring(w * 0.44, h / 2, 17), { closed: true, fill: '#c0912c' }), L([[w * 0.44 - 7, h / 2 - 7], [w * 0.44 + 7, h / 2 + 7]]), L([[w * 0.44 + 7, h / 2 - 7], [w * 0.44 - 7, h / 2 + 7]]), L([[w * 0.31, h * 0.28], [w * 0.41, h * 0.41]], { weight: 1.3 }), L([[w * 0.31, h * 0.76], [w * 0.41, h * 0.59]], { weight: 1.3 }), L(over(220, u => [w * 0.52 + u * w * 0.48, h / 2 - slow(u) * fast(u) * h * 0.36]), { ink: RED, weight: 1.7 })]; },
  heads: ([time = 0.4, back = 0.4, wow = 0.2], w, h, at) => { const y = h * 0.62, r = Math.min(h * 0.26, w * 0.13), x0 = w * 0.33, x1 = x0 + w * (0.08 + 0.26 * time), turn = at.t * 2.4 + Math.sin(at.t * 3) * wow, reel = x => [L(ring(x, h * 0.28, r), { closed: true, fill: '#c0912c' }), ...[0, 1, 2].map(i => L([[x, h * 0.28], [x + r * 0.8 * Math.cos(turn + i * TAU / 3), h * 0.28 + r * 0.8 * Math.sin(turn + i * TAU / 3)]], { weight: 1.6 }))], head = (x, ink) => L([[x - 10, y + 6], [x + 10, y + 6], [x + 10, y + 30], [x - 10, y + 30]], { closed: true, fill: ink, ink });
    return [...reel(w * 0.16), ...reel(w * 0.84), L([[w * 0.16 - r, h * 0.28], ...over(40, u => [w * 0.1 + u * w * 0.8, y + Math.sin(u * 30 + at.t * 6) * wow * 6]), [w * 0.84 + r, h * 0.28]], { weight: 2.2 }), head(x0, RED), head(x1, BLUE), T(msg('sketch-write'), x0 - 14, y + 46, { align: 'end', ink: RED, faint: false }), T(msg('sketch-read'), x1 + 12, y + 46, { align: 'start', ink: BLUE, faint: false }), ...(back > 0.02 ? [L(over(24, u => [x1 + (x0 - x1) * u, y + 32 + Math.sin(u * Math.PI) * (h * 0.24)]), { ink: BLUE, weight: 0.8 + back * 3.5 }), L([[x0 + 9, y + 41], [x0, y + 33], [x0 + 1, y + 45]], { ink: BLUE, weight: 1.6 })] : [])]; },
  plate: ([decay = 0.5, damp = 0.3], w, h, at) => { const s = w * 0.12, y = h * 0.86, face = [[s, h * 0.1], [w - s * 0.4, h * 0.02], [w - s * 0.4, y - h * 0.06], [s, y]], cx = w * 0.48, cy = h * 0.45, n = 2 + Math.round(decay * 5); return [L(face, { closed: true, fill: '#7d8c98', weight: 2.4 }), ...[[s, h * 0.1, s - 16, -4], [w - s * 0.4, h * 0.02, w - s * 0.4 + 16, -8], [s, y, s - 16, h + 4], [w - s * 0.4, y - h * 0.06, w - s * 0.4 + 16, h]].map(([a, b, c, d]) => L([[a, b], [(a + c) / 2 + 3, (b + d) / 2 - 3], [(a + c) / 2 - 3, (b + d) / 2 + 3], [c, d]], { weight: 1.4 })), ...Array.from({ length: n }, (_, i) => { const p = ((i + (at.t * 1.4) % 1) / n), r = (at.on ? p : (i + 1) / n) * Math.min(w, h * 1.6) * 0.36; return L(ring(cx, cy, r, r * 0.62), { closed: true, weight: Math.max(0.6, 2.2 * (1 - p * (0.4 + damp * 0.6))), ink: at.on ? RED : INK, faint: p > 0.6 || !at.on, live: 'sound' }); }), dot(cx, cy, 6), T(msg('sketch-shaken'), w * 0.8, h * 0.78, { faint: false })]; },
  spring: ([long = 0.5, bounce = 0.4], w, h, at) => { const x0 = w * 0.1, x1 = w * (0.62 + 0.28 * long), n = Math.round(12 + long * 14), kick = u => (at.on ? at.vu : 0) * (0.03 + bounce * 0.05) * Math.sin(u * 9 - at.t * 14); return [L(box(2, h * 0.08, w - 4, h * 0.84), { closed: true, fill: '#7d8c98', wash: 0.12, weight: 2.2 }), ...[0.32, 0.68].flatMap((y, i) => [L(coil(x0, x1, h * y, h * 0.1, n + i * 3, kick), { weight: 1.7, live: 'sound' }), L([[2, h * y], [x0, h * y]], { weight: 1.4 }), L([[x1, h * y], [w - 2, h * y]], { weight: 1.4 })]), T(msg('sketch-shaken'), w * 0.1, h + 14, { align: 'start' }), T(msg('sketch-heard'), w * 0.92, h + 14, { align: 'end' })]; },
  room: ([size = 0.5, damp = 0.3], w, h, at) => { const k = 0.5 + size * 0.5, W = w * 0.9 * k, H = h * 0.95 * k, x = (w - W) / 2, y = (h - H) / 2, i = 0.22, back = box(x + W * i, y + H * i, W * (1 - 2 * i), H * (1 - 2 * i)), out = box(x, y, W, H), a = [x + W * 0.2, y + H * 0.76], b = [x + W * 0.8, y + H * 0.7]; return [L(out, { closed: true, weight: 2.4, fill: '#b98a4e', wash: 0.12 }), L(back, { closed: true, fill: '#e9e1cc' }), ...out.map((p, j) => L([p, back[j]], { weight: 1.5 })), ...[[W * 0.5, H * 0.06], [W * 0.04, H * 0.4], [W * 0.95, H * 0.3], [W * 0.5, H * 0.95]].map(([u, v], j) => L([a, [x + u, y + v], b], { weight: Math.max(0.7, 1.8 - damp * 1.2), dash: j ? '5 6' : '', ink: RED, faint: at.on && Math.floor(at.t * 5) % 4 !== j, live: 'sound' })), dot(...a, 6), dot(...b, 6, { ink: BLUE, fill: BLUE })]; },
  squeeze: ([thr = 0.5, ratio = 0.5], w, h, at) => { const t = 0.15 + thr * 0.75, y = u => (u < t ? u : t + (u - t) * (1 - ratio * 0.95)); let u = 0; if (at.on) while (u < 1 && y(u) < at.vu) u += 0.02; return [...axes(w, h), L([[0, h], [w, 0]], { dash: '4 6', weight: 1.2, faint: true }), L([[t * w, h], [t * w, h - t * h]], { dash: '4 6', weight: 1.2, ink: RED }), L([[0, h], [t * w, h - t * h], [w, h - y(1) * h]], { weight: 2.6 }), ...(at.on ? [dot(u * w, h - y(u) * h)] : []), T(msg('sketch-soft-in'), 22, h + 15), T(msg('sketch-loud-in'), w - 24, h + 15)]; },
  curve: ([a = 0.1, r = 0.5], w, h) => { const x = w * (0.04 + 0.3 * a), y = w * 0.62, e = y + w * (0.03 + 0.35 * r); return [...axes(w, h), L([[0, h], ...over(16, u => [x * u, h - h * 0.85 * (1 - (1 - u) ** 2)]), [y, h * 0.15], ...over(20, u => [y + (e - y) * u, h * 0.15 + h * 0.85 * (1 - (1 - u) ** 2.4)])], { weight: 2.4 }), T(msg('sketch-comes'), Math.max(20, x), h + 15), T(msg('sketch-goes'), (y + e) / 2, h + 15)]; },
  square: ([x = 0.5, y = 0.5], w, h) => { const s = Math.min(w, h), o = (w - s) / 2, px = o + x * s, py = s - y * s, mini = (cx, cy, f) => L(over(24, u => [cx - 15 + u * 30, cy - f(u * TAU) * 8]), { weight: 1.4 }); return [L(box(o, 0, s, s), { closed: true, weight: 2.2, fill: '#c0912c', wash: 0.1 }), mini(o + 22, 16, Math.sin), mini(o + s - 22, 16, v => 1 - v / Math.PI), mini(o + 22, s - 16, v => Math.sign(Math.sin(v))), mini(o + s - 22, s - 16, v => Math.asin(Math.sin(v)) / 1.57), L([[px, 0], [px, s]], { dash: '4 6', weight: 1, faint: true }), L([[o, py], [o + s, py]], { dash: '4 6', weight: 1, faint: true }), dot(px, py, 8)]; }
};
const GAP = 34;
function blocks(list, w, value = () => 0.5, now = null, h = 0) {
  const at = { t: now ? now.t : 0, on: !!now && now.on, vu: now ? clamp(now.vu, 0, 1) : 0 }, across = w / list.length - GAP < 190 && w < 520 ? 1 : list.length, rows = Math.ceil(list.length / across), parts = [];
  const cw = (w - 2 * GAP - (across - 1) * GAP) / across, ch = h ? h / rows - 62 : clamp(cw * 0.56, 96, rows > 1 ? 120 : 240), wide = Math.min(cw, ch * 2.6), tall = ch + 62;
  list.forEach(([name, ...args], i) => {
    const x = GAP + (i % across) * (cw + GAP) + (cw - wide) / 2, y = 30 + Math.floor(i / across) * tall, draw = BLOCKS[name]; if (!draw) throw new Error('No block is called ' + name);
    for (const p of draw(args.map(a => (typeof a === 'number' ? a : clamp(value(a) ?? 0.5, 0, 1))), wide, ch, at)) parts.push(p.line ? { ...p, line: p.line.map(([a, b]) => [a + x, b + y]) } : { ...p, x: p.x + x, y: p.y + y });
    parts.push(T(msg('sketch-block-' + name), x + wide / 2, y - 12, { size: 13, faint: false }));
    const arrow = (a, b, m) => parts.push(L([[a, m], [b, m]], { weight: 1.6 }), L([[b - 7, m - 5], [b, m], [b - 7, m + 5]], { weight: 1.6 }));
    if (across > 1 && i) arrow(x - GAP - (cw - wide) + 6, x - 7, y + ch / 2);
  });
  return { w, h: rows * tall + 4, parts };
}
/** a patch that has no shape, as what it is made of: at most two of what makes the sound, its filter, its envelope */
function chain(patch) {
  const ops = (patch.ops || []).filter(o => o.type && o.type !== 'OFF' && (o.level ?? 100) > 0), S = root.S88, wave = o => (/NOISE|GRAIN|WILD|SPLICE|CHAOS/.test(o.type) || o.type === 'OSC' && o.wave === S?.W?.NOISE ? ['noise', 0.5] : /VECTOR|TABLE/.test(o.type) ? ['square', 0.5, 0.5] : /FORMANT|VOICE/.test(o.type) ? ['peaks', 0.2, 0.5] : ['wave', o.type === 'OSC' && o.wave ? 1 : 0]);
  const out = ops.slice(0, 1).map(wave), k = v => clamp((v ?? 0) / 127, 0, 1), o = ops[0] || {};
  if (patch.cut != null && patch.cut < 127) out.push(['filter', k(patch.cut), k(patch.res)]);
  out.push(['curve', clamp((o.a ?? 0) / 100, 0, 1), clamp((o.r ?? 30) / 100, 0, 1)]);
  return out;
}
root.S88SketchScene = { fromSvg, model, panel, solids, blocks, chain, svg, fit, BLOCKS };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88SketchScene;
})(typeof window !== 'undefined' ? window : globalThis);
