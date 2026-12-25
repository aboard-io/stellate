// ICE (docs/WILD.md): anything heard through a sheet of lake ice, or along the Earth's magnetic field. High notes travel
// faster, so a click arrives as a falling chirp and a drum as a laser. The sheet is a long row of all-pass steps, each a
// turn of two numbers, so it keeps the energy it is given however it is moved; the far shore sends part of it back.
#include "Unit.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace unit {
namespace {
struct Ice : Unit {
    enum { InA, Far, Depth, Shore, Ring, Mix };
    static constexpr int most = 192, wide = 8;
    float mem[most + 1][wide] = {}; int w = 0, n = 96, step = 1; double nTo = 96;
    float a = .6f, da = 0, s = .8f, back = 0, dc = 0, dcx = 0, ringA = 0, ringB = 0, g = .1f, k = .01f, peak = 0, last = 0, shore = 0, x0 = 0, y0 = 0, z0 = 0;
    void reset() override { std::memset(mem, 0, sizeof mem); w = 0; back = dc = dcx = ringA = ringB = peak = last = x0 = y0 = z0 = 0; }
    void start(const NoteOn&) override {}
    void control(const Block& c) override {
        const float to = .30f + .62f * std::sqrt(c.in[Depth]);
        da = (to - a) / float(c.n); n = std::max(8, std::min(most, int(c.in[Far] * most / wide) * wide)); shore = c.in[Shore];
        g = float(tanPi(std::min(.4, c.hz / sr))); k = float(1 / (3 + 200 * c.in[Ring]));
        for (int i = 0; i < most; ++i) for (auto& v : mem[i]) if (std::fabs(v) < 1e-15f) v = 0;
        if (std::fabs(ringA) < 1e-15f) ringA = 0;
        if (std::fabs(ringB) < 1e-15f) ringB = 0;
    }
    void end(const float* in, float* out) override {
        a += da; s = std::sqrt(std::max(0.f, 1 - a * a));
        float x = in[InA] + last * shore;
        if (!(std::fabs(x) < 32)) x = std::isfinite(x) ? (x > 0 ? 32.f : -32.f) : 0;
        x0 += (x - x0) * .55f; y0 += (x0 - y0) * .55f; x = y0; // (what the step below would hear twice)
        for (int i = 0; i < n; ++i) { float& m = mem[i][w & 3]; const float y = s * m - a * x; m = s * x + a * m; x = y; }
        w = (w + 1) & 3;
        last = x;
        // the note the bending wave keeps pace with in the air: the sheet rings there
        const float hp = (x - (k + g) * ringA - ringB) / (1 + g * (g + k)), bp = ringA + g * hp, lp = ringB + g * bp;
        ringA = bp + g * hp; ringB = lp + g * bp;
        const float y = x + bp * std::min(1.f, 8 * k + .25f);
        out[0] = in[InA] + (y - in[InA]) * in[Mix];
        peak = std::max(std::fabs(x), peak * .9999f);
    }
    bool done() const override { return peak < 1e-4f; }
};
} // namespace

const Decl& ice() {
    static const Decl d { "ice", "Heard through lake ice: high notes arrive first, so a click falls",
        { { "in", "", -1, 1, 0, Rate::Audio, Curve::Lin, "What strikes it" },
          { "far", "", .05f, 1, .6f, Rate::Control, Curve::Lin, "How much ice" },
          { "depth", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How late the low notes are" },
          { "shore", "", 0, .95f, .3f, Rate::Audio, Curve::Lin, "How much comes back and goes round again, later each time" },
          { "ring", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How long the sheet sings the note" },
          { "mix", "", 0, 1, 1, Rate::Audio, Curve::Lin, "" } },
        { { "sound", "What reaches you" } }, {}, { 6, 1, false }, Life::Note,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Ice>(); u->decl = &decl; u->sr = sr; u->reset(); return u; } };
    return d;
}

S88_UNIT(ice)

} // namespace unit
} // namespace s88
