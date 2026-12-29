// Reads JSON Schema documents: draft, root type, required fields, properties, and definitions. MIT
import { branch, clean, clip, compactTable, count, isList, isNames, namesIn, parseJson, under } from '../shared/util.mjs';

/** @import { Branch, Data, Fact, Fields, Match, Part, Read } from '../shared/util.mjs' */

/** Shorten a JSON Schema $schema URI to its draft name.
 * @param {string} uri
 * @returns {string} */
function draftName(uri) {
  const m = /** @type {Match<1> | null} */ (/draft[-/](20\d{2}-\d{2}|0?\d)/i.exec(uri));
  if (m) return 'Draft ' + m[1];
  return clip(uri, 48);
}

/** @typedef {Fields<'$ref' | 'type' | 'items' | 'enum' | 'const' | 'oneOf' | 'anyOf' | 'allOf' | 'format' | 'minimum' | 'maximum'
 *   | 'default' | 'description' | 'title' | 'required' | 'properties' | '$defs' | 'definitions' | '$schema' | '$id'>} Schema */

/** Describe a JSON Schema node's type cleanly.
 * @param {Data} got
 * @returns {string} */
function typeOf(got) {
  /** @type {Schema | null} */
  const node = namesIn(got);
  if (!node) return '';
  if (typeof node.$ref === 'string') {
    const seg = node.$ref.split('/').pop();
    return seg || node.$ref;
  }
  if (isList(node.type)) return node.type.join(' or ');
  if (typeof node.type === 'string') {
    if (node.type === 'array' && node.items) {
      const inner = typeOf(node.items);
      return inner ? `${inner}[]` : 'array';
    }
    return node.type;
  }
  if (isList(node.enum)) return 'enum';
  if (node.const !== undefined) return 'const';
  if (isList(node.oneOf)) return node.oneOf.map(typeOf).filter(Boolean).join(' or ');
  if (isList(node.anyOf)) return node.anyOf.map(typeOf).filter(Boolean).join(' or ');
  if (isList(node.allOf)) return node.allOf.map(typeOf).filter(Boolean).join(' + ');
  return '';
}

/** Summarize key constraints and notes on a property schema.
 * @param {Data} got
 * @returns {string} */
function detailsOf(got) {
  /** @type {Schema | null} */
  const node = namesIn(got);
  if (!node) return '';
  /** @type {string[]} */
  const bits = [];
  if (typeof node.format === 'string') bits.push(node.format);
  if (isList(node.enum) && node.enum.length) {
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

/** @type {Read} */
export function read({ text, name }) {
  const got = parseJson(text);
  if (!isNames(got)) return null;
  /** @type {Schema} */
  const s = got;
  const schemaUri = typeof s.$schema === 'string' ? clean(s.$schema) : '';
  const hasKeywords = Boolean(s.properties || s.$defs || s.definitions || s.items || s.oneOf || s.anyOf);
  if (!schemaUri.toLowerCase().includes('json-schema') && !hasKeywords) return null;

  const title = typeof s.title === 'string' && clean(s.title) ? clean(s.title) : name;
  const about = typeof s.description === 'string' ? clean(s.description) : '';
  const required = new Set(isList(s.required) ? s.required.map(String) : []);
  const props = isNames(s.properties)
    ? Object.entries(s.properties) : [];
  const defsObj = s.$defs || s.definitions;
  const defs = isNames(defsObj)
    ? Object.entries(defsObj) : [];

  /** @type {Fact[]} */
  const facts = [];
  if (schemaUri) facts.push(['Draft', draftName(schemaUri)]);
  const rootType = typeOf(s);
  if (rootType) facts.push(['Root type', rootType]);
  if (props.length) facts.push(['Properties', count(props.length, 'property', 'properties')]);
  if (required.size) facts.push(['Required', count(required.size, 'field')]);
  if (defs.length) facts.push(['Definitions', count(defs.length, 'definition')]);
  if (typeof s.$id === 'string' && clean(s.$id)) facts.push(['ID', clip(s.$id, 56)]);

  /** @type {Part[]} */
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
    /** @type {Branch[]} */
    const tree = [];
    for (const [defName, defVal] of defs) {
      const defType = typeOf(defVal);
      const subProps = Object.entries(namesIn(under(defVal, 'properties')) || {});
      const note = subProps.length
        ? `${defType || 'object'}, ${count(subProps.length, 'field')}`
        : (defType || detailsOf(defVal));
      tree.push(branch(0, clean(defName), note));
      for (const [pk, pv] of subProps) {
        const pt = typeOf(pv);
        tree.push(branch(1, clean(pk), pt));
      }
    }
    if (tree.length) parts.push({ name: 'Definitions', tree });
  }

  if (!facts.length && !parts.length && !about) return null;
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
