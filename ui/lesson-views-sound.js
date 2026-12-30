// THE SOUND LESSONS' INSTRUMENT (ui/lesson-room.js draws the lesson round it; what it does is ui/os/app/sound-room.js): a picture of
// what sounds, true to its numbers, and under your hand only what this step lets you change. The pictures: the partials of a tone as
// bars you press, tones and noise along a line of pitch, the loudness as it was measured a moment ago, notes as they pass, the head
// from above, a bell with tones gliding through it. F taps. Its looks: ui/kit/lesson-sound.css, and the pads and buttons of lesson-rhythm.css.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t, NS = 'http://www.w3.org/2000/svg';
const s = (/** @type {string} */ tag, /** @type {any} */ o, /** @type {any[]} */ ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) e.setAttribute(k, String(v)); e.append(...kids.flat().filter(x => x != null)); return e; };
const C1 = '#3566bf', C2 = '#b8740a', BW = 440, BH = 270, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v)), F = (/** @type {number} */ n) => n.toFixed(1);
const hz = (/** @type {number} */ v) => msg('lesson-sound-hz', { n: v < 20 ? Math.round(v * 10) / 10 : Math.round(v) });
/** a setting's value in words */
/** @type {Record<string, (v: number) => string>} */
const SAY = { Hz: hz, dB: v => msg('lesson-sound-db', { n: Math.round(v * 2) / 2 }), '%': v => msg('lesson-sound-percent', { n: Math.round(v) }), ms: v => msg('lesson-sound-ms', { n: Math.round(v) }), us: v => v === 0 ? msg('lesson-sound-together') : msg(v > 0 ? 'lesson-sound-right-first' : 'lesson-sound-left-first', { n: Math.abs(v / 1000).toFixed(2) }), st: v => msg('lesson-sound-semitones', { n: Math.round(v) }), oct: v => v ? msg(v > 0 ? 'lesson-sound-up' : 'lesson-sound-down', { n: Math.abs(v) }) : msg('lesson-sound-still') };
const fine = (/** @type {string} */ k, /** @type {number} */ v) => k === 'b' || k === 'a' ? msg('lesson-sound-hz', { n: Math.round(v * 10) / 10 }) : null;

