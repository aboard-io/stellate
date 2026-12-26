// CHORDS, as a room: the chords of the chosen part, large. Along the top they stand on their beats, and under them, on the same
// beats, every note of each with a line to where it goes in the next. Below are three pictures of where to go: the circle of fifths,
// the lattice of thirds and fifths (the Tonnetz), and the chords that fit. The chord in hand is lit in all three, and a press on any
// does the same thing: hears it, changes the chord to it, or adds it after. Every change is a chord.*, prog.* or track.follow command.
// The theory is S88Chords (ui/os/music/theory.js): here is only the drawing. Fills S88Rooms.made.harmony.
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, O = window.S88Ops, H = window.S88Chords, P = window.S88Plain, { h, icon, choice, menu } = P, S = () => M.song, mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NS = 'http://www.w3.org/2000/svg', INK = '#3566bf', VOICES = ['#a93a38', '#b8740a', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80'];
const s = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v === true ? '' : v); e.append(...kids.flat(2).filter(x => x != null && x !== false)); return e; };
/** the place a kind of chord has in the pictures: a major, a minor or a diminished triad */
const FAMILY = { MIN: 'MIN', M7: 'MIN', M6: 'MIN', MIN9: 'MIN', DIM: 'DIM', M7B5: 'DIM' }, family = q => FAMILY[q] || 'MAJ';
const KIND = window.S88L10n.table(() => ({
  MAJ: msg('harmony-kind-major'),
  MIN: msg('harmony-kind-minor'),
  7: '7',
  MAJ7: msg('harmony-kind-major-7'),
  M7: msg('harmony-kind-minor-7'),
  DIM: msg('harmony-kind-dim'),
  M7B5: msg('harmony-kind-half-dim'),
  AUG: msg('harmony-kind-aug'),
  SUS2: msg('harmony-kind-sus-2'),
  SUS4: msg('harmony-kind-sus-4'),
  6: '6',
  M6: msg('harmony-kind-minor-6'),
  9: '9',
  ADD9: msg('harmony-kind-add-9'),
  MIN9: msg('harmony-kind-minor-9'),
  11: '11',
  13: '13',
  5: msg('harmony-kind-fifth')
}));
const FOLLOW = window.S88L10n.table(() => ([
  msg('harmony-follow-as-written'),
  msg('harmony-follow-in-the-scale'),
  msg('harmony-follow-by-semitones'),
  msg('harmony-follow-chord-notes')
]));
/** a mark that is pressed: by mouse, touch or keyboard */
const pressed = (e, go) => { e.addEventListener('click', go); e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); go(ev); } }); return e; };

