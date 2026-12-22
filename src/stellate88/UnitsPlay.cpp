// The units that play the others: a hammer, a bow, a reed, lips, a fold (one side of a bird's syrinx, or a throat) and an
// air jet. Each is a LAW: it is shown its line (flow = f0 + Y effort) and answers with the effort, exactly, in the sample.
// Port.h has where each law comes from; a player's hand here is the unit's inputs, so any cable can move it.
#include "Unit.h"
#include "Port.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

constexpr double PI = 3.14159265358979323846;
template <class T> std::unique_ptr<Unit> makeOf(const Decl& d, const Json& c, double sr, std::string* why) {
    auto u = std::make_unique<T>();
    u->decl = &d; u->sr = sr;
    if (!u->prepare(c, why)) return nullptr;
    u->reset();
    return u;
}
// a movement begun and ended by the key: 0..1, risen in `up` seconds and let go in `down`
struct Gate {
    double v = 0, to = 0, kUp = 1, kDown = 1;
    void set(double up, double down, double sr) { kUp = 1 - s88m::exp(-3 / (std::max(.0005, up) * sr)); kDown = 1 - s88m::exp(-3 / (std::max(.0005, down) * sr)); }
    double run() { v += (to - v) * (to > v ? kUp : kDown); if (v < 1e-9) v = 0; return v; }
};
struct Playing : Unit {
    double src = 0, waste = 0;
    float in_[maxIn] = {};
    Gate gate;
    float vel = .63f; double hard = 1; // the key's velocity, and what it makes of the hand
    void rest() { src = waste = 0; gate.v = gate.to = 0; for (auto& e : effort) e = 0; }
    void begin(const float* in) override { for (size_t i = 0; i < decl->in.size(); ++i) in_[i] = in[i]; }
    double work() const override { return src; }
    double lost() const override { return waste; }
    bool done() const override { return gate.to == 0 && gate.v < 1e-5; }
};

// ---------------------------------------------------------------- a hammer: a mass on felt, F = K c^2.5 (1 + mu dc/dt)
struct Hammer : Playing {
    enum { Speed, Hardness, Mass, Felt };
    double M = .01, K = 1e9, mu = 2e-4, xh = 0, vh = 0, xs = 0, force = 0, away = 0;
    bool touched = false, gone = true;
    float speed = 3;
    bool prepare(const Json&, std::string*) { return true; }
    double nominalY(int) const override { return .24; }
    void reset() override { rest(); xh = vh = xs = force = 0; gone = true; touched = false; }
    static double pow25(double c) { return c > 0 ? c * c * std::sqrt(c) : 0; }
    double V(double c) const { return c > 0 ? K * pow25(c) * c / 3.5 : 0; }
    double energy() const override { return gone ? 0 : .5 * M * vh * vh + V(xh - xs); }
    bool pending = false; float vel = 1;
    void start(const NoteOn& n) override { pending = true; vel = n.vel; }
    void control(const Block& c) override {
        const double was = energy();
        K = c.in[Hardness]; M = c.in[Mass] * 1e-3; mu = c.in[Felt] * 1e-3;
        if (pending) {
            pending = false; gone = touched = false; xs = 0; xh = -2e-4;
            vh = c.in[Speed] * (.08 + .92 * vel * std::sqrt(double(vel)));
        }
        src += energy() - was; // (a hand's work, or a softer felt's)
    }
    double law(int, Line d) override {
        if (gone) { force = 0; return 0; }
        const double dt = 1 / sr, c0 = xh - xs, a = dt * (vh - d.f0), bb = dt * (dt / (2 * M) + d.Y), Rd = K * mu * pow25(c0) / dt;
        double r, F = 0;
        if (c0 <= 0 && c0 + a <= 0) r = a;
        else {
            const double V0 = V(c0);
            auto Fv = [&](double x) { return std::fabs(x) > 1e-13 ? (V(c0 + x) - V0) / x : K * pow25(c0 + .5 * x); };
            auto g = [&](double x) { return x + bb * (Fv(x) + Rd * x) - a; };
            // g rises with x: a bracket, then Illinois's false position in it (32 steps at most, 5 or 6 in practice)
            double hi = std::max(a, 0.0), lo = std::min(a, 0.0) - 1e-9, gh = g(hi), gl = g(lo);
            for (int i = 0; i < 40 && gl > 0; ++i) { lo = hi - 2 * (hi - lo) - 1e-9; gl = g(lo); }
            for (int i = 0; i < 40 && gh < 0; ++i) { hi = lo + 2 * (hi - lo) + 1e-9; gh = g(hi); }
            r = lo;
            int side = 0;
            for (int i = 0; i < 32; ++i) {
                r = gh - gl > 0 ? (lo * gh - hi * gl) / (gh - gl) : .5 * (lo + hi);
                const double gr = g(r);
                if (std::fabs(gr) <= 1e-17 + 1e-12 * std::fabs(a)) break;
                if (gr > 0) { hi = r; gh = gr; if (side == 1) gl *= .5; side = 1; } else { lo = r; gl = gr; if (side == -1) gh *= .5; side = -1; }
            }
            F = Fv(r) + Rd * r;
        }
        const double vn = vh - dt * F / M, f = d.f0 + d.Y * F;
        waste += Rd * r * r; // (Rd r is a force, r the way it went)
        xh += dt * .5 * (vh + vn); xs += dt * f; vh = vn;
        if (F != 0) touched = true;
        if (touched && F == 0 && xh - xs < -1e-3 && vh <= f) { waste += .5 * M * vh * vh; gone = true; vh = 0; }
        if (xh - xs < -.05) { waste += .5 * M * vh * vh; gone = true; vh = 0; } // (it never met anything)
        return force = F;
    }
    void end(const float*, float* out) override { out[0] = float(force * .02); }
    bool done() const override { return gone && !pending; }
};

