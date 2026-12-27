// AMP (docs/STELLATE88.md 71.2; FxLib.h): a guitar amplifier and its cabinet, from the circuit and the loudspeaker, no
// recording of either. One amplifier, so what goes in is made mono and comes out of both sides alike.
//
//   two TRIODES  a 12AX7 on a 100 kilohm load and 300 V: the plate's voltage against the grid's, solved once from the
//                published fit of the valve's current (Koren 1996) and its load line, read from a table. The grid draws
//                current above the cathode: it holds the wave there and charges the coupling capacitor, so a loud note
//                moves the bias and the clipping leans one way, then comes back over some 20 ms. GAIN is the pot between
//   TONE STACK   the bass, middle and treble network of the American and British amplifiers: its third-order transfer
//                worked out from its seven parts (Yeh and Smith 2006), so the three knobs pull on each other as they do
//   POWER        a push-pull pair: soft at first (the two halves cross over), held at the supply. The supply SAGS as the
//                pair draws on it (a rectifier's resistance, a reservoir of 60 ms). MASTER drives it; past the transformer
//   CABINET      the cone's resonance in its box, its breakup from 2 to 4 kHz, the steep fall above 5 kHz; a 1X12 open at
//                the back, a closed 4X12, a 1X15 for a bass; OFF leaves the amplifier bare (for an impulse after it)
//
// At four times the rate (Over4, Shaper.h: twice over 50 kHz), the cabinet at the track's.
#include "FxLib.h"
#include "Shaper.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace fxl {

