// The canvas of a scripted studio (canvas_view in ui/spl/libraries/sdk.spl): pads, triangles, a grid of steps, and the things that
// move, a pendulum, a planet, a ball and a polygon of hits. S88SdkCanvas.html(shapes, o) draws it; start(el, shapes, o) keeps it
// moving with the song and gives back what stops it. What a press or a hit does is an action of the SDK (ui/os/app/sdk.js).
//   o: { sdk, act(action), playNote(track, midi, ms), text(words), tone(color), reg(action), params, vars, cv (what moves, kept between drawings) }
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pc = v => (Math.round(v * 10000) / 100) + '%', num = (v, d) => (Number.isFinite(Number(v)) && v != null ? Number(v) : d);
const COL = { amber: '#a26c00', play: '#22875a', mG: '#22875a', rec: '#c93a24', mB: '#3a63cc', mP: '#7d4cc2', mO: '#d9541e', white: '#fff' }, hue = c => COL[c] || '#59626a';
const btn = (i, cls, style, body, label, data = '') => `<button type="button" class="p-btn sr-cv-pad ${cls}" data-cv="${i}"${data} aria-label="${esc(label)}" style="${style}">${body}</button>`;
/** a grid's size, and what it is called among the studio's values */
const grid = s => ({ rows: clamp(num(s.rows, 4) | 0, 1, 8), cols: clamp(num(s.cols, 8) | 0, 1, 16), key: String(s.key || 'grid') });
const noteOf = (s, r, g, sdk) => (Array.isArray(s.notes) && s.notes[r] != null ? clamp(s.notes[r] | 0, 24, 108) : sdk.scaleMidi((g.rows - 1 - r) * 2, 4));
const near = (s, d) => num(s.r, d) * 2;

