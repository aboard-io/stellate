// TAPROOT (docs/CLONES.md): two oscillators above ground, and under each two roots that are its own pitch divided by a whole number, 1
// to 16: the harmonic series upside down. Four rings divide the song's beat the same way, and each turn of one moves a row
// of four steps on, or the other, or both. A held key is the ground it all stands on, and it starts from the first step.
// RAIN gives each root to its own ring: at nothing all of them go through one envelope, and at the top each falls by itself, a voice
// plucked whenever its ring comes round. SPREAD stands them left and right, each side with a ladder of its own (docs/RACK-MACHINES.md)
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;

// a root's own little filter, which shuts as its pluck does
struct OnePole { double s = 0; double run(double x, double k) { return s += (x - s) * k; } };

struct Taproot : MonoUnit {
    enum { Tune, Bend, Glide, Freq2, Wave1, Wave2, Vol1, Vol2, Root1, Root2, Root3, Root4, Rv1, Rv2, Rv3, Rv4, Cut, Res, EnvAmt, Keys, Fa, Fd, La, Ld, Run, Clock, Ring1, Ring2, Ring3, Ring4, To1, To2, To3, To4, SA1, SA2, SA3, SA4, SB1, SB2, SB3, SB4, Range, Into1, Into2, Scale, Volume, Rain, Drop, Spread, ClockIn, ResetIn };
    static constexpr double JUST12[12] = { 0, 1.1173, 2.0391, 3.1564, 3.8631, 4.9804, 5.9022, 7.0196, 8.1369, 8.8436, 9.9609, 10.8827 }; // (in semitones: 16/15, 9/8, 6/5, 5/4, 4/3, 45/32, 3/2, 8/5, 5/3, 16/9, 15/8)
    Vco v[2], r[4]; int turns[4] = {}, div[4] = { 2, 3, 2, 3 }, divTo[4] = { 2, 3, 2, 3 }; TransistorLadder ladder; Blow filt, loud; Slew lv[6], k, vol, sq[2], thin[2]; double inc[2] = {}, to[2] = {}, g = 0, gTo = 0, freq2 = 0, cut = 9, eA = 0, keys = 0, seq[2] = {}; int step[2] = {}, ringOf[4] = {}, goes[4] = {}, wave[2] = {}, scale = 0, into[2] = {}; long long turned = 0; bool run = true, fresh = false; double fired = 0, lit[4] = {};
    ClockJacks clock; Tick ticked; Blow pluck[4]; OnePole fall[4]; TransistorLadder far; Half half2; Lead dc2; Slew rain, wide_; bool two = false, waits = false;
    void reset() override { anew(*this); rest(); for (int i = 0; i < 2; ++i) { v[i] = Vco(); v[i].ph = .3 * i; drift[i].reset(uint32_t(91 + i), 1.5); step[i] = 0; } for (int i = 0; i < 4; ++i) { r[i] = Vco(); turns[i] = 0; lit[i] = 0; r[i].ph = v[i / 2].ph / 2; } ladder = TransistorLadder(); ladder.lean = .03; ladder.fb.set(0, TAU * 12, 2 * sr); filt = loud = Blow(); clock.rest(); ticked = Tick(); for (int i = 0; i < 4; ++i) { pluck[i] = Blow(); fall[i] = OnePole(); } far = ladder; half2.reset(); dc2 = dc; two = waits = false; }
    void start(const NoteOn& n) override { if (!gate || !n.slur) fresh = true; gate = true; quiet = 0; }
    double tuned(double s) const {
        if (scale == 0) return s; const double o = std::floor(s / 12), in = s - 12 * o; static const int WHITE[8] = { 0, 2, 4, 5, 7, 9, 11, 12 };
        if (scale == 1 || scale == 3) { const int n = int(in + .5); return 12 * o + (n == 12 ? 12 : scale == 1 ? n : JUST12[n]); }
        int best = 0; for (int i = 1; i < 8; ++i) if (std::fabs(WHITE[i] - in) < std::fabs(WHITE[best] - in)) best = i; return 12 * o + (WHITE[best] == 12 ? 12 : scale == 2 ? WHITE[best] : JUST12[WHITE[best]]);
    }
    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], in[Glide]); scale = choice(in, Scale, 4); run = on(in, Run); const auto L = [](double q) { return .55 * q * q; };
        for (int i = 0; i < 2; ++i) { wave[i] = choice(in, Wave1 + i, 2); sq[i].set(wave[i] != 0, first); thin[i].set(width(wave[i]), first); lv[i].set(L(in[Vol1 + i]), first); into[i] = choice(in, Into1 + i, 2); }
        for (int i = 0; i < 4; ++i) { lv[2 + i].set(L(in[Rv1 + i]), first); ringOf[i] = 1 + choice(in, Ring1 + i, 15); goes[i] = choice(in, To1 + i, 3); }
        static const double PER[5] = { 1, 2, 3, 4, 8 }; const double per = PER[choice(in, Clock, 4)]; const long long at = (long long)std::floor(c.song.beat * per + 1e-6);
        held = c.held; if (!held) gate = false; else if (!gate) { gate = true; fresh = true; } // (first: a key that has come up turns nothing more)
        const bool corded = plug(ClockIn), began = fresh && loud.v * shut < 1e-3; const int go = clock.steps(corded, at, 1 / std::max(1e-9, per * c.song.step)); const double rainy = in[Rain];
        if (clock.reset() || fresh) { step[0] = step[1] = 0; turned = 0; waits = true; } // (waits: the first turn is still to come, and with a cord in CLOCK it comes when that says)
        if (gate && run && (go > 0 || (waits && !corded))) {
            turned += waits ? 0 : go; bool move_[2] = {}, any = false; for (int i = 0; i < 4; ++i) if (turned % ringOf[i] == 0) { if (goes[i] || rainy > 0) lit[i] = 1; pluck[i].hit(1 + .08 * dice.draw()); any = true; if (goes[i] & 1) move_[0] = true; if (goes[i] & 2) move_[1] = true; }
            for (int i = 0; i < 2; ++i) if (move_[i] && !waits) step[i] = (step[i] + 1) & 3;
            if (move_[0] || move_[1] || waits || (any && rainy > .5)) { const double how = 1 + .05 * dice.draw(); filt.hit(how); loud.hit(1); }
            waits = false; ticked.go(sr);
        } else if (fresh && !run) { filt.hit(1); loud.hit(1); for (Blow& q : pluck) q.hit(1); waits = false; }
        fresh = false; rain.set(rainy, first); wide_.set(in[Spread], first); two = in[Spread] > 0 || wide_.v > 1e-4; if (!two) { far = ladder; half2 = half; dc2 = dc; }
        for (int i = 0; i < 4; ++i) { pluck[i].set(.002, in[Drop] * std::sqrt(div[i] / 2.), sr); if (std::fabs(fall[i].s) < 1e-18) fall[i].s = 0; } // (the lower it is the longer it takes to fall)
        const double span = 12 * choice(in, Range, 5); for (int i = 0; i < 2; ++i) seq[i] = run ? in[(i ? SB1 : SA1) + step[i]] * span : 0;
        for (int i = 0; i < 4; ++i) { const int o = i / 2; divTo[i] = std::clamp(1 + choice(in, Root1 + i, 15) + (into[o] >= 1 && span > 0 ? int(std::lround(-seq[o] / span * 8)) : 0), 1, 16); if (first || began) div[i] = divTo[i]; } // (from silence it is what it is set to; while it sounds, when its turn is over)
        freq2 = in[Freq2]; const double off[2] = { tuned(into[0] != 1 ? seq[0] : 0), tuned(freq2 + (into[1] != 1 ? seq[1] : 0)) }; for (int i = 0; i < 2; ++i) semis[i] = off[i] / 12;
        cut = s88m::log2(std::max(1., double(in[Cut]))); eA = 8 * in[EnvAmt]; keys = in[Keys]; k.set(4.6 * in[Res], first); filt.set(in[Fa], in[Fd], sr / 4); loud.set(in[La], in[Ld], sr); vol.set(in[Volume], first);
        inK = analog::step(.00103, sr); outK = analog::step(.01735, sr); if (!ladder.sane()) half.reset(); if (!far.sane()) half2.reset(); if (first) { move(true); first = false; }
    }
    double semis[2] = {}; bool held = false; double shut = 1, inK = .02, outK = .0012;
    void move(bool now) {
        slide(); for (int i = 0; i < 2; ++i) to[i] = stepOf(pitch + semis[i] + drift[i].at() / 1200); gTo = gOf(std::min(14.3, cut + keys * (pitch - C4) + eA * filt.run())); for (double& x : lit) x *= .9985; if (now) { inc[0] = to[0]; inc[1] = to[1]; g = gTo; }
    }
    static double width(int w) { return w == 2 ? .18 : .5; }
    void end(const float* in, float* o) override {
        clock.hear(in[ClockIn], in[ResetIn]);
        if (tick == 0) move(false); tick = (tick + 1) & 3; for (int i = 0; i < 2; ++i) inc[i] += (to[i] - inc[i]) * .3; g += (gTo - g) * .4;
        double l[6]; for (int i = 0; i < 6; ++i) l[i] = lv[i].run(); const double kk = k.run(), w = white_(), rn = rain.run(), sp = wide_.run(); double y[2], z[2];
        shut += ((held ? 1 : 0) - shut) * (held ? inK : outK); const double one = loud.run(), e = (rn > 0 ? one + (1 - one) * rn : one) * shut; double wide[2]; for (int i = 0; i < 2; ++i) { v[i].pulse = sq[i].run(.01); v[i].saw = 1 - v[i].pulse; wide[i] = thin[i].run(.01); l[i] *= 1 + (one - 1) * rn; }
        double open[4], near_ = 0; for (int i = 0; i < 4; ++i) { const double p = pluck[i].run(); open[i] = rn > 0 ? .02 + .9 * p * p : 1; l[2 + i] *= 1 + (1.35 * p - 1) * rn; near_ = std::max(near_, p); }
        for (int j = 0; j < 2; ++j) {
            double m = 1e-5 * w, side = 0; for (int i = 0; i < 2; ++i) { Vco& a = v[i]; m += l[i] * a.run(inc[i], wide[i]); }
            for (int i = 0; i < 4; ++i) { // a root turns round with its oscillator, once in DIV of its turns
                const Vco& a = v[i / 2]; Vco& b = r[i]; b.saw = a.saw; b.pulse = a.pulse; bool back = false; if (a.wrapped && ++turns[i] >= div[i]) { turns[i] = 0; back = true; div[i] = divTo[i]; }
                double x = l[2 + i] * b.run(inc[i / 2] / div[i], wide[i / 2], back, a.at); if (rn > 0) { const double d = fall[i].run(x, open[i]); x += (d - x) * rn; } else fall[i].s = x;
                m += x; side += i & 1 ? -x : x;
            }
            y[j] = 1.1 * soft(2.7 * e * ladder.run(.95 * (m + sp * side), g, kk)); if (two) z[j] = 1.1 * soft(2.7 * e * far.run(.95 * (m - sp * side), g, kk));
        }
        const double out = dc.run(half.down(y[0], y[1])), out2 = two ? dc2.run(half2.down(z[0], z[1])) : out, vo = vol.run(); listen(std::max({ e * (1 - rn), rn * near_ * shut, held ? 1. : 0. }));
        o[0] = float(vo * out); o[1] = float(step[0]); o[2] = float(step[1]); for (int i = 0; i < 4; ++i) o[3 + i] = float(lit[i]); o[7] = float(filt.v); o[8] = float(std::max(e * (1 - rn), rn * near_ * shut));
        o[9] = float(vo * out2); o[10] = float(seq[0] / 12); o[11] = float(seq[1] / 12); o[12] = ticked.run();
    }
};
} // namespace

