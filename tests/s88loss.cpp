// Standalone routing and clock checks. Compile with src/stellate88/Looper.cpp.
#include "../src/stellate88/Looper.h"
#include "../src/stellate88/LossReturn.h"
#include <algorithm>
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <cmath>
#include <cstdio>
#include <limits>
#include <vector>

using namespace s88;
// Synthetic impulses and a full-scale ramp exercise both channels, including
// the negative endpoint that cannot round-trip through a symmetric float codec.
static std::vector<int16_t> generations(int block, int mode, int hz, int bits, bool linear, int count, int tapeSeed = -1, bool room = false, int target = 0, int surface = 0) {
    constexpr int frames=256;
    std::vector<int16_t> dry(2 * frames);
    for (int f=0; f<frames; ++f) {
        dry[2*f]=int16_t(f*256-32768);
        dry[2*f+1]=f==0?32767:0;
    }
    Looper lp;
    std::vector<uint64_t> mem(Looper::bytes(frames)/8+1);
    lp.setBuffers(0,mem.data(),frames);
    assert(lp.load(0,dry.data(),frames,4,0,false,1));
    const auto& l=lp.loop(0);
    Looper::Ctx c;
    c.lossPass=c.playing=c.bus[0].active=true;
    c.bus[0].copy={mode,hz,bits,linear,0};
    if (tapeSeed>=0) {
        c.bus[0].copy.medium=1;
        c.bus[0].copy.tape.seed=tapeSeed;
        c.bus[0].copy.tape.dropout=50;
    }
    c.bus[0].copy.motion.target=target;
    if (room) c.bus[0].copy.medium=2;
    if (surface) c.bus[0].copy.medium=surface;
    c.sr=48000;
    float left[512] {}, right[512] {};
    float* ol[numLoops]={left}, *orr[numLoops]={right};
    auto run=[&](int samples, double sps) {
        c.sps=sps;
        while(samples>0) {
            c.n=std::min(samples,block);
            lp.process(c,nullptr,nullptr,ol,orr);
            c.p0+=c.n/sps;
            samples-=c.n;
        }
    };
    run(128,64);
    run(64,32); // tempo doubles mid-pass
    assert(l.memory.generation==0);
    run(1,32);
    const auto* saved=l.memory.latest(l.buf);
    const std::vector<int16_t> first(saved,saved+2*frames);
    run((count-1)*128,32);
    for(int i=0;i<2*frames;i++) assert(l.memory.read(l.buf,frames,i/2,i%2,2)==first[i]);
    if(target) {
        assert(std::abs(l.memory.motion.position()-1./128)<1e-8);
        lp.act(0,LA_REPHASE,true,false,48000,true);
        assert(l.memory.motion.position()==0);
    }
    assert(l.memory.generation==unsigned(mode==1?1:count));
    lp.act(0,LA_STOP_LOSS,true,false,48000,false);
    assert(l.state==LP_PLAY); // an external slot stays on
    lp.act(0,LA_STOP_LOSS,true,false,48000,true);
    assert(l.state==LP_STOP && l.pend<0 && l.len==frames);
    lp.act(0,LA_PLAY,true,false,48000,true);
    assert(l.pend==LP_PLAY);
    lp.act(0,LA_STOP_LOSS,true,false,48000,true);
    assert(l.pend<0 && l.memory.generation==unsigned(mode==1?1:count));
    lp.act(0,LA_PLAY,false,false,48000,true);
    const auto* current=l.memory.latest(l.buf);
    std::vector<int16_t> pass(current,current+2*frames);
    assert(std::equal(dry.begin(),dry.end(),l.buf));
    LossRecall checkpoint;
    checkpoint.first=first;
    checkpoint.generation=l.memory.generation;
    checkpoint.phase=.3125;
    if (checkpoint.generation>1) checkpoint.latest=pass;
    checkpoint.measure(dry);
    Looper restored;
    std::vector<uint64_t> storage(Looper::bytes(frames)/8+1);
    restored.setBuffers(0,storage.data(),frames);
    assert(restored.load(0,dry.data(),frames,4,0,true,1,&checkpoint));
    const auto& recalled=restored.loop(0).memory;
    assert(recalled.generation==l.memory.generation && recalled.motion.position()==checkpoint.phase);
    assert(std::equal(pass.begin(),pass.end(),recalled.latest(nullptr)));
    assert(std::equal(first.begin(),first.end(),recalled.first()));
    assert(recalled.gain(3)==l.memory.gain(3) && recalled.gain(4)==l.memory.gain(4));
    assert(l.memory.gain(0)==1 && l.memory.gain(1)==1 && l.memory.gain(2)==1);
    assert(l.memory.gain(3)>0 && l.memory.gain(3)<=4 && l.memory.gain(4)>0 && l.memory.gain(4)<=4);
    if (!linear && bits<16) for (int16_t v:pass) assert(v%(1<<(16-bits))==0);
    if (mode==1) for (int i=0;i<2*frames;++i) {
        assert(pass[i]==l.memory.read(l.buf,frames,i/2,i%2,2));
        assert(dry[i]==l.memory.read(l.buf,frames,i/2,i%2,1));
    }
    if (!hz && bits==16 && tapeSeed<0 && !room && !target && !surface) assert(pass==dry);
    else assert(pass!=dry);
    c.bus[0].copy.mode=0;
    run(256,32);
    assert(std::equal(pass.begin(),pass.end(),l.memory.latest(l.buf)));
    float printed[2*frames]; long n=0;
    assert(lp.copy(0,printed,frames,n,true) && n==frames);
    for (int i=0;i<2*frames;++i) assert(std::abs(printed[i]-pass[i]/32767.f)<1e-6);
    lp.act(0,LA_ORIGINAL,true,false,48000,true);
    assert(!l.memory.generation && l.memory.latest(l.buf)==l.buf);
    return pass;
}

