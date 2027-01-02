// The stereo host for the paths in ui/spl/libraries/labs. All storage is prepared
// with the insert. The musical order is compiled into LabPaths.inc by spl:index.
#include "LabBlocks.h"
#include "Filter.h"
#include "LabFilters.h"
#include "LabDrive.h"
#include "LabDynamics.h"
#include "LabTaps.h"
#include "LabSpace.h"
#include "LabMotion.h"
#include "LabPitch.h"
#include "LabBeat.h"
#include "SurgicalEq.h"
#include "Furnace.h"
#include "Micro.h"
#include <array>
#include <atomic>

namespace s88::lab {

#include "LabPaths.inc"
#include "LabKernels.inc"

// The compiler emitted this program from follow-band.spl. No parsing,
// allocation, or compilation on the audio thread.
struct Detector {
    mc::Machine machine;
    bool ready=false, active=false;
    template<size_t N> void load(double sr,const mc::Ins (&code)[N],int cost) {
        mc::Prog p;
        p.name="LABEAR";
        p.code.assign(std::begin(code),std::end(code));
        ready=mc::verify(p) && p.cost==cost && machine.load(p,sr,sr);
        active=false;
    }
    void prepare(double sr) { load(sr,earCode,earCost); }
    void reset() {
        if(active) machine.reset();
        active=false;
    }
    void run(float* l,float* r,int n) {
        if(!ready) return;
        active=true;
        float knobs[mc::NKNOB]{};
        machine.run(l,r,l,r,n,knobs,120,0,0);
    }
};
float start(int type,int q) {
    if(q>=0 && q<insertKnobs(type)) switch(type) {
#define LAB(id,name,n,price,matrix,block) case INS_##id: return name::defaults[q];
#include "LabRegistry.inc"
#undef LAB
    }
    return 50;
}
bool steps(int type,int q) {
    if(q>=0 && q<insertKnobs(type)) switch(type) {
#define LAB(id,name,n,price,matrix,block) case INS_##id: return name::discrete[q];
#include "LabRegistry.inc"
#undef LAB
    }
    return false;
}
int choice(double value,int last) { return int(norm(value)*last+.5); }
bool needsReturn(const InsertSlot& s) {
    if(blockOf(s.type)!=Block::drive) return false;
    if(s.labReturn || s.p[157]>0) return true;
    for(int k=60;k<156;k+=3) if(choice(s.p[k],100)%8 && choice(s.p[k+1],100)==60) return true;
    return false;
}
int latency(const float* p,double sr) {
    int n=0;
    for(int k=9;k<37;k+=7) {
        int id=choice(p[k],28);
        n+=(id>=1 && id<=13) || (id>=15 && id<=21);
    }
    return int(std::round(n*(sr>50000?2.1:3.75)));
}
template<class L> int price(const float* p,bool admission=true) {
    constexpr bool filter=L::block==Block::filter,dynamics=L::block==Block::dynamics;
    constexpr int matrix=L::matrix;
    if constexpr(L::block==Block::beat) {
        int total=90,seen=0;
        for(int k=9;k<L::sources;k+=7) {
            int id=choice(p[k],12);
            if((id==5 || id>=11) && (seen & (1<<id))) return 2000;
            total+=L::parts[id]; seen|=1<<id;
        }
        for(int r=matrix;r<matrix+96;r+=3) if(p[r]>=.5) total+=4;
        return total+((Movement::used(p+matrix)&224)?earCost:0);
    }
    if constexpr(L::block==Block::pitch) {
        int total=intone::listens(p)?420:24;
        for(int k=9;k<L::sources;k+=L::stride) {
            int id=choice(p[k],9);
            total+=L::parts[id];
            if(id==3 && choice(p[k+4],4)==3) total+=240;
        }
        for(int r=matrix;r<matrix+96;r+=3) if(p[r]>=.5) total+=4;
        return total+((Movement::used(p+matrix)&224)?earCost:0);
    }
    if constexpr(L::block==Block::modulation) {
        int total=64;
        for(int i=9;i<L::sources;i+=L::stride) {
            int id=choice(p[i],12);
            if(id) total+=L::parts[id]+(choice(p[i+1],2)?96:0);
        }
        for(int r=matrix;r<matrix+96;r+=3) if(p[r]>=.5) total+=4;
        return total+((Movement::used(p+matrix)&224)?earCost:0);
    }
    if constexpr(L::block==Block::space) {
        int total=L::prices[choice(p[4],11)], mask=0;
        for(int i=9;i<49;i+=5) {
            int id=choice(p[i],9);
            if(!id) continue;
            if(mask&(1<<id)) return 1537;
            mask|=1<<id;
            total+=L::parts[id];
        }
        for(int r=matrix;r<matrix+96;r+=3) if(p[r]>=.5) total+=4;
        return total+((Movement::used(p+matrix)&224)?earCost:0);
    }
    if constexpr(L::block==Block::eq || L::block==Block::delay) {
        constexpr bool eq=L::block==Block::eq;
        int total=eq?80:156, slots=0, predict=0, smooth=0;
        if(eq && p[4]>=50) { slots=3; total+=205; }
        for(int i=9;i<L::sources;i+=L::stride) {
            int id=choice(p[i],L::last[i]);
            if(!id) continue;
            ++slots;
            if constexpr(!eq) {
                total+=id==1?84:36;
                if(choice(p[matrix+101+(i-9)/L::stride],6)) total+=36;
            }
            else if(id==12) {total+=predictCost; ++predict;}
            else if(id==13) {total+=smoothCost; ++smooth;}
            else total+=id==6 || id==9 ? 200:120;
        }
        if(eq && (slots>8 || predict>1 || smooth>1)) return 1537;
        if(!eq) for(int j=5;j<9;++j) if(choice(p[j],6)) total+=36;
        for(int r=matrix;r<matrix+96;r+=3) if(p[r]>=.5) total+=4;
        return total+((Movement::used(p+matrix)&224)?earCost:0);
    }
    int mode=choice(p[4],L::last[4]);
    if(dynamics && mode==2) mode=3;
    int total=(dynamics?130+300*(p[matrix+97]>=50):filter?124:204) + 64*std::max(0,mode-1);
    for (int k=9;k<matrix-23;k+=7) {
        int kind = choice(p[k],L::last[k]);
        if (kind) total += dynamics ? 160 : filter ? (kind<=4 ? 106 : 340) : (kind==12 || kind==13 || kind==16 || kind==17) ? 460 : 280;
    }
    for (int r=matrix;r<matrix+96;r+=3) if (p[r]>=.5) total+=4;
    if((admission && !dynamics && p[3]!=50) || (Movement::used(p+matrix,!dynamics)&224)) total+=earCost;
    return total;
}

int cost(int type,const float* p) {
    switch(type) {
#define LAB(id,name,n,base,matrix,block) case INS_##id: return price<name>(p);
#include "LabRegistry.inc"
#undef LAB
    default: return 0;
    }
}

struct Ramp {
    double v=0, step=0;
    void set(double to,bool fresh) {
        if(fresh) v=to;
        step=(to-v)/16;
    }
    double next() { return v+=step; }
};
struct Section {
    Dynamics dynamics;
    isd::Filter filter;
    std::vector<isd::Filter> variants;
    int lastVariant=0;
    // Discrete tap mixes and orders need independent histories during a sweep.
    void configure(int solver,double fc,double q,double sr,bool fresh,double position) {
        using namespace isd;
        switch(solver) {
        case FILTER_CHIP12: lastVariant=6; break;
        case FILTER_LED12: lastVariant=1; break;
        case FILTER_PHASER: lastVariant=5; break;
        case FILTER_BUTTER: lastVariant=3; break;
        case FILTER_SLOPE: lastVariant=4; break;
        default: lastVariant=0;
        }
        shape.set(position*lastVariant,fresh);
        for(int j=0;j<=lastVariant;++j) {
            auto& f=j?variants[j-1]:filter;
            f.set(solver,fc,q,sr,false,fresh?0:16,lastVariant?double(j)/lastVariant:position);
            f.flush();
        }
    }
    std::vector<float> history;
    Over4 over, reference[2];
    Shaper soft;
    Biquad rolloff;
    Drive circuit[2];
    double previous[2]{};
    bool converts() const { return (kind>=1 && kind<=13) || (kind>=15 && kind<=21); }
    Circuits analogue[2];
    Ramp g, res, shape;
    Stereo hold, cabinet;
    double fast=0, last=0, counter=0, sub=0;
    double env=0, phase=0, gain=1, bias=0, amount=0, level=1, mix=1;
    int kind=0, band=0;
    uint32_t dice=1;
    void prepare(double sr,bool filters) {
        if(filters) {
            variants.resize(6);
            int n=isd::XFilter::LINE;
            while(n<sr/20+3) n*=2;
            history.resize(2*n);
            filter.xf.lend(history.data(),n);
            for(auto& a:analogue) a.prepare(sr);
        }
        soft.prepare(sr);
        over.prepare(sr);
        for(auto& o:reference) o.prepare(sr);
    }
    void reset() {
        dynamics={};
        for(auto& f:variants) f.reset();
        filter.reset();
        for (auto& c:circuit) c={};
        soft.reset(); rolloff.reset();
        over.reset();
        for(auto& o:reference) o.reset();
        previous[0]=previous[1]=fast=last=sub=0;
        for (auto& a:analogue) a.reset();

        env = phase = 0;
        hold = cabinet = {};
        counter = 0;
        dice = 1;
    }
    Stereo filtered(Stereo x) {
        if (kind>40) {
            double freq=g.next(),q=res.next(),m=shape.next();
            Stereo y{analogue[0].run(kind,x.l,freq,q,m), analogue[1].run(kind,x.r,freq,q,m)};
            if (std::isfinite(y.l) && std::isfinite(y.r)) return y;
            reset(); return {};
        }
        float l=float(x.l), r=float(x.r);
        filter.tick(l,r);
        if(lastVariant) {
            double pos=std::clamp(shape.next(),0.,double(lastVariant));
            Stereo sum=Stereo{l,r}*std::max(0.,1-pos);
            for(int j=1;j<=lastVariant;++j) {
                auto& f=variants[j-1];
                float a=float(x.l),b=float(x.r);
                f.tick(a,b);
                if(!std::isfinite(a) || !std::isfinite(b)) {f.reset();continue;}
                sum=sum+Stereo{a,b}*std::max(0.,1-std::abs(j-pos));
            }
            if(std::isfinite(l) && std::isfinite(r)) return sum;
        }
        if (!std::isfinite(l) || !std::isfinite(r)) { filter.reset(); return {}; }
        return {l,r};
    }
    Stereo bend(Stereo x,double sr) {
        if (kind==22 || kind==23) return filtered(x);
        if (kind==24) {
            auto low=filtered(x);
            cabinet=(cabinet+(low-cabinet)*(1-s88m::exp(-570/sr))).flush();
            return low-cabinet;
        }
        const double peak=std::max(std::abs(x.l),std::abs(x.r));
        env = clean(env+(peak-env)*std::min(1.,(peak>env?150.:9.)/sr));
        const double d = std::max(0.,amount/48);
        switch (kind) {
        case 14: case 28: { // rate hold and quantisation, with optional stepped transport
            if (counter<=0) {
                counter += (1+int(d*(kind==14?48:9)))*sr/48000;
                const double q = s88m::exp2(15-13*d);
                hold = {std::round(x.l*q)/q,std::round(x.r*q)/q};
            }
            --counter;
            return kind==14 ? hold : blend(x,hold,d);
        }
        case 25:
            fast=clean(fast+(peak-fast)*(peak>fast?1000.:80.)/sr);
            return x*(1+d*std::clamp(fast/(env+.01)-1.,-.8,3.));
        case 26: return x*(1/(1+d*std::max(0.,env-.08)*5));
        case 27: {
            // Toggle on positive crossings, smooth the divider's edges.
            double mono=x.l+x.r;
            if(last<=0 && mono>0) phase=1-phase;
            last=mono;
            sub=clean(sub+((2*phase-1)*env-sub)*800/sr);
            return x+Stereo{1,1}*(d*sub);
        }
        }
        return x;
    }
    Stereo convert(Stereo x,Stereo& dry,double sr) {
        if(kind==1) {
            float io[]={float(x.l),float(x.r)}, y[2], ref[2];
            soft.run(curve::Soft(),io,io,gain,bias,y,ref);
            dry={ref[0],ref[1]};
            const double rest=bias*(27+bias*bias)/(27+9*bias*bias);
            // A neutral stage should not add four dB each time it is repeated.
            const double comp=std::min(1.,1.6/std::sqrt(gain));
            return {rolloff.run(float((y[0]-rest)*comp),0),rolloff.run(float((y[1]-rest)*comp),1)};
        }
        simd::f4 v[4];
        auto in=x;
        if(kind==11) {
            auto noise=[&](){
                dice=1664525u*dice+1013904223u;
                return 1+std::max(0.,amount/48)*(double(dice)/2147483648.-1);
            };
            in={x.l*noise(),x.r*noise()};
        }
        over.up({float(in.l),float(in.r),float(x.l),float(x.r)},v);
        if(kind<15) furnace::bendSteps(v,over.times,previous,kind-1,amount,bias);
        else for(int j=0;j<over.times;j++) for(int c=0;c<2;c++)
            v[j][c]=float(circuit[c].run(kind,v[j][c],gain,bias,1/(sr*over.times)));
        auto y=over.down(v);
        dry={y[2],y[3]};
        return {y[0],y[1]};
    }
    void align(Stereo& matched,Stereo* lanes,int n,int skip) {
        Stereo* p[4]={&matched};
        int used=1;
        for(int j=0;j<n;j++) if(j!=skip) p[used++]=lanes+j;
        for(int j=0;j<used;j+=2) {
            simd::f4 v[4];
            auto a=*p[j],b=p[j+1]?*p[j+1]:Stereo{};
            auto& o=reference[j/2];
            o.up({float(a.l),float(a.r),float(b.l),float(b.r)},v);
            auto y=o.down(v);
            *p[j]={y[0],y[1]};
            if(p[j+1]) *p[j+1]={y[2],y[3]};
        }
    }
};

// Run the actual Surgical sections in short vectors, with the same
// settings as their standalone face. The two adaptive parts are SPL.
struct Spectrum {
    SurgicalEq bank;
    Detector predict,smooth;
    float l[32],r[32],key[32];
    int at=0,n=0;
    bool external=false;
    void prepare(double sr) {
        predict.load(sr,predictCode,predictCost);
        smooth.load(sr,smoothCode,smoothCost);
    }
    void reset() { bank.reset(); predict.reset(); smooth.reset(); }
    void begin(float* a,float* b,const float* side,int frames,double in,int channel) {
        n=frames; at=0; external=side;
        for(int i=0;i<n;i++) {
            double x=clean(a[i])*in,y=clean(b[i])*in;
            l[i]=float(channel>=3?(x+y)*.5:x);
            r[i]=float(channel>=3?(x-y)*.5:y);
            if(channel==1 || channel==3) r[i]=0;
            if(channel==2 || channel==4) l[i]=0;
            if(side) key[i]=float(clean(side[i]));
        }
    }
    void part(int i,const double* v,double sr) {
        if(at) return;
        auto q=v+9+10*i;
        int id=choice(q[0],13);
        if(!id) return;
        if(id>=12) {
            auto& d=id==12?predict:smooth;
            float knobs[mc::NKNOB]={float(q[2]),float(q[4]),float(q[3]),float(100/1.4)};
            if(d.ready) {d.active=true; d.machine.run(l,r,l,r,n,knobs,120,0,0);}
            return;
        }
        float p[10]={float(q[2]+(v[0]-50)*.203795),
            float(50+(q[3]-50)*v[1]*.02),
            float(q[4]-24.719*s88m::log(.25+.0175*v[2])),0,
            float(q[1]),float(q[5]),float(50+(q[6]-50)*v[3]*.02),
            float(q[7]),float(q[8]),float(q[9])};
        bank.section(i,id-1,p,sr,l,r,external?key:nullptr,n);
    }
};
// Gate only the feed. Keep the returning wet signal running independently.
// Hold repeats the available wet history with an overlap at the wrap.
struct Send {
    // The control thread owns creation and deletion. An empty request
    // waits for the release tail before taking the buffer back.
    struct Buffer : History { Buffer* next=nullptr; };
    std::atomic<Buffer*> pending{nullptr}, retired{nullptr};
    bool requested=false;
    History history;
    ~Send() { delete pending.load(); reclaim(); }
    void reclaim() {
        auto p=retired.exchange(nullptr);
        while (p) { auto next=p->next; delete p; p=next; }
    }
    void provision(bool need,double sr) {
        reclaim();
        if (requested==need) return;
        auto p=new Buffer;
        if (need) p->prepare(sr*2.01);
        delete pending.exchange(p);
        requested=need;
    }
    void receive(bool need) {
        if (frozen>0 || !pending.load()) return;
        if (auto p=pending.exchange(nullptr)) {
            // Provision may precede adoption of the matching snapshot.
            if (need==p->data.empty()) {
                Buffer* empty=nullptr;
                if (pending.compare_exchange_strong(empty,p)) return;
            } else if (need==history.data.empty()) {
                history.data.swap(p->data);
                history.valid=history.pos=0;
            }
            p->next=retired.load();
            while (!retired.compare_exchange_weak(p->next,p)) {}
        }
    }
    double gain=-1, env=0, frozen=0;
    int length=0, cursor=0, pulse=0;
    bool high=false;
    double level[256]{};
    bool hold[256]{};
    void reset() {
        history.valid=history.pos=cursor=pulse=length=0;
        gain=-1; env=frozen=0; high=false;
    }
    void read(const FxCtx& c,const float* l,const float* r,int n,double sr) {
        const LabSend normal;
        const auto* slot=c.sendSlot;
        const auto& s=slot ? slot->send : normal;
        receive(s.canHold());
        const auto* notes=s.hears && c.tracks && slot && slot->key>=0 && slot->key<c.trackCount
            ? c.tracks[slot->key] : nullptr;
        int next=0;
        const double threshold=db(s.threshold), fade=250/sr, decay=s88m::exp(-30/sr);
        const int stepSamples=int(sr*15/std::max(30.,c.bpm));
        for (int i=0;i<n;++i) {
            int step=int(std::floor(c.pos16+(i-c.late)*c.inc16));
            auto wrap=[&](int m){return (step%m+m)%m;};
            int mode=s.count ? s.steps[wrap(s.count)] : int(s.mode+.5f);
            double input=std::max(std::abs(l[i]),std::abs(r[i]));
            double key=c.side ? std::abs(c.side[i]) : input;
            env=std::max(env*decay,s.hears ? key : input);
            if (notes) {
                while (next<notes->n && notes->now[next].at<=c.struckFrom+i) {
                    const auto& hit=notes->now[next++];
                    if (hit.at==c.struckFrom+i && (slot->keyPad<0 || hit.pad==slot->keyPad))
                        pulse=stepSamples;
                }
            } else {
                if (!high && env>=threshold) { high=true; pulse=stepSamples; }
                if (env<threshold*.5) high=false;
            }
            bool trigger=s.hears ? pulse>0 : (s.pattern>>wrap(s.length))&1;
            if (pulse) --pulse;
            bool open=mode==0 || (mode==1 && env>=threshold) || (mode==2 && trigger);
            hold[i]=mode==3;
            // A new live echo or room must not store a step for later playback.
            if (gain<0) gain=open && !c.labJoining;
            gain=std::clamp(gain+(open?fade:-fade),0.,1.);
            level[i]=gain;
        }
    }
    Stereo repeat(Stereo x,int i,double sr,double bpm) {
        if (history.data.empty()) return x;
        // A live first press starts recording the sounding tank while
        // the feed closes. Never splice into unwritten frames.
        if (frozen==0 && (!hold[i] || history.valid<int(sr*.04))) {
            if (history.valid || x.l!=0 || x.r!=0) history.push(x);
            return x;
        }
        const int overlap=std::min(int(sr*.008),history.valid/3);
        if (frozen==0) {
            const int beat=int(sr*60/std::max(30.,bpm));
            const int available=history.valid-overlap;
            length=available>=beat ? available/beat*beat : available;
            cursor=0;
        }
        Stereo y=history.read(length-cursor);
        if (cursor>=length-overlap)
            y=blend(y,history.read(2*length-cursor),double(cursor-length+overlap)/overlap);
        if (++cursor>=length) cursor=0;
        frozen=std::clamp(frozen+(hold[i]?100.:-1.5)/sr,0.,1.);
        return blend(x,y,frozen*frozen*(3-2*frozen));
    }
};
struct Empty {};
template<class Layout> struct Host final : fxl::Fx {
    static constexpr bool filter=Layout::block==Block::filter, drive=Layout::block==Block::drive;
    static constexpr bool dynamics=Layout::block==Block::dynamics;
    static constexpr bool freq=Layout::block==Block::eq, taps=Layout::block==Block::delay;
    static constexpr bool pitch=Layout::block==Block::pitch;
    std::conditional_t<pitch,Choir,Empty> choir;
    static constexpr bool cutsBeat=Layout::block==Block::beat;
    std::conditional_t<cutsBeat,Beat,Empty> cutsBeatPath;
    TapGrSink* meter=nullptr;
    int offset=0;
    bool engaged=false;
    float reduction() const override { return compression; }
    float compression=0;
    void setTapSink(TapGrSink* sink,int at) override {
        meter=sink; offset=at;
        if constexpr(pitch) choir.sink=sink;
    }
    static constexpr bool mod=Layout::block==Block::modulation;
    std::conditional_t<mod,Motion,Empty> motion;
    static constexpr bool space=Layout::block==Block::space;
    std::conditional_t<space || taps,Send,Empty> send;
    std::conditional_t<space,Space<Layout>,Empty> hall;
    const FxCtx* context=nullptr;
    static constexpr bool follows=filter || drive;
    std::conditional_t<freq,Spectrum,Empty> eq;
    std::conditional_t<taps,TapBank,Empty> echoes;
    Detector detector;
    Ceiling ceiling;
    bool linked=false;
    int recall=0;
    bool keyed=false;
    double key=0, beat=0, high=0;
    static constexpr int count = Layout::count, sources = Layout::sources, matrix = Layout::matrix;
    static constexpr int extra=matrix+96, size=std::size(Layout::defaults);
    Section stages[cutsBeat || pitch || mod || space || freq || taps ? 1 : count];
    Return loop;
    std::atomic<Return*> incoming{nullptr}, retired{nullptr};
    bool requested=false;
    ~Host() override { delete incoming.load(); reclaim(); }
    void reclaim() override {
        if constexpr(space || taps) send.reclaim();
        if constexpr(space) hall.reclaim();
        auto p=retired.exchange(nullptr);
        while(p) {auto next=p->older;delete p;p=next;}
    }
    void receive() override {
        if(auto next=incoming.exchange(nullptr)) {
            loop.ring.swap(next->ring);
            loop.reset();
            next->older=retired.load();
            while(!retired.compare_exchange_weak(next->older,next)) {}
        }
    }
    bool provided(const InsertSlot& slot) const override {
        if constexpr(space || taps) if (slot.send.canHold() && !send.requested) return false;
        if constexpr(space) return hall.provided(slot);
        return requested==needsReturn(slot);
    }
    void provision(const InsertSlot& slot) override {

        if constexpr(space || taps) send.provision(slot.send.canHold(),sr);
        if constexpr(space) hall.provision(slot);

        if constexpr(!drive) return;
        reclaim();
        bool need=lab::needsReturn(slot);
        if(requested==need) return;
        auto next=new Return;
        if(need) next->prepare(sr);
        delete incoming.exchange(next);
        requested=need;
    }
    Even match;
    int channel=0;
    float calibration[sources]{};
    float inputTrim=0;
    float shift=0, shifts[256]{};
    const float* mixOffset() const override { return shifts; }
    bool waiting() const override {
        if constexpr(space || taps) if (send.frozen>0) return true;
        if constexpr(cutsBeat) return cutsBeatPath.tail>0;
        if constexpr(space) return hall.tail>0 || hall.frozen;
        if constexpr(taps) return echoes.tail>0;
        return loop.tail>0;
    }
    void effective(float* p,int n) const override {
        if constexpr(cutsBeat || pitch || mod || space || freq || taps) if(n==size && !fresh)
            for(int k=0;k<matrix;k++) if(!Layout::discrete[k]) p[k]=float(v[k]);
        if constexpr(taps) if(n==size && !fresh)
            for(int k=0;k<3;++k) p[extra+2+k]=float(v[matrix+k]);
    }
    int meters(float* m) const override {
        // Effective front controls and the local offsets after all modulation.
        for (int k=0;k<4;++k) m[k]=float(v[k]);
        for (int i=0;i<std::min(count,4);++i) {
            m[4+2*i]=float(v[11+Layout::stride*i]);
            m[5+2*i]=float(v[12+Layout::stride*i]);
        }
        if constexpr(freq) for(int i=0;i<8;i++) m[4+i]=eq.bank.move(i);
        m[12]=float(movement.src[7]); m[13]=float(match.gain);
        if constexpr(mod) {
            m[4]=float(motion.turn);
            for(int i=0;i<count;i++) {
                const auto& part=motion.parts[i];
                // Both bearings in one exact 24-bit integer.
                m[5+i]=float(int(part.angle[0]*4096)*4096+int(part.angle[1]*4096));
            }
        }
        if constexpr(pitch) choir.meters(m+4);
        m[14]=float(channel); m[15]=count;
        if constexpr(cutsBeat) cutsBeatPath.meters(m);
        return 16;
    }
    double sr=48000, v[matrix+3]{}, g[3]{}, peak=0, in=1, out=1, balance=0, tone=1, corner=0;
    Ramp cuts[3];
    bool converted=false;
    int mode=0, order[count]{}, left=0;
    float saved[size]{}, dry[2][256]{};
    bool fresh=true, pending=false, safe=false, parked=false;
    int quiet=0;
    Tree wetTree, dryTree;
    Movement movement;
    Change fade;
    Dry direct;
    double feed=1;
    int warm=0;
    Stereo original, wet, matched, lanes[4], pre, post, dc;
    void prepare(double rate) override {
        sr=rate;
        if constexpr(pitch) choir.prepare(sr);
        if constexpr(cutsBeat) cutsBeatPath.prepare(sr);
        if constexpr(mod) motion.prepare(sr,Layout::poles);

        if constexpr(space) hall.prepare(sr);
        if constexpr(freq) eq.prepare(sr);
        if constexpr(taps) echoes.prepare(sr);
        match.prepare(sr);
        detector.prepare(sr);
        receive(); // preparation is exclusive, including a pending Return
        if (!loop.ring.empty()) loop.prepare(sr);
        for(auto& s:stages) s.prepare(sr,filter);
        corner = 1-s88m::exp(-6283.185307/sr);
        high=1-s88m::exp(-31415.92654/sr);
        if constexpr(dynamics) TruePeak::taps();
        if (drive) furnace::shape(furnace::GLASS,1,0,0); // initialise the shared table off audio
        reset();
    }
    void clear(bool samePath=false) {
        if constexpr(pitch) choir.reset();
        if constexpr(cutsBeat) cutsBeatPath.reset();
        engaged=false; compression=0;
        if constexpr(mod) motion.reset();
        if constexpr(space) hall.reset();
        if constexpr(freq) eq.reset();
        if constexpr(taps) echoes.reset(samePath);
        detector.reset();
        loop.reset(); match.reset(); ceiling={};
        wetTree={};
        if(!samePath) dryTree={};
        pre = post = dc = {}; movement={}; peak=0;
        for (auto& s:stages) s.reset();
    }
    void reset() override {
        clear();
        if constexpr(space || taps) send.reset();
        quiet=0; parked=false; fresh=true; pending=false; left=0; peak=0; movement={}; fade={}; direct={}; warm=0;
    }
    void missed() override { reset(); }
    const float* lateDry(int c) const override { return dry[c]; }
    double estimate(const float* p) const {
        const double input=db((p[sources+18]-50)*.48);
        if constexpr(dynamics) return 1;
        Even::Profile profiles[4];
        if constexpr(filter) {
            // Compensate only the push into the soft clipper. Closing a
            // filter must always remove energy, even when Even is enabled.
            const double push=input*db(p[2]*.24);
            if (push<=1) return 1/push;
            profiles[0].start(1,push);
            for (auto& x:profiles[0].samples) x=s88m::tanh(x);
            return std::sqrt(profiles[0].ref/profiles[0].power());
        }
        // Equal energy per octave. Split power follows the active cuts,
        // with the same minimum spacing as the audio crossover.
        double lo=20;
        for (int i=0;i<std::max(1,mode);++i) {
            double hi=20000;
            if (i<mode-1) hi=i==0 ? scale(p[5],30,3000)
                : std::max(lo*1.259921,i==1 ? scale(p[7],100,8100) : scale(p[8],300,16000));
            profiles[i].start(s88m::log(hi/lo)/s88m::log(1000.),input);
            lo=hi;
        }
        if (mode==1) profiles[1]=profiles[0];
        const double bite=(p[2]-50)*.02;
        for (int i=0;i<count;++i) {
            const auto& s=stages[order[i]];
            if (!s.converts()) continue;
            const float* q=p+9+7*order[i];
            const double weight=norm(q[4]);
            const double amount=std::clamp(q[2]*.48+weight*(p[0]*.48-12),-12.,48.);
            const double bias=std::clamp((q[3]-50)*.02+.45*bite*std::abs(bite)*weight,-1.,1.);
            profiles[mode==1 ? i%2 : s.band].bend(s.kind,amount,bias,norm(q[5]));
        }
        if (mode==1) for (int i=0;i<32;++i)
            profiles[0].samples[i]+=(profiles[1].samples[i]-profiles[0].samples[i])*norm(p[6]);
        double ref=0, wetPower=0;
        for (int i=0;i<std::max(1,mode);++i) {
            ref+=profiles[i].ref;
            wetPower+=profiles[i].power();
        }
        return wetPower>1e-12 ? std::sqrt(ref/wetPower) : 1;
    }
    void control(const float* p,bool held,const Movement::Time& time) {
        float modulators[18];
        for (int i=0;i<18;++i) modulators[i]=fresh ? p[sources+i] : float(v[sources+i]);
        const int used=Movement::used(p+matrix,follows);
        movement.tick(modulators,sr,peak,held || peak>.025,used | (follows && p[3]!=50 ? 128:0),&time);
        peak=0;
        double target[matrix+3]{};
        std::copy_n(p,matrix,target);
        // Destination codes after Order refer to the appended continuous fields.
        if constexpr(drive) { target[matrix]=p[extra+1]; target[matrix+1]=p[extra+2]; }
        if constexpr(dynamics) target[matrix+1]=p[extra+2];
        if constexpr(taps) std::copy_n(p+extra+2,3,target+matrix);
        constexpr int destinations=matrix+(filter?0:taps?3:2);
        shift=used?float(movement.route(p+matrix,target,destinations,Layout::discrete,matrix)):0;
        const double slew=1-s88m::exp(-16/(.01*sr));
        for (int k=0;k<destinations;++k)
            v[k] = fresh || (taps && (!k || (k>=11 && k<sources && (k-11)%5==0))) || std::abs(v[k]-target[k])<1e-9 || (k<matrix && Layout::discrete[k]) ? target[k] : v[k]+(target[k]-v[k])*slew;
        mode=cutsBeat || pitch || mod || space || freq || taps ? 0 : choice(v[4],Layout::last[4]);
        if constexpr(dynamics) {
            if(mode==2) mode=3;
            linked=p[extra+1]>=50;
            ceiling.top=db(.12*v[matrix+1]-12);
            ceiling.release=1-s88m::exp(-10/sr);
        }
        balance=norm(v[6]);
        in=db((v[sources+18]-50)*.48);
        out=db((v[sources+19]-50)*.36);
        safe=v[sources+20]>=50;

        channel=choice(p[extra],4);
        if constexpr(drive) loop.tune(sr,scale(v[matrix+1],1,1000),v[matrix],p[extra+3]>=50);
        if constexpr(cutsBeat || pitch || mod || space || freq || taps) {
            constexpr int many=taps?4:8;
            int perm=choice(v[matrix-1],Layout::last[matrix-1]);
            for(int i=0;i<many;i++) order[i]=i;
            for(int i=0;i<many;i++) {
                std::swap(order[i],order[i+perm%(many-i)]);
                perm/=many-i;
            }
            if constexpr(pitch) choir.set(v,p,order);
            if constexpr(cutsBeat) cutsBeatPath.set(v,p,order);
            if constexpr(mod) motion.set(v,p,fresh,time,fade.wet);
            if constexpr(space) hall.set(v,std::max(1.,time.bpm));
            if constexpr(taps) echoes.set(v,p+extra,std::max(1.,time.bpm),order,v+matrix);
            if constexpr(freq) if(v[4]>=50) {
                double f=scale(v[8],100,800)*s88m::exp2((v[0]-50)/50);
                for(int i=0;i<2;i++,f*=8) g[i]=s88m::tan(3.14159265*std::min(.45,f/sr));
            }
            fresh=false;
            return;
        }
        const double follow=movement.src[7]*(v[3]-50)/50;
        if (filter) in*=db(v[2]*.24);
        else tone=db((v[1]-50)*.18);
        double hz=scale(v[5],30,3000);
        for (int i=0;i<mode-1;++i) {
            if (i) hz=std::max(hz*1.259921, i==1 ? scale(v[7],100,8100) : scale(v[8],300,16000));
            cuts[i].set(s88m::tan(3.141592653589793*std::min(.45,hz/sr)),fresh);
        }
        converted=false;
        int perm=choice(v[matrix-1],Layout::last[matrix-1]);
        for (int i=0;i<count;++i) order[i]=i;
        for (int i=0;i<count;++i) {
            const int j=i+perm%(count-i);
            std::swap(order[i],order[j]);
            perm/=count-i;
            auto& s=stages[i];
            const double* q=v+9+7*i;
            s.kind=choice(q[0],Layout::last[9+7*i]);
            if (!s.kind) continue;
            s.band=std::min(std::max(0,mode-1),choice(q[1],Layout::last[10+7*i]));
            s.mix=norm(q[5]);
            s.level=db((q[6]-50)*.36);
            if constexpr(dynamics) s.dynamics.set(v,q,sr);
            else if constexpr(filter) {
                const double fc=scale(v[0],20,20000)*s88m::exp2((q[2]-50)/6+follow*4);
                const int solver=Layout::solver[s.kind];
                double res=norm(v[1]+2*(q[3]-50)),shape=norm(q[4]);
                if (solver>40) {
                    // The two Built radiators take Hz and perform their own prewarp.
                    s.res.set(res,fresh); s.shape.set(shape,fresh);
                    s.g.set(solver==55 || solver==56 ? std::clamp(fc,20.,sr*.42)
                        : s88m::tan(3.141592653589793*std::clamp(fc/sr,.0001,.42)),fresh);
                } else s.configure(solver,std::clamp(fc,20.,.45*sr),res,sr,fresh,shape);
                s.filter.flush();
            } else {
                const double weight=norm(q[4]), bite=(v[2]-50)/50;
                s.amount=std::clamp(q[2]*.48+weight*(v[0]*.48-12+follow*12),-12.,48.);
                s.bias=std::clamp((q[3]-50)/50+.45*bite*std::abs(bite)*weight,-1.,1.);
                s.gain=db(s.amount);
                if(s.kind==1) {
                    s.soft.flush();
                    s.rolloff.lowpass(800+160*v[1],.7,sr);
                    tone=1;
                }
                if(s.converts()) {
                    converted=true;
                    s.over.flush();
                    for(auto& o:s.reference) o.flush();
                }
                s.filter.flush();
                if (s.kind>=22 && s.kind<=24)
                    s.filter.set(s.kind==23 ? isd::FILTER_HIGH : isd::FILTER_LP12,
                        std::min(.45*sr,scale(q[2],40,19200)),.3,sr,false,fresh?0:16);
            }
        }
        if (fresh || inputTrim!=p[sources+18] || !std::equal(p,p+sources,calibration)) {
            inputTrim=p[sources+18];
            std::copy_n(p,sources,calibration);
            match.target=p[sources+21]>=50 ? std::clamp(estimate(p),.251188643,3.981071706) : 1;
            if (fresh) match.gain=match.target;
        }
        fresh=false;
    }
    void input() {
        matched=original;
        wet=original*in;
        if constexpr(space || taps) wet=wet*feed;
        if (channel==1 || channel==3) wet.r=0;
        if (channel==2 || channel==4) wet.l=0;
        if constexpr(drive) {
            pre=(pre+(wet-pre)*corner).flush();
            wet=pre+(wet-pre)*tone;
        } else if (filter && in>1) {
            wet={s88m::tanh(wet.l),s88m::tanh(wet.r)};
        }
        if (mode==1) lanes[0]=lanes[1]=wet;
    }
    void split() {
        for(int j=0;j<mode-1;j++) g[j]=cuts[j].next();
        Stereo d[4];
        wetTree.run(wet,g,mode-1,lanes);
        dryTree.run(original,g,mode-1,d);
        matched=d[0];
        for (int i=1;i<mode;++i) matched=matched+d[i];
    }
    void reflections() { hall.reflections(order); }
    void tank() { wet=hall.tank(*context); }
    void part(int i) {
        if constexpr(cutsBeat) return cutsBeatPath.part(order[i],wet);
        if constexpr(pitch) return choir.part(order[i],wet);
        if constexpr(mod) return motion.part(order[i],wet,matched);
        if constexpr(space) {wet=hall.treat(order[i],wet,key); return;}
        if constexpr(freq) return eq.part(order[i],v,sr);
        if constexpr(taps) return echoes.add(i,beat);
        Section& s=stages[order[i]];
        if (!s.kind) return;
        Stereo& x=mode==0 ? wet : lanes[mode==1 ? i%2 : s.band];

        Stereo y;
        if constexpr(dynamics) y=s.dynamics.run(s.kind,x,key,beat,high,keyed);
        else if (filter) y=s.filtered(x);
        else if(s.converts()) {
            y=s.convert(x,x,sr);
            s.align(matched,lanes,mode?std::max(2,mode):0,mode==1?i%2:s.band);
        } else y=s.bend(x,sr);
        x=blend(x,y*s.level,s.mix);
    }
    void sum() { wet=lanes[0]; for (int i=1;i<mode;++i) wet=wet+lanes[i]; }
    void parallel() { wet=blend(lanes[0],lanes[1],balance); }
    void output() {
        if constexpr(mod) {
            motion.finish(wet);
            motion.turn+=motion.step;
            motion.turn-=std::floor(motion.turn);
        }
        if constexpr(cutsBeat) cutsBeatPath.finish(wet);
        if constexpr(space) wet=hall.finish(wet,original);
        if constexpr(taps) wet=echoes.finish(wet,key,beat);
        if constexpr(freq) {
            wet={eq.l[eq.at],eq.r[eq.at]}; ++eq.at;
            if(v[4]>=50) {
                wetTree.run(wet,g,2,lanes);
                Stereo d[4];
                dryTree.run(original,g,2,d);
                matched=d[0]+d[1]+d[2];
                wet={};
                for(int i=0;i<3;i++) wet=wet+lanes[i]*std::max(0.,1+(v[5+i]-50)*v[1]*.0004);
            }
        }
        if constexpr(drive) {
            if(converted) {
                dc=(dc+(wet-dc)*(31.41592654/sr)).flush();
                wet=wet-dc;
            }
            post=(post+(wet-post)*corner).flush();
            wet=post+(wet-post)*(.2+.8/tone);
        }
        if constexpr(drive) wet=loop.run(wet);
        wet=wet*match.run();
        wet=wet*out;
        auto limit=[&](double x) {
            x=clean(x);
            if (!safe || std::abs(x)<=.8) return std::clamp(x,-8.,8.);
            return std::copysign(.8+.2*s88m::tanh(5*(std::abs(x)-.8)),x);
        };

        if (channel==1 || channel==3) wet.r=matched.r;
        if (channel==2 || channel==4) wet.l=matched.l;
        if (channel>=3) {
            auto decode=[](Stereo x) -> Stereo { return {x.l+x.r,x.l-x.r}; };
            wet=decode(wet); matched=decode(matched);
        }
        wet={limit(wet.l),limit(wet.r)};
    }
    void process(const float* p,float* l,float* r,float* yl,float* yr,int n,const FxCtx& c) override {
        if(n>256) {
            for(int j=0;j<n;j+=256) {
                FxCtx part=c;
                part.pos16+=j*c.inc16;
                part.struckFrom+=j;
                if(part.side) part.side+=j;
                if(part.waveOwner) for(int w=0;w<4;++w) part.waveTurns[w]+=j*part.waveHz[w]/sr;
                process(p,l+j,r+j,yl+j,yr+j,std::min(256,n-j),part);
            }
            return;
        }
        if constexpr(drive) receive();
        // A retiring insert finishes on its last sounding plan.
        if(!p) p=saved;
        // A resting insert with no clocks, gates or key can skip the
        // control loop too. Wake on the first nonzero frame in any block.
        if constexpr(space || taps) send.read(c,l,r,n,sr);
        int span=0;
        if constexpr(pitch) choir.begin(n);
        if constexpr(cutsBeat) cutsBeatPath.begin(c,n,l,r);
        if(fresh && !space
           && !c.side && !c.held && !Movement::used(p+matrix)) {
            while(span<n && l[span] == 0 && r[span] == 0) ++span;
            if(span) for(float* dst:{yl,yr,dry[0],dry[1],shifts}) std::fill_n(dst,span,0.f);
            if(span==n) return;
            // Keep the first partial detector window aligned with Surgical EQ.
            if constexpr(freq) span=0;
        }
        // Price the published connections here. Touch/Follow may already
        // carry CV or automation, so its instantaneous value cannot reject them.
        if (price<Layout>(p,false)>1536) p=mod && !fresh?saved:Layout::defaults;
        const int delay=drive ? latency(p,sr) : dynamics && p[extra+1]>=50 ? 32:0;
        pending=!fresh && p!=saved && c.labRecall!=recall;
        for (int k=0;k<size;++k) {
            if (!fresh && !(dynamics && k==matrix-2) && Layout::discrete[k] && choice(saved[k],Layout::last[k])!=choice(p[k],Layout::last[k])) pending=true;
        }
        // The readers glide independently. Changing colour or writer
        // leaves the recording in place, including on preset recall.
        if constexpr(taps) pending=!fresh && choice(saved[extra],4)!=choice(p[extra],4);
        if (!pending && p!=saved) std::copy_n(p,size,saved);
        float bandL[256],bandR[256];
        int bandEnd=span, eqEnd=span;
        bool listening=false;
        for (int i=span;i<n;++i) {
            if(warm) --warm;
            else if (fade.advance(pending,sr)) {
                bool same=choice(p[4],Layout::last[4])==choice(saved[4],Layout::last[4]) &&
                          choice(p[extra],4)==channel && c.labRecall==recall;
                // Parts own their history by letter. Only a change of
                // processor, channel encoding or preset starts a new path.
                if(!pitch && !cutsBeat && !(mod && same)) clear(taps || same);
                eqEnd=i;
                warm=delay;
                bandEnd=i;
                std::copy_n(p,size,saved);
                pending=false; fresh=true; left=0;
            }
            if(i==bandEnd) {
                listening=(follows && saved[3]!=50) || (Movement::used(saved+matrix,follows)&224);
                // Never run a detector past a plan boundary.
                bandEnd=pending ? i+1:n;
                if(listening) {
                    for(int j=i;j<bandEnd;j++) {
                        bandL[j]=float(clean(c.side?c.side[j]:l[j]));
                        bandR[j]=float(clean(c.side?c.side[j]:r[j]));
                    }
                    detector.run(bandL+i,bandR+i,bandEnd-i);
                } else detector.reset();
            }
            original=Stereo{l[i],r[i]}.flush();
            auto through=direct.run(float(original.l),float(original.r),delay);
            double pos=c.pos16+(i-c.late)*c.inc16;
            beat=.25*(c.grid?c.grid->place(pos):pos);
            if (!left) {
                if(!pending) recall=c.labRecall;
                Movement::Time time{c.labClock,c.waveOwner?c.waveTurns:nullptr,c.waveHz,beat,
                    beat*60/std::max(1.,c.bpm),c.bpm,(i-c.late)/sr,c.running};
                control(saved,c.held,time); left=16;
            }
            --left; shifts[i]=shift;
            if (channel>=3) original={(original.l+original.r)*.5,(original.l-original.r)*.5};
            const double heard=c.side ? std::abs(clean(c.side[i])) :
                std::max(channel==2 || channel==4 ? 0.:std::abs(original.l),
                         channel==1 || channel==3 ? 0.:std::abs(original.r));
            key=heard; keyed=c.side!=nullptr;
            if(listening) {
                Stereo band{bandL[i],bandR[i]};
                if(!c.side && channel>=3) band={(band.l+band.r)*.5,(band.l-band.r)*.5};
                if(!c.side && (channel==1 || channel==3)) band.r=0;
                if(!c.side && (channel==2 || channel==4)) band.l=0;
                peak=std::max({peak,std::abs(band.l),std::abs(band.r)});
            }
            if constexpr(space) if(i==eqEnd) {
                context=&c;
                // Preserve the original send's block boundary on waking.
                eqEnd=std::min(i+left+1,n);
                hall.n=eqEnd-i; hall.at=0;
                for(int j=0;j<hall.n;j++) {
                    double x=clean(l[i+j])*send.level[i+j];
                    double y=clean(r[i+j])*send.level[i+j];
                    hall.a[j]=float(in*(channel==2 || channel==4?0:channel>=3?(x+y)*.5:x));
                    hall.b[j]=float(in*(channel==1 || channel==3?0:channel>=3?(x-y)*.5:y));
                }
            }
            if constexpr(freq) if(i==eqEnd) {
                // The original Surgical detector integrates 32 frames.
                // A routed section also follows the 16-frame control tick.
                eqEnd=std::min(i+(Movement::used(saved+matrix)?left+1:32),n);
                eq.begin(l+i,r+i,c.side?c.side+i:nullptr,eqEnd-i,in,channel);
            }
            if constexpr(pitch) {
                original=choir.push(original,c,i,in);
                through=channel>=3 ? Stereo{original.l+original.r,original.l-original.r} : original;
                if(l[i] != 0 || r[i] != 0) quiet=0;
            }
            if constexpr(cutsBeat) cutsBeatPath.push(i,original*in);
            if constexpr(space || taps) feed=send.level[i];
            Layout::play(dynamics && mode==3 ? 2 : mode,*this);
            if constexpr(pitch) {
                choir.tell(i);
                if(std::abs(wet.l)+std::abs(wet.r)<1e-18) wet={};
            }
            if constexpr(dynamics) if(linked) ceiling.run(wet,matched);
            if constexpr(dynamics) {
                float gr[3]{};
                for(auto& s:stages) if(s.kind) {
                    double gain=s.kind==2?db(s.dynamics.reduction):s.dynamics.gain;
                    gr[mode>=2?s.band:0]+=TapGrSink::mixedDb(float(gain),float(s.mix));
                }
                if(linked) gr[0]+=TapGrSink::mixedDb(float(ceiling.gain),1);
                compression=-std::min({0.f,gr[0],gr[1],gr[2]});
                if(meter) {
                if(mode>=2) meter->pushSample3(gr[0],gr[1],gr[2]);
                else meter->pushSample1(gr[0]);
                bool hit=gr[0]<-.2f;
                if(hit && !engaged) meter->pushHit(offset+i,1);
                engaged=hit;
                }
            }
            // Both sides of Mix cross the same continuously fed dry line.
            // A cleared converter or ceiling is inaudible until it fills.
            // A quick reversal can end the dip before PDC returns.
            if constexpr(mod) {
                auto shiftDry=motion.correction(through-matched,fade.wet);
                matched=blend(through,matched,fade.wet)+shiftDry;
                wet=blend(through,wet,fade.wet)+shiftDry;
            } else if(fade.wet<1 || (dynamics && (direct.left || direct.delay!=delay))) {
                // Where the reference is a pure delay, fade only the
                // processing difference. Unity then follows PDC exactly.
                if(dynamics && mode<2 && !safe) {
                    wet=through+(wet-matched)*fade.wet;
                    matched=through;
                } else {
                    matched=blend(through,matched,fade.wet);
                    if(safe) {
                        through.l=std::clamp(through.l,-1.,1.);
                        through.r=std::clamp(through.r,-1.,1.);
                    }
                    wet=blend(space || taps?Stereo{}:through,wet,fade.wet);
                }
            }
            if constexpr(space || taps) wet=send.repeat(wet,i,sr,c.bpm);
            yl[i]=float(wet.l); yr[i]=float(wet.r);
            dry[0][i]=float(matched.l); dry[1][i]=float(matched.r);
            // Do not discard an unheard comb or an active Return. Count
            // exact silence, since a ringing filter can cross zero.
            if(original.l == 0 && original.r == 0 && wet.l == 0 && wet.r == 0 && matched.l == 0 && matched.r == 0
               && !c.side && !c.held && !pending && !waiting()) {
                if(++quiet>=int(sr) && !left) {
                    quiet=0;
                    if(!Movement::used(saved+matrix)) {
                        // The send has already reset its network after 0.5 s.
                        // Keep that phase parked until the next sounding block.
                        if constexpr(space) if(hall.asleep) continue;
                        reset();
                        if constexpr(mod) parked=true;
                        while(i+1<n && l[i+1] == 0 && r[i+1] == 0) {
                            ++i; yl[i]=yr[i]=dry[0][i]=dry[1][i]=shifts[i]=0;
                        }
                        eqEnd=bandEnd=i+1;
                    }
                }
            } else quiet=0;
        }
    }
};
static_assert(sizeof(Host<Fuzzlab>) <= 96*1024 && sizeof(Host<Filterlab>) <= 96*1024,
              "Update the reservation in Reckon.cpp");
}
namespace s88::fxl {
std::unique_ptr<Fx> makeLab(int type) {
    switch(type) {
#define LAB(id,name,n,price,matrix,block) case INS_##id: return std::make_unique<lab::Host<lab::name>>();
#include "LabRegistry.inc"
#undef LAB
    default: return {};
    }
}
}
