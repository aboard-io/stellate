// Stellate 88 ControlKit — Command-bound control helper (works in browsers & minimal mock DOMs in Node).
// Reads label, schema range/enum/type, refusal reasons (can), help hints, and modulation hooks
// straight from a CommandKit (command-graph) engine.

/** Infer the UI control kind from a command-graph JSON Schema input descriptor. */
export function inferControlKind(entry, valueKey = 'value') {
  const prop = entry?.command?.input?.properties?.[valueKey];
  if (!prop) return 'action';
  if (Array.isArray(prop.enum) && prop.enum.length) return 'choice';
  if (prop.type === 'boolean') return 'toggle';
  if (prop.type === 'integer' || prop.type === 'number') return 'knob';
  if (prop.type === 'string') return 'text';
  return 'action';
}

function createControl(create, kind, label, prop) {
  if (!create) throw new Error('bindControl requires either a browser DOM, opts.el, or opts.createElement');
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
 */
export function bindControl(graph, commandId, opts = {}) {
  const entry = graph?.registry?.commands?.get(commandId);
  if (!entry) {
    throw new Error(`bindControl: unknown command "${commandId}"`);
  }
  const valueKey = opts.arg || 'value';
  const baseArgs = opts.args || {};
  const prop = entry.command?.input?.properties?.[valueKey] || {};
  const kind = opts.kind || inferControlKind(entry, valueKey);
  const label = opts.label || entry.command.label || entry.command.doc || commandId;
  const min = prop.minimum;
  const max = prop.maximum;
  const choices = Array.isArray(prop.enum) ? [...prop.enum] : null;
  const create = opts.createElement ?? globalThis.document?.createElement.bind(globalThis.document);
  const el = opts.el ?? createControl(create, kind, label, prop);
  const isCheckbox = kind === 'toggle' && el.type === 'checkbox';
  const event = kind === 'action' || (kind === 'toggle' && !isCheckbox) ? 'click' : 'change';
  el.setAttribute?.('data-command', commandId);
  el.setAttribute?.('data-control-kind', kind);
  el.setAttribute?.('aria-label', label);
  if (min != null) el.setAttribute?.('aria-valuemin', String(min));
  if (max != null) el.setAttribute?.('aria-valuemax', String(max));

  const readValue = () => (typeof opts.get === 'function' ? opts.get(graph.slices) : undefined);

  const commit = nextValue => {
    const args = kind === 'action' ? { ...baseArgs } : { ...baseArgs, [valueKey]: nextValue };
    const res = graph.run(commandId, args);
    update();
    return res;
  };

  let meta;
  function update() {
    const val = readValue();
    let probeVal = val;
    if (kind === 'knob') {
      if (min != null && max != null && max > min) probeVal = val === max ? min : max;
      else if (val !== undefined) probeVal = val === max ? val - 1 : val + 1;
      else probeVal = min ?? 0;
    } else if (kind === 'choice' && choices?.length) {
      probeVal = choices.find(c => c !== val) ?? choices[0];
    } else if (kind === 'toggle') {
      probeVal = !val;
    } else if (kind === 'text' && val === undefined) {
      probeVal = prop.default ?? '';
    }
    const probeArgs = kind === 'action' ? { ...baseArgs } : { ...baseArgs, [valueKey]: probeVal };
    const canCheck = opts.checkCan ? opts.checkCan(graph, commandId, probeArgs) : graph.can(commandId, probeArgs);
    const enabled = canCheck === true;
    const reason = enabled ? '' : String(canCheck);

    if ('disabled' in el) el.disabled = !enabled;
    el.setAttribute?.('aria-disabled', enabled ? 'false' : 'true');
    el.setAttribute?.('title', enabled ? (entry.command.doc || label) : reason);
    if (val !== undefined) {
      if (kind === 'knob') el.setAttribute?.('aria-valuenow', String(val));
      if (isCheckbox) el.checked = Boolean(val);
      else if (kind === 'toggle') el.setAttribute?.('aria-pressed', String(Boolean(val)));
      else if (!opts.el && kind === 'choice' && choices) el.selectedIndex = choices.indexOf(val);
      else if ('value' in el) el.value = val;
    }
    meta = { kind, label, value: val, enabled, reason, min, max, choices };
    return meta;
  }

  const onInput = ev => {
    if (!meta.enabled) return;
    const raw = ev?.target?.value ?? ev?.value;
    if (kind === 'knob') commit(Number(raw));
    else if (kind === 'toggle') commit(isCheckbox ? el.checked : !readValue());
    else if (kind === 'choice' && choices) {
      const index = !opts.el && el.selectedIndex != null
        ? el.selectedIndex
        : choices.findIndex(value => String(value) === raw);
      if (index >= 0) commit(choices[index]);
    } else if (kind === 'action') commit(undefined);
    else commit(raw);
  };
  update();
  el.addEventListener?.(event, onInput);

  const unsub = graph.heard?.(() => update());

  return {
    el,
    kind,
    label,
    min,
    max,
    choices,
    get meta() { return meta; },
    set: commit,
    update,
    onModulate: typeof opts.onModulate === 'function' ? () => opts.onModulate(commandId, baseArgs) : null,
    onHelp: typeof opts.onHelp === 'function' ? () => opts.onHelp(commandId, baseArgs) : null,
    destroy() {
      el.removeEventListener?.(event, onInput);
      unsub?.();
    },
  };
}
