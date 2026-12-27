// TRIPHAMMER (docs/CLONES.md): a wheel of eight cams, each with a pitch and a force, that trips one hammer after another while a key is
// down. What it strikes: two oscillators, the first able to bend the second and to set it back to its start, and noise, into
// a ladder that is a low-pass or a high-pass. Three blows of its own fall away, for the pitch, the filter and the loudness.
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;

struct Triphammer : MonoUnit {
    enum { Tune, Bend, P1, P2, P3, P4, P5, P6, P7, P8, F1, F2, F3, F4, F5, F6, F7, F8, Run, Clock, Count, Freq1, Wave1, Vol1, Freq2, Wave2, Vol2, Fm, Sync, Noise, PitchDecay, Env1, Env2, Cut, Res, High, FilterDecay, FilterEnv, NoiseMod, ForceMod, Slowly, Decay, Volume, Follow };
    Vco a, b; TransistorLadder ladder; Blow bp, bf, bl; Slew v1, v2, no, k, fm, nm, vol, hi, sq1, sq2; double inc1 = 0, inc2 = 0, to1 = 0, to2 = 0, base = 9, baseTo = 9, cut = 9, f1 = 0, f2 = 0, e1 = 0, e2 = 0, eF = 0, force = 1, stepPitch = 0, fMod = 0, shut = 1; int cam = -1, w1 = 0, w2 = 0; long long seen = -1; bool fresh = false, sync = false, held = false; double was = 0, seenForce = 0;
    void reset() override { anew(*this); rest(); a = b = Vco(); drift[0].reset(131, 3); drift[1].reset(137, 3); ladder = TransistorLadder(); ladder.lean = .04; ladder.fb.set(0, TAU * 12, 2 * sr); bp = bf = bl = Blow(); cam = -1; seen = -1; was = 0; shut = 1; }
    void start(const NoteOn& n) override { if (!gate || !n.slur || !turning) fresh = true; gate = true; quiet = 0; vel = n.vel; }
    double vel = 1, inK = .05, outK = .0008; bool turning = true;
    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], 0); const bool run = turning = on(in, Run); const int count = 1 + choice(in, Count, 7); static const double PER[5] = { 1, 2, 3, 4, 8 };
        const double per = PER[choice(in, Clock, 4)]; const long long at = (long long)std::floor(c.song.beat * per + 1e-6);
        held = c.held; if (!held) gate = false; else if (!gate) { gate = true; fresh = true; } // (first: a key that has come up trips nothing more)
        // running, a key starts it from the first cam; still, every key trips the next one
        if (fresh || (gate && run && at != seen)) {
            cam = fresh && run ? 0 : (cam + 1) % count; const double how = in[F1 + cam];
            if (how > .001) { stepPitch = in[P1 + cam] / 12; /* (a cam that misses leaves the note alone) */ force = s88m::pow(how * (.4 + .6 * vel), 1.3); bp.hit(1); bf.hit(1 - in[ForceMod] + in[ForceMod] * force); bl.hit(force * (1 + .06 * dice.draw())); /* (both run on: started again they clicked over a tail that still rang) */ seenForce = force; }
        }
        seen = at; fresh = false;
        w1 = choice(in, Wave1, 1); w2 = choice(in, Wave2, 1); sq1.set(w1, first); sq2.set(w2, first); f1 = in[Freq1] / 12; f2 = in[Freq2] / 12; e1 = 5 * in[Env1]; e2 = 5 * in[Env2]; sync = on(in, Sync);
        const auto L = [](double q) { return .75 * q * q; }; v1.set(L(in[Vol1]), first); v2.set(L(in[Vol2]), first); no.set(1.2 * L(in[Noise]), first); fm.set(5 * in[Fm] * in[Fm], first); nm.set(4 * in[NoiseMod] * in[NoiseMod], first); hi.set(on(in, High), first); vol.set(in[Volume], first);
        cut = s88m::log2(double(in[Cut])) + in[Follow] * (pitchTo - C4 + 1); k.set(4.5 * in[Res], first); eF = 7 * in[FilterEnv]; bp.set(.0006, in[PitchDecay], sr / 4); bf.set(.0008, in[FilterDecay], sr / 4); bl.set(on(in, Slowly) ? .03 : .0012, in[Decay], sr);
        inK = step(.000406, sr); outK = step(.02603, sr); if (!ladder.sane()) half.reset(); if (first) { move(true); first = false; }
    }
    void move(bool now) { slide(); const double e = bp.run(), p = pitch - 2 + stepPitch; to1 = stepOf(p + f1 + drift[0].at() / 1200 + e1 * e); to2 = stepOf(p + f2 + drift[1].at() / 1200 + e2 * e); baseTo = cut + eF * bf.run(); if (now) { inc1 = to1; inc2 = to2; base = baseTo; } }
    void end(const float*, float* o) override {
        if (tick == 0) move(false); tick = (tick + 1) & 3; inc1 += (to1 - inc1) * .4; inc2 += (to2 - inc2) * .4; base += (baseTo - base) * .4;
        const double w = white_(), x1 = v1.run(), x2 = v2.run(), n = no.run() * w, kk = k.run(), m = fm.run(), q = nm.run(), h = hi.run(), g = gOf(std::min(14.4, base + q * w)); double y[2];
        shut += ((held ? 1 : 0) - shut) * (held ? inK : outK); const double e = bl.run() * shut;
        a.pulse = sq1.run(.01); a.tri = 1 - a.pulse; b.pulse = sq2.run(.01); b.tri = 1 - b.pulse;
        for (int i = 0; i < 2; ++i) {
            const double A = a.run(inc1, .5), B = b.run(m > 1e-4 ? inc2 * s88m::exp2(m * was) : inc2, .5, sync && a.wrapped, a.at); was = A;
            const double in_ = 1.1 * (x1 * A + x2 * B + n) + 1e-5 * w, low = ladder.run(in_, g, kk); // (the stages mixed: (1 - p)^4)
            y[i] = 1.12 * soft(3. * e * (low * (1 - h) * 2 + h * .8 * (soft(ladder.u) - 4 * ladder.v[0] + 6 * ladder.v[1] - 4 * ladder.v[2] + ladder.v[3])));
        }
        const double out = dc.run(half.down(y[0], y[1])); listen(std::max(e, held ? 1. : 0.));
        o[0] = float(vol.run() * out); o[1] = float(std::max(0, cam)); o[2] = float(e); o[3] = float(bp.v); o[4] = float(bf.v);
    }
};
} // namespace

