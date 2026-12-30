// @ts-check
// THE BAR AT THE TOP: where one is, what can be done now, and the way to everything else. What has no room is under More. MIT
import { SIGNS, h, renew, sign } from './dom.js';

/** @typedef {import('../../../command-graph/registry.js').Entry} Entry */
/** what was pressed @param {MouseEvent} e */
const on = e => /** @type {HTMLElement} */ (e.currentTarget);
/** @param {HTMLElement} box @param {import('./app.js').App} app what app.js gives to its own views */
function mountBar(box, app) {
  const bar = h('div', { class: 'za-bar', role: 'toolbar', 'aria-label': app.words('view.bar') });
  box.append(bar);
  let key = '';
  /** @param {string} id @param {string} name @param {string} path @param {(e: MouseEvent) => void} go @param {import('./dom.js').Attributes} [q] */
  const square = (id, name, path, go, q) => h('button', { type: 'button', class: 'za-b sq', 'data-key': id, 'aria-label': name, title: name, onclick: go, ...q }, sign(path));
  /** a command as a button: it stays where it is when it cannot be done, and says why @param {Entry} e @param {boolean} [small] */
  function button(e, small) {
    const can = app.can(e.id), name = app.nameOf(e);
    return h('button', { type: 'button', class: 'za-b' + (small ? ' sq' : ' edged'), 'data-key': 'do ' + e.id, 'aria-disabled': can === true ? null : true, 'aria-pressed': app.pressed(e.id),
      'aria-label': name, title: can === true ? app.tipOf(e) : can, onclick: () => app.run(e.id) }, small ? sign(SIGNS[/** @type {'undo'} */ (e.id)]) : name);
  }
  function show() {
    const s = app.state(), r = app.laid(), wide = r.w / r.type, side = app.sides(), mine = app.bars();
    const way = app.way(s.front ?? (s.eye?.id || null) ?? (app.hasMap() ? s.chosen : null) ?? app.root);
    const now = JSON.stringify([way.map(t => [t.id, t.name]),
      wide >= 700, r.w, r.type, side, app.hasMap(), s.front, s.open.length,
      [...mine.map(e => e.id), 'undo', 'redo'].map(id => app.can(id)),
      mine.map(e => [app.nameOf(e), app.pressed(e.id)])]);
    if (now === key) return;
    key = now;
    const had = bar.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement).dataset['key'] : null, few = wide < 700;
    // (an open place has its own name under the bar)
    const trail = few ? s.front !== null && r.boxes.some(b => b.place === s.front && b.head) ? way.slice(0, 1) : way.slice(-1) : way;
    const reg = (/** @type {'undo' | 'redo'} */ id) => /** @type {Entry} */ (app.entry(id));
    const l = [
      app.hasMap() ? h('button', { type: 'button', class: 'za-b edged', 'data-key': 'list',
        text: app.words('view.list'), onclick: app.list }) : null,
      ...side.map(q => square('side ' + q.region, q.name, SIGNS.list, () => app.side(q.region), { 'aria-pressed': q.on, title: q.name + (q.key ? ` (${q.key})` : '') })),
      few && s.front === null && s.chosen !== null && app.hasMap() ? square('up', app.words('up'), SIGNS.up, () => app.out()) : null,
      h('nav', { class: 'where', 'data-key': 'where', 'aria-label': app.words('where') }, trail.flatMap((t, i) => [i ? h('i', { 'aria-hidden': 'true', text: '/' }) : null, h('button', { type: 'button', 'data-key': 'way ' + t.id, text: t.name, 'aria-current': i === trail.length - 1 ? 'page' : null, onclick: () => app.goTo(t.id) })])),
      h('span', { class: 'za-gap', 'data-key': 'gap' }),
      ...mine.map(e => button(e)),
      few ? null : button(reg('undo'), true), few ? null : button(reg('redo'), true),
      s.open.length > (s.front === null ? 0 : 1) ? h('button', {
        type: 'button', class: 'za-b', 'data-key': 'open', 'aria-haspopup': 'menu',
        'aria-label': app.words('openN', s.open.length), text: few ? null : app.words('openN', s.open.length),
        onclick: e => app.menus.open(on(e)),
      }, few ? h('b', { class: 'count', text: s.open.length }) : null) : null,
      few ? null : h('button', { type: 'button', class: 'za-b', 'data-key': 'view', 'aria-haspopup': 'menu', onclick: e => app.menus.view(on(e)) }, sign(SIGNS.view), app.words('view')),
      square('more', app.words('more'), SIGNS.more, e => app.menus.more(on(e)), { 'aria-haspopup': 'menu' }),
    ].filter(q => q !== null);
    renew(bar, l);
    // what does not fit goes, the least first. All of it is under More too
    for (const q of ['[data-key="do redo"]', '[data-key="do undo"]',
      '.where button:not(:last-child),.where i',
      ...mine.map(e => 'do ' + e.id).reverse(),
      '[data-key=view]', '[data-key=open]', '.where',
      '[data-key=up]', '[data-key^="side "]']) {
      const path = bar.querySelector('.where');
      if (bar.scrollWidth <= bar.clientWidth && (!path ||
        path.scrollWidth <= path.clientWidth && path.scrollHeight <= bar.clientHeight)) break;
      if (q.startsWith('do ')) {
        for (const e of bar.children) if (/** @type {HTMLElement} */ (e).dataset['key'] === q) e.remove();
      } else for (const e of bar.querySelectorAll(q)) e.remove();
    }
    if (had && !bar.contains(document.activeElement)) { const e = [...bar.querySelectorAll('[data-key]')].find(q => /** @type {HTMLElement} */ (q).dataset['key'] === had) || bar.querySelector('[data-key=more]'); if (e instanceof HTMLElement) e.focus({ preventScroll: true }); }
  }
  // (who opens a menu with a mouse stays where the caret is, and is there again when the menu closes)
  bar.addEventListener('mousedown', (/** @type {MouseEvent} */ e) => { if (/** @type {Element} */ (e.target).closest('[aria-haspopup]')) e.preventDefault(); });
  // the arrows go along the bar too
  bar.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const l = /** @type {HTMLElement[]} */ ([...bar.querySelectorAll('button')]), i = l.indexOf(/** @type {HTMLElement} */ (document.activeElement)), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d && !e.altKey && !e.metaKey) { l[(i + d + l.length) % l.length]?.focus(); e.preventDefault(); e.stopPropagation(); }
  });
  return { show, resize: show, /** other words, or other commands */ renew() { key = ''; }, close() { bar.remove(); } };
}
export { mountBar };
