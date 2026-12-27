// The trombone (ui/table/things/trombone). In C++ and not in SPL because the horn, the bell's own metal, the lips and the water are one
// thing, solved in the same sample. The horn is the engine's (Brass.cpp) and is given what has been done to it as lengths and
// openings (Deeds.h). Here is the rest.
//
//   the water   stands in a tank under the bell. A bell that points down keeps its air, so the water only shuts it: the horn's end
//               is then a wall, and half its notes are elsewhere. While nobody blows, the air goes out at the mouth and the water
//               comes up inside. Whoever blows has to push it out again, and that takes him as long as it takes to fill a bell with
//               breath; until then the horn is shorter and the note is sharp. When it is out, the air goes round the rim in bubbles
//   the bell    is brass half a millimetre thick, and has a dozen shapes to ring in. The water at its rim goes with it, so
//               it sounds lower the deeper it hangs. It is the same bell at whose other end the lips are, and they feel it
//   the hammer  stands beside it on an arm. It is a carpenter's
//   the slide   goes where the player wants it, or where a hand holds it
#pragma once
#include "Blown.h"
#include "Press.h"

namespace s88 {
namespace tabletop {

class Trombone : public Thing {
    using D = dials::trombone;
    enum Takes { HOLE, DENT, MARBLE, RAG };
    enum Parts { WHOLE, NO_BELL, NO_SLIDE, MOUTHPIECE };
    static constexpr int MODES = 24, BUBBLES = 6;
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
        float jolt = 0, joltV = 0; // the whole horn, thrown against the lips, mm
        float arm = 1;          // the hammer: 1 drawn back, 0 on the bell
        float slide = 0;        // semitones
        uint32_t bubbles = 0, blows = 0;
        float bubble = 1;       // how large the last one was, cm
    } b;
    Blown horn;
    Deeds deeds;
    unit::ModeBank brass;
    Press<MODES> press;
    struct Due { int at = -1; float force = 0, place = 0, soft = 0; uint32_t n = 0; } due[4];
    struct Bubble { float a = 0, c = 1, s = 0, dc = 1, ds = 0, up = 0, dies = 1; } bubble[BUBBLES];
    float shake[STEP] = {}, thud = 0, rattle = 0, tin[4] = {}, tone = 0, loud = 0;
    float under = -1, told[4] = {};
    int clock = 0, parts = -1;
    uint32_t heard = 0, grain = 1;
    bool rings = false;

    // the bell's shapes: how many waves go round its rim, and how high it then sounds. A plate that is rolled into a horn goes up nearly
    // with their square. Not measured on one; set where a bell of this size is heard to ring
    struct Shape { int waves; float hz, secs; };
    static constexpr Shape SHAPE[MODES / 2] = { { 2, 214, 2.6f }, { 3, 463, 2.2f }, { 4, 748, 1.9f }, { 5, 1092, 1.6f }, { 1, 1310, 1.0f }, { 6, 1507, 1.4f },
        { 7, 1985, 1.2f }, { 2, 2270, 0.9f }, { 8, 2530, 1.0f }, { 3, 2905, 0.8f }, { 9, 3140, 0.8f }, { 10, 3820, 0.6f } };

