// The wind chimes (ui/table/things/chimes). In C++ and not in SPL because the wooden clapper swings and is thrown back between six
// tubes that swing as well, and each time they meet a bank of modes is struck (ModeBank.h).
//
//   the wind    comes from whatever blows on the table (World::wind), and from a window as far open as BREEZE says. It pulls the
//               sail under the clapper along, and shakes it from side to side with the eddies that come off it
//   the clapper hangs on a cord in the middle. How fast it meets a tube is how hard it strikes; both are thrown back
//   a tube      is free at both ends and hangs where its first mode stands still. Its modes are those of such a bar: 1, 2.76, 5.40,
//               8.93 and three more. The clapper is at one height and the tubes are not of one length, so each is struck at another part of
//               itself and has its own voice. No tube is quite round: each mode is two, and they beat
#pragma once
#include "World.h"
#include "Press.h"

namespace s88 {
namespace tabletop {

class Chimes : public Thing {
    using D = dials::chimes;
    static constexpr int MANY = 6, PARTS = 7, EACH = PARTS * 2, WOOD = 4;
    static constexpr float RING = 6.4f, TUBE = 1.1f, PUCK = 2.5f; // cm (look.js has them too)
    static constexpr int STANDS[MANY] = { 2, 0, 4, 5, 1, 3 };     // at which place in the ring each hangs: long and short by turns
    static constexpr float PULL = 42, HANGS = 20;                 // 1/s2: what brings the clapper back, and a tube
    static constexpr float SAIL = 1.15f, GRAMS = 70, HEAVY = 190;
    struct Body {
        float x = 0, y = 0, vx = 0, vy = 0;    // the clapper, off the middle
        float s[MANY] = {}, v[MANY] = {};      // each tube, pushed outwards
        float air = 0, wet = 0, eddy = 0, hit = 0;
        uint32_t blows = 0;
    } b;
    struct Due { int at = -1, tube = 0; float force = 0; uint32_t n = 0; } due[8];
    unit::ModeBank brass;
    Press<EACH> press[2]; // (it can be on two of them at once)
    float heard[MANY * EACH] = {}; int turnsTo = 0;
    float tuned[MANY] = {}, ring = -1, loud = 0;
    int lasted = STEP;
    bool sounding = false;

