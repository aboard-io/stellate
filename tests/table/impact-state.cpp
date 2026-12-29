// Link with PreparedStrings.cpp, Piano.cpp and the engine maths.
#include "../../src/stellate88/table/Wreck.h"
#include "../../src/stellate88/PreparedStrings.h"
#include <cassert>
#include <cmath>

int main() {
    using namespace s88::tabletop;
    Wreck contact;
    Vec ears[2] {};
    contact.setup(48000);
    contact.listen(ears);
    contact.rub(1, {}, 40, -1, 660, 220);
    assert(contact.quiet());
    // A hit already due starts at the first sample.
    contact.crush({}, 1, -48000, 10, .5f, false);
    float left[STEP] {}, right[STEP] {};
    contact.play(left, right, STEP);
    assert(std::isfinite(left[0]) && left[0] != 0);

    using namespace s88::prepared;
    static Strings piano;
    piano.provision(48000);
    piano.ruin.crack = 1;
    float out[] = {NAN, 0};
    piano.ruin.thin(out);
    out[0] = 1;
    piano.ruin.thin(out);
    assert(out[0] > 0 && out[0] < 1);
    piano.ruin.crack = 0;

    Worn slack;
    slack.cents[0] = -900;
    piano.ruin.worn(piano, LOW, slack);
    piano.ruin.burst(piano, 1, 1, true, 0, 1);
    piano.ruin.resonate(left, right, STEP);
    // A zero-energy aftershock cannot close the gap on a moving wire.
    auto unchanged = piano.ruin;
    piano.ruin.burst(piano, 0, 2, true, 0, 1);
    float a[12000] {}, b[12000] {}, side[12000] {};
    piano.ruin.resonate(a, side, 12000);
    unchanged.resonate(b, side, 12000);
    assert(std::equal(a, a + 12000, b));
    assert(std::any_of(a, a + 12000, [](float x) { return x != 0; }));
}
