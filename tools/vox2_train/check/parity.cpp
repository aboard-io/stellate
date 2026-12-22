// The engine's version 5 net beside the trainer's: parity CARD IN OUT (parity.py makes IN and compares OUT)
#include "PlayerNet.h"
#include <chrono>
#include <cstdio>
#include <fstream>
#include <iterator>
using namespace s88::pnet;
static std::vector<uint8_t> slurp(const char* p) { std::ifstream f(p, std::ios::binary); return { std::istreambuf_iterator<char>(f), {} }; }
int main(int c, char** v) {
    static Vox4Model m; static Vox4Runner r; const auto card = slurp(v[1]);
    if (!m.loadBinary(card.data(), card.size())) { std::puts("the card does not load"); return 1; }
    std::vector<float> in; if (c > 2) { const auto b = slurp(v[2]); in.resize(b.size() / 4); std::memcpy(in.data(), b.data(), in.size() * 4); }
    if (in.empty()) { // (its speed alone)
        float x[VOX5_IN_MAX] = {}; const auto t = std::chrono::steady_clock::now();
        for (int i = 0; i < 4000; ++i) { x[m.projDim] = float(i % 10) * .1f; if (m.version == 5) { x[m.projDim + 10] = m.stepPitch(r, x) / 6; m.step5(r, x); } else m.stepFrame(r, x); }
        std::printf("%.1f us a frame of 10 ms (%f)\n", std::chrono::duration<double>(std::chrono::steady_clock::now() - t).count() / 4000 * 1e6, double(r.y[0])); return 0;
    }
    const int n = int(in[0]), T = int(in[1]); const float own = in[2]; const float* P = &in[3]; const float* fr = P + n * m.pDim; const int E = m.extra + 1; // (a frame: its phoneme, its extras)
    std::vector<float> a(size_t(n * m.encDim)), b(a), code(size_t(n * m.projDim)), d(static_cast<size_t>(n)), bu(static_cast<size_t>(n)), out;
    m.encode5(P, n, a.data(), b.data(), code.data(), d.data(), bu.data());
    for (int t = 0; t < T; ++t) {
        float x[VOX5_IN_MAX] = {}; std::copy_n(&code[size_t(int(fr[t * E]) * m.projDim)], m.projDim, x); std::copy_n(fr + t * E + 1, m.extra, x + m.projDim);
        const float st = m.stepPitch(r, x); x[m.projDim + m.extra] = st / 6; x[m.projDim + m.extra + 1] = own + st / 12; m.step5(r, x); r.y[m.nHBands + m.nNBands + 2] = st; out.insert(out.end(), r.y, r.y + m.outDim);
    }
    out.insert(out.end(), d.begin(), d.end()); out.insert(out.end(), bu.begin(), bu.end());
    std::ofstream(v[3], std::ios::binary).write(reinterpret_cast<const char*>(out.data()), long(out.size() * 4));
}
