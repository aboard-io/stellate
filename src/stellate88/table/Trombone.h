// The trombone (ui/table/things/trombone). In C++ and not in SPL because the horn, the bell's own metal, the lips and the water are one
// thing, solved in the same sample. The horn is the engine's (Brass.cpp) and is given what has been done to it as lengths and
// openings (Deeds.h). Here is the rest.
//
//   the player  is Blown.h's: what he blows is movement, and the water goes by that. BREATH at nothing pushes nothing
//   the water   stands in a tank under the bell. A bell that points down keeps its air, so the water only shuts it: the horn's end
//               is then a wall, and half its notes are elsewhere. While nobody blows, the air goes out at the mouth and the water
//               comes up inside. Whoever blows has to push it out again, and that takes him as long as it takes to fill a bell with
//               breath; until then the horn is shorter and the note is sharp. When it is out, the air goes round the rim in bubbles,
//               large and small ones as they come: a dozen even ones a second were a motorboat
//               A bell that is not there is not shut: the horn ends in the open
//   the bell    is brass half a millimetre thick, and has a dozen shapes to ring in. The water at its rim goes with it, so
//               it sounds lower the deeper it hangs. It is the same bell at whose other end the lips are, and they feel it
//   the hammer  hangs over the tank's edge. It is a carpenter's, and no blow of his is like the last: a little late, a little harder, and
//               it bounces. The brass remembers each, up to a point. Without a bell, or with the song stopped, it hangs still
//   the slide   goes where the player wants it, or where a hand holds it
//   the wheel   is eccentric, and has a rod on either side: one lifts the water as the other draws the slide in. Under water the breath
//               gathers behind the wall, and when it bursts out it kicks the valve open, and the tank falls until the rod has it again
#pragma once
#include "Blown.h"
#include "Rung.h"
#include <algorithm>

namespace s88 {
namespace tabletop {

class Trombone : public Thing {
    using D = dials::trombone;
    enum Takes { HOLE, DENT, MARBLE, RAG };
    enum Parts { WHOLE, NO_BELL, NO_SLIDE, MOUTHPIECE };
    static constexpr int MODES = 24, BUBBLES = 6;
    // what else a hammer sets off, and none of it a note: its own haft, the stand, the braces and the lock. The body of a blow
    static constexpr Rung::Shape CLACK[8] = { { 171, 0.075f, 1, 1 }, { 263, 0.06f, 1, 2 }, { 418, 0.05f, 0.8f, 1 }, { 655, 0.035f, 0.7f, 3 }, { 1040, 0.022f, 0.55f, 2 },
        { 1730, 0.014f, 0.45f, 4 }, { 2870, 0.009f, 0.4f, 3 }, { 4600, 0.006f, 0.3f, 5 } };
public:
    // cm, look.js has the same: how high its rim hangs, the bow of the slide when it is in, and how far the slide goes for so many semitones
    static constexpr float RIM = 115, BOW = 66, BORE = 274;
    static float out(float semis) { return BORE * 0.5f * (s88m::exp2(semis / 12) - 1); }
    // the bell's radius, so far up from its rim
    static float wide(float x) { return 10.8f * s88m::pow(1 + std::max(0.f, x) / 2.2f, -0.7f); }

private:
    struct Body {
        float level = -10;      // the water in the tank, cm over the rim
        float in = 0;           // and inside the bell
        float surge = 0, surgeV = 0; // which comes up behind each bubble
        float vent = 0, air = 0; // how far the rim is open now, and what has gathered there for the next bubble (litres)
        float blown = 0;        // s since the last breath
        float behind = 0;       // what has gathered behind the water, 0..1: at 1 it bursts out
        float kick = 0;         // the valve, kicked open: 1, and less and less
        float wheel = 0;        // how far the eccentric has turned, 0..1
        Mouth he;
        float jolt = 0, joltV = 0; // the whole horn, thrown against the lips, mm
        float arm = 1;          // the hammer: 1 drawn back, 0 on the bell
        float left = -1, whole = 0; // s until it lands, and from one blow to the next
        float again[2] = { -1, -1 }, last = 0; // it bounces: s until it touches again, twice, and how hard the blow was
        float slide = 0;        // semitones
        uint32_t bubbles = 0, blows = 0;
        float bubble = 1;       // how large the last one was, cm
        // what blows have done to it in this round. The next one begins with it whole, and so does the hand that puts it together (PARTS)
        int dial = 0, off = 0;  // what the song says is off (Parts), and what has been knocked off
        float dent[3] = {}, where[3] = {}, sore[2] = {}; // how deep in per cent and how far along the tube; what the joints of bell and slide have borne, joules
        float leak = 0;         // how high the tank has a hole, cm: it holds no more
    } b;
    Blown horn;
    Deeds deeds;
    unit::ModeBank brass;
    Rung clack;
    Press<MODES> press;
    struct Due { int at = -1; float force = 0, place = 0, soft = 0, secs = 0.0005f; uint32_t n = 0; } due[4];
    struct Bubble { float a = 0, c = 1, s = 0, dc = 1, ds = 0, up = 0, dies = 1; } bubble[BUBBLES];
    float shake[STEP] = {}, rattle = 0, tin[4] = {}, tone = 0, loud = 0, flowEnv = 0;
    float under = -1, lips = 0;
    int clock = 0, parts = -1, was = -1;
    uint32_t heard = 0, grain = 1;
    bool rings = false, fresh = true; // (fresh: what bubbled before a jump is not heard after it)