    void metal(float deep) {
        if (std::fabs(deep - under) < 0.02f && parts == int(told[0])) return;
        under = deep; told[0] = float(parts);
        // the water within a wave's length of the rim goes with it. By the rim's own weight that is far more than the brass
        for (int i = 0; i < MODES; ++i) {
            const Shape& s = SHAPE[i / 2];
            const float cover = std::clamp(deep / (3 + 24.f / float(s.waves + 1)), 0.f, 1.f), more = 7.5f * cover / float(s.waves);
            const bool free = parts == NO_BELL || parts == MOUTHPIECE; // (it lies on the floor, and nobody holds it)
            const double hz = double(s.hz) * (i & 1 ? 1.0045 : 1) / std::sqrt(1 + double(more)), secs = double(s.secs) * (free ? 0.35 : 1) / (1 + 5 * double(cover));
            brass.mode(i, hz, 6.9 / secs);
        }
    }
    // what a blow gives to each shape, and to the horn as a whole
    void blow(float force, float place, float soft, uint32_t n) {
        const float secs = (0.00018f + 0.0045f * soft) * (1 + 0.5f * (1 - std::min(1.f, force)));
        float* kick = press.start(brass, 0, MODES, double(secs), horn.sr);
        for (int i = 0; i < MODES; ++i) {
            const Shape& s = SHAPE[i / 2];
            const float round = 6.2831853f * World::some(n * 13u + 5u) * float(s.waves), side = i & 1 ? s88m::sin(round) : s88m::cos(round);
            const float high = s88m::exp(-place * float(s.waves) * 1.1f); // (a wave with many turns is only at the rim)
            kick[i] = 2.2f * force * side * high * (0.75f + 0.5f * World::some(n * 31u + uint32_t(i))) / (1 + 0.10f * float(i / 2));
        }
        rings = true;
        thud += force;
    }
    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        const float force = std::min(1.6f, grams / (grams + 150) * 1.33f * speed / 400); // (the bell weighs as much as a small hammer, and gives way to a large one)
        ++b.blows;
        b.joltV -= 26 * force * (parts == WHOLE || parts == NO_SLIDE ? 1.f : 0.f);
        if (w.unheard(int(when))) return;
        for (Due& d : due) if (d.at < 0) { d = { std::clamp(int(when), 0, STEP - 1), force, place, soft, b.blows * 7919u + w.seed }; return; }
    }
    static float softOf(int with) { return with == FELT ? 1.f : with == RUBBER ? 0.55f : with == WOOD ? 0.14f : with == BRASS ? 0.03f : 0.f; }

