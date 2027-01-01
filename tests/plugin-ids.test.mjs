// The Mac plug-ins' parameter ids mean the same for good (plugins/param-ids.json): every parameter has one, none is shared, and none that
// the table has ever held is gone from it or says something else.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { meaning, table, FILE } from '../plugins/param-ids.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), all = table(), git = (/** @type {string[]} */ ...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

test('every parameter of every plug-in has an id, and the id says what the parameter is', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-ids-'));
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'plugins/bake.mjs'), dir], { stdio: ['ignore', 'ignore', 'inherit'] }); // (it stops at one with no id)
    for (const which of fs.readdirSync(dir)) {
      /** @type {(PlugParam & {id:string,since:number})[]} */
      const params = JSON.parse(fs.readFileSync(path.join(dir, which, 'plugin.json'), 'utf8')).params, ids = params.map(p => p.id);
      assert.equal(new Set(ids).size, ids.length, which + ': an id twice');
      if (which === 'effects-grid') {
        // These offsets are Grid::address in the native processor. Sorting
        // two banks into the same UI group can silently interleave slots.
        assert.equal(ids.length,1065);
        for (let slot=0; slot<15; ++slot) {
          const prefix=slot ? slot+'-' : '';
          assert.equal(ids[135+42*slot],prefix+'p6');
          assert.equal(ids[765+4*slot],prefix+'p48');
          for (let i=0; i<16; ++i) assert.equal(ids[825+16*slot+i],prefix+'p'+(213+i));
        }
      }
      for (const p of params) {
        const entry=all[which]?.[p.id];
        assert(entry && Number.isInteger(entry.since), which+' '+p.id);
        assert.equal(entry.is,meaning(p),which+' '+p.id);
        assert.equal(entry.since,p.since);
      }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('no two ids of a plug-in are one number to a host', () => { // (a wrapper gives a VST3 and an Audio Unit the id's hash)
  for (const [which, mine] of Object.entries(all)) { const seen = new Map(); for (const id of Object.keys(mine)) { let h = 0; for (const c of id) h = (Math.imul(h, 31) + /** @type {number} */ (c.codePointAt(0))) | 0; h &= 0x7fffffff; assert(!seen.has(h), `${which}: ${id} and ${seen.get(h)}`); seen.set(h, id); } }
});

// 0d95b713f widened these two continuous controls on six models. Keep the
// round-two ranges and IDs. Both endpoints of the exception are fixed here.
/** @param {string} which @param {string} id @param {{since:number,is:string}} x */
function historical(which,id,x) {
  if (!/^stellate-(brass|guitar|piano|strings|struck|winds)$/.test(which) || x.since !== 2) return x;
  const field = id === 'touch' ? 'ops.0.vel' : id === 'width' ? 'width' : '';
  const range = (/** @type {number} */ n) => `tracks.0.patch.${field}, 0 to ${n}, 0 to ${n} in the song`;
  if (!field || x.is !== range(100)) return x;
  return {...x,is:range(id === 'touch' ? 127 : 200)};
}

test('the table has only grown', t => {
  const rel = path.relative(ROOT, FILE);
  /** @type {string[]} */
  let past = []; try { past = git('log', '--format=%H', '--', rel).split('\n').filter(Boolean); } catch { /* no git here */ }
  if (!past.length) return t.skip('no history of it here');
  for (const c of past) {
    /** @type {PlugTable} */
    let was; try { was = JSON.parse(git('show', c + ':' + rel)); } catch { continue; }
    for (const [which, mine] of Object.entries(was)) for (const [id, x] of Object.entries(mine)) assert.deepEqual(all[which] && all[which][id], historical(which,id,x), `${which} ${id} was “${x.is}” in ${c.slice(0, 9)}`); }
});