static void tapeChecks() {
    const auto one=generations(13,1,0,16,true,5,88);
    const auto ten=generations(127,2,0,16,true,10,88);
    assert(one!=ten);
    assert(ten==generations(512,2,0,16,true,10,88));
    assert(ten!=generations(127,2,0,16,true,10,89));
    constexpr long count=48000;
    std::vector<int16_t> dry(count*2);
    TapeSettings settings;
    settings.hiss=settings.wow=settings.flutter=0;
    settings.dropout=100;
    TapeCopy first, next;
    first.prepare(settings,count,48000,0);
    next.prepare(settings,count,48000,1);
    for(long i=0;i<count;++i) assert(first.sample(dry.data(),count,i,0)==0);
    std::fill(dry.begin(),dry.end(),12000);
    int dips=0;
    for(long i=0;i<count;++i) {
        const int a=first.sample(dry.data(),count,i,0);
        if (a<6000) ++dips;
        assert(a==next.sample(dry.data(),count,i,0));
    }
    assert(dips>0 && dips<count/2);
    settings.dropout=0;
    settings.hiss=50;
    first.prepare(settings,count,48000,0);
    next.prepare(settings,count,48000,1);
    int different=0;
    for(long i=0;i<512;++i) different+=first.sample(dry.data(),count,i,0)!=next.sample(dry.data(),count,i,0);
    assert(different>450);
    settings.hiss=0;
    for (long i=0;i<count;++i) dry[2*i]=int16_t((i%4<2)?16000:-16000);
    const auto energy=[&](TapeSettings t) {
        first.prepare(t,count,48000,0);
        double sum=0;
        for(long i=0;i<512;++i) {
            const double v=first.sample(dry.data(),count,i,0);
            sum+=v*v;
        }
        return sum;
    };
    const auto base=energy(settings);
    auto t=settings; t.stock=2; assert(energy(t)>base);
    t=settings; t.wear=60; assert(energy(t)<base);
    t=settings; t.bias=50; assert(energy(t)<base);
    t=settings; t.drive=75; assert(energy(t)<base);
    t=settings; t.speed=375; assert(energy(t)<base);
    // At the lowest speed a worn head cannot pass alternating samples unchanged.
    t=settings; t.speed=188; t.wear=100;
    for (long i=0;i<count;++i) dry[2*i]=int16_t(i%2?16000:-16000);
    assert(energy(t)<energy(settings)*.01);
    t=settings; t.wow=50; assert(energy(t)!=base);
    t=settings; t.flutter=50; assert(energy(t)!=base);
    std::puts("Tape: 10 repeatable passes, stable damage, changing hiss, speed, stock, bias, wear, saturation, wow and flutter passed");
}

