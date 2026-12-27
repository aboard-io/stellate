# SPL Authoring Guide for LLMs & Tooling

Stellate 88 is programmable end-to-end in **SPL (Stellate Programming Language)**. Every effect, BUILT instrument, interactive studio room, and learning module can be authored as a plain `.spl` file and verified in one command before loading into the machine:

```bash
node tools/spl_verify.mjs path/to/file.spl --json
# With real 48 kHz WAV audition render:
node tools/spl_verify.mjs path/to/file.spl --audition /tmp/out.wav
```

The full machine-readable contract (all 1806 commands, 100 libraries, 66 DSP-88 chip ops, and 50 BUILT instrument parts) lives in [spl-spec.json](spl-spec.json).

---

## Core SPL Syntax Rules

- Comments start with `#`. Header metadata uses `# @title ...`, `# @icon ...`, `# @about ...`.
- Strings use **double quotes only** (`"..."`). No single quotes.
- Variables: `let x = 10`, reassign `x = x + 1`. Reserved keywords and built-in function names cannot be variable names.
- Control flow: `if cond ... else ... end`, `repeat N as i ... end`, `for x in xs as i ... end`, `while cond ... end`, `def f(a, b) ... return ... end`.
- Libraries: `use "instrument"`, `use "room"`, `use "lesson"`, `use "theory"`, `use "euclid"`, `use "cube"`, etc.
- Commands: `command.id arg1=expr arg2=expr` (example: `song.bpm value=120`, `design.instrument inst=i`).

---

## 1. Template: Audio Effect (`effect NAME ... end`)

Limits: **max 16 knobs** (defaults `0..100`, read inside body as `0..1`), **max 8 delay lines**, **max 25.6s total delay**, no `atan2`. Assign `left`/`right` or use `for x in stereo`.

```spl
# @title Warm Chorus
# @insert WARM CHORUS
# @icon fx:ENSEMBLE
# @about Gentle stereo analog chorus with tone control.
effect "WARM CHORUS"
  about "Stereo modulated delay with soft warmth."
  knob RATE = 35
  knob DEPTH = 45
  knob MIX = 50
  control RATE "Rate" exp 0.1 6 "Hz" "LFO modulation speed."
  control DEPTH "Depth" linear 0 100 "%" "Modulation swing."
  control MIX "Mix" linear 0 100 "%" "Wet/dry balance."
  line dL = 0.05
  line dR = 0.05

  let ph = phaseHz(scaled(RATE))
  let mod = sinTurns(ph) * (0.001 + 0.008 * DEPTH)
  let wetL = tap(dL, 0.015 + mod)
  let wetR = tap(dR, 0.015 - mod)
  write(dL, left)
  write(dR, right)
  left = left + (wetL - left) * MIX
  right = right + (wetR - right) * MIX
end
```

---

## 2. Template: BUILT Instrument (`use "instrument"`)

Limits: **max 32 parts**, **max 7 controls**, control names **1–8 chars**, tips **<= 79 chars**, `exp` curves need `lo > 0, hi > 0`.
- **Resonators:** `bar`, `board`, `bolt`, `bore`, `bus`, `drum`, `duct`, `pipe`, `plate`, `plate.free`, `slide`, `string.bridged`, `string.modes`, `string.pickup`, `string.prepared`, `string.tangent`, `string.wave`, `tract`, `tube`
- **Exciters:** `bow`, `ddsp`, `fold`, `folds`, `glottis`, `hammer`, `jet`, `jet.flute`, `lips`, `mallet`, `osc.blep`, `osc.fm`, `osc.noise`, `osc.supersaw`, `player`, `plectrum`, `rattle`, `reed`, `slap`, `tangent`, `wind`
- **Radiators:** `air`, `bell`, `body`, `chorus.ens`, `filter.ladder`, `filter.svf`, `none`, `pickup`, `room`, `shaper.fold`

```spl
use "instrument"
let i = instrument("GLASS BELL")
part(i, "mallet", "mallet", {speed: 4}, ["mass", "K"])
part(i, "bar", "bar", {loss: 0.9996}, [])
excite(i, "mallet", "bar")
play(i, ["mallet"], ["bar"], 0.25, 0.95, 0.08)
control(i, "HARD", "Mallet hardness", 0.5, [move("mallet", "K", 1e7, 1e10, "exp")])
control(i, "RING", "Sustain ring time", 0.6, [move("bar", "loss", 0.998, 0.9999, "linear")])
keys_for(i, 48, 96)
i.gain = 0.35
design.instrument inst=i
```

