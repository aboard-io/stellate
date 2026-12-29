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
        float rail = 0, bank = 0, tuck = 0;
    };
    // Hard stops in cm/s and cm/s², including the shortest leaps.
    static constexpr float top=480, drive=18000;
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
            {0,0,0,.28f,.49f}, {0,0,0,0,.28f}, {}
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
                    const float cost=float(std::abs(old.key-q.key))+2*std::fabs(q.at-old.end)
                        + (old.end>q.at+.01f?10:0);
                    if (cost<best) { best=cost; line=l; }
                }
                if (line>=0) notes[tail[line]].next=i;
                else if (n<10) line=n++;
                else for (int l=0;l<n;++l) if (!(used>>l&1) && (line<0 || tail[l]<tail[line])) line=l;
                if (line>=0) { tail[line]=i; used|=1<<line; }
                // Balance a simultaneous chord even where the hands cross.
                q.level=i==end-1?1.f:.86f;
                q.lag=.00048f*float(std::min(3,end-1-i));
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
            const float interval=last?0:float(std::abs(notes[q.next].key-q.key));
            if (q.at-start[i]>=24 || theme[i]==q.at) start[i]=q.at;
            const float t=(q.at-start[i])/24;
            const float arc=4*t*(1-t);
            const float high=std::clamp((float(q.key-49))/15.f,0.f,1.f);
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
    Choice fit(int h,const Hand& hand,const int* seq,int size,float radius,int lost,float strength,float pace,bool release) const {
        if (!size) return {0,hand.centre,0};
        if (lost & (1024<<h)) return {};
        const auto& first=notes[seq[0]];
        const int last=notes[seq[size-1]].key;
        // At full stretch the narrow pads can play the inner edges
        // of two white keys. Try this only before dropping a note.
        if (place(last)-place(first.key)>2*radius) {
            if (!release || size!=2 || black(first.key) || black(last)) return {};
            radius+=.8f;
            if (place(last)-place(first.key)>2*radius) return {};
        }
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
                aim+=place(q.key)-(float(j-2))*radius*.39f;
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
            const float centre=std::clamp(aim/float(size),low+margin,high-margin);
            const float distance=std::fabs(centre-hand.centre);
            const float time=(first.at-hand.at)/pace;
            const float accel=1200+1200*strength, speed=80+40*strength;
            const float possible=time<2*speed/accel ? accel*time*time*.25f : speed*(time-speed/accel);
            cost+=distance*(1.25f-.65f*strength)+4*std::max(0.f,distance-possible);
            cost+=.48f*std::fabs(centre-(h?9:-15));
            if (cost<best.cost) best={cost,centre,mask};
        }
        return best;
    }
    // In a single running line, pass the thumb under the third or
    // fourth finger. Count from the low end for the right hand.
    void scales(float radius,int lost) {
        for (int a=0;a+5<count;) {
            const int dir=notes[a+1].key>notes[a].key?1:-1;
            int e=a+1;
            while (e<count) {
                const auto& p=notes[e-1];
                const int step=dir*(notes[e].key-p.key);
                if (step<1 || step>2 || notes[e].at<=p.at || notes[e].at>p.end+.6f ||
                    p.end>notes[e].at+.01f || (e+1<count && notes[e+1].at==notes[e].at)) break;
                ++e;
            }
            if (e-a<6 || (a && notes[a-1].at==notes[a].at)) { ++a; continue; }
            int h=notes[a].key+notes[e-1].key>=120;
            if (lost & (1024<<h)) h=1-h;
            bool held=false;
            for (int i=0;i<a;++i) {
                auto& q=notes[i];
                if (q.finger>=0 && q.finger/5==h && q.end>notes[a].at+.001f) {
                    held=true;
                    q.gate=0;
                }
            }
            if (!held && !(lost & ((1024<<h)|(31<<(5*h))))) {
                const int order[]={0,1,2,0,1,2,3};
                for (int i=a;i<e;++i) {
                    auto& q=notes[i];
                    const int n=(h?dir:-dir)>0?i-a:e-1-i;
                    const int digit=n==e-a-1 && n%7==0?4:order[n%7];
                    q.finger=h?5+digit:4-digit;
                    q.centre=place(q.key)-float(q.finger%5-2)*radius*.24f;
                    if (i>a) q.from=notes[i-1].key;
                    if (!digit && n) {
                        q.tuck=1;
                        q.centre=place(q.key)+(h?-1:1);
                    }
                }
            }
            a=e;
        }
    }
    // Smooth the centres in both directions, keeping each chord
    // inside the span. Close neighbours carry the most weight.
    void phrase(int h,float radius,float pace) {
        struct Stop { int i,end; float target,low,high,left,right; } path[page];
        int size=0;
        for (int i=0;i<count;) {
            int end=i+1;
            while (end<count && notes[end].at==notes[i].at) ++end;
            // When even the nearest edges of successive chords are
            // too far apart, keep the bass and melody. Leave the arm
            // to arrive late if the outer voice itself is out of reach.
            if (size && end-i>2) {
                const auto& prev=path[size-1];
                const float time=(notes[i].at-notes[prev.i].at)/pace;
                const float ramp=std::min(top/drive,time*.5f);
                const float travel=drive*ramp*(time-ramp);
                for (int j=i+1;j<end-1;++j) {
                    auto& q=notes[j];
                    if (q.finger<0 || q.finger/5!=h) continue;
                    const float x=place(q.key);
                    if (x<prev.low-travel-radius || x>prev.high+travel+radius) q.finger=-1;
                }
            }
            float lo=100,hi=-100,bank=0;
            int fingers=0;
            for (int j=i;j<end;++j) {
                const auto& n=notes[j];
                if (n.finger<0 || n.finger/5!=h) continue;
                lo=std::min(lo,place(n.key)); hi=std::max(hi,place(n.key));
                bank+=float(n.finger%5-2); ++fingers;
            }
            if (fingers) {
                int j=i;
                while (notes[j].finger<0 || notes[j].finger/5!=h) ++j;
                auto& n=notes[j];
                const float mid=(lo+hi)*.5f, slack=std::max(0.f,radius-(hi-lo)*.5f);
                const float room=std::max(0.f,slack-(std::fabs(mid)>55?.35f:.08f));
                n.rail=mid-.95f*bank/float(fingers);
                n.bank=fingers==1 ? 5*bank : (h?1.f:-1.f)*std::min(8.f,hi-lo);
                if (hi-lo>14 && size && notes[path[size-1].i].bank*n.bank>0) n.bank=-n.bank;
                float weight=0;
                if (size) {
                    auto& last=path[size-1];
                    weight=last.right=.95f*pace/(n.at-notes[last.i].at);
                }
                path[size++]={j,end,n.rail,mid-room,mid+room,weight,0};
            }
            i=end;
        }
        for (int pass=0;pass<16;++pass) for (int j=0;j<size;++j) {
            const int k=pass%2?j:size-1-j;
            auto& p=path[k];
            float x=p.target;
            if (k) x+=p.left*notes[path[k-1].i].rail;
            if (k+1<size) x+=p.right*notes[path[k+1].i].rail;
            notes[p.i].rail=std::clamp(x/(1+p.left+p.right),p.low,p.high);
        }
        for (int j=0;j<size;++j) {
            const auto& p=path[j];
            auto& n=notes[p.i];
            for (int i=p.i+1;i<p.end;++i) if (notes[i].finger>=0 && notes[i].finger/5==h) {
                notes[i].rail=n.rail; notes[i].bank=n.bank;
            }
        }
    }
    void plan(float radius,int lost,float strength,float pace=8) {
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
                            auto l=fit(cross,hand[cross],seq,split,radius,lost,strength,pace,release);
                            if (l.cost>=best) continue;
                            auto r=fit(1-cross,hand[1-cross],seq+split,size-split,radius,lost,strength,pace,release);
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
        scales(radius,lost);
        for (int h=0;h<2;++h) phrase(h,radius,pace);
    }
};
}