static void roomChecks() {
    // At 34300 samples/s a round trip takes two frames per centimetre.
    constexpr int size=4000;
    RoomSettings settings;
    settings.depth=250;
    settings.axis=1;
    settings.damping=0;
    settings.reflections=60;
    std::vector<int16_t> pulse(2*size);
    pulse[0]=30000;
    auto copy=[&](const std::vector<int16_t>& source) {
        RoomCopy room;
        room.prepare(settings,size,34300);
        std::vector<int16_t> result(2*size);
        for(int i=0;i<size;++i) {
            result[2*i]=room.sample(source.data(),size,i,0);
            assert(room.sample(source.data(),size,i,1)==0);
        }
        return result;
    };
    auto magnitude=[](const std::vector<int16_t>& signal,int bin) {
        double re=0, im=0;
        for(int i=0;i<size;++i) {
            const double angle=i*bin*6.283185307179586/size;
            re+=signal[2*i]*std::cos(angle);
            im+=signal[2*i]*std::sin(angle);
        }
        return std::hypot(re,im);
    };
    auto first=copy(pulse);
    assert(first[0]==12000 && first[1000]>first[2000] && first[2000]>first[3000]);
    auto fourth=copy(copy(copy(first)));
    assert(magnitude(fourth,8)>29000 && magnitude(fourth,4)<magnitude(first,4)*.05);
    // Doubling the length admits the lower mode, with no change to loop timing.
    settings.depth=500;
    auto longer=copy(pulse);
    assert(longer[1000]==0 && longer[2000]>0 && magnitude(longer,4)>29000);
    pulse[0]=0; pulse[2*(size-1)]=30000;
    assert(copy(pulse)[2*999]==longer[2000]);
    settings.damping=100;
    assert(magnitude(copy(pulse),2000)<magnitude(longer,2000)*.6);
    settings.reflections=0;
    assert(copy(pulse)==pulse);
    settings.reflections=100;
    settings.axis=0;
    auto state=pulse;
    for(int i=0;i<100;++i) {
        auto next=copy(state);
        assert(*std::max_element(next.begin(),next.end())<=*std::max_element(state.begin(),state.end()));
        state.swap(next);
    }
    assert(generations(127,2,0,16,true,8,-1,true)==generations(17,2,0,16,true,8,-1,true));
    generations(31,1,0,16,true,5,-1,true);
    std::puts("Room: impulse timing, modal reinforcement, damping, wrap, 100 bounded passes and block invariance passed");
}

