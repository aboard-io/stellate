// SNAPPER (docs/CLONES.md): two oscillators and two filters in a row, a high-pass and then a low-pass, each made of one amplifier and
// two capacitors with a pair of diodes to hold it back. What is between the two is what is heard. Quiet, either will sing;
// loud, the sound takes the diodes and the peak goes under. The second envelope and the slow oscillator can move
// both jaws, each its own way. CHIP is the first maker's part, or the later one's, which bends less and rings rounder.
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;

struct Snapper : MonoUnit {
    enum { Tune, Bend, Glide, Wave1, Foot1, Width, Vol1, Wave2, Foot2, Freq2, Vol2, Ring, HpCut, HpPeak, LpCut, LpPeak, Keys, HpEnv, LpEnv, HpLfo, LpLfo, Hold, A2, D2, S2, R2, Wait1, A1, R1, PitchEnv, Rate, Shape, PitchLfo, Drive, Late, Volume, Ext, In_ };
    Vco a, b; Slow lfo; Contour env; PairHigh hp; PairLow lp; Lead mixDc; int w1 = 1, w2 = 0;
    Slew sa, ta, pa, na, sb, pb, lately, v1, v2, ring, kh, kl, vol, drive, ext; double incA = 0, incB = 0, toA = 0, toB = 0, gh = 0, gl = 0, ghTo = 0, glTo = 0, width = .5, cutH = 5, cutL = 13, up2 = 0, foot1 = 1;
    double e1 = 0, wait = 0, waited = 0, atk1 = 1, rel1 = 1, held2 = 0, hold = 0, lfoStep = 0, pink = 0, seenH = 0, seenL = 0, lfoNow = 0, pinkK = .3; bool late = false, keep = false;
    void reset() override { anew(*this); rest(); a = b = Vco(); a.ph = .3; b.ph = .7; drift[0].reset(11, 2); drift[1].reset(23, 2); lfo = Slow(); lfo.d.r = 5; env = Contour(); env.over = 1.4; hp.reset(); lp.reset(); mixDc.set(0, TAU * 5, 2 * sr); mixDc.s = 0; e1 = waited = held2 = 0; pink = 0; pinkK = 1 - s88m::exp(-17120.4 / sr); }
    void start(const NoteOn& n) override { if (!n.slur || !gate) { env.at = Contour::Up; waited = 0; keep = true; if (!gate) e1 = 0; } gate = true; quiet = 0; }
    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], in[Glide]);
        w1 = choice(in, Wave1, 3); w2 = choice(in, Wave2, 3); foot1 = choice(in, Foot1, 3) - 2; up2 = choice(in, Foot2, 3) - 1 + double(in[Freq2]) / 12; width = .5 - .46 * in[Width];
        v1.set(.55 * in[Vol1] * in[Vol1] * 1.4, first); v2.set(w2 == 3 ? 0 : .55 * in[Vol2] * in[Vol2] * 1.4, first); ring.set(w2 == 3 ? .9 * in[Vol2] * in[Vol2] : 0, first); ring.to += .9 * in[Ring] * in[Ring];
        sa.set(w1 == 1, first); ta.set(w1 == 0, first); pa.set(w1 == 2, first); na.set(w1 == 3, first); sb.set(w2 == 0, first); pb.set(w2 != 0, first); b.tri = 0;
        late = on(in, Late); lately.set(late, first);
        // (it sings from nine marks, and past them it takes charge)
        const auto K = [&](double q) { return q < .9 ? 2 * s88m::pow(std::max(1e-6, q / .9), .55) : 2 + 3.2 * (q - .9); }; kh.set(K(in[HpPeak]), first); kl.set(K(in[LpPeak]), first);
        cutH = s88m::log2(double(in[HpCut])); cutL = s88m::log2(double(in[LpCut])); drive.set(s88m::exp2(4 * in[Drive] - 1), first); vol.set(in[Volume], first); ext.set(3 * in[Ext], first);
        env.set(in[A2], in[D2] / 3, in[R2] / 3, in[S2], sr / 4); hold = in[Hold]; if (keep) { held2 = hold; keep = false; } wait = in[Wait1]; atk1 = 4 / (std::max(.001, double(in[A1])) * sr); rel1 = step(in[R1] / 3, sr / 4); lfoStep = in[Rate] * 4 / sr;
        if (!c.held && gate) gate = false; if (c.held && !gate) { gate = true; env.at = Contour::Up; waited = 0; held2 = hold; }
        keysK = in[Keys]; envH = 9 * in[HpEnv]; envL = 9 * in[LpEnv]; lfoH = 4 * in[HpLfo]; lfoL = 4 * in[LpLfo]; pEnv = in[PitchEnv] / 12; pLfo = in[PitchLfo] * in[PitchLfo]; shape = in[Shape];
        if (!hp.sane() || !lp.sane()) half.reset();
        if (first) { move(true); first = false; }
    }
    double keysK = 0, envH = 0, envL = 0, lfoH = 0, lfoL = 0, pEnv = 0, pLfo = 0, shape = .5;
    void move(bool now) {
        slide(); lfo.run(lfoStep); const double q = std::clamp(shape, .02, .98); lfoNow = lfo.ph < q ? 2 * lfo.ph / q - 1 : 1 - 2 * (lfo.ph - q) / (1 - q);
        if (gate) { waited += 4 / sr; if (waited > wait) e1 = std::min(1., e1 + atk1); } else e1 -= e1 * rel1;
        if (!gate && env.at != Contour::Rest) { held2 -= 4 / sr; if (held2 <= 0) env.at = Contour::Rest; }
        const double e = env.run(), k = keysK * (pitch - C4), p = pitch + pEnv * e1 + pLfo * lfoNow;
        toA = stepOf(p + foot1 + drift[0].at() / 1200); toB = stepOf(p + up2 + drift[1].at() / 1200); seenH = std::clamp(cutH + k + envH * e + lfoH * lfoNow, 2.5, 14.6); seenL = std::clamp(cutL + k + envL * e + lfoL * lfoNow, 2.5, 14.6);
        ghTo = gOf(seenH); glTo = gOf(seenL); if (now) { incA = toA; incB = toB; gh = ghTo; gl = glTo; }
    }
    void end(const float* in, float* o) override {
        if (tick == 0) move(false); tick = (tick + 1) & 3;
        incA += (toA - incA) * .3; incB += (toB - incB) * .3; gh += (ghTo - gh) * .4; gl += (glTo - gl) * .4;
        const double w = white_(), va = v1.run(), vb = v2.run(), vr = ring.run(), k1 = kh.run(), k2 = kl.run(), dr = drive.run(), e = env.v, later = lately.run(.01), last = (.9 - .1 * later) * e / std::sqrt(std::max(.7, dr)), x = ext.run() * soft(in[In_] * 1.); pink += (w - pink) * pinkK; double y[2];
        hp.d.lean = lp.d.lean = .12 - .1 * later; a.saw = sa.run(.01); a.tri = ta.run(.01); a.pulse = pa.run(.01); b.saw = sb.run(.01); b.pulse = pb.run(.01); const double hissing = na.run(.01);
        for (int i = 0; i < 2; ++i) {
            const double A = a.run(incA, w1 == 2 ? width : .5), B = b.run(incB, w2 == 2 ? .22 : .5), one = A + (1.6 * pink - A) * hissing;
            const double m = mixDc.run(va * one + vb * B + vr * A * B + x) * dr + 2e-5 * w; // (and what every amplifier hisses, which is what they start to sing from)
            const double h = hp.run(m, gh, k1), t = later < 1e-6 ? h : h + (3 * soft(h / 3) - h) * later; y[i] = 1.05 * soft(last * lp.run(t, gl, k2));
        }
        const double out = dc.run(half.down(y[0], y[1])); listen(e);
        o[0] = float(vol.run() * out); o[1] = float((seenH - 4.32) / 9.97); o[2] = float((seenL - 4.32) / 9.97); o[3] = float(e); o[4] = float(lfoNow); o[5] = float(hp.y * .4);
    }
};
} // namespace

