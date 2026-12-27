// WHAT THE FOUR COMPLEX VOICES SHARE (docs/COMPLEX-VOICES.md): a sine that is read by phase, a wavefolder whose corners do not
// fold back, a gate that opens like a lamp on a light-sensitive resistor, and a value that glides to where a knob was put.
#pragma once
#include "Analog.h"

namespace s88 {
namespace coast {
using analog::TAU; using analog::Half; using analog::Lead; using analog::soft; using analog::step; using analog::tanhOver;

// sin(2 pi x), x in cycles, to 4 parts in a million: the same on every machine, and cheap enough to ask for forty times a sample
inline double sine(double x) {
    x -= std::floor(x + .5); if (x > .25) x = .5 - x; else if (x < -.25) x = -.5 - x;
    const double a = TAU * x, b = a * a; return a * (1 - b / 6 * (1 - b / 20 * (1 - b / 42 * (1 - b / 72))));
}
inline double turn(double x) { return x - std::floor(x); }

struct Dice { uint32_t s = 1; void seed(uint32_t v) { s = v * 2654435769u + 1; for (int i = 0; i < 3; ++i) next(); } uint32_t next() { return s = s * 1664525u + 1013904223u; } double draw() { return double(int32_t(next())) / 2147483648.; } double part() { return .5 + .5 * draw(); } };

// K of the way in one of so many steps a second (USUAL), as a share of the way in one of FAST: the same journey in the same time
inline double paced(double k, double usual, double fast) { return 1 - s88m::pow(1 - k, usual / fast); }
// what comes in by a cord may be no number: then it is nothing
inline double sound(float x) { return std::isfinite(x) ? double(x) : 0.; }

// a knob's value on its way: it is there at once in a voice that is only beginning
struct Slide { double v = 0, to = 0; void set(double x, bool now) { to = x; if (now) v = x; } double run(double k) { return v += (to - v) * k; } };

// THE FOLDER: five cells in parallel, each doing nothing until the wave is past its own threshold, summed with the wave itself. The
// thresholds and gains are the published ones of the west-coast timbre circuit. It is all straight lines, so what it is over
// a stretch of a sample is known exactly (its integral), and that is what is given: the corners fold back 40 dB less
struct Folder {
    struct Cell { double slope, stop, past, gain; };
    static constexpr Cell cells[5] = { { .8333, .5, .6, -12 }, { .3768, 1.1281, 2.994, -27.777 }, { .2829, 1.5446, 5.46, -21.428 }, { .5743, 1.0338, 1.8, 17.647 }, { .2673, 1.0907, 4.08, 36.363 } };
    double was = 0, sum = 0; bool any = false;
    static double at(double x) { double y = 5 * x; const double a = std::fabs(x), s = x < 0 ? -1 : 1; for (const Cell& c : cells) if (a > c.past) y += c.gain * (c.slope * a - c.stop) * s; return y; }
    static double area(double x) { double y = 2.5 * x * x; const double a = std::fabs(x); for (const Cell& c : cells) if (a > c.past) { const double d = a - c.past; y += c.gain * d * (.5 * c.slope * (a + c.past) - c.stop); } return y; }
    double run(double x) {
        const double now = area(x), d = x - was; double y;
        if (!any) { any = true; y = at(x); } else y = std::fabs(d) > 1e-5 ? (now - sum) / d : at(.5 * (x + was));
        was = x; sum = now; return y;
    }
    // how loud a sine of height G comes out (rms), so that turning the timbre up does not turn it down or up
    static double loud(double g) {
        static const struct T { double v[129]; T() { for (int i = 0; i < 129; ++i) { const double a = .5 * s88m::exp2(i / 24.); double e = 0; for (int k = 0; k < 256; ++k) { const double y = at(a * sine((k + .5) / 1024)); e += y * y; } v[i] = std::sqrt(e / 256); } } } t;
        const double p = std::clamp(24 * s88m::log2(std::max(1e-3, g) / .5), 0., 127.999); const int i = int(p); return t.v[i] + (t.v[i + 1] - t.v[i]) * (p - i);
    }
};

// THE LOW-PASS GATE: loudness and brightness on one lamp. The lamp's light opens it in a few milliseconds and it shuts in the
// dark at its own pace, quick while it is bright and ever slower, so a short knock rings like wood
struct Gate {
    double light = 0, a = 0, b = 0, up = 1, down = 0;
    void reset() { light = a = b = 0; }
    void set(double shut, double sr) { up = step(.0025, sr); down = step(std::max(.004, shut) / 2.2, sr); }
    void lamp(double to) { const double d = to - light; light += d * (d > 0 ? up : down * (.22 + 1.6 * light)); }
    // X through it, OPEN from 0 (the gate as it is) to 1 (it stands aside, and what comes out is as loud as BELL says)
    double run(double x, double open, double sr, double bell = 1) {
        const double l = light + (1 - light) * open, hz = std::min(.44 * sr, 24 * s88m::exp2(9.6 * std::min(1., l))), g = hz / sr * 3.14159265 * (1 + 3.29 * hz / sr * hz / sr), G = g / (1 + g);
        double v = (x - a) * G; const double y = v + a; a = y + v; v = (y - b) * G; const double z = v + b; b = z + v;
        return z * (light * (.35 + .65 * light) * (1 - open) + open * bell);
    }
    void calm() { if (!(std::fabs(a) < 1e4) || !(std::fabs(b) < 1e4)) a = b = 0; if (std::fabs(a) < 1e-18) a = 0; if (std::fabs(b) < 1e-18) b = 0; if (light < 1e-7) light = 0; }
};

// an envelope with four stages in seconds, that is never set back: struck again on the way down, it climbs from there
struct Swell {
    double v = 0, up = 1, fall = 0, off = 0, keep = 0; int at = 0; // 1 up, 2 settling, 0 let go
    void set(double a, double d, double s, double r, double sr) { up = 1 / (std::max(.001, a) * sr); fall = step(std::max(.002, d) / 3, sr); off = step(std::max(.004, r) / 4.6, sr); keep = s; }
    double run() { if (at == 1) { v += up; if (v >= 1) { v = 1; at = 2; } } else if (at == 2) v += (keep - v) * fall; else v -= v * off; return v; }
};

// four times the rate down to one
struct Down4 { Half a, b; void reset() { a.reset(); b.reset(); } double down(const double* y) { const double u = a.down(y[0], y[1]), v = a.down(y[2], y[3]); return b.down(u, v); } void calm() { a.calm(); b.calm(); } };

} // namespace coast
} // namespace s88
