// @ts-check
// WHERE EVERYTHING STANDS (see docs/DESIGN-NOTES.md). A shell is data. resolve() takes a shell, the tree, the
// state and the size of the window, and gives boxes. It asks no page and keeps nothing, so a test tries every size. MIT
import { FaultError as AtlasError, fault, near } from '../../../command-graph/faults.js';
import { list, plain } from '../../../command-graph/json.js';
/** @typedef {import('../../../../../types/shell.js').Shell} Shell */
/** @typedef {import('../../../../../types/shell.js').Region} Region */
/** @typedef {import('../../../../../types/shell.js').Layer} Layer */
/** @typedef {import('./places.js').Own} Own */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../index.js').Rect} Rect */
/** what was given in place of a T: it may have these names, and what they hold is not known @template T @typedef {{ readonly [K in keyof T]?: unknown }} Rough */
/** One box. `key` is the same as long as it is the same body. in: its region or layer. covered: something lies over all of it.
 * of: what its tabs are the parts of, where the head has to say it
 * @typedef {Rect & { key: string, place: string | null, view: string | null, shows: string, in: string, z: number,
 *   head: boolean, tabs: readonly { id: string, name: string, on: boolean, how: 'front' | 'tab' | 'instead' }[], of: string | null, modal: boolean, covered: boolean,
 *   framed: boolean, outside: boolean, from: 'place' | 'end' | null, layer: boolean }} Box */
/** what the resolver asks of the things
 * @typedef {{ root: string, thing(id: string): Thing | null | undefined, kids(id: string): readonly string[], up(id: string): string | null,
 *   kind?(thing: Thing): string, is(thing: Thing | null | undefined): string, open(thing: Thing | null | undefined): import('../../../../../types/body.js').Open | null | undefined }} Tree */

const NAMES = { shell: ['name', 'about', 'area', 'columns', 'rows', 'regions', 'layers', 'routes', 'narrow'],
  region: ['shows', 'follows', 'tabs', 'view', 'head', 'drag', 'folds', 'key', 'opened'],
  layer: ['over', 'size', 'from', 'side', 'shade', 'outside', 'holds', 'tabs'], route: ['id', 'kind', 'is', 'to'], narrow: ['under', 'lower', 'fold', 'shell'] };
/** px at type 1: under this a sheet or a dialog has the whole window */
const SMALL = 600;
/** px at type 1: a bar with nothing said of its size, and the head of a place */
const BAR = 52, HEAD = 48;

/** the cells of a shell, by row @param {Shell} s */
const cells = s => s.area.map(r => r.trim().split(/\s+/));
/** the one of this name, which has been looked at @template T @param {Readonly<Record<string, T>>} all @param {string} name */
const own = (all, name) => /** @type {T} */ (all[name]);

