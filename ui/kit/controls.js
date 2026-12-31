// CONTROLS WITH A LOOK OF THEIR OWN (docs/DAW.md, "Controls"). control(o) takes what the plain knob takes (ui/kit/plain.js) and picks,
// from the setting's key and name, what it should be: its colour says what it does to the sound, its size how much it matters,
// its face carries its picture and its value, and its shape fits its job. Loudness and time stand up as faders, left and right
// lies down, a place in a cube is a pad, partials are bars, and the rest turns. Defines window.S88Controls.
(function (root) {
'use strict';
const msg = root.S88L10n ? root.S88L10n.t : id => id[8].toUpperCase() + id.slice(9); // (a page with no catalog of words has the English ones, which are in the ids)
const P = root.S88Plain, { h, valued } = P, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), NS = 'http://www.w3.org/2000/svg';

/** what a setting does to the sound, as a colour */
const HUES = { level: '#22875a', tone: '#b8420f', pitch: '#3a63cc', time: '#7d4cc2', space: '#0f8193', grit: '#c02a45', move: '#a26c00', voice: '#bd3783', plain: '#59626a' };
const ICONS = {
  // (the marks of an LFO's handles, on their sliders too: ui/kit/lfo-shape.js)
  triangle: 'M12 6l7 12H5z', triangleDown: 'M5 6h14l-7 12z', diamond: 'M12 4l8 8-8 8-8-8z',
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
  [/sub\b|octave/, 'note', 'level', 'M', 'cap'], [/\bx\b|^originx/, 'x', 'move', 'S', 'dial'], [/\by\b|^originy/, 'y', 'move', 'S', 'dial'], [/\bz\b|^originz/, 'z', 'move', 'S', 'dial'], [/human|loose|shuffle|groove|swing/, 'wave', 'time', 'M', 'dial'], [/pw|pulse|shape|fold|curve|morph/, 'shape', 'tone', 'M', 'dial'], // (short names, as the effects written in SPL have them. A number after one is its channel or band)
  [/^(freq|frequency|corner|focus|low|lows|bass|mid|top|dull|smooth|warp|poles|centre|center|midcut|midtop|sidecut|sidetop)\d?\b/, 'edge', 'tone', 'M', 'dial'], [/^thresh\d?\b/, 'roof', 'level', 'M', 'dial'], [/^(range|gain|boost|gate|below|sense|side|duck)\d?\b/, 'level', 'level', 'M', 'dial'],
  [/^(attack|release|follow|ahead|look|fade|every|stop|slice|ease|second|sync)\d?\b/, 'clock', 'time', 'M', 'dial'], [/^(bias|hiss|fuzz|symmetry|dropouts|chaos|stiff)\b/, 'grit', 'grit', 'M', 'dial'], [/^(lean|sway|turn|chance|stab|position|move|pattern)\b/, 'wave', 'move', 'M', 'dial'], [/^(diffuse|mono)\b/, 'wide', 'space', 'M', 'dial'], [/^(tracking|scale|keytop|base)\b/, 'note', 'pitch', 'M', 'dial'],
  [/.*/, 'dial', 'plain', 'S', 'dial'] ];
const look = o => { const t = (String(o.k ?? '').replace(/^\d+$/, '') + ' ' + o.label).trim().toLowerCase(), l = LOOKS.find(q => q[0].test(t)); return { icon: o.icon || l[1], hue: HUES[o.hue || l[2]], size: o.size || l[3], shape: o.shape || l[4] }; };
const glyph = (n, size, x, y, c, w = 2.1) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${ICONS[n] || ICONS.dial}" fill="none" stroke="${c}" stroke-width="${n === 'dots' ? 4 : w}" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const short = t => String(t).replace(/ percent$/, '%').replace(/^-/, '\u2212').replace(/^(Left|Right) (\d+).*/, (_, s, n) => s[0] + ' ' + n), read = o => o.format || (v => Math.round(v));

/** a setting as the one bar (ui/kit/plain.js), in the colour and with the picture of what it does to the sound. What is compared side by
 *  side stands: a sound's times, an EQ's bands. o.shape 'fader' or 'slider', or o.up, says otherwise */
const range = (o, l) => P.range({ ...o, up: o.up ?? l.shape === 'fader', color: l.hue, format: v => short(read(o)(v)),
  icon: l.icon !== 'dial' && h('span', { html: `<svg width="16" height="16">${glyph(l.icon, 16, 0, 0, l.hue, 2.2)}</svg>` }) });
/** one of many the same: partials, steps. n of all: its place in the row, which gives its shade */
const bar = (o, n, all) => { const e = P.range({ ...o, up: true, color: `color-mix(in srgb, ${HUES.tone} ${100 - n / Math.max(1, all - 1) * 100}%, ${HUES.time})` }); e.classList.add('many'); return e; };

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
/** @type {Record<string, string>} */
const WAVE_FAMILIES = {
  analog: 'wave-family-analog', organ: 'wave-family-organ', piano: 'wave-family-piano', vowels: 'wave-family-vowels',
  digital: 'wave-family-digital', fm: 'wave-family-fm', harmonics: 'wave-family-harmonics', noise: 'wave-family-noise',
  guitar: 'wave-family-guitar', bass: 'wave-family-bass', winds: 'wave-family-winds', brass: 'wave-family-brass',
  strings: 'wave-family-strings', bells: 'wave-family-bells', recordings: 'wave-family-recordings', lfo: 'wave-family-lfo',
  song: 'wave-family-song',
};
const cubes = new Set(), CB = () => root.S88Cube, lit = new Map();
/** @type {((name: string, cat?: string) => string) | null} */
let waveGroupHost = null;
/** @param {((name: string, cat?: string) => string) | null} fn */
function setWaveGroup(fn) { waveGroupHost = fn || null; }
/** @param {string} name @param {string} [cat] */
const groupOfWave = (name, cat) => {
  const fn = waveGroupHost || root.S88Plain?._waveGroup;
  return typeof fn === 'function' ? fn(name, cat) : (cat || '');
};
// Use the bank index for op.table, the name for the row copied into the song.
function cubeChoices(k, name, nice, act, change = true) {
  const all = P.tableSets?.() || [], now = all.find(s => s.name === name);
  if (!now) return [];
  const choices = (label, axis) => {
    const groups = new Map();
    all.forEach((s, i) => {
      if (axis && (s.dims?.[1] > 1 || s.dims?.[2] > 1)) return;
      const group = groupOfWave(s.name, s.cat);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(h('option', { value: String(i), selected: !axis && s.name === name }, nice(s.name)));
    });
    return h('label', { class: 'fld' }, h('select', { class: 'pl-pick', 'aria-label': label,
      'data-k': 'wave-' + k + '-' + (axis || 'set'), onchange: e => {
        const value = +e.target.value;
        if (!axis) return act('op.table', { k, value });
        e.target.selectedIndex = 0;
        act('cube.addRow', { k, axis, row: all[value].name });
      } }, axis && h('option', { selected: true, disabled: true }, msg('wave-free')),
      [...groups].map(([g, options]) => { const fk = WAVE_FAMILIES[g.toLowerCase()]; return h('optgroup', { label: fk ? msg(fk) : g }, options); })),
    h('b', null, label));
  };
  const out = change ? [choices(msg('lfo-shape-cube'))] : [];
  for (const axis of ['Y', 'Z']) if (!(now.dims?.[axis === 'Y' ? 1 : 2] > 1))
    out.push(choices(msg('wave-add-row', { axis }), axis));
  return out;
}
/** the waves of a set that are drawn, five to an axis at most: [[x, y, z, points]], 0 to 1 */
function nodes(set) { const old = lit.get(set.name); if (old && old.of === set.frames) return old.list; const d = set.dims || [set.frames.length, 1, 1], pick = n => n < 2 ? [0.5] : Array.from({ length: Math.min(5, n) }, (_, i, m = Math.min(5, n)) => i / (m - 1)), list = [];
  for (const z of pick(d[2] || 1)) for (const y of pick(d[1] || 1)) for (const x of pick(d[0])) { const i = Math.round(x * (d[0] - 1)), j = (d[1] || 1) > 1 ? Math.round(y * (d[1] - 1)) : 0, k = (d[2] || 1) > 1 ? Math.round(z * (d[2] - 1)) : 0, f = set.frames[Math.min(set.frames.length - 1, i + d[0] * (j + (d[1] || 1) * k))] || [0]; list.push([x, y, z, Array.from({ length: 25 }, (_, q) => f[Math.floor(q / 25 * f.length)] || 0)]); }
  lit.set(set.name, { of: set.frames, list }); return list; }
/** o: {id, label, color, set (a wave set, or none), point: [x, y, z], lo, hi, wave(point, phase), live() -> [x, y, z] or null, far() -> how far each way is taken: [[lo, hi] or null, ...], set3([x, y, z], dragId), done, still} */
function cube(o) {
  const lo = o.lo ?? 0, hi = o.hi ?? 127, to = v => (v - lo) / (hi - lo), back = v => Math.round(lo + v * (hi - lo)), dims = o.set ? o.set.dims || [8, 1, 1] : [2, 2, 2], hasY = (dims[1] || 1) > 1, hasZ = (dims[2] || 1) > 1, c = o.color || HUES.move;
  let v = o.point.map(to), seen = null, trail = [], G = null, painted = '';
  const cv = h('canvas'), e = h('div', { class: 'pc-cube' + (o.still ? ' still' : ''), title: o.still || !root.S88L10n ? null : msg(hasY ? 'control-cube-hint' : 'wave-row-hint') }, cv);
  const paint = () => { const w = cv.clientWidth, ht = cv.clientHeight; if (!w || !ht) return; const d = w < 200 ? 2.5 : 3, W = Math.round(w * d), H = Math.round(ht * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, ht);
    const strip = o.wave && !o.still ? Math.min(52, ht * 0.2) : 0, rail = hasZ && !o.still ? 34 : 0, S = CB().shape(w - rail, ht - strip, { pad: o.still ? 14 : 22, padY: o.still ? 12 : 40, mid: 0.5 }), P = S.at, p = seen || v, at = [p[0], hasY ? p[1] : 0.5, hasZ ? p[2] : 0.5], face = (q, fill) => { g.beginPath(); q.forEach((a, i) => { const z = P(...a); g[i ? 'lineTo' : 'moveTo'](z[0], z[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); }, line = (a, b) => { const s = P(...a), t = P(...b); g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(t[0], t[1]); g.stroke(); }, mix = (n, k = '#fff') => `color-mix(in srgb, ${c} ${n}%, ${k})`; G = { S, rail, w, box: ht - strip };
    g.lineJoin = g.lineCap = 'round'; face([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], mix(30)); face([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], mix(17)); face([[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], mix(10));
    g.strokeStyle = mix(55); g.lineWidth = 1; for (const b of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) line([0, 0, 0], b);
    const sheet = () => {
      if (!hasY) {
        g.strokeStyle = c; g.lineWidth = 2;
        line([0, 0.5, at[2]], [1, 0.5, at[2]]);
        return;
      }
      g.globalAlpha = 0.34; face([[0, 0, at[2]], [1, 0, at[2]], [1, 1, at[2]], [0, 1, at[2]]], c); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 1.4; [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]].forEach(([a, b]) => line([...a, at[2]], [...b, at[2]])); g.globalAlpha = 0.6; g.lineWidth = 1; line([at[0], 0, at[2]], [at[0], 1, at[2]]); line([0, at[1], at[2]], [1, at[1], at[2]]); g.globalAlpha = 1; };
    let under = false; const list = o.set ? nodes(o.set) : [], r = S.sz * 0.13;
    for (const [x, y, z, f] of list) { if (!under && z > at[2] + 1e-6) { sheet(); under = true; } const s = P(x, y, z), near = Math.max(0, 1 - Math.hypot((x - at[0]) * 1.2, hasY ? (y - at[1]) * 1.2 : 0, hasZ ? (z - at[2]) * 1.6 : 0)), k = 0.8 + near * 0.75; g.strokeStyle = mix(near > 0.5 ? 70 : 88, '#1c1e21'); g.globalAlpha = 0.5 + near * 0.5; g.lineWidth = Math.max(0.7, S.sz / 100 * (1.5 + near * 1.7)); g.beginPath(); f.forEach((a, i) => g.lineTo(s[0] + (i / 24 - 0.5) * 2.3 * r * k, s[1] - a * r * 0.62 * k)); g.stroke(); g.globalAlpha = 1; }
    if (!under) sheet();
    if (trail.length > 1) { g.strokeStyle = c; g.lineWidth = 2; g.globalAlpha = 0.55; g.beginPath(); trail.forEach(q => { const s = P(q[0], hasY ? q[1] : 0.5, hasZ ? q[2] : 0.5); g.lineTo(s[0], s[1]); }); g.stroke(); g.globalAlpha = 1; }
    // (how far what moves it can take it, a line each way, through where the hand put it)
    const home = [v[0], hasY ? v[1] : 0.5, hasZ ? v[2] : 0.5], far = !o.still && o.far?.();
    (far || []).forEach((q, i) => { if (!q || i === 1 && !hasY || i === 2 && !hasZ) return; g.strokeStyle = '#0b7fc4'; g.lineWidth = 3; line(...q.map(x => home.map((a, k) => (k === i ? clamp(to(x), 0, 1) : a)))); });
    const m = P(...at), f0 = P(at[0], at[1], 0), R = Math.max(3.5, S.sz * 0.062); g.setLineDash([2, 3]); g.strokeStyle = '#1c1e21'; g.lineWidth = 1; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(f0[0], f0[1]); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(24,30,34,.28)'; g.beginPath(); g.ellipse(f0[0], f0[1], R * 0.9, R * 0.45, 0, 0, 7); g.fill();
    const ball = g.createRadialGradient(m[0] - R * 0.35, m[1] - R * 0.4, R * 0.1, m[0], m[1], R); ball.addColorStop(0, '#fff'); ball.addColorStop(0.35, mix(62)); ball.addColorStop(1, mix(80, '#000')); g.fillStyle = ball; g.beginPath(); g.arc(m[0], m[1], R, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, R * 0.2); g.stroke();
    if (seen && !o.still) { const s = P(v[0], hasY ? v[1] : 0.5, hasZ ? v[2] : 0.5); g.strokeStyle = '#1c1e21'; g.lineWidth = 1.5; g.beginPath(); g.arc(s[0], s[1], R * 0.8, 0, 7); g.stroke(); }
    g.strokeStyle = mix(75, '#1c1e21'); g.lineWidth = Math.max(1, S.sz / 90); for (const [a, b] of [[[1, 0, 0], [1, 1, 0]], [[1, 1, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[1, 0, 1], [1, 1, 1]], [[1, 1, 1], [0, 1, 1]], [[0, 1, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[1, 1, 0], [1, 1, 1]], [[0, 1, 0], [0, 1, 1]]]) line(a, b);
    if (!o.still) { g.fillStyle = '#1c1e21'; g.font = '700 12px "Avenir Next", system-ui, sans-serif'; g.textAlign = 'center'; for (const [n, a, dx, dy] of [['X', [1, 0, 0], 9, 6], ['Y', [0, 1, 0], -9, 6], ['Z', [0, 0, 1], 0, -5]]) { if (n === 'Y' && !hasY || n === 'Z' && !hasZ) continue; const s = P(...a); g.fillText(n, s[0] + dx, s[1] + dy); } }
    if (rail) { const x = w - 19, t0 = 16, t1 = G.box - 16, y = t1 - at[2] * (t1 - t0); g.lineWidth = 9; g.strokeStyle = mix(22, '#dfe3e3'); g.beginPath(); g.moveTo(x, t0); g.lineTo(x, t1); g.stroke(); g.strokeStyle = c; g.beginPath(); g.moveTo(x, t1); g.lineTo(x, y); g.stroke(); g.fillStyle = c; g.beginPath(); g.roundRect(x - 13, y - 9, 26, 18, 6); g.fill(); g.fillStyle = '#fff'; g.font = '700 11px system-ui'; g.textAlign = 'center'; g.fillText(msg('control-z'), x, y + 4); }
    if (strip) { const y = ht - strip / 2, full = p.map(back); g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i <= 160; ++i) g.lineTo(10 + i / 160 * (w - 20), y - clamp(o.wave(full, i / 80), -1, 1) * strip * 0.4); g.stroke(); } };
  const show = () => { cv.setAttribute('aria-valuenow', back(v[0])); cv.setAttribute('aria-valuetext', ['X', 'Y', 'Z'].flatMap((n, i) => dims[i] > 1 ? [n + ' ' + back(v[i])] : []).join(', ')); paint(); }, put = (n, id) => { v = n; seen = null; trail = []; show(); o.set3(v.map(back), id); };
  if (!o.still) { Object.entries({ role: 'slider', tabindex: 0, 'aria-label': o.label, 'aria-valuemin': lo, 'aria-valuemax': hi, 'aria-valuenow': back(v[0]), 'data-k': o.id }).forEach(([k, z]) => cv.setAttribute(k, z)); let hand = false;
    const press = (ev, tap) => { if (ev.button || !G) return; ev.preventDefault(); ev.stopPropagation(); cv.focus({ preventScroll: true }); if (!tap) cv.setPointerCapture(ev.pointerId); P.dragging = hand = true; const id = 'cube' + performance.now(), r = cv.getBoundingClientRect(), k = r.width / cv.clientWidth, xy = q => [(q.clientX - r.left) / k, (q.clientY - r.top) / k], [x0] = xy(ev), onRail = G.rail && x0 > G.w - G.rail; let last = null;
      const move = q => { const [x, y] = xy(q); if (onRail) put([v[0], v[1], clamp((G.box - 16 - y) / (G.box - 32), 0, 1)], id); else { const n = CB().move(G.S, [v[0], hasY ? v[1] : 0.5, hasZ ? v[2] : 0.5], x, y, last, { y: hasY, z: hasZ }); last = y; put([n[0], hasY ? n[1] : v[1], hasZ ? n[2] : v[2]], id); } }, up = () => { cv.removeEventListener('pointermove', move); P.dragging = hand = false; if (o.done) o.done(); }; move(ev); if (tap) return up(); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up, { once: true }); cv.addEventListener('pointercancel', up, { once: true }); };
    held(cv, ev => press(ev), ev => press(ev, true));
    cv.addEventListener('keydown', ev => { const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 1], ArrowDown: [1, -1], PageUp: [2, 1], PageDown: [2, -1] }[ev.key]; if (!d || dims[d[0]] <= 1) return; ev.preventDefault(); ev.stopPropagation(); const n = [...v]; n[d[0]] = clamp(n[d[0]] + d[1] * (ev.shiftKey ? 10 : 1) / (hi - lo), 0, 1); put(n, 'cubekeys' + o.id); });
    e.held = () => hand; }
  /** its point put at N by something else than this hand */
  e.to = n => { const q = n.map(to); if (e.held && e.held() || q.every((x, i) => Math.abs(x - v[i]) < 1e-6)) return; v = q; show(); };
  /** follow the engine: the point where it reads now, with where it has been */
  e.follow = () => { if (!o.live || (e.held && e.held())) return; const n = o.live(); if (!n) { if (seen) { seen = null; trail = []; paint(); } return; } const q = n.map(to), key = q.map(a => a.toFixed(3)).join(); if (key === painted && seen) return; painted = key; seen = q; trail.push(q); if (trail.length > 26) trail.shift(); paint(); };
  let stood = false; const ro = new ResizeObserver(() => { if (cv.isConnected) { stood = true; paint(); } else if (stood) ro.disconnect(); }); ro.observe(cv); // (one that has gone is let go)
  if (o.live) { e.made = performance.now(); cubes.add(e); }
  show();
  return e;
}
/** ms: one that is not on the page by then never will be. (A page made again between two frames had cubes that no frame saw, and each
 *  held the whole card that it was in) */
const SOON = 10000;
/** called each frame by a page that has cubes: those on it follow the engine */
const follow = () => { for (const e of cubes) { if (e.isConnected) { e.was = true; e.follow(); } else if (e.was || performance.now() - e.made > SOON) cubes.delete(e); } };
/** the control for a setting. o as for knob(), with k its key; o.shape, o.size, o.hue and o.icon say otherwise */
const control = o => {
  const l=look(o), i=o.part ?? settingPart(o.k);
  if(i<0) return tag(range(o,l),o.k,o.label);
  const el=range(o,{...l,hue:P.part(i).color});
  P.tint(el,i);
  return tag(el,o.k,o.label);
};
/** what a control is for, so a set can be divided. A list or a switch is told by its page: tag(element, key, label) */
const tag = (e, k, label) => { if (e) e.pcFor = { k: String(k ?? ''), hue: Object.keys(HUES).find(q => HUES[q] === look({ k, label }).hue) }; return e; };
/** SETTINGS THAT MAKE ONE SHAPE BECOME IT, one line high: attack, decay, hold and release an envelope; an EQ's bands its curve. list: controls
 *  in their order; the shape stands where the first of them did. opened: which are laid out; flip(id) */
const ENV = { a: 0.28, d: 0.27, r: 0.3 };
const envelope = (parts, o) => {
  const has = k => !!parts[k], w = { a: has('a') ? ENV.a : 0, d: has('d') ? ENV.d : 0, r: has('r') ? ENV.r : 0 }, rest = 1 - w.a - w.d - w.r;
  const bend = f => { const xa = w.a * (f.a ?? 0), xd = xa + w.d * (f.d ?? 0), top = has('s') ? f.s : has('d') ? 0.35 : 1, xs = xd + rest, xr = xs + w.r * (f.r ?? 0); return { a: [xa, 1], d: [xd, top], s: [xs, top], r: [xr, 0] }; };
  return P.strip({ ...o, parts, path: f => { const b = bend(f); return [[0, 0], b.a, b.d, b.s, b.r]; }, handles: [
    has('a') && { label: parts.a.getAttribute('aria-label'), at: f => bend(f).a, x: ['a', w.a] },
    has('d') && { label: parts.d.getAttribute('aria-label'), at: f => bend(f).d, x: ['d', w.d], y: has('s') ? 's' : null },
    has('r') && { label: parts.r.getAttribute('aria-label'), at: f => bend(f).r, x: ['r', w.r] }].filter(Boolean) });
};
const EQS = ['low', 'lowF', 'high', 'highF', 'mid', 'midF', 'midQ', 'cut', 'mid2', 'mid2F', 'mid2Q', 'top'];
// The four gain handles run from low to high. The two cut filters
// follow them, even when a compact bus omits some of the controls.
const bands=['low','mid','mid2','high','cut','top'];
/** @param {string} k */
const settingPart=k=>/^eq/.test(k)?bands.indexOf(k.slice(2).replace(/[FQ]$/,'')):
  /^(cut|res|fshape|fenv)2?$/.test(k)?Number(k.endsWith('2')):-1;
/** @param {Record<string,number|undefined>} settings @param {string} key */
const soloBand=(settings,key)=>({...settings,low:64,mid:64,mid2:64,high:64,cut:0,top:0,[key]:settings[key]});
/** @param {Record<string,number|undefined>} settings @param {number} w @param {number} height */
function eqPicture(settings,w,height) {
  const M=P.equalizer;
  if(!M) throw Error('Missing equalizer plot');
  /** @param {Record<string,number|undefined>} e @param {string} stroke @param {number} width */
  const draw=(e,stroke,width,dash='none')=>{
    const gain=M.eqCurve(e);
    const d=Array.from({length:81},(_,i)=>(i?'L':'M')+(i*w/80).toFixed(1)+' '+
      (height/2-clamp(gain(20*1000**(i/80)),-18,18)/18*(height/2-3)).toFixed(1)).join('');
    return '<path fill="'+stroke+'" opacity=".06" d="'+d+'L'+w+' '+height/2+'H0Z"/>'+
      '<path stroke="'+stroke+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'" fill="none" d="'+d+'"/>';
  };
  return bands.map((key,i)=>{
    const {color,dash}=P.part(i);
    return draw(soloBand(settings,key),color,1.25,dash);
  }).join('')+draw(settings,'var(--fx-sum)',2.5);
}
const equal = (parts, o) => {
  const M = P.equalizer;
  if (!M) throw Error('Missing equalizer plot');
  const x = (/** @type {number} */ hz) => clamp(Math.log(hz / 20) / Math.log(1000), 0, 1), y = (/** @type {number} */ d) => clamp(0.5 + d / 40, 0.02, 0.98), eq = (/** @type {Record<string,number>} */ f) => ({ on: 1, ...Object.fromEntries(EQS.flatMap(k=>{const v=f['eq'+k];return v==null?[]:[[k,v*127]];})) });
  /** @param {string} gain @param {string} freq @param {string} hz */
  const at = (gain, freq, hz) => f => [x(M[hz](f['eq' + freq] * 127)), y(M.eqDb(f['eq' + gain] * 127))];
  /** @param {Record<string,number|undefined>} settings */
  const points=settings=>{
    const g=M.eqCurve(settings);
    return Array.from({length:61},(_,i)=>[i/60,y(g(20*1000**(i/60)))]);
  };
  const traces=bands.flatMap((key,i)=>parts['eq'+key]?[{...P.part(i),points:(/** @type {Record<string,number>} */ f)=>points(soloBand(eq(f),key))}]:[]);
  for(const [k,el] of Object.entries(parts)) {
    const i=settingPart(k);
    if(i>=0) P.tint(el,i);
  }
  return P.strip({ ...o, parts, traces, color:'var(--fx-sum)', fill:0.5,
    lines:[[x(100),'100'],[x(1000),'1k'],[x(10000),'10k']],path:(/** @type {Record<string,number>} */ f)=>points(eq(f)),
    handles:[['low','lowF','eqLowHz'],['mid','midF','eqMidHz'],['mid2','mid2F','eqMidHz'],['high','highF','eqHighHz']]
      .flatMap(([g,f,hz],i)=>parts['eq'+g]&&parts['eq'+f]?[{label:parts['eq'+g].getAttribute('aria-label'),
        number:i+1,color:P.part(i).color,at:at(g,f,hz),x:['eq'+f,1],y:'eq'+g}]:[]) });
};
/** what a filter lets through, low notes to the left, and the point where it stops. parts: its cutoff, and its edge where its type has one.
 *  kind(): its type and SHAPE, as the song has them now */
const FILTER = { cut: ['cut', 'res', 'fshape', 'filter'], cut2: ['cut2', 'res2', 'fshape2', 'filter2'] };
const HZ = [[100, '100'], [1000, '1k'], [10000, '10k']].map(([hz, name]) => [Math.log(Number(hz) / 20) / Math.log(1000), name]);
const response = (parts, o, kind) => {
  const [cut, res, bend] = o.keys, M = P.filterPlot;
  if (!M) throw Error('Missing filter plot');
  const curve = f => {
    const [type, shape] = kind();
    return M.curve(type, (f[cut] ?? 0.5) * 127, (f[res] ?? 0) * 127, f[bend] == null ? shape : f[bend]*127);
  };
  const turns = parts[cut] && kind()[0] > 0 && M.uses(kind()[0], 'cutoff');
  const index=o.part??Number(cut==='cut2'), color=P.part(index).color;
  if(color) for(const field of Object.values(parts)) P.tint(field,index);
  return P.strip({ ...o, color:color||o.color, parts, lines: o.lines ? HZ : null, path: f => { const c = curve(f); return Array.from({ length: 121 }, (_, i) => [i / 120, c(i / 120)]); },
    handles: turns ? [{ color,number:index+1,label: parts[cut].getAttribute('aria-label'), at: f => [f[cut], clamp(curve(f)(f[cut]), 0.04, 0.96)], x: [cut, 1], y: parts[res] ? res : null }] : [] });
};
/** one turn of a wave that moves a setting. parts: rate (none when it keeps the song's time) and depth; art(place) from -1 to 1 */
const waved = (parts, o, art) => P.strip({ ...o, parts, fill: 0.5, path: f => Array.from({ length: 81 }, (_, i) => [i / 80, 0.5 + clamp(art(i / 80 * 2 % 1), -1, 1) * 0.46 * f.depth]),
  handles: [{ label: parts.depth.getAttribute('aria-label'), at: f => [parts.rate ? f.rate : 0.5, 0.5 + 0.46 * f.depth], x: parts.rate ? ['rate', 1] : null, y: 'depth' }] });
function gather(list, id, opened, flip) {
  const key = e => e.matches?.('.rg') && e.pcFor?.k || '', whose = e => String(e.dataset.k || '').replace(/\.?\w+$/, ''), out = [], used = new Set();
  for (const e of list) {
    if (used.has(e)) continue;
    const k = key(e), set = FILTER[k], edge = set && list.find(q => !used.has(q) && key(q) === set[1] && whose(q) === whose(e)), Box = root.S88FilterBox;
    const from = set && whose(e).split('.'), held = () => P.setting?.(from) || {};
    const editable = set && Box?.ready && /\.patch$|\.kit\.\d+$/.test(whose(e));
    if ((edge || editable) && P.filterPlot) {
      const parts = { [set[0]]: e, ...(edge && { [set[1]]: edge }) }, at = 'shape:' + id + ':' + whose(e) + k, open = opened.has(at);
      const kind = () => { const h = held(), t = P.filterPlot?.types.indexOf(h[set[3]]) ?? -1; return [t >= 0 ? t : h[set[3]] | 0, h[set[2]] ?? 64]; };
      for (const q of Object.values(parts)) { used.add(q); q.stand(false); }
      const shape = response(parts, { label: msg('control-filter'), color: HUES.tone, open, flip: () => flip(at), keys: set }, kind), bends = list.find(q => key(q) === set[2] && whose(q) === whose(e));
      if (bends) { shape.parts={...parts,[set[2]]:bends}; const was = bends.shown; bends.shown = live => { was?.(live); if (!live) shape.redraw(); }; }
      if (Box?.ready) root.S88ShapeBox.headed(shape, Box.kind(from.map(n => /^\d+$/.test(n) ? +n : n), set[3]));
      // (its name and type have the first line, and the curve the second)
      shape.units = 2; shape.rise(2);
      out.push(shape); if (open) out.push(...Object.values(parts)); continue;
    }
    const env = /^[adsr]$/.test(k), eq = /^eq\w/.test(k); if (!env && !eq) { out.push(e); continue; }
    const mine = list.filter(q => !used.has(q) && whose(q) === whose(e) && (env ? /^[adsr]$/ : /^eq\w/).test(key(q))), parts = Object.fromEntries(mine.map(q => [key(q), q]));
    const Env = root.S88EnvelopeBox, place = env && Env?.ready ? Env.at(whose(e)) : null;
    // (one that is made of points: they are its settings. Of one that is not, its four are kept in it, and laid out under it)
    if (place) {
      const at = 'shape:' + id + ':' + whose(e), open = opened.has(at), points = Env.drawn(place); mine.forEach(q => { used.add(q); q.stand(false); });
      out.push(points ? Env.strip(place) : Env.strip(place, { parts, read: e.reads, open, flip: () => flip(at) })); if (open && !points) out.push(...mine); continue;
    }
    if (env ? !(parts.a && parts.r) : !(P.equalizer && parts.eqlow && parts.eqlowF)) { out.push(e); continue; }
    mine.forEach(q => { used.add(q); q.stand(false); }); const at = 'shape:' + id + ':' + whose(e), open = opened.has(at), o = { label: msg(env ? 'control-envelope' : 'control-eq-curve'), color: env ? HUES.time : HUES.tone, open, flip: () => flip(at) };
    const shape = env ? envelope(parts, o) : equal(parts, o); shape.wide = !env; out.push(shape); if (open) out.push(...mine);
  }
  return out;
}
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
  return (P.mainControls?.(t) || []).map(p => control({
    id: 'instrument.' + t + '.' + p.slot, song: 'tracks.' + t + '.host:' + p.key,
    k: p.key, label: p.name, color: g.color(t), shape: 'dial', size: 'S',
    value: p.value, def: p.def, step: p.step, min: 0, max: 100,
    format: v => root.S88Units.percent(v),
    set: (value, id) => g.act('track.knob', { t, key: p.key, value }, id),
    done: g.paint
  }));
}
root.S88Controls = { eqPicture, cubeChoices, setWaveGroup, instrument, modules, gather, response, waved, tag, control, bar, pad, cube, follow, look, HUES, ICONS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
