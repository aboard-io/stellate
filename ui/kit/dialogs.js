// The pictures and live parts of the Studio's smaller dialogs (ui/spl/libraries/ui-dialogs.spl): a meter as its beats, a
// tuning as its steps against the piano's, a look as a small screen, key zones on a keyboard, the four loops, the load
// of the last minute. Their menus too: spl-ui.js asks S88Dialogs.menu(name, act).
(function (root) {
'use strict';
const K = root.S88Kit, h = K.h, doc = root.document, SVG = 'http://www.w3.org/2000/svg';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), M = () => root.S88, song = () => root.S88.song;
function mk(tag, attrs, ...kids) {
  const el = doc.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
const svg = (w, H, attrs, ...kids) => mk('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, 'aria-hidden': 'true', ...attrs }, ...kids);
/** call fn a few times a second while the element is on the page (what a slider moves is drawn as it moves) */
function live(el, ms, fn) { clearInterval(el._live); el._live = setInterval(() => (el.isConnected ? fn() : clearInterval(el._live)), ms); }

// ---- a meter: the bar's beats, tall where they are strong
/** the cells of a bar: 2 the first, 1 a beat, 0 between beats (6/8 is two beats of three) */
function beats(num, den) {
  const three = den === 8 && num >= 6 && num % 3 === 0;
  return Array.from({ length: num }, (_, i) => (i === 0 ? 2 : !three || i % 3 === 0 ? 1 : 0));
}
function drawBeats(el, s) {
  const c = beats(s.num, s.den), w = 60, step = w / c.length, bar = Math.max(1.5, Math.min(7, step - 1.5));
  el.replaceChildren(svg(w, 18, null, ...c.map((k, i) => { const H = [5, 10, 17][k]; return mk('rect', { x: (i * step + (step - bar) / 2).toFixed(1), y: 18 - H, width: bar.toFixed(1), height: H, fill: 'currentColor', opacity: k ? null : .55 }); })));
}
K.define('dg-beats', { mount: drawBeats, update: drawBeats });

function drawMeter(el, s) {
  const c = beats(s.num, s.den); let n = 0;
  const cells = c.map(k => h('span.dg-beat.is-' + ['sub', 'beat', 'first'][k], null, h('i'), h('b', null, k ? String(++n) : '')));
  const off = mk('svg', { viewBox: '0 0 1000 14', preserveAspectRatio: 'none', class: 'dg-swing', 'aria-hidden': 'true' });
  el.replaceChildren(h('div.dg-bar', { role: 'img', 'aria-label': 'One bar of ' + s.num + '/' + s.den + ': ' + n + (n === 1 ? ' beat' : ' beats') + ', the first the strongest' }, cells), off);
  let was = NaN, lit = -1;
  const step = () => {
    const sw = Number(song().swing ?? 50), T = M().transport;
    if (sw !== was) { was = sw; // sixteenths in pairs, the second as late as the swing makes it
      const x = i => (i % 2 ? i - 1 + sw / 50 : i) * 1000 / s.steps;
      off.replaceChildren(...Array.from({ length: s.steps }, (_, i) => mk('path', { d: `M${x(i).toFixed(1)} ${i % 2 ? 5 : 0}V14`, class: i % 2 ? 'late' : '' })));
    }
    const at = T && T.playing ? Math.floor((((typeof M().heardSteps === 'function' ? M().heardSteps() : T.posSteps || 0) % s.steps) + s.steps) % s.steps / s.steps * c.length) : -1;
    if (at !== lit) { lit = at; cells.forEach((e, i) => e.classList.toggle('on', i === at)); }
  };
  step(); live(el, 50, step);
}
K.define('dg-meter', { mount: drawMeter, update: drawMeter });

// ---- a tuning: the piano's notes above, its own below
const EVEN = Array.from({ length: 12 }, (_, i) => (i + 1) * 100);
const ticks = (list, span, w, y0, y1, cls) => mk('path', { class: cls, 'vector-effect': 'non-scaling-stroke', d: list.map(c => `M${(2 + c / span * (w - 4)).toFixed(1)} ${y0}V${y1}`).join('') });
const piano = span => Array.from({ length: Math.floor(span / 100 + .01) + 1 }, (_, i) => i * 100);
function drawSteps(el, s) {
  const own = s.scale || EVEN, span = own[own.length - 1];
  el.replaceChildren(svg(96, 18, null, ticks(piano(span), span, 96, 0, 7, 'dg-tick-piano'), ticks([0, ...own], span, 96, 9, 18, 'dg-tick-own')));
}
K.define('dg-steps', { mount: drawSteps, update: drawSteps });

function drawTuning(el, s, api) {
  const D = s.degs, span = D[D.length - 1].cents || 1200, W = 1000, x = c => 2 + c / span * (W - 4), twelve = D.length === 13 && Math.abs(span - 1200) < 1;
  const line = mk('svg', { viewBox: `0 0 ${W} 58`, preserveAspectRatio: 'none', class: 'dg-ruler', 'aria-hidden': 'true' }, ticks(piano(span), span, W, 0, 18, 'dg-tick-piano'),
    mk('path', { class: 'dg-tick-join', 'vector-effect': 'non-scaling-stroke', d: D.map(d => `M${x(Math.min(span, d.cents - d.delta12)).toFixed(1)} 18L${x(d.cents).toFixed(1)} 40`).join('') }), ticks(D.map(d => d.cents), span, W, 40, 58, 'dg-tick-own'));
  // which key plays a step: a tuning with fewer steps than keys says so in its map
  const key = i => { const m = s.map; if (!m || !m.length) return i; const at = m.indexOf(i); return at >= 0 ? at : m.length; };
  const hear = i => api.act({ do: 'tuning_audition_deg', deg: key(i), track: s.track });
  const cols = D.map((d, i) => { const by = d.delta12, name = twelve ? s.names[(s.key + i) % 12] : String(i + 1), say = (by > 0 ? '+' : by < 0 ? '−' : '') + Math.abs(Math.round(by));
    return h('button.dg-deg', { 'aria-label': 'Hear ' + (twelve ? name : 'step ' + name) + ', ' + Math.round(d.cents) + ' cents' + (Math.round(by) ? ', ' + Math.abs(Math.round(by)) + (by > 0 ? ' sharp' : ' flat') + ' of the piano' : ', as on the piano'), title: Math.round(d.cents * 10) / 10 + ' cents', onclick: () => hear(i) },
      h('b', null, name), h('span.dg-dev', null, h('i' + (by < 0 ? '.flat' : ''), { style: { height: Math.min(50, Math.abs(by)) + '%' } })), h('span', null, Math.round(by) ? say : '0')); });
  let run = 0;
  const play = h('button.p-btn.t-green.active', { title: 'Hear every step, from the lowest', onclick: async () => {
    const me = ++run;
    for (let i = 0; i < D.length && me === run && el.isConnected; i++) { hear(i); cols.forEach((c, j) => c.classList.toggle('on', j === i)); if (cols[i].scrollIntoView) cols[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); await new Promise(r => setTimeout(r, 280)); }
    if (me === run) cols.forEach(c => c.classList.remove('on'));
  } }, 'PLAY THE SCALE');
  el.replaceChildren(h('div.dg-tun-head', null, h('strong', null, s.title), h('span', null, (D.length - 1) + ' steps' + (twelve || Math.abs(span - 1200) < 1 ? ' an octave' : ', then again ' + Math.round(span) + ' cents up')), play),
    line, h('div.dg-degs.k-rove', { role: 'toolbar', 'aria-label': 'Steps: how far each is from the piano, in cents' }, cols));
}
K.define('dg-tuning', { mount: drawTuning, update: drawTuning, drop: el => el.replaceChildren() });

// ---- how the Studio looks: a small screen of each choice
const THEMES = { paper: ['#F4F3EE', '#FFFFFF', '#111111'], chalk: ['#FFFFFF', '#FFFFFF', '#0C0C0C'], slate: ['#E3E7EC', '#F7F9FB', '#141920'], obsidian: ['#141518', '#1E2025', '#F4F3EE'] };
function drawLook(el, s) {
  const R = (x, y, w, H, fill, stroke, sw) => mk('rect', { x, y, width: w, height: H, fill, stroke, 'stroke-width': sw }), v = s.value, ink = 'currentColor';
  let kids = [];
  if (s.kind === 'theme') { const [bg, surf, line] = THEMES[v]; kids = [R(.5, .5, 63, 35, bg, line, 1), R(5.5, 6.5, 53, 10, surf, line, 1), R(6, 7, 24, 9, '#E52521'), R(5.5, 19.5, 53, 10, surf, line, 1), R(6, 20, 36, 9, '#1D5BFF')]; }
  else if (s.kind === 'lines') { const w = { thin: 1, bold: 2, heavy: 3.2 }[v]; kids = [R(3, 4, 58, 28, 'none', ink, w), mk('path', { d: 'M22 4V32M22 18H61', stroke: ink, 'stroke-width': w * .8 })]; }
  else if (s.kind === 'density') { const n = { compact: 5, std: 4, roomy: 3 }[v], H = 34 / n; kids = Array.from({ length: n }, (_, i) => R(4.5, 1.5 + i * H, 55, H - 2.4, i % 2 ? 'none' : 'var(--rec)', ink, 1)); }
  else { const body = v === 'tinted' ? '#CFEFFA' : '#FFFFFF', scr = v === 'solid' ? '#111111' : '#FFFFFF'; kids = [R(4.5, .5, 55, 35, body, '#111111', 1), R(5, 1, 54, 8, '#0099CC'), R(9.5, 13.5, 45, 18, scr, '#111111', 1), mk('path', { d: 'M10 27Q20 10 30 23T54 18', fill: 'none', stroke: v === 'solid' ? '#6FD8FF' : '#0076A0', 'stroke-width': 1.6 })]; }
  el.replaceChildren(svg(64, 36, null, ...kids));
}
K.define('dg-look', { mount: drawLook, update: drawLook });

// ---- key zones: which keys of a MIDI keyboard play which track
function drawZones(el, s) {
  const draw = () => {
    const Z = (song().zones || []).map((z, i) => ({ ...z, ...(s.zones[i] || {}), lo: z.lo, hi: z.hi })), W = 750, top = Z.length * 16 + 2, white = [0, 2, 4, 5, 7, 9, 11], x = m => (Math.floor(m / 12) * 7 + [0, .6, 1, 1.6, 2, 3, 3.6, 4, 4.6, 5, 5.6, 6][m % 12]) * 10;
    const kids = Z.map((z, i) => mk('rect', { x: x(clamp(z.lo, 0, 127)), y: i * 16 + 2, width: Math.max(4, x(clamp(z.hi, 0, 127)) + 9 - x(clamp(z.lo, 0, 127))), height: 12, fill: z.col || '#1D5BFF', opacity: z.hi < z.lo ? 0 : 1 }));
    for (let o = 0; o < 11; o++) white.forEach((pc, i) => { if (o * 12 + pc < 128) kids.push(mk('rect', { x: (o * 7 + i) * 10 + .5, y: top + .5, width: 10, height: 34, class: 'dg-key-w' })); });
    for (let o = 0; o < 11; o++) [1, 3, 6, 8, 10].forEach(pc => { if (o * 12 + pc < 128) kids.push(mk('rect', { x: x(o * 12 + pc) + 1, y: top, width: 6, height: 20, class: 'dg-key-b' })); });
    for (let o = 1; o < 10; o++) kids.push(mk('text', { x: o * 70 + 1.5, y: top + 32, class: 'dg-key-c' }, 'C' + (o - 1)));
    el.replaceChildren(mk('svg', { viewBox: `0 0 ${W} ${top + 36}`, width: '100%', role: 'img', 'aria-label': 'The keys of each zone' }, ...kids));
  };
  let was = '';
  const look = () => { const now = JSON.stringify(song().zones || []); if (now !== was) { was = now; draw(); } };
  look(); live(el, 80, look);
}
K.define('dg-zones', { mount: drawZones, update: drawZones });

// ---- the looper: four loops, as the engine says they are (S88.looper)
const WORD = { EMPTY: 'Empty', ARMED: 'Starts on the next bar', REC: 'Recording', PLAY: 'Playing', DUB: 'Adding a layer', STOP: 'Stopped' };
// what the one big button does next, by the loop's state: [label, act, tone, tip]
const NEXT = { EMPTY: ['RECORD', 'REC', 'red', 'Record the microphone, from the next bar'], ARMED: ['CANCEL', 'STOP', '', 'Do not record'], REC: ['FINISH AND PLAY', 'PLAY', 'green', 'End the loop at the bar and play it round'],
  PLAY: ['ADD A LAYER', 'DUB', 'amber', 'Record more on top while it plays'], DUB: ['KEEP AND PLAY', 'PLAY', 'green', 'Keep the layer and go on playing'], STOP: ['PLAY', 'PLAY', 'green', 'Play the loop'] };
const barsOf = l => { const m = song().meter || { num: 4, den: 4 }, n = l.steps * m.den / 16 / m.num; return !l.steps ? '' : n >= 1 && Number.isInteger(Math.round(n * 100) / 100) ? Math.round(n) + (n < 1.5 ? ' bar' : ' bars') : l.steps + ' steps'; };
function mountLooper(el, _s, api) {
  const R = 20, C = 2 * Math.PI * R, send = (cmd, k) => api.act({ do: 'perf_loop_cmd', idx: k ?? (M().looper.sel | 0), cmd });
  const tile = k => {
    const arc = mk('circle', { cx: 24, cy: 24, r: R, class: 'dg-loop-arc', 'stroke-dasharray': `0 ${C}`, transform: 'rotate(-90 24 24)' }), word = h('span.dg-loop-word'), len = h('span.dg-loop-len');
    const b = h('button.dg-loop', { role: 'radio', onclick: () => { M().looper.sel = k; M().loopSelect(k); api.act({ do: 'perf_set_tab', tab: 'looper' }); look(); } },
      svg(48, 48, null, mk('circle', { cx: 24, cy: 24, r: R, class: 'dg-loop-ring' }), arc, mk('text', { x: 24, y: 29, 'text-anchor': 'middle' }, String(k + 1))), h('span.dg-loop-txt', null, word, len));
    return { b, arc, word, len };
  };
  const T = [0, 1, 2, 3].map(tile), acts = h('div.dg-loop-acts', { role: 'group', 'aria-label': 'The chosen loop' });
  el.replaceChildren(h('div.dg-loops.k-rove', { role: 'radiogroup', 'aria-label': 'Loop' }, T.map(t => t.b)), acts);
  let was = '';
  const btn = (label, cmd, title, icon) => { const ico = h('span.k-ico'); root.S88Icons.draw(ico, icon, 14); return h('button.p-btn', { title, onclick: () => send(cmd), 'data-cmd': cmd }, ico, h('span.p-lbl', null, label)); };
  function look() {
    const L = M().looper, sel = L.sel | 0;
    T.forEach((t, k) => { const l = L.loops[k], on = k === sel;
      t.b.setAttribute('aria-checked', String(on)); t.b.className = 'dg-loop is-' + l.state.toLowerCase() + (on ? ' active' : '');
      t.arc.setAttribute('stroke-dasharray', (l.state === 'EMPTY' ? 0 : clamp(l.pos || 0, 0, 1) * C).toFixed(1) + ' ' + C.toFixed(1));
      t.word.textContent = WORD[l.state] || l.state; t.len.textContent = barsOf(l); });
    const l = L.loops[sel], next = NEXT[l.state] || NEXT.EMPTY, now = [sel, l.state, l.undo, l.redo].join();
    if (now === was) return; was = now;
    const held = acts.contains(doc.activeElement) ? doc.activeElement.dataset.cmd || '' : null;
    acts.replaceChildren(h('button.p-btn.dg-big' + (next[2] ? '.active.t-' + next[2] : ''), { title: next[3], 'data-cmd': 'NEXT', onclick: () => send(next[1]) }, next[0]),
      ...(['PLAY', 'DUB', 'REC'].includes(l.state) ? [btn('STOP', 'STOP', 'Stop this loop at the bar', 'stop')] : []),
      ...(l.undo ? [btn('UNDO', 'UNDO', 'Take the last layer away', 'undo')] : []), ...(l.redo ? [btn('REDO', 'REDO', 'Put the layer back', 'redo')] : []),
      ...(['PLAY', 'STOP', 'DUB'].includes(l.state) ? [h('button.p-menu', { title: 'Half, double, backwards, clear', 'data-raw-menu': 'loop_more', 'aria-haspopup': 'menu', onclick: ev => api.act({ do: 'raw_open_menu', menu: 'loop_more', idx: sel, stop: true }, ev, ev.currentTarget) }, h('span.p-menu-lbl', null, 'MORE'), h('span.p-menu-caret', null, '▸'))] : []));
    if (held != null) (acts.querySelector('[data-cmd="' + held + '"]') || acts.firstChild).focus();
    if (doc.activeElement && el.contains(doc.activeElement)) K.announce('Loop ' + (sel + 1) + ': ' + (WORD[l.state] || l.state));
  }
  look(); live(el, 60, look);
}
K.define('dg-looper', { mount: mountLooper, drop: el => clearInterval(el._live) });

// ---- the processor's last minute: how much of the time for each block of sound was used
function load(cvs, hist) {
  if (!cvs) return;
  const r = cvs.getBoundingClientRect(), k = Math.min(2, root.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * k)), H = Math.max(1, Math.round(r.height * k));
  if (cvs.width !== w || cvs.height !== H) { cvs.width = w; cvs.height = H; }
  const g = cvs.getContext('2d'), css = getComputedStyle(cvs), col = n => css.getPropertyValue(n).trim(), y = v => H - clamp(v, 0, 120) / 120 * H;
  g.clearRect(0, 0, w, H);
  g.fillStyle = col('--line'); g.fillRect(0, Math.round(y(50)), w, 1);
  const step = w / 60, x0 = w - hist.length * step;
  hist.forEach((p, i) => { g.fillStyle = p.load < 50 ? col('--green') : p.load < 80 ? col('--amber') : col('--red'); g.fillRect(x0 + i * step, y(p.load), Math.max(1, step - k), H); });
  g.fillStyle = col('--ink'); hist.forEach((p, i) => g.fillRect(x0 + i * step, y(p.peak), Math.max(1, step - k), 1.5 * k));
  g.fillStyle = col('--red'); g.fillRect(0, Math.round(y(100)), w, k);
}

// ---- the menus
const doing = (label, a, icon) => ({ label, icon, onSelect: () => K.act(a) }), nameOf = i => (song().tracks[i] && song().tracks[i].name) || 'Track ' + (i + 1);
const MENUS = {
  zone_track: a => song().tracks.map((_, i) => ({ label: nameOf(i), radio: true, active: (song().zones[a.idx] || {}).t === i, onSelect: () => K.act({ do: 'perf_zone_set', idx: a.idx, field: 't', value: i }) })),
  zone_ch: a => Array.from({ length: 17 }, (_, i) => ({ label: i ? 'Channel ' + i : 'Every channel', radio: true, active: ((song().zones[a.idx] || {}).ch || 0) === i, onSelect: () => K.act({ do: 'perf_zone_set', idx: a.idx, field: 'ch', value: i }) })),
  ins_key(a) {
    const fx = (song().tracks[a.track].inserts || [])[a.slot] || {}, set = (label, k) => ({ label, radio: true, active: (fx.key ?? -1) === k, onSelect: () => K.act({ do: 'pb_set_ins_key', track: a.track, slot: a.slot, key: k }) });
    return [set('Its own sound', -1), ...song().tracks.map((_, i) => i).filter(i => i !== a.track).map(i => set(nameOf(i), i))];
  },
  loop_track(a) {
    const l = M().looper.loops[a.idx | 0], set = (label, t) => ({ label, radio: true, active: l.track === t, onSelect: () => { M().loopSet(a.idx | 0, 'track', t); l.track = t; K.act({ do: 'perf_set_tab', tab: 'looper' }); } });
    return [set('The mix', -1), ...song().tracks.map((_, i) => set(nameOf(i), i))];
  },
  loop_more(a) {
    const go = (label, cmd, icon) => doing(label, { do: 'perf_loop_cmd', idx: a.idx | 0, cmd }, icon);
    return [go('Half as long', 'HALF', 'noteShorten'), go('Twice as long', 'DOUBLE', 'noteLengthen'), go('Backwards', 'REVERSE', 'noteReverse'), go('Clear the loop', 'CLEAR', 'trash')];
  },
};

// ---- a question a command asks before it runs (S88Host's confirm and prompt): yes or no, or a line of text
/** @param {{ title: string, text?: string, value?: string, max?: number, upper?: boolean, ok?: string }} q @param {boolean} [line] asks for text @returns {Promise<string | boolean | null>} */
function ask(q, line) {
  return new Promise(done => {
    const field = line ? h('input', { type: 'text', value: q.value || '', maxlength: q.max || 40, 'aria-label': q.text || q.title }) : null;
    const box = h('dialog.dg-ask', { 'aria-label': q.title }, h('form', { method: 'dialog' }, h('h2', null, q.title), q.text ? h('p', null, q.text) : null, field,
      h('div.dg-ask-do', null, h('button', { value: '' }, 'CANCEL'), h('button.is-yes', { value: 'yes' }, q.ok || 'OK'))));
    box.addEventListener('keydown', e => e.stopPropagation());
    if (field) field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); box.close('yes'); } });
    box.addEventListener('close', () => { const yes = box.returnValue === 'yes'; box.remove(); done(field ? (yes ? (q.upper ? field.value.toUpperCase() : field.value) : null) : yes); });
    doc.body.append(box); box.showModal(); if (field) { field.focus(); field.select(); }
  });
}
root.S88Dialogs = { ask, menu: (name, a) => (MENUS[name] ? MENUS[name](a || {}) : null), load, beats };
})(window);
