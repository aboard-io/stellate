// The oscillators' edges (Antialias.h, FineStep): what folds back under 20 kHz, how far the top is down against a true
// saw's, a wave's loudness from note to note, the SIMD voices against the scalar reference bit for bit, the time.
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
std::vector<float> play(const std::string& ops, const std::vector<int>& notes, double secs, bool simd = true, const std::string& mod = "", double* cpu = nullptr, const std::string& filter = "\"filter\":0") {
    Studio st;
    st.prepare(SR, BL);
    st.setSong(std::string("{\"v\":4,\"bpm\":120,\"master\":60,\"limits\":{},\"tracks\":[{\"mode\":0,\"level\":80,\"patch\":{\"algo\":11,\"slop\":0,") + filter + ",\"ops\":["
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
        double worst = -300, mean = 0, lo = 300, hi = -300;
        for (const int n : notes) {
            const auto x = play(w.op, { n }, 1);
            const double d = folded(x, w.op.find("\"sub\"") != std::string::npos ? hz(n) / 2 : hz(n));
            worst = std::max(worst, d); mean += d / double(notes.size());
            if (n <= 72) { lo = std::min(lo, level(x)); hi = std::max(hi, level(x)); }
        }
        std::printf("     %-15s folded under 20 kHz, C3 to C8: worst %.1f mean %.1f dB; loudness %.2f dB apart, C3 to C5\n", w.name, worst, mean, hi - lo);
        check(worst < -60 && hi - lo < 0.5, std::string(w.name) + ": clean at every note, and as loud");
    }
    double top = 0;
    folded(play(waves[0].op, { 48 }, 1), hz(48), &top);
    std::printf("     a saw's harmonic at 15 kHz against a true one's: %.1f dB\n", top);
    check(std::fabs(top) < 0.3, "the top is all there");
    // a triangle's corners, and BEND's: the wave's two halves at two speeds
    for (const W& w : { W { "triangle", osc("\"wave\":1") }, W { "bent sine", osc("\"wave\":0,\"bend\":80") }, W { "bent triangle", osc("\"wave\":1,\"bend\":80") },
                        W { "bent saw", osc("\"wave\":2,\"bend\":80") }, W { "bent pulse", osc("\"wave\":3,\"pw\":30,\"bend\":80") } }) {
        double worst = -300;
        std::printf("     %-15s folded:", w.name);
        for (const int n : { 36, 60, 84, 103 }) { const double d = folded(play(w.op, { n }, 1), hz(n)); worst = std::max(worst, d); std::printf(" %.1f", d); }
        std::printf(" dB at C2, C4, C6, G7\n");
        check(worst < (w.op.find("\"wave\":0") != std::string::npos ? -50 : -80), std::string(w.name) + ": clean"); // (a bent sine has its bends too, not only its corners)
    }
    // hard sync: an operator restarted by a silent one, seven semitones and nineteen over it, from either side of it
    const std::string master = "{\"type\":\"OSC\",\"level\":0,\"wave\":0,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}";
    struct Y { const char* name; int wave; double most; }; // (a triangle's own corners are what is left of it)
    for (const Y& y : { Y { "sine", 0, -70 }, Y { "triangle", 1, -50 }, Y { "saw", 2, -80 }, Y { "pulse", 3, -80 } }) for (const bool after : { true, false }) {
        double worst = -300;
        for (const char* over : { "\"coarse\":7,\"fine\":30", "\"coarse\":19,\"fine\":40" }) for (const int n : { 36, 48, 60, 72, 84 }) {
            const std::string slave = osc("\"wave\":" + std::to_string(y.wave) + ",\"sync\":" + (after ? "1," : "2,") + over);
            worst = std::max(worst, folded(play(after ? master + "," + slave : slave + "," + master, { n }, 1), hz(n)));
        }
        std::printf("     synced %-8s %s its master: worst %.1f dB, C2 to C6\n", y.name, after ? "after " : "before", worst);
        check(worst < y.most, std::string("hard sync, ") + y.name + ": clean");
    }
    // a level on the move: a low sine dying away has nothing over 1.5 kHz (it stepped each 16 samples once, a buzz at 3 kHz)
    for (const int d : { 100, 300 }) {
        const auto x = play("{\"type\":\"OSC\",\"wave\":0,\"level\":60,\"env\":{\"a\":1,\"d\":" + std::to_string(d) + ",\"s\":0,\"r\":100}}", { 55 }, 0.5);
        const auto m = power(x, 960, 8192);
        double all = 0, over = 0;
        for (size_t i = 0; i < m.size(); ++i) { all += m[i]; if (double(i) * SR / 8192 > 1500) over += m[i]; }
        const double buzz = 10 * std::log10(over / all);
        std::printf("     a sine's %d ms decay: %.1f dB over 1.5 kHz\n", d, buzz);
        check(buzz < -80, "a level moves in a line");
    }
    // a filter with DRIVE 0 adds nothing of its own, and DRIVE brings its curve in with no step
    const auto bent = [&](const std::string& filter) { // a loud sine's harmonics
        const auto m = power(play("{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}", { 48 }, 1, true, "", nullptr, filter), 9600, 32768);
        double all = 0, over = 0;
        for (size_t i = 0; i < m.size(); ++i) { all += m[i]; if (double(i) * SR / 32768 > 1.5 * hz(48)) over += m[i]; }
        return 10 * std::log10(over / all);
    };
    std::printf("     a loud sine's harmonics:");
    for (const int f : { 0, 1, 2, 3, 4, 5 }) for (const int d : { 0, 4, 16 }) std::printf("%s%.0f", d ? " " : f ? "; filter " : " no filter ", bent("\"filter\":" + std::to_string(f) + ",\"cut\":" + (f == 4 ? "10" : f == 3 || f == 5 ? "60" : "127") + ",\"res\":0,\"drive\":" + std::to_string(d)));
    std::printf(" dB at DRIVE 0, 4 and 16\n");
    check(bent("\"filter\":1,\"cut\":127,\"res\":0,\"drive\":0") < -90, "a filter is clean at DRIVE 0");
    // two filters, the drive between them: the first says what is bent, the second tames what comes out
    const auto pair = [&](const std::string& f) { return std::string("\"cut\":127,\"res\":0,\"filter\":1,") + f; };
    const double alone = bent(pair("\"drive\":60")), after = bent(pair("\"drive\":60,\"filter2\":2,\"cut2\":30")), open = bent(pair("\"drive\":60,\"filter2\":1")), clean2 = bent(pair("\"drive\":0,\"filter2\":1,\"push\":24"));
    const double pushed = bent(pair("\"drive\":20,\"filter2\":1,\"push\":12")), unpushed = bent(pair("\"drive\":20,\"filter2\":1"));
    std::printf("     a loud sine's harmonics at DRIVE 60: one filter %.0f dB, a second one open %.0f, closed on the note %.0f; two filters at DRIVE 0 %.0f; at DRIVE 20 %.0f, PUSH 12 %.0f\n", alone, open, after, clean2, unpushed, pushed);
    check(std::fabs(open - alone) < 1 && after < alone - 20, "the second filter comes after the drive");
    check(clean2 < -90 && pushed > unpushed + 3, "PUSH drives harder, and does nothing at DRIVE 0");
    { // the first before it: a saw with only its fundamental left has harmonics again
        const auto rich = [&](const std::string& f) { const auto m = power(play(osc("\"wave\":2"), { 48 }, 1, true, "", nullptr, f), 9600, 32768); double all = 0, over = 0; for (size_t i = 0; i < m.size(); ++i) { all += m[i]; if (double(i) * SR / 32768 > 2.5 * hz(48)) over += m[i]; } return 10 * std::log10(over / all); };
        const double one = rich("\"filter\":2,\"cut\":30,\"res\":0,\"drive\":60"), two = rich("\"filter\":2,\"cut\":30,\"res\":0,\"drive\":60,\"filter2\":1,\"push\":18");
        std::printf("     a saw closed down to its first partials: over them %.0f dB with one filter, %.0f with two\n", one, two);
        check(two > one + 10, "the first filter comes before the drive");
    }
    // the lanes and the reference: unison, PWM from an LFO, PM from a second operator, a chord out of step
    const std::string four[] = { osc("\"wave\":2,\"unison\":5,\"detune\":20"), osc("\"wave\":3,\"pw\":40,\"unison\":3"), osc("\"wave\":13,\"pos\":70"), osc("\"wave\":1") + "," + osc("\"wave\":2,\"bend\":60") + "," + osc("\"wave\":3,\"pw\":30,\"bend\":90") + "," + osc("\"wave\":0,\"bend\":40"), osc("\"wave\":1,\"fb\":20,\"bend\":50"), osc("\"wave\":3,\"sub\":50") + "," + osc("\"wave\":2") };
    bool same = true;
    for (const auto& ops : four) for (const char* mod : { "", "{\"src\":2,\"dst\":\"OP A PW\",\"amt\":60},{\"src\":2,\"dst\":\"PITCH\",\"amt\":3}" }) {
        const auto a = play(ops, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, true, mod), b = play(ops, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, false, mod);
        same = same && a.size() == b.size() && std::memcmp(a.data(), b.data(), a.size() * sizeof(float)) == 0;
    }
    for (const char* f : { "\"filter\":1,\"cut\":90,\"drive\":0", "\"filter\":2,\"cut\":90,\"res\":60,\"drive\":5", "\"filter\":0,\"drive\":3", "\"filter\":4,\"cut\":50,\"drive\":40" }) for (const char* mod : { "", "{\"src\":2,\"dst\":\"DRIVE\",\"amt\":30}" }) {
        const std::string wide = osc("\"wave\":2,\"unison\":3") + "," + osc("\"wave\":1");
        const auto a = play(wide, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, true, mod, nullptr, f), b = play(wide, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, false, mod, nullptr, f);
        same = same && std::memcmp(a.data(), b.data(), a.size() * sizeof(float)) == 0;
    }
    for (const char* f : { "\"filter\":4,\"cut\":40,\"drive\":30,\"filter2\":2,\"cut2\":80,\"res2\":50,\"fenv2\":30,\"push\":9", "\"filter\":0,\"drive\":10,\"filter2\":3,\"cut2\":70", "\"filter\":2,\"cut\":70,\"filter2\":5,\"cut2\":60,\"res2\":80,\"grit\":1" })
        for (const char* mod : { "", "{\"src\":2,\"dst\":\"FILTER 2 CUTOFF\",\"amt\":40},{\"src\":2,\"dst\":\"FILTER 2 PUSH\",\"amt\":50},{\"src\":2,\"dst\":\"DRIVE\",\"amt\":20}" }) {
            const std::string wide = osc("\"wave\":2,\"unison\":3") + "," + osc("\"wave\":3");
            const auto a = play(wide, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, true, mod, nullptr, f), b = play(wide, { 40, 55, 71, 90, 97, 103, 107 }, 0.5, false, mod, nullptr, f);
            same = same && std::memcmp(a.data(), b.data(), a.size() * sizeof(float)) == 0;
        }
    check(same, "the SIMD voices and the scalar reference, bit for bit");
    double best = 1e9, x = 0;
    for (int k = 0; k < 5; ++k) { play(osc("\"wave\":2,\"unison\":4"), { 48, 52, 55, 60, 64, 67, 72, 76 }, 4, true, "", &x); best = std::min(best, x); }
    std::printf("     eight voices of four saws: %.2f%% of a core\n", best);
    std::printf(failures ? "%d FAILED\n" : "EDGE TESTS PASSED\n", failures);
    return failures ? 1 : 0;
}
