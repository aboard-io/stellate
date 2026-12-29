// What the machines that do what a player's limb does share (docs/TABLE-THINGS.md, "A hold"). In C++ and not in SPL because they play other things.
// A clockwork like the others (Machine.h), turned by a rim. What it plays is a roll of paper, or the figure that it was made with; and a key of the
// track that stands at it is played at once. What each one does with a note is in its own file: Slide, Sticks, Foot, Bow, Fingers, Picks.
//
//   in time    a note's place is known before it comes, so the limb sets off early and is there on its very sample
//   it wears   each stroke takes a little off: a chain stretches (late), a cam gets a flat (too hard, too soft), a screw works loose
//              (beside the place), and at the last it misses, and hits what it should play. New, all of that is exactly nothing
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

struct Event { long n = -1; double at = 0; float len = 0, how = 0; int key = 60; }; // n: which one it is, counted through the rounds of the roll
struct Figure { const Hole* holes; int many; float length; };

class Player : public Thing {
protected:
    // in every body, first
    struct Clockwork {
        machine::Works works;
        long first = 0; uint32_t done = 0;           // the first note that is still to come, and which of those after it have been
        double was = -1e9; uint32_t cut = 0;         // where its rim was, and which roll that was
        struct Down { int key = -1; double off = 0; bool live = false; } down[10];
        float worn = 0; uint32_t mended = 0;
        int strokes = 0, slot = -1;                  // how many it has made; what it plays
        float ago = 9, how = 0;                      // seconds since the last one, and how hard that was
        Vec at, here; float to = 0;                  // where it has hold of that, on the table and seen from itself; how far that part was
    };
    machine::Clatter iron;
    machine::Looks looks;

    // every one has these three dials first
    enum { WEAR, WORN, NOISE };
    virtual Clockwork& c() = 0;
    virtual Figure figure(const World&) const = 0;
    const Clockwork& c() const { return const_cast<Player*>(this)->c(); }

    // ---- what it plays
    Figure sheet(const World& w) const { const Roll& r = w.me().roll; return r.many ? Figure { r.holes, r.many, r.length } : figure(w); }
    bool event(const World& w, long n, Event& e) const {
        const Roll& r = w.me().roll; const Figure f = sheet(w);
        if (n < 0 || !f.many) return false;
        const long lap = n / f.many;
        if (lap && r.many && !r.again) return false;
        const Hole& h = f.holes[n % f.many];
        if (h.at >= f.length) return false;
        e = { n, double(r.many ? r.from : 0) + double(lap) * double(f.length) + double(h.at), h.len, h.how, h.key };
        return true;
    }
    // the first that is not before x
    long seek(const World& w, double x) const {
        const Figure f = sheet(w);
        if (!f.many) return 0;
        const double from = double(w.me().roll.many ? w.me().roll.from : 0);
        const long lap = std::max(0L, long(std::floor((x - from) / double(f.length))));
        int lo = 0, hi = f.many;
        while (lo < hi) { const int k = (lo + hi) / 2; if (from + double(lap) * double(f.length) + double(f.holes[k].at) < x - pins::EDGE) lo = k + 1; else hi = k; }
        return lap * f.many + lo;
    }
    // the next one after x that has not been, for a limb that has to set off. nth: 0 that one, 1 the one after it
    bool ahead(const World& w, Event& e, int nth = 0) const {
        for (long n = c().first; n < c().first + 32; ++n) { if (!event(w, n, e)) return false; if (n < c().first + 32 && c().done >> (n - c().first) & 1) continue; if (nth-- <= 0) return true; }
        return false;
    }
    // f(event, samples into the step), on its sample
    template <class F> void notes(World& w, const World::Rim& r, F&& f) {
        Clockwork& k = c();
        const uint32_t cut = w.me().roll.many ? w.me().roll.cut : 0;
        if (std::fabs(r.from - k.was) > 0.02 || cut != k.cut) { // (it was turned on, or the song has jumped: what was to be before is gone)
            k.cut = cut; k.done = 0; k.first = seek(w, r.from - 1);
            Event e;
            for (int i = 0; i < 32 && event(w, k.first + i, e); ++i) if (e.at + late(w, e) < r.from - pins::EDGE) k.done |= 1u << i;
        }
        k.was = r.to;
        if (!(r.to > r.from)) return;
        Event e;
        for (int i = 0; i < 32 && event(w, k.first + i, e) && e.at < r.to - pins::EDGE; ++i) {
            if (k.done >> i & 1) continue;
            const double at = e.at + late(w, e);
            if (at >= r.to - pins::EDGE) continue;
            k.done |= 1u << i;
            if (at > r.from - 1 && !misses(w, e)) f(e, std::clamp(int((at - r.from) / (r.to - r.from) * w.span + 1e-4), 0, w.span - 1));
        }
        while (k.done & 1) { ++k.first; k.done >>= 1; }
    }

