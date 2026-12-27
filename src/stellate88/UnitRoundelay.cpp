// ROUNDELAY (docs/COMPLEX-VOICES.md): three complex oscillators in a ring, each with its folder, its gate and its place in the
// room, and between each and the next four ways to be moved by it: it bends the next one's phase, folds it, rings with it, or opens
// its gate. They are one circle, so what the third does comes back to the first a quarter of a sample late.
//
// A bend of phase, not of pitch: whatever is sent round, each stays in tune, and with nothing sent they are three plain
// oscillators. THICK has all three on the key, a little apart. CHORD puts each its own steps away from it. CANON is a round: the second
// sings what the first did so many beats ago, and the third what the second did, each its own steps away. SPIN carries the strength of it
// all round the ring in time with the song.
#include "Unit.h"
#include "Coast.h"

namespace s88 {
namespace unit {
namespace {
using namespace coast;

struct Roundelay : Unit {
    enum { Play, Tune, Step1, Step2, Step3, Just, Spread, After, Mod12, Fold12, Ring12, Gate12, Mod23, Fold23, Ring23, Gate23, Mod31, Fold31, Ring31, Gate31, Round, Spin, Beats, Fold1, Fold2, Fold3, Level1, Level2, Level3, Lean, Attack, Decay, Sustain, Release, Touch, Wide, Volume };
    static constexpr int N = 3, KEEP = 1024; // (events, each key two: as many as a hand can play in the 32 beats that the last one may wait)
    struct Say { double at = 0, hz = 440; float vel = 0; bool on = false, slur = false; };
    struct One {
        double ph = 0, out[2] = {}, pan[2] = { .7, .7 }, hz = 0; float vel = 1; bool held = false, fresh = true; int read = 0;
        Slide inc, mod, bend, ring, open, fold, level, sung; Folder folder; Down4 half; Gate gate; Swell env; Lead dc; double walk = 0;
    } v[N];
    Say said[KEEP]; int wrote = 0; Dice dice; Slide lean, vol; double pace = .012, paceI = .05, now = 0, beatStep = 0, quiet = 0, tuned = 0, around = 0, pan[N][2] = {}; bool held = false, fresh = true, canon = false; int mode = 0; double hz = 0;

