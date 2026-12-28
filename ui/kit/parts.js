// THE RENDERED PARTS (docs/HIG.md 16): a knob, a slider, a slide switch, a matrix slot, printed keys, a plate and a screw as
// pictures of real ones, made by tools/blender and dyed here to any colour. They are the controls of ui/hw-controls.js in
// another dress: ask its renderKnobHtml, renderSliderHtml or renderToggleHtml for one with {part: true, cap: '#1f62c4'} and
// its bindControls gives it the same hands, keys and names. What this file adds is the drawing.
//
//   P.knob / P.slider / P.toggle    what hw-controls draws with, when asked for {part: true}
//     cap '#rrggbb' the cap; line the value's own line (the cap's colour); r a knob's radius (sm 15, md 20, lg 26); w, h the
//     room it has, at [x, y] in a panel; set [size, track, width] of its letters; ends [low, high] printed under a knob;
//     model another knob of MODELS (tall, selector, dial, ring, knurl, ribs, lobes, dome, bell); bare no name of its own; now its value
//     always printed over it; nums [[place 0..1, word]] round it. A switch's model bat is a lever
//   P.slot({dir, line, w, ...})     a matrix slot, its cap at a line: the slot is one tall column to take hold of anywhere
//   P.stand(slot, line)             its cap brought to a line (0: off, by the name); P.lineAt(side, y), P.lineY(side, line)
//   P.keys({low, octaves, w, h, attr})   keys printed upright, the high ones at the top: each a button with ATTR=note
//   P.plate(colour, at)             the style of an element of class pt-plate; AT moves the brushing, so no two are alike
//   P.screw(x, y, n)                a screw's head, its slot at one of four angles
//   P.print(text, o)                a word of ui/kit/lettering.js as a path for an <svg class="pt-ink">
//   P.jack(kind, colour)            the class and the style of an element that is a jack: quarter, small, hex, banana (of any colour),
//     joint. P.plug(el, kind, colour) puts a plug in it, its cord's colour; without a KIND it is pulled out
//   P.lamp(colour)                  the style of a lamp (class pt-lamp): dark glass, lit as far as its --v
//   P.metal(finish)                 the class of a surface of any colour: brushed, satin (anodised), wrinkle (paint), cloth, wood, paint (sprayed enamel), moulded (plastic), hammered (enamel in small pools), walnut (oiled)
//   P.add(kind, name)           another dyed picture, kit/parts/NAME.webp; P.ink(kind, colour) is it in a colour, for a style
//   P.show(el)                      EL has parts in it: their pictures come when it is on the screen, once for the page
//   P.near(el, on)                  EL is looked at closely (more than LO pixels a unit): the finer pictures, made when first asked for
//
// A picture is fetched when something first drawn needs it, so a page costs what is on it and no more.
// Until its picture is there a part is drawn flat, in its own colours and in its own place; so it is if none ever comes.
// A unit is a panel's pixel at 100%. A knob is three still layers and a pointer: the light does not turn with it. Another
// model has FRAMES pictures across the PERIOD its ribs repeat at, and is turned by what is left, at most half a frame.
(function (root) {
'use strict';
const doc = root.document, T = root.S88Type || (typeof require === 'function' ? (require('./lettering.js'), globalThis.S88Type) : null);
// (a knob's own pictures are finer: a panel's main one is drawn two and a half times the size it is rendered at)
// (FINE: how many times its size a knob's pieces are drawn before they are scaled down: parts.css says why)
const LO = 4, HI = 12, KNOB = { [LO]: 9, [HI]: 18 }, SLIDE = [18, 8], SHEEN = 0.045, PHASES = 8, FLUTE = 18, FINE = 10, BODY = 22 * FINE, FROM = -135, SWEEP = 270;
const LINES = ['#d3281f', '#c85a00', '#8f6b00', '#2f7d14', '#007a5e', '#0070a8', '#2b4fd8', '#7a2fd0', '#c01c80', '#14171b'], OFF = '#4b5159', WHITE = '#f4f4f2'; // (each line's reads on a light panel)
const RING = 6, UNDER = 13, LABEL = 5.2, SMALL = 4.3, PEN = 0.72, SIZES = { sm: 15, md: 20, lg: 26 }, LONG = { sm: 60, md: 84, lg: 136 };
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), hexOf = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : '');