/** Checks a shell, freezes it and gives it back. It throws all that is wrong with it at once @param {Shell} shell @returns {Shell} */
function defineShell(shell) {
  const name = shell?.name || 'a shell with no name';
  /** @type {import('../../../../../types/fault.js').Fault[]} */ const faults = [];
  const bad = (/** @type {string} */ at, /** @type {string} */ found, /** @type {string} */ wanted, /** @type {string} */ repair) => { faults.push(fault('shell.' + at.split(/[. []/)[0], `${name} ${at}`, found, wanted, repair)); };
  /** @type {unknown} */ let given;
  try { given = plain(shell, 'the shell'); } catch (e) {
    throw new AtlasError([fault('shell.data', name, /** @type {Error} */ (e).message, 'only data', 'the name of a view or a kind, and the code in a plug-in')]);
  }
  const first = /** @type {Rough<Shell>} */ (given);
  const only = (/** @type {object | undefined} */ o, /** @type {keyof typeof NAMES} */ of, /** @type {string} */ at) => {
    for (const k of Object.keys(o || {})) if (!NAMES[of].includes(k)) bad(at, `"${k}" is not known here`, NAMES[of].join(', '), near(k, NAMES[of]) || 'leave it out');
  };
  only(first, 'shell', 'names');
  if (!first.name) bad('name', 'it has no name', 'a name', `name: 'classic'`);
  for (const k of /** @type {const} */ (['area', 'columns', 'rows', 'routes'])) if (!list(first[k])) bad(k, 'it is not there', 'a list', `${k}: [ … ]`);
  if (!first.regions) bad('regions', 'there are none', 'at least one', `regions: { main: { view: 'map' } }`);
  if (faults.length) throw new AtlasError(faults);

  const s = /** @type {Shell} */ (given), grid = cells(s), names = Object.keys(s.regions), layers = s.layers || {};
  if (grid.length !== s.rows.length) bad('rows', `area has ${grid.length} rows, and rows ${s.rows.length}`, 'as many', 'a size for each line of area');
  if (grid.some(r => r.length !== s.columns.length)) bad('columns', `not every line of area has ${s.columns.length} names`, 'as many as columns', 'the same name again where a part is wider');
  for (const t of [...s.columns, ...s.rows]) if (t !== '*' && t !== 'auto' && !(typeof t === 'number' && t >= 0)) bad('tracks', `${JSON.stringify(t)} is not a size`, `px, '*' or 'auto'`, `'*'`);
  for (const n of new Set(grid.flat())) if (n !== '.' && !s.regions[n]) bad('area', `there is no region ${n}`, 'the name of a region', near(n, names) || `regions: { ${n}: { … } }`);
  for (const [n, r] of Object.entries(s.regions)) {
    const at = `regions.${n}`, on = spans(grid, n);
    only(r, 'region', at);
    if (layers[n]) bad(at, 'a layer has this name too', 'a name of its own', n + '2');
    if (!on) { bad(at, 'it is not in area', 'a place in the grid', `area: ['${n}']`); continue; }
    for (let y = on.y0; y <= on.y1; ++y) for (let x = on.x0; x <= on.x1; ++x) if (grid[y]?.[x] !== n) { bad(at, 'its cells are no rectangle', 'a rectangle', 'other names in area'); y = on.y1; break; }
    if (r.shows === undefined && !r.follows && !r.view && !r.opened && (!r.tabs || r.tabs === 'siblings'))
      bad(at, 'it shows nothing', 'shows, follows, tabs, view or opened', `shows: ''`);
    if (r.opened && !axis(s, grid, n)) bad(at, 'it is there only while something is open, and has no row or column of its own with a number', 'a number in columns or rows for it', 'rows: [\'auto\', \'*\', 320]');
    if ((r.drag || r.folds) && !axis(s, grid, n)) bad(at, `it ${r.drag ? 'has another size' : 'folds'}, and has no row or column of its own with a number`, 'a number in columns or rows for it', 'columns: [280, \'*\']');
  }
  for (const [n, l] of Object.entries(layers)) {
    only(l, 'layer', `layers.${n}`);
    if (typeof l.over !== 'string' && list(l.over) && (!l.over.length || l.size === 'half')) bad(`layers.${n}.over`, 'it is not over one region', 'one region for a half, and one or more for the others', `'${names[0]}'`);
    for (const q of [l.over].flat()) if (q !== 'window' && !s.regions[q])
      bad(`layers.${n}.over`, `there is no region ${q}`, `'window' or a region`, near(String(q), names) || `'window'`);
    if (l.tabs !== undefined && l.tabs !== 'siblings') bad(`layers.${n}.tabs`, `it is ${l.tabs}`, 'siblings', `'siblings'`);
    if (!['all', 'half', 'body'].includes(l.size)) bad(`layers.${n}.size`, `it is ${l.size}`, 'all, half or body', `'all'`);
  }
  s.routes.forEach((r, i) => {
    only(r, 'route', `routes[${i}]`);
    if (!s.regions[r.to] && !layers[r.to]) bad(`routes[${i}].to`, `there is no region and no layer ${r.to}`, 'the name of one', `'${near(String(r.to), [...names, ...Object.keys(layers)]) || names[0]}'`);
  });
  const end = s.routes.at(-1);
  if (!end || end.id !== undefined || end.kind !== undefined || end.is !== undefined) bad('routes', 'some places have nowhere to open', 'a last route that takes everything', `{ to: '${Object.keys(layers)[0] || names.at(-1)}' }`);
  (s.narrow || []).forEach((q, i) => {
    only(q, 'narrow', `narrow[${i}]`);
    for (const n of q.fold || []) if (!s.regions[n]?.folds) bad(`narrow[${i}].fold`, `${n} does not fold`, 'a region that folds', `folds: true in regions.${n}`);
  });
  if (faults.length) throw new AtlasError(faults);
  return s;
}

/** the rows and columns that a region has @param {string[][]} grid @param {string} n */
function spans(grid, n) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  grid.forEach((r, y) => r.forEach((q, x) => { if (q === n) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }));
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}
/** the row or column that gives a region its size, and takes it away when it folds @param {Shell} s @param {string[][]} grid @param {string} n
 * @returns {{ of: 'columns' | 'rows', at: number } | null} */
