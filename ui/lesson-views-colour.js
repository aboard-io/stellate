// THE INSTRUMENT OF THE LESSONS IN FORM AND COLOUR (ui/lesson-room.js draws the lesson round it; what it does is ui/os/app/colour-room.js):
// an example as a score. Its parts are lanes with their notes, its blocks stand above them, and a line goes along with the music. What
// the step lets you change is on the score itself where it can be: a block to name or take out, a part's block to silence, a note to
// hand to another player. Below it are the sounds to choose from, each with its measured partials, the sliders, and the pad you
// tap (F on a keyboard). Its looks: ui/kit/lesson-colour.css.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const NS = 'http://www.w3.org/2000/svg';
const s = (/** @type {string} */ tag, /** @type {any} */ o, /** @type {any[]} */ ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) e.setAttribute(k, v); e.append(...kids); return e; };
const nice = (/** @type {string} */ t) => { const q = String(t).toLowerCase(); return q ? q[0].toUpperCase() + q.slice(1) : ''; };
/** a sound's name, without the way it is made */
const plain = (/** @type {string} */ t) => String(t).split(',')[0];
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], noteName = (/** @type {number} */ n) => NOTES[n % 12] + (Math.floor(n / 12) - 1);

root.S88LessonRoom.views.colour = (/** @type {any} */ c) => {
  const { h, A, U, live, ex } = c, Room = A.colourRoom, COLOURS = root.S88TheoryRing.colours;
  const map = h('div.co-map', null), line = h('div.co-hand', { 'aria-hidden': 'true' }), now = h('p.co-now', null), add = h('div.co-row', { role: 'group', 'aria-label': msg('lesson-colour-blocks') }), picks = h('div.co-picks', { role: 'group' }), picksNote = h('p.lv-note', null, msg('lesson-colour-partials'));
  const reach = h('div.co-reach', null), sets = h('div.co-set', null), near = h('p.co-near', { role: 'status' }), pads = h('div.co-hands', null), keep = h('div.co-row', null), hint = h('p.lv-note', null);
  const el = h('div.co', null, h('div.co-score', null, map, line), now, hint, add, h('div.co-sounds', null, picks, picksNote), reach, sets, keep, pads);
  let shown = -1, mapKey = ''; /** @type {any} */ let dial = null;
  const hide = (/** @type {any} */ e, /** @type {boolean} */ on) => { if (e.hidden !== on) e.hidden = on; };
  const word = h('span', null), pad = h('button.co-pad', { type: 'button' }, word, h('small', { 'aria-hidden': 'true' }, msg('lesson-beat-key', { key: 'F' })));
  const hit = () => { if (U.room.phase !== 'show') ex('colour.tap', {}); };
  let pressed = 0; pad.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { if (e.button) return; hit(); pressed = Date.now(); }); pad.addEventListener('click', () => { if (Date.now() - pressed > 700) hit(); pressed = 0; }); pads.append(near, pad);
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !el.isConnected || pads.hidden) return; const on = /** @type {any} */ (e.target); if (on && on.closest && on.closest('input:not([type=range]), textarea, select, [contenteditable]')) return; if (e.key.toLowerCase() !== 'f') return; e.preventDefault(); hit(); };
  document.addEventListener('keydown', key);

  // ---- the score. Places across are in hundredths of its length, so it fits any width
  /** @param {any} n the piece @param {any} s0 the step @param {boolean} fin @param {boolean} busy */
  const score = (n, s0, fin, busy) => {
    const total = Math.max(16, n.total), pc = (/** @type {number} */ x) => (x / total * 100).toFixed(3) + '%', blind = !fin && !!s0.blind && !U.room.won, letters = !fin && !!s0.letter, order = !fin && !!s0.order, give = !fin && !!s0.give && n.own, hush = !fin && !!s0.numbered && !U.room.won;
    // (names where every one of them fits, else what they begin with: R, E1, R, E2, R)
    const room = (el.clientWidth || 360) - (el.clientWidth < 700 ? 102 : 176), roomy = n.blocks.every((/** @type {any} */ b) => b.name.length * (letters || order ? 8.8 : 7.6) + 10 < b.len / total * room), brief = (/** @type {string} */ t) => t.split(/[ ,]+/).map(w => /^\d/.test(w) ? w : w[0].toUpperCase()).join('').slice(0, 3), apart = new Set(n.palette.map((/** @type {any} */ b) => brief(b.name))).size === n.palette.length;
    const head = h('div.co-blocks', { role: letters || order ? 'group' : null, 'aria-label': letters || order ? msg('lesson-colour-blocks') : null }, ...n.blocks.map((/** @type {any} */ b, /** @type {number} */ k) => {
      const at = { style: `left:${pc(b.at)};width:${pc(b.len)}` }, name = blind || letters || hush ? '' : b.name, text = !name ? '' : roomy ? name : n.blocks.length < 2 ? '' : apart ? brief(name) : String(k + 1);
      if (letters) return h('button.co-block', { type: 'button', ...at, disabled: busy, 'data-k': 'b' + k, 'aria-label': msg('lesson-colour-letter', { n: k + 1, letter: n.letters[k] || msg('lesson-colour-none') }), onclick: () => ex('colour.letter', { block: k + 1 }) }, h('b', null, n.letters[k] || '?'));
      if (order) return h('button.co-block', { type: 'button', ...at, disabled: busy, 'data-k': 'b' + k, title: msg('lesson-colour-take-out'), 'aria-label': msg('lesson-colour-place', { n: k + 1, name: b.name }), onclick: () => ex('colour.unblock', { block: k + 1 }) }, h('b', null, text));
      return h('div.co-block', at, h('b', { title: name }, text || (n.blocks.length > 1 ? String(k + 1) : ''))); }));
    const lanes = n.parts.map((/** @type {any} */ p) => {
      const hidden = !!s0.guess && !fin && p.name === s0.guess.part, src = p.notes, l = src.length ? src.map((/** @type {any} */ q) => q.n) : [60], lo = Math.min(...l), hi = Math.max(...l), span = Math.max(7, hi - lo), col = COLOURS[p.i % 8];
      const pic = s('svg', { class: 'co-notes', viewBox: `0 0 ${total} 100`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, ...(blind ? [] : src.map((/** @type {any} */ q) => { const y = 82 - (q.n - lo + (span - hi + lo) / 2) / span * 68; return s('rect', { x: q.s + 0.12, width: Math.max(0.4, q.l - 0.3), y: y.toFixed(1), height: 11, fill: col, opacity: p.on ? (0.45 + q.v / 127 * 0.55).toFixed(2) : 0.2 }); })));
      const cells = !fin && s0.layer && s0.layer.includes(p.name) ? n.blocks.map((/** @type {any} */ b, /** @type {number} */ k) => Room.hasNotes(p.name, k) ? h('button.co-cell', { type: 'button', disabled: busy, 'data-k': 'c' + p.i + '.' + k, style: `left:${pc(b.at)};width:${pc(b.len)}`, 'aria-pressed': String(Room.layerOn(p.name, k)), 'aria-label': msg('lesson-colour-cell', { part: nice(p.name), n: k + 1 }), onclick: () => ex('colour.layer', { part: p.name, block: k + 1 }) }, h('i', { 'aria-hidden': 'true' })) : null).filter(Boolean) : [];
      const gifts = give ? n.line.map((/** @type {any} */ q, /** @type {number} */ i) => h('button.co-cell.co-gift', { type: 'button', disabled: busy, 'data-k': 'g' + p.i + '.' + i, style: `left:${pc(q.s)};width:${pc(q.l)}`, 'aria-pressed': String(n.own[i] === p.i), 'aria-label': msg('lesson-colour-gift', { part: nice(p.name), n: i + 1 }), onclick: () => ex('colour.give', { note: i + 1, part: p.name }) }, h('i', { 'aria-hidden': 'true' }))) : [];
      const sound = hidden ? msg('lesson-colour-which') : plain(p.sound), same = nice(p.name) === nice(sound);
      return h('div.co-lane' + (p.on ? '' : '.is-off'), { style: '--at:' + col }, h('button.co-part', { type: 'button', 'data-k': 'p' + p.i, 'aria-pressed': String(p.on), disabled: busy, title: msg('lesson-colour-hear', { part: nice(p.name) }), onclick: () => ex('colour.part', { part: p.name }) }, h('i', { 'aria-hidden': 'true' }), h('b', null, nice(p.name)), same || blind ? null : h('small', null, sound)), h('div.co-roll', null, pic, ...n.blocks.slice(1).map((/** @type {any} */ b) => h('span.co-edge', { style: 'left:' + pc(b.at) })), ...cells, ...gifts));
    });
    return [h('div.co-top', null, h('span', null), head), ...lanes, ...(n.total ? [] : [h('p.co-empty', null, msg('lesson-colour-empty'))])];
  };
  /** the arrows go from place to place on the score: along a lane, and from lane to lane */
  map.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const on = /** @type {HTMLElement} */ (e.target), m = /^([cg])(\d+)\.(\d+)$/.exec(on.dataset.k || ''), d = /** @type {Record<string, number[]>} */ ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[e.key]; if (!m || !d) return; e.preventDefault(); e.stopPropagation();
    let r = +m[2], k = +m[3]; for (let i = 0; i < 24; ++i) { r += d[1]; k += d[0]; const to = /** @type {HTMLElement | null} */ (map.querySelector(`[data-k="${m[1]}${r}.${k}"]`)); if (to) { to.focus(); return; } }
  });

  /** a sound's first twelve partials, as they were measured */
  const partials = (/** @type {string} */ bars) => s('svg', { class: 'co-bars', viewBox: '0 0 48 26', 'aria-hidden': 'true' }, ...[...bars].map((d, i) => s('rect', { x: i * 4, width: 3, y: 26 - Math.max(1, +d * 2.8), height: Math.max(1, +d * 2.8) })));
  /** where a part lies on a keyboard, and where it should: 24 is C1, 96 is C7 */
  const board = (/** @type {number[]} */ at, /** @type {any} */ want) => { const KB = root.S88Keybed, laid = KB.lay(24, 96).keys, X = (/** @type {number} */ n) => (n > 96 ? 1 : laid[n - 24].x) * 365;
    const keys = [false, true].flatMap(top => laid.filter((/** @type {any} */ k) => k.black === top).map((/** @type {any} */ k) => s('rect', { x: k.x * 365, y: 20, width: k.w * 365, height: top ? 24 * KB.LONG : 24, class: top ? 'co-black' : 'co-white' })));
    return s('svg', { class: 'co-board', viewBox: '0 0 368 62', role: 'img', 'aria-label': msg('lesson-colour-lies', { lo: noteName(at[0]), hi: noteName(at[1]) }) }, ...(want ? [s('rect', { x: X(want.lo), y: 16, width: X(want.hi + 1) - X(want.lo), height: 32, rx: 4, class: 'co-want' })] : []), ...keys, s('rect', { x: X(at[0]), y: 4, width: X(at[1] + 1) - X(at[0]), height: 9, rx: 4, class: 'co-lies' }), ...[24, 36, 48, 60, 72, 84].map(n => { const t = s('text', { x: X(n), y: 59 }); t.textContent = noteName(n); return t; })); };
  /** two seconds of two tones that beat so many times a second */
  const wave = (/** @type {number} */ hz) => { const l = []; for (let i = 0; i <= 340; i += 2) l.push([i, 20 - 17 * Math.abs(Math.cos(Math.PI * hz * i / 340 * 2))]); return s('svg', { class: 'co-wave', viewBox: '0 0 340 40', role: 'img', 'aria-label': msg('lesson-colour-beats', { n: hz.toFixed(1) }) }, s('path', { d: 'M' + l.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'L' + l.reverse().map(p => p[0] + ' ' + (40 - p[1]).toFixed(1)).join('L') + 'Z' })); };

  return { el, add: () => Room.made(), close: () => document.removeEventListener('keydown', key), paint() {
    const n = Room.now(), s0 = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show', at = Room.at(); if (!n.thing) return;
    const k0 = [n.id, U.room.step, fin, busy, U.room.won ? 1 : 0, el.clientWidth, n.letters.join('.'), (n.own || []).join(''), n.blocks.map((/** @type {any} */ b) => b.i).join(), ...n.parts.map((/** @type {any} */ p) => [p.on, p.sound, p.oct, p.off.join('.'), p.notes.length].join())].join('|');
    if (k0 !== mapKey) { mapKey = k0; const on = /** @type {any} */ (document.activeElement), held = on && map.contains(on) ? on.dataset.k : ''; map.replaceChildren(...score(n, s0, fin, busy)); if (held) { const b = /** @type {any} */ (map.querySelector(`[data-k="${held}"]`)); if (b) b.focus(); } }
    // where the music is, and what is happening there
    const q = at == null || !n.total ? -1 : at, b = q < 0 ? null : n.blocks.find((/** @type {any} */ x) => q >= x.at && q < x.at + x.len), roll = /** @type {HTMLElement | null} */ (map.querySelector('.co-roll')); hide(line, q < 0 || !roll);
    if (q >= 0 && roll) line.style.transform = `translateX(${(roll.offsetLeft + q / Math.max(16, n.total) * roll.offsetWidth).toFixed(1)}px)`;
    const i = b ? n.blocks.indexOf(b) : -1; live(now, [i, n.id, s0.blind, s0.letter, U.room.won, fin].join('|'), () => { now.textContent = !b || n.blocks.length < 2 ? '' : (s0.blind || s0.letter || s0.numbered) && !fin && !U.room.won ? msg('lesson-colour-block', { n: i + 1 }) : b.says; hide(now, n.blocks.length < 2); [...map.querySelectorAll('.co-block')].forEach((x, j) => x.classList.toggle('is-now', j === i && n.blocks.length > 1)); });
    live(hint, [U.room.step, fin].join(), () => { hint.textContent = fin ? '' : [s0.letter && 'letter', s0.give && 'give', s0.layer && 'layer', s0.order && 'order'].filter(Boolean).map(x => msg('lesson-colour-hint-' + x)).join(' '); }); hide(hint, !hint.textContent);
    // blocks to add
    hide(add, fin || !s0.order); live(add, [n.id, U.room.step, busy, n.total].join(), () => add.replaceChildren(...n.palette.map((/** @type {any} */ x) => h('button.co-chip', { type: 'button', 'data-block': x.name, disabled: busy || n.total + x.len > 256, onclick: () => ex('colour.block', { name: x.name }) }, h('span', { 'aria-hidden': 'true' }, '+'), x.name))));
    // the sounds to choose from
    const S = !fin && s0.sounds || null, P = S && n.parts.find((/** @type {any} */ p) => p.name === S.part); hide(picks.parentElement, !S);
    live(picks, S ? [U.room.step, P.sound, busy, s0.guess ? n.wrong + n.guessed : ''].join('|') : '', () => { if (!S) return; const held = picks.contains(document.activeElement) ? /** @type {any} */ (document.activeElement).dataset.sound : ''; picks.setAttribute('aria-label', msg('lesson-colour-sounds', { part: nice(S.part) }));
      picks.replaceChildren(...S.among.map((/** @type {any} */ x) => { const on = !s0.guess && x.sound === P.sound, bad = !!s0.guess && n.wrong === x.sound; return h('button.co-pick' + (bad ? '.is-wrong' : ''), { type: 'button', 'data-sound': x.sound, 'aria-pressed': s0.guess ? null : String(on), disabled: busy, onclick: () => ex(s0.guess ? 'colour.guess' : 'colour.sound', s0.guess ? { name: x.sound } : { part: S.part, name: x.sound }) }, partials(x.bars), h('b', null, plain(x.sound)), h('small', null, bad ? msg('lesson-colour-not-this') : msg('lesson-colour-middle', { hz: Math.round(x.hz / 10) * 10 }))); }));
      if (held) { const b2 = /** @type {any} */ (picks.querySelector(`[data-sound="${held}"]`)); if (b2) b2.focus(); } });
    // an octave up or down
    const O = !fin && s0.octave || ''; hide(reach, !O); live(reach, O ? [O, Room.span(O).join(), busy].join() : '', () => { if (!O) return; const want = s0.check && s0.check.piece && s0.check.piece.span, held = document.activeElement && reach.contains(document.activeElement) ? /** @type {any} */ (document.activeElement).dataset.k : '';
      const go = (/** @type {number} */ by, /** @type {string} */ word) => h('button.co-chip', { type: 'button', 'data-k': 'o' + by, disabled: busy, onclick: () => ex('colour.octave', { part: O, by }) }, msg(word)); reach.replaceChildren(h('div.co-row', null, go(-1, 'lesson-colour-lower'), go(1, 'lesson-colour-higher')), board(Room.span(O), want)); if (held) { const b2 = /** @type {any} */ (reach.querySelector(`[data-k="${held}"]`)); if (b2) b2.focus(); } });
    // a slider: how loud, or how far apart
    const D = !fin && s0.dial || null; hide(sets, !D); live(sets, D ? [U.room.step, el.clientWidth < 500].join() : '', () => { dial = null; sets.replaceChildren(); if (!D) return; const apart = D.of === 'apart', f = h('div.ln-dial', null), pic = h('div', null), part = () => Room.now().parts.find((/** @type {any} */ p) => p.name === D.part);
      const txt = (/** @type {number} */ v) => apart ? Room.beats(v).toFixed(1) : String(Math.round(v)), spec = () => { const v = apart ? part().fine : part().level; return { control: 'slider', lbl: '', lo: 0, hi: apart ? 50 : 100, step: 1, val: v, def: apart ? 0 : 80, txt: txt(v), opts: { name: msg(apart ? 'lesson-colour-apart' : 'lesson-colour-level', { part: nice(D.part) }), vertical: false, length: Math.min(340, Math.max(220, (el.clientWidth || 340) - 40)) } }; };
      root.S88HwControls.attachControl(f, spec(), { update: (/** @type {number} */ v) => ex(apart ? 'colour.apart' : 'colour.level', apart ? { part: D.part, cents: Math.round(v) } : { part: D.part, value: Math.round(v) }), format: txt });
      sets.append(h('p.lv-lbl', { 'aria-hidden': 'true' }, msg(apart ? 'lesson-colour-apart' : 'lesson-colour-level', { part: nice(D.part) })), f, ...(apart ? [pic, h('p.lv-note', null, msg('lesson-colour-two-seconds'))] : [])); dial = () => { const q2 = spec(); live(f, q2.val + q2.txt, () => f.updateInfoSpec(q2)); if (apart) live(pic, String(q2.val), () => pic.replaceChildren(wave(Room.beats(q2.val)))); if (f.inert !== busy) f.inert = busy; }; }); if (dial) dial();
    // the pad, and how near the last tap was
    const W = !fin && Room.wants(); hide(pads, !W); if (W) { live(word, String(W.on === 'beats'), () => { word.textContent = msg(W.on === 'beats' ? 'lesson-colour-tap-beat' : 'lesson-colour-tap'); }); const down = Date.now() - Room.flash() < 90; if (pad.classList.contains('is-down') !== down) pad.classList.toggle('is-down', down); if (pad.disabled !== busy) pad.disabled = busy; const l = Room.taps(), last = l[l.length - 1], id = last ? last.id : 0; if (id !== shown) { shown = id; near.className = 'co-near' + (last ? last.ok ? ' is-ok' : ' is-far' : ''); const sec = last ? (Math.abs(last.ms) / 1000).toFixed(1) : ''; near.textContent = !last ? '' : !last.slow ? Math.abs(last.ms) < 25 ? msg('lesson-beat-on-time') : msg(last.ms > 0 ? 'lesson-beat-late' : 'lesson-beat-early', { ms: Math.abs(last.ms) }) : last.ok ? sec === '0.0' ? msg('lesson-beat-on-time') : msg(last.ms > 0 ? 'lesson-colour-after' : 'lesson-colour-before', { s: sec }) : msg('lesson-colour-nothing-starts'); } }
    const give = fin || !!s0.keep; hide(keep, !give); live(keep, String(give) + n.kept, () => { const b2 = c.kit.button(msg('lesson-beat-add'), () => { c.add(); ex('colour.keep'); }, { main: true, icon: 'plus' }); keep.replaceChildren(b2, h('span.lv-note', { role: 'status' }, n.kept ? msg('lesson-beat-added') : '')); });
  } };
};
})(window);
