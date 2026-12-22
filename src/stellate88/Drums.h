// The engine's analog drum models (DRUM operators): BOOM and CLUB kicks and snares, tom, conga, rim, clap,
// hats, cymbal and cowbell, each modelled on its circuit's way of making sound:
//   BOOM KICK   a bridged-T resonator rung by the trigger: a sine that falls a little in pitch, with a click
//   CLUB KICK   a swept oscillator through a waveshaper: a fast pitch dive, a saturated body, a noise click
//   BOOM SNARE  two bridged-T resonators (about 180 and 330 Hz) and high-passed noise (the snappy)
//   CLUB SNARE  two detuned swept oscillators and noise through a low-pass and a high-pass
//   TOM, CONGA  bridged-T resonators with a pitch bend down (the tom with a little noise)
//   RIM         two resonators at 455 and 1667 Hz, very short, through a high-pass and a clipper
//   CLAP        noise through a band-pass at 1 kHz, a sawtooth envelope of four bursts, then a tail
//   HATS        six square oscillators (the classic machine's 205 to 800 Hz) through band-passes and a high-pass
//   CYMBAL      the same metal in three bands with their own decays
//   COWBELL     two squares at 540 and 800 Hz through a band-pass, a fast then a slow decay
#pragma once
#include <cstdint>

namespace s88 {

struct DrumParams {
    int model = 0;
    double sr = 48000;
    float tune = 1;   // frequency multiple (keytracking, ratio, fine)
    float tone = 0.5f; // 0..1, 0.5 the circuit's own
    float snap = 0.5f; // 0..1
    float decay = 1;  // multiple of the circuit's own decay (env.d / 400)
    float accent = 0; // 0..1
};

struct DrumState {
    double t = 0;        // seconds since the hit
    double ph[6] = {};   // oscillator phases
    float e[4] = {};     // envelopes
    float z[12] = {};    // filter states
    float amp = 0;       // the loudest envelope now, for the voice's activity
    bool done = true;
    uint32_t rng = 22222;
    void start(uint32_t seed);
};

// one sample of the model; pm is the operator's modulators (phase modulation of its oscillators)
float drumSample(DrumState& s, const DrumParams& p, float pm);

} // namespace s88
