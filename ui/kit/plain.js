// THE PLAIN CONTROLS: a knob, a fader, a slider, a choice of a few, a menu and an icon, for the DAW page (ui/daw.js). Each
// makes one element and calls back; none knows about the song. A value's callback is (value, dragId): the same dragId for
// one whole gesture, so the page can make it one step of undo. Defines window.S88Plain. Its look is plain.css.
(function (root) {
'use strict';
const msg = root.S88L10n ? root.S88L10n.t : (/** @type {string} */ id) => (id[8] || '').toUpperCase() + id.slice(9); // (a page with no catalog of words has the English ones, which are in the ids)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @param {unknown} e @returns {e is HTMLElement} */
const isHtml = e => typeof HTMLElement !== 'undefined' ? e instanceof HTMLElement : !!e && typeof e === 'object' && 'focus' in e;
/** @param {unknown} e @returns {e is Element} */
const isElem = e => typeof Element !== 'undefined' ? e instanceof Element : !!e && typeof e === 'object' && 'closest' in e;
/** @param {{ remove?: () => void, parentNode?: { removeChild?: (n: unknown) => void } | null } | null | undefined} e */
const dropEl = e => { if (!e) return; if (typeof e.remove === 'function') e.remove(); else e.parentNode?.removeChild?.(e); };
let drags = 0;

// Addresses are zero based. The second bank repeats the hues on square
// marks, the next two on clipped marks. A dash travels with each curve.
const dashes=['none','7 3','2 3','8 3 2 3','12 3','4 3 1 3','1 3','10 3 1 3 1 3'];
const styles=Array.from({length:32},(_,i)=>{
  const color='var(--fx-part-'+(i%8+1)+')', form=Math.floor(i/8);
  const dash=form ? (i%8+2)+' 2 1 '+(form+2) : dashes[i]??'none';
  return {color,form,dash,style:'--f:'+color+';--dash:'+dash};
});
/** @param {number} index */
function part(index) {
  const paint=styles[index%styles.length];
  if(!paint) throw new RangeError(msg('plain-invalid-position'));
  return paint;
}
/** @param {HTMLElement | SVGElement} el @param {number} index */
function tint(el,index) {
  const {color,form}=part(index);
  el.dataset.part=String(index+1);
  el.dataset.form=String(form);
  el.style.setProperty('--ink',color);
  el.style.setProperty('--c',color);
}

/** Layout beside CSS grid rows, using the same measures as plain.css. @param {CSSStyleDeclaration} style */
function grid(style) {
  const mod = parseFloat(style.getPropertyValue('--mod')) || 6;
  const unit = parseFloat(style.getPropertyValue('--unit')) || 6 * mod;
  const cell = unit + mod;
  return { mod, unit, cell, six: 6 * cell - mod };
}

/** an element: h('button', {class, onclick, ...}, children) */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, q] of Object.entries(v)) e.style.setProperty(p, String(q));
    else if (k === 'html') e.innerHTML = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c);
  return e;
}

/** BOX has LIST in it, in that order. What is in it already stays where it is: only what is new is put in, and what went is taken out */
function fill(box, list) {
  const kids = list.filter(Boolean), stay = new Set(kids);
  for (const e of [...(box.childNodes || [])]) if (!stay.has(e)) dropEl(e);
  let at = box.firstChild;
  for (const e of kids) if (e === at) at = at.nextSibling; else box.insertBefore(e, at);
}

