// The clarinet (ui/table/things/clarinet). In C++ and not in SPL because it is the engine's own reed and pipe (Reed.cpp), given what has been
// done to it as lengths and openings (Deeds.h), and the water that stands in its holes is solved with it.
//
//   the player  is Blown.h's: tongue, breath and fingers
//   the fingers do what a player's do: GRIP below has the fingering of each note, for a clarinet of 17 keys and six rings, with the register key
//               for all over the break, and Alternate those that a player takes instead, by the note he comes from. What is seen (look.js) is read
//               from it, and where the air gets out (opening) from the fingers as they stand
//   a note      sounds as long as the pipe is down to its first open hole, wherever that hole is on a real one: HOLE
//   the water   in the jar stands as high outside as in, and comes in at every open hole. While the first of them is in the air the water does
//               nothing to the note. On a rest the fingers come up, and it stands inside as high as outside. When the open hole is under, the pipe ends in water there; whoever blows hard enough pushes it down to the hole and
//               out, in bubbles. No breath pushes nothing
#pragma once
#include "Blown.h"
#include "Rung.h"

namespace s88 {
namespace tabletop {

class Clarinet : public Thing {
    using D = dials::clarinet;
    enum Takes { HOLE_, MARBLE, RAG };
    enum Parts { WHOLE, NO_BELL, UPPER, MOUTHPIECE };
    static constexpr Rung::Shape SHAPE[8] = { { 310, 0.14f, 1, 1 }, { 610, 0.11f, 0.8f, 2 }, { 1180, 0.08f, 0.7f, 3 }, { 1730, 0.07f, 0.6f, 4 }, { 2460, 0.05f, 0.5f, 5 },
        { 3300, 0.04f, 0.4f, 6 }, { 4350, 0.03f, 0.3f, 7 }, { 5900, 0.02f, 0.2f, 8 } };
public:
    static constexpr float LONG = 66; // cm from the tip of the reed to the end of the bell. look.js has the same, and the same holes
    // what a finger does, a bit each. The first seven stand over a hole
    enum Does : uint32_t { TH = 1, L1 = 2, L2 = 4, L3 = 8, R1 = 16, R2 = 32, R3 = 64, REG = 128, A = 256, GIS = 512, SIDE = 1024, CIS = 2048, E = 4096, F = 8192, FIS = 16384, DIS = 32768,
        SLIVER = 1 << 16, FORK = 1 << 17, SIDE2 = 1 << 18, SIDE3 = 1 << 19, SIDE4 = 1 << 20 };
    static constexpr int DOES = 21;
    static constexpr uint32_t LEFT = TH | L1 | L2 | L3, ALL = LEFT | R1 | R2 | R3;
    // the chalumeau, a semitone at a time from its lowest note (written E, and D is heard) to the throat
    static constexpr uint32_t GRIP[19] = { ALL | E, ALL | F, ALL | FIS, ALL, ALL | DIS, LEFT | R1 | R2, LEFT | R1, LEFT | R2, LEFT, LEFT | CIS, TH | L1 | L2, TH | L1 | L2 | SIDE,
        TH | L1, TH, L1, 0, GIS, A, A | REG };
    // over the clarinet: the fifth partial, and the first finger up lets it speak
    static constexpr uint32_t HIGH[7] = { TH | L2 | L3 | R1 | R2, TH | L2 | L3 | R1 | DIS, TH | L2 | L3 | R2 | DIS, TH | L2 | L3 | DIS, TH | L2 | L3 | CIS | DIS, TH | L2 | DIS, TH | L2 | R1 | DIS };
    // how high over the end of the bell the first open hole is: the bell itself, the three pads of the little fingers, ... the throat. Worked out
    // from the notes (a quarter of a wave, less what the end of a row of open holes adds), and within a centimetre of where a maker drills them
    static constexpr float HOLE[19] = { 0, 12.4f, 15.4f, 18.6f, 21.2f, 23.6f, 26.2f, 28.5f, 29.9f, 32.7f, 35, 36.6f, 37.8f, 40.6f, 42.2f, 43, 44.6f, 45.8f, 50.6f };

