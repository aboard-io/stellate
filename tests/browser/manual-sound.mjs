// THE MANUAL'S EXAMPLES SOUND: Hear is pressed as a person presses it, in a browser that lets nothing sound before a press, and what
// reaches the speakers is measured. A song, a rack, a kit, an effect, a recording, a modelled flute, chords and a list of notes; in a chapter. An example with nothing
// to hear says Run. Every one of them: tools/manual/heard.mjs finds which can be heard.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, home, root } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }), errors = [], heard = JSON.parse(readFileSync(root + 'ui/docs/heard.json', 'utf8'));
const open = async at => {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await p.addInitScript(() => { const taps = window.taps = [], c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { if (d instanceof AudioDestinationNode && !this.tapped) { const a = this.context.createAnalyser(); a.fftSize = 32768; c.call(this, a); this.tapped = true; taps.push(a); } return c.call(this, d, ...r); }; });
  await p.goto(home(at)); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); return p;
};
const loud = p => p.waitForFunction(() => window.taps.some(a => { const x = new Float32Array(a.fftSize); a.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)) > 0.01; }), null, { timeout: 20000 });
const press = async (p, id) => { const q = p.locator('[data-cell="' + id + '"] button').first(); await q.waitFor(); await p.waitForFunction(id => /Hear/.test(document.querySelector('[data-cell="' + id + '"] button').textContent), id, { timeout: 10000 }); await q.click(); await loud(p).catch(() => assert.fail(id + ' was pressed and nothing was heard')); /* (the button says so once the engine has answered, which on a slow machine is after the first sound) */ await p.waitForFunction(id => document.querySelector('[data-cell="' + id + '"] button').textContent === 'Stop', id, { timeout: 5000 }); await q.click(); await p.waitForTimeout(1500); };
try {
  const { S88DocCells: C } = await cells(), p = await open('#manual.first-song/in'); await press(p, 'first-song:0');
  for (const name of ['lib-cabinet-sequence', 'cmd-insert', 'counterpoint', 'mixing', 'cmd-audio', 'lib-parts', 'chords']) { // (the first two of each that can be heard)
    const at = ['', 'ref/'].map(d => root + 'ui/docs/' + d + name + '.md').map(f => { try { return readFileSync(f, 'utf8'); } catch { return ''; } }).find(Boolean), l = C.read(at.replace(/<!--[\s\S]*?-->/g, ''), name).cells, can = l.filter(c => heard[name].includes(c.key)); assert(can.length, name);
    await p.evaluate(n => S88Surface.visit('manual.' + n + '/in'), name); for (const c of can.slice(0, 2)) await press(p, name + ':' + c.i);
    const not = l.find(c => !heard[name].includes(c.key)); if (not) assert.equal(await p.locator('[data-cell="' + name + ':' + not.i + '"] button').first().textContent(), 'Run', name + ' ' + (not.i + 1) + ' has nothing to hear');
  }
  await p.close(); assert.deepEqual(errors, []);
} finally { await b.close(); }
async function cells() { globalThis.window = globalThis; await import('../../ui/doc-cells.js'); return globalThis; }
process.exit(0);
