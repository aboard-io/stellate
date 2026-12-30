// WRITING IN WORDS, in the note editor (ui/daw-notes.js): a strip under the bar, opened with Write.
//   Lines   the bars in view as text, a line for each hand (score.read). Change one and press Enter: score.write
//   Next    what the graph would do now, and why (C.help.next). A press does it; one that wants notes puts you in the line
//   Find    any command by what you would call it (C.help.find), with what it takes to fill in
// What came of it, or why it could not be done and what would make it possible, is said under the lines (C.run). All of it is
// the graph's: a script has the same help (ui/os/core/ask.js, ui/os/app/score.js). Defines window.S88DawNoteWrite.
(function () {
'use strict';
const msg = window.S88L10n.t, M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, Q = window.S88Piece, { h, icon } = P;
document.head.append(h('style', null, `
.newr { display: grid; grid-template-columns: max-content minmax(0, 1fr); align-items: center; gap: 6px 12px; flex: none; padding: 6px 12px; border-radius: 6px; background: #e9eded; box-shadow: inset 3px 0 0 var(--c); font-size: 14px; line-height: 18px }
.newr > .all { grid-column: 1 / -1; min-width: 0 } .newr label { font-weight: 600 }
.newr .top { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px } .newr .newr-at { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap }
.newr .find { display: flex; align-items: center; gap: 6px; flex: 1 1 260px; min-width: 0 } .newr .find input { flex: 1 }
.pl .newr input, .pl .newr select { box-sizing: border-box; width: 100%; min-width: 0; height: 36px; padding: 0 9px; border: 0; border-radius: 6px; background: #fff; box-shadow: inset 0 0 0 1px #8b9294; color: #1c1e21; font: inherit; font-size: 15px }
.pl .newr .line { font-family: ui-monospace, Menlo, monospace; font-size: 14px } .pl .newr :is(input, select):focus-visible { outline: 3px solid var(--c); outline-offset: 1px }
.newr .how { color: #4a5052; font-size: 13px } .newr .came { font-weight: 600 } .newr .came.no { color: #a3230a }
.newr ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px } .newr li { display: flex; align-items: center; gap: 3px 9px; min-width: 0 } .newr li > .pl-b { flex: none } .newr li > span { min-width: 0 }
.pl .newr .pl-b { min-height: 33px; display: inline-flex; align-items: center; gap: 6px }
.newr .form { display: flex; flex-wrap: wrap; align-items: end; gap: 6px 12px } .newr .form > label { display: grid; gap: 3px; flex: 1 1 108px; max-width: 220px } .newr .form > b, .newr .form > p { flex: 1 0 100%; margin: 0 }
@media (pointer: coarse) { .pl .newr .pl-b, .pl .newr input, .pl .newr select { min-height: var(--tap) } .pl .newr input, .pl .newr select { font-size: 16px } }
@media (min-width: 1100px) { .newr { grid-template-columns: max-content minmax(0, 1fr) max-content minmax(0, 1fr) } .newr ul { grid-auto-flow: column; grid-auto-columns: minmax(0, auto); justify-content: start; gap: 6px 18px } .newr li > span { font-size: 13px } }
@media (max-width: 820px) { .newr { grid-template-columns: minmax(0, 1fr); padding: 6px 9px; gap: 3px 6px } .newr .how { display: none } .newr li { flex-wrap: wrap } .newr li > span { flex: 1 1 180px } }`));

/** open: is it there; at: the first bar in view, for the place; typed: lines not written yet; came: the last answer */
const V = { open: false, place: '', at: 1, typed: /** @type {Record<string, string>} */ ({}), came: null, asked: '', pick: null, given: {} };
const HANDS = ['right', 'left'], TAKES = /^(int|num|str|bool)$/;
const small = () => matchMedia('(max-width: 820px)').matches;

window.S88DawNoteWrite = g => {
/** the open editor, as it was last made */ let x = null, timer = 0;
const S = () => M.song, many = () => (small() ? 2 : 4), again = () => g.paint();
const labelOf = id => { const c = C.help.about(id); return c?.label || c?.command?.label || id; };
const near = () => ({ bars: `${V.at}-${V.at + many() - 1}` });

/** ask for a command, and keep the answer to be read */
async function ask(id, args) {
  x.front();
  const r = await C.run(id, x.heardAt != null && C.get(id)?.args?.heardAt ? { ...args, heardAt: x.heardAt } : args);
  V.came = r;
  if (r.ok) { V.typed = {}; V.pick = null; V.asked = ''; }
  again();
  return r;
}
/** the lines of the bars in view, as the graph reads them */
function lines() {
  const q = { ...near(), ...(x.drum ? { t: x.t } : {}) }, last = Q.bars(S());
  const got = x.drum || V.at > last ? { parts: [] } : A.score.about(S(), { heardAt: x.heardAt, bars: `${V.at}-${Math.min(last, V.at + many() - 1)}` });
  return Object.fromEntries((got.parts || []).map(p => [p.hand, p.notes.length ? A.score.line(p.notes, got) : '']));
}
function hand(name, now) {
  const key = 'write:' + name;
  const write = e => {
    const text = e.target.value.trim(), was = now[name] || '';
    if (text === was) { delete V.typed[name]; return; }
    delete V.typed[name];
    if (!text) return ask('score.change', { ...near(), hand: name, how: 'empty' });
    ask('score.write', { bar: V.at, [name]: text }).then(r => { if (!r.ok) { V.typed[name] = text; again(); } });
  };
  /** @type {Record<string, string>} */
  const HAND_LBL = { right: 'notes-write-right', left: 'notes-write-left' };
  /** @type {Record<string, string>} */
  const HAND_EX = { right: 'notes-write-right-example', left: 'notes-write-left-example' };
  return [h('label', { for: 'n-' + key }, msg(HAND_LBL[name] || 'notes-write-right')),
    h('input', { id: 'n-' + key, class: 'line', 'data-k': key, value: V.typed[name] ?? now[name] ?? '', placeholder: msg(HAND_EX[name] || 'notes-write-right-example'), spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off',
      'aria-describedby': 'n-write-how n-write-came', oninput: e => { V.typed[name] = e.target.value; }, onchange: write, onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') { delete V.typed[name]; again(); } } })];
}
/** go to a hand's line, at a bar */
function into(name, bar) {
  V.at = Math.max(1, bar || V.at); V.came = null;
  V.wish = V.at;
  again();
  requestAnimationFrame(() => document.querySelector(`.newr [data-k="write:${name}"]`)?.focus());
}
/** what goes well now: at most three, each with its why */
function next() {
  const l = C.help.next({ most: small() ? 2 : 3 });
  if (!l.length) return null;
  return h('ul', { class: 'all', 'aria-label': msg('notes-write-next') }, l.map((q, i) => h('li', null,
    h('button', { type: 'button', class: 'pl-b', 'data-k': 'write:next' + i, onclick: () => {
      const line = (q.ask || []).find(k => HANDS.includes(k));
      if (line) into(line, q.args?.bar); else if (q.ask?.length) { choose(q.command, q.args); } else ask(q.command, q.args || {});
    } }, labelOf(q.command)), h('span', null, q.why))));
}

// ======================================================================= any command, by what it is called or what it does
const takes = id => C.argsOf(id, {}, { now: false }).filter(a => a.name !== 'heardAt'), kinds = a => a.type.split('|').filter(k => TAKES.test(k));
/** can a person fill this in here: a command that wants a picture or a list of notes cannot */
const plain = id => takes(id).every(a => a.optional || kinds(a).length);
function choose(id, args) {
  V.pick = id; V.came = null;
  const own = takes(id).map(a => a.name);
  V.given = { ...args, ...(own.includes('bars') && !args?.bars ? near() : {}) };
  again();
}
function found() {
  if (!V.asked.trim() || V.pick) return null;
  const l = C.help.find(V.asked, { most: 12 }).filter(q => plain(q.id)).slice(0, small() ? 4 : 5);
  return h('ul', { class: 'all', 'aria-label': msg('notes-write-find') }, l.map((q, i) => h('li', null,
    h('button', { type: 'button', class: 'pl-b', 'data-k': 'write:found' + i, onclick: () => {
      if (!takes(q.id).some(a => kinds(a).length)) ask(q.id, {}); else choose(q.id, q.example?.args);
    } }, q.label), h('span', null, q.doc))));
}
/** what the chosen command takes, to fill in */
function form() {
  if (!V.pick) return null;
  const id = V.pick, about = C.help.find(id.replace('.', ' '), { most: 20 }).find(q => q.id === id);
  const field = a => {
    const kind = kinds(a)[0], at = 'write:' + a.name, set = v => { if (v === '' || v == null) delete V.given[a.name]; else V.given[a.name] = v; };
    const read = v => (v === '' ? '' : kind === 'bool' ? v === 'true' : /^(int|num)$/.test(kind) || a.type.includes('int') && /^-?\d+$/.test(v) ? +v : v);
    const of = a.choices || (kind === 'bool' ? [[true, msg('notes-write-yes')], [false, msg('notes-write-no')]] : null), v = V.given[a.name];
    const words = q => (Array.isArray(q) ? q : typeof q === 'object' && q ? [q.value, q.label] : [q, String(q)]);
    return h('label', { title: a.tip || null }, a.name, of
      ? h('select', { 'data-k': at, onchange: e => set(read(e.target.value)) }, h('option', { value: '' }, '–'), of.map(words).map(([w, say]) => h('option', { value: String(w), selected: String(w) === String(v) }, say)))
      : h('input', { 'data-k': at, value: v ?? '', type: kind === 'str' ? 'text' : 'number', min: a.min, max: a.max, step: kind === 'num' ? 'any' : null, oninput: e => set(read(e.target.value)), onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') { set(read(e.target.value)); ask(id, { ...V.given }); } } }));
  };
  return h('div', { class: 'form all', role: 'group', 'aria-label': labelOf(id) }, h('b', null, labelOf(id)), about?.doc && h('p', null, about.doc),
    takes(id).filter(a => kinds(a).length && a.name !== 't').map(field),
    h('button', { type: 'button', class: 'pl-b', 'data-k': 'write:do', onclick: () => ask(id, { ...V.given }) }, msg('notes-write-do')),
    h('button', { type: 'button', class: 'pl-b', 'data-k': 'write:back', onclick: () => { V.pick = null; again(); } }, msg('notes-write-back')));
}
/** how the last one went, and what would make a refused one possible */
function came() {
  const r = V.came, way = r && !r.ok && r.try?.[0];
  return h('p', { class: 'all came' + (r && !r.ok ? ' no' : ''), id: 'n-write-came', role: 'status', style: { margin: '0', display: r && (r.said || r.why) ? null : 'none' } }, r?.said || r?.why, ' ',
    way && C.can(way[0], way[1]) && h('button', { type: 'button', class: 'pl-b', 'data-k': 'write:way', onclick: () => { const line = HANDS.find(k => way[1][k]); if (line) into(line, way[1].bar); else ask(way[0], way[1]); } }, msg('notes-write-first', { what: labelOf(way[0]) })));
}

/** its button in the bar was pressed (ui/daw-notes.js has it, so that this file waits until then) */
function press(now) { x = now; V.open = !V.open; V.came = null; x.front(); again(); }
function strip(ctx) {
  x = ctx;
  if (!V.open) return null;
  x.front();
  // (the bars in view begin with the part that is open, and stay where they are put while it is)
  const m = Q.metre(S()), first = Math.floor(x.pitch.from / m.bar) + 1, place = [x.k, x.t, first].join();
  if (V.place !== place) Object.assign(V, { place, at: first, typed: {}, came: V.place.split(',')[0] === String(x.k) ? V.came : null });
  if (V.wish) { V.at = V.wish; V.wish = 0; }
  const now = lines(), go = d => { V.at = Math.max(1, V.at + d * many()); V.typed = {}; V.came = null; again(); };
  /** @type {Record<string, string>} */
  const TURN_LBL = { before: 'notes-write-before', after: 'notes-write-after' };
  const turn = (k, sign, d, off) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'write:' + k, 'aria-label': msg(TURN_LBL[k] || 'notes-write-before'), title: msg(TURN_LBL[k] || 'notes-write-before'), disabled: off, onclick: () => go(d) }, icon(sign, 14));
  return h('div', { class: 'newr', role: 'group', 'aria-label': msg('notes-write'), style: { '--c': x.col } },
    h('div', { class: 'top all' },
      !x.drum && h('span', { class: 'newr-at' }, turn('before', 'back1', -1, V.at <= 1), msg('notes-write-bars', { from: V.at, to: V.at + many() - 1 }), turn('after', 'fwd1', 1, V.at > Q.bars(S()))),
      h('label', { class: 'find' }, msg('notes-write-find'), h('input', { 'data-k': 'write:find', type: 'search', value: V.asked, placeholder: msg('notes-write-find-example'), autocomplete: 'off',
        oninput: e => { V.asked = e.target.value; V.pick = null; V.came = null; clearTimeout(timer); timer = setTimeout(again, 160); }, onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape' && V.asked) { e.preventDefault(); V.asked = ''; again(); } } }))),
    found(), form(),
    !x.drum && !V.pick && !V.asked.trim() && [HANDS.flatMap(k => hand(k, now)), h('p', { class: 'all how', id: 'n-write-how', style: { margin: '0' } }, msg('notes-write-how'))],
    came(), !V.pick && !V.asked.trim() && next());
}
return { press, strip, into(name, bar) { V.open = true; into(name, bar); }, get open() { return V.open; } };
};
})();