// ---------------------------------------------------------------- a bow: the hair's friction, mu falling as it slips
struct Bow : Playing {
    enum { Speed, Force, Rosin, Grain, Attack, Release, Touch };
    double F = 0, lp = 0, on = 0, kOn = 1, lean = 1, period = 200; int cycle = 0, slips = 0; bool sliding = false; uint32_t rng = 1;
    bool prepare(const Json&, std::string*) { return true; }
    double nominalY(int) const override { return .24; }
    void reset() override { rest(); F = lp = on = 0; lean = 1; cycle = slips = 0; sliding = false; rng = 1; }
    void start(const NoteOn& n) override { gate.to = 1; vel = n.vel; if (!n.slur) rng = n.seed | 1; }
    // The hairs are laid on the string first (2 ms) and then drawn, from rest and a little heavier than they go on, so that
    // the string slips once a cycle early. A harder key draws faster and leans as much more: the string's own proportion.
    void control(const Block& c) override {
        gate.set(c.in[Attack], c.in[Release], sr); gate.to = c.held ? 1 : 0; kOn = 1 - s88m::exp(-1 / (.002 * sr));
        period = sr / std::max(8.0, double(c.hz));
        hard = s88m::exp2(c.in[Touch] * s88m::log2(std::max(.06, double(vel)) / .63));
    }
    double law(int, Line d) override {
        const double g = gate.run(), vb = in_[Speed] * hard * (gate.to > 0 ? g : 1);
        on += ((gate.to > 0 ? 1 : 0) - on) * (gate.to > 0 ? kOn : 1);
        double N = (gate.to > 0 ? on * (1 + .5 * (1 - g)) : g) * hard * lean * std::max(0.f, in_[Force]);
        if (in_[Grain] > 0) { rng = rng * 1664525u + 1013904223u; lp += ((double(rng >> 8) / 8388608.0 - 1) - lp) * .4; N *= std::max(0.0, 1 + 2 * in_[Grain] * lp); }
        const double mus = .3 + .7 * in_[Rosin], mud = .18 + .17 * in_[Rosin], v0 = .1, D = vb - d.f0;
        const bool slid = sliding; sliding = N > 0 && d.Y > 0 && std::fabs(D) > d.Y * N * mus;
        // the player hears two slips a cycle, or a string that only slides, and leans in; or one held fast, and lets up
        slips += sliding && !slid;
        if (++cycle >= 2 * period) {
            if (gate.to > 0 && in_[Force] > 0) lean = std::min(4.0, std::max(.25, slips == 0 && !sliding ? lean * .8 : slips == 0 || slips > 3 ? lean * 1.12 : lean > 1 ? lean * .985 : lean * 1.004));
            cycle = slips = 0;
        }
        if (N <= 0 || d.Y <= 0) F = 0;
        else if (std::fabs(D) <= d.Y * N * mus) F = D / d.Y;
        else {
            const double Da = std::fabs(D), YN = d.Y * N, k = YN * mud - Da, bq = v0 + k, cq = k * v0 + YN * (mus - mud) * v0;
            const double dv = std::max(0.0, std::min(Da, .5 * (-bq + std::sqrt(std::max(0.0, bq * bq - 4 * cq)))));
            F = (D > 0 ? 1 : -1) * N * (mud + (mus - mud) * v0 / (v0 + dv));
        }
        src += F * vb / sr;
        waste += F * (vb - (d.f0 + d.Y * F)) / sr;
        return F;
    }
    void end(const float*, float* out) override { out[0] = float(F * .5); }
};

