// Stellate 88 — Standalone Accessible Controls & Icons Library Entry (GPL-3.0-or-later)
import '../../kit/iconsvg.js';
import '../../kit/icons.js';
import '../../kit/plain.js';
import '../../kit/controls.js';

const Plain = globalThis.S88Plain;
const Controls = globalThis.S88Controls;
const Icons = globalThis.S88Icons;

if (globalThis.S88IconSvgs && Icons && typeof Icons.take === 'function') {
  Icons.take(globalThis.S88IconSvgs);
}

export const {
  h,
  icon,
  ICONS,
  valued,
  knob,
  slider,
  fader,
  choice,
  menu,
  closeMenu,
  defs,
} = Plain;

export const {
  modules,
  tag,
  control,
  bar,
  pad,
  cube,
  follow,
  look,
  HUES,
  ICONS: CONTROL_ICONS,
} = Controls;

export { Plain, Controls, Icons };
