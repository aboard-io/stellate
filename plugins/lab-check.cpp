// SPDX-License-Identifier: MIT
// A real CLAP instance and an independent, cold engine insert for each
// preset. Feed the two paths separately, including host time and Hears.
#include "Core.h"
#include "ChainCheck.h"
#include "Json.h"
#include <clap/clap.h>
#include <clap/ext/audio-ports-activation.h>
#include <clap/ext/configurable-audio-ports.h>
#include <dlfcn.h>
#include <fstream>
#include <iostream>
#include <cstring>
#include <cmath>
#include <CoreFoundation/CoreFoundation.h>

#define CHECK(x) do { if (!(x)) { std::cerr << index << " line " << __LINE__ << ": " #x "\n"; return 1; } } while (0)
// As in tests/portable/host.cpp, count the allocator on the calling thread
// only. Worker-side provisioning is allowed while audio runs.
extern "C" void (*malloc_logger)(uint32_t, uintptr_t, uintptr_t, uintptr_t, uintptr_t, uint32_t);
static std::atomic<bool> rendering{false};
static const pthread_t audioThread=pthread_self();
static int allocations=0;
template<class F> bool render(F play) {
    rendering=true;
    const bool ok=play();
    rendering=false;
    return ok && !allocations;
}
static int restarts=0, changes=0;
static const clap_host_tail_t changed{[](auto*) { ++changes; }};
namespace native { bool isMain() { return pthread_main_np(); } }
namespace {
#include "Notes.h"
std::string data;
std::string resource(const char *name) {
    std::ifstream file(data+name);
    return std::string(std::istreambuf_iterator<char>(file),{});
}
}
static void ignore(const clap_host_t*) {}
int main(int argc,char **argv) {
    int index=0;
    CHECK(argc==4);
    malloc_logger=[](uint32_t,uintptr_t,uintptr_t,uintptr_t,uintptr_t,uint32_t) {
        if (rendering && pthread_equal(pthread_self(),audioThread)) ++allocations;
    };
    // A disabled logger must not produce a false pass.
    rendering=true;
    void *volatile probe=malloc(53);
    free(probe);
    rendering=false;
    CHECK(allocations>0);
    allocations=0;
    data=argv[2];
    data.resize(data.rfind('/')+1);
    // The editor can write non-parameter rows. Reopen them in a different
    // instance. Exercise the actual measurement path with a watched insert.
    {
        auto src=std::make_unique<Core>();
        const auto edits=Json::parse(R"([[["tracks",0,"inserts",0,"rows"],["100_ . 20/ 80?60","","","7 . -12","","","","2 1 4 3"]]])");
        if (src->lab->grid() || src->lab->type==s88::INS_BEATLAB)
            CHECK(src->change(src->changes,edits,"",""));
        for(size_t i=0;i<src->params.size();++i)
            src->turn(src->changes,i,float(src->is.knobs[i].snap(.37)));
        auto dst=std::make_unique<Core>();
        CHECK(dst->restore(src->save()));
        for(size_t i=0;i<src->params.size();++i)
            CHECK(std::abs(dst->params[i]->get()-src->params[i]->get())<1e-6);
        if (dst->lab->grid() || dst->lab->type==s88::INS_BEATLAB)
            CHECK(Lab::insert(Json::parse(dst->songText()))["rows"].dump()==edits[0][1].dump());
        dst->prepareToPlay(48000,128);
        std::string error;
        CHECK(dst->taps()->watch({0,0,0},s88::TAP_LEVEL,&error)>=0);
        Notes midi;
        float l[257],r[257],in[257];
        std::fill_n(in,257,.1f);
        for(int j=0;j<20;++j)
            CHECK(render([&]{
                dst->play({257,l,r,in,in},Notes::Stream{midi,nullptr,nullptr,false},false);
                return true;
            }));
        std::vector<uint8_t> buffer;
        dst->taps()->packAll(buffer);
        CHECK(buffer.size()>16);
        dst->taps()->stopAll();
        // The board can be emptied, and then the sound goes straight through.
        // Every effect on it says how it stands, for its own picture.
        if (dst->lab->grid()) {
            auto text=dst->songText();
            auto full=Json::parse(text), none=Json::parse(text);
            none.find("tracks")->at(0).set("inserts",Json::parse(R"([{"type":"OFF","slotId":0,"cell":0,"mix":100,"on":1,"p":[]}])"));
            auto &cells=*full.find("tracks")->at(0).find("inserts");
            auto second=Json::parse(cells.at(0).dump());
            cells.at(0).set("cell",0);
            second.set("slotId",4); second.set("cell",1);
            cells.push(std::move(second));
            for (auto [board,count] : {std::pair{&none,0},std::pair{&full,2}}) {
                CHECK(dst->change(dst->changes,Json(),board->dump(),""));
                for(int j=0;j<20;++j)
                    CHECK(render([&]{
                        dst->play({257,l,r,in,in},Notes::Stream{midi,nullptr,nullptr,false},false);
                        return true;
                    }));
                if (!count) CHECK(std::equal(in,in+257,l) && std::equal(in,in+257,r));
                auto o=Json::object();
                dst->lab->look(o);
                const auto &rows=o["rows"];
                CHECK(int(rows.size())==count);
                for(int i=0;i<count;++i) {
                    const auto &row=rows[size_t(i)];
                    CHECK(row[1].integer(-1)==i && row.size()>40);
                    double most=0;
                    for(size_t k=row.size()-16;k<row.size();++k) most=std::max(most,std::abs(row[k].num()));
                    CHECK(most>0);
                }
            }
        }
    }
    auto lib=dlopen(argv[1],RTLD_LOCAL|RTLD_NOW);
    CHECK(lib);
    auto entry=(const clap_plugin_entry_t*)dlsym(lib,"clap_entry");
    CHECK(entry && entry->init(argv[1]));
    auto factory=(const clap_plugin_factory_t*)entry->get_factory(CLAP_PLUGIN_FACTORY_ID);
    auto d=factory->get_plugin_descriptor(factory,std::stoul(argv[3]));
    clap_host_t host{CLAP_VERSION,nullptr,"Insert check","Stellate","","1",
        [](auto*,const char*id)->const void*{return !strcmp(id,CLAP_EXT_TAIL)?&changed:nullptr;},
        [](auto*) { ++restarts; },ignore,ignore};
    std::ifstream files(argv[2]);
    std::string line;
    auto song=std::make_unique<s88::Song>();
    int least=100000, most=0, initial=0;
    bool transitioned=false;
    auto program=[&](int i) {
        char number[16];
        snprintf(number,sizeof number,"/%08d",i);
        return std::string(strrchr(d->id,'.')+1)+number;
    };
    s88::InsertSlot first;
    while(std::getline(files,line)) {
        auto doc=s88::Json::parse(line);
        s88::InsertSlot slot;
        s88::insertSlotFromJson(doc["song"]["tracks"][0]["inserts"][0],slot);
        const bool keyed=strstr(d->id,"effects-grid") || slot.type!=s88::INS_LOOPLAB;
        auto p=factory->create_plugin(factory,&host,d->id);
        CHECK(p && p->init(p));
        auto ports=(const clap_plugin_audio_ports_t*)p->get_extension(p,CLAP_EXT_AUDIO_PORTS);
        auto config=(const clap_plugin_configurable_audio_ports_t*)p->get_extension(p,CLAP_EXT_CONFIGURABLE_AUDIO_PORTS);
        auto latency=(const clap_plugin_latency_t*)p->get_extension(p,CLAP_EXT_LATENCY);
        auto knobs=(const clap_plugin_params_t*)p->get_extension(p,CLAP_EXT_PARAMS);
        auto bank=(const clap_plugin_preset_load_t*)p->get_extension(p,CLAP_EXT_PRESET_LOAD);
        CHECK(ports->count(p,true)==(keyed?2:1));
        clap_audio_port_info_t info{};
        if (keyed) CHECK(ports->get(p,1,true,&info) && !strcmp(info.name,"Hears") && !info.flags);
        CHECK(bank->from_location(p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,program(index).c_str()));
        auto state=(const clap_plugin_state_t*)p->get_extension(p,CLAP_EXT_STATE);
        std::string saved;
        clap_ostream_t write{&saved,[](auto*s,const void*b,uint64_t n)->int64_t {
            static_cast<std::string*>(s->ctx)->append((const char*)b,n);
            return n;
        }};
        CHECK(state->save(p,&write));
        CHECK(bank->from_location(p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,program(index?0:1).c_str()));
        clap_istream_t read{&saved,[](auto*s,void*b,uint64_t n)->int64_t {
            auto &v=*static_cast<std::string*>(s->ctx);
            n=std::min<uint64_t>(n,v.size());
            memcpy(b,v.data(),n);
            v.erase(0,n);
            return n;
        }};
        CHECK(state->load(p,&read));
        clap_param_info_t mix{},record{},length{},freeze{};
        for (unsigned k=0;k<knobs->count(p);k++) {
            clap_param_info_t q{};
            CHECK(knobs->get_info(p,k,&q));
            if (!strcmp(q.name,"Mix")) mix=q;
            CHECK(q.name[0] && (q.flags & CLAP_PARAM_IS_AUTOMATABLE));
            if (!strcmp(q.name,"Freeze")) freeze=q;
            if (!strcmp(q.name,"Deck A Record")) record=q;
            if (!strcmp(q.name,"Deck A Length")) length=q;
        }
        CHECK(!strcmp(mix.name,"Mix"));
        auto set=[&](clap_id id,double v) {
            clap_event_param_value_t e{};
            e.header={sizeof e,0,0,CLAP_EVENT_PARAM_VALUE,0};
            e.param_id=id; e.value=v;
            clap_input_events_t list{&e,[](auto*){return 1u;},
                [](auto*l,uint32_t){return (const clap_event_header_t*)l->ctx;}};
            knobs->flush(p,&list,nullptr);
        };
        constexpr int n=257;
        constexpr double rate=48000;
        const auto &inserts=doc["song"]["tracks"][0]["inserts"];
        const bool chain=inserts.size()>1;
        int delay=ChainCheck(inserts,*song,rate).delay;
        if (!index) { initial=delay; first=slot; }
        least=std::min(delay,least);
        most=std::max(delay,most);
        for(int mode=0;mode<(keyed?4:3);++mode) {
            const bool mono=mode%2, wet=mode==0 || mode==3;
            bool played=false;
            if (keyed) {
                auto active=(const clap_plugin_audio_ports_activation_t*)p->get_extension(p,CLAP_EXT_AUDIO_PORTS_ACTIVATION);
                CHECK(active && active->set_active(p,true,1,mode!=3,32));
            } else if (wet) {
                CHECK(record.id && length.id);
                set(record.id,1);
                set(length.id,0);
                slot.p[0]=1;
                slot.p[1]=1;
            }
            clap_audio_port_configuration_request_t req[2]{};
            for(unsigned k=0;k<2;++k) {
                req[k].is_input=true; req[k].port_index=k;
                req[k].channel_count=mono?1:2;
            }
            CHECK(config->apply_configuration(p,req,keyed?2:1));
            if(mode==1) set(0x62797073,1);
            if(mode==3) set(mix.id,slot.mix/100.);
            if(chain && mode>=2) for(size_t i=1;i<inserts.size();++i) {
                clap_param_info_t q{};
                CHECK(knobs->get_info(p,i*9,&q));
                set(q.id,mode==2?0:inserts[i]["mix"].num()/100);
            }
            if(mode==2) { set(0x62797073,0); set(mix.id,0); }
            CHECK(p->activate(p,rate,1,n) && p->start_processing(p));
            CHECK(latency->get(p)==delay);
            auto tail=(const clap_plugin_tail_t*)p->get_extension(p,CLAP_EXT_TAIL);
            CHECK(tail && tail->get(p)>0);
            auto ref=std::make_unique<s88::InsertProc>();
            ChainCheck serial(inserts,*song,rate);
            ref->prepare(rate,true,true,true);
            ref->provisionPack(slot.type);
            ref->provisionMicro(slot,*song);
            ref->provisionSteps(slot);
            ref->atOnce();
            float a[n],b[n],c[n],u[n],v[n],l[n],r[n],k1[n],k2[n],scratch[2*n];
            float *in[]={a,b}, *out[]={l,r}, *side[]={k1,k2};
            const unsigned channels=mono?1:2;
            clap_audio_buffer_t inputs[]={{in,nullptr,channels},{side,nullptr,channels}},output{out,nullptr,2};
            clap_process_t block{};
            block.audio_inputs_count=keyed?2:1; block.audio_outputs_count=1;
            block.audio_inputs=inputs; block.audio_outputs=&output; block.frames_count=n;
            clap_event_transport_t t{};
            t.flags=CLAP_TRANSPORT_IS_PLAYING|CLAP_TRANSPORT_HAS_BEATS_TIMELINE|CLAP_TRANSPORT_HAS_TEMPO;
            t.flags|=CLAP_TRANSPORT_HAS_TIME_SIGNATURE;
            t.tsig_num=7;
            t.tsig_denom=8;
            block.transport=&t;
            auto signal=[](int i,int ch){return i<0?0.f:float(.18*std::sin((.031+ch*.017)*i)+(i%3907==0?.41:0));};
            const bool switchDelay=!mode && delay!=initial && !transitioned;
            const bool palette=!mode && !keyed && index;
            std::string emptyDeck;
            if (!mode && !keyed) {
                saved.clear();
                CHECK(state->save(p,&write));
                emptyDeck.swap(saved);
            }
            auto target=first;
            if (palette) {
                target.p[0]=1; target.p[1]=1;
                target.mix=slot.mix;
            }
            for(int j=0;j<(wet?(switchDelay || palette?440:400):delay/n+6);++j) {
                if (j==400) {
                    if (palette) {
                        CHECK(state->save(p,&write) && saved==emptyDeck);
                    }
                    restarts=0;
                    CHECK(bank->from_location(p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,program(0).c_str()));
                    ref->provisionSteps(target);
                }
                if (j==401 && switchDelay) {
                    CFRunLoopRunInMode(kCFRunLoopDefaultMode,.1,false);
                    CHECK(restarts==1);
                    p->stop_processing(p);
                    p->deactivate(p);
                    CHECK(p->activate(p,rate,1,n) && p->start_processing(p));
                    CHECK(latency->get(p)==initial);
                }
                block.steady_time=j*n;
                t.tempo=j<63?127:98;
                t.song_pos_beats=clap_beattime((j<63?(keyed?3.5:0.):10.)*CLAP_BEATTIME_FACTOR)+
                    clap_beattime(j*n*t.tempo*CLAP_BEATTIME_FACTOR/(60*rate));
                s88::Clock clock{4.*t.song_pos_beats/CLAP_BEATTIME_FACTOR,t.tempo/(15*rate),t.tempo,rate,true};
                clock.grid.bar=14;
                for(int i=0;i<n;++i) {
                    int pos=j*n+i;
                    u[i]=a[i]=signal(pos,0); v[i]=b[i]=signal(pos,mono?0:1);
                    k1[i]=pos%7919<900?.72f:0; k2[i]=.2f*k1[i];
                    c[i]=mono?k1[i]:.5f*(k1[i]+k2[i]);
                }
                CHECK(render([&]{return p->process(p,&block)!=CLAP_PROCESS_ERROR;}));
                if(wet && chain && j<400) serial.process(scratch,u,v,n,clock,keyed && mode!=3?c:nullptr);
                else if(wet) ref->routed(scratch,j<400?delay:initial,j<400?slot:target,u,v,n,clock,1,nullptr,keyed && mode!=3?c:nullptr);
                else for(int i=0;i<n;++i) {
                    u[i]=signal(j*n+i-delay,0); v[i]=signal(j*n+i-delay,mono?0:1);
                }
                if(!keyed && wet && j>25 && memcmp(l,a,sizeof a)) played=true;
                if(memcmp(u,l,sizeof l)||memcmp(v,r,sizeof r)) {
                    std::cerr<<d->name<<" preset "<<index<<" mode "<<mode<<" block "<<j<<"\n";
                    for(int i=0;i<n;++i) if(u[i]!=l[i]||v[i]!=r[i]) {
                        std::cerr<<i<<" expected "<<std::hexfloat<<u[i]<<" got "<<l[i]<<"\n"; break;
                    }
                    return 1;
                }
            }
            CHECK(keyed || !wet || played);
            if (!mode && slot.type==s88::INS_BEATLAB) {
                CHECK(freeze.id);
                for (int held : {0,1,0}) {
                    const auto before=tail->get(p);
                    int was=changes;
                    set(freeze.id,held);
                    CHECK(render([&]{return p->process(p,&block)!=CLAP_PROCESS_ERROR;}));
                    CHECK((tail->get(p)>=INT32_MAX)==bool(held));
                    CHECK(changes-was==int(before!=tail->get(p)));
                }
                set(freeze.id,slot.p[8]/100.);
            }
            // Change delay under a stream long enough to fill both delay
            // lines. Check the exact dry samples on both sides of restart.
            if (mode==3 && delay!=initial && !transitioned) {
                set(0x62797073,1);
                restarts=0;
                for (int j=400;j<405;++j) {
                    block.steady_time=j*n;
                    for (int i=0;i<n;++i) a[i]=signal(j*n+i,0);
                    if (j==402) CHECK(bank->from_location(p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,program(0).c_str()));
                    CHECK(render([&]{return p->process(p,&block)!=CLAP_PROCESS_ERROR;}));
                    int behind=latency->get(p);
                    CHECK(behind==(j>402?initial:delay));
                    if (j>400) for (int i=0;i<n;++i) {
                        const float x=signal(j*n+i-behind,0);
                        CHECK(l[i]==x && r[i]==x);
                    }
                    if (j==402) {
                        CFRunLoopRunInMode(kCFRunLoopDefaultMode,.1,false);
                        CHECK(restarts==1);
                        p->stop_processing(p);
                        p->deactivate(p);
                        CHECK(p->activate(p,rate,1,n) && p->start_processing(p));
                    }
                }
                transitioned=true;
            }
            p->stop_processing(p);
            p->deactivate(p);
            if (switchDelay || palette)
                CHECK(bank->from_location(p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,program(index).c_str()));
        }
        p->destroy(p);
        // Compare a block-zero program event without a run loop against
        // the selected live preset and an independently provisioned insert.
        if (chain || slot.type==s88::INS_VERBLAB || slot.type==s88::INS_BEATLAB) {
            for (int offline : {0,1}) {
                p=factory->create_plugin(factory,&host,d->id);
                CHECK(p && p->init(p));
                auto renderer=(const clap_plugin_render_t*)p->get_extension(p,CLAP_EXT_RENDER);
                CHECK(renderer->set(p,offline?CLAP_RENDER_OFFLINE:CLAP_RENDER_REALTIME));
                bank=(const clap_plugin_preset_load_t*)p->get_extension(p,CLAP_EXT_PRESET_LOAD);
                if (!offline) CHECK(bank->from_location(p,CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN,nullptr,program(index).c_str()));
                CHECK(p->activate(p,rate,1,n) && p->start_processing(p));
                auto ref=std::make_unique<s88::InsertProc>();
            ChainCheck serial(inserts,*song,rate);
                ref->prepare(rate,true,true,true);
                ref->provisionPack(slot.type);
                ref->provisionMicro(slot,*song);
                ref->provisionSteps(slot);
                ref->atOnce();
                float a[n],b[n],u[n],v[n],l[n],r[n],scratch[2*n];
                float *in[]={a,b}, *out[]={l,r};
                clap_audio_buffer_t input{in,nullptr,2},output{out,nullptr,2};
                clap_event_param_value_t e{};
                e.header={sizeof e,0,0,CLAP_EVENT_PARAM_VALUE,0};
                e.param_id=0x70727374; e.value=index;
                clap_input_events_t events{offline?&e:nullptr,[](auto*s){return s->ctx?1u:0u;},
                    [](auto*s,uint32_t){return (const clap_event_header_t*)s->ctx;}};
                clap_event_transport_t t{};
                t.flags=CLAP_TRANSPORT_IS_PLAYING|CLAP_TRANSPORT_HAS_TEMPO|CLAP_TRANSPORT_HAS_BEATS_TIMELINE;
                t.tempo=120;
                clap_process_t block{};
                block.audio_inputs_count=block.audio_outputs_count=1;
                block.audio_inputs=&input; block.audio_outputs=&output; block.frames_count=n;
                block.in_events=&events; block.transport=&t;
                for (int j=0;j<100;++j) {
                    t.song_pos_beats=clap_beattime(j*n*2.*CLAP_BEATTIME_FACTOR/rate);
                    s88::Clock clock{4.*t.song_pos_beats/CLAP_BEATTIME_FACTOR,8./rate,120,rate,true};
                    clock.grid.bar=16;
                    for (int k=0;k<n;++k)
                        u[k]=v[k]=a[k]=b[k]=.4f*std::sin(.05f*(j*n+k))+((j*n+k)%1000?0:.5f);
                    CHECK(render([&]{return p->process(p,&block)!=CLAP_PROCESS_ERROR;}));
                    events.ctx=nullptr;
                    if(chain) serial.process(scratch,u,v,n,clock,nullptr);
                    else ref->routed(scratch,delay,slot,u,v,n,clock,1,nullptr,nullptr);
                    if (memcmp(u,l,sizeof l)||memcmp(v,r,sizeof r)) std::cerr<<"offline "<<offline<<" block "<<j<<"\n";
                    CHECK(!memcmp(u,l,sizeof l) && !memcmp(v,r,sizeof r));
                }
                p->stop_processing(p);
                p->deactivate(p);
                p->destroy(p);
            }
        }
        ++index;
    }
    CHECK(index && (least==most || transitioned));
    malloc_logger=nullptr;
    std::cout<<d->name<<" "<<index<<" direct, bypass and Mix nulls, latency "<<least<<".."<<most<<"\n";
}
