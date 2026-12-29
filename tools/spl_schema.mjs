#!/usr/bin/env node
// STELLATE 88 SPL Schema & LLM Authoring Guide Generator
// Introspects the live codebase (SPL core, DSP-88 effect ops, Instrument.h parts, SPL libraries, commands, icons)
// and writes:
//   kits/spl-kit/spec.json     — Machine-readable specification for LLM agents & IDEs
//   docs/llm/SPL-LLM-GUIDE.md  — Concise authoring guide + verified templates for effects, instruments, studios, lessons
//
// Usage: node tools/spl_schema.mjs [--check]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYWORDS, BLOCK_KEYWORDS, BUILTIN_FUNCS } from './spl/lexer.mjs';
import { loadProjectContext } from './spl/analyzer.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPEC_PATH = path.join(ROOT, 'kits/spl-kit/spec.json');
const GUIDE_PATH = path.join(ROOT, 'docs/llm/SPL-LLM-GUIDE.md');

export function buildSpec() {
  const ctx = loadProjectContext(ROOT);

  const libraries = {};
  for (const [name, info] of [...ctx.libs.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    libraries[name] = {
      uses: info.uses,
      exports: [...info.exports].sort(),
    };
  }

  const commands = {};
  for (const [id, info] of [...ctx.commands.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    commands[id] = info.args;
  }

  return {
    schemaVersion: 1,
    language: 'SPL (Stellate Programming Language)',
    keywords: [...KEYWORDS].sort(),
    blockKeywords: [...BLOCK_KEYWORDS].sort(),
    builtinFunctions: [...BUILTIN_FUNCS].sort(),
    domains: {
      effect: {
        description: 'Sample-rate stereo audio effect compiled to DSP-88 microcode.',
        limits: { maxKnobs: 16, maxDelayLines: 8, maxDelaySeconds: 25.6 },
        builtins: ['left', 'right', 'stereo', 'sr', 'bpm', 'pos', 'trackNote', 'trackGate', 'trackVelocity'],
        scales: ['linear', 'exp', 'choice', 'steps', 'powers'],
        chipOps: [...ctx.effectOps].sort(),
        disallowed: ['atan2'],
      },
      instrument: {
        description: 'Physical/electronic port-network instrument for the Universal Instrument (BUILT).',
        library: 'instrument',
        applyCommand: 'design.instrument',
        limits: { maxParts: 32, maxControls: 7, maxControlNameLen: 8, maxTipLen: 79 },
        parts: {
          resonators: [...ctx.instrumentParts.resonators].sort(),
          exciters: [...ctx.instrumentParts.exciters].sort(),
          radiators: [...ctx.instrumentParts.radiators].sort(),
        },
        joinHelpers: ['excite', 'between', 'tie', 'chest', 'unison', 'bridge', 'radiate'],
        controlHelpers: ['play', 'control', 'move', 'shape', 'lane', 'shapes', 'keys_for'],
      },
      studio: {
        description: 'Interactive curated studio room with surface, knobs, and flowing step-by-step lesson.',
        library: 'room',
        requiredMeta: ['@title', '@icon', '@about'],
        requiredFields: ['title', 'surface', 'lesson'],
        surfaces: ['rack', 'counterpoint', 'band', 'ear', 'mix', 'chords', 'melody', 'form', 'tape', 'dj', 'dnb'],
        helpers: [...(ctx.libs.get('room')?.exports || [])].sort(),
      },
      lesson: {
        description: 'Console-run interactive learning module split into undoable steps.',
        library: 'lesson',
        helpers: [...(ctx.libs.get('lesson')?.exports || [])].sort(),
      },
    },
    libraries,
    commands,
    iconsCount: ctx.icons.size,
    studioIcons: [...ctx.icons].filter(k => k.startsWith('studio')).sort(),
    effectIcons: [...ctx.icons].filter(k => k.startsWith('fx:')).sort(),
  };
}

export function buildGuide(spec) {
  return `# SPL Authoring Guide for LLMs & Tooling

Use SPL (Stellate Programming Language) to write effects, BUILT instruments, studios and lessons. Check each file from the repository root before loading it.

\`\`\`bash
node tools/spl_verify.mjs path/to/file.spl --json
# Render a 48 kHz test signal through a DSP-88 effect.
node tools/spl_verify.mjs path/to/effect.spl --audition /tmp/out.wav
\`\`\`

For a native effect such as MODLAB, SPL defines the controls and the engine renders the sound. The verifier checks the control definitions and returns \`audio: null\`. Audition these effects in the workstation.

The full machine-readable contract (all ${Object.keys(spec.commands).length} commands, ${Object.keys(spec.libraries).length} libraries, ${spec.domains.effect.chipOps.length} DSP-88 chip ops, and ${spec.domains.instrument.parts.resonators.length + spec.domains.instrument.parts.exciters.length + spec.domains.instrument.parts.radiators.length} BUILT instrument parts) lives in [the SPL kit specification](../../kits/spl-kit/spec.json).

---

## Core SPL Syntax Rules

- Comments start with \`#\`. Header metadata uses \`# @title ...\`, \`# @icon ...\`, \`# @about ...\`.
- Strings use **double quotes only** (\`"..."\`). No single quotes.
- Variables: \`let x = 10\`, reassign \`x = x + 1\`. Reserved keywords and built-in function names cannot be variable names.
- Control flow: \`if cond ... else ... end\`, \`for i in 0..N ... end\`, \`for x in xs as i ... end\`, \`while cond ... end\`, \`def f(a, b) ... return ... end\`.
- Libraries: \`use "instrument"\`, \`use "room"\`, \`use "lesson"\`, \`use "theory"\`, \`use "euclid"\`, \`use "cube"\`, etc.
- Commands: \`command.id arg1=expr arg2=expr\` (example: \`song.bpm value=120\`, \`design.instrument instrument=i\`).

---

## 1. Template: Audio Effect (\`effect NAME ... end\`)

DSP-88 programs support **up to 16 knobs** (defaults \`0..100\`, read inside body as \`0..1\`), **max 8 delay lines**, **max 25.6s total delay**, no \`atan2\`. Assign \`left\`/\`right\` or use \`for x in stereo\`.

\`\`\`spl
# @title Warm Chorus
# @insert WARM CHORUS
# @icon fx:MODLAB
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
\`\`\`

---

## 2. Template: BUILT Instrument (\`use "instrument"\`)

Limits: **max 32 parts**, **max 7 controls**, control names **1–8 chars**, tips **<= 79 chars**, \`exp\` curves need \`lo > 0, hi > 0\`.
- **Resonators:** ${spec.domains.instrument.parts.resonators.map(x => `\`${x}\``).join(', ')}
- **Exciters:** ${spec.domains.instrument.parts.exciters.map(x => `\`${x}\``).join(', ')}
- **Radiators:** ${spec.domains.instrument.parts.radiators.map(x => `\`${x}\``).join(', ')}

\`\`\`spl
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
design.instrument instrument=i
\`\`\`

---

## 3. Template: Interactive Studio Room (\`use "room"\`)

Valid surfaces: ${spec.domains.studio.surfaces.map(x => `\`${x}\``).join(', ')}. Valid studio icons: ${spec.studioIcons.map(x => `\`${x}\``).join(', ')}.