// ======================================================================= the pictures
const lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const enc = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); });
const rgb = hex => [1, 3, 5].map(i => lin[parseInt(hex.slice(i, i + 2), 16)]), light = hex => { const l = rgb(hex); return l[0] * 0.21 + l[1] * 0.72 + l[2] * 0.07; };
// a knob's model: its pictures and the degrees they cover (tools/blender/parts.py has the same table), and where its line runs
const MODELS = { tall: { n: 3, period: 30, line: [9.5, 6.1] }, selector: { n: 27, period: 270 }, dial: { n: 1, line: [9.6, 5.4] }, ring: { n: 1, line: [7.5, 1.2], ink: '#16181c' }, knurl: { n: 1, period: 9, line: [9.4, 2.2], cap: 7.3 }, ribs: { n: 2, period: 20, line: [9, 2.6], cap: 10 }, dome: { n: 2, period: 15, line: [9.7, 3.2] }, bell: { n: 1, period: 7.5, line: [9.7, 2.6] }, lobes: { n: 4, period: 45, line: [9.6, 3.4], cap: 10 } };
const WIDE = { grain: 0, field: 0, satin: 4, wrinkle: 4, cloth: 4, wood: 2.5, paint: 4, moulded: 4, hammered: 4, walnut: 2, rail: 0, 'knob-selector': 12 }, fine = n => WIDE[n] ?? (/^knob/.test(n) ? 18 : 12); // (a file's pixels a unit; 0: used as it is)
const state = { on: false, failed: false, ms: 0, bytes: 0, near: false }, pics = {}, asked = new Map(), files = new Set(), made = new Set(), got = new Map(), keep = [];
let coming = null, css = null;
const canvas = (w, h) => Object.assign(doc.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const picture = src => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
const where = n => new URL('kit/parts/' + n + '.webp', doc.baseURI).href;
const rest = () => new Promise(ok => setTimeout(ok, 0));

/** a piece of a picture, SX, SY, W by H of it, at PER pixels a unit */
function cut(name, per, sx = 0, sy = 0, w = pics[name].width, h = pics[name].height) {
  const k = Math.min(1, (/^knob/.test(name) ? KNOB[per] : per) / fine(name)), c = canvas(w * k, h * k), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(pics[name], sx, sy, w, h, 0, 0, c.width, c.height); return c;
}
/** a part dyed: black + colour x (white - black), light by light. INLAY: [half width, half height, colour] of a flat middle */
function dye(black, white, colour, per, inlay) {
  const g = white.getContext('2d'), w = white.width, h = white.height, a = black && black.getContext('2d').getImageData(0, 0, w, h).data, out = g.getImageData(0, 0, w, h), d = out.data, c = rgb(colour), m = inlay && rgb(inlay[2]);
  for (let i = 0, n = 0; i < d.length; i += 4, ++n) {
    if (!d[i + 3]) continue;
    const use = m && Math.abs(n % w - w / 2) < inlay[0] * per && Math.abs(Math.floor(n / w) - h / 2) < inlay[1] * per ? m : c;
    for (let k = 0; k < 3; ++k) { const b = a ? lin[a[i + k]] : 0; d[i + k] = enc[Math.min(4096, Math.round(4096 * (b + use[k] * Math.max(0, lin[d[i + k]] - b))))]; }
  }
  const o = canvas(w, h); o.getContext('2d').putImageData(out, 0, 0); return o;
}
/** what can be dyed: a picture by its kind and colour, at PER */
const DYES = {
  // (a dark metal keeps a little sheen of its own)
  top: (c, per) => { const l = rgb(c), s = SHEEN * Math.max(0, 1 - Math.max(...l) / 0.2); return dye(null, cut('knob-top', per), '#' + l.map(v => enc[Math.round(4096 * Math.min(1, v + s))].toString(16).padStart(2, '0')).join(''), per); },
  // (its line is dark on a light one; the shade under it is every slider's)
  cap: (c, per) => { const p = pics['slider-cap'], w = p.width / 2, x = (w - SLIDE[0] * HI) / 2, y = (p.height - SLIDE[1] * HI) / 2, at = n => cut('slider-cap', per, n * w + x, y, SLIDE[0] * HI, SLIDE[1] * HI); return dye(at(0), at(1), c, per, [8.5, 0.6, light(c) > 0.4 ? '#17181b' : WHITE]); },
  thumb: (c, per) => dye(...both('thumb', per), c, per),
  out: (c, per) => dye(...both('matrix-cap', per), c, per),
  in: (c, per) => dye(...both('matrix-cap', per), c, per, [4.75, 3.55, WHITE]),
  bat: (c, per) => dye(...rows('bat', per), c, per),
};
/** the file each is made from (a knob's model, a jack, a plug, a lamp: its own) */
const FILE = { top: 'knob-top', cap: 'slider-cap', thumb: 'thumb', out: 'matrix-cap', in: 'matrix-cap' };
for (const m of Object.keys(MODELS)) { FILE[m] = 'knob-' + m; DYES[m] = (c, per) => dye(...rows(FILE[m], per), c, per); }
for (const n of ['jack-banana', 'plug-round', 'plug-stack', 'lamp']) DYES[n] = (c, per) => dye(...both(n, per), c, per);
const both = (name, per) => { const w = pics[name].width / 2; return [cut(name, per, 0, 0, w), cut(name, per, w, 0, w)]; };
const rows = (name, per) => { const { width: w, height } = pics[name], h = height / 2; return [cut(name, per, 0, 0, w, h), cut(name, per, 0, h, w, h)]; };
/** a canvas as an address a style can name, ready to be drawn */
async function address(c) { const b = await new Promise(ok => c.toBlob(ok, 'image/png')), u = URL.createObjectURL(b); state.bytes += c.width * c.height * 4; keep.push(await picture(u)); return u; }
const rule = (per, vars) => (vars.length ? `${per === LO ? ':root' : '.is-near'}{${vars.join(';')}}\n` : '');
const file = n => { if (!got.has(n)) got.set(n, picture(where(n)).then(i => { pics[n] = i; })); return got.get(n); };
const turned = src => { const c = canvas(src.height, src.width), g = c.getContext('2d'); g.rotate(Math.PI / 2); g.drawImage(src, 0, -src.height); return c; };

/** every picture asked for that is not made yet, at PER */
async function make(per) {
  const inks = [...asked].filter(([k]) => !made.has(per + k)), still = [...files].filter(n => !made.has(per + n)); for (const k of [...inks.map(x => x[0]), ...still]) made.add(per + k);
  await Promise.all([...new Set([...inks.map(([, [kind]]) => FILE[kind] || kind), ...still])].map(file)); const vars = []; let t = performance.now();
  const add = async (k, c) => { vars.push(`--pt-${k}:url(${typeof c === 'string' ? c : await address(c)})`); if (performance.now() - t > 12) { await rest(); t = performance.now(); } }; // (a frame is let through)
  for (const n of still) {
    if (n === 'slider-cap') { const half = pics[n].width / 2; await add('cap-shade', cut(n, per, half, 0, half)); continue; }
    if (n in WIDE && !/^knob/.test(n)) { if (per === LO) { await add(n, pics[n].src); if (n === 'wood') await add('wood-up', turned(pics[n])); } continue; } // (a tile is as fine as it will be)
    await add(n, per === HI ? pics[n].src : cut(n, per)); // (what is not dyed is, at its full size, the file itself)
  }
  for (const [k, [kind, colour]] of inks) await add(k, DYES[kind](colour, per));
  css.append(rule(per, vars)); if (per === LO) for (const n of [...still, ...inks.map(([, [kind]]) => FILE[kind] || kind)]) doc.documentElement.classList.add('has-' + n);
}
async function load() {
  const t = performance.now(); css = doc.createElement('style'); doc.head.append(css); css.append(rule(LO, [`--pt-cut:${9 * LO}`]));
  await make(LO); state.on = true; doc.documentElement.classList.add('has-parts'); await make(LO); state.ms = Math.round(performance.now() - t); if (state.near) finer();
}
let finest = null;
function finer() { return finest = finest || (async () => { css.append(rule(HI, [`--pt-cut:${9 * HI}`])); await make(HI); })(); }
let soon = 0;
const more = () => { if (state.on && !soon) soon = setTimeout(() => { soon = 0; make(LO).catch(e => root.S88Faults.warn('the drawn knobs and keys', e)); if (finest) finest.then(() => make(HI)); }, 0); };
/** another file's part, dyed as these are: its picture NAME has the black over the white (docs/CLASSICS.md); PER, its pixels a unit when they are not twelve */
const add = (kind, name, per) => { FILE[kind] = name; if (per) WIDE[name] = per; DYES[kind] = (c, per) => dye(...rows(name, per), c, per); };
/** pictures that are used as they are */
const need = (...names) => { for (const n of names) if (!files.has(n)) { files.add(n); more(); } };
/** a colour of a part: the custom property that will have its picture */
function ink(kind, colour) {
  const k = kind + '-' + colour.slice(1); if (!asked.has(k)) { asked.set(k, [kind, colour]); more(); }
  return `var(--pt-${k})`;
}
const fetchAll = () => { coming = coming || load().catch(e => { state.failed = true; root.S88Faults.warn('the drawn knobs and keys', e); }); return coming; };
const eye = doc && root.IntersectionObserver ? new root.IntersectionObserver(list => { if (list.some(e => e.isIntersecting)) { eye.disconnect(); fetchAll(); } }) : null;
function show(el) { if (coming || !el || !doc) return; if (eye) eye.observe(el); else fetchAll(); }
function near(el, on) { el.classList.toggle('is-near', on); if (on && !state.near) { state.near = true; if (state.on) finer(); } }

// ======================================================================= the drawing
const spot = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)], angle = u => FROM + SWEEP * u;
const arc = (r, a, b) => { if (Math.abs(b - a) < 1.5) return ''; const [x0, y0] = spot(r, a), [x1, y1] = spot(r, b); return `M${f(x0)},${f(y0)}A${f(r)},${f(r)} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${f(x1)},${f(y1)}`; };
const spoke = (a, b, deg) => { const p = spot(a, deg), q = spot(b, deg); return `M${f(p[0])},${f(p[1])}L${f(q[0])},${f(q[1])}`; };
const say = (t, o) => T.draw(t, o).d, wide = (t, size = LABEL, track) => T.draw(t, { size, track }).w;
const print = (t, o) => `<path data-t="${esc(t)}"${o.face === 'stencil' ? ' class="is-cut-out"' : ''}${` style="--w:${o.pen || T.nib(o.size, o.face)}px"`} d="${say(t, o)}"/>`;
/** the value's line in the cap's own colour; a light cap's in a grey that shows on the metal */
const tint = hex => (light(hex) > 0.55 ? '#7d858e' : hex);
/** which of the 8 pictures of the flutes an angle is */
const phase = deg => Math.round((((deg % FLUTE) + FLUTE) % FLUTE) / FLUTE * PHASES) % PHASES;
/** a knob's middle, and where a name stands under it, from the top of its room */
const middle = (r, h) => RING + r + Math.max(0, (h - 2 * r - RING - UNDER) / 2), under = (r, h) => middle(r, h) + r + 4 + LABEL + (r > 20 ? 0.6 : 0);
const room = o => { const [x, y] = o.at || []; return `${o.at ? `position:absolute;left:${f(x)}px;top:${f(y)}px;` : ''}width:${f(o.w)}px;height:${f(o.h)}px;`; };
/** (TYPE: a name to be read at arm's length is given its height in px. Its value is then on a tag over the control, and the name stays: ui/kit/classic-lay.js) */
const letters = o => o.set || (o.type ? [o.type, 0.08, 1] : [LABEL, 0.26, 1]);
/** a control's words: its name, and the value that takes its place while it is touched */
const words = (o, y) => { const [size, track, w] = letters(o); return `<g class="pt-name"><path style="--w:${T.nib(size)}px" d="${o.label ? say(o.label, { x: o.w / 2, y, size, track, wide: w, anchor: 'middle' }) : ''}"/></g>${o.bare || o.type ? '<path class="pt-tag"/>' : ''}<path class="pt-says"/>`; };

