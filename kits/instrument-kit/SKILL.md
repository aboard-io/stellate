# InstrumentKit

Start with an instrument declaration, change its controls and save a setting. The family and ID stay with the setting. The host uses both to select the renderer.

## Try the Concert grand

Run this example from the repository root in a Node ES module.

```js
import { readFile } from 'node:fs/promises';
import { language } from './tools/spl_tests.mjs';
import {
  createInstrument, readInstrumentSpec, instrumentToSpl, readInstrumentState
} from './kits/instrument-kit/index.mjs';

const { S88Spl } = language();
const source = await readFile('ui/spl/instruments/concert-grand.spl', 'utf8');
const spec = await readInstrumentSpec(source, S88Spl);
const piano = createInstrument(spec, { hardness: 32, lid: 75 });
const saved = instrumentToSpl(piano);
const restored = await readInstrumentState(saved, spec, S88Spl);
console.log(restored.controls['lid']); // 75
```

The [Concert grand source](../../ui/spl/instruments/concert-grand.spl) declares eight controls. The first three accept whole numbers from 0 to 127. The others run from 0 to 100. Passing an unknown key or a fraction throws a TypeError. A value outside the range throws a RangeError.

Use `instrumentToSpl(piano, spec)` to share a full declaration with the edited defaults. To save just the setting, omit the second argument. Both forms produce runnable SPL. Only run trusted scripts. Loading a setting starts a fresh session without song commands.

## Eight instrument families

Model, Rack, Analog, Cubic, FM, Sampler, Voice and Drums have SPL declarations in `ui/spl/instruments/`. Use `instrumentRegistry` for their panels, bindings and preview notes. Every family places eight main controls in the same four pairs (`MAIN_CONTROL_SLOTS`): Tone & Edge (`0–1`), Source A & Source B (`2–3`), Front & Tail (`4–5`), and Level & Tune (`6–7`).

```js
import { readFile } from 'node:fs/promises';
import { language } from './tools/spl_tests.mjs';
import {
  createInstrument,
  extractFamilyControls,
  instrumentRegistry,
  formatControlValue,
  projectFamilyControls,
  readInstrumentSpec,
  validateMainControlLayout,
} from './kits/instrument-kit/index.mjs';

const { S88Spl } = language();
const analog = instrumentRegistry['analog'];
if (!analog?.bindings[0]) throw new Error('Missing Analog panel');
const source = await readFile(analog.path, 'utf8');
const spec = await readInstrumentSpec(source, S88Spl);
const layout = validateMainControlLayout(spec, analog.bindings);
if (!layout.ok) throw new Error(layout.issues.map(i => i.message).join('; '));

const state = createInstrument(spec, { cutoff: 92, tune: -8 });
const patch = projectFamilyControls(state, analog.bindings);
const restored = extractFamilyControls(spec, analog.bindings, patch);
console.log(formatControlValue(analog.bindings[0], restored.controls['cutoff'] ?? 0));
```

Keep the full native song when saving work. A fresh SPL setting contains the declared controls. A setting extracted from a song also carries its native snapshot. Include the graph with a rack patch. For an existing sound, `projectNativeSound(patch, { level: 37 })` copies the patch and changes only the level. Pass `{ kit }` for a whole kit. The panel uses pad zero by default. Use the original graph, FM program, sample regions or grains for detailed editing.

Use `instrumentPanel(native)` for the [eight controls on an existing sound](../../docs/machine/voices.md#eight-controls-on-a-sound). The display name and destination can vary within one family. A slot with a `reason` is quiet. Apply all the edits from `controlEdits(native, binding, value)` in one undo step. For a selected pad pass `{kit:[pad]}` to the panel and apply its paths to that pad. Resolve a rack's moves against its own graph. A model's `panel` orders its main controls, `extra` lists displaced native controls and `spec` keeps the full declaration.

## Connect the workstation

Load `ui/kit/instrument-specs.js` to get `window.S88InstrumentKit`, `window.S88InstrumentSpecs['concert-grand']` and `window.S88InstrumentFamilies['analog']`. The generated specification includes the original source and the translation IDs for each control. Pass `window.S88Spl` when reading edited SPL.

InstrumentKit prepares control data. The host renders the instrument and routes its output. Apply a [DSP-88 effect](../../docs/machine/microcode.md) on the output track to process the sound. Use [ModelKit](../model-kit/SKILL.md) to design a physical model from parts.

After editing the declaration or SDK implementation, run `node tools/instrument-lab.mjs` and `node tests/instrument-kit.test.mjs`. Use `node tools/instrument-lab.mjs --check` to verify that the browser script is current.

## Register a model

1. Add the lowercase ID to [instruments.json](instruments.json) and define its voice in [the voice manifest](../../tools/model-lab-voices.json). The generator compares the two lists before it writes anything.
2. Write `ui/spl/instruments/<id>.spl`. Declare `instrument_spec` with the same ID, family and MIDI preview key as the voice. For example, [Violin](../../ui/spl/instruments/violin.spl) uses `model` and [Melodic tom](../../ui/spl/instruments/melodic-tom.spl) uses `drums`.
3. Declare the eight controls in binding order. Match each integer range and default. Choose an icon and hue from [the controls palette](../../ui/kit/controls.js). If you include an `instrument_state` map, its values must match those defaults.
4. Choose Fluent message IDs for `title` and the four `groups`. Each group describes two adjacent controls with a `label` and an `about` listening exercise. Reuse [existing messages](../../ui/locales/en/fitted-lab.ftl) where the meaning is the same.

The SDK also reads standalone specs without a preview, title or groups. The workstation checks the preview against the voice manifest and supplies its own layout for the Concert grand.

## Blend complete instruments

`loadWorkshop` reads the workstation banks on demand. Its twelve browsing families are independent of the renderer IDs above. A voice can carry its own insert chain, as the tape recipes do.

```js
import { loadWorkshop } from 'stellate88/instrument-kit';
const workshop = await loadWorkshop();
const layers = workshop.combine(
  workshop.layer('Cello, model'),
  workshop.layer('Soprano, sung'),
  { blend: 35, resonator: 'Plate', material: 80, effect: 'Short spring' }
);
console.log(layers.map(layer => layer.name));
```

Send the same notes to each layer. Each returned object has a fresh patch, level and inserts. Keep the inserts on the track when building a song. A physical resonator routes each track's audio into a body at its force input. Both copies use the same shape, material and size, with independent decay histories. The selected effect comes last. An unknown name or invalid range throws a typed error.

The example in Instrument Factory uses a separate editable DAW track for each audible layer. Save the Factory project to keep both layers even when the balance is at either end. SPL export covers the first layer when it has a model declaration. The Sampler family uses the workstation sample library. Tape uses the existing saturation, wobble and delay inserts.
