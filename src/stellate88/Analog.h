// ANALOG CIRCUITS (docs/CLASSICS.md): the parts the classic machines are built from. An oscillator's corners rounded off so that
// none folds back, however it is synced or bent; a diode ladder and a transistor ladder solved whole, with the
// feedback in the same sample; the first-order networks round them; and the filter that brings a doubled rate down.
// Everything here runs a sample at a time and allocates nothing.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace analog {

constexpr double TAU = 6.283185307179586;

// tanh(x)/x, what a saturating stage passes of a small change about nothing (a rational form, within .3% to |x| = 5)
inline double tanhOver(double x) {
    const double a = x * x;
    if (a > 25) return 1 / std::fabs(x);
    return (135135 + a * (17325 + a * (378 + a))) / (135135 + a * (62370 + a * (3150 + a * 28)));
}
inline double soft(double x) { return x * tanhOver(x); }

// ---- corners. A wave is written as it is drawn, two samples late; each jump or bend is handed over as it happens and spread
// over the four samples round it (the integrals of a cubic B-spline). after: how long ago it was, in samples, 0..1
struct Corners {
    double q[4] = {};
    void reset() { for (double& v : q) v = 0; }
    static double rise(double x) { // the step's own share, x samples before it (x <= 0)
        const double y = x + 2;
        return x < -1 ? y * y * y * y / 24 : .5 + x * (2. / 3 - x * x * (1. / 3 + x / 8));
    }
    static double ramp(double x) {
        const double y = x + 2;
        return x < -1 ? y * y * y * y * y / 120 : 7. / 30 + x * (.5 + x * (1. / 3 - x * x * (1. / 12 + x / 40)));
    }
    // (q[0] goes with the sample two back)
    void jump(double after, double h) { q[0] += h * rise(after - 2); q[1] += h * rise(after - 1); q[2] -= h * rise(-after); q[3] -= h * rise(-after - 1); }
    void bend(double after, double slope) { q[0] += slope * ramp(after - 2); q[1] += slope * ramp(after - 1); q[2] += slope * ramp(-after); q[3] += slope * ramp(-after - 1); }
};
// the wave's delay line and its corners together: put() the plain wave, get the round one
struct Rounded {
    Corners c; double d1 = 0, d2 = 0;
    void reset() { *this = Rounded(); }
    double put(double plain) {
        const double y = d2 + c.q[0];
        c.q[0] = c.q[1]; c.q[1] = c.q[2]; c.q[2] = c.q[3]; c.q[3] = 0;
        d2 = d1; d1 = plain;
        return y;
    }
};

// ---- half the rate again: two chains of all-passes (Valenzuela and Constantinides, 1983), flat to 20 kHz of 48 and 99 dB down past 28
struct Half {
    double x[8] = {}, y[8] = {};
    void reset() { *this = Half(); }
    double down(double early, double late) {
        static constexpr double c[8] = { 0.040633461, 0.150505129, 0.300757056, 0.460774505, 0.609524315, 0.738503841, 0.84922381, 0.949742784 };
        double a = late, b = early;
        for (int i = 0; i < 8; i += 2) {
            const double u = c[i] * (a - y[i]) + x[i]; x[i] = a; y[i] = u; a = u;
            const double v = c[i + 1] * (b - y[i + 1]) + x[i + 1]; x[i + 1] = b; y[i + 1] = v; b = v;
        }
        return .5 * (a + b);
    }
    void calm() { for (int i = 0; i < 8; ++i) { if (std::fabs(x[i]) < 1e-18) x[i] = 0; if (std::fabs(y[i]) < 1e-18) y[i] = 0; } }
};