/** which picture of a model an angle is, and the degrees left over that it is turned by */
function frameOf(m, deg) {
  const { n, period } = MODELS[m]; if (!period) return [0, 0]; const step = period / n;
  if (m === 'selector') { const i = clamp(Math.round((deg - FROM) / step - 0.5), 0, n - 1); return [i, deg - FROM - (i + 0.5) * step]; }
  const i = Math.round((((deg % period) + period) % period) / step); return [i % n, ((deg % period) + period) % period - i * step];
}
/** a model's body and its line. The line is pale, or dark on a pale cap */
function modelHtml(m, cap, deg, point) {
  const M = MODELS[m], [i, left] = frameOf(m, deg), art = m === 'selector' ? (need('knob-selector'), 'var(--pt-knob-selector, var(--flat))') : ink(m, cap).replace(')', ', var(--flat))'), dark = '#16181c', pale = '#f3f3ee';
  const bar = (a, b, c) => `<b style="top:${f(-a * FINE)}px;height:${f((a - b) * FINE)}px;background:${c}"></b>`, on = point || (light(cap) > 0.36 ? dark : pale), line = !M.line ? '' : M.ink ? bar(...M.line, M.ink) : M.cap && M.cap < M.line[0] ? bar(M.line[0], M.cap, pale) + bar(M.cap, M.line[1], on) : bar(...M.line, on);
  return `<i class="pt-model" style="background:${art} ${-i * BODY}px 0 / ${M.n * BODY}px ${BODY}px;transform:rotate(${f(left)}deg)"></i><i class="pt-line" style="transform:rotate(${f(deg)}deg)">${line}</i>`;
}
/** o: hw-controls' own, with cap, r, w, h, at, set, ends. s: {u, origin, notches, text}. OPEN(style, attrs) is its opening tag */
function knob(o, s, open) {
  const model = MODELS[o.model] ? o.model : '', bare = !!o.bare, r = o.r || SIZES[o.size] || SIZES.md, name = bare ? '' : o.label || '', cap = hexOf(o.cap) || '#30343b', h = o.h || 2 * r + RING + UNDER + 4, w = o.w || Math.ceil(Math.max(2 * r + 2 * RING + 6, name ? wide(name, letters(o)[0], letters(o)[1]) + 6 : 0)), q = Object.assign({}, o, { w, h, label: name }), mid = w / 2, cy = o.type ? h - o.type - 11 - r : bare ? r + RING + Math.max(0, (h - 2 * r - 2 * RING - 7) / 2) : middle(r, h) + (o.now ? 3 : 0), y = o.type ? h - 3 : bare ? Math.min(h - 0.6, cy + r + RING + 5) : under(r, h) + (o.now ? 3 : 0), steps = s.notches ? s.notches - 1 : 10; let marks = '', ends = '';
  for (let i = 0; i <= steps; ++i) { const v = i / steps, long = i === 0 || i === steps || Math.abs(v - (s.origin || 0.5)) < 0.01; marks += spoke(r + 3.6, r + (long ? 6 : 4.9), angle(v)); }
  if (o.nums) for (const [u, t] of o.nums) { const [x, dy] = spot(r + 9.4, angle(u)), up = Math.abs(u - 0.5) <= 0.45 ? 2.2 : name && wide(name, ...letters(o).slice(0, 2)) / 2 > Math.abs(x) - 2 || r < 20 ? -2.4 : 2.2; ends += say(t, { x: mid + x, y: cy + dy + up, size: SMALL, track: 0.14, anchor: Math.abs(u - 0.5) < 0.05 ? 'middle' : u < 0.5 ? 'end' : 'start' }); }
  else if (o.ends && r > 20) { const [x, dy] = spot(r + 8, 135), tw = o.ends.map(t => wide(t, SMALL)); if (mid - x - Math.max(...tw) > 1 && wide(name) / 2 < x - 1) ends = say(o.ends[0], { x: mid - x, y: cy + dy + 4.4, size: SMALL, anchor: 'end' }) + say(o.ends[1], { x: mid + x, y: cy + dy + 4.4, size: SMALL }); }
  need('knob-shade'); if (!model) need('knob-body', 'knob-paint');
  const deg = angle(s.u), p = -phase(deg) * BODY, at = `transform="translate(${f(mid)} ${f(cy)})"`, over = o.now ? f(mid) + ',' + f(cy - r - 7.4) : '';
  return open(`${room(q)}--line:${hexOf(o.line) || tint(cap)};`, Object.assign({ 'data-r': f(r), 'data-says': f(mid) + ',' + f(y) }, bare ? { 'data-bare': '' } : {}, o.type ? { 'data-type': o.type } : {}, model ? { 'data-model': model } : {}, over ? { 'data-now': over } : {}))
    + `<svg class="pt-ink" aria-hidden="true"><path ${at} d="${marks}"/><path class="pt-arc" ${at} d="${arc(r + 2.2, angle(s.origin), deg)}"/>${ends ? `<path class="pt-ends" style="--w:${T.nib(SMALL)}px" d="${ends}"/>` : ''}${over ? `<path class="pt-now" d="${nowPath(over, s.text, w, o.type)}"/>` : ''}${words(q, y)}${o.mod ? modOf(at, r, o.mod) : ''}</svg>`
    + `<span class="pt-hit" style="left:${f(mid - r - 4)}px;top:${f(cy - r - 4)}px;width:${f(2 * r + 8)}px;height:${f(2 * r + 8)}px"></span><span class="pt-seat" style="left:${f(mid)}px;top:${f(cy)}px;transform:scale(${(r / 10 / FINE).toFixed(4)});--cap:${cap}${model ? '' : `;--pt-at:${ink('top', cap)}`}"><i class="pt-shade"></i>${model ? modelHtml(model, cap, deg, hexOf(o.point)) : `<i class="pt-body" style="background-position-x:${p}px"></i><i class="pt-ptr" style="transform:rotate(${f(deg)}deg)"><i style="transform:rotate(${f(-deg)}deg);background-position-x:${p}px"></i></i><i class="pt-top"></i>`}</span><span class="hw-val" style="top:${f(y - letters(q)[0] - 2)}px"${bare ? ' hidden' : ''}>${esc(s.text)}</span></div>`;
}
/** the value printed over a control, as large as fits */
const nowPath = (at, text, w, type = 0) => { const [x, y] = at.split(',').map(Number), size = type ? Math.min(type, 9) : LABEL, track = type ? 0.08 : 0.2, t = T.draw(text, { size, track }).w; return say(text, { x, y, size: t > w - 2 && !type ? size * (w - 2) / t : size, track, anchor: 'middle' }); };
const modOf = (at, r, m) => { const [x, y] = spot(r + 2.2, angle(m.now ?? m.hi)); return `<g class="pt-mod" ${at}><path d="${arc(r + 6.4, angle(m.lo), angle(m.hi))}"/><circle r="1.7" cx="${f(x)}" cy="${f(y)}"/></g>`; };
/** (upright only) o as a knob's, and length; bare: no name of its own, for one of a row in a table */
function slider(o, s, open) {
  const cap = hexOf(o.cap) || '#30343b', h = o.h || (o.length || LONG[o.size] || LONG.md) + 20.5, w = (need('slider-cap', 'slot-slider'), o.w) || Math.ceil(Math.max(26, o.label ? wide(o.label, letters(o)[0], letters(o)[1]) + 4 : 0)), q = Object.assign({}, o, { w, h }), bare = !!o.bare, mid = w / 2, top = 6.5, end = h - (o.type ? o.type + 11 : bare ? 6.5 : 14), len = end - top, steps = o.marks || (s.notches ? s.notches - 1 : bare ? 4 : 10); let marks = '';
  for (let i = 0; i <= steps; ++i) { const y = top + len * i / steps, long = i === 0 || i === steps || Math.abs(1 - i / steps - (s.origin || 0.5)) < 0.01, a = 4.4, b = bare || w < 24 ? (long ? 7.4 : 6) : long ? 9 : 6.6; marks += `M${f(mid - b)},${f(y)}H${f(mid - a)}M${f(mid + a)},${f(y)}H${f(mid + b)}`; }
  return open(`${room(q)}--line:${hexOf(o.line) || tint(cap)};--p:${s.u.toFixed(4)};--a:${Math.min(s.origin, s.u).toFixed(4)};--n:${Math.abs(s.u - s.origin).toFixed(4)};`, Object.assign({ 'data-says': f(mid) + ',' + f(h - 3) }, bare ? { 'data-bare': '' } : {}, o.type ? { 'data-type': o.type } : {}))
    + `<svg class="pt-ink" aria-hidden="true"><path d="${marks}"/>${words(q, h - 3)}</svg><span class="hw-sl-body pt-hit" style="top:${top}px;height:${f(len)}px"><span class="hw-sl-rail"><span class="pt-slot"></span><span class="hw-sl-fill"></span>${o.mod ? `<span class="hw-sl-mod" style="--a:${o.mod.lo};--n:${o.mod.hi - o.mod.lo}"></span>` : ''}<span class="hw-sl-cap" style="--cap:${cap};--pt-at:${ink('cap', cap)}"></span></span></span><span class="hw-val"${bare ? ' hidden' : ` style="top:${f(h - 11)}px"`}>${esc(s.text)}</span></div>`;
}
/** a slide switch: {on, label, name, tip, cap, w, h, at, set, y its middle, k its size, model 'bat', bare, attrs, cls, disabled} */
function toggle(o) {
  const bat = o.model === 'bat'; if (!bat) need('slot-switch'); const word = o.bare ? '' : o.label;
  const cap = hexOf(o.cap) || '#30343b', w = o.w || Math.ceil(Math.max(28, word ? wide(word) + 6 : 0)), h = o.h || 44, q = Object.assign({}, o, { w, h }), y = o.y || h / 2 - (o.bare ? 0 : 5);
  return `<button type="button" class="pt-sw${bat ? ' is-bat' : ''}${o.on ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}" aria-pressed="${!!o.on}" aria-label="${esc(o.name || o.label)}" title="${esc(o.tip || o.name || o.label)}"${o.disabled ? ' disabled' : ''} style="${room(q)}--y:${f(y)}px;--k:${f(o.k || 1)};--cap:${cap};--pt-at:${ink(bat ? 'bat' : 'thumb', cap)}"${Object.entries(o.attrs || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}><i></i><svg class="pt-ink" aria-hidden="true"><path class="pt-word" d="${word ? say(word, { x: w / 2, y: o.low || y + 22.5, size: letters(q)[0], track: letters(q)[1], wide: letters(q)[2], anchor: 'middle' }) : ''}"/></svg></button>`;
}
const screw = (x, y, n = 0, k = 1) => (need('screw'), `<i class="pt-screw" style="${k === 1 ? '' : `transform:scale(${k});`}left:${f(x - 9)}px;top:${f(y - 9)}px;background-position-x:${-(n % 4) * 18}px"></i>`);
/** a surface's class: what it is made of */
const metal = (finish = 'brushed') => { const t = finish in WIDE && finish !== 'knob-selector' ? finish : ''; need('field', t || 'grain'); return t ? 'pt-plate is-' + t : 'pt-plate'; };
const JACKS = { quarter: 1, small: 1, hex: 1, joint: 1, banana: 0 };
function jack(kind, colour) { if (JACKS[kind]) { need('jack-' + kind); return { cls: 'pt-jack is-' + kind, style: '' }; } return { cls: 'pt-jack is-banana', style: `--cap:${colour};--pt-at:${ink('jack-banana', colour)}` }; }
const plug = (el, kind, colour) => { el.classList.toggle('has-plug', !!kind); if (kind) { el.style.setProperty('--cord', colour); el.style.setProperty('--pt-in', ink('plug-' + kind, colour)); } };
/** a colour K times as bright */
const dim = (c, k) => '#' + rgb(c).map(v => enc[Math.round(4096 * Math.min(1, v * k))].toString(16).padStart(2, '0')).join('');
const lamp = c => `--l:${c};--pt-dark:${ink('lamp', dim(c, 0.07))};--pt-lit:${ink('lamp', c)}`;
/** the panel's colour, a little lighter than it is to be: the light and the brushing over it take some back */
const plate = (colour, at = 0, finish = 'brushed') => { metal(finish); const c = hexOf(colour) || '#dfe3e6', l = finish === 'brushed' && light(c) > 0.3 ? 0.4 : 1; return `--plate:#${[1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * l + 255 * (1 - l)).toString(16).padStart(2, '0')).join('')};--gx:${-(at * 97) % 256}px;--gy:${-(at * 41) % 128}px;`; };

