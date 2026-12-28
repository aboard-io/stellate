#!/usr/bin/env node
// STELLATE 88 SPL Language Server (LSP, JSON-RPC 2.0 over stdio)
// Supports:
//   - initialize / initialized / shutdown / exit
//   - textDocument/didOpen / didChange / didClose -> textDocument/publishDiagnostics
//   - textDocument/completion
//   - textDocument/hover
//   - textDocument/definition
//   - textDocument/formatting
// Powered by S88Spl, S88Effect, S88SplFmt, and docs/llm/spl-spec.json.

import S88L10n from '../ui/lib/l10n/index.js';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_ROOT = path.join(ROOT, 'ui/spl/libraries');

function loadRuntime() {
  const win = {};
  const ctx = vm.createContext({ S88L10n,
    window: win, console, Math, Map, Set, Object, Array, String, Number, Boolean, RegExp, JSON, Error, Promise,
    Uint8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Float64Array, ArrayBuffer, DataView,
    parseInt, parseFloat, isFinite, isNaN,
  });
  for (const rel of ['ui/os/core/micro.js', 'ui/os/core/spl.js', 'ui/os/core/spl-fmt.js', 'ui/os/core/spl-bands.js', 'ui/os/core/spl-effect.js', 'ui/os/core/spl-game.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  win.S88Effect.setLibResolver(name => {
    if (!name || name.includes('..') || name.startsWith('/')) return null;
    for (const rel of [name + '.spl', path.join('modular', name + '.spl')]) {
      const p = path.join(LIB_ROOT, rel);
      if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
    }
    return null;
  });
  return win;
}

const RT = loadRuntime();
const SPEC = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/llm/spl-spec.json'), 'utf8')); }
  catch { return { keywords: RT.S88Spl.KEYWORDS, builtinFunctions: RT.S88Spl.FUNCS, commands: {}, libraries: {}, domains: { effect: { chipOps: [] } } }; }
})();

const DOCS = new Map(); // uri -> text
let SHUTDOWN = false;

function send(msg) {
  const body = Buffer.from(JSON.stringify(msg), 'utf8');
  process.stdout.write(`Content-Length: ${body.length}\r\n\r\n`);
  process.stdout.write(body);
}

function wordAt(line, ch) {
  let a = ch, b = ch;
  while (a > 0 && /[A-Za-z0-9_.]/.test(line[a - 1])) a--;
  while (b < line.length && /[A-Za-z0-9_.]/.test(line[b])) b++;
  return line.slice(a, b);
}

function diagnose(uri, text) {
  const diags = [];
  const parsed = RT.S88Spl.parse(text);
  if (!parsed.ok) {
    const l = Math.max(0, (parsed.line || 1) - 1);
    diags.push({
      range: { start: { line: l, character: 0 }, end: { line: l, character: 120 } },
      severity: 1,
      source: 'spl',
      message: parsed.error || 'Syntax error',
    });
  } else if (/^\s*effect\s+/m.test(text)) {
    try { RT.S88Effect.from(text); }
    catch (e) {
      const l = Math.max(0, (e.line || 1) - 1);
      diags.push({
        range: { start: { line: l, character: 0 }, end: { line: l, character: 120 } },
        severity: 1,
        source: 'spl-effect',
        message: String(e.message || e),
      });
    }
  }
  send({ jsonrpc: '2.0', method: 'textDocument/publishDiagnostics', params: { uri, diagnostics: diags } });
}

function listLibraries(dir = LIB_ROOT, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listLibraries(full, prefix ? `${prefix}/${ent.name}` : ent.name));
    else if (/(?<!\.test)\.spl$/.test(ent.name)) out.push((prefix ? `${prefix}/` : '') + ent.name.slice(0, -4));
  }
  return out.sort();
}

const LIB_NAMES = listLibraries();

