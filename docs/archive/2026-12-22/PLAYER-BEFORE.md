# Modeling the player

In Sound, load Nylon Guitar and play two nearby notes, first with a pause and then connected. Drag **Player** left to hear the direct model. Keep Player up and bring **Fingers** down to hear the same hand movement with less contact noise. On a phone open **Links**. In Material the Player control sits beside the sound picker.

| Sound | What carries between notes | What to listen for |
|---|---|---|
| Grand piano | Touch, finger leverage, stretch, distance to the previous key in each hand and existing soundboard resonance | Lighter repeated attacks and less hardness high up. **Hammer grain** brings out upper-register felt contact and the wooden knock on the next strike. **Open strings** adjusts sympathetic resonance under pedal independently. |
| Guitar | Occupied strings, fretted position and the interval since release | An available string can keep another note ringing. Fretted releases and shifts excite contact noise. |
| Bowed strings | Direction, travel and effort | A slur uses the remaining bow. Long strokes reverse. **Rosin** adjusts friction noise. |
| Winds and brass | Air use, recovery and connection | Short gaps soften tonguing. Longer rests restore pressure. **Key noise** controls mechanical transients on supported reeds. |
| Great organ and bellows | Shared pressure estimated from held keys | Chords draw down the supply. On Great, **Wind chest** controls the effect. |
| Material | Shared gesture input to the fused model | Bow and air respond as the physical profile changes. |

## Read the player

Hold a chord in Sound. On piano, teal marks the left hand and amber the right. The five small dots show which finger is down, ordered from thumb to little finger. On guitar, amber marks open strings and teal shows fretted contacts. The nut is on the left. At rest the model diagram returns. Material shows the track’s current bow and breath estimates. With the string contacts pinned, it shows the accent instead of breath. These displays show the inferred gesture before lane overrides. A contact only contributes sound when its mechanism is mixed in.

The engine sends these values with its existing status packet. The UI never advances the bow or invents motion. The same packet includes key, hand, finger, course and fret for each held note. An unavailable assignment uses -1.

## Engine contract

The score owns event times, pitches and velocities. The player interprets them at the instrument. It never schedules extra notes or edits tempo. A track owns one Performer for the current sound. A voice captures a Gesture at attack or retarget. The sound index changing on a new press or a hard reset clears the track history. Releases and steals remove the slot from the held mask.

Performer.h integrates elapsed samples at the engine sample rate. Attacks within 30 ms of the first attack share a stroke unless explicitly slurred. Connection fades over 360 ms. A rest longer than 550 ms starts a new stroke sequence. Touch variation is deterministic. These are tuning choices. A fast ornament can be interpreted as a chord.

KindVoice.cpp applies the gesture before explicit articulation controls. An authored bow speed takes over automatic travel at the control input. Instrument dynamics, contact and resonance still apply. Some controls are read at attack, so changing Player during a held piano note cannot alter its original hammer strike.

Patch fields are player (depth) and handling (contact noise), both from 0 to 100. Missing fields default to 0 and 50 respectively. New eligible model presets use 58, Material uses 52 and Great uses 48. The values are shared across the patch. Gestures continue tracking at zero depth so continuous controls can be enabled while a key is down. PlayerNet remains a separate learned controller for supported graphs.

## What the recordings teach us

The local Philharmonia archives contain single notes. To regenerate the table, install NumPy and SoundFile in a Python environment with MP3 decoding and run the following from the repository root.

```sh
python tools/model_lab/fit_gestures.py ~/Library/Caches/Stellate/Philharmonia > /tmp/GestureFit.h
cmp /tmp/GestureFit.h src/stellate88/GestureFit.h
```

The fit measures normalized RMS over eight windows from onset to 350 ms. It uses the median for each of two dynamic groups for violin, viola, cello, double bass, saxophone, oboe, French horn, flute, clarinet and guitar. The archive yielded 2,399 training examples and 610 held-out examples. One saxophone file failed decoding and was skipped. Every fifth usable file within each sorted group is reserved. The split can include the same performer and pitch in both sets.

On the held-out examples mean absolute envelope error was 0.17810 for a single median profile and 0.13007 for the family and dynamic profiles. This measures prediction of recorded onset shape only. It does not score rendered audio or establish perceived realism.

The renderer interpolates dynamic groups and uses a bounded correction at the physical input. The correction eases out by 450 ms. Guitar uses the onset value at pluck. Winds and bows update during the attack. The saxophone, oboe and horn curves stand in for related instruments. Material uses cello and flute references for bow and air respectively. Piano fingering is rule-based. The measured envelopes do not identify the exact force at a bow, lip or finger.

## Engineering review

The strongest part of the engine is state that survives a note, including the piano field, guitar strings and pressure-driven exciters. The previous offline performances could conceal gaps in live playback. Keep physical decisions in the renderer so a keyboard, a lane and an exported performance can exercise the same mechanism.

The largest maintenance risk is that native instruments, BUILT graphs and Material each translate gesture controls differently. In particular, paired reeds can jump register when the initial pressure ramp changes. Their fitted initial attack is preserved. Keep register checks alongside any pressure changes. A common set of recorded control traces would make regressions across those paths easier to spot.

Two piano hands track separate positions and recent attacks. Each can span an octave and hold up to five fingers. Fingers are reassigned in pitch order as a chord builds. A struck hammer retains its original attack. On guitar, free courses are checked for reach, four available fingers and a possible index barre. The model can fall back to the existing string policy for an impossible grip. It never changes a pitch to fit a hand.

Pace and intensity follow recent attacks. Their deviations shape touch and air. This is a causal interpretation of an incoming phrase. It has no knowledge of the next phrase or a performer's intended cadence. Learning those decisions requires aligned multi-note performances. One track still shares a player across its operators. Chest load counts held keys up to six and does not measure airflow through each rank. Contact sounds are synthesized. Drums retain their existing articulation paths.

The next useful measurements are transition pitch, onset shape, decay after release and recovery under repeated chords. Compare matched levels and identical event streams. A difference in samples alone cannot establish realism.

## Focused checks

Run tests/performer-state.cpp as a standalone C++17 program for chord grouping, slurs, air, pressure and reset at three sample rates. With the current WASM build run each of these with Node.

- tests/performer.test.mjs checks ten presets, patch sharing, finger release, live depth changes, held chord assignments and recovery after a 36-key voice allocation stress test.
- tests/articulation.test.mjs checks lane timing, bow contact and reed registers.
- tests/string-contact.test.mjs checks excitation, damping, pickup and Fuse persistence.
- tests/neural9.test.mjs checks routing, model kits and preset sharing.
