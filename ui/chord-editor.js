/* STELLATE 88 — Chord Progression Editor (Circle of Fifths, Tonnetz, Voices, Table Drag)
 * Exposes window.S88ChordEditor (and module.exports for Node unit tests).
 * Pure geometry helpers + direct-manipulation SVG/DOM hydrators in the flat thick-line style.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.S88ChordEditor = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const FIFTH_ORDER = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
  const ROMAN_MAJ = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const DEFAULT_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

  function mod(a, n) {
    return ((a % n) + n) % n;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function mk(tag, attrs) {
    const el = document.createElementNS(NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function arcD(cx, cy, inner, outer, a0, a1) {
    const x0 = cx + outer * Math.cos(a0);
    const y0 = cy + outer * Math.sin(a0);
    const x1 = cx + outer * Math.cos(a1);
    const y1 = cy + outer * Math.sin(a1);
    const x2 = cx + inner * Math.cos(a1);
    const y2 = cy + inner * Math.sin(a1);
    const x3 = cx + inner * Math.cos(a0);
    const y3 = cy + inner * Math.sin(a0);
    return (
      'M' + x0.toFixed(1) + ',' + y0.toFixed(1) +
      ' A' + outer + ',' + outer + ' 0 0,1 ' + x1.toFixed(1) + ',' + y1.toFixed(1) +
      ' L' + x2.toFixed(1) + ',' + y2.toFixed(1) +
      ' A' + inner + ',' + inner + ' 0 0,0 ' + x3.toFixed(1) + ',' + y3.toFixed(1) + ' Z'
    );
  }

  function clientToSvg(svg, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const vw = (vb && vb.width) ? vb.width : rect.width || 360;
    const vh = (vb && vb.height) ? vb.height : rect.height || 360;
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * vw;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * vh;
    return [sx, sy];
  }

  function midiName(n, names) {
    const pc = mod(Math.round(n), 12);
    const oct = Math.floor(Math.round(n) / 12) - 1;
    const nm = (names && names[pc]) || NOTE_NAMES_SHARP[pc];
    return nm + oct;
  }

  function degreeLabel(pc, z, keyPc, scaleSteps) {
    const rel = mod(pc - keyPc, 12);
    const di = scaleSteps.indexOf(rel);
    if (di < 0) return '';
    const base = ROMAN_MAJ[di % 7] || '';
    if (!base) return '';
    // Check if triad quality matches diatonic degree
    const third = z === 1 ? 3 : 4;
    const hasThird = scaleSteps.includes(mod(rel + third, 12));
    const hasFifth = scaleSteps.includes(mod(rel + 7, 12));
    const hasDimFifth = scaleSteps.includes(mod(rel + 6, 12));
    if (!hasThird) return '';
    if (z === 1) {
      return base.toLowerCase() + ((!hasFifth && hasDimFifth) ? '°' : '');
    }
    return base;
  }

  // ---- PURE GEOMETRY & LAYOUT HELPERS --------------------------------------

  /**
   * Computes Circle of Fifths geometry rotated so the current key's tonic wedge
   * is ALWAYS at 12 o'clock (top, -90 degrees).
   */
  function cofGeometry(keyPc, scaleSteps, names) {
    const kp = mod(keyPc | 0, 12);
    const steps = (Array.isArray(scaleSteps) && scaleSteps.length) ? scaleSteps : [0, 2, 4, 5, 7, 9, 11];
    const lbls = (Array.isArray(names) && names.length >= 12) ? names : DEFAULT_NAMES;
    const isMinorKey = steps.includes(3) && !steps.includes(4);
    const homeMajPc = isMinorKey ? mod(kp + 3, 12) : kp;
    const homeIdx = Math.max(0, FIFTH_ORDER.indexOf(homeMajPc));
    const diatonicPcs = new Set(steps.map(st => mod(kp + st, 12)));

    const cx = 180;
    const cy = 180;
    const r0 = 64;
    const r1 = 114;
    const r2 = 170;

    const wedges = [];
    const byKey = {};
    const rimTicks = [];

    for (let slot = 0; slot < 12; slot++) {
      const majPc = FIFTH_ORDER[(homeIdx + slot) % 12];
      const relMinPc = mod(majPc + 9, 12);
      const a0 = (slot * 30 - 105) * Math.PI / 180;
      const a1 = ((slot + 1) * 30 - 105) * Math.PI / 180;
      const am = (a0 + a1) * 0.5;

      const majR = (r1 + r2) * 0.5;
      const majLblR = 153;
      const majDotR = 128;
      const majW = {
        slot,
        z: 0,
        pc: majPc,
        name: lbls[majPc],
        roman: degreeLabel(majPc, 0, kp, steps),
        isTonic: !isMinorKey && majPc === kp,
        isDiatonic: diatonicPcs.has(majPc),
        a0, a1, am, rIn: r1, rOut: r2,
        cx: cx + majR * Math.cos(am),
        cy: cy + majR * Math.sin(am),
        lblX: cx + majLblR * Math.cos(am),
        lblY: cy + majLblR * Math.sin(am),
        dotR: majDotR,
      };
      wedges.push(majW);
      byKey['0:' + majPc] = majW;

      const minR = (r0 + r1) * 0.5;
      const minLblR = 78;
      const minDotR = 100;
      const minW = {
        slot,
        z: 1,
        pc: relMinPc,
        name: lbls[relMinPc] + 'm',
        roman: degreeLabel(relMinPc, 1, kp, steps),
        isTonic: isMinorKey && relMinPc === kp,
        isDiatonic: diatonicPcs.has(relMinPc),
        a0, a1, am, rIn: r0, rOut: r1,
        cx: cx + minR * Math.cos(am),
        cy: cy + minR * Math.sin(am),
        lblX: cx + minLblR * Math.cos(am),
        lblY: cy + minLblR * Math.sin(am),
        dotR: minDotR,
      };
      wedges.push(minW);
      byKey['1:' + relMinPc] = minW;

      if (diatonicPcs.has(majPc)) {
        rimTicks.push({
          pc: majPc,
          x0: cx + r2 * Math.cos(am),
          y0: cy + r2 * Math.sin(am),
          x1: cx + (r2 + 6) * Math.cos(am),
          y1: cy + (r2 + 6) * Math.sin(am),
        });
      }
    }

    return { cx, cy, r0, r1, r2, keyPc: kp, isMinorKey, homeMajPc, scaleSteps: steps, names: lbls, wedges, byKey, rimTicks };
  }

  /**
   * Maps an SVG coordinate (sx, sy) inside the 360x360 Circle of Fifths to its wedge,
   * or null inside the center hub (r < r0) or outside r2 + 8.
   */
  function cofCellFromPoint(geo, sx, sy) {
    if (!geo) return null;
    const dx = sx - geo.cx;
    const dy = sy - geo.cy;
    const r = Math.hypot(dx, dy);
    if (r < geo.r0 || r > geo.r2 + 8) return null;
    const z = r >= geo.r1 ? 0 : 1;
    // Slot 0 spans -105deg .. -75deg
    const deg = Math.atan2(dy, dx) * 180 / Math.PI;
    const slot = mod(Math.floor((deg + 105) / 30), 12);
    const w = geo.wedges.find(item => item.slot === slot && item.z === z);
    if (!w) return null;
    return { pc: w.pc, z: w.z, name: w.name, cx: w.cx, cy: w.cy };
  }

  /**
   * Computes non-overlapping numbered dot positions for chords in a progression,
   * spreading repeated chords on the same wedge along the wedge arc.
   */
  function cofDotPositions(geo, path) {
    if (!geo || !Array.isArray(path)) return [];
    const groups = new Map();
    path.forEach((p, idx) => {
      const key = (p.z ? 1 : 0) + ':' + mod(p.pc | 0, 12);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(idx);
    });
    const out = new Array(path.length);
    for (const [key, indices] of groups.entries()) {
      const w = geo.byKey[key];
      if (!w) continue;
      const count = indices.length;
      const dotR = w.dotR != null ? w.dotR : ((w.rIn + w.rOut) * 0.5);
      indices.forEach((ci, k) => {
        const ch = path[ci];
        let x = geo.cx + dotR * Math.cos(w.am);
        let y = geo.cy + dotR * Math.sin(w.am);
        if (count > 1) {
          const span = Math.min(0.36, 0.14 * (count - 1));
          const angOff = ((k / (count - 1)) - 0.5) * span;
          const a = w.am + angOff;
          const rOff = (w.z === 1 ? 0 : (k % 2 === 0 ? -3 : 3));
          x = geo.cx + (dotR + rOff) * Math.cos(a);
          y = geo.cy + (dotR + rOff) * Math.sin(a);
        }
        out[ci] = {
          idx: ci,
          pc: mod(ch.pc | 0, 12),
          z: ch.z ? 1 : 0,
          beats: ch.beats != null ? ch.beats : 4,
          label: ch.label || w.name,
          x,
          y,
        };
      });
    }
    return out.filter(Boolean);
  }

  /**
   * Computes voice-leading piano roll layout using H.voiced(chords, song).
   */
  function voicesLayout(chords, song, H) {
    const list = Array.isArray(chords) ? chords : [];
    const voiced = (H && typeof H.voiced === 'function')
      ? H.voiced(list, song)
      : list.map(() => ({ tones: [60, 64, 67], notes: [60, 64, 67], mine: false, bass: null, pedal: null, pedalFrom: -1 }));
    let lo = 127;
    let hi = 0;
    for (const v of voiced) {
      for (const n of (v.tones || [])) { if (n < lo) lo = n; if (n > hi) hi = n; }
      if (v.bass != null) { if (v.bass < lo) lo = v.bass; if (v.bass > hi) hi = v.bass; }
    }
    if (lo > hi) { lo = 48; hi = 72; }
    const minMidi = clamp(lo - 3, 36, 60);
    const maxMidi = clamp(hi + 3, Math.max(minMidi + 12, 68), 84);

    const columns = list.map((ch, ci) => {
      const v = voiced[ci] || { tones: [], notes: [], mine: false, bass: null, pedal: null, pedalFrom: -1 };
      return {
        idx: ci,
        beats: ch.beats != null ? ch.beats : 4,
        mine: !!v.mine,
        tones: (v.tones || []).slice(),
        bass: v.bass != null ? v.bass : null,
        pedal: v.pedal != null ? v.pedal : null,
        pedalFrom: v.pedalFrom != null ? v.pedalFrom : -1,
        pedalStart: !!(ch.pedal && ch.pedal.note),
        pedalNote: (ch.pedal && ch.pedal.note) || '',
        pedalSpan: (ch.pedal && ch.pedal.span) || 0,
      };
    });

    const edges = [];
    for (let ci = 0; ci < columns.length - 1; ci++) {
      const a = columns[ci].tones;
      const b = columns[ci + 1].tones;
      const pairCount = Math.min(a.length, b.length);
      for (let k = 0; k < pairCount; k++) {
        edges.push({ fromCol: ci, toCol: ci + 1, fromMidi: a[k], toMidi: b[k] });
      }
      if (a.length > b.length && b.length > 0) {
        for (let k = pairCount; k < a.length; k++) {
          edges.push({ fromCol: ci, toCol: ci + 1, fromMidi: a[k], toMidi: b[b.length - 1] });
        }
      } else if (b.length > a.length && a.length > 0) {
        for (let k = pairCount; k < b.length; k++) {
          edges.push({ fromCol: ci, toCol: ci + 1, fromMidi: a[a.length - 1], toMidi: b[k] });
        }
      }
    }

    const pedals = [];
    for (let ci = 0; ci < columns.length; ci++) {
      const ch = list[ci];
      if (ch && ch.pedal && ch.pedal.note) {
        const span = Math.max(1, Math.min(columns.length - ci, (ch.pedal.span | 0) || 1));
        pedals.push({ fromCol: ci, toCol: ci + span - 1, span, note: ch.pedal.note });
      }
    }

    return { minMidi, maxMidi, columns, edges, pedals };
  }

  function beatRingEnd(cx, cy, r, beats) {
    const frac = clamp((beats || 4) / 16, 0.08, 1);
    const a = -Math.PI / 2 + frac * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }

  function acquireLock(el, ev, tag) {
    if (typeof window !== 'undefined' && window.S88DragLock && typeof window.S88DragLock.acquire === 'function') {
      return window.S88DragLock.acquire({ el, pointerId: ev.pointerId, pointerType: ev.pointerType, tag });
    }
    return null;
  }

  function beatRingPath(cx, cy, r, beats) {
    const frac = clamp((beats || 4) / 16, 0.08, 1);
    if (frac >= 0.999) {
      return 'M' + cx.toFixed(1) + ',' + (cy - r).toFixed(1) +
        ' A' + r + ',' + r + ' 0 1,1 ' + cx.toFixed(1) + ',' + (cy + r).toFixed(1) +
        ' A' + r + ',' + r + ' 0 1,1 ' + cx.toFixed(1) + ',' + (cy - r).toFixed(1);
    }
    const a0 = -Math.PI / 2;
    const a1 = a0 + frac * Math.PI * 2;
    const large = frac > 0.5 ? 1 : 0;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    return 'M' + x0.toFixed(1) + ',' + y0.toFixed(1) +
      ' A' + r + ',' + r + ' 0 ' + large + ',1 ' + x1.toFixed(1) + ',' + y1.toFixed(1);
  }

  function addArrowMarker(svg, id, color) {
    const defs = mk('defs', {});
    const marker = mk('marker', {
      id,
      viewBox: '0 0 10 10',
      refX: '7',
      refY: '5',
      markerWidth: '5.5',
      markerHeight: '5.5',
      orient: 'auto-start-reverse',
    });
    marker.appendChild(mk('path', { d: 'M0,1 L9,5 L0,9 Z', fill: color }));
    defs.appendChild(marker);
    svg.appendChild(defs);
  }

  function shortenSegment(x1, y1, x2, y2, padStart, padEnd) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < padStart + padEnd + 2) return null;
    const ux = dx / len;
    const uy = dy / len;
    return [x1 + ux * padStart, y1 + uy * padStart, x2 - ux * padEnd, y2 - uy * padEnd];
  }

  // ---- 1. CIRCLE OF FIFTHS HYDRATOR ----------------------------------------
  let lastDotTap = { idx: -1, time: 0 };

  function mountWheel(container, opts) {
    if (!container) return;
    const geo = cofGeometry(opts.keyPc, opts.scaleSteps, opts.names);
    const path = Array.isArray(opts.path) ? opts.path : [];
    const selIdx = opts.selIdx != null ? opts.selIdx : -1;
    const playingIdx = opts.playingIdx != null ? opts.playingIdx : -1;
    const selCh = (selIdx >= 0 && selIdx < path.length) ? path[selIdx] : null;
    const dots = cofDotPositions(geo, path);

    const svg = mk('svg', { viewBox: '0 0 360 360', class: 'cof-svg', role: 'toolbar', 'data-rove': '', 'aria-label': 'Circle of fifths: press a chord to add it' });
    const held = container.contains(document.activeElement) ? document.activeElement.getAttribute('data-wkey') : null;
    svg.style.userSelect = 'none';
    svg.style.touchAction = 'none';
    addArrowMarker(svg, 'cof-arrow-red', '#E52521');

    // Outer scale-degree rim ticks
    for (const tk of geo.rimTicks) {
      svg.appendChild(mk('line', {
        x1: tk.x0.toFixed(1), y1: tk.y0.toFixed(1),
        x2: tk.x1.toFixed(1), y2: tk.y1.toFixed(1),
        stroke: '#111111', 'stroke-width': 2.5,
      }));
    }

    const wedgeEls = new Map();
    for (const w of geo.wedges) {
      const isSel = !!(selCh && (selCh.z ? 1 : 0) === w.z && mod(selCh.pc, 12) === w.pc);
      const fill = isSel
        ? '#1D5BFF'
        : w.isTonic
          ? '#FFB800'
          : w.z === 0
            ? (w.isDiatonic ? '#FFF2C2' : '#FFFFFF')
            : (w.isDiatonic ? '#DDF4FC' : '#F2F1EC');
      const g = mk('g', { style: 'cursor:pointer', 'data-wkey': w.z + ':' + w.pc, role: 'button', tabindex: '-1',
        'aria-label': 'Add ' + geo.names[w.pc] + (w.z ? ' minor' : ' major') + (w.roman ? ', ' + w.roman + ' in this key' : '') });
      const p = mk('path', {
        d: arcD(geo.cx, geo.cy, w.rIn, w.rOut, w.a0, w.a1),
        fill, stroke: '#111111', 'stroke-width': 2,
      });
      g.appendChild(p);
      wedgeEls.set(w.z + ':' + w.pc, { path: p, baseFill: fill });

      const textFill = isSel ? '#FFFFFF' : '#111111';
      const lx = w.lblX != null ? w.lblX : w.cx;
      const ly = w.lblY != null ? w.lblY : w.cy;
      const labelOffset = w.roman ? (w.z === 0 ? -2.5 : -2) : 3.5;
      const lbl = mk('text', {
        x: lx.toFixed(1), y: (ly + labelOffset).toFixed(1),
        'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
        'font-size': w.z === 0 ? 11.5 : 9, 'font-weight': 900, fill: textFill,
        'pointer-events': 'none',
      });
      lbl.textContent = w.name;
      g.appendChild(lbl);

      if (w.roman) {
        const rm = mk('text', {
          x: lx.toFixed(1), y: (ly + (w.z === 0 ? 8.5 : 7)).toFixed(1),
          'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
          'font-size': w.z === 0 ? 8 : 7, 'font-weight': 800,
          fill: isSel ? '#E0EAFF' : '#4A4A44', 'pointer-events': 'none',
        });
        rm.textContent = w.roman;
        g.appendChild(rm);
      }

      g.addEventListener('pointerdown', ev => {
        if (ev.button === 0) ev.preventDefault();
      });
      g.addEventListener('click', ev => {
        if (ev.shiftKey && opts.onModulate) opts.onModulate(w.pc, w.z);
        else if (opts.onAddWedge) opts.onAddWedge(w.pc, w.z);
      });
      // by keyboard: one Tab stop, the arrows go round (ui/kit/kit.js), Enter or Space adds the chord, Shift makes it the key
      g.click = () => g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      g.addEventListener('keydown', ev => {
        if (ev.key !== 'Enter') return;
        ev.preventDefault(); ev.stopPropagation();
        g.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: ev.shiftKey }));
      });
      svg.appendChild(g);
    }

    // Progression path arrows (tracked by index so dragging a dot moves connected arrows at 60fps)
    const livePos = dots.map(d => ({ x: d.x, y: d.y }));
    const arrowEls = [];
    for (let i = 0; i < dots.length - 1; i++) {
      const a = livePos[i];
      const b = livePos[i + 1];
      if (!a || !b) continue;
      const seg = shortenSegment(a.x, a.y, b.x, b.y, 13, 15) || [a.x, a.y, a.x, a.y];
      const line = mk('line', {
        x1: seg[0].toFixed(1), y1: seg[1].toFixed(1),
        x2: seg[2].toFixed(1), y2: seg[3].toFixed(1),
        stroke: '#E52521', 'stroke-width': 2.5,
        'marker-end': 'url(#cof-arrow-red)',
        'pointer-events': 'none',
        'data-arrow-from': String(i),
        'data-arrow-to': String(i + 1),
      });
      if (Math.hypot(b.x - a.x, b.y - a.y) < 30) line.setAttribute('visibility', 'hidden');
      arrowEls.push({ from: i, to: i + 1, el: line });
      svg.appendChild(line);
    }
    const updateArrowsFor = idx => {
      for (const ae of arrowEls) {
        if (ae.from !== idx && ae.to !== idx) continue;
        const a = livePos[ae.from];
        const b = livePos[ae.to];
        const seg = a && b ? shortenSegment(a.x, a.y, b.x, b.y, 13, 15) : null;
        if (!seg) {
          ae.el.setAttribute('visibility', 'hidden');
        } else {
          ae.el.setAttribute('visibility', 'visible');
          ae.el.setAttribute('x1', seg[0].toFixed(1));
          ae.el.setAttribute('y1', seg[1].toFixed(1));
          ae.el.setAttribute('x2', seg[2].toFixed(1));
          ae.el.setAttribute('y2', seg[3].toFixed(1));
        }
      }
    };

    // Live HUD pill overlay while dragging any handle (dot, beat knob, or HOME key)
    const hudG = mk('g', { visibility: 'hidden', 'pointer-events': 'none' });
    hudG.appendChild(mk('rect', { x: 126, y: 10, width: 108, height: 22, fill: '#111111', stroke: '#FFB800', 'stroke-width': 2 }));
    const hudTxt = mk('text', {
      x: 180, y: 25, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, monospace', 'font-size': 10.5, 'font-weight': 900, fill: '#FFFFFF',
    });
    hudG.appendChild(hudTxt);
    const showHud = txt => {
      hudTxt.textContent = txt;
      hudG.setAttribute('visibility', 'visible');
    };
    const hideHud = () => hudG.setAttribute('visibility', 'hidden');

    // Interactive chord dots + beat rings + dedicated draggable rotary beat knob handle
    for (const d of dots) {
      const isPlaying = d.idx === playingIdx;
      const isSel = d.idx === selIdx;
      const dotFill = isPlaying ? '#00A859' : (isSel ? '#1D5BFF' : '#E52521');
      const g = mk('g', { style: 'cursor:grab', 'data-dot-idx': String(d.idx) });

      // Background ring track
      g.appendChild(mk('circle', {
        cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: 14,
        fill: 'none', stroke: isSel ? '#111111' : 'rgba(17,17,17,0.3)',
        'stroke-width': 2, 'pointer-events': 'none',
      }));

      // Active beat arc
      const arcEl = mk('path', {
        d: beatRingPath(d.x, d.y, 14, d.beats),
        fill: 'none', stroke: isPlaying ? '#00A859' : '#FFB800',
        'stroke-width': 3, 'pointer-events': 'none',
      });
      g.appendChild(arcEl);

      // Generous invisible touch target for dragging the chord dot
      const dotHit = mk('circle', {
        cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: 15,
        fill: 'transparent', stroke: 'none',
      });
      g.appendChild(dotHit);

      // Visible dot body
      const bodyEl = mk('circle', {
        cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: isSel || isPlaying ? 10 : 9,
        fill: dotFill, stroke: '#111111', 'stroke-width': 2,
        'pointer-events': 'none',
      });
      g.appendChild(bodyEl);

      const numEl = mk('text', {
        x: d.x.toFixed(1), y: (d.y + 3.2).toFixed(1),
        'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
        'font-size': 9, 'font-weight': 900, fill: '#FFFFFF', 'pointer-events': 'none',
      });
      numEl.textContent = String(d.idx + 1);
      g.appendChild(numEl);

      // Dedicated visible amber rotary beat-length handle knob at end of beat arc
      const [hx0, hy0] = beatRingEnd(d.x, d.y, 14, d.beats);
      const knobG = mk('g', { style: 'cursor:ew-resize', 'data-ring-group': String(d.idx) });
      const knobHit = mk('circle', {
        cx: hx0.toFixed(1), cy: hy0.toFixed(1), r: 10,
        fill: 'transparent', stroke: 'none',
        'data-ring-handle': String(d.idx),
      });
      const knobVis = mk('circle', {
        cx: hx0.toFixed(1), cy: hy0.toFixed(1), r: isSel ? 4.4 : 3.4,
        fill: '#FFB800', stroke: '#111111', 'stroke-width': 1.5,
        'pointer-events': 'none',
      });
      knobG.appendChild(knobHit);
      knobG.appendChild(knobVis);
      g.appendChild(knobG);

      g.addEventListener('wheel', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const step = ev.shiftKey ? 2 : 1;
        if (opts.onWheelBeats) opts.onWheelBeats(d.idx, ev.deltaY < 0 ? step : -step);
      }, { passive: false });

      // B. Beat-ring knob handle drag (window listeners so re-renders never kill drag)
      knobHit.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
        ev.preventDefault();
        ev.stopPropagation();
        const pid = ev.pointerId;
        const unlock = acquireLock(knobHit, ev, 'cof_ring');
        container.dataset.cofDragging = '1';
        const [sx0, sy0] = clientToSvg(svg, ev.clientX, ev.clientY);
        const dragId = Date.now() + ':' + Math.random();
        let a0 = Math.atan2(sy0 - d.y, sx0 - d.x);
        let turn = 0;
        let lastBeats = d.beats;
        showHud('#' + (d.idx + 1) + ' · ' + lastBeats + ' BEATS');

        const onMove = mv => {
          if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
          const [sx, sy] = clientToSvg(svg, mv.clientX, mv.clientY);
          const a = Math.atan2(sy - d.y, sx - d.x);
          let da = a - a0;
          if (da > Math.PI) da -= 2 * Math.PI;
          if (da < -Math.PI) da += 2 * Math.PI;
          a0 = a;
          turn += da;
          const nextB = clamp(d.beats + Math.round(turn / (Math.PI / 8)), 1, 64);
          if (nextB !== lastBeats) {
            lastBeats = nextB;
            arcEl.setAttribute('d', beatRingPath(d.x, d.y, 14, nextB));
            const [nhx, nhy] = beatRingEnd(d.x, d.y, 14, nextB);
            knobHit.setAttribute('cx', nhx.toFixed(1));
            knobHit.setAttribute('cy', nhy.toFixed(1));
            knobVis.setAttribute('cx', nhx.toFixed(1));
            knobVis.setAttribute('cy', nhy.toFixed(1));
            showHud('#' + (d.idx + 1) + ' · ' + nextB + ' BEATS');
            if (opts.onSetBeats) opts.onSetBeats(d.idx, nextB, dragId, true);
          }
        };
        const onUp = endEv => {
          if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          delete container.dataset.cofDragging;
          if (unlock) unlock();
          hideHud();
          if (lastBeats !== d.beats && opts.onSetBeats) {
            opts.onSetBeats(d.idx, lastBeats, dragId, false);
          }
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });

      // A. Chord dot handle drag (window listeners + live SVG transform + live arrows + quiet updates)
      dotHit.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
        ev.preventDefault();
        ev.stopPropagation();
        const pid = ev.pointerId;
        const unlock = acquireLock(dotHit, ev, 'cof_dot');
        container.dataset.cofDragging = '1';
        g.style.cursor = 'grabbing';
        const dragId = Date.now() + ':' + Math.random();
        let lastPc = d.pc;
        let lastZ = d.z;
        let lastKey = d.z + ':' + d.pc;
        let moved = false;
        let changedTriad = false;
        let hoverEl = null;

        const onMove = mv => {
          if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
          if (!moved && Math.hypot(mv.clientX - ev.clientX, mv.clientY - ev.clientY) >= 4) moved = true;
          if (!moved) return;
          const [sx, sy] = clientToSvg(svg, mv.clientX, mv.clientY);
          const clampedX = clamp(sx, 14, 346);
          const clampedY = clamp(sy, 14, 346);
          g.setAttribute('transform', 'translate(' + (clampedX - d.x).toFixed(1) + ',' + (clampedY - d.y).toFixed(1) + ')');
          livePos[d.idx] = { x: clampedX, y: clampedY };
          updateArrowsFor(d.idx);

          const cell = cofCellFromPoint(geo, sx, sy);
          if (hoverEl) {
            hoverEl.path.setAttribute('fill', hoverEl.baseFill);
            hoverEl = null;
          }
          if (!cell) return;
          const k = cell.z + ':' + cell.pc;
          const we = wedgeEls.get(k);
          if (we) {
            we.path.setAttribute('fill', '#A9D8FF');
            hoverEl = we;
          }
          showHud('#' + (d.idx + 1) + ' → ' + cell.name);
          if (k !== lastKey) {
            lastKey = k;
            lastPc = cell.pc;
            lastZ = cell.z;
            changedTriad = true;
            if (opts.onMoveTriad) opts.onMoveTriad(d.idx, cell.pc, cell.z, dragId, true);
          }
        };

        const onUp = endEv => {
          if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          delete container.dataset.cofDragging;
          g.style.cursor = 'grab';
          if (unlock) unlock();
          hideHud();
          if (hoverEl) hoverEl.path.setAttribute('fill', hoverEl.baseFill);
          if (moved && changedTriad) {
            if (opts.onMoveTriad) opts.onMoveTriad(d.idx, lastPc, lastZ, dragId, false);
          } else if (moved) {
            g.removeAttribute('transform');
            livePos[d.idx] = { x: d.x, y: d.y };
            updateArrowsFor(d.idx);
          } else {
            const now = Date.now();
            if (lastDotTap.idx === d.idx && now - lastDotTap.time < 340) {
              lastDotTap = { idx: -1, time: 0 };
              if (opts.onRemove) opts.onRemove(d.idx);
            } else {
              lastDotTap = { idx: d.idx, time: now };
              if (opts.onSelect) opts.onSelect(d.idx);
            }
          }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });

      svg.appendChild(g);
    }

    // Center draggable HOME hub
    const homeG = mk('g', { style: 'cursor:grab', 'data-cof-home': '1' });
    homeG.appendChild(mk('circle', {
      cx: geo.cx, cy: geo.cy, r: geo.r0,
      fill: '#FFFFFF', stroke: '#111111', 'stroke-width': 3,
    }));
    const tk = mk('text', {
      x: geo.cx, y: geo.cy - 6, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, monospace', 'font-size': 22, 'font-weight': 900,
      fill: '#111111', 'pointer-events': 'none',
    });
    tk.textContent = geo.names[geo.keyPc] + (geo.isMinorKey ? 'm' : '');
    homeG.appendChild(tk);
    const ts = mk('text', {
      x: geo.cx, y: geo.cy + 12, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, monospace', 'font-size': 8.5, 'font-weight': 900,
      fill: '#4A4A44', 'pointer-events': 'none',
    });
    ts.textContent = String(opts.scaleName || 'MAJOR').slice(0, 12);
    homeG.appendChild(ts);
    const th = mk('text', {
      x: geo.cx, y: geo.cy + 27, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, monospace', 'font-size': 7.5, 'font-weight': 900,
      fill: '#1D5BFF', 'pointer-events': 'none',
    });
    th.textContent = 'DRAG KEY';
    homeG.appendChild(th);

    const tether = mk('line', {
      x1: geo.cx, y1: geo.cy, x2: geo.cx, y2: geo.cy,
      stroke: '#1D5BFF', 'stroke-width': 3, 'stroke-dasharray': '5 3',
      visibility: 'hidden', 'pointer-events': 'none',
    });
    const dragPuck = mk('circle', {
      cx: geo.cx, cy: geo.cy, r: 9, fill: '#FFB800', stroke: '#111111', 'stroke-width': 2.5,
      visibility: 'hidden', 'pointer-events': 'none',
    });

    homeG.addEventListener('pointerdown', ev => {
      if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
      ev.preventDefault();
      ev.stopPropagation();
      const pid = ev.pointerId;
      const unlock = acquireLock(homeG, ev, 'cof_home');
      container.dataset.cofDragging = '1';
      let hoverEl = null;
      let targetCell = null;
      const onMove = mv => {
        if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
        const [sx, sy] = clientToSvg(svg, mv.clientX, mv.clientY);
        tether.setAttribute('x2', sx.toFixed(1));
        tether.setAttribute('y2', sy.toFixed(1));
        tether.setAttribute('visibility', 'visible');
        dragPuck.setAttribute('cx', sx.toFixed(1));
        dragPuck.setAttribute('cy', sy.toFixed(1));
        dragPuck.setAttribute('visibility', 'visible');
        if (hoverEl) { hoverEl.path.setAttribute('fill', hoverEl.baseFill); hoverEl = null; }
        targetCell = cofCellFromPoint(geo, sx, sy);
        if (targetCell) {
          const we = wedgeEls.get(targetCell.z + ':' + targetCell.pc);
          if (we) { we.path.setAttribute('fill', '#FFB800'); hoverEl = we; }
          showHud('KEY → ' + targetCell.name);
        } else {
          hideHud();
        }
      };
      const onUp = endEv => {
        if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        delete container.dataset.cofDragging;
        if (unlock) unlock();
        hideHud();
        tether.setAttribute('visibility', 'hidden');
        dragPuck.setAttribute('visibility', 'hidden');
        if (hoverEl) hoverEl.path.setAttribute('fill', hoverEl.baseFill);
        if (targetCell && opts.onModulate) {
          opts.onModulate(targetCell.pc, targetCell.z);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    svg.appendChild(homeG);
    svg.appendChild(tether);
    svg.appendChild(dragPuck);
    svg.appendChild(hudG);

    container.innerHTML = '';
    container.appendChild(svg);
    if (held) { // (it was drawn again under the keyboard)
      const again = svg.querySelector('[data-wkey="' + held + '"]');
      if (again) { again.setAttribute('tabindex', '0'); again.focus({ preventScroll: true }); }
    }
  }

  // ---- 2. TONNETZ LATTICE GEOMETRY & HYDRATOR ------------------------------
  function tonnetzGeometry(keyPc, scaleSteps, names) {
    const kp = mod(keyPc | 0, 12);
    const cols = 5, rows = 3;
    const dx = 68, dy = 60, padX = 24, padY = 24;
    const pt = (c, r) => [padX + c * dx + r * (dx * 0.5), padY + (rows - r) * dy];
    const pcAt = (c, r) => mod(kp + (c - 1) * 7 + (r - 1) * 4, 12);
    const vbW = padX + cols * dx + rows * (dx * 0.5) + padX; // 490
    const vbH = padY + rows * dy + padY; // 228
    const vertices = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const [x, y] = pt(c, r);
        vertices.push({ c, r, x, y, pc: pcAt(c, r) });
      }
    }
    return { cols, rows, dx, dy, padX, padY, vbW, vbH, pt, pcAt, vertices };
  }

  let lastTzTap = { idx: -1, time: 0 };

  function mountTonnetz(container, opts) {
    if (!container) return;
    const keyPc = mod(opts.keyPc | 0, 12);
    const steps = Array.isArray(opts.scaleSteps) && opts.scaleSteps.length ? opts.scaleSteps : [0, 2, 4, 5, 7, 9, 11];
    const names = Array.isArray(opts.names) && opts.names.length >= 12 ? opts.names : DEFAULT_NAMES;
    const path = Array.isArray(opts.path) ? opts.path : [];
    const selIdx = opts.selIdx != null ? opts.selIdx : -1;
    const playingIdx = opts.playingIdx != null ? opts.playingIdx : -1;
    const selCh = (selIdx >= 0 && selIdx < path.length) ? path[selIdx] : null;
    const diatonic = new Set(steps.map(st => mod(keyPc + st, 12)));

    const tz = tonnetzGeometry(keyPc, steps, names);
    const svg = mk('svg', { viewBox: '0 0 ' + tz.vbW + ' ' + tz.vbH, class: 'tonnetz-svg' });
    svg.style.userSelect = 'none';
    svg.style.touchAction = 'none';
    addArrowMarker(svg, 'tz-arrow-red', '#E52521');

    const { cols, rows, pt, pcAt } = tz;

    const plrInfo = new Map();
    if (selCh) {
      if ((selCh.z ? 1 : 0) === 0) {
        plrInfo.set('1:' + mod(selCh.pc, 12), { fill: '#FFB800', tag: 'P' });
        plrInfo.set('1:' + mod(selCh.pc + 4, 12), { fill: '#DCF5E9', tag: 'L' });
        plrInfo.set('1:' + mod(selCh.pc + 9, 12), { fill: '#DDF4FC', tag: 'R' });
      } else {
        plrInfo.set('0:' + mod(selCh.pc, 12), { fill: '#FFB800', tag: 'P' });
        plrInfo.set('0:' + mod(selCh.pc + 8, 12), { fill: '#DCF5E9', tag: 'L' });
        plrInfo.set('0:' + mod(selCh.pc + 3, 12), { fill: '#DDF4FC', tag: 'R' });
      }
    }

    const triCenters = new Map();
    const triPolys = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = pt(c, r), p10 = pt(c + 1, r), p01 = pt(c, r + 1), p11 = pt(c + 1, r + 1);
        const majPc = pcAt(c, r);
        const minPc = mod(majPc + 4, 12);

        const mkTri = (pc, z, verts) => {
          const k = z + ':' + pc;
          const isSel = !!(selCh && (selCh.z ? 1 : 0) === z && mod(selCh.pc, 12) === pc);
          const plr = plrInfo.get(k);
          const fill = isSel ? '#1D5BFF' : (plr ? plr.fill : (z === 0 ? (diatonic.has(pc) ? '#FFF2C2' : '#FFFFFF') : (diatonic.has(pc) ? '#E8E6DE' : '#F4F3EE')));
          const g = mk('g', { style: 'cursor:pointer', 'data-tz-tri': k });
          const poly = mk('polygon', {
            points: verts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '),
            fill, stroke: '#111111', 'stroke-width': 2,
          });
          g.appendChild(poly);
          const tcx = (verts[0][0] + verts[1][0] + verts[2][0]) / 3;
          const tcy = (verts[0][1] + verts[1][1] + verts[2][1]) / 3;
          if (!triCenters.has(k)) triCenters.set(k, [tcx, tcy]);
          triPolys.push({ pc, z, cx: tcx, cy: tcy, poly, baseFill: fill });
          const lbl = mk('text', {
            x: tcx.toFixed(1), y: (tcy + (plr && !isSel ? -1 : 3.5)).toFixed(1),
            'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
            'font-size': 10, 'font-weight': 900, fill: isSel ? '#FFFFFF' : '#111111',
            'pointer-events': 'none',
          });
          lbl.textContent = names[pc] + (z === 1 ? 'm' : '');
          g.appendChild(lbl);
          if (plr && !isSel) {
            const tagEl = mk('text', {
              x: tcx.toFixed(1), y: (tcy + 9).toFixed(1),
              'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
              'font-size': 8, 'font-weight': 900, fill: '#111111',
              'pointer-events': 'none',
            });
            tagEl.textContent = plr.tag;
            g.appendChild(tagEl);
          }
          g.addEventListener('pointerdown', ev => { if (ev.button === 0) ev.preventDefault(); });
          g.addEventListener('click', () => { if (opts.onAddWedge) opts.onAddWedge(pc, z); });
          svg.appendChild(g);
        };

        mkTri(majPc, 0, [p00, p10, p01]);
        mkTri(minPc, 1, [p10, p01, p11]);
      }
    }

    // Spread repeated dots inside each triangle center
    const tzGroups = new Map();
    path.forEach((p, idx) => {
      const k = (p.z ? 1 : 0) + ':' + mod(p.pc, 12);
      if (!tzGroups.has(k)) tzGroups.set(k, []);
      tzGroups.get(k).push(idx);
    });
    const tzDots = [];
    for (const [k, indices] of tzGroups.entries()) {
      const ctr = triCenters.get(k);
      if (!ctr) continue;
      indices.forEach((ci, pos) => {
        const off = indices.length > 1 ? (pos - (indices.length - 1) / 2) * 14 : 0;
        tzDots[ci] = { idx: ci, pc: mod(path[ci].pc, 12), z: path[ci].z ? 1 : 0, x: ctr[0] + off, y: ctr[1] - 11 };
      });
    }

    const tzLivePos = tzDots.map(d => (d ? { x: d.x, y: d.y } : null));
    const tzArrowEls = [];
    for (let i = 0; i < tzDots.length - 1; i++) {
      const a = tzLivePos[i];
      const b = tzLivePos[i + 1];
      if (!a || !b) continue;
      const seg = shortenSegment(a.x, a.y, b.x, b.y, 9, 11) || [a.x, a.y, a.x, a.y];
      const line = mk('line', {
        x1: seg[0].toFixed(1), y1: seg[1].toFixed(1),
        x2: seg[2].toFixed(1), y2: seg[3].toFixed(1),
        stroke: '#E52521', 'stroke-width': 2.5,
        'marker-end': 'url(#tz-arrow-red)', 'pointer-events': 'none',
      });
      if (Math.hypot(b.x - a.x, b.y - a.y) < 22) line.setAttribute('visibility', 'hidden');
      tzArrowEls.push({ from: i, to: i + 1, el: line });
      svg.appendChild(line);
    }
    const updateTzArrows = idx => {
      for (const ae of tzArrowEls) {
        if (ae.from !== idx && ae.to !== idx) continue;
        const a = tzLivePos[ae.from];
        const b = tzLivePos[ae.to];
        const seg = a && b ? shortenSegment(a.x, a.y, b.x, b.y, 9, 11) : null;
        if (!seg) ae.el.setAttribute('visibility', 'hidden');
        else {
          ae.el.setAttribute('visibility', 'visible');
          ae.el.setAttribute('x1', seg[0].toFixed(1));
          ae.el.setAttribute('y1', seg[1].toFixed(1));
          ae.el.setAttribute('x2', seg[2].toFixed(1));
          ae.el.setAttribute('y2', seg[3].toFixed(1));
        }
      }
    };

    for (const d of tzDots) {
      if (!d) continue;
      const isPlaying = d.idx === playingIdx;
      const isSel = d.idx === selIdx;
      const g = mk('g', { style: 'cursor:grab', 'data-tz-dot': String(d.idx) });
      g.appendChild(mk('circle', {
        cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: 12,
        fill: 'transparent', stroke: 'none',
      }));
      g.appendChild(mk('circle', {
        cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: 8,
        fill: isPlaying ? '#00A859' : (isSel ? '#1D5BFF' : '#E52521'),
        stroke: '#111111', 'stroke-width': 1.8, 'pointer-events': 'none',
      }));
      const t = mk('text', {
        x: d.x.toFixed(1), y: (d.y + 3).toFixed(1),
        'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
        'font-size': 8, 'font-weight': 900, fill: '#FFFFFF', 'pointer-events': 'none',
      });
      t.textContent = String(d.idx + 1);
      g.appendChild(t);

      g.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
        ev.preventDefault();
        ev.stopPropagation();
        const pid = ev.pointerId;
        const unlock = acquireLock(g, ev, 'tz_dot');
        container.dataset.tzDragging = '1';
        let moved = false;
        let changedTriad = false;
        let lastPc = d.pc;
        let lastZ = d.z;
        let lastKey = d.z + ':' + d.pc;
        let hoverPoly = null;
        const dragId = Date.now() + ':' + Math.random();
        const onMove = mv => {
          if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
          if (!moved && Math.hypot(mv.clientX - ev.clientX, mv.clientY - ev.clientY) >= 4) moved = true;
          if (!moved) return;
          const [sx, sy] = clientToSvg(svg, mv.clientX, mv.clientY);
          const cx = clamp(sx, 12, tz.vbW - 12);
          const cy = clamp(sy, 12, tz.vbH - 12);
          g.setAttribute('transform', 'translate(' + (cx - d.x).toFixed(1) + ',' + (cy - d.y).toFixed(1) + ')');
          tzLivePos[d.idx] = { x: cx, y: cy };
          updateTzArrows(d.idx);
          let best = null, bestD = 34;
          for (const tp of triPolys) {
            const dist = Math.hypot(sx - tp.cx, sy - tp.cy);
            if (dist < bestD) { bestD = dist; best = tp; }
          }
          if (hoverPoly) { hoverPoly.poly.setAttribute('fill', hoverPoly.baseFill); hoverPoly = null; }
          if (!best) return;
          best.poly.setAttribute('fill', '#A9D8FF');
          hoverPoly = best;
          const k = best.z + ':' + best.pc;
          if (k !== lastKey) {
            lastKey = k;
            lastPc = best.pc;
            lastZ = best.z;
            changedTriad = true;
            if (opts.onMoveTriad) opts.onMoveTriad(d.idx, best.pc, best.z, dragId, true);
          }
        };
        const onUp = endEv => {
          if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          delete container.dataset.tzDragging;
          if (unlock) unlock();
          if (hoverPoly) hoverPoly.poly.setAttribute('fill', hoverPoly.baseFill);
          if (moved && changedTriad) {
            if (opts.onMoveTriad) opts.onMoveTriad(d.idx, lastPc, lastZ, dragId, false);
          } else if (moved) {
            g.removeAttribute('transform');
            tzLivePos[d.idx] = { x: d.x, y: d.y };
            updateTzArrows(d.idx);
          } else {
            const now = Date.now();
            if (lastTzTap.idx === d.idx && now - lastTzTap.time < 340) {
              lastTzTap = { idx: -1, time: 0 };
              if (opts.onRemove) opts.onRemove(d.idx);
            } else {
              lastTzTap = { idx: d.idx, time: now };
              if (opts.onSelect) opts.onSelect(d.idx);
            }
          }
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
      svg.appendChild(g);
    }

    // Pitch-class vertices for note audition
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const [vx, vy] = pt(c, r);
        const vpc = pcAt(c, r);
        const isRoot = vpc === keyPc;
        const vg = mk('g', { style: 'cursor:pointer' });
        vg.appendChild(mk('circle', {
          cx: vx.toFixed(1), cy: vy.toFixed(1), r: isRoot ? 10.5 : 8.5,
          fill: isRoot ? '#FFB800' : '#FFFFFF', stroke: '#111111', 'stroke-width': 2,
        }));
        const vt = mk('text', {
          x: vx.toFixed(1), y: (vy + 3.2).toFixed(1),
          'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace',
          'font-size': 8, 'font-weight': 900, fill: '#111111', 'pointer-events': 'none',
        });
        vt.textContent = names[vpc];
        vg.appendChild(vt);
        vg.addEventListener('pointerdown', ev => { if (ev.button === 0) ev.preventDefault(); });
        vg.addEventListener('click', ev => {
          ev.stopPropagation();
          if (opts.onPreviewNote) opts.onPreviewNote(60 + vpc);
        });
        svg.appendChild(vg);
      }
    }

    container.innerHTML = '';
    container.appendChild(svg);
  }

  // ---- 3. VOICES VOICE-LEADING PIANO ROLL HYDRATOR -------------------------
  function mountVoices(container, opts) {
    if (!container) return;
    const chords = Array.isArray(opts.chords) ? opts.chords : [];
    const layout = voicesLayout(chords, opts.song, opts.H);
    const names = Array.isArray(opts.names) && opts.names.length >= 12 ? opts.names : DEFAULT_NAMES;
    const selIdx = opts.selIdx != null ? opts.selIdx : -1;
    const playingIdx = opts.playingIdx != null ? opts.playingIdx : -1;
    const labels = Array.isArray(opts.labels) ? opts.labels : chords.map((_, i) => String(i + 1));

    const keyW = 48;
    const headH = 42;
    const pedalH = 26;
    const rowH = 10;
    const numRows = layout.maxMidi - layout.minMidi + 1;
    const gridH = numRows * rowH;
    const colCount = Math.max(1, layout.columns.length);
    const colW = Math.max(86, Math.min(200, Math.floor(880 / colCount)));
    const totalW = keyW + colCount * colW;
    const totalH = headH + gridH + pedalH;

    const svg = mk('svg', { viewBox: '0 0 ' + totalW + ' ' + totalH, class: 'cof-voices-svg' });
    svg.style.userSelect = 'none';
    svg.style.touchAction = 'none';

    const yOfMidi = m => headH + (layout.maxMidi - m) * rowH;
    const xOfCol = ci => keyW + ci * colW;

    // Background piano rows
    for (let m = layout.maxMidi; m >= layout.minMidi; m--) {
      const y = yOfMidi(m);
      const pc = mod(m, 12);
      const isBlack = BLACK_PCS.has(pc);
      const isC = pc === 0;
      svg.appendChild(mk('rect', {
        x: keyW, y, width: totalW - keyW, height: rowH,
        fill: isBlack ? '#ECEAE2' : (isC ? '#FFF7DC' : '#FFFFFF'),
        stroke: isC ? '#C8C5BA' : '#E2DFD6', 'stroke-width': isC ? 1 : 0.6,
      }));
      // Left keyboard strip key
      svg.appendChild(mk('rect', {
        x: 0, y, width: keyW, height: rowH,
        fill: isBlack ? '#1A1A18' : (isC ? '#FFB800' : '#FFFFFF'),
        stroke: '#111111', 'stroke-width': 0.8,
      }));
      if (isC || pc === 4 || pc === 7 || m === layout.minMidi || m === layout.maxMidi) {
        const kt = mk('text', {
          x: keyW - 4, y: y + rowH - 2.5, 'text-anchor': 'end',
          'font-family': 'ui-monospace, monospace', 'font-size': 8.5, 'font-weight': 900,
          fill: isBlack ? '#FFFFFF' : '#111111', 'pointer-events': 'none',
        });
        kt.textContent = midiName(m, names);
        svg.appendChild(kt);
      }
    }

    // Top-left header cell
    svg.appendChild(mk('rect', { x: 0, y: 0, width: keyW, height: headH, fill: '#111111', stroke: '#111111', 'stroke-width': 1 }));
    const ht = mk('text', {
      x: keyW / 2, y: headH / 2 + 3, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, monospace', 'font-size': 8.5, 'font-weight': 900, fill: '#FFFFFF',
    });
    ht.textContent = 'KEYS';
    svg.appendChild(ht);

    // Bottom-left pedal label
    svg.appendChild(mk('rect', { x: 0, y: headH + gridH, width: keyW, height: pedalH, fill: '#1D5BFF', stroke: '#111111', 'stroke-width': 1.5 }));
    const ptTxt = mk('text', {
      x: keyW / 2, y: headH + gridH + pedalH / 2 + 3, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, monospace', 'font-size': 8, 'font-weight': 900, fill: '#FFFFFF',
    });
    ptTxt.textContent = 'HOLD';
    svg.appendChild(ptTxt);

    // Empty state message
    if (layout.columns.length === 0) {
      const em = mk('text', {
        x: keyW + colW / 2, y: headH + gridH / 2, 'text-anchor': 'middle',
        'font-family': 'ui-monospace, monospace', 'font-size': 11, 'font-weight': 900, fill: '#4A4A44',
      });
      em.textContent = 'Add chords on the circle to move their notes.';
      svg.appendChild(em);
    }

    // Chord columns
    for (const col of layout.columns) {
      const x = xOfCol(col.idx);
      const isSel = col.idx === selIdx;
      const isPlay = col.idx === playingIdx;
      const headFill = isPlay ? '#00A859' : (isSel ? '#1D5BFF' : '#F4F3EE');
      const headInk = (isPlay || isSel) ? '#FFFFFF' : '#111111';

      // Column vertical divider
      svg.appendChild(mk('line', { x1: x, y1: 0, x2: x, y2: totalH, stroke: '#111111', 'stroke-width': 1.5 }));

      // Selected tint
      if (isSel) {
        svg.appendChild(mk('rect', { x, y: headH, width: colW, height: gridH, fill: 'rgba(29,91,255,0.06)', 'pointer-events': 'none' }));
      }

      // Column header
      const hg = mk('g', { style: 'cursor:pointer', 'data-ci': String(col.idx) });
      hg.appendChild(mk('rect', { x, y: 0, width: colW, height: headH, fill: headFill, stroke: '#111111', 'stroke-width': 1.5 }));
      const nameTxt = mk('text', {
        x: x + colW / 2, y: 17, 'text-anchor': 'middle',
        'font-family': 'ui-monospace, monospace', 'font-size': 12, 'font-weight': 900, fill: headInk, 'pointer-events': 'none',
      });
      nameTxt.textContent = labels[col.idx] || ('#' + (col.idx + 1));
      hg.appendChild(nameTxt);

      const metaTxt = mk('text', {
        x: x + 6, y: 35, 'text-anchor': 'start',
        'font-family': 'ui-monospace, monospace', 'font-size': 8.5, 'font-weight': 800,
        fill: (isPlay || isSel) ? '#E8F0FF' : '#4A4A44', 'pointer-events': 'none',
      });
      metaTxt.textContent = col.beats + ' beats';
      hg.appendChild(metaTxt);
      hg.addEventListener('pointerdown', ev => { if (ev.button === 0) ev.preventDefault(); });
      hg.addEventListener('click', () => { if (opts.onSelect) opts.onSelect(col.idx); });
      svg.appendChild(hg);

      // AUTO / MINE badge (clicking MINE resets custom voicing)
      const badgeG = mk('g', { style: col.mine ? 'cursor:pointer' : 'cursor:default' });
      badgeG.appendChild(mk('rect', {
        x: x + colW - 38, y: 24, width: 33, height: 14,
        fill: col.mine ? '#FFB800' : '#FFFFFF', stroke: '#111111', 'stroke-width': 1.2,
      }));
      const bt = mk('text', {
        x: x + colW - 21.5, y: 34, 'text-anchor': 'middle',
        'font-family': 'ui-monospace, monospace', 'font-size': 7.5, 'font-weight': 900, fill: '#111111', 'pointer-events': 'none',
      });
      bt.textContent = col.mine ? 'YOURS' : 'AUTO';
      badgeG.appendChild(bt);
      if (col.mine) {
        badgeG.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); });
        badgeG.addEventListener('click', ev => {
          ev.stopPropagation();
          if (opts.onClearVoicing) opts.onClearVoicing(col.idx);
        });
      }
      svg.appendChild(badgeG);

      // Pedal lane cell
      const pedG = mk('g', { style: 'cursor:pointer' });
      pedG.appendChild(mk('rect', {
        x, y: headH + gridH, width: colW, height: pedalH,
        fill: '#F4F3EE', stroke: '#111111', 'stroke-width': 1.2,
      }));
      pedG.addEventListener('pointerdown', ev => { if (ev.button === 0) ev.preventDefault(); });
      pedG.addEventListener('click', () => { if (opts.onTogglePedal) opts.onTogglePedal(col.idx); });
      svg.appendChild(pedG);
    }

    // Held pedal span bars
    for (const pd of layout.pedals) {
      const px = xOfCol(pd.fromCol) + 3;
      const pw = (pd.toCol - pd.fromCol + 1) * colW - 6;
      const bar = mk('g', { style: 'cursor:pointer' });
      bar.appendChild(mk('rect', {
        x: px, y: headH + gridH + 3, width: pw, height: pedalH - 6,
        fill: '#7B2CBF', stroke: '#111111', 'stroke-width': 1.5,
      }));
      const ptx = mk('text', {
        x: px + 6, y: headH + gridH + pedalH / 2 + 3.5, 'text-anchor': 'start',
        'font-family': 'ui-monospace, monospace', 'font-size': 9, 'font-weight': 900, fill: '#FFFFFF', 'pointer-events': 'none',
      });
      ptx.textContent = 'HOLDS ' + pd.note + (pd.span > 1 ? ' ×' + pd.span : '');
      bar.appendChild(ptx);
      bar.addEventListener('pointerdown', ev => { if (ev.button === 0) ev.preventDefault(); });
      bar.addEventListener('click', () => { if (opts.onTogglePedal) opts.onTogglePedal(pd.fromCol); });
      svg.appendChild(bar);
    }

    // Voice-leading lines between consecutive columns
    for (const edge of layout.edges) {
      const x1 = xOfCol(edge.fromCol) + colW - 10;
      const y1 = yOfMidi(edge.fromMidi) + rowH * 0.5;
      const x2 = xOfCol(edge.toCol) + 10;
      const y2 = yOfMidi(edge.toMidi) + rowH * 0.5;
      if (y1 < headH || y1 > headH + gridH || y2 < headH || y2 > headH + gridH) continue;
      svg.appendChild(mk('line', {
        x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1),
        stroke: edge.fromMidi === edge.toMidi ? '#00A859' : '#1D5BFF',
        'stroke-width': edge.fromMidi === edge.toMidi ? 2 : 1.5,
        'stroke-dasharray': edge.fromMidi === edge.toMidi ? '' : '3 2',
        opacity: '0.72', 'pointer-events': 'none',
      }));
    }

    // Draggable note blocks for each chord
    for (const col of layout.columns) {
      const x = xOfCol(col.idx) + 10;
      const bw = colW - 20;

      // Doubled bass note indicator (non-draggable)
      if (col.bass != null && col.bass >= layout.minMidi && col.bass <= layout.maxMidi) {
        const by = yOfMidi(col.bass);
        svg.appendChild(mk('rect', {
          x, y: by + 1, width: bw, height: rowH - 2,
          fill: '#7B2CBF', stroke: '#111111', 'stroke-width': 1.2, opacity: '0.85',
        }));
        const bt = mk('text', {
          x: x + 4, y: by + rowH - 2.5, 'text-anchor': 'start',
          'font-family': 'ui-monospace, monospace', 'font-size': 7.5, 'font-weight': 900, fill: '#FFFFFF', 'pointer-events': 'none',
        });
        bt.textContent = midiName(col.bass, names) + ' low root';
        svg.appendChild(bt);
      }

      col.tones.forEach((midi, ti) => {
        const y = yOfMidi(midi);
        const ng = mk('g', { style: 'cursor:ns-resize', 'data-vnote': col.idx + ':' + ti });
        const rect = mk('rect', {
          x, y: y + 0.5, width: bw, height: rowH - 1,
          fill: col.mine ? '#FFB800' : (col.idx === playingIdx ? '#00A859' : '#E52521'),
          stroke: '#111111', 'stroke-width': 1.5,
        });
        ng.appendChild(rect);
        const nt = mk('text', {
          x: x + bw / 2, y: y + rowH - 2.2, 'text-anchor': 'middle',
          'font-family': 'ui-monospace, monospace', 'font-size': 8, 'font-weight': 900,
          fill: col.mine ? '#111111' : '#FFFFFF', 'pointer-events': 'none',
        });
        nt.textContent = midiName(midi, names);
        ng.appendChild(nt);

        ng.addEventListener('pointerdown', ev => {
          if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
          ev.preventDefault();
          ev.stopPropagation();
          const pid = ev.pointerId;
          const unlock = acquireLock(ng, ev, 'cof_vnote');
          let curMidi = midi;
          const onMove = mv => {
            if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
            const [, sy] = clientToSvg(svg, mv.clientX, mv.clientY);
            const rawM = Math.round(layout.maxMidi - (sy - headH) / rowH);
            const nextM = clamp(rawM, layout.minMidi, layout.maxMidi);
            if (nextM !== curMidi) {
              curMidi = nextM;
              const ny = yOfMidi(nextM);
              rect.setAttribute('y', String(ny + 0.5));
              rect.setAttribute('fill', '#FFB800');
              nt.setAttribute('y', String(ny + rowH - 2.2));
              nt.setAttribute('fill', '#111111');
              nt.textContent = midiName(nextM, names);
              if (opts.onPreviewNote) opts.onPreviewNote(nextM);
            }
          };
          const onUp = endEv => {
            if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            if (unlock) unlock();
            if (curMidi !== midi && opts.onSetVoicing) {
              const nextNotes = col.tones.slice();
              nextNotes[ti] = curMidi;
              opts.onSetVoicing(col.idx, nextNotes);
            }
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        });

        svg.appendChild(ng);
      });
    }

    container.innerHTML = '';
    container.appendChild(svg);
  }

  // ---- 4. CHORD TABLE ROW DRAG-REORDER -------------------------------------
  function bindRowDrag(tableEl, opts) {
    if (!tableEl) return;
    const grips = tableEl.querySelectorAll('.cof-row-grip');
    grips.forEach(grip => {
      grip.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
        const row = grip.closest('.cof-row');
        if (!row) return;
        ev.preventDefault();
        ev.stopPropagation();
        const pid = ev.pointerId;
        const unlock = acquireLock(grip, ev, 'cof_row');
        let curIdx = Number(row.getAttribute('data-idx'));
        if (!Number.isFinite(curIdx)) { if (unlock) unlock(); return; }
        const dragId = Date.now() + ':' + Math.random();
        row.classList.add('is-dragging');

        const onMove = mv => {
          if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
          const liveTable = (typeof document !== 'undefined' && document.getElementById('cof-table-body')) || tableEl;
          const rows = Array.from(liveTable.querySelectorAll('.cof-row'));
          for (const r of rows) {
            const idx = Number(r.getAttribute('data-idx'));
            if (!Number.isFinite(idx) || idx === curIdx) continue;
            const rect = r.getBoundingClientRect();
            const midY = rect.top + rect.height * 0.5;
            if ((idx > curIdx && mv.clientY > midY) || (idx < curIdx && mv.clientY < midY)) {
              if (opts.onMoveChord && opts.onMoveChord(curIdx, idx, dragId)) {
                curIdx = idx;
              }
              break;
            }
          }
        };
        const onUp = endEv => {
          if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (unlock) unlock();
          const liveTable = (typeof document !== 'undefined' && document.getElementById('cof-table-body')) || tableEl;
          liveTable.querySelectorAll('.cof-row.is-dragging').forEach(el => el.classList.remove('is-dragging'));
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    });
  }

  return {
    cofGeometry,
    cofCellFromPoint,
    cofDotPositions,
    tonnetzGeometry,
    voicesLayout,
    mountWheel,
    mountTonnetz,
    mountVoices,
    bindRowDrag,
  };
});
