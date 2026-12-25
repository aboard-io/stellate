// CROWD (docs/WILD.md): up to twenty-four people who can be told apart, in four knots that each say the word in their own
// time, and the roar of the thousands behind them. Its port is the air in front of it, so a crowd can ring a piano and
// be leaned on by it. The roar's octaves and how much each heaves are the middle of recorded cheering (tools/wild/crowds.mjs).
#include "Unit.h"
#include "Maths.h"
#include "WildWords.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {
using s88::wild::WORDS; using s88::wild::nWords; using s88::wild::Word;
constexpr double PI = 3.14159265358979323846;
struct Dice { uint32_t s = 1; float uni() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return float(s >> 8) * (1.f / 16777216.f); } float bi() { return 2 * uni() - 1; } };
struct Ring { // a band-pass, trapezoidal: moved at any speed, it makes nothing
    float g = .1f, k = 1, a = 0, b = 0;
    void set(double hz, double wide, double sr) { const double f = std::min(.44 * sr, std::max(20.0, hz)); g = float(tanPi(f / sr)); k = float(std::max(.02, wide / f)); }
    float run(float x) { const float hp = (x - (k + g) * a - b) / (1 + g * (g + k)), bp = a + g * hp, lp = b + g * bp; a = bp + g * hp; b = lp + g * bp; return bp * k; }
    void still() { if (!(std::fabs(a) < 1e6f) || !(std::fabs(b) < 1e6f)) a = b = 0; if (std::fabs(a) < 1e-15f) a = 0; if (std::fabs(b) < 1e-15f) b = 0; }
};

