// Stellate 88 — Ops & Document Store Library Entry (GPL-3.0-or-later)
import '../../os/doc/ops.js';
export { createDocumentStore } from './store.mjs';

const Ops = globalThis.S88Ops;

export const {
  apply,
  applyAll,
  invert,
  invertAll,
  diff,
  equal,
  clone,
  get,
  set,
  splice,
  insert,
  remove,
  move,
  describe,
} = Ops;

export { Ops };