// Exercise exact musical edges at a rate where adding a block in steps
// cannot be represented exactly. The same run also checks layer undo.
static std::vector<float> longRun(int block) {
    constexpr int frames=6000, rounds=256;
    Looper lp;
    std::vector<uint64_t> mem(Looper::bytes(frames)/8+1);
    lp.setBuffers(0,mem.data(),frames);
    std::vector<int16_t> dry(2*frames);
    dry[0]=12000; dry[1]=-6000; dry[2*(frames-1)]=-26000;
    dry[127]=23000;
    assert(lp.load(0,dry.data(),frames,1,0,false,1));
    const auto& l=lp.loop(0);
    Looper::Ctx c;
    c.lossPass=c.playing=c.bus[0].active=true;
    c.sps=frames; c.sr=48000;
    auto& copy=c.bus[0].copy;
    copy.mode=2; copy.medium=1; copy.motion={3,30,12,0,45};
    std::vector<float> output(rounds*frames+1), right(128);
    auto run=[&](int from,int count) {
        while(count>0) {
            c.n=std::min(block,count);
            float* ol[numLoops]={output.data()+from}, *orr[numLoops]={right.data()};
            std::fill(right.begin(),right.end(),0.f);
            lp.process(c,nullptr,nullptr,ol,orr);
            c.p0+=c.n/c.sps;
            count-=c.n; from+=c.n;
        }
    };
    run(0,int(output.size()));
    assert(l.memory.generation==rounds);
    assert(std::equal(dry.begin(),dry.end(),l.buf));
    for(float v:output) assert(std::isfinite(v) && std::abs(v)<1.001f);
    const auto result=output;
    copy.mode=0;
    float input[128]={.125f};
    c.bus[0].left=c.bus[0].right=input;
    lp.act(0,LA_DUB,true,false,48000,true);
    run(0,1);
    lp.act(0,LA_PLAY,true,false,48000,true);
    assert(!l.memory.generation && !std::equal(dry.begin(),dry.end(),l.buf));
    const std::vector<int16_t> changed(l.buf,l.buf+2*frames);
    lp.act(0,LA_UNDO,true,false,48000,true); run(0,1);
    assert(std::equal(dry.begin(),dry.end(),l.buf));
    lp.act(0,LA_REDO,true,false,48000,true); run(0,1);
    assert(std::equal(changed.begin(),changed.end(),l.buf));
    return result;
}

static void surfaceChecks() {
    constexpr long rate=48000, n=rate*3, turn=64000;
    std::vector<int16_t> dry(2*n);
    dry[0]=24000;
    FilmCopy film;
    FilmSettings f{0,0,24,0,0,0};
    film.prepare(f,n,rate,0);
    assert(film.sample(dry.data(),n,0,0)==24000);
    assert(film.sample(dry.data(),n,0,0,1)<24000);
    f.slit=125; // six samples wide, half a sample at either edge
    film.prepare(f,n,rate,0);
    assert(film.sample(dry.data(),n,0,0)==4000);
    assert(film.sample(dry.data(),n,n-3,0)==2000);
    assert(film.sample(dry.data(),n,4,0)==0);
    std::fill(dry.begin(),dry.end(),0);
    for(long i=0;i<n;i++) dry[2*i]=12000;
    f.slit=0; f.weave=100;
    film.prepare(f,n,rate,0);
    assert(film.sample(dry.data(),n,1000,1)>0);
    assert(film.sample(dry.data(),n,2000,1)==0);
    f.filmRate=18;
    film.prepare(f,n,rate,0);
    assert(film.sample(dry.data(),n,2000,1)>0);
    f.weave=0; f.dust=100;
    film.prepare(f,n,rate,0);
    int low=12000;
    for(int i=0;i<2600;i++) low=std::min(low,int(film.sample(dry.data(),n,i,0)));
    assert(low<150);
    f.grain=100;
    film.prepare(f,n,rate,1);
    const int a=film.sample(dry.data(),n,1,1);
    film.prepare(f,n,rate,2);
    assert(film.sample(dry.data(),n,1,1)!=a);
    std::fill(dry.begin(),dry.end(),0);
    DiscSettings d{450,0,0,100,0,0};
    DiscCopy disc;
    disc.prepare(d,n,rate,0);
    dry[2*turn]=20000;
    assert(disc.sample(dry.data(),n,0,0)==4000);
    assert(disc.sample(dry.data(),n,turn,0)==16000);
    d.bleed=0; d.eccentric=100;
    disc.prepare(d,n,rate,0);
    dry[2*(turn/4+64)]=16000;
    assert(disc.sample(dry.data(),n,turn/4,0)==16000);
    d.eccentric=0; d.scratch=100;
    disc.prepare(d,n,rate,0);
    assert(disc.sample(dry.data(),n,turn/4-12,1)==-3200);
    assert(disc.sample(dry.data(),n,turn+turn/4+12,1)==3200);
    assert(disc.sample(dry.data(),n,turn,0,1)==10000);
    d.rpm=333;
    disc.prepare(d,n,rate,0);
    assert(disc.sample(dry.data(),n,turn/4-12,1)==0);
    assert(disc.sample(dry.data(),n,21600+12,1)==3200);
    d.crackle=100;
    disc.prepare(d,n,rate,3);
    int ticks=0;
    for(int i=0;i<10000;i++) if(disc.sample(dry.data(),n,i,1)) ++ticks;
    assert(ticks>50 && ticks<300);
    for(int medium:{3,4}){
        const auto p=generations(7,2,0,16,true,12,-1,false,5,medium);
        assert(p==generations(127,2,0,16,true,12,-1,false,5,medium));
        assert(p!=generations(31,2,0,16,true,12,-1,false,0,medium));
    }
    std::puts("Film gate, grain, weave, dust, scratch spacing, eccentricity, pre-echo and Colour passed");
}

