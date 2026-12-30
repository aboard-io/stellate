// STELLATE 88: the panel controls (ui/hw-controls.js, ui/hw-controls.css): the knob, the slider and the switch, one drawing
// of each, in every rack, room and SPL panel. They look as the page's do (ui/kit/plain.css) and take their colours from what
// a setting does (ui/kit/controls.js); on a panel they are pictures of real ones (ui/kit/parts.js). docs/HIG.md, "The Studio's
// knobs and sliders", says when to use which. Exports window.S88HwControls; the builders are strings and run in Node.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** a label as the page writes it */
const said = t => { const L = root.S88MusicLabels; return t == null ? '' : L ? L.sentence(t) : String(t); };
/** a setting's colour: the one given, else by what it does to the sound, as on the page */
const hue = o => o.accent || root.S88Controls?.look({ label: String(o.name || o.label || '') }).hue || '';

// Three sizes: sm a trim or a step, md the standard, lg the one main control of a panel. px the picture's side, ring the
// value's radius and w its width, cap the knob's radius, ptr its pointer's width, tick a stepped position's.
const SIZES = {
  sm: { px: 40, ring: 16.8, w: 3, cap: 12.4, ptr: 2.4, tick: 2 },
  md: { px: 56, ring: 23.5, w: 4, cap: 17.4, ptr: 3, tick: 2.5 },
  lg: { px: 84, ring: 35.3, w: 6, cap: 26, ptr: 4.6, tick: 3 },
};
const SWEEP = 270, FROM = -135; // 7:30 to 4:30

// ---- values: a place 0..1 along the travel, and what is written there

/** how the travel is divided: 'lin'; 'log', equal ratios for equal turns (a frequency, a time); 'time', fine near zero */
function curveOf(o) {
  if (o.curve) return o.curve === 'log' && !(Number(o.min) > 0) ? 'time' : o.curve;
  const lo = Number(o.min), hi = Number(o.max);
  return /^(hz|khz|ms|s)$/i.test(String(o.unit || '').trim()) && lo > 0 && hi / lo >= 20 ? 'log' : 'lin';
}

function normFor(val, min, max, curve) {
  const v = Number(val), lo = Number(min), hi = Number(max);
  if (curve === 'log') return clamp(Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo), 0, 1);
  const u = clamp((v - lo) / Math.max(1e-9, hi - lo), 0, 1);
  return curve === 'time' ? Math.pow(u, 0.36) : u;
}

function valueAt(norm, min, max, curve) {
  const u = clamp(norm, 0, 1), lo = Number(min), hi = Number(max);
  if (curve === 'log') return lo * Math.pow(hi / lo, u);
  return lo + (curve === 'time' ? Math.pow(u, 1 / 0.36) : u) * (hi - lo);
}

function snap(raw, min, max, step) {
  const st = step > 0 ? step : 1;
  return clamp(Number((Math.round(raw / st) * st).toFixed(4)), min, max);
}

/** a value in its unit: 950 Hz, 1.20 kHz, 240 ms, 1.50 s, +3 dB, 62% */
function formatValue(v, o = {}) {
  const u = String(o.unit || ''), a = Math.abs(v), sign = o.bipolar && v > 0 ? '+' : '';
  if (/^hz$/i.test(u)) return a >= 1000 ? (v / 1000).toFixed(a >= 10000 ? 1 : 2) + ' kHz' : (a < 10 ? v.toFixed(2) : Math.round(v)) + ' Hz';
  if (/^ms$/i.test(u)) return a >= 1000 ? (v / 1000).toFixed(2) + ' s' : Math.round(v) + ' ms';
  const step = Number(o.step) || 1, places = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  return sign + v.toFixed(places) + (u && u !== '%' && u !== 'x' && u !== '°' ? ' ' : '') + u;
}

/** the number in a readout or a typed value, in the readout's base unit (Hz, ms), or null */
function readNumber(text) {
  const t = String(text).trim().replace(/−/g, '-').replace(',', '.');
  if (/^c(entre|enter)?$/i.test(t)) return 0;
  const m = /(-?\d*\.?\d+)\s*(k|ms|s\b)?/i.exec(t);
  if (!m) return null;
  const n = Number(m[1]) * (/^[ks]$/i.test(m[2] || '') ? 1000 : 1);
  return /^l\s*\d/i.test(t) ? -n : n; // (L30: thirty to the left)
}

// ---- the drawing

function knobAngleFor(val, min, max, curve) {
  return FROM + normFor(val, min, max, curve) * SWEEP;
}

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPathFor(cx, cy, r, startDeg, endDeg) {
  const span = Math.abs(endDeg - startDeg);
  if (span < 0.5) return '';
  const a0 = polar(cx, cy, r, startDeg);
  const a1 = polar(cx, cy, r, endDeg);
  const large = span > 180 ? 1 : 0;
  const sweep = endDeg >= startDeg ? 1 : 0;
  return `M${a0.x.toFixed(2)},${a0.y.toFixed(2)} A${r},${r} 0 ${large} ${sweep} ${a1.x.toFixed(2)},${a1.y.toFixed(2)}`;
}

