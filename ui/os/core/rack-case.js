// STELLATE 88 core: A EURORACK CASE (docs/EURORACK.md). A rack that has one (g.case) is rows of so many HP, a depth, and a
// supply; its modules stand in it at an HP of a row. How wide a module is follows from its panel, and its panel from its
// declaration: the knobs, switches and jacks its SPL function names, laid out here. The same layout draws the panels of
// every cabinet (ui/rack-studio.js). A module of your own is kept in the song with the rack it is in.
//   g.case  { rows, hp, depth, plus, minus, five, mods: { "OSC": { row, x, depth, plus, minus, five, group, plate } }, own: { "MY FOLDER": spl } }
//   depth in mm; plus, minus and five the current in mA from +12 V, -12 V and +5 V, of each row's supply and each module
// Its commands (design.case, design.place, design.own, design.dial) are run by os/core/racks.js and by DESIGN.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
/** @param {object} o @returns {S88RacksTypedApi} */ const racksOf = o => Reflect.get(o, 'S88Racks');
const R = () => racksOf(root);
/** @returns {S88WholesTypedApi | undefined} */ const W = () => Reflect.get(root, 'S88Wholes');
/** @returns {S88RackFxTypedApi} */ const FX = () => Reflect.get(root, 'S88RackFx');
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

/** @typedef {{ title: string, sign?: string | undefined, list: RackCasePart[] }} CaseBox */
/** @typedef {{ box: number, first: boolean, list: RackCasePart[], wide: number, low: number, top: number, jack: boolean, slide: boolean, n: number, h: number, most: number }} ColRow */
/** @typedef {{ rows: ColRow[], spare: number, least: number }} ColPlan */
/** @typedef {{ label: string, at: Map<string, RackCasePart> }} PartGroup */
/** @typedef {{ take: PartGroup[], cols: string[], each: number, fold: number, gutter: number, cw: number, w: number, least: number, low: (g: PartGroup) => number, most: (g: PartGroup) => number }} BankPlan */
/** @typedef {{ banks: BankPlan[], w: number, under: { c: ColPlan, w: number, box: CaseBox[] } | null, beside: { w: number, c: ColPlan, score: number, box: CaseBox[] } | null }} WayPlan */

// ======================================================================= the panel: where each part goes
// A module with three or more of a kind numbered alike (a sequencer's stages, a bank's bands, a quad's four channels) has
// them in a table, a column each. The rest is a grid of knobs over the module's jacks. All panels are one height, 3U: 368
// px for 128.5 mm, so an HP is 14.55 px.
const H = 368, HEAD = 26, PAD = 7, BODY = H - HEAD - PAD * 2, HP = 14.55;
const TITLE = 15;

// How large a part may be, from the least that can be read and turned to the largest that is of use: [wide, high at least, high at most]
/** @type {Record<string, [number, number, number]>} */
const ROOM = { lg: [86, 78, 100], md: [54, 60, 74], knob: [41, 50, 68], choice: [41, 58, 68], switch: [36, 42, 54], slider: [35, 76, 150], jack: [32, 32, 40], lit: [46, 32, 40] }; // (lit: a jack with a lamp beside it)
/** @type {[number, number, number]} */ const DEF_ROOM = [41, 50, 68];
const roomFor = (/** @type {string} */ k) => ROOM[k] || DEF_ROOM;
/** @type {Record<string, number>} */
const RADIUS = { lg: 34, md: 25, sm: 21 }, RINGS = 22; // (a knob's ticks above it and its name below)
const NARROW = 44, POST = 6, BANK = 13; // (the least a panel is wide; between two columns; over a table's columns)
const sized = (/** @type {RackCasePart} */ p) => (p.jack ? (p.lit ? 'lit' : 'jack') : p.kind === 'knob' && p.size && p.size !== 'sm' ? p.size : p.kind);
/** the least room a part and the name under it want */
const roomOf = (/** @type {RackCasePart} */ p) => Math.max(roomFor(sized(p))[0], Math.min(62, String(p.name).length * 4.3 + (p.jack ? 7 : 3)), p.jack && p.jack.dir === 'out' && /SAW|SINE|TRI|PULSE|SQUARE|WHITE|PINK|NOISE/.test(p.name) ? 47 : 0); // (47: a jack with a picture of its wave beside it)
/** a knob's radius in a cell W by H */
const radius = (/** @type {RackCasePart} */ p, /** @type {number} */ w, /** @type {number} */ h) => Math.max(10, Math.min(RADIUS[p.kind === 'choice' ? 'sm' : (p.size || 'sm')] || 21, (w - (p.size === 'lg' ? 36 : 13)) / 2, (h - RINGS) / 2));

/** one column of a panel: its BOXES ([{title, sign, list}]) under one another, W wide, HIGH high. The parts stand in rows, a sort at a time, the
 * main knobs first and the jacks last. Each sort is broken into as many rows as make its knobs largest; what height is over goes to the
 * sliders, then to every row, then between them. null when they do not fit
 * @param {CaseBox[]} boxes @param {number} w @param {number} high @returns {ColPlan | null} */