const ICONS = {
  back: 'M6 5v14M19 5l-9 7 9 7z', undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2', redo: 'M15 7l5 5-5 5M20 12H10a5 5 0 0 0 0 10h2',
  export: 'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
  folder: 'M3 7a1.500 1.500 0 0 1 1.500-1.500h4.500l2 2.500h8.500a1.500 1.500 0 0 1 1.500 1.500v8.500a1.500 1.500 0 0 1-1.500 1.500h-15a1.500 1.500 0 0 1-1.500-1.500z',
  power: 'M12 3v9M7.200 6.600a7.500 7.500 0 1 0 9.600 0', left: 'M20 12H5M11 6l-6 6 6 6', right: 'M4 12h15M13 6l6 6-6 6', over: 'M12 20V5M6 11l6-6 6 6', under: 'M12 4v15M6 13l6 6 6-6',
  down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', loop: 'M4 12a6 6 0 0 1 6-6h9M16 3l3 3-3 3M20 12a6 6 0 0 1-6 6H5M8 21l-3-3 3-3',
  flip: 'M3 12h18M6 8l6-5 6 5zM6 16l6 5 6-5z', paper: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  play: 'M8 5l11 7-11 7z', link: 'M10 14a4.500 4.500 0 0 0 6.500.300l3-3a4.500 4.500 0 0 0-6.400-6.400l-1.200 1.200M14 10a4.500 4.500 0 0 0-6.500-.300l-3 3a4.500 4.500 0 0 0 6.400 6.400l1.200-1.200', copy: 'M9 9h11v11H9zM5 15V4h11',
  fwd: 'M9 6l6 6-6 6', back1: 'M15 6l-6 6 6 6', close: 'M6 6l12 12M18 6L6 18', more: 'M5 12h.01M12 12h.01M19 12h.01', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  curve: 'M3 17c5 0 5-10 10-10s4 6 8 6', rows: 'M4 6h16M4 12h16M4 18h9', side: 'M4 5h16v14H4zM9.500 5v14', dock: 'M4 5h16v14H4zM4 14h16', whole: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', metro: 'M9 4h6l4 16H5zM12 15l6-9',
  mixer: 'M6 4v16M12 4v16M18 4v16M4 9h4M10 15h4M16 7h4', zoomout: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5M8 11h6', zoomin: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5M8 11h6M11 8v6',
  erase: 'M7 20h13M5.5 14.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H6.5l-1-1a2 2 0 0 1 0-3.5zM10 10l5 5',
  drum: 'M3 9c0-2.500 4-4 9-4s9 1.500 9 4-4 4-9 4-9-1.500-9-4zM3 9v7c0 2.500 4 4 9 4s9-1.500 9-4V9', bass: 'M2 16C6-2 9 2 12 12s6 14 10-4', pad: 'M2 8c5-5 8 5 20-1M2 13c5-5 8 5 20-1M2 18c5-5 8 5 20-1',
  midi: 'M9.500 20.200a8.500 8.500 0 1 1 5 0v-2.200h-5zM7 12h.01M8.500 8.500h.01M12 7h.01M15.500 8.500h.01M17 12h.01', mute: 'M4 9h3.500l4.500-4v14l-4.500-4H4zM16 9.500l5 5M21 9.500l-5 5', volume: 'M4 9h3.500l4.500-4v14l-4.500-4H4zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
  voice: 'M12 3a3.500 3.500 0 0 0-3.500 3.500v5a3.500 3.500 0 0 0 7 0v-5A3.500 3.500 0 0 0 12 3zM5 11a7 7 0 0 0 14 0M12 18v3', lead: 'M2 18V6h7v12h7V6h6v12', keys: 'M3 5h18v14H3zM9 19v-7M15 19v-7', audio: 'M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4',
};
/** @param {string} name */
const icon = (name, size = 18, w = 2.2) => {
  /** @type {string | { lines: string, tint?: string, solid?: string }} */
  const d = Object.entries(ICONS).find(([x]) => x === name)?.[1] || ICONS.keys;
  /** @type {{ lines: string, tint?: string, solid?: string }} */
  const k = typeof d === 'string' ? { lines: d } : d;
  if (typeof d === 'string' && w === 2.2) w = size < 26 ? 1.25 : 0.9;
  return h('span', { 'aria-hidden': 'true', html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name === 'more' ? 4 : w}" stroke-linecap="round" stroke-linejoin="round">${k.tint ? `<path d="${k.tint}" fill="currentColor" stroke="none" opacity=".3"></path>` : ''}<path d="${k.lines}"></path>${k.solid ? `<path d="${k.solid}" fill="currentColor" stroke="none"></path>` : ''}</svg>` }); };

/** what the arrows, Home, End and a double click do, for anything with a value */
function valued(e, o, show) {
  const lo = o.min ?? 0, hi = o.max ?? 100, step = o.step || (hi - lo > 20 ? 1 : (hi - lo) / 100), snap = (/** @type {number} */ v, by = step) => clamp(+(Math.round(v / by) * by).toFixed(6), lo, hi);
  let v = clamp(o.value ?? lo, lo, hi);
  const text = () => o.format ? o.format(v) : root.S88L10n ? root.S88L10n.number(Math.round(v)) : String(Math.round(v));
  const paint = (/** @type {boolean} */ live) => { e.setAttribute('aria-valuenow', String(+v.toFixed(2))); e.setAttribute('aria-valuetext', text()); if (o.short) e.dataset.short = o.short(v); show(o.place ? o.place(v) : (v - lo) / (hi - lo || 1), text(), live); };
  // (a value between two steps stays as it is until it is turned. BY 0: the very number, as when a hand is back where it began)
  /** @param {number} n @param {string} id @param {boolean} [live] @param {number} [by] */
  const put = (n, id, live = false, by = step) => { if (n !== v && by !== 0) n = snap(n, by); if (n !== v) { v = n; paint(live); o.set(v, id); } };
  e.put = put; e.stands = () => v;
  e.sees = (/** @type {number} */ n, live = false) => { v = clamp(n, lo, hi); paint(live); }; // (turned by something else: a picture's handle)
  e.setAttribute('role', 'slider'); e.setAttribute('aria-label', o.label); e.setAttribute('aria-valuemin', lo); e.setAttribute('aria-valuemax', hi);
  e.tabIndex = o.disabled ? -1 : 0; if (o.disabled) e.setAttribute('aria-disabled', 'true'); if (o.id) e.dataset.k = o.id; if (o.song) e.dataset.song = o.song; // (song: where its number is in the song, when its id is not that)
  e.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const keyMoves = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };
    const d = Object.entries(keyMoves).find(([k]) => k === ev.key)?.[1], big = o.arrow || Math.max(step, (hi - lo) / 100);
    if (d && !o.disabled) { ev.preventDefault(); ev.stopPropagation(); put(v + d * (o.fine && (ev.shiftKey || ev.altKey) ? o.fine : big), 'key:' + o.id, false, o.fine); }
    else if (ev.key === 'Home' || ev.key === 'End') { ev.preventDefault(); put(ev.key === 'Home' ? lo : hi, 'key:' + o.id); }
  });
  /** puts it back where it is made to stand; null when it has no such place */
  e.back = o.def == null || o.disabled ? null : () => { put(o.def, 'def' + (++drags)); o.done && o.done(); };
  if (e.back && !o.open) e.addEventListener('dblclick', e.back);
  /** a drag: at(event, start) gives the value for where the pointer is @param {PointerEvent} ev */
  const begin = ev => {
    if (o.disabled || ev.button) return;
    ev.preventDefault(); ev.stopPropagation(); e.focus({ preventScroll: true }); try { e.setPointerCapture(ev.pointerId); } catch { /* (it is up already) */ }
    const id = 'drag' + (++drags), from = { x: ev.clientX, y: ev.clientY, v }, far = (/** @type {{ clientX: number, clientY: number }} */ q) => Math.hypot(q.clientX - from.x, q.clientY - from.y) > 4;
    let moved = false; const move = (/** @type {PointerEvent} */ q) => { moved = moved || far(q); if (o.open && !moved) return; const n = o.at(q, from, lo, hi); put(n, id, true, n === from.v ? 0 : o.fine && q.shiftKey ? o.fine : step); };
    const up = () => { root.S88Plain.dragging = false; paint(false); if (moved || v !== from.v || !o.pressed?.(from) || o.grab) o.done && o.done(); };
    // (a second finger takes it back, and so does the browser: ui/kit/hold.js. What it stands for is told its old value again: not all of
    // it is in the song, and to the song, which has it back already, that is no change and no step)
    const cancel = () => { moved = true; put(from.v, id, true, 0); up(); };
    if (root.S88Hold) { if (!root.S88Hold.start(ev, { move, end: up, cancel })) return; }
    else {
      const off = (/** @type {PointerEvent} */ q) => { for (const [k, f] of heard) e.removeEventListener(k, f); if (q.type === 'pointercancel') cancel(); else up(); };
      /** @type {[string, (q: PointerEvent) => void][]} */
      const heard = [['pointermove', move], ['pointerup', off], ['pointercancel', off]]; for (const [k, f] of heard) e.addEventListener(k, f);
    }
    if (o.grab) from.v = v = o.grab(id);
    root.S88Plain.dragging = true; paint(true);
    if (o.jump) put(o.at(ev, from, lo, hi), id, true);
  };
  // (a finger that scrolls the page over a control does not turn it: ui/kit/hold.js)
  const tap = (/** @type {PointerEvent} */ ev) => { if (o.disabled || o.pressed?.({ x: ev.clientX, y: ev.clientY })) return; e.focus({ preventScroll: true }); if (o.jump) { put(o.at(ev, { x: ev.clientX, y: ev.clientY, v }, lo, hi), 'tap' + (++drags)); o.done && o.done(); } };
  if (root.S88Hold?.over) root.S88Hold.over(e, begin, tap); else e.addEventListener('pointerdown', begin);
  paint(false);
  return e;
}

/** THE ONE CONTROL FOR A NUMBER: a bar that is its own name, value and place to drag. Everything that has a value uses it, lying in a
 *  pile or standing (the same bar on its side, words and all). What it can be told:
 *    id, song            its name, and where in the song its number is
 *    label, about        what it is called; a line on what it does
 *    value, def          where it stands, and where a double click puts it (a notch marks the place)
 *    min, max, step      how far it goes, and by how much
 *    arrow, fine         how much an arrow moves it, when that is no hundredth of the way; and with Shift or Alt, which a drag with Shift
 *                        goes by too, and a number typed to a tenth of
 *    curve               {to(share), from(value)}: where a value stands along the bar, when that is not even: hertz, seconds, decibels
 *    mid                 it fills from the middle, or from this value: pan, gain, tuning
 *    format, parse       the value in words, and words as a value (what is typed)
 *    marks               [value, ...] or [[value, name], ...]: places it catches on as it is dragged
 *    ofSong              its number as the song has it, as a value of this bar, where the two are not the same: a level, a time
 *    meter               it has a level to show behind it: set --m, 0 to 1
 *    open()              what it stands for has a place of its own: a press that turns nothing, or Enter, goes there
 *    up, thin, bare      standing; low, for a row in a list; with no words, where the page says them beside it
 *    icon, color         a small picture (an element), and the colour of its kind
 *    set(v, gesture), done()
 *  Drag it; hold Shift for a fifth of the speed; the arrows, Page Up and Down, Home and End; a number typed on it, or Enter, or a press
 *  on its number, to type one; a double click puts it back, or where it has no such
 *  place asks for a number. e.sees(v) shows a value that something else has set; e.typed() asks for one */
/** A NUMBER THAT IS DRAGGED OR PRESSED, where there is no room for a bar: the tempo at the top. A drag up or to the right is more, with Shift
 *  finely; a press opens what it has. o: min, max, step, value(gesture) as the hand comes down, set(v, gesture), open(event), done(), and what else the button is told */
