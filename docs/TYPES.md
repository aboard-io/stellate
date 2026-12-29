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
  check proves both sides equal (see [SDK kits](#sdk-kits)).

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

**Machine check:** `npm run typecheck` (`tools/typecheck.mjs`) counts every
`any` token in code, JSDoc, and `.d.ts` files. Any new file with `any`, or any
ledger file whose `any` count rises, fails the gate.

### 2. No casts that a guard can replace; no non-null cast shortcuts

Do not use `/** @type {T} */ (x)` or `!` to strip `null`/`undefined` or force an
unproven shape. Branch on the real condition so runtime and type agree.

Bad (`ui/os/core/commands.js`):

```js
A.clone = (/** @type {any} */ o) => JSON.parse(JSON.stringify(o));
```

Good (`kits/shared/validate.mjs`):

```js
/** @param {unknown} v @returns {v is Record<string, unknown>} */
export function isRecord(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
```

**Machine check:** `strictNullChecks`, `noUncheckedIndexedAccess`, and
`tools/typecheck.mjs` disallow `!` non-null assertions in `.d.ts` and track
unchecked casts during review.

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
outside designated refusal test files (`tests/*consumer*.mts`,
`tests/*refusal*.mts`).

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

Good (`ui/types/units.d.ts`):

```ts
declare const brand: unique symbol;
type Brand<T, Name extends string> = T & { readonly [brand]: Name };
type Hz = Brand<number, 'Hz'>;
type Decibels = Brand<number, 'Decibels'>;
type LinearGain = Brand<number, 'LinearGain'>;
```

**Machine check:** Branded types are enforced by `tsc` under `strict: true`
across all `.d.ts` and JSDoc consumers (`npm run typecheck`).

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

Every kit under `kits/` is held to the full standard with no exceptions:

1. **Bidirectional `.mjs` / `.d.ts` proof:** `tools/kits-parity.mjs` (run by
   `npm run kits:check`) typechecks every kit `.mjs` implementation directly
   under full strictness and proves both `Impl -> Decl` and `Decl -> Impl`
   assignability for every export, parameter, and return type.
2. **Clean public surface:** Zero `any`, zero `Function`, zero loose `object`,
   and no bare `Record<string, unknown>` where a shape is known, including
   re-exported Stellate libraries (`ui/lib/music`, `ui/lib/ops`,
   `ui/lib/audio-visuals`, `ui/lib/plain`).
3. **Compiler refusal & consumer proofs:** `tests/kits-consumer.mts` compiles
   with `@ts-expect-error` refusal cases under both `NodeNext` and `Bundler`
   module resolution with `skipLibCheck: false`, alongside a strict plain JS
   consumer (`tests/kits-consumer-js.mjs`).
4. **Handbook examples compiled:** Every JS/TS code fence in `kits/*/SKILL.md`
   and `docs/handbook/*.md` is extracted and compiled by `tsc` with generics
   inferred without explicit type arguments (`npm run kits:check`).
5. **Runtime boundary hardening:** Typed errors (`code`, `path`, plain
   sentence), no half-made objects, defensive copies or deep freezes, typed
   disposal, and property tests with adversarial inputs.
6. **Package boundaries:** `package.json` `exports` entries, per-kit
   `package.json`, acyclic DAG, and zero undeclared dependencies across both
   `.mjs` and `.d.ts` (`npm run kits:check`).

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

## The gate and migration order

One command checks the whole repository:

```sh
npm run typecheck
```

`tools/typecheck.mjs` runs all strict projects (`kits`, `ui`, `worklet`,
`workers`, `tools`, `tests`) under the full flag set and compares per-file
diagnostics, `any` counts, and suppression directives against
`tools/types-ledger.json`:

- Every file not listed in `tools/types-ledger.json` must have **0 errors**,
  **0 `any`**, and **0 `@ts-nocheck`/`@ts-ignore`**.
- Every listed file may only **decrease** its error and `any` counts.
- Any new file must meet the standard on day one.

### Order for folders touched by other branches

The following folders are untouched in this rollout because other active
branches edit them; they follow in dependency order once merged:

1. `ui/os/doc/` (song schema, ops, store, edits — foundation for all commands)
2. `ui/os/core/spl*.js` (SPL parser, bands, effect compiler, test runner)
3. `ui/os/app/` (command handlers, derived from command schemas)
4. `ui/os/export/` (export serializers and encoders)
5. `ui/worklet.js`, `ui/bridge.js`, `ui/web-backend.js`, `ui/n9-pack.js`
   (engine transport and typed postMessage boundaries)
6. `ui/daw*.js`, `ui/room-score.js`, `gm-table.js` (top-level DAW views and
   score engraving)
