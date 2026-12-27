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

// What is drawn follows the instrument's own controls (st.vals: only those it has).
/** the vowels A E I O U: their first two formants, Hz */ const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870]];
/** how the partials of a struck thing lie over the lowest: a bar cut to 1, 4 and 10; a free tube; a string */
const PARTIALS = (/** @type {string} */ model) => /marimba/i.test(model) ? [1, 4, 10] : /bell/i.test(model) ? [1, 2.76, 5.4, 8.93, 13.34, 18.64]
  : Array.from({ length: 10 }, (_, i) => (i + 1) * Math.sqrt(1 + 0.0004 * (i + 1) ** 2));

function drawPhysics(/** @type {any} */ st) {
  const W = 520, H = 170;
  const p = (/** @type {string} */ k, /** @type {number} */ none = 0.5) => st.vals[k] == null ? none : st.vals[k] / (/^pos/.test(k) ? 127 : 100);
  const text = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ cls, /** @type {string} */ at, /** @type {string} */ t) => svg.append(svgEl('text', { x: x.toFixed(1), y, class: cls, 'text-anchor': at }, t));
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ac-pic', role: 'img', 'aria-label': `${st.model.replace(/, model$/, '')}: how it sounds` });
  if (st.family === 'plucked' || st.family === 'bowed') {
    // the string, bent where it is plucked or bowed (PLACE and PLUCK are both posY: the bridge to the neck)
    const bowed = st.family === 'bowed', x0 = 40, x1 = W - 40, y = 104, at = 0.04 + 0.46 * p('posY'), px = x0 + (x1 - x0) * at;
    const amp = bowed ? 34 : 24 + 30 * p('damp');
    svg.append(svgEl('rect', { x: x0 - 6, y: 60, width: 6, height: 70, rx: 2, class: 'ac-body' }), svgEl('rect', { x: x1, y: 60, width: 6, height: 70, rx: 2, class: 'ac-body' }));
    svg.append(svgEl('line', { x1: x0, y1: y, x2: x1, y2: y, class: 'ac-axis', 'stroke-dasharray': '4 4' }));
    svg.append(svgEl('polyline', { points: `${x0},${y} ${px.toFixed(1)},${y - amp} ${x1},${y}`, class: 'ac-wave' }), svgEl('circle', { cx: px.toFixed(1), cy: y - amp, r: 6, class: 'ac-mark' }));
    text(x0, 152, 'ac-sub', 'start', 'Bridge'); text(x1, 152, 'ac-sub', 'end', 'Nut');
    text(Math.max(x0 + 30, px), 36, 'ac-label', 'middle', bowed ? 'Bow' : 'Pluck');
  } else if (st.family === 'winds') {
    // the standing wave: a clarinet and brass are shut at the player's end, a flute is open at both
    const flute = /flute/i.test(st.model), brass = /trumpet|horn/i.test(st.model), x0 = 56, x1 = W - 56, cy = 84, r = 28, flare = brass ? 22 : 0;
    svg.append(svgEl('path', { d: `M${x0} ${cy - r}H${x1 - 70}Q${x1 - 20} ${cy - r} ${x1} ${cy - r - flare}V${cy + r + flare}Q${x1 - 20} ${cy + r} ${x1 - 70} ${cy + r}H${x0}Z`, class: 'ac-body' }));
    if (!flute) svg.append(svgEl('line', { x1: x0, y1: cy - r, x2: x0, y2: cy + r, class: 'ac-mark', 'stroke-width': 4 }));
    const swing = (r - 6) * (0.25 + 0.75 * p('pos'));
    for (const side of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= 48; i++) { const t = i / 48; pts.push(`${(x0 + (x1 - x0) * t).toFixed(1)},${(cy + side * swing * (flute ? Math.cos(t * Math.PI * 2) : Math.sin(t * Math.PI * 1.5))).toFixed(1)}`); }
      svg.append(svgEl('polyline', { points: pts.join(' '), class: 'ac-wave', opacity: side > 0 ? '1' : '0.45' }));
    }
    text(W / 2, 22, 'ac-label', 'middle', flute ? 'Open at both ends: every harmonic' : brass ? 'Shut at the lips, with a flared bell: every harmonic' : 'Shut at the reed: odd harmonics');
    text(x0, 160, 'ac-sub', 'start', flute ? 'Mouth hole' : brass ? 'Lips' : 'Reed'); text(x1, 160, 'ac-sub', 'end', flute ? 'Open end' : 'Bell');
  } else if (st.family === 'formants') {
    // the throat's peaks for the vowel chosen, moved up as it gets smaller
    const base = 132, v = p('pos', 0) * 4, a = VOWELS[Math.floor(v)], b = VOWELS[Math.min(4, Math.floor(v) + 1)], t = v % 1, size = 0.85 + 0.35 * p('posY');
    const [f1, f2] = [0, 1].map(i => (a[i] + (b[i] - a[i]) * t) * size), X = (/** @type {number} */ hz) => 36 + (W - 72) * Math.log(hz / 200) / Math.log(20), pts = [];
    svg.append(svgEl('line', { x1: 36, y1: base, x2: W - 36, y2: base, class: 'ac-axis' }));
    for (let x = 36; x <= W - 36; x += 4) pts.push(`${x},${(base - Math.min(96, 82 * Math.exp(-((x - X(f1)) ** 2) / 800) + 62 * Math.exp(-((x - X(f2)) ** 2) / 800))).toFixed(1)}`);
    svg.append(svgEl('polyline', { points: pts.join(' '), class: 'ac-wave' }));
    const near = X(f2) - X(f1) < 90;
    text(X(f1), 24, 'ac-label', near ? 'end' : 'middle', 'First, ' + Math.round(f1 / 10) * 10 + ' Hz'); text(X(f2), near ? 42 : 24, 'ac-label', near ? 'start' : 'middle', 'Second, ' + Math.round(f2 / 10) * 10 + ' Hz');
    text(36, 154, 'ac-sub', 'start', '200 Hz'); text(W - 36, 154, 'ac-sub', 'end', '4 kHz');
  } else {
    // where the partials lie, on a scale of octaves; the harder the hammer, the taller the high ones
    const base = 132, list = PARTIALS(st.model), X = (/** @type {number} */ r) => 50 + (W - 100) * Math.log2(r) / Math.log2(20);
    svg.append(svgEl('line', { x1: 36, y1: base, x2: W - 36, y2: base, class: 'ac-axis' }));
    list.forEach((r, i) => {
      const tall = Math.max(8, 92 * r ** -(1.3 - p('pos')));
      svg.append(svgEl('rect', { x: (X(r) - 5).toFixed(1), y: (base - tall).toFixed(1), width: 10, height: tall.toFixed(1), rx: 3, class: i ? 'ac-body' : 'ac-mark' }));
      if (list.length < 8 || i < 5) text(X(r), 150, 'ac-sub', 'middle', '\u00d7' + (Math.abs(r - Math.round(r)) < 0.03 ? Math.round(r) : r.toFixed(1)));
    });
    text(W / 2, 22, 'ac-label', 'middle', /marimba/i.test(st.model) ? 'A bar, cut so its partials fall in tune' : /bell/i.test(st.model) ? 'A tube: partials that belong to no one note' : 'A string: partials almost exactly in tune');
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
      const keys = fin ? [] : (step.move || []);
      live(controlsBox, [U.room.step, st.model, fin, keys.join(','), busy].join('|'), () => {
        sliders.clear();
        const cards = keys.map((/** @type {string} */ k) => {
          if (!(k in st.vals)) return null;
          const meta = Room.param(k);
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
