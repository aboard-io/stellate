// What LifeLab (ui/life-lab.js) and a LIFE SUB in the note editor (docs/machine/song.md 19.2) share: the picture of a rule,
// the rules to choose from by looking, the first pictures, the settings, and the board of cells a hand draws on.
// Both work on the `life` of a SUB (ui/os/doc/sub-life.js), told what to change through one function.
// SPL places two of them in the note editor (ui-editor-docks.spl): kit {name: "sub-life"}, the strip, and "sub-life-grid",
// the board over the SUB's box. The rules themselves are ui/os/music/automata.js.
// Defines window.S88LifeKit: rules, first, grows, notes (panels: elements with .set()), board, paint, and act(action, host).
(function (root) {
'use strict';
const K = root.S88Kit, h = K.h, A = root.S88Automata, L = root.S88SubLife, LK = () => root.S88LabKit, doc = root.document;
const GREEN = '#00A859', HOT = '#FFB800';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- pictures
/** how much of a cell is there, 0 to 1: a state on its way out, or a level on its way up, is paler */
function shade(R, v) {
  const n = A.states(R);
  switch (R.kind) {
    case 'CYC': return v === 1 ? 1 : v / n * 0.4;
    case 'FLOW': return v < 32 ? 1 : v / 255 * 0.4;
    case 'WIRE': return [0, 1, 0.55, 0.25][v];
    case 'SAND': return v * 0.2;
    case 'FIRE': return [0, 0.35, 1][v];
    case 'ANT': return v ? 0.25 + 0.6 * v / n : 0;
    case 'LINE': return n === 3 ? v / 2 : v;
    default: return v === 0 ? 0 : v === 1 ? 1 : 0.6 - 0.5 * (v - 1) / n;
  }
}
/** a picture's cells, small, in a rectangle */
function paint(g, w, H, f, R, rows, cols, colour = GREEN) {
  const u = Math.min(w / cols, H / rows), x0 = (w - u * cols) / 2, y0 = (H - u * rows) / 2, gap = u > 5 ? 1 : 0; g.fillStyle = colour;
  for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) { const a = f.loud[r * cols + c] ? 1 : shade(R, f.cells[r * cols + c]); if (a > 0) { g.globalAlpha = a; g.fillRect(x0 + c * u, y0 + (rows - 1 - r) * u, u - gap, u - gap); } }
  g.globalAlpha = 1;
}
const ROWS = 12, COLS = 26, shown = new Map();
/** a rule's own little run, for its tile */
function sample(rule) {
  let x = shown.get(rule);
  if (!x) { const it = A.RULES.find(r => r.rule === rule) || { from: 'random', fill: 35 }, R = A.parse(rule); x = { R, run: A.begin({ rule, rows: ROWS, cols: COLS, wrap: 1, seed: 7, fill: it.fill, end: 'NEW', cells: A.shape(it.from, ROWS, COLS, rule) }) }; shown.set(rule, x); if (shown.size > 90) shown.delete(shown.keys().next().value); }
  return x;
}
const tile = rule => (g, w, H, t) => { const x = sample(rule); paint(g, w, H, x.run.frame(x.R.kind === 'LINE' ? Math.floor(t * 1.5) : 5 + Math.floor(t * 4)), x.R, ROWS, COLS); };
/** draws the moving pictures of a box while it can be seen */
function moving(box, picker) {
  let t = 0; const each = () => { if (!box.isConnected) { if (++box._gone > 20) return; } else box._gone = 0; if (box.offsetParent && !K.reduced() && !doc.hidden) picker().paint(t += 0.25); setTimeout(each, 250); };
  box._gone = 0; setTimeout(each, 250); return box;
}

// ---- the panels. o: {life() (every setting), grid() {rows, cols}, change(by, label), at() the picture shown, now(g) its frame}
const group = (name, ...kids) => LK().group(name, ...kids);
/** the rules, a family at a time, each a moving picture; and one of your own */
function rules(o) {
  const familyOf = rule => (A.RULES.find(r => r.rule === rule) || { family: 'OWN' }).family;
  let fam = familyOf(o.life().rule), tiles = null, was = '';
  const about = h('p.lf-say', { 'aria-live': 'polite' }), body = h('div.lf-body');
  const tabs = LK().seg('Kind of rule', A.FAMILIES.map(([id, tip]) => [id, id, '', tip]).concat([['OWN', 'YOURS', '', 'Say when a cell is born and when it stays']]), fam, id => { fam = id; build(); });
  const say = () => { const r = A.RULES.find(x => x.rule === o.life().rule); about.textContent = fam === 'OWN' ? '' : r && r.family === fam ? r.about : A.FAMILIES.find(f => f[0] === fam)[1]; };
  const pick = rule => { const r = A.RULES.find(x => x.rule === rule); o.change(begun(r, o), r.name); say(); };
  function build() {
    if (fam === 'OWN') { tiles = own(o); body.replaceChildren(tiles); }
    else { tiles = LK().picker('Rule', A.RULES.filter(r => r.family === fam).map(r => ({ id: r.rule, name: r.name, tip: r.about, paint: tile(r.rule) })), o.life().rule, pick, { cls: 'small' }); body.replaceChildren(tiles); }
    say();
  }
  const box = h('div.lf-rules', null, h('div.lf-tabs', null, tabs), body, about);
  box.set = () => { const rule = o.life().rule; if (rule !== was) { was = rule; if (fam !== 'OWN' && familyOf(rule) !== fam) { fam = familyOf(rule); tabs.set(fam); build(); } else { tiles.set(rule); say(); } } };
  build(); was = o.life().rule;
  return moving(box, () => (tiles.paint ? tiles : { paint() {} }));
}
/** a rule chosen: it begins with the shape it is best begun with, unless something was drawn that it can use as well */
function begun(r, o) {
  const l = o.life(), drawn = l.cells && l.cells.length > 0 && !o.untouched(), kind = A.parse(r.rule).kind, was = A.parse(l.rule).kind, same = kind === was && kind !== 'WIRE';
  if (drawn && same) return { rule: r.rule };
  const g = o.grid(); return { rule: r.rule, fill: r.fill, cells: A.shape(r.from, g.rows, g.cols, r.rule) };
}
/** a rule of one's own: the counts of neighbours at which a cell is born, and stays; how slowly it fades; or its text */
function own(o) {
  const now = () => { const R = A.parse(o.life().rule); return R.kind === 'LIFE' ? R : { born: 8, stay: 12, n: 2 }; };
  // (from a rule of another kind it begins anew: what was drawn for that is nothing here)
  const set = rule => o.change(A.parse(rule).kind === A.parse(o.life().rule).kind ? { rule } : { rule, fill: 35, cells: null }, 'OWN RULE');
  const send = R => set( 'B' + A.counts(R.born) + '/S' + A.counts(R.stay) + (R.n > 2 ? '/C' + R.n : ''));
  const row = (name, key, tip) => { const b = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => h('button.p-btn.lf-n', { title: tip.replace('#', n), 'aria-label': name + ' with ' + n, onclick: () => { const R = Object.assign({}, now()); R[key] ^= 1 << n; send(R); } }, String(n))); const g = group(name, h('div.lf-ns', null, b)); g.set = m => b.forEach((x, n) => { const on = !!(m >> n & 1); x.setAttribute('aria-pressed', String(on)); x.classList.toggle('active', on); }); return g; };
  const born = row('Born', 'born', 'An empty cell with # neighbours comes to life'), stay = row('Stays', 'stay', 'A cell with # neighbours lives on'), fade = LK().stepper('states', now().n, 2, 24, n => send(Object.assign({}, now(), { n })));
  const said = h('span.lf-say'), text = h('input.lf-text', { type: 'text', 'aria-label': 'The rule as text', spellcheck: 'false', maxlength: 40, title: 'B3/S23, B2/S/C3, a number from 0 to 255, LTL 2 S6-9 B4-5, CYC 6 1, ANT RL 1' });
  const read = () => { const r = L.ruleOf(text.value); said.textContent = r ? '' : 'Not a rule'; if (r && r !== o.life().rule) set(r); };
  text.addEventListener('change', read); text.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); read(); } });
  const pic = LK().picker('As it moves', [{ id: 'x', name: '', paint: (g, w, H, t) => tile(o.life().rule)(g, w, H, t) }], '', () => {}, { acts: true, cls: 'one' }); pic.inert = true;
  const box = h('div.lf-own', null, h('div.lf-own-l', null, born, stay, h('div.lf-line', null, group('Fades through', fade), group('As text', text), said)), pic);
  box.set = () => { const R = now(); born.set(R.born); stay.set(R.stay); fade.set(R.n); if (doc.activeElement !== text) text.value = o.life().rule; };
  box.paint = t => pic.paint(t); box.set(); return box;
}
/** the first picture: a shape, or dice; empty to draw on */
function first(o) {
  let key = ''; const box = h('div.lf-panel'), g = o.grid;
  box.set = () => {
    const l = o.life(), q = g(), now = JSON.stringify([l.rule, l.seed, l.fill, q.rows, q.cols, o.at() > 0]); if (now === key) return; key = now;
    const had = box.contains(doc.activeElement) ? doc.activeElement.dataset.v : null, R = A.parse(l.rule), dice = Math.max(1, l.seed);
    const at = cells => (c, w, H) => paint(c, w, H, A.begin({ rule: l.rule, rows: q.rows, cols: q.cols, wrap: l.wrap, seed: l.seed, fill: l.fill, cells }).frame(0), R, q.rows, q.cols);
    const shapes = LK().picker('First picture', A.shapesFor(l.rule).map(s => ({ id: s.id, name: s.name, icon: s.id === 'random' ? 'dice' : '', tip: s.id === 'random' ? 'Another one each time you press' : s.id === 'empty' ? 'Nothing: draw your own' : '', paint: at(A.shape(s.id, q.rows, q.cols, l.rule)) })), '', id => o.change(id === 'random' ? { seed: dice % 999999 + 1, cells: null } : { cells: A.shape(id, q.rows, q.cols, l.rule) }, 'FIRST PICTURE'), { acts: true, cls: 'small' });
    const seed = LK().stepper('seed', l.seed, 0, 999999, n => o.change({ seed: n, cells: null }, 'SEED'));
    const kids = [shapes, h('div.lf-line', null, group('Random number', seed), A.full(R) || R.kind === 'ANT' ? null : group('How full', LK().seg('How full', [15, 30, 45, 60].map(n => [n, n + '%']), l.fill, n => o.change({ fill: n, cells: null }, 'HOW FULL'))),
      o.at() > 0 ? LK().button('START FROM THIS PICTURE', () => o.change({ cells: cellsOf(l, o.now(), q.rows, q.cols) }, 'START HERE'), { title: 'The picture shown now becomes the first' }) : null)];
    box.replaceChildren(...kids); if (had != null) { const b = box.querySelector('[data-v="' + had + '"]'); if (b) b.focus(); }
  };
  box.set(); return box;
}
const chosen = (name, opts, key, o, tone) => { const s = LK().seg(name, opts, String(o.life()[key]), v => o.change({ [key]: v }, name.toUpperCase()), tone), g = group(name, s); g.set = () => s.set(o.life()[key]); return g; };
const count = (name, unit, key, lo, hi, o) => { const s = LK().stepper(unit, o.life()[key], lo, hi, n => o.change({ [key]: n }, name.toUpperCase())), g = group(name, s); g.set = () => s.set(o.life()[key]); return g; };
const panel = list => { const box = h('div.lf-line', null, list); box.set = () => list.forEach(x => x.set()); return box; };
/** how it goes on */
const grows = (o, turns = true) => panel([
  chosen('When it dies or settles', [['AGAIN', 'START AGAIN', '', 'From the first picture'], ['NEW', 'NEW RANDOM', '', 'From another random picture, the same ones each time the song plays'], ['HOLD', 'HOLD', '', 'Stay as it is, or silent']], 'end', o),
  chosen('Edges', [[1, 'JOINED', '', 'What leaves on one side comes in on the other'], [0, 'WALLS', '', 'Nothing beyond the edge']], 'wrap', o),
].concat(turns ? [count('Times round a picture', 'times round', 'every', 1, 16, o)] : []));
/** how cells become notes */
const notes = (o, drum) => panel([
  ...(drum ? [] : [chosen('Keys', [['FIVE', 'FIVE NOTES', '', 'Five of the scale: none of them clash'], ['SCALE', 'SCALE', '', 'The song\'s scale'], ['ALL', 'ALL KEYS', '', 'Every key of the box']], 'keys', o)]),
  count('Steps a cell', 'steps', 'step', 1, 16, o), count('Most at once', 'notes', 'most', 1, 16, o),
  chosen('Side by side', [[1, 'ONE LONG NOTE'], [0, 'SEPARATE']], 'join', o), chosen('Which sound', [[0, 'ALL'], [1, 'ONLY NEW ONES', '', 'A cell sounds when it is born']], 'fresh', o),
  chosen('Velocity', [50, 75, 100, 120].map(n => [n, String(n)]), 'v', o), chosen('Older cells', [[0, 'QUIETER'], [1, 'AS LOUD']], 'flat', o),
]);

