// Offline, isolated sustained-note measurements. Link with Reed.cpp and Brass.cpp.
#include "Kinds.h"
#include "Model.h"
#include <cmath>
#include <cstdio>

#define HOST_MATH(fn) extern "C" double s88m_##fn(double x) { return std::fn(x); } \
    extern "C" float s88m_##fn##f(float x) { return std::fn(x); }
HOST_MATH(sin)
HOST_MATH(cos)
HOST_MATH(tan)
HOST_MATH(exp)
HOST_MATH(log)
HOST_MATH(log2)
extern "C" float s88m_powf(float x,float y) { return std::pow(x,y); }
extern "C" double s88m_pow(double x,double y) { return std::pow(x,y); }
extern "C" double s88m_atan2(double x,double y) { return std::atan2(x,y); }

int main() {
    using namespace s88::kind;
    const Model* models[] = {&OBOE,&ENGLISH_HORN,&BASSOON,&CONTRABASSOON,
                             &BRASS_TRUMPET,&BRASS_TROMBONE,&BRASS_HORN,&BRASS_TUBA};
    int id,note,vel,breath,stiffness,tract;
    while (std::scanf("%d%d%d%d%d%d",&id,&note,&vel,&breath,&stiffness,&tract)==6) {
        if (id<0 || id>=8) return 2;
        const Model& model = *models[id];
        float buffer[memLen]{};
        State state{};
        Mem mem{buffer,state.st};
        const int wave[] = {4,5,6,7,0,2,3,4};
        const int tongue[] = {55,55,55,55,70,62,55,54};
        const int attack[] = {24,24,24,24,30,35,45,50};
        s88::Op op{};
        op.wave = wave[id];
        op.cons = tongue[id];
        op.breath = id<4 ? 6 : 0;
        op.snap = id==6 ? 30 : 0;
        op.damp = stiffness;
        op.env.a = attack[id];
        op.env.d = id<4 ? 300 : 400;
        op.env.s = 100;
        Ctl c;
        c.op = &op;
        c.wave = op.wave;
        c.note = note;
        c.hz = 440 * std::exp2((note-69)/12.);
        c.vel = vel/127.f;
        c.pos = breath/127.f;
        c.posY = (id<4 ? 43 : 64)/127.f;
        c.posZ = tract/127.f;
        model.start(mem,c);
        float out[16384];
        for (int i=-14336;i<16384;++i) {
            if (i%128==0) { c.n=128; c.now=i+14336; model.block(mem,c); }
            float v=model.tick(mem,0);
            if (i>=0) out[i]=v;
        }
        std::fwrite(out,sizeof out,1,stdout);
    }
}
