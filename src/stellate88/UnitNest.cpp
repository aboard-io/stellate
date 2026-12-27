// A PATCH IN A SLOT: a whole graph as one unit (Graph.h), to a set depth. Its config is the patch, or a cube of them; what
// is cabled to its `in` is the inner patch's "in.audio", and x, y and z are its "knob.x" .. (and its place, in a cube
// whose paths start from them). A rack in a slot is the same shape of unit: docs/MODELLER-GUIDE.md says what it needs.
#include "Graph.h"
#include "Maths.h"

namespace s88 {
namespace unit {
namespace {

struct Nest : Unit {
    enum { InA, Tune, X, Y, Z_ };
    graph::Program P; graph::Numbers N; graph::Runtime run; Expr rest;
    NoteOn on; bool pending = false; uint64_t now = 0;
    graph::Context ctx;
    void reset() override { run.reset(); pending = false; now = 0; }
    void start(const NoteOn& n) override { on = n; pending = true; }
    void control(const Block& b) override {
        ctx.num = &N; ctx.expr = b.expr; ctx.hz = b.hz * s88m::exp2(b.in[Tune] / 12.0); ctx.key = on.key; ctx.vel = b.vel; ctx.held = b.held; ctx.over = b.over; ctx.n = b.n; ctx.song = b.song; ctx.now = now;
        for (int i = 0; i < 3; ++i) ctx.knob[i] = b.in[X + i];
        if (pending) { pending = false; NoteOn n = on; n.hz = ctx.hz; run.start(n, ctx); }
        run.control(ctx); now += uint64_t(b.n);
    }
    void end(const float* in, float* out) override { run.tick(in[InA], out[0], out[1]); }
    double energy() const override { return run.energy(); }
    double work() const override { return run.work(); }
    double lost() const override { return run.lost(); }
    bool done() const override { return run.done(); }
};
thread_local int depth = 0;

std::unique_ptr<Unit> make(const Decl& d, const Json& config, double sr, std::string* why) {
    if (depth >= graph::maxDepth) { if (why) *why = "patches are nested more than " + std::to_string(graph::maxDepth) + " deep"; return nullptr; }
    struct Deeper { Deeper() { ++depth; } ~Deeper() { --depth; } } deeper;
    auto u = std::make_unique<Nest>();
    u->decl = &d; u->sr = sr;
    graph::Cube c;
    if (!graph::Cube::read(config, c, why) || !graph::compile(c, u->P, u->N, why)) return nullptr;
    if (u->P.anyShared) { if (why) *why = "a patch in a slot cannot hold a unit of the instrument's; put it in the outer patch"; return nullptr; }
    if (!u->run.build(u->P, sr, false, why)) return nullptr;
    u->reset();
    return u;
}

} // namespace

const Decl& nest() {
    static const Decl d { "nest", "Another patch, whole. config: the patch",
        { { "in", "", -1, 1, 0, Rate::Audio, Curve::Lin, "Its in.audio" }, { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "x", "", 0, 1, 0, Rate::Control, Curve::Lin, "Its knob.x" }, { "y", "", 0, 1, 0, Rate::Control, Curve::Lin, "Its knob.y" }, { "z", "", 0, 1, 0, Rate::Control, Curve::Lin, "Its knob.z" } },
        { { "sound", "Its left side" }, { "other", "Its right" } }, {}, { 8, 1, false }, Life::Note, make };
    return d;
}

S88_UNIT(nest)

} // namespace unit
} // namespace s88