    // where it is on the instrument, in semitones over its lowest note
    static int degree(int note) {
        int d = note - 50;
        while (d < 0) d += 12;          // (a larger one of the family, at the same place)
        while (d > 39) d -= 12;
        return d;
    }
    // what is pressed for it. from: the note he comes from, and before: the one before that (-1 none), when they were just now
    static uint32_t fingering(int note, int from = -1, int before = -1) {
        const int d = degree(note);
        if (d >= 33) return HIGH[d - 33] | REG;
        const int up = d < 19 ? 0 : 19, g = d - up, was = from < 0 ? -99 : degree(from) - up;
        const uint32_t more = up ? TH | REG : 0;
        // the same note with other keys, where the usual ones would have to change places: a half tone up with one finger more, and shakes
        if (g == 7 && was == 6) return LEFT | R1 | FORK | more;             // B natural from B flat: the forefinger stays
        if (g == 11 && (was == 8 || was == 7)) return TH | L1 | L2 | SLIVER | more; // E flat from C or B: the left hand alone
        if (g == 14 && was == 13) return TH | SIDE | SIDE2;                 // F sharp from F: the thumb stays
        if (g == 17 && was == 15 && before == note) return SIDE3 | SIDE4;   // a shake from G to A
        if (g == 18 && was == 17) return A | SIDE3;                         // B flat from A
        return GRIP[g] | more;
    }
    // where the air gets out: the highest hole that nothing lies on. Each stands open until one of `shuts` is down, or is shut until `opens` is
    struct Opening { float at; uint32_t shuts, opens; };
    static constexpr Opening OPENING[] = { { HOLE[1], E, 0 }, { HOLE[2], E | F, 0 }, { HOLE[3], E | F | FIS, 0 }, { HOLE[4], 0, DIS }, { HOLE[5], R3, 0 }, { HOLE[6], R2, 0 },
        { HOLE[7], R1, 0 }, { HOLE[7], 0, FORK }, { HOLE[8], R1 | R2, 0 }, { HOLE[9], 0, CIS }, { HOLE[10], L3, 0 }, { HOLE[11], 0, SLIVER }, { HOLE[11], 0, SIDE }, { HOLE[12], L2, 0 },
        { HOLE[13], L1, 0 }, { HOLE[14], TH, 0 }, { HOLE[14], 0, SIDE2 }, { HOLE[15], TH | L1, 0 }, { HOLE[16], 0, GIS }, { HOLE[17], 0, A }, { HOLE[17], 0, SIDE4 }, { 47.4f, 0, SIDE3 } };
    static float opening(uint32_t down) {
        if ((down & (A | TH)) == A && (down & REG)) return HOLE[18];        // (the throat's B flat comes out of the register key's own hole)
        const bool vent = (down & (REG | L1 | L2)) == (REG | L2);           // (over the clarinet the first finger's hole only lets the high note speak)
        float top = 0;
        for (const Opening& o : OPENING) if ((o.opens ? (down & o.opens) != 0 : !(down & o.shuts)) && !(vent && o.shuts == L1)) top = std::max(top, o.at);
        return (down & SIDE4) ? HOLE[17] : top;
    }

