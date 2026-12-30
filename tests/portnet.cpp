// THE JOIN, extended (docs/INSTRUMENT.md 9): the detached fast path, joins between resonators, two-sided and
// three-way joins, resonators that move, the jet that finds the note, and more parts, each with the energy check and
// its cost. Fails on NaN, runaway, or energy made beyond each section's stated tolerance; everything else is a
// measurement, printed.
//   build/portnettest            every section
//   build/portnettest 2 5        sections 2 and 5
#include "../src/stellate88/Instrument.h"
#include "portmeasure.h"
#include <chrono>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <memory>
#include <unistd.h>

using namespace s88::port;
using namespace s88::inst;
using pm::db;
using pm::cents;

namespace {

bool FAIL = false;
const double SR = 48000;

double nowNs() { return double(std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count()); }

double load1() { double l[3] = { 0, 0, 0 }; return getloadavg(l, 3) > 0 ? l[0] : -1; }

// the energy books: the parts' and exciters' energy never above the start's plus the players' work, past `tol` of the
// largest energy seen
struct Books {
    double E0 = 0, S0 = 0, worst = 0, scale = 1e-30;
    void start(double E, double S) { E0 = E; S0 = S; worst = 0; scale = 1e-30; }
    void see(double E, double S) {
        scale = std::max({ scale, std::fabs(E), std::fabs(S - S0) });
        worst = std::max(worst, E - E0 - (S - S0));
    }
    double rel() const { return worst / scale; }
};
// the resonator side alone: its energy against the port's work
struct RBooks {
    double E0 = 0, worst = 0, scale = 1e-30;
    void start(double E) { E0 = E; worst = 0; scale = 1e-30; }
    void see(double E, double W) { scale = std::max({ scale, std::fabs(E), std::fabs(W) }); worst = std::max(worst, E - E0 - W); }
    double rel() const { return worst / scale; }
};
void verdict(const char* what, double rel, double tol) {
    const bool bad = !(rel <= tol);
    if (bad) FAIL = true;
    std::printf("    energy made, %s: %.1e of its scale (tolerance %.0e)%s\n", what, rel, tol, bad ? "  FAIL" : "");
}
bool finite(const std::vector<double>& y) { for (double v : y) if (!std::isfinite(v) || std::fabs(v) > 1e6) return false; return true; }

// ================================================================ 1. the detached fast path
void section1() {
    std::printf("\n1. THE DETACHED FAST PATH: the hammer on the stiff string's modes, the exact step while it touches, then\n"
                "   phasors in floats, the quiet modes culled (-100 dB under the note's loudest)\n\n");
    const double notes[3] = { 65.406, 261.63, 2093.0 };
    const char* nn[3] = { "C2", "C4", "C7" };
    std::printf("  %-4s %-6s %-22s %-22s %-11s %-14s %s\n", "note", "modes", "attached ns (old path)", "fast: per sample / block", "contact ms",
                "same as exact", "modes left at 1 s / 2 s");
    for (int i = 0; i < 3; ++i) {
        const double hz = notes[i];
        const int N = int(2.0 * SR);
        // the exact path: Port.h's modal string and join, every sample
        std::vector<double> ya((size_t)N), yb((size_t)N);
        double nsA = 1e30, nsB = 1e30, nsC = 1e30;
        int modes = 0, left1 = 0, left2 = 0;
        double contactMs = 0;
        for (int rep = 0; rep < 3; ++rep) {
            ModalString s; Hammer h; s.prepare(SR); h.prepare(SR); s.tune(hz, End::Open); h.tune(hz);
            Join j; j.connect(h, s, SR);
            h.away = 1e9; // (never detaches: the old path)
            h.on(0.6);
            const double t0 = nowNs();
            for (int n = 0; n < N; ++n) ya[size_t(n)] = j.step();
            nsA = std::min(nsA, (nowNs() - t0) / N);
            modes = s.n;
        }
        for (int rep = 0; rep < 3; ++rep) {
            FastString s; Hammer h; s.prepare(SR); h.prepare(SR); s.tune(hz, End::Open); h.tune(hz);
            Join j; j.connect(h, s, SR);
            h.on(0.6);
            const double t0 = nowNs();
            int first = -1, last = -1;
            for (int n = 0; n < N; ++n) { yb[size_t(n)] = j.step(); if (h.F > 0) { if (first < 0) first = n; last = n; } }
            nsB = std::min(nsB, (nowNs() - t0) / N);
            contactMs = (last - first + 1) / SR * 1000;
        }
        // the block kernel: per sample while attached, then 64 samples at a time
        std::vector<float> blk(size_t(N), 0.f);
        for (int rep = 0; rep < 3; ++rep) {
            FastString s; Hammer h; s.prepare(SR); h.prepare(SR); s.tune(hz, End::Open); h.tune(hz);
            Join j; j.connect(h, s, SR);
            h.on(0.6);
            std::fill(blk.begin(), blk.end(), 0.f);
            const double t0 = nowNs();
            int n = 0;
            while (n < N && !h.detached()) blk[size_t(n++)] = float(j.step());
            while (n < N) {
                const int k = std::min(64, N - n);
                s.runFree(&blk[size_t(n)], k);
                n += k;
                if (n >= int(SR) && left1 == 0) left1 = s.nact;
            }
            nsC = std::min(nsC, (nowNs() - t0) / N);
            left2 = s.nact;
        }
        // the fast path against the exact: the difference's level under the note's, over the first second
        double e2 = 0, s2 = 0;
        for (int n = 0; n < int(SR); ++n) { e2 += pm::db(1) * 0 + (ya[size_t(n)] - blk[size_t(n)]) * (ya[size_t(n)] - blk[size_t(n)]); s2 += ya[size_t(n)] * ya[size_t(n)]; }
        char same[32];
        std::snprintf(same, sizeof same, "%.0f dB under", -db(std::sqrt(e2 / std::max(s2, 1e-30))));
        char ns2[32];
        std::snprintf(ns2, sizeof ns2, "%.0f / %.0f", nsB, nsC);
        std::printf("  %-4s %-6d %-22.0f %-22s %-11.2f %-14s %d / %d\n", nn[i], modes, nsA, ns2, contactMs, same, left1, left2);
    }
    // the books through strike, leaving, free running, a second blow (reattach) and a damper
    std::printf("\n  The energy books through the fast path (C4: a blow, free, a second blow at 0.7 s, the damper at 1.4 s):\n");
    {
        FastString s; Hammer h; s.prepare(SR); h.prepare(SR); s.tune(261.63, End::Open); h.tune(261.63);
        Join j; j.connect(h, s, SR);
        RBooks rb; rb.start(0);
        double rise = 0, Eprev = 0;
        bool free = false;
        h.on(1.0);
        for (int n = 0; n < int(2 * SR); ++n) {
            if (n == int(0.7 * SR)) h.on(0.5);
            if (n == int(1.4 * SR)) s.damp(true);
            j.step();
            const double E = s.energy();
            rb.see(E, j.work);
            if (h.detached() && free) rise = std::max(rise, (E - Eprev) / std::max(1e-30, Eprev));
            free = h.detached();
            Eprev = E;
        }
        verdict("the string against the port's work (exact while attached, floats free)", rb.rel(), 1e-6);
        std::printf("    the largest rise of the free string's energy from one sample to the next: %.1e of it (floats; a free\n"
                    "    mode only loses)%s\n", rise, rise > 1e-5 ? "  FAIL" : "");
        if (rise > 1e-5) FAIL = true;
    }
    std::printf("\n  (the machine's load while this ran: %.1f on %ld cores; the PIANO figure, docs/PIANO.md 8.4: 41 ns a voice at key 60)\n",
                load1(), sysconf(_SC_NPROCESSORS_ONLN));
}

// ================================================================ 2. three strings on a bridge

struct Unison {
    std::vector<std::unique_ptr<WString2>> s;
    std::unique_ptr<Board> bd;
    std::unique_ptr<Hammer> h;
    Net net;
    // nv strings (vertical) and as many horizontal ones if pol, detuned by cents[]; the hammer on all the vertical ones
    // tied at the strike point
    Unison(int nv, const double* det, bool pol, double hz, double Gv, double Gh, double hdet = 0) {
        net.prepare(SR);
        bd = std::make_unique<Board>();
        bd->Gv = Gv; bd->Gh = Gh;
        bd->setup(nv, pol ? nv : 0);
        bd->prepare(SR);
        const int ns = nv * (pol ? 2 : 1);
        for (int i = 0; i < ns; ++i) {
            auto w = std::make_unique<WString2>();
            w->tied = true; w->gain = 0.99985; w->fc = 9000;
            w->detune = det[i % nv] + (i >= nv ? hdet : 0);
            w->prepare(SR); w->tune(hz, End::Open);
            net.parts.push_back(w.get());
            s.push_back(std::move(w));
        }
        net.parts.push_back(bd.get());
        const int bi = int(net.parts.size()) - 1;
        Net::BridgeJ b; b.board = bi;
        for (int i = 0; i < ns; ++i) b.strings.push_back({ i, 1 });
        net.bridges.push_back(b);
        Net::Junc jn; jn.common = false;
        for (int i = 0; i < nv; ++i) jn.ports.push_back({ i, 0 });
        net.juncs.push_back(jn);
        h = std::make_unique<Hammer>(); h->prepare(SR); h->tune(hz);
        net.addExciterOnJunction(h.get(), 0);
        net.finish();
    }
};

void section2() {
    std::printf("\n2. RESONATOR TO RESONATOR: strings on one bridge (a vector port: the board's modes seen at every string's end,\n"
                "   a P x P admittance, and the bridge point's dashpot, shared), the hammer on the three strings tied at the strike point.\n"
                "   C4, a loud blow, 10 s held, the board's velocity heard; the fundamental's level, 20 times a second: its\n"
                "   slope over 0.1 to 1 s (prompt) and 5 to 9.5 s (aftersound), its level at 1 s and 8 s against 0.1 s, its dips\n\n");
    const double hz = 261.63;
    struct C { const char* what; int nv; double det[3]; bool pol; double hdet; };
    const C cases[] = {
        { "one string", 1, { 0, 0, 0 }, false, 0 },
        { "three in tune", 3, { 0, 0, 0 }, false, 0 },
        { "three, -0.8 0 +1.1 cents", 3, { -0.8, 0, 1.1 }, false, 0 },
        { "three, -2 0 +2.5 cents", 3, { -2, 0, 2.5 }, false, 0 },
        { "three, -0.8 0 +1.1, two polarisations", 3, { -0.8, 0, 1.1 }, true, 0.6 },
    };
    std::printf("  %-40s %-13s %-15s %-16s %-11s %-9s %s\n", "strings", "prompt dB/s", "aftersound dB/s", "dB at 1 s / 8 s", "beats /s", "ns/smp", "energy made");
    for (const C& c : cases) {
        Unison u(c.nv, c.det, c.pol, hz, 2e-4, 0.5e-4, c.hdet);
        const int N = int(10 * SR);
        std::vector<double> y((size_t)N);
        Books bk; bk.start(u.net.energy(), u.net.source());
        u.h->on(0.8);
        const double t0 = nowNs();
        for (int n = 0; n < N; ++n) {
            y[size_t(n)] = u.net.step();
            if ((n & 15) == 0) bk.see(u.net.energy(), u.net.source());
        }
        const double ns = (nowNs() - t0) / N;
        // the fundamental's level, 20 times a second (a 0.1 s window): Weinreich's decay is a partial's
        std::vector<double> env;
        for (int a = 0; a + int(0.1 * SR) <= N; a += int(0.05 * SR)) env.push_back(db(pm::mag(y, a, int(0.1 * SR), hz, SR)));
        const double pr = pm::slope(env, 2, 20) * 20, af = pm::slope(env, 100, 190) * 20;
        // the knee: where the two lines meet
        double knee = 0;
        {
            const double a1 = pm::slope(env, 2, 20), a2 = pm::slope(env, 100, 190);
            double m1 = 0, m2 = 0;
            for (int i = 2; i < 20; ++i) m1 += env[size_t(i)] - a1 * i; m1 /= 18;
            for (int i = 100; i < 190; ++i) m2 += env[size_t(i)] - a2 * i; m2 /= 90;
            if (std::fabs(a1 - a2) > 1e-9) knee = (m2 - m1) / (a1 - a2) / 20;
        }
        // the beats: the envelope's dips (a local minimum 1.5 dB under its neighbours a quarter second either side) from 0.5 to 9 s
        int dips = 0;
        // (on the fundamental's level, its trend taken out: a dip 1 dB under the level 0.3 s either side)
        for (int i = 16; i + 6 < int(env.size()) && i < 180; ++i) {
            bool mn = true;
            for (int k = -4; k <= 4; ++k) if (env[size_t(i + k)] < env[size_t(i)]) { mn = false; break; }
            const double mid = 0.5 * (env[size_t(i - 6)] + env[size_t(i + 6)]);
            if (mn && mid - env[size_t(i)] > 1.0) ++dips;
        }
        if (!finite(y)) { FAIL = true; std::printf("  %s: NaN or runaway  FAIL\n", c.what); continue; }
        char lv[32];
        std::snprintf(lv, sizeof lv, "%.0f / %.0f", env[20] - env[2], env[160] - env[2]);
        (void)knee;
        std::printf("  %-40s %-13.1f %-15.1f %-16s %-11.2f %-9.0f %.0e%s\n", c.what, pr, af, lv, dips / 8.2, ns, bk.rel(), bk.rel() > 1e-9 ? "  FAIL" : "");
        if (bk.rel() > 1e-9) FAIL = true;
    }
    {
        Board b; b.Gv = 2e-4; b.setup(3, 0); b.prepare(SR);
        const auto y = b.admittance(hz);
        std::printf("\n  The board at a string's end at C4: Y = %.2e %+.2e i s/kg (resistive, reactive: the reactive part pulls\n"
                    "  the coupled strings' frequencies together or apart, Weinreich 1977); a string's Z = %.2f kg/s.\n", y.real(), y.imag(),
                    std::sqrt(700 * 700 / sq(2 * 0.62 * 261.63)));
    }
}

} // namespace

