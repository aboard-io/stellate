// A desk copy in keyboard centimetres. Fingers run from bass to treble
// on each hand. 4 and 5 are thumbs. Times are in sixteenths.
#pragma once
#include "PianoScale.h"
#include <algorithm>
#include <cmath>

namespace s88::tabletop {
struct Fingering {
    struct Note {
        float at, end;
        int key, finger = -1;
        float centre = 0, level = 1, lag = 0, gate = 0;
        int velocity = 100, next = -1, from = 0;
    };
    static constexpr int page = 1024;
    Note notes[page];
    int count = 0;
    static float place(int key) { return PIANO_SCALE[key-21].key; }
    static bool black(int key) { return (0x54a >> (key%12)) & 1; }
    struct Hand {
        float centre, free[5] {}, at=-100;
        int last=-1, key=0, held[5] {};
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
    // Share of the dial's span. In thumb-first order the ring and little
    // fingers have much less freedom than the thumb and index.
    static float width(int h,int a,int b) {
        static constexpr float reach[5][5] = {
            {0,.57f,.76f,.91f,1}, {0,0,.33f,.55f,.72f},
            {0,0,0,.28f,.49f}, {0,0,0,0,.26f}, {}
        };
        return h ? reach[a][b] : reach[4-b][4-a];
    }
    static float turn(int h,int a,int b) {
        const int thumb=h?0:4;
        if (a!=thumb && b!=thumb) return 9;
        constexpr float crossing[]={8,3,1,4,14};
        return crossing[std::abs(a-b)];
    }
    // Follow pitches before assigning hands. Match a chord to the nearest
    // continuing lines, never to another note at the same instant.
    void phrasing() {
        int tail[10], n=0;
        for (int a=0;a<count;) {
            int end=a+1;
            while (end<count && notes[end].at==notes[a].at) ++end;
            int used=0;
            for (int i=end-1;i>=a;--i) {
                auto& q=notes[i]; q.next=q.finger=-1;
                int line=-1; float best=14;
                for (int l=0;l<n;++l) if (!(used>>l&1)) {
                    const auto& old=notes[tail[l]];
                    const float cost=std::abs(old.key-q.key)+2*std::fabs(q.at-old.end)
                        + (old.end>q.at+.01f?10:0);
                    if (cost<best) { best=cost; line=l; }
                }
                if (line>=0) notes[tail[line]].next=i;
                else if (n<10) line=n++;
                else for (int l=0;l<n;++l) if (!(used>>l&1) && (line<0 || tail[l]<tail[line])) line=l;
                if (line>=0) { tail[line]=i; used|=1<<line; }
                // Balance a simultaneous chord even where the hands cross.
                q.level=i==end-1?1.f:.86f;
                q.lag=.00048f*std::min(3,end-1-i);
            }
            a=end;
        }
        // Each line has its own breath. Recognise the opening figure by
        // intervals so that an imitation can enter in another register.
        float start[page], theme[page];
        for (int i=0;i<count;++i) { start[i]=notes[i].at; theme[i]=-100; }
        for (int i=0;i<count;++i) {
            auto& q=notes[i];
            int a=0,b=i;
            for (int j=0;j<3;++j) {
                int u=notes[a].next,v=notes[b].next;
                if (u<0 || v<0 || notes[u].key-notes[a].key!=notes[v].key-notes[b].key) break;
                if (j==2) theme[i]=q.at;
                a=u; b=v;
            }
            const float duration=q.end-q.at;
            const bool last=q.next<0 || notes[q.next].at>q.end+.6f;
            const float interval=last?0:std::abs(notes[q.next].key-q.key);
            if (q.at-start[i]>=24 || theme[i]==q.at) start[i]=q.at;
            const float t=(q.at-start[i])/24;
            const float arc=4*t*(1-t);
            const float high=std::clamp((q.key-49)/15.f,0.f,1.f);
            const float entry=std::clamp(1-(q.at-theme[i])/10,0.f,1.f);
            q.level*= (.68f+.35f*high+.10f*entry)*(.94f+.16f*arc);
            if (last) q.level*=.86f;
            // Let the singing part lead, rolling the lower notes behind it.
            q.lag=std::min(.0031f,q.lag+.00016f+.0013f*(1-arc)+.00085f*(1-high)+(last?.00055f:0));
            q.gate=last?-.18f*duration:interval>4?-.19f*duration:
                   interval==0?-.14f*duration:.065f*std::min(2.f,duration);
            if (!last) { start[q.next]=start[i]; theme[q.next]=theme[i]; }
        }
    }
    Choice fit(int h,const Hand& hand,const int* seq,int size,float radius,int lost,float nerve,float pace,bool release) const {
        if (!size) return {0,hand.centre,0};
        if (lost & (1024<<h)) return {};
        const auto& first=notes[seq[0]];
        if (place(notes[seq[size-1]].key)-place(first.key)>2*radius) return {};
        Choice best;
        for (int mask=1;mask<32;++mask) {
            if ((mask & (lost>>(5*h))) || bits(mask)!=size) continue;
            float aim=0,cost=0,low=-60,high=60;
            int i=0,k[5]={};
            for (int j=0;j<5;++j) {
                if (!(mask>>j&1)) {
                    if (!release && hand.free[j]>first.at+.001f) k[j]=hand.held[j];
                    continue;
                }
                const auto& q=notes[seq[i++]];
                k[j]=q.key;
                const int thumb=h?0:4;
                aim+=place(q.key)-(j-2)*radius*.39f;
                if (hand.free[j]>q.at+.001f && hand.held[j]!=q.key) cost+=100;
                if (j==thumb && black(q.key)) cost+=2;
                if (hand.last>=0) {
                    if (hand.key==q.key) {
                        if (j==hand.last) cost+=13;
                        else if (std::abs(j-hand.last)>1) cost+=3;
                    } else if ((j-hand.last)*(q.key-hand.key)<=0) cost+=turn(h,hand.last,j);
                }
                if (q.next>=0) {
                    const int dir=notes[q.next].key-q.key;
                    if (std::abs(dir)<6 && ((j==4 && dir>0) || (!j && dir<0))) cost+=3;
                }
                cost+=.21f*std::max(0.f,h?-place(q.key)-7:place(q.key)+7);
            }
            bool ok=true;
            for (int j=0;j<5 && ok;++j) if (k[j]) {
                low=std::max(low,place(k[j])-radius);
                high=std::min(high,place(k[j])+radius);
                for (int l=0;l<j;++l) if (k[l]) {
                    float d=place(k[j])-place(k[l]);
                    if (d<=0 || d>2*radius*width(h,l,j)) ok=false;
                }
            }
            if (!ok || low>high || (!release && cost>=100)) continue;
            const float margin=std::min(.05f,(high-low)*.45f);
            const float centre=std::clamp(aim/size,low+margin,high-margin);
            const float distance=std::fabs(centre-hand.centre);
            const float time=(first.at-hand.at)/pace;
            const float accel=3400+5200*nerve, speed=185+230*nerve;
            const float possible=time<2*speed/accel ? accel*time*time*.25f : speed*(time-speed/accel);
            cost+=distance*(1.25f-.65f*nerve)+4*std::max(0.f,distance-possible);
            cost+=.48f*std::fabs(centre-(h?9:-15));
            if (cost<best.cost) best={cost,centre,mask};
        }
        return best;
    }
    void plan(float radius,int lost,float nerve,float pace=8) {
        std::sort(notes,notes+count,[](const Note& a,const Note& b){
            return a.at!=b.at ? a.at<b.at : a.key<b.key;
        });
        phrasing();
        Hand hand[2] {{-15},{9}};
        for (int a=0;a<count;) {
            int end=a+1;
            while (end<count && notes[end].at==notes[a].at) ++end;
            Choice winner[2];
            int first[2] {},seq[10],size=std::min(end-a,10);
            // Keep the melody, then the bass. Shed inner doublings first.
            for (int i=0;i<size;++i) seq[i]=i==size-1?end-1:a+i;
            float best=1e9f;
            while (size) {
                for (int release=0;release<2 && best==1e9f;++release)
                    for (int split=std::max(0,size-5);split<=std::min(5,size);++split)
                        for (int cross=0;cross<2;++cross) {
                            if (cross && (!split || split==size)) continue;
                            auto l=fit(cross,hand[cross],seq,split,radius,lost,nerve,pace,release);
                            if (l.cost>=best) continue;
                            auto r=fit(1-cross,hand[1-cross],seq+split,size-split,radius,lost,nerve,pace,release);
                            const float cost=l.cost+r.cost+(cross?6:0);
                            if (cost>=best) continue;
                            best=cost; winner[cross]=l; winner[1-cross]=r;
                            first[cross]=0; first[1-cross]=split;
                        }
                if (best<1e9f || --size==0) break;
                seq[size-1]=end-1;
            }
            for (int h=0;h<2;++h) {
                auto& p=hand[h];
                const int from=p.key;
                for (int j=0;j<5;++j) if ((winner[h].mask>>j)&1) {
                    auto& n=notes[seq[first[h]++]];
                    n.from=from; n.finger=h*5+j; n.centre=p.centre=winner[h].centre;
                    p.last=j; p.key=p.held[j]=n.key; p.free[j]=n.end; p.at=n.at;
                }
            }
            a=end;
        }
    }
};
}
