// The wooden body as a unit (Wood.h): hundreds of modes for the ear, one way, and its lowest few two-way at the bridge, where
// they load what is joined there. It belongs to the instrument. Any body can be given as a table of modes.
#include "ModeBank.h"
#include "Wood.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {
constexpr const char* bodies[4] = { "violin", "viola", "cello", "bass" };

struct WoodUnit : Unit {
    enum { Push, Amount, Strings, Size, Heard };
    static constexpr int low = 8, block = 16;
    std::vector<wood::Mode> modes, strs;
    wood::Voicing v; wood::State s;
    ModeBank bank;
    float in16[block] = {}, l16[block] = {}, r16[block] = {}, seen = 0, amount = 1, strings = 0, heard = 0;
    int at = 0; Real f0[1] = {}; double level = 0, src = 0;
    bool prepare(const Json& c, std::string* why) {
        const auto no = [&](const char* w) { if (why) *why = w; return false; };
        if (c["modes"].isArray()) {
            for (const Json& m : c["modes"].items()) {
                const wood::Mode q { float(m[0].num()), float(m[1].num(30)), float(m[2].num(1)), float(m[3].num(0)) };
                if (!(q.hz >= 10 && q.hz <= 20000 && q.q >= .5f && q.q <= 5000 && std::fabs(q.a) <= 100 && std::fabs(q.side) <= 1)) return no("a mode is [hz 10 to 20000, Q 0.5 to 5000, height, side -1 to 1]");
                modes.push_back(q);
            }
            if (modes.empty() || modes.size() > 500) return no("a body has 1 to 500 modes");
        } else {
            const std::string b = c["body"].str("cello"); int k = 0;
            while (k < 4 && b != bodies[k]) ++k;
            if (k == 4) return no("the bodies are violin, viola, cello and bass, or give modes");
            const wood::Mode* m; const int n = wood::lowest(k, m);
            modes.assign(m, m + n); strs.assign(m + n, m + n + wood::courses * wood::partials);
        }
        bank.prepare(low, sr);
        return true;
    }
    double nominalY(int) const override { return .05; }
    void reset() override { s.model = 0; s.rest(); bank.rest(); std::fill(in16, in16 + block, 0.f); std::fill(l16, l16 + block, 0.f); std::fill(r16, r16 + block, 0.f); at = 0; seen = 0; level = src = 0; effort[0] = 0; }
    void start(const NoteOn&) override {}
    void control(const Block& c) override {
        bank.still();
        amount = c.in[Amount]; strings = c.in[Strings] * c.in[Strings] * 4; heard = c.in[Heard];
        if (std::fabs(c.in[Size] - seen) < 5e-4f * seen) return;
        seen = c.in[Size];
        wood::make(v, modes.data(), int(modes.size()), strs.data(), int(strs.size()), sr, seen);
        // the lowest modes that are not mere filling, at the bridge: a body of 80 g a mode at its own size
        int k = 0; const double g = std::sqrt(1 / (.08 * seen * seen * seen));
        for (const auto& m : modes) { if (k == low) break; if (m.q < 8) continue; bank.b[0][k] = Real(bank.mode(k, m.hz / seen, 3.14159265 * m.hz / seen / m.q) * g); bank.op[0][k] = bank.oq[0][k] = 0; bank.op[1][k] = bank.oq[1][k] = 0; ++k; }
        bank.count(k); line[0].Y = bank.Y(0, 0); lineMoved = true;
    }
    void begin(const float*) override { bank.free(f0, 1); line[0].f0 = f0[0]; }
    void end(const float* in, float* out) override {
        const Real e[1] = { Real(effort[0]) }; float none[2];
        bank.step(e, 1, none, 0, books);
        in16[at] = in[Push] + heard * float(effort[0]) * .1f;
        out[0] = l16[at]; out[1] = r16[at];
        if (++at == block) { // (sixteen samples at once: a third of a millisecond late, and half the price)
            at = 0; std::fill(l16, l16 + block, 0.f); std::fill(r16, r16 + block, 0.f);
            s.run(v, in16, l16, r16, block, amount, strings, 0, sr);
            double m = 0; for (float x : l16) m = std::max(m, double(std::fabs(x)));
            level = std::max(m, level * .98);
        }
    }
    double energy() const override { return bank.energy(); }
    double lost() const override { return bank.lost; }
    bool done() const override { return level < 2e-5; }
};
std::unique_ptr<Unit> make(const Decl& d, const Json& c, double sr, std::string* why) {
    auto u = std::make_unique<WoodUnit>();
    u->decl = &d; u->sr = sr;
    if (!u->prepare(c, why)) return nullptr;
    u->reset();
    return u;
}
} // namespace

const Decl& wood() {
    static const Decl d { "wood", "A wooden body with a mode every few tens of hertz, and the open strings on its bridge. config: body (violin, viola, cello, bass), or modes [[hz, Q, height, side], ...]",
        { { "push", "", -1, 1, 0, Rate::Audio, Curve::Lin, "What plays into it. A cable of 1 is as it comes" },
          { "amount", "", 0, 2, 1, Rate::Control, Curve::Lin, "The bare bridge, the instrument, then more than it has" },
          { "strings", "", 0, 1, 0, Rate::Control, Curve::Lin, "The open strings ringing with it" },
          { "size", "times", .25f, 4, 1, Rate::Control, Curve::Log, "Bigger is lower, and heavier at the bridge" },
          { "heard", "", 0, 1, 1, Rate::Control, Curve::Lin, "How much of what is joined at the bridge is heard. 0 when it comes in by a cable" } },
        { { "sound", "One side" }, { "other", "The other side" } },
        { { "bridge", Domain::Mech, Role::Line, "What the strings stand on: its lowest modes, both ways" } },
        { 12, 1, false }, Life::Instrument, make };
    return d;
}
S88_UNIT(wood)

} // namespace unit
} // namespace s88
