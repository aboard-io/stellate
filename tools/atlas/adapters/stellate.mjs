// Stellate 88 adapter for the zooming atlas: products.json layout, ui/os packages & commands,
// S88* global ownership, SPL symbols & highlighting, and C++ engine include roots. MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STELLATE_ROLES = [
  { id: 'ui', name: 'Interface', color: '#7fa6d6', main: true, dirs: ['ui'] },
  { id: 'engine', name: 'Engine', color: '#e29a72', main: true, dirs: ['src', 'wasm', 'cmake', 'third_party', 'plugins', 'CMakeLists.txt', '.clang-tidy', '.clang-format'] },
  { id: 'tools', name: 'Tools', color: '#cdb565', main: false, dirs: [] },
  { id: 'tests', name: 'Tests', color: '#86bf98', main: false, dirs: ['tests'] },
  { id: 'docs', name: 'Docs', color: '#b59dcf', main: false, dirs: ['docs'] },
];

const ENV_GLOBALS = new Set(['S88Blitter', 'S88Trouble', 'S88Engine', 'S88Probe']);
const JS_EXTS = new Set(['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx']);

const roleOf = rel => {
  const top = rel.split('/', 1)[0], hit = STELLATE_ROLES.find(q => q.dirs.includes(top));
  return hit || (!rel.includes('/') && (/\.(md|txt)$/.test(rel) || rel === 'LICENSE') ? STELLATE_ROLES[4] : STELLATE_ROLES[2]);
};

function parsePackagesManifest(text, fileSet) {
  const pkgFiles = new Map();
  const allFiles = [];
  const fileOrder = new Map();
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { pkgFiles, allFiles, fileOrder }; }
  const list = Array.isArray(parsed && parsed.packages) ? parsed.packages : [];
  let ord = 0;
  for (const p of list) {
    if (!p || typeof p.name !== 'string' || !Array.isArray(p.files)) continue;
    const dir = typeof p.dir === 'string' ? p.dir : p.name;
    const files = [];
    for (const f of p.files) {
      const rel = path.posix.normalize(path.posix.join('ui/os', dir, f));
      if (fileSet.has(rel)) {
        files.push(rel);
        allFiles.push(rel);
        if (!fileOrder.has(rel)) fileOrder.set(rel, ord++);
      }
    }
    pkgFiles.set(p.name, files);
  }
  return { pkgFiles, allFiles, fileOrder };
}

function loadPackages(root, fileSet) {
  if (!fileSet.has('ui/os/packages.json')) {
    return { pkgFiles: new Map(), allFiles: [], fileOrder: new Map() };
  }
  try {
    const txt = fs.readFileSync(path.join(root, 'ui/os/packages.json'), 'utf8');
    return parsePackagesManifest(txt, fileSet);
  } catch {
    return { pkgFiles: new Map(), allFiles: [], fileOrder: new Map() };
  }
}

