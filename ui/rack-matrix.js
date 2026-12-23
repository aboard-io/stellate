// STELLATE 88: THE MATRIX SWITCHES as a rack's page draws them (ui/rack-studio.js; what they join is ui/os/core/rack-matrix.js).
// Above and below each cabinet's modules run ten lines, and every jack is a slider that stands at one or is off. A line's
// colour is its number's; it is drawn bold between the jacks it joins, an output a filled cap and an input an open one.
// Drag a slider, click the line it should stand at, or with the keyboard: 1 to 9 and 0 pick a line, the arrows move, Delete is off.
(function (root) {
'use strict';
const X = () => root.S88RackMatrix, COL = 19, LINE = 14, OFF = 15, NAME = 58, N = 10, HEAD = 58;
const COLOURS = ['#d3281f', '#c85a00', '#8f6b00', '#2f7d14', '#007a5e', '#0070a8', '#2b4fd8', '#7a2fd0', '#c01c80', '#14171b']; // (each read on a light panel)
/** the cabinet's metal, for its lines */
const metal = l => ` style="--mx:${l.plate};--mx-hi:${l.head};--mx-lo:${l.rail};--mx-ink:${l.ink}"`;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), HIGH = N * LINE + OFF + NAME;
const word = s => (s === 'a' ? 'above' : 'below');
let P = null; // the page: { g(), rack(), rows(), el(), edit, say }

const jacksOn = (g, m, side) => m.jacks.filter(j => X().sidesOf(g, j.dir, j.node, j.port).includes(side));
/** the least a module of these many sliders takes */
const width = (g, m) => 4 + COL * Math.max(jacksOn(g, m, 'a').length, jacksOn(g, m, 'b').length);
const keyOf = (side, j) => `${side}|${j.dir}|${j.node}|${j.port}`;
/** how far down its slot a slider stands: above the modules line 1 is at the top and off by the name; below, off is by the name */
const topOf = (side, line) => (side === 'a' ? (line ? (line - 1) * LINE : N * LINE) : (line ? OFF + (line - 1) * LINE : 0));
function strip(g, m, side, w) {
  const set = g.matrix.set || {}, list = jacksOn(g, m, side), pad = Math.max(2, Math.floor((w - list.length * COL) / 2));
  return `<div class="mx-strip is-${side}" style="width:${w}px;height:${HIGH}px;padding-left:${pad}px">${list.map(j => {
    const k = keyOf(side, j), line = set[k] || 0, name = m.name + ' ' + j.name;
    return `<div class="mx-slot is-${j.dir}${line ? ' is-on' : ''}" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${line}" aria-valuetext="${line ? 'line ' + line : 'off'}" aria-label="${esc(name)} ${j.dir === 'out' ? 'output' : 'input'}, ${word(side)}" data-mx="${esc(k)}" data-mx-line="${line}" data-mx-name="${esc(name)}" style="width:${COL}px"><i style="top:${topOf(side, line)}px;${line ? `--l:${COLOURS[line - 1]}` : ''}">${line || ''}</i><b>${esc(j.name)}</b></div>`;
  }).join('')}</div>`;
}
/** a cabinet's left end: its lines' numbers, and what links each to the cabinet under it */
function ends(g, row, more) {
  const links = g.matrix.links || [];
  const side = s => `<div class="mx-ends is-${s}" style="height:${HIGH}px">${Array.from({ length: N }, (_, i) => { const l = i + 1, on = links.includes(`${row}|${s}|${l}`); return `<div style="top:${topOf(s, l)}px"><button type="button" class="mx-num" data-mx-num="${row}|${s}|${l}" title="Line ${l} ${word(s)}: what it joins" style="--l:${COLOURS[i]}">${l}</button>${more ? `<button type="button" class="mx-link" data-mx-link="${row}|${s}|${l}" aria-pressed="${on}" title="${on ? 'Part' : 'Join'} line ${l} ${on ? 'from' : 'to'} the next cabinet's" style="--l:${COLOURS[i]}">Link</button>` : ''}</div>`; }).join('')}</div>`;
  return `<div class="mx-side" style="width:${HEAD}px">${side('a')}<div class="mx-gap"></div>${side('b')}</div>`;
}
const nameAt = () => { const at = new Map(); for (const m of P.rack().modules) for (const j of m.jacks) at.set(`${j.dir}|${j.node}|${j.port}`, m.name + ' ' + j.name); return at; };
const lineAt = own => X().lines(P.g()).find(l => l.at.includes(own));
/** what a line joins, in words */
function tell(own) {
  const [, side, line] = own.split('|'), l = lineAt(own), at = nameAt(), names = list => [...new Set(list.map(s => at.get(`${s.dir}|${s.n.id}|${s.port}`) || s.n.id))].join(', '), who = `Line ${line} ${word(side)}: `;
  if (!l) return who + 'free'; if (!l.outs.length) return who + names(l.ins) + ' wait for an output'; if (!l.ins.length) return who + names(l.outs) + ' goes nowhere yet'; return who + names(l.outs) + ' into ' + names(l.ins);
}
/** the lines of every cabinet, drawn over its sliders' slots */
function lines() {
  const el = P && P.el(), g = P && P.g(); if (!el || !g || !g.matrix) return; const all = X().lines(g);
  el.querySelectorAll('.rk-rail').forEach(rail => {
    const row = rail.dataset.rkRow, w = rail.scrollWidth;
    for (const side of ['a', 'b']) {
      const svg = rail.querySelector('.mx-lines.is-' + side), slots = [...rail.querySelectorAll('.mx-strip.is-' + side + ' .mx-slot')]; if (!svg) continue;
      const x = s => { let n = s, v = 0; while (n && n !== rail) { v += n.offsetLeft; n = n.offsetParent; } return v + COL / 2; };
      svg.setAttribute('width', w); svg.setAttribute('height', HIGH); svg.style.top = (side === 'a' ? 0 : rail.querySelector('.mx-strip.is-b').offsetTop) + 'px';
      svg.innerHTML = Array.from({ length: N }, (_, i) => {
        const l = i + 1, own = `${row}|${side}|${l}`, e = all.find(q => q.at.includes(own)), xs = slots.filter(s => Number(s.dataset.mxLine) === l).map(x), y = topOf(side, l) + LINE / 2, live = !!e && e.outs.length && e.ins.length;
        if (e && e.at.length > 1) xs.push(rail.querySelector('.mx-side').offsetWidth - 2);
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
  const ok = P.edit(name + (line ? ' TO LINE ' + line : ' OFF'), g => X().slider(g, { id, dir, port: Number(port), side: word(side), line }), '');
  if (!ok) { const now = P.el().querySelector(`[data-mx="${CSS.escape(slot.dataset.mx)}"]`); if (now) show(now, Number(now.dataset.mxLine)); return; }
  P.say(line ? tell(own) : name + ' is off'); if (line) light(own);
}
function show(slot, line) { const i = slot.querySelector('i'); i.style.top = topOf(slot.dataset.mx[0], line) + 'px'; i.textContent = line || ''; if (line) i.style.setProperty('--l', COLOURS[line - 1]); else i.style.removeProperty('--l'); slot.classList.toggle('is-on', !!line); }
function under(slot, ev) {
  const r = slot.getBoundingClientRect(), y = (ev.clientY - r.top) * HIGH / r.height, above = slot.dataset.mx[0] === 'a', top = above ? y : y - NAME;
  const line = Math.floor(above ? top / LINE : (top - OFF) / LINE) + 1; return above ? (line > N ? 0 : clamp(line, 1, N)) : clamp(line, 0, N);
}
function drag(ev, slot) {
  const was = Number(slot.dataset.mxLine), from = { x: ev.clientX, y: ev.clientY }, first = under(slot, ev); let line = first, moved = false;
  slot.focus({ preventScroll: true }); slot.classList.add('is-held');
  const tag = document.createElement('div'); tag.className = 'mx-tag'; document.body.appendChild(tag);
  const tip = e => { tag.textContent = line ? tell(ownOf(slot, line)) : slot.dataset.mxName + ' off'; tag.style.left = clamp(e.clientX + 16, 8, root.innerWidth - tag.offsetWidth - 8) + 'px'; tag.style.top = clamp(e.clientY - 44, 8, root.innerHeight - 40) + 'px'; };
  const move = e => { if (!moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return; moved = true; const next = under(slot, e); if (next !== line || moved) { line = next; show(slot, line); light(line ? ownOf(slot, line) : ''); tip(e); } };
  const stop = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel); slot.classList.remove('is-held'); tag.remove(); };
  const up = () => { stop(); put(slot, moved ? line : first === was ? 0 : first); };
  const cancel = () => { stop(); show(slot, was); }; // (a finger that went on to scroll the cabinet)
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel);
}
function key(ev, slot) {
  const line = Number(slot.dataset.mxLine), above = slot.dataset.mx[0] === 'a', k = ev.key; let to = -1;
  if (/^[0-9]$/.test(k)) to = k === '0' ? 10 : Number(k);
  else if (k === 'Delete' || k === 'Backspace') to = 0;
  else if (k === 'ArrowDown') to = above ? (line === 0 ? 0 : line === N ? 0 : line + 1) : Math.min(N, line + 1);
  else if (k === 'ArrowUp') to = above ? (line === 0 ? N : Math.max(1, line - 1)) : Math.max(0, line - 1);
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { const all = [...slot.closest('.rk-rail').querySelectorAll('.mx-strip.is-' + slot.dataset.mx[0] + ' .mx-slot')], n = all[all.indexOf(slot) + (k === 'ArrowLeft' ? -1 : 1)]; if (n) { n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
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
    else if (k) { const [row, side, line] = k.dataset.mxLink.split('|'), on = k.getAttribute('aria-pressed') !== 'true'; if (P.edit((on ? 'LINK' : 'PART') + ' LINE ' + line, g => X().link(g, { row: Number(row), side: word(side), line: Number(line), on }), '')) P.say(tell(k.dataset.mxLink)); }
  });
  const over = ev => { const s = ev.target.closest && ev.target.closest('.mx-slot'); if (!P.el() || P.el().querySelector('.is-held')) return; const line = s ? Number(s.dataset.mxLine) : 0; light(line ? ownOf(s, line) : ''); if (line) P.say(tell(ownOf(s, line))); };
  el.addEventListener('mouseover', over); el.addEventListener('focusin', over);
}
root.S88MatrixPage = { metal, width, strip, ends, lines, bind, HIGH };
})(typeof window !== 'undefined' ? window : globalThis);
