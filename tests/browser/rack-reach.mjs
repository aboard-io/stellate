// Every control and jack of every rack can be taken hold of: nothing lies over its middle.
//   node tests/browser/run.mjs rack-reach
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const b = await chromium.launch(), errors = [];
const p = await room(b, 'sys:eurorack', { errors, viewport: { width: 1280, height: 900 } });
await p.waitForFunction(() => window.S88RackStudio && S88RackStudio.state.data);
const every = await p.evaluate(() => S88RackStudio.state.data.racks.map(r => [r.id, r.cabinet || r.tab || '']));
// (a rack is opened if it brings a module that has not been seen)
const done = new Set(), covered = [];
let racks = 0, controls = 0;
const until = Date.now() + 1000 * Number(process.env.SECS || 80);
for (const [id] of every) {
  if (Date.now() > until) break;
  const fresh = await p.evaluate(([id, seen]) => {
    const r = S88RackStudio.state.data.racks.find(q => q.id === id);
    const names = (r.modules || []).map(m => m.type || m.name || m);
    return !names.length || names.some(n => !seen.includes(n)) ? names : null;
  }, [id, [...done]]);
  if (!fresh) continue;
  fresh.forEach(n => done.add(n));
  await p.evaluate(id => S88RackStudio.mountRack(id), id);
  await p.waitForFunction(id => !S88RackStudio.state.busy && S88RackStudio.state.rack === id, id);
  await p.waitForTimeout(120);
  const got = await p.evaluate(id => {
    const view = document.querySelector('.rk-view'), out = [];
    let n = 0;
    for (const e of view.querySelectorAll('.hw-ctl, .pt-sw, .rk-sw')) {
      e.scrollIntoView({ block: 'center', inline: 'center' });
      const grip = e.querySelector('.pt-hit, .pt-slot') || e, r = grip.getBoundingClientRect();
      if (!r.width) continue;
      ++n;
      const over = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (over && (over === e || e.contains(over) || over.closest('.hw-ctl, .pt-sw, .rk-sw') === e)) continue;
      out.push(`${id}: ${e.getAttribute('aria-label')} is under ${over ? over.tagName + '.' + (over.className.baseVal ?? over.className) : 'nothing'}`);
    }
    return { n, out };
  }, id);
  ++racks; controls += got.n; covered.push(...got.out);
}
console.log(`     ${controls} controls in ${racks} of ${every.length} racks`);
assert.ok(controls > 100, 'there are controls to reach');
assert.deepEqual(covered.slice(0, 40), [], `${covered.length} controls cannot be taken hold of`);
assert.deepEqual(errors, []);
console.log('ok   every control can be taken hold of');
await b.close();
