// The classics' faces, measured in CSS pixels as they are shown, at a desk (1440 x 900) and on a phone (390 x 844): nothing is outside the
// panel, the drawing's border or the screen; no print is under 12 px or on other print; nothing to touch is under 44 px on the phone or 36 px at the desk.
//   node tests/browser/faces-fit.mjs             the ten of docs/synths/ROUND-2.md
//   node tests/browser/faces-fit.mjs walnut …    others. OLDER=1 takes the panels made before and beside them and lists what each fails, without failing
// Print that is drawn in strokes is as high as its capitals, 0.72 of its size. The keys of a piano at a desk are as wide as a piano's are.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const TEN = 'snapper basement cricket tandem taproot triphammer chandelier promenade turnstile vespers'.split(' '), older = 'field-case model-d quintet orrery silverfish wave-cube bellwether roundelay brigade spindrift drone-lab fourth-hand stellate-85 sextant'.split(' '), all = !!process.env.OLDER, asked = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

/** in the page: what is wrong with the face that is open. LEAST the smallest target, WIDE the screen */
function measure({ least, wide }) {
  const face = document.querySelector('.cl-face'), bad = new Set(), E = 0.6, R = e => e.getBoundingClientRect(), f = r => Math.round(r.left) + ',' + Math.round(r.top) + ' ' + r.width.toFixed(1) + 'x' + r.height.toFixed(1);
  const seen = e => { for (let q = e; q && q !== face; q = q.parentElement) { const s = getComputedStyle(q); if (s.display === 'none' || s.visibility === 'hidden') return false; } const r = R(e); return r.width > 0 && r.height > 0; };
  const name = e => (e.getAttribute('aria-label') || e.title || e.textContent || e.getAttribute('class') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 36), b = R(face), scale = b.width / face.offsetWidth || 1;
  const inside = (r, o) => r.left >= o.left - E && r.right <= o.right + E && r.top >= o.top - E && r.bottom <= o.bottom + E;
  if (b.left < -E || b.right > wide + E) bad.add('the panel is wider than the screen: ' + f(b));
  if (document.scrollingElement.scrollWidth > wide + 1) bad.add('the page goes sideways');
  // print: letters as letters, and letters as strokes
  let least1 = 99; const small = (px, what) => { least1 = Math.min(least1, px); if (px < 11.95) bad.add('print ' + px.toFixed(1) + ' px: ' + what); };
  const walk = document.createTreeWalker(face, NodeFilter.SHOW_TEXT); let n;
  while ((n = walk.nextNode())) { const t = n.nodeValue.trim(), e = n.parentElement; if (!t || !seen(e) || e.closest('style, title, desc, .sr, .sr-only')) continue; const m = e.ownerSVGElement ? e.getScreenCTM().a : scale; small(parseFloat(getComputedStyle(e).fontSize) * m, t.slice(0, 30)); const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width > 0 && !inside(r, b)) bad.add('words outside the panel: ' + t.slice(0, 30) + ' ' + f(r)); }
  for (const e of face.querySelectorAll('path[data-t], .pt-name > path')) {
    const word = e.dataset.t || name(e.closest('[aria-label]')), q = e.getBBox(), m = e.getScreenCTM(); if (!q.height || !/[A-Z0-9]/i.test(word) || !seen(e)) continue; const r = R(e);
    small((e.dataset.t && word.length > 2 ? Math.min(q.height, q.width) : q.height) / 0.72 * Math.hypot(m.a, m.b), word); if (!inside(r, b)) bad.add('words outside the panel: ' + word + ' ' + f(r));
  }
  // no word lies on another
  const said = [...face.querySelectorAll('path[data-t], .pt-name > path')].filter(e => seen(e) && e.getBBox().height).map(e => [e.dataset.t || name(e.closest('[aria-label]')), R(e)]);
  said.forEach(([t, r], i) => { for (const [u, q] of said.slice(i + 1)) if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) bad.add('words on words: ' + t + ' / ' + u); });
  // what is touched: its own room, or that of what it wears for a finger
  const targets = [...face.querySelectorAll('button, select, input, [role=slider], [role=switch], [role=button], [tabindex]')].filter(e => !e.disabled && seen(e) && e.tabIndex > -2); let least2 = 999;
  for (const e of targets) {
    const pair = e.closest('.pc-grip'), own = pair ? R(pair) /* (a handle that goes two ways is two sliders to the keyboard, and one place to a finger) */ : getComputedStyle(e).pointerEvents === 'none' ? null : R(e), more = [...e.querySelectorAll('.pt-hit, .sc-hit, .ch-reach')].map(R), before = getComputedStyle(e, '::before'), all = [own, ...more].filter(Boolean); let w = Math.max(0, ...all.map(r => r.width)), h = Math.max(0, ...all.map(r => r.height));
    if (own && before.content !== 'none' && before.position === 'absolute' && before.pointerEvents !== 'none') { const g = k => Math.max(0, -parseFloat(before[k]) || 0) * scale; w = Math.max(w, own.width + g('left') + g('right')); h = Math.max(h, own.height + g('top') + g('bottom')); }
    const piano = e.matches('.cl-key, .cl-sharp'); if (!piano) { least2 = Math.min(least2, w, h); if (w < least - E || h < least - E) bad.add(`target ${w.toFixed(0)} x ${h.toFixed(0)}: ${name(e)}`); }
    // (what is seen of it, not the room round it, is inside)
    const shown = e.querySelector('.ch-bead, .sc-bead, .sc-tab') || e; if (!inside(R(shown), b)) bad.add('outside the panel: ' + name(e) + ' ' + f(R(shown)));
  }
  // drawings: what is held and what is said there is inside the border
  for (const pic of face.querySelectorAll('.cl-over svg, .ch-stage, .sc-stage')) { const o = R(pic); if (!o.width) continue; for (const e of pic.querySelectorAll('.ch-bead, .sc-bead, .sc-tab, .sc-grip > :not(.sc-hit), text')) if (seen(e) && !inside(R(e), o)) bad.add('outside the drawing: ' + (e.closest('[aria-label]') !== face && e.closest('[aria-label]') ? name(e.closest('[aria-label]')) : name(e)) + ' ' + f(R(e))); }
  // the one blue is for what is dragged in a drawing
  const probe = document.createElement('i'); probe.style.color = 'var(--blue, #1D5BFF)'; face.append(probe); const blue = getComputedStyle(probe).color; probe.remove();
  for (const e of face.querySelectorAll('svg *')) if (seen(e) && getComputedStyle(e).fill === blue && !e.closest('defs, .sc-grip, .ch-grip, .pc-grip')) bad.add('blue, and not to be dragged: ' + name(e));
  return { bad: [...bad], targets: targets.length, print: +least1.toFixed(1), least: Math.round(least2), size: `${Math.round(b.width)} x ${Math.round(b.height)}` };
}
const SIZES = { desk: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }, faults = [], lines = [];
/** a list of faces at one size, one after another in one page */
async function some(ids, size) {
  const c = await browser.newContext({ serviceWorkers: 'block', ...SIZES[size] }), errors = []; let p = null;
  for (const id of ids) {
    if (!p) p = await room(c, 'rack:' + id, { errors }); else await p.enter('rack:' + id);
    await p.waitForSelector('.cl-face', { timeout: 15000 }); await p.waitForFunction(() => !S88RackStudio.state.busy); await p.waitForTimeout(400);
    const m = await p.evaluate(measure, { least: size === 'phone' ? 44 : 36, wide: SIZES[size].viewport.width }); if (!all) assert(m.targets > 10, id + ': its controls were found');
    // (and with everything as low and as high as it goes, for what moves in the drawings: what is held is still inside)
    if (!all) for (const end of ['min', 'max']) {
      await p.evaluate(end => { const t = S88RackStudio.state.track, set = {}; for (const x of S88Hosts.params(S88.song, t)) if (x.node && !/i_(bend|wheel|volume|level)$/.test(x.node)) set[x.key] = x[end]; S88C.exec('track.knobs', { t, set }, { label: end }); }, end); await p.waitForTimeout(350);
      if (process.env.PICTURES) await p.page.screenshot({ path: `${process.env.PICTURES}/${id}-${size}-${end}.png` });
      const e = await p.evaluate(measure, { least: 0, wide: SIZES[size].viewport.width }); m.bad.push(...e.bad.filter(b => /outside|on words/.test(b)).map(b => 'all at ' + end + ': ' + b)); await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(100);
    }
    lines.push(`${m.bad.length ? 'NO' : 'ok'} ${id} ${size} ${m.size}, ${m.targets} to touch, the least ${m.least} px, print from ${m.print} px`); for (const b of m.bad) faults.push(`${id} ${size}: ${b}`);
  }
  assert.deepEqual(errors, []); await c.close();
}
try {
  const ids = asked.length ? asked : all ? older : TEN;
  const half = Math.ceil(ids.length / 2); await Promise.all(['desk', 'phone'].flatMap(s => [ids.slice(0, half), ids.slice(half)].filter(l => l.length).map(l => some(l, s))));
  console.log(lines.sort().join('\n')); if (faults.length) console.log(faults.join('\n')); if (!all) assert.equal(faults.length, 0, faults.length + ' things that do not fit');
} finally { await browser.close(); }
