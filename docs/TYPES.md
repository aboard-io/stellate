# Type safety standard

Type safety is a contract checked by machine on every change, not a hint for
editors. Behavior never changes to satisfy the checker: not one sound, not one
byte of a song file.

## Why JavaScript with JSDoc and `.d.ts`

The page (`ui/index.html`) has no build step. Files run as written in the
browser, in the plug-in, and in Node. Therefore source files stay plain
JavaScript (`.js` / `.mjs`), typed with JSDoc comments and checked by
TypeScript (`tsc`) with sibling `.d.ts` files where a public contract is
exported.

What this gives up compared to `.ts` files:

- No inline `satisfies` operator (use a helper function or `@type` binding).
- No TypeScript parameter properties or `private`/`protected`/`override`
  modifiers (use standard JS `#private` fields).
- No runtime `enum` (use `Object.freeze([...])` tuples and literal unions).
- Type assertions require noisy `/** @type {T} */ (expr)` comments rather than
  `as T`.
- Sibling `.d.ts` files can drift from `.mjs` implementations unless a machine
  check compares the two (see [SDK kits](#sdk-kits)).

JSDoc comments add almost nothing to shipped size: `tools/targets/slim.mjs`
strips comments when measuring startup bytes (`tests/later.test.mjs`).

## Compiler flags

Every target at the standard must pass with zero errors under:

| Flag | Setting | Machine check |
| --- | --- | --- |
| `strict` | `true` | `npm run typecheck` |
| `noUncheckedIndexedAccess` | `true` | `npm run typecheck` |
| `exactOptionalPropertyTypes` | `true` | `npm run typecheck` |
| `noImplicitReturns` | `true` | `npm run typecheck` |
| `noFallthroughCasesInSwitch` | `true` | `npm run typecheck` |
| `noUnusedLocals` | `true` | `npm run typecheck` |
| `noUnusedParameters` | `true` | `npm run typecheck` |
| `useUnknownInCatchVariables` | `true` | `npm run typecheck` |
| `skipLibCheck` | `false` (for our own `.d.ts`) | `npm run typecheck`, `npm run kits:check` |
| `noPropertyAccessFromIndexSignature` | `true` in `kits/`; `false` in legacy `ui/` | `npm run kits:check` |

### Judgment on `noPropertyAccessFromIndexSignature`

On the existing strict 106 files in `ui/`, enabling
`noPropertyAccessFromIndexSignature` triggers 5,268 errors, nearly all on open
song bags and command argument records where dot access is idiomatic JS. Turning
it on there encourages mechanical `a['x']` rewrites instead of replacing open
index signatures with named interfaces.

The rule is therefore split:

- **Enabled in `kits/`** (`tsconfig.kits.json` and kit implementation checks),
  where public APIs must use explicit interfaces or `Map`, not open index
  signatures.
- **Off in legacy `ui/`**, paired with the rule below: replace index signatures
  with named fields instead of working around them with bracket syntax.

## Rules

### 1. No `any`; narrow `unknown` at the edge

`any` disables checking for every caller downstream. Use `unknown` when a value
is not yet validated, then narrow it with a type guard.

Bad (`kits/audio-kit/hosts.d.ts`, before):

```ts
export declare function createMockHost(
  handlers?: Record<string, (...args: any[]) => unknown>,
): AudioHost;
```

Good (`kits/audio-kit/hosts.d.ts`):

```ts
export declare function createMockHost(
  handlers?: Readonly<Record<string, (...args: readonly unknown[]) => unknown>>,
): AudioHost;
```

The parser counts explicit `any` and JSDoc wildcards in types. Compiler
diagnostics cover implicit parameters. Inferred values from legacy globals,
`JSON.parse` and dependencies still need review.

### 2. No casts that a guard can replace; no non-null cast shortcuts

Do not use `/** @type {T} */ (x)` or `!` to strip `null`/`undefined` or force an
unproven shape. Branch on the real condition so runtime and type agree.

Bad (`ui/os/core/commands.js`):

```js
A.clone = (/** @type {any} */ o) => JSON.parse(JSON.stringify(o));
```

Narrow to the fields the caller actually needs.

```js
/** @param {unknown} v @returns {v is { id: string }} */
function hasId(v) {
  return typeof v === 'object' && v !== null && 'id' in v && typeof v.id === 'string';
}
```

`tools/type-policy.mjs` parses changed files (and every file under `kits/`
unconditionally). It rejects assertions, including casts through `unknown`,
JSDoc expression casts, non-null assertions, bare `Function`, and open
unknown-record types (`Record<string, unknown>`, `Record<PropertyKey, unknown>`,
and `{ [key: string]: unknown }`). Use `as const` for literals. Existing
exceptions outside `kits/` are compared by path and occurrence. Predicates that
claim too much and changes to the value behind an old cast still need review.

### 3. No `@ts-ignore` or `@ts-nocheck`; `@ts-expect-error` only in refusal tests

Suppressing a file or line hides real crashes (such as missing names or wrong
argument counts). `@ts-expect-error` is permitted only in refusal tests that
prove the compiler rejects bad calls.

Bad (`ui/generators/core.js`, before):

```js
// @ts-nocheck
```

Good (`tests/kits-consumer.mts`):

```ts
// @ts-expect-error The template can be absent.
RoomKit.templateToSpl(room);
```

**Machine check:** `tools/typecheck.mjs` fails on any `@ts-ignore` or
`@ts-nocheck` outside the shrinking ledger, and fails on `@ts-expect-error`
outside `tests/kits-consumer.mts`.

### 4. Distinct branded types for units that cannot mix

Plain `number` lets a caller pass a bar where a step is expected, a MIDI note
where Hz is expected, or dB where linear gain is expected. Use distinct branded
types (`ui/types/units.d.ts` and `kits/shared/units.d.ts`) at module boundaries
where mixing two numbers is a real fault:

- `TrackIndex` (zero-based track index)
- `PatternId` (pattern index or id on a track)
- `Step` (pattern step index)
- `Tick` (sequencer tick)
- `Beat` (musical beat)
- `Bar` (musical bar)
- `SampleFrame` (audio sample frame count or offset)
- `Seconds` (duration or timestamp in seconds)
- `Hz` (frequency in cycles per second)
- `MidiNoteNumber` (integer MIDI note 0..127)
- `Cents` (pitch interval in hundredths of a semitone)
- `Decibels` (logarithmic level in dB / dBFS)
- `LinearGain` (linear amplitude multiplier, 0 = silence, 1 = unity)
- `StoredPitch` (pitch stored in a note or pattern before transposition)
- `HeardPitch` (sounding pitch after tuning, transpose, or key map)

Bad (`kits/room-kit/acoustics.mjs`, unbranded):

```js
// Both arguments are bare numbers: swapping lean and metres compiles silently.
export function micProximity(lean, metres, freqHz = 100) { /* ... */ }
```

Use the checked constructors exported from `stellate88/kits`.

```ts
import { AudioKit, trackIndex, midiNote } from 'stellate88/kits'

const engine = AudioKit.createAudioEngine(AudioKit.createMockHost())
await engine.noteOn(trackIndex(0), midiNote(60))
engine.dispose()
```

The page and SDK use the same brand symbol. At compatibility boundaries,
`Input<U>` accepts a bare number or the matching brand. Arithmetic erases
the brand. JavaScript can check the range of a number but cannot tell which
unit the caller intended.

### 5. Discriminated unions and exhaustive switches

Tell union variants apart with one literal discriminant field (such as `t`,
`op`, or `kind`) and handle every case in an exhaustive `switch` ending in an
`assertNever` check.

Bad (`ui/os/doc/schema.js`, stringly typed checks without exhaustiveness):

```js
if (node.t === 'int') { /* ... */ }
else if (node.t === 'num') { /* ... */ }
```

Good (`ui/lib/ops/index.d.ts`):

```ts
export type DocOp =
  | { readonly op: 'set'; readonly path: JsonPath; readonly value: JsonValue }
  | { readonly op: 'splice'; readonly path: JsonPath; readonly at: number; readonly n: number; readonly items?: readonly JsonValue[] }
  | { readonly op: 'move'; readonly path: JsonPath; readonly at: number; readonly n: number; readonly to: number };
```

With an exhaustive helper:

```js
/** @param {never} value @returns {never} */
function assertNever(value) {
  throw new Error('Unhandled case: ' + String(value));
}
```

**Machine check:** `noImplicitReturns: true`, `noFallthroughCasesInSwitch: true`,
and `assertNever(x)` fail `tsc` whenever a new variant is added without handling
it.

### 6. `readonly` for what is not one's own

Mark borrowed inputs and public constants `readonly` / `ReadonlyArray<T>`.
Every public function must either return a frozen value or a fresh copy so
mutating the return value cannot corrupt internal state, and document which one
in TSDoc.

Bad (`kits/effect-kit/index.mjs`, before):

```js
// EFFECT_LABS[0] and EFFECT_LABS[0].front were mutable arrays/objects.
export const EFFECT_LABS = Object.freeze([
  { id: 'fuzzlab', name: 'Fuzzlab', front: ['Drive', 'Tone', 'Bite', 'Touch', 'Mix'], about: '...' },
]);
```

Good (`kits/effect-kit/index.mjs`):

```js
export const EFFECT_LABS = Object.freeze([
  Object.freeze({
    id: 'fuzzlab',
    name: 'Fuzzlab',
    front: Object.freeze(['Drive', 'Tone', 'Bite', 'Touch', 'Mix']),
    about: '...',
  }),
]);
```

**Machine check:** `tsc` checks `readonly` types; `tests/kits-property.test.mjs`
verifies freezing and defensive copies at runtime.

### 7. Single source of truth for schemas, commands, SPL, and messages

Types and runtime validators must come from one definition so they cannot drift:

- **Commands:** Argument types come from the command's declared `args` / JSON
  Schema `input` descriptor (`ui/os/core/commands.js`, `kits/command-kit`).
- **Song schema:** `ui/os/doc/schema.js` defines every field's type, bounds, and
  default; `ui/types/model.d.ts` mirrors those exact shapes and `tests/ui/kernel.js`
  checks parity with C++ `Model.cpp`.
- **SPL kinds:** `ui/os/core/spl.js` and `kits/spl-kit/spec.json` define valid
  domains, commands, and kinds.
- **Page, worker, and worklet messages:** Every `postMessage` channel defines a
  discriminated union of request and response records (`ui/types/worklet.d.ts`
  and worker type files) validated at the `onmessage` boundary.

Bad (`ui/types/app-b.d.ts`, before):

```ts
// Broken hand-written path hidden by skipLibCheck: true
reachOf(p: any, id: string): { routes: import('../os/core/schema.js').Route[]; lo: number; hi: number };
```

Good (`ui/types/app-b.d.ts`):

```ts
reachOf(p: Patch, id: string): { routes: Route[]; lo: number; hi: number };
```

**Machine check:** `skipLibCheck: false`, `node tools/instructions.mjs`,
`node tools/os_packages.mjs --check`, and `npm run kits:check`.

### 8. External data is `unknown` until parsed

Anything arriving from files, network, storage, URLs, MIDI, `postMessage`, or a
plug-in host starts as `unknown`. A single parser validates shape, range, and
brand before returning a typed value. On invalid input, throw a typed error
carrying `code`, `path`, and a plain sentence, and never leave a half-made
object behind.

Bad (`kits/music-kit/index.mjs`, before):

```js
export function transposeNotes(notes, semitones) {
  const d = Math.round(Number(semitones) || 0);
  return (notes || []).map(note => ({ ...note, n: Math.max(0, Math.min(127, Math.round(note.n + d))) }));
}
```

Good (`kits/music-kit/index.mjs`):

```js
// Validates array (rejects sparse arrays, non-arrays), finite semitones, and every note
// before returning a fresh copied array; throws KitTypeError / KitRangeError with code & path.
```

**Machine check:** `useUnknownInCatchVariables: true`, `strict: true`, and
property tests in `tests/kits-property.test.mjs` with `NaN`, `-0`, `Infinity`,
huge numbers, sparse arrays, `__proto__`, frozen values, cycles, and wrong
brands.

## SDK kits

Run `npm run kits:check` for all 17 kits.

- The parity tool separates implementations from declarations, checks both
  directions of assignment and compares parameter tuples, results and
  result keys per export. Assignment alone accepts invented optional
  arguments. A regression test plants that exact fault.
- Music, Ops and Audio Visuals depend on page globals. The tool loads these
  libraries and checks required members, functions and arrays one level
  deep. Tests exercise return values. Shared annotations, generic overloads
  and third-party types such as command-graph still need independent review.
- Consumers compile with NodeNext, Bundler and strict checkJs. The handbook
  check compiles examples with relative or `stellate88/` imports under
  `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and
  `noPropertyAccessFromIndexSignature`.
- The manifest and export checks verify paths and dependencies inside the
  checkout. `tests/kit-install.test.mjs` packs every kit (all 17, via
  `tools/kits-pack.mjs`), installs each alone offline in an empty folder, and
  exercises the installed package from both plain JS and strict TypeScript
  with `@ts-expect-error` refusal checks.

## C++ equal standard (for later)

The C++ engine (`src/stellate88`, `src/vse88`, `src/host`) follows an equal
standard, tracked separately from this JS/TS rollout:

- **`enum class` everywhere** for opcodes, modes, voice kinds, and error codes;
  no bare `int` tags or unscoped `enum`.
- **No implicit narrowing:** compile with `-Wall -Wextra -Wconversion` (working
  toward removing `-Wno-sign-conversion` on engine targets and extending
  `-Wconversion` to all test targets in `CMakeLists.txt`).
- **`[[nodiscard]]`** on pure queries, verifiers, parsers, and error-returning
  functions.
- **Spans for buffers:** pass non-owning typed views (`std::span` in C++20 or a
  small `Span<T>` / `Span<const T>` in C++17) instead of raw `(float*, int)`
  pointer-and-length pairs.

## What the type check covers

`npm run typecheck` compares the Git inventory, including nonignored new
files, to the compiler's actual file lists. New paths, including renames,
need a project and a clean result. Unchanged vendor bundles and unowned
legacy scripts remain outside the rollout. The worklet has a separate
strict project for the additional flags. Kit implementations have their
own project. Declarations are checked across compilation contexts.

The ledger limits diagnostics, explicit `any` and suppressions per path.
Files under `kits/` are locked unconditionally at zero assertions, zero open
unknown-record types, zero `any`, and zero suppressions.
Run `node tools/typecheck.mjs --write` to record decreases after a clean
check. Neither hand edits nor the writer can increase the ceilings from
HEAD or the review base. Set `TYPES_BASE` in CI to a trusted commit with
a ledger. Locally the default uses the merge base with trunk once available,
then the policy's introduction commit, then HEAD during bootstrap. A changed
baseline cannot police itself. Trading one diagnostic for another in the
same legacy ledger file can still escape a count check until that file reaches
zero.

## Review measurements

Compared with trunk `1d7d4716e` using separate Node processes. SHA-256
matched for every case below after restoring Chandelier's numeric IDs.

- 540 genres at seeds 1, 17 and 88, hashing the UTF-8 bytes of
  `JSON.stringify(band().build(null, { genre, seed }))`.
- Raw 96 × 54 RGB outputs of `S88Signal.draw` at frames 0, 1, 4, 15,
  73 and 802 with TURN 56, GAIN 90 and HUE equal to frame modulo 100.
- Default geometry from `tests/table/drawn.mjs` for 193 things,
  31 serialized classic panel definitions and 1,081 HUD layouts at
  1440 × 900 and 390 × 844. These check structure. Browser rasterization
  still needs a working browser.

Node 24.22.1 medians in nanoseconds per call across nine batches, comparing
branch HEAD before repair with the repaired code. These are local timings.

| Operation | Calls per batch | Before | After |
| --- | ---: | ---: | ---: |
| Stereo meter, 128 sine samples | 100,000 | 217.6 | 225.0 |
| Video frame dispatch to a no-op host | 1,000,000 | 7.0 | 7.2 |
| Drawn LFO, shape 11, 64 steps | 40,000 | 685.3 | 432.1 |

Validation runs per buffer, frame request or preview evaluation. The LFO
now checks the steps without allocating a mapped array. No SDK validator
was added to the audio worklet. Dispatch timings exclude drawing and DSP.

## Next wave

Estimated faults found per hour, prioritizing persisted state, shared
boundaries and inexpensive reproductions. Refresh folder totals with
`node tools/typecheck.mjs --summary`.

1. `ui/os/doc` and `ui/os/core` first. Test schema defaults, undo,
   splice paths and SPL parsing together.
2. `ui/os/app` command handlers. Derive arguments from command schemas.
3. Transport, worklet, workers and `ui/os/host`. Check message order,
   missing replies, frame counts and teardown.
4. `ui/os/export`, then `ui/lib`. Round-trip files and installed SDK calls.
5. `ui/room` and top-level DAW, rack, tape and drone views. Model mount,
   selection and disposal states.
6. `ui/kit`, `ui/os/music`, `ui/os/video`, `ui/library-kinds`,
   `ui/synthbook` and `ui/tutorials`. Check controls and page globals.
7. `ui/table/things`. Correct shared part definitions before individual
   drawings. Repeated diagnostics inflate the count here.
8. Remaining tools and tests. Tighten fixtures alongside each earlier wave.

The following targets group property diagnostics from the strict UI build
by receiver shape, excluding generic DOM, empty and `never` receivers.
Names describe proposed types unless already declared. Counts estimate
reach and may include real missing properties that require code changes.

| Type target | First location to inspect | Diagnostics |
| --- | --- | ---: |
| Table part transform | `things/accordion/look.js`, tip, roll, size | 705 |
| Drone voice registry | `drone-voices.js`, modules and inserts | 266 |
| Tape room state | `tape-room.js`, table, path and clock | 215 |
| Table contact | `table/things`, channel, note, loss and slot | 212 |
| Rack studio state | `rack-studio.js`, tab and rack | 167 |
| S88DroneVoicesApi | `drone-lab.js` consumers | 147 |
| Drone machine state | `drone-machine.js`, API, box and canvas | 136 |
| Drone scope wheel | `drone-machine.js`, wave and angle | 93 |
| Drone lab controller | `drone-lab.js`, run, busy and page | 91 |
| Table piece union | `things/floor-tom/look.js`, axis and motion | 70 |