// ---------------------------------------------------------------- a valve in a breath: a reed, lips, a fold
// Its opening y moves as it likes; the air through it is Bernoulli's, u = w y sqrt(2 |q| / rho), q the breath less the
// pressure in the mouth of what it plays. A modulated resistance: whatever y does it can only spend the player's breath.
struct Valve : Playing {
    enum { Breath, Tune, Opening, Grip, Attack, Release, Noise, Touch };
    int kind = 0; // 0 reed, 1 lips, 2 fold
    double y = 0, y1 = 0, q = 0, u = 0, Pm = 0, H0 = 4e-4, w = .012, PM = 4000, top = 1, fr = 2500, Q = 1.5, Zd = 2.35e6, lp = 0;
    double ox = 0, ov = 0; uint32_t rng = 1;
    double hz = 220;
    bool prepare(const Json& c, std::string* why) { (void)c; (void)why; return true; }
    double nominalY(int) const override { return 1 / Zd; }
    void reset() override { rest(); y = y1 = H0; q = u = Pm = lp = 0; ox = .01; ov = 0; rng = 1; }
    void start(const NoteOn& n) override { gate.to = 1; vel = n.vel; if (!n.slur) { rng = n.seed | 1; if (gate.v < 1e-4) { y = y1 = H0; ox = .01; ov = 0; } } }
    void control(const Block& c) override {
        gate.set(c.in[Attack], c.in[Release], sr); gate.to = c.held ? 1 : 0;
        hz = c.hz * s88m::exp2(c.in[Tune] / 12.0); hard = 1 + c.in[Touch] * (vel - .63);
        const double grip = c.in[Grip], open = c.in[Opening];
        if (kind == 0) { fr = std::min(.2 * sr, 2500 * s88m::exp2((grip - .5) * 2) * s88m::exp2(c.in[Tune] / 12.0)); H0 = 4e-4 * open; PM = 4000 * s88m::exp2((grip - .5) * 2); top = 1; Q = 1.5; }
        else if (kind == 1) { fr = std::min(.2 * sr, hz * .74); H0 = 1e-4 * open; PM = 1500; top = 6; Q = 1.5 + 6 * grip; }
        else { fr = std::min(.2 * sr, hz * .957); H0 = 3e-4 * open; PM = 1500; top = 2; Q = grip; }
    }
    double law(int, Line d) override {
        const double dt = 1 / sr;
        rng = rng * 1664525u + 1013904223u; lp += ((double(rng >> 8) / 8388608.0 - 1) - lp) * .5;
        Pm = std::max(0.0, gate.run() * hard * in_[Breath] * top * PM * (1 + in_[Noise] * lp * std::min(1.0, std::fabs(u) * 3e4)));
        const double W = w * std::max(y, 0.0) * 1.2909944487358056; // sqrt(2 / rho)
        double p;
        if (W <= 0 || d.Y <= 0) { u = 0; p = d.Y > 0 ? -d.f0 / d.Y : 0; q = Pm - p; }
        else {
            const double Z = 1 / d.Y, A = Pm + Z * d.f0, aA = std::fabs(A), ZW = Z * W, s = 2 * aA / (ZW + std::sqrt(ZW * ZW + 4 * aA) + 1e-300);
            q = A >= 0 ? s * s : -s * s; u = W * (A >= 0 ? s : -s); p = Pm - q;
        }
        src += Pm * u * dt; waste += q * u * dt;
        const double om = 2 * PI * fr;
        if (kind == 2) { // a fold sings by itself: a limit cycle at its own pitch, pushed off it by the pressure across it
            const double e = std::min(1.0, Pm / (.12 * PM)), push = std::min(1.5, std::max(-1.5, q / PM)) * .25;
            const double k = 2 * tanPi(std::min(.2, fr * dt)), mu = .15 + .8 * Q;
            ov += k * (mu * (e * e - ox * ox) * ov - ox + push);
            ov = std::min(3.0, std::max(-3.0, ov)); ox += k * ov; ox = std::min(3.0, std::max(-3.0, ox));
            y1 = y; y = std::max(0.0, H0 * (.35 * e + ox));
        } else {
            const double gq = om / Q, target = H0 * (1 + (kind == 0 ? -1 : 1) * std::min(8.0, std::max(-8.0, q / PM)));
            double yn = (2 * y - y1 * (1 - gq * dt / 2) - om * om * dt * dt * (y - target)) / (1 + gq * dt / 2);
            yn = std::min(20 * H0 + 1e-5, std::max(0.0, yn)); y1 = y; y = yn;
        }
        return p;
    }
    void end(const float*, float* out) override { out[0] = float(u * Zd / (4 * PM)); out[1] = float(y / (H0 + 1e-9) * .5); }
};
struct Reed : Valve { bool prepare(const Json&, std::string*) { kind = 0; return true; } };
struct Lips : Valve { bool prepare(const Json&, std::string*) { kind = 1; w = .010; Zd = 1.2 * 345 / (PI * .0058 * .0058); return true; } };
struct Fold : Valve { bool prepare(const Json&, std::string*) { kind = 2; w = .006; Zd = 1.2 * 345 / (PI * .004 * .004); return true; } };

