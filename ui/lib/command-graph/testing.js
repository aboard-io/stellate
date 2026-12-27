// @ts-check
// Small checks for an app's tests. MIT

/** @param {string} text */
function smells(text) {
  return text.split(/\r\n?|\n/).filter(line => /\b(?:undefined|NaN|null)\b|\[object Object\]/.test(line));
}

/** @param {string} name @param {number} now @param {number} kept */
function ratchet(name, now, kept) {
  if (!Number.isFinite(now) || !Number.isFinite(kept)) throw Error(`${name} needs two finite numbers`);
  return { ok: now <= kept, say: `${name}: ${now}, was ${kept}`, kept: Math.min(now, kept) };
}

/** @param {string} source @param {string} from @param {string} to */
function planted(source, from, to) {
  const at = source.indexOf(from);
  if (!from || at < 0 || at !== source.lastIndexOf(from)) throw Error(`Expected ${JSON.stringify(from)} exactly once`);
  if (from === to) throw Error('The fault must change the source');
  return source.slice(0, at) + to + source.slice(at + from.length);
}
export { planted, ratchet, smells };
