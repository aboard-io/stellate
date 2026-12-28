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
int main() {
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