function column(boxes, w, high) {
  /** @type {ColRow[]} */ const rows = []; let fixed = 0;
  boxes.forEach((b, i) => {
    fixed += b.title ? TITLE : i ? 5 : 0;
    const of = (/** @type {(p: RackCasePart) => boolean} */ f) => b.list.filter(f);
    const sorts = [of(p => sized(p) === 'lg'), of(p => sized(p) === 'md'), of(p => ['knob', 'choice', 'switch'].includes(sized(p))), of(p => p.kind === 'slider'), of(p => !!p.jack && p.jack.dir === 'in').concat(of(p => !!p.jack && p.jack.dir === 'out'))].filter(l => l.length);
    sorts.forEach((list, k) => {
      const first = list[0]; if (!first) return;
      const all = list.map(p => roomFor(sized(p))), wide = Math.max(...list.map(roomOf));
      const low = Math.max(...all.map(q => q[1])), top = Math.max(...all.map(q => q[2]));
      rows.push({ box: i, first: !k, list, wide, low, top, jack: !!first.jack, slide: first.kind === 'slider', n: Math.ceil(list.length / Math.max(1, Math.floor(w / wide))), h: low, most: top });
    });
  });
  if (rows.some(r => r.wide > w + 0.5)) return null;
  const sum = () => fixed + rows.reduce((s, r) => s + r.n * r.low, 0);
  const across = (/** @type {ColRow} */ r, n = r.n) => w / Math.ceil(r.list.length / n);
  const turn = (/** @type {ColRow} */ r, n = r.n) => Math.min(...r.list.map(p => (p.kind === 'switch' ? 99 : radius(p, across(r, n), 999))));
  if (sum() > high) return null;
  for (let more = true; more;) {
    more = false; /** @type {{ r: ColRow, n: number, g: number } | null} */ let best = null; // (knobs that would be larger with fewer beside them)
    for (const r of rows) if (!r.jack && !r.slide && r.n < r.list.length) {
      let n = r.n + 1; while (n < r.list.length && Math.ceil(r.list.length / n) === Math.ceil(r.list.length / r.n)) ++n;
      const gain = turn(r, n) - turn(r), cost = (n - r.n) * r.low;
      if (gain > 1 && turn(r) < 17 && sum() + cost + 8 * n <= high && (!best || gain / cost > best.g)) best = { r, n, g: gain / cost };
    }
    if (best) { best.r.n = best.n; more = true; }
  }
  for (const r of rows) { const t = turn(r); r.h = r.low; r.most = r.jack ? r.top : r.slide ? r.top : Math.max(r.low, Math.min(r.top, t < 99 ? 2 * t + RINGS + 5 : r.top)); }
  const total = () => fixed + rows.reduce((s, r) => s + r.n * r.h, 0);
  const grow = (/** @type {ColRow[]} */ of) => { for (let i = 0; i < 40; ++i) { const open = of.filter(r => r.h < r.most - 0.1), spare = high - total(); if (!open.length || spare < 0.5) return; const by = spare / open.reduce((s, r) => s + r.n, 0); for (const r of open) r.h = Math.min(r.most, r.h + by); } };
  grow(rows.filter(r => !r.jack && !r.slide)); grow(rows.filter(r => r.slide)); grow(rows.filter(r => r.jack));
  return { rows, spare: Math.max(0, high - total()), least: sum() };
}
/** what a column was found to be, put at X, Y: its cells, and the lines between @param {ColPlan} c @param {CaseBox[]} boxes @param {number} x @param {number} y @param {number} w @param {RackCaseCell[]} cells @param {RackCaseMark[]} marks */
function setOut(c, boxes, x, y, w, cells, marks) {
  const joints = c.rows.reduce((s, r) => s + r.n, 0), gap = c.rows.length > 1 || joints > 1 ? Math.min(joints > 5 ? 99 : 16, c.spare / joints) : 0;
  let rest = c.spare - gap * joints, at = y + gap / 2;
  c.rows.forEach(r => {
    const b = boxes[r.box]; if (!b) return;
    const foot = r.jack && rest > 0 && r === c.rows[c.rows.length - 1];
    if (foot && r.first && b.title) { at += rest; rest = 0; } // (its title goes down with them)
    if (r.first && b.title) { marks.push({ x, y: at - gap / 2, w, title: b.title, ...(b.sign !== undefined ? { sign: b.sign } : {}), first: !r.box }); at += TITLE; }
    else if (r.first && r.box) { marks.push({ x, y: at - gap / 2 + 1, w }); at += 5; }
    if (foot && rest > 0) { if (rest > 24 && c.rows.length > 1 && boxes.length === 1) marks.push({ x, y: at + rest - gap / 2 - 2, w }); at += rest; rest = 0; } // (jacks with much room over them stand at the foot, as they do on the real ones)
    const left = r.list.slice();
    for (let i = 0; i < r.n; ++i) {
      const row = left.splice(0, Math.ceil(left.length / (r.n - i))), cw = w / row.length, most = r.wide >= roomFor('lg')[0] ? 150 : 96, use = Math.min(cw, most);
      row.forEach((p, k) => {
        const low = p.jack ? Math.min(34, r.h) : r.h;
        /** @type {RackCaseCell} */ const cell = { x: x + cw * (k + 0.5) - use / 2, y: Math.round(at + (r.h - low) / 2), w: use, h: low, kind: p.kind, part: p };
        if (p.kind === 'knob' || p.kind === 'choice') p.r = radius(p, use, low);
        cells.push(cell);
      });
      at += r.h + gap;
    }
  });
}

/** a module's parts placed on its panel: { w, h, tables: [{x, y, gutter, cw, cols, rows: [{label, h, cells}]}], cells: [{x, y, w, h, kind, part}],
 * marks: [{x, y, w, title, sign}] the lines and words printed between them, posts: [x] the upright lines }. A part has its SIZE: "sm", "md" or "lg", and a
 * knob its radius R. FACE is what is known of the real panel (ui/kit/rack-faces.js): its sections, and whether its stages have lamps.
 * The panel is as narrow as its parts can stand and still be read, and they are then as large as it lets them be: a row of
 * sixteen stages stands as two of eight, what is not in the table under it, wherever that is narrower
 * @param {RackModuleExt} m a module of S88Racks.rackOf @param {(k: RackKnobExt) => RackDial} dialOf @param {{ cell?: number, pad?: number, face?: RackCaseFace, width?: number, size?: (p: RackKnobExt) => string }} [o] @returns {RackCaseLayout} */
