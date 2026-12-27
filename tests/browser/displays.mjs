// The faces that are light on a display (docs/DISPLAYS.md, ui/kit/display.js), at a desk and on a phone:
//   whatever is set, each handle has a finger's place that is all on the glass and is its own (ui/kit/reach.js);
//   a pull is drawn as it goes, and is one step; when it is silent again the glass goes to rest and nothing is drawn;
//   with less motion asked for it leaves no glow behind; with no WebGL, or with a shader that this browser cannot make, it is drawn all the same.
//   node tests/browser/displays.mjs [snapper …]
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
/** the synths whose picture is a display, and the drum machines */
const SYNTHS = ['chandelier', 'snapper', 'taproot', 'basement', 'cricket', 'tandem', 'triphammer', 'turnstile', 'promenade', 'vespers', 'bellwether', 'roundelay', 'brigade', 'spindrift', 'sextant'], DRUMS = ['mayfly', 'sideboard', 'jacquard', 'glass', 'cascade'];
const asked = process.argv.slice(2).filter(a => !/^http/.test(a)), ids = [...SYNTHS, ...DRUMS].filter(id => !asked.length || asked.includes(id)), only = process.env.ONLY, PAGE = ['sextant'], BEAT = ['sideboard', 'jacquard']; // (PAGE: a page of its own, whose hands tests/browser/sextant.mjs tries. BEAT: what is on the glass is the beat, and no knob)
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--enable-gpu'] }), faults = [];
const SIZES = { desk: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
async function open(id, size, more = {}, before) {
  const c = await browser.newContext({ serviceWorkers: 'block', ...SIZES[size], ...more }), errors = []; if (before) await c.addInitScript(before);
  const p = await room(c, 'rack:' + id, { errors }); await p.waitForSelector('.cl-face .dp-light'); await p.waitForFunction(() => !S88RackStudio.state.busy); await p.waitForTimeout(900); return { p, c, errors };
}
const drums = id => DRUMS.includes(id), frames = p => p.evaluate(() => [...document.querySelectorAll('[data-dp-frames]')].reduce((n, e) => n + +e.dataset.dpFrames, 0));
const play = async (p, id, on) => (drums(id) ? p.evaluate(() => S88SplHome.act({ do: 'toggle_play' })) : p.evaluate(on => { const t = S88RackStudio.state.track; if (on) S88.noteOn(t, 45, 110); else S88.noteOff(t, 45); }, on));
/** is anything lit on the first glass? */
const lit = p => p.evaluate(() => { const a = document.querySelector('.dp-light'), c = document.createElement('canvas'); c.width = 60; c.height = 40; const g = c.getContext('2d'); g.drawImage(a, 0, 0, 60, 40); return Math.max(...g.getImageData(0, 0, 60, 40).data.filter((_, i) => i % 4 < 3)); });
const look = (p, touch) => p.evaluate(touch => {
  const out = [], by = new Map(); for (const e of document.querySelectorAll('.cl-face .sc-grip, .cl-face .ch-grip')) { if (getComputedStyle(e).visibility === 'hidden') continue; const b = (e.querySelector('.sc-bead, .ch-bead, .sc-key') || e).getBoundingClientRect(), svg = e.ownerSVGElement, o = svg.getBoundingClientRect(); if (!by.has(svg)) by.set(svg, { w: o.width, h: o.height, l: [] }); by.get(svg).l.push({ name: e.dataset.sc || e.getAttribute('aria-label'), key: !e.querySelector('.sc-bead, .ch-bead'), x: b.left + b.width / 2 - o.left, y: b.top + b.height / 2 - o.top }); }
  // (one that is on the panel, and not on the glass, has its room beyond its drawing)
  for (const [svg, q] of by) out.push(...S88Reach.faults(q.l, { w: q.w, h: svg.closest('.ch-follow') ? 1e4 : q.h, touch }));
  const pic = document.querySelector('.pc-pic.is-glass'), pc = [...document.querySelectorAll('.pc-pic.is-glass .pc-grip')]; if (pic) { const o = pic.getBoundingClientRect(); out.push(...S88Reach.faults(pc.map(e => { const b = e.querySelector('.pc-bead').getBoundingClientRect(); return { name: e.dataset.pc, x: b.left + b.width / 2 - o.left, y: b.top + b.height / 2 - o.top }; }), { w: o.width, h: o.height, touch })); }
  const cv = document.querySelector('.db-pic canvas'); if (cv && cv.hands) { const r = cv.getBoundingClientRect(), w = cv.parentNode.clientWidth; out.push(...S88Reach.faults(cv.hands().map(h => ({ name: h.id, x: h.x, y: h.y })), { w, h: cv.parentNode.clientHeight, k: r.width / w, touch })); }
  return out;
}, touch);
/** everything that the picture shows put to END: its least, its most, or a draw */
const put = (p, end) => p.evaluate(end => {
  const t = S88RackStudio.state.track, m = S88DrumMachines.of(S88.song.tracks[t]), l = m ? S88DrumMachines.params(S88.song.tracks[t]) : S88Hosts.params(S88.song, t), set = {}; let r = (end + 1) * 7919; const draw = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (const x of l) { if (/i_(bend|wheel|volume)$|LEVEL$/.test((x.node || '') + x.key)) continue; const a = draw(), v = draw(); set[x.key] = end === 0 ? x.min : end === 1 ? x.max : a < 0.35 ? x.min : a < 0.7 ? x.max : x.min + v * (x.max - x.min); } S88C.exec('track.knobs', { t, set }, { label: 'settings' });
}, end);
const PARTS = {
  async hands(id, bad) { for (const size of ['desk', 'phone']) { const { p, c, errors } = await open(id, size); for (const f of await look(p, size === 'phone')) bad(`${size} as it comes: ${f}`); for (let i = 0; i < 12; ++i) { await put(p, i); await p.waitForTimeout(90); for (const f of (await look(p, size === 'phone')).slice(0, 3)) bad(`${size} ${['least', 'most'][i] || 'draw ' + i}: ${f}`); await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(40); } assert.deepEqual(errors, []); await c.close(); } },
  async light(id, bad) {
    const { p, c, errors } = await open(id, 'desk'), rest = async () => { let a = await frames(p); for (let i = 0; i < 40; ++i) { await p.waitForTimeout(250); const b = await frames(p); if (a === b) return true; a = b; } return false; };
    if (!await rest()) bad('it is drawn though nothing moves');
    if (await p.evaluate(() => document.querySelector('.db-pic canvas, .sc-grip, .ch-grip, .pc-grip'))) { // (JACQUARD's card has no hand on it)
    const e = drums(id) ? null : p.locator('.cl-face .sc-grip .sc-bead, .cl-face .ch-stage:not(.ch-follow) .ch-grip .ch-bead, .cl-face .pc-bead').first(), at = e ? await e.boundingBox() : await p.evaluate(() => { const cv = document.querySelector('.db-pic canvas'), r = cv.getBoundingClientRect(), k = r.width / cv.parentNode.clientWidth, h = cv.hands()[0]; return { x: r.x + h.x * k, y: r.y + h.y * k, width: 0, height: 0 }; }), off = e ? [0, 0] : await p.at(0, 0);
    const x = at.x + at.width / 2 + off[0], y = at.y + at.height / 2 + off[1], n = () => p.evaluate(() => S88Doc.history.length), n0 = await n(), a = await frames(p); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 6; ++i) { await p.mouse.move(x + 2 * i, y - 2 * i); await p.waitForTimeout(50); } const b = await frames(p); await p.mouse.up(); if (b - a < 3) bad(`a pull is drawn ${b - a} times`); if (await n() !== n0 + 1) bad('a pull is one step'); await p.evaluate(() => S88Doc.undo()); }
    if (drums(id)) { await p.click('[data-db="next"]'); await p.waitForTimeout(300); } await play(p, id, true); await p.waitForTimeout(900); const s = await frames(p); await p.waitForTimeout(1000); const rate = await frames(p) - s, most = await p.evaluate(() => document.querySelectorAll('[data-dp-frames]').length) * 32; if (rate < 8 || rate > most) bad(`${rate} pictures in a second while it sounds`); await play(p, id, false); if (!await rest()) bad('it is drawn after it has stopped'); assert.deepEqual(errors, []); await c.close();
  },
  async less(id, bad) { const { p, c, errors } = await open(id, 'phone', { reducedMotion: 'reduce' }); if (await frames(p) < 1) bad('less motion: nothing is lit'); if (drums(id)) { await p.click('[data-db="next"]'); await p.waitForTimeout(300); } await play(p, id, true); await p.waitForTimeout(900); const a = await frames(p); await p.waitForTimeout(1000); const n = await frames(p) - a; if (n > 40) bad(`less motion: ${n} pictures in a second`); await play(p, id, false); assert.deepEqual(errors, []); await c.close(); },
  async none(id, bad) { const { p, c, errors } = await open(id, 'desk', {}, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }); if (await lit(p) < 60) bad('no WebGL: nothing is lit'); assert.deepEqual(errors, []); await c.close(); },
  async broken(id, bad) { const { p, c, errors } = await open(id, 'desk', {}, () => { const g = WebGL2RenderingContext.prototype.getProgramParameter; WebGL2RenderingContext.prototype.getProgramParameter = function (o, k) { return k === this.LINK_STATUS ? false : g.call(this, o, k); }; }); if (await lit(p) < 60) bad('a shader that is not made: nothing is lit'); const seen = () => p.evaluate(() => document.querySelector('.dp-light').toDataURL().length + ' ' + document.querySelector('.dp-light').toDataURL().slice(-400)), a = await seen(); await (PAGE.includes(id) ? p.click('[data-k="new"]') : BEAT.includes(id) ? p.click('[data-db="next"]') : put(p, 1)); await p.waitForTimeout(500); if (await seen() === a) bad('a shader that is not made: it is not drawn again'); assert.deepEqual(errors, []); await c.close(); },
  // (hidden and shown again, and a context the browser took away for good: it is lit without being touched)
  async back(id, bad) {
    const { p, c, errors } = await open(id, 'desk');
    const eye = async () => { // (as it is seen: a canvas of WebGL reads as empty between two frames)
      const shot = (await p.locator('.dp-light').first().screenshot()).toString('base64');
      return p.evaluate(async b64 => {
        const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
        const v = document.createElement('canvas'); v.width = 90; v.height = 60; const g = v.getContext('2d'); g.drawImage(i, 0, 0, 90, 60);
        const d = g.getImageData(0, 0, 90, 60).data, tones = new Set(); for (let k = 0; k < d.length; k += 4) tones.add((d[k] >> 3) + '.' + (d[k + 1] >> 3) + '.' + (d[k + 2] >> 3));
        return tones.size;
      }, shot);
    }, first = await eye(), there = async (part = 2) => await eye() > first / part;
    const show = on => p.evaluate(on => { document.querySelector('.cl-face').style.display = on ? '' : 'none'; }, on);
    for (let i = 0; i < 2; ++i) {
      await show(false); await p.waitForTimeout(2200);
      await show(true); await p.waitForTimeout(900);
      if (!await there()) bad(`hidden and shown again, round ${i + 1}: nothing is lit`);
    }
    await p.evaluate(() => { for (const v of document.querySelectorAll('.cl-face canvas')) v.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); });
    await p.waitForTimeout(2600); if (!await there(6)) bad('its context taken away: nothing is lit');
    assert.deepEqual(errors, []); await c.close();
  },
  // (one hand plays while the other turns: with real fingers, a handle and both wheels. A wheel that is taken back is where it was, and the one for the pitch always in its middle)
  async two(id, bad) {
    if (id !== 'chandelier') return; const { p, c, errors } = await open(id, 'desk', { hasTouch: true }), cdp = await c.newCDPSession(p.page), val = k => p.evaluate(k => S88Hosts.params(S88.song, S88RackStudio.state.track).find(x => (x.node || '').endsWith('.i_' + k)).value, k), mid = async s => { const b = await p.locator(s).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    let now = {}; const hand = async next => { const l = Object.entries(next).map(([i, [x, y]]) => ({ id: +i, x, y })), more = Object.keys(next).some(k => !now[k]); now = next; await cdp.send('Input.dispatchTouchEvent', { type: !l.length ? 'touchEnd' : more ? 'touchStart' : 'touchMove', touchPoints: l }); await p.waitForTimeout(60); };
    const key = await mid('.cl-keys .cl-key:nth-child(12)'); key[1] += 30; for (const [name, sel, k, by] of [['a handle', '[data-cd-lean="0"] .ch-bead', 'lean11', [30, 0]], ['the modulation wheel', '[data-cl-wheel*="i_wheel"]', 'wheel', [0, -30]], ['the pitch wheel', '[data-cl-wheel*="i_bend"]', 'bend', [0, -30]]]) {
      const [x, y] = await mid(sel), was = await val(k); await hand({ 1: key }); await hand({ 1: key, 2: [x, y] }); await p.waitForTimeout(260); await hand({ 1: key, 2: [x + by[0], y + by[1]] }); if (Math.abs(await val(k) - was) < 1e-6) bad(`${name} does not move while a key is held`); if (!await p.evaluate(() => S88RackStudio.state.key)) bad('the key goes up when ' + name + ' is taken');
      await hand({ 1: key }); await hand({}); const at = await val(k); if (k === 'bend' ? at !== was : at === was) bad(`${name}, let go, is at ${at}`);
      const [u, v] = await mid(sel); await p.mouse.move(u, v); await p.mouse.down(); await p.mouse.move(u + by[0] / 2, v - by[1] / 2, { steps: 3 }); await p.page.keyboard.press('Escape'); await p.mouse.up(); if (await val(k) !== at) bad(`${name}: Escape leaves it at ${await val(k)}, not ${at}`); }
    assert.deepEqual(errors, []); await c.close();
  },
};
try { for (const id of ids) for (const [name, f] of Object.entries(PARTS)) { if (only && only !== name || PAGE.includes(id) && /hands|light/.test(name)) continue; await f(id, t => faults.push(id + ' ' + t)).catch(e => faults.push(`${id} ${name}: ${String(e.message).slice(0, 300)}`)); console.log('seen', id, name); } console.log(faults.join('\n')); assert.equal(faults.length, 0, faults.length + ' faults'); } finally { await browser.close(); }
