// Reads SQL scripts: tables with columns and constraints, views, indexes, and statements. MIT
import { branch, clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Branch, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Remove SQL -- line comments and /* block comments outside quoted strings.
 * @param {string} sql
 * @returns {string} */
function stripSqlComments(sql) {
  let out = '';
  let i = 0;
  let quote = '';
  const len = sql.length;
  while (i < len) {
    const c = sql[i];
    if (quote) {
      out += c;
      if (c === quote && sql[i + 1] === quote) {
        out += sql[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = '';
      i += 1;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      out += c;
      i += 1;
      continue;
    }
    if (c === '-' && sql[i + 1] === '-') {
      i += 2;
      while (i < len && sql[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && sql[i + 1] === '*') {
      i += 2;
      while (i + 1 < len && !(sql[i] === '*' && sql[i + 1] === '/')) i += 1;
      i = i + 1 < len ? i + 2 : len;
      out += ' ';
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** Split SQL into top-level statements by semicolons outside quotes and parentheses.
 * @param {string} sql
 * @returns {string[]} */
function splitStatements(sql) {
  /** @type {string[]} */
  const out = [];
  let start = 0;
  let quote = '';
  let depth = 0;
  for (let i = 0; i <= sql.length; i += 1) {
    const c = sql[i] || ';';
    if (quote) {
      if (c === quote && sql[i + 1] === quote) {
        i += 1;
      } else if (c === quote) {
        quote = '';
      }
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')' && depth > 0) depth -= 1;
    else if (c === ';' && depth === 0) {
      const stmt = clean(sql.slice(start, i));
      if (stmt) out.push(stmt);
      start = i + 1;
    }
  }
  return out;
}

/** Split comma-separated items inside CREATE TABLE (...) respecting nested parentheses.
 * @param {string} body
 * @returns {string[]} */
function splitTopCommas(body) {
  /** @type {string[]} */
  const out = [];
  let start = 0;
  let quote = '';
  let depth = 0;
  for (let i = 0; i <= body.length; i += 1) {
    const c = body[i] || ',';
    if (quote) {
      if (c === quote && body[i + 1] === quote) i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')' && depth > 0) depth -= 1;
    else if (c === ',' && depth === 0) {
      const seg = clean(body.slice(start, i));
      if (seg) out.push(seg);
      start = i + 1;
    }
  }
  return out;
}

/** Strip identifier quotes (", `, []) around a SQL name.
 * @param {string} id
 * @returns {string} */
function unquoteId(id) {
  return id.replace(/["`[\]]/g, '').trim();
}

/** Extract the parenthesized body of a CREATE TABLE statement.
 * @param {string} stmt
 * @returns {string} */
function extractParenBody(stmt) {
  const open = stmt.indexOf('(');
  if (open < 0) return '';
  let depth = 0;
  let quote = '';
  for (let i = open; i < stmt.length; i += 1) {
    const c = stmt[i];
    if (quote) {
      if (c === quote && stmt[i + 1] === quote) i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return stmt.slice(open + 1, i);
    }
  }
  return '';
}

/** Parse one column definition inside CREATE TABLE.
 * @param {string} item
 * @returns {{ name: string, note: string, ref?: string } | null} */
function parseColumn(item) {
  if (/^(?:PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\b/i.test(item)) {
    return null;
  }
  const colPat = '^([`"\\[]?[A-Za-z_][A-Za-z0-9_$]*[`"\\]]?)\\s+'
    + '([A-Za-z][A-Za-z0-9_\\s]*?(?:\\([^)]+\\))?)(?:\\s+(.*))?$';
  const m = /** @type {Match<1 | 2> | null} */ (new RegExp(colPat, 'i').exec(item));
  if (!m) return null;
  const colName = unquoteId(m[1]);
  const rawType = clean(m[2]);
  const rest = m[3] || '';
  const stopRx = /\s+(?:NOT|NULL|PRIMARY|UNIQUE|DEFAULT|REFERENCES|CHECK|GENERATED|AUTO)/i;
  const [typeWord = ''] = rawType.split(stopRx);
  /** @type {string[]} */
  const tags = [clean(typeWord)];
  if (/\bPRIMARY\s+KEY\b/i.test(item)) tags.push('primary key');
  if (/\bNOT\s+NULL\b/i.test(item)) tags.push('not null');
  if (/\bUNIQUE\b/i.test(item)) tags.push('unique');
  const refMatch = /** @type {Match<1> | null} */ (/\bREFERENCES\s+([`"\[]?[A-Za-z0-9_$.]+[`"\]]?)/i.exec(rest));
  let ref = '';
  if (refMatch) {
    ref = unquoteId(refMatch[1]);
    tags.push('-> ' + ref);
  }
  return { name: colName, note: tags.filter(Boolean).join(', '), ...(ref ? { ref } : {}) };
}

/** @type {Read} */
export function read({ text, name }) {
  const stmts = splitStatements(stripSqlComments(text));
  if (!stmts.length) return null;

  /** @type {Array<{ name: string, cols: Array<{ name: string, note: string }> }>} */
  const tables = [];
  /** @type {string[]} */
  const views = [];
  /** @type {Array<[string, string, string, string]>} */
  const indexes = [];
  /** @type {Array<[string, string]>} */
  const relations = [];
  /** @type {Map<string, number>} */
  const dml = new Map();

  const idPat = '([`"\\[]?[A-Za-z0-9_$.]+[`"\\]]?)';
  const tblRx = new RegExp(
    `^CREATE\\s+(?:TEMP(?:ORARY)?\\s+|UNLOGGED\\s+)?TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${idPat}`,
    'i'
  );
  const viewRx = new RegExp(
    `^CREATE\\s+(?:OR\\s+REPLACE\\s+)?(?:MATERIALIZED\\s+)?VIEW\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${idPat}`,
    'i'
  );
  const idxRx = new RegExp(
    `^CREATE\\s+(UNIQUE\\s+)?INDEX\\s+(?:CONCURRENTLY\\s+)?(?:IF\\s+NOT\\s+EXISTS\\s+)?${idPat}`
      + `\\s+ON\\s+${idPat}\\s*(?:USING\\s+\\w+\\s*)?\\(([^)]+)\\)`,
    'i'
  );

  for (const stmt of stmts) {
    const tblMatch = /** @type {Match<1> | null} */ (tblRx.exec(stmt));
    if (tblMatch) {
      const tblName = unquoteId(tblMatch[1]);
      const body = extractParenBody(stmt);
      /** @type {Array<{ name: string, note: string }>} */
      const cols = [];
      /** @type {Set<string>} */
      const pkCols = new Set();
      const items = body ? splitTopCommas(body) : [];
      for (const item of items) {
        const pk = /** @type {Match<1> | null} */ (/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i.exec(item));
        if (pk) {
          for (const c of pk[1].split(',')) pkCols.add(unquoteId(c));
          continue;
        }
        const fk = /** @type {Match<1 | 2> | null} */ (/\bFOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"\[]?[A-Za-z0-9_$.]+[`"\]]?)/i.exec(item));
        if (fk) {
          relations.push([`${tblName}.${unquoteId(fk[1])}`, unquoteId(fk[2])]);
          continue;
        }
        const col = parseColumn(item);
        if (col) {
          if (col.ref) relations.push([`${tblName}.${col.name}`, col.ref]);
          cols.push({ name: col.name, note: col.note });
        }
      }
      for (const col of cols) {
        if (pkCols.has(col.name) && !col.note.includes('primary key')) {
          col.note = col.note ? col.note + ', primary key' : 'primary key';
        }
      }
      tables.push({ name: tblName, cols });
      continue;
    }
    const viewMatch = /** @type {Match<1> | null} */ (viewRx.exec(stmt));
    if (viewMatch) {
      views.push(unquoteId(viewMatch[1]));
      continue;
    }
    const idxMatch = /** @type {Match<2 | 3 | 4> | null} */ (idxRx.exec(stmt));
    if (idxMatch) {
      indexes.push([
        unquoteId(idxMatch[2]),
        unquoteId(idxMatch[3]),
        clip(clean(idxMatch[4]), 40),
        idxMatch[1] ? 'Yes' : ''
      ]);
      continue;
    }
    const opMatch = /** @type {Match<1> | null} */ (/^(SELECT|INSERT|UPDATE|DELETE|ALTER|DROP)\b/i.exec(stmt));
    if (opMatch) {
      const op = opMatch[1].toUpperCase();
      dml.set(op, (dml.get(op) || 0) + 1);
    }
  }

  if (!tables.length && !views.length && !indexes.length && !dml.size) return null;

  /** @type {Fact[]} */
  const facts = [];
  if (tables.length) facts.push(['Tables', count(tables.length, 'table')]);
  const totalCols = tables.reduce((a, t) => a + t.cols.length, 0);
  if (totalCols) facts.push(['Columns', count(totalCols, 'column')]);
  if (views.length) facts.push(['Views', count(views.length, 'view')]);
  if (indexes.length) facts.push(['Indexes', count(indexes.length, 'index', 'indexes')]);
  if (dml.size) {
    const summary = [...dml.entries()].map(([k, n]) => `${n} ${k.toLowerCase()}`).join(', ');
    facts.push(['Queries', summary]);
  }

  /** @type {Part[]} */
  const parts = [];
  if (tables.length) {
    /** @type {Branch[]} */
    const tree = [];
    for (const t of tables) {
      tree.push(branch(0, t.name, t.cols.length ? count(t.cols.length, 'column') : ''));
      for (const c of t.cols) {
        tree.push(branch(1, c.name, clip(c.note, 64)));
      }
    }
    parts.push({ name: 'Tables', tree });
  }
  if (views.length) parts.push({ name: 'Views', list: views });
  if (indexes.length) {
    const tbl = compactTable(['Index', 'Table', 'Columns', 'Unique'], indexes);
    if (tbl) parts.push({ name: 'Indexes', table: tbl });
  }
  if (relations.length) {
    parts.push({ name: 'Foreign keys', table: { names: ['Column', 'References'], rows: relations } });
  }

  return { name, facts, parts };
}