function layout(m, dialOf, o = {}) {
  const EDGE = o.pad == null ? 4 : o.pad, face = o.face || {}, staged = !!(face.lamps && face.lamps.some(l => l[1] === 'stage')), top = staged ? 25 : BANK;
  /** @type {RackCaseMark[]} */ const marks = [];
  /** @type {number[]} */ const posts = [];
  /** @type {RackCaseCell[]} */ const cells = [];
  const FULL = o.cell ? BODY - 2 : BODY + 2;
  if (m.fx) m = FX().front(m);
  /** @type {RackCasePart[]} */
  const parts = [
    ...m.knobs.map(k => { const d = dialOf(k); return { kind: d.kind, name: k.name, knob: k, dial: d, size: d.kind === 'knob' && o.size ? o.size(k) : 'sm' }; }),
    ...m.jacks.map(j => ({ kind: 'jack', name: j.name, jack: j, lit: !!(face.lamps && face.lamps.some(l => l[0].test(j.name) && l[1] !== 'set')) })),
  ];
  /** @type {Map<string, PartGroup>} */ const groups = new Map();
  for (const p of parts) {
    const q = /^(.*?)\s*(\d+)$/.exec(p.name); if (!q) continue;
    const lbl = q[1] || '', num = q[2] || '', key = (p.jack ? p.jack.dir : 'k') + ':' + lbl;
    let grp = groups.get(key); if (!grp) { grp = { label: lbl, at: new Map() }; groups.set(key, grp); }
    grp.at.set(num, p);
  }
  const numbered = face.cols ? [] : [...groups.values()].filter(g => g.at.size >= 3), wide = Math.max(0, ...numbered.map(g => g.at.size));
  // (a pair of a quad's beside its fours, QUAD 2 and QUAD 4, belongs in the table too)
  const rows = numbered.concat(wide ? [...groups.values()].filter(g => g.at.size === 2 && wide === 4 && !!g.label && !numbered.includes(g)) : []);
  const ORDER = ['choice', 'knob', 'slider', 'switch', 'jack'];
  const one = (/** @type {PartGroup} */ g) => [...g.at.values()][0] || { kind: 'knob', name: '' };
  const rank = (/** @type {PartGroup} */ g) => { const p = one(g); return ORDER.indexOf(p.kind) * 2 + (p.jack && p.jack.dir === 'out' ? 1 : 0); };
  rows.sort((a, b) => rank(a) - rank(b) || (a.label.length === 1 && b.label.length === 1 ? a.label.localeCompare(b.label) : 0));
  const loose = parts.filter(p => !rows.some(g => [...g.at.values()].includes(p)));
  const word = Math.max(0, ...String(m.name).split(' ').map(t => t.length)) * 5.3 + 10, least = Math.max(NARROW, o.width || 0, word) - EDGE * 2;
  const need = (/** @type {RackCasePart[]} */ list) => Math.max(...list.map(roomOf));
  /** the width of a column of BOXES that is best: the narrowest they fit, or a little more where it makes their knobs much larger @param {CaseBox[]} boxes @param {number} from @param {number} high */
  const best = (boxes, from, high) => {
    /** @type {{ w: number, c: ColPlan, score: number } | null} */ let win = null;
    for (let w = from, stop = Infinity; w < Math.min(stop, 3000); w += 2) {
      const c = column(boxes, w, high); if (!c) continue; if (stop === Infinity) stop = w * 1.3 + 1;
      const knobs = boxes.flatMap(b => b.list).filter(p => p.kind === 'knob' || p.kind === 'choice');
      const r = c.rows.flatMap(q => q.list.filter(p => p.kind === 'knob' || p.kind === 'choice').map(p => Math.min(17, radius(p, w / Math.ceil(q.list.length / q.n), q.h))));
      const mean = knobs.length ? r.reduce((a, b) => a + b, 0) / r.length : 17, score = w * (1 + 0.9 * (17 - mean) / 17);
      if (!win || score < win.score - 0.01) win = { w, c, score };
    }
    return win;
  };

  // ---- the tables: each a bank of columns, and the banks under one another while there is room
  /** @param {PartGroup[]} take @param {number} fold @returns {BankPlan} */
  const bank = (take, fold) => {
    const cols = [...new Set(take.flatMap(g => [...g.at.keys()]))].sort((a, b) => +a - +b), each = Math.ceil(cols.length / fold);
    const knobs = take.some(g => ['knob', 'choice'].includes(one(g).kind)), gutter = take.every(g => !g.label) ? 0 : Math.max(...take.map(g => g.label.length)) * 4.6 + 6;
    const cw = knobs ? (each > 4 ? 36 : 40) : each > 8 ? 26 : 32;
    const low = (/** @type {PartGroup} */ g) => { const k = one(g).kind; return k === 'jack' ? (staged ? 25 : 27) : k === 'switch' ? 30 : k === 'slider' ? (each > 8 ? 50 : 60) : 38; };
    const most = (/** @type {PartGroup} */ g) => { const k = one(g).kind; return k === 'jack' ? 34 : k === 'switch' ? 38 : k === 'slider' ? 150 : cw + 10; };
    return { take, cols, each, fold, gutter, cw, w: gutter + cw * Math.min(each, cols.length), least: fold * (top + take.reduce((s, g) => s + low(g), 0)), low, most };
  };
  /** the banks of B put at X, down to HIGH: tables @param {BankPlan} b @param {number} x @param {number} high */
  const tabled = (b, x, high) => {
    /** @type {RackCaseTable[]} */ const out = [];
    const hs = b.take.map(g => b.low(g));
    const sum = () => b.fold * (top + hs.reduce((s, v) => s + v, 0));
    for (const slide of [false, true]) for (let i = 0; i < 30 && high - sum() > 0.5; ++i) {
      const open = b.take.map((_, k) => k).filter(k => { const tk = b.take[k], hk = hs[k]; return !!tk && hk != null && (one(tk).kind === 'slider') === slide && hk < b.most(tk) - 0.1; });
      if (!open.length) break;
      const by = (high - sum()) / b.fold / open.length;
      for (const k of open) { const tk = b.take[k], hk = hs[k]; if (tk && hk != null) hs[k] = Math.min(b.most(tk), hk + by); }
    }
    const over = Math.max(0, high - sum()), gap = Math.min(18, over / (b.fold * hs.length)); let y = 0;
    for (let f = 0; f < b.fold; ++f) {
      const names = b.cols.slice(f * b.each, (f + 1) * b.each);
      /** @type {RackCaseTable} */
      const t = { x, y, gutter: b.gutter, cw: b.cw, cols: names, rows: [], top, staged: staged && b.take.some(g => g.label === 'STAGE'), w: b.w, least: b.least };
      let ry = y + top;
      b.take.forEach((g, k) => { const hk = hs[k] ?? 0; ry += gap / 2; t.rows.push({ label: g.label, kind: one(g).kind, h: hk, y: ry, cells: names.map(c => g.at.get(c) || null) }); ry += hk + gap / 2; });
      y = ry; out.push(t);
    }
    return { out, end: y };
  };
  /** @type {RackCaseTable[]} */ const tables = []; let x = EDGE;
  if (rows.length) {
    /** every way of standing the rows in tables side by side, each folded or not: [bank, bank] @param {PartGroup[]} left */
    const stand = left => {
      /** @type {PartGroup[][]} */ const list = [];
      while (left.length) {
        /** @type {PartGroup[]} */ const take = [];
        for (const g of left) if (bank(take.concat(g), 1).least <= FULL) take.push(g);
        if (!take.length && left[0]) take.push(left[0]);
        left = left.filter(g => !take.includes(g));
        list.push(take);
      }
      return list;
    };
    const takes = stand(rows);
    /** @type {WayPlan[]} */ const ways = [];
    for (const fold of [1, 2, 3, 4]) {
      const banks = takes.map(t => { let b = bank(t, 1); for (let f = 2; f <= fold; ++f) { const c = bank(t, f); if (c.least <= FULL && c.each > 2 && c.w < b.w && (c.cols.length % f === 0 || c.cols.length > 8)) b = c; } return b; });
      const w = banks.reduce((s, b) => s + b.w + POST, -POST); // (narrower, and still on the panel)
      ways.push({ banks, w, under: null, beside: null });
      const last = banks[banks.length - 1];
      if (!loose.length || !last) continue;
      const room = FULL - last.least - 5, box = [{ title: '', list: loose }], from = Math.max(need(loose), 0);
      const inner = Math.max(last.w, least - (w - last.w)), under = room > 30 && inner >= from ? column(box, inner, room) : null; ways.pop();
      if (under) ways.push({ banks, w: w + inner - last.w, under: { c: under, w: inner, box }, beside: null });
      const side = best(box, from, FULL); if (side) ways.push({ banks, w: w + POST + side.w, under: null, beside: { ...side, box } });
    }
    const way = ways.sort((a, b) => Math.max(a.w, least) - Math.max(b.w, least) || (b.under ? 1 : 0) - (a.under ? 1 : 0))[0];
    if (way) {
      const span = Math.max(way.w, least); let extra = span - way.w;
      way.banks.forEach((b, i) => {
        const end = i === way.banks.length - 1;
        if (way.under && end) {
          const list = way.under.c.rows, want = way.under.c.least + Math.max(0, FULL - b.least - 5 - way.under.c.least) * (list.some(r => !r.jack) ? 0.5 : 0.25), high = FULL - want - 5, t = tabled(b, x, high), wd = way.under.w;
          tables.push(...t.out); marks.push({ x, y: t.end + 1, w: wd });
          const col = column(way.under.box, wd, FULL - t.end - 5);
          if (col) setOut(col, way.under.box, x, t.end + 5, wd, cells, marks);
          x += wd + POST;
        } else {
          const add = !way.beside && end ? extra : 0; if (add) { b.cw += add / b.each; b.w += add; }
          tables.push(...tabled(b, x, FULL).out); x += b.w + POST; if (!end || way.beside) posts.push(x - POST / 2);
        }
      });
      if (way.beside) { const wd = way.beside.w + extra; extra = 0; const col = column(way.beside.box, wd, FULL); if (col) setOut(col, way.beside.box, x, 0, wd, cells, marks); x += wd + POST; }
      x -= POST;
    }
  } else if (loose.length) {
    let left = loose.slice();
    /** @type {CaseBox[][]} */
    const sets = face.cols ? face.cols.map((secs, c) => secs.map(([title, re, sign], i) => {
      const mine = left.filter(p => (face.cols && c === face.cols.length - 1 && i === secs.length - 1) || re.test(p.name, p));
      left = left.filter(p => !mine.includes(p));
      return { title, ...(sign !== undefined ? { sign } : {}), list: mine };
    }).filter(b => b.list.length)).filter(b => b.length) : [[{ title: '', list: loose }]];
    /** @type {{ boxes: CaseBox[], w: number, c: ColPlan, score: number }[]} */ const cols = [];
    for (const boxes of sets) {
      const b = best(boxes, Math.max(...boxes.map(bx => Math.max(need(bx.list), Math.min(bx.title.length * 4.3, 62) + (bx.sign ? 18 : 2)))), FULL);
      if (b) cols.push({ boxes, ...b });
    }
    if (cols.length) {
      const all = cols.reduce((s, c) => s + c.w + POST, -POST), add = Math.max(0, least - all) / cols.length;
      for (const c of cols) { const wd = c.w + add; const col = column(c.boxes, wd, FULL); if (col) setOut(col, c.boxes, x, 0, wd, cells, marks); x += wd + POST; posts.push(x - POST / 2); }
      posts.pop(); x -= POST;
    }
  }
  return { w: Math.max(Math.round(x + EDGE), Math.round(least + EDGE * 2)), h: o.cell ? H : H + 4, tables, cells, marks, posts };
}
const EURO = { cell: 51, pad: 3.5, size: (/** @type {RackKnobExt} */ k) => (k.dial && k.dial.size) || 'sm' };
/** a module's panel in a case: the layout, as wide as a whole number of HP: { ..., hp } @param {RackModuleExt} m @param {(k: RackKnobExt) => RackDial} dialOf @returns {RackCasePanel} */
const panel = (m, dialOf) => { const has = m.face || m.knobs.length || m.jacks.length, own = m.fx ? { ...EURO, face: FX().face(m.fx) } : EURO, L = layout(m, dialOf, own), hp = Math.max(has ? 4 : 2, Math.ceil((L.w - 1) / HP)), w = hp * HP; return { ...(has ? layout(m, dialOf, { ...own, width: w }) : L), w, hp }; };

