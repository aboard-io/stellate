// CodeMirror 6 adapter for SPL editors (ui/room-script.js, ui/kit/spl-builder.js).
// Requires ui/vendor/codemirror.js (window.CodeMirror). Defines window.S88SplCodeMirror.
/**
 * @typedef {{
 *   sol(): boolean,
 *   eatSpace(): boolean,
 *   match(pattern: RegExp | string, consume?: boolean): unknown,
 *   peek(): string | undefined,
 *   current(): string,
 *   next(): string | undefined,
 *   string: string,
 *   start: number,
 * }} CmStream
 * @typedef {{ from: number, to: number, text: string }} CmLine
 * @typedef {{ lines: number, line(n: number): CmLine, lineAt(pos: number): CmLine, toString(): string }} CmDoc
 * @typedef {{ doc: CmDoc, selection: { main: { head: number, empty: boolean } } }} CmState
 * @typedef {{
 *   state: CmState,
 *   dom: HTMLElement,
 *   dispatch(...specs: object[]): void,
 *   focus(): void,
 *   destroy(): void,
 * }} CmView
 * @typedef {{ from: number, to: number, severity: 'error' | 'warning' | 'info', message: string }} CmDiagnostic
 * @typedef {{ label: string, apply?: string, detail?: string, info?: string, type?: string }} CmOption
 * @typedef {{ from: number, filter?: boolean, options: CmOption[] }} CmCompletionResult
 * @typedef {{
 *   StreamLanguage: { define(spec: object): object },
 *   HighlightStyle: { define(specs: readonly object[]): object },
 *   tags: {
 *     comment: object, keyword: object, definitionKeyword: object, string: object,
 *     number: object, variableName: object, attributeName: object, propertyName: object,
 *     operator: object, standard(t: object): object, function(t: object): object,
 *   },
 *   EditorView: {
 *     new(cfg: { state: object, parent: HTMLElement }): CmView,
 *     theme(spec: object): object,
 *     contentAttributes: { of(attrs: object): object },
 *     updateListener: { of(fn: (u: { docChanged: boolean, state: CmState }) => void): object },
 *     domEventHandlers(handlers: object): object,
 *     scrollIntoView(pos: number, opts?: { y?: string }): object,
 *   },
 *   EditorState: { create(cfg: { doc: string, extensions: object[] }): object },
 *   lineNumbers(): object,
 *   highlightActiveLineGutter(): object,
 *   highlightSpecialChars(): object,
 *   history(): object,
 *   foldGutter(): object,
 *   lintGutter(): object,
 *   drawSelection(): object,
 *   dropCursor(): object,
 *   indentUnit: { of(unit: string): object },
 *   indentOnInput(): object,
 *   syntaxHighlighting(style: object, opts?: { fallback?: boolean }): object,
 *   bracketMatching(): object,
 *   highlightActiveLine(): object,
 *   autocompletion(opts: { override: ((ctx: { state: CmState, pos: number, explicit: boolean }) => CmCompletionResult | null)[], activateOnTyping: boolean }): object,
 *   keymap: { of(bindings: readonly object[]): object },
 *   foldKeymap: readonly object[],
 *   historyKeymap: readonly object[],
 *   defaultKeymap: readonly object[],
 *   indentWithTab: object,
 *   indentMore(view: CmView): boolean,
 *   indentLess(view: CmView): boolean,
 *   completionStatus(state: CmState): string | null,
 *   acceptCompletion(view: CmView): boolean,
 *   startCompletion(view: CmView): boolean,
 *   placeholder(text: string): object,
 *   setDiagnostics(state: CmState, diagnostics: CmDiagnostic[]): object,
 * }} CodeMirrorGlobal
 */
