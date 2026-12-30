// SPDX-License-Identifier: MIT
#include "Suite.h"
#include <dlfcn.h>
#include <iostream>
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": " #x "\n"; return 1; } } while (0)
int main(int argc,char **argv) {
    CHECK(Suite::windowScale(0,0,1320,600)==1);
    CHECK(Suite::windowScale(30,64,1320,600)==1);
    CHECK(Suite::windowScale(1022,800,1320,600)==.75);
    CHECK(Suite::windowScale(2000,514,1320,600)==.75);
    CHECK(argc==2);
    auto lib=dlopen(argv[1],RTLD_LOCAL|RTLD_NOW);
    CHECK(lib);
    auto entry=(const clap_plugin_entry_t*)dlsym(lib,"clap_entry");
    CHECK(entry && entry->init(argv[1]));
    auto factory=(const clap_plugin_factory_t*)entry->get_factory(CLAP_PLUGIN_FACTORY_ID);
    clap_host_t host{CLAP_VERSION,nullptr,"CLAP-Wrapper-As-Standalone","","","1",
        [](auto*,auto*)->const void*{return nullptr;},[](auto*){},[](auto*){},[](auto*){}};
    Suite suite(factory,&host);
    CHECK(suite.start(48000,512));
    const char *id="com.stellate.vst.effects-grid";
    auto a=suite.make(id),b=suite.make(id);
    CHECK(a && b && a->start(48000,512) && b->start(48000,512));
    auto bank=(const clap_plugin_preset_load_t*)a->p->get_extension(a->p,CLAP_EXT_PRESET_LOAD);
    CHECK(bank->from_location(b->p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,"effects-grid/00000001"));
    suite.replace({a,b});
    std::string bytes;
    clap_ostream_t out{&bytes,[](auto*s,const void*d,uint64_t n)->int64_t {
        static_cast<std::string*>(s->ctx)->append((const char*)d,n); return n;
    }};
    CHECK(suite.save(&out));
    auto saved=bytes;
    clap_istream_t in{&bytes,[](auto*s,void*d,uint64_t n)->int64_t {
        auto &str=*static_cast<std::string*>(s->ctx);
        n=std::min(n,uint64_t(str.size()));
        memcpy(d,str.data(),n); str.erase(0,n); return n;
    }};
    Suite::List next;
    CHECK(suite.read(&in,next) && next.size()==2);
    suite.replace(next);
    CHECK(suite.save(&out) && bytes==saved);
    // An unavailable product between two valid windows must not lose either.
    const auto split=saved.rfind(id);
    const std::string retired="com.stellate.vst.retired\n5\na\n.\nb";
    bytes=saved.substr(0,split)+retired+saved.substr(split);
    Suite::List recovered;
    CHECK(suite.read(&in,recovered) && recovered.size()==2);
    suite.replace(std::move(recovered));
    CHECK(suite.save(&out) && bytes==saved);
    bytes="Stellate1\n"+retired.substr(0,retired.size()-1);
    Suite::List truncated;
    CHECK(!suite.read(&in,truncated));
    bytes=saved;
    bytes.resize(bytes.size()-3);
    Suite::List bad;
    CHECK(!suite.read(&in,bad));
    float signal[512],l[512],r[512];
    std::fill_n(signal,512,.4f);
    float *src[]={signal,signal},*dst[]={l,r};
    clap_audio_buffer_t input{src,nullptr,2},output{dst,nullptr,2};
    clap_process_t block{};
    block.audio_inputs=&input; block.audio_outputs=&output;
    block.audio_inputs_count=block.audio_outputs_count=1; block.frames_count=512;
    auto run=[&](Suite::List voices) {
        suite.replace(voices);
        for (int i=0;i<20;i++) suite.mix(block);
        return l[511];
    };
    float sum=run(next),left=run({a}),right=run({b});
    CHECK(left!=right && sum==left+right && run({})==0);
    // Both instrument windows receive the same MIDI stream. Their sum
    // must match two copies of a separate playback of that note.
    const char *synth="com.stellate.vst.rack";
    if (auto single=suite.make(synth)) {
        auto first=suite.make(synth),second=suite.make(synth);
        CHECK(first && second && single->start(48000,512) && first->start(48000,512) && second->start(48000,512));
        clap_event_midi_t note{{sizeof note,0,0,CLAP_EVENT_MIDI,0},0,{0x90,48,100}};
        clap_input_events_t events{&note,[](auto*s){return s->ctx?1u:0u;},
            [](auto*s,uint32_t){return (const clap_event_header_t*)s->ctx;}};
        block.in_events=&events;
        auto play=[&](Suite::List voices) {
            suite.replace(std::move(voices));
            events.ctx=&note;
            std::vector<float> audio;
            for (int i=0;i<8;++i) {
                suite.mix(block);
                events.ctx=nullptr;
                audio.insert(audio.end(),l,l+512);
            }
            return audio;
        };
        auto one=play({single}),two=play({first,second});
        CHECK(*std::max_element(one.begin(),one.end())>0);
        for (size_t i=0;i<one.size();++i) CHECK(two[i]==2*one[i]);
    }
    suite.stop();
}
