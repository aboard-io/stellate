// Shared sample blocks for paths expanded from libraries/labs. State belongs to one insert.
#pragma once
#include "Maths.h"
#include "Pdc.h"
#include <algorithm>
#include <cmath>

namespace s88::lab {
inline double clean(double x) { return std::isfinite(x) && std::abs(x) >= 1e-60 ? x : 0; }
inline double norm(double x) { return std::isfinite(x) ? std::clamp(x,0.,100.)*.01 : 0.; }
inline double db(double x) { return s88m::exp2(x / 6.020599913279624); }
inline double scale(double x, double lo, double hi) { return lo * s88m::pow(hi/lo, norm(x)); }
// A quarter turn at the split keeps opposite dry paths from nulling
// halfway through a fade. Run the state even at the ends of the fade.
inline double bridge(double diff,double pole,double& state) {
    double v=state-pole*diff;
    state=clean(diff+pole*v);
    return v;
}
inline double motionCorner(const float* p) {
    if(norm(p[4])*11>=.5) return 0;
    for(int k=9;k<89;k+=10)
        if(norm(p[k])*12>=.5 && p[k+1]>=25) return scale(p[k+6],30,5000);
    return 0;
}
struct Stereo {
    double l = 0, r = 0;
    Stereo operator+(Stereo x) const { return {l+x.l, r+x.r}; }
    Stereo operator-(Stereo x) const { return {l-x.l, r-x.r}; }
    Stereo operator*(double x) const { return {l*x, r*x}; }
    Stereo flush() const { return {clean(l), clean(r)}; }
};
inline Stereo blend(Stereo d, Stereo w, double m) { return d*(1-m)+w*m; }

// Fourth-order Linkwitz–Riley, using Furnace's TPT equations. The dry reference
// runs the same tree, including during moves. No delay lines or fixed latency.
struct Split {
    static constexpr double k = 1.4142135623730951;
    struct Pole {
        Stereo a,b;
        void run(Stereo x, double g, Stereo& low, Stereo& high) {
            const Stereo band = (a+(x-b)*g)*(1/(1+g*(g+k)));
            low = b+band*g;
            high = x-band*k-low;
            a = (band*2-a).flush();
            b = (low*2-b).flush();
        }
    } first, second, third;
    Stereo run(Stereo x, double g, Stereo& high) {
        Stereo low, skip;
        first.run(x,g,low,high);
        second.run(low,g,low,skip);
        third.run(high,g,skip,high);
        return low;
    }
};
struct Tree {
    Split split[3], match[3];
    void run(Stereo x, const double* g, int cuts, Stereo* bands) {
        int m = 0;
        for (int i=0;i<cuts;++i) {
            for (int j=0;j<i;++j) {
                Stereo high;
                auto low = match[m++].run(bands[j],g[i],high);
                bands[j] = low+high;
            }
            bands[i] = split[i].run(x,g[i],x);
        }
        bands[cuts] = x;
    }
};

// The same two taps and timing as PdcLine, including a second change
// before the first has landed. The longest lab lookahead is 32 samples.
struct Dry {
    float ring[2][64]{};
    int at=0, delay=-1, next=0, left=0;
    Stereo run(float l,float r,int want) {
        ring[0][at]=l; ring[1][at]=r;
        if(delay<0) delay=want;
        if(!left && want!=delay) { next=want; left=PDC_FADE; }
        auto tap=[&](int d) {
            int i=(at+64-d)&63;
            return Stereo{ring[0][i],ring[1][i]};
        };
        auto x=tap(delay);
        if(left) {
            x=blend(x,tap(next),1.-double(--left)/PDC_FADE);
            if(!left) delay=next;
        }
        at=(at+1)&63;
        return x;
    }
};

struct Movement {
    double phase[4]{}, src[8]{}, ear = 0;
    // Clock word: mode (0 Hz, 1 division, 2 follow, 3 multiply, 4 restart),
    // source (song beat or track waves 1..4), numerator and denominator minus one.
    struct Time {
        const int* words=nullptr;
        const double *turns=nullptr,*hz=nullptr;
        double beat=0, seconds=0, bpm=120, offset=0;
        bool running=false;
    };
    int missing=0;
    double before[4]{};
    bool begun[4]{};
    static int index(float v) { return int(norm(v)*100+.5); }
    // Integers keep the original depth and Mix codes. A quarter step
    // selects a field in the second bank without moving any old address.
    static int destination(float v) {
        const int k=index(v);
        return v==k+.25f ? k+100 : k;
    }
    static int used(const float* rows, bool follow=false) {
        int mask=0;
        for(int i=0;i<32;i++,rows+=3) {
            int code=index(rows[0]);
            if(code%8 && code<64) {
                mask|=(1<<(code%8))|(1<<(code/8));
                if(follow && index(rows[1])==3) mask|=128;
            }
        }
        return mask&254;
    }
    void tick(const float* p,double sr,double peak,bool gate,int mask=254,const Time* time=nullptr) {
        missing=0;
        for (int i=0;i<4;++i) {
            if(!(mask & (2<<i))) { begun[i]=false; src[i+1]=0; continue; }
            const float* q = p+3*i;
            unsigned word=time && time->words ? unsigned(time->words[i]) : 0;
            int mode=word&7, source=(word>>3)&7;
            double ratio=(1.+((word>>6)&15))/(1.+((word>>10)&15));
            double rate=scale(q[0],.02,20);
            bool song=time && time->running;
            double t=phase[i];
            if(song && !begun[i]) t=time->seconds*rate;
            if(time && mode>=1 && mode<=4) {
                if(mode>=2 && source && (!time->turns || source>4)) {
                    missing|=2<<i;src[i+1]=0; begun[i]=false; continue;
                }
                double hz=mode==1 || !source ? time->bpm/60 : time->hz[source-1];
                double turns=mode==1 || !source ? time->beat : time->turns[source-1]+time->offset*hz;
                if(mode==4) {
                    if(!begun[i] || std::floor(turns)!=std::floor(before[i]) || turns<before[i])
                        t=hz>0 ? (turns-std::floor(turns))*rate/hz : 0;
                } else if(song || mode!=1) t=turns*(mode==2?1:ratio);
                else rate=hz*ratio;
                before[i]=turns;
            }
            begun[i]=true;
            phase[i]=t+16/sr*rate;
            phase[i]-=std::floor(phase[i]);
            t+=norm(q[2]);
            t -= std::floor(t);
            switch (int(norm(q[1])*3+.5)) {
            case 0: src[i+1] = s88m::sin(t*6.283185307179586); break;
            case 1: src[i+1] = 1-4*std::abs(t-.5); break;
            case 2: src[i+1] = 2*t-1; break;
            default: src[i+1] = t < .5 ? 1 : -1;
            }

        }
        auto follow = [sr](double& level, double goal, double ms) {
            level = clean(level+(goal-level)*(1-s88m::exp(-16000/(sr*ms))));
        };
        for (int i=0;i<2;++i)
            if(mask & (32<<i)) follow(src[5+i],gate,gate ? scale(p[12+i*2],1,2000) : scale(p[13+i*2],5,5000));
        if(!(mask&128)) {ear=src[7]=0;return;}
        follow(ear,peak,peak>ear ? scale(p[16],1,1000) : scale(p[17],5,5000));
        double t = std::clamp((ear-.015849)/(.251189-.015849),0.,1.);
        src[7] = t*t*(3-2*t);
    }
    static bool movesMix(const float* rows) {
        for (int i=0;i<32;++i,rows+=3)
            if (index(rows[0])<64 && index(rows[0])%8 && index(rows[1])==99) return true;
        return false;
    }
    double route(const float* rows, double* values, int count, const bool* steps,int end=100) {
        // A row has at most one outgoing edge. Process leaves first.
        // Cyclic rows in a malformed import never become ready.
        double mix=0, depth[32]{};
        int dependencies[32]{}, queue[32], n=0;
        for(int i=0;i<32;i++) {
            int code=index(rows[3*i]), k=destination(rows[3*i+1]);
            if(code%8 && code<64 && k>=64 && k<96) ++dependencies[k-64];
        }
        for(int i=0;i<32;i++) if(!dependencies[i]) queue[n++]=i;
        for(int j=0;j<n;j++) {
            int i=queue[j];
            auto q=rows+3*i;
            int code=index(q[0]), k=destination(q[1]), via=code/8;
            if (!(code%8) || via>7) continue;
            double v = (missing&(1<<via)) ? 0 : !via ? 1 : via<=4 ? .5+.5*src[via] : src[via];
            const double amount=src[code%8]*v*std::clamp(2*q[2]-100+depth[i],-100.,100.);
            if(k>=100 && k-36<count && (k-36>=end || !steps[k-36])) values[k-36]+=amount;
            else if(k==99) mix+=amount*.01;
            else if(k>=64 && k<96) {
                depth[k-64]+=amount;
                if(!--dependencies[k-64]) queue[n++]=k-64;
            } else if(k<count && (k>=end || !steps[k])) values[k]+=amount;
        }
        for (int k=0;k<count;++k) values[k] = std::clamp(values[k],0.,100.);
        return std::clamp(mix,-1.,1.);
    }
};

// A single prepared plan. Finish the dip before changing its connections.
// Rapid replacements coalesce at the bottom. A return can use silence as the reference.
struct Change {
    double wet = 1;
    bool advance(bool pending, double sr) {
        wet = std::clamp(wet+(pending ? -1/.003 : 1/.006)/sr,0.,1.);
        return pending && wet==0;
    }
};
}