const spoke = (c, r0, r1, deg) => { const a = polar(c, c, r0, deg), b = polar(c, c, r1, deg); return `M${a.x.toFixed(2)},${a.y.toFixed(2)}L${b.x.toFixed(2)},${b.y.toFixed(2)}`; };
const angle = u => FROM + u * SWEEP;

/** a stepped knob's positions from u0 to u1, one mark each */
function notches(g, count, u0, u1) {
  const c = g.px / 2, lo = Math.min(u0, u1) - 1e-6, hi = Math.max(u0, u1) + 1e-6;
  let d = '';
  for (let i = 0; i < count; i++) { const u = i / (count - 1); if (u >= lo && u <= hi) d += spoke(c, g.ring - g.w / 2 - 0.5, g.ring + g.w / 2 + 1, angle(u)); }
  return d;
}
const valuePath = (g, s, u) => (s.notches ? notches(g, s.notches, s.origin, u) : arcPathFor(g.px / 2, g.px / 2, g.ring, angle(s.origin), angle(u)));

/** what a control needs to know of its value, from a call's options */
function readSpec(o) {
  const min = Number(o.min ?? 0), max = Number(o.max ?? 100), step = Number(o.step ?? 1);
  const curve = curveOf(Object.assign({}, o, { min, max }));
  const bipolar = o.bipolar != null ? !!o.bipolar : min < 0 && max > 0;
  const places = Math.round((max - min) / Math.max(0.0001, step)) + 1;
  const stepped = (o.stepped || (step === 1 && max - min >= 2 && max - min <= 15)) && places >= 2 && places <= 17;
  const val = clamp(Number(o.value ?? o.def ?? min), min, max);
  return { min, max, step, curve, bipolar, val, def: Number(o.def ?? val), notches: stepped ? places : 0,
    origin: bipolar ? normFor(clamp(0, min, max), min, max, curve) : 0, unit: o.unit || '' };
}

