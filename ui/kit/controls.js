// CONTROLS WITH A LOOK OF THEIR OWN (docs/DAW.md, "Controls"). control(o) takes what the plain knob takes (ui/kit/plain.js) and picks,
// from the setting's key and name, what it should be: its colour says what it does to the sound, its size how much it matters,
// its face carries its picture and its value, and its shape fits its job. Loudness and time stand up as faders, left and right
// lies down, a place in a cube is a pad, partials are bars, and the rest turns. Defines window.S88Controls.
(function (root) {
'use strict';
const msg = root.S88L10n ? root.S88L10n.t : id => id[8].toUpperCase() + id.slice(9); // (a page with no catalog of words has the English ones, which are in the ids)
const P = root.S88Plain, { h, valued } = P, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), NS = 'http://www.w3.org/2000/svg';

/** what a setting does to the sound, as a colour */
const HUES = { level: '#22875a', tone: '#d9541e', pitch: '#3a63cc', time: '#7d4cc2', space: '#0f8193', grit: '#c02a45', move: '#a26c00', voice: '#bd3783', plain: '#59626a' };
const ICONS = {
  level: 'M4 14v-4M9 18V6M14 21V3M19 15V9', bright: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19', edge: 'M2 18h7l3-14 3 14h7', sweep: 'M3 18c5 0 5-12 9-12s4 7 9 7',
  keys: 'M4 5h16v14H4zM9.300 11v8M14.700 11v8M9.300 5v6M14.700 5v6', touch: 'M12 3v10M7.500 9l4.500 4.500L16.500 9M4 19h16', fork: 'M8 3v6a4 4 0 008 0V3M12 13v8', note: 'M9 18V5l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 15a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z',
  sides: 'M12 5v14M8 8l-4 4 4 4M16 8l4 4-4 4', wide: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4', attack: 'M4 19L16 5v14', decay: 'M4 5c2 9 7 13 16 14', hold: 'M4 19V9h16v10', release: 'M3 6h6c2 8 5 12 12 12', wave: 'M2 12c3.300-10 6.600-10 10 0s6.700 10 10 0', depth: 'M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4',
  drive: 'M13 2L5 14h6l-1 8 9-13h-6z', grit: 'M4 15l3-7 3 9 3-12 3 13 2-6 2 3', clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5.500l3.500 2', copies: 'M9 9h11v11H9zM5 15V4h11', apart: 'M3 9c5-5 13-5 18 0M3 15c5 5 13 5 18 0', dots: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01',
  damp: 'M3 6h18M6.500 12h11M10 18h4', snap: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', mix: 'M9 6a6 6 0 100 12A6 6 0 009 6zM15 6a6 6 0 100 12 6 6 0 000-12z', loop: 'M19 9a7.500 7.500 0 10.500 5M19.500 3.500V9H14', room: 'M3 4h18v16H3zM8 9h8v6H8zM3 4l5 5M21 4l-5 5M3 20l5-5M21 20l-5-5',
  mouth: 'M3 12c3-5 6-5 9-3 3-2 6-2 9 3-3 6-15 6-18 0zM3 12h18', breath: 'M3 8h11a3 3 0 10-3-3M3 13h15a3 3 0 11-3 3M3 18h7', person: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-9 15-9 16 0', people: 'M8 5a3 3 0 100 6 3 3 0 000-6zM2 20c.5-8 11.500-8 12 0M16 6a2.500 2.500 0 100 5M17 13c3 .5 5 3 5 7', squeeze: 'M12 3v6M9 6.500l3 3 3-3M12 21v-6M9 17.500l3-3 3 3M4 12h16', roof: 'M3 7h18M7 20v-7M12 20V11M17 20v-7',
  x: 'M3 12h18M17 8l4 4-4 4', y: 'M12 21V3M8 7l4-4 4 4', z: 'M5 19L19 5M12 5h7v7', shape: 'M3 17h5V7h6v10h7', send: 'M3 12h13M12 7l5 5-5 5M21 4v16', bend: 'M3 18c9 0 13-4 15-13M14 8l4-3 3 4', hammer: 'M5 6h10v5H5zM10 11v10M15 7l4 1v2l-4 1', dial: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 12l4-4' };
/** the first that fits a setting's key and name: [what fits, picture, colour, size, shape]. size: L what you reach for first, M, S what is set once */
const LOOKS = [
  [/^(a|attack)\b/, 'attack', 'time', 'M', 'fader'], [/^(d|decay)\b/, 'decay', 'time', 'M', 'fader'], [/^(s|hold|sustain)\b/, 'hold', 'level', 'M', 'fader'], [/^(r|release)\b/, 'release', 'time', 'M', 'fader'],
  [/^(low|mid|high) /, 'bright', 'tone', 'M', 'fader'], [/^(lowf|midf|highf|midq|monohz)\b/, 'edge', 'tone', 'S', 'dial'], [/^pan\b|\bplace$/, 'sides', 'space', 'M', 'slider'], [/^sends?\b|^to /, 'send', 'space', 'M', 'slider'],
  [/^echo$/, 'copies', 'space', 'M', 'cap'], [/^(hall|reverb|space)$/, 'room', 'space', 'M', 'cap'],
  [/^cut2?\b|bright|cutoff|\btone\b|damping|colou?r/, 'bright', 'tone', 'L', 'cap'], [/^res2?\b|\bedge\b|resonance|\bpeak\b|^q\b/, 'edge', 'tone', 'M', 'cap'], [/^fenv2?\b|sweep/, 'sweep', 'tone', 'M', 'cap'], [/fshape|filter shape/, 'shape', 'tone', 'S', 'dial'], [/ceiling|threshold|\blimit/, 'roof', 'level', 'M', 'dial'], [/glue|comp|^ratio$|squash|^squeeze/, 'squeeze', 'level', 'L', 'cap'],
  [/^(level|master|gain|ret|trim|volume|output)\b|\blevel\b|\bgain\b|\btrim\b/, 'level', 'level', 'L', 'cap'], [/^mix\b|amount$|\bmix\b|\bwet\b/, 'mix', 'space', 'L', 'cap'], [/drive|overdrive|saturat|push/, 'drive', 'grit', 'L', 'cap'], [/grit|crush|bits|noise|dirt|crackle/, 'grit', 'grit', 'M', 'cog'], [/^age\b|wear|flutter|wow|slop|drift/, 'clock', 'grit', 'M', 'dial'], [/^tape\b/, 'loop', 'grit', 'L', 'cap'],
  [/^fine\b|fine tune|\btune\b|^cents/, 'fork', 'pitch', 'S', 'cog'], [/^(note|root|coarse|ratio|hz|singcoarse)\b|pitch|semitone|interval/, 'note', 'pitch', 'M', 'cog'], [/^bend|follows bends/, 'bend', 'pitch', 'S', 'dial'], [/keytrack|follow keys/, 'keys', 'pitch', 'S', 'dial'], [/^glide|glide/, 'bend', 'time', 'M', 'dial'],
  [/feedback|^fb\b|regen|^feed\b/, 'loop', 'move', 'M', 'cap'], [/speed|^rate\b|\brate\b/, 'wave', 'move', 'M', 'dial'], [/^depth|depth|^amt|vibrato/, 'depth', 'move', 'M', 'cap'], [/^phase|^start|^delay|wait|time|length|decay|^menv|^pre\b/, 'clock', 'time', 'M', 'dial'],
  [/unison|copies$|voices|notes at once/, 'copies', 'space', 'S', 'cog'], [/^detune|apart|chorus/, 'apart', 'space', 'S', 'dial'], [/width|wide|spread/, 'wide', 'space', 'M', 'cap'], [/size|room|space|board|body/, 'room', 'space', 'M', 'cap'], [/^dens|density|people|scatter/, 'dots', 'move', 'M', 'dial'],
  [/^vel\b|touch|accent|punch/, 'touch', 'level', 'S', 'cap'], [/damp/, 'damp', 'tone', 'M', 'dial'], [/snap|bite|hammer|pick|strike|pluck|mallet|transient/, 'hammer', 'grit', 'M', 'cap'], [/choir|singers/, 'people', 'voice', 'M', 'cog'], [/breath|whisper|air\b|inhale/, 'breath', 'voice', 'M', 'cap'], [/vowel|open|tongue|nasal|nose|consonant|diction|formant|lip/, 'mouth', 'voice', 'M', 'cap'], [/^vsq|effort|growl|fry|creak|press|rd\b|ring|legato|scoop|overshoot|throat|len\b|style|whistle|harmonics|voice/, 'person', 'voice', 'S', 'dial'],
  [/sub\b|octave/, 'note', 'level', 'M', 'cap'], [/\bx\b|^originx/, 'x', 'move', 'S', 'dial'], [/\by\b|^originy/, 'y', 'move', 'S', 'dial'], [/\bz\b|^originz/, 'z', 'move', 'S', 'dial'], [/human|loose|shuffle|groove|swing/, 'wave', 'time', 'M', 'dial'], [/pw|pulse|shape|fold|curve|morph/, 'shape', 'tone', 'M', 'dial'], [/.*/, 'dial', 'plain', 'S', 'dial'] ];
const look = o => { const t = (String(o.k ?? '').replace(/^\d+$/, '') + ' ' + o.label).trim().toLowerCase(), l = LOOKS.find(q => q[0].test(t)); return { icon: o.icon || l[1], hue: HUES[o.hue || l[2]], size: o.size || l[3], shape: o.shape || l[4] }; };
const glyph = (n, size, x, y, c, w = 2.1) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${ICONS[n] || ICONS.dial}" fill="none" stroke="${c}" stroke-width="${n === 'dots' ? 4 : w}" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const short = t => String(t).replace(/ percent$/, '%').replace(/^-/, '\u2212').replace(/^(Left|Right) (\d+).*/, (_, s, n) => s[0] + ' ' + n), read = o => o.format || (v => Math.round(v));

let shaded = false;
const shade = () => { if (shaded) return; shaded = true; document.body.append(h('div', { style: { position: 'absolute', width: 0, height: 0, overflow: 'hidden' }, 'aria-hidden': 'true', html: '<svg width="0" height="0"><defs><linearGradient id="pc-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"></stop><stop offset=".5" stop-color="#fff" stop-opacity="0"></stop><stop offset="1" stop-color="#000" stop-opacity=".2"></stop></linearGradient><linearGradient id="pc-pale" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"></stop><stop offset="1" stop-color="#dfe3e4"></stop></linearGradient></defs></svg>' })); };
const COG = Array.from({ length: 97 }, (_, i) => { const a = i / 96 * Math.PI * 2, r = 35.5 + Math.cos(a * 14) * 2.2; return (i ? 'L' : 'M') + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (50 + Math.sin(a) * r).toFixed(1); }).join('') + 'Z';

/** a knob with its picture and its value on its face. cap: solid; cog: ridged, for steps and tuning; dial: pale, with marks round it */
function round(o, l) {
  shade(); const px = { L: 100, M: 76, S: 60 }[l.size] || 76, c = l.hue, a0 = Math.PI * 0.75, at = (f, r) => { const a = a0 + f * Math.PI * 1.5; return (50 + Math.cos(a) * r).toFixed(2) + ' ' + (50 + Math.sin(a) * r).toFixed(2); }, arc = (a, b) => `M${at(a, 45)}A45 45 0 ${b - a > 2 / 3 ? 1 : 0} 1 ${at(b, 45)}`, pale = l.shape === 'dial', ink = pale ? c : '#fff';
  const body = l.shape === 'cog' ? `<path d="${COG}" fill="${c}"></path><path d="${COG}" fill="url(#pc-lit)"></path><circle cx="50" cy="50" r="30.500" fill="${c}"></circle>` : pale ? `<circle cx="50" cy="50" r="36" fill="url(#pc-pale)"></circle><circle cx="50" cy="50" r="35" fill="none" stroke="${c}" stroke-opacity=".35" stroke-width="1.500"></circle>` : `<circle cx="50" cy="50" r="37" fill="${c}"></circle><circle cx="50" cy="50" r="37" fill="url(#pc-lit)"></circle><circle cx="50" cy="50" r="31" fill="${c}"></circle>`;
  const marks = pale ? Array.from({ length: 11 }, (_, i) => `M${at(i / 10, 42)}L${at(i / 10, 47)}`).join('') : '';
  const e = h('div', { class: 'pl-knob look s' + l.size, title: o.about || o.label, style: { width: px + 16 + 'px' } }), face = h('span', { html: `<svg width="${px}" height="${px}" viewBox="0 0 100 100"><path d="${marks || arc(0, 1)}" fill="none" stroke="${c}" stroke-opacity="${pale ? 0.45 : 0.2}" stroke-width="${pale ? 2 : 6}" stroke-linecap="round"></path><path class="v" fill="none" stroke="${c}" stroke-width="${pale ? 4 : 6}" stroke-linecap="round"></path><ellipse cx="50" cy="55" rx="36" ry="36" fill="rgba(24,30,34,.2)"></ellipse>${body}${glyph(l.icon, 23, 38.5, 22, ink)}<text x="50" y="66" text-anchor="middle" fill="${pale ? '#1c1e21' : '#fff'}"></text><circle class="p" r="5" fill="#fff" stroke="${c}" stroke-width="3"></circle></svg>` });
  const val = face.querySelector('.v'), dot = face.querySelector('.p'), num = face.querySelector('text'); e.append(face, h('b', null, o.label));
  return valued(e, { ...o, at: (ev, from, lo, hi) => from.v + (from.y - ev.clientY + (ev.clientX - from.x) * 0.5) / (ev.shiftKey ? 900 : 180) * (hi - lo) }, (f, text) => { const m = o.mid ? 0.5 : 0, t = short(text); val.setAttribute('d', arc(Math.min(m, f), Math.max(m, f) + 0.001)); const [x, y] = at(f, 45).split(' '); dot.setAttribute('cx', x); dot.setAttribute('cy', y); num.textContent = t; num.setAttribute('font-size', Math.min(l.size === 'S' ? 22 : 20, 104 / Math.max(1, t.replace(/\p{M}|\p{Cf}/gu, '').length))); });
}
/** a fader standing up: its cap carries the picture, its value is over it. With o.mid it fills from the middle */
function stand(o, l) {
  const e = h('div', { class: 'pc-fd', title: o.about || o.label, style: { '--c': l.hue, '--m': o.mid ? 0.5 : 0 } }, h('output'), h('div', { class: 'way' }, h('i'), o.meter && h('em'), h('u', { html: `<svg width="18" height="18">${glyph(l.icon, 18, 0, 0, '#fff', 2.3)}</svg>` })), h('b', null, o.label)), way = e.children[1];
  return valued(e, { ...o, at: (ev, from, lo, hi) => from.v + (from.y - ev.clientY) / Math.max(30, way.getBoundingClientRect().height - 26) * (hi - lo) * (ev.shiftKey ? 0.2 : 1) }, (f, text) => { e.style.setProperty('--n', f.toFixed(4)); e.firstChild.textContent = short(text); });
}
/** a slider lying down, for left and right and for how much is sent on */
function lie(o, l) {
  const e = h('div', { class: 'pc-sl', title: o.about || o.label, style: { '--c': l.hue, '--m': o.mid ? 0.5 : 0 } }, h('span', null, h('b', null, o.label), h('output')), h('div', { class: 'way' }, h('i'), h('u', { html: `<svg width="18" height="18">${glyph(l.icon, 18, 0, 0, '#fff', 2.3)}</svg>` }))), way = e.children[1];
  return valued(e, { ...o, at: (ev, from, lo, hi) => from.v + (ev.clientX - from.x) / Math.max(30, way.getBoundingClientRect().width - 34) * (hi - lo) * (ev.shiftKey ? 0.2 : 1) }, (f, text) => { e.style.setProperty('--n', f.toFixed(4)); e.querySelector('output').textContent = short(text); });
}
/** AN INFOSLIDER: a setting in one line, or (up) standing: for what is compared side by side, as a sound's times or an EQ's bands. It is the name, the value, how much, and the place to drag. A notch marks where it
 *  rests, and one that has a middle fills from there. They pile up, as wide as their column */
function info(o, l, up) {
  const lo = o.min ?? 0, hi = o.max ?? 100, rest = o.def == null ? null : clamp((o.def - lo) / (hi - lo || 1), 0, 1);
  const e = h('div', { class: 'pc-is' + (up ? ' up' : ''), 'aria-orientation': up ? 'vertical' : 'horizontal', title: o.about || o.label, style: { '--c': l.hue, '--m': o.mid ? 0.5 : 0 } },
    h('i'), rest != null && rest > 0.02 && rest < 0.98 && h('em', { style: { '--r': rest } }),
    l.icon !== 'dial' && h('u', { html: `<svg width="16" height="16">${glyph(l.icon, 16, 0, 0, l.hue, 2.2)}</svg>` }), h('b', null, o.label), h('output'));
  return valued(e, { ...o, at: (ev, from) => from.v + (up ? (from.y - ev.clientY) / Math.max(60, e.getBoundingClientRect().height) : (ev.clientX - from.x) / Math.max(60, e.getBoundingClientRect().width)) * (hi - lo) * (ev.shiftKey ? 0.2 : 1) },
    (f, text) => { e.style.setProperty('--n', f.toFixed(4)); e.lastChild.textContent = short(text); });
}
/** (a trial: every number as an infoslider. ?lines: standing where a fader stood, else lying; ?lines=up: all standing; ?lines=flat: all lying) */
const LINES = /[?&]lines(?:=(\w+))?/.exec(root.location?.search || '');
/** one of many the same, as a bar to pull up: partials, steps. n of all: its place in the row, which gives its shade */
const bar = (o, n, all) => { const e = h('div', { class: 'pc-bar', title: o.about || o.label, style: { '--c': `color-mix(in srgb, ${HUES.tone} ${100 - n / Math.max(1, all - 1) * 100}%, ${HUES.time})` } }, h('div', { class: 'way' }, h('i')), h('b', null, o.label)), way = e.firstChild; return valued(e, { ...o, jump: true, at: (ev, from, lo, hi) => { const r = way.getBoundingClientRect(); return lo + clamp((r.bottom - ev.clientY) / r.height, 0, 1) * (hi - lo); } }, f => e.style.setProperty('--n', f.toFixed(4))); };
/** a press that is a finger's only once it is sure: ui/kit/hold.js. A tap is a press in one place */
const held = (el, begin, tap) => (root.S88Hold?.over ? root.S88Hold.over(el, begin, tap) : el.addEventListener('pointerdown', begin));
/** a pad for two settings at once. x, y: {label, value, min, max}; set([x, y], dragId) */
function pad(o) {
  const c = HUES.move, dot = h('u'), out = h('output'), way = h('div', { class: 'way' }, dot), e = h('div', { class: 'pc-pad', role: 'group', 'aria-label': o.label, style: { '--c': c } }, way, h('b', null, o.label, out)); let v = [o.x.value, o.y.value]; const q = [o.x, o.y];
  const show = () => { q.forEach((a, i) => way.style.setProperty(i ? '--y' : '--x', ((v[i] - a.min) / (a.max - a.min)).toFixed(4))); out.textContent = v.map(Math.round).join(', '); dot.setAttribute('aria-valuetext', q.map((a, i) => a.label + ' ' + Math.round(v[i])).join(', ')); }, put = (n, id) => { v = n.map((x, i) => clamp(Math.round(x), q[i].min, q[i].max)); show(); o.set(v, id); };
  Object.entries({ role: 'slider', tabindex: 0, 'aria-label': o.label, 'aria-valuemin': o.x.min, 'aria-valuemax': o.x.max, 'data-k': o.id }).forEach(([k, z]) => dot.setAttribute(k, z)); dot.setAttribute('aria-valuenow', Math.round(v[0]));
  const place = (m, id) => { const r = way.getBoundingClientRect(); put([q[0].min + clamp((m.clientX - r.left) / r.width, 0, 1) * (q[0].max - q[0].min), q[1].min + clamp(1 - (m.clientY - r.top) / r.height, 0, 1) * (q[1].max - q[1].min)], id); };
  held(way, ev => { if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); dot.focus({ preventScroll: true }); way.setPointerCapture(ev.pointerId); P.dragging = true; const id = 'pad' + performance.now(), move = m => place(m, id), up = () => { way.removeEventListener('pointermove', move); P.dragging = false; if (o.done) o.done(); }; move(ev); way.addEventListener('pointermove', move); way.addEventListener('pointerup', up, { once: true }); way.addEventListener('pointercancel', up, { once: true }); }, ev => { dot.focus({ preventScroll: true }); place(ev, 'pad' + performance.now()); o.done?.(); });
  dot.addEventListener('keydown', ev => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); put([v[0] + d[0] * (ev.shiftKey ? 10 : 1), v[1] + d[1] * (ev.shiftKey ? 10 : 1)], 'padkeys' + o.id); } }); show(); return e;
}
// ---- the wave cube, solid: the waves of its set stand where they are in it, the sheet is where it reads, and the point is dragged
// across the sheet (X and Y) and past its edges, or by the rail, up and down (Z). kit/cube.js has the geometry and the hand
const cubes = new Set(), CB = () => root.S88Cube, lit = new Map();
/** the waves of a set that are drawn, five to an axis at most: [[x, y, z, points]], 0 to 1 */
function nodes(set) { const old = lit.get(set.name); if (old && old.of === set.frames) return old.list; const d = set.dims || [set.frames.length, 1, 1], pick = n => n < 2 ? [0.5] : Array.from({ length: Math.min(5, n) }, (_, i, m = Math.min(5, n)) => i / (m - 1)), list = [];
  for (const z of pick(d[2] || 1)) for (const y of pick(d[1] || 1)) for (const x of pick(d[0])) { const i = Math.round(x * (d[0] - 1)), j = (d[1] || 1) > 1 ? Math.round(y * (d[1] - 1)) : 0, k = (d[2] || 1) > 1 ? Math.round(z * (d[2] - 1)) : 0, f = set.frames[Math.min(set.frames.length - 1, i + d[0] * (j + (d[1] || 1) * k))] || [0]; list.push([x, y, z, Array.from({ length: 25 }, (_, q) => f[Math.floor(q / 25 * f.length)] || 0)]); }
  lit.set(set.name, { of: set.frames, list }); return list; }
