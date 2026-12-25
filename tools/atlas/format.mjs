// Readable display formatter for the system atlas (JS/TS, CSS, JSON).
// Formats source text for human reading without ever modifying files on disk,
// verifies token and AST equivalence, maps source lines, fold ranges, and
// parse.mjs regions, and extracts JSON-safe data from literal-only JS/TS files.
// MIT

/** @type {any} */
let parseMod = null;
/** @type {any} */
let ast = null;
/** @type {any} */
let scannerMod = null;

try {
  parseMod = await import('./parse.mjs');
  ast = await import('typescript/ast');
  scannerMod = await import('typescript/ast/scanner');
} catch {
  parseMod = null;
  ast = null;
  scannerMod = null;
}

const CODE_EXTS = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'cts', 'tsx']);
const JSX_EXTS = new Set(['jsx', 'tsx']);
const WIDTH = 100;
const INDENT = '  ';

/** End the TypeScript parser child process when a script or test is done. */
export function rest() {
  parseMod?.rest?.();
}

function fail(reason) {
  return { lines: null, from: [], folds: [], regions: null, ok: false, reason };
}

function computeLineStarts(text) {
  const starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  return starts;
}

function lineOfOffset(starts, pos) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function normalizeExt(ext) {
  return String(ext || '').replace(/^\./, '').toLowerCase();
}

// ========================================================================= JS / TS

/** Collect AST hints needed by the scanner and spacing/breaking engine. */
function analyzeTree(text, tree) {
  const K = ast.SyntaxKind;
  const skip = pos => ast.skipTrivia(text, pos);
  const regexStarts = new Set();
  const tmplContStarts = new Set();
  const jsxTextMap = new Map();
  const unaryStarts = new Set();
  const postfixStarts = new Set();
  const binaryOpStarts = new Set();
  const ternaryQStarts = new Set();
  const ternaryCStarts = new Set();
  const noBreakAfter = new Set();
  const noBreakBefore = new Set();
  const typeAnglePos = new Set();
  const jsxTagSpans = [];
  const foldNodes = [];

  const isJsDocCast = n =>
    n.kind === K.AsExpression && n.type && n.expression && n.type.pos < n.expression.pos;

  const markTypeAngles = list => {
    if (!list || !list.length) return;
    let open = list.pos;
    while (open > 0 && text[open] !== '<') open--;
    if (text[open] === '<') typeAnglePos.add(open);
    let close = list.end;
    while (close < text.length && ' \t\r\n'.includes(text[close])) close++;
    if (text[close] === '>') typeAnglePos.add(close);
  };

  const walk = n => {
    if (!n) return;
    if (isJsDocCast(n)) {
      walk(n.expression);
      return;
    }
    const k = n.kind;
    if (k === K.RegularExpressionLiteral) {
      regexStarts.add(skip(n.pos));
      return;
    }
    if (k === K.TemplateMiddle || k === K.TemplateTail) {
      tmplContStarts.add(skip(n.pos));
      return;
    }
    if (k === K.JsxText || k === K.JsxTextAllWhiteSpaces) {
      jsxTextMap.set(n.pos, { end: n.end, kind: k });
      return;
    }
    if (k === K.PrefixUnaryExpression) {
      unaryStarts.add(skip(n.pos));
    } else if (k === K.PostfixUnaryExpression) {
      const opPos = skip(n.operand.end);
      postfixStarts.add(opPos);
      noBreakBefore.add(opPos);
    } else if (k === K.BinaryExpression && n.operatorToken) {
      binaryOpStarts.add(skip(n.operatorToken.pos));
    } else if (k === K.ConditionalExpression) {
      if (n.questionToken) ternaryQStarts.add(skip(n.questionToken.pos));
      if (n.colonToken) ternaryCStarts.add(skip(n.colonToken.pos));
    } else if (k === K.ArrowFunction && n.equalsGreaterThanToken) {
      noBreakBefore.add(skip(n.equalsGreaterThanToken.pos));
    } else if (k === K.AsExpression || k === K.SatisfiesExpression) {
      if (n.expression) noBreakBefore.add(skip(n.expression.end));
    } else if (k === K.NonNullExpression && n.expression) {
      noBreakBefore.add(skip(n.expression.end));
    } else if (k === K.ReturnStatement && n.expression) {
      noBreakAfter.add(skip(n.pos));
    } else if (k === K.ThrowStatement && n.expression) {
      noBreakAfter.add(skip(n.pos));
    } else if ((k === K.BreakStatement || k === K.ContinueStatement) && n.label) {
      noBreakAfter.add(skip(n.pos));
    } else if (k === K.YieldExpression && (n.expression || n.asteriskToken)) {
      noBreakAfter.add(skip(n.pos));
    } else if (k === K.TypeReference || k === K.CallExpression || k === K.NewExpression) {
      if (n.typeArguments) markTypeAngles(n.typeArguments);
    } else if (
      k === K.JsxOpeningElement ||
      k === K.JsxClosingElement ||
      k === K.JsxSelfClosingElement ||
      k === K.JsxOpeningFragment ||
      k === K.JsxClosingFragment
    ) {
      jsxTagSpans.push([skip(n.pos), n.end]);
    }
    if (n.typeParameters) markTypeAngles(n.typeParameters);
    if (n.modifiers) {
      for (const m of n.modifiers) {
        if (m.kind === K.AsyncKeyword) noBreakAfter.add(skip(m.pos));
      }
    }
    if (
      k === K.ClassDeclaration ||
      k === K.ClassExpression ||
      k === K.ObjectLiteralExpression ||
      k === K.ArrayLiteralExpression ||
      k === K.InterfaceDeclaration ||
      k === K.EnumDeclaration ||
      k === K.TypeLiteral
    ) {
      foldNodes.push(n);
    } else if (
      (k === K.FunctionDeclaration ||
        k === K.FunctionExpression ||
        k === K.ArrowFunction ||
        k === K.MethodDeclaration ||
        k === K.Constructor ||
        k === K.GetAccessor ||
        k === K.SetAccessor) &&
      n.body &&
      n.body.kind === K.Block
    ) {
      foldNodes.push(n.body);
    }
    n.forEachChild(walk);
  };
  walk(tree);

  return {
    regexStarts,
    tmplContStarts,
    jsxTextMap,
    unaryStarts,
    postfixStarts,
    binaryOpStarts,
    ternaryQStarts,
    ternaryCStarts,
    noBreakAfter,
    noBreakBefore,
    typeAnglePos,
    jsxTagSpans,
    foldNodes,
  };
}

/** Scan all non-whitespace tokens (code + comments) using TS 7 scanner + AST hints. */
function scanJS(text, meta, isJsx) {
  const K = ast.SyntaxKind;
  const starts = computeLineStarts(text);
  const variant = isJsx ? ast.LanguageVariant.JSX : ast.LanguageVariant.Standard;
  const sc = scannerMod.createScanner(false, variant, text);
  const tokens = [];

  let pos0 = 0;
  const shebang = scannerMod.getShebang(text);
  if (shebang) {
    tokens.push({
      kind: -1,
      start: 0,
      end: shebang.length,
      text: shebang,
      line: 0,
      endLine: 0,
      blankBefore: false,
      nlBefore: false,
      isComment: false,
    });
    pos0 = shebang.length;
    sc.resetTokenState(pos0);
  }

  let nlCount = 0;
  const len = text.length;
  let guard = 0;
  const maxSteps = len * 2 + 64;

  while (guard++ < maxSteps) {
    const curPos = sc.getTokenEnd();
    const jsxSpan = meta.jsxTextMap.get(curPos);
    if (jsxSpan) {
      const raw = text.slice(curPos, jsxSpan.end);
      tokens.push({
        kind: jsxSpan.kind,
        start: curPos,
        end: jsxSpan.end,
        text: raw,
        line: lineOfOffset(starts, curPos),
        endLine: lineOfOffset(starts, Math.max(curPos, jsxSpan.end - 1)),
        blankBefore: nlCount >= 2,
        nlBefore: nlCount >= 1,
        isComment: false,
      });
      nlCount = 0;
      sc.resetTokenState(jsxSpan.end);
      continue;
    }

    let kind = sc.scan();
    if (kind === K.EndOfFile) break;

    if (kind === K.WhitespaceTrivia) continue;
    if (kind === K.NewLineTrivia) {
      nlCount++;
      continue;
    }

    const start = sc.getTokenStart();
    if ((kind === K.SlashToken || kind === K.SlashEqualsToken) && meta.regexStarts.has(start)) {
      kind = sc.reScanSlashToken();
    } else if (kind === K.CloseBraceToken && meta.tmplContStarts.has(start)) {
      kind = sc.reScanTemplateToken(false);
    } else if (kind === K.GreaterThanToken && meta.binaryOpStarts.has(start)) {
      kind = sc.reScanGreaterToken();
    }

    const end = sc.getTokenEnd();
    if (end <= start) break;
    const tokText = text.slice(start, end);
    const isComment = kind === K.SingleLineCommentTrivia || kind === K.MultiLineCommentTrivia;
    tokens.push({
      kind,
      start,
      end,
      text: tokText,
      line: lineOfOffset(starts, start),
      endLine: lineOfOffset(starts, Math.max(start, end - 1)),
      blankBefore: nlCount >= 2,
      nlBefore: nlCount >= 1,
      isComment,
    });
    nlCount = 0;
  }

  return { tokens, starts };
}

function isWordChar(ch) {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return (
    (c >= 48 && c <= 57) ||
    (c >= 65 && c <= 90) ||
    (c >= 97 && c <= 122) ||
    c === 95 ||
    c === 36 ||
    c > 127
  );
}

/** True when concatenating prev and next with no space could merge or change tokens. */
function mustSeparate(prev, next) {
  const K = ast.SyntaxKind;
  if (!prev || !next) return false;
  if (prev.isComment || next.isComment) {
    if (prev.kind === K.OpenParenToken || prev.kind === K.OpenBracketToken) return false;
    if (
      next.kind === K.CloseParenToken ||
      next.kind === K.CloseBracketToken ||
      next.kind === K.CommaToken ||
      next.kind === K.SemicolonToken
    ) {
      return false;
    }
    return true;
  }
  const a = prev.text;
  const b = next.text;
  if (!a || !b) return false;
  const last = a[a.length - 1];
  const first = b[0];
  if (isWordChar(last) && isWordChar(first)) return true;
  if (prev.kind === K.NumericLiteral && first === '.') return true;
  if (last === '+' && (first === '+' || first === '=')) return true;
  if (last === '-' && (first === '-' || first === '=')) return true;
  if (last === '/' && (first === '/' || first === '*' || first === '=')) return true;
  if (last === '*' && (first === '*' || first === '/' || first === '=')) return true;
  if (last === '<' && (first === '<' || first === '=' || first === '!')) return true;
  if (last === '>' && (first === '>' || first === '=')) return true;
  if (last === '&' && (first === '&' || first === '=')) return true;
  if (last === '|' && (first === '|' || first === '=')) return true;
  if (last === '=' && (first === '=' || first === '>')) return true;
  if (last === '!' && first === '=') return true;
  if (last === '?' && (first === '?' || first === '.')) return true;
  if (last === '.' && first === '.') return true;
  if (last === '%' && first === '=') return true;
  if (last === '^' && first === '=') return true;
  if (last === '#' && isWordChar(first)) return true;
  if (prev.kind === K.RegularExpressionLiteral && isWordChar(first)) return true;
  return false;
}

const SPACE_BEFORE_PAREN = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'with', 'return', 'throw', 'yield',
  'await', 'typeof', 'void', 'delete', 'new', 'in', 'of', 'instanceof', 'case',
  'else', 'do', 'as', 'satisfies', 'extends', 'implements', 'function', 'from',
  'import', 'export', 'default', 'async',
]);

const SPACE_AFTER_KW = new Set([
  'const', 'let', 'var', 'function', 'class', 'extends', 'implements', 'import',
  'export', 'default', 'from', 'as', 'satisfies', 'return', 'throw', 'yield',
  'await', 'typeof', 'void', 'delete', 'new', 'in', 'of', 'instanceof', 'case',
  'else', 'do', 'try', 'finally', 'async', 'static', 'public', 'private',
  'protected', 'readonly', 'abstract', 'declare', 'override', 'type', 'interface',
  'enum', 'namespace', 'module', 'keyof', 'infer', 'is', 'asserts', 'get', 'set',
]);

function isJsDocCastComment(tok, nextTok) {
  if (!tok || !nextTok) return false;
  const K = ast.SyntaxKind;
  if (tok.kind !== K.MultiLineCommentTrivia) return false;
  if (nextTok.kind !== K.OpenParenToken) return false;
  return tok.text.startsWith('/**') && /@(?:type|satisfies)\b/.test(tok.text);
}

function inRanges(pos, ranges) {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [a, b] = ranges[mid];
    if (pos < a) hi = mid - 1;
    else if (pos >= b) lo = mid + 1;
    else return true;
  }
  return false;
}