const attrsOf = o => Object.entries(o.attrs || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');

function openTag(kind, o, s, cls) {
  const size = SIZES[o.size] ? o.size : 'md', label = o.part ? String(o.label ?? '') : said(o.label), accent = o.part ? o.accent : hue(o);
  const text = o.valueText != null ? String(o.valueText) : formatValue(s.val, s);
  const style = (accent ? `--k-acc:${esc(accent)};` : '') + (o.style || '');
  return { label, text, size, open: `<div class="hw-ctl ${cls} hw-sz-${size}${o.cls ? ' ' + o.cls : ''}" role="slider" tabindex="${o.disabled ? -1 : 0}" aria-label="${esc(o.name || label)}"${kind === 'slider' ? ` aria-orientation="${o.vertical === false ? 'horizontal' : 'vertical'}"` : ''} aria-valuemin="${s.min}" aria-valuemax="${s.max}" aria-valuenow="${s.val}" aria-valuetext="${esc(text)}"${o.disabled ? ' aria-disabled="true"' : ''} data-hw-${kind}="1" data-hw-size="${size}" data-hw-min="${s.min}" data-hw-max="${s.max}" data-hw-step="${s.step}"${o.fine ? ` data-hw-fine="${o.fine}"` : ''} data-hw-def="${s.def}" data-hw-bipolar="${s.bipolar ? '1' : '0'}" data-hw-curve="${s.curve}" data-hw-notches="${s.notches}" data-hw-unit="${esc(s.unit)}"${style ? ` style="${style}"` : ''} title="${esc(o.tip || o.name || label)}. Drag; Shift is fine. Double-click resets. Type a value."${attrsOf(o)}>` };
}

// PART: the same control as a picture of a real one (ui/kit/parts.js), its cap any colour. Its element says all the same things.
const PT = () => root.S88Parts;
/** o drawn by ui/kit/parts.js: its KIND, with the opening tag of every control */
function rendered(kind, o) {
  const s = readSpec(o); s.u = normFor(s.val, s.min, s.max, s.curve);
  return PT()[kind](o, s, (style, attrs) => { const t = openTag(kind, Object.assign({}, o, { style: style + (o.style || ''), attrs: Object.assign({}, o.attrs, attrs) }), s, 'pt-ctl pt-' + kind); s.text = t.text; return t.open; });
}

/** a knob. o: skin, size (sm, md, lg), label, name (its spoken name, when the label is short), min, max, step, value, def,
 * unit, valueText, curve, bipolar, stepped, accent, disabled, mod ({lo, hi, now}, places 0..1), attrs; and for a picture of
 * one, part: true with cap, line, r, ends (ui/kit/parts.js) */
function renderKnobHtml(opts) {
  if (opts && opts.part && PT()) return rendered('knob', opts);
  const o = opts || {}, s = readSpec(o), t = openTag('knob', o, s, 'hw-knob'), g = SIZES[t.size], c = g.px / 2, u = normFor(s.val, s.min, s.max, s.curve);
  const track = s.notches ? notches(g, s.notches, 0, 1) : arcPathFor(c, c, g.ring, FROM, -FROM);
  const width = s.notches ? g.tick : g.w, m = o.mod, dot = m && polar(c, c, g.ring, angle(m.now ?? u));
  return `${t.open}<span class="hw-lbl hw-knob-lbl">${esc(t.label)}</span><svg class="hw-knob-svg" viewBox="0 0 ${g.px} ${g.px}" width="${g.px}" height="${g.px}" aria-hidden="true"><path class="hw-knob-track" d="${track}" stroke-width="${width}"/><path class="hw-knob-arc" d="${valuePath(g, s, u)}" stroke-width="${width}"/>${s.bipolar ? `<path class="hw-knob-zero" d="${spoke(c, g.ring - g.w / 2, c, angle(s.origin))}"/>` : ''}${m ? `<path class="hw-knob-mod" d="${arcPathFor(c, c, c - 1.5, angle(m.lo), angle(m.hi))}"/><circle class="hw-knob-now" r="2.5" cx="${dot.x.toFixed(2)}" cy="${dot.y.toFixed(2)}"/>` : ''}<circle class="hw-knob-foot" cx="${c}" cy="${c * 1.1}" r="${g.cap}"/><circle class="hw-knob-cap" cx="${c}" cy="${c}" r="${g.cap}"/><g class="hw-knob-rotor" transform="rotate(${angle(u).toFixed(1)} ${c} ${c})"><path class="hw-knob-ptr" d="M${c},${(c - g.cap * 0.55).toFixed(1)}V${(c - g.cap * 0.88).toFixed(1)}" stroke-width="${g.ptr}"/></g></svg><span class="hw-val hw-knob-val">${esc(t.text)}</span></div>`;
}

/** where a slider's fill lies, from its origin to the value */
const fillStyle = (origin, u) => `--p:${u.toFixed(4)};--a:${Math.min(origin, u).toFixed(4)};--n:${Math.abs(u - origin).toFixed(4)}`;

/** a slider: the knob's options, vertical (false: across) and length (px; an across one fills its box) */
function renderSliderHtml(opts) {
  if (opts && opts.part && PT() && opts.vertical !== false) return rendered('slider', opts);
  const o = opts || {}, s = readSpec(o), vertical = o.vertical !== false, len = o.length ? `--sl-len:${Number(o.length)}px;` : '';
  const u = normFor(s.val, s.min, s.max, s.curve), t = openTag('slider', Object.assign({}, o, { style: len + fillStyle(s.origin, u) }), s, vertical ? 'hw-slider hw-sl-v' : 'hw-slider hw-sl-h'), m = o.mod;
  return `${t.open}<span class="hw-lbl hw-sl-lbl">${esc(t.label)}</span><span class="hw-sl-body"><span class="hw-sl-rail"><span class="hw-sl-slot"></span><span class="hw-sl-fill"></span>${m ? `<span class="hw-sl-mod" style="--a:${m.lo};--n:${m.hi - m.lo}"></span>` : ''}<span class="hw-sl-cap"></span></span></span><span class="hw-val hw-sl-val">${esc(t.text)}</span></div>`;
}

/** a panel's switch of two states. (In a room a switch is a button that stays down) */
const renderToggleHtml = opts => PT().toggle(opts);

// ---- the hands

/** what a control's element says of its value now */
function specOf(el) {
  const d = el.dataset, min = Number(d.hwMin ?? 0), max = Number(d.hwMax ?? 100), curve = d.hwCurve || 'lin', bipolar = d.hwBipolar === '1';
  return { min, max, step: Number(d.hwStep) || 1, fine: Number(d.hwFine) || 0, def: Number(d.hwDef ?? min), curve, bipolar, notches: Number(d.hwNotches) || 0, unit: d.hwUnit || '',
    origin: bipolar ? normFor(clamp(0, min, max), min, max, curve) : 0, val: Number(el.getAttribute('aria-valuenow') ?? min) };
}

/** put a value on a knob or a slider. No event: whoever calls this has it already */
function updateKnobElement(el, nextVal, displayTxt) {
  if (!el) return;
  const s = specOf(el), v = clamp(Number(nextVal), s.min, s.max), u = normFor(v, s.min, s.max, s.curve);
  const text = displayTxt != null ? String(displayTxt) : formatValue(v, s);
  el.setAttribute('aria-valuenow', String(v));
  el.setAttribute('aria-valuetext', text);
  if (el.dataset.hwSlider) {
    el.style.setProperty('--p', u.toFixed(4));
    el.style.setProperty('--a', Math.min(s.origin, u).toFixed(4));
    el.style.setProperty('--n', Math.abs(u - s.origin).toFixed(4));
  } else if (!el.dataset.r) {
    const g = SIZES[el.dataset.hwSize] || SIZES.md, c = g.px / 2;
    el.querySelector('.hw-knob-rotor')?.setAttribute('transform', `rotate(${angle(u).toFixed(1)} ${c} ${c})`);
    el.querySelector('.hw-knob-arc')?.setAttribute('d', valuePath(g, s, u));
  }
  if (el.classList.contains('pt-ctl')) PT().put(el, s, u, text);
  const valEl = el.querySelector('.hw-val');
  if (valEl && valEl.textContent !== text) valEl.textContent = text;
}

/** where a route has moved a control: the reach lo to hi and the place now, 0..1; without them, no route */
function updateMod(el, lo, hi, now) {
  if (el.dataset.r) { PT().move(el, lo, hi, now); return; }
  const old = el.querySelectorAll('.hw-knob-mod, .hw-knob-now, .hw-sl-mod');
  if (lo == null) { old.forEach(x => x.remove()); return; }
  if (!old.length && el.dataset.hwSlider) el.querySelector('.hw-sl-fill').insertAdjacentHTML('afterend', '<span class="hw-sl-mod"></span>');
  else if (!old.length) el.querySelector('.hw-knob-cap').insertAdjacentHTML('beforebegin', '<path class="hw-knob-mod"/><circle class="hw-knob-now" r="2.5"/>');
  const bar = el.querySelector('.hw-sl-mod');
  if (bar) { bar.style.setProperty('--a', lo); bar.style.setProperty('--n', hi - lo); return; }
  const g = SIZES[el.dataset.hwSize] || SIZES.md, c = g.px / 2, dot = polar(c, c, g.ring, angle(now));
  el.querySelector('.hw-knob-mod')?.setAttribute('d', arcPathFor(c, c, c - 1.5, angle(lo), angle(hi)));
  const p = el.querySelector('.hw-knob-now');
  if (p) { p.setAttribute('cx', dot.x.toFixed(2)); p.setAttribute('cy', dot.y.toFixed(2)); }
}

const PAGE = 0.1; // Page Up and Page Down: a tenth of the travel
const FINE = 0.1; // Shift: a tenth of the speed
const REST = 350; // ms: turns of the wheel this close together are one change
let pageWheel = -1e9; // when the page last scrolled under the wheel (a scroll that runs over a knob is still a scroll)
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('wheel', ev => { if (!ev.target?.closest?.('.hw-ctl')) pageWheel = performance.now(); }, { capture: true, passive: true });
}

