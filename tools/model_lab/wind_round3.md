# Wind sources, round three

Blind listening rejected both full refits in both orders, including the second mute. The [round two scores](open_winds.md) and archived fit remain available. Its selector and body header are gone. The baseline uses the wind files from trunk at `1d7d4716ede4104b2b80f815fc3e308fd2bef469` in the refit-winds engine. They match the earlier 38196519b baseline. Restoring them reproduced the saved private module byte for byte.

**Only the English horn sounds different in the factory audit.** The remaining 13 pairs, including muted trumpet, are identical. There was no new blind listening test.

## What changed

The [scalar inventory](wind_constants.csv) keeps the historical source on every row. The after column records the evidence supporting the final number. Each shared parameter counts once. The section uses the trumpet and trombone and adds the delays and drift in Players.h. Muted trumpet uses the trumpet body and the three filters and level in Brass.cpp at line 734. The four paired reeds also read the four corresponding ReedTune rows.

| Origin | Trunk | After |
|---|---:|---:|
| Physics | 1,234 | 1,234 |
| Paper | 4 | 4 |
| Ear | 2,589 | 2,589 |
| Open recording | 433 | 515 |
| Closed material | 171 | 89 |
| Total | 4,431 | 4,431 |

* Of the 40 CD profile edits in `08a561187`, 30 stand with open evidence, one moved and nine remain open work. Compare with the parent and [historical calibration](acoustic_calibration.md). Trumpet wall loss predates that edit. Horn loss and brassiness changed in it. Two contrabassoon offset cells changed in the same commit, but the quantity measured was the engine's error against equal temperament. The middle of the last three cells stayed at 24 cents.
* The project treats [Philharmonia](https://philharmonia.co.uk/resources/sound-samples/) as separately authorized under its own terms. For this stricter five-way inventory, direct measurements under those terms occupy the closed column, distinguished by source. Of 131 such values, 41 stand with open evidence, ten moved and 80 remain unresolved. This accounting makes no new claim about licensing.
* The five English horn changes are the output pole from 2600 to 2340 Hz, high endpoint of the lattice multiplier from 1.595 to 1.49, the 1609 Hz peak from −11.25 to −9.6 dB and the 8682 Hz peak from −14.39 to −14.4 dB and Q from .668 to .66. All use [ChoraleBricks](https://zenodo.org/records/20849469) English horn stems. No gain or tuning compensation.
* Six double-reed onset points move to [TinySOL](https://zenodo.org/records/3685367) oboe limits. Their influence ends at 110 ms. KindVoice.cpp lines 390–391 apply zero depth through 120 ms, so changing them has no audible effect. The remaining 42 onset points stay fixed.

The inventory covers the 14 factory models, their controls and operator envelopes, model profiles, fitted line endpoints, tuning and radiation cells including padding, player tables and inline coefficients. Locations refer to the pinned source. A suffix # identifies the position among numeric literals on that line. General engine, mixer, unrelated voice and storage constants are outside this count. Inline extraction uses explicit model ranges and omits ordinary zero and unit identities. It includes some conservative bounds and optional playing modes. See [inventory code](wind_constants.py) for the boundaries.

Physics includes synthetic tuning and stable-slot measurements against ET, with [BrassTune.h](../../src/stellate88/BrassTune.h), [ReedTune.h](../../src/stellate88/ReedTune.h) and [FIT](../../docs/FIT.md) documenting the procedures. Paper covers two cone angles from [UNSW](https://newt.phys.unsw.edu.au/jw/bore-angle.html) and two uses of the viscothermal loss coefficient attributed to Fletcher and Rossing in [Bore.h](../../src/stellate88/Bore.h). Ear includes design choices, estimates, hand transfers and values lacking stronger evidence. This includes nominal ranges, hardware settings and catalogue dimensions without individual paper citations. See [WIND](../../docs/WIND.md) and the row references. Hand-set performance scales informed by phrase listening still need documentation or independent measurement. A fit source describes the row's target. The surviving history does not show that each cell was optimized independently. The count cannot certify the whole engine as open.

## How to read the evidence

The [source register](../../docs/SOUND-SOURCES.md#source-register) gives attribution and terms. Join file paths to [the inventory](../sources/files.tsv) for SHA-256. In addition to TinySOL and ChoraleBricks (CC BY 4.0), the new inversions used [Iowa](https://theremin.music.uiowa.edu/MIS.html) soprano runs, [VCSL](https://github.com/sgossner/VCSL) tenor and [Bear Sax](https://github.com/sfzinstruments/karoryfer.bear-sax) baritone (both CC0). The historical baritone fit used [MTG Solo Sax](https://github.com/sfzinstruments/MTG.SoloSax). No CD, installed sampler or Philharmonia audio was opened. The earlier test partition stayed sealed.

[One-dimensional estimates](wind_estimates.csv) and [additional controls and bands](wind_secondary.csv) use the existing hash-checked fit and choice partitions. Ignore short notes, clarity under .5 and deviations of 75 cents or more. Render the same keys and velocities at 48 kHz, with LFO 1 disabled for estimation. Change one scalar in an instrumented private copy and hold everything else at trunk. Compare relative H1–12 power, floored at −48 dB, in mean absolute dB error. For each file average only notes valid over the whole grid. Require an interior minimum and at least .1 dB difference between the best and worst scores. The tables retain the number of notes, winning value, error and score span. Zero estimates means no usable minimum or no comparable material.

The [grids](wind_origin.py) use the pre-CD design scales for frequencies, twice the pre-CD lattice for the new output pole, and independent physical intervals for Q, loss and brassiness. These are conditional estimates of the **same model parameter**. The recordings alone cannot establish the instrument’s physical geometry. They can be broad, quantized and confounded by microphone, room, note, player and unaltered trunk settings. Two different files may be the same player. Min and max over at least two files describe the observed spread only. A single stem supplies one estimate even when several notes qualify. The open support is weakest for two-file estimates. Do not interpret it as evidence that a refit sounds better.

[Attack measurements](wind_onsets.csv) use the [original time grid and statistic](fit_gestures.py) on TinySOL alto, oboe and French horn. Use 5 ms RMS frames, start above 8% of the peak, average four frames at each offset and divide by the peak over 75 frames. Group pp as soft and mf/ff as firm. These are direct normalized envelopes. No individual file is counted twice for a point.

## What remains

* Alto lattice 1380 → 1189 Hz failed at 13.65 cents and 8.36 dB on a harmonic. Baritone bell 1550 → 1093 Hz failed at 3.82 dB level and 15 ms onset. Tuba round-trip loss .0036 → .006 failed at 140 ms onset. All three stay at trunk.
* English horn has 29 unresolved settings, including the bell and reed resonance without usable interior minima. One assigned velocity cannot establish a velocity law. Six coordinates passed the [individual tests](wind_edges.csv). Adding them in inventory order, the low lattice multiplier at 1.49 exceeded 2 dB with the new pole (2.035062 dB), so the [combined test](wind_combined.csv) kept 1.544.
* Contrabassoon has 47 unresolved entries including all four CD settings. There is no inventoried open solo. Octave scaling a bassoon would assume the reed, bell, filters and register behavior scale together. It cannot establish a spread for those values.
* Ten sax onset points fall outside TinySOL. The same row drives other pipes, including flutes and clarinets. Changing it would violate their bit identity. These remain open. Filter the inventory by **open work** for each decision.

## Sound checks and reproduction

The [factory sweep](wind_final.csv) compares all 1,491 key and velocity pairs at 48, 84 and 116. Each strike uses 245 blocks on and 64 off, 128 frames each, identical order and factory LFO. Measure pitch in cents, raw RMS level over 200–700 ms, the maximum absolute individual H1–12 change with the same floor and total rise from −24 to −4 dB in 5 ms steps. The English horn maxima are 1.974 cents, .639 dB, 1.820 dB and 5 ms. The [repeat check](wind_repeats.csv) adds velocities 64 and 100 and plays each stroke three times. The final 450-stroke result is 1.972 cents, .626 dB, 1.993 dB and 5 ms. The margin is small. These checks do not cover every phrase or controller setting. French horn and tuba already peak over unity on the raw float sweep and remain identical.

The [listening manifest](wind_pairs.csv) gives raw and file levels for each 5.224 s phrase. English horn after is .491 dB louder before playback matching. Only its listening file is attenuated by .94503931. Read-back PCM differences in pair RMS are under .001 dB. The stereo audit of two notes with releases on fresh instances changed only English horn among 523 presets. The 522 identical records have combined SHA-256 `3be700c6c04fa1fd53ab82bb2d18f856ff7c6c72139dd5a4c136387c66ccb202`.

The focused brass, sax, wind-source and source-ledger tests passed. The separate source checker reported two existing installed-sampler references in `tools/pluck/refs.py` at lines 37 and 188. That file is unchanged. No gate was run.

Run from the repository root with the source inventory beside the tree, NumPy, ffmpeg, Node and Emscripten. Save the private restored engine in build/before before applying the selected edges. Its module SHA-256 is `2a10c1da228ad8863c744af8ccbb8ebaa23dc4e0983e3077b1fbb5b2174635b9`. The selected private build is `b1a3098b9b270df5fae97b0484b0fb8d7c38020a3522248d456f20e824d350a8`.

```sh
export JOBS=4 EM_CACHE="$PWD/build/emcache" VECLIB_MAXIMUM_THREADS=1
lab=tools/model_lab
for step in probe references sweep extra; do python3 "$lab/wind_origin.py" "$step"; done
python3 "$lab/wind_onsets.py"
python3 "$lab/wind_constants.py"
python3 "$lab/wind_strokes.py" edges
python3 "$lab/wind_constants.py" --review
python3 "$lab/wind_strokes.py" combine
python3 "$lab/wind_strokes.py" repeats
python3 "$lab/wind_constants.py" --final
S88_ENGINE_DIR=build/engine sh wasm/build.sh
python3 "$lab/wind_strokes.py" final
python3 "$lab/wind_compare.py" listen
for set in before after; do
  dir=build/before
  if [ "$set" = after ]; then dir=build/engine; fi
  S88_ENGINE_DIR="$dir" node "$lab/wind_render.mjs" audit >"build/isolated-$set.hash"
done
python3 "$lab/wind_audit.py"
python3 "$lab/test_wind_sources.py"
```

The inventory generator records decisions only. Keep the five English horn edits synchronized with the fitted JSON and radiation JSON, and the six early knots with GestureFit.h. The old wind table generator now writes experimental headers under ignored build/winds2.
