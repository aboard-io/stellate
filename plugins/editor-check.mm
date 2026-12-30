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