/** the hands on one control. onChange(el, value, {done}) is called as it moves and once more, done, when the change is
 * over (let go, the key up, the wheel at rest): make that one the undo step. It may return the readout's text.
 * read(text, shown, el), when given: the value a typed text means, null for none (a readout that is not the value: 3/2, 90 s).
 * A control made with `fine` goes by that step under Shift: a pixel, a key or a click of the wheel each. */
/** @type {{ mark?(): unknown; gather?(m: unknown): void } | null} */
let undoHost = null;
/** @param {{ mark?(): unknown; gather?(m: unknown): void } | null} host */
function setUndo(host) { undoHost = host || null; }
const undoMark = () => (undoHost || root.S88Plain?._undo)?.mark?.();
/** @param {unknown} m */
const undoGather = m => (undoHost || root.S88Plain?._undo)?.gather?.(m);
function bindControl(el, onChange, read) {
  if (el._hwBound) return;
  el._hwBound = true;
  if (el.classList.contains('pt-ctl')) PT().show(el);
  let changed = false, rest = 0, mark = null; // (mark: the song's last undo step before this change)
  const off = () => el.getAttribute('aria-disabled') === 'true';
  const put = (v, done) => updateKnobElement(el, v, onChange ? onChange(el, v, { done }) : null);
  const move = (raw, step) => {
    const s = specOf(el), v = snap(raw, s.min, s.max, step || s.step);
    if (v === s.val) return;
    if (!changed) mark = undoMark();
    changed = true;
    put(v, false);
  };
  const finish = () => { clearTimeout(rest); if (changed) { changed = false; put(specOf(el).val, true); undoGather(mark); } };
  // a move by part of the travel, never less than a step
  const nudge = (dir, part, fine) => {
    const s = specOf(el), u = normFor(s.val, s.min, s.max, s.curve);
    if (fine && s.fine) { move(s.val + dir * s.fine, s.fine); return; }
    let v = fine || s.notches ? s.val + dir * s.step : valueAt(u + dir * part, s.min, s.max, s.curve);
    if (Math.abs(v - s.val) < s.step) v = s.val + dir * s.step;
    move(v);
  };

  let tapAt = -1e9;
  /** what a press starts. It gives back what ends it */
  const press = ev => {
    if (ev.button !== 0 || off() || ev.target.closest?.('.hw-entry') || el.classList.contains('is-dragging')) return;
    ev.preventDefault();
    ev.stopPropagation();
    finish();
    el.focus({ preventScroll: true, focusVisible: false });
    const s = specOf(el), slider = !!el.dataset.hwSlider, across = el.classList.contains('hw-sl-h') || el.classList.contains('cl-turned');
    const rail = slider ? el.querySelector('.hw-sl-rail').getBoundingClientRect() : null;
    // a slider moves with the finger, a knob its whole travel in 160 px (a few positions in less)
    const travel = rail ? Math.max(1, across ? rail.width : rail.height) : s.notches ? clamp((s.notches - 1) * 14, 60, 160) : 160;
    let u = normFor(s.val, s.min, s.max, s.curve), x = ev.clientX, y = ev.clientY, far = 0, close = false; // (close: Shift was down in this drag, so what it found is kept)
    const onValue = !!ev.target.closest?.('.hw-val'), twice = ev.timeStamp - tapAt < 400;
    const at = () => {
      let v = valueAt(u, s.min, s.max, s.curve);
      if (s.bipolar && !close && Math.abs(u - s.origin) < 0.015) v = 0; // the detent: zero is easy to find again
      move(v, close ? s.fine : 0);
    };
    el.classList.add('is-dragging');
    const lock = root.S88DragLock ? root.S88DragLock.acquire({ el, pointerId: ev.pointerId, pointerType: ev.pointerType, tag: 'panel' }) : null;
    try { el.setPointerCapture(ev.pointerId); } catch (_) { /* a pointer made by a script */ }
    if (rail && !twice && ev.target.closest?.('.hw-sl-body') && !ev.target.closest('.hw-sl-cap')) { // on the slot: the cap comes to the finger
      u = clamp(across ? (x - rail.left) / travel : (rail.bottom - y) / travel, 0, 1);
      at();
    }
    const onMove = mv => {
      if (mv.pointerId !== ev.pointerId) return;
      far = Math.max(far, Math.abs(ev.clientX - mv.clientX), Math.abs(ev.clientY - mv.clientY));
      if (far < 3) return; // (a click may shake)
      const dx = mv.clientX - x, dy = y - mv.clientY, by = slider ? (across ? dx : dy) : dy + dx * 0.5;
      x = mv.clientX; y = mv.clientY;
      if (!by) return;
      if (mv.shiftKey && s.fine) close = true;
      u = clamp(u + (mv.shiftKey && s.fine ? by * s.fine / (s.max - s.min) : by / travel * (mv.shiftKey ? FINE : 1)), 0, 1);
      at();
    };
    const onUp = up => {
      // (a finger was lent to the part of the picture it came down on, and what that part loses is not lost to the control)
      if (up.pointerId !== ev.pointerId || up.type === 'lostpointercapture' && up.target !== el) return;
      el.classList.remove('is-dragging');
      if (typeof lock === 'function') lock();
      for (const [type, fn] of ends) el.removeEventListener(type, fn);
      if (far < 3 && up.type === 'pointerup') {
        tapAt = twice ? -1e9 : up.timeStamp;
        if (el.dataset.hwCycle) move(s.val >= s.max ? s.min : s.val + s.step);
        else if (onValue) openEntry();
        else if (twice) move(s.def);
      }
      finish();
    };
    const ends = [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['lostpointercapture', onUp]];
    for (const [type, fn] of ends) el.addEventListener(type, fn);
    return onUp;
  };
  // (a finger that scrolls the page over a control does not turn it: ui/kit/hold.js)
  if (root.S88Hold?.over) root.S88Hold.over(el, press, ev => press(ev)?.(ev)); else el.addEventListener('pointerdown', press);

  let turned = 0;
  el.addEventListener('wheel', ev => {
    if (off() || ev.ctrlKey || ev.metaKey) return;
    const now = performance.now();
    if (now - pageWheel < 250) { pageWheel = now; return; }
    ev.preventDefault();
    ev.stopPropagation();
    turned -= (ev.deltaY || ev.deltaX) * (ev.deltaMode ? 40 : 1); // (Shift turns a wheel sideways)
    if (Math.abs(turned) < 40) return; // a trackpad's many small turns add up to one
    nudge(Math.sign(turned), 0.02, ev.shiftKey);
    turned = 0;
    clearTimeout(rest);
    rest = setTimeout(finish, REST);
  }, { passive: false });

  el.addEventListener('keydown', ev => {
    if (off() || ev.target !== el || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const s = specOf(el), k = ev.key;
    if (k === 'ArrowUp' || k === 'ArrowRight') nudge(1, 0.01, ev.shiftKey);
    else if (k === 'ArrowDown' || k === 'ArrowLeft') nudge(-1, 0.01, ev.shiftKey);
    else if (k === 'PageUp') nudge(1, PAGE);
    else if (k === 'PageDown') nudge(-1, PAGE);
    else if (k === 'Home') move(s.min);
    else if (k === 'End') move(s.max);
    else if (k === 'Delete' || k === 'Backspace') move(s.def);
    else if (k === 'Enter') openEntry();
    else if (/^[-+.\d]$/.test(k)) openEntry(k);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  });
  el.addEventListener('keyup', ev => { if (ev.target === el) finish(); });
  el.addEventListener('blur', finish);

  // a value typed over the readout, in the readout's own units
  const openEntry = first => {
    if (el.querySelector('.hw-entry')) return;
    if (!el.querySelector('.hw-val')) return;
    const s = specOf(el), valEl = el.querySelector('.hw-val'), text = valEl.textContent, shown = readNumber(text), input = document.createElement('input');
    input.className = 'hw-entry';
    input.type = 'text';
    input.inputMode = read || s.min < 0 ? 'text' : 'decimal'; // (a phone's number pad has no minus)
    input.setAttribute('aria-label', msg('hw-controls-value-of',{name:el.getAttribute('aria-label') || ''}));
    input.value = first || text;
    el.appendChild(input);
    input.style.top = valEl.offsetTop - 3 + 'px';
    input.focus({ preventScroll: true });
    if (!first) input.select();
    let over = false;
    const close = keep => {
      if (over) return;
      over = true;
      const typed = keep && input.value !== text, n = !typed ? null : read ? read(input.value, text, el) : readNumber(input.value), back = document.activeElement === input;
      input.remove();
      if (back) el.focus({ preventScroll: true, focusVisible: false });
      if (n == null || !Number.isFinite(n)) return;
      if (read) { move(n, 0.0001); finish(); return; }
      // the readout may show the value scaled (0.62 as 62%): the same power of ten back
      const ratio = shown && s.val ? Math.log10(Math.abs(shown / s.val)) : /%/.test(text) && s.max <= 2 ? 2 : 0, ten = Math.round(ratio);
      move(n / (!s.unit && Math.abs(ratio - ten) < 0.03 ? Math.pow(10, ten) : 1));
      finish();
    };
    input.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') close(true); else if (ev.key === 'Escape') close(false); });
    input.addEventListener('blur', () => close(true));
    for (const type of ['pointerdown', 'click', 'dblclick', 'wheel', 'keyup']) input.addEventListener(type, ev => ev.stopPropagation());
  };
}

/** the hands on every knob and slider under rootEl, and every setting (settingHtml) */
function bindControls(rootEl, onChange, read) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-hw-knob], [data-hw-slider]').forEach(el => bindControl(el, onChange, read));
  rootEl.querySelectorAll('[data-hw-setting]').forEach(el => {
    const o = JSON.parse(el.dataset.hwSetting);
    el.removeAttribute('data-hw-setting');
    attachControl(el, o, { read, format: v => formatValue(v, readSpec({ ...o, min: o.lo, max: o.hi })), update: (v, quiet) => onChange(el, v, { done: !quiet }) });
  });
}

