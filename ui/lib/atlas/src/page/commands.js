// @ts-check
// Default open View body for a public command or CommandView.
// Navigating to a command inspects it without executing; submitting invokes the live Map. MIT
import { definePlugin } from '../core/plugin.js';
import { h } from './dom.js';

/** @import { CommandMap, Json, MapField, MapItem } from '../../../../../types/graph.js' */
/** @import { Thing } from '../../../../../types/data.js' */

/** @param {Thing} t */
const item = t => /** @type {MapItem} */ (t.data);

/** @param {MapField} field */
function control(field) {
  const { name, label, kind, value, required } = field;
  const q = { name, required, 'aria-label': label };
  if (kind === 'choice') {
    const choices = field.choices || [];
    const select = h('select', q, h('option', { value: '', text: '—' }),
      choices.map((c, i) => h('option', { value: i, text: c.label })));
    const i = choices.findIndex(c => JSON.stringify(c.value) === JSON.stringify(value));
    select.value = i < 0 ? '' : String(i);
    return { el: select, read: () => select.value === '' ? undefined : choices[Number(select.value)]?.value };
  }
  if (kind === 'boolean') {
    let changed = false;
    const check = h('input', { name, type: 'checkbox', onchange: () => { changed = true; } });
    check.checked = value === true;
    return { el: check, read: () => changed || required || value !== undefined ? check.checked : undefined };
  }
  const el = kind === 'json' ? h('textarea', q) : kind === 'number'
    ? h('input', { ...q, type: 'number', min: field.min, max: field.max, step: field.step ?? 'any' })
    : h('input', { ...q, type: 'text' });
  el.value = value === undefined ? '' : kind === 'json' ? JSON.stringify(value) : String(value);
  /** @returns {Json | undefined} */
  function read() {
    if (el.value === '' && (value === undefined || kind !== 'text')) return undefined;
    if (kind === 'json') return /** @type {Json} */ (JSON.parse(el.value));
    return kind === 'number' ? Number(el.value) : el.value;
  }
  return { el, read };
}

