// A modelled instrument as it stands in the room: what it looks like, where it is played, and where the microphones are.
// The instruments and their sizes are S88ModelShapes (model-shapes.js); the engine puts its microphones by the same table.
//   S88ModelPictures.host({song, command, render})   the page, once: its song and how to change it
//   S88ModelPictures.tick(now)                           each frame: draws the pictures whose settings changed
//   S88ModelPictures.open(track)                         the instrument large, in a window, with its settings beside it
//   S88ModelPictures.mics(track)                         the pair on or off
//   S88ModelPictures.draw(op, patch, w, h, more)         one picture as SVG text, anywhere
//                                                        (more: { key, dry, bare, still }: still, nothing in it is a control)
//   S88ModelPictures.facts(track)                        where it is played and its sizes, in words
// svg[data-mp="TRACK"] is a picture on the page. L and R are dragged, and so is what plays it; the arrow
// keys move what has the focus. Moving a microphone turns the pair on.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('../lib/l10n/index.js')).t;
const doc = root.document, X = root.S88ModelShapes, K = root.S88Kit;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f1 = n => String(+n.toFixed(1)), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MIC = { micPair: 0, micLX: 27, micLY: 62, micRX: 73, micRY: 62, micHeight: 32, micPattern: 1 }, POLAR = ['Omni', 'Cardioid', 'Figure 8'];
const SPOTS = ['micLX', 'micLY', 'micRX', 'micRY'];
/** where the pair goes when it is first put up: either side of where the sound comes out */
function start(s) {
  const key = (s.k[0] + s.k[1]) / 2, a = X.source(s, 'hi', key), b = X.source(s, 'lo', key), wide = Math.abs(s.hi[0][0] - s.hi[1][0]) > s.w * .3, x = wide ? s.w / 2 : (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, off = wide ? s.w * .24 : clamp(s.w * .12, .07, .2), at = (v, of) => Math.round(clamp(v / of * 100, 0, 100));
  return { micLX: at(x - off, s.w), micLY: at(y, s.d), micRX: at(x + off, s.w), micRY: at(y, s.d) };
}
/** the patch as drawn: a pair not put up yet, and never moved, waits at its start */
const ready = (op, patch) => { const s = X.of(op); return s && patch && !mic(patch, 'micPair') && SPOTS.every(k => mic(patch, k) === MIC[k]) ? Object.assign({}, patch, start(s)) : patch; };
const mic = (patch, k) => { const v = Number(patch && patch[k]); return patch && patch[k] != null && Number.isFinite(v) ? v : MIC[k]; };
/** how far the microphones stand from it, in metres: Capture.h's own */ const far = patch => .12 + .009 * clamp(mic(patch, 'micHeight'), 0, 100);
const RULES = [.02, .05, .1, .2, .5, 1];

/** where a drawing in metres lies in w by h: a piano on its side where that is larger */
function lie(s, w, h) {
  const foot = 20, H = h - foot, up = Math.min(w / s.w, H / s.d), over = Math.min(w / s.d, H / s.w), turn = !!s.lay && over > up * 1.25, k = (turn ? over : up) * .97, ox = (w - (turn ? s.d : s.w) * k) / 2, oy = (H - (turn ? s.w : s.d) * k) / 2;
  return { k, turn, ox, oy, to: p => (turn ? [ox + (s.d - p[1]) * k, oy + p[0] * k] : [ox + p[0] * k, oy + p[1] * k]), from: q => (turn ? [(q[1] - oy) / k, s.d - (q[0] - ox) / k] : [(q[0] - ox) / k, (q[1] - oy) / k]), at: turn ? `matrix(0 ${k} ${-k} 0 ${ox + s.d * k} ${oy})` : `matrix(${k} 0 0 ${k} ${ox} ${oy})` };
}
const place = (s, patch, e) => [s.w * mic(patch, 'mic' + e + 'X') / 100, s.d * mic(patch, 'mic' + e + 'Y') / 100];
function scene(op, patch, w, h, more) {
  const s = X.of(op); if (!s) return null; const key = clamp((more && more.key) || X.middle(s), s.k[0], s.k[1]), c = X.look(op, key), v = lie(s, w, h), t = s.touch(c), now = c.v(t.field || 'posY');
  return { s, c, v, t, now, key, on: !!mic(patch, 'micPair') };
}
const words = (z, patch) => ({ how: z.t.say(z.now), mics: z.on ? 'Microphones ' + X.cm(far(patch)) + ' away' : 'No microphones' });
/** the picture, SVG text */
function draw(op, patch, w, h, more) {
  patch = ready(op, patch);   const z = scene(op, patch, w, h, more); if (!z) return ''; const { s, c, v, t } = z, hit = t.at(z.now), size = Math.max(t.size, 26 / v.k), say = words(z, patch), rule = RULES.filter(r => r * v.k < w * .3 && r * v.k >= 14).slice(-1)[0] || RULES[0], label = rule >= 1 ? root.S88Units.metres(rule,{upTo:2}) : msg('unit-centimetres-short',{value:root.S88Units.number(Math.round(rule * 100))});
  const grab = (id, name, at, inner, extra = '') => more && more.still ? `<g class="mp-still${extra}">${inner}</g>` : `<g class="mp-grab${extra}" data-g="${id}" tabindex="0" role="slider" aria-label="${esc(name)}" aria-valuenow="0" aria-valuetext="${esc(at)}">${inner}</g>`;
  const [px, py] = v.to(hit), hand = `<g transform="${v.at}">${X.hand[t.kind](hit[0], hit[1], size)}</g>`;
  const ears = ['L', 'R'].map(e => { const m = place(s, patch, e), [x, y] = v.to(m); return grab(e, (e === 'L' ? 'Left' : 'Right') + ' microphone', X.cm(m[0]) + ' across, ' + X.cm(m[1]) + ' down', `<circle class="mp-ring" cx="${f1(x)}" cy="${f1(y)}" r="15"/><circle class="mp-mic" cx="${f1(x)}" cy="${f1(y)}" r="9"/><text class="mp-ltr" x="${f1(x)}" y="${f1(y + 4)}">${e}</text>`, z.on ? '' : ' mp-off'); }).join('');
  return `<g transform="${v.at}">${s.draw(c)}</g>` + (t.field ? grab('touch', 'Where it is played', say.how, `<circle class="mp-ring" cx="${f1(px)}" cy="${f1(py)}" r="15"/>${hand}`) : hand) + (more && more.dry ? '' : ears)
    + (more && more.bare ? '' : `<text class="mp-say" x="6" y="${h - 7}">${esc(say.how)}</text><path class="mp-rule" d="M${f1(w - 8 - rule * v.k)} ${h - 9}v4H${w - 8}v-4"/><text class="mp-say" x="${f1(w - 14 - rule * v.k)}" y="${h - 7}" text-anchor="end">${label}</text>`);
}
const lobe = (kind, x, y, r) => { let d = ''; for (let i = 0; i <= 48; ++i) { const a = i / 48 * 6.2832, g = kind === 0 ? 1 : kind === 1 ? .5 + .5 * Math.cos(a) : Math.abs(Math.cos(a)); d += (i ? 'L' : 'M') + f1(x - Math.cos(a) * g * r) + ' ' + f1(y - Math.sin(a) * g * r); } return `<path class="mp-polar" d="${d}Z"/>`; };
/** from the side: how thick it is, and how far off the microphones stand, to scale */
function beside(op, patch, w, h) {
  const s = X.of(op); if (!s) return ''; const deep = clamp(s.deep, .02, .8), reach = 1.02, k = Math.min((w - 44) / (deep + reach), (h - 44) / Math.min(s.d, 1.7)), x0 = 14 + deep * k, y = (h - 20) / 2, half = Math.min(s.d, 1.7) * k * .36, d = far(patch), on = !!mic(patch, 'micPair'), x = x0 + d * k, r = clamp(h / 12, 14, 30), two = [-r * 1.15, r * 1.15];
  return `<rect class="${s.heard ? 'mp-k' : 'mp-w'}" x="14" y="${f1(y - half)}" width="${f1(deep * k)}" height="${f1(half * 2)}" rx="3"/><path class="mp-floor" d="M${f1(x0)} 8V${h - 24}"/><path class="mp-rule" d="M${f1(x0)} ${h - 26}v5M${f1(x0)} ${h - 23}H${f1(x)}M${f1(x)} ${h - 26}v5"/><text class="mp-say" x="${f1(clamp((x0 + x) / 2, 24, w - 30))}" y="${h - 7}" text-anchor="middle">${on ? X.cm(d) : X.cm(d) + ', off'}</text>`
    + `<g class="mp-grab${on ? '' : ' mp-off'}" data-g="far" tabindex="0" role="slider" aria-label="Distance of the microphones" aria-valuemin="12" aria-valuemax="102" aria-valuenow="${Math.round(d * 100)}" aria-valuetext="${X.cm(d)}"><rect class="mp-ring" x="${f1(x - r)}" y="${f1(y - r * 2.3)}" width="${f1(r * 3)}" height="${f1(r * 4.6)}"/>${two.map(q => lobe(mic(patch, 'micPattern'), x, y + q, r) + `<path class="mp-mic" d="M${f1(x)} ${f1(y + q - r * .24)}h${f1(r * 1.7)}v${f1(r * .48)}h${f1(-r * 1.7)}a${f1(r * .24)} ${f1(r * .24)} 0 0 1 0 ${f1(-r * .48)}Z"/>`).join('')}</g>`;
}

// ================================================================== in the Studio
let host = null, looked = 0, drag = null, win = null; const said = new WeakMap();
const trackOf = t => { const s = host && host.song(); return s && s.tracks && s.tracks[t]; };
const patchOf = t => { const tr = trackOf(t); return tr && tr.mode !== 3 && tr.patch; }, opOf = t => { const p = patchOf(t); return p && Array.isArray(p.ops) ? p.ops[0] : null; };
/** the note in the middle of what the track plays: the picture shows its string, bar or pipe */
const middles = new WeakMap();
function keyOf(t) { const tr = trackOf(t); if (!tr || !Array.isArray(tr.patterns)) return 0; const p = tr.patterns.find(q => q && q.notes && q.notes.length); if (!p) return 0; if (!middles.has(p.notes)) { const n = p.notes.map(q => q.n).sort((a, b) => a - b); middles.set(p.notes, n[n.length >> 1]); } return middles.get(p.notes); }
const LOOKS = ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'sub', 'breath', 'dens', 'detune'];
const stamp = (t, op, p) => [op.type, op.wave, keyOf(t), ...LOOKS.map(k => op[k]), ...Object.keys(MIC).map(k => mic(p, k))].join();
function put(t, set, label, quiet) {
  const fields = [], p = patchOf(t); if (!p) return; if (set.micPair) set = Object.assign(Object.fromEntries(SPOTS.map(k => [k, mic(ready(opOf(t), p), k)])), set);
  for (const [k, v] of Object.entries(set)) { const isMic = k in MIC; if ((isMic ? p[k] : opOf(t)[k]) !== v) fields.push([isMic ? k : ['ops', 0, k], v]); }
  if (fields.length) host.command('patch.set', { fields }, { at: { track: t }, label, merge: 'mp:' + t + ':' + label, quiet }); looked = 0;
}
/** a move of what is held: a place on the picture, in its own pixels */
function to(svg, t, id, x, y, quiet) {
  const op = opOf(t), p = ready(op, patchOf(t)), w = svg.clientWidth, h = svg.clientHeight, z = scene(op, p, w, h, { key: keyOf(t) }); if (!z) return;
  if (id === 'L' || id === 'R') { const q = z.v.from([x, y]); put(t, { micPair: 1, ['mic' + id + 'X']: Math.round(clamp(q[0] / z.s.w * 100, 0, 100)), ['mic' + id + 'Y']: Math.round(clamp(q[1] / z.s.d * 100, 0, 100)) }, 'MICROPHONES', quiet); }
  else if (id === 'far') { const deep = clamp(z.s.deep, .02, .8), k = Math.min((w - 44) / (deep + 1.02), (h - 44) / Math.min(z.s.d, 1.7)); put(t, { micPair: 1, micHeight: Math.round(clamp(((x - 14 - deep * k) / k - .12) / .009, 0, 100)) }, 'MICROPHONES', quiet); }
  else { let best = 0, bd = 1e9; for (let i = 0; i <= 127; ++i) { const q = z.v.to(z.t.at(i / 127)), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = i; } } put(t, { [z.t.field]: best }, 'PLAYED', quiet); }
}
function paint(svg, t) {
  const op = opOf(t), p = patchOf(t), w = svg.clientWidth, h = svg.clientHeight; if (!op || !w || !h) return; const key = stamp(t, op, p) + '|' + w + 'x' + h; if (said.get(svg) === key) return; said.set(svg, key);
  const had = svg.contains(doc.activeElement) && doc.activeElement.getAttribute('data-g'), side = svg.hasAttribute('data-mp-side'), s = X.of(op), y = s && scene(op, p, w, h, { key: keyOf(t) });
  svg.innerHTML = side ? beside(op, p, w, h) : draw(op, p, w, h, { key: keyOf(t) }); if (y) { const q = words(y, p); svg.setAttribute('aria-label', side ? msg('model-picture-side',{microphones:q.mics}) : s.name + '. ' + q.how + '. ' + q.mics); }
  if (had) { const g = svg.querySelector('[data-g="' + had + '"]'); if (g) g.focus({ preventScroll: true }); }
}
function tick(at) {
  if (!host || !doc) return; const now = at || performance.now(); if (now - looked < 60) return; looked = now;
  for (const svg of doc.querySelectorAll('svg[data-mp]')) paint(svg, Number(svg.getAttribute('data-mp')) || 0);
  if (win) settings();
}
const svgOf = ev => { const g = ev.target && ev.target.closest && ev.target.closest('.mp-grab'), svg = g && g.closest('svg[data-mp]'); return svg ? { svg, id: g.getAttribute('data-g'), t: Number(svg.getAttribute('data-mp')) || 0 } : null; };
function bind() {
  const go = (ev, quiet) => { const r = drag.svg.getBoundingClientRect(); to(drag.svg, drag.t, drag.id, ev.clientX - r.left - drag.dx, ev.clientY - r.top - drag.dy, quiet); };
  doc.addEventListener('pointerdown', ev => { const q = svgOf(ev); if (!q || ev.button) return; ev.preventDefault(); ev.stopPropagation(); const g = q.svg.querySelector(`[data-g="${q.id}"]`), ring = g.querySelector('.mp-ring').getBoundingClientRect(); drag = { ...q, pid: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false, dx: q.id === 'far' ? ev.clientX - ring.left - ring.width / 3 : ev.clientX - ring.left - ring.width / 2, dy: ev.clientY - ring.top - ring.height / 2 }; g.focus({ preventScroll: true }); }, true);
  root.addEventListener('pointermove', ev => { if (!drag || ev.pointerId !== drag.pid) return; if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 2) { drag.moved = true; try { drag.svg.setPointerCapture(ev.pointerId); } catch (e) { /* gone */ } } if (drag.moved) { ev.preventDefault(); go(ev, true); } });
  const end = ev => { if (!drag || ev.pointerId !== drag.pid) return; const d = drag; if (d.moved && ev.type === 'pointerup') go(ev, true); drag = null; if (d.moved) host.render(); }; root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  doc.addEventListener('keydown', ev => { if (ev.metaKey || ev.ctrlKey || ev.altKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], q = d && svgOf(ev); if (!q) return; ev.preventDefault(); ev.stopPropagation(); const p = ready(opOf(q.t), patchOf(q.t)), by = ev.shiftKey ? 1 : 5;
    if (q.id === 'far') put(q.t, { micPair: 1, micHeight: clamp(Math.round(mic(p, 'micHeight')) + (d[0] - d[1]) * by, 0, 100) }, 'MICROPHONES');
    else if (q.id === 'touch') { const z = scene(opOf(q.t), p, q.svg.clientWidth, q.svg.clientHeight, { key: keyOf(q.t) }), a = z.v.to(z.t.at(0)), b = z.v.to(z.t.at(1)), way = (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]; if (Math.abs(way) > .5) put(q.t, { [z.t.field]: clamp(Math.round(z.now * 127) + Math.sign(way) * by, 0, 127) }, 'PLAYED'); }
    else { const s = X.of(opOf(q.t)), v = lie(s, q.svg.clientWidth, q.svg.clientHeight), m = v.turn ? [d[1], -d[0]] : d; put(q.t, { micPair: 1, ['mic' + q.id + 'X']: clamp(mic(p, 'mic' + q.id + 'X') + m[0] * by, 0, 100), ['mic' + q.id + 'Y']: clamp(mic(p, 'mic' + q.id + 'Y') + m[1] * by, 0, 100) }, 'MICROPHONES'); }
    tick(performance.now() + 100); host.render(); }, true);
}
const mics = t => { const p = patchOf(t); if (p) { put(t, { micPair: mic(p, 'micPair') ? 0 : 1 }, 'MICROPHONES'); host.render(); } };

