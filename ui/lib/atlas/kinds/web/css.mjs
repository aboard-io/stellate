// Reads CSS files: color palette, custom properties, media queries, rules, imports, and fonts. MIT
import { findColorsInValue, toHexColor } from '../shared/colors.mjs';
import { clean, clip, count } from '../shared/util.mjs';

/** @import { Fact, Part, Read, Swatch } from '../shared/util.mjs' */

/** Remove block comments while keeping strings intact.
 * @param {string} css
 * @returns {string} */
function stripComments(css) {
  let out = '';
  let i = 0;
  let quote = '';
  const len = css.length;
  while (i < len) {
    const c = css[i];
    if (quote) {
      out += c;
      if (c === '\\' && i + 1 < len) {
        out += css[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = '';
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      out += c;
      i += 1;
      continue;
    }
    if (c === '/' && css[i + 1] === '*') {
      i += 2;
      while (i + 1 < len && !(css[i] === '*' && css[i + 1] === '/')) i += 1;
      i = i + 1 < len ? i + 2 : len;
      out += ' ';
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** Split a CSS declaration block on top-level semicolons (respecting quotes and parentheses).
 * @param {string} body
 * @returns {Array<[string, string]>} */
function parseDecls(body) {
  /** @type {Array<[string, string]>} */
  const out = [];
  let start = 0;
  let quote = '';
  let paren = 0;
  for (let i = 0; i <= body.length; i += 1) {
    const c = body[i] || ';';
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === '(') paren += 1;
    else if (c === ')' && paren > 0) paren -= 1;
    else if (c === ';' && paren === 0) {
      const seg = body.slice(start, i);
      const colon = seg.indexOf(':');
      if (colon > 0) {
        const prop = clean(seg.slice(0, colon));
        const val = clean(seg.slice(colon + 1));
        if (prop && val) out.push([prop, val]);
      }
      start = i + 1;
    }
  }
  return out;
}

/** @type {Read} */
export function read({ text, name }) {
  const src = stripComments(text);
  let ruleCount = 0;
  let fontFaceCount = 0;
  /** @type {Map<string, string>} */
  const customProps = new Map();
  /** @type {Map<string, { label: string, uses: number }>} */
  const colorMap = new Map();
  /** @type {string[]} */
  const media = [];
  /** @type {Set<string>} */
  const seenMedia = new Set();
  /** @type {string[]} */
  const imports = [];
  /** @type {string[]} */
  const fonts = [];
  /** @type {string[]} */
  const keyframes = [];

  /** @param {string} hex @param {string} label */
  const recordColor = (hex, label) => {
    const cur = colorMap.get(hex);
    if (cur) {
      cur.uses += 1;
      if (label.startsWith('--') && !cur.label.startsWith('--')) cur.label = label;
    } else {
      colorMap.set(hex, { label, uses: 1 });
    }
  };

  let i = 0;
  const len = src.length;
  /** @type {string[]} */
  const stack = [];
  let buf = '';
  let quote = '';
  let declStart = 0;

  while (i < len) {
    const c = src[i];
    if (quote) {
      buf += c;
      if (c === '\\' && i + 1 < len) {
        buf += src[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = '';
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      buf += c;
      i += 1;
      continue;
    }
    if (c === ';') {
      const stmt = clean(buf);
      if (stmt.toLowerCase().startsWith('@import')) {
        const target = clean(stmt.slice(7)).replace(/^url\((.*)\)$/i, '$1').replace(/^['"]|['"]$/g, '');
        if (target) imports.push(target);
      }
      buf = '';
      i += 1;
      continue;
    }
    if (c === '{') {
      const header = clean(buf);
      buf = '';
      const lower = header.toLowerCase();
      if (lower.startsWith('@media')) {
        const cond = clean(header.slice(6));
        if (cond && !seenMedia.has(cond)) {
          seenMedia.add(cond);
          media.push(cond);
        }
        stack.push('@media');
      } else if (lower.startsWith('@keyframes') || lower.startsWith('@-webkit-keyframes')) {
        const kf = clean(header.slice(header.indexOf(' ') + 1));
        if (kf && !keyframes.includes(kf)) keyframes.push(kf);
        stack.push('@keyframes');
      } else if (lower.startsWith('@font-face')) {
        fontFaceCount += 1;
        stack.push('@font-face');
        declStart = i + 1;
      } else if (
        lower.startsWith('@supports') || lower.startsWith('@layer') || lower.startsWith('@container')
      ) {
        stack.push('@group');
      } else if (lower.startsWith('@')) {
        stack.push('@other');
      } else {
        if (header) ruleCount += 1;
        stack.push('rule');
        declStart = i + 1;
      }
      i += 1;
      continue;
    }
    if (c === '}') {
      const top = stack.pop();
      if (top === 'rule' || top === '@font-face') {
        const decls = parseDecls(src.slice(declStart, i));
        for (const [prop, val] of decls) {
          if (top === '@font-face' && prop.toLowerCase() === 'font-family') {
            const fam = val.replace(/^['"]|['"]$/g, '');
            if (fam && !fonts.includes(fam)) fonts.push(fam);
          }
          if (prop.startsWith('--') && !customProps.has(prop)) {
            customProps.set(prop, clip(val, 60));
          }
          const direct = toHexColor(val);
          if (direct) {
            recordColor(direct, prop.startsWith('--') ? prop : '');
          } else {
            for (const hex of findColorsInValue(val)) {
              recordColor(hex, prop.startsWith('--') ? prop : '');
            }
          }
        }
      }
      buf = '';
      i += 1;
      continue;
    }
    buf += c;
    i += 1;
  }

  if (!ruleCount && !customProps.size && !media.length && !imports.length && !fontFaceCount) {
    return null;
  }

  /** @type {Fact[]} */
  const facts = [];
  if (ruleCount) facts.push(['Rules', count(ruleCount, 'rule')]);
  if (colorMap.size) facts.push(['Colors', count(colorMap.size, 'color')]);
  if (customProps.size) facts.push(['Custom properties', count(customProps.size, 'property', 'properties')]);
  if (media.length) facts.push(['Media queries', count(media.length, 'query', 'queries')]);
  if (imports.length) facts.push(['Imports', count(imports.length, 'import')]);
  if (fontFaceCount) facts.push(['Font faces', count(fontFaceCount, 'face')]);

  /** @type {Part[]} */
  const parts = [];
  if (colorMap.size) {
    /** @type {Swatch[]} */
    const palette = [...colorMap.entries()]
      .sort((a, b) => b[1].uses - a[1].uses)
      .map(([hex, info]) => [info.label || count(info.uses, 'use'), hex]);
    parts.push({ name: 'Colors', colors: palette });
  }
  if (customProps.size) {
    const rows = [...customProps.entries()].map(([k, v]) => [k, v]);
    parts.push({ name: 'Custom properties', table: { names: ['Property', 'Value'], rows } });
  }
  if (media.length) parts.push({ name: 'Media queries', list: media });
  if (fonts.length) parts.push({ name: 'Fonts', list: fonts });
  if (keyframes.length) parts.push({ name: 'Animations', list: keyframes });
  if (imports.length) parts.push({ name: 'Imports', list: imports });

  return { name, facts, parts };
}
