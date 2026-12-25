// Stellate 88 — Standalone Zoomable UI Library Entry (MIT)
import './layout.js';

export {
  clamp,
  holdRect,
  zoomAtPoint,
  flyTrajectory,
  createWheelClassifier,
  isVisible,
  fitScaledBox,
} from './camera.js';

const layout = globalThis.S88SurfaceLayout;

export const {
  packStrips,
  strips,
  grid,
  packFolder,
  lay,
  buildTree,
  divide,
} = layout;