    void reset() override { Folder::loud(1); pace = paced(.012, 48000, sr); paceI = paced(.05, 48000, sr); for (One& q : v) { q = One(); q.dc.set(0, TAU * 8, sr); } for (Say& s : said) s = Say(); wrote = 0; dice.seed(3); lean = vol = Slide(); now = quiet = hz = 0; held = false; fresh = true; }
    void say(bool on, double at, float vel, bool slur) { Say& s = said[wrote % KEEP]; s = { now, at, vel, on, slur }; ++wrote; }
    void start(const NoteOn& n) override { if (quiet > .02) dice.seed(n.seed); say(true, n.hz, n.vel, n.slur && held); hz = n.hz; held = true; quiet = 0; }
    // the just interval nearest to so many semitones
    static double just(double st) {
        static constexpr double r[12] = { 1, 16. / 15, 9. / 8, 6. / 5, 5. / 4, 4. / 3, 7. / 5, 3. / 2, 8. / 5, 5. / 3, 7. / 4, 15. / 8 };
        const double n = std::floor(st + .5), o = std::floor(n / 12); return s88m::exp2(o) * r[int(n - 12 * o)] * s88m::exp2((st - n) / 12);
    }
    void control(const Block& c) override {
        const float* in = c.in; mode = std::clamp(int(in[Play] + .5f), 0, 2); beatStep = c.song.step; now += beatStep * c.n;
        if (!c.held && held) { say(false, hz, 0, false); held = false; }
        // (a bend or a glide is of the note that is held: those of a round to come have it at the time they sing)
        if (c.held && wrote > 0) { hz = c.hz; for (int i = wrote - 1; i >= std::max(0, wrote - KEEP); --i) if (said[i % KEEP].on) { said[i % KEEP].hz = c.hz; break; } }
        const double all = 2 * in[Round], turn_ = now / std::max(.25, double(in[Beats])), depth = in[Spin]; around = turn(turn_);
        bool busy = false; const double walks = 3000. * c.n / sr;
        for (int i = 0; i < N; ++i) {
            One& q = v[i]; const double wait = mode == 2 ? i * double(in[After]) : 0;
            while (q.read < wrote) { // what it is to sing by now, in order
                if (wrote - q.read > KEEP) q.read = wrote - KEEP;
                const Say& s = said[q.read % KEEP]; if (s.at + wait > now + 1e-9) break; ++q.read;
                if (s.on) { if (!q.held && q.gate.light < 1e-3) { q.fresh = true; q.folder = Folder(); q.ph = mode == 0 ? dice.part() : 0; q.out[0] = q.out[1] = 0; } q.hz = s.hz; q.vel = s.vel; if (!s.slur) q.env.at = 1; q.held = true; }
                else { q.held = false; q.env.at = 0; }
            }
            if (q.read < wrote) busy = true;
            if (mode != 2 || i == 0) { if (held) q.hz = hz; }
            else for (int k = q.read - 1; k >= std::max(0, wrote - KEEP); --k) if (said[k % KEEP].on) { if (q.held) q.hz = said[k % KEEP].hz; break; }
            const double st = mode == 0 ? 0 : in[Step1 + i], ratio = in[Just] >= .5f ? just(st) : s88m::exp2(st / 12.0), apart = (i == 0 ? 0 : i == 1 ? 1 : -1) * double(in[Spread]) * (mode == 0 ? 22 : 7);
            q.walk += .02 * std::sqrt(walks) * dice.draw() - .01 * walks * q.walk; const double was = std::max(8., (q.hz > 0 ? q.hz : 220) * ratio * s88m::exp2(in[Tune] / 12.0 + (apart + 3 * in[Spread] * q.walk) / 1200));
            const bool f = q.fresh; q.inc.set(std::min(.3, was / sr) / 4, f);
            // from the one before it round the ring: I gets what I - 1 sends, and SPIN says how much of it now
            const int e = Mod12 + 4 * ((i + N - 1) % N); const double s = all * (1 - depth + depth * (.5 + .5 * sine(turn_ - (i + 2.) / N + .25)) * (1 + .5 * depth)), top = std::max(0., .3 * (3 * std::min(sr, 48000.) / was - 6)), touch = 1 - in[Touch] * (1 - q.vel);
            q.mod.set(std::min(top, 5.5 * in[e] * in[e] * s * touch), f); q.bend.set(std::min(1., in[e + 1] * s), f); q.ring.set(std::min(1., in[e + 2] * s), f); q.open.set(std::min(1., in[e + 3] * s), f);
            q.fold.set(std::min(in[Fold1 + i] * (.4 + .6 * touch), std::max(0., .25 * s88m::log2(9000 / was))), f); q.level.set(in[Level1 + i], f); q.sung.set(.5 + .5 * q.vel, f);
            q.env.set(in[Attack], in[Decay], in[Sustain], in[Release], sr); q.gate.set(q.held ? .5 * in[Decay] + .02 : .8 * in[Release], sr);
            const double side = (i == 0 ? 0 : i == 1 ? -1 : 1) * double(in[Wide]), ang = (1 + side) * .785398; pan[i][0] = 1.41421 * s88m::cos(ang); pan[i][1] = 1.41421 * s88m::sin(ang); if (f) { q.pan[0] = pan[i][0]; q.pan[1] = pan[i][1]; }
            q.half.calm(); q.gate.calm(); if (!(std::fabs(q.dc.s) < 1e4) || std::fabs(q.dc.s) < 1e-18) q.dc.s = 0; if (!(std::fabs(q.out[0]) < 8)) q.out[0] = q.out[1] = 0;
            if (q.held || q.gate.light > 3e-4) busy = true;
            q.fresh = false;
        }
        lean.set(in[Lean], fresh); vol.set(in[Volume], fresh); fresh = false;
        quiet = held || busy ? 0 : quiet + c.n / sr;
    }
    void end(const float*, float* o) override {
        const double k = pace, S = lean.run(k), V = .3 * vol.run(k); double y[N][4], g[N], off[N], level[N], step_[N], md[N], bd[N], rg[N], op[N], L = 0, R = 0;
        for (int i = 0; i < N; ++i) { One& q = v[i]; q.gate.lamp(q.env.run()); step_[i] = q.inc.run(paceI); md[i] = q.mod.run(k) / TAU; bd[i] = q.bend.run(k); rg[i] = q.ring.run(k); op[i] = q.open.run(k); g[i] = .5 * s88m::exp2(4.2 * q.fold.run(k) * (.35 + .65 * q.gate.light) + .1); off[i] = .55 * S * g[i]; level[i] = 1 / Folder::loud(g[i]); }
        for (int n = 0; n < 4; ++n) {
            double x[N]; for (int i = 0; i < N; ++i) { const One& p = v[(i + N - 1) % N]; x[i] = .5 * (p.out[0] + p.out[1]); } // (the mean of its last two, so that a ring turned up does not sing at the rate itself)
            for (int i = 0; i < N; ++i) {
                One& q = v[i]; q.ph += step_[i]; const double s = sine(q.ph + md[i] * x[i]); q.out[1] = q.out[0]; q.out[0] = s;
                // the fold: the one before makes this one's higher and lower as it goes
                const double h = g[i] * (1 + bd[i] * (.5 + 1.5 * x[i])); double w = level[i] * q.folder.run(std::clamp(h, -12., 12.) * s + off[i]);
                w *= (1 - rg[i]) + rg[i] * 1.41421 * x[i]; const double lid = x[i] > 0 ? x[i] : 0; y[i][n] = w * ((1 - op[i]) + op[i] * 1.6 * lid * (2 - lid));
            }
        }
        for (int i = 0; i < N; ++i) {
            One& q = v[i]; q.ph = turn(q.ph); const double s = q.gate.run(q.dc.run(q.half.down(y[i])), 0, sr) * q.level.run(k) * q.sung.run(k);
            for (int c = 0; c < 2; ++c) q.pan[c] += (pan[i][c] - q.pan[c]) * k;
            L += q.pan[0] * s; R += q.pan[1] * s; o[2 + i] = float(1.4 * s); o[5 + i] = float(q.gate.light);
        }
        o[0] = float(V * L); o[1] = float(V * R); o[8] = float(turn(now)); o[9] = float(12 * s88m::log2(std::max(8., v[1].hz) / std::max(8., v[0].hz))); o[10] = float(12 * s88m::log2(std::max(8., v[2].hz) / std::max(8., v[0].hz))); o[11] = float(around);
    }
    bool done() const override { return !held && quiet > .05; }
};
constexpr const char* HOW[4] = { "Its phase is bent by it: FM, in tune whatever is sent", "It is folded by it", "The two are multiplied", "It is let through only while the other is up" };
} // namespace

const Decl& roundelay() {
    static const Decl d = [] {
        static const char* const names[12] = { "mod12", "fold12", "ring12", "gate12", "mod23", "fold23", "ring23", "gate23", "mod31", "fold31", "ring31", "gate31" };
        Decl w { "roundelay", "Three complex oscillators in a ring, each moved by the one before it: a chord, a round, or one thick voice", {
            { "play", "", 0, 2, 1, Rate::Control, Curve::Lin, "Thick: all three on the key. Chord: each its own steps away. Canon: each sings what the one before it did" },
            { "tune", "semitones", -36, 36, 0, Rate::Control, Curve::Lin, "All three" },
            { "step1", "semitones", -36, 36, 0, Rate::Control, Curve::Lin, "The first, from the key" }, { "step2", "semitones", -36, 36, 7, Rate::Control, Curve::Lin, "The second" }, { "step3", "semitones", -36, 36, 12, Rate::Control, Curve::Lin, "The third" },
            { "just", "", 0, 1, 1, Rate::Control, Curve::Lin, "The steps as whole-number ratios, so that what they do to one another stands still" },
            { "spread", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How far apart in pitch: 22 cents either way when thick, 7 otherwise" },
            { "after", "beats", .125f, 16, 2, Rate::Control, Curve::Log, "In a canon, how long each waits for the one before it" } }, {}, {}, { 16, 1, false, true }, Life::Player,
            [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Roundelay>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
        for (int i = 0; i < 12; ++i) w.in.push_back({ names[i], "", 0, 1, i == 0 ? .3f : 0.f, Rate::Control, Curve::Lin, HOW[i % 4] });
        for (const In& i : std::initializer_list<In> {
            { "round", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How much of all that goes round: none, as it is set, twice" },
            { "spin", "", 0, 1, 0, Rate::Control, Curve::Lin, "The strength of it is carried round the ring" }, { "beats", "beats", .25f, 64, 8, Rate::Control, Curve::Log, "How long it takes to go once round" },
            { "fold1", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How often each folds its own wave" }, { "fold2", "", 0, 1, .2f, Rate::Control, Curve::Lin, "" }, { "fold3", "", 0, 1, .2f, Rate::Control, Curve::Lin, "" },
            { "level1", "", 0, 1, .8f, Rate::Control, Curve::Lin, "How loud each is. One that is silent still moves the next" }, { "level2", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" }, { "level3", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
            { "symmetry", "", 0, 1, .1f, Rate::Control, Curve::Lin, "The folds off their middle: even partials" },
            { "attack", "s", .001f, 8, .004f, Rate::Control, Curve::Log, "How soon the gates open" }, { "decay", "s", .02f, 12, 1, Rate::Control, Curve::Log, "How soon they have shut to where they are held" }, { "sustain", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How far they stay open while the key is down" }, { "release", "s", .02f, 12, .6f, Rate::Control, Curve::Log, "How long they go on when it is let go" },
            { "touch", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How much a harder key folds and bends" }, { "wide", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How far the second and third stand to either side" }, { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" } }) w.in.push_back(i);
        w.out = { { "left" }, { "right" }, { "one", "The first by itself" }, { "two", "The second" }, { "three", "The third" }, { "gate1", "How far the first's gate is open" }, { "gate2" }, { "gate3" }, { "beat", "Where it is in the beat" }, { "sung2", "How far the second is from the first in what it sings, in semitones" }, { "sung3" }, { "around", "Where the strength has got to on its way round, 0 to 1" } };
        return w;
    }();
    return d;
}
S88_UNIT(roundelay)
} // namespace unit
} // namespace s88
