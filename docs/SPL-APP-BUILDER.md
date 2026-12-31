# Build an app in SPL

Open **Scripts**, choose **App Builder** and open **Blank App Canvas**. In **Split**, add a control with its plus button. Select its heading to change its label. Choose **Run** to try it.

## Make a mute switch

Paste this into **Code** and choose **Apply SPL**. Press M in the preview to flip the switch. The switch and the shortcut share the state key `mute`.

```spl
use "app"
def build_app()
  let meta = app_meta("mute-demo", "Mute", "Try M", "instrument", "#326189", ["app-kit", "spl-kit"])
  let layout = col([ui_toggle("mute", "Mute", false)])
  let keys = [on_key("m", act_toggle("mute"))]
  return app_def(meta, {mute: false}, [], [], layout, [], keys)
end
let app = build_app()
```

A switch changes app state. To hear a voice, add a factory voice in **Sound & FX** and a keyboard in **Controls**. The Script room auditions the selected song track. The standalone builder previews a short pattern. Score, scope and sampler drawings illustrate the layout.

### SPL App Constructors

Use these exact helper names inside `use "app"` scripts (as emitted by `blueprintToSpl()` and accepted by `parseSplApp()`):

- **Voices & FX**: `factory_voice(id, name, voiceA, voiceB, blend, resonator)`, `model_voice(id, name, exciter, body, radiator, touch, ring)`, `rack_voice(id, name, modules, cables)`, `synth_voice(id, name, preset, cutoff, res, drive)`, `fx_lab(id, lab, mix, params)`
- **Controls & Views**: `ui_slider(key, label, min, max, step, value)`, `ui_toggle(key, label, value)`, `ui_choice(key, label, options, value)`, `ui_keyboard(key, label, low, octaves)`, `ui_xy(x, y, label)`, `ui_steps(key, label, count, value)`, `ui_button(label, action)`, `ui_text(value)`, `view_lab(title, lab)`, `view_score(title, clef, bars)`
- **Rules & Keys**: `on_change(key, action)`, `on_beat(every, action)`, `on_key(key, action)`, `act_play(bpm)`, `act_stop()`, `act_set(key, value)`, `act_toggle(key)`

## Keep a copy

Save the original SPL before editing a procedural script visually. The builder writes the resulting controls and values back as SPL. It cannot recover the loops, comments or helper functions that made them. If a name is unknown, correct it in Code and apply again.

**Export Bundle** saves a JSON object with four files. Put its entries in a new folder under `apps/` beside the shared audio and preview modules. Serve the checkout and open that folder’s `index.html`. The app reads its manifest and SPL and starts in Run mode.

## Use SPLKit

```js
import { APP_TEMPLATES, blueprintToSpl, parseSplApp } from './kits/spl-kit/index.mjs';

const source = blueprintToSpl(APP_TEMPLATES[0].blueprint);
const result = parseSplApp(source);
if (!result.ok) throw new Error(result.errors.join(' '));
console.log(result.blueprint.meta.title);
```

See the [app functions](../ui/docs/ref/lib-app.md), [studio panels](../ui/docs/ref/lib-sdk.md) and [SPLKit guide](../kits/spl-kit/SKILL.md).