// ======================================================================= a knob's reach, as its module declares it
// UNIT: "%" (the number is 0 to 1), "st" (octaves shown in semitones), "Hz", "ms", "s", "oct", "x", "" as they are;
// "switch"; CURVE "lin" or "log" says it is in the module's own numbers, whatever the unit; or the names of its places, "SAW/PULSE/OFF". LOW and HIGH are what is shown. KIND "slider" stands it up.
// SIZE is "sm", "md" or "lg" and CAP one of CAPS (drawn by ui/kit/rack-faces.js): both may be said by themselves, over a dial that is there
const UNITS = ['%', 'st', 'Hz', 'ms', 's', 'oct', 'x', 'beat', 'N', 'g', 'm/s', 'kg/s', ''];
/** @param {RackDialSpec} d { unit, low, high, kind } @returns {Partial<RackDial>} */
const dial = d => {
  const u = d.unit || '', lo = +(d.low ?? 0), hi = +(d.high ?? 1);
  if (d.names) return { kind: 'choice', min: 0, max: d.names.length - 1, step: 1, names: d.names }; // (an effect's own words: os/core/rack-fx.js)
  if (d.curve) { const scale = u === '%' ? 100 : 1, sz = Math.max(Math.abs(lo), Math.abs(hi)); return { kind: 'knob', min: lo, max: hi, step: d.curve === 'log' ? Math.min(0.01, lo) : sz >= 40 ? 1 : 0.01, scale, curve: d.curve, unit: u, ...(d.tell ? { tell: d.tell } : {}) }; }
  if (u === 'switch') return { kind: 'switch', min: 0, max: 1, step: 1 };
  if (u.includes('/')) { const names = u.split('/'); return { kind: 'choice', min: 0, max: names.length - 1, step: 1, names }; }
  const kind = d.kind === 'slider' || (u === 'ms' && d.kind !== 'knob') ? 'slider' : 'knob', scale = u === '%' ? 100 : u === 'st' ? 12 : 1;
  const curve = (u === 'Hz' || u === 'ms' || u === 'x' || u === 's') && lo > 0 && hi / lo > 20 ? 'log' : 'lin';
  return { kind, min: lo, max: hi, step: u === '%' || u === 'st' || d.whole ? 1 : u === 'beat' ? 0.125 : curve === 'log' ? Math.min(0.01, lo) : 0.01, scale, curve, unit: u };
};
const CAPS = ['skirt', 'bar', 'dial', 'mini', 'black', 'pale', 'red', 'orange', 'yellow', 'green', 'navy', 'violet'];
/** what design.dial says, checked and kept on the node: true, or why not @param {MicroGraph} g @param {object} a @returns {boolean | string} */
const setDial = (g, a) => {
  const aid = Reflect.get(a, 'id'), aname = String(Reflect.get(a, 'name') || '');
  const n = g.nodes.find(q => q.id === aid), T = n && root.S88Micro.NODES[n.type];
  if (!n || !T) return 'No node ' + String(aid);
  if (!(T.params || []).some(q => q[0] === aname)) return n.type + ' has no ' + aname;
  /** @type {RackDialSpec | undefined} */ const was = n.dial?.[aname];
  /** @type {Record<string, string>} */ const wear = {};
  /** @type {[string, string[]][]} */ const specs = [['size', ['sm', 'md', 'lg']], ['cap', CAPS]];
  for (const [k, all] of specs) {
    const raw = Reflect.get(a, k), v = raw == null ? (was ? Reflect.get(was, k) : undefined) : String(raw).toLowerCase();
    if (!v) continue; if (typeof v !== 'string' || !all.includes(v)) return 'A knob\'s ' + k + ' is ' + all.join(', ');
    wear[k] = v;
  }
  const aunit = Reflect.get(a, 'unit'), alow = Reflect.get(a, 'low'), ahigh = Reflect.get(a, 'high'), akind = Reflect.get(a, 'kind'), acurve = Reflect.get(a, 'curve'), awhole = Reflect.get(a, 'whole');
  if ([aunit, alow, ahigh, akind, acurve].every(v => v == null) && (Reflect.get(a, 'size') != null || Reflect.get(a, 'cap') != null)) { n.dial = { ...n.dial, [aname]: { ...was, ...wear } }; return true; }
  const unit = String(aunit || ''), low = alow == null ? 0 : +alow, high = ahigh == null ? (unit === '%' ? 100 : 1) : +ahigh;
  if (!UNITS.includes(unit) && unit !== 'switch' && !/^[^/]{1,8}(\/[^/]{1,8}){1,7}$/.test(unit)) return 'No unit called ' + unit;
  if (!(high > low)) return 'A knob goes from low to high';
  n.dial = { ...n.dial, [aname]: { unit, low, high, ...wear, ...(akind ? { kind: String(akind) } : {}), ...(awhole ? { whole: 1 } : {}), ...(acurve === 'log' && low > 0 || acurve === 'lin' ? { curve: acurve } : {}) } }; return true;
};

