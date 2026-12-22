#pragma once
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88::eng {
// A near-field pair looking down at two radiators. Coordinates run from
// bass to treble and from the far edge to the player. Distances in metres.
struct Capture {
    struct Path {
        float delay, gain;
    };
    struct Ear {
        Path to[2], now[2];
        float air, target;
        float low;
    } ear[2];
    float history[2][256];
    int at;
    float rate, split, blend, wet;
    bool ready = false;

    static bool supports(int type) {
        return type==OP_PIANO || type==OP_PHYS || type==OP_GUITAR || type==OP_STRUCK ||
               type==OP_BRASS || type==OP_WIND || type==OP_BUILT;
    }
    void prepare(const Patch& p, int type, int key, float sr) {
        const bool grand = type==OP_PIANO;
        const float width = grand ? 1.38f : .55f;
        const float depth = grand ? 1.65f : .84f;
        const float x = grand ? std::clamp((key-21)/87.f,.04f,.96f) : .5f;
        const float h = .12f + .009f*p.micHeight;
        rate = std::min(1.f, 95.f/sr);
        split = std::min(1.f, 4200.f/sr);
        wet = p.micPair ? 1.f : 0.f;
        for (int i=0;i<2;++i) {
            Ear& e=ear[i];
            const float mx=(i?p.micRX:p.micLX)*.01f, my=(i?p.micRY:p.micLY)*.01f;
            for(int j=0;j<2;++j) {
                // The bridge fans out toward the tail in the bass.
                const float dx=width*(mx-(j ? .22f+.55f*x : x));
                const float dy=depth*(my-(j ? (grand ? .21f+.34f*x : .29f) : .83f));
                const float d=std::sqrt(h*h+dx*dx+dy*dy);
                const float axis=h/d;
                const float polar=p.micPattern==0 ? 1.f : p.micPattern==1 ? .5f+.5f*axis : axis;
                e.to[j]={std::min(254.f,d*sr/343.f),polar*.95f/(.43f+d)};
                if(!ready)e.now[j]=e.to[j];
            }
            e.target=std::min(1.f,51000.f/(sr*(1+2*h)));
            if(!ready){e.low=0;e.air=e.target;}
        }
        if(!ready) {
            for(auto& line:history)std::fill_n(line,256,0.f);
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
                const float a=history[j][(at-n)&255], b=history[j][(at-n-1)&255];
                sum+=q.gain*(a+(b-a)*(q.delay-n));
            }
            e.air+=rate*(e.target-e.air);
            e.low+=e.air*(sum-e.low);
            (i?r:l)=signal+blend*(e.low-signal);
        }
        at=(at+1)&255;
    }
};
}