    // the bell's shapes: how many waves go round its rim, and how high it then sounds. A plate that is rolled into a horn goes up nearly
    // with their square. Not measured on one; set where a bell of this size is heard to ring
    struct Shape { int waves; float hz, secs; };
    static constexpr Shape SHAPE[MODES / 2] = { { 2, 214, 1.7f }, { 3, 463, 1.5f }, { 4, 748, 1.2f }, { 5, 1092, 0.85f }, { 1, 1310, 0.5f }, { 6, 1507, 0.65f },
        { 7, 1985, 0.5f }, { 2, 2270, 0.4f }, { 8, 2530, 0.4f }, { 3, 2905, 0.32f }, { 9, 3140, 0.3f }, { 10, 3820, 0.24f } }; // (what is high goes first, or it hangs over nothing)

    enum Made { BELL_ };
    int bellOf = stuff::NONE;
    float bellWeighs = 1; // (against the brass one)
    void metal(float deep, int of = stuff::NONE) {
        if (std::fabs(deep - under) < 0.02f && parts == was && of == bellOf) return;
        under = deep; was = parts; bellOf = of; bellWeighs = 1;
        // (another metal is drawn as thin, half a millimetre. Wood is turned, 4 mm thick, and bends along its grain and across it. How high a wall rings goes as its thickness
        // and the speed of sound in it. The note that is blown hardly knows: that is the air's, and the wall moves it by less than is heard)
        Deeds::Other other;
        if (of >= 0) {
            using namespace stuff;
            const Material &a = OF[BRASS], &o = OF[of];
            const float thick = o.across < 0.9f * o.along ? 8.f : 1.f;
            other = { thick * std::sqrt(std::sqrt(o.along * o.across) / o.density * a.density / a.along), 1, a.loss, a.slope, o.loss, o.slope, 1, true };
            bellWeighs = other.weighs = thick * o.density / a.density;
        }
        // the water within a wave's length of the rim goes with it. By the rim's own weight that is far more than the brass
        for (int i = 0; i < MODES; ++i) {
            const Shape& s = SHAPE[i / 2];
            const float cover = std::clamp((parts == NO_BELL || parts == MOUTHPIECE ? 30.f : deep) / (3 + 24.f / float(s.waves + 1)), 0.f, 1.f), more = 7.5f * cover / float(s.waves);
            const bool free = parts == NO_BELL || parts == MOUTHPIECE; // (it lies on the floor, and nobody holds it)
            const double hz = double(s.hz) * (i & 1 ? 1.0045 : 1) / std::sqrt(1 + double(more)), secs = double(s.secs) * (free ? 0.35 : 1) / (1 + 5 * double(cover));
            if (other.is) { const double high = hz * double(other.pitch); if (high < 0.42 * horn.sr) brass.mode(i, high, 6.9 / other.rings(secs, hz)); else brass.mode(i, 0.42 * horn.sr, 1e4); }
            else brass.mode(i, hz, 6.9 / secs);
        }
    }
    // what a blow gives to each shape, and to the horn as a whole
    void blow(float force, float place, float soft, float secs, uint32_t n) {
        float* kick = press.start(brass, 0, MODES, double(secs > 0 ? secs : 0.00018f + 0.0045f * soft), horn.sr);
        for (int i = 0; i < MODES; ++i) {
            const Shape& s = SHAPE[i / 2];
            const float round = 6.2831853f * World::some(n * 13u + 5u) * float(s.waves), side = i & 1 ? s88m::sin(round) : s88m::cos(round);
            const float high = s88m::exp(-place * float(s.waves) * 1.1f); // (a wave with many turns is only at the rim)
            kick[i] = 2.2f * force * side * high * (0.75f + 0.5f * World::some(n * 31u + uint32_t(i))) / (1 + 0.10f * float(i / 2));
        }
        if (bellWeighs != 1) for (int i = 0; i < MODES; ++i) kick[i] /= bellWeighs;
        rings = true;
    }
    static bool bell(int p) { return p == WHOLE || p == NO_SLIDE; }
    // dead: it met something other than the bell
    void hit(World& w, float grams, float speed, float place, float soft, float when, const Blow* contact = nullptr) {
        const float force = contact ? Rung::bending(*contact, 150) : Rung::force(grams, speed, 150);
        const float secs = contact ? contact->secs : -1.f;
        const float dur = secs > 0 ? std::clamp(secs, 0.00012f, 0.025f) : Rung::contactSecs(grams, speed, 150, soft);
        ++b.blows;
        b.joltV -= 26 * std::min(force, 4.f);
        if (w.unheard(int(when))) return;
        const uint32_t n = b.blows * 7919u + w.seed;
        clack.hit(0.8f * force, 0.2f + 0.6f * World::some(n * 3u), soft, when, n, dur);
        for (Due& d : due) if (d.at < 0) { d = { std::clamp(int(when), 0, STEP - 1), force, place, soft, dur, n }; return; }
    }
    static float softOf(int with) { return with == FELT ? 1.f : with == RUBBER ? 0.55f : with == WOOD ? 0.14f : with == BRASS ? 0.03f : 0.f; }

