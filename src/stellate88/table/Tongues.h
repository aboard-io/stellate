// The steel tongues (ui/table/things/tongues). In C++ and not in SPL because fingers, keys, balls, a knock and an arm on a belt all
// strike the same eight tongues, which ring into one another through one shell, in one bank of modes (ModeBank.h).
//
//   a tongue    is cut out of the shell on three sides and bends about the fourth. Its maker files it until its second and
//               third modes are an octave and a twelfth over the first, which is why it sounds like a bell that is in tune
//   the shell   is a bowl of air closed under them. It has its own few broad modes, and passes a little of each stroke to
//               every other tongue. Those near in pitch answer most
//   water       in it slops to and fro and drags what it reaches: all of it sinks a little, and wavers
#pragma once
#include "Board.h"
#include "Pins.h"

namespace s88 {
namespace tabletop {

class Tongues : public Thing {
    using D = dials::tongues;
    static constexpr int MANY = 8, EACH = 7;
    struct Body { float sweep = 0, belt = 0, rev = 0, wet = 0, slop = 0, shake = 0; double arm = 0; float hit[MANY] = {}; int blows = 0; } b;
    struct Due { int at = -1, tongue = 0; float force = 0, soft = 0; uint32_t n = 0; } due[16];
    unit::ModeBank steel;
    Board shell;
    float tuned[MANY] = {}, ring = -1, loud = 0, thud = 0;
    int lasted = STEP;
    bool sounding = false;
    double sr = 48000;

    static float noteOf(const World& w, int k) {
        return w.tuned(k, int(w.dial(D::TUNED)), int(w.dial(D::DEGREE)), int(w.dial(D::OCTAVE)));
    }
    void shape(World& w) {
        static constexpr double AT[EACH] = { 1, 2.003, 2.996, 5.43, 8.77, 1, 2.003 }, LOSS[EACH] = { 1, 1.5, 2.2, 4, 7, 1.25, 1.8 };
        static constexpr float OUT[EACH] = { 0.72f, 0.5f, 0.42f, 1.7f, 1.6f, 0.34f, 0.28f };
        const float want = w.dial(D::RING) * 0.01f, sink = 0.55f * b.wet * (1 + 0.45f * b.slop);
        const bool all = want != ring;
        ring = want;
        const double longer = double(s88m::pow(14.f, ring - 0.5f));
        for (int k = 0; k < MANY; ++k) {
            const float note = noteOf(w, k) - sink * (1 + 0.1f * float(k));
            if (!all && std::fabs(note - tuned[k]) < 0.004f) continue;
            tuned[k] = note;
            const double hz = World::hertz(note);
            for (int j = 0; j < EACH; ++j) {
                const int i = k * EACH + j;
                // (the shell under it is no more even than any other, so its two lowest are each two, a little apart, and beat)
                const double f = hz * AT[j] * (j ? 1 + 0.004 * (World::some(uint32_t(i) * 37u + 3u) - 0.5) : 1) + (j > 4 ? (0.5 + 1.1 * World::some(uint32_t(i) * 91u)) * (j - 4) : 0.0);
                const float g = steel.mode(i, f, (1.25 + 0.0014 * f) * LOSS[j] / longer * (1 + 5 * double(b.wet)));
                steel.b[0][i] = 0;
                steel.op[0][i] = g * OUT[j];
                steel.oq[0][i] = 0;
            }
        }
    }
    void strike(const Due& q) {
        const auto some = [&](uint32_t k) { return World::some(q.n * 31u + k * 977u) * 2 - 1; };
        const float where = 0.5f + 0.5f * some(50); // (along the tongue: near its tip the first mode has the most of it)
        for (int j = 0; j < EACH; ++j) {
            const int i = q.tongue * EACH + j;
            steel.p[i] *= 0.45f; steel.q[i] *= 0.45f;
            const float hard = std::clamp(q.soft + 0.75f * (q.force - 0.5f) + 0.12f * some(60), 0.f, 1.f); // (a finger that comes down fast is a harder one)
            const int m = j > 4 ? j - 5 : j;
            const float high = float(m) * (0.72f - 0.6f * hard), size = s88m::exp(-high) * (m == 1 ? 0.55f + 0.7f * where : m == 2 ? 0.9f - 0.6f * where : 1.f);
            steel.q[i] += q.force * size * (1 + (j ? 0.35f : 0.07f) * some(uint32_t(j)));
            // the rest of them, through the shell
            for (int k = 0; k < MANY; ++k) if (k != q.tongue) {
                const float far = std::fabs(tuned[k] - tuned[q.tongue]), near = m < 2 ? 0.055f / (1 + 0.12f * std::fabs(far - 12) + 0.03f * far) : 0.01f;
                steel.p[k * EACH + j] += q.force * near * some(uint32_t(k * 9 + j) + 100);
            }
        }
        thud += q.force * (0.8f + 0.9f * q.force) * (0.7f + 0.6f * q.soft) * (1 + 0.35f * some(77));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; steel.prepare(MANY * EACH, rate); shell.prepare(rate, 168, 1.115, 26, 4000); reset(); }
    void reset() override { steel.rest(); shell.rest(); steel.count(MANY * EACH); for (float& t : tuned) t = -99; for (Due& q : due) q = {}; ring = -1; loud = thud = 0; lasted = STEP; sounding = false; }
    void begin(World& w) override { b = Body(); b.sweep = w.dial(D::SWEEP); }
    void seam(World&) override { b.wet = 0; }

