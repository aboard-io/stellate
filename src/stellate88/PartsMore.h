// MORE PARTS for the instrument graph (docs/INSTRUMENT.md 12), on the port of Port.h and the net of PortNet.h:
//   resonators   FreePlate (plate.free): a plate with free edges, held at a point, played at its rim
//                Pipe (pipe): an open cylinder of air whose losses are its walls' and its ends', both ends heard
//                WString3 (string.prepared): a string with a third port along it, for what is wedged there
//                Bolt (bolt): a small mass on a spring, wedged on a string (a screw; a rubber, with more loss)
//   exciters     Slap (slap): a soft paddle that shuts a pipe's end and springs off it
//                Wind (wind): air across a string, the wake behind it shedding eddies near the string's partials
//                Rattle (rattle): a loose ring round a string, bouncing in its play; it takes energy, never gives any
//   a radiator   Room (room): a small room, a few early echoes and a ring of eight delays
// Everything is sized in prepare(); nothing allocates after it. Random sources start from a set seed in prepare(), so a
// note is the same each time.
//
// Methods: free plates, Warburton 1954 (Proc. I. Mech. E. 168, the beam-function frequency formula); wall losses of a
// cylinder, Benade 1968 / Fletcher and Rossing; the open end's radiation, Levine and Schwinger 1948 (its low-frequency
// form); the wake oscillator, Facchinetti, de Langre and Biolley 2004 (J. Fluids Struct. 19); the discrete-gradient
// contact, Chatziioannou and van Walstijn 2015; the feedback delay network, Jot and Chaigne 1991.
#pragma once
#include "Maths.h"
#include "PortNet.h"

