// The dynamics inserts (Insert.cpp; Paul: "the drums should sound huge on post-rock"): COMPRESSOR (threshold, ratio,
// attack, release; MIX for parallel) and TRANSIENT (attack, sustain, speed, output).
//   1. the gain computer against its formula (a 6 dB soft knee), and in steady state on a sine at levels across it
//   2. the attack and release times: a step up and a step down, the reduction's 63% point against the setting
//   3. no zipper: the threshold swept over a sine in 100 ms, the gain never jumps from one sample to the next
//   4. parallel: MIX 50 is half the reduction (in amplitude)
//   5. TRANSIENT on a drum hit: ATTACK up lifts the hit's first 15 ms, down lowers it, the body unchanged; SUSTAIN up
//      lifts the body
//   6. the cost of each (ns a stereo sample)
#include "../src/stellate88/Insert.h"
#include <chrono>
#include <functional>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int BLOCK = 128;
std::string f1(double x) { char b[32]; std::snprintf(b, sizeof b, "%.2f", x); return b; }
// a signal through one insert, the slot's parameters per block from pf(block start seconds)
std::vector<float> run(int type, const std::vector<float>& in, float mix, const std::function<void(double, float*)>& pf) {
    InsertProc ip;
    ip.prepare(SR);
    InsertSlot s;
    s.type = type;
    s.mix = mix;
    std::vector<float> L(in), R(in);
    Clock clk;
    clk.sr = SR; clk.inc16 = 120.0 / 60 * 4 / SR; clk.running = true;
    for (size_t i = 0; i < in.size(); i += BLOCK) {
        const int n = int(std::min<size_t>(BLOCK, in.size() - i));
        pf(double(i) / SR, s.p);
        ip.process(s, &L[i], &R[i], n, clk, 1);
        clk.pos16 += clk.inc16 * n;
    }
    return L;
}
std::vector<float> sine(double secs, const std::function<double(double)>& amp, double hz = 220) {
    std::vector<float> x(size_t(secs * SR));
    for (size_t i = 0; i < x.size(); ++i) { const double t = double(i) / SR; x[i] = float(amp(t) * std::sin(2 * M_PI * hz * t)); }
    return x;
}
double peakDb(const std::vector<float>& x, double a, double b) { double p = 0; for (size_t i = size_t(a * SR); i < std::min(x.size(), size_t(b * SR)); ++i) p = std::max(p, double(std::fabs(x[i]))); return 20 * std::log10(p + 1e-12); }
double rmsDb(const std::vector<float>& x, double a, double b) { double s = 0; size_t n = 0; for (size_t i = size_t(a * SR); i < std::min(x.size(), size_t(b * SR)); ++i) { s += double(x[i]) * x[i]; ++n; } return 10 * std::log10(s / std::max<size_t>(1, n) + 1e-24); }
// a COMPRESSOR's slot values from its units (Insert.h dyn::)
void compP(float* p, double thr, double ratio, double atkMs, double relMs) {
    p[0] = float((thr + 60) / 0.6); p[1] = float(100 * std::log(ratio) / std::log(20.0));
    p[2] = float(100 * std::log(atkMs / 0.1) / std::log(1000.0)); p[3] = float(100 * std::log(relMs / 10) / std::log(100.0));
}
} // namespace

