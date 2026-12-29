// The engine-side half of sfz.test.mjs. Count live heads and allocations
// directly, including a release-only row at the end of the largest map.
// Standalone macOS build from the repository root (bash or zsh):
//   mkdir -p build/player
//   m=third_party/musl-math
//   for f in powf powf_data exp2f_data __math_{oflowf,uflowf,xflowf,invalidf,divzerof}; do
//     cc -std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -I$m -include $m/s88m_prefix.h -w -c $m/$f.c -o build/player/$f.o
//   done
//   cc -std=c99 -O2 -c third_party/yyjson/yyjson.c -o build/player/yyjson.o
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
    // The last page is only partly filled. Changing its velocity, key and
    // trigger must leave the snapshot we just played untouched.
    auto changes=Json::array(), edit=Json::array(), path=Json::array();
    path.push("tracks"); path.push(0); path.push("patch"); path.push("sampler");
    path.push("regions"); path.push(maxRegions-1);
    edit.push(std::move(path)); changes.push(std::move(edit));
    auto& row=rows.at(maxRegions-1);
    row.set("sample",1);
    row.set("trigger","attack");
    row.set("lokey",61); row.set("hikey",61);
    row.set("lovel",110); row.set("hivel",110);
    const int before=allocations;
    const auto changed=edited(doc,map,changes,0);
    assert(allocations-before<500);
    assert(recordings(*changed).size()==2 && recordings(*map).size()==1);
    key.note=61; key.velocity=110;
    player.event(*map,key,8,0,0);
    assert(!live());
    player.event(*changed,key,9,0,0);
    assert(live()==1 && player.heads[0].region==maxRegions-1);
    for (int i=0;i<96;++i) {
        auto& h=player.heads[i];
        h.owner=i+1; h.amp=.5f; h.time=1; h.lift=-1;
    }
    player.heads[70].lift=.8;
    player.heads[87].amp=.01f;
    player.event(*changed,key,110,0,0);
    assert(player.heads[70].owner==110);
    player.event(*changed,key,111,0,0);
    assert(player.heads[87].owner==111);
    player.heads[86].strength=.01f;
    player.event(*changed,key,112,0,0);
    assert(player.heads[86].owner==112);

    // Mixed switch ranges, defaults and implicit history on the same page.
    auto switches=Json::parse(R"({"regions":[
        {"sample":0,"lokey":60,"hikey":60,"sw_lokey":20,"sw_hikey":23,"sw_last":21,"sw_default":21},
        {"sample":0,"lokey":60,"hikey":60,"sw_lokey":24,"sw_hikey":27,"sw_lolast":25,"sw_hilast":26},
        {"sample":0,"lokey":60,"hikey":60,"sw_last":28},
        {"sample":0,"lokey":60,"hikey":60}
    ]})");
    auto mixed=read(switches);
    Player bank;
    const int initial=allocations;
    int owner=0;
    auto press=[&](int note) {
        Key k;
        k.note=note; k.velocity=90;
        bank.event(*mixed,k,++owner,0,0);
        unsigned mask=0;
        for (auto& h:bank.heads) if (h.owner) mask|=1u<<h.region;
        bank.stop(owner);
        return mask;
    };
    assert(press(60)==9);
    press(25);
    assert(press(60)==11);
    press(23); press(28);
    assert(press(60)==14);
    press(21); press(27);
    assert(press(60)==13);
    assert(initial==allocations);
    changes.at(0).at(0).at(5)=0;
    switches.find("regions")->at(0).set("sw_last",23);
    mixed=edited(switches,mixed,changes,0);
    assert(press(60)==12);
    press(23);
    assert(press(60)==13);
}
