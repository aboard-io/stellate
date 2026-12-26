// TRACK: a whole track in a rack (docs/RACKS.md, Whole instruments): a drum machine, or anything else the engine plays as a
// track of its own. The engine plays it, as it plays any (its voices, its pattern, its pads' strips), and lends its sound to
// the rack it stands in; this is where the rack has hold of it. Its sound comes out here in the very samples it is made in. A
// cord into STRIKE n strikes pad n, always sixteen samples late, a third of a millisecond, whatever the block.
#include "Unit.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {
constexpr int pads = 16, behind = 16; // (how late a stroke is: the engine has played the track up to there)

struct TrackUnit final : Unit {
    int track = -1; float gain = 1;
    Neighbours* near = nullptr; int at = 0, i = 0, n = 0;
    const float* side[2 + 2 * pads] = {};
    bool down[pads] = {};
    void reset() override { near = nullptr; i = n = 0; for (auto& s : side) s = nullptr; for (bool& d : down) d = false; }
    void start(const NoteOn&) override {}
    void control(const Block& b) override {
        near = b.song.near; at = b.song.at; n = b.n; i = 0;
        for (int c = 0; c < 2; ++c) side[c] = near ? near->sound(track, -1, c) + at : nullptr;
        for (int p = 0; p < pads; ++p) for (int c = 0; c < 2; ++c) side[2 + 2 * p + c] = near && (heard >> (2 + p)) & 1 ? near->sound(track, p, c) + at : nullptr;
    }
    void end(const float* in, float* out) override {
        const bool on = near != nullptr && i < n;
        for (int c = 0; c < 2; ++c) out[c] = on ? side[c][i] * gain : 0.f;
        for (int p = 0; p < pads; ++p) {
            const float *l = side[2 + 2 * p], *r = side[3 + 2 * p];
            out[2 + p] = on && l != nullptr ? .5f * (l[i] + r[i]) * gain : 0.f;
            if (!on || !plug(p)) continue;
            const bool up = in[p] > (down[p] ? .3f : .5f);
            if (up == down[p]) continue;
            down[p] = up; near->strike(track, p, at + i + behind, up);
        }
        ++i;
    }
};
std::unique_ptr<Unit> make(const Decl& D, const Json& c, double sr, std::string*) {
    auto u = std::make_unique<TrackUnit>(); u->decl = &D; u->sr = sr;
    u->track = c["track"].integer(-1); u->gain = std::clamp(float(c["gain"].num(1)), 0.f, 100.f); u->reset(); return u;
}
#define S88_PADS(X) X(1) X(2) X(3) X(4) X(5) X(6) X(7) X(8) X(9) X(10) X(11) X(12) X(13) X(14) X(15) X(16)
} // namespace

const Decl& track() {
#define S88_IN(k) { "strike" #k, "", -10, 10, 0, Rate::Audio, Curve::Lin, "Strikes the pad as this rises past half" },
#define S88_OUT(k) { "pad" #k, "The pad by itself: while a cord is here it is not in the rest" },
    static const Decl d { "track", "A whole track in a rack: a drum machine, with its own pattern", { S88_PADS(S88_IN) }, { { "left" }, { "right" }, S88_PADS(S88_OUT) }, {},
        { 1, 1, false, true }, Life::Instrument, make };
#undef S88_IN
#undef S88_OUT
    return d;
}
S88_UNIT(track)

} // namespace unit
} // namespace s88
