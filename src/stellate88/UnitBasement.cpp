// BASEMENT (docs/CLONES.md): one oscillator, and all it can be at once: a saw, a pulse, and a square one or two octaves down that is
// not another oscillator but a counter under this one, so it can never drift from it. A slider for each into four stages in
// a row, one envelope for the filter and the sound, one slow oscillator. How the envelope starts is a switch: at every
// key, only at the first of a run, or at every turn of the slow oscillator.
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;
constexpr Chip CHIP_HOUSE = { 2.9, .02, 1e9, 3, 1, .02, .3 }; // (its bends chosen, not measured)

struct Basement : MonoUnit {
    enum { Tune, Bend, Glide, Foot, Saw, Pulse, Sub, SubShape, Noise, Width, WidthBy, Cut, Res, EnvAmt, LfoAmt, Keys, A, D, S, R, Start, AmpGate, Rate, Wave, PitchLfo, Volume, Ext, In_ };
    Vco v, pv; Divider sub; FilterChip f; Contour env, door; Slow lfo; Slew saw, pul, su, no, k, vol, ext, wide, door_; Lead in_; double inc = 0, incTo = 0, g = 0, gTo = 0, foot = 0, cut = 9, eA = 0, lA = 0, keys = 0, pL = 0, lfoStep = 0, lfoNow = 0, white = 0, whiteK = .5, widthOf = 0; int shape = 0, wave = 0, by = 0, starts = 0; bool byGate = false;
    void reset() override { anew(*this); rest(); whiteK = 1 - s88m::exp(-33271.06 / sr); v = pv = Vco(); v.saw = pv.pulse = 1; v.ph = pv.ph = .4; sub = Divider(); f.reset(); env = door = Contour(); env.over = 1.3; door.over = 1.1; lfo = Slow(); lfo.d.r = 3; drift[0].reset(41, 1.5); in_.set(0, TAU * 6, 2 * sr); in_.s = 0; }
    void start(const NoteOn& n) override { if (!gate || !n.slur || starts == 0) env.at = Contour::Up; if (!gate) lfo.ph = 0; door.at = Contour::Up; gate = true; quiet = 0; }
    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], in[Glide]); foot = choice(in, Foot, 3) - 1;
        const auto slider = [](double q) { return q * q * (.5 + .5 * q); }; // (a level's, slow at the foot)
        saw.set(.62 * slider(in[Saw]), first); pul.set(.55 * slider(in[Pulse]), first); su.set(.62 * slider(in[Sub]), first); no.set(.9 * slider(in[Noise]), first); shape = choice(in, SubShape, 2);
        by = choice(in, WidthBy, 2); widthOf = in[Width]; if (by == 0) wide.set(.5 - .45 * widthOf, first);
        k.set(4.6 * s88m::pow(std::max(1e-6f, in[Res]), 1.3), first);
        cut = s88m::log2(double(in[Cut])) + .07 * std::clamp((k.to - 4) / .6, 0., 1.); // (singing, the stages bend and it would fall flat: trimmed, as the makers did)
        eA = 9 * in[EnvAmt]; lA = 3.5 * in[LfoAmt]; keys = in[Keys];
        env.set(in[A], in[D] / 3, in[R] / 3, in[S], sr); door.set(.001, .01, .004, 1, sr); byGate = on(in, AmpGate); door_.set(byGate, first); starts = choice(in, Start, 2); lfoStep = in[Rate] * 4 / sr; wave = choice(in, Wave, 3); pL = in[PitchLfo] * in[PitchLfo]; vol.set(in[Volume], first); ext.set(3 * in[Ext], first);
        if (!c.held && gate) { gate = false; env.at = door.at = Contour::Rest; } if (c.held && !gate) { gate = true; env.at = door.at = Contour::Up; }
        if (!f.sane()) half.reset(); if (first) { move(true); first = false; }
    }
    void move(bool now) {
        slide(); if (lfo.run(lfoStep) && gate && starts == 2) env.at = Contour::Up; white += (white_() - white) * whiteK; lfoNow = wave == 0 ? lfo.tri() : wave == 1 ? lfo.square() : wave == 2 ? lfo.held : white * 1.6;
        if (by) wide.to = .5 - .45 * widthOf * (by == 1 ? .5 + .5 * std::clamp(lfoNow, -1., 1.) : env.v);
        incTo = stepOf(pitch + foot + drift[0].at() / 1200 + pL * lfoNow); gTo = gOf(std::min(14.4, cut + keys * (pitch - C4) + eA * env.v + lA * lfoNow)); if (now) { inc = incTo; g = gTo; wide.v = wide.to; }
    }
    void end(const float* in, float* o) override {
        if (tick == 0) move(false); tick = (tick + 1) & 3; inc += (incTo - inc) * .3; g += (gTo - g) * .4;
        const double w = white_(), s = saw.run(), p = pul.run(), u = su.run(), n = no.run() * w, kk = k.run(), d = wide.run(.01), x = ext.run() * soft(in[In_]); double y[2], under = 0; const double e = env.run(), dr = door.run(), l = e + (dr - e) * door_.run(.01);
        for (int i = 0; i < 2; ++i) {
            const double a = v.run(inc, .5); const double b = pv.run(inc, d, v.wrapped, v.at);
            under = sub.run(v.wrapped, v.at, shape == 0 ? 2 : 4, shape == 2 ? 1 : shape == 0 ? 1 : 2);
            y[i] = 1.1 * soft(1.35 * l * f.run(1.25 * in_.run(s * a + p * b + u * under + n + x) + 1e-5 * w, g, kk, CHIP_HOUSE, POLES[0]));
        }
        const double out = dc.run(half.down(y[0], y[1])); listen(l);
        o[0] = float(vol.run() * out); o[1] = float(e); o[2] = float(std::clamp(lfoNow, -1., 1.)); o[3] = float(under * .5); o[4] = float(std::clamp((s88m::log2(std::max(1e-6, g)) + 11.2) / 11, 0., 1.));
    }
};
} // namespace

