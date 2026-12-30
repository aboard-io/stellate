// @ts-check
// LONG WORK IN SHORT PIECES, so that no frame waits for it. The work is a generator that yields where it may be stopped; it
// can also be done at once, by the same code. No page in it. MIT

/** ms of work before the page has its turn */ const PIECE = 6;
const page = /** @type {{ setImmediate?: (then: () => void) => unknown }} */ (globalThis);
/** The page has its turn. A short timer and not `scheduler.yield`: that comes back before a frame is drawn, so that in a browser
 * frames came 110 ms late with no piece over 7 @returns {Promise<void>} */
const rest = () => new Promise(done => { if (page.setImmediate) page.setImmediate(done); else setTimeout(done); });

/** @template T @param {Generator<unknown, T, unknown>} work @param {AbortSignal} [signal] @returns {Promise<T>} */
async function slowly(work, signal) {
  for (;;) {
    signal?.throwIfAborted();
    const end = performance.now() + PIECE;
    do {
      const step = work.next();
      if (step.done) return step.value;
    } while (performance.now() < end);
    await rest();
  }
}
/** @template T @param {Generator<unknown, T, unknown>} work @returns {T} */
function atOnce(work) {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

export { slowly, atOnce };
