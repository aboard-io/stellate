// Stellate 88 — Audio Visuals & Hand-Drawn Sketch Renderer (MIT)
// Combines measured DSP effect curve drawing (fx-measure + fx-pictures) and
// procedural hand-drawn modular panel SVG generation (sketch-paper).
import '../../kit/fx-measure.js';
import '../../kit/fx-pictures.js';
import '../../kit/keybed.js';
import '../../kit/sketch-paper.js';

/** @type {typeof import('./index.js').FxMeasure} */
export const FxMeasure = globalThis.S88FxMeasure;
/** @type {typeof import('./index.js').FxPictures} */
export const FxPictures = globalThis.S88FxPictures;
/** @type {typeof import('./index.js').Sketch} */
export const Sketch = globalThis.S88Sketch;

/** @type {typeof import('./index.js').drawEffectPicture} */
export const drawEffectPicture = (data, width, height, opts) => FxPictures.draw(data, width, height, opts);
/** @type {typeof import('./index.js').effectKindOf} */
export const effectKindOf = unit => FxMeasure.kindOf(unit);
/** @type {typeof import('./index.js').compileSketchPage} */
export const compileSketchPage = (spec, state) => Sketch.compilePage(spec, state);
/** @type {typeof import('./index.js').handWrite} */
export const handWrite = (text, x, y, opts) => Sketch.handWrite(text, x, y, opts);
