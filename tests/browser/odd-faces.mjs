// The faces of docs/synths/ROUND-2.md, part C, measured at a desk and on a phone (tests/browser/measure.mjs): their print, what is pressed on them,
// their borders and, on a phone, how far apart their handles are. ONLY=jacquard,tide takes some; SIZE=phone one size.
//   node tests/browser/run.mjs odd-faces
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
import { measured, watched } from './measure.mjs';
const DRUMS = ['mayfly', 'sideboard', 'jacquard', 'glass', 'cascade'], VOICES = ['bellwether', 'roundelay', 'brigade', 'spindrift'], LABS = ['frogs', 'tide', 'purl', 'proof'], only = (process.env.ONLY || '').split(',').filter(Boolean);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), faults = [];
const one = async (id, size) => {
  const phone = size === 'phone', lab = LABS.includes(id), errors = [];
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }); await watched(context);
  const p = await room(context, (lab ? 'lab:' : 'rack:') + id, { errors }), face = lab ? '.un' : id === 'sextant' ? '.cl-sextant' : '.cl-face';
  const look = async (when, more = {}) => { for (const t of await measured(p, face, { phone, grips: '.pc-grip', ...more })) faults.push(`${id} ${size} ${when}: ${t}`); };
  await p.waitForSelector(face); await p.waitForTimeout(900); await look('as it opens');
  // (its name stands once, over it: the bar has a key for its patches and says which track it is)
  if (!lab) { const bar = await p.evaluate(() => { const b = document.querySelector('.rkb'), s = b.querySelector('[data-rk-sel=track]'), y = [...b.children].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()); return { words: b.querySelector('.rkb-patch').innerText + ' ' + s.selectedOptions[0].textContent, high: Math.max(...y.map(r => r.bottom)) - Math.min(...y.map(r => r.top)) }; }); if (new RegExp(id === 'glass' ? 'looking' : id, 'i').test(bar.words)) faults.push(`${id} ${size}: its name again: ${bar.words}`); if (bar.high > 62) faults.push(`${id} ${size}: its bar is ${bar.high} high`); }
  if (DRUMS.includes(id)) {
    await p.click('[data-db="next"]'); await p.waitForTimeout(250); await look('with a beat');
    await p.click('[data-db="book"]'); await p.waitForTimeout(80); await look('its book open'); await p.click('[data-db="book"]');
    await p.evaluate(() => [...document.querySelectorAll('.cl-lane [data-cl-voice]')].at(-1).click()); await p.waitForTimeout(100); await look('its last drum');
  }

  if (id === 'sextant') { await p.evaluate(() => { (document.querySelector('.cl-sextant [data-k=view-2]') || document.querySelector('.cl-sextant .sx-plate')).dispatchEvent(new MouseEvent('click', { bubbles: true })); const p = document.querySelector('.sx-plate'); if (!document.querySelector('[data-k=ratio-up]')) p.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true })); }); await p.waitForTimeout(200); await look('one operator'); }
  if (id === 'proof') { await p.evaluate(() => { const v = document.querySelector('.un-pic'); v.focus(); for (let i = 0; i < 2; ++i) v.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); }); await p.waitForTimeout(200); await look('a line chosen'); }
  if (errors.length) faults.push(id + ' ' + errors[0]); await context.close();
};
const todo = [...DRUMS, ...VOICES, 'sextant', ...LABS].filter(id => !only.length || only.includes(id)).flatMap(id => ['desk', 'phone'].filter(s => !process.env.SIZE || s === process.env.SIZE).map(s => [id, s]));
try {
  await Promise.all([0, 1, 2].map(async () => { for (let q = todo.shift(); q; q = todo.shift()) await one(...q); }));
  if (faults.length) console.log(faults.join('\n')); assert.equal(faults.length, 0); console.log('odd faces ok');
} finally { await browser.close(); }
