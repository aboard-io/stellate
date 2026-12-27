// CRICKET (docs/CLONES.md): two oscillators that are counters, so they are never out of tune with anything but on purpose and their
// saws have sixteen steps; a filter whose every amplifier is a logic inverter; and two envelopes that can go round by
// themselves. It runs on a battery, and as that goes flat the rails come in and everything bends sooner.
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;

struct Cricket : MonoUnit {
    enum { Tune, Bend, Glide, Foot1, Wave1, Width, Vol1, Foot2, Wave2, Freq2, Vol2, Noise, Cut, Peak, Mode, EnvAmt, LfoAmt, Keys, A1, D1, S1, Again1, A2, D2, S2, R2, Again2, Rate, Wave, PitchLfo, Battery, Volume, Ext, In_ };
    Stair s1, s2; Vco p1, p2; RingFilter f; Contour e1, e2; Slow lfo; Lead in_; Slew is1, is2, v1, v2, no, damp, vol, ext, bat, mix[3]; double inc1 = 0, inc2 = 0, to1 = 0, to2 = 0, g = 0, gTo = 0, foot1 = 0, foot2 = 0, wide = .5, cut = 9, eA = 0, lA = 0, keys = 0, pL = 0, lfoStep = 0, lfoNow = 0; int w1 = 0, w2 = 0, wave = 0; bool again1 = false, again2 = false; double sus1 = 0, sus2 = 0;
    void reset() override { anew(*this); rest(); s1 = s2 = Stair(); p1 = p2 = Vco(); p1.pulse = p2.pulse = 1; s2.ph = p2.ph = .37; s2.k = 5; f.reset(); e1 = e2 = Contour(); e1.over = e2.over = 1.3; lfo = Slow(); lfo.d.r = 9; in_.set(0, TAU * 12, 2 * sr); in_.s = 0; }
    void start(const NoteOn& n) override { if (!gate || !n.slur) e1.at = e2.at = Contour::Up; gate = true; quiet = 0; }
    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], in[Glide]); foot1 = choice(in, Foot1, 4) - 2; foot2 = choice(in, Foot2, 4) - 2 + double(in[Freq2]) / 12; w1 = choice(in, Wave1, 1); w2 = choice(in, Wave2, 1); is1.set(w1, first); is2.set(w2, first); wide = .5 - .44 * in[Width];
        v1.set(.8 * in[Vol1] * in[Vol1], first); v2.set(.8 * in[Vol2] * in[Vol2], first); no.set(.8 * in[Noise] * in[Noise], first);
        cut = s88m::log2(double(in[Cut])) + .085; damp.set(.012 + 1.7 * s88m::pow(1 - in[Peak], 2.2), first); eA = 8 * in[EnvAmt]; lA = 3 * in[LfoAmt]; keys = in[Keys]; bat.set(.4 + .75 * in[Battery], first);
        const int m = choice(in, Mode, 3); mix[0].set(m == 0 || m == 3, first); mix[1].set(m == 1, first); mix[2].set(m == 2 || m == 3, first);
        e1.set(in[A1], in[D1] / 3, in[D1] / 3, sus1 = in[S1], sr / 4); e2.set(in[A2], in[D2] / 3, in[R2] / 3, sus2 = in[S2], sr); again1 = on(in, Again1); again2 = on(in, Again2);
        lfoStep = in[Rate] * 4 / sr; wave = choice(in, Wave, 5); pL = in[PitchLfo] * in[PitchLfo]; vol.set(in[Volume], first); ext.set(3 * in[Ext], first);
        if (!c.held && gate) { gate = false; e1.at = e2.at = Contour::Rest; } if (c.held && !gate) { gate = true; e1.at = e2.at = Contour::Up; }
        if (!f.sane()) half.reset(); if (first) { move(true); first = false; }
    }
    void move(bool now) {
        slide(); lfo.run(lfoStep); lfoNow = wave == 0 ? lfo.sine() : wave == 1 ? lfo.saw() : wave == 2 ? -lfo.saw() : wave == 3 ? lfo.square() : wave == 4 ? dice.draw() : lfo.held;
        if (gate && again1 && e1.at == Contour::Down && e1.v < sus1 + .03) e1.at = Contour::Up; if (gate && again2 && e2.at == Contour::Down && e2.v < sus2 + .03) e2.at = Contour::Up;
        const double p = pitch + pL * lfoNow; to1 = stepOf(p + foot1); to2 = stepOf(p + foot2); gTo = gOf(std::min(14.2, cut + keys * (pitch - C4) + eA * e1.run() + lA * lfoNow)); if (now) { inc1 = to1; inc2 = to2; g = gTo; }
    }
    void end(const float* in, float* o) override {
        if (tick == 0) move(false); tick = (tick + 1) & 3; inc1 += (to1 - inc1) * .3; inc2 += (to2 - inc2) * .3; g += (gTo - g) * .4;
        const double w = dice.draw(), a = v1.run(), b = v2.run(), wa = is1.run(), wb = is2.run(), n = no.run() * w, q = damp.run(), x = ext.run() * soft(in[In_]), L = mix[0].run(), B = mix[1].run(), H = mix[2].run(), e = e2.run(); f.room = bat.run(); double y[2];
        for (int i = 0; i < 2; ++i) {
            const double sa = s1.run(inc1, 16), pa = p1.run(inc1, wide), sb = s2.run(inc2, 16), pb = p2.run(inc2, .5); // (both of each run on, so that a wave can be changed under a note)
            f.run(.75 * in_.run(a * (sa + (pa - sa) * wa) + b * (sb + (pb - sb) * wb) + n + x) + 1e-5 * w, g, q); y[i] = 1.2 * soft(1.7 * e * (L * f.low + B * f.band + H * f.high));
        }
        const double out = dc.run(half.down(y[0], y[1])); listen(e2.v);
        o[0] = float(vol.run() * out); o[1] = float(e1.v); o[2] = float(e2.v); o[3] = float(lfoNow); o[4] = float(std::clamp((s88m::log2(std::max(1e-6, g)) + 11.2) / 11, 0., 1.));
    }
};
} // namespace

