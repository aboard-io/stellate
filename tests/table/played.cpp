// The struck and plucked instruments of the Table by themselves (src/stellate88/table/Played.h), with a bar that gives 1 for as long as it
// is asked: each blow is heard from its own sample, and no sooner because another came. Built and run by tests/table/played.test.mjs
#include "../../src/stellate88/table/Played.h"
#include <cassert>
#include <cstdio>
extern "C" float s88m_cosf(float a) { return std::cos(a); }
extern "C" float s88m_sinf(float a) { return std::sin(a); }
extern "C" float s88m_expf(float a) { return std::exp(a); }
extern "C" float s88m_exp2f(float a) { return std::exp2(a); }
namespace s88 { namespace guitar { void inherit(float*, float*, float*) {} } }
using namespace s88;
using namespace s88::tabletop;
int main() {
    kind::Model bar {};
    bar.start = [](kind::Mem, const kind::Ctl&) {}; bar.block = [](kind::Mem, const kind::Ctl&) {};
    bar.tick = [](kind::Mem, float) { return 1.f; }; bar.done = [](kind::Mem) { return false; };
    static Played p; float y[STEP];
    const auto step = [&] { for (float& v : y) { v = 0; p.tick([&](int, float s) { v += s; }); } };
    const auto blow = [](float when) { Played::Blow b; b.when = when; return b; };
    // the same bar twice in one step: nothing before the first, one until the second
    p.prepare(48000, 4); p.strike(bar, 1, 60, 1, blow(5), 1); p.strike(bar, 1, 60, 1, blow(12), 2); step();
    assert(y[0] == 0 && y[4] == 0 && y[5] == 1 && y[11] == 1 && y[12] > 1.9f);
    // and where a blow that has not come down yet has to give up its place, what is left of it is no sooner either
    p.prepare(48000, 1); p.strike(bar, 1, 60, 1, blow(9), 1); p.strike(bar, 2, 62, 1, blow(14), 2); step();
    assert(y[0] == 0 && y[8] == 0 && y[9] > 0.9f);
    std::puts("ok");
}
