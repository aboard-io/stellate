// BELLWETHER (docs/COMPLEX-VOICES.md): the west-coast complex oscillator and true digital FM, joined where they are the same thing.
//
// An analogue oscillator that bends another's FREQUENCY by depth a leaves its phase off by a sin(m t). A digital operator that
// moves the PHASE by d leaves it off by d sin(n t). So with one pitch between them they are two hands of a clock: what is
// heard is as bright as the point where the second hand ends, when the first is laid at its tip. The digital hand is locked to
// the key and stands still. The analogue one is free, a few cents or beats off, so it goes round: together they are a + d and
// apart they are |a - d|, and the sound opens and shuts between the two at the beat. That turning is what neither has alone. At two
// pitches the hands draw a figure, and there are three families of partials: each one's own, and those between.
//
// CROSS is the one gesture. At 0 it is the west coast: the analogue hand, the folder, the gate. At 1 it is a struck digital
// bell: the operator with its feedback, an index that falls, a long ring and no gate. Between, both. Four times the rate.
#include "Unit.h"
#include "Coast.h"

namespace s88 {
namespace unit {
namespace {
using namespace coast;

struct Bellwether : Unit {
    enum { Cross, Tune, Timbre, Lean, West, WestRatio, Beat, Hand, Loose, Index, Ratio, Feedback, Bite, Rest, Attack, Decay, Sustain, Release, Ring, Touch, Volume, FmIn };
    Slide cross, fold, lean, a, d, fb, vol, inc, ra, rd, place, press; Folder folder; Down4 half; Gate gate; Swell env; Lead dc; Dice dice;
    // the phases of the principal, the free hand and the locked one, in cycles; and how far round the free one has gone of itself
    double pc = 0, pa = 0, pd = 0, gone = 0, back[2] = {};
    double bell = 0, bellK = 0, struck = 0, bite = 0, biteK = 0, rest = 0, stay = 0, vel = 1, beat = 0, slack = 0, drift = 0, wander = 0, quiet = 0, pace[4] = {};
    bool fresh = true, held = false;