function number({ min, max, step = 1, px = 2, value, set, open, done, ...more }, ...inside) {
  let dragged = false;
  const e = h('button', { type: 'button', ...more, onclick: ev => { if (dragged && ev.detail !== 0) { dragged = false; ev.preventDefault(); return; } open(ev); } }, ...inside);
  e.addEventListener('pointerdown', ev => {
    if (ev.button) return;
    dragged = false;
    const id = 'drag' + (++drags);
    let first, offset = 0, last = 0;
    const over = () => { e.classList.remove('turning'); root.S88Plain.dragging = false; done?.(); };
    if (!root.S88Hold.start(ev, { waits: true, end: over, cancel: () => { if (dragged) set(first, id); over(); },
      move: q => {
        const by = ev.clientY - q.clientY + q.clientX - ev.clientX;
        if (!dragged && Math.abs(by) < 4) return;
        if (!dragged) { dragged = root.S88Plain.dragging = true; e.classList.add('turning'); }
        // Long horizontal drags can cross the whole range. Shift affects only the next movement.
        const distance = by + Math.sign(by) * Math.max(0, Math.abs(by) - 120) ** 2 / 60;
        const to = q.shiftKey ? step / 10 : step;
        offset += (distance - last) * to / px; last = distance;
        set(Math.abs(offset) < 1e-9 ? first : clamp(+(Math.round((first + offset) / to) * to).toFixed(6), min, max), id);
      } })) return;
    first = value(id);
  });
  return e;
}
/** WORDS IN WHICH AN LFO IS NAMED, as the page shows them: a small wave and its number stand for "LFO 1". The name is still there for a
 *  screen reader and a search. Text that names none comes back as it is */
const LFO_WAVE = 'M1 6C3 1 5 1 7 6S11 11 13 6S17 1 19 6';
let lfoName, lfoProbe;
function lfos(text) {
  const L = root.S88L10n;
  if (typeof text !== 'string' || !L || !/\p{Nd}/u.test(text)) return text;
  // The catalog can arrive after the language changes. A source may have a literal 1,
  // while the numbered wave uses Fluent's localized, directionally isolated number.
  const probe = L.t('moving-wave', { index: 7 }) + '\n' + L.t('moving-src-wave-1');
  if (probe !== lfoProbe) {
    lfoProbe = probe;
    const safe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const forms = probe.split('\n').flatMap(word => {
      const [a, b] = word.split(/\u2068?\p{Nd}+\u2069?/u);
      return b != null && (a.trim() || b.trim()) ? [safe(a) + '(?:\\u2068\\p{Nd}+\\u2069|\\p{Nd}+)' + safe(b)] : [];
    });
    lfoName = forms.length ? new RegExp(`(^|[^\\p{L}\\p{Nd}])(${[...new Set(forms)].join('|')})(?!\\p{Nd})`, 'gu') : /$^/g;
  }
  const out = []; let from = 0;
  for (const m of text.matchAll(lfoName)) {
    const at = m.index + m[1].length, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 20 12'); svg.setAttribute('aria-hidden', 'true'); line.setAttribute('d', LFO_WAVE); svg.append(line);
    const [before, number, after] = m[2].split(/(\u2068?\p{Nd}+\u2069?)/u);
    out.push(text.slice(from, at), h('span', { class: 'lfo-n' }, svg, before && h('i', null, before), number, after && h('i', null, after)));
    from = at + m[2].length;
  }
  return from ? [...out, text.slice(from)].filter(x => x !== '') : text;
}
function range(o) {
  const lo = o.min ?? 0, hi = o.max ?? 100, C = o.curve, span = hi - lo || 1; let up = !!o.up;
  const place = C ? v => clamp(C.from(v), 0, 1) : v => clamp((v - lo) / span, 0, 1), value = C ? C.to : f => lo + f * span;
  const mid = o.mid === true ? 0.5 : typeof o.mid === 'number' ? place(o.mid) : 0, rest = o.def == null ? null : place(o.def);
  const marks = (o.marks || []).map(m => Array.isArray(m) ? m : [m, '']), at = (f, more) => ({ style: { '--r': f.toFixed(4) }, ...more });
  const e = h('div', { class: ['rg', o.thin && 'thin', o.bare && 'bare', o.disabled && 'off'].filter(Boolean).join(' '), title: o.about || o.label },
    h('span', { class: 'rg-way' }, o.meter && h('em'), h('i'),
      marks.map(m => h('q', at(place(m[0]), { title: m[1] || null }))), rest != null && rest > 0.01 && rest < 0.99 && h('q', at(rest, { class: 'def', title: root.S88L10n ? root.S88L10n.t('control-usual') : null })), h('u')),
    o.icon && h('span', { class: 'rg-pic' }, o.icon), h('b', null, lfos(o.label)), h('output'));
  if (o.color) e.style.setProperty('--c', o.color);
  e.style.setProperty('--mid', mid);
  /** stood up, or laid down again: what lays a set out may think better of it (ui/daw-grid.js) */
  e.stand = yes => { up = yes; e.classList.toggle('up', yes); e.setAttribute('aria-orientation', yes ? 'vertical' : 'horizontal'); return e; }; e.stand(up);
  const out = e.lastChild, long = () => { const r = e.getBoundingClientRect(); return Math.max(60, up ? r.height : r.width); };
  const along = (ev, from) => clamp(place(from.v) + (up ? from.y - ev.clientY : ev.clientX - from.x) / long() * (ev.shiftKey ? 0.2 : 1), 0, 1);
  const caught = (f, ev) => { if (!ev.shiftKey) for (const m of marks) if (Math.abs(place(m[0]) - f) < 5 / long()) return m[0]; return value(f); };
  // (a press on the number that turns nothing asks for one: a finger has no Enter to press)
  const pressed = ({ x, y }) => { if (o.open) { o.open(); return true; } const r = out.getBoundingClientRect(), room = 8; if (!r.width || x < r.left - room || x > r.right + room || y < r.top - room || y > r.bottom + room) return false; e.typed(); return true; };
  valued(e, { ...o, place, pressed, at: (ev, from) => { const f = along(ev, from); return f === place(from.v) ? from.v : caught(f, ev); } }, (f, text, live) => { e.share = f; e.classList.toggle('home', rest != null && Math.abs(f - rest) < 0.025); e.shown?.(live); e.style.setProperty('--n', f.toFixed(4)); out.textContent = text; e.dataset.now = text; e.classList.toggle('turning', !!live); });
  /** where a number of the song stands along it (ui/mod-live.js) */
  e.shareOf = v => place(clamp(o.ofSong ? o.ofSong(v) : v, lo, hi));
  /** a share of its length, as a hand on a picture of it gives it (strip, below). from: the number it had when the hand began, which it has again there */
  e.turn = (f, id, live = true, from = null) => { f = clamp(f, 0, 1); if (from != null && f === place(from)) e.put(from, id, live, 0); else e.put(value(f), id, live); }; e.settle = () => o.done && o.done(); e.says = () => o.label + ' ' + out.textContent;
  e.typed = first => {
    if (o.disabled || e.querySelector('input')) return;
    const box = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': o.label, value: first ?? out.textContent }), was = first == null ? box.value : null; let over = false;
    const end = keep => { if (over) return; over = true; const n = !keep || box.value === was ? NaN : o.parse ? o.parse(box.value) : root.S88Typed.read(o, box.value, e.dataset.now || ''); root.S88Plain.typing = null; box.dispatchEvent(new Event('typed')); box.remove(); if (Number.isFinite(n)) { e.put(n, 'type' + (++drags), false, o.fine && o.fine / 10); o.done && o.done(); } };
    for (const k of ['pointerdown', 'dblclick']) box.addEventListener(k, ev => ev.stopPropagation());
    box.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); end(ev.key === 'Enter'); e.focus({ preventScroll: true }); } });
    box.addEventListener('blur', () => end(true)); e.append(box); root.S88Plain.typing = box; box.focus(); if (first == null) box.select(); else box.setSelectionRange(first.length, first.length);
  };
  if (!e.back && !o.disabled && !o.open) e.addEventListener('dblclick', () => e.typed());
  e.addEventListener('keydown', ev => { if (ev.target !== e || ev.metaKey || ev.ctrlKey || ev.altKey) return; const digit = /^[0-9.,-]$/.test(ev.key); if (digit || ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); if (o.open && !digit) o.open(); else e.typed(digit ? ev.key : null); } });
  return e;
}
// A full-size carrier lets the browser translate a point in plot units.
// Its open ring is a second pointer target, never a second tab stop.
/** @param {HTMLElement} way @param {HTMLElement} dot @param {(ev:PointerEvent,ring:boolean)=>void} take */
function pin(way,dot,take,color='') {
  const carrier=h('span',{class:'rg-pin'},dot);
  const ring=h('span',{class:'rg-ring',hidden:true,'aria-hidden':'true'});
  if(color) ring.style.setProperty('--c',color);
  ring.addEventListener('pointerdown',(/** @type {PointerEvent} */ ev)=>take(ev,true));
  way.append(ring,carrier);
  // When two touch targets overlap, a press on the ring still takes it.
  dot.addEventListener('pointerdown',ev=>{
    if(ring.hidden) return;
    /** @param {HTMLElement} node */
    const distance=node=>{
      const r=node.getBoundingClientRect();
      return Math.hypot(ev.clientX-r.left-r.width/2,ev.clientY-r.top-r.height/2);
    };
    if(distance(ring)<distance(dot)) {ev.stopImmediatePropagation(); take(ev,true);}
  },true);
  return {
    at(x=0,y=0) { carrier.style.transform='translate('+x*100+'%,'+(-y*100)+'%)'; },
    home(x=0,y=0) {
      ring.hidden=false;
      ring.style.left=x*100+'%'; ring.style.bottom=y*100+'%';
    },
    clear(){ring.hidden=true;},
    remove(){carrier.remove();ring.remove();}
  };
}
/** @param {SVGElement} svg */
function reachLine(svg,color='') {
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  if(color) path.style.setProperty('--c',color);
  path.setAttribute('class','rg-reach'); svg.append(path);
  /** @param {number[][]} [points] */
  return (points=[])=>path.setAttribute('d',points.map(([x=0,y=0],i)=>(i%2?'L':'M')+x*100+' '+(100-y*100)).join(''));
}
/** A SHAPE ONE LINE HIGH, made of the settings it stands for: an envelope, an EQ, a filter. It is drawn in the line, and its corners are
 *  taken hold of there. The settings stay in it unseen, so what moves them moves it; a press on its name lays them out under it.
 *    label, color, open, flip()   its name; whether its settings are laid out, and the press that does it
 *    parts        {key: range}
 *    path         ({key: share}) => [[x, y], ...], 0 to 1 from the bottom left
 *    lines        [[x, name], ...]: lines to read it by
 *    fill         the height it is filled from (0, or .5 for a gain)
 *    handles      [{label, at: shares => [x, y], x: [key, how much of the width it moves over], y: key}] */
