// WALNUT's filter against the circuit it is after: ten transistors, four capacitors, the string of resistors that holds their
// bases, and the way the resonance goes round, solved part by part (circuit.h). The parts' values are from docs/CLASSICS.md.
//   cmake --build build --target circuit_ladder && build/circuit_ladder
#include "circuit.h"
#include "../../src/stellate88/Analog.h"
#include <complex>
#include <cstdio>
#include <functional>
using namespace s88;
using circuit::VT;
constexpr double PI = 3.14159265358979, SR = 48000, U = 2 * VT; // U: the engine's unit, two thermal voltages

struct Parts { double beta = 300, early = 100, cap = .068e-6, load = 47e3, couple = .22e-6, base = 470, odd = 0; }; // odd: how unlike each pair is, volts
struct Real {
    circuit::Circuit c; int in, back, tail, e[4][2], out[2]; double amps, over = 8, k = 0;
    Real(double hz, const Parts& p = {}) {
        amps = 8 * PI * p.cap * VT * hz;
        const int gnd = c.source(0), top = c.source(10); const double ohms[6] = { 200, 150, 150, 150, 150, 220 }; int tap[5], was = gnd; double at = 0;
        for (int i = 0; i < 5; ++i) { at += ohms[i] * 10 / 1020; tap[i] = c.node(at); c.r(was, tap[i], ohms[i]); was = tap[i]; if (i) c.c(tap[i], gnd, 1e-4); } c.r(was, top, ohms[5]);
        // the signal and what comes round stand on the lowest tap, each through its resistor
        c.c(tap[0], gnd, 1e-4); in = c.source(0); back = c.source(0); int b[2]; const int src[2] = { in, back };
        for (int i = 0; i < 2; ++i) { b[i] = c.node(1.96); c.r(b[i], tap[0], p.base); c.current(gnd, b[i], &push[i]); (void)src; }
        base = p.base; tail = c.node(1.4); c.current(tail, gnd, &amps);
        for (int s = 0; s < 4; ++s) for (int i = 0; i < 2; ++i) e[s][i] = c.node((s + 1) * 1.47 + 1.4);
        const double sat = 1e-14; auto off = [&](int s, int i) { static const double how[5] = { 1, -.6, .4, -.8, .5 }; return sat * std::exp((i ? -.5 : .5) * p.odd * how[s] / VT); };
        for (int i = 0; i < 2; ++i) { c.npn(e[0][i], b[i], tail, off(0, i), p.beta, p.early); for (int s = 0; s < 4; ++s) c.npn(s < 3 ? e[s + 1][i] : top, tap[s + 1], e[s][i], off(s + 1, i), p.beta, p.early); }
        for (int s = 0; s < 4; ++s) c.c(e[s][0], e[s][1], p.cap);
        for (int i = 0; i < 2; ++i) { out[i] = c.node(0); c.c(e[3][i], out[i], p.couple); c.r(out[i], gnd, p.load); }
        if (!c.step(0)) std::printf("no resting place at %g Hz\n", hz); // (0 at the outputs: they are cut off from the rest by capacitors)
        c.step(1e-7, true);
    }
    double push[2] = {}, base = 470, last = 0;
    double diff() { return (c.v[size_t(e[3][1])] - c.v[size_t(e[3][0])]) / U; /* the side with more current is the lower */ }
    // x in the engine's units; the loop is closed an eighth of a sample late, over a guess of where it will be
    double run(double x) {
        double y = 0; for (int h = 0; h < int(over); ++h) {
            const double f = (c.v[size_t(out[1])] - c.v[size_t(out[0])]) / U, g = 2 * f - last; last = f;
            push[0] = x * U / base; push[1] = k * g * U / base; c.step(1 / (SR * over)); y = diff(); }
        return y;
    }
};
struct Ours { analog::TransistorLadder l; double g, k = 0; Ours(double hz, double lean = .039) { l.fb.set(0, 2 * PI * 15, 2 * SR); l.into(47e3, .068e-6, 2 * SR); l.lean = lean; g = std::tan(PI * hz / (2 * SR)); } double run(double x) { l.run(x, g, k); return l.run(x, g, k); } };

