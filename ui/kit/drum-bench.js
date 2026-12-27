// THE BENCH OF THE DRUM MACHINES (docs/CLONES.md, Drum machines): five panels that differ in one thing, a picture with a hand in
// it, and have the rest alike: a level and a button a drum, the knobs of the drum in hand, its beats, and the steps
// (ui/kit/classic-drums.js). Said once, it is made twice: 1200 px wide, and 380 for a phone, where the steps are two rows of eight.
//
//   B.make(id, { title, face, ink, case, finish, inset, level, knob, point, on, keys, colours, glass, lit, picture })
//     picture: { h, small: its heights; print(P, w, h, phone): letters over it; keys: [[id, word, tip, run(c)]];
//                draw(g, c): on a canvas; grab(c, x, y): a press, that gives back { move(x, y), up() } or nothing }
//     c is { w, h, phone, place, now (ms), voice, state, step, playing, pat, dirty, hit(k): ms since drum k was last struck,
//            knob(voice, label): its value, set(list, label, merge): [[voice, label, value]], run(id, args, how), pick(k), beats, beat(): the one that is in }
(function (root) {
'use strict';
const D = () => root.S88ClassicDrums, CL = () => root.S88Classics, PT = () => root.S88Parts, BK = () => root.S88DrumBeats, msg = (k, a) => root.S88L10n.t(k, a), word = (t, x, y, o) => root.S88ClassicLine.word(t, x, y, o);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), f = v => String(Math.round(v * 100) / 100), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), still = () => root.S88True.still();
/** a flat key with its word on it @param {any} o */
const key = o => `<button type="button" class="db-key${o.on ? ' is-on' : ''}" ${o.attr} aria-label="${esc(o.name || o.t)}" title="${esc(o.tip || o.name || o.t)}"${o.press == null ? '' : ` aria-pressed="${!!o.press}"`}${o.off ? ' disabled' : ''} style="left:${f(o.x)}px;top:${f(o.y)}px;width:${f(o.w)}px;height:${f(o.h)}px;--cap:${o.cap}"><svg class="pt-ink" aria-hidden="true" style="--pt-ink:${o.ink}">${o.d ? `<path class="cl-way" style="stroke:${o.ink}" d="${o.d}"/>` : word(o.t, o.w / 2, o.h / 2 + 2, { size: o.size || 5 })}</svg></button>`;
const way = (w, h, by) => `M${f(w / 2 - by * 2)},${f(h / 2 - 5)}l${by * 5},5l${-by * 5},5`;
const dark = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 120; }, on = cap => (dark(cap) ? '#f3eee1' : '#1b1c20');

