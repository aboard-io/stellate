// The controls that a reader sees against tools/manual/data/controls/: each screen there is opened in the page, and what is on it
// is compared with its list, by the part of the screen it stands in and what the control is called.
// Playwright by NODE_PATH, as tests/browser.
//   node tools/manual/screens.mjs             every screen: what the list has and the screen has not (GONE), and the other way (NEW)
//   node tools/manual/screens.mjs WORDS       the screens whose title or file has WORDS
//   node tools/manual/screens.mjs --read [--ends] WORDS    what is on them, as lines for the list, with the sentences it has: a new screen starts here.
//                                             --ends turns every knob to both ends and says its range as the knob does
// A screen is { title, about, address, do: [drive.mjs's actions, to get to it], in: a CSS selector (the part of the window that is
// it), frame: true (a studio, a page of its own), controls: [{ part, name, range, about, on, sometimes }] }. on: what the screen calls it,
// as words or a /pattern/, where the name in the list stands for many ("Mute": /^Mute /). sometimes: it is there only in some state of
// the song, so it is not GONE when it is not on the screen. shares: the lists whose controls this screen has too. skip: names (or
// /patterns/) that are the song's own.
import { controls } from './controls.mjs';
import { open } from './drive.mjs';

const args = process.argv.slice(2), reading = args.includes('--read'), want = args.filter(a => !a.startsWith('--')).join(' ').toLowerCase();
/** a name without what changes: its numbers, and what stands in brackets */
export const plain = s => String(s || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/-?\d+([.:,/]\d+)*/g, '#').replace(/\s+/g, ' ').replace(/[ .:\u2026]+$/, '').trim();
/** every control in a part of the window, in the page: [{ part, name, range, tip }] */
export const read = (page, sel) => page.evaluate(sel => {
  const out = [], tidy = s => String(s || '').replace(/\s+/g, ' ').trim(), shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const boxes = sel ? sel.split(',').flatMap(q => [...document.querySelectorAll(q)]) : [document.body], had = new Set();
  /** the words that name a part: the nearest group with a name, or the heading its box begins with */
  const partOf = (e, box) => { const l = []; for (let p = e.parentElement; p && p !== box.parentElement; p = p.parentElement) { if (/pl-seg|pc-bars/.test(p.className) || p === box) continue; const n = p.getAttribute('aria-label') || (p.matches('section, .card, .pc-mod, [role=group], .pnl, .g-sec') && [...p.querySelectorAll(':scope > h2, :scope > h3, :scope > h4, :scope > header h3, :scope > header h4, :scope > header b')].map(q => q.textContent)[0]); if (n && !l.includes(tidy(n))) l.unshift(tidy(n)); } return l.join(', '); };
  const add = (e, o) => { const k = o.part + '|' + o.name; if (!o.name || had.has(k)) return; had.add(k); out.push(o); };
  for (const box of boxes) for (const e of box.querySelectorAll('button, a[href], input, select, textarea, [role=slider], [role=switch], [role=application], .pl-seg, i[title], canvas[aria-label], canvas[title], .nel[aria-label], svg[aria-label][tabindex]')) { if (!shown(e)) continue; const seg = e.closest('.pl-seg'); if (seg && seg !== e) continue; const part = partOf(e, box), tip = e.title || '', near = e.closest('label') || (e.id && document.querySelector('label[for="' + CSS.escape(e.id) + '"]'));
    let name = tidy(e.getAttribute('aria-label') || (e.matches('button, a') ? (e.querySelector('b') || e.querySelector('span:not([aria-hidden])') || e).textContent : '') || (near && [...near.childNodes].filter(q => q !== e && !(q.contains && q.contains(e))).map(q => q.textContent).join(' ').trim()) || e.placeholder || tip || e.textContent).slice(0, 70), range = '';
    if (e.matches('.pl-seg')) range = [...e.children].map(b => tidy(b.textContent) || b.getAttribute('aria-label')).join(', '); else if (e.matches('select')) { const o = [...e.options].map(q => tidy(q.textContent)); range = o.length > 7 ? o.length + ' choices' : o.join(', '); } else if (e.getAttribute('role') === 'slider' && e.hasAttribute('aria-valuemin')) range = e.getAttribute('aria-valuemin') + ' to ' + e.getAttribute('aria-valuemax') + ' [' + (e.getAttribute('aria-valuetext') || e.getAttribute('aria-valuenow')) + ']'; else if (e.matches('input[type=range],input[type=number]')) range = e.min + ' to ' + e.max; else if (e.matches('input[type=text],input[type=search],textarea,input:not([type])')) range = 'Text'; else if (e.getAttribute('aria-pressed') || e.getAttribute('role') === 'switch' || e.matches('[type=checkbox]')) range = 'ON, OFF'; else if (e.getAttribute('aria-haspopup')) range = 'Menu';
    add(e, { part, name, range, tip, k: e.dataset.k || '' }); }
  return out; }, sel || '');
