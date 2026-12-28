// A desk copy, in keyboard centimetres. Only the track can give the downbeat.
// Finger numbers run from bass to treble on each hand (4 and 5 are thumbs).
#pragma once
#include "PianoScale.h"
#include <algorithm>
#include <cmath>

namespace s88::tabletop {
struct Fingering {
    struct Note {
        float at, end;
        int key, finger = -1;
        float centre = 0;
    };
    static constexpr int page = 1024;
    Note notes[page];
    int count = 0;
    static float place(int key) { return PIANO_SCALE[key-21].key; }
    static bool black(int key) { return (0x54a >> (key%12)) & 1; }
    struct Hand {
        float centre, free[5] {};
        int last = -1, key = 0;
    };
    struct Choice {
        float cost = 1e9f, centre = 0;
        int mask = 0;
    };
    static int bits(int mask) {
        int n = 0;
        for (; mask; mask &= mask-1) ++n;
        return n;
    }
    // Try every ordered subset of the surviving fingers. Slide the palm
    // towards their natural spacing, within the intersection of their spans.
    Choice fit(int h, Hand hand, int from, int to, float radius, int lost, float nerve) const {
        if (from == to) return {0,hand.centre,0};
        const float low = place(notes[to-1].key)-radius, high = place(notes[from].key)+radius;
        if (low > high || to-from > 5 || (lost & (1024<<h))) return {};
        Choice best;
        for (int mask=1; mask<32; ++mask) {
            if ((mask & (lost >> (5*h))) || bits(mask)!=to-from) continue;
            float aim = 0, cost = 0;
            int i = from;
            for (int j=0; j<5; ++j) if ((mask>>j)&1) {
                const auto& n = notes[i++];
                const int thumb = h ? 0 : 4;
                const float x = place(n.key);
                aim += x - (j-2)*radius*.39f;
                if (hand.free[j] > n.at+.001f) cost += 32;
                if (j==thumb && black(n.key)) cost += 2;
                if (hand.last>=0 && hand.key!=n.key) {
                    const int dir = n.key > hand.key ? 1 : -1;
                    // Crossing a thumb costs less than turning the whole wrist.
                    if ((j-hand.last)*dir<=0)
                        cost += j!=hand.last && (j==thumb || hand.last==thumb) ? 2 : 7;
                }
                if (to==from+1 && to<count && std::abs(notes[to].key-n.key)<6) {
                    const int dir = notes[to].key-n.key;
                    if ((j==4 && dir>0) || (!j && dir<0)) cost += 3;
                }
                cost += .21f*std::max(0.f,h ? -x-7 : x+7);
            }
            // Leave half a millimetre for carriage settling where possible.
            const float margin = std::min(.05f,(high-low)*.45f);
            const float centre = std::clamp(aim/(to-from),low+margin,high-margin);
            cost += std::fabs(centre-hand.centre)*(1.25f-.65f*nerve);
            cost += .48f*std::fabs(centre-(h?9:-15));
            if (cost<best.cost) best = {cost,centre,mask};
        }
        return best;
    }
    void plan(float radius, int lost, float nerve) {
        std::sort(notes,notes+count,[](const Note& a,const Note& b){
            return a.at!=b.at ? a.at<b.at : a.key<b.key;
        });
        Hand hand[2] {{-15},{9}};
        for (int a=0; a<count;) {
            int end = a+1;
            while (end<count && notes[end].at==notes[a].at) ++end;
            for (int i=a;i<end;++i) notes[i].finger=-1;
            // Split each chord. Allow crossed hands, charging clearance.
            Choice winner[2];
            int first[2] {};
            float best=1e9f;
            for (int last=std::min(end,a+10); last>a && best==1e9f; --last)
                for (int split=std::max(a,last-5);split<=std::min(a+5,last);++split)
                    for (int cross=0;cross<2;++cross) {
                        if (cross && (split==a || split==last)) continue;
                        auto l=fit(cross,hand[cross],a,split,radius,lost,nerve);
                        auto r=fit(1-cross,hand[1-cross],split,last,radius,lost,nerve);
                        const float cost=l.cost+r.cost+(cross ? 6 : 0);
                        if (cost>=best) continue;
                        best=cost; winner[cross]=l; winner[1-cross]=r;
                        first[cross]=a; first[1-cross]=split;
                    }
            for (int h=0;h<2;++h) {
                auto& p=hand[h];
                for (int j=0;j<5;++j) if ((winner[h].mask>>j)&1) {
                    auto& n=notes[first[h]++];
                    n.finger=h*5+j; n.centre=p.centre=winner[h].centre;
                    p.last=j; p.key=n.key; p.free[j]=n.end;
                }
            }
            a=end;
        }
    }
};
}
