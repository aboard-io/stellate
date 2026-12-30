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
std::string dir;
bool isMain() { return true; }
void onMain(void *p,void(*f)(void*)) { f(p); }
void *timer(void *,bool(*)(void*)) { return nullptr; }
void stop(void*) {}
std::string encode(const void*,size_t) { return {}; }
std::string file(const char *name) {
    if (!strcmp(name,"products")) return "effects-grid";
    std::ifstream f(dir+name);
    return std::string(std::istreambuf_iterator<char>(f),{});
}
void *page(const std::string &,void *,std::string (*)(void *,const std::string &)) {
    NSView *v=[TestView new];
    return (__bridge_retained void *)v;
}
void close(void *p) { [(__bridge_transfer NSView *)p removeFromSuperview]; }
void show(void *p,bool on) { [(__bridge NSView *)p setHidden:!on]; }
}
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": " #x "\n"; ++errors; } } while (0)
int main(int argc,char **argv) {
    @autoreleasepool {
        int errors=0;
        native::dir=std::string(argv[1])+"/";
        clap_host_t host{CLAP_VERSION,nullptr,"Test","","","1",[](auto*,auto*)->const void*{return nullptr;}};
        // Check real engine destinations, including side effects (filter
        // enable, extra oscillators) of a single main control.
        auto dummy=std::make_unique<s88::Song>();
        dummy->nTracks=1;
        dummy->tracks[0].kit.resize(1);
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
            Product analog("analog/");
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
