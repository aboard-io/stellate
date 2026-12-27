// What the Table does between things, asked of it without a page or a song (src/stellate88/table/World.h).
// Built and run by tests/table/world.test.mjs.
#include "../../src/stellate88/table/World.h"
#include <cassert>
#include <cstdio>
// Standalone test, without the engine's copy of musl.
extern "C" float s88m_cosf(float a) { return std::cos(a); }
extern "C" float s88m_sinf(float a) { return std::sin(a); }
extern "C" float s88m_expf(float a) { return std::exp(a); }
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
    const auto pulse = w.heard(ear);
    assert(pulse[4] < 0.001f && std::fabs(pulse[5] - 30 / 34.3f) < 0.001f);
    w.self = 1;
    assert(w.heard(ear)[5] == 0);
    w.self = 0;
    w.silent = true;
    assert(w.heard(ear)[5] == 0);

    w.silent = false;
    for (int i = 2; i < 12; ++i) {
        w.things = i + 1;
        w.put[i] = w.put[1];
        w.air[i] = air;
        assert(std::fabs(w.heard(ear)[5] - pulse[5]) < 1e-6f);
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
