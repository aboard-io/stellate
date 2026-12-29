#pragma once
#include "Pitch.h"
#include "Taps.h"

namespace s88::lab {
// A single time base and one set of pitch marks, as in a sung take.
// Look ahead for the next grain and three frames of context. Delay the
// key and chord with the sound, including when a speech part comes first.
struct Choir {
    struct Frame {
        intone::Pair x;
        float key;
        int note,root;
        uint16_t chord;
    };
    enum Source { VoiceIn, Return, Keys, Ensemble, Pair, Diatonic=Return };
    struct Voice {
        intone::Shifter sh;
        Harmonizer keys;
        Resonator string;
        Vocoder bank;
        int kind=0,style=0,last=-1;
        double phase=0,interval=0,opening=0;
        // A bend after the voices acts at their individual pitch marks.
        double bend=0,colour=0,retune=0;
        double turns[3]{};
        float heard=0;
        Stereo low;
        // Shift first, then delay the singer. Moving the source under
        // today's marks was especially rough at a change of register.
        std::vector<intone::Pair> delay;
        int filled=0;
        DelayLine copies;
        struct Singer {
            double lag,phase,rate,pan;
        } singers[12];
        unsigned seed=1;
        float feedbackSample=0,air=0;
        double random() {
            seed=seed*1664525u+1013904223u;
            return (seed>>8)/16777216.;
        }
        void spread(double sr,double timing,double width,double cents,
                    double breath,float& l,float& r) {
            float x=.5f*(l+r);
            copies.push(x);
            Stereo out{};
            // A slowly moving read point gives each singer a different
            // pitch. Deeper excursions at lower rates keep the same cents.
            for(auto& s:singers) {
                s.phase+=s.rate/sr;
                if(s.phase>=1) s.phase-=1;
                double pitchBend=s88m::sin(6.283185307*s.phase)*cents/(10878*s.rate);
                double lagTime=.042+(s.lag-.030)*timing+pitchBend;
                float sample=copies.tap(lagTime*sr);
                double pan=s.pan*width;
                out.l+=sample*(1-pan);
                out.r+=sample*(1+pan);
            }
            // Shape a little air with the phrase. Never excite a rest.
            air+=(std::abs(x)-air)*float(std::min(1.,180/sr));
            if(air<1e-15f) air=0;
            double noise=breath*air*.07;
            l=float(out.l*.23+noise*(2*random()-1));
            r=float(out.r*.23+noise*(2*random()-1));
        }
        void reset() {
            std::fill_n(turns,3,0.);
            sh={}; keys.reset(); string.reset(); bank.reset();
            low={}; filled=0;
            copies.clear();
            feedbackSample=air=0; seed=1;
            for(int i=0;i<12;i++) {
                singers[i]={.005*(i+random()),random(),.28+.38*random(),
                            (i%2?1:-1)*(.4+.6*random())};
            }
            last=-1; interval=opening=phase=heard=0;
        }
    } voices[8];
    intone::Ear ear;
    intone::Point history[32]{},point;
    std::vector<Frame> line;
    int64_t now=0,t=0,mask=0;
    int target=-1,lost=0,late=0,notes=0;
    uint16_t allow=0;
    int selected=62;
    bool exception=false;
    double strength=0,offset=0;
    float period=0,recent=0,held=0,slow=0,pull=0,key=0,lead=0;
    double leadGain=1,opening=1,alignment=0,mark=0,gain=1,move=0,throat=0;
    double step[3]{},applied=0;
    bool external=false,locked=false,told=false,analyse=false;
    Stereo solo;
    const double* v=nullptr;
    FxCtx song;
    TapGrSink* sink=nullptr;

