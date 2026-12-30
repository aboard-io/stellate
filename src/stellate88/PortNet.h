// THE JOIN, extended (docs/INSTRUMENT.md 9): parts with several ports, joins between resonators, two-sided and
// three-way joins, resonators whose shape moves, and more parts. Proved in tests/portnet.cpp; assembled from a
// description by Instrument.h. Not wired into the engine's kinds.
//
// A Part is a resonator with one or more ports. Each sample: begin(attached) readies every port's line
// f = f0 + Y e (or, not attached, lets the part run free), the joins read lines and put efforts, end() advances.
// Within one sample a part's ports do not see each other's effort (a waveguide's ports are a sample or more apart) unless
// the part says coupled(); a coupled part (a bridge's modes) gives its admittance matrix and must be joined whole (the
// bridge join). Every join below is lossless (its efforts times flows sum to zero), so the whole net's energy can only
// be what the players put in, less the losses: Net::check() books it.
#pragma once
#include "Maths.h"
#include "Port.h"
#include "PortFast.h"
#include "Glottis.h"
#include "Tract.h"
#include <memory>
#include <string>

namespace s88 {
namespace port {

// ---------------------------------------------------------------- parts

struct Part {
    virtual ~Part() = default;
    virtual const char* name() const = 0;
    virtual int nports() const { return 1; }
    virtual Domain domain(int p) const = 0;
    virtual void prepare(double sr) = 0;
    virtual void tune(double hz, End e) = 0;
    virtual void refresh() {}                       // at a note's start, before tune: works out again what a control moved
    virtual void begin(bool attached) = 0;
    virtual Drive line(int p) const = 0;
    virtual void put(int p, double e) = 0;
    virtual void end() = 0;
    virtual double out() const = 0;
    virtual double energy() const = 0;
    virtual double Ynom(int p) const = 0;
    virtual void damp(bool on) = 0;
    virtual int params(Param* p) = 0;
    virtual double portDisp(int) { return 0; }
    virtual bool coupled() const { return false; }
    virtual const double* Ymat() const { return nullptr; }
    virtual bool tuned() const { return true; } // false: the note does not set it (a vocal tract, a board)
};

// a one-port resonator of Port.h as a part: free-runs (its fast path) when no join needs it
struct One : Part {
    std::unique_ptr<Resonator> r;
    Drive d;
    double e = 0;
    bool att = false;
    explicit One(Resonator* res) : r(res) {}
    const char* name() const override { return r->name(); }
    Domain domain(int) const override { return r->domain(); }
    void prepare(double sr) override { r->prepare(sr); }
    void tune(double hz, End en) override { r->tune(hz, en); }
    void begin(bool a) override { att = a; e = 0; if (a) d = r->drive(); }
    Drive line(int) const override { return d; }
    void put(int, double ef) override { e = ef; }
    void end() override { if (att) r->commit(e); else r->freeRun(); }
    double out() const override { return r->out(); }
    double energy() const override { return r->energy(); }
    double Ynom(int) const override { return r->Ynom(); }
    void damp(bool on) override { r->damp(on); }
    int params(Param* p) override { return r->params(p); }
    double portDisp(int) override { return r->portDisp(); }
};

// A string as waveguides with two ports: 0 the strike point, 1 the bridge end. The nut's side is one ring round trip
// (its end the loss and, when the bridge is a port, the fraction); the bridge's side two rings, there and back. With
// no bridge joined, the bridge end is a lossy end of its own. In tangent mode the note is the bridge side's length
// alone (a clavichord's tangent stops the string and is the end of the speaking part; the nut side is damped by felt).
struct WString2 : Part {
    double sr = 48000, T = 700, mu = 0.006, Z = 2, x0 = 0.122, fc = 6000, gain = 0.997, nutGain = 1, detune = 0;
    // listen: 0, out() is the force on the bridge (a body hears that); above 0, the string's displacement over a pickup
    // that far along the bridge side from the bridge (a fraction of it), metres, its drift let go (a pickup hears that)
    double listen = 0, xP = 0;
    bool tied = false, tangent = false;
    Ring nut, br, bl;
    End1 nutF, brF;
    double v1 = 0, v2 = 0, vin = 0, eS = 0, eB = 0, xS = 0, lastF = 0, refl = 0;
    bool att = false;
    const char* name() const override { return "wstring2"; }
    int nports() const override { return 2; }
    Domain domain(int) const override { return Domain::Mech; }
    void prepare(double s) override { sr = s; nut.size(int(sr / 15) + 8); br.size(int(sr / 15) + 8); bl.size(int(sr / 15) + 8); nutF.damp = nutF.dampT = brF.damp = brF.dampT = 1; } // (a damper on the last note is off this one)
    void tune(double hz0, End) override {
        const double hz = hz0 * s88m::pow(2.0, detune / 1200);
        const double L = std::min(2.0, std::max(0.05, 0.62 * s88m::pow(262.0 / hz0, 0.85)));
        mu = T / sq(2 * L * hz0);
        Z = std::sqrt(T * mu);
        nut.w = br.w = bl.w = Z / sr;
        const double trip = sr / hz, w = 2 * PI * hz / sr;
        auto plain = [&](End1& f) { f.set(1.0, sr, 1.0, sr); f.p = 0; f.ap = 0; f.lp = f.z = 0; }; // an inversion a sample long
        if (tangent) {
            const int La = std::max(2, int(std::floor(trip * x0)));
            nutF.set(nutGain, 3000, 1.0, sr); nutF.lp = nutF.z = 0;
            nut.setLen(La);
            const int Lb = brF.fit(gain, fc, trip, w, sr);
            br.setLen(Lb / 2); bl.setLen(Lb - Lb / 2);
        } else {
            const int La = std::max(2, int(std::floor(trip * x0)));
            End1& tuner = tied ? nutF : brF;
            plain(tied ? brF : nutF);
            if (tied) {
                // the bridge's side two rings (an even number of samples), the nut's ring the rest of the trip
                const int Lb = std::max(2, int(std::floor(trip * (1 - x0))) & ~1);
                br.setLen(Lb / 2); bl.setLen(Lb / 2);
                nut.setLen(nutF.fit(gain * nutGain, fc, trip - Lb, w, sr));
            } else {
                nut.setLen(La);
                const int Lb = tuner.fit(gain, fc, trip - (La + 1), w, sr);
                br.setLen(Lb / 2); bl.setLen(Lb - Lb / 2);
            }
        }
        v1 = v2 = vin = eS = eB = xS = refl = xP = 0;
    }
    void begin(bool a) override {
        att = a;
        eS = eB = 0;
        v1 = nutF.run(nut.front());
        v2 = bl.front();
        vin = br.front();
    }
    Drive line(int p) const override { return p == 0 ? Drive{ v1 + v2, 1 / (2 * Z) } : Drive{ 2 * vin, 1 / Z }; }
    void put(int p, double e) override { (p == 0 ? eS : eB) = e; }
    void end() override {
        const double v = v1 + v2 + eS / (2 * Z);
        xS += v / sr;
        nut.push(v - v1);
        br.push(v - v2);
        if (tied) { const double vb = 2 * vin + eB / Z; bl.push(vb - vin); lastF = -eB; }
        else { refl = brF.run(vin); bl.push(refl); lastF = (vin - refl) * Z * 0.25; }
        if (listen > 0) { // the waves both ways at the pickup: the one arriving at the bridge in d samples, the one that left it d ago
            const int d = std::max(1, std::min(br.len - 1, int(listen * br.len)));
            const double v_ = br.buf[size_t((br.pos + d) % br.len)] + bl.buf[size_t(((bl.pos - d) % bl.len + bl.len) % bl.len)];
            xP = xP * (1 - 20.0 / sr) + v_ / sr;
        }
    }
    double out() const override { return listen > 0 ? xP : lastF; }
    double energy() const override { return nut.E + br.E + bl.E; }
    double Ynom(int p) const override { return p == 0 ? 1 / (2 * Z) : 1 / Z; }
    void damp(bool on) override {
        brF.dampT = nutF.dampT = on ? 0.97 : 1;
        brF.dampK = nutF.dampK = 1 - s88m::exp(-1 / (0.005 * sr));
    }
    int params(Param* p) override {
        p[0] = { "tension", "N", 100, 1200, &T }; p[1] = { "strike", "of L", 0.02, 0.5, &x0 };
        p[2] = { "bridge cutoff", "Hz", 500, 20000, &fc }; p[3] = { "loss", "", 0.9, 1, &gain };
        p[4] = { "detune", "cents", -50, 50, &detune }; p[5] = { "nut loss", "", 0.05, 1, &nutGain };
        p[6] = { "listen", "of L", 0, 0.5, &listen };
        return 7;
    }
    double portDisp(int p) override { return p == 0 ? xS : 0; }
};

// A bridge on a soundboard: K modes seen at P ports (P strings' ends, each vertical or horizontal), each mode a
// direction (an angle from the vertical), plus a dashpot at the bridge point, one each way (the board's resistance seen
// by a partial: the many modes not kept, and the radiation). The ports are coupled (one mode, and the one dashpot,
// move them all): Y is a P x P matrix, Y_pq = sum_k phi_kp c_k phi_kq + G (p, q the same way). out() the board's
// velocity at a listening point.
struct Board : Part {
    static constexpr int MAXP = 8, MAXK = 32;
    int P = 3, K = 0;
    double sr = 48000, dt = 1.0 / 48000;
    double fk[MAXK], qk[MAXK], mk[MAXK], ang[MAXK], wo[MAXK];
    double m[MAXK], kk[MAXK], rr[MAXK], a[MAXK], b[MAXK], cD[MAXK], x[MAXK], v[MAXK], vf[MAXK];
    double phi[MAXK][MAXP];
    double G[MAXP], Y[MAXP * MAXP], f0[MAXP], F[MAXP];
    bool horiz[MAXP];
    double vout = 0, Gv = 4e-4, Gh = 1e-4;
    const char* name() const override { return "board"; }
    int nports() const override { return P; }
    Domain domain(int) const override { return Domain::Mech; }
    bool coupled() const override { return true; }
    bool tuned() const override { return false; }
    const double* Ymat() const override { return Y; }
    // P ports: the first nv vertical, the rest horizontal; a board of eight modes, two of them oblique
    void setup(int nv, int nh) {
        P = nv + nh;
        for (int p = 0; p < P; ++p) horiz[p] = p >= nv;
        const double f[8] = { 105, 180, 235, 370, 510, 690, 930, 1250 }, q[8] = { 20, 25, 25, 30, 30, 35, 35, 40 };
        const double mass[8] = { 8, 6, 5, 4, 3.5, 3, 2.5, 2 }, an[8] = { 0, 0, 0.6, 0, 0, 0.7, 0, 0 };
        K = 8;
        for (int k = 0; k < K; ++k) { fk[k] = f[k]; qk[k] = q[k]; mk[k] = mass[k]; ang[k] = an[k]; wo[k] = (k & 1) ? -1 : 1; }
    }
    void prepare(double s) override { sr = s; dt = 1 / s; if (K == 0) setup(3, 0); build(); clear(); }
    void clear() { for (int k = 0; k < MAXK; ++k) x[k] = v[k] = vf[k] = 0; vout = 0; }
    void build() {
        for (int k = 0; k < K; ++k) {
            const double om = 2 * PI * fk[k], wc = 2 / dt * s88m::tan(om * dt / 2);
            m[k] = mk[k]; kk[k] = m[k] * wc * wc; rr[k] = m[k] * om / qk[k];
            const double D = 2 * m[k] + kk[k] * dt * dt / 2 + rr[k] * dt;
            a[k] = 2 * m[k] / D; b[k] = dt * kk[k] / D; cD[k] = dt / D;
            for (int p = 0; p < P; ++p) phi[k][p] = horiz[p] ? s88m::sin(ang[k]) : s88m::cos(ang[k]);
        }
        for (int p = 0; p < P; ++p) G[p] = horiz[p] ? Gh : Gv;
        for (int p = 0; p < P; ++p)
            for (int q = 0; q < P; ++q) {
                double s = horiz[p] == horiz[q] ? G[p] : 0; // (the dashpot is at the one bridge point: shared)
                for (int k = 0; k < K; ++k) s += phi[k][p] * cD[k] * phi[k][q];
                Y[p * P + q] = s;
            }
    }
    void refresh() override { build(); } // (what a control moved: the bridge's give)
    void tune(double, End) override {}
    void begin(bool) override {
        for (int k = 0; k < K; ++k) vf[k] = a[k] * v[k] - b[k] * x[k];
        for (int p = 0; p < P; ++p) { double s = 0; for (int k = 0; k < K; ++k) s += phi[k][p] * vf[k]; f0[p] = s; F[p] = 0; }
    }
    Drive line(int p) const override { return { f0[p], Y[p * P + p] }; }
    void put(int p, double e) override { F[p] = e; }
    void end() override {
        double s = 0;
        for (int k = 0; k < K; ++k) {
            double g = 0;
            for (int p = 0; p < P; ++p) g += phi[k][p] * F[p];
            const double vm = vf[k] + cD[k] * g;
            x[k] += dt * vm;
            v[k] = 2 * vm - v[k];
            s += wo[k] * vm;
        }
        vout = s;
    }
    double out() const override { return vout * 200; }
    double energy() const override { double E = 0; for (int k = 0; k < K; ++k) E += 0.5 * (m[k] * v[k] * v[k] + kk[k] * x[k] * x[k]); return E; }
    double Ynom(int p) const override { return G[p]; }
    void damp(bool) override {}
    int params(Param* p) override {
        p[0] = { "resistance V", "s/kg", 0, 0.01, &Gv }; p[1] = { "resistance H", "s/kg", 0, 0.01, &Gh };
        return 2;
    }
    // the admittance a vertical port sees at f (Hz): the modes' and the dashpot's, Re and Im
    std::complex<double> admittance(double f, int p = 0) const {
        const double w = 2 * PI * f;
        std::complex<double> y = G[p];
        for (int k = 0; k < K; ++k) {
            const double om = 2 * PI * fk[k];
            y += phi[k][p] * phi[k][p] * std::complex<double>(0, w) / (m[k] * (om * om - w * w) + std::complex<double>(0, w * rr[k]));
        }
        return y;
    }
};

// A duct: a ladder of cylinder sections a sample long each way (Kelly and Lochbaum), in power-normalised waves
// (a = p+ / sqrt Z), so a junction is a rotation and stays lossless whatever its areas do from one sample to the next:
// the shape can move while it sounds and the energy is still only what came in at the port. Port 0 is section 0's
// open face (a glottis, a mouthpiece); the far end radiates (End1, open) or reflects (closed). Up to four side
// branches (a nose, tone holes, a register hole), each a short ladder of its own whose far end is open, closed or
// in between, joined by a three-way junction (normalised: S = 2 sqrt(Y Y^T) / sum Y - I, orthogonal).
struct Duct : Part {
    static constexpr int MAXS = 440, MAXB = 8, MAXBS = 24;
    int N = 24;
    double sr = 48000, g = 0.999, endGain = 0.97, endFc = 4000, minA = 1e-7;
    bool closedEnd = false;
    double A[MAXS], fo[MAXS], bo[MAXS], nf[MAXS], nb[MAXS];
    double pin = 0, eP = 0, Z0 = 1, outv = 0, flowPrev = 0, endDelay = 0, extra = 0;
    bool useExtra = false;
    End1 endF;
    struct Branch {
        int at = 1, n = 2;
        double A[MAXBS], fo[MAXBS], bo[MAXBS], nf[MAXBS], nb[MAXBS];
        double open = 1, openT = 1, glide = 0.002; // the far end: 1 open, 0 closed; it moves toward openT
        End1 end;
        double out = 0, prev = 0;
        double scale = 1; // the first section's area relative to its own (a velum's opening)
    };
    Branch br[MAXB];
    int nb_ = 0;
    const char* name() const override { return "duct"; }
    Domain domain(int) const override { return Domain::Acoustic; }
    bool tuned() const override { return tunable; }
    bool tunable = false; // a bore (tuned by the note: its length) or a duct of a set length (not)
    bool lengthLive = true; // (a set length followed as a control moves it; a tract keeps its own)
    double lenSeen = -1;
    double radius = 0.0075, length = 0.2, flare = 1.0, flareCurve = 1.0;
    void prepare(double s) override {
        sr = s;
        if (!tunable) N = std::max(4, std::min(MAXS, int(std::lround(length * sr / C_AIR))));
        lenSeen = length;
        for (int k = 0; k < MAXS; ++k) { A[k] = PI * radius * radius; fo[k] = bo[k] = nf[k] = nb[k] = 0; }
        endF.set(endGain, endFc, 1.0, sr); endF.sign = closedEnd ? 1 : -1;
        for (auto& b : br) { for (int k = 0; k < MAXBS; ++k) { b.A[k] = 5e-5; b.fo[k] = b.bo[k] = b.nf[k] = b.nb[k] = 0; } b.end.set(0.95, 3000, 1.0, sr); b.end.sign = -1; }
    }
    void clearWaves() {
        for (int k = 0; k < MAXS; ++k) fo[k] = bo[k] = nf[k] = nb[k] = 0;
        for (auto& b : br) for (int k = 0; k < MAXBS; ++k) b.fo[k] = b.bo[k] = b.nf[k] = b.nb[k] = 0;
        pin = eP = flowPrev = extra = 0; endF.lp = endF.z = 0;
    }
    // a bore: the round trip to the note (a quarter wave for a closed cylinder, a half for an open port or a complete
    // cone) as 2N sections and the end's delay, its fraction in the end's all-pass, one more sample of delay at the end
    // when the trip is odd. A flared bore (flare > 1, r(x) = r0 (1 + (flare - 1) x^flareCurve)) stays lossless at every
    // scattering junction and unlocks conical reeds (all harmonics) and flared brass bells.
    void tune(double hz, End e) override {
        if (!tunable) return;
        double waveFrac = (e == End::Closed ? 0.5 : 1.0);
        if (e == End::Closed && std::fabs(flare - 1.0) > 1e-6) {
            // Exact truncated-cone fundamental: tan(u) = -u / (fEff - 1), u in (pi/2, pi) for flare > 1
            const double fEff = 1.0 + (flare - 1.0) / std::max(0.5, flareCurve);
            if (fEff > 1.001) {
                double lo = 0.5 * PI + 1e-6, hi = PI - 1e-6;
                for (int it = 0; it < 28; ++it) {
                    const double mid = 0.5 * (lo + hi);
                    if (s88m::tan(mid) + mid / (fEff - 1.0) < 0.0) lo = mid; else hi = mid;
                }
                waveFrac = 0.5 * (lo + hi) / PI;
            } else if (fEff < 0.999) {
                double lo = 1e-4, hi = 0.5 * PI - 1e-6;
                for (int it = 0; it < 28; ++it) {
                    const double mid = 0.5 * (lo + hi);
                    if (s88m::tan(mid) + mid / (fEff - 1.0) < 0.0) hi = mid; else lo = mid;
                }
                waveFrac = 0.5 * (lo + hi) / PI;
            }
        }
        const double trip = (sr / hz) * waveFrac;
        const int L = endF.fit(endGain, endFc, trip, 2 * PI * hz / sr, sr);
        endF.sign = closedEnd ? 1 : -1;
        N = std::max(2, std::min(MAXS, L / 2));
        useExtra = (L & 1) != 0;
        if (std::fabs(flare - 1.0) <= 1e-6) {
            for (int k = 0; k < N; ++k) A[k] = PI * radius * radius;
        } else {
            const double denom = std::max(1.0, double(N - 1));
            for (int k = 0; k < N; ++k) {
                const double x = double(k) / denom;
                const double rk = radius * std::max(0.25, 1.0 + (flare - 1.0) * s88m::pow(x, flareCurve));
                A[k] = PI * rk * rk;
            }
        }
        clearWaves();
    }
    int addBranch(int at, int n, double area, bool open) {
        if (nb_ >= MAXB) return -1;
        Branch& b = br[nb_];
        b.at = at; b.n = std::max(1, std::min(MAXBS, n));
        for (int k = 0; k < MAXBS; ++k) b.A[k] = area;
        b.open = b.openT = open ? 1 : 0;
        return nb_++;
    }
    bool reversed = false; // the tract seen from the lips (a player's mouth behind a reed): section 0 at the lips
    // the tract: Story's area function at (q1, q2) (Tract.h, 44 points glottis to lips), resampled to N sections
    void setTract(float q1, float q2) {
        float a44[tract::NS];
        tract::areaFromQ(q1, q2, a44);
        if (reversed) std::reverse(a44, a44 + tract::NS);
        for (int k = 0; k < N; ++k) {
            const double xx = (k + 0.5) / N * tract::NS - 0.5;
            const int i = std::max(0, std::min(tract::NS - 2, int(std::floor(xx))));
            const double f = std::max(0.0, std::min(1.0, xx - i));
            A[k] = (a44[i] + (a44[i + 1] - a44[i]) * f) * 1e-4;
        }
    }
    // the tract's length (m): N sections of c / sr
    void tractLength(double len) { N = std::max(4, std::min(MAXS, int(std::lround(len * sr / C_AIR)))); }
    void begin(bool) override {
        // a duct of a set length: that length as it is now (a control moves it; the waves start again at the new one)
        if (lengthLive && !tunable && length != lenSeen) {
            lenSeen = length;
            const int n = std::max(4, std::min(MAXS, int(std::lround(length * sr / C_AIR))));
            if (n != N) { N = n; for (int k = 0; k < N; ++k) A[k] = PI * radius * radius; clearWaves(); }
        }
        Z0 = RHO * C_AIR / std::max(minA, A[0]);
        pin = g * bo[0];
        eP = 0;
    }
    Drive line(int) const override { const double s = std::sqrt(Z0); return { -2 * pin / s, 1 / Z0 }; }
    void put(int, double e) override { eP = e; }
    static void rot(double A1, double A2, double inL, double inR, double& outR, double& outL) {
        const double s = A1 + A2;
        const double r = s > 0 ? (A1 - A2) / s : 0, t = std::sqrt(std::max(0.0, 1 - r * r));
        outR = t * inL - r * inR;
        outL = r * inL + t * inR;
    }
    void end() override {
        const double s0 = std::sqrt(Z0);
        // the port: p = p+ + p-, its outgoing wave
        nf[0] = (eP - pin * s0) / s0;
        // the junctions inside the main ladder (branch junctions handled below)
        for (int j = 1; j < N; ++j) {
            const double inL = g * fo[j - 1], inR = g * bo[j];
            int bi = -1;
            for (int q = 0; q < nb_; ++q) if (br[q].at == j) { bi = q; break; }
            if (bi < 0) { rot(A[j - 1], A[j], inL, inR, nf[j], nb[j - 1]); continue; }
            Branch& b = br[bi];
            const double Y1 = A[j - 1], Y2 = A[j], Y3 = b.A[0] * b.scale, sum = Y1 + Y2 + Y3;
            const double inB = g * b.bo[0];
            if (sum <= 0) { nf[j] = inL; nb[j - 1] = inR; b.nf[0] = inB; continue; }
            const double s1 = std::sqrt(Y1), s2 = std::sqrt(Y2), s3 = std::sqrt(Y3);
            const double w = 2 * (s1 * inL + s2 * inR + s3 * inB) / sum; // S a = 2 s (s . a) / sum - a
            nb[j - 1] = w * s1 - inL;
            nf[j] = w * s2 - inR;
            b.nf[0] = w * s3 - inB;
        }
        // the far end
        {
            double in = g * fo[N - 1];
            if (useExtra) { const double t = extra; extra = in; in = t; }
            const double rf = endF.run(in);
            nb[N - 1] = rf;
            const double flow = (in - rf) / std::sqrt(RHO * C_AIR / std::max(minA, A[N - 1]));
            outv = (flow - flowPrev) * sr;
            flowPrev = flow;
        }
        // the branches' own ladders
        for (int q = 0; q < nb_; ++q) {
            Branch& b = br[q];
            for (int j = 1; j < b.n; ++j) rot(b.A[j - 1] * (j - 1 == 0 ? b.scale : 1), b.A[j], g * b.fo[j - 1], g * b.bo[j], b.nf[j], b.nb[j - 1]);
            b.open += (b.openT - b.open) * (1 - s88m::exp(-1 / (b.glide * sr)));
            const double in = g * b.fo[b.n - 1];
            const double ro = b.end.run(in);
            b.nb[b.n - 1] = b.open * ro + (1 - b.open) * in;
            const double flow = (in - b.nb[b.n - 1]) * b.open / std::sqrt(RHO * C_AIR / std::max(minA, b.A[b.n - 1]));
            b.out = (flow - b.prev) * sr;
            b.prev = flow;
            for (int k = 0; k < b.n; ++k) { b.fo[k] = b.nf[k]; b.bo[k] = b.nb[k]; }
        }
        for (int k = 0; k < N; ++k) { fo[k] = nf[k]; bo[k] = nb[k]; }
    }
    double out() const override {
        double s = outv;
        for (int q = 0; q < nb_; ++q) s += br[q].out;
        return s * 2e-3;
    }
    double energy() const override {
        double E = 0;
        for (int k = 0; k < N; ++k) E += fo[k] * fo[k] + bo[k] * bo[k];
        for (int q = 0; q < nb_; ++q) for (int k = 0; k < br[q].n; ++k) E += br[q].fo[k] * br[q].fo[k] + br[q].bo[k] * br[q].bo[k];
        if (useExtra) E += extra * extra;
        return E / sr;
    }
    double Ynom(int) const override { return A[0] / (RHO * C_AIR); }
    void damp(bool on) override { endF.dampT = on ? 0.85 : 1; endF.dampK = 1 - s88m::exp(-1 / (0.005 * sr)); }
    int params(Param* p) override {
        p[0] = { "radius", "m", 0.002, 0.05, &radius }; p[1] = { "wall loss", "", 0.98, 1, &g };
        p[2] = { "end loss", "", 0, 1, &endGain }; p[3] = { "end cutoff", "Hz", 300, 12000, &endFc };
        p[4] = { "length", "m", 0.02, 2, &length };
        p[5] = { "flare", "x r0", 0.5, 10.0, &flare }; p[6] = { "flare curve", "", 0.5, 4.0, &flareCurve };
        return 7;
    }
};

// A vocal tract: the duct at Story's area functions (Tract.h), 17.5 cm, a nose (a branch at the velum, 11 cm of the
// nasal passages' areas; its first section's opening the velum), the lips and the nostrils radiating. The shape lane
// moves (q1, q2) and the velum; the areas are set every 16 samples, between them they hold.
struct VocalTract : Duct {
    float q1 = 0, q2 = 0, tq1 = 0, tq2 = 0;
    double velum = 0, velumT = 0; // the velopharyngeal opening, m^2 (0 shut .. 1.5e-4)
    int nose = -1, cnt = 0;
    double glideS = 0.03; // the shape's glide time (s)
    const char* name() const override { return "tract"; }
    VocalTract() { tunable = false; lengthLive = false; g = 0.998; endGain = 0.95; endFc = 5000; }
    double rev = 0; // (a parameter: 1 reversed)
    void prepare(double s) override {
        reversed = rev > 0.5;
        // seen from the lips the glottis end absorbs (open onto the trachea and lungs) and the walls lose more: a
        // player's tract has impedance peaks well under a bore's (Chen, Smith & Wolfe 2008); with the speaking tract's
        // losses (0.998 a section, a reflecting glottis) its peaks capture the reed (docs/INSTRUMENT.md 9.3)
        if (reversed) { closedEnd = true; endGain = 0.0; endFc = 2000; g = 0.99; }
        Duct::prepare(s);
        tractLength(0.175);
        setTract(q1, q2);
        nb_ = 0;
        // the nasal passages (cm^2 from the velum to the nostrils, after the MRI areas Dang, Honda and Suzuki report)
        const int nn = std::max(4, std::min(MAXBS, int(std::lround(0.11 * sr / C_AIR))));
        nose = addBranch(std::max(1, int(std::lround(N * (reversed ? 0.45 : 0.55)))), nn, 1e-4, true);
        const double nA[9] = { 1.6, 2.6, 3.4, 3.8, 3.6, 3.0, 2.2, 1.4, 0.9 };
        for (int k = 0; k < nn; ++k) {
            const double xx = double(k) / std::max(1, nn - 1) * 8;
            const int i = std::min(7, int(xx));
            br[nose].A[k] = (nA[i] + (nA[i + 1] - nA[i]) * (xx - i)) * 1e-4;
        }
        br[nose].end.set(0.9, 3000, 1.0, sr);
        br[nose].scale = 0;
        clearWaves();
    }
    void vowel(float a, float b) { tq1 = a; tq2 = b; }
    int params(Param* p) override {
        const int n = Duct::params(p);
        p[n] = { "reversed", "", 0, 1, &rev }; p[n + 1] = { "glide", "s", 0.002, 0.5, &glideS };
        return n + 2;
    }
    void begin(bool att) override {
        if (cnt++ % 16 == 0) {
            const double k = 1 - s88m::exp(-16 / (glideS * sr));
            q1 += float((tq1 - q1) * k); q2 += float((tq2 - q2) * k);
            velum += (velumT - velum) * k;
            setTract(q1, q2);
            if (nose >= 0) br[nose].scale = velum / br[nose].A[0];
        }
        Duct::begin(att);
    }
};

// a vowel's (q1, q2) by its phoneme name (TractData.h's vowels); false if there is none
inline bool vowelQ(const std::string& k, float& q1, float& q2) {
    for (const auto& v : tract::VOWEL_Q) if (k == v.k) { q1 = v.q1; q2 = v.q2; return true; }
    return false;
}

// A tube whose length slides while it sounds (a trombone's slide): one ring holding the round trip, read at a delay
// that moves (linear interpolation), the far end open. Its stored energy is the waves still to be read: those in the
// newest D samples. Lengthening re-reads waves already gone by: energy that came from nowhere, of the order of the
// slide's speed over the speed of sound. The test states the tolerance and measures it.
struct SlideTube : Resonator {
    double sr = 48000, radius = 0.006, Z = 1, fc = 3000, gain = 0.98, pin = 0, xEnd = 0, yEnd = 0;
    double D = 100, Dt = 100, Dbase = 100, slideK = 0;
    double made = 0; // the energy of waves taken back into the line by lengthening (J): what the slide makes
    std::vector<double> buf;
    int pos = 0, mask = 0;
    End1 endF;
    const char* name() const override { return "slide"; }
    Domain domain() const override { return Domain::Acoustic; }
    void prepare(double s) override {
        sr = s;
        int n = 1; while (n < int(sr / 15) + 8) n <<= 1;
        buf.assign(size_t(n), 0.0); mask = n - 1; pos = 0;
    }
    void tune(double hz, End e) override {
        Z = RHO * C_AIR / (PI * radius * radius);
        const double trip = sr / hz / (e == End::Closed ? 2 : 1);
        const int L = endF.fit(gain, fc, trip, 2 * PI * hz / sr, sr);
        Dbase = D = Dt = L; // (the fraction stays in the end's all-pass; the slide moves D off it)
        std::fill(buf.begin(), buf.end(), 0.0);
    }
    // the slide: the round trip's delay times `ratio` (1 closed .. 1.6 the seventh position), reached at `speed`
    // samples of delay a sample
    void slide(double ratio, double speed) { Dt = Dbase * ratio; slideK = speed; }
    double read(double d) const {
        const int i = int(d);
        const double f = d - i;
        const double a = buf[size_t((pos - i) & mask)], b = buf[size_t((pos - i - 1) & mask)];
        return a + (b - a) * f;
    }
    Drive drive() override {
        const double Dn = D + std::max(-slideK, std::min(slideK, Dt - D));
        if (Dn > D) { // the waves between the old read point and the new one come back: their energy, made
            const double a = D - 1, b = Dn - 1;
            const int i0 = int(a);
            for (int k = i0; k <= int(b); ++k) {
                const double lo = std::max(a, double(k)), hi = std::min(b, double(k + 1));
                if (hi > lo) made += (hi - lo) * sq(buf[size_t((pos - k) & mask)]) / (Z * sr);
            }
        }
        D = Dn;
        xEnd = read(D - 1); // (the wave pushed D samples ago)
        pin = endF.run(xEnd);
        yEnd = pin;
        return { -2 * pin / Z, 1 / Z };
    }
    void commit(double p) override { pos = (pos + 1) & mask; buf[size_t(pos)] = p - pin; }
    double out() const override { return (xEnd + yEnd) * 1e-3; }
    double energy() const override {
        // the newest D samples (the one at the read point's fraction counted by it)
        double E = 0;
        const int i = int(D);
        for (int k = 0; k < i; ++k) E += sq(buf[size_t((pos - k) & mask)]);
        E += (D - i) * sq(buf[size_t((pos - i) & mask)]);
        return E / (Z * sr);
    }
    double Ynom() const override { return 1 / Z; }
    void damp(bool on) override { endF.dampT = on ? 0.9 : 1; endF.dampK = 1 - s88m::exp(-1 / (0.005 * sr)); }
    int params(Param* p) override { p[0] = { "radius", "m", 0.002, 0.05, &radius }; p[1] = { "end cutoff", "Hz", 300, 12000, &fc }; return 2; }
};

// ---------------------------------------------------------------- Bessel, for the membrane

// J_m(x) = (1 / pi) int_0^pi cos(m t - x sin t) dt, by the trapezoidal rule (exact to rounding for a periodic integrand
// with enough points: 96 for x under 40)
inline double besselJ(int mm, double xx) {
    const int n = 96;
    double s = 0;
    for (int i = 0; i <= n; ++i) {
        const double t = PI * i / n, w = (i == 0 || i == n) ? 0.5 : 1;
        s += w * s88m::cos(mm * t - xx * s88m::sin(t));
    }
    return s / n;
}
// the k-th positive zero of J_m (k from 1), searched
inline double besselZeroSearch(int mm, int k) {
    double x = mm == 0 ? 0.5 : mm, prev = besselJ(mm, x);
    int found = 0;
    while (x < 80) {
        const double xn = x + 0.05, cur = besselJ(mm, xn);
        if ((prev < 0) != (cur < 0) && xn > 0.1) {
            double lo = x, hi = xn;
            for (int i = 0; i < 60; ++i) { const double mid = 0.5 * (lo + hi); if ((besselJ(mm, mid) < 0) == (besselJ(mm, lo) < 0)) lo = mid; else hi = mid; }
            if (++found == k) return 0.5 * (lo + hi);
        }
        x = xn; prev = cur;
    }
    return 80;
}

// the zeros for m 0..7, k 1..6, found once
inline double besselZero(int mm, int k) {
    static double tab[8][7];
    static bool done = false;
    if (!done) { for (int i = 0; i < 8; ++i) for (int j = 1; j <= 6; ++j) tab[i][j] = besselZeroSearch(i, j); done = true; }
    return mm < 8 && k >= 1 && k <= 6 ? tab[mm][k] : besselZeroSearch(mm, k);
}

// A reusable physical circular drum-head profile (membrane geometry, cavity, rim, snare/brush bed, and tension bend).
// Kept separate from StruckTables.h skin 29 (TOM / Melodic tom), which is never modified here.
struct DrumHeadProfile {
    const char* name;
    int physId;        // 31..37 for kit mapping (id 35 Brush Snare uses it directly), -1 for standalone hand/world heads
    double f01;        // base (0,1) Hz (or (1,1) when principal > 0.5)
    double radius;     // m
    double sigma;      // kg/m^2
    double r0;         // default strike radius (0..0.95 of radius)
    double volume;     // m^3 cavity volume
    double leak;       // m^3/(Pa s) vent leak
    double b1;         // 1/s frequency-independent damping
    double b3;         // damping ~ omega^2
    double rad0;       // 1/s axisymmetric radiation loss
    double principal;  // 0: f01 tuned, 1: f11 tuned
    double harmonic;   // 0..1 pull toward harmonic (m,1) ratios
    bool kettle;       // sealed air spring enabled
    double shellHz;    // shell cavity mode Hz (0: disabled)
    double shellQ;     // shell cavity Q
    double shellGain;  // shell coupling gain
    double rimHz;      // hoop/rim mode Hz (0: disabled)
    double rimQ;       // hoop/rim Q
    double rimGain;    // rim coupling gain (scaled by strike radius r0^2)
    double snareGain;  // snare wire / brush bed gain (0: disabled)
    double snareHz;    // snare wire / brush bandpass Hz
    double snareQ;     // snare wire / brush bandpass Q
    double snareTau;   // snare wire / brush decay (s)
    double bendCents;  // nonlinear tension pitch bend (cents) on hard strike
    double bendTau;    // tension pitch bend decay (s)
    bool brush;        // true: brush swish excitation + damped membrane
    double malletM;    // kg
    double malletK;    // N/m^p
    double malletP;    // felt exponent
    double malletVmax; // m/s
};

inline const DrumHeadProfile* drumHeadProfiles(int& count) {
    static const DrumHeadProfile PROFILES[] = {
        // name           id   f01   rad    sig    r0    vol     leak    b1    b3      rad0  prin  harm  kett   shHz  shQ  shG   rmHz  rmQ  rmG   snG   snHz  snQ  snTau bend  bTau   brush  mM      mK      mP   mV
        { "kick",         31,  58.0, 0.280, 0.34, 0.20, 0.085, 2.5e-6, 4.2,  6e-9,  12.0, 0.0, 0.00, true,   72.0, 2.6, 0.35,  620, 4.0, 0.08, 0.00, 1800, 0.8, 0.03, 48.0, 0.045, false, 0.035, 1.8e7, 2.1, 3.8 },
        { "snare",        33, 195.0, 0.178, 0.19, 0.42, 0.014, 1.2e-6, 5.2,  4e-9,   8.0, 0.0, 0.00, true,  340.0, 3.4, 0.28, 1850, 7.5, 0.26, 0.58, 3200, 0.9, 0.09, 26.0, 0.018, false, 0.012, 6.5e7, 2.6, 4.2 },
        { "brush-snare",  35, 192.0, 0.178, 0.19, 0.48, 0.014, 1.2e-6, 7.5,  6e-9,   9.0, 0.0, 0.00, true,  295.0, 2.8, 0.22, 1950, 5.5, 0.14, 0.92, 4100, 0.6, 0.24, 14.0, 0.022, true,  0.008, 1.4e7, 1.9, 2.6 },
        { "rack-tom",     36, 142.0, 0.165, 0.24, 0.36, 0.022, 1.8e-6, 2.8,  3e-9,   7.5, 0.0, 0.00, true,  198.0, 3.1, 0.32, 1380, 6.0, 0.18, 0.00, 2200, 0.9, 0.04, 38.0, 0.036, false, 0.018, 3.5e7, 2.4, 3.6 },
        { "floor-tom",    37,  88.0, 0.203, 0.27, 0.32, 0.048, 2.2e-6, 2.3,  3e-9,   8.5, 0.0, 0.00, true,  116.0, 2.9, 0.36, 1050, 5.5, 0.16, 0.00, 1900, 0.9, 0.04, 42.0, 0.048, false, 0.022, 2.8e7, 2.3, 3.8 },
        { "conga",        -1, 185.0, 0.145, 0.29, 0.45, 0.028, 3.5e-6, 3.2,  4e-9,   7.0, 0.0, 0.00, true,  245.0, 3.2, 0.30, 1480, 4.8, 0.22, 0.00, 2400, 1.0, 0.03, 35.0, 0.030, false, 0.015, 2.2e7, 2.2, 3.2 },
        { "bongo",        -1, 295.0, 0.095, 0.22, 0.52, 0.007, 2.5e-6, 4.6,  5e-9,   6.0, 0.0, 0.00, true,  420.0, 3.6, 0.28, 2100, 5.8, 0.26, 0.00, 2800, 1.0, 0.02, 28.0, 0.022, false, 0.010, 4.5e7, 2.5, 3.4 },
        { "frame-drum",   -1,  92.0, 0.250, 0.21, 0.55, 0.030, 1.0e-5, 2.4,  3e-9,   6.5, 0.0, 0.00, false, 165.0, 2.5, 0.24,  980, 5.0, 0.20, 0.00, 2000, 0.8, 0.03, 18.0, 0.032, false, 0.014, 1.8e7, 2.1, 3.0 },
        { "surdo",        -1,  66.0, 0.250, 0.31, 0.25, 0.072, 1.2e-6, 1.9,  2e-9,   9.0, 0.0, 0.00, true,   84.0, 2.8, 0.38,  760, 4.8, 0.14, 0.00, 1600, 0.9, 0.04, 52.0, 0.055, false, 0.032, 1.5e7, 2.0, 3.6 },
        { "taiko",        -1,  68.0, 0.340, 0.48, 0.30, 0.160, 1.5e-6, 2.2,  2e-9,  10.0, 0.0, 0.00, true,   95.0, 2.7, 0.40,  780, 5.2, 0.22, 0.00, 1700, 0.9, 0.05, 44.0, 0.060, false, 0.040, 2.0e7, 2.2, 4.4 },
        { "timbale",      -1, 240.0, 0.178, 0.20, 0.58, 0.015, 8.0e-6, 3.0,  3e-9,   5.5, 0.0, 0.00, false, 460.0, 4.8, 0.26, 2600, 9.0, 0.55, 0.00, 3600, 1.1, 0.04, 24.0, 0.025, false, 0.011, 8.0e7, 2.8, 4.0 },
    };
    count = int(sizeof(PROFILES) / sizeof(PROFILES[0]));
    return PROFILES;
}

inline const DrumHeadProfile* drumHeadProfileById(int physId) {
    int n = 0;
    const DrumHeadProfile* p = drumHeadProfiles(n);
    for (int i = 0; i < n; ++i) if (p[i].physId == physId) return &p[i];
    return nullptr;
}

inline const DrumHeadProfile* drumHeadProfileByName(const char* name) {
    if (!name) return nullptr;
    int n = 0;
    const DrumHeadProfile* p = drumHeadProfiles(n);
    for (int i = 0; i < n; ++i) {
        const char* a = p[i].name;
        const char* b = name;
        while (*a && *a == *b) { ++a; ++b; }
        if (*a == *b) return &p[i];
    }
    return nullptr;
}

// A drum: a circular membrane's modes (m, n): f = f01 j_mn / j_01, shapes J_m(j_mn r / a) cos(m theta), struck at
// radius r0 (port 0), over a sealed kettle: an air spring (compliance C = V / rho c^2, a leak G) pressed by the
// membrane's volume velocity (only the axisymmetric modes move volume). The kettle is joined inside the part (the
// membrane's two ports, strike and volume, are coupled; the kettle's line is folded into the strike port's, a Schur
// complement), so the part has one port and any exciter strikes it.
// Optional passive shell cavity, rim/hoop mode, snare-wire/brush bed, and nonlinear tension bend leave the default
// membrane/kettle energy balance untouched when disabled (gains/bend = 0).
struct Drum : Resonator {
    static constexpr int MAXM = 64;
    int n = 0;
    double sr = 48000, dt = 1.0 / 48000;
    double radius = 0.33, sigma = 0.26, r0 = 0.6, volume = 0.14, leak = 2e-7, b1 = 1.5, b3 = 3e-9, rad0 = 6, f01 = 140;
    // principal (1): the note is the (1,1) mode's, as a kettledrum is tuned, not the (0,1)'s. harmonic (0..1): the
    // (m,1) modes moved toward the ratios a kettledrum's air and head give them (1, 1.5, 1.98, 2.44, 2.9 ...: Rossing,
    // The Science of Sound), which the ideal membrane here does not: they then sound as one pitched note
    double principal = 0, harmonic = 0;
    bool kettle = true;
    // Optional physical couplings (default 0 preserves exact legacy PortNet energy balance).
    double shellHz = 0, shellQ = 3.0, shellGain = 0;
    double rimHz = 0, rimQ = 6.0, rimGain = 0;
    double snareGain = 0, snareHz = 3200, snareQ = 0.85, snareTau = 0.09;
    double bendCents = 0, bendTau = 0.03;
    bool brush = false;
    double m[MAXM], kk[MAXM], rr[MAXM], a[MAXM], b[MAXM], c1[MAXM], c2[MAXM], ph1[MAXM], ph2[MAXM], wo[MAXM], fq[MAXM];
    double kkBase[MAXM];
    int mm_[MAXM];
    double x[MAXM], v[MAXM], vf[MAXM];
    double Y11 = 0, Y12 = 0, Y22 = 0, Cc = 1e-6, Yc = 0, pc = 0, f0c = 0, f02 = 0, den = 1, yeff = 0, lastOut = 0;
    // Passive output resonators & snare/brush state (never inject energy back into the membrane).
    double shB0 = 0, shA1 = 0, shA2 = 0, shZ1 = 0, shZ2 = 0;
    double rmB0 = 0, rmA1 = 0, rmA2 = 0, rmZ1 = 0, rmZ2 = 0;
    double snB0 = 0, snA1 = 0, snA2 = 0, snZ1 = 0, snZ2 = 0, snEnv = 0, snDecay = 0;
    double bendState = 0, bendDecay = 0, bendBaseScale = 1, bendSeen = 0;
    double lastStrike = 0, strokeVel = 0.8;
    int bendStep = 0;
    uint32_t rng = 0x9E3779B9u;
    void applyProfile(const DrumHeadProfile& p) {
        f01 = p.f01; radius = p.radius; sigma = p.sigma; r0 = p.r0;
        volume = p.volume; leak = p.leak; b1 = p.b1; b3 = p.b3; rad0 = p.rad0;
        principal = p.principal; harmonic = p.harmonic; kettle = p.kettle;
        shellHz = p.shellHz; shellQ = p.shellQ; shellGain = p.shellGain;
        rimHz = p.rimHz; rimQ = p.rimQ; rimGain = p.rimGain;
        snareGain = p.snareGain; snareHz = p.snareHz; snareQ = p.snareQ; snareTau = p.snareTau;
        bendCents = p.bendCents; bendTau = p.bendTau; brush = p.brush;
    }
    void setupBiquadBP(double fc, double q, double& b0, double& a1, double& a2) const {
        if (fc <= 10 || fc >= 0.45 * sr) { b0 = a1 = a2 = 0; return; }
        const double w = 2 * PI * fc / sr, al = s88m::sin(w) / (2 * std::max(0.25, q)), c = s88m::cos(w), a0 = 1 + al;
        b0 = al / a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
    }
    void triggerStrike(double vel, uint32_t seed = 0) {
        strokeVel = std::clamp(vel, 0.02, 1.0);
        if (seed) rng = seed | 1u;
        snEnv = (snareGain > 0) ? (brush ? 0.65 + 0.55 * strokeVel : 0.45 + 0.75 * strokeVel) : 0;
        bendState = (bendCents > 0) ? bendCents * strokeVel * strokeVel : 0;
        bendSeen = 0;
        bendStep = 0;
        if (brush && snareGain > 0) {
            // Soft distributed brush attack impulse across the head
            lastStrike = 0.02 * strokeVel;
        }
    }
    void clearCouplings() {
        shZ1 = shZ2 = rmZ1 = rmZ2 = snZ1 = snZ2 = 0;
        snEnv = 0; bendState = 0; bendSeen = 0; bendStep = 0; lastStrike = 0;
        setupBiquadBP(shellHz, shellQ, shB0, shA1, shA2);
        setupBiquadBP(rimHz, rimQ, rmB0, rmA1, rmA2);
        setupBiquadBP(snareHz, snareQ, snB0, snA1, snA2);
        snDecay = snareTau > 1e-4 ? s88m::exp(-dt / snareTau) : 0;
        bendDecay = bendTau > 1e-4 ? s88m::exp(-dt / bendTau) : 0;
    }
    double nextNoise() {
        rng = rng * 1664525u + 1013904223u;
        return double(int32_t(rng)) / 2147483648.0;
    }
    const char* name() const override { return "drum"; }
    Domain domain() const override { return Domain::Mech; }
    void prepare(double s) override { sr = s; dt = 1 / s; for (int i = 0; i < MAXM; ++i) x[i] = v[i] = vf[i] = kkBase[i] = 0; pc = 0; clearCouplings(); }
    void tune(double hz, End) override {
        const double j01 = besselZero(0, 1), j11 = besselZero(1, 1);
        const double f11 = principal > 0.5 ? hz : hz * j11 / j01;
        f01 = principal > 0.5 ? hz * j01 / j11 : hz;
        static const double R[8] = { 0, 1, 1.5, 2, 2.5, 3, 3.5, 4 };
        n = 0;
        for (int mmo = 0; mmo <= 7 && n < MAXM; ++mmo)
            for (int k = 1; k <= 6 && n < MAXM; ++k) {
                const double j = besselZero(mmo, k);
                double f = f01 * j / j01;
                if (harmonic > 0 && mmo >= 1 && k == 1) f *= s88m::pow(f11 * R[mmo] / f, harmonic);
                if (f > 0.45 * sr || f > 12 * f01) continue;
                const double w = 2 * PI * f;
                const double jn1 = besselJ(mmo + 1, j);
                const double M = sigma * radius * radius * (mmo == 0 ? 2 * PI : PI) * 0.5 * jn1 * jn1;
                m[n] = M; fq[n] = f; mm_[n] = mmo;
                const double wc = 2 / dt * s88m::tan(w * dt / 2);
                kk[n] = kkBase[n] = M * wc * wc;
                rr[n] = 2 * M * (b1 + b3 * w * w + (mmo == 0 ? rad0 : 0));
                ph1[n] = besselJ(mmo, j * r0);
                ph2[n] = mmo == 0 ? 2 * PI * radius * radius * jn1 / j : 0; // the volume a unit of the mode moves
                wo[n] = besselJ(mmo, j * 0.45) * s88m::cos(mmo * 0.7) * w;
                ++n;
            }
        Cc = volume / (RHO * C_AIR * C_AIR);
        build();
        for (int i = 0; i < MAXM; ++i) x[i] = v[i] = vf[i] = 0;
        pc = 0;
        clearCouplings();
    }
    void build() {
        Y11 = Y12 = Y22 = 0;
        for (int i = 0; i < n; ++i) {
            const double D = 2 * m[i] + kk[i] * dt * dt / 2 + rr[i] * dt;
            a[i] = 2 * m[i] / D; b[i] = dt * kk[i] / D; c1[i] = dt * ph1[i] / D; c2[i] = dt * ph2[i] / D;
            Y11 += ph1[i] * c1[i]; Y12 += ph1[i] * c2[i]; Y22 += ph2[i] * c2[i];
        }
        Yc = 2 * Cc / dt + leak;
    }
    Drive drive() override {
        double f01_ = 0, f02_ = 0;
        for (int i = 0; i < n; ++i) { vf[i] = a[i] * v[i] - b[i] * x[i]; f01_ += ph1[i] * vf[i]; f02_ += ph2[i] * vf[i]; }
        if (!kettle) return { f01_, Y11 };
        f0c = -2 * Cc * pc / dt;
        f02 = f02_;
        den = Yc + Y22;
        return { f01_ - Y12 * (f02_ - f0c) / den, Y11 - Y12 * Y12 / den };
    }
    void commit(double F1) override {
        double F2 = 0, pm = 0;
        if (kettle) { pm = (f02 + Y12 * F1 - f0c) / den; F2 = -pm; }
        double s = 0, axi = 0, asym = 0;
        for (int i = 0; i < n; ++i) {
            const double vm = vf[i] + c1[i] * F1 + c2[i] * F2;
            x[i] += dt * vm;
            v[i] = 2 * vm - v[i];
            const double contrib = wo[i] * x[i];
            s += contrib;
            if (mm_[i] == 0) axi += contrib;
            else asym += contrib;
        }
        if (kettle) pc = 2 * pm - pc;
        double extra = 0;
        if (shellGain > 0 && shB0 > 0) {
            const double in = axi + 0.15 * pm * radius * radius;
            const double y = shB0 * in + shZ1;
            shZ1 = -shA1 * y + shZ2;
            shZ2 = -shB0 * in - shA2 * y;
            extra += shellGain * y;
        }
        if (rimGain > 0 && rmB0 > 0) {
            const double rimW = r0 * r0;
            const double in = asym * rimW + F1 * 0.004 * rimW;
            const double y = rmB0 * in + rmZ1;
            rmZ1 = -rmA1 * y + rmZ2;
            rmZ2 = -rmB0 * in - rmA2 * y;
            extra += rimGain * y;
        }
        if (snareGain > 0 && snB0 > 0 && snEnv > 1e-5) {
            const double headMod = brush ? (0.85 + 0.35 * std::min(2.0, std::fabs(s))) : (0.35 + 1.45 * std::min(2.5, std::fabs(s)));
            const double wireRim = 0.65 + 0.70 * r0;
            const double in = nextNoise() * snEnv * headMod * wireRim;
            const double y = snB0 * in + snZ1;
            snZ1 = -snA1 * y + snZ2;
            snZ2 = -snB0 * in - snA2 * y;
            extra += snareGain * y * (brush ? 0.42 : 0.32);
            snEnv *= snDecay;
        }
        lastOut = s + extra;
        lastStrike *= 0.5;
        if (bendCents > 0 && bendState > 0.25 && (++bendStep & 15) == 0) {
            const double scale = s88m::pow(2.0, (2.0 * bendState) / 1200.0);
            if (std::fabs(scale - bendSeen) > 1e-4) {
                for (int i = 0; i < n; ++i) kk[i] = kkBase[i] * scale;
                build();
                bendSeen = scale;
            }
        } else if (bendCents > 0 && bendSeen != 1.0 && bendState <= 0.25) {
            for (int i = 0; i < n; ++i) kk[i] = kkBase[i];
            build();
            bendSeen = 1.0;
        }
        if (bendState > 0) bendState *= bendDecay;
    }
    double out() const override { return lastOut * 2.0; }
    double energy() const override {
        double E = kettle ? 0.5 * Cc * pc * pc : 0;
        for (int i = 0; i < n; ++i) E += 0.5 * (m[i] * v[i] * v[i] + kk[i] * x[i] * x[i]);
        return E;
    }
    double Ynom() const override { return 1 / (2 * PI * f01 * (n ? m[0] : 1)); }
    void damp(bool on) override { for (int i = 0; i < n; ++i) rr[i] *= on ? 20 : 1.0 / 20; build(); }
    double portDisp() override { double s = 0; for (int i = 0; i < n; ++i) s += ph1[i] * x[i]; return s; }
    int params(Param* p) override {
        p[0] = { "radius", "m", 0.1, 0.5, &radius }; p[1] = { "density", "kg/m^2", 0.05, 1, &sigma };
        p[2] = { "strike", "of radius", 0, 0.95, &r0 }; p[3] = { "kettle", "m^3", 0.01, 0.5, &volume };
        p[4] = { "leak", "m^3/(Pa s)", 0, 1e-5, &leak }; p[5] = { "b1", "1/s", 0, 10, &b1 }; p[6] = { "radiation", "1/s", 0, 40, &rad0 };
        p[7] = { "principal", "", 0, 1, &principal }; p[8] = { "harmonic", "", 0, 1, &harmonic };
        return 9;
    }
};

// A plate, simply supported on its four edges: f_mn proportional to (m/a)^2 + (n/b)^2, shapes sin sin, modal mass
// rho h a b / 4; the lowest modes to 0.45 of the rate (at most 256), struck at (x0, y0), heard at (0.31, 0.43)
struct Plate : ModalBank {
    double ax = 1.0, by = 0.62, rhoh = 7.8 * 2, x0 = 0.37, y0 = 0.29, t60 = 6;
    struct Md { double f; int i, j; };
    std::vector<Md> md; // (the candidates, sized once in prepare: tune allocates nothing)
    const char* name() const override { return "plate"; }
    void prepare(double s) override { ModalBank::prepare(s); md.reserve(79 * 79); }
    void tune(double hz, End) override {
        md.clear();
        const double base = 1 / (ax * ax) + 1 / (by * by);
        for (int i = 1; i < 80; ++i) for (int j = 1; j < 80; ++j) {
            const double f = hz * (sq(i / ax) + sq(j / by)) / base;
            if (f < 0.45 * sr) md.push_back({ f, i, j });
        }
        std::sort(md.begin(), md.end(), [](const Md& p, const Md& q) { return p.f < q.f; });
        n = std::min(int(md.size()), MAXM);
        const double M = rhoh * ax * by / 4;
        for (int k = 0; k < n; ++k) {
            const double tt = t60 * s88m::pow(hz / md[size_t(k)].f, 0.5);
            setMode(k, md[size_t(k)].f, 6.91 / tt, M, s88m::sin(md[size_t(k)].i * PI * x0) * s88m::sin(md[size_t(k)].j * PI * y0),
                    s88m::sin(md[size_t(k)].i * PI * 0.31) * s88m::sin(md[size_t(k)].j * PI * 0.43) * 2 * PI * md[size_t(k)].f);
        }
        yn = 1 / (2 * PI * hz * M);
        outGain = 1 / (2 * PI * hz * 0.0004);
        dampK = 20;
        build();
        clear();
    }
    int params(Param* p) override {
        p[0] = { "width", "m", 0.1, 3, &ax }; p[1] = { "height", "m", 0.1, 3, &by }; p[2] = { "mass", "kg/m^2", 1, 100, &rhoh };
        p[3] = { "t60", "s", 0.2, 30, &t60 };
        return 4;
    }
};

// ---------------------------------------------------------------- exciters

// a one-sided contact (a spring of potential K c^(p+1) / (p+1) for c > 0) against a line, by the discrete gradient
// (energy exact, as the hammer's): the compression's step r solves r + bY F(r) = a, F(r) = (V(c + r) - V(c)) / r
struct Contact {
    double K = 1000, p = 1;
    double V(double c) const { return c > 0 ? K * s88m::pow(c, p + 1) / (p + 1) : 0; }
    double dV(double c) const { return c > 0 ? K * s88m::pow(c, p) : 0; }
    double solve(double c0, double a, double bY, double& r) const {
        if (c0 <= 0 && c0 + a <= 0) { r = a; return 0; }
        const double V0 = V(c0);
        auto Fv = [&](double rr) { return std::fabs(rr) > 1e-15 ? (V(c0 + rr) - V0) / rr : dV(c0 + 0.5 * rr); };
        auto g = [&](double rr) { return rr + bY * Fv(rr) - a; };
        double hi = std::max(a, 0.0) + 1e-12, lo = std::min(a, -c0) - 1e-9;
        int it = 0;
        while (g(lo) > 0 && it++ < 60) lo -= 2 * (std::fabs(lo) + 1e-9);
        while (g(hi) < 0 && it++ < 120) hi += 2 * (std::fabs(hi) + 1e-9);
        r = 0.5 * (lo + hi);
        for (int k = 0; k < 40; ++k) {
            const double gr = g(r);
            if (gr > 0) hi = r; else lo = r;
            if (std::fabs(gr) < 1e-16 + 1e-13 * std::fabs(a)) break;
            const double h = std::max(1e-13, 1e-6 * (std::fabs(r) + std::fabs(c0)));
            const double gp = (g(r + h) - g(r - h)) / (2 * h);
            double rn = gp > 0 ? r - gr / gp : 0.5 * (lo + hi);
            if (!(rn > lo && rn < hi)) rn = 0.5 * (lo + hi);
            r = rn;
        }
        return Fv(r);
    }
};

// A plectrum on its jack: moved through the string at a speed, a stiff spring against it while it bends; when its force
// passes what the quill holds it slips off (the spring's energy gone into the quill), and the string rings. On the key's
// release the jack falls: the plectrum comes back down past the string on its pivoting tongue, a softer, lighter touch
// in the other direction, before the damper lands.
struct Plectrum : Exciter {
    double sr = 48000, dt = 1.0 / 48000;
    double k = 900, Fmax = 0.6, vmin = 0.08, vmax = 0.5, gap = 5e-4, fallK = 0.08, fallF = 0.06;
    double xp = 0, xs = 0, vp = 0, F = 0, src = 0, Vs = 0, Fhold = 0, dir = 1;
    bool gone = true, released = true, pending = false;
    Contact ct;
    const char* name() const override { return "plectrum"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 0.24; }
    void prepare(double s) override { sr = s; dt = 1 / s; xp = xs = F = src = 0; gone = released = true; }
    void tune(double) override {}
    void start(double d, double kk, double fm, double v) {
        dir = d; ct.K = kk; ct.p = 1; Fhold = fm; vp = v; released = false; gone = false; pending = true; Vs = 0;
    }
    void on(double drive) override { start(1, k, Fmax * (0.4 + 0.8 * drive), vmin + (vmax - vmin) * drive); }
    void off() override { start(-1, k * fallK, Fmax * fallF, vmin); }
    double energy() const override { return Vs; }
    double sourceWork() const override { return src; }
    bool detached() const override { return gone; }
    void reattach(double disp) override { xp += disp - xs; xs = disp; }
    double solve(const Drive& d) override {
        if (pending) { xp = xs - dir * gap; pending = false; }
        const double c0 = dir * (xp - xs), a = dt * (vp - dir * d.f0);
        double r = 0, Fc = 0;
        if (!released) Fc = ct.solve(c0, a, dt * d.Y, r); else r = a;
        F = dir * Fc;
        xs += dt * (d.f0 + d.Y * F);
        xp += dt * dir * vp;
        src += Fc * vp * dt;
        Vs = released ? 0 : ct.V(c0 + r);
        if (!released && Fc > Fhold) { released = true; Vs = 0; }       // slipped off: its bend lost
        if (released && dir * (xp - xs) > 2 * gap) gone = true;          // past the string
        if (!released && dir * (xp - xs) > 0.02) { released = true; Vs = 0; gone = true; }
        return F;
    }
    int params(Param* p) override {
        p[0] = { "stiffness", "N/m", 100, 1e4, &k }; p[1] = { "hold", "N", 0.05, 5, &Fmax };
        p[2] = { "speed", "m/s", 0.02, 2, &vmax }; p[3] = { "fall", "of stiffness", 0, 1, &fallK };
        return 4;
    }
};

// A tangent (a clavichord's): a stiff brass blade pushed up into the string by the key and held there while the key
// is down. It strikes, and it stays: it is the end of the string's speaking part (WString2 in tangent mode). On release
// it falls away and the felt damps the string.
struct Tangent : Exciter {
    double sr = 48000, dt = 1.0 / 48000;
    double k = 1e6, depth = 1.2e-3, vmin = 0.15, vmax = 0.8, gap = 3e-4;
    double xt = 0, xs = 0, vt = 0, target = 0, F = 0, src = 0, Vs = 0, dir = 1, vel = 0;
    bool gone = true, pending = false, up = false;
    Contact ct;
    const char* name() const override { return "tangent"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Closed; }
    double Ydesign() const override { return 0.24; }
    void prepare(double s) override { sr = s; dt = 1 / s; xt = xs = F = src = Vs = 0; gone = true; ct.K = k; ct.p = 1.2; }
    void tune(double) override {}
    void on(double drive) override { vel = vmin + (vmax - vmin) * drive; gone = false; pending = true; up = true; ct.K = k; }
    void off() override { up = false; }
    double energy() const override { return Vs; }
    double sourceWork() const override { return src; }
    bool detached() const override { return gone; }
    void reattach(double disp) override { xt += disp - xs; xs = disp; }
    double solve(const Drive& d) override {
        if (pending) { xt = xs - gap; target = xs + depth; pending = false; }
        // the blade's speed: up to the key's depth and held there; down when the key is let go
        if (up) vt = xt < target ? std::min(vel, (target - xt) / dt) : 0;
        else vt = -vel;
        const double c0 = xt - xs, a = dt * (vt - d.f0);
        double r = 0;
        const double Fc = ct.solve(c0, a, dt * d.Y, r);
        F = Fc;
        xs += dt * (d.f0 + d.Y * F);
        xt += dt * vt;
        src += Fc * vt * dt;
        Vs = ct.V(c0 + r);
        if (!up && xt - xs < -2 * gap) { gone = true; Vs = 0; }
        return F;
    }
    int params(Param* p) override {
        p[0] = { "stiffness", "N/m^p", 1e3, 1e6, &k }; p[1] = { "depth", "m", 1e-4, 4e-3, &depth }; p[2] = { "speed", "m/s", 0.05, 2, &vmax };
        return 3;
    }
};

// A mallet: the hammer's felt with its own mass and stiffness (no register table).
// Optional hardTilt (> 0) stiffens contact nonlinearly on hard strokes so timpani upper partials brighten with velocity.
struct Mallet : Hammer {
    double baseK = 2e7, hardTilt = 0;
    Mallet() { M = 0.02; K = 2e7; p = 2.3; mu = 3e-4; vmax = 3; }
    const char* name() const override { return "mallet"; }
    void tune(double) override {}
    void on(double drive) override {
        const double d = std::clamp(drive, 0.0, 1.0);
        K = hardTilt > 0 ? baseK * (1.0 + hardTilt * d * d) : K;
        Hammer::on(d);
    }
    int params(Param* pp) override { // (its own numbers, no key's)
        pp[0] = { "mass", "kg", 1e-3, 0.03, &M }; pp[1] = { "K", "N/m^p", 1e7, 1e13, &K };
        pp[2] = { "p", "", 1.5, 4, &p }; pp[3] = { "mu", "s/m", 0, 1e-3, &mu }; pp[4] = { "speed", "m/s", 0.2, 7, &vmax };
        return 5;
    }
};

// The glottis as a one-way source: the flow by Rd (the four-parameter model's pulse, Glottis.h's pulseShape and
// pulseValue, integrated to the flow over a period), imposed on the port whatever the tract does: the effort is what
// the line makes of that flow. An active source: its work is booked equal to the port's.
struct GlottisSource : Exciter {
    double sr = 48000, dt = 1.0 / 48000, hz = 130, Rd = 1.2, Umax = 3e-4, phase = 0, src = 0, level = 0, u = 0, rdNow = -1;
    static constexpr int TN = 512;
    double tab[TN + 1];
    Env env;
    const char* name() const override { return "glottis"; }
    Domain domain() const override { return Domain::Acoustic; }
    End end() const override { return End::Closed; }
    double Ydesign() const override { return 2e-4 / (RHO * C_AIR); }
    void build() {
        const sing::PulseShape s = sing::pulseShape(Rd);
        double U = 0, mx = 1e-30;
        const int sub = 8;
        tab[0] = 0;
        for (int i = 0; i < TN; ++i) {
            for (int j = 0; j < sub; ++j) U += sing::pulseValue(s, (i + (j + 0.5) / sub) / TN) / (TN * sub);
            tab[i + 1] = U;
        }
        double lo = 0;
        for (int i = 0; i <= TN; ++i) lo = std::min(lo, tab[i]);
        for (int i = 0; i <= TN; ++i) { tab[i] -= lo; mx = std::max(mx, tab[i]); }
        for (int i = 0; i <= TN; ++i) tab[i] /= mx;
        rdNow = Rd;
    }
    void prepare(double s) override { sr = s; dt = 1 / s; phase = 0; src = 0; env.set(0.04, 0.06, sr); env.v = env.target = 0; env.shaped = true; build(); }
    void tune(double h) override { hz = h; }
    void on(double drive) override { level = Umax * (0.4 + 0.6 * drive); env.target = 1; }
    void off() override { env.target = 0; }
    double energy() const override { return 0; }
    double sourceWork() const override { return src; }
    double solve(const Drive& d) override {
        const double xx = phase * TN;
        const int i = std::min(TN - 1, int(xx));
        u = env.run() * level * (tab[i] + (tab[i + 1] - tab[i]) * (xx - i));
        phase += hz / sr;
        if (phase >= 1) { phase -= 1; if (Rd != rdNow) build(); }
        const double p = (u - d.f0) / d.Y;
        src += p * u * dt;
        return p;
    }
    int params(Param* p) override {
        p[0] = { "Rd", "", 0.3, 2.7, &Rd }; p[1] = { "flow", "m^3/s", 5e-5, 1e-3, &Umax };
        return 2;
    }
};

// the vocal folds as a reacting valve: the one-mass fold (Flanagan and Landgraf 1968) is Port.h's outward-striking
// valve (the lips' law) tuned at the note: a slit 14 mm long, the lungs' pressure 0.4 to 1.2 kPa
inline Valve makeFold() {
    Valve v = Valve::makeLips();
    v.w = 0.014; v.H0 = 1.5e-4; v.PM = 800; v.Q = 3; v.ratio = 1.0; v.Pmin = 0.5; v.Pmax = 1.5;
    v.Zd = RHO * C_AIR / 2.5e-4;
    return v;
}

// The vocal folds as two masses (Ishizaka and Flanagan 1972, in the simplified form of Steinecke and Herzel 1995): a
// lower mass driven by the pressure in the glottis's lower part, an upper one that lags it, coupled by a spring; the
// glottis's narrowest opening sets the flow (Bernoulli's, solved in closed form against the line as the valve's), and
// the masses collide when the folds meet. The lag between the two masses lets it oscillate with no load at all, as a
// real glottis does; the tract's and the trachea's lines change its pitch and its flow. The masses step explicitly
// from the last sample's pressure (a state: no loop). It is the valve's flow law with another opening, so it is as
// passive at the port: a resistance the folds' motion modulates.
struct Fold2 : Valve {
    double m1 = 0.125e-3, m2 = 0.025e-3, k1 = 80, k2 = 8, kc = 25, z1 = 0.1, z2 = 0.6, len = 0.014, d1 = 0.25e-2;
    double a01 = 0.05e-4, a02 = 0.04e-4, x1 = 0, v1 = 0, x2 = 0, v2 = 0, qk = 1, fref = 158, tension = 1; // (fref: what it plays at qk 1 into no load, measured)
    Fold2() { reed = false; sigma = 1; PM = 800; Pmin = 0.6; Pmax = 1.4; Zd = RHO * C_AIR / 2.5e-4; }
    const char* name() const override { return "folds"; }
    void prepare(double s) override { Valve::prepare(s); x1 = v1 = x2 = v2 = 0; }
    void tune(double hz) override { qk = hz / fref * tension; }
    double solve(const Drive& d) override {
        Pm = env.pressure() * level;
        const double a1 = a01 + 2 * len * x1, a2 = a02 + 2 * len * x2, amin = std::min(a1, a2);
        const double W = std::max(amin, 0.0) * std::sqrt(2 / RHO);
        double p;
        if (W <= 0) { u = 0; p = -d.f0 / d.Y; q = Pm - p; }
        else {
            const double Z = 1 / d.Y, A = Pm + Z * d.f0, aA = std::fabs(A), ZW = Z * W;
            const double s = 2 * aA / (ZW + std::sqrt(ZW * ZW + 4 * aA));
            q = A >= 0 ? s * s : -s * s;
            u = W * (A >= 0 ? s : -s);
            p = Pm - q;
        }
        src += Pm * u * dt;
        // the masses (the stiffnesses by qk^2, the masses by 1 / qk: the frequency by qk)
        const double M1 = m1 / qk, M2 = m2 / qk, K1 = k1 * qk, K2 = k2 * qk, KC = kc * qk;
        const double R1 = 2 * z1 * std::sqrt(M1 * K1), R2 = 2 * z2 * std::sqrt(M2 * K2);
        const double P1 = amin > 0 ? q * (1 - sq(amin / a1)) : q;
        const double c1 = a1 < 0 ? 3 * K1 * a1 / (2 * len) : 0, c2 = a2 < 0 ? 3 * K2 * a2 / (2 * len) : 0;
        const double f1 = len * d1 * P1 - K1 * x1 - R1 * v1 - c1 - KC * (x1 - x2);
        const double f2 = -K2 * x2 - R2 * v2 - c2 - KC * (x2 - x1);
        v1 += dt * f1 / M1; v2 += dt * f2 / M2;
        x1 += dt * v1; x2 += dt * v2;
        return p;
    }
    int params(Param* p) override {
        p[0] = { "tension", "", 0.5, 2, &tension }; p[1] = { "rest opening", "m^2", -2e-5, 2e-5, &a01 }; p[4] = { "upper opening", "m^2", -2e-5, 2e-5, &a02 };
        p[2] = { "lungs", "Pa", 200, 3000, &PM }; p[3] = { "upper damping", "", 0.05, 2, &z2 };
        return 5;
    }
};

// A valve between two resonators: upstream (the mouth and tract, the lungs and trachea) and downstream (the bore,
// the tract). Its flow u leaves the upstream port and enters the downstream one; the pressure across it is
// q = Pm + p_up - p_dn, and with both lines that is q = A - (Z_up + Z_dn) u, the one-port closed form with the two
// impedances in series. The valve's own state (its opening) sees q, as on one side.
struct TwoSided {
    Valve* v = nullptr;
    double pUp = 0, pDn = 0, u = 0;
    void solve(const Drive& up, const Drive& dn) {
        const double Za = 1 / up.Y, Zb = 1 / dn.Y;
        const Drive eq{ (Zb * dn.f0 - Za * up.f0) / (Za + Zb), 1 / (Za + Zb) };
        v->solve(eq);
        u = v->u;
        pDn = (u - dn.f0) / dn.Y;
        pUp = (-u - up.f0) / up.Y;
    }
};

// ---------------------------------------------------------------- radiators

// a flared bell: below its cutoff it reflects (the bore's end does that), above it lets the wave go: a second-order
// high-pass at the cutoff, and a little of what is under it
struct Bell : Radiator {
    double fc = 1200, Q = 0.7, under = 0.08, sr = 48000;
    double b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void prepare(double s) override {
        sr = s;
        const double w = 2 * PI * fc / sr, al = s88m::sin(w) / (2 * Q), c = s88m::cos(w), a0 = 1 + al;
        b0 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; b2 = (1 + c) / 2 / a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
        x1 = x2 = y1 = y2 = 0;
    }
    double run(double in) override {
        const double y = b0 * in + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = in; y2 = y1; y1 = y;
        return y + under * in;
    }
};

// A magnetic pickup under a string: it hears the string's displacement at its own place (the resonator's out() set to
// listen there: the comb of the place), through the pole's field, which is not linear in the distance (the flux falls
// as the string moves away: Horton and Moore 2009), differentiated (the coil's voltage is the flux's rate), through the
// coil's inductance and the cable's capacitance (a resonant low-pass)
struct Pickup : Radiator {
    double sr = 48000, d0 = 2.5e-3, wd = 2e-3, fres = 3800, Q = 2.2, gain = 1;
    double prev = 0, b0 = 0, a1 = 0, a2 = 0, y1 = 0, y2 = 0;
    void prepare(double s) override {
        sr = s;
        const double w = 2 * PI * fres / sr, r = s88m::exp(-w / (2 * Q));
        a1 = 2 * r * s88m::cos(w); a2 = r * r; b0 = 1 - a1 + a2;
        prev = flux(0); y1 = y2 = 0; // (the string at rest over it: no step of flux at the first sample)
    }
    double flux(double y) const { return sq(d0) / (sq(d0 - y) + sq(wd)) ; }
    double run(double y) override {
        const double f = flux(y), e = (f - prev) * sr;
        prev = f;
        const double o = b0 * e + a1 * y1 - a2 * y2;
        y2 = y1; y1 = o;
        return o * gain * 1e-3;
    }
};

// AIR: what a small vibrating surface sends into the room, its velocity (the part's displacement differenced, scaled to
// be as loud at 440 Hz): a bar or a plate heard, not its bend. A bowed bar's displacement falls 12 dB an octave up the
// keys; heard so, 6
struct Air : Radiator {
    double sr = 48000, prev = 0, k = 1;
    void prepare(double s) override { sr = s; prev = 0; k = s / (2 * PI * 440); }
    double run(double y) override { const double o = (y - prev) * k; prev = y; return o; }
};

// ---------------------------------------------------------------- the net: parts and the joins between them

struct Net {
    double sr = 48000, dt = 1.0 / 48000;
    std::vector<Part*> parts;
    struct Ex { Exciter* x; int part, port, junc; int kind; double S; bool was; };      // an exciter on a port or a junction
    struct Two { TwoSided t; int upP, upQ, dnP, dnQ; };                                  // a valve between two ports
    struct Tie { int pa, qa, pb, qb; double S; };                                        // f_b = S f_a, e_a = -S e_b
    // common effort (pipes on a chest) or common flow (strings tied at the hammer); a junction made for an exciter
    // (owner) is there only while the exciter is: a hammer gone, the strings are free of each other again
    // S: a transformer per port (a mechanical port on an acoustic chest: its force S p, its flow S v), empty for none
    struct Junc { std::vector<std::pair<int, int>> ports; bool common = true; int owner = -1; std::vector<double> S; };
    struct BridgeJ { std::vector<std::pair<int, int>> strings; int board; std::vector<double> Minv; };
    std::vector<Ex> ex;
    std::vector<Two> two;
    std::vector<Tie> ties;
    std::vector<Junc> juncs;
    std::vector<BridgeJ> bridges;
    std::vector<double> lastE; // per junction: its common effort or flow (for the record)
    double work = 0;
    std::vector<char> need, juncDone;
    // exciters sharing one port in series (Exciter::explicitEffort): the one that solves (or -1) and the explicit ones
    struct Shared { int part, port, solver; int expl[8]; int nExpl; };
    std::vector<Shared> shared;
    std::vector<char> inShared; // per exciter: played by its shared port, not alone