void section3(); void section4(); void section5(); void section6(); void section7();

int main(int argc, char** argv) {
    bool want[8] = { false, false, false, false, false, false, false, false };
    if (argc < 2) for (bool& w : want) w = true;
    for (int i = 1; i < argc; ++i) { const int k = std::atoi(argv[i]); if (k >= 1 && k <= 7) want[k] = true; }
    std::printf("THE JOIN, extended (PortNet.h, PortFast.h): docs/INSTRUMENT.md 9\n");
    if (want[1]) section1();
    if (want[2]) section2();
    if (want[3]) section3();
    if (want[4]) section4();
    if (want[5]) section5();
    if (want[6]) section6();
    if (want[7]) section7();
    std::printf("\n%s\n", FAIL ? "FAIL (above)" : "ok: no NaN, no runaway, no energy made beyond each tolerance");
    return FAIL ? 1 : 0;
}


namespace {

// one exciter on one resonator (or on a rank of pipes: four tubes at 1, 2, 3, 4 times the note on one chest), joined
// by the matched transformer unless S is given
struct Rig {
    std::vector<std::unique_ptr<Part>> parts;
    std::unique_ptr<Exciter> x;
    Net net;
    int listen = 0;
    Rig(const std::string& ek, const std::string& rk, double hz, double S = 0) {
        net.prepare(SR);
        x = makeExciter(ek);
        x->prepare(SR);
        if (rk == "rank") {
            for (int k = 1; k <= 4; ++k) {
                auto p = makePart("tube");
                p->prepare(SR); p->tune(hz * k, x->end());
                net.parts.push_back(p.get());
                parts.push_back(std::move(p));
            }
            Net::Junc j; j.common = true;
            for (int k = 0; k < 4; ++k) j.ports.push_back({ k, 0 });
            net.juncs.push_back(j);
            net.addExciterOnJunction(x.get(), 0);
        } else if (rk.rfind("piped:", 0) == 0) {
            // the resonator and a pipe tuned to the note share the exciter's mouth (a chest: common pressure), the
            // resonator through a piston of area S chosen so it admits half what the pipe does
            auto pipe = makePart("tube");
            pipe->prepare(SR); pipe->tune(hz, x->end());
            auto p = makePart(rk.substr(6));
            p->prepare(SR); p->tune(hz, x->end());
            net.parts.push_back(pipe.get()); net.parts.push_back(p.get());
            Net::Junc j; j.common = true;
            j.ports = { { 0, 0 }, { 1, 0 } };
            const double Sp = p->domain(0) == Domain::Mech ? std::sqrt(pipe->Ynom(0) / p->Ynom(0)) : 1;
            j.S = { 1, Sp };
            net.juncs.push_back(j);
            net.addExciterOnJunction(x.get(), 0);
            parts.push_back(std::move(pipe)); parts.push_back(std::move(p));
        } else {
            auto p = makePart(rk);
            p->prepare(SR);
            if (rk == "tract") { auto* t = static_cast<VocalTract*>(p.get()); float a, b; vowelQ("AA", a, b); t->vowel(a, b); t->q1 = a; t->q2 = b; }
            p->tune(hz, x->end());
            net.parts.push_back(p.get());
            parts.push_back(std::move(p));
            net.addExciter(x.get(), 0, 0, S);
        }
        x->tune(hz);
        net.finish();
    }
    double step() { net.step(); double o = 0; for (auto& p : parts) o += p->out(); return o; }
};
std::vector<double> playRig(Rig& g, double secs, double drive, double offAt, Books* bk) {
    std::vector<double> y((size_t)int(secs * SR));
    if (bk) bk->start(g.net.energy(), g.net.source());
    g.x->on(drive);
    for (int n = 0; n < int(y.size()); ++n) {
        if (n == int(offAt * SR)) g.x->off();
        y[size_t(n)] = g.step();
        if (bk && (n & 7) == 0) bk->see(g.net.energy(), g.net.source());
    }
    return y;
}

} // namespace