const Decl& taproot() {
    static const Decl d = { "taproot", "Two oscillators and four roots, each its pitch over a whole number; and rhythms divided the same way", {
        dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -12, 12, 0, "The pitch wheel"), dial("glide", "", 0, 1, 0), dial("freq2", "semitones", -24, 24, 7, "Oscillator 2 against the first"), dial("wave1", "", 0, 2, 0, "Saw, square, or narrow, and its roots with it"), dial("wave2", "", 0, 2, 1, "Saw, square, or narrow, and its roots with it"), dial("vol1", "", 0, 1, .7f), dial("vol2", "", 0, 1, .5f),
        dial("root1", "", 0, 15, 1, "Oscillator 1 divided by 1 to 16"), dial("root2", "", 0, 15, 2, "Oscillator 1 divided by 1 to 16"), dial("root3", "", 0, 15, 1, "Oscillator 2 divided by 1 to 16"), dial("root4", "", 0, 15, 3, "Oscillator 2 divided by 1 to 16"), dial("root1_vol", "", 0, 1, .6f), dial("root2_vol", "", 0, 1, .5f), dial("root3_vol", "", 0, 1, .4f), dial("root4_vol", "", 0, 1, .4f),
        span("cutoff", "Hz", 20, 20000, 700), dial("resonance", "", 0, 1, .3f), dial("env", "", 0, 1, .45f), dial("keys", "", 0, 1, .4f), span("filter_attack", "s", .001f, 10, .002f), span("filter_decay", "s", .02f, 10, .5f), span("loud_attack", "s", .001f, 10, .002f), span("loud_decay", "s", .02f, 10, .9f),
        dial("run", "", 0, 1, 1, "On: the rings turn while a key is down. Off: a key is one note"), dial("clock", "", 0, 4, 3, "What the rings divide: quarters, eighths, triplets, sixteenths or their halves"), dial("ring1", "", 0, 15, 2, "Once in so many"), dial("ring2", "", 0, 15, 4), dial("ring3", "", 0, 15, 3), dial("ring4", "", 0, 15, 7),
        dial("to1", "", 0, 3, 1, "Nothing, the first row, the second, both"), dial("to2", "", 0, 3, 2), dial("to3", "", 0, 3, 0), dial("to4", "", 0, 3, 0), dial("a1", "", -1, 1, 0, "The first row"), dial("a2", "", -1, 1, .5833f), dial("a3", "", -1, 1, 1), dial("a4", "", -1, 1, .25f), dial("b1", "", -1, 1, 0, "The second row"), dial("b2", "", -1, 1, -.4167f), dial("b3", "", -1, 1, .5833f), dial("b4", "", -1, 1, .1667f),
        dial("range", "", 0, 5, 1, "How far a step can go, in octaves"), dial("row1_into", "", 0, 2, 0, "The first row moves oscillator 1, its roots, or both"), dial("row2_into", "", 0, 2, 0, "The second row moves oscillator 2, its roots, or both"), dial("scale", "", 0, 4, 1, "Free, twelve to an octave, seven of them, twelve just, seven just"), dial("volume", "", 0, 1, .7f),
        dial("rain", "", 0, 1, 0, "Each root is plucked by its own ring, and falls by itself"), span("drop", "s", .03f, 6, .45f, "How long a root takes to fall"), dial("spread", "", 0, 1, 0, "The roots stand left and right"),
        jack("clock_in", "What the rings divide is this, a rise at a time, and not the song's beat"), jack("reset_in", "Every ring and both rows from the start"),
    }, { { "out" }, { "step_a", "The first row's step" }, { "step_b", "The second row's step" }, { "beat1", "Ring 1 came round" }, { "beat2", "Ring 2 came round" }, { "beat3", "Ring 3 came round" }, { "beat4", "Ring 4 came round" }, { "env", "The filter's envelope" }, { "loud", "The loudness's" }, { "out_r", "The right side" }, { "pitch_a", "The first row's pitch, 1 an octave" }, { "pitch_b", "The second row's" }, { "clock_out", "A pulse for each of what the rings count" } }, {}, { 14, 1, false, true }, Life::Player, made<Taproot> };
    return d;
}
S88_UNIT(taproot)

} // namespace unit
} // namespace s88
