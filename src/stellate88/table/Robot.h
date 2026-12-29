// SPL cannot read the next chord or send a physical key press to another body.
#pragma once
#include "Rung.h"
#include "Keybed.h"
#include "Fingering.h"
#include "../Model.h"

namespace s88::tabletop {
class Robot : public Thing {
    using D = dials::robot;
    using F = Fingering;
    struct Finger {
        uint8_t want=0, down=0, source=0, next=0, last=0;
        float side=0, on=0, gate=0, until=0;
        float hold=0;
        float centre=0, wait=0, age=0, force=0, cam=0, velocity=0, contact=0;
        float pad(int k,float radius) const {
            const float x=F::place(k), d=x-centre;
            if (F::black(k) || std::fabs(d)<=radius || std::fabs(d)>radius+.801f) return x;
            return x-std::copysign(.8f,d);
        }
    };
    // Angles in degrees. A damped drive, with torque in Nm and
    // inertia in kg m². The stops take up any remaining momentum.
    struct Axis {
        float angle=0, speed=0;
        void follow(float dt,float goal,float low,float high,float rate,float inertia) {
            const float error=std::clamp(goal,low,high)-angle;
            const float torque=std::clamp(.08f*error-.0035f*speed,-.72f,.72f);
            speed=std::clamp(speed+dt*57.29578f*torque/inertia,-rate,rate);
            angle=std::clamp(angle+dt*speed,low,high);
            if (angle==low || angle==high) speed=0;
        }
    };
    struct Arm {
        Axis yaw, pitch, roll;
        float x=0, v=0, aim=0, lift=0, rest=1;
        float load=0, slide=0, speed=0, forward=0;
    };
    struct Body {
        Arm arm[2];
        Finger fingers[10];
        int slot=-1, lost=0, swept=0;
        int8_t brush=-1, side=0;
        uint32_t serial=0, wearing=0;
        float feet[3] {}, shock=0, delay=0, breath=0, lean=0, gaze=0, dry=0, sweep=0;
        float marks[MOST_THROWN] {};
        bool running=false, near=false;
        Keybed keys, follow;
        float stretch=0, shift=0, twist=0, glance=0, look=0, energy=0, turning=0, surprise=0;
        int slap=-1;
        uint16_t learned[8] {};
        unsigned practice=0, stroke=0;
        int slip=0;
        uint32_t beat=~0u;
        float accent=0, late=0, recover=0;
        float windup=0, weight=0, rock=0, bench=0, pull=0, flex=0, ready=0;
        float wine=0, sway=0, steady=0, reach=0, courage=0, plannedSpan=0, plannedNerve=0;
        float radius=11, nerve=.5f, travel=0, across=0, depth=184;
    } b;
    static_assert(sizeof(Body)<=1024);
    Rung rail, wood;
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
        auto include=[&](const Pattern& page,int most) {
            int count=0;
            for (const auto& n:page.notes) {
                if (++count>most) break;
                hash=hash*16777619u ^ (uint32_t(n.s)*131u+unsigned(n.n));
                hash=hash*16777619u ^ uint32_t(int(n.o+64)+int(n.l*100)*128+n.v*131);
            }
        };
        include(p,F::page);
        // A page turn need not come as a surprise. Finger the opening
        // separately so it agrees with the new page when it arrives.
        constexpr int preview=32;
        if (l.following) include(*l.following,preview);
        // Move and limit the mechanism immediately, but wait for the
        // knobs to settle before copying a whole page out again.
        if (b.plannedSpan == 0 || b.steady>.12f) {
            b.plannedSpan=b.radius; b.plannedNerve=b.nerve;
        }
        hash=hash*131u+unsigned(b.plannedSpan*100);
        hash=hash*131u+unsigned(b.plannedNerve*100);
        const float pace=std::max(.1f,float(w.inc16*w.sr));
        hash=hash*131u+unsigned(pace*3);
        if (hash==stamp && b.lost==planned) return;
        stamp=hash; planned=b.lost;
        auto copy=[&](const Pattern& page,int most) {
            score.count=0;
            for (const auto& n:page.notes) {
                if (n.n<21 || n.n>108) continue;
                const float at=(float(n.s)+.01f*n.o)*step;
                auto& q=score.notes[score.count++];
                q={at,at+n.l*step,n.n}; q.velocity=n.v;
                if (score.count==most) break;
            }
            score.plan(b.plannedSpan,planned,b.plannedNerve,pace);
        };
        F::Note opening[preview];
        int size=0;
        if (l.following) {
            copy(*l.following,preview);
            size=score.count;
            std::copy_n(score.notes,size,opening);
        }
        copy(p,F::page);
        for (int i=0;i<size && score.count<F::page;++i) {
            auto n=opening[i];
            if (n.at<0) continue;
            n.at+=float(l.length); n.end+=float(l.length);
            score.notes[score.count++]=n;
        }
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
    // The rail turns with the spine. The last joint includes the hand
    // and felt. Beyond the stop the cam still falls, short of the key.
    Vec shoulder(float slide) const {
        return {3+b.bench+b.rock+15*b.stretch-b.twist*slide, b.shift+slide,105+6*b.stretch};
    }
    float railAt(float y) const { return std::clamp(y-b.shift,-48.f,48.f); }
    float shortest(Vec p) const {
        const Vec railAxis{-b.twist,1,0};
        const float t=dot(p-shoulder(0),railAxis)/dot(railAxis,railAxis);
        return length(p-shoulder(std::clamp(t,-48.f,48.f)));
    }
    float span(int h,Vec p) const { return length(p-shoulder(b.arm[h].slide)); }
    static constexpr float limit=91;
    float effort(int h,int key) const {
        // Rising buys distance, but takes weight off the hammers.
        const float easy=74-28*b.stretch;
        return unit((span(h,b.keys.key(key))-easy)/(limit-easy));
    }
    // Remember the journey, not its position in the piece. A familiar
    // leap starts while the last finger is still holding its key.
    unsigned route(const F::Note& n) const {
        if (!n.from || std::fabs(F::place(n.from)-F::place(n.key))<9) return 0;
        return n.from*128+n.key;
    }
    bool familiar(const F::Note& n) const {
        const unsigned path=route(n);
        if (path) for (auto old:b.learned) if (old==path) return true;
        return false;
    }
    // Both hands borrow time together. The widest opening and the most
    // extended arm determine how much weight has to leave the seat.
    void balance(World& w,const F::Note& note) {
        if (b.beat==uint32_t(w.now)) return;
        b.beat=uint32_t(w.now); b.accent=0; b.slip=0;
        float low=61,high=-61,reach=0,leap=0,load=0;
        bool known=false;
        int edge=0,approach=0,outer=0;
        const float pace=std::max(.1f,float(w.sr*w.inc16));
        for (int i=first(note.at);i<score.count && score.notes[i].at==note.at;++i) {
            const auto& n=score.notes[i];
            if (n.finger<0 || !has(n.finger)) continue;
            const float x=F::place(n.key);
            low=std::min(low,x); high=std::max(high,x);
            const float distance=span(n.finger/5,b.keys.key(n.key));
            const float jump=n.from?std::fabs(x-F::place(n.from)):0;
            const bool ready=familiar(n);
            if (route(n) && !ready) b.learned[b.practice++%8]=uint16_t(route(n));
            leap=std::max(leap,jump);
            if (distance>reach) { reach=distance; outer=n.key; }
            // Below half rise there is still enough purchase on the
            // seat to change direction without heaving the trunk.
            const float work=distance+.8f*jump*unit(2.25f*(b.stretch-.5f))-(ready?2.6f:0);
            if (work>load) {
                load=work; edge=n.key; approach=n.from; known=ready;
            }
        }
        // Given a long enough hold, plant both shoes and drag the bench.
        // A short note beyond the stop only gets a knock on the wood.
        const float excess=reach-limit;
        if (excess>1 && excess<10 && high==low && (note.end-note.at)/pace>.57f) {
            b.pull=std::min(12.f,b.bench+excess*1.23f+2);
            b.late=.18f+(b.pull-b.bench)/45;
            b.accent=1.68f;
        } else {
            if (b.recover>0) return;
            const float spread=unit((high-low-29)/10)*unit((leap-6)/7)*b.stretch;
            const float risk=std::max({spread,(load-84)/8,(reach-82)/7});
            if (risk<.32f) return;
            const float strength=unit(.36f+.64f*risk);
            b.accent=strength;
            b.late=(.058f+.146f*strength)*(known?.82f:1);
            // Catch the near edge on a long, poorly supported landing.
            if (approach && edge!=approach && leap>=9 && load>86)
                b.slip=reach>88?outer:edge;
        }
        b.recover=b.late+(.54f+.22f*b.accent);
        b.windup=b.late;
        b.weight=b.accent;
    }
    void shiftWeight(World& w,float pace) {
        b.late=std::max(0.f,b.late-w.dt*std::clamp(pace*.054f,.34f,.58f));
        b.recover=std::max(0.f,b.recover-w.dt);
        b.windup=std::max(0.f,b.windup-w.dt);
        // Rock back, then pitch forward. The feet move with stick-slip
        // friction. Each release excites the same wood at a new point.
        b.ready=std::max(0.f,b.ready-w.dt);
        const float aim=b.windup>.105f?-1.8f*b.weight:b.windup>0?3.4f*b.weight:
            b.ready>0?1.25f*b.stretch:0;
        const float relax=8-5*b.stretch;
        const float dx=(aim-b.rock)*w.dt*(b.windup>0?24:relax);
        b.rock+=dx; World::settle(b.rock);
        const float slide=std::min(b.pull-b.bench,45*w.dt);
        b.bench+=slide;
        if (!w.running || (slide == 0 && dx == 0)) return;
        b.flex+=std::fabs(dx)+slide;
        const float tooth=(slide>0?.48f:.25f)*(1+.26f*w.dice(b.stroke+61));
        if (b.flex>=tooth) {
            b.flex-=tooth;
            ++b.stroke;
            const float force=slide>0?.23f:.065f*unit(std::fabs(dx)/(44*w.dt));
            if (!w.silent) wood.hit(force,.15f+.06f*w.dice(b.stroke),.44f,0,b.stroke);
        }
    }
    Vec stop(int h,Vec p) const {
        const Vec shoulderAt=shoulder(b.arm[h].slide);
        const float d=length(p-shoulderAt);
        return d>limit ? shoulderAt+(p-shoulderAt)*((limit-9)/d) : p;
    }
    bool contact(int h,int k) const {
        const Vec p=b.keys.key(k);
        return b.near && span(h,p)<=limit && length(b.follow.key(k)-p)<.95f;
    }
    void seat(World& w) {
        int slot=-1;
        float best=1e9f;
        for (int k=0;k<w.things;++k) {
            const Put& p=w.put[k];
            if (!p.kind || std::strcmp(p.kind->id,"piano")) continue;
            // A broken action no longer presents a working keyboard.
            // Release the held keys and cancel any sweep on losing it.
            if (w.bodies && (w.bodies->waiting(k) || w.bodies->level(k) >= BROKEN)) continue;
            const Pose pose = Keybed::pose(w, k);
            const Vec at=along(inverse(pose.turn), w.me().place({}) - pose.at);
            const float d=length({at.x+130,at.y-std::clamp(at.y,-60.f,60.f),0});
            if (d<best) { best=d; slot=k; }
        }
        if (slot!=b.slot) {
            for (auto& f:b.fingers) { if (f.down) w.lift(b.slot,f.down,0); f={}; }
            b.swept=0; b.brush=-1; b.slot=slot;
        }
        if (slot<0) { b.near=false; return; }
        const Pose pose = Keybed::pose(w, slot);
        Vec centre=w.me().local(pose.at);
        b.depth=centre.x; b.across=centre.y;
        b.keys=Keybed::from(pose,w.me());
        // Follow a moving target with a short delay and a speed limit.
        const float dt=8*w.dt;
        auto chase=[&](Vec& at,Vec goal,float speed) {
            const Vec d=goal-at;
            at=at+d*std::min(dt*13,speed*dt/std::max(.001f,length(d)));
        };
        if (!w.now) b.follow=b.keys;
        else {
            chase(b.follow.middle,b.keys.middle,220);
            chase(b.follow.along,b.keys.along,3);
            chase(b.follow.raised,b.keys.raised,24);
        }
        const Vec mid=b.follow.middle;
        const float stretch=unit((mid.x-57+.45f*std::fabs(mid.y)-9)/43);
        const float shift=std::clamp(mid.y*.22f,-14.f,14.f);
        const float twist=std::clamp(-b.follow.along.x*.42f,-.26f,.26f);
        auto ease=[&](float& x,float aim) { x+= (aim-x)*(!w.now?1:dt*3); };
        ease(b.stretch,stretch); ease(b.shift,shift); ease(b.twist,twist);
        // Closest point of the key fronts to the sliding shoulder.
        // Check the ends as well as the perpendicular from either stop.
        b.near=false;
        for (float slide:{-48.f,0.f,48.f}) {
            const float cm=dot(shoulder(slide)-b.keys.middle,b.keys.along);
            if (shortest(b.keys.point(std::clamp(cm,-60.f,60.f)))<=limit) {
                b.near=true; break;
            }
        }
        for (int h=0;h<2;++h) {
            Arm& a=b.arm[h];
            const float y=b.near?b.follow.point(a.aim).y:0;
            const float goal=railAt(.82f*y+(h?9:-9));
            if (!w.now) a.slide=goal;
            else {
                const float speed=std::clamp((goal-a.slide)*4,-88.f,88.f);
                a.speed+=(speed-a.speed)*dt*10;
                a.slide=std::clamp(a.slide+a.speed*dt,-48.f,48.f);
            }
        }
        // Both carriages run on the same rail. Only the hands cross.
        auto& left=b.arm[0];
        auto& right=b.arm[1];
        if (arm(0) && arm(1) && right.slide-left.slide<13) {
            const float midpoint=std::clamp(.5f*(left.slide+right.slide),-41.5f,41.5f);
            left.slide=midpoint-6.5f; right.slide=midpoint+6.5f;
            if (left.speed>right.speed) left.speed=right.speed=.5f*(left.speed+right.speed);
        }
    }
    void glance(World& w,float pos,float pace) {
        // Look into the next phrase. Only a fright can interrupt a glance.
        b.glance-=w.dt;
        if (b.glance<=0) {
            b.glance=8/pace;
            float place=0,weight=0;
            for (int i=first(pos);i<score.count && score.notes[i].at<pos+8;++i) {
                const auto& n=score.notes[i];
                if (n.finger<0) continue;
                const float far=std::fabs(n.centre-b.arm[n.finger/5].x);
                const float amount=1+far*.25f;
                place+=amount*n.centre; weight+=amount;
            }
            const Vec p=b.keys.point(weight != 0 && b.near?place/weight:0);
            b.look=std::clamp(-p.y/std::max(72.f,p.x*1.7f),-.30f,.30f);
        }
        b.surprise=std::max(0.f,b.surprise-w.dt);
        const float rate=std::clamp((b.look-b.gaze)*1.9f,-.36f,.36f);
        b.turning+=(rate-b.turning)*w.dt*6;
        b.gaze+=b.turning*w.dt;
        b.energy*=1-2.3f*w.dt;
        World::settle(b.energy);
        const float bar=s88m::sin(.39269908f*float(std::fmod(w.pos16,16.)));
        b.lean+=std::clamp((b.energy*.54f-b.lean)*w.dt*3,-.68f*w.dt,.68f*w.dt);
        b.breath+=((.46f+.42f*bar)*b.energy-b.breath)*w.dt*2;
        World::settle(b.lean); World::settle(b.breath);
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
            if (!w.running || mark == 0 || (b.swept>>i&1) || b.brush>=0) continue;
            int h=q.y>0;
            if (!arm(h)) h=1-h;
            if (arm(h) && span(h,b.keys.point(q.y))<=limit) { b.side=int8_t(h); b.brush=int8_t(i); b.sweep=0; }
        }
        if (!b.near) b.brush=-1;
        if (b.brush>=0) {
            auto& a=b.arm[b.side];
            if (!arm(b.side)) b.brush=-1;
            else if (std::fabs(a.x-p.rests[b.brush].y)<1 || b.sweep>0) {
                b.sweep+=w.dt*1.25f;
                if (b.sweep>.48f && !(b.swept>>b.brush&1)) {
                    b.swept|=1<<b.brush;
                    const int id=w.restingBody(p.rests[b.brush]);
                    if (w.bodies && w.bodies->there(id)) {
                        const Moving& m=w.bodies->of(id);
                        const Pose at=Keybed::pose(w,b.slot);
                        const Vec local=along(inverse(at.turn),m.is.at-at.at);
                        if (m.flung && std::fabs(local.x+127)<16 && std::fabs(local.z-78)<8)
                            w.bodies->push(id,along(at.turn,{-194,-245,32})*m.grams,m.is.at);
                    }
                }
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
    void glide(World& w,int h,float d,float until,const F::Note* next) {
        Arm& a=b.arm[h];
        // Initial acceleration of a cubic arriving at rest. Refit it
        // each tick so a blow, a drag or a change of pace can intervene.
        const float time=std::max(.028f,until);
        const float force=(51+78*b.nerve)*(1-.76f*b.dry);
        float accel=100*force/(1.5f+a.load);
        const float top=(185+230*b.nerve)*(1-.65f*b.dry);
        float speed=top*(1-(.21f+.32f*w.nerves)*unit((std::fabs(d)-25)/36));
        float demand=(6*d/time-4*a.v)/time;
        const float distance=std::fabs(d);
        if (next && b.dry == 0 && a.load == 0 && b.wine == 0 && (arm(1-h) || distance<80)) {
            // A cubic from rest peaks at 1.5 times the mean. Where
            // that would clip, coast between two ramps instead. Allow
            // for the velocity we already have, including a reversal.
            const float t=std::max(.001f,until-.003f);
            const float v=d<0?-a.v:a.v;
            speed=95;
            if (1.5f*distance>speed*t || std::fabs(v)>speed) {
                // Keep the stronger brakes through the landing.
                if (distance>150*t || std::fabs(v)>150) accel=F::drive;
                // d = u*t - ((u-v)^2 + u^2)/(2*accel), smaller root.
                const float sum=accel*t+v, product=accel*distance+.5f*v*v;
                const float det=sum*sum-4*product;
                const float peak=det>0 && sum>0 ? 2*product/(sum+std::sqrt(det)) : F::top;
                speed=std::clamp(peak,95.f,F::top);
                demand=std::copysign(accel,d);
            }
        }
        const float brake=std::sqrt(2*accel*distance);
        const float cap=std::min(speed,brake);
        const float goal=std::clamp(a.v+w.dt*demand,-cap,cap);
        a.v+=std::clamp(goal-a.v,-accel*w.dt,accel*w.dt);
        a.v=std::clamp(a.v,-F::top,F::top);
        if (!arm(h)) a.v=0;
        if (std::fabs(d)<.0001f && std::fabs(a.v)<.15f) { a.x+=d; a.v=0; }
        else a.x=std::clamp(a.x+a.v*w.dt,-61.f,61.f);
        b.travel+=std::fabs(a.v);
    }
    void move(World& w,int h,float pos,float pace) {
        Arm& a=b.arm[h];
        const bool brush=b.brush>=0 && b.side==h;
        const float offset=4*w.reflex().aim+dial(w,h?D::RIGHT:D::LEFT)+4*b.wine*unit(float(w.now)*w.dt*2)*w.drift(715+h,float(w.now)*w.dt*1.4);
        const F::Note* next=nullptr;
        float until=.78f, palm=a.x, bank=0, tuck=0;
        if (brush) { a.aim=w.put[b.slot].rests[b.brush].y; until=.068f; }
        else if (w.running && b.near) {
            // Keep the previous pose through contact. The hand starts
            // its next turn after the forearm has left for the new phrase.
            for (int i=first(pos-.19f*pace);i<score.count;++i) {
                const auto& n=score.notes[i];
                const float time=(n.at-pos)/pace;
                if (time>.78f) break;
                if (n.finger<0 || n.finger/5!=h) continue;
                if (time<.115f) { palm=n.centre; bank=n.bank; tuck=n.tuck; }
                if (time<=-.004f) continue;
                next=&n; until=time; a.aim=n.rail;
                if (familiar(n) && until<.24f) b.ready=until;
                for (;i<score.count && score.notes[i].at==n.at;++i) {
                    const auto& q=score.notes[i];
                    if (q.finger<0 || q.finger/5!=h) continue;
                    auto& f=b.fingers[q.finger];
                    if (f.want || until<=0 || until>.16f) continue;
                    if (f.down && f.down!=q.key &&
                        until<std::fabs(F::place(q.key)-F::place(f.down))/330+.006f) {
                        w.lift(b.slot,f.down,0); f.down=0;
                    }
                    if (!f.down) { f.next=uint8_t(q.key); f.cam=unit(1-until/.085f); }
                }
                break;
            }
        }
        float soon=1e9f;
        if (!brush) for (int j=h*5;j<h*5+5;++j) {
            const auto& f=b.fingers[j];
            if (!f.want) continue;
            if (f.wait<soon) { soon=f.wait; palm=f.centre; }
            if (f.wait<=0 && std::fabs(f.pad(f.want,b.radius)-a.x)>b.radius-.02f) {
                next=nullptr; a.aim=f.centre; until=.07f;
            }
        }
        const float d=std::clamp(a.aim+offset,-60.f,60.f)-a.x;
        glide(w,h,d,until,offset != 0?nullptr:next);
        a.rest=std::min(2.f,a.rest+w.dt);
        const float flight=unit((std::fabs(a.v)-24)/85);
        const float lift=std::max({unit((a.rest-.28f)*4)*unit((until-.08f)*5),flight,brush?1.f:0.f});
        a.lift+=(lift-a.lift)*w.dt*23;
        const float side=h?1.f:-1.f;
        const float yaw=(palm-a.x)*4.3f;
        a.yaw.follow(w.dt,yaw,h?-20:-30,h?30:20,260,.0025f);
        a.pitch.follow(w.dt,15*a.lift-5+8*tuck+14*b.shock,-30,30,220,.0022f);
        a.roll.follow(w.dt,bank-9*side*tuck+side*flight*9,-28,28,320,.0012f);
        // Move into the black keys along their actual slope.
        float forward=0;
        for (int j=h*5;j<h*5+5;++j) {
            const auto& f=b.fingers[j];
            const int k=f.want?f.want:f.down?f.down:f.next;
            if (k && F::black(k)) forward=.7f;
        }
        a.forward+=(forward-a.forward)*w.dt*15;
        const float turn=12*s88m::sin(a.yaw.angle*.017453293f);
        for (int j=h*5;j<h*5+5;++j) {
            Finger& f=b.fingers[j];
            f.age=std::min(2.f,f.age+w.dt);
            if (!has(j)) f.want=f.next=0;
            const bool wrapped=f.until>0 && pos+.01f<f.on;
            const bool lifted=w.silent ? wrapped || pos>=f.until :
                w.chosen!=w.self || !(w.down[f.source>>5]>>(f.source&31)&1);
            const bool shortTouch=f.gate<0 && f.until>0 && pos>=f.until+f.gate;
            const bool released=lifted && (wrapped || f.gate<=0 || pos>=f.until+f.gate);
            const bool flinching=b.shock>.5f && !(f.source==0 && f.age<.035f);
            // A grazing touch slides on to its written note.
            if (f.down && f.want && f.contact<0 && !flinching && !brush && contact(h,f.down)) {
                f.contact+=w.dt;
                if (f.contact<0) continue;
                f.contact=0;
            }
            if (f.contact<0) f.contact=0;
            if (f.down) f.side=f.pad(f.down,b.radius)-a.x;
            if (f.down && (!contact(h,f.down) || !has(j) || brush || flinching || f.want ||
                std::fabs(f.pad(f.down,b.radius)-a.x)>b.radius ||
                (f.age>std::max(.028f,f.hold) && (released || shortTouch)))) {
                w.lift(b.slot,f.down,0); f.down=0;
            }
            // Motor speed relative to the carriage, in cm/s. While down,
            // the key anchors the tip until the wrist runs out of span.
            // A taut arm first drags the pad across the nearer lip.
            const int target=f.next && f.want && f.wait>.003f ? f.next : f.want?f.want:f.next;
            // Open in flight. A prepared pad arrives with the hand
            // instead of having to chase the key along the keyboard.
            const float base=std::fabs(offset)>.6f?(f.want?f.centre:a.aim):
                next && !f.want ? a.x+std::max(flight,unit(1-until/.08f))*d : a.x;
            const float delta=target ? (f.want?f.pad(target,b.radius):F::place(target))-base
                : turn+float(j%5-2)*b.radius*(.23f+.14f*flight);
            const float step=(345-145*b.dry)*w.dt;
            if (!f.down) f.side+=std::clamp(delta-f.side,-step,step);
            const float neutral=target?0:turn;
            if (!f.down) f.side=std::clamp(f.side,neutral-b.radius,neutral+b.radius);
            if (!f.want) {
                if (!f.down) f.cam=std::max(0.f,f.cam-w.dt*12);
                if (f.cam == 0) f.next=0;
                continue;
            }
            f.wait-=w.dt;
            // Finish a failed stroke promptly. Do not let a note
            // outside the arm's arc block the following playable chord.
            if (f.wait<-.048f && !contact(h,f.want) &&
                (!b.near || shortest(b.keys.key(f.want))>limit ||
                    (std::fabs(d)<1 && std::fabs(a.speed)<12))) {
                if (b.surprise == 0 && b.near) {
                    b.surprise=2;
                    b.look=std::clamp(-b.keys.key(f.want).y/150,-.3f,.3f);
                }
                ++b.stroke;
                if (!w.silent) wood.hit(.65f+.17f*w.dice(b.stroke),h?.85f:.15f,.75f,0,b.stroke);
                f.next=f.want; f.want=0; f.cam=1; a.rest=0;
                continue;
            }
            if (f.wait<-.6f) { f.want=0; f.cam=0; continue; }
            f.cam=f.wait>.038f ? std::max(.2f,f.cam-w.dt*19) : unit(f.cam+w.dt*35);
            const bool graze=f.next && f.wait>.003f && f.wait<.034f;
            if (brush || (f.wait>0 && !graze) || b.shock>.52f) continue;

            int k=f.want;
            if (graze) k=f.next;
            // With a wrist held aside the same cam meets a different key.
            if (std::fabs(offset)>.6f) {
                const float at=a.x+f.side;
                while (k<108 && std::fabs(F::place(k+1)-at)<std::fabs(F::place(k)-at)) ++k;
                while (k>21 && std::fabs(F::place(k-1)-at)<std::fabs(F::place(k)-at)) --k;
            }
            if (!contact(h,k) || std::fabs(f.pad(k,b.radius)-a.x)>b.radius ||
                std::fabs(a.x+f.side-f.pad(k,b.radius))>.65f) continue;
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
            const float rush=Nerves::rush(-f.wait,b.nerve);
            f.velocity=std::min(140.f,100*f.force/.024f*time*rush);
            if (f.contact<.0009999f) continue;
            f.source=f.want; f.down=uint8_t(k); f.cam=1; f.age=0;
            if (graze) {
                f.velocity*=.64f;
                f.contact=-.032f; f.wait=.003f;
            } else f.want=0;
            f.next=0;
            f.velocity=std::max(38.f+16*w.nerves,f.velocity);
            f.side=f.pad(k,b.radius)-a.x; f.last=uint8_t(k);
            a.rest=0; b.energy=std::max(b.energy,f.velocity/140);
            w.press(b.slot,k,f.velocity/140,0);
            if (!w.silent) rail.hit(.009f*f.velocity/140,h?.72f:.28f,.36f,0,b.serial+j);
        }
    }
public:
    void provision(double rate) override {
        static constexpr Rung::Shape modes[]={{176,.23f,.3f,1},{568,.36f,.18f,2},{1470,.15f,.09f,3}};
        rail.provision(rate,modes,3);
        static constexpr Rung::Shape seat[]={{104,.18f,.47f,1},{287,.115f,.34f,2},{641,.069f,.23f,1},{1165,.047f,.13f,2}};
        wood.provision(rate,seat,4);
    }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    bool timedLifts() const override { return true; }
    void reset() override { arriving=false; chased=-1; rail.rest(); wood.rest(); phase=rub=0; stamp=0; score.count=0; planned=-1; origin=0; }
    void jump(const uint32_t*) override { reset(); arriving=true; }
    void begin(World& w) override {
        chased=-1;
        b={}; b.arm[0].aim=b.arm[0].x=-15; b.arm[1].aim=b.arm[1].x=9;
        restore(w.me()); seat(w);
        for (int j=0;j<10;++j) b.fingers[j].side=float((j%5-2)*4);
        planned=-1;
    }
    void key(World& w,int key,float how) override {
        if (key<21 || key>108 || !std::isfinite(how) || how<=0) return;
        if (b.slot<0) seat(w);
        if (b.slot<0 || !b.near) return;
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
            // A real repeat can queue behind the same pitch on a
            // different digit. Only merge simultaneous requests.
            if (previous.want==key && (!written || previous.on==written->at)) return;
            if (previous.down && previous.source==key) {
                w.lift(b.slot,previous.down,0);
                previous.down=0;
            }
        }
        auto& a=b.arm[j/5];
        auto& f=b.fingers[j];
        f.want=uint8_t(key); f.centre=centre; f.velocity=f.contact=0; f.next=0;
        const float style=unit(2*b.nerve);
        f.on=written?written->at:pos;
        f.until=written?written->end:0;
        f.gate=written?style*written->gate:0;
        if (written) how*=1+style*(written->level-1);
        if (written) balance(w,*written);
        const float strain=effort(j/5,key);
        const float accent=written?b.accent:0;
        // The body adds its momentum to the cam. The following fingers
        // inherit less of the delay on each stroke until both catch up.
        const float shove=.19f*accent+.055f*strain*strain;
        f.force=33.6f*unit(how*(.57f+.86f*b.nerve)+shove);
        f.wait=(written?style*written->lag+b.late:0)+b.delay+.02f*a.load+.046f*b.dry
            +.0012f*dial(w,D::WINE)*w.dice(++b.serial)+.023f*strain*strain;
        f.hold=std::min(.072f,.55f*f.wait);
        if (written && b.stretch>.05f && key==b.slip && b.wine == 0 && std::fabs(dial(w,j<5?D::LEFT:D::RIGHT))<.6f) {
            const int direction=written->from>key?1:-1;
            int edge=key+direction;
            if (edge>=21 && edge<=108 && F::black(edge) &&
                shortest(b.keys.key(edge))>limit) edge+=direction;
            if (edge>=21 && edge<=108 && std::fabs(F::place(edge)-centre)<=b.radius) f.next=uint8_t(edge);
        }
    }
    int playing() const override { return b.slot; }
    void startled(World& w,int slot,const Blow& q) override {
        if (!b.near || slot!=b.slot || b.shock>.35f) return;
        const Vec at=w.put[slot].local(q.at);
        if (!std::isfinite(at.y)) return;
        b.shock=Nerves::startle(q.joules(),.7f);
        b.delay=.14f*b.shock;
        b.gaze=std::clamp(-b.keys.point(at.y).y/100,-.3f,.3f);
        b.turning=0;
        if (w.running && b.shock>.7f) b.slap=at.y>0;
    }
    bool struck(World& w,const Blow& q) override {
        const float e=q.joules();
        if (!(e>.003f) || !std::isfinite(e) || q.with==WRENCH) return true;
        const Vec p=w.me().local(q.met.at);
        if (!std::isfinite(p.x) || !std::isfinite(p.y) || !std::isfinite(p.z) || !std::isfinite(q.when)) return true;
        if (!w.unheard(int(q.when))) rail.hit(.56234f*(1-.59f*w.nerves)*unit(std::sqrt(e)),unit(.5f+p.y/108),.14f,q.when,q.n);
        const bool fresh=b.shock<.55f;
        b.shock=std::max(b.shock,Nerves::startle(e,1.2f));
        b.delay=.17f*b.shock;
        const float work=e*dial(w,D::WEAR)*.02f;
        if (fresh && p.z>60 && e>.45f) {
            const int h=std::fabs(p.y-b.arm[0].x)<std::fabs(p.y-b.arm[1].x)?0:1;
            b.arm[h].v+=std::copysign(125*b.shock,b.arm[h].x-p.y);
            b.gaze=std::clamp(-p.y/22,-.30f,.30f); b.turning=0;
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
                    const float d=std::fabs(b.arm[h].x+float((i%5-2)*3)-p.y);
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
            out[3*n]=i<10?16:17; out[3*n+1]=i<10?float(i):float(i-10); out[3*n+2]=1; ++n;
        }
        return n;
    }
    void step(World& w) override {
        rail.step(); wood.step();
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
            b.beat=~0u; b.windup=b.late=b.recover=b.ready=0; b.pull=b.bench;
            score.count=0; planned=-1;
        }
        b.running=w.running;
        if (!(w.now%8)) seat(w);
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
        const auto& reflex=w.reflex();
        b.wine=w.running ? std::max(unit(.01f*dial(w,D::WINE)),reflex.wine*reflex.unsteady) : 0;
        b.sway=Nerves::wander(b.wine,w.drift(715,float(w.now)*w.dt*1.4));
        if (w.running && ((!w.lyrics[w.self].pattern && score.count) || !(w.now%32) || b.lost!=planned || origin!=w.lyrics[w.self].origin)) read(w);
        const float pos=position(w), pace=std::max(.1f,float(w.inc16*w.sr));
        // Set the opening chord before the first event. Later chords,
        // including every live key, must travel from the previous position.
        if (w.running && b.near && !w.now) {
            bool placed[2] {};
            for (int i=0;i<score.count && score.notes[i].at<=pos+.16f*pace;++i) {
                const auto& note=score.notes[i];
                if (note.finger<0 || note.at<pos-.0001f || note.from) continue;
                const int h=note.finger/5;
                auto& a=b.arm[h];
                b.fingers[note.finger].side=F::place(note.key)-note.rail;
                if (placed[h]) continue;
                placed[h]=true;
                a.aim=note.rail;
                a.x=std::clamp(a.aim+dial(w,note.finger<5?D::LEFT:D::RIGHT),-60.f,60.f);
            }
        }
        if (reflex.first) {
            b.shock=std::max(b.shock,reflex.shock);
            b.delay=std::max(b.delay,reflex.late);
            b.gaze=std::clamp(b.gaze-.23f*reflex.aim,-.3f,.3f);
        }
        b.shock=std::max(0.f,b.shock-2.8f*w.dt);
        b.delay=std::max(0.f,b.delay-.19f*w.dt);
        glance(w,pos,pace);
        shiftWeight(w,pace);
        b.travel=0;
        for (auto& a:b.arm) a.load=0;
        for (int i=0;i<w.me().rested;++i) {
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
                if (!contact(h,k) || std::fabs(F::place(k)-b.arm[h].x)>b.radius) continue;
                f.source=0; f.down=f.last=uint8_t(k); f.age=f.gate=0;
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
                key(w,q.key,float(q.velocity)/127.f);
            }
        }
        const float haze=b.wine*(.42f+.2f*w.drift(887,float(w.now)*w.dt));
        const float target[]={unit(w.soft),w.sostenuto?1.f:0.f,std::max(unit(w.pedal),haze)};
        const bool pedals=w.running && b.near && w.chosen==w.self &&
            length(b.keys.middle-Vec{0,0,73})<91;
        for (int i=0;i<3;++i)
            b.feet[i]+=std::clamp((pedals?target[i]:0)-b.feet[i],-25*w.dt,25*w.dt);
        w.hold(b.slot,PEDALS,b.feet[0],b.feet[1],b.feet[2]);
    }
    bool quiet() const override {
        if (b.brush>=0 || b.shock != 0 || b.delay != 0 || b.travel*b.dry != 0 || rub != 0 || !rail.quiet() || !wood.quiet() || b.windup != 0) return false;
        for (auto& f:b.fingers) if (f.want || f.down || (f.last && f.age<.055f)) return false;
        for (float pedal:b.feet) if (pedal != 0) return false;
        return true;
    }
    void play(World& w,const Sound&,Sound& out,int n) override {
        for (int i=0;i<n;++i) {
            rub+=(unit(b.travel/230)*b.dry-rub)*float(100/w.sr);
            phase+=float((630+1.8f*b.travel)/w.sr); phase-=std::floor(phase);
            out.l[0][i]=out.r[0][i]=.09f*rail.tick(w.into+i)+.12f*wood.tick(w.into+i)+.0015f*rub*s88m::sin(6.283185f*phase);
        }
        if (w.into+n==STEP) { World::settle(rub); rail.settle(); wood.settle(); }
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
        to[33]=uint8_t(b.swept&255); to[34]=uint8_t(b.swept>>8); to[35]=uint8_t(b.brush+1); to[36]=b.side;
        to[37]=uint8_t(unit(b.sweep)*255); if (most<48) return 38;
        for (int j=0;j<10;++j) to[38+j]=uint8_t(255*unit(b.fingers[j].velocity/140));
        if (most<69) return 48;
        for (int j=0;j<10;++j) {
            const auto& f=b.fingers[j];
            to[48+j]=uint8_t(std::clamp(128+8*f.side,0.f,255.f));
            to[58+j]=f.age<.055f?f.last:0;
        }
        to[68]=uint8_t(128+127*b.sway);
        if (most<171) return 69;
        // Sixteenths of a centimetre. The drawing takes the actual
        // contacts, including silent strokes at the end of the arm.
        int n=69;
        auto send=[&](Vec p) {
            for (float x:{p.x,p.y,p.z}) {
                const int v=int(16*std::clamp(x,-2000.f,2000.f));
                to[n++]=uint8_t(v&255); to[n++]=uint8_t((v>>8)&255);
            }
        };
        const Keybed bed=b.near?b.follow:Keybed{};
        send(bed.along*100);
        send({b.stretch*100,b.shift,b.twist*100});
        for (int h=0;h<2;++h) {
            const Arm& a=b.arm[h];
            send(shoulder(a.slide));
            send(stop(h,bed.point(a.x)+bed.raised*a.forward));
            for (int j=h*5;j<h*5+5;++j) {
                const Finger& f=b.fingers[j];
                const int k=f.next && f.wait>.003f?f.next:f.want?f.want:f.next;
                const Vec p=f.down?b.keys.point(f.pad(f.down,b.radius),F::black(f.down)):bed.point(a.x+f.side,k && F::black(k));
                send(stop(h,p));
            }
        }
        send(bed.middle);
        if (most>=177) send({b.bench,b.rock,0});
        if (most>=183) for (const auto& a:b.arm)
            for (float angle:{a.yaw.angle,a.pitch.angle,a.roll.angle})
                to[n++]=uint8_t(128+std::round(4*angle));
        return n;
    }
};
}
