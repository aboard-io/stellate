// The lines and groups of a SUB, drawn over the note editor's grid and made by hand there (docs/machine/song.md 19.1).
// A line goes from one note to another: drag it, or choose one note and then the other, by pointer or by keyboard.
// Drawing the same line again takes it away. A group's notes are chosen the same way, in the order they play.
// SPL places the drawing with kit: {name: "sub-lines", k, on, kind, group, notes, lines, groups, ...} (ui-editor-grid.spl).
// Defines window.S88SubLines: view(pattern), what the grid is told, and act(action, host), the actions of the strip.
(function (root) {
'use strict';
const NS = 'http://www.w3.org/2000/svg', doc = root.document, K = root.S88Kit;
const mk = (tag, attrs) => { const el = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, String(v)); return el; };
const KINDS = { play: ['PLAYS', 'PLAY'], stop: ['PLAYS', 'STOP'], fill: ['RESTS', 'PLAY'], hush: ['RESTS', 'STOP'] };
const SAYS = { play: 'plays when this one plays', stop: 'stops when this one plays', fill: 'plays when this one rests', hush: 'stops when this one rests' };
const kindOf = l => Object.keys(KINDS).find(k => KINDS[k][0] === l.when && KINDS[k][1] === l.then) || 'play';

/** for each SUB of a pattern: its shown notes, lines and groups, a note by its place in the pattern's list */
function view(p) {
  const E = root.S88Edits, at = n => p.notes.indexOf(n);
  return (p.subs || []).map((u, k) => ({
    inside: p.notes.flatMap((n, i) => (E.subInside(u, n) ? [i] : [])),
    lines: E.subLines(p, k).map(l => ({ from: at(l.from), to: at(l.to), kind: kindOf(l) })),
    groups: E.subGroups(p, k).map(g => ({ g: g.g, how: g.how, n: g.n, notes: g.notes.map(at) })),
  }));
}

// ---- drawing: the notes are where the page has put them, so a drum grid that stretches needs nothing more
function boxes(el) {
  const grid = el.closest('.ne-grid'), o = el.getBoundingClientRect(), out = new Map(); if (!grid) return out;
  for (const n of grid.querySelectorAll('.ne-note[data-note-idx]')) { const r = n.getBoundingClientRect(); out.set(Number(n.dataset.noteIdx), { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, name: n.getAttribute('aria-label') || '' }); }
  return out;
}
const mid = b => [b.x + Math.min(b.w / 2, 14), b.y + b.h / 2];
/** a curve from one note to another, ending at the edge it comes to */
function curve(a, b) {
  const [x0, y0] = mid(a), [x2, y2] = mid(b), up = Math.max(12, Math.min(48, Math.abs(x2 - x0) * .25)), ends = x2 >= x0 ? b.x - 1 : b.x + b.w + 1, side = Math.abs(x2 - x0) < 8;
  if (a === b) return `M${x0} ${a.y}c-14 -22 22 -22 8 -2`;
  return side ? `M${x0} ${y0}C${x0 - 26} ${y0} ${x2 - 26} ${y2} ${b.x - 1} ${y2}` : `M${x0} ${y0}C${x0 + (x2 - x0) * .3} ${y0 - up} ${x2 - (x2 - x0) * .3} ${y2 - up} ${ends} ${y2}`;
}
function draw(el) {
  const s = el._kitSpec, st = el._lines, at = boxes(el), svg = mk('svg', { class: 'nl-svg', 'aria-hidden': 'true' }), id = 'nl' + s.k; st.at = at;
  const defs = mk('defs'); for (const k of ['play', 'stop']) { const m = mk('marker', { id: id + k, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }); m.append(mk('path', { d: k === 'stop' ? 'M6 0V8' : 'M0 0L8 4L0 8Z', class: 'nl-tip is-' + k })); defs.append(m); }
  svg.append(defs);
  const marks = [];
  for (const g of s.groups || []) {
    const l = g.notes.map(i => at.get(i)).filter(Boolean); if (!l.length) continue;
    if (g.how === 'IN TURN' && l.length > 1) svg.append(mk('path', { d: 'M' + l.map(b => mid(b).map(v => v.toFixed(1)).join(' ')).join('L'), class: 'nl-turn' + (s.group === g.g && s.kind === 'group' && s.on ? ' is-now' : '') }));
    g.notes.forEach((i, n) => { const b = at.get(i); if (b) marks.push(K.h('span.nl-mark', { 'aria-hidden': 'true', style: { left: b.x + 'px', top: b.y + 'px' } }, String.fromCharCode(64 + g.g) + (g.how === 'IN TURN' ? n + 1 : ''))); });
  }
  for (const l of s.lines || []) { const a = at.get(l.from), b = at.get(l.to); if (a && b) svg.append(mk('path', { d: curve(a, b), class: 'nl-line is-' + l.kind, 'marker-end': `url(#${id}${l.kind === 'stop' || l.kind === 'hush' ? 'stop' : 'play'})` })); }
  st.live = mk('path', { class: 'nl-live is-' + (s.kind || 'play') }); svg.append(st.live);
  const was = doc.activeElement && el.contains(doc.activeElement) ? doc.activeElement.dataset.i : null;
  const mine = s.on && s.kind === 'group' ? ((s.groups || []).find(g => g.g === s.group) || { notes: [] }).notes : [];
  const hits = !s.on ? [] : (s.notes || []).filter(i => at.has(i)).map(i => { const b = at.get(i), into = (s.lines || []).filter(l => l.to === i).length;
    return K.h('button.nl-hit' + (st.from === i ? '.is-from' : ''), { 'data-i': i, 'aria-pressed': String(st.from === i || mine.includes(i)), 'aria-label': b.name + (into ? ', ' + into + (into > 1 ? ' lines' : ' line') + ' to it' : ''),
      title: s.kind === 'group' ? 'Add this note to the group, or take it out' : st.from == null ? 'Drag to the note that ' + SAYS[s.kind || 'play'] : 'Draw the line to this note', style: { left: b.x + 'px', top: b.y + 'px', width: Math.max(12, b.w) + 'px', height: b.h + 'px' } }); });
  el.classList.toggle('is-on', !!s.on); el.replaceChildren(svg, ...marks, ...hits);
  if (was != null) { const b = el.querySelector('.nl-hit[data-i="' + was + '"]'); if (b) b.focus(); }
}
const soon = el => { cancelAnimationFrame(el._lines.raf); el._lines.raf = requestAnimationFrame(() => { if (el.isConnected) draw(el); }); };
const hitAt = (el, ev) => { const o = el.getBoundingClientRect(), x = ev.clientX - o.left, y = ev.clientY - o.top; for (const i of el._kitSpec.notes || []) { const b = el._lines.at.get(i); if (b && x >= b.x - 5 && x <= b.x + Math.max(12, b.w) + 5 && y >= b.y - 3 && y <= b.y + b.h + 3) return i; } return null; };

function press(el, ev, api) { // a drag from a note: to another (a line), or over several (a group)
  const hit = ev.target.closest('.nl-hit'), s = el._kitSpec, st = el._lines; ev.stopPropagation(); if (!hit || ev.button) return;
  const from = Number(hit.dataset.i), path = [from]; let far = false;
  const o = el.getBoundingClientRect(), xy = e => [e.clientX - o.left, e.clientY - o.top];
  const move = e => {
    if (!far && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 5) return; far = true;
    const over = hitAt(el, e), group = s.kind === 'group'; if (group && over != null && !path.includes(over)) path.push(over);
    const pts = (group ? path : [from]).map(i => mid(st.at.get(i))), end = !group && over != null ? mid(st.at.get(over)) : xy(e);
    st.live.setAttribute('d', 'M' + pts.concat([end]).map(p => p.join(' ')).join('L'));
  };
  const up = e => {
    root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); st.live.removeAttribute('d');
    if (!far || e.type !== 'pointerup') return;
    st.dragged = true; setTimeout(() => { st.dragged = false; }, 0); st.from = null;
    const to = hitAt(el, e);
    if (s.kind === 'group') api.act({ do: 'ne_lines_group', notes: path, add: true }); else if (to != null && to !== from) api.act({ do: 'ne_lines_draw', from, to });
    soon(el);
  };
  root.addEventListener('pointermove', move); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
}
function choose(el, ev, api) { // a click, a tap or the keyboard: one note, then the other
  const hit = ev.target.closest('.nl-hit'), s = el._kitSpec, st = el._lines; ev.stopPropagation(); if (!hit || st.dragged) return;
  const i = Number(hit.dataset.i);
  if (s.kind === 'group') return api.act({ do: 'ne_lines_group', notes: [i] });
  if (st.from == null) st.from = i; else { const from = st.from; st.from = null; if (from !== i) api.act({ do: 'ne_lines_draw', from, to: i }); }
  soon(el);
}
K.define('sub-lines', {
  mount(el, s, api) {
    el._lines = { from: null, at: new Map(), raf: 0, live: null, dragged: false, see: root.ResizeObserver ? new ResizeObserver(() => soon(el)) : null };
    el.onpointerdown = ev => press(el, ev, api); el.onclick = ev => choose(el, ev, api);
    el.onkeydown = ev => { if (ev.key === 'Escape' && el._lines.from != null) { ev.stopPropagation(); el._lines.from = null; soon(el); } else if (ev.key === 'Enter' || ev.key === ' ') ev.stopPropagation(); };
    if (el._lines.see) el._lines.see.observe(el); soon(el);
  },
  update(el) { if (!el._kitSpec.on) el._lines.from = null; soon(el); },
  drop(el) { cancelAnimationFrame(el._lines.raf); if (el._lines.see) el._lines.see.disconnect(); el.onpointerdown = el.onclick = el.onkeydown = null; },
});