    void blow(World& w, int tongue, float force, float soft, uint32_t n, int at = 0) {
        force = std::clamp(force, 0.02f, 1.f);
        b.hit[tongue] = std::max(b.hit[tongue], force);
        ++b.blows;
        w.hit(int(noteOf(w, tongue) + 0.5f), force, float(at));
        if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, tongue, force, soft, n * 2654435761u + uint32_t(b.blows) }; return; }
    }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr), soft = w.dial(D::HARD) * 0.01f;
        for (float& h : b.hit) h *= 1 - std::min(1.f, dt * 5);
        b.shake *= 1 - std::min(1.f, dt * 8); World::settle(b.shake);
        b.wet *= 1 - dt * 0.03f; World::settle(b.wet);
        b.slop = b.wet > 0.002f ? s88m::sin(float(std::fmod(double(w.now) * STEP / w.sr * 1.4, 1.0)) * 6.2831853f) : 0;
        // a finger drawn across them, one after the other
        const float to = w.dial(D::SWEEP);
        const int from = int(std::floor(b.sweep / 100 * MANY)), now = int(std::floor(to / 100 * MANY));
        if (from != now) {
            const float quick = std::min(1.f, std::fabs(to - b.sweep) / dt / 700);
            const int k = std::clamp(now > from ? now : now + 0, 0, MANY - 1);
            blow(w, k, 0.35f + 0.6f * std::sqrt(quick), soft, uint32_t(k) * 131u);
        }
        b.sweep = to;
        // the arm on the belt: so many fingers on it, not evenly set
        b.rev += (b.belt - b.rev) * std::min(1.f, dt * 30); World::settle(b.rev);
        const double was = b.arm;
        b.arm += double(b.belt) * dt;
        b.belt = 0;
        const int fingers = int(w.dial(D::ARMS));
        static constexpr int SET[3] = { 0, 3, 5 };
        for (int f = 0; f < fingers; ++f) {
            const double p = was * MANY + SET[f], q = b.arm * MANY + SET[f];
            const double cell = q >= p ? std::floor(q - 1e-6) : std::floor(p - 1e-6);
            if (std::floor(p - 1e-6) == std::floor(q - 1e-6)) continue;
            const int k = int(((int64_t(cell) % MANY) + MANY) % MANY);
            const double at = q > p ? (cell - p) / (q - p) : 0;
            const uint32_t n = uint32_t(int64_t(cell)) * 17u + uint32_t(f);
            blow(w, k, (f ? 0.42f : 0.62f) * (0.55f + 0.8f * World::some(n + w.seed)), soft, n, int(std::clamp(at, 0., 0.99) * w.span));
        }
    }
    void key(World& w, int note, float how) override {
        int best = 0; float off = 1e9f;
        for (int k = 0; k < MANY; ++k) { const float d = std::fmod(std::fabs(noteOf(w, k) - float(note)), 12.f), e = std::min(d, 12 - d) * 100 + std::fabs(noteOf(w, k) - float(note)); if (e < off) { off = e; best = k; } }
        blow(w, best, 0.25f + 0.75f * how, w.dial(D::HARD) * 0.01f, uint32_t(note) * 7u);
    }
    bool spot(const World& w, int me, int note, Vec& at) const override { // (the tongue that has it, or the nearest: half way out)
        const Put& p = w.put[me];
        const int from = int(p.dial[D::DEGREE]), oct = int(p.dial[D::OCTAVE]), how = int(p.dial[D::TUNED]);
        int best = 0; float off = 1e9f;
        for (int k = 0; k < MANY; ++k) if (const float d = std::fabs(w.tuned(k, how, from, oct) - float(note)); d < off) { off = d; best = k; }
        const float a = p.turn + float(best) / MANY * 6.2831853f, r = p.kind->w * 0.3f;
        at = { p.x + s88m::cos(a) * r, p.y + s88m::sin(a) * r, 0 };
        return true;
    }
    bool meets(World& w, Loose& q) override { // a ball comes down on one of them. The shell sends it off again by itself
        const float hard = -(q.v.z);
        if (q.at.z > 6 && hard > 25) {
            const Vec p = w.me().local(q.at);
            const double a = std::atan2(double(p.y), double(p.x)) / 6.283185307 * MANY;
            blow(w, int(std::floor(a + 0.5) + MANY) % MANY, std::min(1.f, hard / 260 * std::sqrt(q.grams / 5)), 0.85f, uint32_t(b.blows) * 11u);
        }
        return false;
    }
    void transmitted(World& w, const Blow&, float dv) override { knocked(w,dv); }
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        if (how > 0.06f) blow(w, int(World::some(uint32_t(w.now) * 3u + w.seed) * 7.99f), how * 0.6f, 0.2f, uint32_t(w.now));
    }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.02f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0 || ring < 0) shape(w);
        const float level = w.dial(D::LEVEL) * 0.01f, box = w.dial(D::SHELL) * 0.01f, gain = level * level * 0.55f;
        const float knock = 120 * float(sr / 48000); // (a blow of one sample is as much at any rate)
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) { strike(q); q.at = -1; }
            unit::Real nothing = 0;
            float v = 0;
            steel.free(nullptr, 0);
            steel.step(&nothing, 1, &v, 1, false);
            const float air = shell.tick(v * 0.55f + thud * knock);
            thud = 0;
            v = (v * (1 - 0.35f * box) + air * box * 1.1f) * gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0008f * float(n)));
        if (w.into + n >= w.span) { steel.still(); shell.still(); }
        sounding = loud > 2e-6f;
        if (!sounding) { steel.rest(); shell.rest(); }
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return !sounding && std::fabs(b.rev) < 1e-4f && std::fabs(b.belt) < 1e-6f && b.wet < 0.002f; }
    // each tongue's last blow, dying; where the arm is, in turns, and how fast it goes; water, and which way it slops
    int tell(float* to) const override { for (int k = 0; k < MANY; ++k) to[k] = b.hit[k]; to[8] = float(b.arm - std::floor(b.arm)); to[9] = b.rev; to[10] = b.wet; to[11] = b.slop * b.wet; return 12; }
};

} // namespace tabletop
} // namespace s88
