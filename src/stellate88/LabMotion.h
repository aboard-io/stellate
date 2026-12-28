#pragma once
#include "Insert.h"

namespace s88::lab {
// The old heads retain their own tuning, including tempo divisions and
// note tracking. Only provision a requested processor, off the audio thread.
struct Motion {
    static constexpr int types[]={0,INS_ENSEMBLE,INS_FLANGER,INS_PHASER,INS_ROTARY,
        INS_SPACE,INS_TREMOLO,INS_RINGMOD,INS_WIDER,INS_FREQSHIFT,INS_AUTOPAN,INS_DOUBLER};
    static constexpr double tau=6.283185307179586;
    static int pick(double p,int n) { return int(norm(p)*n+.5); }
    std::atomic<InsertProc*> original[12]{};
    InsertSlot slot;
    int head=0,at=0;
    double sr=48000, turn=0, step=0, depth=0, width=0, offset=0;
    float l[16],r[16];
    ~Motion() { for(auto& p:original) delete p.load(); }
    bool provided(const float* p) const {
        int h=pick(p[4],11);
        return !h || original[h].load();
    }
    void provision(const float* p) {
        if(provided(p)) return;
        int h=pick(p[4],11);
        auto fx=new InsertProc;
        fx->prepare(sr,false,false,true);
        fx->provisionPack(types[h]);
        fx->provision(types[h]);
        original[h].store(fx);
    }
    void play(const float* a,const float* b,int n,const FxCtx& c,int first,double gain,int channel,double fade) {
        at=0;
        for(int i=0;i<n;++i) {
            double x=clean(a[i]), y=clean(b[i]);
            double trim=gain*std::min(1.,fade+i/(.006*sr));
            l[i]=float(trim*(channel==2 || channel==4?0:channel>=3?(x+y)*.5:x));
            r[i]=float(trim*(channel==1 || channel==3?0:channel>=3?(x-y)*.5:y));
        }
        auto fx=original[head].load();
        if(!fx) return;
        Clock clock;
        clock.sr=sr; clock.bpm=c.bpm; clock.running=c.running;
        clock.pos16=c.pos16+c.inc16*first; clock.inc16=c.inc16;
        if(c.grid) clock.grid=*c.grid;
        FxCtx ctx=c;
        ctx.pos16=clock.pos16;
        ctx.struckFrom+=first;
        fx->atOnce();
        fx->process(slot,l,r,n,clock,c.seed,&ctx);
    }

