// AN ICON FOR EACH KIND OF DRUM, as one line drawing (24 x 24, ui/kit/plain.js icon): a kick, a snare, a hat that is open or
// shut. A pad is read by its name first, since that is what the player calls it, and then by the model that makes its sound.
//   S88DrumIcons.of(pad)      the icon's name, for icon(): 'drum:kick'
//   S88DrumIcons.kind(name)   'kick', 'snare' ... or '' when the name says nothing
(function (root) {
'use strict';
const P = root.S88Plain;
const n1 = (/** @type {number} */ v) => +v.toFixed(1);
const ring = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
  `M${n1(x - r)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** a drum's head, seen from a little above */
const head = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry) =>
  `M${n1(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
/** the side of a drum under its head */
const side = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {number} */ deep) =>
  `M${n1(x - rx)} ${y}v${deep}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-deep}`;
const STAND = 'M12 12.500V21M8 21.500l4-3 4 3';
const TOP = (/** @type {number} */ y) => `M2.500 ${y}c2.800-1.900 6-2.800 9.500-2.800s6.700.9 9.500 2.800z`;
const FOOT = (/** @type {number} */ y) => `M2.500 ${y}c2.800 1.900 6 2.800 9.500 2.800s6.700-.9 9.500-2.800z`;
const CRASH = 'M2.800 12.200C6 7.200 14.500 3.600 21.200 4.600 18 9.600 9.500 13.200 2.800 12.200z';
const HAND = 'M10.300 21c-3.200 0-5-1.700-5.700-4.600L3.300 11a1.300 1.300 0 0 1 2.500-.7l1 3.200L6.700 5.800a1.300 1.300 0 0 1 2.600 0l.5 5.700';
const PALM = 'M9.800 11.500l1.600-6.300a1.300 1.300 0 0 1 2.500.6l-.9 6 2.600-4.600a1.300 1.300 0 0 1 2.300 1.300l-2.600 6 2.200-1.600a1.300 1.300 0 0 1 1.700 2l-4 4.300c-1.500 1.300-3 1.800-4.900 1.800';
const GOBLET = 'M5 6c0 5 2.500 6.500 4.500 8.500L8 21h8l-1.500-6.500C16.500 12.500 19 11 19 6';
const SHOE = 'M3.500 6.500h6l1.700 5 6.800 2.200c1.700.6 2.500 1.700 2.500 3.300v1.500h-17z';

/** kind: [its lines, what is tinted, what is solid] @type {Record<string, [string, string?, string?]>} */
const T = {
  kick: [ring(12, 11.5, 8) + 'M5.800 17l-2.300 4M18.200 17l2.300 4', ring(12, 11.5, 8), ring(12, 11.5, 2.4)],
  snare: [head(12, 10, 9, 3) + side(12, 10, 9, 3, 6) + 'M5.500 15.500l1.600 2.300 1.600-1.600 1.600 2.500 1.700-2.200 1.700 2.200 1.600-2.500 1.600 1.600 1.600-2.300M13.500 9.500L20.500 2.500', head(12, 10, 9, 3)],
  brush: [head(12, 13, 9, 3) + side(12, 13, 9, 3, 4.5) + 'M20.500 2.500l-5 5M15.500 7.500l-6 3M15.500 7.500l-4.500 4.500M15.500 7.500l-2.500 5.500', head(12, 13, 9, 3)],
  rim: [head(12, 10.5, 9, 3.2) + side(12, 10.5, 9, 3.2, 6) + 'M2.500 6.500L21.500 13', head(12, 10.5, 9, 3.2)],
  tom: [head(12, 6.5, 7.5, 2.7) + side(12, 6.5, 7.5, 2.7, 11) + 'M8 9.200v11M16 9.200v11', head(12, 6.5, 7.5, 2.7)],
  hat: [TOP(11) + FOOT(12.6) + 'M12 3v5.200M12 15.400V21.500M8.500 21.500h7', TOP(11) + FOOT(12.6)],
  open: [TOP(8.5) + FOOT(14.5) + 'M12 2.500v3.200M12 8.500v6M12 17.300v4.200M8.500 21.500h7', TOP(8.5) + FOOT(14.5)],
  crash: [CRASH + 'M12 9v12.500M8.500 21.500h7M4.500 5.500L3 3.500M9 4L8.500 2M18 12.500l1.700 2', CRASH, ring(12, 8.4, 1.3)],
  ride: [head(12, 9.5, 9.5, 3) + 'M9 8.500c0-2.700 6-2.700 6 0' + STAND, head(12, 9.5, 9.5, 3), head(12, 8.4, 2.6, 1)],
  clap: [HAND + PALM + 'M19 3l1.500-1.500M20.500 6.500h2M16 2.500V1', HAND + PALM],
  cowbell: ['M8.500 6h7l3.500 13H5zM10 6V3h4v3' + 'M5 19c2 1.700 12 1.700 14 0', 'M8.500 6h7l3.500 13H5z'],
  bell: ['M12 3.500c-3.600 0-5.300 2.600-5.300 6.100 0 4.400-1.300 5.700-2.700 7.400h16c-1.400-1.700-2.700-3-2.700-7.400C17.300 6.100 15.600 3.500 12 3.500zM9.700 19.800a2.400 2.400 0 0 0 4.600 0', 'M12 3.500c-3.600 0-5.300 2.600-5.300 6.100 0 4.400-1.300 5.700-2.700 7.400h16c-1.400-1.700-2.700-3-2.700-7.400C17.300 6.100 15.600 3.500 12 3.500z'],
  wood: ['M3.300 7.200l2-2.400L20.700 17l-2 2.400zM12 10.100l6.700-5.300 2 2.400-6.200 4.900M9.500 12.100L3.300 17l2 2.400 6.700-5.300', 'M3.300 7.200l2-2.400L20.700 17l-2 2.400z'],
  shaker: [ring(8.8, 8.5, 5.8) + 'M12.300 13.200l6 7.800 2.200-1.700-6.100-7.700', ring(8.8, 8.5, 5.8), ring(7, 7, 0.9) + ring(10.8, 7.4, 0.9) + ring(8.4, 10.8, 0.9)],
  tambourine: [ring(12, 12, 9) + ring(12, 12, 6), ring(12, 12, 6), ring(12, 4.5, 1.3) + ring(12, 19.5, 1.3) + ring(4.5, 12, 1.3) + ring(19.5, 12, 1.3)],
  triangle: ['M9.500 8.500L3.500 19.500h16L12.300 5.500M20.500 5l-4 7.500', '', ring(12, 4.8, 1.2)],
  conga: [head(12, 5.2, 5.5, 2) + 'M6.500 5.200C4.500 11 5.500 16.500 8 21.200h8c2.500-4.700 3.500-10.200 1.500-16M5.500 11.500c3 1.500 10 1.500 13 0', head(12, 5.2, 5.5, 2)],
  bongo: [head(6.8, 9, 4.3, 1.8) + 'M2.500 9l.8 7.500c1.500 1.500 5.500 1.500 7 0L11.100 9' + head(17.2, 8, 4.3, 1.8) + 'M12.900 8l.8 8.500c1.500 1.500 5.500 1.500 7 0L21.500 8', head(6.8, 9, 4.3, 1.8) + head(17.2, 8, 4.3, 1.8)],
  hand: [head(12, 6, 7, 2.6) + GOBLET, GOBLET + 'z'],
  tabla: [head(6.8, 10, 4.3, 1.9) + 'M2.500 10l1 8c1.300 1.600 5.300 1.600 6.600 0l1-8' + head(17, 9.5, 4.8, 2.1) + 'M12.200 9.500c-.6 5.500 1 9.700 4.800 9.700s5.400-4.200 4.800-9.700', head(6.8, 10, 4.3, 1.9) + head(17, 9.5, 4.8, 2.1), head(6.8, 10, 1.7, 0.8) + head(16.4, 9.4, 1.8, 0.8)],
  gong: ['M3 21.500V3h18v18.500M7.500 3l1 4M16.500 3l-1 4' + ring(12, 13, 6.5), ring(12, 13, 6.5), ring(12, 13, 1.9)],
  guiro: ['M3.500 15.500c-1.500-3 .5-6 4.500-7.500l7-2.500c4-1.300 6.500.5 6 3.500s-3.500 5-7 6.300l-4 1.500c-3 1-5.500.5-6.500-1.300zM9 8l2 6M12 7l2 6M15 6l2 6M6 20.500h13', 'M3.500 15.500c-1.500-3 .5-6 4.500-7.500l7-2.500c4-1.300 6.500.5 6 3.500s-3.500 5-7 6.300l-4 1.500c-3 1-5.500.5-6.500-1.300z'],
  foot: [SHOE + 'M3.500 15.500h12M12 11.700l1.500-1.200', SHOE],
};
/** what a drum may be called, the plainest word last: the first that fits is it @type {[RegExp, string][]} */
const CALLED = [
  [/\bbrush\b(?!.*\b(kick|clap|hat|tom|ride|rim)\b)/, 'brush'],
  [/\bride\b/, 'ride'],
  [/\b(sleigh|jingle|tambourine|tamb|riq)\b/, 'tambourine'],
  [/\btriangle\b/, 'triangle'],
  [/\b(finger cymbals|bell tree|chimes?|bells?|agogo|kenong|kethuk|kempyang)\b/, 'bell'],
  [/\bcowbell\b/, 'cowbell'],
  [/\b(gong|kempul|suwukan|tam-?tam)\b/, 'gong'],
  [/\b(ohh|open)\b(?!.*\b(conga|bongo|cuica|toms?|rim|tone|snare|triangle|surdo)\b)/, 'open'],
  [/\b(hat|hihat|hi-hat|hh|chh|pedal hat)\b/, 'hat'],
  [/\b(crash|cymbal|splash|china)\b/, 'crash'],
  [/\b(rim|side ?stick|cross ?stick|rimshot)\b/, 'rim'],
  [/\b(snare|sd|snr)\b/, 'snare'],
  [/\b(kick|bass drum|bd)\b/, 'kick'],
  [/\b(claps?|snaps?)\b/, 'clap'],
  [/\b(conga|tumba|cajon)\b/, 'conga'],
  [/\bbongos?\b/, 'bongo'],
  [/\b(toms?|surdo|timbale|timpani)\b/, 'tom'],
  [/\b(maracas?|shaker|cabasa|shekere|shell)\b/, 'shaker'],
  [/\b(guiro|scraper)\b/, 'guiro'],
  [/\b(claves?|wood ?block|log drum|sticks?|block)\b/, 'wood'],
  [/\b(heel|toe|stamp|stomp|shuffle|tap|foot)\b/, 'foot'],
  [/\b(dayan|bayan|tabla|pakhawaj|mridangam|tilli|dagga)\b/, 'tabla'],
  [/\b(na|te|dha|ge|ke|tin|tun|re|ga|dhin|ta|ka|ti|din|thom|nam|tha|thi|chapu|ki|tham)\b/, 'tabla'],
  [/\b(darbuka|djembe|frame drum|cuica|kendang|tak|dhung|dah|ndang|ket|tung|tok)\b/, 'hand'],
];
const kind = (/** @type {any} */ name) => (CALLED.find(([like]) => like.test(String(name || '').toLowerCase())) || ['', ''])[1];
/** the model that makes most of a pad's sound */
function model(/** @type {any} */ pad) {
  const ops = root.S88?.layers?.(pad) || pad?.ops || [], k = root.S88SoundKinds ? root.S88SoundKinds.mainOp(pad) : ops.findIndex((/** @type {any} */ o) => o.type !== 'OFF');
  return k >= 0 && root.S88.KINDS?.[ops[k].type]?.models?.[ops[k].wave || 0];
}
/** @param {any} pad */
const of = pad => {
  const k = kind(pad && pad.name) || kind(model(pad));
  return k ? 'drum:' + k : 'synth:DRUM';
};
if (P) for (const [k, [lines, tint, solid]] of Object.entries(T)) P.ICONS['drum:' + k] = { lines, tint, solid };
root.S88DrumIcons = { of, kind, all: T };
})(window);
