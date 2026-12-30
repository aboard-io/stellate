#!/usr/bin/env node
// Single source of truth for open-source credits (credits.json).
//   node tools/credits.mjs          writes ui/docs/credits.md, ui/licenses.txt, and blocks in ui/CREDITS.txt and docs/handbook/credits.md
//   node tools/credits.mjs --check  verifies all outputs are current and every vendored, npm, CMake, font, and Python tool is credited
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VALID_SCOPES = new Set(['app', 'plugins', 'build', 'docs', 'training', 'ideas']);
const VALID_GROUPS = new Set(['sound', 'page', 'build', 'ideas']);
const START_MARK = '<!-- credits:start -->';
const END_MARK = '<!-- credits:end -->';

// Allowed SPDX licenses for transitive packages in package-lock.json (dev/build/test tools).
export const ALLOWED_TRANSITIVE_LICENSES = new Set([
  'MIT',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'MPL-2.0',
  '0BSD',
  'MIT-0',
  'Unlicense',
  'CC0-1.0',
  'Zlib',
  'Python-2.0',
  'BlueOak-1.0.0',
  'CC-BY-4.0',
]);

// Python 3 standard library top-level module names (Python 3.10-3.13 + common internal/future modules).
const PYTHON_STDLIB = new Set([
  '__future__', '_abc', '_ast', '_bisect', '_blake2', '_codecs', '_collections', '_collections_abc',
  '_compat_pickle', '_compression', '_contextvars', '_csv', '_ctypes', '_datetime', '_decimal',
  '_elementtree', '_functools', '_hashlib', '_heapq', '_imp', '_io', '_json', '_locale', '_lzma',
  '_markupbase', '_md5', '_operator', '_osx_support', '_pickle', '_posixshmem', '_posixsubprocess',
  '_py_abc', '_pydatetime', '_pydecimal', '_pyio', '_queue', '_random', '_sha1', '_sha256', '_sha3',
  '_sha512', '_signal', '_sitebuiltins', '_socket', '_sqlite3', '_sre', '_ssl', '_stat', '_statistics',
  '_string', '_strptime', '_struct', '_symtable', '_thread', '_threading_local', '_tkinter', '_tokenize',
  '_tracemalloc', '_typing', '_uuid', '_warnings', '_weakref', '_weakrefset', '_zoneinfo',
  'abc', 'aifc', 'antigravity', 'argparse', 'array', 'ast', 'asynchat', 'asyncio', 'asyncore', 'atexit',
  'audioop', 'base64', 'bdb', 'binascii', 'binhex', 'bisect', 'builtins', 'bz2', 'calendar', 'cgi',
  'cgitb', 'chunk', 'cmath', 'cmd', 'code', 'codecs', 'codeop', 'collections', 'colorsys', 'compileall',
  'concurrent', 'configparser', 'contextlib', 'contextvars', 'copy', 'copyreg', 'cProfile', 'crypt',
  'csv', 'ctypes', 'curses', 'dataclasses', 'datetime', 'dbm', 'decimal', 'difflib', 'dis', 'distutils',
  'doctest', 'email', 'encodings', 'ensurepip', 'enum', 'errno', 'faulthandler', 'fcntl', 'filecmp',
  'fileinput', 'fnmatch', 'fractions', 'ftplib', 'functools', 'gc', 'genericpath', 'getopt', 'getpass',
  'gettext', 'glob', 'graphlib', 'grp', 'gzip', 'hashlib', 'heapq', 'hmac', 'html', 'http', 'idlelib',
  'imaplib', 'imghdr', 'imp', 'importlib', 'inspect', 'io', 'ipaddress', 'itertools', 'json', 'keyword',
  'lib2to3', 'linecache', 'locale', 'logging', 'lzma', 'mailbox', 'mailcap', 'marshal', 'math',
  'mimetypes', 'mmap', 'modulefinder', 'msilib', 'msvcrt', 'multiprocessing', 'netrc', 'nis', 'nntplib',
  'nt', 'ntpath', 'nturl2path', 'numbers', 'opcode', 'operator', 'optparse', 'os', 'ossaudiodev',
  'pathlib', 'pdb', 'pickle', 'pickletools', 'pipes', 'pkgutil', 'platform', 'plistlib', 'poplib',
  'posix', 'posixpath', 'pprint', 'profile', 'pstats', 'pty', 'pwd', 'py_compile', 'pyclbr', 'pydoc',
  'pydoc_data', 'pyexpat', 'queue', 'quopri', 'random', 're', 'readline', 'reprlib', 'resource',
  'rlcompleter', 'runpy', 'sched', 'secrets', 'select', 'selectors', 'shelve', 'shlex', 'shutil',
  'signal', 'site', 'smtpd', 'smtplib', 'sndhdr', 'socket', 'socketserver', 'spwd', 'sqlite3',
  'sre_compile', 'sre_constants', 'sre_parse', 'ssl', 'stat', 'statistics', 'string', 'stringprep',
  'struct', 'subprocess', 'sunau', 'symtable', 'sys', 'sysconfig', 'syslog', 'tabnanny', 'tarfile',
  'telnetlib', 'tempfile', 'termios', 'test', 'textwrap', 'this', 'threading', 'time', 'timeit',
  'tkinter', 'token', 'tokenize', 'tomllib', 'trace', 'traceback', 'tracemalloc', 'tty', 'turtle',
  'turtledemo', 'types', 'typing', 'unicodedata', 'unittest', 'urllib', 'uu', 'uuid', 'venv',
  'warnings', 'wave', 'weakref', 'webbrowser', 'winreg', 'winsound', 'wsgiref', 'xdrlib', 'xml',
  'xmlrpc', 'zipapp', 'zipfile', 'zipimport', 'zlib', 'zoneinfo',
]);

