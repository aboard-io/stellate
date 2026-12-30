// Check syntax with the same parser used by the SDK documentation tools.
import ts from 'typescript-api';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const source = /\.[cm]?[jt]sx?$/i;
const ledger = 'tools/types-ledger.json';

/** @param {string} file @param {string} text */
export function escapes(file, text) {
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  /** @type {string[]} */
  const found = [];
  const seen = new Set();
  const directives = text.includes('@ts-');
  /** @param {ts.Node} node */
  function visit(node) {
    if (directives && node.pos >= 0 && !seen.has(node.pos)) {
      seen.add(node.pos);
      const ranges = ts.getLeadingCommentRanges(text, node.pos) || [];
      for (const range of ranges) {
        const comment = text.slice(range.pos, range.end);
        for (const hit of comment.matchAll(/^\s*(?:\/\/\/?|\/\*+|\*)\s*(@ts-(?:nocheck|ignore|expect-error))\b/gm)) {
          if (hit[1]) found.push(hit[1]);
        }
      }
    }
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) {
      if (node.type.getText(tree) !== 'const') found.push(node.getText(tree));
    } else if (ts.isNonNullExpression(node)) {
      found.push(node.getText(tree));
    } else if (ts.isParenthesizedExpression(node)) {
      const tag = ts.getJSDocTypeTag(node);
      const type = tag?.typeExpression?.type.getText(tree);
      if (type && type !== 'const') found.push(type + ' ' + node.getText(tree));
    } else if (ts.isTypeReferenceNode(node)
        && node.typeName.getText(tree) === 'Record'
        && node.typeArguments?.length === 2
        && node.typeArguments[1]?.kind === ts.SyntaxKind.UnknownKeyword) {
      const keyArg = node.typeArguments[0];
      if (keyArg && (keyArg.kind === ts.SyntaxKind.StringKeyword
          || keyArg.getText(tree) === 'PropertyKey'
          || (ts.isUnionTypeNode(keyArg)
            && keyArg.types.some(t => t.kind === ts.SyntaxKind.StringKeyword)))) {
        found.push(node.getText(tree));
      }
    } else if (ts.isIndexSignatureDeclaration(node)
        && node.type
        && (node.type.kind === ts.SyntaxKind.UnknownKeyword || node.type.kind === ts.SyntaxKind.AnyKeyword)) {
      found.push(node.getText(tree));
    } else if (ts.isTypeReferenceNode(node) && node.typeName.getText(tree) === 'Function') {
      found.push('Function');
    } else if (node.kind === ts.SyntaxKind.AnyKeyword || node.kind === ts.SyntaxKind.JSDocAllType) {
      found.push('any');
    }
    if (!ts.isJSDoc(node)) {
      for (const doc of ts.getJSDocCommentsAndTags(node)) {
        if (ts.isJSDoc(doc) && doc.parent === node) ts.forEachChild(doc, visit);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return found;
}

/** @param {string} root @param {string[]} args */
function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });
}

/** @param {string} root */
function localFiles(root) {
  /** @type {string[]} */
  const files = [];
  /** @param {string} dir */
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!['node_modules', '.git', 'build'].includes(entry.name)) walk(file);
      } else if (source.test(file)) files.push(path.relative(root, file));
    }
  }
  walk(root);
  return files;
}

/**
 * Git is independent of both tsconfig includes and the editable ledger.
 * An isolated fixture without Git history has no grandfathered exceptions.
 * @param {string} root
 */
export function baseline(root) {
  if (!fs.existsSync(path.join(root, '.git'))) {
    return { files: localFiles(root), changed: null, old: () => '', saved: '', head: '' };
  }
  // HEAD protects local edits. In review, use the target's merge base.
  // A branch predating the ledger can be merging its first checked parent.
  // Use that committed ledger for both ceilings until the merge is recorded.
  const hasLedger = (/** @type {string} */ ref) => !!git(root, ['ls-tree', '--name-only', ref, ledger]).trim();
  const merging = fs.existsSync(path.resolve(root, git(root, ['rev-parse', '--git-path', 'MERGE_HEAD']).trim()));
  const head = merging && !hasLedger('HEAD') && hasLedger('MERGE_HEAD') ? 'MERGE_HEAD' : 'HEAD';
  let base = process.env['TYPES_BASE'] || (head === 'MERGE_HEAD' ? head : '');
  if (!base) {
    const refs = git(root, ['branch', '--list', 'trunk']);
    const trunk = refs ? git(root, ['merge-base', 'HEAD', 'trunk']).trim() : '';
    if (trunk && git(root, ['ls-tree', '--name-only', trunk, ledger]).trim()) {
      base = trunk;
    } else {
      base = git(root, ['log', '--first-parent', '--diff-filter=A', '-1',
        '--format=%H', '--', 'tools/type-policy.mjs']).trim() || 'HEAD';
    }
  }
  const files = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
    .split('\0').filter(f => source.test(f) && fs.existsSync(path.join(root, f)));
  const previous = new Set(git(root, ['ls-tree', '-r', '-z', '--name-only', base]).split('\0'));
  const changed = new Set(git(root, ['diff', '--name-only', '-z', base, '--']).split('\0'));
  const local = new Set(git(root, ['diff', '--name-only', '-z', head, '--']).split('\0'));
  for (const file of local) changed.add(file);
  for (const file of files) if (!previous.has(file)) changed.add(file);
  /** @param {string} file */
  const old = file => previous.has(file) ? git(root, ['show', base + ':' + file]) : '';
  return { files, changed, old, saved: old(ledger),
    head: git(root, ['show', head + ':' + ledger]) };
}

/** @param {string} file @param {string} before @param {string} after */
export function newEscapes(file, before, after) {
  const previous = escapes(file, before);
  return escapes(file, after).filter(entry => {
    const at = previous.indexOf(entry);
    if (at < 0) return true;
    previous.splice(at, 1);
    return false;
  });
}

/** @param {string} root @param {string} config */
export function checkOptions(root, config) {
  const file = path.join(root, config);
  const raw = ts.readConfigFile(file, ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(raw.config, ts.sys, root, {}, file);
  const flags = /** @type {const} */ ([
    'strict', 'noUncheckedIndexedAccess', 'exactOptionalPropertyTypes',
    'noImplicitReturns', 'noFallthroughCasesInSwitch', 'noUnusedLocals',
    'noUnusedParameters', 'useUnknownInCatchVariables',
  ]);
  const failures = flags.filter(k => options[k] !== true).map(k => k + ' must be true');
  if (options.skipLibCheck || options.noCheck) failures.push('cannot skip type checking');
  if (config.startsWith('tsconfig.kits.') && !options.noPropertyAccessFromIndexSignature) {
    failures.push('noPropertyAccessFromIndexSignature must be true');
  }
  if (options.allowJs && !options.checkJs) failures.push('checkJs must be true');
  for (const key of ['strictNullChecks', 'noImplicitAny', 'strictFunctionTypes',
    'strictBindCallApply', 'strictPropertyInitialization', 'noImplicitThis']) {
    if (options[key] === false) failures.push(key + ' cannot override strict');
  }
  return failures.map(message => config + ': ' + message);
}
