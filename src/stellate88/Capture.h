#pragma once
#include "CaptureTable.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88::eng {
// A near-field pair looking at two radiators: where the instrument is played or its edge sounds, and its body. Each
// instrument has its own size and places (CaptureTable.h, from the drawings in the Studio), and a key its own along them.
// Coordinates run across the drawing and down it (a piano: bass to treble, tail to player). Distances in metres.
constexpr int captureLine = 512; // (3.6 m of air at 48 kHz)
template <int N> const CaptureShape& captureAt(const CaptureShape (&t)[N], int wave) { return t[std::clamp(wave, 0, N - 1)]; }
inline const CaptureShape& captureShape(int type, int wave) {
    return type==OP_PIANO ? captureAt(CAPTURE_PIANO, wave) : type==OP_GUITAR ? captureAt(CAPTURE_GUITAR, wave) :
           type==OP_STRUCK ? captureAt(CAPTURE_STRUCK, wave) : type==OP_BRASS ? captureAt(CAPTURE_BRASS, wave) :
           type==OP_WIND ? captureAt(CAPTURE_WIND, wave) : type==OP_BUILT ? captureAt(CAPTURE_BUILT, wave) :
           type==OP_HAND ? captureAt(CAPTURE_HAND, wave) : type==OP_NET ? captureAt(CAPTURE_NET, wave) :
           type==OP_FORMANT ? captureAt(CAPTURE_FORMANT, wave) : type==OP_WILD ? captureAt(CAPTURE_WILD, wave) :
           captureAt(CAPTURE_PHYS, wave);
}
struct Capture {
    struct Path {
        float delay, gain;
    };
    struct Ear {
        Path to[2], now[2];
        float air, target;
        float low;
    } ear[2];
    float history[2][captureLine];
    int at;
    float rate, split, blend, wet;
    bool ready = false;

    static bool supports(int type) {
        return type==OP_PIANO || type==OP_PHYS || type==OP_GUITAR || type==OP_STRUCK ||
               type==OP_BRASS || type==OP_WIND || type==OP_BUILT || type==OP_HAND ||
               type==OP_NET || type==OP_FORMANT || type==OP_WILD;
    }
    // A choir, a crowd and an orchestra are many sources side by side: what differs between the ears stays under the pair.
    static bool wide(int type) { return type==OP_FORMANT || type==OP_WILD; }
    void prepare(const Patch& p, int type, int wave, int key, float sr) {
        const CaptureShape& s = captureShape(type, wave);
        const float t = std::clamp((float(key)-s.lo)/(s.hi-s.lo), 0.f, 1.f);
        const float px[2] = { s.ax0+t*(s.ax1-s.ax0), s.bx0+t*(s.bx1-s.bx0) };
        const float py[2] = { s.ay0+t*(s.ay1-s.ay0), s.by0+t*(s.by1-s.by0) };
        const float h = .12f + .009f*p.micHeight;
        rate = std::min(1.f, 95.f/sr);
        split = std::min(1.f, 4200.f/sr);
        wet = p.micPair ? 1.f : 0.f;
        for (int i=0;i<2;++i) {
            Ear& e=ear[i];
            const float mx=(i?p.micRX:p.micLX)*.01f, my=(i?p.micRY:p.micLY)*.01f;
            for(int j=0;j<2;++j) {
                const float dx=s.w*mx-px[j], dy=s.d*my-py[j];
                const float d=std::sqrt(h*h+dx*dx+dy*dy);
                const float axis=h/d;
                const float polar=p.micPattern==0 ? 1.f : p.micPattern==1 ? .5f+.5f*axis : axis;
                e.to[j]={std::min(captureLine-2.f,d*sr/343.f),polar*.95f/(.43f+d)};
                if(!ready)e.now[j]=e.to[j];
            }
            e.target=std::min(1.f,51000.f/(sr*(1+2*h)));
            if(!ready){e.low=0;e.air=e.target;}
        }
        if(!ready) {
            for(auto& line:history)std::fill_n(line,captureLine,0.f);
            at=0; blend=wet; lowBody=0; ready=true;
        }
    }
    float lowBody;
    void tick(float signal, float action, bool grand, float& l, float& r) {
        // Other instruments approximate the two radiators by separating
        // the contact band from the slower motion of the resonator.
        lowBody+=split*(signal-lowBody);
        history[0][at]=grand ? action : signal-lowBody;
        history[1][at]=grand ? signal : lowBody;
        blend+=rate*(wet-blend);
        for(int i=0;i<2;++i) {
            Ear& e=ear[i];
            float sum=0;
            for(int j=0;j<2;++j) {
                Path& q=e.now[j];
                q.delay+=rate*(e.to[j].delay-q.delay);
                q.gain+=rate*(e.to[j].gain-q.gain);
                const int n=int(q.delay);
                const float a=history[j][(at-n)&(captureLine-1)], b=history[j][(at-n-1)&(captureLine-1)];
                sum+=q.gain*(a+(b-a)*(q.delay-float(n)));
            }
            e.air+=rate*(e.target-e.air);
            e.low+=e.air*(sum-e.low);
            (i?r:l)=signal+blend*(e.low-signal);
        }
        at=(at+1)&(captureLine-1);
    }
};
}