struct Crowd : Unit {
    enum { Shout, People, Spread, Vowel, Rough, Swell, Say, Together, Roar, Heave };
    static constexpr int most = 24, knots = 4, bands = 6;
    static constexpr double Y0 = 1e-3; // m^3/s/Pa: the air over about half a square metre of mouths
    struct Throat { double ph = 0, inc = 0; float gain = 0, who = 0, drift = 0, cyc = 1, x = .6f; };
    struct Knot { float F[3] = { 640, 1190, 2390 }, voice = 0, at = 0, wait = 0, late = 0, size = 1; int word = 0, part = 0; Ring r[5]; float air = 0; };
    Throat t[most]; Knot q[knots]; Ring bed[bands][2]; float swell[bands] = {}, swellTo[bands] = {}, lvl[bands] = {};
    Dice d; int n = 12; float env = 0, to = 0, hush = 0, roar = 0, oq = .5f, map = 3, dull = .5f; double age = 0, src = 0, heat = 0, es = 0; float side = 0, lp[2][2] = {}; bool held = false;
    double nominalY(int) const override { return Y0; }
    void reset() override {
        age = src = heat = es = 0; env = to = side = 0; for (auto& e : lp) e[0] = e[1] = 0; effort[0] = 0; line[0] = { 0, Y0 };
        for (auto& k : q) { k.voice = k.air = 0; for (auto& r : k.r) r.a = r.b = 0; }
        for (auto& b : bed) for (auto& r : b) r.a = r.b = 0;
    }
    void say(Knot& k, int word, float wait) { k.word = std::min(nWords - 1, std::max(0, word)); k.part = 0; k.at = 0; k.wait = wait; }
    bool fresh = false;
    void start(const NoteOn& s) override {
        to = s.vel; if (s.slur) return;
        d.s = s.seed * 2654435761u | 1u; for (int i = 0; i < 4; ++i) d.uni();
        age = 0; fresh = true;
        for (auto& v : t) { v.ph = d.uni(); v.gain = .55f + .45f * d.uni(); v.who = d.bi(); v.drift = d.bi(); v.x = .3f + .4f * d.uni(); v.cyc = 1; }
        for (auto& k : q) { k.late = d.uni(); k.size = 1 + .22f * d.bi(); k.part = 0; }
    }
    void control(const Block& c) override {
        const double dt = c.n / sr;
        held = c.held; if (!held) to = 0;
        n = std::min(most, std::max(1, int(c.in[People] + .5f)));
        env += (to - env) * float(1 - s88m::exp(-dt / (to > 0 ? c.in[Swell] : .18)));
        const float rough = c.in[Rough], spread = c.in[Spread], all = c.in[Together]; const int said = int(c.in[Say] + .5f);
        map = 2.9f + .95f * rough; roar = c.in[Roar]; dull = float(1 - s88m::exp(-2 * PI * 3000 / sr)); oq = .5f;
        const double scoop = -2.8 * s88m::exp(-age / .06), sink = held ? 0 : -3.0 * (1 - env / std::max(.05f, env + .3f));
        for (auto& v : t) {
            v.drift += (d.bi() - v.drift) * .02f;
            v.inc = std::min(.2, c.hz * s88m::exp2((double(v.drift) * 2 * spread + v.who * 3.5 * spread + scoop + sink) / 12) / sr);
        }
        age += dt;
        static const int V[3] = { 0, 2, 5 }; // ah, eh, oo
        for (int i = 0; i < knots; ++i) {
            Knot& k = q[i];
            if (fresh) say(k, said ? said - 1 : int(d.uni() * nWords), .5f * k.late * (1 - all) * spread);
            const double ms = dt * 1000 * (1 + .2 * (k.late - .5) * (1 - all));
            float voice = 0, breath = 0, f[3] = {};
            if (said == 0 && all <= 0) { // (no word asked for: the vowel, held)
                const float w = std::min(.999f, std::max(0.f, c.in[Vowel])) * 2; const int a = int(w), b = std::min(2, a + 1);
                const auto &p = WORDS[V[a]].p[WORDS[V[a]].hold], &r = WORDS[V[b]].p[WORDS[V[b]].hold]; const float z = w - float(a);
                f[0] = p.f1 + (r.f1 - p.f1) * z; f[1] = p.f2 + (r.f2 - p.f2) * z; f[2] = p.f3 + (r.f3 - p.f3) * z; voice = 1; k.wait -= float(dt); if (k.wait > 0) voice = 0;
            } else {
                const Word& w = WORDS[k.word];
                if (k.wait > 0) k.wait -= float(dt);
                else {
                    k.at += float(ms);
                    if (k.at >= w.p[k.part].ms * (k.part == w.hold ? 1.6f : 1.f)) { k.at = 0; if (++k.part >= w.n) { say(k, said ? said - 1 : int(d.uni() * nWords), (1 - all) * .7f * d.uni() + (all > 0 ? .12f : .02f)); } }
                    voice = w.p[k.part].voice; breath = w.p[k.part].breath;
                }
                f[0] = w.p[k.part].f1; f[1] = w.p[k.part].f2; f[2] = w.p[k.part].f3;
            }
            const float a = fresh ? 1.f : float(1 - s88m::exp(-dt / .022)), kv = float(1 - s88m::exp(-dt / (voice > k.voice ? .012 : .04)));
            for (int j = 0; j < 3; ++j) k.F[j] += (f[j] - k.F[j]) * a;
            k.voice += (voice - k.voice) * kv; k.air += (breath - k.air) * kv;
            const double f1 = std::max(1.25 * k.F[0] * k.size, std::min(1500.0, c.hz)); // (shouting: the jaw is open)
            k.r[0].set(f1, 110 + .1 * f1, sr); k.r[1].set(k.F[1] * k.size, 130, sr); k.r[2].set(k.F[2] * k.size, 170, sr); k.r[3].set(3150 * k.size, 420, sr); k.r[4].set(5200 * k.size, 1800, sr);
            for (auto& r : k.r) r.still();
        }
        fresh = false;
        // the roar: octaves at 250 to 8000, dB under the loudest, heaving by themselves about three times a second
        static const double at[bands] = { 250, 500, 1000, 2000, 4000, 8000 }, dB[bands] = { -13, -3.5, 0, 2, 0, -20 };
        for (int b = 0; b < bands; ++b) {
            swellTo[b] += (d.bi() - swellTo[b]) * float(std::min(1.0, dt * 55)); swell[b] += (swellTo[b] - swell[b]) * float(std::min(1.0, dt * 30));
            lvl[b] = float(s88m::exp2((dB[b] + 340 * c.in[Heave] * swell[b]) / 6.02));
            for (int e = 0; e < 2; ++e) { bed[b][e].set(at[b], at[b] * .75, sr); bed[b][e].still(); }
        }
    }
    void begin(const float* in) override {
        float g[knots] = {};
        for (int i = 0; i < n; ++i) {
            Throat& v = t[i];
            v.ph += v.inc / v.cyc;
            if (v.ph >= 1) { v.ph -= 1; v.x = std::min(.98f, std::max(.02f, map * v.x * (1 - v.x))); v.cyc = 1 + .4f * (v.x - .62f) * std::min(1.f, map - 2.9f) + .01f * d.bi(); }
            const float x = float(v.ph) / oq;
            if (x < 1) g[i & (knots - 1)] += v.gain * x * (2 - 3 * x) * (.6f + .8f * v.x);
        }
        const float each = 1.6f / std::sqrt(float(n)), open = env * in[Shout];
        float L = 0, R = 0;
        for (int i = 0; i < knots; ++i) {
            Knot& k = q[i]; const float w = d.bi(), x = (g[i] * each + w * .10f) * k.voice + w * k.air * .35f;
            const float y = 1.5f * k.r[0].run(x) + 1.5f * k.r[1].run(x) + 1.2f * k.r[2].run(x) + 1.5f * k.r[3].run(x) + .5f * k.r[4].run(x);
            const float p = (float(i) + .5f) / knots; L += y * (1 - p); R += y * p;
        }
        if (roar > 0) {
            const float a = d.bi(), b = d.bi(); float l = 0, r = 0;
            for (int i = 0; i < bands; ++i) { l += bed[i][0].run(a) * lvl[i]; r += bed[i][1].run(b) * lvl[i]; }
            L += l * roar * .6f; R += r * roar * .6f;
        }
        L *= open * 1.6f; R *= open * 1.6f;
        { float* const v[2] = { &L, &R }; for (int e = 0; e < 2; ++e) { lp[e][0] += (*v[e] - lp[e][0]) * dull; lp[e][1] += (lp[e][0] - lp[e][1]) * dull; *v[e] = lp[e][1]; } } // (the air and the walls take the top)
        if (!(std::fabs(L) < 1e4f) || !(std::fabs(R) < 1e4f)) L = R = 0;
        es = 4 * (L + R); side = .5f * (R - L);
        line[0].f0 = es * Y0; // (a pressure of 8 Pa for 1 of sound, 112 dB as a crowd shouting is, behind the air's own resistance)
    }
    void end(const float*, float* out) override {
        const double f = line[0].f0 + Y0 * effort[0];
        src += es * f / sr; heat += f * f / Y0 / sr;
        const float mid = float(es) * .125f; out[0] = mid - side; out[1] = mid + side;
    }
    double work() const override { return src; }
    double lost() const override { return heat; }
    bool done() const override { return !held && env < 1e-4f; }
};
} // namespace

