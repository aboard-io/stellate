// Shared declarative UI widgets on the 6px grid (ui/kit/plain.css).
// Lazy-loaded on demand via ui/page.json so startup stays light.
(function (root) {
'use strict';

/** @param {number} x @param {number} lo @param {number} hi */
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** Declarative mutually-exclusive choice group with in-place .show() updates and keyboard navigation.
 * @template {string | number} T
 * @param {PlainChoiceGroupOptions<T>} o */
function choiceGroup(o) {
  const { label, items, read, choose, id, className, buttonClass = 'pl-b', nearest = false, keys = true, decorate } = o;
  /** @param {HTMLElement} target @param {unknown} node */
  const appendPart = (target, node) => {
    if (node == null || node === false) return;
    if (Array.isArray(node)) { for (const child of node) appendPart(target, child); }
    else if (node instanceof Node) target.append(node);
    else target.append(String(node));
  };
  /** @type {HTMLButtonElement[]} */
  const buttons = items.map((item, i) => {
    const content = item.content !== undefined ? item.content : item.label;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = buttonClass;
    btn.setAttribute('aria-label', item.ariaLabel || item.label);
    btn.onclick = () => {
      if (btn.getAttribute('aria-pressed') !== 'true') choose(item.value);
    };
    appendPart(btn, content);
    // Lab items share icon keys. A named control needs a distinct address for each value.
    if (id) btn.dataset.k = id + ':' + item.value;
    else if (item.key) btn.dataset.k = item.key;
    if (decorate) decorate(btn, item, i);
    return btn;
  });
  const box = document.createElement('div');
  box.className = className ? 'pl-choice ' + className : 'pl-choice';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  box.dataset.n = String(buttons.length);
  box.append(...buttons);
  if (keys) box.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const idx = buttons.findIndex(b => b === e.target);
    if (idx < 0) return;
    const delta = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const target = delta ? (idx + delta + buttons.length) % buttons.length : e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : -1;
    if (target < 0) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[target]?.focus();
  });
  const show = () => {
    const v = read();
    let best = items[0];
    if (nearest && typeof v === 'number' && items.length) {
      best = items.reduce((a, b) => Math.abs(Number(a.value) - v) <= Math.abs(Number(b.value) - v) ? a : b);
    } else {
      best = items.find(it => it.value === v) || items[0];
    }
    buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(items[i] === best)));
  };
  const out = Object.assign(box, { show });
  out.show();
  return out;
}

/** Declarative step-toggle and drag-paint grid on the 6px scale. Keeps all buttons mounted so
 *  toggles and pointer drags never flicker and commit as a single undoable edit.
 * @param {PlainStepGridOptions} o */
function stepGrid(o) {
  const count = o.count ?? 16;
  const readLen = o.readLength || (() => count);
  let suppressClick = false;
  /** @type {HTMLButtonElement[]} */
  const buttons = Array.from({ length: count }, (_, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = String(i + 1);
    btn.setAttribute('aria-label', o.stepLabel ? o.stepLabel(i) : String(i + 1));
    btn.setAttribute('aria-pressed', String(!!(o.readPattern() >> i & 1)));
    btn.dataset.step = String(i);
    btn.disabled = i >= readLen();
    btn.onclick = () => {
      if (suppressClick) { suppressClick = false; return; }
      o.onChange(o.readPattern() ^ (1 << i));
    };
    if (o.decorate) o.decorate(btn, i);
    return btn;
  });
  const el = document.createElement('div');
  el.className = o.className ? 'pl-steps ' + o.className : 'pl-steps';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', o.label || '');
  el.append(...buttons);
  el.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const i = buttons.findIndex(b => b === e.target);
    if (i < 0) return;
    const len = Math.max(1, readLen());
    const next = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? len - 1 : null;
    if (next == null) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[clamp(next, 0, len - 1)]?.focus();
  });
  /** @param {unknown} v @returns {v is Element} */
  const isEl = v => !!v && typeof v === 'object' && 'closest' in v;
  el.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    const first = isEl(e.target) ? e.target.closest('button') : null;
    if (!first || first.disabled || e.button) return;
    const startPat = o.readPattern(), bit = 1 << Number(first.dataset.step);
    const paintOn = !(startPat & bit);
    let value = startPat, moved = false;
    /** @param {HTMLButtonElement} b */
    const mark = b => {
      const step = 1 << Number(b.dataset.step);
      value = paintOn ? value | step : value & ~step;
      b.setAttribute('aria-pressed', String(!!(value & step)));
    };
    root.S88Hold?.start(e, {
      move(/** @type {PointerEvent} */ ev) {
        const b = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('button');
        if (!b || !el.contains(b) || b.disabled || (!moved && b === first)) return;
        if (!moved) mark(first);
        moved = true;
        mark(b);
      },
      cancel() {
        if (!moved) return;
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(!!(startPat >> i & 1))));
      },
      end() {
        if (!moved) return;
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 0);
        if (value !== startPat) o.onChange(value);
      }
    });
  });
  const show = () => {
    const pat = o.readPattern(), len = readLen();
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(!!(pat >> i & 1)));
      b.disabled = i >= len;
    });
  };
  return { el, show, buttons };
}

root.S88Widgets = { choiceGroup, stepGrid };
})(typeof globalThis !== 'undefined' ? globalThis : window);
