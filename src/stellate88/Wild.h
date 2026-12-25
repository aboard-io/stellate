// WILD (docs/WILD.md): people, birds, machines and stranger bodies as operators, each a physical description and none a
// recording. The models: SHOUT, CROWD and ANSWER (Shout.cpp), SYRINX (Syrinx.cpp), GEARS, PRESS, STEAM and BRAKE
// (Machine.cpp), SWARM, SCRAPE, ICE, WHISTLER and BODY (Strange.cpp), SEA, HELICOPTER and SHOT (Outdoors.cpp), CLAPS,
// TELEPHONE, FRET, BREATH and SWELL (Indoors.cpp), TUTTI (Tutti.cpp). This file is what they share.
// Every model takes its modulators' sum as a push: a pressure, a force or a load. So a kick can drive a shout, and a
// bird can blow a body. Real-time rules as Kinds.h.
#pragma once
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace kind {
namespace wild {

constexpr float TAU = 6.28318530717958648f;

// a sine of a phase in cycles (error under 1e-5): the models run many of them a sample
inline float sin1(float p) {
    p -= std::floor(p);
    if (p > 0.75f) p -= 1; else if (p > 0.25f) p = 0.5f - p;
    const float x = p * TAU, q = x * x;
    return x * (1 - q * (0.166666667f - q * (0.00833333333f - q * (0.000198412698f - q * 2.75573192e-6f))));
}
inline float cos1(float p) { return sin1(p + 0.25f); }

// The harmonics of an oscillator that stands still near one point of its cycle and hurries round the rest (a
// saddle-node on its circle: labia and wings both begin this way): 1, r, r^2 ... summed in closed form, no average.
// r 0 is a sine, r near 1 a train of pulses.
inline float pulses(float phase, float r) {
    const float c = cos1(phase);
    return (c - r) / (1 - 2 * r * c + r * r) * (1 - r * r);
}
// the largest r whose partials are 60 dB down where they would fold back
inline float tame(float r, float hz, float sr) {
    const float most = s88m::exp(-6.9f * hz / (0.5f * sr));
    return std::min(r, most);
}

// a control that moves in a line over each control block
struct Ramp {
    float v = 0, d = 0;
    void to(float t, int n) { if (n <= 0) { v = t; d = 0; } else d = (t - v) / float(n); }
    float next() { return v += d; }
};

// A two-pole filter by the trapezoidal rule. It keeps its state's energy when it is retuned, so a formant may move at
// any speed and it cannot run away.
struct Svf {
    float a1, a2, a3, k, s1, s2;
    void set(float hz, float width, float sr) { // (width: the bandwidth in hertz)
        const float f = clip(hz, 10, 0.45f * sr), g = s88m::tan(3.14159265f * f / sr);
        k = clip(width / f, 0.004f, 4);
        a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    float bp = 0;
    float low(float x) {
        const float v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
        s1 = snap0(2 * v1 - s1); s2 = snap0(2 * v2 - s2);
        bp = v1;
        return v2;
    }
    float peak(float x, float over) { const float l = low(x); return l + 1.3f * over * bp + over * (x - k * bp - l); } // (a resonance with something left above it)
    float band(float x) { low(x); return bp * k; } // (one at its middle)
};

// one ringing mode as a turning arrow: exact pitch, and its loss is its length, so it is stable however it is moved
struct Mode {
    float x, y, c, s, g;
    void set(float hz, float t60, float sr, float level) {
        const float f = hz / sr;
        if (!(f < 0.45f) || !(f > 0)) { c = s = g = 0; return; } // (over what can be heard here: silent, and its state let go)
        const float r = s88m::exp(-6.9078f / (std::max(t60, 0.002f) * sr));
        c = r * cos1(f); s = r * sin1(f); g = level;
    }
    float tick(float push) {
        const float nx = c * x - s * y + push * g, ny = s * x + c * y;
        x = snap0(nx); y = snap0(ny);
        return y;
    }
};

// slow chance: a smooth wander about 0, within about 1 either way, by its own clock
struct Wander {
    float a, b, t;
    float step(Rng& r, float cycles) { // (cycles: how much of its period passes in this control block)
        t += cycles;
        if (t >= 1) { t -= std::floor(t); a = b; b = r.bi(); }
        return a + (b - a) * t * t * (3 - 2 * t);
    }
};

struct Pole { float y; float low(float x, float k) { return y = snap0(y + k * (x - y)); } };
inline float poleK(float hz, float sr) { return 1 - s88m::exp(-TAU * std::min(hz, 0.45f * sr) / sr); }

struct NoDc { float y, x; float high(float in) { const float o = in - x + 0.9985f * y; x = in; return y = snap0(o); } }; // (the average let go)

// a soft limit that is a straight line while small
inline float soft(float x) { return x / (1 + std::fabs(x)); }
inline float knee(float x) { const float a = std::fabs(x); return a < 0.7f ? x : (x < 0 ? -1.f : 1.f) * (0.7f + 0.55f * (a - 0.7f) / (0.55f + a - 0.7f)); } // (never over 1.25)

// what feeds an operator can be any size; a push is held to a size a body could take
inline float push(float pm) { return pm == pm ? clip(pm, -6, 6) : 0.f; }

// strokes, turns and chirps a beat, from a knob: the machine keeps the song's time
inline float perBeat(float knob) {
    static const float R[13] = { 0.25f, 0.5f, 1, 1.5f, 2, 3, 4, 6, 8, 12, 16, 24, 32 };
    return R[std::clamp(int(clip(knob, 0, 1) * 12 + 0.5f), 0, 12)];
}

// a model's state may be larger than the operator's 2048 bytes: these live in its memory
template <class T> inline T& big(Mem m) {
    static_assert(sizeof(T) <= memLen * sizeof(float), "it fits the operator's memory");
    return *reinterpret_cast<T*>(m.buf);
}

} // namespace wild

extern const Model WILD_SHOUT, WILD_CROWD, WILD_ANSWER;                              // Shout.cpp
extern const Model WILD_SYRINX;                                                      // Syrinx.cpp
extern const Model WILD_GEARS, WILD_PRESS, WILD_STEAM, WILD_BRAKE;                   // Machine.cpp
extern const Model WILD_SWARM, WILD_SCRAPE, WILD_ICE, WILD_WHISTLER, WILD_BODY;      // Strange.cpp
extern const Model WILD_SEA, WILD_HELICOPTER, WILD_SHOT;                             // Outdoors.cpp
extern const Model WILD_CLAPS, WILD_TELEPHONE, WILD_FRET, WILD_BREATH, WILD_SWELL;   // Indoors.cpp
extern const Model WILD_TUTTI;                                                       // Tutti.cpp

} // namespace kind
} // namespace s88
