// Stellate 88 — Audio Visuals & Hand-Drawn Sketch Renderer (MIT)
// Combines measured DSP effect curve drawing (fx-measure + fx-pictures) and
// procedural hand-drawn modular panel SVG generation (sketch-paper).
import '../../kit/fx-measure.js';
import '../../kit/fx-pictures.js';
import '../../kit/keybed.js';
import '../../kit/sketch-paper.js';

export const FxMeasure = globalThis.S88FxMeasure;
export const FxPictures = globalThis.S88FxPictures;
export const Sketch = globalThis.S88Sketch;

export const drawEffectPicture = (data, width, height, opts) => FxPictures.draw(data, width, height, opts);
export const effectKindOf = unit => FxMeasure.kindOf(unit);
export const compileSketchPage = (spec, state) => Sketch.compilePage(spec, state);
export const handWrite = (text, x, y, opts) => Sketch.handWrite(text, x, y, opts);
