// A synth in the room (ui/table/things/synth). In C++ and not in SPL because it makes no sound by itself: it is the loudspeaker of the track that
// stands at it, whatever rack or machine that track is. The track's own voices were made before the room (Engine::mix), so they are here
// without a delay, and cost what they cost on any track.
//
//   the cone    is a round one in a closed box, beside the case. Its place is the song's (Put::horn), and Bell says where it points
//   muted       its track is cut off in five thousandths of a second, and the room rings on
//   knocked     the spring in the back of the box is shaken: it is heard, a little
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Synth : public Thing {
    using D = dials::synth;
    struct Body { float loud = 0, cone = 0, turned = 0; } b; // how loud it is, for its lamp; how far the cone is out, for its picture, and how far rods have its knob
    float open = 0, level = 0, shook = 0, back = 0, spring = 0, by = 0;
    bool fresh = true;
    int silent = 1 << 20;
    double sr = 48000;

public:
    void provision(double rate) override { sr = rate; }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void reset() override { b = {}; open = level = shook = back = spring = by = 0; fresh = true; silent = 1 << 20; }
    void knocked(World&, float how) override { shook = std::min(1.f, shook + how); silent = 0; }
    void play(World& w, const Sound&, Sound& out, int n) override {
        const World::Player& who = w.player[w.self];
        const float *l = who.l ? who.l + w.block : nullptr, *r = who.r ? who.r + w.block : nullptr;
        const float want = w.dial(D::LEVEL) * 0.01f, shut = float(1 / (0.005 * sr)), turn = 6.2831853f * 210 / float(sr);
        if (fresh) { level = want; open = l && !who.mute ? 1.f : 0.f; fresh = false; }
        float most = 0;
        for (int x = 0; x < n; ++x) {
            open = std::clamp(open + (l && !who.mute ? shut : -shut), 0.f, 1.f);
            level += (want - level) * 0.002f;
            const float g = open * level * 2, a = l ? l[x] * g : 0, c = r ? r[x] * g : 0;
            float v = 0;
            if (shook > 0 || by != 0 || spring != 0) { // (two turns a fiftieth of a second, and gone in a third of one)
                by += shook * 0.05f; shook = 0;
                by -= turn * spring + by * 0.0002f; spring += turn * by;
                if (std::fabs(by) + std::fabs(spring) < 1e-6f) by = spring = 0;
                v = spring * 0.25f;
            }
            out.l[0][x] = a + v; out.r[0][x] = c + v;
            most = std::max(most, std::fabs(a + c) * 0.5f + std::fabs(v));
            back += ((a + c) * 0.5f - back) * 0.012f;
        }
        b.loud = std::max(most, b.loud * (1 - 6.f * float(n) / float(sr)));
        b.cone = std::clamp(back * 3, -1.f, 1.f);
        if (b.loud < 1e-5f) b.loud = b.cone = 0;
        silent = most > 1e-7f ? 0 : std::min(silent + n, 1 << 20);
        if (std::fabs(back) < 1e-12f) back = 0;
    }
    // LEVEL is how loud it is in the room. Its own near microphone is turned up as far as it was turned down, so its channel stays as it was:
    // the fader is for the channel, and the room hears the balance the loudspeakers were set to. Ten times at most
    float preamp() const override { return 1 / std::max(level * 2, 0.1f); }
    bool quiet() const override { return silent > 512 && by == 0 && shook == 0; }
    void step(World& w) override { b.turned = w.knob[w.self] * 0.01f; }
    int tell(float* to) const override { to[0] = b.loud; to[1] = b.cone; to[2] = b.turned; return 3; }
};

} // namespace tabletop
} // namespace s88
