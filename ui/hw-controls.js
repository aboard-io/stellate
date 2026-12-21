// STELLATE 88 — Adaptive Hardware Controls Library (ui/hw-controls.js)
// Reusable boutique analog rotary knobs, mechanical bat/slide/rocker toggle switches,
// and machined hex-nut Eurorack patch jacks that adapt per modular device skin.
// Exports window.S88HwControls. Pure builders are 100% unit-testable in Node.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 6 distinct industrial hardware skins — zero gradients, crisp vector geometry
const SKINS = {
  master: {
    id: 'master',
    name: 'S88-MASTER',
    subtitle: 'Console Fluted · Bat Switch',
    knobStyle: 'console',
    toggleStyle: 'bat',
    faceBg: '#F5F2E8',
    panelBg: '#E6E0D0',
    cap: '#202226',
    skirt: '#D8D1C0',
    inlay: '#F5F2E8',
    ptr: '#E52521',
    arc: '#E52521',
    track: '#C8C1AE',
    tick: '#111111',
    ring: '#111111',
    led: '#1D5BFF',
    ink: '#111111',
    label: '#111111',
    nut: '#8E949E',
  },
  dfam: {
    id: 'dfam',
    name: 'DRUM-88',
    subtitle: 'Knurled Bakelite · Bat Switch',
    knobStyle: 'knurled',
    toggleStyle: 'bat',
    faceBg: '#1A1C20',
    panelBg: '#252930',
    cap: '#111215',
    skirt: '#2E323A',
    inlay: '#1D2025',
    ptr: '#FFB800',
    arc: '#E52521',
    track: '#3A3E48',
    tick: '#C9CCD4',
    ring: '#000000',
    led: '#E52521',
    ink: '#F4F1EA',
    label: '#E4E6EC',
    nut: '#A0A6B0',
  },
  subh: {
    id: 'subh',
    name: 'POLY-SUB 88',
    subtitle: 'Vernier Detent · Slide Switch',
    knobStyle: 'vernier',
    toggleStyle: 'slide',
    faceBg: '#0F213D',
    panelBg: '#173056',
    cap: '#0A1629',
    skirt: '#234678',
    inlay: '#102442',
    ptr: '#00C2FF',
    arc: '#00C2FF',
    track: '#25436E',
    tick: '#99D5F2',
    ring: '#050B14',
    led: '#FFB800',
    ink: '#F0F6FC',
    label: '#CBE8FA',
    nut: '#8AB4D8',
  },
  m32: {
    id: 'm32',
    name: 'MONO-32',
    subtitle: 'Fluted Vintage · Rocker Switch',
    knobStyle: 'bakelite',
    toggleStyle: 'rocker',
    faceBg: '#25211D',
    panelBg: '#332D27',
    cap: '#141210',
    skirt: '#2B2520',
    inlay: '#CFC8BC',
    ptr: '#F07C00',
    arc: '#F07C00',
    track: '#4B423A',
    tick: '#D8CFC2',
    ring: '#000000',
    led: '#00A859',
    ink: '#F5EFE6',
    label: '#EFE7DA',
    nut: '#ABA194',
  },
  acid303: {
    id: 'acid303',
    name: 'ACID BOX',
    subtitle: 'Stepped Silver · Slide Switch',
    knobStyle: 'acid',
    toggleStyle: 'slide',
    faceBg: '#E0E3E8',
    panelBg: '#CCD1D9',
    cap: '#23262E',
    skirt: '#1D5BFF',
    inlay: '#E8EBF0',
    ptr: '#1D5BFF',
    arc: '#1D5BFF',
    track: '#A8B0BD',
    tick: '#111111',
    ring: '#111111',
    led: '#FFB800',
    ink: '#111111',
    label: '#111111',
    nut: '#5D6573',
  },
  tr808: {
    id: 'tr808',
    name: 'BOOM BOX',
    subtitle: 'Rhythm Dome · Rocker Switch',
    knobStyle: 'rhythm',
    toggleStyle: 'rocker',
    faceBg: '#1D1E22',
    panelBg: '#292B31',
    cap: '#151619',
    skirt: '#373A42',
    inlay: '#E52521',
    ptr: '#F5F1E3',
    arc: '#F07C00',
    track: '#3D404A',
    tick: '#D6D2C7',
    ring: '#000000',
    led: '#FFB800',
    ink: '#F5F1E3',
    label: '#F5F1E3',
    nut: '#8A8E99',
  },
};

