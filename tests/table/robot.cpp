// Native companion to robot.test.mjs. Trap C++ allocations after provisioning.
#include "../../src/stellate88/table/Robot.h"
#include <cassert>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>

static bool rendering=false;
void* operator new(size_t n) {
    if (rendering) std::abort();
    if (auto p=std::malloc(n?n:1)) return p;
    throw std::bad_alloc();
}
void* operator new[](size_t n) { return ::operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p,size_t) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete[](void* p,size_t) noexcept { std::free(p); }

using namespace s88::tabletop;
static void technique() {
    Fingering f;
    auto plan=[&](std::initializer_list<Fingering::Note> notes,int lost=0) {
        std::copy(notes.begin(),notes.end(),f.notes); f.count=int(notes.size());
        f.plan(11,lost,.5f);
    };
    plan({{0,1,48},{0,1,60}},2048);
    assert(f.notes[0].finger==0 && f.notes[1].finger==4);
    plan({{0,1,40},{0,1,72},{1,2,43},{1,2,74}});
    assert(f.notes[0].next==2 && f.notes[1].next==3);
    assert(f.notes[0].level<f.notes[1].level && f.notes[0].lag>f.notes[1].lag);
    assert(f.notes[1].gate>0 && f.notes[3].gate<0);
    assert(Fingering::turn(1,2,0)<Fingering::turn(1,0,4));
    plan({{0,4,60},{1,2,64},{2,3,67}},1024);
    for (int i=1;i<3;++i) {
        assert(f.notes[i].finger>f.notes[0].finger);
        assert(std::fabs(f.notes[i].centre-Fingering::place(60))<=11);
    }
    plan({{0,1,36},{0,1,67},{0,1,98}},1024);
    assert(f.notes[2].finger>=5);
    plan({{0,1,60},{1,2,60},{2,3,60}});
    assert(f.notes[0].finger!=f.notes[1].finger && f.notes[1].finger!=f.notes[2].finger);
}

static void shared() {
    struct TestPiano : Thing {
        int hits=0;
        void key(World&,int,float) override { ++hits; }
    } piano;
    static World w;
    static const Kind grand {"piano"};
    w.things=3; w.thing[1]=&piano; w.put[1].kind=&grand;
    w.turn(0); w.press(1,60,.5f,0); w.hold(1,PEDALS,.5f,0,1); w.hold(1,SWEEP,1);
    w.turn(2); w.press(1,60,.8f,0); w.hold(1,PEDALS,0,1,0); w.hold(1,SWEEP,2);
    w.limbsPress(0,STEP);
    assert(piano.hits==1 && w.limbs[1].any());
    w.turn(1);
    Hold h;
    assert(w.held(PEDALS,h) && h.to==.5f && h.how==1 && h.press==1);
    assert(w.held(SWEEP,h) && h.to==3);
    w.turn(0); w.lift(1,60,0); w.limbsPress(0,STEP); assert(w.limbs[1].any());
    w.turn(2); w.lift(1,60,0); w.limbsPress(0,STEP); assert(!w.limbs[1].any());
    w.whose=1; w.keys[1]=1u<<28;
    w.press(1,60,.8f,0); w.limbsPress(0,STEP);
    assert(piano.hits==1);
}

