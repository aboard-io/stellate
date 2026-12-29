// STELLATE 88 SPL Language Infrastructure: Recursive-Descent AST Parser
// Parses full SPL programs and domain blocks (effect, mangle, clipmangle, voice, rack) into a lossless AST
// with exact source spans and structured error recovery.

import { lex, KEYWORDS, BLOCK_KEYWORDS, BUILTIN_FUNCS } from './lexer.mjs';

const EFFECT_DECL_KWS = new Set([
  'about', 'knob', 'state', 'line', 'faceplate', 'meter', 'automation',
  'signal', 'scope', 'control', 'switch', 'mark', 'picture', 'handle',
  'lookahead', 'cube', 'group', 'beside', 'native', 'family', 'main',
  'live', 'listen', 'preset', 'input', 'row',
]);

/**
 * Group token stream into logical statements respecting open brackets (), [], {} across newlines.
 * @param {ReturnType<typeof lex>['tokens']} tokens
 * @param {Array<any>} diagnostics
 */
function groupLogicalLines(tokens, diagnostics) {
  const groups = [];
  let cur = [];
  const stack = [];

  for (const tok of tokens) {
    if (tok.type === 'eof') break;
    if (tok.type === 'nl') {
      // (a test's first line goes on after a comma: for a in ..., / b in ...)
      const goesOn = cur[0]?.value === 'test' && cur[1]?.type === 'str' && cur.at(-1)?.value === ',';
      if (stack.length === 0 && cur.length > 0 && !goesOn) {
        groups.push(cur);
        cur = [];
      }
      continue;
    }
    if (tok.type === 'op') {
      const openIdx = '([{'.indexOf(tok.value);
      if (openIdx >= 0) {
        stack.push({ open: tok.value, close: ')]}'[openIdx], line: tok.line, col: tok.col });
      } else if (')]}'.includes(tok.value)) {
        const last = stack.pop();
        if (!last) {
          diagnostics.push({
            severity: 'error',
            code: 'E_SYN_BRACKET',
            message: `Remove the extra '${tok.value}'.`,
            line: tok.line,
            col: tok.col,
            endCol: tok.endCol,
          });
        } else if (last.close !== tok.value) {
          diagnostics.push({
            severity: 'error',
            code: 'E_SYN_BRACKET',
            message: `Use '${last.close}' instead of '${tok.value}' to close '${last.open}' opened on line ${last.line}.`,
            line: tok.line,
            col: tok.col,
            endCol: tok.endCol,
          });
        }
      }
    }
    cur.push(tok);
  }
  if (cur.length > 0) groups.push(cur);
  for (const unclosed of stack) {
    diagnostics.push({
      severity: 'error',
      code: 'E_SYN_UNCLOSED_BRACKET',
      message: `Unclosed '${unclosed.open}' opened on line ${unclosed.line}.`,
      line: unclosed.line,
      col: unclosed.col,
      endCol: unclosed.col + 1,
      hint: `Add matching '${unclosed.close}'.`,
    });
  }
  return groups;
}

/**
 * Parse an expression from a slice of tokens.
 * @param {Array<any>} toks
 * @param {number} start
 * @param {Array<any>} diagnostics
 */
