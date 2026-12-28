// Link with the engine objects (except WasmApi). No device or song library needed.
#include "Insert.h"
#include "Dests.h"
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
    ip->provisionPack(s.type); ip->provisionSteps(s);ip->atOnce();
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
    ip->provisionSteps(s); ip->provisionMicro(s,*song); ip->atOnce();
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
// LR4 is inverted at its corner. Use a quadrature pair so even a
// single missing sample in the middle of a transition is visible.
static void motionBridge() {
    constexpr double rate=48000;
    auto ip=std::make_unique<InsertProc>();
    InsertSlot s;
    s.type=INS_MODLAB; s.on=true; s.mix=100;
    for(int k=0;k<insertKnobs(s.type);++k) s.p[k]=insertUnset(s.type,k);
    s.p[9]=83; s.p[10]=50; s.p[11]=50; s.p[16]=0;
    s.p[15]=100*std::log(10.)/std::log(5000./30);
    ip->prepare(rate,true,true,true);
    ip->provisionPack(s.type); ip->provisionSteps(s); ip->atOnce();
    Clock c;
    c.sr=rate; c.running=true; c.bpm=120;
    float l[64],r[64],scratch[128];
    for(int edit=0;edit<6;++edit) {
        if(edit==1) s.on=false;
        if(edit==2) s.on=true;
        if(edit==3) s.mix=0;
        if(edit==4) s.mix=100;
        if(edit==5) { s.p[19]=42; s.p[28]=0; }
        double floor=1;
        for(int j=0;j<180;++j) {
            for(int i=0;i<64;++i) {
                double phase=2*M_PI*300*(64*j+i)/rate;
                l[i]=.1*std::cos(phase);
                r[i]=.1*std::sin(phase);
            }
            if(ip->inPath(s,true)) ip->routed(scratch,0,s,l,r,64,c,123);
            for(int i=0;i<64;++i) floor=std::min(floor,10.*std::hypot(l[i],r[i]));
        }
        printf("Modlab 300 Hz fade %d minimum %.4g\n",edit,floor);
        if(edit && floor<.6) ++errors;
    }
}
static void routes() {
    int flags=0;
    for(int type:{INS_FUZZLAB,INS_FREQLAB,INS_DELAYLAB,INS_VERBLAB}) for(int k=0;k<4;k++) for(int q:{int(DI_MIX),int(DI_KEYHP),0,157}) {
        auto t=std::make_unique<Track>();
        t->inserts.size(k+1);
        auto& s=t->inserts[k]; s.type=type;
        if(q==157) {
            t->patterns.resize(1);
            auto& lane=t->patterns[0].lanes.emplace_back();
            lane.dst=LD_DEST; lane.dest=insertDest(k,q);
        } else t->patch.mod[0]={2,insertDest(k,q),50};
        resolveDests(*t);
        flags+=t->labMoves && s.labReturn==(q==157);
    }
    printf("1 lab destinations %d/64\n",flags); errors+=flags!=64;
}