static void bach() {
    static World w;
    static Robot r;
    static const Kind grand {"piano"};
    w.things=2; w.thing[0]=&r; w.put[1].kind=&grand; w.put[1].x=184;
    w.running=true; w.chosen=w.whose=0; w.inc16=104./15/w.sr;
    int j=0;
    for (auto d:dials::robot::LIST) w.put[0].dial[j++]=meant(d,d.rest);
    s88::Pattern p;
    p.len=208;
    float at,len; int key,v;
    while (std::scanf("%f%d%f%d",&at,&key,&len,&v)==4) {
        p.notes.push_back({int(at),key,len,v});
        p.notes.back().o=100*(at-int(at));
    }
    assert(p.notes.size()==596);
    w.lyrics[0]={&p,0,416};
    r.provision(w.sr);
    Sound in{},out{};
    float prev[12],t[12],speed=0,angle=0;
    double off[128]={};
    size_t ix=0;
    rendering=true;
    const auto start=std::chrono::steady_clock::now();
    r.begin(w); r.tell(prev);
    for (int i=0;i<180000;++i) {
        w.now=i; w.pos16=i*STEP*w.inc16;
        w.turn(0); r.step(w);
        for (int k=21;k<=108;++k) if (off[k] && off[k]<=w.pos16) {
            w.keys[k>>5]&=~(1u<<(k&31)); off[k]=0;
        }
        while (ix<p.notes.size()) {
            auto& n=p.notes[ix];
            double when=2*(n.s+.01*n.o);
            if (when>=w.pos16+STEP*w.inc16) break;
            w.keys[n.n>>5]|=1u<<(n.n&31); off[n.n]=when+2*n.l;
            r.key(w,n.n,n.v/127.f); ++ix;
        }
        w.limbsPress(0,STEP); w.turn(0); r.play(w,in,out,STEP);
        r.tell(t);
        // Crown turn and tip relative to its resting inclination in look.js.
        angle=std::max(angle,57.29578f*std::hypot(.78f*t[4],.26f*t[2]));
        speed=std::max(speed,57.29578f*std::hypot(.78f*(t[4]-prev[4]),.26f*(t[2]-prev[2]))/w.dt);
        std::copy_n(t,12,prev);
    }
    const double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count();
    rendering=false;
    std::printf("Bach %zu notes, peak %.2f deg/s, excursion %.2f deg, %.2f ms / 60 s, body %zu bytes\n",
        ix,speed,angle,ms,r.bodySize());
    assert(ix==p.notes.size() && speed<=40 && angle<=15);
}

int main() {
    bach();
    technique(); shared();
    static World w;
    static Robot player;
    static const Kind grand {"piano"};
    w.things=2; w.thing[0]=&player;
    w.put[1].kind=&grand; w.put[1].x=184;
    w.running=true; w.chosen=0; w.inc16=8./w.sr;
    int j=0;
    for (auto d:dials::robot::LIST) w.put[0].dial[j++]=meant(d,d.rest);
    s88::Pattern music;
    music.len=256;
    for (int i=0;i<256;++i) for (int key:{43,55,65,72}) music.notes.push_back({i,key+i%6,.9f});
    w.lyrics[0]={&music,0,256};
    player.provision(w.sr);
    Sound in{},out{};
    rendering=true;
    player.begin(w);
    player.key(w,60,NAN);
    Blow bad; bad.grams=2300; bad.speed=300; bad.met.at={18,NAN,100};
    player.struck(w,bad);
    assert(player.quiet());
    bad.met.at={0,0,42};
    player.struck(w,bad);
    float told[12]; player.tell(told); assert(told[6]==0);
    player.reset(); player.begin(w);
    const auto start=std::chrono::steady_clock::now();
    player.step(w);
    const double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count();
    int hits=0;
    for (int i=0;i<24000;++i) {
        w.now=i; w.pos16=i/375.;
        if (i%375==0) for (int k=0;k<4;++k) player.key(w,music.notes[i/375*4+k].n,.72f);
        if (i==9100) {
            Blow blow; blow.grams=2300; blow.speed=280; blow.met.at={18,-20,100};
            player.struck(w,blow);
        }
        player.step(w);
        for (int k=0;k<w.nPresses;++k) if (w.presses[k].how) ++hits;
        w.limbsPress(STEP,0); w.turn(0);
        player.play(w,in,out,STEP);
        player.tell(told);
        for (float x:told) assert(std::isfinite(x));
        for (float x:out.l[0]) assert(std::isfinite(x));
    }
    rendering=false;
    std::printf("1024 notes in %.3f ms, %d strikes, no C++ allocations\n",ms,hits);
    assert(ms<20 && hits>200);
}

// The isolated rig uses the host maths library. The audio tests use the
// private engine with its own maths and the real action.
float s88m_sinf(float x) { return std::sin(x); }
float s88m_cosf(float x) { return std::cos(x); }
float s88m_expf(float x) { return std::exp(x); }
double s88::unit::tanPi(double x) { return std::tan(3.141592653589793*x); }
