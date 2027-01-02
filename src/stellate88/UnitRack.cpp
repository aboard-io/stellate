// A RACK IN A SLOT (docs/RACK-CUBE.md): a modular rack's voice (a design's program: Micro.h, LIVE) as a unit, so a patch may
// have as many of them as it has room for, each running whole, a sample at a time, a note a machine. Its IN is what the
// patch sends it, its KEY another sound (TRACK IN), x, y and z the point in its cube, 1 to 12 the instrument's knobs. What
// it is patched to outside itself, a string's bow or a reed's breath, goes by its eight SENDs and comes back by its eight
// RECVs (Micro: BSEND, BRECV), which are cables like any other.
//
// config: { prog: the program, gain, juice, set: [KNOB 2, 3, 4], cube: 1 when they are its point, scale: its pitches a bit each, key,
//           hand: { a, d, s, r (ms, and % for s), vel }, twin: which of the rack's instruments it is, 0 the first }
// HAND: an instrument of a rack that has others beside it (os/core/rack-whole.js) is held and struck as an operator holds and strikes
// a rack that is a sound by itself, to the sample (Synth.cpp, envStep and opLv): its envelope over the rack's, and how far a soft key is quieter
// A knob turned is the same program with other numbers in it: the slot is the same slot (Decl::shape), and each voice takes
// them as it plays (Machine::retune).
#include "Unit.h"
#include "Maths.h"
#include "Micro.h"
#include "Juice.h"
#include <cmath>

