// The engine's voice cards (spec section 12): like the programmable polysynths', every voice slot of every track is its
// own circuit with its own tolerances, the same every time the machine is switched on (a hash of the track and
// the slot, never a random number), so a chord is a little alive and a song renders the same twice:
//   tune    a static offset, up to +-6 cents
//   drift   a slow wander of the pitch (two sines at 0.03..0.25 Hz on the song's clock), up to +-4 cents
//   wander  each copy of a unison on a slow random walk of its own, up to +-10 cents (never the same way twice, so the
//           beating of the copies never comes round; the song's clock again, so a song still renders the same)
//   cut     the filter's cutoff, up to +-5 of 127 (about +-0.4 octave)
//   res     the resonance, up to +-6 of 127
//   env     every envelope's times, up to +-15%
// Those are at SLOP 100; the patch's `slop` (0..100, default 15) scales them all, so the default is gentle
// (about +-1 cent, +-0.06 octave, +-2% envelope times) and 0 is a perfect digital chip.
#pragma once
#include <cmath>
#include <cstdint>

namespace s88 {
namespace isd {

struct VoiceCard {
    float tune = 0, cut = 0, res = 0, env = 0; // -1..1 each
    uint64_t seed = 0;
    float rate1 = 0.1f, rate2 = 0.07f, ph1 = 0, ph2 = 0;

    static uint64_t mix(uint64_t x) { // splitmix64
        x += 0x9E3779B97F4A7C15ull;
        x = (x ^ (x >> 30)) * 0xBF58476D1CE4E5B9ull;
        x = (x ^ (x >> 27)) * 0x94D049BB133111EBull;
        return x ^ (x >> 31);
    }
    static VoiceCard make(int track, int slot) {
        VoiceCard c;
        uint64_t h = mix(uint64_t(track) * 64 + uint64_t(slot) + 0x88);
        auto next = [&h]() { h = mix(h); return float(double(h >> 11) / double(1ull << 53)); }; // 0..1
        c.tune = next() * 2 - 1;
        c.cut = next() * 2 - 1;
        c.res = next() * 2 - 1;
        c.env = next() * 2 - 1;
        c.rate1 = 0.03f + next() * 0.12f;
        c.rate2 = 0.1f + next() * 0.15f;
        c.ph1 = next();
        c.ph2 = next();
        c.seed = h;
        return c;
    }
    // a sine-like wave of the phase p (cycles), cheaply (a parabola per half: the drift needs no more)
    static float wave(double p) {
        const float x = float(p - std::floor(p)) * 2 - 1; // -1..1
        return 4 * x * (1 - std::fabs(x));
    }
    // the pitch offset in semitones at time t (seconds on the engine's clock), for a slop of 0..1
    float semis(double t, float slop) const {
        if (slop <= 0) return 0;
        const float d = 0.6f * wave(rate1 * t + ph1) + 0.4f * wave(rate2 * t + ph2);
        return slop * float(tune * 6 + d * 4) / 100;
    }
    // a unison copy's own wander at time t, as a ratio of pitch: a new place every two seconds, gone to smoothly
    static constexpr float WANDER = 10;
    double wander(double t, float slop, int copy) const {
        if (slop <= 0) return 1;
        const uint64_t own = mix(seed + uint64_t(copy));
        const auto place = [own](int64_t i) { return float(double(mix(own + uint64_t(i)) >> 11) / double(1ull << 53)) * 2 - 1; };
        const double at = t * 0.5 + double(own >> 11) / double(1ull << 53); // (each turns at its own moment)
        const double whole = std::floor(at);
        const float x = float(at - whole), a = place(int64_t(whole)), b = place(int64_t(whole) + 1);
        return 1 + double(slop * WANDER * (a + (b - a) * (x * x * (3 - 2 * x)))) * 0.00057762265; // (2^(cents / 1200), which is this so near to 1)
    }
    float cutOffset(float slop) const { return slop * cut * 5; }
    float resOffset(float slop) const { return slop * res * 6; }
    float envScale(float slop) const { return 1 + slop * env * 0.15f; }
};

} // namespace isd
} // namespace s88