/** A setting in a page that is written as text: a place for the one range, which bindControls puts there.
 *  o: label, name, min, max, step, value, def, unit, valueText, vertical, k, hue, icon, attrs (on the place, which the page is told of) */
function settingHtml(o) {
  const { min = 0, max = 100, step, value, def, unit, valueText, label, name, vertical, k, hue, icon } = o;
  return `<div class="rg-hold" data-hw-setting="${esc(JSON.stringify({ lbl: label, lo: min, hi: max, step, val: value, def, unit, txt: valueText, opts: { name, vertical, k, hue, icon } }))}"${attrsOf(o)}></div>`;
}

/** A setting written as data ({ control, lbl, lo, hi, step, val, def, txt, ... }): the one range (ui/kit/plain.js), put into el and told
 * there what it is. opts.name is its whole name, for a reader; opts.vertical stands it up;
 * opts.k, hue and icon are what it is, when its name does not say (ui/kit/controls.js). host.update(value, quiet): quiet while
 * it moves, not when it is let go. host.format(value, fmt, unit): its readout; host.read(text, shown): a typed one, as a number.
 * el.moves(least, most, now): how far something else takes it, each a share of its length. A setting on a page is this. A knob on a panel is above. */
function attachControl(el, first, host) {
  let spec = first, range = null, moved = null;
  const id = el.dataset.k;
  delete el.dataset.k;
  el.classList.add('rg-hold');
  const say = v => v === spec.val && spec.txt != null ? spec.txt : host.format ? host.format(v, spec.fmt, spec.unit) : String(v) + (spec.unit || '');
  const finish = () => {
    el.classList.remove('is-dragging');
    if (moved == null || !el.isConnected) { moved = null; return; } // (a page that has moved on is not told of it)
    const v = moved;
    moved = null;
    host.update(v, false);
  };
  const draw = () => {
    const o = spec.opts || {}, min = spec.lo, max = spec.hi, curve = curveOf({ ...o, min, max, unit: spec.unit }), label = said(spec.lbl || o.name || '');
    range = root.S88Controls.control({
      id, k: o.k, hue: o.hue, icon: o.icon, label, min, max, step: spec.step, value: spec.val, def: spec.def, up: !!o.vertical, mid: min < 0 && max > 0 ? 0 : undefined,
      curve: curve === 'lin' ? undefined : { to: u => valueAt(u, min, max, curve), from: v => normFor(v, min, max, curve) },
      format: say,
      // (what is typed may lie between two steps: 3/2 on a wheel that turns by ones)
      parse: host.read && (text => {
        const n = host.read(text, range.querySelector('output').textContent, range);
        if (n != null && Number.isFinite(n)) { const v = clamp(n, min, max); el.sees(v); host.update(v, false); }
        return NaN;
      }),
      // (the arrows go on until they are let go. What is typed, or put back, is done at once)
      set(v, gesture) { moved = v; if (/^drag/.test(gesture)) el.classList.add('is-dragging'); host.update(v, true); },
      done: finish,
    });
    if (o.name) { range.setAttribute('aria-label', o.name); range.title = o.name; }
    range.addEventListener('keyup', finish);
    range.addEventListener('blur', finish);
    el.replaceChildren(range);
  };
  el.moves = (least, most, now) => {
    let span = range.querySelector('.rg-way > s');
    if (!span) range.querySelector('.rg-way').append(span = document.createElement('s'));
    span.style.cssText = `left: ${least * 100}%; width: ${(most - least) * 100}%; --now: ${most > least ? (now - least) / (most - least) : 0}`;
  };
  /** something else has moved it */
  el.sees = v => { if (!el.classList.contains('is-dragging')) { spec = { ...spec, val: v, txt: null }; range.sees(v); } };
  const shape = q => JSON.stringify([q.lo, q.hi, q.step, q.lbl, q.opts, q.unit]);
  draw();
  el.updateInfoSpec = next => {
    if (el.classList.contains('is-dragging')) return;
    const same = shape(next) === shape(spec), told = next.val === spec.val && next.txt === spec.txt && Number(range.getAttribute('aria-valuenow')) === +Number(next.val).toFixed(2);
    spec = next;
    if (!same) { const held = el.contains(document.activeElement); draw(); if (held) range.focus({ preventScroll: true }); }
    else if (!told) range.sees(next.val);
  };
}

