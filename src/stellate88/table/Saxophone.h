// The alto saxophone (ui/table/things/saxophone). In C++ and not in SPL because it is the engine's own reed and cone (Reed.cpp), given what has been done to
// it as lengths and openings (Deeds.h).
//
//   the player  is Blown.h's: tongue, breath and fingers. Soft and low he drops the jaw and covers the reed: that is subtone
//   a cone      overblows at the octave, so there is one set of fingers for two octaves, and the octave key; over those the keys under the palm
//   the pads    are wide and of leather, and close with a small thud, the lowest the loudest
//   the bell    looks up and forward: what sounds goes that way, and what is poured on it stays in the bow. The lowest notes go through the bow, so they
//               drown first; whoever blows hard enough drives bubbles up the bell
#pragma once
#include "Blown.h"
#include "Rung.h"

namespace s88 {
namespace tabletop {

class Saxophone : public Thing {
    using D = dials::saxophone;
    enum Takes { HOLE_, DENT, RAG };
    enum Parts { WHOLE, NO_BELL, NECK, MOUTHPIECE };
    // the shell: a thin brass tube with thirty keys on it hardly rings
    static constexpr Rung::Shape SHAPE[8] = { { 236, 0.10f, 1, 1 }, { 402, 0.12f, 0.9f, 2 }, { 715, 0.10f, 0.7f, 3 }, { 1120, 0.08f, 0.55f, 4 }, { 1680, 0.06f, 0.4f, 5 },
        { 2440, 0.045f, 0.3f, 6 }, { 3390, 0.03f, 0.2f, 7 }, { 4700, 0.02f, 0.12f, 8 } };
public:
    // cm along its middle from the tip of the reed: the neck, the body, the bow and the bell end there. How high the bow's lowest place is, and where the
    // bell's mouth is. look.js has the same
    static constexpr float BODY = 27, BOW = 77, BELL = 93, LONG = 117, FLOOR = 36.8f, WIDE = 5.4f;
    static constexpr Vec MOUTH { 14.6f, 0, 66 };
    static constexpr int LOWEST = 49; // written B flat
    // what a finger does, a bit each
    enum Does : uint32_t { OCT = 1, L1 = 2, L2 = 4, L3 = 8, R1 = 16, R2 = 32, R3 = 64, GIS = 128, EB = 256, C = 512, CIS = 1024, B = 2048, BB = 4096, SIDE = 8192, PD = 1 << 14, PEB = 1 << 15,
        PF = 1 << 16, SE = 1 << 17, FIS = 1 << 18 };
    static constexpr int DOES = 19;
    static constexpr uint32_t LEFT = L1 | L2 | L3, SIX = LEFT | R1 | R2 | R3;
    static constexpr uint32_t GRIP[16] = { SIX | C | B | BB, SIX | C | B, SIX | C, SIX | C | CIS, SIX, SIX | EB, LEFT | R1 | R2, LEFT | R1, LEFT | R2, LEFT, LEFT | GIS, L1 | L2, L1 | L2 | SIDE, L1, L2, 0 };
    // over the second octave: the palm of the left hand, one after the other, and the side of the right
    static constexpr uint32_t PALM[5] = { PD, PD | PEB, PD | PEB | SE, PD | PEB | SE | PF, PD | PEB | SE | PF | FIS };
    static int degree(int note) { int d = note - LOWEST; while (d < 0) d += 12; while (d > 38) d -= 12; return d; }
    static uint32_t fingering(int note) {
        const int d = degree(note);
        if (d > 32) return OCT | L2 | L3 | (d & 1 ? R1 : R1 | R2); // (altissimo: the front key and forks)
        return d < 16 ? GRIP[d] : d < 28 ? GRIP[d - 12] | OCT : PALM[d - 28] | OCT;
    }
    // which note of the first register the same holes give, 0 the lowest: a cone is as long as its wave
    static float place(int note) { const int d = degree(note); return float(d < 16 ? d : d < 28 ? d - 12 : std::min(20, d - 12)); }
    // where the air gets out for it, cm from the reed: the wave goes on to a cone's tip, 7 cm behind it
    static float hole(float n) { return (LONG + 7) * s88m::exp2(-n / 12) - 7; }

private:
    struct Body {
        float level = 0, rain = 0;        // the water in the bow, cm deep; what was poured in of that
        float in = 0;                     // how far it has been pushed down on the body's side
        float vent = 0, air = 0, full = 0; // a bubble that is going through; what will be the next; how much of the way the water takes
        float out = 15;                   // where the open hole is (place)
        uint32_t does = 0;
        float finger[DOES] = {};
        uint32_t bubbles = 0, blows = 0;
        float bubble = 1;
        int dial = 0, off = 0;
        float sub = 0;                    // how far the jaw is dropped
        float dent[2] = {}, where[2] = {}, sore = 0;
        Mouth he;
    } b;
    Blown horn;
    Deeds deeds;
    Rung shell;
    Fizz fizz;
    float shake[STEP] = {}, tone = 0, loud = 0, open = 0;
    int clock = 0, parts = 0;
    uint32_t heard = 0;
    bool fresh = true;

    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) shell.hit(Rung::force(grams, speed, 400), place, soft, when, b.blows * 7919u + w.seed);
    }
    // so many cm of the tube, from the bell's end, lie at or behind the water. Under 5 cm it leaves the way through the bow open
    float drowned() const { return parts != WHOLE || b.level < WIDE - 0.4f ? 0 : LONG - BELL + (BELL - BOW) * 0.5f + std::max(0.f, b.level - WIDE); }
    void water(World& w) {
        b.level += std::clamp(std::min(34.f, w.dial(D::WATER) + b.rain) - b.level, -30 * w.dt, 30 * w.dt);
        const float deep = drowned(), over = std::max(0.f, b.level - WIDE), can = 84 * b.he.air;
        const bool under = deep > 0 && hole(b.out) > LONG - deep, blows = b.he.held && b.he.air > 0.02f;
        b.in += ((under && blows ? std::min(over, can) : 0.f) - b.in) * std::min(1.f, 9 * w.dt);
        b.vent *= 1 - std::min(1.f, 15 * w.dt);
        World::settle(b.vent); World::settle(b.in);
        deeds.stuck = under && over >= can;
        if (under && blows && over < can) {
            b.air += 0.5f * b.he.air * (1 - over / can) * w.dt;
            if (b.air > 0.014f + 0.03f * w.dice(b.bubbles * 3u + 1u)) { b.air = 0; ++b.bubbles; b.vent = 1; b.bubble = 0.5f + 1.5f * w.dice(b.bubbles * 5u + 2u); }
        } else b.air = 0;
        // (a wall at the end of a cone leaves the reed nothing to hold on to but a whistle. Water that is blown through is a narrow way past it, never still:
        // each bubble opens it for a moment)
        fill(w, under ? std::clamp(over / 6, 0.f, 1.f) : 0);
        deeds.deep = 0; deeds.shorter = 0; deeds.shut = 0;
    }
    void fill(World& w, float full) { b.full += (full - b.full) * std::min(1.f, 25 * w.dt); World::settle(b.full); }
    void fingers(World& w) {
        const uint32_t down = b.he.held || b.he.since < 0.35f ? b.does = b.he.count || b.he.held ? fingering(b.he.note) : 0 : 0;
        // leather on a wide hole: how heavy each pad is, grams, as it lands. (OCT, the fingers, the little fingers, the palms)
        static constexpr float PAD[DOES] = { 1, 2, 2.2f, 3, 4, 4.4f, 5, 3, 4, 7, 4, 8, 9, 2, 1.6f, 1.6f, 1.4f, 2, 1.4f };
        for (int i = 0; i < DOES; ++i) {
            const float to = down >> i & 1 ? 1.f : 0.f, was = b.finger[i], quick = 30 + 22 * World::some(b.he.who * 31u + uint32_t(i) * 911u);
            b.finger[i] = to > 0 ? std::min(1.f, was + quick * w.dt) : std::max(0.f, was - 26 * w.dt);
            // those that open a hole (G sharp, E flat, the palms) shut it when they are let go
            const bool opens = (GIS | EB | CIS | SIDE | PD | PEB | PF | SE | FIS | OCT) >> i & 1, lands = opens ? was > 0 && b.finger[i] <= 0 : was < 1 && b.finger[i] >= 1;
            if (lands && !w.silent) shell.hit(0.0022f * PAD[i] * (0.6f + 0.8f * World::some(b.he.who * 17u + uint32_t(i))), 0.25f + 0.03f * float(i), 0.9f, 0, b.he.who + uint32_t(i));
        }
        b.out += ((down || b.he.held ? place(b.he.note) : 15.f) - b.out) * std::min(1.f, 60 * w.dt);
    }
    void done(World& w) {
        const Put& p = w.me();
        deeds.keep = parts == NO_BELL ? 0.74f : parts == NECK ? 0.27f : parts == MOUTHPIECE ? 0.13f : 1;
        // subtone: soft and low, the jaw drops and the lip lies on more of the reed. It hardly beats then, and is nearly round
        const float low = std::clamp(float(14 - degree(b.he.note)) / 8, 0.f, 1.f), soft = std::clamp((0.55f - b.he.vel) / 0.3f, 0.f, 1.f);
        b.sub += (low * soft - b.sub) * (b.he.held && b.he.how == Mouth::FRESH && b.he.age < 0.01f ? 1.f : std::min(1.f, 18 * w.dt)); // (a jaw takes its time)
        const float sub = b.sub;
        deeds.cane = std::min(1.f, w.dial(D::REED) * 0.01f + 0.42f * sub);
        horn.lip = w.dial(D::LIPS) * 0.01f * (1 - 0.25f * sub);
        horn.op.breath = 5 * (1 - sub);
        deeds.spots = 0;
        for (int i = 0; i < p.laid; ++i) {
            const auto& q = p.lies[i];
            Deeds::Spot& s = deeds.spot[deeds.spots++];
            const float r = 6 + 24 * q.at; // (it widens as it goes, mm)
            if (q.what == HOLE_) s = Deeds::hole(q.at, q.key * 0.5f, r, 0.8f);
            else if (q.what == DENT) s = Deeds::squeeze(q.at, 3, 1 - q.key * 0.0097f, 0.0004f * q.key);
            else s = Deeds::squeeze(q.at, q.key, 0.4f, std::min(0.45f, 0.06f + 0.02f * q.key));
        }
        if (b.full > 0.01f && deeds.spots < Deeds::MOST) deeds.spot[deeds.spots++] = Deeds::squeeze(0.5f * (BOW + BELL) / LONG, 9, 1 - b.full * (0.90f - 0.55f * b.vent), b.full * (0.30f - 0.18f * b.vent));
        for (int i = 0; i < 2; ++i) if (b.dent[i] > 0 && deeds.spots < Deeds::MOST) deeds.spot[deeds.spots++] = Deeds::squeeze(b.where[i], 3, 1 - b.dent[i] * 0.0097f, 0.0004f * b.dent[i]);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        horn.model = &kind::SAX_ALTO;
        horn.op.type = OP_WIND; horn.op.wave = 1;
        horn.op.env = Env(30, 400, 100, 110);
        horn.op.cons = 60; horn.op.breath = 5; horn.z = 40 / 127.f;
        horn.tongue = 0.55f; horn.wander = 5; horn.least = 0.12f;
        horn.bore.provision(sr, 100); horn.takes = 2;
        horn.deeds = &deeds; horn.provision(sr);
        deeds.far = horn.far; deeds.shake = shake; deeds.clock = &clock;
        shell.provision(sr, SHAPE, 8, true);
    }
    void reset() override {
        // The first pressure wave starts in the resting bore, even
        // when the previous take ended on another fingering.
        clock = horn.since = 0;
        horn.bore.to = 400; horn.bore.endTo = 1;
        horn.rest(); shell.rest(); fizz.rest();
        std::fill_n(shake, STEP, 0.f); tone = loud = open = 0; fresh = true;
    }
    void begin(World& w) override { b = {}; b.level = w.dial(D::WATER); heard = 0; }
    void seam(World&) override {
        b.off = 0; b.sore = b.rain = 0; b.bubbles = b.blows = 0; b.he.count = 0; heard = 0;
        for (float& x : b.dent) x = 0;
    }
    void key(World& w, int note, float how) override { if (note < 0 || note > 127) return; b.he.key(w, note, how); if (!w.silent) { done(w); horn.begin(w, b.he); } }
    void step(World& w) override {
        const int asked = std::clamp(int(w.dial(D::PARTS) + 0.5f), 0, 3);
        if (asked != b.dial) { b.dial = asked; b.off = 0; b.sore = 0; }
        parts = std::max(asked, b.off);
        horn.breath = w.dial(D::BREATH) * 0.01f;
        horn.op.snap = w.dial(D::GROWL);
        const bool other = b.he.step(w, w.chosen == w.self, horn.breath);
        fingers(w); water(w); done(w);
        if (!w.silent) horn.step(w, b.he, other);
        horn.bore.tune(deeds, 138.59 * s88m::exp2(double(b.out) / 12), 1, double(deeds.keep), 1100, Blown::GIVES);
        shell.tuned(0, 1); shell.step();
    }
    // a dent, and at last a joint: the brace of the bell, then the neck's cork
    void fails(World&, const Blow&, int level) override {
        b.off = NO_BELL;
        b.dent[0] = level == CRUSHED ? 80.f : 45.f;
        b.where[0] = .72f;
    }
    void harm(const Blow& q, Vec p) {
        const float hard = q.joules() * (q.with == FELT ? 0.1f : q.with == RUBBER ? 0.4f : 1);
        if (hard < 1 || p.z < 30) return;
        const float at = p.x > 6 ? std::clamp((BELL + (p.z - 42)) / LONG, 0.8f, 0.98f) : p.z < 42 ? 0.72f : p.z > 90 ? 0.18f : (BODY + 92 - p.z) / LONG;
        const int k = b.dent[0] <= 0 || std::fabs(b.where[0] - at) < 0.05f ? 0 : 1;
        b.where[k] = at; b.dent[k] = std::min(80.f, std::max(6.f, b.dent[k]) + 5 * hard);
        b.sore += hard;
        if (b.sore > 24) { b.off = std::max(b.off, p.z > 88 ? int(NECK) : int(NO_BELL)); b.sore = 0; }
    }
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) hit(w, 120, 30 + 370 * how * how, 1 - at, 0.10f, 0); }
    void transmitted(World&, const Blow& q, float dv) override { horn.bore.jar(q,dv); }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec p = w.me().local(q.met.at);
        harm(q, p); hit(w, q.grams, q.speed, std::clamp(p.z / 100, 0.f, 1.f), Rung::softOf(q.with), q.when);
        return true;
    }
    void knocked(World& w, float how) override { hit(w, 30, 160 * how, 0, 0.7f, 0); }
    void wetted(World&, float grams) override { b.rain = std::min(30.f, b.rain + grams / 45); } // (the bell looks up)

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), hears = w.dial(D::HEARS) * 0.01f;
        std::array<float, STEP> air {};
        if (hears > 0) air = w.heard(w.me().place(MOUTH), Blown::GIVES * gain);
        if (fresh) { fresh = false; heard = b.bubbles; }
        if (heard != b.bubbles) { heard = b.bubbles; if (!w.silent) fizz.pop(b.bubble, horn.sr); }
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            const float knock = shell.tick(at), sung = 0.5f * (in.l[0][i] + in.r[0][i]);
            shake[at] = 0.6f * shell.jolt; clock = at;
            const float tube = horn.answers(b.he, at, 0.5f * (in.l[1][i] + in.r[1][i]) + hears * air[size_t(i)], sung, b.full), y = horn.tick(sung * 2);
            tone += (std::fabs(y) - tone) * 0.0008f;
            const float z = 0.75f * y + tube + 0.5f * knock + fizz.tick();
            loud = std::max(loud * 0.9997f, std::fabs(z));
            out.l[0][i] = out.r[0][i] = Blown::top(z * gain);
        }
        if (w.ends(n)) { shell.settle(); horn.bore.settle(); }
        open = horn.st() ? kind::reedOf(horn.st()) : 1;
        if (!horn.on() && loud < 1e-6f) loud = tone = 0;
    }
    bool quiet() const override { return !horn.on() && horn.bore.quiet() && shell.quiet() && fizz.quiet(); }
    int tell(float* to) const override {
        uint32_t down = 0; for (int i = 0; i < DOES; ++i) down |= uint32_t(b.finger[i] > 0.5f) << i;
        to[0] = float(down); to[1] = std::clamp(open, 0.f, 2.f); to[2] = b.he.held ? std::min(1.f, 1.2f * b.he.air) : 0; to[3] = b.level; to[4] = b.in;
        to[5] = b.vent; to[6] = std::clamp(shell.jolt * 2, -3.f, 3.f); to[7] = float(b.bubbles % 1000); to[8] = std::min(1.f, tone * 2); to[9] = b.out; to[10] = float(b.off);
        const int k = b.dent[1] > b.dent[0];
        to[11] = float(int(b.dent[k] + 0.5f)) + 0.99f * b.where[k];
        return 12;
    }
};

} // namespace tabletop
} // namespace s88
