// Stellate 88 — Standalone Zoomable UI Library Entry (GPL-3.0-or-later)
import './camera.js';
import './layout.js';
export { ZoomStage } from './stage.mjs';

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
