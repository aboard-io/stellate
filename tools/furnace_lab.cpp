// Measures FURNACE (docs/FURNACE.md) with no engine round it. Sounds are raw stereo floats at 48 kHz.
//   dist F...          how loud they are how often: the sixteen numbers of LOUD in Furnace.cpp
//   even F...          what each curve and amount does to loudness, in LU, over the sounds
//   alias              what folds back, for each curve: a tone at 5 kHz, and at 1245 Hz
//   cost               ns a sample
//   play F OUT q=v... note=N  the sound through these settings (a number, 0..100 each), and its loudness in and out
#include "../src/stellate88/Furnace.h"
#include "../src/stellate88/Maths.h"
#include "../tests/Loudness.h"
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
using namespace s88;
using namespace s88::furnace;
typedef std::vector<float> V;
static const char* NAMES[CURVES] = { "soft", "tape", "valve", "diode", "hard", "fold", "half", "full", "poly", "bits", "noise", "glass", "fractal" };
struct Two { V l, r; };
static Two load(const char* f) {
    Two t; FILE* h = std::fopen(f, "rb"); if (!h) { std::fprintf(stderr, "%s?\n", f); std::exit(1); }
    float b[2]; while (std::fread(b, 4, 2, h) == 2) { t.l.push_back(b[0]); t.r.push_back(b[1]); }
    std::fclose(h); return t;
}
static double rms(const Two& t) { double s = 0; for (size_t i = 0; i < t.l.size(); ++i) s += double(t.l[i]) * double(t.l[i]) + double(t.r[i]) * double(t.r[i]); return std::sqrt(s / (2 * double(t.l.size()))); }
static void scale(Two& t, double g) { for (V* v : { &t.l, &t.r }) for (float& x : *v) x = float(x * g); }
static double lufs(const Two& t) { return meas::loudness(t.l, t.r, 48000).integrated; }
struct P { float p[insertCapacity]; P() { for (int q = 0; q < insertCapacity; ++q) p[q] = unset(q); } float& stage(int i, int q) { return p[STAGES + i * EACH + q]; } };
static float list(int k, int many) { return 100.f * float(k) / float(many - 1); }
static Two run(const P& p, const Two& in, double sr = 48000, double bpm = 120, int note = -1) {
    auto f = fxl::makeFurnace(); f->prepare(sr); f->reset();
    Two o = in; FxCtx c; c.bpm = bpm; c.note = note;
    for (size_t i = 0; i < in.l.size(); i += 128) { const int n = int(std::min<size_t>(128, in.l.size() - i)); f->process(p.p, &o.l[i], &o.r[i], &o.l[i], &o.r[i], n, c); }
    return o;
}
int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    if (what == "dist") {
        double sum[16] = {}; int n = 0;
        for (int k = 2; k < argc; ++k) {
            Two t = load(argv[k]); const double r = rms(t); V a;
            for (size_t i = 0; i < t.l.size(); i += 7) { a.push_back(std::fabs(t.l[i])); a.push_back(std::fabs(t.r[i])); }
            std::sort(a.begin(), a.end());
            for (int q = 0; q < 16; ++q) { double s = 0; const size_t A = a.size() * size_t(q) / 16, B = a.size() * size_t(q + 1) / 16; for (size_t i = A; i < B; ++i) s += double(a[i]) * double(a[i]); sum[q] += s / double(B - A) / r / r; }
            ++n;
        }
        for (double s : sum) std::printf("%.3f, ", std::sqrt(s / n));
        std::printf("\n");
    } else if (what == "even") {
        std::vector<Two> in; std::vector<double> was;
        for (int k = 2; k < argc; ++k) { in.push_back(load(argv[k])); scale(in.back(), 0.1 / rms(in.back())); was.push_back(lufs(in.back())); }
        for (int c = 0; c < CURVES; ++c) for (float lean : { 50.f, 90.f }) {
            std::printf("%-8s lean %3.0f ", NAMES[c], double(lean) * 2 - 100);
            for (int db : { 0, 6, 12, 24, 36, 48 }) {
                P p; p.stage(0, CURVE) = list(c, CURVES); p.stage(0, AMOUNT) = float(db) / 48 * 100; p.stage(0, LEAN) = lean;
                double lo = 99, hi = -99, m = 0;
                for (size_t k = 0; k < in.size(); ++k) { const double d = lufs(run(p, in[k])) - was[k]; lo = std::min(lo, d); hi = std::max(hi, d); m += d / double(in.size()); }
                std::printf(" %5.1f(%5.1f..%4.1f)", m, lo, hi);
            }
            std::printf("\n");
        }
    } else if (what == "alias") {
        // (a tone at a whole number of turns in 16384: what is on no multiple of it has folded)
        for (int c = 0; c < CURVES; ++c) for (int turns : { 425, 1707 }) {
            std::printf("%-8s %4.0f Hz ", NAMES[c], turns * 48000.0 / 16384);
            for (int db : { 6, 20, 36 }) {
                P p; p.stage(0, CURVE) = list(c, CURVES); p.stage(0, AMOUNT) = float(db) / 48 * 100;
                Two t; for (int i = 0; i < 32768; ++i) { const float x = float(0.5 * std::sin(2 * M_PI * turns * i / 16384.0)); t.l.push_back(x); t.r.push_back(x); }
                const Two o = run(p, t);
                double tone = 0, bad = 0;
                for (int b = 8; b < 16000 * 16384 / 48000; ++b) {
                    double re = 0, im = 0; const double w = 2 * M_PI * b / 16384, cw = 2 * std::cos(w); double s1 = 0, s2 = 0;
                    for (int i = 0; i < 16384; ++i) { const double s = double(o.l[size_t(16384 + i)]) + cw * s1 - s2; s2 = s1; s1 = s; }
                    re = s1 - s2 * std::cos(w); im = s2 * std::sin(w); const double e = re * re + im * im;
                    (b % turns == 0 ? tone : bad) += e;
                }
                std::printf(" %2d dB: %6.1f", db, 10 * std::log10(bad / tone + 1e-20));
            }
            std::printf("\n");
        }
    } else if (what == "cost") {
        Two t; uint32_t d = 1; for (int i = 0; i < 48000; ++i) { d = d * 1664525u + 1013904223u; const float x = float(0.3 * std::sin(i * 0.02) + double(int32_t(d)) * 5e-11); t.l.push_back(x); t.r.push_back(-0.7f * x); }
        auto time = [&](const char* n, const P& p) { double best = 1e9; for (int k = 0; k < 5; ++k) { const auto a = std::chrono::steady_clock::now(); run(p, t); best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - a).count() / 48000); } std::printf("%-28s %6.1f ns  %4d said\n", n, best, furnace::cost(p.p)); };
        for (int c = 0; c < CURVES; ++c) { P p; p.stage(0, CURVE) = list(c, CURVES); time(NAMES[c], p); }
        for (int f = 1; f < FILTERS; ++f) { P p; p.stage(0, FILTER) = list(f, FILTERS); time(("tape, filter " + std::to_string(f)).c_str(), p); }
        for (int j = 0; j < JOINS; ++j) for (float fd : { 0.f, 40.f }) { P p; p.p[JOIN] = list(j, JOINS); p.p[FEED] = fd; time(("join " + std::to_string(j) + (fd > 0 ? " and a loop" : "")).c_str(), p); }
        { P p; p.stage(0, ON) = 0; time("nothing", p); p = P(); p.p[RATIO] = 40; time("a compressor", p); p = P(); p.p[MOVEAMOUNT] = 80; time("a follower", p); p = P(); p.p[TONE] = 80; p.p[UNDO] = 100; time("a tilt, undone", p); }
    } else if (what == "play" && argc > 3) {
        P p; int note = -1; for (int k = 4; k < argc; ++k) { int q; float v; std::sscanf(argv[k], "note=%d", &note); if (std::sscanf(argv[k], "%d=%f", &q, &v) == 2 && q >= 0 && q < COUNT) p.p[q] = v; }
        const Two in = load(argv[2]), o = run(p, in, 48000, 120, note);
        std::printf("in %.1f out %.1f LUFS\n", lufs(in), lufs(o));
        if (FILE* h = std::fopen(argv[3], "wb")) { for (size_t i = 0; i < o.l.size(); ++i) { const float b[2] = { o.l[i], o.r[i] }; std::fwrite(b, 4, 2, h); } std::fclose(h); }
    } else if (what == "curves") { // (tests/fixtures/furnace-curves.json: what the page's drawing is held to)
        std::printf("[\n"); bool first = true;
        for (int c = 0; c < CURVES; ++c) for (double db : { 0., 9., 20., 36., 48. }) for (double lean : { -0.7, 0., 0.4 }) {
            std::printf("%s[%d,%g,%g", first ? "" : ",\n", c, db, lean); first = false;
            for (int i = -10; i <= 10; ++i) std::printf(",%.4g", shape(c, db, lean, i * 0.0997));
            std::printf("]");
        }
        std::printf("\n]\n");
    } else std::printf("dist | even | alias | cost | play\n");
}