/** @param {string | string[] | undefined} text */
function textPaths(text) {
  if (!text) return [];
  return Array.isArray(text) ? text.filter(Boolean) : [text];
}

/** @param {string} [root] */
export function loadCredits(root = ROOT) {
  const file = path.join(root, 'credits.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return data.entries || [];
}

/**
 * Returns every credit entry that ships in native plug-ins, with its verbatim license texts loaded.
 * @param {string} [root]
 */
export function pluginCredits(root = ROOT) {
  return loadCredits(root)
    .filter(e => Array.isArray(e.in) && e.in.includes('plugins'))
    .map(e => {
      const texts = textPaths(e.text).map(rel => ({
        path: rel,
        text: fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n').trimEnd(),
      }));
      const template = 'Copyright [yyyy] [name of copyright owner]';
      let notice = e.notice;
      if (notice && texts[0]?.text.includes(template)) {
        texts[0].text = texts[0].text.replace(template, notice);
        notice = '';
      }
      if (e.noticeEnd) {
        const header=texts[0];
        if (!header) throw Error(e.id);
        const end=header.text.indexOf(e.noticeEnd);
        if (end<100) throw Error('Missing notice in '+header.path);
        header.text=header.text.slice(0,end+e.noticeEnd.length).replace(/#ifndef$/, '').trimEnd();
      }
      return {
        id: e.id,
        name: e.name,
        does: e.does,
        author: e.author,
        license: e.license,
        home: e.home,
        files: e.files || [],
        text: e.text,
        texts,
        licenseText: [notice,...texts.map(t => t.text)].filter(Boolean).join('\n\n'),
      };
    });
}

/** Group key for an entry in the manual chapter.
 * @param {{ recording?: boolean; group?: string; in: string[] }} entry */
function groupOf(entry) {
  if (entry.recording) return 'recordings';
  if (entry.group && VALID_GROUPS.has(entry.group)) return entry.group;
  if (entry.in.includes('ideas')) return 'ideas';
  if (entry.in.includes('app')) return 'page';
  if (entry.in.includes('plugins')) return 'sound';
  return 'build';
}

const MANUAL_GROUPS = [
  ['sound', 'What makes the sound'],
  ['recordings', 'Wind measurements'],
  ['page', 'What draws the page'],
  ['build', 'What builds it'],
  ['ideas', 'What STELLATE learned from'],
];

const CC_BY_4 = 'https://creativecommons.org/licenses/by/4.0/';
/** @param {string} license */
const licenseLink = license => license === 'CC BY 4.0' ? `[${license}](${CC_BY_4})` : license;

/** Render ui/docs/credits.md according to the manual standard. */
export function renderManual(entries) {
  const lines = [
    '# Open source',
    '',
    '<!-- about -->',
    '<!-- Generated by tools/credits.mjs from credits.json -->',
    '',
    'STELLATE is MIT-licensed software built with open source libraries, fonts, tools, and published research. Each library keeps its own license.',
    '',
  ];

  for (const [key, title] of MANUAL_GROUPS) {
    const items = entries.filter(e => groupOf(e) === key);
    if (!items.length) continue;
    lines.push('## ' + title, '');
    for (const e of items) {
      const name = e.home ? `[${e.name}](${e.home})` : e.name;
      const lic = e.license ? ` (${licenseLink(e.license.replace(/\s*—\s*/g, ': '))})` : '';
      const does = e.does.endsWith('.') ? e.does : e.does + '.';
      lines.push(`- ${name} by ${e.author}${lic}. ${does}`);
    }
    lines.push('');
  }

  lines.push(
    '## Sounds, scores, and pictures',
    '',
    'Recordings, sample banks, voice data, classical scores, photos, and archive film clips carry their own notices.',
    '',
    '- [Sound, score, and picture credits](../CREDITS.txt): sources and terms for samples, voices, scores, photos, and film clips.',
    '- [Score credits](../../docs/SCORE-CREDITS.md): editions, transcribers, sources, and terms for each score.',
    '- [Full license texts](../licenses.txt): verbatim license text for every open source component shipped in the page.',
    '',
  );

  return lines.join('\n');
}

/**
 * Split a verbatim license text into { header, body, key } when the license body is a standard
 * deduplicable text (SIL OFL 1.1 or plain MIT) so identical license bodies appear once with
 * every entry's verbatim copyright notice listed above it.
 */
function splitLicense(raw) {
  const clean = raw.replace(/\r\n/g, '\n').trim();

  // 1. SIL OFL 1.1: preserve each font's verbatim copyright/RFN lines; deduplicate the OFL 1.1 text.
  const oflMarker = '-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------';
  const oflIdx = clean.indexOf(oflMarker);
  if (oflIdx > 0) {
    const before = clean.slice(0, oflIdx).trim();
    const copyrightLines = before.split('\n').filter(l => /copyright|reserved font name/i.test(l)).join('\n').trim();
    const body = clean.slice(oflIdx).trim();
    return {
      kind: 'ofl',
      header: copyrightLines || before,
      body,
      key: 'OFL-1.1:' + body.replace(/\s+/g, ' '),
    };
  }

  // 2. Pure single-license MIT files (optional "MIT License" heading + Copyright lines + Permission...IN THE SOFTWARE.)
  const permIdx = clean.indexOf('Permission is hereby granted, free of charge,');
  if (permIdx > 0 && /IN\s+THE\s+SOFTWARE\.$/.test(clean)) {
    const before = clean.slice(0, permIdx).trim();
    const beforeLines = before.split('\n').map(l => l.trim()).filter(Boolean);
    const nonHeader = beforeLines.filter(l => !/^MIT License$/i.test(l) && !/^The MIT License/i.test(l));
    if (nonHeader.length > 0 && nonHeader.every(l => /^Copyright\b/i.test(l))) {
      const body = clean.slice(permIdx).trim();
      return {
        kind: 'mit',
        header: nonHeader.join('\n'),
        body,
        key: 'MIT:' + body.replace(/\s+/g, ' '),
      };
    }
  }

  // 3. Apache License 2.0 (identical terms up to END OF TERMS AND CONDITIONS, optional appendix with Copyright line)
  const apacheEnd = 'END OF TERMS AND CONDITIONS';
  const apacheEndIdx = clean.indexOf(apacheEnd);
  if (clean.includes('Apache License') && clean.includes('Version 2.0, January 2004') && apacheEndIdx > 0) {
    const body = clean.slice(0, apacheEndIdx + apacheEnd.length).trim();
    const after = clean.slice(apacheEndIdx + apacheEnd.length).trim();
    const copyrightLines = after.split('\n').map(l => l.trim()).filter(l => /^Copyright\b/i.test(l) && !/\[yyyy\]/.test(l)).join('\n');
    return {
      kind: 'apache2',
      header: copyrightLines,
      body,
      key: 'APACHE-2.0:' + body.replace(/\s+/g, ' '),
    };
  }

  // 4. Any other license (BSD, LGPL, GPL, compound, etc.): deduplicate only when body is byte-equivalent.
  return {
    kind: 'exact',
    header: '',
    body: clean,
    key: 'EXACT:' + clean.replace(/[ \t]+$/gm, ''),
  };
}

/**
 * Render ui/licenses.txt: verbatim license text of everything shipped in the page (`in` includes `app`),
 * each under its name, printing identical license bodies once while keeping every copyright line verbatim.
 */
export function renderLicenses(entries, root = ROOT) {
  const shipped = entries.filter(e => Array.isArray(e.in) && e.in.includes('app'));
  /** @type {Map<string, { kind: string, body: string, owners: { name: string, license: string, header: string }[] }>} */
  const groups = new Map();
  /** @type {string[]} */
  const order = [];

  for (const e of shipped) {
    const paths = textPaths(e.text);
    const raw = paths.map(rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n').trim()).join('\n\n');
    const part = splitLicense(raw);
    if (!groups.has(part.key)) {
      groups.set(part.key, { kind: part.kind, body: part.body, owners: [] });
      order.push(part.key);
    }
    groups.get(part.key).owners.push({ name: e.name, license: e.license, header: part.header });
  }

  const out = [
    'STELLATE 88: Third-Party Open Source Licenses (Web Application)',
    '===============================================================',
    '',
    'Generated by tools/credits.mjs from credits.json.',
    'Verbatim license texts for open source libraries, runtime components, and fonts shipped in the page.',
    'For sounds, scores, photos, and archive film clips, see ui/CREDITS.txt.',
    '',
  ];

  for (const key of order) {
    const g = groups.get(key);
    out.push('===============================================================================');
    if (g.owners.length === 1) {
      const o = g.owners[0];
      out.push(`${o.name}${o.license ? ` (${o.license})` : ''}`);
      out.push('===============================================================================');
      out.push('');
      if (o.header) out.push(o.header, '');
      out.push(g.body, '');
    } else {
      const licenseTag = [...new Set(g.owners.map(o => o.license).filter(Boolean))].join(', ');
      out.push(g.owners.map(o => o.name).join(', ') + (licenseTag ? ` (${licenseTag})` : ''));
      out.push('===============================================================================');
      out.push('');
      const withHeaders = g.owners.filter(o => o.header);
      if (withHeaders.length) {
        for (const o of withHeaders) {
          out.push(`${o.name}:`);
          for (const ln of o.header.split('\n')) out.push('  ' + ln);
        }
        out.push('');
      }
      out.push(g.body, '');
    }
  }

  return out.join('\n').trimEnd() + '\n';
}

const escCell = s => String(s || '').replace(/\|/g, '\\|');

/** Render the marked tool-tables block inside docs/handbook/credits.md. */
export function renderHandbookBlock(entries) {
  const relFromHandbook = p => '../../' + p;
  const noticeCell = e => {
    const paths = textPaths(e.text);
    const lic = e.license || 'Reference';
    if (!paths.length) return licenseLink(escCell(lic));
    if (paths.length === 1) return `[${escCell(lic)}](${relFromHandbook(paths[0])})`;
    return `${escCell(lic)} (${paths.map(p => `[${path.basename(p)}](${relFromHandbook(p)})`).join(', ')})`;
  };

  const table = (title, items) => {
    const rows = [
      `## ${title}`,
      '',
      '| Component | Author | License | What it does |',
      '| --- | --- | --- | --- |',
    ];
    for (const e of items) {
      const name = e.home ? `[${escCell(e.name)}](${e.home})` : escCell(e.name);
      rows.push(`| ${name} | ${escCell(e.author)} | ${noticeCell(e)} | ${escCell(e.does)} |`);
    }
    rows.push('');
    return rows.join('\n');
  };

  const engine = entries.filter(e => groupOf(e) === 'sound');
  const browser = entries.filter(e => groupOf(e) === 'page');
  const build = entries.filter(e => groupOf(e) === 'build');
  const ideas = entries.filter(e => groupOf(e) === 'ideas');

  return [
    START_MARK,
    '<!-- Generated by tools/credits.mjs from credits.json -->',
    '',
    table('Browser and interface', browser),
    table('Engine and plug-ins', engine),
    'The 27 native parts share one processor. CLAP, clap-wrapper and the VST3 SDK use the MIT licence. AudioUnitSDK uses Apache-2.0. The optional studio and legacy builds have separate dependencies.',
    '',
    table('Wind measurements', entries.filter((/** @type {{ recording?: boolean }} */ e) => e.recording)),
    table('Build, documentation and training', build),
    table('Algorithms and references', ideas),
    END_MARK,
  ].join('\n');
}

// The score importer owns the tail of CREDITS.txt. Keep the recording
// notices in their own marked section above it.
/**
 * @param {string} existing
 * @param {{ recording?: boolean; name: string; author: string; license: string; does: string; home: string }[]} entries
 */
function updateRecordingCredits(existing, entries) {
  const start = '23. Wind measurements';
  const end = '24. The scores (';
  const a = existing.indexOf(start), b = existing.indexOf(end);
  if (a < 0 || b < a) throw new Error('Missing wind measurement markers in ui/CREDITS.txt');
  const lines = [start, '-'.repeat(start.length), 'The wind models use measurements. They contain no audio from these recordings.', ''];
  for (const e of entries.filter(e => e.recording)) {
    lines.push(e.name + ' by ' + e.author + ' (' + e.license + ').', e.does, '  ' + e.home);
    if (e.license === 'CC BY 4.0') lines.push('  ' + CC_BY_4);
    lines.push('');
  }
  return existing.slice(0, a) + lines.join('\n') + '\n' + existing.slice(b);
}

/** Replace the marked block in docs/handbook/credits.md. */
export function updateHandbookText(existing, entries) {
  const start = existing.indexOf(START_MARK);
  const end = existing.indexOf(END_MARK);
  if (start < 0 || end < 0 || end < start) {
    throw new Error(`docs/handbook/credits.md is missing ${START_MARK} ... ${END_MARK} markers`);
  }
  return existing.slice(0, start) + renderHandbookBlock(entries) + existing.slice(end + END_MARK.length);
}

/** Scan CMakeLists.txt and cmake/*.cmake for FetchContent_Declare(name ...). */
function scanCmakeFetchContent(root) {
  const files = [];
  const top = path.join(root, 'CMakeLists.txt');
  if (fs.existsSync(top)) files.push(top);
  const cmakeDir = path.join(root, 'cmake');
  if (fs.existsSync(cmakeDir)) {
    for (const f of fs.readdirSync(cmakeDir)) {
      if (f.endsWith('.cmake')) files.push(path.join(cmakeDir, f));
    }
  }
  const found = new Map();
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8').replace(/#[^\n]*/g, '');
    for (const m of src.matchAll(/\bFetchContent_Declare\s*\(\s*([A-Za-z0-9_.-]+)/gi)) {
      const name = m[1].toLowerCase();
      if (!found.has(name)) found.set(name, path.relative(root, file));
    }
  }
  return found;
}

/** Scan tools/**\/*.py for top-level non-stdlib, non-local Python imports. */
function scanPythonImports(root) {
  const toolsDir = path.join(root, 'tools');
  if (!fs.existsSync(toolsDir)) return new Map();
  const pyFiles = [];
  const localNames = new Set();
  const walk = dir => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === '__pycache__' || ent.name.startsWith('.')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        localNames.add(ent.name);
        walk(full);
      } else if (ent.name.endsWith('.py')) {
        localNames.add(ent.name.slice(0, -3));
        pyFiles.push(full);
      }
    }
  };
  walk(toolsDir);

  const imports = new Map();
  for (const file of pyFiles) {
    let src = fs.readFileSync(file, 'utf8');
    // Strip triple-quoted strings (docstrings/embedded code) and comments.
    src = src.replace(/"""[\s\S]*?"""|'''[\s\S]*?'''/g, '""');
    for (const rawLine of src.split('\n')) {
      const line = rawLine.replace(/#.*$/, '').trim();
      if (!line) continue;
      let m;
      if ((m = /^import\s+(.+)$/.exec(line))) {
        for (const part of m[1].split(',')) {
          const mod = part.trim().split(/\s+as\s+/)[0].trim().split('.')[0];
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(mod) && !PYTHON_STDLIB.has(mod) && !localNames.has(mod)) {
            if (!imports.has(mod)) imports.set(mod, path.relative(root, file));
          }
        }
      } else if ((m = /^from\s+([A-Za-z_][A-Za-z0-9_.]*)\s+import\b/.exec(line))) {
        const mod = m[1].split('.')[0];
        if (!PYTHON_STDLIB.has(mod) && !localNames.has(mod)) {
          if (!imports.has(mod)) imports.set(mod, path.relative(root, file));
        }
      }
    }
  }
  return imports;
}