(function (root) {
'use strict';

const KEYWORDS = new Set([
  'let', 'def', 'return', 'end', 'if', 'elif', 'else', 'for', 'in', 'while', 'by',
  'repeat', 'oversample', 'break', 'continue', 'use', 'and', 'or', 'not',
  'true', 'false', 'none', 'say', 'fail', 'song', 'here', 'test', 'expect',
]);
const BLOCK_OPEN = /^\s*(def|if|elif|else|for|while|repeat|oversample|effect|mangle|voice|chain|fused|per_block)\b/;
const BLOCK_CLOSE = /^\s*(end|else|elif)\b/;
const DSP_WORDS = new Set([
  'effect', 'knob', 'line', 'control', 'handle', 'picture', 'faceplate', 'meter',
  'scope', 'signal', 'about', 'switch', 'mark', 'stereo', 'family', 'main', 'group',
  'live', 'listen', 'preset', 'input', 'beside', 'mangle', 'voice', 'chain', 'fused',
  'per_block', 'left', 'right',
]);
const BUILTINS = new Set([
  'abs', 'all', 'any', 'atan2', 'ceil', 'clamp', 'copy', 'cos', 'exp', 'fill',
  'filter', 'find', 'float32', 'floor', 'has', 'index', 'join', 'keys', 'knobvalue',
  'len', 'list', 'log', 'log2', 'lower', 'map', 'max', 'min', 'num', 'pick', 'pop',
  'pow', 'push', 'rand', 'randint', 'reverse', 'round', 'seed', 'sign', 'sin',
  'slice', 'sort', 'split', 'sqrt', 'str', 'sum', 'tan', 'trim', 'type', 'upper',
  'sinTurns', 'cosTurns', 'beatPhase', 'scaled', 'lowpass', 'highpass', 'bandpass',
  'allpass', 'read', 'write', 'delay',
]);

/** @param {CodeMirrorGlobal} CM */
function makeSplLanguage(CM) {
  return CM.StreamLanguage.define({
    name: 'spl',
    startState() { return { depth: 0 }; },
    /** @param {CmStream} stream @param {{ depth: number }} state */
    token(stream, state) {
      if (stream.sol() && BLOCK_CLOSE.test(stream.string)) {
        state.depth = Math.max(0, state.depth - 1);
      }
      if (stream.eatSpace()) return null;
      if (stream.match(/^#.*/)) return 'comment';
      if (stream.match(/^"(?:\\.|[^"\\])*"/)) return 'string';
      if (stream.match(/^'(?:\\.|[^'\\])*'/)) return 'string';
      if (stream.match(/^-?\d+(?:\.\d+)?(?:\.\.-?\d+(?:\.\d+)?)?/)) return 'number';
      if (stream.match(/^[a-z][a-zA-Z0-9_]*\.[a-zA-Z_][a-zA-Z0-9_]*/)) {
        return stream.peek() === '(' ? 'variableName.function' : 'attributeName';
      }
      if (stream.match(/^[A-Za-z_][A-Za-z0-9_]*/)) {
        const w = stream.current();
        if (KEYWORDS.has(w)) {
          if (/^\s*$/.test(stream.string.slice(0, stream.start))) {
            if (/^(def|if|for|while|repeat|oversample)$/.test(w) && !/\bend\s*$/.test(stream.string)) {
              state.depth += 1;
            }
          }
          return 'keyword';
        }
        if (DSP_WORDS.has(w)) {
          if (/^(effect|mangle|voice|chain|fused|per_block)$/.test(w) && !/\bend\s*$/.test(stream.string)) {
            state.depth += 1;
          }
          return 'definitionKeyword';
        }
        if (BUILTINS.has(w)) return 'standard';
        if (stream.match(/^\s*:/, false)) return 'propertyName';
        if (stream.peek() === '(') return 'variableName.function';
        return 'variableName';
      }
      if (stream.match(/^(?:==|!=|<=|>=|\?\?|\.\.|[+\-*/%=<>!&|^~?:(),[\]{}.])/)) return 'operator';
      stream.next();
      return null;
    },
    /** @param {{ depth: number }} state @param {string} textAfter @param {{ unit?: number } | null} cx */
    indent(state, textAfter, cx) {
      const unit = (cx && cx.unit) || 2;
      if (BLOCK_CLOSE.test(textAfter || '')) return Math.max(0, state.depth - 1) * unit;
      return state.depth * unit;
    },
    languageData: {
      commentTokens: { line: '#' },
      indentOnInput: /^\s*(end|else|elif)\b/,
      closeBrackets: { brackets: ['(', '[', '{', '"'] },
    },
  });
}

/** @param {CodeMirrorGlobal} CM */
function makeHighlight(CM) {
  const t = CM.tags;
  return CM.HighlightStyle.define([
    { tag: t.comment, color: '#6b7278', fontStyle: 'italic' },
    { tag: t.keyword, color: '#7a2a8c', fontWeight: '600' },
    { tag: t.definitionKeyword, color: '#8f3068', fontWeight: '600' },
    { tag: t.string, color: '#1b6e3c' },
    { tag: t.number, color: '#a34b00' },
    { tag: t.standard(t.variableName), color: '#0d6470' },
    { tag: t.function(t.variableName), color: '#1f4f9e' },
    { tag: t.attributeName, color: '#1f4f9e' },
    { tag: t.propertyName, color: '#555a60' },
    { tag: t.operator, color: '#455059' },
  ]);
}

/** @param {CodeMirrorGlobal} CM */
function makeTheme(CM) {
  return CM.EditorView.theme({
    '&': {
      fontSize: '14px',
      lineHeight: '1.6',
      height: '100%',
      backgroundColor: '#ffffff',
      color: 'var(--pl-ink, #1c1e21)',
      fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
    },
    '.cm-scroller': {
      fontFamily: 'inherit',
      overflow: 'auto',
    },
    '.cm-content': {
      padding: '10px 0 36px 0',
      caretColor: 'var(--pl-ink, #1c1e21)',
    },
    '.cm-gutters': {
      backgroundColor: '#f5f6f6',
      color: '#656c72',
      border: 'none',
      borderRight: '1px solid #e2e6e8',
      minWidth: '42px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(31, 79, 158, 0.045)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#e9eef2',
      color: '#1c1e21',
      fontWeight: '600',
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
      backgroundColor: 'rgba(31, 79, 158, 0.18)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete': {
      border: '1px solid #cbd3d8',
      borderRadius: '6px',
      boxShadow: '0 6px 24px rgba(24, 30, 34, 0.22)',
      fontFamily: '"Avenir Next", system-ui, sans-serif',
      fontSize: '13px',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'var(--pl-ink, #1c1e21)',
      color: '#fff',
    },
    '.cm-lintRange-error': {
      backgroundImage: 'none',
      textDecoration: 'wavy underline #c93312',
      textDecorationSkipInk: 'none',
      backgroundColor: 'rgba(201, 51, 18, 0.08)',
    },
    '.cm-lintRange-warning': {
      backgroundImage: 'none',
      textDecoration: 'wavy underline #a16a00',
      textDecorationSkipInk: 'none',
      backgroundColor: 'rgba(218, 165, 32, 0.10)',
    },
    '.cm-gutter-lint': {
      width: '14px',
    },
  });
}

/** @param {unknown} v @returns {v is CodeMirrorGlobal} */
function isCm(v) {
  return typeof v === 'object' && v !== null && typeof Reflect.get(v, 'EditorView') === 'function';
}

/**
 * Mount a CodeMirror 6 SPL editor inside `parent`.
 * @param {HTMLElement} parent
 * @param {{
 *   doc?: string,
 *   ariaLabel?: string,
 *   placeholder?: string,
 *   complete?: (src: string, pos: number, explicit: boolean) => CmCompletionResult | null,
 *   onChange?: (src: string) => void,
 *   onRun?: () => void,
 *   onFormat?: () => void,
 *   onEscape?: () => void,
 * }} [opts]
 */
function mount(parent, opts = {}) {
  const cmRaw = Reflect.get(root, 'CodeMirror');
  if (!isCm(cmRaw)) throw new Error('CodeMirror 6 (ui/vendor/codemirror.js) is not loaded');
  const CM = cmRaw;

  const lang = makeSplLanguage(CM);
  const highlight = makeHighlight(CM);
  const theme = makeTheme(CM);

  /** @param {CmView} view */
  function tabAssist(view) {
    if (CM.completionStatus(view.state) === 'active') return CM.acceptCompletion(view);
    const sel = view.state.selection.main;
    if (!sel.empty) return CM.indentMore(view);
    const line = view.state.doc.lineAt(sel.head);
    const before = line.text.slice(0, sel.head - line.from);
    if (!before.trim() || !/[A-Za-z0-9_."']$/.test(before)) return CM.indentMore(view);
    if (opts.complete) {
      const res = opts.complete(view.state.doc.toString(), sel.head, true);
      if (res && res.options.length > 0) return CM.startCompletion(view);
    }
    return CM.indentMore(view);
  }

  /** @param {{ state: CmState, pos: number, explicit: boolean }} context */
  function completionSource(context) {
    if (!opts.complete) return null;
    const res = opts.complete(context.state.doc.toString(), context.pos, context.explicit);
    if (!res || !res.options.length) return null;
    return {
      from: res.from,
      options: res.options.map(o => ({
        label: o.label,
        ...(o.apply !== undefined ? { apply: o.apply } : {}),
        ...(o.detail ? { detail: o.detail } : {}),
        ...(o.info ? { info: o.info } : {}),
        ...(o.type ? { type: o.type } : {}),
      })),
    };
  }

  /** @type {object[]} */
  const customKeys = [
    { key: 'Tab', run: tabAssist, shift: CM.indentLess },
    { key: 'Ctrl-Space', run: CM.startCompletion },
  ];
  if (opts.onRun) customKeys.push({ key: 'Mod-Enter', run: () => { opts.onRun?.(); return true; } });
  if (opts.onFormat) customKeys.push({ key: 'Shift-Alt-f', run: () => { opts.onFormat?.(); return true; } });
  if (opts.onEscape) customKeys.push({ key: 'Escape', run: (/** @type {CmView} */ v) => { if (CM.completionStatus(v.state) === 'active') return false; opts.onEscape?.(); return true; } });

  const extensions = [
    CM.lineNumbers(),
    CM.highlightActiveLineGutter(),
    CM.highlightSpecialChars(),
    CM.history(),
    CM.foldGutter(),
    CM.lintGutter(),
    CM.drawSelection(),
    CM.dropCursor(),
    CM.indentUnit.of('  '),
    CM.indentOnInput(),
    CM.syntaxHighlighting(highlight, { fallback: true }),
    CM.bracketMatching(),
    CM.highlightActiveLine(),
    lang,
    theme,
    CM.autocompletion({
      override: [completionSource],
      activateOnTyping: true,
    }),
    CM.keymap.of([
      ...customKeys,
      ...CM.foldKeymap,
      ...CM.historyKeymap,
      ...CM.defaultKeymap,
      CM.indentWithTab,
    ]),
    CM.EditorView.contentAttributes.of({
      'aria-label': opts.ariaLabel || 'SPL code editor',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocomplete: 'off',
    }),
    CM.EditorView.updateListener.of(u => {
      if (u.docChanged && opts.onChange) opts.onChange(u.state.doc.toString());
    }),
    CM.EditorView.domEventHandlers({
      keydown(/** @type {KeyboardEvent} */ e) {
        // Keep Studio shortcuts from stealing keys typed inside the code editor.
        e.stopPropagation();
        return false;
      },
    }),
  ];
  if (opts.placeholder) extensions.push(CM.placeholder(opts.placeholder));

  const view = new CM.EditorView({
    state: CM.EditorState.create({ doc: opts.doc || '', extensions }),
    parent,
  });

  /** @param {string} text */
  function setValue(text) {
    const cur = view.state.doc.toString();
    if (cur === text) return;
    view.dispatch({ changes: { from: 0, to: cur.length, insert: text } });
  }

  /** @param {{ line: number, message: string, severity?: 'error' | 'warning' | 'info' }[]} items */
  function setDiagnostics(items) {
    const doc = view.state.doc;
    const diags = items
      .filter(it => it && it.message)
      .map(it => {
        const lineNo = Math.max(1, Math.min(doc.lines, it.line || 1));
        const ln = doc.line(lineNo);
        const startOff = ln.text.search(/\S/);
        const from = startOff >= 0 ? ln.from + startOff : ln.from;
        const to = Math.max(from, ln.to);
        return { from, to, severity: it.severity || 'error', message: it.message };
      });
    view.dispatch(CM.setDiagnostics(view.state, diags));
  }

  /** @param {number} lineNo */
  function goLine(lineNo) {
    const doc = view.state.doc;
    const n = Math.max(1, Math.min(doc.lines, lineNo || 1));
    const ln = doc.line(n);
    view.dispatch({
      selection: { anchor: ln.from, head: ln.to },
      effects: CM.EditorView.scrollIntoView(ln.from, { y: 'center' }),
    });
    view.focus();
  }

  return {
    view,
    get dom() { return view.dom; },
    get value() { return view.state.doc.toString(); },
    setValue,
    setDiagnostics,
    goLine,
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}

/**
 * Mount a compact, auto-growing CodeMirror 6 REPL prompt inside `parent`.
 * Brings IDE features to the REPL: SPL/REPL syntax highlighting, Tab completion popup,
 * Shift+Enter multi-line blocks, Enter to run, ArrowUp/ArrowDown history, live error underline,
 * and screen-reader-friendly ARIA attributes.
 * @param {HTMLElement} parent
 * @param {{
 *   id?: string,
 *   doc?: string,
 *   ariaLabel?: string,
 *   ariaDescribedBy?: string,
 *   placeholder?: string,
 *   complete?: (src: string, pos: number, explicit: boolean) => CmCompletionResult | null,
 *   onChange?: (text: string) => void,
 *   onSubmit?: () => void,
 *   onHistUp?: () => string | null | undefined,
 *   onHistDown?: () => string | null | undefined,
 *   onEscape?: () => boolean | void,
 * }} opts
 */
function mountRepl(parent, opts = {}) {
  const CM = Reflect.get(root, 'CodeMirror');
  if (!isCm(CM)) throw new Error('CodeMirror 6 is not loaded (ui/vendor/codemirror.js)');
  const lang = makeSplLanguage(CM);
  const highlight = makeHighlight(CM);
  const replTheme = CM.EditorView.theme({
    '&': {
      fontSize: '14px',
      lineHeight: '1.45',
      minHeight: '34px',
      maxHeight: '160px',
      backgroundColor: '#ffffff',
      color: 'var(--pl-ink, #1c1e21)',
      fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
      border: '1px solid var(--pl-line, #cfd6da)',
      borderRadius: '6px',
    },
    '&.cm-focused': {
      outline: '2px solid var(--pl-accent, #1f4f9e)',
      outlineOffset: '1px',
    },
    '.cm-scroller': {
      fontFamily: 'inherit',
      overflow: 'auto',
    },
    '.cm-content': {
      padding: '6px 10px',
      caretColor: 'var(--pl-ink, #1c1e21)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete': {
      border: '1px solid #cbd3d8',
      borderRadius: '6px',
      boxShadow: '0 6px 24px rgba(24, 30, 34, 0.22)',
      fontFamily: '"Avenir Next", system-ui, sans-serif',
      fontSize: '13px',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'var(--pl-ink, #1c1e21)',
      color: '#fff',
    },
    '.cm-lintRange-error': {
      backgroundImage: 'none',
      textDecoration: 'wavy underline #c93312',
      textDecorationSkipInk: 'none',
      backgroundColor: 'rgba(201, 51, 18, 0.08)',
    },
    '.cm-lintRange-warning': {
      backgroundImage: 'none',
      textDecoration: 'wavy underline #a16a00',
      textDecorationSkipInk: 'none',
      backgroundColor: 'rgba(218, 165, 32, 0.10)',
    },
  });

  /** @param {{ state: CmState, pos: number, explicit: boolean }} ctx */
  const completionSource = ctx => {
    if (!opts.complete) return null;
    if (!ctx.explicit) {
      const line = ctx.state.doc.lineAt(ctx.pos);
      if (!line.text.slice(0, ctx.pos - line.from).trim()) return null;
    }
    return opts.complete(ctx.state.doc.toString(), ctx.pos, ctx.explicit);
  };

  /** @param {CmView} view @param {string | null | undefined} next */
  const replaceDoc = (view, next) => {
    if (next == null) return false;
    const cur = view.state.doc.toString();
    view.dispatch({
      changes: { from: 0, to: cur.length, insert: next },
      selection: { anchor: next.length },
    });
    return true;
  };

  const customKeys = [
    {
      key: 'Enter',
      run(/** @type {CmView} */ view) {
        if (CM.completionStatus(view.state)) return CM.acceptCompletion(view);
        if (opts.onSubmit) { opts.onSubmit(); return true; }
        return false;
      },
    },
    {
      key: 'Shift-Enter',
      run(/** @type {CmView} */ view) {
        const pos = view.state.selection.main.head;
        const ln = view.state.doc.lineAt(pos).text;
        const baseIndent = (ln.match(/^\s*/) || [''])[0];
        const extra = BLOCK_OPEN.test(ln) && !/\bend\s*$/.test(ln) ? '  ' : '';
        const ins = '\n' + baseIndent + extra;
        view.dispatch({ changes: { from: pos, to: pos, insert: ins }, selection: { anchor: pos + ins.length } });
        return true;
      },
    },
    {
      key: 'Tab',
      run(/** @type {CmView} */ view) {
        if (CM.completionStatus(view.state)) return CM.acceptCompletion(view);
        if (CM.startCompletion(view)) return true;
        return false;
      },
    },
    {
      key: 'ArrowUp',
      run(/** @type {CmView} */ view) {
        if (CM.completionStatus(view.state)) return false;
        const doc = view.state.doc, head = view.state.selection.main.head;
        if (doc.lineAt(head).number > 1) return false;
        return replaceDoc(view, opts.onHistUp ? opts.onHistUp() : null);
      },
    },
    {
      key: 'ArrowDown',
      run(/** @type {CmView} */ view) {
        if (CM.completionStatus(view.state)) return false;
        const doc = view.state.doc, head = view.state.selection.main.head;
        if (doc.lineAt(head).number < doc.lines) return false;
        return replaceDoc(view, opts.onHistDown ? opts.onHistDown() : null);
      },
    },
    {
      key: 'Escape',
      run(/** @type {CmView} */ view) {
        if (CM.completionStatus(view.state)) return false;
        if (opts.onEscape && opts.onEscape()) return true;
        if (view.state.doc.toString()) { replaceDoc(view, ''); return true; }
        view.dom.blur();
        return true;
      },
    },
  ];

  const contentAttrs = /** @type {Record<string, string>} */ ({
    'aria-label': opts.ariaLabel || 'REPL command line',
    role: 'textbox',
    'aria-multiline': 'true',
    spellcheck: 'false',
    autocapitalize: 'off',
    autocomplete: 'off',
  });
  if (opts.id) contentAttrs.id = opts.id;
  if (opts.ariaDescribedBy) contentAttrs['aria-describedby'] = opts.ariaDescribedBy;

  const extensions = [
    CM.highlightSpecialChars(),
    CM.history(),
    CM.drawSelection(),
    CM.indentUnit.of('  '),
    CM.indentOnInput(),
    CM.syntaxHighlighting(highlight, { fallback: true }),
    CM.bracketMatching(),
    lang,
    replTheme,
    CM.autocompletion({
      override: [completionSource],
      activateOnTyping: false,
    }),
    CM.keymap.of([
      ...customKeys,
      ...CM.historyKeymap,
      ...CM.defaultKeymap,
    ]),
    CM.EditorView.contentAttributes.of(contentAttrs),
    CM.EditorView.updateListener.of(u => {
      if (u.docChanged && opts.onChange) opts.onChange(u.state.doc.toString());
    }),
    CM.EditorView.domEventHandlers({
      keydown(/** @type {KeyboardEvent} */ e) {
        e.stopPropagation();
        return false;
      },
    }),
  ];
  if (opts.placeholder) extensions.push(CM.placeholder(opts.placeholder));

  const view = new CM.EditorView({
    state: CM.EditorState.create({ doc: opts.doc || '', extensions }),
    parent,
  });

  /** @param {string} text */
  function setValue(text) {
    const cur = view.state.doc.toString();
    if (cur === text) return;
    view.dispatch({ changes: { from: 0, to: cur.length, insert: text }, selection: { anchor: text.length } });
  }

  /** @param {{ line?: number, message: string, severity?: 'error' | 'warning' | 'info' }[]} items */
  function setDiagnostics(items) {
    const doc = view.state.doc;
    const diags = items
      .filter(it => it && it.message)
      .map(it => {
        const lineNo = Math.max(1, Math.min(doc.lines, it.line || 1));
        const ln = doc.line(lineNo);
        const startOff = ln.text.search(/\S/);
        const from = startOff >= 0 ? ln.from + startOff : ln.from;
        const to = Math.max(from, ln.to);
        return { from, to, severity: it.severity || 'error', message: it.message };
      });
    view.dispatch(CM.setDiagnostics(view.state, diags));
  }

  return {
    view,
    get dom() { return view.dom; },
    get value() { return view.state.doc.toString(); },
    setValue,
    setDiagnostics,
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}

Reflect.set(root, 'S88SplCodeMirror', { mount, mountRepl, KEYWORDS, DSP_WORDS, BUILTINS, BLOCK_OPEN });
})(typeof window !== 'undefined' ? window : globalThis);
