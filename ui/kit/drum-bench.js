// THE BENCH OF THE DRUM MACHINES (docs/CLONES.md, Drum machines): five panels that differ in one thing, a picture with a hand in
// it, and have the rest alike: its beats, a button a drum with that drum's hits under its name, the steps of the drum in hand, and
// that drum's knobs together. The wide face uses the same keys and map as the other drum machines.
// The 380 px phone panel shows each voice's rhythm on its key and keeps JACQUARD's punched card.
//
//   B.make(id, { face, ink, case, finish, level, knob, point, on, keys, colours, step(i): how far a step stands down, picture or card })
//     dials: { r, w, h, across }: larger knobs, where the picture leaves room
//     picture: { h, small: its heights; print(P, w, h, phone): letters over it;
//                draw(g, c): on a canvas; or light: { kind, house, o(w, h, phone), put(c, …) }, a display of ui/kit/display.js with the hands on its glass, and over(g, c): what else is drawn there with them;
//                hands(c): what can be dragged now, [{ x, y, way, id }], drawn blue here and nothing else is;
//                grab(c, h, x, y): hand H is taken: gives back { move(x, y): it is to stand there, up(): it has been moved }; near(h, x, y): H is under a finger that is not on it
//                tap(c, x, y): a press on what is no hand. A finger that goes on from there scrolls the page }
//     pads: { above, x, y, w, h, dx, dy, per, cap }: the drums on large pads in rows, ABOVE px of them over the steps, and not on a row of keys
//     holds: [label, …]: a key under each of those knobs, and C.STATE.HOLD is the one that is down
//     acts: [[id, word, tip, run(c), is(c)?, can(c)?]]: done to the drum in hand. What RUN gives back, if it is a list of [word, run or list, is it now?], is opened in the place of the beats
//     card: [[id, word, tip, run(c)]]: the pattern is a card with a hole a hit, and these are done to all of it. With light: { kind, house } the display is the card
//     c is { w, h, phone, place, now (ms), voice, state, step, playing, pat, dirty, hit(k): ms since drum k was last struck,
//            knob(voice, label): its value, set(list, label, merge): [[voice, label, value]], run(id, args, how), pick(k), beats, beat(): the one that is in }
//   B.hand(g, x, y, way, held)   what can be dragged in a picture. WAY is 'up', 'across' or 'both'
//   B.letters(g, face, t, x, y, ink)   a word on a canvas, in the machine's own letters, its middle at X, Y
(function (root) {
'use strict';
const D = () => root.S88ClassicDrums, CL = () => root.S88Classics, PT = () => root.S88Parts, BK = () => root.S88DrumBeats;
/** @param {string} t @param {number} x @param {number} y @param {object} o @returns {string} */
const word = (t, x, y, o) => root.S88ClassicLine.word(t, x, y, o);
/** @param {string} k @param {Record<string, string | number>} [a] */
const msg = (k, a) => root.S88L10n.t(k, a);
/** @param {unknown} s */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), f = (/** @type {number} */ v) => String(Math.round(v * 100) / 100), clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), still = () => root.S88True.still();
const PRINT = 10.2, KNOB = [13, 24.5], TAU = Math.PI * 2; // (a capital's height: letters of 14 px)
/** a word in the middle of a place so wide: set closer, and then narrower, until it is in it @param {string} t @param {number} x @param {number} y @param {number} w @param {{ size?: number, wide?: number, anchor?: string }} [o] @returns {string} */
const fit = (t, x, y, w, o = {}) => { const size = o.size || PRINT, at = (/** @type {number} */ track, /** @type {number} */ wide) => root.S88Type.draw(t, { size, track, wide }).w; let track = .14, wide = o.wide || 1; if (at(track, wide) > w) track = .1; if (at(track, wide) > w) wide = Math.max(.6, wide * w / at(track, wide)); return word(t, x, y, { size, track, wide, anchor: o.anchor || 'middle', pen: 1.15 }); };
/** a flat key with its word on it @param {any} o */
const key = o => `<button type="button" class="db-key${o.on ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}" ${o.attr} aria-label="${esc(o.name || o.t)}" title="${esc(o.tip || o.name || o.t)}"${o.press == null ? '' : ` aria-pressed="${!!o.press}"`}${o.off ? ' disabled' : ''} style="left:${f(o.x)}px;top:${f(o.y)}px;width:${f(o.w)}px;height:${f(o.h)}px;--cap:${o.cap}${o.lit ? ';--lit:' + o.lit : ''}"><svg class="pt-ink" aria-hidden="true" style="--pt-ink:${o.ink}">${o.d ? `<path class="cl-way" style="stroke:${o.ink}" d="${o.d}"/>` : fit(o.t, o.w / 2, o.h / 2 + PRINT / 2, o.w - 8)}</svg></button>`;
/** @param {string} hex */
const dark = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 120; }, on = (/** @type {string} */ cap) => (dark(cap) ? '#f3eee1' : '#1b1c20');
let blue = ''; const BLUE = () => blue || (blue = getComputedStyle(document.documentElement).getPropertyValue('--blue').trim() || '#3a63cc');
/** @param {CanvasRenderingContext2D} g @param {number} x @param {number} y */
function hand(g, x, y, way = 'both', held = false) {
  const r = held ? 13 : 11.5; g.save(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x, y + 1.5, r + 1.4, 0, TAU); g.fill(); g.fillStyle = BLUE(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (way !== 'across') { g.moveTo(x, y - 6); g.lineTo(x, y + 6); for (const s of [-1, 1]) { g.moveTo(x - 2.6, y + s * 3.4); g.lineTo(x, y + s * 6); g.lineTo(x + 2.6, y + s * 3.4); } } if (way !== 'up') { g.moveTo(x - 6, y); g.lineTo(x + 6, y); for (const s of [-1, 1]) { g.moveTo(x + s * 3.4, y - 2.6); g.lineTo(x + s * 6, y); g.lineTo(x + s * 3.4, y + 2.6); } }
  g.stroke(); g.restore();
}
const cut = new Map(); // (a word's lines, made once)
/** @param {CanvasRenderingContext2D} g @param {string} face @param {string} t @param {number} x @param {number} y @param {string} ink */
function letters(g, face, t, x, y, ink) {
  let q = cut.get(face + t); if (!q) { const d = / d="([^"]*)"/.exec(root.S88Type.use(face, () => word(t, 0, 4.6, { size: 9.2, track: .1 }))); cut.set(face + t, q = new Path2D(d ? d[1] : '')); }
  g.save(); g.translate(x, y); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 1.25; g.strokeStyle = ink; g.stroke(q); g.restore();
}

