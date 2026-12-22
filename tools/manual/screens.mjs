// The controls that a reader sees against tools/manual/data/controls/: each screen there with an address is opened, and
// what is on it is compared by what the control says of itself (its tip, its name for a screen reader, or its words).
// Playwright by NODE_PATH, as tests/browser.
//   node tools/manual/screens.mjs             every screen: what the list has and the screen has not (GONE), and the other way (NEW)
//   node tools/manual/screens.mjs WORDS       the screens whose title or file has WORDS
import { controls } from './controls.mjs';
import { open } from './drive.mjs';

const said = controls().screens, want = (process.argv[2] || '').toLowerCase();
/** a tip without what changes: its numbers, and what stands in brackets */
export const plain = s => String(s || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/-?\d+([.:,/]\d+)*/g, '#').replace(/\s+/g, ' ').replace(/[ .:]+$/, '').trim();
const d = await open(), seen = new Map();
const look = async a => { if (!seen.has(a)) { await d.go('#/'); await d.go(a); await d.page.waitForTimeout(500);
  seen.set(a, await d.page.evaluate(() => { const out = []; document.querySelectorAll('details').forEach(e => { e.open = true; }); for (const e of document.querySelectorAll('button,a,input,select,textarea,summary,canvas,[title],[role=slider],[role=button],[tabindex]')) { const r = e.getBoundingClientRect(); if (r.width && r.height) out.push({ tip: e.title || '', name: e.getAttribute('aria-label') || '', text: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60), tag: e.tagName.toLowerCase(), cls: String(e.className.baseVal ?? e.className).slice(0, 40) }); } return out; })); } return seen.get(a); };
const home = await look('#/'), known = new Set(said.flatMap(s => s.controls.flatMap(c => [plain(c.tip), plain(c.name)])).filter(Boolean)), told = new Set();
const has = (l, c) => { const t = plain(c.tip), n = plain(c.name); return l.some(e => [e.tip, e.name, e.text].some(x => { const p = plain(x); return p && (p === t || p === n || (t.length > 8 && p.startsWith(t)) || (p.length > 8 && t.startsWith(p))); })); };
let gone = 0, fresh = 0;
for (const s of said) {
  if (!s.address && want) continue; if (!s.address || !(s.title.toLowerCase() + ' ' + s.file).includes(want)) { if (!s.address) console.log('\n## ' + s.title + ': no address, not looked at'); continue; }
  const l = await look(s.address), g = s.controls.filter(c => !has(l, c) && !(s.address !== '#/' && has(home, c))), n = [];
  for (const e of l) { const k = plain(e.tip || e.name || e.text); if (!k || told.has(k) || (s.address !== '#/' && home.some(h => plain(h.tip || h.name || h.text) === k))) continue; told.add(k); if ([e.tip, e.name, e.text].some(x => known.has(plain(x)))) continue; n.push([e.tag, e.text.slice(0, 30), e.tip || e.name, e.cls].join(' | ')); }
  gone += g.length; fresh += n.length; console.log(`\n## ${s.title} ${s.address}: ${s.controls.length} in the list, ${g.length} not on the screen, ${n.length} not in the list`);
  for (const c of g) console.log('GONE ' + c.name + (c.tip ? ' (' + c.tip.slice(0, 80) + ')' : '')); for (const x of n) console.log('NEW  ' + x);
}
console.log(`\n${gone} not on the screen, ${fresh} not in the list`); await d.browser.close(); process.exit(0);