const DRAW = {
  text: (s, i, o) => `<div class="sr-cv-txt" style="left:${pc(num(s.x, 0))};top:${pc(num(s.y, 0))};color:${hue(s.color)}">${esc(o.text(s.text))}</div>`,
  ring: s => `<div class="sr-cv-ring" style="left:${pc(num(s.x, .5))};top:${pc(num(s.y, .5))};height:${pc(near(s, .15))}"></div>`,
  line: s => `<svg class="sr-cv-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="${s.x1 * 100}" y1="${s.y1 * 100}" x2="${s.x2 * 100}" y2="${s.y2 * 100}" stroke="${hue(s.color)}"/></svg>`,
  rect(s, i, o) {
    const on = s.shape === 'toggle' && !!o.vars[s.key]; return `<button type="button" class="p-btn sr-cv-pad ${o.tone(s.color)}${on ? ' active' : ''}"${s.shape === 'toggle' ? ` aria-pressed="${on}"` : ''} data-sdk-act="${o.reg(s.on_tap)}" data-sdk-toggle="${s.shape === 'toggle' ? esc(s.key || '') : ''}" style="left:${pc(num(s.x, 0))};top:${pc(num(s.y, 0))};width:${pc(num(s.w, .2))};height:${pc(num(s.h, .16))}">${esc(o.text(s.label || 'PAD'))}</button>`;
  },
  circle: (s, i, o) => DRAW.rect({ ...s, x: num(s.x, .5) - num(s.r, .08), y: num(s.y, .5) - num(s.r, .08), w: near(s, .08), h: near(s, .08) }, i, o),
  tri(s, i, o) { // (a button cut to its corners: a press outside them is not the triangle's)
    const X = [s.x1, s.x2, s.x3].map(Number), Y = [s.y1, s.y2, s.y3].map(Number), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x || .01, h = Math.max(...Y) - y || .01, at = [0, 1, 2].map(k => pc((X[k] - x) / w) + ' ' + pc((Y[k] - y) / h));
    const mid = [(X[0] + X[1] + X[2]) / 3, (Y[0] + Y[1] + Y[2]) / 3]; return `<button type="button" class="p-btn sr-cv-pad sr-cv-tri" data-sdk-act="${o.reg(s.on_tap)}" data-sdk-toggle="" style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)};clip-path:polygon(${at.join(',')});background:${hue(s.color)}"><span style="left:${pc((mid[0] - x) / w)};top:${pc((mid[1] - y) / h)}">${esc(o.text(s.label || 'PAD'))}</span></button>`;
  },
  grid(s, i, o) {
    const g = grid(s), cells = o.sdk ? o.sdk.getGrid(g.key, g.rows, g.cols) : []; let out = '';
    for (let r = 0; r < g.rows; ++r) for (let c = 0; c < g.cols; ++c) { const on = !!cells[r * g.cols + c]; out += `<button type="button" class="sr-cv-cell" data-cv="${i}" data-r="${r}" data-c="${c}" aria-pressed="${on}" aria-label="Row ${r + 1}, step ${c + 1}"></button>`; }
    return `<div class="sr-cv-grid" role="group" aria-label="Steps" style="left:${pc(num(s.x, 0))};top:${pc(num(s.y, 0))};width:${pc(num(s.w, .8))};height:${pc(num(s.h, .6))};grid-template-columns:repeat(${g.cols},1fr);--on:${hue(s.color)}">${out}</div>`;
  },
  orbit: (s, i, o) => DRAW.ring(s) + btn(i, 'sr-cv-ball', `background:${hue(s.color)}`, esc(o.text(s.label)), o.text(s.label || 'Planet')),
  pendulum: (s, i, o) => `<svg class="sr-cv-lines" aria-hidden="true"><line data-arm="${i}" stroke="${hue(s.color)}"/></svg>` + btn(i, 'sr-cv-ball', `background:${hue(s.color)}`, esc(o.text(s.label)), o.text(s.label || 'Pendulum')),
  bounce: (s, i, o) => btn(i, 'sr-cv-ball', `background:${hue(s.color)}`, esc(o.text(s.label)), o.text(s.label || 'Ball')),
  poly(s, i, o) {
    const n = clamp(num(s.steps, 8) | 0, 3, 16), k = clamp(num(s.hits, 3) | 0, 1, n), at = q => { const a = q / n * 2 * Math.PI - Math.PI / 2; return [50 + 44 * Math.cos(a), 50 + 44 * Math.sin(a)]; }, hits = Array.from({ length: n }, (_, q) => q).filter(q => o.sdk && o.sdk.euclidAt(q, k, n)), name = (s.label ? o.text(s.label) + ' ' : '') + k + '/' + n;
    return btn(i, 'sr-cv-poly', `left:${pc(num(s.x, .5))};top:${pc(num(s.y, .5))};height:${pc(near(s, .2))}`, `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${hits.map(q => at(q).map(v => v.toFixed(1)).join()).join(' ')}" fill="${hue(s.color)}" fill-opacity=".25" stroke="${hue(s.color)}" stroke-width="2"/>${Array.from({ length: n }, (_, q) => { const [x, y] = at(q); return `<circle data-step="${q}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${hits.includes(q) ? 4 : 2}" fill="${hits.includes(q) ? hue(s.color) : '#8B96A5'}"/>`; }).join('')}</svg><span>${esc(name)}</span>`, name);
  },
  scope: (s, i, o) => `<canvas class="sr-cv-scope" data-scope="${i}" role="img" aria-label="${esc(o.text(s.label || 'Level'))}" style="left:${pc(num(s.x, 0))};top:${pc(num(s.y, .7))};width:${pc(num(s.w, .9))};height:${pc(num(s.h, .25))}"></canvas>`,
  dot(s, i, o) {
    const x = s.x_target || {}, y = s.y_target || {}, at = (t, d) => { const v = o.params[t.param || d]; return v != null ? v : .5; };
    return `<div class="sr-cv-xy" data-sdk-xy-x="${esc(x.param || 'cutoff')}" data-sdk-xy-y="${esc(y.param || 'send')}" title="Drag ${esc(s.label || 'it')}"><div class="sr-cv-orb" style="left:${pc(at(x, 'cutoff'))};top:${pc(1 - at(y, 'send'))}">${esc(s.label || 'ORB')}</div></div>`;
  },
};
DRAW.toggle = DRAW.rect;
const html = (shapes, o) => `<div class="sr-canvas-view">${shapes.map((s, i) => (s && DRAW[s.shape] ? DRAW[s.shape](s, i, o) : '')).join('')}</div>`;

