// THE ACOUSTICS PHYSICAL MODELING VIEW (ui/lesson-room.js; logic in ui/os/app/acoustics-room.js).
// Drawn with normal S88Plain controls (slider, .pl-b, .pl-go) and a live responsive physics diagram.
(function (root) {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (/** @type {string} */ tag, /** @type {Record<string, any>} */ attrs, /** @type {any[]} */ ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) e.setAttribute(k, String(v));
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
};

function drawPhysics(/** @type {any} */ st) {
  const W = 520, H = 170;
  const v = st.vals || {}, p = (k) => (v[k] ?? 50) / (k === 'pos' || k === 'posY' || k === 'posZ' ? 127 : 100);
  const pos = p('pos'), posY = p('posY'), posZ = p('posZ'), damp = p('damp'), snap = p('snap'), breath = p('breath');
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ac-pic', role: 'img', 'aria-label': `${st.family} acoustics diagram for ${st.model}` });
  if (st.family === 'plucked' || st.family === 'bowed') {
    const x0 = 40, x1 = W - 40, y = 84, px = x0 + (x1 - x0) * (0.1 + 0.45 * pos);
    const amp = 26 + 24 * (st.family === 'bowed' ? posY : snap);
    svg.append(svgEl('rect', { x: x0 - 6, y: 40, width: 6, height: 88, rx: 2, class: 'ac-body' }));
    svg.append(svgEl('rect', { x: x1, y: 40, width: 6, height: 88, rx: 2, class: 'ac-body' }));
    svg.append(svgEl('line', { x1: x0, y1: y, x2: x1, y2: y, class: 'ac-axis', 'stroke-dasharray': '4 4' }));
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, x = x0 + (x1 - x0) * t;
      const tri = x <= px ? (x - x0) / Math.max(1, px - x0) : (x1 - x) / Math.max(1, x1 - px);
      const rough = Math.sin(t * Math.PI * (2 + Math.round((1 - damp) * 8))) * 0.25 * (1 - damp);
      pts.push(`${x.toFixed(1)},${(y - (tri + rough) * amp).toFixed(1)}`);
    }
    svg.append(svgEl('polyline', { points: pts.join(' '), class: 'ac-wave' }));
    svg.append(svgEl('circle', { cx: px.toFixed(1), cy: (y - amp).toFixed(1), r: 6, class: 'ac-mark' }));
    svg.append(svgEl('text', { x: x0, y: 152, class: 'ac-sub' }, st.family === 'bowed' ? 'Bridge (sul ponticello)' : 'Bridge (bright)'));
    svg.append(svgEl('text', { x: x1, y: 152, class: 'ac-sub', 'text-anchor': 'end' }, st.family === 'bowed' ? 'Fingerboard (sul tasto)' : 'Middle / node (hollow)'));
    svg.append(svgEl('text', { x: px, y: 26, class: 'ac-label', 'text-anchor': 'middle' }, `${st.family === 'bowed' ? 'Bow' : 'Pluck'} ${Math.round(pos * 100)}%`));
  } else if (st.family === 'winds') {
    const x0 = 56, x1 = W - 56, cy = 84, r = 34;
    const isClosed = /clarinet/i.test(st.model);
    svg.append(svgEl('rect', { x: x0, y: cy - r, width: x1 - x0, height: r * 2, rx: 6, class: 'ac-body' }));
    if (isClosed) svg.append(svgEl('line', { x1: x0, y1: cy - r, x2: x0, y2: cy + r, class: 'ac-mark', 'stroke-width': 4 }));
    const pts = [], pts2 = [];
    const modes = isClosed ? 1.5 : 2;
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, x = x0 + (x1 - x0) * t;
      const e = (isClosed ? Math.sin(t * Math.PI * modes) : Math.cos(t * Math.PI * modes)) * (r - 6) * (0.6 + 0.4 * (1 - damp));
      pts.push(`${x.toFixed(1)},${(cy - e).toFixed(1)}`);
      pts2.push(`${x.toFixed(1)},${(cy + e).toFixed(1)}`);
    }
    svg.append(svgEl('polyline', { points: pts.join(' '), class: 'ac-wave' }));
    svg.append(svgEl('polyline', { points: pts2.join(' '), class: 'ac-wave', opacity: '0.45' }));
    svg.append(svgEl('text', { x: W / 2, y: 24, class: 'ac-label', 'text-anchor': 'middle' }, `${isClosed ? 'Closed reed tube (odd harmonics)' : 'Open bore / brass (full harmonics)'} · Air ${Math.round(breath * 100)}%`));
    svg.append(svgEl('text', { x: x0, y: 152, class: 'ac-sub' }, 'Mouthpiece / reed'));
    svg.append(svgEl('text', { x: x1, y: 152, class: 'ac-sub', 'text-anchor': 'end' }, 'Bell / radiating end'));
  } else if (st.family === 'formants') {
    const base = 132, f1 = 90 + posY * 140, f2 = 220 + (1 - pos) * 200, q = 14 + (1 - posZ) * 34;
    svg.append(svgEl('line', { x1: 36, y1: base, x2: W - 36, y2: base, class: 'ac-axis' }));
    const pts = [];
    for (let x = 36; x <= W - 36; x += 4) {
      const p1 = Math.exp(-((x - f1) ** 2) / (2 * q * q)) * 82;
      const p2 = Math.exp(-((x - f2) ** 2) / (2 * (q * 1.15) ** 2)) * 66;
      const p3 = Math.exp(-((x - 415) ** 2) / (2 * 28 * 28)) * 34 * (0.4 + 0.6 * posZ);
      pts.push(`${x},${(base - Math.min(98, p1 + p2 + p3)).toFixed(1)}`);
    }
    svg.append(svgEl('polyline', { points: pts.join(' '), class: 'ac-wave' }));
    svg.append(svgEl('text', { x: f1, y: 28, class: 'ac-label', 'text-anchor': 'middle' }, 'F1 (jaw)'));
    svg.append(svgEl('text', { x: f2, y: 28, class: 'ac-label', 'text-anchor': 'middle' }, 'F2 (tongue)'));
    svg.append(svgEl('text', { x: 415, y: 54, class: 'ac-sub', 'text-anchor': 'middle' }, 'F3'));
    svg.append(svgEl('text', { x: 36, y: 154, class: 'ac-sub' }, '200 Hz'));
    svg.append(svgEl('text', { x: W - 36, y: 154, class: 'ac-sub', 'text-anchor': 'end' }, '4 kHz'));
  } else {
    // struck bars, bells, and piano harmonicity spectrum
    const base = 132, inharm = /bell/i.test(st.model) ? 1.38 : /marimba/i.test(st.model) ? 1.18 : 1.03;
    svg.append(svgEl('line', { x1: 36, y1: base, x2: W - 36, y2: base, class: 'ac-axis' }));
    for (let n = 1; n <= 10; n++) {
      const freqPos = Math.pow(n, inharm);
      const x = 44 + (freqPos / Math.pow(10, inharm)) * (W - 88);
      const tilt = Math.pow(n, -0.45 - (1 - snap) * 1.15 - damp * 0.45);
      const h = Math.max(8, tilt * 92);
      svg.append(svgEl('rect', { x: (x - 8).toFixed(1), y: (base - h).toFixed(1), width: 16, height: h.toFixed(1), rx: 3, class: n === 1 ? 'ac-mark' : 'ac-body' }));
      svg.append(svgEl('text', { x: x.toFixed(1), y: 150, class: 'ac-sub', 'text-anchor': 'middle' }, String(n)));
    }
    svg.append(svgEl('text', { x: W / 2, y: 22, class: 'ac-label', 'text-anchor': 'middle' }, `${st.model.replace(/, model$/, '')} · Hammer ${Math.round(snap * 100)}% · Damping ${Math.round(damp * 100)}%`));
  }
  return svg;
}

