// What the Table does between things, asked of it without a page or a song (src/stellate88/table/World.h): water.
// Built and run by tests/table/world.test.mjs.
#include "../../src/stellate88/table/World.h"
#include <cstdio>
using namespace s88::tabletop;
struct Cup : Thing { float got = 0; int who = -1; void wetted(World& w, float g) override { got += g; who = w.self; } };
int main() {
    static const Kind kind { "cup", nullptr, 0, 10, 10, 10, 100, 0, 0, nullptr };
    World w;
    Cup a, b;
    w.things = 2;
    w.put[0].kind = w.put[1].kind = &kind;
    w.put[1].x = 30;
    w.thing[0] = &a; w.thing[1] = &b;
    const bool met = w.pour(31, 1, 5), own = w.pour(0, 0, 5), floor = w.pour(100, 0, 5);
    const bool ok = met && !own && !floor && b.got == 5 && b.who == 1 && a.got == 0 && w.self == 0;
    std::puts(ok ? "ok" : "wrong");
    return ok ? 0 : 1;
}
