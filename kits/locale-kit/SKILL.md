# LocaleKit

Translate interface text and format audio values while keeping note spelling independent of language.

## Label a control

```js
import { t, Units, formatPitchName, ready } from './kits/locale-kit/index.mjs';

await ready();
console.log(t('yard-tempo'), Units.bpm(120));
console.log(formatPitchName(71, 'german')); // H4
console.log(formatPitchName(71, 'letter')); // B4
```

Use `setLang(code, false)` to preview a language without saving the preference. Direction and number formatting change immediately. Await `ready()` before reading messages. Register `onChange` to redraw a canvas and call its returned function to stop listening.

## Keep time moving forward

Use `dir()` for text. Keep keyboards, staves, waveforms and time axes left to right, even in Arabic and Urdu. Check `LTR_MUSICAL_RULES.keepLtr` for the full list.

Stellate uses [Mozilla Fluent](https://projectfluent.org/) for messages and the platform's Intl formatters for dates, numbers and lists. The `Units` helpers format labels for display. Store the original numbers in the song.