// ---- where everything stands, 1200 wide and 380
function plan(phone, q, voices) {
  const n = voices + 1, P = q.picture, card = !!q.card;
  if (phone) {
    const cols = n === 9 ? 3 : n > 15 ? 4 : 5, rows = Math.ceil(n / cols), some = q.holds, beat = { x: 10, y: 22, w: 276, h: 44 }, swing = [330, 26], pic = P && { x: 10, y: 105, w: 360, h: P.small }, tw = 360 / cols; let y = card ? 94 : pic.y + pic.h + 12;
    const at = { w: 380, beat, swing, pic, book: { x: 10, y: 70, w: 360, h: 474 } }; if (card) { at.tiles = { x: 6, y, w: 368 / 7, h: 49, cols: 7, gap: 5, short: true }; y += 2 * 49 + 3; at.halves = { x: 2, y, w: 376, h: 44 }; at.card = { x: 3, y: y + 50, w: 374, h: 322, left: 22, cw: 44, top: 7, rh: 44, rows: 7 }; at.acts = { x: 10, y: y + 380, w: 360, h: 44 }; y += 436; }
    const tiles = () => { at.tiles = { x: 10, y, w: tw, h: 49, cols, gap: 5 }; y += rows * 49 + 5; }, edit = () => { at.modes = { x: 10, y, w: 73, h: 44, across: 5 }; y += 52; if (!card) { at.steps = { x: 10, y, cw: 45, h: 50, row: 68, per: 8, gap: .5 }; y += 2 * 68 + 4; } at.pattern = { y }; y += 68; };
    if (!card) tiles(); edit(); at.bank = y; y += 272; at.name = { x: 14, y: y + 14 }; at.knobs = { x: 10, y: y + 32, w: 90, h: 86, across: 4 }; at.h = y + 32 + 2 * 86 + 4;
    if (some) { y += 118; at.holds = { x: 10, y, w: 90, h: 44 }; y += 60; at.outs = { x: 10, y, w: 90, h: 100 }; y += 108; at.acts = { x: 10, y, w: 90, h: 44 }; at.h = y + 52; } return at;
  }
  const top = card ? 248 : P.h + 26 + (q.pads?.above || 0);
  return { w: 1200, h: top + 476, beat: { x: 686, y: 18, w: 370, h: 46 },
    swing: [1126, 18], book: { x: 684, y: 72, w: 492, h: 412 },
    pic: P && { x: 18, y: 10, w: 636, h: P.h },
    name: { x: 688, y: 99 },
    knobs: { x: card ? 18 : 680, y: card ? 100 : 126, w: 124, h: 106,
      across: card ? 8 : 4, ...q.dials },
    ...(q.holds ? { holds: { x: 680, y: 234, w: 124, h: 44 }, outs: { x: 680, y: 290, w: 124, h: 108 }, acts: { x: 680, y: 406, w: 124, h: 48 } } : {}) };
}

