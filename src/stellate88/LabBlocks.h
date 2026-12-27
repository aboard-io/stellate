// Shared sample blocks for paths expanded from libraries/labs. State belongs to one insert.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88::lab {
inline double clean(double x) { return std::isfinite(x) && std::abs(x) >= 1e-60 ? x : 0; }
inline double norm(double x) { return std::clamp(x, 0., 100.) * .01; }
inline double db(double x) { return s88m::exp2(x / 6.020599913279624); }
inline double scale(double x, double lo, double hi) { return lo * s88m::pow(hi/lo, norm(x)); }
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

struct Movement {
    double phase[4]{}, src[8]{}, ear = 0;
    void tick(const float* p, double sr, double peak, bool gate) {
        for (int i=0;i<4;++i) {
            const float* q = p+3*i;
            double t = phase[i]+norm(q[2]);
            t -= std::floor(t);
            switch (int(norm(q[1])*3+.5)) {
            case 0: src[i+1] = s88m::sin(t*6.283185307179586); break;
            case 1: src[i+1] = 1-4*std::abs(t-.5); break;
            case 2: src[i+1] = 2*t-1; break;
            default: src[i+1] = t < .5 ? 1 : -1;
            }
            phase[i] += 16/sr*scale(q[0],.02,20);
            phase[i] -= std::floor(phase[i]);
        }
        auto follow = [sr](double& level, double goal, double ms) {
            level = clean(level+(goal-level)*(1-s88m::exp(-16000/(sr*ms))));
        };
        for (int i=0;i<2;++i)
            follow(src[5+i],gate,gate ? scale(p[12+i*2],1,2000) : scale(p[13+i*2],5,5000));
        follow(ear,peak,peak>ear ? scale(p[16],1,1000) : scale(p[17],5,5000));
        double t = std::clamp((ear-.015849)/(.251189-.015849),0.,1.);
        src[7] = t*t*(3-2*t);
    }
    double depths[32]{};
    static bool movesMix(const float* rows) {
        for (int i=0;i<32;++i,rows+=3) if (rows[0]>=.5 && rows[1]>=98.5 && rows[1]<99.5) return true;
        return false;
    }
    double route(const float* rows, double* values, int count, const bool* steps,int end=100) {
        double mix=0, next[32]{};

        for (int i=0;i<32;++i,rows+=3) {
            int code = int(std::clamp(rows[0],0.f,100.f)+.5f), k = int(std::clamp(rows[1],0.f,100.f)+.5f);
            int via = code/8;
            if (!(code%8) || via>7) continue;
            double v = !via ? 1 : via<=4 ? .5+.5*src[via] : src[via];
            const double amount=src[code%8]*v*(200*norm(rows[2]+depths[i])-100);
            if (k==99) mix+=amount*.01;
            else if (k>=64 && k<96) next[k-64]+=amount;
            else if (k<count && (k>=end || !steps[k])) values[k]+=amount;
        }
        std::copy_n(next,32,depths); // feedback takes one control interval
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
