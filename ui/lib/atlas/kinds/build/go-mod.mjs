// Reads Go go.mod files: module path, Go version, direct and indirect dependencies, and replaces. MIT
import { clean, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  let modPath = '';
  let goVer = '';
  let toolchain = '';
  /** @type {string[][]} */
  const direct = [];
  /** @type {string[][]} */
  const indirect = [];
  /** @type {string[][]} */
  const replaces = [];
  let block = '';

  /** @param {string} body @param {boolean} isIndirect */
  const addReq = (body, isIndirect) => {
    const [mod, ver] = body.split(/\s+/);
    if (mod === undefined || ver === undefined) return;
    const row = [mod.replace(/^"|"$/g, ''), ver];
    if (isIndirect) indirect.push(row);
    else direct.push(row);
  };

  /** @param {string} body */
  const addRep = body => {
    const arrow = body.indexOf('=>');
    if (arrow < 0) return;
    const left = clean(body.slice(0, arrow));
    const right = clean(body.slice(arrow + 2));
    if (left && right) replaces.push([left, right]);
  };

  for (const raw of lines) {
    const cIdx = raw.indexOf('//');
    const comment = cIdx >= 0 ? raw.slice(cIdx + 2).trim() : '';
    const line = clean(cIdx >= 0 ? raw.slice(0, cIdx) : raw);
    if (!line) continue;

    if (block) {
      if (line === ')') {
        block = '';
        continue;
      }
      if (block === 'require') addReq(line, /\bindirect\b/i.test(comment));
      else if (block === 'replace') addRep(line);
      continue;
    }

    const blockStart = /** @type {Match<1> | null} */ (/^(require|replace|exclude|retract)\s*\($/.exec(line));
    if (blockStart) {
      block = blockStart[1];
      continue;
    }
    if (line.startsWith('module ')) {
      modPath = clean(line.slice(7)).replace(/^"|"$/g, '');
    } else if (line.startsWith('go ')) {
      goVer = clean(line.slice(3));
    } else if (line.startsWith('toolchain ')) {
      toolchain = clean(line.slice(10));
    } else if (line.startsWith('require ')) {
      addReq(clean(line.slice(8)), /\bindirect\b/i.test(comment));
    } else if (line.startsWith('replace ')) {
      addRep(clean(line.slice(8)));
    }
  }

  if (!modPath && !goVer && !direct.length && !indirect.length) return null;

  /** @type {Fact[]} */
  const facts = [];
  if (goVer) facts.push(['Go', goVer]);
  if (toolchain) facts.push(['Toolchain', toolchain]);
  if (direct.length) facts.push(['Direct', count(direct.length, 'module')]);
  if (indirect.length) facts.push(['Indirect', count(indirect.length, 'module')]);
  if (replaces.length) facts.push(['Replaces', count(replaces.length, 'replace')]);

  /** @type {Part[]} */
  const parts = [];
  if (direct.length) {
    parts.push({ name: 'Direct dependencies', table: { names: ['Module', 'Version'], rows: direct } });
  }
  if (indirect.length) {
    parts.push({ name: 'Indirect dependencies', table: { names: ['Module', 'Version'], rows: indirect } });
  }
  if (replaces.length) {
    parts.push({ name: 'Replaces', table: { names: ['Original', 'Replacement'], rows: replaces } });
  }

  return { name: modPath || name, facts, parts };
}
