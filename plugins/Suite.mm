// SPDX-License-Identifier: MIT
// Present one device, one settings panel and one session to the existing
// standalone wrapper. The embedded factory supplies the actual processors.
#import <Cocoa/Cocoa.h>
#include "Suite.h"

@interface StellateWindows : NSObject <NSWindowDelegate>
@property(nonatomic,assign) Suite *suite;
@property(nonatomic,strong) NSView *chooser;
@property(nonatomic,strong) NSMutableArray<NSWindow *> *windows;
- (void)attach:(NSView *)parent;
- (void)rebuild;
- (void)detach;
@end

@implementation StellateWindows
- (void)attach:(NSView *)parent {
    auto f=self.suite->factory;
    auto count=f->get_plugin_count(f);
    NSScrollView *scroll=[[NSScrollView alloc] initWithFrame:parent.bounds];
    scroll.hasVerticalScroller=YES;
    scroll.autoresizingMask=NSViewWidthSizable|NSViewHeightSizable;
    CGFloat height=40*count+16;
    NSView *list=[[NSView alloc] initWithFrame:NSMakeRect(0,0,280,height)];
    for (uint32_t i=0;i<count;++i) {
        auto desc=f->get_plugin_descriptor(f,i);
        NSButton *button=[NSButton buttonWithTitle:@(desc->name) target:self action:@selector(open:)];
        button.tag=i;
        button.frame=NSMakeRect(10,height-46-i*40,260,36);
        [list addSubview:button];
    }
    scroll.documentView=list;
    [list scrollPoint:NSMakePoint(0,MAX(0,height-scroll.contentSize.height))];
    [parent addSubview:scroll];
    self.chooser=scroll;
    self.windows=[NSMutableArray array];
    [self rebuild];
}
- (void)open:(NSButton *)sender {
    auto &s=*self.suite;
    auto desc=s.factory->get_plugin_descriptor(s.factory,sender.tag);
    auto v=s.make(desc->id);
    if (!v || !v->start(s.rate,s.frames) || ![self present:v.get()]) { NSBeep(); return; }
    auto voices=s.current();
    voices.push_back(v);
    s.replace(std::move(voices));
}
- (BOOL)present:(Suite::Voice *)v {
    auto p=v->p;
    auto ui=v->gui;
    if (!ui->create(p,CLAP_WINDOW_API_COCOA,false)) return NO;
    uint32_t w,h;
    ui->get_size(p,&w,&h);
    NSWindow *win=[[NSWindow alloc] initWithContentRect:NSMakeRect(0,0,w,h)
        styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable
        backing:NSBackingStoreBuffered defer:NO];
    win.releasedWhenClosed=NO;
    win.title=@(p->desc->name);
    uint32_t minWidth=0,minHeight=0,maxWidth=UINT32_MAX,maxHeight=UINT32_MAX;
    ui->adjust_size(p,&minWidth,&minHeight);
    ui->adjust_size(p,&maxWidth,&maxHeight);
    win.contentMinSize=NSMakeSize(minWidth,minHeight);
    win.contentMaxSize=NSMakeSize(maxWidth,maxHeight);
    win.contentAspectRatio=NSMakeSize(w,h);
    if (NSScreen *screen=NSScreen.mainScreen) {
        NSSize visible=screen.visibleFrame.size;
        w*=Suite::windowScale(visible.width,visible.height,w,h);
    }
    ui->adjust_size(p,&w,&h);
    [win setContentSize:NSMakeSize(w,h)];
    [win center];
    if (self.windows.count) [win cascadeTopLeftFromPoint:NSMakePoint(NSMinX(self.windows.lastObject.frame),NSMaxY(self.windows.lastObject.frame))];
    clap_window_t parent{CLAP_WINDOW_API_COCOA,{(__bridge void*)win.contentView}};
    if (!ui->set_parent(p,&parent) || !ui->set_size(p,w,h) || !ui->show(p)) {
        ui->destroy(p);
        [win close];
        return NO;
    }
    [self.windows addObject:win];
    [win makeKeyAndOrderFront:nil];
    win.delegate=self;
    return YES;
}
- (void)windowDidResize:(NSNotification *)event {
    NSUInteger i=[self.windows indexOfObject:event.object];
    if (i==NSNotFound || i>=self.suite->current().size()) return;
    auto &v=self.suite->current()[i];
    NSSize size=self.windows[i].contentView.bounds.size;
    v->gui->set_size(v->p,size.width,size.height);
}
- (void)windowWillClose:(NSNotification *)event {
    NSUInteger i=[self.windows indexOfObject:event.object];
    if (i==NSNotFound) return;
    auto &s=*self.suite;
    auto voices=s.current();
    auto v=voices[i];
    voices.erase(voices.begin()+i);
    [self.windows removeObjectAtIndex:i];
    s.replace(std::move(voices));
    v->gui->destroy(v->p);
    if (!self.windows.count) [self.chooser.window makeKeyAndOrderFront:nil];
}
- (void)closeEditors {
    for (NSUInteger i=0;i<self.windows.count;++i) {
        NSWindow *window=self.windows[i];
        window.delegate=nil;
        auto &v=self.suite->current()[i];
        v->gui->destroy(v->p);
        [window close];
    }
    [self.windows removeAllObjects];
}
- (void)rebuild {
    Suite::List opened;
    for (const auto &v:self.suite->current())
        if ([self present:v.get()]) opened.push_back(v);
    if (opened.size()!=self.suite->current().size()) self.suite->replace(std::move(opened));
}
- (void)detach {
    [self closeEditors];
    [self.chooser removeFromSuperview];
    self.chooser=nil;
}
@end