// ---- the board
/** a picture as the cells of a first one */
function cellsOf(life, f, rows, cols) {
  const R = A.parse(life.rule), out = []; if (A.full(R)) { for (let i = 0; i < f.cells.length; ++i) out.push(i % cols + 256 * Math.floor(i / cols) + 65536 * f.cells[i]); return out.filter(v => v >> 16); }
  for (let r = 0; r < rows; ++r) for (let c = 0; c < (R.kind === 'LINE' ? 1 : cols); ++c) { const v = f.cells[r * cols + c]; if (v) out.push(c + 256 * r + 65536 * (v === A.pens(R)[0] ? 0 : v)); }
  return out;
}
/** cells to draw on. o: {name, look() {life, frame, rows, cols, notes, first, now (the column that sounds, or -1), y(r) [top, height],
 * label(r), beat (cells to a beat)}, draw(cells, r) a stroke is over, toFirst() show the first picture, hear(r)} */
function board(o) {
  const cvs = h('canvas.lf-board', { tabindex: 0, role: 'application', 'aria-label': o.name }), cur = { r: 0, c: 0, on: false }; let stroke = null, size = '';
  cvs.draw = () => {
    const f = LK().fit(cvs); if (!f) return; const { g, w, h: H } = f, s = o.look(), ink = LK().ink(), R = A.parse(s.life.rule), cw = w / s.cols, at = s.y || (r => [(s.rows - 1 - r) * H / s.rows, H / s.rows]); size = w + 'x' + H;
    g.clearRect(0, 0, w, H); if (o.ground) { g.fillStyle = ink.bg; g.fillRect(0, 0, w, H); }
    const pad = Math.min(1.5, cw / 8);
    if (o.ground) for (let r = 0; r < s.rows; ++r) { const [y, t] = at(r); for (let c = 0; c < s.cols; ++c) { g.fillStyle = c === s.now ? '#FFE7A3' : c % (s.beat || 4) ? ink.surf : ink.grid; g.fillRect(c * cw + pad, y + pad, cw - 2 * pad, t - 2 * pad); } }
    else { g.strokeStyle = GREEN; g.globalAlpha = 0.35; g.lineWidth = 1; for (let r = 0; r < s.rows; ++r) { const [y, t] = at(r); for (let c = 0; c < s.cols; ++c) g.strokeRect(c * cw + 1.5, y + 1.5, cw - 3, t - 3); } g.globalAlpha = 1; }
    if (stroke && !A.full(R) && R.kind !== 'LINE') { g.fillStyle = GREEN; for (const [k, v] of stroke.cells) { const [y, t] = at(k >> 8); g.globalAlpha = Math.max(0.25, shade(R, v || A.pens(R)[0])); g.fillRect((k & 255) * cw + pad, y + pad, cw - 2 * pad, t - 2 * pad); } }
    else for (let r = 0; r < s.rows; ++r) { const [y, t] = at(r); for (let c = 0; c < s.cols; ++c) { const a = shade(R, s.frame.cells[r * s.cols + c]); if (a > 0) { g.fillStyle = GREEN; g.globalAlpha = a * 0.45; g.fillRect(c * cw + pad, y + pad, cw - 2 * pad, t - 2 * pad); } } }
    g.globalAlpha = 1;
    if (!stroke) for (const n of s.notes) { const [y, t] = at(n.r), x = n.c * cw + pad, wide = n.len * cw - 2 * pad, lit = s.now >= n.c && s.now < n.c + n.len; g.fillStyle = lit ? HOT : GREEN; g.globalAlpha = 0.5 + n.v / 254; g.fillRect(x, y + pad, wide, t - 2 * pad); g.globalAlpha = 1; g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + pad + 0.5, wide - 1, t - 2 * pad - 1); }
    if (cur.on && cvs.matches(':focus-visible')) { const [y, t] = at(clamp(cur.r, 0, s.rows - 1)); for (const [col, lw] of [[ink.bg, 5], ['#1D5BFF', 3]]) { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(clamp(cur.c, 0, s.cols - 1) * cw + 2, y + 2, cw - 4, t - 4); } }
  };
  const place = e => { const s = o.look(), b = cvs.getBoundingClientRect(), y = e.clientY - b.top, c = clamp(Math.floor((e.clientX - b.left) / b.width * s.cols), 0, s.cols - 1); let r = -1; if (s.y) { for (let i = 0; i < s.rows; ++i) { const [t, d] = s.y(i); if (y >= t && y < t + d) r = i; } } else r = clamp(s.rows - 1 - Math.floor(y / b.height * s.rows), 0, s.rows - 1); return { r, c }; };
  const given = s => new Map((A.full(A.parse(s.life.rule)) || s.life.cells ? s.life.cells || [] : cellsOf(s.life, s.frame, s.rows, s.cols)).map(v => [v & 0xFFFF, v >> 16]));
  /** what a press makes of a cell: the next of its states, then none */
  const next = (R, has, v) => { const pens = A.pens(R); if (!has) return 0; const i = pens.indexOf(v || pens[0]); return i >= 0 && i + 1 < pens.length ? pens[i + 1] : null; };
  const begin = p => { const s = o.look(); if (!s.first) { o.toFirst(); return false; } const R = A.parse(s.life.rule), cells = given(s), c = R.kind === 'LINE' ? 0 : p.c, k = c + 256 * p.r; stroke = { cells, R, to: next(R, cells.has(k), cells.get(k)), row: p.r }; put(p); return true; };
  const put = p => { const k = (stroke.R.kind === 'LINE' ? 0 : p.c) + 256 * p.r; if (stroke.to == null) stroke.cells.delete(k); else { if (!stroke.cells.has(k) && p.r !== stroke.heard) { stroke.heard = p.r; if (o.hear) o.hear(p.r); } stroke.cells.set(k, stroke.to); } };
  const done = () => { const x = stroke; stroke = null; o.draw([...x.cells].map(([k, v]) => k + 65536 * v)); };
  cvs.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.button) return; const p = place(e); if (p.r < 0) return; e.preventDefault(); cvs.focus({ preventScroll: true }); cur.r = p.r; cur.c = p.c; cur.on = false; if (begin(p)) cvs.setPointerCapture(e.pointerId); cvs.draw(); });
  cvs.addEventListener('pointermove', e => { if (!stroke) return; const p = place(e); if (p.r >= 0) put(p); cvs.draw(); });
  cvs.addEventListener('pointerup', () => { if (stroke) done(); }); cvs.addEventListener('pointercancel', () => { stroke = null; cvs.draw(); });
  for (const n of ['click', 'dblclick']) cvs.addEventListener(n, e => e.stopPropagation());
  for (const n of ['focus', 'blur']) cvs.addEventListener(n, () => { cur.on = n === 'focus'; cvs.draw(); });
  cvs.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'), s = o.look(); cur.on = true;
    if (x || y) { cur.r = clamp(cur.r + y, 0, s.rows - 1); cur.c = clamp(cur.c + x, 0, s.cols - 1); }
    else if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat && begin(cur)) done(); }
    else return;
    e.preventDefault(); e.stopPropagation(); cvs.draw(); const n = o.look(); K.announce(n.label(cur.r) + ', column ' + (cur.c + 1) + (n.frame.cells[cur.r * n.cols + cur.c] ? ', a cell' : ''));
  });
  cvs.stale = () => size !== cvs.clientWidth + 'x' + cvs.clientHeight; cvs.busy = () => !!stroke;
  return cvs;
}

