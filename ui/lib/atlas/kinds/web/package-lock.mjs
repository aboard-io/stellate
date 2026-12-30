// Reads npm package-lock.json: total package count, direct dependencies with versions, and licenses. MIT
import { clamp01, clean, compactTable, count, isNames, namesIn, parseJson, under } from '../shared/util.mjs';

/** @import { Bar, Fact, Fields, Names, Part, Read } from '../shared/util.mjs' */

/** Extract direct packages and counts from a v2/v3 lockfile `packages` map.
 * @param {Names} pkgs
 * @returns {{ total: number, devCount: number, direct: string[][], licenses: Map<string, number> }} */
function readV2Packages(pkgs) {
  let total = 0;
  let devCount = 0;
  /** @type {Map<string, number>} */
  const licenses = new Map();
  for (const [key, held] of Object.entries(pkgs)) {
    /** @type {Fields<'dev' | 'license'> | null} */
    const entry = namesIn(held);
    if (!key || !entry) continue;
    total += 1;
    if (entry.dev === true) devCount += 1;
    if (typeof entry.license === 'string' && clean(entry.license)) {
      const lic = clean(entry.license);
      licenses.set(lic, (licenses.get(lic) || 0) + 1);
    }
  }
  const root = namesIn(pkgs['']) || {};
  /** @type {string[][]} */
  const direct = [];
  /** @type {Array<[string, string]>} */
  const groups = [
    ['dependencies', 'Runtime'],
    ['devDependencies', 'Dev'],
    ['optionalDependencies', 'Optional'],
    ['peerDependencies', 'Peer']
  ];
  for (const [field, kind] of groups) {
    const map = root[field];
    if (!isNames(map)) continue;
    for (const [depName, wanted] of Object.entries(map)) {
      const resolved = under(pkgs['node_modules/' + depName], 'version');
      const installed = typeof resolved === 'string' ? clean(resolved) : '';
      direct.push([clean(depName), installed || clean(String(wanted)), clean(String(wanted)), kind]);
    }
  }
  return { total, devCount, direct, licenses };
}

/** Extract direct packages and counts from a v1 lockfile `dependencies` tree.
 * @param {Names} deps
 * @returns {{ total: number, devCount: number, direct: string[][] }} */
function readV1Deps(deps) {
  let total = 0;
  let devCount = 0;
  /** @type {string[][]} */
  const direct = [];

  /** @param {Names} obj @param {number} depth */
  const walk = (obj, depth) => {
    if (depth > 32) return;
    for (const [depName, held] of Object.entries(obj)) {
      /** @type {Fields<'dev' | 'version' | 'dependencies'> | null} */
      const info = namesIn(held);
      if (!info) continue;
      total += 1;
      if (info.dev === true) devCount += 1;
      if (depth === 0) {
        direct.push([
          clean(depName),
          typeof info.version === 'string' ? clean(info.version) : '',
          '',
          info.dev ? 'Dev' : 'Runtime'
        ]);
      }
      const inner = namesIn(info.dependencies);
      if (inner) walk(inner, depth + 1);
    }
  };
  walk(deps, 0);
  return { total, devCount, direct };
}

/** @type {Read} */
export function read({ text, name }) {
  const got = parseJson(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'lockfileVersion' | 'name' | 'version' | 'packages' | 'dependencies'>} */
  const lock = got;
  if (typeof lock.lockfileVersion !== 'number') return null;

  const title = typeof lock.name === 'string' && clean(lock.name) ? clean(lock.name) : name;
  let total = 0;
  let devCount = 0;
  /** @type {string[][]} */
  let direct = [];
  /** @type {Map<string, number>} */
  let licenses = new Map();

  const deps = namesIn(lock.dependencies);
  if (isNames(lock.packages)) {
    const res = readV2Packages(lock.packages);
    total = res.total;
    devCount = res.devCount;
    direct = res.direct;
    licenses = res.licenses;
  } else if (deps) {
    const res = readV1Deps(deps);
    total = res.total;
    devCount = res.devCount;
    direct = res.direct;
  } else {
    return null;
  }

  /** @type {Fact[]} */
  const facts = [];
  if (typeof lock.version === 'string' && clean(lock.version)) facts.push(['Version', clean(lock.version)]);
  facts.push(['Lockfile', 'v' + lock.lockfileVersion]);
  facts.push(['Packages', count(total, 'package')]);
  if (direct.length) facts.push(['Direct', count(direct.length, 'package')]);
  if (devCount > 0) facts.push(['Dev only', count(devCount, 'package')]);

  /** @type {Part[]} */
  const parts = [];
  if (direct.length) {
    const tbl = compactTable(['Package', 'Installed', 'Wanted', 'Kind'], direct);
    if (tbl) parts.push({ name: 'Direct packages', table: tbl });
  }
  const sorted = [...licenses.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (sorted[0]) {
    const max = sorted[0][1];
    /** @type {Bar[]} */
    const bars = sorted.map(([lic, n]) => [lic, clamp01(n / max), count(n, 'package')]);
    parts.push({ name: 'Licenses', bars });
  }

  return { name: title, facts, parts };
}