const Decl& cricket() {
    static const Decl d = { "cricket", "Two counters for oscillators and a filter of logic chips, on a battery: it rasps, and goes on rasping", {
        dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -7, 7, 0, "The pitch wheel"), dial("glide", "", 0, 1, 0),
        dial("foot1", "", 0, 4, 2, "32', 16', 8', 4', 2'"), dial("wave1", "", 0, 1, 0, "A saw of sixteen steps, or a pulse"), dial("width", "", 0, 1, 0, "Oscillator 1's pulse, from square to a sliver"), dial("vol1", "", 0, 1, .8f),
        dial("foot2", "", 0, 4, 1, "32', 16', 8', 4', 2'"), dial("wave2", "", 0, 1, 1, "A saw of sixteen steps, or a square"), dial("freq2", "semitones", -7, 7, .08f, "Oscillator 2 against the first"), dial("vol2", "", 0, 1, .6f), dial("noise", "", 0, 1, 0),
        span("cutoff", "Hz", 20, 16000, 1200), dial("peak", "", 0, 1, .5f, "It rings, and never quite sings"), dial("mode", "", 0, 3, 0, "Low, band, high, or low and high without the middle"), dial("env", "", -1, 1, .3f, "Envelope 1 to the filter"), dial("lfo", "", 0, 1, 0), dial("keys", "", 0, 1, .4f),
        span("attack1", "s", .001f, 5, .002f), span("decay1", "s", .005f, 10, .4f), dial("sustain1", "", 0, 1, .2f), dial("again1", "", 0, 1, 0, "Envelope 1 goes round and round while a key is down"),
        span("attack2", "s", .001f, 5, .002f), span("decay2", "s", .005f, 10, .5f), dial("sustain2", "", 0, 1, .7f), span("release2", "s", .005f, 10, .08f), dial("again2", "", 0, 1, 0, "Envelope 2 goes round and round while a key is down"),
        span("rate", "Hz", .1f, 30, 5), dial("lfo_wave", "", 0, 5, 0, "Sine, saw, ramp, square, noise, a new throw each turn"), dial("pitch_lfo", "", 0, 1, 0), dial("battery", "", 0, 1, .8f, "Flat, the rails come in and everything bends sooner"), dial("volume", "", 0, 1, .7f), dial("external", "", 0, 1, 0, "The external input's level"),
        { "in", "", -4, 4, 0, Rate::Audio, Curve::Lin, "A sound of your own, through the filter" },
    }, { { "out" }, { "env1", "Envelope 1" }, { "env2", "Envelope 2" }, { "lfo", "The slow oscillator" }, { "at", "Where the filter is, 0 to 1" } }, {}, { 10, 1, false, true }, Life::Player, made<Cricket> };
    return d;
}
S88_UNIT(cricket)

} // namespace unit
} // namespace s88