/** a line of pitch with things on it. xs(hz) says where; marks {hz, h 0-1, c, label, dash, square}, blocks {a, b, h}, curve [[hz, h]], ticks [hz] */
function field(/** @type {any} */ o) {
  const L = 14, R = BW - 14, B = BH - 34, T = 26, xs = (/** @type {number} */ f) => L + (R - L) * clamp(o.log ? Math.log(f / o.lo) / Math.log(o.hi / o.lo) : (f - o.lo) / (o.hi - o.lo), 0, 1), ys = (/** @type {number} */ q) => B - clamp(q, 0, 1) * (B - T);
  const e = s('svg', { viewBox: `0 0 ${BW} ${BH}`, class: 'hr-pic', role: 'img', 'aria-label': o.label });
  e.append(s('defs', null, s('pattern', { id: 'hr-hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('rect', { width: 7, height: 7, class: 'hr-h0' }), s('rect', { width: 3, height: 7, class: 'hr-h1' }))));
  e.append(s('path', { d: `M${L} ${B}H${R}`, class: 'hr-axis' }));
  if (o.up) e.append(s('text', { x: 14, y: 20, class: 'hr-t', 'text-anchor': 'start' }, o.up));
  for (const f of o.ticks || []) e.append(s('path', { d: `M${F(xs(f))} ${B}v6`, class: 'hr-axis' }), s('text', { x: clamp(xs(f), 34, BW - 34), y: B + 24, class: 'hr-t' }, hz(f)));
  for (const b of o.blocks || []) { const w = Math.max(12, xs(b.b) - xs(b.a)), x = (xs(b.a) + xs(b.b) - w) / 2; e.append(s('rect', { x: F(x), y: F(ys(b.h)), width: F(w), height: F(B - ys(b.h)), rx: 4, fill: 'url(#hr-hatch)', class: 'hr-block' })); if (b.label) e.append(s('text', { x: clamp(x + w / 2, 40, BW - 40), y: F(ys(b.h) - 8), class: 'hr-t' }, b.label)); }
  if (o.curve) e.append(s('path', { d: o.curve.map((/** @type {number[]} */ q, /** @type {number} */ i) => (i ? 'L' : 'M') + F(xs(q[0])) + ' ' + F(ys(q[1]))).join('') + (o.fill ? `V${B}H${F(xs(o.curve[0][0]))}Z` : ''), class: 'hr-curve' + (o.fill ? ' is-fill' : '') }));
  for (const m of o.marks || []) { const x = F(xs(m.hz)), y = ys(m.h); e.append(s('path', { d: `M${x} ${B}V${F(y)}`, class: 'hr-stem' + (m.dash ? ' is-dash' : ''), stroke: m.c || 'currentColor' }), m.square ? s('rect', { x: +x - 8, y: y - 8, width: 16, height: 16, rx: 2, fill: m.c }) : s('circle', { cx: x, cy: F(y), r: m.dash ? 7 : 9, fill: m.dash ? 'none' : m.c, class: m.dash ? 'hr-open' : '' })); if (m.label) e.append(s('text', { x: clamp(+x + (m.dx || 0), 44, BW - 44), y: F(Math.max(15, y - 15 - (m.dy || 0))), class: 'hr-t is-strong', 'text-anchor': m.anchor || 'middle' }, m.label)); }
  return e;
}

root.S88LessonRoom.views.sound = (/** @type {any} */ c) => {
  const { h, A, U, M, live, ex, w } = c, Room = A.soundRoom;
  const box = h('div.hr-box', null), picks = h('div.ry-row', { role: 'group', 'aria-label': msg('lesson-sound-ways') }), sets = h('div.ry-set.hr-set.rg-lines', null), pads = h('div.ry-pads', null), keep = h('div.ry-row', null), hint = h('p.lv-note', null, msg('lesson-sound-press'));
  const el = h('div.ry.hr', null, box, h('div.ry-side', null, picks, sets, hint, h('div.ry-hands', null, pads), keep));
  const hide = (/** @type {any} */ e, /** @type {boolean} */ on) => { if (e.hidden !== on) e.hidden = on; };
  /** @type {any[]} */ let dials = []; /** @type {any} */ let pic = null;
  const tap = () => { if (U.room.phase !== 'show') ex('hear.tap'); };
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !el.isConnected || pads.hidden || e.key.toLowerCase() !== 'f') return; const on = /** @type {any} */ (e.target); if (on && on.closest && on.closest('input:not([type=range]), textarea, select, [contenteditable]')) return; e.preventDefault(); tap(); };
  document.addEventListener('keydown', key);
  // what is heard, listened to where it leaves the machine: the loudness a hundredth of a second at a time, each side by itself
  /** @type {any} */ let ear = null; const bufs = [new Float32Array(2048), new Float32Array(2048)], past = /** @type {{ t: number, v: number }[]} */ ([]);
  const hark = () => { const out = w.S88Web && w.S88Web.output && w.S88Web.output(); if (!out) return; if (!ear || ear.of !== out) { const split = out.context.createChannelSplitter(2), ans = [0, 1].map(i => { const an = out.context.createAnalyser(); an.fftSize = 2048; split.connect(an, i); return an; }); out.connect(split); ear = { of: out, split, ans }; }
    ear.ans.forEach((/** @type {any} */ an, /** @type {number} */ i) => an.getFloatTimeDomainData(bufs[i])); const now = performance.now(), per = 1000 / out.context.sampleRate, n = 512; for (let q = 0; q < 4; ++q) { const t = now - (3 - q) * n * per; if (past.length && t < past[past.length - 1].t + 5) continue; let v = 0; for (let i = q * n; i < (q + 1) * n; ++i) v = Math.max(v, Math.abs(bufs[0][i]), Math.abs(bufs[1][i])); past.push({ t, v }); } while (past.length && past[0].t < now - 8000) past.shift(); };
  const deaf = () => { if (ear) { try { ear.of.disconnect(ear.split); } catch (e) { /* (the engine has gone) */ } ear = null; } };
  const spot = () => A.playing() && M.heardSteps ? M.heardSteps() : null, len = () => M.song.tracks[0].patterns[0].len, beat = () => { const p = spot(); return p == null ? null : ((p % len()) + len()) % len(); };

  /** the pictures. Each gives its element, and may move: tick() every frame @type {Record<string, (v: any, st: any) => { el: any, tick?: () => void }>} */
  const PICS = {
    // the tones inside a tone: a column each, its foot at its pitch. A press puts it in or out
    tone(v, st) {
      const press = !!st.parts && !U.room.finished && U.room.phase !== 'show', wide = (st.move || []).includes('stretch') || v.stretch > 0, n = wide ? 9 : 8, T = Room.tones(), cut = (/** @type {number} */ f) => v.cut > 21 ? -10 * Math.log10(1 + (v.cut / f) ** 4) : 0, high = (/** @type {any} */ t) => t.level > 0 ? clamp(1 + (20 * Math.log10(t.level) + cut(t.hz)) / 48, 0.05, 1) : 0, at = (/** @type {number} */ f) => (f / 110 - 0.5) / n * 100;
      const held = box.contains(document.activeElement) ? /** @type {any} */ (document.activeElement).dataset.n : '', on = v.p.map((/** @type {number} */ x, /** @type {number} */ i) => x ? i + 1 : 0).filter(Boolean), gcd = on.reduce((/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; }, 0), ghost = on.length > 1 && !v.stretch && !on.includes(gcd) && !(st.check && st.check.match) ? gcd : 0;
      const cols = T.map((/** @type {any} */ t, /** @type {number} */ i) => { const kids = [h('i.hr-bar', { style: `height:${(high(t) * 100).toFixed(1)}%` }), h('b', null, String(i + 1)), h('small', null, String(Math.round(t.hz)))], a = { style: `left:${at(t.hz).toFixed(2)}%;width:${(100 / n).toFixed(2)}%`, 'data-n': i + 1 }; return press ? h('button.hr-col' + (v.p[i] ? '.is-on' : ''), Object.assign(a, { type: 'button', 'aria-pressed': String(!!v.p[i]), 'aria-label': msg('lesson-sound-tone-n', { n: i + 1, hz: Math.round(t.hz) }), onclick: () => ex('hear.part', { n: i + 1 }) }), ...kids) : h('div.hr-col' + (v.p[i] ? '.is-on' : ''), a, ...kids); });
      const lines = Array.from({ length: 8 }, (_, i) => h('span.hr-whole', { style: `left:${at((i + 1) * 110).toFixed(2)}%` })), marks = [];
      if (ghost) marks.push(h('span.hr-ghost', { style: `left:${at(ghost * 110).toFixed(2)}%` }, h('em', null, msg(on.length < 3 ? 'lesson-sound-heard-perhaps' : 'lesson-sound-heard-low', { hz: ghost * 110 })))); if (v.probe > 0) marks.push(h('span.hr-probe', { style: `left:${at(v.probe).toFixed(2)}%` }, h('em', { style: at(v.probe) > 70 ? 'transform:translateX(-100%)' : '' }, msg('lesson-sound-plain', { hz: Math.round(v.probe) }))));
      if (v.cut > 21) marks.push(h('span.hr-cut', { style: `width:${clamp(at(v.cut), 0, 100).toFixed(2)}%` }, h('em', null, msg('lesson-sound-cut-here'))));
      const e = h('div.hr-tones', { role: 'group', 'aria-label': msg('lesson-sound-see-tones', { list: on.join(', ') || '0' }), style: `--n:${n}` }, ...(wide ? lines : []), ...marks.filter(x => x.matches('.hr-cut')), ...cols, ...marks.filter(x => !x.matches('.hr-cut')), h('span.hr-unit', { 'aria-hidden': 'true' }, 'Hz'));
      return { el: e, held };
    },
    pair(v, st) {
      const see = st.see || '', near = Math.abs(v.b - v.a) < 0.06, two = [{ hz: v.a, h: 0.72, c: C1, label: near ? hz(v.a) : msg('lesson-sound-hz', { n: Math.round(v.a * 10) / 10 }) }, { hz: v.b, h: 0.72, c: C2, square: true, label: near ? '' : msg('lesson-sound-hz', { n: Math.round(v.b * 10) / 10 }) }];
      if (see === 'scope') {
        const canvas=h('canvas.hr-pic',{role:'img','aria-label':root.S88Bench.kind().title});
        const settings=root.S88Bench.settings({set:{MODE:v.split?100:0,TIME:40}});
        let next=0,visible=false;
        const hidden=()=>{if(document.hidden) deaf();};
        const observer=new IntersectionObserver(([entry])=>{
          visible=entry.isIntersecting;
          if(!visible) deaf();
        });
        observer.observe(canvas);
        document.addEventListener('visibilitychange',hidden);
        return {el:canvas,close(){deaf();observer.disconnect();document.removeEventListener('visibilitychange',hidden);},tick(){
          if (!visible||document.hidden) return deaf();
          if (performance.now()<next) return;
          next=performance.now()+40;
          hark();
          if(ear && bufs[0] && bufs[1]) root.S88Bench.preview?.(canvas,bufs[0],bufs[1],ear.of.context.sampleRate,settings);
        }};
      }
      if (see === 'waves') return trace(3, false, msg('lesson-sound-see-waves', { a: Math.round(v.a * 10) / 10, b: Math.round(v.b * 10) / 10 }), v);
      if (see === 'rough') { const r = Room.range('b'), pts = /** @type {number[][]} */ ([]), full = !!v.rich; let top = 0; for (let i = 0; i <= 320; ++i) { const f = r.lo * (r.hi / r.lo) ** (i / 320), q = Room.rough(v.a, f, full); top = Math.max(top, q); pts.push([f, q]); } const k = 0.8 / top;
        return { el: field({ lo: r.lo, hi: r.hi, log: 1, ticks: [v.a, v.a * 1.5, v.a * 2].filter(f => f <= r.hi), up: msg('lesson-sound-roughness'), curve: pts.map(q => [q[0], q[1] * k]), fill: 1, marks: [{ hz: v.b, h: Room.rough(v.a, v.b, full) * k, c: C2, label: msg('lesson-sound-hz', { n: Math.round(v.b * 10) / 10 }) }], label: msg('lesson-sound-see-rough', { a: Math.round(v.a), b: Math.round(v.b) }) }) }; }
      const low = see === 'low' && v.drive > 0 && !(st.check && st.check.match), lo = 0, own = st.range && st.range.b, hi = Math.max(v.a, own ? own[1] : v.b) * 1.12, unit = hi > 1200 ? 500 : hi > 600 ? 200 : 100, far = Math.abs(v.b - v.a) / hi * BW > 74; two[0].h = 0.72; two[1].h = far ? 0.72 : 0.58; /** @type {any[]} */ const marks = two; if (!far && !near) { const o = v.b > v.a ? 1 : -1; Object.assign(marks[0], { dx: -30 * o }); Object.assign(marks[1], { dx: 38 * o }); }
      if (low) for (const f of [2 * v.a - v.b]) if (f > 25 && !marks.some(m => m.dash && Math.abs(m.hz - f) < 6)) marks.push({ hz: f, h: 0.34, dash: 1, label: hz(f) });
      if (v.probe > 0) marks.push({ hz: v.probe, h: 0.46, c: '#27855a', label: msg('lesson-sound-plain', { hz: Math.round(v.probe) }) });
      return { el: field({ lo, hi, ticks: [1, 2, 3, 4].map(q => q * unit).filter(f => f < hi * 0.95), marks, label: msg('lesson-sound-see-pair', { a: Math.round(v.a), b: Math.round(v.b) }) }) };
    },
    mask(v) {
      if (!v.gaps) { const H = (/** @type {number} */ d) => (d + 72) / 60, db = v.noise + (v.even ? 10 * Math.log10(v.wide / 160) : 0), a = Math.max(120, v.noiseHz - v.wide / 2); return { el: field({ lo: 200, hi: 5000, log: 1, ticks: [250, 500, 1000, 2000, 4000], blocks: [{ a, b: v.noiseHz + v.wide / 2, h: H(db), label: v.toneHz > a && v.toneHz < v.noiseHz + v.wide / 2 && H(v.tone) > H(db) - 0.1 ? '' : msg('lesson-sound-noise') }], marks: [{ hz: v.toneHz, h: H(v.tone), c: C1, label: msg('lesson-sound-tone') }], label: msg('lesson-sound-see-noise', { a: Math.round(v.toneHz), b: Math.round(v.noiseHz), w: Math.round(v.wide) }) }) }; }
      const X = (/** @type {number} */ q) => 14 + q / 16 * (BW - 28), H = (/** @type {number} */ d) => clamp((d + 62) / 50, 0.02, 1) * 190, hand = s('path', { class: 'hr-hand', d: 'M0 20V236' }), e = s('svg', { viewBox: `0 0 ${BW} ${BH}`, class: 'hr-pic', role: 'img', 'aria-label': msg('lesson-sound-see-gaps') }, s('defs', null, s('pattern', { id: 'hr-hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('rect', { width: 7, height: 7, class: 'hr-h0' }), s('rect', { width: 3, height: 7, class: 'hr-h1' }))), s('path', { d: `M14 236H${BW - 14}`, class: 'hr-axis' }), [0, 8].map(q => s('rect', { x: X(q), width: X(6) - X(0), y: 236 - H(v.tone + 14), height: H(v.tone + 14), rx: 4, fill: C1 })), [6, 14].map(q => s('rect', { x: X(q) + 2, width: X(2) - X(0) - 4, y: 236 - H(v.noise), height: H(v.noise), rx: 4, fill: 'url(#hr-hatch)', class: 'hr-block' })), s('text', { x: X(3), y: 260, class: 'hr-t' }, msg('lesson-sound-tone')), s('text', { x: X(7), y: 260, class: 'hr-t' }, msg('lesson-sound-noise')), s('text', { x: X(11), y: 260, class: 'hr-t' }, msg('lesson-sound-tone')), s('text', { x: X(15), y: 260, class: 'hr-t' }, msg('lesson-sound-noise')), hand);
      return { el: e, tick: () => { const b = beat(); hand.setAttribute('visibility', b == null ? 'hidden' : 'visible'); if (b != null) hand.setAttribute('transform', `translate(${F(X(b))} 0)`); } };
    },
    mix(v) {
      const HZ = (/** @type {number} */ n) => 440 * 2 ** ((n - 69) / 12), dip = (/** @type {number} */ f) => v.dip * Math.exp(-((Math.log2(f / 620) / 0.75) ** 2)), notes = (/** @type {number} */ t) => M.song.tracks[t] ? [...new Set(M.song.tracks[t].patterns[0].notes.map((/** @type {Note} */ q) => q.n))] : [], up = v.up / 12, curve = Array.from({ length: 90 }, (_, i) => { const f = 180 * (2200 / 180) ** (i / 89); return [f, 0.78 + dip(f) / 22]; });
      return { el: field({ lo: 180, hi: 2200, log: 1, ticks: [250, 500, 1000, 2000], curve, fill: 1, marks: notes(1).map((/** @type {any} */ n) => ({ hz: HZ(n), h: 0.6, c: C2, label: '' })), label: msg('lesson-sound-see-mix', { n: Math.abs(v.dip) }) }), key: [['is-chords', msg('lesson-sound-chords')], ['is-tune', msg('lesson-sound-tune')]] };
    },
    equal(v) { return { el: field({ lo: 50, hi: 2000, log: 1, ticks: [100, 300, 1000], marks: [{ hz: 100, h: 0.3 + v.low / 55, c: C2, square: true, label: msg('lesson-sound-stronger', { n: v.low }) }, { hz: 1000, h: 0.3, c: C1, label: msg('lesson-sound-first') }], label: msg('lesson-sound-see-equal', { n: v.low }) }) }; },
    near(v) { return trace(5, true, msg('lesson-sound-see-loud')); },
    stream(v) { return roll(v.tunes || !v.other ? '' : 'other'); },
    shelf() { return roll(''); },
    // the head from above. Two lines go from the sound to the ears, and the clock below says which came first
    ears(v, st) {
      const ms = v.time / 1000 - v.echo, side = clamp(v.src === 2 ? 0 : (v.src ? 0 : v.ear / 15) + clamp(ms, -0.66, 0.66) / 0.66, -1, 1), a = side * Math.PI / 2, X = 220 + Math.sin(a) * 108, Y = 128 - Math.cos(a) * 100, span = v.echo || (st.move || []).includes('echo') && !(st.move || []).includes('time') ? 90 : 1, tx = (/** @type {number} */ t) => 60 + clamp(t / span, 0, 1) * 330, L = Math.max(0, ms), R = Math.max(0, -ms), ink = (/** @type {number} */ d) => clamp(4 + d / 5, 1.5, 7);
      const e = s('svg', { viewBox: `0 0 ${BW} ${BH}`, class: 'hr-pic', role: 'img', 'aria-label': msg('lesson-sound-see-head', { l: L.toFixed(2), r: R.toFixed(2) }) },
        s('path', { d: `M${F(X)} ${F(Y)}L176 130`, class: 'hr-ray', stroke: C1, 'stroke-width': F(ink(-v.ear)) }), s('path', { d: `M${F(X)} ${F(Y)}L264 130`, class: 'hr-ray', stroke: C2, 'stroke-width': F(ink(v.ear)) }),
        s('path', { d: 'M212 88l8-13 8 13z', class: 'hr-head' }), s('ellipse', { cx: 220, cy: 130, rx: 40, ry: 45, class: 'hr-head' }), s('ellipse', { cx: 177, cy: 131, rx: 6, ry: 13, fill: C1 }), s('ellipse', { cx: 263, cy: 131, rx: 6, ry: 13, fill: C2 }), s('text', { x: 160, y: 176, class: 'hr-t is-strong' }, msg('lesson-sound-l')), s('text', { x: 280, y: 176, class: 'hr-t is-strong' }, msg('lesson-sound-r')), s('circle', { cx: F(X), cy: F(Y), r: 11, class: 'hr-source' }),
        s('path', { d: 'M60 226H390', class: 'hr-axis' }), s('path', { d: `M${F(tx(L))} 226v-26`, stroke: C1, class: 'hr-stem' }), s('circle', { cx: F(tx(L)), cy: 200, r: 7, fill: C1 }), s('path', { d: `M${F(tx(R))} 226v-14`, stroke: C2, class: 'hr-stem' }), s('rect', { x: tx(R) - 6, y: 206, width: 12, height: 12, rx: 2, fill: C2 }), s('text', { x: 60, y: 248, class: 'hr-t' }, msg('lesson-sound-ms', { n: 0 })), s('text', { x: 390, y: 248, class: 'hr-t' }, msg('lesson-sound-ms', { n: span })));
      return { el: e };
    },
    endless(v) {
      const X = (/** @type {number} */ q) => 14 + q / 9 * (BW - 28), curve = 0.06 + 1.94 * v.bell / 100, Hh = (/** @type {number} */ q) => (0.5 - 0.5 * Math.cos(2 * Math.PI * q / 9)) ** curve, Y = (/** @type {number} */ q) => 236 - Hh(q) * 200, pts = Array.from({ length: 91 }, (_, i) => (i ? 'L' : 'M') + F(X(i / 10)) + ' ' + F(Y(i / 10))).join('');
      const dots = Array.from({ length: 9 }, (_, i) => s('g', { visibility: v.all || i === 3 ? 'visible' : 'hidden' }, s('path', { class: 'hr-stem', stroke: i === 3 ? C2 : C1 }), i === 3 ? s('rect', { width: 16, height: 16, rx: 2, fill: C2 }) : s('circle', { r: 8, fill: C1 })));
      const e = s('svg', { viewBox: `0 0 ${BW} ${BH}`, class: 'hr-pic', role: 'img', 'aria-label': msg('lesson-sound-see-bell') }, s('path', { d: pts, class: 'hr-curve' }), s('path', { d: `M14 236H${BW - 14}`, class: 'hr-axis' }), [1, 3, 5, 7].map(q => s('text', { x: F(X(q)), y: 260, class: 'hr-t' }, hz(20 * 2 ** q))), dots);
      return { el: e, tick: () => { let at = turn; if (v.mode) { const b = beat(), l = M.song.tracks[0].patterns[0].notes, q = b == null ? null : l.filter((/** @type {Note} */ x) => x.s <= b).pop(); at = q ? (q.n / 12) % 1 : 0; }
        dots.forEach((g, i) => { const q = (((i + at) % 9) + 9) % 9, x = X(q), y = Y(q); g.children[0].setAttribute('d', `M${F(x)} 236V${F(y)}`); if (i === 3) { g.children[1].setAttribute('x', F(x - 8)); g.children[1].setAttribute('y', F(y - 8)); } else { g.children[1].setAttribute('cx', F(x)); g.children[1].setAttribute('cy', F(y)); } }); } };
    },
  };
  let turn = 0, then = 0, scene = '';
  /** the loudness of the last seconds, as it was measured: now is on the right */
  function trace(/** @type {number} */ secs, /** @type {boolean} */ db, /** @type {string} */ label, /** @type {any} */ v) {
    const line = s('path', { class: 'hr-curve is-fill' }), e = s('svg', { viewBox: `0 0 ${BW} ${BH}`, class: 'hr-pic', role: 'img', 'aria-label': label }, line, s('path', { d: `M14 236H${BW - 14}`, class: 'hr-axis' }), s('text', { x: BW - 30, y: 260, class: 'hr-t' }, msg('lesson-sound-now')), s('text', { x: 60, y: 260, class: 'hr-t' }, msg('lesson-sound-ago', { n: secs })), s('text', { x: 14, y: 20, class: 'hr-t', 'text-anchor': 'start' }, msg('lesson-sound-loudness')));
    if (v) e.append(s('text', { x: BW - 14, y: 20, class: 'hr-t is-strong', 'text-anchor': 'end' }, msg('lesson-sound-two', { a: Math.round(v.a * 10) / 10, b: Math.round(v.b * 10) / 10 })));
    return { el: e, tick: () => { hark(); const now = performance.now(), l = past.filter(q => q.t > now - secs * 1000 - 60); if (l.length < 2) return; const top = Math.max(0.05, ...past.map(q => q.v)), Y = (/** @type {number} */ q) => 236 - 196 * (db ? clamp(1 + 20 * Math.log10(Math.max(1e-6, q / Math.max(0.35, top))) / 48, 0, 1) : q / top), X = (/** @type {number} */ t) => clamp(BW - 14 - (now - t) / 1000 / secs * (BW - 28), 14, BW - 14); line.setAttribute('d', `M${F(X(l[0].t))} 236` + l.map(q => `L${F(X(q.t))} ${F(Y(q.v))}`).join('') + `L${BW - 14} ${F(Y(l[l.length - 1].v))}V236Z`); } };
  }
  /** the notes as they pass: a round mark for the first part, a square one for the second, a diamond for the third */
  function roll(/** @type {string} */ kind) {
    const n = len(), all = M.song.tracks.flatMap((/** @type {any} */ t, /** @type {number} */ k) => t.patterns[0].notes.map((/** @type {Note} */ q) => ({ q, k }))), lo = Math.min(...all.map((/** @type {any} */ x) => x.q.n)) - 2, hi = Math.max(lo + 14, ...all.map((/** @type {any} */ x) => x.q.n)) + 2, X = (/** @type {number} */ q) => 22 + (q + 0.5) / n * (BW - 44), Y = (/** @type {number} */ q) => 236 - (q - lo) / (hi - lo) * 210, r = clamp(150 / n, 4, 8), hand = s('path', { class: 'hr-hand', d: 'M0 20V236' });
    const marks = all.map((/** @type {any} */ x) => { const a = X(x.q.s), b = Y(x.q.n), c1 = [C1, C2, '#27855a'][x.k % 3]; return { x, e: x.k === 0 ? s('circle', { cx: F(a), cy: F(b), r: F(r), fill: c1 }) : s('rect', { x: F(a - r), y: F(b - r), width: F(2 * r), height: F(2 * r), rx: 1.5, fill: c1, transform: x.k === 2 ? `rotate(45 ${F(a)} ${F(b)})` : null }) }; });
    const names = M.song.tracks.filter((/** @type {any} */ t) => t.patterns[0].notes.length).map((/** @type {any} */ t) => c.kit ? root.S88MusicLabels.sentence(t.name) : t.name);
    return { el: s('svg', { viewBox: `0 0 ${BW} ${BH}`, class: 'hr-pic is-' + (kind || 'roll'), role: 'img', 'aria-label': msg('lesson-sound-see-notes', { list: names.join(', ') }) }, s('path', { d: `M14 246H${BW - 14}`, class: 'hr-axis' }), hand, marks.map((/** @type {any} */ m) => m.e)), key: names.length > 1 ? names.map((/** @type {string} */ t, /** @type {number} */ i) => ['is-' + i, t]) : null,
      tick: () => { const b = beat(); hand.setAttribute('visibility', b == null ? 'hidden' : 'visible'); if (b != null) hand.setAttribute('transform', `translate(${F(X(b - 0.5))} 0)`); for (const m of marks) { const on = b != null && b >= m.x.q.s && b < m.x.q.s + Math.max(1, m.x.q.l); if (m.on !== on) { m.on = on; m.e.classList.toggle('is-on', on); } } } };
  }
  /** @type {Record<string, string>} */
  const SOUND_KNOBS = {
    a: 'lesson-sound-k-a', air: 'lesson-sound-k-air', b: 'lesson-sound-k-b', bell: 'lesson-sound-k-bell',
    cut: 'lesson-sound-k-cut', dip: 'lesson-sound-k-dip', drive: 'lesson-sound-k-drive', ear: 'lesson-sound-k-ear',
    echo: 'lesson-sound-k-echo', gap: 'lesson-sound-k-gap', level: 'lesson-sound-k-level', low: 'lesson-sound-k-low',
    ms: 'lesson-sound-k-ms', noise: 'lesson-sound-k-noise', probe: 'lesson-sound-k-probe', room: 'lesson-sound-k-room',
    side: 'lesson-sound-k-side', speed: 'lesson-sound-k-speed', stretch: 'lesson-sound-k-stretch', tilt: 'lesson-sound-k-tilt',
    time: 'lesson-sound-k-time', tone: 'lesson-sound-k-tone', tonehz: 'lesson-sound-k-tonehz', wide: 'lesson-sound-k-wide',
  };
  const dial = (/** @type {string} */ k) => {
    const kk = SOUND_KNOBS[k.toLowerCase()], name = kk ? msg(kk) : k, r = Room.range(k), log = !!r.log, to = (/** @type {number} */ p) => log ? r.lo * (r.hi / r.lo) ** (p / 1000) : p, txt = (/** @type {number} */ p) => fine(k, to(p)) || SAY[r.unit]?.(to(p)) || '', f = h('div.ln-dial', { 'data-k': k }, null);
    const spec = () => { const v = Room.now().v[k], at = (/** @type {number} */ q) => log ? Math.round(Math.log(clamp(q, r.lo, r.hi) / r.lo) / Math.log(r.hi / r.lo) * 1000) : q, val = at(v); return { control: 'slider', lbl: '', lo: log ? 0 : r.lo, hi: log ? 1000 : r.hi, step: log ? 2 : r.by || 1, val, def: at(Room.now().from[k]), txt: txt(val), opts: { name, vertical: false, length: Math.min(420, Math.max(220, (el.clientWidth || 340) - 24)) } }; };
    root.S88LessonRoom.plainSlider(f, spec(), { update: (/** @type {number} */ p) => ex('hear.set', { k, value: to(p) }), format: txt }); return { f, name, paint: () => { const q = spec(); live(f, q.val + q.txt, () => f.updateInfoSpec(q)); } };
  };
  return { el, add: () => Room.made(), close: () => { document.removeEventListener('keydown', key); pic?.close?.(); deaf(); }, paint() {
    const n = Room.now(), v = n.v, st = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show'; if (!n.scene) return;
    const t = performance.now(); if (n.scene !== scene) { scene = n.scene; turn = 0; } if (scene === 'endless' && !v.mode && A.playing()) turn = (turn + v.speed / 60000 * Math.min(200, t - then) + 9) % 9; then = t;
    live(box, [n.scene, JSON.stringify(v), U.room.step, fin, busy].join('|'), () => { pic?.close?.(); pic = PICS[n.scene](v, st); box.replaceChildren(pic.el, ...(pic.key ? [h('p.hr-key', null, ...pic.key.map((/** @type {string[]} */ q) => h('span.' + q[0], null, h('i', null), q[1])))] : [])); if (pic.held) { const b = /** @type {any} */ (box.querySelector(`button[data-n="${pic.held}"]`)); if (b) b.focus(); } }); if (pic && pic.tick) pic.tick();
    const ways = !fin && st.pick || []; hide(picks, !ways.length);
    live(picks, [U.room.step, ways.length, busy, n.tried.join(), JSON.stringify(v)].join('|'), () => { const held = picks.contains(document.activeElement) ? [...picks.children].indexOf(/** @type {any} */ (document.activeElement)) : -1; picks.replaceChildren(...ways.map((/** @type {any} */ q, /** @type {number} */ i) => h('button.ry-drum.ry-pick' + (n.tried.includes(i) ? '.is-tried' : ''), { type: 'button', disabled: busy, 'aria-pressed': String(Object.keys(q.v).every(k => JSON.stringify(q.v[k]) === JSON.stringify(v[k]))), 'data-way': i, onclick: () => ex('hear.pick', { i }) }, q.label, n.tried.includes(i) ? h('span.hr-tick', { 'aria-label': msg('lesson-sound-was-heard') }, '✓') : null))); if (held >= 0 && picks.children[held]) /** @type {any} */ (picks.children[held]).focus(); });
    live(sets, [U.room.step, fin, el.clientWidth < 500].join(), () => { dials = fin ? [] : (st.move || []).map(dial); sets.replaceChildren(...dials.map(d => d.f)); }); hide(sets, !dials.length); dials.forEach(d => d.paint()); hide(hint, fin || !st.parts);
    const T = fin ? 0 : Room.every(); hide(pads, !T);
    live(pads, [U.room.step, !!T, busy].join(), () => { if (!T) return pads.replaceChildren(); const b = /** @type {any} */ (h('button.ry-pad', { type: 'button', disabled: busy }, h('span', null, msg('lesson-sound-tap')), h('small', { 'aria-hidden': 'true' }, msg('lesson-beat-key', { key: 'F' })))); b.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { if (e.button) return; tap(); b._p = Date.now(); }); b.addEventListener('click', () => { if (Date.now() - (b._p || 0) > 700 || !b._p) tap(); b._p = 0; }); pads.replaceChildren(b); });
    if (pads.firstChild) { const on = Date.now() - n.flash < 110; if (pads.firstChild.classList.contains('is-down') !== on) pads.firstChild.classList.toggle('is-down', on); }
    const give = fin || !!st.keep; hide(keep, !give); live(keep, String(give) + n.kept, () => { const b = c.kit.button(msg('lesson-beat-add'), () => { root.parent.S88C.exec('hear.add', { made: Room.made() }); ex('hear.keep'); }, { main: true, icon: 'plus' }); keep.replaceChildren(b, h('span.lv-note', { role: 'status' }, n.kept ? msg('lesson-beat-added') : '')); });
  } };
};
})(window);
