// PLUCK LAB: the AMP insert alone. ampprobe gain bass mid treble master cab < float32 mono 48k > float32 mono
#include "../../src/stellate88/FxLib.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <vector>
int main(int argc, char** argv) {
    float p[16] = { 50, 50, 50, 50, 50, 1 }; for (int i = 1; i < argc && i < 7; ++i) p[i - 1] = float(std::atof(argv[i]));
    std::vector<float> x; float b[4096]; size_t k; while ((k = std::fread(b, 4, 4096, stdin)) > 0) x.insert(x.end(), b, b + k);
    x.resize((x.size() + 63) / 64 * 64);
    auto fx = s88::fxl::make(s88::INS_AMP); fx->prepare(48000); s88::FxCtx c {};
    std::vector<float> l = x, r = x, o(x.size()), q(x.size());
    const auto t0 = std::chrono::steady_clock::now();
    for (size_t i = 0; i < x.size(); i += 64) fx->process(p, &l[i], &r[i], &o[i], &q[i], 64, c);
    std::fprintf(stderr, "%.0f ns a sample\n", std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(x.size()));
    std::fwrite(o.data(), 4, o.size(), stdout);
}
