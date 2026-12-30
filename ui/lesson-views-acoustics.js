// THE ACOUSTICS VIEW (ui/lesson-room.js; logic in ui/os/app/acoustics-room.js): the instrument, the controls the step is
// about, and a picture of what they do. The numbers in a picture are the engine's (src/stellate88), named where they are used,
// or stand for no number: how strong a partial is drawn is a shape, from the same rule.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const count = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => i + 1);

/** the tall peaks of each vowel, A E I O U, Hz (Choir.cpp's VOWELS, the men's) */ const VOWELS = [[704, 1124], [425, 1673], [301, 1798], [461, 809], [319, 706]];
/** what a struck thing sounds, over its note: [ratio, how strong at first]. A bar is cut to 1, 4 and 10; a bell's are measured
 * in the engine, C4 to G4, and hold no note (tests/lessons-all.test.mjs); a string is a little sharp of whole numbers */
const STRUCK = (/** @type {string} */ model) => /Marimba/.test(model) ? [[1, 1], [4, 0.4], [10, 0.2]] : /bells/.test(model) ? [[1, 0], [2, 0.45], [2.95, 0.95], [4.03, 0.9], [5.25, 0.5], [6.6, 0.35], [8.05, 0.2]]
  : count(8).map(n => [n * Math.sqrt((1 + 0.0004 * n * n) / 1.0004), n ** -0.7]);

/** @param {any} svg @param {any} st */
function painter(svg, st) {
  const p = (/** @type {string} */ k, none = 0.5) => st.vals[k] == null ? none : st.vals[k] / (/^pos/.test(k) ? 127 : 100);
  const text = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ words, cls = '') => svg('text', { x, y, class: 'ac-text ' + cls }, words);
  const line = (/** @type {number[][]} */ l, /** @type {string} */ cls) => svg('polyline', { points: l.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), class: cls });
  const many = (/** @type {number} */ n, /** @type {(u: number) => number[]} */ f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  /** bars in a box: [name, how tall 0..1, hollow]. They stand under a line of words */
  const bars = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ title, /** @type {any[][]} */ list) => [
    text(x, y + 10, title), svg('line', { x1: x, y1: y + h - 18, x2: x + w, y2: y + h - 18, class: 'ac-axis' }),
    list.flatMap(([name, tall, hollow], i) => { const step = w / list.length, wide = Math.min(15, step * 0.55), cx = x + step * (i + 0.5), high = hollow ? 24 : Math.max(1.5, clamp(tall, 0, 1) * (h - 45));
      return [svg('rect', { x: cx - wide / 2, y: y + h - 18 - high, width: wide, height: high, class: hollow ? 'ac-hollow' : 'ac-bar' }), step < 27 && i % 2 && list.some(q => q[0].length > 2) ? null : text(cx, y + h - 3, name, 'is-mid')]; }),
  ];
  /** how a note dies away over some seconds, LAST being how long it takes to all but go */
  const tail = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ last) => {
    const b = y + h - 18, shape = many(48, u => [x + w * u, b - (h - 42) * Math.exp(-u * 4 * 4.6 / last)]);
    return [text(x, y + 10, msg('lesson-acoustics-ring')), svg('polygon', { points: [[x, b], ...shape, [x + w, b]].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), class: 'ac-fill' }), line(shape, 'ac-wave'), svg('line', { x1: x, y1: b, x2: x + w, y2: b, class: 'ac-axis' }), text(x, y + h - 3, '0'), text(x + w, y + h - 3, msg('lesson-acoustics-seconds', { n: '4' }), 'is-end')];
  };
  return { p, text, line, many, bars, tail };
}
/** two boxes side by side: where the second begins, and how wide each is */ const half = (/** @type {number} */ W) => { const w = Math.min(330, (W - 24) / 2); return [w, w + 24]; };

