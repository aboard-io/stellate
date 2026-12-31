// STELLATE 88: S88SplFmt, how SPL is laid out: one way (docs/SPL.md). The spelling is tools/spl-one.mjs's, the mistakes S88Spl's.
// Deterministic, comment-preserving, string-safe, and idempotent: format(format(s)) === format(s).
// Formats indentation, pipe (`|`) spacing, operators, blocks, and continuation lines without touching
// string literals, f-strings, comments, or raw non-SPL block bodies (mangle, panel, rack, voice, clipmangle, game).
// Defines window.S88SplFmt.
(function () {
  'use strict';

  const RAW_BLOCKS = new Set(['mangle', 'clipmangle', 'panel', 'rack', 'voice', 'game']);
  const SPL_BLOCKS = new Set(['effect', 'dsp']);
  const OPEN_KW = new Set(['if', 'repeat', 'for', 'while', 'def', 'dsp', 'effect', 'oversample', 'test']);
  // what an effect says of itself, in words and numbers side by side (control TRIM "Trim" linear -12 0): no sums in them,
  // so a minus there is a number's own
  const FACE_LINES = new Set(['control', 'mark', 'scope', 'signal', 'meter', 'picture', 'handle', 'faceplate', 'about',
    'family', 'main', 'group', 'live', 'listen', 'preset', 'input', 'beside', 'switch']);
  const MID_KW = new Set(['else', 'elif']);
  const BIN_OPS = new Set(['+', '*', '/', '%', '==', '!=', '<', '<=', '>', '>=', '??', '|', '=>', '->']);
  const UNARY_PREV = new Set([',', ':', '=', '(', '[', '{', '?', '|', '..', '=>', '==', '!=', '<', '<=', '>', '>=', '+', '-', '*', '/', '%', '??', '...']);
  // the words of an EXPECT line that a value comes after (docs/SPL-TESTS.md)
  const EXPECT_KW = new Set(['expect', 'is', 'near', 'within', 'between', 'has', 'plays', 'every', 'fails',
    'changes']);
  const UNARY_PREV_KW = new Set(['return', 'say', 'fail', 'if', 'elif', 'while', 'in', 'and', 'or', 'not', 'let', 'for']);
  const RE_TOK = /==|!=|<=|>=|\?\?|\?\.|\.\.\.|\.\.|=>|->|(\d+(?:\.(?!\.)\d*)?|\.\d+)(?:e[+-]?\d+)?|[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*|\.[A-Za-z_][A-Za-z0-9_]*|[-+*/%<>()=,\[\]{}:?|]/iy;

  /** where the text that begins at i ends: past its closing quote. An f"{join(xs, ", ")}" has texts within its braces. @param {string} s @param {number} i */
  function textEnd(s, i) {
    const f = s[i] === 'f'; let depth = 0;
    for (let j = i + (f ? 2 : 1); j < s.length; ++j) {
      const c = s[j];
      if (c === '\\') ++j;
      else if (c === '"') { if (!depth) return j + 1; j = textEnd(s, j) - 1; }
      else if (f && c === '{') { if (!depth && s[j + 1] === '{') ++j; else ++depth; }
      else if (f && c === '}' && depth) --depth;
    }
    return s.length;
  }
  const isText = (/** @type {string} */ s, /** @type {number} */ i) => s[i] === '"' || s[i] === 'f' && s[i + 1] === '"' && !/\w/.test(s[i - 1] || '');

  /** Split a line into code and trailing `#` comment, respecting quoted strings. @param {string} line */
  function splitComment(line) {
    for (let i = 0; i < line.length; ++i) {
      if (isText(line, i)) i = textEnd(line, i) - 1;
      else if (line[i] === '#') return { code: line.slice(0, i), comment: line.slice(i).trimEnd() };
    }
    return { code: line, comment: '' };
  }

  /** Tokenize raw source text preserving exact spelling (for formatter round-trip fidelity). @param {string} code */
  function scan(code) {
    /** @type {{ kind: string, text: string, gap?: number }[]} */ const out = [];
    let i = 0, gap = 0;
    while (i < code.length) {
      const c = code[i];
      if (c === ' ' || c === '\t' || c === '\r') { ++i; ++gap; continue; }
      if (isText(code, i)) { const text = code.slice(i, textEnd(code, i)); out.push({ kind: 'str', text, gap }); gap = 0; i += text.length; continue; }
      RE_TOK.lastIndex = i;
      const m = RE_TOK.exec(code);
      if (!m) {
        // Unknown character (e.g. partial edit): preserve verbatim chunk up to whitespace
        let j = i + 1;
        while (j < code.length && code[j] !== ' ' && code[j] !== '\t') ++j;
        out.push({ kind: 'raw', text: code.slice(i, j) });
        i = j;
        continue;
      }
      const text = m[0];
      const kind = /^[0-9.]/.test(text) && text !== '.' && !text.startsWith('..') && !/^\.[A-Za-z_]/.test(text) ? 'num'
        : /^[A-Za-z_]/.test(text) ? 'id'
        : /^\.[A-Za-z_]/.test(text) ? 'dot'
        : 'op';
      out.push({ kind, text, gap }); gap = 0;
      i += text.length;
    }
    return out;
  }

  /** The brackets that a line opens and closes. OPEN has, for each still open, the line that opened it: a line within is one
   * step in for each such line, however many brackets it opened. Gives the steps of this line, and moves OPEN on.
   * @param {{ kind: string, text: string, gap?: number }[]} toks @param {number[]} open @param {number} line */
  function steps(toks, open, line) {
    let lead = true, at = -1; const shut = new Set(), now = () => new Set(open.filter(l => !shut.has(l))).size;
    for (const t of toks) {
      if (t.kind === 'op' && ')]}'.includes(t.text)) { const l = open.pop(); if (lead) shut.add(l); continue; }
      if (lead) { at = now(); lead = false; }
      if (t.kind === 'op' && '([{'.includes(t.text)) open.push(line);
    }
    return at < 0 ? now() : at;
  }

  /** Format one line of tokens according to canonical SPL v2 spacing rules.
   * @param {{ kind: string, text: string, gap?: number }[]} toks
   * @param {boolean} isCmdLine
   * @param {number} startParenDepth */
  function joinTokens(toks, isCmdLine, startParenDepth) {
    const t0 = toks[0];
    if (!t0) return '';
    let out = '', parenDepth = startParenDepth, ternDepth = 0;
    // (what a parameter is when it is left out: def f(a, b = 1); an argument by its name: f(1, b=2))
    const isDef = t0.text === 'def' || t0.text === 'dsp' || t0.text === 'export';
    // (HAS straight after EXPECT is the function, not the word)
    const afterExpectWord = (/** @type {number} */ idx) => {
      const p = toks[idx - 1];
      return t0.text === 'expect' && parenDepth === 0 && !!p && EXPECT_KW.has(p.text) && (idx === 1 || idx > 2);
    };
    const isUnary = (/** @type {number} */ idx) => {
      const prev = idx > 0 ? toks[idx - 1] : null;
      if (!prev || afterExpectWord(idx)) return true;
      if (prev.kind === 'op' && UNARY_PREV.has(prev.text)) return true;
      if (prev.kind === 'id' && UNARY_PREV_KW.has(prev.text)) return true;
      return false;
    };
    const isTightEq = (/** @type {number} */ idx) => {
      // `arg=val` on command lines (depth 0) or keyword call args (inside parentheses)
      if (parenDepth > 0) return !isDef;
      const p = idx > 0 ? toks[idx - 1] : null;
      if (isCmdLine && p && p.kind === 'id' && !p.text.includes('.')) return true;
      return false;
    };
    for (let i = 0; i < toks.length; ++i) {
      const t = toks[i], prev = i > 0 ? toks[i - 1] : null;
      if (!t) continue;
      // (what somebody lined up in columns after a map's names stays in columns)
      if (prev?.text === ':' && (t.gap || 0) > 1) out += ' '.repeat((t.gap || 0) - 1);
      if (t.kind === 'op' && t.text === '(') {
        if (prev && !(prev.text === '=' && isTightEq(i - 1)) && !(prev.kind === 'id' || prev.kind === 'dot' || (prev.kind === 'op' && ')]'.includes(prev.text)) || (prev.kind === 'op' && prev.text === '('))) {
          out += ' ';
        } else if (afterExpectWord(i)) {
          out += ' ';
        } else if (prev && prev.kind === 'id' && new Set(['if', 'elif', 'while', 'for', 'repeat', 'return', 'say', 'fail', 'and', 'or', 'not', 'in']).has(prev.text)) {
          out += ' ';
        }
        out += t.text;
        parenDepth++;
        continue;
      }
      if (t.kind === 'op' && t.text === ')') {
        parenDepth = Math.max(0, parenDepth - 1);
        out += t.text;
        continue;
      }
      if (t.kind === 'op' && t.text === '[') {
        if (prev && !(prev.text === '=' && isTightEq(i - 1)) && !(prev.kind === 'id' || prev.kind === 'dot' || (prev.kind === 'op' && ')]('.includes(prev.text)) || (prev.kind === 'op' && (prev.text === '[' || prev.text === '..' || prev.text === '...')))) {
          out += ' ';
        } else if (afterExpectWord(i)) {
          out += ' ';
        } else if (prev && prev.kind === 'id' && new Set(['if', 'elif', 'while', 'for', 'repeat', 'return', 'say', 'fail', 'and', 'or', 'not', 'in', 'let']).has(prev.text)) {
          out += ' ';
        }
        out += t.text;
        continue;
      }
      if (t.kind === 'op' && t.text === ']') {
        out += t.text;
        continue;
      }
      if (t.kind === 'op' && t.text === '{') {
        if (prev && !(prev.kind === 'op' && '([{'.includes(prev.text)) && !(prev.text === '=' && isTightEq(i - 1))) out += ' ';
        out += t.text;
        continue;
      }
      if (t.kind === 'op' && t.text === '}') {
        out += t.text;
        continue;
      }
      if (t.kind === 'dot') { out += t.text; continue; }
      if (t.kind === 'op' && (t.text === '?.' || t.text === '..' || t.text === ',')) {
        out += t.text;
        continue;
      }
      if (t.kind === 'op' && t.text === '...') {
        if (prev && !(prev.kind === 'op' && '([{'.includes(prev.text))) out += ' ';
        out += t.text;
        continue;
      }
      if (t.kind === 'op' && t.text === '?') {
        ternDepth++;
        out += (prev ? ' ' : '') + '?';
        continue;
      }
      if (t.kind === 'op' && t.text === ':') {
        if (ternDepth > 0) { ternDepth--; out += (prev ? ' ' : '') + ':'; }
        else out += ':';
        continue;
      }
      if (t.kind === 'op' && t.text === '=') {
        out += isTightEq(i) ? '=' : (prev ? ' ' : '') + '=';
        continue;
      }
      if (t.kind === 'op' && t.text === '-') {
        if (isUnary(i)) {
          if (prev && !(prev.kind === 'op' && '([{'.includes(prev.text)) && prev.text !== '..' && prev.text !== '...') {
            out += (prev.text === '=' && isTightEq(i - 1)) ? '' : ' ';
          }
          out += '-';
        } else {
          out += (prev ? ' ' : '') + '-';
        }
        continue;
      }
      if (t.kind === 'op' && BIN_OPS.has(t.text)) {
        out += (prev ? ' ' : '') + t.text;
        continue;
      }
      // Decide space before this token based on `prev`
      if (prev) {
        const noSpaceAfter = prev.kind === 'op' && (
          '([{.'.includes(prev.text) || prev.text === '?.' || prev.text === '..' || prev.text === '...'
          || (prev.text === '-' && isUnary(i - 1))
          || (prev.text === '=' && isTightEq(i - 1))
        );
        if (!noSpaceAfter || prev.text === '..' && t.text[0] === '.') out += ' '; // (0.. .5: three points would be a spread)
      }
      out += t.text;
    }
    return out;
  }

  /**
   * Format SPL source text deterministically.
   * @param {string} src
   * @param {{ indent?: number }} [opts]
   * @returns {string}
   */
  function format(src, opts = {}) {
    const unit = ' '.repeat(Math.max(1, opts.indent ?? 2));
    const input = String(src ?? '').replace(/\r\n?/g, '\n');
    const lines = input.split('\n');
    /** @type {string[]} */ const out = [];
    /** @type {{ kind: string, raw: boolean }[]} */ const blocks = [];
    /** @type {number[]} */ const open = [];
    let lastBlank = false;

    for (let idx = 0; idx < lines.length; ++idx) {
      const rawLine = lines[idx] ?? '';
      const { code, comment } = splitComment(rawLine);
      const trimmed = code.trim();
      if (!trimmed && !comment) {
        if (out.length && !lastBlank) { out.push(''); lastBlank = true; }
        continue;
      }
      lastBlank = false;
      const topBlock = blocks[blocks.length - 1];
      const inRaw = !!topBlock && topBlock.raw;
      const toks = trimmed ? scan(trimmed) : [];
      const t1 = toks[1];
      const first = toks[0]?.kind === 'id' ? toks[0].text : '';
      const second = t1?.kind === 'id' ? t1.text : '';
      const isEnd = first === 'end' && toks.length === 1;
      const isMid = !inRaw && MID_KW.has(first);

      // Compute dedent for `end`, `else`, `elif`, or leading closing brackets
      let blockLevel = blocks.length;
      if (isEnd || isMid) blockLevel = Math.max(0, blockLevel - 1);
      const bracketDepth = open.length, pad = unit.repeat(blockLevel + (inRaw ? 0 : steps(toks.length ? toks : [{ kind: 'raw', text: '' }], open, idx)));

      let formattedCode = '';
      const says = !inRaw && !(first === 'preset' && toks.some(t => t.text === '{')) && blocks.some(b => b.kind === 'effect') && FACE_LINES.has(first) && t1?.kind !== 'op';
      if (says) {
        formattedCode = toks.reduce((s, t, i) => s + (i && toks[i - 1]?.text !== '-' ? ' ' : '') + t.text, '');
      } else if (trimmed) {
        const hasTopPipe = (() => {
          let d = 0;
          for (const t of toks) if (t.kind === 'op') { if ('([{'.includes(t.text)) d++; else if (')]}'.includes(t.text)) d--; else if (t.text === '|' && d === 0) return true; }
          return false;
        })();
        // (EXPECT may have a command after it, laid out as a command is)
        const cmd = toks[0]?.text === 'expect' ? toks.slice(1) : toks;
        const isCmdLine = bracketDepth === 0 && !inRaw && cmd[0]?.kind === 'id' && cmd[0].text.includes('.') && !hasTopPipe
          && cmd[1]?.kind === 'id' && cmd[2]?.kind === 'op' && cmd[2].text === '=';
        formattedCode = isCmdLine && cmd !== toks ? 'expect ' + joinTokens(cmd, true, bracketDepth)
          : joinTokens(toks, isCmdLine, bracketDepth);
      }

      // (a block in a notation of its own keeps its own steps in)
      if (inRaw && !isEnd) { out.push(rawLine.trimEnd()); continue; }
      // (two spaces before a comment, or as many as line up those of the lines round it)
      if (formattedCode && comment) out.push(pad + formattedCode + ' '.repeat(Math.max(2, code.length - code.trimEnd().length)) + comment);
      else if (formattedCode) out.push(pad + formattedCode);
      else out.push(pad + comment);

      // Update block stack after formatting this line
      if (isEnd) {
        if (blocks.length) blocks.pop();
      } else if (RAW_BLOCKS.has(first) && t1 && (t1.kind === 'id' || t1.kind === 'str')) {
        blocks.push({ kind: first, raw: true });
      } else if (first === 'export' && (second === 'def' || second === 'dsp')) {
        blocks.push({ kind: second, raw: false });
      } else if (SPL_BLOCKS.has(first) && t1 && (t1.kind === 'id' || t1.kind === 'str')) {
        blocks.push({ kind: first, raw: false });
      } else if (OPEN_KW.has(first) && !['effect', 'dsp'].includes(first) && !(first === 'oversample' && t1?.kind !== 'num')) {
        blocks.push({ kind: first, raw: false });
      } else if (first === 'dsp' && t1?.kind === 'id' && toks[2]?.text === '(') {
        blocks.push({ kind: 'dsp', raw: false });
      }
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.length ? out.join('\n') + '\n' : '';
  }

  window.S88SplFmt = { format };
})();