    // ---- how worn it is, 0 as it was made, 1 a ruin
    using Thing::worn;
    float worn(const World& w) const { return std::clamp(w.dial(WORN) * 0.01f + c().worn, 0.f, 1.f); }
    // a stroke has been made: so much less is left. It lasts some sixty of them on the fastest, and four thousand on the slowest
    void wears(const World& w, float hard) {
        const float rate = w.dial(WEAR);
        if (rate > 0) c().worn = std::min(1.f, c().worn + (0.5f + hard) * (0.6f + 0.8f * w.dice(uint32_t(c().strokes) * 53u + 7u)) / (60 * s88m::exp2((100 - rate) * 0.065f)));
        ++c().strokes;
    }
    double late(const World& w, const Event& e) const { const float o = worn(w); return o <= 0 ? 0 : 0.95 * double(s88m::pow(o, 1.6f) * (0.35f + 0.65f * w.dice(uint32_t(e.n) * 31u + 1u))); } // sixteenths: the chain
    float force(const World& w, long n) const {
        const float cam=worn(w)*(1.3f*w.dice(uint32_t(n)*37u+2u)-.25f);
        return w.reflex().push()+cam;
    }
    float beside(const World& w, long n) const {
        const float o=worn(w);
        const float screw=o<=0 ? 0 : s88m::pow(o,1.2f)*(2*w.dice(uint32_t(n)*41u+3u)-1);
        return std::clamp(screw+w.reflex().aim,-1.f,1.f);
    }
    bool misses(const World& w, const Event& e) const { const float o = worn(w); return o > 0.8f && w.dice(uint32_t(e.n) * 43u + 4u) < (o - 0.8f) * 1.2f; }
    // so far gone that this stroke breaks something
    bool breaks(const World& w, long n, float often) const { const float o = worn(w); return o > 0.6f && w.dice(uint32_t(n) * 47u + 5u) < (o - 0.6f) * 2.5f * often; }

    // ---- fingers on keys: down, and up again when the paper says so
    void down(World& w, int slot, int key, float how, int when, double off, bool live = false) {
        up(w, slot, key, when);
        Clockwork::Down* to = nullptr;
        for (auto& q : c().down) if (q.key < 0) { to = &q; break; }
        if (!to) { to = &c().down[0]; for (auto& q : c().down) if (q.off < to->off) to = &q; w.lift(slot, to->key, when); }
        if (!live && w.awake) off+=w.reflex().hold;
        *to = { key, off, live };
        w.press(slot, key, how, when);
    }
    void up(World& w, int slot, int key, int when) { for (auto& q : c().down) if (q.key == key) { w.lift(slot, key, when); q.key = -1; } }
    // (when the song stands still, they all come up)
    void lifts(World& w, int slot, const World::Rim& r) {
        for (auto& q : c().down) if (q.key >= 0) {
            if (q.live ? !(w.chosen == w.self && w.down[q.key >> 5] >> (q.key & 31) & 1) : !w.running || q.off < r.to - pins::EDGE) {
                const int when = q.live || !(r.to > r.from) ? 0 : std::clamp(int((q.off - r.from) / (r.to - r.from) * w.span + 1e-4), 0, w.span - 1);
                w.lift(slot, q.key, when); q.key = -1;
            }
        }
    }
    void letGo(World& w) { for (auto& q : c().down) if (q.key >= 0) { w.lift(c().slot, q.key, 0); q.key = -1; } }