// ---- one resistor and one capacitor, (s + zero) / (s + pole) in rad/s: zero 0 is a high-pass, zero = pole nothing
struct Lead {
    double G = 0, m = -1, s = 0;
    void set(double zero, double pole, double sr) { const double g = s88m::tan(std::min(1.5, pole / (2 * sr))); G = g / (1 + g); m = zero / pole - 1; }
    double through() const { return 1 + m * G; }      // what it passes at once
    double rest() const { return m * (1 - G) * s; }   // and what it would give for nothing
    double run(double x) { const double v = (x - s) * G, lp = v + s; s = lp + v; return x + m * lp; }
};
// a one-pole follower's step for a time constant
inline double step(double tau, double sr) { return 1 - s88m::exp(-1 / (std::max(1e-6, tau) * sr)); }

// ---- THE DIODE LADDER: four capacitors one above the other with diodes between, so that each stage pulls on the one below. The
// lowest is half the others' size. fb: the network the feedback passes, solved with it. Small signals: 24 dB an octave,
// the ringing at sqrt 2 times w, and a loop gain of 17 to sing (Stinchcombe's analysis; the tanh pairs are the diodes')
struct DiodeLadder {
    static constexpr int nets = 5;
    double s[4] = {}, v[4] = {}, u = 0; Lead fb[nets];
    void reset() { for (int i = 0; i < 4; ++i) s[i] = v[i] = 0; u = 0; for (Lead& l : fb) l.s = 0; }
    // g: tan(w / 2 sr); k: the loop's gain; feed: what comes round, for the tap on the resonance knob
    double run(double x, double g, double k, double& feed) {
        double A = 1, B = 0; // the network's answer to y: A y + B
        for (const Lead& l : fb) { B = B * l.through() + l.rest(); A *= l.through(); }
        const double t0 = tanhOver(u), t1 = tanhOver(v[0] - v[1]), t2 = tanhOver(v[1] - v[2]), t3 = tanhOver(v[2] - v[3]), t4 = tanhOver(v[3]);
        // each stage in terms of the one above it and of the current J coming in at the foot
        double a, b, c;
        double d = 1 / (1 + 2 * g * t1);
        a = s[0] * d; b = 2 * g * t1 * d; c = 2 * g * d;
        const double a1 = a, b1 = b, c1 = c;
        d = 1 / (1 + g * (t1 * (1 - b1) + t2));
        const double a2 = (s[1] + g * t1 * a1) * d, b2 = g * t2 * d, c2 = g * t1 * c1 * d;
        d = 1 / (1 + g * (t2 * (1 - b2) + t3));
        const double a3 = (s[2] + g * t2 * a2) * d, b3 = g * t3 * d, c3 = g * t2 * c2 * d;
        d = 1 / (1 + g * (t3 * (1 - b3) + t4));
        const double a4 = (s[3] + g * t3 * a3) * d, c4 = g * t3 * c3 * d;
        const double y = (a4 + c4 * t0 * (x - k * B)) / (1 + c4 * t0 * k * A);
        double f = y; for (Lead& l : fb) f = l.run(f);
        u = x - k * f;
        const double J = t0 * u;
        v[3] = y; v[2] = a3 + b3 * v[3] + c3 * J; v[1] = a2 + b2 * v[2] + c2 * J; v[0] = a1 + b1 * v[1] + c1 * J;
        for (int i = 0; i < 4; ++i) s[i] = 2 * v[i] - s[i];
        feed = f;
        return y;
    }
    bool sane() { for (int i = 0; i < 4; ++i) { if (!(std::fabs(s[i]) < 1e4)) { reset(); return false; } if (std::fabs(s[i]) < 1e-18) s[i] = 0; } return true; }
};

