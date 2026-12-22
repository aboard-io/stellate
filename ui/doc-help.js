// Help from the screen: F1 over a control (or with it in focus), or the ? button and then a press on a control, shows what
// the manual says of it, with the way to its entry. What a control is called there is ui/docs/help.json, made from the
// control reference (tools/docs_index.mjs); one that is not in it is looked for by its words. Defines S88DocHelp.
(function (root) {
'use strict';
const V = root.S88DocViews, N = root.S88DocNav, el = V.el; let table = null, card = null, over = null, picking = false;
const load = () => table || (table = fetch('docs/help.json').then(r => r.json()).catch(() => []));
const flat = s => String(s || '').toLowerCase().replace(/[^a-z0-9#%+−-]+/g, ' ').trim(), words = s => new Set(flat(s).split(' ').filter(w => w.length > 2 && !/^\d/.test(w)));
/** what a control says of itself: its tip, its label, what is written on it */
function said(e) {
  for (let x = e; x && x !== document.body; x = x.parentElement) {
    const tip = x.getAttribute('title') || x.dataset.tip || '', label = x.getAttribute('aria-label') || '', text = /^(BUTTON|A|LABEL|SUMMARY|OPTION)$/.test(x.tagName) ? x.innerText.trim().slice(0, 60) : '';
    if (tip || label || text) return { at: x, tip, label, text };
  } return null;
}
/** the entry for it: [tips, name, range, about, chapter, section, guide] */
function entry(list, s) {
  const tip = flat(s.tip), name = flat(s.text || s.label); let best = null, top = 0;
  for (const e of list) { const mine = flat(e[0]), called = flat(e[1]); let k = 0; if (tip && mine === tip) k = 10; else if (tip && mine && (tip.startsWith(mine) || mine.startsWith(tip)) && Math.min(tip.length, mine.length) > 5) k = 6; else if (tip && mine) { const a = words(tip), b = words(mine); let both = 0; for (const w of a) if (b.has(w)) ++both; k = 5 * both / Math.max(1, a.size + b.size - both); if (k < 2.6) k = 0; } if (name && called === name) k += 2; if (k > top) { top = k; best = e; } }
  return top >= 2 ? best : null;
}
function close() { if (card) { card.remove(); card = null; } }
async function show(target) {
  const s = said(target); close(); if (!s) return false; const e = entry(await load(), s), c = card = el('div', 'doc-help'); c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Help');
  const link = (to, t) => { const a = el('a', 'p-btn', t); a.href = to; a.onclick = close; return a; }, foot = el('div', 'doc-help-foot');
  if (e) { c.append(el('b', '', e[1])); if (e[2]) c.append(el('div', 'doc-help-range', e[2])); c.append(el('p', '', e[3])); foot.append(link(N.to(e[4], e[5]), 'OPEN THE REFERENCE')); if (e[6]) { await N.ready; const g = N.find(e[6]); if (g) foot.append(link(N.to(g.name), g.title.toUpperCase())); } }
  else { const q = s.tip || s.label || s.text; c.append(el('b', '', s.text || s.label || 'This control')); if (s.tip) c.append(el('p', '', s.tip)); try { const x = await N.search(), r = x.find(q, { limit: 3 }); for (const h of r.list) c.append(link(N.to(N.index[h.at].name, h.id), h.head + ' (' + h.title + ')')); foot.append(link(N.to('search', encodeURIComponent(q.slice(0, 60))), 'SEARCH THE MANUAL')); } catch (_) { foot.append(link('#/docs', 'OPEN THE MANUAL')); } }
  if (card !== c) return true; const x = el('button', 'p-btn', 'CLOSE'), was = document.activeElement; x.type = 'button'; x.onclick = () => { close(); if (was instanceof HTMLElement) was.focus(); }; foot.append(x); c.append(foot); c.addEventListener('keydown', k => { k.stopPropagation(); if (k.key === 'Escape') x.click(); }); document.body.append(c);
  const r = s.at.getBoundingClientRect(), b = c.getBoundingClientRect(), gap = 8; c.style.left = Math.max(gap, Math.min(innerWidth - b.width - gap, r.left)) + 'px'; c.style.top = (r.bottom + gap + b.height < innerHeight ? r.bottom + gap : Math.max(gap, r.top - b.height - gap)) + 'px'; foot.querySelector('a, button').focus(); return true;
}
/** the next press on the screen asks, and does nothing else */
function pick(on = !picking) { picking = on; document.documentElement.classList.toggle('doc-asking', on); if (on) { load(); close(); } }
document.addEventListener('pointerover', e => { over = e.target; }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (picking || card)) { pick(false); close(); } if (e.key !== 'F1') return; e.preventDefault(); e.stopPropagation(); const f = document.activeElement, on = over && said(over) ? over : f && f !== document.body ? f : null; if (on) show(on); else location.hash = '#/docs'; }, true);
for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'touchstart']) root.addEventListener(t, e => { if (picking) { e.stopImmediatePropagation(); if (t !== 'touchstart') e.preventDefault(); if (t === 'click') { pick(false); show(e.target); } } else if (t === 'pointerdown' && card && !card.contains(e.target)) close(); }, { capture: true, passive: false });
root.S88DocHelp = { show, pick, close, entry, said };
})(window);