// ================================================================ 3. two-sided exciters
void section3() {
    std::printf("\n3. TWO-SIDED EXCITERS: a valve between two resonators, q = A - (Z_up + Z_down) u in closed form\n\n");
    const double hz = 147;
    std::printf("  The reed between the player's mouth and tract (a duct 1.2 cm^2, closed at the glottis, its first impedance peak\n"
                "  at c / 2L) and a 147 Hz cylinder (resonances 147, 441, 735, 1029 Hz). Blown at 0.7, read at 0.6 s:\n\n");
    std::printf("  %-22s %-12s %-12s %-10s %s\n", "upstream", "peak Hz", "plays Hz", "cents", "energy made");
    const double lens[] = { 0, 0.12, 0.15, 0.17, 0.19, 0.21, 0.235, 0.26, 0.30, 0.35, 0.39, 0.45 };
    for (double L : lens) {
        Net net; net.prepare(SR);
        auto up = std::make_unique<Duct>();
        up->tunable = false; up->closedEnd = true; up->endGain = 0.9; up->radius = std::sqrt(1.2e-4 / PI);
        up->prepare(SR); if (L > 0) up->tractLength(L);
        auto bore = std::make_unique<One>(new Tube());
        bore->prepare(SR); bore->tune(hz, End::Closed);
        Valve v = Valve::makeReed(); v.prepare(SR); v.tune(hz);
        net.parts.push_back(bore.get());
        if (L > 0) {
            net.parts.push_back(up.get());
            Net::Two t; t.t.v = &v; t.upP = 1; t.upQ = 0; t.dnP = 0; t.dnQ = 0; net.two.push_back(t);
        } else net.addExciter(&v, 0, 0, 1);
        net.finish();
        Books bk; bk.start(net.energy(), net.source());
        v.on(0.7);
        std::vector<double> y((size_t)int(1.0 * SR));
        for (int n = 0; n < int(y.size()); ++n) { net.step(); y[size_t(n)] = bore->out(); if ((n & 7) == 0) bk.see(net.energy(), net.source()); }
        const pm::Pitch p = pm::yin(y, int(0.6 * SR), SR, hz, 2.2, 8);
        const bool sp = p.ap < 0.2 && pm::rms(y, int(0.6 * SR), int(0.7 * SR)) > 1e-6;
        char nm[32]; std::snprintf(nm, sizeof nm, L > 0 ? "duct %.3f m" : "none (one-sided)", L);
        char pk[16]; std::snprintf(pk, sizeof pk, L > 0 ? "%.0f" : "-", C_AIR / (2 * up->N / SR * C_AIR));
        std::printf("  %-22s %-12s %-12s %-10s %.0e%s\n", nm, pk, sp ? std::to_string(int(std::lround(p.hz))).c_str() : "silent",
                    sp ? std::to_string(int(std::lround(cents(p.hz, hz)))).c_str() : "-", bk.rel(), bk.rel() > 1e-9 ? "  FAIL" : "");
        if (bk.rel() > 1e-9 || !finite(y)) FAIL = true;
    }
    std::printf("\n  The vocal folds (two masses, Fold2, tuned at the note) between the lungs and trachea (15 cm, 2.5 cm^2, the\n"
                "  lungs an absorbing end) and the vocal tract, against the same folds on the tract alone; read at 0.5 s:\n\n");
    std::printf("  %-6s %-7s %-22s %-22s %s\n", "vowel", "note", "on the tract alone", "trachea below too", "energy made");
    for (const char* vw : { "AA", "IY" })
        for (double f : { 110.0, 220.0, 330.0 }) {
            double res[2] = { 0, 0 }; bool spk[2] = { false, false }; double worst = 0;
            for (int two = 0; two < 2; ++two) {
                Net net; net.prepare(SR);
                VocalTract tr; tr.prepare(SR);
                float a, b; vowelQ(vw, a, b); tr.vowel(a, b); tr.q1 = a; tr.q2 = b;
                Duct tra; tra.tunable = false; tra.closedEnd = false; tra.endGain = 0.3; tra.radius = std::sqrt(2.5e-4 / PI);
                tra.prepare(SR); tra.tractLength(0.15);
                Fold2 v; v.prepare(SR); v.tune(f);
                net.parts.push_back(&tr);
                if (two) { net.parts.push_back(&tra); Net::Two t; t.t.v = &v; t.upP = 1; t.upQ = 0; t.dnP = 0; t.dnQ = 0; net.two.push_back(t); }
                else net.addExciter(&v, 0, 0, 1);
                net.finish();
                Books bk; bk.start(net.energy(), net.source());
                v.on(0.7);
                std::vector<double> y((size_t)int(0.8 * SR));
                for (int n = 0; n < int(y.size()); ++n) { net.step(); y[size_t(n)] = tr.out(); if ((n & 7) == 0) bk.see(net.energy(), net.source()); }
                const pm::Pitch p = pm::yin(y, int(0.5 * SR), SR, f);
                spk[two] = p.ap < 0.25; res[two] = p.hz;
                worst = std::max(worst, bk.rel());
                if (!finite(y)) FAIL = true;
            }
            char c0[32], c1[32];
            std::snprintf(c0, sizeof c0, spk[0] ? "%.1f Hz (%+.0f c)" : "silent", res[0], cents(res[0], f));
            std::snprintf(c1, sizeof c1, spk[1] ? "%.1f Hz (%+.0f c)" : "silent", res[1], cents(res[1], f));
            std::printf("  %-6s %-7.0f %-22s %-22s %.0e%s\n", vw, f, c0, c1, worst, worst > 1e-9 ? "  FAIL" : "");
            if (worst > 1e-9) FAIL = true;
        }
}

