# After Rain

Run from the repository root. The SDK plays a saved gesture per note in a browser or Node.
Inference is a separate offline tool. The DAW needs neither Python nor weights to play the saved songs.

## Reproduce the piano takes

Use Python 3.12, Node, and the repository's installed dependencies. These revisions correspond to
the Timestral 1.0.0 runtime, sheet2midi curve code and Timestral Musicality piano-concert checkpoint.
Only the two checkpoint files are needed from the last project.

```sh
mkdir -p build/perf/checkpoints/piano-concert
python3.12 -m venv build/perf/v
build/perf/v/bin/python -m pip install torch numpy safetensors huggingface_hub \
  git+https://github.com/mistralai/timestral.git@a534bdbd244d64f3d9d743f46c7bf6fc330ed4ff \
  git+https://github.com/GabrielRw/sheet2midi.git@71c86e064e990b33dd9957be3db601e24afeb6c9
for file in config.json model.safetensors; do
  curl -fLsS "https://raw.githubusercontent.com/GabrielRw/timestral-musicality/639e61f4905ce6ca857b6643d96d37779e12c794/checkpoints/piano-concert/$file" -o "build/perf/checkpoints/piano-concert/$file"
done
PYTHON=build/perf/v/bin/python node tools/performer/compare.mjs
```

The printed phrase map is Stellate's own analysis, with Score Player at its default 50.
In the second take the first four beats seed the model. Concert then forecasts
four beats at a time, advancing two beats between windows. The adapter integrates the
tempo curve and normalizes total time. It combines hand displacement, timing,
velocity and articulation into gestures. Both takes leave sustain off.
A missing local checkpoint stops the run. No remote inference or synthetic fallback.

The generated score and concert plan in build/perf belong together. After a score edit,
forecast again. To replay an unchanged score use
`node tools/performer/compare.mjs build/perf/concert.json`.
The two JSON songs are editable, and the raw renders are interleaved stereo float32 at 48 kHz.
For the supplied comparison the only mastering was constant gain per file to match
integrated loudness and a half-second fade over the release.

## Courtyard

Run `node tools/compose/bayati-courtyard.cjs --dialogue --write` then
`node tools/performer/bayati.mjs`. This example interprets a different part per instrument
with written gestures, keeping the tuned notes and bow pitch curves. It does not use Timestral.

## Oud and violin experiment

The small spacing rule runs entirely in JavaScript. Run the Courtyard example above,
then `node tools/performer/strings.mjs Simple`. It measures the space before and after
a note in doublings (70 ms to 2 s), centers the predicted changes per instrument,
and keeps the violin's written accents and all ornaments. The conversion from
recorded levels to MIDI velocity and gate is a listening choice.

For the optional offline comparison use the same Python environment with SciPy,
FFmpeg on PATH, and local paths in OUD and VIOLIN to the supplied solo recordings.
Use the Timestral-5M base config and safetensors in build/perf/checkpoints/base
(Hugging Face mistralai/Timestral-5M revision bdd20cfc15a3fea0e4cb5ccef37f8d3ca7aa335f).
Keep recordings, weights and context arrays local.

```sh
build/perf/v/bin/python tools/performer/taqsim.py "$OUD" "$VIOLIN"
build/perf/v/bin/python tools/performer/fit_touch.py "$OUD" "$VIOLIN"
node tools/performer/strings.mjs prepare
build/perf/v/bin/python tools/performer/forecast_strings.py
node tools/performer/strings.mjs Learned
```

Each recording is split chronologically 70/15/15 for fitting, checkpoint selection
and testing. Spectral changes are approximate attacks. The targets are peak level
over the first 60 ms and relative level just before the next attack. The neural
test uses 32 observed attacks to forecast eight, with the gaps known. Rendering
instead rolls forward one attack at a time with score feedback. These measurements
do not test style transfer to other musicians, pitch or maqam.