    // cm of water that he can push down: a strong breath is worth half a metre and more, and no breath nothing
    float push() const { return 80 * b.he.air * std::sqrt(b.he.air); }

    // the eccentric: it goes round once in so many bars. How far a rod is drawn, 0..1; the other one's is what is left
    float drawn() const { return 0.5f - 0.5f * s88m::cos(6.2831853f * b.wheel); }
    bool turning = false;
    void eccentric(World& w) {
        static constexpr float BARS[] = { 0, 4, 2, 1 };
        const float bars = BARS[std::clamp(int(w.dial(D::WHEEL) + 0.5f), 0, 3)];
        turning = bars > 0;
        if (turning) { const double at = w.pos16 / (16 * double(bars)); b.wheel = float(at - std::floor(at)); }
        else if (b.wheel > 0) { b.wheel += 0.5f * w.dt; if (b.wheel >= 1) b.wheel = 0; } // (let go, it runs on to where it began)
    }
    void water(World& w) {
        const bool deep = bell(parts), blows = b.he.held && b.he.air > 0.02f;
        const float want = std::min(b.leak > 0 ? b.leak - RIM : 26.f, w.dial(D::WATER) + LIFT * drawn()) - 15 * b.kick, // (the tank is no higher)
             fast = (b.kick > 0 ? 70 : 40) * w.dt;
        b.level += std::clamp(want - b.level, -fast, fast);
        b.kick = std::max(0.f, b.kick - w.dt / 1.1f);
        b.blown = blows ? 0 : std::min(9.f, b.blown + w.dt);
        const float head = b.level - b.in;                      // cm of water that push up
        if (!deep || b.level <= 0) { // (it runs out of what is not in it, and that is all)
            b.in = std::max(0.f, b.in - 60 * w.dt); b.vent = b.air = b.behind = 0; b.surge *= 1 - 8 * w.dt; b.surgeV = 0;
            World::settle(b.surge); return;
        }
        const float can = push(), r = wide(b.in), area = 3.1416f * r * r * 0.001f; // litres to a cm
        if (blows) {
            const float litres = 0.72f * b.he.air * std::max(0.f, 1 - head / std::max(1.f, can));
            if (b.in > 0) b.in = std::max(0.f, b.in - litres / area * w.dt);
            else {
                b.air += litres * w.dt;
                const float x = w.dice(b.bubbles * 3u + 1u), large = x * x * x; // (many small ones and a few that glug)
                if (b.air > 0.030f + 0.22f * large) {
                    b.air = 0; ++b.bubbles;
                    b.bubble = 0.7f + 2.3f * std::sqrt(large);
                    b.vent = 0.35f + 0.65f * large; b.surgeV = 6 + 50 * large;
                }
            }
            if (head >= can) b.in += std::min(1.f, head - can) * 6 * w.dt;
            // where the water stands nearly as deep as he can push, more goes in than can get out. Where it does not, the air goes round the rim and nothing gathers
            const float held = std::clamp(6 * head / std::max(1.f, can) - 0.6f, 0.f, 1.f);
            b.behind = std::max(0.f, b.behind + (b.he.air * (0.7f + 0.9f * w.dice(b.bubbles * 13u)) * held - 0.2f * (1 - held)) * w.dt);
            if (b.behind >= 1) {
                b.behind = 0; ++b.bubbles; b.bubble = 3.4f; b.vent = 1; b.surgeV = 95; b.in = 0;
                b.joltV -= 7;
                if (turning) b.kick = 1;
            }
        } else {
            b.behind = std::max(0.f, b.behind - 0.7f * w.dt);
            if (b.blown > 0.12f && head > 0) b.in += 0.30f * std::sqrt(head) / area * w.dt; // (out through the mouthpiece, which is narrow)
        }
        b.in = std::clamp(b.in, 0.f, std::max(0.f, b.level));
        // the water that comes back where the bubble was
        b.surgeV += (-b.surge * 900 - b.surgeV * 16) * w.dt;
        b.surge += b.surgeV * w.dt;
        b.vent *= 1 - std::min(1.f, 26 * w.dt);
        World::settle(b.surge); World::settle(b.surgeV); World::settle(b.vent);
    }
    void hammer(World& w) {
        static constexpr float EVERY[] = { 0, 16, 8, 4, 4, 2 };
        const int which = std::clamp(int(w.dial(D::HAMMER) + 0.5f), 0, 5);
        const float swing = 60 + 340 * w.dial(D::SWING) * 0.01f;
        for (float& t : b.again) if (t >= 0) { // (it bounces off the brass, and touches it again, quicker and softer)
            t -= w.dt; if (t < 0 && bell(parts)) hit(w, 450, b.last * (&t == b.again ? 0.20f : 0.07f), 0.10f, 0, 0);
        }
        if (which == 0 || !w.running || w.inc16 <= 0 || !bell(parts)) { b.arm += (1 - b.arm) * std::min(1.f, 6 * w.dt); b.left = -1; b.whole = 0; return; }
        const double every = double(EVERY[which]), off = which == 4 ? 2 : 0, second = 1 / (w.inc16 * w.sr);
        // stroke k is a little late, each by its own
        const auto lands = [&](double k) { return k * every + off + 0.016 * double(w.dice(uint32_t(int64_t(k)) * 17u + 9u)) / second; };
        double k = std::floor((w.pos16 - off) / every - 0.5);
        while (lands(k) < w.pos16 - 1e-9) ++k;
        const double next = lands(k), secs = (next - w.pos16) * second, since = (w.pos16 - lands(k - 1)) * second;
        b.left = float(secs); b.whole = float(every * second);
        // it falls for a twelfth of a second, and is drawn back again
        b.arm = secs < 0.085 ? 1 - float((1 - secs / 0.085) * (1 - secs / 0.085)) : float(std::min(1.0, std::max(0., since - 0.03) / 0.3));
        if (next - w.pos16 < w.inc16 * w.span - 1e-9) {
            const uint32_t n = uint32_t(int64_t(k));
            b.last = swing * (0.80f + 0.36f * w.dice(n * 29u + 3u));
            const float place = 0.04f + 0.09f * w.dice(n * 41u + 5u);
            hit(w, 450, b.last, place, 0, float((next - w.pos16) / w.inc16));
            // always about the same spot: each blow leaves less than the one before, and only the hardest are felt at the joint
            const float hard = 0.5e-7f * 450 * b.last * b.last;
            float& in = b.dent[dented(1 - 40 * place / 274)];
            in = std::max(in, in + 0.02f * hard * (40 - in));
            tire(0, std::max(0.f, hard - 3.5f));
            b.again[0] = 0.034f + 0.022f * w.dice(n * 43u); b.again[1] = b.again[0] * (1.55f + 0.2f * w.dice(n * 47u));
        }
    }
    // which of the three dents a blow there goes into: one that is near, one that is not there yet, or the least
    int dented(float at) {
        int k = 0;
        for (int i = 0; i < 3; ++i) if (b.dent[i] <= 0 || std::fabs(b.where[i] - at) < 0.03f) { k = i; break; } else if (b.dent[i] < b.dent[k]) k = i;
        if (b.dent[k] <= 0 || std::fabs(b.where[k] - at) >= 0.03f) b.where[k] = at;
        return k;
    }
    // the joint of the bell (0) or the slide, and so many joules more
    void tire(int side, float hard) {
        b.sore[side] += hard;
        if (b.sore[side] > 45) { b.off |= side ? NO_SLIDE : NO_BELL; b.sore[side] = 0; b.joltV -= 40; }
    }
    // where the player has the slide for a note: on the nearest resonance over it that he can reach. Six semitones are its whole length
    static float position(int note) {
        static constexpr int OPEN[] = { 34, 46, 53, 58, 62, 65, 70, 72, 74, 77, 79, 82 };
        for (int n : OPEN) if (n >= note) return float(std::min(6, n - note));
        return 0;
    }
    void done(World& w) {
        const Put& p = w.me();
        Deeds& d = deeds;
        const float hand = w.dial(D::SLIDE) + DRAW * (turning || b.wheel > 0 ? 1 - drawn() : 0.f);
        d.slide = hand > 0.02f ? std::min(6.f, hand - 0.02f) : -1;
        d.mute = 0.02f + 0.29f * std::min(3.f, w.dial(D::MUTE)); if (w.dial(D::MUTE) > 3.5f) d.mute = 1;
        d.hiss = 0.35f; // (what leaks beside the lips. In a room it is hardly heard; here it stood beside every soft note)
        d.keep = parts == NO_BELL ? 0.66f : parts == NO_SLIDE ? 0.27f : parts == MOUTHPIECE ? 0.12f : 1; d.mouth = parts == NO_BELL ? 0.69f : parts == MOUTHPIECE ? 0.5f : 0; // (without its slide the bell is put straight on the mouthpiece)
        const float wet = bell(parts) ? std::clamp((b.level + 1.2f) / 1.4f, 0.f, 1.f) : 0.f;
        d.shorter = wet > 0 ? b.in + std::max(0.f, b.surge) : 0;
        d.shut = wet * (1 - 0.42f * b.vent); // (a bubble opens it a little, and not so far that the lips look for another note)
        d.stuck = wet > 0 && b.level - b.in >= push();
        d.spots = 0;
        float at_ = 0, many = 0;
        for (int i = 0; i < p.laid; ++i) {
            const auto& q = p.lies[i];
            if (q.what == HOLE) d.spot[d.spots++] = Deeds::hole(q.at, q.key * 0.5f, 6.95f, 0.8f);
            else if (q.what == DENT) d.spot[d.spots++] = Deeds::squeeze(q.at, 3, 1 - q.key * 0.0097f, 0.04f * q.key * 0.01f);
            else if (q.what == RAG) d.spot[d.spots++] = Deeds::squeeze(q.at, q.key, 0.4f, std::min(0.45f, 0.06f + 0.02f * q.key));
            else { at_ += q.key * q.at; many += q.key; }
        }
        // glass marbles as wide as the tube, nearly: the air goes round each of them
        if (many > 0 && d.spots < Deeds::MOST) d.spot[d.spots++] = Deeds::squeeze(at_ / many, many * 1.2f, 0.55f, std::min(0.35f, 0.006f * many));
        for (int i = 0; i < 3; ++i) if (b.dent[i] > 0 && d.spots < Deeds::MOST) d.spot[d.spots++] = Deeds::squeeze(b.where[i], 3, 1 - b.dent[i] * 0.0097f, 0.0004f * b.dent[i]);
        marbles = many;
        const float from = b.slide;
        if (Hold h; w.held(SLIDE, h)) d.slide = b.slide = std::clamp(h.to, 0.f, 6.f); // (a machine has it by the brace)
        else b.slide += ((d.slide >= 0 ? d.slide : position(b.he.note)) - b.slide) * std::min(1.f, 26 * w.dt);
        rattle = std::min(1.f, rattle + (std::fabs(b.slide - from) * 0.06f + std::fabs(b.joltV) * 0.0006f) * std::min(1.f, marbles / 6));
    }
    float marbles = 0;
    static constexpr float LIFT = 11, DRAW = 2; // what the wheel's rods do: cm of water, semitones of slide

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        horn.model = &kind::BRASS_TROMBONE;
        horn.op.type = OP_BRASS; horn.op.wave = 2;
        horn.op.env = Env(35, 400, 100, 150);
        horn.afresh = true; horn.least = 0.30f; horn.tongue = 0.72f;
        horn.op.damp = 50; horn.op.breath = 0; horn.op.snap = 0; horn.op.cons = 60;
        horn.deeds = &deeds;
        horn.bore.provision(sr, 36); horn.takes = 2;
        horn.provision(sr);
        deeds.far = horn.far; deeds.shake = shake; deeds.clock = &clock;
        brass.prepare(MODES, sr);
        parts = WHOLE; metal(0);
        for (int i = 0; i < MODES; ++i) { brass.b[0][i] = 1; brass.op[0][i] = 1 / (1 + 0.04f * float(i)); brass.op[1][i] = i < 8 ? 1.f : 0.f; }
        brass.count(MODES);
        clack.provision(sr, CLACK, 8);
    }
    void reset() override {
        grain = 1; clock = horn.since = 0; under = -1; was = -1;
        horn.bore.to = 400; horn.bore.endTo = 1;
        horn.rest(); brass.rest(); press.rest(); clack.rest();
        for (Due& d : due) d.at = -1;
        for (Bubble& q : bubble) q = {};
        std::fill_n(shake, STEP, 0.f); std::fill_n(tin, 4, 0.f);
        rattle = tone = loud = lips = flowEnv = 0; rings = false; fresh = true;
    }
    void begin(World& w) override { b = {}; b.level = w.dial(D::WATER); b.in = std::max(0.f, b.level); b.slide = position(b.he.note); heard = 0; }
    // the next round begins with it whole, as after a jump to it. The breath, the water and the wheel go on
    void seam(World&) override {
        b.off = 0; b.leak = 0; b.bubbles = b.blows = 0; b.he.count = 0; heard = 0;
        for (float& x : b.dent) x = 0;
        for (float& x : b.sore) x = 0;
    }
    void key(World& w, int note, float how) override { if (note < 0 || note > 127) return; b.he.key(w, note, how); if (!w.silent) horn.begin(w, b.he); }