// ---- THE TRANSISTOR LADDER: four like stages, each a pair of transistors passing on tanh of what is across it, and none
// loading the one before. 24 dB an octave; it rings at its own w, and sings at a loop gain of 4 (Stinchcombe). Nothing
// makes up what the feedback takes from the bottom. fb: the capacitors the feedback goes through
struct TransistorLadder {
    double s[4] = {}, v[4] = {}, u = 0; Lead fb;
    // what the circuit has besides (tools/circuit/ladder.cpp): the resistors it plays into, which are felt when little current runs, so
    // that a low resonance dies; and how unlike the two at the foot are, in units of two thermal voltages: even harmonics
    double leak = 0, lean = 0;
    void into(double ohms, double farads, double sr) { leak = 1 / (4 * ohms * farads * sr); }
    void reset() { for (int i = 0; i < 4; ++i) s[i] = v[i] = 0; u = 0; fb.s = 0; }
    double run(double x, double g, double k) {
        const double A = fb.through(), B = fb.rest(), t0 = tanhOver(u);
        double a = 0, c = 0, in = t0; x += lean; // each stage as a + c J, J the input and all that comes round
        double as[4], cs[4], ts[4];
        for (int i = 0; i < 4; ++i) {
            ts[i] = tanhOver(v[i]); const double d = 1 / (1 + g * ts[i] + (i == 3 ? leak : 0));
            a = (s[i] + g * in * a) * d; c = i ? g * in * c * d : g * t0 * d; as[i] = a; cs[i] = c; in = ts[i];
        }
        const double y = (a + c * (x - k * B)) / (1 + c * k * A), f = fb.run(y);
        u = x - k * f;
        for (int i = 0; i < 4; ++i) { v[i] = as[i] + cs[i] * u; s[i] = 2 * v[i] - s[i]; }
        return v[3];
    }
    bool sane() { for (int i = 0; i < 4; ++i) { if (!(std::fabs(s[i]) < 1e4)) { reset(); return false; } if (std::fabs(s[i]) < 1e-18) s[i] = 0; } if (std::fabs(fb.s) < 1e-18) fb.s = 0; return true; }
};

// ---- an oscillator with a jack for each wave: saw, triangle and pulse at once, each -1 to 1 and rounded by itself
struct ThreeWaves {
    double ph = 0; bool high = true; Rounded s, t, p; double saw = 0, tri = 0, pulse = 0;
    void run(double step, double d) {
        step = std::clamp(step, 0., .45); const double was = ph; ph += step;
        auto after = [&](double past) { return std::clamp(past / step, 0., 1.); };
        if (was < .5 && ph >= .5) t.c.bend(after(ph - .5), -8 * step);
        if (high && ph >= d) { high = false; p.c.jump(after(ph - std::max(d, was)), -2); }
        if (ph >= 1) {
            ph -= 1; const double a = after(ph); s.c.jump(a, -2); t.c.bend(a, 8 * step); if (!high) { high = true; p.c.jump(a, 2); }
            if (ph >= d) { high = false; p.c.jump(after(ph - d), -2); }
        }
        if ((ph < d) != high) { high = ph < d; p.c.jump(.5, high ? 2 : -2); }
        saw = s.put(2 * ph - 1); tri = t.put(ph < .5 ? 4 * ph - 1 : 3 - 4 * ph); pulse = p.put(high ? 1 : -1);
    }
};

// ---- A SPRING, as a line that carries high sounds slower than low ones and gives back what reaches its end: a chain of
// stretched all-passes and a delay, going round (Valimaki, Parker and Abel, 2010), and a low-pass where the coil stops
struct Spring {
    static constexpr int M = 48, K = 8; double a[M][K] = {}, line[4096] = {}, lp[3] = {}, hp = 0; int at = 0, w = 0, len = 2000, k = 5; double g = .62, back = -.62, cut = .4;
    void set(double seconds, double sr, double turn, double spread) { len = std::clamp(int(seconds * sr), 16, 4095); k = std::clamp(int(sr / 9000 + .5), 1, K); back = -turn; g = spread; cut = step(1 / (TAU * 3800), sr); }
    void reset() { for (auto& r : a) for (double& v : r) v = 0; for (double& v : line) v = 0; for (double& v : lp) v = 0; hp = 0; at = w = 0; }
    double run(double x) {
        double y = x + back * line[(w - len) & 4095];
        for (int i = 0; i < M; ++i) { double& z = a[i][at]; const double v = y - g * z; y = g * v + z; z = v; }
        if (++at >= k) at = 0;
        lp[0] += (y - lp[0]) * cut; lp[1] += (lp[0] - lp[1]) * cut; lp[2] += (lp[1] - lp[2]) * cut; hp += (lp[2] - hp) * .008; const double out = lp[2] - hp;
        line[w] = std::fabs(out) < 1e-18 ? 0 : out; w = (w + 1) & 4095;
        return out;
    }
};