    void prepare(double sr) {
        ear=intone::Ear(int(sr));
        late=intone::delay(sr);
        int size=1024;
        while(size<sr*.2) size*=2;
        line.resize(size); mask=size-1;
        for(auto& a:voices) {
            a.copies.init(size_t(sr*.38)+2);
            a.delay.resize(int(sr*.03)+2);
            a.keys.prepare(sr); a.string.prepare(sr); a.bank.prepare(sr);
        }
    }
    void reset() {
        now=t=0; mark=held=slow=pull=lead=0;
        period=recent=0; lost=0; target=-1; locked=false;
        std::fill_n(history,32,intone::Point{});
        std::fill_n(step,3,0.);
        std::fill_n(ear.ring,ear.mask+1,0.f);
        ear.range(50);
        point={};
        for(auto& a:voices) a.reset();
    }
    void set(const double* knobs,const float* p,const int* order) {
        v=knobs;
        notes=int(norm(v[4])*3+.5);
        allow=0;
        selected=12+int(p[213]+.5);
        exception=p[214]>=50;
        offset=(p[215]-50)*.02;
        strength=norm(p[216]);
        for(int i=0;i<12;i++) if(p[201+i]>=50) allow|=1<<i;
        bool was=analyse;
        analyse=intone::listens(p);
        if(!now) { alignment=analyse?1:0; opening=1; }
        else if(was!=analyse) opening=0;
        if(was!=analyse) {
            std::fill_n(history,32,intone::Point{});
            point={}; target=-1; period=recent=held=pull=0;
            locked=false;
            if(analyse) {
                ear.range(50);
                ear.left+=int((ear.hop-now%ear.hop)%ear.hop);
            }
        }
        for(int i=0;i<8;i++) {
            auto& a=voices[i];
            int k=9+9*i,kind=int(norm(v[k])*9+.5),style=int(norm(v[k+4])*4+.5);
            if(a.kind!=kind || a.style!=style) a.reset();
            a.kind=kind; a.style=style;
        }
        // Fold later pitch changes into each source. This keeps the
        // formants and stereo image without shifting a choir as one note.
        double shift=0,colour=0,retune=0;
        for(int j=7;j>=0;j--) {
            int i=order[j],k=9+i*9;
            auto& a=voices[i];
            a.bend=shift; a.colour=colour; a.retune=retune;
            if(!a.kind || a.kind==2 || a.kind>4 || a.style) continue;
            double mix=norm(v[k+8]);
            if(a.kind==1) retune+=mix;
            if(a.kind==3) shift+=mix*((v[k+1]-50)*.24+(v[k+3]-50)*.006);
            colour+=mix*(v[k+2]-50)*.12;
        }
    }
    void begin(int n) { told=sink && sink->beginPitch(n); }
    void tell(int i) {
        if(told && point.period>0) sink->pitchAt(i,point.semis,lead);
    }
    void meters(float* m) const {
        m[0]=float(song.chord);
        m[1]=lead;
        for(int i=0;i<8;i++) m[i+2]=voices[i].heard;
    }
    float tuned(int k) const { return song.tune?song.tune[k]:float(k); }
    void aim() {
        if(point.period == 0) {
            // Coast on the same marks through a short weak syllable.
            if(++lost>6) { target=-1; held=pull=0; locked=false; }
            return;
        }
        lost=0;
        if(target<0 || std::abs(point.semis-slow)>1.2) {
            slow=point.semis;
            held=0;
        }
        held=std::min(1.f,held+.025f);
        slow+=.04f*(point.semis-slow);
        float heard=float(point.semis+held*norm(v[5])*(slow-point.semis));
        float want=intone::correction(song,heard,target);
        bool one=exception && target==selected;
        double speed=scale(v[2],5,1000);
        double shift=one?want*strength+offset:want*norm(v[1]);
        pull+=float((shift-pull)*(1-s88m::exp(-5/speed)));
        // Correction follows the slow centre of the lead. A harmony
        // ratio needs the actual period under the marks, even in a slide.
        const double input=point.semis;
        // Prefer common tones. Keep the singer on the requested side of
        // the lead and discourage both large jumps and doubled unisons.
        for(int i=0;i<8;i++) {
            auto& a=voices[i];
            if(a.kind!=2 || a.style>Diatonic) continue;
            double d=(v[10+9*i]-50)*.24,best=1e6;
            int found=-1;
            for(int k=0;k<128;k++) {
                if(a.style!=Diatonic && song.chord && notes<2 ? !(song.chord&(1<<(k%12))) :
                   !(song.scale&(1<<((k-song.keyPc+12)%12)))) continue;
                const double delta=tuned(k)-input;
                double cost=std::abs(delta-d);
                // Scale follows the nearest degree instead of holding
                // a common chord tone as the lead moves.
                if(a.style==Diatonic && target>=0) {
                    cost=std::abs(tuned(k)-tuned(target)-d);
                    if(cost<best) { best=cost; found=k; }
                    continue;
                }
                if(d*delta<0) cost+=8;
                // Leave room for a moving lead. Avoid a second, even
                // when it would mean holding a convenient common tone.
                if(std::abs(d)>=3 && std::abs(delta)<2.55) cost+=6;
                if(a.last>=0) cost+=.24*std::abs(k-a.last)-(k==a.last?.55:0.);
                for(int j=0;j<i;j++)
                    if(voices[j].kind==2 && voices[j].last==k) cost+=7;
                if(cost<best) { best=cost; found=k; }
            }
            a.last=found;
            a.interval=found<0?d:tuned(found)-input;
        }
    }
    void chord() {
        int n=0,root=song.chordRoot>=0?song.chordRoot:song.keyPc;
        int degree=0;
        for(int j=0;j<36 && n<3;j++) {
            int k=48+root+j;
            if(song.chord ? !(song.chord&(1<<(k%12))) :
               !(song.scale&(1<<((k-song.keyPc+12)%12))) || (degree++&1)) continue;
            step[n++]=440*s88m::exp2((tuned(k)-69+(v[0]-50)*.48)/12)/ear.rate;
        }
        while(n<3) step[n++]=0;
    }
    intone::Pair at(int64_t i) const {
        return i<0 || i>=now ? intone::Pair{} : line[i&mask].x;
    }
    Stereo push(Stereo x,const FxCtx& c,int i,double trim) {
        line[now&mask]={{float(x.l),float(x.r)},c.side?c.side[i]:0,c.note,c.chordRoot,c.chord};
        t=now++-(analyse?late:0);
        alignment+=std::clamp(double(analyse)-alignment,-1./PDC_FADE,1./PDC_FADE);
        float sample=float((x.l+x.r)*.5);
        if(!analyse) ear.hold(sample);
        else if(ear.push(sample)) {
            auto p=ear.last;
            // At an overlap, the common period can beat the singer's
            // own peak. Prefer a clear nearby peak over a huge fall.
            if(p.period != 0 && recent-p.semis>24 && lost<24) {
                for(int j=1;j<ear.count;j++) {
                    auto q=ear.peaks[j];
                    if(q.sure>.72f && std::abs(q.semis-recent)<7) {
                        p=q;
                        break;
                    }
                }
            }
            history[((now-ear.half)/ear.hop)&31]=p;
        }
        if(alignment==double(analyse)) opening=std::min(1.,opening+200./ear.rate);
        if(!i || now==1) song=c;
        Frame f=t<0?Frame{{},0,-1,-1,0}:line[t&mask];
        song.note=f.note; song.chord=f.chord; song.chordRoot=f.root;
        song.keyPc=c.keyPc; song.scale=c.ownScale?4095:c.scale;
        if(notes) {
            int chosen=notes==1?song.chord:notes==2?4095:allow;
            if(chosen) { song.keyPc=0; song.scale=uint16_t(chosen); }
            if(notes>=2) { song.chord=0; song.chordRoot=-1; }
        }
        key=f.key; external=c.side; song.side=external?&key:nullptr;
        gain=trim; move=(v[0]-50)*.48; throat=(v[3]-50)*.24;
        if(t>=0 && t%ear.hop==0) {
            point=analyse?intone::steady(history,t/ear.hop):intone::Point{};
            // A transition can correlate at a multiple of both periods.
            // Trust a large jump only if the next 30 ms support it.
            if(point.period != 0 && (!locked || std::abs(point.semis-recent)>7)) {
                int votes=0;
                for(int j=1;j<=6;j++) {
                    auto next=history[(t/ear.hop+j)&31];
                    if(next.period != 0 && std::abs(next.semis-point.semis)<2) ++votes;
                }
                if(votes<4) point={};
                locked=false; mark=double(t);
            }
            // Reject noisy attacks even if the neighbouring vowels agree.
            if(c.percussion || history[(t/ear.hop)&31].sure<.68*norm(v[8])) point={};
            // Two overlapping notes can share a spurious low period
            // for longer than the lookahead. Let the lead through alone
            // until a fall of more than two octaves has lasted 120 ms.
            if(point.period != 0 && recent-point.semis>24 && lost<24) point={};
            if(point.period != 0) {
                recent=point.semis;
                period=point.period;
            }
            if(analyse) aim();
            chord();
        }
        if(point.period == 0 && locked && double(t)>=mark) mark+=period;
        if(point.period>0 && double(t)>=mark) {
            auto mono=[&](int64_t j){ auto y=at(j); return y.l+y.r; };
            mark+=intone::steer(locked,mark,point.period,mono)+point.period;
            locked=true;
        }
        applied=0;
        lead=point.period != 0?point.semis:0;
        auto old=at(now-1-late);
        Stereo dry=blend(x,{old.l,old.r},alignment);
        leadGain=1; solo=dry*trim;
        return dry;
    }
    void part(int i,Stereo& x) {
        auto& a=voices[i];
        int id=a.kind;
        if(!id || t<0) return;
        auto p=v+9+9*i;
        double amount=norm(p[8])*opening,interval=(p[1]-50)*.24;
        double colour=(p[2]-50)*.12,fine=(p[3]-50)*.006;
        float l=float(x.l),r=float(x.r),y=0,z=0;
        if(id==5) {
            float controls[]={float(a.style==Keys?1:a.style==Pair?0:2),float(std::round(norm(p[1])*11)),
                              float(p[5]),float(100-p[6])};
            a.string.transpose=move+a.bend+a.retune*pull;
            a.string.process(controls,&l,&r,&y,&z,1,song);
            // A held note at a string's exact pitch can build up
            // over hundreds of cycles. Keep the quiet decay linear.
            auto limit=[](float v) {
                float over=std::max(0.f,std::abs(v)-.5f);
                return over>0?std::copysign(.5f+over/(1+2*over),v):v;
            };
            y=limit(y);
            z=limit(z);
        } else if(id>=6) {
            float mod=(l+r)*.5f;
            if(a.style!=Pair) {
                double carrier=0;
                if(a.style==Keys) carrier=key;
                else {
                    double speed=s88m::exp2((a.bend+a.retune*pull)/12);
                    for(int j=0;j<3;j++) {
                        auto& ph=a.turns[j];
                        ph+=step[j]*speed;
                        ph-=std::floor(ph);
                        // Soften the saw discontinuity over two samples.
                        double ramp=ph-.5,inc=step[j]*speed;
                        if(ph<inc) {
                            double u=1-ph/inc;
                            ramp+=.5*u*u;
                        } else if(ph>1-inc) {
                            double u=1-(1-ph)/inc;
                            ramp-=.5*u*u;
                        }
                        carrier+=ramp*.22;
                    }
                }
                l=r=float(carrier);
                song.side=&mod;
            }
            float controls[]={float(p[5]),float(p[6]),float(v[8]),float(v[3]+(colour+a.colour)*100/24)};
            a.bank.speech=id; a.bank.colour=float(norm(p[2]));
            a.bank.process(controls,&l,&r,&y,&z,1,song);
            song.side=external?&key:nullptr;
        } else if(a.style && id!=4 && !(id==2 && a.style==Diatonic)) {
            const bool echo=id==3 && a.style==Return;
            const bool choir=id==3 && a.style==Ensemble;
            float controls[]={float(12+interval+move+a.bend),float(a.style==Pair?2:id==2),
                              float(choir?0:std::abs(p[3]-50)*2),float(echo || choir?0:v[7])};
            if(echo) {
                // The two shifting heads contribute 20 ms on average.
                double delay=(.08+.30*norm(p[5]))*ear.rate;
                float feedback=float(.9*norm(p[6]));
                a.copies.push(.5f*(l+r)+feedback*a.feedbackSample);
                l=r=a.copies.tap(delay);
            }
            if(id==1) {
                float snap[]={float(move),0,float((scale(v[2],5,1000)-1)/1.99),float(v[1])};
                a.keys.snapNote(snap,&l,&r,&y,&z,1,song);
            } else a.keys.process(controls,&l,&r,&y,&z,1,song);
            if(echo) {
                a.feedbackSample=y/std::sqrt(1+y*y);
                if(std::abs(a.feedbackSample)<1e-18f) a.feedbackSample=0;
            }
            if(choir) a.spread(ear.rate,norm(v[6]),norm(v[7]),
                               30*norm(p[3]),norm(p[6]),y,z);
            a.heard=song.note<0?0:tuned(song.note)+a.keys.shiftNow();
        } else {
            const bool harmony=id==2;
            a.phase+=(.43+.047*i)/ear.rate;
            a.phase-=std::floor(a.phase);
            double drift=harmony?s88m::sin(6.283185307*a.phase+i)*.055:0;
            double d=move+fine+(harmony?a.interval+drift:id==1?pull:id==3?interval:0);
            if(harmony) d+=a.bend+a.retune*pull-applied;
            double lag=harmony?norm(v[6])*.03*ear.rate*(1.-.045*i):0;
            auto read=[&](double where) {
                auto get=[&](int64_t j){ return at(j); };
                return where<0?intone::Pair{}:intone::between(where,get);
            };
            auto nearest=[&](double where){
                return mark+std::round((where-mark)/period)*period;
            };
            double form=throat+colour+(harmony?a.colour:0);
            // A grain keeps its own throat speed throughout a glide.
            // Release on the old period, never on a one-sample grain.
            float fade=1/std::max(2*period,.005f*float(ear.rate));
            bool shift=point.period != 0 && (std::abs(d)>=.005 || form != 0);
            auto b=a.sh.run(double(t),double(t),period,float(s88m::exp2(d/12)),float(s88m::exp2(form/12)),
                            shift?1:0,fade,read,nearest);
            Stereo voice=Stereo{b.l,b.r}*gain;
            if(!harmony) {
                // Replace just the lead. Earlier voices and string tails remain.
                x=x+(voice-solo)*(amount*leadGain);
                solo=blend(solo,voice,amount);
                move+=amount*(d-move);
                throat+=amount*(form-throat);
                if(id==1) applied+=amount*pull;
                if(lead != 0 && amount != 0) lead=float(point.semis+d);
                return;
            }
            const double gate=point.period != 0?1:0;
            a.opening+=std::clamp(gate-a.opening,-double(fade),
                                  std::min(double(fade),65./ear.rate));
            a.heard=gate != 0 && amount != 0?float(point.semis+d):0;
            const double cut=a.interval>0?210:115;
            a.low=(a.low+(voice-a.low)*(1-s88m::exp(-6.283185307*cut/ear.rate))).flush();
            voice=(voice-a.low)*a.opening;
            int size=int(a.delay.size()),head=int(t%size);
            a.delay[head]={float(voice.l),float(voice.r)};
            a.filled=std::min(size,a.filled+1);
            auto delayed=[&](int64_t n) {
                return n<0 || n>t || t-n>=a.filled?intone::Pair{}:a.delay[n%size];
            };
            int whole=int(lag);
            auto earlier=delayed(t-whole-1),later=delayed(t-whole);
            auto sample=blend({later.l,later.r},{earlier.l,earlier.r},lag-whole);
            double pan=(p[7]-50)*.02*norm(v[7]);
            voice={sample.l*std::sqrt(1-pan),sample.r*std::sqrt(1+pan)};
            // Small blends leave the lead out in front. Full blend
            // still isolates the singer for tuning by ear.
            double dry=1-amount*amount*a.opening;
            leadGain*=dry;
            x=x*dry+voice*amount;
            return;
        }
        leadGain*=1-amount;
        x=blend(x,{y,z},amount);
    }
};
} // namespace s88::lab
