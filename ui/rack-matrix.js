// STELLATE 88: THE MATRIX CABINET as a rack's page works it (ui/rack-studio.js; what its switches join is
// ui/os/core/rack-matrix.js, and how its panels are laid out and drawn ui/kit/rack-panel.js). Above and below each cabinet's
// modules run ten lines, and every jack is a slider that stands at one or is off. A line's colour is its number's; it is drawn
// bold between the jacks it joins, an output a filled cap and an input an open one. Take a slider anywhere along its slot and
// drag, click the line it should stand at, or with the keyboard: 1 to 9 and 0 pick a line, the arrows move, Delete is off.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const X = () => root.S88RackMatrix, PT = root.S88Parts, RP = root.S88RackPanel, { N, LINE, STRIP, LINES: COLOURS } = PT, HIGH = RP.HIGH, SIDE = 44;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), word = s => (s === 'a' ? 'above' : 'below');
let P = null; // the page: { g(), rack(), el(), edit, say }

/** the cabinet's metal, for its rail and its left end */
const metal = l => ` style="--mx-lo:${l.rail};--pt-ink:color-mix(in srgb, ${l.ink} 86%, transparent)"`;
/** a cabinet's left end: its lines' numbers, and what links each to the cabinet under it */
function ends(g, row, more, plate) {
  const links = g.matrix.links || [], show = (t, o) => `<svg class="pt-ink" aria-hidden="true">${PT.print(t, o)}</svg>`;
  const side = s => Array.from({ length: N }, (_, i) => { const l = i + 1, own = `${row}|${s}|${l}`, on = links.includes(own), y = PT.lineY(s, l) - LINE / 2 + (s === 'b' ? HIGH - STRIP : 0), css = `top:${y}px;--l:${COLOURS[i]}`;
    return `<button type="button" class="mx-num" data-mx-num="${own}" aria-label="Line ${l} ${word(s)}" title="Line ${l} ${word(s)}: what it joins" style="${css}">${show(String(l), { x: 8, y: 8.4, size: 4.8, anchor: 'middle' })}</button>${more ? `<button type="button" class="mx-link" data-mx-link="${own}" aria-pressed="${on}" aria-label="Link line ${l} ${word(s)}" title="${on ? 'Part' : 'Join'} line ${l} ${on ? 'from' : 'to'} the next cabinet's" style="${css}">${show('LINK', { x: 11, y: 7.3, size: 4, anchor: 'middle', track: 0.3 })}</button>` : ''}`; }).join('');
  const name = (t, y, anchor) => PT.print(t, { x: 24.5, y, size: 5, track: 0.3, turn: -90, anchor });
  return `<div class="mx-side pt-plate" style="width:${SIDE}px;${PT.plate(plate, 90 + row)}"><svg class="pt-ink" aria-hidden="true">${name('SOUND', STRIP - 3, 'start')}${name('CONTROL', HIGH - STRIP + 3, 'end')}</svg>${side('a')}${side('b')}${PT.screw(SIDE / 2, STRIP + 15, row)}${PT.screw(SIDE / 2, HIGH - STRIP - 15, row + 1)}</div>`;
}
const nameAt = () => { const at = new Map(); for (const m of P.rack().modules) for (const j of m.jacks) at.set(`${j.dir}|${j.node}|${j.port}`, m.name + ' ' + j.name); return at; };
const lineAt = own => X().lines(P.g()).find(l => l.at.includes(own));
/** what a line joins, in words */
function tell(own) {
  const [, side, line] = own.split('|'), l = lineAt(own), at = nameAt(), names = list => [...new Set(list.map(s => at.get(`${s.dir}|${s.n.id}|${s.port}`) || s.n.id))].join(', '), who = `Line ${line} ${word(side)}: `;
  if (!l) return who + 'free'; if (!l.outs.length) return who + names(l.ins) + ' wait for an output'; if (!l.ins.length) return who + names(l.outs) + ' goes nowhere yet'; return who + names(l.outs) + ' into ' + names(l.ins);
}
/** the lines of every cabinet, printed on its plates under the slots: a faint one all the way, a full one from the first slider on it to the last */
function lines() {
  const el = P && P.el(), g = P && P.g(); if (!el || !g || !g.matrix) return; const all = X().lines(g);
  el.querySelectorAll('.rk-rail').forEach(rail => {
    const row = rail.dataset.rkRow, w = rail.offsetWidth, at = { a: [], b: [] };
    rail.querySelectorAll('.mx-mod').forEach(m => { const x = m.offsetLeft; m.querySelectorAll('.mx-slot').forEach(s => at[s.dataset.mx[0]].push([Number(s.dataset.mxLine), x + Number(s.dataset.x)])); });
    for (const side of ['a', 'b']) {
      const svg = rail.querySelector('.mx-lines.is-' + side); if (!svg) continue; svg.setAttribute('width', w); svg.setAttribute('height', STRIP);
      svg.innerHTML = '<path class="mx-land"/>' + Array.from({ length: N }, (_, i) => {
        const l = i + 1, own = `${row}|${side}|${l}`, e = all.find(q => q.at.includes(own)), xs = at[side].filter(s => s[0] === l).map(s => s[1]), y = PT.lineY(side, l), live = !!e && e.outs.length && e.ins.length;
        if (e && e.at.length > 1) xs.push(SIDE - 2);
        return `<g data-mx-row="${own}" style="--l:${COLOURS[i]}" class="${live ? 'is-live' : e ? 'is-open' : ''}"><path class="mx-rail" d="M0,${y}H${w}"/>${xs.length > 1 ? `<path class="mx-join" d="M${Math.min(...xs)},${y}H${Math.max(...xs)}"/>` : ''}</g>`;
      }).join('');
    }
  });
}
/** one line stands out, and all it is linked to; '' none */
function light(own) {
  const el = P && P.el(); if (!el) return; const box = el.querySelector('.rk-case'), l = own && lineAt(own), at = l ? l.at : own ? [own] : [];
  if (box) box.classList.toggle('mx-lit', !!l); if (!box) return;
  box.querySelectorAll('[data-mx-row]').forEach(n => n.classList.toggle('is-lit', at.includes(n.dataset.mxRow)));
  box.querySelectorAll('.mx-slot').forEach(n => n.classList.toggle('is-lit', at.includes(`${n.closest('.rk-rail').dataset.rkRow}|${n.dataset.mx[0]}|${n.dataset.mxLine}`)));
}
const ownOf = (slot, line) => `${slot.closest('.rk-rail').dataset.rkRow}|${slot.dataset.mx[0]}|${line}`;
function put(slot, line) {
  const [side, dir, id, port] = slot.dataset.mx.split('|'), name = slot.dataset.mxName, own = ownOf(slot, line); if (Number(slot.dataset.mxLine) === line) { show(slot, line); return; }
  const ok = P.edit(name + (line ? ' TO LINE ' + line : ' OFF'), 'rack.slider', { id, dir, port: Number(port), side: word(side), line });
  if (!ok) { const now = P.el().querySelector(`[data-mx="${CSS.escape(slot.dataset.mx)}"]`); if (now) show(now, Number(now.dataset.mxLine)); return; }
  P.say(line ? tell(own) : msg('rack-matrix-is-off',{name})); if (line) light(own);
}
const show = (slot, line) => { const m = slot.closest('.mx-mod'); if (m) m._was = null; PT.stand(slot, line); }; // (moved by hand: it no longer shows what its module was made from)
/** the line under the hand: anywhere along the slot, the nearest */
function under(slot, ev) { const r = slot.getBoundingClientRect(); return PT.lineAt(slot.dataset.mx[0], (ev.clientY - r.top) * STRIP / r.height); }
/** the line a slider in the hand will be left at: a band the whole length of its cabinet */
function land(slot, line) {
  const side = slot.dataset.mx[0]; P.el().querySelectorAll('.mx-land[d]').forEach(p => p.removeAttribute('d')); if (!line) return;
  const p = slot.closest('.rk-rail').querySelector(`.mx-lines.is-${side} .mx-land`); p.setAttribute('d', `M0,${PT.lineY(side, line)}H${p.ownerSVGElement.getAttribute('width')}`); p.style.setProperty('--l', COLOURS[line - 1]);
}
function drag(ev, slot) {
  const was = Number(slot.dataset.mxLine), from = { x: ev.clientX, y: ev.clientY }, first = under(slot, ev), touch = ev.pointerType === 'touch'; let line = first, moved = false;
  slot.focus({ preventScroll: true }); slot.classList.add('is-held');
  const tag = document.createElement('div'); tag.className = 'mx-tag'; document.body.appendChild(tag);
  // (above a finger, which covers what is under it)
  const tip = e => { tag.style.setProperty('--l', line ? COLOURS[line - 1] : '#4b5159'); tag.innerHTML = '<b></b><span></span>'; tag.firstChild.textContent = line || msg('rack-matrix-off-caps'); tag.lastChild.textContent = line ? tell(ownOf(slot, line)) : msg('rack-matrix-off',{name:slot.dataset.mxName}); tag.style.left = clamp(touch ? e.clientX - tag.offsetWidth / 2 : e.clientX + 16, 8, root.innerWidth - tag.offsetWidth - 8) + 'px'; tag.style.top = clamp(e.clientY - (touch ? 64 + tag.offsetHeight : 44), 8, root.innerHeight - tag.offsetHeight - 8) + 'px'; };
  const at = e => { show(slot, line); light(line ? ownOf(slot, line) : ''); land(slot, line); tip(e); };
  const move = e => { if (e.pointerId !== ev.pointerId || (!moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4)) return; moved = true; line = under(slot, e); at(e); };
  const stop = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel); slot.classList.remove('is-held'); land(slot, 0); tag.remove(); };
  const up = e => { if (e.pointerId !== ev.pointerId) return; stop(); put(slot, moved ? line : first === was ? 0 : first); };
  const cancel = e => { if (e.pointerId !== ev.pointerId) return; stop(); show(slot, was); light(was ? ownOf(slot, was) : ''); }; // (a finger that went on to scroll the cabinet)
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel);
  if (first === was) { land(slot, line); tip(ev); } else at(ev);
}
function key(ev, slot) {
  const line = Number(slot.dataset.mxLine), above = slot.dataset.mx[0] === 'a', k = ev.key; let to = -1;
  if (/^[0-9]$/.test(k)) to = k === '0' ? 10 : Number(k);
  else if (k === 'Delete' || k === 'Backspace') to = 0;
  else if (k === 'ArrowDown') to = above ? (line === 0 ? 0 : line === N ? 0 : line + 1) : Math.min(N, line + 1);
  else if (k === 'ArrowUp') to = above ? (line === 0 ? N : Math.max(1, line - 1)) : Math.max(0, line - 1);
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { const all = [...slot.closest('.rk-rail').querySelectorAll('.mx-slot.is-' + slot.dataset.mx[0])], n = all[all.indexOf(slot) + (k === 'ArrowLeft' ? -1 : 1)]; if (n) { n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  else return; ev.preventDefault(); ev.stopPropagation(); if (to >= 0) put(slot, to);
}
/** the page's hands on its matrix, once for each place it is drawn in */
function bind(el, page) {
  P = page; if (el._mxBound) return; el._mxBound = true;
  el.addEventListener('pointerdown', ev => { const s = ev.button === 0 && ev.target.closest && ev.target.closest('.mx-slot'); if (!s) return; ev.stopPropagation(); if (ev.pointerType === 'mouse') ev.preventDefault(); drag(ev, s); });
  el.addEventListener('keydown', ev => { const s = ev.target.closest && ev.target.closest('.mx-slot'); if (s) key(ev, s); });
  el.addEventListener('click', ev => {
    const n = ev.target.closest('[data-mx-num]'), k = ev.target.closest('[data-mx-link]');
    if (n) { const own = n.dataset.mxNum; P.say(tell(own)); light(own); }
    else if (k) { const [row, side, line] = k.dataset.mxLink.split('|'), on = k.getAttribute('aria-pressed') !== 'true'; if (P.edit((on ? 'LINK' : 'PART') + ' LINE ' + line, 'rack.link', { row: Number(row), side: word(side), line: Number(line), on })) P.say(tell(k.dataset.mxLink)); }
  });
  const over = ev => { const s = ev.target.closest && ev.target.closest('.mx-slot'); if (!P.el() || P.el().querySelector('.is-held')) return; const line = s ? Number(s.dataset.mxLine) : 0; light(line ? ownOf(s, line) : ''); if (line) P.say(tell(ownOf(s, line))); };
  el.addEventListener('mouseover', over); el.addEventListener('focusin', over);
}
root.S88MatrixPage = { metal, ends, lines, bind };
})(typeof window !== 'undefined' ? window : globalThis);
