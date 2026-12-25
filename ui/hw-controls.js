// STELLATE 88: the panel controls (ui/hw-controls.js, ui/hw-controls.css): the knob, the slider, the toggle, the
// spinner and the patch jack, one drawing of each, in every rack, room and SPL panel. docs/HIG.md, "The Studio's
// knobs and sliders", says when to use which. Exports window.S88HwControls; the builders are strings and run in Node.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A skin is colours alone: every panel has the same controls. cap and ptr: the knob or fader cap and the line on it;
// arc: the value; track: the travel; rim: the 1 px line round a cap; tick: scale marks; ink and label: words.
// (toggleStyle: the older name of a toggle's shape, kept as a class.)
const SKINS = {
  master: {
    id: 'master', name: 'S88-MASTER', subtitle: 'Cream panel', toggleStyle: 'bat',
    faceBg: '#F5F2E8', panelBg: '#E6E0D0', cap: '#1C1D20', ptr: '#FFFFFF', rim: '#111111', arc: '#E52521',
    track: '#BEB6A2', tick: '#857D6B', led: '#1D5BFF', ink: '#111111', label: '#111111', nut: '#8E949E',
  },
  dfam: {
    id: 'dfam', name: 'DRUM-88', subtitle: 'Black panel', toggleStyle: 'bat',
    faceBg: '#1A1C20', panelBg: '#252930', cap: '#E9E6DC', ptr: '#111111', rim: '#000000', arc: '#E52521',
    track: '#474C57', tick: '#8A909C', led: '#E52521', ink: '#F4F1EA', label: '#E4E6EC', nut: '#A0A6B0',
  },
  subh: {
    id: 'subh', name: 'POLY-SUB 88', subtitle: 'Blue panel', toggleStyle: 'slide',
    faceBg: '#0F213D', panelBg: '#173056', cap: '#E6EEF6', ptr: '#0F213D', rim: '#050B14', arc: '#00C2FF',
    track: '#345786', tick: '#7FA6CF', led: '#FFB800', ink: '#F0F6FC', label: '#CBE8FA', nut: '#8AB4D8',
  },
  m32: {
    id: 'm32', name: 'MONO-32', subtitle: 'Brown panel', toggleStyle: 'rocker',
    faceBg: '#25211D', panelBg: '#332D27', cap: '#EBE4D8', ptr: '#1A1613', rim: '#000000', arc: '#F07C00',
    track: '#5A4F45', tick: '#9C8F80', led: '#00A859', ink: '#F5EFE6', label: '#EFE7DA', nut: '#ABA194',
  },
  acid303: {
    id: 'acid303', name: 'ACID BOX', subtitle: 'Silver panel', toggleStyle: 'slide',
    faceBg: '#E0E3E8', panelBg: '#CCD1D9', cap: '#1F2229', ptr: '#FFFFFF', rim: '#111111', arc: '#1D5BFF',
    track: '#9CA5B4', tick: '#6B7482', led: '#FFB800', ink: '#111111', label: '#111111', nut: '#5D6573',
  },
  tr808: {
    id: 'tr808', name: 'BOOM BOX', subtitle: 'Graphite panel', toggleStyle: 'rocker',
    faceBg: '#1D1E22', panelBg: '#292B31', cap: '#F5F1E3', ptr: '#111111', rim: '#000000', arc: '#F07C00',
    track: '#4B4F5B', tick: '#8F939E', led: '#FFB800', ink: '#F5F1E3', label: '#F5F1E3', nut: '#8A8E99',
  },
};
// the page's own colours, whatever its theme: a control on a card rather than a faceplate
const STUDIO = {
  id: 'studio', name: 'STUDIO', subtitle: 'The page', toggleStyle: 'bat',
  faceBg: 'var(--surf)', panelBg: 'var(--rec)', cap: 'var(--ink)', ptr: 'var(--surf)', rim: 'var(--ink)', arc: 'var(--amber)',
  track: 'var(--line)', tick: 'var(--mut)', led: 'var(--amber)', ink: 'var(--ink)', label: 'var(--ink)', nut: 'var(--mut)',
};

