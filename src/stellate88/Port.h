// THE JOIN (docs/INSTRUMENT.md): one two-way connection between any exciter and any resonator of a modelled
// instrument, proved here on its own (tests/port.cpp), not yet wired into the engine's kinds.
//
// The port carries an effort e and a flow f whose product is power: force (N) and velocity (m/s) in the mechanical
// domain, pressure (Pa) and volume flow (m^3/s) in the acoustic. A resonator tells the exciter, each sample, what its
// port will do: the flow it will have with no effort plus an admittance times the effort,
//
//     f = f0 + Y e        (Y >= 0, rate-independent where the physics is)
//
// which is a wave digital adaptor's reflection-free port and the K-method's linear part in one line. The exciter
// solves its own (nonlinear) law against that line exactly, inside the sample, and returns e; the resonator then
// commits e. No delay-free loop and no sample of lag. e * f * dt is exactly the energy that crossed the port in the
// resonator's own discrete energy (each resonator here is written so it is: the modal bank by the trapezoidal rule at
// the mid-step velocity, the waveguides as wave power at their junction), so passivity is checked by bookkeeping, not
// hoped for. A transformer of area S joins the domains (F = S p, v = u / S): power is kept, the exciter sees
// Y S^2 or Y / S^2.
//
// Real-time rules as Kinds.h: nothing allocated after prepare(), a fixed amount of work a sample (the hammer's Newton
// step is bounded). Doubles throughout: this is the proof, the engine's would be floats where the bookkeeping allows.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstdint>
#include <vector>

namespace s88 {
namespace port {

constexpr double PI = 3.14159265358979323846;
constexpr double RHO = 1.2;    // air, kg/m^3
constexpr double C_AIR = 345.0; // m/s

enum class Domain { Mech, Acoustic };
// what an exciter looks like to the resonator between its pushes: a flow-like (high impedance) source leaves the port
// shut (a reed, the lips, a bow that grips); an effort-like one (a jet's pressure, a hammer away from the string)
// leaves it open. An air column is tuned for it: closed at the port it plays a quarter wave, open a half.
enum class End { Closed, Open };

struct Drive { double f0 = 0, Y = 0; }; // f = f0 + Y e

// a part's named parameter, with its physical range: what a fitter may move
struct Param { const char* name; const char* unit; double lo, hi; double* v; };

inline double sq(double x) { return x * x; }

// ---------------------------------------------------------------- the three roles

struct Resonator {
    virtual ~Resonator() = default;
    virtual const char* name() const = 0;
    virtual Domain domain() const = 0;
    virtual void prepare(double sr) = 0;            // memory sized, off the audio thread
    virtual void tune(double hz, End end) = 0;      // to the note, for the exciter's end
    virtual Drive drive() = 0;                      // this sample's line: f = f0 + Y e
    virtual void commit(double e) = 0;              // the effort found: the sample advances
    virtual double out() const = 0;                 // what it gives the radiator (a bridge force, the bell's wave)
    virtual double energy() const = 0;              // its stored energy, J (in its own discrete form)
    virtual double Ynom() const = 0;                // its characteristic admittance (rate-independent): the transformer's match
    virtual void damp(bool on) = 0;                 // a damper, a hand on the bell: only ever more loss
    virtual int params(Param* p) = 0;
    // THE DETACHED PATH (docs/INSTRUMENT.md 9.1): a sample with no exciter on the port. The default is the attached
    // step with no effort; a resonator with a cheaper free path (FastString's phasors) overrides it.
    virtual void freeRun() { drive(); commit(0); }
    // the port's displacement (the flow integrated): what an exciter coming back needs to find where the port is
    virtual double portDisp() { return 0; }
};

struct Exciter {
    virtual ~Exciter() = default;
    virtual const char* name() const = 0;
    virtual Domain domain() const = 0;
    virtual End end() const = 0;
    virtual double Ydesign() const = 0;             // the admittance it was designed to play into
    virtual void prepare(double sr) = 0;
    virtual void tune(double hz) = 0;               // (the lips' tension, the jet's length follow the note)
    virtual void on(double drive) = 0;              // a note: 0 soft .. 1 loud
    virtual void supply(double) {} // relative reservoir pressure, leaves the gate alone
    virtual void off() = 0;
    virtual double solve(const Drive& d) = 0;       // its law against the line: the effort, its state advanced
    virtual double energy() const = 0;             // energy it stores (a hammer's), J
    virtual double sourceWork() const = 0;         // work the player has put in so far, J
    virtual int params(Param* p) = 0;
    // gone for good until the next on() (a hammer fallen away, a plectrum past the string): the join then lets the
    // resonator free-run and does not call solve(). reattach() is told where the port has gone meanwhile.
    virtual bool detached() const { return false; }
    virtual void reattach(double /*portDisp*/) {}
    // SEVERAL EXCITERS ON ONE PORT (docs/INSTRUMENT.md 10.8): an exciter whose effort this sample depends on its past
    // alone (a jet: its drive is the rate of a flow it put in a travel time ago) needs no solve. Several such, and at
    // most one that does solve, can share a port in series (their efforts add, the flow is common): the explicit ones
    // give their efforts first (effortNow, their state advanced), the one that solves sees the line moved by them, and
    // each explicit one is then told the port's flow (flowNow). Exact in one sample, no iteration.
    virtual bool explicitEffort() const { return false; }
    virtual double effortNow() { return 0; }
    virtual double effortMod(double extPm, double extExc) { (void)extPm; (void)extExc; return effortNow(); }
    virtual void flowNow(double /*f*/) {}
};

// a radiator: driven one way by the resonator's out(), it does not load the resonator (the loose coupling; the
// piano's bridge is the case where that is not enough, docs/INSTRUMENT.md 5)
struct Radiator {
    virtual ~Radiator() = default;
    virtual void prepare(double sr) = 0;
    virtual double run(double in) = 0;
    virtual int params(Param*) { return 0; }
    virtual void noteOn(double /*hz*/, double /*vel*/) {}
    virtual void noteOff() {}
};

// ---------------------------------------------------------------- the join

struct Join {
    Exciter* x = nullptr;
    Resonator* r = nullptr;
    int kind = 0;   // 0 one domain, 1 acoustic exciter on a mechanical resonator, 2 mechanical exciter on an acoustic one
    double S = 1;   // the transformer's area, m^2 (F = S p, v = u / S)
    double dt = 1.0 / 48000;
    double work = 0; // the energy that has crossed the port into the resonator, J
    double e = 0, f = 0; // this sample's effort and flow, in the resonator's domain
    bool wasDetached = false;