static void returnChecks() {
    constexpr int n=48000;
    std::vector<float> left(n,8), right(n,-4), a(n), b(n), c(n), d(n);
    LossReturn guard;
    // Only the existing song bus fades. The wet return stays at unity.
    float songL[512],songR[512];
    std::fill_n(songL,512,.5f); std::fill_n(songR,512,-.25f);
    guard.monitor(songL,songR,1,48000,1);
    guard.monitor(songL+1,songR+1,511,48000,.25f);
    assert(songL[1]>.49f && songL[511]==.125f && songR[511]==-.0625f);
    float wl=.25f,wr=.5f;
    guard.mix(&wl,&wr,songL+511,songR+511,1,48000);
    assert(songL[511]==.375f && songR[511]==.4375f);
    guard.monitor(songL,songR,512,48000,0);
    assert(songL[511]==0 && songR[511]==0);
    guard.reset();
    guard.mix(left.data(), right.data(), a.data(), b.data(), n, 48000);
    assert(a[0]>.9f && a[0]<1.f && std::abs(a.back())<1e-8f);
    for (int i=0;i<n;i++) assert(std::abs(a[i])<=1 && b[i]==-.5f*a[i]);
    guard.reset();
    for (int i=0;i<n;i+=127)
        guard.mix(left.data()+i,right.data()+i,c.data()+i,d.data()+i,std::min(n-i,127),48000);
    assert(c==a && d==b);
    left[0]=std::numeric_limits<float>::infinity();
    right[0]=std::numeric_limits<float>::quiet_NaN();
    left[1]=.25f; right[1]=-.75f;
    float l[2]={.5f,.25f}, r[2]={-.5f,0};
    guard.mix(left.data(),right.data(),l,r,2,48000);
    assert(l[0]==.5f && r[0]==-.5f && l[1]==.5f && r[1]==-.75f);
    std::puts("Loss return: DC decay, linked stereo overload, invalid input, dry mix and block invariance passed");
}

