// WAVE CUBE's panel (ui/kit/classic-panel.js): the cube itself, solid, and beside it what puts its point where it is. The cube is
// the very one a layer has on its own page (ui/kit/controls.js, cube): the point is pulled across the sheet, past its edge the sheet
// comes too, and the rail moves the sheet alone. The walnut's plots say how a panel's own hand turns its knobs; so does this.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 990, H = 600, SEA = '#1f444b', CREAM = '#f1ece0', PALE = 'rgba(243, 238, 226, 0.94)', CAP = '#e9e3d3', DARK = '#16292d', HOT = '#e2683c', BOX = /** @type {const} */ ([20, 74, 526, 506]), TENS = [[0, '0'], [0.5, '5'], [1, '10']], MID = [[0, '-'], [0.5, '0'], [1, '+']];
const M = () => root.S88, WV = () => root.S88Wholes.waves;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => root.S88L10n.t(id, o);
/** @param {string} t */
const nice = t => (root.S88MusicLabels ? root.S88MusicLabels.sentence(t) : t);
/** @param {unknown} t */
const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const songOf = () => M().song || /** @type {Song} */ (/** @type {unknown} */ ({ tables: [] }));
/** the waves FACE reads, as { name, frames, dims } @param {ClassicFace} face @returns {{ name: string; frames: Float32Array[]; dims: number[] } | null} */
const wavesOf = face => { const name = WV().now(face, songOf()), rom = M().TABLE_ROM.find(q => q.name === name); if (rom) return rom; const q = root.S88D.tableSets(songOf()).find(x => x.name === name); return q ? { name, frames: q.frames, dims: q.dims || (q.user && q.user.dims) || [q.frames.length, 1, 1] } : null; };
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] */
const knob = (k, x, y, label, more) => ({ k, x, y, r: 21, model: 'knurl', cap: CAP, point: DARK, label, w: 92, nums: TENS, ...more });
/** @param {string} k @param {number} x @param {string} t */
const fade = (k, x, t) => ({ k, x, y: 508, as: 'fader', w: 32, h: 92, cap: HOT, label: '', word: t });
const X = /** @type {const} */ ([614, 716, 818, 926]);
/** @type {Array<{ x: number; y: number; k?: string; word?: string; [key: string]: unknown }>} */
const controls = [
  ...['x', 'y', 'z'].map((k, i) => knob(k, X[i] ?? 0, 122, k.toUpperCase(), { r: 25, cap: HOT, point: CREAM })), { k: 'step', x: X[3], y: 118, as: 'press', cap: CAP, lit: '#ffb245', label: 'STEPS' },
  knob('key', X[0], 246, 'KEY TO X', { nums: MID }), knob('touch', X[1], 246, 'TOUCH TO Y', { nums: MID }), knob('fall', X[2], 246, 'FALL TO Z', { nums: MID }), knob('time', X[3], 246, 'FALL TIME', { nums: null }),
  knob('wander', X[0], 370, 'HOW FAR'), knob('round', X[1], 370, 'BEATS', { nums: null }), knob('tune', X[2], 370, 'TUNE', { nums: MID }), knob('volume', X[3], 370, 'VOLUME'),
  fade('attack', X[0], 'A'), fade('decay', X[1], 'D'), fade('sustain', X[2], 'S'), fade('release', X[3], 'R'),
];
/** @param {number} v */
const f = v => String(Math.round(v * 10) / 10);
/** the cube as it stands, for a picture of the panel, until the one that is alive is over it @param {ClassicFace} face */
function still(face) {
  const set = wavesOf(face), C = root.S88Cube, [, , w, h] = BOX;
  /** @type {[number, number, number]} */
  const at = [0, 1, 2].map(i => { const k = ['x', 'y', 'z'][i], q = face.module.knobs.find(x => x.node.endsWith('.i_' + k)); return q ? q.value : 0.5; })[2] !== undefined
    ? /** @type {[number, number, number]} */ (['x', 'y', 'z'].map(k => { const q = face.module.knobs.find(x => x.node.endsWith('.i_' + k)); return q ? q.value : 0.5; }))
    : [0.5, 0.5, 0.5];
  if (!C) return '';
  if (!((set?.dims?.[1] ?? 0) > 1)) at[1] = 0.5;
  if (!((set?.dims?.[2] ?? 0) > 1)) at[2] = 0.5;
  const S = C.shape(w - 34, h - 52, { pad: 22, padY: 40, mid: 0.5 });
  /** @param {Array<[number, number, number]>} l @param {string} more */
  const poly = (l, more) => `<path d="M${l.map(q => S.at(...q).map(f).join()).join('L')}Z" ${more}/>`;
  /** @param {[number, number, number]} a @param {[number, number, number]} b @param {string} [more] */
  const line = (a, b, more = '') => `<path d="M${S.at(...a).map(f)}L${S.at(...b).map(f)}" fill="none" ${more}/>`;
  const R = S.sz * 0.13, p = S.at(...at), foot = S.at(at[0], at[1], 0);
  const d = (set && set.dims) || [1, 1, 1];
  /** @param {number} n */
  const pick = n => (n < 2 ? [0.5] : [0, 1, 2, 3, 4].slice(0, Math.min(5, n)).map((_, i, l) => i / (l.length - 1)));
  let waves = '';
  if (set) for (const z of pick(d[2] ?? 1)) for (const y of pick(d[1] ?? 1)) for (const x of pick(d[0] ?? 1)) { const s = S.at(x, y, z); waves += `<path d="M${Array.from({ length: 13 }, (_, i) => f(s[0] + (i / 12 - 0.5) * 1.9 * R) + ',' + f(s[1] - M().cubeAt(set, x * 127, y * 127, i / 12, z * 127) * R * 0.5)).join('L')}"/>`; }
  /** @type {Array<[[number, number, number], [number, number, number]]>} */
  const edges = [[[1, 0, 0], [1, 1, 0]], [[1, 1, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[1, 0, 1], [1, 1, 1]], [[1, 1, 1], [0, 1, 1]], [[0, 1, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[1, 1, 0], [1, 1, 1]], [[0, 1, 0], [0, 1, 1]]];
  return `<svg class="cl-still" viewBox="0 0 ${w} ${h}" aria-hidden="true">${poly([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], 'fill="#e9c6b3"')}${poly([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], 'fill="#f3ddcf"')}${poly([[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], 'fill="#f8eadf"')}
    <g fill="none" stroke="#a8583a" stroke-width="2" stroke-opacity="0.6">${waves}</g>${(d[1] ?? 1) <= 1 ? line([0, 0.5, at[2]], [1, 0.5, at[2]], 'stroke="#e2683c" stroke-width="2"') : poly([[0, 0, at[2]], [1, 0, at[2]], [1, 1, at[2]], [0, 1, at[2]]], `fill="${HOT}" fill-opacity="0.3" stroke="${HOT}" stroke-width="1.6"`)}<path d="M${p.map(f)}L${foot.map(f)}" stroke="#1c1e21" stroke-dasharray="2 3"/><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(S.sz * 0.062)}" fill="${HOT}" stroke="#fff" stroke-width="3"/>
    <g stroke="#8a4a32" stroke-width="2">${edges.map(([a, b]) => line(a, b)).join('')}</g></svg>`;
}
/** which waves: a list, and the one before and after @param {ClassicFace} face */
function chooser(face) {
  /** @type {{ value: string; say: string; choices: Array<[string, string, string]> }} */
  const all = WV().menu(face)[0], now = all.value, groups = [...new Set(all.choices.map(q => q[2]))];
  /** @param {number} way @param {string} d */
  const go = (way, d) => `<button type="button" class="cl-way" data-cl-waves="${way}" aria-label="${esc(msg(way < 0 ? 'rack-cube-before' : 'rack-cube-after'))}" title="${esc(msg(way < 0 ? 'rack-cube-before' : 'rack-cube-after'))}"><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  return `<div class="cl-waves" style="left:196px;top:20px;width:350px">${go(-1, 'M3,-6L-4,0L3,6')}<select data-cl-waves="0" aria-label="${esc(face.name + ' ' + msg(all.say))}">${groups.map(g => `<optgroup label="${esc(msg(g))}">${all.choices.filter(q => q[2] === g).map(([v]) => `<option value="${esc(v)}"${v === now ? ' selected' : ''}>${esc(nice(v))}</option>`).join('')}</optgroup>`).join('')}</select>${go(1, 'M-3,-6L4,0L-3,6')}</div>`;
}
/** the panel alive: the cube in its place, following its knobs and the note that sounds
 * @param {HTMLElement} box @param {number} track @param {ClassicFace} face @returns {ClassicTickReturn} */
function live(box, track, face) {
  const CT = root.S88Controls, at = box.querySelector('.cl-cube'), HW = root.S88HwControls, set = wavesOf(face), keys = ['x', 'y', 'z'], rawEls = keys.map(k => /** @type {HTMLElement | null} */ (box.querySelector(`[data-rk-node$=".i_${k}"]`))); if (!CT || !at || rawEls.some(e => !e)) return () => {};
  const els = /** @type {HTMLElement[]} */ (rawEls);
  /** @param {HTMLElement} e */
  const all = e => Number(e.dataset.rkScale) || 1;
  const value = () => els.map(e => Math.max(0, Math.min(127, HW.specOf(e).val / all(e) * 127))); // (a knob counts to a hundred, the cube to 127)
  /** @param {number[]} v @param {string} id */
  const put = (v, id) => {
    /** @type {Record<string, number>} */
    const to = {}; v.forEach((q, i) => { const e = els[i]; if (!e) return; const x = q / 127 * all(e); if (Math.abs(HW.specOf(e).val - x) < 1e-3 * all(e)) return; to[e.dataset.rkNode + '.' + e.dataset.rkParam] = x; HW.updateKnobElement(e, x, root.S88Classics.read(e, x)); }); if (!Object.keys(to).length) return;
    root.S88Keep?.stale(box); // (an undo makes the panel again)
    root.S88C.exec('track.knobs', { t: track, set: to }, { label: face.name + ' ' + msg('rack-cube-place'), merge: 'wavecube ' + track + ' ' + face.name + ' ' + id });
    const now = root.S88Hosts.at(M().song, track); if (now && root.S88RackStudio) root.S88RackStudio.state.seen = M().song.micro?.[now.design]; // (the panel stays as it is under the hand)
  };
  const cube = CT.cube({ id: 'cube ' + face.name, label: msg('wavecube-place-in', { name: nice(set ? set.name : face.name) }), color: HOT, set, point: value(), wave: (/** @type {[number, number, number]} */ [x, y, z], /** @type {number} */ p) => (set ? M().cubeAt(set, x, y, p, z) : 0), live: () => (face.seen && face.seen.every(q => q != null) ? face.seen.map(q => (q ?? 0) * 127) : null), set3: put });
  at.replaceChildren(cube);
  /** @param {string} name @param {Element} el */
  const pick = (name, el) => { root.S88RackStudio?.faceSet(face.name, { waves: name }, el.getAttribute('aria-label')); };
  box.addEventListener('change', ev => { const s = ev.target instanceof Element ? /** @type {HTMLSelectElement | null} */ (ev.target.closest('select[data-cl-waves]')) : null; if (s) { ev.stopPropagation(); pick(s.value, s); } });
  box.addEventListener('click', ev => { const b = ev.target instanceof Element ? /** @type {HTMLElement | null} */ (ev.target.closest('button[data-cl-waves]')) : null; if (!b) return; ev.stopPropagation(); const all = /** @type {{ value: string; choices: Array<[string, string, string]> }} */ (WV().menu(face)[0]), l = all.choices.map(q => q[0]), i = l.indexOf(all.value), next = l[(i + Number(b.dataset.clWaves) + l.length) % l.length]; if (next !== undefined) pick(next, b); });
  return () => { cube.to(value()); cube.follow(); };
}
/** @param {ClassicPartsKit} P @param {string} t @param {number} x @param {number} y */
const title = (P, t, x, y) => P.word(t, x, y, { size: 6.4, track: 0.3, anchor: 'start' });
root.S88Classics.define('wavecube', { face: 'geo', w: W, h: H, ink: PALE, controls, eyes: ['at_x', 'at_y', 'at_z'], tick: live,
  body: (P, face) => P.plate(0, 0, W, H, SEA, 'satin', 6, 'cl-body') + P.plate(...BOX, CREAM, 'satin', 3, 'cl-inset') + `<div class="cl-cube" data-near style="left:${BOX[0]}px;top:${BOX[1]}px;width:${BOX[2]}px;height:${BOX[3]}px">${still(face)}</div>` + chooser(face),
  print: (P, face) => P.word('WAVE CUBE', 24, 45, { size: 11, track: 0.26, wide: 1.05, pen: 1.8, anchor: 'start' }) + title(P, 'THE POINT', 572, 66)
    + [1, 2].filter(i => !((wavesOf(face)?.dims?.[i] ?? 0) > 1)).map(i => P.word(('XYZ'[i] ?? '') + ' ' + msg('wave-free').toUpperCase(), X[i] ?? 0, 66)).join('') + title(P, 'WHAT THE KEY DOES', 572, 192) + title(P, 'ROUND BY ITSELF', 572, 316) + title(P, 'SOUND', 780, 316) + title(P, 'LOUDNESS', 572, 440)
    + [176, 300, 424].map(y => P.line(572, y, 968, y)).join('') + controls.filter(c => c.word).map(c => P.word(c.word ?? '', c.x, 574)).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