int main() {
    {
        InsertProc ip;
        ip.prepare(SR, false, true, true);
        ip.provisionRing(INS_SURGICAL);
        InsertSlot s;
        s.type = INS_SURGICAL;
        for (int k = 0; k < insertCapacity; ++k) s.p[k] = insertUnset(s.type, k);
        s.p[6] = 25;
        s.on = 0;
        check(!ip.inPath(s, true), "disabled EQ is out of the path");
        // Leave a marker in the detector between two planning calls. A second reset erases it.
        float l[BLOCK] = {1}, r[BLOCK] = {}, meters[16];
        s.on = 1;
        ip.process(s, l, r, BLOCK, Clock{}, 1);
        s.on = 0;
        ip.bandMeters(meters);
        check(meters[8] > -120, "EQ detector marker");
        check(!ip.inPath(s, true), "disabled EQ stays out of the path");
        ip.bandMeters(meters);
        check(meters[8] > -120, "planning a cold slot does not clear EQ memory again");
    }
    for (const float mix : {0.f, 25.f, 100.f}) {
        InsertProc normal, listen;
        normal.prepare(SR); listen.prepare(SR); listen.listen(true);
        InsertSlot slot;
        slot.type = INS_COMPRESSOR; slot.mix = mix; slot.on = 1;
        compP(slot.p, -24, 4, 5, 100);
        float dry[2 * BLOCK], a[BLOCK], b[BLOCK], c[BLOCK], d[BLOCK];
        float error = 0;
        for (int k = 0; k < 100; ++k) {
            for (int i = 0; i < BLOCK; ++i) { a[i] = c[i] = .4f; b[i] = d[i] = -.2f; }
            normal.routed(dry, 0, slot, a, b, BLOCK, Clock{}, 1);
            listen.routed(dry, 0, slot, c, d, BLOCK, Clock{}, 1);
            if (k > 30) for (int i = 0; i < BLOCK; ++i)
                error = std::max({error, std::abs(a[i]+c[i]-.4f), std::abs(b[i]+d[i]+.2f)});
        }
        check(error < 1e-6f, "Listen + output = input at Mix " + f1(mix));
    }
    for (double level : {-13.1, -11.1, -9.1}) {
        const auto input = sine(2, [level](double) { return std::pow(10., level / 20); });
        const auto output = run(INS_COMPRESSOR, input, 100, [](double, float* p) {
            p[0] = 60; p[1] = 20; p[2] = p[3] = 50;
        });
        const double change = rmsDb(output, 1, 2) - rmsDb(input, 1, 2);
        check(std::abs(change) < 1, "Compressor starting gain on " + f1(level) + " dB sine: " + f1(change) + " dB");
    }
    // ---- 1. the gain computer
    {
        double worst = 0;
        for (double thr : { -40.0, -20.0 }) for (double r : { 2.0, 4.0, 20.0 }) for (double x = -60; x <= 0; x += 0.5) {
            const double o = x - thr, k = dyn::KNEE_DB;
            const double want = 2 * o < -k ? 0 : 2 * o > k ? (1 / r - 1) * o : (1 / r - 1) * (o + k / 2) * (o + k / 2) / (2 * k);
            worst = std::max(worst, std::fabs(dyn::compGainDb(float(x), float(thr), float(r)) - want));
        }
        check(worst < 1e-4, "the gain computer is its formula (a 6 dB soft knee): within " + f1(worst) + " dB");
        // in steady state: a sine at levels across the threshold (-30 dB, 4:1); the detector reads a sine 1.5 dB under its
        // peak (half its peak, half its mean square); auto makeup adds what it takes off -12.6 dBFS
        double wst = 0;
        for (double lv : { -50.0, -36.0, -30.0, -24.0, -12.0, -3.0 }) {
            const double a = std::pow(10.0, lv / 20);
            const auto out = run(INS_COMPRESSOR, sine(1.0, [&](double) { return a; }), 100, [](double, float* p) { compP(p, -30, 4, 5, 100); });
            const double g = peakDb(out, 0.8, 1.0) - lv;
            const double want = dyn::compGainDb(float(lv - 1.5), -30, 4) + dyn::makeupDb(-30, 4);
            wst = std::max(wst, std::fabs(g - want));
        }
        check(wst < 0.5, "in steady state, a sine's gain is the curve's at its level, with the makeup: within " + f1(wst) + " dB");
    }
    // ---- 2. attack and release: a step from -50 to -6 dBFS and back (threshold -40, 20:1), the reduction's 63% point
    for (double atk : { 5.0, 30.0 }) for (double rel : { 100.0, 400.0 }) {
        const auto in = sine(2.0, [](double t) { return t >= 0.5 && t < 1.2 ? 0.5 : 0.00316; }, 1000);
        InsertProc ip;
        ip.prepare(SR);
        InsertSlot s;
        s.type = INS_COMPRESSOR; s.mix = 100;
        compP(s.p, -40, 20, atk, rel);
        std::vector<float> L(in), R(in);
        Clock clk;
        for (size_t i = 0; i < in.size(); i += BLOCK) ip.process(s, &L[i], &R[i], int(std::min<size_t>(BLOCK, in.size() - i)), clk, 1);
        // the gain per millisecond (the peak of out against the peak of in, over 1 ms windows)
        auto gainAt = [&](double t) { return peakDb(L, t, t + 0.001) - peakDb(in, t, t + 0.001); };
        const double g0 = gainAt(0.45), g1 = gainAt(1.15), g2 = gainAt(1.95);
        double tA = -1, tR = -1;
        for (double t = 0.5; t < 1.2; t += 0.0005) if (gainAt(t) <= g0 + (g1 - g0) * 0.63) { tA = (t - 0.5) * 1000; break; }
        for (double t = 1.2; t < 2.0; t += 0.0005) if (gainAt(t) >= g1 + (g2 - g1) * 0.63) { tR = (t - 1.2) * 1000; break; }
        check(tA > atk * 0.3 && tA < atk * 2.5 + 2, "attack " + f1(atk) + " ms: the reduction 63% there in " + f1(tA) + " ms");
        check(tR > rel * 0.4 && tR < rel * 2, "release " + f1(rel) + " ms: back 63% in " + f1(tR) + " ms");
    }
    // ---- 3. no zipper: the threshold swept -60..0 dB over 100 ms on a steady level (a DC of 0.5: the gain is the output
    // over it, sample by sample); a block's parameters glide, so no step at the blocks' edges stands out of the ramp
    {
        const std::vector<float> in(size_t(0.5 * SR), 0.5f);
        const auto out = run(INS_COMPRESSOR, in, 100, [](double t, float* p) { compP(p, -60 + std::clamp(t - 0.2, 0.0, 0.1) * 600, 8, 1, 50); });
        double worst = 0, edge = 0, inner = 0;
        for (size_t i = size_t(0.2 * SR) + 1; i < size_t(0.3 * SR); ++i) {
            const double d = std::fabs(20 * std::log10(out[i] / out[i - 1]));
            worst = std::max(worst, d);
            if (i % BLOCK == 0) edge = std::max(edge, d); else inner = std::max(inner, d);
        }
        check(worst < 0.05 && edge <= inner * 1.5 + 1e-4, "the threshold swept over 100 ms: the gain's largest step a sample " + f1(worst * 1000) + " mdB, at a block's edge " + f1(edge * 1000) + " mdB against " + f1(inner * 1000) + " within (no zipper)");
    }
    // ---- 4. parallel: MIX 50
    {
        const auto in = sine(1.0, [](double) { return 0.5; });
        auto p = [](double, float* q) { compP(q, -40, 20, 5, 100); };
        const auto full = run(INS_COMPRESSOR, in, 100, p), half = run(INS_COMPRESSOR, in, 50, p);
        const double gf = std::pow(10.0, (peakDb(full, 0.8, 1) - peakDb(in, 0.8, 1)) / 20), gh = std::pow(10.0, (peakDb(half, 0.8, 1) - peakDb(in, 0.8, 1)) / 20);
        check(std::fabs(gh - (0.5 + 0.5 * gf)) < 0.03, "MIX 50 is the dry and the compressed half and half: " + f1(gh) + " against " + f1(0.5 + 0.5 * gf));
    }
    // ---- 5. TRANSIENT on a drum: hits every 500 ms, a 1 ms rise, a 120 ms decay (a 90 Hz body and a little click)
    {
        std::vector<float> in(size_t(2.0 * SR));
        for (size_t i = 0; i < in.size(); ++i) {
            const double t = std::fmod(double(i) / SR, 0.5);
            in[i] = float(0.5 * std::min(1.0, t / 0.001) * std::exp(-t / 0.12) * (std::sin(2 * M_PI * 90 * t) + 0.3 * std::sin(2 * M_PI * 1800 * t) * std::exp(-t / 0.01)));
        }
        auto tp = [](float a, float s) { return [a, s](double, float* p) { p[0] = a; p[1] = s; p[2] = 50; p[3] = 50; }; };
        const auto flat = run(INS_TRANSIENT, in, 100, tp(50, 50)), up = run(INS_TRANSIENT, in, 100, tp(100, 50)), down = run(INS_TRANSIENT, in, 100, tp(0, 50)), sus = run(INS_TRANSIENT, in, 100, tp(50, 100));
        const double h = 1.0, hit0 = peakDb(flat, h, h + 0.015), body0 = rmsDb(flat, h + 0.15, h + 0.4);
        check(std::fabs(hit0 - peakDb(in, h, h + 0.015)) < 0.1, "TRANSIENT at 50/50 leaves the hit as it was");
        check(peakDb(up, h, h + 0.015) - hit0 > 3, "ATTACK 100 lifts the hit's first 15 ms by " + f1(peakDb(up, h, h + 0.015) - hit0) + " dB (over 3)");
        check(hit0 - peakDb(down, h, h + 0.015) > 3, "ATTACK 0 lowers it by " + f1(hit0 - peakDb(down, h, h + 0.015)) + " dB (over 3)");
        check(std::fabs(rmsDb(up, h + 0.15, h + 0.4) - body0) < 1.5, "the body under ATTACK 100: within " + f1(rmsDb(up, h + 0.15, h + 0.4) - body0) + " dB");
        check(rmsDb(sus, h + 0.15, h + 0.4) - body0 > 2, "SUSTAIN 100 lifts the body by " + f1(rmsDb(sus, h + 0.15, h + 0.4) - body0) + " dB (over 2)");
    }
    // ---- 6. the cost
    for (int type : { INS_COMPRESSOR, INS_TRANSIENT }) {
        const auto in = sine(10.0, [](double) { return 0.5; });
        const auto t0 = std::chrono::steady_clock::now();
        run(type, in, 100, [](double, float* p) { p[0] = 60; p[1] = 50; p[2] = 50; p[3] = 50; });
        const double ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(in.size());
        std::printf("     %s: %.1f ns a stereo sample (%.3f%% of a core at 48 kHz)\n", type == INS_COMPRESSOR ? "COMPRESSOR" : "TRANSIENT", ns, ns * SR / 1e7);
        check(ns < 200, std::string(type == INS_COMPRESSOR ? "COMPRESSOR" : "TRANSIENT") + " costs under 200 ns a sample");
    }
    std::printf("%s: %d failure(s)\n", failures ? "FAIL" : "ok", failures);
    return failures ? 1 : 0;
}