// ---- in the note editor
const song = () => root.S88 && root.S88.song;
const playing = () => { const t = root.S88 && root.S88.transport; return !!(t && t.playing); };
/** the SUB a strip or a board is for, and the picture it shows: the one that plays now, else the one asked for (as while another pattern of the track plays) */
function here(spec) {
  const s = song(), tr = s && s.tracks[spec.track], p = tr && tr.patterns[spec.pat], u = p && (p.subs || [])[spec.k]; if (!u || u.type !== 'LIFE') return null;
  const ts = (root.S88.trackState || [])[spec.track], live = playing() && tr.cur === spec.pat && (root.S88.playSteps || [])[spec.track] >= 0, g = live ? L.pictureAt(u, ((ts && ts.before) || 0) + ((ts && ts.pass) || 0)) : spec.gen || 0;
  return { s, u, p, drum: tr.mode === 3, live, g };
}
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** what the panels are given, for a SUB */
function forSub(el, api) {
  const x = () => here(el._kitSpec) || el._last;
  return {
    life: () => L.of(x().u), grid: () => { const y = x(); return L.grid(y.s, y.drum, y.u); }, at: () => x().g, now: () => { const y = x(); return L.run(y.s, y.drum, y.u).run.frame(y.g); },
    untouched: () => { const y = x(), q = L.grid(y.s, y.drum, y.u), now = JSON.stringify(y.u.life.cells); return A.shapesFor(y.u.life.rule).some(s => { const c = A.shape(s.id, q.rows, q.cols, y.u.life.rule); return !!c && JSON.stringify(c.slice().sort((a, b) => a - b)) === now; }); },
    change: (by, label) => api.act({ do: 'ne_life', k: el._kitSpec.k, by, label }),
  };
}
function pop(name, tip, make, cls) { // a fold of the strip: made when it is first opened
  const label = h('span.p-lbl', null, name), sum = h('summary.ed-pop-sum', { title: tip, 'aria-label': tip }, label), body = h('div.ed-pop-body'), d = h('details.ed-pop.up.lf-pop' + (cls || ''), null, sum, body);
  d.set = () => { if (d.open) { if (!d._in) { d._in = make(); body.append(d._in); } d._in.set(); } }; d.addEventListener('toggle', d.set); d.label = label; d.sum = sum;
  return d;
}
/** calls each() while the element is on the page; more often while the song plays */
const watch = (el, each) => { clearInterval(el._watch); el._watch = setInterval(each, 60); root.requestAnimationFrame(each); }; // (it is made before it is on the page)