// A ramp makes the read position observable at the audio output.
static std::vector<float> liveBend(int block,int percent,int amount) {
    constexpr int frames=8192;
    Looper lp;
    std::vector<uint64_t> mem(Looper::bytes(frames)/8+1);
    lp.setBuffers(0,mem.data(),frames);
    std::vector<int16_t> dry(2*frames);
    for(int i=0;i<frames;i++) dry[2*i]=i*3;
    assert(lp.load(0,dry.data(),frames,4,0,false,1));
    Looper::Ctx c;
    c.lossPass=c.playing=c.bus[0].active=true;
    c.sps=frames/4; c.sr=48000;
    auto& copy=c.bus[0].copy;
    copy.medium=1; copy.tape.playback=percent;
    copy.motion={6,amount,4,3,0};
    const auto& l=lp.loop(0);
    std::vector<float> left(6*frames),right(left.size());
    auto run=[&](int begin,int end) {
        for(int i=begin;i<end;i+=c.n) {
            c.n=std::min(block,end-i);
            float* a[numLoops]={left.data()+i}, *b[numLoops]={right.data()+i};
            lp.process(c,nullptr,nullptr,a,b);
            c.p0+=c.n/c.sps;
        }
    };
    run(0,frames);
    assert(!l.memory.generation && l.memory.motion.position()==0);
    const double base=percent*.01*3/32768;
    const double first=(left[1256]-left[1000])/256.;
    const double second=(left[5256]-left[5000])/256.;
    assert(std::abs(first/base-(1+.005*amount))<.001);
    assert(std::abs(second/base-(1-.005*amount))<.001);
    copy.mode=2;
    run(frames,6*frames);
    assert(l.memory.generation>=percent/50);
    assert(std::equal(dry.begin(),dry.end(),l.buf));
    return left;
}

static void varispeed() {
    constexpr int frames=256;
    Looper lp;
    std::vector<uint64_t> mem(Looper::bytes(frames)/8+1);
    lp.setBuffers(0,mem.data(),frames);
    int16_t dry[2*frames]={};
    dry[0]=dry[128]=16384;
    assert(lp.load(0,dry,frames,1,0,false,1));
    Looper::Ctx c;
    c.lossPass=c.playing=c.bus[0].active=true;
    c.sps=frames; c.sr=48000;
    auto& copy=c.bus[0].copy;
    copy.mode=2; copy.medium=1;
    const auto run=[&](int percent,int n) {
        copy.tape.playback=percent;
        float a[512]={},b[512]={};
        float* outL[numLoops]={a}, *outR[numLoops]={b};
        c.n=n;
        lp.process(c,nullptr,nullptr,outL,outR);
        c.p0+=n/c.sps;
        return a[0];
    };
    const auto& l=lp.loop(0);
    assert(run(50,128)>.49f && l.pos==.25f);
    assert(run(200,96)>.49f && l.pos==0); // same head at the speed change
    run(400,64);
    assert(l.memory.generation==1);
    run(25,512);
    assert(l.memory.generation==2 && l.pos==.5f);
    run(100,129);
    assert(l.memory.generation==3 && std::equal(dry,dry+2*frames,l.buf));
}

