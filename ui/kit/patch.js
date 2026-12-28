// A patch: the parts of a sound and what joins them (docs/HIG.md 18). Two kinds of join, told apart by their form:
//   a cable  one-way, a signal from an output to an input: a thin line with an arrow, as thick as it is strong
//   a joint  two-way, two bodies that push on each other: a double line between two diamonds
// (a join may give its own range: lo, hi, step, and say(value) for its words; spec.fits(a, b) refuses a pair; spec.foot
// false leaves out the chosen join's row, for a host that shows it; spec.open is the part in hand)
// Placed as {kit: {name: 'patch', parts, cables, joints, chosen, view, act}}, or S88Kit.mount(el, spec) with `on`:
//   parts   [{id, name, model, icon, colour, life: 'note'|'player'|'instrument', ins: [{id, name}], outs: [...], ports: [...], x, y}]
//   cables  [{id, from: 'part.out', to: 'part.in', amount: 0..100}]     joints [{id, a: 'part.port', b: 'part.port', amount}]
// A change is told, not made: spec.on(change), or the action spec.act with {change}: {what: 'cable'|'joint', from|a, to|b},
// {what: 'remove', id}, {what: 'amount', id, value, done}, {what: 'choose', id}, {what: 'move', id, x, y}, {what: 'open', id}.
// A part with no x and y is placed: sources at the left, the way the signal goes. S88Patch.strength(el, {id: 0..1}) moves
// the lines while it sounds. Narrow, or by choice, the same patch is a list; there everything can be done too.
(function (root) {
'use strict';
const doc = root.document, K = root.S88Kit, h = K.h, NS = 'http://www.w3.org/2000/svg', clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const W = 164, HEAD = 34, ROW = 24, FOOT = 30, GAPX = 74, GAPY = 26, PAD = 18, TOP = 32, NARROW = 560;
const COLS = ['#1D5BFF', '#E52521', '#00875A', '#7B2CBF', '#C25E00', '#00739C', '#C0186F', '#7A6000'];
const LIFE = { note: '', player: 'player', instrument: 'shared' }, SAY = { player: 'one for the performer, kept from note to note', instrument: 'one for all the notes' };
const mk = (tag, a) => { const e = doc.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
const end = ref => { const i = String(ref).indexOf('.'); return [ref.slice(0, i), ref.slice(i + 1)]; };
const list = p => ({ in: p.ins || [], out: p.outs || [], port: p.ports || [] });
const heightOf = p => HEAD + Math.max((p.ins || []).length, (p.outs || []).length, 1) * ROW + ((p.ports || []).length ? FOOT : 6);

/** places for the parts that have none: a column for each step the signal takes, a shared body last. Pure. */
function arrange(parts, cables) {
  const ids = new Set(parts.map(p => p.id)), into = new Map(parts.map(p => [p.id, []])), depth = new Map();
  for (const c of cables || []) { const a = end(c.from)[0], b = end(c.to)[0]; if (a !== b && ids.has(a) && ids.has(b)) into.get(b).push(a); }
  const walk = (id, seen) => { if (depth.has(id)) return depth.get(id); if (seen.has(id)) return 0; seen.add(id); const d = Math.max(-1, ...into.get(id).map(x => walk(x, seen))) + 1; seen.delete(id); depth.set(id, d); return d; };
  for (const p of parts) walk(p.id, new Set());
  const last = Math.max(0, ...depth.values()), own = parts.some(p => p.life !== 'instrument');
  const cols = []; for (const p of parts) (cols[own && p.life === 'instrument' ? last + 1 : depth.get(p.id)] ??= []).push(p);
  const out = new Map(); let x = PAD;
  for (const col of cols.filter(Boolean)) { let y = TOP; for (const p of col) { out.set(p.id, { x: p.x ?? x, y: p.y ?? y }); y += heightOf(p) + GAPY; } x += W + GAPX; }
  return out;
}
/** may these two be joined, and as what? {what, ...} or null. Pure. */
function join(a, b) {
  if (a.part === b.part) return null;
  if (a.dir === 'port' && b.dir === 'port') return { what: 'joint', a: a.part + '.' + a.id, b: b.part + '.' + b.id };
  const [o, i] = a.dir === 'out' ? [a, b] : [b, a];
  return o.dir === 'out' && i.dir === 'in' ? { what: 'cable', from: o.part + '.' + o.id, to: i.part + '.' + i.id } : null;
}

function mount(el, spec) {
  el.classList.add('kp'); el._p = { spec, held: null, chosen: spec.chosen || '', view: '', at: new Map(), levels: {} };
  if (root.ResizeObserver) { el._p.watch = new ResizeObserver(() => { const v = viewOf(el); if (v !== el._p.drawn) draw(el); }); el._p.watch.observe(el); }
  draw(el);
}
const viewOf = el => el._p.view || el._p.spec.view || (el.clientWidth && el.clientWidth < NARROW ? 'list' : 'map');
const tell = (el, change) => { const s = el._p.spec; if (s.on) s.on(change); else if (s.act) K.act ? K.act({ do: s.act, change }) : el._api.act({ do: s.act, change }, null, el); };
const joins = s => (s.cables || []).map(c => Object.assign({ what: 'cable', one: c.from, two: c.to }, c)).concat((s.joints || []).map(c => Object.assign({ what: 'joint', one: c.a, two: c.b }, c)));
const nameOf = (s, ref) => { const [p, x] = end(ref), part = s.parts.find(q => q.id === p); if (!part) return ref; const l = list(part), j = [...l.in, ...l.out, ...l.port].find(q => q.id === x); return part.name + ' ' + (j ? j.name : x); };
const sayJoin = (s, c) => nameOf(s, c.one) + (c.what === 'joint' ? ' joined with ' : ' to ') + nameOf(s, c.two) + ', ' + (c.say ? c.say(c.amount) : Math.round(c.amount ?? 100) + ' percent');
const colourOf = (s, id) => { const i = s.parts.findIndex(p => p.id === id); return (s.parts[i] && s.parts[i].colour) || COLS[Math.max(0, i) % COLS.length]; };
const art = (n, z) => { const e = h('span.k-ico', { 'aria-hidden': 'true' }); if (root.S88Icons) root.S88Icons.draw(e, n, z || 16); return e; };

function draw(el) {
  const p = el._p, s = p.spec, v = viewOf(el), held = el.contains(doc.activeElement) && doc.activeElement.dataset.k; p.drawn = v;
  const bar = h('div.kp-bar', {}, h('div.k-seg.k-rove', { role: 'radiogroup', 'aria-label': S88L10n.t('ui-patch-view-spoken') }, [['map', 'Map'], ['list', 'List']].map(([k, t]) => h('button.k-seg-btn' + (v === k ? '.active' : ''), { role: 'radio', 'aria-checked': String(v === k), 'data-k': 'v' + k, onclick: () => { p.view = k; draw(el); } }, t))), h('div.kp-key', { 'aria-hidden': 'true' }, h('i.is-cable'), 'signal', h('i.is-joint'), 'joint, both ways'));
  const was = el.querySelector('.kp-room'), scroll = was ? [was.scrollLeft, was.scrollTop] : null;
  el.replaceChildren(bar, v === 'map' ? map(el) : table(el)); if (v === 'map') { inspect(el); lines(el); if (scroll) { const r = el.querySelector('.kp-room'); r.scrollLeft = scroll[0]; r.scrollTop = scroll[1]; } }
  for (const g of el.querySelectorAll('.k-rove')) K.rove(g);
  if (held) { const b = el.querySelector('[data-k="' + CSS.escape(held) + '"]'); if (b) b.focus({ preventScroll: true }); }
}

// ---- the map
/** as `join`, and the host's own rule */
const joined = (el, a, b) => { const c = join(a, b), f = el._p.spec.fits; return c && f && !f(a, b) ? null : c; };
function socket(el, part, dir, j) {
  const p = el._p, s = p.spec, ref = part.id + '.' + j.id, used = joins(s).filter(c => c.one === ref || c.two === ref);
  const me = { part: part.id, dir, id: j.id }, on = p.held && p.held.part === part.id && p.held.dir === dir && p.held.id === j.id;
  const say = part.name + ' ' + j.name + ', ' + { in: 'input', out: 'output', port: 'joint' }[dir] + (used.length ? ', ' + used.map(c => (c.one === ref ? 'to ' + nameOf(s, c.two) : 'from ' + nameOf(s, c.one))).join(' and ') : ', free');
  const b = h('button.kp-so.is-' + dir + (used.length ? '.is-used' : '') + (on ? '.is-held' : ''), { 'data-k': dir + ref, 'data-ref': ref, 'data-dir': dir, title: j.name + (j.unit ? ' (' + j.unit + ')' : ''), 'aria-label': say, 'aria-pressed': p.held ? String(!!on) : null }, h('i'), h('span', {}, j.name));
  if (!s.fixed) { b.addEventListener('click', () => { if (b._dragged) { b._dragged = false; return; } take(el, me); }); b.addEventListener('pointerdown', ev => pull(el, ev, me, b)); }
  return b;
}
/** a socket pressed: the first is held, the second joined to it */
function take(el, me) {
  const p = el._p, was = p.held;
  if (!was) { p.held = me; K.announce('Held. Choose what to join it to, or press Escape'); }
  else if (was.part === me.part && was.dir === me.dir && was.id === me.id) p.held = null;
  else { const c = joined(el, was, me); if (!c) { p.held = me; K.announce(S88L10n.t('ui-patch-those-two-do-not-join-now-notice')); } else { p.held = null; mark(el); tell(el, c); K.announce('Joined'); return; } }
  mark(el);
}
function mark(el) { // which sockets the held one can go to
  const p = el._p, s = p.spec;
  for (const b of el.querySelectorAll('.kp-so')) { const [part, id] = end(b.dataset.ref), me = { part, id, dir: b.dataset.dir }, on = !!p.held && p.held.part === part && p.held.id === id && p.held.dir === me.dir;
    b.classList.toggle('is-held', on); b.classList.toggle('is-open', !!p.held && !on && !!joined(el, p.held, me) && !joins(s).some(c => [c.one, c.two].includes(b.dataset.ref) && [c.one, c.two].includes(p.held.part + '.' + p.held.id))); if (p.held) b.setAttribute('aria-pressed', String(on)); else b.removeAttribute('aria-pressed'); }
  el.classList.toggle('is-joining', !!p.held);
}
function pull(el, ev, me, b) { // drag a cable from a socket
  if (ev.button) return; const x0 = ev.clientX, y0 = ev.clientY, g = el.querySelector('.kp-lines'); let wire = null;
  const go = e => {
    if (!wire) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return; el._p.held = me; mark(el); wire = mk('path', { class: 'kp-loose' }); g.append(wire); }
    const o = el.querySelector('.kp-floor').getBoundingClientRect(), [x, y] = spot(el, b), X = e.clientX - o.left, Y = e.clientY - o.top; wire.setAttribute('d', `M${x} ${y}L${X} ${Y}`);
  };
  const up = e => { root.removeEventListener('pointermove', go); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (!wire) return; wire.remove(); b._dragged = true; setTimeout(() => { b._dragged = false; }, 0);
    const t = doc.elementFromPoint(e.clientX, e.clientY), so = t && t.closest('.kp-so'); el._p.held = null; mark(el);
    if (so && el.contains(so)) { const [part, id] = end(so.dataset.ref), c = joined(el, me, { part, id, dir: so.dataset.dir }); if (c) tell(el, c); else K.announce(S88L10n.t('ui-patch-those-two-do-not-join-notice')); } };
  root.addEventListener('pointermove', go); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
}
function spot(el, b) { const o = el.querySelector('.kp-floor').getBoundingClientRect(), r = b.querySelector('i').getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; }

function map(el) {
  const p = el._p, s = p.spec, at = arrange(s.parts, s.cables); p.at = at; let w = 0, ht = 0;
  const boxes = s.parts.map((part, i) => {
    const o = at.get(part.id), l = list(part), hh = heightOf(part), col = colourOf(s, part.id); w = Math.max(w, o.x + W); ht = Math.max(ht, o.y + hh);
    const head = h('button.kp-name', { 'data-k': 'p' + part.id, title: part.name + (part.model ? ': ' + part.model : '') + (SAY[part.life] ? ', ' + SAY[part.life] : ''), 'aria-label': part.name + (part.model ? ', ' + part.model : '') + (SAY[part.life] ? ', ' + SAY[part.life] : ''), onclick: () => { if (head._dragged) { head._dragged = false; return; } tell(el, { what: 'open', id: part.id }); } }, art(part.icon || 'T_OSC', 18), h('span', {}, part.name), LIFE[part.life] ? h('em', {}, LIFE[part.life]) : null);
    const box = h('div.kp-part.k-rove' + (s.open === part.id ? '.is-open' : ''), { role: 'toolbar', 'aria-label': part.name, 'data-part': part.id, style: { left: o.x + 'px', top: o.y + 'px', width: W + 'px', height: hh + 'px', '--col': col } }, head,
      h('div.kp-ins', {}, l.in.map(j => socket(el, part, 'in', j))), h('div.kp-outs', {}, l.out.map(j => socket(el, part, 'out', j))), l.port.length ? h('div.kp-ports', {}, l.port.map(j => socket(el, part, 'port', j))) : null);
    if (!s.fixed) { head.addEventListener('pointerdown', ev => shift(el, ev, part, box, head)); head.addEventListener('keydown', ev => { const d = ev.altKey && { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); tell(el, { what: 'move', id: part.id, x: Math.max(0, o.x + d[0] * 16), y: Math.max(0, o.y + d[1] * 16) }); } }); }
    return box;
  });
  const under = (s.joints || []).length ? 46 : 0, svg = mk('svg', { class: 'kp-lines', width: w + PAD, height: ht + PAD + under, 'aria-hidden': 'true' });
  const floor = h('div.kp-floor', { style: { width: w + PAD + 'px', height: ht + PAD + under + 'px' }, onclick: ev => { if (ev.target.matches('.kp-floor,.kp-lines')) { p.held = null; mark(el); choose(el, ''); } } }, boxes); floor.prepend(svg);
  return h('div.kp-room', {}, floor);
}
function shift(el, ev, part, box, head) { // a part dragged by its name
  if (ev.button) return; const x0 = ev.clientX, y0 = ev.clientY, o = el._p.at.get(part.id); let to = null;
  const go = e => { if (!to && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return; to = { x: Math.max(0, Math.round((o.x + e.clientX - x0) / 8) * 8), y: Math.max(0, Math.round((o.y + e.clientY - y0) / 8) * 8) }; box.style.left = to.x + 'px'; box.style.top = to.y + 'px'; lines(el); };
  const up = () => { root.removeEventListener('pointermove', go); root.removeEventListener('pointerup', up); if (to) { head._dragged = true; setTimeout(() => { head._dragged = false; }, 0); tell(el, Object.assign({ what: 'move', id: part.id }, to)); } };
  root.addEventListener('pointermove', go); root.addEventListener('pointerup', up);
}
/** a cable's way: straight across, or over the top when a part is between its ends or it goes back */
function way(el, x1, y1, x2, y2, lane) {
  const at = [...el.querySelectorAll('.kp-part')].map(b => ({ l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth, t: b.offsetTop, b: b.offsetTop + b.offsetHeight })), lo = Math.min(y1, y2) - 4, hi = Math.max(y1, y2) + 4;
  if (x2 > x1 + 20 && !at.some(b => b.l > x1 + 4 && b.r < x2 - 4 && b.t < hi && b.b > lo)) { const k = Math.max(28, (x2 - x1) / 2); return [`M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2 - 7} ${y2}`, false]; }
  const a = x1 + 16 + lane * 5, z = x2 - 20 - lane * 5, dir = z > a ? 1 : -1, over = at.filter(b => b.r > Math.min(a, z) && b.l < Math.max(a, z)), top = Math.max(4, Math.min(y1, y2, ...over.map(b => b.t)) - 9 - lane * 6), r = 7;
  return [`M${x1} ${y1}H${a - r}Q${a} ${y1} ${a} ${y1 - r}V${top + r}Q${a} ${top} ${a + r * dir} ${top}H${z - r * dir}Q${z} ${top} ${z} ${top + r}V${y2 - r}Q${z} ${y2} ${z + r} ${y2}H${x2 - 7}`, true];
}
/** a joint's way: a sag under the two, or round the side when one part is over the other */
function bond(A, B, x1, y1, x2, y2) {
  const box = so => { const b = so.closest('.kp-part'); return { l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth, b: b.offsetTop + b.offsetHeight }; }, a = box(A), z = box(B);
  if (a.r < z.l || z.r < a.l || Math.abs(y1 - y2) < 30) { const drop = Math.max(y1, y2) + 26; return `M${x1} ${y1}C${x1} ${drop} ${x2} ${drop} ${x2} ${y2}`; }
  const side = Math.max(a.r, z.r) + 16, u = a.b + 9, w = z.b + 9, r = 6, dn = w > u ? 1 : -1;
  return `M${x1} ${y1}V${u - r}Q${x1} ${u} ${x1 + r} ${u}H${side - r}Q${side} ${u} ${side} ${u + r * dn}V${w - r * dn}Q${side} ${w} ${side - r} ${w}H${x2 + r}Q${x2} ${w} ${x2} ${w - r}V${y2}`;
}
/** the lines, from where the sockets are now */
function lines(el) {
  const p = el._p, s = p.spec, svg = el.querySelector('.kp-lines'); if (!svg) return; svg.replaceChildren(); if (!el.clientWidth) return; let lane = 0;
  const so = (dir, ref) => el.querySelector('.kp-so[data-k="' + CSS.escape(dir + ref) + '"]');
  for (const c of joins(s)) {
    const A = so(c.what === 'joint' ? 'port' : 'out', c.one), B = so(c.what === 'joint' ? 'port' : 'in', c.two); if (!A || !B) continue;
    const [x1, y1] = spot(el, A), [x2, y2] = spot(el, B), g = mk('g', { class: 'kp-join is-' + c.what + (c.id === p.chosen ? ' is-chosen' : ''), 'data-id': c.id }), amt = clamp(Math.abs(c.amount ?? 100) / 100, 0, 1); let d;
    if (c.what === 'joint') { d = bond(A, B, x1, y1, x2, y2); g.append(mk('path', { d, class: 'kp-hit' }), mk('path', { d, class: 'kp-out' }), mk('path', { d, class: 'kp-in' })); }
    else { const [w, over] = way(el, x1, y1, x2, y2, lane % 4); d = w; if (over) ++lane; g.style.setProperty('--col', colourOf(s, end(c.one)[0])); g.append(mk('path', { d, class: 'kp-hit' }), mk('path', { d, class: 'kp-wire', 'stroke-width': (1.2 + 2.8 * amt).toFixed(2) }), mk('path', { d: `M${x2 - 12} ${y2 - 5}L${x2 - 4} ${y2}L${x2 - 12} ${y2 + 5}Z`, class: 'kp-tip' })); }
    g.addEventListener('click', ev => { ev.stopPropagation(); choose(el, c.id); }); svg.append(g);
  }
  strength(el, p.levels);
}
function choose(el, id) { const p = el._p; if (p.chosen === id) return; p.chosen = id; for (const g of el.querySelectorAll('.kp-join')) g.classList.toggle('is-chosen', g.dataset.id === id); inspect(el); tell(el, { what: 'choose', id }); }

// ---- one join's settings, and the list of them all
function row(el, c, only) {
  const s = el._p.spec, words = v => (c.say ? c.say(v) : Math.round(v) + '%'), now = c.amount ?? 100, lo = c.lo ?? 0, hi = c.hi ?? 100;
  let v = now;
  const send = done => tell(el, Object.assign({ what: 'amount', id: c.id, value: v }, done && { done }));
  const amount = root.S88Plain.range({ id: 'a' + c.id, label: S88L10n.t('ui-patch-amount-label'), value: now, min: lo, max: hi, step: c.step ?? 1, mid: lo < 0 && hi > 0 ? 0 : undefined, color: colourOf(s, end(c.one)[0]), format: words, set: n => { v = n; send(); }, done: () => send(true) });
  amount.classList.add('kp-amt'); amount.setAttribute('aria-label', S88L10n.t('ui-patch-amount-value-spoken', { value: String(sayJoin(s, c)) }));
  return h(only ? 'div.kp-row' : 'li.kp-row', { style: { '--col': colourOf(s, end(c.one)[0]) } }, h('i.is-' + c.what, { title: c.what === 'joint' ? S88L10n.t('ui-patch-a-joint-each-pushes-on-the-title') : S88L10n.t('ui-patch-a-signal-one-way-title') }), h('span.kp-ends', {}, h('b', {}, nameOf(s, c.one)), c.what === 'joint' ? ' ↔ ' : ' → ', h('b', {}, nameOf(s, c.two))), amount, s.fixed ? null : h('button.p-btn.ico-only', { 'data-k': 'x' + c.id, title: S88L10n.t('ui-patch-remove-title'), 'aria-label': S88L10n.t('ui-patch-remove-value-spoken', { value: String(sayJoin(s, c)) }), onclick: () => { el._p.chosen = ''; tell(el, { what: 'remove', id: c.id }); } }, art('trash', 14)));
}
function inspect(el) {
  const p = el._p, old = el.querySelector('.kp-foot'), c = joins(p.spec).find(x => x.id === p.chosen); if (old) old.remove();
  if (c && p.spec.foot !== false) el.append(h('div.kp-foot', { role: 'group', 'aria-label': S88L10n.t('ui-patch-the-chosen-join-spoken') }, row(el, c, true)));
}
function table(el) {
  const s = el._p.spec, all = joins(s), room = h('div.kp-list', {}, h('ul', { 'aria-label': S88L10n.t('ui-patch-cables-and-joints-spoken') }, all.map(c => row(el, c))));
  if (!all.length) room.append(h('p.k-empty-txt', {}, S88L10n.t('ui-patch-nothing-is-joined-yet-notice')));
  if (!s.fixed) {
    const opts = (dir, name) => s.parts.flatMap(p => list(p)[dir].map(j => h('option', { value: dir + ' ' + p.id + '.' + j.id }, S88L10n.t('ui-patch-name-name2-value-yes-no-joint-label', { name: String(p.name), name2: String(j.name), value: (name) ? 'yes' : 'no' }))));
    const a = h('select.p-field', { 'aria-label': S88L10n.t('ui-patch-from-spoken'), 'data-k': 'from', onchange: () => fill() }, opts('out', 1), opts('port')), b = h('select.p-field', { 'aria-label': S88L10n.t('ui-patch-to-spoken'), 'data-k': 'to' });
    const read = x => { const [dir, ref] = x.value.split(' '), [part, id] = end(ref || '.'); return { dir, part, id }; };
    const fill = () => { const f = read(a); b.replaceChildren(...opts(f.dir === 'port' ? 'port' : 'in', f.dir !== 'port').filter(o => end(o.value.split(' ')[1])[0] !== f.part)); go.disabled = !b.options.length; };
    const go = h('button.p-btn', { 'data-k': 'add', onclick: () => { const c = joined(el, read(a), read(b)); if (c) { tell(el, c); K.announce('Joined'); } } }, art('plus', 14), h('span.p-lbl', {}, 'Join')); fill();
    room.append(h('div.kp-add', { role: 'group', 'aria-label': S88L10n.t('ui-patch-join-two-parts-spoken') }, a, h('span', { 'aria-hidden': 'true' }, 'to'), b, go));
  }
  return room;
}
/** how strong each join is now, 0 to 1, while it sounds (a frame's work: a style, no drawing) */
function strength(el, levels) { if (!el._p) return; el._p.levels = levels || {}; for (const g of el.querySelectorAll('.kp-join')) { const v = el._p.levels[g.dataset.id]; if (v == null) g.style.removeProperty('--now'); else g.style.setProperty('--now', String(clamp(v, 0, 1))); } }

root.addEventListener('keydown', ev => { // (Escape lets a held socket go before it closes anything)
  if (ev.key !== 'Escape') return; const el = doc.querySelector('.kp.is-joining'); if (!el || !el._p || !el._p.held) return; el._p.held = null; mark(el); ev.preventDefault(); ev.stopImmediatePropagation(); K.announce('Let go');
}, true);
K.define('patch', {
  mount: (el, s, api) => { el._api = api; mount(el, s); },
  update: (el, s) => { const same = el.contains(doc.activeElement) && doc.activeElement.matches('.kp-amt'); el._p.spec = s; if (s.chosen != null) el._p.chosen = s.chosen; if (same) lines(el); else draw(el); }, // (a slider in the hand is not replaced under it)
  drop: el => { if (el._p && el._p.watch) el._p.watch.disconnect(); },
});
root.S88Patch = { arrange, join, strength, redraw: draw, row, look: (el, open) => { el._p.spec.open = open; for (const b of el.querySelectorAll('.kp-part')) b.classList.toggle('is-open', b.dataset.part === open); } };
})(window);