\`\`\`spl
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
\`\`\`

---

## 4. Template: Learning Module (\`use "lesson"\`)

\`\`\`spl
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
\`\`\`

---

## SPL v2 Quick Reference

What the language is and why: [SPL.md](../SPL.md).

- **Pipe operator \`|\`:** \`xs | map(n => n + 12) | filter(n => n < 72)\` and \`x | mod.f(a)\` or explicit placeholder \`x | map(_, n => n + 1)\`. Also works inside \`effect ... end\`.
- **Namespaced modules & explicit exports:** \`use "euclid" as eu\`, nested paths \`use "modular/ladder" as ladder\`, and \`export def\` / \`export dsp\` (when any \`export\` exists, only exported items are visible outside).
- **Closures, lambdas & direct calls:** nested \`def\`, inline lambdas \`x => x * 2\`, \`(a, b) => a + b\`, \`() => 42\`, and direct calls \`fn(x)\`, \`eu.hits(16, 5)\`, \`fns[0](v)\`.
- **Defaults, named args & spread:** \`def chord(root: num, quality: str = "MAJ7", inv: num = 0) -> list\`, \`chord(60, inv=1)\`, \`[...a, 12, ...b]\`, \`{...base, cutoff: 900}\`.
- **Ranges, destructuring, comprehensions & f-strings:** \`0..16\`, \`0..16 by 2\`, \`let [a, b, ...rest] = xs\`, \`let {cutoff, res} = opts\`, \`[n + 12 for n in notes if n < 72]\`, \`f"Track {i}: {name}"\`.
- **Composable DSP modules:** \`use "dsp" as dsp\` with \`export dsp\` blocks (\`onepole\`, \`softsat\`, \`dcblock\`, \`stereoWidth\`). Each call site allocates independent stateful registers: \`left = left | dsp.onepole(0.1) | dsp.onepole(0.4)\`.
- **CLI:** \`npm run spl -- run|check|fmt|asm|one|test|lsp\`.

\`\`\`spl
use "euclid" as eu
let hits = 0..16 | filter(i => i % 4 == 0)
let msg = f"Hits: {len(hits)}"
say msg
\`\`\`

---

## Verification Loop for LLMs

1. Write or edit the \`.spl\` file.
2. Run \`node tools/spl_verify.mjs <file.spl> --json\` (or \`npm run spl -- check <file.spl>\`).
3. If \`ok\` is \`false\`, inspect \`diagnostics\` (\`line\`, \`col\`, \`code\`, \`message\`, \`hint\`) and \`compile.error\` / \`audio.issues\`, fix them, and re-run until \`ok: true\`.
`;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const spec = buildSpec();
  const specJson = JSON.stringify(spec, null, 2) + '\n';
  const guideMd = buildGuide(spec);

  if (process.argv.includes('--check')) {
    const curSpec = fs.existsSync(SPEC_PATH) ? fs.readFileSync(SPEC_PATH, 'utf8') : '';
    const curGuide = fs.existsSync(GUIDE_PATH) ? fs.readFileSync(GUIDE_PATH, 'utf8') : '';
    if (curSpec !== specJson || curGuide !== guideMd) {
      console.error('kits/spl-kit/spec.json or docs/llm/SPL-LLM-GUIDE.md is stale. Run: node tools/spl_schema.mjs');
      process.exit(1);
    }
    console.log('SPL LLM schema and guide are up to date.');
  } else {
    fs.mkdirSync(path.dirname(SPEC_PATH), { recursive: true });
    fs.mkdirSync(path.dirname(GUIDE_PATH), { recursive: true });
    fs.writeFileSync(SPEC_PATH, specJson);
    fs.writeFileSync(GUIDE_PATH, guideMd);
    console.log(`Wrote ${path.relative(ROOT, SPEC_PATH)} (${(specJson.length / 1024).toFixed(1)} KB) and ${path.relative(ROOT, GUIDE_PATH)} (${(guideMd.length / 1024).toFixed(1)} KB)`);
  }
}