static void transitions(int type,int block,int sr,float mix) {
    auto ip=std::make_unique<InsertProc>();
    auto song=std::make_unique<Song>();
    InsertSlot s; s.type=type;s.on=true;s.mix=mix;
    for(int k=0;k<insertKnobs(type);k++) s.p[k]=insertUnset(type,k);
    if(type==INS_DELAYLAB) {s.p[11]=.5;s.p[12]=50;} else s.p[9]=0;
    if(type==INS_FUZZLAB) s.p[58]=0;
    ip->prepare(sr,true,true,true);ip->provisionPack(type);
    ip->provisionSteps(s);ip->provisionMicro(s,*song);ip->atOnce();
    Clock c;c.sr=sr;c.bpm=120;c.running=true;
    float last=0,step=0,l[256],r[256],scratch[512];
    int frame=0,zeros=0;
    PdcLine reference(2,64);
    float dl[256],dr[256],delta=0;
    auto play=[&](int frames,bool off=false,bool silence=false){
        for(int start=0;start<frames;start+=block) {
            int n=std::min(block,frames-start);
            for(int i=0;i<n;i++) l[i]=r[i]=silence?0:.14f+.05f*std::sin(.06*(frame+i));
            std::copy_n(l,n,dl); std::copy_n(r,n,dr);
            reference.run(dl,dr,n,off?0:insertLatency(s,*song,sr));
            if(off) { if(ip->fading())ip->process(InsertSlot{},l,r,n,c,1); }
            else if(ip->inPath(s,true)) ip->routed(scratch,insertLatency(s,*song,sr),s,l,r,n,c,1);
            for(int i=0;i<n;i++,frame++) {
                if(frame>100 && !silence) {
                    step=std::max(step,std::abs(l[i]-last));
                    zeros+=l[i]==0;
                    delta=std::max(delta,std::abs(l[i]-dl[i]));
                }
                last=l[i];
            }
        }
    };
    play(1000);
    // On the echo let the delayed initial DC step arrive before measuring edits.
    if(type==INS_DELAYLAB) {play(sr/10);step=0;zeros=0;}
    for(int count:{1,2,3,4,0,1}) {
        if(type==INS_LIMITLAB) s.p[150]=count%2*100;
        else if(type==INS_DELAYLAB) {s.p[5]=count*17;s.p[4]=count%2*100;s.p[0]=count*15;}
        else if(type==INS_MODLAB) {
            s.p[9]=count==4?8:count?42:0;
            s.p[16]=0;
            s.p[19]=count>1?50:0;
            s.p[111]=count%2?0:100.f/40319;
            if(count==3) ++s.labRecall;
        }
        else if(type==INS_VERBLAB) {s.p[4]=count%3*9;s.p[0]=count*15;}
        else if(type==INS_FREQLAB) s.p[9]=count%2?8:23;
        else for(int j=0;j<4;j++) s.p[9+j*7]=j<count?4:0;
        play(sr/50);
    }
    printf("3 type %d block %d mix %g step %.6g zeros %d\n",type,block,mix,step,zeros);
    errors+=step>.012 || zeros;
    if(type==INS_LIMITLAB || !mix) {
        printf("3 PDC error %g\n",delta);errors+=delta>1e-6;
    }
    if(type==INS_LIMITLAB) {
        // Reverse a switch before either the dip or the PDC glide has finished.
        delta=step=0; zeros=0;
        s.p[150]=0; play(48); s.p[150]=100; play(900);
        printf("3 rapid reversal PDC error %g step %g zeros %d\n",delta,step,zeros);
        errors+=delta>1e-6 || step>.012 || zeros;
    }
    step=0;zeros=0;
    play(sr/8,true);
    printf("4 removal step %.6g zeros %d\n",step,zeros);
    errors+=step>.012 || zeros || ip->fading();
    // Budget available again: the input was audible all along.
    step=0;zeros=0;
    play(1000);
    printf("4 readmitted step %g zeros %d\n",step,zeros);
    errors+=step>.012 || zeros;
    if(mix) {
        s.gain=-12;
        play(2000);
        s.on=false;play(sr/400);
        step=0;zeros=0;
        play(800,true);
        printf("4 mid-bypass removal %g zeros %d\n",step,zeros);
        errors+=step>.012 || zeros;
        s.on=true;s.gain=0;
    }
    play(sr/8,true);
    ip->atOnce();play(1,false,true);
    printf("6 reuse %.6g\n",last);errors+=last!=0;
    play(1000);
    step=0;zeros=0;
    ip->restart(true);
    play(1000);
    printf("6 active seek step %g zeros %d\n",step,zeros);
    errors+=step>.012 || zeros;
    s.on=false;play(1000);
    float prior[16],after[16];
    ip->bandMeters(prior);
    s.p[0]=12;
    step=0;zeros=0;
    ip->restart(true);
    play(128);
    ip->bandMeters(after);
    printf("6 bypass meter delta %g seek step %.6g zeros %d\n",after[0]-prior[0],step,zeros);
    errors+=after[0]!=prior[0] || step>.012 || zeros;
    step=0;zeros=0;
    play(800,true);
    printf("4 bypass removal %.6g\n",step);
    errors+=step>.012 || zeros || ip->fading();
}
int main(){
    routes();
    for(int type:{INS_LIMITLAB,INS_FUZZLAB}) {
        transitions(type,63,48000,100);
        transitions(type,1,96000,0);
    }
    for(int type:{INS_FREQLAB,INS_DELAYLAB,INS_VERBLAB,INS_MODLAB}) for(int sr:{48000,96000})
        for(int block:{1,16,63,128,256}) for(float mix:{0.f,37.f})
            transitions(type,block,sr,mix);
    for(int block:{1,16,63,128,256}) transitions(INS_MODLAB,block,44100,37);
    bypass();
    motionBridge();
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
