# Gaps to close

What the last round of work left open, by area. Each line is a job: what is missing, where it lives, what closes it.
Struck from here when it lands (and the spec says so). Written 2026-12-12.

## Timing and latency

- ~~**Delay compensation, the rest of the machine.** PDC (Pdc.h, Engine::pdcPlan) lines up the mix and shifts the
  video. Still late or early by the PDC delay: the metronome click, AUDIO track recording (section 44), MIDI out
  against the delayed audio, the HI-RES transport and ARRANGE playhead, the meters. Close: each reads `M.lateSteps`
  or the engine's total and shifts by it; a test per path.~~ Done (69.5)
- ~~**The looper and the interface's round trip.** A loop sits late by the audio interface's input+output latency.
  Close: read the host's/browser's reported input latency (AudioContext.baseLatency, outputLatency; the plugin's
  host values) and record that much earlier; a setting to trim it by hand.~~ Done (61.5; the plugin has no device
  latency to read: TRIM by hand there)
- ~~**A program's own delay is not compensated.** LOOK COMP plays its track LOOK late through a line; PDC counted only
  an IFFT's frame. Close: a program declares its delay (fixed, or along a knob), verified, counted in
  `microLatency`.~~ Done (69.1: `late`; LOOK COMP declares P4). ~~A design made on the DESIGN page could not declare
  one.~~ Done (69.1: LATENCY, the design's header)
- ~~**The looper's input is not heard through the machine** (no monitoring). Close: a MONITOR switch that sends the
  input to the selected loop's route, with PDC.~~ Done (61.5)
- ~~**Loops are not in the song or the plugin's state until KEEP.** Close: loops saved with the song (as takes) and in
  the plugin state; KEEP stays the way to make one a clip.~~ Done (61.5)
- ~~**The looper has one layer of undo.** Close: a short stack (8 layers) within the memory budget.~~ Done (61.5)

## MIDI

- ~~**The native machine (IO-88) sends no MIDI out.** Close: MidiOut's events to the native host's MIDI ports.~~ Done
  (60.6: the ring and its stamps built and tested; the CoreMIDI side written, not compiled here, no SDL3 or Mac)
- ~~**No channel or poly pressure out.** Close: send both from the tracks' pressure and the zones.~~ Done (60)
- ~~**The zones' keys are not forwarded as played**, only the tracks' notes. Close: a THRU per zone.~~ Done (60)
- ~~**MIDI clock in works in the browser only.** The plugin follows its host. Close: decide whether the native
  machine follows MIDI clock (it should), and wire it.~~ Done (60.4: the engine reads it; the native build itself not
  compiled here, no SDL3 on Linux)
- ~~**A negative per-port offset is treated as 0 in the plugin.** Close: delay everything else instead.~~ Done (60)
- **The plugin builds of MIDI out, PDC and FM were never compiled** (the plugin targets do not configure on Linux).
  Close: build and run them on a Mac or Windows host; fix what breaks.

## FM (FM6, FM4)

- **Never heard against the originals.** Close: render a set of our own test voices on the reference hardware or a
  trusted emulator, compare spectra and envelopes, tune the tables.
- **FM6's pitch-EG tables are a reconstruction; its AM depth an estimate** (written up in 70.5). Close: record
  `build/s88fmrender`'s test voices on the reference, compare, tune `pegLevel`, `pegRate`, `AMS_TAB`.
- **FM4's envelope, waves and fixed/fine frequency are approximations; its pitch EG plays on FM6's tables.** Close:
  measure with the same test voices.
- ~~**FM4's pitch EG is stored but not played.**~~ Done (70.1)
- ~~**The LFO is per voice, not one for the instrument.**~~ Done (70.1). Its delay restarting at each note on a held
  chord is a reconstruction; measure.
- ~~**No 32-slot bank editor.**~~ Done (70.3, both screens)
- ~~**Performance data beyond a voice's additional message is not read.**~~ Done (70.2) for the four-operator
  performance. **A bank of performances (and tunings, a later model's extras) is kept and written back, not read.**
  Close: decode its packing against a reference dump.
- ~~**A performance is listed, not played**: its instruments do not become tracks. Close: SEND a performance (each
  instrument's voice, range, detune and shift onto a track of its own).~~ Done (70.3, both screens)

## CHIP

- ~~**The console mix is across one sound's operators, not across tracks.** Close: a CONSOLE bus a track can join.~~ Done (63.1)
- ~~**Noise is clocked from the note, not a period table.** Close: the noise period tables of each style.~~ Done (63.2)
- ~~**The stepped triangle and wave RAM are not band-limited.** Close: an option (off by default: the alias is the
  sound) using minBLEP steps.~~ Done (63.3)

## Microcode

- **No board nodes for the newer instructions.** Done (spec 73): CLOCK, FEEDBACK, UP/DOWN, TABLE and the band
  bank (BANK, ENVS, TIMES, TURN, SUM, SPREAD, BAND); BANK VOCODER built from them. Left: CHAOS VOCODER stays
  hand-assembled (its per-band maps are scalar arithmetic). The FFT nodes' finer settings done (spec 75: SHIFT HZ, BLUR MS).
- **A CONV whose impulse is a sample plays silence outside a song.** Done (spec 73: resolveImpulses, microRun).
- **Factory designs not written: OTA, FUZZ (2x), FOLD.** Done (spec 73: OTA FILTER, FUZZ 2X, FOLDER).
- **Routes and lanes stopped at a USER insert's fourth knob.** Done (spec 73: INSERT n P5..P16).
- **The DELAY timed by a knob read the knob before it was computed.** Done (micro.js `visit()`; TAPE DELAY's TIME).
- **Frame ops priced under their measured cost.** Done (measured, best of six, +10%; spec 59).
- **Plan steps 1l, 1n-1s** (docs/PLAN-MICROCODE-SPL.md; 1k and 1m done, spec 72): compile-time structure,
  factory designs compiled to C++, the library's remaining items, events in audio programs, any rate per region,
  export.

## SPL

- **5d2, SPL to audio microcode.** Done (spec 74: the `effect` block, S88Effect; LOWPASS, FOLDER, SPL ECHO). ~~`voice` blocks (a LIVE voice's program)~~ Done (74.1). Left: events, a block's knob curves, and the mangle and FORMULA lowerings folded into the one back end.
- **5e, the composer in SPL,** now that SPL is fast.
- **The tokenizer.** Done (spec 53.1, the lexer): it was 15 to 25% of a one-off run, not most; read by character kind, a line's words kept by its text. What is left of a first run is the engine's first pass over cold code.
- **The SPL view of a mangle shows the design written back.** Done (spec 74: a block's design keeps the block as written, `design.source`; the five factory ports too).
- **A forked ECHO's PITCH; ECHO's spacing in 4/4.** Done (spec 74: PITCH -24 to 24; the times by the track's meter, 12/8 an eighth a step). The engine has no 3/4 bar of its own (a bar is 16 sixteenths; a 3/4 pattern loops in it), so A BAR there is still the engine's bar.

## Samples and vintage

- ~~**An ERA applies only when picked**, not on import.~~ Done (62.5: IMPORT ERA).
- ~~**A library sample's loop cannot be moved**, so the finder only shows points.~~ Done (62.5: `song.sampleLoops`).

## Library ports

- **No insert presets for the seven new inserts.** Done (spec 75: fourteen, levelled by `s88level inserts`).
- **The library items regions now allow.** Done (spec 73): ZDF LADDER, DIODE WDF (wave-digital), DIFFUSER (short
  combs and allpasses), STIFF STRING (fractional-delay allpass, dispersion), SMOOTHER (dynamic smoothing), LINE
  ENHANCER (LMS). The rest of 1o done (spec 75: BUTTER, ELLIPTIC, XOVER, the sound field, LOOK COMP).
- **1q, any rate per region.** Done (spec 75: x2, x4, x8, /2, /4).

## Names and words

- **"program" means code only.** Done: a track's other sounds are `tracks[i].sounds` (engine `Track::sounds`,
  commands `menu.sounds`, `sound.add`, `sound.edit`, `sound.remove`). Left: the section key `pc` and `section.pc`
  (a sound change); the GM card's data still lists its `programs` (the MIDI term).
- **WORDS shows the picked track's first line while stopped.** Done (`vid.firstLine`).

## Content and checks already failing (not from this round)

- **SCHOLA's level.** Done (2 dB up; -20 LUFS).
- **check_content.** Done: real velocity, wheel and brightness routes on the presets it named (CUBE PIZZICATO flat by reason).
- **s88mixdesk "the new destinations appended".** Done (the check was stale: FILTER SHAPE and PLACE come after).

## Outside the code

- **Internet Archive samples and impulses for the audio library.** archive.org is not reachable from the cloud
  sessions; run the fetch from a local machine (or allow archive.org in the environment's network settings).
- **The GitHub Pages deploy** runs by hand (Actions > "Web app to GitHub Pages"); the workflow must be on the default
  branch for a dispatch from the API.
- **The gate** runs once the current merges land, when asked.
