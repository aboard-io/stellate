// A host without a run loop. Compare both the loaded and the reopened
// component with a separately linked workstation engine, sample for sample.
#include "Studio.h"
#include "ChainCheck.h"
#include "Master.h"
#include "WestDistributor.h"
#include <clap/clap.h>
#include <dlfcn.h>
#include <fstream>
#include <iostream>
#include <cstring>

using namespace s88;
using P=const clap_plugin_t *;
static std::string current;
#define CHECK(x) do { if (!(x)) { std::cerr<<current<<" line "<<__LINE__<<" " #x "\n"; std::exit(1); } } while(0)
static std::string readFile(std::string path) {
    std::ifstream f(path,std::ios::binary);
    CHECK(f);
    f.seekg(0,std::ios::end);
    std::string bytes(size_t(f.tellg()),0);
    f.seekg(0);
    f.read(bytes.data(),bytes.size());
    return bytes;
}
static auto state(P p) {return static_cast<const clap_plugin_state_t*>(p->get_extension(p,CLAP_EXT_STATE));}
static void reopen(P src,P dst) {
    std::string bytes;
    clap_ostream_t out{&bytes,[](auto *s,const void *data,uint64_t n)->int64_t{
        static_cast<std::string*>(s->ctx)->append(static_cast<const char*>(data),n);
        return n;
    }};
    CHECK(state(src)->save(src,&out) && !bytes.empty());
    std::string_view data(bytes);
    clap_istream_t in{&data,[](auto *s,void *b,uint64_t n)->int64_t{
        auto &v=*static_cast<std::string_view*>(s->ctx);
        n=std::min<uint64_t>(v.size(),n);
        memcpy(b,v.data(),n); v.remove_prefix(n);
        return n;
    }};
    CHECK(state(dst)->load(dst,&in));
}
static void resources(Studio &ref, const Studio *loaded=nullptr) {
    if(loaded) ref.bankForRestore()=loaded->bank();
    else
    for(auto name:{"samples","tables"}) {
        auto base=std::string("ui/")+name;
        auto wav=readFile(base+".wav"), meta=readFile(base+".json");
        auto data=reinterpret_cast<const uint8_t*>(wav.data());
        CHECK(base=="ui/samples"?ref.loadLibrary(meta,data,wav.size()):ref.loadTables(meta,data,wav.size()));
    }
    for(auto voice:{"soprano","mezzo-soprano","contralto","tenor","baritone","bass"}) {
        auto card=readFile(std::string("ui/cards/singer-")+voice+".bin");
        CHECK(ref.loadSinger(reinterpret_cast<const uint8_t*>(card.data()),card.size()));
    }
}
static void start(P p,int hz,int n) {
    CHECK(p->activate(p,hz,1,n) && p->start_processing(p));
}
static void stop(P p) {p->stop_processing(p);p->deactivate(p);p->destroy(p);}
static void bypass(P p,bool on) {
    auto knobs=static_cast<const clap_plugin_params_t*>(p->get_extension(p,CLAP_EXT_PARAMS));
    clap_param_info_t info{};
    CHECK(knobs->get_info(p,knobs->count(p)-1,&info) && (info.flags&CLAP_PARAM_IS_BYPASS));
    clap_event_param_value_t e{};
    e.header={sizeof e,0,0,CLAP_EVENT_PARAM_VALUE,0};
    e.param_id=info.id;
    e.value=on;
    clap_input_events_t events{&e,[](auto*){return 1u;},[](auto*s,uint32_t){return static_cast<const clap_event_header_t*>(s->ctx);}};
    knobs->flush(p,&events,nullptr);
}
struct Buffer {
    float l[512],r[512];
    float *channels[2]={l,r};
    clap_audio_buffer_t audio{channels,nullptr,2};
    bool same(const Buffer &other,int n) const {
        return !memcmp(l,other.l,n*sizeof(float)) && !memcmp(r,other.r,n*sizeof(float));
    }
};
int main(int argc,char **argv) {
    CHECK(argc==7);
    const std::string dir=argv[1], id=argv[3];
    const int index=std::stoi(argv[4]),hz=std::stoi(argv[5]),n=std::stoi(argv[6]);
    CHECK(n==64 || n==512);
    current=id;
    const auto root=dir+"/"+id+"/";
    auto meta=Json::parse(readFile(root+"plugin.json"));
    const bool fx=meta["kind"].str()=="effect", clock=id=="clockwork";
    auto handle=dlopen(argv[2],RTLD_LOCAL|RTLD_NOW);
    CHECK(handle);
    auto entry=static_cast<const clap_plugin_entry_t*>(dlsym(handle,"clap_entry"));
    CHECK(entry && entry->init(argv[2]));
    auto factory=static_cast<const clap_plugin_factory_t*>(entry->get_factory(CLAP_PLUGIN_FACTORY_ID));
    clap_host_t host{CLAP_VERSION,nullptr,"Bank check","Stellate","","1",
        [](auto*,auto*)->const void*{return nullptr;},[](auto*){},[](auto*){},[](auto*){}};
    auto desc=factory->get_plugin_descriptor(factory,index);
    CHECK(desc && std::string(desc->id)=="com.stellate.vst."+id);
    auto create=[&]{
        auto p=factory->create_plugin(factory,&host,desc->id);
        CHECK(p && p->init(p));
        return p;
    };
    auto ref=std::make_unique<Studio>();
    auto context=std::make_unique<Song>();
    if(meta["kind"].str()=="track" || meta["kind"].str()=="drone") resources(*ref);
    Json first;
    auto original=create(),copy=create();
    if(!fx) {
        auto mode=static_cast<const clap_plugin_render_t*>(copy->get_extension(copy,CLAP_EXT_RENDER));
        CHECK(mode->set(copy,CLAP_RENDER_OFFLINE));
        start(original,hz,n);start(copy,hz,n);
        std::ifstream initial(root+"bank.txt");
        std::string head;
        std::getline(initial,head);
        first=Json::parse(head)["song"];
        CHECK(ref->setSong(first, true));
        ref->prepare(hz,n);
        ref->idle();
        if(clock) ref->engine().strikeOut=[](void*,int,int,float){};
        if(id=="model" || id=="voice") ref->command({Command::Mpe,15,0,48,2});
    }
    const auto old=id=="rack"?Json::parse(readFile(root+"distributor.json")):Json();
    size_t count=0,legacy=0;
    std::ifstream file(root+"bank.txt");
    for(std::string line;std::getline(file,line);++count) {
        auto row=Json::parse(line);
        const auto &song=row["song"];
        current=id+" "+std::to_string(count)+" "+meta["presets"][count].str()+" "+std::to_string(hz)+"/"+std::to_string(n);
        if(fx && count) {original=create();copy=create();}
        auto bank=static_cast<const clap_plugin_preset_load_t*>(original->get_extension(original,CLAP_EXT_PRESET_LOAD));
        char key[100];
        snprintf(key,sizeof key,"%s/%08zu",id.c_str(),count);
        CHECK(bank->from_location(original,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,key));
        reopen(original,copy);
        auto fresh=create();
        CHECK(bank->from_location(fresh,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,key));
        start(fresh,hz,n);
        // A reused engine can retain oscillators and release tails. Match
        // the new host with a second, equally fresh workstation timeline.
        std::unique_ptr<Studio> clean;
        if(!fx && !song.has("distributor")) {
            clean=std::make_unique<Studio>();
            if(id=="voice") resources(*clean,ref.get());
            else clean->bankForRestore()=ref->bank();
            CHECK(clean->setSong(first, true));
            if(count) CHECK(clean->setSong(song, true));
            clean->engine().live(clock);
            clean->prepare(hz,n);
            if(id=="model" || id=="voice") clean->command({Command::Mpe,15,0,48,2});
            if(id=="drums") clean->engine().hardAccent.store(112);
            clean->idle();
            if(clock) clean->engine().strikeOut=[](void*,int,int,float){};
        }
        std::unique_ptr<ChainCheck> effect;
        std::unique_ptr<WestDistributor> west;
        int delay=0;
        if(fx) {
            start(original,hz,n);start(copy,hz,n);
            effect=std::make_unique<ChainCheck>(song["tracks"][0]["inserts"],*context,hz);
            delay=effect->delay;
        } else if(song.has("distributor")) {
            const auto &prior=old["presets"][legacy++]["line"];
            CHECK(prior["song"].dump()==song["distributor"].dump());
            west=std::make_unique<WestDistributor>();
            west->loadStateJson(prior["song"].dump());
            west->prepare(hz);
            // The old paper instrument sent all its normalized controls.
            size_t k=0;
            for(auto &q:old["params"].items()) {
                const auto &m=q["sets"][0], &t=m["t"];
                double x=float(prior["p"][k++].num());
                west->setParam(WestDistributor::paramAt(m["path"]),float(t[0].num()+x*(t[t.size()-1].num()-t[0].num())));
            }
        } else {
            CHECK(ref->setSong(song, true));
            ref->idle();
        }
        const int note=song["tracks"][0]["mode"].integer()==3?36:60;
        clap_event_midi_t midi{{sizeof midi,0,0,CLAP_EVENT_MIDI,0},0,{0x90,uint8_t(note),100}};
        clap_input_events_t events{&midi,[](auto*s){return s->ctx?1u:0u;},
            [](auto*s,uint32_t){return static_cast<const clap_event_header_t*>(s->ctx);}};
        clap_event_transport_t transport{};
        transport.flags=CLAP_TRANSPORT_IS_PLAYING|CLAP_TRANSPORT_HAS_TEMPO|CLAP_TRANSPORT_HAS_BEATS_TIMELINE;
        transport.tempo=120;
        Buffer a,b,c,source,expected;
        clap_process_t block{};
        block.frames_count=n;
        block.audio_inputs=&source.audio;block.audio_inputs_count=fx;
        block.audio_outputs_count=1;block.in_events=&events;
        if(clock || fx) block.transport=&transport;
        double power=0,peak=0;
        auto input=[](int t,int ch){return t<0?0.f:float(.18*std::sin(t*(ch?.029:.053)));};
        // Use the workstation's BS.1770 meter on a longer common audition,
        // preserving the raw samples for the comparison and peak test.
        const bool measure=hz==44100 && n==512;
        Master meter;
        MixStatus levels;
        MixSettings flat;
        flat.monoBass=flat.limiter=flat.dither=0;
        if(measure) meter.prepare(hz);
        int frames=(((measure?hz:hz/8)+511)/512)*512;
        if(clock) frames=hz*3/512*512;
        int total=0;
        for(int t=0;t<frames+1024;t+=n) {
            if(t==frames || t==frames+512) for(auto p:{original,copy,fresh}) bypass(p,t==frames);
            for(int i=0;i<n;++i) {
                source.l[i]=expected.l[i]=input(t+i,0);
                source.r[i]=expected.r[i]=input(t+i,1);
            }
            transport.song_pos_beats=clap_beattime(t*2.*CLAP_BEATTIME_FACTOR/hz);
            events.ctx=t || fx || clock?nullptr:&midi;
            block.audio_outputs=&a.audio;
            CHECK(original->process(original,&block)!=CLAP_PROCESS_ERROR);
            block.audio_outputs=&b.audio;
            CHECK(copy->process(copy,&block)!=CLAP_PROCESS_ERROR);
            CHECK(a.same(b,n));
            block.audio_outputs=&c.audio;
            CHECK(fresh->process(fresh,&block)!=CLAP_PROCESS_ERROR);
            if(clean) {
                MidiEvent trigger{0,0x90,uint8_t(note),100};
                if(clock) clean->engine().setHostClock(true,120,4.*transport.song_pos_beats/CLAP_BEATTIME_FACTOR);
                Buffer reference;
                clean->engine().process(reference.l,reference.r,nullptr,n,&trigger,events.ctx?1:0);
                if(t<frames) CHECK(c.same(reference,n));
                else if(t<frames+512) for(int j=0;j<n;++j) if(t+j>=frames+256)
                    CHECK(c.l[j]==0 && c.r[j]==0);
            } else CHECK(a.same(c,n));
            if(fx) {
                float work[1024];
                Clock clk{4.*transport.song_pos_beats/CLAP_BEATTIME_FACTOR,8./hz,120,double(hz),true};
                clk.grid.bar=16;
                effect->process(work,expected.l,expected.r,n,clk,nullptr);
            } else if(west) {
                if(!t) {west->setPower(true);west->noteNow(note,100/127.f);}
                west->process(expected.l,expected.r,n);
            } else {
                MidiEvent e{0,0x90,uint8_t(note),100};
                if(clock) ref->engine().setHostClock(true,120,4.*transport.song_pos_beats/CLAP_BEATTIME_FACTOR);
                ref->engine().process(expected.l,expected.r,nullptr,n,&e,events.ctx?1:0);
            }
            if(t<frames) {
                if(!a.same(expected,n)) for(int j=0;j<n;++j) {
                    if(a.l[j]!=expected.l[j] || a.r[j]!=expected.r[j]) {
                        std::cerr<<"at "<<t+j<<" "<<std::hexfloat<<a.l[j]<<" "<<expected.l[j]<<" "<<a.r[j]<<" "<<expected.r[j]<<"\n";
                        break;
                    }
                }
                CHECK(a.same(expected,n));
                for(int i=0;i<n;++i) for(double v:{a.l[i],a.r[i]}) {
                    CHECK(std::isfinite(v));
                    power+=v*v;peak=std::max(peak,std::abs(v));
                }
                if(measure) meter.process(a.l,a.r,n,flat,true,levels);
                total+=n;
                if(total==frames && !power && frames<hz*2) frames=hz*2/512*512;
            } else if(t<frames+512) {
                for(int i=0;i<n;++i) if(t+i>=frames+256) {
                    CHECK(a.l[i]==(fx?input(t+i-delay,0):0.f));
                    CHECK(a.r[i]==(fx?input(t+i-delay,1):0.f));
                }
            }
        }
        std::cout<<count<<" "<<peak<<" "<<std::sqrt(power/(2*total))<<" "<<levels.lufsI<<std::endl;
        stop(fresh);
        if(fx) {stop(original);stop(copy);}
    }
    CHECK(count && count==meta["presets"].size() && legacy==old["presets"].size());
    if(!fx) {stop(original);stop(copy);}
    entry->deinit();
}
