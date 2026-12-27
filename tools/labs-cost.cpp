// Build s88_musl_math under build/mine/native, then
// c++ -std=c++17 -O3 -ffp-contract=off -Isrc/stellate88 tools/labs-cost.cpp src/stellate88/Filter{,Lib}.cpp build/mine/native/libs88_musl_math.a -Wl,-dead_strip -o build/mine/labs-cost && build/mine/labs-cost
// Standalone so we can time the two poles of Furnace's private Split.
#include "Furnace.cpp"
#include "Filter.h"
#include "Model.h"
#include <chrono>
#include <cstdio>
using namespace s88;
using namespace s88::isd;
struct Pair { float l, r; };
constexpr int N = 960 * 256;
Pair input[4096];
template<class F> void measure(const char* name, F tick) {
    double ns[7], sum = 0;
    for (auto& t : ns) {
        auto start = std::chrono::steady_clock::now();
        for (int i = 0; i < N; ++i) {
            auto y = tick(i, input[i & 4095]);
            sum += y.l + .79 * y.r;
        }
        t = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - start).count() / N;
    }
    std::sort(ns, ns + 7);
    std::printf("%-25s %6.2f ns/frame   sum %.4f\n", name, ns[3], sum);
    if (!std::isfinite(sum) || !sum) std::abort();
}
int main() {
    int n = 0;
    for (auto& x : input) { x = {float(.2*sin(n*.021)), float(.3*cos(n*.073))}; ++n; }
    furnace::Split s;
    s.low.set(180, 48000);
    measure("LR4 + matched dry", [&](int, Pair x) {
        simd::d4 in{x.l,x.r,x.l,x.r};
        auto a = s.pole(in, s.low, 0);
        auto h = in - s.K*a.v1 - a.v2;
        simd::d4 y{a.v2[0],a.v2[1],h[0],h[1]};
        auto b = s.pole(y, s.low, 1);
        auto high = y - s.K*b.v1 - b.v2, dry = in - 2*s.K*a.v1;
        auto out = [&](int i){return float(.3*b.v2[i]+.6*high[i+2]+.2*dry[i+2]);};
        return Pair{out(0),out(1)};
    });
    Shaper sh;
    sh.prepare(48000);
    auto bend = [&](int, Pair x) {
        float in[]{x.l,x.r}, wet[2], dry[2];
        sh.run(curve::Tanh{},in,in,3,0,wet,dry);
        return Pair{.7f*wet[0]+.3f*dry[0],.7f*wet[1]+.3f*dry[1]};
    };
    measure("4x tanh + dry", bend);
    Filter a,b;
    auto sweep = [&](int i, Pair x){
        if (!(i%16)) {
            double f = 800 + (i%2048);
            a.set(FILTER_LP12,f,.35,48000,false,16);
            b.set(FILTER_HIGH,f/8,.1,48000,false,16);
        }
        a.tick(x.l,x.r); b.tick(x.l,x.r);
        return x;
    };
    measure("moving low + high",sweep);
    Route rows[32];
    for (int i=0;i<32;++i) rows[i]={i%7,i,.01f*(i+1),0,-1,(i+1)%7};
    float dst[32]{};
    measure("32 routes / 16 frames", [&](int i, Pair x){
        if (!(i%16)) {
            float src[]{x.l,x.r,-x.l,-x.r,x.l+x.r,.5f,x.l*x.r};
            std::fill_n(dst,32,0.f);
            for (auto& r : rows) dst[r.dst]+=src[r.src]*r.amt*(1+src[r.via])*.5f;
        }
        int j = i%16;
        return Pair{dst[j],dst[j+16]};
    });
    measure("20 ms swap (both plans)", [&](int i, Pair x){
        auto u=bend(i,x), v=sweep(i,x);
        float m=std::abs(i%1920-960)/960.f;
        return Pair{u.l+(v.l-u.l)*m,u.r+(v.r-u.r)*m};
    });
}
