// Stellate 88 — Drag-Coalesced JSON Document Store (MIT)
// Pure wrapper around ui/os/doc/ops.js providing immutable updates, structural sharing,
// undo/redo history, dragId gesture coalescing, optional validation, and subscriptions.
import '../../os/doc/ops.js';

const Ops = globalThis.S88Ops;

/**
 * Create a standalone op-based document store with undo/redo and dragId coalescing.
 * @template T
 * @param {T} initialDoc
 * @param {{ readonly validate?: (doc: T) => void | string | boolean, readonly maxHistory?: number }} [options]
 * @returns {import('./index.d.ts').DocumentStore<T>}
 */
export function createDocumentStore(initialDoc, options = {}) {
  const validate = options.validate || null;
  const maxHistory = options.maxHistory == null ? 200 : Math.max(1, options.maxHistory);

  let doc = Ops.clone(initialDoc);
  /** @type {Array<{ label: string, dragId: string | null, ops: any[], inverse: any[] }>} */
  const past = [];
  /** @type {Array<{ label: string, dragId: string | null, ops: any[], inverse: any[] }>} */
  const future = [];
  /** @type {Set<(doc: T, meta: { kind: string, label?: string }) => void>} */
  const listeners = new Set();

  function emit(kind, label) {
    for (const fn of listeners) fn(doc, { kind, label });
  }

  function check(candidate) {
    if (!validate) return;
    const res = validate(candidate);
    if (res === false) throw new Error('Document validation failed');
    if (typeof res === 'string' && res) throw new Error(res);
  }

  return {
    /** Return the current immutable document snapshot. */
    get() {
      return doc;
    },

    /**
     * Apply one op or an array of ops. Consecutive dispatches sharing the same non-empty `dragId`
     * collapse into a single undo entry.
     */
    dispatch(inputOps, meta = {}) {
      const ops = Array.isArray(inputOps) ? inputOps : [inputOps];
      if (!ops.length) return doc;
      const before = doc;
      const next = Ops.applyAll(before, ops);
      check(next);

      const inverse = Ops.invertAll(before, ops);
      const dragId = meta.dragId || null;
      const label = meta.label || ops.map(Ops.describe).join(', ');
      const top = past[past.length - 1];

      if (dragId && top && top.dragId === dragId) {
        top.ops = top.ops.concat(ops);
        top.inverse = inverse.concat(top.inverse);
        if (meta.label) top.label = meta.label;
      } else {
        past.push({ label, dragId, ops: ops.slice(), inverse });
        if (past.length > maxHistory) past.shift();
      }
      future.length = 0;
      doc = next;
      emit('dispatch', label);
      return doc;
    },

    undo() {
      const entry = past.pop();
      if (!entry) return false;
      doc = Ops.applyAll(doc, entry.inverse);
      future.push(entry);
      emit('undo', entry.label);
      return true;
    },

    redo() {
      const entry = future.pop();
      if (!entry) return false;
      doc = Ops.applyAll(doc, entry.ops);
      past.push(entry);
      emit('redo', entry.label);
      return true;
    },

    canUndo() {
      return past.length > 0;
    },

    canRedo() {
      return future.length > 0;
    },

    history() {
      return {
        past: past.map(e => ({ label: e.label, dragId: e.dragId, opCount: e.ops.length })),
        future: future.map(e => ({ label: e.label, dragId: e.dragId, opCount: e.ops.length })),
      };
    },

    clearHistory() {
      past.length = 0;
      future.length = 0;
      emit('clearHistory');
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
