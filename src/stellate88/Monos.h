// THE MONOSYNTHS' PARTS (docs/CLONES.md): what the one-voice machines share, beside the circuits of Analog.h. An oscillator
// whose waves are mixed before their corners are rounded and that another can set back in the middle of a sample; a divider
// under it; the pair of filters made of one amplifier and two capacitors, a low-pass and a high-pass, whose diodes scream; and
// the filter made of logic inverters. A sample at a time, and nothing allocated.
#pragma once
#include "Analog.h"

namespace s88 {
namespace mono {
using namespace analog;

struct Dice { uint32_t r = 1; double draw() { r = r * 1664525u + 1013904223u; return double(int32_t(r)) / 2147483648.; } };
// cents: where it was left, and a walk that takes seconds to go anywhere and is pulled back. Run it once in some 256 samples
struct Drift {
    Dice d; double off = 0, walk = 0;
    void reset(uint32_t seed, double cents) { d.r = seed * 2654435769u | 1u; for (int i = 0; i < 8; ++i) d.draw(); off = cents * d.draw(); walk = 0; }
    double at() const { return off + 9 * walk; }
    void run() { walk += .0168 * d.draw() - .0016 * walk; }
};

// saw, triangle and pulse at once, each as loud as it is told, rounded together
struct Vco {
    double ph = 0; bool high = true; Rounded r;
    double saw = 0, tri = 0, pulse = 0, plain = 0; bool wrapped = false; double at = 0; // (after a sample: whether it came round, and how long ago)
    void go(double dist, double rest, double step, double d) { // on by DIST, what is left of the sample after it REST of one
        auto after = [&](double past) { return std::clamp(past / step + rest, 0., 1.); };
        const double was = ph; ph += dist;
        if (was < .5 && ph >= .5 && tri != 0) r.c.bend(after(ph - .5), -8 * step * tri);
        if (high && ph >= d) { high = false; r.c.jump(after(ph - std::max(d, was)), -2 * pulse); }
        if (ph >= 1) {
            ph -= 1; wrapped = true; at = after(ph); r.c.jump(at, -2 * saw); if (tri != 0) r.c.bend(at, 8 * step * tri);
            if (!high && d > 0) { high = true; r.c.jump(at, 2 * pulse); }
            if (high && ph >= d) { high = false; r.c.jump(after(ph - d), -2 * pulse); }
        }
    }
    double run(double step, double d, bool sync = false, double syncAt = 0) {
        step = std::clamp(step, 1e-9, .45); wrapped = false; at = 0;
        if (sync) {
            go(step * (1 - syncAt), syncAt, step, d); r.c.jump(syncAt, -2 * ph * saw);
            if (tri != 0) { if (ph >= .5) r.c.bend(syncAt, 8 * step * tri); r.c.jump(syncAt, (ph < .5 ? -4 * ph : 4 * ph - 4) * tri); }
            if (!high && d > 0) { high = true; r.c.jump(syncAt, 2 * pulse); }
            ph = 0; go(step * syncAt, 0, step, d);
        } else go(step, 0, step, d);
        if ((ph < d) != high) { high = ph < d; r.c.jump(.5, high ? 2 * pulse : -2 * pulse); } // (the width moved past where it was)
        plain = saw * (2 * ph - 1) + tri * (ph < .5 ? 4 * ph - 1 : 3 - 4 * ph) + pulse * (high ? 1 : -1);
        return r.put(plain) - pulse * (2 * std::clamp(d, 0., 1.) - 1);
    }
};

// ---- a counter under an oscillator: high for UP of every OF of its turns
struct Divider {
    int n = 0; bool high = true; Rounded r;
    double run(bool tick, double at, int of, int up) {
        if (tick) { n = (n + 1) % of; const bool h = n < up; if (h != high) { high = h; r.c.jump(at, h ? 2 : -2); } }
        return r.put(high ? 1 : -1) - (2. * up / of - 1);
    }
};

// ---- a saw made of a counter's bits: OF steps up, and down again at once. Its first missing harmonic is the OFth
struct Stair {
    double ph = 0; Rounded r; int k = 0;
    double run(double step, int of) {
        step = std::clamp(step, 1e-9, .45); ph += step; double x = ph * of; int to = int(x);
        for (int i = k + 1; i <= to; ++i) r.c.jump(std::clamp((x - i) / (step * of), 0., 1.), i == of ? -2. * (of - 1) / of : 2. / of);
        if (ph >= 1) { ph -= 1; to -= of; } k = to;
        return r.put(2. * k / of - 1 + 1. / of);
    }
};
// a blow and what is left of it (one softer than what still rings comes down to it in some 6 ms): up in no time, then falling by the same share every moment
struct Blow { double v = 0, to = 0, up = 1, down = 1, ease = 1; bool rising = false, falls = false; void hit(double how) { to = how; rising = true; falls = v > how; } void set(double rise, double fall, double sr) { up = step(rise / 3, sr); down = step(fall / 4.6, sr); ease = step(.0015, sr); } double run() { if (rising && falls) { v += (to * .98 - v) * ease; if (v <= to) rising = false; } else if (rising) { v += (to * 1.05 - v) * up; if (v >= to) { v = to; rising = false; } } else v -= v * down; return v; } };

// ---- ONE AMPLIFIER, TWO CAPACITORS (docs/CLONES.md, SNAPPER). A stage of resistor and capacitor and another after it, and
// the output sent back to the foot of the first through an amplifier of K and a pair of diodes. Quiet, it is s^2 + (2 - K) s + 1
// under a 1 (the low-pass, 12 dB an octave) or an s (s + 1) (the high-pass, which falls 6): at K = 2 it sings. The diodes let
// through no more than about one, however loud the output is: so a loud sound drowns the peak and a quiet one screams,
// and what they square off is what is heard as teeth. Solved for in the same sample, by Newton's rule on the diodes' curve
struct Diodes {
    double lean = .08; // how unlike the two are: the even harmonics
    // f(v), and how steep it is there
    double at(double v, double& slope) const { const double t = soft(std::clamp(v + lean, -20., 20.)), z = soft(lean); slope = 1 - t * t; return t - z; }
    // y = p + q f(y), 0 <= q < 1
    double solve(double p, double q, double y) const { for (int i = 0; i < 4; ++i) { double s; const double f = at(y, s), e = (y - p - q * f) / (1 - q * s); y -= std::clamp(e, -2., 2.); if (std::fabs(e) < 1e-9) break; } return y; }
};
struct PairLow {
    Diodes d; double a = 0, b = 0, y = 0;
    void reset() { a = b = y = 0; }
    double run(double x, double g, double k) { // g: tan(w / 2 sr)
        const double G = g / (1 + g), H = 1 - G, sa = a * H, sb = b * H; // (what each gives for nothing)
        // foot F = k f(y); first out = F + c, c = G (x - F) + sa; y = G first + sb
        y = d.solve(G * (G * x + sa) + sb, G * H * k, y);
        double s; const double F = k * d.at(y, s), c = G * (x - F) + sa;
        a = 2 * c - a; b = 2 * y - b;
        return y;
    }
    bool sane() { if (!(std::fabs(a) < 1e4 && std::fabs(b) < 1e4)) { reset(); return false; } if (std::fabs(a) < 1e-18) a = 0; if (std::fabs(b) < 1e-18) b = 0; return true; }
};
struct PairHigh {
    Diodes d; double a = 0, b = 0, y = 0;
    void reset() { a = b = y = 0; }
    double run(double x, double g, double k) {
        const double G = g / (1 + g), H = 1 - G, sa = a * H, sb = b * H;
        // the first capacitor holds c = G (x - F) + sa and gives y = x - c; F = what a second lets through of k f(y): u - (G u + sb)
        y = d.solve(H * x - sa - G * sb, G * H * k, y);
        double s; const double u = k * d.at(y, s), e = G * u + sb, F = u - e, c = G * (x - F) + sa;
        a = 2 * c - a; b = 2 * e - b;
        return y;
    }
    bool sane() { if (!(std::fabs(a) < 1e4 && std::fabs(b) < 1e4)) { reset(); return false; } if (std::fabs(a) < 1e-18) a = 0; if (std::fabs(b) < 1e-18) b = 0; return true; }
};

// ---- THE FILTER OF LOGIC CHIPS (docs/CLONES.md, CRICKET). Two integrators in a ring and an adder, 12 dB an octave a side, as the
// textbook has it; but every amplifier in it is an inverter meant for ones and noughts. One has a gain of some thirty, so
// each needs a thirtieth of what it gives, and near its rails a great deal more: the integrators leak, the ringing stops
// short of singing, and it bends long before it stops, further one way than the other, since its two halves are not alike.
// How far it can go is the supply's to say. With GAIN high and SING it is the same ring in proper amplifiers, and does sing
struct RingFilter {
    double gain = 30, lean = .12, room = 1, swing = 1.6, sing = 0, grip = 0; // (room: a rail; swing: what is across a stage before it bends; grip: how soon it holds its own singing back)
    double lo = 0, md = 0, low = 0, band = 0, high = 0;
    void reset() { lo = md = low = band = high = 0; }
    double needs(double v) const { const double q = v / (room * (v > 0 ? 1 + lean : 1 - lean)); return 1 / std::max(.02, 1 - q * q); }
    void run(double x, double g, double damp) {
        const double leak = 1 / gain; double h = high, b = band, l = low;
        for (int i = 0; i < 3; ++i) {
            // high = (x - d band - low) / a; band = p (md + e high); low = q (lo + f band)
            const double a = 1 + 4 * leak * needs(h), p = 1 / (1 + g * leak * needs(b)), q = 1 / (1 + g * leak * needs(l)), e = g * tanhOver(h / swing), f = g * tanhOver(b / swing);
            const double r = damp - sing + grip * b * b + q * f; h = (x - r * p * md - q * lo) / (a + r * p * e); b = p * (md + e * h); l = q * (lo + f * b);
        }
        high = h; band = b; low = l; md = 2 * b - md; lo = 2 * l - lo;
    }
    bool sane() { if (!(std::fabs(lo) < 1e4 && std::fabs(md) < 1e4)) { reset(); return false; } if (std::fabs(lo) < 1e-18) lo = 0; if (std::fabs(md) < 1e-18) md = 0; return true; }
};

// ---- STRUCK METAL (docs/RACK-MACHINES.md, TRIPHAMMER's anvil): eight ways a thing of iron rings, each a pair of numbers turned by its angle
// every sample and a little smaller each time. KIND goes from a bar free at both ends, by a bell, to a flat plate. The blow is a push as
// long as the face is soft: a hard one reaches the high ones, a soft one only leans on the low.
// It weighs the same however long it is, so that a full blow rings at about 1 and is not flattened by what holds the sum down
struct Struck {
    static constexpr int N = 8;
    double c[N] = {}, s[N] = {}, x[N] = {}, y[N] = {}, much[N] = {}; double push = 0, left = 0, long_ = 1, warm = 0, warmK = 1, was[3] = { -1, -1, -1 }; Dice dice;
    void reset() { for (int i = 0; i < N; ++i) x[i] = y[i] = 0; push = left = warm = 0; }
    void set(double hz, double kind, double secs, double sr) {
        if (hz == was[0] && kind == was[1] && secs == was[2]) return;
        was[0] = hz; was[1] = kind; was[2] = secs;
        static const double BAR[N] = { 1, 2.756, 5.404, 8.933, 13.344, 18.638, 24.812, 31.87 }, BELL[N] = { .5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011 }, PLATE[N] = { 1, 1.594, 2.136, 2.296, 2.917, 3.5, 4.06, 4.831 };
        static const double LB[N] = { 1, .7, .5, .38, .28, .2, .15, .1 }, LL[N] = { .55, 1, .8, .6, .7, .35, .4, .3 }, LP[N] = { 1, .9, .8, .7, .62, .55, .5, .42 };
        const double q = std::clamp(kind, 0., 1.) * 2, t = q < 1 ? q : q - 1; const double *A = q < 1 ? BAR : BELL, *B = q < 1 ? BELL : PLATE, *LA = q < 1 ? LB : LL, *L2 = q < 1 ? LL : LP;
        for (int i = 0; i < N; ++i) {
            const double f = hz * s88m::pow(A[i], 1 - t) * s88m::pow(B[i], t), w = analog::TAU * f / sr, up = f / hz;
            if (w > 2.9) { c[i] = s[i] = much[i] = 0; continue; }
            const double r = s88m::exp(-6.9 / (std::max(.01, secs) * sr) * (.55 + .45 * up)); // (the high ones die first)
            c[i] = r * s88m::cos(w); s[i] = r * s88m::sin(w); much[i] = (LA[i] * (1 - t) + L2[i] * t);
        }
    }
    void hit(double how, double hard, double sr) { long_ = std::max(4., sr * .0042 * s88m::exp2(-4.2 * std::clamp(hard, 0., 1.))); left = long_; push = how; warmK = 1 - s88m::exp(-2.2 / long_); }
    double run() {
        double in = 0; if (left > 0) { const double t = left / long_; in = push * (4 * t * (1 - t) + .22 * dice.draw() * t) * (.75 / (long_ + 1)); left -= 1; }
        warm += (in - warm) * warmK; double out = 0;
        for (int i = 0; i < N; ++i) { const double a = x[i] + in, b = y[i]; x[i] = a * c[i] - b * s[i]; y[i] = a * s[i] + b * c[i]; out += much[i] * y[i]; }
        return out + .6 * warm * long_;
    }
    double loud() const { double e = 0; for (int i = 0; i < N; ++i) e += std::fabs(x[i]) + std::fabs(y[i]); return e; }
    void calm() { for (int i = 0; i < N; ++i) { if (!(std::fabs(x[i]) < 1e5 && std::fabs(y[i]) < 1e5)) { reset(); return; } if (std::fabs(x[i]) + std::fabs(y[i]) < 1e-15) x[i] = y[i] = 0; } }
};

// ---- a wheel that goes round once a turn: what the machines call an LFO. Its shapes, -1 to 1
struct Slow {
    double ph = 0, last = 0, held = 0; Dice d;
    bool run(double step) { ph += step; const bool w = ph >= 1; if (w) { ph -= std::floor(ph); held = d.draw(); } return w; }
    double tri() const { return ph < .25 ? 4 * ph : ph < .75 ? 2 - 4 * ph : 4 * ph - 4; }
    double sine() const { const double t = tri(); return t * (1.5708 - t * t * (.6459 - .0796 * t * t)); }
    double square() const { return ph < .5 ? 1 : -1; }
    double saw() const { return 1 - 2 * ph; }
};

} // namespace mono
} // namespace s88
