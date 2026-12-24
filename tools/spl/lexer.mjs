// STELLATE 88 SPL Language Infrastructure: Span-preserving Lexer
// Produces tokens with exact line:col spans and extracts header metadata pragmas (# @title, # @icon, # @about, # @insert).
// Pure ESM, zero dependencies, shared by parser, static analyzer, schema extractor, and CLI verifier.

export const KEYWORDS = new Set([
  'let', 'repeat', 'as', 'end', 'if', 'else', 'say', 'fail', 'and', 'or', 'not',
  'true', 'false', 'song', 'for', 'in', 'while', 'break', 'continue',
  'def', 'return', 'use', 'none', 'here', 'export',
]);

export const BLOCK_KEYWORDS = new Set([
  'effect', 'mangle', 'clipmangle', 'voice', 'rack', 'panel',
]);

export const BUILTIN_FUNCS = new Set([
  'min', 'max', 'floor', 'round', 'abs', 'ceil', 'float32', 'sqrt', 'sin', 'cos',
  'tan', 'atan2', 'exp', 'log', 'pow', 'sign', 'clamp', 'log2',
  'knobvalue', 'len', 'str', 'num', 'upper', 'lower', 'trim', 'type', 'slice',
  'join', 'split', 'keys', 'has', 'index', 'push', 'pop', 'range', 'list',
  'sort', 'reverse', 'sum', 'seed', 'rand', 'randint', 'pick', 'copy', 'fill',
  'format', 'call',
]);

const THREE_CHAR_OPS = new Set(['...', '..=']);
const TWO_CHAR_OPS = new Set(['==', '!=', '<=', '>=', '..', '=>', '->', '??', '?.']);
const ONE_CHAR_OPS = new Set(['-', '+', '*', '/', '%', '<', '>', '(', ')', '=', ',', '[', ']', '{', '}', ':', '|', '?']);

/**
 * Lex SPL source into span-annotated tokens, metadata pragmas, and lexical diagnostics.
 * @param {string} source
 * @returns {{ tokens: Array<{type: string, value: any, raw: string, line: number, col: number, endCol: number, offset: number}>, meta: Record<string, string>, diagnostics: Array<{severity: string, code: string, message: string, line: number, col: number, endCol: number, hint?: string}>, lines: string[] }}
 */
export function lex(source) {
  const text = String(source || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = text.split('\n');
  const tokens = [];
  const meta = {};
  const diagnostics = [];
  let offset = 0;

  for (let li = 0; li < lines.length; ++li) {
    const lineNum = li + 1;
    const s = lines[li];
    let i = 0;

    while (i < s.length) {
      const ch = s[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }

      // Comment (and optional @pragma metadata)
      if (ch === '#') {
        const rest = s.slice(i + 1).trim();
        const pm = /^@([a-zA-Z][a-zA-Z0-9_-]*)\s+(.*)$/.exec(rest);
        if (pm && !tokens.some(t => t.line === lineNum)) {
          meta[pm[1]] = pm[2].trim();
        }
        break;
      }

      const startCol = i + 1;
      const tokOffset = offset + i;

      // String literal
      if (ch === '"') {
        let j = i + 1;
        let v = '';
        let closed = false;
        while (j < s.length) {
          if (s[j] === '"') { closed = true; j++; break; }
          if (s[j] === '\\' && j + 1 < s.length) {
            const e = s[j + 1];
            v += e === 'n' ? '\n' : e === 't' ? '\t' : e;
            j += 2;
          } else {
            v += s[j++];
          }
        }
        if (!closed) {
          diagnostics.push({
            severity: 'error',
            code: 'E_LEX_UNCLOSED_STRING',
            message: 'Unclosed string literal: add a closing " at the end of the text.',
            line: lineNum,
            col: startCol,
            endCol: s.length + 1,
            hint: 'Close the string with "',
          });
        }
        tokens.push({ type: 'str', value: v, raw: s.slice(i, j), line: lineNum, col: startCol, endCol: j + 1, offset: tokOffset });
        i = j;
        continue;
      }

      // Number literal: 4, 2.5, .5, 1e-3, 1e11
      if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < s.length && s[i + 1] >= '0' && s[i + 1] <= '9')) {
        const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
        if (m) {
          const raw = m[0];
          tokens.push({ type: 'num', value: Number(raw), raw, line: lineNum, col: startCol, endCol: startCol + raw.length, offset: tokOffset });
          i += raw.length;
          continue;
        }
      }

      // Identifier or dotted identifier (e.g. song.bpm, design.instrument, x.y)
      if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_') {
        const m = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*/.exec(s.slice(i));
        if (m) {
          const raw = m[0];
          const type = KEYWORDS.has(raw) ? 'kw' : 'id';
          tokens.push({ type, value: raw, raw, line: lineNum, col: startCol, endCol: startCol + raw.length, offset: tokOffset });
          i += raw.length;
          continue;
        }
      }

      // Member access after ] or ): .name
      if (ch === '.') {
        const m = /^\.([A-Za-z_][A-Za-z0-9_]*)/.exec(s.slice(i));
        if (m) {
          tokens.push({ type: 'dot', value: m[1], raw: m[0], line: lineNum, col: startCol, endCol: startCol + m[0].length, offset: tokOffset });
          i += m[0].length;
          continue;
        }
      }

      // Operators and punctuation
      const three = s.slice(i, i + 3);
      if (THREE_CHAR_OPS.has(three)) {
        tokens.push({ type: 'op', value: three, raw: three, line: lineNum, col: startCol, endCol: startCol + 3, offset: tokOffset });
        i += 3;
        continue;
      }
      const two = s.slice(i, i + 2);
      if (TWO_CHAR_OPS.has(two)) {
        tokens.push({ type: 'op', value: two, raw: two, line: lineNum, col: startCol, endCol: startCol + 2, offset: tokOffset });
        i += 2;
        continue;
      }
      if (ONE_CHAR_OPS.has(ch)) {
        tokens.push({ type: 'op', value: ch, raw: ch, line: lineNum, col: startCol, endCol: startCol + 1, offset: tokOffset });
        i += 1;
        continue;
      }

      diagnostics.push({
        severity: 'error',
        code: 'E_LEX_CHAR',
        message: `Unexpected character '${ch}'.`,
        line: lineNum,
        col: startCol,
        endCol: startCol + 1,
        hint: ch === "'" ? 'SPL uses double quotes "..." for strings.' : undefined,
      });
      i++;
    }

    tokens.push({ type: 'nl', value: '\n', raw: '\n', line: lineNum, col: s.length + 1, endCol: s.length + 1, offset: offset + s.length });
    offset += s.length + 1;
  }

  tokens.push({ type: 'eof', value: '', raw: '', line: lines.length, col: (lines[lines.length - 1]?.length || 0) + 1, endCol: (lines[lines.length - 1]?.length || 0) + 1, offset });
  return { tokens, meta, diagnostics, lines };
}
