// Run with sh tests/struck-keys.sh from the root.
#include "OfflineRender.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <sstream>
#include <vector>
using namespace s88;
namespace {
constexpr int sr = 48000;
int failures = 0;
void check(bool ok, const std::string& msg) {
    if (!ok) { ++failures; std::printf("FAIL %s\n",msg.c_str()); }
}
Json preset(const std::string& name) {
    static const auto presets = [] {
        std::ifstream file("ui/presets/patches.json");
        std::ostringstream data;
        data << file.rdbuf();
        return Json::parse(data.str());
    }();
    for (const auto& p:presets.items())
        if (p["patch"]["instrument"]["id"].str()==name || p["patch"]["name"].str()==name) return p["patch"];
    std::abort();
}
Json song(const std::string& id, int cc=0, int motor=0, int at=0, int pitch=60, int vel=90) {
    Json s=Json::parse(R"({"v":5,"bpm":120,"seed":37,"tracks":[{"midiCh":1,"sends":[0,0,0],"patterns":[{"name":"A","len":64}]}],
        "scenes":[{"id":"s1","pats":[0]}],"sections":[{"scene":"s1","bars":4}],"mix":{"dither":0,"comp":0,"tape":0,"limiter":0}})");
    auto& track=s.find("tracks")->at(0);
    auto patch=preset(id);
    if (motor) patch.find("instrument")->find("controls")->set(id=="vibraphone"?"motor":"tremolo",motor);
    track.set("patch",patch);
    auto& pat=track.find("patterns")->at(0);
    auto notes=Json::array();
    for (int i=0;i<(motor ? 4 : 1);++i) {
        Json n=Json::object();
        n.set("n",pitch+3*i); n.set("v",vel); n.set("l",2); n.set("s",at+i);
        notes.push(n);
    }
    pat.set("notes",notes);
    if (cc) {
        auto vals=Json::array(), lanes=Json::array(), lane=Json::object();
        for (int i=0;i<64;++i) vals.push(i>=at+1 && i<at+8 ? 127 : 0);
        lane.set("vals",vals); lane.set("dst",cc==64?"SUSTAIN PEDAL":"SOSTENUTO"); lanes.push(lane);
        pat.set("lanes",lanes);
    }
    return s;
}
using Audio=std::vector<float>; // interleaved
bool identical(const Audio& a, const Audio& b) {
    return a.size()==b.size() && std::memcmp(a.data(),b.data(),a.size()*sizeof(float))==0;
}
double rms(const Audio& a, double from, double to) {
    double sum=0;
    for (int i=int(from*sr*2);i<int(to*sr*2);++i) sum+=double(a[i])*a[i];
    return std::sqrt(sum/((to-from)*sr*2));
}
double db(double x) { return 20*std::log10(std::max(x,1e-10)); }
struct Player {
    Studio st;
    Engine& e=st.engine();
    explicit Player(const Json& doc, bool simd=true) {
        st.prepare(sr,256);
        check(st.setSong(doc,true),"load");
        st.setTransport(1,0,0,-1);
        e.setSimd(simd);
        read(256);
    }
    Audio read(int frames, std::initializer_list<MidiEvent> midi={}, int block=128) {
        float l[256],r[256];
        Audio a;
        for(int at=0;at<frames;at+=block) {
            int n=std::min(block,frames-at);
            e.process(l,r,nullptr,n,midi.begin(),at?0:int(midi.size()));
            for(int j=0;j<n;++j) { a.push_back(l[j]); a.push_back(r[j]); }
        }
        return a;
    }
};
Audio score(const Json& doc,int bar=0,bool simd=true,int block=128) {
    Player p(doc,simd);
    if(bar) p.e.locate(bar);
    p.e.play();
    return p.read(2*sr,{},block);
}
double pedal(const std::string& id,int cc,bool midi) {
    const bool bell=id=="tubular-bells";
    Audio a;
    if(midi) {
        Player p(song(id));
        p.read(sr/8,{{0,144,60,90}});
        p.read(sr/8,{{0,176,uint8_t(cc),127}});
        a=p.read(sr*3/4,{{0,128,60,0}});
        const auto tail=p.read(bell?5*sr:sr,{{0,176,uint8_t(cc),0}});
        check(rms(tail,bell?4.85:.85,bell?5:1)<.001,id+" MIDI lift");
    } else {
        a=score(song(id,cc));
        check(rms(a,1.85,2)<(bell?.01:.001),id+" lane lift");
    }
    return db(rms(a, midi ? .43 : .68, midi ? .63 : .88));
}
void pedals(const std::string& id) {
    const auto plain=pedal(id,0,false);
    std::printf("%s tail dB %.2f",id.c_str(),plain);
    for (bool midi:{false,true}) for(int cc:{64,66}) {
        const double held=pedal(id,cc,midi);
        std::printf(" %.2f",held);
        check(held>plain+(id=="tubular-bells"?4:15) && held>-80,id+" hold "+std::to_string(cc));
    }
    std::puts("");
}
// A ringing note crosses both transport edges. Leave the score silent
// here so a new attack cannot mask a step at the output latency.
void edges(const std::string& id) {
    double worst=0;
    for (bool stop : {false,true}) {
        Player p(song(id,0,68,48,48));
        p.read(17333);
        if (stop) p.e.play();
        const auto before=p.read(20000,{{0,144,48,100}});
        if (stop) p.e.stop(); else p.e.play();
        const int latency=p.e.latencySamples();
        const auto after=p.read(latency+1024);
        for (int c=0;c<2;++c) {
            auto sample=[&](int i) {
                const int pos=2*(latency+i)+c;
                return pos<0 ? before[int(before.size())+pos] : after[pos];
            };
            double slope=0;
            for (int i=-960;i<0;++i) slope=std::max(slope,std::abs(double(sample(i)-sample(i-1))));
            check(slope>1e-6,id+" audible before transport");
            for (int i=0;i<16;++i) worst=std::max(worst,std::abs(sample(i)-sample(i-1))/slope);
        }
    }
    std::printf("%s transport step/slope %.4f\n",id.c_str(),worst);
    check(worst<=1.05,id+" play and stop continuity");
}
void transport(const std::string& id) {
    edges(id);
    auto doc=song(id,64,68,16,58);
    Player p(doc);
    p.e.play();
    p.read(sr*2);
    const auto continuous=p.read(sr*2);
    const auto seek=score(doc,1);
    check(rms(continuous,.1,.4)>.0001,id+" audible");
    // The vane starts from the live sample clock, the tine from a quarter turn.
    check(identical(continuous,seek)==(id=="tine-piano"),id+" free phase after locate");
    if(id=="tine-piano") {
        double l=0,r=0;
        for(size_t i=0;i<continuous.size();i+=2) {
            const double x=continuous[i], y=continuous[i+1];
            l=std::max(l,std::abs(x)-std::abs(y));
            r=std::max(r,std::abs(y)-std::abs(x));
        }
        check(l>.001 && r>.001,"the stereo output reaches both sides");
    }
    doc=song(id,64,68);
    Player livePlayer(doc);
    livePlayer.e.play();
    const int latency=livePlayer.e.latencySamples();
    // Stop while the pedal is down. Include the entire release on both paths.
    auto playToStop=[&](Player& player,int block) {
        auto audio=player.read(sr/2,{},block);
        player.e.stop();
        const auto tail=player.read(sr*3/2+latency,{},block);
        audio.insert(audio.end(),tail.begin(),tail.end());
        audio.erase(audio.begin(),audio.begin()+latency*2);
        return audio;
    };
    const auto live=playToStop(livePlayer,256);
    check(identical(score(doc),score(doc,0,false)),id+" scalar vs SIMD");

    OfflineRender bounce;
    check(bounce.open(livePlayer.st,sr),"open bounce");
    Audio offline;
    bounce.render(sr/2,sr*3/2,false,[&](int,float l,float r,auto){offline.push_back(l);offline.push_back(r);});
    check(identical(live,offline),id+" live vs offline");
    Player small(doc);
    small.e.play();
    const auto split=playToStop(small,128);
    check(split.size()==offline.size() && std::equal(split.begin(),split.end(),offline.begin(),
        [](float x,float y){return std::abs(x-y)<1e-7f;}),id+" live at 128 vs offline at 256");
    // Stop before the pedal lift. Nothing held by the score may survive.
    Player end(doc);
    end.e.play();
    end.read(sr/2);
    end.e.stop();
    check(rms(end.read(2*sr),1.8,2)<.00001,id+" stop under pedal");
}
void stealing() {
    Player p(song("upright-piano"));
    p.read(256,{{0,176,64,127}});
    for(int i=0;i<numVoices+10;++i) {
        const auto n=uint8_t(40+i*7%43);
        p.read(1024,{{0,144,n,90},{100,128,n,0}});
    }
    for(int i=0;i<3;++i) p.read(1024,{{0,144,60,90},{100,128,60,0}});
    check(rms(p.read(sr/4),.1,.25)>.001,"pedal holds through steals");
    check(rms(p.read(sr,{{0,176,64,0}}),.8,1)<.00001,"no hung stolen notes");
}
void selectivity() {
    auto doc=song("celesta",66);
    auto& pat=doc.find("tracks")->at(0).find("patterns")->at(0);
    // Move the attack to after capture. Neither lane nor MIDI sostenuto
    // may catch the later note.
    pat.find("notes")->at(0).set("s",2);
    check(rms(score(doc),.8,.95)<.001,"late key under sostenuto lane");
    Player p(doc);
    p.read(256,{{0,176,66,127}});
    p.read(sr/8,{{0,144,60,90}});
    check(rms(p.read(sr,{{0,128,60,0}}),.6,.8)<.001,"late key under CC66");
}
void dynamics(const std::string& id, double middle) {
    auto dbAt=[&](int seed,int note,int velocity) {
        auto doc=song(id);
        doc.set("seed",seed);
        Player p(doc);
        auto a=p.read(sr/4,{{0,144,uint8_t(note),uint8_t(velocity)}});
        return db(rms(a,0,.25));
    };
    const auto c4=dbAt(37,60,90);
    check(std::abs(c4-middle)<.5,id+" middle reference");
    std::printf("%s C4/90 %.3f dB, C6 ranges",id.c_str(),c4);
    const bool fixed=id=="harpsichord" || id=="music-box";
    for(int seed:{1,7,23,37,88,127}) {
        const auto range=dbAt(seed,84,115)-dbAt(seed,84,30);
        std::printf(" %.3f",range);
        check(fixed ? range>=0 && range<4 : range>=15,id+" C6 seed "+std::to_string(seed));
    }
    std::puts("");
}
}
int main() {
    dynamics("tine-piano",-25.586);
    dynamics("electric-grand",-23.567);
    dynamics("music-box",-20.997);
    dynamics("harpsichord",-24.979);
    selectivity();
    for(auto id:{"upright-piano","honky-tonk-piano","electric-grand","tine-piano","vibraphone","celesta","tubular-bells"}) pedals(id);
    for(auto id:{"vibraphone","tine-piano"}) transport(id);
    stealing();
    for(auto id:{"upright-piano","honky-tonk-piano","electric-grand","harpsichord","music-box",
                 "celesta","tubular-bells","crotales","glockenspiel","marimba","xylophone","steel-pan","kalimba"}) {
        const auto doc=song(id,64);
        check(identical(score(doc),score(doc,0,false)),std::string(id)+" scalar vs SIMD");
    }
    return failures?1:0;
}