    void reset() override {
        for (Slide* q : { &cross, &fold, &lean, &a, &d, &fb, &vol, &inc, &ra, &rd, &place, &press }) *q = Slide();
        folder = Folder(); Folder::loud(1); { const double k[4] = { .012, .003, .05, .02 }; for (int i = 0; i < 4; ++i) pace[i] = paced(k[i], 48000, sr); } half.reset(); gate.reset(); env = Swell(); dc.s = 0; dc.set(0, TAU * 8, sr); dice.seed(7);
        pc = pa = pd = gone = back[0] = back[1] = bell = struck = bite = wander = drift = quiet = 0; fresh = true; held = false; vel = 1; rest = stay = slack = beat = 0;
    }
    void start(const NoteOn& n) override {
        vel = n.vel; if (n.slur && held) return;
        if (bell < 1e-3 && gate.light < 1e-3) { fresh = true; folder = Folder(); pc = pd = 0; back[0] = back[1] = 0; dice.seed(n.seed); pa = gone = 2; } // (2: thrown in control, where LOOSE is known)
        held = true; env.at = 1; struck = 1; bite = 1; quiet = 0;
    }
    void control(const Block& c) override {
        const float* in = c.in; auto sq = [&](int i) { return double(in[i]) * in[i]; };
        slack = in[Loose]; if (gone == 2) { pa = gone = .5 * slack * dice.draw(); wander = .6 * slack * dice.draw(); }
        const double touch = 1 - in[Touch] * (1 - vel), hz = std::max(8., c.hz * s88m::exp2(in[Tune] / 12.0));
        inc.set(std::min(.4, hz / sr) / 4, fresh); ra.set(in[WestRatio], fresh); rd.set(in[Ratio], fresh); place.set(in[Hand], fresh);
        // (what would come round again past the top of four times the rate is not asked for: Carson's rule, with room for the tail)
        auto most = [&](double r) { return .6 * std::max(0., (3.5 * std::min(sr, 48000.) / hz - 1) / std::max(.05, r) - 4); };
        a.set(std::min(9 * sq(West) * touch, most(in[WestRatio])), fresh); d.set(std::min(14 * sq(Index) * touch, most(in[Ratio])), fresh);
        cross.to = in[Cross]; const double x = fresh ? cross.to : cross.v, spread = 1 + a.to * sine(.25 + .25 * x) * ra.to + d.to * sine(.25 * x) * std::max(rest, bite) * rd.to;
        fold.set(std::min(in[Timbre] * (.45 + .55 * touch), std::max(0., .25 * s88m::log2(12000 / (hz * spread)))), fresh); // (nor a fold so deep that its own corners would: the wider what goes into it already is, the less)
        lean.set(in[Lean], fresh); fb.set(.42 * in[Feedback], fresh); cross.set(in[Cross], fresh); vol.set(in[Volume], fresh); press.set(vel, fresh); beat = in[Beat];
        const double high = std::clamp(s88m::log2(std::max(20., c.hz) / 261.63), -3., 4.);
        held = c.held; env.set(in[Attack], in[Decay], in[Sustain], in[Release], sr); if (!held) env.at = 0;
        gate.set(held ? .5 * in[Decay] + .02 : .8 * in[Release], sr);
        const double ring = in[Ring] * s88m::exp2(-.45 * high); stay = in[Sustain]; rest = in[Rest];
        bellK = 1 - s88m::exp(-6.9 / ((held ? ring : std::min(ring, 1.5 * in[Release])) * sr)); biteK = 1 - s88m::exp(-3 / (in[Bite] * s88m::exp2(-.3 * high) * sr));
        // the free one is never quite where it was: a slow walk of a few cents either way
        wander += .02 * std::sqrt(48000 / sr) * slack * dice.draw() - .004 * 48000 / sr * wander; drift = s88m::exp2(wander * 14 / 1200) - 1;
        half.calm(); gate.calm(); if (!(std::fabs(dc.s) < 1e4) || std::fabs(dc.s) < 1e-18) dc.s = 0;
        fresh = false;
    }
    void end(const float* in, float* o) override {
        const double k = pace[0]; cross.to = std::clamp(double(in[Cross]), 0., 1.); // (some 2 ms: a cord may sweep it as fast as an envelope)
        const double x = cross.run(k), w = sine(.25 + .25 * x), e = sine(.25 * x), F = fold.run(k), S = lean.run(k), A = a.run(pace[1]), D = d.run(pace[1]), V = vol.run(k), go = inc.run(pace[2]), r1 = ra.run(k), r2 = rd.run(k), at = place.run(k);
        gate.lamp(env.run());
        if (struck > 0) { bell += (1 - bell) * pace[3]; struck -= 1 / (.006 * sr); } else bell += ((held ? .5 * stay : 0) - bell) * bellK;
        bite += (rest - bite) * biteK;
        // the hands, as long as they are now: the free one goes with the light in the gate, the locked one with a fall of its own
        const double la = A * w * (.4 + .6 * gate.light), ld = D * e * bite, g = .5 * s88m::exp2(4.2 * F * w * (.35 + .65 * gate.light) + .1), off = .55 * S * w * g, level = 1 / Folder::loud(g);
        const double own = go * r1 * drift + beat / (4 * sr), free = go * r1 + own, self = fb.run(k) * (.3 + .7 * bite) * e * .5, push = 6 * sound(in[FmIn]) / TAU;
        double y[4];
        for (double& q : y) {
            pc += go; pa += free; pd += go * r2; gone += own;
            const double op = sine(pd + self * (back[0] + back[1])); back[1] = back[0]; back[0] = op;
            q = level * folder.run(g * sine(pc + (la * sine(pa + at) + ld * op) / TAU + push) + off);
        }
        pc = turn(pc); pa = turn(pa); pd = turn(pd); gone = turn(gone);
        const double east = e * e, loud = (1 - east) * gate.light + east * bell;
        o[0] = float(.42 * V * (.55 + .45 * press.run(.25 * k)) * gate.run(dc.run(half.down(y)), east, sr, bell));
        o[1] = float(sine(pa + at)); o[2] = float(back[0]); o[3] = float(la); o[4] = float(ld); o[5] = float(turn(gone + at)); o[6] = float(loud); o[7] = float(s88m::log2(std::max(1e-3, double(4 * go * sr))));
        quiet = held || loud > 3e-4 ? 0 : quiet + 1 / sr;
    }
    bool done() const override { return !held && quiet > .03; }
};
} // namespace

const Decl& bellwether() {
    static const Decl d = { "bellwether", "Two hands on one clock: a west-coast complex oscillator, whose free hand turns, and digital FM, whose hand is locked to the key", {
        { "cross", "", 0, 1, .5f, Rate::Audio, Curve::Lin, "From a folded sine through its gate, at 0, to a struck digital bell, at 1. Between them both kinds of FM are heard" },
        { "tune", "semitones", -36, 36, 0, Rate::Control, Curve::Lin, "The whole of it" },
        { "timbre", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How often the wave is folded back on itself" },
        { "symmetry", "", 0, 1, .1f, Rate::Control, Curve::Lin, "The fold off its middle: even partials" },
        { "west", "", 0, 1, .35f, Rate::Control, Curve::Lin, "How long the free hand is: analogue FM, linear and through nought" },
        { "west_ratio", "x", .25f, 12, 1, Rate::Control, Curve::Log, "How fast the modulating oscillator runs, against the note" },
        { "beat", "Hz", -12, 12, .4f, Rate::Control, Curve::Lin, "How often the free hand goes round of itself, and which way" },
        { "hand", "turn", 0, 1, 0, Rate::Control, Curve::Lin, "Where the free hand stands as the key is struck: with the other at 0, against it at a half" },
        { "loose", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How far that is left to chance, and how much the free oscillator drifts" },
        { "index", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How long the locked hand is: digital phase modulation" },
        { "ratio", "x", .25f, 16, 1, Rate::Control, Curve::Log, "How fast the digital operator runs, against the note" },
        { "feedback", "", 0, 1, 0, Rate::Control, Curve::Lin, "The operator bends itself: a sine to a saw, and past that to a roar" },
        { "bite", "s", .01f, 8, .6f, Rate::Control, Curve::Log, "How soon the digital hand has drawn in after the strike. Quicker for high notes" },
        { "rest", "", 0, 1, .25f, Rate::Control, Curve::Lin, "How much of it stays" },
        { "attack", "s", .001f, 6, .002f, Rate::Control, Curve::Log, "How soon the gate is open" },
        { "decay", "s", .02f, 12, .7f, Rate::Control, Curve::Log, "How soon it has shut to where it is held" },
        { "sustain", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How far it stays open while the key is down" },
        { "release", "s", .02f, 12, .5f, Rate::Control, Curve::Log, "How long it goes on when the key is let go" },
        { "ring", "s", .1f, 24, 4, Rate::Control, Curve::Log, "How long the bell rings, at middle C. Longer for low notes" },
        { "touch", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How much a harder key lengthens the hands and deepens the fold" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "fm_in", "", -1, 1, 0, Rate::Audio, Curve::Lin, "A third hand, from a cord" },
    }, { { "out" }, { "free", "The modulating oscillator, a sine" }, { "locked", "The digital operator" }, { "arm_free", "How long the free hand is, in radians" }, { "arm_locked", "How long the locked hand is" }, { "turn", "Where the free hand has got to, 0 to 1" }, { "glow", "How far the gate is open, or the bell still rings" }, { "note", "What it is tuned to, in octaves over 1 Hz" } },
    {}, { 8, 1, true, true }, Life::Player, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Bellwether>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
    return d;
}
S88_UNIT(bellwether)
} // namespace unit
} // namespace s88
