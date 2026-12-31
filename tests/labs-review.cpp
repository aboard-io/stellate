// Standalone white-box regression probes. Compile instead of Labs.cpp.
#include "Labs.cpp"
#include "KFilter.h"
#include <cstdio>
#include <chrono>
using namespace s88;
using namespace s88::lab;
static int errors;
void check(const char* name,double value,bool pass) {
    printf("%s %.9g %s\n",name,value,pass?"":"FAIL");
    errors+=!pass;
}
using Params=std::array<float,insertCapacity>;
Params base() {
    Params p{};
    std::copy_n(Fuzzlab::defaults,160,p.begin());
    return p;
}
static void alias(bool half) {
    constexpr int N=16384,T=1707;
    constexpr double limit[]={0,-80,-77,-75,-81,-65,-50,-60,-45,-67,-78,0,-53,-45};
    auto p=base();
    p[0]=float(32/.48); p[2]=p[3]=50; p[57]=p[58]=0;
    auto host=std::make_unique<Host<Fuzzlab>>();
    host->prepare(48000);
    if(half) for(auto& stage:host->stages) {
        stage.over.prepare(96000);
        for(auto& o:stage.reference)o.prepare(96000);
    }
    puts(half?"2x":"4x");
    static float x[N],a[N],b[N];
    for(int i=0;i<N;i++) x[i]=float(.5*sin(2*M_PI*T*i/N));
    for(int k=1;k<=28;k++){
        p[9]=100.f*k/28; host->reset();
        double times[5];
        for(auto& t:times){
            auto start=std::chrono::steady_clock::now();
            for(int i=0;i<N;i+=128) host->process(p.data(),x+i,x+i,a+i,b+i,128,{});
            t=std::chrono::duration<double,std::nano>(std::chrono::steady_clock::now()-start).count()/N;
        }
        std::sort(times,times+5);
        double all=0,tone=0,mean=0;
        for(double v:a){all+=v*v/N;mean+=v/N;}
        for(int h=1;h*T<N/2;h++){
            double re=0,im=0;
            for(int i=0;i<N;i++){
                double w=2*M_PI*((h*T*i)%N)/N;
                re+=a[i]*cos(w)/N; im+=a[i]*sin(w)/N;
            }
            tone+=2*(re*re+im*im);
        }
        double d=10*log10(std::max(1.e-14,all-tone-mean*mean)/tone);
        printf("%2d %7.2f %6.1f\n",k,d,times[2]);
        if(!half && k<=13 && k!=11 && !(d<limit[k])) errors++;
    }
}
static void stage5() {
    auto h=std::make_unique<Host<Fuzzlab>>();
    h->prepare(48000);
    auto p=base();
    float x[512],a[512],b[512];
    auto run=[&]{ h->process(p.data(),x,x,a,b,512,{}); };
    std::fill_n(x,512,.3f);
    p[3]=50;
    for(int i=9;i<37;i+=7) p[i]=4;
    p[9]=43;
    run();
    check("2 initial price",cost(INS_FUZZLAB,p.data()),cost(INS_FUZZLAB,p.data())<=1536);
    p[3]=55;run();
    check("2 kind after Touch",h->saved[9],h->saved[9]==43);
    p=base();p[3]=50;p[60]=1;p[61]=3;p[62]=100;
    h->reset();
    for(int i=0;i<512;i++)x[i]=.6f*std::sin(.25*i);
    for(int j=0;j<8;j++)run();
    check("8 ear",h->movement.src[7],h->movement.src[7]>.5);
    p=base();h->reset();run();p[9]=0;run();
    std::fill_n(x,512,0.f);run();p[9]=7;
    double tail=0;
    for(int i=0;i<512;i+=256) {
        h->process(p.data(),x+i,x+i,a+i,b+i,256,{});
        for(int j=0;j<256;j++) tail=std::max(tail,std::abs(double(h->lateDry(0)[j])));
    }
    check("7 dormant reference",tail,tail==0);
    InsertSlot slot;slot.type=INS_FUZZLAB;slot.p[157]=70;
    h->provision(slot); h->prepare(96000); h->receive();
    check("11 incoming",h->loop.ring.size(),h->loop.ring.size()==96002);

    auto limit=std::make_unique<Host<Limitlab>>();
    limit->prepare(48000);
    std::copy_n(Limitlab::defaults,152,p.begin());
    std::fill_n(x,512,.1f);
    p[9]=0;p[150]=0;
    limit->process(p.data(),x,x,a,b,512,{});
    p[51]=100;
    limit->process(p.data(),x,x,a,b,64,{});
    check("13 Even dip",limit->fade.wet,limit->fade.wet==1);
}
static void sendTriggers() {
    InsertSlot slot;
    slot.type=INS_DELAYLAB;
    slot.send.hears=true;
    slot.send.mode=2;
    FxCtx ctx;
    ctx.sendSlot=&slot;
    ctx.bpm=120;
    ctx.inc16=1./6000;
    float x[1024],a[1024],b[1024];
    for(int i=0;i<1024;i++) x[i]=float(.3*sin(i*.14));
    ctx.side=x;
    Send send;
    int rises=0;
    bool open=false;
    for(int block=0;block<64;block++) {
        send.read(ctx,x,x,256,48000);
        for(double v:send.level) {
            if(v>0 && !open) ++rises;
            open=v>0;
        }
    }
    check("one key onset despite zero crossings",rises,rises==1 && !open);
    // A hit beyond the first two subdivisions of a native block.
    auto h=std::make_unique<Host<Delaylab>>();
    h->prepare(48000);
    StruckNotes notes;
    notes.add(813,60);
    const StruckNotes* tracks[]={&notes};
    slot.key=0;
    ctx.tracks=tracks;
    ctx.trackCount=1;
    Params p{};
    for (int i=0;i<insertKnobs(slot.type);i++) p[i]=insertUnset(slot.type,i);
    h->process(p.data(),x,x,a,b,1024,ctx);
    auto& s=h->send;
    check("sample 813",s.level[45],s.level[44]==0 && s.level[45]>0);
    check("no history on trigger",s.history.valid,s.history.data.empty());
    slot.send.count=2;
    slot.send.steps[1]=3;
    s.provision(slot.send.canHold(),48000);
    s.receive(true);
    check("two seconds on reachable step",s.history.data.size(),!s.history.data.empty());
    slot.send.steps[1]=1;
    s.provision(slot.send.canHold(),48000);
    s.receive(false);
    check("unreachable history returned",s.history.data.size(),s.history.data.empty());
}
int main(int argc,char**){
    sendTriggers();
    stage5();
    if(argc>1) return errors?1:0;
    auto h=std::make_unique<Host<Fuzzlab>>();
    h->prepare(48000);
    auto p=base();
    float l[512]{},r[512]{},a[512]{},b[512]{};
    auto tick=[&](int n=128,FxCtx c={}) { h->process(p.data(),l,r,a,b,n,c); };
    check("15 ring bytes",h->loop.ring.size()*8,h->loop.ring.empty());
    auto t0=std::chrono::steady_clock::now();
    for(int k=0;k<8192;k++) tick();
    check("15 idle ns/frame",std::chrono::duration<double,std::nano>(std::chrono::steady_clock::now()-t0).count()/(8192*128),h->fresh);
    p[3]=50; l[0]=.1; tick();
    check("15 idle wave",h->movement.phase[0],!h->movement.phase[0]);
    KFilter f; f.run(NAN);
    auto k=f.run(.1);
    check("1 K after NaN",k,k>.1);
    f=KFilter(); f.run(1);
    for(int i=0;i<200000;i++) f.run(0);
    check("7 K state",f.z[1][0],f.z[1][0]==0);
    Return loop; loop.prepare(48000); loop.tune(48000,1000,80,false);
    loop.run({NAN,0}); double y=0;
    for(int i=0;i<48000;i++) y=loop.run({.1,0}).l;
    check("1 Return",y,y>0);
    p[9]=0;p[156]=100; p[3]=100; h->reset();
    std::fill_n(l,512,1.8f);
    tick(); check("8 safe",a[127],a[127]<=1);
    std::fill_n(r,512,1.8f); h->reset(); tick();
    check("8 side hears mono",h->movement.src[7],h->movement.src[7]==0);
    p[9]=4;tick(96);
    double during=0;
    for(int i=0;i<96;++i) during=std::max(during,double(a[i]));
    check("8 Safe during change",during,during<=1);
    p=base();h->reset();tick();
    double gain=h->match.gain;
    for(int i=0;i<50;i++)tick();
    check("4 Even gain delta",gain-h->match.gain,gain==h->match.gain && Filterlab::defaults[44]==0);
    p[9]+=.01; tick(64);
    check("9 jitter fade",h->fade.wet,h->fade.wet==1);
    p=base();h->reset();p[157]=50; tick(); p[157]=0;
    for(int i=0;i<100;i++)tick();
    check("7 Return after 267ms",h->v[60],h->v[60]==0);
    p=base();h->reset();tick();
    p[9]=0;tick(160);
    check("6 stale wave",h->movement.phase[0],h->movement.phase[0]<.001);
    float rows[96]={1,0,50,1,64,67.5};
    double val[1]={0}; bool discrete[1]={};
    Movement m; m.src[1]=1;
    for(int i=0;i<2;i++){val[0]=0;m.route(rows,val,1,discrete);}
    check("10 route amount",val[0],std::abs(val[0]-35)<1e-6);
    rows[0]=8;rows[1]=99;
    check("10 Via",Movement::movesMix(rows),!Movement::movesMix(rows));
    check("14 Key",insertKeyed(INS_FUZZLAB),insertKeyed(INS_FUZZLAB));
    p=base(); p[3]=50;p[57]=p[58]=0;
    for(int i=9;i<37;i+=7) p[i]=4;
    h->reset();
    double e=0,ref=0;
    for(int j=0;j<20;j++){
        for(int i=0;i<120;i++) l[i]=float(.2*sin(2*M_PI*5*i/12));
        tick(120);
        if(j>10) for(int i=0;i<120;i++){double x=h->lateDry(0)[i];e+=x*x;ref+=l[i]*l[i];}
    }
    check("12 20k dry dB",10*log10(e/ref),std::abs(10*log10(e/ref))<.05);
    h->reset();p=base();
    std::fill_n(l,512,0); l[0]=1; tick();
    auto dry=h->lateDry(0);
    int lag=int(std::max_element(dry,dry+128)-dry);
    check("2 impulse peak",lag,lag>=3);
    for(int rate:{48000,96000}){
        lab::Section s;s.kind=14;s.amount=48;int changes=0;
        for(int i=0;i<rate;i++) if(s.bend({double(i),0},rate).l==i) ++changes;
        check("13 holds/sec",changes,std::abs(changes-980)<2);
    }
    Circuits c; c.prepare(48000);
    double peak=0;
    for(int id=41;id<=57;id++){
        c.reset();
        for(int i=0;i<48000;i++){
            double v=c.run(id,sin(.2*i),id==55||id==56?20160:3.895,1,.5);
            peak=std::max(peak,std::abs(v));
        }
    }
    check("3 stress peak",peak,peak<100);
    c.reset(); for(int i=0;i<128;i++) c.run(41,.5,.1,.3,.249999);
    auto other=c;
    double jump=std::abs(c.run(41,.5,.1,.3,.249999)-other.run(41,.5,.1,.3,.250001));
    check("3 Shape jump",jump,jump<.001);
    p=base(); p[3]=100; p[157]=75; p[158]=100;
    InsertSlot slot;slot.type=INS_FUZZLAB;slot.p[157]=75;
    h->provision(slot); h->reset();
    check("SPL detector",h->detector.ready,h->detector.ready);
    FxCtx ctx; float side[512];
    for(int i=0;i<512;i++){l[i]=r[i]=.03f*std::sin(.1*i);side[i]=.7f*std::cos(.2*i);}
    ctx.side=side;
    for(int j=0;j<8;j++)tick(512,ctx);
    check("14 outside follower",h->movement.src[7],h->movement.src[7]>.9);
    check("15 active ring",h->loop.ring.size(),h->loop.ring.size()==48002);
    l[0]=NAN;r[0]=INFINITY;side[0]=-INFINITY;
    tick(512,ctx);
    double sum=0;
    for(int i=0;i<512;i++)sum+=std::abs(a[i])+std::abs(b[i]);
    check("1 sound after poison",sum,std::isfinite(sum)&&sum>1);
    std::fill_n(l,512,0); std::fill_n(r,512,0);
    ctx.labRecall=1;
    for(int i=0;i<512;i++) tick(1,ctx);
    check("6 recall tail",h->loop.tail,h->loop.tail==0);
    slot.p[157]=p[157]=0;
    h->provision(slot);tick();
    check("15 disabled ring",h->loop.ring.size(),h->loop.ring.empty());

    auto fhost=std::make_unique<Host<Filterlab>>();
    fhost->prepare(192000);
    check("3 comb capacity",fhost->stages[0].history.size()/2,fhost->stages[0].history.size()>=19206);
    std::copy_n(Filterlab::defaults,143,p.begin());
    for(auto item:{std::pair{15,3./7},{28,.5},{35,.3},{38,.5},{5,.5}}) {
        int id=item.first; double edge=item.second;
        auto read=[&](double shape) {
            fhost->reset();
            p[9]=100.f*id/57; p[13]=100*shape;
            for(int i=0;i<512;i++)l[i]=.4f*sin(i*.07);
            fhost->process(p.data(),l,l,a,b,512,{});
            return a[511];
        };
        double delta=std::abs(read(edge-.00001)-read(edge+.00001));
        printf("solver %d ",id);
        check("3 Shape boundary",delta,delta<.002);
    }
    double worst=0;
    for(int id=1;id<=57;++id) {
        fhost->reset();p[9]=100.f*id/57;p[1]=p[2]=100;
        for(int j=0;j<128;j++) {
            p[0]=j&1?100:0;p[13]=j&2?100:0;
            fhost->process(p.data(),l,l,a,b,63,{});
            for(int k=0;k<63;k++) {
                if(!std::isfinite(a[k])) ++errors;
                worst=std::max(worst,std::abs(double(a[k])));
            }
        }
    }
    check("3 fast cutoff and Shape peak",worst,worst<=1);
    auto limit=std::make_unique<Host<Limitlab>>();
    limit->prepare(48000);
    std::copy_n(Limitlab::defaults,152,p.begin());
    p[4]=100;p[9]=0;
    std::fill_n(l,512,.25f);
    limit->process(p.data(),l,l,a,b,512,{});
    check("three bands",a[511],std::abs(a[511]-.25)<.01);
    limit->reset(); p[4]=0;
    p[9]=71;p[1]=75;p[2]=1;
    std::fill_n(l,512,.08f);std::fill_n(side,512,.8f);
    for(int i=0;i<6;i++)limit->process(p.data(),l,l,a,b,512,ctx);
    check("Duck",a[511],a[511]<.03 && a[511]>0);
    p[9]=0;p[150]=100;limit->reset();
    TruePeak::Line meter;
    peak=0;
    for(int j=0;j<20;j++){
        for(int i=0;i<512;i++)l[i]=float(2*sin(.5*M_PI*(j*512+i+.5)));
        limit->process(p.data(),l,l,a,b,512,ctx);
        for(int i=0;i<512;i++)peak=std::max(peak,double(TruePeak::between(TruePeak::taps(),meter.push(a[i]))));
    }
    check("Ceiling dBTP",20*log10(peak),peak<=db(-1.2)+1e-5 && peak>.7);
    limit->reset();meter.reset();peak=0;
    uint32_t seed=17;
    for(int j=0;j<40;j++){
        for(int i=0;i<512;i++) {
            seed=seed*1664525u+1013904223u;
            l[i]=float(int32_t(seed)/2147483648.)*(j%4==0?6.f:.4f);
        }
        limit->process(p.data(),l,l,a,b,512,ctx);
        for(int i=0;i<512;i++)peak=std::max(peak,double(TruePeak::between(TruePeak::taps(),meter.push(a[i]))));
    }
    check("Ceiling bursts dBTP",20*log10(peak),peak<=db(-1.2)+1e-5 && peak>.7);
    for(int type:{INS_FREQLAB,INS_DELAYLAB}) {
        auto fx=fxl::makeLab(type);
        fx->prepare(48000);
        auto q=base();
        for(int i=0;i<insertKnobs(type);i++) q[i]=lab::start(type,i);
        for(bool full:{false,true}) {
            if(full && type==INS_FREQLAB) for(int i=9;i<89;i+=10) {
                q[i]=8; q[i+6]=30;
            }
            if(full && type==INS_DELAYLAB) {
                for(int i=9;i<89;i+=5) {q[i]=100;q[i+4]=70;}
                for(int i=5;i<9;i++) q[i]=float(i-4)*17;
            }
            const int price=cost(type,q.data());
            fx->reset();
            const auto begin=std::chrono::steady_clock::now();
            for(int i=0;i<1024;i++) fx->process(q.data(),l,l,a,b,128,{});
            const auto elapsed=std::chrono::duration<double,std::nano>(std::chrono::steady_clock::now()-begin).count();
            printf("lab %d full %d price %d ns/sample %.2f\n",type,full,price,elapsed/(1024*128));
            check("lab admitted",price,price<=1536);
        }
    }
    for(int sr:{44100,48000,96000,192000}) {
        // A new convolver has no history. Its first sample must not cut off
        // the old one, even if the new response starts with silence.
        Space<Verblab> room;
        room.prepare(sr);
        InsertSlot s;
        s.p[4]=91; s.p[53]=100;
        s.irRate=sr;
        s.irData=std::make_shared<std::vector<float>>(1,1.f);
        room.provision(s);
        room.receive(10,25);
        room.model=10; room.n=1; room.lp=1; room.level=1;
        room.a[0]=room.b[0]=.5f;
        const double before=room.tank({}).l;
        s.p[53]=8;
        room.provision(s);
        room.receive(10,2);
        const double jump=std::abs(room.tank({}).l-before);
        check("IR switch jump",jump,before>.1 && jump<.01);
        for(int i=0;i<sr/20;i++) room.tank({});
        check("new room audible",room.l[0],std::isfinite(room.l[0]) && room.l[0]!=before);

        // A short decay must leave the crest at the end of a reversed room.
        room.reset();
        s.p[53]=88;
        room.provision(s);
        double settings[insertCapacity]{};
        settings[4]=91; settings[53]=88; settings[0]=40;
        room.set(settings,120);
        double crest=0;
        auto& reverse=room.current->ir;
        for(int j=0;j<reverse.length();++j) {
            double x[]={j==0?1.:0.,0},y[2];
            reverse.tick(x,y);
            if(j>=reverse.length()-sr/5) crest+=y[0]*y[0];
        }
        check("reverse final energy",crest,crest>.01 && crest<=1.001);

        using Clock=std::chrono::steady_clock;
        double total=0, worst=0, render=0;
        size_t peak=0;
        for(int i=0;i<25;i++) {
            const auto start=Clock::now();
            auto ir=verblabMakeIr(i,sr);
            size_t piece=0;
            peak=std::max(peak,mc::insertConvolverBytes(long(ir[0].size()),2,2,piece));
            mc::InsertConvolver conv;
            conv.build(ir,2,mc::convolverSizes(),mc::convolverUntil());
            const auto made=Clock::now();
            double ms=std::chrono::duration<double,std::milli>(made-start).count();
            total+=ms; worst=std::max(worst,ms);
            double x[]={.01,-.01},y[2];
            bool finite=true;
            for(int j=0;j<sr/5;j++) {
                conv.tick(x,y);
                finite &= std::isfinite(y[0]) && std::isfinite(y[1]);
            }
            render=std::max(render,std::chrono::duration<double,std::milli>(Clock::now()-made).count());
            for(auto& ch:ir) {
                double sum=0;
                for(double v:ch) sum+=v*v;
                if(!finite || !(std::abs(sum-1)<.01)) check("IR energy",sum,false);
            }
        }
        printf("%d Hz IR build all %.1f ms max %.1f ms, max 200 ms render %.2f ms, max convolver %zu bytes\n",sr,total,worst,render,peak);
    }
    alias(true);alias(false);
    return errors?1:0;
}