K.define('sub-life', {
  mount(el, spec, api) {
    const x = here(spec); if (!x) return; el._last = x; const o = forSub(el, api);
    const pic = h('canvas.lf-mini', { 'aria-hidden': 'true' }), rule = pop('', 'The rule', () => rules(o), '.wide'); rule.sum.prepend(pic);
    const start = pop('START', 'The first picture', () => first(o), '.wide'), then = pop('GROWS', 'How it goes on', () => grows(o)), how = pop('NOTES', 'How cells become notes', () => notes(o, x.drum));
    const go = d => api.act({ do: 'ne_life_gen', gen: Math.max(0, o.at() + d) });
    const less = LK().button('', () => go(-1), { icon: 'left', name: 'The picture before' }), more = LK().button('', () => go(1), { icon: 'right', name: 'The next picture' }), num = h('span.lf-num');
    const keep = LK().button('KEEP NOTES', () => api.act({ do: 'ne_life_keep', k: el._kitSpec.k, g: o.at() }), { icon: 'noteKeep', title: 'This picture as ordinary notes. The Sub goes' });
    el.append(rule, start, h('div.lf-gen', { role: 'group', 'aria-label': 'Which picture' }, less, num, more), then, how, keep);
    let was = '', t = 0;
    el._tell = () => { if (!el.isConnected || !here(el._kitSpec)) return;
      const y = here(el._kitSpec); if (!y) return; el._last = y; const l = y.u.life, now = JSON.stringify([l, y.g, y.live, el._kitSpec, song().key, song().scale]);
      if (!K.reduced() && pic.offsetParent && ++t % 4 === 0) { const f = LK().fit(pic); if (f) { f.g.clearRect(0, 0, f.w, f.h); tile(l.rule)(f.g, f.w, f.h, t * 0.06); } }
      if (now === was) return; was = now; rule.label.textContent = A.nameOf(l.rule); num.replaceChildren(h('b', null, 'PICTURE '), String(y.g + 1)); less.disabled = y.live || !y.g; more.disabled = y.live; for (const d of [rule, start, then, how]) d.set();
    };
    watch(el, el._tell);
  },
  update(el) { if (el._tell) el._tell(); },
  drop(el) { clearInterval(el._watch); el._tell = null; },
});

