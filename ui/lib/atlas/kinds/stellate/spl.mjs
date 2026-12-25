// Read SPL headers, bindings and commands without running them.
// Keep expressions as words, separate from literal strings. MIT

/** @typedef {{ word:string, args:any[], sets:Record<string,any>, line:number,
 * deep:number, bind?:string }} Command */
/** @typedef {{ title:string, notes:string[], meta:Record<string,string>, uses:string[],
 * lets:Record<string,any>, commands:Command[] }} Script */

const NAME = /[A-Za-z_][\w.]*/y;
const NUMBER = /-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?(?![\w.])/y;

/** a value written out, from `at`. end: where it stops
 * @param {string} s @param {number} at @returns {{ value: any, end: number }} */
export function valueAt(s, at) {
  try {
    return parseValue(s, at);
  } catch {
    return { value: undefined, end: s.length };
  }
}

/** @param {string} s @param {number} at */
function parseValue(s, at) {
  let i = at, depth = 0;
  const space = () => {
    for (;;) {
      while (i < s.length && /\s/.test(s[i])) ++i;
      if (s[i] !== '#') return;
      while (i < s.length && s[i] !== '\n') ++i;
    }
  };
  /** to the end of what cannot be read as a value: a comma or a closing bracket of its own, or the line */
  const says = (/** @type {number} */ from, /** @type {boolean} */ inside) => {
    let deep = 0, quote = '';
    for (i = from; i < s.length; ++i) {
      const c = s[i];
      if (quote) {
        if (c === '\\') ++i;
        else if (c === quote) quote = '';
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if ('([{'.includes(c)) ++deep;
      else if (')]}'.includes(c)) { if (--deep < 0) break; }
      else if (!deep && (c === ',' && inside || c === '\n' || c === '#')) break;
    }
    return { says: s.slice(from, i).trim() };
  };
  /** @param {boolean} inside @returns {any} */
  const value = inside => {
    if (inside) space();
    if (++depth > 64) throw new RangeError('Too deep');
    const from = i, v = plain();
    --depth;
    const after = i;
    while (s[i] === ' ' || s[i] === '\t') ++i;
    if (v !== undefined && (i >= s.length || /[,\]})\n#\r]/.test(s[i]))) return v;
    i = after;
    return says(from, inside);
  };
  /** @returns {any} */
  const plain = () => {
    const c = s[i];
    if (c === '"' || c === "'") {
      let out = '';
      for (++i; i < s.length && s[i] !== c; ++i) {
        if (s[i] === '\n') throw new SyntaxError('Open quote');
        if (s[i] !== '\\') {
          out += s[i];
          continue;
        }
        const e = s[++i];
        out += e === 'n' ? '\n' : e === 't' ? '\t' : e;
      }
      if (i >= s.length) throw new SyntaxError('Open quote');
      ++i;
      return out;
    }
    if (c === '[') {
      const out = [];
      for (++i; ;) {
        space();
        if (i >= s.length) throw new SyntaxError('Open bracket');
        if (s[i] === ']') {
          ++i;
          return out;
        }
        if (s[i] === ',') {
          ++i;
          continue;
        }
        const was = i;
        out.push(value(true));
        if (i === was) ++i;
      }
    }
    if (c === '{') {
      /** @type {Record<string, any>} */ const out = Object.create(null);
      for (++i; ;) {
        space();
        if (i >= s.length) throw new SyntaxError('Open bracket');
        if (s[i] === '}') {
          ++i;
          return out;
        }
        if (s[i] === ',') {
          ++i;
          continue;
        }
        const was = i;
        let key;
        if (s[i] === '"' || s[i] === "'") key = plain();
        else {
          const m = /[\w.$-]+/y;
          m.lastIndex = i;
          const q = m.exec(s);
          if (!q) throw new SyntaxError('Key missing');
          key = q[0];
          i = m.lastIndex;
        }
        space();
        if (s[i] !== ':') throw new SyntaxError('Colon missing');
        ++i;
        out[key] = value(true);
        if (i === was) ++i;
      }
    }
    NUMBER.lastIndex = i;
    const n = NUMBER.exec(s);
    if (n) {
      i = NUMBER.lastIndex;
      return Number(n[0]);
    }
    NAME.lastIndex = i;
    const w = NAME.exec(s);
    if (!w) return undefined;
    i = NAME.lastIndex;
    if (w[0] === 'true') return true;
    if (w[0] === 'false') return false;
    if (w[0] === 'none') return null;
    if (s[i] !== '(') return { says: w[0] };
    const args = [];
    /** @type {Record<string, any>} */ const sets = Object.create(null);
    for (++i; ;) {
      space();
      if (i >= s.length) throw new SyntaxError('Open call');
      if (s[i] === ')') {
        ++i;
        break;
      }
      if (s[i] === ',') {
        ++i;
        continue;
      }
      const named = /([\w.]+)\s*=(?!=)\s*/y, was = i;
      named.lastIndex = i;
      const q = named.exec(s);
      if (q) {
        i = named.lastIndex;
        sets[q[1]] = value(true);
      } else args.push(value(true));
      if (i === was) ++i;
    }
    return { call: w[0], args, sets };
  };
  const v = value(false);
  return { value: v, end: Math.max(i, at) };
}

/** @param {string} text @returns {Script} */
export function script(text) {
  /** @type {Script} */
  const out = {
    title: '', notes: [], meta: Object.create(null), uses: [], lets: Object.create(null), commands: []
  };
  let i = 0, line = 0, head = true;
  while (i < text.length) {
    let e = text.indexOf('\n', i);
    if (e < 0) e = text.length;
    const row = text.slice(i, e), s = row.trim(), deep = row.length - row.trimStart().length, from = i;
    let end = e;
    if (s.startsWith('#')) {
      const t = s.replace(/^#+\s?/, '');
      const m = /^@(\w+)\s*(.*)/.exec(t);
      if (m && head) out.meta[m[1]] = m[2];
      else if (head) {
        if (!out.title && t) out.title = t;
        else out.notes.push(t);
      }
    } else if (s) {
      head = false;
      const start = i + deep;
      const use = /^use\s+"([^"]+)"/.exec(s);
      const as = /^(?:let\s+)?([\w.]+)\s*=(?!=)\s*/.exec(s);
      if (use) out.uses.push(use[1]);
      else if (as) {
        const v = valueAt(text, start + as[0].length);
        const bind = as[1];
        if (!deep) out.lets[bind] = v.value;
        const call = v.value;
        if (typeof call?.call === 'string' && Array.isArray(call.args) && call.sets) {
          out.commands.push({ word: call.call, args: call.args, sets: call.sets, line, deep, bind });
        }
        end = Math.max(e, v.end);
      } else {
        const w = /^[\w.]+/.exec(s);
        if (w) {
          /** @type {Command} */ const c = { word: w[0], args: [], sets: Object.create(null), line, deep };
          if (text[start + w[0].length] === '(') {
            const v = valueAt(text, start);
            if (v.value?.call === c.word && Array.isArray(v.value.args)) {
              c.args = v.value.args;
              c.sets = v.value.sets;
            }
            end = Math.max(e, v.end);
          } else {
            let p = start + w[0].length;
            for (;;) {
              while (text[p] === ' ' || text[p] === '\t') ++p;
              if (p >= text.length || text[p] === '\n' || text[p] === '#' || text[p] === '\r') break;
              const named = /([\w.]+)\s*=(?!=)\s*/y;
              named.lastIndex = p;
              const q = named.exec(text);
              if (q) p = named.lastIndex;
              const v = atom(text, p);
              if (!q) c.args.push(v.value);
              else if (typeof v.value === 'string' && text[p] !== '"' && text[p] !== "'") {
                c.sets[q[1]] = {says: v.value};
              } else c.sets[q[1]] = v.value;
              p = Math.max(p + 1, v.end);
            }
            end = Math.max(e, p);
          }
          out.commands.push(c);
        }
      }
    }
    // (what is written on many lines ends inside one)
    while (end < text.length && text[end] !== '\n') ++end;
    for (let k = from; k < end; ++k) if (text[k] === '\n') ++line;
    ++line;
    i = end + 1;
  }
  return out;
}
/** One command argument up to the next space, or all that is in its brackets or quotes.
 * @param {string} s @param {number} at */
