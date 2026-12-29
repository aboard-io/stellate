// SPL has neither the singing reed tables nor the travelling pressure waves in the branching tract.
#pragma once
#include "Pins.h"
#include "Rung.h"
#include "../Glottis.h"
#include "../Model.h"
#include "../Tract.h"
#include "../Tube.h"

namespace s88::tabletop {
class Automaton : public Thing {
    using D = dials::automaton;
    struct Spring {
        float x = 0, v = 0;
        float move(float target, float dt, float rate = 190) {
            if (!std::isfinite(target)) target = 0;
            if (!std::isfinite(x) || !std::isfinite(v)) { x = target; v = 0; }
            rate = std::min(rate, .55f / dt);
            v += (target - x - 1.86f * v) * rate * dt;
            x += v * rate * dt;
            if (std::fabs(x - target) + std::fabs(v) < .00001f) { x = target; v = 0; }
            return x;
        }
    };
    enum Fault { Jaw = 1, Split = 2, Flap = 4, Ring = 8 };
    struct Body {
        pins::Shaft shaft;
        Spring q1, q2, tip, lips, nose, pinch, second, jaw, back, cam;
        float cx = .9f, ca = 1, cx2 = .4f, ca2 = 1;
        float area[tract::NS] {}, lung = 1, pressure = 0, intake = 0, voice = 0, gap = 0;
        float vel = .75f, stroke = 1, wait = 0, pin = 0, length = 17.5f;
        float gaze = 0, gulp = 0, age = 0, swing = 0, rock = 0, flutter = 0, puff = 0, jet = 0, tap = 0;
        float kick = 0, recoil = 0, point = .5f, weight = 0, loadAt = .5f, scar = 0;
        Spring chest, load, impact;
        double extra = 0;
        int note = 48, ph = PH_AA, broken = 0;
        uint32_t serial = 0, wearing = 0;
        bool down = false, first = true;
    } b;
    static_assert(sizeof(Body) <= 1024);
    // Expansion to closures, releases and diphthongs may allocate. Do it once, off the audio thread.
    struct Target {
        Seg part[5];
        int n = 0;
        float ms = 0;
        const Seg& at(float fraction) const {
            float left = fraction * ms;
            for (int i = 0; i < n-1; ++i) if ((left -= part[i].dur) <= 0) return part[i];
            return part[std::max(0,n-1)];
        }
    } targets[PH_COUNT];
    tube::Core<tube::Mono> tube;
    const sing::PulseTables* pulses = nullptr;
    Rung casework;
    double phase = 0;
    float smooth = 0, lip = 0, tail = 0, voice = 0;
    float bodyTone = 0, buzz = 0, wheeze = 0, rasp = 0, slit = 0;
    uint32_t random = 0;
    static float unit(float v) { return std::isfinite(v) ? std::clamp(v, 0.f, 1.f) : 0; }

