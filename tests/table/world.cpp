// What the Table does between things, asked of it without a page or a song (src/stellate88/table/World.h).
// Built and run by tests/table/world.test.mjs.
#include "../../src/stellate88/table/World.h"
#include <cassert>
#include <cstdio>
// Standalone test, without the engine's copy of musl.
extern "C" float s88m_cosf(float a) { return std::cos(a); }
extern "C" float s88m_sinf(float a) { return std::sin(a); }
extern "C" float s88m_expf(float a) { return std::exp(a); }
extern "C" float s88m_exp2f(float a) { return std::exp2(a); }
extern "C" float s88m_atanf(float a) { return std::atan(a); }
using namespace s88::tabletop;
struct Cup : Thing { float got = 0; int who = -1; void wetted(World& w, float g) override { got += g; who = w.self; } };
int main() {
    static const Solid side { Solid::CYLINDER, 0, 0, 0, 5, 10 };
    static const Kind kind { "cup", nullptr, 0, 10, 10, 10, 100, 0, 0, &side, 1, nullptr };
    World w;
    Cup a, b;
    w.things = 2;
    w.put[0].kind = w.put[1].kind = &kind;
    w.put[1].x = 30;
    w.thing[0] = &a; w.thing[1] = &b;
    const bool met = w.pour(31, 1, 5), own = w.pour(0, 0, 5), floor = w.pour(100, 0, 5);
    const bool ok = met && !own && !floor && b.got == 5 && b.who == 1 && a.got == 0 && w.self == 0;
    // A single impulse, 34.3 cm away at 48 kHz. Hearing starts at
    // sample 48, even when the block starts five samples earlier.
    w.samples = STEP;
    w.next = 43;
    auto& air = w.air[1];
    air.line.assign(512, 0);
    air.valid = 43;
    air.line[0] = 1;
    air.open = true;
    const Vec ear { 30, 34.3f, 6 };
    const auto hear = [&](Vec p) { for (auto& q : w.asked) q = 0; return w.heard(p); }; // (as at the start of each few samples)
    const auto pulse = hear(ear);
    assert(pulse[4] < 0.001f && std::fabs(pulse[5] - 30 / 34.3f) < 0.001f);
    w.self = 1;
    assert(hear(ear)[5] == 0);
    w.self = 0;
    w.led[1] = 1;
    assert(hear(ear)[5] == 0); // (it has it by a string)
    w.led[1] = 0;
    w.silent = true;
    assert(hear(ear)[5] == 0);

    w.silent = false;
    for (int i = 2; i < 12; ++i) {
        w.things = i + 1;
        w.put[i] = w.put[1];
        w.air[i] = air;
        assert(std::fabs(hear(ear)[5] - float(i) * pulse[5]) < 1e-5f); // (what only sounds adds up)
    }
    for (Ear& e : w.ears[0][0]) e = {}; // (or it glides there)
    w.hearing = ~0u; // and what listens too is held so that a ring of them dies: 11 at 0.87 are 9.6, and 3 may come through
    assert(std::fabs(hear(ear)[5] - 3) < 1e-3f);
    w.hearing = 0;
    // a mouth: as loud as by a string at 30 cm, more down to its own size, and the highs only where it points
    {
        static const Kind horn_ { "horn", nullptr, 0, 10, 10, 10, 100, 0, 0, &side, 1, nullptr, {}, { true, { 0, 0, 6 }, { 1, 0, 0 }, 10, 45 } };
        World t; t.things = 2; t.put[0].kind = &kind; t.put[1].kind = &horn_; t.put[1].turn = 1.5707963f; t.self = 0; t.samples = STEP; t.next = 512;
        Air& q = t.air[1]; q.line.assign(512, 0); q.valid = 511;
        const auto much = [&](Vec p, int every) { // (how much of a wave that changes sides so often)
            for (int i = 0; i < 512; ++i) q.line[size_t(i)] = i / every & 1 ? -1.f : 1.f;
            for (auto& a_ : t.asked) a_ = 0;
            t.ears[0][0][1] = {}; float most = 0;
            for (int k = 0; k < 16; ++k) { for (auto& a_ : t.asked) a_ = 0; for (float v : t.heard(p)) most = std::max(most, std::fabs(v)); }
            return most;
        };
        const float before = much({ 0, 30, 6 }, 4), beside = much({ 30, 0, 6 }, 4), behind = much({ 0, -30, 6 }, 4);
        std::fprintf(stderr, "a mouth: %.2f before, %.2f beside, %.2f behind\n", before, beside, behind);
        assert(std::fabs(before - 1) < 0.02f && beside < 0.5f && behind < 0.4f);
        assert(much({ 0, -30, 6 }, 250) > 0.9f);       // (the lows go round it)
        assert(std::fabs(much({ 0, 5, 6 }, 4) - 3) < 0.03f);
    }

    // eight that give back all they may, a hand apart, each hearing all of the others: it dies, and in whatever order they are asked it is the same
    for (float gives : { 0.25f, 1.f }) {
        std::array<float, 2> ends {};
        for (int turned = 0; turned < 2; ++turned) {
            static World r; r = World {}; r.things = 8; r.samples = STEP;
            for (int i = 0; i < 8; ++i) { r.put[i].kind = &kind; r.put[i].x = 7 * float(i % 4); r.put[i].y = 7 * float(i / 4); r.air[i].line.assign(4096, 0); }
            float early = 0, late = 0;
            for (int k = 0; k < 3000; ++k) {
                float said[8][STEP];
                r.hears = 0; for (auto& q : r.asked) q = 0;
                for (int o = 0; o < 8; ++o) {
                    r.self = turned ? 7 - o : o;
                    const auto l = r.heard({ r.me().x, r.me().y, 6 }, gives);
                    for (int x = 0; x < STEP; ++x) said[r.self][x] = gives * l[size_t(x)] + (k < 4 && r.self == 2 ? 1.f : 0.f);
                }
                for (int i = 0; i < 8; ++i) {
                    Air& q = r.air[i];
                    for (int x = 0; x < STEP; ++x) { q.line[(r.next + uint32_t(x)) & 4095] = said[i][x]; (k < 100 ? early : late) = std::max(k < 100 ? early : late, std::fabs(said[i][x])); }
                    q.valid = std::min(4095u, q.valid + STEP); q.still = 0;
                }
                r.next += STEP; r.hearing = r.hears;
            }
            ends[size_t(turned)] = early;
            assert(early > 0.9f && early < 8 && late < 1e-3f * early);
        }
        assert(ends[0] == ends[1]);
    }

    Contact hit;
    const Solid rail { Solid::CAPSULE, 0, 0, 4, 1, 20, 0, 90 };
    rail.touch({ 0, 12, 5 }, 2, hit);
    assert(hit.normal.y > 0.99f && std::fabs(hit.depth - 1) < 0.001f);
    const Solid ball { Solid::SPHERE, 0, 0, 0, 3 };
    ball.touch({ 0, 0, 6 }, 2, hit);
    assert(hit.normal.z == 1 && hit.depth == 2);
    const Solid ramp { Solid::BOX, 0, 0, 0, 20, 4, 2, 0, 45 };
    assert(std::fabs(ramp.roof({ 2, 0, 0 }) - ramp.roof({ -2, 0, 0 }) - 4) < 0.001f);
    const Solid drum { Solid::CYLINDER, 0, 0, 0, 5, 10, 0, 90, 60 };
    for (Vec axis : {Vec {1, 0, 0}, Vec {0, 0, 1}}) {
        Contact inside;
        const Vec out = drum.normal(axis);
        drum.touch(drum.centre + out * 4, 1, inside);
        std::fprintf(stderr, "normal dot %.6f\n", dot(inside.normal, out));
        assert(dot(inside.normal, out) > 0.9999f);
        assert(std::fabs(inside.depth - 2) < 0.001f);
    }
    // what a blow meets: the surface, the place on it and its normal, from above and along the table; and the old call goes on as it was
    {
        struct Hit : Thing { Blow last; int n = 0; bool struck(World&, const Blow& b) override { last = b; ++n; return true; } } hit_;
        static const Solid shape[] { Solid { Solid::BOX, 0, 0, 0, 40, 20, 10 }, Solid { Solid::BOX, 0, 0, 20, 20, 20, 2, 0, 30 } };
        static const Kind desk { "desk", nullptr, 0, 40, 20, 40, 100, 0, 0, shape, 2, nullptr };
        World t; t.things = 2; t.put[0].kind = &kind; t.put[1].kind = &desk; t.put[1].x = 100; t.thing[0] = &a; t.thing[1] = &hit_;
        Blow q; q.at = { 85, 0, 1 }; Met m;
        assert(t.blow(q, -2, &m) == 1 && m.on && m.slot == 1 && m.solid == 0 && std::fabs(m.at.z - 10) < 1e-3f && m.normal.z > 0.999f);
        assert(hit_.last.at.z == 1 && std::fabs(hit_.last.met.at.z - 10) < 1e-3f); // (where it was aimed at, and where it landed)
        q.at = { 103, 0, 1 };
        assert(t.blow(q, -2, &m) == 1 && m.solid == 1 && std::fabs(m.at.z - shape[1].roof({ 3, 0, 0 })) < 1e-3f && std::fabs(std::fabs(m.normal.x) - 0.5f) < 0.02f);
        q.high = 15; assert(t.blow(q, -2, &m) == 1 && m.solid == 0 && std::fabs(m.at.z - 10) < 1e-3f); // (from under what hangs there)
        q.at = { 85, 0, 12 }; assert(t.blow(q) == -1); q.at = { 300, 0, 1 }; assert(t.blow(q) == -1);
        Blow k; k.way = { 1, 0, 0 }; k.at = { 70, 0, 5 };
        assert(t.blow(k, -2, &m) == 1 && std::fabs(m.at.x - 80) < 0.1f && m.normal.x < -0.99f); // (its side, and not where it was let go)
        k.reach = 4; assert(t.blow(k, -2, &m) == -1 && !m.on);
        assert(t.under({ 85, 0, 1 }) == 1 && t.roof({ 85, 0, 0 }) == 10);
    }
    std::puts(ok ? "ok" : "wrong");
    return ok ? 0 : 1;
}