const Decl& crowd() {
    static const Decl d { "crowd", "People shouting, up to thousands, with the air in front of them",
        { { "shout", "", 0, 2, 1, Rate::Audio, Curve::Lin, "How loud" },
          { "people", "", 1, 24, 12, Rate::Control, Curve::Log, "How many can be told apart" },
          { "spread", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How far apart they pitch it" },
          { "vowel", "", 0, 1, .1f, Rate::Control, Curve::Lin, "Ah, eh, oo, while no word is asked for" },
          { "rough", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How overblown their folds are" },
          { "swell", "s", .005f, 2, .05f, Rate::Control, Curve::Log, "How long it takes to rise" },
          { "say", "", 0, float(nWords), 0, Rate::Control, Curve::Lin, "A vowel, then AH YEAH HEY GO HO WOO OI YO HUH NO WHOA UP" },
          { "together", "", 0, 1, 0, Rate::Control, Curve::Lin, "Each in their own time, to a chant" },
          { "roar", "", 0, 1, .25f, Rate::Control, Curve::Lin, "The thousands behind them" },
          { "heave", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How the roar comes and goes" } },
        { { "sound", "The crowd, one side" }, { "other", "The other side" } },
        { { "air", Domain::Acoustic, Role::Line, "The air in front of it" } },
        { 12, 1, false }, Life::Note,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Crowd>(); u->decl = &decl; u->sr = sr; u->reset(); return u; } };
    return d;
}

S88_UNIT(crowd)

} // namespace unit
} // namespace s88
