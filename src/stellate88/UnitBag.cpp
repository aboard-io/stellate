// A BAG UNDER AN ARM: skin, air and a squeeze (docs/INSTRUMENTS.md). Air comes in with each breath and goes out through whatever
// is tied to it. What plays sends its flow back here, so a pipe that takes more leaves less for the others: they sag together.
#include "Unit.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

struct Bag : Unit {
    enum { Drain, Drain2, Arm, Size, Breaths, Fill };
    double full = 0, press = 0, clock = 0; bool held = false;
    bool prepare() { return true; }
    void reset() override { full = 0; press = 0; clock = 0; held = false; for (double& e : effort) e = 0; }
    void start(const NoteOn&) override { held = true; }
    void control(const Block& c) override { held = c.held; }
    void end(const float* in, float* out) override {
        const double dt = 1 / sr, size = std::max(.05f, in[Size]);
        clock += in[Breaths] * dt; if (clock >= 1) clock -= 1;
        // he blows for a little less than half of the time, and stops when it is tight
        const double blows = clock < .45 ? std::sin(3.14159265358979 * clock / .45) * in[Fill] * std::max(0.0, 1.25 - full) : 0;
        const double takes = (std::fabs(in[Drain]) + std::fabs(in[Drain2])) * .5 + .02 * full;
        full = std::min(1.3, std::max(0.0, full + (blows - takes) * dt / size));
        // a slack skin holds nothing: what the arm gives arrives as it fills
        const double tight = full * full * (3 - 2 * std::min(1.0, full)), to = in[Arm] * std::min(1.15, tight);
        press += (to - press) * std::min(1.0, 40 * dt);
        out[0] = float(press); out[1] = float(full);
    }
    bool done() const override { return !held && press < 1e-3; }
};
std::unique_ptr<Unit> makeBag(const Decl& d, const Json&, double sr, std::string*) { auto u = std::make_unique<Bag>(); u->decl = &d; u->sr = sr; u->reset(); return u; }

} // namespace

const Decl& bag() {
    static const Decl d { "bag", "A bag of air under an arm, blown up by breaths. Cable its pressure to a breath, and that player's flow back to a drain",
        { { "drain", "", -4, 4, 0, Rate::Audio, Curve::Lin, "The air that one pipe takes" },
          { "drain2", "", -4, 4, 0, Rate::Audio, Curve::Lin, "The air that the others take" },
          { "arm", "", 0, 1.5f, .7f, Rate::Control, Curve::Lin, "How hard it is squeezed" },
          { "size", "", .05f, 8, 1, Rate::Control, Curve::Log, "A small bag gives way sooner" },
          { "breaths", "a second", .1f, 3, .5f, Rate::Control, Curve::Log, "How often he blows" },
          { "fill", "", 0, 8, 3, Rate::Control, Curve::Lin, "How much he blows" } },
        { { "press", "The pressure in it" }, { "full", "How full it is" } }, {},
        { 1, 1, false, false }, Life::Instrument, makeBag };
    return d;
}
S88_UNIT(bag)

} // namespace unit
} // namespace s88
