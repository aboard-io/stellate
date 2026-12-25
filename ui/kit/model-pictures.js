// A modelled instrument as it stands in the room: what it looks like, where it is played, and where the microphones are.
// The instruments and their sizes are S88ModelShapes (model-shapes.js); the engine puts its microphones by the same table.
//   S88ModelPictures.host({song, command, render})   the page, once: its song and how to change it
//   S88ModelPictures.tick(now)                       each frame: draws the pictures whose settings changed
//   S88ModelPictures.mics(track)                     the pair put up, or taken down
//   S88ModelPictures.draw(op, patch, w, h, more)     one picture as SVG text, anywhere
//                                                    (more: { key, dry, bare, still }: still, nothing in it can be moved)
//
// WHAT MOVES AND WHAT STAYS. Whatever can be moved has a grip: a capsule in one blue, with its name and arrows for the ways it
// goes, and a rail for how far. Nothing else is that blue, and nothing that stays has a grip. Press what stays and the grips
// show themselves. The list of what moves is S88ModelShapes.moves: a part gets its grip by being in it.
//
// svg[data-mp="TRACK"] is a picture on the page; with data-mp-side, the one from the side. A grip is dragged, or moved by the
// arrow keys (Shift: finely); two quick taps, or Backspace, put it back where a new sound has it.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('../lib/l10n/index.js')).t;
const doc = root.document, X = root.S88ModelShapes;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f1 = n => String(+n.toFixed(1));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const MIC = { micPair: 0, micLX: 27, micLY: 62, micRX: 73, micRY: 62, micHeight: 32, micPattern: 1 };
const SPOTS = ['micLX', 'micLY', 'micRX', 'micRY'];
const mic = (patch, k) => {
  const v = Number(patch && patch[k]);
  return patch && patch[k] != null && Number.isFinite(v) ? v : MIC[k];
};
/** how far the microphones stand from it, in metres: Capture.h's own */
const NEAR = .12, REACH = .9, far = patch => NEAR + REACH / 100 * clamp(mic(patch, 'micHeight'), 0, 100);

