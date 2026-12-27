// Measures MORTAR (docs/MORTAR.md) with no engine round it. Sounds are raw stereo floats at 48 kHz, as loud as they reach an insert.
//   dist F...      how loud they are how often: the sixteen numbers of LOUD in Mortar.cpp, their RMS, and that of what is over 900 Hz
//   even F...      what each kind and drive does to loudness, in LU, over the sounds
//   kicks F...     each time that a low end began, what was heard of it, and whether that was taken for a kick
//   cost           ns a sample
//   play F OUT q=v...  the sound through these settings (a number, 0..100 each), and its loudness in and out
#include "../src/stellate88/Mortar.h"
#include "../src/stellate88/Maths.h"
#include "../tests/Loudness.h"
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
using namespace s88;
using namespace s88::mortar;
typedef std::vector<float> V;
struct Two { V l, r; };
static Two load(const char* f) {
    Two t; FILE* h = std::fopen(f, "rb"); if (!h) { std::fprintf(stderr, "%s?\n", f); std::exit(1); }
    float b[2]; while (std::fread(b, 4, 2, h) == 2) { t.l.push_back(b[0]); t.r.push_back(b[1]); }
    std::fclose(h); return t;
}
static double rms(const Two& t) { double s = 0; for (size_t i = 0; i < t.l.size(); ++i) s += double(t.l[i]) * double(t.l[i]) + double(t.r[i]) * double(t.r[i]); return std::sqrt(s / (2 * double(t.l.size()))); }
static double lufs(const Two& t) { return meas::loudness(t.l, t.r, 48000).integrated; }
struct P { float p[insertCapacity] = {}; P() { for (int q = 0; q < insertCapacity; ++q) p[q] = unset(q); } float& operator[](int q) { return p[q]; } };
static Two run(const P& p, const Two& in) {
    auto f = fxl::makeMortar(); f->prepare(48000); f->reset();
    Two o = in; FxCtx c;
    for (size_t i = 0; i < in.l.size(); i += 128) { const int n = int(std::min<size_t>(128, in.l.size() - i)); f->process(p.p, &o.l[i], &o.r[i], &o.l[i], &o.r[i], n, c); }
    return o;
}
static P none() { P p; p[DRIVE] = 0; p[ATTACK] = p[SUSTAIN] = 50; p[CRUNCH] = p[DAMP] = p[UNDER] = p[GLUE] = 0; return p; }
int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    if (what == "dist") {
        double sum[16] = {}; V levels, tops;
        for (int k = 2; k < argc; ++k) {
            Two t = load(argv[k]), h = t; const double r = rms(t); V a;
            double s = 0; const double w = 1 - std::exp(-6.2832 * 900 / 48000); for (size_t i = 0; i < t.l.size(); ++i) { s += (double(t.l[i]) - s) * w; h.l[i] = h.r[i] = float(double(t.l[i]) - s); }
            levels.push_back(float(r)); tops.push_back(float(rms(h)));
            for (size_t i = 0; i < t.l.size(); i += 7) { a.push_back(std::fabs(t.l[i])); a.push_back(std::fabs(t.r[i])); }
            std::sort(a.begin(), a.end());
            for (int q = 0; q < 16; ++q) { double e = 0; const size_t A = a.size() * size_t(q) / 16, B = a.size() * size_t(q + 1) / 16; for (size_t i = A; i < B; ++i) e += double(a[i]) * double(a[i]); sum[q] += e / double(B - A) / r / r; }
        }
        for (double s : sum) std::printf("%.3f, ", std::sqrt(s / double(levels.size())));
        std::sort(levels.begin(), levels.end()); std::sort(tops.begin(), tops.end());
        std::printf("\nRMS, the middle one: %.4f, over 900 Hz %.4f\n", double(levels[levels.size() / 2]), double(tops[tops.size() / 2]));
    } else if (what == "even") {
        std::vector<Two> in; std::vector<double> was;
        for (int k = 2; k < argc; ++k) { in.push_back(load(argv[k])); was.push_back(lufs(in.back())); }
        auto row = [&](const char* n, const P& p) {
            double lo = 99, hi = -99, m = 0;
            for (size_t k = 0; k < in.size(); ++k) { const double d = lufs(run(p, in[k])) - was[k]; lo = std::min(lo, d); hi = std::max(hi, d); m += d / double(in.size()); }
            std::printf("%-22s %5.1f (%5.1f..%4.1f)\n", n, m, lo, hi);
        };
        for (int k = 0; k < KINDS; ++k) for (int db : { 3, 6, 12, 18, 24, 36 }) { P p = none(); p[KIND] = float(50 * k); p[DRIVE] = float(db / 0.36); row(("kind " + std::to_string(k) + " " + std::to_string(db) + " dB").c_str(), p); }
        for (int c : { 20, 50, 100 }) { P p = none(); p[CRUNCH] = float(c); row(("crunch " + std::to_string(c)).c_str(), p); }
        for (int c : { 20, 40, 60, 80, 100 }) { P p = none(); p[GLUE] = 100; p[THRESHOLD] = float(c); row(("glue " + std::to_string(c)).c_str(), p); }
        for (int c : { 0, 25, 75, 100 }) { P p = none(); p[ATTACK] = float(c); row(("attack " + std::to_string(c)).c_str(), p); p = none(); p[SUSTAIN] = float(c); row(("sustain " + std::to_string(c)).c_str(), p); }
        for (int c : { 20, 50, 100 }) { P p = none(); p[UNDER] = float(c); row(("under " + std::to_string(c)).c_str(), p); }
        row("as it starts", P());
    } else if (what == "kicks") {
        for (int k = 2; k < argc; ++k) {
            const Two t = load(argv[k]); std::string n = argv[k]; n = n.substr(n.rfind('/') + 1); n = n.substr(0, n.size() - 4);
            Kick d; d.prepare(48000); int was = 0;
            for (size_t i = 0; i < t.l.size(); ++i) {
                const bool y = d.run(0.5 * (double(t.l[i]) + double(t.r[i])));
                if (d.asked != was) { was = d.asked; const auto& q = d.last; std::printf("%s %.3f %d %.1f %.1f %.2f", n.c_str(), double(i) / 48000, y, q.jump, q.snap, q.busy); for (int h = 0; h < q.many; ++h) std::printf(" %.1f:%.0f", q.half[h], 20 * std::log10(q.loud[h] / q.full + 1e-9)); std::printf("\n"); }
                if (d.held()) std::printf("%s %.3f 2 0 0 0\n", n.c_str(), double(i) / 48000);             }
        }
    } else if (what == "cost") {
        Two t; uint32_t d = 1; for (int i = 0; i < 96000; ++i) { d = d * 1664525u + 1013904223u; const double s = std::fmod(i / 48000.0, 0.5); const float x = float(0.4 * std::exp(-s * 9) * std::sin(2 * M_PI * (50 * s + 4 * (1 - std::exp(-s * 40)))) + std::exp(-s * 30) * double(int32_t(d)) * 5e-11); t.l.push_back(x); t.r.push_back(0.7f * x); }
        auto time = [&](const char* n, const P& p) { double best = 1e9; for (int k = 0; k < 7; ++k) { const auto a = std::chrono::steady_clock::now(); run(p, t); best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - a).count() / 96000); } std::printf("%-28s %6.1f ns\n", n, best); };
        time("nothing on", none()); time("as it starts", P());
        for (int k = 0; k < KINDS; ++k) { P p = none(); p[KIND] = float(50 * k); p[DRIVE] = 40; time(("drive, kind " + std::to_string(k)).c_str(), p); }
        { P p = none(); p[CRUNCH] = 50; time("crunch", p); p = none(); p[DAMP] = 50; time("damp", p); p = none(); p[UNDER] = 50; time("under", p); p = none(); p[GLUE] = 100; time("glue", p); }
        { P p; p[DRIVE] = 50; p[ATTACK] = 70; p[SUSTAIN] = 20; p[CRUNCH] = 50; p[DAMP] = 40; p[UNDER] = 60; time("everything", p); }
    } else if (what == "play" && argc > 3) {
        P p; for (int k = 4; k < argc; ++k) { int q; float v; if (std::sscanf(argv[k], "%d=%f", &q, &v) == 2 && q >= 0 && q < COUNT) p[q] = v; }
        const Two in = load(argv[2]), o = run(p, in);
        std::printf("in %.1f out %.1f LUFS\n", lufs(in), lufs(o));
        if (FILE* h = std::fopen(argv[3], "wb")) { for (size_t i = 0; i < o.l.size(); ++i) { const float b[2] = { o.l[i], o.r[i] }; std::fwrite(b, 4, 2, h); } std::fclose(h); }
    } else if (what == "hits") { // (a hit of 1 kHz, as the picture on its face draws one: tests/fixtures/mortar-hits.json)
        Two in; const int at = 48000; for (int i = 0; i < 48000 * 3; ++i) { const double s = double(i - at) / 48000, e = s < 0 ? 0 : s < .001 ? s / .001 : .55 * std::exp(-(s - .001) / .016) + .45 * std::exp(-(s - .001) / .12); const float x = float(.5 * e * std::sin(2 * M_PI * 1000 * s)); in.l.push_back(x); in.r.push_back(x); }
        const std::vector<std::vector<std::pair<int, float>>> sets = { {}, { { ATTACK, 90 } }, { { ATTACK, 10 } }, { { SUSTAIN, 90 } }, { { SUSTAIN, 15 } }, { { KIND, 0 }, { DRIVE, 33 } }, { { KIND, 50 }, { DRIVE, 33 } }, { { KIND, 100 }, { DRIVE, 66 } }, { { GLUE, 100 }, { THRESHOLD, 40 } }, { { KIND, 50 }, { DRIVE, 20 }, { ATTACK, 70 }, { SUSTAIN, 70 }, { GLUE, 100 }, { THRESHOLD, 50 } } };
        std::printf("[");
        for (size_t k = 0; k < sets.size(); ++k) {
            P p = none(); for (auto [q, v] : sets[k]) p[q] = v;
            const Two o = run(p, in); std::printf("%s\n[{", k ? "," : ""); for (size_t j = 0; j < sets[k].size(); ++j) std::printf("%s\"%d\":%g", j ? "," : "", sets[k][j].first, double(sets[k][j].second)); std::printf("}");
            for (int ms : { 5, 10, 20, 40, 80, 150, 250 }) { double most = 0; for (int i = at + ms * 48 - 48; i < at + ms * 48 + 48; ++i) most = std::max(most, std::fabs(double(o.l[size_t(i)]))); std::printf(",%.1f", 20 * std::log10(most / .5 + 1e-9)); }
            std::printf("]");
        }
        std::printf("]\n");
    } else std::printf("dist | even | kicks | cost | play | hits\n");
}