/** a value put on a knob or a slider that is drawn already */
function put(el, s, u, text) {
  const r = Number(el.dataset.r); s.text = text;
  if (r && el.dataset.now) el.querySelector('.pt-now').setAttribute('d', T.at(el, () => nowPath(el.dataset.now, text, el.offsetWidth, +el.dataset.type || 0)));
  if (r && el.dataset.model) { const deg = angle(u), seat = el.querySelector('.pt-seat').children, [i, left] = frameOf(el.dataset.model, deg); seat[1].style.backgroundPositionX = -i * BODY + 'px'; seat[1].style.transform = `rotate(${f(left)}deg)`; seat[2].style.transform = `rotate(${f(deg)}deg)`; el.querySelector('.pt-arc').setAttribute('d', arc(r + 2.2, angle(s.origin), deg)); }
  else if (r) { const deg = angle(u), seat = el.querySelector('.pt-seat').children, p = -phase(deg) * BODY + 'px', ptr = seat[2]; seat[1].style.backgroundPositionX = p; ptr.style.transform = `rotate(${f(deg)}deg)`; ptr.firstChild.style.transform = `rotate(${f(-deg)}deg)`; ptr.firstChild.style.backgroundPositionX = p; el.querySelector('.pt-arc').setAttribute('d', arc(r + 2.2, angle(s.origin), deg)); }
  if (el.classList.contains('is-dragging') || el.matches(':hover, :focus-visible')) write(el, text);
}
/** the reach of what moves a knob, drawn outside its scale; without LO, taken away */
function move(el, lo, hi, now) {
  const old = el.querySelector('.pt-mod'); if (old) old.remove(); if (lo == null || !el.dataset.r) return;
  const a = el.querySelector('.pt-arc'); a.insertAdjacentHTML('afterend', modOf(`transform="${a.getAttribute('transform')}"`, Number(el.dataset.r), { lo, hi, now }));
}
/** the value in the name's place, as large as it fits */
const write = (el, text) => T.at(el, () => says(el, text));
const FIELD = '0.00';
/** a value's drawing at X, Y in W: its number in a field of one width, against the end of it, and its unit where that ends, so
 *  neither moves as it turns. [path, its left, its right] */
