# Neural9 model kit

See [Modeling the player](PLAYER.md) for gesture controls, articulation priority and the engineering review.

In Sound, load a model or an acoustic kit and select a voice. **Layer by shared mechanism** adds a model to the first empty slot. Use **Interaction** to route voices. Layering alone leaves the current algorithm and routing intact.

The family diagram describes excitation, vibration and output. The links in `ui/studio/lib/model-kit.js` describe physical similarities. Some instruments use different DSP implementations for a shared mechanism.

| Mechanism | Examples | Implementation |
|---|---|---|
| Impact | Piano, electric keys, bars, drums, cymbals | Hammer, mallet and stick controls depend on the model |
| Membrane | Kick, snare, tom, timpani, concert bass drum | Fitted drum programs and mallet-driven drum graphs |
| Strings | Piano, guitar, bowed strings | Dedicated models and fitted programs |
| Breath | Voice, reeds, brass, flute | Vocal folds, reed, lip and jet drivers |
| Air column | Reeds, brass, flutes, organ | Clarinet uses a reed and bore. Flutes and four Great ranks share the jet and tube graph |
| Pickup | Electric keys and amplified strings | Model-specific pickup controls |

To add an assembly, define its parts, couplings and exposed controls in `ui/studio/lib/model-kit.js`. Register its family in `assemblies`. Build the native tuner and regenerate the pitch tables from the repository root.

```sh
cmake --build build --target s88instrumenttune
node tools/model_lab/tune_graphs.mjs build/s88instrumenttune
node tests/neural9.test.mjs
```

The tuner measures which keys speak. The current bass clarinet starts at MIDI 47, flute spans 41–79 and timpani spans 44–68. The Great organ puts 16′, 8′, 4′ and 2′ ranks on A–D. Their respective calibrated MIDI ranges before transposition are 47–61, 44–79, 46–78 and 48–80. Use the four Level controls to mix the ranks. These graphs still need listening tests and calibration across registers and playing pressures.

## Percussion fitting

The Jazz, Room and Brushes kits share 12 programs across eight pads per kit. Closed and open hats share a choke group. The fitter compares isolated engine renders at standard controls with the onboard recordings at their original pitch. The score measures similarity on those same references. It does not estimate realism across velocities or different performances.

```sh
# CPU/WASM dry run
node tools/model_lab/fit_models.mjs --drums
# Optional Apple Metal search
clang++ -std=c++17 -O3 -fobjc-arc -framework Foundation -framework Metal tools/model_lab/membrane.mm -o /tmp/s88-membrane
node tools/model_lab/fit_models.mjs --drums --metal=/tmp/s88-membrane
```

Metal screens 16,384 candidates per membrane. WASM evaluates the shortlisted candidates and refines parameters. Cymbals use WASM throughout. Append `--apply` to write the tables and reports, then rebuild with `sh wasm/build.sh`. Each run starts from the saved fit. The registry reports whole-catalog averages and records how many entries were refitted.

