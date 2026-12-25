// Browser front-end entry for the fixture repository. MIT
import { clamp, lerp } from '../lib/math.js';
import { formatLabel } from './helper.js';

export class Panel {
  constructor(title, width) {
    this.title = title;
    this.width = clamp(width, 120, 1600);
    this.scale = 1;
  }

  resize(nextWidth) {
    this.width = clamp(nextWidth, 120, 1600);
    this.scale = lerp(0.5, 2.0, this.width / 1600);
    return formatLabel(this.title, this.width);
  }
}

export function startApp(rootEl) {
  const worker = new Worker('./worker.js');
  const panel = new Panel('Overview', 640);
  if (rootEl) rootEl.textContent = panel.resize(960);
  return { worker, panel };
}
