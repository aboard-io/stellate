// THE RHYTHM LESSONS' INSTRUMENT (ui/lesson-room.js draws the lesson round it; what it does is ui/os/app/rhythm-room.js): the cycle
// as a ring with a hand going round, its drums to hear or leave out, what this step lets you change, and the pads you tap, with
// how early or late each tap was. F is the left pad on a keyboard and J the right, and Space or Enter on a pad. Its looks: ui/kit/lesson-rhythm.css.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const nice = (/** @type {string} */ s) => { const t = String(s).toLowerCase(); return t[0].toUpperCase() + t.slice(1); };
root.S88LessonRoom.views.rhythm = (/** @type {any} */ c) => {
  const { h, A, U, live, ex, w } = c, R = root.S88TheoryRing, shelf = w.S88World, Room = A.rhythmRoom;
  const ringBox = h('div.ry-ring', null), drums = h('div.ry-row', { role: 'group', 'aria-label': msg('lesson-beat-hear') }), picks = h('div.ry-row', { role: 'group', 'aria-label': msg('lesson-beat-rhythms') }), turns = h('div.ry-row', null), sets = h('div.ry-set', null);
  const line = h('div.ry-line', { 'aria-hidden': 'true' }), said = h('b', null), near = h('div.ry-near', null, line, said), pads = h('div.ry-pads', null), words = h('div.ry-words', null), hint = h('p.lv-note', null, msg('lesson-beat-yours')), keep = h('div.ry-row', null);
  const el = h('div.ry', null, ringBox, h('div.ry-side', null, picks, drums, turns, sets, hint, h('div.ry-hands', null, near, pads), keep), words);
  /** @type {any} */ let pic = null, strip = null; /** @type {any[]} */ let dials = [], shown = 0;
  const hide = (/** @type {any} */ e, /** @type {boolean} */ on) => { if (e.hidden !== on) e.hidden = on; };
  /** what a hand taps, in words: each by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md)
   * @type {Record<string, string>} */
  const WHAT = { beats: 'lesson-beat-what-beats', parts: 'lesson-beat-what-parts', claps: 'lesson-beat-what-claps', one: 'lesson-beat-what-one' };
  const what = (/** @type {any} */ on) => on === 'LEFT' || on === 'RIGHT' ? msg(on === 'LEFT' ? 'lesson-beat-what-left' : 'lesson-beat-what-right') : Array.isArray(on) ? msg('lesson-beat-what-list', { list: on.join(', ') }) : Object.hasOwn(WHAT, on) ? msg(WHAT[on]) : nice(on);
  const hit = (/** @type {number} */ pad) => { if (U.room.phase === 'show') return; ex('beat.tap', { pad }); };
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !el.isConnected) return; const on = /** @type {any} */ (e.target); if (on && on.closest && on.closest('input:not([type=range]), textarea, select, [contenteditable]')) return; const q = e.key.toLowerCase(), two = pads.children.length > 1; if (q !== 'f' && q !== 'j' || !pads.children.length) return; e.preventDefault(); hit(two && q === 'f' ? 1 : 0); };
  document.addEventListener('keydown', key);
  const dial = (/** @type {string} */ lbl, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {() => number} */ get, /** @type {(v: number) => void} */ put, /** @type {(v: number) => string} */ txt) => {
    const f = h('div.ln-dial', null), spec = () => { const v = Math.round(get()); return { control: 'slider', lbl: '', lo, hi, step: 1, val: v, def: lo, txt: txt(v), opts: { name: lbl, vertical: false, length: Math.min(340, Math.max(220, (el.clientWidth || 340) - 40)) } }; };
    root.S88HwControls.attachControl(f, spec(), { update: (/** @type {number} */ v) => put(v), format: txt }); return { f, lbl, paint: () => { const s = spec(); live(f, s.val + s.txt, () => f.updateInfoSpec(s)); } };
  };
  return { el, add: () => Room.made(), close: () => document.removeEventListener('keydown', key), paint() {
    const n = Room.now(), r = n.thing, s = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show', at = Room.at(); if (!r) return;
    const edit = !fin && !busy && s.edit || null, hits = n.hits;
    live(ringBox, [n.id, n.turn, JSON.stringify(edit), hits.map((/** @type {Note} */ q) => q.n + '.' + q.s + '.' + (q.o || 0)).join()].join('|'), () => {
      const held = document.activeElement && ringBox.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement).dataset.k : '';
      pic = R.ring(r, { hits: () => hits, edit, press: edit && ((/** @type {number} */ p, /** @type {number} */ _, /** @type {string} */ name) => ex('beat.put', { row: name, pulse: p })), spot: (/** @type {string} */ d, /** @type {any} */ k) => msg('lesson-beat-spot', { drum: nice(d), n: k }), label: msg('lesson-beat-ring', { name: r.name, n: r.pulses }) });
      ringBox.replaceChildren(pic); if (held) { const b = /** @type {any} */ (ringBox.querySelector(`[data-k="${held}"]`)); if (b) { ringBox.querySelectorAll('[tabindex="0"]').forEach(x => x.setAttribute('tabindex', '-1')); b.setAttribute('tabindex', 0); b.focus(); } } });
    live(words, n.id + (r.strokes ? 1 : 0), () => { strip = R.strokes(r); words.replaceChildren(...(strip ? [strip] : [])); }); hide(words, !strip || !!n.turn);
    live(drums, n.id + n.heard.join() + busy, () => { const held = document.activeElement && drums.contains(document.activeElement) ? [...drums.children].indexOf(/** @type {any} */ (document.activeElement)) : -1;
      drums.replaceChildren(...n.rows.map((/** @type {string} */ d, /** @type {number} */ i) => shelf.hits(r).some((/** @type {any} */ q) => q.n === i) || edit && edit.includes(d) ? h('button.ry-drum', { type: 'button', 'aria-pressed': String(n.heard.includes(d)), disabled: busy, 'data-drum': d, style: '--at:' + R.colours[i % 8], onclick: () => ex('beat.row', { row: d }) }, h('i', null), nice(d)) : null).filter(Boolean)); if (held >= 0 && drums.children[held]) /** @type {any} */ (drums.children[held]).focus(); });
    const pick = !fin && s.pick || []; hide(picks, !pick.length);
    live(picks, pick.join() + n.id + busy, () => {
      const held = picks.contains(document.activeElement);
      picks.replaceChildren(...pick.map((/** @type {string} */ id) => {
        const x = shelf.get(id);
        const name = x ? shelf.recordWords(x, root.S88L10n.fromSource).name : id;
        return h('button.ry-drum.ry-pick', { type: 'button', 'aria-pressed': String(id === n.id),
          disabled: busy, 'data-rhythm': id, onclick: () => ex('beat.use', { id }) }, name);
      }));
      if (held) picks.querySelector('[aria-pressed=true]')?.focus();
    });
    hide(turns, fin || !s.turn); live(turns, String(!!s.turn) + busy, () => turns.replaceChildren(...(s.turn ? [h('button.ry-drum', { type: 'button', disabled: busy, onclick: () => ex('beat.turn', { by: -1 }) }, msg('lesson-beat-one-sooner')), h('button.ry-drum', { type: 'button', disabled: busy, onclick: () => ex('beat.turn', { by: 1 }) }, msg('lesson-beat-one-later'))] : [])));
    live(sets, [U.room.step, fin, s.speed, s.swing, s.late, el.clientWidth < 500].join(), () => { dials = fin ? [] : [
      ...(s.speed ? [dial(msg('lesson-beat-tempo'), 40, 240, () => c.M.song.bpm, v => ex('song.bpm', { value: v }), v => String(v))] : []),
      ...(s.swing ? [dial(msg('lesson-beat-swing'), 50, 75, () => c.M.song.swing || 50, v => ex('song.swing', { value: v }), v => v <= 50 ? msg('lesson-beat-straight') : v + '%')] : []),
      ...(s.late ? [dial(msg('lesson-beat-behind', { drum: nice(s.late) }), 0, 60, () => Math.max(0, Room.late(s.late)), v => ex('beat.late', { row: s.late, value: v }), v => msg('lesson-beat-ms', { ms: Math.round(v / 100 * 15000 / (c.M.song.bpm || 120) * (r.triple ? 4 / 3 : 1)) }))] : [])]; sets.replaceChildren(...dials.map(d => h('div', null, h('p.lv-lbl', { 'aria-hidden': 'true' }, d.lbl), d.f))); });
    hide(sets, !dials.length); dials.forEach(d => d.paint()); hide(hint, !edit);
    // the pads, and how near the last taps were
    const hands = fin ? [] : Room.hands(); hide(pads, !hands.length); hide(near, !hands.length);
    live(pads, U.room.step + JSON.stringify(hands) + busy, () => pads.replaceChildren(...[...hands].sort((a, b) => (hands.length > 1 ? (b.pad || 0) - (a.pad || 0) : 0)).map((/** @type {any} */ g) => { const p = g.pad || 0, b = h('button.ry-pad', { type: 'button', 'data-pad': p, disabled: busy }, h('span', null, hands.length > 1 ? g.on === 'LEFT' || g.on === 'RIGHT' ? nice(what(g.on)) : msg(p ? 'lesson-beat-left' : 'lesson-beat-right', { what: what(g.on) }) : msg('lesson-beat-tap-again', { what: what(g.on) })), h('small', { 'aria-hidden': 'true' }, msg('lesson-beat-key', { key: hands.length > 1 && !p ? 'J' : 'F' })));
      b.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { if (e.button) return; hit(p); b._p = Date.now(); }); b.addEventListener('click', () => { if (Date.now() - (b._p || 0) > 700 || !b._p) hit(p); b._p = 0; }); return b; })));
    const now = Date.now(), f = Room.flash(); for (const b of pads.children) { const on = now - f[+/** @type {any} */ (b).dataset.pad] < 90; if (b.classList.contains('is-down') !== on) b.classList.toggle('is-down', on); }
    const taps = Room.taps(), last = taps[taps.length - 1], id = last ? last.id : 0;
    if (id !== shown || !last && line.childElementCount) { shown = id; line.replaceChildren(...taps.slice(-8).map((/** @type {any} */ q) => h('i' + (q.ok ? '.is-ok' : '') + (q === last ? '.is-now' : ''), { style: 'left:' + (50 + Math.max(-47, Math.min(47, q.ms / 200 * 47))) + '%' }))); said.textContent = !last ? '' : Math.abs(last.ms) < 20 ? msg('lesson-beat-on-time') : msg(last.ms > 0 ? 'lesson-beat-late' : 'lesson-beat-early', { ms: Math.abs(last.ms) }); }
    const give = fin || !!s.keep; hide(keep, !give); live(keep, String(give) + n.kept, () => { const b = c.kit.button(msg('lesson-beat-add'), () => { c.add(); ex('beat.keep'); }, { main: true, icon: 'plus' }); keep.replaceChildren(b, h('span.lv-note', { role: 'status' }, n.kept ? msg('lesson-beat-added') : '')); });
    const q = at == null ? -1 : at; if (pic) pic.tick(q); if (strip) strip.tick(q);
  } };
};
})(window);