const Decl& snapper() {
    static const Decl d = { "snapper", "Two filters in a row, a high-pass and a low-pass, and both of them scream: what is between the jaws is what you hear", {
        dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -7, 7, 0, "The pitch wheel"), dial("glide", "", 0, 1, 0, "How long from key to key"),
        dial("wave1", "", 0, 3, 1, "Triangle, saw, pulse, noise"), dial("foot1", "", 0, 3, 2, "32', 16', 8', 4'"), dial("width", "", 0, 1, 0, "The pulse of oscillator 1, from square to a sliver"), dial("vol1", "", 0, 1, .7f),
        dial("wave2", "", 0, 3, 0, "Saw, square, narrow pulse, or the two oscillators multiplied"), dial("foot2", "", 0, 3, 1, "16', 8', 4', 2'"), dial("freq2", "semitones", -12, 12, .07f, "Oscillator 2 against the first"), dial("vol2", "", 0, 1, .5f), dial("ring", "", 0, 1, 0, "The two oscillators multiplied, beside themselves"),
        span("hp_cutoff", "Hz", 20, 16000, 40, "The upper edge of what is cut from below"), dial("hp_peak", "", 0, 1, .2f, "It sings from 9"), span("lp_cutoff", "Hz", 20, 16000, 1800, "The lower edge of what is cut from above"), dial("lp_peak", "", 0, 1, .4f, "It sings from 9"),
        dial("keys", "", 0, 1, .3f, "How much both filters follow the keyboard"), dial("hp_env", "", -1, 1, 0, "Envelope 2 to the high-pass, nine octaves at the end"), dial("lp_env", "", -1, 1, .3f, "Envelope 2 to the low-pass"), dial("hp_lfo", "", 0, 1, 0), dial("lp_lfo", "", 0, 1, 0),
        dial("hold", "s", 0, 2, 0, "Envelope 2 stays up this long after the key"), span("attack", "s", .001f, 10, .002f), span("decay", "s", .005f, 10, .6f), dial("sustain", "", 0, 1, .5f), span("release", "s", .005f, 10, .15f),
        dial("wait", "s", 0, 4, 0, "Envelope 1 waits this long"), span("rise", "s", .001f, 10, .01f, "And takes this long to get there"), span("fall", "s", .005f, 10, .1f), dial("pitch_env", "semitones", -24, 24, 0, "Envelope 1 to the pitch"),
        span("rate", "Hz", .1f, 30, 5, "The slow oscillator"), dial("shape", "", 0, 1, .5f, "It falls, or goes both ways, or climbs"), dial("pitch_lfo", "", 0, 1, 0),
        dial("drive", "", 0, 1, .3f, "How loud the mixer is into the jaws: the diodes shut, and the peaks go under"), dial("chip", "", 0, 1, 0, "The first maker's part, or the later one's: rounder, and it bends less"), dial("volume", "", 0, 1, .7f), dial("external", "", 0, 1, 0, "The external input's level"),
        { "in", "", -4, 4, 0, Rate::Audio, Curve::Lin, "A sound of your own, between the jaws" },
    }, { { "out" }, { "hp_at", "Where the high-pass is, 0 to 1 over ten octaves" }, { "lp_at", "Where the low-pass is" }, { "env", "Envelope 2" }, { "lfo", "The slow oscillator" }, { "high", "After the first jaw" } }, {}, { 10, 1, false, true }, Life::Player, made<Snapper> };
    return d;
}
S88_UNIT(snapper)

} // namespace unit
} // namespace s88
