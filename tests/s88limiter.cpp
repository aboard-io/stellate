// The master's limiter keeps its ceiling where it once did not (found by fuzz_song, 22 December 2026):
//   a loud burst ending a block, and a quiet block after it (the peaks of the burst's last samples went unjudged);
//   the limiter switched on over a loud sound already in its lookahead;
//   sustained +10 dB overload stays transparent (low gain-modulation distortion) via auto-release,
//   while isolated transients still recover quickly.
#include "../src/stellate88/Master.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <memory>
#include <vector>
using namespace s88;
int main() {
    int bad = 0;
    auto plain = [] { MixSettings m {}; m.glue = 0; m.tape = 0; m.monoBass = 0; m.limiter = 1; m.ceiling = -1; return m; };
    const float ceilLin = std::pow(10.f, -1.f / 20);
    const float top = ceilLin * 1.02f;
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
    {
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
    }
    // Sustained +10 dB overload: low harmonic/IMD residual once settled, and still under ceiling.
    {
        constexpr double SR = 48000;
        constexpr int TOTAL = 48000; // 1.0 s
        auto M = std::make_unique<Master>(); M->prepare(SR); MixStatus st {};
        const MixSettings m = plain();
        const int lat = M->latency();
        std::vector<float> in(TOTAL, 0.f), out(TOTAL, 0.f);
        for (int i = 0; i < TOTAL; ++i) {
            const double t = double(i) / SR;
            in[size_t(i)] = float(2.82 * (0.65 * std::sin(2 * PI * 196.0 * t) + 0.35 * std::sin(2 * PI * 293.66 * t)));
        }
        for (int p = 0; p < TOTAL; p += 256) {
            const int cnt = std::min(256, TOTAL - p);
            for (int i = 0; i < cnt; ++i) L[i] = R[i] = in[size_t(p + i)];
            M->process(L, R, cnt, m, false, st);
            for (int i = 0; i < cnt; ++i) out[size_t(p + i)] = L[i];
        }
        // Measure over second half (0.5s..0.98s) against best-fit scalar multiple of delayed input.
        const int a = 24000, b = TOTAL - 1024;
        double dot = 0, refE = 0, outPk = 0;
        for (int i = a; i < b; ++i) {
            const double x = in[size_t(i - lat)], y = out[size_t(i)];
            dot += x * y;
            refE += x * x;
            outPk = std::max(outPk, std::fabs(y));
        }
        const double gain = dot / refE;
        double errE = 0;
        for (int i = a; i < b; ++i) {
            const double d = out[size_t(i)] - gain * in[size_t(i - lat)];
            errE += d * d;
        }
        const double residDb = 10.0 * std::log10(errE / (gain * gain * refE) + 1e-20);
        const bool ok = outPk <= double(top) && residDb < -35.0;
        std::printf("%s sustained +10 dB overload: peak %.3f (ceil %.3f), resid %.1f dB\n",
                    ok ? "ok  " : "FAIL", outPk, double(top), residDb);
        bad += !ok;
    }
    // Isolated transient recovers quickly (relSlow does not hold down a single short spike).
    {
        constexpr double SR = 48000;
        auto M = std::make_unique<Master>(); M->prepare(SR); MixStatus st {};
        const MixSettings m = plain();
        const int lat = M->latency();
        const int TOTAL = int(SR * 0.5);
        std::vector<float> out(TOTAL, 0.f);
        for (int p = 0; p < TOTAL; p += 256) {
            const int cnt = std::min(256, TOTAL - p);
            for (int i = 0; i < cnt; ++i) {
                const int idx = p + i;
                // 2 ms burst at +12 dB followed by 0.2 steady tone
                L[i] = R[i] = idx < 96 ? 4.f * std::sin(0.2f * float(idx)) : 0.2f;
            }
            M->process(L, R, cnt, m, false, st);
            for (int i = 0; i < cnt; ++i) out[size_t(p + i)] = L[i];
        }
        // After 250 ms, gain should be almost fully recovered (> 0.85 * 0.2 = 0.17).
        const float after250 = out[size_t(int(SR * 0.25) + lat)];
        const bool ok = after250 > 0.17f;
        std::printf("%s isolated transient recovers: %.3f at 250 ms (want > 0.170)\n",
                    ok ? "ok  " : "FAIL", double(after250));
        bad += !ok;
    }
    // Two sub-ceiling samples can already exceed the new ceiling between
    // them. Their detector window has passed before the block changes.
    {
        Master master;
        master.prepare(48000);
        MixStatus st{};
        auto m=plain();
        std::fill_n(L,256,0.f);
        std::fill_n(R,256,0.f);
        L[224]=L[225]=.24f;
        master.process(L,R,256,m,false,st);
        m.ceiling=-12;
        std::fill_n(L,256,0.f);
        std::fill_n(R,256,0.f);
        master.process(L,R,256,m,false,st);
        TruePeak::Line line;
        float peak=0;
        for(float x:L) peak=std::max(peak,TruePeak::between(TruePeak::taps(),line.push(x)));
        std::printf("queued intersample peak %.6f\n",peak);
        bad+=peak>std::pow(10.f,-.6f)+1e-6f;
    }
    for(int rate : {44100,48000,96000,192000}) {
        Master master;
        master.prepare(rate);
        MixStatus st{};
        auto m=plain();
        float peak=0, jump=0, prev=0;
        bool finite=true;
        for(int b=0;b<rate/128;b++) {
            for(int i=0;i<256;i++) L[i]=R[i]=b<40?3.f:.1f;
            if(b==20) m.ceiling=-12;
            if(b==50) R[30]=NAN;
            master.process(L,R,256,m,false,st);
            for(int i=0;i<256;i++) {
                finite &= std::isfinite(L[i]) && std::isfinite(R[i]);
                if(b>=20) peak=std::max(peak,std::abs(L[i]));
                if(b>41) jump=std::max(jump,std::abs(prev-L[i]));
                prev=L[i];
            }
        }
        std::printf("%d Hz lowered ceiling %.6f release step %.8f finite %d\n",rate,peak,jump,finite);
        bad+=!finite || peak>std::pow(10.f,-.6f)+1e-6f || jump>.0001f || prev<.095f;
    }
    return bad ? 1 : 0;
}
