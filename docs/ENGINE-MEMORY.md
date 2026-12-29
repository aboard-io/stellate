# Diagnose a missing sound

If a song plays but one part is silent, check the engine’s omission report first. An instrument that failed to load and a muted track can sound the same. Only the first needs more memory.

## How much fits

```include
source:heap-budget
```

Read [the browser heap settings](../wasm/build.sh) and [the allocation checks](../src/stellate88/Heap.cpp) together. `fits` checks the current budget. `more` can request extra space. Leave the reserve intact for small edits, status reports and calls from the page.

## Measure one variable

Use a private engine build so a measurement on one branch cannot change another branch’s results. From the repository root, run one group at a time.

```sh
JOBS=4 S88_ENGINE_DIR=build/mine sh wasm/build.sh
S88_ENGINE=build/mine node tools/memory_limits.mjs songs
```

Choose `sounds` for a single voice, `effects` for an insert, `takes` for recording buffers or `bands` for the composer’s instrument choices. Record the sample rate, heap ceiling and song alongside the result.

Measure a cold start, then open a second song in the same session. Compare the peak while the song loads with the steady state after playback starts. A high browser heap after the second load can reflect earlier growth. Check live allocations before treating it as a leak.

## Keep playback running

Prepare large buffers on the message thread. If an allocation fails, report the affected part through [Reckon](../src/stellate88/Reckon.h). Listen for the rest of the song and verify that it keeps playing. Repeat with the part removed to isolate its cost.
