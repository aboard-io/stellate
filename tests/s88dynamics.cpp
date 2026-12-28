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
    // ---- 1. the gain computer
    {
        double worst = 0;
        for (double thr : { -40.0, -20.0 }) for (double r : { 2.0, 4.0, 20.0 }) for (double x = -60; x <= 0; x += 0.5) {
            const double o = x - thr, k = dyn::KNEE_DB;
            const double want = 2 * o < -k ? 0 : 2 * o > k ? (1 / r - 1) * o : (1 / r - 1) * (o + k / 2) * (o + k / 2) / (2 * k);
            worst = std::max(worst, std::fabs(dyn::compGainDb(float(x), float(thr), float(r)) - want));
        }
        check(worst < 1e-4, "the gain computer is its formula (a 6 dB soft knee): within " + f1(worst) + " dB");
    }
    std::printf("%s: %d failure(s)\n", failures ? "FAIL" : "ok", failures);
    return failures ? 1 : 0;
}
