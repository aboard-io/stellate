// Stellate 88 — Standalone Zoomable UI Library Entry (MIT)
import './camera.js';
import './layout.js';

const core = globalThis.S88SurfaceCore;
const layout = globalThis.S88SurfaceLayout;

export const {
  clamp,
  holdRect,
  zoomAtPoint,
  flyTrajectory,
  createWheelClassifier,
  isVisible,
  fitScaledBox,
} = core;

export const {
  packStrips,
  strips,
  grid,
  packFolder,
  lay,
  buildTree,
  divide,
} = layout;