/** where the pair goes when it is first put up: either side of where the sound comes out */
function start(s) {
  const key = (s.k[0] + s.k[1]) / 2, a = X.source(s, 'hi', key), b = X.source(s, 'lo', key);
  const wide = Math.abs(s.hi[0][0] - s.hi[1][0]) > s.w * .3;
  const x = wide ? s.w / 2 : (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, off = wide ? s.w * .24 : clamp(s.w * .12, .07, .2);
  const at = (v, of) => Math.round(clamp(v / of * 100, 0, 100));
  return { micLX: at(x - off, s.w), micLY: at(y, s.d), micRX: at(x + off, s.w), micRY: at(y, s.d) };
}
/** the patch as drawn: a pair not put up yet, and never moved, waits at its start */
function ready(op, patch) {
  const s = X.of(op), fresh = s && patch && !mic(patch, 'micPair') && SPOTS.every(k => mic(patch, k) === MIC[k]);
  return fresh ? { ...patch, ...start(s) } : patch;
}
const place = (s, patch, e) => [s.w * mic(patch, 'mic' + e + 'X') / 100, s.d * mic(patch, 'mic' + e + 'Y') / 100];

// ================================================================== where things come in the picture
const RULES = [.02, .05, .1, .2, .5, 1], NARROW = 420, footOf = w => (w < NARROW ? 40 : 24);
/** where a drawing in metres lies in w by h: a piano on its side where that is larger */
function lie(s, w, h, foot = 20) {
  const H = h - foot, up = Math.min(w / s.w, H / s.d), over = Math.min(w / s.d, H / s.w), turn = !!s.lay && over > up * 1.25;
  const k = (turn ? over : up) * .97, ox = (w - (turn ? s.d : s.w) * k) / 2, oy = (H - (turn ? s.w : s.d) * k) / 2;
  return { k, turn, ox, oy,
    to: p => (turn ? [ox + (s.d - p[1]) * k, oy + p[0] * k] : [ox + p[0] * k, oy + p[1] * k]),
    from: q => (turn ? [(q[1] - oy) / k, s.d - (q[0] - ox) / k] : [(q[0] - ox) / k, (q[1] - oy) / k]),
    at: turn ? `matrix(0 ${k} ${-k} 0 ${ox + s.d * k} ${oy})` : `matrix(${k} 0 0 ${k} ${ox} ${oy})` };
}
function scene(op, patch, w, h, more = {}) {
  const s = X.of(op);
  if (!s) return null;
  const key = clamp(more.key || X.middle(s), s.k[0], s.k[1]), c = X.look(op, key), t = s.touch(c);
  return { s, c, t, key, v: lie(s, w, h, more.bare ? 20 : footOf(w)), now: t.field ? c.v(t.field) : .5, on: !!mic(patch, 'micPair') };
}
const words = (z, patch) => ({ how: z.t.say(z.now),
  mics: z.on ? msg('model-pictures-mics-away', { far: X.cm(far(patch)) }) : msg('model-pictures-no-mics') });

// ================================================================== a grip
const TALL = 26, REACHED = 44, wide = name => 36 + String(name).length * 8.5;
/** arrows for the ways it goes: along one line, or anywhere */
function arrows(x, y, turn) {
  const one = a => `<path class="mp-arrow" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})" d="M-7 0H7M-4-3L-7 0L-4 3M4-3L7 0L4 3"/>`;
  return turn == null ? one(0) + one(90) : one(turn);
}
/** g: {id, name, x, y: the middle of its capsule, turn, say, value, held} */
function grip(g) {
  const w = wide(g.name), h = TALL, W = Math.max(REACHED, w), left = g.x - w / 2;
  return `<g class="mp-grab${g.held ? ' mp-held' : ''}" data-g="${g.id}" tabindex="0" role="slider" aria-label="${esc(g.label || g.name)}"`
    + ` aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(g.value)}" aria-valuetext="${esc(g.say)}">`
    + `<rect class="mp-ring" x="${f1(g.x - W / 2)}" y="${f1(g.y - REACHED / 2)}" width="${f1(W)}" height="${REACHED}"/>`
    + `<rect class="mp-cap" x="${f1(left)}" y="${f1(g.y - h / 2)}" width="${f1(w)}" height="${h}" rx="${h / 2}"/>`
    + arrows(left + 15, g.y, g.turn)
    + `<text class="mp-name" x="${f1(left + 26)}" y="${f1(g.y + 4.5)}">${esc(g.name)}</text></g>`;
}
/** a rail: how far a part goes, with a stop at each end */
function rail(points) {
  const d = points.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join('');
  const stop = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = -(q[1] - p[1]) / l * 6, y = (q[0] - p[0]) / l * 6;
    return `M${f1(p[0] - x)} ${f1(p[1] - y)}L${f1(p[0] + x)} ${f1(p[1] + y)}`; };
  const ends = stop(points[0], points[1]) + stop(points[points.length - 1], points[points.length - 2]);
  return `<path class="mp-rail-edge" d="${d}${ends}"/><path class="mp-rail" d="${d}${ends}"/>`;
}
/** where a part's capsule stands off from the part: a side with room, clear of the others */
function standOff(at, name, w, h, taken) {
  const W = wide(name) / 2 + 4, H = TALL / 2 + 4, ways = [[0, 46], [0, -46], [0, 76], [0, -76], [W + 26, 0], [-W - 26, 0]];
  const hits = p => taken.filter(q => Math.abs(q.x - p[0]) < q.w + W && Math.abs(q.y - p[1]) < H * 2).length;
  const out = p => (p[0] < W || p[0] > w - W || p[1] < H || p[1] > h - H ? 10 : 0);
  const cost = o => { const p = [at[0] + o[0], at[1] + o[1]]; return hits(p) + out(p); };
  return ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}
/** Every part that moves: its value, its rail, the part itself and its capsule, in the picture's own pixels.
 * offs: where each capsule stood off its part, kept while something is held so that none of them jumps to another side */
function parts(z, patch, w, h, offs = {}) {
  const to = z.v.to, low = h - footOf(w);
  const taken = !z.on ? [] : ['L', 'R'].map(e => { const p = to(place(z.s, patch, e)); return { x: p[0], y: p[1], w: wide(e) / 2 }; });
  return X.moves(z.s, z.c).map(m => {
    const t = z.c.v(m.field), line = Array.from({ length: 25 }, (_, i) => to(m.at(i / 24))), at = to(m.at(t));
    const a = line[0], b = line[24], W = wide(m.name) / 2 + 4;
    const off = offs[m.id] = offs[m.id] || standOff(at, m.name, w, low, taken);
    taken.push({ x: at[0] + off[0], y: at[1] + off[1], w: W });
    return { ...m, t, line, part: at, value: t * 100, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.2958, say: m.say(t),
      x: clamp(at[0] + off[0], W, w - W), y: clamp(at[1] + off[1], TALL / 2 + 3, low - TALL / 2 - 2) };
  });
}

