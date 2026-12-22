// What the note editor, the chord editor and the transforms window share (ui-editor*.spl, ui-modals-b.spl, ui-modals-d.spl):
// their menus, the small pictures of what a tool does, the mode chooser and the chord's keyboard. The notes' own keys are
// in note-keys.js. spl-ui.js hands over the Studio once: S88Editors.host({ui, song, ...}).
(function (root) {
'use strict';
const K = root.S88Kit, h = K.h, doc = root.document, SVG = 'http://www.w3.org/2000/svg';
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @type {any} */ let S = null;
const act = a => S.dispatchAction(a, null, null);

function mk(tag, attrs, ...kids) {
  const el = doc.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

// ---- the menus: what is done now and then, by name and with its picture
const doing = (label, icon, a) => ({ label, icon, onSelect: () => act(a) });
/** the pattern in the editor, or null while its cell is empty */
function pattern() { const ed = S.ui.editor, tr = ed && S.song().tracks[ed.track]; return tr && ed.pat >= 0 ? tr.patterns[ed.pat] : null; }
const drums = () => S.song().tracks[S.ui.editor.track].mode === 3;
/** an action that reads the selection runs on every note: the pattern menu says "pattern" and means it */
const whole = (label, icon, a) => ({ label, icon, onSelect: () => { S.ui.editor.sel = []; act(a); } });

const MENUS = {
  ne_len() {
    const pat = pattern(), len = pat ? pat.len || 16 : S.ui.editor.draft_len || S.barSteps();
    const bars = [1, 2, 4, 8].map(n => [n, S.barSteps() * n]).filter(([, st]) => st <= 256);
    return bars.map(([n, st]) => ({ label: st + ' steps (' + n + (n === 1 ? ' bar)' : ' bars)'), radio: true, active: st === len, onSelect: () => act({ do: 'set_editor_len', steps: st }) }))
      .concat([doing('Half as long', 'noteShorten', { do: 'set_editor_len', mult: 0.5 }), doing('Twice as long', 'noteLengthen', { do: 'set_editor_len', mult: 2 })]);
  },
  ne_pat() {
    const d = drums(), T = kind => ({ do: 'ne_transform', kind });
    return [
      doing('Duplicate the pattern', 'dup', { do: 'ne_dup_pattern' }),
      { label: 'Select every note', icon: 'noteAll', onSelect: () => { const p = pattern(); S.ui.editor.sel = p ? p.notes.map((_, i) => i) : []; S.render(); } },
      whole('Quantize: onto the steps', 'noteQuantise', T('quantize')),
      whole('Humanize: a little uneven', 'mg:HUMANIZE', T('humanize')),
      whole('Reverse', 'noteReverse', T('reverse')),
      ...(d ? [] : [whole('Legato: each note to the next', 'noteTie', T('legato')),
        whole('Up an octave', 'noteOctaveUp', { do: 'ne_transpose', semi: 12 }), whole('Down an octave', 'noteOctaveDown', { do: 'ne_transpose', semi: -12 })]),
      whole('Make a Sub', 'sub', { do: 'ne_sub_from_sel' }),
      doing('Clear the pattern', 'trash', { do: 'ne_clear_pattern' }),
    ];
  },
  ne_sel() {
    const d = drums(), T = kind => ({ do: 'ne_transform', kind }), small = root.innerWidth <= 768;
    return [
      ...(small ? [doing('Delete', 'trash', { do: 'ne_del_selected' }), doing('Duplicate', 'noteCopy', { do: 'ne_dup_notes' }),
        doing('A step earlier', 'noteEarlier', { do: 'ne_nudge', delta: -1 }), doing('A step later', 'noteLater', { do: 'ne_nudge', delta: 1 }),
        ...(d ? [] : [doing('Up a semitone', 'noteRaise', { do: 'ne_transpose', semi: 1 }), doing('Down a semitone', 'noteLower', { do: 'ne_transpose', semi: -1 })]),
        doing('Louder', 'noteVelocity', { do: 'ne_sel_set', field: 'v', delta: 12 }), doing('Softer', 'noteVelocity', { do: 'ne_sel_set', field: 'v', delta: -12 }),
        doing('Longer', 'noteLengthen', { do: 'ne_sel_set', field: 'l', delta: 1 }), doing('Shorter', 'noteShorten', { do: 'ne_sel_set', field: 'l', delta: -1 })] : []),
      ...(d ? [] : [doing('Up an octave', 'noteOctaveUp', { do: 'ne_transpose', semi: 12 }), doing('Down an octave', 'noteOctaveDown', { do: 'ne_transpose', semi: -12 })]),
      doing('Split each in half', 'noteSplit', { do: 'ne_split' }),
      doing('Join into one', 'noteJoin', { do: 'ne_join' }),
      doing('Quantize: onto the steps', 'noteQuantise', T('quantize')),
      doing('Humanize: a little uneven', 'mg:HUMANIZE', T('humanize')),
      doing('Reverse', 'noteReverse', T('reverse')),
      ...(d ? [] : [doing('Legato: each note to the next', 'noteTie', T('legato'))]),
      doing('Make a Sub round them', 'sub', { do: 'ne_sub_from_sel' }),
      { label: 'Select nothing', icon: 'noteNone', onSelect: () => { S.ui.editor.sel = []; S.render(); } },
      ...(small ? [{ label: 'Whole pattern', children: MENUS.ne_pat() }] : []),
    ];
  },
  ne_drum_row(a) {
    const pad = a.pad | 0, pat = pattern(), tr = S.song().tracks[S.ui.editor.track], bit = m => ((tr[m] | 0) >> pad) & 1;
    const plen = (pat && pat.len) || 16, own = (pat && pat.padSteps && pat.padSteps[pad]) || 0;
    return [
      { label: bit('padMute') ? 'Unmute' : 'Mute', icon: 'mute', onSelect: () => act({ do: 'ne_drum_mute', pad }) },
      { label: bit('padSolo') ? 'Solo off' : 'Solo', icon: 'solo', onSelect: () => act({ do: 'ne_drum_solo', pad }) },
      { label: 'Loop length', children: [plen, 3, 4, 5, 6, 7, 8, 10, 12, 16, 24, 32].filter((n, i, l) => l.indexOf(n) === i && n <= Math.max(plen, 4)).map(n => ({
        label: n === plen ? 'The whole pattern' : n + ' steps', radio: true, active: (own || plen) === n, onSelect: () => act({ do: 'ne_drum_pad_len', pad, val: n }) })) },
      { label: 'Spread evenly', children: [2, 3, 4, 5, 6, 7, 8, 9, 11, 13].filter(n => n <= (own || plen)).map(n => ({ label: n + ' hits', onSelect: () => act({ do: 'ne_drum_pad_euclid', pad, hits: n }) })) },
      doing('Fill every step', 'fill', { do: 'ne_drum_pad_fill', pad }),
      doing('Clear the row', 'trash', { do: 'ne_drum_pad_clear', pad }),
    ];
  },
  tf_track() {
    return S.song().tracks.map((tr, i) => ({ label: tr.name || 'T' + (i + 1), radio: true, active: S.ui.tf && S.ui.tf.track === i, onSelect: () => act({ do: 'tf_set_track', track: i }) }));
  },
};

// ---- a note's own values: the lane shows one of them for every note, and each note shows and sets its own
const FIELD = { v: [1, 127, 100], p: [0, 100, 100], o: [-50, 50, 0], r: [1, 8, 1] };
const fit = (f, x) => clamp(Math.round(x), FIELD[f][0], FIELD[f][1]);
const said = (f, x) => (f === 'p' ? x + '%' : f === 'r' ? x + 'x' : (f === 'o' && x > 0 ? '+' : '') + x);
/** a value on its note, before the page is drawn again */
function showValue(i, f, x) {
  const el = doc.querySelector('.ne-note[data-note-idx="' + i + '"]'); if (!el || !FIELD[f]) return;
  const [lo, hi] = FIELD[f]; el.style.setProperty('--v', String(f === 'v' ? x / 127 : (x - lo) / (hi - lo)));
  if (f === 'v') { el.style.setProperty('--lv', String(x / 127)); el.classList.toggle('is-pale', x < 114); }
  const num = el.querySelector('.ne-note-num'); if (num) num.textContent = said(f, x);
  const stem = doc.querySelector('.ne-adj-stem[data-note-idx="' + i + '"]'), bar = stem && stem.querySelector('.ne-adj-bar'), txt = stem && stem.querySelector('.ne-adj-val');
  if (bar) bar.style.height = (f === 'p' ? x : f === 'o' ? clamp(Math.abs(x) * 1.6, 4, 90) : f === 'r' ? (x - 1) / 7 * 85 + 15 : x / 127 * 100) + '%';
  if (txt) txt.textContent = said(f, x);
}
/** a drag on a note: up is more (timing: to the right is later). A selected note takes the rest of the selection with it */
function dragValue(e, spec, follow) {
  const ed = S.ui.editor, pat = pattern(), i0 = spec.note_idx; if (!pat || !pat.notes[i0]) return;
  e.preventDefault(); e.stopPropagation();
  const f = FIELD[spec.mode] ? spec.mode : 'v', sel = (ed.sel || []).filter(i => pat.notes[i]), those = sel.includes(i0) ? sel : [i0], from = new Map(those.map(i => [i, Number(pat.notes[i][f] ?? FIELD[f][2])]));
  const merge = 'noteval:' + f + ':' + Date.now(), x0 = e.clientX, y0 = e.clientY, per = { v: 1, p: 1, o: 1, r: 1 / 14 }[f]; let by = 0;
  ed.sel = those;
  for (const i of those) { const el = doc.querySelector('.ne-note[data-note-idx="' + i + '"]'); if (el) el.classList.add('is-held'); }
  const move = ev => {
    const next = Math.round((f === 'o' ? ev.clientX - x0 : y0 - ev.clientY) * per * (ev.shiftKey ? .25 : 1)); if (next === by) return; by = next;
    const ops = S.E.setNotes(S.song(), ed.track, ed.pat, those, (nt, i) => ({ [f]: fit(f, from.get(i) + by) }));
    if (ops.length) S.dispatchQuiet(ops, { label: 'NOTE ' + f.toUpperCase(), merge });
    for (const i of those) showValue(i, f, fit(f, from.get(i) + by));
    const read = doc.querySelector('.ne-adj-readout'); if (read) read.textContent = said(f, fit(f, from.get(i0) + by));
  };
  follow(e, move, () => { const n = pattern().notes[i0]; if (root.S88.flush) root.S88.flush(); if (n && f === 'v') S.previewNote(ed.track, n.n | 0, 200, n.v ?? 100); S.render(); });
}

// ---- one action of our own: a value for every selected note
function run(a, ev, el) {
  const ed = S.ui.editor, pat = pattern();
  if (a.do !== 'ne_sel_set' || !pat) return;
  const sel = (ed.sel || []).filter(i => pat.notes[i]); if (!sel.length) return;
  const f = a.field === 'l' || FIELD[a.field] ? a.field : 'v', was = f === 'l' ? 1 : FIELD[f][2], steps = pat.len || 16;
  const mean = sel.reduce((t, i) => t + Number(pat.notes[i][f] ?? was), 0) / sel.length;
  const by = a.delta != null ? Number(a.delta) : Number(el ? el.value : a.value) - mean; // (they keep their differences)
  if (!Number.isFinite(by)) return;
  const ops = S.E.setNotes(S.song(), ed.track, ed.pat, sel, nt => { const x = Number(nt[f] ?? was) + by;
    return f === 'l' ? { l: clamp(Math.round(x * 100) / 100, 0.05, Math.max(1, steps - (nt.s | 0))) } : { [f]: fit(f, x) }; });
  const say = { label: f === 'l' ? 'NOTE LENGTH' : 'NOTE ' + f.toUpperCase(), merge: 'selset:' + f + ':' + sel.join() };
  if (!ops.length) return;
  if (a.quiet) S.dispatchQuiet(ops, say); else { S.Doc.dispatch(ops, say); S.render(); }
}

// ---- folds that open over the page
doc.addEventListener('pointerdown', ev => {
  if (ev.target.closest('.raw-deep-menu')) return;
  for (const d of doc.querySelectorAll('.ed-pop[open]')) if (!d.contains(ev.target)) d.open = false;
}, true);
root.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape' || doc.querySelector('.raw-deep-menu')) return;
  const d = doc.querySelector('.ed-pop[open]'); if (!d) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const had = d.contains(doc.activeElement); d.open = false;
  if (had) d.querySelector('summary').focus();
}, true);

// ---- pictures
/** @typedef {{ s: number, l: number, n: number, v?: number, ghost?: boolean }} Bit */
const FOUR = [[0, 0], [2, 2], [4, 1], [6, 4]].map(([s, n]) => ({ s, l: 1.6, n, v: 1 }));
/** what a transform does to four notes: near enough to tell them apart, not the engine's own arithmetic @returns {Bit[]} */
function transformed(op, args) {
  const v = Number((args && args.v) ?? 1), N = FOUR.map(n => ({ ...n })), up = Math.sign(v) || 1, each = f => N.map((n, i) => ({ ...n, ...f(n, i) })), P = N.map(n => n.n);
  switch (op) {
    case 'slice': case 'ratchet': { const k = clamp(v, 2, 4); return N.flatMap(n => Array.from({ length: k }, (_, i) => ({ ...n, s: n.s + i * 2 / k, l: 1.5 / k }))); }
    case 'stacc': return each(() => ({ l: v > .9 ? 2.2 : v > .1 ? .8 : .35 }));
    case 'legato': case 'tie': return each(() => ({ l: 2 }));
    case 'dot': return each((n, i) => ({ s: [0, 3, 4, 7][i], l: [2.7, .8, 2.7, .8][i] }));
    case 'stretch': return v > 1 ? N.slice(0, 2).map(n => ({ ...n, s: n.s * 2, l: 3.4 })) : [0, 4].flatMap(o => N.map(n => ({ ...n, s: o + n.s / 2, l: .7 })));
    case 'shift': return each(n => ({ s: mod(n.s + up, 8) }));
    case 'swing': return each((n, i) => ({ s: n.s + (i % 2 ? .8 : 0), l: 1.1 }));
    case 'human': return each((n, i) => ({ s: Math.max(0, n.s + [.2, -.4, .5, -.2][i]), l: 1.2, v: [1, .6, .8, .5][i] }));
    case 'quant': return each(() => ({ l: 1.2 }));
    case 'warp': return each(n => ({ s: 8 * Math.pow(n.s / 8, v), l: 1 }));
    case 'trans': case 'chroma': return each(n => ({ n: n.n + up }));
    case 'oct': return each(n => ({ n: n.n + 3 * up }));
    case 'harm': return N.concat(N.map(n => ({ ...n, n: n.n + (v === 1 ? 4 : 2) })), v === 4 ? N.map(n => ({ ...n, n: n.n + 4 })) : []);
    case 'invert': return each(n => ({ n: 4 - n.n }));
    case 'widen': return each(n => ({ n: 2 + (n.n - 2) * (v > 1 ? 1.7 : .5) }));
    case 'fold': return each(n => ({ n: n.n % 3 }));
    case 'snap': case 'penta': return each(n => ({ n: 2 * Math.round(n.n / 2) }));
    case 'pedal': return [{ s: 0, l: 7.6, n: -1, v: 1 }, ...N];
    case 'glide': return each(n => ({ l: 2.2 }));
    case 'rev': return each(n => ({ s: 6 - n.s }));
    case 'revp': return each((n, i) => ({ n: P[3 - i] }));
    case 'rotp': return each((n, i) => ({ n: P[mod(i - up, 4)] }));
    case 'sortup': return each((n, i) => ({ n: P.slice().sort((a, b) => a - b)[i] }));
    case 'sortdn': return each((n, i) => ({ n: P.slice().sort((a, b) => b - a)[i] }));
    case 'shuffle': return each((n, i) => ({ n: [2, 4, 0, 1][i] }));
    case 'keepevery': case 'dropevery': case 'simplify': case 'sparse': return N.map((n, i) => ({ ...n, ghost: i % 2 === 1 }));
    case 'dense': return N.concat(N.map(n => ({ ...n, s: n.s + 1, l: .7 })).slice(0, 3)).map(n => ({ ...n, l: .8 }));
    case 'dedupe': return N.map((n, i) => ({ ...n, ghost: i === 2 }));
    case 'palin': return [0, 1, 2, 3, 3, 2, 1, 0].map((k, i) => ({ s: i, l: .8, n: P[k], v: 1 }));
    case 'echo': case 'canon': return N.slice(0, 2).flatMap(n => [0, 1, 2].map(k => ({ ...n, s: n.s * 2 + k * 1.2, l: .9, v: 1 - k * .33 })));
    case 'strum': return [0, 1, 2, 3].map(i => ({ s: 1 + i * .7, l: 6 - i * .7, n: up > 0 ? i * 1.3 : 4 - i * 1.3, v: 1 }));
    case 'accent': return each((n, i) => ({ v: i % 2 ? .4 : 1 }));
    case 'velRamp': return each((n, i) => ({ n: 2, v: up > 0 ? .25 + i * .25 : 1 - i * .25 }));
    case 'prob': return N.map((n, i) => ({ ...n, ghost: v < 60 ? i % 2 === 1 : i === 2 }));
    case 'frag': { const k = args && args.part === 'tail' ? 2 : 0; return [0, 4].flatMap(o => [k, k + 1].map((j, i) => ({ ...N[j], s: o + i * 2 }))); }
    case 'seqs': return [0, 1].flatMap(o => [0, 1].map(i => ({ s: o * 4 + i * 2, l: 1.6, n: P[i] + 2 - o * 1.4, v: 1 })));
    case 'liquid': return each((n, i) => ({ l: [1.8, 1.3, .8, .4][i] }));
    case 'passing': return N.concat([1, 3, 5].map((s, i) => ({ s, l: .8, n: (P[i] + P[i + 1]) / 2, v: .5 }))).map(n => ({ ...n, l: .8 }));
    case 'neighbor': return N.flatMap(n => [{ ...n, l: .6 }, { ...n, s: n.s + .7, l: .5, n: n.n + 1 }, { ...n, s: n.s + 1.3, l: .5 }]);
    case 'trill': return Array.from({ length: 10 }, (_, i) => ({ s: i * .8, l: .6, n: i % 2 ? 3 : 1.6, v: 1 }));
    case 'arp': return [0, 2, 4, 2, 0, 2, 4, 2].map((n, i) => ({ s: i, l: .8, n, v: 1 }));
    case 'loop': return [0, 2, 4, 6].flatMap(o => [0, 1].map(i => ({ s: o + i, l: .8, n: P[i], v: 1 })));
  }
  return N;
}
/** what the box's notes do when it is made twice as long */
const RESIZE = { crop: [[0, 1], [1, 2], [2, 0]], tile: [[0, 1], [1, 2], [2, 0], [4, 1], [5, 2], [6, 0]], stretch: [[0, 1], [2, 2], [4, 0]] };
function picture(s) {
  const w = s.w || 40, H = s.h || 16, svg = mk('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, 'aria-hidden': 'true' });
  /** @type {Bit[]} */ let bits;
  if (s.what === 'sub') {
    svg.append(mk('rect', { x: .5, y: .5, width: w - 1, height: H - 1, fill: 'none', stroke: 'currentColor' }));
    svg.append(mk('path', { d: `M${w / 2} 1V${H - 1}`, stroke: 'currentColor', 'stroke-dasharray': '2 2' }));
    bits = RESIZE[s.key].map(([x, n]) => ({ s: x, l: s.key === 'stretch' ? 1.7 : .8, n: n * 1.6 }));
  } else bits = transformed(s.key, s.args);
  const lo = Math.min(-.2, ...bits.map(b => b.n)), hi = Math.max(4.2, ...bits.map(b => b.n)), y = n => 2 + (H - 6) * (1 - (n - lo) / (hi - lo));
  for (const b of bits) svg.append(mk('rect', { x: (2 + b.s * (w - 4) / 8).toFixed(1), y: y(b.n).toFixed(1), width: Math.max(1.4, Math.min(8 - b.s, b.l) * (w - 4) / 8 - .4).toFixed(1), height: 2.6,
    fill: b.ghost ? 'none' : 'currentColor', stroke: b.ghost ? 'currentColor' : null, 'stroke-width': b.ghost ? .6 : null, opacity: b.v != null && b.v < 1 ? b.v : null }));
  return svg;
}
const drawPic = (el, s) => el.replaceChildren(picture(s));
K.define('ed-pic', { mount: drawPic, update: drawPic });

// ---- a chord on a small keyboard
const WHITE = [0, 2, 4, 5, 7, 9, 11];
function drawKeys(el, s) {
  const notes = (s.notes || []).map(Number), lo = Math.floor((notes.length ? s.lo ?? Math.min(...notes) : 48) / 12) * 12, top = notes.length ? s.hi ?? Math.max(...notes) : 60, octaves = clamp(Math.floor(top / 12) - lo / 12 + 1, 2, 5); // (lo, hi: the same keyboard on every row)
  const kw = 7, H = 26, w = octaves * 7 * kw, on = new Set(notes), svg = mk('svg', { viewBox: `0 0 ${w + 1} ${H}`, width: w + 1, height: H, role: 'img', 'aria-label': s.label ? 'Notes ' + s.label : 'No notes' });
  const key = (m, x, y, kW, kH, black) => svg.append(mk('rect', { x: x + .5, y: y + .5, width: kW, height: kH, class: (black ? 'ed-k-b' : 'ed-k-w') + (on.has(m) ? ' on' : '') }));
  for (let o = 0; o < octaves; o++) WHITE.forEach((pc, i) => key(lo + o * 12 + pc, (o * 7 + i) * kw, 0, kw, H - 1, false));
  for (let o = 0; o < octaves; o++) [1, 3, 6, 8, 10].forEach((pc, i) => key(lo + o * 12 + pc, (o * 7 + [1, 2, 4, 5, 6][i]) * kw - 2.5, 0, 5, 15, true));
  el.replaceChildren(svg);
}
K.define('ed-keys', { mount: drawKeys, update: drawKeys });

// ---- the mode: its notes, and where they lie on the circle of fifths
const steps = name => (root.S88 && root.S88.SCALES && root.S88.SCALES[name]) || [];
function ring(key, name, size) {
  const svg = mk('svg', { viewBox: '-20 -20 40 40', width: size, height: size, 'aria-hidden': 'true' }), has = new Set(steps(name));
  for (let i = 0; i < 12; i++) { // slot 0, at the top, is the root; the rest by fifths
    const a = (i * 30 - 90) * Math.PI / 180, inside = has.has(mod(i * 7, 12));
    svg.append(mk('circle', { cx: (14.5 * Math.cos(a)).toFixed(1), cy: (14.5 * Math.sin(a)).toFixed(1), r: i === 0 ? 4.6 : 3.3, class: i === 0 ? 'ed-ring-root' : inside ? 'ed-ring-in' : 'ed-ring-out' }));
  }
  return svg;
}
const notesOf = s => name => steps(name).map(st => s.names[mod(s.key + st, 12)]).join(' ');
function drawMode(el, s, api) {
  const was = el.querySelector('details'), notes = notesOf(s);
  const fold = h('details.ed-pop.up', { open: was && was.open });
  const say = 'Mode: ' + s.names[s.key] + ' ' + s.value.toLowerCase() + ', ' + notes(s.value);
  fold.append(h('summary.ed-pop-sum.ed-mode-sum', { 'aria-label': say, title: 'The mode: which notes the song uses' }, ring(s.key, s.value, 34),
    h('span.ed-mode-txt', null, h('strong', null, s.names[s.key] + ' ' + s.value), h('span', null, notes(s.value)))));
  fold.append(h('div.ed-pop-body.ed-modes.k-rove', { role: 'listbox', 'aria-label': 'Mode' }, s.modes.map(m => h('button.ed-mode-opt', { role: 'option', 'aria-selected': String(m === s.value), 'aria-label': m.toLowerCase() + ', ' + notes(m),
    onclick: () => { fold.open = false; fold.querySelector('summary').focus(); if (m !== s.value) api.act({ do: 'cof_set_scale', scale: m }); } },
    ring(s.key, m, 34), h('span.ed-mode-txt', null, h('strong', null, m), h('span', null, notes(m)))))));
  const held = el.contains(doc.activeElement);
  el.replaceChildren(fold); K.rove(fold.lastChild);
  if (held) fold.querySelector('summary').focus();
}
K.define('ed-mode', { mount: drawMode, update: drawMode });

root.S88Editors = { host: s => { S = s; if (root.S88NoteKeys) root.S88NoteKeys.host(s, { pattern, drums, act }); }, menu: (name, a) => (MENUS[name] ? MENUS[name](a || {}) : null), run, dragValue, showValue, fit, transformed };
})(window);
