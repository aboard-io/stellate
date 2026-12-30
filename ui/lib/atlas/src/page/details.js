// @ts-check
// Read an opened sheet in document order. Even a chart has a text version.
import { h } from './dom.js';
import { wait } from './list.js';

/** @param {import('../../../../../types/sheet.js').Sheet} sheet
 * @param {(id: string) => void} go */
function article(sheet, go) {
  const page = h('article', { class: 'za-page', tabindex: 0 },
    h('h2', { text: sheet.name }), sheet.about && h('p', { text: sheet.about }));
  /** @param {readonly (readonly (string | number)[])[]} rows */
  const list = rows => page.append(h('ul', null, rows.map(row => h('li', { text: row.join(' · ') }))));
  /** @param {readonly import('../../../../../types/sheet.js').Fact[]} rows */
  const facts = rows => page.append(h('dl', null, rows.flatMap(([name, value, id]) =>
    [h('dt', { text: name }), h('dd', null, id ?
      h('button', { class: 'za-b edged', type: 'button', text: value, onclick: () => go(id) }) : value)])));
  if (sheet.facts) facts(sheet.facts);
  for (const p of sheet.parts) {
    page.append(h('h3', { text: p.name }));
    if ('facts' in p) facts(p.facts);
    else if ('text' in p) page.append(h('p', { text: p.text }));
    else if ('table' in p) for (const row of p.table.rows)
      facts(row.map((value, i) => [p.table.names[i] ?? '', value]));
    else if ('list' in p) list(p.list.map(t => [t]));
    else if ('tree' in p) list(p.tree.map(([d, n, note]) => [d + 1, n, note || '']));
    else if ('bars' in p) list(p.bars);
    else if ('grid' in p) list(p.grid.map(([n, l]) => [n, ...l]));
    else if ('steps' in p) list(p.steps.rows.map(([n, l]) => [n, ...l]));
    else if ('curve' in p) list([[p.curve.from, p.curve.to], ...p.curve.points]);
    else if ('notes' in p) list(p.notes);
    else list(p.colors);
  }
  return page;
}

/** @typedef {import('../../../../../types/data.js').Content} Content */
/** @param {HTMLElement} box @param {import('../../../../../types/data.js').Thing} t @param {import('../../../../../types/plugin.js').Kind['read']} read
 * @param {Pick<import('./list.js').Of, 'data' | 'note' | 'words'>} of
 * @param {(id: string) => void} go */
function details(box, t, read, of, go) {
  const summary = h('p', { class: 'za-page' });
  const show = () => {
    const text = of.note(t) || t.name;
    if (summary.textContent !== text) summary.textContent = text;
  };
  box.append(summary);
  show();
  /** @type {Content | null} */ let content = null;
  let stop = () => {};
  /** @type {number[]} */ const previous = [];
  /** @param {number} from */
  function load(from) {
    stop();
    box.scrollTop = 0;
    stop = of.data.content(t.id, { from }, (/** @type {import('../../../../../types/data.js').Reading<Content>} */ r) => {
      if (r.state !== 'ready') box.replaceChildren(summary, wait(of.words, r));
      else { content = r.value; render(); }
    });
  }
  function render() {
    const sheet = read?.(content, t) ?? (content?.type === 'sheet' ? content.sheet : undefined);
    box.replaceChildren(summary);
    if (sheet) box.append(article(sheet, go));
    else if (content) {
      const page = h('div', { class: 'za-page', tabindex: 0 });
      if (content.type === 'text') {
        const { lines, total, from } = content;
        const next = from + lines.length;
        if (previous.length) page.append(h('button', { type: 'button', class: 'za-b edged',
          text: of.words('previousPage'), onclick: () => load(previous.pop() ?? 0) }));
        if (lines.length && next < total) page.append(h('button', { type: 'button', class: 'za-b edged',
          text: of.words('nextPage'), onclick: () => { previous.push(from); load(next); } }));
        page.append(h('p', { style: 'white-space:pre-wrap', text: lines.join('\n') }));
      } else page.textContent = content.type === 'data' ? JSON.stringify(content.value) : 'say' in content ? content.say : '';
      box.append(page);
    }
  }
  if (of.data.source.content) load(0);
  else render();
  return { show, update(/** @type {typeof t} */ next) { t = next; show(); render(); }, close() { stop(); } };
}
export { details };