// ================================================================== the pictures
/** a length in the picture's scale, and in words how it is played, or where what is held has come to */
function foot(z, w, h, say) {
  const k = z.v.k, rule = RULES.filter(r => r * k < w * .3 && r * k >= 14).slice(-1)[0] || RULES[0], x = w - 8 - rule * k;
  const label = rule >= 1 ? root.S88Units.metres(rule, { upTo: 2 })
    : msg('unit-centimetres-short', { value: root.S88Units.number(Math.round(rule * 100)) });
  const y = w < NARROW ? h - 26 : h - 8;
  return `<text class="mp-say" x="8" y="${h - 8}">${esc(say)}</text>`
    + `<path class="mp-rule" d="M${f1(x)} ${y - 5}v5H${w - 8}v-5"/><text class="mp-say" x="${f1(x - 6)}" y="${y}" text-anchor="end">${label}</text>`;
}
/** the picture, SVG text */
function draw(op, patch, w, h, more = {}) {
  patch = ready(op, patch);
  const z = scene(op, patch, w, h, more);
  if (!z) return '';
  const { s, c, v, t } = z, hit = t.at(z.now), size = Math.max(t.size, 26 / v.k);
  const own = more.still ? [] : parts(z, patch, w, h, more.offs), held = more.held, moves = own.some(m => m.id === 'touch');
  const lit = own.map(m => ' mp-has-' + m.id).join('');
  const tool = `<g class="${moves ? 'mp-tool' : 'mp-tool mp-stays'}" transform="${v.at}">${X.hand[t.kind](hit[0], hit[1], size)}</g>`;
  const stems = own.map(m => rail(m.line)
    + `<path class="mp-stem" d="M${f1(m.part[0])} ${f1(m.part[1])}L${f1(m.x)} ${f1(m.y)}"/><circle class="mp-dot" cx="${f1(m.part[0])}" cy="${f1(m.part[1])}" r="4"/>`).join('');
  const spotOf = e => { const m = place(s, patch, e); return msg('model-pictures-mic-at', { across: X.cm(m[0]), down: X.cm(m[1]) }); };
  const taken = own.find(m => m.id === held), say = taken ? taken.say : held === 'L' || held === 'R' ? spotOf(held) : t.say(z.now);
  const ears = more.dry || !z.on ? '' : ['L', 'R'].map(e => {
    const [x, y] = v.to(place(s, patch, e));
    if (more.still) return `<circle class="mp-mic" cx="${f1(x)}" cy="${f1(y)}" r="9"/><text class="mp-ltr" x="${f1(x)}" y="${f1(y + 4)}">${e}</text>`;
    return grip({ id: e, name: e, label: msg(e === 'L' ? 'model-pictures-left-mic' : 'model-pictures-right-mic'), x, y, value: mic(patch, 'mic' + e + 'X'),
      say: spotOf(e), held: held === e });
  }).join('');
  return `<g class="mp-body${lit}" transform="${v.at}">${s.draw(c)}</g>${tool}${stems}`
    + own.map(m => grip({ ...m, held: held === m.id })).join('') + ears + (more.bare ? '' : foot(z, w, h, say));
}
/** what one microphone hears round itself, r at its most */
function lobe(kind, x, y, r) {
  let d = '';
  for (let i = 0; i <= 48; ++i) {
    const a = i / 48 * 6.2832, g = kind === 0 ? 1 : kind === 1 ? .5 + .5 * Math.cos(a) : Math.abs(Math.cos(a));
    d += (i ? 'L' : 'M') + f1(x - Math.cos(a) * g * r) + ' ' + f1(y - Math.sin(a) * g * r);
  }
  return `<path class="mp-polar" d="${d}Z"/>`;
}
/** the side view's measures: the instrument's back, its front, and pixels a metre */
function across(s, w, h) {
  const deep = clamp(s.deep, .02, .8), k = Math.min((w - 60) / (deep + NEAR + REACH), (h - 90) / Math.min(s.d, 1.7));
  return { deep, k, x0: 14 + deep * k };
}
/** from the side: how thick it is, and how far off the microphones stand, to scale */
function beside(op, patch, w, h, more = {}) {
  const s = X.of(op);
  if (!s) return '';
  const { deep, k, x0 } = across(s, w, h), y = (h - 60) / 2 + 6, half = Math.min(s.d, 1.7) * k * .36, d = far(patch), x = x0 + d * k;
  const r = clamp(h / 14, 14, 26), low = h - 42, on = !!mic(patch, 'micPair'), line = [NEAR, NEAR + REACH].map(q => [x0 + q * k, low]);
  const body = `<rect class="${s.heard ? 'mp-k' : 'mp-w'}" x="14" y="${f1(y - half)}" width="${f1(deep * k)}" height="${f1(half * 2)}" rx="3"/>`
    + `<path class="mp-floor" d="M${f1(x0)} 8V${f1(low + 12)}"/>`;
  if (!on) return body;
  const one = q => lobe(mic(patch, 'micPattern'), x, y + q, r)
    + `<path class="mp-shaft" d="M${f1(x)} ${f1(y + q - 5)}h${f1(r * 1.4)}v10H${f1(x)}a5 5 0 0 1 0-10Z"/>`;
  const name = msg('model-pictures-distance'), W = wide(name) / 2 + 3;
  return body + one(-r * 1.15) + one(r * 1.15) + rail(line) + `<path class="mp-stem" d="M${f1(x)} ${f1(y + r * 2.3)}V${f1(low)}"/>`
    + grip({ id: 'far', name, x: clamp(x, W, w - W), y: low, turn: 0, value: mic(patch, 'micHeight'), say: X.cm(d), held: more.held === 'far' })
    + `<text class="mp-say" x="${f1(w / 2)}" y="${h - 8}" text-anchor="middle">${esc(msg('model-pictures-off-it', { far: X.cm(d) }))}</text>`;
}

