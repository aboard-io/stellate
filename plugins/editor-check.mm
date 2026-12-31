// SPDX-License-Identifier: MIT
// Drive the CLAP editor without a window server. Only the web process
// and resource lookup are stand-ins. Use real NSView autoresizing.
#include <fstream>
#include <iostream>
#include "Clap.cpp"
#import <Cocoa/Cocoa.h>

#include "Frame.h"
@interface TestView : NSView
@end
@implementation TestView
- (void)resizeWithOldSuperviewSize:(NSSize)oldSize {
    native::follow(self);
}
@end

extern "C" void (*malloc_logger)(uint32_t,uintptr_t,uintptr_t,uintptr_t,uintptr_t,uint32_t);
static std::atomic<bool> measuring{false};
static const pthread_t audioThread=pthread_self();
static int allocations=0;

namespace native {
std::string dir,fail;
bool isMain() { return true; }
void onMain(void *p,void(*f)(void*)) { f(p); }
void *timer(void *,bool(*)(void*)) { return nullptr; }
void stop(void*) {}
std::string encode(const void*,size_t) { return {}; }
std::string file(const char *name) {
    if(name==fail) return {};
    std::string path(name);
    auto leaf=path.substr(path.find('/')+1);
    if(leaf.starts_with("cards__")) path="ui/cards/"+leaf.substr(7);
    else if(leaf.starts_with("tables.") || leaf.starts_with("samples.")) path="ui/"+leaf;
    else path=dir+path;
    if (!strcmp(name,"products")) return "effects-grid";
    std::ifstream f(path,std::ios::binary);
    if(!f) return {};
    f.seekg(0,std::ios::end);
    std::string bytes(size_t(f.tellg()),0);
    f.seekg(0);
    f.read(bytes.data(),bytes.size());
    return bytes;
}
void *page(const std::string &,void *,std::string (*)(void *,const std::string &)) {
    NSView *v=[TestView new];
    return (__bridge_retained void *)v;
}
void close(void *p) { [(__bridge_transfer NSView *)p removeFromSuperview]; }
void show(void *p,bool on) { [(__bridge NSView *)p setHidden:!on]; }
}
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": " #x "\n"; ++errors; } } while (0)
#include "StripCheck.h"
#include "TouchCheck.h"
#include "SaveCheck.h"
int main(int argc,char **argv) {
    @autoreleasepool {
        int errors=0;
        native::dir=std::string(argv[1])+"/";
        if(argc==4 && std::string(argv[3])=="save") return saves(argv[2]);
        if(argc==6 && std::string(argv[3])=="save")
            return saves(argv[2],std::stoi(argv[4]),std::stoi(argv[5]));
        if(argc==4) return touches(argv[2]);
        if(argc==3) return strips(argv[2]);
        clap_host_t host{CLAP_VERSION,nullptr,"Test","","","1",[](auto*,auto*)->const void*{return nullptr;}};
        // Check that every main destination resolves in the real engine.
        auto dummy=std::make_unique<s88::Song>();
        dummy->nTracks=1;
        dummy->tracks[0].kit.resize(s88::maxPads);
        dummy->tracks[0].inserts.add();
        for(auto id:{"model","rack","analog","cubic","fm","sampler","voice","drums"}) {
            std::ifstream rows(native::dir+id+"/bank.txt");
            for(std::string line;std::getline(rows,line);) {
                auto row=Json::parse(line);
                if(row["song"].has("distributor")) continue; // verified by bank-check
                for(auto &[key,set]:row["map"].members()) for(auto &m:set.items()) {
                    if(!key.starts_with("main.")) continue;
                    auto target=patchControl(*dummy,row["song"],m["path"]);
                    if(!target) std::cerr<<id<<" "<<key<<" "<<m["path"].dump()<<"\n";
                    CHECK(target);
                }
            }
        }
        if (!native::file("drone-lab/plugin.json").empty()) {
            Product drone("drone-lab/");
            auto [data,size]=drone.bank.front();
            auto row=Json::parse(std::string_view(data,size));
            const auto &x=row["song"]["tracks"][0]["inserts"][0];
            s88::InsertSlot slot;
            s88::insertSlotFromJson(x,slot);
            InsertControls controls(slot);
            auto spec=Json::parse(x["drone"].str());
            for(const auto &knob:drone.knobs) {
                bool bound=false;
                for(const auto &move:knob.moves) if(controls.bind(move,spec)) bound=true;
                if(!bound) std::cerr<<knob.name<<" missing destination\n";
                CHECK(bound);
            }
        }
        if (!native::file("analog/plugin.json").empty()) {
            // Exercise the same lookup with no earlier instrument that
            // could have brought the table ROM in as a side effect.
            auto needs=[](const std::string &track) {
                return s88::romNeeds(Json::parse("{\"v\":5,\"tracks\":["+track+"]}"));
            };
            CHECK(!needs(R"({"patch":{"ops":[{"type":"OSC"}]}})").tables);
            CHECK(needs(R"({"patch":{"ops":[{"type":"SPECTRA","wave":5}]}})").tables);
            CHECK(needs(R"({"patch":{"ops":[{"type":"SPECTRA","wave":7}]}})").tables);
            CHECK(needs(R"({"patch":{"ops":[{"type":"VOICE","engine":3}]}})").tables);
            CHECK(needs(R"({"patch":{"lfo":[{"shape":13,"table":"VOWELS"}]}})").tables);
            CHECK(needs(R"({"patch":{"ops":[{"type":"SAMPLE","sample":"PIANO"}]}})").samples);
            auto user=Json::parse(R"({"patch":{"ops":[{"type":"OSC"}]},"inserts":[{"type":"USER","on":1,"mix":100}]})");
            user.find("inserts")->at(0).set("net",R"({"v":2,"slots":[{"unit":"wavecube","config":{"set":"VOWELS"}}]})");
            CHECK(needs(user.dump()).tables);
            CHECK(!needs(R"({"patch":{"ops":[{"type":"FORMANT","wave":0}]}})").samples);
            CHECK(needs(R"({"patch":{"ops":[{"type":"FORMANT","wave":3,"sample":"PIANO"}]}})").samples);
            Entry entry("analog");
            native::fail="analog/bank.txt";
            CHECK(!entry.bank());
            native::fail.clear();
            CHECK(entry.bank());
            Product analog("analog/");
            {
                native::fail="analog/tables.json";
                auto a=std::make_unique<Core>(analog);
                CHECK(!a->ready);
                native::fail.clear();
                auto b=std::make_unique<Core>(analog);
                CHECK(b->ready && b->studio->bank().tables!=s88::builtinTableRom());
            }
            {
                Product voice("voice/");
                auto a=std::make_unique<Core>(voice), b=std::make_unique<Core>(voice);
                auto cube=[](Core &c){return c.studio->bank().tables->find("SUNG VOWEL CUBE");};
                CHECK(cube(*a) && cube(*b) && cube(*a)->mips && cube(*a)->mips==cube(*b)->mips);
                b->pick(9);
                CHECK(b->program.load()==9 && b->studio->bank().samples.empty());
                native::fail="voice/cards__singer-soprano.bin";
                CHECK(!a->setCurrentProgram(1) && a->getCurrentProgram()==0);
                native::fail.clear();
                CHECK(a->setCurrentProgram(1) && a->program.load()==1);
            }
            {
                Product cubic("cubic/");
                auto a=std::make_unique<Core>(cubic), b=std::make_unique<Core>(cubic);
                a->pick(81);
                b->pick(81);
                const auto &x=a->studio->bank().tables, &y=b->studio->bank().tables;
                CHECK(x!=y);
                for (const auto &set:x->sets) if (!set.card.empty()) {
                    const auto *other=y->find(set.name);
                    CHECK(other);
                    if (!other) continue;
                    set.ensure();
                    other->ensure();
                    CHECK(set.mips && set.mips==other->mips && set.loff==other->loff);
                }
            }
            {
                Product sampler("sampler/");
                native::fail="sampler/samples.wav";
                auto a=std::make_unique<Core>(sampler);
                CHECK(!a->ready);
                native::fail.clear();
                auto b=std::make_unique<Core>(sampler);
                CHECK(b->studio->bank().samples.size()>1);
                a->pick(0);
                CHECK(a->studio->bank().samples.size()>1);
            }
            {
                Product sampler("sampler/");
                auto a=std::make_unique<Core>(sampler), b=std::make_unique<Core>(sampler);
                const auto &pcm=a->studio->bank().samples;
                CHECK(!pcm.empty() && pcm.front().data && pcm.front().data==b->studio->bank().samples.front().data);
                a=std::make_unique<Core>(analog);
                b=std::make_unique<Core>(analog);
                const auto &rom=a->studio->bank().tables;
                CHECK(a->studio->bank().samples.empty());
                CHECK(!rom->sets.empty() && rom->sets.front().mips &&
                      rom->sets.front().mips==b->studio->bank().tables->sets.front().mips);
            }
            const auto savedLogger=malloc_logger;
            malloc_logger=[](uint32_t,uintptr_t,uintptr_t,uintptr_t,uintptr_t,uint32_t) {
                if(measuring && pthread_equal(pthread_self(),audioThread)) ++allocations;
            };
            measuring=true;
            void *volatile probe=malloc(53);
            free(probe);
            measuring=false;
            CHECK(allocations>0);
            allocations=0;
            // One timed event must equal two calls split by the host. No
            // timer, editor poll or producer call between the samples.
            for(bool offline:{false,true}) {
                auto render=[&](int at,bool split) {
                    auto test=std::make_unique<Plugin>(&host,analog);
                    test->core.setOffline(offline);
                    test->core.prepareToPlay(44100,512);
                    std::array<float,1024> samples{};
                    clap_event_midi_t note{{sizeof note,0,0,CLAP_EVENT_MIDI,0},0,{0x90,60,100}};
                    clap_event_param_value_t point{};
                    point.header={sizeof point,uint32_t(split?0:at),0,CLAP_EVENT_PARAM_VALUE,0};
                    point.param_id=test->ids[6];
                    point.value=.25;
                    auto play=[&](int offset,int frames,clap_event_header_t *event) {
                        float *channels[]={samples.data()+offset,samples.data()+512+offset};
                        clap_audio_buffer_t audio{channels,nullptr,2};
                        clap_input_events_t inputs{event,[](auto*s){return s->ctx?1u:0u;},
                            [](auto*s,uint32_t){return static_cast<const clap_event_header_t*>(s->ctx);}};
                        clap_process_t block{};
                        block.audio_outputs_count=1;
                        block.audio_outputs=&audio;
                        block.frames_count=frames;
                        block.in_events=&inputs;
                        CHECK(test->process(block)!=CLAP_PROCESS_ERROR);
                    };
                    play(0,512,&note.header);
                    measuring=true;
                    if(split) play(0,at,nullptr);
                    play(split?at:0,split?512-at:512,&point.header);
                    measuring=false;
                    CHECK(allocations==0);
                    CHECK(test->core.inSong(6)==.25f);
                    CHECK(test->core.studio->engine().current()->song.tracks[0].patch.level==25);
                    return samples;
                };
                auto timed=render(37,false);
                CHECK(timed==render(37,true));
                CHECK(timed!=render(0,false));
            }
            malloc_logger=savedLogger;
        }
        if (!native::file("clockwork/plugin.json").empty()) {
            Product clock("clockwork/");
            auto test = std::make_unique<Plugin>(&host,clock);
            auto &c=test->core;
            CHECK(c.studio->bank().samples.empty());
            for(int size:{64,256}) for(bool offline:{false,true}) {
                c.setOffline(offline);
                c.prepareToPlay(48000,size);
                float left[256]{},right[256]{};
                Core::Block b{size,left,right};
                b.rolls=b.located=true;
                b.bpm=120;
                for(double pos:{0.,60.,44.,60.}) {
                    b.sixteenth=pos;
                    if(pos==44) b.bpm=97;
                    c.play(b,Notes::Stream{test->voices,nullptr,nullptr,false},false);
                    auto status=std::unique_ptr<s88::Status>(new s88::Status(c.studio->engine().status()));
                    if(pos) {
                        double delta=pos-status->tabletop.pos16;
                        CHECK(offline?std::abs(delta)<.1:delta>1);
                    }
                }
            }
            c.setOffline(false);
            c.setCurrentProgram(8);
            c.prepareToPlay(44100,512);
            CHECK(c.studio->song()["tracks"][0]["inserts"][0]["fourth"].isString());
            float l[512]{},r[512]{};
            for(int j=0;j<384;++j) {
                Core::Block b{512,l,r};
                b.rolls=b.located=true;
                b.bpm=96;
                b.sixteenth=32+j*512.*96/(15*44100);
                c.play(b,Notes::Stream{test->voices,nullptr,nullptr,false},false);
            }
            auto report=std::unique_ptr<s88::Status>(new s88::Status(c.studio->engine().status()));
            CHECK(report->hostClock && report->playing);
            CHECK(report->fourth[0].on);
            CHECK(report->fourth[0].turning);
            CHECK(test->count>0);
            bool pluck=false, hammer=false;
            for(int i=0;i<test->count;++i) {
                auto h=test->strikes[i];
                pluck |= h.velocity>25 && h.velocity<127;
                hammer |= h.key==48 && h.velocity<127;
            }
            CHECK(pluck && hammer);
            clap_process_t b{};
            b.frames_count=64;
            clap_output_events_t out{nullptr,[](auto*,auto*){return true;}};
            b.out_events=&out;
            test->strikes[0]={48,60,100};
            test->count=1;
            test->sendStrikes(b);
            test->count=0;
            test->sendStrikes(b);
            CHECK(test->held[60]); // 10 ms at 44.1 kHz
            test->endNotes();
            CHECK(!test->held[60] && test->releases[60]);
            test->sendStrikes(b);
            CHECK(!test->releases[60]);
            auto events=[&](int size) {
                auto player=std::make_unique<Plugin>(&host,clock);
                player->core.pick(8);
                player->core.prepareToPlay(48000,size);
                struct Log {int base=0;std::vector<std::array<int,3>> notes;} log;
                clap_output_events_t output{&log,[](auto *out,const clap_event_header_t *e) {
                    auto &log=*static_cast<Log*>(out->ctx);
                    if(e->type==CLAP_EVENT_MIDI) {
                        auto m=reinterpret_cast<const clap_event_midi_t*>(e);
                        log.notes.push_back({log.base+int(e->time),m->data[1],m->data[2]});
                    }
                    return true;
                }};
                float *channels[]={l,r};
                clap_audio_buffer_t buf{channels,nullptr,2};
                clap_event_transport_t t{};
                t.flags=CLAP_TRANSPORT_IS_PLAYING|CLAP_TRANSPORT_HAS_TEMPO|CLAP_TRANSPORT_HAS_BEATS_TIMELINE;
                t.tempo=120;
                clap_process_t block{};
                block.audio_outputs_count=1;block.audio_outputs=&buf;
                block.transport=&t;block.out_events=&output;block.frames_count=size;
                for(;log.base<192000;log.base+=size) {
                    t.song_pos_beats=clap_beattime(log.base/24000.*CLAP_BEATTIME_FACTOR);
                    CHECK(player->process(block)!=CLAP_PROCESS_ERROR);
                }
                t.flags &= ~CLAP_TRANSPORT_IS_PLAYING;
                CHECK(player->process(block)!=CLAP_PROCESS_ERROR);
                std::array<int,128> ends{};
                for(auto [at,key,velocity]:log.notes) {
                    if(velocity) {CHECK(!ends[key]);ends[key]=at+480;}
                    else {CHECK(ends[key] && at<=ends[key]);ends[key]=0;}
                }
                CHECK(!log.notes.empty());
                for(int end:ends) CHECK(!end);
                return log.notes;
            };
            CHECK(events(64)==events(256));
        }
        {
            Product drums("drums/");
            auto c=std::make_unique<Core>(drums);
            c->prepareToPlay(48000,64);
            CHECK(c->studio->engine().hardAccent==112);
        }
        P p=factory.create_plugin(&factory,&host,"com.stellate.vst.effects-grid");
        if (!p || !p->init(p) || !gui.create(p,CLAP_WINDOW_API_COCOA,false)) return 1;
        auto &s=self(p);
        auto &core=s.core;
        uint32_t w,h;
        gui.get_size(p,&w,&h);
        // CLAP permits the host to restore a saved size before set_parent.
        NSView *parent=[[NSView alloc] initWithFrame:NSMakeRect(0,0,w+220,h+100)];
        clap_window_t win{CLAP_WINDOW_API_COCOA,{(__bridge void*)parent}};
        CHECK(gui.set_size(p,w*3/2,h*3/2));
        CHECK(gui.set_parent(p,&win) && gui.show(p));
        CHECK(NSEqualSizes(parent.subviews.firstObject.frame.size,NSMakeSize(w*3/2,h*3/2)));
        gui.destroy(p);
        CHECK(gui.create(p,CLAP_WINDOW_API_COCOA,false));
        [parent setFrameSize:NSZeroSize];
        CHECK(gui.set_size(p,w*3/2,h*3/2));
        CHECK(gui.set_parent(p,&win) && gui.show(p));
        NSView *v=parent.subviews.firstObject;
        CHECK(NSEqualSizes(v.frame.size,NSMakeSize(w*3/2,h*3/2)));
        CHECK(gui.set_size(p,w,h));
        CHECK(NSEqualSizes(v.frame.size,NSMakeSize(w,h)));
        CHECK(NSEqualRects(parent.bounds,NSZeroRect));
        [parent setFrameSize:NSMakeSize(w+220,h+100)];
        CHECK(gui.set_size(p,w,h));
        CHECK(NSEqualSizes(v.frame.size,NSMakeSize(w,h)));
        CHECK(NSEqualSizes(parent.bounds.size,NSMakeSize(w+220,h+100)));
        [parent setFrameSize:NSMakeSize(w,h)];
        CHECK(NSEqualRects(v.frame,parent.bounds));
        gui.set_size(p,w*3/2,h*3/2);
        CHECK(NSEqualSizes(v.frame.size,NSMakeSize(w*3/2,h*3/2)));
        [parent setFrameSize:NSMakeSize(w*3/2,h*3/2)];
        CHECK(NSEqualRects(v.frame,parent.bounds));
        [parent setFrameSize:NSMakeSize(w,h)];
        CHECK(NSEqualRects(v.frame,parent.bounds));
        gui.set_size(p,w,h);
        CHECK(NSEqualRects(v.frame,parent.bounds));
        core.prepareToPlay(48000,128);
        auto read=[&]() -> auto& {return core.lab->read(core.params);};
        // By name: a bank grows, and its numbers move.
        auto named=[&](const char *name) {
            const auto &all=core.is.presets;
            const auto at=std::find(all.begin(),all.end(),name);
            if(at==all.end()) { std::cerr<<"No preset "<<name<<"\n"; std::exit(1); }
            return int(at-all.begin());
        };
        CHECK(core.tailSamples()==4*48000);
        core.pick(named("Verb · Small room"));
        read();
        core.pick(named("Verb · Dub spring"));
        auto &space=read();
        CHECK(core.lab->active[0]->madeFor(space,*core.lab->slots[core.lab->front].graph->song));
        core.pick(named("Verb · Small room"));
        read();
        for(int i=2;i<=7;++i) core.params[i]->setValue(core.is.stands[size_t(named("Verb · Dub spring"))][i]);
        core.timerCallback();
        auto &changed=read();
        CHECK(core.lab->active[0]->madeFor(changed,*core.lab->slots[core.lab->front].graph->song));
        core.pick(named("Fuzz · Warm the take"));
        read();
        core.params[Grid::address(0,50)]->setValue(.8f);
        auto &fuzz=read();
        CHECK(fuzz.type==s88::INS_FUZZLAB && fuzz.p[157]==80 &&
              core.lab->active[0]->madeFor(fuzz,*core.lab->graph().song));
        {
            core.pick(named("Filter · Open sweep"));
            auto pair=Json::parse(core.songText());
            auto &strip=pair.find("tracks")->at(0);
            auto &slots=*strip.find("inserts");
            auto second=slots[0];
            second.set("slotId",1);
            second.set("cell",1);
            slots.at(0).set("cell",0);
            slots.push(second);
            strip.set("joins",Json::array());
            CHECK(core.change(core.changes,Json(),pair.dump(),""));
            read();
            CHECK(core.tailSamples()==6*48000); // parallel branches overlap
            strip.set("joins",Json::parse(R"([{"from":0,"to":1,"kind":"removed","level":100}])"));
            CHECK(core.change(core.changes,Json(),pair.dump(),""));
            CHECK(core.tailSamples()==12*48000);
            core.params[0]->setValue(0);
            core.params[9]->setValue(0);
            read();
            auto &graph=core.lab->graph();
            CHECK(graph.row().parallel());
            float a[128],b[128],work[256]{};
            for(int i=0;i<8;++i) {
                std::fill_n(a,128,.125f);
                std::fill_n(b,128,.25f);
                graph.process(core.lab->active,work,a,b,nullptr,128,{0,0,120,48000,true});
            }
            // Dry minus itself is silence, even on a non-zero input.
            for(int i=0;i<128;++i) CHECK(a[i]==0 && b[i]==0);
            CHECK(graph.row().memory && graph.row().memory->tail[0]>0);
            core.lab->reset();
            CHECK(graph.row().memory && graph.row().memory->tail[0]==0);
        }
        // Earlier banks can grow. Keep testing the same two loop palettes.
        const auto &presets=core.is.presets;
        const auto decays=std::find(presets.begin(),presets.end(),"Loop · Four decays");
        const auto clean=std::find(presets.begin(),presets.end(),"Loop · Clean");
        if(decays==presets.end() || clean==presets.end()) {
            std::cerr<<"Missing loop palette for the deck checks\n";
            return 1;
        }
        core.pick(int(decays-presets.begin()));
        core.params[2]->setValue(.5f);
        CHECK(read().type==s88::INS_LOOPLAB && read().p[0]==2);
        for(int deck=0;deck<4;++deck) {
            for(int j=2;j<50;++j) {
                int k=Grid::field(j);
                if(k/12==deck && (k%12==6 || k%12==7))
                    core.params[Grid::address(0,j)]->setValue(1);
            }
            core.params[Grid::address(0,Grid::pan+deck)]->setValue(.25f);
            CHECK(read().p[48+deck]==-50);
            CHECK(read().p[deck*12+6]==1 && read().p[deck*12+7]==1);
        }
        auto *deck=core.lab->active[0].get();
        core.pick(int(clean-presets.begin()));
        CHECK(read().type==s88::INS_LOOPLAB);
        CHECK(read().p[0]==2);
        CHECK(core.lab->active[0].get()==deck);
        auto song=Json::parse(core.songText());
        auto &xs=*song.find("tracks")->at(0).find("inserts");
        xs.at(0).set("slotId",1);
        xs.at(0).set("mix",21);
        auto other=xs[0]; other.set("slotId",0); other.set("mix",72); xs.push(other);
        CHECK(core.change(core.changes,Json(),song.dump(),""));
        CHECK(std::abs(core.params[0]->get()-.72f)<1e-5);
        CHECK(read().mix==21 && core.lab->active[0].get()==deck);
        auto saved=core.save();
        CHECK(core.restore(saved));
        CHECK(read().mix==21 && core.lab->active[0].get()==deck);
        CHECK(core.params[11]->is().name=="Deck A Record");
        CHECK(core.params[12]->getText(1,32).find("64")!=std::string::npos);
        core.pick(0);
        s.reporting=true;
        s.editor.answer(Json::parse(R"(["listen",2])"));
        core.grip(0,true);
        std::string error;
        CHECK(core.taps()->watch({0,0,0},s88::TAP_LEVEL,&error)>=0);
        CHECK(gui.hide(p));
        CHECK(!core.lab->listen && !core.held[0]);
        core.taps()->beginBlock(0,0);
        CHECK(!core.taps()->placeWatched({0,0,0}));
        core.taps()->endBlock();
        CHECK(gui.show(p));
        gui.destroy(p);
        p->destroy(p);
        return errors;
    }
}
