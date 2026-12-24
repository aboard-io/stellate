// News and company on the map. Same window units and measure as scene.js. MIT
(function (root) {
'use strict';
const grounds = { paper: '#f4f3ee', white: '#ffffff', black: '#000000' };
const first = ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#56b4e9', '#d55e00', '#f0e442', '#000000'];
const channels = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function luminance(c) {
  const a = channels(c).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
  return .2126 * a[0] + .7152 * a[1] + .0722 * a[2];
}
function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
// Keep roster order independent of arrival order. Move only as far towards
// ink as the rounded sRGB bytes require. Words on the flag always use ink.
function color(index, ground = 'paper') {
  const bg = grounds[ground], h = (index - first.length) * 137.507764 / 30;
  const base = first[index] || hex([0, 8, 4].map(n => {
    const k = (n + h) % 12;
    return 128 - 96 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  }));
  const a = channels(base), end = ground === 'black' ? 255 : 0;
  for (let i = 0; i < 100; ++i) {
    const c = hex(a.map(v => v + (end - v) * i / 100));
    if (contrast(c, bg) >= 4.5) return c;
  }
  return hex([end, end, end]);
}
const right = s => s.x + s.w, bottom = s => s.y + s.h;
const hits = (a, b) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const rect = (id, x, y, w, h, color, r = 0) => ({ op: 'rect', id, x, y, w, h, color, r, a: 1 });
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();

// list is the scene's actual list, including pinned headings. Shown alone
// cannot tell where a wrapped name ended. Return a replacement list for scopes
// and the additions separately for hosts which draw those in a second pass.
function build(shown, win, o) {
  const { list, measure, people = [], doing = [], presence = [], notes = [], joined = [],
    found, calm = 'lit', ground = 'paper', quiet, now } = o;
  const u = clamp(o.u || 1, 1, 4), bg = grounds[ground], ink = ground === 'black' ? '#ffffff' : '#111111';
  const nodes = new Map(shown.map(s => [s.id, s])), hidden = new Set(), pale = new Set();
  const match = new Set(found?.ids), top = o.top || 0, marks = [], ops = [], blocked = [];
  const roster = new Map(people.map((p, i) => [p.id, { name: p.name, i }]));
  const others = new Set([...doing, ...presence].map(e => e.who));
  for (const id of [...others].sort()) if (!roster.has(id)) roster.set(id, { name: id, i: roster.size });
  const colors = new Map();
  function paint(i) {
    if (!colors.has(i)) colors.set(i, color(i, ground));
    return colors.get(i);
  }
  const owner = q => nodes.has(q.id) ? q.id : q.id?.replace(/ (chosen|line|head)$/, '');
  const base = [];
  if (found && calm !== 'only') {
    for (const s of shown) {
      if (calm === 'sparse' && (pale.has(s.up) || hidden.has(s.up))) hidden.add(s.id);
      else if (!match.has(s.id) && !(found.under[s.id] > 0)) pale.add(s.id);
    }
  }
  for (const q of list) {
    const id = owner(q);
    if (hidden.has(id)) continue;
    if (pale.has(id)) {
      if (calm === 'sparse') {
        if (q.op === 'rect' && q.id === id) base.push({ ...q, color: bg, a: 1 }, { ...q, r: -2, color: ink, a: 1 });
        continue;
      }
      // Wash the field only. Fading the letters would lose their contrast.
      if (q.op === 'rect') {
        const b = channels(bg);
        base.push({ ...q, color: hex(channels(q.color).map((v, i) => .1 * v + .9 * b[i])) });
      } else if (q.op === 'text') base.push({ ...q, color: ink, a: 1 });
      else base.push(q);
    } else base.push(q);
    if (q.op === 'text') {
      const pad = 4 * u;
      blocked.push({ x: q.x - pad, y: q.y - q.size - pad,
        w: measure(q.text, q.weight) * q.size + 2 * pad, h: 1.35 * q.size + 2 * pad });
    }
  }
  let more = 0, missed = 0;
  const clear = r => r.x >= 0 && r.y >= top && right(r) <= win.w && bottom(r) <= win.h &&
    !blocked.some(b => hits(r, b));
  const masked = id => hidden.has(id) || (calm === 'sparse' && pale.has(id));
  function commit(kind, id, parts, boxes) {
    marks.push({ kind, id, boxes }); blocked.push(...boxes); ops.push(...parts);
  }
  // One flag (including its pin, pointer or changed lines) spends one place.
  // If even the initials collide, count it in the bar instead of moving a name.
  function flag(s, kind, label, hue, point, edit, weight = 1) {
    if (!s || marks.length >= 24) { ++more; return; }
    if (masked(s.id)) return;
    const id = s.id, size = 12 * u, h = 22 * u, pad = 4 * u;
    const left = Math.max(0, s.x), y0 = Math.max(top, s.y);
    const x1 = Math.min(win.w, right(s)), y1 = Math.min(win.h, bottom(s));
    const who = kind === 'worker' || point;
    const labels = who ? [...new Set([label, initials(label)])] : [label];
    for (const text of labels) {
      const width = Math.ceil(measure(text, 600) * size), w = width + 24 * u;
      const x = x1 - w, y = y1 - h;
      const places = point ? [[point.x, point.y], [point.x - w, point.y], [point.x, point.y - h], [point.x - w, point.y - h]]
        : [[x, y0], [left, y0], [x, y], [left, y]];
      for (let [a, b] of places) {
        if (point) { a = clamp(a, 0, win.w - w); b = clamp(b, top, win.h - h); }
        else if (a < left || b < y0 || a + w > x1 || b + h > y1) continue;
        const box = { x: a, y: b, w, h };
        if (!clear(box)) continue;
        const boxes = [box], parts = [rect(id, a, b, w, h, ink), rect(id, a + u, b + u, w - 2 * u, h - 2 * u, bg)];
        const bar = (dx, dy, dw, dh, r) => parts.push(rect(id, a + dx * u, b + dy * u, dw * u, dh * u, hue, r && r * u));
        if (kind === 'note') { bar(8, 9, 2, 10); bar(4, 3, 10, 10, 5); }
        else if (kind === 'changed') {
          bar(4, 7, 11, 3);
          bar(4, 13, 11, 3);
        } else if (kind === 'in' || kind === 'out') {
          const d = kind === 'in' ? 3 : 8, stroke = clamp(weight, 2, 12);
          for (let j = 0; j < 12; j += d + 2) bar(4 + j, 11 - stroke / 2, Math.min(d, 12 - j), stroke);
        } else if (point) {
          const dx = point.x < a + w / 2 ? 1 : -1, dy = point.y < b + h / 2 ? 1 : -1;
          for (let j = 0; j < 4; ++j) {
            const len = (8 - 2 * j) * u;
            const px = dx > 0 ? a + u : a + w - u - len, py = dy > 0 ? b + (1 + j * 2) * u : b + h - (3 + j * 2) * u;
            parts.push(rect(id, px, py, len, 2 * u, hue));
          }
          if (kind === 'edge') bar(dx > 0 ? 5 : w / u - 15, 10, 10, 3);
        } else if (kind === 'worker') {
          bar(2, 2, 14, 4); bar(2, 2, 4, 14);
        } else bar(4, 6, 10, 10, kind === 'found' ? 0 : 5);
        parts.push({ op: 'text', id, x: a + (point && point.x >= a + w / 2 ? pad : 19 * u),
          y: b + 15 * u, size, weight: 600, text, most: width, role: 'note', color: ink, a: 1 });
        if (edit && edit.from != null && s.size > 0) {
          const t = s.y + s.h * edit.from / s.size, end = s.y + s.h * ((edit.to ?? edit.from) + 1) / s.size;
          const band = { x: left, y: Math.max(y0, t), w: x1 - left, h: Math.min(y1, Math.max(end, t + 4 * u)) - Math.max(y0, t) };
          // Leave holes in a changed line for pinned headings, labels and flags.
          if (band.h > 0) {
            let spans = [[left, x1]];
            for (const q of [box, ...blocked]) if (hits(q, band)) {
              spans = spans.flatMap(([l, r]) => [[l, Math.min(r, q.x)], [Math.max(l, right(q)), r]])
                .filter(([l, r]) => r - l >= 4 * u);
            }
            for (const [l, r] of spans) {
              boxes.push({ ...band, x: l, w: r - l });
              parts.push(rect(id, l, band.y, r - l, band.h, bg),
                rect(id, l, band.y + band.h / 4, r - l, band.h / 2, hue));
            }
          }
        }
        commit(kind, id, parts, boxes); return;
      }
    }
    // On a small face there may be room only for the folded corner.
    if (kind === 'worker' && x1 - left >= 16 * u && y1 - y0 >= 16 * u) {
      const x = x1 - 16 * u, box = { x, y: y0, w: 16 * u, h: 16 * u };
      if (clear(box)) {
        commit(kind, id, [rect(id, x, y0, box.w, box.h, bg),
          rect(id, x + 2 * u, y0 + 2 * u, 12 * u, 4 * u, hue),
          rect(id, x + 10 * u, y0 + 2 * u, 4 * u, 12 * u, hue)], [box]);
        return;
      }
    }
    ++more;
  }
  const counts = new Map();
  for (const m of o.company || []) {
    const s = nodes.get(m.id);
    const hint = o.details?.get(m);
    const who = m.kind === 'doing' || m.kind === 'person';
    const label = who && hint ? hint.label : String(m.n);
    const kind = m.kind === 'doing' ? 'worker' : m.kind;
    const point = s && m.kind === 'person' && hint ? {
      x: s.x + (hint.point?.x ?? .5) * s.w,
      y: s.y + (hint.point?.y ?? .5) * s.h
    } : null;
    flag(s, kind, label, m.color, point, hint?.edit);
  }
  function roll(id, kind, n = 1) {
    const s = nodes.get(id) || nodes.get(o.ancestor?.(id));
    if (!s) { more += n; return; }
    const key = kind + ' ' + s.id, old = counts.get(key);
    counts.set(key, { s, kind, n: n + (old?.n || 0) });
  }
  // Silence is measured by the caller's clock. A supplied end takes precedence
  // over the two-minute lifetime of an edit with no further report.
  const active = doing.filter(e => now == null || now >= e.at &&
    now < (e.until ?? (e.verb === 'edit' ? e.at + 120000 : Infinity)));
  if (quiet) missed = active.length + presence.length;
  else {
    for (const p of presence) {
      const id = p.point?.id || p.locked || p.view?.id, s = nodes.get(id) || o.locate?.(id);
      if (!s) { ++more; continue; }
      const x = s.x + (p.point?.x ?? .5) * s.w, y = s.y + (p.point?.y ?? .5) * s.h;
      const point = { x: clamp(x, 0, win.w), y: clamp(y, top, win.h) };
      const person = roster.get(p.who);
      flag(s, x === point.x && y === point.y ? 'pointer' : 'edge', person.name, paint(person.i), point);
    }
    for (const e of active) {
      const s = nodes.get(e.id), person = roster.get(e.who);
      if (!s || !s.near && (s.more & 1)) roll(e.id, 'news');
      else {
        const edit = e.verb === 'edit' && e;
        let hue = paint(person.i);
        if (edit && now != null && !o.still) {
          // Fade the colour towards ink, never the sign towards its backing.
          const t = clamp((now - e.at) / 120000, 0, 1), end = channels(ink);
          hue = hex(channels(hue).map((v, i) => v + t * (end[i] - v)));
        }
        flag(s, 'worker', person.name, hue, null, edit);
      }
    }
  }
  for (const n of notes) if (!n.deleted_at && !n.resolved_at) roll(n.on, 'note');
  if (found) for (const s of shown) if (!s.near && found.under[s.id] > 0) roll(s.id, 'found', found.under[s.id]);
  for (const { s, kind, n } of counts.values()) flag(s, kind, String(n), ink);
  for (const dir of ['in', 'out']) {
    const ends = joined.filter(e => e.dir === dir).sort((a, b) => b.n - a.n);
    more += Math.max(0, ends.length - 12);
    for (const j of ends.slice(0, 12)) flag(nodes.get(j.id), dir, dir + ' ' + j.n, paint(dir === 'in' ? 0 : 5), null, null, j.n);
  }
  return { list: base.concat(ops), ops, marks, more, missed };
}
const api = { grounds, color, build };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88AtlasMarks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
