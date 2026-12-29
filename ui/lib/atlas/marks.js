// @ts-check
// News and company on the map. Same window units and measure as scene.js. MIT
import { hex as channels, mix, ratio, text as hex } from './src/look/color.js';
import { lookNamed } from './src/look/compile.js';
import { default as first } from './src/themes/people.js';
/** @typedef {import('./index.js').Op} Op */
/** @typedef {import('./index.js').Doing} Doing */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {import('./src/core/walk.js').Shown} Shown */
/** its name, or a look (src/look/compile.js) @typedef {string | import('./src/look/compile.js').Look} Ground */
/** what a flag stands for @typedef {'worker' | 'news' | 'running' | 'note' | 'found' | 'person' | 'pointer' | 'edge' | 'changed' | 'talking' | 'in' | 'out'} Kind */
/** a flag, and all the ground that it takes @typedef {{ kind: Kind, id: string, boxes: Rect[] }} Mark */
/** What is said of a thing, counted already (people-view.js). talk: how many of them talk. label: all of it in words
 * @typedef {{ kind: Exclude<Kind, 'worker'> | 'doing', id: string, n: number, color?: string | null | undefined, talk?: number | undefined, label?: string | undefined }} Company */
/** list: the scene's marks. u: type times larger. ancestor: what is drawn in place of a thing that is not. locate: where one is that is out of sight.
 * quiet: nobody is shown. still: colors do not fade. now: ms, by the clock of the caller
 * @typedef {{ list: readonly Op[], measure: (text: string, weight: number) => number, u?: number | undefined, top?: number | undefined, ground?: Ground | undefined,
 *   people?: readonly { id: string }[] | undefined, doing?: readonly Doing[] | undefined, presence?: readonly import('./index.js').Presence[] | undefined,
 *   notes?: readonly Pick<import('./index.js').Note, 'on' | 'deleted_at' | 'resolved_at'>[] | undefined, joined?: readonly Pick<import('./index.js').Joined, 'id' | 'dir' | 'n'>[] | undefined,
 *   found?: { ids: Iterable<string, unknown, unknown>, under: Readonly<Record<string, number>> } | null | undefined, calm?: import('./index.js').Calm | undefined, quiet?: boolean | undefined, still?: boolean | undefined, now?: number | undefined,
 *   company?: readonly Company[] | undefined, details?: ReadonlyMap<Company, { edit?: Doing | undefined }> | undefined,
 *   ancestor?: ((id: string) => string | undefined) | undefined, locate?: ((id: string) => Shown | null | undefined) | undefined }} Asked */
/** @typedef {(x: number, y: number, w: number, h: number, color: string, r?: number) => void} Bar */
/** the grounds that a setting names */
const grounds = { paper: lookNamed('paper').colors.ground, white: lookNamed('white').colors.ground, black: lookNamed('black').colors.ground };
// Keep roster order independent of arrival order. Move only as far towards
// ink as the rounded sRGB bytes require. Words on the pill always use ink.
/** @param {number} index @param {Ground} [ground] @returns {string} */
function color(index, ground = 'paper') {
  const look = lookNamed(ground), bg = look.colors.ground, h = (index - first.length) * 137.507764 / 30;
  const base = first[index] || hex([0, 8, 4].map(n => {
    const k = (n + h) % 12;
    return 128 - 96 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  }));
  const a = channels(base), end = look.dark ? 255 : 0;
  for (let i = 0; i < 100; ++i) {
    const c = hex(a.map(v => v + (end - v) * i / 100));
    if (ratio(c, bg) >= 4.5) return c;
  }
  return hex([end, end, end]);
}
const right = (/** @type {Rect} */ s) => s.x + s.w, bottom = (/** @type {Rect} */ s) => s.y + s.h;
const hits = (/** @type {Rect} */ a, /** @type {Rect} */ b) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);
const clamp = (/** @type {number} */ n, /** @type {number} */ lo, /** @type {number} */ hi) => Math.min(hi, Math.max(lo, n));
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {string} color @param {number} [r] @returns {Op} */
const rect = (id, x, y, w, h, color, r = 0) => ({ op: 'rect', id, x, y, w, h, color, r, a: 1 });
/** 9 s, 5 min, 2 h 10 min, 4 days 11 h @param {number} ms */
function howLong(ms) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60), days = Math.floor(h / 24);
  if (min < 1) return Math.floor(ms / 1000) + ' s';
  if (h < 1) return min + ' min';
  if (days < 1) return h + ' h ' + min % 60 + ' min';
  return days + (days > 1 ? ' days ' : ' day ') + h % 24 + ' h';
}
/** @param {Pick<Doing, 'at' | 'verb' | 'what' | 'branch'>} d @param {number} now */
function program(d, now) {
  const ms = Math.max(0, now - d.at);
  const age = howLong(ms);
  const status = d.verb === 'run' ? 'running ' + age : d.what;
  return status + (d.branch ? ' · ' + d.branch : '');
}