function axis(s, grid, n) {
  const on = spans(grid, n);
  if (!on) return null;
  if (on.x0 === on.x1 && typeof s.columns[on.x0] === 'number') return { of: 'columns', at: on.x0 };
  if (on.y0 === on.y1 && typeof s.rows[on.y0] === 'number') return { of: 'rows', at: on.y0 };
  return null;
}

/** the size of each track. Numbers and `auto` grow with the type, `*` shares what is left
 * @param {readonly import('../../../../../types/shell.js').Track[]} l @param {number} all @param {(i: number) => number | null} given */
function sizes(l, all, given) {
  const out = l.map((t, i) => t === '*' ? 0 : given(i) ?? 0), stars = l.filter(t => t === '*').length;
  // (what shares the rest has two fifths of it all, or more: the numbers give way for it, and `auto` after them)
  let sum = out.reduce((a, b) => a + b, 0);
  for (const kind of ['number', 'string']) {
    const most = stars ? all * 0.6 : all, part = out.reduce((a, v, i) => typeof l[i] === kind ? a + v : a, 0);
    if (sum <= most || !part) continue;
    const k = Math.max(0, 1 - (sum - most) / part);
    l.forEach((t, i) => { if (typeof t === kind) out[i] = /** @type {number} */ (out[i]) * k; });
    sum = out.reduce((a, b) => a + b, 0);
  }
  return out.map((v, i) => l[i] === '*' ? (all - sum) / stars : v);
}

/** @param {{ shells: Readonly<Record<string, Shell>>, tree: Tree, state: Own, size: { w: number, h: number, type?: number, auto?: Record<string, number> } }} o
 * auto: how high (or wide) a region is by what is in it, where a page has measured it */
