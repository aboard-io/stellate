// SWARM (docs/WILD.md): up to sixteen insects that listen. Each has its own beat and pulls toward its neighbours' (Kuramoto's
// clocks), so they fall into step or fall out of it. They also hear whatever is cabled to HEAR: a drum sets them all
// off at once, and they drift apart again. Each flies, so it nears, passes and sinks in pitch.
#include "Unit.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {
constexpr double PI = 3.14159265358979323846;
struct Swarm : Unit {
    enum { Hear, Count, Tune, Apart, Wing, Chirp, Together, Startle, Fly };
    static constexpr int most = 16;
    struct Bug { double ph = 0, inc = 0, beat = 0; float own = 0, pace = 1, x = 0, v = 0, near_ = 1, amp = 0, pan = 0; } b[most];
    uint32_t rng = 1; int n = 8; float env = 0, wing = 0, chirp = 0, tie = 0, startle = 0, slow = 0, fast = 0, r = 0, vel = 1, loud = 0; double rate = 0, sumS = 0, sumC = 0; bool held = false;
    float bi() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return float(int32_t(rng)) * (1.f / 2147483648.f); }
    void reset() override { env = slow = fast = loud = 0; held = false; for (auto& q : b) q = Bug {}; }
    void start(const NoteOn& s) override {
        held = true; vel = s.vel; if (s.slur) return;
        rng = s.seed * 2654435761u | 1u; for (int i = 0; i < 4; ++i) bi();
        for (auto& q : b) { q.ph = .5 + .5 * bi(); q.beat = .5 + .5 * bi(); q.own = bi(); q.pace = 1 + .25f * bi(); q.x = 2 * bi(); q.v = bi(); q.pan = bi(); q.amp = 0; }
    }
    void control(const Block& c) override {
        held = c.held; const double dt = c.n / sr;
        n = std::min(most, std::max(1, int(c.in[Count] + .5f)));
        env += ((held ? vel : 0) - env) * float(1 - s88m::exp(-dt / (held ? .03 : .12)));
        wing = c.in[Wing]; chirp = c.in[Chirp] > .11f ? 1.f : 0.f; rate = c.in[Chirp] / sr; tie = c.in[Together]; startle = c.in[Startle];
        const double hz = c.hz * s88m::exp2(c.in[Tune] / 12.0); const float fly = c.in[Fly];
        // held together by a pull to the middle, stirred by chance: midges, not birds
        double ss = 0, cc = 0;
        for (int i = 0; i < n; ++i) {
            Bug& q = b[i];
            q.v += float((-3 * q.x + 9 * bi() - 1.2 * q.v) * dt * 6); q.x += float(q.v * dt * 1.5);
            const float far = 1 + fly * q.x * q.x * .8f;
            q.near_ = 1 / far;
            q.inc = std::min(.4, hz * s88m::exp2((q.own * c.in[Apart] - fly * .6 * q.v * q.x / far) / 12) / sr);
            const double a = q.beat * 2 * PI; ss += s88m::sin(float(a)); cc += s88m::cos(float(a));
        }
        sumS = ss / n; sumC = cc / n;
        r = std::min(.93f * wing, float(s88m::exp(-6.9 * hz / (.5 * sr))));
    }
    void begin(const float*) override {}
    void end(const float* in, float* out) override {
        const float h = std::min(4.f, std::fabs(in[Hear])); fast += (h - fast) * .02f; slow += (h - slow) * .0004f;
        const bool jump = startle > 0 && fast > .02f + 2.2f * slow; // (something has just happened)
        float L = 0, R = 0;
        for (int i = 0; i < n; ++i) {
            Bug& q = b[i];
            q.ph += q.inc; if (q.ph >= 1) q.ph -= 1;
            float open = 1;
            if (chirp > 0) {
                const float a = float(q.beat * 2 * PI), pull = float(sumS) * s88m::cos(a) - float(sumC) * s88m::sin(a);
                q.beat += rate * q.pace + double(tie * pull) * rate * 2.5;
                if (jump) q.beat += (1 - q.beat) * double(startle) * .004; // (it jumps to its next beat)
                q.beat -= std::floor(q.beat);
                open = q.beat < .35 ? 1.f : 0.f;
            }
            q.amp += (open - q.amp) * .006f;
            const float c = s88m::cos(float(q.ph * 2 * PI)), y = (c - r) / (1 - 2 * r * c + r * r) * (1 - r * r) * q.amp * q.near_;
            L += y * (1 - q.pan); R += y * (1 + q.pan);
        }
        const float g = env * .35f / std::sqrt(float(n)); out[0] = L * g; out[1] = R * g;
    }
    bool done() const override { return !held && env < 1e-4f; }
};
} // namespace

const Decl& swarm() {
    static const Decl d { "swarm", "Insects that listen: to each other, and to whatever they are given to hear",
        { { "hear", "", -1, 1, 0, Rate::Audio, Curve::Lin, "What can startle them" },
          { "count", "", 1, 16, 8, Rate::Control, Curve::Log, "How many" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "apart", "semitones", 0, 7, .5f, Rate::Control, Curve::Lin, "How far apart they sing" },
          { "wing", "", 0, 1, .5f, Rate::Control, Curve::Lin, "A hum to a rasp" },
          { "chirp", "Hz", .1f, 60, .1f, Rate::Control, Curve::Log, "Chirps a second. At the bottom, a drone" },
          { "together", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How hard they pull each other into step" },
          { "startle", "", 0, 1, 0, Rate::Control, Curve::Lin, "How far a sudden sound sets them all off" },
          { "fly", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How much they move about" } },
        { { "sound", "The swarm, one side" }, { "other", "The other side" } }, {}, { 6, 1, false }, Life::Note,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Swarm>(); u->decl = &decl; u->sr = sr; u->reset(); return u; } };
    return d;
}

S88_UNIT(swarm)

} // namespace unit
} // namespace s88
