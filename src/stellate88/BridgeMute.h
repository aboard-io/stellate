#pragma once
#include "Maths.h"
#include "InstrumentMath.h"
#include <cmath>
// CON SORDINO: a weight on the bridge of a bowed instrument. The bridge rocks to pass the strings' shaking to the box, and a
// weight on it holds it back, more the faster it is shaken: under the corner nearly all goes through, over it a third. The
// corners fall with the size of the bridge. Drawn from how a weight acts on a bridge, not from recordings: there were none.
namespace s88::strings {
struct BridgeMute {
    float rate = 0, low = 0, on = 0, to = 0, near_ = 0;
    // which: 0 violin, 1 viola, 2 cello, 3 bass; begins: the note does
    void set(bool muted, int which, double sr, bool begins) {
        constexpr float CORNER[4] = { 1100, 850, 500, 300 };
        rate = 1 - float(s88m::exp(-6.283185 * double(CORNER[which & 3]) / sr));
        near_ = 1 - float(s88m::exp(-1 / (.004 * sr)));
        to = muted ? 1.f : 0.f;
        if (begins) { on = to; low = 0; }
    }
    float run(float x) {
        low = kind::snap0(low + rate * (x - low));
        if (on == to && on == 0) return x;
        on += near_ * (to - on);
        if (std::fabs(to - on) < 1e-4f) on = to;
        return x + on * (.85f * (low + .32f * (x - low)) - x);
    }
};
} // namespace s88::strings
