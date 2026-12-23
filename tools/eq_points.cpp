// The strip EQ's response, measured: an impulse through StripEq (src/stellate88/Eq.cpp) at many settings, and what came out
// at 41 frequencies. The Studio draws the same curve in JavaScript (M.eqCurve in ui/model.js); tests/eq-curve.test.mjs
// holds that to these points. After a change to the EQ:
//   cmake -S . -B build && cmake --build build --target s88eqpoints && build/s88eqpoints > tests/fixtures/eq-response.json
#include <cmath>
#include <cstdio>
#include <vector>
#include "../src/stellate88/Eq.h"

using namespace s88;

namespace {
constexpr int POINTS = 41;
double hzAt(int i) { return 20 * std::pow(1000.0, double(i) / (POINTS - 1)); }
bool first = true;

void row(const EqSettings& s, double sr) {
    StripEq q;
    q.prepare(sr);
    const int block = 256, n = int(sr) / block * block; // (a second: the lowest shelf has long died away)
    std::vector<float> L(size_t(n), 0.f), R(size_t(n), 0.f);
    L[0] = R[0] = 1;
    for (int at = 0; at < n; at += block) q.process(s, &L[size_t(at)], &R[size_t(at)], block);
    std::printf("%s\n[%g,%g,%g,%g,%g,%g,%g,%g,%g", first ? "" : ",", sr, double(s.cut), double(s.low), double(s.lowF), double(s.mid), double(s.midF), double(s.midQ), double(s.high), double(s.highF));
    first = false;
    for (int i = 0; i < POINTS; ++i) {
        const double w = 2 * 3.14159265358979323846 * hzAt(i) / sr;
        double re = 0, im = 0;
        for (int k = 0; k < n; ++k) { re += double(L[size_t(k)]) * std::cos(w * k); im -= double(L[size_t(k)]) * std::sin(w * k); }
        std::printf(",%.0f", 10000 * std::log10(re * re + im * im) + 0.0); // thousandths of a dB
    }
    std::printf("]");
}
} // namespace

int main() {
    std::printf("{\"what\":\"The strip EQ measured by tools/eq_points.cpp. A row: rate, cut, low, lowF, mid, midF, midQ, high, highF, then thousandths of a dB at 41 frequencies, 20 Hz to 20 kHz in even ratios\",\"rows\":[");
    for (double sr : { 44100., 48000. }) {
        for (float gain : { 0.f, 48.f, 63.f, 64.02f, 89.2f, 127.f }) {
            for (float f : { 0.f, 40.f, 90.f, 127.f }) {
                EqSettings lo; lo.low = gain; lo.lowF = f; row(lo, sr);
                EqSettings hi; hi.high = gain; hi.highF = f; row(hi, sr);
            }
            if (gain > 63 && gain < 65) continue;
            for (float f : { 0.f, 55.f, 100.f, 127.f }) for (float w : { 0.f, 51.f, 127.f }) { EqSettings b; b.mid = gain; b.midF = f; b.midQ = w; row(b, sr); }
        }
        for (float c : { 1.f, 40.f, 64.f, 100.f, 127.f }) { EqSettings s; s.cut = c; row(s, sr); }
    }
    // every band at once, anywhere on its knobs
    unsigned seed = 88;
    auto knob = [&] { seed = seed * 1664525u + 1013904223u; return float((seed >> 16) % 1271) / 10.f; };
    for (int i = 0; i < 60; ++i) {
        EqSettings s;
        s.low = knob(); s.lowF = knob(); s.mid = knob(); s.midF = knob(); s.midQ = knob(); s.high = knob(); s.highF = knob(); s.cut = i % 2 ? knob() : 0;
        row(s, i % 3 == 0 ? 44100 : i % 3 == 1 ? 48000 : 96000);
    }
    EqSettings flat; row(flat, 48000);
    std::printf("\n]}\n");
}