const PICTURES = /** @type {Record<string, (svg: any, st: any) => (W: number) => [number, any]>} */ ({
  /** a string, pulled aside where it is plucked. How strong each partial begins is sin(n pi b)/n, b the place (Guitar.cpp) */
  plucked: (svg, st) => W => {
    const { p, text, line, bars, tail } = painter(svg, st), x0 = 18, x1 = W - 18, y = 72, b = clamp(0.2 * 2 ** ((p('posY') - 0.5) * 2.4), 0.015, 0.5), px = x0 + (x1 - x0) * b, [w, second] = half(W);
    const list = count(8).map(n => [String(n), Math.abs(Math.sin(n * Math.PI * b)) / n / Math.max(0.3, Math.sin(Math.PI * b)) * (0.45 + 0.55 * Math.sin(Math.PI * b)) * Math.exp(-(n - 1) * 0.2 * (1 - p('pos')))]);
    return [246, [
      svg('rect', { x: 0, y: 36, width: x0, height: 60, rx: 3, class: 'ac-body', 'fill-opacity': 0.25 + 0.75 * p('snap') }), svg('rect', { x: x1, y: 48, width: 6, height: 36, rx: 2, class: 'ac-body' }),
      svg('line', { x1: x0, y1: y, x2: x1, y2: y, class: 'ac-axis is-dash' }), line([[x0, y], [px, y - 36], [x1, y]], 'ac-wave'), svg('circle', { cx: px, cy: y - 36, r: 3 + 4 * (1 - p('pos')), class: 'ac-mark' }),
      text(clamp(px, 24, W - 30), 18, msg('lesson-acoustics-k-pluck'), 'is-mid is-ink'), text(0, 114, msg('lesson-acoustics-bridge')), text(W, 114, msg('lesson-acoustics-neck'), 'is-end'),
      bars(0, 132, w, 114, msg('lesson-acoustics-partials'), list), tail(second, 132, w, 114, 0.25 * 2 ** (p('damp') * 6)),
    ]];
  },
  /** a bow on a string. It swings as wide as the bow is fast, and wider the nearer the bridge; the bow never goes past 0.3 (Bowed.cpp) */
  bowed: (svg, st) => W => {
    const { p, text, line, many } = painter(svg, st), x0 = 18, x1 = W - 18, y = 84, violin = /Violin/.test(st.model), at = clamp((violin ? 0.13 : 0.1) + 0.22 * (p('posY') - (violin ? 0.425 : 0.142)), 0.025, 0.3), px = x0 + (x1 - x0) * at;
    const pace = (p('posZ') - 0.5) * 2, swing = clamp(33 * Math.abs(pace) * (0.1 / at) ** 0.8 * (0.4 + 0.6 * Math.min(1, p('pos') * 2)), 0, 36), press = 3 + 9 * p('pos'), open = p('breath');
    const lens = (/** @type {number} */ s) => many(40, u => [x0 + (x1 - x0) * u, y + s * swing * 4 * u * (1 - u)]), corner = 0.62;
    return [204, [
      svg('rect', { x: 0, y: 42, width: x0, height: 84, rx: 3, class: 'ac-body' }), svg('rect', { x: x1, y: 60, width: 6, height: 48, rx: 2, class: 'ac-body' }),
      svg('polygon', { points: [...lens(1), ...lens(-1).reverse()].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), class: 'ac-fill' }),
      line([[x0, y], [x0 + (x1 - x0) * corner, y - swing * 4 * corner * (1 - corner)], [x1, y]], 'ac-wave'),
      svg('line', { x1: px, y1: 30, x2: px, y2: 129, class: 'ac-bow', style: `stroke-width:${press.toFixed(1)}px` }),
      Math.abs(pace) < 0.06 ? null : line(pace > 0 ? [[px + 15, 30], [px + 15, 30 + 60 * pace * 0.6], [px + 11, 24 + 60 * pace * 0.6], [px + 15, 30 + 60 * pace * 0.6], [px + 19, 24 + 60 * pace * 0.6]] : [[px + 15, 66], [px + 15, 66 + 36 * pace], [px + 11, 72 + 36 * pace], [px + 15, 66 + 36 * pace], [px + 19, 72 + 36 * pace]], 'ac-arrow'),
      text(clamp(px, 15, W - 30), 18, msg('lesson-acoustics-k-bow'), 'is-mid is-ink'), text(0, 144, msg('lesson-acoustics-bridge')), text(W, 144, msg('lesson-acoustics-neck'), 'is-end'),
      text(0, 168, msg('lesson-acoustics-open-strings')), [174, 183, 192].map((q, i) => line(many(80, u => [x0 + (x1 - x0) * u, q + 4 * open * Math.sin(Math.PI * u) * Math.sin(u * Math.PI * (6 + 2 * i))]), 'ac-open')),
    ]];
  },
  /** the air in the tube: how the pressure swings along it, and how strong each harmonic is */
  winds: (svg, st) => W => {
    const { p, text, many, bars } = painter(svg, st), flute = /Flute/.test(st.model), reed = /Clarinet/.test(st.model), trumpet = /Trumpet/.test(st.model), brass = !flute && !reed, blow = p('pos'), lip = p('posY'), stop = brass ? p('snap', 0) : 0;
    const x0 = 42, x1 = W - 18, y = 66, r = 21, flare = brass ? 24 : reed ? 9 : 0, shut = reed ? clamp((lip - 0.8) / 0.12, 0, 1) : 0, muted = trumpet ? clamp(stop / 0.25, 0, 1) : clamp((stop - 0.2) / 0.7, 0, 1), swing = (r - 5) * blow * (1 - shut) * (1 - 0.6 * muted);
    // (shut at one end, the pressure swings most there; open at both, in the middle. In a flared bell the wave turns back before the end)
    const air = (/** @type {number} */ u) => flute ? Math.sin(Math.PI * u) : brass ? Math.cos(1.5 * Math.PI * Math.min(1, u / 0.86)) : Math.cos(Math.PI / 2 * u), lens = (/** @type {number} */ s) => many(48, u => [x0 + (x1 - x0) * u, y + s * swing * air(u)]);
    const list = count(8).map(n => [String(n), (1 - shut) * (0.35 + 0.65 * blow) * (1 - 0.55 * muted) * (reed ? (n % 2 ? n ** -0.75 : 0.12 * n ** -0.2) : flute ? n ** -(1.7 - 0.5 * blow) : n ** -(1.9 - 1.6 * blow) * (n < 4 ? 1 - 0.6 * muted : 1))]);
    const hand = 30 * muted;
    return [234, [
      text(0, 12, flute ? msg('lesson-acoustics-flute-ends') : brass ? msg('lesson-acoustics-brass-ends') : shut > 0.5 ? msg('lesson-acoustics-choked') : msg('lesson-acoustics-reed-ends'), 'is-ink'),
      svg('path', { d: `M${x0} ${y - r}H${x1 - 66}Q${x1 - 18} ${y - r} ${x1} ${y - r - flare}V${y + r + flare}Q${x1 - 18} ${y + r} ${x1 - 66} ${y + r}H${x0}Z`, class: 'ac-tube' }),
      svg('polygon', { points: [...lens(1), ...lens(-1).reverse()].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), class: 'ac-fill' }), svg('polyline', { points: lens(1).map(q => q.join(',')).join(' '), class: 'ac-wave' }), svg('polyline', { points: lens(-1).map(q => q.join(',')).join(' '), class: 'ac-wave' }),
      // the player's end: a reed that opens less the harder it is bitten, two lips, or a jet of air at an edge
      reed ? [svg('line', { x1: x0, y1: y - r, x2: x0, y2: y + r, class: 'ac-axis' }), svg('path', { d: `M6 ${y + r}L${x0} ${y + r - 2 * r * Math.min(1, 0.3 + 0.75 * lip)}`, class: 'ac-reed' })]
        : flute ? svg('path', { d: `M${x0 - 6 - 24 * p('damp')} ${y - 27}L${x0 + 6} ${y - r + 12 * (0.5 - lip)}${p('snap', 0) > 0.05 ? `m-9 -9l6 -4m-12 -2l6 -4` : ''}`, class: 'ac-arrow' })
          : [1, -1].map(s => svg('ellipse', { cx: x0 - 6, cy: y + s * (12 - 4 * lip), rx: 6, ry: 9, class: 'ac-lip' })),
      muted ? trumpet ? svg('path', { d: `M${x1 - 48} ${y - 9}L${x1 + 9} ${y - 30 * muted - 6}V${y + 30 * muted + 6}L${x1 - 48} ${y + 9}Z`, class: 'ac-stop' }) : svg('ellipse', { cx: x1 + 6 - 24 * muted, cy: y + 45 - hand, rx: 15, ry: 12 + hand, class: 'ac-stop' }) : null,
      text(0, 126, flute ? msg('lesson-acoustics-mouth-hole') : brass ? msg('lesson-acoustics-lips') : msg('lesson-acoustics-reed')), text(W, 126, flute ? msg('lesson-acoustics-open-end') : msg('lesson-acoustics-bell'), 'is-end'),
      bars(0, 138, Math.min(W, 480), 96, msg('lesson-acoustics-partials'), list),
    ]];
  },
  /** what is struck, and with what; then where its partials lie, and how long they last */
  struck: (svg, st) => W => {
    const { p, text, line, many, bars, tail } = painter(svg, st), marimba = /Marimba/.test(st.model), bells = /bells/.test(st.model), hard = p('pos'), at = W * (0.1 + 0.8 * (marimba || bells ? p('posY') : 0.12 + 0.1 * p('posY'))), y = 60, [w, second] = half(W), open = p('posZ');
    const list = STRUCK(st.model).map(([r, tall], i) => ['\u00d7' + (Math.abs(r - Math.round(r)) < 0.06 ? Math.round(r) : r.toFixed(1)), tall * (i ? r ** (0.9 * (hard - 0.7)) : 1), !tall]);
    const last = (marimba ? 0.25 : bells ? 0.8 : 0.6) * 2 ** (p('damp') * 4);
    return [marimba ? 288 : 240, [
      bells || marimba ? svg('rect', { x: 0, y, width: W, height: bells ? 15 : 12, rx: bells ? 7 : 2, class: 'ac-body' }) : svg('line', { x1: 0, y1: y, x2: W, y2: y, class: 'ac-string' }),
      svg('circle', { cx: at, cy: 42, r: 15 - 6 * hard, class: 'ac-mark' }), svg('line', { x1: at, y1: 36, x2: at + 42, y2: 9, class: 'ac-arrow' }),
      text(at + (at > W * 0.6 ? -24 : 48), 18, msg(marimba || bells ? 'lesson-acoustics-k-mallet' : 'lesson-acoustics-k-hammer'), (at > W * 0.6 ? 'is-end' : '') + ' is-ink'),
      // (the marimba's tube, stood on its side: shut, the air in it hardly moves)
      marimba ? [svg('path', { d: `M${W / 2 - 24} 78V126H${W / 2 + 24}V78`, class: 'ac-tube' }), svg('path', { d: many(24, u => [W / 2 - 20 * open * Math.cos(Math.PI / 2 * u), 78 + 48 * u]).concat(many(24, u => [W / 2 + 20 * open * Math.sin(Math.PI / 2 * u), 126 - 48 * u])).map((q, i) => (i ? 'L' : 'M') + q.map(v => v.toFixed(1)).join(' ')).join(''), class: 'ac-fill is-strong' }), text(W / 2 + 36, 108, msg('lesson-acoustics-k-tube'), 'is-ink'), line([[W / 2 - 24 + 24 * open, 78], [W / 2 - 24, 78]], 'ac-axis'), line([[W / 2 + 24 - 24 * open, 78], [W / 2 + 24, 78]], 'ac-axis')] : null,
      text(0, marimba ? 150 : 102, marimba ? msg('lesson-acoustics-bar-tuned') : bells ? msg('lesson-acoustics-tube-heard') : msg('lesson-acoustics-string-tuned')),
      bars(0, marimba ? 168 : 120, w, 120, msg('lesson-acoustics-partials'), list), tail(second, marimba ? 168 : 120, w, 120, last),
    ]];
  },
  /** the throat's two tallest peaks, for the vowel chosen, moved up as it gets smaller; and the singers' pitches, side by side */
  formants: (svg, st) => W => {
    const { p, text, line, many } = painter(svg, st), v = p('pos', 0) * 4, a = VOWELS[Math.floor(v)], b = VOWELS[Math.min(4, Math.floor(v) + 1)], size = 2 ** ((p('posY') - 0.5) * 0.5); // (Choir.cpp)
    const [f1, f2] = [0, 1].map(i => (a[i] + (b[i] - a[i]) * (v % 1)) * size), X = (/** @type {number} */ hz) => 12 + (W - 24) * Math.log(hz / 200) / Math.log(20), base = 144, wide = W / 18, top = (/** @type {number} */ x) => Math.max(96 * Math.exp(-(((x - X(f1)) / wide) ** 2)), 72 * Math.exp(-(((x - X(f2)) / wide) ** 2)));
    const curve = many(120, u => [W * u, base - top(W * u)]), near = (/** @type {number} */ f) => String(Math.round(f / 10) * 10), spread = p('posZ'), shake = p('snap');
    return [246, [
      svg('polygon', { points: [[0, base], ...curve, [W, base]].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), class: 'ac-fill' }), line(curve, 'ac-wave'), svg('line', { x1: 0, y1: base, x2: W, y2: base, class: 'ac-axis' }),
      [f1, f2].map(f => svg('circle', { cx: X(f), cy: base - top(X(f)), r: 5, class: 'ac-mark' })),
      text(0, 12, msg('lesson-acoustics-first', { hz: near(f1) }), 'is-ink'), text(W, 12, msg('lesson-acoustics-second', { hz: near(f2) }), 'is-end is-ink'), text(0, 162, msg('lesson-acoustics-hz', { n: '200' })), text(W, 162, msg('lesson-acoustics-khz', { n: '4' }), 'is-end'),
      text(0, 186, msg('lesson-acoustics-singers')), count(6).map(i => { const off = [0, -0.8, 0.7, -0.4, 1, -1][i - 1] * 21 * spread, late = i * spread; return line(many(90, u => [W * u, 216 + off + 3 * shake * Math.sin(u * 40 + late * 1.7) * Math.min(1, u * 4)]), 'ac-open'); }),
    ]];
  },
});