/** Decide default single-line spacing between adjacent tokens. */
function defaultSpace(prev, next, meta) {
  const K = ast.SyntaxKind;
  if (!prev || !next) return false;
  if (prev.kind === -1) return false;
  if (prev.kind === K.JsxText || prev.kind === K.JsxTextAllWhiteSpaces) return false;
  if (next.kind === K.JsxText || next.kind === K.JsxTextAllWhiteSpaces) return false;
  if (prev.isComment || next.isComment) {
    if (prev.kind === K.OpenParenToken || prev.kind === K.OpenBracketToken) return false;
    if (next.kind === K.CloseParenToken || next.kind === K.CloseBracketToken) return false;
    if (next.kind === K.CommaToken || next.kind === K.SemicolonToken) return false;
    return true;
  }
  if (meta.jsxTagSpans.length) {
    const prevInTag = inRanges(prev.start, meta.jsxTagSpans);
    const nextInTag = inRanges(next.start, meta.jsxTagSpans);
    if (prevInTag && prev.kind === K.GreaterThanToken) {
      if (next.kind === K.OpenBraceToken || nextInTag) return false;
    }
    if (nextInTag && (next.kind === K.LessThanSlashToken || next.kind === K.LessThanToken)) {
      if (prev.kind === K.CloseBraceToken || prevInTag) return false;
    }
    if (prevInTag && nextInTag) {
      if (prev.kind === K.LessThanToken || prev.kind === K.LessThanSlashToken) return false;
      if (next.kind === K.GreaterThanToken) return false;
      if (prev.kind === K.EqualsToken || next.kind === K.EqualsToken) return false;
      if (prev.kind === K.MinusToken || next.kind === K.MinusToken) return false;
      if (next.kind === K.SlashToken) return true;
      if (prev.kind === K.SlashToken) return false;
      if (prev.kind === K.DotToken || next.kind === K.DotToken) return false;
      if (prev.kind === K.ColonToken || next.kind === K.ColonToken) return false;
      if (prev.kind === K.OpenBraceToken || next.kind === K.CloseBraceToken) return false;
      return true;
    }
  }
  if (mustSeparate(prev, next)) return true;

  const pk = prev.kind;
  const nk = next.kind;
  if (pk === K.TemplateHead || pk === K.TemplateMiddle) return false;
  if (nk === K.TemplateMiddle || nk === K.TemplateTail) return false;
  if (pk === K.OpenParenToken || pk === K.OpenBracketToken) return false;
  if (nk === K.CloseParenToken || nk === K.CloseBracketToken) return false;
  if (nk === K.CommaToken || nk === K.SemicolonToken) return false;
  if (pk === K.DotToken || nk === K.DotToken) return false;
  if (pk === K.QuestionDotToken || nk === K.QuestionDotToken) return false;
  if (pk === K.DotDotDotToken || pk === K.AtToken) return false;
  if (pk === K.ExclamationToken || pk === K.TildeToken) return false;
  if (nk === K.ExclamationToken && meta.noBreakBefore.has(next.start)) return false;
  if (meta.unaryStarts.has(prev.start)) return false;
  if (meta.postfixStarts.has(next.start)) return false;
  if (meta.typeAnglePos.has(prev.start) && pk === K.LessThanToken) return false;
  if (meta.typeAnglePos.has(next.start) && (nk === K.LessThanToken || nk === K.GreaterThanToken)) {
    return false;
  }
  if (pk === K.OpenBraceToken && nk === K.CloseBraceToken) return false;
  if (pk === K.OpenBraceToken || nk === K.CloseBraceToken) return true;
  if (
    pk === K.CloseBraceToken &&
    nk !== K.CloseParenToken &&
    nk !== K.CloseBracketToken &&
    nk !== K.CommaToken &&
    nk !== K.SemicolonToken &&
    nk !== K.DotToken &&
    nk !== K.QuestionDotToken &&
    nk !== K.OpenParenToken &&
    nk !== K.OpenBracketToken
  ) {
    return true;
  }
  if (nk === K.OpenParenToken) {
    if (SPACE_BEFORE_PAREN.has(prev.text)) return true;
    if (meta.binaryOpStarts.has(prev.start)) return true;
    if (pk === K.EqualsGreaterThanToken || pk === K.EqualsToken) return true;
    if (pk === K.CommaToken || pk === K.SemicolonToken || pk === K.ColonToken) return true;
    if (pk === K.QuestionToken) return true;
    return false;
  }
  if (nk === K.OpenBracketToken) {
    if (SPACE_AFTER_KW.has(prev.text)) return true;
    if (meta.binaryOpStarts.has(prev.start)) return true;
    if (pk === K.EqualsGreaterThanToken || pk === K.EqualsToken) return true;
    if (pk === K.CommaToken || pk === K.SemicolonToken || pk === K.ColonToken) return true;
    if (pk === K.QuestionToken) return true;
    return false;
  }
  if (meta.binaryOpStarts.has(prev.start) || meta.binaryOpStarts.has(next.start)) return true;
  if (meta.ternaryQStarts.has(prev.start) || meta.ternaryQStarts.has(next.start)) return true;
  if (meta.ternaryCStarts.has(prev.start) || meta.ternaryCStarts.has(next.start)) return true;
  if (pk === K.EqualsToken || nk === K.EqualsToken) return true;
  if (pk === K.EqualsGreaterThanToken || nk === K.EqualsGreaterThanToken) return true;
  if (pk === K.CommaToken || pk === K.SemicolonToken || pk === K.ColonToken) return true;
  if (nk === K.OpenBraceToken) return true;
  if (nk === K.ColonToken) return false;
  if (nk === K.QuestionToken) return false;
  if (pk === K.QuestionToken) return false;
  if (SPACE_AFTER_KW.has(prev.text) && nk !== K.AsteriskToken) return true;
  if (pk === K.AsteriskToken && next.kind !== K.OpenParenToken) return true;
  if (pk === K.CloseParenToken && nk !== K.OpenParenToken && nk !== K.OpenBracketToken) {
    return true;
  }
  return false;
}