Related research includes [DAFx on modal identification of percussive sounds](https://dafx.de/paper-archive/2008/papers/dafx08_21.pdf) and [AES on organ pipe modeling](https://aes.org/publications/elibrary-page/?id=7602).

## Material

In Sound, choose a melodic track and load **Material · Instrument Wavecube**. Hold and drag the point to audition middle C. The waveform follows the master output. Disable **Hear drag** to play the cube from a keyboard. The four source menus replace individual corners. **Edit voices** opens the existing envelope, filter, modulation and routing controls. **Make cube** also works on a four-source Layer patch.

The horizontal and vertical axes use Neural9's smoothed equal-power weights. The bottom row is A and B. The top row is C and D. The patch coordinates take precedence over the track vector pad while Material is on. Vector X and Y modulation still applies. The factory patch uses a piano, bell, cello and alto voice. Starting levels were balanced at MIDI 60, velocity 100. Contact levels will vary with pitch, articulation and model.

**Body depth** moves from the direct mix to a shared eight-mode resonator with a small direct component. The three selectors choose the drive envelope, modal ratios and output filtering. The sixteen controls affect the shared body, so set depth above zero to hear them. Coupling scatters energy between modes. Sympathy separates the contact positions. The reaction at each contact drives available solver inputs. String delays, vocal tracts, pressure-driven winds, mallet and reed networks, and modal instruments respond to motion. Piano and guitar accumulate forces into their first six free modes, heard after the buffered samples finish. Fitted programs use their existing excitation handling, which can include direct signal mixing. Sources without an excitation input drive the body in one direction. The shared resonator approximates physical responses. It does not solve the complete geometry of every object.

### Fit notes

Select one or more isolated recordings. Pitch and velocity can be read from names like `Cello_G3_v70.wav` or `midi67_vel113.wav`. Check each entry. Untagged files start at C4 and velocity 100. Choose **Check** to exclude a file from model selection, level estimation and all parameter searches. **Prefer family** fills the corners from the chosen family first. Other models fill remaining slots.

The comparison uses about half a second of the strongest channel after onset. It measures normalized energy and autocorrelation in several time windows. A 128 by 128 WebGL 2 grid predicts a blend across training notes. The CPU fallback evaluates the same quadratic estimate. Neural9 rerenders candidates and refines a subset of body parameters with WASM. The fit uses the supplied pitches and velocities but does not learn a new velocity curve.

**Reference**, **Corner A** and **Fitted** play short, loudness-matched excerpts. Each check reports root mean squared feature error for A and the fit. Lower is closer on this measure. It can disagree with your ear. **Use A** starts at the single source with depth off. **Apply fit** uses the optimized position and depth. Both replace the four voices and reset their interaction routes. The existing track filter, modulation and mix can change what you hear after applying.

To regenerate the standalone HTML after building WASM, run these commands from the repository root.

```sh
node tests/material.test.mjs
node tools/model_lab/material_preview.mjs /tmp/Material.html
```

The HTML embeds the engine, model definitions and shared controls. Open it locally in a browser with AudioWorklet support. Save and reopen Material presets using the N9P1 codec. The preview plays one key at a time.

### Material · Strings

In **SND → Load sound**, choose **Material · Strings** on a melodic track. Grand piano, nylon guitar, cello and electric guitar supply the four profiles. On a phone use **Cube** to move between them and **Material** to set up the string. **Mix string contacts** opens the same setup on an existing Material patch and switches it to Fuse. **Follow cube** restores the corner weights for the excitation, resonator and output.

- Blend **Hammer**, **Pluck** and **Bow** independently. The first two act at the attack. Press a fresh key to compare changes. Bowing continues while the key is held.
- Drag above the string to move the contact point and below it to move the pickup. **Pickup** blends the soundboard and magnetic readouts. Pickup position is audible when the magnetic readout is present.
- **Sympathy** and **Coupling** exchange motion with a second, slightly detuned course. Width changes its detuning. The manual contacts and pickup remain pinned as the cube moves or a corner changes.
- In **LNE**, raise **Hammer** or **Pluck** from zero to retrigger the contact on a ringing note. Return to zero to rearm. Use **Step** for distinct attacks. **Hardness** changes felt compression and pick release. **Damping** absorbs string motion. Set **Bow pressure** above zero before varying **Bow speed**. The middle stops the bow.
- On native piano and guitar, gestures act on existing partials alongside the fitted attack. On bowed strings they enter the traveling waves at the bow. Use Fuse for an isolated combination without the native attack. A lane takes precedence over its matching default and applies to all compatible notes on the track.

`StringContact.h` shares a contact law across the different solvers. Piano and guitar apply secondary contacts to at most 32 modes every 16 samples. Bowed strings and Fuse step the contacts at audio rate. Fuse uses twelve mode pairs per key and approximates the soundboard and pickup. The second course models sympathy within that key. It does not simulate every string of a grand piano. Existing piano pedals and guitar legato remain native features.

Run `node tests/string-contact.test.mjs` for isolated gesture timing, damping, source independence, pickup response and save/load checks. Build the standalone keyboard with `node tools/model_lab/material_preview.mjs /tmp/Strings.html --strings`.

## Bowed string calibration

The four **Arco** instruments use bow and body settings fitted to [Philharmonia Orchestra recordings](https://archive.org/details/philharmonicorchestrasamples). The [Philharmonia terms](https://philharmonia.co.uk/resources/sound-samples/) prohibit distributing the raw sounds as samples or a sampler instrument. Keep recordings outside the project. The older Solo Violin, Solo Cello and Chamber Strings programs in the fitted ROM catalog are unchanged.

Run from the project root with a C++17 compiler and Python with NumPy, SciPy and SoundFile with MP3 support.

```sh
ref="$HOME/Library/Caches/Stellate/Philharmonia"
python3 tools/model_lab/fit_bowed.py "$ref/violin.zip" "$ref/viola.zip" "$ref/cello.zip" "$ref/double bass.zip"
```

This is a measurement tool. It prints settings for review and leaves engine sources alone. It uses the sustained portion of 1,351 isolated normal arco notes labeled 1 or 1.5 seconds. Labels are mapped to approximate velocities. All dynamics of a given pitch stay together. The native probe evaluates 49 bow setups on a training subset. The fitter then estimates the frequencies, decays and gains of four driven modes from the bridge motion and checks the compiled body. The error is mean absolute deviation in normalized harmonic levels for the first ten partials up to 5 kHz, with a −40 dB floor.

| Instrument | Training notes | Held-out notes | Held-out pitches | Original error | Fitted engine error |
|---|---:|---:|---:|---:|---:|
| Violin | 238 | 62 | 10 | 8.25 dB | 5.91 dB |
| Viola | 251 | 62 | 10 | 6.92 dB | 5.62 dB |
| Cello | 303 | 70 | 9 | 9.48 dB | 5.97 dB |
| Double bass | 295 | 70 | 9 | 11.80 dB | 6.70 dB |

Several gains and decay times reached the search bounds. These are effective parameters for the current resonator. The measure excludes attack, release, room, absolute loudness and subjective realism. The split comes from one recording library. Other techniques still need separate calibration.

In **LNE**, draw **Bow pressure** to change grip and release the bow at zero. **Bow speed** reverses at the center, where the bow stops. **Contact point** moves both string delays in opposite directions. **Damping** changes energy lost at the bridge. **Vibrato** changes the string period. The changes apply during a held note. The new bow defaults apply when loading the model. Saved patches keep their control positions.

## Double reeds and brass

Run `python3 tools/model_lab/fit_winds.py "$ref"` with the Philharmonia ZIP directory above. The native probe varies breath, reed stiffness and vocal tract tuning or brass wave steepening. The original controls are the baseline. It ranks candidates on a training subset and checks the shortlist against all training notes. Each result shows the control tuple followed by training and validation statistics. The four statistics are recording count, harmonic error in dB, median absolute pitch error in cents and pitch warnings. Weak, ambiguous or unstable signals can trigger the autocorrelation check as well as actual register jumps.

| Model | Validation notes | Original error | Adopted error | Decision |
|---|---:|---:|---:|---|
| Oboe | 52 | 7.65 | 7.65 | Keep original settings. The alternative raised six pitch warnings. |
| English horn | 58 | 8.43 | 8.43 | Keep original settings. Improvement was under 0.01 dB. |
| Bassoon | 41 | 8.81 | 8.15 | Stiffer blades and a different tract tuning |
| Contrabassoon | 46 | 9.38 | 7.45 | Shorter effective bore in the second register, higher cutoff, firmer reed and stronger breath |
| Trumpet | 29 | 8.06 | 7.13 | Less pressure and wave steepening |
| Trombone | 65 | 5.60 | 5.60 | Keep original settings. The alternative increased error. |
| French horn | 47 | 6.71 | 6.12 | Less pressure and wave steepening |
| Tuba | 62 | 7.31 | 6.17 | Less pressure and wave steepening |

Validation pitches were excluded from the automatic search, then used to review candidates. These are development results. Contrabassoon was refined after examining register failures. Its original result above predates the bore change. Rerunning the tool measures both control sets against the current bore. The shorter effective bore approximates fingering and leaves the two blades, pressure and tract active. The next validation needs independent recordings and slurred transitions.

## Instrument coverage

This inventory counts a dedicated playing mechanism and an instrument-specific setup. A General MIDI name or a sample can make a sound available while its physical model is still missing.

| Stage | Instruments | Work still needed |
|---|---|---|
| Playable double reeds | Oboe, English horn, bassoon, contrabassoon | Check the paired blades and bore profiles against recordings, especially register transitions. |
| Playable free reeds | Accordion, harmonica, reed organ | Check bank switching and pressure response. The chamber is shared within a voice. A common bellows across notes is still open. |
| No dedicated plucked mechanism for these instruments | Harp, harpsichord, banjo, mandolin, sitar | Extend string excitation to quills, paired courses, membrane bridges and sympathetic strings as appropriate. |
| Playable hand and shaken percussion | Conga, bongo, tabla pair, djembe, frame drum, shaker, tambourine | Fit head modes, hand damping and collision statistics to reference strikes. The electronic conga remains a separate circuit. |
| Playable bowed strings | Violin, viola, cello, double bass | Verify the sustained fits against another library and calibrate changes of bow direction. String loss follows pitch range. Independent strings and explicit string crossings are still open. The three older fitted patches remain available. |
| Playable air-column prototypes | Clarinet, bass clarinet, transverse flute, piccolo | Check response across registers, pressure and fingering transitions. The graph instruments need their own articulation bindings. Recorder and panpipes lack dedicated setups. |
| Partial church organ | Great with four flue ranks | Add reed stops, wind supply interaction, divisions, couplers and pedalboard. The fitted Cathedral patch is a separate model. |
| Early orchestral percussion | Timpani, concert bass drum | Calibrate mallets, strike positions, damping and rolls. |
| Fitted programs | Three electric keys, three organs, concert flute, marimba, vibraphone and twelve kit pieces | Validate against independent recordings at multiple dynamics. Prioritize B3 and marimba by [fit scores](MODELING_REPORT.md). |
| Dedicated engines | Piano, guitars and basses, four saxes, five brass instruments, voice | Test transitions and playing gestures. Voice has a vocal tract and phoneme system. Singer registers share that engine. |

## Drawing articulations

Choose **LNE** on a modeled track, select the pattern and use **Add lane**. Drag across the graph. The short marks along its top show note spans. Step holds each value and Glide connects steps. Click the lane name to bypass it. The pattern stores the gesture, so all occurrences share it.

- Native sax and brass use breath, embouchure, tongue and vibrato. Sax adds growl. Brass adds flutter and mute. Trombone adds a slide with a centered resting position and about six semitones of travel either way, subject to bore limits.
- On a polyphonic piano track, press sustain before releasing a key. Press sostenuto after the desired notes have begun to catch only those voices. Soft pedal affects new attacks. All operators sharing a piano voice share its release.
- These curves apply to a track pattern. Independent gestures for simultaneous notes and graph-specific wind controls are still open.

Run `node tests/articulation.test.mjs` for isolated playback checks of the gestures, pedal timing and velocity response. Loudness and tuning checks alone cannot establish realism.

### Playing the new models

Choose a model in **SND**, then draw gestures in **LNE**. For all eight hand instruments on one drum track, load **Acoustic · Hands**. A lane affects every compatible voice on that track, including kit pads. For independent parts use separate tracks.

| Model | Gesture to try | Physical path |
|---|---|---|
| Arco strings | Draw Bow speed from above the middle to below it. Vary pressure and move the contact point. | Signed bow velocity reverses through rest. Pressure changes stick-slip friction and contact moves both string delays. Vibrato changes string length. Damping removes energy at the bridge. |
| Double reeds | Raise Breath, vary Embouchure, then cross the Tongue midpoint from below while holding a note. | Two spring blades close a common slit. Tonguing briefly closes the air path while the bore keeps ringing. Growl and vibrato use the same tract and lip controls as the saxes. |
| Free reeds | Sweep Air direction, then vary Breath, Reed gap and Damping. | Two self-excited tongues draw on the same pressure supply. Direction balances the banks, clearance changes their response and damping controls oscillation losses. |
| Hand drums | Set Strike and Contact point at impact. Raise Head pressure while a bayan rings. Draw Roll to repeat strikes. | Contact weights the membrane modes. Pressure retunes their ongoing motion. Damping shortens their decay. |
| Shaker and tambourine | Set Strike at onset and sustain Shake for a stream of collisions. | Energy feeds discrete impacts into the resonances. Damping changes how long they ring. |

The strings, free reeds and percussion use the same damped resonator implementation in `AcousticMode.h`. The double reeds share the cone, tract and bell solver in `Reed.cpp`. Neural9 excitation and Material feedback feed the new solvers directly. The family profiles are estimates. The double-reed pitch corrections use isolated engine measurements, independent of any recorded timbre fit.

### Material operations

The editor saves the point, the corner profiles, the sixteen body controls and the weights for excitation, resonances and radiation. Body depth is independent. Dragging sets the four bilinear weights a, b, c and d. For a quality expressed from zero to one, let Q = bB + cC + dD.

| Operation | Sound source | Continuous settings |
|---|---|---|
| Mix | Four instruments with equal-power gains feeding a shared body | aA + Q |
| Morph | A alone, with qualities from B, C and D | aA + Q |
| Multiply | A alone | A × (a + Q) |
| Subtract | A alone | max(0, A − Q) |
| Add | A alone | min(1, A + Q) |
| Fuse | A single resonator with hammer, pluck, friction and pressure acting at one contact point | aA + Q |

Morph, Multiply, Subtract and Add run A's solver and transfer changes relative to its original profile. A piano takes changes in hammer felt, strike point, string stiffness, damping, lid and board coupling at the next strike. Its shared body changes while a note rings. B through D supply settings only. The selectors interpolate the influence of physical mechanisms independently of the arithmetic on sliders. Mix uses the nearest selector for each category.

The profiles approximate physical qualities. Fuse does not reproduce each original solver at a corner. The model uses one modal bank with interpolated frequencies and contact forces. It can play from saved coefficients alone. Editing a point in the editor updates its coefficients. Audio-rate vector modulation still moves the source mix only in Mix.

Edit a slider at a corner to change just that profile in Morph, Mix or Fuse. A blended edit affects the contributing profiles. Arithmetic modes trim the result until switching operations. Fit Notes evaluates the mixed sources and opens in Mix.