function strip(o) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), area = document.createElementNS(NS, 'path'), line = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); area.setAttribute('class', 'a'); line.setAttribute('class', 'l');
  /** @typedef {{color:string,dash:string,points:(f:Record<string,number>)=>number[][]}} StripTrace */
  const traces=(o.traces||[]).map((/** @type {StripTrace} */ q)=>{
    const path=document.createElementNS(NS,'path');
    path.setAttribute('class','rg-band');
    path.style.setProperty('--c',q.color);
    path.setAttribute('stroke-dasharray',q.dash);
    const shade=document.createElementNS(NS,'path');
    shade.setAttribute('class','rg-shade');
    shade.style.setProperty('--c',q.color);
    svg.append(shade,path);
    return {path,shade,points:q.points};
  });
  svg.append(area, line);
  const way = h('span', { class: 'rg-shape' }), say = h('output'), kids = Object.values(o.parts);
  const e = h('div', { class: 'rg-strip', role: 'group', 'aria-label': o.label }, h('button', { type: 'button', class: 'rg-name', 'aria-expanded': String(!!o.open), title: o.label, onclick: o.flip }, icon(o.open ? 'up' : 'down', 12), h('span', null, o.label)), way, say, !o.open && h('span', { class: 'rg-in' }, kids));
  if (o.color) e.style.setProperty('--c', o.color); way.append(...(o.lines || []).map(([x, n]) => h('s', { 'data-n': n, style: { left: x * 100 + '%' } })), svg);
  const shares = () => Object.fromEntries(Object.entries(o.parts).map(([k, p]) => [k, p.share]));

  /** @type {Record<string,number>|null} */ let moving=null;
  /** @type {Record<string,number>|null} */ let held=null;
  let ranges=false, previous='';
  const dots = o.handles.map(q => {
    const mine = [q.x && o.parts[q.x[0]], q.y && o.parts[q.y]].filter(Boolean), d = h('i', { role: 'slider', tabindex: 0, 'aria-label': q.label, title: q.label }); d.dataset.song = mine[0].dataset.song || mine[0].dataset.k || '';
    // (up and down it is another setting: what is dropped on it asks which)
    if (q.x && mine[1]) d.dataset.songY = mine[1].dataset.song || mine[1].dataset.k || '';
    // Restore focus to the handle after a redraw, not to its first slider.
    if (d.dataset.song) d.dataset.k = 'shape.' + d.dataset.song;
    // (its number is that of the first setting it moves, and its words are those of both)
    d.told = () => {
      for (const a of ['aria-valuemin', 'aria-valuemax', 'aria-valuenow']) d.setAttribute(a, mine[0].getAttribute(a));
      const words = mine.map(p => p.says()).join(', '); d.setAttribute('aria-valuetext', words); return words;
    };
    const tell = () => { say.textContent = d.told(); };
    const begin = (/** @type {PointerEvent} */ ev, ring=false) => {
      if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); d.focus({ preventScroll: true });
      const id='shape'+(++drags), rect=way.getBoundingClientRect(), f0=shares();
      const start={...f0,...(!ring && moving)}, [x,y]=q.at(start);
      const v0=Object.fromEntries(Object.entries(o.parts).map(([k,p])=>[k,p.stands()]));
      const move=(/** @type {PointerEvent} */ to)=>{
        const scale=to.shiftKey?.2:1, next={...start};
        // The response at the cutoff is nonlinear. Use the drawing itself
        // as the scale, including the EQ's logarithmic frequency axes.
        /** @param {string} key @param {number} axis @param {number} by */
        const turn=(key,axis,by)=>{
          if(!key) return;
          let delta=by/(axis?1:q.x[1]);
          // Resonance can fold back or flatten at the plot ceiling.
          // A relative drag stays continuous even on those plateaus.
          if(by && ranges && !(axis && (key==='res'||key==='res2'))) {
            const target=(axis?y:x)+by;
            const at=(/** @type {number} */ v)=>q.at({...next,[key]:v})[axis];
            let lo=0,hi=1;
            const up=at(hi)>at(lo);
            if(Math.abs(at(hi)-at(lo))>.001) {
              for(let j=0;j<15;j++) { const mid=(lo+hi)/2; if((at(mid)<target)===up) lo=mid; else hi=mid; }
              delta=(lo+hi)/2-start[key];
            }
          }
          next[key]=clamp(start[key]+delta,0,1);
          o.parts[key].turn(f0[key]+delta,id,true,v0[key]);
        };
        turn(q.x?.[0],0,(to.clientX-ev.clientX)*scale/Math.max(1,rect.width));
        turn(q.y,1,(ev.clientY-to.clientY)*scale/Math.max(1,ranges?rect.height:110));
        held=ranges?next:null; draw(); tell();
      };
      const end=()=>{ held=moving=null; root.S88Plain.dragging=false; e.classList.remove('turning'); draw(); mine.forEach(p=>p.settle()); };
      if (!root.S88Hold.start(ev,{move,end,cancel(){for(const [k,v] of Object.entries(v0)) o.parts[k].put(v,id,true,0); end();}})) return;
      held=ranges?start:null;
      root.S88Plain.dragging=true; e.classList.add('turning'); draw(); tell();
    };
    d.addEventListener('pointerdown',ev=>begin(ev));
    const back = mine.map(p => p.back).filter(Boolean); d.back = back.length ? () => { back.forEach(f => f()); draw(); tell(); } : null; if (d.back) d.addEventListener('dblclick', d.back);
    d.open = o.open || !o.flip ? null : o.flip;
    d.addEventListener('keydown', ev => { const by = { ArrowRight: [q.x && o.parts[q.x[0]], 0.01], ArrowLeft: [q.x && o.parts[q.x[0]], -0.01], ArrowUp: [q.y && o.parts[q.y], 0.01], ArrowDown: [q.y && o.parts[q.y], -0.01] }[ev.key]; if (!by?.[0]) return;
      ev.preventDefault(); ev.stopPropagation(); by[0].turn(by[0].share + by[1] * (ev.shiftKey ? 5 : 1), 'key:' + d.dataset.song, false); draw(); tell(); });
    if(q.color) {
      d.style.setProperty('--c',q.color);
      d.dataset.part=String(q.number);
      d.textContent=String(q.number);
    }
    tell(); return [d,q,pin(way,d,begin,q.color),reachLine(svg,q.color)];
  });
  say.textContent = '';
  const n = v => v.toFixed(2);
  function draw(frame=false) {
    const f = held || {...shares(),...moving}, p = o.path(f), t = p.map(([x, y], i) => (i ? 'L' : 'M') + n(x * 100) + ' ' + n(100 - y * 100)).join(''), foot = n(100 - (o.fill || 0) * 100);
    for(const {path,shade,points} of traces) {
      const curve=points(f).map(([x,y],i)=>(i?'L':'M')+n(x*100)+' '+n(100-y*100)).join('');
      path.setAttribute('d',curve);
      shade.setAttribute('d',curve+'L100 '+foot+'L0 '+foot+'Z');
    }
    // (a frame in which nothing moved writes nothing)
    if (line.getAttribute('d') !== t) {
      line.setAttribute('d', t);
      area.setAttribute('d', t + 'L' + n(p.at(-1)[0] * 100) + ' ' + foot + 'L' + n(p[0][0] * 100) + ' ' + foot + 'Z');
    }
    for(const [d,q,point] of dots) { point.at(...q.at(f)); if(!frame) d.told(); }
  }
  // (what a song line, a controller or another page sets is seen here too)
  let due = 0;
  for (const p of kids) p.onShape=true;
  for (const p of kids) p.shown = () => {
    if (!due && !e.classList.contains('turning'))
      due = requestAnimationFrame(() => { due = 0; draw(); });
  };
  e.ghost = (now, far) => {
    if(held) return;
    moving=now; ranges=!!far;
    const f=shares(), key=JSON.stringify([f,far]);
    if(previous!==key) {
      previous=key;
      for(const [,q,point,reach] of dots) {
        const ways=[];
        const axes=[q.x?.[0],q.y].filter(k=>far?.[k]);
        if(!axes.length) {point.clear();reach();continue;}
        point.home(...q.at(f));
        for(const k of axes) for(const v of far[k]) ways.push(q.at({...f,[k]:v}));
        reach(ways);
      }
    }
    draw(true);
  };
  e.parts = o.parts;
  /** so many whole lines high */
  e.redraw = draw; e.rise = n => { e.style.setProperty('--rise', n); e.classList.toggle('tall', n >= 2); return e; };
  draw(); return e;
}
/** as it was asked for before there was one: a slider is a low bar whose words are beside it, a fader stands with its meter */
const knob = o => range(o), slider = o => range({ thin: true, bare: true, ...o }), fader = o => range({ up: true, bare: true, meter: true, ...o });

