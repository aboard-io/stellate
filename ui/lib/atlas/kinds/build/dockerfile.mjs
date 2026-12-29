// Reads Dockerfiles: stages, base images, exposed ports, user, workdir, env/args, and steps. MIT
import { clean, clip, compactTable, count, isList, parseJson } from '../shared/util.mjs';

/** @import { Branch, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Join backslash-continued lines into logical Dockerfile instructions.
 * @param {string} text
 * @returns {Array<{ op: string, arg: string }>} */
function parseInstructions(text) {
  const rawLines = text.split(/\r?\n/);
  /** @type {Array<{ op: string, arg: string }>} */
  const out = [];
  let buf = '';
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!buf && (!trimmed || trimmed.startsWith('#'))) continue;
    if (trimmed.startsWith('#') && buf) continue;
    if (trimmed.endsWith('\\')) {
      buf += (buf ? ' ' : '') + trimmed.slice(0, -1).trimEnd();
      continue;
    }
    const line = clean(buf ? buf + ' ' + trimmed : trimmed);
    buf = '';
    if (!line) continue;
    const sp = line.indexOf(' ');
    const op = (sp < 0 ? line : line.slice(0, sp)).toUpperCase();
    const arg = sp < 0 ? '' : clean(line.slice(sp + 1));
    if (/^[A-Z]+$/.test(op)) out.push({ op, arg });
  }
  if (buf) {
    const line = clean(buf);
    const sp = line.indexOf(' ');
    const op = (sp < 0 ? line : line.slice(0, sp)).toUpperCase();
    const arg = sp < 0 ? '' : clean(line.slice(sp + 1));
    if (/^[A-Z]+$/.test(op)) out.push({ op, arg });
  }
  return out;
}

/** Parse KEY=VAL or KEY VAL pairs from ENV or ARG instructions.
 * @param {string} arg
 * @returns {Array<[string, string]>} */
function parseKeyVals(arg) {
  /** @type {Array<[string, string]>} */
  const out = [];
  if (!arg.includes('=')) {
    const sp = arg.indexOf(' ');
    if (sp < 0) return arg ? [[arg, 'no default']] : [];
    return [[arg.slice(0, sp), clean(arg.slice(sp + 1))]];
  }
  const rx = /([A-Za-z_][A-Za-z0-9_]*)=("[^"]*"|'[^']*'|\S*)/g;
  /** @type {Match<1 | 2> | null} */
  let m;
  while ((m = /** @type {Match<1 | 2> | null} */ (rx.exec(arg))) !== null) {
    const val = m[2].replace(/^['"]|['"]$/g, '');
    out.push([m[1], val || 'empty']);
  }
  return out;
}

/** Format a JSON-array CMD/ENTRYPOINT cleanly without brackets.
 * @param {string} arg
 * @returns {string} */
function formatCmd(arg) {
  if (arg.startsWith('[') && arg.endsWith(']')) {
    const arr = parseJson(arg);
    if (isList(arr) && arr.every(x => typeof x === 'string')) return clip(arr.join(' '), 70);
  }
  return clip(arg, 70);
}

/** @type {Read} */
export function read({ text, name }) {
  const ops = parseInstructions(text);
  const fromCount = ops.filter(o => o.op === 'FROM').length;
  if (!fromCount) return null;

  /** @type {Array<{ name: string, base: string, steps: Array<[string, string]> }>} */
  const stages = [];
  /** @type {string[]} */
  const ports = [];
  /** @type {Array<[string, string]>} */
  const envVars = [];
  /** @type {Array<[string, string]>} */
  const buildArgs = [];
  /** @type {Array<[string, string]>} */
  const labels = [];
  let workdir = '';
  let user = '';
  let entrypoint = '';
  let cmd = '';

  for (const { op, arg } of ops) {
    if (op === 'FROM') {
      const cleaned = arg.replace(/^--platform=\S+\s+/, '');
      const m = /** @type {Match<1> | null} */ (/^(\S+)(?:\s+AS\s+(\S+))?/i.exec(cleaned));
      const base = m ? m[1] : cleaned;
      const stageName = (m && m[2]) ? m[2] : (fromCount > 1 ? `Stage ${stages.length + 1}` : 'Image');
      stages.push({ name: stageName, base, steps: [] });
      continue;
    }
    const cur = stages.at(-1);
    if (op === 'ARG') {
      for (const kv of parseKeyVals(arg)) buildArgs.push(kv);
      continue;
    }
    if (!cur) continue;
    if (op === 'EXPOSE') {
      for (const p of arg.split(/\s+/)) {
        if (p && !ports.includes(p)) ports.push(p);
      }
    } else if (op === 'ENV') {
      for (const kv of parseKeyVals(arg)) envVars.push(kv);
    } else if (op === 'LABEL') {
      for (const kv of parseKeyVals(arg)) labels.push(kv);
    } else if (op === 'WORKDIR') {
      workdir = arg;
    } else if (op === 'USER') {
      user = arg;
    } else if (op === 'ENTRYPOINT') {
      entrypoint = formatCmd(arg);
    } else if (op === 'CMD') {
      cmd = formatCmd(arg);
    }
    if (['RUN', 'COPY', 'ADD', 'WORKDIR', 'HEALTHCHECK', 'VOLUME'].includes(op)) {
      cur.steps.push([op, clip(arg, 72)]);
    }
  }

  const [firstStage] = stages;
  const finalStage = stages.at(-1);
  if (!firstStage || !finalStage) return null;
  /** @type {Fact[]} */
  const facts = [];
  facts.push(['Base image', finalStage.base]);
  if (stages.length > 1) facts.push(['Stages', count(stages.length, 'stage')]);
  if (ports.length) facts.push(['Ports', ports.join(', ')]);
  if (workdir) facts.push(['Workdir', workdir]);
  if (user) facts.push(['User', user]);
  if (entrypoint) facts.push(['Entrypoint', entrypoint]);
  if (cmd) facts.push(['Command', cmd]);

  /** @type {Part[]} */
  const parts = [];
  if (stages.length > 1) {
    const rows = stages.map(s => [s.name, s.base, count(s.steps.length, 'step')]);
    parts.push({ name: 'Stages', table: { names: ['Stage', 'Base image', 'Steps'], rows } });
  }
  if (stages.some(s => s.steps.length)) {
    if (stages.length > 1) {
      /** @type {Branch[]} */
      const tree = [];
      for (const s of stages) {
        tree.push([0, s.name, s.base]);
        for (const [op, detail] of s.steps) tree.push([1, op, detail]);
      }
      parts.push({ name: 'Steps', tree });
    } else {
      const tbl = compactTable(['Step', 'Action'], firstStage.steps);
      if (tbl) parts.push({ name: 'Steps', table: tbl });
    }
  }
  if (envVars.length) parts.push({ name: 'Environment', facts: envVars });
  if (buildArgs.length) parts.push({ name: 'Build arguments', facts: buildArgs });
  if (labels.length) parts.push({ name: 'Labels', facts: labels });

  return { name, facts, parts };
}