// Three sizes: sm a trim or a step, md the standard, lg the one main control of a panel. px the picture's side, ring the
// value's radius and w its width, cap the knob's radius, ptr its pointer's width, tick a stepped position's.
const SIZES = {
  sm: { px: 34, ring: 13.5, w: 3, cap: 10, ptr: 2.5, tick: 2 },
  md: { px: 48, ring: 20, w: 3, cap: 15.5, ptr: 3, tick: 2.5 },
  lg: { px: 68, ring: 29, w: 4, cap: 23, ptr: 4, tick: 3 },
};
const SWEEP = 270, FROM = -135; // 7:30 to 4:30

function getSkin(skinId) {
  return SKINS[skinId] || (skinId === 'studio' ? STUDIO : SKINS.m32);
}
const skinCss = sk => `.hw-skin-${sk.id}{--k-cap:${sk.cap};--k-ptr:${sk.ptr || sk.ink};--k-rim:${sk.rim || '#000000'};--k-acc:${sk.arc};--k-trk:${sk.track};--k-tick:${sk.tick};--k-ink:${sk.ink};--k-lbl:${sk.label}}`;
if (typeof document !== 'undefined' && document.head) {
  const st = document.createElement('style');
  st.id = 'hw-skins';
  st.textContent = [STUDIO, ...Object.values(SKINS)].map(skinCss).join('\n');
  document.head.appendChild(st);
}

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
  const skin = getSkin(o.skin), size = SIZES[o.size] ? o.size : 'md', label = o.label != null ? String(o.label) : '';
  const text = o.valueText != null ? String(o.valueText) : formatValue(s.val, s);
  const style = (o.accent ? `--k-acc:${esc(o.accent)};` : '') + (o.style || '');
  return { label, text, size, open: `<div class="hw-ctl ${cls} hw-sz-${size} hw-skin-${skin.id}${o.cls ? ' ' + o.cls : ''}" role="slider" tabindex="${o.disabled ? -1 : 0}" aria-label="${esc(o.name || label)}"${kind === 'slider' ? ` aria-orientation="${o.vertical === false ? 'horizontal' : 'vertical'}"` : ''} aria-valuemin="${s.min}" aria-valuemax="${s.max}" aria-valuenow="${s.val}" aria-valuetext="${esc(text)}"${o.disabled ? ' aria-disabled="true"' : ''} data-hw-${kind}="1" data-hw-skin="${skin.id}" data-hw-size="${size}" data-hw-min="${s.min}" data-hw-max="${s.max}" data-hw-step="${s.step}"${o.fine ? ` data-hw-fine="${o.fine}"` : ''} data-hw-def="${s.def}" data-hw-bipolar="${s.bipolar ? '1' : '0'}" data-hw-curve="${s.curve}" data-hw-notches="${s.notches}" data-hw-unit="${esc(s.unit)}"${style ? ` style="${style}"` : ''} title="${esc(o.tip || o.name || label)}. Drag; Shift is fine. Double-click resets. Type a value."${attrsOf(o)}>` };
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
  return `${t.open}<span class="hw-lbl hw-knob-lbl">${esc(t.label)}</span><svg class="hw-knob-svg" viewBox="0 0 ${g.px} ${g.px}" width="${g.px}" height="${g.px}" aria-hidden="true"><path class="hw-knob-track" d="${track}" stroke-width="${width}"/><path class="hw-knob-arc" d="${valuePath(g, s, u)}" stroke-width="${width}"/>${s.bipolar ? `<path class="hw-knob-zero" d="${spoke(c, g.ring - g.w / 2, c, angle(s.origin))}"/>` : ''}${m ? `<path class="hw-knob-mod" d="${arcPathFor(c, c, c - 1.5, angle(m.lo), angle(m.hi))}"/><circle class="hw-knob-now" r="2.5" cx="${dot.x.toFixed(2)}" cy="${dot.y.toFixed(2)}"/>` : ''}<circle class="hw-knob-cap" cx="${c}" cy="${c}" r="${g.cap}"/><g class="hw-knob-rotor" transform="rotate(${angle(u).toFixed(1)} ${c} ${c})"><path class="hw-knob-ptr" d="M${c},${(c - g.cap * 0.2).toFixed(1)}V${(c - g.cap + 1).toFixed(1)}" stroke-width="${g.ptr}"/></g></svg><span class="hw-val hw-knob-val">${esc(t.text)}</span></div>`;
}

/** where a slider's fill lies, from its origin to the value */
const fillStyle = (origin, u) => `--p:${u.toFixed(4)};--a:${Math.min(origin, u).toFixed(4)};--n:${Math.abs(u - origin).toFixed(4)}`;