// A plot's axes run in drawing units. Keep the same scales for drawing and
// taking hold, including descending axes and a decay measured from attack.
function axis(start, end) {
  return {
    at: v => start + v * (end - start),
    take: p => clamp((p - start) / (end - start), 0, 1),
  };
}

function plotLayer(parent, width, height) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'hw-plot');
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.setAttribute('preserveAspectRatio', 'none');
  parent.append(svg);
  return svg;
}

// x and y are either a fixed coordinate or an axis. Read the settings
// back after each command so the tag includes any rounding by the instrument.
function plotGrip(svg, { id, name, point, read, write, text, sweep = false, bounds, step = 0.01 }) {
  const make = (kind, cls, parent) => {
    const el = document.createElementNS(svg.namespaceURI, kind);
    el.setAttribute('class', cls);
    parent.append(el);
    return el;
  };
  const g = make('g', 'hw-grip', svg);
  const reach = make('rect', 'hw-reach', g);
  const dot = make('circle', 'hw-dot', g);
  const tag = make('text', 'hw-tag', svg);
  // Later grips must not cover the readout of an earlier one.
  svg.insertBefore(g, svg.querySelector('.hw-tag'));
  tag.setAttribute('aria-hidden', 'true');
  const set = (key, v) => g.setAttribute(key, String(v));
  set('data-grip', id);
  set('role', 'slider');
  set('tabindex', 0);
  set('aria-label', name);
  set('aria-valuemin', 0);
  set('aria-valuemax', 100);
  let held, timer;
  function place() {
    const [x, y] = point(), [a, b] = read();
    const px = x.at ? x.at(a) : x, py = y.at ? y.at(x.at ? b : a) : y;
    set('transform', 'translate(' + px + ' ' + py + ')');
    set('aria-orientation', x.at ? 'horizontal' : 'vertical');
    if (bounds) {
      const [lo, hi] = bounds();
      set('aria-valuemin', lo);
      set('aria-valuemax', hi);
    }
    set('aria-valuenow', Math.round(a * 10000) / 100);
    const words = text();
    set('aria-valuetext', words);
    if (tag.textContent !== words) tag.textContent = words;
    const m = svg.getScreenCTM();
    if (!m?.a || !m.d) return;
    // Counter the page zoom, including a non-square canvas overlay.
    const scale = 'scale(' + 1 / m.a + ' ' + 1 / m.d + ')';
    reach.setAttribute('transform', scale);
    dot.setAttribute('transform', scale);
    const left = px > svg.viewBox.baseVal.x + svg.viewBox.baseVal.width / 2;
    tag.setAttribute('transform', 'translate(' + px + ' ' + py + ') ' + scale);
    tag.setAttribute('text-anchor', left ? 'end' : 'start');
    tag.setAttribute('x', left ? '-12' : '12');
    tag.setAttribute('y', '4');
  }
  function show() {
    clearTimeout(timer);
    for (const old of svg.querySelectorAll('.hw-tag.is-on')) {
      if (old !== tag) old.classList.remove('is-on');
    }
    tag.classList.add('is-on');
    if (!held) timer = setTimeout(() => tag.classList.remove('is-on'), 950);
  }
  function change(values, key = false) {
    const was = read();
    if (values.some((v, i) => Math.abs(v - was[i]) > 1e-9)) write(...values, key);
    place();
    show();
  }
  // A held arrow can edit several settings (both sides of a ratio).
  // Keep its undo boundary through repeats, even if focus leaves the grip.
  let keys = null;
  const finishKeys = () => {
    if (keys) undoGather(keys.mark);
    keys = null;
  };
  g.addEventListener('keyup', e => { if (keys?.key === e.key) finishKeys(); });
  g.addEventListener('blur', finishKeys);
  g.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (!by && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    e.stopPropagation();
    const v = read(), i = v.length > 1 && /^(ArrowUp|ArrowDown)$/.test(e.key) ? 1 : 0;
    const unit = Array.isArray(step) ? step[i] : step;
    v[i] = by ? clamp(v[i] + by * unit * (e.shiftKey ? .1 : 1), 0, 1) : +(e.key === 'End');
    if (!e.repeat || keys?.key !== e.key) {
      finishKeys();
      keys = { key: e.key, mark: undoMark() };
    }
    change(v, true);
  });
  g.addEventListener('pointerdown', e => {
    if (sweep) return;
    if (e.button || e.isPrimary === false || held) return;
    e.stopPropagation();
    e.preventDefault();
    // Neighbouring points can share part of a finger's reach.
    let best = Infinity, target = g;
    for (const other of svg.querySelectorAll('.hw-grip')) {
      const r = other.querySelector('.hw-reach').getBoundingClientRect();
      const d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      if (d < best) { best = d; target = other; }
    }
    target.takeGrip(e);
  });
  g.takeGrip = e => {
    g.focus({ preventScroll: true });
    g.setPointerCapture(e.pointerId);
    const [x, y] = point(), [a, b] = read();
    held = { id: e.pointerId, x, y, px: x.at?.(a), py: y.at?.(x.at ? b : a),
      last: e, m: svg.getScreenCTM(), mark: undoMark() };
    g.classList.add('is-held');
    show();
  };
  g.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    const { x, y, m, last } = held, fine = e.shiftKey ? 0.1 : 1, v = [];
    if (x.at) v.push(x.take(held.px += fine * (e.clientX - last.clientX) / m.a));
    if (y.at) v.push(y.take(held.py += fine * (e.clientY - last.clientY) / m.d));
    held.last = e;
    change(v);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    g.addEventListener(type, e => {
      if (!held || e.pointerId !== held.id) return;
      if (e.type === 'lostpointercapture' && e.target !== g) return;
      undoGather(held.mark);
      held = null;
      g.classList.remove('is-held');
      show();
    });
  }
  place.announce = on => {
    clearTimeout(timer);
    tag.classList.toggle('is-on', on);
  };
  new ResizeObserver(place).observe(svg);
  place();
  return place;
}