    // the thing beside it that has such a part, and where that is. Another one, or none any more: it lets go of the last
    bool reaches(World& w, Limb part, int note, float far) {
        Vec at; float to = 0;
        const int s = w.offers(part, note, { w.me().x, w.me().y, 0 }, far, at, to);
        if (s != c().slot) { letGo(w); c().slot = s; }
        if (s >= 0) { c().at = at; c().here = w.me().local(at); c().to = to; }
        return s >= 0;
    }

    // ---- one step of the clockwork
    World::Rim turns_(World& w) {
        glance=w.reflex().look;
        Clockwork& k = c();
        if (k.mended != w.me().wearing) { k.mended = w.me().wearing; k.worn = 0; }
        iron.step(w);
        k.works.shaft.step(w);
        const World::Rim r = k.works.slips(w);
        k.works.shaft.at = r.to;
        k.ago = std::min(9.f, k.ago + w.dt);
        k.works.hit = k.ago < 1 ? 1 - k.ago : 0;
        Event e;
        k.works.left = -1;
        if (looks.now(w, 32)) { k.works.whole = 0; if (ahead(w, e) && k.works.shaft.pace > 0.01f) k.works.left = std::max(0.f, float((e.at - r.to) / double(k.works.shaft.pace))); shown = k.works.left; }
        k.works.left = shown;
        k.works.runsDown(w, [&](float how) { iron.click(w, 0.12f * how, 0.8f); });
        return r;
    }
    float shown = -1; // (only for the picture)
    void made(const World& w, float how, int when, float click = 0.5f) { c().ago = 0; c().how = how; wears(w, how); iron.click(w, (0.3f + 0.4f * how) * (1 + 1.5f * worn(w)), click, when); }

public:
    int playing() const override { return c().slot; }
    void provision(double rate) override { iron.provision(rate, 1.6f); }
    void reset() override { iron.reset(); }
    void turned(World&, float rev) override { c().works.turned(rev); }
    float turns() const override { return c().works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { c().works.drive(w, from, to); }
    void knocked(World& w, float how) override { if (const float o = worn(w); o > 0.25f) c().works.jarred(w, how * o, 0); } // (what sits tight does not slip)
    void begin(World& w) override { fresh(w, {}); }
    void seam(World& w) override { machine::Works k = c().works; k.seam(); fresh(w, k); }
    virtual void clean() = 0;                        // its body as it was made
    void fresh(World& w, const machine::Works& k) { clean(); c().works = k; c().mended = w.me().wearing; }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(NOISE) * 0.01f); }
    bool quiet() const override { if (!c().works.still() || !iron.quiet()) return false; for (const auto& q : c().down) if (q.key >= 0) return false; return true; }
    // the rim and how fast it goes; seconds until the next stroke; how long ago the last was, and how hard; what it plays; how worn; then its own
    int tell(float* to) const override {
        const Clockwork& k = c();
        k.works.shaft.tell(to); to[2] = k.works.left; to[3] = k.ago; to[4] = k.how; to[5] = float(k.slot); to[6] = float(k.strokes % 65536); to[7] = gone;
        to[11]=glance;
        return 8;
    }
    float glance=0;
    float gone = 0;                                  // (how worn it is, for the picture)

protected:
    // places for the picture (Thing::more), each a number in two bytes to a sixtieth of a centimetre, seen from the machine itself
    static uint8_t* put(uint8_t* to, float v) { const int n = std::clamp(int((v + 500) * 64), 0, 65535); *to++ = uint8_t(n >> 8); *to++ = uint8_t(n & 255); return to; }
    static uint8_t* put(uint8_t* to, Vec v) { return put(put(put(to, v.x), v.y), v.z); }
};

} // namespace tabletop
} // namespace s88