    static float noteOf(const World& w, int k) { return w.tuned(k, int(w.dial(D::TUNED)), int(w.dial(D::DEGREE)), int(w.dial(D::OCTAVE))); }
    static constexpr double AT[PARTS] = { 1, 2.7565, 5.4039, 8.9330, 13.3443, 18.6379, 24.8135 };
    // how long a brass tube of this note is, 22 mm across: twice as long is two octaves lower. look.js draws it so
    static float longOf(float hz) { return 42 * std::sqrt(523.25f / hz); }
    // how far a bar that is free at both ends moves in its mode k at a place along it, 0..1
    static float moves(int k, double at) {
        const double b = k == 0 ? 4.73004074 : k == 1 ? 7.85320462 : (k + 1.5) * 3.141592653589793, x = b * at;
        const double c = (std::cosh(b) - std::cos(b)) / (std::sinh(b) - std::sin(b));
        return float((std::cosh(x) + std::cos(x) - c * (std::sinh(x) + std::sin(x))) * 0.5);
    }
    using Thing::face;
    void face(const World& w, int k) {
        const float side = 0.45f * s88m::sin((float(STANDS[k]) + 0.5f) / MANY * 6.2831853f); // (each is heard from where it hangs)
        const float a = 0.8f * w.drift(uint32_t(20000 + k * 700), double(w.now) * STEP / w.sr * (0.31 + 0.06 * k)), one = 1 - 0.5f * a, two = 1 + 0.8f * a;
        for (int j = 0; j < EACH; ++j) { const int i = k * EACH + j; brass.op[0][i] = heard[i] * (j & 1 ? two : one); brass.op[1][i] = brass.op[0][i] * side; }
    }
    void shape(World& w) {
        const float want = w.dial(D::RING) * 0.01f;
        const bool all = want != ring;
        ring = want;
        const double longer = double(s88m::pow(16.f, ring - 0.5f));
        for (int k = 0; k < MANY; ++k) {
            const float note = noteOf(w, k);
            if (!all && note == tuned[k]) continue;
            tuned[k] = note;
            const double hz = World::hertz(note);
            for (int j = 0; j < EACH; ++j) {
                const int i = k * EACH + j, m = j / 2;
                const double apart = (0.35 + 0.9 * World::some(uint32_t(i / 2) * 91u + 5u)) * (1 + 0.5 * m), f = hz * AT[m] + (j & 1 ? apart : 0), high = f / 4500;
                const float g = brass.mode(i, f, (0.32 + f / 1400 + high * high) / longer);
                heard[i] = g * (j & 1 ? 0.62f : 1.f) * float(f / std::sqrt(f * f + 900. * 900.)); // (a thin tube hardly moves the air with its lowest)
            }
            face(w, k);
        }
        // (a tube turns on its cord, slowly, and shows now one side of its swing and now the other: one of them at each step)
        if (!all) face(w, turnsTo = (turnsTo + 1) % MANY);
        // (the clapper itself, a turned piece of lime wood)
        static constexpr double KNOCK[WOOD] = { 412, 655, 1040, 1710 };
        for (int j = 0; j < WOOD; ++j) brass.op[0][MANY * EACH + j] = brass.mode(MANY * EACH + j, KNOCK[j], 55 + 0.05 * KNOCK[j]) * 0.5f;
    }
    void strike(World& w, const Due& q) {
        const auto some = [&](uint32_t k) { return World::some(q.n * 31u + k * 977u) * 2 - 1; };
        const float hz = float(World::hertz(tuned[q.tube])), length = longOf(hz);
        // where it is struck: the clapper hangs 24 cm under what the tubes hang from, and jumps about a little
        const double at = std::clamp(double((24.f + 2.2f * some(1)) / length), 0.05, 0.95);
        const float hard = w.dial(D::HARD) * 0.01f, glance = World::some(q.n * 31u + 7u), // (one that only glances off is dull)
            corner = 520 * s88m::pow(12.f, 0.62f * hard + 0.14f * q.force) * s88m::pow(2.f, 0.9f * some(3) - 1.6f * glance * glance);
        // (the wood lies on it for a moment, longer when it is soft or comes slowly)
        const int from = q.tube * EACH;
        Press<EACH>& on = press[press[0].left > 0 && press[0].from != from ? 1 : 0];
        float* kick = on.start(brass, from, from + EACH, 1.5 / corner, w.sr);
        for (int j = 0; j < EACH; ++j) {
            const int i = from + j, m = j / 2;
            brass.p[i] *= 0.8f; brass.q[i] *= 0.8f;
            kick[j] = q.force * moves(m, at) * (1 + 0.45f * some(uint32_t(j) + 9)) * (1.15f - 0.35f * glance);
        }
        for (int j = 0; j < WOOD; ++j) brass.q[MANY * EACH + j] += q.force * (0.35f + 0.3f * hard) * (1 + 0.4f * some(uint32_t(j) + 40)) / (1 + float(j) * (1.2f - hard));
    }
    void meet(World& w, int tube, float force, int at = 0) {
        force = std::clamp(force, 0.f, 1.f);
        ++b.blows;
        b.hit = std::max(b.hit, force);
        w.hit(int(noteOf(w, tube) + 0.5f), force, float(at));
        if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, tube, force, b.blows * 2654435761u + w.seed }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { brass.prepare(MANY * EACH + WOOD, rate); reset(); }
    void reset() override { brass.rest(); for (auto& p : press) p.rest(); turnsTo = 0; brass.count(MANY * EACH + WOOD); for (float& t : tuned) t = -99; for (Due& q : due) q = {}; ring = -1; loud = 0; lasted = STEP; sounding = false; }
    void begin(World&) override { b = Body(); }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr);
        const double t = double(w.now) * STEP / w.sr;
        // ---- the air at the sail
        const float open = w.dial(D::BREEZE) * 0.01f;
        Vec u = w.wind({ w.me().x, w.me().y, 18 }, w.self);
        if (open > 0) { // (a window: it comes in gusts, with nothing between them, and never quite from the same side)
            const float gust = std::max(0.f, 0.56f + 0.55f * w.drift(5, t * 0.43) + 0.34f * w.drift(205, t * 0.97)), from = 4.5f * w.drift(405, t * 0.09);
            const float blow = 900 * open * (0.5f + 0.5f * open) * gust;
            u = u + Vec { blow * s88m::cos(from), blow * s88m::sin(from), 0 };
        }
        const float swift = std::min(600.f, std::sqrt(u.x * u.x + u.y * u.y));
        b.air += (swift - b.air) * std::min(1.f, dt * 6); World::settle(b.air);
        b.eddy += dt * (0.7f + swift / 62);
        if (b.eddy > 4096) b.eddy -= 4096;
        const float shed = 0.70f * std::min(swift, 320.f), ex = shed * w.drift(1005, double(b.eddy)), ey = shed * w.drift(6005, double(b.eddy) + 0.5);
        const float turn = w.me().turn, c = s88m::cos(turn), s = s88m::sin(turn); // (all of its own movement is the way it stands)
        const float ux = u.x * c + u.y * s, uy = u.y * c - u.x * s, takes = SAIL / (1 + 1.5f * b.wet);
        const float shove = std::min(1.f, 78 / std::max(1.f, swift)); // (a sail that is lifted stands edge on, and takes no more. What it sheds still shakes it)
        float ax = takes * (ux * shove + ex - b.vx) - PULL * b.x - 0.12f * b.vx, ay = takes * (uy * shove + ey - b.vy) - PULL * b.y - 0.12f * b.vy;
        // ---- a hand on the sail
        const float hand = w.dial(D::HAND);
        if (std::fabs(hand) > 3) { ax += 1400 * (hand * 0.045f - b.x) - 60 * b.vx; ay += 1400 * -b.y - 60 * b.vy; }
        b.vx += ax * dt; b.vy += ay * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        // ---- it meets them
        for (int i = 0; i < MANY; ++i) {
            b.v[i] += (-HANGS * b.s[i] - 0.9f * b.v[i]) * dt;
            b.s[i] += b.v[i] * dt;
            const float a = (float(STANDS[i]) + 0.5f) / MANY * 6.2831853f, dx = s88m::cos(a), dy = s88m::sin(a);
            const float tx = dx * (RING + b.s[i]) - b.x, ty = dy * (RING + b.s[i]) - b.y, far = std::sqrt(tx * tx + ty * ty), in = TUBE + PUCK - far;
            if (in <= 0 || far <= 0) continue;
            const float nx = tx / far, ny = ty / far, along = nx * dx + ny * dy, near = b.vx * nx + b.vy * ny - b.v[i] * along;
            b.x -= nx * in * 0.7f; b.y -= ny * in * 0.7f; b.s[i] += in * 0.3f * along;
            if (near <= 0) continue;
            const float gives = 1.55f * near / (1 / GRAMS + along * along / HEAVY);
            b.vx -= nx * gives / GRAMS; b.vy -= ny * gives / GRAMS; b.v[i] += along * gives / HEAVY;
            if (near > 1.4f) meet(w, i, 1.5f * near / (52 + 0.75f * near) * (1 - 0.6f * std::min(1.f, b.wet)));
        }
        for (int i = 0; i < MANY; ++i) { World::settle(b.s[i]); World::settle(b.v[i]); }
        World::settle(b.x); World::settle(b.y); World::settle(b.vx); World::settle(b.vy);
        b.hit *= 1 - std::min(1.f, dt * 6); World::settle(b.hit);
        b.wet *= 1 - dt * 0.05f; World::settle(b.wet);
    }
    void transmitted(World& w, const Blow& q, float dv) override {
        const float at = .5f + w.me().local(q.at).y/w.me().kind->d;
        for (int i = 0; i < MANY; ++i) {
            const float d = at - (float(i)+.5f)/MANY;
            const float force = dv*(.25f+.75f/(1+24*d*d));
            meet(w,i,.44f*force,int(q.when));
        }
    }
    void key(World& w, int note, float how) override {
        int best = 0; float off = 1e9f;
        for (int k = 0; k < MANY; ++k) { const float d = std::fabs(noteOf(w, k) - float(note)), e = std::fmod(d, 12.f), f = std::min(e, 12 - e) * 100 + d; if (f < off) { off = f; best = k; } }
        b.v[best] += 9 * how;
        meet(w, best, 0.15f + 0.8f * how);
    }
    void knocked(World& w, float how) override { // the stand shakes under them
        const float a = w.dice(uint32_t(w.now) * 3u) * 6.2831853f;
        b.vx += 34 * how * s88m::cos(a); b.vy += 34 * how * s88m::sin(a);
    }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.03f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0 || ring < 0) shape(w);
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 0.68f;
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) { strike(w, q); q.at = -1; }
            unit::Real nothing = 0;
            float v[2] = {};
            for (auto& p : press) p.tick(brass);
            brass.free(nullptr, 0);
            brass.step(&nothing, 1, v, 2, false);
            peak = std::max(peak, (std::fabs(v[0]) + std::fabs(v[1])) * gain);
            out.l[0][x] = (v[0] + v[1]) * gain;
            out.r[0][x] = (v[0] - v[1]) * gain;
        }
        loud = std::max(peak, loud * (1 - 0.0004f * float(n)));
        if (w.into + n >= w.span) brass.still();
        sounding = loud > 2e-6f || brass.energy() > 1e-9;
        if (!sounding) brass.rest();
    }
    bool quiet() const override {
        for (const Due& q : due) if (q.at >= 0) return false;
        return !sounding;
    }
    // the clapper off the middle; how far out each tube is; the wind; the last blow, dying; water
    int tell(float* to) const override { to[0] = b.x; to[1] = b.y; for (int k = 0; k < MANY; ++k) to[2 + k] = b.s[k]; to[8] = b.air; to[9] = b.hit; to[10] = b.wet; return 11; }
};

} // namespace tabletop
} // namespace s88