// ---- the pattern, all of it drawn again when it changes: the drums, what a press does, the steps or the card, and which pattern it is
function steps(o) {
  const X = D(), q = o.bench, at = o.at, phone = o.fold === 8, state = X.stateOf(o), { tr, p, pat } = X.pattern(o), V = o.machine.voices, all = X.read(pat, root.S88.padsOf(tr)), pages = Math.ceil(pat.len / 16); if (state.voice >= V.length) state.voice = 0; state.page = clamp(state.page, 0, pages - 1); if (state.half && state.page * 16 + 8 >= pat.len) state.half = 0;
  const from = state.page * 16, V0 = state.voice < 0 ? null : V[state.voice], mine = V0 ? all[state.voice] : null, name = V0 ? X.voiceName(o.machine, state.voice, tr) : 'ACCENT', ink = [], out = [], K = q.keys;
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} attr @param {string} t @param {string} label @param {object} [more] */
  const small = (x, y, w, h, attr, t, label, more = {}) => out.push(key({ x, y, w, h, attr, t, name: label, cap: K, ink: on(K), ...more })), hit = (k, i) => (k < 0 ? X.accented(pat, i) || state.wait.has(i) : !!all[k][i]), hard = (k, i) => !!(k >= 0 && all[k][i] && all[k][i].a), said = (nm, k, i) => esc([`${nm} step ${i + 1}`, hard(k, i) ? 'accented' : '', ...(k < 0 ? [] : X.extras(pat, k, i, all[k][i]))].filter(Boolean).join(', '));
  // the drums: a press is heard, and takes it in hand
  if (at.tiles) { const T = at.tiles; (q.pads ? [...o.order, -1] : [-1, ...(q.card ? [...o.order].reverse() : o.order)]).forEach((k, i) => {
    const w = T.w - T.gap, h = T.h - T.gap, nm = k < 0 ? 'ACCENT' : X.voiceName(o.machine, k, tr), t = T.short ? (k < 0 ? 'AC' : V[k][1]) : nm, cap = k < 0 ? q.level : K, m = (w - 12) / 16; let marks = ''; for (let c = 0; c < 16 && from + c < pat.len; ++c) { const is = hit(k, from + c); marks += `<rect x="${f(6 + c * m + .6)}" y="${is ? h - 13 : h - 9}" width="${f(m - 1.2)}" height="${is ? 7 : 2}"${is ? '' : ` opacity="${c % 4 ? .28 : .55}"`}/>`; }
    out.push(`<button type="button" class="db-tile" data-cl-voice="${k}" aria-pressed="${k === state.voice}" aria-label="${esc(nm)}" title="${esc(msg(k < 0 ? 'drum-key-accent-tip' : 'drum-key-voice-tip'))}" style="left:${f(T.x + T.gap / 2 + i % T.cols * T.w)}px;top:${f(T.y + Math.floor(i / T.cols) * T.h)}px;width:${f(w)}px;height:${h}px;--cap:${cap}"><svg class="pt-ink" aria-hidden="true" style="--pt-ink:${on(cap)}">${marks ? `<g class="db-marks" fill="${on(cap)}">${marks}</g>` : ''}${fit(t, w / 2, h / 2 + 1, w - 8)}</svg></button>`);
  }); }
  X.MODES.forEach((m, i) => { const M = at.modes, is = state.mode === m; small(M.x + i % M.across * M.w, M.y + Math.floor(i / M.across) * (M.h + 6), M.w - 4, M.h, `data-cl-mode="${m}"`, X.modeWord(m).toUpperCase(), X.modeWord(m), { press: is, on: is, tip: msg('drum-mode-' + m + '-tip'), ...(is ? { cap: q.on, ink: '#1b1c20' } : {}) }); });
  /** @param {number} k @param {number} i @param {string} cls @param {string} box */
  const hole = (k, i, cls, box, inner = '') => { const there = i < pat.len, lit = there && hit(k, i); out.push(`<button type="button" class="${cls}${lit ? ' is-on' : ''}${there && hard(k, i) ? ' is-hard' : ''}${k === state.voice ? ' is-mine' : ''}" data-cl-step="${i}"${q.card ? ` data-cl-pad="${k}"` : ''} aria-pressed="${lit}" aria-label="${said(k < 0 ? 'ACCENT' : V[k][0], k, i)}"${there ? '' : ' disabled'} style="${box}"><i data-cl-lamp="${i}" data-on="0"></i>${inner}</button>`); };
  /** @param {number} k @param {number} i @param {number} w @param {number} h @param {string} colour */
  const signs = (k, i, w, h, colour) => { const l = k >= 0 && i < pat.len && all[k][i] ? X.extras(pat, k, i, all[k][i]) : [], most = Math.floor((h - 1) / 12); if (l.length > most) l.splice(0, 2, l[0][0] + l[1]); /* (a flam that is rolled too: one line) */ return l.length ? `<svg class="pt-ink" aria-hidden="true" style="--pt-ink:${colour}">${l.map((t, j) => fit(t, w / 2, h / 2 + 4.6 + (j - (l.length - 1) / 2) * 12, w - 6)).join('')}</svg>` : ''; };
  if (q.card) { // (a page of the card on a phone is eight steps of six drums and the accents, so that a hole is as large as a finger and the card is no longer than the screen: the row of drums that is in hand)
    const C = at.card, per = phone ? 8 : 16, half = phone ? state.half || 0 : 0, first = from + half * 8; const CARD = q.light ? '#e9dcc0' : '#3c3427'; let print = ''; if (!q.light) out.push(`<div class="db-card" style="left:${C.x}px;top:${C.y}px;width:${C.w}px;height:${C.h}px"></div>`);
    if (C.rows && state.voice >= 0) state.side = o.order.indexOf(state.voice) < C.rows - 1 ? 0 : 1; const some = C.rows ? o.order.slice(...(state.side === 0 ? [0, C.rows - 1] : [C.rows - 1])) : o.order;
    [...some, -1].forEach((k, r) => {
      const nm = k < 0 ? 'ACCENT' : V[k][0], y = C.y + C.top + r * C.rh, mineIs = k === state.voice; if (mineIs) out.push(`<div class="db-line" style="left:${C.x}px;top:${f(y)}px;width:${C.w}px;height:${C.rh}px"></div>`);
      if (phone) print += fit(k < 0 ? 'AC' : V[k][1], C.x + C.left / 2 + 1, y + C.rh / 2 + 4.6, C.left - 3); else out.push(`<button type="button" class="db-row" data-cl-voice="${k}" aria-pressed="${mineIs}" aria-label="${esc(nm)}" title="${esc(nm + ': hear it')}" style="left:${C.x + 2}px;top:${f(y)}px;width:${C.left - 4}px;height:${C.rh}px"><svg class="pt-ink" aria-hidden="true" style="--pt-ink:${CARD}">${fit(nm, C.left - 16, C.rh / 2 + 4.6, C.left - 26, { anchor: 'end' })}</svg></button>`);
      for (let c = 0; c < per; ++c) { const i = first + c; hole(k, i, `db-hole${c % 4 ? '' : ' is-beat'}`, `left:${f(C.x + C.left + c * C.cw)}px;top:${f(y)}px;width:${f(C.cw)}px;height:${C.rh}px;--p:${k >= 0 && i < pat.len && all[k][i] ? (all[k][i].was.p ?? 100) / 100 : 1}`, signs(k, i, C.cw, C.rh, '#2b2013')); }
    }); ink.push(`<g style="--pt-ink:${CARD}">${print}</g>`);
    if (phone) { const H = at.halves, tabs = Math.ceil(pat.len / 8), w = H.w / tabs; for (let i = 0; i < tabs; ++i) { const is = i === state.page * 2 + half; small(H.x + i * w + 1, H.y, w - 2, H.h, `data-db-half="${i}"`, tabs > 4 ? String(i * 8 + 1) : `${i * 8 + 1}-${Math.min(pat.len, i * 8 + 8)}`, `Steps ${i * 8 + 1} to ${Math.min(pat.len, i * 8 + 8)}`, { press: is, on: is, ...(is ? { cap: q.on, ink: '#1b1c20' } : {}) }); } }
    q.card.forEach(([k, t, tip], i) => { const A = at.acts, w = A.w / q.card.length; small(A.x + i * w + 2, A.y, w - 4, A.h, `data-db-do="${k}"`, t, tip); });
  } else { const S = at.steps; for (let c = 0; c < 16; ++c) {
    const i = from + c, w = S.cw - 2 * S.gap, x = S.x + c % S.per * S.cw, y = S.y + Math.floor(c / S.per) * S.row + (q.step && !phone ? q.step(c) : 0);
    hole(state.voice, i, 'db-step', `left:${f(x + S.gap)}px;top:${f(y)}px;width:${f(w)}px;height:${S.h}px;--cap:${q.colours[c >> 2]}`, signs(state.voice, i, w, S.h - 8, '#1b1c20')); if (c % 4 === 0 && i < pat.len) ink.push(word(String(i + 1), x + S.cw / 2, y + S.h + 13, { size: PRINT, pen: 1.15 }));
  } }
  const G = at.pattern;
  /** @param {string} id @param {number} x @param {number} y @param {number} w @param {string} t @param {object} [more] */
  const command = (id, x, y, w, t, more = {}) =>
    small(x, y, w, 44, `data-cl-do="${id}"`, t, t, { tip: msg('drum-key-'+id+'-tip'), ...more });
  command('len', 10, G.y, 98, X.keyWord('len') + ' ' + pat.len);
  command('next', 132, G.y, 112, X.keyWord('page') + ' ' + (state.page+1) + '/' + pages, { off: pages < 2 });
  command('clear', 268, G.y, 100, X.keyWord('clear'));
  command('bank', 10, at.bank, 84, X.keyWord('bank') + ' ' + X.bankName(state.bank));
  command('copy', 10, at.bank+68, 84, X.keyWord('copy'), { on: state.copy != null, press: state.copy != null });
  ink.push(fit(X.keyWord('pattern'), 52, at.bank+160, 80));
  for (let i = 0; i < 16; i++) {
    const n = state.bank*16+i, status = X.keyStatus(o, tr, p, n);
    const label = X.bankName(state.bank)+(i+1);
    const mark = { current: '>', full: '*', queued: '+', empty: '' }[status];
    small(118+i%4*66, at.bank+(i>>2)*66, 44, 44, `data-cl-pattern="${n}"`,
      mark+label, label+' '+X.keyWord(status), { press: n === p, on: n === p,
        cap: n === p ? q.on : K, tip: msg('drum-key-pattern-tip') });
  }
  return `<div class="cl-lane cl-drums db-lane${q.card ? ' has-card' : ''}${q.light ? ' has-light' : ''}" style="left:0;top:0;width:${at.w}px;height:${at.h}px;--lit:${q.on};--pt-ink:${q.ink}" role="group" aria-label="${X.keyWord('steps')}">${out.join('')}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg></div>`;
}

