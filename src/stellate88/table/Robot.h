// SPL cannot read the next chord or send a physical key press to another body.
#pragma once
#include "Rung.h"
#include "Fingering.h"
#include "../Model.h"

namespace s88::tabletop {
class Robot : public Thing {
    using D = dials::robot;
    using F = Fingering;
    struct Finger {
        int want=0, down=0, source=0, next=0;
        float side=0, on=0, gate=0, until=0, flash=0;
        int last=0;
        float centre=0, wait=0, age=0, force=0, cam=0, velocity=0, contact=0;
    };
    struct Arm {
        float x=0, v=0, aim=0, lift=0, rest=1;
        float load=0;
    };
    struct Body {
        Arm arm[2];
        Finger fingers[10];
        int slot=-1, lost=0, swept=0, brush=-1, side=0;
        uint32_t serial=0, wearing=0;
        float feet[3] {}, shock=0, delay=0, breath=0, lean=0, gaze=0, dry=0, sweep=0;
        float marks[MOST_THROWN] {};
        bool running=false;
        int slap=-1;
        float wine=0, sway=0, steady=0, reach=0, courage=0, plannedSpan=0, plannedNerve=0;
        float radius=11, nerve=.5f, travel=0, across=0, depth=184;
    } b;
    static_assert(sizeof(Body)<=1024);
    Rung rail;
    float phase=0, rub=0;
    // Derived cache only. No borrowed score survives a block or a seek.
    F score;
    uint32_t stamp=0;
    int planned=-1;
    bool arriving=false;
    long chased=-1;
    double origin=0;
    static float unit(float x) { return std::isfinite(x)?std::clamp(x,0.f,1.f):0; }
    static float dial(const World& w,int id) {
        const float x=w.dial(id);
        return std::isfinite(x)?x:0.f;
    }
    bool arm(int h) const { return !(b.lost & (1024<<h)); }
    bool has(int j) const { return arm(j/5) && !(b.lost & (1<<j)); }
    void restore(const Put& p) {
        b.wearing=p.wearing; b.lost=0;
        for (int i=0;i<p.wears;++i) {
            auto q=p.worn[i];
            if (q.what==16 && unsigned(q.which)<10) b.lost|=1<<q.which;
            if (q.what==17 && unsigned(q.which)<2) b.lost|=1024<<q.which;
        }
    }
    void read(const World& w) {
        const auto& l=w.lyrics[w.self];
        origin=l.origin;
        if (!l.pattern || !l.pattern->len) { score.count=0; planned=b.lost; stamp=0; return; }
        const auto& p=*l.pattern;
        const float step=float(l.length/p.len);
        uint32_t hash=uint32_t(step*10000)+1;
        int count=0;
        for (const auto& n:p.notes) {
            if (++count>F::page) break;
            hash=hash*16777619u ^ (uint32_t(n.s)*131u+unsigned(n.n));
            hash=hash*16777619u ^ uint32_t(int(n.o+64)+int(n.l*100)*128+n.v*131);
        }
        // Move and limit the mechanism immediately, but wait for the
        // knobs to settle before copying a whole page out again.
        if (!b.plannedSpan || b.steady>.12f) {
            b.plannedSpan=b.radius; b.plannedNerve=b.nerve;
        }
        hash=hash*131u+unsigned(b.plannedSpan*100);
        hash=hash*131u+unsigned(b.plannedNerve*100);
        if (hash==stamp && b.lost==planned) return;
        stamp=hash; planned=b.lost;
        score.count=0;
        for (const auto& n:p.notes) {
            if (n.n<21 || n.n>108) continue;
            const float at=(n.s+.01f*n.o)*step;
            auto& q=score.notes[score.count++];
            q={at,at+n.l*step,n.n}; q.velocity=n.v;
            if (score.count==F::page) break;
        }
        score.plan(b.plannedSpan,planned,b.plannedNerve,std::max(.1f,float(w.inc16*w.sr)));
    }
    // The host supplies the active pattern at the destination of a seek.
    // Walk its earlier repetitions in pattern time during silent catch-up.
    float position(const World& w) const {
        double at=w.pos16-origin;
        const double length=w.lyrics[w.self].length;
        if (length>0 && (at<-.00001 || at>=length-.00001))
            at-=length*std::floor((at+.00001)/length);
        return float(at);
    }
    int first(float pos) const {
        return int(std::lower_bound(score.notes,score.notes+score.count,pos,
            [](const F::Note& n,float x){return n.at<x;})-score.notes);
    }
    void seat(World& w) {
        int slot=-1;
        for (int k=0;k<w.things;++k) if (w.put[k].kind && !std::strcmp(w.put[k].kind->id,"piano")) {
            Vec v=w.me().local(w.put[k].place({}));
            if (std::fabs(v.x-184)>7 || std::fabs(v.y)>8 || s88m::cos(w.put[k].turn-w.me().turn)<.9999f) continue;
            slot=k; b.depth=v.x; b.across=v.y; break;
        }
        if (slot!=b.slot) {
            for (auto& f:b.fingers) { if (f.down) w.lift(b.slot,f.down,0); f={}; }
            b.swept=0; b.brush=-1; b.slot=slot;
        }
    }
    // Each resting brick has its own place in Put::rests. A new landing
    // invalidates the old pass. The forearm must reach it before the sweep.
    void clear(World& w) {
        const auto& p=w.put[b.slot];
        for (int i=0;i<MOST_THROWN;++i) {
            const auto& q=p.rests[i];
            const float mark=i<p.rested && q.grams==2300 && q.z>=71 && q.z<=82 &&
                q.x>=-144 && q.x<=-115 && std::fabs(q.y)<62 ? q.y+100+(q.x+130)*.01f : 0;
            if (b.marks[i]!=mark) {
                b.marks[i]=mark; b.swept&=~(1<<i);
                if (b.brush==i) b.brush=-1;
            }
            if (!w.running || !mark || (b.swept>>i&1) || b.brush>=0 || w.flying>0) continue;
            int h=q.y>0;
            if (!arm(h)) h=1-h;
            if (arm(h)) { b.side=h; b.brush=i; b.sweep=0; }
        }
        if (b.brush>=0) {
            auto& a=b.arm[b.side];
            if (!arm(b.side)) b.brush=-1;
            else if (std::fabs(a.x-p.rests[b.brush].y)<1 || b.sweep>0) {
                b.sweep+=w.dt*1.25f;
                if (b.sweep>.48f) b.swept|=1<<b.brush;
                if (b.sweep>=1) {
                    b.brush=-1;
                    ++b.serial;
                    if (!w.silent) rail.hit(.33f,.61f,.5f,0,b.serial);
                    w.knock(.24f);
                }
            }
        }
        w.hold(b.slot,SWEEP,float(b.swept));
    }
    void move(World& w,int h,float pos,float pace) {
        Arm& a=b.arm[h];
        const bool brush=b.brush>=0 && b.side==h;
        const float offset=dial(w,h?D::RIGHT:D::LEFT)+4*b.wine*unit(w.now*w.dt*2)*w.drift(715+h,w.now*w.dt*1.4);
        bool hurry=false;
        // A 1.5 kg carriage. A load costs acceleration, not motor speed.
        const float force=(51+78*b.nerve)*(1-.76f*b.dry);
        const float accel=100*force/(1.5f+a.load);
        const float vmax=(185+230*b.nerve)*(1-.65f*b.dry);
        bool busy=false;
        if (brush) a.aim=w.put[b.slot].rests[b.brush].y;
        else {
            for (int j=h*5;j<h*5+5;++j) if (b.fingers[j].want) {
                a.aim=b.fingers[j].centre; hurry=b.fingers[j].wait<-.02f; busy=true; break;
            }
            if (!busy && w.running) for (int i=first(pos+.0001f);i<score.count;++i) {
                const auto& n=score.notes[i];
                if (n.at-pos>pace*.55f) break;
                if (n.finger>=0 && n.finger/5==h && has(n.finger)) {
                    // Hold the previous chord until the latest safe departure.
                    const float distance=std::fabs(n.centre-a.x);
                    const float travel=distance<vmax*vmax/accel ? 2*std::sqrt(distance/accel)
                        : distance/vmax+vmax/accel;
                    const float until=(n.at-pos)/pace;
                    if (until<travel+.065f) a.aim=n.centre;
                    // Prepare every finger of this chord while the rail travels.
                    for (;i<score.count && score.notes[i].at==n.at;++i) {
                        const auto& q=score.notes[i];
                        if (q.finger<0 || q.finger/5!=h) continue;
                        auto& f=b.fingers[q.finger];
                        if (until<.14f) {
                            // Lift just early enough to move the same digit to its next key.
                            if (f.down && f.down!=q.key && f.until<=q.at+.001f &&
                                until<std::fabs(F::place(q.key)-F::place(f.down))/330+.006f) {
                                w.lift(b.slot,f.down,0); f.down=0;
                            }
                            if (!f.down) { f.next=q.key; f.cam=unit(1-until/.08f); }
                        }
                    }
                    break;
                }
            }
        }
        const float goal=std::clamp(a.aim+offset,-60.f,60.f);
        const float d=goal-a.x;
        // Accelerate the carriage, braking at v²/2a. Never reset it at a note.
        const float v=std::copysign(std::min(vmax,std::sqrt(2*accel*std::fabs(d)*(hurry?1+.5f*b.nerve:1))),d);
        a.v+=std::clamp(v-a.v,-accel*w.dt,accel*w.dt);
        if (!arm(h)) a.v=0;
        if (std::fabs(d)<.012f && std::fabs(a.v)<12) { a.x=goal; a.v=0; }
        else a.x=std::clamp(a.x+a.v*w.dt,-61.f,61.f);
        if (!h) b.gaze+=(unit((std::fabs(d)-6)/14)-b.gaze)*w.dt*17;
        b.travel+=std::fabs(a.v);
        a.rest=std::min(2.f,a.rest+w.dt);
        const float lift=std::max({unit((a.rest-.28f)*4),unit(std::fabs(a.v)/240),brush?1.f:0.f});
        a.lift+=(lift-a.lift)*w.dt*23;
        for (int j=h*5;j<h*5+5;++j) {
            Finger& f=b.fingers[j];
            f.age=std::min(2.f,f.age+w.dt);
            f.flash=std::max(0.f,f.flash-w.dt);
            if (!has(j)) f.want=f.next=0;
            const bool wrapped=f.until>0 && pos+.01f<f.on;
            const bool lifted=w.silent ? wrapped || pos>=f.until :
                w.chosen!=w.self || !(w.down[f.source>>5]>>(f.source&31)&1);
            const bool shortTouch=f.gate<0 && f.until>0 && pos>=f.until+f.gate;
            const bool released=lifted && (wrapped || f.gate<=0 || pos>=f.until+f.gate);
            const bool flinching=b.shock>.5f && !(f.source==0 && f.age<.035f);
            if (f.down) f.side=F::place(f.down)-a.x;
            if (f.down && (!has(j) || brush || flinching || f.want ||
                std::fabs(F::place(f.down)-a.x)>b.radius ||
                (f.age>.028f && (released || shortTouch)))) {
                w.lift(b.slot,f.down,0); f.down=0;
            }
            // Motor speed relative to the carriage, in cm/s. While down,
            // the key anchors the tip until the wrist runs out of span.
            const int target=f.want?f.want:f.next;
            const float delta=target ? F::place(target)-(std::fabs(offset)>.6f?(f.want?f.centre:a.aim):a.x) : (j%5-2)*b.radius*.39f;
            const float step=(345-145*b.dry)*w.dt;
            if (!f.down) f.side+=std::clamp(delta-f.side,-step,step);
            f.side=std::clamp(f.side,-b.radius,b.radius);
            if (!f.want) {
                if (!f.down) f.cam=std::max(0.f,f.cam-w.dt*12);
                if (!f.cam) f.next=0;
                continue;
            }
            f.wait-=w.dt;
            if (f.wait<-.6f) { f.want=0; f.cam=0; continue; }
            f.cam=unit(f.cam+w.dt*80);
            if (brush || f.wait>0 || b.shock>.52f) continue;

            int k=f.want;
            // With a wrist held aside the same cam meets a different key.
            if (std::fabs(offset)>.6f) {
                const float at=a.x+f.side;
                while (k<108 && std::fabs(F::place(k+1)-at)<std::fabs(F::place(k)-at)) ++k;
                while (k>21 && std::fabs(F::place(k-1)-at)<std::fabs(F::place(k)-at)) --k;
            }
            if (std::fabs(F::place(k)-a.x)>b.radius ||
                std::fabs(a.x+f.side-F::place(k))>.65f) continue;
            bool taken=false;
            for (auto& g:b.fingers) if (g.down==k) taken=true;
            if (taken) continue;
            // Impulse from the cam over its final millisecond. A 24 g
            // hammer, with viscous losses at the pin. Only contact speed
            // (cm/s) passes to the grand, whose own action takes over.
            const float dt=std::min(w.dt,.001f-f.contact);
            f.contact+=dt;
            // Integrate the damped impulse analytically at any sample rate.
            const float drag=340*b.dry;
            const float time=drag>.1f ? float(-std::expm1(-double(drag)*f.contact)/drag) : f.contact;
            const float rush=1+unit((-f.wait-.02f)*9)*.48f*b.nerve;
            f.velocity=std::min(140.f,100*f.force/.024f*time*rush);
            if (f.contact<.0009999f) continue;
            f.source=f.want; f.down=k; f.want=0; f.cam=1; f.age=0;
            f.side=F::place(k)-a.x; f.last=k; f.flash=.055f;
            a.rest=0; b.lean=unit(b.lean+.36f*f.velocity/140);
            w.press(b.slot,k,f.velocity/140,0);
            if (!w.silent) rail.hit(.009f*f.velocity/140,h?.72f:.28f,.36f,0,b.serial+j);
        }
    }
public:
    void provision(double rate) override {
        static constexpr Rung::Shape modes[]={{176,.23f,.3f,1},{568,.36f,.18f,2},{1470,.15f,.09f,3}};
        rail.provision(rate,modes,3);
    }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    bool timedLifts() const override { return true; }
    void reset() override { arriving=false; chased=-1; rail.rest(); phase=rub=0; stamp=0; score.count=0; planned=-1; origin=0; }
    void jump(const uint32_t*) override { reset(); arriving=true; }
    void begin(World& w) override {
        chased=-1;
        b={}; b.arm[0].aim=b.arm[0].x=-15; b.arm[1].aim=b.arm[1].x=9;
        restore(w.me()); seat(w);
        for (int j=0;j<10;++j) b.fingers[j].side=(j%5-2)*4;
        planned=-1;
    }
    void key(World& w,int key,float how) override {
        if (key<21 || key>108 || !std::isfinite(how) || how<=0) return;
        if (b.slot<0) seat(w);
        if (b.slot<0) return;
        const float pos=position(w);
        const F::Note* written=nullptr;
        int j=-1;
        float centre=F::place(key);
        for (int i=first(pos-.09f);i<score.count && score.notes[i].at<=pos+.09f;++i) {
            const auto& n=score.notes[i];
            if (n.key!=key) continue;
            if (n.finger<0) return;
            written=&n; j=n.finger; centre=n.centre; break;
        }
        // At a locate the sequencer also reports the notes crossing
        // the cut. They have already been played in the silent walk.
        if (!written && w.now==chased && score.count) return;
        // Live keys have no advance notice.
        if (j<0 || !has(j) || b.fingers[j].want) {
            float best=1e6f; j=-1;
            for (int i=0;i<10;++i) if (has(i) && !b.fingers[i].want) {
                const float d=std::fabs(centre-b.arm[i/5].x)+(b.fingers[i].down?150:0);
                if (d<best) { best=d; j=i; }
            }
        }
        if (j<0) return;
        for (auto& previous:b.fingers) {
            if (previous.want==key) return; // unison
            if (previous.down && previous.source==key) {
                w.lift(b.slot,previous.down,0);
                previous.down=0;
            }
        }
        auto& a=b.arm[j/5];
        auto& f=b.fingers[j];
        f.want=key; f.centre=centre; f.velocity=f.contact=0; f.next=0;
        const float style=unit(2*b.nerve);
        f.on=pos;
        f.until=written?written->end:0;
        f.gate=written?style*written->gate:0;
        if (written) how*=1+style*(written->level-1);
        f.force=33.6f*unit(how*(.57f+.86f*b.nerve)); // N, up to 1.4 m/s
        f.wait=(written?style*written->lag:0)+b.delay+.02f*a.load+.046f*b.dry+.0012f*dial(w,D::WINE)*w.dice(++b.serial);
        b.breath=.7f+.3f*w.dice(b.serial+37);
    }
    bool struck(World& w,const Blow& q) override {
        const float e=q.joules();
        if (!(e>.003f) || !std::isfinite(e) || q.with==WRENCH) return true;
        const Vec p=w.me().local(q.met.at);
        if (!std::isfinite(p.x) || !std::isfinite(p.y) || !std::isfinite(p.z) || !std::isfinite(q.when)) return true;
        if (!w.unheard(int(q.when))) rail.hit(.56234f*unit(std::sqrt(e)),unit(.5f+p.y/108),.14f,q.when,q.n);
        const bool fresh=b.shock<.55f;
        b.shock=std::max(b.shock,unit(std::sqrt(e*1.2f)));
        b.delay=.17f*b.shock;
        const float work=e*dial(w,D::WEAR)*.02f;
        if (fresh && p.z>60 && e>.45f) {
            const int h=std::fabs(p.y-b.arm[0].x)<std::fabs(p.y-b.arm[1].x)?0:1;
            b.arm[h].v+=std::copysign(125*b.shock,b.arm[h].x-p.y);
            b.gaze=std::clamp(-p.y/22,-1.f,1.f);
            if (w.running && arm(h)) b.slap=h;
        }
        if (fresh && p.z>60 && work>1.2f) {
            int h=p.y>0;
            if (!arm(h)) h=1-h;
            if (!arm(h)) return true;
            int part=10+h;
            if (work<18 || p.x>20) {
                float best=1e6f;
                for (int i=h*5;i<h*5+5;++i) if (has(i)) {
                    const float d=std::fabs(b.arm[h].x+(i%5-2)*3-p.y);
                    if (d<best) { best=d; part=i; }
                }
            }
            b.lost|=1<<part;
            Loose piece; piece.at=w.me().place({32,b.arm[h].x,95});
            piece.r=part<10?1.6f:5.f; piece.grams=part<10?44:920;
            piece.v=w.me().place({-40,h?115.f:-115.f,80})-w.me().place({});
            piece.bounce=.24f; w.letGo(piece);
        }
        return true;
    }
    void knocked(World& w,float how) override {
        if (!w.silent) rail.hit(.065f*how,.27f,.6f,0,uint32_t(w.now));
    }
    int worn(float* out,int most) const override {
        int n=0;
        for (int i=0;i<12 && n<most;++i) if ((b.lost>>i)&1) {
            out[3*n]=i<10?16:17; out[3*n+1]=i<10?i:i-10; out[3*n+2]=1; ++n;
        }
        return n;
    }
    void step(World& w) override {
        rail.step();
        if (w.me().wearing!=b.wearing) {
            restore(w.me()); b.shock=b.delay=0;
            Loose old; while (w.takeBack(old)) {}
        }
        if (!w.running && b.running) {
            for (auto& f:b.fingers) {
                if (f.down) w.lift(b.slot,f.down,0);
                f={};
            }
            for (auto& a:b.arm) { a.aim=a.x; a.v=0; }
            for (auto& pedal:b.feet) pedal=0;
            b.delay=b.shock=0; b.slap=b.brush=-1;
            score.count=0; planned=-1;
        }
        b.running=w.running;
        if (!(w.now%16)) seat(w);
        if (b.slot<0) {
            arriving=false;
            b.travel=b.shock=b.delay=0;
            for (float& pedal:b.feet) pedal=0;
            return;
        }
        b.radius=.5f*dial(w,D::REACH); b.nerve=.01f*dial(w,D::NERVE);
        b.dry=unit(1-dial(w,D::OIL)/80);
        if (std::fabs(b.reach-b.radius)>.005f || std::fabs(b.courage-b.nerve)>.001f) {
            b.steady=0; b.reach=b.radius; b.courage=b.nerve;
        } else b.steady=std::min(1.f,b.steady+w.dt);
        b.wine=w.running?unit(.01f*dial(w,D::WINE)):0;
        b.sway=b.wine*w.drift(715,w.now*w.dt*1.4);
        if (w.running && ((!w.lyrics[w.self].pattern && score.count) || !(w.now%32) || b.lost!=planned || origin!=w.lyrics[w.self].origin)) read(w);
        const float pos=position(w), pace=std::max(.1f,float(w.inc16*w.sr));
        // Set the opening chord before the first event. Later chords,
        // including every live key, must travel from the previous position.
        if (w.running && !w.now) {
            for (int i=0;i<score.count && score.notes[i].at<=pos+.0001f;++i) {
                const auto& note=score.notes[i];
                if (note.finger<0 || note.at<pos-.0001f) continue;
                auto& a=b.arm[note.finger/5];
                b.fingers[note.finger].side=F::place(note.key)-note.centre;
                a.aim=note.centre;
                a.x=std::clamp(a.aim+dial(w,note.finger<5?D::LEFT:D::RIGHT),-60.f,60.f);
            }
        }
        b.shock=std::max(0.f,b.shock-2.8f*w.dt);
        b.delay=std::max(0.f,b.delay-.19f*w.dt);
        b.lean*=1-6*w.dt; b.breath*=1-2*w.dt;
        World::settle(b.lean); World::settle(b.breath);
        b.travel=0;
        for (auto& a:b.arm) a.load=0;
        if (w.flying<=0) for (int i=0;i<w.me().rested;++i) {
            const auto& obj=w.me().rests[i];
            if (obj.z>=73 && obj.z<=107 && obj.x>8 && obj.x<61)
                for (auto& a:b.arm) if (std::fabs(obj.y-a.x)<11) a.load+=.001f*obj.grams;
        }
        clear(w);
        // A startled palm falls across neighbouring keys for one instant.
        if (b.slap>=0) {
            int h=b.slap; b.slap=-1;
            for (int j=h*5+1;j<h*5+4;++j) if (has(j)) {
                auto& f=b.fingers[j];
                if (f.down || f.want) continue;
                int k=21;
                while (k<108 && F::place(k)<b.arm[h].x+f.side-.7f) ++k;
                if (std::fabs(F::place(k)-b.arm[h].x)>b.radius) continue;
                f.source=0; f.down=f.last=k; f.age=f.gate=0; f.flash=.055f;
                f.velocity=74; w.press(b.slot,k,f.velocity/140,0);
            }
        }
        for (int h=0;h<2;++h) move(w,h,pos,pace);
        if (arriving && !w.silent) {
            arriving=false;
            if (w.now>0) {
                chased=w.now+1;
                if (auto* instrument=w.thing[b.slot])
                    for (const auto& f:b.fingers) if (f.down && f.age>0)
                        instrument->resumeKey(f.down,f.velocity/140,f.age);
            }
        }
        // A seek walks the mechanics silently. The host only sends actual
        // onsets from the destination, so reconstruct earlier written ones.
        if (w.silent && w.running) {
            const float next=pos+float(w.inc16*STEP);
            for (int i=first(pos-.00001f);i<score.count && score.notes[i].at<next-.00001f;++i) {
                auto& q=score.notes[i];
                key(w,q.key,q.velocity/127.f);
            }
        }
        const float haze=b.wine*(.42f+.2f*w.drift(887,w.now*w.dt));
        const float target[]={unit(w.soft),w.sostenuto?1.f:0.f,std::max(unit(w.pedal),haze)};
        for (int i=0;i<3;++i) b.feet[i]+=std::clamp((w.running && w.chosen==w.self?target[i]:0)-b.feet[i],-25*w.dt,25*w.dt);
        w.hold(b.slot,PEDALS,b.feet[0],b.feet[1],b.feet[2]);
    }
    bool quiet() const override {
        if (b.brush>=0 || b.shock || b.delay || b.travel*b.dry || rub || !rail.quiet()) return false;
        for (auto& f:b.fingers) if (f.want || f.down || f.flash) return false;
        for (float pedal:b.feet) if (pedal) return false;
        return true;
    }
    void play(World& w,const Sound&,Sound& out,int n) override {
        for (int i=0;i<n;++i) {
            rub+=(unit(b.travel/230)*b.dry-rub)*float(100/w.sr);
            phase+=float((630+1.8f*b.travel)/w.sr); phase-=std::floor(phase);
            out.l[0][i]=out.r[0][i]=.09f*rail.tick(w.into+i)+.0015f*rub*s88m::sin(6.283185f*phase);
        }
        if (w.into+n==STEP) { World::settle(rub); rail.settle(); }
    }
    int tell(float* t) const override {
        t[0]=b.arm[0].x; t[1]=b.arm[1].x; t[2]=b.lean; t[3]=b.breath; t[4]=b.gaze;
        t[5]=b.shock; t[6]=float(b.lost); t[7]=b.arm[0].lift; t[8]=b.arm[1].lift;
        t[9]=b.across; t[10]=b.depth; t[11]=float(b.slot);
        return 12;
    }
    int more(uint8_t* to,int most) const override {
        if (most<38) return 0;
        for (int j=0;j<10;++j) {
            auto& f=b.fingers[j];
            to[j]=uint8_t(f.down); to[10+j]=uint8_t(f.cam*255); to[20+j]=uint8_t(f.want?f.want:f.next);
        }
        for (int i=0;i<3;++i) to[30+i]=uint8_t(unit(b.feet[i])*255);
        to[33]=b.swept&255; to[34]=b.swept>>8; to[35]=b.brush+1; to[36]=b.side;
        to[37]=uint8_t(unit(b.sweep)*255); if (most<48) return 38;
        for (int j=0;j<10;++j) to[38+j]=uint8_t(255*unit(b.fingers[j].velocity/140));
        if (most<69) return 48;
        for (int j=0;j<10;++j) {
            const auto& f=b.fingers[j];
            to[48+j]=uint8_t(128+8*f.side);
            to[58+j]=f.flash>0?f.last:0;
        }
        to[68]=uint8_t(128+127*b.sway);
        return 69;
    }
};
}
