// STELLATE 88 SPL Language Infrastructure: Static Semantic, Domain & Contract Analyzer
// Checks lexical scopes, unknown symbols/commands/libraries with Levenshtein "did you mean" hints,
// and enforces domain contracts for `effect`, `instrument`, `studio` (room), and `lesson` scripts.

import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_FUNCS } from './lexer.mjs';
import { parse } from './parser.mjs';

const VALID_ROOM_SURFACES = new Set([
  'rack', 'counterpoint', 'band', 'ear', 'mix', 'chords', 'melody', 'form', 'tape', 'dj', 'dnb', 'cube',
]);

const EFFECT_BUILTINS = new Set([
  'left', 'right', 'stereo', 'sr', 'bpm', 'pos', 'trackNote', 'trackGate', 'trackVelocity',
  'delayedLeft', 'delayedRight', 'inputB', 'hasInputB', 'pan',
]);

const EFFECT_SCALES = new Set(['linear', 'exp', 'choice', 'steps', 'powers']);

/** Levenshtein distance for actionable "did you mean..." diagnostics. */
export function editDistance(a, b) {
  a = String(a); b = String(b);
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => i);
  for (let j = 1; j <= n; ++j) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= m; ++i) {
      const tmp = dp[i];
      dp[i] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
      prev = tmp;
    }
  }
  return dp[m];
}

