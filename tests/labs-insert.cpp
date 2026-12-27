// Link with the engine objects (except WasmApi). No device or song library needed.
#include "Insert.h"
#include <cstdio>
#include <cmath>
using namespace s88;
static int errors;
constexpr int N=10000;
using Audio=std::array<float,N>;
static Audio render(int block,bool restart=false,int end=5370,double phase=0) {
    auto ip=std::make_unique<InsertProc>();
    ip->prepare(48000,true,true,true);
    InsertSlot s; s.type=INS_FUZZLAB; s.on=true; s.mix=.02;
    for(int i=0;i<160;i++)s.p[i]=insertUnset(s.type,i);
    s.p[4]=50; s.p[5]=float(100*log(6.)/log(100.));
    ip->provisionPack(s.type); ip->provisionConv(s);ip->atOnce();
    Clock clk;clk.sr=48000;clk.bpm=120;clk.running=true;clk.inc16=8./48000;
    Audio a{},b{};
    auto play=[&](int from,int until,float mix){
        s.mix=mix;
        for(int i=from;i<until;i+=block){
            int n=std::min(block,until-i);
            for(int j=i;j<i+n;j++)a[j]=b[j]=.4f*cos(2*M_PI*180*j/48000.+phase);
            clk.pos16=i*clk.inc16;
            ip->process(s,a.data()+i,b.data()+i,n,clk,123);
        }
    };
    if(restart){ play(0,900,90); ip->restart(); ip->atOnce(); }
    play(0,5000,.02);play(5000,end,0);play(end,N,80);
    return a;
}
static void bypass() {
    auto ip=std::make_unique<InsertProc>();
    auto song=std::make_unique<Song>();
    InsertSlot s; s.type=INS_FUZZLAB; s.on=true; s.mix=100;
    for(int k=0;k<160;k++) s.p[k]=insertUnset(s.type,k);
    s.p[157]=85;s.p[158]=56;
    ip->prepare(48000,true,true,true); ip->provisionPack(s.type);
    ip->provisionConv(s); ip->provisionMicro(s,*song); ip->atOnce();
    int delay=insertLatency(s,*song,48000);errors+=delay!=4;
    Clock c;c.sr=48000;c.running=true;c.bpm=120;c.inc16=8./48000;
    float tmp[256],l[128],r[128];double peak=0;
    for(int j=0;j<80;j++) {
        s.on=j<10 || j>=16;
        for(int i=0;i<128;i++)l[i]=r[i]=j<10?.6f*cos(.13*(j*128+i)):0;
        if(j==8)l[3]=NAN;
        if(!ip->inPath(s,true)) {++errors;break;}
        ip->routed(tmp,delay,s,l,r,128,c,123);
        for(float x:l) {
            if(!std::isfinite(x)) ++errors;
            if(j>=16) peak=std::max(peak,std::abs(double(x)));
        }
    }
    printf("6 bypass tail %.9g, reported delay %d\n",peak,delay);
    errors+=peak>1e-6;
}
int main(){
    bypass();
    auto x=render(63,false,8000), y=render(1,false,8000,M_PI/2);
    double low=1,high=0;
    for(int i=5000;i<7800;i++){
        double level=std::hypot(x[i],y[i])/.4;
        low=std::min(low,level);high=std::max(high,level);
    }
    printf("2 crossover handoff %.4g to %.4g\n",low,high);
    errors+=low<.7 || high>1.3;
    auto z=render(1,false,8000);
    for(int block:{16,63,128,256})errors+=z!=render(block,false,8000);
    auto a=render(1);
    for(int n:{16,63,128,256}){
        auto b=render(n);double d=0;
        for(int i=0;i<N;i++) d=std::max(d,std::abs(double(a[i]-b[i])));
        printf("11 block %d delta %.9g\n",n,d);errors+=d>1e-6;
    }
    auto b=render(1,true);double d=0,jump=0;
    for(int i=1;i<N;i++){
        d=std::max(d,std::abs(double(a[i]-b[i])));
        if(i>5000 && i<5370) jump=std::max(jump,std::abs(double(a[i]-a[i-1])));
    }
    printf("6 restart delta %.9g, 2 step %.9g\n",d,jump);
    return errors || d>1e-6 || jump>.02;
}