/** the ends of every knob, fader and slider there, as the control itself says them: { data-k: [least, most, now] }. Each is turned to
 * both ends with Home and End, and the song is put back */
export const ends = (page, sel) => page.evaluate(async sel => { const out = {}, find = k => sel.split(',').map(q => document.querySelector(q.trim() + ' [role=slider][data-k="' + CSS.escape(k) + '"]')).find(Boolean), wait = () => new Promise(ok => setTimeout(ok, 40)), says = e => e && (e.getAttribute('aria-valuetext') || e.getAttribute('aria-valuenow'));
  for (const k of new Set(sel.split(',').flatMap(q => [...document.querySelectorAll(q.trim() + ' [role=slider][data-k]')]).map(e => e.dataset.k))) { const e = find(k); if (!e) continue; const now = says(e), l = []; for (const key of ['Home', 'End']) { const x = find(k); if (!x) break; x.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); x.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true })); await wait(); l.push(says(find(k))); } for (let i = 0; i < 4 && says(find(k)) !== now && window.S88Doc.canUndo(); ++i) { window.S88C.exec('edit.undo'); await wait(); } out[k] = [...l, now]; } return out; }, sel);
export async function visit(d, s) { await d.go('#song'); await d.page.evaluate(() => { const g = window.S88Surface.page.g; g.U.open.clear(); g.U.wide = false; g.U.t = 0; g.U.k = 0; g.U.shut = false; g.U.tab = 'sound'; g.paint(); }); await d.go(s.address || '#song'); for (const a of s.do || []) await d.act(a); if (s.frame) await d.act('frame:on'); await d.page.waitForTimeout(300); return read(d.inside, s.in); }

if (process.argv[1].endsWith('screens.mjs')) {
  const said = controls().screens, d = await open(); let gone = 0, fresh = 0;
  for (const s of said) {
    if (!(s.title.toLowerCase() + ' ' + s.file).includes(want)) continue; let l; try { l = await visit(d, s); } catch (e) { console.log('\n## ' + s.title + ': NOT REACHED, ' + String(e.message).split('\n')[0]); ++gone; continue; }
    // a name in the list may be a kind of name: "on" has what the screen says, word for word or as a /pattern/
    const re = x => new RegExp(x.slice(1, -1), 'i'), says = (q, n) => (/^\/.*\/$/.test(q) ? re(q).test(n) : plain(q) === plain(n)), same = (c, x) => says(c.on || c.name, x.name);
    const known = (s.shares || []).flatMap(n => said.find(q => q.file === n).controls), left = x => (s.skip || []).some(q => says(q, x.name)) && !s.controls.some(c => same(c, x)) || known.some(c => same(c, x)) && !s.controls.some(c => same(c, x));
    l = l.filter(x => !left(x));
    if (reading) { const at = args.includes('--ends') ? await ends(d.inside, s.in || 'body') : {}; for (const x of l) if (at[x.k]) x.range = at[x.k][0] + ' to ' + at[x.k][1] + ' [' + at[x.k][2] + ']'; console.log('\n## ' + s.file + ' ' + (s.address || '#song')); for (const x of l) { const c = (s.controls || []).find(c => same(c, x)); console.log([x.part, x.name, x.range, x.tip, c ? 'OK' : ''].join(' | ')); } continue; }
    const g = s.controls.filter(c => !c.sometimes && !l.some(x => same(c, x))), n = l.filter(x => !s.controls.some(c => same(c, x)));
    gone += g.length; fresh += n.length; console.log(`\n## ${s.title} ${s.address || '#song'}: ${s.controls.length} in the list, ${g.length} not on the screen, ${n.length} not in the list`);
    for (const c of g) console.log('GONE ' + (c.part ? c.part + ': ' : '') + c.name); for (const x of n) console.log('NEW  ' + [x.part, x.name, x.range, x.tip].join(' | '));
  }
  console.log(reading ? '' : `\n${gone} not on the screen, ${fresh} not in the list`); for (const e of new Set(d.errors)) console.log('page error: ' + e); await d.browser.close(); process.exit(0);
}