function handleCompletion(params) {
  const text = DOCS.get(params.textDocument.uri) || '';
  const lines = text.split('\n');
  const pos = params.position || { line: 0, character: 0 };
  const curLine = (lines[pos.line] || '').slice(0, pos.character);
  const items = [];

  if (/^\s*use\s+"[^"]*$/.test(curLine)) {
    for (const lib of LIB_NAMES) items.push({ label: lib, kind: 9, detail: 'SPL library' });
    return { isIncomplete: false, items };
  }

  const above = lines.slice(0, pos.line).join('\n');
  const sc = RT.S88Spl.scope(above);
  const seen = new Set();
  const push = (label, kind, detail) => {
    if (!seen.has(label)) { seen.add(label); items.push({ label, kind, detail }); }
  };

  for (const n of sc.names) push(n, 6, 'local');
  for (const f of sc.funcs) push(f, 3, 'function');
  for (const kw of RT.S88Spl.KEYWORDS) push(kw, 14, 'keyword');
  for (const fn of RT.S88Spl.FUNCS) push(fn, 3, 'builtin');
  for (const op of (SPEC.domains?.effect?.chipOps || [])) push(op, 3, 'DSP-88 op');
  const prefix = (/([A-Za-z_][A-Za-z0-9_.]*)$/.exec(curLine) || [])[1] || '';
  for (const [id, args] of Object.entries(SPEC.commands || {})) {
    if (!prefix || id.startsWith(prefix)) push(id, 2, `command (${(args || []).join(', ')})`);
    if (items.length >= 250) break;
  }
  return { isIncomplete: false, items };
}

function handleHover(params) {
  const text = DOCS.get(params.textDocument.uri) || '';
  const lines = text.split('\n');
  const pos = params.position || { line: 0, character: 0 };
  const word = wordAt(lines[pos.line] || '', pos.character);
  if (!word) return null;

  if (SPEC.commands && SPEC.commands[word]) {
    const args = SPEC.commands[word].map(a => `${a}=...`).join(' ');
    return { contents: { kind: 'markdown', value: `**command** \`${word}${args ? ' ' + args : ''}\`` } };
  }
  if (RT.S88Spl.KEYWORDS.includes(word)) {
    return { contents: { kind: 'markdown', value: `**keyword** \`${word}\`` } };
  }
  if (RT.S88Spl.FUNCS.includes(word)) {
    return { contents: { kind: 'markdown', value: `**builtin** \`${word}(...)\`` } };
  }
  if (RT.S88Effect.signatures && RT.S88Effect.signatures[word]) {
    const sig = RT.S88Effect.signatures[word].join(', ');
    return { contents: { kind: 'markdown', value: `**DSP-88 op** \`${word}(${sig})\`` } };
  }
  const parsed = RT.S88Spl.parse(text);
  const d = parsed.defs?.[word] || parsed.dsps?.[word];
  if (d) {
    const pStr = (d.params || (d.ps || []).map(n => ({ name: n }))).map(p => p.name + (p.type ? `: ${p.type}` : '') + (p.default ? ' = ...' : '')).join(', ');
    const ret = d.retType ? ` -> ${d.retType}` : '';
    const kind = d.k === 'dsp' ? 'dsp' : 'def';
    return { contents: { kind: 'markdown', value: `**${kind}** \`${word}(${pStr})${ret}\`` } };
  }
  return null;
}