/** one of a few, side by side. items: [[value, words]] */
/** Decorative artwork stays separate from the localized accessible name. @param {string} [name] */
function sign(name) {
  if (!name) return null;
  const el = h('span', { class: 'pl-sign', 'aria-hidden': 'true' });
  if (Object.hasOwn(ICONS, name)) el.append(icon(name, 16, 2));
  else if (root.S88Icons?.draw) root.S88Icons.draw(el, name, 16);
  else return null;
  return el;
}

/** Buttons may take their drawing from a command without running it.
 * @param {string} label @param {PlainButtonProps} [props] @param {PlainActionOptions} [options] */
function action(label, props = {}, { variant = 'standard', command, symbol, compact = false } = {}) {
  const art = symbol || (command && root.S88Plain.commandIcon?.(command));
  const kind = { standard: '', primary: ' pl-primary', quiet: ' pl-q', toggle: ' pl-toggle', danger: ' pl-danger' }[variant];
  return h('button', { type: 'button', ...props, class: 'pl-b' + kind + (compact ? ' pl-compact' : '') + (props.class ? ' ' + props.class : '') },
    typeof art === 'string' && sign(art), label);
}

/** @param {string} label @param {readonly (readonly [string, string])[]} items
 * @param {string} now @param {(value: string) => void} pick @param {Record<string, string>} [signs] */
const choice = (label, items, now, pick, signs = {}) => h('div', { class: 'pl-seg', role: 'group', 'aria-label': label }, items.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === now), 'data-k': label + ':' + v, onclick: () => pick(v) }, sign(signs[v]), t)));

/** WHAT A MODULE CAN HAVE DONE TO IT, always in sight and in the same order: on or off, earlier, later, taken out. o: { id, name, on,
 *  power(), earlier(), later(), copy(), remove(), first, last, down: the modules lie under each other } */
const tools = o => {
  const one = (what, sign, label, go, more) => go && h('button', { type: 'button', class: 'pl-b pl-q pl-tool', 'data-k': o.id + '.' + what, 'aria-label': label, title: label, onclick: go, ...more }, icon(sign, 16));
  return [one('on', 'power', msg('fxface-switch', { name: o.name }), o.power, { class: 'pl-b pl-q pl-tool power', 'aria-pressed': String(!!o.on) }),
    one('earlier', o.down ? 'over' : 'left', msg('kit-move-earlier', { name: o.name }), o.earlier, { disabled: !!o.first }),
    one('later', o.down ? 'under' : 'right', msg('kit-move-later', { name: o.name }), o.later, { disabled: !!o.last }),
    one('copy', 'copy', msg('kit-copy', { name: o.name }), o.copy),
    one('remove', 'close', msg('fxface-remove', { name: o.name }), o.remove)].filter(Boolean);
};

/** HOW LONG A LIST MAY BE (docs/HIG.md 19). A menu shows MOST rows: one with more, under headings, has each heading as a row that opens.
 *  One of more than LONG that has none, such as the tracks of a big song, has a field to find one by */