const SIZES = {
  sm: { px: 40, cx: 20, cy: 20, rArc: 17, rTick0: 14.5, rTick1: 17.5, rSkirt: 12.5, rCap: 10, rInlay: 5.2, stroke: 2.2 },
  md: { px: 54, cx: 27, cy: 27, rArc: 23, rTick0: 19.5, rTick1: 23.5, rSkirt: 16.5, rCap: 13.5, rInlay: 7, stroke: 2.6 },
  lg: { px: 68, cx: 34, cy: 34, rArc: 29, rTick0: 25, rTick1: 29.8, rSkirt: 21, rCap: 17.2, rInlay: 9, stroke: 3.0 },
};

function getSkin(skinId) {
  return SKINS[skinId] || SKINS.m32;
}

function normFor(val, min, max) {
  return clamp((Number(val) - Number(min)) / Math.max(0.0001, Number(max) - Number(min)), 0, 1);
}

// -135 deg (7:30) to +135 deg (4:30)
function knobAngleFor(val, min, max) {
  return -135 + normFor(val, min, max) * 270;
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

// Build distinct scalloped/knurled/stepped rotor SVG geometry for each device skin
function buildRotorSvg(skin, g) {
  const { cx, cy, rSkirt, rCap, rInlay } = g;
  const parts = [];
  const style = skin.knobStyle;

  if (style === 'bakelite') {
    // Classic 8-scallop fluted vintage cap + metallic inlay disc
    const lobes = 8;
    const pts = [];
    for (let i = 0; i < lobes * 2; i++) {
      const rr = (i % 2 === 0) ? rSkirt : (rSkirt - 2.3);
      const p = polar(cx, cy, rr, (i * 360) / (lobes * 2));
      pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    parts.push(`<polygon points="${pts.join(' ')}" fill="${skin.cap}" stroke="${skin.ring}" stroke-width="1.6"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rCap * 0.88}" fill="${skin.skirt}" stroke="${skin.ring}" stroke-width="1.1"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rInlay}" fill="${skin.inlay}" stroke="${skin.ring}" stroke-width="1.2"/>`);
  } else if (style === 'knurled') {
    // Heavy industrial knurled percussion dial (12 flat notches)
    const teeth = 12;
    const pts = [];
    for (let i = 0; i < teeth * 2; i++) {
      const rr = (i % 2 === 0) ? rSkirt : (rSkirt - 1.9);
      const p = polar(cx, cy, rr, (i * 360) / (teeth * 2));
      pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    parts.push(`<polygon points="${pts.join(' ')}" fill="${skin.skirt}" stroke="${skin.ring}" stroke-width="1.6"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rCap}" fill="${skin.cap}" stroke="${skin.ring}" stroke-width="1.4"/>`);
    parts.push(`<rect x="${(cx - rInlay * 0.7).toFixed(1)}" y="${(cy - rInlay * 0.7).toFixed(1)}" width="${(rInlay * 1.4).toFixed(1)}" height="${(rInlay * 1.4).toFixed(1)}" fill="${skin.inlay}" stroke="${skin.ptr}" stroke-width="1"/>`);
  } else if (style === 'vernier') {
    // Prussian blueprint precision dial with crosshair index & stepped collar
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rSkirt}" fill="${skin.skirt}" stroke="${skin.ring}" stroke-width="1.5"/>`);
    for (let i = 0; i < 6; i++) {
      const p0 = polar(cx, cy, rCap + 0.6, i * 60);
      const p1 = polar(cx, cy, rSkirt - 0.8, i * 60);
      parts.push(`<line x1="${p0.x.toFixed(1)}" y1="${p0.y.toFixed(1)}" x2="${p1.x.toFixed(1)}" y2="${p1.y.toFixed(1)}" stroke="${skin.tick}" stroke-width="1.1"/>`);
    }
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rCap}" fill="${skin.cap}" stroke="${skin.ptr}" stroke-width="1.4"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(rInlay * 0.75).toFixed(1)}" fill="${skin.inlay}" stroke="${skin.tick}" stroke-width="1"/>`);
  } else if (style === 'console') {
    // Swiss cream console knob with crisp octagonal outer bezel
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const p = polar(cx, cy, rSkirt, i * 45 + 22.5);
      pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    parts.push(`<polygon points="${pts.join(' ')}" fill="${skin.skirt}" stroke="${skin.ring}" stroke-width="1.5"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rCap}" fill="${skin.cap}" stroke="${skin.ring}" stroke-width="1.4"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(rInlay * 0.7).toFixed(1)}" fill="${skin.inlay}" stroke="${skin.ring}" stroke-width="1"/>`);
  } else if (style === 'acid') {
    // Brushed silver stepped acid knob with vivid cobalt collar
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rSkirt}" fill="${skin.skirt}" stroke="${skin.ring}" stroke-width="1.5"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rCap}" fill="${skin.cap}" stroke="${skin.ring}" stroke-width="1.4"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(rInlay * 0.92).toFixed(1)}" fill="${skin.inlay}" stroke="${skin.ring}" stroke-width="1.1"/>`);
  } else {
    // Rhythm dome (BOOM BOX): dark graphite skirt + crisp colored cap insert
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rSkirt}" fill="${skin.skirt}" stroke="${skin.ring}" stroke-width="1.5"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rCap}" fill="${skin.cap}" stroke="${skin.ring}" stroke-width="1.4"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(rInlay * 0.85).toFixed(1)}" fill="${skin.inlay}" stroke="${skin.ring}" stroke-width="1.1"/>`);
  }

  // Crisp pointer needle pointing straight UP (rotated by rotor angle)
  const pyTop = cy - rSkirt + 1.0;
  const pyBot = cy - rInlay * 0.35;
  parts.push(`<line x1="${cx}" y1="${pyBot.toFixed(1)}" x2="${cx}" y2="${pyTop.toFixed(1)}" stroke="${skin.ptr}" stroke-width="${Math.max(2, g.stroke - 0.3).toFixed(1)}" stroke-linecap="square"/>`);
  return parts.join('');
}