/** @import { CommandSource, CommandView } from '../../../../../types/command-map.js' */
/** @import { Kind } from '../../../../../types/plugin.js' */
/** @param {CommandSource} source @param {readonly CommandView[]} [views] @param {Record<string, string>} [words] */
function editor(source, views, words = {}) {
  /** @param {MapField} field */
  function display({ value, choices }) {
    if (value === undefined) return '—';
    const selected = choices?.find(c => JSON.stringify(c.value) === JSON.stringify(value));
    if (selected) return selected.label;
    if (typeof value === 'boolean') return value ? words['on'] || 'On' : words['off'] || 'Off';
    return typeof value === 'string' ? value : JSON.stringify(value);
  }
  const pressed = (/** @type {MapItem} */ a) => a.pressed === undefined ? '' : a.pressed ? words['on'] || 'On' : words['off'] || 'Off';
  /** @param {HTMLElement} box @param {CommandMap} map @param {MapItem} initial */
  function mountForm(box, map, initial) {
    const tip = h('div'), fields = h('div'), status = h('div', { role: 'status' });
    const submit = h('button', { class: 'za-b main', type: 'submit' });
    const form = h('form', { class: 'za-command', autocomplete: 'off' }, tip, fields, submit, status);
    let current = initial, busy = false, closed = false, schema = '';
    /** @type {Map<string, () => Json | undefined>} */
    const readers = new Map();
    function enable() {
      // A required field can have no default. An editable form can always
      // be tried. The map checks the actual arguments on submit.
      submit.disabled = busy || (!current.enabled && readers.size === 0);
      submit.setAttribute('aria-disabled', String(submit.disabled));
    }
    /** @param {MapItem} a */
    function update(a) {
      tip.textContent = [pressed(a), a.tip].filter(Boolean).join(' · ');
      submit.textContent = a.label;
      if (a.pressed === undefined) submit.removeAttribute('aria-pressed');
      else submit.setAttribute('aria-pressed', String(a.pressed));
      const shape = JSON.stringify(a.fields);
      if (schema !== shape) {
        schema = shape;
        readers.clear();
        fields.replaceChildren(...a.fields.map(f => {
          const { el, read } = control(f);
          readers.set(f.name, read);
          return h('label', null, f.label, el);
        }));
      }
      if (current.why !== a.why || !status.textContent) status.textContent = a.why;
      current = a;
      enable();
    }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (closed || submit.disabled) return;
      busy = true;
      enable();
      try {
        /** @type {Record<string, Json>} */
        const values = Object.create(null);
        for (const [key, read] of readers) {
          const v = read();
          if (v !== undefined) values[key] = v;
        }
        const r = await map.run(current.key, values);
        if (!closed) status.textContent = r.ok ? r.said || words['done'] || 'Done' : r.why;
      } catch (error) {
        if (!closed) status.textContent = error instanceof Error ? error.message : String(error);
      } finally { busy = false; if (!closed) enable(); }
    });
    update(initial);
    box.append(form);
    return { form, update, close() { closed = true; form.remove(); } };
  }

  // Reconcile by placement, keeping focus and draft inputs through unrelated edits.
  /** @param {HTMLElement} box @param {CommandMap} map */
  function collection(box, map) {
    const grid = h('div', { class: 'za-command-view' });
    const empty = h('div', { role: 'status', text: words['emptyView'] || 'No actions for this selection' });
    box.append(grid, empty);
    /** @type {Map<string,ReturnType<typeof mountForm>>} */ const forms = new Map();
    function update() {
      const entries = map.read(), keys = new Set(entries.map(a => a.key));
      empty.hidden = !!entries.length;
      for (const [key, f] of forms) if (!keys.has(key)) { f.close(); forms.delete(key); }
      entries.forEach((a, i) => {
        let f = forms.get(a.key);
        if (!f) { f = mountForm(grid, map, a); forms.set(a.key, f); }
        else f.update(a);
        const was = grid.children[i];
        if (was && was !== f.form) grid.insertBefore(f.form, was);
      });
    }
    update();
    return { update, close() { for (const f of forms.values()) f.close(); forms.clear(); grid.remove(); empty.remove(); } };
  }

  /** @type {Record<string, Kind>} */
  const kinds = {
    command: {
      name: words['command'] || 'Command',
      say: t => [t.name, pressed(item(t)), t.note].filter(Boolean).join('. '),
      read(_, t) {
        const a = item(t);
        return { name: a.label, about: [pressed(a), a.why || a.tip].filter(Boolean).join(' · '), parts: [],
          facts: a.fields.map(f => [f.label, display(f)]) };
      },
      open: { width: 380, height: 340, scroll: 'y',
        mount(box, t) {
          const f = mountForm(box, source.commandMap, item(t));
          return { update: next => f.update(item(next)), close: f.close };
        },
      },
    },
  };
  for (const [i, v] of (views || []).entries()) {
    const map = source.commandView(v.key);
    if (!map) throw Error('No command view ' + v.key);
    kinds['command-view-' + i] = {
      name: v.label, ...v.draw && { draw: v.draw }, ...v.sign && { sign: v.sign },
      say: t => [t.name, t.note].filter(Boolean).join('. '),
      read(_, t) {
        const { items } = /** @type {{items:MapItem[]}} */ (t.data);
        return { name: t.name, about: t.note || '', parts: [],
          facts: items.map(a => [a.label, a.why || pressed(a) || a.fields.map(display).join(' · ')]) };
      },
      open: {
        width: v.width ?? 760, height: v.height ?? 500, scroll: v.scroll ?? 'y',
        zoom: v.zoom ?? 'none', near: v.near !== false,
        mount(box, thing, ctx, was) {
          return v.mount ? v.mount(box, map, ctx, { ...was, thing }) : collection(box, map);
        },
      },
    };
  }
  return definePlugin({
    name: 'atlas/commands', version: '1', api: 1, about: 'Open a command or an app view from the map', kinds,
  });
}
export { editor };