K.define('sub-life-grid', {
  mount(el, spec, api) {
    const o = forSub(el, api); let firstFrom = -1, was = '';
    // (the first picture is shown while it is drawn, though another plays: until the next one comes)
    const x = () => { const y = here(el._kitSpec) || el._last; el._last = y; if (y.live && firstFrom === y.g) return Object.assign({}, y, { g: 0 }); firstFrom = -1; return y; };
    if (!here(spec)) return; el._rows = new Map();
    const name = (y, n) => (y.drum ? 'Pad ' + (n + 1) : NAMES[n % 12] + (Math.floor(n / 12) - 1));
    const col = (y, q) => { if (!y.live) return -1; const at = root.S88.playSteps[el._kitSpec.track] - y.u.s; return at >= 0 && at < y.u.len ? Math.floor(at / q.step) : -1; };
    const cvs = board({
      name: 'Cells of the Sub: keys by steps. The arrow keys move, Space makes or takes a cell', beat: 4,
      look: () => { const y = x(), { l, g, run } = L.run(y.s, y.drum, y.u), frame = run.frame(y.g); return { life: l, frame, rows: g.rows, cols: g.cols, notes: A.notes(frame, g.rows, g.cols, l), first: y.g === 0, now: col(y, g), y: r => el._rows.get(g.keys[r]) || [-99, 0], label: r => name(y, g.keys[r]) }; },
      draw: cells => o.change({ cells }, 'DRAW CELLS'), hear: r => api.act({ do: 'ne_life_hear', n: o.grid().keys[r] }),
      toFirst: () => { const y = here(el._kitSpec); if (y.live) firstFrom = y.g; else api.act({ do: 'ne_life_gen', gen: 0 }); cvs.draw(); },
    });
    el.append(cvs);
    el._tell = () => { if (!el.isConnected || !here(el._kitSpec)) return;
      const y = x(), sp = el._kitSpec, q = o.grid(), now = JSON.stringify([y.u, y.g, sp, col(y, q), y.s.key, y.s.scale]); if (now === was && !cvs.stale()) return; was = now;
      const u = y.u, top0 = el.getBoundingClientRect().top, rows = [...el.closest('.ne-grid').querySelectorAll('.ne-row[data-pitch]')].filter(e => Number(e.dataset.pitch) >= u.lo && Number(e.dataset.pitch) <= u.hi).map(e => { const b = e.getBoundingClientRect(); return [Number(e.dataset.pitch), b.top - top0, b.height]; }); // (measured: a drum grid stretches, and a folded one leaves keys out)
      const top = Math.min(...rows.map(b => b[1])), foot = Math.max(...rows.map(b => b[1] + b[2])); el._rows = new Map(rows.map(([n, a, d]) => [n, [a - top, d]])); cvs.hidden = !rows.length;
      Object.assign(cvs.style, { left: sp.key_w + u.s * sp.step_w + 'px', top: top + 'px', width: Math.min(u.len, sp.steps - u.s) * sp.step_w + 'px', height: foot - top + 'px', pointerEvents: sp.on ? 'auto' : 'none' });
      if (!cvs.busy()) cvs.draw();
    };
    watch(el, el._tell);
  },
  update(el) { if (el._tell) el._tell(); },
  drop(el) { clearInterval(el._watch); el._tell = null; },
});