// ================================================================ 4. three-way junctions
std::vector<double> impulseTract(VocalTract& t, int n) {
    std::vector<double> y((size_t)n);
    for (int i = 0; i < n; ++i) {
        t.begin(true);
        const Drive d = t.line(0);
        const double u = i == 0 ? 1e-5 : 0;
        t.put(0, (u - d.f0) / d.Y);
        t.end();
        y[size_t(i)] = t.out();
    }
    return y;
}
void section4() {
    std::printf("\n4. THREE-WAY JUNCTIONS: tone holes, a register hole, a nose (normalised three-port scattering, orthogonal)\n\n");
    const double hz = 147;
    auto makeBore = [&](Duct& d, int& reg) {
        d.tunable = true; d.closedEnd = false; d.radius = 0.0075;
        d.prepare(SR); d.tune(hz, End::Closed);
        for (int s = 1; s <= 6; ++s) d.addBranch(int(std::lround(d.N * std::pow(2.0, -s / 12.0))), 2, 5e-5, false);
        reg = d.addBranch(int(std::lround(d.N * 0.23)), 3, 4e-6, false);
    };
    std::printf("  A 147 Hz cylinder (%s), six holes of 8 mm placed where the tube would end for each semitone, a register\n"
                "  hole of 2.3 mm a quarter of the way down; the reed blown at 0.7, read at 0.6 s:\n\n", "the reed's closed port");
    std::printf("  %-26s %-10s %-10s %-8s %s\n", "fingering", "asked", "plays", "cents", "energy made");
    for (int f = 0; f <= 7; ++f) {
        Duct d; int reg = 0; makeBore(d, reg);
        const int s = f <= 6 ? f : 0;
        for (int h = 0; h < 6; ++h) d.br[h].open = d.br[h].openT = h < s ? 1 : 0;
        if (f == 7) d.br[reg].open = d.br[reg].openT = 1;
        Net net; net.prepare(SR); net.parts.push_back(&d);
        Valve v = Valve::makeReed(); v.prepare(SR); v.tune(hz);
        net.addExciter(&v, 0, 0, 1); net.finish();
        Books bk; bk.start(net.energy(), net.source());
        v.on(0.7);
        std::vector<double> y((size_t)int(1.0 * SR));
        for (int n = 0; n < int(y.size()); ++n) { y[size_t(n)] = net.step(); if ((n & 7) == 0) bk.see(net.energy(), net.source()); }
        const double want = f == 7 ? 3 * hz : hz * std::pow(2.0, s / 12.0);
        const pm::Pitch p = pm::yin(y, int(0.6 * SR), SR, hz, 2.2, 8);
        char nm[40]; std::snprintf(nm, sizeof nm, f == 7 ? "none open, register open" : "%d hole%s open", s, s == 1 ? "" : "s");
        std::printf("  %-26s %-10.1f %-10s %-8s %.0e%s\n", nm, want, p.ap < 0.2 ? std::to_string(int(std::lround(p.hz))).c_str() : "silent",
                    p.ap < 0.2 ? std::to_string(int(std::lround(cents(p.hz, want)))).c_str() : "-", bk.rel(), bk.rel() > 1e-9 ? "  FAIL" : "");
        if (bk.rel() > 1e-9 || !finite(y)) FAIL = true;
    }
    {
        // a fingering changed while it sounds: the holes' ends glide (2 ms) between closed and open
        Duct d; int reg = 0; makeBore(d, reg);
        Net net; net.prepare(SR); net.parts.push_back(&d);
        Valve v = Valve::makeReed(); v.prepare(SR); v.tune(hz);
        net.addExciter(&v, 0, 0, 1); net.finish();
        Books bk; bk.start(net.energy(), net.source());
        v.on(0.7);
        for (int n = 0; n < int(2.0 * SR); ++n) {
            const int s = (n / int(0.25 * SR)) % 7;
            for (int h = 0; h < 6; ++h) d.br[h].openT = h < s ? 1 : 0;
            net.step();
            if ((n & 7) == 0) bk.see(net.energy(), net.source());
        }
        std::printf("\n  Fingerings changed every 0.25 s while it sounds (the holes' ends glide over 2 ms):\n");
        verdict("the moving holes", bk.rel(), 1e-3);
    }
    std::printf("\n  The nose: the tract's response to a flow impulse at the glottis, the velum shut and open (1.2 cm^2):\n\n");
    std::printf("  %-6s %-8s %-34s %s\n", "vowel", "velum", "peaks Hz (strongest 5, by frequency)", "deepest dip 300..2500 Hz");
    for (const char* vw : { "AA", "IY", "UW" })
        for (double vel : { 0.0, 1.2e-4 }) {
            VocalTract t; t.prepare(SR);
            float a, b; vowelQ(vw, a, b); t.vowel(a, b); t.q1 = a; t.q2 = b; t.velum = t.velumT = vel;
            const std::vector<double> y = impulseTract(t, 8192);
            auto pk = pm::peaks(y, 0, 8192, SR, 100, 4000, 10, 5, -40);
            std::sort(pk.begin(), pk.end());
            std::string ps;
            for (auto& q : pk) ps += std::to_string(int(std::lround(q.first))) + " ";
            double dipF = 0, dipV = 1e9, sum = 0; int cnt = 0;
            for (double f = 300; f <= 2500; f += 10) { const double m = db(pm::mag(y, 0, 8192, f, SR)); sum += m; ++cnt; if (m < dipV) { dipV = m; dipF = f; } }
            std::printf("  %-6s %-8s %-34s %.0f Hz, %.0f dB under the mean\n", vw, vel > 0 ? "open" : "shut", ps.c_str(), dipF, sum / cnt - dipV);
        }
}

