#pragma once
#include "LabDynamics.h"
#include "LabImpulses.h"
#include "FxLib.h"
#include "FxPack.h"
#include "Reverb.h"
#include "Doomed.h"
#include "MicroFrame.h"
#include <atomic>
#include <utility>

namespace s88::lab {
// A stereo history, with constant-time invalidation on a change of job.
struct History {
    struct Frame { float l,r; };
    std::vector<Frame> data;
    int pos=0, valid=0;
    void prepare(double n) { data.resize(size_t(n)+4); }
    void push(Stereo x) {
        auto sample=[](double a){return std::abs(a)>1e-20?float(std::clamp(a,-16.,16.)):0.f;};
        data[pos]={sample(x.l),sample(x.r)};
        if(++pos==int(data.size())) pos=0;
        if(valid<int(data.size())) ++valid;
    }
    Stereo read(double d) const {
        int i=int(d);
        if(i<1 || i>valid) return {};
        int j=pos-i;
        if(j<0) j+=int(data.size());
        auto a=data[j],b=i==valid?Frame{}:data[j?j-1:data.size()-1];
        return blend({a.l,a.r},{b.l,b.r},d-i);
    }
};

template<class Layout> struct Space {
    static int pick(double v,int last) { return int(norm(v)*last+.5); }
    struct Part {
        int id=0;
        double depth=0, pole=0, span=0, mix=0, threshold=0, speed=0;
        Stereo low;
        Dynamics compressor;
    } part[8];
    double sr=48000, wait=0, size=0, width=1, level=1, hp=0, lp=1, phase=0;
    double gate=0, hold=0, capture=0, cursor=0;
    int model=0, tail=0, at=0, n=0;
    bool frozen=false, asleep=false;
    int silence=0;
    Stereo bottom, top, early[256];
    float settings[4]{}, l[256],r[256],a[256],b[256];
    History pre, walls, diffusion[2][3], pitch, loop;
    Stereo damp[4];
    double lengths[4]{}, gains[4]{};
    Reverb room;
    Doomed swell;

    // Only the selected extra tank is prepared. Publication and retirement
    // of a long recording never allocate or free from process().
    struct Special {
        int id=0, mode=0;
        std::unique_ptr<Reverse> reverse;
        std::unique_ptr<Spring> spring;
        std::unique_ptr<fxl::Fx> fx;
        mc::InsertConvolver ir;
        History lines[4];
        Special* older=nullptr;
        std::atomic<uint64_t> turn{0}; // when it was last asked for
        bool heard=false;
        double decay=-1;
        void reset() {
            if(fx) fx->reset();
            if(spring) spring->reset();
            if(reverse) reverse->reset();
            if(id==10) ir.reset();
            if(id==11) for(auto& h:lines) h.valid=0;
        }
    };
    // The message thread makes rooms and lays them in `incoming`. The
    // audio thread takes all that is there, has them in `pool`, and gives
    // back in `retired` what is no longer asked for. It never lays one
    // back, so neither waits for the other.
    Special *current=nullptr, *pool=nullptr;
    Special* fading=nullptr;
    int fadeLeft=0, fadeLength=1;
    std::atomic<Special*> incoming{}, retired{};
    // What was asked for last. A drone on its way from one room to
    // another needs both (keep 2); an insert of a track, one.
    struct Asked {
        Special* at=nullptr;
        int id=-1, mode=-1;
        std::shared_ptr<const std::vector<float>> recording;
    } asked[2];
    uint64_t turns=0;
    std::atomic<int> keep{1};
    void drop(Special* f) {
        while(f) {
            auto next=f->older;
            for(auto& request:asked) if(request.at==f) request={};
            delete f;
            f=next;
        }
    }
    Space()=default;
    Space(const Space&)=delete;
    Space& operator=(const Space&)=delete;
    ~Space() {
        drop(incoming.load());
        drop(pool);
        reclaim();
    }
    void reclaim() {drop(retired.exchange(nullptr));}
    static int special(double v) {
        int id=pick(v,11);
        return id==5 || id==6 || id>=8?id:0;
    }
    int place(const InsertSlot& s) const {
        int id=special(s.p[4]), mode=pick(s.p[53],VERBLAB_IR_SAMPLE);
        for(int i=0;i<keep.load();i++) {
            auto& request=asked[i];
            if(request.id==id && (id!=10 || (request.mode==mode && (mode!=VERBLAB_IR_SAMPLE || request.recording==s.irData)))) return i;
        }
        return -1;
    }
    bool provided(const InsertSlot& s) const {return place(s)>=0;}
    void provision(const InsertSlot& s) {
        reclaim();
        if(s.labBoth) keep.store(2);
        const int found=place(s);
        if(found>=0) { // (there: it is the newest again)
            if(asked[found].at) asked[found].at->turn.store(++turns);
            if(found==1) std::swap(asked[0],asked[1]);
            return;
        }
        const int requested=special(s.p[4]), impulse=pick(s.p[53],VERBLAB_IR_SAMPLE);
        auto made=std::make_unique<Special>();
        auto f=made.get();
        f->id=requested;
        if(requested==5) {f->reverse=std::make_unique<Reverse>(); f->reverse->prepare(sr);}
        if(requested==6) {f->spring=std::make_unique<Spring>(); f->spring->prepare(sr);}
        if(requested==8 || requested==9) {f->fx=fxl::space(requested==8); f->fx->prepare(sr);}
        if(requested==11) for(auto& h:f->lines) h.prepare(sr*.14);
        if(requested==10) {
            f->mode=impulse;
            std::vector<std::vector<float>> ir;
            if(impulse<VERBLAB_IR_SAMPLE) ir=verblabMakeIr(impulse,sr);
            else {
                const auto& recording=s.irData;
                if(recording && !recording->empty()) ir.push_back(mc::sampleImpulse(recording->data(),recording->size(),s.irRate,sr,mc::CONVOLVER_SECS));
                else ir.push_back({0});
            }
            f->ir.build(ir,2,mc::convolverSizes(),mc::convolverUntil());
        }
        made.release();
        f->turn.store(++turns);
        if(keep.load()==2) asked[1]=std::move(asked[0]);
        else asked[1]={};
        asked[0]={f,requested,impulse,s.irData};
        // (what the audio thread has not taken yet, and nobody wants now)
        Special** end=&f->older;
        for(auto old=incoming.exchange(nullptr);old;) {
            auto next=old->older;
            old->older=nullptr;
            if(keep.load()==2 && old==asked[1].at) {*end=old; end=&old->older;}
            else drop(old);
            old=next;
        }
        incoming.store(f);
    }
    // The audio thread: take what came, choose, give back the rest.
    void receive(int id,int mode) {
        if(auto f=incoming.exchange(nullptr)) {
            auto last=f;
            while(last->older) last=last->older;
            last->older=pool;
            pool=f;
        }
        const int many=keep.load();
        Special* best=nullptr;
        for(auto f=pool;f;f=f->older)
            if(f->id==id && (id!=10 || mode==f->mode) && (!best || f->turn.load()>best->turn.load())) best=f;
        // Finish the short handoff before accepting another impulse.
        // Rapid changes coalesce to the newest request, with at most two ticks per sample.
        if(id!=10) fading=nullptr;
        if(best && best!=current && !fading) {
            if(id==10 && current && current->id==10 && current->heard) {
                fading=current;
                fadeLeft=fadeLength;
            }
            if(best->heard) best->reset();
            best->heard=true;
            current=best;
        }
        if(current) current->heard=true;
        for(auto link=&pool;*link;) {
            auto f=*link;
            int newer=0;
            for(auto q=pool;q;q=q->older) newer+=q->turn.load()>f->turn.load();
            if(f==current || f==fading || newer<many) {link=&f->older; continue;}
            // A concurrent reclaim can win. Leave the node in pool for
            // the next control tick instead of spinning in the callback.
            auto next=f->older;
            auto head=retired.load();
            f->older=head;
            if(retired.compare_exchange_strong(head,f)) *link=next;
            else {f->older=next; link=&f->older;}
        }
    }
    void prepare(double rate) {
        sr=rate;
        fadeLength=std::max(1,int(.02*sr));
        room.prepare(sr); swell.prepare(sr,nullptr);
        pre.prepare(sr); walls.prepare(sr*.08);
        for(auto& bank:diffusion) for(auto& h:bank) h.prepare(sr*.016);
        pitch.prepare(sr*.06); loop.prepare(sr*.36);
    }
    void reset() {
        room.reset(); swell.reset();
        fading=nullptr;
        if(current) {current->reset(); current->heard=false;}
        pre.valid=walls.valid=pitch.valid=loop.valid=0;
        for(auto& bank:diffusion) for(auto& h:bank) h.valid=0;
        for(auto& d:damp) d={};
        for(auto& p:part) p={};
        bottom=top={}; gate=hold=phase=cursor=capture=0; frozen=asleep=false; silence=tail=0;
    }
    void set(const double* v,double bpm) {
        model=pick(v[4],11);
        receive(special(v[4]),pick(v[53],VERBLAB_IR_SAMPLE));
        const double seconds=scale(v[0],.1,20), low=std::max(.04,seconds*v[5]*.02), high=std::max(.04,seconds*v[6]*.02);
        const int sync=pick(v[7],6);
        wait=sr*(sync?std::min(1.,Layout::beats[sync]*60/bpm):v[2]*.002);
        size=norm(v[1]); width=norm(v[51]); level=.014*v[8];
        auto filter=[&](double hz){return 1-s88m::exp(-6.283185307*hz/sr);};
        hp=filter(scale(v[52],20,1000)); lp=filter(scale(v[3],200,20000));
        for(int i=0;i<8;i++) {
            auto q=v+9+5*i;
            auto& p=part[i];
            p.id=pick(q[0],9);
            if(!p.id) continue;
            p.depth=norm(q[1]); p.mix=norm(q[4]);
            p.span=sr*.001*scale(q[3],12,1500);
            p.pole=filter(scale(q[2],30,2000));
            p.speed=1-s88m::exp2((q[1]-50)/50);
            p.threshold=db(-60+.48*q[1]);
            auto& c=p.compressor;
            c.threshold=p.id==8?.022:p.threshold;
            c.ratio=p.id==8?8:3; c.up=1/(sr*.003); c.down=1/p.span;
        }
        auto p=settings;
        p[0]=float(v[1]); p[1]=float(v[49]); p[2]=float(100-v[3]); p[3]=100;
        switch(model) {
        case 3: case 5: p[0]=float(v[0]); break;
        case 4: p[1]=float(v[49]*.35); break;
        case 6: p[0]=float(pick(v[1],2)); p[1]=float(v[0]); p[2]=float(v[49]); p[3]=float(v[50]); break;
        case 7: p[1]=float(v[0]); p[2]=float(v[49]); p[3]=float(100-v[3]); break;
        case 8:
            p[1]=float(100*s88m::log(std::max(.3,seconds)/.3)/s88m::log(100.));
            p[2]=float(100*s88m::log(std::max(1.,v[5]*.08))/s88m::log(16.));
            p[3]=float(100*s88m::log(std::clamp(v[6]*.4,1.,20.))/s88m::log(20.)); break;
        case 9: p[0]=float(v[0]); p[1]=float(100-v[3]); p[2]=float(v[1]); p[3]=0; break;
        case 11:
            for(int k=0;k<4;k++) {
                lengths[k]=sr*Layout::four[k]*(.5+1.5*size);
                gains[k]=.5*s88m::pow(.001,lengths[k]/(low*sr));
            }
        }
        float q[]={p[0]/100,p[1]/100,p[2]/100,p[3]/100};
        if(model==7) {q[0]=(60+.4f*p[0])/100; q[1]=0; q[2]=p[3]/100; q[3]=.8f;}
        if(model<=4 || model==7) {
            constexpr int kind[]={FX_ROOM,FX_PLATE,FX_HALL,FX_GATED,FX_SHIMMER,0,0,FX_HALL};
            room.set(kind[model],q);
            room.tune((model==0?.32:model==1?.48:.7)+size*(model==0?.57:1.),norm(v[49]),norm(v[50]),low,high);
        }
        if(current && current->id==model) {
            if(model==5) current->reverse->set(q);
            if(model==10 && seconds!=current->decay) {
                current->ir.setDecay(6.907755/(sr*seconds),
                    current->mode==VERBLAB_IR_REVERSED ? verblabIrSecs(current->mode)*sr : 0);
                current->decay=seconds;
            }
        }
    }
    Stereo scatter(Stereo x,int bank,double depth) {
        double g=.27+.46*depth;
        for(int j=0;j<3;j++) {
            auto& h=diffusion[bank][j];
            double t=sr*Layout::scatter[j]*(.55+size*.86);
            Stereo u{h.read(t).l,h.read(t*1.083).r};
            h.push(x+u*g); x=u-(x+u*g)*g;
        }
        return x;
    }
    // The vector ends at the next control tick. Early is a separate output,
    // so a filter, gate or freeze on the tail cannot touch the first walls.
    void reflections(const int* order) {
        if(at) return;
        for(int i=0;i<n;i++) {
            Stereo x{a[i],b[i]}, e;
            pre.push(x);
            if(wait>0) x=pre.read(wait+1);
            for(int j=0;j<8;j++) {
                auto& p=part[order[j]];
                if(p.id==1) {
                    for(int k=0;k<8;k++) {
                        double d=sr*Layout::walls[k]*(.55+size);
                        auto tap=walls.read(d);
                        double g=(1-.09*k)*p.depth*p.mix;
                        if(k&1) e.r+=tap.r*g*(k&2?-.57:.61);
                        else e.l+=tap.l*g*(k&2?.59:-.53);
                    }
                    walls.push(x);
                }
                if(p.id==2) x=blend(x,scatter(x,0,p.depth),p.mix);
            }
            a[i]=float(x.l); b[i]=float(x.r); early[i]=e;
        }
    }
    Stereo tank(const FxCtx& ctx) {
        if(!at) {
            if(model<=4 || model==7) {
                // Match the send network's rest and phase on a late
                // entrance. A waiting lab pre-delay must keep running.
                bool idle=true;
                for(int i=0;idle && i<n;i++) idle=std::max(std::abs(a[i]),std::abs(b[i]))<1e-7f;
                if(asleep && idle) {std::fill_n(l,n,0); std::fill_n(r,n,0);}
                else {
                    asleep=false;
                    room.process(a,b,l,r,n);
                    for(int i=0;idle && i<n;i++) idle=std::max(std::abs(l[i]),std::abs(r[i]))<1e-7f;
                    silence=idle?silence+n:0;
                    if(silence>=sr*.5) { room.reset(); asleep=true; silence=0; }
                }
                if(model==7) swell.swell(settings,a,b,l,r,n);
                for(int i=0;i<n;i++){l[i]*=1.4f;r[i]*=1.4f;}
            } else if(model==11 && current && current->id==11) {
                auto& lines=current->lines;
                for(int i=0;i<n;i++) {
                    Stereo u[4];
                    for(int k=0;k<4;k++) u[k]=lines[k].read(lengths[k]);
                    Stereo h[]={u[0]+u[1]+u[2]+u[3],u[0]-u[1]+u[2]-u[3],u[0]+u[1]-u[2]-u[3],u[0]-u[1]-u[2]+u[3]};
                    for(int k=0;k<4;k++) {
                        damp[k]=blend(damp[k],h[k],lp).flush();
                        lines[k].push(Stereo{a[i],b[i]}+damp[k]*gains[k]);
                    }
                    l[i]=float(.42*(u[0].l+u[2].l)); r[i]=float(.42*(u[1].r+u[3].r));
                }
            } else if(!current || current->id!=model) {std::fill_n(l,n,0);std::fill_n(r,n,0);}
            else if(model==5) {
                current->reverse->process(a,b,l,r,n);
                for(int i=0;i<n;i++){l[i]*=1.4f;r[i]*=1.4f;}
            }
            else if(model==6) current->spring->process(settings,a,b,l,r,n,ctx);
            else if(model==10) for(int i=0;i<n;i++) {
                double x[]={a[i],b[i]},y[2]; current->ir.tick(x,y);
                if(fading) {
                    double old[2];
                    fading->ir.tick(x,old);
                    const double t=double(fadeLeft)/fadeLength, w=t*t*(3-2*t);
                    for(int c=0;c<2;c++) y[c]+=w*(old[c]-y[c]);
                    if(!--fadeLeft) fading=nullptr;
                }
                l[i]=float(clean(y[0])); r[i]=float(clean(y[1]));
            } else current->fx->process(settings,a,b,l,r,n,ctx);
        }
        Stereo y{l[at],r[at]};
        {
            bottom=blend(bottom,y,hp).flush();
            y=top=blend(top,y-bottom,lp).flush();
        }
        return y*level;
    }
    Stereo treat(int id,Stereo x,double key) {
        auto& p=part[id];
        if(p.id<3) return x;
        Stereo y=x;
        switch(p.id) {
        case 3: p.low=blend(p.low,x,p.pole).flush(); y=x-p.low; break;
        case 4: {
            pitch.push(x);
            double w=.052*sr;
            phase+=p.speed/w; phase-=std::floor(phase);
            y=blend(pitch.read(1+phase*w),pitch.read(1+(phase<.5?phase+.5:phase-.5)*w),std::abs(2*phase-1)); break;
        }
        case 5:
            if(key>p.threshold) hold=p.span;
            gate+=((hold>0?1.:0.)-gate)*400/sr;
            if(hold>0) --hold;
            y=x*gate; break;
        case 6: {
            // Overlapping halves of the last 360 ms, no random phase
            // and no regeneration. Capture once, release with a short fade.
            if(!frozen) loop.push(x);
            if(p.depth>=.5 && loop.valid>=sr*.36) frozen=true;
            capture=std::clamp(capture+(frozen && p.depth>=.5?1:-1)*50/sr,0.,1.);
            if(capture == 0) frozen=false;
            if(frozen) {
                int w=int(sr*.18);
                if(++cursor>=w) cursor=0;
                double u=1+w-cursor;
                y=blend(x,blend(loop.read(u),loop.read(u+w),cursor/w),capture);
            }
            break;
        }
        case 7: y=scatter(x,1,p.depth); break;
        case 8: y=blend(x,p.compressor.run(5,x,key,0,0),p.depth); break;
        case 9: y=p.compressor.run(2,x,key,0,0); break;
        }
        return blend(x,y,p.mix);
    }
    Stereo finish(Stereo x,Stereo input) {
        x=x+early[at++];
        if(input.l != 0 || input.r != 0) tail=int(sr*(model==10?9.1:2.1));
        if(tail) --tail;
        double side=(x.l-x.r)*.5*(width-1);
        return {x.l+side,x.r-side};
    }
};
}
