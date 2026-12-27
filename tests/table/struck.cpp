// What is struck and falls within one step (Rung.h, Played.h), heard sample by sample. sh tests/table/struck.sh
#include "../../src/stellate88/table/Rung.h"
#include "../../src/stellate88/table/Tubes.h"
#include "../../src/stellate88/table/Played.h"
#include <cstdio>
#include <vector>
namespace s88::unit {
#include "build-native/tan.inc"
}
namespace s88::kind {
#include "build-native/breath.inc"
}
using namespace s88::tabletop;
static int bad = 0;
static void is(bool ok, const char* what, double a = 0, double b = 0) { std::printf("%s - %s (%g %g)\n", ok ? "ok" : "not ok", what, a, b); bad += !ok; }

int main() {
    // eight places, twenty blows: as strong together as they are, and none is lost
    static constexpr Rung::Shape ONE[1] = { { 440, 1, 1, 0 } };
    const auto loud = [&](int blows) {
        Rung r; r.provision(48000, ONE, 1); double e = 0;
        for (int i = 0; i < blows; ++i) r.hit(0.1f, 0, 0, float(i % STEP), 7);
        for (int k = 0; k < 200; ++k) { r.step(); for (int i = 0; i < STEP; ++i) { const float y = r.tick(i); if (k > 2) e += double(y) * y; } r.settle(); }
        return std::sqrt(e);
    };
    is(loud(20) > 1.2 * loud(8), "more blows than places are not lost", loud(20), loud(8));

    // a bar struck twice within one step. The first begins at sample 9 and no sooner, whichever is told first; and the tail of one whose place was taken begins when it would have
    const auto first = [&](float a, float b_, int slots) {
        Played p; p.prepare(48000, slots);
        Played::Blow q; q.hard = 1; q.when = a; p.strike(s88::kind::STRUCK_MARIMBA, 5, 60, 1, q, 11);
        q.when = b_; p.strike(s88::kind::STRUCK_MARIMBA, slots > 1 ? 5 : 6, 60, 1, q, 12);
        p.block(); int at = -1;
        for (int i = 0; i < STEP; ++i) { float s = 0; p.tick([&](int, float y) { s += y; }); if (at < 0 && std::fabs(s) > 0) at = i; }
        return at;
    };
    is(first(9, 12, 4) >= 9, "struck twice in one step, the first begins in its time", first(9, 12, 4));
    is(first(12, 9, 4) >= 9 && first(12, 9, 4) < 12, "and the sooner one is not cut off by the later", first(12, 9, 4));
    is(first(9, 12, 1) >= 9, "a place taken before its sound began: its tail begins no sooner", first(9, 12, 1));

    // a bar with no tube under it does not get one when the slide is moved
    const auto ring = [&](bool bare) {
        Played p; p.prepare(48000, 2); Played::Blow q; q.mouth = 0; q.bare = bare; p.strike(s88::kind::STRUCK_MARIMBA, 0, 48, 0.8f, q, 3);
        double e = 0; for (int k = 0; k < 900; ++k) { if (k % 8 == 0) p.open(1); p.block(); for (int i = 0; i < STEP; ++i) p.tick([&](int, float y) { e += double(y) * y; }); }
        return std::sqrt(e);
    };
    is(ring(true) < 0.6 * ring(false), "a falling bar stays without its tube", ring(true), ring(false));

    // two tubes struck together keep their own pitch
    const auto much = [&](int tube, bool both) {
        Tubes t; t.provision(48000); t.hit(tube, 1, 0.1f, 0); if (both) t.hit(tube + 7, 1, 0.1f, 0);
        double c = 0, s = 0, w = 6.283185307 * Tubes::hertz(tube) / 48000; int n = 0;
        for (int k = 0; k < 500; ++k) { t.step(); for (int i = 0; i < STEP; ++i, ++n) { const float y = t.tick(i, 0); c += y * std::cos(w * n); s += y * std::sin(w * n); } t.settle(); }
        return std::hypot(c, s);
    };
    is(std::fabs(much(3, true) / much(3, false) - 1) < 0.15, "two tubes that sound at once are each their own", much(3, true), much(3, false));
    return bad;
}
