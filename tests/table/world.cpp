// What the Table does between things, asked of it without a page or a song (src/stellate88/table/World.h).
// Built and run by tests/table/world.test.mjs.
#include "../../src/stellate88/table/World.h"
#include <cassert>
#include <cstdio>
// Standalone test, without the engine's copy of musl.
extern "C" float s88m_cosf(float a) { return std::cos(a); }
extern "C" float s88m_sinf(float a) { return std::sin(a); }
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
    std::puts(ok ? "ok" : "wrong");
    return ok ? 0 : 1;
}
