// THE RACKS' PANELS IN RENDERED PARTS (docs/RACKS.md, docs/HIG.md 16): each family of racks as an instrument of its own, of
// one kit (ui/kit/parts.js) and one lettering (ui/kit/lettering.js). Where a part goes is ui/os/core/rack-case.js's layout();
// what a module's caps, sections, signs and lamps are is ui/kit/rack-faces.js's; the colours are the look the rack wears. Here:
// which parts a family is built of, and the drawing. (The Matrix Cabinet, packed by its own rule, is ui/kit/rack-panel.js.)
//
//   D.kin(module)            'cabinet', 'west', 'hundred' (its nine are ui/kit/hundred-panel.js's), 'east' or 'euro': the family a module is of
//   D.html(m, L, o)          its panel: L its layout; o {look, at (its place, for the brushing and the screws), sel, stripe,
//                            reading(value, dial), jack(j): a jack's button, lamps: its lamps (rack-faces.js)}
//   D.jackIn(m, j)           what a jack's button holds: the jack itself, of its family's kind, in the colour of what it carries
//   D.plugs(host, cables)    a plug in every jack a cable ends at: [[button, colour]]
//   D.box(look)              the case the panels stand in: {cls, style}
(function (root) {
'use strict';
const PT = () => root.S88Parts, F = () => root.S88RackFaces, HW = () => root.S88HwControls, T = () => root.S88Type;
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BLACK = '#17181b', NICKEL = '#b9bcc2', BODY = 37, NAME = 5.2, TINY = 4.1, HEAD = 30;

// ======================================================================= the families
// A cap of rack-faces is another knob in another family. [model, colour]; no colour: the cap's own
const KNOBS = {
  cabinet: { all: ['tall', 'skirt'], bar: ['selector', BLACK] },
  east: { all: ['lobes', 'cap'], bar: ['selector', BLACK] },
  west: { all: ['dial', ''], mini: ['ring', '#1f62c4'], black: ['dial', BLACK], bar: ['selector', BLACK], red: ['knurl', ''], pale: ['knurl', ''], navy: ['knurl', ''], skirt: ['tall', BLACK] },
  hundred: { all: ['dome', BLACK], navy: ['dome', '#2d567f'], red: ['dome', '#8c2a22'], yellow: ['dome', '#b8862f'], bar: ['selector', BLACK] },
  switchback: { all: ['lobes', 'skirt'], bar: ['selector', BLACK] },
  euro: { all: ['knurl', ''], skirt: ['tall', BLACK], dial: ['dial', ''], mini: ['ring', '#1f62c4'], black: ['lobes', BLACK], pale: ['ribs', ''], bar: ['selector', BLACK] },
};
const KIN = {
  cabinet: { jack: 'quarter', sw: '', line: '' }, east: { jack: 'quarter', sw: '', line: '' },
  west: { jack: 'banana', sw: 'bat', line: '' }, hundred: { jack: 'banana', sw: 'bat', line: '' }, switchback: { jack: 'banana', sw: 'bat', line: '' }, euro: { jack: 'small', sw: 'bat', line: '' },
};
const kin = m => (m.euro != null ? 'euro' : F().styleOf(m)), CASES = { cabinet: 'wood', west: 'wood', hundred: 'wood', switchback: 'wood', east: 'cloth', euro: 'wood' };
// each family's lettering (ui/kit/lettering.js); a case's modules come from many makers, so theirs goes by the drawer's group they are in
const LETTERS = { cabinet: 'geo', west: 'low', hundred: 'lean', switchback: 'slab', east: 'square', euro: 'din' }, MAKERS = { FILTER: 'square', SEQUENCE: 'square', RANDOM: 'low', MODEL: 'slab', YOURS: 'slab', SHAPE: 'geo' };
const letters = m => (m.euro != null && MAKERS[m.euro]) || LETTERS[kin(m)];
const dark = c => PT().light(c) < 0.2;
/** a knob's model and its colour */
function knobOf(m, name, look) {
  const k = KNOBS[kin(m)], cap = F().capOf(m, name), [model, colour] = k[cap.key] || k.all;
  return [model, colour === 'skirt' || colour === 'cap' ? look[colour] || BLACK : colour || (cap.top && cap.top !== F().COLOURS.silver ? cap.top : cap.body)];
}
/** the colour of a slider's cap, or a switch's */
const capOf = (m, name, look) => { const own = kin(m), c = own === 'east' || own === 'switchback' ? look.cap : F().tint(m, name), night = dark(look.plate); return own !== 'cabinet' ? c : night && c === F().COLOURS.black ? '#8f949b' : !night && c === F().COLOURS.white ? BLACK : c; };

// ======================================================================= the lettering
const SETS = [[NAME, 0.26, 1], [NAME, 0.2, 0.96], [4.7, 0.18, 0.94], [4.3, 0.16, 0.92], [4, 0.14, 0.88], [3.7, 0.1, 0.82], [3.4, 0.1, 0.76]];
let least = 0; // (a panel's names are all of one size, the largest that most of them fit in)
const wide = (t, [size, track, w]) => T().draw(t, { size, track, wide: w }).w, fit = (t, w, sets = SETS) => sets.find((s, i) => (sets !== SETS || i >= least) && wide(t, s) <= w) || sets[sets.length - 1];
/** a word printed at X, Y, no wider than W */
const word = (t, x, y, w, o = {}) => { const [size, track, wd] = fit(t, w, o.sets); return PT().print(t, { x, y, size, track, wide: wd, anchor: o.anchor || 'middle', turn: o.turn }); };
/** a name in one line or, where that is larger, two: [[line, y], ...] and how it is set */
function lines(name, w, high, sizes) {
  const cuts = [[name]], s = name.split(' '); for (let i = 1; i < s.length; ++i) cuts.push([s.slice(0, i).join(' '), s.slice(i).join(' ')]);
  let best = null; for (const c of cuts) for (const set of sizes) { if (c.length * set[0] * 1.45 - set[0] * 0.45 > high || c.some(t => wide(t, set) > w)) continue; if (!best || set[0] > best.set[0] * (c.length > best.list.length ? 1.12 : 1)) best = { list: c, set }; break; }
  if (best) return best; let set = [4.6, 0.12, 0.88]; while (set[0] > 3 && wide(name, set) > w) set = [set[0] - 0.2, 0.1, 0.84]; return { list: [name], set };
}
const TITLE = [[7, 0.3, 1], [6.4, 0.24, 1], [5.8, 0.2, 1], [5.2, 0.18, 0.96]], FAR = [15, 13.5, 12, 11, 10, 9, 8, 7, 6].map(s => [s, 0.16, 0.92]);
const titled = (name, w, mid, high, sizes, cls = '') => { const heavy = T().FACES[T().now()].name / 7, T0 = q0 => Math.max(0.7, q0 * heavy), q = lines(name, w, high, sizes), [size, track, wd] = q.set, step = size * 1.45, pen = f(Math.min(2.6, T0(size))); return q.list.map((t, i) => `<path${cls} data-t="${esc(t)}" d="${PT().say(t, { x: w / 2 + 3, y: mid + size / 2 + (i - (q.list.length - 1) / 2) * step, size, track, wide: wd, anchor: 'middle', pen })}" style="--w:${pen}px"/>`).join(''); };

// ======================================================================= the controls
/** a knob's radius in its room, and the numbers round it: as they are drawn */
function knobIn(m, p, w, h, bare) {
  if (p.dial.kind === 'choice') return bare ? Math.min(13, (w - 13) / 2, (h - 13) / 2) : Math.min(p.r || 13, (h - 32) / 2);
  return bare ? Math.min(15, (w - 13) / 2, (h - 13) / 2) : p.r || 15;
}
/** what a control covers of the panel, told to the lamps' places: its own shape, its scale and its name. X its middle, Y its top */
function covers(P, m, p, x, y, w, h, bare) {
  const kind = p.dial.kind, name = !bare && p.name ? wide(p.name, fit(p.name, w - 2)) / 2 + 1 : 0;
  if (kind === 'switch') { P.near('k:' + p.name, x, y + (!bare && h > 50 ? PT().middle(17, h) : h / 2 - (bare ? 0 : 5)), w / 2 - 1); P.rect(x - w / 2, y, x + w / 2, y + h); if (name) P.rect(x - name, y + h / 2, x + name, y + h); return; }
  if (kind === 'slider') { const open = !bare && w > 48; P.rect(x - 11, y, x + (open ? 25 : 11), y + h); if (name) P.rect(x - name, y + h - 9, x + name, y + h); return; }
  const r = knobIn(m, p, w, h, bare), cy = y + (bare ? h / 2 : PT().middle(r, h)), low = y + PT().under(r, h); P.near('k:' + p.name, x, cy, r + 6);
  if (kind === 'choice' && (!bare || h > 46)) P.rect(x - 14, cy - r - 14, x + 14, cy - r - 6);
  P.disc(x, cy, r + (p.size === 'lg' ? 18 : 7)); if (name) P.rect(x - Math.max(name, r * 0.75 + 12), low - 10, x + Math.max(name, r * 0.75 + 12), low + 1);
}
/** a control in its room, W by H; BARE in a table, where its row and column name it */
function control(m, p, w, h, o, bare) {
  const k = p.knob, d = p.dial, look = o.look, name = m.name + ' ' + k.name, own = kin(m), attrs = { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale }, set = fit(p.name, w - 2);
  if (d.kind === 'switch') { const on = k.value >= 0.5, r = 17; return HW().renderToggleHtml({ part: true, model: KIN[own].sw, on, bare, label: p.name, name, tip: name + ': ' + (on ? 'on' : 'off'), cap: capOf(m, k.name, look), w, h, k: bare ? Math.min(1, h / 32) : 1, cls: 'rk-sw', set, attrs, ...(!bare && h > 50 ? { y: PT().middle(r, h), low: PT().under(r, h) } : {}) }); }
  const v = k.value * d.scale, q = { part: true, size: p.size || 'sm', label: bare ? '' : p.name, name, min: d.min, max: d.max, step: d.step, value: v, def: v, unit: d.unit, curve: d.curve, stepped: !!d.names, valueText: o.reading(v, d), attrs, w, h, set, bare, line: look.line || (dark(look.plate) ? '#ffb800' : '') };
  if (d.kind === 'slider') return HW().renderSliderHtml({ ...q, cap: capOf(m, k.name, look) });
  if (d.kind === 'choice') return HW().renderKnobHtml({ ...q, model: 'selector', cap: BLACK, now: !bare || h > 46, r: knobIn(m, p, w, h, bare) });
  const big = p.size === 'lg', r = knobIn(m, p, w, h, bare), [model, cap] = knobOf(m, k.name, look);
  const at = u => F().short(HW().valueAt(u, d.min, d.max, d.curve), d.unit), ends = [[0, at(0)], [1, at(1)]], nums = d.names || bare ? null : big ? [0, 1, 2, 3, 4, 5, 6].map(i => [i / 6, at(i / 6)]) : ends.every(e => e[1].length < 5) && w / 2 > 0.72 * (r + 9.4) + 9 && wide(p.name, set) / 2 < 0.7 * (r + 9.4) - 1 ? ends : null;
  return HW().renderKnobHtml({ ...q, model, cap, r, nums });
}
function jackIn(m, j) {
  const own = KIN[kin(m)], what = F().carries(m, j), colour = F().jack(m, j), plain = colour === F().COLOURS.nickel, kind = j.kind === 'j' ? 'joint' : own.jack === 'banana' && plain ? (own === KIN.hundred ? 'hex' : 'small') : own.jack, x = PT().jack(kind, colour);
  return `<i class="${x.cls} is-${what}"${x.style ? ` style="${x.style}"` : ''}></i>`;
}
function plugs(host, list) {
  const on = new Set(list.map(([b]) => b.querySelector('.pt-jack')));
  for (const i of host.querySelectorAll('.pt-jack.has-plug')) if (!on.has(i)) PT().plug(i, '');
  for (const [b, colour] of list) { const i = b.querySelector('.pt-jack'); if (i) PT().plug(i, i.classList.contains('is-banana') ? 'stack' : 'round', colour); }
}

// ======================================================================= a panel
const html = (m, L, o) => (L.items ? root.S88HundredPanel.html(m, L, o) : T().use(letters(m), () => panel(m, L, o)));
function panel(m, L, o) {
  const own = kin(m), look = o.look, W = L.w, H = L.h, at = o.at || 0, face = F(), ink = [], fine = [], back = [], out = [], px = f;
  least = 0; const need = L.cells.map(c => SETS.indexOf(fit(c.part.name, c.w - (c.part.jack ? 5 : 2)))).sort((a, b) => a - b); least = Math.min(3, need[Math.floor(need.length * 0.85)] || 0);
  const line = (x0, y0, x1, y1) => fine.push(`M${f(x0)},${f(y0)}L${f(x1)},${f(y1)}`), ring = (x, y, r, c) => back.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" style="stroke:${c}"/>`);
  // (what is on it, for its lamps to stand clear of: ui/kit/lamp-places.js)
  const P = root.S88LampPlaces.panel({ w: W, top: 7, end: H - 3 });
  /** what is printed round a jack: its name, an output's on a patch of ink, and in a case a ring in the colour of what it carries */
  const jackInk = (j, x, y, w, name) => {
    P.near(j, x, y, 11); P.disc(x, y, 11.5); if (name) { const l = wide(name, fit(name, w - 5)) / 2 + 3; P.rect(x - l, y + 11, x + l, y + 21); }
    if (own === 'switchback') { const r = 10.2, k = j.dir === 'out' ? ' is-out' : ''; back.push(face.carries(m, j) === 'pulse' ? `<path class="rkp-hole${k}" d="M${f(x - r)},${f(y - r)}h${2 * r}v${2 * r}h${-2 * r}Z"/>` : `<path class="rkp-hole${k}" d="M${f(x - r - 0.6)},${f(y)}a${r + 0.6},${r + 0.6} 0 1 0 ${2 * r + 1.2},0a${r + 0.6},${r + 0.6} 0 1 0 ${-2 * r - 1.2},0Z"/>`); }
    const c = face.jack(m, j); if (own === 'euro' && c !== face.COLOURS.nickel && j.kind !== 'j') ring(x, y, 8.8, c);
    if (name == null) { if (j.dir === 'out' && own !== 'switchback') ring(x, y, own === 'euro' ? 10.4 : 11.2, 'var(--ink)'); return; }
    const set = fit(name, w - 5), len = wide(name, set), p = word(name, x, y + 18.6, w - 5); if (j.dir === 'in') { ink.push(p); return; }
    back.push(`<rect x="${f(x - len / 2 - 2.6)}" y="${f(y + 11.2)}" width="${f(len + 5.2)}" height="9.4"/>`); out.push(p);
  };
  // ---- the tables
  const all = o.lamps || [], held = new Set(), inCol = name => { const l = all.find(q => q.of === name); if (l) held.add(l); return l ? root.S88RackLamps.html([l]) : ''; };
  const tables = L.tables.map(t => {
    const x0 = t.x + t.gutter; let s = `<div class="rk-table" style="left:${px(t.x)}px;width:${px(t.w)}px"><div class="rk-cols" style="top:${px(t.y)}px">`;
    t.cols.forEach((c, i) => { const x = x0 + t.cw * (i + 0.5); ink.push(word(String(c), x, BODY + t.y + 6.6, t.cw, { sets: [[5, 0.2, 1]] })); const wc = wide(String(c), [5, 0.2, 1]) / 2 + 1; P.near('STAGE ' + c, x, BODY + t.y + 4, wc + 1); P.rect(x - wc, BODY + t.y, x + wc, BODY + t.y + 8); s += `<b class="rkf-col" style="left:${px(t.gutter + t.cw * i)}px;width:${t.cw}px"><u>${esc(c)}</u>${t.staged ? inCol('STAGE ' + c) : ''}</b>`; if (t.staged) P.rect(x - 6, BODY + t.y, x + 6, BODY + t.y + 24); });
    s += '</div>';
    for (const r of t.rows) {
      const y = BODY + r.y, d = r.kind === 'slider' && r.cells.find(Boolean).dial;
      if (t.gutter) { P.rect(t.x, y, x0, y + r.h); ink.push(word(r.label, t.x + 1, y + r.h / 2 + 2.6, t.gutter - 3, { anchor: 'start' })); if (d && t.gutter > 11) for (const [v, dy] of [[d.max, 10], [d.min, r.h - 5.6]]) ink.push(PT().print(face.short(v, d.unit), { x: x0 - 1, y: y + dy, size: TINY, track: 0.12, anchor: 'end' })); }
      s += `<div class="rk-row is-${r.kind}" style="top:${px(r.y)}px;height:${px(r.h)}px">${r.cells.map((p, i) => { if (!p) return ''; const mid = x0 + t.cw * (i + 0.5); if (p.jack) jackInk(p.jack, mid, y + r.h / 2, t.cw); else covers(P, m, p, mid, y, t.cw, r.h, true); return `<span style="left:${px(t.gutter + t.cw * i)}px;width:${t.cw}px">${p.jack ? o.jack(p.jack, '') : control(m, p, t.cw, r.h, o, true)}</span>`; }).join('')}</div>`;
    }
    return s + '</div>';
  }).join('');
  // ---- the rest
  const cells = L.cells.map(c => {
    const p = c.part, x = c.x + c.w / 2, y = BODY + c.y; if (p.jack) { jackInk(p.jack, x, y + 10.5, c.w, p.name); const s = face.signOf(m, p.name); if (s && c.w > 38) P.rect(x + 11, y + 4, x + 25, y + 16); if (s && c.w > 38) ink.push(`<path d="${s}" transform="translate(${f(x + 11.5)} ${f(y + 6)}) scale(0.86)"/>`); }
    else if (c.kind === 'slider' && !p.dial.names && own !== 'euro') if (c.w > 48) for (const [v, dy] of [[p.dial.max, 8.5], [p.dial.min, c.h - 14]]) ink.push(PT().print(face.short(v, p.dial.unit), { x: x + 12.4, y: y + dy, size: TINY, track: 0.12 }));
    if (!p.jack) covers(P, m, p, x, y, c.w, c.h, false);
    return `<div class="rk-cell is-${c.kind}${p.size && p.size !== 'sm' ? ' is-' + p.size : ''}" style="left:${px(c.x)}px;top:${px(c.y)}px;width:${c.w}px;height:${c.h}px">${p.jack ? o.jack(p.jack, p.name) : control(m, p, c.w, c.h - (c.kind === 'slider' ? 2 : 0), o)}</div>`;
  }).join('');
  // ---- the sections: a word with a line either side of it, or a line
  for (const k of L.marks) {
    const y = BODY + k.y; if (!k.title) { line(k.x, y, k.x + k.w, y); P.rect(k.x, y - 0.5, k.x + k.w, y + 0.5); continue; }
    const set = [4.9, 0.3, 1], room = k.w - (k.sign ? 18 : 0), s = wide(k.title, set) <= room ? set : fit(k.title, room), w = wide(k.title, s), x = k.x + k.w / 2 - (k.sign ? 8 : 0), end = x + w / 2 + (k.sign ? 19 : 0);
    ink.push(PT().print(k.title, { x, y: y + 7.6, size: s[0], track: s[1], wide: s[2], anchor: 'middle' })); if (k.sign) ink.push(`<path d="${face.SIGNS[k.sign]}" transform="translate(${f(x + w / 2 + 4)} ${f(y + 1.4)}) scale(0.86)"/>`);
    P.rect(k.x, y + 0.5, k.x + k.w, y + 9);
    if (x - w / 2 - 4 - k.x > 4) line(k.x + 1, y + 5.2, x - w / 2 - 4, y + 5.2); if (k.x + k.w - end - 4 > 4) line(end + 4, y + 5.2, k.x + k.w - 1, y + 5.2);
  }
  for (const x of L.posts) { line(x, HEAD + 5, x, H - 8); P.rect(x - 0.5, HEAD + 5, x + 0.5, H - 8); }
  // ---- its name, small and, from far off, as large as its room
  if (m.name) { ink.push(titled(m.name, W - 6, 18.6, 19, TITLE, ' class="rkp-name"'), titled(m.name, W - 6, 16.4, 28, FAR, ' class="rkp-far"')); if (!o.stripe) line(5, HEAD, W - 5, HEAD); }
  const rail = own === 'euro', x0 = rail ? 7.275 : 7.5, y0 = rail ? 8.5 : 6, y1 = H - y0, /* (a small module's are in its rail's threads: rack-case.css) */ screws = (W < 40 ? [[rail ? x0 : W / 2, y0], [rail ? W - x0 : W / 2, y1]] : [[x0, y0], [W - x0, y0], [x0, y1], [W - x0, y1]]).map(([x, y], i) => PT().screw(x, y, at * 3 + i * 5, 0.72)).join('');
  // ---- its lamps, last, where there is room: beside the jacks they are of, or at the head
  P.rect(0, HEAD - 1, W, HEAD + (o.stripe ? 3 : 1)); if (m.name) { const t = lines(m.name, W - 6, 19, TITLE), half = Math.max(...t.list.map(q => wide(q, t.set))) / 2 + 2; P.rect(W / 2 - half, t.list.length > 1 ? 8 : 13, W / 2 + half, t.list.length > 1 ? 29 : 24); }
  for (const [x, y] of W < 40 ? [[rail ? x0 : W / 2, y0], [rail ? W - x0 : W / 2, y1]] : [[x0, y0], [W - x0, y0], [x0, y1], [W - x0, y1]]) P.disc(x, y, 5);
  const put = P.put(all.filter(l => !held.has(l)), l => l.by || (l.kind === 'stage' ? l.of : 'k:' + l.of), [[W - 11, 20.5], [11, 20.5]]), lit = root.S88LampPlaces.html(put);
  const finish = look.metal || 'satin';
  return `<section class="rk-mod is-${own} ${PT().metal(finish)}${dark(look.plate) ? ' is-dark' : ''}${o.sel ? ' is-sel' : ''}" data-rk-module="${esc(m.name)}" data-face="${letters(m)}" style="width:${W}px;${PT().plate(look.plate, at, finish)}--ink:${look.ink};--pt-pen:${T().pen(letters(m))}px;--paper:${look.plate};${o.stripe ? `--stripe:${o.stripe};` : ''}">${o.stripe ? '<b class="rkp-stripe"></b>' : ''}${screws}`
    + `<svg class="pt-ink rkp-ink" aria-hidden="true">${own === 'switchback' ? root.S88SwitchbackArt.html(m, L, look) : ''}<g class="rkp-back">${back.join('')}</g>${ink.join('')}<path class="rkp-fine" d="${fine.join('')}"/><g class="rkp-out">${out.join('')}</g></svg>`
    + `<button type="button" class="rk-title" data-rk-title="${esc(m.name)}" title="${esc(m.name)}. Click to pick it; drag it to another place.">${esc(m.name)}</button>${o.lab ? `<button type="button" class="rk-lab" data-rk-lab="${esc(m.name)}">${esc(o.lab)}</button>` : ''}<div class="rk-body">${tables}${cells}</div>${lit}</section>`;
}
const near = (a, b) => { const c = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [x, y] = [c(a), c(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 80; };
/** the cords, by what they carry; and those a plate would hide, which are given a dark edge */
const CORDS = { audio: '#d8382c', cv: '#eeae22', pulse: '#3b82f0', joint: '#b07a45' };
const hides = look => (/^#[0-9a-f]{6}$/i.test(look.plate || '') ? Object.keys(CORDS).filter(k => near(look.plate, CORDS[k])).map(k => ' hides-' + k).join('') : '');
/** the case: wood, or cloth, in the look's own colour */
function box(own, look, soft) { const of = soft ? 'cloth' : CASES[own]; PT().metal(of); if (own === 'euro') PT().metal('rail'); return { cls: `is-cased is-${of}${hides(look)}`, style: `--case:${soft ? `color-mix(in srgb, ${look.case || '#5a3822'} 58%, #17120f)` : look.case || '#5a3822'};` }; }
root.S88RackDress = { CORDS, kin, html, jackIn, plugs, box, dark, knobOf, capOf, letters };
})(typeof window !== 'undefined' ? window : globalThis);