/** o: {id, label, color, set (a wave set, or none), point: [x, y, z], lo, hi, wave(point, phase), live() -> [x, y, z] or null, set3([x, y, z], dragId), done, still} */
function cube(o) {
  const lo = o.lo ?? 0, hi = o.hi ?? 127, to = v => (v - lo) / (hi - lo), back = v => Math.round(lo + v * (hi - lo)), dims = o.set ? o.set.dims || [8, 1, 1] : [2, 2, 2], hasY = (dims[1] || 1) > 1, hasZ = (dims[2] || 1) > 1, c = o.color || HUES.move;
  let v = o.point.map(to), seen = null, trail = [], G = null, painted = '';
  const cv = h('canvas'), e = h('div', { class: 'pc-cube' + (o.still ? ' still' : ''), title: o.still || !root.S88L10n ? null : msg('control-cube-hint') }, cv);
  const paint = () => { const w = cv.clientWidth, ht = cv.clientHeight; if (!w || !ht) return; const d = w < 200 ? 2.5 : 3, W = Math.round(w * d), H = Math.round(ht * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, ht);
    const strip = o.wave && !o.still ? Math.min(52, ht * 0.2) : 0, rail = hasZ && !o.still ? 34 : 0, S = CB().shape(w - rail, ht - strip, { pad: o.still ? 14 : 22, padY: o.still ? 12 : 40, mid: 0.5 }), P = S.at, p = seen || v, at = [p[0], hasY ? p[1] : 0.5, hasZ ? p[2] : 0.5], face = (q, fill) => { g.beginPath(); q.forEach((a, i) => { const z = P(...a); g[i ? 'lineTo' : 'moveTo'](z[0], z[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); }, line = (a, b) => { const s = P(...a), t = P(...b); g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(t[0], t[1]); g.stroke(); }, mix = (n, k = '#fff') => `color-mix(in srgb, ${c} ${n}%, ${k})`; G = { S, rail, w, box: ht - strip };
    g.lineJoin = g.lineCap = 'round'; face([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], mix(30)); face([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], mix(17)); face([[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], mix(10));
    g.strokeStyle = mix(55); g.lineWidth = 1; for (const b of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) line([0, 0, 0], b);
    const sheet = () => { g.globalAlpha = 0.34; face([[0, 0, at[2]], [1, 0, at[2]], [1, 1, at[2]], [0, 1, at[2]]], c); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 1.4; [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]].forEach(([a, b]) => line([...a, at[2]], [...b, at[2]])); g.globalAlpha = 0.6; g.lineWidth = 1; line([at[0], 0, at[2]], [at[0], 1, at[2]]); line([0, at[1], at[2]], [1, at[1], at[2]]); g.globalAlpha = 1; };
    let under = false; const list = o.set ? nodes(o.set) : [], r = S.sz * 0.13;
    for (const [x, y, z, f] of list) { if (!under && z > at[2] + 1e-6) { sheet(); under = true; } const s = P(x, y, z), near = Math.max(0, 1 - Math.hypot((x - at[0]) * 1.2, hasY ? (y - at[1]) * 1.2 : 0, hasZ ? (z - at[2]) * 1.6 : 0)), k = 0.8 + near * 0.75; g.strokeStyle = mix(near > 0.5 ? 70 : 88, '#1c1e21'); g.globalAlpha = 0.5 + near * 0.5; g.lineWidth = Math.max(0.7, S.sz / 100 * (1.5 + near * 1.7)); g.beginPath(); f.forEach((a, i) => g.lineTo(s[0] + (i / 24 - 0.5) * 2.3 * r * k, s[1] - a * r * 0.62 * k)); g.stroke(); g.globalAlpha = 1; }
    if (!under) sheet();
    if (trail.length > 1) { g.strokeStyle = c; g.lineWidth = 2; g.globalAlpha = 0.55; g.beginPath(); trail.forEach(q => { const s = P(q[0], hasY ? q[1] : 0.5, hasZ ? q[2] : 0.5); g.lineTo(s[0], s[1]); }); g.stroke(); g.globalAlpha = 1; }
    const m = P(...at), f0 = P(at[0], at[1], 0), R = Math.max(3.5, S.sz * 0.062); g.setLineDash([2, 3]); g.strokeStyle = '#1c1e21'; g.lineWidth = 1; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(f0[0], f0[1]); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(24,30,34,.28)'; g.beginPath(); g.ellipse(f0[0], f0[1], R * 0.9, R * 0.45, 0, 0, 7); g.fill();
    const ball = g.createRadialGradient(m[0] - R * 0.35, m[1] - R * 0.4, R * 0.1, m[0], m[1], R); ball.addColorStop(0, '#fff'); ball.addColorStop(0.35, mix(62)); ball.addColorStop(1, mix(80, '#000')); g.fillStyle = ball; g.beginPath(); g.arc(m[0], m[1], R, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, R * 0.2); g.stroke();
    if (seen && !o.still) { const s = P(v[0], hasY ? v[1] : 0.5, hasZ ? v[2] : 0.5); g.strokeStyle = '#1c1e21'; g.lineWidth = 1.5; g.beginPath(); g.arc(s[0], s[1], R * 0.8, 0, 7); g.stroke(); }
    g.strokeStyle = mix(75, '#1c1e21'); g.lineWidth = Math.max(1, S.sz / 90); for (const [a, b] of [[[1, 0, 0], [1, 1, 0]], [[1, 1, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[1, 0, 1], [1, 1, 1]], [[1, 1, 1], [0, 1, 1]], [[0, 1, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[1, 1, 0], [1, 1, 1]], [[0, 1, 0], [0, 1, 1]]]) line(a, b);
    if (!o.still) { g.fillStyle = '#1c1e21'; g.font = '700 12px "Avenir Next", system-ui, sans-serif'; g.textAlign = 'center'; for (const [n, a, dx, dy] of [['X', [1, 0, 0], 9, 6], ['Y', [0, 1, 0], -9, 6], ['Z', [0, 0, 1], 0, -5]]) { if (n === 'Y' && !hasY || n === 'Z' && !hasZ) continue; const s = P(...a); g.fillText(n, s[0] + dx, s[1] + dy); } }
    if (rail) { const x = w - 19, t0 = 16, t1 = G.box - 16, y = t1 - at[2] * (t1 - t0); g.lineWidth = 9; g.strokeStyle = mix(22, '#dfe3e3'); g.beginPath(); g.moveTo(x, t0); g.lineTo(x, t1); g.stroke(); g.strokeStyle = c; g.beginPath(); g.moveTo(x, t1); g.lineTo(x, y); g.stroke(); g.fillStyle = c; g.beginPath(); g.roundRect(x - 13, y - 9, 26, 18, 6); g.fill(); g.fillStyle = '#fff'; g.font = '700 11px system-ui'; g.textAlign = 'center'; g.fillText(msg('control-z'), x, y + 4); }
    if (strip) { const y = ht - strip / 2, full = p.map(back); g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i <= 160; ++i) g.lineTo(10 + i / 160 * (w - 20), y - clamp(o.wave(full, i / 80), -1, 1) * strip * 0.4); g.stroke(); } };
  const show = () => { cv.setAttribute('aria-valuetext', ['X', 'Y', 'Z'].slice(0, hasZ ? 3 : hasY ? 2 : 1).map((n, i) => n + ' ' + back(v[i])).join(', ')); paint(); }, put = (n, id) => { v = n; seen = null; trail = []; show(); o.set3(v.map(back), id); };
  if (!o.still) { Object.entries({ role: 'slider', tabindex: 0, 'aria-label': o.label, 'aria-valuemin': lo, 'aria-valuemax': hi, 'aria-valuenow': back(v[0]), 'data-k': o.id }).forEach(([k, z]) => cv.setAttribute(k, z)); let hand = false;
    const press = (ev, tap) => { if (ev.button || !G) return; ev.preventDefault(); ev.stopPropagation(); cv.focus({ preventScroll: true }); if (!tap) cv.setPointerCapture(ev.pointerId); P.dragging = hand = true; const id = 'cube' + performance.now(), r = cv.getBoundingClientRect(), k = r.width / cv.clientWidth, xy = q => [(q.clientX - r.left) / k, (q.clientY - r.top) / k], [x0] = xy(ev), onRail = G.rail && x0 > G.w - G.rail; let last = null;
      const move = q => { const [x, y] = xy(q); if (onRail) put([v[0], v[1], clamp((G.box - 16 - y) / (G.box - 32), 0, 1)], id); else { const n = CB().move(G.S, [v[0], hasY ? v[1] : 0.5, hasZ ? v[2] : 0.5], x, y, last, { y: hasY, z: hasZ }); last = y; put([n[0], hasY ? n[1] : v[1], hasZ ? n[2] : v[2]], id); } }, up = () => { cv.removeEventListener('pointermove', move); P.dragging = hand = false; if (o.done) o.done(); }; move(ev); if (tap) return up(); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up, { once: true }); cv.addEventListener('pointercancel', up, { once: true }); };
    held(cv, ev => press(ev), ev => press(ev, true));
    cv.addEventListener('keydown', ev => { const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 1], ArrowDown: [1, -1], PageUp: [2, 1], PageDown: [2, -1] }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); const n = [...v]; n[d[0]] = clamp(n[d[0]] + d[1] * (ev.shiftKey ? 10 : 1) / (hi - lo), 0, 1); put(n, 'cubekeys' + o.id); });
    e.held = () => hand; }
  /** follow the engine: the point where it reads now, with where it has been */
  e.follow = () => { if (!o.live || (e.held && e.held())) return; const n = o.live(); if (!n) { if (seen) { seen = null; trail = []; paint(); } return; } const q = n.map(to), key = q.map(a => a.toFixed(3)).join(); if (key === painted && seen) return; painted = key; seen = q; trail.push(q); if (trail.length > 26) trail.shift(); paint(); };
  const ro = new ResizeObserver(() => paint()); ro.observe(cv);
  if (o.live) cubes.add(e);
  show();
  return e;
}
/** called each frame by a page that has cubes: those on it follow the engine */
const follow = () => { for (const e of cubes) { if (e.isConnected) { e.was = true; e.follow(); } else if (e.was) cubes.delete(e); } };
/** the control for a setting. o as for knob(), with k its key; o.shape, o.size, o.hue and o.icon say otherwise */
const control = o => tag(make(o), o.k, o.label), make = o => { const l = look(o); if (typeof o.size === 'string' && o.size.length > 1) l.size = o.size === 'big' ? 'L' : 'S'; if (LINES) return info(o, l, LINES[1] ? LINES[1] === 'up' : l.shape === 'fader'); return l.shape === 'fader' ? stand(o, l) : l.shape === 'slider' ? lie(o, l) : round(o, l); };
/** what a control is for, so a set can be divided. A list or a switch is told by its page: tag(element, key, label) */
const tag = (e, k, label) => { if (e) e.pcFor = { k: String(k ?? ''), hue: Object.keys(HUES).find(q => HUES[q] === look({ k, label }).hue) }; return e; };
const FEW = 6;
const jobs = () => ({
  level: msg('control-level'), tone: msg('control-tone'), pitch: msg('control-pitch'), time: msg('control-time'), space: msg('control-space'),
  grit: msg('control-dirt'), move: msg('control-modulation'), voice: msg('control-voice'), plain: msg('control-options')
});
/** a set of controls under a title. More than six are divided into labelled modules: by map (key: module) where it says, else
 *  by what each is for. A module of one goes in with the others of one */
