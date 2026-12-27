// THE PRODUCTION VIEW (ui/lesson-room.js; logic in ui/os/app/production-room.js).
// Uses normal S88Plain controls (slider, .pl-b, .pl-go) and live SVG analyzers (EQ curve, compressor curve, stereo stage, meters).
(function (root) {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (/** @type {string} */ tag, /** @type {Record<string, any>} */ attrs, /** @type {any[]} */ ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) e.setAttribute(k, String(v));
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
};

function drawAnalyzer(/** @type {any} */ st, /** @type {string} */ mode, /** @type {any} */ M, /** @type {any} */ Room) {
  const W = 520, H = 175, t = st.track || 0;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pr-pic', role: 'img', 'aria-label': `Production ${mode} analyzer` });
  if (mode === 'eq') {
    const eq = st.eq[t] || M.EQ_DEFAULTS(), midY = 88;
    for (const y of [28, 58, 88, 118, 148]) svg.append(svgEl('line', { x1: 38, y1: y, x2: W - 20, y2: y, class: y === 88 ? 'pr-axis' : 'pr-grid' }));
    const fn = M.eqCurve ? M.eqCurve(eq, 48000) : () => 0;
    const curve = [];
    for (let i = 0; i <= 60; i++) {
      const f = 20 * Math.pow(1000, i / 60);
      const db = st.bypass ? 0 : Number(fn(f) || 0);
      const x = 38 + ((W - 58) * i) / 60;
      const y = Math.max(16, Math.min(156, midY - db * 3.8));
      curve.push([x, y]);
    }
    const lineD = curve.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    svg.append(svgEl('path', { d: `${lineD}L${W - 20} ${midY}L38 ${midY}Z`, class: 'pr-fill' }));
    svg.append(svgEl('path', { d: lineD, class: 'pr-curve' }));
    svg.append(svgEl('text', { x: 38, y: 168, class: 'pr-sub' }, '20 Hz'));
    svg.append(svgEl('text', { x: W * 0.35, y: 168, class: 'pr-sub', 'text-anchor': 'middle' }, '250 Hz'));
    svg.append(svgEl('text', { x: W * 0.65, y: 168, class: 'pr-sub', 'text-anchor': 'middle' }, '2 kHz'));
    svg.append(svgEl('text', { x: W - 20, y: 168, class: 'pr-sub', 'text-anchor': 'end' }, '20 kHz'));
    svg.append(svgEl('text', { x: 32, y: 92, class: 'pr-sub', 'text-anchor': 'end' }, '0dB'));
    svg.append(svgEl('text', { x: W - 20, y: 20, class: 'pr-lbl', 'text-anchor': 'end' }, `${Room.names[t]}${st.bypass ? ' (bypassed)' : ''}`));
  } else if (mode === 'dynamics') {
    const th = Room.read(t, 'compThresh'), rat = Room.ratioOf(Room.read(t, 'compRatio'));
    const x0 = 150, y0 = 150, sz = 128, thN = th / 100;
    svg.append(svgEl('rect', { x: x0, y: y0 - sz, width: sz, height: sz, class: 'pr-grid' }));
    svg.append(svgEl('line', { x1: x0, y1: y0, x2: x0 + sz, y2: y0 - sz, class: 'pr-axis', 'stroke-dasharray': '4 4' }));
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const inp = i / 24;
      const out = st.bypass ? inp : (inp <= thN ? inp : thN + (inp - thN) / rat);
      pts.push(`${(x0 + inp * sz).toFixed(1)},${(y0 - out * sz).toFixed(1)}`);
    }
    svg.append(svgEl('polyline', { points: pts.join(' '), class: 'pr-curve' }));
    svg.append(svgEl('circle', { cx: (x0 + thN * sz).toFixed(1), cy: (y0 - thN * sz).toFixed(1), r: 5, class: 'pr-dot' }));
    svg.append(svgEl('text', { x: x0 + sz + 24, y: 60, class: 'pr-lbl' }, `${Room.names[t]} Compressor`));
    svg.append(svgEl('text', { x: x0 + sz + 24, y: 82, class: 'pr-sub' }, `Threshold: ${Math.round(-60 + th * 0.6)} dB`));
    svg.append(svgEl('text', { x: x0 + sz + 24, y: 102, class: 'pr-sub' }, `Ratio: ${rat.toFixed(1)}:1`));
    svg.append(svgEl('text', { x: x0 + sz + 24, y: 122, class: 'pr-sub' }, `Attack: ${Room.controls.compAttack.fmt(Room.read(t, 'compAttack'))}`));
  } else if (mode === 'space') {
    const cx = W / 2, base = 152, wScale = st.mono ? 0 : (st.mix.width ?? 100) / 100;
    svg.append(svgEl('path', { d: `M60 ${base} A 200 130 0 0 1 ${W - 60} ${base}`, class: 'pr-grid' }));
    svg.append(svgEl('line', { x1: cx, y1: 22, x2: cx, y2: base, class: 'pr-axis', 'stroke-dasharray': '4 4' }));
    Room.names.forEach((/** @type {string} */ nm, /** @type {number} */ i) => {
      const pan = ((st.pans[i] ?? 0) / 100) * Math.min(1.4, wScale);
      const send = (st.sends[i] ?? 0) / 100;
      const x = cx + pan * 150, y = base - 22 - send * 96;
      svg.append(svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: i === t ? 12 : 9, class: i === t ? 'pr-dot' : 'pr-bar' }));
      svg.append(svgEl('text', { x: x.toFixed(1), y: (y - 16).toFixed(1), class: 'pr-sub', 'text-anchor': 'middle' }, nm));
    });
    svg.append(svgEl('text', { x: 60, y: 168, class: 'pr-sub' }, 'Left'));
    svg.append(svgEl('text', { x: cx, y: 168, class: 'pr-sub', 'text-anchor': 'middle' }, st.mono ? 'MONO SUM' : 'Center'));
    svg.append(svgEl('text', { x: W - 60, y: 168, class: 'pr-sub', 'text-anchor': 'end' }, 'Right'));
  } else {
    // gain / master level bars
    const base = 142;
    svg.append(svgEl('line', { x1: 48, y1: base, x2: W - 48, y2: base, class: 'pr-axis' }));
    svg.append(svgEl('line', { x1: 48, y1: 40, x2: W - 48, y2: 40, class: 'pr-grid', 'stroke-dasharray': '4 4' }));
    svg.append(svgEl('text', { x: 42, y: 44, class: 'pr-sub', 'text-anchor': 'end' }, '0 dB'));
    Room.names.forEach((/** @type {string} */ nm, /** @type {number} */ i) => {
      const lv = st.levels[i] ?? 80, h = Math.max(4, lv * 1.02);
      const x = 90 + i * 96;
      svg.append(svgEl('rect', { x, y: (base - h).toFixed(1), width: 44, height: h.toFixed(1), rx: 4, class: i === t ? 'pr-dot' : 'pr-bar' }));
      svg.append(svgEl('text', { x: x + 22, y: base + 18, class: 'pr-sub', 'text-anchor': 'middle' }, nm));
      svg.append(svgEl('text', { x: x + 22, y: (base - h - 6).toFixed(1), class: 'pr-lbl', 'text-anchor': 'middle' }, String(Math.round(lv))));
    });
    if (mode === 'master') {
      svg.append(svgEl('text', { x: W - 48, y: 20, class: 'pr-lbl', 'text-anchor': 'end' }, `Glue ${st.mix.glue ?? 0}% · Ceiling ${(st.mix.ceiling ?? -1).toFixed(1)} dB`));
    }
  }
  return svg;
}