namespace {
using P=Suite::Plugin;
struct App : Suite {
    clap_plugin_t api{};
    StellateWindows *panels=nil;
    using Suite::Suite;
};
App &app(P p) { return *static_cast<App*>(p->plugin_data); }
const clap_plugin_audio_ports_t audio{
    [](P,bool){return 1u;},
    [](P,uint32_t i,bool in,clap_audio_port_info_t *q){
        if (i) return false;
        *q={};
        q->flags=CLAP_AUDIO_PORT_IS_MAIN;
        q->channel_count=2;
        q->port_type=CLAP_PORT_STEREO;
        q->in_place_pair=CLAP_INVALID_ID;
        strcpy(q->name,in?"Input":"Output");
        return true;
    }};
const clap_plugin_note_ports_t midi{
    [](P,bool in){return in?1u:0u;},
    [](P,uint32_t i,bool in,clap_note_port_info_t *q){
        if (i || !in) return false;
        *q={};
        q->supported_dialects=q->preferred_dialect=CLAP_NOTE_DIALECT_MIDI;
        strcpy(q->name,"Notes");
        return true;
    }};
const clap_plugin_state_t state{
    [](P p,const clap_ostream_t *out){return app(p).save(out);},
    [](P p,const clap_istream_t *in){
        auto &s=app(p);
        Suite::List next;
        if (!s.read(in,next)) return false;
        [s.panels closeEditors];
        s.replace(std::move(next));
        [s.panels rebuild];
        return true;
    }};
const clap_plugin_gui_t gui{
    [](P,const char *api,bool floating){return !floating && !strcmp(api,CLAP_WINDOW_API_COCOA);},
    [](P,const char **api,bool *floating){*api=CLAP_WINDOW_API_COCOA; *floating=false; return true;},
    [](P p,const char *,bool){
        app(p).panels=[StellateWindows new];
        app(p).panels.suite=&app(p);
        return true;
    },
    [](P p){ [app(p).panels detach]; app(p).panels=nil; },
    [](P,double){return false;},
    [](P,uint32_t *w,uint32_t *h){*w=300; *h=536; return true;},
    [](P){return false;},nullptr,nullptr,nullptr,
    [](P p,const clap_window_t *w){[app(p).panels attach:(__bridge NSView*)w->cocoa]; return true;},
    nullptr,nullptr,[](P){return true;},[](P){return true;}};
const void *extension(P,const char *id) {
    if (!strcmp(id,CLAP_EXT_AUDIO_PORTS)) return &audio;
    if (!strcmp(id,CLAP_EXT_NOTE_PORTS)) return &midi;
    if (!strcmp(id,CLAP_EXT_STATE)) return &state;
    if (!strcmp(id,CLAP_EXT_GUI)) return &gui;
    return nullptr;
}
const char *features[]={CLAP_PLUGIN_FEATURE_STEREO,nullptr};
const clap_plugin_descriptor_t desc{CLAP_VERSION,"com.stellate.vst.suite","Stellate","Stellate","","","","1","",features};
const clap_plugin_factory_t factory{
    [](auto*){return 1u;},[](auto*,uint32_t i){return i?nullptr:&desc;},
    [](auto*,const clap_host_t *host,const char *id)->P {
        if (strcmp(id,desc.id)) return nullptr;
        auto s=new App((const clap_plugin_factory_t*)clap_entry.get_factory(CLAP_PLUGIN_FACTORY_ID),host);
        s->api={&desc,s,[](P){return true;},[](P p){delete &app(p);},
            [](P p,double hz,uint32_t,uint32_t max){return app(p).start(hz,max);},
            [](P p){app(p).stop();},[](P){return true;},[](P){},[](P p){
                for (auto &v:app(p).current()) v->p->reset(v->p);
            },
            [](P p,const clap_process_t *b){return app(p).mix(*b);},extension,[](P){}};
        return &s->api;
    }};
}
extern const clap_plugin_entry_t stellateApp{CLAP_VERSION,clap_entry.init,clap_entry.deinit,
    [](const char *id)->const void*{return !strcmp(id,CLAP_PLUGIN_FACTORY_ID)?&factory:nullptr;}};
