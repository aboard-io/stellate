# Open checks of the player and gesture onsets

[Every comparison](comparison.tsv) · [Outside proposals only](proposals.tsv) · [Individual sessions](sessions.tsv) · [Input SHA-256](inputs.tsv) · [Auditions](auditions.tsv)

The original gesture ordinates came from Philharmonia on its own terms. Player settings were transferred by hand from several collections. The steel pan grant remains unresolved. Here **inside** means the original value is now supported by the cited open observations in the limited sense of falling within their middle 90%. It says nothing about original selection or listening preference. For a value first chosen from closed recordings and now supported by open ones, both facts would still apply. No individual closed-library origin was identified here. Neither shared verdict changes.

| Shipped quantity | Inside | Outside | No match |
|---|---:|---:|---:|
| Soft onset | 61 | 11 | 8 |
| Firm onset | 62 | 10 | 8 |
| Stroke level and attack/body spectra | 8 | 1 | 9 |
| Held drift and tremble | 46 | 4 | 4 |
| Phrase and repeated tongue | 1 | 7 | 5 |
| Bow attack and harmonic drift | 25 | 0 | 0 |

## Reading the numbers

* **GestureFit.h** supplies all 160 normalized amplitudes. The eight times are design choices. Use the original [profile](../../model_lab/fit_gestures.py) at native sample rate, with 5 ms RMS blocks and the first block above 8% of peak. Each ordinate averages four blocks relative to the first 375 ms peak. Soft is pp, firm mf or ff. VSCO outer velocity layers stand for soft and strong. Saxophone uses alto.
* **PLAYER.md** supplies all 110 published “Now” results, including the unchanged double bass. These are rounded acoustic outputs. The [11 Ways rows](ways.tsv) list the actual hand settings including implicit zeroes. The spectra cannot uniquely identify control spreads, alternating offsets, wet partials, chord delays, bellows or slur coefficients. The separate [wind inventory](../../model_lab/wind_constants.csv) retains the hand transfers. An inside acoustic result supports only that result.
* Use [spread.py](../spread.py) at 44.1 kHz, mono channel mean with polyphase resampling when needed. Stroke observations are all pairs within the same pitch, articulation and dynamic. Retain the drum velocity and stroke prefixes. Compare absolute loudness and level-centred third-octave distances over 0–40 and 40–300 ms. The plucked upright reference is separate from electric bass. Growlybass is a sustained electric bass comparison, with picking technique unconfirmed.
* For profiles, bow and holds, keep only keys with at least two accepted takes at the same nominal dynamic, including across sessions, strings or vibrato variants. Those differences enter the spread. For Iowa chromatic runs require the named count, 10 ms energy above −30 dB relative to the 99th percentile, gaps over 50 ms for winds or 200 ms for strings, over 55 active frames and centre pitch within 50 cents with clarity ≥0.5. Keep half a gap or less at either end. Exclude processed single-note cuts and TinySOL files marked retuned or transposed.
* Held level and colour are slow excursions from `held_one` and `moves` over at least 125 sounding frames. Lengths vary around and beyond the three-second model reference. Tremble is brightness and pitch RMS by modulation band on the held second. Bow deficits use `coming`, harmonic ranges use the last three outputs of `own_way` with FFT convolution for the long moving average.
* Use original ChoraleBricks stems and aligned note boundaries. As in `repeats`, take 1.4826 times the median absolute residual against four neighbours after the 0.894 correction, per run or track. One-pitch runs require at least five consecutive equal score pitches and measured steps below 60 cents. Horn and trombone use changing-pitch lines with pitch folded to cents from the nearest semitone. These lines can include connected notes. They do not establish isolated tongue or slur behaviour.
* Open is the pooled median. Bounds are empirical 5th and 95th percentiles with linear interpolation, reported to seven decimals. Each observation has equal weight. The session table separates collections and numbered performers where known. **n** counts takes, pairs, runs or tracks, never independent players. Several pairs share a take. Sessions with more observations have more weight. These are descriptive ranges, not confidence intervals for the median. Very small groups and single sessions are weak evidence. Fewer than two observations leaves a gap.

## Recordings and limits

The [register](../../../docs/SOUND-SOURCES.md#source-register) gives full credits. The separate input list covers every file examined in extraction including rejected takes and alignment metadata. Paths are relative to `STELLATE_REF`. The old wind test hashes and Vulpius pieces are excluded. This is a cross-check and shares some sessions with earlier work.

| ID | Set and local terms | Role |
|---|---|---|
| iowa | [University of Iowa MIS](https://theremin.music.uiowa.edu/MIS.html), unrestricted projects, strings/README.txt and winds-iowa/README.txt | Unprocessed dynamics runs. String players Leonid Iogansen, Manuel Tabora, Yoo-Jung Chang and Mike White |
| tiny | [TinySOL](https://zenodo.org/records/3685367), CC BY 4.0, SOURCE.json | Ordinario strings, winds, brass and accordion |
| vsco | [Versilian VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), CC0, LICENSE and keys/strings notes | Upright piano and bass round robins, sustained winds and brass |
| growlybass | [Karoryfer Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), CC0, LICENSE and readme.txt | Electric bass round robins |
| world | [FreePats World percussion](https://github.com/freepats/world-percussion), CC0, LICENSE.txt and README.txt | Versilian congas edited by FreePats |
| bricks | [ChoraleBricks](https://zenodo.org/records/20849469), CC BY 4.0, SOURCE.json | Solo tracks, performance metadata and timing |

No usable open steel pan, ordinary guitar repeats with dynamics, matched grand piano, bandoneon, harmonica or labelled bowed slurs here. The Discord steel drum mapping is a dummy. The mallet library's tubular bell RR suffixes change with dynamics. Those are not repeat pairs. No borrowing from another family to clear a gap.

## Reproduce

Use Python 3.11 with NumPy, SciPy and SoundFile, and Node. From the project root, with `STELLATE_REF` set, run

```sh
python3.11 -B tools/listen/open/measure.py
python3.11 -B tools/listen/open/report.py
python3.11 -B tools/listen/open/hear.py
node tests/sources.test.mjs
```

Measurement leaves the per-take numbers and relative file references in `build/open-takes.json`. The report reads these and the shipping sources. The offline test needs no recordings.

## Listening

Only the model renders go to `build/hear/`. Both sides use the same gain. The gesture trial substitutes only outside ordinates in a fresh in-memory copy of the shipping module. The oboe points through 65 ms have zero depth and should null. The clarinet curve drives the built reed pipe, auditioned at Player 58. Native non-paired winds use the saxophone curve.

Touch proposals are acoustic targets. For a listening approximation, try Player 25, 40, 48, 55, 75 and 100 on copies and minimize mean squared relative error across the outside points in each group. Show the closest alternative even if the original is closer. The audition table records actual outcomes on this short probe. Use the model kit conga as a track voice starting at Player 50. Use ten equal notes for runs and strokes and three seconds for holds. The probe differs from the historical test over many keys. The renderer verifies the original samples again after each trial. No candidate setting is loaded by the product.
