// The master's limiter keeps its ceiling where it once did not (found by fuzz_song, 22 December 2026):
//   a loud burst ending a block, and a quiet block after it (the peaks of the burst's last samples went unjudged);
//   the limiter switched on over a loud sound already in its lookahead.
#include "../src/stellate88/Master.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <memory>
using namespace s88;
int main() {
    int bad = 0;
    auto plain = [] { MixSettings m {}; m.glue = 0; m.tape = 0; m.monoBass = 0; m.limiter = 1; m.ceiling = -1; return m; };
    const float top = std::pow(10.f, -1.f / 20) * 1.02f;
    float L[256], R[256];
    float worst = 0;
    for (int len = 1; len <= 40; ++len) {
        auto M = std::make_unique<Master>(); M->prepare(48000); MixStatus st {};
        const MixSettings m = plain();
        for (int b = 0; b < 6; ++b) {
            for (int i = 0; i < 256; ++i) L[i] = R[i] = b == 2 && i >= 256 - len ? 6.f : 0.f;
            M->process(L, R, 256, m, false, st);
            for (float x : L) worst = std::max(worst, std::fabs(x));
        }
    }
    std::printf("%s a burst that ends its block: %.3f, ceiling %.3f\n", worst <= top ? "ok  " : "FAIL", double(worst), double(top));
    bad += worst > top;
    auto M = std::make_unique<Master>(); M->prepare(48000); MixStatus st {};
    MixSettings m = plain(); m.limiter = 0;
    worst = 0;
    for (int b = 0; b < 8; ++b) {
        for (int i = 0; i < 256; ++i) L[i] = R[i] = 6 * std::sin(0.1f * float(b * 256 + i));
        if (b == 4) m.limiter = 1;
        M->process(L, R, 256, m, false, st);
        if (b >= 4) for (float x : L) worst = std::max(worst, std::fabs(x));
    }
    std::printf("%s switched on over a loud sound: %.3f, ceiling %.3f\n", worst <= top ? "ok  " : "FAIL", double(worst), double(top));
    bad += worst > top;
    return bad ? 1 : 0;
}