function resolve({ shells, tree, state, size }) {
  const type = size.type || 1, W = Math.max(1, size.w), H = Math.max(1, size.h);
  /** @type {string[]} */ const been = [];
  let name = state.shell;
  /** @param {Thing | null | undefined} t */
  const kind = t => t && (tree.kind?.(t) ?? t.kind);
  // What gives way when there is no room, in the order that the shell says
  for (;;) {
    been.push(name);
    const shell = own(shells, name);
    /** @type {string[]} */ let shut = [];
    let got = lay(shell, name, shut), next = '';
    for (const q of shell.narrow || []) {
      if (W / type >= (q.under || 0) && H / type >= (q.lower || 0) && fits(got.boxes)) continue;
      if (q.fold) { shut = [...new Set([...shut, ...q.fold])]; got = lay(shell, name, shut); }
      if (q.shell && shells[q.shell] && !been.includes(q.shell)) { next = q.shell; break; }
    }
    if (!next) return got;
    name = next;
  }

  /** @param {Box[]} l */
  function fits(l) {
    return l.every(b => {
      const least = b.place !== null && !b.covered && tree.open(tree.thing(b.place))?.least;
      const head = b.head ? Math.min(HEAD * type, b.h / 3) : 0;
      return !least || b.w + 0.5 >= least[0] * type && b.h - head + 0.5 >= least[1] * type;
    });
  }

  /** @param {Shell} shell @param {string} name @param {string[]} shut what is folded for want of room */
  function lay(shell, name, shut) {
    const route = (/** @type {string} */ p) => {
      const t = tree.thing(p), is = tree.is(t);
      const match = shell.routes.find(r => (r.id === undefined || r.id === p)
        && (r.kind === undefined || r.kind === kind(t))
        && (r.is === undefined || r.is === is));
      return /** @type {import('../../../../../types/shell.js').Route} */ (match).to;
    };
    /** @type {import('./places.js').Changed} */ const done = { folded: [], sizes: {}, tabs: {}, ...state.shells[name] }, grid = cells(shell), layers = shell.layers || {};
    // ---- which open place goes where. The newest last
    const open = state.seen.filter(p => tree.thing(p));
    /** @type {Record<string, string[]>} */ const sent = {};
    for (const p of open) (sent[route(p)] ||= []).push(p);
    const front = state.front !== null && tree.thing(state.front) ? state.front : null, goes = front === null ? null : route(front);
    // (what is opened in a part that is folded brings it back for as long as it is in front)
    const folded = Object.entries(shell.regions).filter(([r, q]) => q.folds && (shut.includes(r) || done.folded.includes(r) && r !== goes) || q.opened && !sent[r]).map(([r]) => r);
    const tracks = (/** @type {'columns' | 'rows'} */ of, /** @type {number} */ all) => sizes(shell[of], all, i => {
      const t = shell[of][i], mine = Object.keys(shell.regions).filter(r => { const a = axis(shell, grid, r); return a?.of === of && a.at === i; });
      if (mine.length && mine.every(r => folded.includes(r))) return 0;
      if (typeof t === 'number') return (mine.map(r => done.sizes[r]).find(v => v !== undefined) ?? t) * type;
      const l = Object.keys(shell.regions).filter(r => { const on = spans(grid, r); return on && (of === 'rows' ? on.y0 === i && on.y1 === i : on.x0 === i && on.x1 === i); });
      return Math.max(0, ...l.map(r => size.auto?.[r] ??
        (shell.regions[r]?.view === 'bar' ? Math.min(BAR * type, 80) : BAR * type)));
    });
    const cols = tracks('columns', W), rows = tracks('rows', H);
    const to = (/** @type {number[]} */ l) => { let sum = 0; return [0, ...l.map(v => sum += v)]; }, num = (/** @type {number[]} */ l, /** @type {number} */ i) => /** @type {number} */ (l[i]);
    const xs = to(cols), ys = to(rows);
    /** @type {Record<string, Rect>} */ const at = {};
    for (const r of Object.keys(shell.regions)) {
      const on = /** @type {NonNullable<ReturnType<typeof spans>>} */ (spans(grid, r)), x = num(xs, on.x0), y = num(ys, on.y0);
      at[r] = { x, y, w: num(xs, on.x1 + 1) - x, h: num(ys, on.y1 + 1) - y };
    }

    /** all that these regions have together @param {readonly string[]} l @returns {Rect} */
    const around = l => {
      if (l.includes('window')) return { x: 0, y: 0, w: W, h: H };
      const r = l.map(n => own(at, n)).filter(q => q.w * q.h >= 1), x = Math.min(...r.map(q => q.x)), y = Math.min(...r.map(q => q.y));
      return r.length ? { x, y, w: Math.max(...r.map(q => q.x + q.w)) - x, h: Math.max(...r.map(q => q.y + q.h)) - y } : own(at, l[0] ?? '');
    };
    /** Leave the transport and a margin around Map panels on phones. @param {Layer} l @param {Rect} a @param {string} p */
    const fills = (l, a, p) => l.size === 'body' && (W / type < (tree.open(tree.thing(p))?.panel ? 320 : SMALL) || a.h < HEAD * type + 80 || a.w < 80);
    /** Something that was in front later stands in a region that this lies over, so this is out of sight. What stands beside it covers
     *  nothing, and hides nothing. (A question that shades the window is only there while it is in front)
     *  @param {{ p: string, layer: Layer }} q */
    const behind = ({ p, layer: l }) => {
      if (front === null || l.shade && !layers[/** @type {string} */ (goes)]) return true;
      const over = around([l.over].flat()), a = fills(l, over, p) ? { x: 0, y: 0, w: W, h: H } : over;
      return open.slice(open.indexOf(p) + 1).some(k => {
        const b = at[route(k)];
        return b && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) >= 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) >= 1;
      });
    };

    /** what a layer holds, the newest last. One that has all of its place is seen until something else is opened in that place */
    /** @typedef {{ p: string, name: string, layer: Layer }} Over */
    /** @type {Over[]} */ let over = [];
    for (const [n, l] of Object.entries(layers)) for (const p of (sent[n] || []).slice(-(l.holds ?? 1))) over.push({ p, name: n, layer: l });
    over.sort((a, b) => open.indexOf(a.p) - open.indexOf(b.p));
    const whole = (/** @type {Layer} */ l) => l.size === 'all' || !!l.shade || l.size === 'body';
    over = over.filter(q => !whole(q.layer) || !behind(q));

    /** @type {Box[]} */ const boxes = [];
    /** @type {{ x: number, y: number, w: number, h: number, z: number, close: string }[]} */ const shades = [];
    const title = (/** @type {string} */ p) => tree.thing(p)?.name || p;
    /** (a folder among them, with no body of its own, is nothing to turn to, nor is a door, which leads elsewhere: data.door) @param {string} id */
    const opens = id => { const t = tree.thing(id); return !!t && !/** @type {{ door?: unknown }} */ (t.data ?? {}).door && (!t.count || !!tree.open(t)); };
    /** the parts of one thing, as tabs over the part that is open @param {string} p @returns {Partial<Pick<Box, 'of' | 'tabs'>>} */
    const beside = p => {
      const of = tree.up(p), l = of === null ? [] : tree.kids(of).filter(k => k === p || opens(k));
      return l.length < 2 ? {} : { of, tabs: l.map(q => ({ id: q, name: title(q), on: q === p, how: 'instead' })) };
    };
    const box = (/** @type {Partial<Box> & Rect} */ b) => { boxes.push({ place: null, view: null, shows: '', in: '', z: 1, head: false, tabs: [], of: null, modal: false, covered: false, framed: false, outside: false, from: null, layer: false, key: '', ...b }); };

    // ---- half of a region, beside what is in it: that gives way, when there is room for both
    /** @type {Record<string, Rect>} */ const room = { ...at }, panes = over.filter(q => q.layer.size === 'half');
    /** @type {Map<string, Rect>} */ const half = new Map();
    for (const r of /** @type {Set<string>} */ (new Set(panes.map(q => q.layer.over)))) {
      const l = panes.filter(q => q.layer.over === r), a = r === 'window' ? { x: 0, y: 0, w: W, h: H } : own(at, r);
      if (a.w / type >= 2 * 320 && r !== 'window') {
        const best = Math.max(...l.map(q => (tree.open(tree.thing(q.p))?.width || 0) * type)), w = Math.round(Math.min(a.w / 2, Math.max(320 * type, best * 0.75)));
        l.forEach((q, i) => half.set(q.p, { x: a.x + a.w - w, y: a.y + a.h * i / l.length, w, h: a.h / l.length }));
        room[r] = { ...a, w: a.w - w };
      } else for (const q of l) { if (q === l.at(-1) && !behind(q)) half.set(q.p, { ...a }); else over = over.filter(k => k !== q); }
    }

    // ---- the regions
    const taken = new Set(over.map(q => q.p));
    for (const [n, r] of Object.entries(shell.regions)) {
      const a = own(room, n), hidden = folded.includes(n), peeks = hidden && (state.peek === n || goes === n);
      if (hidden && !peeks || a.w * a.h < 1 && !peeks) continue;
      /** @type {Rect & Partial<Box>} */ let b = { ...a, in: n, z: 1 };
      if (peeks) {
        const top = Object.entries(at).find(([k, q]) => q.y === 0 && q.w >= W - 1 && k !== n)?.[1].h || 0;
        const small = W / type < SMALL;
        b = { ...b, x: 0, y: top, w: small ? W : Math.min(W * 0.86, 320 * type), h: H - top, z: 60, framed: !small, from: 'end', layer: true };
        if (!small) shades.push({ x: 0, y: top, w: W, h: H - top, z: 59, close: state.peek === n ? '' : front || '' });
      }
      const mine = (sent[n] || []).filter(p => !taken.has(p));
      if (mine.length) {
        // (tabs keep the order in which the places were opened)
        const p = /** @type {string} */ (mine.at(-1)), l = state.open.map(q => q.id).filter(q => mine.includes(q));
        box({ ...b, key: 'place ' + p, place: p, head: r.head !== false, tabs: l.map(q => ({ id: q, name: title(q), on: q === p, how: 'front' })), ...(r.tabs === 'siblings' ? beside(p) : {}) });
        continue;
      }
      if (r.view) { box({ ...b, key: `view ${r.view} ${r.shows ?? ''}`, view: r.view, shows: r.shows ?? '', head: false }); continue; }
      let p = r.shows ?? null, l = /** @type {readonly string[]} */ ([]);
      if (p === '') p = tree.root;
      if (r.follows) p = nearest(r.follows.kind);
      if (r.opened && p === null) continue;
      if (typeof r.tabs === 'object') l = r.tabs; else if (r.tabs === 'children' && p) l = tree.kids(p);
      l = l.filter(k => tree.thing(k));
      const base = p;
      if (l[0] !== undefined) {
        // (another sound has the same sort of tab: its notes, when the notes of the last one were shown)
        const was = done.tabs[n];
        p = was !== undefined && l.includes(was) ? was : was && tree.thing(was) && l.find(k => kind(tree.thing(k)) === kind(tree.thing(was))) || l[0];
      }
      if (p === null || !tree.thing(p) || taken.has(p)) continue;
      box({ ...b, key: 'place ' + p, place: p, head: r.head !== false, tabs: l.map(k => ({ id: k, name: title(k), on: k === p, how: 'tab' })), shows: base ?? '' });
    }

    // ---- the layers
    over.forEach((q, i) => {
      const { p, layer: l } = q, a = around([l.over].flat()), z = 10 + 10 * i;
      const want = tree.open(tree.thing(p)), side = half.get(p);
      let b = { ...a }, framed = false, shade = !!l.shade;
      if (side) b = side;
      else if (l.size === 'body') {
        if (fills(l, a, p)) { b = { x: 0, y: 0, w: W, h: H }; shade = false; }
        else {
          const w = Math.min((want?.width || 480) * type, a.w - 32), h = Math.min(((want?.height || 360) + HEAD) * type, a.h - 32);
          framed = true;
          if (l.side === 'end') b = { x: a.x + a.w - w, y: a.y, w, h: a.h };
          else if (l.side === 'bottom') b = { x: a.x + (a.w - w) / 2, y: a.y + a.h - h, w, h };
          else b = { x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) * 0.4, w, h };
        }
      }
      const modal = !!l.shade;
      if (shade) shades.push({ ...a, z: z - 1, close: l.outside === 'close' ? p : '' });
      box({ ...b, key: 'place ' + p, place: p, in: q.name, z, head: true, modal, framed, layer: true, outside: l.outside === 'close', from: l.from || null, ...(l.tabs ? beside(p) : {}) });
    });

    // ---- one body has one box: the uppermost
    /** @type {Map<string, Box>} */ const one = new Map();
    for (const b of boxes) { const was = one.get(b.key); if (!was || was.z < b.z) one.set(b.key, b); }
    const all = [...one.values()];
    for (const b of all) {
      b.covered = all.some(q => q.z > b.z && q.place !== null && q.x <= b.x + 0.5 && q.y <= b.y + 0.5 && q.x + q.w >= b.x + b.w - 0.5 && q.y + q.h >= b.y + b.h - 0.5);
      const x = Math.round(b.x), y = Math.round(b.y);
      b.w = Math.round(b.x + b.w) - x; b.h = Math.round(b.y + b.h) - y; b.x = x; b.y = y;
    }
    // where a part can be pulled to another size
    const grips = Object.entries(shell.regions).filter(([n, r]) => r.drag && !folded.includes(n)).map(([n]) => {
      const a = /** @type {NonNullable<ReturnType<typeof axis>>} */ (axis(shell, grid, n)), r = own(at, n), wide = a.of === 'columns', end = wide ? r.x + r.w >= W - 1 : r.y + r.h >= H - 1;
      return { region: n, wide, end, x: wide ? end ? r.x : r.x + r.w : r.x, y: wide ? r.y : end ? r.y : r.y + r.h, long: wide ? r.h : r.w, px: (wide ? r.w : r.h) / type };
    });
    const seen = new Set(all.map(b => b.place));
    return { shell: name, boxes: all, shades, grips, folded, forced: shut.filter(r => folded.includes(r)), rest: open.filter(p => !seen.has(p)),
      modal: all.filter(b => b.modal && !b.covered).sort((a, b) => b.z - a.z)[0]?.key || null };
  }

  /** the chosen thing, or the nearest of a kind that it is in @param {string} name */
  function nearest(name) {
    for (let id = state.chosen; id !== null; id = tree.up(id)) {
      if (kind(tree.thing(id)) === name) return id;
    }
    return null;
  }
}

export { BAR, HEAD, defineShell, resolve };
