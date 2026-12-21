// The page's events. SPL gives a control an action, {do: "mix_track_level", ...}, or a drag, {kind: "scene_move", ...}.
// Each module hands in the ones it answers, with on() and onDrag(); nothing here knows them.

import { song } from './base.js';
import { wbRuntime } from './state.js';

const actions = {};
const drags = {};

/** the actions a module answers: { name({ act, ev, el, s }) { ... } }, where `s` is the song */
export const on = more => Object.assign(actions, more);
/** the drags a module answers: { kind({ el, spec, e }) { ... } }, from the mouse going down */
export const onDrag = more => Object.assign(drags, more);

export async function dispatchAction(act, ev, el) {
  if (wbRuntime.macroRec && act && act.do && !String(act.do).startsWith('wb_macro')) {
    wbRuntime.macroSteps.push({ do: act.do, label: String(act.do), detail: act.val != null ? ('val=' + act.val) : (act.track != null ? ('track=' + act.track) : '') });
    if (wbRuntime.macroSteps.length > 60) wbRuntime.macroSteps.shift();
  }
  if (Object.hasOwn(actions, act.do)) await actions[act.do]({ act, ev, el, s: song() });
}

export function attachDrag(el, spec) {
  el.addEventListener('mousedown', e => {
    if (e.button === 0 && Object.hasOwn(drags, spec.kind)) drags[spec.kind]({ el, spec, e });
  });
}

/** follow the mouse from a drag's start until the button comes up */
export function trackMouse(onMove, onUp) {
  const done = e => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', done);
    onUp?.(e);
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', done);
}