namespace s88 {
namespace unit {
namespace {

struct Config { mc::Prog prog; float gain = 1, juice = 0, set[3] = { 50, 50, 50 }; bool cube = false; int scale = 0xFFF, key = 0; bool hand = false; uint32_t twin = 0; float a = 1, d = 400, s = 100, r = 300, vel = 50; };
std::shared_ptr<const Config> readConfig(const Json& j) {
    auto c = std::make_shared<Config>();
    c->prog = mc::fromJson(j["prog"]);
    const double g = j["gain"].num(1); c->gain = std::isfinite(g) ? float(std::min(1000.0, std::max(0.0, g))) : 1.f;
    c->juice = std::min(100.f, std::max(0.f, float(j["juice"].num(0)))) / 100;
    for (size_t i = 0; i < 3; ++i) c->set[i] = float(j["set"][i].num(50));
    c->cube = j["cube"].integer(0) != 0;
    if (const Json& h = j["hand"]; h.isObject()) {
        const auto in = [&](const char* k, double def, double hi) { const double v = h[k].num(def); return float(std::isfinite(v) ? std::min(hi, std::max(0.0, v)) : def); };
        c->hand = true; c->twin = uint32_t(std::max(0, j["twin"].integer(0))); c->a = in("a", 1, 60000); c->d = in("d", 400, 60000); c->s = in("s", 100, 100); c->r = in("r", 300, 60000); c->vel = in("vel", 50, 100);
    }
    c->scale = j["scale"].integer(0xFFF); c->key = j["key"].integer(0);
    return c;
}

struct Rack : Unit {
    enum { InA, Key, Tune, X, Y, Z_, K1, A1 = K1 + 12, inputs = A1 + 8 };
    mc::Machine m; Juice juice, juiceR; std::shared_ptr<const Config> made;
    NoteOn on; bool pending = false, bound = false, wide = false, apart = false; // (wide: its program has a right side; apart: it has differed from the left)
    double ph = 0, inc = 0; float gain = 1, loud = -1, shape = 0, set[3] = {}, x[2] = {}, y[2] = {}; int quiet = 0;
    int stage = 0; float env = 0, lv = 1, lv0 = 1; bool hand = false; int at = 0, span = 16; // (hand: 1 it opens, 2 it settles, 4 it is let go, 0 it is over)
    void reset() override { pending = false; bound = false; ph = 0; quiet = 0; x[0] = x[1] = y[0] = y[1] = 0; stage = 0; env = lv = lv0 = 0; hand = false; }
    void start(const NoteOn& n) override { on = n; pending = true; quiet = 0; }
    void control(const Block& b) override {
        const Config& c = b.data ? *static_cast<const Config*>(b.data) : *made;
        const bool fresh = !bound || (pending && !on.slur);
        wide = c.prog.wide;
        if (fresh) { loud = -1; apart = false; bound = m.bindLive(c.prog, sr); m.setVoice(c.hand && on.circuit ? on.circuit ^ c.twin * 2654435761u : on.seed); ph = 0; juice.reset(); } else if (b.data) m.retune(c.prog);
        if (pending) { if (fresh) { env = 0; lv = -1; } if (!on.slur || !stage || stage == 4) stage = 1; }
        pending = false; const float hit = Juice::touch(b.vel); juice.set(c.juice, float(sr), hit); if (apart) juiceR.set(c.juice, float(sr), hit); m.setJuice(juice.amount(), sr, hit);
        gain = c.gain; shape = b.in[X] * 100;
        for (int i = 0; i < 3; ++i) set[i] = c.set[i];
        m.setScale(c.scale, c.key);
        m.setNote(b.held ? 1 : 0, b.vel);
        inc = std::min(.5, std::max(1e-9, b.hz * s88m::exp2(b.in[Tune] / 12.0) / sr));
        m.setRate(1 / inc);
        float k[12]; for (int i = 0; i < 12; ++i) k[i] = b.in[K1 + i] * 100;
        const float yz[2] = { b.in[Y], b.in[Z_] };
        hand = c.hand; if (hand) hold(c, b);
        m.setLive(k, c.cube ? yz : nullptr, b.song.bpm, b.song.beat * 4, b.song.step * 4, b.song.running);
    }
    void hold(const Config& c, const Block& b) {
        if (!b.held && stage && stage < 4) stage = 4;
        if (stage == 1) { env += float(b.n / std::max(1.0, c.a * sr / 1000)); if (env >= 1) { env = 1; stage = 2; } }
        else if (stage == 2) env += (c.s / 100 - env) * float(1 - s88m::exp(-4.6 * b.n / std::max(1.0, c.d * sr / 1000)));
        else if (stage == 4) { env -= env * float(1 - s88m::exp(-4.6 * b.n / std::max(1.0, c.r * sr / 1000))); if (env < 2e-4f) { env = 0; stage = 0; } }
        const float was = lv; lv = env * (1 - c.vel / 100 * (1 - b.vel)); lv0 = was < 0 ? lv : was; at = 0; span = std::max(1, b.n);
    }
    void end(const float* in, float* out) override {
        ph += inc; ph -= std::floor(ph);
        double place = ph + double(in[InA]); place -= std::floor(place);
        const float p[mc::NKNOB] = { shape, set[0], set[1], set[2], 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50 }, w = float(place);
        for (int i = 0; i < 8; ++i) m.auxIn[i] = in[A1 + i];
        float o[2] = {};
        m.liveSide(in + Key); // (a sample a call: always this one)
        m.run(&w, &w, o, o + 1, 1, p, 120, 0, 0);
        if (m.prog().aux) for (int i = 0; i < 8; ++i) if (std::isfinite(m.auxOut[8 + i])) o[i & 1] += m.auxOut[8 + i]; // (its AUX OUTs: a patch has no groups to send them to)
        // as loud as its print, its average let go (a 5 Hz high-pass), as a rack is played by an operator
        loud = loud < 0 ? gain : loud + (gain - loud) * .0008f;
        if (wide && !apart && o[1] != o[0]) { apart = true; juiceR = juice; x[1] = x[0]; y[1] = y[0]; }
        const float a = juice.tick(std::isfinite(o[0]) ? std::min(4.f, std::max(-4.f, o[0] * loud)) : 0.f);
        const float h = a - x[0] + y[0] * float(1 - 2 * 3.14159265 * 5 / sr);
        x[0] = a; y[0] = std::fabs(h) < 1e-20f ? 0.f : h;
        out[0] = out[1] = y[0];
        if (apart) {
            const float ar = juiceR.tick(std::isfinite(o[1]) ? std::min(4.f, std::max(-4.f, o[1] * loud)) : 0.f);
            const float hr = ar - x[1] + y[1] * float(1 - 2 * 3.14159265 * 5 / sr);
            x[1] = ar; y[1] = std::fabs(hr) < 1e-20f ? 0.f : hr;
            out[1] = y[1];
        }
        if (hand) { const float g = lv0 + (lv - lv0) * std::min(1.f, float(++at) / float(span)); out[0] *= g; out[1] *= g; }
        for (int i = 0; i < 8; ++i) out[2 + i] = std::isfinite(m.auxOut[i]) ? std::min(32.f, std::max(-32.f, m.auxOut[i])) : 0.f;
        quiet = (hand && !stage && lv <= 0) || std::max(std::fabs(y[0]), std::fabs(apart ? y[1] : y[0])) < 3e-5f ? quiet + 1 : 0;
    }
    void setLook(RackLook* l) override { m.setLook(l); }
    bool done() const override { return !bound || (hand && !stage && lv <= 0) || quiet > int(.1 * sr); }
};

std::unique_ptr<Unit> make(const Decl& d, const Json& config, double sr, std::string* why) {
    auto u = std::make_unique<Rack>();
    u->decl = &d; u->sr = sr; u->made = readConfig(config);
    if (!mc::liveOk(u->made->prog)) { if (why) *why = u->made->prog.ok ? "the rack is longer than a voice runs" : "the rack does not run: " + u->made->prog.error; return nullptr; }
    u->m.reserveLive(sr); u->reset();
    return u;
}
Decl declare() {
    Decl d { "rack", "A modular rack, a voice of it. config: its program", {}, {}, {}, { 6, 1, false }, Life::Note, make };
    auto in = [&](const char* n, const char* unit, float lo, float hi, Rate r, const char* tip) { d.in.push_back({ n, unit, lo, hi, 0, r, Curve::Lin, tip }); };
    in("in", "", -1, 1, Rate::Audio, "What its IN hears"); in("key", "", -1, 1, Rate::Audio, "What its TRACK IN hears");
    in("tune", "semitones", -48, 48, Rate::Control, "From the note");
    in("x", "", 0, 1, Rate::Control, "Its SHAPE, or where it is in its cube"); in("y", "", 0, 1, Rate::Control, "Where it is in its cube"); in("z", "", 0, 1, Rate::Control, "Where it is in its cube");
    static const char* const K[12] = { "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12" };
    for (const char* k : K) in(k, "", 0, 1, Rate::Control, "The instrument's knob of that number");
    static const char* const A[8] = { "in.1", "in.2", "in.3", "in.4", "in.5", "in.6", "in.7", "in.8" };
    for (const char* a : A) in(a, "", -1, 1, Rate::Audio, "What its RECEIVE of that number hears");
    d.out.push_back({ "sound", "The rack" }); d.out.push_back({ "other", "Its right side" });
    static const char* const S[8] = { "out.1", "out.2", "out.3", "out.4", "out.5", "out.6", "out.7", "out.8" };
    for (const char* s : S) d.out.push_back({ s, "What its SEND of that number says" });
    d.shape = [](const Json& c) { return std::to_string(mc::shapeOf(mc::fromJson(c["prog"]))); };
    d.read = [](const Json& c) -> std::shared_ptr<const void> { return readConfig(c); };
    d.regates = true;
    return d;
}

} // namespace

const Decl& rack() { static const Decl d = declare(); return d; }
S88_UNIT(rack)

} // namespace unit
} // namespace s88