/** what moves, moved: by the song's beats while it plays, and by the clock when it stands still, when nothing strikes */
function start(el, shapes, o) {
  const box = el.querySelector('.sr-canvas-view'), M = root.S88, sdk = o.sdk; if (!box || !sdk) return () => {};
  const S = o.cv, of = (i, d) => S[i] || (S[i] = d), playing = () => !!(M && M.transport && M.transport.playing), steps = () => (M.heardSteps ? M.heardSteps() : 0), ball = i => box.querySelector(`.sr-cv-ball[data-cv="${i}"]`); let frame = 0, last = performance.now();
  const note = (s, r, g) => o.playNote(num(s.track, 1) | 0, noteOf(s, r, g, sdk), 200), beat = s => o.playNote(num(s.track, 0) | 0, s.midi != null ? clamp(s.midi | 0, 24, 108) : sdk.scaleMidi(0, 4), 180), flash = e => { if (e && e.animate) e.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], 320); };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-cv]'); if (!b || !box.contains(b)) return; const s = shapes[+b.dataset.cv];
    if (s.shape === 'grid') { const g = grid(s), on = sdk.toggleGridCell(g.key, +b.dataset.r, +b.dataset.c, g.rows, g.cols); b.setAttribute('aria-pressed', String(on)); if (on) note(s, +b.dataset.r, g); return; }
    if (s.shape === 'poly') beat(s); else { if (s.shape === 'bounce') { const p = S[b.dataset.cv]; if (p) { p.vx *= -1; p.vy *= -1; } } o.act(s.on_hit); } flash(b);
  });
  const tick = now => {
    frame = requestAnimationFrame(tick); // (first: a fault in one frame does not stop the rest)
    const on = playing(), dt = clamp((now - last) / 1000, 0, .05), w = box.clientWidth, h = box.clientHeight, b = on ? steps() / 4 : now / 1000 * (((M.song || {}).bpm || 120) / 60); last = now;
    shapes.forEach((s, i) => {
      if (!s) return;
      if (s.shape === 'orbit' || s.shape === 'pendulum') {
        const e = ball(i), T = Math.max(.5, num(s.period, 4)), q = of(i, { n: null }), n = Math.floor(b / T), R = num(s.r, .3) * (s.shape === 'orbit' ? h : Math.min(w, h)); if (!e) return;
        const a = s.shape === 'orbit' ? (b / T % 1) * 2 * Math.PI - Math.PI / 2 : Math.PI / 2 - Math.sin(b / T * Math.PI) * .58, x = num(s.x, .5) * w + Math.cos(a) * R, y = num(s.y, .5) * h + Math.sin(a) * R; e.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        const arm = box.querySelector(`[data-arm="${i}"]`); if (arm) for (const [k, v] of [['x1', num(s.x, .5) * w], ['y1', num(s.y, .5) * h], ['x2', x], ['y2', y]]) arm.setAttribute(k, v);
        if (on && q.n !== null && q.n !== n) { o.act(s.on_hit); flash(e); } q.n = on ? n : null;
      } else if (s.shape === 'bounce') {
        const e = ball(i), p = of(i, { x: clamp(num(s.x, .5), .1, .9), y: clamp(num(s.y, .3), .1, .9), vx: num(s.vx, .32), vy: num(s.vy, .44) }); if (!e) return;
        if (on) { let hit = false; for (const [k, v, lo, hi] of [['x', 'vx', .06, .94], ['y', 'vy', .08, .92]]) { p[k] += p[v] * dt; if (p[k] < lo || p[k] > hi) { p[v] = Math.abs(p[v]) * (p[k] < lo ? 1 : -1); p[k] = clamp(p[k], lo, hi); hit = true; } } if (hit) { o.act(s.on_hit); flash(e); } }
        e.style.transform = `translate(${p.x * w}px, ${p.y * h}px) translate(-50%, -50%)`;
      } else if (s.shape === 'poly' || s.shape === 'grid') {
        const g = s.shape === 'grid' && grid(s), n = g ? g.cols : clamp(num(s.steps, 8) | 0, 3, 16), at = on ? Math.floor(steps() / (g ? Math.max(1, Math.floor(16 / n)) : 1)) % n : -1, q = of(i, { at: -1 }); if (q.at === at) return; q.at = at;
        if (g) { const cells = sdk.getGrid(g.key, g.rows, g.cols); box.querySelectorAll(`.sr-cv-cell[data-cv="${i}"]`).forEach(c => c.classList.toggle('now', +c.dataset.c === at)); if (at >= 0) for (let r = 0; r < g.rows; ++r) if (cells[r * n + at]) note(s, r, g); }
        else { const e = box.querySelector(`.sr-cv-poly[data-cv="${i}"]`); if (!e) return; e.querySelectorAll('circle').forEach(c => c.classList.toggle('now', +c.dataset.step === at)); if (at >= 0 && sdk.euclidAt(at, clamp(num(s.hits, 3) | 0, 1, n), n)) beat(s); }
      } else if (s.shape === 'scope') {
        const c = box.querySelector(`[data-scope="${i}"]`), l = q => { const v = ((M.status || {}).meters || [0]).flat(9).map(Number).filter(Number.isFinite); return clamp(Math.max(0, ...v) / q, 0, 1); }, h1 = of(i, { l: [] }).l; if (!c) return; h1.push(on ? l(1) : 0); if (h1.length > 120) h1.shift();
        const W = c.clientWidth, H = c.clientHeight; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.fillStyle = hue(s.color); h1.forEach((v, k) => { const y = Math.max(1, v * H * .9); x.fillRect(k / 120 * W, (H - y) / 2, Math.max(1, W / 160), y); });
      }
    });
  };
  frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
}
root.S88SdkCanvas = { html, start, shapes: Object.keys(DRAW) };
})(window);