function handleDefinition(params) {
  const uri = params.textDocument.uri;
  const text = DOCS.get(uri) || '';
  const lines = text.split('\n');
  const pos = params.position || { line: 0, character: 0 };
  const line = lines[pos.line] || '';

  const useMatch = /^\s*use\s+"([^"]+)"/.exec(line);
  if (useMatch) {
    const libPath = path.join(LIB_ROOT, useMatch[1] + '.spl');
    if (fs.existsSync(libPath)) {
      return { uri: pathToFileURL(libPath).href, range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } };
    }
  }

  const word = wordAt(line, pos.character);
  if (!word) return null;
  const base = word.split('.')[0];
  for (let i = 0; i < lines.length; ++i) {
    const reDef = new RegExp(`^\\s*(?:export\\s+)?(?:def|dsp)\\s+${base}\\b`);
    const reLet = new RegExp(`^\\s*let\\s+${base}\\b`);
    const reUse = new RegExp(`^\\s*use\\s+"([^"]+)"\\s+as\\s+${base}\\b`);
    const um = reUse.exec(lines[i]);
    if (um) {
      const libPath = path.join(LIB_ROOT, um[1] + '.spl');
      if (fs.existsSync(libPath)) {
        return { uri: pathToFileURL(libPath).href, range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } };
      }
    }
    if (reDef.test(lines[i]) || reLet.test(lines[i])) {
      return { uri, range: { start: { line: i, character: 0 }, end: { line: i, character: lines[i].length } } };
    }
  }
  return null;
}

function handleFormatting(params) {
  const text = DOCS.get(params.textDocument.uri) || '';
  const formatted = RT.S88SplFmt.format(text, { indent: params.options?.tabSize || 2 });
  if (formatted === text) return [];
  const lines = text.split('\n');
  return [{
    range: {
      start: { line: 0, character: 0 },
      end: { line: lines.length, character: 0 },
    },
    newText: formatted,
  }];
}

function handleMessage(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        capabilities: {
          textDocumentSync: 1,
          completionProvider: { triggerCharacters: ['.', '"', '|'] },
          hoverProvider: true,
          definitionProvider: true,
          documentFormattingProvider: true,
        },
        serverInfo: { name: 'spl-lsp', version: '2.0.0' },
      },
    });
    return;
  }
  if (method === 'initialized') return;
  if (method === 'shutdown') { SHUTDOWN = true; send({ jsonrpc: '2.0', id, result: null }); return; }
  if (method === 'exit') { process.exit(SHUTDOWN ? 0 : 1); }

  if (method === 'textDocument/didOpen') {
    const { uri, text } = params.textDocument;
    DOCS.set(uri, text);
    diagnose(uri, text);
    return;
  }
  if (method === 'textDocument/didChange') {
    const uri = params.textDocument.uri;
    const text = params.contentChanges?.[params.contentChanges.length - 1]?.text ?? '';
    DOCS.set(uri, text);
    diagnose(uri, text);
    return;
  }
  if (method === 'textDocument/didClose') {
    DOCS.delete(params.textDocument.uri);
    return;
  }
  if (method === 'textDocument/completion') { send({ jsonrpc: '2.0', id, result: handleCompletion(params) }); return; }
  if (method === 'textDocument/hover') { send({ jsonrpc: '2.0', id, result: handleHover(params) }); return; }
  if (method === 'textDocument/definition') { send({ jsonrpc: '2.0', id, result: handleDefinition(params) }); return; }
  if (method === 'textDocument/formatting') { send({ jsonrpc: '2.0', id, result: handleFormatting(params) }); return; }

  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

let buf = Buffer.alloc(0);
process.stdin.on('data', chunk => {
  buf = Buffer.concat([buf, chunk]);
  for (;;) {
    const headerEnd = buf.indexOf('\r\n\r\n');
    if (headerEnd < 0) break;
    const header = buf.slice(0, headerEnd).toString('ascii');
    const lenMatch = /Content-Length:\s*(\d+)/i.exec(header);
    if (!lenMatch) { buf = buf.slice(headerEnd + 4); continue; }
    const length = Number(lenMatch[1]);
    const total = headerEnd + 4 + length;
    if (buf.length < total) break;
    const payload = buf.slice(headerEnd + 4, total).toString('utf8');
    buf = buf.slice(total);
    try { handleMessage(JSON.parse(payload)); }
    catch (e) { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: String(e.message || e) } }); }
  }
});