/** Check whether an SPDX license string/expression is allowed for transitive npm packages. */
function isAllowedLicense(expr) {
  if (!expr || typeof expr !== 'string') return false;
  const trimmed = expr.trim().replace(/^\(+|\)+$/g, '').trim();
  if (ALLOWED_TRANSITIVE_LICENSES.has(trimmed)) return true;
  if (/\bOR\b/.test(trimmed)) {
    return trimmed.split(/\s+OR\s+/).some(branch => isAllowedLicense(branch));
  }
  if (/\bAND\b/.test(trimmed)) {
    return trimmed.split(/\s+AND\s+/).every(branch => isAllowedLicense(branch));
  }
  return false;
}

/** Does any entry's `files` (or `text`) cover a repo-relative path? */
function coversPath(entries, relPath, includeText = false) {
  const norm = relPath.replace(/\\/g, '/').replace(/\/+$/, '');
  for (const e of entries) {
    const candidates = [...(e.files || []), ...(includeText ? textPaths(e.text) : [])];
    for (const c of candidates) {
      const cn = String(c).replace(/\\/g, '/').replace(/\/+$/, '');
      if (cn === norm || norm.startsWith(cn + '/') || cn.startsWith(norm + '/')) return true;
    }
  }
  return false;
}

/** Run every invariant check against credits.json, disk files, and generated outputs. */
export function checkCredits(root = ROOT) {
  const errors = [];
  const rawJson = fs.readFileSync(path.join(root, 'credits.json'), 'utf8');
  if (/\/Users\/|\/home\/|[A-Za-z]:\\/.test(rawJson)) {
    errors.push('credits.json contains a machine-specific file path');
  }

  const entries = loadCredits(root);
  const ids = new Set();

  // 1. Entry schema, file existence, and shipped license text checks
  for (const e of entries) {
    if (!e.id || typeof e.id !== 'string') errors.push('entry missing string id');
    else if (ids.has(e.id)) errors.push(`duplicate id in credits.json: ${e.id}`);
    else ids.add(e.id);

    for (const field of ['name', 'does', 'author', 'home']) {
      if (!e[field] || typeof e[field] !== 'string') errors.push(`${e.id}: missing ${field}`);
    }
    if (typeof e.license !== 'string') errors.push(`${e.id}: license must be a string`);
    if (!Array.isArray(e.files)) errors.push(`${e.id}: files must be an array`);
    if (!Array.isArray(e.in) || !e.in.length) errors.push(`${e.id}: in must be a non-empty array`);
    else for (const s of e.in) if (!VALID_SCOPES.has(s)) errors.push(`${e.id}: unknown scope "${s}"`);

    for (const f of e.files || []) {
      if (!fs.existsSync(path.join(root, f))) errors.push(`${e.id}: listed file is missing: ${f}`);
    }

    const texts = textPaths(e.text);
    const shipped = Array.isArray(e.in) && (e.in.includes('app') || e.in.includes('plugins'));
    if (shipped && !texts.length) {
      errors.push(`${e.id}: shipped entry (${e.in.join(', ')}) has no verbatim license text`);
    }
    for (const t of texts) {
      const full = path.join(root, t);
      if (!fs.existsSync(full)) {
        errors.push(`${e.id}: license text file is missing: ${t}`);
        continue;
      }
      const body = fs.readFileSync(full, 'utf8');
      if (body.trim().length < 100) {
        errors.push(`${e.id}: license text file is too short to be verbatim: ${t}`);
      }
      if (/should be vendored verbatim|Full LGPL-3\.0 text is published at/i.test(body)) {
        errors.push(`${e.id}: license text file is a summary stub, not verbatim: ${t}`);
      }
    }
  }

  // 2. Every folder in third_party/
  const tpDir = path.join(root, 'third_party');
  if (fs.existsSync(tpDir)) {
    for (const ent of fs.readdirSync(tpDir, { withFileTypes: true })) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      const rel = `third_party/${ent.name}`;
      if (!coversPath(entries, rel)) errors.push(`unlisted folder in third_party/: ${rel}`);
    }
  }

  // 3. Every folder (except licenses) and vendored library file in ui/vendor/
  const vendorDir = path.join(root, 'ui/vendor');
  if (fs.existsSync(vendorDir)) {
    for (const ent of fs.readdirSync(vendorDir, { withFileTypes: true })) {
      if (ent.name.startsWith('.')) continue;
      if (ent.isDirectory()) {
        if (ent.name === 'licenses') continue;
        const rel = `ui/vendor/${ent.name}`;
        if (!coversPath(entries, rel)) errors.push(`unlisted folder in ui/vendor/: ${rel}`);
      } else if (ent.name !== 'README.md') {
        const rel = `ui/vendor/${ent.name}`;
        if (!coversPath(entries, rel)) errors.push(`unlisted file in ui/vendor/: ${rel}`);
      }
    }
  }

  // 4. Every LICENSE in ui/lib/
  const libDir = path.join(root, 'ui/lib');
  if (fs.existsSync(libDir)) {
    const walkLib = dir => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name.startsWith('.')) continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walkLib(full);
        else if (/^LICENSE(?:\.(?:txt|md)|-[A-Za-z0-9._-]+)?$/.test(ent.name)) {
          const rel = path.relative(root, full).split(path.sep).join('/');
          if (!coversPath(entries, rel, true)) errors.push(`unlisted LICENSE in ui/lib/: ${rel}`);
        }
      }
    };
    walkLib(libDir);
  }

  // 5. Every font file in ui/fonts/, tools/fonts/, ui/vendor/
  for (const dirRel of ['ui/fonts', 'tools/fonts', 'ui/vendor']) {
    const dir = path.join(root, dirRel);
    if (!fs.existsSync(dir)) continue;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!ent.isFile() || !/\.(ttf|otf|woff2?)$/i.test(ent.name)) continue;
      const rel = `${dirRel}/${ent.name}`;
      if (!coversPath(entries, rel)) errors.push(`unlisted font: ${rel}`);
    }
  }

  // 6. Every direct dependency of package.json
  const pkgPath = path.join(root, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const direct = new Set([
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.devDependencies || {}),
    ]);
    const coveredPkgs = new Set();
    for (const e of entries) {
      coveredPkgs.add(e.id);
      for (const p of e.packages || []) coveredPkgs.add(p);
    }
    for (const dep of [...direct].sort()) {
      if (!coveredPkgs.has(dep)) errors.push(`unlisted direct package.json dependency: ${dep}`);
    }
  }

  // 7. Transitive licenses from package-lock.json
  const lockPath = path.join(root, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    for (const [pkgKey, info] of Object.entries(lock.packages || {})) {
      if (!pkgKey) continue; // root package
      if (info.link) continue;
      const lic = info.license;
      if (!isAllowedLicense(lic)) {
        errors.push(`disallowed or missing license in package-lock.json for ${pkgKey}: ${lic || '(missing)'}`);
      }
    }
  }

  // 8. Every FetchContent in CMakeLists.txt or cmake/
  const coveredCmake = new Set();
  for (const e of entries) {
    coveredCmake.add(e.id.toLowerCase());
    for (const c of e.cmake || []) coveredCmake.add(c.toLowerCase());
  }
  for (const [name, file] of scanCmakeFetchContent(root)) {
    if (!coveredCmake.has(name)) errors.push(`unlisted CMake FetchContent "${name}" in ${file}`);
  }

  // 9. Every third-party Python import in tools/
  const coveredPy = new Set();
  for (const e of entries) {
    coveredPy.add(e.id.toLowerCase());
    for (const p of e.python || []) coveredPy.add(p.toLowerCase());
  }
  for (const [mod, file] of scanPythonImports(root)) {
    if (!coveredPy.has(mod.toLowerCase())) {
      errors.push(`unlisted Python import "${mod}" in ${file}`);
    }
  }

  // 10. Staleness of generated outputs (only when all license files exist so rendering succeeds)
  const manualPath = path.join(root, 'ui/docs/credits.md');
  const expectedManual = renderManual(entries);
  if (!fs.existsSync(manualPath) || fs.readFileSync(manualPath, 'utf8') !== expectedManual) {
    errors.push('ui/docs/credits.md is missing or stale: run node tools/credits.mjs');
  }

  const licensesPath = path.join(root, 'ui/licenses.txt');
  const missingTexts = errors.some(e => e.includes('license text file is missing'));
  if (!missingTexts) {
    const expectedLicenses = renderLicenses(entries, root);
    if (!fs.existsSync(licensesPath) || fs.readFileSync(licensesPath, 'utf8') !== expectedLicenses) {
      errors.push('ui/licenses.txt is missing or stale: run node tools/credits.mjs');
    }
  }

  const recordings = fs.readFileSync(path.join(root, 'ui/CREDITS.txt'), 'utf8');
  try {
    if (recordings !== updateRecordingCredits(recordings, entries))
      errors.push('ui/CREDITS.txt is stale: run node tools/credits.mjs');
  } catch (err) {
    errors.push(err.message);
  }

  const handbookPath = path.join(root, 'docs/handbook/credits.md');
  if (fs.existsSync(handbookPath)) {
    const curHandbook = fs.readFileSync(handbookPath, 'utf8');
    try {
      const expectedHandbook = updateHandbookText(curHandbook, entries);
      if (curHandbook !== expectedHandbook) {
        errors.push('docs/handbook/credits.md is stale: run node tools/credits.mjs');
      }
    } catch (err) {
      errors.push(err.message);
    }
  }

  return { ok: errors.length === 0, errors };
}

