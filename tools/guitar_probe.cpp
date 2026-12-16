// The GUITAR kind alone, natively: notes rendered for the fit's judge (tools/guitar_fit.mjs --judge), and what a note
// costs. Not a test. Guitar.cpp is compiled here with GUITAR_FIT, so a model's instrument can be read from a file and
// the literature's tables played in place of the fitted ones. Build, after the native build (cmake --build build):
//   c++ -std=c++17 -O2 -DGUITAR_FIT -Isrc/stellate88 tools/guitar_probe.cpp src/stellate88/Guitar.cpp \
//       build/libs88_engine.a build/libs88_musl_math.a -o build/guitar_probe
//   build/guitar_probe render [--literature] [--prof MODEL FILE] < notes     each line: out.f32 model key vel held seconds
//                                                                             [pos posY posZ damp snap cons seed sr]
//   build/guitar_probe cost [model]        ns a sample a voice, by key, 4 s at mf
// A render line writes the note's samples (float32, little-endian) to out.f32.
#include "Guitar.h"
#include "Kinds.h"
#include "Model.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;

namespace s88 { namespace guitar { namespace fit { const Prof& literature(int m); } } }

namespace {
struct Voice {
    alignas(16) float buf[kind::memLen];
    alignas(16) unsigned char st[kind::stateBytes];
};
const kind::Model* MODELS[6] = { &kind::GUITAR_NYLON, &kind::GUITAR_STEEL, &kind::GUITAR_ELECTRIC, &kind::GUITAR_BASS, &kind::GUITAR_PICKED, &kind::GUITAR_UPRIGHT };

// a Prof read from a file of numbers in the struct's order (tools/guitar_fit.mjs profText)
guitar::Prof readProf(const char* path) {
    guitar::Prof p {};
    FILE* f = std::fopen(path, "r");
    if (!f) { std::fprintf(stderr, "no %s\n", path); std::exit(1); }
    std::vector<double> v; double x;
    while (std::fscanf(f, "%lf", &x) == 1) v.push_back(x);
    std::fclose(f);
    size_t i = 0;
    auto get = [&]() { if (i >= v.size()) { std::fprintf(stderr, "%s: too few numbers\n", path); std::exit(1); } return v[i++]; };
    auto rd = [&](double* a, int n) { for (int k = 0; k < n; ++k) a[k] = get(); };
    p.name = "FILE";
    p.strings = int(get()); rd(p.open, 6); p.scale = get(); p.frets = int(get());
    rd(p.B0, 6); rd(p.la, 6); rd(p.lb, 6); rd(p.lc, 6); rd(p.w, 6); rd(p.gain, 6);
    rd(p.G, guitar::NG); p.hG = get(); rd(p.H, guitar::NH); rd(p.R, guitar::NG); p.polCents = get();
    p.pluckM = get(); rd(p.fc, 3); rd(p.lev, 3);
    p.nBody = int(get()); rd(p.bHz, 6); rd(p.bQ, 6); rd(p.bDb, 6);
    p.pickupM = get(); p.pickHz = get(); p.pickQ = get(); p.symp = get(); p.relLoss = get(); p.relMs = get();
    rd(p.burstDb, guitar::NBURST); p.burstMs = get(); rd(p.burstDyn, 3); p.riseK = get();
    if (i != v.size()) { std::fprintf(stderr, "%s: %zu numbers left over\n", path, v.size() - i); std::exit(1); }
    return p;
}

struct Spec { int model = 0, key = 60, vel = 80; double held = 3, seconds = 4; double pos = 64, posY = 64, posZ = 0, damp = 50, snap = 50, cons = 50; unsigned seed = 1; double sr = 48000; };

std::vector<float> play(const Spec& s) {
    static Voice v;
    Op o;
    o.type = OP_GUITAR; o.wave = s.model;
    o.damp = float(s.damp); o.snap = float(s.snap); o.cons = float(s.cons);
    kind::Ctl c;
    c.op = &o;
    c.hz = 440 * std::pow(2.0, (s.key - 69) / 12.0);
    c.sr = s.sr; c.note = s.key; c.vel = float(s.vel) / 127; c.seed = s.seed;
    c.pos = float(s.pos / 127); c.posY = float(s.posY / 127); c.posZ = float(s.posZ / 127);
    c.held = true;
    std::memset(v.buf, 0, sizeof v.buf);
    std::memset(v.st, 0, sizeof v.st);
    kind::Mem m { v.buf, v.st };
    const kind::Model& M = *MODELS[s.model];
    M.start(m, c);
    const int n = int(s.seconds * s.sr);
    std::vector<float> y(size_t(n), 0.f);
    for (int i = 0; i < n; ++i) {
        if (i % 128 == 0) { c.held = i < s.held * s.sr; M.block(m, c); }
        y[size_t(i)] = M.tick(m, 0);
        if (M.done(m)) break;
    }
    return y;
}
} // namespace

int main(int argc, char** argv) {
    const char* what = argc > 1 ? argv[1] : "render";
    static guitar::Prof over[6];
    for (int a = 2; a < argc; ++a) {
        if (!std::strcmp(argv[a], "--literature")) for (int m = 0; m < 6; ++m) guitar::fit::over[m] = &guitar::fit::literature(m);
        if (!std::strcmp(argv[a], "--prof") && a + 2 < argc) { const int m = std::atoi(argv[a + 1]); over[m] = readProf(argv[a + 2]); guitar::fit::over[m] = &over[m]; a += 2; }
    }
    if (!std::strcmp(what, "render")) {
        char line[1024];
        while (std::fgets(line, sizeof line, stdin)) {
            char out[800]; Spec s;
            const int got = std::sscanf(line, "%799s %d %d %d %lf %lf %lf %lf %lf %lf %lf %lf %u %lf", out, &s.model, &s.key, &s.vel, &s.held, &s.seconds,
                                        &s.pos, &s.posY, &s.posZ, &s.damp, &s.snap, &s.cons, &s.seed, &s.sr);
            if (got < 6) continue;
            const std::vector<float> y = play(s);
            FILE* f = std::fopen(out, "wb");
            if (!f) { std::fprintf(stderr, "cannot write %s\n", out); return 1; }
            std::fwrite(y.data(), sizeof(float), y.size(), f);
            std::fclose(f);
        }
        return 0;
    }
    if (!std::strcmp(what, "cost")) {
        const int m0 = argc > 2 && argv[2][0] != '-' ? std::atoi(argv[2]) : 0;
        for (int m = m0; m <= (argc > 2 && argv[2][0] != '-' ? m0 : 5); ++m) {
            std::printf("%s:", guitar::profOf(m).name);
            const guitar::Prof& p = guitar::profOf(m);
            for (int key = int(p.open[0]); key <= int(p.open[p.strings - 1]) + p.frets; key += 6) {
                Spec s; s.model = m; s.key = key; s.vel = 80; s.held = 4; s.seconds = 4;
                const auto t0 = std::chrono::steady_clock::now();
                std::vector<float> y;
                for (int r = 0; r < 3; ++r) y = play(s);
                const double ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / (3 * s.seconds * s.sr);
                std::printf(" %d %.0f", key, ns);
            }
            std::printf("  (ns a sample, key by key, 4 s at mf)\n");
        }
        return 0;
    }
    std::fprintf(stderr, "render or cost\n");
    return 1;
}