    void water(World& w) {
        const float want = w.dial(D::WATER), step = 40 * w.dt;
        b.level += std::clamp(want - b.level, -step, step);
        const bool whole = parts == WHOLE, blows = horn.on && horn.held;
        b.blown = blows ? 0 : b.blown + w.dt;
        const float head = b.level - b.in;                      // cm of water that push up
        if (!whole || b.level <= 0) { b.in = std::max(0.f, b.in - 60 * w.dt); b.vent = 0; b.air = 0; b.surge *= 1 - 8 * w.dt; b.surgeV = 0; if (b.in <= 0) return; }
        const float push = 9 + 44 * horn.vel * horn.vel;        // cm of water that the breath can push down
        const float r = wide(b.in), area = 3.1416f * r * r * 0.001f; // litres to a cm
        if (blows) {
            const float litres = (0.16f + 0.42f * horn.vel) * std::max(0.f, 1 - head / push);
            if (b.in > 0) b.in = std::max(0.f, b.in - litres / area * w.dt);
            else if (b.level > 0) {
                b.air += litres * w.dt;
                const float size = 0.030f + 0.045f * w.dice(b.bubbles * 3u + 1u);
                if (b.air > size) {
                    b.air = 0; ++b.bubbles;
                    b.bubble = 0.7f + 2.1f * w.dice(b.bubbles * 5u + 2u);
                    b.vent = 1; b.surgeV = 34 + 40 * w.dice(b.bubbles * 7u + 3u);
                }
            }
            if (head >= push) b.in += std::min(1.f, head - push) * 6 * w.dt;
        } else if (b.blown > 0.12f && head > 0) b.in += 0.30f * std::sqrt(head) / area * w.dt; // (out through the mouthpiece, which is narrow)
        b.in = std::min(b.in, std::max(0.f, b.level));
        // the water that comes back where the bubble was
        b.surgeV += (-b.surge * 900 - b.surgeV * 9) * w.dt;
        b.surge += b.surgeV * w.dt;
        b.vent *= 1 - std::min(1.f, 26 * w.dt);
        World::settle(b.surge); World::settle(b.surgeV); World::settle(b.vent);
    }
    void hammer(World& w) {
        static constexpr float EVERY[] = { 0, 16, 8, 4, 4, 2 };
        const int which = std::clamp(int(w.dial(D::HAMMER) + 0.5f), 0, 5);
        const double every = double(EVERY[which]), off = which == 4 ? 2 : 0;
        if (which == 0 || w.inc16 <= 0) { b.arm += (1 - b.arm) * std::min(1.f, 6 * w.dt); return; }
        const double at = (w.pos16 - off) / every, next = std::ceil(at - 1e-9) * every + off, secs = (next - w.pos16) / w.inc16 / w.sr;
        const double since = (w.pos16 - (next - every)) / w.inc16 / w.sr;
        // it falls for a twelfth of a second, and is drawn back again
        b.arm = secs < 0.085 ? 1 - float((1 - secs / 0.085) * (1 - secs / 0.085)) : float(std::min(1.0, since / 0.22));
        if (next - w.pos16 < w.inc16 * w.span - 1e-9) hit(w, 450, 60 + 340 * w.dial(D::SWING) * 0.01f, 0.12f, 0, float((next - w.pos16) / w.inc16));
    }
    void done(World& w) {
        const Put& p = w.me();
        Deeds& d = deeds;
        const float hand = w.dial(D::SLIDE);
        d.slide = hand > 0.02f ? hand - 0.02f : -1;
        d.mute = 0.02f + 0.29f * std::min(3.f, w.dial(D::MUTE)); if (w.dial(D::MUTE) > 3.5f) d.mute = 1;
        d.keep = parts == NO_BELL ? 0.66f : parts == NO_SLIDE ? 0.27f : parts == MOUTHPIECE ? 0.12f : 1; d.mouth = parts == NO_BELL ? 0.69f : parts == MOUTHPIECE ? 0.5f : 0; // (without its slide the bell is put straight on the mouthpiece)
        d.shorter = parts == WHOLE ? b.in + std::max(0.f, b.surge) : 0;
        const float wet = std::clamp((b.level + 1.2f) / 1.4f, 0.f, 1.f);
        d.shut = parts == WHOLE ? wet * (1 - 0.6f * b.vent) : 0;
        d.stuck = b.level - b.in >= 9 + 44 * horn.vel * horn.vel;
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
        marbles = many;
        b.slide = d.slide >= 0 ? d.slide : b.slide;
    }
    float marbles = 0;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        horn.model = &kind::BRASS_TROMBONE;
        horn.op.type = OP_BRASS; horn.op.wave = 2;
        horn.op.env = Env(35, 400, 100, 150);
        horn.op.damp = 50; horn.op.breath = 0; horn.op.snap = 0; horn.op.cons = 60;
        horn.deeds = &deeds;
        horn.provision(sr);
        deeds.shake = shake; deeds.clock = &clock;
        brass.prepare(MODES, sr);
        parts = WHOLE; metal(0);
        for (int i = 0; i < MODES; ++i) { brass.b[0][i] = 1; brass.op[0][i] = 1 / (1 + 0.04f * float(i)); brass.op[1][i] = i < 8 ? 1.f : 0.f; }
        brass.count(MODES);
    }
    void reset() override {
        horn.rest(); brass.rest(); press.rest();
        for (Due& d : due) d.at = -1;
        for (Bubble& q : bubble) q = {};
        std::fill_n(shake, STEP, 0.f); std::fill_n(tin, 4, 0.f);
        thud = rattle = tone = loud = 0; rings = false; heard = b.bubbles;
    }
    void begin(World& w) override { b = {}; b.level = w.dial(D::WATER); b.in = std::max(0.f, b.level); heard = 0; }
    void seam(World&) override {}
    void key(World& w, int note, float how) override { if (!w.silent) horn.key(w, note, how); }

    void step(World& w) override {
        parts = std::clamp(int(w.dial(D::PARTS) + 0.5f), 0, 3);
        horn.breath = w.dial(D::BREATH) * 0.01f; horn.lip = w.dial(D::LIPS) * 0.01f;
        water(w);
        hammer(w);
        done(w);
        if (!w.silent) horn.step(w, w.chosen == w.self);
        metal(std::max(0.f, b.level));
        // the horn on its stand, thrown and coming back, ten times a second
        b.joltV += (-b.jolt * 3900 - b.joltV * 22) * w.dt;
        b.jolt += b.joltV * w.dt;
        World::settle(b.jolt); World::settle(b.joltV);
        const float was = b.slide;
        if (deeds.slide < 0) b.slide = horn.on ? told[1] : b.slide;
        rattle = std::min(1.f, rattle + (std::fabs(b.slide - was) * 0.06f + std::fabs(b.joltV) * 0.0006f) * std::min(1.f, marbles / 6));
        for (int i = 0; i < STEP; ++i) shake[i] = 0;
        brass.still();
    }

    // ---- struck
    void hand(World& w, Touch what, int part, float at, float how) override { if (what == HIT) hit(w, 450, 30 + 370 * how * how, part == 0 ? at : 1.2f, 0, 0); }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec p = w.me().local(q.at);
        const bool bell = std::hypot(p.x - 7, p.y) < 12 && p.z < RIM + 40;
        hit(w, q.grams, q.speed, bell ? std::clamp((p.z - RIM) / 40, 0.f, 1.f) : 1.3f, softOf(q.with), q.when);
        return true;
    }
    void knocked(World& w, float how) override { b.joltV -= 9 * how; if (!w.silent) hit(w, 30, 120 * how, 1.2f, 0.6f, 0); }
    bool meets(World& w, Loose& q) override { const float v = length(q.v); if (v > 12) hit(w, q.grams, v, 0.2f, 0.1f, 0); return false; }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), wet = std::clamp(b.level / 8, 0.f, 1.f);
        if (heard != b.bubbles) { heard = b.bubbles; pop(w); }
        const float decay = 1 - 6 / float(horn.sr), roll = 1 - 3 / float(horn.sr);
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            for (Due& d : due) if (d.at >= 0 && d.at <= at) { blow(d.force, d.place, d.soft, d.n); d.at = -1; }
            float ring = 0, low = 0;
            if (rings) {
                press.tick(brass);
                brass.free(nullptr, 0);
                float o[2]; const unit::Real none = 0;
                brass.step(&none, 0, o, 2, false);
                ring = o[0]; low = o[1];
            }
            thud *= 1 - 90 / float(horn.sr);
            shake[at] = 0.13f * low + 1.2f * b.jolt; // mm
            clock = at;
            const float y = horn.tick(0.5f * (in.l[0][i] + in.r[0][i]) * 2);
            tone += (std::fabs(y) - tone) * 0.0008f;
            float z = 2.2f * y + ring * (0.15f - 0.09f * wet);
            z += bubbles() + marble(decay, roll);
            loud = std::max(loud * 0.9997f, std::fabs(z));
            out.l[0][i] = out.r[0][i] = Blown::top(z * gain);
        }
        if (rings && press.left <= 0 && brass.energy() < 1e-9) { rings = false; brass.rest(); }
        told[1] = horn.on ? kind::slideOf(horn.st) : b.slide;
        told[2] = horn.on ? kind::lipsOf(horn.st) : 0;
        if (!horn.on && loud < 1e-6f) loud = tone = 0;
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
    bool quiet() const override {
        if (horn.on || rings || rattle > 1e-3f || std::fabs(tin[1]) > 1e-6f) return false;
        for (const Due& d : due) if (d.at >= 0) return false;
        for (const Bubble& q : bubble) if (q.a > 1e-5f) return false;
        return true;
    }
    int tell(float* to) const override {
        to[0] = b.slide; to[1] = std::clamp(told[2], 0.f, 1.f); to[2] = horn.on && horn.held ? 0.3f + 0.7f * horn.vel : 0; to[3] = b.level;
        to[4] = b.in + b.surge; to[5] = b.vent; to[6] = b.arm; to[7] = std::min(1.f, float(std::sqrt(std::max(0.0, brass.energy()))) * 1.5f);
        to[8] = std::clamp(b.jolt, -3.f, 3.f); to[9] = float(b.bubbles % 1000); to[10] = std::min(1.f, tone * 3);
        return 11;
    }
};

} // namespace tabletop
} // namespace s88
