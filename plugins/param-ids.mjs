// The ids of the plug-ins' parameters: plugins/param-ids.json, { plug-in: { id: { is, since } } }. A session and its automation know a
// parameter by its id alone, so an id means one thing for good. IS says what: the place it moves, from where to where. SINCE is which
// list of a plug-in's parameters it came with (an Audio Unit's host asks). The table only grows: a parameter that goes leaves its id
// behind, and one that comes to mean another thing gets a new id. tests/plugin-ids.test.mjs holds it to that.
//   node plugins/param-ids.mjs          gives an id to each parameter that has none, and says which
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)); export const FILE = path.join(HERE, 'param-ids.json');
/** @type {()=>PlugTable} */
export const table = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {});

/** what a parameter is, in a line: the song's place (or the panel's own name for it), its range as it is read, and as it is in the song */
/** @param {PlugParam} p */
export function meaning(p) { const s = p.sets[0]; if (!s) throw Error(p.name); const ends = [s.t[0], s.t[s.t.length - 1]].map(v => +Number(v).toFixed(4)); const there = s.path[0] === 'micro' ? 'worked out' : `${ends.join(' to ')} in the song`; return `${p.key || [...s.path, ...(s.sub || [])].map(k => (k && typeof k === 'object' ? 'id' + k.id : k)).join('.')}, ${p.min} to ${p.max}${p.curve ? ' ' + p.curve : ''}${p.names ? ', ' + p.names.length + ' choices' : ''}, ${there}`; }
/** the id of parameter P in plug-in WHICH, or null */
/** @param {PlugTable} all @param {string} which @param {PlugParam} p */
export const idOf = (all, which, p) => { const is = meaning(p), e = Object.entries(all[which] || {}).find(([, x]) => x.is === is); return e ? { id: e[0], since: e[1].since } : null; };

// Preview a new registry control in a local build with the same id it
// will receive when recorded. The ledger check still requires an entry.
/** @param {PlugTable} all @param {string} which @param {PlugParam} p */
export function proposed(all, which, p) {
  const mine = all[which] || {};
  if (!p.key) throw Error(p.name);
  const base = p.key.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  let id = base;
  for (let n=2; mine[id]; ++n) id = base + '-' + n;
  return { id, since: Math.max(0,...Object.values(mine).map(x=>x.since))+1 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = table(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-ids-'));
  try {
    execFileSync(process.execPath, [path.join(HERE, 'bake.mjs'), dir, ...process.argv.slice(2)], { env: { ...process.env, S88_NEW_IDS: '1' }, stdio: ['ignore', 'ignore', 'inherit'] });
    for (const which of fs.readdirSync(dir)) {
      const mine = all[which] || (all[which] = {}), next = Math.max(0, ...Object.values(mine).map(x => x.since)) + 1;
      for (const p of JSON.parse(fs.readFileSync(path.join(dir, which, 'plugin.json'), 'utf8')).params) {
        if (idOf(all, which, p)) continue; const word = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); let id = word; for (let n = 2; mine[id]; ++n) id = word + '-' + n;
        if (p.slot != null || p.key && !['loop-lab','drone-lab'].includes(which)) id = proposed(all,which,p).id;
        mine[id] = { is: meaning(p), since: next }; console.log(which, id, '=', meaning(p));
      }
    }
    fs.writeFileSync(FILE, '{\n' + Object.entries(all).map(([w, m]) => ` ${JSON.stringify(w)}: {\n${Object.entries(m).map(([i, x]) => `  ${JSON.stringify(i)}: ${JSON.stringify(x)}`).join(',\n')}\n }`).join(',\n') + '\n}\n');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