window.S88Rooms.made.harmony = async (el, g) => {
  await window.S88Rooms.need('room-harmony.css');
  const st = { i: 0, does: 'add', more: false }; let tick = 0, lit = -2;
  const act = g.act, scene = () => g.sceneAt(g.U.k) || {}, pi = () => Math.max(0, S().progs.findIndex(x => x.id === scene().prog)), prog = () => S().progs[pi()], list = () => (prog() || { chords: [] }).chords, now = () => list()[st.i];
  const rootOf = ch => H.rootPc(ch, S()), name = ch => g.chordName(ch), same = (a, b) => !!a && !!b && rootOf(a) === rootOf(b) && family(a.q) === family(b.q);
  /** the numeral a chord is read by: small for a minor one */
  const numeral = ch => { const d = String(ch.deg || H.chordAt(H.place(ch, S()), S()).deg), m = family(ch.q || (/^[b#]?[iv]/.test(d) ? 'MIN' : 'MAJ')); return d.replace(/[ivIV]+/, x => m === 'MAJ' ? x.toUpperCase() : x.toLowerCase()) + (m === 'DIM' ? '\u00b0' : ''); };
  /** a chord on a pitch class, written as a degree of the key, so that it moves with the key */
  const on = (pc, q) => { const [x, y] = H.latticeOf(mod(pc - (S().key || 0), 12)); return { ...H.chordAt({ at: [x, y, 0] }, S()), q, inv: 0 }; };
  const fits = ch => !A.chordFit(S(), ch).outside.length;
  const pick = i => { st.i = clamp(i, 0, Math.max(0, list().length - 1)); act('chord.select', { p: pi(), i: st.i }); g.paint(); };
  /** what a press on a chord of the pictures does */
  const take = ch => { const c = now(), p = pi();
    if (st.does === 'hear' || !prog()) return g.hearChord(ch);
    if (st.does === 'set' && c) { const n = { deg: ch.deg, q: ch.q, inv: 0, beats: c.beats }; if (c.addBass) n.addBass = 1; if (c.pedal) n.pedal = c.pedal; g.hearChord(n); act('prog.chords', { p, chords: list().map((x, i) => i === st.i ? n : x) }); return; }
    const at = c ? st.i : -1; st.i = at + 1; act('chord.add', { p, i: at, chord: { deg: ch.deg, q: ch.q, inv: 0, beats: c ? c.beats : 4 } }); };

  // ================================================================= the bar
  const looping = () => A.chordLoop.on() && A.chordLoop.p() === pi();
  const uses = () => S().sections.map((_, k) => k).filter(k => (g.sceneAt(k) || {}).prog === (prog() || {}).id);
  /** these chords for this part alone, as the drawer does it */
  const own = () => { const E = window.S88Edits, q = S(), k = g.U.k, sc = scene(); let n = q.progs.length + 1; while (q.progs.some(x => x.id === 'p' + n)) n++; const un = q.sections.filter(x => x.scene === sc.id).length > 1 ? E.unlinkSection(q, k) : [], id = un.length ? un[1].value : sc.id, at = un.length ? q.scenes.length : E.sceneIndex(q, id);
    if (g.edit(un.concat(O.insert(['progs'], q.progs.length, { ...O.clone(prog()), id: 'p' + n }), O.set(['scenes', at, 'prog'], 'p' + n)), 'OWN CHORDS')) g.say(msg('harmony-only-changes-now', { part: g.secName(k) })); };
  const known = e => { const sets = A.chordSets(S()).filter(x => x.seqs.length); menu(e.currentTarget, sets.flatMap(x => [{ head: g.nice(x.name) }, ...x.seqs.slice(0, 24).map(q => ({ label: g.nice(q.name), note: q.chords.slice(0, 5).map(numeral).join(' ') + (q.chords.length > 5 ? '\u2026' : ''), go: () => { st.i = 0; act('prog.chords', { p: pi(), chords: O.clone(q.chords) }); g.hearChord(q.chords[0]); } }))]), { label: msg('harmony-known-progressions') }); };
  const select = (label, k, items, at, set) => { const e = h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': k, onchange: () => set(e.value) }, items.map(([v, t]) => h('option', { value: v, selected: String(v) === String(at) }, t))); return e; };
  const barEl = () => { const q = S(), u = uses(), many = u.length > 1; let n = {};
    const bar = h('div', { class: 'rbar pairs' }, window.S88Rooms.title(msg('harmony-chords')), select(msg('harmony-part'), 'h-part', q.sections.map((_, k) => { const t = g.secName(k); n[t] = (n[t] || 0) + 1; return [k, t + (n[t] > 1 ? ' ' + n[t] : '')]; }), g.U.k, v => { g.U.k = +v; A.U.arrange.at = +v; st.i = 0; A.chordLoop.stop(); g.paint(); }),
      select(msg('harmony-key'), 'h-key', M.NOTE_NAMES.map((t, i) => [i, t]), q.key || 0, v => act('song.modulate', { key: +v, scale: q.scale })), select(msg('harmony-scale'), 'h-scale', M.SCALE_NAMES.map(t => [t, g.nice(t)]), q.scale || 'MAJOR', v => act('song.modulate', { key: q.key || 0, scale: v })),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'h-loop', 'aria-pressed': String(looping()), disabled: !list().length, onclick: () => { if (g.playing()) g.play(); act('prog.loop', { p: pi() }); g.paint(); } }, icon('loop', 16), looping() ? msg('harmony-stop') : msg('harmony-hear-them-round')), h('span', { class: 'sp' }),
      h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'known', 'aria-haspopup': 'menu', onclick: known }, msg('harmony-known-progressions'), icon('down', 13)), many && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'own', title: msg('harmony-these-chords-play-in-places-this', { count: u.length }), onclick: own }, msg('harmony-different-chords-for', { part: g.secName(g.U.k) })));; bar.querySelector('.pl-pick').classList.add('whole'); window.S88Rooms.pairs(bar); return bar; };

  // ================================================================= the chords along time, and where each voice goes
  const VH = 156;
  /** which note of the next chord each note goes to: the smallest moves, none crossing where the two have as many */
  const lead = (a, b) => a.length === b.length ? a.map((_, i) => [i, i]) : a.length > b.length ? a.map((n, i) => [i, b.reduce((m, x, j) => Math.abs(x - n) < Math.abs(b[m] - n) ? j : m, 0)]) : b.map((n, j) => [a.reduce((m, x, i) => Math.abs(x - n) < Math.abs(a[m] - n) ? i : m, 0), j]);
  const line = () => {
    const L = list(), p = pi(), total = L.reduce((a, c) => a + c.beats, 0) || 1, V = H.voiced(L, S()), all = V.flatMap(v => v.notes), lo = Math.min(...all) - 2, hi = Math.max(...all) + 2, y = n => (hi - n) / (hi - lo) * (VH - 14) + 7, thick = clamp((VH - 14) / (hi - lo) - 1, 4, 9), starts = L.map((_, i) => L.slice(0, i).reduce((a, c) => a + c.beats, 0)), pc = b => (b / total * 100).toFixed(3) + '%';
    const wide = Math.max(1, L.length) * 74, inner = h('div', { class: 'h-time', style: { 'min-width': wide + 'px' } }), row = h('div', { class: 'h-row', role: 'group', 'aria-label': msg('harmony-chords-along-the-part') });
    L.forEach((c, i) => {
      const b = h('button', { type: 'button', class: 'h-ch' + (i === st.i ? ' on' : ''), 'data-k': 'ch' + i, 'data-i': i, 'aria-pressed': String(i === st.i), 'aria-label': msg('harmony-beats', { chord: name(c), numeral: numeral(c), count: c.beats }), title: msg('harmony-drag-it-to-another-place-its') }, h('b', null, name(c)), h('small', null, c.inv ? msg('harmony-numeral-inverted', { numeral: numeral(c), inversion: c.inv }) : numeral(c)), h('i', null, c.beats % 4 ? msg('count-beats', { count: c.beats }) : msg('count-bars', { count: c.beats / 4 })));
      const box = h('div', { class: 'h-slot', style: { left: pc(starts[i]), width: pc(c.beats) } }, b), edge = h('span', { class: 'h-edge', role: 'slider', tabindex: 0, 'data-k': 'edge' + i, 'aria-label': msg('harmony-length-of', { name: name(c) }), 'aria-valuemin': 1, 'aria-valuemax': 16, 'aria-valuenow': c.beats, 'aria-valuetext': msg('harmony-how-many-beats', { count: c.beats }) }); box.append(edge);
      edge.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); act('chord.beats', { p, i, beats: clamp(c.beats + d, 1, 64) }, 'len' + i); } });
      edge.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); edge.setPointerCapture(e.pointerId); P.dragging = true; const beat = row.clientWidth / total, x0 = e.clientX, id = 'len' + performance.now(); let was = c.beats;
        const go = q => { const v = clamp(Math.round(c.beats + (q.clientX - x0) / beat), 1, 64); if (v === was) return; was = v; act('chord.beats', { p, i, beats: v }, id); box.style.width = pc(v); b.querySelector('i').textContent = msg('count-beats', { count: v }); }, end = () => { edge.removeEventListener('pointermove', go); P.dragging = false; g.paint(); }; edge.addEventListener('pointermove', go); edge.addEventListener('pointerup', end, { once: true }); edge.addEventListener('pointercancel', end, { once: true }); });
      let drag = null; b.addEventListener('pointerdown', e => { if (!e.button) drag = { x: e.clientX, id: e.pointerId, far: false }; });
      b.addEventListener('pointermove', e => { if (!drag || e.pointerType === 'touch') return; const d = e.clientX - drag.x; if (!drag.far && Math.abs(d) > 7) { drag.far = true; b.setPointerCapture(drag.id); box.classList.add('lift'); P.dragging = true; } if (drag.far) box.style.transform = `translateX(${d}px)`; });
      const drop = e => { const d = drag; drag = null; if (!d || !d.far) return; P.dragging = false; const at = (e.clientX - row.getBoundingClientRect().left) / row.clientWidth * total, to = clamp(starts.findLastIndex(x => x <= at), 0, L.length - 1); st.moved = true; setTimeout(() => { st.moved = false; }, 0); if (e.type === 'pointerup' && to !== i) { st.i = to; act('chord.move', { p, i, to }); } g.paint(); };
      b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop); b.addEventListener('click', () => { if (!st.moved) pick(i); });
      b.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const to = clamp(i + d, 0, L.length - 1); if (to === i) return; if (e.altKey) { st.i = to; act('chord.move', { p, i, to }); } else pick(to); const n = el.querySelector(`[data-k=ch${to}]`); if (n) n.focus(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (L.length > 1) act('chord.remove', { p, i }); } });
      row.append(box); });
    // the voices, on the same beats. The drawing is stretched to the beats, so what must not be stretched (names, handles) are elements
    const pic = s('svg', { viewBox: `0 0 ${total * 100} ${VH}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }), notes = h('div', { class: 'h-notes' });
    starts.forEach((b, i) => { if (i) pic.append(s('path', { d: `M${b * 100} 0V${VH}`, stroke: '#d5dada', 'vector-effect': 'non-scaling-stroke' })); });
    V.forEach((v, i) => { const w = V[(i + 1) % V.length], a0 = starts[i] * 100, a1 = a0 + L[i].beats * 100; if (i < V.length - 1) for (const [a, b] of lead(v.notes, w.notes)) { const x0 = a1 - Math.min(40, L[i].beats * 22), x1 = a1 + Math.min(40, L[i + 1].beats * 22), y0 = y(v.notes[a]), y1 = y(w.notes[b]); pic.append(s('path', { d: `M${x0} ${y0}C${a1} ${y0} ${a1} ${y1} ${x1} ${y1}`, fill: 'none', stroke: VOICES[a % 7], 'stroke-width': y0 === y1 ? 4 : 2.2, opacity: i === st.i ? 1 : 0.55, 'vector-effect': 'non-scaling-stroke' })); }
      v.notes.forEach((n, j) => { const inside = v.tones.indexOf(n), t = H.noteName(n, S()), hold = inside >= 0 && n !== v.pedal && n !== v.bass, near = 0.22, bar = h(hold ? 'span' : 'i', { class: 'h-note' + (i === st.i ? ' on' : ''), style: { left: `calc(${pc(starts[i])} + ${i ? 100 / total * Math.min(near * L[i].beats, 0.4) : 0}%)`, width: (100 / total * (L[i].beats - (i ? 1 : 0.5) * 2 * Math.min(near * L[i].beats, 0.4) * (i && i < V.length - 1 ? 1 : i ? 0.5 : 1))).toFixed(3) + '%', top: y(n) - thick / 2 + 'px', height: thick + 'px', '--c': VOICES[j % 7] } }, h('em', null, t));
        if (hold) { bar.tabIndex = i === st.i ? 0 : -1; Object.entries({ role: 'slider', 'data-k': 'v' + i + '.' + j, 'aria-label': msg('harmony-voice-of', { index: (j + 1), name: name(L[i]) }), 'aria-valuemin': 24, 'aria-valuemax': 96, 'aria-valuenow': n, 'aria-valuetext': t }).forEach(([k, x]) => bar.setAttribute(k, x));
          const to = (m, id) => act('chord.voicing', { p, i, notes: v.tones.map((x, q) => q === inside ? m : x) }, id);
          bar.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); to(clamp(n + d * (e.shiftKey ? 12 : 1), 0, 127), 'voice' + i); } });
          bar.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); st.i = i; bar.setPointerCapture(e.pointerId); P.dragging = true; const y0 = e.clientY, id = 'voice' + performance.now(); let was = n; const go = q => { const m = clamp(n - Math.round((q.clientY - y0) / ((VH - 14) / (hi - lo))), 0, 127); if (m === was) return; was = m; to(m, id); bar.style.top = y(m) - thick / 2 + 'px'; bar.firstChild.textContent = H.noteName(m, S()); }, end = () => { bar.removeEventListener('pointermove', go); P.dragging = false; g.paint(); }; bar.addEventListener('pointermove', go); bar.addEventListener('pointerup', end, { once: true }); bar.addEventListener('pointercancel', end, { once: true }); }); }
        notes.append(bar); }); });
    inner.append(row, h('div', { class: 'h-voices', role: 'group', 'aria-label': msg('harmony-the-notes-of-each-chord-drag'), style: { height: VH + 'px' } }, pic, notes)); return h('div', { class: 'h-line' }, inner); };

  // ================================================================= three pictures of where to go
  const near = () => M.suggest(now() ? [now()] : [], S().key || 0, S().scale || 'MAJOR'), said = ch => fits(ch) ? msg('harmony-in-the-key', { chord: name(ch) }) : name(ch);
  const state = (ch, next) => (same(ch, now()) ? ' on' : '') + (fits(ch) ? ' in' : '') + (next.some(q => same(q, ch)) ? ' next' : '');
  const mark = (ch, shape, k, next) => pressed(s('g', { class: 'h-mark' + state(ch, next), role: 'button', tabindex: same(ch, now()) ? 0 : -1, 'data-k': k, 'aria-label': said(ch), 'aria-pressed': String(same(ch, now())) }, shape), () => take(ch));
  /** the arrows go from mark to mark of a picture, to the nearest that way */
  const roam = e => { e.addEventListener('keydown', ev => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], a = document.activeElement; if (!d || !a.closest('.h-mark')) return; ev.preventDefault(); ev.stopPropagation(); const mid = x => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(a); let best = null, far = 1e9; for (const m of e.querySelectorAll('.h-mark')) { if (m === a) continue; const [u, v] = mid(m), al = (u - x) * d[0] + (v - y) * d[1], off = Math.abs((u - x) * d[1]) + Math.abs((v - y) * d[0]); if (al > 2 && al + off * 2 < far) { far = al + off * 2; best = m; } } if (best) { a.tabIndex = -1; best.tabIndex = 0; best.focus(); } }); if (!e.querySelector('.h-mark[tabindex="0"]')) { const f = e.querySelector('.h-mark'); if (f) f.tabIndex = 0; } return e; };
  const RINGS = [['MAJ', 104, 146, 17], ['MIN', 68, 102, 14], ['DIM', 38, 66, 11]];
  /** the circle of fifths, the key at the top: major outside, its relative minor inside, then the diminished chord of the same notes */
  const circle = next => { const pairs = H.fifths(S()).pairs, names = H.rootNames(S()), C = 150, at = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)], F = q => q.map(n => n.toFixed(1)).join(' ');
    const seen = new Map(), e = s('svg', { viewBox: '0 0 300 300', preserveAspectRatio: 'xMidYMin', role: 'group', 'aria-label': msg('harmony-circle-of-fifths') });
    pairs.forEach((q, i) => RINGS.forEach(([kind, r0, r1, px]) => { const pc = kind === 'MAJ' ? q.pc : kind === 'MIN' ? q.pc + 9 : q.pc + 11, ch = on(pc, kind), a = (i / 12 - 0.25) * 2 * Math.PI, w = Math.PI / 12 - 0.6 / r1, i0 = Math.PI / 12 - 0.6 / r0, [tx, ty] = at((r0 + r1) / 2, a); seen.set(kind + mod(pc, 12), [tx, ty]);
      e.append(mark(ch, [s('path', { d: `M${F(at(r1, a - w))}A${r1} ${r1} 0 0 1 ${F(at(r1, a + w))}L${F(at(r0, a + i0))}A${r0} ${r0} 0 0 0 ${F(at(r0, a - i0))}Z` }), s('text', { x: tx, y: ty, 'font-size': px }, names[mod(pc, 12)] + { MAJ: '', MIN: 'm', DIM: '\u00b0' }[kind])], 'c' + kind + i, next)); }));
    e.append(way(seen)); return roam(e); };
  /** the progression as a path over a picture: from the chord in hand to the next one strong, the rest faint */
  const way = seen => { const L = list(), out = []; L.forEach((c, i) => { const n = L[(i + 1) % L.length], a = seen.get(family(c.q) + rootOf(c)), b = seen.get(family(n.q) + rootOf(n)); if (!a || !b || a === b) return; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = 13 / l, x0 = a[0] + (b[0] - a[0]) * k, y0 = a[1] + (b[1] - a[1]) * k, x1 = b[0] - (b[0] - a[0]) * k, y1 = b[1] - (b[1] - a[1]) * k, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; if (l < 28) return; out.push(s('path', { class: 'h-way' + (i === st.i ? ' on' : ''), d: `M${x0} ${y0}L${x1} ${y1}M${x1 - u[0] * 8 - u[1] * 5} ${y1 - u[1] * 8 + u[0] * 5}L${x1} ${y1}L${x1 - u[0] * 8 + u[1] * 5} ${y1 - u[1] * 8 - u[0] * 5}` })); }); return s('g', { 'aria-hidden': 'true' }, out); };
  /** the lattice: a fifth to the right, a major third up to the right. A triangle that points up is a major chord, down a minor one, and two that touch share two notes. The key's own chords are in the middle */
  const lattice = next => { const names = H.rootNames(S()), key = S().key || 0, mid = [...Array(12).keys()].map(i => mod(key + i, 12)).find(c => [c, c + 7, c + 5].every(x => fits(on(x, 'MAJ')))) ?? key, W = 72, T = 62, X = (i, j) => 30 + (i + j / 2) * W, Y = j => 274 - j * T, inside = (x, y) => x > 14 && x < 406 && y > 14 && y < 292, e = s('svg', { viewBox: '16 14 388 284', preserveAspectRatio: 'xMidYMin', role: 'group', 'aria-label': msg('harmony-lattice-of-fifths-and-thirds') }), seen = new Map(), tones = new Set(now() ? (M.chordKeys(now(), S()) || []).map(t => t.pc) : []), tri = s('g', {}), dots = s('g', { 'aria-hidden': 'true' });
    for (let j = 0; j <= 4; ++j) for (let i = -3; i <= 6; ++i) { const pc = mod(mid + (i - 1) * 7 + (j - 2) * 4, 12), pts = [[X(i, j), Y(j)], [X(i + 1, j), Y(j)]];
      for (const [kind, third] of [['MAJ', [X(i, j + 1), Y(j + 1)]], ['MIN', [X(i + 1, j - 1), Y(j - 1)]]]) { const q = pts.concat([third]); if (!q.every(([x, y]) => inside(x, y))) continue; const cx = (q[0][0] + q[1][0] + q[2][0]) / 3, cy = (q[0][1] + q[1][1] + q[2][1]) / 3, id = kind + pc, far = Math.hypot(cx - 210, cy - 150); if (!seen.has(id) || far < seen.get(id)[2]) seen.set(id, [cx, cy, far]);
        tri.append(mark(on(pc, kind), [s('path', { d: 'M' + q.map(z => z.join(' ')).join('L') + 'Z' }), s('text', { x: cx, y: cy + (kind === 'MAJ' ? 3 : -3), 'font-size': 12.5 }, names[pc] + (kind === 'MIN' ? 'm' : ''))], 'l' + kind + i + '.' + j, next)); }
      if (inside(...pts[0])) dots.append(s('circle', { cx: pts[0][0], cy: pts[0][1], r: 12.5, class: 'h-dot' + (tones.has(pc) ? ' on' : '') }), s('text', { x: pts[0][0], y: pts[0][1], 'font-size': 12, class: 'h-dt' + (tones.has(pc) ? ' on' : '') }, names[pc])); }
    e.append(tri, dots, way(seen)); return roam(e); };
  const but = (ch, k, note) => h('button', { type: 'button', class: 'pl-b h-fit' + (same(ch, now()) ? ' on' : ''), 'data-k': k, 'aria-pressed': String(same(ch, now())), title: A.chordFit(S(), ch).notes, onclick: () => take(ch) }, h('b', null, name(ch)), h('small', null, note ?? numeral(ch)));
  /** the chords that fit: what often comes next, the key's own, and those of the key's other mode */
  const fitting = next => { const key = S(), toDeg = l => l.map(q => on(H.rootPc(q, key), q.q)), home = toDeg(H.scaleTriads(key)), other = H.frameMove(key, 'PARALLEL'), lent = toDeg(H.scaleTriads(other).map(q => ({ ...q, root: H.rootNames(key)[H.rootPc(q, key)] }))).filter(q => !home.some(x => same(x, q)));
    const group = (t, l, k) => l.length > 0 && [h('h4', null, t), h('div', { class: 'h-fits' }, l.slice(0, 12).map((q, i) => but(q, k + i, k === 'b' ? '' : null)))];
    return h('div', { class: 'h-list' }, group(now() ? msg('harmony-often-after', { name: name(now()) }) : msg('harmony-to-start'), next, 'n'), group(msg('harmony-in', { value: M.NOTE_NAMES[key.key || 0], name: g.nice(key.scale).toLowerCase() }), home, 'k'), group(msg('harmony-borrowed-from', { name: g.nice(other.scale).toLowerCase() }), lent, 'b')); };
  const DOES = window.S88L10n.table(() => ([
  ['hear', msg('harmony-does-hears-it')],
  ['set', msg('harmony-does-changes')],
  ['add', msg('harmony-does-adds-it')]
]));
  const view = (t, body, cls) => h('section', { class: 'rcard h-view ' + cls, 'aria-label': t }, h('h3', null, t), body);

  // ================================================================= the chord in hand, and who follows
  const hand = () => { const c = now(); if (!c) return h('section', { class: 'rcard h-hand' }, h('h3', null, msg('harmony-no-chords-yet')), h('p', { class: 'h-say' }, msg('harmony-press-one-in-the-pictures-to'))); const p = pi(), i = st.i, f = A.chordFit(S(), c), set = (cmd, o) => act(cmd, { p, i, ...o }), tones = H.intervals(c.q).length, names = H.rootNames(S()), run = H.pedalRuns(list())[i];
    const V = H.voiced(list(), S()), a = V[i], b = V[i + 1], moves = b ? lead(a.notes, b.notes).map(([x, y]) => Math.abs(a.notes[x] - b.notes[y])) : null, stay = moves ? moves.filter(d => !d).length : 0, most = moves ? Math.max(...moves) : 0;
    return h('section', { class: 'rcard h-hand', 'aria-label': msg('harmony-this-chord') }, h('h3', null, h('span', null, name(c)), h('small', null, f.notes)), h('p', { class: 'h-say' }, msg('harmony-voice-leading', {
      count: f.outside.length,
      notes: window.S88L10n.list(f.outside),
      next: moves ? name(list()[i + 1]) : '',
      motion: !moves ? 'none' : most ? 'some' : 'held',
      stay, most
    })),
      h('h4', null, msg('harmony-kind')), h('div', { class: 'h-kinds', role: 'group', 'aria-label': msg('harmony-kind') }, H.QUALS.map((q, v) => h('button', { type: 'button', class: 'pl-b' + (c.q === q ? ' on' : ' pl-q'), 'data-k': 'q' + q, 'aria-pressed': String(c.q === q), onclick: () => set('chord.q', { value: v }) }, KIND[q] || g.nice(q)))),
      h('h4', null, msg('harmony-lowest-note')), choice(msg('harmony-inversion'), [msg('harmony-root'), msg('harmony-1st'), msg('harmony-2nd'), msg('harmony-3rd')].slice(0, Math.min(4, tones)).map((t, v) => [v, t]), c.voicing ? -1 : c.inv || 0, v => { if (c.voicing) set('chord.voicing', { notes: null }); set('chord.inv', { value: v }); }),
      h('div', { class: 'h-low' }, h('label', null, msg('harmony-bass'), select(msg('harmony-bass-note'), 'bass', [[-1, msg('harmony-as-it-is')]].concat(names.map((t, v) => [v, t])), c.bass ? H.rootPc({ root: c.bass }, S()) : -1, v => set('chord.bass', { value: +v }))), h('label', null, msg('harmony-held-under-the-rest'), select(msg('harmony-held-bass'), 'pedal', [['', msg('harmony-none')]].concat(names.map((t, v) => [v, t])), run ? H.rootPc({ root: run }, S()) : '', v => set('chord.pedal', v === '' ? { note: null } : { note: +v, span: list().length - i })))),
      h('div', { class: 'h-acts' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'low', 'aria-pressed': String(!!c.addBass), onclick: () => set('chord.addBass', {}) }, msg('harmony-root-below')), c.voicing && h('button', { type: 'button', class: 'pl-b', 'data-k': 'auto', onclick: () => set('chord.voicing', { notes: null }) }, msg('harmony-smooth-voices')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'dup', onclick: () => { st.i = i + 1; set('chord.dup'); } }, msg('harmony-repeat-it')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'del', disabled: list().length < 2, onclick: () => set('chord.remove') }, msg('app-remove')))); };
  const followers = () => { const q = S(), off = A.unfollowing(q); return h('section', { class: 'rcard h-who', 'aria-label': msg('harmony-how-each-sound-follows') }, h('h3', null, msg('harmony-how-each-sound-follows')), h('div', { class: 'h-sounds' }, q.tracks.map((t, i) => t.mode === 3 || t.mode === 4 ? null : h('label', { style: { '--c': g.color(i) } }, h('b', null, g.nice(t.name)), select(msg('harmony-how-follows-the-chords', { name: g.nice(t.name) }), 'fo' + i, FOLLOW.map((x, v) => [v, x]), Math.max(0, A.FOLLOWS.indexOf(t.follow || 'DEGREE')), v => { if (+v === 1 && t.follow === 'OFF') act('follow.adopt', { t: i }); else act('track.follow', { t: i, value: +v }); }))),
    off.length > 0 && h('button', { type: 'button', class: 'pl-b', 'data-k': 'all', onclick: () => act('follow.adopt', {}) }, msg('harmony-make-every-sound-follow')))); };

  const paint = () => { if (!S().progs.length) { el.replaceChildren(h('p', { class: 'rnone' }, msg('harmony-this-song-has-no-chords-yet'))); return; } st.i = clamp(st.i, 0, Math.max(0, list().length - 1)); const next = near(), was = el.querySelector('.h-line'), x = was ? was.scrollLeft : 0, top = el.scrollTop; lit = -2;
    el.replaceChildren(barEl(), line(), h('div', { class: 'h-does' }, h('b', null, msg('harmony-pressing-a-chord-below')), choice(msg('harmony-pressing-a-chord'), DOES.map(([v, t]) => [v, v === 'set' ? now() ? msg('harmony-changes', { chord: name(now()) }) : msg('harmony-changes-this-one') : v === 'add' ? msg('harmony-adds-it-after') : t]), st.does, v => { st.does = v; paint(); })),
      h('div', { class: 'h-views' }, view(msg('harmony-circle-of-fifths'), circle(next), 'h-circle'), view(msg('harmony-lattice'), lattice(next), 'h-net'), view(msg('harmony-chords-that-fit'), fitting(next), 'h-fitting'), hand()), followers()); const l = el.querySelector('.h-line'); if (l) l.scrollLeft = x; el.scrollTop = top; };
  /** the chord that sounds now is lit on its beats */
  const beat = () => { tick = requestAnimationFrame(beat); const i = A.playingChord(pi()); if (i === lit) return; lit = i; el.querySelectorAll('.h-ch').forEach((e, k) => e.classList.toggle('now', k === i)); }; beat();
  return { paint, close: () => { cancelAnimationFrame(tick); A.chordLoop.stop(); } };
};
})();