// ---- ONE FILTER CHIP that can be any of the old ones, or something between two of them (docs/CLASSICS.md). Four OTA stages
// in a row, every one of them brought out, and the way back from the last through a cell of its own. Each stage passes tanh
// of the difference across it, so what is bent is the movement and not the level. CHIP is what tells one maker's from another's:
//   room    how much is across a stage before it bends;  lean  how far to one side, which is where even harmonics come from
//   floor   how far a stage's output can go one way. Each stage turns its sound over, so the side changes at every one
//   rail    how far it can go either way;  knee, askew  how the way back bends, and how far to one side
//   keep    how much of the bottom is spared as the resonance rises: 1 is all of it (what goes back is the output less the input)
// It rings at w and sings at a loop gain of 4.
struct Chip { double room, lean, floor, rail, knee, askew, keep; };
constexpr Chip CHIP_CLEAN = { 6, .02, 1e9, 5, 1.2, .06, .12 };       // the later five-voice's: clean until it clips, and then mostly a second harmonic
constexpr Chip CHIP_ROUND = { 2.65, .01, .75, 1e9, 1.54, 0, 0 };     // the first one's: one volt and no further, and a way back that is squared off before that
constexpr Chip CHIP_POLES = { 3.2, .02, 1e9, 4, .8, .02, 1 };        // the twelve-voice's: its bottom held whatever the resonance

// The stages mixed give every other shape. With p one stage, low-passes are p^n, high-passes (1 - p)^n, and the others as
// said. Eight sets of weights make fifteen of them, because the first stage can be moved up out of hearing: then the taps
// after it are one pole fewer, and three poles are left in the loop, which ring higher and need twice the gain to sing
constexpr int poleModes = 15;
struct Shape { double mix[5]; bool first; };
constexpr Shape POLES[poleModes] = {
    { { 0, 0, 0, 0, 1 }, true }, { { 0, 0, 0, 0, 1 }, false }, { { 0, 0, 1, 0, 0 }, true }, { { 0, 0, 1, 0, 0 }, false }, // low, 24, 18, 12 and 6 dB an octave
    { { 0, 1, -3, 3, -1 }, false }, { { 0, 1, -2, 1, 0 }, false }, { { 0, 1, -1, 0, 0 }, false },                        // high, 18, 12, 6
    { { 0, 0, 4, -8, 4 }, true }, { { 0, 2, -2, 0, 0 }, true },                                                          // band, 12 a side and 6 (made as loud at the top as the rest)
    { { 0, 1, -2, 2, 0 }, false }, { { 0, 1, -3, 6, -4 }, false },                                                       // notch; and three stages of phase with the sound itself
    { { 0, 1, -2, 1, 0 }, true }, { { 0, 1, -3, 3, -1 }, true }, { { 0, 1, -2, 2, 0 }, true }, { { 0, 1, -3, 6, -4 }, true }, // high 12, high 18, notch and phase again, through the first stage
};
struct FilterChip {
    double s[4] = {}, t[4] = { 1, 1, 1, 1 }, back = 0;
    void reset() { *this = FilterChip(); }
    double run(double x, double g, double k, const Chip& c, const Shape& to) {
        double a = 0, b = 1, as[4], bs[4], gs[4] = { to.first ? g : std::min(1e3, 330 * g), g, g, g };
        for (int i = 0; i < 4; ++i) { const double G = gs[i] * t[i], d = 1 / (1 + G); a = (s[i] + G * a) * d; b *= G * d; as[i] = a; bs[i] = b; }
        const double kt = k * tanhOver(back * c.knee + c.askew), in0 = x * (1 + c.keep * kt), y = (a + b * in0) / (1 + b * kt), u = in0 - kt * y; double in = u, out = to.mix[0] * u, side = 1;
        for (int i = 0; i < 4; ++i, side = -side) {
            const double v = as[i] + bs[i] * u; t[i] = tanhOver((in - v) / c.room + c.lean); double n = 2 * v - s[i];
            if (std::fabs(n) > c.rail) n = n > 0 ? c.rail + soft(n - c.rail) : soft(n + c.rail) - c.rail;
            if (side * n < -c.floor) n = -side * (c.floor + .4 * soft((-side * n - c.floor) / .4)); // (it has no further to go that way)
            s[i] = n; in = v; out += to.mix[i + 1] * v;
        }
        back = y; return out;
    }
    bool sane() { for (double& v : s) { if (!(std::fabs(v) < 1e4)) { reset(); return false; } if (std::fabs(v) < 1e-18) v = 0; } return true; }
};

