# Joined voice

Run from the project root. Python 3.11 needs NumPy and SciPy.
The shared planner builds its word reader with C++20 on first use.
Use one BLAS thread per process for the many small matrices.

```sh
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
python3.11 -I tools/sing/joined build
python3.11 -I tools/sing/joined shared
python3.11 -I tools/sing/joined check
python3.11 -I tools/sing/joined colour
```

Run `build` again after an analysis change. It reads the original WAVs.
`shared` replaces the six performances. Save any takes you want to keep
before running it. `colour` needs the saved `second` WAVs and FFmpeg.
See [round three](REPORT.md) for the reference and its limitations.

Run the shared tests from the root. Each result stands on its own.
The runner currently interprets a plan index as a MIDI pitch.

```sh
for wav in build/sing/joined/shared/*.wav; do
  stem=${wav##*/}
  stem=${stem%.wav}
  plan=tools/sing/phrases/${stem%-wide}.plan.json
  node tools/sing/tests/run.mjs "$wav" --plan "$plan"
done
```

For the older speech controls run `trial` instead of `shared`.
It also replaces the shared performances. `trial --baseline` and
`check --baseline` use the simpler search with today's retiming.
The separate word check uses `words` with PocketSphinx, or
`train-check` then `words --local` with PyTorch.

## Files

Build reads `build/sing/slt`. Keep COPYING with the derived data.
Everything below is relative to `build/sing/joined`.

* `index.json` lists accepted phones and pairs of adjacent phone indices.
  Each phone points into `speaker.npz`. Subtract the sentence offset for
  a local frame number. Ends are exclusive.
* `shared` holds the six unmodified plans' WAVs, the same performances
  with `widen` applied before synthesis, the original narrow frames and
  join measurements. Each WAV is scaled to a peak of 30000 in 16 bits.
* `second` is the archived second round. Compare WAVs only. Its old
  frames cannot be used with the current vocoder.
* `third` holds the comparison reel and the individual test results.
* `ladder` holds five versions of each control sentence. The numbers
  identify Arctic recordings. For example, 3 is arctic_a0003.
* `original` replays the five saved first-round plans if present.
* `before` holds the baseline versions of these folders. Both runs use
  the shared analysis, planner and render. The simpler search also omits vowel balancing.
* `texts.json` gives the expected words, `sphinx.json` or `local.json`
  the decoded words and edit counts. The scale has no word test.

For a single plan use the following command. It writes `take.wav`,
`take.npz` and `take.joins.json`.

```sh
python3.11 -I tools/sing/joined render tools/sing/phrases/row.plan.json --name take
```

## From recording to note

The [shared vocoder](../vocoder) analyses each sentence once. The index
builder looks for rises in voicing near labelled vowel starts and for
high-frequency attacks in stops. It rejects weak or unstable centres and
stops without a usable release. It matches the planner's pronunciations
to the labels to recover stress. Unmatched labels have unknown stress.

Each step in the search chooses the movement from one phone centre to
the next. The shortest path balances context, pitch, stress, level,
duration and the difference across the cut. Missing movements use two
halves from other contexts. The search scores the vowel's harmonics at the
planned pitch and checks for weak releases and unwanted voicing.

The [ladder](../ladder/retime.py) gives the extra time to steady
frames. A stop keeps its release. A long vowel stays near its voiced
centre. Its two halves take their motion from the selected recordings.
A diphthong's exit starts on the planned glide. A gentle correction
towards this speaker's usual vowel fades out at the edges. The pitch
track comes straight from the plan. Pauses stay silent.

## Join measurements

Times count 5 ms hops. Source frames are local to the named recordings.
Start and end mark a hold, a taper or a single cut. Radius counts hops
on each side used for smoothing. Raw dB compares the source spectra.
Seam dB is the larger adjacent jump at the two edges after fitting.
Peak dB is the largest jump in the region including the radius.
Peak frame is the later frame. Percentiles compare with adjacent frames
inside source sentences. Phone percentile uses steps into accepted
centres of that phone when available.

The jump is the RMS difference in 18 band levels in dB. It combines
harmonic and noise power at a common 200 Hz pitch with a −70 dB floor.
It includes level changes. Some windows include a nearby natural burst.
