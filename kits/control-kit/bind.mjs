// Stellate 88 ControlKit — Command-bound control helper (works in browsers & minimal mock DOMs in Node).
// Reads label, schema range/enum/type, refusal reasons (can), help hints, and modulation hooks
// straight from a CommandKit (command-graph) engine.
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertNonEmptyString, assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Engine} Engine
 * @typedef {import('../command-kit/index.js').Json} Json
 * @typedef {import('../command-kit/index.js').Ran} Ran
 * @typedef {import('../command-kit/index.js').Schema} Schema
 * @typedef {import('./bind.d.ts').ControlKind} ControlKind
 * @typedef {import('./bind.d.ts').ControlMeta} ControlMeta
 * @typedef {import('./bind.d.ts').ControlElement} ControlElement
 * @typedef {import('./bind.d.ts').CommandArgs} CommandArgs
 */

/**
 * Infer the UI control kind from a command-graph JSON Schema input descriptor.
 * @param {{ readonly command?: { readonly input?: Schema } }} entry
 * @param {string} [valueKey='value']
 * @returns {ControlKind}
 */
export function inferControlKind(entry, valueKey = 'value') {
  if (typeof valueKey !== 'string' || !valueKey) {
    throw new KitTypeError('INVALID_TYPE', 'valueKey', 'valueKey must be a non-empty string.');
  }
  const prop = entry?.command?.input?.properties?.[valueKey];
  if (!prop) return 'action';
  if (Array.isArray(prop.enum) && prop.enum.length) return 'choice';
  if (prop.type === 'boolean') return 'toggle';
  if (prop.type === 'integer' || prop.type === 'number') return 'knob';
  if (prop.type === 'string') return 'text';
  return 'action';
}

/**
 * @template {ControlElement} El
 * @param {((tag: string) => El) | undefined} create
 * @param {ControlKind} kind
 * @param {string} label
 * @param {Schema} prop
 * @returns {El}
 */
function createControl(create, kind, label, prop) {
  if (!create) {
    throw new KitError('UNSUPPORTED_ENV', 'opts.el', 'bindControl requires either a browser DOM, opts.el, or opts.createElement.');
  }
  if (kind === 'toggle' || kind === 'action') {
    const button = create('button');
    button.setAttribute?.('type', 'button');
    button.textContent = label;
    return button;
  }
  if (kind === 'choice') {
    const select = create('select');
    for (const value of prop.enum ?? []) {
      const option = create('option');
      option.value = String(value);
      option.textContent = String(value);
      select.appendChild?.(option);
    }
    return select;
  }
  const input = create('input');
  if (kind === 'knob') {
    const bounded = prop.minimum != null && prop.maximum != null;
    input.setAttribute?.('type', bounded ? 'range' : 'number');
    input.setAttribute?.('step', prop.type === 'integer' ? '1' : 'any');
    if (prop.minimum != null) input.setAttribute?.('min', String(prop.minimum));
    if (prop.maximum != null) input.setAttribute?.('max', String(prop.maximum));
  }
  return input;
}

/**
 * @handbook controls-command-binding
 * `bindControl` reads the selected argument from a command's input schema.
 * An enum creates a menu, a boolean creates a toggle, a bounded number creates
 * a range input and a string creates a text field. Without a matching argument,
 * the control runs the command as an action.
 *
 * Supply `get` to read the current value after a change or undo. A refusal appears
 * in `binding.meta.reason` and in the control's title. For commands with extra
 * constraints, provide `checkCan` to test a valid alternative. Call `destroy()`
 * when the view closes to release its event listener and graph subscription.
 * @endhandbook
 */
/**
 * Bind a DOM element (real browser element or lightweight mock implementing setAttribute/addEventListener)
 * to a CommandKit command. Automatically keeps value, aria-disabled, refusal tooltip, and undo in sync.
 * @template {ControlElement} [El=HTMLElement]
 * @param {Engine} graph
 * @param {string} commandId
 * @param {import('./bind.d.ts').BindControlOptions<El>} [opts={}]
 * @returns {import('./bind.d.ts').BoundControl<El>}
 */