// ---- THE STATE VARIABLE FILTER: two integrators in a ring, 12 dB an octave, whose low, middle and high are there at once. One
// knob goes from the low through the notch, where there is as much of each, to the high. It is nearly clean, and never
// sings: what limits its ringing is a pair of diodes from the middle, which let a little more of it go once it is loud, so a
// loud sound rings less than a quiet one; and after them the amplifiers' own rails. (1 here is about three volts there)
struct StateFilter {
    static constexpr double ROOM = 7.9, RAIL = 4.3, DIODE = .16;
    double lo = 0, md = 0, tl = 1, tm = 1, bent = 0, low = 0, band = 0, high = 0;
    void reset() { *this = StateFilter(); }
    // the resonance knob's own network, 0 to 1: a Q of a third, to as much as the parts allow
    static double damping(double knob) { const double w = 1 - knob; return .012 + w / (.33 + .5 * w * knob); }
    void run(double x, double g, double damp) {
        const double r = damp + DIODE * bent, a = g * tm, b = g * tl;
        // high = x - r band - low, band = md + a high, low = lo + b band
        high = (x - (r + b) * md - lo) / (1 + a * (r + b)); band = md + a * high; low = lo + b * band;
        tm = tanhOver(high / ROOM); tl = tanhOver(band / ROOM); md = stop(2 * band - md); lo = stop(2 * low - lo);
        const double q = band * band * band * band; bent = q / (1 + q);
    }
    static double stop(double v) { return std::fabs(v) < RAIL ? v : v > 0 ? RAIL + soft(v - RAIL) : soft(v + RAIL) - RAIL; }
    // what: 0 the low, .5 the notch, 1 the high
    double at(double what) const { return low * (1 - what) + high * what; }
    bool sane() { if (!(std::fabs(lo) < 1e4) || !(std::fabs(md) < 1e4)) { reset(); return false; } if (std::fabs(lo) < 1e-18) lo = 0; if (std::fabs(md) < 1e-18) md = 0; return true; }
};

// ---- a capacitor charged through a resistor toward more than it is let reach, then let down to where it is held. It is
// never emptied: struck again on the way down, it climbs from there. OVER: what it aims at, against its peak
struct Contour {
    enum { Rest, Up, Down };
    double v = 0, up = 1, down = 1, off = 1, over = 1.5, hold = 0; int at = Rest;
    // attack: seconds from nothing to the peak. fall and let go: time constants
    void set(double attack, double fall, double letGo, double sustain, double sr) { up = step(std::max(5e-4, attack) / s88m::log(over / (over - 1)), sr); down = step(fall, sr); off = step(letGo, sr); hold = sustain; }
    double run() {
        if (at == Up) { v += (over - v) * up; if (v >= 1) { v = 1; at = Down; } }
        else if (at == Down) v += (hold - v) * down;
        else v -= v * off;
        return v;
    }
};

} // namespace analog
} // namespace s88
