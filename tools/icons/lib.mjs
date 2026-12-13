// STELLATE 88 icon tools, shared: load the screen's own gfx.js and icons.js into node (so a sheet shows exactly
// the pixels the screen draws), find which commands use each icon, sort the icons into families, and render a page
// of canvas drawing to PNG through headless Chrome (CDP). No dependencies beyond node 22+ and Chrome.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const UI = path.join(ROOT, 'ui');

// ---------------------------------------------------------------- the screen's icons, in node
// iconsFile: an alternative icons.js (the build writes one, the sheet can show it before it is installed)
export function loadG(iconsFile = path.join(UI, 'os/toolkit/icons.js')) {
  const window = {};
  const ctx = vm.createContext({ window, Math, Object, Array, Set, Map, String, Number, JSON, console, Infinity, isFinite });
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/toolkit/gfx.js'), 'utf8'), ctx, { filename: 'gfx.js' });
  vm.runInContext(fs.readFileSync(iconsFile, 'utf8'), ctx, { filename: 'icons.js' });
  const G = window.S88G;
  G.alpha = () => {};
  return G;
}
// the colours of an icon's bitmap of size n, as the screen draws them: rows of '#rrggbb' or null
export function cells(G, name, n, ink = 'ink', acc = null) {
  let out = null;
  const pm = G.pixmap;
  G.pixmap = (key, w, h, sc, cell) => { out = []; for (let j = 0; j < h; ++j) { const r = []; for (let i = 0; i < w; ++i) { const c = cell(i, j); r.push(c ? G.col(c) : null); } out.push(r); } };
  try { G.icon(name, 0, 0, ink, acc, n); } finally { G.pixmap = pm; }
  return out;
}
export function pointerCells(G, name) {
  let out = null;
  const pm = G.pixmap;
  G.pixmap = (key, w, h, sc, cell) => { if (!key.startsWith('p:')) return; out = []; for (let j = 0; j < h; ++j) { const r = []; for (let i = 0; i < w; ++i) { const c = cell(i, j); r.push(c ? G.col(c) : null); } out.push(r); } };
  try { G.pointer(name, 0, 0); } finally { G.pixmap = pm; }
  return { cells: out, hot: G.POINTERS[name].h };
}

