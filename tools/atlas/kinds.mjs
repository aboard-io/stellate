// KINDS OF FILES, and what each says (docs/ZUI-KINDS.md). ui/lib/atlas/kinds has a folder for each namespace, with a kinds.json that tells which
// files its kinds are for. That is all that is read at the start: a kind's own module is loaded when the first file of its kind is looked at, so
// there can be thousands. A kind that fails, or says what cannot be set, is passed over, and the file is shown as the text it is. MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as Sheet from '../../ui/lib/atlas/sheet.js';
import { extraKinds } from './adapters.mjs';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../ui/lib/atlas/kinds');
/** no longer text than this is read, and `has` is looked for in the first part of it */
const MOST = 2 * 1024 * 1024, HEAD = 8192, KEPT = 200;
const WORD = /^[a-z][a-z0-9-]*$/;

/** A kind as its namespace tells of it. ends: of the file's name, after a dot. names: the whole name. path: in the way to it. has: words in
 * its first 8 KB. Each that is told must hold, and the kind that tells most is had before the others. whole: its sheet says all there is, and
 * the map shows that and not the parts of the text
 * @typedef {{ id: string, name: string, ends?: string[], names?: string[], path?: string, has?: string, whole?: boolean }} Rule */
/** @typedef {{ id: string, name: string, rule: Rule, way: RegExp | null, weight: number, file: string, made: Promise<any> | null }} Kind */

/** @param {{ dirs?: string[], tell?: (what: string) => void }} [o] dirs: folders of namespaces. A later one adds to those before it.
 * Without it, this library's own and then those that the adapters name */
export function createKinds(o = {}) {
  /** @type {Map<string, Kind>} */ const all = new Map();
  /** by the end of a name, and by a whole name, so that a file is held to few @type {Map<string, Kind[]>} */ const byEnd = new Map();
  /** @type {Kind[]} */ const any = [];
  const tell = o.tell || (what => console.warn(what));
  for (const dir of o.dirs || [HERE, ...extraKinds]) for (const ns of fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort()) {
    const at = path.join(dir, ns, 'kinds.json');
    if (!fs.existsSync(at)) continue;
    let l;
    try { l = JSON.parse(fs.readFileSync(at, 'utf8')).kinds; } catch (e) { tell(`${at}: ${e}`); continue; }
    for (const rule of l) {
      const id = ns + '/' + rule.id;
      if (!WORD.test(ns) || !WORD.test(rule.id) || !rule.name || !(rule.ends || rule.names || rule.path || rule.has)) { tell(id + ' does not say what it is for'); continue; }
      let way = null;
      try { way = rule.path ? new RegExp(rule.path) : null; } catch { tell(id + ': its path cannot be read'); continue; }
      const weight = (rule.names ? 8 : 0) + (rule.has ? 4 : 0) + (rule.path ? 2 : 0) + (rule.ends ? 1 : 0);
      /** @type {Kind} */ const k = { id, name: rule.name, rule, way, weight, file: path.join(dir, ns, rule.id + '.mjs'), made: null };
      all.set(id, k);
    }
  }
  for (const k of all.values()) {
    const keys = k.rule.names ? k.rule.names.map(n => '/' + n.toLowerCase()) : (k.rule.ends || []).map(e => e.toLowerCase());
    if (!keys.length) any.push(k);
    for (const e of keys) { const l = byEnd.get(e); if (l) l.push(k); else byEnd.set(e, [k]); }
  }
  /** the kinds a file may be of, the closest first @param {string} file its path @param {string} text @returns {Kind[]} */
  function of(file, text) {
    const name = file.slice(file.lastIndexOf('/') + 1).toLowerCase(), l = [...any, ...byEnd.get('/' + name) || []], head = text.slice(0, HEAD);
    for (let i = name.indexOf('.'); i >= 0; i = name.indexOf('.', i + 1)) l.push(...byEnd.get(name.slice(i + 1)) || []);
    const fit = l.filter(k => (!k.way || k.way.test(file)) && (!k.rule.has || head.includes(k.rule.has))
      && (!k.rule.names || !k.rule.ends || k.rule.ends.some(e => name.endsWith('.' + e.toLowerCase()))));
    return [...new Set(fit)].sort((a, b) => b.weight - a.weight || (a.id < b.id ? -1 : 1));
  }
  /** @type {Map<string, any>} */ const kept = new Map();
  /** What a file says, or null when no kind can tell. rev: which version of the file this is, so that it is read once
   * @param {{ path: string, text: string, rev?: string }} file @param {(path: string) => boolean} [there] whether a file that is named is there */
  async function read(file, there) {
    if (!file.text || file.text.length > MOST) return null;
    const key = file.path + ' ' + file.rev;
    if (file.rev && kept.has(key)) return kept.get(key);
    let out = null;
    for (const k of of(file.path, file.text)) {
      try {
        k.made ||= import(pathToFileURL(k.file).href);
        const got = await (await k.made).read({ text: file.text, name: file.path.slice(file.path.lastIndexOf('/') + 1), path: file.path });
        if (!got) continue; // (it is not of this kind after all)
        const bad = Sheet.wrong(got);
        if (bad === 'nothing is in it') continue;
        if (bad) { tell(`${k.id} on ${file.path}: ${bad}`); continue; }
        out = Sheet.short({ ...got, kind: k.name });
        const only = (/** @type {any[]} */ l) => l.map(f => f[2] && !(there && there(f[2])) ? [f[0], f[1]] : f);
        if (out.facts) out.facts = only(out.facts);
        out.parts = out.parts.map((/** @type {any} */ p) => p.facts ? { ...p, facts: only(p.facts) } : p);
        break;
      } catch (e) { tell(`${k.id} on ${file.path}: ${e instanceof Error ? e.message : e}`); }
    }
    if (file.rev) { kept.set(key, out); if (kept.size > KEPT) kept.delete(kept.keys().next().value ?? ''); }
    return out;
  }
  return { read, of, get list() { return [...all.values()].map(k => ({ id: k.id, name: k.name })); } };
}
/** the kinds this server has, made when first asked for @type {ReturnType<typeof createKinds> | null} */ let ours = null;
/** @param {{ path: string, text: string, rev?: string }} file @param {(path: string) => boolean} [there] */
export const sheetOf = (file, there) => (ours ||= createKinds()).read(file, there);
/** whether a sheet stands for all that is in a file @param {string} file @param {string} text */
export const isWhole = (file, text) => (ours ||= createKinds()).of(file, text)[0]?.rule.whole === true;