using Run = std::function<double(double)>;
struct Heard { double h[6] = {}; }; // the first five harmonics
Heard sine(const Run& f, double hz, double amp) {
    const int cycles = std::max(3, int(hz * .06)), n = int(cycles * SR / hz), warm = int(std::max(.06, 6 / hz) * SR); Heard r; std::complex<double> s[6]; double w = 0;
    for (int i = 0; i < warm + n; ++i) { const double t = 2 * PI * hz * i / SR, y = f(amp * std::sin(t)); if (i >= warm) { const double q = .5 - .5 * std::cos(2 * PI * (i - warm + .5) / n); w += q; for (int k = 1; k < 6; ++k) s[k] += q * y * std::polar(1., -k * t); } }
    for (int k = 1; k < 6; ++k) r.h[k] = 2 * std::abs(s[k]) / w; return r;
}
double db(double x) { return 20 * std::log10(x + 1e-12); }
struct Song { double hz, amp, second, third; };
template <class T> Song sings(double hz, double k, const Parts* p = nullptr) { // struck once and left; what it is at the end
    T f = [&] { if constexpr (std::is_same_v<T, Real>) return T(hz, *p); else return T(hz); }(); f.k = k; std::vector<double> x; const double secs = std::max(.25, 60 / hz); for (int i = 0; i < int(secs * SR); ++i) x.push_back(f.run(i < 24 ? .6 : 0));
    double first = -1, last = -1; int n = 0; double top = 0, was = 0; const size_t from = x.size() / 2; double mean = 0; for (size_t i = from; i < x.size(); ++i) mean += x[i]; mean /= double(x.size() - from);
    for (size_t i = from; i < x.size(); ++i) { const double y = x[i] - mean; top = std::max(top, std::fabs(y)); if (i > from && was < 0 && y >= 0) { const double at = double(i) - y / (y - was); if (first < 0) first = at; else ++n; last = at; } was = y; }
    Song s{ n ? n * SR / (last - first) : 0, top, 0, 0 }; if (n) { std::complex<double> h[4]; for (size_t i = size_t(first); i < size_t(last); ++i) for (int q = 1; q < 4; ++q) h[q] += (x[i] - mean) * std::polar(1., -2 * PI * q * s.hz * double(i) / SR); s.second = db(std::abs(h[2]) / std::abs(h[1])); s.third = db(std::abs(h[3]) / std::abs(h[1])); } return s;
}
template <class T> double onset(double hz, const Parts* p = nullptr) { double lo = 3, hi = 10; for (int i = 0; i < 8; ++i) { const double k = (lo + hi) / 2; // where a small knock grows (the pairs alike, or the start itself is a knock)
        T f = [&] { if constexpr (std::is_same_v<T, Real>) return T(hz, *p); else return T(hz, 0.); }(); f.k = k; double a = 0, b = 0; const int n = int(std::max(.08, 14 / hz) * SR); for (int j = 0; j < 3 * n; ++j) { const double y = std::fabs(f.run(j < 12 ? .002 : 0)); if (j >= n && j < 2 * n) a = std::max(a, y); else if (j >= 2 * n) b = std::max(b, y); } (b < a && b < .05 ? lo : hi) = k; } return (lo + hi) / 2; }

int main() {
    Parts alike, odd; odd.odd = .002;
    std::printf("small sounds, no resonance: dB, circuit / ours\n");
    for (double hz : { 100., 1000., 8000. }) { std::printf("  cutoff %5.0f:", hz); for (double m : { .5, 1., 2., 4. }) { if (m * hz > 16000) continue; Real r(hz, alike); Ours o(hz); const double a = db(sine([&](double x) { return r.run(x); }, m * hz, .02).h[1] / .02), b = db(sine([&](double x) { return o.run(x); }, m * hz, .02).h[1] / .02); std::printf("  x%-3g %6.2f /%6.2f", m, a, b); } std::printf("\n"); }
    std::printf("the loop gain it starts to sing at\n"); for (double hz : { 60., 150., 440., 1000., 4000. }) std::printf("  %5.0f Hz: circuit %.2f, ours %.2f\n", hz, onset<Real>(hz, &alike), onset<Ours>(hz));
    std::printf("singing at 4.6: Hz, size, second and third harmonic\n"); for (double hz : { 200., 1000., 4000. }) { const Song a = sings<Real>(hz, 4.6, &alike), c = sings<Real>(hz, 4.6, &odd), b = sings<Ours>(hz, 4.6); std::printf("  %5.0f: circuit %7.1f %.3f %4.0f %4.0f | pairs 2 mV apart %7.1f %.3f %4.0f %4.0f | ours %7.1f %.3f %4.0f %4.0f\n", hz, a.hz, a.amp, a.second, a.third, c.hz, c.amp, c.second, c.third, b.hz, b.amp, b.second, b.third); }
    std::printf("a sine at 220 Hz, cutoff 1000: level, harmonics 2 3 4 5 below the first, dB\n");
    for (double k : { 0., 3. }) for (double amp : { .2, .47, 1.4 }) { auto show = [&](const char* name, const Heard& h) { std::printf("    %-20s %6.2f  %5.0f %5.0f %5.0f %5.0f\n", name, db(h.h[1] / amp), db(h.h[2] / h.h[1]), db(h.h[3] / h.h[1]), db(h.h[4] / h.h[1]), db(h.h[5] / h.h[1])); };
        std::printf("  k %g, %.2f in\n", k, amp); Real r(1000, alike), q(1000, odd); r.k = q.k = k; Ours o(1000); o.k = k; show("circuit", sine([&](double x) { return r.run(x); }, 220, amp)); show("pairs 2 mV apart", sine([&](double x) { return q.run(x); }, 220, amp)); show("ours", sine([&](double x) { return o.run(x); }, 220, amp)); }
}