// ---------------------------------------------------------------- an air jet on an edge (Port.h's, its hand the inputs)
struct Jet : Playing {
    enum { Breath, Tune, Travel, Attack, Release, Noise, Touch };
    port::Jet j; double hzSeen = 0, lastE = 0;
    bool prepare(const Json&, std::string*) { j.prepare(sr); j.lpR = 2; return true; }
    double nominalY(int) const override { return j.Ydesign(); }
    void reset() override { rest(); std::fill(j.hist.begin(), j.hist.end(), 0.0); j.hw = 0; j.Qp = j.src = j.eta = 0; j.rng = 1; j.env.v = j.env.target = 0; hzSeen = 0; }
    void start(const NoteOn& n) override { gate.to = 1; vel = n.vel; j.on(.5); j.env.v = 1; }
    void control(const Block& c) override {
        gate.set(c.in[Attack], c.in[Release], sr); gate.to = c.held ? 1 : 0;
        const double hz = c.hz * s88m::exp2(c.in[Tune] / 12.0);
        hard = 1 + c.in[Touch] * (vel - .63); j.tauR = c.in[Travel]; j.noise = c.in[Noise] * .02;
        j.tune(hz);
    }
    double law(int, Line d) override {
        const double g = gate.run();
        j.supply(g * g * hard * in_[Breath] * 2);
        if (g <= 0) { j.effortNow(); j.flowNow(d.f0); return lastE = 0; }
        double e = j.effortNow();
        if (!std::isfinite(e)) e = 0;
        e = std::min(20000.0, std::max(-20000.0, e));
        const double f = d.f0 + d.Y * e;
        j.flowNow(f); src += e * f / sr;
        return lastE = e;
    }
    void end(const float*, float* out) override { out[0] = float(lastE * 1e-3); }
};

