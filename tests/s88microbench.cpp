// The microcode's speed (docs/STELLATE88.md section 49, "The interpreter's speed"): ns a sample, the best of several
// runs, for
//   - ECHO: the microcode port (ui/micro/echo.json) against the C++ ECHO (Reverb.cpp), as an insert: blocks of 128;
//   - EAST and WEST (THE RACKS, tests/fixtures/micro/*.json, made by ui/spl/racks/*.spl): a voice run LIVE, a sample a
//     call (as Synth.cpp runs it), and the same program in chunks of 64.
// Not a test: a measure (a busy machine reads slow). Native: build-x/s88microbench. Wasm: tools/microbench_wasm.sh.
#include "../src/stellate88/Json.h"
#include "../src/stellate88/Micro.h"
#include "../src/stellate88/Model.h"
#include "../src/stellate88/Reverb.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
std::string slurp(const std::string& path) { std::ifstream f(path); std::stringstream b; b << f.rdbuf(); return b.str(); }
// the best of `reps` runs of f, in ns per sample of n
double best(int reps, size_t n, const std::function<void()>& f) {
    double b = 1e30;
    for (int r = 0; r < reps; ++r) {
        const auto t0 = std::chrono::steady_clock::now();
        f();
        const auto t1 = std::chrono::steady_clock::now();
        b = std::min(b, std::chrono::duration<double, std::nano>(t1 - t0).count() / double(n));
    }
    return b;
}
volatile float sink;
} // namespace

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : S88_UI_DIR, fx = argc > 2 ? argv[2] : S88_FIXTURES;
    const int reps = std::getenv("S88_BENCH_REPS") ? std::atoi(std::getenv("S88_BENCH_REPS")) : 7;
    // ---- ECHO
    {
        const mc::Prog echo = mc::fromJson(Json::parse(slurp(ui + "/micro/echo.json")));
        if (!echo.ok) { std::printf("echo.json: %s\n", echo.error.c_str()); return 1; }
        const size_t N = size_t(4 * SR);
        std::vector<float> inL(N), inR(N), oL(N), oR(N);
        for (size_t i = 0; i < N; ++i) { inL[i] = float(0.3 * std::sin(double(i) * 0.0288)); inR[i] = float(0.3 * std::sin(double(i) * 0.0431)); }
        const float pp[4] = { 50, 50, 50, 50 }, np[4] = { 0.5f, 0.5f, 0.5f, 0.5f };
        Echo e;
        e.prepare(SR);
        e.set(FX_ECHO, np, 0, 0, 120);
        mc::Machine m;
        m.load(echo, SR);
        const double c = best(reps, N, [&] { for (size_t i = 0; i < N; i += 128) e.process(&inL[i], &inR[i], &oL[i], &oR[i], 128); });
        const double u = best(reps, N, [&] { for (size_t i = 0; i < N; i += 128) m.run4(&inL[i], &inR[i], &oL[i], &oR[i], 128, pp, 120, 0, 0); });
        sink = oL[N / 2];
        std::printf("ECHO   C++ %6.1f ns   microcode %6.1f ns   x%.2f   (%d cycles)\n", c, u, u / c, echo.cost);
    }
    // ---- EAST, WEST: LIVE (a sample a call) and in chunks
    for (const char* name : { "east", "west", "" }) {
        const mc::Prog p = mc::fromJson(Json::parse(*name ? slurp(fx + "/micro/" + name + ".json") : "{\"mc\":2,\"name\":\"NONE\",\"code\":[]}"));
        if (!p.ok) { std::printf("%s: %s\n", name, p.error.c_str()); return 1; }
        const size_t N = size_t(2 * SR);
        const double inc = 220 / SR;
        mc::Machine m;
        m.reserveLive();
        m.bindLive(p);
        m.setNote(1, 0.8);
        const float kn[4] = { 30, 50, 50, 50 };
        std::vector<float> ph(N), oL(N), oR(N);
        for (size_t i = 0; i < N; ++i) ph[i] = float(std::fmod(double(i) * inc, 1.0));
        const double live = best(reps, N, [&] {
            for (size_t i = 0; i < N; ++i) { m.setRate(1 / inc); m.run4(&ph[i], &ph[i], &oL[i], &oR[i], 1, kn, 120, 0, 0); }
        });
        mc::Machine mb;
        mb.load(p, 1 / inc);
        mb.setNote(1, 0.8);
        const double chunk = best(reps, N, [&] { for (size_t i = 0; i < N; i += 64) mb.run4(&ph[i], &ph[i], &oL[i], &oR[i], 64, kn, 120, 0, 0); });
        sink = oL[N / 2];
        std::printf("%-6s LIVE %6.1f ns a sample   chunks of 64 %6.1f ns   (%zu instructions: %d hoisted, %d run a sample; %d cycles)\n", p.name.c_str(), live, chunk, p.code.size(), m.hoistedCount(), m.runCount(), p.cost);
    }
    // ---- the factory's own (49.4): the CHAOS VOCODER and the BAND SHUFFLE on a KEY, the song playing, blocks of 128
    for (const char* name : { "chaos-vocoder", "band-shuffle" }) {
        const mc::Prog p = mc::fromJson(Json::parse(slurp(ui + "/micro/" + name + ".json")));
        if (!p.ok) { std::printf("%s: %s\n", name, p.error.c_str()); return 1; }
        const size_t N = size_t(2 * SR);
        std::vector<float> in(N), key(N), oL(N), oR(N);
        for (size_t i = 0; i < N; ++i) { in[i] = float(0.3 * std::sin(double(i) * 0.0288)); key[i] = float(0.3 * (std::fmod(double(i) * 110 / SR, 1.0) * 2 - 1)); }
        const float pp[4] = { 50, 50, 50, 50 };
        const double inc = 120 / 15 / SR;
        mc::Machine m;
        m.load(p, SR);
        m.setTrack(57, true);
        const double u = best(reps, N, [&] { for (size_t i = 0; i < N; i += 128) { m.setSide(&key[i]); m.run4(&in[i], &in[i], &oL[i], &oR[i], 128, pp, 120, double(i) * inc, inc); } });
        sink = oL[N / 2];
        std::printf("%-14s %6.1f ns a sample   (%zu instructions: %d hoisted, %d run a chunk; %d cycles)\n", p.name.c_str(), u, p.code.size(), m.hoistedCount(), m.runCount(), p.cost);
    }
    // each instruction's price: 12 of it in a program, chunks of 64, its ns a sample against its cycles (the ratio the
    // same for all, if the prices are honest). Its inputs: B2 a ramp, B4 a Hz (800), B5 a resonance (0.5)
    {
        struct T { const char* name; int imm; int lines; bool tab; };
        const T ts[] = { { "BTANH", 0, 0, false }, { "BSIN", 0, 0, false }, { "BLAG", 0, 0, false }, { "BQ", 0, 0, false }, { "DTAP", 0, 1, false },
                         { "BVCO", 0x2240, 0, false }, { "BLADDER", 0x54, 0, false }, { "BPOLES", 0x654, 0, false }, { "BLPG", 4, 0, false }, { "BFOLD", 4, 0, false },
                         { "BCLEAN", 0, 0, false }, { "BCLEAN", 1, 0, false }, { "BCLEAN", 2, 0, false }, { "BCLEAN", 3, 0, false },
                         { "DLOOP", 0x40, 1, false }, { "BCOMB", 0x40, 1, false }, { "BSVF", 0x54, 0, false }, { "BDIODE", 0x54, 0, false },
                         { "BUP", 0, 0, false }, { "TREAD", 0, 0, true } };
        auto opOf = [](const char* n) { for (int o = 0; o < mc::OP_COUNT; ++o) if (std::string(mc::info(o).name) == n) return o; return -1; };
        const size_t N = size_t(SR);
        std::vector<float> inL(N);
        for (size_t i = 0; i < N; ++i) inL[i] = float(std::sin(double(i) * 0.01) * 0.5);
        std::vector<float> oL(N), oR(N);
        const float kn[4] = { 50, 50, 50, 50 };
        std::printf("\nan instruction's price (12 of it, chunks of 64): ns a sample each, cycles, ns a cycle\n");
        for (const T& t : ts) {
            mc::Prog p;
            p.version = mc::VERSION; p.name = t.name;
            for (int l = 0; l < t.lines; ++l) p.lines.push_back(0.05);
            if (t.tab) { mc::Prog::Table tb; auto v = std::make_shared<std::vector<float>>(4096); for (size_t i = 0; i < v->size(); ++i) (*v)[i] = float(std::sin(double(i) * 0.0015)); tb.data = v; tb.frames = 4; p.tables.push_back(tb); }
            p.init[8] = 800; p.init[9] = 0.5; p.init[10] = 0.001; p.init[11] = 100;
            auto ins = [&](int op, int d, int a, int b, double imm) { mc::Ins x; x.op = uint8_t(op); x.d = uint8_t(d); x.a = uint8_t(a); x.b = uint8_t(b); x.imm = imm; p.code.push_back(x); };
            ins(opOf("BPHASE"), 2, 12, 10, 0); ins(opOf("BK"), 4, 8, 0, 0); ins(opOf("BK"), 5, 9, 0, 0); ins(opOf("BK"), 6, 11, 0, 0);
            ins(opOf("QLP"), 0, 8, 0, 0.7);
            const int base = int(p.code.size()), op = opOf(t.name), copies = 12;
            for (int c = 0; c < copies; ++c) {
                const int k = 16 + (c % 8) * 14; // (a state of its own, or nearly)
                if (op == opOf("BUP")) { const int u = 8 + (c % 4) * 25; ins(op, 7, 0, u, 0); ins(opOf("BDOWN"), 8 + c % 8, 7, u + 12, 0); continue; }
                const int a = op == opOf("DTAP") || op == opOf("DLOOP") ? 0 : op == opOf("TREAD") ? 2 : 0;
                int b = mc::info(op).b == mc::K_NONE || op == opOf("DTAP") || op == opOf("BQ") ? 0 : op == opOf("TREAD") ? 5 : k;
                ins(op, 8 + c % 8, a, b, op == opOf("DTAP") ? 0 : t.imm);
                if (op == opOf("DTAP")) { p.code.back().a = 6; }
                if (op == opOf("BVCO")) p.init[k + 3] = 800 + 100 * c; // (Hz: an edge has work to do, and one that never moves has none)
            }
            if (op == opOf("DLOOP") || op == opOf("BCOMB")) for (size_t c = size_t(base); c < p.code.size(); ++c) p.code[c].imm = double(t.imm);
            if (!mc::verify(p)) { std::printf("%-8s %s\n", t.name, p.error.c_str()); continue; }
            mc::Machine mb;
            mb.load(p, SR);
            const int chunk = op == opOf("BUP") ? 32 : 64;
            const double ns = best(reps, N, [&] { for (size_t i = 0; i < N; i += size_t(chunk)) mb.run4(&inL[i], &inL[i], &oL[i], &oR[i], chunk, kn, 120, 0, 0); });
            const int cyc = op == opOf("BUP") ? mc::info(op).cost * 2 : mc::info(op).cost;
            std::printf("%-8s %6.2f ns   %3d cycles   %.3f ns a cycle\n", op == opOf("BUP") ? "BUP+DOWN" : t.name, ns / copies, cyc, ns / copies / cyc);
        }
    }
    return 0;
}
