// Observe entry files only. The system calls live in live.mjs. MIT
import path from 'node:path';

/** @typedef {import('./links.mjs').Index} Index */
/** @typedef {import('../../ui/lib/atlas/index.js').Doing} Doing */
/** What is asked of this computer. @typedef {{
 *   platform: string,
 *   uid: number | undefined,
 *   self: number,
 *   realpath(file: string): Promise<string>,
 *   cwd(pid: number): Promise<string>,
 *   executable(file: string): Promise<boolean>,
 *   read(bin: string, args: string[], timeout: number): Promise<string>
 * }} System */
/** A copy of the repository: where it is, and what is checked out in it. @typedef {{ path: string, branch: string }} Tree */
/** The file that a program was started from. program: what runs it, or null when it runs by itself
 * @typedef {{ file: string, program: string | null }} Entry */
/** @typedef {Entry & { pid: number, at: number, key: string }} Candidate */

const nodeFlag = /^(?:--test|--watch|--no-warnings|--enable-source-maps|--experimental-strip-types)$/;
/** @type {[comm: RegExp, program: string, extension: RegExp, flag: RegExp][]} */
const scripts = [
  [/^node(?:js)?$/, 'node', /\.[cm]?[jt]s$/, nodeFlag],
  [/^python(?:\d+(?:\.\d+)?)?$/i, 'python', /\.pyw?$/, /^-[BuOISq]+$/],
  [/^zsh$/, 'zsh', /\.(?:z?sh|command)$/, /^-[efx]+$/],
  [/^bash$/, 'bash', /\.(?:ba)?sh$/, /^-[efx]+$/],
  [/^(?:da)?sh$/, 'sh', /\.sh$/, /^-[efx]+$/],
  [/^ruby$/, 'ruby', /\.rb$/, /^-w$/]
];
const ignored = /^(?:git(?:-.*)?|[a-z]*grep|[ngv]?vim|vi|nano|emacs|code|cursor|zed|subl|clangd|.*language-server|tsserver|lsof|ps)$/i;
const helper = /^(?:tools\/atlas\/|tools\/serve\.mjs$)|(?:^|\/)(?:tsserver|typingsInstaller|.*language-server)\.[cm]?js$/i;

// ps flattens argv. Take only the entry operand, never search later words
// for a file that happens to match. Unknown options might consume operands.
/** @param {string} comm @param {string} args @returns {Entry | undefined} */
function entry(comm, args) {
  const first = /^(\S+)(?:\s+|$)/.exec(args);
  if (!first?.[1] || ignored.test(comm)) return;
  const exe = first[1], name = path.basename(exe);
  const script = scripts.find(([re]) => re.test(comm) && re.test(name));
  if (!script) {
    if (name !== comm || !exe.includes('/') || !/^[\w.+-]+$/.test(name)) return;
    if (scripts.some(([re]) => re.test(comm))) return;
    return { file: exe, program: null };
  }
  const [, program, extension, flag] = script;
  let rest = args.slice(first[0].length);
  while (rest.startsWith('-')) {
    const option = /^(\S+)\s+/.exec(rest);
    if (!option?.[1] || !(option[1] === '--' || flag.test(option[1]))) return;
    rest = rest.slice(option[0].length);
    if (option[1] === '--') break;
  }
  const quoted = /^(["'])(.+?)\1(?:\s|$)/.exec(rest);
  const file = quoted ? quoted[2] : /^(.+?\.[a-zA-Z0-9]+)(?:\s|$)/.exec(rest)?.[1];
  if (!file || !extension.test(file) || helper.test(file)) return;
  return { file, program };
}

/** @param {string} output @param {number | undefined} uid @param {number} now @param {number} self */
function candidates(output, uid, now, self) {
  /** @type {Candidate[]} */
  const list = [];
  const row = /^\s*(\d+)\s+(\d+)\s+(\w{3} \w{3} +\d+ \d\d:\d\d:\d\d \d{4})\s+(\S+)\s+(\S+)\s+(.+)$/;
  for (const line of output.split('\n')) {
    const m = /** @type {[all: string, uid: string, pid: string, start: string, state: string, comm: string, args: string] | null} */ (row.exec(line));
    if (!m || +m[1] !== uid || +m[2] === self || m[4].startsWith('Z')) continue;
    const at = Date.parse(m[3] + ' GMT');
    // lstart rounds down to a second. Even the latest possible start must qualify.
    if (!(now - at >= 4000)) continue;
    const item = entry(m[5], m[6]);
    if (item) list.push({ ...item, pid: +m[2], at, key: m[2] + '/' + at });
  }
  return list;
}

/** @param {string} output */
function folders(output) {
  /** @type {Map<number, string>} */
  const dirs = new Map();
  let pid = 0;
  for (const line of output.split('\n')) {
    if (/^p\d+$/.test(line)) pid = +line.slice(1);
    if (pid && line.startsWith('n/')) dirs.set(pid, line.slice(1));
  }
  return dirs;
}

/** @param {Candidate} item @param {string | undefined} cwd @param {readonly Tree[]} trees @param {Index} index @param {System} system
 * @returns {Promise<Doing | undefined>} */
async function match(item, cwd, trees, index, system) {
  if (!path.isAbsolute(item.file) && !cwd) return;
  // Resolve symlinks before '..'. Never fall back to the server's cwd.
  const file = path.isAbsolute(item.file) ? item.file : cwd + '/' + item.file;
  const real = await system.realpath(file);
  const tree = trees.find(t => real.startsWith(t.path + '/'));
  if (!tree) return;
  const rel = real.slice(tree.path.length + 1);
  const node = index.fileNodes.get(rel);
  if (!node || helper.test(rel)) return;
  if (!item.program && !await system.executable(real)) return;
  if (!item.program && ignored.test(path.basename(rel))) return;
  const who = item.program || path.basename(rel);
  return { id: node.id, who, branch: tree.branch, at: item.at, kind: 'program', verb: 'run', what: 'running' };
}

/** @param {number} ms */
export function duration(ms) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60), days = Math.floor(h / 24);
  if (min < 1) return Math.floor(ms / 1000) + ' s';
  if (h < 1) return min + ' min';
  if (days < 1) return h + ' h ' + min % 60 + ' min';
  return days + (days > 1 ? ' days ' : ' day ') + h % 24 + ' h';
}

