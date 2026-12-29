# Wind sources, round four

**All 14 sounds stay at trunk `1d7d4716e`. No new support, no moves.** The [inventory](wind_constants.csv) retains all 40 [CD settings](acoustic_calibration.md) as open work. The muted trumpet shares the trumpet body. The section shares trumpet and trombone. No separate installed-library calibration was identified for these winds.

## Origins

| Origin | Trunk | Final |
|---|---:|---:|
| Ear, design or untraced | 1,446 | 1,446 |
| Engine self-calibration | 953 | 953 |
| Open recordings | 433 | 433 |
| Philharmonia, including hand transfers | 276 | 276 |
| Physics and math | 65 | 65 |
| Paper | 3 | 3 |
| Closed material | 40 | 40 |
| **In scope** | **3,216** | **3,216** |

The owner authorizes [Philharmonia Orchestra](https://philharmonia.co.uk/resources/sound-samples/) recordings as **open to measure, not to redistribute**. Their 276 entries include 123 direct fit or control values and 153 settings informed by [spread.py](../listen/spread.py) and other listening. These hand transfers have mixed inputs. The [source register](../../docs/SOUND-SOURCES.md#source-register) distinguishes own terms from open licenses. Closed means commercial sample CDs or installed libraries.

The [withdrawn inventory](wind_round3.md) reported 4,431 rows, including 171 originally called closed (40 CD and 131 Philharmonia). Its final column claimed 89 closed after 71 supports and 11 moves. Those figures used different categories and included padding and inactive fields. Here both columns use the same scope. Historical origin says where a setting came from. Only the status column assesses new evidence. Of the 120 entries marked open work, 40 are CD settings and 80 are unconfirmed cross-checks of permitted Philharmonia values. Unchanged entries carry no fresh claim of support.

[Extraction](wind_constants.py) counts shared tables once, including the four ReedTune rows also used by paired reeds. Per-key tables stop at the declared playing range of their consumers. Self-calibration covers 941 tuning and slot entries and 12 level adjustments. Recheck these when changing bodies, including contrabassoon offsets 6 and 8 revised in `08a561187`. The [native brass controls](../../docs/MODEL_KIT.md#double-reeds-and-brass) match the old factory presets. The shared player includes [KEEPS](../../src/stellate88/Touch.h#L181). Its flugelhorn entry is outside the 14 voices. Eight paired-reed onset points through 65 ms stop contributing by 110 ms, before [depth starts](../../src/stellate88/KindVoice.cpp#L390) at 120 ms. These nine rows remain visible outside the totals.

The counts describe a scoped source inventory, including optional playing modes, bounds and fixed defaults. The inline scan uses pinned line ranges and literal filters. It excludes routing indices, inactive patch slots, duplicate control bindings and unrelated operator fields. It cannot demonstrate that every coefficient was independently fitted or affects every preset.

## What the recordings can resolve

[Body](wind_estimates.csv) and [additional](wind_secondary.csv) sweeps reuse only fit and choice measurements from the [sealed split](wind_sources.py). Exclude shorts, clarity below 0.5 and deviations of 75 cents or more. Hold other parameters at trunk, disable LFO 1 for measurement and compare relative H1–12 power at the same keys and velocities, floored at −48 dB. Keep notes valid across the entire [grid](wind_origin.py). Each source collection counts as one session at most, even when a run or stem contains many notes. Only oboe, trumpet and tuba have two collections.

[Pool](wind_evidence.py) mean absolute dB loss over notes within each session and average sessions equally. Keep boundary fits in the loss. Resample whole files within sessions, then sessions with replacement, using 4,000 draws and seed 88. Report the central 95% of optimum grid indices in parameter units. Require all of the following for support.

- At least two independent collections, each with four usable files, eight notes and an interior minimum on at least 25% of all eligible files. The CSV gives eligible, usable and interior file counts.
- In each session and overall, at least 1 dB score span, both endpoints at least 0.5 dB worse than the optimum, and an interior optimum and interval. The interval may cover at most one third of the grid steps.
- Trunk inside every session interval and the pooled interval. These conservative thresholds screen conditional model estimates. They cannot establish physical geometry or remove microphone, player and model bias.

**English horn** has four CD settings and 38 Philharmonia fit values. None moved. The 1,080 Hz cutoff sits inside 1,073–1,170 Hz across 141 notes, all from one ChoraleBricks session. The last filter Q has just two interior files out of eight and a pooled boundary optimum. One assigned velocity cannot resolve six velocity-law endpoints. The earlier 1.993 dB repeat discrepancy disappears with the rollback.

[Onsets](wind_onsets.py) compare the original Philharmonia medians with 95% bootstrap intervals for the [TinySOL](wind_onsets.csv) medians, resampling pitches together with their dynamics within soft and firm groups. Twenty of 40 active knots lie inside. Sax firm at 110 ms is 0.4207 against 0.748–0.855. One comparison session cannot establish support.

## Next recordings and checks

Prioritize isolated contrabassoon (no comparable solo in the split) and a second English horn player. For all families collect independent sessions across registers at pp, mf and ff, including the lowest bell notes, repeated tongued attacks, long holds and slurs. Log player, room, microphone, gain and dynamics. Weakly sensitive settings may still require direct bore, reed or radiation measurements.

[All 1,491 factory strikes](wind_final.csv), [450 English horn repeats](wind_repeats.csv) and [14 phrase pairs](wind_pairs.csv) matched trunk. Compare the pinned shipping module with a private build. No new listening verdict or held-out evaluation.

From the root with NumPy, Node, ffmpeg, Emscripten and the registered source files available, regenerate as follows. The last three commands require a private build in `build/engine` and trunk in `ui`.

```sh
lab=tools/model_lab
for step in probe references sweep extra; do python3 "$lab/wind_origin.py" "$step"; done
python3 "$lab/wind_evidence.py"
python3 "$lab/wind_onsets.py"
python3 "$lab/wind_constants.py"
python3 "$lab/wind_strokes.py" final
python3 "$lab/wind_strokes.py" repeats
python3 "$lab/wind_compare.py" listen
```