// ---------------------------------------------------------------- who uses an icon
// A static read of ui/os: every `icon:` on a line with a command id (or cmd:, or a page key), every G.icon('...')
// call, and the few tables that map things to icons. Returns name -> [uses].
export function usage(G) {
  const names = new Set(Object.keys(G.ICONS)), use = new Map();
  const add = (n, who) => { if (!names.has(n)) return; if (!use.has(n)) use.set(n, new Set()); use.get(n).add(who); };
  const model = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(UI, 'model.js'), 'utf8'), model);
  for (const {name} of model.window.S88.INSERT_TYPES) if (name !== 'OFF') add('fx:' + name, 'insert.type');
  for (const name of model.window.S88.FX_TYPES) if (name !== 'OFF') add('fx:' + name, 'fx.type');
  const files = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js') && f !== 'icons.js' && f !== 'icons-src.js') files.push(p); } };
  walk(path.join(UI, 'os'));
  const lits = s => [...s.matchAll(/'([^'\\]*)'/g)].map(m => m[1]);
  // the expression after `at` up to its end: a comma at depth 0 followed by `key:`, or an unmatched closer
  const expr = (line, at) => {
    let d = 0, q = null;
    for (let i = at; i < line.length; ++i) {
      const ch = line[i];
      if (q) { if (ch === '\\') ++i; else if (ch === q) q = null; continue; }
      if (ch === "'" || ch === '"' || ch === '`') { q = ch; continue; }
      if ('([{'.includes(ch)) d++;
      else if (')]}'.includes(ch)) { if (d === 0) return line.slice(at, i); d--; }
      else if (ch === ',' && d === 0 && /^,\s*[A-Za-z_$][\w$]*\s*:/.test(line.slice(i))) return line.slice(at, i);
    }
    return line.slice(at);
  };
  for (const f of files) {
    const base = path.basename(f, '.js'), lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, li) => {
      if (line.startsWith('const shapeIcons =')) for (const name of lits(line)) add(name, 'motion.add');
      const flip = /\bflip\('(vid\.\w+)', '[^']+', '[^']+', '(\w+)'/.exec(line);
      if (flip) add(flip[2],flip[1]);
      if (base === 'commands' && /'drum[A-Z]/.test(line)) for (const icon of lits(line)) add(icon,'drum.pad');
      if (base === 'notes') for (const [,key,icon] of line.matchAll(/\['(gate|tie|slide|accent)', '[A-Z]+', '(\w+)'/g)) add(icon,'step.'+key);
      const masterSwitch = base==='mix' && line.match(/^\s*\['(\w+)', '[^']+', '(mix[A-Z]\w+)'/);
      if (masterSwitch) add(masterSwitch[2], 'mix.'+masterSwitch[1]);
      if (!/icon|ICON/.test(line)) return;
      const who = at => {
        const before = line.slice(0, at);
        const m = [...before.matchAll(/\b(id|cmd|key): '([^']+)'/g)].pop();
        if (m) return m[1] === 'key' ? 'page ' + m[2] : m[2];
        const lb = [...before.matchAll(/label: '([^']+)'/g)].pop();
        return base + (lb ? ' ' + lb[1] : ':' + (li + 1));
      };
      for (const m of line.matchAll(/\bicon:\s*/g)) {
        const at = m.index + m[0].length, e = expr(line, at), w = who(m.index);
        for (const s of lits(e)) add(s, w);
        if (/remix\.pad/.test(line)) for (const n of names) if (n.startsWith('rx:')) add(n, w);
        if (/'T_' \+/.test(e)) for (const n of names) if (n.startsWith('T_')) add(n, w);
        if (/mangleIcon/.test(e)) for (const n of names) if (n.startsWith('mg:')) add(n, w);
      }
      for (const m of line.matchAll(/G\.icon\(/g)) {
        const e = expr(line, m.index + m[0].length), first = e.split(/,\s*(?=[\w.]+\s*[+,)])/)[0], w = who(m.index);
        const tag = w.includes(':') || w.startsWith(base) ? 'drawn in ' + base : w;
        for (const s of lits(first)) add(s, tag);
        if (/MODE_ICON/.test(first)) for (const n of ['mPOLY', 'mMONO', 'mDRUMS']) add(n, 'track header (' + base + ')');
        if (/'T_' \+/.test(first)) for (const n of names) if (n.startsWith('T_')) add(n, 'operator card (' + base + ')');
        if (/ICON\[/.test(first)) for (const s of lits(line.slice(0, m.index))) add(s, 'mix insert');
      }
      if (/MODE_ICON =|const ICON = |FX_ICON|MANGLE_ICON/.test(line)) for (const s of lits(line)) add(s, base + ' table');
    });
  }
  // Use the same metadata as the menus. A program may be the only place
  // where an icon is named, including programs added by a contributor.
  const catalog = { window: { S88App: {} } };
  vm.runInNewContext(fs.readFileSync(path.join(UI, 'os/app/spl-catalog.js'), 'utf8'), catalog);
  for (const [program, info] of Object.entries(catalog.window.S88App.splMetadata))
    if (info.icon) add(info.icon, program + '.spl');
  for (const entry of catalog.window.S88App.editorStudios) add(entry.icon,'libraries/studios.spl');
  // kit.js draws these itself
  add('caret', 'menu button (kit)'); add('up', 'list scroll (kit)'); add('down', 'list scroll (kit)'); add('gear', 'dialog title (kit)');
  return new Map([...use].map(([k, v]) => [k, [...v]]));
}

// ---------------------------------------------------------------- families
export const FAMILIES = [
  ["studios", "Studios", n => /^studio[A-Z]/.test(n)],
  ['paint', 'Paint', n => /^sh[A-Z]/.test(n) || ['pickup', 'dropper', 'magnifier'].includes(n)],
  ['video', 'Video', n => n === 'pVid' || n === 'full' || /^vid[A-Z]/.test(n)],
  ['score', 'Arranging and film', n => /^(score|film)[A-Z]/.test(n)],
  ['study', 'Study controls', n => /^study[A-Z]/.test(n)],
  ['transport', 'Transport', n => ['play', 'stop', 'rec', 'loop', 'metro'].includes(n)],
  ['edit', 'Edit', n => ['plus', 'del', 'trash', 'dup', 'undo', 'redo', 'init', 'rename', 'check', 'power', 'gear', 'link', 'random', 'dice', 'bake', 'fill', 'more16', 'smartmix', 'eqBands', 'quarterTurn'].includes(n)],
  ['arrows', 'Arrows', n => ['up', 'down', 'left', 'right', 'caret'].includes(n)],
  ['files', 'Files', n => ['save', 'open', 'export', 'import', 'newdoc', 'folder', 'star', 'newnotes'].includes(n)],
  ['mixer', 'Mixer', n => /^mix[A-Z]/.test(n)],
  ['drums', 'Drum pads', n => /^drum[A-Z]/.test(n)],
  ['selection', 'Editing notes', n => n==='sub' || /^note[A-Z]/.test(n)],
  ['notes', 'Notes tools', n => /^lane[A-Z]/.test(n) || ['pencil', 'eraser', 'hand', 'piano', 'steps', 'chord', 'scale', 'fold', 'accent', 'slide', 'stutter', 'smooth', 'jump', 'stairs', 'scene', 'mute', 'speaker', 'solo', 'ruler', 'flip', 'follow'].includes(n)],
  ['pages', 'Pages and track kinds', n => /^p[A-Z]/.test(n) || /^m[A-Z]+$/.test(n)],
  ['operators', 'Operators', n => /^o[A-Z]/.test(n) || n.startsWith('T_')],
  ['table', 'Wavetable tools', n => /16$/.test(n) || n === 'bullseye' || n === 'opentable'],
  ['effects', 'Effects: inserts and sends', n => n.startsWith('fx:')],
  ['remix', 'Transition', n => n.startsWith('rx:')],
  ['mangles', 'Mangles', n => n.startsWith('mg:')],
];
export const familyOf = n => (FAMILIES.find(f => f[2](n)) || ['other'])[0];
export const sizesOf = (G, n) => { const e = G.ICONS[n]; return Array.isArray(e) ? [e.length] : Object.keys(e).map(Number).filter(k => e[k]).sort((a, b) => a - b); };

// ---------------------------------------------------------------- headless Chrome: a page of canvas, to PNGs
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export async function renderPages(html, calls) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88icons-'));
  const page = path.join(dir, 'page.html'); fs.writeFileSync(page, html);
  const port = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + port, '--hide-scrollbars', '--user-data-dir=' + path.join(dir, 'prof'), 'about:blank'], { stdio: 'ignore' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    let tabs; for (let i = 0; i < 100 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(100); } }
    const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let id = 0; const wait = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
    await send('Page.enable');
    await send('Page.navigate', { url: 'file://' + page });
    for (let i = 0; i < 200; i++) { if (await evaluate('window.READY === true').catch(() => false)) break; await sleep(50); }
    const out = [];
    for (const c of calls) out.push(Buffer.from((await evaluate(c)).split(',')[1], 'base64'));
    ws.close();
    return out;
  } finally { chrome.kill(); }
}
export const fontFace = (family, file, fmt) => `@font-face{font-family:"${family}";src:url(data:font/${fmt};base64,${fs.readFileSync(path.join(UI, 'fonts', file)).toString('base64')}) format("${fmt}")}`;
