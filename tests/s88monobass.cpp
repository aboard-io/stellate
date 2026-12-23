// The master's mono bass (MIX MONO BASS) keeps each side where it is: a tone hard left is never louder on the right, whatever its
// pitch. (It was: the side's high-pass turned its phase and the middle's did not, so the two changed places round the corner.)
#include "../src/stellate88/Master.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <memory>
#include <vector>
using namespace s88;
namespace {
constexpr double SR = 48000, TAU = 6.283185307179586;
int bad = 0;
template <class... A> void check(bool ok, const char* f, A... a) { std::printf("%s ", ok ? "ok  " : "FAIL"); std::printf(f, a...); std::printf("\n"); bad += !ok; }
MixSettings plain(int mono, float hz) { MixSettings m {}; m.glue = 0; m.tape = 0; m.comp = 0; m.limiter = 0; m.dither = 0; m.bits = 24; m.monoBass = mono; m.monoHz = hz; return m; }
struct Out { std::vector<float> l, r; };
// a sine at each side's level, `secs` long; mono(second) says whether mono bass is on
template <class F> Out play(double hz, float left, float right, float corner, double secs, F mono) {
    auto M = std::make_unique<Master>(); M->prepare(SR); MixStatus st {}; Out o; float L[128], R[128];
    for (long at = 0; at < long(secs * SR); at += 128) {
        for (int i = 0; i < 128; ++i) { const float x = float(0.25 * std::sin(TAU * hz * double(at + i) / SR)); L[i] = x * left; R[i] = x * right; }
        M->process(L, R, 128, plain(mono(double(at) / SR), corner), false, st);
        o.l.insert(o.l.end(), L, L + 128); o.r.insert(o.r.end(), R, R + 128);
    }
    return o;
}
double rms(const std::vector<float>& a) { double s = 0; const size_t from = a.size() / 2, n = a.size() - from; for (size_t i = 0; i < n; ++i) { const double w = 1 - std::cos(TAU * double(i) / double(n)); s += w * double(a[from + i]) * a[from + i]; } return std::sqrt(s / double(n)); } // (its second half, faded at both ends)
double db(double a, double b) { return 20 * std::log10((a + 1e-12) / (b + 1e-12)); }
// the sharpest corner after the tone has begun: a click stands above the tone
double corner(const std::vector<float>& a) { double m = 0; for (size_t i = size_t(0.1 * SR); i < a.size(); ++i) m = std::max(m, std::fabs(double(a[i]) - 3 * double(a[i - 1]) + 3 * double(a[i - 2]) - double(a[i - 3]))); return m; }
} // namespace
int main() {
    const auto on = [](double) { return 1; }; const auto off = [](double) { return 0; };
    for (const float hz : { 40.f, 120.f, 300.f }) {
        double least = 99, sum = 0, deep = 0, high = 99; bool mirrored = true;
        for (double f = 40; f <= 1000; f *= std::pow(2, 1.0 / 6)) {
            const Out a = play(f, 1, 0, hz, 1.5, on), b = play(f, 0, 1, hz, 1.5, on), was = play(f, 1, 0, hz, 1.5, off);
            const double lean = db(rms(a.l), rms(a.r)); least = std::min(least, lean); mirrored = mirrored && a.l == b.r && a.r == b.l;
            std::vector<float> s(a.l.size()), t(a.l.size()); for (size_t i = 0; i < s.size(); ++i) { s[i] = a.l[i] + a.r[i]; t[i] = was.l[i] + was.r[i]; }
            sum = std::max(sum, std::fabs(db(rms(s), rms(t)))); if (f <= hz / 2) deep = std::max(deep, lean); if (f >= hz * 3) high = std::min(high, lean);
        }
        check(least >= 0 && mirrored, "%g Hz: hard left, 40 Hz to 1 kHz, is never louder on the right (at least %.3f dB on the left), and the right is its mirror", double(hz), least);
        check(sum < 0.02, "%g Hz: the two sides summed are as they were, within %.4f dB at every pitch", double(hz), sum);
        if (hz / 2 >= 40) check(deep < 1.1, "%g Hz: mono an octave under, %.2f dB apart", double(hz), deep);
        if (hz * 3 <= 1000) check(high > 30, "%g Hz: still wide from three times that, %.1f dB apart", double(hz), high);
    }
    double jump = 0, still = 0;
    for (double f : { 50., 120., 200. }) { jump = std::max(jump, corner(play(f, 1, 0.3f, 120, 2.5, [](double t) { return int(t * 2) & 1; }).l)); still = std::max(still, corner(play(f, 1, 0.3f, 120, 2.5, off).l)); }
    check(jump < still + 5e-5, "switched on and off over a tone: no click, %.6f beside %.6f", jump, still);
    return bad ? 1 : 0;
}
