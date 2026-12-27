// The stereo host for the paths in ui/spl/libraries/labs. All storage is prepared
// with the insert. The musical order is compiled into LabPaths.inc by spl:index.
#include "LabBlocks.h"
#include "Filter.h"
#include "LabFilters.h"
#include "LabDrive.h"
#include "Furnace.h"
#include <array>

namespace s88::lab {
#include "LabPaths.inc"
static_assert(std::size(Fuzzlab::defaults)==160 && std::size(Filterlab::defaults)==143);
float start(int type,int q) {
    if (q<0 || q>=insertKnobs(type)) return 50;
    return type==INS_FILTERLAB ? Filterlab::defaults[q] : Fuzzlab::defaults[q];
}
bool steps(int type,int q) {
    if (q<0 || q>=insertKnobs(type)) return false;
    return type==INS_FILTERLAB ? Filterlab::discrete[q] : Fuzzlab::discrete[q];
}
int choice(double value,int last) { return int(norm(value)*last+.5); }
int cost(int type,const float* p) {
    bool filter = type==INS_FILTERLAB;
    int matrix = filter ? Filterlab::matrix : Fuzzlab::matrix;
    int mode = choice(p[4],filter?2:4);
    int total = (filter?124:204) + 64*std::max(0,mode-1);
    for (int k=9;k<matrix-23;k+=7) {
        int kind = choice(p[k],filter?int(std::size(Filterlab::solver))-1:28);
        if (kind) total += filter ? (kind<=4 ? 106 : 340) : (kind==12 || kind==13 || kind==16 || kind==17) ? 460 : 280;
    }
    for (int r=matrix;r<matrix+96;r+=3) if (p[r]>=.5) total+=4;
    return total;
}

struct Section {
    isd::Filter filter;
    float history[2*isd::XFilter::LINE]{};
    Near near[2];
    Drive circuit[2];
    Match alignment[5]; // blended input, other lanes, matched dry
    bool converts() const { return (kind>=1 && kind<=13) || (kind>=15 && kind<=21); }
    Circuits analogue[2];
    double g=0, res=0, shape=0;
    Stereo hold, dc;
    double env=0, phase=0, gain=1, bias=0, amount=0, level=1, mix=1;
    int kind=0, band=0, counter=0;
    uint32_t dice=1;
    Section() { filter.xf.lend(history); }
    void reset() {
        filter.reset();
        for (auto& c:circuit) c={};
        for (auto& m:alignment) m={};
        for (auto& n:near) n.calm();
        for (auto& a:analogue) a.reset();

        env = phase = 0;
        hold = dc = {};
        counter = 0;
        dice = 1;
    }
    Stereo filtered(Stereo x) {
        if (kind>40) {
            Stereo y{analogue[0].run(kind,x.l,g,res,shape), analogue[1].run(kind,x.r,g,res,shape)};
            if (std::isfinite(y.l) && std::isfinite(y.r)) return y;
            reset(); return {};
        }
        float l=float(x.l), r=float(x.r);
        filter.tick(l,r);
        if (!std::isfinite(l) || !std::isfinite(r)) { filter.reset(); return {}; }
        return {l,r};
    }
    Stereo bend(Stereo x,double sr) {
        if (kind==22 || kind==23 || kind==24) return filtered(x);
        const double peak=std::max(std::abs(x.l),std::abs(x.r));
        env = clean(env+(peak-env)*std::min(1.,(peak>env?150.:9.)/sr));
        const double d = std::max(0.,amount/48);
        switch (kind) {
        case 14: case 28: { // rate hold and quantisation, with optional stepped transport
            if (--counter<=0) {
                counter = 1+int(d*(kind==14?48:9));
                const double q = s88m::exp2(15-13*d);
                hold = {std::round(x.l*q)/q,std::round(x.r*q)/q};
            }
            return kind==14 ? hold : blend(x,hold,d);
        }
        case 25: return x*(1+d*std::clamp(peak/(env+.01)-1.,-.8,3.));
        case 26: return x*(1/(1+d*std::max(0.,env-.08)*5));
        case 27:
            phase += 55/sr;
            phase -= std::floor(phase);
            return x+Stereo{1,1}*(d*env*s88m::sin(6.283185307179586*phase));
        }
        auto one=[&](int ch,double v) {
            if (kind>=15) return near[ch].circuit(v,[&](double sample) {
                return circuit[ch].run(kind,sample,gain,bias,.25/sr);
            });
            if (kind==11) {
                dice=1664525u*dice+1013904223u;
                v*=1+d*(double(dice)/2147483648.-1);
            }
            return furnace::nearBend(near[ch],kind-1,amount,bias,v);
        };
        Stereo y{one(0,x.l),one(1,x.r)};
        dc=(dc+(y-dc)*(31.41592654/sr)).flush();
        return y-dc;
    }
};

template<class Layout> struct Host final : fxl::Fx {
    static constexpr bool filter = std::is_same_v<Layout,Filterlab>;
    static constexpr int count = filter ? 2 : 4, sources = Layout::sources, matrix = Layout::matrix;
    static constexpr int extra=matrix+96, size=std::size(Layout::defaults);
    Section stages[count];
    Return loop;
    Even match;
    int channel=0;
    float calibration[sources]{};
    float inputTrim=0;
    float shift=0, shifts[256]{};
    const float* mixOffset() const override { return shifts; }
    bool waiting() const override { return loop.tail>0; }
    int meters(float* m) const override {
        // Effective front controls and the local offsets after all modulation.
        for (int k=0;k<4;++k) m[k]=float(v[k]);
        for (int i=0;i<count;++i) {
            m[4+2*i]=float(v[11+7*i]);
            m[5+2*i]=float(v[12+7*i]);
        }
        m[12]=float(movement.src[7]); m[13]=float(match.gain);
        m[14]=float(channel); m[15]=filter?2:4;
        return 16;
    }
    double sr=48000, v[matrix+3]{}, g[3]{}, peak=0, in=1, out=1, balance=0, tone=1, corner=0;
    int mode=0, order[count]{}, left=0;
    float saved[size]{}, dry[2][256]{};
    bool fresh=true, pending=false, safe=false;
    Tree wetTree, dryTree;
    Movement movement;
    Change fade;
    Stereo original, wet, matched, lanes[4], pre, post;
    void prepare(double rate) override {
        sr=rate;
        match.prepare(sr);
        if (!filter) { loop.prepare(sr); Match::taps(); }
        for (auto& s:stages) for (auto& a:s.analogue) a.prepare(sr);
        corner = 1-s88m::exp(-6283.185307/sr);
        if (!filter) furnace::shape(furnace::GLASS,1,0,0); // initialise the shared table off audio
        reset();
    }
    void clear() {
        loop.reset(); match.reset();
        wetTree = dryTree = {};
        pre = post = {};
        for (auto& s:stages) s.reset();
    }
    void reset() override {
        clear();
        fresh=true; pending=false; left=0; peak=0; movement={}; fade={};
    }
    void missed() override { reset(); }
    const float* lateDry(int c) const override { return dry[c]; }
    double estimate(const float* p) const {
        const double input=db((p[sources+18]-50)*.48);
        Even::Profile lanes[4];
        if constexpr(filter) {
            // Compensate only the push into the soft clipper. Closing a
            // filter must always remove energy, even when Even is enabled.
            const double push=input*db(p[2]*.24);
            if (push<=1) return 1/push;
            lanes[0].start(1,push);
            for (auto& x:lanes[0].samples) x=s88m::tanh(x);
            return std::sqrt(lanes[0].ref/lanes[0].power());
        }
        // Equal energy per octave. Split power follows the active cuts,
        // with the same minimum spacing as the audio crossover.
        double lo=20;
        for (int i=0;i<std::max(1,mode);++i) {
            double hi=20000;
            if (i<mode-1) hi=i==0 ? scale(p[5],30,3000)
                : std::max(lo*1.259921,i==1 ? scale(p[7],100,8100) : scale(p[8],300,16000));
            lanes[i].start(s88m::log(hi/lo)/s88m::log(1000.),input);
            lo=hi;
        }
        if (mode==1) lanes[1]=lanes[0];
        const double bite=(p[2]-50)*.02;
        for (int i=0;i<count;++i) {
            const auto& s=stages[order[i]];
            if (!s.converts()) continue;
            const float* q=p+9+7*order[i];
            const double weight=norm(q[4]);
            const double amount=std::clamp(q[2]*.48+weight*(p[0]*.48-12),-12.,48.);
            const double bias=std::clamp((q[3]-50)*.02+.45*bite*std::abs(bite)*weight,-1.,1.);
            lanes[mode==1 ? i%2 : s.band].bend(s.kind,amount,bias,norm(q[5]));
        }
        if (mode==1) for (int i=0;i<32;++i)
            lanes[0].samples[i]+=(lanes[1].samples[i]-lanes[0].samples[i])*norm(p[6]);
        double ref=0, wet=0;
        for (int i=0;i<std::max(1,mode);++i) {
            ref+=lanes[i].ref;
            wet+=lanes[i].power();
        }
        return wet>1e-12 ? std::sqrt(ref/wet) : 1;
    }
    void control(const float* p,bool held) {
        float modulators[18];
        for (int i=0;i<18;++i) modulators[i]=fresh ? p[sources+i] : float(v[sources+i]);
        movement.tick(modulators,sr,peak,held || peak>.025);
        peak=0;
        double target[matrix+3]{};
        std::copy_n(p,matrix,target);
        // Destination codes after Order refer to the appended continuous fields.
        if constexpr(!filter) { target[matrix]=p[extra+1]; target[matrix+1]=p[extra+2]; }
        shift=float(movement.route(p+matrix,target,matrix+(filter?0:2),Layout::discrete,matrix));
        const double slew=1-s88m::exp(-16/(.01*sr));
        for (int k=0;k<matrix+(filter?0:2);++k)
            v[k] = fresh || (k<matrix && Layout::discrete[k]) ? target[k] : v[k]+(target[k]-v[k])*slew;
        mode=choice(v[4],filter?2:4);
        balance=norm(v[6]);
        in=db((v[sources+18]-50)*.48);
        out=db((v[sources+19]-50)*.36);
        safe=v[sources+20]>=50;

        channel=choice(p[extra],4);
        if constexpr(!filter) loop.tune(sr,scale(v[matrix+1],1,1000),v[matrix],p[extra+3]>=50);
        const double follow=movement.src[7]*(v[3]-50)/50;
        if (filter) in*=db(v[2]*.24);
        else tone=db((v[1]-50)*.18);
        double hz=scale(v[5],30,3000);
        for (int i=0;i<mode-1;++i) {
            if (i) hz=std::max(hz*1.259921, i==1 ? scale(v[7],100,8100) : scale(v[8],300,16000));
            g[i]=s88m::tan(3.141592653589793*std::min(.45,hz/sr));
        }
        int perm=choice(v[matrix-1],filter?1:23);
        for (int i=0;i<count;++i) order[i]=i;
        for (int i=0;i<count;++i) {
            const int j=i+perm%(count-i);
            std::swap(order[i],order[j]);
            perm/=count-i;
            auto& s=stages[i];
            const double* q=v+9+7*i;
            s.kind=choice(q[0],filter?int(std::size(Filterlab::solver))-1:28);
            if (!s.kind) continue;
            s.band=std::min(std::max(0,mode-1),choice(q[1],filter?1:3));
            s.mix=norm(q[5]);
            s.level=db((q[6]-50)*.36);
            if constexpr(filter) {
                const double fc=scale(v[0],20,20000)*s88m::exp2((q[2]-50)/6+follow*4);
                const int solver=Layout::solver[s.kind];
                s.res=norm(v[1]+2*(q[3]-50));
                s.shape=norm(q[4]);
                if (solver>40) {
                    // The two Built radiators take Hz and perform their own prewarp.
                    s.g=solver==55 || solver==56 ? std::clamp(fc,20.,sr*.42)
                        : s88m::tan(3.141592653589793*std::clamp(fc/sr,.0001,.42));
                } else s.filter.set(solver,std::clamp(fc,20.,.45*sr),s.res,sr,false,fresh?0:16,s.shape);
                s.filter.flush();
            } else {
                const double weight=norm(q[4]), bite=(v[2]-50)/50;
                s.amount=std::clamp(q[2]*.48+weight*(v[0]*.48-12+follow*12),-12.,48.);
                s.bias=std::clamp((q[3]-50)/50+.45*bite*std::abs(bite)*weight,-1.,1.);
                s.gain=db(s.amount);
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
        if (channel==1 || channel==3) wet.r=0;
        if (channel==2 || channel==4) wet.l=0;
        if constexpr(!filter) {
            pre=(pre+(wet-pre)*corner).flush();
            wet=pre+(wet-pre)*tone;
        } else if (in>1) {
            wet={s88m::tanh(wet.l),s88m::tanh(wet.r)};
        }
        if (mode==1) lanes[0]=lanes[1]=wet;
    }
    void split() {
        Stereo d[4];
        wetTree.run(wet,g,mode-1,lanes);
        dryTree.run(original,g,mode-1,d);
        matched=d[0];
        for (int i=1;i<mode;++i) matched=matched+d[i];
    }
    void part(int i) {
        Section& s=stages[order[i]];
        if (!s.kind) return;
        Stereo& x=mode==0 ? wet : lanes[mode==1 ? i%2 : s.band];

        Stereo y=filter ? s.filtered(x) : s.bend(x,sr);
        if (!filter && s.converts()) {
            matched=s.alignment[4].run(matched);
            if (!mode) x=s.alignment[0].run(x);
            else for (int j=0;j<std::max(mode,2);++j)
                lanes[j]=s.alignment[j].run(lanes[j]);
        }
        x=blend(x,y*s.level,s.mix);
    }
    void sum() { wet=lanes[0]; for (int i=1;i<mode;++i) wet=wet+lanes[i]; }
    void parallel() { wet=blend(lanes[0],lanes[1],balance); }
    void output() {
        if constexpr(!filter) {
            post=(post+(wet-post)*corner).flush();
            wet=post+(wet-post)*(.2+.8/tone);
        }
        if constexpr(!filter) wet=loop.run(wet);
        wet=wet*match.run();
        wet=wet*out;
        auto limit=[&](double x) {
            x=clean(x);
            if (!safe || std::abs(x)<=.8) return std::clamp(x,-8.,8.);
            return std::copysign(.8+.2*s88m::tanh(5*(std::abs(x)-.8)),x);
        };
        wet={limit(wet.l),limit(wet.r)};
        if (channel==1 || channel==3) wet.r=matched.r;
        if (channel==2 || channel==4) wet.l=matched.l;
        if (channel>=3) {
            auto decode=[](Stereo x) -> Stereo { return {x.l+x.r,x.l-x.r}; };
            wet=decode(wet); matched=decode(matched);
        }
    }
    void process(const float* p,float* l,float* r,float* yl,float* yr,int n,const FxCtx& c) override {
        const int type=filter ? INS_FILTERLAB : INS_FUZZLAB;
        if (cost(type,p)>1536) p=fresh ? Layout::defaults : saved;
        pending=false;
        for (int k=0;k<size;++k) {
            if (!fresh && Layout::discrete[k] && (k<matrix || k>=extra) && saved[k]!=p[k]) pending=true;
        }
        if (!pending && p!=saved) std::copy_n(p,size,saved);
        for (int i=0;i<n;++i) {
            if (fade.advance(pending,sr)) {
                clear();
                std::copy_n(p,size,saved);
                pending=false; fresh=true; left=0;
            }
            original={l[i],r[i]};
            peak=std::max({peak,std::abs(original.l),std::abs(original.r)});
            if (!left) { control(saved,c.held); left=16; }
            --left; shifts[i]=shift;
            if (channel>=3) original={(l[i]+double(r[i]))*.5,(l[i]-double(r[i]))*.5};
            Layout::play(mode,*this);
            original={l[i],r[i]};
            wet=blend(original,wet,fade.wet);
            matched=blend(original,matched,fade.wet);
            yl[i]=float(wet.l); yr[i]=float(wet.r);
            dry[0][i]=float(matched.l); dry[1][i]=float(matched.r);
        }
    }
};
static_assert(sizeof(Host<Fuzzlab>) <= 96*1024 && sizeof(Host<Filterlab>) <= 96*1024,
              "Update the reservation in Reckon.cpp");
}
namespace s88::fxl {
std::unique_ptr<Fx> makeLab(int type) {
    if (type==INS_FILTERLAB) return std::make_unique<lab::Host<lab::Filterlab>>();
    return std::make_unique<lab::Host<lab::Fuzzlab>>();
}
}