function readout(text, x, y, w, LABEL = 5.2) {
  const m = /^([-\u2212]?)([\d.]+) ?([a-zA-Z%\u00b0]*)$/.exec(text), of = (t, size, o) => T.draw(t, { size, tab: true, ...o });
  if (!m || !m[3] && !m[2].includes('.')) { const t = of(text, LABEL).w, size = t > w ? LABEL * w / t : LABEL, k = Math.min(t, w); return [of(text, size, { x, y, anchor: 'middle' }).d, x - k / 2, x + k / 2]; }
  const gap = m[3] === '%' ? 1.6 : 2.8, field = Math.max(of(m[3] === '%' ? '000' : FIELD, LABEL).w, of(m[2], LABEL).w), unit = m[3] ? gap + Math.max(of(m[3], LABEL).w, /Hz$/.test(m[3]) ? of('kHz', LABEL).w : /s$/.test(m[3]) ? of('ms', LABEL).w : 0) : 0, k = Math.min(1, w / (field + unit)), size = LABEL * k, end = x + (field - unit) / 2 * k;
  return [of(m[1] + m[2], size, { x: end, y, anchor: 'end' }).d + (m[3] ? of(m[3], size, { x: end + gap * k, y }).d : ''), end - field * k - (m[1] ? 4 : 0), end + unit * k];
}
function says(el, text) {
  const p = el.querySelector('.pt-says'); if (!p || el.dataset.now) return; const [x, y] = el.dataset.says.split(',').map(Number);
  const type = Math.min(9, +el.dataset.type || 0);
  if (type) { // (over the finger)
    const [d, a, b] = readout(text, x, -9, 90, type), tag = el.querySelector('.pt-tag'), l = Math.min(a, x - 9) - 6, r = Math.max(b, x + 9) + 6; p.setAttribute('d', d); tag.setAttribute('d', `M${f(l + 3)},-23H${f(r - 3)}q3,0 3,3v13q0,3 -3,3H${f(x + 4)}l-4,4l-4,-4H${f(l + 3)}q-3,0 -3,-3v-13q0,-3 3,-3z`); return;
  }
  if (el.dataset.bare == null) { const [d] = readout(text, x, y, el.offsetWidth - 2); if (p.getAttribute('d') !== d) p.setAttribute('d', d); return; }
  // (a control of a table has nothing under it but the next: its value is on a tag over it)
  const [d, a, b] = readout(text, x, -5.5, 60), tag = el.querySelector('.pt-tag'); p.setAttribute('d', d); if (tag) { const l = Math.min(a, x - 9) - 4, r = Math.max(b, x + 9) + 4; tag.setAttribute('d', `M${f(l + 2)},-14.5H${f(r - 2)}q2,0 2,2v8q0,2 -2,2H${f(x + 3)}l-3,3l-3,-3H${f(l + 2)}q-2,0 -2,-2v-8q0,-2 2,-2z`); }
}
if (doc) for (const k of ['pointerover', 'focusin']) doc.addEventListener(k, ev => { const el = ev.target.closest && ev.target.closest('.pt-ctl'); if (el) write(el, el.getAttribute('aria-valuetext') || ''); });