function buildTicksSvg(skin, g, min, max, step, stepped) {
  const { cx, cy, rTick0, rTick1 } = g;
  const totalSteps = Math.round((max - min) / Math.max(0.0001, step));
  const count = (stepped && totalSteps >= 2 && totalSteps <= 16) ? (totalSteps + 1) : 11;
  const ticks = [];
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const deg = -135 + u * 270;
    const isEnd = (i === 0 || i === count - 1 || (count === 11 && i === 5));
    const p0 = polar(cx, cy, isEnd ? (rTick0 - 1.2) : rTick0, deg);
    const p1 = polar(cx, cy, rTick1, deg);
    ticks.push(`<line x1="${p0.x.toFixed(1)}" y1="${p0.y.toFixed(1)}" x2="${p1.x.toFixed(1)}" y2="${p1.y.toFixed(1)}" stroke="${skin.tick}" stroke-width="${isEnd ? '1.6' : '1.0'}"/>`);
  }
  return ticks.join('');
}

function renderKnobHtml(opts) {
  const o = opts || {};
  const skin = getSkin(o.skin);
  const sz = SIZES[o.size] || SIZES.md;
  const min = Number(o.min ?? 0);
  const max = Number(o.max ?? 100);
  const step = Number(o.step ?? 1);
  const val = clamp(Number(o.value ?? o.def ?? min), min, max);
  const def = Number(o.def ?? val);
  const label = o.label != null ? String(o.label) : '';
  const valTxt = o.valueText != null ? String(o.valueText) : String(val);
  const angle = knobAngleFor(val, min, max);
  const isBipolar = min < 0 && max > 0;
  const trackD = arcPathFor(sz.cx, sz.cy, sz.rArc, -135, 135);
  const arcStart = isBipolar ? 0 : -135;
  const arcD = arcPathFor(sz.cx, sz.cy, sz.rArc, arcStart, angle);
  const dataAttrs = [];
  if (o.attrs) {
    for (const [k, v] of Object.entries(o.attrs)) dataAttrs.push(` ${k}="${esc(v)}"`);
  }
  const stepped = !!o.stepped || (step === 1 && (max - min) >= 2 && (max - min) <= 15);
  const accent = o.accent ? esc(o.accent) : skin.arc;
  const rotorSkin = o.accent ? Object.assign({}, skin, { ptr: o.accent, inlay: o.accent }) : skin;
  const cls = `hw-knob hw-sz-${o.size || 'md'} hw-skin-${skin.id}${o.cls ? ' ' + o.cls : ''}`;

  return `<div class="${cls}" role="slider" tabindex="0" aria-label="${esc(label)}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${val}" data-hw-knob="1" data-hw-skin="${skin.id}" data-hw-size="${o.size || 'md'}" data-hw-min="${min}" data-hw-max="${max}" data-hw-step="${step}" data-hw-def="${def}" data-hw-bipolar="${isBipolar ? '1' : '0'}" title="${esc(label)}: ${esc(valTxt)} — drag up/down or left/right (Shift: fine, dbl-click: reset)"${dataAttrs.join('')}>
    ${label ? `<span class="hw-knob-lbl" style="color:${skin.label}">${esc(label)}</span>` : ''}
    <svg class="hw-knob-svg" viewBox="0 0 ${sz.px} ${sz.px}" width="${sz.px}" height="${sz.px}" aria-hidden="true">
      ${buildTicksSvg(skin, sz, min, max, step, stepped)}
      <path class="hw-knob-track" d="${trackD}" fill="none" stroke="${skin.track}" stroke-width="${sz.stroke}" stroke-linecap="butt"/>
      <path class="hw-knob-arc" d="${arcD}" fill="none" stroke="${accent}" stroke-width="${sz.stroke}" stroke-linecap="butt"/>
      <g class="hw-knob-rotor" transform="rotate(${angle.toFixed(1)} ${sz.cx} ${sz.cy})">${buildRotorSvg(rotorSkin, sz)}</g>
    </svg>
    <span class="hw-knob-val" style="color:${skin.ink}">${esc(valTxt)}</span>
  </div>`;
}

