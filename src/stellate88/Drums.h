// The engine's analog drum models (DRUM operators): two families, each voice its circuit's way of making sound.
// Figures and their sources are in docs/CLASSICS.md; tests/classics.cpp holds each voice to them.
//   BOOM KICK    a bridged-T resonator rung by the trigger. For the first 5 ms it is tuned an octave and more up, then its
//                pitch falls a little as it dies; TONE is the low-pass after it, SNAP the trigger heard straight
//   BOOM SNARE   two resonators (TONE from the low to the high) and high-passed noise (SNAP)
//   TOM, CONGA   a resonator whose pitch is higher while it swings wide; the tom with a little low noise behind it
//   RIM, CLAVES  two resonators through a distorting amplifier; one resonator alone
//   CLAP         band-passed noise in three sawtooth bursts and a fourth that is left to fall, with a room behind
//   MARACAS      high-passed noise with a rounded start
//   HATS, CYMBAL, COWBELL   six pulse oscillators that are always running, the same six for all of them, through band-passes,
//                amplifiers that clip, and high-passes. The cymbal has three bands, each with its own fall
//   CLUB KICK    a rounded triangle falling from three times its pitch (TONE: how long that takes), held, then let fall; SNAP
//                is the click and the breath of noise in front of it
//   CLUB SNARE   two rounded triangles a fifth and more apart, and two noises. TONE is how long the noise lasts
//   CLUB TOM     three triangles, the highest the shortest; CLUB RIM three resonators, clipped; CLUB CLAP as CLAP, quicker
//   CLUB CLOSED, CLUB OPEN, CRASH, RIDE   metal of our own: many small modes struck together, with the wash between them, at
//                the coarse steps and rate the machine kept its recordings in. They are of the kind, not a copy
#pragma once
#include <cstdint>

namespace s88 {

struct DrumParams {
    int model = 0;
    double sr = 48000;
    float tune = 1;    // frequency multiple (keytracking, ratio, fine)
    float tone = 0.5f; // 0..1, 0.5 the circuit's own
    float snap = 0.5f; // 0..1
    float decay = 1;   // multiple of the circuit's own decay (env.d / 400)
    float bend = 0, grit = 0; // 0..1: the two knobs only the newer machines have (posY and posZ); 0 is the circuit as built
    float accent = 0;  // 0..1: the height of the trigger, so an accent is brighter as well as louder
};

struct DrumState {
    double t = 0;         // seconds since the hit
    double ph[6] = {};    // oscillator phases, 0..1
    double inc[6] = {};   // and their steps
    float e[6] = {}, m[6] = {}; // envelopes and what each is multiplied by a sample
    float z[64] = {};     // filter states, two each
    float c[96] = {};     // filter coefficients, three each
    float g[8] = {};      // gains
    float amp = 0;        // the loudest envelope now, for the voice's activity
    float held = 0;       // a sample held between the coarse steps
    double step = 0;
    int tick = 0;
    bool done = true;
    uint32_t rng = 22222;
    double at = -1e6;     // when it was struck, seconds of the song's clock
    float since = 1e6f;   // seconds since it was struck before: a trigger's capacitor has charged so far
    float load = 0;       // how hard the others were struck just now, on the same supply
    float luck = 0;       // this hit's own, -1..1: no two are quite alike where the machine was analogue
    /** SEED for its noise; CLOCK, seconds, where the oscillators that never stop have come to */
    void start(uint32_t seed, double clock = 0);
};

// the machines of docs/CLONES.md (DrumsMore.cpp): every model after DR_RIDE
float moreDrums(DrumState& s, const DrumParams& p, float pm);
// one sample of the model; pm is the operator's modulators (its pitch moved by them)
float drumSample(DrumState& s, const DrumParams& p, float pm);

} // namespace s88