// ======================================================================= the matrix slot
const LINE = 12, TOP = 3, REST = 7.5, N = 10, STRIP = 178;
/** a line's middle, from the top of its slot; line 0 is off, next to the name */
const lineY = (side, l) => { const y = l ? TOP + LINE * (l - 0.5) : TOP + LINE * N + REST; return side === 'a' ? y : l ? STRIP - (TOP + LINE * (N - l + 0.5)) : STRIP - y; };
const lineAt = (side, y) => { let best = 0, d = 1e9; for (let l = 0; l <= N; ++l) { const q = Math.abs(lineY(side, l) - y); if (q < d) { d = q; best = l; } } return best; };
const capOf = (dir, line) => { const c = line ? LINES[line - 1] : OFF; return `--cap:${dir === 'out' ? c : WHITE};--edge:${c};--pt-at:${ink(dir === 'out' ? 'out' : 'in', c)}`; };
const number = line => (line ? `<svg viewBox="0 0 12 10" aria-hidden="true"><path d="${say(String(line), { x: 6, y: 7.2, size: 4.4, anchor: 'middle', track: 0.2 })}"/></svg>` : '');
/** {side 'a' above | 'b' below, dir 'in' | 'out', line, w, x its left, y its top, name, attrs} */
function slot(o) {
  need('slot-matrix');
  return `<div class="pt-mx is-${o.dir} is-${o.side}${o.line ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${o.line}" aria-valuetext="${o.line ? 'line ' + o.line : 'off'}" aria-label="${esc(o.name)}"${Object.entries(o.attrs || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')} style="${o.x == null ? '' : `left:${f(o.x)}px;top:${f(o.y || 0)}px;`}width:${f(o.w || 22)}px"><span></span><i style="top:${lineY(o.side, o.line)}px;${capOf(o.dir, o.line)}">${number(o.line)}</i></div>`;
}
function stand(el, line) {
  const i = el.querySelector('i'), side = el.classList.contains('is-a') ? 'a' : 'b'; el.classList.toggle('is-on', !!line); el.setAttribute('aria-valuenow', line); el.setAttribute('aria-valuetext', line ? 'line ' + line : 'off');
  i.style.cssText = `top:${lineY(side, line)}px;${capOf(el.classList.contains('is-out') ? 'out' : 'in', line)}`; i.innerHTML = number(line);
}

