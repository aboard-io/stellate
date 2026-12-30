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

## Six instrument families

The six synthesis, modular, sampler and drum families — `rack`, `analog`, `cubic`, `fm`, `sampler` and `drums` — are declared in SPL under `ui/spl/instruments/families/` and bound in [families.json](families.json). Every family places eight main controls in the same four pairs (`MAIN_CONTROL_SLOTS`): Tone & Edge (`0–1`), Source A & Source B (`2–3`), Front & Tail (`4–5`), and Level & Tune (`6–7`).

```js
import { readFile } from 'node:fs/promises';
import { language } from './tools/spl_tests.mjs';
import {
  createInstrument,
  extractFamilyControls,
  formatControlValue,
  projectFamilyControls,
  readInstrumentSpec,
  validateMainControlLayout,
} from './kits/instrument-kit/index.mjs';

const { S88Spl } = language();
const manifest = JSON.parse(await readFile('kits/instrument-kit/families.json', 'utf8'));
const analog = manifest['analog'];
const source = await readFile(analog.path, 'utf8');
const spec = await readInstrumentSpec(source, S88Spl);
const layout = validateMainControlLayout(spec, analog.bindings);
if (!layout.ok) throw new Error(layout.issues.map(i => i.message).join('; '));

const state = createInstrument(spec, { cutoff: 92, tune: -8 });
const patch = projectFamilyControls(state, analog.bindings);
const restored = extractFamilyControls(spec, analog.bindings, patch);
console.log(formatControlValue(analog.bindings[0], restored.controls['cutoff'] ?? 0));
```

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