export function bindControl(graph, commandId, opts = {}) {
  if (!graph || typeof graph !== 'object' || typeof graph.registry?.commands?.get !== 'function' || typeof graph.run !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'graph', 'bindControl requires a CommandKit Engine.');
  }
  assertNonEmptyString(commandId, 'commandId', 'Command ID');
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Bind options');

  const entry = graph.registry.commands.get(commandId);
  if (!entry) {
    throw new KitError('UNKNOWN_VALUE', 'commandId', `bindControl: unknown command "${commandId}".`);
  }
  const cmdSpec = entry.command;
  const valueKey = typeof safeOpts['arg'] === 'string' && safeOpts['arg'] ? safeOpts['arg'] : 'value';
  const baseArgs = safeOpts['args'] !== undefined ? { ...assertRecord(safeOpts['args'], 'opts.args', 'Base args') } : {};
  const prop = entry.command?.input?.properties?.[valueKey] ?? {};
  const kind = /** @type {ControlKind} */ (safeOpts['kind'] ?? inferControlKind(entry, valueKey));
  if (!['knob', 'choice', 'toggle', 'text', 'action'].includes(kind)) {
    throw new KitTypeError('UNKNOWN_VALUE', 'opts.kind', `Unknown control kind "${String(kind)}".`);
  }
  const label = (typeof safeOpts['label'] === 'string' && safeOpts['label']) || entry.command.label || entry.command.doc || commandId;
  const min = prop.minimum;
  const max = prop.maximum;
  const choices = Array.isArray(prop.enum) ? [...prop.enum] : null;
  const create = /** @type {((tag: string) => El) | undefined} */ (
    safeOpts['createElement'] ?? (globalThis.document ? tag => /** @type {El} */ (/** @type {unknown} */ (globalThis.document.createElement(tag))) : undefined)
  );
  const el = /** @type {El} */ (safeOpts['el'] !== undefined ? safeOpts['el'] : createControl(create, kind, label, prop));
  const isCheckbox = kind === 'toggle' && el.type === 'checkbox';
  const event = kind === 'action' || (kind === 'toggle' && !isCheckbox) ? 'click' : 'change';
  el.setAttribute?.('data-command', commandId);
  el.setAttribute?.('data-control-kind', kind);
  el.setAttribute?.('aria-label', label);
  if (min != null) el.setAttribute?.('aria-valuemin', String(min));
  if (max != null) el.setAttribute?.('aria-valuemax', String(max));

  const getFn = typeof safeOpts['get'] === 'function' ? /** @type {(slices: Engine['slices']) => unknown} */ (safeOpts['get']) : undefined;
  const checkCanFn = typeof safeOpts['checkCan'] === 'function' ? /** @type {(g: Engine, id: string, a: CommandArgs) => true | string} */ (safeOpts['checkCan']) : undefined;
  const readValue = () => (getFn ? getFn(graph.slices) : undefined);

  let destroyed = false;
  function ensureOpen() {
    if (destroyed) throw new KitError('DISPOSED', 'control', 'Control has been destroyed.');
  }
  /** @param {unknown} nextValue @returns {Ran} */
  const commit = nextValue => {
    ensureOpen();
    const args = kind === 'action' ? { ...baseArgs } : { ...baseArgs, [valueKey]: nextValue };
    const res = graph.run(commandId, /** @type {Json} */ (args));
    update();
    return res;
  };

  /** @type {ControlMeta} */
  let meta;
  /** @returns {ControlMeta} */
  function update() {
    ensureOpen();
    const val = readValue();
    let probeVal = val;
    if (kind === 'knob') {
      if (min != null && max != null && max > min) probeVal = val === max ? min : max;
      else if (typeof val === 'number') probeVal = val === max ? val - 1 : val + 1;
      else probeVal = min ?? 0;
    } else if (kind === 'choice' && choices?.length) {
      probeVal = choices.find(c => c !== val) ?? choices[0];
    } else if (kind === 'toggle') {
      probeVal = !val;
    } else if (kind === 'text' && val === undefined) {
      probeVal = prop.default ?? '';
    }
    const probeArgs = kind === 'action' ? { ...baseArgs } : { ...baseArgs, [valueKey]: probeVal };
    const canCheck = checkCanFn ? checkCanFn(graph, commandId, probeArgs) : graph.can(commandId, /** @type {Json} */ (probeArgs));
    const enabled = canCheck === true;
    const reason = enabled ? '' : String(canCheck);

    if ('disabled' in el) el.disabled = !enabled;
    el.setAttribute?.('aria-disabled', enabled ? 'false' : 'true');
    el.setAttribute?.('title', enabled ? (cmdSpec.doc || label) : reason);
    if (val !== undefined) {
      if (kind === 'knob') el.setAttribute?.('aria-valuenow', String(val));
      if (isCheckbox) el.checked = Boolean(val);
      else if (kind === 'toggle') el.setAttribute?.('aria-pressed', String(Boolean(val)));
      else if (!safeOpts['el'] && kind === 'choice' && choices) el.selectedIndex = choices.indexOf(/** @type {Json} */ (val));
      else if ('value' in el) el.value = /** @type {string | number} */ (val);
    }
    meta = {
      kind,
      label,
      value: val,
      enabled,
      reason,
      ...(min !== undefined ? { min } : {}),
      ...(max !== undefined ? { max } : {}),
      choices: choices ? [...choices] : null,
    };
    return meta;
  }

  /** @param {unknown} ev */
  const onInput = ev => {
    if (destroyed || !meta.enabled) return;
    const evt = /** @type {{ target?: { value?: unknown }; value?: unknown } | null} */ (
      typeof ev === 'object' && ev !== null ? ev : null
    );
    const raw = evt?.target?.value ?? evt?.value;
    if (kind === 'knob') commit(Number(raw));
    else if (kind === 'toggle') commit(isCheckbox ? Boolean(el.checked) : !readValue());
    else if (kind === 'choice' && choices) {
      const index = !safeOpts['el'] && el.selectedIndex != null
        ? el.selectedIndex
        : choices.findIndex(value => String(value) === String(raw));
      if (index >= 0) commit(choices[index]);
    } else if (kind === 'action') commit(undefined);
    else commit(raw);
  };
  meta = update();
  const unsub = graph.heard?.(() => { if (!destroyed) update(); });
  try {
    el.addEventListener?.(event, onInput);
  } catch (cause) {
    unsub?.();
    throw new KitError('IO_ERROR', 'el', 'Cannot attach control listener.', { cause });
  }
  const onModulateFn = typeof safeOpts['onModulate'] === 'function'
    ? /** @type {(id: string, args: CommandArgs) => unknown} */ (safeOpts['onModulate'])
    : null;
  const onHelpFn = typeof safeOpts['onHelp'] === 'function'
    ? /** @type {(id: string, args: CommandArgs) => unknown} */ (safeOpts['onHelp'])
    : null;

  return {
    el,
    kind,
    label,
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
    choices: choices ? [...choices] : null,
    get meta() { return { ...meta, choices: meta.choices ? [...meta.choices] : null }; },
    set: commit,
    update,
    onModulate: onModulateFn ? () => { ensureOpen(); return onModulateFn(commandId, { ...baseArgs }); } : null,
    onHelp: onHelpFn ? () => { ensureOpen(); return onHelpFn(commandId, { ...baseArgs }); } : null,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      el.removeEventListener?.(event, onInput);
      unsub?.();
    },
  };
}
