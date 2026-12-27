# The physics engines' trial

What [docs/PHYSICS.md](../../docs/PHYSICS.md) measured. `trial.h` is what is asked of an engine, `scenes.cpp` the six scenes, and the other files say it in each
engine's words. The engines themselves are not here: take the releases named there, build each with `-O3 -ffp-contract=off -DNDEBUG` (`-msimd128` for WebAssembly;
Jolt also `-DJPH_CROSS_PLATFORM_DETERMINISTIC -fno-rtti`), and link one with its own file and `scenes.cpp`. `rapier/` is a crate that becomes a static library.

    scenes [steps a second] [one scene]      one line of JSON for each: time of a step, what it asked of the memory, a hash of every place in every step
