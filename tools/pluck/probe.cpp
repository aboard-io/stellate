// PLUCK LAB, the renderer: one note of a kind's model, natively, as the engine starts, blocks and ticks it. Not a test.
// Built by lab.py. stdin, a line a note: out.f32 TYPE model key vel held seconds pos posY posZ damp snap cons seed cents
// (TYPE GUITAR or PHYS, or STRUCK: a skin by its place in StruckTables.h, cons its noise; pos, posY and posZ 0..127; damp, snap and cons 0..100). With GUITAR_FIT, --prof MODEL FILE plays
// a GUITAR model from a file's numbers, --skin N FILE a skin. `cost TYPE model`: ns a sample a voice by key.
#include "Guitar.h"
#include "Kinds.h"
#include "Model.h"
#include "Struck.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#ifdef GUITAR_FIT
namespace s88::struck { bool read(int which, const char* path); }
#endif
using namespace s88;
namespace {
struct Voice { alignas(16) float buf[kind::memLen]; alignas(16) unsigned char st[kind::stateBytes]; };
struct Spec { int type = OP_GUITAR, model = 0, key = 60, vel = 80; double held = 3, seconds = 4, pos = 64, posY = 64, posZ = 0, damp = 50, snap = 50, cons = 50; unsigned seed = 1; double cents = 0; };
int typeOf(const char* s) { return !std::strcmp(s, "STRUCK") ? -1 : !std::strcmp(s, "PHYS") ? OP_PHYS : OP_GUITAR; }
std::vector<float> play(const Spec& s, double* ns = nullptr) {
    static Voice v;
    if (s.type < 0) {
        const struck::Skin& k = struck::skinOf(s.model);
        struck::Play p; p.vel = float(s.vel) / 127; p.hard = float(s.pos / 127); p.place = float(s.posY / 127); p.press = float(s.posZ / 127);
        p.damp = float(s.damp / 100); p.noise = float(s.cons / 100); p.seed = s.seed; p.tune = std::pow(2.0, (s.key - k.key + s.cents / 100) / 12);
        const auto t0 = std::chrono::steady_clock::now();
        struck::start(v.buf, k, p);
        std::vector<float> y(size_t(s.seconds * 48000), 0.f); size_t i = 0;
        for (; i < y.size(); ++i) { if (i % 128 == 0) { p.held = i < s.held * 48000; struck::control(v.buf, k, p); } y[i] = struck::tick(v.buf); if (struck::done(v.buf)) break; }
        if (ns) *ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(std::max<size_t>(1, i));
        return y;
    }
    Op o; o.type = s.type; o.wave = s.model; o.damp = float(s.damp); o.snap = float(s.snap); o.cons = float(s.cons);
    kind::Ctl c; c.op = &o; c.sr = 48000; c.note = s.key; c.hz = c.key = 440 * std::pow(2.0, (s.key - 69 + s.cents / 100) / 12.0);
    c.wave = s.model; c.vel = float(s.vel) / 127; c.seed = s.seed; c.env = 1;
    c.pos = float(s.pos / 127); c.posY = float(s.posY / 127); c.posZ = float(s.posZ / 127); c.damping = float(s.damp / 100);
    std::memset(&v, 0, sizeof v);
    kind::Mem m { v.buf, v.st };
    const kind::Model& M = kind::defOf(s.type)->models[s.model];
    const auto t0 = std::chrono::steady_clock::now();
    M.start(m, c);
    const int n = int(s.seconds * c.sr);
    std::vector<float> y(size_t(n), 0.f);
    int i = 0;
    for (; i < n; ++i) {
        if (i % 128 == 0) { c.held = i < s.held * c.sr; c.n = 128; c.now = uint64_t(i); M.block(m, c); }
        y[size_t(i)] = M.tick(m, 0);
        if (M.done && M.done(m)) break;
    }
    if (ns) *ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / std::max(1, i);
    return y;
}
} // namespace
int main(int argc, char** argv) {
    if (argc > 3 && !std::strcmp(argv[1], "cost")) {
        for (int key = 28; key <= 88; key += 12) {
            Spec s; s.type = typeOf(argv[2]); s.model = std::atoi(argv[3]); s.key = key; s.held = s.seconds = 2;
            double best = 1e9; for (int r = 0; r < 5; ++r) { double ns; play(s, &ns); best = std::min(best, ns); }
            double b2 = 1e9; s.held = s.seconds = 0.05; for (int r = 0; r < 20; ++r) { double ns; play(s, &ns); b2 = std::min(b2, ns); }
            std::printf(" %d %.0f(%.0f)", key, best, b2);
        }
        std::printf("  ns a sample over 2 s (over the first 50 ms, the start in it)\n");
        return 0;
    }
#ifdef GUITAR_FIT
    for (int a = 1; a + 2 < argc; ++a) if (!std::strcmp(argv[a], "--skin")) { if (!struck::read(std::atoi(argv[a + 1]), argv[a + 2])) return 1; a += 2; }
    for (int a = 1; a + 2 < argc; ++a) if (!std::strcmp(argv[a], "--prof")) { guitar::fit::read(std::atoi(argv[a + 1]), argv[a + 2]); a += 2; }
#endif
    char line[1024];
    while (std::fgets(line, sizeof line, stdin)) {
        char out[700], ty[16]; Spec s;
        if (std::sscanf(line, "%699s %15s %d %d %d %lf %lf %lf %lf %lf %lf %lf %lf %u %lf", out, ty, &s.model, &s.key, &s.vel, &s.held, &s.seconds,
                        &s.pos, &s.posY, &s.posZ, &s.damp, &s.snap, &s.cons, &s.seed, &s.cents) < 7) continue;
        s.type = typeOf(ty);
        const std::vector<float> y = play(s);
        FILE* f = std::fopen(out, "wb"); if (!f) return 1;
        std::fwrite(y.data(), 4, y.size(), f); std::fclose(f);
    }
}