    void prepare(double s) { sr = s; dt = 1 / s; }
    static double xform(int kind, double S, double e, bool toX) {
        // the transformer: kind 1 acoustic exciter on a mechanical port, 2 the other way
        if (kind == 0) return e;
        if (kind == 1) return toX ? e / S : e * S; // (effort: resonator force F = S p)
        return toX ? e * S : e / S;
    }
    int addExciter(Exciter* x, int part, int port, double S = 0) {
        Ex e{ x, part, port, -1, 0, 1, false };
        Part* p = parts[size_t(part)];
        const Domain dr = p->domain(port);
        e.kind = x->domain() == dr ? 0 : x->domain() == Domain::Acoustic ? 1 : 2;
        e.S = S > 0 ? S : e.kind == 1 ? std::sqrt(x->Ydesign() / p->Ynom(port)) : e.kind == 2 ? std::sqrt(p->Ynom(port) / x->Ydesign()) : 1;
        ex.push_back(e);
        return int(ex.size()) - 1;
    }
    int addExciterOnJunction(Exciter* x, int junc, double S = 1, int kind = 0) {
        ex.push_back({ x, -1, 0, junc, kind, S, false });
        juncs[size_t(junc)].owner = int(ex.size()) - 1;
        return int(ex.size()) - 1;
    }
    // the ports' lines through a junction: common effort sums the flows (f0 = sum f0, Y = sum Y); common flow sums the
    // efforts (Y = 1 / sum 1/Y, f0 = Y sum f0/Y)
    Drive juncLine(const Junc& j) const {
        double a = 0, b = 0;
        for (size_t i = 0; i < j.ports.size(); ++i) {
            const auto& pq = j.ports[i];
            const Drive d = parts[size_t(pq.first)]->line(pq.second);
            const double s = i < j.S.size() ? j.S[i] : 1;
            if (j.common) { a += s * d.f0; b += s * s * d.Y; }
            else { a += d.f0 / d.Y; b += 1 / d.Y; }
        }
        return j.common ? Drive{ a, b } : Drive{ a / b, 1 / b };
    }
    void juncPut(const Junc& j, const Drive& L, double e) {
        if (j.common) {
            for (size_t i = 0; i < j.ports.size(); ++i) put(j.ports[i].first, j.ports[i].second, (i < j.S.size() ? j.S[i] : 1) * e);
        } else {
            const double v = L.f0 + L.Y * e;
            for (auto& pq : j.ports) { const Drive d = parts[size_t(pq.first)]->line(pq.second); put(pq.first, pq.second, (v - d.f0) / d.Y); }
        }
    }
    void put(int part, int port, double e) {
        Part* p = parts[size_t(part)];
        if (!p->coupled()) { const Drive d = p->line(port); work += e * (d.f0 + d.Y * e) * dt; }
        p->put(port, e);
    }
    void bridgeSetup(BridgeJ& b) {
        const int P = std::min(16, int(b.strings.size()));
        Part* bd = parts[size_t(b.board)];
        const double* Yb = bd->Ymat();
        double M[256], I[256]; // (P at most 16: no allocation, a note may set it up)
        for (int i = 0; i < P * P; ++i) M[i] = I[i] = 0;
        for (int i = 0; i < P; ++i) {
            for (int j = 0; j < P; ++j) M[size_t(i * P + j)] = Yb[i * bd->nports() + j];
            M[size_t(i * P + i)] += parts[size_t(b.strings[size_t(i)].first)]->Ynom(b.strings[size_t(i)].second);
            I[size_t(i * P + i)] = 1;
        }
        for (int c = 0; c < P; ++c) { // Gauss-Jordan (M is symmetric positive definite)
            const double piv = M[size_t(c * P + c)];
            for (int j = 0; j < P; ++j) { M[size_t(c * P + j)] /= piv; I[size_t(c * P + j)] /= piv; }
            for (int r = 0; r < P; ++r) if (r != c) {
                const double f = M[size_t(r * P + c)];
                for (int j = 0; j < P; ++j) { M[size_t(r * P + j)] -= f * M[size_t(c * P + j)]; I[size_t(r * P + j)] -= f * I[size_t(c * P + j)]; }
            }
        }
        for (int i = 0; i < P * P; ++i) b.Minv[size_t(i)] = I[i];
    }
    // the net's own memory, once, when it is built (off the audio thread): after this nothing in it allocates
    void build() {
        need.assign(parts.size(), 0); juncDone.assign(juncs.size(), 0); lastE.assign(juncs.size(), 0);
        for (auto& b : bridges) b.Minv.assign(size_t(b.strings.size() * b.strings.size()), 0.0);
        shared.clear(); inShared.assign(ex.size(), 0);
        for (size_t i = 0; i < ex.size(); ++i) {
            if (ex[i].part < 0 || inShared[i]) continue;
            Shared g{ ex[i].part, ex[i].port, -1, { -1, -1, -1, -1, -1, -1, -1, -1 }, 0 };
            int n = 0;
            for (size_t k = i; k < ex.size(); ++k) if (ex[k].part == ex[i].part && ex[k].port == ex[i].port) ++n;
            if (n < 2) continue;
            for (size_t k = i; k < ex.size(); ++k) if (ex[k].part == ex[i].part && ex[k].port == ex[i].port) {
                inShared[k] = 1;
                if (ex[k].x->explicitEffort() && g.nExpl < 8) g.expl[g.nExpl++] = int(k);
                else if (g.solver < 0) g.solver = int(k);
            }
            shared.push_back(g);
        }
        built = true;
    }
    bool built = false;
    // a note's set-up (the bridge's inverse follows the strings' tuning): allocates nothing once built
    void finish() { if (!built) build(); for (auto& b : bridges) bridgeSetup(b); std::fill(need.begin(), need.end(), 0); std::fill(lastE.begin(), lastE.end(), 0.0); }
    // effort in the resonator's domain from the exciter's, and the exciter's flow from the resonator's
    static double toRes(const Ex& e, double xe) { return e.kind == 1 ? xe * e.S : e.kind == 2 ? xe / e.S : xe; }
    static double flowToX(const Ex& e, double f) { return e.kind == 1 ? f * e.S : e.kind == 2 ? f / e.S : f; }
    static Drive lineToX(const Ex& e, const Drive& d) {
        Drive dx = d;
        if (e.kind == 1) { dx.f0 = d.f0 * e.S; dx.Y = d.Y * e.S * e.S; }
        else if (e.kind == 2) { dx.f0 = d.f0 / e.S; dx.Y = d.Y / (e.S * e.S); }
        return dx;
    }