/** the scale: marks at every tenth (a stepped slider's own places), the ends and the middle or zero long */
function scalePath(s, size, vertical) {
  const n = s.notches ? s.notches - 1 : size === 'sm' ? 0 : 10, at = new Set(s.bipolar ? [0, 1, s.origin] : s.notches ? [0, 1] : [0, 1, 0.5]);
  const line = (u, a, b) => { const p = (100 * (vertical ? 1 - u : u)).toFixed(2); return vertical ? `M${a} ${p}H${b}M${100 - b} ${p}H${100 - a}` : `M${p} ${a}V${b}M${p} ${100 - b}V${100 - a}`; };
  let d = '';
  for (let i = 0; i <= n && n; i++) if (![...at].some(q => Math.abs(q - i / n) < 0.02)) d += line(i / n, 14, 34);
  for (const u of at) d += line(u, 0, 34);
  return d;
}

/** a slider: the knob's options, vertical (false: across) and length (px; an across one fills its box) */
function renderSliderHtml(opts) {
  if (opts && opts.part && PT() && opts.vertical !== false) return rendered('slider', opts);
  const o = opts || {}, s = readSpec(o), vertical = o.vertical !== false, len = o.length ? `--sl-len:${Number(o.length)}px;` : '';
  const u = normFor(s.val, s.min, s.max, s.curve), t = openTag('slider', Object.assign({}, o, { style: len + fillStyle(s.origin, u) }), s, vertical ? 'hw-slider hw-sl-v' : 'hw-slider hw-sl-h'), m = o.mod;
  return `${t.open}<span class="hw-lbl hw-sl-lbl">${esc(t.label)}</span><span class="hw-sl-body"><span class="hw-sl-rail"><svg class="hw-sl-marks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${scalePath(s, t.size, vertical)}"/></svg><span class="hw-sl-slot"></span><span class="hw-sl-fill"></span>${m ? `<span class="hw-sl-mod" style="--a:${m.lo};--n:${m.hi - m.lo}"></span>` : ''}<span class="hw-sl-cap"></span></span></span><span class="hw-val hw-sl-val">${esc(t.text)}</span></div>`;
}

/** a switch of two states: a short slot with its cap at one end */
function renderToggleHtml(opts) {
  if (opts && opts.part && PT()) return PT().toggle(opts);
  const o = opts || {}, skin = getSkin(o.skin), isOn = !!o.on, label = o.label != null ? String(o.label) : '';
  const text = o.valueText != null ? String(o.valueText) : (isOn ? (o.onLabel ?? 'ON') : (o.offLabel ?? 'OFF'));
  return `<button type="button" class="hw-toggle hw-tog-${o.style || skin.toggleStyle || 'bat'} hw-skin-${skin.id}${isOn ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}" aria-pressed="${isOn}"${o.name ? ` aria-label="${esc(o.name)}: ${esc(text)}"` : ''} title="${esc(label)}: ${esc(text)}"${attrsOf(o)}><span class="hw-lbl hw-tog-lbl">${esc(label)}</span><span class="hw-tog-body"><span class="hw-tog-cap"></span></span><span class="hw-val hw-tog-val">${esc(text)}</span></button>`;
}

