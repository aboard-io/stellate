// @ts-check
// WHAT WENT WRONG: a code, a place, what was found, what was wanted, and what to write in its place. MIT
/** @typedef {import('../../../../../types/fault.js').Fault} Fault */

/** @param {string} code @param {string} at @param {string} found @param {string} wanted @param {string} repair
 * @param {unknown} [cause] @returns {Fault} */
const fault = (code, at, found, wanted, repair, cause) =>
  ({ code, at, found, wanted, repair, ...(cause === undefined ? {} : { cause }) });

/** One fault as text, for a person or a log @param {Fault} f */
const words = f => `${f.code}  ${f.at}  ${f.found}\n  Wanted: ${f.wanted}\n  Write:  ${f.repair}`;

class AtlasError extends Error {
  /** @param {readonly Fault[]} faults */
  constructor(faults) {
    super(faults.map(words).join('\n'));
    this.name = 'AtlasError';
    this.faults = faults;
  }
}

/** the name that was probably meant, or '' @param {string} name @param {Iterable<string>} names */
function near(name, names) {
  let best = '', least = Math.max(2, Math.floor(name.length / 3)) + 1;
  for (const n of names) {
    const d = steps(name.toLowerCase(), n.toLowerCase());
    if (d < least) { best = n; least = d; }
  }
  return best;
}
/** how many letters must change to make one word of the other @param {string} a @param {string} b */
function steps(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; ++i) {
    const next = [i];
    for (let j = 1; j <= b.length; ++j) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** what somebody threw, in words @param {unknown} e */
const told = e => e instanceof Error ? e.message || e.name : String(e);

/** what was thrown, as a fault. One that is a fault already stays as it is
 * @param {unknown} e @param {(found: string) => Fault} otherwise */
const faultOf = (e, otherwise) => e instanceof AtlasError && e.faults.length ? e.faults[0] : otherwise(told(e));

export { AtlasError, fault, faultOf, near, told, words };