// ---- the strip's actions, and the two above. host: {song, ed (the editor's state), send(ops, label), say(text), render}
function act(a, host) {
  const E = root.S88Edits, { ed } = host, s = host.song, t = ed.track, p = ed.pat, q = p >= 0 && s.tracks[t] ? s.tracks[t].patterns[p] : null, subs = (q && q.subs) || [], k = Math.max(0, Math.min(subs.length - 1, ed.sel_sub || 0));
  const where = i => [q.notes[i].s, q.notes[i].n], what = a.do.slice(9), groups = q ? E.subGroups(q, k) : [], now = groups.find(g => g.g === ed.line_group);
  if (what === 'mode') { const on = ed.tool !== 'lines' && subs.length > 0; if (on) ed.before_lines = ed.tool; ed.tool = on ? 'lines' : ed.before_lines && ed.before_lines !== 'sub' ? ed.before_lines : 'draw'; ed.line_kind = ed.line_kind || 'play'; if (!now) ed.line_group = groups[0] ? groups[0].g : 1; return host.render(); }
  if (what === 'kind') { ed.line_kind = a.kind; return host.render(); }
  if (what === 'pick') { ed.line_group = Number(a.g); ed.line_kind = 'group'; return host.render(); }
  if (!subs.length) return;
  if (what === 'draw') {
    const [when, then] = KINDS[ed.line_kind] || KINDS.play, was = E.subLines(q, k).find(l => q.notes.indexOf(l.from) === a.from && q.notes.indexOf(l.to) === a.to), same = was && was.when === when && was.then === then;
    host.send(E.setLine(s, t, p, k, where(a.from), where(a.to), same ? null : { when, then }), same ? 'NO LINE' : 'LINE');
  } else if (what === 'group') {
    const g = ed.line_group || E.freeGroup(q, k) || 1, have = now ? now.notes.map(n => q.notes.indexOf(n)) : [], notes = a.add ? have.filter(i => !a.notes.includes(i)).concat(a.notes) : have.includes(a.notes[0]) ? have.filter(i => i !== a.notes[0]) : have.concat(a.notes);
    ed.line_group = g; host.send(notes.length ? E.setGroup(s, t, p, k, g, { how: now ? now.how : 'RANDOM', n: now ? now.n : 1, notes: notes.map(where) }) : E.ungroup(s, t, p, k, g), 'GROUP');
  } else if (what === 'new') { const g = E.freeGroup(q, k); if (g) { ed.line_group = g; ed.line_kind = 'group'; } else host.say('A Sub has up to 8 groups'); }
  else if (what === 'how') host.send(E.setGroup(s, t, p, k, ed.line_group || 1, { how: a.how }), 'GROUP PICKS');
  else if (what === 'count') host.send(E.setGroup(s, t, p, k, ed.line_group || 1, { n: Math.max(1, Math.min(now ? now.notes.length : 1, (now ? now.n : 1) + a.delta)) }), 'GROUP PICKS');
  else if (what === 'ungroup') host.send(E.ungroup(s, t, p, k, ed.line_group || 1), 'UNGROUP');
  else if (what === 'clear') { const lines = E.subLines(q, k); let d = s; const ops = []; for (const n of new Set(lines.map(l => l.to))) { const o = E.clearLines(d, t, p, k, [n.s, n.n]); ops.push(...o); d = root.S88Ops.applyAll(d, o); } host.send(ops, 'NO LINES'); }
  host.render();
}
root.S88SubLines = { view, act, KINDS };
})(typeof window !== 'undefined' ? window : globalThis);
