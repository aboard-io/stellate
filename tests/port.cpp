// THE JOIN, proved (docs/INSTRUMENT.md 7): every exciter of src/stellate88/Port.h on every resonator, soft and loud,
// low, middle and high, held and repeated, at 44.1, 48 and 96 kHz. For each pairing: no NaN, no runaway, no energy
// made (the resonator's stored energy never above the work that crossed the port, the exciter's never above what the
// player put in), whether it speaks and how far its pitch is from the note asked, clicks at the start and the stop,
// the same result at the three rates, and what it costs a sample. It fails only on NaN, runaway or energy made: a
// pairing that does not speak is a finding. Then the felt's contact on the stiff string against docs/PIANO.md, and the
// reed's threshold and brightening on the air column.
//   build/porttest          the table
//   build/porttest -v       every case
#include "../src/stellate88/Port.h"
#include <chrono>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>

using namespace s88::port;

namespace {

const char* EXC[] = { "hammer", "reed", "lips", "bow", "jet" };
const char* RES[] = { "mstring", "wstring", "bar", "tube" };
constexpr int NX = 5, NR = 4;

std::unique_ptr<Exciter> makeX(int i) {
    switch (i) {
    case 0: return std::make_unique<Hammer>();
    case 1: return std::make_unique<Valve>(Valve::makeReed());
    case 2: return std::make_unique<Valve>(Valve::makeLips());
    case 3: return std::make_unique<Bow>();
    default: return std::make_unique<Jet>();
    }
}
std::unique_ptr<Resonator> makeR(int i) {
    switch (i) {
    case 0: return std::make_unique<ModalString>();
    case 1: return std::make_unique<WaveString>();
    case 2: return std::make_unique<ModalBar>();
    default: return std::make_unique<Tube>();
    }
}

// an instrument as a script would say it: an exciter, a resonator, the join between, a body
struct Rig {
    std::unique_ptr<Exciter> x;
    std::unique_ptr<Resonator> r;
    Body body;
    Join j;
    double sr = 48000, hz = 262;
    Rig(int xi, int ri, double s, double h) : x(makeX(xi)), r(makeR(ri)), sr(s), hz(h) {
        r->prepare(sr); x->prepare(sr); body.prepare(sr);
        r->tune(hz, x->end());
        x->tune(hz);
        j.connect(*x, *r, sr);
    }
};

enum Pattern { HELD, REPEATED };

struct Run {
    bool finite = true, runaway = false;
    double excR = 0, excX = 0, scaleR = 1e-30, scaleX = 1e-30; // the most energy made (J) and the energies' scale
    std::vector<double> y;
    int onset = 0, release = 0;
    double peakF = 0;
};

// plays one pattern; energy checked every sample when `check`
Run play(Rig& g, Pattern pat, double drive, bool check) {
    Run R;
    const double sr = g.sr;
    const int total = int((pat == HELD ? 1.5 : 1.4) * sr);
    R.y.assign(size_t(total), 0.0);
    // the gestures: (time on, time off)
    double ons[3], offs[3];
    int nn;
    if (pat == HELD) { ons[0] = 0; offs[0] = 1.0; nn = 1; }
    else { nn = 3; for (int i = 0; i < 3; ++i) { ons[i] = 0.35 * i; offs[i] = 0.35 * i + 0.25; } }
    R.onset = 0;
    R.release = int(offs[nn - 1] * sr);
    const double Er0 = g.r->energy(), Ex0 = g.x->energy(), W0 = g.x->sourceWork();
    int k = 0;
    for (int n = 0; n < total; ++n) {
        if (k < nn && n == int(ons[k] * sr)) { g.r->damp(false); g.x->on(drive); }
        if (k < nn && n == int(offs[k] * sr)) { g.x->off(); g.r->damp(true); ++k; }
        const double o = g.j.step();
        const double s = g.body.run(o);
        R.y[size_t(n)] = s;
        R.peakF = std::max(R.peakF, std::fabs(g.j.e));
        if (!std::isfinite(s) || !std::isfinite(g.j.work)) { R.finite = false; break; }
        if (std::fabs(s) > 1e4) { R.runaway = true; break; }
        if (check) {
            const double Er = g.r->energy(), Ex = g.x->energy(), src = g.x->sourceWork() - W0;
            R.scaleR = std::max({ R.scaleR, std::fabs(Er), std::fabs(g.j.work) });
            R.scaleX = std::max({ R.scaleX, std::fabs(Ex), std::fabs(src), std::fabs(g.j.work) });
            R.excR = std::max(R.excR, Er - Er0 - g.j.work);
            R.excX = std::max(R.excX, Ex + g.j.work - Ex0 - src);
        }
    }
    return R;
}

// YIN (de Cheveigne and Kawahara 2002) over [start, start + W + tmax): the period between f/2.2 and 4.5 f
struct Pitch { double hz = 0, ap = 1; };
Pitch yin(const std::vector<double>& x, int start, double sr, double hz) {
    const int tmin = std::max(2, int(sr / (hz * 4.5))), tmax = int(sr / (hz / 2.2));
    const int W = std::max(2 * tmax, int(0.04 * sr));
    if (start + W + tmax + 2 > int(x.size())) return {};
    std::vector<double> d(size_t(tmax + 2), 0.0);
    for (int t = 1; t <= tmax + 1; ++t) {
        double s = 0;
        for (int i = 0; i < W; ++i) { const double e = x[size_t(start + i)] - x[size_t(start + i + t)]; s += e * e; }
        d[size_t(t)] = s;
    }
    std::vector<double> dn(d.size(), 1.0);
    double run = 0;
    for (int t = 1; t <= tmax + 1; ++t) { run += d[size_t(t)]; dn[size_t(t)] = run > 0 ? d[size_t(t)] * t / run : 1; }
    int best = -1;
    for (int t = tmin; t <= tmax; ++t)
        if (dn[size_t(t)] < 0.15) { while (t + 1 <= tmax && dn[size_t(t + 1)] < dn[size_t(t)]) ++t; best = t; break; }
    if (best < 0) { best = tmin; for (int t = tmin; t <= tmax; ++t) if (dn[size_t(t)] < dn[size_t(best)]) best = t; }
    double tt = best;
    if (best > 1 && best < tmax) {
        const double a = dn[size_t(best - 1)], b = dn[size_t(best)], c = dn[size_t(best + 1)], den = a - 2 * b + c;
        if (den > 0) tt = best + 0.5 * (a - c) / den;
    }
    return { sr / tt, dn[size_t(best)] };
}
double rms(const std::vector<double>& x, int a, int b) {
    double s = 0;
    b = std::min(b, int(x.size()));
    for (int i = a; i < b; ++i) s += x[size_t(i)] * x[size_t(i)];
    return b > a ? std::sqrt(s / (b - a)) : 0;
}
double db(double v) { return 20 * std::log10(std::max(v, 1e-12)); }
double hp(const std::vector<double>& x, int i) { return x[size_t(i)] - 2 * x[size_t(i - 1)] + x[size_t(i - 2)]; }

struct Case {
    bool speaks = false;
    double hz = 0, cents = 0, ap = 1, level = -240, clickOn = 0, clickOff = 0;
};
// what a run says: pitch, level and clicks, read in the middle of the note (a struck note early, before it has faded)
Case analyse(const Run& R, double sr, double hz, bool struck, Pattern pat) {
    Case c;
    const int at = int((struck ? 0.06 : pat == HELD ? 0.45 : 0.12) * sr);
    const Pitch p = yin(R.y, at, sr, hz);
    const int win = int(0.1 * sr);
    c.level = db(rms(R.y, at, at + win));
    c.hz = p.hz; c.ap = p.ap;
    c.speaks = p.ap < 0.2 && c.level > -90;
    c.cents = p.hz > 0 ? 1200 * std::log2(p.hz / hz) : 0;
    double hr = 0;
    for (int i = at; i < at + win; ++i) hr += hp(R.y, i) * hp(R.y, i);
    hr = std::sqrt(hr / win) * std::sqrt(2.0) + 1e-15;
    double m1 = 0, m2 = 0;
    for (int i = std::max(2, R.onset); i < R.onset + int(0.005 * sr); ++i) m1 = std::max(m1, std::fabs(hp(R.y, i)));
    for (int i = R.release; i < std::min(int(R.y.size()), R.release + int(0.03 * sr)); ++i) m2 = std::max(m2, std::fabs(hp(R.y, i)));
    c.clickOn = db(m1 / hr);
    c.clickOff = db(m2 / hr);
    return c;
}

double nsPerSample(int xi, int ri, double hz, bool alone) {
    double best = 1e30;
    for (int rep = 0; rep < 3; ++rep) {
        Rig g(xi, ri, 48000, hz);
        g.x->on(1.0);
        const int N = 48000;
        volatile double sink = 0;
        const auto t0 = std::chrono::steady_clock::now();
        if (alone) { for (int n = 0; n < N; ++n) { g.r->drive(); g.r->commit(n < 64 ? 1e-3 : 0); sink = sink + g.body.run(g.r->out()); } }
        else for (int n = 0; n < N; ++n) sink = sink + g.body.run(g.j.step());
        const auto t1 = std::chrono::steady_clock::now();
        best = std::min(best, std::chrono::duration<double, std::nano>(t1 - t0).count() / N);
    }
    return best;
}

// two parts that make energy, to show the check sees it: a string whose lowest mode gains instead of losing (sigma
// < 0), and a bow whose friction pushes with the slip, not against it
struct ActiveString : ModalString {
    void tune(double hz, End e) override { ModalString::tune(hz, e); sg[0] = -0.5; build(); }
};
struct ActiveBow : Bow {
    double solve(const Drive& d) override {
        const double Fx = Bow::solve(d);
        return stick ? Fx : -Fx; // (the force turned round while it slips; the player's work booked as before)
    }
};

const double LOW = 65.406, MID = 261.63, HIGH = 1046.5;
const char* REG[] = { "low", "mid", "high" };

} // namespace

