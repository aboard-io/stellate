// What a hand can take in the drawings of the ten (docs/synths/ROUND-3-KEYS.md), at a desk and on a phone:
//   whatever the settings are, neighbours pulled towards each other too, each handle can be told from the next, lies inside the drawing
//     and is the one that is found under a finger on its middle;
//   a handle goes where the hand goes; Escape and a second finger take a pull back; the page's name is not said again on the panel.
//   node tests/browser/classics-grips.mjs [snapper …]
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const TEN = 'snapper basement cricket tandem taproot triphammer chandelier promenade turnstile vespers'.split(' '), asked = process.argv.slice(2).filter(a => !/^http/.test(a)), ids = asked.length ? asked : TEN;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), faults = [];
const SIZES = { desk: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
/** the settings that made two handles one, or put one outside */
const HARD = {
  cricket: [{ foot1: 2, foot2: 2, vol1: 0.5, vol2: 0.72 }, { foot1: 2, foot2: 2, vol1: 0.72, vol2: 0.5 }, { foot1: 0, foot2: 0, vol1: 0, vol2: 0 }, { foot1: 4, foot2: 4, vol1: 1, vol2: 1 }], snapper: [{ hp_cutoff: 1100, lp_cutoff: 300, hp_peak: 0.3, lp_peak: 0.3 }],
  chandelier: [{ lean11: 50, lean12: -50, lean13: -50, mix1: 1, mix2: 1, mix3: 1 }, { lean13: 50, lean21: -50, lean12: 50, mix1: 0, mix2: 0, mix3: 1 }, { arm1: -12, arm3: 12, arm2: 12, lean32: -50, lean31: 50 }],
  taproot: [{ ring1: 3, ring2: 11, ring3: 3, ring4: 11 }, { ring1: 7, ring2: 7, ring3: 8, ring4: 8 }, { root1: 15, root2: 15, root3: 15, root4: 15, root2_vol: 1, root3_vol: 1 }], tandem: [{ cutoff: 200, resonance: 1, freq1: -24, freq2: -24 }],
  turnstile: [{ octave1: 0, freq1: -7, octave2: 4, freq2: 7, octave3: 4, freq3: 7, octave4: 4, freq4: 7 }, { octave1: 4, octave2: 0, octave3: 0, octave4: 0, freq2: -7, freq3: -7, freq4: -7 }], promenade: [{ late: 30, stride: 8 }, { late: 0.5, stride: 0, apart: 0 }],
};
/** a pull by hand of each: what, how far, and the input that moves. ON: the handle ends where the hand does, both ways that it goes */
const PULL = {
  snapper: ['hp', 30, -30], basement: ['saw', 0, 12], cricket: ['s1', -40, 0], tandem: ['road', 40, -30], taproot: ['tree0', 0, 12], triphammer: ['bar4', 0, -30],
  chandelier: ['[data-cd-arm="2"] [data-cd-lean="1"]', 0, -10], promenade: ['[data-pr-apart]', 0, -10], turnstile: ['[data-tn-gate]', 30, -40], vespers: ['[data-vs="3"] [data-vs-cord]', 0, 30],
};
async function face(id, size) {
  const least = size === 'phone' ? 44 : 36, c = await browser.newContext({ serviceWorkers: 'block', ...SIZES[size] }), errors = [], bad = t => faults.push(`${id} ${size}: ${t}`), p = await room(c, 'rack:' + id, { errors });
  await p.waitForSelector('.cl-face .sc-grip, .cl-face .ch-grip'); await p.waitForFunction(() => !S88RackStudio.state.busy); await p.waitForTimeout(400);
  const said = await p.evaluate(id => [...document.querySelectorAll('.cl-face path[data-t]')].map(e => e.dataset.t).filter(t => t.toLowerCase().includes(id)), id); if (said.length) bad('the panel says the name again: ' + said);
  const set = (hard, seed) => p.evaluate(([hard, seed]) => {
    const t = S88RackStudio.state.track, to = {}; let r = seed * 7919 + 13; const draw = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (const x of S88Hosts.params(S88.song, t)) { const k = /\.i_(\w+)$/.exec(x.node || '')?.[1]; if (!k || /^(bend|wheel|volume)$/.test(k)) continue; const s = x.scale || 1;
      if (hard) { if (k in hard) to[x.key] = hard[k] * s; continue; } const e = draw(), v = draw(); to[x.key] = e < 0.25 ? x.min : e < 0.5 ? x.max : x.min > 0 && x.max / x.min > 50 ? x.min * (x.max / x.min) ** v : x.min + v * (x.max - x.min); }
    S88C.exec('track.knobs', { t, set: to }, { label: 'settings' });
  }, [hard, seed]);
  const look = () => p.evaluate(least => {
    const out = [], g = [...document.querySelectorAll('.cl-face .sc-grip, .cl-face .ch-grip')].filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => { const b = (e.querySelector('.sc-bead, .ch-bead, .sc-key') || e).getBoundingClientRect(), o = e.ownerSVGElement.getBoundingClientRect(); return { e, name: e.dataset.sc || e.getAttribute('aria-label'), key: !e.querySelector('.sc-bead, .ch-bead'), x: b.left + b.width / 2, y: b.top + b.height / 2, b, o }; });
    g.forEach((a, i) => { if (a.b.left < a.o.left - 1 || a.b.right > a.o.right + 1 || a.b.top < a.o.top - 1 || a.b.bottom > a.o.bottom + 1) out.push(a.name + ' is outside');
      for (const q of g.slice(i + 1)) { const d = Math.hypot(a.x - q.x, a.y - q.y), want = a.key && q.key ? least - 4 : a.key || q.key ? 36 : least; if (d < want - 0.6) out.push(`${a.name} and ${q.name}: ${d.toFixed(1)}`); }
      if (a.y > 0 && a.y < innerHeight - 90) { const hit = document.elementFromPoint(a.x, a.y)?.closest('.sc-grip, .ch-grip'); if (hit !== a.e) out.push(`on ${a.name} is found ${hit?.dataset.sc || hit?.getAttribute('aria-label') || 'nothing'}`); } });
    return out;
  }, least);
  for (const [name, hard, seed] of [['as it comes'], ...(HARD[id] || []).map(h => [JSON.stringify(h), h]), ...Array.from({ length: 14 }, (_, i) => ['draw ' + i, null, i + 1])]) {
    if (hard || seed) await set(hard, seed); await p.waitForTimeout(hard || seed ? 60 : 0); for (const f of (await look()).slice(0, 3)) bad(`${name}: ${f}`); if (hard || seed) { await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(40); }
  }
  // ---- by hand
  await p.waitForTimeout(300); const [what, dx, dy] = PULL[id], sel = (what.startsWith('[') ? what : `[data-sc="${what}"]`), at = async () => { const b = await p.locator(sel).locator('.sc-bead, .ch-bead').first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, song = () => p.evaluate(() => [JSON.stringify(S88.song), S88Doc.history.length]), m = p.page.mouse;
  const pull = async () => { const [x, y] = await at(); await m.move(x, y); await m.down(); for (const k of [0.3, 0.6, 1]) { await m.move(x + dx * k, y + dy * k); await p.waitForTimeout(30); } return [x, y]; }, settled = async () => { await m.up(); await p.waitForTimeout(250); };
  const was = await song(), from = await pull(), now = await at(); if (Math.abs(now[0] - from[0] - dx) > 4 || Math.abs(now[1] - from[1] - dy) > 4) bad(`${what} is pulled ${dx},${dy} and goes ${(now[0] - from[0]).toFixed(0)},${(now[1] - from[1]).toFixed(0)}`);
  await settled(); if ((await song())[1] !== was[1] + 1) bad('a pull is one step'); await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(250); const start = await song();
  await pull(); await p.page.keyboard.press('Escape'); await settled(); assert.deepEqual(await song(), start, `${id} ${size}: Escape takes it back`); const home = await at(); if (Math.hypot(home[0] - from[0], home[1] - from[1]) > 2) bad('after Escape the handle is not where it was');
  await pull(); await p.evaluate(() => { for (const [i, first] of [[91, true], [92, false]]) window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: i, pointerType: 'touch', isPrimary: first, bubbles: true })); }); await settled();
  await p.evaluate(() => { for (const i of [91, 92]) window.dispatchEvent(new PointerEvent('pointerup', { pointerId: i, pointerType: 'touch', bubbles: true })); }); assert.deepEqual(await song(), start, `${id} ${size}: a second finger takes it back`);
  assert.deepEqual(errors, []); await c.close(); console.log('seen', id, size);
}
try { const l = ids.flatMap(id => [[id, 'desk'], [id, 'phone']]); await Promise.all([0, 1, 2, 3].map(async () => { while (l.length) { const [id, size] = l.shift(); await face(id, size).catch(e => faults.push(`${id} ${size}: ${String(e.message).slice(0, 400)}`)); } })); console.log(faults.join('\n')); assert.equal(faults.length, 0, faults.length + ' faults'); } finally { await browser.close(); }
