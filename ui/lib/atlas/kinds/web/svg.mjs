// Reads SVG graphics: dimensions, viewBox, color palette, shape counts, layers, and text. MIT
import { findColorsInValue, toHexColor } from '../shared/colors.mjs';
import { clamp01, clean, clip, count } from '../shared/util.mjs';

const SHAPES = ['path', 'circle', 'rect', 'polygon', 'line', 'ellipse', 'polyline', 'text', 'image'];
/** @type {Record<string, string>} */
const SHAPE_LABEL = {
  path: 'Paths', circle: 'Circles', rect: 'Rectangles', polygon: 'Polygons',
  line: 'Lines', ellipse: 'Ellipses', polyline: 'Polylines', text: 'Text', image: 'Images'
};

/** Parse XML attributes inside a tag cleanly.
 * @param {string} raw
 * @returns {Record<string, string>} */
function parseAttrs(raw) {
  /** @type {Record<string, string>} */
  const attrs = {};
  let i = 0;
  const len = raw.length;
  while (i < len) {
    while (i < len && /\s/.test(raw[i])) i += 1;
    if (i >= len || raw[i] === '/') break;
    const start = i;
    while (i < len && !/[\s=/>]/.test(raw[i])) i += 1;
    const key = raw.slice(start, i).toLowerCase();
    if (!key) {
      i += 1;
      continue;
    }
    while (i < len && /\s/.test(raw[i])) i += 1;
    if (raw[i] !== '=') {
      attrs[key] = '';
      continue;
    }
    i += 1;
    while (i < len && /\s/.test(raw[i])) i += 1;
    if (raw[i] === '"' || raw[i] === "'") {
      const q = raw[i];
      i += 1;
      const vStart = i;
      while (i < len && raw[i] !== q) i += 1;
      attrs[key] = raw.slice(vStart, i);
      if (raw[i] === q) i += 1;
    } else {
      const vStart = i;
      while (i < len && !/[\s/>]/.test(raw[i])) i += 1;
      attrs[key] = raw.slice(vStart, i);
    }
  }
  return attrs;
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const svgAt = text.search(/<svg\b/i);
  if (svgAt < 0) return null;

  let title = '';
  let about = '';
  let width = '';
  let height = '';
  let viewBox = '';
  let gradients = 0;
  /** @type {Map<string, number>} */
  const counts = new Map();
  /** @type {Map<string, { role: string, uses: number }>} */
  const colors = new Map();
  /** @type {Array<[number, string, string?]>} */
  const layers = [];
  /** @type {string[]} */
  const texts = [];

  /** @param {string} val @param {string} role */
  const addColor = (val, role) => {
    const low = val.trim().toLowerCase();
    if (!low || low === 'none' || low === 'transparent' || low === 'currentcolor' || low.startsWith('url(')) {
      return;
    }
    const hex = toHexColor(low);
    const found = hex ? [hex] : findColorsInValue(val);
    for (const h of found) {
      const cur = colors.get(h);
      if (cur) cur.uses += 1;
      else colors.set(h, { role, uses: 1 });
    }
  };

  let i = svgAt;
  const len = text.length;
  let groupDepth = 0;
  /** @type {boolean[]} */
  const namedStack = [];

  while (i < len) {
    const lt = text.indexOf('<', i);
    if (lt < 0) break;
    if (text.startsWith('<!--', lt)) {
      const end = text.indexOf('-->', lt + 4);
      i = end < 0 ? len : end + 3;
      continue;
    }
    if (text[lt + 1] === '/') {
      const gt = text.indexOf('>', lt + 2);
      const closeName = gt < 0 ? '' : text.slice(lt + 2, gt).trim().toLowerCase();
      if ((closeName === 'g' || closeName === 'symbol') && namedStack.length) {
        if (namedStack.pop()) groupDepth = Math.max(0, groupDepth - 1);
      }
      i = gt < 0 ? len : gt + 1;
      continue;
    }
    if (text[lt + 1] === '!' || text[lt + 1] === '?') {
      const gt = text.indexOf('>', lt + 2);
      i = gt < 0 ? len : gt + 1;
      continue;
    }
    let j = lt + 1;
    while (j < len && /[A-Za-z0-9:_-]/.test(text[j])) j += 1;
    const tag = text.slice(lt + 1, j).toLowerCase();
    if (!tag) {
      i = lt + 1;
      continue;
    }
    let k = j;
    let quote = '';
    while (k < len) {
      const c = text[k];
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '>') {
        break;
      }
      k += 1;
    }
    if (k >= len) break;
    const rawAttrs = text.slice(j, k);
    const selfClose = rawAttrs.trimEnd().endsWith('/');
    const attrs = parseAttrs(rawAttrs);
    const afterOpen = k + 1;

    if (tag === 'svg' && !width && !viewBox) {
      width = clean(attrs.width || '');
      height = clean(attrs.height || '');
      viewBox = clean(attrs.viewbox || '');
    }
    if (tag === 'title' && !title) {
      const close = text.toLowerCase().indexOf('</title', afterOpen);
      if (close > afterOpen && close - afterOpen < 500) {
        title = clean(text.slice(afterOpen, close).replace(/<[^>]*>/g, ''));
      }
    }
    if (tag === 'desc' && !about) {
      const close = text.toLowerCase().indexOf('</desc', afterOpen);
      if (close > afterOpen && close - afterOpen < 1000) {
        about = clean(text.slice(afterOpen, close).replace(/<[^>]*>/g, ''));
      }
    }
    if (tag === 'text') {
      const close = text.toLowerCase().indexOf('</text', afterOpen);
      if (close > afterOpen && close - afterOpen < 1000) {
        const inner = clean(text.slice(afterOpen, close).replace(/<[^>]*>/g, ' '));
        if (inner) texts.push(clip(inner, 80));
      }
    }
    if (SHAPES.includes(tag)) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
    if (tag === 'lineargradient' || tag === 'radialgradient') gradients += 1;
    if (tag === 'g' || tag === 'symbol') {
      const label = clean(attrs.id || attrs['inkscape:label'] || '');
      if (label) {
        layers.push([groupDepth, label, tag === 'symbol' ? 'symbol' : undefined]);
      }
      if (!selfClose) {
        namedStack.push(Boolean(label));
        if (label) groupDepth += 1;
      }
    }
    if (attrs.fill) addColor(attrs.fill, 'Fill');
    if (attrs.stroke) addColor(attrs.stroke, 'Stroke');
    if (attrs['stop-color']) addColor(attrs['stop-color'], 'Gradient');
    if (attrs.style) {
      for (const hex of findColorsInValue(attrs.style)) addColor(hex, 'Style');
    }
    i = afterOpen;
  }

  const totalShapes = [...counts.values()].reduce((a, b) => a + b, 0);
  if (!width && !height && !viewBox && !totalShapes && !colors.size) return null;

  /** @type {Array<[string, string]>} */
  const facts = [];
  if (width && height) {
    facts.push(['Size', `${width} x ${height}`]);
  } else if (viewBox) {
    const vb = viewBox.split(/[\s,]+/);
    if (vb.length === 4) facts.push(['Size', `${vb[2]} x ${vb[3]}`]);
  }
  const simpleVb = width && height && viewBox === `0 0 ${width} ${height}`;
  if (viewBox && !simpleVb && (width || height)) facts.push(['View box', viewBox]);
  if (totalShapes) facts.push(['Elements', count(totalShapes, 'element')]);
  if (colors.size) facts.push(['Colors', count(colors.size, 'color')]);
  if (gradients) facts.push(['Gradients', count(gradients, 'gradient')]);
  if (layers.length) facts.push(['Groups', count(layers.length, 'group')]);

  /** @type {any[]} */
  const parts = [];
  if (colors.size) {
    /** @type {Array<[string, string]>} */
    const palette = [...colors.entries()]
      .sort((a, b) => b[1].uses - a[1].uses)
      .map(([hex, info]) => [`${info.role} (${info.uses})`, hex]);
    parts.push({ name: 'Colors', colors: palette });
  }
  if (totalShapes) {
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted[0][1];
    /** @type {Array<[string, number, string]>} */
    const bars = sorted.map(([k, n]) => [SHAPE_LABEL[k] || k, clamp01(n / top), String(n)]);
    parts.push({ name: 'Made of', bars });
  }
  if (layers.length) {
    /** @type {Array<[number, string, string?]>} */
    const tree = layers.map(([d, label, note]) => (note ? [d, label, note] : [d, label]));
    parts.push({ name: 'Layers', tree });
  }
  if (texts.length) parts.push({ name: 'Text', list: texts });

  return { name: title || name, ...(about ? { about } : {}), facts, parts };
}