int main(int argc, char** argv) {
    const bool verbose = argc > 1 && std::strcmp(argv[1], "-v") == 0;
    bool fail = false;
    const double regs[3] = { LOW, MID, HIGH };
    std::printf("THE JOIN: every exciter on every resonator (Port.h)\n\n");
    std::printf("Every pairing played soft (0.3) and loud (1.0), at C2, C4 and C6, held and repeated, at 48 kHz, the energy\n"
                "checked each sample; the loud middle held note again at 44.1 and 96 kHz.\n\n");
    std::printf("%-16s %-7s %-6s %-26s %-13s %-13s %-15s %-12s %-10s %s\n", "pairing", "S m^2", "speaks", "cents low/mid/high (loud)",
                "level dB", "click on/off", "rates dc/dB", "energy made", "ns/sample", "(resonator alone)");
    if (verbose) std::printf("\n");
    for (int xi = 0; xi < NX; ++xi) {
        for (int ri = 0; ri < NR; ++ri) {
            const bool struck = xi == 0;
            int spoke = 0, cases = 0;
            double cents[3] = { 0, 0, 0 };
            bool centsOk[3] = { false, false, false };
            double lvMin = 1e9, lvMax = -1e9, clOn = -1e9, clOff = -1e9, worstR = 0, worstX = 0;
            bool bad = false;
            double S = 1;
            for (int reg = 0; reg < 3; ++reg)
                for (int pat = 0; pat < 2; ++pat)
                    for (int dv = 0; dv < 2; ++dv) {
                        const double drive = dv ? 1.0 : 0.3;
                        Rig g(xi, ri, 48000, regs[reg]);
                        S = g.j.S;
                        const Run R = play(g, Pattern(pat), drive, true);
                        ++cases;
                        const double relR = R.excR / R.scaleR, relX = R.excX / R.scaleX;
                        worstR = std::max(worstR, relR); worstX = std::max(worstX, relX);
                        const bool madeEnergy = relR > 1e-9 || relX > 1e-9;
                        if (!R.finite || R.runaway || madeEnergy) {
                            bad = fail = true;
                            std::printf("  FAIL %s on %s, %s %s %s: %s\n", EXC[xi], RES[ri], REG[reg], pat ? "repeated" : "held",
                                        dv ? "loud" : "soft", !R.finite ? "NaN" : R.runaway ? "runaway" : "energy made");
                            continue;
                        }
                        const Case c = analyse(R, g.sr, regs[reg], struck, Pattern(pat));
                        if (c.speaks) ++spoke;
                        if (pat == HELD && dv == 1 && c.speaks) { cents[reg] = c.cents; centsOk[reg] = true; }
                        if (c.level > -150) { lvMin = std::min(lvMin, c.level); lvMax = std::max(lvMax, c.level); }
                        if (pat == HELD) { clOn = std::max(clOn, c.clickOn); clOff = std::max(clOff, c.clickOff); }
                        if (verbose)
                            std::printf("    %-8s %-8s %-4s %-8s %-4s  %s  %8.2f Hz (asked %7.2f) %+8.1f c  ap %.2f  %6.1f dB  click %+5.1f/%+5.1f  energy %.1e/%.1e\n",
                                        EXC[xi], RES[ri], REG[reg], pat ? "repeated" : "held", dv ? "loud" : "soft", c.speaks ? "speaks" : "silent",
                                        c.hz, regs[reg], c.cents, c.ap, c.level, c.clickOn, c.clickOff, relR, relX);
                    }
            // the rates: the loud middle held note at 44.1, 48 and 96 kHz
            double rc[3], rl[3];
            bool rs[3];
            const double rates[3] = { 44100, 48000, 96000 };
            for (int i = 0; i < 3; ++i) {
                Rig g(xi, ri, rates[i], MID);
                const Run R = play(g, HELD, 1.0, true);
                if (!R.finite || R.runaway || R.excR / R.scaleR > 1e-9 || R.excX / R.scaleX > 1e-9) {
                    bad = fail = true;
                    std::printf("  FAIL %s on %s at %.0f Hz: %s\n", EXC[xi], RES[ri], rates[i], !R.finite ? "NaN" : R.runaway ? "runaway" : "energy made");
                    rs[i] = false; rc[i] = rl[i] = 0;
                    continue;
                }
                const Case c = analyse(R, rates[i], MID, struck, HELD);
                rs[i] = c.speaks; rc[i] = c.cents; rl[i] = c.level;
            }
            char rateS[32];
            if (rs[0] && rs[1] && rs[2]) {
                const double dc = std::max({ rc[0], rc[1], rc[2] }) - std::min({ rc[0], rc[1], rc[2] });
                const double dl = std::max({ rl[0], rl[1], rl[2] }) - std::min({ rl[0], rl[1], rl[2] });
                std::snprintf(rateS, sizeof rateS, "%.1f/%.1f%s", dc, dl, dc <= 5 && dl <= 1.5 ? "" : " DIFF");
            } else if (!rs[0] && !rs[1] && !rs[2]) std::snprintf(rateS, sizeof rateS, "silent at all");
            else std::snprintf(rateS, sizeof rateS, "speaks at %s%s%s", rs[0] ? "44 " : "", rs[1] ? "48 " : "", rs[2] ? "96" : "");
            char cs[64], one[3][12];
            for (int r = 0; r < 3; ++r) { if (centsOk[r]) std::snprintf(one[r], sizeof one[r], "%+.0f", cents[r]); else std::snprintf(one[r], sizeof one[r], "-"); }
            std::snprintf(cs, sizeof cs, "%s/%s/%s", one[0], one[1], one[2]);
            char lv[32], cl[32], en[32], pairing[32];
            std::snprintf(lv, sizeof lv, "%.0f..%.0f", lvMin, lvMax);
            std::snprintf(cl, sizeof cl, "%+.0f/%+.0f", clOn, clOff);
            std::snprintf(en, sizeof en, "%.0e", std::max(worstR, worstX));
            std::snprintf(pairing, sizeof pairing, "%s>%s", EXC[xi], RES[ri]);
            const double ns = nsPerSample(xi, ri, MID, false), nsr = nsPerSample(xi, ri, MID, true);
            std::printf("%-16s %-7.1e %2d/%-3d %-26s %-13s %-13s %-15s %-12s %-10.0f (%.0f)%s\n", pairing, S, spoke, cases, cs, lv, cl, rateS,
                        en, ns, nsr, bad ? "  FAIL" : "");
        }
    }
    std::printf("\n(speaks: of 12 cases, a period found (YIN aperiodicity under 0.2) over -90 dB. cents: the loud held note's\n"
                "pitch against the note asked, - where it does not speak (+1200 an octave up, -1200 down). click: the\n"
                "second difference's peak in the first 5 ms and the 30 ms after the stop, against its rms mid-note, dB (a\n"
                "struck note's start is its attack). rates: the loud middle note's pitch (cents) and level (dB) spread over\n"
                "44.1, 48 and 96 kHz; the same within 5 cents and 1.5 dB. energy made: the most the resonator held over the\n"
                "port's work, or the exciter over the player's, relative: rounding under 1e-9 passes. ns/sample: one voice,\n"
                "the loud middle note, double precision, the body included; (the resonator alone, ringing).)\n");

    // ---- the felt on the stiff string: contact against docs/PIANO.md 1.1 and 8.2
    std::printf("\nThe hammer on the stiff string's modes: contact (first touch to last leaving, ms), contacts, peak force (N)\n");
    std::printf("%-6s %-26s %-26s %-26s %s\n", "note", "soft (v 1.0 m/s)", "mezzo (2.5 m/s)", "loud (5 m/s)", "docs/PIANO.md");
    const double notes[3] = { 65.406, 261.63, 2093.0 };
    const char* nn[3] = { "C2", "C4", "C7" };
    const char* lit[3] = { "3.1 to 3.7 at C2 (36)", "1.9 to 2.3 at C4 (60)", "0.32 to 0.43 at C8; ~0.8 at C6" };
    for (int row = 0; row < 6; ++row) {
        const int i = row % 3, ri = row < 3 ? 0 : 1;
        if (row == 3) std::printf("the same hammers on the waveguide string (its port the ideal string's 1 / 2Z, the modes' about 0.55 of it)\n");
        std::printf("%-6s", nn[i]);
        for (const double dv : { 0.12, 0.43, 1.0 }) {
            Rig g(0, ri, 96000, notes[i]);
            g.x->on(dv);
            auto* h = static_cast<Hammer*>(g.x.get());
            int first = -1, last = -1, contacts = 0;
            bool in = false;
            double peak = 0;
            for (int n = 0; n < int(0.03 * g.sr); ++n) {
                g.j.step();
                const bool c = h->F > 0;
                if (c && !in) { ++contacts; if (first < 0) first = n; }
                if (c) { last = n; peak = std::max(peak, h->F); }
                in = c;
            }
            char s[40];
            std::snprintf(s, sizeof s, "%.2f ms, %d, %.0f N", first >= 0 ? (last - first + 1) / g.sr * 1000 : 0.0, contacts, peak);
            std::printf(" %-26s", s);
        }
        std::printf(" %s\n", row < 3 ? lit[i] : "");
    }

    // ---- the reed on the air column: a threshold, and brighter blown harder
    for (int which = 0; which < 2; ++which) {
        const double f = which == 0 ? 147.0 : 233.08;
        std::printf("\nThe %s on the tube at %.0f Hz, the mouth pressure ramped over 4 s (gamma = Pm / %s), the mouthpiece's pressure:\n", which == 0 ? "reed" : "lips", f,
                    which == 0 ? "the closing pressure" : "1.5 kPa");
        Rig g(which == 0 ? 1 : 2, 3, 48000, f);
        auto* v = static_cast<Valve*>(g.x.get());
        v->att = 4.0;
        v->prepare(g.sr);
        v->env.shaped = false;
        v->Pmin = 0; v->Pmax = which == 0 ? 1.0 : 8.0;
        v->on(1.0);
        std::vector<double> out(size_t(4.2 * g.sr));
        std::vector<double> pm(out.size());
        for (size_t n = 0; n < out.size(); ++n) { g.j.step(); out[n] = g.j.e; pm[n] = v->Pm / v->PM; }
        const int fr = int(0.1 * g.sr);
        double peak = 0;
        for (size_t a = 0; a + size_t(fr) <= out.size(); a += size_t(fr)) peak = std::max(peak, rms(out, int(a), int(a) + fr));
        std::printf("  gamma   level dB  pitch Hz  centroid (harmonics)\n");
        double onset = -1;
        for (int k = 0; k < 40; ++k) {
            const int a = k * fr;
            const double gamma = pm[size_t(a + fr / 2)];
            const double lvl = rms(out, a, a + fr);
            const Pitch p = yin(out, a, g.sr, f);
            if (onset < 0 && lvl > peak * 0.01 && p.ap < 0.2) onset = gamma;
            if (k % 2 == 1) {
                // the harmonic centroid: the levels at the harmonics of the pitch found (Goertzel over the frame)
                double num = 0, den = 0;
                if (p.ap < 0.2)
                    for (int h = 1; h <= 30 && h * p.hz < 0.45 * g.sr; ++h) {
                        const double w = 2 * PI * h * p.hz / g.sr;
                        double s1 = 0, s2 = 0;
                        for (int i = 0; i < fr; ++i) {
                            const double win = 0.5 - 0.5 * std::cos(2 * PI * i / fr);
                            const double s0 = out[size_t(a + i)] * win + 2 * std::cos(w) * s1 - s2;
                            s2 = s1; s1 = s0;
                        }
                        const double A = std::sqrt(std::max(0.0, s1 * s1 + s2 * s2 - 2 * std::cos(w) * s1 * s2));
                        num += h * A; den += A;
                    }
                std::printf("  %5.2f   %7.1f   %7.1f   %s\n", gamma, db(lvl / peak), p.ap < 0.2 ? p.hz : 0.0,
                            den > 0 ? std::to_string(num / den).substr(0, 4).c_str() : "-");
            }
        }
        std::printf("  speaks from gamma %.2f%s\n", onset, which == 0 ? " (lossless theory 1/3, higher with losses)" : "");
    }

    // ---- the check itself: it must see energy made
    {
        std::printf("\nThe check, shown parts that make energy:\n");
        for (int t = 0; t < 2; ++t) {
            std::unique_ptr<Exciter> x = t == 0 ? std::unique_ptr<Exciter>(new Hammer()) : std::unique_ptr<Exciter>(new ActiveBow());
            std::unique_ptr<Resonator> r = t == 0 ? std::unique_ptr<Resonator>(new ActiveString()) : std::unique_ptr<Resonator>(new ModalString());
            r->prepare(48000); x->prepare(48000);
            r->tune(MID, x->end()); x->tune(MID);
            Join j; j.connect(*x, *r, 48000);
            x->on(1.0);
            const double W0 = x->sourceWork();
            double excR = 0, excX = 0, scR = 1e-30, scX = 1e-30;
            for (int n = 0; n < 48000; ++n) {
                j.step();
                const double Er = r->energy(), src = x->sourceWork() - W0;
                scR = std::max({ scR, Er, std::fabs(j.work) }); scX = std::max({ scX, x->energy(), std::fabs(src), std::fabs(j.work) });
                excR = std::max(excR, Er - j.work); excX = std::max(excX, x->energy() + j.work - src);
            }
            const bool seen = (t == 0 ? excR / scR : excX / scX) > 1e-9;
            std::printf("  %-44s energy made %.1e of its scale: %s\n", t == 0 ? "a hammer on a string whose first mode gains" : "a bow whose friction pushes with the slip",
                        t == 0 ? excR / scR : excX / scX, seen ? "seen" : "NOT SEEN");
            if (!seen) fail = true;
        }
    }

    std::printf("\n%s\n", fail ? "FAIL: NaN, runaway or energy made (above)" : "ok: no NaN, no runaway, no energy made in any pairing");
    return fail ? 1 : 0;
}