int main() {
    varispeed();
    for(int speed:{50,100,200}) for(int depth:{0,40,100})
        assert(liveBend(7,speed,depth)==liveBend(128,speed,depth));
    surfaceChecks();
    returnChecks();
    const auto live=longRun(128), film=longRun(73);
    for(size_t i=0;i<live.size();i++) if(live[i]!=film[i]) {
        std::fprintf(stderr,"First mismatch at %zu (%f vs %f)\n",i,live[i],film[i]);
        assert(false);
    }
    std::puts("256 tape generations, sample-accurate edges, overdub undo and redo passed");
    roomChecks();
    tapeChecks();
    LossMotion clock;
    MotionSettings setting{1,100,-100,3,90};
    for(int i=0;i<12000;i++) clock.advance(setting,i<6000?.001:.002,48000);
    assert(std::abs(clock.position()-.25)<1e-8);
    clock.reset();
    assert(clock.position()==0 && clock.value()==0);
    for(int target=1;target<=5;target++)
        assert(generations(7,2,0,16,true,10,-1,false,target)==generations(127,2,0,16,true,10,-1,false,target));
    generations(127,2,0,16,true,100);
    const auto first=generations(64,1,12000,8,true,9);
    const auto tenth=generations(128,2,12000,8,true,10);
    assert(first==generations(17,2,12000,8,true,1));
    assert(first!=tenth && tenth==generations(7,2,12000,8,true,10));
    assert(first!=generations(73,1,12000,8,false,1));
    assert(first!=generations(73,1,12000,16,true,1));
    std::puts("100 exact copies, cumulative conversion, freeze, reset and block invariance passed");
    Looper lp;
    constexpr int frames = 512;
    std::vector<uint64_t> mem(Looper::bytes(frames) / 8 + 1);
    lp.setBuffers(0, mem.data(), frames);
    float input[frames] {}, left[frames] {}, right[frames] {};
    float* ol[numLoops] = {left}, *orr[numLoops] = {right};
    Looper::Ctx c;
    c.lossPass = true;
    c.playing = true;
    c.late16 = 3;
    c.sps = 32;
    c.p0 = 3.5;
    c.n = 128;
    auto& r = c.bus[0];
    r.active = true;
    r.left = r.right = input;
    r.grid = 4;
    r.length = 1;
    auto run = [&] { lp.process(c, nullptr, nullptr, ol, orr); };
    // Start and finish between the edges of the same block. An internal bus
    // has no microphone latency. A pulse just before the beat must be absent.
    input[15] = 1;
    input[16] = .25f;
    input[17] = std::numeric_limits<float>::infinity();
    input[47] = -.5f;
    assert(lp.act(0, LA_REC, false, true, 48000, true));
    run();
    const auto& l = lp.loop(0);
    assert(l.state == LP_PLAY && l.len == 32 && l.steps == 1 && l.start16 == 4);
    assert(left[47] == 0 && std::abs(left[48] - .25f) < .0001f && left[49] == 0);
    assert(std::abs(right[79] + .5f) < .0001f && left[48] == left[80]);
    // Bypass must leave the dry mix alone while the read head advances.
    r.silent = true;
    c.n = 8;
    c.p0 = 8;
    run();
    assert(l.pos == .25f && left[0] == 0);
    r.silent = false;
    r.monitor = true;
    input[0] = .625f;
    run();
    assert(left[0] == .625f);
    // Recall the one-step loop, then change tempo halfway through it.
    std::vector<int16_t> copy(l.buf, l.buf + 2 * l.len);
    assert(lp.load(0, copy.data(), 32, 1, 0, false, 1));
    r.monitor = false;
    c.sps = 64;
    c.p0 = 8.5;
    run();
    assert(l.pos == .625f);
    lp.act(0, LA_CLEAR, true, false, 48000);
    r.length = 16;
    r.grid = 16;
    c.p0 = 15.5;
    c.n = 64;
    lp.act(0, LA_REC, true, false, 48000, true);
    run();
    assert(l.state == LP_REC && l.len == 32);
    lp.act(0, LA_STOP_LOSS, true, false, 48000, true);
    assert(l.state==LP_EMPTY && !l.len && !l.captureSteps);
    lp.act(0, LA_REC, true, false, 48000, true);
    assert(l.state==LP_ARMED);
    lp.act(0, LA_STOP_LOSS, true, false, 48000, true);
    assert(l.state==LP_EMPTY && l.pend<0);
    lp.act(0, LA_REC, true, false, 48000, true);
    run();
    assert(l.state==LP_REC);
    lp.transportStopped(16.5, 64);
    assert(l.state == LP_EMPTY && !l.len);
    // If undo removes a connection mid-capture, cancel it without taking mic input.
    lp.act(0, LA_REC, true, false, 48000, true);
    run();
    assert(l.state == LP_REC);
    c.lossPass = r.active = false;
    lp.process(c, input, input, ol, orr);
    assert(l.state == LP_EMPTY && !l.len);
    std::puts("Loss Studio clock, monitoring, bypass, recall, interruption and input isolation passed");
}