    // Two interleaved all-pass chains. Half-step spacing in log frequency
    // with a sinh correction at each end (15 Hz to 120 kHz prewarped).
    static constexpr int poles=24;
    double hilbert[poles],cross=0,dark=0;
    struct Part {
        struct Pair { float l,r; };
        std::vector<Pair> line;
        int cursor=0,valid=0,id=0,band=0,plane=0,voices=0;
        bool alternate=false;
        double x=0,y=0,dx=0,dy=0,mix=0,fb=0,g=0;
        double angle[2]{},speed[2]{},shade[2][2]{},carrier=0;
        Stereo state[poles],last,colour,env;
        Split split,dry;
        void reset() {
            auto history=std::move(line);
            *this=Part{};
            line=std::move(history);
        }
        void set(const double* p,double rate,bool fresh) {
            id=pick(p[0],12); band=pick(p[1],2);
            if(!id) return;
            if(fresh) { x=norm(p[2]); y=norm(p[3]); }
            dx=(norm(p[2])-x)/16; dy=(norm(p[3])-y)/16;
            fb=(norm(p[4])-.5)*1.9;
            voices=1+pick(p[5],3);
            if(band) g=s88m::tan(.5*tau*scale(p[6],30,5000)/rate);
            plane=pick(p[7],2); alternate=p[8]>=50; mix=norm(p[9]);
        }
        void push(Stereo v) {
            if(++cursor==int(line.size())) cursor=0;
            line[cursor]={float(clean(v.l)),float(clean(v.r))};
            if(valid<int(line.size())) ++valid;
        }
        double read(double samples,int ch) const {
            samples=std::max(0.,samples);
            int i=int(samples);
            if(i>=valid) return 0;
            int a=cursor-i;
            if(a<0) a+=int(line.size());
            int b=a?a-1:int(line.size())-1;
            double v=ch?line[a].r:line[a].l;
            double w=i+1>=valid?0:ch?line[b].r:line[b].l;
            return v+(w-v)*(samples-i);
        }
        Stereo copies(Stereo in,const Motion& m) {
            bool flange=id==3, bucket=id==1 && alternate;
            if(bucket) {
                auto compress=[](double v){return std::copysign(std::sqrt(std::abs(v)),v);};
                in={compress(in.l),compress(in.r)};
            }
            auto write=[](double a){return std::abs(a)>1?std::copysign(1.,a):a;};
            push(in+Stereo{write(last.l),write(last.r)}*fb);
            double centre=x*(flange?5:50), reach=m.depth*y*(flange?5:10);
            if(flange && alternate) centre+=reach;
            auto ear=[&](int ch) {
                double sum=0;
                int n=id==1?voices:1;
                for(int j=0;j<n;j++) {
                    double t=m.turn+double(j)/(n+1)+ch*m.offset;
                    double d=s88m::sin(tau*t);
                    if(id==2) d=.78*d+.22*s88m::sin(tau*3*t);
                    double ms=std::max(0.,centre+reach*d);
                    sum+=read(ms*.001*m.sr,ch);
                }
                return sum/n;
            };
            last={ear(0),ear(1)};
            if(bucket) {
                colour=blend(colour,last,m.dark).flush();
                last=colour;
            }
            Stereo out=last;
            if(bucket) out={out.l*std::abs(out.l),out.r*std::abs(out.r)};
            if(flange) {
                double d=centre*.001*m.sr;
                Stereo ref=alternate?Stereo{read(d,0),read(d,1)}:in;
                return (ref+out*(alternate?-1:1))*.5;
            }
            double mid=(out.l+out.r)*.5;
            if(id==2) return {(in.l+mid*(1-m.width))*.7,(in.r+mid*(1+m.width))*.7};
            return blend({mid,mid},out,m.width);
        }
        Stereo phase(Stereo in,const Motion& m) {
            // Orthogonal scattering conserves energy even during sweeps.
            // The single-sample return is strictly contractive at either end.
            auto ear=[&](int ch,double a,double prev) {
                double sweep=s88m::sin(tau*(m.turn+ch*m.offset*m.width));
                double hz=std::clamp(40*s88m::exp2(8*x+4*y*m.depth*sweep),20.,.43*m.sr);
                double k=s88m::tan(.5*tau*hz/m.sr);
                double c=(k-1)/(k+1), s=std::sqrt(1-c*c);
                double v=a+fb*std::clamp(prev,-1.,1.);
                for(int j=0;j<2*voices;j++) {
                    double& z=ch?state[j].r:state[j].l;
                    double next=c*v+s*z;
                    z=clean(s*v-c*z);
                    v=next;
                }
                return clean(v);
            };
            Stereo before=last;
            last={ear(0,in.l,last.l),ear(1,in.r,last.r)};
            // Cancel the delayed return in the numerator. The zeros stay put.
            return (in+last+before*fb)*.5;
        }
        Stereo rotor(Stereo in,const Motion& m) {
            Stereo high;
            auto low=env+(in-env)*m.cross;
            env=low.flush(); high=in-low;
            push({(high.l+high.r)*.5,(low.l+low.r)*.5});
            Stereo out;
            for(int j=0;j<2;++j) {
                double goal=std::min(10.,(j?y:x)*m.step*m.sr*8);
                speed[j]+=(goal-speed[j])/((j?1.55:.44)*m.sr);
                if(!goal && speed[j]<1e-6) speed[j]=0;
                angle[j]+=(j?-1:1)*speed[j]/m.sr;
                angle[j]-=std::floor(angle[j]);
                auto mic=[&](int ch) {
                    double a=angle[j]+(ch?1:-1)*m.width*m.offset*.5;
                    double near=m.depth*s88m::cos(tau*a);
                    double v=read(m.sr*.001*(1.3-(j?.55:.95)*near),j);
                    double& z=shade[j][ch];
                    z=clean(z+(v-z)*m.dark);
                    return (z+(v-z)*(.65+.35*near))*(1+.45*near);
                };
                out=out+Stereo{mic(0),mic(1)};
            }
            return out;
        }
        Stereo run(Stereo in,const Motion& m) {
            x+=dx; y+=dy;
            switch(id) {
            case 1: case 2: case 3: return copies(in,m);
            case 4: return phase(in,m);
            case 5: {
                auto amp=[&](double t){return 1-.5*m.depth*(1+s88m::sin(tau*(t+x)));};
                return {in.l*amp(m.turn),in.r*amp(m.turn+m.offset*m.width)};
            }
            case 6: case 11: {
                double a=tau*(m.turn+x);
                double pan=m.depth*m.width*s88m::sin(a);
                if(id==6) {
                    // Rotate the pair. Even unequal ears keep their total power.
                    double s=s88m::sin(pan*tau/8), c=s88m::cos(pan*tau/8);
                    return {in.l*c-in.r*s,in.r*c+in.l*s};
                }
                double u=(pan+1)*tau/8;
                colour=blend(colour,in,m.dark).flush();
                in=blend(in,colour,(1-s88m::cos(a))*.5*m.depth);
                return {in.l*1.41421356237*s88m::cos(u),in.r*1.41421356237*s88m::sin(u)};
            }
            case 8: {
                carrier+=30*s88m::exp2(x*6.64385619)/m.sr;
                carrier-=std::floor(carrier);
                double v=s88m::sin(tau*carrier);
                // Unequal diode thresholds let a little signal through.
                auto ring=[&](double a) {
                    auto diode=[](double u){return std::max(0.,std::abs(u)-.18);};
                    return .5*(diode(v+a)-diode(v-a))+.08*y*a;
                };
                return {ring(in.l),ring(in.r)};
            }
            case 7: return rotor(in,m);
            case 9: {
                Stereo q[2]={in,in};
                for(int i=0;i<poles;i++) {
                    auto& a=q[i%2];
                    double c=m.hilbert[i];
                    auto b=a*c+state[i];
                    state[i]=(a-b*c).flush();
                    a=b;
                }
                carrier+=(x-.5)*1000/m.sr;
                carrier-=std::floor(carrier);
                return q[1]*s88m::cos(tau*carrier)-q[0]*s88m::sin(tau*carrier);
            }
            case 10: {
                double d=(in.l-in.r)*(x-.5)*m.width;
                return in+Stereo{d,-d};
            }
            case 12: {
                double hz=40*s88m::exp2(8*x+3*m.depth*y*s88m::sin(tau*m.turn));
                colour=blend(colour,in,1-s88m::exp(-tau*hz/m.sr)).flush();
                return alternate?in-colour:colour;
            }
            }
            return in;
        }
        Stereo apply(Stereo a,Stereo& matched,const Motion& m) {
            if(!id) return a;
            Stereo rest;
            if(band) {
                Stereo high;
                auto low=split.run(a,g,high);
                a=band==1?high:low;
                rest=band==1?low:high;
                low=dry.run(matched,g,high);
                matched=low+high;
            }
            // Side chorus writes only to Side, so a centred note widens
            // and the summed signal remains exactly where it was.
            if(plane==2 && id==1) {
                auto voicesOut=run(a,m);
                double d=(voicesOut.l-voicesOut.r)*.5*mix;
                return rest+a+Stereo{d,-d};
            }
            if(!plane || (plane==2 && id==10)) return rest+blend(a,run(a,m),mix);
            double sign=plane==1?1:-1;
            double mono=.5*(a.l+sign*a.r);
            auto out=run({mono,mono},m);
            double delta=(.5*(out.l+out.r)-mono)*mix;
            return rest+a+Stereo{delta,sign*delta};
        }
    } parts[8];
    void prepare(double rate,const double (&hz)[poles]) {
        sr=rate;
        for(auto& p:parts) p.line.resize(size_t(.061*sr)+2);
        cross=1-s88m::exp(-tau*800/sr);
        dark=1-s88m::exp(-tau*3200/sr);
        for(int i=0;i<poles;i++) {
            double k=tau*.5*hz[i]/sr;
            hilbert[i]=(k-1)/(k+1);
        }
        for(auto& o:original) if(auto f=o.load()) f->prepare(sr,false,false,true);
    }
    void reset() {
        for(auto& p:parts) p.reset();
        if(auto f=original[head].load()) f->reset();
        head=0; turn=0;
    }
    void set(const double* v,const float* p,bool fresh) {
        head=pick(v[4],11);
        if(head) {
            slot.type=types[head]; slot.mix=100; slot.on=true;
            for(int k=0;k<4;k++) slot.p[k]=float(v[5+k]);
            slot.sync=pick(p[209],8)>0;
            slot.div=std::max(0,pick(p[209],8)-1);
            return;
        }
        step=scale(v[0],.02,20)/sr;
        depth=norm(v[1]); width=norm(v[2]); offset=norm(v[3]);
        for(int i=0;i<8;i++) parts[i].set(v+9+10*i,sr,fresh);
    }
    void part(int i,Stereo& wet,Stereo& matched) {
        if(head) {
            if(!i) { wet={l[at],r[at]}; ++at; }
        } else wet=parts[i].apply(wet,matched,*this);
    }
};
}