const MOST = 8, LONG = 12;
/** @param {PlainMenuRow} i @returns {i is PlainMenuItem} */
const isRow = i => !!i && i !== '-' && !(i instanceof Node) && !i.head;
const headOf = (/** @type {PlainMenuRow} */ i) => i && i !== '-' && !(i instanceof Node) ? i.head : undefined;
/** the rows of a menu, its headings made rows that open where it would be too long @param {PlainMenuRow[]} items @returns {PlainMenuRow[]} */
function nested(items) {
  const rows = items.filter(Boolean);
  if (rows.filter(isRow).length <= MOST || rows.filter(headOf).length < 2) return rows;
  /** @type {PlainMenuRow[]} */ const out = [];
  /** @type {PlainMenuRow[] | null} */ let under = null;
  for (const i of rows) {
    const head = headOf(i);
    if (head) { under = []; out.push({ label: head, items: under }); }
    else if (i === '-') { under = null; out.push(i); }
    else (under || out).push(i);
  }
  // (a heading over nothing is no menu, and a line stands between two things)
  const full = out.filter(i => !isRow(i) || !Array.isArray(i.items) || i.items.length);
  return full.filter((i, n) => i !== '-' || n > 0 && n < full.length - 1 && full[n - 1] !== '-');
}
/** every row that does something in LIST and under it, each with what it is under @param {PlainMenuRow[]} list @param {string} [of] @returns {{ row: PlainMenuItem, of: string }[]} */
const leaves = (list, of = '') => list.filter(isRow).flatMap(i => Array.isArray(i.items) ? leaves(i.items, i.label) : i.go ? [{ row: i, of }] : []);
const plainText = (/** @type {unknown} */ s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** what TEXT finds in LIST: the names that begin with it, and then those that have all its words @param {PlainMenuRow[]} list @param {string} text */
function finds(list, text) {
  const q = plainText(text).trim(), words = q.split(/\s+/);
  const all = leaves(list).map(x => ({ row: x.row, name: plainText(x.row.label), by: plainText(x.row.label + ' ' + x.of) })).filter(x => words.every(w => x.by.includes(w)));
  return all.sort((a, b) => Number(b.name.startsWith(q)) - Number(a.name.startsWith(q))).map(x => x.row);
}
/** A LONG DROPDOWN OPENS AS A MENU, its groups smaller menus and a field on top to find one in. The <select> stays what it was, to its page
 *  and to the keyboard: what is chosen is given to it, and it says so as it would itself. (One inside a menu is the system's: one menu is open at a time) */
const longOne = (/** @type {Event} */ e) => {
  const at = e.composedPath()[0], s = at instanceof Element ? at.closest('select') : null;
  return s && !s.closest('.pl-pop') && !s.multiple && s.size < 2 && !s.disabled && s.options.length > LONG ? s : null;
};
function unfold(/** @type {HTMLSelectElement} */ s) {
  const row = (/** @type {HTMLOptionElement} */ o) => ({ label: o.label, on: o.selected, off: o.disabled, go: () => {
    if (!o.selected) { o.selected = true; for (const type of ['input', 'change']) s.dispatchEvent(new Event(type, { bubbles: true })); }
    if (s.isConnected) s.focus({ preventScroll: true });
  } });
  const options = (/** @type {Element} */ of) => [...of.children].filter(c => c instanceof HTMLOptionElement).filter(o => !o.hidden).map(row);
  /** @type {PlainMenuRow[]} */
  const rows = [...s.children].flatMap(c => c instanceof HTMLOptGroupElement ? [{ label: c.label, items: options(c), on: [...c.children].some(o => o instanceof HTMLOptionElement && o.selected) }] : c instanceof HTMLOptionElement && !c.hidden ? [row(c)] : []);
  // (the words of a label it stands in, without its own)
  const said = [...s.labels?.[0]?.childNodes || []].filter(n => !n.contains(s)).map(n => n.textContent).join(' ').trim();
  s.focus({ preventScroll: true });
  menu(s, rows, { label: s.getAttribute('aria-label') || said || s.title || msg('control-menu'), find: true });
}
if (root.document?.addEventListener) {
  /** @type {{ x: number, y: number } | null} */ let down = null;
  const open = (/** @type {Event} */ e) => { const s = longOne(e); if (!s) return; e.preventDefault(); unfold(s); };
  document.addEventListener('mousedown', e => { if (!e.button) open(e); }, true);
  // (a finger opens the system's own list after it has left, and would after a menu of ours too)
  document.addEventListener('touchstart', e => { const t = e.touches[0]; down = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
  document.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (down && t && Math.hypot(t.clientX - down.x, t.clientY - down.y) < 10) open(e); down = null; }, { capture: true, passive: false });
  document.addEventListener('keydown', e => { if ([' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) open(e); }, true);
}

let shut = null;
const dismissed = new WeakSet();
const closeMenu = () => { if (shut) shut(); };
/** a menu under an element. items: {label, go, on, bad, off} | {head} | '-' | an element. A row is its name and nothing beside it, but for
 *  keys, the keys that do the same, and sub, which is a sign that another menu follows (tests/menus.test.mjs) */
/** o: label, its name; closed, what is done when it has gone, however that was */
function menu(at, items, /** @type {Parameters<S88PlainApi["menu"]>[2]} */ o = {}) {
  closeMenu();
  // A slider can have several sources at once. Its handle may have
  // no actions before the sources, so separate only populated groups.
  const slider = at.matches?.('[role=slider]');
  const rootLabel = o.label || msg('control-menu');
  const box = h('div', { class: 'pl-pop' + (o.cls ? ' ' + o.cls : ''), role: o.role || 'menu', 'aria-label': rootLabel });
  const narrow = () => innerWidth < 720;
  /** @type {{ panel: HTMLElement, rows: PlainMenuRow[], label: string, trigger?: HTMLButtonElement, depth: number, hoverOut?: number }[]} */
  const stack = [];
  let hoverTimer = 0;
  const clearHover = () => { if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; } };
  const closeFrom = depth => {
    clearHover();
    while (stack.length > depth) {
      const top = stack.pop();
      if (top.trigger) top.trigger.setAttribute('aria-expanded', 'false');
      if (top.panel !== box) dropEl(top.panel);
    }
  };
  const placeRoot = () => {
    const top = parseFloat(getComputedStyle(box).scrollMarginTop) || 8;
    const by = root.S88Plain.menuAt, r = by ? new DOMRect(by.x, by.y - 5, 0, 5) : at.getBoundingClientRect(), b = box.getBoundingClientRect();
    box.style.left = clamp(r.left, 8, Math.max(8, innerWidth - b.width - 8)) + 'px';
    box.style.top = (r.bottom + b.height + 8 < innerHeight || r.top < b.height ? clamp(r.bottom + 5, top, Math.max(top, innerHeight - b.height - 8)) : Math.max(top, r.top - b.height - 5)) + 'px';
  };
  const placeSub = (sub, trigger) => {
    const tr = trigger.getBoundingClientRect(), sr = sub.getBoundingClientRect();
    const rtl = document.dir === 'rtl' || getComputedStyle(box).direction === 'rtl';
    let left = rtl ? tr.left - sr.width + 4 : tr.right - 4;
    if (rtl ? left < 8 : left + sr.width > innerWidth - 8) {
      const alt = rtl ? tr.right - 4 : tr.left - sr.width + 4;
      if (alt >= 8 && alt + sr.width <= innerWidth - 8) left = alt;
    }
    sub.style.left = clamp(left, 8, Math.max(8, innerWidth - sr.width - 8)) + 'px';
    sub.style.top = clamp(tr.top - 6, 8, Math.max(8, innerHeight - sr.height - 8)) + 'px';
  };
  /** @param {HTMLElement} panel @param {PlainMenuRow[]} list @param {number} depth @param {string} label @param {HTMLElement} [trigger] @param {string} [text] what is typed to find one by */
  const fillPanel = (panel, list, depth, label, trigger, text) => {
    const whole = nested(list), found = text ? finds(whole, text) : null, rows = found ? found.slice(0, 40) : whole;
    const long = text !== undefined || depth === 0 && o.find || whole.filter(isRow).length > LONG && !whole.some(i => i instanceof Node);
    /** @type {HTMLElement[]} */ const top = [];
    /** @type {Node[]} */ const nodes = [];
    if (depth > 0 && narrow()) {
      top.push(h('button', { type: 'button', class: 'pl-sub-back', role: 'menuitem', onclick: () => popMobile() },
        icon('back1', 14), h('span', null, label)));
      top.push(h('hr'));
    }
    for (const [n, i] of rows.entries()) {
      const before = rows[n - 1], prev = isRow(before) ? before : null;
      if (!i) continue;
      if (i === '-') {
        if (!slider || prev?.label) nodes.push(h('hr'));
      } else if (i instanceof Node) nodes.push(i);
      else if (i.head) nodes.push(h('h4', null, lfos(i.head)));
      else {
        if (slider && prev?.on != null && i.on == null) nodes.push(h('hr'));
        const hasSub = i.items != null;
        const role = hasSub ? 'menuitem' : slider || i.check ? 'menuitemcheckbox' : 'menuitemradio';
        const btn = h('button', { type: 'button', role: i.on == null || hasSub ? 'menuitem' : role,
          'aria-checked': i.on == null || hasSub ? null : String(!!i.on),
          'aria-haspopup': hasSub || i.sub ? 'menu' : null,
          'aria-expanded': hasSub ? 'false' : null,
          'data-k': i.k || null,
          class: [i.bad && 'bad', hasSub && 'has-sub', hasSub && i.on && 'holds'].filter(Boolean).join(' '),
          disabled: !!i.off, style: i.icon ? { 'min-height': '44px' } : null,
          title: typeof i.off === 'string' ? i.off : null,
          onclick: hasSub ? () => openSub(i, btn, depth + 1, true) : () => {
            closeMenu();
            if (slider) at.focus({ preventScroll: true });
            i.go?.();
          }
        }, i.icon && icon(i.icon), h('span', null, lfos(i.label)), i.keys && h('kbd', { 'aria-hidden': 'true' }, i.keys), (hasSub || i.sub) && icon('fwd', 14));
        if (hasSub) {
          btn.addEventListener('pointerenter', (/** @type {PointerEvent} */ ev) => {
            if (ev.pointerType === 'touch' || narrow() || i.off) return;
            clearHover();
            if (stack[depth + 1]?.trigger === btn) return;
            const immediate = stack.length > depth + 1;
            hoverTimer = setTimeout(() => openSub(i, btn, depth + 1, false), immediate ? 0 : 75);
          });
        } else {
          btn.addEventListener('pointerenter', (/** @type {PointerEvent} */ ev) => {
            if (ev.pointerType === 'touch' || narrow()) return;
            clearHover();
            if (stack.length > depth + 1) hoverTimer = setTimeout(() => closeFrom(depth + 1), 110);
          });
        }
        nodes.push(btn);
      }
    }
    if (found && !found.length) nodes.push(h('p', { class: 'pl-none', role: 'status' }, msg('app-nothing-found')));
    const field = long && panel.querySelector(':scope > .pl-find');
    // (the field that is typed in stays where it is: what it finds comes after it)
    if (text !== undefined && field) { while (field.nextSibling) field.nextSibling.remove(); panel.append(...nodes); return whole; }
    if (long) top.push(h('input', { type: 'search', class: 'pl-in pl-find', 'aria-label': msg('control-find'), placeholder: msg('control-find'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      oninput: (/** @type {Event & { currentTarget: HTMLInputElement }} */ e) => { closeFrom(depth + 1); fillPanel(panel, list, depth, label, trigger, e.currentTarget.value); } }));
    panel.replaceChildren(...top, ...nodes);
    return whole;
  };
  const popMobile = () => {
    if (stack.length <= 1) return closeMenu();
    const popped = stack.pop(), cur = stack[stack.length - 1];
    box.setAttribute('aria-label', cur.label);
    fillPanel(box, cur.rows, cur.depth, cur.label);
    placeRoot();
    const trig = [...box.querySelectorAll(':scope > button')].find(b => b.querySelector('span')?.textContent === popped.label);
    (trig || box.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  };
  /** @param {PlainMenuItem} item @param {HTMLButtonElement} btn @param {number} depth @param {boolean} moveFocus */
  const openSub = async (item, btn, depth, moveFocus) => {
    clearHover();
    if (item.off) return;
    const atDepth = stack[depth];
    if (!narrow() && atDepth?.trigger === btn) {
      if (moveFocus) { const b = atDepth.panel.querySelector('button:not(:disabled)'); if (isHtml(b)) b.focus({ preventScroll: true }); }
      return;
    }
    const raw = typeof item.items === 'function' ? item.items() : item.items;
    const subItems = raw && 'then' in raw && typeof raw.then === 'function' ? await raw : raw;
    if (!box.isConnected || !Array.isArray(subItems)) return;
    if (narrow()) {
      stack.push({ panel: box, rows: subItems, label: item.label, trigger: btn, depth });
      box.setAttribute('aria-label', item.label);
      fillPanel(box, subItems, depth, item.label, btn);
      placeRoot();
      if (moveFocus) {
        const firstSub = [...box.querySelectorAll(':scope > button:not(.pl-sub-back):not(:disabled)')][0] || box.querySelector(':scope > button:not(:disabled)');
        if (isHtml(firstSub)) firstSub.focus({ preventScroll: true });
      }
      return;
    }
    closeFrom(depth);
    btn.setAttribute('aria-expanded', 'true');
    const sub = h('div', { class: 'pl-sub', role: 'menu', 'aria-label': item.label });
    sub.addEventListener('pointerenter', () => clearHover());
    const rows = fillPanel(sub, subItems, depth, item.label, btn);
    box.append(sub);
    placeSub(sub, btn);
    stack.push({ panel: sub, rows, label: item.label, trigger: btn, depth });
    if (moveFocus) { const b = sub.querySelector('button:not(:disabled)'); if (isHtml(b)) b.focus({ preventScroll: true }); }
  };
  const rows = fillPanel(box, items, 0, rootLabel);
  stack.push({ panel: box, rows, label: rootLabel, depth: 0 });
  // (a page of the kit's own, such as Pulse, has nothing drawn in this look: the menu brings it)
  const home = document.querySelector('.pl'), lent = home ? null : h('div', { class: 'pl', style: { display: 'contents' } });
  if (lent) document.body.append(lent);
  (home || lent || document.body).append(box);
  placeRoot();
  const away = (/** @type {Event} */ ev) => { const t = ev.target; if (isElem(t) && !box.contains(t) && !t.closest?.('.fb, .fb-layer')) { dismissed.add(ev); closeMenu(); } }; // (a comment can be about what is in the menu: ui/feedback.js)
  // (what it was asked from may have been drawn again meanwhile)
  const back = () => { if (o.returnFocus) { o.returnFocus(); return; } const b = at.isConnected === false ? at.dataset?.k && document.querySelector(`[data-k="${CSS.escape(at.dataset.k)}"]`) : at; if (isHtml(b)) b.focus({ preventScroll: true }); };
  const key = (/** @type {KeyboardEvent} */ ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault(); ev.stopPropagation();
      if (stack.length > 1) {
        if (narrow()) return popMobile();
        const top = stack[stack.length - 1];
        closeFrom(stack.length - 1);
        top?.trigger?.focus({ preventScroll: true });
        return;
      }
      closeMenu(); return;
    }
    const on = document.activeElement;
    const activePanel = narrow() ? box : (on?.closest?.('.pl-sub') || stack[stack.length - 1]?.panel || box);
    const scopeBtns = (/** @type {Element} */ p) => [...p.querySelectorAll(':scope > button:not(:disabled)')];
    const btns = activePanel.querySelectorAll('.nem2, .pl-two, .tempos, .ch-line, .tu-from, .sc-keys, .rg-picker').length
      ? [...activePanel.querySelectorAll('button:not(:disabled)')] : scopeBtns(activePanel);
    const step = ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowUp' ? -1 : 0, go = (/** @type {Element | null | undefined} */ e) => { ev.preventDefault(); ev.stopPropagation(); if (isHtml(e)) e.focus(); };
    if (ev.key === 'Tab') { // (round and round: the page behind is not where it leads)
      const all = [...activePanel.querySelectorAll('button, input, select, a[href], [tabindex="0"]')].filter(e => !('disabled' in e && e.disabled) && isHtml(e) && e.tabIndex >= 0 && e.getClientRects().length && (activePanel !== box || !e.closest('.pl-sub')));
      if (!all.length) return;
      return go(all[((on ? all.indexOf(on) : -1) + (ev.shiftKey ? -1 : 1) + all.length) % all.length]);
    }
    if (on?.matches?.('select, input[type="range"]') || !btns.length) return;
    if (ev.key === 'ArrowRight' && on?.classList?.contains('has-sub') && !('disabled' in on && on.disabled)) {
      ev.preventDefault(); ev.stopPropagation();
      if (isHtml(on)) on.click(); return;
    }
    if (ev.key === 'ArrowLeft' && stack.length > 1 && (narrow() || activePanel !== box)) {
      ev.preventDefault(); ev.stopPropagation();
      if (narrow()) return popMobile();
      const top = stack[stack.length - 1];
      closeFrom(stack.length - 1);
      top?.trigger?.focus({ preventScroll: true });
      return;
    }
    if (step) return go(btns[on && btns.includes(on) ? (btns.indexOf(on) + step + btns.length) % btns.length : step > 0 ? 0 : btns.length - 1]);
    if (!on || !btns.includes(on)) return;
    if (ev.key === 'Home' || ev.key === 'End') return go(btns.at(ev.key === 'Home' ? 0 : -1));
    // (a letter goes to the next one that begins with it)
    if (/^[\p{L}\p{N}]$/u.test(ev.key) && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const i = btns.indexOf(on), begins = (/** @type {Element} */ e) => (e.textContent || '').trim().toLowerCase().startsWith(ev.key.toLowerCase());
      go([...btns.slice(i + 1), ...btns.slice(0, i + 1)].find(begins));
    }
  };
  // (a choice in it can draw its page again, and leave the keyboard nowhere: Escape still closes it)
  const lost = (/** @type {KeyboardEvent} */ ev) => { if (ev.key === 'Escape' && ev.target instanceof Node && !box.contains(ev.target)) key(ev); };
  document.addEventListener('keydown', lost, true);
  // (closed again before this runs, it must not listen: it would shut every menu after it)
  setTimeout(() => { if (box.isConnected) document.addEventListener('pointerdown', away, true); }); box.addEventListener('keydown', key);
  // (the keyboard was in it: it goes back to what the menu is of, before what was chosen is done)
  shut = () => { clearHover(); const held = box.contains(document.activeElement) || document.activeElement === document.body; shut = null; document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', lost, true); dropEl(box); if (lent) dropEl(lent); if (held) back(); if ('closed' in o && typeof o.closed === 'function') o.closed(); };
  // (one that holds only a slider is for the slider)
  // (on a phone the field to find by waits to be pressed, or its keyboard lies over the list)
  const first = box.querySelector((matchMedia('(pointer: coarse)').matches ? 'input:not(.pl-find)' : 'input') + ', [aria-checked=true], button') || box.querySelector('[role=slider]'); if (isHtml(first)) first.focus({ preventScroll: false });
  return box;
}
/** the gradients every knob uses, once a page */
const defs = () => h('div', { style: { position: 'absolute', width: 0, height: 0, overflow: 'hidden' }, 'aria-hidden': 'true', html: '<svg width="0" height="0"><defs><linearGradient id="pl-cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"></stop><stop offset="1" stop-color="#cfd4d4"></stop></linearGradient><linearGradient id="pl-dish" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e6e6"></stop><stop offset="1" stop-color="#fbfbfb"></stop></linearGradient></defs></svg>' });

// Generated numeric controls stand alone. Use range so the name and
// value are visible inside the control, including on touch screens.
// A surface decides how a gesture reaches the command (live, preview or rehearsal).
// Custom widgets can replace any entry by name without replacing the layout.
 /** @type {S88PlainApi['goalKit']} */
function goalKit(send) {
  return {
    action:{min:120,draw:(d,a)=>action(d.label,{
      title:d.why||d.tip, 'data-k':a.id,disabled:d.enabled===false,
      'aria-pressed':d.kind==='toggle'?String(!!d.on):null,onclick:()=>send(a)
    },{command:d.id})},
    number:{min:176,draw:(d,a)=>{
      const value=d.args.find(x=>x.name==='value');
      return range({label:d.label,about:d.tip,min:value?.min,max:value?.max,
        step:value?.step,value:d.value,disabled:d.enabled===false,
        set:(/** @type {number} */ v,/** @type {string} */ id)=>send(a,v,id)});
    }}
  };
}
// The compact vocabulary of single-value live controls. Compound commands
// can use an Atlas form or supply their own view of the same placement.
 /** @type {S88PlainApi['mapControl']} */
function mapControl(item,send){
  /** @param {unknown} v @returns {v is import('../lib/command-graph/index.js').JsonObject} */
  const named=v=>typeof v==='object' && v!==null;
  const {key,label,enabled,why,tip,fields}=item, field=fields[0];
  const {icon:symbol,group:place,unit,def}=named(item.meta)?item.meta:{};
  if(fields.length>1) throw Error('Expected a single value for '+key);
  if(!field) return action(label,{
    title:why||tip,'data-key':key,'aria-disabled':String(!enabled),
    'aria-pressed':item.pressed==null?null:String(item.pressed),onclick:()=>send(item)
  },{command:item.command,...typeof symbol==='string'&&{symbol},variant:place==='play'?'primary':'standard'});
  if(field.kind==='choice'){
    const opts=field.choices||[];
    /** @type {HTMLElement} */
    const segment=choice(label,opts.map((c,i)=>[String(i),c.label]),
      String(opts.findIndex(c=>c.value===field.value)),i=>send(item,{[field.name]:opts[+i]?.value}));
    segment.title=why||tip;
    if(!enabled) segment.querySelectorAll('button').forEach(b=>{b.disabled=true;});
    return segment;
  }
  if(field.kind==='number') return range({id:key,label,about:why||tip,min:field.min,max:field.max,step:field.step,
    def,value:Number(field.value),disabled:!enabled,
    format:(/** @type {number} */ n)=>(root.S88L10n.number?.(n)??n)+String(unit||''),
    set:(/** @type {number} */ n,/** @type {string} */ group)=>send(item,{[field.name]:n},group)});
  throw Error('No compact control for '+field.kind);
}
root.S88Plain = { mapControl, goalKit, part, tint, h, grid, fill, icon, sign, action, lfos, number, ICONS, valued, range, pin, reachLine, strip, knob, slider, fader, choice, tools, menu, closeMenu, dismissed: e => dismissed.has(e), defs, dragging: false };
})(typeof globalThis !== 'undefined' ? globalThis : window);