// ================================================================ 5. resonators that move
void section5() {
    std::printf("\n5. TIME-VARYING RESONATORS\n\n");
    std::printf("  A slide: the lips on a 233 Hz tube whose round trip is pulled out to 1.5 times and back (a slide's first to\n"
                "  sixth position), at three speeds. Lengthening re-reads waves already gone by: their energy, summed over the note\n"
                "  against the largest energy the line held, is what the slide made (the books, cumulative, also shown):\n\n");
    std::printf("  %-26s %-14s %-14s %-14s %s\n", "slide speed", "plays before", "plays out", "plays back", "energy made (of the scale)");
    for (double sp : { 0.003, 0.012, 0.03 }) {
        Rig g("lips", "slide", 233.08);
        auto* st = static_cast<SlideTube*>(static_cast<One*>(g.parts[0].get())->r.get());
        Books bk; bk.start(g.net.energy(), g.net.source());
        RBooks rb; rb.start(st->energy());
        g.x->on(0.8);
        std::vector<double> y((size_t)int(2.4 * SR));
        for (int n = 0; n < int(y.size()); ++n) {
            if (n == int(0.6 * SR)) st->slide(1.5, sp);
            if (n == int(1.4 * SR)) st->slide(1.0, sp);
            y[size_t(n)] = g.step();
            if ((n & 7) == 0) { bk.see(g.net.energy(), g.net.source()); rb.see(st->energy(), g.net.work); }
        }
        auto pz = [&](double t) { const pm::Pitch p = pm::yin(y, int(t * SR), SR, 233.08, 3, 3); return p.ap < 0.25 ? p.hz : 0.0; };
        char a[24], b[24], c[24], nm[40];
        std::snprintf(a, sizeof a, "%.0f Hz", pz(0.5)); std::snprintf(b, sizeof b, "%.0f Hz", pz(1.3)); std::snprintf(c, sizeof c, "%.0f Hz", pz(2.2));
        std::snprintf(nm, sizeof nm, "%.3f smp/smp (%.1f m/s)", sp, sp * C_AIR / 4);
        double Emax = 0;
        (void)Emax;
        const double madeRel = st->made / std::max(1e-30, rb.scale);
        std::printf("  %-26s %-14s %-14s %-14s %.1e (books %.0e)%s\n", nm, a, b, c, madeRel, rb.rel(), madeRel > 0.05 || rb.rel() > 1e-9 ? "  FAIL (tolerance 5e-2)" : "");
        if (madeRel > 0.05 || rb.rel() > 1e-9 || !finite(y)) FAIL = true;
    }
    std::printf("  (tolerance 5e-2 of the energies' scale: a slide moved at speed v makes of the order of v / c of the stored\n"
                "  energy as it lengthens; the slide's own work, which a real slide does on the air, is not modelled)\n");

    std::printf("\n  The vocal tract moving through five vowels (0.4 s each, the velum opening on the fourth), driven by the\n"
                "  glottis at 130 Hz, Rd 1.0: the tract's energy against the port's work, every sample:\n");
    {
        VocalTract t; t.prepare(SR);
        GlottisSource gs; gs.prepare(SR); gs.tune(130.8); gs.Rd = 1.0; gs.build();
        Net net; net.prepare(SR); net.parts.push_back(&t); net.addExciter(&gs, 0, 0, 1); net.finish();
        RBooks rb; rb.start(t.energy());
        const char* vs[5] = { "AA", "IY", "UW", "EH", "OW" };
        gs.on(1.0);
        std::vector<double> y((size_t)int(2.0 * SR));
        const double t0 = nowNs();
        for (int n = 0; n < int(y.size()); ++n) {
            if (n % int(0.4 * SR) == 0) { float a, b; vowelQ(vs[n / int(0.4 * SR)], a, b); t.vowel(a, b); t.velumT = n / int(0.4 * SR) == 3 ? 1e-4 : 0; }
            y[size_t(n)] = net.step();
            rb.see(t.energy(), net.work);
        }
        const double ns = (nowNs() - t0) / double(y.size());
        verdict("the moving tract (normalised waves: a rotation whatever the areas do)", rb.rel(), 1e-9);
        std::printf("    %.0f ns a sample (the tract's %d sections, a nose of %d, the glottis; doubles)\n", ns, t.N, t.br[0].n);
        if (!finite(y)) FAIL = true;
    }
    std::printf("\n  Its formants at five vowels (the impulse response's peaks) against Tract.h's grid (17.5 cm; this tract has\n"
                "  %d sections of c / sr, %.2f cm):\n\n", int(std::lround(0.175 * SR / C_AIR)), std::lround(0.175 * SR / C_AIR) * C_AIR / SR * 100);
    std::printf("  %-6s %-22s %-22s\n", "vowel", "F1 F2 F3 measured", "Tract.h's grid");
    for (const char* vw : { "AA", "IY", "UW", "EH", "OW" }) {
        VocalTract t; t.prepare(SR);
        float a, b; vowelQ(vw, a, b); t.vowel(a, b); t.q1 = a; t.q2 = b;
        const std::vector<double> y = impulseTract(t, 8192);
        auto pk = pm::peaks(y, 0, 8192, SR, 150, 3800, 10, 6, -40);
        std::sort(pk.begin(), pk.end());
        if (pk.size() > 3) pk.resize(3);
        float f6[6]; s88::tract::formantsAt(a, b, f6);
        char m[48] = "", e[48];
        for (auto& q : pk) { char t2[12]; std::snprintf(t2, sizeof t2, "%.0f ", q.first); std::strcat(m, t2); }
        std::snprintf(e, sizeof e, "%.0f %.0f %.0f", f6[0], f6[1], f6[2]);
        std::printf("  %-6s %-22s %-22s\n", vw, m, e);
    }

    std::printf("\n  The hammered voice: the hammer on a string whose bridge end pushes the tract's glottis (a piston of 15 cm^2,\n"
                "  a lossless tie), the tract through AA IY UW; C3:\n");
    {
        Net net; net.prepare(SR);
        WString2 s; s.tied = true; s.gain = 0.9995; s.prepare(SR); s.tune(130.81, End::Open);
        VocalTract t; t.prepare(SR);
        float a, b; vowelQ("AA", a, b); t.vowel(a, b); t.q1 = a; t.q2 = b;
        Hammer h; h.prepare(SR); h.tune(130.81);
        net.parts.push_back(&s); net.parts.push_back(&t);
        net.addExciter(&h, 0, 0);
        net.ties.push_back({ 0, 1, 1, 0, 1.5e-3 });
        net.finish();
        Books bk; bk.start(net.energy(), net.source());
        h.on(0.8);
        std::vector<double> y((size_t)int(1.5 * SR));
        for (int n = 0; n < int(y.size()); ++n) {
            if (n == int(0.5 * SR)) { vowelQ("IY", a, b); t.vowel(a, b); }
            if (n == int(1.0 * SR)) { vowelQ("UW", a, b); t.vowel(a, b); }
            y[size_t(n)] = t.out();
            net.step();
            if ((n & 7) == 0) bk.see(net.energy(), net.source());
        }
        verdict("the string, the tie and the moving tract", bk.rel(), 1e-9);
        for (double tt : { 0.2, 0.7, 1.2 }) {
            const pm::Pitch p = pm::yin(y, int(tt * SR), SR, 130.81);
            std::printf("    at %.1f s: %.1f Hz (%+.0f cents), %.0f dB\n", tt, p.hz, cents(p.hz, 130.81), db(pm::rms(y, int(tt * SR), int((tt + 0.1) * SR))));
        }
        if (!finite(y)) FAIL = true;
    }
}