// ================================================================== on the page
let host = null, looked = 0, drag = null, tapped = { at: 0 };
const said = new WeakMap(), middles = new WeakMap(), stood = new WeakMap() /* (where the capsules of a picture are) */;
const trackOf = t => { const s = host && host.song(); return s && s.tracks && s.tracks[t]; };
const patchOf = t => { const tr = trackOf(t); return tr && tr.mode !== 3 && tr.patch; };
const opOf = t => { const p = patchOf(t); return p && Array.isArray(p.ops) ? p.ops[0] : null; };
/** the note in the middle of what the track plays: the picture shows its string, bar or pipe */
function keyOf(t) {
  const tr = trackOf(t), p = tr && Array.isArray(tr.patterns) && tr.patterns.find(q => q && q.notes && q.notes.length);
  if (!p) return 0;
  if (!middles.has(p.notes)) { const n = p.notes.map(q => q.n).sort((a, b) => a - b); middles.set(p.notes, n[n.length >> 1]); }
  return middles.get(p.notes);
}
const LOOKS = ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'sub', 'breath', 'dens', 'detune'];
const stamp = (t, op, p) => [op.type, op.wave, keyOf(t), ...LOOKS.map(k => op[k]), ...Object.keys(MIC).map(k => mic(p, k))].join();

/* (each drag is a step of undo of its own, and a run of arrow keys is one) */ let turn = 0;
/** settings of the track's sound: its microphones', or its model's own */
function put(t, set, label, quiet) {
  const fields = [], p = patchOf(t);
  if (!p) return;
  if (set.micPair) { const from = ready(opOf(t), p); set = { ...Object.fromEntries(SPOTS.map(k => [k, mic(from, k)])), ...set }; }
  for (const [k, v] of Object.entries(set)) {
    const own = k in MIC;
    if ((own ? p[k] : opOf(t)[k]) !== v) fields.push([own ? k : ['ops', 0, k], v]);
  }
  if (fields.length) host.command('patch.set', { fields }, { at: { track: t }, label, merge: ['mp', t, label, turn].join(':'), quiet });
  looked = 0;
}
const MICS = 'MICROPHONES';
/** a picture on the page as it is now: its scene, and what moves in it by its id */
function now(svg, t) {
  const op = opOf(t), p = ready(op, patchOf(t)), w = svg.clientWidth, h = svg.clientHeight, z = scene(op, p, w, h, { key: keyOf(t) });
  return z && { op, p, w, h, z, part: id => parts(z, p, w, h).find(m => m.id === id) };
}
/** where what is held was when it was taken, in the picture's own pixels, and how much slower than the hand it goes: a part with
 * little way to go is geared down, so that a finger can still set it */