function renderJackHtml(opts) {
  const o = opts || {};
  const skin = getSkin(o.skin);
  const sig = o.sig || 'cv';
  const col = sig === 'audio' ? '#E52521' : (sig === 'trig' ? '#00C2FF' : '#FFB800');
  const ring = o.patched ? col : skin.nut;
  return `<svg class="hw-jack-svg er-jack-socket" viewBox="0 0 18 18" width="14" height="14" aria-hidden="true">
    <polygon points="9,1 16,5 16,13 9,17 2,13 2,5" fill="${ring}" stroke="#000000" stroke-width="1.6"/>
    <circle cx="9" cy="9" r="5" fill="${col}" stroke="#000000" stroke-width="1.1"/>
    <circle cx="9" cy="9" r="2.6" fill="#0B0C0E"/>
  </svg>`;
}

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
    if (!changed) mark = root.S88Doc?.mark?.();
    changed = true;
    put(v, false);
  };
  const finish = () => { clearTimeout(rest); if (changed) { changed = false; put(specOf(el).val, true); root.S88Doc?.gather?.(mark); } };
  // a move by part of the travel, never less than a step
  const nudge = (dir, part, fine) => {
    const s = specOf(el), u = normFor(s.val, s.min, s.max, s.curve);
    if (fine && s.fine) { move(s.val + dir * s.fine, s.fine); return; }
    let v = fine || s.notches ? s.val + dir * s.step : valueAt(u + dir * part, s.min, s.max, s.curve);
    if (Math.abs(v - s.val) < s.step) v = s.val + dir * s.step;
    move(v);
  };

  let tapAt = -1e9;
  el.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || off() || ev.target.closest?.('.hw-entry') || el.classList.contains('is-dragging')) return;
    ev.preventDefault();
    ev.stopPropagation();
    finish();
    el.focus({ preventScroll: true, focusVisible: false });
    const s = specOf(el), slider = !!el.dataset.hwSlider, across = el.classList.contains('hw-sl-h');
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
      if (up.pointerId !== ev.pointerId) return;
      el.classList.remove('is-dragging');
      if (typeof lock === 'function') lock();
      for (const [type, fn] of ends) el.removeEventListener(type, fn);
      if (far < 3 && up.type === 'pointerup') {
        tapAt = twice ? -1e9 : up.timeStamp;
        if (onValue) openEntry();
        else if (twice) move(s.def);
      }
      finish();
    };
    const ends = [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['lostpointercapture', onUp]];
    for (const [type, fn] of ends) el.addEventListener(type, fn);
  });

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

/** the hands on every knob and slider under rootEl */
function bindControls(rootEl, onChange, read) {
  if (rootEl) rootEl.querySelectorAll('[data-hw-knob], [data-hw-slider]').forEach(el => bindControl(el, onChange, read));
}

/** A knob or slider written as data ({ control, lbl, lo, hi, step, val, ... }): draws it into el and gives it hands.
 * host.update(value, quiet): quiet while it moves, not when it is let go. host.format(value, fmt, unit): its readout. */
function attachControl(el, first, host) {
  let spec = first;
  const draw = () => {
    const box = document.createElement('div'), o = Object.assign({}, spec.opts, { label: spec.lbl, min: spec.lo, max: spec.hi, step: spec.step, value: spec.val, def: spec.def, unit: spec.unit, valueText: spec.txt });
    box.innerHTML = spec.control === 'slider' ? renderSliderHtml(o) : renderKnobHtml(o);
    const made = box.firstChild;
    for (const a of [...made.attributes]) if (a.name !== 'class') el.setAttribute(a.name, a.value);
    el.classList.add(...made.classList);
    el.replaceChildren(...made.childNodes);
  };
  const shape = q => JSON.stringify([q.lo, q.hi, q.step, q.lbl, q.opts, q.unit, q.control]);
  draw();
  bindControl(el, (_, v, { done }) => { host.update(v, !done); return host.format && spec.fmt ? host.format(v, spec.fmt, spec.unit) : null; });
  el.updateInfoSpec = next => {
    const same = shape(next) === shape(spec);
    spec = next;
    if (el.classList.contains('is-dragging')) return;
    if (same) { el.dataset.hwDef = String(next.def); updateKnobElement(el, next.val, next.txt); } else draw();
  };
}