root.S88LessonRoom.views.production = (/** @type {any} */ c) => {
  const { A, U, M, live, ex } = c;
  const P = root.S88Plain, h = P.h;
  const tracksBox = h('div', { class: 'pr-tracks', role: 'group', 'aria-label': 'Tracks' });
  const toolsBox = h('div', { class: 'pr-tools', role: 'group', 'aria-label': 'Compare tools' });
  const top = h('div', { class: 'pr-top' }, tracksBox, toolsBox);
  const picBox = h('div', { class: 'pr-pic-box' });
  const controlsBox = h('div', { class: 'pr-controls' });
  const actionsBox = h('div', { class: 'pr-actions' });
  const el = h('div', { class: 'pr-view' }, top, picBox, controlsBox, actionsBox);
  /** @type {Map<string, any>} */ const sliders = new Map();

  return {
    el,
    play: 'room.play',
    playing: () => !!A.playing(),
    paint() {
      const Room = A.productionRoom;
      if (!Room) return;
      const st = Room.now(), step = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show';
      const mode = step.view || 'gain';
      const soloNow = (M.song.tracks[st.track] && M.song.tracks[st.track].solo) || 0;
      live(tracksBox, [st.track, busy].join('|'), () => {
        tracksBox.replaceChildren(...Room.names.map((/** @type {string} */ nm, /** @type {number} */ i) => h('button', {
          type: 'button',
          class: 'pl-b' + (i === st.track ? ' pl-go' : ''),
          'aria-pressed': String(i === st.track),
          disabled: busy,
          onclick: () => ex('prod.track', { t: i }),
        }, nm[0] + nm.slice(1).toLowerCase())));
      });
      live(toolsBox, [st.bypass, st.mono, soloNow, busy].join('|'), () => {
        toolsBox.replaceChildren(
          h('button', { type: 'button', class: 'pl-b' + (soloNow ? ' pl-go' : ''), 'aria-pressed': String(!!soloNow), disabled: busy, onclick: () => ex('prod.solo', { t: st.track }) }, soloNow ? 'Unsolo' : 'Solo'),
          h('button', { type: 'button', class: 'pl-b' + (st.bypass ? ' pl-go' : ''), 'aria-pressed': String(st.bypass), disabled: busy, onclick: () => ex('prod.bypass') }, st.bypass ? 'FX Bypassed' : 'Bypass A/B'),
          h('button', { type: 'button', class: 'pl-b' + (st.mono ? ' pl-go' : ''), 'aria-pressed': String(st.mono), disabled: busy, onclick: () => ex('prod.mono') }, st.mono ? 'Mono On' : 'Check Mono'),
        );
      });
      live(picBox, JSON.stringify([mode, st.track, st.bypass, st.mono, st.levels, st.pans, st.sends, st.eq[st.track], st.mix, Room.read(st.track, 'compThresh'), Room.read(st.track, 'compRatio')]), () => {
        picBox.replaceChildren(drawAnalyzer(st, mode, M, Room));
      });
      const keys = fin ? [] : (step.move || ['level', 'pan', 'send']);
      live(controlsBox, [U.room.step, st.track, fin, keys.join(','), busy].join('|'), () => {
        sliders.clear();
        controlsBox.replaceChildren(...keys.map((/** @type {string} */ k) => {
          const meta = Room.controls[k];
          if (!meta) return null;
          const v = Room.read(st.track, k);
          const fmt = meta.fmt || ((x) => String(Math.round(x)));
          const out = h('output', null, fmt(v));
          const s = P.slider({
            id: 'pr.' + k, label: meta.label, min: meta.lo, max: meta.hi, step: k === 'ceiling' ? 0.5 : 1,
            value: v, def: v, disabled: busy, format: fmt,
            set: (/** @type {number} */ val) => { out.textContent = fmt(val); ex('prod.set', { track: st.track, k, value: val }); },
          });
          sliders.set(k, { s, out, meta, fmt });
          return h('div', { class: 'pr-ctrl' }, h('div', { class: 'pr-ctrl-head' }, h('b', null, meta.label), out), s);
        }).filter(Boolean));
      });
      for (const [k, { s, out, fmt }] of sliders) {
        const val = Room.read(st.track, k), text = fmt(val);
        if (out.textContent !== text) out.textContent = text;
        if (!P.dragging && s.sees) s.sees(val);
      }
      const canKeep = fin || !!step.keep;
      actionsBox.hidden = !canKeep;
      live(actionsBox, [canKeep, st.kept, busy].join('|'), () => {
        actionsBox.replaceChildren(h('button', {
          type: 'button',
          class: 'pl-b pl-go',
          disabled: busy || st.kept,
          onclick: () => ex('prod.keep'),
        }, st.kept ? 'Mix saved' : 'Keep mix'));
      });
    },
  };
};
})(window);