root.S88LessonRoom.views.acoustics = (/** @type {any} */ c) => {
  const { A, U, live, ex } = c;
  const P = root.S88Plain, h = P.h;
  const picBox = h('div', { class: 'ac-pic-box' });
  const modelsBox = h('div', { class: 'ac-models', role: 'group', 'aria-label': 'Modeled instruments' });
  const controlsBox = h('div', { class: 'ac-controls' });
  const actionsBox = h('div', { class: 'ac-actions' });
  const el = h('div', { class: 'ac-view' }, picBox, modelsBox, controlsBox, actionsBox);
  /** @type {Map<string, any>} */ const sliders = new Map();

  return {
    el,
    play: 'acoustics.play',
    playing: () => !!A.playing(),
    paint() {
      const Room = A.acousticsRoom;
      if (!Room) return;
      const st = Room.now(), step = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show';
      live(picBox, [st.family, st.model, JSON.stringify(st.vals)].join('|'), () => {
        picBox.replaceChildren(drawPhysics(st));
      });
      const models = Room.modelsOf();
      modelsBox.hidden = models.length <= 1;
      live(modelsBox, [models.join(','), st.model, busy].join('|'), () => {
        modelsBox.replaceChildren(...models.map((/** @type {string} */ m) => h('button', {
          type: 'button',
          class: 'pl-b' + (m === st.model ? ' pl-go' : ''),
          'aria-pressed': String(m === st.model),
          disabled: busy,
          onclick: () => ex('acoustics.model', { name: m }),
        }, m.replace(/, model$/, ''))));
      });
      const keys = fin ? [] : (step.move || ['pos', 'damp', 'snap']);
      live(controlsBox, [U.room.step, fin, keys.join(','), busy].join('|'), () => {
        sliders.clear();
        const cards = keys.map((/** @type {string} */ k) => {
          const meta = Room.params[k];
          if (!meta) return null;
          const out = h('output', null, `${st.pct(k)}%`);
          const s = P.slider({
            id: 'ac.' + k, label: meta.label, min: meta.lo, max: meta.hi, step: 1,
            value: st.vals[k] ?? meta.lo, def: st.from[k] ?? meta.lo, disabled: busy,
            format: (/** @type {number} */ val) => `${Math.round(((val - meta.lo) / (meta.hi - meta.lo || 1)) * 100)}%`,
            set: (/** @type {number} */ val) => { out.textContent = `${Math.round(((val - meta.lo) / (meta.hi - meta.lo || 1)) * 100)}%`; ex('acoustics.set', { k, value: val }); },
          });
          sliders.set(k, { s, out, meta });
          return h('div', { class: 'ac-ctrl' }, h('div', { class: 'ac-ctrl-head' }, h('b', null, meta.label), out), s, h('small', null, meta.hint));
        }).filter(Boolean);
        controlsBox.replaceChildren(...cards);
      });
      for (const [k, { s, out, meta }] of sliders) {
        const val = st.vals[k] ?? meta.lo;
        const pct = `${Math.round(((val - meta.lo) / (meta.hi - meta.lo || 1)) * 100)}%`;
        if (out.textContent !== pct) out.textContent = pct;
        if (!P.dragging && s.sees) s.sees(val);
      }
      const canKeep = fin || !!step.keep;
      actionsBox.hidden = !canKeep;
      live(actionsBox, [canKeep, st.kept, busy].join('|'), () => {
        actionsBox.replaceChildren(h('button', {
          type: 'button',
          class: 'pl-b pl-go',
          disabled: busy || st.kept,
          onclick: () => ex('acoustics.keep'),
        }, st.kept ? 'Saved in session' : 'Keep instrument'));
      });
    },
  };
};
})(window);