// ---- the steps on a phone: what a press does, two rows of eight, and the pattern
function steps(o) {
  const X = D(), state = X.stateOf(o), { tr, p, pat } = X.pattern(o), V = o.machine.voices, pages = Math.ceil(pat.len / 16); if (state.voice >= V.length) state.voice = 0; state.page = clamp(state.page, 0, pages - 1);
  const from = state.page * 16, V0 = state.voice < 0 ? null : V[state.voice], mine = V0 ? X.read(pat, root.S88.padsOf(tr))[state.voice] : null, name = V0 ? V0[0] : 'ACCENT', ink = [], out = [], over = [], C = 45, L = 10, K = o.keys, small = (x, w, y, attr, t, label, more = {}) => out.push(key({ x, y, w, h: 44, attr, t, name: label, cap: K, ink: on(K), size: 5.2, ...more }));
  X.MODES.forEach((m, i) => { const is = state.mode === m; small(L + i * 72.4, 69, 0, `data-cl-mode="${m}"`, X.modeWord(m).toUpperCase(), X.modeWord(m), { press: is, on: is, tip: msg('drum-mode-' + m + '-tip'), ...(is ? { cap: o.caps.on, ink: '#1b1c20' } : {}) }); });
  for (let c = 0; c < 16; ++c) {
    const i = from + c, y = 56 + (c >> 3) * 76, mid = L + (c % 8) * C + C / 2, there = i < pat.len, lit = there && (mine ? !!mine[i] : X.accented(pat, i) || state.wait.has(i)), hard = !!(mine && mine[i] && mine[i].a), cap = o.colours[c >> 2], l = there && mine ? X.extras(pat, state.voice, i, mine[i]) : [];
    out.push(`<i class="pt-lamp cl-run${lit ? ' is-lit' : ''}" data-cl-lamp="${i}" data-on="${lit ? 1 : 0}" style="left:${f(mid - 5)}px;top:${y}px;--v:${lit ? .8 : 0};${PT().lamp(hard ? '#ffc42a' : '#ff2a1a')}" aria-hidden="true"></i>`,
      `<button type="button" class="cl-pad${lit ? ' is-on' : ''}" data-cl-step="${i}" aria-pressed="${lit}" aria-label="${esc([`${name} step ${i + 1}`, hard ? 'accented' : '', ...l].filter(Boolean).join(', '))}"${there ? '' : ' disabled'} style="left:${f(mid - 17)}px;top:${y + 13}px;--cap:${cap};--pt-at:${PT().ink('cl-pad', cap)}"></button>`);
    l.forEach((t, j) => over.push(word(t, mid, y + 38 + (j - (l.length - 1) / 2) * 8, { size: 4.6 }))); ink.push(word(String(i + 1), mid, y + 68, { size: 5.4 }));
  }
  const y = 212, last = p >= tr.patterns.length - 1; small(L, 44, y, 'data-cl-do="pat-"', '', 'The pattern before', { d: way(44, 44, -1), off: p < 1 }); small(L + 48, 44, y, last ? 'data-cl-do="new"' : 'data-cl-do="pat+"', '', last ? 'A new pattern' : 'The next pattern', { d: last ? 'M22,17v10m-5,-5h10' : way(44, 44, 1) });
  small(L + 96, 76, y, 'data-cl-do="len"', pat.len + ' STEPS', pat.len + ' steps', { tip: 'Press for the next of 8, 12, 16, 24, 32, 48 and 64' }); small(L + 176, 72, y, 'data-cl-do="page"', `${from + 1}-${Math.min(pat.len, from + 16)}`, `Steps ${from + 1} to ${Math.min(pat.len, from + 16)}`, { off: pages < 2 }); small(L + 252, 108, y, 'data-cl-do="clear"', 'CLEAR ' + (V0 ? V0[1] : 'AC'), 'Clear ' + name, {});
  return `<div class="cl-lane cl-drums" style="left:${o.x}px;top:${o.y}px;width:380px;height:262px" role="group" aria-label="The pattern's steps">${out.join('')}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg><svg class="pt-ink cl-over" aria-hidden="true">${over.join('')}</svg></div>`;
}

// ---- which of its beats a pattern is, if it is one: what is in the pattern says, and nothing is remembered beside it
const sums = new Map(), sum = (hits, len) => len + '|' + hits.map(h => h.join()).sort().join(';');
const beatSums = m => { let l = sums.get(m.id); if (!l) sums.set(m.id, l = BK().of(m.id).map(b => { const r = BK().read(m, b); return sum(r.hits.map(([k, s, q]) => [k, s, q.a ? 1 : 0, q.r || 1, q.p || 100]), r.len); })); return l; };
const beatOf = (m, pat) => beatSums(m).indexOf(sum(pat.notes.filter(q => q.s < pat.len).map(q => [q.n, q.s, q.a ? 1 : 0, q.r || 1, q.p]), pat.len));