function renderSpinnerHtml(opts) {
  const o = opts || {};
  const skin = getSkin(o.skin);
  const optsList = Array.isArray(o.options) && o.options.length ? o.options.map(String) : ['A', 'B', 'C'];
  const n = optsList.length;
  const idx = ((Math.round(Number(o.index) || 0) % n) + n) % n;
  const curTxt = optsList[idx];
  const ledLimit = Number(o.ledLimit) > 0 ? Number(o.ledLimit) : 4;
  const useLeds = n <= ledLimit;
  const label = o.label != null ? String(o.label) : '';
  const inlineCls = o.inline ? ' hw-spin-inline' : '';
  const dataAttrs = [];
  if (o.attrs) {
    for (const [k, v] of Object.entries(o.attrs)) dataAttrs.push(` ${k}="${esc(v)}"`);
  }
  const cls = `hw-spinner ${useLeds ? 'hw-spin-leds' : 'hw-spin-readout'}${inlineCls} hw-skin-${skin.id}${o.cls ? ' ' + o.cls : ''}`;
  const commonAttrs = `data-hw-spinner="1" data-hw-spin-mode="${useLeds ? 'leds' : 'readout'}" data-hw-spin-idx="${idx}" data-hw-spin-opts="${esc(JSON.stringify(optsList))}" data-hw-skin="${skin.id}" aria-label="${esc(label ? (o.name || label) + ': ' + curTxt : curTxt)}" title="${esc(label ? label + ': ' + curTxt : curTxt)} (click to cycle)"${dataAttrs.join('')}`;

  if (useLeds) {
    const rows = optsList.map((opt, i) => {
      const on = i === idx;
      const optStyle = on ? `border-color:${skin.arc};color:${skin.ink}` : `color:${skin.label}`;
      return `<span class="hw-spin-opt${on ? ' is-active' : ''}" data-hw-opt-idx="${i}" style="${optStyle}"><span class="hw-led${on ? ' on' : ''}" style="${on ? 'background:' + skin.led : ''}"></span><span class="hw-spin-opt-txt">${esc(opt)}</span></span>`;
    }).join('');
    return `<button type="button" class="${cls}" ${commonAttrs}>
      ${label ? `<span class="hw-spin-lbl" style="color:${skin.label}">${esc(label)}</span>` : ''}
      <span class="hw-spin-opts">${rows}</span>
    </button>`;
  }

  return `<button type="button" class="${cls}" ${commonAttrs}>
    ${label ? `<span class="hw-spin-lbl" style="color:${skin.label}">${esc(label)}</span>` : ''}
    <span class="hw-spin-screen" style="border-color:${skin.arc}"><span class="hw-spin-val">${esc(curTxt)}</span><span class="hw-spin-idx" style="color:${skin.arc}">${idx + 1}/${n}</span></span>
  </button>`;
}

function stepSpinnerElement(el, onChange) {
  if (!el) return;
  let optsList = [];
  try { optsList = JSON.parse(el.dataset.hwSpinOpts || '[]'); } catch (_) { optsList = []; }
  if (!Array.isArray(optsList) || !optsList.length) return;
  const n = optsList.length;
  const curIdx = Number(el.dataset.hwSpinIdx || 0);
  const nextIdx = ((curIdx + 1) % n + n) % n;
  const nextTxt = String(optsList[nextIdx]);
  const skin = getSkin(el.dataset.hwSkin);
  const mode = el.dataset.hwSpinMode || (n <= 4 ? 'leds' : 'readout');
  const lbl = el.querySelector('.hw-spin-lbl')?.textContent || '';

  el.dataset.hwSpinIdx = String(nextIdx);
  el.setAttribute('aria-label', lbl ? `${lbl}: ${nextTxt}` : nextTxt);
  el.setAttribute('title', msg('hw-controls-click-to-cycle',{choice:lbl ? lbl + ': ' + nextTxt : nextTxt}));

  if (mode === 'leds') {
    el.querySelectorAll('.hw-spin-opt').forEach(optEl => {
      const on = Number(optEl.dataset.hwOptIdx) === nextIdx;
      optEl.classList.toggle('is-active', on);
      optEl.style.borderColor = on ? skin.arc : 'transparent';
      optEl.style.color = on ? skin.ink : skin.label;
      const led = optEl.querySelector('.hw-led');
      if (led) {
        led.classList.toggle('on', on);
        led.style.background = on ? skin.led : '';
      }
    });
  } else {
    const valEl = el.querySelector('.hw-spin-val');
    const idxEl = el.querySelector('.hw-spin-idx');
    if (valEl) valEl.textContent = nextTxt;
    if (idxEl) idxEl.textContent = `${nextIdx + 1}/${n}`;
  }

  if (onChange) onChange(el, nextIdx, nextTxt);
}

function bindSpinners(rootEl, onChange) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-hw-spinner]').forEach(el => {
    if (el._hwSpinBound) return;
    el._hwSpinBound = true;
    el.addEventListener('click', ev => {
      ev.stopPropagation();
      stepSpinnerElement(el, onChange);
    });
  });
}

root.S88HwControls = {
  SKINS,
  SIZES,
  getSkin,
  knobAngleFor,
  arcPathFor,
  normFor,
  valueAt,
  formatValue,
  readNumber,
  renderKnobHtml,
  renderSliderHtml,
  renderToggleHtml,
  renderSpinnerHtml,
  renderJackHtml,
  updateKnobElement,
  updateMod,
  stepSpinnerElement,
  attachControl,
  bindControls,
  bindKnobs: bindControls,
  bindSpinners,
};
})(typeof window !== 'undefined' ? window : globalThis);