    // the lowest note that the pipe has when the air gets out so high over the bell, Hz: between the holes, as between the notes
    static float sounds(float at) {
        int i = 0; while (i < 17 && HOLE[i + 1] < at) ++i;
        return 440 * s88m::exp2((float(50 + i - 69) + std::clamp((at - HOLE[i]) / (HOLE[i + 1] - HOLE[i]), 0.f, 1.f)) / 12);
    }

private:
    struct Body {
        float level = -6;                 // the water, cm over the bell's end
        float stands = 0;                 // and inside
        float in = 0;                     // of that, over the open hole
        float vent = 0, air = 0;
        float out = 0;                    // where that hole is, and what is pressed
        uint32_t does = 0;
        int plays = -1, from = -1;        // the note those are for, and the one before it
        uint32_t nth = 0;
        float finger[DOES] = {};          // each on its way down or up: 1 it lies on its hole or key
        uint32_t bubbles = 0, blows = 0;
        float bubble = 1;
        // what blows have done to it in this round (Trombone.h has the same)
        int dial = 0, off = 0;
        float crack[2] = {}, where[2] = {}, sore = 0; // mm wide, and how far down the pipe
        float leak = 0;                   // how high the jar has a hole, cm
        Mouth he;
    } b;
    Blown horn;
    Deeds deeds;
    Rung wood;
    Fizz fizz;
    float shake[STEP] = {}, tone = 0, loud = 0, open = 0;
    int clock = 0, parts = 0;
    uint32_t heard = 0;
    bool fresh = true;

    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) wood.hit(Rung::force(grams, speed, 300), place, soft, when, b.blows * 7919u + w.seed);
    }
    // cm of water that he can push down: a reed takes more breath than a horn
    float push() const { return 84 * b.he.air; }
    void water(World& w) {
        b.level += std::clamp(std::min(w.dial(D::WATER), b.leak > 0 ? b.leak - 4 : 99.f) - b.level, -30 * w.dt, 30 * w.dt);
        const float down = parts == NO_BELL ? 10.4f : parts == UPPER ? 30.9f : parts == MOUTHPIECE ? 58.7f : 0; // (what is left is held where it was)
        const bool blows = b.he.held && b.he.air > 0.02f;
        const float over = b.level - std::max(down, b.out), can = push();
        // (it comes in at every open hole, and if they are all shut at the bell: so it is as high in there as outside but for what he pushes down)
        const float want = over > 0 && blows ? std::max(b.level - over, b.level - can) : b.level;
        b.stands += (std::max(0.f, want) - b.stands) * std::min(1.f, 9 * w.dt);
        b.in = over > 0 ? std::max(0.f, b.stands - (b.level - over)) : 0;
        b.vent *= 1 - std::min(1.f, 15 * w.dt);
        World::settle(b.vent); World::settle(b.stands);
        deeds.stuck = over > 0 && over >= can;
        if (over > 0 && blows && over < can) {
            b.air += 0.4f * b.he.air * (1 - over / can) * w.dt;
            if (b.air > 0.012f + 0.02f * w.dice(b.bubbles * 3u + 1u)) { b.air = 0; ++b.bubbles; b.vent = 1; b.bubble = 0.4f + 1.1f * w.dice(b.bubbles * 5u + 2u); }
        } else b.air = 0;
        // (the model has holes of its own, a little elsewhere: it is told whether this one is under, and not how deep)
        deeds.deep = over > 0 ? 1000.f : 0.f; deeds.shorter = b.in;
        // (pushed down to the hole, the water is no wall any more: air goes out, and at each bubble it slaps back)
        const float rest = 0.02f + 0.10f * std::clamp(over / std::max(1.f, can), 0.f, 1.f), wall = blows && !deeds.stuck ? rest + (1 - rest) * std::clamp(b.in / 2, 0.f, 1.f) : 1;
        deeds.shut = std::clamp(over / 0.8f, 0.f, 1.f) * std::min(1.f, wall + 0.28f * b.vent);
    }
    void fingers(World& w) {
        const bool anew = b.he.held && b.he.how == Mouth::FRESH && b.he.since >= 0.35f && b.nth != b.he.count;
        if (anew || (b.he.held && b.he.note != b.plays)) { // (a note that is tongued again keeps its fingers)
            b.does = fingering(b.he.note, anew ? -1 : b.plays, anew ? -1 : b.from);
            b.from = anew ? -1 : b.plays; b.plays = b.he.note;
        }
        b.nth = b.he.count;
        // (a rest leaves them where they are, a moment, and then they come up)
        const uint32_t down = b.he.held || b.he.since < 0.35f ? b.does : 0;
        uint32_t lies = 0;
        for (int i = 0; i < DOES; ++i) {
            const float to = down >> i & 1 ? 1.f : 0.f, was = b.finger[i];
            // no two of them come down together, nor as fast
            const float quick = 34 + 26 * World::some(b.he.who * 31u + uint32_t(i) * 911u);
            b.finger[i] = to > 0 ? std::min(1.f, was + quick * w.dt) : std::max(0.f, was - 26 * w.dt);
            // a pad on its hole, or a finger on the wood: a small thump under the note, and none is as loud as the last
            if (was < 1 && b.finger[i] >= 1 && !w.silent) wood.hit((i < 7 ? 0.012f : 0.03f) * (0.5f + World::some(b.he.who * 17u + uint32_t(i))), 0.2f + 0.04f * float(i), 0.75f, 0, b.he.who + uint32_t(i));
            lies |= uint32_t(b.finger[i] > 0.5f) << i;
        }
        b.out += (opening(lies) - b.out) * std::min(1.f, 60 * w.dt); // (a hole half open lets half out)
    }
    void done(World& w) {
        const Put& p = w.me();
        // the quarter wave that is left. A bell does little for any note but the lowest: without one that is half a tone higher
        deeds.keep = parts == NO_BELL ? 0.955f : parts == UPPER ? 0.62f : parts == MOUTHPIECE ? 0.14f : 1;
        deeds.cane = w.dial(D::REED) * 0.01f;
        deeds.spots = 0;
        for (int i = 0; i < p.laid; ++i) {
            const auto& q = p.lies[i];
            Deeds::Spot& s = deeds.spot[deeds.spots++];
            if (q.what == HOLE_) s = Deeds::hole(q.at, q.key * 0.5f, 7.3f, 6);
            else if (q.what == RAG) s = Deeds::squeeze(q.at, q.key, 0.4f, std::min(0.45f, 0.06f + 0.03f * q.key));
            else s = Deeds::squeeze(q.at, q.key * 1.2f, 0.5f, std::min(0.4f, 0.02f * q.key)); // (marbles: the air goes round each)
        }
        for (int i = 0; i < 2; ++i) if (b.crack[i] > 0 && deeds.spots < Deeds::MOST) deeds.spot[deeds.spots++] = Deeds::hole(b.where[i], b.crack[i] * 0.05f, 7.3f, 6);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        horn.model = &kind::CLARINET;
        horn.op.type = OP_WIND; horn.op.wave = 8;
        horn.op.env = Env(24, 300, 100, 60);
        horn.op.cons = 55; horn.op.breath = 0; horn.z = 36 / 127.f;
        horn.tongue = 0.62f; horn.wander = 3.5f;
        horn.bore.provision(sr, 100); horn.takes = 2;
        horn.deeds = &deeds; horn.provision(sr);
        deeds.far = horn.far; deeds.shake = shake; deeds.clock = &clock;
        wood.provision(sr, SHAPE, 8);
    }
    void reset() override { horn.rest(); wood.rest(); fizz.rest(); std::fill_n(shake, STEP, 0.f); tone = loud = open = 0; fresh = true; }
    void begin(World& w) override { b = {}; b.level = w.dial(D::WATER); b.stands = std::max(0.f, b.level); b.out = HOLE[15]; heard = 0; }
    // the next round begins with it whole, as after a jump to it. The breath, the fingers and the water go on
    void seam(World&) override {
        b.off = 0; b.sore = b.leak = 0; b.bubbles = b.blows = 0; b.he.count = b.nth = 0; heard = 0;
        for (float& x : b.crack) x = 0;
    }
    void key(World& w, int note, float how) override { if (note < 0 || note > 127) return; b.he.key(w, note, how); if (!w.silent) horn.begin(w, b.he); }
    void step(World& w) override {
        const int asked = std::clamp(int(w.dial(D::PARTS) + 0.5f), 0, 3);
        if (asked != b.dial) { b.dial = asked; b.off = 0; b.sore = 0; }
        parts = std::max(asked, b.off);
        horn.breath = w.dial(D::BREATH) * 0.01f; horn.lip = w.dial(D::LIPS) * 0.01f;
        horn.op.snap = w.dial(D::HUM);
        const bool other = b.he.step(w, w.chosen == w.self, horn.breath);
        fingers(w); water(w); done(w);
        if (!w.silent) horn.step(w, b.he, other);
        horn.bore.tune(deeds, 2 * double(sounds(b.out)), -1, double(deeds.keep), 1500, Blown::GIVES);
        wood.tuned(std::clamp(b.level / 20, 0.f, 2.f), 1 - 0.25f * std::clamp(b.level / 50, 0.f, 1.f));
        wood.step();
    }
    // ---- struck
    // what a hard blow leaves: a jar without its side, a crack in the wood that leaks, and at last a joint that breaks
    void harm(const Blow& q, float z) {
        float hard = q.joules() * (q.with == FELT ? 0.1f : q.with == RUBBER ? 0.4f : 1);
        if (hard < 1) return;
        if (q.met.solid >= 1 && q.met.solid <= 20) { // (thing.spl's jar)
            const float to = std::clamp(z - 5 - 4 * hard, 5.f, 58.f);
            b.leak = b.leak > 0 ? std::min(b.leak, to) : to;
            if (hard < 8) return;
            hard *= 0.6f; // (through the glass, and on to the pipe in it)
        }
        b.sore += hard;
        if (z < 63) {
            const float at = std::clamp(1 - (z - 4) / 66, 0.12f, 0.98f);
            const int k = b.crack[0] <= 0 || std::fabs(b.where[0] - at) < 0.05f ? 0 : 1;
            b.where[k] = at; b.crack[k] = std::min(8.f, std::max(1.f, b.crack[k]) + 0.35f * hard);
        }
        // (from above it goes at the joint in the middle, where the wood is thinnest)
        if (b.sore > 18) { b.off = std::max(b.off, z < 16 ? int(NO_BELL) : z < 40 || z > 63 ? int(UPPER) : int(MOUTHPIECE)); b.sore = 0; }
    }
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) hit(w, 120, 30 + 370 * how * how, 1 - at, 0.16f, 0); }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const float z = w.me().local(q.met.at).z;
        harm(q, z); hit(w, q.grams, q.speed, z / 90, Rung::softOf(q.with), q.when);
        return true;
    }
    bool grip(const World& w, int me, Limb part, int note, Vec& at, float& to) const override {
        if (part == MOUTH) at = w.put[me].place({ 0, 0, 84 });
        else if (part == STOPS) { to = 0; at = w.put[me].place({ 0, 3, note < 0 ? 40.f : 4 + opening(fingering(note)) }); }
        else return false;
        return true;
    }
    void knocked(World& w, float how) override { hit(w, 30, 160 * how, 0, 0.7f, 0); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), hears = w.dial(D::HEARS) * 0.01f;
        std::array<float, STEP> air {};
        if (hears > 0) air = w.heard(w.me().place({ 0, 0, 4 + b.out }), Blown::GIVES * gain);
        if (fresh) { fresh = false; heard = b.bubbles; }
        if (heard != b.bubbles) { heard = b.bubbles; if (!w.silent) fizz.pop(b.bubble, horn.sr); }
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            const float knock = wood.tick(at);
            shake[at] = 0.9f * wood.jolt; clock = at;
            const float sung = 0.5f * (in.l[0][i] + in.r[0][i]), into = 0.5f * (in.l[1][i] + in.r[1][i]) + hears * air[size_t(i)];
            const float tube = horn.answers(b.he, at, into, sung, deeds.shut), y = horn.tick(sung * 2);
            tone += (std::fabs(y) - tone) * 0.0008f;
            const float z = 0.75f * y + tube + 0.5f * knock + fizz.tick();
            loud = std::max(loud * 0.9997f, std::fabs(z));
            out.l[0][i] = out.r[0][i] = Blown::top(z * gain);
        }
        if (w.ends(n)) wood.settle();
        open = horn.st() ? kind::reedOf(horn.st()) : 1;
        if (!horn.on() && loud < 1e-6f) loud = tone = 0;
    }
    bool quiet() const override { return !horn.on() && horn.bore.quiet() && wood.quiet() && fizz.quiet(); }
    int tell(float* to) const override {
        uint32_t down = 0; for (int i = 0; i < DOES; ++i) down |= uint32_t(b.finger[i] > 0.5f) << i; // (what is pressed: Does)
        to[0] = float(down); to[1] = std::clamp(open, 0.f, 2.f); to[2] = b.he.held ? std::min(1.f, 1.2f * b.he.air) : 0; to[3] = b.level; to[4] = b.in;
        to[5] = b.vent; to[6] = std::clamp(wood.jolt * 2, -3.f, 3.f); to[7] = float(b.bubbles % 1000); to[8] = std::min(1.f, tone * 2); to[9] = b.out;
        // what is knocked off, 0..3, and 4 for every eight cm of the hole in the jar; the worst crack: mm, and after the point how far down
        const int k = b.crack[1] > b.crack[0];
        to[10] = float(b.off + 4 * (b.leak > 0 ? 1 + int(b.leak / 8) : 0)); to[11] = float(int(b.crack[k] + 0.5f)) + 0.99f * b.where[k];
        return 12;
    }
};

} // namespace tabletop
} // namespace s88
