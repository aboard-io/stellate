// TANDEM (docs/CLONES.md): two oscillators on two keys. With one key down both play it; with two, the first takes the lowest and the
// second the highest. One filter for the pair, in three versions as its makers changed their minds: a ring of two stages, a
// ladder of transistors, and four amplifiers in a row, the last two shut above 14 kHz by a mistake that became the sound.
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;
constexpr Chip CHIP_LATE = { 3, .015, 1e9, 3.5, 1.1, .03, 0 }; // (its bends chosen, not measured)

struct Tandem : MonoUnit {
    enum { Tune, Bend, Glide, Freq1, Freq2, Sync, Width, Wave1, Vol1, Wave2, Vol2, Third, ThirdIs, Low, Version, Cut, Res, EnvAmt, LfoAmt, StepAmt, Keys, A, D, S, R, Swell, Fade, By, Rate, PitchLfo, PitchStep, SyncEnv, WidthLfo, Lag, Volume, Split, In_ };
    Vco a, b; RingFilter ring; TransistorLadder ladder; FilterChip chip; Contour env, ar; Slow lfo; Lead low; Slew v1, v2, v3, k, vol, d, sq1, sq2, which, door; double inc1 = 0, inc2 = 0, to1 = 0, to2 = 0, g = 0, gTo = 0, f1 = 0, f2 = 0, cut = 9, eA = 0, lA = 0, sA = 0, keys = 0, pL = 0, pS = 0, sE = 0, wL = 0, lfoStep = 0, thrown = 0, held = 0, lag = 1, width = 0, p1 = 0, p2 = 0; int version = 0, was = 0, third = 0; double turned = 1; bool sync = false, byAr = false, split = true;
    void reset() override { anew(*this); rest(); a = b = Vco(); b.ph = .6; drift[0].reset(61, 2.5); drift[1].reset(73, 2.5); ring = RingFilter(); ring.gain = 300; ring.lean = .04; ring.room = 2.2; ring.swing = 3; ring.grip = .5; ladder = TransistorLadder(); ladder.lean = .03; ladder.fb.set(0, TAU * 4, 2 * sr); chip.reset(); env = ar = Contour(); env.over = ar.over = 1.4; lfo = Slow(); lfo.d.r = 21; low.s = 0; thrown = held = 0; was = version; turned = 1; }
    // the two squares multiplied: it turns over wherever either does, and each turn is rounded where in the sample it falls
    Rounded turn; bool upA = true, upB = true;
    double ring_(double dd) {
        const auto when = [&](const Vco& v, double inc, bool reset) { return reset ? a.at : v.wrapped ? v.at : std::clamp((v.ph - (v.saw > .5 ? .5 : dd)) / inc, 0., 1.); };
        const bool nowA = a.plain > 0, nowB = b.plain > 0, flipA = nowA != upA, flipB = nowB != upB; double at[2] = { flipA ? when(a, inc1, false) : 0, flipB ? when(b, inc2, sync && a.wrapped) : 0 }, was_ = upA == upB ? 1 : -1;
        const bool bFirst = at[1] > at[0]; for (int i = 0; i < 2; ++i) { const bool isB = bFirst == (i == 0); if (isB ? flipB : flipA) { turn.c.jump(at[isB], -2 * was_); was_ = -was_; } }
        upA = nowA; upB = nowB; return turn.put(was_);
    }
    void start(const NoteOn& n) override { if (!gate || !n.slur) env.at = ar.at = Contour::Up; gate = true; quiet = 0; }
    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], in[Glide]); f1 = in[Freq1] / 12; f2 = in[Freq2] / 12; sync = on(in, Sync); width = in[Width]; split = on(in, Split);
        sq1.set(choice(in, Wave1, 1), first); sq2.set(choice(in, Wave2, 1), first); third = choice(in, ThirdIs, 1); which.set(third, first); const auto L = [](double q) { return .6 * q * q; };
        v1.set(L(in[Vol1]), first); v2.set(L(in[Vol2]), first); v3.set(1.3 * L(in[Third]), first); low.set(0, TAU * std::max(5.f, in[Low]), 2 * sr);
        // (another ring: the chain goes over in 12 ms, both of them turning)
        if (const int v = choice(in, Version, 2); v != version && (first || turned >= 1)) { /* (one that is chosen meanwhile waits for it) */ was = version; version = v; turned = first ? 1 : 0; }
        cut = s88m::log2(double(in[Cut])) + (version == 0 ? .018 : version == 2 ? .056 * std::clamp((in[Res] - .87) / .13, 0., 1.) : 0); k.set(in[Res], first); eA = 9 * in[EnvAmt]; lA = 3 * in[LfoAmt]; sA = 4 * in[StepAmt]; keys = in[Keys]; byAr = on(in, By); door.set(byAr, first);
        env.set(in[A], in[D] / 3, in[R] / 3, in[S], sr); ar.set(in[Swell], 1, in[Fade] / 3, 1, sr); lfoStep = in[Rate] * 4 / sr; pL = in[PitchLfo] * in[PitchLfo]; pS = in[PitchStep]; sE = 3 * in[SyncEnv]; wL = in[WidthLfo]; const double q = in[Lag]; lag = q <= 0 ? 1 : step(q * q, sr / 4); vol.set(in[Volume], first);
        if (!c.held && gate) { gate = false; env.at = ar.at = Contour::Rest; } if (c.held && !gate) { gate = true; env.at = ar.at = Contour::Up; }
        if (!ring.sane() || !ladder.sane() || !chip.sane()) half.reset(); if (first) { move(true); first = false; }
    }
    void move(bool now) {
        slide(); if (lfo.run(lfoStep)) thrown = lfo.held; held += (thrown - held) * lag; const double l = lfo.sine(), e = env.v, lo = pitch + std::min(0., over), hi = pitch + std::max(0., over);
        p1 = split ? lo : pitch; p2 = split ? hi : pitch; to1 = stepOf(p1 + f1 + drift[0].at() / 1200 + pL * l + pS * held); to2 = stepOf(p2 + f2 + drift[1].at() / 1200 + pL * l + pS * held + sE * e); d.to = std::clamp(.5 - .45 * width - .4 * wL * (.5 + .5 * l), .04, .5);
        // (the last two of the makers' three stop short of the top)
        const double c = std::min(version == 0 ? 14.6 : 13.7, cut + keys * (p1 - C4) + eA * e + lA * l + sA * held); gTo = gOf(c); if (now) { inc1 = to1; inc2 = to2; g = gTo; d.v = d.to; }
    }
    void end(const float* in, float* o) override {
        if (tick == 0) move(false); tick = (tick + 1) & 3; inc1 += (to1 - inc1) * .3; inc2 += (to2 - inc2) * .3; g += (gTo - g) * .4;
        const double w = white_(), x1 = v1.run(), x2 = v2.run(), x3 = v3.run(), res = k.run(), dd = d.run(.01), x = 1.4 * soft(in[In_]), e = env.run(), s = ar.run(), l = e + (s - e) * door.run(.003), other = which.run(.01); double y[2]; a.pulse = sq1.run(.01); a.saw = 1 - a.pulse; b.pulse = sq2.run(.01); b.saw = 1 - b.pulse; if (turned < 1) turned = std::min(1., turned + 1 / (.012 * sr));
        for (int i = 0; i < 2; ++i) {
            const double A = a.run(inc1, dd), B = b.run(inc2, dd, sync && a.wrapped, a.at), ringed = .8 * ring_(dd), m = low.run(x1 * A + x2 * B + x3 * (ringed + (w * 1.2 - ringed) * other) + x) + 1e-5 * w;
            const auto through = [&](int v) {
                if (v == 0) { ring.sing = std::max(0., res - .9) * .8; ring.run(1.5 * m, g, 1.6 * (1 - res) * (1 - res) + .004); return double(.85 * ring.low); }
                return v == 1 ? double(2.1 * ladder.run(1.1 * m, g, 4.6 * res)) : double(1.45 * chip.run(1.1 * m, g, 4.6 * res, CHIP_LATE, POLES[0]));
            };
            y[i] = through(version); if (turned < 1) y[i] = turned * y[i] + (1 - turned) * through(was);
            y[i] = 1.15 * soft(1.25 * l * y[i]);
        }
        const double out = dc.run(half.down(y[0], y[1])); listen(l);
        o[0] = float(vol.run() * out); o[1] = float(std::clamp((p1 - 5) / 7, 0., 1.)); o[2] = float(std::clamp((p2 - 5) / 7, 0., 1.)); o[3] = float(e); o[4] = float(lfo.sine()); o[5] = float(held); o[6] = float(std::clamp((s88m::log2(std::max(1e-6, g)) + 11.2) / 11, 0., 1.));
    }
};
} // namespace