// A filter knee and two ADS contours. Times occupy separate stretches of
// the drawing so even the shortest attack and decay stay distinguishable.
function contourAxes(x, y, w, h, attack) {
  const rise = axis(x + w * .06, x + w * .34);
  const peak = rise.at(attack);
  return { rise, peak, fall: axis(peak + w * .14, peak + w * .4),
    hold: x + w * .90, level: axis(y + h, y) };
}

function curves(svg, plots, get, put, show) {
  const refresh = [];
  for (const { path, box, keys } of plots) {
    const [x, y, w, h] = box, [a, d, s] = keys;
    const handle = (ids, point, label) => {
      refresh.push(plotGrip(svg, {
        id: ids[0], name: msg(label), point, read: () => ids.map(get),
        write: (...values) => {
          const key = values.pop();
          put(Object.fromEntries(ids.map((k, i) => [k, values[i]])), key);
        },
        text: () => ids.map(show).join(' · '),
      }));
    };
    if (!s) {
      const cut = axis(x + w * .1, x + w * .9), peak = axis(y + h * .55, y);
      const height = () => peak.at(d ? get(d) : 0);
      const label = d === 'emphasis' ? 'plot-filter' : 'plot-resonance';
      handle(keys, () => [cut, d ? peak : height()], d ? label : 'plot-cutoff');
      refresh.push(() => {
        const cx = cut.at(get(a)), res = d ? get(d) : 0;
        // Sample both sides of the knee separately so the path passes
        // through the grip even when the peak is narrow.
        const points = [];
        for (let i = -40; i <= 40; ++i) {
          const dx = i * (i < 0 ? cx - x : x + w - cx) / 40;
          const octaves = dx / w * 10;
          const low = .45 * Math.SQRT2 / Math.sqrt(1 + 2 ** (8 * octaves));
          const bump = res * Math.exp(-((octaves / .38) ** 2));
          const mag = low + (1 - low) * bump;
          points.push((cx + dx).toFixed(2) + ' ' + (y + h * (1 - mag)).toFixed(2));
        }
        path.setAttribute('d', 'M' + points.join(' L'));
      });
    } else {
      const shape = () => contourAxes(x, y, w, h, get(a));
      const labels = a === 'atk' ? ['plot-attack', 'plot-decay', 'plot-sustain']
        : a === 'attack' || a === 'fAtk' ? ['plot-filter-attack', 'plot-filter-decay', 'plot-filter-sustain']
        : ['plot-loud-attack', 'plot-loud-decay', 'plot-loud-sustain'];
      handle([a], () => [shape().rise, y], labels[0]);
      handle([d], () => [shape().fall, shape().level.at(get(s))], labels[1]);
      handle([s], () => [shape().hold, shape().level], labels[2]);
      refresh.push(() => {
        const { peak, level, fall, hold } = shape();
        path.setAttribute('d', 'M' + x + ' ' + (y + h) + ' L' + peak + ' ' + y
          + ' L' + fall.at(get(d)) + ' ' + level.at(get(s)) + ' H' + hold
          + ' L' + (x + w) + ' ' + (y + h));
      });
    }
  }
  const draw = () => refresh.forEach(f => f());
  draw();
  return draw;
}

root.S88HwControls = {
  curves, contourAxes,
  axis, plotLayer, plotGrip, specOf, snap,
  SIZES,
  knobAngleFor,
  arcPathFor,
  normFor,
  valueAt,
  formatValue,
  readNumber,
  renderKnobHtml,
  renderSliderHtml,
  renderToggleHtml,
  updateKnobElement,
  updateMod,
  settingHtml,
  attachControl,
  bindControl, bindControls,
  bindKnobs: bindControls,
  setUndo,
};
})(typeof window !== 'undefined' ? window : globalThis);
