// The engine-side half of sfz.test.mjs. Count live heads and allocations
// directly, including a release-only row at the end of the largest map.
// Standalone macOS build from the repository root (bash or zsh):
//   mkdir -p build/player
//   m=third_party/musl-math
//   for f in powf powf_data exp2f_data __math_{oflowf,uflowf,xflowf,invalidf,divzerof}; do
//     cc -std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -I$m -include $m/s88m_prefix.h -w -c $m/$f.c -o build/player/$f.o
//   done
//   c++ -std=c++17 -O2 -Wl,-dead_strip tests/sfz-player.cpp src/stellate88/{Regions,Json}.cpp build/player/*.o -o build/player-test
//   build/player-test
#include "../src/stellate88/Regions.h"
#include "../src/stellate88/Json.h"
#include <cassert>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>

static int allocations;
void* operator new(std::size_t n) {
    ++allocations;
    if (auto* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete(void* p) noexcept { std::free(p); }

int main() {
    using namespace s88;
    using namespace regions;
    Player player;
    auto live = [&] {
        int n = 0;
        for (auto& h : player.heads) if (h.owner) ++n;
        return n;
    };
    for (int i=0; i<96; ++i) {
        auto& h=player.heads[i];
        h.owner=i%2+1;
        h.last[0]=.125f;
        h.last[1]=-.25f;
    }
    player.stop(1);
    assert(live()==48 && player.residual[0]==6 && player.residual[1]==-12);
    player.stop(2);
    assert(live()==0 && player.residual[0]==12 && player.residual[1]==-24);
    Json doc=Json::object();
    auto& rows=doc.set("regions", Json::array());
    for (int i=0; i<maxRegions; ++i) {
        auto row=Json::object();
        row.set("sample",0);
        row.set("lokey",i%128);
        row.set("hikey",i%128);
        row.set("lovel",i/128);
        row.set("hivel",i/128);
        if (i>=10000) row.set("trigger","release");
        rows.push(std::move(row));
    }
    const auto map=read(doc);
    using Clock=std::chrono::steady_clock;
    auto chord=[&](int velocity) {
        for (int i=0;i<6;i++) {
            Key key;
            key.note=48+i*4;
            key.velocity=velocity;
            player.event(*map,key,i+1,0,0);
        }
    };
    const int count=allocations;
    const auto t=Clock::now();
    chord(60);
    const auto us=std::chrono::duration<double,std::micro>(Clock::now()-t).count();
    assert(live()==6);
    for (int i=1;i<=6;++i) player.stop(i);
    chord(85);
    assert(live()==0);
    Key key;
    key.note=(maxRegions-1)%128;
    key.velocity=(maxRegions-1)/128;
    player.event(*map,key,7,2,.5);
    assert(live()==1 && player.heads[0].region==maxRegions-1);
    player.stop(7);
    assert(!live() && count==allocations);
    std::printf("First six presses %.2f us, no allocations, 96 -> 48 -> 0 heads, release row %d\n",us,maxRegions);
    assert(us<128e6/48000/10);
}
