# LocaleKit (`locale-kit`) — Layer 0 | Env: node, browser

Fluent i18n (11 locales), localized `Units`, independent note-naming (`letter`, `solfege`, `german`), and RTL/LTR musical timeline rules.

## Import
- Repo: `import * as LocaleKit from './kits/locale-kit/index.mjs'`
- Subpath: `import * as LocaleKit from 'stellate88/locale-kit'`

## API
- **sync:** `t(id, args?)`, `el(node, id, args?)`, `table(factory)`, `onChange(fn)`, `setLang(code, save?)`, `choose(choices)`, `lang()`, `dir()`, `has(id)`, `number`, `date`, `list`, `unit`, `percent`, `formatPitchName(midi, mode?, withOctave?)`
- **async:** `ready()`
- **data:** `locales` (`Record<string, LocaleMeta>`), `missing` (`Map`), `L10n`, `Units`, `MusicLabels`, `NOTE_NAMING_MODES`, `LTR_MUSICAL_RULES`

## Example
```js
import { t, locales, formatPitchName, LTR_MUSICAL_RULES } from './kits/locale-kit/index.mjs';
t('yard-tempo');                     // 'Speed'
Object.keys(locales).length;         // 11 (ar, bn, en, es, fr, hi, id, pt, ru, ur, zh-Hans)
formatPitchName(71, 'german');       // 'H4'
LTR_MUSICAL_RULES.keepLtr;           // ['timeline', 'piano-roll', ...]
```

## Invariants
- Zero static `node:*` imports; wraps `ui/lib/l10n/index.js` and `ui/music-labels.js` via browser+Node ESM side-effect imports.
- Never sets `globalThis.S88`.
- Note naming (`letter` / `solfege` / `german`) is independent of UI locale; musical timelines and staves stay `ltr` even under `ar` / `ur`.
