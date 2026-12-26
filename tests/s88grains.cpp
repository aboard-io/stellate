// THE GRANULAR OSCILLATOR (docs/STELLATE88.md 56.2): SPECTRA's GRAINS model, driven directly over a sample made here,
// listen-free. The grains are begun DENSITY times a second (counted, and seen as bursts on a steady sample); they
// play at the key's pitch (the spectrum's peak); SPRAY throws them by the note's own dice (the same seed the same grains,
// another seed others; no SPRAY, no dice); SPRD spreads their pitch; the window's shape moves its peak; the level
// stays put across DENSITY and SIZE; and every value of the knobs stays finite and bounded.
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/Model.h"
#include "../src/stellate88/Samples.h"
#include <cmath>
#include <cstdio>
#include <memory>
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
constexpr int BLOCK = 64;
const int GRAINS = 3; // SPECTRA's fourth model

Sample made(int n, double hz, int root) { // a sample: a sine at hz (or 1s when hz is 0), its root key root
    Sample s;
    s.rate = int(SR);
    s.root = root;
    auto d = std::make_shared<std::vector<float>>(size_t(n));
    for (int i = 0; i < n; ++i) (*d)[size_t(i)] = hz > 0 ? float(0.5 * std::sin(2 * M_PI * hz * i / SR)) : 1.f;
    s.data = std::make_shared<Frames>(std::move(*d));
    return s;
}
struct Knobs { float pos = 0.3f, size = 0.5f, spray = 0, dens = 50, detune = 0, pw = 50; };
// secs of the model at key `note`, its count of grains begun after
std::vector<float> play(const Sample& sm, int note, const Knobs& k, uint32_t seed = 7, double secs = 1, long* begun = nullptr) {
    Op o;
    o.type = OP_SPECTRA;
    o.wave = GRAINS;
    o.keytrack = 1;
    o.dens = k.dens;
    o.detune = k.detune;
    o.pw = k.pw;
    kind::Ctl c;
    c.op = &o;
    c.smp = &sm;
    c.hz = 440 * std::pow(2.0, (note - 69) / 12.0);
    c.sr = SR;
    c.note = note;
    c.wave = GRAINS;
    c.seed = seed;
    c.pos = k.pos; c.posY = k.size; c.posZ = k.spray;
    static kind::State st;
    static float buf[kind::memLen];
    kind::noteOn(st, buf, c);
    std::vector<float> out;
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        c.n = BLOCK;
        kind::control(st, buf, c);
        for (int i = 0; i < BLOCK; ++i) out.push_back(kind::tickCopy(st, buf, 0, 0));
    }
    if (begun != nullptr) *begun = kind::grainsBegun(st.st);
    return out;
}
double rms(const std::vector<float>& a, size_t i0 = 0) { double e = 0; for (size_t i = i0; i < a.size(); ++i) e += double(a[i]) * a[i]; return std::sqrt(e / double(a.size() - i0)); }
double peak(const std::vector<float>& a) { double m = 0; for (float v : a) m = std::max(m, double(std::fabs(v))); return m; }
// the pitch as the spectrum's peak (a Hann window, scanned cent by cent within a fifth of want); grains overlapping
// at other phases beat, so zero crossings would count the beats too
double peakHz(const std::vector<float>& a, size_t i0, double want) {
    const size_t n = a.size() - i0;
    double best = 0, bh = want;
    for (int c = -700; c <= 700; ++c) {
        const double hz = want * std::pow(2.0, c / 1200.0);
        double re = 0, im = 0;
        for (size_t i = 0; i < n; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(n)), p = 2 * M_PI * hz * double(i) / SR; re += a[i0 + i] * w * std::cos(p); im += a[i0 + i] * w * std::sin(p); }
        if (re * re + im * im > best) { best = re * re + im * im; bh = hz; }
    }
    return bh;
}
// bursts: a steady sample under short grains apart is silence, a grain, silence: count where it leaves silence
int bursts(const std::vector<float>& a) { int n = 0; for (size_t i = 1; i < a.size(); ++i) if (a[i - 1] <= 1e-6f && a[i] > 1e-6f) ++n; return n; }
double cents(double hz, double want) { return 1200 * std::log2(hz / want); }
} // namespace

