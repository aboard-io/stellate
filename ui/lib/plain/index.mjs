// Stellate 88 — Standalone Accessible Controls & Icons Library Entry (MIT)
import '../../kit/iconsvg.js';
import '../../kit/icons.js';
import '../../kit/typed.js';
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
  action,
  sign,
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