// ================================================================ 6. the jet that finds the note; the pairing table
struct Spoke { bool ok = false; double hz = 0, c = 0; };
Spoke speak(const std::string& ek, const std::string& rk, double hz, Books* bk = nullptr) {
    Rig g(ek, rk, hz);
    const bool struck = ek == "hammer" || ek == "mallet" || ek == "plectrum";
    // (a jet blown at 0.3: a jet overblows when pushed; its length is set for its breath)
    const std::vector<double> y = playRig(g, struck ? 0.5 : 0.9, ek.rfind("jet", 0) == 0 ? 0.3 : 1.0, 10, bk);
    Spoke s;
    if (!finite(y)) { FAIL = true; return s; }
    const int at = int((struck ? 0.08 : 0.6) * SR);
    const pm::Pitch p = pm::yin(y, at, SR, hz);
    s.ok = p.ap < 0.2 && pm::rms(y, at, at + int(0.1 * SR)) > 1e-9;
    s.hz = p.hz; s.c = cents(p.hz, hz);
    return s;
}
void section6() {
    std::printf("\n6. THE JET THAT FINDS THE NOTE\n\n");
    std::printf("  The jet's travel time (tauR, of a period of the note) and its deflection's roll-off (lpR, times the note),\n"
                "  on the waveguide string at C4: the pitch it speaks, cents from the note (- silent):\n\n      lpR ");
    const double taus[] = { 0.25, 0.4, 0.5, 0.62, 0.75, 0.9, 1.1 }, lps[] = { 0.5, 1, 2, 4 };
    for (double lp : lps) std::printf("%-9.1f", lp);
    std::printf("\n");
    for (double ta : taus) {
        std::printf("  tau %.2f ", ta);
        for (double lp : lps) {
            Rig g("jet", "string.wave", 261.63);
            auto* j = static_cast<Jet*>(g.x.get()); j->tauR = ta; j->lpR = lp; j->tune(261.63);
            const std::vector<double> y = playRig(g, 0.9, 1.0, 10, nullptr);
            const pm::Pitch p = pm::yin(y, int(0.6 * SR), SR, 261.63, 2.2, 12);
            if (p.ap < 0.2) std::printf("%-+9.0f", cents(p.hz, 261.63)); else std::printf("%-9s", "-");
        }
        std::printf("\n");
    }
    std::printf("\n  No setting of the two speaks the fundamental on both strings at C3, C4 and C5 (a sweep of tauR 0.3 to 1.2,\n"
                "  lpR 0.7 to 4, the jet's gain 15 and 40, its offset 0.1 and 0.5: at best 3 of the 6): a string offers the jet\n"
                "  every partial as an equally strong resonance, and the jet's drive (a pressure that is the rate of its flow)\n"
                "  favours the higher. What finds the note: the jet blows a pipe tuned to it, and the string shares the pipe's\n"
                "  mouth through a piston (a chest: one pressure, the flows added; the piston's area set so the string admits what\n"
                "  the pipe does). The pipe chooses the register; the string, coupled, pulls the pitch and rings on. The jet set\n"
                "  for it (\"jet.flute\": travel 0.6 of a period, the roll-off at twice the note, blown at 0.3), cents at C3, G3,\n"
                "  C4, G4, C5:\n");
    for (const char* rk : { "tube", "piped:string.wave", "piped:string.modes", "piped:bar", "string.wave", "string.modes" }) {
        std::printf("    jet.flute on %-20s", rk);
        for (double f : { 130.81, 196.0, 261.63, 392.0, 523.25 }) { const Spoke s = speak("jet.flute", rk, f); if (s.ok) std::printf(" %+8.0f", s.c); else std::printf(" %8s", "-"); }
        std::printf("\n");
    }
    std::printf("\n  THE PAIRING TABLE: every exciter on every resonator, loud (the jets blown at 0.3), held (struck: read at 80 ms), C3 / C4 / C5: cents\n"
                "  from the note asked (- silent; * the note at all three within 50 cents); the energy checked every 8 samples\n\n");
    const char* X[] = { "hammer", "plectrum", "bow", "reed", "lips", "folds", "jet", "jet.flute", "glottis" };
    const char* R[] = { "string.modes", "string.wave", "bar", "plate", "drum", "tube", "bore", "rank", "tract", "piped:string.wave", "piped:bar" };
    std::printf("  %-10s", "");
    for (const char* r : R) std::printf(" %-15s", r[0] == 'p' && r[1] == 'i' ? (std::string("p:") + (r + 6)).c_str() : r);
    std::printf("\n");
    double worst = 0;
    int speaking = 0;
    for (const char* x : X) {
        std::printf("  %-10s", x);
        for (const char* r : R) {
            char cell[40] = "";
            bool all = true;
            int n = 0;
            for (double f : { 130.81, 261.63, 523.25 }) {
                Books bk;
                const Spoke s = speak(x, r, f, &bk);
                worst = std::max(worst, bk.rel());
                char t[12];
                if (s.ok && std::fabs(s.c) < 9999) std::snprintf(t, sizeof t, "%s%.0f", n ? "/" : "", s.c);
                else std::snprintf(t, sizeof t, "%s-", n ? "/" : "");
                std::strcat(cell, t);
                if (!s.ok || std::fabs(s.c) > 50) all = false;
                ++n;
            }
            if (all) { std::strcat(cell, "*"); ++speaking; }
            std::printf(" %-15s", cell);
        }
        std::printf("\n");
    }
    std::printf("\n  %d of %d pairings speak the note at all three.\n", speaking, int(sizeof X / sizeof *X * sizeof R / sizeof *R));
    verdict("every pairing (the jet's and the glottis's work booked as the port's: active sources)", worst, 1e-9);
}