int main() {
    const Sample sine = made(48000 * 3, 440, 69), dc = made(48000 * 3, 0, 60);
    // ---------------------------------------------------------------- DENSITY: grains a second
    for (float d : { 0.f, 25.f, 50.f, 75.f }) {
        const double want = 2 * std::pow(100.0, d / 100);
        long n = 0;
        Knobs k; k.dens = d; k.size = 0; // (5 ms grains: apart from each other up to 200 a second)
        const auto a = play(dc, 60, k, 7, 2, &n);
        check(std::fabs(double(n) - 2 * want) <= 1.0, "DENSITY " + std::to_string(int(d)) + ": " + std::to_string(n) + " grains begun in two seconds, " + std::to_string(int(2 * want)) + " wanted (the first at once)");
        check(bursts(a) == int(n) || bursts(a) == int(n) - 1, "  each one heard as a burst on a steady sample (" + std::to_string(bursts(a)) + ")");
    }
    { long n = 0; Knobs k; k.dens = 50; k.size = 0; k.spray = 1; play(dc, 60, k, 7, 4, &n);
      check(std::fabs(double(n) / 4 - 20) < 2.5, "SPRAY throws the starts, not the count: " + std::to_string(n) + " grains in four seconds at 20 a second"); }

    // ---------------------------------------------------------------- the key's pitch
    for (int note : { 57, 69, 76, 81 }) {
        Knobs k; k.dens = 75; k.size = 0.6f;
        const auto a = play(sine, note, k);
        const double want = 440 * std::pow(2.0, (note - 69) / 12.0), hz = peakHz(a, 4800, want);
        check(std::fabs(cents(hz, want)) < 3, "key " + std::to_string(note) + ": the grains at " + std::to_string(hz) + " Hz, " + std::to_string(want) + " wanted (the spectrum's peak)");
    }
    {
        Knobs k; k.dens = 75; k.size = 0.6f; k.detune = 100;
        const auto a = play(sine, 69, k), b = play(sine, 69, Knobs { 0.3f, 0.6f, 0, 75, 0, 50 });
        const double hz = peakHz(a, 4800, 440);
        double diff = 0; for (size_t i = 0; i < a.size(); ++i) diff += std::fabs(double(a[i]) - b[i]);
        check(std::fabs(cents(hz, 440)) < 25 && diff > 100, "SPRD 100: the grains about the key's pitch (" + std::to_string(int(hz + 0.5)) + " Hz), each a little off it");
    }

    // ---------------------------------------------------------------- SPRAY: the note's own dice
    {
        Knobs k; k.spray = 0.8f; k.dens = 70;
        const auto a = play(sine, 64, k, 11), b = play(sine, 64, k, 11), c = play(sine, 64, k, 12);
        check(a == b, "the same note's seed: the same grains, sample for sample");
        check(a != c, "another seed: other grains");
        Knobs z; z.dens = 70;
        check(play(sine, 64, z, 11) == play(sine, 64, z, 12), "no SPRAY and no SPRD: no dice, whatever the seed");
    }

    // ---------------------------------------------------------------- the window
    {
        auto at = [&](float pw) { // where in a lone grain its peak falls, as a share of it
            Knobs k; k.dens = 0; k.size = 0.5f; k.pw = pw;
            const auto a = play(dc, 60, k, 7, 0.2);
            size_t s = 0, e = 0, m = 0;
            for (size_t i = 1; i < a.size(); ++i) { if (a[i - 1] <= 1e-6f && a[i] > 1e-6f && s == 0) s = i; if (s && !e && a[i] <= 1e-6f && i > s) e = i; }
            for (size_t i = s; i < e; ++i) if (a[i] > a[m]) m = i;
            return e > s ? double(m - s) / double(e - s) : -1.0;
        };
        const double hann = at(50), struck = at(100), square = at(0);
        check(hann > 0.4 && hann < 0.6, "WINDOW 50: a raised cosine, its top in the middle (" + std::to_string(hann) + ")");
        check(struck >= 0 && struck < 0.1, "WINDOW 100: struck, its top at the start (" + std::to_string(struck) + ")");
        check(square >= 0 && square < 0.1, "WINDOW 0: square-shouldered, full almost at once (" + std::to_string(square) + ")");
    }

    // ---------------------------------------------------------------- the level, and the knobs' ends
    {
        Knobs thin; thin.dens = 60; thin.size = 0.6f;
        Knobs thick; thick.dens = 100; thick.size = 1;
        const double a = rms(play(sine, 69, thin), 24000), b = rms(play(sine, 69, thick), 24000);
        check(b / a > 0.4 && b / a < 2.5, "the level kept across DENSITY and SIZE (" + std::to_string(a) + " thin, " + std::to_string(b) + " thick)");
        bool ok = true;
        for (float d : { 0.f, 100.f }) for (float s : { 0.f, 1.f }) for (float p : { 0.f, 1.f }) for (float w : { 0.f, 100.f }) {
            Knobs k; k.dens = d; k.size = s; k.spray = p; k.pw = w; k.pos = p; k.detune = 100;
            const auto x = play(sine, 100, k, 3, 0.5);
            for (float v : x) if (!std::isfinite(v)) ok = false;
            if (peak(x) > 4) ok = false;
        }
        check(ok, "every corner of the knobs finite and bounded, the top key too");
        Sample none; long n = 0; Knobs k;
        check(peak(play(none, 60, k, 1, 0.1, &n)) == 0, "no sample: silence");
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