function make(id, q) {
  const m = { id, ...root.S88DrumMachines.defs[id] }, V = m.voices, n = V.length, P0 = q.picture;
  const spec = phone => {
    const W = phone ? 380 : 1200, controls = [], voices = [], leaves = [], says = [], pic = phone ? { x: 10, y: 154, w: 360, h: P0.small } : { x: 24, y: 50, w: 620, h: P0.h || 250 }, knob = (k, voice, x, y, more) => controls.push({ k, voice, x, y, r: 13, model: q.model || 'ribs', cap: q.knob, point: q.point, label: k, w: 60, ...more });
    knob('TEMPO', 'TIME', phone ? 186 : 992, phone ? 74 : 76, { r: phone ? 16 : 18, w: 80 }); knob('SHUFFLE', 'TIME', phone ? 270 : 1088, phone ? 74 : 76, { r: phone ? 16 : 18, w: 80 });
    const all = [[-1, 'ACCENT', 'AC'], ...(q.order || V.map((_, k) => k)).map(k => [k, V[k][0], V[k][1]])], yV = pic.y + pic.h + (phone ? 28 : 74), col = 1152 / all.length, yK = phone ? yV + 50 * Math.ceil(all.length / 8) + 14 : 196;
    all.forEach(([k, name, short], i) => {
      const x = phone ? 10 + 45 * (i % 8) + 22.5 : 24 + col * (i + .5), y = phone ? yV + 50 * (i >> 3) : yV; voices.push({ k, name, x, y, cap: k < 0 ? q.level : q.keys }); says.push([phone ? short : name, x, y + (phone ? 20 : 21), phone ? 5 : name.length > 9 && col < 80 ? 4.2 : 5]);
      if (!phone) knob('LEVEL', name, x, yV - 44, { cap: q.level });
      const own = (k < 0 ? [] : V[k][3].split(' ')), list = phone ? ['LEVEL', ...own] : own; leaves.push([k, name]);
      list.forEach((t, j) => (phone ? knob(t, name, 55 + 90 * (j % 4), yK + 76 * (j >> 2), { r: 18, w: 86, leaf: 'v' + k, ...(t === 'LEVEL' ? { cap: q.level } : {}) }) : knob(t, name, 712 + 84 * j, yK + 28, { r: 21, w: 82, leaf: 'v' + k })));
    });
    const yL = phone ? yK + 128 : yV + 30, row = Math.max(9, Math.min(17, Math.floor(134 / n))), H = yL + (phone ? 270 : 14 + n * row + 6 + 28 + 68), K = q.keys, bx = phone ? 10 : 668, by = phone ? 102 : 118, bw = phone ? 360 : 508, bh = phone ? 44 : 32, side = phone ? 46 : 40;
    return { face: q.face, w: W, h: H, ink: q.ink, laneInk: q.laneInk || q.ink, controls, voices, long: phone,
      body: P => P.plate(0, 0, W, H, q.case, q.finish || 'satin', 2, 'cl-body') + (q.trim ? q.trim(P, W, H, phone) : '') + `<div class="db-pic" data-db-pic style="left:${pic.x}px;top:${pic.y}px;width:${pic.w}px;height:${pic.h}px"><canvas aria-hidden="true"></canvas><svg class="pt-ink" aria-hidden="true">${P0.print ? P0.print(P, pic.w, pic.h, phone) : ''}</svg></div>`,
      print: P => P.word(q.title, phone ? 12 : 26, phone ? 28 : 33, { size: phone ? 11 : 14, track: .34, anchor: 'start', pen: 2.1, wide: q.wide || 1.1 }) + says.map(([t, x, y, size]) => P.word(t, x, y, { size, track: .1 })).join(''),
      run: phone ? [{ x: 10, y: 42, what: 'start', cap: K, label: '' }, { x: 72, y: 42, what: 'stop', cap: K, label: '' }] : [{ x: 664, y: 50, what: 'start', cap: K, label: 'START' }, { x: 730, y: 50, what: 'stop', cap: K, label: 'STOP' }], led: phone ? null : { x: 808, y: 50, w: 124, h: 48 },
      over: (P, face) => {
        const at = beatNow(face.place), cap = K, ink = on(K);
        return (phone ? `<svg class="pt-ink" aria-hidden="true" style="--pt-ink:${ink};z-index:3;pointer-events:none"><path d="M35,57.5l9,5l-9,5z"/><path d="M96.5,58h9v9h-9z"/></svg>` : '')
          + key({ x: bx, y: by, w: side, h: bh, attr: 'data-db="before"', name: msg('drum-beats-before'), d: way(side, bh, -1), cap, ink }) + key({ x: bx + bw - side, y: by, w: side, h: bh, attr: 'data-db="next"', name: msg('drum-beats-next'), d: way(side, bh, 1), cap, ink })
          + key({ x: bx + side + 4, y: by, w: bw - 2 * side - 8, h: bh, attr: 'data-db="book"', t: at, name: msg('drum-beats') + ': ' + at, cap, ink, size: 7 })
          + (P0.keys || []).map(([k, t, tip], i, l) => { const w = (phone ? 360 : 620) / l.length, y = pic.y + pic.h - (phone ? 46 : 32); return key({ x: pic.x + i * w + 3, y, w: w - 6, h: phone ? 44 : 28, attr: `data-db-do="${k}"`, t, tip, name: tip, cap, ink }); }).join('')
          + leaves.map(([k, name]) => `<div class="cl-leaf" data-cl-leaf="v${k}" hidden><svg class="pt-ink" aria-hidden="true">${P.word(name, phone ? 368 : 672, phone ? 28 : 178, { size: phone ? 6 : 8, anchor: phone ? 'end' : 'start', track: .3 })}</svg></div>`).join('')
          + `<div class="db-book" data-db-book hidden style="--on:${q.on};left:${phone ? 10 : 668}px;top:${phone ? 150 : 154}px;width:${phone ? 360 : 508}px;height:${phone ? 470 : 280}px" role="group" aria-label="${esc(msg('drum-beats'))}">${BK().of(id).map((b, i) => `<button type="button" class="db-page" data-db-beat="${i}">${esc(b.name)}</button>`).join('')}</div>`; },
      drums: { x: phone ? 0 : 10, y: yL, left: 238, col: 57, row, fold: phone ? 8 : 0, keys: K, order: q.order || V.map((_, k) => k), colours: q.colours, glass: q.glass, ink: { on: q.lit, accent: q.hard || '#ffd23f', off: '#4a4d54' }, caps: { on: q.on, off: q.off || '#8d8f94' } },
      tick: (box, track, face) => tick(box, face, pic, phone) };
  };
  const beatNow = place => { const pat = D().pattern(place).pat, i = beatOf(m, pat); return i >= 0 ? BK().of(id)[i].name.toUpperCase() : msg(pat.notes.length ? 'drum-beats-own' : 'drum-beats-none').toUpperCase(); };

  function tick(box, face, pic, phone) {
    const o = { ...face.spec.drums, ...face.place }, state = D().stateOf(o), cv = box.querySelector('[data-db-pic] canvas'), g = cv.getContext('2d'), book = box.querySelector('[data-db-book]'), lane = () => { const u = o.unit && root.S88RackTracks.where(o.track, o.unit); return u >= 0 && u !== '' && u != null ? u : o.track; };
    let shown = null, seen = null, kit = null, vals = new Map(), step = -1, drag = false, last = 0, size = 0, looked = -1e9; const hits = new Map(), song = () => root.S88.song;
    const c = { w: pic.w, h: pic.h, phone, place: o, machine: m, state, now: 0, voice: 0, step: -1, playing: false, pat: null, dirty: true, still: still(), beats: BK().of(id),
      hit: k => (hits.has(k) ? c.now - hits.get(k) : 1e9), knob: (voice, label) => { const p = vals.get(voice + '.' + label); return p ? p.value : 0; },
      set: (list, label, merge) => { const set = {}; for (const [v, k, x] of list) set[v + '.' + k] = clamp(Math.round(x * 100) / 100, 0, 10); return D().run(o, 'track.knobs', { t: o.track, set }, { label, merge: 'bench ' + o.track + ' ' + (o.unit || '') + ' ' + merge }); },
      run: (cmd, args, how) => D().run(o, cmd, args, how), pick: k => { const b = box.querySelector(`[data-cl-voice="${k}"]`); if (b) b.click(); },
      beat: () => beatOf(m, D().pattern(o).pat), put: (b, merge) => D().run(o, 'drum.beat', b, { label: msg('drum-beats'), ...(merge ? { merge } : {}) }) };
    const redrawn = () => { const b = box.querySelector('[data-db="book"]'), t = beatNow(o); if (b && b.dataset.is !== t) { b.dataset.is = t; b.setAttribute('aria-label', msg('drum-beats') + ': ' + t); b.querySelector('svg').innerHTML = word(t, b.offsetWidth / 2, b.offsetHeight / 2 + 2.6, { size: 7 }); } const i = c.beat(); book.querySelectorAll('.db-page').forEach((e, j) => e.classList.toggle('is-on', j === i)); };
    const put = i => { const l = c.beats, b = l[(i + l.length) % l.length]; c.put(BK().read(m, b)); c.state.page = 0; };
    box.classList.toggle('is-phone', phone);
    box.addEventListener('click', ev => {
      const b = ev.target.closest('[data-db],[data-db-beat],[data-db-do]'); if (!b) { if (!book.hidden) book.hidden = true; return; } const d = b.dataset;
      if (d.db === 'book') { book.hidden = !book.hidden; if (!book.hidden) (book.querySelector('.is-on') || book.firstElementChild).focus({ preventScroll: true }); } else if (d.dbBeat != null) { put(+d.dbBeat); book.hidden = true; } else if (d.db) { const i = c.beat(); put(i < 0 ? (d.db === 'next' ? 0 : -1) : i + (d.db === 'next' ? 1 : -1)); } else { const k = P0.keys.find(x => x[0] === d.dbDo); if (k) { k[3](c); c.dirty = true; } }
    });
    book.addEventListener('keydown', ev => { const l = [...book.children], i = l.indexOf(document.activeElement); if (ev.key === 'Escape') { book.hidden = true; box.querySelector('[data-db="book"]').focus({ preventScroll: true }); } else { const by = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 10, ArrowLeft: -10 }[ev.key]; if (!by) return; const e = l[clamp(i + by, 0, l.length - 1)]; e.focus({ preventScroll: true }); } ev.preventDefault(); ev.stopPropagation(); });
    cv.addEventListener('pointerdown', ev => {
      if (ev.button) return; const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * pic.w, (e.clientY - r.top) / r.height * pic.h]; }; c.grip = Date.now(); const took = P0.grab && P0.grab(c, ...at(ev)); c.dirty = true; if (!took) return; ev.preventDefault(); cv.setPointerCapture(ev.pointerId); drag = true;
      const move = e => { if (e.pointerId !== ev.pointerId || !took.move) return; took.move(...at(e)); c.dirty = true; }, up = e => { if (e.pointerId !== ev.pointerId) return; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.removeEventListener(t, up); cv.removeEventListener('pointermove', move); drag = false; if (took.up) took.up(); c.dirty = true; };
      cv.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, up);
    });
    return () => {
      const now = c.now = performance.now(), { tr, pat } = D().pattern(o); c.playing = D().playing(); c.pat = pat;
      if (state.voice !== shown) { shown = c.voice = state.voice; box.querySelectorAll('[data-cl-leaf]').forEach(e => { e.hidden = e.dataset.clLeaf !== 'v' + shown; }); PT().show(box); c.dirty = true; }
      if (tr.kit !== kit) { kit = tr.kit; vals = new Map(D().params(o).map(p => [p.key, p])); c.dirty = true; } if (pat !== seen) { seen = pat; redrawn(); c.dirty = true; }
      const raw = c.playing && root.S88.playSteps ? Math.floor(root.S88.playSteps[lane()]) : -1, s = raw >= 0 ? raw % pat.len : -1; if (s !== step) { step = c.step = s; c.dirty = true; if (s >= 0) for (const q of pat.notes) if (q.s === s) hits.set(q.n, now); }
      if (state.struck && hits.get(state.struck.k) !== state.struck.at) { hits.set(state.struck.k, state.struck.at); state.struck = null; c.dirty = true; }
      // (drawn only while something moves: a drum that rings, a hand, a step)
      const alive = !c.still && [...hits.values()].some(t => now - t < 2600); if (!(c.dirty || drag || alive) || now - last < 30) return; last = now;
      if (now - looked > 700) { looked = now; const z = Math.min(3, Math.max(1, cv.getBoundingClientRect().width / pic.w * (root.devicePixelRatio || 1))); if (Math.abs(z - size) > .05) { size = z; cv.width = Math.round(pic.w * z); cv.height = Math.round(pic.h * z); c.zoom = z; c.fresh = true; } }
      c.dirty = false; g.setTransform(size, 0, 0, size, 0, 0); P0.draw(g, c); c.fresh = false;
    };
  }
  const wide = spec(false); wide.small = spec(true); CL().define(id, wide);
}
root.S88DrumBench = { make, steps, beatOf };
})(typeof window !== 'undefined' ? window : globalThis);