const Decl& triphammer() {
    static const Decl d = { "triphammer", "A wheel of eight cams that trips a hammer: two oscillators, noise and a ladder, struck again and again while a key is down", {
        dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -12, 12, 0, "The pitch wheel"),
        dial("pitch1", "semitones", -24, 24, 0), dial("pitch2", "semitones", -24, 24, 0), dial("pitch3", "semitones", -24, 24, 12), dial("pitch4", "semitones", -24, 24, 0), dial("pitch5", "semitones", -24, 24, 0), dial("pitch6", "semitones", -24, 24, 3), dial("pitch7", "semitones", -24, 24, 12), dial("pitch8", "semitones", -24, 24, -5),
        dial("force1", "", 0, 1, 1, "How far the cam lifts the hammer; at nothing, it misses"), dial("force2", "", 0, 1, .4f), dial("force3", "", 0, 1, .7f), dial("force4", "", 0, 1, 0), dial("force5", "", 0, 1, .8f), dial("force6", "", 0, 1, .5f), dial("force7", "", 0, 1, .7f), dial("force8", "", 0, 1, .4f),
        dial("run", "", 0, 1, 1, "On: the wheel turns while a key is down. Off: every key trips the next cam"), dial("clock", "", 0, 4, 3, "Quarters, eighths, triplets, sixteenths, or half of those"), dial("cams", "", 0, 7, 7, "How many there are, 1 to 8"),
        dial("freq1", "semitones", -36, 36, 0), dial("wave1", "", 0, 1, 0, "Triangle, or square"), dial("vol1", "", 0, 1, .8f), dial("freq2", "semitones", -36, 36, 7), dial("wave2", "", 0, 1, 0, "Triangle, or square"), dial("vol2", "", 0, 1, .4f), dial("fm", "", 0, 1, 0, "The first bends the second"), dial("lock", "", 0, 1, 0, "The first sets the second back to its start"), dial("noise", "", 0, 1, .1f),
        span("pitch_decay", "s", .005f, 10, .08f), dial("env1", "", -1, 1, .18f, "The pitch's blow to oscillator 1, five octaves at the end"), dial("env2", "", -1, 1, .18f, "And to oscillator 2"),
        span("cutoff", "Hz", 20, 20000, 700), dial("resonance", "", 0, 1, .4f), dial("high", "", 0, 1, 0, "The ladder cuts from below"), span("filter_decay", "s", .005f, 10, .15f), dial("filter_env", "", -1, 1, .4f), dial("noise_mod", "", 0, 1, 0, "Noise shakes the filter"), dial("force_mod", "", 0, 1, .6f, "A harder blow opens it further"),
        dial("slowly", "", 0, 1, 0, "The hammer leans, and does not strike"), span("decay", "s", .01f, 10, .5f), dial("volume", "", 0, 1, .7f), dial("keys", "", 0, 1, .3f, "How much the filter follows the keyboard"),
    }, { { "out" }, { "cam", "Which cam" }, { "blow", "The loudness's blow" }, { "pitch_blow", "The pitch's" }, { "filter_blow", "The filter's" } }, {}, { 9, 1, false, true }, Life::Player, made<Triphammer> };
    return d;
}
S88_UNIT(triphammer)

} // namespace unit
} // namespace s88