    void step(World& w) override {
        const int asked = std::clamp(int(w.dial(D::PARTS) + 0.5f), 0, 3);
        if (asked != b.dial) { b.dial = asked; b.off = 0; b.sore[0] = b.sore[1] = 0; }
        parts = asked | b.off;
        horn.breath = w.dial(D::BREATH) * 0.01f; horn.lip = w.dial(D::LIPS) * 0.01f;
        const bool other = b.he.step(w, w.chosen == w.self, horn.breath);
        eccentric(w);
        if (w.me().brassOnly() && w.flying()) b.level = -10;
        else { water(w); hammer(w); }
        done(w);
        if (!w.silent) horn.step(w, b.he, other);
        horn.bore.tune(deeds, 58.27 * s88m::exp2(-double(b.slide) / 12), 1, double(deeds.keep), 900, Blown::GIVES);
        metal(std::max(0.f, b.level), w.me().of(BELL_));
        // the horn on its stand, thrown and coming back, ten times a second
        b.joltV += (-b.jolt * 3900 - b.joltV * 22) * w.dt;
        b.jolt += b.joltV * w.dt;
        World::settle(b.jolt); World::settle(b.joltV);
        for (int i = 0; i < STEP; ++i) shake[i] = 0;
        brass.still(); clack.step();
    }