const LEAST = 110;
function hold(svg, t, id) {
  const q = now(svg, t);
  if (!q) return null;
  if (id === 'L' || id === 'R') return { from: q.z.v.to(place(q.z.s, q.p, id)), gear: 1 };
  if (id === 'far') { const { k, x0 } = across(q.z.s, q.w, q.h); return { from: [x0 + far(q.p) * k, 0], gear: 1 }; }
  const m = q.part(id);
  if (!m) return null;
  const a = m.line[0], b = m.line[24];
  return { from: m.part, gear: Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / LEAST) };
}
/** a move of what is held, to a place in the picture */
function to(svg, t, id, x, y) {
  const q = now(svg, t), pc = v => Math.round(clamp(v * 100, 0, 100));
  if (!q) return;
  const s = q.z.s;
  if (id === 'L' || id === 'R') {
    const at = q.z.v.from([x, y]);
    return put(t, { micPair: 1, ['mic' + id + 'X']: pc(at[0] / s.w), ['mic' + id + 'Y']: pc(at[1] / s.d) }, MICS, true);
  }
  if (id === 'far') { const { k, x0 } = across(s, q.w, q.h); return put(t, { micPair: 1, micHeight: pc(((x - x0) / k - NEAR) / REACH) }, MICS, true); }
  const m = q.part(id), most = m && X.most(m.field);
  let best = 0, least = 1e9;
  for (let i = 0; m && i <= most; ++i) {
    const p = q.z.v.to(m.at(i / most)), d = Math.hypot(p[0] - x, p[1] - y);
    if (d < least) { least = d; best = i; }
  }
  if (m) put(t, { [m.field]: best }, m.name.toUpperCase(), true);
}
/** where a new sound of its kind has a setting */
function usual(op, field) {
  const own = (root.S88.OP_TYPE_DEFAULTS || {})[op.type];
  return own && own[field] != null ? own[field] : Math.round(X.most(field) / 2);
}
/** back to where a new sound has it */
function back(svg, t, id) {
  const q = now(svg, t);
  if (!q) return;
  const s0 = start(q.z.s), m = q.part(id);
  if (id === 'L' || id === 'R') put(t, { micPair: 1, ['mic' + id + 'X']: s0['mic' + id + 'X'], ['mic' + id + 'Y']: s0['mic' + id + 'Y'] }, MICS);
  else if (id === 'far') put(t, { micPair: 1, micHeight: MIC.micHeight }, MICS);
  else if (m) put(t, { [m.field]: usual(q.op, m.field) }, m.name.toUpperCase());
  host.render();
}

