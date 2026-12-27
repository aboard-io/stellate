// A sheet of paper played by the air (ui/table/things/paper). In C++ and not in SPL because the slap against the comb is far shorter than what
// shakes the sheet, and is solved with it, four times a sample.
//
//   the sheet   is light and limp: the air pushes it as it pushes an eardrum, three pieces of it a little apart, each held back by how taut
//               it is. It weighs what its kind weighs, so card hardly moves where tissue flies
//   the comb    stands close behind it. Under some loudness the sheet does not reach it, and nothing buzzes at all. Over it each piece slaps the
//               teeth at the same place in every wave, so all it adds are partials of the note itself, as in a kazoo. There is no noise in here
//   the tear    begins where it is driven harder than its kind bears, and grows while that lasts: one piece after the other hangs loose and
//               reaches nothing. A blow with an edge does it at once. The next round has a new sheet
//
// What a string brings to it goes through the sheet, less its highs. What it hears in the air only adds its buzz.
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Sheet : public Thing {
    using D = dials::paper;
    static constexpr int PIECES = 3, FINE = 4;
    static constexpr float LOUDEST = 40;       // pascal: what 1 is, a hand's breadth before a bell
    // gram to the square metre, how hard it meets the comb (Hz) and how much of that it swallows, how hard a slap it bears (1 is LOUDEST),
    // and the two places where a slack sheet of it rings: Hz, how sharp, how loud. Set by hand, for want of a measured one
    struct Stuff { float weighs, meets, dull, bears; struct { float hz, q, loud; } ring[2]; };
    static constexpr Stuff STUFF[4] = {
        { 18, 2600, 0.95f, 0.5f, { { 1350, 1.3f, 0.9f }, { 3100, 1.6f, 0.7f } } },   // tissue
        { 80, 3400, 0.9f, 1.0f, { { 1050, 1.8f, 0.9f }, { 2600, 2.2f, 0.8f } } },  // writing paper
        { 240, 2200, 0.9f, 9e9f, { { 620, 2.6f, 1.0f }, { 1500, 2.4f, 0.7f } } },  // card
        { 43, 6200, 0.5f, 0.8f, { { 2300, 4.5f, 0.8f }, { 5200, 6.0f, 0.7f } } } }; // foil
public:
    static constexpr float HIGH = 88;          // how high the middle of the sheet hangs, cm. look.js has the same
private:
    struct Body {
        float torn = 0;                        // by blows: 0 whole .. 1 in two
        float wet = 0;                         // grams of water in it
        float shaken = 0, leans = 0;           // through the wood; how far a wind holds it to the comb, mm
    } b;
    struct Piece { float x = 0, v = 0; } piece[PIECES];
    struct Ring { float a = 0, b = 0, c = 0, y1 = 0, y2 = 0; } ring[2];
    double sr = 48000;
    float torn = 0, thru = 0, was = 0, slow = 0, moves = 0, slaps = 0, hits = 0, dc = 0, dcIn = 0, puff = 0;
    int stuff = -1;

    static float some(int i) { return World::some(uint32_t(i) * 7717u + 5u); }
    float whole() const { return 1 - std::min(1.f, torn + b.torn); }
    void of(int k) {
        if (k == stuff) return;
        stuff = k;
        for (int i = 0; i < 2; ++i) {
            const auto& q = STUFF[k].ring[i];
            const double w = 2 * 3.14159265358979 * double(q.hz) / sr, r = std::exp(-w / (2 * double(q.q)));
            ring[i].a = float(2 * r * s88m::cos(w)); ring[i].b = float(-r * r); ring[i].c = float((1 - r) * double(q.loud) * 4);
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; stuff = -1; of(0); }
    void reset() override { for (Piece& q : piece) q = {}; for (Ring& q : ring) q.y1 = q.y2 = 0; torn = thru = was = slow = moves = slaps = hits = dc = dcIn = puff = 0; }
    void begin(World&) override { b = {}; }
    void seam(World&) override { b.torn = 0; torn = 0; } // (a new sheet, as wet as the last)
    void step(World& w) override {
        const Vec air = w.wind(w.me().place({ 0, 0, HIGH }), w.self);
        const Vec out = w.me().place({ 1, 0, 0 }) - w.me().place({});
        b.leans += (std::clamp(dot(air, out) * 0.0012f, -0.6f, 0.6f) - b.leans) * std::min(1.f, 8 * w.dt);
        b.wet = std::max(0.f, b.wet - b.wet * 0.05f * w.dt - 0.01f * w.dt);
        b.shaken *= 1 - std::min(1.f, 14 * w.dt);
        World::settle(b.shaken); World::settle(b.leans);
    }
    void knocked(World&, float how) override { b.shaken = std::min(1.f, b.shaken + how); }
    void wetted(World&, float grams) override { b.wet = std::min(6.f, b.wet + 0.2f * grams); } // (most of it runs off)
    bool struck(World& w, const Blow& q) override {
        const Vec p = w.me().local(q.met.at);
        if (p.z < HIGH - 13) { b.shaken = std::min(1.f, b.shaken + 0.4f); return true; }
        const float hard = q.joules() * (0.3f + q.sharp * 4) * (q.with == FELT || q.with == RUBBER ? 0.15f : 1);
        b.torn = std::min(1.f, b.torn + std::min(1.f, hard * 40 / STUFF[std::clamp(int(w.dial(D::KIND) + 0.5f), 0, 3)].weighs));
        b.shaken = 1;
        return true;
    }
    void hand(World&, Touch what, int, float, float how) override { if (what == HIT) b.shaken = std::min(1.f, b.shaken + how); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        of(std::clamp(int(w.dial(D::KIND) + 0.5f), 0, 3));
        const Stuff& s = STUFF[stuff];
        const float hears = w.dial(D::HEARS) * 0.01f, near = 6 / (6 + w.dial(D::FAR)), loud = w.dial(D::LOUD), pull = w.dial(D::TAUT), weighs = s.weighs * (1 + 0.5f * b.wet) * 0.001f;
        const float bears = s.bears * (1 - 0.12f * b.wet) * (w.dial(D::TEARS) > 0 ? 100 / w.dial(D::TEARS) : 1e9f);
        std::array<float, STEP> air {};
        if (hears > 0) air = w.heard(w.me().place({ 0, 0, HIGH }), 0.5f);
        const float dt = 1 / (float(sr) * FINE), pushes = LOUDEST / weighs * 1000, back = weighs / (LOUDEST * 1000), left = whole();
        // how it is held: a taut one is stiff, and each piece a little otherwise. Wet it is limp
        float hold[PIECES], drag[PIECES], gap[PIECES];
        for (int i = 0; i < PIECES; ++i) {
            const bool loose = left < 1 - (float(i) + 0.6f) / PIECES;
            const float hz = pull * (0.8f + 0.25f * float(i)) * (loose ? 0.2f : 1) / (1 + 0.25f * b.wet), o = 6.2831853f * hz;
            hold[i] = o * o; drag[i] = 2 * 0.6f * o + 60; // (the air it has to push aside)
            gap[i] = loose ? 1e3f : w.dial(D::GAP) * (0.85f + 0.3f * float(i)) - b.leans;
        }
        const float o = 6.2831853f * std::min(s.meets, 0.16f / dt), stiff = o * o, dull = 2 * s.dull * o;
        const float corner = std::min(1.f, 826 / (weighs * float(sr))); // (the highs do not get through what is heavy)
        const float most = 300 / dt * 0.001f;
        for (int k = 0; k < n; ++k) {
            const float led = 0.5f * (in.l[0][k] + in.r[0][k]);
            puff = b.shaken > 1e-4f ? puff + 0.0131f : 0; // (a knock swings the sheet, thirty times a second or so)
            const float p = std::clamp(led * near + air[size_t(k)] * hears + (puff > 0 ? 0.12f * b.shaken * s88m::sin(puff * 0.4f) : 0.f), -4.f, 4.f);
            float slap = 0;
            for (int f = 1; f <= FINE; ++f) {
                const float at = was + (p - was) * float(f) / FINE;
                for (int i = 0; i < PIECES; ++i) {
                    Piece& q = piece[i];
                    float a = at * pushes * (1 - 0.18f * float(i)) - hold[i] * q.x - drag[i] * q.v;
                    const float deep = q.x - gap[i];
                    if (deep > 0) {
                        const float meets = std::max(0.f, stiff * deep + dull * q.v); // (the comb pushes and does not pull)
                        slap += meets * back; a -= meets;
                        hits = std::max(hits, meets * back);
                        if (meets * back > bears) torn = std::min(1.f, torn + 20 * dt * std::min(1.f, meets * back / bears - 1)); // (a little with each slap)
                    }
                    q.v = std::clamp(q.v + a * dt, -most, most); q.x += q.v * dt;
                }
            }
            was = p;
            slap *= 1.f / (FINE * PIECES);
            slaps = std::max(slaps * 0.9995f, slap); hits *= 0.9995f; moves += (std::fabs(piece[0].x) - moves) * 0.002f;
            float y = 0.25f * slap;
            for (Ring& q : ring) { const float v = q.a * q.y1 + q.b * q.y2 + q.c * slap; q.y2 = q.y1; q.y1 = std::fabs(v) < 1e-12f ? 0.f : v; y += v; }
            dc += y - dcIn - dc * 0.006f; dcIn = y; // (a slap pushes one way: that push is not heard)
            thru += corner * (led - thru);
            float z = 0.8f * thru + 1.6f * dc;
            const float m = std::fabs(z); if (m > 0.8f) z = std::copysign(0.8f + (m - 0.8f) / (1 + 0.6f * (m - 0.8f)), z);
            out.l[0][k] = out.r[0][k] = z * loud;
        }
        for (Piece& q : piece) if (std::fabs(q.x) + std::fabs(q.v) * 1e-3f < 1e-7f) q = {};
        World::settle(thru); World::settle(dc); World::settle(moves); World::settle(slaps); World::settle(hits);
        if (std::fabs(was) < 1e-9f) was = 0;
    }
    bool quiet() const override {
        for (const Piece& q : piece) if (q.x != 0 || q.v != 0) return false;
        return thru == 0 && std::fabs(dc) < 1e-7f && std::fabs(ring[0].y1) + std::fabs(ring[1].y1) < 1e-7f;
    }
    int tell(float* to) const override { to[0] = std::min(1.f, slaps); to[1] = std::min(1.f, torn + b.torn); to[2] = std::min(2.f, moves); to[3] = b.leans; to[4] = b.wet; to[5] = hits; return 6; }
};

} // namespace tabletop
} // namespace s88