/** @type {Partial<Record<Kind, [one: string, many: string]>>} */
const nouns = {
  worker: ['edit', 'edits'], news: ['edit', 'edits'], note: ['note', 'notes'],
  person: ['person', 'people'], pointer: ['person', 'people'], edge: ['person', 'people'],
  changed: ['change', 'changes']
};

// The renderer has rounded rectangles. Lay overlapping round nibs along short diagonals.
/** @param {Kind} kind @param {Bar} bar @param {string} ink @param {string} bg @param {number} weight */
function sign(kind, bar, ink, bg, weight) {
  /** @param {number} x @param {number} y @param {number} dx @param {number} dy @param {number} width @param {string} [color] */
  function stroke(x, y, dx, dy, width, color = ink) {
    const steps = Math.ceil(Math.hypot(dx, dy) * 1.5);
    const r = width / 2;
    for (let i = 0; i <= steps; i++) {
      bar(x + dx * i / steps - r, y + dy * i / steps - r, width, width, color, r);
    }
  }
  if (kind === 'worker' || kind === 'news') {
    stroke(8.5, 13.5, 7, -7, 4.8);
    stroke(7, 15, -1.5, 1.5, 2);
    stroke(12, 6, 4, 4, 1.3, bg);
  } else if (kind === 'running') {
    bar(4, 4, 15, 15, ink, 7.5);
    bar(6, 6, 11, 11, bg, 5.5);
    bar(10.5, 7, 2, 5, ink);
    bar(10.5, 11, 5, 2, ink);
  } else if (kind === 'note') {
    bar(5, 5, 14, 10, ink, 3);
    bar(6.7, 6.7, 10.6, 6.6, bg, 1.5);
    stroke(8, 14, 0, 3, 1.6);
    stroke(8, 17, 4, -3, 1.6);
  } else if (kind === 'changed') {
    stroke(6, 11, 4, 4, 2.4);
    stroke(10, 15, 8, -9, 2.4);
  } else if (kind === 'talking') {
    // (a smaller person, and beside them the bars of a voice: known without its colour or its word)
    bar(5, 5.5, 4.6, 4.6, ink, 2.3);
    bar(3, 11.3, 8.6, 6, ink, 3);
    bar(3, 14.3, 8.6, 3, ink);
    bar(13, 8.5, 1.5, 6, ink, .7);
    bar(15.7, 5.5, 1.5, 12, ink, .7);
  } else if (kind === 'person' || kind === 'pointer' || kind === 'edge') {
    bar(9, 4, 6, 6, ink, 3);
    bar(5.5, 11.5, 13, 7, ink, 3.5);
    bar(5.5, 15, 13, 2, ink);
    bar(5.5, 17, 13, 2, bg);
  } else if (kind === 'in' || kind === 'out') {
    const d = kind === 'in' ? 3 : 8, thick = clamp(weight, 2, 12);
    for (let j = 0; j < 12; j += d + 2) {
      bar(5 + j, 11 - thick / 2, Math.min(d, 12 - j), thick, ink);
    }
  } else bar(6, 6, 10, 10, ink);
}