function modules(title, kids, map = {}) {
  kids = kids.filter(Boolean); if (!kids.length) return null;
  const set = (t, l) => h('section', { class: 'pc-mod' }, t && h('h4', null, t), h('div', { class: 'kn' }, l)); if (kids.length <= FEW) return set(title, kids);
  const JOBS = jobs(), options = JOBS.plain;
  let by = new Map(); for (const e of kids) { const f = e.pcFor || {}, n = map[f.k] || JOBS[f.hue] || options; by.set(n, (by.get(n) || []).concat(e)); }
  const lone = [...by].filter(([, l]) => l.length < 2); if (lone.length > 1) { lone.forEach(([n]) => by.delete(n)); const n = by.has(options) ? options : msg('control-more'); by.set(n, (by.get(n) || []).concat(lone.flatMap(q => q[1]))); }
  if (by.size < 2) return set(title, kids);
  return h('section', { class: 'pc-mods', role: 'group', 'aria-label': title || null }, title && h('h3', null, title), h('div', null, [...by].map(([n, l]) => set(n, l))));
}
// One live slot, on the Sound tab, the Map and the instrument's face.
function instrument(g, t) {
  return root.S88Hosts.main(root.S88.song, t).map(p => control({
    id: 'instrument.' + t + '.' + p.slot, song: 'tracks.' + t + '.host:' + p.key,
    k: p.key, label: p.name, color: g.color(t), shape: 'dial', size: 'S',
    value: p.value, def: p.def, step: p.step, min: 0, max: 100,
    format: v => root.S88Units.percent(v),
    set: (value, id) => g.act('track.knob', { t, key: p.key, value }, id),
    done: g.paint
  }));
}
root.S88Controls = { instrument, modules, tag, control, bar, info: (o, up) => info(o, look(o), up), pad, cube, follow, look, HUES, ICONS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
