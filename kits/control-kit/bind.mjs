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
  const docObj = typeof opts.createElement === 'function'
    ? opts.createElement
    : (typeof document !== 'undefined' ? tag => document.createElement(tag) : null);

  if (!docObj && !opts.el) {
    throw new Error('bindControl requires either a browser DOM, opts.el, or opts.createElement');
  }

  const el = opts.el || docObj(kind === 'choice' ? 'select' : kind === 'action' || kind === 'toggle' ? 'button' : 'input');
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

  function update() {
    const val = readValue();
    let probeVal = val;
    if (kind === 'knob') {
      if (min != null && max != null && max > min) probeVal = val === max ? min : max;
      else if (val !== undefined) probeVal = val + 1;
      else probeVal = min ?? 0;
    } else if (kind === 'choice' && choices?.length) {
      probeVal = choices.find(c => c !== val) ?? choices[0];
    } else if (kind === 'toggle' && typeof val === 'boolean') {
      probeVal = !val;
    }
    const probeArgs = kind === 'action' ? { ...baseArgs } : { ...baseArgs, [valueKey]: probeVal };
    const canCheck = opts.checkCan ? opts.checkCan(graph, commandId, probeArgs) : graph.can(commandId, probeArgs);
    const enabled = canCheck === true;
    const reason = enabled ? '' : String(canCheck);

    el.setAttribute?.('aria-disabled', enabled ? 'false' : 'true');
    el.setAttribute?.('title', enabled ? (entry.command.doc || label) : reason);
    if (val !== undefined) {
      el.setAttribute?.('aria-valuenow', String(val));
      if ('value' in el) el.value = val;
    }
    return { kind, label, value: val, enabled, reason, min, max, choices };
  }

  const onInput = ev => {
    const raw = ev?.target?.value ?? ev?.value;
    if (kind === 'knob') commit(Number(raw));
    else if (kind === 'toggle') commit(!readValue());
    else if (kind === 'action') commit(undefined);
    else commit(raw);
  };
  el.addEventListener?.('change', onInput);

  const unsub = typeof graph.heard === 'function' ? graph.heard(() => update()) : () => {};
  const meta = update();

  return {
    el,
    kind,
    label,
    min,
    max,
    choices,
    meta,
    set: commit,
    update,
    onModulate: typeof opts.onModulate === 'function' ? () => opts.onModulate(commandId, baseArgs) : null,
    onHelp: typeof opts.onHelp === 'function' ? () => opts.onHelp(commandId, baseArgs) : null,
    destroy() {
      el.removeEventListener?.('change', onInput);
      unsub?.();
    },
  };
}
