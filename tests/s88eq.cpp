// MXA-88 strip EQ (docs/STELLATE88.md 14.1), measured: the response at each setting against the analytic curve (the
// bilinear transform of the analog shelf and bell prototypes the TPT filters are) within 0.1 dB, flat is the samples
// untouched, a two-bar ramp on a gain has no zipper, a lane on EQ HIGH moves the sound, and the perform control
// (host parameter t1_eqHigh) does.
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <complex>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
// the magnitude of an impulse response at f (a direct DFT)
double magAt(const std::vector<float>& h, double f) {
    std::complex<double> s(0);
    for (size_t i = 0; i < h.size(); ++i) s += double(h[i]) * std::polar(1.0, -2 * 3.14159265358979323846 * f * double(i) / SR);
    return std::abs(s);
}
} // namespace

int main() {
    // ---------------------------------------------------------------- the response against the analytic curve
    {
        struct Case { const char* what; EqSettings e; };
        std::vector<Case> cases;
        auto mk = [](float low, float lowF, float mid, float midF, float midQ, float high, float highF) {
            EqSettings e; e.low = low; e.lowF = lowF; e.mid = mid; e.midF = midF; e.midQ = midQ; e.high = high; e.highF = highF; return e;
        };
        cases.push_back({ "LOW +15 dB at 100 Hz", mk(127, 64, 64, 55, 51, 64, 90) });
        cases.push_back({ "LOW -15 dB at 20 Hz", mk(0, 0, 64, 55, 51, 64, 90) });
        cases.push_back({ "LOW +7.5 dB at 500 Hz", mk(95.5f, 127, 64, 55, 51, 64, 90) });
        cases.push_back({ "MID +15 dB at 1 kHz, Q 1", mk(64, 64, 127, 55, 51, 64, 90) });
        cases.push_back({ "MID -15 dB at 200 Hz, Q 6", mk(64, 64, 0, 0, 127, 64, 90) });
        cases.push_back({ "MID +9 dB at 8 kHz, Q 0.3", mk(64, 64, 101.8f, 127, 0, 64, 90) });
        cases.push_back({ "HIGH +15 dB at 8 kHz", mk(64, 64, 64, 55, 51, 127, 90) });
        cases.push_back({ "HIGH -15 dB at 1.5 kHz", mk(64, 64, 64, 55, 51, 0, 0) });
        cases.push_back({ "all three: LOW -6, MID +4 at 2.5 kHz Q 2, HIGH +10 at 12 kHz", mk(38.4f, 64, 80.8f, 86, 81, 106, 115) });
        double worst = 0;
        for (const auto& c : cases) {
            StripEq q;
            q.prepare(SR);
            const int N = 1 << 15;
            std::vector<float> L(N, 0.f), R(N, 0.f);
            L[0] = R[0] = 1;
            q.process(c.e, L.data(), R.data(), N);
            eq::Band b[3] = { eq::design(eq::LOW_SHELF, eq::lowHz(c.e.lowF), 0.7071, eq::gainDb(c.e.low), SR),
                              eq::design(eq::BELL, eq::midHz(c.e.midF), eq::midQ(c.e.midQ), eq::gainDb(c.e.mid), SR),
                              eq::design(eq::HIGH_SHELF, eq::highHz(c.e.highF), 0.7071, eq::gainDb(c.e.high), SR) };
            double w = 0;
            for (int k = 0; k <= 40; ++k) {
                const double f = 20 * std::pow(1000.0, k / 40.0) * 1.15; // 23 Hz .. 23 kHz
                const double want = 20 * std::log10(eq::response(b[0], f, SR) * eq::response(b[1], f, SR) * eq::response(b[2], f, SR));
                const double got = 20 * std::log10(magAt(L, f));
                w = std::max(w, std::fabs(got - want));
            }
            // and the curve where it is specified: a shelf's gain far below/above it, the bell's at its centre
            const double lowDc = 20 * std::log10(eq::response(b[0], 1, SR)), bellC = 20 * std::log10(eq::response(b[1], eq::midHz(c.e.midF), SR));
            const double highNy = 20 * std::log10(eq::response(b[2], SR / 2 * 0.999999, SR));
            // (matched to the analogue shelf, whose gain is not yet all there at half the rate: the curve's value at that frequency)
            const double x4 = std::pow(SR / 2 / eq::highHz(c.e.highF), 4), hg = std::pow(10, eq::gainDb(c.e.high) / 20), highWant = 10 * std::log10((1 + x4 * hg) / (1 + x4 / hg));
            const double spec = std::max({ std::fabs(lowDc - eq::gainDb(c.e.low)), std::fabs(bellC - eq::gainDb(c.e.mid)), std::fabs(highNy - highWant) });
            std::printf("     %-58s measured vs analytic within %.4f dB; the curve's set points within %.3f dB\n", c.what, w, spec);
            worst = std::max(worst, std::max(w, spec));
        }
        const EqSettings d;
        std::printf("     the defaults: lowF %.0f -> %.6g Hz, midF %.0f -> %.6g Hz, midQ %.0f -> %.6g, highF %.0f -> %.6g Hz\n", d.lowF, eq::lowHz(d.lowF), d.midF, eq::midHz(d.midF), d.midQ, eq::midQ(d.midQ), d.highF, eq::highHz(d.highF));
        check(std::fabs(eq::lowHz(64) - 100) < 1e-9 && std::fabs(eq::midHz(55) - 1000) < 1e-9 && std::fabs(eq::midQ(51) - 1) < 1e-12 && std::fabs(eq::highHz(90) - 8000) < 1e-9 &&
              std::fabs(eq::lowHz(0) - 20) < 1e-9 && std::fabs(eq::lowHz(127) - 500) < 1e-9 && std::fabs(eq::midHz(0) - 200) < 1e-9 && std::fabs(eq::midHz(127) - 8000) < 1e-9 &&
              std::fabs(eq::highHz(0) - 1500) < 1e-9 && std::fabs(eq::highHz(127) - 16000) < 1e-9 && std::fabs(eq::midQ(0) - 0.3) < 1e-12 && std::fabs(eq::midQ(127) - 6) < 1e-12,
              "the scales: lowF 64 = 100 Hz, midF 55 = 1 kHz, midQ 51 = Q 1, highF 90 = 8 kHz exactly, and every range's ends");
        check(worst < 0.1, "every setting's response is the analytic curve within 0.1 dB (41 frequencies, 23 Hz..23 kHz), and the gains land where they are set");
    }

    // ---------------------------------------------------------------- flat: the samples untouched
    {
        StripEq q;
        q.prepare(SR);
        std::vector<float> L(4096), R(4096);
        for (size_t i = 0; i < L.size(); ++i) { L[i] = float(std::sin(i * 0.01) * 0.7); R[i] = float(std::cos(i * 0.013) * 0.5); }
        const auto L0 = L, R0 = R;
        EqSettings flat; // gains 64
        q.process(flat, L.data(), R.data(), 4096);
        EqSettings off; off.on = 0; off.low = 0; off.high = 127;
        q.process(off, L.data(), R.data(), 4096);
        check(L == L0 && R == R0, "flat (every gain at 64, or EQ off) passes every sample untouched, bit for bit");
        // from a boost back to flat: it glides to the identity, then bypasses
        EqSettings boost; boost.high = 127;
        q.process(boost, L.data(), R.data(), 4096);
        q.process(flat, L.data(), R.data(), 4096);
        auto L1 = L0;
        auto R1 = R0;
        q.process(flat, L1.data(), R1.data(), 4096);
        check(L1 == L0 && R1 == R0, "after a boost goes back to flat, the next block is bypassed again");
    }

    // ---------------------------------------------------------------- a two-bar gain ramp: no zipper
    {
        // a 1 kHz sine through the bell at 1 kHz, its gain 64 -> 127 over 4 s in 512-sample blocks; the 4th difference's
        // energy against the signal's, ramping and standing still at either end
        auto run = [&](float g0, float g1) {
            StripEq q;
            q.prepare(SR);
            const int B = 512, blocks = int(4 * SR / B);
            double z = 0, e = 0;
            std::vector<float> L(B), R(B), y;
            long t = 0;
            for (int b = 0; b < blocks; ++b) {
                for (int i = 0; i < B; ++i, ++t) L[size_t(i)] = R[size_t(i)] = float(0.3 * std::sin(2 * 3.14159265358979 * 1000 * double(t) / SR));
                EqSettings s; s.mid = g0 + (g1 - g0) * float(b + 1) / float(blocks);
                if (s.mid == 64) s.mid = 64.0001f;
                q.process(s, L.data(), R.data(), B);
                y.insert(y.end(), L.begin(), L.end());
            }
            for (size_t i = 4; i < y.size(); ++i) {
                const double d4 = double(y[i]) - 4 * double(y[i - 1]) + 6 * double(y[i - 2]) - 4 * double(y[i - 3]) + double(y[i - 4]);
                z += d4 * d4; e += double(y[i]) * y[i];
            }
            return z / e;
        };
        const double ramp = run(64, 127), lo = run(64, 64), hi = run(127, 127);
        std::printf("     zipper (4th-difference energy / energy): ramp %.4g, still at 0 dB %.4g, still at +15 dB %.4g\n", ramp, lo, hi);
        check(ramp < std::max(lo, hi) * 1.05, "a 4 s EQ gain ramp has no zipper: no more high-passed energy than the EQ standing still");
    }

    // ---------------------------------------------------------------- a lane on EQ HIGH, and the perform control
    {
        Studio studio;
        studio.prepare(SR, 256);
        const std::string saw = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":100,\"r\":40}}]}";
        auto song = [&](const std::string& lanes) {
            return "{\"v\":3,\"name\":\"E\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"tracks\":[{\"name\":\"A\",\"mode\":1,\"level\":100,\"follow\":\"OFF\",\"patch\":" + saw +
                   ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":45,\"l\":16}],\"lanes\":" + lanes + "}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
                   "\"sections\":[{\"scene\":\"s1\",\"bars\":1}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
        };
        auto bright = [&](const std::string& lanes, int ramp) {
            studio.setSong(song(lanes));
            studio.setTransport(0, 0, 0, 100);
            std::vector<float> L(256), R(256), x;
            studio.engine().process(L.data(), R.data(), nullptr, 256);
            if (ramp >= 0) { Command c { Command::Ramp, paramIndex("t1_eqHigh"), 0 }; c.x = float(ramp); studio.command(c); }
            studio.command({ Command::Play });
            for (int b = 0; b < int(2 * SR / 256); ++b) { studio.engine().process(L.data(), R.data(), nullptr, 256); studio.idle(); x.insert(x.end(), L.begin(), L.end()); }
            studio.command({ Command::Stop });
            for (int b = 0; b < 8; ++b) studio.engine().process(L.data(), R.data(), nullptr, 256);
            auto br = [&](size_t a, size_t b) { double z = 0, e = 0; for (size_t i = a + 1; i < b; ++i) { const double d = x[i] - x[i - 1]; z += d * d; e += double(x[i]) * x[i]; } return std::sqrt(z / std::max(1e-12, e)); };
            const size_t h = x.size() / 2;
            return std::make_pair(br(h / 4, h), br(h + h / 4, x.size()));
        };
        const auto lane = bright("[{\"dst\":\"EQ HIGH\",\"vals\":[0,-1,-1,-1,-1,-1,-1,-1,127,-1,-1,-1,-1,-1,-1,-1],\"play\":\"LOOP\"}]", -1);
        std::printf("     EQ HIGH lane 0 then 127: brightness %.4f then %.4f\n", lane.first, lane.second);
        check(lane.second > lane.first * 2, "a lane on EQ HIGH moves the sound step by step");
        const auto flat = bright("[]", -1), cut = bright("[]", 0);
        std::printf("     the perform control t1_eqHigh: at 64 brightness %.4f, at 0 %.4f\n", flat.second, cut.second);
        check(cut.second < flat.second * 0.85, "EQ HIGH as a perform control (host parameter t1_eqHigh) moves the sound");
        char id[32], nm[32];
        const ParamInfo pi = paramInfo(paramIndex("t3_eqMidF"), id, nm);
        check(std::string(pi.name) == "T3 EQ MID FREQ" && pi.max == 127, "the host parameters: each track's EQ LOW, MID, MID FREQ, HIGH after its strip");
    }

    // ---------------------------------------------------------------- the LOW CUT (17.3): a 12 dB/octave high-pass
    {
        EqSettings e;
        e.cut = 64; // 100 Hz
        StripEq q;
        q.prepare(SR);
        std::vector<float> L(8192, 0.f), R(8192, 0.f);
        L[0] = R[0] = 1;
        q.process(e, L.data(), R.data(), 8192);
        const double at100 = 20 * std::log10(magAt(L, 100)), at25 = 20 * std::log10(magAt(L, 25)), at1k = 20 * std::log10(magAt(L, 1000));
        std::printf("     LOW CUT at 100 Hz: %.2f dB at 100 Hz, %.1f at 25 Hz, %.2f at 1 kHz\n", at100, at25, at1k);
        check(std::fabs(at100 + 3.01) < 0.1 && at25 < -23 && std::fabs(at1k) < 0.05, "LOW CUT: -3 dB at its frequency, 12 dB an octave under it, flat above");
        check(std::fabs(10 * std::log10(eq::stripPower(e, 100)) - at100) < 0.05 && std::fabs(10 * std::log10(eq::stripPower(e, 25)) - at25) < 0.1, "the strip's analytic power (SMART MIX's) is what it does");
        EqSettings off;
        check(off.flat() && eq::cutHz(0) == 0, "LOW CUT 0 is off: a strip without it is still bypassed");
    }

    // ---------------------------------------------------------------- the second bell and the HIGH CUT
    {
        const auto shape = [](const EqSettings& e) { StripEq q; q.prepare(SR); std::vector<float> L(16384, 0.f), R(16384, 0.f); L[0] = R[0] = 1; q.process(e, L.data(), R.data(), 16384); return L; };
        EqSettings e; e.mid2 = 127; const auto bell = shape(e); const double at = 20 * std::log10(magAt(bell, eq::midHz(e.mid2F))), off = 20 * std::log10(magAt(bell, 100));
        check(std::fabs(at - 15) < 0.1 && std::fabs(off) < 0.1 && std::fabs(eq::midHz(e.mid2F) - 3000) < 20, "the second bell: +15 dB at its frequency (3 kHz at rest), none at 100 Hz");
        EqSettings t; t.top = 40; const double hz = eq::topHz(40); const auto cut = shape(t); const double c0 = 20 * std::log10(magAt(cut, hz)), up = 20 * std::log10(magAt(cut, std::min(hz * 2, 21000.0))), lo = 20 * std::log10(magAt(cut, 500));
        std::printf("     HIGH CUT at %.0f Hz: %.2f dB there, %.1f an octave over, %.2f at 500 Hz\n", hz, c0, up, lo);
        check(std::fabs(c0 + 3.01) < 0.1 && up < -11 && std::fabs(lo) < 0.05, "HIGH CUT: -3 dB at its frequency, 12 dB an octave over it");
        EqSettings all; all.low = 90; all.mid = 40; all.mid2 = 100; all.high = 80; all.cut = 40; all.top = 30; const auto h = shape(all); double w = 0;
        for (double f = 60; f < 15000; f *= 1.4) w = std::max(w, std::fabs(20 * std::log10(magAt(h, f)) - 10 * std::log10(eq::stripPower(all, f))));
        check(w < 0.1, "every band at once: the strip's analytic power is what it does (" + std::to_string(w) + " dB)");
        // the two at rest: the samples are those of the strip without them
        EqSettings a; a.low = 90; EqSettings b = a; b.mid2F = 20; b.mid2Q = 90; check(shape(a) == shape(b), "a second bell at 0 dB changes no sample");
    }

    std::printf("%s\n", failures ? "STELLATE 88 EQ TEST FAILED" : "STELLATE 88 EQ TEST PASSED");
    return failures ? 1 : 0;
}
