# ChipKit (optional)

Optional SDK kit for retro tracker macros, chip voices (`PULSE`, `TRI`, `WAVE`, `NOISE`, `BUZZ`), 4-bit wavetables, and classic 8-bit presets.

Use `ChipKit` when building an app that opts into retro/chiptune sound engines without cluttering the core Studio composer workflow.

```js
import { CHIP_VOICES, createChip, createMacro } from './kits/chip-kit/index.mjs';

// An arpeggio of a minor chord that starts over from its first step.
const chip = createChip();
chip.arp = createMacro([0, 3, 7], 0);
console.log(CHIP_VOICES[1], chip.arp.v); // PULSE [ 0, 3, 7 ]
```

## Exports
- `CHIP_VOICES`, `CHIP_MACROS`, `DEFAULT_WRAM`, `CHIP_STARTS`
- `createMacro(values?, loop?, rel?, mode?)`
- `createChip()`
- `applyChipStart(name)`

## Related Repository Assets
- Runtime commands: `ui/os/app/chip.js`, `ui/docs/ref/cmd-chip.md`
- SPL starters & presets: `ui/spl/starts/chips.spl`, `ui/spl/presets/patches/chip.spl`, `ui/spl/presets/kits/chip.spl`, `ui/spl/genres/electronic/chip.spl`
- Optional 8-bit studio: `ui/stellate-85.js`, `ui/stellate-85-voices.js`, `ui/os/core/lab-s85.js`, `ui/spl/racks/stellate-85.spl`, `ui/spl/stellate-85/`, `docs/STELLATE-85.md`
- Engine support: `src/stellate88/Chip.h`, `src/stellate88/UnitEighty.cpp`
- Guide: `ui/docs/chips.md`