function atom(s, at) {
  const c = s[at];
  if (c === '"' || c === "'" || c === '[' || c === '{') {
    let deep = 0, quote = '', i = at;
    for (; i < s.length; ++i) {
      if (quote) {
        if (s[i] === '\\') ++i;
        else if (s[i] === quote) {
          quote = '';
          if (!deep) {
            ++i;
            break;
          }
        }
        continue;
      }
      if (s[i] === '#') {
        while (i < s.length && s[i] !== '\n') ++i;
        continue;
      }
      if (s[i] === '"' || s[i] === "'") quote = s[i];
      else if ('([{'.includes(s[i])) ++deep;
      else if (')]}'.includes(s[i]) && --deep <= 0) {
        ++i;
        break;
      }
    }
    return { value: valueAt(s.slice(at, i), 0).value, end: i };
  }
  const m = /[^\s]+/y;
  m.lastIndex = at;
  const w = m.exec(s), t = w ? w[0] : '';
  return { value: /^-?(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t) ? Number(t) : t, end: at + t.length };
}
/** a value as words @param {any} v @returns {string} */
export function said(v) {
  if (v === null || v === undefined) return 'none';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (Array.isArray(v)) return v.map(said).join(', ');
  if (typeof v !== 'object') return String(v);
  if (typeof v.says === 'string') return v.says;
  if (typeof v.call === 'string' && Array.isArray(v.args)) {
    return v.call + '(' + v.args.map(said).join(', ') + ')';
  }
  return Object.entries(v).map(([k, q]) => k + ' ' + said(q)).join(', ');
}
