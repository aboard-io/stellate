# SPL v2 Language Reference & Toolchain Guide

SPL v2 extends the Stellate Programming Language (`ui/os/core/spl.js`, `ui/os/core/spl-effect.js`) with ergonomic modern language features while preserving **100% backward compatibility** with every existing SPL v1 script and library.

A scan of all 1,332 `.spl` files under `ui/spl/` confirmed **zero** non-string, non-comment conflicts for `|`, `f"`, `export`, `=>`, `..`, and `...`.

---

## 1. Pipe Operator `|`

`|` is left-associative, lower precedence than arithmetic, comparisons, boolean operators, and `??`, and higher precedence than ternary `? :`.

```spl
# Single-argument functions
let x = -4 | abs | sqrt

# Multi-argument calls insert the piped value as the first argument
let notes = [60, 64, 67] | map(n => n + 12) | filter(n => n >= 72)

# Explicit `_` placeholder puts the piped value at any slot
let doubled = [1, 2, 3] | map(_, n => n * 2)

# Namespaced library calls
let pattern = 16 | eu.hits(5, 0)
```

Pipes also work inside `effect ... end` DSP expressions:

```spl
use "dsp" as dsp
effect "DUAL POLE"
  knob CUT1 = 25
  knob CUT2 = 75
  left = left | dsp.onepole(CUT1) | dsp.onepole(CUT2)
  right = right | dsp.onepole(CUT1) | dsp.onepole(CUT2)
end
```

---

## 2. Namespaced Modules & Explicit Exports (`use ... as`, `export`)

```spl
use "euclid"                 # Flat import (backward-compatible)
use "euclid" as eu           # Namespaced map: eu.hits(16, 5)
use "modular/ladder" as ladder   # Nested path (rejects `..` and leading `/`)
```

Libraries may mark their public surface with `export def` or `export dsp`. When a library contains **any** `export`, only exported functions and DSP modules are visible externally; private helpers stay isolated inside the library with zero cross-library collisions. When a library contains no `export`, flat `use` exposes all defs (v1-compatible) and aliased `use ... as` exposes all non-`_` defs.

---

## 3. First-Class Closures, Inline Lambdas & Direct Calls

Top-level restriction on `def` is lifted — nested `def` declarations capture surrounding bindings lexically (including per-iteration bindings inside loops).

```spl
def make_adder(n: num) -> fn
  def add(x: num) -> num
    return n + x
  end
  return add
end

let inc = make_adder(10)
say inc(5)                     # 15

let sq = x => x * x
let add = (a, b) => a + b
let forty_two = () => 42
let fns = [sq, x => x + 1]
say fns[0](6)                  # 36
say call(add, 2, 3)            # 5 (legacy call() stays supported)
```

---

## 4. Default Args, Named Args & Spread (`...`)

```spl
def chord(root: num, quality: str = "MAJ7", inv: num = 0) -> list
  return [root, quality, inv]
end

say chord(60)
say chord(60, inv=1)
say chord(60, inv=2, quality="MIN7")

let xs = [...[1, 2], 12, ...[3, 4]]
let cfg = { ...{ cutoff: 500, res: 0.4 }, cutoff: 900 }
```

---

## 5. Ranges, Destructuring, List Comprehensions & Safe f-strings

```spl
for i in 0..16                 # Exclusive: 0..15
  ...
end
let closed = 0..=4             # Inclusive: [0, 1, 2, 3, 4]

let [head, second, ...rest] = [10, 20, 30, 40]
let { cutoff, res } = { cutoff: 900, res: 0.6 }

let up = [n + 12 for n in [60, 64, 72, 75] if n < 72]

let label = f"Track {i}: {name}"   # Literal braces use {{ and }}
let plain = "Turn {knob} up"       # Plain strings remain untouched!
```

---

## 6. Optional Type Hints & `file:line` Stack Traces

Functions and lambdas accept optional parameter type hints (`num`, `str`, `bool`, `list`, `map`, `fn`, `none`, `any`) and return types (`-> type`). Static mismatches on known literal/inferred types fail early with `TYPE ERROR`.

Runtime errors report exact `file:line` frames in `result.stack` and `result.frames` (preserving `result.error` backward compatibility).

---

## 7. Composable `dsp` Modules & SSA-lite Optimizer

`effect ... end` supports reusable `dsp name(in, p1=def1, ...) ... end` definitions declared inline or imported from a library (`use "dsp" as dsp`). Each call site inlines its body with freshly allocated `state`, `line`, biquad, and SVF registers so chaining `x | ladder(cut1, r1) | ladder(cut2, r2)` creates two completely independent stateful filters.

The showcase library `ui/spl/libraries/dsp.spl` exports:
- `onepole(x, coeff = 0.25)`
- `softsat(x, drive = 1.0)`
- `dcblock(x, coeff = 0.995)`
- `stereoWidth(x, other, width = 1.0)`

Before register allocation, `ssaOptimize` performs:
1. Constant folding and algebraic simplification (`x + 0`, `x * 1`, `x * 0`).
2. Copy propagation for single-def non-rounding `KMOV`.
3. Loop-invariant code motion (auto-lifting pure non-feedback ops out of `SAMPLE ... END` into chunk-rate `pre`).
4. Fixed-point dead-code elimination preserving side effects, state stores, and output writes.

---

## 8. Toolchain (`npm run spl`)

| Command | Purpose |
| --- | --- |
| `npm run spl -- run <file.spl> [--json]` | Run script with `ui/spl/libraries/` loader and print `file:line` traces |
| `npm run spl -- check <file.spl...> [--json]` | Parse, type-check, and compile effects |
| `npm run spl -- fmt <file.spl...> [--write\|--check]` | Canonical idempotent formatter (`S88SplFmt`) |
| `npm run spl -- asm <file.spl> [--json]` | Dump DSP-88 microcode listing, SSA stats, register use, and cycle cost |
| `npm run spl -- migrate <path> [--check\|--diff\|--write]` | AST-aware SPL v1 -> v2 migration codemod |
| `npm run spl -- test [file...]` | Run SPL test suite (default: `tests/spl-v2.test.mjs`) |
| `npm run spl -- lsp` | Launch stdio JSON-RPC 2.0 Language Server (`tools/spl-lsp.mjs`) |

---

## 9. Post-Merge Corpus & Docs Rewrite Checklist

Do **not** bulk-rewrite `ui/spl/` until `feat/spl-v2` is merged to `main`. After merge:

- [ ] Run `node tools/spl-migrate.mjs ui/spl --diff` and review diffs for readability and edge cases.
- [ ] Run `node tools/spl-migrate.mjs ui/spl --write` (in batches by folder: `libraries/`, `effects/`, `examples/`, `lessons/`, `studios/`, `racks/`).
- [ ] Run `node tools/spl-cli.mjs fmt ui/spl --write` if adopting canonical formatting repo-wide.
- [ ] Run `npm run spl:index` and `npm run spl:check`.
- [ ] Run `node tests/spl.test.mjs`, `node tests/spl-v2.test.mjs`, `node tests/doc-spl.test.mjs`, and `node tests/micro.test.mjs`.
- [ ] Update remaining narrative guides (`ui/spl/README.md`, `ui/spl/CONTRIBUTING.md`, `docs/STELLATE88.md` sections 53/54/74) to showcase SPL v2 idioms (`|`, `use ... as`, lambdas, `export dsp`, `f"..."`).
- [ ] Verify VS Code / editor integration against `node tools/spl-cli.mjs lsp` (diagnostics, completion, hover, definition, formatting).