const In attack(float d) { return { "attack", "s", .001f, 5, d, Rate::Control, Curve::Log, "How long the hand takes to arrive" }; }
const In release(float d) { return { "release", "s", .002f, 5, d, Rate::Control, Curve::Log, "How long it takes to leave" }; }
const In breath(float d) { return { "breath", "", 0, 1.5f, d, Rate::Audio, Curve::Lin, "The pressure behind it" }; }
const In touch(float d) { return { "touch", "", 0, 1, d, Rate::Control, Curve::Lin, "How much the key's velocity does" }; }
const In tuneIn() { return { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" }; }

} // namespace

const Decl& hammer() {
    static const Decl d { "hammer", "A hammer: a mass on felt or wood, thrown once a note",
        { { "speed", "m/s", .1f, 12, 4, Rate::Control, Curve::Log, "How fast it is thrown at full velocity" },
          { "hardness", "N/m^2.5", 1e5f, 1e11f, 4e8f, Rate::Control, Curve::Log, "Felt to steel" },
          { "mass", "g", .3f, 300, 8, Rate::Control, Curve::Log, "What it weighs" },
          { "felt", "ms/m", 0, 1, .2f, Rate::Control, Curve::Lin, "What the felt keeps" } },
        { { "force", "The blow" } }, { { "head", Domain::Mech, Role::Law, "What meets the thing struck" } },
        { 1, 1, true, false }, Life::Note, makeOf<Hammer> };
    return d;
}
const Decl& bow() {
    static const Decl d { "bow", "A bow: hair, rosin, and a hand's speed and weight",
        { { "speed", "m/s", -1.5f, 1.5f, .22f, Rate::Audio, Curve::Lin, "Down bow to up bow" },
          { "force", "N", 0, 6, 1, Rate::Audio, Curve::Lin, "The hand's weight" },
          { "rosin", "", 0, 1, .7f, Rate::Control, Curve::Lin, "How hard the hair grips" },
          { "grain", "", 0, 1, .02f, Rate::Control, Curve::Lin, "The hair's unevenness" }, attack(.03f), release(.05f), touch(.7f) },
        { { "force", "The friction on what it plays" } }, { { "hair", Domain::Mech, Role::Law, "What touches the string" } },
        { 1, 1, true, false }, Life::Player, makeOf<Bow> };
    return d;
}
#define S88_VALVE(name, tip, T, br, openTip, gripDef, gripTip) \
const Decl& name() { \
    static const Decl d { #name, tip, \
        { breath(br), tuneIn(), { "opening", "times", .1f, 4, 1, Rate::Control, Curve::Log, openTip }, \
          { "grip", "", 0, 1, gripDef, Rate::Control, Curve::Lin, gripTip }, attack(.03f), release(.06f), \
          { "noise", "", 0, 1, .05f, Rate::Control, Curve::Lin, "The air heard in it" }, touch(.5f) }, \
        { { "flow", "The air through it" }, { "gap", "How open it is" } }, { { "mouth", Domain::Acoustic, Role::Law, "What it blows into" } }, \
        { 1, 1, true, false }, Life::Player, makeOf<T> }; \
    return d; \
}
S88_VALVE(reed, "A reed, blown shut", Reed, .62f, "The gap at rest", .5f, "The lip on it")
S88_VALVE(lips, "Lips, blown open, tuned to the note", Lips, .55f, "The gap at rest", .4f, "How tight they are")
S88_VALVE(fold, "One fold of a throat or a syrinx: it sings at its own pitch, whatever it is on", Fold, .6f, "The gap at rest", .3f, "How sharply it closes")
#undef S88_VALVE
const Decl& jet() {
    static const Decl d { "jet", "An air jet on an edge: a flute's mouth",
        { breath(.5f), tuneIn(), { "travel", "of a period", .1f, 1, .6f, Rate::Control, Curve::Lin, "How long the jet takes to cross" }, attack(.04f), release(.05f),
          { "noise", "", 0, 1, .1f, Rate::Control, Curve::Lin, "The air heard in it" }, touch(.5f) },
        { { "push", "The jet's pressure" } }, { { "mouth", Domain::Acoustic, Role::Law, "What it blows across" } },
        { 2, 1, true, false }, Life::Player, makeOf<Jet> };
    return d;
}

} // namespace unit
} // namespace s88
