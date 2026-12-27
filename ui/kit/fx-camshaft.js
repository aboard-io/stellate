// CAMSHAFT'S PICTURE AND ITS SETTINGS (docs/CAMSHAFT.md; its sound: src/stellate88/Camshaft.cpp).
//
//   S88Camshaft.shape(face)   `picture camshaft`, for S88FxShapes.view: seven lanes of steps under one another. The chosen one is
//                             large and blue, and is drawn on: a stroke over several steps sets each of them
//   S88Camshaft.board(kit)    what stands under the picture: the chosen lane's settings, then the grid's
//
// What stands still is drawn again only when a setting or a step changes. While it plays, seven lit columns move by transforms.
(function (root) {
'use strict';
const msg = (id, args) => root.S88L10n.t(id, args), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), M = () => root.S88;
// where the settings are (Camshaft.h)
const GRID = 0, SWING = 1, DICE = 2, AGAIN = 3, LONG = 25, TUNE = 34, OUTPUT = 41, READ = 3 + 100, LANES = 7, STEPS = 32;
const LEVEL = 0, PITCH = 3, PAN = 4, ECHO = 5, OWN = [[25, 26, 27], [28, 29, 30, 31], [32, 33], [34], [], [35, 36, 37, 38], [39, 40]];
const on = l => 4 + 3 * l, long = l => 5 + 3 * l, amount = l => 6 + 3 * l;
const SIXTEENTHS = [2, 4 / 3, 1, 2 / 3, 0.5, 1 / 3], pick = (v, many) => clamp(Math.round(v / 100 * (many - 1)), 0, many - 1);
const count = v => 2 + Math.round(clamp(v, 0, 100) / 100 * (STEPS - 2)), beatOf = p => Math.round(4 / SIXTEENTHS[pick(p[GRID], 6)]);
const two = l => l === PITCH || l === PAN, most = l => (l === PITCH ? 24 : 100), by = l => (l === PITCH ? 1 : l === PAN ? 10 : 5);
const f1 = v => (Math.round(v * 10) / 10).toString();
const MODES = ['steps', 'chance', 'tie', 'glide'];

/** the steps that are held together: from, to, and the one after them @param {any[]} row @param {number} len */
function held(row, len) {
  const out = [];
  for (let a = 0; a < len;) { let b = a; while (b < len - 1 && row[b].tied) ++b; out.push({ a, b, much: row[a].much, likely: row[a].likely, glides: row[b].glides }); a = b + 1; }
  out.forEach((g, i) => { g.to = out[(i + 1) % out.length].much; });
  return out;
}
/** the step that a hand on step k means: of those held together the first says how much and how likely, the last whether it glides @param {any[]} row @param {number} k @param {number} len */
function meant(row, k, len, last = false) {
  k %= len;
  if (last) while (k < len - 1 && row[k].tied) ++k; else while (k > 0 && row[k - 1].tied) --k;
  return row[k];
}
/** a lane's steps, n later; those past its end stay @param {any[]} row @param {number} len @param {number} n */
const shifted = (row, len, n) => row.map((s, k) => (k < len ? row[((k - n) % len + len) % len] : s));
/**
 * One lane, drawn. box: cell and high (px), per (steps to a line), cols (how many places there are), gap.
 * chance: how likely each is stands in the place of how much
 */
function drawn(l, row, len, share, box, chance) {
  const { cell, high, per, cols, gap } = box, mid = two(l) && !chance, base = mid ? high / 2 : high - 3, tall = mid ? high / 2 - 5 : high - 9;
  const up = v => clamp(v / (chance ? 100 : most(l)), -1, 1) * tall, out = [], rest = [];
  for (let from = 0; from < cols; from += len) for (const g of held(row, len)) {
    if (from + g.a >= cols) break;
    const cls = 'cs-bar' + (from ? ' again' : ''), much = chance ? g.likely : g.much, to = chance ? much : g.to;
    for (let k = g.a; k <= g.b && from + k < cols; ++k) { // (a step at a time: a line may end within what is held)
      const i = from + k, x = i % per * cell, y = Math.floor(i / per) * (high + gap), first = k === g.a, last = k === g.b, glide = last && g.glides && !chance;
      if (!g.much && !(glide && g.to)) { rest.push(`M${f1(x + cell * 0.3)} ${f1(y + base)}h${f1(cell * 0.4)}`); continue; }
      const start = x + (first || i % per === 0 ? 1 : -0.4), ends = l === LEVEL && !g.glides && !chance ? (g.b - g.a + 1) * share + g.a - k : 1, wide = x + clamp(ends, 0, 1) * cell - (last || i % per === per - 1 || ends < 1 ? 1 : 0);
      if (wide <= start) continue;
      const h0 = up(much), h1 = up(glide ? to : much), least = v => (Math.abs(v) < 2 ? 2 * (mid ? (v < 0 ? -1 : v > 0 ? 1 : 0) : 1) : v);
      out.push(`<path class="${cls}" fill-opacity="${f1(chance ? 1 : 0.3 + 0.7 * g.likely / 100)}" d="M${f1(start)} ${f1(y + base)}L${f1(start)} ${f1(y + base - least(h0))}L${f1(wide)} ${f1(y + base - (glide ? h1 : least(h1)))}L${f1(wide)} ${f1(y + base)}Z"/>`);
      if (first && g.likely < 100 && !chance && !from) out.push(`<path class="cs-may" d="M${f1(start)} ${f1(y + 2)}H${f1(wide)}"/>`);
    }
  }
  return (rest.length ? `<path class="cs-rest" d="${rest.join('')}"/>` : '') + out.join('');
}
/** the lines at the beats, and the middle of a lane that goes both ways */
function ruled(l, p, len, box, all) {
  const { cell, high, per, cols, gap } = box, beat = beatOf(p), out = [], lines = Math.ceil(cols / per);
  for (let i = 0; i < cols; ++i) if (i % beat === 0 && (all || i % per)) out.push(`M${f1(i % per * cell)} ${f1(Math.floor(i / per) * (high + gap))}v${f1(high)}`);
  const mid = two(l) ? Array.from({ length: lines }, (_, i) => `M0 ${f1(i * (high + gap) + high / 2)}h${f1(cell * Math.min(per, cols - i * per))}`).join('') : '';
  return `<path class="cs-beat" d="${out.join('')}"/>` + (mid ? `<path class="cs-mid" d="${mid}"/>` : '');
}
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${f1(w)}" height="${f1(h)}" viewBox="0 0 ${f1(w)} ${f1(h)}">${inner}</svg>`;

let strokes = 0;
// ================================================================== the picture
function shape(face) {
  const { sheet, small } = face, h = root.S88Plain?.h, name = l => sheet.rows[l].label;
  let lanes = [], key = '', reading = null, when = 0, mode = 0, at = 0, plan = null, open = -1, room = 0, typed = '', typedAt = -1e9, typedOn = '';
  const lane = () => { const l = face.selected(); return Number.isInteger(l) ? l : 0; };
  const rows = () => face.rows().map((t, l) => M().readRow(t, l));
  function meter(word) {
    const row = word && face.place && M().status?.mix?.insertNow?.find(r => r[0] === (face.place.t ?? (face.place.group < 0 ? -1 - M().MAX_GROUPS : -1 - face.place.group)) && r[1] === face.place.slot && r.length >= READ + 16);
    if (row && row !== reading) { reading = row; when = performance.now(); }
    return row && performance.now() - when < 250 ? row : null;
  }
  const signed = v => (v > 0 ? '+' : '−') + Math.abs(v);
  const worth = (l, s) => (!s.much ? msg('camshaft-rest') : l === PITCH ? msg(pick(face.p()[TUNE], 3) ? 'camshaft-semitones' : 'camshaft-scale-steps', { v: signed(s.much) }) : (s.much < 0 ? '−' : '') + Math.abs(s.much) + '%');
  const said = (l, s) => [worth(l, s), s.likely < 100 && msg('camshaft-likely', { n: s.likely }), s.tied && msg('camshaft-tied'), s.glides && msg('camshaft-glides')].filter(Boolean).join(', ');
  const keep = (l, row, id) => face.setRow(l, M().writeRow(row), id);

  /** a stroke over the chosen lane: every step from where it was to where it is takes its place on the line between */
  function press(ev, k0) {
    if (ev.button === 2 && ev.pointerType === 'mouse') { // (the other button of a mouse: the step is empty again)
      const l = lane(), row = rows()[l]; if (ev.currentTarget !== lanes[l].steps[k0]) return;
      Object.assign(meant(row, k0, count(face.p()[long(l)])), { much: 0, likely: 100 }); keep(l, row, 'camshaft.' + ++strokes); face.done();
    }
    if (ev.button) return;
    ev.preventDefault();
    const l = lane(), box = plan.boxes[l], cell = lanes[l].steps[k0], r = lanes[l].run.getBoundingClientRect(), z = r.width / lanes[l].run.offsetWidth || 1;
    const id = 'camshaft.' + ++strokes, len = count(face.p()[long(l)]), row = rows()[l], first = { ...row[k0 % len] }, mid = two(l) && mode === 0; let moved = false, was = null;
    at = k0 % len; roving(l); lanes[l].steps[at].focus({ preventScroll: true });
    const spot = m => {
      const x = (m.clientX - r.left) / z, y = (m.clientY - r.top) / z, line = clamp(Math.floor(y / (box.high + box.gap)), 0, Math.ceil(box.cols / box.per) - 1);
      const k = clamp(line * box.per + clamp(Math.floor(x / box.cell), 0, box.per - 1), 0, box.cols - 1), up = (y - line * (box.high + box.gap));
      return { k, v: mid ? clamp((box.high / 2 - up) / (box.high / 2 - 5), -1, 1) * most(l) : clamp((box.high - 3 - up) / (box.high - 9), 0, 1) * 100, fine: m.shiftKey };
    };
    const set = (k, v, fine) => {
      const s = mode === 2 ? row[k % len] : meant(row, k, len, mode === 3), n = fine ? 1 : mode === 1 ? 5 : by(l);
      if (mode === 0) s.much = Math.round(v / n) * n || 0; else if (mode === 1) s.likely = clamp(Math.round(v / n) * n, 0, 100); else if (mode === 2) s.tied = !first.tied; else s.glides = !first.glides;
    };
    const say = k => { cell.dataset.read = (k % len) + 1 + ' · ' + (mode === 1 ? meant(row, k, len).likely + '%' : mode === 0 ? worth(l, meant(row, k, len)) : said(l, row[k % len])); };
    const move = m => {
      if (!moved && Math.hypot(m.clientX - ev.clientX, m.clientY - ev.clientY) / z < 4) return;
      const to = spot(m), from = moved ? was : { ...spot(ev), v: to.v }; moved = true;
      const far = to.k - from.k; for (let i = 0; i <= Math.abs(far); ++i) set(from.k + Math.sign(far) * i, far ? from.v + (to.v - from.v) * i / Math.abs(far) : to.v, to.fine);
      was = to; keep(l, row, id); say(to.k);
    };
    const over = () => { delete cell.dataset.read; face.done(); };
    root.S88Hold.start(ev, { move, cancel: over, end: () => { if (!moved) { turn(mode === 2 ? row[k0 % len] : meant(row, k0, len, mode === 3), spot(ev).v, l); keep(l, row, id); } over(); } });
  }
  /** a tap, or Enter: on or off, in the way that is chosen */
  function turn(s, v, l) {
    if (mode === 0) { const n = by(l); s.much = s.much ? 0 : Math.round(v / n) * n || (v < 0 ? -n : n); }
    else if (mode === 1) s.likely = s.likely < 100 ? 100 : 50; else if (mode === 2) s.tied = !s.tied; else s.glides = !s.glides;
  }
  function keyed(ev, k) {
    const l = lane(), len = count(face.p()[long(l)]), row = rows()[l], s = mode === 2 ? row[k] : meant(row, k, len, mode === 3), go = { ArrowRight: 1, ArrowLeft: -1 }[ev.key], d = { ArrowUp: 1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[ev.key];
    if (go || ev.key === 'Home' || ev.key === 'End') { at = go ? clamp(k + go, 0, len - 1) : ev.key === 'Home' ? 0 : len - 1; roving(l); lanes[l].steps[at].focus(); }
    else {
      const figure = /^[-\d]$/.test(ev.key) && mode < 2 && !ev.ctrlKey && !ev.metaKey && !ev.altKey;
      if (figure) { // (a number is typed: its figures follow one another)
        typed = performance.now() - typedAt < 1200 && typedOn === l + '.' + k ? typed + ev.key : ev.key; typedAt = performance.now(); typedOn = l + '.' + k;
        const v = Number(typed); if (Number.isFinite(v)) { if (mode === 1) s.likely = clamp(v, 0, 100); else s.much = clamp(v, two(l) ? -most(l) : 0, most(l)); }
      }
      else if (ev.key === 'Enter') turn(s, l === PITCH ? 7 : 80, l);
      else if (ev.key === 'Delete' || ev.key === 'Backspace') Object.assign(s, { much: 0, likely: 100, tied: false, glides: false });
      else if (!d) return;
      else if (mode === 1) s.likely = clamp(s.likely + d * 5, 0, 100);
      else if (mode === 0) { const top = most(l); s.much = clamp(s.much + d * (ev.shiftKey ? 1 : by(l)), two(l) ? -top : 0, top); }
      else { s[mode === 2 ? 'tied' : 'glides'] = d > 0; }
      keep(l, row, 'camshaft.key.' + l + '.' + k); face.done();
    }
    ev.preventDefault(); ev.stopPropagation();
  }
  function roving(l) { lanes[l].steps.forEach((e, k) => { e.tabIndex = k === at ? 0 : -1; }); }

  function mount(el) {
    if (small) return;
    // (in a pane that is not high the lanes are lower, so that all seven are seen)
    const seen = new ResizeObserver(() => { const body = el.closest('.ff-body'); room = el.closest('.ff')?.classList.contains('inside') && body ? body.clientHeight : 0; });
    root.requestAnimationFrame(() => { const body = el.closest('.ff-body'); if (body) seen.observe(body); });
    const id = 'pic.' + face.id + '.';
    lanes = sheet.rows.map((q, l) => {
      const lamp = h('button', { type: 'button', class: 'cs-lamp', 'data-k': id + 'on' + l, 'data-song': face.id + '.p.' + on(l), 'aria-label': msg('fxface-switch', { name: q.label }), onclick: () => { face.put(on(l), face.p()[on(l)] >= 50 ? 0 : 100, 'camshaft.on.' + ++strokes); face.done(); } }, h('i'));
      const word = h('button', { type: 'button', class: 'cs-name', 'data-k': id + 'lane' + l, onclick: () => face.choose(l) }, q.label);
      const tools = h('div', { class: 'cs-tools ff-seg', role: 'radiogroup', 'aria-label': msg('camshaft-draws'), onkeydown: e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
        e.preventDefault(); e.stopPropagation(); mode = (mode + d + MODES.length) % MODES.length; key = ''; face.done(); lanes[l].tools.children[mode].focus();
      } }, MODES.map((m, i) => h('button', { type: 'button', role: 'radio', 'data-k': id + 'mode' + l + '.' + i, onclick: () => { mode = i; key = ''; face.choose(l); face.done(); } }, msg('camshaft-' + m))));
      const art = h('div', { class: 'cs-art', 'aria-hidden': 'true' }), now = h('i', { class: 'cs-now', 'aria-hidden': 'true' }), tail = l >= ECHO ? h('i', { class: 'cs-tail', 'aria-hidden': 'true' }) : null;
      const steps = Array.from({ length: STEPS }, (_, k) => h('div', { class: 'cs-step', role: 'slider', tabindex: -1, 'aria-orientation': 'vertical', 'data-k': id + 'step' + l + '.' + k, onpointerdown: e => press(e, k), onkeydown: e => keyed(e, k), oncontextmenu: e => e.preventDefault() }));
      const end = h('div', { class: 'cs-end', role: 'slider', tabindex: 0, 'data-k': id + 'end' + l, 'data-song': face.id + '.p.' + long(l), 'aria-label': sheet.params[long(l)].label, 'aria-valuemin': 2, 'aria-valuemax': STEPS }, h('i'));
      end.onpointerdown = ev => {
        if (ev.button) return;
        ev.preventDefault(); end.focus({ preventScroll: true });
        const from = count(face.p()[long(l)]), cell = plan.boxes[l].cell, z = end.getBoundingClientRect().width / end.offsetWidth || 1, merge = 'camshaft.' + ++strokes;
        const over = () => { delete end.dataset.read; face.done(); };
        root.S88Hold.start(ev, { cancel: over, end: over, move: m => { ends(l, from + Math.round((m.clientX - ev.clientX) / z / cell), merge); end.dataset.read = face.value(long(l)); } });
      };
      end.onkeydown = ev => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); ends(l, count(face.p()[long(l)]) + d, 'camshaft.end.' + l); face.done(); };
      const run = h('div', { class: 'cs-run' }, art, now, steps, end), e = h('div', { class: 'cs-lane', role: 'group', 'aria-label': q.label }, h('div', { class: 'cs-head' }, lamp, word, tail, tools), run);
      // (a lane that is small is chosen by a tap anywhere on it)
      run.onclick = () => { if (lane() !== l) face.choose(l); };
      el.append(e);
      return { e, lamp, word, tools, art, now, tail, steps, end, run, x: '', lit: '' };
    });
  }
  const ends = (l, n, id) => face.put(long(l), Math.round((clamp(n, 2, STEPS) - 2) / (STEPS - 2) * 100), id);

  /** how large everything is */
  function planned(w, p, texts) {
    const slim = w < 560, coarse = root.matchMedia?.('(pointer: coarse)').matches, tight = !coarse && !slim && room > 0 && room < 390, low = coarse || slim ? 44 : tight ? clamp(Math.floor((room - 126) / 6) - 3, 24, 36) : 36, tall = tight ? 102 : 138, head = slim ? 104 : 168, spare = coarse ? 44 : 24, sel = lane();
    const lens = Array.from({ length: LANES }, (_, l) => count(p[long(l)])), live = lens.filter((_, l) => l === sel || texts[l]), cols = Math.max(16, ...live);
    const boxes = lens.map((len, l) => {
      if (l === sel && slim) { const per = w / 8 >= 44 ? 8 : 4, high = per === 8 ? 76 : 58; return { cell: w / per, high, per, cols: len, gap: 6, tall: Math.ceil(len / per) * (high + 6) - 6 }; }
      const run = w - head - (slim ? 0 : spare); return { cell: run / cols, high: l === sel ? tall : low, per: cols, cols, gap: 0, tall: l === sel ? tall : low };
    });
    return { slim, head, low, boxes, lens, sel };
  }
  function draw(w, p, texts) {
    plan = planned(w, p, texts); plan.plays = texts.map((t, l) => !!t && p[on(l)] >= 50); const all = texts.map((t, l) => M().readRow(t, l)), { sel, slim, head } = plan;
    if (open !== sel) { open = sel; at = 0; }
    at = Math.min(at, plan.lens[sel] - 1);
    lanes.forEach((q, l) => {
      const b = plan.boxes[l], len = plan.lens[l], big = l === sel, wide = Math.min(b.per, b.cols) * b.cell, going = p[on(l)] >= 50;
      q.e.classList.toggle('open', big); q.e.classList.toggle('slim', slim); q.e.toggleAttribute('data-off', !going);
      q.lamp.setAttribute('aria-pressed', String(going)); q.word.setAttribute('aria-pressed', String(big)); q.e.style.setProperty('--head', head + 'px'); q.e.style.setProperty('--low', plan.low + 'px');
      q.tools.hidden = !big; [...q.tools.children].forEach((e, i) => { e.setAttribute('aria-checked', String(i === mode)); e.tabIndex = i === mode ? 0 : -1; });
      q.run.style.height = b.tall + 'px'; q.run.style.width = f1(big && slim ? w : wide) + 'px';
      q.art.innerHTML = svg(big && slim ? w : wide, b.tall, ruled(l, p, len, b, true) + drawn(l, all[l], len, l === LEVEL ? (5 + 0.95 * p[LONG]) / 100 : 1, b, big && mode === 1));
      q.now.style.width = f1(b.cell) + 'px'; q.now.style.height = b.high + 'px'; q.x = '';
      q.end.hidden = !big || slim; q.end.style.left = f1(len * b.cell) + 'px'; q.end.setAttribute('aria-valuenow', String(len)); q.end.setAttribute('aria-valuetext', face.value(long(l)));
      q.steps.forEach((e, k) => {
        const cols = big ? b.cols : 0; e.hidden = k >= cols; if (e.hidden) return;
        const s = meant(all[l], k, len), own = all[l][k % len]; e.style.left = f1(k % b.per * b.cell) + 'px'; e.style.top = Math.floor(k / b.per) * (b.high + b.gap) + 'px'; e.style.width = f1(b.cell) + 'px'; e.style.height = b.high + 'px';
        const shown = b.cell >= 26 && s.much && k < len && (!k || !all[l][k - 1].tied); e.textContent = shown ? (mode === 1 ? s.likely + (b.cell >= (s.likely < 100 ? 28 : 34) ? '%' : '') : l === PITCH ? signed(s.much) : worth(l, s).replace('%', '')) : ''; e.classList.toggle('in', !two(l) || mode === 1 ? (mode === 1 ? s.likely : s.much) / 100 * (b.high - 9) > 21 : false);
        if (k >= len) { e.setAttribute('aria-hidden', 'true'); return; }
        e.removeAttribute('aria-hidden'); e.setAttribute('aria-label', msg('camshaft-step', { lane: name(l), n: k + 1 })); e.setAttribute('aria-valuemin', two(l) ? -(l === PITCH ? 24 : 100) : 0); e.setAttribute('aria-valuemax', l === PITCH ? 24 : 100); e.setAttribute('aria-valuenow', String(s.much)); e.setAttribute('aria-valuetext', said(l, { ...s, tied: own.tied, glides: meant(all[l], k, len, true).glides }));
      });
      if (big) roving(l);
    });
  }
  /** a small one: every lane that has a step, one line each */
  function tiny(w, ht, p, texts) {
    const live = texts.map((t, l) => l).filter(l => texts[l] && p[on(l)] >= 50), high = ht / Math.max(3, live.length), cols = Math.max(16, ...live.map(l => count(p[long(l)])));
    return live.map((l, i) => `<g transform="translate(0 ${f1(i * high)})">${drawn(l, M().readRow(texts[l], l), count(p[long(l)]), l === LEVEL ? (5 + 0.95 * p[LONG]) / 100 : 1, { cell: w / cols, high, per: cols, cols, gap: 0 }, false)}</g>`).join('');
  }
  function look(w, ht, word) {
    const p = face.p(), texts = face.rows();
    if (small) { const k = JSON.stringify([w, ht, p, texts]); if (k !== key) { key = k; plan = tiny(w, ht, p, texts); } return { html: plan, at: {}, word: 'settings', text: '' }; }
    const k = JSON.stringify([w, room, p, texts, lane(), mode]); if (k !== key) { key = k; draw(w, p, texts); }
    // what plays: only transforms and how strong they are
    const row = meter(word), m = row && row.slice(READ), l = plan.sel;
    const awake = m && m[11] > 0.5, away = awake ? (performance.now() - when) / 1000 * face.bpm() / 15 / Math.max(0.1, m[10]) : 0, step = awake ? Math.floor(m[0] + Math.min(0.999, m[1]) + away) : 0;
    lanes.forEach((q, i) => {
      const b = plan.boxes[i], n = step % plan.lens[i], x = `translate(${f1(n % b.per * b.cell)}px, ${Math.floor(n / b.per) * (b.high + b.gap)}px)`, lit = !awake || !plan.plays[i] ? '0' : m[9] >> i & 1 ? '.35' : '1';
      if (q.x !== x) { q.x = x; q.now.style.transform = x; } if (q.lit !== lit) { q.lit = lit; q.now.style.opacity = lit; }
      if (q.tail) { const t = `scaleX(${f1(awake ? clamp(1 + Math.log10(Math.max(1e-4, m[14 + i - ECHO])) / 2.5, 0, 1) : 0)})`; if (q.rings !== t) { q.rings = t; q.tail.style.transform = t; } }
    });
    const time = face.value(35), heard = l === ECHO ? root.S88.heldTime?.('CAMSHAFT', time.toUpperCase(), face.bpm()) : null;
    const text = [name(l), face.value(long(l)), face.value(amount(l)), heard && heard !== time.toUpperCase() && msg('fx-time-held', { time, heard: heard.toLowerCase() })].filter(Boolean).join(' · ');
    return { html: '', at: {}, word: row && word || 'settings', text };
  }
  return { mount, handles: [], look, hear() {}, kinds: [], meterRow: meter, reset() { reading = null; } };
}