function renderToggleHtml(opts) {
  const o = opts || {};
  const skin = getSkin(o.skin);
  const style = o.style || skin.toggleStyle || 'bat';
  const isOn = !!o.on;
  const label = o.label != null ? String(o.label) : '';
  const offLbl = o.offLabel != null ? String(o.offLabel) : 'OFF';
  const onLbl = o.onLabel != null ? String(o.onLabel) : 'ON';
  const stateTxt = o.valueText != null ? String(o.valueText) : (isOn ? onLbl : offLbl);
  const dataAttrs = [];
  if (o.attrs) {
    for (const [k, v] of Object.entries(o.attrs)) dataAttrs.push(` ${k}="${esc(v)}"`);
  }
  let swSvg = '';
  if (style === 'bat') {
    // Classic metallic bat-handle toggle switch with hex nut bezel
    const tipY = isOn ? 5 : 27;
    swSvg = `<svg class="hw-tog-svg" viewBox="0 0 28 32" width="24" height="28" aria-hidden="true">
      <polygon points="14,7 22,11.5 22,20.5 14,25 6,20.5 6,11.5" fill="${skin.nut}" stroke="#000000" stroke-width="1.6"/>
      <rect x="10" y="12" width="8" height="8" fill="#14161A" stroke="#000000" stroke-width="1.2"/>
      <line x1="14" y1="16" x2="14" y2="${tipY}" stroke="#E5E9F0" stroke-width="5.2" stroke-linecap="square"/>
      <line x1="14" y1="16" x2="14" y2="${tipY}" stroke="#000000" stroke-width="1.2" stroke-linecap="square"/>
      <rect x="10.5" y="${tipY - 2.5}" width="7" height="5" fill="${isOn ? skin.led : '#8D95A2'}" stroke="#000000" stroke-width="1.4"/>
    </svg>`;
  } else if (style === 'slide') {
    // Recessed crisp horizontal slide switch
    const thumbX = isOn ? 20 : 4;
    swSvg = `<svg class="hw-tog-svg" viewBox="0 0 40 18" width="38" height="18" aria-hidden="true">
      <rect x="1" y="1" width="38" height="16" fill="#111317" stroke="#000000" stroke-width="1.8"/>
      <rect x="${thumbX}" y="3.5" width="16" height="11" fill="${isOn ? skin.arc : '#7D8594'}" stroke="#000000" stroke-width="1.4"/>
      <line x1="${thumbX + 5}" y1="5.5" x2="${thumbX + 5}" y2="12.5" stroke="#000000" stroke-width="1.3"/>
      <line x1="${thumbX + 8}" y1="5.5" x2="${thumbX + 8}" y2="12.5" stroke="#000000" stroke-width="1.3"/>
      <line x1="${thumbX + 11}" y1="5.5" x2="${thumbX + 11}" y2="12.5" stroke="#000000" stroke-width="1.3"/>
    </svg>`;
  } else {
    // Backlit studio push-rocker switch
    const bandY = isOn ? 3 : 15;
    swSvg = `<svg class="hw-tog-svg" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
      <rect x="2" y="2" width="24" height="24" fill="#14161A" stroke="#000000" stroke-width="1.8"/>
      <rect x="5" y="${bandY}" width="18" height="10" fill="${isOn ? skin.arc : '#4A4F5A'}" stroke="#000000" stroke-width="1.3"/>
      <rect x="11" y="${bandY + 3}" width="6" height="4" fill="${isOn ? skin.led : '#23262D'}" stroke="#000000" stroke-width="1"/>
    </svg>`;
  }

  return `<button type="button" class="hw-toggle hw-tog-${style} hw-skin-${skin.id}${isOn ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}" aria-pressed="${isOn ? 'true' : 'false'}" title="${esc(label)}: ${esc(stateTxt)} (click to toggle)"${dataAttrs.join('')}>
    ${label ? `<span class="hw-tog-lbl" style="color:${skin.label}">${esc(label)}</span>` : ''}
    <span class="hw-tog-body">${swSvg}<span class="hw-led${isOn ? ' on' : ''}" style="${isOn ? 'background:' + skin.led : ''}"></span></span>
    <span class="hw-tog-val" style="color:${skin.ink}">${esc(stateTxt)}</span>
  </button>`;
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

function updateKnobElement(el, nextVal, displayTxt) {
  if (!el) return;
  const min = Number(el.dataset.hwMin ?? 0);
  const max = Number(el.dataset.hwMax ?? 100);
  const szKey = el.dataset.hwSize || 'md';
  const sz = SIZES[szKey] || SIZES.md;
  const isBipolar = el.dataset.hwBipolar === '1';
  const v = clamp(Number(nextVal), min, max);
  const ang = knobAngleFor(v, min, max);
  el.setAttribute('aria-valuenow', String(v));
  const rotor = el.querySelector('.hw-knob-rotor');
  if (rotor) rotor.setAttribute('transform', `rotate(${ang.toFixed(1)} ${sz.cx} ${sz.cy})`);
  const arc = el.querySelector('.hw-knob-arc');
  if (arc) arc.setAttribute('d', arcPathFor(sz.cx, sz.cy, sz.rArc, isBipolar ? 0 : -135, ang));
  const valEl = el.querySelector('.hw-knob-val');
  if (valEl && displayTxt != null) valEl.textContent = String(displayTxt);
}

// Binds smooth pointer-drag, dbl-click reset, wheel, and keyboard arrows on every [data-hw-knob]
function bindKnobs(rootEl, onChange) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-hw-knob]').forEach(el => {
    if (el._hwBound) return;
    el._hwBound = true;

    const applyVal = raw => {
      const min = Number(el.dataset.hwMin ?? 0);
      const max = Number(el.dataset.hwMax ?? 100);
      const step = Number(el.dataset.hwStep ?? 1);
      const snapped = clamp(Number((Math.round(raw / step) * step).toFixed(4)), min, max);
      const txt = onChange ? onChange(el, snapped) : String(snapped);
      updateKnobElement(el, snapped, txt);
    };

    el.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      const min = Number(el.dataset.hwMin ?? 0);
      const max = Number(el.dataset.hwMax ?? 100);
      const span = Math.max(0.0001, max - min);
      const startVal = Number(el.getAttribute('aria-valuenow') ?? min);
      const startY = ev.clientY, startX = ev.clientX;
      el.classList.add('is-dragging');
      try { el.setPointerCapture(ev.pointerId); } catch (_) {}

      const onMove = mv => {
        const sens = mv.shiftKey ? 0.25 : 1;
        const delta = ((startY - mv.clientY) + (mv.clientX - startX) * 0.5) * sens;
        applyVal(startVal + (delta / 110) * span);
      };
      const onUp = () => {
        el.classList.remove('is-dragging');
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    });

    el.addEventListener('dblclick', ev => {
      ev.stopPropagation();
      applyVal(Number(el.dataset.hwDef ?? el.dataset.hwMin ?? 0));
    });

    el.addEventListener('wheel', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const cur = Number(el.getAttribute('aria-valuenow') ?? 0);
      const step = Number(el.dataset.hwStep ?? 1);
      const dir = ev.deltaY < 0 ? 1 : -1;
      applyVal(cur + dir * step * (ev.shiftKey ? 0.25 : 1));
    }, { passive: false });

    el.addEventListener('keydown', ev => {
      const cur = Number(el.getAttribute('aria-valuenow') ?? 0);
      const min = Number(el.dataset.hwMin ?? 0);
      const max = Number(el.dataset.hwMax ?? 100);
      const step = Number(el.dataset.hwStep ?? 1);
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight') { ev.preventDefault(); applyVal(cur + step); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft') { ev.preventDefault(); applyVal(cur - step); }
      else if (ev.key === 'Home') { ev.preventDefault(); applyVal(min); }
      else if (ev.key === 'End') { ev.preventDefault(); applyVal(max); }
    });
  });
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
  const commonAttrs = `data-hw-spinner="1" data-hw-spin-mode="${useLeds ? 'leds' : 'readout'}" data-hw-spin-idx="${idx}" data-hw-spin-opts="${esc(JSON.stringify(optsList))}" data-hw-skin="${skin.id}" aria-label="${esc(label ? label + ': ' + curTxt : curTxt)}" title="${esc(label ? label + ': ' + curTxt : curTxt)} (click to cycle)"${dataAttrs.join('')}`;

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
    <span class="hw-spin-screen" style="background:${skin.cap};border-color:${skin.arc};color:${skin.ink}"><span class="hw-spin-val">${esc(curTxt)}</span><span class="hw-spin-idx" style="color:${skin.ptr}">${idx + 1}/${n}</span></span>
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
  el.setAttribute('title', `${lbl ? lbl + ': ' + nextTxt : nextTxt} (click to cycle)`);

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
  renderKnobHtml,
  renderToggleHtml,
  renderSpinnerHtml,
  renderJackHtml,
  updateKnobElement,
  stepSpinnerElement,
  bindKnobs,
  bindSpinners,
};
})(typeof window !== 'undefined' ? window : globalThis);