namespace {
constexpr double TAU = 6.283185307179586;
inline double u01(float p) { return double(clampf(p, 0, 100)) / 100; }

// A curve read from a table with its integral beside it, straight between its points and level past its ends: what it gives
// for a step of the wave is its mean over the step (as Shaper.h's), so a hard stage folds back far less
struct Curve {
    static constexpr int N = 4096;
    double lo = 0, per = 1; // (its first point; points a unit)
    double y[N + 1] = {}, sum[N + 1] = {};
    template <class F> void make(double from, double to, const F& f) {
        lo = from; per = N / (to - from);
        for (int i = 0; i <= N; ++i) y[i] = f(from + i / per);
        for (int i = 0; i < N; ++i) sum[i + 1] = sum[i] + 0.5 * (y[i] + y[i + 1]) / per;
    }
    struct Last { double x = 0, whole = 0; bool any = false; };
    double whole(double x) const {
        const double p = (x - lo) * per;
        if (!(p > 0)) return (x - lo) * y[0]; // (what is not a number too: as a place in the table it is far outside it, on an Intel chip)
        if (p >= N) return sum[N] + (x - lo - N / per) * y[N];
        const int i = int(p); const double t = p - i;
        return sum[i] + (y[i] + 0.5 * (y[i + 1] - y[i]) * t) * t / per;
    }
    double at(double x) const { const double q = (x - lo) * per, p = q > 0 ? std::min(q, double(N)) : 0; const int i = std::min(int(p), N - 1); return y[i] + (y[i + 1] - y[i]) * (p - i); }
    float step(double x, Last& l) const {
        const double w = whole(x), d = x - l.x;
        const double out = !l.any ? at(x) : std::fabs(d) > 1e-4 ? (w - l.whole) / d : at(0.5 * (x + l.x));
        l = { x, w, true };
        return float(out);
    }
};

// a valve's stage: the plate's swing (hundreds of volts, turned over so up is up) for the voltage that reaches its grid, from
// its bias. Over 1.1 the grid draws current through the resistor before it, and is held
struct Triode : Curve {
    static constexpr double BIAS = -1.4;
    static double plate(double grid) {
        double lo = 0, hi = 300;
        for (int i = 0; i < 40; ++i) { // (the load line falls as the valve's current rises: one crossing)
            const double v = 0.5 * (lo + hi), q = 600 * (0.01 + grid / std::sqrt(300 + v * v));
            const double e = v / 600 * (q > 40 ? q : s88m::log(1 + s88m::exp(q)));
            const double ip = e > 0 ? 2 * s88m::pow(e, 1.4) / 1060 : 0;
            (300 - 100e3 * ip > v ? lo : hi) = v;
        }
        return 0.5 * (lo + hi);
    }
    Triode() {
        const double rest = plate(BIAS);
        make(-9, 27, [&](double v) { const double over = v - 1.1; return (rest - plate(BIAS + (over > 0 ? 1.1 + over / (1 + 3 * over) : v))) / 100; });
    }
};
const Triode& triode() { static const Triode t; return t; }
// the pair: each half its own side, a little of the cross-over between them, held at what the supply gives (1)
struct Pair : Curve {
    Pair() { make(-12, 12, [](double u) { const double a = std::fabs(u), w = u * (a + 0.35) / (a + 0.45); return w / std::sqrt(std::sqrt(1 + w * w * w * w)); }); }
};
const Pair& pair() { static const Pair p; return p; }

struct Bq { // a biquad, transposed direct form II
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    float run(float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
    // k: 0 a low-pass, 1 a high-pass, 2 a peak of db
    void set(int k, double hz, double q, double db, double sr) {
        const double w = TAU * std::min(hz, 0.45 * sr) / sr, c = s88m::cos(w), s = s88m::sin(w), al = s / (2 * q), A = s88m::pow(10.0, db / 40);
        const double a0 = k == 2 ? 1 + al / A : 1 + al, n0 = k == 0 ? (1 - c) / 2 : k == 1 ? (1 + c) / 2 : 1 + al * A;
        const double n1 = k == 0 ? 1 - c : k == 1 ? -(1 + c) : -2 * c, n2 = k == 2 ? 1 - al * A : n0;
        b0 = float(n0 / a0); b1 = float(n1 / a0); b2 = float(n2 / a0); a1 = float(-2 * c / a0); a2 = float((k == 2 ? 1 - al / A : 1 - al) / a0);
    }
    void flush() { if (std::fabs(z1) < 1e-20f) z1 = 0; if (std::fabs(z2) < 1e-20f) z2 = 0; }
};
struct Cone { double box, boxQ, dip, dipDb, p1, d1, p2, d2, top; };
constexpr Cone CONE[3] = { { 88, 1.0, 480, -4, 2300, 5, 3600, 5, 4900 },   // 1X12 OPEN
                           { 104, 1.5, 420, -3, 2100, 4, 3000, 6, 4700 },  // 4X12
                           { 52, 0.9, 700, -4, 1500, 4, 2600, 3, 3600 } }; // 1X15

class Amp final : public Fx {
public:
    void prepare(double rate) override { sr = rate; over.prepare(rate); hi = over.times * rate; triode(); pair(); reset(); }
    const float* lateDry(int c) const override { return dry[c]; }
    void reset() override {
        for (double& v : ts) v = 0;
        cap1 = cap2 = hp = supply = xf = lo1 = lo2 = 0; drive = -1;
        over.reset(); g1 = g2 = pp = Curve::Last();
        for (auto& b : cab) b.z1 = b.z2 = 0;
        for (float& k : knob) k = -1;
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx&) override {
        if (p[1] != knob[1] || p[2] != knob[2] || p[3] != knob[3]) stack(u01(p[1]), u01(p[2]), u01(p[3]));
        const int box = std::clamp(int(p[5] + 0.5f), 0, 3);
        if (box != where) { where = box; if (box) speaker(CONE[box - 1]); }
        const double g = u01(p[0]), m = u01(p[4]);
        const float want = float(s88m::pow(10.0, (-44 + 44 * g) / 20)), wantM = float(s88m::pow(10.0, (-20 + 32 * m) / 20));
        // (the makeup: about as loud at any GAIN and MASTER, so the knobs change the sound and not the mix)
        const float wantL = float(s88m::pow(10.0, level(g, m) / 20));
        if (drive < 0) { drive = want; master = wantM; out = wantL; }
        for (int q = 0; q < 6; ++q) knob[q] = p[q];
        const Triode& tr = triode();
        const Pair& pr = pair();
        const float k = 1.f / float(n), dD = (want - drive) * k, dM = (wantM - master) * k, dO = (wantL - out) * k;
        const float leak = float(1 / (0.022 * hi)), charge = float(1 / (0.004 * hi)), hpK = float(TAU * 30 / hi), xfK = float(TAU * 35 / hi);
        const float sagUp = float(1 / (0.02 * hi)), sagDn = float(1 / (0.09 * hi)), m1 = float(1 - s88m::exp(-TAU * 9000 / hi)), m2 = float(1 - s88m::exp(-TAU * 11000 / hi));
        for (int j = 0; j < n; ++j) {
            const float in = 0.5f * (xl[j] + xr[j]);
            drive += dD; master += dM; out += dO;
            simd::f4 o[4];
            over.up(simd::f4 { in, 0, xl[j], xr[j] }, o);
            for (int i = 0; i < over.times; ++i) {
                float v = o[i][0];
                hp += (v - hp) * hpK;
                v = tr.step(grid((v - hp) * 1.4f, cap1, charge, leak), g1);       // (a pickup's volt or so)
                lo1 += (v - lo1) * m1;                                   // (the next valve's Miller capacitance)
                v = tr.step(grid(lo1 * 100 * drive, cap2, charge, leak), g2);
                lo2 += (v - lo2) * m2;
                const double x = lo2, y = B[0] * x + ts[0];
                ts[0] = B[1] * x - A[0] * y + ts[1]; ts[1] = B[2] * x - A[1] * y + ts[2]; ts[2] = B[3] * x - A[2] * y;
                const float s = 1 - 0.32f * supply, pw = pr.step(y * 9 * master / s, pp) * s;
                const float draw = std::fabs(pw);
                supply += (draw - supply) * (draw > supply ? sagUp : sagDn);
                xf += (pw - xf) * xfK;
                o[i][0] = pw - xf;
            }
            const simd::f4 all = over.down(o);
            dry[0][j] = all[2]; dry[1][j] = all[3];
            float y = all[0];
            if (where) for (Bq& b : cab) y = b.run(y);
            yl[j] = yr[j] = y * out;
        }
        over.flush();
        for (auto& b : cab) b.flush();
        for (float* f : { &hp, &cap1, &cap2, &xf, &lo1, &lo2, &supply }) if (std::fabs(*f) < 1e-20f) *f = 0;
        for (double& v : ts) if (std::fabs(v) < 1e-30) v = 0;
    }

private:
    // the grid: over the cathode it draws current (Triode holds it there), and the capacitor before it charges
    static float grid(float v, float& cap, float charge, float leak) {
        v -= cap;
        const float over = v - 1.1f;
        cap -= cap * leak;
        if (over > 0) cap += over * charge;
        return v;
    }
    // dB: what brings a strummed electric guitar back to where it went in, measured at each quarter of GAIN, half of MASTER
    static double level(double g, double m) {
        static const double T[5][3] = { { 20.6, 4.3, -11.8 }, { 9.3, -7.2, -18.9 }, { -1.5, -16.3, -21.8 }, { -9.2, -20.5, -22.7 }, { -12.3, -21.4, -22.5 } };
        const double x = g * 4, y = m * 2; const int i = std::min(int(x), 3), j = std::min(int(y), 1);
        const double u = x - i, v = y - j;
        return (T[i][j] * (1 - v) + T[i][j + 1] * v) * (1 - u) + (T[i + 1][j] * (1 - v) + T[i + 1][j + 1] * v) * u;
    }
    // the network's transfer from its parts, by the bilinear transform (r1 treble 250k, r2 bass 1M, r3 middle 25k, r4 the slope)
    void stack(double b, double m, double t) {
        const double R1 = 250e3, R2 = 1e6, R3 = 25e3, R4 = 56e3, C1 = 250e-12, C2 = 20e-9, C3 = 20e-9;
        const double l = s88m::pow(10.0, 1.8 * (b - 1)) - 0.0158 * (1 - b); // (the bass pot's taper)
        const double b1 = t * C1 * R1 + m * C3 * R3 + l * (C1 * R2 + C2 * R2) + (C1 * R3 + C2 * R3);
        const double b2 = t * (C1 * C2 * R1 * R4 + C1 * C3 * R1 * R4) - m * m * (C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3) + m * (C1 * C3 * R1 * R3 + C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3)
                        + l * (C1 * C2 * R1 * R2 + C1 * C2 * R2 * R4 + C1 * C3 * R2 * R4) + l * m * (C1 * C3 * R2 * R3 + C2 * C3 * R2 * R3) + (C1 * C2 * R1 * R3 + C1 * C2 * R3 * R4 + C1 * C3 * R3 * R4);
        const double b3 = l * m * (C1 * C2 * C3 * R1 * R2 * R3 + C1 * C2 * C3 * R2 * R3 * R4) - m * m * (C1 * C2 * C3 * R1 * R3 * R3 + C1 * C2 * C3 * R3 * R3 * R4)
                        + m * (C1 * C2 * C3 * R1 * R3 * R3 + C1 * C2 * C3 * R3 * R3 * R4) + t * C1 * C2 * C3 * R1 * R3 * R4 - t * m * C1 * C2 * C3 * R1 * R3 * R4 + t * l * C1 * C2 * C3 * R1 * R2 * R4;
        const double a1 = (C1 * R1 + C1 * R3 + C2 * R3 + C2 * R4 + C3 * R4) + m * C3 * R3 + l * (C1 * R2 + C2 * R2);
        const double a2 = m * (C1 * C3 * R1 * R3 - C2 * C3 * R3 * R4 + C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3) + l * m * (C1 * C3 * R2 * R3 + C2 * C3 * R2 * R3) - m * m * (C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3)
                        + l * (C1 * C2 * R2 * R4 + C1 * C2 * R1 * R2 + C1 * C3 * R2 * R4 + C2 * C3 * R2 * R4)
                        + (C1 * C2 * R1 * R4 + C1 * C3 * R1 * R4 + C1 * C2 * R3 * R4 + C1 * C2 * R1 * R3 + C1 * C3 * R3 * R4 + C2 * C3 * R3 * R4);
        const double a3 = l * m * (C1 * C2 * C3 * R1 * R2 * R3 + C1 * C2 * C3 * R2 * R3 * R4) - m * m * (C1 * C2 * C3 * R1 * R3 * R3 + C1 * C2 * C3 * R3 * R3 * R4)
                        + m * (C1 * C2 * C3 * R3 * R3 * R4 + C1 * C2 * C3 * R1 * R3 * R3 - C1 * C2 * C3 * R1 * R3 * R4) + l * C1 * C2 * C3 * R1 * R2 * R4 + C1 * C2 * C3 * R1 * R3 * R4;
        const double c = 2 * hi, c2 = c * c, c3 = c2 * c, a0 = 1 + a1 * c + a2 * c2 + a3 * c3;
        B[0] = (b1 * c + b2 * c2 + b3 * c3) / a0;
        B[1] = (b1 * c - b2 * c2 - 3 * b3 * c3) / a0;
        B[2] = (-b1 * c - b2 * c2 + 3 * b3 * c3) / a0;
        B[3] = (-b1 * c + b2 * c2 - b3 * c3) / a0;
        A[0] = (3 + a1 * c - a2 * c2 - 3 * a3 * c3) / a0;
        A[1] = (3 - a1 * c - a2 * c2 + 3 * a3 * c3) / a0;
        A[2] = (1 - a1 * c + a2 * c2 - a3 * c3) / a0;
    }
    void speaker(const Cone& c) {
        cab[0].set(1, c.box, c.boxQ, 0, sr); cab[1].set(2, c.dip, 0.8, c.dipDb, sr);
        cab[2].set(2, c.p1, 1.6, c.d1, sr); cab[3].set(2, c.p2, 2.6, c.d2, sr);
        cab[4].set(0, c.top, 0.62, 0, sr); cab[5].set(0, c.top * 1.06, 1.25, 0, sr); // (24 dB an octave)
    }
    double sr = 48000, hi = 192000, B[4] = {}, A[3] = {}, ts[3] = {};
    float dry[2][256] = {}, cap1 = 0, cap2 = 0, hp = 0, supply = 0, xf = 0, lo1 = 0, lo2 = 0, drive = -1, master = 1, out = 1, knob[6] = {};
    int where = -1;
    Over4 over;
    Curve::Last g1, g2, pp;
    Bq cab[6];
};
} // namespace

std::unique_ptr<Fx> makeAmp() { return std::unique_ptr<Fx>(new Amp()); }

} // namespace fxl
} // namespace s88