/** Wrap a long // comment at word boundaries without altering any words. */
function wrapLineComment(text, indentStr, startCol) {
  if (/^\/\/\s*(?:@ts-|eslint-|prettier-|# |\/ <)/.test(text)) return [text];
  if (/^\/\/\s*[-=─*#]{4,}\s*$/.test(text)) return [text];
  const m = /^(\/\/[ \t]*)(.*)$/.exec(text);
  if (!m) return [text];
  const body = m[2].trim();
  if (!body || startCol + text.length <= WIDTH) return [text];
  const words = body.split(/\s+/);
  if (words.length <= 1) return [text];
  const out = [];
  let line = '//';
  let limit = WIDTH - startCol;
  for (const w of words) {
    if (line === '//') {
      line = '// ' + w;
    } else if (line.length + 1 + w.length <= limit) {
      line += ' ' + w;
    } else {
      out.push(line);
      line = '// ' + w;
      limit = Math.max(30, WIDTH - indentStr.length);
    }
  }
  out.push(line);
  return out;
}

function isReflowableLineComment(text) {
  if (/^\/\/\s*(?:@ts-|eslint-|prettier-|# |\/ <)/.test(text)) return false;
  if (/^\/\/\s*(?:[-=─*#]{3,}|[*\u2022] |\d+[.)] |\s{2,})/.test(text)) return false;
  return text.slice(2).trim().length > 0;
}

/** Wrap long lines inside a standalone block comment without adding extra '*' tokens. */
function wrapBlockComment(text, indentStr, startCol) {
  if (/^\/\*\s*(?:global|eslint|prettier|istanbul|c8|v8)\b/.test(text)) return [text];
  if (/^\/\*\*\s*@(?:type|satisfies)\b/.test(text) && !text.includes('\n')) return [text];
  const rawLines = text.split('\n');
  const out = [];
  const contPad = indentStr + '   ';
  for (let i = 0; i < rawLines.length; i++) {
    const seg = i === 0 ? rawLines[i] : rawLines[i].trimStart();
    const prefix = i === 0 ? '' : seg.startsWith('*') ? indentStr + ' ' : contPad;
    const col0 = i === 0 ? startCol : prefix.length;
    if (col0 + seg.length <= WIDTH) {
      out.push(i === 0 ? seg : prefix + seg);
      continue;
    }
    const words = seg.split(/([ \t]+)/);
    let cur = i === 0 ? '' : prefix;
    let curCol = i === 0 ? startCol : prefix.length;
    for (let j = 0; j < words.length; j += 2) {
      const word = words[j];
      if (!word) continue;
      if (cur === '' || cur === prefix) {
        cur += word;
        curCol += word.length;
      } else if (curCol + 1 + word.length <= WIDTH) {
        cur += ' ' + word;
        curCol += 1 + word.length;
      } else {
        out.push(cur);
        cur = contPad + word;
        curCol = contPad.length + word.length;
      }
    }
    if (cur) out.push(cur);
  }
  return out;
}

/** Format a JS/TS AST using its exact token stream. */
function emitJS(text, tree, tokens, starts, meta) {
  const K = ast.SyntaxKind;
  const N = tokens.length;
  const srcLineCount = starts.length;

  // Precompute default spacing, prefix flat widths, and forced-break counts in O(N).
  const spBefore = new Uint8Array(N);
  const prefixW = new Int32Array(N + 1);
  const prefixForce = new Int32Array(N + 1);
  const blockOpenTok = new Set();

  for (let i = 0; i < N; i++) {
    if (i > 0 && defaultSpace(tokens[i - 1], tokens[i], meta)) spBefore[i] = 1;
    const t = tokens[i];
    const forced =
      t.kind === K.SingleLineCommentTrivia ||
      t.text.includes('\n') ||
      t.kind === -1;
    prefixW[i + 1] = prefixW[i] + spBefore[i] + t.text.length;
    prefixForce[i + 1] = prefixForce[i] + (forced ? 1 : 0);
  }

  // Binary search helpers mapping source offsets to token indices.
  const firstTokAt = pos => {
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tokens[mid].start < pos) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const lastTokAt = end => {
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tokens[mid].end <= end) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  };
  const codeStart = n => {
    const s = ast.skipTrivia(text, n.pos);
    return firstTokAt(s);
  };
  const codeEnd = n => lastTokAt(n.end);

  // Mark non-empty block braces as forced breaks so outer expressions know they expand.
  const markForcedBlocks = n => {
    if (!n) return;
    if (n.kind === K.AsExpression && n.type && n.expression && n.type.pos < n.expression.pos) {
      markForcedBlocks(n.expression);
      return;
    }
    if (n.kind === K.Block && n.statements && n.statements.length > 0) {
      const bi = codeStart(n);
      if (bi < N && tokens[bi].kind === K.OpenBraceToken) blockOpenTok.add(bi);
    } else if (n.kind === K.SwitchStatement) {
      const bi = firstTokAt(ast.skipTrivia(text, n.expression ? n.expression.end : n.pos));
      for (let j = bi; j <= codeEnd(n) && j < N; j++) {
        if (tokens[j].kind === K.OpenBraceToken) {
          blockOpenTok.add(j);
          break;
        }
      }
    }
    n.forEachChild(markForcedBlocks);
  };
  markForcedBlocks(tree);
  if (blockOpenTok.size) {
    for (let i = 0; i < N; i++) {
      prefixForce[i + 1] =
        prefixForce[i] +
        (tokens[i].kind === K.SingleLineCommentTrivia ||
        tokens[i].text.includes('\n') ||
        tokens[i].kind === -1 ||
        blockOpenTok.has(i)
          ? 1
          : 0);
    }
  }

  const flatWidth = (lo, hi) => {
    if (lo > hi || lo < 0 || hi >= N) return 0;
    return prefixW[hi + 1] - prefixW[lo] - spBefore[lo];
  };
  const hasForced = (lo, hi) => {
    if (lo > hi || lo < 0 || hi >= N) return false;
    return prefixForce[hi + 1] - prefixForce[lo] > 0;
  };

  // Output state.
  const lines = [];
  const from = [];
  const tokFmtLine = new Int32Array(N);
  const tokFmtEndLine = new Int32Array(N);
  let curLine = '';
  let curFrom = 0;
  let lastFrom = 0;
  let indent = 0;
  let cur = 0;
  let lastEmitted = null;
  let lastCodeEmitted = null;
  let lineHasCode = false;

  const indentStr = () => INDENT.repeat(indent);
  const curCol = () => (curLine.length > 0 ? curLine.length : indent * 2);
  const unwrapJsDoc = n =>
    n && n.kind === K.AsExpression && n.type && n.expression && n.type.pos < n.expression.pos
      ? n.expression
      : n;

  const pushLine = (s, srcLine) => {
    const f = Math.max(lastFrom, Math.min(srcLineCount - 1, srcLine));
    lines.push(s);
    from.push(f);
    lastFrom = f;
  };

  const flushLine = () => {
    pushLine(curLine, curFrom);
    curLine = '';
    lineHasCode = false;
  };

  const newline = (blank = false) => {
    if (curLine.length > 0) flushLine();
    if (blank && lines.length > 0 && lines[lines.length - 1] !== '') {
      pushLine('', lastFrom);
    }
  };

  const canBreakBefore = nextIdx => {
    if (nextIdx >= N) return true;
    const next = tokens[nextIdx];
    if (lastEmitted && lastEmitted.kind === K.SingleLineCommentTrivia) return true;
    if (lastEmitted && isJsDocCastComment(lastEmitted, next)) return false;
    if (lastCodeEmitted && meta.noBreakAfter.has(lastCodeEmitted.start)) return false;
    if (!next.isComment && meta.noBreakBefore.has(next.start)) return false;
    return true;
  };

  const safeNewline = (nextIdx, blank = false) => {
    if (canBreakBefore(nextIdx)) newline(blank);
  };

  const emitToken = (idx, allowWrap = true) => {
    const t = tokens[idx];
    if (lastEmitted && lastEmitted.kind === K.SingleLineCommentTrivia && curLine.length > 0) {
      flushLine();
    }
    if (lastEmitted && lastEmitted.kind === -1 && curLine.length > 0) {
      flushLine();
    }

    const startLine = lines.length;
    if (curLine.length === 0) {
      if (t.kind !== -1) curLine = indentStr();
      curFrom = t.line;
    } else if (
      defaultSpace(lastEmitted, t, meta) ||
      mustSeparate(lastEmitted, t)
    ) {
      curLine += ' ';
    }

    if (t.kind === K.SingleLineCommentTrivia) {
      const ind = indentStr();
      const wrapped = allowWrap ? wrapLineComment(t.text, ind, curLine.length) : [t.text];
      tokFmtLine[idx] = lines.length;
      curLine += wrapped[0];
      flushLine();
      for (let i = 1; i < wrapped.length; i++) {
        pushLine(ind + wrapped[i], t.line);
      }
      tokFmtEndLine[idx] = lines.length - 1;
    } else if (t.kind === K.MultiLineCommentTrivia) {
      const ind = indentStr();
      const canWrapBlock =
        allowWrap &&
        !lineHasCode &&
        !(idx + 1 < N && isJsDocCastComment(t, tokens[idx + 1])) &&
        !(lastCodeEmitted && meta.noBreakAfter.has(lastCodeEmitted.start));
      const parts = canWrapBlock ? wrapBlockComment(t.text, ind, curLine.length) : t.text.split('\n');
      tokFmtLine[idx] = lines.length;
      if (parts.length === 1) {
        curLine += parts[0];
        tokFmtEndLine[idx] = lines.length;
      } else {
        curLine += parts[0];
        flushLine();
        const span = Math.max(0, t.endLine - t.line);
        for (let i = 1; i < parts.length; i++) {
          const sl = t.line + Math.min(span, i);
          if (i < parts.length - 1) {
            pushLine(parts[i], sl);
          } else {
            curLine = parts[i];
            curFrom = sl;
          }
        }
        tokFmtEndLine[idx] = lines.length;
      }
    } else if (t.text.includes('\n')) {
      const parts = t.text.split('\n');
      tokFmtLine[idx] = lines.length;
      curLine += parts[0];
      flushLine();
      for (let i = 1; i < parts.length; i++) {
        const sl = Math.min(t.endLine, t.line + i);
        if (i < parts.length - 1) {
          pushLine(parts[i], sl);
        } else {
          curLine = parts[i];
          curFrom = sl;
        }
      }
      tokFmtEndLine[idx] = lines.length;
      lineHasCode = true;
    } else {
      tokFmtLine[idx] = startLine;
      curLine += t.text;
      tokFmtEndLine[idx] = lines.length;
      if (t.kind !== -1) lineHasCode = true;
    }

    lastEmitted = t;
    if (!t.isComment) lastCodeEmitted = t;
    cur = idx + 1;
  };

  /** Emit all tokens with index < targetIdx inline (comments handled cleanly). */
  const emitUntil = targetIdx => {
    while (cur < targetIdx && cur < N) {
      const t = tokens[cur];
      if (t.isComment && curLine.length > 0 && t.nlBefore) {
        safeNewline(cur, t.blankBefore);
      }
      emitToken(cur, !lineHasCode);
      if (t.isComment && t.kind === K.MultiLineCommentTrivia && !lineHasCode) {
        const nxt = cur < N ? tokens[cur] : null;
        if (nxt && !isJsDocCastComment(t, nxt) && (t.text.includes('\n') || nxt.nlBefore)) {
          safeNewline(cur, false);
        }
      }
    }
  };

  /** Emit all remaining tokens up to and including targetIdx inline. */
  const emitThrough = targetIdx => {
    emitUntil(targetIdx + 1);
  };

  /** Emit trailing same-line comment after a statement or list item. */
  const emitTrailingComment = lastCodeIdx => {
    if (cur >= N || lastCodeIdx < 0) return;
    const refLine = tokens[lastCodeIdx].endLine;
    while (cur < N && tokens[cur].isComment && tokens[cur].line === refLine) {
      const c = tokens[cur];
      if (c.kind === K.MultiLineCommentTrivia) {
        const nextCode = cur + 1 < N ? tokens[cur + 1] : null;
        if (c.text.startsWith('/**')) break;
        if (nextCode && !nextCode.isComment && nextCode.line === refLine) break;
      }
      if (c.kind === K.SingleLineCommentTrivia && curLine.length + 1 + c.text.length > WIDTH) {
        if (curLine.length > 68) {
          newline(false);
          emitToken(cur, true);
          return;
        }
        emitToken(cur, true);
        return;
      }
      emitToken(cur, true);
    }
  };

  /** Emit leading standalone comments before a statement/member. */
  const emitLeadingComments = (targetIdx, wantBlankBefore) => {
    let didBlank = false;
    while (cur < targetIdx && cur < N && tokens[cur].isComment) {
      const c = tokens[cur];
      const next = cur + 1 < N ? tokens[cur + 1] : null;
      const blank = (!didBlank && wantBlankBefore) || c.blankBefore;
      safeNewline(cur, blank);
      didBlank = true;

      // Reflow contiguous prose // comments when any line exceeds WIDTH.
      if (c.kind === K.SingleLineCommentTrivia && isReflowableLineComment(c.text)) {
        let runEnd = cur + 1;
        let anyLong = indent * 2 + c.text.length > WIDTH;
        while (
          runEnd < targetIdx &&
          runEnd < N &&
          tokens[runEnd].kind === K.SingleLineCommentTrivia &&
          !tokens[runEnd].blankBefore &&
          tokens[runEnd].line === tokens[runEnd - 1].line + 1 &&
          isReflowableLineComment(tokens[runEnd].text)
        ) {
          if (indent * 2 + tokens[runEnd].text.length > WIDTH) anyLong = true;
          runEnd++;
        }
        if (anyLong && runEnd - cur >= 2) {
          const ind = indentStr();
          const words = [];
          for (let j = cur; j < runEnd; j++) {
            for (const w of tokens[j].text.slice(2).trim().split(/\s+/)) {
              if (w) words.push(w);
            }
          }
          const wrapped = [];
          let ln = '//';
          const limit = Math.max(30, WIDTH - ind.length);
          for (const w of words) {
            if (ln === '//') ln = '// ' + w;
            else if (ln.length + 1 + w.length <= limit) ln += ' ' + w;
            else {
              wrapped.push(ind + ln);
              ln = '// ' + w;
            }
          }
          if (ln !== '//') wrapped.push(ind + ln);
          const firstSrc = tokens[cur].line;
          const lastSrc = tokens[runEnd - 1].line;
          const startFmt = lines.length;
          for (let k = 0; k < wrapped.length; k++) {
            const sl =
              wrapped.length > 1
                ? firstSrc + Math.round((k * (lastSrc - firstSrc)) / (wrapped.length - 1))
                : firstSrc;
            pushLine(wrapped[k], sl);
          }
          const endFmt = lines.length - 1;
          for (let j = cur; j < runEnd; j++) {
            tokFmtLine[j] = startFmt;
            tokFmtEndLine[j] = endFmt;
          }
          lastEmitted = tokens[runEnd - 1];
          cur = runEnd;
          continue;
        }
      }

      const isCast = isJsDocCastComment(c, next);
      emitToken(cur, !isCast);
      if (c.kind === K.MultiLineCommentTrivia && !isCast && next && next.line > c.endLine) {
        safeNewline(cur, false);
      } else if (c.kind === K.MultiLineCommentTrivia && !isCast && c.text.startsWith('/**')) {
        if (c.text.length > 48 || !next || next.kind !== K.Identifier) {
          safeNewline(cur, false);
        }
      } else if (c.kind === K.MultiLineCommentTrivia && !isCast && curLine.length > 50) {
        safeNewline(cur, false);
      }
    }
    return didBlank;
  };

  const isFuncLikeStmt = st => {
    if (!st) return false;
    const k = st.kind;
    if (k === K.FunctionDeclaration || k === K.ClassDeclaration) return true;
    if (k === K.VariableStatement && st.declarationList) {
      const ds = st.declarationList.declarations;
      if (ds.length === 1 && ds[0].initializer) {
        const init = ds[0].initializer;
        if (
          (init.kind === K.ArrowFunction || init.kind === K.FunctionExpression) &&
          init.body &&
          init.body.kind === K.Block
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const emitStatementList = (stmts, closeIdx) => {
    let prevStmt = null;
    for (let i = 0; i < stmts.length; i++) {
      const st = stmts[i];
      const stStart = codeStart(st);
      const stEnd = codeEnd(st);
      const wantBlank =
        i > 0 &&
        ((stStart < N && tokens[stStart].blankBefore) ||
          isFuncLikeStmt(st) ||
          isFuncLikeStmt(prevStmt));
      const hadLeading = emitLeadingComments(stStart, wantBlank);
      if (curLine.length > 0 || (wantBlank && !hadLeading)) {
        safeNewline(stStart, wantBlank && !hadLeading);
      }
      visit(st);
      if (cur <= stEnd) emitThrough(stEnd);
      emitTrailingComment(stEnd);
      prevStmt = st;
    }
    if (closeIdx >= 0) {
      while (cur < closeIdx && cur < N) {
        const t = tokens[cur];
        safeNewline(cur, t.blankBefore);
        emitToken(cur, true);
      }
    }
  };

  const isSimpleLiteral = n => {
    if (!n) return false;
    const k = n.kind;
    if (
      k === K.NumericLiteral ||
      k === K.StringLiteral ||
      k === K.TrueKeyword ||
      k === K.FalseKeyword ||
      k === K.NullKeyword
    ) {
      return true;
    }
    return k === K.PrefixUnaryExpression && n.operand && n.operand.kind === K.NumericLiteral;
  };

  const isHugArg = n => {
    const u = unwrapJsDoc(n);
    if (!u) return false;
    const k = u.kind;
    if (k === K.ArrowFunction || k === K.FunctionExpression) return true;
    if (k === K.ObjectLiteralExpression || k === K.ArrayLiteralExpression) return true;
    if (k === K.ParenthesizedExpression) return isHugArg(u.expression);
    return false;
  };

  const emitDelimitedList = (items, openIdx, closeIdx, forceMulti, packSimple, extra = 0) => {
    emitThrough(openIdx);
    if (!items.length) {
      if (cur < closeIdx) {
        const w = flatWidth(cur, closeIdx);
        if (!hasForced(cur, closeIdx - 1) && curCol() + w + extra <= WIDTH) {
          emitThrough(closeIdx);
          return;
        }
        indent++;
        while (cur < closeIdx) {
          safeNewline(cur, tokens[cur].blankBefore);
          emitToken(cur, true);
        }
        indent--;
        safeNewline(closeIdx, false);
      }
      emitThrough(closeIdx);
      return;
    }

    const fits = !forceMulti && !hasForced(openIdx + 1, closeIdx) &&
      curCol() + flatWidth(openIdx + 1, closeIdx) + extra <= WIDTH;
    if (fits) {
      emitThrough(closeIdx);
      return;
    }

    indent++;
    if (packSimple) {
      safeNewline(codeStart(items[0]), false);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const s = codeStart(it);
        const e = codeEnd(it);
        const nextComma = i + 1 < items.length ? e + 1 : e;
        const itemW = flatWidth(s, nextComma);
        if (i > 0 && curCol() + 1 + itemW > WIDTH) {
          safeNewline(s, false);
        }
        emitUntil(s);
        visit(it);
        if (cur <= e) emitThrough(e);
        if (cur < closeIdx && tokens[cur].kind === K.CommaToken) emitToken(cur, false);
      }
      indent--;
      safeNewline(closeIdx, false);
      emitThrough(closeIdx);
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const s = codeStart(it);
      const e = codeEnd(it);
      const blank = i > 0 && s < N && tokens[s].blankBefore;
      const hadLead = emitLeadingComments(s, blank);
      if (curLine.length > 0 || (blank && !hadLead)) {
        safeNewline(s, blank && !hadLead);
      }
      emitUntil(s);
      visit(it);
      if (cur <= e) emitThrough(e);
      if (cur < closeIdx && tokens[cur].kind === K.CommaToken) {
        emitToken(cur, false);
        emitTrailingComment(cur - 1);
      } else {
        emitTrailingComment(e);
      }
    }
    while (cur < closeIdx) {
      safeNewline(cur, tokens[cur].blankBefore);
      emitToken(cur, true);
    }
    indent--;
    safeNewline(closeIdx, false);
    emitThrough(closeIdx);
  };

  /** Collect flattened call/member chain without splitting a bare obj.fn() head. */
  const collectCallChain = node => {
    const steps = [];
    let head = node;
    while (head) {
      if (head.kind === K.CallExpression && head.expression) {
        const ex = head.expression;
        if (ex.kind === K.PropertyAccessExpression) {
          const dotIdx = firstTokAt(ast.skipTrivia(text, ex.expression.end));
          steps.push({ dotIdx, propNode: ex, callNode: head });
          head = ex.expression;
          continue;
        }
      }
      break;
    }
    if (steps.length < 2) return null;
    steps.reverse();
    // Keep obj.fn(...) together when head is a bare identifier (e.g. Math.round(...)).
    if (
      head.kind === K.Identifier &&
      steps.length >= 2 &&
      steps[0].callNode
    ) {
      const first = steps.shift();
      return { root: first.callNode, steps };
    }
    return { root: head, steps };
  };

  const emitCallArgs = callNode => {
    const args = callNode.arguments || [];
    const eEnd = callNode.typeArguments?.length
      ? callNode.typeArguments.end
      : callNode.expression.end;
    let openIdx = firstTokAt(ast.skipTrivia(text, eEnd));
    while (openIdx < N && tokens[openIdx].kind !== K.OpenParenToken && openIdx <= codeEnd(callNode)) {
      openIdx++;
    }
    const closeIdx = codeEnd(callNode);
    if (openIdx >= closeIdx || tokens[openIdx]?.kind !== K.OpenParenToken) {
      emitThrough(closeIdx);
      return;
    }
    if (args.length === 0) {
      emitThrough(closeIdx);
      return;
    }
    if (!hasForced(openIdx, closeIdx) && curCol() + flatWidth(openIdx, closeIdx) + 1 <= WIDTH) {
      emitThrough(closeIdx);
      return;
    }
    // Hug trailing callback/object/array argument when prefix arguments are short.
    const last = args[args.length - 1];
    const lastStart = codeStart(last);
    const prefixWArgs = flatWidth(openIdx, lastStart - 1);
    if (
      isHugArg(last) &&
      args.length <= 3 &&
      !hasForced(openIdx, lastStart - 1) &&
      curCol() + prefixWArgs <= WIDTH - 20
    ) {
      emitUntil(lastStart);
      visit(last);
      emitThrough(closeIdx);
      return;
    }
    emitDelimitedList(args, openIdx, closeIdx, true, false, 1);
  };

  const isLogicalOp = k =>
    k === K.AmpersandAmpersandToken ||
    k === K.BarBarToken ||
    k === K.QuestionQuestionToken;

  const isAssignOp = k =>
    k >= K.FirstAssignment && k <= K.LastAssignment;

  const flattenLogical = (node, opKind, out) => {
    if (
      node.kind === K.BinaryExpression &&
      node.operatorToken &&
      node.operatorToken.kind === opKind
    ) {
      flattenLogical(node.left, opKind, out);
      out.push({ opIdx: codeStart(node.operatorToken), rhs: node.right });
    } else {
      out.push({ opIdx: -1, rhs: node });
    }
  };

  const visitBlock = node => {
    const openIdx = codeStart(node);
    const closeIdx = codeEnd(node);
    emitThrough(openIdx);
    const stmts = node.statements || [];
    if (stmts.length === 0) {
      if (cur < closeIdx) {
        if (!hasForced(cur, closeIdx - 1) && curLine.length + flatWidth(cur, closeIdx) <= WIDTH) {
          emitThrough(closeIdx);
          return;
        }
        indent++;
        while (cur < closeIdx) {
          safeNewline(cur, tokens[cur].blankBefore);
          emitToken(cur, true);
        }
        indent--;
        safeNewline(closeIdx, false);
      }
      emitThrough(closeIdx);
      return;
    }
    indent++;
    emitStatementList(stmts, closeIdx);
    indent--;
    safeNewline(closeIdx, false);
    emitThrough(closeIdx);
  };

  const visit = node => {
    if (!node) return;
    if (
      node.kind === K.AsExpression &&
      node.type &&
      node.expression &&
      node.type.pos < node.expression.pos
    ) {
      visit(node.expression);
      return;
    }
    const k = node.kind;
    if (k === K.SourceFile) {
      emitStatementList(node.statements || [], N);
      return;
    }
    const lo = codeStart(node);
    const hi = codeEnd(node);
    if (lo > hi || lo >= N) return;
    if (cur < lo) emitUntil(lo);

    if (k === K.Block) {
      visitBlock(node);
      return;
    }

    if (k === K.SwitchStatement) {
      const exprStart = codeStart(node.expression);
      const exprEnd = codeEnd(node.expression);
      emitUntil(exprStart);
      visit(node.expression);
      let openIdx = exprEnd + 1;
      while (openIdx <= hi && tokens[openIdx].kind !== K.OpenBraceToken) openIdx++;
      emitThrough(openIdx);
      const clauses = node.caseBlock ? node.caseBlock.clauses || [] : [];
      indent++;
      for (const cl of clauses) {
        const cs = codeStart(cl);
        emitLeadingComments(cs, cs < N && tokens[cs].blankBefore);
        safeNewline(cs, false);
        let colonIdx = cs;
        const bodyEnd = cl.statements?.length ? codeStart(cl.statements[0]) : codeEnd(cl) + 1;
        while (colonIdx < bodyEnd && tokens[colonIdx].kind !== K.ColonToken) colonIdx++;
        emitThrough(colonIdx);
        emitTrailingComment(colonIdx);
        if (cl.statements?.length === 1 && cl.statements[0].kind === K.Block) {
          visit(cl.statements[0]);
        } else if (cl.statements?.length) {
          indent++;
          emitStatementList(cl.statements, -1);
          indent--;
        }
      }
      while (cur < hi) {
        safeNewline(cur, tokens[cur].blankBefore);
        emitToken(cur, true);
      }
      indent--;
      safeNewline(hi, false);
      emitThrough(hi);
      return;
    }

    if (k === K.IfStatement) {
      const condStart = codeStart(node.expression);
      const condEnd = codeEnd(node.expression);
      let openP = condStart - 1;
      while (openP >= lo && tokens[openP].kind !== K.OpenParenToken) openP--;
      let closeP = condEnd + 1;
      while (closeP <= hi && tokens[closeP].kind !== K.CloseParenToken) closeP++;
      emitUntil(openP + 1);
      const condLine0 = lines.length;
      if (!hasForced(condStart, closeP) && curCol() + flatWidth(condStart, closeP) + 2 <= WIDTH) {
        emitThrough(closeP);
      } else {
        indent++;
        safeNewline(condStart, false);
        visit(node.expression);
        indent--;
        safeNewline(closeP, false);
        emitThrough(closeP);
      }
      const condMulti = lines.length > condLine0;
      const thenSt = node.thenStatement;
      const thenStart = codeStart(thenSt);
      const thenEnd = codeEnd(thenSt);
      if (thenSt.kind === K.Block) {
        emitUntil(thenStart);
        visitBlock(thenSt);
      } else {
        const simple =
          !condMulti &&
          !node.elseStatement &&
          thenSt.kind !== K.IfStatement &&
          thenSt.kind !== K.ForStatement &&
          thenSt.kind !== K.ForInStatement &&
          thenSt.kind !== K.ForOfStatement &&
          thenSt.kind !== K.WhileStatement &&
          !hasForced(thenStart, thenEnd) &&
          curCol() + 1 + flatWidth(thenStart, thenEnd) <= WIDTH;
        if (simple) {
          emitUntil(thenStart);
          visit(thenSt);
          emitThrough(thenEnd);
        } else {
          indent++;
          emitLeadingComments(thenStart, false);
          safeNewline(thenStart, false);
          visit(thenSt);
          emitThrough(thenEnd);
          emitTrailingComment(thenEnd);
          indent--;
        }
      }
      if (node.elseStatement) {
        const elSt = node.elseStatement;
        const elStart = codeStart(elSt);
        let elseTok = thenEnd + 1;
        while (elseTok < elStart && tokens[elseTok].kind !== K.ElseKeyword) elseTok++;
        if (thenSt.kind !== K.Block) {
          emitLeadingComments(elseTok, false);
          safeNewline(elseTok, false);
        } else {
          emitUntil(elseTok);
        }
        emitToken(elseTok, false);
        if (elSt.kind === K.Block || elSt.kind === K.IfStatement) {
          emitUntil(elStart);
          visit(elSt);
        } else {
          const elEnd = codeEnd(elSt);
          const simple =
            !hasForced(elStart, elEnd) &&
            curCol() + 1 + flatWidth(elStart, elEnd) <= WIDTH;
          if (simple) {
            emitUntil(elStart);
            visit(elSt);
            emitThrough(elEnd);
          } else {
            indent++;
            emitLeadingComments(elStart, false);
            safeNewline(elStart, false);
            visit(elSt);
            emitThrough(elEnd);
            indent--;
          }
        }
      }
      return;
    }

    if (
      k === K.ForStatement ||
      k === K.ForInStatement ||
      k === K.ForOfStatement ||
      k === K.WhileStatement
    ) {
      const body = node.statement;
      const bodyStart = codeStart(body);
      const bodyEnd = codeEnd(body);
      let closeP = bodyStart - 1;
      while (closeP >= lo && tokens[closeP].kind !== K.CloseParenToken) closeP--;
      if (!hasForced(lo, closeP) && curLine.length + flatWidth(lo, closeP) <= WIDTH) {
        emitThrough(closeP);
      } else {
        let openP = lo;
        while (openP < closeP && tokens[openP].kind !== K.OpenParenToken) openP++;
        emitThrough(openP);
        indent++;
        safeNewline(openP + 1, false);
        while (cur < closeP) {
          emitToken(cur, false);
          if (tokens[cur - 1].kind === K.SemicolonToken && cur < closeP) {
            safeNewline(cur, false);
          }
        }
        indent--;
        safeNewline(closeP, false);
        emitThrough(closeP);
      }
      if (body.kind === K.Block) {
        emitUntil(bodyStart);
        visitBlock(body);
      } else if (
        !hasForced(bodyStart, bodyEnd) &&
        curLine.length + 1 + flatWidth(bodyStart, bodyEnd) <= WIDTH
      ) {
        emitUntil(bodyStart);
        visit(body);
        emitThrough(bodyEnd);
      } else {
        indent++;
        emitLeadingComments(bodyStart, false);
        safeNewline(bodyStart, false);
        visit(body);
        emitThrough(bodyEnd);
        indent--;
      }
      return;
    }

    if (k === K.DoStatement) {
      visit(node.statement);
      emitThrough(hi);
      return;
    }

    if (k === K.TryStatement) {
      visit(node.tryBlock);
      if (node.catchClause) {
        const cs = codeStart(node.catchClause);
        emitUntil(cs);
        visit(node.catchClause.block);
      }
      if (node.finallyBlock) {
        const fs = codeStart(node.finallyBlock);
        emitUntil(fs);
        visitBlock(node.finallyBlock);
      }
      return;
    }

    if (k === K.LabeledStatement) {
      const stStart = codeStart(node.statement);
      emitUntil(stStart);
      visit(node.statement);
      return;
    }

    if (k === K.VariableStatement) {
      visit(node.declarationList);
      emitThrough(hi);
      return;
    }

    if (k === K.VariableDeclarationList) {
      const decls = node.declarations || [];
      if (decls.length <= 1) {
        if (decls.length === 1) visit(decls[0]);
        emitThrough(hi);
        return;
      }
      visit(decls[0]);
      indent++;
      for (let i = 1; i < decls.length; i++) {
        const ds = codeStart(decls[i]);
        while (cur < ds && tokens[cur].kind !== K.CommaToken) emitToken(cur, false);
        if (cur < ds && tokens[cur].kind === K.CommaToken) {
          emitToken(cur, false);
          emitTrailingComment(cur - 1);
        }
        const hadLead = emitLeadingComments(ds, false);
        if (curLine.length > 0 && !hadLead) safeNewline(ds, false);
        else if (curLine.length > 0 && hadLead && tokens[cur - 1]?.kind === K.MultiLineCommentTrivia) {
          safeNewline(ds, false);
        }
        visit(decls[i]);
      }
      indent--;
      return;
    }

    if (k === K.VariableDeclaration) {
      if (node.name) visit(node.name);
      if (!node.initializer) {
        emitThrough(hi);
        return;
      }
      const init = unwrapJsDoc(node.initializer);
      const initStart = codeStart(node.initializer);
      const initEnd = codeEnd(node.initializer);
      let eqIdx = initStart - 1;
      while (eqIdx >= lo && tokens[eqIdx].kind !== K.EqualsToken) eqIdx--;
      if (eqIdx >= lo) {
        emitThrough(eqIdx);
        const initK = init.kind;
        const startsOwn =
          initK === K.ObjectLiteralExpression ||
          initK === K.ArrayLiteralExpression ||
          initK === K.ArrowFunction ||
          initK === K.FunctionExpression ||
          initK === K.ClassExpression ||
          initK === K.CallExpression ||
          initK === K.NewExpression ||
          (initK === K.ParenthesizedExpression &&
            (unwrapJsDoc(init.expression).kind === K.ObjectLiteralExpression ||
              unwrapJsDoc(init.expression).kind === K.ArrayLiteralExpression));
        if (
          !startsOwn &&
          curCol() + 1 + flatWidth(initStart, initEnd) + 1 > WIDTH &&
          !isJsDocCastComment(tokens[cur], tokens[cur + 1])
        ) {
          indent++;
          safeNewline(cur, false);
          visit(node.initializer);
          indent--;
          return;
        }
      }
      visit(node.initializer);
      return;
    }

    if (
      k === K.FunctionDeclaration ||
      k === K.FunctionExpression ||
      k === K.MethodDeclaration ||
      k === K.Constructor ||
      k === K.GetAccessor ||
      k === K.SetAccessor
    ) {
      const params = node.parameters || [];
      if (params.length > 0) {
        let openP = codeStart(params[0]) - 1;
        while (openP >= lo && tokens[openP].kind !== K.OpenParenToken) openP--;
        let closeP = codeEnd(params[params.length - 1]) + 1;
        while (closeP <= hi && tokens[closeP].kind !== K.CloseParenToken) closeP++;
        if (openP >= lo && closeP <= hi && tokens[openP].kind === K.OpenParenToken) {
          emitDelimitedList(params, openP, closeP, false, false, 2);
        }
      }
      if (node.body) {
        emitUntil(codeStart(node.body));
        visit(node.body);
      } else {
        emitThrough(hi);
      }
      return;
    }

    if (k === K.ArrowFunction) {
      const params = node.parameters || [];
      const arrowIdx = codeStart(node.equalsGreaterThanToken);
      if (params.length > 0) {
        let openP = codeStart(params[0]) - 1;
        while (openP >= lo && tokens[openP].kind !== K.OpenParenToken) openP--;
        let closeP = arrowIdx - 1;
        while (closeP > openP && tokens[closeP].kind !== K.CloseParenToken) closeP--;
        if (openP >= lo && closeP > openP && tokens[openP].kind === K.OpenParenToken) {
          emitDelimitedList(params, openP, closeP, false, false, 5);
        }
      }
      emitThrough(arrowIdx);
      const body = unwrapJsDoc(node.body);
      if (body.kind === K.Block) {
        emitUntil(codeStart(body));
        visitBlock(body);
        return;
      }
      const bStart = codeStart(node.body);
      const bEnd = codeEnd(node.body);
      if (!hasForced(bStart, bEnd) && curCol() + 1 + flatWidth(bStart, bEnd) + 1 <= WIDTH) {
        emitThrough(bEnd);
        return;
      }
      const bk = body.kind;
      if (bk === K.ObjectLiteralExpression || bk === K.ArrayLiteralExpression) {
        emitUntil(bStart);
        visit(node.body);
        return;
      }
      if (
        bk === K.ParenthesizedExpression &&
        (unwrapJsDoc(body.expression).kind === K.ObjectLiteralExpression ||
          unwrapJsDoc(body.expression).kind === K.ArrayLiteralExpression)
      ) {
        emitUntil(bStart);
        visit(node.body);
        return;
      }
      indent++;
      safeNewline(cur, false);
      visit(node.body);
      indent--;
      return;
    }

    if (
      k === K.ClassDeclaration ||
      k === K.ClassExpression ||
      k === K.InterfaceDeclaration ||
      k === K.EnumDeclaration
    ) {
      const members = node.members || [];
      let openB = lo;
      while (openB <= hi && tokens[openB].kind !== K.OpenBraceToken) openB++;
      if (openB >= hi) {
        emitThrough(hi);
        return;
      }
      emitThrough(openB);
      if (members.length === 0) {
        emitThrough(hi);
        return;
      }
      indent++;
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const ms = codeStart(m);
        const me = codeEnd(m);
        const prevM = i > 0 ? members[i - 1] : null;
        const wantBlank =
          i > 0 &&
          ((ms < N && tokens[ms].blankBefore) ||
            m.kind === K.MethodDeclaration ||
            m.kind === K.Constructor ||
            (prevM && (prevM.kind === K.MethodDeclaration || prevM.kind === K.Constructor)));
        const hadLead = emitLeadingComments(ms, wantBlank);
        if (curLine.length > 0 || (wantBlank && !hadLead)) {
          safeNewline(ms, wantBlank && !hadLead);
        }
        visit(m);
        if (cur <= me) emitThrough(me);
        if (cur < hi && tokens[cur].kind === K.CommaToken) emitToken(cur, false);
        emitTrailingComment(cur - 1);
      }
      while (cur < hi) {
        safeNewline(cur, tokens[cur].blankBefore);
        emitToken(cur, true);
      }
      indent--;
      safeNewline(hi, false);
      emitThrough(hi);
      return;
    }

    if (k === K.ModuleDeclaration && node.body) {
      emitUntil(codeStart(node.body));
      visit(node.body);
      return;
    }

    if (k === K.ModuleBlock) {
      visitBlock(node);
      return;
    }

    if (k === K.ObjectLiteralExpression) {
      const props = node.properties || [];
      const hasMultiProp = props.some(
        p =>
          p.kind === K.MethodDeclaration ||
          p.kind === K.GetAccessor ||
          p.kind === K.SetAccessor ||
          (p.initializer &&
            (p.initializer.kind === K.ArrowFunction ||
              p.initializer.kind === K.FunctionExpression) &&
            p.initializer.body?.kind === K.Block)
      );
      const forceMulti =
        props.length > 6 ||
        hasMultiProp ||
        (props.length >= 3 && tokens[hi].line > tokens[lo].line && flatWidth(lo, hi) > 65);
      emitDelimitedList(props, lo, hi, forceMulti, false);
      return;
    }

    if (k === K.PropertyAssignment) {
      if (!node.initializer) {
        emitThrough(hi);
        return;
      }
      const is = codeStart(node.initializer);
      emitUntil(is);
      visit(node.initializer);
      return;
    }

    if (k === K.ArrayLiteralExpression) {
      const elems = node.elements || [];
      const allSimple =
        elems.length > 6 &&
        elems.every(el => {
          if (!isSimpleLiteral(el)) return false;
          const es = codeStart(el);
          const ee = codeEnd(el);
          return !hasForced(es, ee) && flatWidth(es, ee) <= 22;
        });
      let hasInnerComment = false;
      if (allSimple) {
        for (let j = lo + 1; j < hi; j++) {
          if (tokens[j].isComment) {
            hasInnerComment = true;
            break;
          }
        }
      }
      emitDelimitedList(elems, lo, hi, false, allSimple && !hasInnerComment);
      return;
    }

    if (k === K.ObjectBindingPattern || k === K.NamedImports || k === K.NamedExports) {
      const elems = node.elements || [];
      emitDelimitedList(elems, lo, hi, false, false);
      return;
    }

    if (k === K.ArrayBindingPattern) {
      const elems = node.elements || [];
      emitDelimitedList(elems, lo, hi, false, false);
      return;
    }

    if (k === K.CallExpression || k === K.NewExpression) {
      if (!hasForced(lo, hi) && curCol() + flatWidth(lo, hi) + 1 <= WIDTH) {
        emitThrough(hi);
        return;
      }
      if (k === K.CallExpression) {
        const chain = collectCallChain(node);
        if (chain) {
          visit(chain.root);
          indent++;
          for (const st of chain.steps) {
            safeNewline(st.dotIdx, false);
            emitUntil(st.dotIdx);
            const propEnd = codeEnd(st.propNode);
            emitThrough(propEnd);
            emitCallArgs(st.callNode);
          }
          indent--;
          return;
        }
      }
      visit(node.expression);
      emitCallArgs(node);
      return;
    }

    if (k === K.ConditionalExpression) {
      if (!hasForced(lo, hi) && curCol() + flatWidth(lo, hi) + 1 <= WIDTH) {
        emitThrough(hi);
        return;
      }
      const chain = [];
      let c = node;
      while (c && c.kind === K.ConditionalExpression) {
        chain.push({
          cond: c.condition,
          qIdx: codeStart(c.questionToken),
          whenTrue: c.whenTrue,
          cIdx: codeStart(c.colonToken),
        });
        c = c.whenFalse;
      }
      visit(chain[0].cond);
      indent++;
      for (let i = 0; i < chain.length; i++) {
        const br = chain[i];
        emitUntil(br.qIdx);
        safeNewline(br.qIdx, false);
        emitToken(br.qIdx, false);
        visit(br.whenTrue);
        emitUntil(br.cIdx);
        safeNewline(br.cIdx, false);
        emitToken(br.cIdx, false);
        if (i + 1 < chain.length) {
          visit(chain[i + 1].cond);
        } else {
          visit(c);
        }
      }
      indent--;
      return;
    }

    if (k === K.BinaryExpression) {
      if (!hasForced(lo, hi) && curCol() + flatWidth(lo, hi) + 1 <= WIDTH) {
        emitThrough(hi);
        return;
      }
      const opK = node.operatorToken.kind;
      if (isLogicalOp(opK)) {
        const parts = [];
        flattenLogical(node, opK, parts);
        visit(parts[0].rhs);
        indent++;
        for (let i = 1; i < parts.length; i++) {
          emitThrough(parts[i].opIdx);
          safeNewline(cur, false);
          visit(parts[i].rhs);
        }
        indent--;
        return;
      }
      if (isAssignOp(opK)) {
        const opIdx = codeStart(node.operatorToken);
        visit(node.left);
        emitThrough(opIdx);
        const r = unwrapJsDoc(node.right);
        const rk = r.kind;
        const startsOwn =
          rk === K.ObjectLiteralExpression ||
          rk === K.ArrayLiteralExpression ||
          rk === K.ArrowFunction ||
          rk === K.FunctionExpression ||
          rk === K.CallExpression ||
          rk === K.NewExpression;
        if (!startsOwn && curCol() + 1 + flatWidth(codeStart(node.right), hi) + 1 > WIDTH) {
          indent++;
          safeNewline(cur, false);
          visit(node.right);
          indent--;
          return;
        }
        visit(node.right);
        return;
      }
      const opIdx = codeStart(node.operatorToken);
      visit(node.left);
      emitThrough(opIdx);
      const rStart = codeStart(node.right);
      if (curCol() + 1 + flatWidth(rStart, hi) + 1 > WIDTH) {
        indent++;
        safeNewline(cur, false);
        visit(node.right);
        indent--;
      } else {
        visit(node.right);
      }
      return;
    }

    if (k === K.ParenthesizedExpression) {
      if (!hasForced(lo, hi) && curCol() + flatWidth(lo, hi) + 1 <= WIDTH) {
        emitThrough(hi);
        return;
      }
      const inner = unwrapJsDoc(node.expression);
      const ek = inner.kind;
      if (
        ek === K.ObjectLiteralExpression ||
        ek === K.ArrayLiteralExpression ||
        ek === K.FunctionExpression ||
        ek === K.ArrowFunction ||
        ek === K.ClassExpression
      ) {
        emitThrough(lo);
        visit(node.expression);
        emitThrough(hi);
        return;
      }
      emitThrough(lo);
      indent++;
      safeNewline(cur, false);
      visit(node.expression);
      indent--;
      safeNewline(hi, false);
      emitThrough(hi);
      return;
    }

    if (k === K.ReturnStatement || k === K.ThrowStatement) {
      if (node.expression) {
        emitUntil(codeStart(node.expression));
        visit(node.expression);
      }
      emitThrough(hi);
      return;
    }

    if (k === K.ExpressionStatement) {
      visit(node.expression);
      emitThrough(hi);
      return;
    }

    if (k === K.ExportAssignment) {
      emitUntil(codeStart(node.expression));
      visit(node.expression);
      emitThrough(hi);
      return;
    }

    if (k === K.ImportDeclaration || k === K.ExportDeclaration) {
      if (!hasForced(lo, hi) && curLine.length + flatWidth(lo, hi) <= WIDTH) {
        emitThrough(hi);
        return;
      }
      node.forEachChild(visit);
      emitThrough(hi);
      return;
    }

    if (k === K.TemplateExpression || k === K.NoSubstitutionTemplateLiteral) {
      emitThrough(hi);
      return;
    }

    if (k === K.JsxElement || k === K.JsxSelfClosingElement || k === K.JsxFragment) {
      emitThrough(hi);
      return;
    }

    // Generic fallback: visit children in order and emit remaining tokens.
    if (!hasForced(lo, hi) && curLine.length + flatWidth(lo, hi) <= WIDTH) {
      emitThrough(hi);
      return;
    }
    node.forEachChild(visit);
    if (cur <= hi) emitThrough(hi);
  };

  visit(tree);

  // Drain any trailing comments at EOF.
  while (cur < N) {
    const t = tokens[cur];
    if (curLine.length > 0 && t.nlBefore) safeNewline(cur, t.blankBefore);
    emitToken(cur, true);
  }
  if (curLine.length > 0) flushLine();
  if (lines.length === 0) {
    lines.push('');
    from.push(0);
  }

  // Build fold ranges: function bodies, classes, objects, arrays, block comments, imports.
  const foldSet = new Set();
  const folds = [];
  const addFold = (a, b) => {
    if (a >= 0 && b > a && b < lines.length) {
      const key = a * 1000000 + b;
      if (!foldSet.has(key)) {
        foldSet.add(key);
        folds.push([a, b]);
      }
    }
  };

  for (const n of meta.foldNodes) {
    const lo = codeStart(n);
    const hi = codeEnd(n);
    if (lo <= hi && lo < N && hi < N) {
      addFold(tokFmtLine[lo], tokFmtEndLine[hi]);
    }
  }
  for (let i = 0; i < N; i++) {
    if (tokens[i].kind === K.MultiLineCommentTrivia) {
      addFold(tokFmtLine[i], tokFmtEndLine[i]);
    }
  }
  // Contiguous import declaration runs.
  const stmts = tree.statements || [];
  let impStart = -1;
  let impEnd = -1;
  for (const st of stmts) {
    if (st.kind === K.ImportDeclaration) {
      const lo = codeStart(st);
      const hi = codeEnd(st);
      if (lo <= hi && hi < N) {
        if (impStart < 0) impStart = tokFmtLine[lo];
        impEnd = tokFmtEndLine[hi];
      }
    } else if (impStart >= 0) {
      addFold(impStart, impEnd);
      impStart = -1;
      impEnd = -1;
    }
  }
  if (impStart >= 0) addFold(impStart, impEnd);
  folds.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  return { lines, from, folds, tokFmtLine, tokFmtEndLine };
}

/** Normalize tokens for the Law: ignore whitespace, join consecutive // comments. */
function normalizeTokens(tokens) {
  const K = ast.SyntaxKind;
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t.kind === K.SingleLineCommentTrivia) {
      const chunks = [];
      while (i < tokens.length && tokens[i].kind === K.SingleLineCommentTrivia) {
        const body = tokens[i].text.slice(2).trim().replace(/\s+/g, ' ');
        if (body) chunks.push(body);
        i++;
      }
      out.push({ kind: K.SingleLineCommentTrivia, text: chunks.join(' ') });
    } else if (t.kind === K.MultiLineCommentTrivia) {
      out.push({
        kind: K.MultiLineCommentTrivia,
        text: t.text.replace(/\s+/g, ' '),
      });
      i++;
    } else {
      out.push({ kind: t.kind, text: t.text });
      i++;
    }
  }
  return out;
}

/** Verify both AST shape equality and normalized token stream equality. */
function verifyJS(outText, ext, srcTree, srcTokens) {
  const K = ast.SyntaxKind;
  const isJsx = JSX_EXTS.has(ext);
  return parseMod.withTree(outText, ext, outTree => {
    if (outTree.flags & ast.NodeFlags.ThisNodeOrAnySubNodesHasError) {
      return { ok: false, reason: 'Formatted output has a syntax error' };
    }

    // Check AST shape (same node kinds and child structure).
    let mismatch = '';
    const kidsOf = n => {
      const list = [];
      if (n.kind === K.AsExpression && n.type && n.expression && n.type.pos < n.expression.pos) {
        list.push(n.expression);
        return list;
      }
      n.forEachChild(c => list.push(c));
      return list;
    };
    const cmp = (a, b) => {
      if (mismatch) return;
      if (a.kind !== b.kind) {
        mismatch =
          'AST kind mismatch: ' +
          ast.formatSyntaxKind(a.kind) +
          ' vs ' +
          ast.formatSyntaxKind(b.kind);
        return;
      }
      const ka = kidsOf(a);
      const kb = kidsOf(b);
      if (ka.length !== kb.length) {
        mismatch =
          'AST child count mismatch in ' +
          ast.formatSyntaxKind(a.kind) +
          ': ' +
          ka.length +
          ' vs ' +
          kb.length;
        return;
      }
      for (let i = 0; i < ka.length; i++) cmp(ka[i], kb[i]);
    };
    cmp(srcTree, outTree);
    if (mismatch) return { ok: false, reason: mismatch };

    // Check exact token stream with same scanner.
    const outMeta = analyzeTree(outText, outTree);
    const { tokens: outTokens } = scanJS(outText, outMeta, isJsx);
    const a = normalizeTokens(srcTokens);
    const b = normalizeTokens(outTokens);
    if (a.length !== b.length) {
      return {
        ok: false,
        reason: 'Token count mismatch: ' + a.length + ' vs ' + b.length,
      };
    }
    for (let i = 0; i < a.length; i++) {
      if (a[i].kind !== b[i].kind || a[i].text !== b[i].text) {
        return {
          ok: false,
          reason:
            'Token mismatch at #' +
            i +
            ': ' +
            JSON.stringify(a[i].text.slice(0, 40)) +
            ' vs ' +
            JSON.stringify(b[i].text.slice(0, 40)),
        };
      }
    }
    return { ok: true, reason: '' };
  });
}

/** Map parse.mjs parts() tree into formatted line ranges { from, to }. */
function mapRegions(text, ext, tokens, tokFmtLine, tokFmtEndLine, fromMap, lineCount) {
  const tree = parseMod.parts(text, ext);
  if (!tree) return null;
  const N = tokens.length;

  const firstAt = pos => {
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tokens[mid].start < pos) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const lastAt = end => {
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tokens[mid].end <= end) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  };
  const fallbackLine = srcLine => {
    let lo = 0;
    let hi = fromMap.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (fromMap[mid] < srcLine) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const mapList = list =>
    list.map(p => {
      const lo = firstAt(p.start);
      const hi = lastAt(p.end);
      let f;
      let t;
      if (lo <= hi && lo < N && hi >= 0) {
        f = tokFmtLine[lo];
        t = tokFmtEndLine[hi] + 1;
      } else {
        f = fallbackLine(p.line);
        t = Math.max(f + 1, fallbackLine(p.endLine));
      }
      f = Math.max(0, Math.min(lineCount, f));
      t = Math.max(f, Math.min(lineCount, t));
      return {
        ...p,
        from: f,
        to: t,
        parts: p.parts && p.parts.length ? mapList(p.parts) : [],
      };
    });

  return mapList(tree);
}

function formatJS(text, ext) {
  if (!parseMod || !ast || !scannerMod) return null;
  const isJsx = JSX_EXTS.has(ext);
  let res;
  try {
    res = parseMod.withTree(text, ext, tree => {
      if (tree.flags & ast.NodeFlags.ThisNodeOrAnySubNodesHasError) {
        return fail('Syntax error in source');
      }
      const meta = analyzeTree(text, tree);
      const { tokens, starts } = scanJS(text, meta, isJsx);
      const built = emitJS(text, tree, tokens, starts, meta);
      const outText = built.lines.join('\n');
      const check = verifyJS(outText, ext, tree, tokens);
      if (!check.ok) return fail(check.reason);
      return { built, tokens };
    });
  } catch (err) {
    return fail('Parse failed: ' + (err && err.message ? err.message : String(err)));
  }
  if (!res || res.ok === false) return res;

  const { built, tokens } = res;
  const regions = mapRegions(
    text,
    ext,
    tokens,
    built.tokFmtLine,
    built.tokFmtEndLine,
    built.from,
    built.lines.length
  );
  return {
    lines: built.lines,
    from: built.from,
    folds: built.folds,
    regions,
    ok: true,
    reason: '',
  };
}

// ========================================================================= CSS

const CSS_COMMENT = 1;
const CSS_STRING = 2;
const CSS_URL = 3;
const CSS_PUNCT = 4;
const CSS_ATOM = 5;

function scanCSS(text) {
  const tokens = [];
  const len = text.length;
  let i = 0;
  let line = 0;
  let nlCount = 0;
  let unclosed = false;

  const advLine = (fromIdx, toIdx) => {
    for (let k = fromIdx; k < toIdx; k++) {
      if (text.charCodeAt(k) === 10) line++;
    }
  };

  while (i < len) {
    const ch = text.charCodeAt(i);
    if (ch === 10 || ch === 13) {
      if (ch === 13 && text.charCodeAt(i + 1) === 10) i++;
      line++;
      nlCount++;
      i++;
      continue;
    }
    if (ch <= 32) {
      i++;
      continue;
    }
    const start = i;
    const startLine = line;
    const blankBefore = nlCount >= 2;
    const nlBefore = nlCount >= 1;
    nlCount = 0;

    if (ch === 47 && text.charCodeAt(i + 1) === 42) {
      const close = text.indexOf('*/', i + 2);
      if (close < 0) {
        unclosed = true;
        break;
      }
      i = close + 2;
      advLine(start, i);
      tokens.push({
        kind: CSS_COMMENT,
        text: text.slice(start, i),
        line: startLine,
        endLine: line,
        blankBefore,
        nlBefore,
      });
      continue;
    }

    if (ch === 34 || ch === 39) {
      const q = ch;
      i++;
      while (i < len && text.charCodeAt(i) !== q) {
        if (text.charCodeAt(i) === 92 && i + 1 < len) i++;
        if (text.charCodeAt(i) === 10) line++;
        i++;
      }
      if (i >= len) {
        unclosed = true;
        break;
      }
      i++;
      tokens.push({
        kind: CSS_STRING,
        text: text.slice(start, i),
        line: startLine,
        endLine: line,
        blankBefore,
        nlBefore,
      });
      continue;
    }

    // url(...)
    if (
      (ch === 117 || ch === 85) &&
      text.slice(i, i + 4).toLowerCase() === 'url('
    ) {
      i += 4;
      while (i < len && text.charCodeAt(i) <= 32) {
        if (text.charCodeAt(i) === 10) line++;
        i++;
      }
      const nextC = text.charCodeAt(i);
      if (nextC === 34 || nextC === 39) {
        i++;
        while (i < len && text.charCodeAt(i) !== nextC) {
          if (text.charCodeAt(i) === 92 && i + 1 < len) i++;
          if (text.charCodeAt(i) === 10) line++;
          i++;
        }
        if (i < len) i++;
        while (i < len && text.charCodeAt(i) !== 41) {
          if (text.charCodeAt(i) === 10) line++;
          i++;
        }
      } else {
        while (i < len && text.charCodeAt(i) !== 41) {
          if (text.charCodeAt(i) === 92 && i + 1 < len) i++;
          if (text.charCodeAt(i) === 10) line++;
          i++;
        }
      }
      if (i >= len) {
        unclosed = true;
        break;
      }
      i++;
      tokens.push({
        kind: CSS_URL,
        text: text.slice(start, i),
        line: startLine,
        endLine: line,
        blankBefore,
        nlBefore,
      });
      continue;
    }

    if (
      ch === 123 ||
      ch === 125 ||
      ch === 59 ||
      ch === 44 ||
      ch === 40 ||
      ch === 41
    ) {
      i++;
      tokens.push({
        kind: CSS_PUNCT,
        text: text[start],
        line: startLine,
        endLine: startLine,
        blankBefore,
        nlBefore,
      });
      continue;
    }

    // General CSS atom (preserve exact adjacency inside selectors & values).
    while (i < len) {
      const c = text.charCodeAt(i);
      if (
        c <= 32 ||
        c === 123 ||
        c === 125 ||
        c === 59 ||
        c === 44 ||
        c === 40 ||
        c === 41 ||
        c === 34 ||
        c === 39 ||
        (c === 47 && text.charCodeAt(i + 1) === 42)
      ) {
        break;
      }
      if (c === 92 && i + 1 < len) i++;
      i++;
    }
    if (i === start) i++;
    tokens.push({
      kind: CSS_ATOM,
      text: text.slice(start, i),
      line: startLine,
      endLine: startLine,
      blankBefore,
      nlBefore,
    });
  }

  return { tokens, lineCount: line + 1, unclosed };
}

function cssNeedsSpace(prev, next, srcText) {
  if (!prev || !next) return false;
  if (prev.kind === CSS_COMMENT || next.kind === CSS_COMMENT) return true;
  if (prev.text === '(' || next.text === ')') return false;
  if (next.text === ',' || next.text === ';') return false;
  if (prev.text === ',') return true;
  if (next.text === '{') return true;
  if (prev.kind === CSS_ATOM && next.text === '(') {
    // Preserve exact spacing before '(' (media queries vs function calls).
    return srcText ? true : false;
  }
  return true;
}

function formatCSS(text) {
  const scanned = scanCSS(text);
  if (scanned.unclosed) return fail('Unclosed CSS string, comment, or url');
  const toks = scanned.tokens;
  const N = toks.length;
  const lines = [];
  const from = [];
  const folds = [];
  const braceStack = [];
  let curLine = '';
  let curFrom = 0;
  let lastFrom = 0;
  let depth = 0;
  let parenDepth = 0;
  let prev = null;

  // Record whether source had whitespace between consecutive tokens for exact selector/func spacing.
  const hadSpace = new Uint8Array(N);
  let scanPos = 0;
  for (let i = 0; i < N; i++) {
    const idx = text.indexOf(toks[i].text, scanPos);
    if (i > 0 && idx > scanPos) hadSpace[i] = 1;
    scanPos = idx >= 0 ? idx + toks[i].text.length : scanPos;
  }

  const pushLine = (s, sl) => {
    const f = Math.max(lastFrom, Math.min(scanned.lineCount - 1, sl));
    lines.push(s);
    from.push(f);
    lastFrom = f;
  };
  const flush = () => {
    pushLine(curLine, curFrom);
    curLine = '';
    prev = null;
  };
  const newline = (blank = false) => {
    if (curLine.length > 0) flush();
    if (blank && lines.length > 0 && lines[lines.length - 1] !== '') {
      pushLine('', lastFrom);
    }
  };

  for (let i = 0; i < N; i++) {
    const t = toks[i];

    if (t.kind === CSS_COMMENT) {
      const standalone = curLine.length === 0 || t.nlBefore || parenDepth === 0;
      if (standalone && curLine.length > 0 && t.nlBefore) newline(t.blankBefore);
      else if (curLine.length === 0 && t.blankBefore) newline(true);
      const ind = INDENT.repeat(depth);
      const startL = lines.length;
      if (curLine.length === 0) {
        const parts = wrapBlockComment(t.text, ind, ind.length);
        curLine = ind + parts[0];
        curFrom = t.line;
        if (parts.length > 1) {
          flush();
          for (let j = 1; j < parts.length; j++) {
            pushLine(parts[j], Math.min(t.endLine, t.line + j));
          }
          folds.push([startL, lines.length - 1]);
        } else {
          flush();
        }
      } else {
        curLine += ' ' + t.text;
        prev = t;
      }
      continue;
    }

    if (t.text === '{') {
      if (curLine.length === 0) {
        curLine = INDENT.repeat(depth) + '{';
        curFrom = t.line;
      } else {
        curLine += ' {';
      }
      braceStack.push(lines.length);
      flush();
      depth++;
      continue;
    }

    if (t.text === '}') {
      if (curLine.length > 0) flush();
      depth = Math.max(0, depth - 1);
      const openL = braceStack.pop();
      const closeL = lines.length;
      pushLine(INDENT.repeat(depth) + '}', t.line);
      if (openL !== undefined && closeL > openL) folds.push([openL, closeL]);
      const nxt = toks[i + 1];
      if (depth === 0 && nxt && nxt.text !== '}') {
        pushLine('', lastFrom);
      }
      prev = null;
      continue;
    }

    if (t.text === ';' && parenDepth === 0) {
      if (curLine.length === 0) {
        curLine = INDENT.repeat(depth) + ';';
        curFrom = t.line;
      } else {
        curLine += ';';
      }
      flush();
      continue;
    }

    if (t.text === '(') parenDepth++;
    else if (t.text === ')') parenDepth = Math.max(0, parenDepth - 1);

    if (curLine.length === 0) {
      curLine = INDENT.repeat(depth) + t.text;
      curFrom = t.line;
      prev = t;
      continue;
    }

    const sp =
      t.text === ',' || t.text === ')' || (prev && prev.text === '(')
        ? false
        : prev && prev.text === ','
        ? true
        : hadSpace[i] === 1 && cssNeedsSpace(prev, t, true);

    if (t.text === ',' && parenDepth === 0 && depth === 0 && curLine.length > 75) {
      curLine += ',';
      flush();
      continue;
    }

    curLine += (sp ? ' ' : '') + t.text;
    prev = t;
  }

  if (curLine.length > 0) flush();
  if (braceStack.length !== 0 || parenDepth !== 0) {
    return fail('Unbalanced CSS braces or parentheses');
  }
  if (lines.length === 0) {
    lines.push('');
    from.push(0);
  }
  folds.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  // Verify token law for CSS.
  const outText = lines.join('\n');
  const outScan = scanCSS(outText);
  if (outScan.unclosed || outScan.tokens.length !== toks.length) {
    return fail('CSS token count mismatch');
  }
  for (let i = 0; i < N; i++) {
    const a = toks[i];
    const b = outScan.tokens[i];
    const at = a.kind === CSS_COMMENT ? a.text.replace(/\s+/g, ' ') : a.text;
    const bt = b.kind === CSS_COMMENT ? b.text.replace(/\s+/g, ' ') : b.text;
    if (a.kind !== b.kind || at !== bt) {
      return fail('CSS token mismatch at #' + i);
    }
  }

  return { lines, from, folds, regions: null, ok: true, reason: '' };
}

// ========================================================================= JSON

const J_LBRACE = 1;
const J_RBRACE = 2;
const J_LBRACK = 3;
const J_RBRACK = 4;
const J_COLON = 5;
const J_COMMA = 6;
const J_STR = 7;
const J_NUM = 8;
const J_LIT = 9;
const J_COMMENT = 10;

/** Fast typed-array JSON scanner + syntax check (zero per-token objects). */
function scanJSON(text) {
  const len = text.length;
  let cap = Math.max(64, len >> 2);
  let kinds = new Uint8Array(cap);
  let starts = new Int32Array(cap);
  let ends = new Int32Array(cap);
  let tLines = new Int32Array(cap);
  let count = 0;

  const grow = () => {
    cap <<= 1;
    const nk = new Uint8Array(cap);
    nk.set(kinds);
    kinds = nk;
    const ns = new Int32Array(cap);
    ns.set(starts);
    starts = ns;
    const ne = new Int32Array(cap);
    ne.set(ends);
    ends = ne;
    const nl = new Int32Array(cap);
    nl.set(tLines);
    tLines = nl;
  };
  const push = (k, s, e, ln) => {
    if (count >= cap) grow();
    kinds[count] = k;
    starts[count] = s;
    ends[count] = e;
    tLines[count] = ln;
    count++;
  };

  let i = 0;
  let line = 0;
  while (i < len) {
    const c = text.charCodeAt(i);
    if (c === 32 || c === 9 || c === 13) {
      i++;
      continue;
    }
    if (c === 10) {
      line++;
      i++;
      continue;
    }
    const s = i;
    if (c === 123) {
      push(J_LBRACE, s, ++i, line);
    } else if (c === 125) {
      push(J_RBRACE, s, ++i, line);
    } else if (c === 91) {
      push(J_LBRACK, s, ++i, line);
    } else if (c === 93) {
      push(J_RBRACK, s, ++i, line);
    } else if (c === 58) {
      push(J_COLON, s, ++i, line);
    } else if (c === 44) {
      push(J_COMMA, s, ++i, line);
    } else if (c === 34) {
      i++;
      while (i < len) {
        const ch = text.charCodeAt(i);
        if (ch === 34) break;
        if (ch < 32) return { ok: false, reason: 'Unescaped control char in JSON string' };
        if (ch === 92) {
          i++;
          if (i >= len) return { ok: false, reason: 'Unterminated escape in JSON string' };
        }
        i++;
      }
      if (i >= len) return { ok: false, reason: 'Unterminated JSON string' };
      push(J_STR, s, ++i, line);
    } else if (c === 45 || (c >= 48 && c <= 57)) {
      if (c === 45) i++;
      if (i >= len) return { ok: false, reason: 'Invalid JSON number' };
      if (text.charCodeAt(i) === 48) {
        i++;
      } else if (text.charCodeAt(i) >= 49 && text.charCodeAt(i) <= 57) {
        while (i < len && text.charCodeAt(i) >= 48 && text.charCodeAt(i) <= 57) i++;
      } else {
        return { ok: false, reason: 'Invalid JSON number' };
      }
      if (i < len && text.charCodeAt(i) === 46) {
        i++;
        const d0 = i;
        while (i < len && text.charCodeAt(i) >= 48 && text.charCodeAt(i) <= 57) i++;
        if (i === d0) return { ok: false, reason: 'Invalid JSON fraction' };
      }
      if (i < len && (text.charCodeAt(i) === 101 || text.charCodeAt(i) === 69)) {
        i++;
        if (i < len && (text.charCodeAt(i) === 43 || text.charCodeAt(i) === 45)) i++;
        const e0 = i;
        while (i < len && text.charCodeAt(i) >= 48 && text.charCodeAt(i) <= 57) i++;
        if (i === e0) return { ok: false, reason: 'Invalid JSON exponent' };
      }
      push(J_NUM, s, i, line);
    } else if (c === 47 && text.charCodeAt(i + 1) === 47) {
      while (i < len && text.charCodeAt(i) !== 10 && text.charCodeAt(i) !== 13) i++;
      push(J_COMMENT, s, i, line);
    } else if (c === 47 && text.charCodeAt(i + 1) === 42) {
      const close = text.indexOf('*/', i + 2);
      if (close < 0) return { ok: false, reason: 'Unterminated JSON block comment' };
      const startL = line;
      for (let k = i + 2; k < close + 2; k++) {
        if (text.charCodeAt(k) === 10) line++;
      }
      i = close + 2;
      push(J_COMMENT, s, i, startL);
    } else if (c === 116 && text.startsWith('true', i)) {
      i += 4;
      push(J_LIT, s, i, line);
    } else if (c === 102 && text.startsWith('false', i)) {
      i += 5;
      push(J_LIT, s, i, line);
    } else if (c === 110 && text.startsWith('null', i)) {
      i += 4;
      push(J_LIT, s, i, line);
    } else {
      return { ok: false, reason: 'Unexpected character in JSON at ' + i };
    }
  }
  return { ok: true, count, kinds, starts, ends, tLines, lineCount: line + 1 };
}

/** Validate JSON/JSONC token stream (allowing comments and trailing commas). */
function validateJSONTokens(sc) {
  const { count, kinds } = sc;
  let pos = 0;
  const skipC = () => {
    while (pos < count && kinds[pos] === J_COMMENT) pos++;
  };
  const parseVal = depth => {
    if (depth > 512) return false;
    skipC();
    if (pos >= count) return false;
    const k = kinds[pos];
    if (k === J_STR || k === J_NUM || k === J_LIT) {
      pos++;
      return true;
    }
    if (k === J_LBRACK) {
      pos++;
      skipC();
      if (pos < count && kinds[pos] === J_RBRACK) {
        pos++;
        return true;
      }
      while (pos < count) {
        if (!parseVal(depth + 1)) return false;
        skipC();
        if (pos >= count) return false;
        if (kinds[pos] === J_COMMA) {
          pos++;
          skipC();
          if (pos < count && kinds[pos] === J_RBRACK) {
            pos++;
            return true;
          }
        } else if (kinds[pos] === J_RBRACK) {
          pos++;
          return true;
        } else {
          return false;
        }
      }
      return false;
    }
    if (k === J_LBRACE) {
      pos++;
      skipC();
      if (pos < count && kinds[pos] === J_RBRACE) {
        pos++;
        return true;
      }
      while (pos < count) {
        skipC();
        if (pos >= count || kinds[pos] !== J_STR) return false;
        pos++;
        skipC();
        if (pos >= count || kinds[pos] !== J_COLON) return false;
        pos++;
        if (!parseVal(depth + 1)) return false;
        skipC();
        if (pos >= count) return false;
        if (kinds[pos] === J_COMMA) {
          pos++;
          skipC();
          if (pos < count && kinds[pos] === J_RBRACE) {
            pos++;
            return true;
          }
        } else if (kinds[pos] === J_RBRACE) {
          pos++;
          return true;
        } else {
          return false;
        }
      }
      return false;
    }
    return false;
  };
  if (!parseVal(0)) return false;
  skipC();
  return pos === count;
}

function formatJSON(text) {
  const sc = scanJSON(text);
  if (!sc.ok) return fail(sc.reason);
  const { count, kinds, starts, ends, tLines, lineCount } = sc;
  if (count === 0) return fail('Empty JSON');
  let hasComments = false;
  for (let i = 0; i < count; i++) {
    if (kinds[i] === J_COMMENT) {
      hasComments = true;
      break;
    }
  }
  if (!hasComments) {
    try {
      JSON.parse(text);
    } catch (err) {
      return fail('Invalid JSON: ' + (err && err.message ? err.message : 'parse error'));
    }
  } else if (!validateJSONTokens(sc)) {
    return fail('Invalid JSON structure');
  }

  // Precompute matching brackets and primitive-list inline widths in one pass.
  const match = new Int32Array(count).fill(-1);
  const flatLen = new Int32Array(count).fill(-1);
  const stack = [];
  const sumStack = [];
  const primStack = [];

  for (let i = 0; i < count; i++) {
    const k = kinds[i];
    if (k === J_COMMENT) {
      if (primStack.length) primStack[primStack.length - 1] = 0;
      continue;
    }
    if (k === J_LBRACE || k === J_LBRACK) {
      if (primStack.length) primStack[primStack.length - 1] = 0;
      stack.push(i);
      sumStack.push(2);
      primStack.push(k === J_LBRACK ? 1 : 0);
    } else if (k === J_RBRACE || k === J_RBRACK) {
      const open = stack.pop();
      const total = sumStack.pop();
      const isPrim = primStack.pop();
      if (open === undefined) return fail('Unmatched JSON bracket');
      match[open] = i;
      flatLen[open] = isPrim ? total : -1;
    } else if (sumStack.length) {
      const top = sumStack.length - 1;
      if (k === J_COMMA) sumStack[top] += 2;
      else if (k === J_COLON) sumStack[top] += 2;
      else sumStack[top] += ends[i] - starts[i];
    }
  }
  if (stack.length !== 0) return fail('Unclosed JSON bracket');

  const lines = [];
  const from = [];
  const folds = [];
  const foldStack = [];
  let curLine = '';
  let curFrom = 0;
  let lastFrom = 0;
  let depth = 0;
  let inlineEnd = -1;

  const pushLine = (s, sl) => {
    const f = Math.max(lastFrom, Math.min(lineCount - 1, sl));
    lines.push(s);
    from.push(f);
    lastFrom = f;
  };
  const flush = () => {
    pushLine(curLine, curFrom);
    curLine = '';
  };

  for (let i = 0; i < count; i++) {
    const k = kinds[i];
    const tok = text.slice(starts[i], ends[i]);
    const sl = tLines[i];

    if (k === J_COMMENT) {
      if (curLine.length > 0) flush();
      const ind = INDENT.repeat(depth);
      const startL = lines.length;
      if (tok.startsWith('//')) {
        const wrapped = wrapLineComment(tok, ind, ind.length);
        for (const w of wrapped) pushLine(ind + w, sl);
      } else {
        const parts = wrapBlockComment(tok, ind, ind.length);
        pushLine(ind + parts[0], sl);
        for (let j = 1; j < parts.length; j++) pushLine(parts[j], sl + j);
        if (parts.length > 1) folds.push([startL, lines.length - 1]);
      }
      continue;
    }

    if (inlineEnd >= 0) {
      if (k === J_COMMA) curLine += ', ';
      else curLine += tok;
      if (i === inlineEnd) inlineEnd = -1;
      continue;
    }

    if (k === J_LBRACE || k === J_LBRACK) {
      const close = match[i];
      if (curLine.length === 0) {
        curLine = INDENT.repeat(depth);
        curFrom = sl;
      }
      if (close === i + 1) {
        curLine += k === J_LBRACE ? '{}' : '[]';
        i = close;
        continue;
      }
      if (k === J_LBRACK && flatLen[i] > 0 && curLine.length + flatLen[i] <= WIDTH) {
        curLine += '[';
        inlineEnd = close;
        continue;
      }
      curLine += tok;
      foldStack.push(lines.length);
      flush();
      depth++;
      continue;
    }

    if (k === J_RBRACE || k === J_RBRACK) {
      if (curLine.length > 0) flush();
      depth = Math.max(0, depth - 1);
      const openL = foldStack.pop();
      const closeL = lines.length;
      curLine = INDENT.repeat(depth) + tok;
      curFrom = sl;
      if (openL !== undefined && closeL > openL) folds.push([openL, closeL]);
      continue;
    }

    if (k === J_COLON) {
      curLine += ': ';
      continue;
    }

    if (k === J_COMMA) {
      curLine += ',';
      flush();
      continue;
    }

    if (curLine.length === 0) {
      curLine = INDENT.repeat(depth) + tok;
      curFrom = sl;
    } else {
      curLine += tok;
    }
  }

  if (curLine.length > 0) flush();
  folds.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  // Verify token law for JSON with the same scanner (joining wrapped comments).
  const outText = lines.join('\n');
  const outSc = scanJSON(outText);
  if (!outSc.ok) return fail('Formatted JSON failed scan');
  if (!hasComments) {
    if (outSc.count !== count) return fail('JSON token count mismatch');
    for (let i = 0; i < count; i++) {
      if (outSc.kinds[i] !== kinds[i]) return fail('JSON token kind mismatch at #' + i);
      const aLen = ends[i] - starts[i];
      const bLen = outSc.ends[i] - outSc.starts[i];
      if (
        aLen !== bLen ||
        text.slice(starts[i], ends[i]) !== outText.slice(outSc.starts[i], outSc.ends[i])
      ) {
        return fail('JSON token text mismatch at #' + i);
      }
    }
  } else {
    const normJ = (src, s) => {
      const out = [];
      let i = 0;
      while (i < s.count) {
        const k = s.kinds[i];
        const txt = src.slice(s.starts[i], s.ends[i]);
        if (k === J_COMMENT && txt.startsWith('//')) {
          const chunks = [];
          while (i < s.count && s.kinds[i] === J_COMMENT) {
            const t2 = src.slice(s.starts[i], s.ends[i]);
            if (!t2.startsWith('//')) break;
            const body = t2.slice(2).trim().replace(/\s+/g, ' ');
            if (body) chunks.push(body);
            i++;
          }
          out.push([J_COMMENT, chunks.join(' ')]);
        } else if (k === J_COMMENT) {
          out.push([J_COMMENT, txt.replace(/\s+/g, ' ')]);
          i++;
        } else {
          out.push([k, txt]);
          i++;
        }
      }
      return out;
    };
    const a = normJ(text, sc);
    const b = normJ(outText, outSc);
    if (a.length !== b.length) return fail('JSONC token count mismatch');
    for (let i = 0; i < a.length; i++) {
      if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) {
        return fail('JSONC token mismatch at #' + i);
      }
    }
  }

  return { lines, from, folds, regions: null, ok: true, reason: '' };
}

// ========================================================================= PUBLIC API

/**
 * Format source code for human reading.
 * Returns { lines, from, folds, regions, ok, reason } or null when unsupported/unavailable.
 * @param {string} text
 * @param {string} ext
 */
export function format(text, ext) {
  if (typeof text !== 'string') return null;
  const e = normalizeExt(ext);
  if (CODE_EXTS.has(e)) return formatJS(text, e);
  if (e === 'css') return formatCSS(text);
  if (e === 'json' || e === 'webmanifest') return formatJSON(text);
  return null;
}

// ========================================================================= dataOf

const BAD_DATA = Symbol('bad');

/** Evaluate a plain literal AST subtree without ever running code. */
function evalPlainLiteral(node, K) {
  if (!node) return BAD_DATA;
  let n = node;
  while (
    n &&
    (n.kind === K.ParenthesizedExpression ||
      n.kind === K.AsExpression ||
      n.kind === K.SatisfiesExpression)
  ) {
    n = n.expression;
  }
  if (!n) return BAD_DATA;
  const k = n.kind;
  if (k === K.StringLiteral || k === K.NoSubstitutionTemplateLiteral) return n.text;
  if (k === K.TrueKeyword) return true;
  if (k === K.FalseKeyword) return false;
  if (k === K.NullKeyword) return null;
  if (k === K.NumericLiteral) {
    const v = Number(n.text);
    return Number.isFinite(v) ? v : BAD_DATA;
  }
  if (k === K.PrefixUnaryExpression && n.operand?.kind === K.NumericLiteral) {
    if (n.operator === K.MinusToken || n.operator === K.PlusToken) {
      const raw = Number(n.operand.text);
      const v = n.operator === K.MinusToken ? -raw : raw;
      return Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : BAD_DATA;
    }
    return BAD_DATA;
  }
  if (k === K.ArrayLiteralExpression) {
    const out = [];
    for (const el of n.elements || []) {
      if (el.kind === K.SpreadElement || el.kind === K.OmittedExpression) return BAD_DATA;
      const v = evalPlainLiteral(el, K);
      if (v === BAD_DATA) return BAD_DATA;
      out.push(v);
    }
    return out;
  }
  if (k === K.ObjectLiteralExpression) {
    const out = {};
    for (const prop of n.properties || []) {
      if (prop.kind !== K.PropertyAssignment) return BAD_DATA;
      const nk = prop.name?.kind;
      let key;
      if (
        nk === K.Identifier ||
        nk === K.StringLiteral ||
        nk === K.NumericLiteral ||
        nk === K.NoSubstitutionTemplateLiteral
      ) {
        key = String(prop.name.text);
      } else {
        return BAD_DATA;
      }
      if (key === '__proto__') return BAD_DATA;
      const v = evalPlainLiteral(prop.initializer, K);
      if (v === BAD_DATA) return BAD_DATA;
      out[key] = v;
    }
    return out;
  }
  return BAD_DATA;
}

/**
 * Extract JSON-safe data from a JS/TS module that is mostly one literal
 * (an exported or assigned array or object of plain literals). Never executes code.
 * @param {string} text
 * @param {string} ext
 */
export function dataOf(text, ext) {
  if (typeof text !== 'string' || !parseMod || !ast) return null;
  const e = normalizeExt(ext);
  if (!CODE_EXTS.has(e)) return null;
  const K = ast.SyntaxKind;

  const unwrap = n => {
    let cur = n;
    while (cur) {
      if (
        cur.kind === K.ParenthesizedExpression ||
        cur.kind === K.AsExpression ||
        cur.kind === K.SatisfiesExpression
      ) {
        cur = cur.expression;
        continue;
      }
      if (
        cur.kind === K.CallExpression &&
        cur.expression?.kind === K.PropertyAccessExpression &&
        cur.expression.expression?.kind === K.Identifier &&
        cur.expression.expression.text === 'Object' &&
        cur.expression.name?.text === 'freeze' &&
        cur.arguments?.length === 1
      ) {
        cur = cur.arguments[0];
        continue;
      }
      break;
    }
    return cur;
  };
  const isContainerLit = n =>
    !!n && (n.kind === K.ArrayLiteralExpression || n.kind === K.ObjectLiteralExpression);
  const isUseStrict = st =>
    st.kind === K.ExpressionStatement &&
    st.expression?.kind === K.StringLiteral &&
    st.expression.text === 'use strict';

  try {
    return parseMod.withTree(text, e, tree => {
      if (tree.flags & ast.NodeFlags.ThisNodeOrAnySubNodesHasError) return null;

      let stmts = (tree.statements || []).filter(st => !isUseStrict(st));
      // Unwrap a single top-level IIFE: (function () { ... })();
      if (
        stmts.length === 1 &&
        stmts[0].kind === K.ExpressionStatement &&
        stmts[0].expression?.kind === K.CallExpression
      ) {
        const fn = unwrap(stmts[0].expression.expression);
        if (
          fn &&
          (fn.kind === K.FunctionExpression || fn.kind === K.ArrowFunction) &&
          fn.body?.kind === K.Block
        ) {
          stmts = (fn.body.statements || []).filter(st => !isUseStrict(st));
        }
      }
      if (!stmts.length) return null;

      // Measure non-comment code span across statements.
      let totalSpan = 0;
      let bestLit = null;
      let bestSpan = 0;
      const declMap = new Map();
      const exportedNames = new Set();

      const consider = (expr, exportedOrAssigned) => {
        const u = unwrap(expr);
        if (!isContainerLit(u)) return;
        const s = ast.skipTrivia(text, u.pos);
        const span = Math.max(0, u.end - s);
        if (exportedOrAssigned && span > bestSpan) {
          bestSpan = span;
          bestLit = u;
        }
      };

      for (const st of stmts) {
        const s = ast.skipTrivia(text, st.pos);
        totalSpan += Math.max(0, st.end - s);
        const k = st.kind;
        if (
          k === K.FunctionDeclaration ||
          k === K.ClassDeclaration ||
          k === K.ForStatement ||
          k === K.ForInStatement ||
          k === K.ForOfStatement ||
          k === K.WhileStatement ||
          k === K.DoStatement ||
          k === K.SwitchStatement ||
          k === K.TryStatement
        ) {
          return null;
        }
        if (k === K.ExportAssignment) {
          consider(st.expression, true);
        } else if (k === K.ExportDeclaration && st.exportClause?.elements) {
          for (const el of st.exportClause.elements) {
            const nm = (el.propertyName || el.name)?.text;
            if (nm) exportedNames.add(nm);
          }
        } else if (k === K.VariableStatement && st.declarationList) {
          const isExp = !!(
            st.modifiers && st.modifiers.some(m => m.kind === K.ExportKeyword)
          );
          for (const d of st.declarationList.declarations || []) {
            if (d.initializer) {
              if (isExp) consider(d.initializer, true);
              else if (d.name?.kind === K.Identifier) {
                declMap.set(d.name.text, d.initializer);
              }
            }
          }
        } else if (
          k === K.ExpressionStatement &&
          st.expression?.kind === K.BinaryExpression &&
          st.expression.operatorToken?.kind === K.EqualsToken
        ) {
          const rhs = unwrap(st.expression.right);
          if (isContainerLit(rhs)) {
            consider(rhs, true);
            if (rhs.kind === K.ObjectLiteralExpression) {
              for (const prop of rhs.properties || []) {
                if (prop.kind === K.ShorthandPropertyAssignment && prop.name?.text) {
                  exportedNames.add(prop.name.text);
                } else if (
                  prop.kind === K.PropertyAssignment &&
                  prop.initializer?.kind === K.Identifier
                ) {
                  exportedNames.add(prop.initializer.text);
                }
              }
            }
          } else if (rhs?.kind === K.Identifier && declMap.has(rhs.text)) {
            consider(declMap.get(rhs.text), true);
          }
        } else if (
          k === K.ExpressionStatement &&
          st.expression?.kind === K.CallExpression &&
          st.expression.expression?.kind === K.PropertyAccessExpression &&
          st.expression.expression.expression?.kind === K.Identifier &&
          st.expression.expression.expression.text === 'Object' &&
          st.expression.expression.name?.text === 'assign' &&
          st.expression.arguments?.length >= 2
        ) {
          for (let ai = 1; ai < st.expression.arguments.length; ai++) {
            const arg = unwrap(st.expression.arguments[ai]);
            if (isContainerLit(arg)) consider(arg, true);
            else if (arg?.kind === K.Identifier) exportedNames.add(arg.text);
          }
        }
      }

      for (const nm of exportedNames) {
        if (declMap.has(nm)) consider(declMap.get(nm), true);
      }

      if (!bestLit || totalSpan === 0) return null;
      if (stmts.length > 1 && bestSpan < totalSpan * 0.7) return null;
      const val = evalPlainLiteral(bestLit, K);
      if (val === BAD_DATA) return null;
      if (Array.isArray(val) ? val.length === 0 : Object.keys(val).length === 0) {
        return null;
      }
      return val;
    });
  } catch {
    return null;
  }
}
