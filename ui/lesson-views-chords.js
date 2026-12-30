// THE CHORD LESSONS' INSTRUMENT (ui/lesson-room.js draws the lesson round it; what it does is ui/os/app/chords-room.js): the chords
// that go round, each in its place with its numeral and its name, a piano that shows the one sounding, and under them what this
// step gives your hands: chords to put in, a note to lower, notes to play, a pad to tap, two ways to compare. On a keyboard the
// digits put chords in, A S D F G H J are the row of notes, and F taps. Its looks: ui/kit/lesson-chords.css.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const SVG = 'http://www.w3.org/2000/svg', KEYS = 'asdfghjk';
/** two octaves or more of a piano, the keys that sound filled and named @param {number[]} on @param {string[]} names @param {number} lo @param {number} hi */
function piano(on, names, lo, hi) {
  const el = (/** @type {string} */ t, /** @type {Record<string, any>} */ a, /** @type {string} */ text = '') => { const e = document.createElementNS(SVG, t); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; return e; };
  const KB = root.S88Keybed, { whites, keys } = KB.lay(lo, hi), H = 118, all = whites * 40;
  const svg = el('svg', { viewBox: `0 0 ${all} ${H + 4}`, role: 'img', 'aria-label': msg('lesson-chords-keys', { notes: names.join(', ') }) });
  for (const top of [false, true]) for (const k of keys) {
    if (k.black !== top) continue;
    const x = k.x * all, w = k.w * all, i = on.indexOf(k.n), lit = i >= 0, mid = { x: x + w / 2, 'text-anchor': 'middle', 'font-weight': 700, fill: '#fff' };
    if (top) svg.append(el('rect', { class: 'kb-b', x, y: 1, width: w, height: H * KB.LONG, rx: 4, fill: lit ? '#1b4391' : '#2b2e32', ...(lit ? { stroke: '#fff', 'stroke-width': 2 } : {}) }));
    else svg.append(el('rect', { class: 'kb-w', x: x + 1, y: 1, width: w - 2, height: H, rx: 5, fill: lit ? '#2a5fc4' : '#fff', stroke: '#b4bbbc' }));
    if (lit) svg.append(el('text', { ...mid, y: top ? 64 : H - 12, 'font-size': top ? 15 : 20 }, names[i]));
  }
  return svg;
}
root.S88LessonRoom.views.changes = (/** @type {any} */ c) => {
  const { h, A, U, live, ex, w } = c, R = A.chordsRoom, X = w.S88Changes;
  const places = h('div.cy-places', { role: 'group', 'aria-label': msg('lesson-chords-places') }), keys = h('div.cy-keys', null), said = h('p.cy-said', { role: 'status' }), hands = h('div.cy-hands', null), keep = h('div.cy-row', null), el = h('div.cy', null, places, keys, hands, said, keep);
  const hide = (/** @type {any} */ e, /** @type {boolean} */ on) => { if (e.hidden !== on) e.hidden = on; }, busy = () => U.room.phase === 'show', step = () => c.step() || {}, fin = () => !!U.room.finished, checks = () => step().check && step().check.changes || {};
  /** a button that keeps the focus when its row is drawn again @param {string} k @param {string} text @param {() => void} go @param {any} [more] @param {any[]} kids */
  const b = (k, text, go, more, ...kids) => h('button.cy-b', { type: 'button', 'data-k': k, disabled: busy(), onclick: go, ...(more || {}) }, text, ...kids);
  const again = (/** @type {any} */ box, /** @type {any[]} */ kids) => { const f = /** @type {any} */ (document.activeElement), k = f && box.contains(f) ? f.dataset.k : ''; box.replaceChildren(...kids); if (k) { const e = box.querySelector(`[data-k="${k}"]`); if (e) e.focus(); } };
  const touch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const tap = () => { if (!busy()) ex('changes.tap', {}); }, note = (/** @type {string} */ name) => { if (!busy()) ex('changes.note', { name }); };
  /** heard as the finger goes down, and once: a click that follows is the same press */
  const down = (/** @type {any} */ e, /** @type {() => void} */ go) => { e.addEventListener('pointerdown', (/** @type {PointerEvent} */ q) => { if (q.button) return; go(); e._p = Date.now(); }); e.addEventListener('click', () => { if (!e._p || Date.now() - e._p > 700) go(); e._p = 0; }); return e; };
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !el.isConnected || busy() || fin()) return; const on = /** @type {any} */ (e.target); if (on && on.closest && on.closest('input:not([type=range]), textarea, select, [contenteditable]')) return; const q = e.key.toLowerCase(), s = step(), i = KEYS.indexOf(q), d = +q - 1;
    if (s.pads && i >= 0 && s.pads[i]) note(s.pads[i]); else if (checks().landed && q === 'f') tap(); else if (s.choose && d >= 0 && s.choose[d]) ex('changes.put', { word: s.choose[d] }); else return; e.preventDefault(); };
  document.addEventListener('keydown', key);
  const hint = (/** @type {string} */ t) => touch() ? null : h('small.is-key', { 'aria-hidden': 'true' }, t);

  /** what this step gives your hands @param {any} s @param {any} n */
  const tools = (s, n) => {
    const q = checks(), out = [], sel = n.places[n.sel];
    if (s.versions) out.push(h('div.cy-row', { role: 'group', 'aria-label': msg('lesson-chords-ways') }, ...s.versions.map((/** @type {any} */ v, /** @type {number} */ i) => b('v' + i, v.name, () => ex('changes.version', { i }), { 'aria-pressed': String(R.did().version === i) })), b('answer', msg('lesson-chords-this-one'), () => ex('changes.answer'), { disabled: busy() || R.did().heard.length < s.versions.length })));
    if (s.homes) out.push(h('div.cy-row', { role: 'group', 'aria-label': msg('lesson-chords-homes') }, ...s.homes.map((/** @type {string} */ k) => b('h' + k, X.show(k), () => ex('changes.key', { key: k }), { 'aria-pressed': String(n.key === k) }))));
    if (s.choose) out.push(h('div.cy-grid', { role: 'group', 'aria-label': msg('lesson-chords-choose', { n: n.sel + 1 }) }, ...s.choose.map((/** @type {string} */ x, /** @type {number} */ i) => { const m = R.name(x); return b('c' + x, m.show, () => ex('changes.put', { word: x }), { 'aria-pressed': String(!!sel && sel.word === x), 'aria-label': m.show + ', ' + m.name, 'data-chord': x, 'aria-keyshortcuts': String(i + 1) }, h('small', null, m.name)); })));
    if (s.slide) out.push(h('div.cy-row', { role: 'group', 'aria-label': msg('lesson-chords-slide', { n: n.sel + 1 }) }, b('down', msg('lesson-chords-down'), () => ex('changes.move', { by: -1, scale: s.slide === 'scale' })), b('up', msg('lesson-chords-up'), () => ex('changes.move', { by: 1, scale: s.slide === 'scale' })), h('span.lv-note', null, msg('lesson-chords-chosen', { n: n.sel + 1 }))));
    const open = q.tones && n.places[q.tones.at - 1]; if (open && open.notes) { const l = open.notes.map((/** @type {number} */ x, /** @type {number} */ i) => ({ x, i, name: open.names[i] })).sort((/** @type {any} */ p1, /** @type {any} */ p2) => p1.x - p2.x);
      out.push(h('div.cy-voices', { role: 'group', 'aria-label': msg('lesson-chords-voices'), style: '--n:' + l.length }, ...l.map((/** @type {any} */ v, /** @type {number} */ j) => h('div.cy-voice', null, b('u' + j, msg('lesson-chords-raise'), () => ex('changes.move', { voice: v.i, by: 1 }), { 'aria-label': msg('lesson-chords-raise-note', { note: v.name }) }), h('b', null, v.name), b('d' + j, msg('lesson-chords-lower'), () => ex('changes.move', { voice: v.i, by: -1 }), { 'aria-label': msg('lesson-chords-lower-note', { note: v.name }) })))));
      if (s.grow) out.push(h('div.cy-row', null, b('grow', msg('lesson-chords-add-note'), () => ex('changes.grow', {}), { disabled: busy() || l.length > 3 }), l.length > 3 && b('shrink', msg('lesson-chords-take-note'), () => ex('changes.grow', { off: true })))); }
    if (s.hand) out.push(h('div.cy-hand', null, h('div.cy-hits', { role: 'group', 'aria-label': msg('lesson-chords-fingers') }, ...Array.from({ length: 16 }, (_, i) => h('button.cy-hit' + (i % 4 ? '' : '.is-thumb'), { type: 'button', 'data-k': 's' + i, disabled: busy(), 'aria-pressed': String(n.hits.includes(i * 2)), 'aria-label': msg('lesson-chords-finger', { n: i + 1 }), onclick: () => ex('changes.hit', { s: i * 2 }) }, String(i + 1)))), h('p.lv-note', null, msg('lesson-chords-thumb'))));
    if (s.partials) out.push(h('div.cy-partials', { role: 'group', 'aria-label': msg('lesson-chords-partials') }, ...Array.from({ length: 16 }, (_, i) => { const p = X.partial(i + 1), name = X.names([p.note], 'C')[0], off = p.off ? (p.off > 0 ? '+' : '−') + Math.abs(p.off) : ''; return b('p' + (i + 1), String(i + 1), () => ex('changes.partial', { k: i + 1 }), { 'aria-pressed': String(n.partials.some((/** @type {any} */ x) => x.k === i + 1)), 'aria-label': msg('lesson-chords-partial', { n: i + 1, note: name, off: p.off }) }, h('small', null, name + ' ' + off)); })), h('p.lv-note', null, msg('lesson-chords-off')));
    if (s.pads) out.push(h('div.cy-pads', { role: 'group', 'aria-label': msg('lesson-chords-row'), style: '--n:' + s.pads.length }, ...R.pads().map((/** @type {any} */ p, /** @type {number} */ i) => down(h('button.cy-b', { type: 'button', 'data-k': 'n' + p.name, 'data-note': p.name, disabled: busy() }, X.show(p.name), hint(KEYS[i].toUpperCase())), () => note(p.name)))));
    if (q.landed) out.push(down(h('button.cy-b.cy-pad', { type: 'button', 'data-k': 'tap', disabled: busy() }, msg('lesson-chords-tap'), hint(msg('lesson-beat-key', { key: 'F' }))), tap));
    return out.filter(Boolean);
  };
  return { el, add: () => R.made(), close: () => document.removeEventListener('keydown', key), paint() {
    const n = R.now(), s = fin() ? {} : step(), q = fin() ? {} : checks(), did = R.did(), at = R.at(), now = R.place(), shows = !n.hide || !!U.room.won, want = q.are || [], many = n.places.length;
    hide(places, !many); const press = !!(q.found || s.choose || s.slide);
    live(places, [U.room.step, fin(), busy(), shows, press, n.key, n.sel, did.found.join(), JSON.stringify(n.places)].join('|'), () => { places.style.setProperty('--n', String(Math.min(4, many))); places.classList.toggle('is-many', many > 4); places.classList.toggle('is-form', many > 8);
      again(places, n.places.map((/** @type {any} */ p, /** @type {number} */ i) => { const seen = shows || did.found.includes(i), right = did.found.includes(i) || !!want[i] && p.word === want[i] && !!s.choose, name = seen ? p.name : '', big = seen ? p.show : '?', empty = !p.word && !p.notes, cls = '.cy-place' + (empty ? '.is-empty' : '') + ((press && !q.found || q.tones && many > 1) && i === n.sel ? '.is-sel' : '') + (right ? '.is-right' : ''), kids = [h('small', null, String(i + 1)), h('b' + (big.length > 4 ? '.is-long' : ''), null, empty ? '' : big), h('span', null, empty ? '' : name), right ? h('i', { 'aria-hidden': 'true' }, '✓') : null];
        const label = empty ? msg('lesson-chords-place-empty', { n: i + 1 }) : seen ? msg('lesson-chords-place', { n: i + 1, chord: big, name }) : msg('lesson-chords-place-hidden', { n: i + 1 }); return press ? h('button' + cls, { type: 'button', 'data-k': 'at' + i, disabled: busy(), 'aria-label': label, ...(q.found ? {} : { 'aria-pressed': String(i === n.sel) }), onclick: () => ex('changes.select', { i }) }, ...kids) : h('div' + cls, { role: 'img', 'aria-label': label }, ...kids); })); });
    [...places.children].forEach((p, i) => { if (p.classList.contains('is-now') !== (i === now)) p.classList.toggle('is-now', i === now); if (p.classList.contains('is-hint') !== (i === did.hint)) p.classList.toggle('is-hint', i === did.hint); });
    // the piano: the chord that is being changed, else the one that sounds
    const seen = !fin() && (!!n.partials.length || shows && !s.hand), i = q.tones ? q.tones.at - 1 : now >= 0 ? now : Math.max(0, n.sel), on = seen ? R.keys(i).slice().sort((/** @type {number} */ x, /** @type {number} */ y) => x - y) : []; hide(keys, !seen);
    if (seen) live(keys, on.join() + n.key + JSON.stringify(n.places), () => { const wide = !!n.partials.length, all = wide ? [] : n.places.flatMap((/** @type {any} */ _, /** @type {number} */ k) => R.keys(k)), low = Math.min(...all), top = Math.max(...all), at0 = [48, 53, 60].find(x => low >= x && top <= x + 23), lo = wide ? 36 : at0 ?? 48, hi = wide ? 84 : at0 == null ? 83 : at0 + 23; keys.classList.toggle('is-wide', wide); keys.replaceChildren(piano(on, X.names(on, n.key), lo, hi)); });
    live(hands, [U.room.step, fin(), busy(), n.sel, n.key, did.version, did.heard.length, n.hits.join(), n.partials.map((/** @type {any} */ p) => p.k).join(), JSON.stringify(n.places)].join('|'), () => again(hands, fin() ? [] : tools(s, n))); hide(hands, !hands.childElementCount);
    const lit = Date.now() - did.flash < 130; for (const p of hands.querySelectorAll('.cy-pads .cy-b, .cy-pad')) { const yes = lit && (p.classList.contains('cy-pad') || p.dataset.note === did.lit); if (p.classList.contains('is-lit') !== yes) p.classList.toggle('is-lit', yes); }
    if (s.hand) { const k = at == null ? -1 : Math.floor(at / 2) % 16; hands.querySelectorAll('.cy-hit').forEach((/** @type {any} */ p, /** @type {number} */ j) => { if (p.classList.contains('is-now') !== (j === k)) p.classList.toggle('is-now', j === k); }); }
    const last = did.taps[did.taps.length - 1], word = fin() || busy() ? '' : q.landed && last ? (Math.abs(last.ms) < 20 ? msg('lesson-beat-on-time') : msg(last.ms > 0 ? 'lesson-beat-late' : 'lesson-beat-early', { ms: Math.abs(last.ms) })) : did.said === 'no' ? msg(q.found ? 'lesson-chords-not-there' : q.answer ? 'lesson-chords-not-that' : 'lesson-chords-not-here') : did.said === 'yes' ? msg(q.over ? 'lesson-chords-there' : 'lesson-chords-yes') : '';
    live(said, word + (last ? last.id : '') + did.wrong, () => { said.textContent = word; said.classList.toggle('is-no', did.said === 'no' || !!q.landed && !!last && !last.ok); said.classList.toggle('is-yes', did.said === 'yes' || !!q.landed && !!last && last.ok); });
    hide(said, !(q.landed || q.found || q.over || q.answer));
    const give = fin() || !!s.keep; hide(keep, !give); live(keep, String(give) + did.kept, () => { const k = c.kit.button(msg('lesson-beat-add'), () => { c.add(); ex('changes.keep'); }, { main: true, icon: 'plus' }); keep.replaceChildren(k, h('span.lv-note', { role: 'status' }, did.kept ? msg('lesson-beat-added') : '')); });
  } };
};
})(window);
