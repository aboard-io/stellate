// @ts-check
// A MENU AND A QUESTION, over everything. Both give the focus back to what had it. MIT
import { SIGNS, h, sign, uniqueId } from './dom.js';
/** @typedef {{ name: string, on?: boolean, turns?: boolean, why?: string, key?: string, sign?: string, run?: () => void }} Row a row, `why` it cannot be done. turns: it is on or off by itself, and not one of several */

/** @param {HTMLElement} root @param {{ still: () => boolean }} _ */
function createOver(root, _) {
  /** @type {{ el: HTMLElement, back: HTMLElement | null, at: Element | null } | null} */ let open = null;
  /** @type {HTMLElement | null} */ let asked = null;
  /** the focus as it was before the question @type {HTMLElement | null} */ let before = null;

  /** @param {boolean} [give] whether the focus goes back */
  function shut(give = true) {
    if (!open) return false;
    const q = open;
    open = null;
    const had = q.el.contains(document.activeElement);
    q.at?.setAttribute('aria-expanded', 'false');
    q.el.remove();
    if (give && had && q.back?.isConnected) q.back.focus({ preventScroll: true });
    return true;
  }
  /** @param {Element} at what it hangs on @param {string} name @param {(Row | string | null)[]} rows text is a heading, null a line */
  function menu(at, name, rows) {
    const again = open?.at === at;
    const back = open?.back || /** @type {HTMLElement} */ (document.activeElement);
    shut(false);
    if (again) { back?.focus({ preventScroll: true }); return; }
    const list = h('div', { class: 'za-menu', role: 'menu', 'aria-label': name }, rows.map(r => {
      if (r === null) return h('hr', { role: 'separator' });
      if (typeof r === 'string') return h('p', { text: r, 'aria-hidden': 'true' });
      const role = r.on === undefined ? 'menuitem' : r.turns ? 'menuitemcheckbox' : 'menuitemradio';
      const icon = r.on ? SIGNS.on : r.sign;
      return h('button', { type: 'button', role, 'aria-checked': r.on ?? null,
        'aria-disabled': r.why ? true : null, title: r.why || null, tabindex: -1,
        onclick: () => { if (r.why) return; shut(); r.run?.(); } },
        icon ? h('i', { class: 'c' }, sign(icon)) : null,
        h('span', { text: r.name }, r.why ? h('small', { text: r.why }) : null),
        r.key ? h('kbd', { text: r.key }) : null);
    }));
    const over = h('div', { class: 'za-over', onpointerdown: (/** @type {PointerEvent} */ e) => { if (e.target === over) { e.preventDefault(); shut(); } } }, list);
    const l = [...list.querySelectorAll('button')];
    let typed = '', when = 0;
    list.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const i = l.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement)), n = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : undefined;
      if (n !== undefined) l[(n + l.length) % l.length]?.focus();
      else if (e.key === 'Escape' || e.key === 'Tab') shut();
      else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey) {
        typed = e.timeStamp - when < 700 ? typed + e.key.toLowerCase() : e.key.toLowerCase();
        when = e.timeStamp;
        [...l.slice(i + 1), ...l].find(b => b.querySelector('span')?.textContent?.toLowerCase().startsWith(typed))?.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    });
    open = { el: over, back, at };
    root.append(over);
    at.setAttribute('aria-expanded', 'true');
    const r = root.getBoundingClientRect(), a = at.getBoundingClientRect(), w = list.offsetWidth, t = list.offsetHeight;
    // Keep an open menu inside the window when the viewport shrinks.
    const fit = (/** @type {number} */ start, /** @type {number} */ size) =>
      'clamp(8px, ' + start + 'px, calc(100% - ' + (size + 8) + 'px))';
    list.style.left = fit(a.left - r.left, w);
    list.style.top = fit(a.bottom - r.top + 4, t);
    (/** @type {HTMLElement | null} */ (list.querySelector('[aria-checked=true]')) || l[0])?.focus();
  }
  /** shows the question that is asked, or takes it away @param {{ text: string, answers: readonly string[], safe: string } | null} q @param {(a: string) => void} answer */
  function ask(q, answer) {
    const key = q ? JSON.stringify([q.text, q.answers]) : '';
    if ((asked?.dataset['q'] || '') === key) return;
    if (asked) {
      asked.remove();
      asked = null;
      if (before?.isConnected && !before.closest('[inert]')) before.focus({ preventScroll: true });
    }
    if (!q) return;
    shut();
    before = /** @type {HTMLElement} */ (document.activeElement);
    const words = h('p', { id: uniqueId(), text: q.text });
    const l = q.answers.map(a => h('button', { type: 'button', class: 'za-b ' + (a === q.safe ? 'main' : 'edged'), text: a, onclick: () => answer(a) }));
    const card = h('div', { class: 'za-ask', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': words.id }, words, h('div', null, l));
    card.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const i = l.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
      if (e.key === 'Escape') answer(q.safe);
      else if (e.key === 'Tab') l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    asked = h('div', { class: 'za-over', 'data-q': key }, h('div', { class: 'za-shade', style: 'inset:0' }), card);
    root.append(asked);
    l[q.answers.indexOf(q.safe)]?.focus();
  }
  return { menu, shut, ask, get open() { return !!open; }, get asked() { return !!asked; }, close() { shut(false); asked?.remove(); } };
}
export { createOver };