---

## 3. Template: Interactive Studio Room (`use "room"`)

Valid surfaces: `rack`, `counterpoint`, `band`, `ear`, `mix`, `chords`, `melody`, `form`, `tape`, `dj`, `dnb`, `cube`. Valid studio icons: `studioAcid`, `studioCabinet`, `studioDnb`, `studioEast`, `studioFlask`, `studioFux`, `studioGrains`, `studioLoss`, `studioMelody`, `studioOsc`, `studioPulse`, `studioReel`, `studioTape`, `studioWest`, `studioWest200`.

```spl
# @title Filter Lab
# @icon studioEast
# @about Shape a sawtooth bass with a ladder filter and envelope.
use "room"

let room = {
  title: "FILTER LAB",
  surface: "rack",
  setup: "racks/east-coast",
  track: 1,
  tempo: 108,
  start: [uncable("LADDER IN")],
  knobs: [knobrange("LADDER", "CUTOFF", "Cutoff", 0.5, 32)],
  lesson: [
    step("Connect the filter",
      [cable("MIXER OUT", "LADDER IN"), listen(2000)],
      "Patch MIXER OUT to LADDER IN.",
      patched("MIXER OUT", "LADDER IN"),
      "Audio needs a path through the filter to reach the amplifier."),
    step("Darken the tone",
      [turn("LADDER", "CUTOFF", 2), listen(2000)],
      "Turn CUTOFF below 3 to hear a warm bass.",
      turned("LADDER", "CUTOFF", "below", 3),
      "Lower cutoff removes upper harmonics.")
  ]
}
```

---

## 4. Template: Learning Module (`use "lesson"`)

```spl
use "lesson"
use "theory"

lesson("MINOR TRIADS")
step("Set the tempo")
song.bpm value=100
play("none")

step("Hear a C minor triad")
let chord = [pitch("C4"), pitch("Eb4"), pitch("G4")]
say "Notes: " + str(chord)
play("once")
```

---

## SPL v2 Quick Reference

Full specification and post-merge migration checklist: [SPL-V2.md](../SPL-V2.md).

- **Pipe operator `|`:** `xs | map(n => n + 12) | filter(n => n < 72)` and `x | mod.f(a)` or explicit placeholder `x | map(_, n => n + 1)`. Also works inside `effect ... end`.
- **Namespaced modules & explicit exports:** `use "euclid" as eu`, nested paths `use "modular/ladder" as ladder`, and `export def` / `export dsp` (when any `export` exists, only exported items are visible outside).
- **Closures, lambdas & direct calls:** nested `def`, inline lambdas `x => x * 2`, `(a, b) => a + b`, `() => 42`, and direct calls `fn(x)`, `eu.hits(16, 5)`, `fns[0](v)`.
- **Defaults, named args & spread:** `def chord(root: num, quality: str = "MAJ7", inv: num = 0) -> list`, `chord(60, inv=1)`, `[...a, 12, ...b]`, `{...base, cutoff: 900}`.
- **Ranges, destructuring, comprehensions & f-strings:** `0..16`, `0..=16`, `let [a, b, ...rest] = xs`, `let {cutoff, res} = opts`, `[n + 12 for n in notes if n < 72]`, `f"Track {i}: {name}"`.
- **Composable DSP modules:** `use "dsp" as dsp` with `export dsp` blocks (`onepole`, `softsat`, `dcblock`, `stereoWidth`). Each call site allocates independent stateful registers: `left = left | dsp.onepole(0.1) | dsp.onepole(0.4)`.
- **CLI & Migration:** `npm run spl -- run|check|fmt|asm|migrate|test|lsp`, and `node tools/spl-migrate.mjs <path> --diff` (preview before `--write`).

```spl
use "euclid" as eu
let hits = 0..16 | filter(i => i % 4 == 0)
let msg = f"Hits: {len(hits)}"
say msg
```

---

## Verification Loop for LLMs

1. Write or edit the `.spl` file.
2. Run `node tools/spl_verify.mjs <file.spl> --json` (or `npm run spl -- check <file.spl>`).
3. If `ok` is `false`, inspect `diagnostics` (`line`, `col`, `code`, `message`, `hint`) and `compile.error` / `audio.issues`, fix them, and re-run until `ok: true`.