    // ---- struck
    // what a hard blow leaves: a tank without its side, a dent, and at last a joint that lets go
    void harm(World& w, const Blow& q, Vec p) {
        float hard = q.avail() * w.fragile() * (q.with == FELT ? 0.1f : q.with == RUBBER ? 0.4f : 1);
        if (hard < 1) return;
        if (q.met.solid >= 1 && q.met.solid <= 4) { // (thing.spl's four panes)
            const float to = std::clamp(p.z - 10 - 6 * hard, 12.f, 130.f);
            b.leak = b.leak > 0 ? std::min(b.leak, to) : to;
            if (hard < 8) return;
            hard *= 0.6f; // (through the glass, and on to the horn behind it)
        }
        const int side = p.x > 0 ? 0 : 1; // the bell's, or the slide's
        if (p.z < 40 || (parts & (side ? NO_SLIDE : NO_BELL))) return;
        const float at = side ? std::clamp((142 - p.z) / 274, 0.02f, 0.55f) : std::clamp(1 - (p.z - RIM) / 274, 0.75f, 0.99f);
        if (!side && bellOf == stuff::MAPLE) return; // (wood gives and comes back, or splits)
        const int k = dented(at);
        b.where[k] = at; b.dent[k] = std::min(78.f, std::max(8.f, b.dent[k]) + 5 * hard);
        tire(side, hard);
    }
    void hand(World& w, Touch what, int part, float at, float how) override { if (what == HIT) hit(w, 450, 30 + 370 * how * how, part == 0 && bell(parts) ? at : 1.2f, 0, 0); }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec p = w.me().local(q.met.at);
        harm(w, q, p);
        const float rim = bell(parts) ? RIM : 2.4f; // (taken off, it stands at the bottom)
        const bool there = std::hypot(p.x - 7, p.y) < 12 && p.z > rim - 4 && p.z < rim + 40;
        hit(w, q.grams, q.speed, there ? std::clamp((p.z - rim) / 40, 0.f, 1.f) : 1.3f, softOf(q.with), q.when, q.push > 0 ? &q : nullptr);
        return true;
    }
    bool grip(const World& w, int me, Limb part, int note, Vec& at, float& to) const override {
        const Put& p = w.put[me];
        if (part == MOUTH) { at = p.place({ -16, 0, 160 }); return true; }
        if (part != SLIDE || parts & NO_SLIDE) return false;
        to = note < 0 ? b.slide : position(note); at = p.place({ -11.5f, -14, BOW + 58 - out(to) });
        return true;
    }
    void knocked(World& w, float how) override { hit(w, 30, 120 * how, 1.2f, 0.6f, 0); b.joltV -= 9 * how; }
    bool meets(World& w, Loose& q) override { const float v = length(q.v); if (v > 12) hit(w, q.grams, v, 0.2f, 0.1f, 0); return false; }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), hears = w.dial(D::HEARS) * 0.01f, wet = std::clamp(b.level / 8, 0.f, 1.f);
        if (fresh) { fresh = false; heard = b.bubbles; }
        if (heard != b.bubbles) { heard = b.bubbles; pop(w); }
        std::array<float, STEP> air {};
        if (hears > 0) air = w.heard(w.me().place({ 7, 0, RIM - 2 }), Blown::GIVES * gain);
        const float flowTarget = w.windPressure();
        const float decay = 1 - 6 / float(horn.sr), roll = 1 - 3 / float(horn.sr);
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            for (Due& d : due) if (d.at >= 0 && d.at <= at) { blow(d.force, d.place, d.soft, d.secs, d.n); d.at = -1; }
            float ring = 0, low = 0;
            if (rings) {
                press.tick(brass);
                brass.free(nullptr, 0);
                float o[2]; const unit::Real none = 0;
                brass.step(&none, 0, o, 2, false);
                ring = o[0]; low = o[1];
            }
            const float knock = clack.tick(at);
            shake[at] = 0.13f * low + 1.2f * b.jolt; // mm
            clock = at;
            const float flow = w.gust(flowEnv, flowTarget, i);
            const float sung = 0.5f * (in.l[0][i] + in.r[0][i]), into = 0.5f * (in.l[1][i] + in.r[1][i]) + hears * air[size_t(i)] + flow;
            const float tube = horn.answers(b.he, at, into, sung, deeds.shut), y = horn.tick(sung * 2);
            tone += (std::fabs(y) - tone) * 0.0008f;
            float z = 1.6f * y + tube + ring * (0.17f - 0.10f * wet) + 0.55f * knock;
            z += bubbles() + marble(decay, roll);
            loud = std::max(loud * 0.9997f, std::fabs(z));
            out.l[0][i] = out.r[0][i] = Blown::top(z * gain);
        }
        if (rings && press.left <= 0 && brass.energy() < 1e-9) { rings = false; brass.rest(); }
        if (w.ends(n)) clack.settle();
        lips = horn.st() ? kind::lipsOf(horn.st()) : 0;
        if (!horn.on() && loud < 1e-6f) loud = tone = 0;
    }
    // a bubble rings as a bell does, on the air in it: 3.26 m a second over its radius. It goes up as it rises
    void pop(World& w) {
        if (w.silent) return;
        for (int k = 0; k < 2; ++k) {
            Bubble* q = &bubble[0];
            for (Bubble& o : bubble) if (o.a < q->a) q = &o;
            const float cm = b.bubble * (k ? 0.45f + 0.3f * w.dice(b.bubbles * 11u) : 1.f), hz = std::min(3000.f, 326 / cm), wv = 6.2831853f * hz / float(horn.sr);
            *q = { 0.05f + 0.035f * cm, 0, 1, s88m::cos(wv), s88m::sin(wv), 0, 1 - (6 + 0.055f * hz) / float(horn.sr) };
        }
    }
    float bubbles() {
        float sum = 0;
        for (Bubble& q : bubble) if (q.a > 1e-5f) {
            const float c = q.c * q.dc - q.s * q.ds; q.s = q.c * q.ds + q.s * q.dc; q.c = c; // (from nothing, as a cosine at its crossing)
            q.up += (1 - q.up) * 0.01f; q.a *= q.dies; sum += q.a * q.c * q.up;
        } else q.a = 0;
        return sum;
    }
    // glass on glass and on brass, a tap at a time
    float marble(float decay, float roll) {
        const float shaken = rattle + std::min(1.f, marbles / 8) * std::clamp(tone * 2.5f - 0.25f, 0.f, 0.5f) * 0.5f;
        rattle *= decay;
        if (marbles > 0 && shaken > 1e-3f) { const float x = World::some(++grain); if (x < shaken * 0.004f) tin[1] += (0.06f + 0.10f * World::some(grain * 3u)) * std::sqrt(shaken); }
        (void) roll;
        if (std::fabs(tin[0]) + std::fabs(tin[1]) < 1e-7f) { tin[0] = tin[1] = 0; return 0; }
        const float wv = 6.2831853f * 4300 / float(horn.sr); // (a glass ball in a brass tube)
        tin[1] -= wv * tin[0]; tin[0] += wv * tin[1]; tin[0] *= 0.9965f; tin[1] *= 0.9965f;
        return tin[0];
    }
    bool quiet() const override { if (flowEnv > 0) return false;
        if (horn.on() || !horn.bore.quiet() || rings || !clack.quiet() || rattle > 1e-3f || std::fabs(tin[1]) > 1e-6f) return false;
        for (const Due& d : due) if (d.at >= 0) return false;
        for (const Bubble& q : bubble) if (q.a > 1e-5f) return false;
        return true;
    }
    int tell(float* to) const override {
        to[0] = b.slide; to[1] = std::clamp(lips, 0.f, 1.f); to[2] = b.left; to[3] = b.whole; // (2, 3 and 5: a machine's stroke, ui/table/stand.js)
        to[4] = b.he.held ? std::min(1.f, 1.3f * b.he.air) : 0; to[5] = 1 - b.arm; to[6] = b.level; to[7] = b.in + b.surge; to[8] = b.vent + 2 * b.kick;
        // (how many so far, and after the point how far the wheel is round; in thousands what is knocked off, 0..3, and 4 for every ten cm of the hole in the tank)
        to[9] = float(b.bubbles % 1000 + 1000 * (b.off + 4 * (b.leak > 0 ? 1 + int(b.leak / 10) : 0))) + 0.99f * b.wheel;
        const int k = int(std::max_element(b.dent, b.dent + 3) - b.dent); // (and before the point the worst dent: where, in 32nds, and 32 for every ten per cent)
        to[10] = float(int(b.where[k] * 31 + 0.5f) + 32 * int(b.dent[k] / 10 + 0.5f)) + 0.99f * std::min(1.f, float(std::sqrt(std::max(0.0, brass.energy()))) * 1.5f); to[11] = std::clamp(b.jolt, -3.f, 3.f);
        return 12;
    }
};

} // namespace tabletop
} // namespace s88