export default {
  name: 'stellate',
  kinds: [fileURLToPath(new URL('../../../ui/library-kinds', import.meta.url))],
  extensions: {
    scan: ['spl'],
    text: ['spl'],
    testRef: ['spl'],
    langs: { spl: 'SPL' },
    tokenModes: {
      spl: {
        mode: 'hash',
        keywords: [
          'and', 'as', 'break', 'continue', 'def', 'elif', 'else', 'end', 'false', 'fn', 'for',
          'from', 'if', 'import', 'in', 'let', 'not', 'null', 'or', 'pass', 'return', 'say',
          'then', 'true', 'use', 'while', 'with', 'yield',
        ],
      },
    },
  },
  cppIncludeRoots: ['src/stellate88', 'src/vse88', 'src/host'],

  layout(root, _files, { globToRegex }) {
    let prodSpec = null;
    try {
      prodSpec = JSON.parse(fs.readFileSync(path.join(root, 'products/products.json'), 'utf8'));
    } catch { return null; }
    if (!prodSpec || typeof prodSpec !== 'object') return null;

    const prodRules = [];
    if (Array.isArray(prodSpec.order)) {
      for (const key of prodSpec.order) {
        const p = prodSpec.products && prodSpec.products[key];
        if (!p || !Array.isArray(p.files)) continue;
        for (const g of p.files) prodRules.push({ key, rx: globToRegex(g) });
      }
    }
    return {
      rootName: 'STELLATE 88',
      roles: STELLATE_ROLES,
      roleOf,
      folderRoleOf: dir => roleOf(dir + '/x'),
      skipFolderWrap: (dir, role) => role.dirs[0] === dir || dir === 'tools',
      productOf(rel) {
        for (const r of prodRules) if (r.rx.test(rel)) return r.key;
        if (prodSpec.products && prodSpec.products.repo) return 'repo';
        return 'main';
      },
      productMeta(key) {
        const spec = prodSpec.products && prodSpec.products[key];
        return spec ? { name: spec.name, note: spec.does || '' } : { name: key, note: '' };
      },
    };
  },

  scanSymbols(text, relPath, ext, lines) {
    const out = [];
    const add = (name, kind, line) => {
      if (!name || name.length > 80) return;
      out.push({ name, kind, line, endLine: lines.length });
    };
    if (ext === 'spl') {
      for (let i = 0; i < lines.length; ++i) {
        const l = lines[i];
        if (!l || l[0] === '#') continue;
        let m;
        if ((m = /^(?:def|fn)\s+([A-Za-z_][\w-]*)\s*\(/.exec(l))) add(m[1], 'def', i);
        else if ((m = /^let\s+([A-Za-z_][\w-]*)\s*=/.exec(l))) add(m[1], 'def', i);
      }
      return out;
    }
    if (JS_EXTS.has(ext)) {
      const isCommandFile = relPath.startsWith('ui/os/app/') || text.includes('C.def') || text.includes('C.defs');
      for (let i = 0; i < lines.length; ++i) {
        const l = lines[i];
        if (!l || l.length > 500) continue;
        const trim = l.trimStart();
        if (trim.startsWith('//') || trim.startsWith('*') || trim.startsWith('/*')) continue;
        let m;
        if ((m = /^(?: {0,2})(?:window|globalThis|root)\.(S88[A-Za-z0-9_]*)\s*=(?!=)/.exec(l))) {
          add(m[1], 'class', i);
        }
        if (isCommandFile) {
          let cm;
          if ((cm = /\bC\.def\(\s*['"]([a-zA-Z][\w.-]*)['"]/.exec(l))) add(cm[1], 'command', i);
          else if ((cm = /^\s*\{\s*id:\s*['"]([a-zA-Z][\w]*\.[a-zA-Z][\w.-]*)['"]/.exec(l))) add(cm[1], 'command', i);
          else if ((cm = /\bA\.labCommands\(\s*['"]([a-zA-Z][\w.-]*)['"]/.exec(l))) add(cm[1] + '.*', 'command', i);
        }
      }
    }
    return out;
  },

  parseNode(node, { K, nameOf, part, within, into }) {
    if (node.kind === K.ObjectLiteralExpression) {
      const id = node.properties[0];
      const said = id?.kind === K.PropertyAssignment && nameOf(id.name) === 'id' && id.initializer;
      if (said && said.kind === K.StringLiteral && /^[a-z]\w*(\.[\w-]+)+$/i.test(nameOf(said))) {
        into.push(part(nameOf(said), 'command', node));
        return true;
      }
    } else if (node.kind === K.CallExpression) {
      const [first, ...others] = node.arguments || [];
      const named = first && (first.kind === K.StringLiteral || first.kind === K.NoSubstitutionTemplateLiteral);
      if (named && others.length) {
        const what = nameOf(node.expression).split('.').pop() || '';
        if (what === 'def' || what === 'labCommands') {
          const command = part(nameOf(first) + (what === 'def' ? '' : '.*'), 'command', node);
          into.push(command);
          for (const o of others) within(o, command.parts, false);
          return true;
        }
      }
    }
    return false;
  },

  links: {
    handlesFile: rel => rel === 'ui/os/packages.json',
    init(root, fileSet) {
      return { pkgInfo: loadPackages(root, fileSet) };
    },
    reload(norm, root, fileSet, state) {
      if (norm === 'ui/os/packages.json') state.pkgInfo = loadPackages(root, fileSet);
    },
    scanFile(ctx, state) {
      const {
        rel, ext, text, noComments, cleanHtml, fileSet, testFile, isTestFile,
        addDirect, definedGlobals, readGlobals, definedCmds, calledCmds,
        stripJsComments, stripCommentsAndStrings, resolveRelative, CERTAINTY,
      } = ctx;
      const pkgInfo = state.pkgInfo;

      if (rel === 'ui/os/packages.json') {
        for (const f of pkgInfo.allFiles) addDirect('f:' + f, 'package', CERTAINTY.package);
        return true;
      }

      if (cleanHtml !== null) {
        const inlineRx = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
        let m;
        while ((m = inlineRx.exec(cleanHtml))) {
          const body = stripJsComments(m[1]);
          if (body.includes('packages.json') && fileSet.has('ui/os/packages.json')) {
            addDirect('f:ui/os/packages.json', 'package', CERTAINTY.package);
          }
          const stripped = stripCommentsAndStrings(body);
          for (const gm of stripped.matchAll(/\b(S88[A-Z][A-Za-z0-9_]*)\b/g)) {
            const g = gm[1];
            if (!ENV_GLOBALS.has(g)) readGlobals.set(g, (readGlobals.get(g) || 0) + 1);
          }
        }
        return false;
      }

      if (!JS_EXTS.has(ext) || noComments === null) return false;
      let m;

      // The web backend loads the same ordered list in the worklet and the worker.
      if (rel === 'ui/web-backend.js' && /\bfor\s*\(const\s+(\w+)\s+of\s+ENGINE\)\s+await\s+\w+\.audioWorklet\.addModule\(\1\)/.test(noComments)) {
        const files = /\bconst\s+ENGINE\s*=\s*\[([^\]]*)\]/.exec(noComments);
        for (const entry of files?.[1]?.split(',') || []) {
          const spec = /^\s*(['"])([^'"\n]+)\1\s*$/.exec(entry)?.[2];
          const target = spec && resolveRelative(rel, spec, fileSet, false);
          if (target) addDirect('f:' + target, 'script', CERTAINTY.script);
        }
      }

      // Stellate lazy export loader
      const exportLoadRx = /\bloadExportFiles\s*\(([^)]+)\)/g;
      while ((m = exportLoadRx.exec(noComments))) {
        const srx = /['"]([^'"\n]+)['"]/g;
        let sm;
        while ((sm = srx.exec(m[1]))) {
          const target = resolveRelative(rel, sm[1], fileSet, false);
          if (target) addDirect('f:' + target, testFile && !isTestFile(target) ? 'test' : 'script', CERTAINTY.script);
        }
      }

      // ui/os/packages.json manifest references & named package loads
      if (noComments.includes('packages.json') && fileSet.has('ui/os/packages.json')) {
        addDirect('f:ui/os/packages.json', 'package', CERTAINTY.package);
        const pkNameRx = /\bpk\(\s*['"]([a-z0-9_-]+)['"]\s*\)/g;
        while ((m = pkNameRx.exec(noComments))) {
          const files = pkgInfo.pkgFiles.get(m[1]);
          if (files) {
            for (const pf of files) addDirect('f:' + pf, testFile ? 'test' : 'package', CERTAINTY.package);
          }
        }
      }

      // Stellate test path conventions (products/, wasm/, .spl, bare read('x.js') -> ui/x.js)
      if (testFile) {
        const repoPathRx = /['"]((?:products|wasm)\/[A-Za-z0-9_./-]+\.(?:js|mjs|cjs|ts|cpp|c|h|hpp|spl|json|html|css)|(?:ui|src|tools)\/[A-Za-z0-9_./-]+\.spl)['"]/g;
        while ((m = repoPathRx.exec(noComments))) {
          if (fileSet.has(m[1]) && !isTestFile(m[1])) addDirect('f:' + m[1], 'test', CERTAINTY.test);
        }
        const bareRx = /\bread\(\s*['"]([A-Za-z0-9_-]+\.(?:js|mjs))['"]\s*\)/g;
        while ((m = bareRx.exec(noComments))) {
          const uiCand = 'ui/' + m[1];
          if (fileSet.has(uiCand) && !isTestFile(uiCand)) addDirect('f:' + uiCand, 'test', 0.85);
          else addDirect('f:' + m[1], 'test', CERTAINTY.guess);
        }
      }

      // ui/os command definitions & invocations
      const isCmdDefFile = rel.startsWith('ui/os/app/') || noComments.includes('C.def') || noComments.includes('C.defs');
      if (isCmdDefFile) {
        const defRx = /\b(?:C|S88C)\.def\(\s*['"]([a-zA-Z][\w.-]*)['"]/g;
        while ((m = defRx.exec(noComments))) definedCmds.add(m[1]);
        const objIdRx = /\{\s*id:\s*['"]([a-zA-Z][\w]*\.[a-zA-Z][\w.-]*)['"]/g;
        while ((m = objIdRx.exec(noComments))) definedCmds.add(m[1]);
      }
      const execRx = /\b(?:S88C|C)\.(?:exec|can|get|whyNot|run|act)\(\s*['"]([a-zA-Z][\w]*\.[a-zA-Z][\w.-]*)['"]/g;
      while ((m = execRx.exec(noComments))) calledCmds.set(m[1], (calledCmds.get(m[1]) || 0) + 1);
      if (rel.startsWith('tests/commands/')) {
        const testCmdRx = /\b(?:act|run|ok|no|go|doCmd)\(\s*['"]([a-zA-Z][\w]*\.[a-zA-Z][\w.-]*)['"]/g;
        while ((m = testCmdRx.exec(noComments))) calledCmds.set(m[1], (calledCmds.get(m[1]) || 0) + 1);
      }

      // S88* global definitions & reads
      const stripped = stripCommentsAndStrings(text);
      const defGlobRx = /\b(?:window|root|globalThis|self|g)\.(S88[A-Za-z0-9_]*)\s*=(?!=)\s*((?:window|root|globalThis|self|g)\.\1\s*\|\|)?/g;
      while ((m = defGlobRx.exec(stripped))) {
        const gName = m[1];
        if (ENV_GLOBALS.has(gName)) continue;
        const isCond = !!m[2];
        const prev = definedGlobals.get(gName);
        if (!prev || (!isCond && prev.conditional)) definedGlobals.set(gName, { conditional: isCond });
      }
      const readGlobRx = /\b(S88[A-Z][A-Za-z0-9_]*)\b/g;
      while ((m = readGlobRx.exec(stripped))) {
        const gName = m[1];
        if (ENV_GLOBALS.has(gName)) continue;
        readGlobals.set(gName, (readGlobals.get(gName) || 0) + 1);
      }
      const s88Rx = /\b(?:window|root|globalThis)\.(S88)\b(?!\s*=(?!=))/g;
      while ((m = s88Rx.exec(stripped))) {
        readGlobals.set('S88', (readGlobals.get('S88') || 0) + 1);
      }
      return false;
    },
    resolveGlobalTieBreak(_gName, defs, unconditional, state) {
      const order = state.pkgInfo.fileOrder;
      if (unconditional.length > 1) {
        const loaded = unconditional.filter(rel => order.has(rel));
        return loaded.length === 1 ? loaded[0] : '';
      }
      let bestRel = '';
      let bestOrd = Infinity;
      for (const rel of defs.keys()) {
        const ord = order.get(rel);
        if (ord !== undefined && ord < bestOrd) {
          bestOrd = ord;
          bestRel = rel;
        }
      }
      return bestRel;
    },
  },
};