// Cache the result of resolving cwd, including misses, never the raw path.
// Only pid/start pairs still present in the last successful scan survive.
/** @param {Index} index @param {System} system */
export function createScanner(index, system) {
  /** what each program does, by its number and start; undefined: nothing of ours @type {Map<string, Doing | undefined>} */
  let known = new Map();
  /** @param {readonly Tree[]} trees @param {number} now @returns {Promise<{ running: Doing[], stopped: Doing[] }>} */
  return async function scan(trees, now) {
    const { uid, self, platform } = system;
    const mac = platform === 'darwin';
    const comm = mac ? 'ucomm' : 'comm';
    const fields = 'uid=,pid=,lstart=,state=,' + comm + '=,args=';
    const output = await system.read('/bin/ps', [mac ? '-wwx' : '-ww', '-U', String(uid), '-o', fields], 2000);
    const items = candidates(output, uid, now, self);
    const fresh = items.filter(i => !known.has(i.key) && !path.isAbsolute(i.file));
    /** @type {Map<number, string>} */
    let dirs = new Map();
    if (mac && fresh.length) {
      const pids = fresh.map(i => i.pid).join(',');
      try {
        dirs = folders(await system.read('/usr/sbin/lsof', ['-a', '-d', 'cwd', '-Fn', '-p', pids], 2000));
      } catch { /* No cwd, no relative matches. */ }
    }
    /** @type {Map<string, Doing | undefined>} */ const next = new Map();
    /** @type {Doing[]} */ const running = [];
    /** @type {Doing[]} */ const stopped = [];
    for (const item of items) {
      let run = known.get(item.key);
      if (!known.has(item.key)) {
        try {
          let cwd = dirs.get(item.pid);
          if (!mac && !path.isAbsolute(item.file)) cwd = await system.cwd(item.pid);
          run = await match(item, cwd, trees, index, system);
        } catch { /* It may already be gone. */ }
      }
      next.set(item.key, run);
      if (run) running.push(run);
    }
    for (const [key, run] of known) {
      if (run && !next.has(key)) {
        stopped.push({ ...run, verb: 'done', at: now, what: 'stopped after ' + duration(now - run.at) });
      }
    }
    known = next;
    return { running, stopped };
  };
}
