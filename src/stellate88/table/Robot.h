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
        float radius=11, nerve=.5f, travel=0, across=0, depth=184;
    } b;
    static_assert(sizeof(Body)<=1024);
    Rung rail;
    float phase=0, rub=0;
    // Derived cache only. No borrowed score survives a block or a seek.
    F score;
    uint32_t stamp=0;
    int planned=-1;
    float span=0, daring=0;
    double origin=0;
    static float unit(float x) { return std::clamp(x,0.f,1.f); }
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
            hash=hash*16777619u ^ uint32_t(int(n.o+64)+int(n.l*100)*128);
        }
        if (hash==stamp && score.count && b.lost==planned && std::fabs(span-b.radius)<.05f && std::fabs(daring-b.nerve)<.02f) return;
        stamp=hash; span=b.radius; planned=b.lost; daring=b.nerve;
        score.count=0;
        for (const auto& n:p.notes) {
            if (n.n<21 || n.n>108) continue;
            const float at=(n.s+.01f*n.o)*step;
            score.notes[score.count++]={at,at+n.l*step,n.n};
            if (score.count==F::page) break;
        }
        score.plan(span,planned,daring);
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
            if (!mark || (b.swept>>i&1) || b.brush>=0 || w.flying>0) continue;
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
                    if (!w.silent) rail.hit(.33f,.61f,.5f,0,++b.serial);
                    w.knock(.24f);
                }
            }
        }
        w.hold(b.slot,SWEEP,float(b.swept));
    }
    void move(World& w,int h,float pos,float pace) {
        Arm& a=b.arm[h];
        const bool brush=b.brush>=0 && b.side==h;
        const float offset=w.dial(h?D::RIGHT:D::LEFT);
        const float accel=(3400+5200*b.nerve)*(1-.76f*b.dry)/(1+a.load);
        const float vmax=(185+230*b.nerve)*(1-.65f*b.dry)/(1+a.load);
        bool busy=false;
        if (brush) a.aim=w.put[b.slot].rests[b.brush].y;
        else {
            for (int j=h*5;j<h*5+5;++j) if (b.fingers[j].want) {
                a.aim=b.fingers[j].centre; busy=true; break;
            }
            if (!busy) for (int i=first(pos+.002f);i<score.count;++i) {
                const auto& n=score.notes[i];
                if (n.at-pos>pace*.55f) break;
                if (n.finger>=0 && n.finger/5==h && has(n.finger)) {
                    // Hold the previous chord until the latest safe departure.
                    const float distance=std::fabs(n.centre-a.x);
                    const float travel=distance<vmax*vmax/accel ? 2*std::sqrt(distance/accel)
                        : distance/vmax+vmax/accel;
                    const float until=(n.at-pos)/pace;
                    if (until<travel+.065f) a.aim=n.centre;
                    auto& f=b.fingers[n.finger];
                    if (!f.down && until<.12f) { f.next=n.key; f.cam=unit(1-until/.08f); }
                    break;
                }
            }
        }
        const float goal=std::clamp(a.aim+offset,-60.f,60.f);
        const float d=goal-a.x;
        // Accelerate the carriage, braking at v²/2a. Never reset it at a note.
        const float v=std::copysign(std::min(vmax,std::sqrt(2*accel*std::fabs(d))),d);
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
            if (!has(j)) f.want=0;
            if (f.down && (!has(j) || brush || b.shock>.5f || f.want ||
                std::fabs(F::place(f.down)-a.x)>b.radius ||
                (f.age>.028f && (w.chosen!=w.self || !(w.down[f.source>>5]>>(f.source&31)&1))))) {
                w.lift(b.slot,f.down,0); f.down=0;
            }
            if (!f.want) {
                if (!f.down) f.cam=std::max(0.f,f.cam-w.dt*12);
                if (!f.cam) f.next=0;
                continue;
            }
            f.wait-=w.dt;
            if (f.wait<-.6f) { f.want=0; continue; }
            if (brush || f.wait>0 || b.shock>.52f) continue;
            const float x=F::place(f.want);
            int k=f.want;
            // With a wrist held aside the same cam meets a different key.
            if (std::fabs(offset)>.6f) {
                const float at=a.x+std::clamp(x-f.centre,-b.radius,b.radius);
                while (k<108 && std::fabs(F::place(k+1)-at)<std::fabs(F::place(k)-at)) ++k;
                while (k>21 && std::fabs(F::place(k-1)-at)<std::fabs(F::place(k)-at)) --k;
            }
            if (std::fabs(F::place(k)-a.x)>b.radius) continue;
            bool taken=false;
            for (auto& g:b.fingers) if (g.down==k) taken=true;
            if (taken) continue;
            // Impulse from the cam over its final millisecond. A 24 g
            // hammer, with viscous losses at the pin. Only contact speed
            // (cm/s) passes to the grand, whose own action takes over.
            const float dt=std::min(w.dt,.001f-f.contact);
            f.contact+=dt;
            f.velocity+=(100*f.force/.024f-340*b.dry*f.velocity)*dt;
            if (f.contact<.0009999f) continue;
            f.source=f.want; f.down=k; f.want=0; f.cam=1; f.age=0;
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
    void reset() override { rail.rest(); phase=rub=0; stamp=0; score.count=0; }
    void begin(World& w) override {
        b={}; b.arm[0].aim=b.arm[0].x=-15; b.arm[1].aim=b.arm[1].x=9;
        restore(w.me()); seat(w);
    }
    void key(World& w,int key,float how) override {
        if (key<21 || key>108) return;
        if (b.slot<0) seat(w);
        if (b.slot<0) return;
        const float pos=float(w.pos16-origin);
        int j=-1;
        float centre=F::place(key);
        for (int i=first(pos-.09f);i<score.count && score.notes[i].at<=pos+.09f;++i) {
            const auto& n=score.notes[i];
            if (n.key!=key) continue;
            if (n.finger<0) return;
            j=n.finger; centre=n.centre; break;
        }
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
        f.force=33.6f*unit(how*(.57f+.86f*b.nerve)); // N, up to 1.4 m/s
        f.wait=b.delay+.035f*a.load+.046f*b.dry+.0012f*w.dial(D::WINE)*w.dice(++b.serial);
        b.breath=.7f+.3f*w.dice(b.serial+37);
    }
    bool struck(World& w,const Blow& q) override {
        const float e=q.joules();
        if (!(e>.003f) || !std::isfinite(e) || q.with==WRENCH) return true;
        const Vec p=w.me().local(q.met.at);
        if (!w.unheard(int(q.when))) rail.hit(unit(std::sqrt(e)),unit(.5f+p.y/108),.14f,q.when,q.n);
        const bool fresh=b.shock<.55f;
        b.shock=std::max(b.shock,unit(std::sqrt(e*1.2f)));
        b.delay=.17f*b.shock;
        const float work=e*w.dial(D::WEAR)*.02f;
        if (fresh && work>1.2f) {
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
        if (!(w.now%16)) seat(w);
        if (b.slot<0) { b.travel=0; return; }
        b.radius=.5f*w.dial(D::REACH); b.nerve=.01f*w.dial(D::NERVE);
        b.dry=unit(1-w.dial(D::OIL)/80);
        if (!(w.now%32) || b.lost!=planned || origin!=w.lyrics[w.self].origin) read(w);
        // Set the opening chord before the first event. Later chords,
        // including every live key, must travel from the previous position.
        if (w.running && !w.now && !w.pos16) {
            for (int i=0;i<score.count && score.notes[i].at<=0;++i) {
                const auto& note=score.notes[i];
                if (note.finger<0) continue;
                auto& a=b.arm[note.finger/5];
                a.aim=note.centre;
                a.x=std::clamp(a.aim+w.dial(note.finger<5?D::LEFT:D::RIGHT),-60.f,60.f);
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
            b.arm[obj.y>0].load+=unit(obj.grams/1500);
        }
        clear(w);
        const float pos=float(w.pos16-origin), pace=std::max(.1f,float(w.inc16*w.sr));
        for (int h=0;h<2;++h) move(w,h,pos,pace);
        const float target[]={w.soft,w.sostenuto?1.f:0.f,w.pedal};
        for (int i=0;i<3;++i) b.feet[i]+=std::clamp((w.chosen==w.self?target[i]:0)-b.feet[i],-25*w.dt,25*w.dt);
        w.hold(b.slot,PEDALS,b.feet[0],b.feet[1],b.feet[2]);
    }
    bool quiet() const override { return rail.quiet() && rub==0 && !(b.travel*b.dry); }
    void play(World& w,const Sound&,Sound& out,int n) override {
        for (int i=0;i<n;++i) {
            rub+=(unit(b.travel/230)*b.dry-rub)*float(100/w.sr);
            phase+=float((630+1.8f*b.travel)/w.sr); phase-=std::floor(phase);
            out.l[0][i]=out.r[0][i]=.09f*rail.tick(w.into+i)+.0015f*rub*s88m::sin(6.283185f*phase);
        }
        World::settle(rub); rail.settle();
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
        return 48;
    }
};
}
