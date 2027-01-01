// STELLATE 88 core: the feel of the song: six curves that rewrite the parts (ui/genre-qualities.js), always from the song as it was
// before the first of them. A song changed some other way since is a new start, its curves flat.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, Q = window.S88GenreQual;
const bars = () => Math.max(1, E.songBars(M.song)), sign = () => JSON.stringify([M.song.tracks, M.song.scenes, M.song.swing]);
/** @type {{ base: Partial<Song> | null, was: string, made: string, bars: number, curves: FeelCurves } | null} */
let feel = null;
const now = () => {
  const s = sign(), n = bars();
  if (!feel || (s !== feel.made && s !== feel.was) || feel.bars !== n) feel = { base: null, was: s, made: s, bars: n, curves: Q.makePresetCurves('flat', n) };
  else if (s === feel.was && feel.made !== feel.was) { feel.curves = Q.makePresetCurves('flat', n); feel.made = s; }
  return feel;
};
/** @param {FeelCurves} curves @param {string} label */
const shape = (curves, label) => {
  const s = M.song, f = now();
  f.base ||= O.clone({ key: s.key || 0, scale: s.scale || 'MAJOR', swing: s.swing ?? 50, sections: s.sections, scenes: s.scenes, tracks: s.tracks });
  const r = Q.transformSong(O.clone(f.base), curves);
  if (!Doc.dispatch([O.set(['tracks'], r.tracks), O.set(['scenes'], r.scenes), O.set(['swing'], r.swing)], { label })) return false;
  f.curves = curves; f.made = sign();
  return true;
};
A.feel = { now, on: () => !!feel?.base && feel.made !== feel.was };
const named = (/** @type {unknown} */ id) => Q.QUALITIES.find(x => x.id === id);
C.defs('song', [
  { id: 'song.feel', args: { shape: 'str?', curve: 'str?', points: 'list?' }, label: 'FEEL', icon: 'fx:MOTION', writes: ['tracks', 'scenes', 'swing'], words: ['energy', 'complexity', 'tension', 'groove', 'space', 'warmth', 'build', 'drop'],
    tip: 'Shape how the song feels from bar to bar: a whole shape (build, drop, wave, climax, flat), or one curve by its points, each a bar and a value from 0 to 1',
    when: (_c, a) => a.shape != null ? Q.ARC_ORDER.includes(a.shape) : !!named(a.curve) && Array.isArray(a.points) && a.points.length > 0,
    whyNot: (_c, a) => a.shape != null || a.curve == null ? 'The shapes are ' + Q.ARC_ORDER.join(', ') : 'Name a curve, ' + Q.QUALITIES.map(x => x.id).join(', ') + ', and give it points',
    gen: (_c, r) => ({ shape: Q.ARC_ORDER[Math.floor(r() * Q.ARC_ORDER.length)] }),
    run: (_c, a) => a.shape != null ? shape(Q.makePresetCurves(a.shape, bars()), 'FEEL') : shape({ ...now().curves, [a.curve]: Q.cleanPoints(a.points, bars()) }, String(named(a.curve)?.name).toUpperCase()) },
]);
})();
