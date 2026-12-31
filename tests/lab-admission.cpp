// Link against s88_engine. A stepped knob may replan the engine, but must
// never copy a neighbour's serialized instrument, even once.
#include "Studio.h"
#include "FxLib.h"
#include "RomNeeds.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>

using namespace s88;
static size_t allocations, bytes;
void* operator new(size_t n) {
    ++allocations;
    bytes += n;
    if (void* p = std::malloc(n)) return p;
    throw std::bad_alloc();
}
void operator delete(void* p) noexcept { std::free(p); }

int main() {
    if (!lab::steps(INS_FUZZLAB,9)) return 2;
    bool failed = false;
    for (size_t size : {0, 262144}) {
        const std::string blob = "{\"pad\":\"" + std::string(size, 'x') + "\"}";
        auto song = Json::parse(R"({"v":5,"tracks":[{"inserts":[
            {"type":"FUZZLAB","on":1,"mix":100,"p":[37.5,50,54,56,0,39,50,50,60,7]},
            {"type":"USER","p":[50]},{"type":"USER","p":[50]}]}]})");
        auto& row = *song.find("tracks")->at(0).find("inserts");
        row.at(1).set("drone", Json(blob));
        row.at(2).set("tabletop", Json(blob));
        auto studio = std::make_unique<Studio>();
        studio->prepare(48000,128);
        if (!studio->setSong(song)) return 2;
        float l[128], r[128];
        auto tick = [&]() { studio->engine().process(l,r,nullptr,128); };
        tick();
        for (auto key : {"0,\"p\",9", "0,\"mix\"", "1,\"p\",0", "1,\"drone\"", "2,\"tabletop\""}) {
            auto edit = Json::parse(std::string("[[[\"tracks\",0,\"inserts\",") + key + "],49]]");
            const auto& path = edit[0][0];
            const bool text = path[4].str() == "drone" || path[4].str() == "tabletop";
            if (text) edit.at(0).at(1) = Json(blob);
            if (!studio->setValues(edit)) return 3;
            tick();
            size_t count = 0, total = 0;
            double ms = 0;
            constexpr int runs = 100;
            for (int i = 0; i < runs; ++i) {
                if (!text) edit.at(0).at(1) = Json(i%2 ? 7 : 0);
                allocations = bytes = 0;
                auto start = std::chrono::steady_clock::now();
                if (!studio->setValues(edit)) return 4;
                ms += std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count();
                count += allocations;
                total += bytes;
                if (!text && size && bytes >= size) failed = true;
                tick();
            }
            std::printf("%zu %s %.6f ms %zu allocations %zu bytes\n",size,key,ms/runs,count/runs,total/runs);
        }
    }
    // Room 24 is synthesized even if a recording was previously chosen.
    // The last half-step is where the host has to supply the recording.
    auto song = std::make_unique<Song>();
    auto& slot = song->mix.inserts.add();
    slot.type = INS_VERBLAB;
    for (int i=0; i<insertKnobs(slot.type); ++i) slot.p[i]=lab::start(slot.type,i);
    slot.p[4]=91;
    slot.ir="Hallway";
    for (float value : {96.f, 97.f, 98.f, 100.f}) {
        slot.p[53]=value;
        RomNeeds needs;
        sampleNeeds(*song,needs);
        if (needs.samples != (value>=98.f)) return 5;
    }
    Bank bank;
    auto& take = bank.samples.emplace_back();
    take.name=slot.ir;
    take.rate=48000;
    take.put(std::vector<int16_t>{16384,0,0});
    resolveSamples(*song,bank);
    if (!slot.irData || slot.irRate!=48000 || slot.irData->size()!=3) return 6;
    auto room=fxl::makeLab(slot.type);
    room->prepare(48000);
    float input[128]={.5f}, left[128], right[128];
    for (float value : {100.f, 12.f, 88.f, 92.f, 100.f}) {
        slot.p[53]=value;
        room->provision(slot);
        allocations=bytes=0;
        room->receive();
        for (int i=0;i<16;++i) room->process(slot.p,input,input,left,right,128,{});
        if (allocations) return 7;
    }
    std::puts("Recorded room resolved, no allocations during room changes");
    return failed ? 1 : 0;
}
