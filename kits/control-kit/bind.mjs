// Stellate 88 ControlKit — Command-bound control helper (works in browsers & minimal mock DOMs in Node).
// Reads label, schema range/enum/type, refusal reasons (can), help hints, and modulation hooks
// straight from a CommandKit (command-graph) engine.
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertNonEmptyString, assertObject } from '../shared/validate.mjs';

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
 * @param {unknown} value
 * @returns {value is ControlKind}
 */
function isControlKind(value) {
  return value === 'knob' || value === 'choice' || value === 'toggle' || value === 'text' || value === 'action';
}

/**
 * @param {unknown} value
 * @returns {value is Json}
 */
function isJsonValue(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return true;
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (typeof value === 'object') {
    for (const v of Object.values(value)) {
      if (v !== undefined && !isJsonValue(v)) return false;
    }
    return true;
  }
  return false;
}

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
 * @template {readonly import('../command-kit/index.js').Part[]} [P=readonly import('../command-kit/index.js').Part[]]
 * @param {import('../command-kit/index.js').Engine<P>} graph
 * @param {string} commandId
 * @param {import('./bind.d.ts').BindControlOptions<El, P>} [opts={}]
 * @returns {import('./bind.d.ts').BoundControl<El>}
 */
export function bindControl(graph, commandId, opts = {}) {
  if (!graph || typeof graph !== 'object' || typeof graph.registry?.commands?.get !== 'function' || typeof graph.run !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'graph', 'bindControl requires a CommandKit Engine.');
  }
  assertNonEmptyString(commandId, 'commandId', 'Command ID');
  if (opts !== undefined) assertObject(opts, 'opts', 'Bind options');

  const entry = graph.registry.commands.get(commandId);
  if (!entry) {
    throw new KitError('UNKNOWN_VALUE', 'commandId', `bindControl: unknown command "${commandId}".`);
  }
  const cmdSpec = entry.command;
  const valueKey = typeof opts.arg === 'string' && opts.arg ? opts.arg : 'value';
  /** @type {Record<string, Json | undefined>} */
  const baseArgs = {};
  if (opts.args !== undefined) {
    assertObject(opts.args, 'opts.args', 'Base args');
    for (const [k, v] of Object.entries(opts.args)) {
      if (v !== undefined && !isJsonValue(v)) {
        throw new KitTypeError('INVALID_TYPE', `opts.args.${k}`, `Base argument "${k}" must be a JSON value.`);
      }
      baseArgs[k] = v;
    }
  }
  const prop = entry.command?.input?.properties?.[valueKey] ?? {};
  const rawKind = opts.kind ?? inferControlKind(entry, valueKey);
  if (!isControlKind(rawKind)) {
    throw new KitTypeError('UNKNOWN_VALUE', 'opts.kind', `Unknown control kind "${String(rawKind)}".`);
  }
  const kind = rawKind;
  const label = (typeof opts.label === 'string' && opts.label) || entry.command.label || entry.command.doc || commandId;
  const min = prop.minimum;
  const max = prop.maximum;
  const choices = Array.isArray(prop.enum) ? [...prop.enum] : null;
  if (opts.createElement !== undefined && typeof opts.createElement !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.createElement', 'opts.createElement must be a function.');
  }
  /** @param {unknown} node @returns {node is El} */
  const isDomControlElement = node =>
    typeof node === 'object' && node !== null && typeof Reflect.get(node, 'setAttribute') === 'function';
  /** @type {((tag: string) => El) | undefined} */
  const create = opts.createElement ?? (globalThis.document
    ? tag => {
        /** @type {unknown} */
        const node = globalThis.document.createElement(tag);
        if (!isDomControlElement(node)) {
          throw new KitError('UNSUPPORTED_ENV', 'opts.el', 'Created element does not implement ControlElement.');
        }
        return node;
      }
    : undefined);
  const el = opts.el !== undefined ? opts.el : createControl(create, kind, label, prop);
  const isCheckbox = kind === 'toggle' && el.type === 'checkbox';
  const event = kind === 'action' || (kind === 'toggle' && !isCheckbox) ? 'click' : 'change';
  el.setAttribute?.('data-command', commandId);
  el.setAttribute?.('data-control-kind', kind);
  el.setAttribute?.('aria-label', label);
  if (min != null) el.setAttribute?.('aria-valuemin', String(min));
  if (max != null) el.setAttribute?.('aria-valuemax', String(max));

  const getFn = typeof opts.get === 'function' ? opts.get : undefined;
  const checkCanFn = typeof opts.checkCan === 'function' ? opts.checkCan : undefined;
  const readValue = () => (getFn ? getFn(graph.slices) : undefined);

  let destroyed = false;
  function ensureOpen() {
    if (destroyed) throw new KitError('DISPOSED', 'control', 'Control has been destroyed.');
  }
  /** @param {unknown} nextValue @returns {CommandArgs} */
  const buildArgs = nextValue => {
    if (kind === 'action') return { ...baseArgs };
    const safeVal = nextValue !== undefined && isJsonValue(nextValue) ? nextValue : undefined;
    return { ...baseArgs, [valueKey]: safeVal };
  };
  /** @param {unknown} nextValue @returns {Ran} */
  const commit = nextValue => {
    ensureOpen();
    const args = buildArgs(nextValue);
    const res = graph.run(commandId, args);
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
    const probeArgs = buildArgs(probeVal);
    const canCheck = checkCanFn ? checkCanFn(graph, commandId, probeArgs) : graph.can(commandId, probeArgs);
    const enabled = canCheck === true;
    const reason = enabled ? '' : String(canCheck);

    if ('disabled' in el) el.disabled = !enabled;
    el.setAttribute?.('aria-disabled', enabled ? 'false' : 'true');
    el.setAttribute?.('title', enabled ? (cmdSpec.doc || label) : reason);
    if (val !== undefined) {
      if (kind === 'knob') el.setAttribute?.('aria-valuenow', String(val));
      if (isCheckbox) el.checked = Boolean(val);
      else if (kind === 'toggle') el.setAttribute?.('aria-pressed', String(Boolean(val)));
      else if (!opts.el && kind === 'choice' && choices) el.selectedIndex = isJsonValue(val) ? choices.indexOf(val) : -1;
      else if ('value' in el && (typeof val === 'string' || typeof val === 'number')) el.value = val;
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
    const target = typeof ev === 'object' && ev !== null ? Reflect.get(ev, 'target') : undefined;
    const raw = (typeof target === 'object' && target !== null ? Reflect.get(target, 'value') : undefined)
      ?? (typeof ev === 'object' && ev !== null ? Reflect.get(ev, 'value') : undefined)
      ?? ('value' in el ? el.value : undefined);
    if (kind === 'knob') commit(Number(raw));
    else if (kind === 'toggle') commit(isCheckbox ? Boolean(el.checked) : !readValue());
    else if (kind === 'choice' && choices) {
      const index = !opts.el && el.selectedIndex != null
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
  const onModulateFn = typeof opts.onModulate === 'function' ? opts.onModulate : null;
  const onHelpFn = typeof opts.onHelp === 'function' ? opts.onHelp : null;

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