// ================================================================== what stands under the picture
/** kit: { ctx, sheet, h, control(k), shown (what is shown again when a setting moves) } */
function board({ ctx, sheet, h, control, shown }) {
  const add = k => { const e = control(k); shown.push(e); return e; }, id = ctx.host.id;
  const always = h('div', { class: 'ff-set cs-always' }, [GRID, SWING, DICE, AGAIN, OUTPUT, 'mix'].map(add)), row = h('div', { class: 'ff-set cs-part' }), keep = shown.length;
  const ofLane = l => [on(l), long(l), amount(l), ...OWN[l]];
  /** a lane as one pattern has it: its steps and its settings, in one Undo */
  function take(l, rows, values) {
    const merge = 'camshaft.take.' + ++strokes;
    ctx.change('insert.row', { k: l, value: rows[l] }, merge);
    for (const k of ofLane(l)) { const v = values[k] ?? sheet.params[k].def; if (v !== (ctx.x().p[k] ?? sheet.params[k].def)) ctx.change('insert.param', { k, value: v }, merge); }
    ctx.host.paint(); ctx.refresh();
  }
  const from = h('button', { type: 'button', class: 'pl-b cs-take', 'data-k': id + '.take', 'aria-haspopup': 'menu', onclick: e => {
    const l = ctx.selected, list = sheet.presets.filter(p => p.rows[l]);
    const len = count(ctx.x().p[long(l)] ?? sheet.params[long(l)].def), row = M().readRow(M().rowsOf(ctx.x())[l], l);
    const write = (steps, more) => { const merge = 'camshaft.lane.' + ++strokes; ctx.change('insert.row', { k: l, value: M().writeRow(steps) }, merge); if (more) ctx.change('insert.param', { k: long(l), value: Math.round((more - 2) / (STEPS - 2) * 100) }, merge); ctx.host.paint(); ctx.refresh(); };
    root.S88Plain.menu(e.currentTarget, [{ head: sheet.rows[l].label }, { label: msg('camshaft-earlier'), go: () => write(shifted(row, len, -1)) }, { label: msg('camshaft-later'), go: () => write(shifted(row, len, 1)) },
      ...(len * 2 <= STEPS ? [{ label: msg('camshaft-twice'), go: () => write(row.map((s, k) => (k < 2 * len ? row[k % len] : s)), len * 2) }] : []), { label: msg('camshaft-clear'), go: () => write([]) }, '-', { head: msg('camshaft-take') }, ...list.map(p => ({ label: p.name, go: () => take(l, p.rows, p.values) })),
      { label: msg('fxface-as-it-starts'), go: () => take(l, sheet.rows.map(r => r.text), {}) }], { label: msg('camshaft-lane') });
  } }, msg('camshaft-lane'));
  ctx.choose = l => {
    if (l === ctx.selected) return;
    ctx.selected = l; shown.splice(keep);
    row.replaceChildren(...ofLane(l).slice(1).map(add), from);
    ctx.refresh();
  };
  ctx.choose(0);
  return [row, always];
}

root.S88Camshaft = { shape, board, held, drawn, count, meant, shifted };
if (typeof module !== 'undefined') module.exports = root.S88Camshaft;
})(typeof window !== 'undefined' ? window : globalThis);
