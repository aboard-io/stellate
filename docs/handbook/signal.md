# Follow a signal

A filter starts with a decision about what to keep from the previous sample. Follow that decision through the language, the chip and the host.

## Try a filter

Copy the example into the Stellate SPL editor. Lower the coefficient to soften the sound. The explanation and example live beside the function in the SPL library.

```include
spl-dsp#onepole
```

## Inspect the chip

The compiler translates an effect into DSP-88 instructions. Check the [instruction table](#/microcode-instructions) for the registers an operation reads, then compare the [echo example](#/microcode-echo) with the [machine specification](#/notes-machine-microcode).

## Connect the host

The WebAssembly boundary exposes a C interface. Start here if you own the host.

```include
c-wasm-api#s88_init
```

For the native render loop, read [Engine.h](#/cpp-stellate88-engine). For JavaScript, [AudioKit](#/audio-kit) wraps the host and handles blocks of samples. Compare the same test at the same sample rate and block size before drawing conclusions about a filter.
