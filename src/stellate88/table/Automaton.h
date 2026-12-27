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
    Tube tube;
    Rung casework;
    double phase = 0;
    float smooth = 0, lip = 0, tail = 0, voice = 0;
    uint32_t random = 0;
    static float unit(float v) { return std::clamp(v, 0.f, 1.f); }

    // One peg per phone. Its height sets the lever travel. The pattern's clock is
    // the datum, so changing speed neither jumps the drum nor changes the keys.
    Seg read(World& w, bool& leading) {
        constexpr int vowels[] = { PH_AA, PH_EH, PH_IY, PH_O, PH_UW };
        b.ph = vowels[std::clamp(int(w.dial(D::VOWEL) + .5f), 0, 4)];
        const Seg& plain = targets[b.ph].part[0];
        const Lyrics& l = w.lyrics[w.self];
        if (!l.pattern || !l.pattern->drum || l.length <= 0) return plain;
        const auto& list = *l.pattern->drum;
        if (list.empty()) return plain;
        const double clock = w.pos16 - l.origin + b.extra;
        double pos = clock - std::floor(clock/l.length)*l.length;
        if (pos >= l.length + list.front().start) pos -= l.length;
        auto after = std::upper_bound(list.begin(), list.end(), pos + 1e-6, [](double x, const auto& e) { return x < e.start; });
        if (after == list.begin()) return plain;
        const auto& e = *--after;
        const float u = unit(float(pos - e.start) / std::max(.0001f, e.dur));
        const int pin = int(after - list.begin()) % 32;
        b.pin = pin + u;
        float lift = 0;
        for (int i = 0; i < w.me().pins; ++i) if (int(w.me().pin[i][0]+.5f)%32 == pin) lift = w.me().pin[i][1];
        if (!lift || e.ph >= PH_COUNT) return plain;
        leading = (e.flags & PF_ONSET) && u < 1 && w.dial(D::CRANK) > .01f;
        if (leading && !b.down) {
            const auto& upcoming = l.pattern->notes[size_t(e.note)];
            b.note = upcoming.n;
            b.vel = upcoming.v / 127.f;
        }
        b.ph = e.ph;
        Seg g = targets[e.ph].at(u);
        // Anticipate the vowel under the consonant, keeping the closure on top.
        const Seg* base = &g;
        if (!phoneVowel(e.ph)) {
            base = &plain;
            for (auto i = after; i != list.end() && i->note == e.note; ++i)
                if (phoneVowel(i->ph)) { base = &targets[i->ph].part[0]; break; }
        }
        g.q1 = plain.q1 + (base->q1 - plain.q1)*lift;
        g.q2 = plain.q2 + (base->q2 - plain.q2)*lift;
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
        else { g.q1 += 3*jaw*a; g.q2 += 3*jaw*c; }
        g.q1 = std::clamp(g.q1 + 3*back*d, tract::Q1_LO, tract::Q1_HI);
        g.q2 = std::clamp(g.q2 + 3*back*e, tract::Q2_LO, tract::Q2_HI);
        if (b.first) { b.q1.x = g.q1; b.q2.x = g.q2; b.first = false; }
        tract::areaFromQ(b.q1.move(g.q1,dt,145), b.q2.move(g.q2,dt,145), b.area);
        // Keep the release at the place that was shut until its spring has opened it.
        if (g.cw) { b.cx = g.cx; b.ca = g.ca; }
        if (g.cw2) { b.cx2 = g.cx2; b.ca2 = g.ca2; }
        g.cx = b.cx; g.ca = b.ca; g.cx2 = b.cx2; g.ca2 = b.ca2;
        g.cw = unit(b.pinch.move(g.cw, dt, 280));
        g.cw2 = unit(b.second.move(g.cw2, dt));
        g.lips = unit(b.lips.move(std::max(g.lips, w.dial(D::LIPS)*.01f),dt));
        tract::constrict(g, b.area);
        Seg hand;
        hand.cx = .89f; hand.ca = .04f; hand.cw = unit(b.tip.move(w.dial(D::TIP)*.01f,dt));
        hand.cx2 = 1; hand.ca2 = 0; hand.cw2 = unit((g.lips-.85f)/.15f);
        tract::constrict(hand, b.area);
        if ((b.broken & Ring) && b.ph == PH_IY)
            for (int i = 27; i <= 30; ++i) b.area[i] *= .12f;
        b.nose.move(b.broken & Flap ? .65f : std::max(g.velum,w.dial(D::NOSE)*.0065f),dt);
        b.length = w.dial(D::SIZE);
        b.voice = g.av;
        b.gap = g.abd;
    }
    void restore(const Put& p) {
        b.wearing = p.wearing; b.broken = 0;
        for (int i = 0; i < p.wears; ++i) if (p.worn[i].what >= 12 && p.worn[i].what < 16)
            b.broken |= 1 << (p.worn[i].what - 12);
    }