namespace s88 {
namespace port {

struct Rng {
    uint32_t s = 1;
    double lp = 0;
    double white() { s = s * 1664525u + 1013904223u; return double(s >> 8) / 8388608.0 - 1; }
    double low(double k) { lp += (white() - lp) * k; return lp; } // (one pole: k its step)
};

// an end and a ring that delay `want` samples between them at w: the ring's whole length returned, the end's fraction
// found by halving (End1::fit's few steps can stop short, and leave stretches of pitch a few cents out)
inline int fitEnd(End1& e, double gain, double fc, double want, double w, double sr) {
    e.set(gain, fc, 1.0, sr);
    const int L = std::max(1, int(std::floor(want - e.delay(w) + 0.5)));
    double lo = 0.3, hi = 1.7;
    for (int i = 0; i < 40; ++i) {
        const double f = 0.5 * (lo + hi);
        e.set(gain, fc, f, sr);
        if (L + e.delay(w) < want) lo = f; else hi = f;
    }
    e.lp = e.z = 0;
    return L;
}

// ---------------------------------------------------------------- resonators

// A rectangular plate with nothing holding its edges: each mode a product of two free beams' shapes (i along the
// length, j along the width; 0 flat, 1 a tilt, 2 up a free bar's own), its frequency by Warburton's formula, whose lowest,
// (1,1), twists about two crossed still lines: it is tuned to the note. Fingers hold it at its middle and lightly
// at the middle of two edges (hold): every figure that moves there loses its energy to them, those with still lines
// there do not, which is how a player of a sanded plate picks the figure. Played on its long edge at `place` (0.5 the
// middle, 1 a corner; at 0.868 the next figure the fingers leave alone has a still line of its own).
struct FreePlate : ModalBank {
    double aspect = 0.8, mass = 1, t60 = 6, slope = 1.8, place = 0.868, hold = 20, count = 72;
    struct Md { double r; int i, j; };
    Md md[196];
    int nmd = 0;
    double mdAspect = -1;
    const char* name() const override { return "plate.free"; }
    static double beamBeta(int i) { return i == 2 ? 4.730040745 : i == 3 ? 7.853204624 : i == 4 ? 10.995607838 : (2 * i - 1) * PI / 2; }
    static double beam(int i, double x) { return i == 0 ? 1 : i == 1 ? std::sqrt(3.0) * (2 * x - 1) : ModalBar::shape(beamBeta(i), x); }
    static void warburton(int i, double& G, double& H, double& J) {
        if (i == 0) { G = H = J = 0; return; }
        if (i == 1) { G = H = 0; J = 12 / (PI * PI); return; }
        if (i == 2) { G = 1.506; H = 1.248; J = 5.017; return; }
        const double g = i - 0.5;
        G = g; H = g * g * (1 - 2 / (g * PI)); J = g * g * (1 + 6 / (g * PI));
    }
    void figures() { // the modes in order of frequency, as ratios of the lowest (only the shape of the plate sets them)
        if (mdAspect == aspect) return;
        mdAspect = aspect;
        nmd = 0;
        const double q = 1 / std::max(0.2, aspect), nu = 0.3;
        for (int i = 0; i < 14; ++i) for (int j = 0; j < 14; ++j) {
            if (i + j < 2) continue; // (the plate moving whole: no sound)
            double Gx, Hx, Jx, Gy, Hy, Jy;
            warburton(i, Gx, Hx, Jx); warburton(j, Gy, Hy, Jy);
            const double l2 = sq(sq(Gx)) + sq(sq(Gy * q)) + 2 * q * q * (nu * Hx * Hy + (1 - nu) * Jx * Jy);
            md[nmd++] = { std::sqrt(l2), i, j };
        }
        const double f11 = std::sqrt(2 * q * q * (1 - nu)) * 12 / (PI * PI);
        for (int k = 0; k < nmd; ++k) md[k].r /= f11;
        std::sort(md, md + nmd, [](const Md& p, const Md& r) { return p.r < r.r; });
    }
    void prepare(double s) override { ModalBank::prepare(s); damped = false; figures(); }
    void tune(double hz, End) override {
        figures();
        const int most = std::max(4, std::min(160, int(count)));
        const double tk = t60 * std::sqrt(262.0 / std::max(20.0, hz)); // (a smaller plate, higher, rings shorter)
        n = 0;
        for (int k = 0; k < nmd && n < most; ++k) {
            const double f = hz * md[k].r;
            if (f > 0.42 * sr) break;
            const int i = md[k].i, j = md[k].j;
            const double fin = sq(beam(i, 0.5) * beam(j, 0.5)) + 0.5 * sq(beam(i, 0.5) * beam(j, 0.015)) + 0.5 * sq(beam(i, 0.985) * beam(j, 0.5));
            const double sg_ = 6.91 / (tk * s88m::pow(md[k].r, -slope)) + hold * fin;
            setMode(n, f, sg_, mass, beam(i, place) * beam(j, 0.985), (beam(i, 0.23) * beam(j, 0.31) + 0.5 * beam(i, 0.81) * beam(j, 0.6)) * 2 * PI * f);
            ++n;
        }
        yn = 1 / (2 * PI * hz * mass);
        outGain = 1 / (2 * PI * hz * 0.0004);
        dampK = 30;
        build();
        for (int k = 0; k < MAXM; ++k) x[k] = v[k] = vf[k] = 0;
    }
    int params(Param* p) override {
        p[0] = { "aspect", "of the length", 0.4, 1, &aspect }; p[1] = { "mass", "kg", 0.02, 5, &mass }; p[2] = { "t60", "s", 0.1, 30, &t60 };
        p[3] = { "slope", "", 0, 2, &slope }; p[4] = { "place", "along the edge", 0.5, 1, &place }; p[5] = { "hold", "1/s", 0, 200, &hold };
        p[6] = { "modes", "", 8, 160, &count };
        return 7;
    }
};

// An open pipe of a real width: the round trip's loss is the walls' (viscous and thermal, as the root of the frequency
// over the radius) and the open end's (as the square of the frequency times the radius), fitted by a gain and one pole at
// two frequencies. So a narrow pipe is dull and dies soon, a wide one loses its top, and a short one rings shorter, with
// nothing set by key. Both ends are heard: the air each breathes, differenced (a small source's pressure). While nothing
// plays the near end it is as open as the far one, its loss counted in the far end's.
struct Pipe : Resonator {
    double sr = 48000, radius = 0.02, walls = 1.2, scale = 0.35, a = 0.02, Z = 1, pin = 0, xEnd = 0, yEnd = 0, uFar = 0, uNear = 0, o = 0;
    Ring line;
    End1 endF;
    double g1 = 1, fcEnd = 8000;
    const char* name() const override { return "pipe"; }
    Domain domain() const override { return Domain::Acoustic; }
    void prepare(double s) override { sr = s; line.size(int(sr / 15) + 8); pin = xEnd = yEnd = uFar = uNear = o = 0; endF.damp = endF.dampT = 1; }
    // what a round trip keeps at f: the walls' and the ends' (ends: how many of them are open)
    double keeps(double f, double L, int ends) const {
        const double al = walls * 3e-5 * std::sqrt(f) / a, ka = 2 * PI * f * a / C_AIR;
        return s88m::exp(-2 * L * al) * s88m::pow(1 / (1 + sq(ka) / 2), ends);
    }
    void tune(double hz, End end) override {
        a = radius * s88m::pow(131.0 / hz, scale); // (its width at C3, narrower as it gets shorter: a set cut to one shape would be 1)
        Z = RHO * C_AIR / (PI * a * a);
        line.w = 1 / (Z * sr);
        const int ends = end == End::Closed ? 1 : 2;
        const double trip = sr / hz / (end == End::Closed ? 2 : 1), L = 0.5 * trip / sr * C_AIR;
        const double f2 = std::min(0.4 * sr, std::max(6 * hz, 3000.0)), w1 = 2 * PI * hz / sr, w2 = 2 * PI * f2 / sr;
        const double m1 = keeps(hz, L, ends), m2 = keeps(f2, L, ends), want = std::min(0.9999, m2 / m1);
        auto mag = [](double p, double w) { return (1 - p) / std::sqrt(1 - 2 * p * s88m::cos(w) + p * p); };
        double lo = 0, hi = 0.995;
        for (int i = 0; i < 40; ++i) { const double p = 0.5 * (lo + hi); if (mag(p, w2) / mag(p, w1) > want) lo = p; else hi = p; }
        const double p = std::max(1e-6, 0.5 * (lo + hi));
        fcEnd = -s88m::log(p) * sr / (2 * PI);
        g1 = std::min(0.9999, m1 / mag(p, w1));
        line.setLen(fitEnd(endF, g1, fcEnd, trip, w1, sr));
        pin = xEnd = yEnd = uFar = uNear = o = 0;
    }
    Drive drive() override {
        xEnd = line.front();
        pin = endF.run(xEnd);
        yEnd = pin;
        return { -2 * pin / Z, 1 / Z };
    }
    void commit(double p) override {
        line.push(p - pin);
        const double uf = (xEnd - yEnd) / Z, un = -(-2 * pin / Z + p / Z);
        o = ((uf - uFar) + 0.6 * (un - uNear)) * sr * RHO / (4 * PI);
        uFar = uf; uNear = un;
    }
    double out() const override { return o; }
    double energy() const override { return line.E; }
    double Ynom() const override { return 1 / Z; }
    void damp(bool on) override { endF.dampT = on ? 0.75 : 1; endF.dampK = 1 - s88m::exp(-1 / (0.006 * sr)); }
    int params(Param* p) override {
        p[0] = { "radius", "m", 0.004, 0.08, &radius }; p[1] = { "walls", "x smooth", 0.5, 30, &walls };
        p[2] = { "scale", "", 0, 1, &scale };
        return 3;
    }
};

// what a string of this machine weighs at a note (WString2's length and tension by register), kg: preparations are
// weighed against it, so one description prepares every key alike
inline double stringMass(double hz, double T = 700) {
    const double L = std::min(2.0, std::max(0.05, 0.62 * s88m::pow(262.0 / hz, 0.85)));
    return T / sq(2 * L * hz) * L;
}

// A string as waveguides with three ports: 0 where it is played, 1 its bridge end, 2 a place further along where
// something is wedged. Five rings (the nut's round trip, and two there and two back), so no port hears another within a
// sample. The loss, the fraction of a sample and the stiffness (four first-order all-passes: high partials travel faster
// and sound sharp) are at the nut; the bridge end is still, or whatever is joined to it.
struct WString3 : Part {
    double sr = 48000, T = 700, mu = 0.006, Z = 2, x0 = 0.12, xT = 0.35, fc = 7000, gain = 0.997, detune = 0, stiff = 0.1;
    bool tied = false;
    Ring nut, a1, a2, b1, b2;
    End1 nutF;
    static constexpr int NAP = 4;
    double apx[NAP] = {}, apy[NAP] = {}, apc = 0;
    double n1 = 0, m1 = 0, m2 = 0, t2 = 0, vin = 0, e[3] = { 0, 0, 0 }, dS = 0, dT = 0, lastF = 0;
    const char* name() const override { return "string.prepared"; }
    int nports() const override { return 3; }
    Domain domain(int) const override { return Domain::Mech; }
    void prepare(double s) override {
        sr = s;
        for (Ring* r : { &nut, &a1, &a2, &b1, &b2 }) r->size(int(sr / 15) + 8);
        nutF.damp = nutF.dampT = 1;
        for (int i = 0; i < NAP; ++i) apx[i] = apy[i] = 0;
        dS = dT = lastF = 0; e[0] = e[1] = e[2] = 0;
    }
    double apDelay(double w) const { // the all-passes' phase delay at w, samples
        const std::complex<double> z1 = s88m::polar(1.0, -w);
        double ph = std::arg((apc + z1) / (1.0 + apc * z1));
        if (ph > 0) ph -= 2 * PI;
        return -ph / w * NAP;
    }
    void tune(double hz0, End) override {
        const double hz = hz0 * s88m::pow(2.0, detune / 1200);
        const double L = std::min(2.0, std::max(0.05, 0.62 * s88m::pow(262.0 / hz0, 0.85)));
        mu = T / sq(2 * L * hz0);
        Z = std::sqrt(T * mu);
        for (Ring* r : { &nut, &a1, &a2, &b1, &b2 }) r->w = Z / sr;
        const double trip = sr / hz, w = 2 * PI * hz / sr;
        // (a short string has few samples to spend: its stiffness less, so the nut's ring keeps at least two)
        apc = -0.75 * std::min(1.0, stiff) * std::min(1.0, trip * x0 / 24);
        // (the two places in whole samples, from the nearest key: a cent of tuning must not move what is wedged there)
        const double place = sr / (440 * s88m::pow(2.0, std::round(12 * s88m::log2(hz0 / 440)) / 12));
        const int A = std::max(1, int(std::lround(place * (std::max(xT, x0 + 0.03) - x0) / 2)));
        const int B = std::max(1, int(std::lround(place * (1 - std::max(xT, x0 + 0.03)) / 2)));
        a1.setLen(A); a2.setLen(A); b1.setLen(B); b2.setLen(B);
        nut.setLen(fitEnd(nutF, gain, fc, trip - 2 * (A + B) - apDelay(w), w, sr));
        for (int i = 0; i < NAP; ++i) apx[i] = apy[i] = 0;
        n1 = m1 = m2 = t2 = vin = dS = dT = lastF = 0;
    }
    void begin(bool) override {
        e[0] = e[1] = e[2] = 0;
        double v = nut.front();
        for (int i = 0; i < NAP; ++i) { const double y = apc * (v - apy[i]) + apx[i]; apx[i] = v; apy[i] = y; v = y; }
        n1 = nutF.run(v);     // from the nut, to the strike
        m2 = a2.front();      // from the wedge, to the strike
        m1 = a1.front();      // from the strike, to the wedge
        t2 = b2.front();      // from the bridge, to the wedge
        vin = b1.front();     // from the wedge, to the bridge
    }
    Drive line(int p) const override { return p == 0 ? Drive{ n1 + m2, 1 / (2 * Z) } : p == 2 ? Drive{ m1 + t2, 1 / (2 * Z) } : Drive{ 2 * vin, 1 / Z }; }
    void put(int p, double ef) override { e[p] = ef; }
    void end() override {
        const double vs = n1 + m2 + e[0] / (2 * Z), vt = m1 + t2 + e[2] / (2 * Z);
        dS += vs / sr; dT += vt / sr;
        nut.push(vs - n1); a1.push(vs - m2);
        a2.push(vt - m1); b1.push(vt - t2);
        if (tied) { const double vb = 2 * vin + e[1] / Z; b2.push(vb - vin); lastF = -e[1]; }
        else { b2.push(-vin); lastF = 2 * vin * Z * 0.25; }
    }
    double out() const override { return lastF; }
    double energy() const override { return nut.E + a1.E + a2.E + b1.E + b2.E; }
    double Ynom(int p) const override { return p == 1 ? 1 / Z : 1 / (2 * Z); }
    void damp(bool on) override { nutF.dampT = on ? 0.95 : 1; nutF.dampK = 1 - s88m::exp(-1 / (0.006 * sr)); }
    double portDisp(int p) override { return p == 0 ? dS : p == 2 ? dT : 0; }
    int params(Param* p) override {
        p[0] = { "tension", "N", 100, 1200, &T }; p[1] = { "strike", "of L", 0.02, 0.5, &x0 }; p[2] = { "touch", "of L", 0.05, 0.95, &xT };
        p[3] = { "bridge cutoff", "Hz", 500, 20000, &fc }; p[4] = { "loss", "", 0.9, 1, &gain };
        p[5] = { "detune", "cents", -50, 50, &detune }; p[6] = { "stiff", "", 0, 1, &stiff };
        return 7;
    }
};

// Something wedged on a string: a mass held by the springiness of what it is wedged against, its own ring at `ratio`
// of the note. At its own ring it weighs nothing (its spring carries it), so a bolt at ratio 1 leaves the fundamental
// where it was and pushes the partials above it off their places: the note stays, the sound turns to a bell's. A rubber is
// the same with a great deal of loss.
struct Bolt : ModalBank {
    double weight = 0.3, ratio = 1, loss = 0.02;
    const char* name() const override { return "bolt"; }
    void tune(double hz, End) override {
        n = 1;
        const double M = weight * stringMass(hz), f = std::max(5.0, std::min(0.3 * sr, ratio * hz));
        setMode(0, f, loss * PI * f, M, 1, 0);
        yn = 1 / (2 * PI * hz * M);
        outGain = 0; dampK = 1;
        build();
        x[0] = v[0] = vf[0] = 0;
    }
    int params(Param* p) override {
        p[0] = { "weight", "of the string", 0.005, 3, &weight }; p[1] = { "ratio", "x note", 0, 8, &ratio }; p[2] = { "loss", "", 0, 4, &loss };
        return 3;
    }
};

// ---------------------------------------------------------------- exciters

// A soft paddle on the end of a pipe: a mass on a pad of foam (force K y^p on the pad's give y) that lands on the rim
// at its speed, shuts the end while the pad gives and springs back, pushing the air under it in and drawing it out, then
// leaves the end open. A harder slap gives a shorter touch (p above 1), so a brighter one. `hiss` is the air squeezed out
// under the rim, louder as the square of the pad's speed.
struct Slap : Exciter {
    double sr = 48000, dt = 1.0 / 48000, M = 0.12, touch = 4, p = 1.8, mu = 0.25, vmax = 3.5, area = 1.2e-3, hiss = 0.04, follow = 0.8;
    double y = 0, vy = 0, Ky = 4e6, ys = 3e-4, src = 0;
    bool gone = true;
    Rng rng;
    const char* name() const override { return "slap"; }
    Domain domain() const override { return Domain::Acoustic; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return area / (RHO * C_AIR); }
    void prepare(double s) override { sr = s; dt = 1 / s; y = vy = src = 0; gone = true; rng = Rng(); }
    // the pad's stiffness from how long it touches (ms at C3, at 2 m/s): less on a shorter pipe, which a player slaps with
    // a firmer pad (follow). For F = K y^p the touch lasts close to 2.9 times the deepest give over the speed
    void tune(double hz) override {
        const double T = touch * 1e-3 * s88m::pow(131.0 / hz, follow), v = 2, ym = v * T / 2.9;
        Ky = (p + 1) * 0.5 * M * v * v / s88m::pow(ym, p + 1);
        ys = 0.6 * ym; // (the pad seals over its give and unseals as it rises: no step in the air)
    }
    void on(double drive) override { y = 0; vy = 0.4 + (vmax - 0.4) * drive; gone = false; }
    void off() override {}
    double energy() const override { return 0; }
    double sourceWork() const override { return src; }
    bool detached() const override { return gone; }
    double solve(const Drive& d) override {
        const double F = Ky * s88m::pow(std::max(0.0, y), p) * std::max(0.0, 1 + mu * vy);
        vy -= dt * F / M;
        y += dt * vy;
        if (y <= 0) { gone = true; y = 0; return 0; }
        // how far the pad has sealed the rim: open, the end's pressure is the room's; sealed, the air moves as the pad does;
        // between, the leak takes its share (e u is the pad's work, what the pipe does not get is lost in the leak)
        const double seal = 1 - s88m::exp(-(y / ys) * (y / ys));
        const double u = area * vy * (1 + hiss * std::fabs(vy) * rng.low(0.3));
        const double e = seal * (u - d.f0) / d.Y;
        src += e * u * dt;
        return e;
    }
    int params(Param* q) override {
        q[0] = { "mass", "kg", 0.01, 1, &M }; q[1] = { "touch", "ms at C3", 0.5, 20, &touch }; q[2] = { "p", "", 1, 3, &p };
        q[3] = { "speed", "m/s", 0.3, 8, &vmax }; q[4] = { "hiss", "", 0, 2, &hiss }; q[5] = { "follow", "", 0, 1, &follow };
        return 6;
    }
};

// Wind across a string (an aeolian harp's). Behind a wire the air sheds eddies left and right at 0.2 U / D, and pushes
// it across the wind each time; when that is near one of the string's partials the string's own movement takes the
// eddies over. The wind is not the same along the string, so each stretch sheds at a rate of its own: here a cell for each
// of the first partials, a van der Pol oscillator coupled to the string's acceleration (Facchinetti, de Langre and Biolley's
// wake oscillator). More wind gives the higher cells their strength. The gusts are slow noise, each cell's own; `air` is
// the turbulence, heard as breath through the string.
struct Wind : Exciter {
    static constexpr int NC = 7;
    double sr = 48000, dt = 1.0 / 48000, force = 0.2, spread = 0.5, gust = 0.3, air = 0.2, D = 5e-4, drag = 0.12, hz = 262;
    double q[NC], w[NC], cs[NC], sn[NC], om[NC], g[NC], wt[NC];
    double level = 0, vNow = 0, vPrev = 0, fNow = 0, src = 0, kG = 0, low = 1;
    int nc = NC, tickN = 0;
    Rng rng, slow[NC];
    Env env;
    const char* name() const override { return "wind"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 0.24; }
    void prepare(double s) override {
        sr = s; dt = 1 / s; vNow = vPrev = fNow = src = 0; tickN = 0;
        rng = Rng(); rng.s = 77;
        for (int i = 0; i < NC; ++i) { slow[i] = Rng(); slow[i].s = 1000u + uint32_t(i) * 7919u; q[i] = 0.5; w[i] = 0; g[i] = 1; wt[i] = 0; }
        env.set(0.12, 0.25, sr); env.v = env.target = 0;
        kG = 32 * 2 * PI * 0.9 / sr; // (the gusts: under a hertz, stepped every 32 samples)
    }
    void tune(double f) override {
        hz = f; nc = 0;
        low = std::sqrt(std::max(1.0, 262 / f)); // (a bass string is thicker: more wind on it, both to drive and to hold back)
        for (int i = 0; i < NC; ++i) {
            const double fi = f * (i + 1);
            if (fi > 0.2 * sr) break;
            om[i] = 2 * PI * fi; cs[i] = s88m::cos(om[i] * dt); sn[i] = s88m::sin(om[i] * dt);
            ++nc;
        }
    }
    void on(double drive) override { level = drive; env.target = 1; }
    void off() override { env.target = 0; }
    double energy() const override { return 0; }
    double sourceWork() const override { return src; }
    bool explicitEffort() const override { return true; }
    double effortNow() override {
        const double e = env.pressure(), U = e * (0.35 + 0.65 * level); // (the wind's speed, of its strongest)
        if (e <= 0) { fNow = 0; return 0; }
        if ((tickN++ & 31) == 0)
            for (int i = 0; i < nc; ++i) {
                g[i] = std::max(0.05, 1 + gust * slow[i].low(kG) / std::sqrt(kG / 6));
                // the cells: the first always there, those above by the wind (each a step further down, less so in a strong one)
                wt[i] = s88m::pow(std::max(0.02, 0.15 + 0.85 * spread) * (0.05 + 0.95 * U), 0.55 * i / low);
            }
        const double acc = (vNow - vPrev) / dt;
        double F = 0;
        for (int i = 0; i < nc; ++i) {
            const double a = q[i] * cs[i] + w[i] * sn[i], b = w[i] * cs[i] - q[i] * sn[i];
            double wn = b + 0.12 * om[i] * dt * (1 - a * a - b * b) * b * 0.5 + 0.25 * dt * acc / (D * om[i]);
            wn = std::max(-3.0, std::min(3.0, wn));
            q[i] = std::max(-3.0, std::min(3.0, a)); w[i] = wn;
            F += wt[i] * g[i] * q[i];
        }
        fNow = low * (force * U * U * (F + air * 6 * rng.low(0.35)) - drag * low * U * vNow); // (the moving air holds the string back)
        return fNow;
    }
    void flowNow(double v) override { vPrev = vNow; vNow = v; src += fNow * v * dt; }
    double solve(const Drive& d) override { const double F = effortNow(); flowNow(d.f0 + d.Y * F); return F; }
    int params(Param* p) override {
        p[0] = { "force", "N", 1e-4, 1, &force }; p[1] = { "spread", "", 0, 1, &spread }; p[2] = { "gust", "", 0, 1, &gust };
        p[3] = { "air", "", 0, 2, &air }; p[4] = { "wire", "m", 1e-4, 5e-3, &D };
        p[5] = { "drag", "kg/s", 0, 0.5, &drag };
        return 6;
    }
};

// A loose ring round a string (a nut on a bolt, a paper clip): it moves with the string when the string moves far
// enough to take up its play, and strikes it from either side. The step is the discrete gradient of the contact's energy
// (as the hammer's), so what the ring takes it can only give back or lose: a loud note rattles and quietens as it fades.
struct Rattle : Exciter {
    double sr = 48000, dt = 1.0 / 48000, weight = 0.08, play_ = 3e-4, K = 3e6, p = 1.3, mu = 0.25, drag = 3;
    double M = 3e-4, s = 0, vm = 0, src = 0;
    Contact ct;
    const char* name() const override { return "rattle"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 0.24; }
    void prepare(double r) override { sr = r; dt = 1 / r; s = vm = src = 0; ct.K = K; ct.p = p; }
    void tune(double hz) override { M = weight * stringMass(hz); s = vm = 0; ct.K = K; ct.p = p; }
    void on(double) override {}
    void off() override {}
    double over(double x) const { return std::fabs(x) - 0.5 * play_; }
    double V(double x) const { const double c = over(x); return c > 0 ? ct.K * s88m::pow(c, p + 1) / (p + 1) : 0; }
    double energy() const override { return 0.5 * M * vm * vm + V(s); }
    double sourceWork() const override { return src; }
    double solve(const Drive& d) override {
        vm *= 1 - drag * dt;
        const double a = dt * (d.f0 - vm), bb = dt * (d.Y + dt / (2 * M));
        if (over(s) <= 0 && over(s + a) <= 0) { s += a; return 0; }
        const double V0 = V(s), c0 = std::max(0.0, over(s)), Rd = ct.K * mu * s88m::pow(c0, p); // (the blow's loss: a hard ring, not a perfect one)
        auto Fv = [&](double r) {
            const double c = over(s + 0.5 * r);
            return (std::fabs(r) > 1e-14 ? (V(s + r) - V0) / r : (c > 0 ? ct.K * s88m::pow(c, p) * (s > 0 ? 1.0 : -1.0) : 0)) + Rd * r / dt;
        };
        auto gf = [&](double r) { return r + bb * Fv(r) - a; };
        // (monotone in r: the root lies between the free step and the step that undoes the contact)
        double lo = std::min(a, 0.0) - std::fabs(s) - 1e-9, hi = std::max(a, 0.0) + std::fabs(s) + 1e-9, r = 0.5 * a;
        for (int it = 0; it < 30; ++it) {
            const double gr = gf(r);
            if (gr > 0) hi = r; else lo = r;
            if (std::fabs(gr) < 1e-17 + 1e-12 * std::fabs(a)) break;
            const double h = 1e-12 + 1e-6 * std::fabs(r), gp = (gf(r + h) - gf(r - h)) / (2 * h);
            double rn = gp > 0 ? r - gr / gp : 0.5 * (lo + hi);
            if (!(rn > lo && rn < hi)) rn = 0.5 * (lo + hi);
            r = rn;
        }
        const double F = Fv(r);
        s += r;
        vm += dt * F / M;
        return -F;
    }
    int params(Param* q) override {
        q[0] = { "weight", "of the string", 0.005, 1, &weight }; q[1] = { "play", "m", 0, 3e-3, &play_ }; q[2] = { "K", "N/m^p", 1e4, 1e8, &K };
        return 3;
    }
};

// ---------------------------------------------------------------- a radiator

// A small room: six early echoes off the walls and a ring of eight delays mixed by a Householder reflection (lossless),
// each delay's loss its share of the decay asked, the top dying sooner. In floats. The instrument is heard straight, the
// room added to it (mix).
struct Room : Radiator {
    static constexpr int N = 8, ML = 4096;
    double sr = 48000, mix = 0.25, decay = 1.2, size = 1, tone = 5000;
    double seen[3] = { -1, -1, -1 };
    float buf[N][ML], pre[ML], lp[N], gn[N], kLp = 0.5f;
    int len[N], tap[6], pos = 0;
    void set() {
        if (seen[0] == decay && seen[1] == size && seen[2] == tone) return;
        seen[0] = decay; seen[1] = size; seen[2] = tone;
        static const double ms[N] = { 17.3, 20.9, 24.7, 28.1, 31.9, 36.7, 41.3, 46.1 }, ems[6] = { 3.1, 5.3, 7.9, 11.3, 14.9, 19.7 };
        for (int i = 0; i < N; ++i) {
            len[i] = std::max(8, std::min(ML - 2, int(ms[i] * 1e-3 * sr * size) | 1));
            gn[i] = float(s88m::pow(10.0, -3.0 * len[i] / (std::max(0.05, decay) * sr)));
        }
        for (int i = 0; i < 6; ++i) tap[i] = std::max(1, std::min(ML - 2, int(ems[i] * 1e-3 * sr * size)));
        kLp = float(1 - s88m::exp(-2 * PI * std::min(tone, 0.45 * sr) / sr));
    }
    void prepare(double s) override {
        if (s != sr) seen[0] = -1;
        sr = s; pos = 0; set();
        std::fill(&buf[0][0], &buf[0][0] + N * ML, 0.f); std::fill(pre, pre + ML, 0.f); std::fill(lp, lp + N, 0.f);
    }
    double run(double in) override {
        set();
        const float x = float(in);
        pre[pos] = x;
        float early = 0, y[N], sum = 0;
        for (int i = 0; i < 6; ++i) early += pre[(pos - tap[i]) & (ML - 1)] * ((i & 1) ? -0.42f : 0.5f) * (1 - 0.09f * float(i));
        for (int i = 0; i < N; ++i) {
            const float r = buf[i][(pos - len[i]) & (ML - 1)] * gn[i];
            lp[i] += (r - lp[i]) * kLp;
            y[i] = lp[i]; sum += y[i];
        }
        const float feed = x * 0.35f + early * 0.3f;
        float late = 0;
        for (int i = 0; i < N; ++i) { buf[i][pos] = y[i] - 0.25f * sum + ((i & 1) ? -feed : feed); late += (i & 2) ? -y[i] : y[i]; }
        pos = (pos + 1) & (ML - 1);
        return in + mix * double(early + late);
    }
    int params(Param* p) override {
        p[0] = { "mix", "", 0, 1, &mix }; p[1] = { "decay", "s", 0.1, 6, &decay }; p[2] = { "size", "", 0.3, 1.7, &size }; p[3] = { "tone", "Hz", 500, 16000, &tone };
        return 4;
    }
};

} // namespace port
} // namespace s88
