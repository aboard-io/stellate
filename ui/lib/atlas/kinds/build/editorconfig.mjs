// Reads .editorconfig files: root setting and per-pattern indentation, line ending, and charset rules. MIT
import { clean, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Part, Read, Words } from '../shared/util.mjs' */

/** @typedef {Words<'indent_style' | 'indent_size' | 'tab_width' | 'end_of_line' | 'charset' | 'trim_trailing_whitespace'
 *   | 'insert_final_newline' | 'max_line_length'>} Rules */

/** Format indentation style and size into everyday words.
 * @param {Rules} cfg
 * @returns {string} */
function indentSummary(cfg) {
  const style = cfg.indent_style || '';
  const size = cfg.indent_size || cfg.tab_width || '';
  if (style === 'space') return size ? `${size} spaces` : 'Spaces';
  if (style === 'tab') return size ? `Tabs (${size})` : 'Tabs';
  if (size) return `Size ${size}`;
  return '';
}

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  let isRoot = '';
  /** @type {Array<{ glob: string, cfg: Rules }>} */
  const sections = [];
  /** @type {{ glob: string, cfg: Rules } | null} */
  let cur = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']') && line.length > 2) {
      cur = { glob: clean(line.slice(1, -1)), cfg: {} };
      sections.push(cur);
      continue;
    }
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = clean(line.slice(0, eq)).toLowerCase();
    const val = clean(line.slice(eq + 1)).toLowerCase();
    if (!key || !val) continue;
    if (!cur && key === 'root') {
      isRoot = val === 'true' ? 'Yes' : val === 'false' ? 'No' : val;
    } else if (cur) {
      cur.cfg[key] = val;
    }
  }

  const nonEmpty = sections.filter(s => Object.keys(s.cfg).length > 0);
  if (!isRoot && !nonEmpty.length) return null;

  const star = nonEmpty.find(s => s.glob === '*');
  /** @type {Fact[]} */
  const facts = [];
  if (isRoot) facts.push(['Root', isRoot]);
  if (nonEmpty.length) facts.push(['Sections', count(nonEmpty.length, 'section')]);
  if (star) {
    const ind = indentSummary(star.cfg);
    if (ind) facts.push(['Default indent', ind]);
    if (star.cfg.end_of_line) facts.push(['Line end', star.cfg.end_of_line.toUpperCase()]);
    if (star.cfg.charset) facts.push(['Charset', star.cfg.charset.toUpperCase()]);
  }

  const rows = nonEmpty.map(s => [
    s.glob,
    indentSummary(s.cfg),
    s.cfg.end_of_line ? s.cfg.end_of_line.toUpperCase() : '',
    s.cfg.charset ? s.cfg.charset.toUpperCase() : '',
    s.cfg.trim_trailing_whitespace === 'true' ? 'Trim'
      : s.cfg.trim_trailing_whitespace === 'false' ? 'Keep' : '',
    s.cfg.insert_final_newline === 'true' ? 'Yes'
      : s.cfg.insert_final_newline === 'false' ? 'No' : '',
    s.cfg.max_line_length && s.cfg.max_line_length !== 'off' ? s.cfg.max_line_length : ''
  ]);

  /** @type {Part[]} */
  const parts = [];
  const tbl = compactTable(
    ['Files', 'Indent', 'Line end', 'Charset', 'Trailing space', 'Final newline', 'Max line'],
    rows,
    [false, false, false, false, false, false, true]
  );
  if (tbl) parts.push({ name: 'Rules', table: tbl });

  return { name: name === '.editorconfig' ? 'EditorConfig' : name, facts, parts };
}