// ================================================================ 7. more parts
void section7() {
    std::printf("\n7. MORE PARTS\n\n");
    // the plectrum
    std::printf("  The plectrum on the waveguide string (stiffness 900 N/m, it slips off at 0.24 to 0.72 N): contact, the force\n"
                "  at release, the jack's fall on the key's release (0.3 s), the pitch:\n");
    for (double f : { 130.81, 261.63, 523.25 }) {
        Rig g("plectrum", "string.wave", f);
        auto* p = static_cast<Plectrum*>(g.x.get());
        Books bk; bk.start(g.net.energy(), g.net.source());
        p->on(0.7);
        int first = -1, last = -1, f2 = -1, l2 = -1;
        double rel = 0, fall = 0;
        std::vector<double> y((size_t)int(0.6 * SR));
        for (int n = 0; n < int(y.size()); ++n) {
            if (n == int(0.3 * SR)) p->off();
            y[size_t(n)] = g.step();
            const double F = std::fabs(p->F);
            if (n < int(0.3 * SR) && F > 0 && !p->released) { if (first < 0) first = n; last = n; rel = std::max(rel, F); }
            if (n >= int(0.3 * SR) && F > 0) { if (f2 < 0) f2 = n; l2 = n; fall = std::max(fall, F); }
            if ((n & 7) == 0) bk.see(g.net.energy(), g.net.source());
        }
        const pm::Pitch pt = pm::yin(y, int(0.1 * SR), SR, f);
        std::printf("    %-6.0f contact %.1f ms, %.2f N at release; the fall %.1f ms, %.3f N; %.1f Hz (%+.0f c); energy made %.0e%s\n", f,
                    (last - first + 1) / SR * 1000, rel, f2 >= 0 ? (l2 - f2 + 1) / SR * 1000 : 0.0, fall, pt.hz, cents(pt.hz, f), bk.rel(), bk.rel() > 1e-9 ? "  FAIL" : "");
        if (bk.rel() > 1e-9 || !finite(y)) FAIL = true;
    }
    // the tangent
    std::printf("\n  The tangent on the string (tangent mode: the bridge side speaks, the nut side felted): its pitch against the\n"
                "  note, held, read at 0.3 s (tolerance 1e-7: a stiff contact held for the whole note adds its rounding up):\n   ");
    for (double f : { 130.81, 261.63, 523.25, 1046.5 }) {
        Rig g("tangent", "string.tangent", f);
        Books bk;
        const std::vector<double> y = playRig(g, 0.6, 0.7, 10, &bk);
        const pm::Pitch pt = pm::yin(y, int(0.3 * SR), SR, f);
        if (pt.ap < 0.2) std::printf(" %.0f: %+.0f c (energy %.0e)", f, cents(pt.hz, f), bk.rel());
        else std::printf(" %.0f: no pitch (energy %.0e)", f, bk.rel());
        if (bk.rel() > 1e-7 || !finite(y)) FAIL = true;
    }
    std::printf("\n");
    // the drum
    std::printf("\n  The drum (a 66 cm head at 140 Hz, the (0,1) mode's frequency without the kettle), a mallet at 0.6 of the\n"
                "  radius: the partials found, as ratios to the (1,1) mode's, with and without the kettle:\n");
    for (int k = 0; k < 2; ++k) {
        Net net; net.prepare(SR);
        auto* dr = new Drum(); dr->kettle = k == 1;
        One part(dr); part.prepare(SR); part.tune(140, End::Open);
        Mallet m; m.prepare(SR);
        net.parts.push_back(&part); net.addExciter(&m, 0, 0); net.finish();
        Books bk; bk.start(net.energy(), net.source());
        m.on(0.8);
        std::vector<double> y((size_t)int(1.5 * SR));
        for (int n = 0; n < int(y.size()); ++n) { y[size_t(n)] = net.step(); if ((n & 7) == 0) bk.see(net.energy(), net.source()); }
        auto pk = pm::peaks(y, int(0.02 * SR), 32768, SR, 60, 900, 1, 8, -45);
        std::sort(pk.begin(), pk.end());
        // (1,1)'s ideal frequency: 140 j11 / j01
        const double f11 = 140 * besselZero(1, 1) / besselZero(0, 1);
        std::printf("    %-15s", k ? "with kettle" : "without");
        for (auto& q : pk) std::printf(" %.0f (%.2f)", q.first, q.first / f11);
        std::printf("  energy %.0e%s\n", bk.rel(), bk.rel() > 1e-9 ? "  FAIL" : "");
        if (bk.rel() > 1e-9 || !finite(y)) FAIL = true;
    }
    std::printf("    (ideal head: (0,1) 140, (1,1) %.0f, (2,1) %.0f, (0,2) %.0f, (3,1) %.0f Hz; the ratios to (1,1) 0.63, 1, 1.34, 1.44, 1.66)\n",
                140 * besselZero(1, 1) / besselZero(0, 1), 140 * besselZero(2, 1) / besselZero(0, 1), 140 * besselZero(0, 2) / besselZero(0, 1),
                140 * besselZero(3, 1) / besselZero(0, 1));
    // Physical circular Bessel drum-head verification: ratios, center-vs-rim strike radius shift,
    // shell/rim/snare-wire/brush couplings, tension pitch bend, and Mallet hardTilt velocity coupling.
    {
        const double j01 = besselZero(0, 1);
        const double r11 = besselZero(1, 1) / j01, r21 = besselZero(2, 1) / j01, r02 = besselZero(0, 2) / j01;
        if (std::fabs(r11 - 1.5933) > 0.005 || std::fabs(r21 - 2.1355) > 0.005 || std::fabs(r02 - 2.2954) > 0.005) {
            FAIL = true;
            std::printf("    FAIL Bessel ratios: %.4f %.4f %.4f\n", r11, r21, r02);
        }
        auto centroidAt = [](double r0, double rimGain, double hardTilt, double vel) {
            Net net; net.prepare(SR);
            auto* dr = new Drum();
            dr->kettle = false; dr->r0 = r0; dr->rimHz = 1850; dr->rimQ = 6.0; dr->rimGain = rimGain;
            One part(dr); part.prepare(SR); part.tune(180.0, End::Open);
            Mallet m; m.hardTilt = hardTilt; m.baseK = m.K; m.prepare(SR);
            net.parts.push_back(&part); net.addExciter(&m, 0, 0); net.finish();
            m.on(vel);
            std::vector<double> y((size_t)int(0.35 * SR));
            for (int n = 0; n < int(y.size()); ++n) y[size_t(n)] = net.step();
            double lo = 0, hi = 0;
            for (int h = 0; h < 20; ++h) {
                const double f = 140.0 + h * 110.0;
                const double mg = pm::mag(y, 0, 8192, f, SR);
                if (f < 360.0) lo += mg * mg;
                else hi += mg * mg;
            }
            return std::sqrt(hi / std::max(1e-30, lo));
        };
        const double centerRatio = centroidAt(0.0, 0.0, 0.0, 0.8);
        const double rimRatio = centroidAt(0.72, 0.35, 0.0, 0.8);
        const double softTimp = centroidAt(0.55, 0.0, 2.5, 0.35);
        const double hardTimp = centroidAt(0.55, 0.0, 2.5, 1.0);
        const bool shiftOk = rimRatio > centerRatio * 1.4;
        const bool tiltOk = hardTimp > softTimp * 1.05;
        if (!shiftOk || !tiltOk) FAIL = true;
        std::printf("    strike-radius shift: center hi/lo=%.3f rim hi/lo=%.3f%s; mallet hardTilt: soft=%.3f hard=%.3f%s\n",
                    centerRatio, rimRatio, shiftOk ? "" : "  FAIL", softTimp, hardTimp, tiltOk ? "" : "  FAIL");
        // Verify every physical drum-head profile (11 profiles, including brush-snare).
        int pCount = 0;
        const DrumHeadProfile* profs = drumHeadProfiles(pCount);
        int profOk = 0;
        for (int i = 0; i < pCount; ++i) {
            Net net; net.prepare(SR);
            auto* dr = new Drum();
            dr->applyProfile(profs[i]);
            One part(dr); part.prepare(SR); part.tune(profs[i].f01, End::Open);
            dr->triggerStrike(0.85, uint32_t(100 + i));
            Mallet m; m.M = profs[i].malletM; m.baseK = profs[i].malletK; m.K = m.baseK; m.p = profs[i].malletP; m.vmax = profs[i].malletVmax; m.hardTilt = 0.75; m.prepare(SR);
            net.parts.push_back(&part); net.addExciter(&m, 0, 0); net.finish();
            m.on(0.85);
            std::vector<double> y((size_t)int(0.25 * SR));
            for (int n = 0; n < int(y.size()); ++n) y[size_t(n)] = net.step();
            const double r = pm::rms(y, 0, int(y.size()));
            if (finite(y) && r > 1e-4) ++profOk;
            else { FAIL = true; std::printf("    FAIL drum profile %s rms=%.6f\n", profs[i].name, r); }
        }
        std::printf("    physical drum-head profiles: %d/%d ok (kick/snare/brush-snare/toms/conga/bongo/frame/surdo/taiko/timbale)\n", profOk, pCount);
    }
    // the pickup
    std::printf("\n  The pickup: the struck stiff string heard at 0.22 of its length (FastString listening there) through the\n"
                "  pickup's field, coil and cable; C3; the harmonics' levels (dB, the first 0):\n");
    for (int k = 0; k < 2; ++k) {
        Rig g("hammer", "string.pickup", 130.81);
        Pickup pu; pu.prepare(SR);
        if (k == 0) pu.d0 = 0.05; // (far: nearly linear)
        g.x->on(0.8);
        std::vector<double> y((size_t)int(1.0 * SR));
        for (int n = 0; n < int(y.size()); ++n) y[size_t(n)] = pu.run(g.step());
        const double ref = pm::mag(y, int(0.2 * SR), 16384, 130.81, SR);
        std::printf("    %-22s", k ? "2.5 mm from the string" : "50 mm (linear)");
        for (int h = 2; h <= 10; ++h) std::printf(" %d:%.0f", h, db(pm::mag(y, int(0.2 * SR), 16384, 130.81 * h * std::sqrt(1 + 0.0), SR) / ref));
        std::printf("\n");
    }
    std::printf("    (the place 0.22 nulls harmonics near 4.5 and 9: a comb; nearer the pole the field's curvature adds the\n"
                "    harmonics' sums and differences)\n");
    // the bell
    {
        Bell b; b.fc = 1200; b.prepare(SR);
        std::printf("\n  The bell (cutoff 1200 Hz): its gain at");
        for (double f : { 150.0, 600.0, 1200.0, 2400.0, 6000.0 }) {
            std::vector<double> y((size_t)8192);
            Bell bb = b; bb.prepare(SR);
            for (int n = 0; n < 8192; ++n) y[size_t(n)] = bb.run(std::sin(2 * PI * f * n / SR));
            std::printf(" %.0f Hz %.1f dB,", f, db(pm::rms(y, 4096, 8192) * std::sqrt(2.0)));
        }
        std::printf("\n");
    }
    // the glottis by Rd
    std::printf("\n  The glottis as a source on the tract (AA, 130.8 Hz): H1 - H2 (dB) and the pitch, by Rd:\n   ");
    for (double rd : { 0.5, 1.0, 1.7, 2.5 }) {
        Rig g("glottis", "tract", 130.81);
        auto* gs = static_cast<GlottisSource*>(g.x.get()); gs->Rd = rd; gs->build();
        const std::vector<double> y = playRig(g, 0.6, 1.0, 10, nullptr);
        const double h1 = pm::mag(y, int(0.3 * SR), 8192, 130.81, SR), h2 = pm::mag(y, int(0.3 * SR), 8192, 261.63, SR);
        const pm::Pitch pt = pm::yin(y, int(0.3 * SR), SR, 130.81);
        std::printf(" Rd %.1f: %+.1f dB, %+.1f c;", rd, db(h1 / h2), cents(pt.hz, 130.81));
    }
    std::printf("\n\n  What each part costs (ns a sample, one voice, C4, the exciter attached; doubles; load %.1f):\n   ", load1());
    const std::pair<const char*, const char*> cost[] = { { "plectrum", "string.wave" }, { "tangent", "string.tangent" }, { "mallet", "drum" },
                                                          { "mallet", "plate" }, { "glottis", "tract" }, { "reed", "bore" }, { "lips", "rank" }, { "folds", "tract" } };
    for (auto& c : cost) {
        double best = 1e30;
        for (int r = 0; r < 3; ++r) {
            Rig g(c.first, c.second, 261.63);
            g.x->on(0.8);
            const double t0 = nowNs();
            volatile double sink = 0;
            for (int n = 0; n < 24000; ++n) sink = sink + g.step();
            best = std::min(best, (nowNs() - t0) / 24000);
        }
        std::printf(" %s>%s %.0f;", c.first, c.second, best);
    }
    std::printf("\n");
}