const Decl& tandem() {
    static const Decl d = { "tandem", "Two oscillators on two keys and one filter for both, in the three versions its makers went through", {
        dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -12, 12, 0, "The pitch wheel"), dial("glide", "", 0, 1, 0), dial("freq1", "semitones", -24, 24, 0), dial("freq2", "semitones", -24, 24, .06f), dial("lock", "", 0, 1, 0, "The first sets the second back to its start"), dial("width", "", 0, 1, 0, "Both pulses, from square to a sliver"),
        dial("wave1", "", 0, 1, 0, "Saw, or pulse"), dial("vol1", "", 0, 1, .75f), dial("wave2", "", 0, 1, 0, "Saw, or pulse"), dial("vol2", "", 0, 1, .7f), dial("third", "", 0, 1, 0, "The ring, or noise"), dial("third_is", "", 0, 1, 0, "Two squares multiplied, or white noise"),
        span("low_cut", "Hz", 16, 8000, 16, "A plain high-pass, 6 dB an octave"), dial("version", "", 0, 2, 1, "Two stages in a ring, a ladder, or four in a row"), span("cutoff", "Hz", 16, 16000, 1400), dial("resonance", "", 0, 1, .35f), dial("env", "", 0, 1, .4f), dial("lfo", "", 0, 1, 0), dial("steps", "", 0, 1, 0, "The thrown steps to the filter"), dial("keys", "", 0, 1, .4f),
        span("attack", "s", .002f, 5, .005f), span("decay", "s", .01f, 8, .5f), dial("sustain", "", 0, 1, .5f), span("release", "s", .015f, 10, .2f), span("swell", "s", .002f, 5, .005f, "The plainer envelope: up"), span("fade", "s", .01f, 8, .1f, "And down"), dial("loud_by", "", 0, 1, 0, "The loudness: the first envelope's, or the plainer one's"),
        span("rate", "Hz", .2f, 20, 5), dial("pitch_lfo", "", 0, 1, 0), dial("pitch_steps", "", 0, 1, 0, "A new throw at each turn of the slow oscillator, to both pitches"), dial("sync_env", "", 0, 1, 0, "The envelope to oscillator 2: what a sync is for"), dial("width_lfo", "", 0, 1, 0), dial("lag", "", 0, 1, 0, "The throws rounded off"), dial("volume", "", 0, 1, .7f), dial("two_keys", "", 0, 1, 1, "Two keys held are two notes"),
        { "in", "", -4, 4, 0, Rate::Audio, Curve::Lin, "A sound of your own, through the filter" },
    }, { { "out" }, { "low", "The lower key" }, { "high", "The upper key" }, { "env", "The first envelope" }, { "lfo", "The slow oscillator" }, { "step", "The last throw" }, { "at", "Where the filter is, 0 to 1" } }, {}, { 11, 1, false, true }, Life::Player, made<Tandem> };
    return d;
}
S88_UNIT(tandem)

} // namespace unit
} // namespace s88