// ======================================================================= the case
/** @type {Record<string, [number, number]>} */
const SIZES = { rows: [1, 6], hp: [20, 208], depth: [20, 120], plus: [0, 5000], minus: [0, 5000], five: [0, 5000] };
const FRESH = { rows: 2, hp: 84, depth: 45, plus: 600, minus: 600, five: 300 };
/** the cases there are to begin from */
const CASES = [
  { name: 'Skiff', rows: 1, hp: 84, depth: 40, plus: 600, minus: 400, five: 200 }, { name: 'Palette', rows: 1, hp: 104, depth: 45, plus: 1000, minus: 600, five: 300 },
  { name: 'Suitcase', rows: 2, hp: 84, depth: 55, plus: 1000, minus: 800, five: 400 }, { name: 'Desktop', rows: 2, hp: 104, depth: 60, plus: 1200, minus: 1000, five: 500 },
  { name: 'Studio', rows: 3, hp: 104, depth: 70, plus: 1500, minus: 1200, five: 1000 }, { name: 'Wall', rows: 4, hp: 126, depth: 80, plus: 2000, minus: 1600, five: 1000 },
];
/** a case given to a rack, or its size changed @param {MicroGraph} g @param {object} [a] */
const start = (g, a = {}) => {
  /** @type {RackCase} */ const c = { ...FRESH, mods: {}, ...(g.case || {}) };
  for (const [k, [lo, hi]] of Object.entries(SIZES)) { const v = Reflect.get(a, k); if (v != null && Number.isFinite(+v)) Reflect.set(c, k, clamp(Math.round(+v), lo, hi)); }
  g.case = c; return true;
};
const colour = (/** @type {unknown} */ v) => (/^#[0-9a-fA-F]{6}$/.test(String(v)) ? String(v).toLowerCase() : '');
/** a module's place and what it takes (design.place): said by the module's own function, or by a script @param {MicroGraph} g @param {object} a */
const place = (g, a) => {
  if (!g.case) return true;
  const name = String(Reflect.get(a, 'mod')).toUpperCase().slice(0, 16), was = (g.case.mods || {})[name] || {}, m = { ...was };
  for (const k of ['row', 'x', 'depth', 'plus', 'minus', 'five']) { const v = Reflect.get(a, k); if (v != null) Reflect.set(m, k, Math.max(0, Math.round(+v) || 0)); }
  const grp = Reflect.get(a, 'group'), plt = Reflect.get(a, 'plate');
  if (grp != null) m.group = String(grp).toUpperCase().slice(0, 12);
  if (colour(plt)) m.plate = colour(plt);
  g.case = { ...g.case, mods: { ...g.case.mods, [name]: m } }; return true;
};

/** the rack as its case shows it: the key's phase and the design's own way out are behind the panels @param {MicroGraph} g */
const faces = g => {
  const mods = g.case?.mods || {};
  const ends = new Set(g.nodes.filter(n => !n.mod).map(n => n.id)), r = R().rackOf(g), fromEnds = new Set(r.cables.filter(c => ends.has(c.from.node)).map(c => c.to.node + '|' + c.to.port));
  const modules = r.modules.map(m => ({ ...m, euro: mods[m.name]?.group || '', jacks: m.jacks.filter(j => !ends.has(j.node) && !(j.dir === 'in' && j.wired && fromEnds.has(j.node + '|' + j.port))) })).filter(m => m.nodes.some(id => !ends.has(id)));
  return { modules, cables: r.cables.filter(c => !ends.has(c.from.node) && !ends.has(c.to.node)) };
};
/** every module that has a panel, with its HP and what it takes (one that does not say: guessed from its parts) @param {MicroGraph} g @returns {RackCasePlaced[]} */
const sizes = g => {
  const types = new Map(g.nodes.map(n => [n.id, n.type])), mods = g.case?.mods || {}, wh = W();
  /** @type {RackCasePlaced[]} */ const out = [];
  for (const m of faces(g).modules) {
    const own0 = mods[m.name] || {}, whole = wh && wh.at(g, m.name);
    // (a whole instrument: several rows high, its face as wide as that makes it. It has a supply of its own)
    if (wh && whole) { const z = wh.size(whole.whole); out.push({ name: m.name, hp: z.hp, rows: z.rows, whole: whole.whole.id, row: own0.row || 0, x: own0.x == null ? -1 : own0.x, depth: own0.depth || 40, plus: own0.plus || 0, minus: own0.minus || 0, five: own0.five || 0, group: '', plate: '' }); continue; }
    const p = panel(m, k => R().dial(k, types.get(k.node) || '', m.name)), n = m.nodes.length;
    out.push({ name: m.name, hp: p.hp, row: own0.row == null ? m.row || 0 : own0.row, x: own0.x == null ? -1 : own0.x, depth: own0.depth || 30, plus: own0.plus == null ? 5 * n : own0.plus, minus: own0.minus == null ? 4 * n : own0.minus, five: own0.five || 0, group: own0.group || '', plate: own0.plate || '' });
  }
  return out;
};
/** modules in a row, none over another: each kept where it asks to be as far as the row allows. False: they do not fit
 * @param {RackCasePlaced[]} list in order @param {number} hp */
const settle = (list, hp) => {
  let end = 0; for (const m of list) { m.x = Math.max(m.x, end); end = m.x + m.hp; }
  let from = hp; for (let i = list.length; i-- > 0;) { const m = list[i]; if (!m) continue; m.x = Math.min(m.x, from - m.hp); from = m.x; }
  return from >= 0;
};
/** the same among TALL ones, which are more than a row high and stand still: a module goes to the nearer side of one. False: no room
 * @param {RackCasePlaced[]} list in order @param {number} hp @param {RackCasePlaced[]} tall */
const between = (list, hp, tall) => {
  if (!tall.length) return settle(list, hp);
  let end = 0;
  /** @type {{ x: number, hp: number, list: RackCasePlaced[] }[]} */ const gaps = [];
  for (const t of tall.slice().sort((a, b) => a.x - b.x)) { gaps.push({ x: end, hp: t.x - end, list: [] }); end = t.x + t.hp; }
  gaps.push({ x: end, hp: hp - end, list: [] });
  const far = (/** @type {{ x: number, hp: number }} */ q, /** @type {RackCasePlaced} */ m) => Math.max(0, q.x - m.x, m.x + m.hp - q.x - q.hp);
  const used = (/** @type {{ list: RackCasePlaced[] }} */ q) => q.list.reduce((s, m) => s + m.hp, 0);
  for (const m of list) { const q = gaps.filter(k => used(k) + m.hp <= k.hp).sort((a, b) => far(a, m) - far(b, m))[0]; if (!q) return false; q.list.push(m); }
  for (const q of gaps) { for (const m of q.list) m.x -= q.x; settle(q.list, q.hp); for (const m of q.list) m.x += q.x; }
  return true;
};
/** where every module stands: { list: [{ name, hp, row, x, ... }], rows }: rows past the case's hold what it has no room for @param {MicroGraph} g */
const places = g => {
  if (!g.case) {
    /** @type {RackCasePlaced[]} */ const list = [];
    /** @type {RackCasePlaced[][]} */ const rows = [];
    return { list, rows };
  }
  const hp = g.case.hp, rowCount = g.case.rows, all = sizes(g);
  /** @type {RackCasePlaced[][]} */ const rows = [];
  const at = (/** @type {number} */ r) => { let row = rows[r]; if (!row) { row = []; rows[r] = row; } return row; };
  /** @type {RackCasePlaced[]} */ const spill = [];
  /** @type {RackCasePlaced[]} */ const stood = [];
  const over = (/** @type {number} */ r) => stood.filter(t => r >= t.row && r < t.row + (t.rows || 1));
  // (a whole instrument first, where it is or as near as there is room: the rest stands round it)
  for (const m of all.filter(q => q.rows).sort((a, b) => (a.x < 0 ? 1 : 0) - (b.x < 0 ? 1 : 0))) {
    const mr = m.rows || 1;
    const clear = (/** @type {number} */ r, /** @type {number} */ x) => x + m.hp <= hp && stood.every(t => r + mr <= t.row || r >= t.row + (t.rows || 1) || x + m.hp <= t.x || x >= t.x + t.hp);
    const free = (/** @type {number} */ r) => [0, ...stood.map(t => t.x + t.hp)].sort((a, b) => a - b).find(x => clear(r, x));
    const x0 = Math.min(Math.max(0, m.x), Math.max(0, hp - m.hp)); let r = m.row;
    if (m.x < 0 || !clear(r, x0) || r + mr > rowCount) {
      /** @type {number | undefined} */ let x = m.x < 0 ? undefined : free(r);
      if (x == null || r + mr > rowCount) for (r = 0, x = undefined; x == null; ++r) { x = free(r); if (x != null || m.hp > hp && !over(r).length && !over(r + 1).length) { x = x ?? 0; break; } }
      m.x = x; m.row = r;
    } else m.x = x0;
    stood.push(m);
  }
  for (const m of all.filter(q => q.x >= 0 && !q.rows).sort((a, b) => a.x - b.x)) at(m.row).push(m);
  for (let r = 0; r < rows.length; ++r) while (at(r).length && !between(at(r), hp, over(r))) { const p = at(r).pop(); if (p) spill.push(p); }
  const fits = (/** @type {number} */ r, /** @type {RackCasePlaced} */ m) => {
    let end = 0;
    for (const q of at(r).concat(over(r)).sort((a, b) => a.x - b.x).map(u => ({ x: u.x, hp: u.hp })).concat([{ x: hp, hp: 0 }])) {
      if (q.x - end >= m.hp) { m.x = end; m.row = r; rows[r] = at(r).concat([m]).sort((a, b) => a.x - b.x); return true; }
      end = Math.max(end, q.x + q.hp);
    }
    return false;
  };
  for (const m of all.filter(q => q.x < 0 && !q.rows).concat(spill)) {
    let done = fits(m.row, m);
    for (let r = 0; !done && r < rowCount; ++r) done = fits(r, m);
    for (let r = rowCount; !done; ++r) { if (m.hp > hp) { m.x = 0; m.row = r; if (!at(r).length) { at(r).push(m); done = true; } } else done = fits(r, m); }
  }
  for (const t of stood) for (let r = 0; r < (t.rows || 1); ++r) at(t.row + r);
  for (const t of stood) rows[t.row] = at(t.row).concat([t]).sort((a, b) => a.x - b.x); // (it is in its first row's list)
  for (let r = 0; r < Math.max(rows.length, rowCount); ++r) at(r);
  return { list: all, rows };
};
/** the places written down, so that the next module moves none of them @param {MicroGraph} g */
const fix = g => {
  if (!g.case) return;
  /** @type {RackCase['mods']} */
  const mods = {};
  const was = g.case.mods || {};
  for (const m of places(g).list) mods[m.name] = { ...was[m.name], row: m.row, x: m.x };
  g.case = { ...g.case, mods };
};
/** a module moved to HP X of ROW, the others there making way. False: there is no room for it @param {MicroGraph} g @param {string} name @param {number} row @param {number} x */
const move = (g, name, row, x) => {
  if (!g.case) return false;
  const { list } = places(g), m = list.find(q => q.name === name); if (!m || row < 0 || row >= g.case.rows) return false;
  if (list.some(q => q.rows)) { // (among whole instruments: it is set down, and the rest finds its place again)
    if (m.rows && row + m.rows > g.case.rows) return false;
    const wide = m.rows ? [] : list.filter(q => q.rows && row >= q.row && row < q.row + q.rows);
    const at0 = clamp(Math.round(x), 0, g.case.hp - m.hp), hit = wide.find(q => at0 < q.x + q.hp && at0 + m.hp > q.x);
    const to = !hit ? at0 : at0 + m.hp / 2 < hit.x + hit.hp / 2 && hit.x >= m.hp ? hit.x - m.hp : hit.x + hit.hp + m.hp <= g.case.hp ? hit.x + hit.hp : -1;
    if (to < 0) return false;
    /** @type {RackCase['mods']} */ const mods = { ...g.case.mods }; for (const q of list) mods[q.name] = { ...mods[q.name], row: q.row, x: q.x }; mods[name] = { ...mods[name], row, x: to };
    const next = { ...g, case: { ...g.case, mods } }, set = places(next); if (set.rows.length > g.case.rows) return false;
    const got = set.list.find(q => q.name === name); if (!got || got.row !== row) return false;
    g.case = next.case; fix(g); return true;
  }
  const want = clamp(Math.round(x), 0, g.case.hp - m.hp), mid = want + m.hp / 2, rest = list.filter(q => q !== m && q.row === row).sort((a, b) => a.x - b.x), i = rest.findIndex(q => q.x + q.hp / 2 > mid);
  m.row = row; m.x = want; const line = rest.slice(); line.splice(i < 0 ? line.length : i, 0, m);
  // (what stands to its left goes left as far as it can before anything is pushed right)
  let from = want; for (let k = line.indexOf(m) - 1; k >= 0; --k) { const q = line[k]; if (!q) continue; q.x = Math.min(q.x, from - q.hp); from = q.x; }
  if (from < 0) { let end = 0; for (const q of line) { q.x = Math.max(q.x, end); end = q.x + q.hp; } }
  if (!settle(line, g.case.hp)) return false;
  const mods = { ...g.case.mods }; for (const q of list) mods[q.name] = { ...mods[q.name], row: q.row, x: q.x }; g.case = { ...g.case, mods }; return true;
};
/** what each row holds of what it can: [{ hp, depth, plus, minus, five, n, over: ['depth', ...] }] @param {MicroGraph} g @returns {RackCaseRowUsage[]} */
const usage = g => {
  const c = g.case; if (!c) return [];
  const { rows, list: all } = places(g), tall = all.filter(m => m.rows);
  return rows.map((own, r) => {
    const list = own.filter(m => !m.rows).concat(tall.filter(m => r >= m.row && r < m.row + (m.rows || 1)));
    const sum = (/** @type {'hp' | 'plus' | 'minus' | 'five'} */ k) => list.reduce((s, m) => s + m[k], 0);
    /** @type {RackCaseRowUsage} */
    const u = { n: list.length, hp: sum('hp'), depth: Math.max(0, ...list.map(m => m.depth)), plus: sum('plus'), minus: sum('minus'), five: sum('five'), over: [] };
    /** @type {('hp' | 'depth' | 'plus' | 'minus' | 'five')[]} */ const lims = ['hp', 'depth', 'plus', 'minus', 'five'];
    u.over = r >= c.rows ? (list.length ? ['case'] : []) : lims.filter(k => u[k] > c[k]);
    return u;
  });
};
/** what a module taken out leaves behind @param {MicroGraph} g */
const prune = g => { if (!g.case) return; const has = new Set(g.nodes.map(n => n.mod)); g.case = { ...g.case, mods: Object.fromEntries(Object.entries(g.case.mods || {}).filter(([k]) => has.has(k))) }; };

// ======================================================================= modules of your own
/** the modules a source declares: "# @module TITLE NUMBERS" and what it does in comments, over def fn(r, name, ...) @param {string} src @returns {{ error: string, defs: RackCatalogDef[] }} */
const own = src => {
  const lines = String(src).split('\n');
  /** @type {RackCatalogDef[]} */ const defs = [];
  for (let i = 0; i < lines.length; ++i) {
    const line = lines[i] || '';
    const m = /^# @module ([A-Z][A-Z0-9 ]*?)((?: -?[0-9.]+)*)\s*$/.exec(line);
    if (!m) { if (/^#\s*@module/.test(line)) return { error: 'Line ' + (i + 1) + ': a module is named in capitals, # @module MY FOLDER', defs }; continue; }
    const about = []; let j = i + 1; for (; j < lines.length && (lines[j] || '').startsWith('#'); j++) about.push((lines[j] || '').replace(/^# ?/, ''));
    const d = /^def ([a-z_][a-z0-9_]*)\(r, name\b/.exec(lines[j] || ''); if (!d || !d[1]) return { error: 'Line ' + (j + 1) + ': under it goes def its_name(r, name)', defs };
    const at = /\bunit\(r, name, "([^"]+)"/.exec(lines.slice(j).join('\n').split('\nend')[0] || '');
    const m1 = m[1] || '', m2 = m[2] || '';
    defs.push({ lib: 'own', fn: d[1], title: m1.slice(0, 16), args: m2.trim() ? m2.trim().split(' ').map(Number) : [], about: about.join(' '), group: at?.[1] || 'YOURS', src: String(src) });
  }
  return defs.length ? { error: '', defs } : { error: 'It needs a line like # @module MY FOLDER over its def', defs };
};
const keep = (/** @type {MicroGraph} */ g, /** @type {string} */ src) => { const o = own(src); if (o.error) return o.error; if (!g.case) return 'This rack has no case'; g.case = { ...g.case, own: { ...g.case.own, ...Object.fromEntries(o.defs.map(d => [d.title, String(src).slice(0, 20000)])) } }; return ''; };

/** the case as the SPL that makes it @param {MicroGraph} g @returns {string[]} */
const script = g => {
  const c = g.case; if (!c) return [];
  const q = JSON.stringify, out = ['design.case ' + Object.keys(SIZES).map(k => k + '=' + String(Reflect.get(c, k))).join(' ')], has = new Set(g.nodes.map(n => n.mod));
  for (const [name, m] of Object.entries(c.mods || {})) if (has.has(name)) out.push('design.place module=' + q(name) + Object.entries(m).map(([k, v]) => ' ' + (root.S88C?.wordOf?.('design.place', k) || k) + '=' + q(v)).join(''));
  for (const src of new Set(Object.values(c.own || {}))) out.push('design.own value=' + q(src));
  return out;
};
// ======================================================================= the drawer of modules
// What a rack can take, on its shelves, and what some words find: for the page's drawer (ui/rack-case.js), a command that adds a
// module by its name, a rehearsal. D: a module of the catalogue (racks.json), or an effect (os/core/rack-fx.js)
const GROUPS = ['WHOLE', 'VOICE', 'SOURCE', 'FILTER', 'SHAPE', 'EFFECT', 'CONTROL', 'SEQUENCE', 'RANDOM', 'MODEL', 'UTILITY', 'YOURS', 'CABINET', 'HUNDRED', 'MATRIX', 'WEST', 'SMALL'];
/** the maker's shelf of a module that says no other: [what its library's name begins with, the shelf] @type {[string, string][]} */
const FAMILIES = [['own', 'YOURS'], ['cabinet', 'CABINET'], ['hundred', 'HUNDRED'], ['matrix', 'MATRIX'], ['west', 'WEST'], ['east', 'SMALL']];
const familyOf = (/** @type {unknown} */ name) => (FAMILIES.find(([k]) => String(name).startsWith(k)) || ['', ''])[1];
const groupOf = (/** @type {RackCatalogDef} */ d) => (d.group && GROUPS.includes(d.group) ? d.group : familyOf(d.lib) || 'UTILITY');
const titleOf = (/** @type {RackCatalogDef} */ d) => d.title.replace(/^(EURO|CABINET|MATRIX|WEST(?= \d{3} )) /, '');
/** in a case, or about to be: what is put beside a whole instrument stands in one with it @param {MicroGraph | null | undefined} g */
const encased = g => !!(g && (g.case || (W()?.list(g).length || 0) > 0 && !g.matrix));
/** every module for a rack: the catalogue's (ALL) and, for a case, the WHOLES, its own and every effect @param {MicroGraph | null | undefined} g @param {{ all: RackCatalogDef[], wholes?: RackCatalogDef[], song?: Song }} o */
const shelves = (g, { all, wholes = [], song }) => !encased(g) ? all
  : wholes.concat(all).filter(d => d.lib !== 'east').concat([...new Set(Object.values(g?.case?.own || {}))].flatMap(src => own(String(src)).defs)).concat(FX().defs(song));
/** those that have every word of Q, the one with that very name first, then those with it in theirs: [{ d, i }], I its place in LIST. TELL: more words of a module, as its shelf's name
 * @param {RackCatalogDef[]} list @param {string} q @param {{ group?: string, kind?: string, tell?: (d: RackCatalogDef) => string }} [o] */
const seek = (list, q, { group = '', kind = '', tell = () => '' } = {}) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), all = (/** @type {string} */ t) => words.every(w => t.toLowerCase().includes(w));
  const named = (/** @type {RackCatalogDef} */ d) => (!words.length || !all(titleOf(d)) ? 2 : titleOf(d).toLowerCase() === words.join(' ') ? 0 : 1);
  const shelf = (/** @type {RackCatalogDef} */ d) => (d.kind ? FX().KINDS.findIndex(k => k[0] === d.kind) + 1 || 99 : 0);
  return list.map((d, i) => ({ d, i })).filter(({ d }) => (!group || groupOf(d) === group) && (group !== 'EFFECT' || !kind || words.length || d.kind === kind) && all(titleOf(d) + ' ' + d.about + ' ' + tell(d)))
    .sort((a, b) => named(a.d) - named(b.d) || GROUPS.indexOf(groupOf(a.d)) - GROUPS.indexOf(groupOf(b.d)) || shelf(a.d) - shelf(b.d));
};

const api = { GROUPS, familyOf, groupOf, titleOf, encased, shelves, seek, CAPS, H, BODY, HP, CASES, SIZES, layout, panel, dial, setDial, start, place, faces, sizes, places, fix, move, usage, prune, own, keep, script };
Reflect.set(root, 'S88RackCase', api);
})();