// ---- which of its beats a pattern is, if it is one: what is in the pattern says, and nothing is remembered beside it
const sums = new Map(), sum = (hits, len) => len + '|' + hits.map(h => h.join()).sort().join(';');
const beatSums = m => { let l = sums.get(m.id); if (!l) sums.set(m.id, l = BK().of(m.id).map(b => { const r = BK().read(m, b); return sum(r.hits.map(([k, s, q]) => [k, s, q.a ? 1 : 0, q.r || 1, q.p || 100]), r.len); })); return l; };
const beatOf = (m, pat) => beatSums(m).indexOf(sum(pat.notes.filter(q => q.s < pat.len).map(q => [q.n, q.s, q.a ? 1 : 0, q.r || 1, q.p]), pat.len));

function make(id, q) {
  const m = { id, ...root.S88DrumMachines.defs[id] }, V = m.voices, P0 = q.picture || {}, G0 = P0.light || q.light, order = q.order || V.map((_, k) => k);
  const spec = phone => {
    const at = plan(phone, q, V.length), controls = [], leaves = [[-1, 'ACCENT'], ...order.map(k => [k, V[k][0]])], pic = at.pic, B0 = at.beat, side = phone ? 44 : 50, K = q.keys;
    const knob = (k, voice, x, y, more) => controls.push({ k, voice, x, y: y + KNOB[1] + (at.knobs.r ? 6 : 0), r: at.knobs.r || KNOB[0], model: q.model || 'ribs', cap: q.knob, point: q.point, label: k, w: 50, ...more });
    knob('SHUFFLE', 'TIME', ...at.swing);
    for (const [k, name] of leaves) (k < 0 ? ['LEVEL'] : ['LEVEL', ...V[k][3].split(' ')]).forEach((t, j) => knob(t, name, at.knobs.x + at.knobs.w * (j % at.knobs.across + .5), at.knobs.y + at.knobs.h * Math.floor(j / at.knobs.across), { leaf: 'v' + k, ...(t === 'LEVEL' ? { cap: q.level } : {}) }));
    (m.outs || []).forEach((u, j) => knob(u.label, u.module, at.outs.x + at.outs.w * (j % 4 + .5), at.outs.y + 24 + at.outs.h * Math.floor(j / 4)));
    const heads = P => (m.outs || []).filter((u, j, l) => l.findIndex(v => v.module === u.module) === j).map(u => { const l = m.outs.map((v, j) => (v.module === u.module ? j : -1)).filter(j => j >= 0), a = at.outs.x + at.outs.w * l[0], w = at.outs.w * l.length; return P.word(u.module, a + w / 2, at.outs.y + 8, { size: 9.2, track: .1 }); }).join('');
    return { face: q.face, w: at.w, h: at.h, ink: q.ink, laneInk: q.ink, controls, long: phone, made: q.made,
      body: P => P.plate(0, 0, at.w, at.h, q.case, q.finish || 'satin', 2, 'cl-body') + '<i class="db-mark" hidden></i>' + (G0 && (pic || phone) ? (l => root.S88Display.screen(l, ' data-db-light') + (q.light && phone ? '' : root.S88Display.shine(l, 'is-flat') + root.S88Display.house(G0.house, l)))((b => [b.x, b.y, b.w, b.h])(pic || at.card)) : '') + (pic ? `<div class="db-pic${P0.light ? ' is-glass' : ''}" data-db-pic style="left:${pic.x}px;top:${pic.y}px;width:${pic.w}px;height:${pic.h}px"><canvas aria-hidden="true"></canvas><svg class="pt-ink" aria-hidden="true">${P0.print ? P0.print(P, pic.w, pic.h, phone) : ''}</svg></div>` : '') + (m.outs ? `<svg class="pt-ink db-heads" aria-hidden="true">${heads(P)}</svg>` : ''),
      over: (P, face) => {
        const now = beatNow(face.place), cap = K, ink = on(K), y = B0.y, h = B0.h, none = empty(face.place);
        const actions = phone ? '' : (q.card || []).map(([k, t, tip], i) =>
          key({ x: 24+i*146, y, w: 94, h, attr: `data-db-do="${k}"`, t, tip, cap, ink })).join('');
        const gap = phone ? 4 : 26;
        return actions + key({ x: B0.x, y, w: side, h, attr: 'data-db="before"', name: msg('drum-beats-before'), t: D().keyWord('beat-prev'), cap, ink }) + key({ x: B0.x + B0.w - side, y, w: side, h, attr: 'data-db="next"', name: msg('drum-beats-next'), t: D().keyWord('beat-next'), cap, ink })
          + key({ x: B0.x + side + gap, y, w: B0.w - 2 * (side + gap), h, attr: `data-db="book" data-is="${esc(now)}"`, t: now, name: msg('drum-beats') + ': ' + now, cap, ink, lit: q.on, cls: 'db-call' + (none ? ' is-asking' : '') })
          + (q.holds || []).map((t, i) => { const H = at.holds; return key({ x: H.x + i * H.w + H.w / 2 - 22, y: H.y, w: 44, h: 44, attr: `data-db-hold="${t}"`, t: '', d: 'M14 13V31M22 13V31M30 13V31M10.5 26H17.5M18.5 17H25.5M26.5 22H33.5', name: msg('drum-holds') + ': ' + t, tip: msg('drum-holds-tip'), press: i === 0, on: i === 0, cap, ink, lit: q.on }); }).join('')
          + (q.acts || []).map(([k, t, tip], i) => { const A = at.acts; return key({ x: A.x + i * A.w + 4, y: A.y, w: A.w - 8, h: A.h, attr: `data-db-act="${k}"`, t: t(), tip: tip(), cap, ink, lit: q.on }); }).join('')
          + (q.acts ? `<div class="db-book is-many" data-db-list hidden style="--on:${q.on};left:${at.book.x}px;top:${at.book.y}px;width:${at.book.w}px;height:${at.book.h}px" role="group"></div>` : '')
          + leaves.map(([k, name]) => `<div class="cl-leaf db-name" data-cl-leaf="v${k}" hidden><svg class="pt-ink" aria-hidden="true">${P.word(name, at.name.x, at.name.y, { size: 11, anchor: 'start', track: .2, pen: 1.4 })}</svg></div>`).join('')
          + `<div class="db-book" data-db-book hidden style="--on:${q.on};left:${at.book.x}px;top:${at.book.y}px;width:${at.book.w}px;height:${at.book.h}px" role="group" aria-label="${esc(msg('drum-beats'))}">${BK().of(id).map((b, i) => `<button type="button" class="db-page" data-db-beat="${i}">${esc(b.name)}</button>`).join('')}</div>`; },
      drums: { x: 0, y: phone ? 0 : at.h-476, colours: q.colours, fold: phone ? 8 : 16, bench: q, at, order },
      tick: (box, track, face) => tick(box, face, pic, phone, at.card, at) };
  };
  const empty = place => !D().pattern(place).pat.notes.length;
  const beatNow = place => { const pat = D().pattern(place).pat, i = beatOf(m, pat); return (pat.notes.length ? i >= 0 ? BK().of(id)[i].name : msg('drum-beats-own') : msg('drum-beats-none')).toUpperCase(); };

  function tick(box, face, pic, phone, C, at) {
    const o = { ...face.spec.drums, ...face.place }, state = D().stateOf(o), cv = box.querySelector('[data-db-pic] canvas'), lit = G0 && (pic || phone) && root.S88Display.view(box.querySelector('[data-db-light]'), G0.kind, pic ? { w: pic.w, h: pic.h, ...P0.light.o(pic.w, pic.h, phone) } : { w: C.w, h: C.h, cols: phone ? 8 : 16, rows: C.rows || order.length + 1, left: C.left, top: C.top, cw: C.cw, rh: C.rh }), g = cv && cv.getContext('2d'), book = box.querySelector('[data-db-book]'), lane = () => { const u = o.unit && root.S88RackTracks.where(o.track, o.unit); return u >= 0 && u !== '' && u != null ? u : o.track; };
    let hot = null, shown = null, seen = null, kit = null, vals = new Map(), step = -1, drag = false, last = 0, size = 0, looked = -1e9, looks = 0, names = '', heldNow = ''; const hits = new Map(), song = () => root.S88.song;
    const c = { w: pic ? pic.w : 0, h: pic ? pic.h : 0, phone, place: o, machine: m, state, now: 0, voice: 0, step: -1, playing: false, pat: null, dirty: true, still: still(), beats: BK().of(id),
      hit: k => (hits.has(k) ? c.now - hits.get(k) : 1e9), knob: (voice, label) => { const p = vals.get(voice + '.' + label); return p ? p.value : 0; },
      set: (list, label, merge) => { const set = {}; for (const [v, k, x] of list) set[v + '.' + k] = clamp(Math.round(x * 100) / 100, 0, 10); return D().run(o, 'track.knobs', { t: o.track, set }, { label, merge: 'bench ' + o.track + ' ' + (o.unit || '') + ' ' + merge }); },
      run: (cmd, args, how) => D().run(o, cmd, args, how), pick: k => { const b = box.querySelector(`[data-cl-voice="${k}"]`); if (b) b.click(); },
      beat: () => beatOf(m, D().pattern(o).pat), put: (b, merge) => D().run(o, 'drum.beat', b, { label: msg('drum-beats'), ...(merge ? { merge } : {}) }) };
    const redrawn = () => { const b = box.querySelector('[data-db="book"]'), t = beatNow(o); if (b && b.dataset.is !== t) { b.dataset.is = t; b.classList.toggle('is-asking', empty(o)); b.setAttribute('aria-label', msg('drum-beats') + ': ' + t); b.querySelector('svg').innerHTML = root.S88Type.use(q.face, () => fit(t, b.offsetWidth / 2, b.offsetHeight / 2 + PRINT / 2, b.offsetWidth - 8)); } const i = c.beat(); book.querySelectorAll('.db-page').forEach((e, j) => e.classList.toggle('is-on', j === i)); };
    // (a list that one of its acts opened, and the lists in it)
    const list = box.querySelector('[data-db-list]'); if (q.holds && !state.hold) state.hold = q.holds[0]; let rows = [], by = null;
    const open = l => { rows = l; list.innerHTML = l.map(([t, , is], i) => `<button type="button" class="db-page${is ? ' is-on' : ''}" data-db-item="${i}">${esc(t)}</button>`).join(''); list.hidden = false; list.firstElementChild?.focus({ preventScroll: true }); }, shut = () => { if (!list || list.hidden) return; list.hidden = true; by?.focus({ preventScroll: true }); };
    const lights = (b, is) => { b.classList.toggle('is-on', is); b.setAttribute('aria-pressed', is); b.style.setProperty('--cap', is ? q.on : K); }, K = q.keys;
    const keysNow = () => { box.querySelectorAll('[data-db-hold]').forEach(b => { const is = b.dataset.dbHold === state.hold; lights(b, is); }); box.querySelectorAll('[data-db-act]').forEach(b => { const a = q.acts.find(x => x[0] === b.dataset.dbAct); if (a[4]) { lights(b, !!a[4](c)); } if (a[5]) b.disabled = !a[5](c); }); };
    const put = i => { const l = c.beats, b = l[(i + l.length) % l.length]; c.put(BK().read(m, b)); D().turnTo(state, 0); };
    box.classList.toggle('is-phone', phone);
    box.addEventListener('click', ev => {
      const b = ev.target.closest('[data-db],[data-db-beat],[data-db-do],[data-db-half],[data-db-hold],[data-db-act],[data-db-item]'); if (!b) { if (!book.hidden) book.hidden = true; if (list) list.hidden = true; return; } const d = b.dataset;
      if (d.dbHold) { state.hold = d.dbHold; c.dirty = true; return; }
      if (d.dbAct) { book.hidden = true; if (!list.hidden) { shut(); return; } by = b; const got = q.acts.find(x => x[0] === d.dbAct)[3](c); if (Array.isArray(got)) open(got); c.dirty = true; return; }
      if (d.dbItem) { const to = rows[+d.dbItem][1]; if (Array.isArray(to)) open(to); else { shut(); to(); c.dirty = true; } return; }
      if (list) list.hidden = true;
      if (d.db === 'book') { book.hidden = !book.hidden; if (!book.hidden) (book.querySelector('.is-on') || book.firstElementChild).focus({ preventScroll: true }); } else if (d.dbBeat != null) { put(+d.dbBeat); book.hidden = true; } else if (d.db) { const i = c.beat(); put(i < 0 ? (d.db === 'next' ? 0 : -1) : i + (d.db === 'next' ? 1 : -1)); } else if (d.dbHalf != null) { D().turnTo(state, d.dbHalf * 8); state.redraw(); } else { const k = q.card.find(x => x[0] === d.dbDo); if (k) { k[3](c); c.dirty = true; } }
    });
    book.addEventListener('keydown', ev => { const l = [...book.children], i = l.indexOf(document.activeElement); if (ev.key === 'Escape') { book.hidden = true; box.querySelector('[data-db="book"]').focus({ preventScroll: true }); } else { const by = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 10, ArrowLeft: -10 }[ev.key]; if (!by) return; const e = l[clamp(i + by, 0, l.length - 1)]; e.focus({ preventScroll: true }); } ev.preventDefault(); ev.stopPropagation(); });
    list?.addEventListener('keydown', ev => { const l = [...list.children], i = l.indexOf(document.activeElement), per = getComputedStyle(list).gridTemplateColumns.split(' ').length; if (ev.key === 'Escape') shut(); else { const go = { ArrowDown: per, ArrowUp: -per, ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!go) return; l[clamp(i + go, 0, l.length - 1)].focus({ preventScroll: true }); } ev.preventDefault(); ev.stopPropagation(); });
    const hands = () => (P0.hands ? P0.hands(c) : []), spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * pic.w, (e.clientY - r.top) / r.height * pic.h]; };
    /** the hand under a finger: the blue itself before anything that lies beside it */
    const under = (x, y) => { const l = hands(); return root.S88Reach.near(l, x, y) || l.find(h => P0.near && P0.near(h, x, y)); };
    if (cv) {
      cv.hands = hands; // (for a test to find them)
      let taken = false; const over = id => { if (id === hot) return; hot = id; c.dirty = true; }; // (TAKEN: what goes up here was no tap)
      cv.addEventListener('touchstart', ev => { if (ev.touches.length === 1 && under(...spot(ev.touches[0]))) ev.preventDefault(); }, { passive: false }); // (off a hand, a finger scrolls)
      cv.addEventListener('pointermove', ev => { if (drag) return; const h = under(...spot(ev)); cv.style.cursor = h ? 'grab' : 'pointer'; if (ev.pointerType !== 'touch') over(h ? h.id : null); }); cv.addEventListener('pointerleave', () => { if (!drag) over(null); });
      cv.addEventListener('pointerdown', ev => {
        taken = false; if (ev.button) return; const [x, y] = spot(ev), h = under(x, y); if (!h) return; taken = true;
        let took = null, moved = false; const done = () => { drag = false; c.hold = null; if (ev.pointerType === 'touch') hot = null; cv.style.cursor = ''; c.dirty = true; };
        // (held before it changes anything: Escape or a second finger, and none of it has been)
        if (!root.S88Hold.start(ev, { move: e => { const [u, v] = spot(e); if (!took || !moved && Math.hypot(u - x, v - y) < 2) return; moved = true; took.move(h.x + u - x, h.y + v - y); c.dirty = true; }, end: () => { if (moved) took?.up?.(); done(); }, cancel: done })) return;
        c.grip = Date.now(); ev.preventDefault(); cv.setPointerCapture(ev.pointerId); drag = true; hot = c.hold = h.id; cv.style.cursor = 'grabbing'; took = P0.grab(c, h, x, y); c.dirty = true;
      });
      cv.addEventListener('click', ev => { if (taken) { taken = false; return; } if (P0.tap) { P0.tap(c, ...spot(ev)); c.dirty = true; } });
    }
    // (the card's light is what its holes are, those too that are being cut by a finger that is still down)
    let holes = null; if (lit && !pic) new MutationObserver(() => { holes = null; c.dirty = true; }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    const through = (open, lamp) => { const per = phone ? 8 : 16, first = state.page * 16 + (phone ? (state.half || 0) * 8 : 0); if (!holes) holes = [...box.querySelectorAll('.db-hole')].map(e => [e.classList.contains('is-on') ? Math.max(.12, +e.style.getPropertyValue('--p') || 1) : 0, e.classList.contains('is-hard') ? 1 : 0]); holes.forEach((q, i) => { open[2 * i] = q[0]; open[2 * i + 1] = q[1]; }); const col = c.step - first; if (c.step >= 0 && col >= 0 && col < per) { lamp.at = col; lamp.on = 1; } };
    const see = () => {
      const now = c.now = performance.now(), { tr, pat } = D().pattern(o); c.playing = D().playing(); c.pat = pat;
      if (state.voice !== shown) { shown = c.voice = state.voice; box.querySelectorAll('[data-cl-leaf]').forEach(e => { e.hidden = e.dataset.clLeaf !== 'v' + shown; }); PT().show(box); c.dirty = true; }
      if (tr.kit !== kit) { kit = c.kit = tr.kit; if (m.sampler) root.S88Type.use(q.face, () => { for (const e of box.querySelectorAll('.db-name')) { const k = +e.dataset.clLeaf.slice(1); if (k >= 0) e.querySelector('svg').innerHTML = word(D().voiceName(m, k, tr), at.name.x, at.name.y, { size: 11, anchor: 'start', track: .2, pen: 1.4 }); } if (names && names !== m.voices.map((_, k) => kit[k]?.name).join()) D().stateOf(o).redraw?.(); names = m.voices.map((_, k) => kit[k]?.name).join(); }); vals = new Map(D().params(o).map(p => [p.key, p])); c.dirty = true; } if (pat !== seen) { seen = pat; redrawn(); c.dirty = true; }
      const raw = c.playing && root.S88.playSteps ? Math.floor(root.S88.playSteps[lane()]) : -1, s = raw >= 0 ? raw % pat.len : -1;
      if (s !== step) {
        step = c.step = s;
        c.dirty = true;
        if (s >= 0 && !P0.byStep) for (const q of pat.notes) if (q.s === s) hits.set(q.n, now);
      }
      if (state.struck && hits.get(state.struck.k) !== state.struck.at) { hits.set(state.struck.k, state.struck.at); state.struck = null; c.dirty = true; }
      if (q.acts && (c.dirty || state.hold !== heldNow)) { heldNow = state.hold; keysNow(); }
      if (!cv) { if (lit) { if (c.dirty) ++looks; c.dirty = false; lit.tick(looks, false, through, false); } return; }
      // (drawn only while something moves: a drum that rings, a hand, a step)
      const alive = !c.still && (P0.byStep && c.playing || [...hits.values()].some(t => now - t < 2600));
      if (lit) { if (c.dirty) ++looks; lit.tick(looks, alive, (...a) => P0.light.put(c, ...a), drag); }
      if (!(c.dirty || drag || alive && !lit) || now - last < 30) return; last = now;
      if (now - looked > 700) { looked = now; const z = Math.min(3, Math.max(1, cv.getBoundingClientRect().width / pic.w * (root.devicePixelRatio || 1))); if (Math.abs(z - size) > .05) { size = z; cv.width = Math.round(pic.w * z); cv.height = Math.round(pic.h * z); c.zoom = z; c.fresh = true; } }
      c.dirty = false; g.setTransform(size, 0, 0, size, 0, 0); if (lit) { g.clearRect(0, 0, pic.w, pic.h); if (P0.light.over) P0.light.over(g, c); } else P0.draw(g, c); for (const h of hands()) (lit ? root.S88Display : root.S88DrumBench).hand(g, h.x, h.y, h.way, lit ? h.id === hot : h.held); c.fresh = false;
    };
    if (lit) see.pause = lit.pause; return see;
  }
  const wide = spec(false); wide.small = spec(true); CL().define(id, wide);
}
root.S88DrumBench = { make, steps, beatOf, hand, letters };
})(typeof window !== 'undefined' ? window : globalThis);