// ======================================================================= printed keys
const NOTES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'], WHITES = [0, 2, 4, 5, 7, 9, 11];
/** the keys from LOW (a C) up, the high ones at the top, each a button: {low, octaves, w, h, at, attr, name} */
function keys(o) {
  const low = o.low == null ? 48 : o.low, n = 7 * (o.octaves || 3), k = (o.h - 4) / n, x0 = 10, x1 = o.w - 18, KB = root.S88Keybed, cut = x0 + (x1 - x0) * KB.LONG, name = m => NOTES[m % 12] + ' ' + (Math.floor(m / 12) - 1), attr = o.attr || 'data-key'; let marks = '', out = [];
  for (let i = 0; i < n; ++i) { const oct = Math.floor(i / 7), d = WHITES[i % 7], note = low + 12 * oct + d, y = 2 + (n - 1 - i) * k; if (i % 7 === 0) marks += say('C' + (Math.floor(note / 12) - 1), { x: x1 + 3, y: y + k / 2 + 2.2, size: SMALL });
    out.push([note, `<button type="button" class="pt-key" ${attr}="${note}" aria-label="${name(note)}" style="left:${x0}px;top:${f(y)}px;width:${f(x1 - x0)}px;height:${f(k)}px"></button>`]);
    if (d !== 4 && d !== 11 && i < n - 1) out.push([note + 1, `<button type="button" class="pt-key is-black" ${attr}="${note + 1}" aria-label="${name(note + 1)}" style="left:${x0}px;top:${f(y - k * (KB.lean(note + 1) + KB.WIDE / 2))}px;width:${f(cut - x0)}px;height:${f(k * KB.WIDE)}px"></button>`]); }
  out.sort((a, b) => b[0] - a[0]); return `<div class="pt-keys k-rove" role="toolbar" aria-orientation="vertical" aria-label="${esc(o.name || 'Keys')}" style="${room(o)}">${out.map(q => q[1]).join('')}<svg class="pt-ink" aria-hidden="true"><path d="${marks}"/></svg></div>`;
}

/** whether a picture has been asked for, by the name that a style has for it: one that is still to come (ui/room/synth-panel.js) */
const wants = n => asked.has(n) || files.has({ 'cap-shade': 'slider-cap', 'wood-up': 'wood' }[n] || n);
root.S88Parts = { wants, add, ink, need, MODELS, knob, slider, toggle, slot, stand, keys, plate, metal, jack, plug, lamp, light, screw, print, say, wide, put, move, write, show, near, ready: fetchAll, middle, under, lineY, lineAt, state,
  LINES, SIZES, RING, UNDER, LABEL, SMALL, PEN, STRIP, LINE, TOP, REST, N, LO };
})(typeof window !== 'undefined' ? window : globalThis);