function paint(svg, t) {
  const op = opOf(t), p = patchOf(t), w = svg.clientWidth, h = svg.clientHeight, side = svg.hasAttribute('data-mp-side');
  if (!op || !w || !h) return;
  const held = drag && drag.t === t && drag.moved ? drag.id : '', offs = held ? drag.offs : {}, key = [stamp(t, op, p), w, h, held].join('|');
  if (said.get(svg) === key) return;
  said.set(svg, key);
  const had = svg.contains(doc.activeElement) && doc.activeElement.getAttribute('data-g'), more = { key: keyOf(t), held, offs };
  svg.innerHTML = side ? beside(op, p, w, h, more) : draw(op, p, w, h, more);
  svg.classList.toggle('mp-moving', !!held);
  if (!side && !held) stood.set(svg, offs);
  const z = scene(op, p, w, h, more);
  if (z) { const q = words(z, p); svg.setAttribute('aria-label', side ? msg('model-picture-side', { microphones: q.mics }) : z.s.name + '. ' + q.how + '. ' + q.mics); }
  const g = had && svg.querySelector('[data-g="' + had + '"]');
  if (g) g.focus({ preventScroll: true });
}
function tick(at) {
  const when = at || root.performance.now();
  if (!host || !doc || when - looked < 60) return;
  looked = when;
  for (const svg of doc.querySelectorAll('svg[data-mp]')) paint(svg, Number(svg.getAttribute('data-mp')) || 0);
}
/** the picture an event is in, and the grip, if it is on one */
function under(ev) {
  const svg = ev.target && ev.target.closest && ev.target.closest('svg[data-mp]'), g = svg && ev.target.closest('.mp-grab');
  return svg ? { svg, id: g ? g.getAttribute('data-g') : '', g, t: Number(svg.getAttribute('data-mp')) || 0 } : null;
}
/** what stays was pressed: what moves shows itself, and says its name */
function tell(svg) {
  const grips = [...svg.querySelectorAll('.mp-grab')], say = svg.querySelector('.mp-say');
  if (!grips.length) return;
  svg.classList.remove('mp-look'); void svg.getBoundingClientRect(); svg.classList.add('mp-look');
  if (say) say.textContent = msg('model-pictures-this-stays', { parts: grips.map(g => g.querySelector('.mp-name').textContent).join(', ') });
  clearTimeout(tell.wait);
  tell.wait = setTimeout(() => { svg.classList.remove('mp-look'); said.delete(svg); }, 2400);
}
const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** an arrow key: the part goes the way the arrow points, as it lies in the picture */
function nudge(q, d, by) {
  const here = now(q.svg, q.t), at = k => mic(here.p, k), pc = v => clamp(v, 0, 100);
  if (q.id === 'far') return put(q.t, { micPair: 1, micHeight: pc(Math.round(at('micHeight')) + (d[0] - d[1]) * by) }, MICS);
  if (q.id === 'L' || q.id === 'R') {
    const m = here.z.v.turn ? [d[1], -d[0]] : d, x = 'mic' + q.id + 'X', y = 'mic' + q.id + 'Y';
    return put(q.t, { micPair: 1, [x]: pc(at(x) + m[0] * by), [y]: pc(at(y) + m[1] * by) }, MICS);
  }
  const m = here.part(q.id), a = m.line[0], b = m.line[24], most = X.most(m.field), along = (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1];
  // (across its rail an arrow does as a slider's does: up and right for more)
  const way = Math.abs(along) > .5 ? Math.sign(along) : d[0] - d[1];
  put(q.t, { [m.field]: clamp(Math.round(m.t * most) + way * by, 0, most) }, m.name.toUpperCase());
}
function bind() {
  const go = ev => { const g = drag.gear; to(drag.svg, drag.t, drag.id, drag.from[0] + (ev.clientX - drag.x) * g, drag.from[1] + (ev.clientY - drag.y) * g); };
  doc.addEventListener('pointerdown', ev => {
    const q = under(ev);
    if (!q || ev.button) return;
    if (!q.id) { tapped = { at: 0 }; tell(q.svg); return; }
    ev.preventDefault(); ev.stopPropagation();
    const when = root.performance.now(), twice = tapped.id === q.id && tapped.t === q.t && when - tapped.at < 350;
    tapped = twice ? { at: 0 } : { at: when, id: q.id, t: q.t };
    q.g.focus({ preventScroll: true }); turn++;
    if (twice) { back(q.svg, q.t, q.id); return; }
    const at = hold(q.svg, q.t, q.id);
    if (at) drag = { ...q, ...at, offs: stood.get(q.svg) || {}, pid: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false };
  }, true);
  root.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.pid) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 2) {
      drag.moved = true; tapped = { at: 0 };
      try { drag.svg.setPointerCapture(ev.pointerId); } catch { /* it has gone */ }
    }
    if (drag.moved) { ev.preventDefault(); go(ev); }
  });
  const end = ev => {
    if (!drag || ev.pointerId !== drag.pid) return;
    if (drag.moved && ev.type === 'pointerup') go(ev);
    const moved = drag.moved;
    drag = null; looked = 0;
    if (moved) host.render();
  };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  doc.addEventListener('keydown', ev => {
    const d = STEP[ev.key], away = ev.key === 'Backspace' || ev.key === 'Delete';
    if ((!d && !away) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const q = under(ev);
    if (!q || !q.id) return;
    ev.preventDefault(); ev.stopPropagation();
    if (away) back(q.svg, q.t, q.id); else nudge(q, d, ev.shiftKey ? 1 : 5);
    tick(root.performance.now() + 100); host.render();
  }, true);
}
const mics = t => { const p = patchOf(t); if (p) { turn++; put(t, { micPair: mic(p, 'micPair') ? 0 : 1 }, MICS); turn++; host.render(); } };

/** where a point of the instrument, in parts of its own width and depth, comes in a picture W by H */
const spot = (op, [x, y], w, h, bare = false) => { const s = X.of(op); return s ? lie(s, w, h, bare ? 20 : footOf(w)).to([x * s.w, y * s.d]) : null; };
/** how it is played at its settings, in words */
const how = (op, patch, key) => { const z = scene(op, patch, 600, 400, { key }); return z ? words(z, patch).how : ''; };
root.S88ModelPictures = { spot, how, host(x) { if (!host && doc) { host = x; bind(); } }, tick, mics, draw, beside };
})(typeof window !== 'undefined' ? window : globalThis);