    // One peg per phone. Its height sets the lever travel. The pattern's clock is
    // the datum, so changing speed neither jumps the drum nor changes the keys.
    Seg read(World& w, bool& leading, float speed) {
        constexpr int vowels[] = { PH_AA, PH_EH, PH_IY, PH_O, PH_UW };
        b.ph = vowels[std::clamp(int(w.dial(D::VOWEL) + .5f), 0, 4)];
        const Seg& plain = targets[b.ph].part[0];
        const Lyrics& l = w.lyrics[w.self];
        if (!l.pattern || !l.pattern->drum) {
            if (w.running || b.down || speed > .001f)
                b.pin = std::fmod(b.pin + (speed > .001f ? speed*32*w.dt : float(w.inc16*w.span)*w.dial(D::CRANK)),32.f);
            return plain;
        }
        if (l.length <= 0) return plain;
        const auto& list = *l.pattern->drum;
        if (list.empty()) return plain;
        const double clock = w.pos16 - l.origin + b.extra;
        double pos = clock - std::floor(clock/l.length)*l.length;
        if (pos >= l.length + list.front().start) pos -= l.length;
        auto after = std::upper_bound(list.begin(), list.end(), pos + 1e-6, [](double x, const auto& e) { return x < e.start; });
        if (after == list.begin()) return plain;
        const auto& e = *--after;
        if (pos + 1e-6 >= double(e.start) + e.dur) return plain;
        const float u = unit(float(pos - e.start) / std::max(.0001f, e.dur));
        const int pin = int(after - list.begin()) % 32;
        b.pin = float(pin) + u;
        float lift = 0;
        for (int i = 0; i < w.me().pins; ++i) if (int(w.me().pin[i][0]+.5f)%32 == pin) lift = w.me().pin[i][1];
        if (lift == 0 || e.ph >= PH_COUNT) return plain;
        // A faster drum may cross many pickups while the keyboard rests.
        // Only a pickup immediately before its own key can admit air.
        if ((e.flags & PF_ONSET) && w.running && (speed > .001f || w.dial(D::CRANK) > .01f)) {
            double beat = e.start + e.dur;
            for (auto i = after+1; i != list.end() && i->note == e.note && (i->flags & PF_ONSET); ++i) beat += i->dur;
            // On a block boundary the position can be a few ulps either side of the beat.
            double until = std::fmod(beat - (w.pos16 - l.origin) + 1e-5, l.length);
            if (until < 0) until += l.length;
            leading = until <= beat - e.start + .001;
        }
        if (leading && !b.down) {
            const auto& upcoming = l.pattern->notes[size_t(e.note)];
            b.note = upcoming.n;
            b.vel = float(upcoming.v) / 127.f;
        }
        b.ph = e.ph;
        Seg g = targets[e.ph].at(u);
        // Anticipate the vowel under the consonant, keeping the closure on top.
        const Seg* base = &g;
        if (!phoneVowel(e.ph)) {
            base = &plain;
            for (auto i = after; i != list.begin() && (i-1)->note == e.note;) {
                --i;
                if (phoneVowel(i->ph)) { base = &targets[i->ph].part[0]; break; }
            }
            for (auto i = after; i != list.end() && i->note == e.note; ++i)
                if (phoneVowel(i->ph)) { base = &targets[i->ph].part[0]; break; }
        }
        const float glide = g.kind == 'S' ? .8f : 0;
        g.q1 = plain.q1 + (base->q1 + glide*(g.q1-base->q1) - plain.q1)*lift;
        g.q2 = plain.q2 + (base->q2 + glide*(g.q2-base->q2) - plain.q2)*lift;
        g.cw *= lift; g.cw2 *= lift; g.velum *= lift; g.lips *= lift;
        return g;
    }
    void mouth(World& w, Seg g) {
        const float dt = w.dt;
        float a, c, d, e;
        tract::gradientOf(0, g.q1, g.q2, a, c);
        tract::gradientOf(1, g.q1, g.q2, d, e);
        const float jaw = b.jaw.move(b.broken & Jaw ? 1 : w.dial(D::JAW), dt);
        const float back = b.back.move(w.dial(D::BACK), dt);
        if (b.broken & Jaw) { g.q1 = targets[PH_AA].part[0].q1; g.q2 = targets[PH_AA].part[0].q2; }
        // Beyond open Ah the modal grid folds back. The last part of the
        // stroke opens the outlet directly instead of pinching the pharynx.
        const float flare = jaw > 0 && !(b.broken & Jaw) ? jaw*unit((g.q1-2)/3) : 0;
        if (!(b.broken & Jaw)) { g.q1 += 3*(jaw-flare)*a; g.q2 += 3*(jaw-flare)*c; }
        // The nose flap steals travel from the jaw on a short throat.
        const float mutter = unit((17-b.length)/2)*b.nose.x;
        g.q1 -= mutter*(1.2f+.85f*b.flutter);
        const float give = b.chest.x*(.12f*b.rock + .21f*(1-b.lung) + .13f*b.flutter);
        g.q1 += give;
        g.q2 -= .8f*give;
        g.q1 = std::clamp(g.q1 + 3*back*d, tract::Q1_LO, tract::Q1_HI);
        g.q2 = std::clamp(g.q2 + 3*back*e, tract::Q2_LO, tract::Q2_HI);
        if (b.first) { b.q1.x = g.q1; b.q2.x = g.q2; b.first = false; }
        tract::areaFromQ(b.q1.move(g.q1,dt,92), b.q2.move(g.q2,dt,92), b.area);
        for (int i=37; i<44; ++i) b.area[i] *= 1 + .16f*(float(i-36))*flare;
        // A new place gets a fresh spring. Never move a fully closed slit.
        auto pinch = [dt](Spring& spring,float& x,float& a,float& cx,float& ca,float& cw) {
            if (cw != 0 && cx != x) spring = {};
            if (cw != 0) { x = cx; a = ca; }
            cx = x; ca = a;
            cw = unit(spring.move(cw,dt,cw != 0 ? 960 : 620));
        };
        pinch(b.pinch,b.cx,b.ca,g.cx,g.ca,g.cw);
        pinch(b.second,b.cx2,b.ca2,g.cx2,g.ca2,g.cw2);
        g.lips = unit(b.lips.move(std::max(g.lips, w.dial(D::LIPS)*.01f),dt,300));
        tract::constrict(g, b.area);
        Seg hand;
        hand.cx = .89f; hand.ca = .04f; hand.cw = unit(b.tip.move(w.dial(D::TIP)*.01f,dt));
        hand.cx2 = 1; hand.ca2 = 0; hand.cw2 = unit((g.lips-.85f)/.15f);
        tract::constrict(hand, b.area);
        if (b.broken & Ring)
            for (int i = 27; i <= 30; ++i) b.area[i] *= .12f + .045f*b.flutter;
        // Dent where a load bears down, transiently or for as long as it stays.
        auto dent = [&](float where, float amount) {
            if (amount == 0) return;
            for (int i=0;i<44;++i) {
                const float x = (float(i)/43-where)*6;
                b.area[i] *= 1-amount*unit(1-x*x);
            }
        };
        dent(b.loadAt,.91f*unit(b.load.move(b.weight,dt,95)));
        // The pressure impulse runs ahead of the dent. First the yelp,
        // then the wall buckles, then the creased leather springs back.
        const float crush = b.kick*b.recoil*unit((.83f-b.recoil)*18);
        dent(b.point,unit(b.impact.move(b.scar + 1.3f*crush,dt,140)));
        b.nose.move(b.broken & Flap ? .65f : std::max(g.velum,w.dial(D::NOSE)*.0065f),dt);
        b.length = w.dial(D::SIZE);
        b.voice = g.av;
        b.gap = g.kind == 'F' ? std::max(.16f,g.abd) : g.kind == 'C' ? std::max(.11f,g.abd) : g.abd;
        b.jet = g.kind == 'B' ? 2.1f : g.kind == 'F' ? 2.6f : .85f;
        b.puff = g.kind == 'A' ? .85f : .35f;
    }
    void restore(const Put& p) {
        b.wearing = p.wearing; b.broken = 0;
        for (int i = 0; i < p.wears; ++i) if (p.worn[i].what >= 12 && p.worn[i].what < 16)
            b.broken |= 1 << (p.worn[i].what - 12);
    }
public:
    void provision(double rate) override {
        pulses = &sing::pulseTables();
        tube.prepare(rate);
        static constexpr Rung::Shape modes[] = {{138,.28f,.22f,1},{353,.36f,.19f,2},{795,.65f,.1f,3},{1884,.32f,.08f,4}};
        casework.provision(rate, modes, 4);
        for (int j=0; j<PH_COUNT; ++j) {
            NotePhonemes np;
            np.n = 1; np.ev[0].ph = uint8_t(j);
            Target& t = targets[j];
            int hold;
            t.n = noteSegments(np, t.part, 5, hold);
            t.ms = 0;
            for (int k=0; k<t.n; ++k) t.ms += t.part[k].dur;
        }
    }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void reset() override { tube.reset(); phase = smooth = lip = tail = voice = bodyTone = buzz = wheeze = rasp = slit = 0; casework.rest(); random = 0; }
    void begin(World& w) override { b = {}; restore(w.me()); }
    void seam(World& w) override { restore(w.me()); b.wait = 0; }
    bool timedLifts() const override { return true; }
    void drive(World& w,double& from,double& to) override { b.shaft.drive(w,from,to); }
    void turned(World&,float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void key(World& w,int note,float how) override {
        if (sung(w) || note < 0 || note >= 128) return;
        b.down = true; b.note = note; b.vel = unit(how); b.age = 0;
        // A nearly empty short bellows snatches the beginning of the
        // next syllable to refill. A single held note cannot do this.
        if (b.length<17.5f && b.lung<.14f && !(b.broken & Split)) b.gulp=.09f;
        b.stroke = .95f + .1f*w.dice(++b.serial);
        if (b.pressure == 0) b.cam = {float(note),0};
    }
    void held(World& w, bool down) override {
        if (!down) { b.down = false; return; }
        if (b.down && !(w.down[b.note>>5] & (1u << (b.note&31))))
            for (int n=127; n>=0; --n) if (w.down[n>>5] & (1u << (n&31))) { b.note = n; break; }
    }
    void knocked(World& w, float how) override {
        if (!w.silent) casework.hit(.06f*how, .25f, .7f, 0, uint32_t(w.now));
    }
    bool struck(World& w, const Blow& q) override {
        const float height = q.met.at.z;
        if (!std::isfinite(height) || !std::isfinite(q.grams) || !std::isfinite(q.speed) ||
            !std::isfinite(q.when) || q.grams <= 0 || q.speed <= 0) return true;
        const float energy = q.joules(), wear = w.dial(D::WEAR)*.02f;
        if (!std::isfinite(energy)) return true;
        if (q.with != WRENCH && energy > .005f) {
            const float shock = unit(std::sqrt(energy/2));
            if (shock >= b.kick*b.recoil) {
                b.point = unit(.5f+w.me().local(q.met.at).x/42);
                b.kick = shock*(.6f+.4f*b.lung);
                b.recoil = 1;
                b.lung *= 1-.13f*shock;
                b.scar = std::max(b.scar,.45f*unit(energy*wear));
            }
        }
        if (!w.unheard(int(q.when)))
            casework.hit(Rung::force(q.grams,q.speed,520),height/198,Rung::softOf(q.with),q.when,q.n);
        // The catches yield in order of strength. A single brick can bounce.
        if (energy * wear > 1.25f && b.wait == 0 && q.with != WRENCH) {
            const int first = height < 135 ? Split : b.point < .18f ? Ring : b.point < .28f ? Flap : Jaw;
            for (int part : {first,int(Jaw),int(Split),int(Flap),int(Ring)}) if (!(b.broken & part)) {
                // The jaw and valve come away whole. The fold sheds a strip
                // of leather, the dented hoop its brass ferrule.
                Loose piece;
                piece.r = part == Jaw ? 3.f : part == Flap ? 1.5f : part == Split ? 1.f : 1.9f;
                piece.grams = part == Jaw ? 36.f : part == Flap ? 8.f : part == Split ? 4.f : 12.f;
                piece.drag = part == Split ? 3.f : .55f;
                const Vec seat = part == Jaw ? Vec{15,17,159} : part == Flap ? Vec{3,16,181}
                               : part == Split ? Vec{4,18,98} : Vec{6,16,171};
                piece.at = w.me().place(seat);
                piece.v = w.me().place({20, 48+50*b.lung, 36}) - w.me().place({});
                piece.bounce = part == Ring ? .4f : .12f;
                w.letGo(piece);
                b.broken |= part;
                b.wait = .35f;
                break;
            }
        }
        return true;
    }
    int worn(float* to,int most) const override {
        int n = 0;
        for (int j=0; j<4 && n<most; ++j) if (b.broken & (1<<j)) {
            to[3*n] = float(12+j); to[3*n+1] = 60; to[3*n+2] = 1; ++n;
        }
        return n;
    }
    void step(World& w) override {
        if (w.me().wearing != b.wearing) {
            restore(w.me()); b.scar = b.recoil = 0;
            Loose old;
            while (w.takeBack(old)) {}
        }
        if (w.silent && w.chosen == w.self) {
            b.down = false;
            for (int n=127; n>=0; --n) if ((w.down[n>>5] >> (n&31)) & 1) {
                b.note = n; b.down = true; break;
            }
        }
        b.wait = std::max(0.f,b.wait-w.dt);
        b.shaft.step(w);
        const float speed = std::fabs(b.shaft.rev);
        const double advance = w.inc16*w.span;
        b.extra += speed > .001f ? speed*32*w.dt - advance : (w.dial(D::CRANK)-1)*advance;
        b.weight = 0;
        for (int i=0; i<w.me().rested; ++i) {
            const auto& r = w.me().rests[i];
            if (r.z > 130 && unit(r.grams/2400) > b.weight) {
                b.weight = unit(r.grams/2400); b.loadAt = unit(.5f+r.x/42);
            }
        }
        b.recoil = std::max(0.f,b.recoil-w.dt*2.35f);
        const float hit = b.kick*b.recoil;
        const float choke = hit*unit((.81f-b.recoil)*16);
        bool lead = false;
        mouth(w,read(w,lead,speed));
        const bool gulp = b.gulp>0;
        b.gulp=std::max(0.f,b.gulp-w.dt);
        const bool sings = !gulp && (b.down || lead);
        const float load = .4f + .011f*w.dial(D::WEIGHT);
        const float leak = (b.broken & Split) ? .43f : 0;
        const float heavy = unit((b.length-17.5f)/1.5f);
        // A torn fold gulps air when empty, then loses pressure even at rest.
        const float refill = gulp ? 5.8f : leak != 0 ? (2.2f+5*leak*unit((.9f-b.lung)*4))*unit((1-b.lung)*6) : 2.2f;
        // Small bellows spend their reserve on sustained vowels.
        const float small = unit((17.5f-b.length)/2);
        const float held = unit((b.age-.13f)*5);
        const float pant = small*held;
        b.lung = unit(b.lung + w.dt * (speed*.72f - leak + (sings ? -load*(.09f+.06f*b.vel+pant*.76f) : refill)/(1+.48f*heavy)));
        b.intake += ((!sings && b.lung < (leak != 0 ? .93f : .999f) ? 1.f : 0.f)-b.intake)*w.dt*24;
        World::settle(b.intake);
        b.age = sings ? std::min(60.f,b.age+w.dt) : 0;
        b.swing += w.dt*(4.6f-.7f*heavy+.45f*(1-b.lung)+2*(b.stroke-1));
        b.swing -= std::floor(b.swing);
        b.flutter = s88m::sin(19*b.age)*.68f + s88m::sin(49*b.age)*.32f;
        b.rock = unit((b.age-.29f)*2.7f+pant)*s88m::sin(6.2831853f*b.swing);
        const float pulse = load*(.36f+.64f*b.vel)*b.stroke*(1+.06f*b.rock+(.035f+.23f*small*b.nose.x)*b.flutter);
        b.pressure = ((sings ? unit(b.lung*4)*pulse : 0) + 1.65f*hit) * (1-unit(1.65f*choke))/(1+leak);
        b.chest.move(b.pressure,w.dt,32-11*heavy);
        b.tap = w.running ? unit(1-std::fabs(float(std::remainder(w.pos16,4.)))*1.6f)*b.stroke : 0;
        const float bend = std::isfinite(w.bend) ? std::clamp(w.bend,-96.f,96.f) : 0;
        const float cents = (15+15*(1-b.lung)+32*pant)*b.rock + 2*b.flutter;
        const auto& r=w.reflex();
        b.gaze=r.look;
        float pitch=float(b.note) + bend + cents*.01f - .65f*unit(1-4*b.lung) + (9+7*b.point)*hit-19*choke;
        if (r.strength != 0) {
            // The kick has already lifted the reed.
            pitch += r.yelp()-(9+7*b.point)*hit+w.driftTo(b.note)*unit(1-4*b.age);
            b.pressure*=r.push()*(1-r.swallow())*(1-.85f*r.hiccup);
        }
        b.cam.move(pitch,w.dt,285);
        casework.step();
    }
    bool quiet() const override {
        return b.jaw.v == 0 && b.back.v == 0 && b.q1.v == 0 && b.q2.v == 0 && b.tip.v == 0 && b.nose.v == 0 &&
               b.lips.v == 0 && b.load.v == 0 && b.impact.v == 0 && b.chest.v == 0 && !b.down && b.pressure == 0 &&
               b.intake < .0001f && tail <= 0 && casework.quiet();
    }
    void play(World& w, const Sound&, Sound& out, int n) override {
        const float hears = w.dial(D::HEARS)*.01f;
        std::array<float,STEP> air {};
        if (hears > 0) air = w.heard(w.me().place({19,0,169}),.3f);
        const auto& t = *pulses;
        const double hz = World::hertz(std::clamp(b.cam.x, 18.f, 108.f));
        const int mip = sing::lfMip(hz,w.sr);
        int row; float mix;
        const float small = unit((17.5f-b.length)/3.5f), heavy = unit((b.length-17.5f)/1.5f);
        const float give = .11f*b.flutter + .09f*b.rock;
        // A firm, short reed closes abruptly. The long bass reed stays soft.
        const float brass = unit((17.5f-b.length)*3)*unit((b.length-15)/1.5f);
        sing::lfRow(1.34f - .64f*brass + .85f*small + .27f*heavy - .32f*b.pressure + give, row,mix);
        tube.shape(0,b.area,b.length,std::max(0.f,b.nose.x),b.gap,true);
        const float dt = 1/float(w.sr), hit = b.kick*b.recoil;
        const float loose = (b.broken & Split) ? b.lung*unit(b.chest.x+b.intake) : 0;
        const float level = .042f*(1-.43f*small);
        for (int i=0; i<n; ++i) {
            smooth += (b.pressure-smooth)*dt*(hit != 0 ? 210 : (b.pressure > smooth ? 86-36*heavy : 58));
            voice += (b.voice-voice)*dt*(b.voice > voice ? 205 : 540);
            const float a = sing::lfRead(t.table(row,mip),t.len[mip],phase);
            const float c = sing::lfRead(t.table(row+1,mip),t.len[mip],phase);
            const float flow = sing::flowRead(t,row,mix,phase);
            const float noise = w.dice(++random)*2-1;
            buzz += (noise-buzz)*dt*900;
            const float ring = b.broken & Ring ? .18f*(2*unit(8*(flow-.58f))-1) : 0;
            // Air escaping the split also radiates straight from the fold.
            rasp += (1.6f*loose + 1.2f*hit - rasp)*std::min(1.f,dt*145);
            const float src = smooth*voice*(a+(c-a)*mix)*(1+ring+.03f*buzz);
            phase += hz*dt*(1+.003f*buzz);
            phase -= std::floor(phase);
            wheeze += (noise-wheeze)*std::min(1.f,dt*6500);
            const float asp = noise*(smooth*(.001f + b.puff*b.gap) + .024f*b.intake)
                            + wheeze*rasp;
            const float fric = b.jet*smooth;
            tube.incident = .055f*hears*air[i];
            float y;
            tube.run(&src,&flow,&asp,&fric,&noise,&y);
            lip += (y-lip)*std::min(1.f,(24000-9500*small)*dt);
            bodyTone += (lip-bodyTone)*std::min(1.f,2700*dt);
            slit += (wheeze-slit)*std::min(1.f,dt*1800);
            const float hiss = (wheeze-slit)*rasp*(.6f+flow);
            const float v = .039f*hiss + level*(lip+(.25f+.23f*heavy)*bodyTone) + .075f*casework.tick(w.into+i);
            out.l[0][i] = out.r[0][i] = v/std::sqrt(1+v*v);
            tail = b.pressure != 0 || std::fabs(air[i]) > .00001f ? .23f : tail-dt;
        }
        if (w.into+n >= w.span) {
            for (float* x : {&smooth,&voice,&lip,&bodyTone,&wheeze,&buzz,&rasp,&slit}) if (std::fabs(*x)<1e-20f) *x=0;
            tube.flush();
        }
        if (w.nerves == 0 || w.ends(n)) casework.settle();
    }
    int tell(float* t) const override {
        b.shaft.tell(t);
        t[2]=b.lung; t[3]=b.nose.x; t[4]=b.pin; t[5]=b.cam.x; t[6]=float(b.broken);
        t[7]=b.jaw.x; t[8]=b.back.x;
        t[9]=std::max(b.tip.x, b.cx > .8f && b.cx < .96f ? b.pinch.x : 0.f);
        t[10]=std::max(b.lips.x, b.cx >= .96f ? b.pinch.x : 0.f); t[11]=float(b.ph);
        return 12;
    }
    int more(uint8_t* to,int most) const override {
        const int n = std::min(most,tract::NS);
        for (int j=0;j<n;++j) to[j] = uint8_t(std::min(255.f,std::round(64*std::sqrt(std::max(0.f,b.area[j])))));
        if (most < n+7) return n;
        const float works[] = { b.chest.x*.5f, b.intake, .5f+.5f*b.rock, b.tap, b.recoil*b.kick, b.scar, b.point };
        for (int i=0;i<7;++i) to[n+i] = uint8_t(std::round(255*unit(works[i])));
        if (b.gaze == 0 || most<n+8) return n+7;
        to[n+7]=uint8_t(128+126*b.gaze);
        return n+8;
    }
};
} // namespace s88::tabletop