// ================================================================== large, with its settings
/** the settings an LFO can move from here, and the engine's names for them (ui/room-neuron.js) */ const SWAY = { posY: ['X', 'OP A TABLE Y'], posZ: ['Y', 'OP A TABLE Z'], damp: ['Z', 'OP A DAMP'] };
const sways = (p, k) => (p.mod || []).some(r => r && r.dst === SWAY[k][1] && r.amt);
const TOP = { pos: 127, posY: 127, posZ: 127, dens: 127 }, nice = s => s.charAt(0) + s.slice(1).toLowerCase();
/** where it is played and its sizes, in words */
function factsOf(t) { const op = opOf(t), p = patchOf(t), s = op && X.of(op); if (!s) return ''; const z = scene(op, p, 600, 400, { key: keyOf(t) }), a = place(s, p, 'L'), b = place(s, p, 'R'); return [z.t.say(z.now), ...s.facts(z.c)].concat(mic(p, 'micPair') ? ['L and R ' + X.cm(Math.hypot(a[0] - b[0], a[1] - b[1])) + ' apart'] : []).map(x => x.charAt(0).toUpperCase() + x.slice(1)).join('. ') + '.'; }
function settings() {
  const { t, box } = win, op = opOf(t), p = patchOf(t), s = op && X.of(op); if (!s) { root.S88Window.close('model'); return; }
  const kind = op.type + ':' + op.wave; if (win.kind !== kind) { win.kind = kind; build(); return; }
  for (const r of box.querySelectorAll('input[data-f]')) if (doc.activeElement !== r) { r.value = String(op[r.dataset.f] ?? 0); r.nextElementSibling.textContent = r.value; }
  for (const b of box.querySelectorAll('[data-sway]')) { const y = sways(p, b.dataset.sway); b.classList.toggle('active', y); b.classList.toggle('t-blue', y); b.setAttribute('aria-pressed', String(y)); }
  const on = !!mic(p, 'micPair'); for (const b of box.querySelectorAll('[data-pair]')) { const y = Number(b.dataset.pair) === (on ? 1 : 0); b.classList.toggle('active', y); b.setAttribute('aria-checked', String(y)); b.tabIndex = y ? 0 : -1; }
  for (const b of box.querySelectorAll('[data-polar]')) { const y = Number(b.dataset.polar) === mic(p, 'micPattern'); b.classList.toggle('active', y); b.setAttribute('aria-checked', String(y)); b.tabIndex = y ? 0 : -1; }
  const facts = box.querySelector('.mpw-facts'), text = factsOf(t); if (facts.textContent !== text) facts.textContent = text;
}
function build() {
  const { t, box } = win, h = K.h, op = opOf(t), s = X.of(op), svg = (extra, cls) => { const e = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('class', 'mp ' + cls); e.setAttribute('data-mp', String(t)); e.setAttribute('role', 'group'); if (extra) e.setAttribute(extra, ''); return e; };
  const row = f => { const r = h('input.kp-amt', { type: 'range', min: 0, max: TOP[f[0]] || 100, step: 1, 'data-f': f[0], 'aria-label': nice(f[1]) }), out = h('output', {}, ''); r.value = String(op[f[0]] ?? 0); out.textContent = r.value; r.addEventListener('input', () => { out.textContent = r.value; put(t, { [f[0]]: Number(r.value) }, f[1], true); }); r.addEventListener('change', () => host.render()); return h('div.mpw-in', { title: f[2] }, h('span', {}, nice(f[1])), r, out, SWAY[f[0]] ? h('button.p-btn', { 'data-sway': f[0], title: msg('model-pictures-an-lfo-moves-it'), 'aria-label': msg('model-picture-moved-by',{setting:nice(f[1])}), onclick: ev => { ev.preventDefault(); K.act({ do: 'snd_n9_cube_axis_mod', track: t, pad: 0, op: 0, axis: SWAY[f[0]][0] }); looked = 0; host.render(); } }, msg('model-pictures-lfo')) : null); };
  const seg = (label, list, attr, go) => h('div.k-seg.k-rove', { role: 'radiogroup', 'aria-label': label }, list.map((n, i) => h('button.k-seg-btn', { role: 'radio', [attr]: i, onclick: () => { go(i); host.render(); looked = 0; } }, n)));
  const swap = () => { const p = patchOf(t); put(t, { micPair: 1, micLX: mic(p, 'micRX'), micLY: mic(p, 'micRY'), micRX: mic(p, 'micLX'), micRY: mic(p, 'micLY') }, 'MICROPHONES SWAPPED'); host.render(); };
  box.replaceChildren(h('div.mpw-pics', {}, svg('', 'mpw-main'), svg('data-mp-side', 'mpw-side')), h('div.mpw-hand', {}, h('h3', {}, s.name), h('p.mpw-facts', {}),
    h('h3', {}, msg('model-pictures-microphones')), seg('Microphones', ['Off', 'On'], 'data-pair', i => put(t, { micPair: i }, 'MICROPHONES')), seg('Pickup', POLAR, 'data-polar', i => put(t, { micPair: 1, micPattern: i }, 'MICROPHONES')), h('div.mpw-do', {}, h('button.p-btn', { onclick: swap }, msg('model-pictures-swap-l-and-r')), h('button.p-btn', { onclick: () => { put(t, Object.assign({}, MIC, start(X.of(opOf(t))), { micPair: 1 }), 'MICROPHONES RESET'); host.render(); } }, msg('model-pictures-reset'))), s.heard ? h('p.mpw-note', {}, msg('model-pictures-this-one-is-heard-through-a')) : null, h('h3', {}, msg('model-pictures-playing')), ...(root.S88.kindFields(op) || []).map(row)));
  for (const g of box.querySelectorAll('.k-rove')) K.rove(g); looked = 0; settings();
}
function open(t) {
  const op = opOf(t), s = op && X.of(op); if (!s || !root.S88Window) return; root.S88Window.close('model');
  root.S88Window.open({ id: 'model', title: s.name, icon: 'T_' + op.type, track: t, mount(body) { const box = K.h('div.mpw'); body.append(box); win = { t, box, kind: op.type + ':' + op.wave }; build(); return { resize() { looked = 0; }, close() { win = null; } }; } });
  host.render();
}
/** where a point of the instrument, in parts of its own width and depth, comes in a picture W by H */
const spot = (op, [x, y], w, h) => { const s = X.of(op); return s ? lie(s, w, h).to([x * s.w, y * s.d]) : null; };
/** how it is played at its settings, in words */
const how = (op, patch, key) => { const z = scene(op, patch, 600, 400, { key }); return z ? words(z, patch).how : ''; };
root.S88ModelPictures = { spot, how, host(x) { if (!host && doc) { host = x; bind(); } }, tick, open, mics, draw, beside, facts: factsOf };
})(typeof window !== 'undefined' ? window : globalThis);