public:
    void provision(double rate) override {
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
    void reset() override { tube.reset(); phase = smooth = lip = tail = voice = 0; casework.rest(); random = 0; }
    void begin(World& w) override { b = {}; restore(w.me()); }
    void seam(World& w) override { restore(w.me()); b.wait = 0; }
    bool timedLifts() const override { return true; }
    void drive(World& w,double& from,double& to) override { b.shaft.drive(w,from,to); }
    void turned(World&,float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void key(World& w,int note,float how) override {
        if (sung(w)) return;
        b.down = true; b.note = note; b.vel = how;
        b.stroke = .95f + .1f*w.dice(++b.serial);
        if (!b.pressure) b.cam.x = float(note);
    }
    void held(World&, bool down) override { if (!down) b.down = false; }
    void knocked(World& w, float how) override {
        if (!w.silent) casework.hit(.06f*how, .25f, .7f, 0, uint32_t(w.now));
    }
    bool struck(World& w, const Blow& q) override {
        const float height = q.met.at.z;
        if (!w.unheard(int(q.when)))
            casework.hit(Rung::force(q.grams,q.speed,520),height/177,Rung::softOf(q.with),q.when,q.n);
        // The catches yield in order of strength. A single brick can bounce.
        if (q.joules() * w.dial(D::WEAR) * .02f > 1.25f && !b.wait && q.with != WRENCH) {
            for (int part : {Jaw,Split,Flap,Ring}) if (!(b.broken & part)) {
                if (part == Jaw || part == Flap) {
                    Loose piece;
                    piece.r = part == Jaw ? 3.f : 1.5f;
                    piece.grams = part == Jaw ? 210.f : 28.f;
                    piece.at = w.me().place({7, 15, part == Jaw ? 151.f : 164.f});
                    piece.v = w.me().place({20, 78, 36}) - w.me().place({});
                    piece.bounce = .24f;
                    w.letGo(piece);
                }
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
            restore(w.me());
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
        bool lead = false;
        mouth(w,read(w,lead));
        const bool sings = b.down || lead;
        const float load = .4f + .011f*w.dial(D::WEIGHT);
        const float leak = (b.broken & Split) ? .43f : 0;
        b.lung = unit(b.lung + w.dt * (speed*.72f + (sings ? -load*(.09f+.06f*b.vel)-leak : 2.2f)));
        b.intake += ((!sings && b.lung < .999f ? 1.f : 0.f)-b.intake)*w.dt*24;
        b.pressure = sings ? unit(b.lung*4)*load*(.36f+.64f*b.vel)*b.stroke/(1+leak) : 0;
        b.cam.move(b.note + w.bend - .65f*unit(1-4*b.lung),w.dt,285);
        casework.step();
    }
    bool quiet() const override { return !b.down && !b.pressure && b.intake < .0001f && tail <= 0 && casework.quiet(); }
    void play(World& w, const Sound&, Sound& out, int n) override {
        const float hears = w.dial(D::HEARS)*.01f;
        std::array<float,STEP> air {};
        if (hears > 0) air = w.heard(w.me().place({12,0,158}),.3f);
        const auto& t = sing::pulseTables();
        const double hz = World::hertz(std::clamp(b.cam.x, 18.f, 108.f));
        const int mip = sing::lfMip(hz,w.sr);
        int row; float mix;
        sing::lfRow(1.22f + .085f*(b.length-17.5f) - .29f*b.pressure, row,mix);
        tube.shape(0,b.area,b.length,std::max(0.f,b.nose.x),b.gap,true);
        float src[4] {}, flow[4] {}, asp[4] {}, fric[4] {}, noise[4] {}, y[4];
        const float dt = 1/float(w.sr);
        for (int i=0; i<n; ++i) {
            smooth += (b.pressure-smooth)*dt*220;
            voice += (b.voice-voice)*dt*480;
            const float a = sing::lfRead(t.table(row,mip),t.len[mip],phase);
            const float c = sing::lfRead(t.table(row+1,mip),t.len[mip],phase);
            flow[0] = sing::flowRead(t,row,mix,phase);
            src[0] = smooth*voice*(a+(c-a)*mix);
            phase += hz*dt;
            phase -= std::floor(phase);
            noise[0] = w.dice(++random)*2-1;
            asp[0] = noise[0]*(smooth*(.001f + .025f*b.gap + ((b.broken & Split) ? .07f : 0)) + .014f*b.intake)
                     + .055f*hears*air[i];
            fric[0] = .83f*smooth;
            tube.run(src,flow,asp,fric,noise,y);
            lip += (y[0]-lip)*std::min(1.f,24000*dt);
            const float v = .042f*lip + .18f*casework.tick(w.into+i);
            out.l[0][i] = out.r[0][i] = v/std::sqrt(1+v*v);
            tail = b.pressure || std::fabs(air[i]) > .00001f ? .18f : tail-dt;
        }
        casework.settle();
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
        return n;
    }
};
} // namespace s88::tabletop