// list is the scene's actual list, including pinned headings. Shown alone
// cannot tell where a wrapped name ended. Return a replacement list for scopes
// and the additions separately for hosts which draw those in a second pass.
/** @param {readonly Shown[]} shown @param {{ w: number, h: number }} win @param {Asked} o
 * @returns {{ list: Op[], ops: Op[], marks: Mark[], more: number, missed: number }} */
function build(shown, win, o) {
  const { list, measure, people = [], doing = [], presence = [], notes = [], joined = [],
    found, calm = 'lit', ground = 'paper', quiet, now } = o;
  const u = clamp(o.u || 1, 1, 4), { ground: bg, ink } = lookNamed(ground).colors;
  const nodes = new Map(shown.map(s => [s.id, s]));
  /** @type {Set<string>} */ const hidden = new Set();
  /** @type {Set<string>} */ const pale = new Set();
  /** @type {Mark[]} */ const marks = [];
  /** @type {Op[]} */ const ops = [];
  /** @type {Rect[]} */ const blocked = [];
  const match = new Set(found?.ids), top = o.top || 0;
  const roster = new Map(people.map((p, i) => [p.id, i]));
  const others = new Set([...doing, ...presence].map(e => e.who));
  for (const id of [...others].sort()) if (!roster.has(id)) roster.set(id, roster.size);
  /** @type {Map<string, string>} */ const colors = new Map();
  /** the color of one, by the place in the roster */
  function paint(/** @type {string} */ who) {
    let c = colors.get(who);
    if (!c) colors.set(who, c = color(/** @type {number} */ (roster.get(who)), ground));
    return c;
  }
  /** whose a mark is, or '' @param {Op} q */
  const owner = q => { const id = 'id' in q && q.id || ''; return nodes.has(id) ? id : id.replace(/ (chosen|line|head)$/, ''); };
  /** @type {Op[]} */ const base = [];
  /** @type {Map<string, Rect>} */ const faces = new Map();
  /** @type {Map<string, number>} */ const headers = new Map();
  const below = (/** @type {string} */ id, /** @type {number} */ y) => headers.set(id, Math.max(headers.get(id) ?? -Infinity, y));
  if (found && calm !== 'only') {
    for (const s of shown) {
      if (calm === 'sparse' && s.up !== null && (pale.has(s.up) || hidden.has(s.up))) hidden.add(s.id);
      else if (!match.has(s.id) && !((found.under[s.id] ?? 0) > 0)) pale.add(s.id);
    }
  }
  for (const q of list) {
    const id = owner(q);
    if (hidden.has(id)) continue;
    if (pale.has(id)) {
      if (calm === 'sparse') {
        if (q.op === 'rect' && q.id === id) {
          base.push({ ...q, color: bg, a: 1 }, { ...q, line: 2, color: ink, a: 1 });
        }
        continue;
      }
      // Wash the field only. Fading the letters would lose their contrast.
      if (q.op === 'rect') {
        base.push({ ...q, color: mix(q.color, bg, .9) });
      } else if (q.op === 'text') base.push({ ...q, color: ink, a: 1 });
      else base.push(q);
    } else base.push(q);
    if (q.op === 'rect' && q.id === id && nodes.has(id)) faces.set(id, q);
    if (q.op === 'rect' && q.id === id + ' head') {
      below(id, bottom(q) + 4);
      blocked.push(q);
    }
    if (q.op === 'sign') blocked.push({ x: q.x, y: q.y, w: q.size, h: q.size });
    if (q.op === 'text') {
      const pad = 4 * u;
      const box = { x: q.x - pad, y: q.y - q.size - pad,
        w: measure(q.text, q.weight) * q.size + 2 * pad, h: 1.35 * q.size + 2 * pad };
      blocked.push(box);
      if (q.role !== 'line') below(id, bottom(box));
    }
  }
  let more = 0, missed = 0;
  const clear = (/** @type {Rect} */ r) => r.x >= 0 && r.y >= top && right(r) <= win.w && bottom(r) <= win.h &&
    !blocked.some(b => hits(r, b));
  const masked = (/** @type {string} */ id) => hidden.has(id) || (calm === 'sparse' && pale.has(id));
  function commit(/** @type {Kind} */ kind, /** @type {string} */ id, /** @type {Op[]} */ parts, /** @type {Rect[]} */ boxes) {
    marks.push({ kind, id, boxes }); blocked.push(...boxes); ops.push(...parts);
  }
  /** edit: the lines that are worked on. point: where in the window one is, who is not in it
   * @param {Shown | null | undefined} s @param {Kind} kind @param {string} label @param {string | null | undefined} hue @param {{ x: number, y: number } | null} point
   * @param {{ from?: number | undefined } | null | undefined} edit @param {number} [weight] @param {number} [talk] @param {string} [detail] */
  function flag(s, kind, label, hue, point, edit, weight = 1, talk = 0, detail = '') {
    if (!s || marks.length >= 24) { ++more; return; }
    if (masked(s.id)) return;
    const id = s.id, size = 12 * u, h = 22 * u;
    // The painted face is inset from its layout cell. Stay inside both it and the window.
    const face = faces.get(id) || s;
    const left = Math.max(0, face.x) + 4, x1 = Math.min(win.w, right(face)) - 4;
    const y0 = Math.max(top, face.y) + 4, y1 = Math.min(win.h, bottom(face)) - 4;
    const word = nouns[kind]?.[label === '1' ? 0 : 1];
    const long = word && (u >= 1.4 || s.w >= 150);
    const voice = !talk ? [] : [label === '1' ? 'talking' : `${label} ${word}, ${talk} talking`];
    const choices = long ? [...voice, label + ' ' + word, label] : [label];
    if (detail) choices.unshift(detail, detail.split(' · ')[0] ?? '', label + ' running');
    for (const text of choices) {
      const width = Math.ceil(measure(text, 600) * size);
      const dot = kind === 'worker' && hue && hue !== ink && width + 36 * u <= x1 - left;
      const w = width + (dot ? 36 : 28) * u;
      const head = Math.min(s.head || 0, 34 * u);
      let x = x1 - w, y = Math.max(y0, s.y + head + 4, headers.get(id) || 0);
      if (kind === 'in' || kind === 'out') {
        // Keep connection counts separate from the people at the right.
        x = left;
        y = y0 + (kind === 'out' ? h + 4 : 0);
        if (x + w > x1 || y + h > y1) continue;
      } else if (kind === 'edge' && point) {
        // A locator for someone outside the viewport has no visible face.
        x = clamp(point.x, 0, win.w - w);
        y = clamp(point.y, top, win.h - h);
        if (!clear({ x, y, w, h })) y = clamp(point.y - h, top, win.h - h);
      } else if (x < left || y + h > y1) continue;
      const box = { x, y, w, h };
      if (!clear(box)) continue;
      /** @type {Op[]} */ const parts = [
        rect(id, x, y, w, h, ink, h / 2),
        rect(id, x + 1.5, y + 1.5, w - 3, h - 3, bg, h / 2 - 1.5)
      ];
      const boxes = [box];
      /** @type {Bar} */ const bar = (dx, dy, dw, dh, color, r = 0) => void
        parts.push(rect(id, x + dx * u, y + dy * u, dw * u, dh * u, color, r * u));
      if (dot && hue) bar(w / u - 12, 8.5, 5, 5, hue, 2.5);
      sign(talk ? 'talking' : kind, bar, ink, bg, weight);
      parts.push({ op: 'text', id, x: x + 21 * u, y: y + 15 * u, size, weight: 600,
        text, most: width, role: 'note', color: ink, a: 1 });
      if (edit && edit.from != null && s.size > 0) {
        const t = s.y + s.h * edit.from / s.size;
        // Leave a gap at each word. Reserve the visible strokes with the flag
        // so later marks cannot cover them either.
        const y = Math.max(y0, t), h = Math.min(3 * u, y1 - y);
        const stroke = { x: left, y, w: x1 - left, h };
        const gaps = [...blocked, box].filter(b => hits(stroke, b)).sort((a, b) => a.x - b.x);
        let start = left;
        const line = hue || ink;
        function drawTo(/** @type {number} */ end) {
          if (h <= 0 || end <= start) return;
          boxes.push({ x: start, y, w: end - start, h });
          parts.push(rect(id, start, y, end - start, h, line));
        }
        for (const gap of gaps) {
          drawTo(gap.x);
          start = Math.max(start, right(gap));
        }
        drawTo(x1);
      }
      below(id, bottom(box) + 4);
      commit(kind, id, parts, boxes);
      return;
    }
    ++more;
  }
  /** @type {Map<string, { s: Shown, kind: Kind, n: number, detail: string }>} */ const counts = new Map();
  for (const m of o.company || []) {
    const kind = m.kind === 'doing' ? 'worker' : m.kind;
    flag(nodes.get(m.id), kind, String(m.n), m.color, null, o.details?.get(m)?.edit, 1, m.talk, m.label);
  }
  function roll(/** @type {string} */ id, /** @type {Kind} */ kind, n = 1, detail = '') {
    const s = nodes.get(id) || nodes.get(o.ancestor?.(id) ?? '');
    if (!s) { more += n; return; }
    const key = kind + ' ' + s.id, old = counts.get(key);
    n += old?.n || 0;
    if (kind === 'running' && (!detail || n > 1)) detail = n + ' running';
    counts.set(key, { s, kind, n, detail });
  }
  // Silence is measured by the caller's clock. A supplied end takes precedence
  // over the two-minute lifetime of an edit with no further report.
  const active = doing.filter(e => e.kind === 'program' ? e.verb === 'run'
    : now == null || now >= e.at && now < (e.until ?? (e.verb === 'edit' ? e.at + 120000 : Infinity)));
  if (quiet) missed = active.length + presence.length;
  else {
    for (const p of presence) {
      const id = p.point?.id || p.locked || p.view?.id, s = id === undefined ? undefined : nodes.get(id) || o.locate?.(id);
      if (!s) { ++more; continue; }
      const x = s.x + (p.point?.x ?? .5) * s.w, y = s.y + (p.point?.y ?? .5) * s.h;
      const point = { x: clamp(x, 0, win.w), y: clamp(y, top, win.h) };
      flag(s, x === point.x && y === point.y ? 'pointer' : 'edge', '1', paint(p.who), point, null);
    }
    for (const e of active) {
      const s = nodes.get(e.id);
      if (e.kind === 'program') roll(e.id, 'running', 1, s && program(e, now ?? Date.now()));
      else if (e.verb !== 'edit') roll(e.id, 'person');
      else if (!s || !s.near && (s.more & 1)) roll(e.id, 'news');
      else {
        let hue = paint(e.who);
        if (now != null && !o.still) {
          // Fade the colour towards ink, never the sign towards its backing.
          const t = clamp((now - e.at) / 120000, 0, 1), end = channels(ink);
          hue = hex(channels(hue).map((v, i) => v + t * (/** @type {number} */ (end[i]) - v)));
        }
        flag(s, 'worker', '1', hue, null, e);
      }
    }
  }
  for (const n of notes) if (!n.deleted_at && !n.resolved_at) roll(n.on, 'note');
  if (found) for (const s of shown) {
    const n = found.under[s.id];
    if (!s.near && n && n > 0) roll(s.id, 'found', n);
  }
  for (const { s, kind, n, detail } of counts.values()) {
    flag(s, kind, String(n), ink, null, null, 1, 0, detail);
  }
  for (const dir of /** @type {const} */ (['in', 'out'])) {
    const ends = joined.filter(e => e.dir === dir).sort((a, b) => b.n - a.n);
    more += Math.max(0, ends.length - 12);
    for (const j of ends.slice(0, 12)) {
      flag(nodes.get(j.id), dir, dir + ' ' + j.n, ink, null, null, j.n);
    }
  }
  return { list: base.concat(ops), ops, marks, more, missed };
}
export { grounds, color, build, program };