root.S88LessonRoom.views.acoustics = (/** @type {any} */ c) => {
  const { A, U, svg, live, ex } = c, P = root.S88Plain, h = P.h, pic = c.picture();
  const models = h('div', { class: 'ac-row', role: 'group', 'aria-label': msg('lesson-acoustics-models') }), controls = h('div', { class: 'ac-controls' }), end = h('div', { class: 'ac-row' });
  const el = h('div', { class: 'ac-view' }, models, h('div', { class: 'ac-pic' }, pic.el), controls, end);
  /** @type {any[]} */ let sliders = [];
  const pct = (/** @type {number} */ v, /** @type {any} */ meta) => msg('lesson-acoustics-percent', { n: String(Math.round((v - meta.lo) / (meta.hi - meta.lo) * 100)) });
  /** into the song on the page, or why not */
  const add = () => {
    const C = root.parent.S88C, made = { made: A.acousticsRoom.made() };
    if (!C || !C.when('hear.add', made)) return c.say(C ? C.whyNot('hear.add', made) : '');
    C.exec('hear.add', made); ex('acoustics.keep');
  };
  return {
    el, add: () => A.acousticsRoom.made(),
    play: 'acoustics.play',
    playing: () => !!A.playing(),
    close: pic.close,
    paint() {
      const Room = A.acousticsRoom, st = Room.now(), step = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show', list = fin ? [] : Room.modelsOf();
      const keys = fin ? [] : (step.move || []).filter((/** @type {string} */ k) => k in st.vals), first = keys[0] && Room.param(keys[0]);
      pic.show(st.model + JSON.stringify(st.vals), W => { const [H, shapes] = PICTURES[st.family](svg, st)(W); return [H, first ? msg('lesson-acoustics-pic', { name: Room.plain(st.model), value: first.label + ' ' + pct(st.vals[keys[0]], first) }) : Room.plain(st.model), shapes]; });
      live(models, [list.join(), st.model, busy, st.compared.length].join('|'), () => {
        models.hidden = list.length < 2;
        models.replaceChildren(...list.map((/** @type {string} */ m) => h('button', { type: 'button', class: 'pl-b' + (m === st.model ? ' active' : ''), 'aria-pressed': String(m === st.model), disabled: busy, onclick: () => ex('acoustics.model', { name: m }) }, Room.plain(m))));
      });
      live(controls, [U.room.step, st.model, keys.join(), busy].join('|'), () => {
        controls.hidden = !keys.length;
        sliders = keys.map((/** @type {string} */ k) => {
          const meta = Room.param(k), out = h('output', null, pct(st.vals[k], meta));
          const s = P.slider({ id: 'ac.' + k, label: meta.label, min: meta.lo, max: meta.hi, step: 1, value: st.vals[k], def: st.from[k] ?? st.vals[k], disabled: busy, format: (/** @type {number} */ v) => pct(v, meta), set: (/** @type {number} */ v) => { out.textContent = pct(v, meta); ex('acoustics.set', { k, value: v }); } });
          return { k, s, out, meta, el: h('div', { class: 'ac-ctrl' }, h('div', { class: 'ac-head' }, h('b', null, meta.label), out), s, h('small', null, meta.hint)) };
        });
        controls.replaceChildren(...sliders.map(q => q.el));
      });
      for (const { k, s, out, meta } of sliders) { const v = st.vals[k]; if (v == null) continue; const words = pct(v, meta); if (out.textContent !== words) out.textContent = words; if (!P.dragging && s.sees) s.sees(v); }
      const keep = fin || !!step.keep;
      live(end, [keep, st.kept, busy].join('|'), () => { end.hidden = !keep; end.replaceChildren(st.kept ? h('p', { class: 'ac-note', role: 'status' }, msg('lesson-beat-added')) : h('button', { type: 'button', class: 'pl-b pl-go', disabled: busy, onclick: add }, msg('lesson-beat-add'))); });
    },
  };
};
})(window);
