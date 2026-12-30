// THE PRODUCTION VIEW (ui/lesson-room.js; logic in ui/os/app/production-room.js): the control the step is about, ways to
// compare, and a picture of what that control does. Every picture is drawn from the song's own values, at the size it is seen.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const WAY_KEY = { solo: 'lesson-production-solo', bypass: 'lesson-production-bypass', mono: 'lesson-production-mono' };

/** @param {{ svg: any, M: any, Room: any, st: any, t: number }} p what is drawn: ST is the room now, T the step's part */
const PICTURES = {
  /** the four faders */
  gain: (p) => (/** @type {number} */ W) => {
    const { svg, Room, st, t } = p, H = 192, top = 30, base = 162, step = W / 4, wide = Math.min(48, step * 0.5), alone = st.solo.some(Boolean);
    return [H, msg('lesson-production-pic-gain'), Room.names.flatMap((/** @type {string} */ _, /** @type {number} */ i) => {
      const x = step * (i + 0.5), y = base - (base - top) * st.levels[i] / 100, on = i === t ? ' is-on' : '', quiet = alone && !st.solo[i] ? ' is-quiet' : '';
      return [
        svg('rect', { x: x - wide / 2, y: top, width: wide, height: base - top, rx: 3, class: 'pr-well' }),
        svg('rect', { x: x - wide / 2, y, width: wide, height: base - y, rx: 3, class: 'pr-bar' + on + quiet }),
        svg('text', { x, y: top - 8, class: 'pr-num' }, String(Math.round(st.levels[i]))),
        svg('text', { x, y: base + 20, class: 'pr-name' + on }, Room.nameOf(i)),
      ];
    })];
  },
  /** the EQ of one part, 20 Hz to 20 kHz: M.eqCurve is the engine's own */
  eq: (p) => (/** @type {number} */ W) => {
    const { svg, M, Room, st, t } = p, H = 204, x0 = 48, x1 = W - 18, y0 = 96, per = 5, eq = st.eq[t];
    const xOf = (/** @type {number} */ f) => x0 + (x1 - x0) * Math.log10(f / 20) / 3, yOf = (/** @type {number} */ d) => y0 - d * per, curve = M.eqCurve({ ...eq, on: 1 }, 48000);
    const line = Array.from({ length: 121 }, (_, i) => { const f = 20 * 1000 ** (i / 120); return `${i ? 'L' : 'M'}${xOf(f).toFixed(1)} ${yOf(st.bypass ? 0 : curve(f) || 0).toFixed(1)}`; }).join('');
    const k = p.k, at = k === 'eqLow' ? 50 : k === 'eqHigh' ? 14000 : /Mid/.test(k) ? M.eqMidHz(eq.midF ?? 55) : 0;
    return [H, msg('lesson-production-pic-eq', { name: Room.nameOf(t) }), [
      [12, 0, -12].flatMap(d => [svg('line', { x1: x0, y1: yOf(d), x2: x1, y2: yOf(d), class: d ? 'pr-grid' : 'pr-axis' }), svg('text', { x: x0 - 6, y: yOf(d) + 4, class: 'pr-num is-end' }, d > 0 ? '+12 dB' : d ? '\u221212' : '0')]),
      [100, 1000, 10000].flatMap(f => [svg('line', { x1: xOf(f), y1: 24, x2: xOf(f), y2: 168, class: 'pr-grid' }), svg('text', { x: xOf(f), y: 190, class: 'pr-num' }, msg('lesson-production-hz', { n: String(f) }))]),
      svg('path', { d: `${line}L${x1} ${y0}L${x0} ${y0}Z`, class: 'pr-fill' }), svg('path', { d: line, class: 'pr-curve' }),
      at && !st.bypass ? svg('circle', { cx: xOf(at), cy: yOf(curve(at) || 0), r: 6, class: 'pr-dot' }) : null,
      svg('text', { x: x1, y: 16, class: 'pr-name is-end' }, Room.nameOf(t) + (st.bypass ? ', ' + msg('lesson-production-bypassed') : '')),
    ]];
  },
  /** the compressor: how loud it lets a sound out, and what becomes of one loud hit in its first 100 ms (before the makeup) */
  dynamics: (p) => (/** @type {number} */ W) => {
    const { svg, Room, st, t } = p, H = 204, line = -60 + Room.read(t, 'compThresh') * 0.6, slope = 1 - 1 / Room.ratioOf(Room.read(t, 'compRatio')), attack = Room.attackOf(Room.read(t, 'compAttack'));
    const less = (/** @type {number} */ x) => st.bypass ? 0 : (Math.min(6, Math.max(0, x - line + 3)) ** 2 / 12 + Math.max(0, x - line - 3)) * slope; // (its soft knee, 6 dB)
    const s = Math.min(144, W * 0.42), xa = 36, ya = 24, yb = ya + 144, sx = s / 60, sy = 144 / 60, X = (/** @type {number} */ d) => xa + (d + 60) * sx, Y = (/** @type {number} */ d) => yb - (Math.max(-60, d) + 60) * sy;
    const out = Array.from({ length: 61 }, (_, i) => `${X(i - 60).toFixed(1)},${Y(i - 60 - less(i - 60)).toFixed(1)}`).join(' ');
    const xc = xa + s + 30, wide = W - xc - 12, T = (/** @type {number} */ ms) => xc + wide * ms / 100, hit = (/** @type {number} */ ms) => -6 - ms * 0.3; let g = 0;
    const kept = Array.from({ length: 201 }, (_, i) => { const ms = i / 2, want = less(hit(ms)); g += (want - g) * (1 - Math.exp(-0.5 / (want > g ? attack : 60))); return [T(ms), Y(hit(ms) - (i ? g : 0))]; });
    const area = (/** @type {number[][]} */ l) => `M${l.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}L${T(100).toFixed(1)} ${yb}L${xc} ${yb}Z`;
    return [H, msg('lesson-production-pic-dynamics', { name: Room.nameOf(t) }), [
      svg('rect', { x: xa, y: ya, width: s, height: 144, class: 'pr-well' }), svg('line', { x1: X(-60), y1: Y(-60), x2: X(0), y2: Y(0), class: 'pr-grid is-dash' }),
      svg('line', { x1: X(line), y1: ya, x2: X(line), y2: yb, class: 'pr-axis is-dash' }), svg('polyline', { points: out, class: 'pr-curve' }), svg('circle', { cx: X(line), cy: Y(line - less(line)), r: 6, class: 'pr-dot' }),
      svg('text', { x: xa, y: 16, class: 'pr-num is-start' }, msg('lesson-production-out')), svg('text', { x: xa - 6, y: ya + 10, class: 'pr-num is-end' }, '0'), svg('text', { x: xa - 6, y: yb, class: 'pr-num is-end' }, '\u221260'),
      svg('text', { x: xa + s / 2, y: yb + 20, class: 'pr-num' }, msg('lesson-production-in')),
      svg('path', { d: area([[T(0), Y(hit(0))], [T(100), Y(hit(100))]]), class: 'pr-ghost' }), svg('path', { d: area(kept), class: 'pr-fill is-strong' }),
      svg('text', { x: xc, y: 16, class: 'pr-num is-start' }, msg('lesson-production-hit')), svg('text', { x: xc, y: yb + 20, class: 'pr-num is-start' }, '0'), svg('text', { x: xc + wide, y: yb + 20, class: 'pr-num is-end' }, msg('lesson-production-ms', { n: '100' })),
    ]];
  },
  /** a line for each part, left to right. The ring round it is how much of the hall it has */
  space: (p) => (/** @type {number} */ W) => {
    const { svg, Room, st, t } = p, row = 39, H = row * 4 + 36, x0 = 66, x1 = W - 114, mid = (x0 + x1) / 2, half = (x1 - x0) / 2, wide = st.mono ? 0 : st.mix.width / 100;
    return [H, msg('lesson-production-pic-space'), [
      svg('line', { x1: mid, y1: 6, x2: mid, y2: row * 4 + 3, class: 'pr-axis is-dash' }),
      Room.names.flatMap((/** @type {string} */ _, /** @type {number} */ i) => {
        const y = row * (i + 0.5) + 3, x = mid + half * Math.max(-1, Math.min(1, st.pans[i] / 100 * wide)), on = i === t && !/width/.test(p.k) ? ' is-on' : '';
        return [svg('line', { x1: x0, y1: y, x2: x1, y2: y, class: 'pr-grid' }), svg('circle', { cx: x, cy: y, r: 7 + st.sends[i] * 0.11, class: 'pr-hall' }), svg('circle', { cx: x, cy: y, r: 6, class: 'pr-spot' + on }),
          svg('text', { x: 6, y: y + 4, class: 'pr-name is-start' + on }, Room.nameOf(i)), svg('text', { x: W - 6, y: y + 4, class: 'pr-num is-end' }, msg('lesson-production-reverb-of', { n: String(Math.round(st.sends[i])) }))];
      }),
      st.mono ? svg('text', { x: mid, y: H - 9, class: 'pr-num' }, msg('lesson-production-one-speaker')) : [svg('text', { x: x0, y: H - 9, class: 'pr-num is-start' }, msg('lesson-production-left')), svg('text', { x: x1, y: H - 9, class: 'pr-num is-end' }, msg('lesson-production-right'))],
    ]];
  },
  /** the end of the chain: what the drive does to a wave, how far the glue pulls loud moments down, where the limiter stops */
  master: (p) => (/** @type {number} */ W) => {
    const { svg, Room, st } = p, H = 186, gap = 12, w = (W - gap * 2) / 3, top = 30, mid = 90, off = st.bypass;
    const drive = off ? 0 : Room.read(0, 'drive'), glue = off ? 0 : st.mix.glue, gain = 1 + 0.24 * drive, ceiling = 54 * 10 ** (st.mix.ceiling / 20);
    const wave = (/** @type {number} */ x, /** @type {(v: number) => number} */ f) => Array.from({ length: 73 }, (_, i) => `${(x + 6 + (w - 12) * i / 72).toFixed(1)},${(mid - f(i / 72)).toFixed(1)}`).join(' ');
    const sine = (/** @type {number} */ u) => Math.sin(u * 4 * Math.PI), beat = (/** @type {number} */ u) => Math.exp(-(u * 2 % 1) * 5), pumped = (/** @type {number} */ u) => 0.35 + 0.65 * beat(u);
    const tall = (/** @type {number} */ u) => 66 * Math.sin(u * 14 * Math.PI) * (0.55 + 0.45 * Math.cos(u * 4 * Math.PI)), held = (/** @type {number} */ v) => off ? v : Math.max(-ceiling, Math.min(ceiling, v));
    const ghost = (/** @type {number} */ x, /** @type {any} */ f) => svg('polyline', { points: wave(x, f), class: 'pr-grid' }), now = (/** @type {number} */ x, /** @type {any} */ f) => svg('polyline', { points: wave(x, f), class: 'pr-curve' });
    const keys = ['drive', 'glue', 'ceiling'], xs = [0, w + gap, (w + gap) * 2];
    return [H, msg('lesson-production-pic-master'), [
      xs.map((x, i) => svg('rect', { x, y: top - 6, width: w, height: 132, rx: 3, class: 'pr-well' + (keys[i] === p.k ? ' is-on' : '') })),
      ghost(xs[0], (/** @type {number} */ u) => 48 * sine(u)), now(xs[0], (/** @type {number} */ u) => 48 * Math.tanh(gain * sine(u)) / Math.tanh(gain) * (1 - drive * 0.002)),
      ghost(xs[1], (/** @type {number} */ u) => 96 * pumped(u) - 48), now(xs[1], (/** @type {number} */ u) => 96 * pumped(u) * (1 - glue / 100 * 0.6 * beat(u)) - 48),
      svg('polyline', { points: wave(xs[2], tall), class: 'pr-grid' }), now(xs[2], (/** @type {number} */ u) => held(tall(u))), off ? null : [1, -1].map(q => svg('line', { x1: xs[2] + 3, y1: mid - q * ceiling, x2: xs[2] + w - 3, y2: mid - q * ceiling, class: 'pr-axis is-dash' })),
      xs.map((x, i) => svg('text', { x: x + w / 2, y: 16, class: 'pr-name' }, i < 2 ? Room.controls[keys[i]].label : msg('lesson-production-limiter'))),
      xs.map((x, i) => svg('text', { x: x + w / 2, y: 174, class: 'pr-num' }, off ? '\u2013' : Room.controls[keys[i]].fmt([drive, glue, st.mix.ceiling][i]))),
    ]];
  },
};
/** (the drive is on one part, which can be heard alone) */ const waysOf = (/** @type {string} */ mode, /** @type {string} */ k) => k === 'drive' ? ['solo', ...WAYS[mode]] : WAYS[mode];
/** the ways of comparing each kind of step has */ const WAYS = /** @type {Record<string, string[]>} */ ({ gain: ['solo'], eq: ['solo', 'bypass'], dynamics: ['solo', 'bypass'], space: ['solo', 'mono'], master: ['bypass', 'mono'] });

