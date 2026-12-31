#pragma once
#include "Mangles.h"
#include "BeatRows.h"
#include "Tempo.h"
#include "FxLib.h"

namespace s88::lab {
// One continuously written tape. Step marks are sample addresses, so
// an edit to the tempo never moves the beginning of a recorded attack.
struct Beat {
    static int choice(double x,int last) { return int(norm(x)*last+.5); }
    struct Frame { float l,r; };
    struct Part {
        Stereo last,join,low;
        double gain=1,walk=0;
        int64_t anchor=-1;
        bool active=false;
        int kind=0,fade=0;
        int64_t cycle=-1,started=-1;
    } parts[8], hand;
    struct Send {
        std::vector<Frame> line;
        int w=0,valid=0;
        Stereo low;
        void clear() { w=valid=0; low={}; }
        Stereo run(Stereo x,int delay,double back) {
            int n=int(line.size());
            delay=std::clamp(delay,1,n);
            Frame a=valid<delay?Frame{}:line[(w+n-delay)%n];
            low=(low*.38+Stereo{a.r,a.l}*.62).flush();
            auto b=(x+low*back).flush();
            line[w]={float(b.l),float(b.r)};
            w=(w+1)%n; valid=std::min(n,valid+1);
            return {a.l,a.r};
        }
    } echo,room[3];
    std::unique_ptr<fxl::Fx> cloud;
    // Prepare in half-MiB pages so the long tape can reuse fragmented
    // space from the previous song. No allocation when the head wraps.
    struct Tape {
        static constexpr size_t page = 65536;
        std::vector<std::vector<Frame>> pages;
        size_t length = 0;
        void resize(size_t n) {
            length = n;
            pages.resize((n+page-1)/page);
            for (auto& frames : pages) {
                frames.resize(std::min(n,page));
                n -= frames.size();
            }
        }
        size_t size() const { return length; }
        Frame& operator[](size_t i) { return pages[i/page][i%page]; }
        const Frame& operator[](size_t i) const { return pages[i/page][i%page]; }
    } tape;
    HeardClock clock;
    SongGrid grid;
    int64_t w=0,marks[64]{},step=-1,anchor=0;
    double sr=0,spacing=1,length=1,start=0,end=0,frac=0,inc=0;
    double pos=0,bar=16,beatSize=0;
    int first=-1,source=-1,shift=-1,repeat=-1,playing=-1;
    bool backwards=false;
    uint32_t downs[4]{};
    int hit=0,up=0;
    const double* v=nullptr;
    const float* p=nullptr;
    const FxCtx* ctx=nullptr;
    int count=16,mode=0,fade=1,tail=0;
    bool play=false,manual=false,running=false;
    float light[40]{};
    double values[7]{},next[7]{},lane[7]{};
    bool written[7]{};
    Stereo returns;
    void prepare(double rate) {
        sr=rate;
        tape.resize(int(5.4*sr));
        echo.line.resize(int(sr*1.6));
        for(auto& s:room) s.line.resize(int(sr*.09));
        cloud=fxl::makeGranular();
        cloud->prepare(sr);
    }
    void clear() {
        std::fill_n(downs,4,0u);
        w=anchor=0; step=-1; tail=0; play=manual=false;
        std::fill_n(marks,64,0);
        std::fill_n(light,40,0.f);
        for(auto& a:parts) a={};
        hand={}; hand.kind=2;
        echo.clear();
        for(auto& s:room) s.clear();
        if(cloud) cloud->reset();
    }
    void reset() { clear(); clock.forget(); running=false; }
    void begin(const FxCtx& c,int n,float* l,float* r) {
        ctx=&c; grid=c.grid?*c.grid:SongGrid{};
        bar=std::max(1.,grid.bar);
        inc=c.inc16>0?c.inc16:std::max(1.,c.bpm)/15/sr;
        clock.begin(grid,c.pos16,inc,c.bpm,sr,c.running,!w,l,r,n);
        if(clock.jumped || running!=c.running) clear();
        running=c.running;
        hit=up=0;
        if(auto s=c.struck) {
            while(hit<s->n && s->now[hit].at<c.struckFrom) ++hit;
            while(up<s->ups && s->up[up].at<c.struckFrom) ++up;
        }
    }
    void set(const double* knobs,const float* plan,const int* order) {
        v=knobs; p=plan;
        spacing=scale(v[0],.25,4); length=scale(v[1],.25,16);
        if(std::abs(length-1)<1e-5) length=1;
        mode=choice(v[4],4); count=1+choice(v[5],31);
        fade=std::max(8,int(.0004*sr*v[3]));
        first=source=shift=repeat=-1; backwards=false;
        for(int m=0;m<8;m++) {
            const int j=order[m];
            auto& a=parts[j];
            int kind=choice(v[9+7*j],12);
            if(kind==1) source=j;
            if(kind==2) repeat=j;
            if(kind==4) backwards=!backwards;
            if(kind==6) shift=j;
            if(first<0 && (kind==1 || kind==2 || kind==4 || kind==6)) first=j;
            if(a.kind!=kind) { a={}; a.kind=kind; }
        }
    }
    bool falls(int row,int64_t at,double chance) const {
        auto seed=ctx->seed+uint32_t(v[7])*2654435761u;
        return hash01(hash32(seed,uint32_t(row+1),uint32_t(at)))*100<chance;
    }
    void lanes() {
        auto rows=ctx->beatRows;
        for(int j=0;j<7;j++) {
            int n=1+choice(p[217+j],15);
            written[j]=rows && rows->has(j);
            if(!written[j]) continue;
            const auto& line=rows->at[j];
            auto value=[&](int64_t at) {
                for(int k=1;k<n && line[(at+2*n-1)%n].tied;k++) --at;
                int q=int((at%n+n)%n);
                return falls(j,at,line[q].likely)?double(line[q].much):0.;
            };
            values[j]=value(step);
            next[j]=line[step%n].glides?value(step+1):values[j];
        }
    }
    // Reconstruct the held keys at the sample, even for a short pad hit
    // entirely inside one callback. Releases remember the strike order.
    bool keys(int i) {
        const auto s=ctx->struck;
        if(!s) return ctx->held;
        const int at=ctx->struckFrom+i;
        while((hit<s->n && s->now[hit].at<=at) || (up<s->ups && s->up[up].at<=at)) {
            if(up<s->ups && s->up[up].at<=at && (hit>=s->n || s->up[up].after<=hit)) {
                int k=s->up[up++].note&127;
                downs[k>>5]&=~(1u<<(k&31));
            } else if(hit<s->n) {
                int k=s->now[hit++].note&127;
                downs[k>>5]|=1u<<(k&31);
            }
        }
        return downs[0] || downs[1] || downs[2] || downs[3];
    }
    void push(int i,Stereo x) {
        pos=std::max(0.,clock.place(grid,i))+1e-9;
        if(step<0 || pos<start || pos>=end) {
            auto k=int64_t(std::floor(pos/spacing));
            while(k>0 && grid.swayed(double(k)*spacing)>pos) --k;
            while(grid.swayed((double(k+1))*spacing)<=pos) ++k;
            start=grid.swayed(double(k)*spacing);
            end=grid.swayed((double(k+1))*spacing);
            step=k; marks[k&63]=w;
            double time=double(k)*spacing;
            double pair=std::fmod(time,2*bar);
            bool active=mode==0?pair+spacing>=2*bar-1e-7:
                mode==2?std::fmod(time,bar)>=bar-4:mode!=4;
            play=active && falls(-1,k,v[2]);
            if(!manual) anchor=w;
            lanes();
        }
        bool hold=keys(i) && mode==4;
        hold=hold || v[6]>=50;
        if(hold && !manual) anchor=w;
        if(!hold && manual) anchor=marks[step&63];
        manual=hold;
        beatSize=4/inc;
        frac=std::clamp((pos-start)/(end-start),0.,1.);
        for(int j=0;j<7;++j) lane[j]=values[j]+frac*(next[j]-values[j]);
        tape[w%tape.size()]={float(x.l),float(x.r)};
        int bin=std::min(39,int((double(step%count)+frac)*40/count));
        light[bin]=std::max(light[bin]*.9998f,float(std::max(std::abs(x.l),std::abs(x.r))));
        returns={}; playing=-1;
        if(tail) --tail;
        ++w;
    }
    Stereo read(double at) const {
        if(at<0 || at>=double(w-1) || at<double(w)-double(tape.size())) return {};
        auto t=int64_t(at);
        auto a=tape[t%tape.size()],b=tape[(t+1)%tape.size()];
        return blend({a.l,a.r},{b.l,b.r},at-double(t));
    }
    void finish(Stereo& x) {
        // Repeat now also works on paths containing only tone or level parts.
        if(first<0) part(-1,x);
        x=x+returns;
        if(std::abs(returns.l)+std::abs(returns.r)>1e-8) tail=int(2*sr);
    }
    void part(int j,Stereo& x) {
        auto& a=j<0?hand:parts[j];
        int id=a.kind;
        if(!id) return;
        const bool reader=id<=2 || id==4 || id==6;
        if(reader && first!=j) return;
        // All time operations address one recording. A processor before
        // the read head is printed to it, a later one treats the playback.
        if(reader) tape[(w-1)%tape.size()]={float(x.l),float(x.r)};
        auto q=v+9+std::max(j,0)*7;
        double m=norm(q[1]);
        int row=id==3?0:id==6?3:id==7?2:id==8?1:id==9?0:id>=10?id-6:-1;
        bool line=row>=0 && written[row];
        double val=line?lane[row]*.01:m;
        bool on=(j>=0 && play) || manual;
        if(j>=0 && mode==3 && !manual) on=play && written[0] && lane[0]!=0;
        Stereo y=x,attack{};
        if(id==3) {
            // The open part of the beat and its two edges are independent.
            bool open=on && (!line || lane[0]>0) && frac<norm(q[3]);
            double target=open?1:1-m;
            double ms=target>a.gain?.5+.12*q[2]:2+.4*q[2];
            a.gain+=(target-a.gain)*(1-s88m::exp(-1000/(ms*sr)));
            y=x*a.gain;
        } else if(id==9 && q[6]>=50) {
            double every=bar*(1<<choice(q[2],3));
            double span=4*(1<<choice(q[3],2));
            bool duck=running && std::fmod(pos,every)>=every-span;
            double target=duck?db(-30*m):1;
            a.gain+=(target-a.gain)*(1-s88m::exp(-1000/((5+1.95*q[4])*sr)));
            y=x*a.gain;
        } else if(id==5) {
            float params[]={float(q[1]),float(q[2]),float(q[3]),float(q[4]),
                            float(q[5]),float(q[6]),float(v[8]>=50)};
            float l=float(x.l),r=float(x.r),u=0,b=0;
            cloud->process(params,&l,&r,&u,&b,1,*ctx);
            if(on) y={u,b};
        } else if(id>=11) {
            auto send=on?x*val:Stereo{};
            if(std::abs(send.l)+std::abs(send.r)>1e-8) tail=int(2*sr);
            if(id==11) returns=returns+echo.run(send,int(beatSize*scale(q[2],.125,2)),.88*norm(q[3]));
            else for(int k=0;k<3;k++)
                returns=returns+room[k].run(send,int(sr*(.029+.013*k)*(.5+norm(q[2]))),.48+.46*norm(q[3]))*.4;
        } else if(on) {
            if(id<=4 || id==6) {
                double speed=1;
                if(shift>=0) {
                    double semi=written[3]?lane[3]:(v[10+7*shift]-50)*.48;
                    speed=s88m::exp2(semi/12);
                }
                bool reverse=backwards;
                if(repeat>=0) {
                    reverse^=falls(8,step,v[14+7*repeat]);
                    if(falls(9,step,v[15+7*repeat])) speed*=.5;
                }
                double dur=length/inc;
                int back=std::max(1,int(std::round(length/spacing)));
                double from=double(marks[(step-back)&63]);
                if(manual) from=double(anchor)-dur;
                else if(source>=0) {
                    int chosen=ctx->beatRows?ctx->beatRows->source[step%count]:0;
                    playing=chosen?std::min(count,chosen)-1:choice(v[10+7*source],count-1);
                    int64_t k=step-step%count+playing;
                    if(k>=step) k-=count;
                    from=k<0?-1:double(marks[k&63]);
                    dur=double(marks[(k+1)&63])-from;
                    if(dur<1) dur=length/inc;
                } else if(step<back || from>=double(anchor) || std::abs(length-back*spacing)>1e-5)
                    from=double(anchor)-dur;
                else dur=double(anchor)-from;
                if(playing<0) playing=int((step+count-1)%count);
                int seam=playing;
                while(dur>double(tape.size())*.9) { dur*=.5; from=double(anchor)-dur; }
                double begin=(p[185+seam]-50)*.01*dur;
                double finish=(p[185+(seam+1)%count]-50)*.01*dur;
                double span=std::max(1.,dur+finish-begin);
                if(!a.active || a.anchor!=anchor) { a.walk=0; a.anchor=anchor; }
                double walk=a.walk;
                a.walk+=speed;
                int64_t cycle=int64_t(walk/span);
                double phase=walk-double(cycle)*span;
                if(reverse) phase=std::max(0.,span-1-phase);
                double at=from+begin+phase;
                if(at>=0 && at<double(w-1) && at>=double(w)-double(tape.size())) y=read(at);
                if(w>1 && (a.cycle!=cycle || (!manual && a.started!=step))) {
                    // Only bridge the underlying level. A drum can start
                    // with an impulse on the very first frame of the slice.
                    Stereo prev=read(at+(reverse?1:-1));
                    auto edge=[](double x,double old) {
                        return std::abs(x)>std::abs(old)+.05?x-old:0.;
                    };
                    attack={edge(y.l,prev.l),edge(y.r,prev.r)};
                    a.started=step; a.cycle=cycle;
                    a.fade=fade; a.join=a.last-y+attack;
                }
            } else if(id==7) {
                double steps=s88m::exp2(16-14*val);
                y={std::round(x.l*steps)/steps,std::round(x.r*steps)/steps};
            } else if(id==8) {
                double hz=40*s88m::exp2(9*val);
                a.low=(a.low+(x-a.low)*(1-s88m::exp(-6.283185307*hz/sr))).flush();
                y=a.low;
            } else if(id==9) y=x*val;
            else if(id==10) {
                double pan=line?val:2*m-1;
                y={x.l*std::sqrt(1-pan),x.r*std::sqrt(1+pan)};
            }
        }
        if(id!=3 && id<11) {
            if(w>1 && a.active!=on) {
                a.fade=fade; a.join=a.last-y+attack;
            }
            a.active=on;
            if(!on) a.cycle=-3;
            if(a.fade>0) {
                double t=std::min(1.,double(a.fade--)/fade);
                y=y+a.join*(t*t*(3-2*t));
            }
        }
        x=a.last=y;
    }
    void meters(float* m) const {
        m[4]=float(step<0?-1:double(step%count)+frac);
        m[5]=float((playing+1)*2+int(play||manual)+128*(std::max<int64_t>(step,0)%65536));
        for(int k=0;k<10;k++) {
            int word=0;
            for(int j=0;j<4;j++) word|=int(std::min(63.,std::sqrt(double(light[k*4+j]))*63))<<(6*j);
            m[6+k]=float(word);
        }
    }
};
}
