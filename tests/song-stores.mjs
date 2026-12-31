// An IDB transaction owns a private copy until commit. Open, read, commit
// and delivery of the completion event can each be stopped independently.
/** @typedef {{onsuccess?: () => void, result: unknown}} Request */
/** @typedef {{oncomplete?: () => void, onabort?: () => void, abort(): void, objectStore(): object}} Transaction */
export function stores(manual = false) {
  /** @type {Map<string, string>} */
  const local = new Map();
  /** @type {Map<string, unknown>} */
  const disk = new Map();
  /** @type {(() => void)[]} */
  const opens = [];
  /** @type {(() => void)[]} */
  const reads = [];
  /** @type {(() => void)[]} */
  const events = [];
  /** @type {((abort: boolean) => void)[]} */
  const commits = [];
  const stats = { writes: 0, ignorePut: '', full: false, closed: 0, aborted: 0 };
  const localStorage = {
    get length() { return local.size; },
    /** @param {number} i */
    key: i => [...local.keys()][i] ?? null,
    /** @param {string} k */
    getItem: k => local.get(k) ?? null,
    /** @param {string} k @param {string} v */
    setItem(k, v) {
      if (stats.full) throw Error('full');
      if (v.startsWith('{')) ++stats.writes;
      local.set(k, v);
    },
    /** @param {string} k */
    removeItem: k => local.delete(k)
  };
  const indexedDB = { open() {
    /** @type {Request} */
    const r = { result: { close() { ++stats.closed; }, transaction() {
      let cancelled = false;
      const next = new Map(disk);
      /** @type {Request[]} */
      const gets = [];
      /** @type {Transaction} */
      const tx = { abort() { cancelled = true; ++stats.aborted; }, objectStore: () => ({
        transaction: tx,
        /** @param {string} k */
        count(k) {
          const request = { result: Number(next.has(k)) };
          gets.push(request);
          return request;
        },
        /** @param {string} k */
        get(k) {
          const request = { result: next.get(k) };
          gets.push(request);
          return request;
        },
        /** @param {unknown} v @param {string} k */
        put(v, k) { ++stats.writes; if (k !== stats.ignorePut) next.set(k, v); return { result: k }; },
        /** @param {string} k */
        delete(k) { next.delete(k); return {}; }
      }) };
      const read = () => { for (const q of gets) q.onsuccess?.(); };
      /** @param {boolean} abort */
      const commit = abort => {
        abort ||= cancelled;
        if (!abort) {
          disk.clear();
          for (const [k, v] of next) disk.set(k, v);
        }
        const event = () => abort ? tx.onabort?.() : tx.oncomplete?.();
        if (manual) events.push(event);
        else event();
      };
      if (manual) { reads.push(read); commits.push(commit); }
      else queueMicrotask(() => { read(); commit(false); });
      return tx;
    } } };
    const open = () => r.onsuccess?.();
    if (manual) opens.push(open);
    else queueMicrotask(open);
    return r;
  } };
  return { localStorage, indexedDB, local, disk, stats, opens, reads, commits, events };
}
