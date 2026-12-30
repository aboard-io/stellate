// THE BASE, in the note editor (ui/daw-notes.js): what a piece for two hands is written over, and adjusted.
//   row     the chord of each bar, over that bar, under its number. A press gives another one, or another way to play it, and the
//           left hand follows (score.chord). Those that have the tune's notes say so
//   begin   a new piece: its metre, key and length, in one small form (score.begin)
//   offer   one button beside the tools: what would help now, and why (C.help.next). A press does it, and the cross puts it away
// All that is done here is the graph's (ui/os/app/score.js, ui/os/app/pointer.js). Defines window.S88DawNoteBase.
(function () {
'use strict';
const msg = window.S88L10n.t, M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, icon } = P;
document.head.append(h('style', null, `
.nech { position: absolute; left: 0; top: 20px; height: var(--nech); width: 100%; border-top: 1px solid #d0d5d5 }
.pl .nech button { position: absolute; top: 1px; bottom: 1px; min-height: 0; padding: 0 6px; border: 0; border-radius: 3px; background: #fff; box-shadow: inset 0 0 0 1px #aab1b2; color: #1c1e21; font: inherit; font-size: 14px; font-weight: 700; line-height: 1; text-align: start; white-space: nowrap; overflow: clip; cursor: pointer } .nech span { position: sticky; left: calc(var(--kw) + 6px) }
.pl .nech button:hover { box-shadow: inset 0 0 0 2px #1c1e21 } .pl .nech button:focus-visible { outline: 3px solid var(--pl-hot); outline-offset: -2px }
.pl-pop .neany { display: flex; gap: 6px; padding: 3px 6px 6px } .neany input { flex: 1; min-width: 0; height: var(--tap); padding: 0 12px; border: 1px solid var(--pl-line); border-radius: 6px; font: inherit; font-size: 16px }
.pl-pop .nenew { display: grid; gap: 12px; padding: 6px 12px 12px; font-size: 14px } .nenew > :is(div, label) { display: grid; grid-template-columns: 54px 1fr; align-items: center; gap: 12px; font-weight: 600 } .nenew .pl-seg button { min-width: 48px } .nenew > .pl-b { justify-self: end; padding: 0 18px }
.neof { display: flex; align-items: center; gap: 3px } .nebar > .neof { flex: 1 1 210px; min-width: 0; max-width: 540px }
.pl .neof .do { flex: 1 1 0; min-width: 0; max-width: 360px; min-height: 36px; padding: 0 12px 0 9px; display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 0 6px; align-items: center; align-content: center; text-align: start; line-height: 1.2 }
.neof .do > :first-child { grid-area: 1 / 1 / 3 / 2 } .neof .do > :is(b, span) { grid-column: 2 } .neof .do > :is(b, span) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .neof .do > b { font-size: 14px; font-weight: 600 } .neof .do > span { font-size: 12px; font-weight: 500; color: #4a5052 }
.pl .neof .off { flex: none; min-width: 30px; min-height: 36px; padding: 0 6px; display: grid; place-items: center }
@media (max-width: 820px) { .neof { flex: none } .pl .neof .do { max-width: none; min-height: var(--tap); padding-block: 6px } .pl .neof .off { min-width: var(--tap); min-height: var(--tap) } .neof .do > span { white-space: normal; font-size: 13px } }`));

/** a new piece for two hands @param {any} g @param {any} el what it is asked from */
function begin(g, el) {
  const now = { meter: '3/4', key: 'G', bars: '8' }, form = h('form', { class: 'nenew', onsubmit: async e => {
    e.preventDefault(); P.closeMenu();
    const r = await C.run('score.begin', { ...now, bars: +now.bars });
    if (!r.ok) return g.say?.(r.why);
    window.S88Surface.visit('t0.notes', 0);
  } });
  const one = (name, label, list) => h('div', null, h('span', null, label), P.choice(label, list.map(v => [v, v]), now[name], v => { now[name] = v; draw(name + v); }));
  const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db'], MINOR = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm'];
  const keys = (label, list) => h('optgroup', { label }, list.map(k => h('option', { value: k, selected: k === now.key }, k)));
  const draw = at => {
    form.replaceChildren(one('meter', msg('notes-base-metre'), ['4/4', '3/4', '2/4', '6/8']),
      h('label', null, h('span', null, msg('notes-base-key')), h('select', { class: 'pl-pick', 'data-k': 'new:key', onchange: e => { now.key = e.target.value; } }, keys(msg('notes-base-major'), KEYS), keys(msg('notes-base-minor'), MINOR))),
      one('bars', msg('notes-base-bars'), ['8', '16', '32']), h('button', { class: 'pl-b', 'data-k': 'new:begin' }, msg('notes-base-begin')));
    if (at) [...form.querySelectorAll('button')].find(b => b.dataset.k.endsWith(':' + at.replace(/^(meter|bars)/, '')))?.focus();
  };
  draw();
  P.menu(el, [{ head: msg('notes-base-new') }, form], { label: msg('notes-base-new') });
}
const HANDS = ['right', 'left'], coarse = () => matchMedia('(pointer: coarse)').matches;
window.S88DawNoteBase = g => {
const S = () => M.song, ask = async (id, args, heardAt) => { const r = await C.run(id, heardAt != null && C.get(id)?.args?.heardAt ? { ...args, heardAt } : args); if (!r.ok) g.say?.(r.why); g.paint(); return r; };

/** what a press on the chord of a bar gives @param {any} el @param {number} b the bar, from 0 @param {any} base @param {number} [heardAt] */
function choose(el, b, base, heardAt) {
  const now = base.bars[b], bars = String(b + 1), lo = Math.max(1, Math.min(b + 1, base.bars.length - 1)), hi = Math.min(base.bars.length, lo + 1), all = `1-${base.bars.length}`;
  const other = h('form', { class: 'neany', onsubmit: e => { e.preventDefault(); const v = e.target.elements[0].value.trim(); if (v) { P.closeMenu(); ask('score.chord', { bars, chords: v }, heardAt); } } },
    h('input', { 'data-k': 'base:any', 'aria-label': msg('notes-base-any'), placeholder: msg('notes-base-any-example'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', onkeydown: e => e.stopPropagation() }), h('button', { class: 'pl-b' }, msg('notes-base-any-do')));
  /** @type {Record<string, string>} */
  const BASE_STYLES = { broken: 'notes-base-style-broken', waltz: 'notes-base-style-waltz', alberti: 'notes-base-style-alberti', block: 'notes-base-style-block', octaves: 'notes-base-style-octaves', walking: 'notes-base-style-walking' };
  P.menu(el, [{ head: msg('notes-base-chord', { bar: b + 1 }) }, other, ...base.near(b).map(c => ({ label: c.name, on: c.name === now.name, go: () => ask('score.chord', { bars, chords: c.name }, heardAt) })),
    '-', { label: msg('notes-base-loop', { from: lo, to: hi }), go: () => ask('score.hear', { bars: lo + '-' + hi, over: true }) },
    { head: msg('notes-base-played') }, ...base.styles.map(st => ({ label: msg(BASE_STYLES[st] || 'notes-base-style-broken'), on: st === now.style, go: () => ask('score.chord', { bars, style: st }, heardAt) })),
    '-', { label: msg('notes-base-everywhere', { style: msg(BASE_STYLES[now.style || base.styles[0]] || 'notes-base-style-broken') }), go: () => ask('score.chord', { bars: all, style: now.style || base.styles[0] }, heardAt) }], { label: msg('notes-base-chord', { bar: b + 1 }) });
}
return {
  /** how much room the row takes: none where nothing was laid */
  high: () => (A.score.base(S()) ? coarse() ? 42 : 24 : 0),
  /** @param {{ from: number, heardAt?: number, grid: number, spb: number, x: (s: number) => number }} o from: the first bar of the part */
  row(o) {
    const base = A.score.base(S(), o.heardAt);
    if (!base) return null;
    const out = [];
    for (let b = Math.floor(o.from); (b - o.from) * o.spb < o.grid; ++b) {
      const q = base.bars[b];
      if (!q?.name) continue;
      const start = Math.max(0, (b - o.from) * o.spb), wide = o.x(Math.min(o.grid, (b + 1 - o.from) * o.spb)) - o.x(start);
      out.push(h('button', { type: 'button', 'data-k': 'base:' + (b + 1), 'aria-haspopup': 'menu', 'aria-label': msg('notes-base-chord-is', { bar: b + 1, chord: q.name }), title: msg('notes-base-chord-is', { bar: b + 1, chord: q.name }),
        style: { left: o.x(start) + 2 + 'px', width: Math.max(18, wide - 4) + 'px' }, onpointerdown: e => e.stopPropagation(), onclick: e => choose(e.currentTarget, b, base, o.heardAt) }, h('span', null, q.name)));
    }
    return h('div', { class: 'nech' }, out);
  },
  /** one thing that would help, or null @param {(hand: string, bar?: number) => void} [write] where notes are typed @param {() => void} front
   *  @param {boolean} hands two hands of a piece are here: what is for a score helps them @param {number} [heardAt] */
  offer(front, write, hands, heardAt) {
    front();
    const q = C.help.next({ most: 4 }).find(x => (hands ? /^(score|pointer|library)\./ : /^library\./).test(x.command) && (!x.ask?.length || write && HANDS.includes(x.ask[0])));
    if (!q) return null;
    const label = C.labelOf(q.command, q.args), name = /[a-z]/.test(label) ? label.replace(/IN BARS?/, w => w.toLowerCase()) : label.charAt(0) + label.slice(1).toLowerCase();
    return h('div', { class: 'neof', role: 'group', 'aria-label': msg('notes-write-next') },
      h('button', { type: 'button', class: 'pl-b do', 'data-k': 'offer', title: q.why, onclick: () => (q.ask?.length ? write(q.ask[0], q.args?.bar) : ask(q.command, q.args || {}, heardAt)) }, icon('plus', 16), h('b', null, name), h('span', null, q.why)),
      h('button', { type: 'button', class: 'pl-b off', 'data-k': 'offer:off', 'aria-label': msg('notes-base-not-now'), title: msg('notes-base-not-now'), onclick: () => { C.help.hush(q); g.paint(); } }, icon('close', 14)));
  },
};
};
window.S88DawNoteBase.begin = begin;
})();
