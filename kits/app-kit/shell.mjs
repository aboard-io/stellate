import { loadPlain } from '../control-kit/index.mjs';
import { KitTypeError, KitError } from '../shared/errors.mjs';
import { assertNonEmptyString, assertObject } from '../shared/validate.mjs';

/** @type {Promise<void>|undefined} */
let styles;
function theme() {
  return (styles ??= new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./shell.css', import.meta.url).href;
    link.onload = () => resolve();
    link.onerror = () => {
      link.remove();
      styles = undefined;
      reject(new KitError('IO_ERROR', 'theme', 'Cannot load the AppKit theme.'));
    };
    document.head.append(link);
  }));
}

/** Standalone views use the same Plain primitives as the workstation. Import the classic
 * browser bindings only after the locale runtime and the underlying controls are ready.
 * @type {typeof import('./shell.d.ts').mountShell} */
export const mountShell = async function (root, options) {
  if (typeof document === 'undefined')
    throw new KitError('UNSUPPORTED_ENV', 'root', 'AppKit shells require a browser.');
  if (!(root instanceof HTMLElement))
    throw new KitTypeError('INVALID_TYPE', 'root', 'Expected an app container.');
  assertObject(options, 'options', 'Shell options');
  const { title, about, home, change } = options;
  assertNonEmptyString(title, 'title', 'App title');
  if (typeof change !== 'function')
    throw new KitTypeError('INVALID_TYPE', 'change', 'Expected an edit callback.');
  const locale = await import('../locale-kit/index.mjs');
  const [plain] = await Promise.all([loadPlain(), theme(), locale.ready()]);
  await Promise.all([
    import('../../ui/kit/hold.js'),
    import('../../ui/kit/hint.js'),
    import('../../ui/kit/keybed.js'),
    import('../../ui/daw-keys.js'),
  ]);
  const { h, action, icon, menu, choice, control } = plain;
  const header = h(
    'header',
    { class: 'ak-row' },
    home ? h('a', { href: home, class: 'pl-b pl-q' }, icon('left'), 'Apps') : null,
    h('h1', null, title),
  );
  const tools = h('div', { class: 'ak-tools' });
  const transport = h('div', { class: 'ak-row ak-transport' });
  const monitor = h('section', { class: 'ak-monitor' }, transport);
  const panel = h('section', { class: 'ak-panel' });
  const footer = h('footer', { class: 'ak-row' });
  const page = h(
    'div',
    { class: 'pl ak-shell', dir: locale.dir(), lang: locale.lang() },
    plain.defs(),
    header,
    about ? h('p', { class: 'ak-about' }, about) : null,
    tools,
    h('div', { class: 'ak-desk' }, monitor, panel),
    footer,
  );
  root.replaceChildren(page);
  return {
    plain,
    header,
    tools,
    monitor,
    transport,
    panel,
    footer,
    slider(key, o) {
      const el = control({ up: false, ...o, id: key, k: key, set: (v, group) => change(key, v, group) });
      el.dataset['edit'] = key;
      return el;
    },
    choice(key, label, items, selected) {
      const group = choice(label, items, selected, (v) => change(key, v));
      group.querySelectorAll('button').forEach((el, i) => {
        el.dataset['value'] = items[i]?.[0] ?? '';
        el.dataset['choice'] = key;
      });
      return h('div', { class: 'ak-field' }, h('b', null, label), group);
    },
    picker(key, label, items, selected) {
      const at = action(selected, {
        'data-edit': key,
        'data-k': key,
        'aria-haspopup': 'menu',
        'aria-label': label + ', ' + selected,
        disabled: items.length < 2,
      });
      at.append(icon('down', 14));
      at.onclick = () =>
        menu(
          at,
          items.map((v) => ({ label: v, on: v === selected, go: () => change(key, v) })),
          { label },
        );
      return h('div', { class: 'ak-field' }, h('b', null, label), at);
    },
    keyboard(letters) {
      if (typeof letters !== 'string' || letters.length !== 13)
        throw new KitTypeError('INVALID_FORMAT', 'letters', 'Supply 13 keyboard letters.');
      // The DAW fits eight white notes in its smallest layout.
      const keys = Reflect.get(window, 'S88DawKeys')({
        track: null, from: 60, W: 304, colour: plain.HUES.pitch, letters, isOn: () => '',
      });
      if (!(keys instanceof HTMLElement)) throw new KitTypeError('INVALID_TYPE', 'keys', 'Expected a keyboard.');
      keys.dir = 'ltr';
      return keys;
    },
    dispose() {
      if (!page.isConnected && page.parentElement !== root) return;
      if (page.querySelector('.pl-pop')) plain.closeMenu();
      page.remove();
    },
  };
};
