# Four complex voices

Each of these voices occupies one rack module. Choose Bellwether or Roundelay for interacting oscillators, Brigade for a tuned delay or Spindrift for coupled comb filters. The table connects the controls on the face to the engine code.

In SPL, import `use "complex"` and call `bellwether(r, set)`, `roundelay(r, set)`, `brigade(r, set)` or `spindrift(r, set)` with a rack and a map of parameter values. Use `roundelays(r, set)` for five-voice polyphony. The wrappers share this lower-level builder.

```include
spl-complex#complex_voice
```

| | What it is | Engine | Face |
| --- | --- | --- | --- |
| **Bellwether** | A folded sine with analogue FM and digital FM at once | `UnitBellwether.cpp` | Two rods of light, end to end (`DISPLAYS.md`) |
| **Roundelay** | Three folded sines in a ring, each moving the next | `UnitRoundelay.cpp` | Three rings of colour and the lines between them (`DISPLAYS.md`) |
| **Brigade** | A bucket-brigade line, tuned and fed with itself | `UnitBrigade.cpp` | Two rows of lit plates |
| **Spindrift** | Two combs that move one another, blown or struck | `UnitSpindrift.cpp` | Two rows of beams, face to face |

The shared parts (folder, low-pass gate, half-band filters, smoothing) are in `src/stellate88/Coast.h`. The faces share
`ui/kit/classics/pictured.js`. Each has sixteen presets in `ui/spl/racks`.

## Both kinds of FM at once

This is what Bellwether is about.

Analogue FM moves the frequency of the oscillator. The phase is then off by the sum of all that was done to it, which for a sine
is another sine, *a* long. Digital FM moves the phase itself, by *d*. So both do the same thing to the wave: they push its phase to
and fro. They differ in where they start. The digital operator starts with the key, and is the same at each strike. The analogue
oscillator runs free, and is a little out of tune.

- **At one pitch** they add as two hands do, end to end. Together they push by *a + d*, and the sound is bright. Opposed they push by
  *|a − d|*, and it is plain. The analogue one goes round at the speed of its beat, so the note opens and shuts by itself. With both
  the same length it shuts altogether, once a turn.
- **At two pitches** there is no turning. There are partials of the one, partials of the other, and partials of both together.
- **Beyond the beat**, some ten turns a second and up, the turning is heard as roughness, and then as a third pitch.

The face draws this. The warm rod is the digital operator; the red rod, the analogue oscillator, stands on its tip and goes round. The distance from the
middle to the end is how far the phase is pushed. The small lights are the way that end goes in one note, and the ring round them is
the wave that is sounding. CROSSFADE goes from analogue FM alone, folded and behind a low-pass gate, to digital FM alone, struck.

## The faces

One picture, its parts the handles, and every knob under it in its group. Whatever can be dragged is blue, and nothing else is. A handle has one or two settings. Each is a slider of
its own to the keyboard: arrows, Page Up and Down, Enter to type. One pull is one step of Undo. A picture says Live when it draws
what is sounding; at rest it draws the knobs. With reduced motion it does not turn. The layout for a desk
and for a phone is the shared one (`ui/kit/classic-lay.js`); on a phone two handles are never nearer than a finger is wide.

- **Roundelay**: beside the line from each voice to the next are four handles: bends, folds, rings, gates. A handle slid along the line
  does more of it. The hub turns all of them up and sends the round round. Thick, Chord and Canon are how the three come in.
- **Brigade**: the teal row is one period of the note, passed along slowly enough to see, and the coral row is the second line.
  The stages and the clock's own speed are printed over them. The handles are the stroke, the bow, the breath and the second line.
- **Spindrift**: a beam comes out for each partial that the comb can ring, stiffness included, and is as long as that partial is loud.
  Move the second comb's handle up or down to tune it, and inwards for the two to move one another.

## Measured

`tests/complexvoices.cpp` measures the units alone, `tests/complex-voices.test.mjs` the presets in the whole engine,
`tests/browser/complex-voices.mjs` the faces. Cost is one voice of the native build at 48 kHz, the dearest of three keys.

| | Cost | Runs at | Notes |
| --- | --- | --- | --- |
| Bellwether | 0.9 % of a core | 4x | |
| Roundelay | 1.5 % | 4x | three oscillators |
| Brigade | 1.0 % | its own clock | its aliasing below the filters is part of the model |
| Spindrift | 1.2 % | 2x | at 96 kHz the comb is up to 6.2 cents off while gripped and moved |

A Bellwether tune with long bells can hold every voice it has. In a song, give it only what it needs:
`keys_play({voices: 5})`.

## A piece

`ui/spl/songs/canon-at-the-well.spl`, 1:03: the four of them and nobody else. The tune begins as wood and ends as a bell, and
Spindrift follows it a bar behind and an octave under.