root.S88LessonRoom.views.production = (/** @type {any} */ c) => {
  const { A, U, M, svg, live, ex } = c, P = root.S88Plain, h = P.h, pic = c.picture();
  const parts = h('div', { class: 'pr-tools', role: 'group', 'aria-label': msg('lesson-production-parts') }), ways = h('div', { class: 'pr-tools', role: 'group', 'aria-label': msg('lesson-production-compare') });
  const controls = h('div', { class: 'pr-controls' }), end = h('div', { class: 'pr-tools' });
  const el = h('div', { class: 'pr-view' }, h('div', { class: 'pr-top' }, parts, ways), h('div', { class: 'pr-pic' }, pic.el), controls, end);
  /** @type {any} */ let slider = null;
  const toggle = (/** @type {string} */ text, /** @type {boolean} */ on, /** @type {boolean} */ off, /** @type {() => void} */ act) => h('button', { type: 'button', class: 'pl-b' + (on ? ' active' : ''), 'aria-pressed': String(on), disabled: off, onclick: act }, text);

  return {
    el, keeps: true,
    play: 'studio.play',
    playing: () => !!A.playing(),
    close: pic.close,
    paint() {
      const Room = A.productionRoom, st = Room.now(), step = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show';
      const mode = PICTURES[step.view] ? step.view : 'gain', k = fin ? '' : (step.move || [])[0] || '', t = k ? step.track ?? 0 : st.track;
      // (a step about one control of one part shows that part: the others are chosen where there is something to choose)
      const choose = !k && WAYS[mode].includes('solo') && !step.keep;
      live(parts, [choose, st.track, busy].join('|'), () => { parts.hidden = !choose; parts.replaceChildren(...(choose ? Room.names.map((/** @type {string} */ _, /** @type {number} */ i) => toggle(Room.nameOf(i), i === st.track, busy, () => ex('prod.track', { t: i }))) : [])); });
      const on = { solo: !!st.solo[t], bypass: st.bypass, mono: st.mono }, act = { solo: () => ex('prod.solo', { t }), bypass: () => ex('prod.bypass'), mono: () => ex('prod.mono') };
      live(ways, [mode, k, t, on.solo, on.bypass, on.mono, busy].join('|'), () => ways.replaceChildren(...waysOf(mode, k).map(w => toggle(msg(WAY_KEY[w] || 'lesson-production-solo'), on[w], busy, act[w]))));
      const comp = ['compThresh', 'compRatio', 'compAttack', 'drive'].map(q => Room.read(q === 'drive' ? 0 : t, q));
      pic.show(JSON.stringify([mode, t, k, st.solo, st.bypass, st.mono, st.levels, st.pans, st.sends, st.eq[t], st.mix, comp]), PICTURES[mode]({ svg, M, Room, st, t, k }));
      live(controls, [U.room.step, k, busy].join('|'), () => {
        slider = null; controls.hidden = !k; if (!k) return controls.replaceChildren();
        const meta = Room.controls[k], v = Room.read(t, k), name = (meta.scope === 'mix' ? '' : Room.nameOf(t) + ' ') + meta.label, out = h('output', null, meta.fmt(v));
        const s = P.slider({ id: 'pr.' + k, label: name, min: meta.lo, max: meta.hi, step: k === 'ceiling' ? 0.5 : 1, value: v, def: v, disabled: busy, format: meta.fmt, set: (/** @type {number} */ x) => { out.textContent = meta.fmt(x); ex('prod.set', { track: t, k, value: x }); } });
        slider = { s, out, meta }; controls.replaceChildren(h('div', { class: 'pr-head' }, h('b', null, name), out), s);
      });
      if (slider) { const v = Room.read(t, k), text = slider.meta.fmt(v); if (slider.out.textContent !== text) slider.out.textContent = text; if (!P.dragging && slider.s.sees) slider.s.sees(v); }
      const keep = !!c.keep && (fin || !!step.keep);
      live(end, [keep, st.kept, busy].join('|'), () => {
        end.hidden = !keep;
        end.replaceChildren(st.kept ? h('p', { class: 'pr-note', role: 'status' }, msg('lesson-production-kept')) : h('button', { type: 'button', class: 'pl-b pl-go', disabled: busy, title: msg('lesson-production-keep-tip'), onclick: () => { if (A.productionRoom.ready() && c.keep(true)) ex('prod.keep'); } }, msg('lesson-production-keep')));
      });
    },
  };
};
})(window);
