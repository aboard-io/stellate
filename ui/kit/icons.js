// The Studio's icons for named things: effects (fx:ECHO), sounds, video parts, pages. They are the drawn icon library
// (tools/icons/svg, made into iconsvg.js beside this), so one thing has one picture everywhere.
//   S88Icons.svg('fx:ECHO', 16)      the SVG's text, in currentColor
//   S88Icons.effect('PING-PONG')     {icon, family, colour, word}: what an effect is, for a badge or a list
(function (root) {
'use strict';
// (a room asks for this file again by its own list. The drawings that are here stay)
if (root.document && root.S88Icons) return;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** @type {Promise<void> | null} */ let wait = null;
/** @type {Record<string, { a?: string, c?: string[], p: any[][] }> | null} */ let ICONS = null;
/** @type {Record<string, { a?: string, c?: string[], p: any[][] }>} */ const OWN = {}; // (the Studio's own, in the same form: ui/kit/video-icons.js)
const at = name => (ICONS && ICONS[name]) || OWN[name];
/** @type {any} */ let SET = null; // (the module itself)
function take(box) { ICONS = (box && box.icons) || ICONS; SET = box || SET; }
/** the drawings, fetched once; a page that draws before they come is told by 'kit-icons' */
function ready() {
  if (ICONS) return Promise.resolve();
  return wait || (wait = fetch('kit/iconsvg.js').then(r => (r.ok ? r.text() : '')).then(t => {
    const box = /** @type {any} */ ({});
    if (t) new Function('window', t)(box);
    take(box.S88IconSvgs);
    if (root.document && ICONS) root.document.dispatchEvent(new CustomEvent('kit-icons'));
  }).catch(() => { wait = null; }));
}

// What an effect does, by family: the word a person knows it by, its colour (room.css --fx-*), and the picture it has.
const FAMILIES = {
  delay:   { word: 'Echo',       colour: 'var(--fx-delay)',  picture: 'taps' },
  space:   { word: 'Room',       colour: 'var(--fx-space)',  picture: 'decay' },
  mod:     { word: 'Modulation',   colour: 'var(--fx-mod)',    picture: 'cycle' },
  dyn:     { word: 'Dynamics',   colour: 'var(--fx-dyn)',    picture: 'transfer' },
  filter:  { word: 'Filter',     colour: 'var(--fx-filter)', picture: 'response' },
  drive:   { word: 'Distortion', colour: 'var(--fx-drive)',  picture: 'transfer' },
  pitch:   { word: 'Pitch',      colour: 'var(--magenta)',   picture: 'pitch' },
  out:     { word: 'Hardware',   colour: 'var(--fx-util)',   picture: 'response' },
  width:   { word: 'Width',      colour: 'var(--fx-util)',   picture: 'field' },
};
const MEMBERS = {
  delay: 'ECHO|PING-PONG|TAPE ECHO|FIR ECHO|PING-PONG II|MAIL ECHO|BBD|CLOUD|POST OFFICE|WEATHER|AQUARIUM|ADVANCE NOTICE',
  space: 'HALL|PLATE|ROOM|GATED|SHIMMER|REVERSE|SPRING|CONVOLVER|HALL 16|TANK|SHOEBOX|GRANULAR',
  mod: 'ENSEMBLE|FLANGER|PHASER|TREMOLO|AUTOPAN|ROTARY|TRANCE GATE|CHOPPER|SPONSOR DUCK|LAUGH TRACK',
  dyn: 'COMPRESSOR|PUMP|LIMITER|NOISE GATE|MULTIBAND|DE-ESSER|TRANSIENT',
  filter: 'SURGICAL EQ|FILTER|MULTIMODE|WAH|FORMANT|EXCITER|RESONATOR|VOCODER|MOTH',
  drive: 'DRIVE|FUZZ|CRUSHER|TAPE|DIODE CLIP|AMP|VHS|VINYL|LO-FI',
  pitch: 'PITCH FIX|HARMONIZER|AUTO-TALENT|FREQ SHIFT|RING MOD',
  out: 'EXT HW',
  width: 'WIDTH|WIDER|DOUBLER|SPACE',
};
/** @type {Record<string, string>} */ const FAMILY_OF = {};
for (const [f, names] of Object.entries(MEMBERS)) for (const n of names.split('|')) FAMILY_OF[n] = f;

/** an effect by its name; `own` an SPL effect's icon (its @icon line), whose family is that of the icon it borrows */
function effect(name, own = '') {
  const n = String(name || 'OFF').toUpperCase();
  const id = n === 'SURGICAL EQ' ? 'fx:FILTER' : n === 'PITCH FIX' ? 'fx:AUTO-TALENT' : n === 'MOTH' ? 'fx:FILTER' : n === 'AQUARIUM' ? 'fx:TANK'
    : n === 'WEATHER' ? 'fx:CLOUD' : n === 'ADVANCE NOTICE' ? 'fx:REVERSE' : 'fx:' + n;
  const icon = own || (ICONS && !ICONS[id] ? 'fx:USER' : id);
  const family = FAMILY_OF[n] || FAMILY_OF[icon.replace(/^fx:/, '')] || 'width', known = FAMILIES[family];
  return { name: n, icon: n === 'OFF' || n === 'NO FX' ? 'fx:OFF' : icon, family, colour: known.colour, word: known.word, picture: known.picture };
}

const has = name => !!at(name);
/** an icon's SVG as text. `label` gives it a spoken name; without one it is decoration */
function svg(name, size = 16, label = '') {
  const it = at(name);
  // (an accent inside a shape has a name of its own, --accent-in: on a tile it is the tile's colour, or the shape is a blob)
  const plate = it && it.p[0][1] === 1 && /^M\S+ \S+H\S+A\S+ \S+ 0 0 1 \S+ ([\d.]+)V([\d.]+)/.exec(it.p[0][0]), over = !!plate && +plate[2] - +plate[1] >= 8;
  const ink = (n, c, held) => (n === 0 ? 'none' : n === 1 ? 'currentColor' : n === 2 ? (held ? 'var(--accent-in,' : '') + 'var(--accent,' + (it.a || 'currentColor') + ')' + (held ? ')' : '') : c[n - 3] || 'currentColor');
  const body = it ? it.p.map(([d, f, s, w, o, eo]) => `<path d="${d}" fill="${ink(f, it.c || [], over || s === 1)}" stroke="${ink(s, it.c || [], over)}" stroke-width="${w}"${o < 1 ? ` opacity="${o}"` : ''}${eo ? ' fill-rule="evenodd"' : ''}/>`).join('') : '';
  return `<svg class="k-svg" viewBox="0 0 24 24" width="${size}" height="${size}" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${body}</svg>`;
}
/** draw an icon in an element, now or when the drawings arrive */
function draw(el, name, size = 16, label = '') {
  el.innerHTML = svg(name, size, label);
  if (!ICONS) ready().then(() => { if (el.isConnected !== false) el.innerHTML = svg(name, size, label); });
}

root.S88Icons = { ready, has, svg, draw, effect, FAMILIES, MEMBERS, take, set: () => ready().then(() => SET), add: map => { Object.assign(OWN, map); }, names: () => Object.keys({ ...ICONS, ...OWN }) };
if (typeof module !== 'undefined') module.exports = root.S88Icons;
})(typeof window !== 'undefined' ? window : globalThis);
