// THE SEXTANT IN A RACK (docs/SEXTANT.md): the six-operator voice of Fm6.cpp as an instrument's own unit, one for each key.
// Beside the kind's (UnitsKind.cpp, "FM6:VINTAGE") it has an algorithm of one's own, cords into what matters, each operator at a
// jack, and a voice that goes on sounding as its numbers are changed (Decl::read).
//
// config: { fm: the voice's 155 numbers, as a file has them; alg: { mods: [six, a bit for each operator that bends it], out: the
// ones that are heard, fb: [from, to] }, or none for the voice's own 1 to 32; smooth: 1 for a clean converter; name: the module's }
#include "Unit.h"
#include "FmVoice.h"
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

struct Spec { Op op; fmv::Alg alg = fmv::ALGS6[0]; bool own = false, smooth = false; };

std::shared_ptr<const void> read(const Json& c) {
    auto s = std::make_shared<Spec>();
    applyTypeDefaults(s->op, OP_FM6);
    const Json& fm = c["fm"];
    if (fm.isArray()) for (size_t i = 0; i < size_t(fmv::LEN6) && i < fm.size(); ++i) s->op.fm[i] = uint8_t(std::clamp(int(fm[i].num(0)), 0, int(fmv::MAX6[i])));
    s->smooth = c["smooth"].num(0) > .5;
    const Json& a = c["alg"];
    if (a.isObject() && a["mods"].isArray()) {
        s->own = true;
        for (size_t i = 0; i < 6; ++i) s->alg.mods[i] = uint8_t((i < a["mods"].size() ? int(a["mods"][i].num(0)) : 0) & 63 & ~(1 << i));
        const int out = int(a["out"].num(1)) & 63;
        s->alg.out = uint8_t(out ? out : 1);
        const auto op = [&](size_t k) { return int8_t(a["fb"].isArray() && a["fb"].size() > k ? std::clamp(int(a["fb"][k].num(6)), 1, 6) : 6); };
        s->alg.fbFrom = op(0); s->alg.fbTo = op(1);
    }
    return s;
}

struct Sextant final : Unit {
    enum { Phase, Bright, Feedback, Metal, Time, Wheel, Level, Keys, Count };
    std::shared_ptr<const void> made;
    kind::State state; kind::Ctl c; kind::Lfo lfo; fmv::Moves moves;
    float taps[fmv::OPS6] = {}, loud = 1, loudStep = 0;
    bool on = false, pending = false;

    // how loud it is: LEVEL, and KEYS, 6 dB an octave either side of middle C
    float stands(double hz, float level, float keys) const { return std::min(4.f, std::max(0.f, 1 + level) * float(s88m::exp2(std::clamp(keys * s88m::log2(std::max(8., hz) / 261.6256), -4., 2.)))); } // (12 dB at the most, both together)
    void reset() override { state = kind::State {}; on = pending = false; loud = 1; loudStep = 0; std::fill(taps, taps + fmv::OPS6, 0.f); }
    kind::Mem mem() const { return { nullptr, const_cast<kind::State&>(state).st }; }
    void start(const NoteOn& n) override { c.note = n.key; c.vel = n.vel; c.seed = n.seed; pending = true; }
    void control(const Block& b) override {
        const Spec& s = *static_cast<const Spec*>(b.data != nullptr ? b.data : made.get());
        const auto in = [&](int i) { return std::isfinite(b.in[i]) ? b.in[i] : 0.f; };
        c.op = &s.op; c.sr = sr; c.hz = c.key = b.hz; c.held = b.held; c.bpm = b.song.bpm; c.pos = c.posY = 64 / 127.f;
        c.now = uint64_t(std::max(0.0, b.song.time) * sr + .5); c.lfo = &lfo; c.moves = &moves;
        moves.alg = s.own ? &s.alg : nullptr; moves.smooth = s.smooth; moves.taps = taps;
        moves.bright = 40 * in(Bright); moves.time = 40 * in(Time); moves.feed = 7 * in(Feedback); moves.stretch = in(Metal); moves.wheel = in(Wheel) / 12;
        if (pending) {
            // (one LFO, as the machine had: every key's is at the same place, unless each key starts its own)
            pending = false; lfo = kind::Lfo {}; lfo.on = true; lfo.hz = fmv::lfoHz(s.op.fm[fmv::LFS]);
            c.n = 0; kind::FM6_VINTAGE.start(mem(), c); on = true; loud = stands(b.hz, in(Level), in(Keys));
        }
        c.n = b.n;
        if (on) kind::FM6_VINTAGE.block(mem(), c);
        loudStep = (stands(b.hz, in(Level), in(Keys)) - loud) / float(std::max(1, b.n));
    }
    void end(const float* in, float* out) override {
        const float y = on ? kind::FM6_VINTAGE.tick(mem(), in[Phase]) : 0.f;
        if (!on) std::fill(taps, taps + fmv::OPS6, 0.f);
        loud += loudStep;
        out[0] = y * loud;
        for (int i = 0; i < fmv::OPS6; ++i) out[1 + i] = taps[i];
    }
    bool done() const override { return !on || kind::FM6_VINTAGE.done(mem()); }
};

std::unique_ptr<Unit> make(const Decl& d, const Json& c, double sr, std::string*) {
    auto u = std::make_unique<Sextant>(); u->decl = &d; u->sr = sr; u->made = read(c); u->reset(); return u;
}
In turn(const char* n, const char* tip) { return { n, "", -1, 1, 0, Rate::Control, Curve::Lin, tip }; }

} // namespace

const Decl& sextant() {
    static const Decl d = [] {
        Decl w { "sextant", "Six sines that bend one another. config: fm, alg, smooth: what its page has told it", {
            { "phase", "", -4, 4, 0, Rate::Audio, Curve::Lin, "A sound that bends the operators you hear, in turns" },
            turn("bright", "More of every operator that bends another, or less"), turn("feedback", "More of the one that bends itself, or less"),
            turn("metal", "Those that bend, out of tune with the key: 1 is an octave"), turn("time", "Every envelope longer, or shorter"),
            { "wheel", "", 0, 1, 0, Rate::Control, Curve::Lin, "Vibrato, up to a semitone either way" }, turn("level", "Louder, or softer"), turn("keys", "High keys louder than low ones, or softer: 1 is 6 dB an octave") },
            { { "sound" }, { "op1", "Operator 1 by itself" }, { "op2", "Operator 2 by itself" }, { "op3", "Operator 3 by itself" }, { "op4", "Operator 4 by itself" }, { "op5", "Operator 5 by itself" }, { "op6", "Operator 6 by itself" } }, {},
            { 6, 1, false, true }, Life::Note, make };
        w.shape = [](const Json& c) { return c["name"].str(""); };
        w.read = read;
        return w;
    }();
    return d;
}
S88_UNIT(sextant)

} // namespace unit
} // namespace s88