    // S matches the exciter's design admittance to the resonator's characteristic one, so a reed sees on a string what
    // it would see on its bore: Y_seen = S^2 Y_mech (acoustic exciter) or Y_ac / S^2 (mechanical exciter)
    void connect(Exciter& ex, Resonator& re, double sr) {
        x = &ex; r = &re; dt = 1 / sr; work = 0;
        kind = ex.domain() == re.domain() ? 0 : ex.domain() == Domain::Acoustic ? 1 : 2;
        S = kind == 1 ? std::sqrt(ex.Ydesign() / re.Ynom()) : kind == 2 ? std::sqrt(re.Ynom() / ex.Ydesign()) : 1;
    }
    double step() {
        const bool det = x->detached();
        if (det) { wasDetached = true; e = f = 0; r->freeRun(); return r->out(); }
        if (wasDetached) { wasDetached = false; x->reattach(r->portDisp()); }
        const Drive d = r->drive();
        Drive dx = d;
        if (kind == 1) { dx.f0 = d.f0 * S; dx.Y = d.Y * S * S; }
        else if (kind == 2) { dx.f0 = d.f0 / S; dx.Y = d.Y / (S * S); }
        const double ex = x->solve(dx);
        e = kind == 1 ? ex * S : kind == 2 ? ex / S : ex;
        f = d.f0 + d.Y * e;
        r->commit(e);
        work += e * f * dt;
        return r->out();
    }
};

// ---------------------------------------------------------------- resonators

// A bank of modes driven at one point. Each mode a mass m, a spring k (prewarped so it rings at its own frequency),
// a damper r, stepped by the trapezoidal rule: with v_mid the mid-step velocity,
//   x' = x + dt v_mid,  m (v' - v) = dt (phi F - k (x + x') / 2 - r v_mid)
// so v_mid = a v - b x + c F, and the energy 1/2 m v^2 + 1/2 k x^2 changes by exactly dt phi F v_mid - dt r v_mid^2.
// The port's flow is sum phi v_mid: f0 = sum phi (a v - b x), Y = sum phi c (a constant). With modes to near Nyquist
// Y tends to the string's 1 / (2 Z) times the bilinear warp's mean cos^2 (about 0.55): the port sees a string, not a mass.
struct ModalBank : Resonator {
    static constexpr int MAXM = 256;
    double sr = 48000, dt = 1.0 / 48000;
    int n = 0;
    double m[MAXM], kk[MAXM], rr[MAXM], phi[MAXM], om[MAXM], sg[MAXM], wout[MAXM];
    double a[MAXM], b[MAXM], c[MAXM], x[MAXM], v[MAXM], vf[MAXM];
    double Y = 0, outGain = 1, dampK = 1, yn = 1;
    bool damped = false;
    unsigned turns = 0;
    void prepare(double s) override { sr = s; dt = 1 / s; n = 0; clear(); }
    void clear() { turns = 0; for (int i = 0; i < MAXM; ++i) x[i] = v[i] = vf[i] = 0; }
    // set mode i: frequency (Hz), loss sigma (1/s, amplitude e-folds), modal mass (kg), shape at the port and at the output
    void setMode(int i, double hz, double sigma, double mass, double ph, double wo) {
        om[i] = 2 * PI * hz; sg[i] = sigma; m[i] = mass; phi[i] = ph; wout[i] = wo;
    }
    void build() {
        Y = 0;
        for (int i = 0; i < n; ++i) {
            const double wc = 2 / dt * s88m::tan(om[i] * dt / 2); // prewarped: the discrete mode rings at om
            kk[i] = m[i] * wc * wc;
            rr[i] = 2 * m[i] * sg[i] * (damped ? dampK * (1 + om[i] / 2000) : 1);
            const double D = 2 * m[i] + kk[i] * dt * dt / 2 + rr[i] * dt;
            a[i] = 2 * m[i] / D; b[i] = dt * kk[i] / D; c[i] = dt * phi[i] / D;
            Y += phi[i] * c[i];
        }
    }
    Domain domain() const override { return Domain::Mech; }
    Drive drive() override {
        double f0 = 0;
        for (int i = 0; i < n; ++i) { vf[i] = a[i] * v[i] - b[i] * x[i]; f0 += phi[i] * vf[i]; }
        return { f0, Y };
    }
    void commit(double F) override {
        for (int i = 0; i < n; ++i) {
            const double vm = vf[i] + c[i] * F;
            x[i] += dt * vm;
            v[i] = 2 * vm - v[i];
        }
        if ((++turns & 63) == 0) for (int i = 0; i < n; ++i) if (std::fabs(x[i]) + std::fabs(v[i]) < 1e-30) x[i] = v[i] = 0; // (a mode that has died is nothing: a browser has no switch for the smallest numbers, and works at each a hundred times as long)
    }
    double out() const override {
        double s = 0;
        for (int i = 0; i < n; ++i) s += wout[i] * x[i];
        return s * outGain;
    }
    double energy() const override {
        double E = 0;
        for (int i = 0; i < n; ++i) E += 0.5 * (m[i] * v[i] * v[i] + kk[i] * x[i] * x[i]);
        return E;
    }
    double Ynom() const override { return yn; }
    void damp(bool on) override { if (on != damped) { damped = on; build(); } }
    double portDisp() override { double s = 0; for (int i = 0; i < n; ++i) s += phi[i] * x[i]; return s; }
};

// A stiff string as its modes: f_n = n f sqrt(1 + B n^2) (the fundamental at the note), loss b1 + b3 w^2, modal mass
// mu L / 2, struck at x0 (shape sin(n pi x0)); out() the bridge's force, T dy/dx at the end (sum (-1)^n n pi / L x_n).
// Length and tension by register, B from docs/PIANO.md's fitted curve.
struct ModalString : ModalBank {
    double L = 0.62, T = 700, mu = 0.006, B = 3e-4, x0 = 0.122, b1 = 0.5, b3 = 6.25e-9, Z = 2;
    double stiff = 1; // the stiffness as a piano's string has it by key (1), none (0), or more (B is set from it at the note)
    const char* name() const override { return "mstring"; }
    void tune(double hz, End) override {
        L = std::min(2.0, std::max(0.05, 0.62 * s88m::pow(262.0 / hz, 0.85)));
        mu = T / sq(2 * L * hz);
        Z = std::sqrt(T * mu);
        const double key = 69 + 12 * s88m::log2(hz / 440);
        B = stiff * (s88m::exp(-7.54 + 0.104 * (key - 69)) + s88m::exp(-9.56 - 0.020 * (key - 69)));
        const double base = hz / std::sqrt(1 + B);
        n = 0;
        for (int k = 1; k <= MAXM; ++k) {
            const double f = k * base * std::sqrt(1 + B * k * k);
            if (f > 0.45 * sr) break;
            const double w = 2 * PI * f;
            setMode(n, f, b1 + b3 * w * w, mu * L / 2, s88m::sin(k * PI * x0), (k & 1 ? -1.0 : 1.0) * k * PI / L * T);
            ++n;
        }
        yn = 1 / (2 * Z);
        outGain = 1 / (T * 0.002 * PI / L * 8); // (about 1 for a loud blow)
        dampK = 60;
        build();
    }
    int params(Param* p) override {
        p[0] = { "length", "m", 0.05, 2.0, &L }; p[1] = { "tension", "N", 100, 1200, &T };
        p[2] = { "B", "", 0, 0.02, &B }; p[3] = { "strike", "of L", 0.02, 0.5, &x0 };
        p[4] = { "b1", "1/s", 0, 5, &b1 }; p[5] = { "b3", "s", 0, 1e-7, &b3 };
        p[6] = { "stiff", "", 0, 4, &stiff };
        return 7;
    }
};

// A free bar (a tuned bar's modes): f_k = f (beta_k / beta_1)^2, beta L = 4.730, 7.853, 10.996, then (2k + 1) pi / 2;
// shapes cosh + cos - s (sinh + sin), mean square 1, so the modal mass is the bar's; struck at x0, heard at 0.5 (the
// middle: a radiating face's velocity, out() its displacement as for the others)
struct ModalBar : ModalBank {
    double M = 0.15, x0 = 0.4, t60 = 2.5, f1 = 262;
    static double shape(double beta, double xx) {
        if (beta > 20) return std::sqrt(2.0) * s88m::cos(beta * xx - PI / 4); // (inside the bar the ends' exponentials are gone)
        const double s = (s88m::cosh(beta) - s88m::cos(beta)) / (s88m::sinh(beta) - s88m::sin(beta));
        return s88m::cosh(beta * xx) + s88m::cos(beta * xx) - s * (s88m::sinh(beta * xx) + s88m::sin(beta * xx));
    }
    const char* name() const override { return "bar"; }
    void tune(double hz, End) override {
        f1 = hz;
        const double b0 = 4.730040745;
        n = 0;
        for (int k = 0; k < 64; ++k) {
            const double beta = k == 0 ? 4.730040745 : k == 1 ? 7.853204624 : k == 2 ? 10.995607838 : (2 * k + 3) * PI / 2;
            const double f = hz * sq(beta / b0);
            if (f > 0.45 * sr) break;
            const double tt = t60 * s88m::pow(hz / f, 0.7);
            setMode(n, f, 6.91 / tt, M, shape(beta, x0), shape(beta, 0.5) * 2 * PI * f);
            ++n;
        }
        yn = 1 / (2 * PI * hz * M);
        outGain = 1 / (2 * PI * hz * 0.0004);
        dampK = 40;
        build();
    }
    int params(Param* p) override {
        p[0] = { "mass", "kg", 0.02, 2, &M }; p[1] = { "strike", "of L", 0.05, 0.5, &x0 }; p[2] = { "t60", "s", 0.1, 20, &t60 };
        return 3;
    }
};

// a ring of doubles whose stored energy is kept as a running sum (w per sample of value^2: dt / Z or Z dt)
struct Ring {
    std::vector<double> buf;
    int len = 1, pos = 0;
    double E = 0, w = 1;
    void size(int maxLen) { buf.assign(size_t(maxLen), 0.0); }
    void setLen(int l) { len = std::max(1, std::min(l, int(buf.size()))); pos = 0; std::fill(buf.begin(), buf.end(), 0.0); E = 0; }
    double front() const { return buf[size_t(pos)]; } // the oldest: what arrives now
    void push(double v) { E += w * (v * v - sq(buf[size_t(pos)])); buf[size_t(pos)] = v; if (++pos >= len) pos = 0; }
};

// an end: a one-pole low-pass of gain g (the reflection's loss, larger up the spectrum) and a first-order all-pass for
// the fraction of a sample, then a sign (-1 at an open end of a pipe or a string's fixed end). |H| <= g <= 1 at every
// frequency, so it never returns more energy than it took, over any stretch of time (it is causal and starts at rest)
struct End1 {
    double g = 0.99, p = 0, ap = 0, lp = 0, z = 0, sign = -1, damp = 1, dampT = 1, dampK = 0.001;
    void set(double gain, double fc, double frac, double sr) {
        g = gain; p = s88m::exp(-2 * PI * fc / sr);
        frac = std::max(0.3, std::min(1.7, frac));
        ap = (1 - frac) / (1 + frac);
    }
    double run(double x) {
        lp = g * (1 - p) * x + p * lp;
        const double y = ap * lp + z; // (the all-pass: y = ap x + x1 - ap y1)
        z = lp - ap * y;
        damp += (dampT - damp) * dampK; // (a damper lands over a few ms: a step in the loss would click)
        return sign * damp * y;
    }
    // its phase delay at w (radians a sample), the low-pass's and the all-pass's (z^-1 included)
    double delay(double w) const {
        const std::complex<double> z1 = s88m::polar(1.0, -w);
        const std::complex<double> H = (1 - p) / (1.0 - p * z1) * (ap + z1) / (1.0 + ap * z1);
        double ph = std::arg(H);
        while (ph > 0) ph -= 2 * PI;
        return -ph / w;
    }
    // a ring's length and this end's fraction so the two delay `want` samples at w; returns the length
    int fit(double gain, double fc, double want, double w, double sr) {
        set(gain, fc, 1.0, sr);
        const int L0 = int(std::floor(want - delay(w) + 1 - 0.5));
        // the whole samples either side too: the one whose fraction lands inside the all-pass's reach (0.3 .. 1.7) and
        // gives the delay asked. (One estimate alone could leave the fraction clamped at an end, the note a few cents
        // off for a stretch of every sample's worth of pitch: a reed's notes then fell flat in steps)
        int best = L0;
        double bestFrac = 1, bestErr = 1e9;
        for (int L = L0 - 1; L <= L0 + 1; ++L) {
            if (L < 1) continue;
            double frac = want - L;
            for (int i = 0; i < 4; ++i) { // (the all-pass's delay at w is its fraction only near DC: correct it)
                set(gain, fc, frac, sr);
                frac += want - (L + delay(w));
            }
            set(gain, fc, frac, sr);
            const double err = std::fabs(want - (L + delay(w))) + (frac < 0.3 || frac > 1.7 ? 1 : 0) + 1e-3 * std::fabs(frac - 1);
            if (err < bestErr) { bestErr = err; best = L; bestFrac = frac; }
        }
        set(gain, fc, bestFrac, sr);
        lp = z = 0;
        return best;
    }
};

// An air column: a cylinder whose far end is open, as one ring holding the round trip (pressure waves, impedance
// Z = rho c / area). At the port p = p_in + p_out, u = (p_out - p_in) / Z, so u = -2 p_in / Z + p / Z, and p u is
// exactly (p_out^2 - p_in^2) / Z: the waves' power. Tuned as a quarter wave for a closed port, a half wave for an open.
// out() what the open end lets go (the incident wave plus its reflection: the high frequencies).
struct Tube : Resonator {
    double sr = 48000, radius = 0.0075, Z = 1, fc = 4000, gain = 0.985, pin = 0, xEnd = 0, yEnd = 0;
    Ring line;
    End1 endF;
    const char* name() const override { return "tube"; }
    Domain domain() const override { return Domain::Acoustic; }
    void prepare(double s) override { sr = s; line.size(int(sr / 20) + 8); }
    void tune(double hz, End end) override {
        Z = RHO * C_AIR / (PI * radius * radius);
        line.w = 1 / (Z * sr);
        const double trip = sr / hz / (end == End::Closed ? 2 : 1); // samples there and back
        line.setLen(endF.fit(gain, fc, trip, 2 * PI * hz / sr, sr));
    }
    Drive drive() override {
        xEnd = line.front();
        pin = endF.run(xEnd);
        yEnd = pin;
        return { -2 * pin / Z, 1 / Z };
    }
    void commit(double p) override { line.push(p - pin); }
    double out() const override { return (xEnd + yEnd) * 1e-3; }
    double energy() const override { return line.E; }
    double Ynom() const override { return 1 / Z; }
    void damp(bool on) override { endF.dampT = on ? 0.9 : 1; endF.dampK = 1 - s88m::exp(-1 / (0.005 * sr)); }
    int params(Param* p) override {
        p[0] = { "radius", "m", 0.002, 0.05, &radius }; p[1] = { "end cutoff", "Hz", 300, 12000, &fc };
        p[2] = { "loss", "", 0.8, 1, &gain };
        return 3;
    }
};

// A string as two waveguides either side of the port (velocity waves, impedance Z = sqrt(T mu)), the nut's end a
// plain inversion, the bridge's the lossy end and the fraction. At the port the two lines meet in parallel:
// v = v_in1 + v_in2 + F / (2 Z), each line's outgoing wave v - v_in; F v is exactly the waves' power Z (out^2 - in^2).
// No stiffness: its partials are harmonic. out() the bridge's force (the arriving wave and its reflection).
struct WaveString : Resonator {
    double sr = 48000, T = 700, mu = 0.006, Z = 2, x0 = 0.122, fc = 6000, gain = 0.997, v1 = 0, v2 = 0, xB = 0, yB = 0;
    Ring nut, bridge;
    End1 nutF, bridgeF;
    const char* name() const override { return "wstring"; }
    Domain domain() const override { return Domain::Mech; }
    void prepare(double s) override { sr = s; nut.size(int(sr / 20) + 8); bridge.size(int(sr / 20) + 8); }
    void tune(double hz, End) override {
        const double L = std::min(2.0, std::max(0.05, 0.62 * s88m::pow(262.0 / hz, 0.85)));
        mu = T / sq(2 * L * hz);
        Z = std::sqrt(T * mu);
        nut.w = bridge.w = Z / sr;
        const double trip = sr / hz, w = 2 * PI * hz / sr;
        // the nut's ring: its share of the trip, whole samples, its end a lossless inversion a sample long (a fixed end)
        const int Ln = std::max(2, int(std::floor(trip * x0)));
        nutF.set(1.0, sr, 1.0, sr); nutF.p = 0; nutF.ap = 0; nutF.lp = nutF.z = 0;
        nut.setLen(Ln);
        bridge.setLen(bridgeF.fit(gain, fc, trip - (Ln + 1), w, sr));
    }
    Drive drive() override {
        v1 = nutF.run(nut.front());
        xB = bridge.front();
        v2 = bridgeF.run(xB);
        yB = v2;
        return { v1 + v2, 1 / (2 * Z) };
    }
    void commit(double F) override {
        const double v = v1 + v2 + F / (2 * Z);
        nut.push(v - v1);
        bridge.push(v - v2);
    }
    double out() const override { return (xB - yB) * Z * 0.25; }
    double energy() const override { return nut.E + bridge.E; }
    double Ynom() const override { return 1 / (2 * Z); }
    void damp(bool on) override {
        bridgeF.dampT = nutF.dampT = on ? 0.97 : 1;
        bridgeF.dampK = nutF.dampK = 1 - s88m::exp(-1 / (0.005 * sr));
    }
    int params(Param* p) override {
        p[0] = { "tension", "N", 100, 1200, &T }; p[1] = { "strike", "of L", 0.02, 0.5, &x0 };
        p[2] = { "bridge cutoff", "Hz", 500, 20000, &fc }; p[3] = { "loss", "", 0.9, 1, &gain };
        return 4;
    }
};

// ---------------------------------------------------------------- exciters

// a gesture's envelope: attack and release in seconds (linear), so a note starts and stops alike at any rate
struct Env {
    double v = 0, target = 0, up = 1, dn = 1;
    bool shaped = true; // (false: the pressure a linear ramp, to read a threshold)
    void set(double att, double rel, double sr) { up = 1 / std::max(1.0, att * sr); dn = 1 / std::max(1.0, rel * sr); }
    double run() { v = v < target ? std::min(target, v + up) : std::max(target, v - dn); return v; }
    // the same as a pressure whose square root is smooth: Bernoulli's flow goes as sqrt(P), so a linear ramp of
    // pressure starts the flow with an infinite slope (a click); a smoothstep squared starts it with none
    double pressure() { const double x = run(), s = x * x * (3 - 2 * x); return shaped ? s * s : x; }
};

// A felt hammer: a mass M on felt whose force is K c^p (c the felt's compression) plus Hunt and Crossley's damping
// K mu c^p dc/dt. Its step is the discrete gradient of V(c) = K c^(p+1) / (p+1) (Chatziioannou and van Walstijn), so the
// hammer's energy 1/2 M v^2 + V(c) and the resonator's change by exactly the port's work, less the felt's loss.
// The compression after the step, r = c' - c, solves r + b F(r) = a with a = dt (v_h - f0), b = dt (dt / 2M + Y):
// monotone in r, so one root, found by Newton inside a bracket (at most 24 steps; 3 to 5 in practice). The string's
// displacement under the hammer is the port's flow integrated: the hammer needs no more of the resonator than its line.
struct Hammer : Exciter {
    double sr = 48000, dt = 1.0 / 48000;
    double M = 0.0087, K = 4.5e9, p = 2.5, mu = 2e-4, gap = 2e-4;
    double heavy = 1, hard = 1; // times the key's own mass and stiffness (a key's tune() sets both, so a dial has to multiply)
    double xh = 0, vh = 0, xs = 0, F = 0, src = 0, vmax = 5;
    double away = 1e-3; // gone once it has touched and fallen this far below the string, moving away (m)
    bool touched = false, gone = false;
    int iters = 0;
    const char* name() const override { return "hammer"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 0.24; }
    void prepare(double s) override { sr = s; dt = 1 / s; xh = vh = xs = F = src = 0; }
    // the felt by register: mass, stiffness and exponent between the bass's, the middle's and the top's (Chaigne and
    // Askenfelt 1994, part I: C2 4.9 g, 4e8, 2.3; C4 2.97 g, 4.5e9, 2.5; C7 2.2 g, 1e12, 3), their masses with their
    // stiffnesses (docs/PIANO.md 8.1 doubles the mass for the shank, against stiffnesses of its own)
    void tune(double hz) override {
        const double t = std::min(1.0, std::max(0.0, s88m::log2(hz / 65.4) / 5)); // C2 0 .. C7 1
        const double lm = t < 0.4 ? s88m::log(4.9e-3) + (s88m::log(2.97e-3) - s88m::log(4.9e-3)) * t / 0.4
                                  : s88m::log(2.97e-3) + (s88m::log(2.2e-3) - s88m::log(2.97e-3)) * (t - 0.4) / 0.6;
        M = s88m::exp(lm) * heavy;
        p = t < 0.4 ? 2.3 + 0.2 * t / 0.4 : 2.5 + 0.5 * (t - 0.4) / 0.6;
        K = t < 0.4 ? s88m::exp(s88m::log(4e8) + (s88m::log(4.5e9) - s88m::log(4e8)) * t / 0.4)
                    : s88m::exp(s88m::log(4.5e9) + (s88m::log(1e12) - s88m::log(4.5e9)) * (t - 0.4) / 0.6);
        K *= hard;
    }
    double V(double c) const { return c > 0 ? K * s88m::pow(c, p + 1) / (p + 1) : 0; }
    double dV(double c) const { return c > 0 ? K * s88m::pow(c, p) : 0; }
    double energy() const override { return 0.5 * M * vh * vh + V(xh - xs); }
    double sourceWork() const override { return src; }
    void on(double drive) override {
        const double before = energy();
        touched = gone = false;
        xh = xs - gap;                       // the hammer let go just under the string, at its speed
        vh = 0.5 + (vmax - 0.5) * s88m::pow(drive, 1.3);
        src += energy() - before;            // the player's work: the new hammer's energy less the old one's
    }
    void off() override {}
    double solve(const Drive& d) override {
        const double c0 = xh - xs;
        const double a = dt * (vh - d.f0), bb = dt * (dt / (2 * M) + d.Y);
        const double Rd = K * mu * (c0 > 0 ? s88m::pow(c0, p) : 0) / dt; // (its damping, a linear term in r this step)
        double r;
        iters = 0;
        if (c0 <= 0 && c0 + a <= 0) { r = a; F = 0; }
        else {
            const double V0 = V(c0);
            auto Fv = [&](double rr) {
                return std::fabs(rr) > 1e-14 ? (V(c0 + rr) - V0) / rr : dV(c0 + 0.5 * rr);
            };
            auto g = [&](double rr) { return rr + bb * (Fv(rr) + Rd * rr) - a; };
            double hi = a, lo = a - 1e-6; // g(hi) >= 0; widen lo until g(lo) < 0
            while (g(lo) >= 0 && iters < 60) { lo = a - 2 * (a - lo); ++iters; }
            r = c0 > 0 ? std::min(hi, std::max(lo, -c0 * 0.5)) : 0.5 * (lo + hi);
            for (int it = 0; it < 24; ++it) {
                ++iters;
                const double gr = g(r);
                if (gr > 0) hi = r; else lo = r;
                if (std::fabs(gr) < 1e-18 + 1e-13 * std::fabs(a)) break;
                const double h = std::max(1e-12, 1e-6 * (std::fabs(r) + std::fabs(c0)));
                const double gp = (g(r + h) - g(r - h)) / (2 * h);
                double rn = gp > 0 ? r - gr / gp : 0.5 * (lo + hi);
                if (!(rn > lo && rn < hi)) rn = 0.5 * (lo + hi);
                r = rn;
            }
            F = Fv(r) + Rd * r;
        }
        const double vn = vh - dt * F / M;
        xh += dt * 0.5 * (vh + vn);
        xs += dt * (d.f0 + d.Y * F);
        vh = vn;
        if (xh - xs < -0.01 && vh < 0) vh = 0; // (caught by the back check: energy only taken away)
        if (F > 0) touched = true;
        // fallen away: a real hammer is caught by the check and the escapement; this one stops where it is (its
        // kinetic energy taken away, never added), and the resonator runs free until the next blow
        if (touched && F == 0 && xh - xs < -away && vh <= d.f0 + d.Y * F) { gone = true; vh = 0; }
        return F;
    }
    bool detached() const override { return gone; }
    void reattach(double disp) override { xh += disp - xs; xs = disp; }
    int params(Param* pp) override {
        pp[0] = { "weight", "times the key's", 0.2, 5, &heavy }; pp[1] = { "hardness", "times the key's", 0.01, 100, &hard };
        pp[2] = { "mu", "s/m", 0, 1e-3, &mu }; pp[3] = { "speed", "m/s", 0.2, 7, &vmax };
        return 4;
    }
};

// A pressure-controlled valve: a reed (sigma -1, blown shut: Fletcher's (-,+)) or the lips (sigma +1, blown open:
// (+,-)). Its opening y is a damped mass on a spring driven by the pressure across it, stepped explicitly from last
// sample's pressure (a state, so no loop), stopped at 0 (the reed on the lay, the lips shut). The flow through it is
// Bernoulli's, u = w y sqrt(2 |q| / rho) sign q with q = Pm - p; against the line u = f0 + Y p it is a quadratic in
// sqrt q, solved in closed form. The player's work is Pm u dt; the port's p u dt; the jet loses q u >= 0. So the valve is
// a modulated resistance: it cannot make energy, whatever its opening does.
struct Valve : Exciter {
    double sr = 48000, dt = 1.0 / 48000;
    double sigma = -1, w = 0.012, H0 = 4e-4, PM = 4000, fr = 2500, Q = 1.5, ratio = 0, Pmax = 0.85, Pmin = 0.42;
    double Zd = 2.35e6; // the bore it was designed for: rho c / area
    double y = 4e-4, y1 = 4e-4, q = 0, u = 0, Pm = 0, src = 0, att = 0.02, rel = 0.03;
    Env env;
    bool reed = true;
    const char* name() const override { return reed ? "reed" : "lips"; }
    Domain domain() const override { return Domain::Acoustic; }
    End end() const override { return End::Closed; }
    double Ydesign() const override { return 1 / Zd; }
    static Valve makeReed() { Valve v; return v; }
    static Valve makeLips() {
        Valve v; v.reed = false; v.sigma = 1; v.w = 0.010; v.H0 = 1e-4; v.PM = 1500; v.Q = 4; v.ratio = 0.7;
        v.Pmax = 6; v.Pmin = 2.0; // (in units of PM: 3 to 9 kPa)
        v.Zd = RHO * C_AIR / (PI * 0.0058 * 0.0058);
        return v;
    }
    void prepare(double s) override { sr = s; dt = 1 / s; y = y1 = H0; q = u = Pm = src = 0; env.set(att, rel, sr); env.v = env.target = 0; }
    void tune(double hz) override { if (ratio > 0) fr = ratio * hz; }
    double level = 0, supplyRatio = 1;
    void supply(double x) override { supplyRatio=x; }
    void on(double drive) override { supplyRatio=1; level = (Pmin + (Pmax - Pmin) * drive) * PM; env.target = 1; }
    void off() override { env.target = 0; }
    double energy() const override { return 0; }
    double sourceWork() const override { return src; }
    double solve(const Drive& d) override {
        Pm = env.pressure() * level * supplyRatio;
        const double W = w * std::max(y, 0.0) * std::sqrt(2 / RHO);
        double p;
        if (W <= 0) { u = 0; p = -d.f0 / d.Y; q = Pm - p; }
        else {
            const double Z = 1 / d.Y, A = Pm + Z * d.f0, aA = std::fabs(A);
            const double ZW = Z * W;
            // s^2 + Z W s - |A| = 0, the stable form of its positive root
            const double s = 2 * aA / (ZW + std::sqrt(ZW * ZW + 4 * aA));
            q = A >= 0 ? s * s : -s * s;
            u = W * (A >= 0 ? s : -s);
            p = Pm - q;
        }
        src += Pm * u * dt;
        // the opening moves under the pressure across it (this sample's: the next sample's flow sees it)
        const double om = 2 * PI * fr, gq = om / Q;
        const double target = H0 * (1 + sigma * q / PM);
        double yn = (2 * y - y1 * (1 - gq * dt / 2) - om * om * dt * dt * (y - target)) / (1 + gq * dt / 2);
        if (yn < 0) yn = 0;
        y1 = y; y = yn;
        return p;
    }
    int params(Param* p) override {
        p[0] = { "width", "m", 0.002, 0.03, &w }; p[1] = { "opening", "m", 2e-5, 2e-3, &H0 };
        p[2] = { "closing pressure", "Pa", 300, 2e4, &PM }; p[3] = { "resonance", "Hz", 50, 5000, &fr };
        p[4] = { "Q", "", 0.5, 20, &Q }; p[5] = { "tuning", "x note", 0, 2, &ratio }; // (0: the resonance as set)
        return 6;
    }
};

// A bow: a normal force N and a speed v_b, friction mu(dv) = mu_d + (mu_s - mu_d) v0 / (v0 + |dv|) (the hyperbolic
// curve). Against the line v = f0 + Y F: if the force that holds the string to the bow, (v_b - f0) / Y, is within
// mu_s N, it sticks; else it slips, and dv = v_b - v solves a quadratic whose larger root is the one (the curve is
// convex, so there is one slip root on the side the string is pulled). The player's work F v_b dt; the port's F v dt;
// friction loses F dv >= 0.
struct Bow : Exciter {
    double sr = 48000, dt = 1.0 / 48000;
    double N = 1, vb = 0.2, mus = 0.8, mud = 0.3, v0 = 0.1, F = 0, src = 0, Nmax = 1.5, Vmax = 0.4;
    double grain = 0, grainLp = 0; // the hair's unevenness: how far its press wavers (0 none), heard only while it slips
    uint32_t rng = 1;
    bool stick = false;
    Env envV, envN;
    const char* name() const override { return "bow"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Closed; }
    double Ydesign() const override { return 0.24; }
    void prepare(double s) override { sr = s; dt = 1 / s; F = src = grainLp = 0; rng = 1; envV.set(0.06, 0.03, sr); envN.set(0.01, 0.04, sr); envV.v = envN.v = 0; }
    void tune(double) override {}
    double vT = 0, nT = 0;
    void on(double drive) override { vT = 0.08 + (Vmax - 0.08) * drive; nT = 0.25 + (Nmax - 0.25) * drive; envV.target = envN.target = 1; }
    void off() override { envV.target = 0; envN.target = 0; }
    double energy() const override { return 0; }
    double sourceWork() const override { return src; }
    double solve(const Drive& d) override {
        vb = envV.run() * vT; N = envN.run() * nT;
        if (grain > 0) {
            rng = rng * 1664525u + 1013904223u;
            grainLp += ((double(rng >> 8) / 8388608.0 - 1) - grainLp) * 0.4;
            N *= std::max(0.0, 1 + 2 * grain * grainLp);
        }
        const double D = vb - d.f0;
        if (N <= 0) F = 0;
        else if (std::fabs(D) * 1 <= d.Y * N * mus) { F = d.Y > 0 ? D / d.Y : 0; stick = true; }
        else {
            stick = false;
            const double sgn = D > 0 ? 1 : -1, Da = std::fabs(D), YN = d.Y * N;
            const double c = YN * mud - Da;
            const double bq = v0 + c, cq = c * v0 + YN * (mus - mud) * v0;
            const double disc = std::max(0.0, bq * bq - 4 * cq);
            double dv = 0.5 * (-bq + std::sqrt(disc));
            dv = std::max(0.0, std::min(Da, dv));
            F = sgn * N * (mud + (mus - mud) * v0 / (v0 + dv));
        }
        src += F * vb * dt;
        return F;
    }
    int params(Param* p) override {
        p[0] = { "force", "N", 0.05, 5, &Nmax }; p[1] = { "speed", "m/s", 0.02, 1, &Vmax };
        p[2] = { "mu static", "", 0.2, 1.5, &mus }; p[3] = { "mu dynamic", "", 0.05, 1, &mud }; p[4] = { "v0", "m/s", 0.01, 1, &v0 };
        p[5] = { "grain", "", 0, 1, &grain };
        return 6;
    }
};

// An air jet (a flue): the jet leaves the flue at U = sqrt(2 Pm / rho), is deflected by the acoustic velocity at the
// mouth it met a travel time tau = l / (0.4 U) ago (amplified on the way: G), and splits on the edge: the flow into the
// pipe Q = W b U tanh((eta - y0) / b). Its drive is a pressure p = -(rho delta / S_m) dQ/dt (the jet-drive model).
// It depends only on the past, so it needs no solve: an effort source. It is active by nature (the jet's kinetic energy
// feeds it) and its work is not bounded here: its source work is set equal to the port's.
struct Jet : Exciter {
    double sr = 48000, dt = 1.0 / 48000;
    double h = 1e-3, W = 0.012, Sm = 0.012 * 0.004, delta = 0.006, G = 15, y0 = 0.1, tauR = 0.25, Pnom = 400;
    double l = 0.01, Qp = 0, src = 0, level = 0, U = 0, noise = 2e-3, lpK = 0.1, lpR = 4, eta = 0;
    double Zd = RHO * C_AIR / (PI * 0.0095 * 0.0095);
    std::vector<double> hist;
    int hw = 0;
    uint32_t rng = 1;
    Env env;
    const char* name() const override { return "jet"; }
    Domain domain() const override { return Domain::Acoustic; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1 / Zd; }
    void prepare(double s) override {
        sr = s; dt = 1 / s; hist.assign(8192, 0.0); hw = 0; Qp = src = eta = 0; rng = 1;
        env.set(0.03, 0.03, sr); env.v = env.target = 0;
        env.shaped = false; // (the jet's register follows how its breath arrives: a linear ramp keeps the low one)
    }
    // the jet's travel set from the note, and its response rolled off over a few times the note (a jet amplifies a
    // band of Strouhal numbers, not every frequency: without it the d/dt of the drive feeds the pipe's top modes)
    // tilt: a player blows harder as the note rises (Fletcher 1975, flute blowing pressure against pitch), here as the
    // travel shortened by (hz / 262)^-tilt
    double tilt = 0;
    void tune(double hz) override {
        l = tauR * s88m::pow(hz / 261.63, -tilt) / hz * 0.4 * std::sqrt(2 * Pnom / RHO);
        lpK = 1 - s88m::exp(-2 * PI * lpR * hz / sr);
    }
    double supplyRatio = 1;
    void supply(double x) override { supplyRatio=x; }
    void on(double drive) override { supplyRatio=1; level = Pnom * (0.5 + 1.0 * drive); env.target = 1; }
    void off() override { env.target = 0; }
    double energy() const override { return 0; }
    double sourceWork() const override { return src; }
    double rnd() { rng = rng * 1664525u + 1013904223u; return double(rng >> 8) / 8388608.0 - 1; }
    double read(double d) const {
        const int i = int(d);
        const double fr = d - i;
        const double a = hist[size_t((hw - i) & 8191)], b = hist[size_t((hw - i - 1) & 8191)];
        return a + (b - a) * fr;
    }
    double uLast = 0, pNow = 0;
    bool explicitEffort() const override { return true; }
    // its effort this sample (from the past alone: the history, the jet's state), its state advanced
    double effortNow() override {
        const double Pm = env.pressure() * level * supplyRatio;
        U = std::sqrt(2 * Pm / RHO);
        double Q = 0;
        if (U > 1e-3) {
            const double tau = std::min(8000.0, std::max(1.0, l / (0.4 * U) * sr));
            const double vac = read(tau) / Sm;
            const double b = h / 2;
            eta += (G * h * vac / U - eta) * lpK;
            Q = W * b * U * (s88m::tanh((eta - y0 * b) / b) + noise * rnd());
        }
        const double p = -(RHO * delta / Sm) * (Q - Qp) * sr;
        Qp = Q;
        pNow = p;
        return p;
    }
    // the port's flow this sample: what the jet meets a travel time from now
    void flowNow(double u) override {
        hw = (hw + 1) & 8191;
        hist[size_t(hw)] = u;
        uLast = u;
        src += pNow * u * dt;
    }
    double solve(const Drive& d) override {
        const double p = effortNow();
        flowNow(d.f0 + d.Y * p);
        return p;
    }
    int params(Param* p) override {
        p[0] = { "pressure", "Pa", 50, 2000, &Pnom }; p[1] = { "jet", "m", 2e-4, 3e-3, &h };
        p[2] = { "gain", "", 1, 200, &G }; p[3] = { "offset", "of b", -1, 1, &y0 }; p[4] = { "travel", "of a period", 0.1, 1, &tauR };
        p[5] = { "roll-off", "of the note", 1, 10, &lpR }; p[6] = { "tilt", "", 0, 0.5, &tilt };
        return 7;
    }
};

// ---------------------------------------------------------------- a radiator

// A small body: six modes (a box's, 180 Hz to 1.4 kHz), driven one way by the resonator's out(), heard as its
// velocity, with a little of the drive straight through (what radiates without the body)
struct Body : Radiator {
    static constexpr int NM = 6;
    double a1[NM], a2[NM], g[NM], y1[NM], y2[NM], direct = 0.3, scale = 1.0, scaleSeen = -1.0;
    double sr = 48000;
    void retune() {
        const double f[NM] = { 180, 310, 460, 620, 900, 1400 }, q[NM] = { 18, 25, 22, 30, 28, 35 };
        for (int i = 0; i < NM; ++i) {
            const double w = 2 * PI * std::min(f[i] * scale, 0.45 * sr) / sr, r = s88m::exp(-w / (2 * q[i]));
            a1[i] = 2 * r * s88m::cos(w); a2[i] = r * r; g[i] = (1 - r) * 0.7;
        }
        scaleSeen = scale;
    }
    void prepare(double s) override {
        sr = s;
        retune();
        for (int i = 0; i < NM; ++i) y1[i] = y2[i] = 0;
    }
    double run(double in) override {
        if (scale != scaleSeen) retune();
        double s = direct * in;
        for (int i = 0; i < NM; ++i) {
            const double y = g[i] * (in - 0) + a1[i] * y1[i] - a2[i] * y2[i];
            s += y - y2[i]; // (the velocity's shape: the mode's difference)
            y2[i] = y1[i]; y1[i] = y;
        }
        return s;
    }
    int params(Param* p) override {
        p[0] = { "direct", "", 0, 2, &direct };
        p[1] = { "scale", "", 0.3, 3.0, &scale };
        return 2;
    }
};

} // namespace port
} // namespace s88