function parseExpr(toks, start, diagnostics) {
  let i = start;
  const peek = () => toks[i] || null;
  const next = () => toks[i++];
  const spanOf = (a, b) => ({
    line: a ? a.line : (toks[0]?.line || 1),
    col: a ? a.col : 1,
    endLine: b ? b.line : (a ? a.line : 1),
    endCol: b ? b.endCol : (a ? a.endCol : 1),
  });

  function parsePipe() {
    let left = parseOr();
    while (peek()?.type === 'op' && peek().value === '|') {
      const op = next();
      const right = parseOr();
      left = { kind: 'BinaryExpr', op: op.value, left, right, span: spanOf(left.span, right.span) };
    }
    return left;
  }

  function parseOr() {
    let left = parseAnd();
    while (peek()?.type === 'kw' && peek().value === 'or') {
      const op = next();
      const right = parseAnd();
      left = { kind: 'BinaryExpr', op: op.value, left, right, span: spanOf(left.span, right.span) };
    }
    return left;
  }

  function parseAnd() {
    let left = parseNot();
    while (peek()?.type === 'kw' && peek().value === 'and') {
      const op = next();
      const right = parseNot();
      left = { kind: 'BinaryExpr', op: op.value, left, right, span: spanOf(left.span, right.span) };
    }
    return left;
  }

  function parseNot() {
    if (peek()?.type === 'kw' && peek().value === 'not') {
      const op = next();
      const arg = parseNot();
      return { kind: 'UnaryExpr', op: 'not', arg, span: spanOf(op, arg.span) };
    }
    return parseCmp();
  }

  function parseCmp() {
    let left = parseAdd();
    while (peek()?.type === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(peek().value)) {
      const op = next();
      const right = parseAdd();
      left = { kind: 'BinaryExpr', op: op.value, left, right, span: spanOf(left.span, right.span) };
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next();
      const right = parseMul();
      left = { kind: 'BinaryExpr', op: op.value, left, right, span: spanOf(left.span, right.span) };
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = next();
      const right = parseUnary();
      left = { kind: 'BinaryExpr', op: op.value, left, right, span: spanOf(left.span, right.span) };
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.type === 'op' && (peek().value === '-' || peek().value === '+')) {
      const op = next();
      const arg = parseUnary();
      return { kind: 'UnaryExpr', op: op.value, arg, span: spanOf(op, arg.span) };
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let expr = parsePrimary();
    while (peek()) {
      if (peek().type === 'op' && peek().value === '(') {
        next();
        const args = [];
        while (peek() && !(peek().type === 'op' && peek().value === ')')) {
          args.push(parseOr());
          if (peek()?.type === 'op' && peek().value === ',') next();
          else break;
        }
        const close = peek()?.type === 'op' && peek().value === ')' ? next() : peek();
        expr = { kind: 'CallExpr', callee: expr, args, span: spanOf(expr.span, close) };
      } else if (peek().type === 'op' && peek().value === '[') {
        next();
        const index = parseOr();
        const close = peek()?.type === 'op' && peek().value === ']' ? next() : peek();
        expr = { kind: 'IndexExpr', object: expr, index, span: spanOf(expr.span, close) };
      } else if (peek().type === 'dot') {
        const d = next();
        expr = { kind: 'MemberExpr', object: expr, property: d.value, span: spanOf(expr.span, d) };
      } else {
        break;
      }
    }
    return expr;
  }

  function parsePrimary() {
    const t = peek();
    if (!t) {
      const fallback = toks[toks.length - 1];
      diagnostics.push({
        severity: 'error',
        code: 'E_SYN_EXPR',
        message: 'Expected an expression.',
        line: fallback?.line || 1,
        col: fallback?.endCol || 1,
        endCol: (fallback?.endCol || 1) + 1,
      });
      return { kind: 'ErrorExpr', span: spanOf(fallback, fallback) };
    }
    if (t.type === 'num') { next(); return { kind: 'NumberLit', value: t.value, span: spanOf(t, t) }; }
    if (t.type === 'str') { next(); return { kind: 'StringLit', value: t.value, span: spanOf(t, t) }; }
    if (t.type === 'kw' && (t.value === 'true' || t.value === 'false')) {
      next();
      return { kind: 'BoolLit', value: t.value === 'true', span: spanOf(t, t) };
    }
    if (t.type === 'kw' && t.value === 'none') { next(); return { kind: 'NoneLit', span: spanOf(t, t) }; }
    if (t.type === 'kw' && (t.value === 'song' || t.value === 'here')) {
      next();
      return { kind: 'Ident', name: t.value, span: spanOf(t, t) };
    }
    if (t.type === 'id') {
      next();
      const parts = t.value.split('.');
      let node = { kind: 'Ident', name: parts[0], fullName: t.value, span: spanOf(t, t) };
      for (let p = 1; p < parts.length; ++p) {
        node = { kind: 'MemberExpr', object: node, property: parts[p], span: spanOf(t, t) };
      }
      return node;
    }
    if (t.type === 'op' && t.value === '(') {
      next();
      const inner = parseOr();
      if (peek()?.type === 'op' && peek().value === ')') next();
      return inner;
    }
    if (t.type === 'op' && t.value === '[') {
      const open = next();
      const items = [];
      while (peek() && !(peek().type === 'op' && peek().value === ']')) {
        items.push(parseOr());
        if (peek()?.type === 'op' && peek().value === ',') next();
        else break;
      }
      const close = peek()?.type === 'op' && peek().value === ']' ? next() : peek();
      return { kind: 'ListExpr', items, span: spanOf(open, close || open) };
    }
    if (t.type === 'op' && t.value === '{') {
      const open = next();
      const entries = [];
      while (peek() && !(peek().type === 'op' && peek().value === '}')) {
        const kt = next();
        const key = kt ? String(kt.value) : '';
        if (peek()?.type === 'op' && peek().value === ':') next();
        else {
          diagnostics.push({
            severity: 'error',
            code: 'E_SYN_MAP',
            message: `Expected ':' after map key '${key}'.`,
            line: kt?.line || open.line,
            col: kt?.endCol || open.col,
            endCol: (kt?.endCol || open.col) + 1,
          });
        }
        const value = parseOr();
        entries.push({ key, value, span: spanOf(kt, value.span) });
        if (peek()?.type === 'op' && peek().value === ',') next();
        else break;
      }
      const close = peek()?.type === 'op' && peek().value === '}' ? next() : peek();
      return { kind: 'MapExpr', entries, span: spanOf(open, close || open) };
    }
    next();
    diagnostics.push({
      severity: 'error',
      code: 'E_SYN_UNEXPECTED',
      message: `Unexpected token '${t.raw}' in expression.`,
      line: t.line,
      col: t.col,
      endCol: t.endCol,
    });
    return { kind: 'ErrorExpr', span: spanOf(t, t) };
  }

  const expr = parsePipe();
  return { expr, nextIndex: i };
}

function checkReservedName(tok, diagnostics, inEffect = false) {
  if (!tok) return;
  if (KEYWORDS.has(tok.value)) {
    diagnostics.push({
      severity: 'error',
      code: 'E_SYN_RESERVED',
      message: `'${tok.value}' is a reserved SPL keyword; pick another name.`,
      line: tok.line,
      col: tok.col,
      endCol: tok.endCol,
    });
  } else if (!inEffect && BUILTIN_FUNCS.has(tok.value)) {
    diagnostics.push({
      severity: 'error',
      code: 'E_SYN_RESERVED',
      message: `'${tok.value}' is a built-in SPL function; pick another name.`,
      line: tok.line,
      col: tok.col,
      endCol: tok.endCol,
    });
  }
}

/**
 * Parse a domain-specific declaration line inside an `effect` block.
 */
function parseEffectDecl(lineToks, diagnostics) {
  const head = lineToks[0];
  const kw = head.value;
  const span = { line: head.line, col: head.col, endLine: lineToks[lineToks.length - 1].line, endCol: lineToks[lineToks.length - 1].endCol };

  if (kw === 'knob' || kw === 'state' || kw === 'line') {
    const nameTok = lineToks[1];
    const eqTok = lineToks[2];
    if (!nameTok || nameTok.type !== 'id' || eqTok?.value !== '=') {
      diagnostics.push({
        severity: 'error',
        code: 'E_EFFECT_DECL',
        message: `Expected '${kw} NAME = VALUE'.`,
        line: head.line,
        col: head.col,
        endCol: span.endCol,
      });
      return { kind: 'EffectDecl', declKind: kw, name: nameTok?.value || '', value: null, span };
    }
    const { expr } = parseExpr(lineToks, 3, diagnostics);
    return { kind: 'EffectDecl', declKind: kw, name: nameTok.value, value: expr, span };
  }

  if (kw === 'control') {
    // control NAME "Label" scale lo hi "unit" "tip"
    return {
      kind: 'EffectDecl',
      declKind: 'control',
      name: lineToks[1]?.value || '',
      label: lineToks[2]?.value || '',
      scale: lineToks[3]?.value || '',
      lo: lineToks[4]?.value,
      hi: lineToks[5]?.value,
      unit: lineToks[6]?.value ?? '',
      tip: lineToks[7]?.value ?? '',
      args: lineToks.slice(1),
      span,
    };
  }

  if (kw === 'switch' || kw === 'mark') {
    return { kind: 'EffectDecl', declKind: kw, name: lineToks[1]?.value || '', args: lineToks.slice(1), span };
  }

  return { kind: 'EffectDecl', declKind: kw, args: lineToks.slice(1), span };
}

/**
 * Parse an SPL source file into a structured AST + metadata + diagnostics.
 * @param {string} source
 */
export function parse(source) {
  const { tokens, meta, diagnostics, lines } = lex(source);
  const groups = groupLogicalLines(tokens, diagnostics);
  let gi = 0;

  function parseBlock(stopWords, inEffect = false) {
    const body = [];
    while (gi < groups.length) {
      const toks = groups[gi];
      const t0 = toks[0];
      if (!t0) { gi++; continue; }

      if (t0.type === 'kw' && stopWords.includes(t0.value)) {
        if (t0.value === 'end') gi++;
        return { body, stoppedBy: t0 };
      }
      gi++;
      body.push(parseStmt(toks, inEffect));
    }
    return { body, stoppedBy: null };
  }

  /** the tokens cut at a mark outside every bracket, where what follows it begins as FITS says */
  function splitAt(toks, mark, fits) {
    const out = [];
    let depth = 0, from = 0;
    toks.forEach((t, i) => {
      if (t.type !== 'str' && '([{'.includes(t.value)) ++depth;
      else if (t.type !== 'str' && ')]}'.includes(t.value)) --depth;
      else if (!depth && t.value === mark && t.type !== 'str' && fits(toks[i + 1], toks[i + 2])) {
        out.push(toks.slice(from, i));
        from = i + 1;
      }
    });
    if (toks.length > from) out.push(toks.slice(from));
    return out;
  }
  const anything = () => true;
  /** EXPECT's line after the word: what is looked at (an expression, or a command), then what it is held to */
  function parseExpect(toks, span) {
    const HOW = ['is', 'near', 'between', 'has', 'plays', 'repeats', 'fails', 'changes'];
    let depth = 0, at = -1;
    toks.forEach((t, i) => {
      if (t.type === 'str') return;
      if ('([{'.includes(t.value)) ++depth;
      else if (')]}'.includes(t.value)) --depth;
      else if (!depth && at < 0 && i > 0 && HOW.includes(t.value)) at = i;
    });
    const looked = at < 0 ? toks : toks.slice(0, at), how = at < 0 ? 'true' : toks[at].value;
    let rest = at < 0 ? [] : toks.slice(at + 1);
    if ((how === 'is' && rest[0]?.value === 'not') || how === 'repeats') rest = rest.slice(1);
    if (how === 'changes' && rest[0]?.value === 'nothing') rest = [];
    const mark = { near: 'within', between: 'and', changes: ',' }[how];
    const parts = mark ? splitAt(rest, mark, anything) : rest.length ? [rest] : [];
    const isAct = looked.length > 1 && looked[1].value !== '(' && looked[1].type === 'id';
    const act = isAct ? parseStmt(looked, false) : null;
    const of = act?.kind === 'CommandStmt' ? null : parseExpr(looked, 0, diagnostics).expr;
    const wanted = parts.map(p => parseExpr(p, 0, diagnostics).expr);
    return { kind: 'ExpectStmt', how, act: of ? null : act, of, wanted, span };
  }

  function parseStmt(toks, inEffect) {
    const t0 = toks[0];
    const last = toks[toks.length - 1];
    const span = { line: t0.line, col: t0.col, endLine: last.line, endCol: last.endCol };

    // Inside `effect` block, check declarative directives (knob, state, line, control, switch, mark, etc.)
    if (inEffect && t0.type === 'id' && EFFECT_DECL_KWS.has(t0.value) && !(toks[1]?.type === 'op' && toks[1].value === '=')) {
      return parseEffectDecl(toks, diagnostics);
    }

    // test "name" [for x in xs, y in ys] ... end, and expect LOOKED AT how WANTED (docs/SPL-TESTS.md)
    if (!inEffect && t0.type === 'id' && t0.value === 'test' && toks[1]?.type === 'str') {
      const vars = [];
      for (const part of splitAt(toks.slice(3), ',', (a, b) => a?.type === 'id' && b?.value === 'in')) {
        checkReservedName(part[0], diagnostics);
        const of = part.length > 2 ? parseExpr(part, 2, diagnostics).expr : null;
        vars.push({ name: String(part[0]?.value || ''), of });
      }
      const { body, stoppedBy } = parseBlock(['end'], false);
      if (!stoppedBy) {
        diagnostics.push({
          severity: 'error', code: 'E_SYN_UNCLOSED_BLOCK',
          message: `Unclosed 'test' opened on line ${t0.line}; add 'end'.`,
          line: t0.line, col: t0.col, endCol: last.endCol,
        });
      }
      const endCol = stoppedBy?.endCol || last.endCol;
      return {
        kind: 'TestStmt', name: String(toks[1].value), vars, body,
        span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol },
      };
    }
    if (!inEffect && t0.type === 'id' && t0.value === 'expect' && toks[1] && toks[1].value !== '=') {
      return parseExpect(toks.slice(1), span);
    }

    // Top-level domain block: effect NAME ... end, mangle NAME ... end, etc.
    if (!inEffect && t0.type === 'id' && BLOCK_KEYWORDS.has(t0.value) && toks.length >= 2 && toks[1].type !== 'op' && !(toks[1].type === 'op' && toks[1].value === '=')) {
      const isCmd = toks.slice(1).some((t, idx) => t.type === 'op' && t.value === '=' && idx > 0);
      if (!isCmd) {
        const blockKind = t0.value;
        const name = toks[1].type === 'str' || toks[1].type === 'id' ? String(toks[1].value) : '';
        const { body, stoppedBy } = parseBlock(['end'], blockKind === 'effect');
        if (!stoppedBy) {
          diagnostics.push({
            severity: 'error',
            code: 'E_SYN_UNCLOSED_BLOCK',
            message: `Unclosed '${blockKind} ${name}' block opened on line ${t0.line}; add 'end'.`,
            line: t0.line,
            col: t0.col,
            endCol: last.endCol,
          });
        }
        return {
          kind: 'DomainBlock',
          blockKind,
          name,
          body,
          span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol: stoppedBy?.endCol || last.endCol },
        };
      }
    }

    // use "lib" [as alias]
    if (t0.type === 'kw' && t0.value === 'use') {
      const validSimple = toks.length === 2 && toks[1].type === 'str';
      const validAlias = toks.length === 4 && toks[1].type === 'str' && toks[2].type === 'kw' && toks[2].value === 'as' && toks[3].type === 'id';
      if (!validSimple && !validAlias) {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_USE',
          message: `Expected 'use "library-name"' or 'use "library-name" as alias'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
        return { kind: 'UseStmt', lib: toks[1]?.value || '', span };
      }
      return { kind: 'UseStmt', lib: toks[1].value, alias: validAlias ? toks[3].value : null, span };
    }

    // let name = expr
    if (t0.type === 'kw' && t0.value === 'let') {
      const nameTok = toks[1];
      checkReservedName(nameTok, diagnostics, inEffect);
      if (!nameTok || nameTok.type !== 'id' || toks[2]?.value !== '=') {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_LET',
          message: `Expected 'let name = expression'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
        return { kind: 'LetStmt', name: nameTok?.value || '', init: null, span };
      }
      const { expr } = parseExpr(toks, 3, diagnostics);
      return { kind: 'LetStmt', name: nameTok.value, init: expr, span };
    }

    // say expr / fail expr
    if (t0.type === 'kw' && (t0.value === 'say' || t0.value === 'fail')) {
      const { expr } = parseExpr(toks, 1, diagnostics);
      return { kind: t0.value === 'say' ? 'SayStmt' : 'FailStmt', expr, span };
    }

    // return [expr]
    if (t0.type === 'kw' && t0.value === 'return') {
      const expr = toks.length > 1 ? parseExpr(toks, 1, diagnostics).expr : null;
      return { kind: 'ReturnStmt', expr, span };
    }

    // break / continue
    if (t0.type === 'kw' && (t0.value === 'break' || t0.value === 'continue')) {
      return { kind: t0.value === 'break' ? 'BreakStmt' : 'ContinueStmt', span };
    }

    // def name(a, b) ... end
    if (t0.type === 'kw' && t0.value === 'def') {
      const nameTok = toks[1];
      checkReservedName(nameTok, diagnostics, inEffect);
      const params = [];
      if (toks[2]?.value === '(') {
        let k = 3;
        while (k < toks.length && toks[k].value !== ')') {
          if (toks[k].type === 'id') {
            checkReservedName(toks[k], diagnostics);
            params.push(toks[k].value);
          }
          k++;
          if (toks[k]?.value === ',') k++;
        }
      }
      const { body, stoppedBy } = parseBlock(['end'], inEffect);
      if (!stoppedBy) {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_UNCLOSED_BLOCK',
          message: `Unclosed 'def ${nameTok?.value || ''}' opened on line ${t0.line}; add 'end'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
      }
      return {
        kind: 'DefStmt',
        name: nameTok?.value || '',
        params,
        body,
        span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol: stoppedBy?.endCol || last.endCol },
      };
    }

    // if cond ... [else ...] end
    if (t0.type === 'kw' && t0.value === 'if') {
      const { expr: cond } = parseExpr(toks, 1, diagnostics);
      const thenRes = parseBlock(['else', 'end'], inEffect);
      let alt = [];
      let endTok = thenRes.stoppedBy;
      if (thenRes.stoppedBy?.value === 'else') {
        const elseLine = groups[gi];
        gi++;
        if (elseLine && elseLine.length > 1 && elseLine[1].value === 'if') {
          alt = [parseStmt(elseLine.slice(1), inEffect)];
          endTok = { line: alt[0].span.endLine, endCol: alt[0].span.endCol };
        } else {
          const elseRes = parseBlock(['end'], inEffect);
          alt = elseRes.body;
          endTok = elseRes.stoppedBy;
        }
      }
      if (!endTok) {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_UNCLOSED_BLOCK',
          message: `Unclosed 'if' opened on line ${t0.line}; add 'end'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
      }
      return {
        kind: 'IfStmt',
        cond,
        consequent: thenRes.body,
        alternate: alt,
        span: { line: t0.line, col: t0.col, endLine: endTok?.line || last.line, endCol: endTok?.endCol || last.endCol },
      };
    }

    // oversample 2|4|8 ... end (an effect's lines at a faster rate)
    if (inEffect && t0.type === 'id' && t0.value === 'oversample' && !(toks[1]?.type === 'op' && toks[1].value === '=')) {
      const rate = toks[1]?.type === 'num' && toks.length === 2 ? toks[1].value : 0;
      if (![2, 4, 8].includes(rate)) {
        diagnostics.push({
          severity: 'error', code: 'E_EFFECT_OVERSAMPLE', message: 'Use oversample 2, oversample 4 or oversample 8.',
          line: t0.line, col: t0.col, endCol: last.endCol,
        });
      }
      const { body, stoppedBy } = parseBlock(['end'], inEffect);
      if (!stoppedBy) {
        diagnostics.push({
          severity: 'error', code: 'E_SYN_UNCLOSED_BLOCK', message: `Unclosed 'oversample' opened on line ${t0.line}; add 'end'.`,
          line: t0.line, col: t0.col, endCol: last.endCol,
        });
      }
      return {
        kind: 'OversampleStmt', rate, body,
        span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol: stoppedBy?.endCol || last.endCol },
      };
    }

    // repeat expr ... end
    if (t0.type === 'kw' && t0.value === 'repeat') {
      const asTok = toks.find((t, idx) => idx > 0 && t.type === 'kw' && t.value === 'as');
      if (asTok) diagnostics.push({ severity: 'error', code: 'E_SYN_REPEAT_AS', message: 'repeat n does it n times. To count as it goes: for i in 0..n', line: asTok.line, col: asTok.col, endCol: asTok.endCol });
      const { expr: count } = parseExpr(toks.slice(1), 0, diagnostics);
      const { body, stoppedBy } = parseBlock(['end'], inEffect);
      if (!stoppedBy) {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_UNCLOSED_BLOCK',
          message: `Unclosed 'repeat' opened on line ${t0.line}; add 'end'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
      }
      return {
        kind: 'RepeatStmt',
        count,
        body,
        span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol: stoppedBy?.endCol || last.endCol },
      };
    }

    // for x in xs [as i] ... end
    if (t0.type === 'kw' && t0.value === 'for') {
      const itemTok = toks[1];
      checkReservedName(itemTok, diagnostics);
      const inIdx = toks.findIndex((t, idx) => idx >= 2 && t.type === 'kw' && t.value === 'in');
      const asIdx = toks.findIndex((t, idx) => idx > inIdx && t.type === 'kw' && t.value === 'as');
      const iterToks = inIdx > 0 ? toks.slice(inIdx + 1, asIdx > 0 ? asIdx : undefined) : [];
      const { expr: iterable } = iterToks.length ? parseExpr(iterToks, 0, diagnostics) : { expr: null };
      const indexVar = asIdx > 0 ? toks[asIdx + 1]?.value || null : null;
      if (asIdx > 0) checkReservedName(toks[asIdx + 1], diagnostics);
      const { body, stoppedBy } = parseBlock(['end'], inEffect);
      if (!stoppedBy) {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_UNCLOSED_BLOCK',
          message: `Unclosed 'for' opened on line ${t0.line}; add 'end'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
      }
      return {
        kind: 'ForStmt',
        itemVar: itemTok?.value || '',
        indexVar,
        iterable,
        body,
        span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol: stoppedBy?.endCol || last.endCol },
      };
    }

    // while cond ... end
    if (t0.type === 'kw' && t0.value === 'while') {
      const { expr: cond } = parseExpr(toks, 1, diagnostics);
      const { body, stoppedBy } = parseBlock(['end'], inEffect);
      if (!stoppedBy) {
        diagnostics.push({
          severity: 'error',
          code: 'E_SYN_UNCLOSED_BLOCK',
          message: `Unclosed 'while' opened on line ${t0.line}; add 'end'.`,
          line: t0.line,
          col: t0.col,
          endCol: last.endCol,
        });
      }
      return {
        kind: 'WhileStmt',
        cond,
        body,
        span: { line: t0.line, col: t0.col, endLine: stoppedBy?.line || last.line, endCol: stoppedBy?.endCol || last.endCol },
      };
    }

    // Assignment: x = expr, m.a = expr, xs[i] = expr (must find top-level '=' after target)
    let depth = 0;
    let eqIdx = -1;
    for (let k = 0; k < toks.length; ++k) {
      const tk = toks[k];
      if (tk.type === 'op' && '([{'.includes(tk.value)) depth++;
      else if (tk.type === 'op' && ')]}'.includes(tk.value)) depth--;
      else if (depth === 0 && tk.type === 'op' && tk.value === '=') { eqIdx = k; break; }
    }

    // Command statement: cmd.id [arg=expr ...] (distinguished from assignment because cmd.id is followed by name=val pairs or stands alone as dotted id without '=')
    if (t0.type === 'id' && t0.value.includes('.')) {
      const isAssign = eqIdx === 1 || (eqIdx > 1 && toks[1]?.value === '[');
      if (!isAssign) {
        const args = [];
        let k = 1;
        while (k < toks.length) {
          if (toks[k].type === 'id' && toks[k + 1]?.type === 'op' && toks[k + 1].value === '=') {
            const argName = toks[k].value;
            const argTok = toks[k];
            // Find end of this argument value (next top-level `id =`)
            let d2 = 0;
            let end = k + 2;
            while (end < toks.length) {
              if (toks[end].type === 'op' && '([{'.includes(toks[end].value)) d2++;
              else if (toks[end].type === 'op' && ')]}'.includes(toks[end].value)) d2--;
              else if (d2 === 0 && toks[end].type === 'id' && toks[end + 1]?.type === 'op' && toks[end + 1].value === '=') break;
              end++;
            }
            const { expr } = parseExpr(toks.slice(k + 2, end), 0, diagnostics);
            args.push({ name: argName, value: expr, span: { line: argTok.line, col: argTok.col, endLine: expr.span.endLine, endCol: expr.span.endCol } });
            k = end;
          } else {
            diagnostics.push({
              severity: 'error',
              code: 'E_SYN_CMD_ARG',
              message: `Command '${t0.value}' expects name=value arguments (got '${toks[k].raw}').`,
              line: toks[k].line,
              col: toks[k].col,
              endCol: toks[k].endCol,
            });
            break;
          }
        }
        return { kind: 'CommandStmt', command: t0.value, args, span };
      }
    }

    if (eqIdx > 0) {
      const { expr: target } = parseExpr(toks.slice(0, eqIdx), 0, diagnostics);
      const { expr: value } = parseExpr(toks.slice(eqIdx + 1), 0, diagnostics);
      return { kind: 'AssignStmt', target, value, span };
    }

    // Standalone expression / function call (e.g. part(i, ...), push(xs, 1))
    const { expr } = parseExpr(toks, 0, diagnostics);
    return { kind: 'ExprStmt', expr, span };
  }

  const root = parseBlock([], false);
  if (root.stoppedBy) {
    diagnostics.push({
      severity: 'error',
      code: 'E_SYN_EXTRA_END',
      message: `Unexpected '${root.stoppedBy.value}' with no matching block.`,
      line: root.stoppedBy.line,
      col: root.stoppedBy.col,
      endCol: root.stoppedBy.endCol,
    });
  }

  return {
    ast: { kind: 'Program', body: root.body, meta },
    meta,
    diagnostics,
    lines,
  };
}