/** what of a life a command is given: the settings it has a word for (no cells is the picture its seed makes) */
const given = by => Object.fromEntries(Object.keys(root.S88SubLife.DEFAULTS).concat('cells').filter(f => by[f] != null).map(f => [f, by[f]]));
/** the strip's actions. host: {song, ed (the editor's state), command(id, args, how), say(text), render, hear(track, key)} */
function act(a, host) {
  const { ed, command } = host, s = host.song, t = ed.track, p = ed.pat, k = Number(a.k ?? a.sub_idx ?? ed.sel_sub ?? 0), q = p >= 0 && s.tracks[t] ? s.tracks[t].patterns[p] : null, u = q && (q.subs || [])[k];
  if (a.do === 'ne_life_hear') return host.hear(t, a.n);
  if (!u) return;
  if (a.do === 'ne_sub_type') { ed.sel = []; ed.life_gen = 0; command('sub.type', { k, type: a.type }, { label: 'SUB ' + a.type }); if (a.type === 'LINKS' && ed.tool !== 'lines') { root.S88SubLines.act({ do: 'ne_lines_mode' }, { ...host, song: song() }); return; } if (ed.tool === 'lines' || ed.tool === 'sub') ed.tool = 'draw'; }
  else if (a.do === 'ne_life') { if ('cells' in a.by || a.by.rule) ed.life_gen = 0; command('sub.life', { k, ...given(a.by) }, { label: a.label || 'LIFE' }); }
  else if (a.do === 'ne_life_gen') ed.life_gen = Math.max(0, a.gen);
  else if (a.do === 'ne_life_lab') { const life = root.S88LifeLab && root.S88LifeLab.current(); if (life) { ed.life_gen = 0; command('sub.life', { k, ...given(life) }, { label: 'FROM LIFELAB' }); } }
  else if (a.do === 'ne_life_keep') { ed.life_gen = 0; ed.sel_sub = Math.max(0, k - 1); command('sub.dissolve', { k, g: a.g }, { label: 'KEEP THE NOTES' }); }
  host.render();
}
root.S88LifeKit = { rules, first, grows, notes, board, paint, cellsOf, begun, act };
})(typeof window !== 'undefined' ? window : globalThis);
