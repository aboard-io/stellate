// The oscillators' edges in a song of dsp D (Antialias.h, FineStep) against B and C (the four-sample BLEP): what folds back
// under 20 kHz, how far the top is down, the loudness, the SIMD voices against the scalar reference bit for bit, the time.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000, PI = 3.14159265358979323846;
constexpr int BL = 128;
std::string osc(const std::string& f) { return "{\"type\":\"OSC\",\"level\":60," + f + ",\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}"; }
std::vector<float> play(const char* rev, const std::string& ops, const std::vector<int>& notes, double secs, bool simd = true, const std::string& mod = "", double* cpu = nullptr) {
    Studio st;
    st.prepare(SR, BL);
    st.setSong(std::string("{\"v\":4,\"bpm\":120,\"master\":60,\"machine\":{\"dsp\":\"") + rev + "\"},\"limits\":{},\"tracks\":[{\"mode\":0,\"level\":80,\"patch\":{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":["
        + ops + "],\"mod\":[" + mod + "]},\"patterns\":[{\"len\":16,\"notes\":[]}]}],\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0}}");
    st.engine().setSimd(simd);
    std::vector<float> L(BL), R(BL), out;
    st.engine().process(L.data(), R.data(), nullptr, BL);
    for (const int n : notes) st.engine().noteOn(0, n, 100);
    const auto t0 = std::chrono::steady_clock::now();
    while (double(out.size()) < secs * SR) { st.engine().process(L.data(), R.data(), nullptr, BL); out.insert(out.end(), L.begin(), L.end()); }
    if (cpu != nullptr) *cpu = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / secs * 100;
    return out;
}
std::vector<double> power(const std::vector<float>& x, size_t at, size_t n) {
    std::vector<std::complex<double>> a(n);
    for (size_t i = 0; i < n; ++i) { const double w = 2 * PI * double(i) / double(n); a[i] = double(x[at + i]) * (0.35875 - 0.48829 * std::cos(w) + 0.14128 * std::cos(2 * w) - 0.01168 * std::cos(3 * w)); }
    for (size_t i = 1, j = 0; i < n; ++i) { size_t b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) std::swap(a[i], a[j]); }
    for (size_t len = 2; len <= n; len <<= 1) for (size_t i = 0; i < n; i += len) for (size_t j = 0; j < len / 2; ++j) {
        const auto u = a[i + j], v = a[i + j + len / 2] * std::polar(1.0, -2 * PI * double(j) / double(len)); a[i + j] = u + v; a[i + j + len / 2] = u - v; }
    std::vector<double> m(n / 2);
    for (size_t i = 0; i < m.size(); ++i) m[i] = std::norm(a[i]);
    return m;
}
double hz(int n) { return 440 * std::pow(2, (n - 69) / 12.0); }
// what is under 20 kHz and no harmonic, against the harmonics; top: the harmonic nearest 15 kHz against a true saw's
double folded(const std::vector<float>& x, double f0, double* top = nullptr) {
    const size_t n = 32768;
    const auto m = power(x, 9600, n);
    const double bin = SR / double(n);
    double h = 0, o = 0;
    std::vector<double> e(400);
    for (size_t i = 8; double(i) * bin < 20000; ++i) {
        const double f = double(i) * bin, k = std::round(f / f0);
        if (k >= 1 && std::fabs(f - k * f0) < 6 * bin) { h += m[i]; if (k < 400) e[size_t(k)] += m[i]; } else o += m[i];
    }
    if (top != nullptr) { const int k = std::max(1, int(std::lround(15000 / f0))); *top = 10 * std::log10(e[size_t(k)] / e[1] * k * k); }
    return 10 * std::log10((o + 1e-30) / (h + 1e-30));
}
double level(const std::vector<float>& x) { double e = 0; for (size_t i = 9600; i < x.size(); ++i) e += double(x[i]) * x[i]; return 10 * std::log10(e / double(x.size() - 9600)); }
} // namespace

int main() {
    const std::vector<int> notes = { 48, 60, 72, 84, 91, 96, 100, 103, 106, 108 };
    struct W { const char* name; std::string op; };
    const std::vector<W> waves = { { "saw", osc("\"wave\":2") }, { "pulse 30", osc("\"wave\":3,\"pw\":30") }, { "square and SUB", osc("\"wave\":3,\"pw\":50,\"sub\":60") } };
    for (const auto& w : waves) {
        double worst[2] = { -300, -300 }, mean[2] = {}, off = 0;
        for (const int n : notes) for (int d = 0; d < 2; ++d) {
            const double f = w.op.find("\"sub\"") != std::string::npos ? hz(n) / 2 : hz(n);
            const double db = folded(play(d ? "D" : "C", w.op, { n }, 1), f);
            worst[d] = std::max(worst[d], db); mean[d] += db / double(notes.size());
        }
        for (const int n : { 48, 60, 72 }) off = std::max(off, std::fabs(level(play("D", w.op, { n }, 1)) - level(play("C", w.op, { n }, 1))));
        std::printf("     %-15s folded under 20 kHz, C3 to C8: C worst %.1f mean %.1f dB, D worst %.1f mean %.1f dB; loudness %.2f dB apart\n", w.name, worst[0], mean[0], worst[1], mean[1], off);
        check(worst[1] < -60 && worst[1] < worst[0] - 15 && off < 0.3, std::string(w.name) + ": D is clean at every note, and as loud");
    }
    double tc = 0, td = 0;
    folded(play("C", waves[0].op, { 48 }, 1), hz(48), &tc); folded(play("D", waves[0].op, { 48 }, 1), hz(48), &td);
    std::printf("     a saw's harmonic at 15 kHz against a true one's: C %.1f dB, D %.1f dB\n", tc, td);
    check(std::fabs(td) < 0.3 && tc < -3, "the top is all there");
    // the lanes and the reference: unison, PWM from an LFO, PM from a second operator, a chord out of step
    const std::string four[] = { osc("\"wave\":2,\"unison\":5,\"detune\":20"), osc("\"wave\":3,\"pw\":40,\"unison\":3"), osc("\"wave\":13,\"pos\":70"), osc("\"wave\":3,\"sub\":50") + "," + osc("\"wave\":2") };
    bool same = true;
    for (const auto& ops : four) for (const char* mod : { "", "{\"src\":2,\"dst\":\"OP A PW\",\"amt\":60},{\"src\":2,\"dst\":\"PITCH\",\"amt\":3}" }) for (const char* rev : { "C", "D" }) {
        const auto a = play(rev, ops, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, true, mod), b = play(rev, ops, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, false, mod);
        same = same && a.size() == b.size() && std::memcmp(a.data(), b.data(), a.size() * sizeof(float)) == 0;
    }
    check(same, "the SIMD voices and the scalar reference, bit for bit, in C and in D");
    double cc = 1e9, cd = 1e9, x = 0;
    for (int k = 0; k < 5; ++k) { play("C", osc("\"wave\":2,\"unison\":4"), { 48, 52, 55, 60, 64, 67, 72, 76 }, 4, true, "", &x); cc = std::min(cc, x); play("D", osc("\"wave\":2,\"unison\":4"), { 48, 52, 55, 60, 64, 67, 72, 76 }, 4, true, "", &x); cd = std::min(cd, x); }
    std::printf("     eight voices of four saws: C %.2f%% of a core, D %.2f%%\n", cc, cd);
    std::printf(failures ? "%d FAILED\n" : "EDGE TESTS PASSED\n", failures);
    return failures ? 1 : 0;
}
