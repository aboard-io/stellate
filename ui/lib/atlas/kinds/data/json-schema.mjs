// Reads JSON Schema documents: draft, root type, required fields, properties, and definitions. MIT
import { clean, clip, compactTable, count, parseJson } from '../shared/util.mjs';

/** Shorten a JSON Schema $schema URI to its draft name.
 * @param {string} uri
 * @returns {string} */
function draftName(uri) {
  const m = /draft[-/](20\d{2}-\d{2}|0?\d)/i.exec(uri);
  if (m) return 'Draft ' + m[1];
  return clip(uri, 48);
}

/** Describe a JSON Schema node's type cleanly.
 * @param {any} node
 * @returns {string} */
function typeOf(node) {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.$ref === 'string') {
    const seg = node.$ref.split('/').pop();
    return seg || node.$ref;
  }
  if (Array.isArray(node.type)) return node.type.join(' or ');
  if (typeof node.type === 'string') {
    if (node.type === 'array' && node.items) {
      const inner = typeOf(node.items);
      return inner ? `${inner}[]` : 'array';
    }
    return node.type;
  }
  if (Array.isArray(node.enum)) return 'enum';
  if (node.const !== undefined) return 'const';
  if (Array.isArray(node.oneOf)) return node.oneOf.map(typeOf).filter(Boolean).join(' or ');
  if (Array.isArray(node.anyOf)) return node.anyOf.map(typeOf).filter(Boolean).join(' or ');
  if (Array.isArray(node.allOf)) return node.allOf.map(typeOf).filter(Boolean).join(' + ');
  return '';
}

/** Summarize key constraints and notes on a property schema.
 * @param {any} node
 * @returns {string} */
function detailsOf(node) {
  if (!node || typeof node !== 'object') return '';
  /** @type {string[]} */
  const bits = [];
  if (typeof node.format === 'string') bits.push(node.format);
  if (Array.isArray(node.enum) && node.enum.length) {
    const vals = node.enum.slice(0, 4).map(v => String(v)).join(', ');
    bits.push(node.enum.length > 4 ? `${vals}, +${node.enum.length - 4}` : vals);
  }
  if (typeof node.minimum === 'number' || typeof node.maximum === 'number') {
    const lo = node.minimum !== undefined ? String(node.minimum) : '';
    const hi = node.maximum !== undefined ? String(node.maximum) : '';
    if (lo && hi) bits.push(`${lo} to ${hi}`);
    else if (lo) bits.push(`min ${lo}`);
    else if (hi) bits.push(`max ${hi}`);
  }
  if (node.default !== undefined && typeof node.default !== 'object') {
    bits.push('default ' + String(node.default));
  }
  if (typeof node.description === 'string' && clean(node.description)) {
    bits.push(clip(node.description, 48));
  }
  return clip(bits.join('; '), 72);
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const s = parseJson(text);
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const schemaUri = typeof s.$schema === 'string' ? clean(s.$schema) : '';
  const hasKeywords = Boolean(s.properties || s.$defs || s.definitions || s.items || s.oneOf || s.anyOf);
  if (!schemaUri.toLowerCase().includes('json-schema') && !hasKeywords) return null;

  const title = typeof s.title === 'string' && clean(s.title) ? clean(s.title) : name;
  const about = typeof s.description === 'string' ? clean(s.description) : '';
  const required = new Set(Array.isArray(s.required) ? s.required.map(String) : []);
  const props = s.properties && typeof s.properties === 'object' && !Array.isArray(s.properties)
    ? Object.entries(s.properties) : [];
  const defsObj = s.$defs || s.definitions;
  const defs = defsObj && typeof defsObj === 'object' && !Array.isArray(defsObj)
    ? Object.entries(defsObj) : [];

  /** @type {Array<[string, string]>} */
  const facts = [];
  if (schemaUri) facts.push(['Draft', draftName(schemaUri)]);
  const rootType = typeOf(s);
  if (rootType) facts.push(['Root type', rootType]);
  if (props.length) facts.push(['Properties', count(props.length, 'property', 'properties')]);
  if (required.size) facts.push(['Required', count(required.size, 'field')]);
  if (defs.length) facts.push(['Definitions', count(defs.length, 'definition')]);
  if (typeof s.$id === 'string' && clean(s.$id)) facts.push(['ID', clip(s.$id, 56)]);

  /** @type {any[]} */
  const parts = [];
  if (props.length) {
    const rows = props.map(([k, v]) => [
      clean(k),
      typeOf(v),
      required.has(k) ? 'Yes' : '',
      detailsOf(v)
    ]);
    const tbl = compactTable(['Property', 'Type', 'Required', 'Details'], rows);
    if (tbl) parts.push({ name: 'Properties', table: tbl });
  }
  if (defs.length) {
    /** @type {Array<[number, string, string?]>} */
    const tree = [];
    for (const [defName, defVal] of defs) {
      const defType = typeOf(defVal);
      const subProps = defVal && defVal.properties && typeof defVal.properties === 'object'
        ? Object.entries(defVal.properties) : [];
      const note = subProps.length
        ? `${defType || 'object'}, ${count(subProps.length, 'field')}`
        : (defType || detailsOf(defVal));
      tree.push([0, clean(defName), note || undefined]);
      for (const [pk, pv] of subProps) {
        const pt = typeOf(pv);
        tree.push([1, clean(pk), pt || undefined]);
      }
    }
    if (tree.length) parts.push({ name: 'Definitions', tree });
  }

  if (!facts.length && !parts.length && !about) return null;
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