const Decl& basement() {
    static const Decl d = { "basement", "One oscillator and what is under it: a saw, a pulse and a sub that is counted, not tuned, on a slider each", {
        dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -12, 12, 0, "The pitch wheel"), dial("glide", "", 0, 1, 0), dial("range", "", 0, 3, 1, "16', 8', 4', 2'"),
        dial("saw", "", 0, 1, .7f), dial("pulse", "", 0, 1, 0), dial("sub", "", 0, 1, .6f, "The octave under"), dial("sub_shape", "", 0, 2, 0, "A square one octave down, a square two down, a narrow pulse two down"), dial("noise", "", 0, 1, 0),
        dial("width", "", 0, 1, .3f, "The pulse, from square to a sliver"), dial("width_by", "", 0, 2, 0, "What moves it: a hand, the slow oscillator, or the envelope"),
        span("cutoff", "Hz", 10, 20000, 900), dial("resonance", "", 0, 1, .3f, "It sings from 9"), dial("env", "", 0, 1, .4f, "How far the envelope opens the filter"), dial("lfo", "", 0, 1, 0, "How far the slow oscillator moves it"), dial("keys", "", 0, 1, .5f, "How much it follows the keyboard"),
        span("attack", "s", .0015f, 4, .002f), span("decay", "s", .002f, 10, .4f), dial("sustain", "", 0, 1, .4f), span("release", "s", .002f, 10, .1f),
        dial("start", "", 0, 2, 0, "The envelope starts at every key, at the first of a run, or at each turn of the slow oscillator"), dial("amp_gate", "", 0, 1, 0, "The loudness: the envelope's, or on and off with the key"),
        span("rate", "Hz", .1f, 30, 5), dial("lfo_wave", "", 0, 3, 0, "Triangle, square, a new throw each turn, noise"), dial("pitch_lfo", "", 0, 1, 0), dial("volume", "", 0, 1, .7f), dial("external", "", 0, 1, 0, "The external input's level"),
        { "in", "", -4, 4, 0, Rate::Audio, Curve::Lin, "A sound of your own, through the filter" },
    }, { { "out" }, { "env", "The envelope" }, { "lfo", "The slow oscillator" }, { "sub", "The sub by itself" }, { "at", "Where the filter is, 0 to 1" } }, {}, { 9, 1, false, true }, Life::Player, made<Basement> };
    return d;
}
S88_UNIT(basement)

} // namespace unit
} // namespace s88