/** Write all generated outputs from credits.json. */
export function writeCredits(root = ROOT) {
  const entries = loadCredits(root);
  const manualPath = path.join(root, 'ui/docs/credits.md');
  const licensesPath = path.join(root, 'ui/licenses.txt');
  const handbookPath = path.join(root, 'docs/handbook/credits.md');

  const recordingPath = path.join(root, 'ui/CREDITS.txt');
  const recordings = fs.readFileSync(recordingPath, 'utf8');
  fs.writeFileSync(recordingPath, updateRecordingCredits(recordings, entries), 'utf8');
  fs.mkdirSync(path.dirname(manualPath), { recursive: true });
  fs.writeFileSync(manualPath, renderManual(entries), 'utf8');
  fs.writeFileSync(licensesPath, renderLicenses(entries, root), 'utf8');

  if (fs.existsSync(handbookPath)) {
    const updated = updateHandbookText(fs.readFileSync(handbookPath, 'utf8'), entries);
    fs.writeFileSync(handbookPath, updated, 'utf8');
  }
  return { entries: entries.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes('--check');
  const rootArg = process.argv.includes('--root') ? path.resolve(process.argv[process.argv.indexOf('--root') + 1]) : ROOT;
  if (check) {
    const res = checkCredits(rootArg);
    if (!res.ok) {
      for (const err of res.errors) console.error('FAIL ' + err);
      console.error(`credits: ${res.errors.length} problem(s)`);
      process.exit(1);
    }
    const entries = loadCredits(rootArg);
    console.log(`credits: ok (${entries.length} entries, outputs current)`);
    process.exit(0);
  } else {
    const { entries } = writeCredits(rootArg);
    console.log(`credits: wrote ui/CREDITS.txt, ui/docs/credits.md, ui/licenses.txt, and docs/handbook/credits.md (${entries} entries)`);
    const res = checkCredits(rootArg);
    if (!res.ok) {
      for (const err of res.errors) console.error('FAIL ' + err);
      process.exit(1);
    }
    console.log('credits: check passed');
    process.exit(0);
  }
}