/** Suggest closest known identifier from candidates. */
export function didYouMean(name, candidates, maxDist = 3) {
  let best = null, bestD = maxDist + 1;
  const lo = String(name).toLowerCase();
  for (const c of candidates) {
    const d = editDistance(lo, String(c).toLowerCase());
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

/**
 * Load live project metadata (libraries, commands, instrument parts, effect chip ops, icons) directly from the repo.
 * Cached per root directory.
 */
const CTX_CACHE = new Map();
export function loadProjectContext(rootDir) {
  if (CTX_CACHE.has(rootDir)) return CTX_CACHE.get(rootDir);

  const libs = new Map(); // libName -> { path, exports: Set<string>, uses: string[] }
  const libRoot = path.join(rootDir, 'ui/spl/libraries');
  const walkLibs = (dir, prefix = '') => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkLibs(full, prefix ? `${prefix}/${ent.name}` : ent.name);
      else if (/(?<!\.test)\.spl$/.test(ent.name)) {
        const name = (prefix ? `${prefix}/` : '') + ent.name.slice(0, -4);
        const src = fs.readFileSync(full, 'utf8');
        const exports = new Set();
        const explicit = new Set();
        const uses = [];
        for (const m of src.matchAll(/^export\s+(?:def|dsp)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/gm)) explicit.add(m[1]);
        for (const m of src.matchAll(/^(?:export\s+)?(?:def|dsp)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/gm)) exports.add(m[1]);
        const finalExports = explicit.size ? explicit : exports;
        for (const m of src.matchAll(/^use\s+"([^"]+)"/gm)) uses.push(m[1]);
        libs.set(name, { path: full, exports: finalExports, uses });
      }
    }
  };
  walkLibs(libRoot);

  // Resolve transitive library exports
  const resolvedExports = name => {
    const out = new Set();
    const seen = new Set();
    const visit = n => {
      if (seen.has(n) || !libs.has(n)) return;
      seen.add(n);
      const info = libs.get(n);
      for (const fn of info.exports) out.add(fn);
      for (const u of info.uses) visit(u);
    };
    visit(name);
    return out;
  };

  // Extract engine commands from ui/os/
  const commands = new Map(); // id -> { args: string[] }
  const osDirs = ['ui/os/app', 'ui/os/core', 'ui/os/hires', 'ui/os/lores'];
  const scanCmds = dir => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) scanCmds(full);
      else if (ent.name.endsWith('.js')) {
        const src = fs.readFileSync(full, 'utf8');
        for (const m of src.matchAll(/\{\s*id\s*:\s*'([a-z][a-zA-Z0-9_]*\.[a-zA-Z0-9_.]+)'/g)) {
          const slice = src.slice(m.index, m.index + 240);
          const am = /args\s*:\s*\{([^}]*)\}/.exec(slice);
          const argNames = am ? [...am[1].matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g)].map(a => a[1]) : [];
          if (am && !argNames.includes('value')) argNames.push('value');
          commands.set(m[1], { args: argNames });
        }
      }
    }
  };
  for (const d of osDirs) scanCmds(path.join(rootDir, d));

  // Extract BUILT instrument part kinds from src/stellate88/Instrument.h
  const instrumentParts = { resonators: new Set(), exciters: new Set(), radiators: new Set() };
  const instH = path.join(rootDir, 'src/stellate88/Instrument.h');
  if (fs.existsSync(instH)) {
    const src = fs.readFileSync(instH, 'utf8');
    const sec = (fnName, target) => {
      const re = new RegExp(`make${fnName}\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}`, 'm');
      const m = re.exec(src);
      if (m) for (const km of m[1].matchAll(/k\s*==\s*"([^"]+)"/g)) target.add(km[1]);
    };
    sec('Part', instrumentParts.resonators);
    sec('Exciter', instrumentParts.exciters);
    sec('Radiator', instrumentParts.radiators);
  }
  const allInstrumentParts = new Set([
    ...instrumentParts.resonators,
    ...instrumentParts.exciters,
    ...instrumentParts.radiators,
  ]);

  // Extract effect chip ops from ui/os/core/spl-effect.js
  const effectOps = new Set();
  const effJs = path.join(rootDir, 'ui/os/core/spl-effect.js');
  if (fs.existsSync(effJs)) {
    const src = fs.readFileSync(effJs, 'utf8');
    const grab = (re) => { for (const m of src.matchAll(re)) effectOps.add(m[1]); };
    grab(/['"]([a-z][a-zA-Z0-9_]*)['"]\s*,\s*['"]Q[A-Z]+['"]/g);
    for (const s of ['lowpass', 'highpass', 'allpass', 'bandpass', 'lowpassWhen', 'highpassWhen', 'allpassWhen', 'bandpassWhen', 'svfLow', 'svfBand', 'svfHigh', 'svfNotch']) effectOps.add(s);
    const sigMatch = /const\s+signatures\s*=\s*\{([\s\S]*?)\};/.exec(src);
    if (sigMatch) for (const m of sigMatch[1].matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*\[/g)) effectOps.add(m[1]);
    const bandMatch = /const\s+bandCalls\s*=\s*\{([\s\S]*?)\};/.exec(src);
    if (bandMatch) for (const m of bandMatch[1].matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*\[/g)) effectOps.add(m[1]);
    const phMatch = /const\s+phaseCalls\s*=\s*\{([\s\S]*?)\};/.exec(src);
    if (phMatch) for (const m of phMatch[1].matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*\[/g)) effectOps.add(m[1]);
  }

  // Valid icon names from ui/kit/iconsvg.js
  const icons = new Set();
  const svgJs = path.join(rootDir, 'ui/kit/iconsvg.js');
  if (fs.existsSync(svgJs)) {
    const src = fs.readFileSync(svgJs, 'utf8');
    const im = /icons:\s*(\{[\s\S]*?\}),\s*pointers:/.exec(src);
    if (im) {
      try { for (const k of Object.keys(JSON.parse(im[1]))) icons.add(k); } catch { /* ignore */ }
    }
  }

  const ctx = { rootDir, libs, resolvedExports, commands, instrumentParts, allInstrumentParts, effectOps, icons };
  CTX_CACHE.set(rootDir, ctx);
  return ctx;
}

/** Detect script kind from AST & metadata. */
export function detectKind(ast, filePath = '') {
  if (/\.test\.spl$/.test(filePath)) return 'script';
  const uses = new Set(ast.body.filter(s => s.kind === 'UseStmt').map(s => s.lib));
  const blocks = ast.body.filter(s => s.kind === 'DomainBlock');
  if (blocks.some(b => b.blockKind === 'effect')) return 'effect';
  if (blocks.some(b => b.blockKind === 'mangle' || b.blockKind === 'clipmangle')) return 'mangle';
  if (uses.has('instrument') || ast.body.some(s => s.kind === 'CommandStmt' && s.command === 'design.instrument')) return 'instrument';
  if (uses.has('room') || uses.has('genre-room') || uses.has('genre-ears') || uses.has('ear-room')) return 'studio';
  if (uses.has('lesson')) return 'lesson';
  if (uses.has('studio')) return 'loop-studio';
  if (filePath.includes('/libraries/')) return 'library';
  return 'script';
}

/** the functions a test is given, read from where they are made: sound, any_int ... @param {string} rootDir */
function testWords(rootDir) {
  const words = [];
  for (const f of ['ui/os/core/spl-test.js', 'ui/os/app/spl-test.js']) {
    const src = fs.readFileSync(path.join(rootDir, f), 'utf8');
    for (const m of src.matchAll(/^    (\w+): (?:\{\s*\.\.\.)?native\(/gm)) words.push(m[1]);
  }
  return words;
}

/**
 * Analyze SPL source (lex + parse + static semantics + domain contracts).
 * @param {string} source
 * @param {{ rootDir: string, filePath?: string }} opts
 */
export function analyze(source, { rootDir, filePath = '' }) {
  const parsed = parse(source);
  const { ast, meta, diagnostics } = parsed;
  const ctx = loadProjectContext(rootDir);
  const kind = detectKind(ast, filePath);

  const emit = (severity, code, message, span, hint) => {
    diagnostics.push({
      severity,
      code,
      message,
      line: span?.line || 1,
      col: span?.col || 1,
      endCol: span?.endCol || 1,
      ...(hint ? { hint } : {}),
    });
  };

  // Validate header icon pragma if present
  if (meta.icon && ctx.icons.size > 0 && !ctx.icons.has(meta.icon)) {
    const sug = didYouMean(meta.icon, ctx.icons);
    emit('error', 'E_META_ICON', `Unknown @icon '${meta.icon}'.`, { line: 1, col: 1, endCol: 1 },
      sug ? `Did you mean '${sug}'?` : 'Check docs/llm/spl-spec.json for valid icon names.');
  }

  // Collect imported libraries & top-level defs
  const topScope = new Set(['song', 'here', ...BUILTIN_FUNCS]);
  const importedLibs = new Set();
  for (const st of ast.body) {
    if (st.kind === 'UseStmt') {
      if (!ctx.libs.has(st.lib)) {
        const sug = didYouMean(st.lib, ctx.libs.keys());
        emit('error', 'E_USE_UNKNOWN', `Unknown library "${st.lib}".`, st.span,
          sug ? `Did you mean "${sug}"?` : undefined);
      } else {
        importedLibs.add(st.lib);
        for (const fn of ctx.resolvedExports(st.lib)) topScope.add(fn);
      }
    }
    if (st.kind === 'DefStmt' && st.name) topScope.add(st.name);
  }
  // A file with tests in it has the words that only a test has
  if (ast.body.some(st => st.kind === 'TestStmt')) for (const w of testWords(rootDir)) topScope.add(w);
  // Studio rooms can read injected globals `genre` and `form`
  if (kind === 'studio') { topScope.add('genre'); topScope.add('form'); }

  // Walk statements with lexical scope stack
  const walkExpr = (expr, scopes, inEffect, loopDepth) => {
    if (!expr) return;
    switch (expr.kind) {
      case 'Ident': {
        const name = expr.name;
        const found = scopes.some(sc => sc.has(name));
        if (!found) {
          const allKnown = new Set();
          for (const sc of scopes) for (const k of sc) allKnown.add(k);
          const sug = didYouMean(name, allKnown);
          emit('warning', 'W_UNDECLARED', `Undeclared identifier '${name}'.`, expr.span,
            sug ? `Did you mean '${sug}'?` : undefined);
        }
        break;
      }
      case 'UnaryExpr': walkExpr(expr.arg, scopes, inEffect, loopDepth); break;
      case 'BinaryExpr': walkExpr(expr.left, scopes, inEffect, loopDepth); walkExpr(expr.right, scopes, inEffect, loopDepth); break;
      case 'MemberExpr': walkExpr(expr.object, scopes, inEffect, loopDepth); break;
      case 'IndexExpr': walkExpr(expr.object, scopes, inEffect, loopDepth); walkExpr(expr.index, scopes, inEffect, loopDepth); break;
      case 'ListExpr': for (const it of expr.items) walkExpr(it, scopes, inEffect, loopDepth); break;
      case 'MapExpr': for (const e of expr.entries) walkExpr(e.value, scopes, inEffect, loopDepth); break;
      case 'CallExpr': {
        if (inEffect && expr.callee?.kind === 'Ident' && expr.callee.name === 'atan2') {
          emit('error', 'E_EFFECT_NO_ATAN2', `'atan2' is not supported in DSP-88 effect blocks.`, expr.span,
            'Use sin/cos/tan or a polynomial approximation instead.');
        }
        walkExpr(expr.callee, scopes, inEffect, loopDepth);
        for (const a of expr.args) walkExpr(a, scopes, inEffect, loopDepth);
        break;
      }
    }
  };

  const walkStmts = (stmts, scopes, inEffect, loopDepth) => {
    const cur = scopes[scopes.length - 1];
    // Hoist nested defs in this block
    for (const s of stmts) if (s.kind === 'DefStmt' && s.name) cur.add(s.name);
    for (const s of stmts) {
      switch (s.kind) {
        case 'LetStmt':
          walkExpr(s.init, scopes, inEffect, loopDepth);
          if (s.name) cur.add(s.name);
          break;
        case 'AssignStmt':
          walkExpr(s.target, scopes, inEffect, loopDepth);
          walkExpr(s.value, scopes, inEffect, loopDepth);
          break;
        case 'EffectDecl': // (a state or a line of a function's, a repeat's or a faster block's own)
          if (s.declKind === 'state' || s.declKind === 'line') { walkExpr(s.value, scopes, inEffect, loopDepth); if (s.name) cur.add(s.name); }
          break;
        case 'OversampleStmt':
          walkStmts(s.body, [...scopes, new Set()], inEffect, loopDepth);
          break;
        case 'SayStmt':
        case 'FailStmt':
        case 'ExprStmt':
          walkExpr(s.expr, scopes, inEffect, loopDepth);
          break;
        case 'ReturnStmt':
          if (s.expr) walkExpr(s.expr, scopes, inEffect, loopDepth);
          break;
        case 'BreakStmt':
        case 'ContinueStmt':
          if (loopDepth === 0) emit('error', 'E_LOOP_CTRL', `'${s.kind === 'BreakStmt' ? 'break' : 'continue'}' can only appear inside a loop.`, s.span);
          break;
        case 'IfStmt':
          walkExpr(s.cond, scopes, inEffect, loopDepth);
          walkStmts(s.consequent, [...scopes, new Set()], inEffect, loopDepth);
          if (s.alternate?.length) walkStmts(s.alternate, [...scopes, new Set()], inEffect, loopDepth);
          break;
        case 'RepeatStmt': {
          walkExpr(s.count, scopes, inEffect, loopDepth);
          const sc = new Set(); if (s.varName) sc.add(s.varName);
          walkStmts(s.body, [...scopes, sc], inEffect, loopDepth + 1);
          break;
        }
        case 'ForStmt': {
          walkExpr(s.iterable, scopes, inEffect, loopDepth);
          const sc = new Set(); if (s.itemVar) sc.add(s.itemVar); if (s.indexVar) sc.add(s.indexVar);
          walkStmts(s.body, [...scopes, sc], inEffect, loopDepth + 1);
          break;
        }
        case 'WhileStmt':
          walkExpr(s.cond, scopes, inEffect, loopDepth);
          walkStmts(s.body, [...scopes, new Set()], inEffect, loopDepth + 1);
          break;
        case 'TestStmt': {
          const sc = new Set();
          for (const v of s.vars) {
            walkExpr(v.of, [...scopes, sc], inEffect, loopDepth);
            sc.add(v.name);
          }
          walkStmts(s.body, [...scopes, sc], false, 0);
          break;
        }
        case 'ExpectStmt':
          if (s.act) walkStmts([s.act], scopes, inEffect, loopDepth);
          walkExpr(s.of, scopes, inEffect, loopDepth);
          for (const w of s.wanted) walkExpr(w, scopes, inEffect, loopDepth);
          break;
        case 'DefStmt': {
          const sc = new Set(s.params);
          walkStmts(s.body, [...scopes, sc], inEffect, 0);
          break;
        }
        case 'CommandStmt': {
          if (ctx.commands.size > 0 && !ctx.commands.has(s.command)) {
            const sug = didYouMean(s.command, ctx.commands.keys());
            emit('error', 'E_CMD_UNKNOWN', `Unknown command '${s.command}'.`, s.span,
              sug ? `Did you mean '${sug}'?` : undefined);
          } else if (ctx.commands.has(s.command)) {
            const def = ctx.commands.get(s.command);
            for (const a of s.args) {
              if (def.args.length > 0 && !def.args.includes(a.name)) {
                const sug = didYouMean(a.name, def.args);
                emit('warning', 'W_CMD_ARG', `Command '${s.command}' does not declare argument '${a.name}'.`, a.span,
                  sug ? `Did you mean '${sug}'?` : `Known args: ${def.args.join(', ')}`);
              }
              walkExpr(a.value, scopes, inEffect, loopDepth);
            }
          } else {
            for (const a of s.args) walkExpr(a.value, scopes, inEffect, loopDepth);
          }
          break;
        }
        case 'DomainBlock':
          if (s.blockKind === 'effect') analyzeEffectBlock(s, scopes);
          else walkStmts(s.body, [...scopes, new Set()], false, 0);
          break;
      }
    }
  };

  // ---- Effect domain contract checker
  function analyzeEffectBlock(block, outerScopes) {
    const effScope = new Set([...EFFECT_BUILTINS, ...ctx.effectOps]);
    const knobs = new Map();
    const states = new Set();
    const lines = new Map();
    const controls = new Set();
    let totalDelaySec = 0;

    for (const s of block.body) {
      if (s.kind !== 'EffectDecl') continue;
      if (s.declKind === 'knob') {
        if (knobs.has(s.name)) emit('error', 'E_EFFECT_DUP_KNOB', `Duplicate knob '${s.name}'.`, s.span);
        const defVal = s.value?.kind === 'NumberLit' ? s.value.value : null;
        if (defVal != null && (defVal < 0 || defVal > 100)) {
          emit('error', 'E_EFFECT_KNOB_RANGE', `Knob '${s.name}' default (${defVal}) must be between 0 and 100.`, s.span);
        }
        knobs.set(s.name, s);
        effScope.add(s.name);
      } else if (s.declKind === 'state') {
        if (states.has(s.name)) emit('error', 'E_EFFECT_DUP_STATE', `Duplicate state '${s.name}'.`, s.span);
        states.add(s.name);
        effScope.add(s.name);
      } else if (s.declKind === 'line') {
        if (lines.has(s.name)) emit('error', 'E_EFFECT_DUP_LINE', `Duplicate delay line '${s.name}'.`, s.span);
        const sec = s.value?.kind === 'NumberLit' ? s.value.value : 0;
        if (sec <= 0) emit('error', 'E_EFFECT_LINE_LEN', `Delay line '${s.name}' length must be > 0 seconds.`, s.span);
        totalDelaySec += sec;
        lines.set(s.name, s);
        effScope.add(s.name);
      } else if (s.declKind === 'control') {
        if (!knobs.has(s.name)) {
          const sug = didYouMean(s.name, knobs.keys());
          emit('error', 'E_EFFECT_CTRL_KNOB', `control '${s.name}' does not match any declared knob.`, s.span, sug ? `Did you mean '${sug}'?` : undefined);
        }
        if (s.scale && !EFFECT_SCALES.has(s.scale)) {
          emit('error', 'E_EFFECT_CTRL_SCALE', `Unknown control scale '${s.scale}'. Use linear, exp, choice, steps, or powers.`, s.span);
        }
        controls.add(s.name);
      } else if (s.declKind === 'switch' || s.declKind === 'mark') {
        if (!knobs.has(s.name)) {
          emit('error', 'E_EFFECT_CTRL_KNOB', `${s.declKind} '${s.name}' does not match any declared knob.`, s.span);
        }
        if (s.declKind === 'switch') controls.add(s.name);
      }
    }

    if (knobs.size > 16) emit('error', 'E_EFFECT_MAX_KNOBS', `Effect declares ${knobs.size} knobs (DSP-88 limit is 16).`, block.span);
    if (lines.size > 8) emit('error', 'E_EFFECT_MAX_LINES', `Effect declares ${lines.size} delay lines (DSP-88 limit is 8).`, block.span);
    if (totalDelaySec > 25.6 + 1e-6) {
      emit('error', 'E_EFFECT_MAX_DELAY', `Total delay line memory (${totalDelaySec.toFixed(2)}s) exceeds DSP-88 limit of 25.6s.`, block.span);
    }

    // Check body expressions & delay line references & output writes
    let writesOutput = false;
    const checkCalls = (stmts, paramLines = new Set()) => {
      for (const st of stmts) {
        if (st.kind === 'AssignStmt' && st.target?.kind === 'Ident' && (st.target.name === 'left' || st.target.name === 'right')) writesOutput = true;
        if (st.kind === 'ForStmt' && st.iterable?.kind === 'Ident' && st.iterable.name === 'stereo') writesOutput = true;
        const visitE = e => {
          if (!e) return;
          if (e.kind === 'CallExpr' && e.callee?.kind === 'Ident') {
            const fn = e.callee.name;
            if (fn === 'mixBands') writesOutput = true;
            if (['tap', 'write', 'delaySamples', 'feedbackDelay', 'tapSamples', 'cubicTap', 'blockTap'].includes(fn)) {
              const firstArg = e.args[0];
              if (firstArg?.kind === 'Ident' && !lines.has(firstArg.name) && !paramLines.has(firstArg.name)) {
                const sug = didYouMean(firstArg.name, lines.keys());
                emit('error', 'E_EFFECT_LINE_REF', `${fn}() references undeclared delay line '${firstArg.name}'.`, firstArg.span,
                  sug ? `Did you mean '${sug}'?` : `Declare 'line ${firstArg.name} = <seconds>' above.`);
              }
            }
            if (fn === 'scaled' && e.args[0]?.kind === 'Ident' && !controls.has(e.args[0].name)) {
              emit('warning', 'W_EFFECT_SCALED', `scaled(${e.args[0].name}) has no 'control ${e.args[0].name} ...' declaration.`, e.span);
            }
          }
          if (e.left) visitE(e.left);
          if (e.right) visitE(e.right);
          if (e.arg) visitE(e.arg);
          if (e.object) visitE(e.object);
          if (e.index) visitE(e.index);
          if (e.args) e.args.forEach(visitE);
          if (e.items) e.items.forEach(visitE);
          if (e.entries) e.entries.forEach(en => visitE(en.value));
        };
        if (st.init) visitE(st.init);
        if (st.value) visitE(st.value);
        if (st.expr) visitE(st.expr);
        if (st.cond) visitE(st.cond);
        if (st.consequent) checkCalls(st.consequent, paramLines);
        if (st.alternate) checkCalls(st.alternate, paramLines);
        if (st.body) {
          const own = st.body.filter(q => q.kind === 'EffectDecl' && q.declKind === 'line').map(q => q.name);
          const nextParams = st.kind === 'DefStmt' || own.length ? new Set([...paramLines, ...(st.params || []), ...own]) : paramLines;
          checkCalls(st.body, nextParams);
        }
      }
    };

    const nonDecl = block.body.filter(s => s.kind !== 'EffectDecl');
    walkStmts(nonDecl, [...outerScopes, effScope], true, 0);
    checkCalls(nonDecl);
    if (!writesOutput) {
      emit('warning', 'W_EFFECT_NO_OUTPUT', `Effect '${block.name}' does not assign 'left'/'right' or use 'for x in stereo'.`, block.span);
    }
  }

  // ---- Instrument contract checker
  function analyzeInstrument() {
    const partIds = new Set();
    let controlCount = 0;
    let hasDesignCmd = false;

    for (const s of ast.body) {
      if (s.kind === 'CommandStmt' && s.command === 'design.instrument') hasDesignCmd = true;
      if (s.kind !== 'ExprStmt' || s.expr?.kind !== 'CallExpr' || s.expr.callee?.kind !== 'Ident') continue;
      const fn = s.expr.callee.name;
      const args = s.expr.args;

      if (fn === 'part' || fn === 'tuned') {
        const id = args[1]?.kind === 'StringLit' ? args[1].value : null;
        const pkind = args[2]?.kind === 'StringLit' ? args[2].value : null;
        if (id) {
          if (partIds.has(id)) emit('error', 'E_INST_DUP_PART', `Duplicate instrument part id '${id}'.`, args[1].span);
          partIds.add(id);
        }
        if (pkind && ctx.allInstrumentParts.size > 0 && !ctx.allInstrumentParts.has(pkind)) {
          const sug = didYouMean(pkind, ctx.allInstrumentParts);
          emit('error', 'E_INST_PART_KIND', `Unknown instrument part kind '${pkind}'.`, args[2].span,
            sug ? `Did you mean '${sug}'?` : `Check docs/llm/spl-spec.json for valid part kinds.`);
        }
      } else if (fn === 'control') {
        controlCount++;
        const cname = args[1]?.kind === 'StringLit' ? args[1].value : '';
        const ctip = args[2]?.kind === 'StringLit' ? args[2].value : '';
        const cval = args[3]?.kind === 'NumberLit' ? args[3].value : null;
        if (cname.length === 0 || cname.length > 8) {
          emit('error', 'E_INST_CTRL_NAME', `Instrument control name '${cname}' must be 1..8 characters.`, args[1]?.span || s.span);
        }
        if (ctip.length > 79) {
          emit('error', 'E_INST_CTRL_TIP', `Control '${cname}' tip exceeds 79 characters.`, args[2]?.span || s.span);
        }
        if (cval != null && (cval < 0 || cval > 1)) {
          emit('error', 'E_INST_CTRL_VAL', `Control '${cname}' default (${cval}) must be 0..1.`, args[3]?.span || s.span);
        }
        if (args[4]?.kind === 'ListExpr') {
          for (const mv of args[4].items) {
            if (mv.kind === 'CallExpr' && mv.callee?.kind === 'Ident' && mv.callee.name === 'move') {
              const pRef = mv.args[0]?.kind === 'StringLit' ? mv.args[0].value : null;
              const lo = mv.args[2]?.kind === 'NumberLit' ? mv.args[2].value : null;
              const hi = mv.args[3]?.kind === 'NumberLit' ? mv.args[3].value : null;
              const curve = mv.args[4]?.kind === 'StringLit' ? mv.args[4].value : null;
              if (pRef && partIds.size > 0 && !partIds.has(pRef)) {
                const sug = didYouMean(pRef, partIds);
                emit('error', 'E_INST_PART_REF', `move() references undeclared part '${pRef}'.`, mv.args[0].span, sug ? `Did you mean '${sug}'?` : undefined);
              }
              if (curve && curve !== 'linear' && curve !== 'exp') {
                emit('error', 'E_INST_CURVE', `move() curve must be "linear" or "exp" (got "${curve}").`, mv.args[4].span);
              }
              if (curve === 'exp' && ((lo != null && lo <= 0) || (hi != null && hi <= 0))) {
                emit('error', 'E_INST_EXP_RANGE', `Exponential move() requires lo > 0 and hi > 0.`, mv.span);
              }
            }
          }
        }
      } else if (['excite', 'between', 'tie', 'chest', 'unison', 'bridge', 'radiate'].includes(fn)) {
        const checkPort = arg => {
          if (arg?.kind === 'StringLit') {
            const base = arg.value.split('.')[0];
            if (partIds.size > 0 && !partIds.has(base)) {
              const sug = didYouMean(base, partIds);
              emit('error', 'E_INST_PART_REF', `${fn}() references undeclared part '${base}'.`, arg.span, sug ? `Did you mean '${sug}'?` : undefined);
            }
          } else if (arg?.kind === 'ListExpr') {
            for (const it of arg.items) checkPort(it);
          }
        };
        for (let k = 1; k < args.length; ++k) if (args[k].kind === 'StringLit' || args[k].kind === 'ListExpr') checkPort(args[k]);
      }
    }

    if (partIds.size > 32) emit('error', 'E_INST_MAX_PARTS', `Instrument has ${partIds.size} parts (limit is 32).`, ast.body[0]?.span);
    if (controlCount > 7) emit('error', 'E_INST_MAX_CTRLS', `Instrument has ${controlCount} controls (radar card limit is 7).`, ast.body[0]?.span);
    if (!hasDesignCmd) emit('warning', 'W_INST_NO_APPLY', `Instrument script does not call 'design.instrument inst=...' to apply it.`, ast.body[ast.body.length - 1]?.span);
  }

  // ---- Studio (room) contract checker
  function analyzeStudio() {
    if (!meta.title) emit('warning', 'W_ROOM_META', `Studio script is missing '# @title ...' metadata header.`, { line: 1, col: 1, endCol: 1 });
    if (!meta.icon) emit('warning', 'W_ROOM_META', `Studio script is missing '# @icon ...' metadata header.`, { line: 1, col: 1, endCol: 1 });
    if (!meta.about) emit('warning', 'W_ROOM_META', `Studio script is missing '# @about ...' metadata header.`, { line: 1, col: 1, endCol: 1 });

    const roomLet = ast.body.find(s => s.kind === 'LetStmt' && s.name === 'room');
    if (!roomLet) {
      emit('error', 'E_ROOM_DECL', `Studio must declare 'let room = { title: ..., surface: ..., lesson: [...] }'.`, { line: 1, col: 1, endCol: 1 });
      return;
    }
    if (roomLet.init?.kind === 'MapExpr') {
      const entries = new Map(roomLet.init.entries.map(e => [e.key, e]));
      for (const req of ['title', 'surface', 'lesson']) {
        if (!entries.has(req)) emit('error', 'E_ROOM_FIELD', `Studio 'room' map is missing required field '${req}'.`, roomLet.span);
      }
      const surf = entries.get('surface');
      if (surf?.value?.kind === 'StringLit' && !VALID_ROOM_SURFACES.has(surf.value.value)) {
        const sug = didYouMean(surf.value.value, VALID_ROOM_SURFACES);
        emit('error', 'E_ROOM_SURFACE', `Unknown studio surface '${surf.value.value}'.`, surf.span,
          sug ? `Did you mean '${sug}'?` : `Valid surfaces: ${[...VALID_ROOM_SURFACES].join(', ')}`);
      }
      const setup = entries.get('setup');
      if (setup?.value?.kind === 'StringLit') {
        const sp = path.join(rootDir, 'ui/spl', setup.value.value + '.spl');
        if (!fs.existsSync(sp)) {
          emit('error', 'E_ROOM_SETUP', `Studio setup script 'ui/spl/${setup.value.value}.spl' does not exist.`, setup.span);
        }
      }
    }
  }

  walkStmts(ast.body, [topScope], false, 0);
  if (kind === 'instrument') analyzeInstrument();
  if (kind === 'studio') analyzeStudio();

  const errors = diagnostics.filter(d => d.severity === 'error');
  const warnings = diagnostics.filter(d => d.severity === 'warning');
  return {
    ok: errors.length === 0,
    kind,
    meta,
    ast,
    diagnostics,
    errors,
    warnings,
  };
}
