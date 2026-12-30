// THE KEYS ON THE SCREEN, DRAWN: a piano's, or, where a tuning's octave is not twelve keys (docs/TUNING-OCTAVES.md), its own. What is
// pressed on them is ui/daw-playing.js's. It waits until keys are shown. Defines window.S88DawKeys.
(function () {
'use strict';
const { S88: M, S88Plain: { h }, S88L10n: { t: msg } } = window, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'], spoken = n => NAMES[n % 12] + ' ' + (Math.floor(n / 12) - 1);
document.head.append(h('style', null, `
.py-keys { position: relative; display: flex; touch-action: none; user-select: none; -webkit-user-select: none; border-radius: 8px; overflow: hidden; background: #2a2d31; padding: 3px 3px 0 }
.pl .py-w { flex: 1; min-width: 0; margin: 0 1px; border-radius: 0 0 7px 7px; background: linear-gradient(#e9ecec, #fff 22%); box-shadow: 0 -5px 0 #dfe3e3 inset; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; padding: 0 0 12px; font-size: 12px; font-weight: 600; color: var(--pl-soft) } .pl .py-w b, .pl .py-b b { font-size: 13px; font-weight: 700; color: var(--pl-ink) }
.pl .py-t { padding: 0 0 9px; font-size: 12px; white-space: nowrap } .pl .py-t.dark { height: 64%; align-self: flex-start; background: linear-gradient(#5a5f65, #34373b 22%); box-shadow: none } .pl .py-t.dark b { color: #fff } .pl .py-keys .py-w.py-t { flex-direction: column; justify-content: flex-end; align-items: center } .pl .py-t b { line-height: 1 } .pl .py-t span { writing-mode: vertical-rl; line-height: 1; min-height: 32px }
.pl .py-b { position: absolute; top: 3px; height: calc((100% - 3px) * 0.64); border-radius: 0 0 6px 6px; background: linear-gradient(#17191c, #43484d 88%, #2a2d31); display: flex; flex-direction: column; justify-content: flex-end; align-items: center; padding: 0 0 8px } .pl .py-b b { color: #fff }
`));

/** the keys from one up, as many as there is room for. letters: the computer's keys that play them, or none; isOn: the class of a key that is held
 * @param {{ track: any, from: number, W: number, colour: string, letters: string, isOn: (n: number) => string }} o */
window.S88DawKeys = ({ track, from, W, colour, letters, isOn }) => {
  const box = h('div', { class: 'py-keys', role: 'group', 'aria-label': msg('playing-keys'), style: { '--c': colour } }), named = n => window.S88MusicLabels.noteName(n, true, track), own = M?.octave(M.song, track);
  const letter = n => { const c = letters[n - from]; return c && h('b', null, c.toUpperCase()); }, key = (n, cls, say, more) => ({ type: 'button', 'data-pn': n, tabindex: n === Math.max(0, from) ? 0 : -1, 'aria-label': say, class: cls + isOn(n), ...more });
  if (own) { // (side by side, all as wide; one with a sign to its name is short and dark)
    const many = clamp(Math.floor(W / 26), 10, 53);
    for (let n = Math.max(0, from); n < from + many && n < 128; ++n) {
      const dark = !!own.fifth && !own.plain(n), whole = named(n);
      box.append(h('button', key(n, 'py-w py-t' + (dark ? ' dark' : ''), whole, { title: whole }), letter(n), !dark && h('span', null, (n - from) % own.per ? whole.replace(/-?\d+$/, '') : whole)));
    }
  } else {
    const whites = clamp(Math.floor(W / 38), 8, 22), black = [];
    let top = from; for (let k = 0; top < 127 && (k += window.S88Keybed.black(top) ? 0 : 1) < whites; ++top); // (the last white key there is room for)
    for (const { n, black: dark, x, w } of window.S88Keybed.lay(from, top).keys) {
      if (dark) black.push(h('button', key(n, 'py-b', spoken(n), { style: { left: `calc(3px + (100% - 6px) * ${x})`, width: `calc((100% - 6px) * ${w})` } }), letter(n)));
      else box.append(h('button', key(n, 'py-w', spoken(n)), letter(n), n % 12 ? '' : h('span', null, named(n))));
    }
    box.append(...black);
  }
  box.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], q = d && box.querySelector(`[data-pn="${+(e.target.dataset.pn || 0) + d}"]`); if (q) { e.preventDefault(); e.stopPropagation(); q.focus(); } });
  return box;
};
})();