    double step(double external = 0) {
        // External effort at a single driven port. Include the effort in
        // the line presented to the exciter before solving contact.
        const double drive = external / (1.0 + std::abs(external));
        std::fill(need.begin(), need.end(), 0);
        for (auto& e : ex) {
            if (e.x->detached() && !(drive != 0 && e.part >= 0)) continue;
            if (e.part >= 0) need[size_t(e.part)] = 1;
            else for (auto& pq : juncs[size_t(e.junc)].ports) need[size_t(pq.first)] = 1;
        }
        for (auto& t : two) { need[size_t(t.upP)] = need[size_t(t.dnP)] = 1; }
        for (auto& t : ties) { need[size_t(t.pa)] = need[size_t(t.pb)] = 1; }
        for (auto& j : juncs) if (j.owner < 0) for (auto& pq : j.ports) need[size_t(pq.first)] = 1;
        for (auto& b : bridges) { need[size_t(b.board)] = 1; for (auto& pq : b.strings) need[size_t(pq.first)] = 1; }
        for (size_t i = 0; i < parts.size(); ++i) parts[i]->begin(need[i] != 0);
        // the exciters
        if (!built) build();
        std::fill(juncDone.begin(), juncDone.end(), 0);
        for (size_t ei = 0; ei < ex.size(); ++ei) {
            Ex& e = ex[ei];
            if (inShared[ei]) continue;
            const double extra = drive != 0 && e.part >= 0 ?
                drive * (parts[size_t(e.part)]->domain(e.port) == Domain::Acoustic ? 12.0 : .05) : 0;
            if (e.x->detached()) {
                if (extra != 0) put(e.part,e.port,extra);
                e.was = true; continue;
            }
            if (e.part >= 0) {
                Part* p = parts[size_t(e.part)];
                if (e.was) { e.was = false; e.x->reattach(p->portDisp(e.port)); }
                Drive d = p->line(e.port);
                if (extra != 0) d.f0 += extra*d.Y;
                Drive dx = d;
                if (e.kind == 1) { dx.f0 = d.f0 * e.S; dx.Y = d.Y * e.S * e.S; }
                else if (e.kind == 2) { dx.f0 = d.f0 / e.S; dx.Y = d.Y / (e.S * e.S); }
                const double xe = e.x->solve(dx);
                put(e.part, e.port, toRes(e,xe) + extra);
            } else {
                Junc& j = juncs[size_t(e.junc)];
                const Drive L = juncLine(j);
                const double xe = e.x->solve(L);
                juncPut(j, L, xe);
                juncDone[size_t(e.junc)] = 1;
                lastE[size_t(e.junc)] = xe;
            }
        }
        // the shared ports: the explicit efforts first, the solver against the line they leave, then the flow told
        for (const Shared& g : shared) {
            Part* p = parts[size_t(g.part)];
            const Drive d = p->line(g.port);
            double eSum = 0;
            for (int k = 0; k < g.nExpl; ++k) { Ex& e = ex[size_t(g.expl[k])]; eSum += toRes(e, e.x->effortNow()); }
            double e = eSum;
            if (g.solver >= 0) {
                Ex& s = ex[size_t(g.solver)];
                if (!s.x->detached()) {
                    if (s.was) { s.was = false; s.x->reattach(p->portDisp(g.port)); }
                    e += toRes(s, s.x->solve(lineToX(s, Drive{ d.f0 + d.Y * eSum, d.Y })));
                } else s.was = true;
            }
            put(g.part, g.port, e);
            const double f = d.f0 + d.Y * e;
            for (int k = 0; k < g.nExpl; ++k) { Ex& x = ex[size_t(g.expl[k])]; x.x->flowNow(flowToX(x, f)); }
        }
        for (size_t k = 0; k < juncs.size(); ++k) if (!juncDone[k] && juncs[k].owner < 0) {
            const Drive L = juncLine(juncs[k]);
            // nothing on it: the junction's own balance (no flow in from outside, or no effort)
            juncPut(juncs[k], L, juncs[k].common ? -L.f0 / L.Y : 0);
        }
        for (auto& t : two) {
            Drive up = parts[size_t(t.upP)]->line(t.upQ), dn = parts[size_t(t.dnP)]->line(t.dnQ);
            if (drive != 0) dn.f0 += dn.Y * (12.0*drive);
            t.t.solve(up, dn);
            put(t.upP, t.upQ, t.t.pUp);
            put(t.dnP, t.dnQ, t.t.pDn + 12.0*drive);
        }
        for (auto& t : ties) {
            const Drive a = parts[size_t(t.pa)]->line(t.qa), b = parts[size_t(t.pb)]->line(t.qb);
            const double eb = (t.S * a.f0 - b.f0) / (b.Y + t.S * t.S * a.Y);
            put(t.pb, t.qb, eb);
            put(t.pa, t.qa, -t.S * eb);
        }
        for (auto& b : bridges) {
            const int P = int(b.strings.size());
            Part* bd = parts[size_t(b.board)];
            double rhs[16], F[16];
            for (int i = 0; i < P; ++i) rhs[i] = parts[size_t(b.strings[size_t(i)].first)]->line(b.strings[size_t(i)].second).f0 - bd->line(i).f0;
            for (int i = 0; i < P; ++i) { double s = 0; for (int j = 0; j < P; ++j) s += b.Minv[size_t(i * P + j)] * rhs[j]; F[i] = s; }
            // the board's work: F . (f0 + Y F)
            const double* Yb = bd->Ymat();
            for (int i = 0; i < P; ++i) {
                double v = bd->line(i).f0;
                for (int j = 0; j < P; ++j) v += Yb[i * bd->nports() + j] * F[j];
                work += F[i] * v * dt;
                bd->put(i, F[i]);
                put(b.strings[size_t(i)].first, b.strings[size_t(i)].second, -F[i]);
            }
        }
        for (auto* p : parts) p->end();
        double o = 0;
        for (auto* p : parts) o += p->out();
        return o;
    }
    double energy() const {
        double E = 0;
        for (auto* p : parts) E += p->energy();
        for (auto& e : ex) E += e.x->energy();
        for (auto& t : two) E += t.t.v->energy();
        return E;
    }
    double source() const {
        double s = 0;
        for (auto& e : ex) s += e.x->sourceWork();
        for (auto& t : two) s += t.t.v->sourceWork();
        return s;
    }
};

} // namespace port
} // namespace s88
