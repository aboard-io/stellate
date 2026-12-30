// @ts-check
// ONE SENTENCE IN ANY LANGUAGE. t`There is no ${name}` is looked for as "There is no {}", and is said as it stands when nobody
// has translated it. A language with another order of words writes {0} and {1}. MIT
/** @typedef {(s: TemplateStringsArray, ...v: unknown[]) => string} Tongue */

/** @param {() => Record<string, string> | undefined} [words] asked each time, for they may change @returns {Tongue} */
const tongue = words => (s, ...v) => {
  let i = 0;
  const k = s.join('{}');
  return (words?.()?.[k] ?? k).replace(/\{(\d*)\}/g, (_, /** @type {string} */ n) => String(v[n ? Number(n) : i++]));
};
export { tongue };
