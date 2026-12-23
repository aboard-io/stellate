// FIELD CASE (docs/CLASSICS.md): the machine in two cases that is wired before you touch it. Every jack is a voltage, ten of them to
// a 1 in a cord, and each that has something behind it gets that until a cord is put in it. Three oscillators, a filter of either
// make, two envelopes, an amplifier, a ring modulator, noise, a sampler and its clock, a switch, two inverters, a lag, a
// follower and two springs. The oscillators and the filter run at twice the rate. Where no figure was published, CLASSICS.md says so.
#include "Unit.h"
#include "Analog.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;

constexpr Chip LATE = { 3.5, .01, 1e9, 1e9, 1, 0, 0 }; // (its later filter)

struct FieldCase : Unit {
    enum { Tune, Bend, Glide, Interval, Gain, Follow, RingA, RingB, RingDc, Freq1, Fine1, Low1, Fm1Sh, Fm1Env, Fm1Sine, Freq2, Fine2,
           Width2, Low2, Fm2Sh, Fm2Env, Fm2Square, Freq3, Fine3, Width3, Low3, Fm3Noise, Fm3Env, Fm3Sine, Pwm2, Cutoff, FineCutoff,
           Resonance, Early, VcfRing, VcfSquare, VcfPulse, VcfSaw, VcfNoise, VcfEnv, VcfSine, Attack, Decay, Sustain, LetGo, Rise, Fall,
           Clocked, Start, Initial, VcaVcf, VcaRing, VcaAr, VcaEnv, MixVcf, MixVca, Pan, SpringL, SpringR, Colour, Noise, InvA, InvB, InvE,
           Lag, Sample, Rate_, Volume,
           JIn, JFollowIn, JRingAIn, JRingBIn, JKey1In, JFm1ShIn, JFm1EnvIn, JFm1SineIn, JKey2In, JFm2ShIn, JFm2EnvIn, JFm2SquareIn,
           JKey3In, JFm3NoiseIn, JFm3EnvIn, JFm3SineIn, JPwm2In, JVcfRingIn, JVcfSquareIn, JVcfPulseIn, JVcfSawIn, JVcfNoiseIn, JVcfKeyIn,
           JVcfEnvIn, JVcfSineIn, JGateIn, JTrigIn, JVcaVcfIn, JVcaRingIn, JVcaArIn, JVcaEnvIn, JMixVcfIn, JMixVcaIn, JInvAIn, JInvBIn,
           JInvCIn, JInvDIn, JInvEIn, JInvFIn, JLagIn, JSampleIn, JStrikeIn, JWayAIn, JWayBIn, JWayCIn };
    enum { OLeft, ORight, OPreamp, OFollower, ORing, OSaw1, OSquare1, OTriangle2, OSaw2, OSine2, OPulse2, OSaw3, OPulse3, OVcf, OAdsr, OAr,
           OVca, OSprings, OKeys, OGate, OTrigger, OHiss, OInv1, OInv2, OLagged, OHeld, OClock, OWayC, OWayA, OWayB };
    ThreeWaves o[3]; TransistorLadder early; FilterChip late; Half half, halfVca, halfRing, wave[7]; Contour adsr, ar; Lead ringA, ringB, dcL, dcR, dcVcf; Spring spring[2];
    double v[Volume + 1] = {}, inc[3] = {}, pitch = 0, to = 0, slide = 1, red = 0, pink[3] = {}, follow = 0, lagged = 0, lagK = 1, held = 0, clock = 0, rate = 0, w0 = 0, g = .1, k = 0;
    double sine = 0, sq1 = -1, saw1 = 0, saw3 = 0, pulse2 = -1, ring = 0, vcf = 0, vca = 0, hiss = 0, drift[3] = {}, quiet = 0, tail = 0, lvl[24] = {}; // (each where the last sample left it)
    bool gate = false, down = false, was = false, struck = false, high = false, taken = false, side = false, first = true, wet = false; uint32_t rng = 77; int trig = 0;
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    static double taper(double x) { return x * x; } // (an audio slider)

    void reset() override {
        for (int i = 0; i < 3; ++i) { o[i] = ThreeWaves(); o[i].ph = .5 + .5 * std::fabs(draw()); drift[i] = 0; } early.reset(); early.fb.set(1, 1, 2 * sr); late.reset(); half.reset(); halfVca.reset(); halfRing.reset(); for (Half& h : wave) h.reset(); adsr = ar = Contour();
        ringA = ringB = dcL = dcR = dcVcf = Lead(); ringA.set(0, 1 / .235, 2 * sr); ringB.set(0, 1 / .090, 2 * sr); dcL.set(0, TAU * 6, sr); dcR.set(0, TAU * 6, sr); dcVcf.set(0, TAU * 3, 2 * sr);
        spring[0].reset(); spring[1].reset(); spring[0].set(.041, sr, .86, .63); spring[1].set(.0533, sr, .84, .60);
        pitch = to = 0; red = follow = lagged = held = clock = sine = saw1 = saw3 = ring = vcf = vca = hiss = quiet = tail = 0; for (double& p : pink) p = 0; sq1 = pulse2 = -1; gate = down = was = struck = high = taken = side = false; first = true; trig = 0;
    }
    void start(const NoteOn&) override { down = true; quiet = 0; struck = true; trig = int(.0005 * sr) + 1; }
    void control(const Block& c) override {
        for (int i = 0; i <= Volume; ++i) v[i] = c.in[i]; auto on = [&](int i) { return v[i] >= .5; };
        to = v[Interval] * (s88m::log2(std::max(1., c.hz) / 261.6256) + (v[Tune] + v[Bend]) / 12); slide = v[Glide] <= 0 ? 1 : step(.35 * v[Glide] * v[Glide], sr);
        down = c.held; const double f[3] = { v[Freq1], v[Freq2], v[Freq3] }, fine[3] = { v[Fine1], v[Fine2], v[Fine3] }; const bool low[3] = { on(Low1), on(Low2), on(Low3) };
        for (int i = 0; i < 3; ++i) { drift[i] += .003 * draw() - .0001 * drift[i]; inc[i] = s88m::log2(f[i] / (low[i] ? 333. : 1.) / (2 * sr)) + (fine[i] + .12 * drift[i]) / 12; }
        adsr.set(v[Attack], v[Decay] / 5, v[LetGo] / 5, v[Sustain], sr); ar.set(v[Rise], v[Fall] / 5, v[Fall] / 5, 1, sr);
        w0 = s88m::log2(v[Cutoff]) + v[FineCutoff] / 12; const double r = v[Resonance]; k = r < .52 ? 4 * r / .52 : 4 + 2.6 * (r - .52); // (it sings from about half the slider)
        lagK = step(v[Lag] / 2.3, sr); rate = v[Rate_] / sr;
        const double want[24] = { taper(v[RingA]), taper(v[RingB]), taper(v[Fm1Sh]), taper(v[Fm1Env]), taper(v[Fm1Sine]), taper(v[Fm2Sh]), taper(v[Fm2Env]), taper(v[Fm2Square]), taper(v[Fm3Noise]), taper(v[Fm3Env]), taper(v[Fm3Sine]),
            taper(v[VcfRing]), taper(v[VcfSquare]), taper(v[VcfPulse]), taper(v[VcfSaw]), taper(v[VcfNoise]), taper(v[VcaVcf]), taper(v[VcaRing]), taper(v[MixVcf]), taper(v[MixVca]), taper(v[SpringL]), taper(v[SpringR]), v[Volume], v[Pan] };
        for (int i = 0; i < 24; ++i) goal[i] = want[i]; if (first) for (int i = 0; i < 24; ++i) lvl[i] = goal[i];
        if (first) { first = false; pitch = to; }
        wet = v[SpringL] > 0 || v[SpringR] > 0 || (heard >> OSprings & 1); if (!early.sane() || !late.sane()) half.reset(); half.calm(); halfVca.calm(); halfRing.calm();
        for (double* q : { &follow, &lagged, &red }) if (std::fabs(*q) < 1e-15) *q = 0;
    }
    double goal[24] = {};
    void end(const float* in, float* out) override {
        auto jack = [&](int i, double normal) { return plug(i) ? double(in[i]) : normal; }; // (volts)
        for (int i = 0; i < 24; ++i) lvl[i] += (goal[i] - lvl[i]) * .01;
        pitch += (to - pitch) * slide; const double kbd = pitch;
        // noise: 10 volts at half the slider, and clipped past it
        const double wh = draw(); pink[0] = .99765 * pink[0] + wh * .0990460; pink[1] = .963 * pink[1] + wh * .2965164; pink[2] = .57 * pink[2] + wh * 1.0526913;
        const double pk = (pink[0] + pink[1] + pink[2] + wh * .1848) * .3; red += (pk - red) * .03; const double hue = 2 * v[Colour], mixed = hue < 1 ? wh * (1 - hue) + pk * hue : pk * (2 - hue) + red * 5 * (hue - 1);
        hiss = 10 * std::clamp(2 * v[Noise] * mixed, -1., 1.);
        // the clock, the sampler, the switch
        clock += rate; if (clock >= 1) clock -= std::floor(clock); const double tock = clock < .5 ? 10 : 0;
        const bool hit = jack(JStrikeIn, tock) > 2.5; if (hit && !taken) held = v[Sample] * jack(JSampleIn, hiss); taken = hit;
        side = clock < .5; const double wayC = in[side ? JWayAIn : JWayBIn];
        // the keys, and what opens the envelopes
        const double keyGate = down ? 10 : 0, keyTrig = trig > 0 ? 10 : 0; if (trig > 0) --trig;
        const double gv = std::max(v[Start] >= .5 ? 10. : 0., jack(JGateIn, v[Clocked] >= .5 ? tock : keyGate)); const bool openNow = gv > 2.5, tv = jack(JTrigIn, 0) > 2.5;
        if (openNow && !gate) { adsr.at = ar.at = Contour::Up; } else if (!openNow && gate) { adsr.at = ar.at = Contour::Rest; }
        else if (openNow && ((struck && !plug(JTrigIn) && v[Clocked] < .5) || (tv && !was))) adsr.at = Contour::Up;
        gate = openNow; was = tv; struck = false;
        const double env = 10 * adsr.run(), slope = 10 * ar.run();
        // the processors
        const double pre = 10 * soft(in[JIn] * v[Gain] / 10), fin = std::fabs(jack(JFollowIn, pre)) * v[Follow] * 2; follow += (std::min(10., fin) - follow) * (1 - s88m::exp(-1 / (.0144 * sr)));
        const double inv1 = -std::clamp(v[InvA] * jack(JInvAIn, -10) + v[InvB] * jack(JInvBIn, kbd) + in[JInvCIn] + in[JInvDIn], -12., 12.), inv2 = -std::clamp(v[InvE] * jack(JInvEIn, 10) + in[JInvFIn], -12., 12.);
        lagged += (jack(JLagIn, env) - lagged) * lagK;
        // what the oscillators, the filter and the amplifier are told, but for what runs at their own rate
        const double f1 = inc[0] + jack(JKey1In, v[Low1] >= .5 ? 0 : kbd) + lvl[2] * jack(JFm1ShIn, held) + lvl[3] * jack(JFm1EnvIn, env) + (plug(JFm1SineIn) ? lvl[4] * in[JFm1SineIn] : 0),
                     f2 = inc[1] + jack(JKey2In, v[Low2] >= .5 ? 0 : kbd) + lvl[5] * jack(JFm2ShIn, held) + lvl[6] * jack(JFm2EnvIn, env) + (plug(JFm2SquareIn) ? lvl[7] * in[JFm2SquareIn] : 0),
                     f3 = inc[2] + jack(JKey3In, v[Low3] >= .5 ? 0 : kbd) + lvl[8] * jack(JFm3NoiseIn, hiss) + lvl[9] * jack(JFm3EnvIn, env) + (plug(JFm3SineIn) ? lvl[10] * in[JFm3SineIn] : 0),
                     fc = w0 + jack(JVcfKeyIn, kbd) + v[VcfEnv] * jack(JVcfEnvIn, env) + (plug(JVcfSineIn) ? v[VcfSine] * in[JVcfSineIn] : 0), wide = std::clamp(v[Width2] + .1 * v[Pwm2] * jack(JPwm2In, hiss), .05, .95);
        const double lin = v[VcaAr] * jack(JVcaArIn, slope) / 10, ex = v[VcaEnv] * jack(JVcaEnvIn, env), gain = std::min(1.2, std::max(0., v[Initial] + lin + (ex > .2 ? s88m::exp2((ex - 10) * 1.6610) : 0)));
        double yv[2], ya[2], yr[2], yw[7][2]; const uint64_t asked = heard >> OSaw1; const bool old = v[Early] >= .5, bent1 = lvl[4] > 1e-6 && !plug(JFm1SineIn), bent2 = lvl[7] > 1e-6 && !plug(JFm2SquareIn), bent3 = lvl[10] > 1e-6 && !plug(JFm3SineIn), bentF = v[VcfSine] > 0 && !plug(JVcfSineIn);
        double s1 = s88m::exp2(std::min(-1.2, f1)), s2 = s88m::exp2(std::min(-1.2, f2)), s3 = s88m::exp2(std::min(-1.2, f3)), gf = gOf(fc, old);
        for (int i = 0; i < 2; ++i) {
            o[0].run(bent1 ? s88m::exp2(std::min(-1.2, f1 + lvl[4] * sine)) : s1, .5); saw1 = 5 * o[0].saw; sq1 = 5 * o[0].pulse;
            o[1].run(bent2 ? s88m::exp2(std::min(-1.2, f2 + lvl[7] * (sq1 + 5))) : s2, wide); { const double t = o[1].tri, q = t * t; sine = -5 * t * (1.5707 - q * (.6460 - q * .0755)); } pulse2 = 5 * o[1].pulse;
            o[2].run(bent3 ? s88m::exp2(std::min(-1.2, f3 + lvl[10] * sine)) : s3, v[Width3]); saw3 = 5 * o[2].saw;
            double a = lvl[0] * jack(JRingAIn, saw1), b = lvl[1] * jack(JRingBIn, sine); if (v[RingDc] < .5) { a = ringA.run(a); b = ringB.run(b); } ring = 10 * soft(a * b / 50);
            const double x = lvl[11] * jack(JVcfRingIn, ring) + lvl[12] * jack(JVcfSquareIn, sq1) + lvl[13] * jack(JVcfPulseIn, pulse2) + lvl[14] * jack(JVcfSawIn, saw3) + lvl[15] * jack(JVcfNoiseIn, hiss) + 1e-5 * wh;
            const double gg = bentF ? gOf(fc + v[VcfSine] * sine, old) : gf; vcf = old ? 12.5 * early.run(x * .08, gg, k) : 10 * late.run(x * .1, gg, k, LATE, POLES[0]);
            yv[i] = vcf; yr[i] = ring; if (asked & 0xff) { const double q[7] = { saw1, sq1, 5 * o[1].tri, 5 * o[1].saw, pulse2, saw3, 5 * o[2].pulse }; for (int n = 0; n < 7; ++n) yw[n][i] = q[n]; }
            vca = 10 * soft(gain * (lvl[16] * jack(JVcaVcfIn, vcf) + lvl[17] * jack(JVcaRingIn, ring)) / 10); ya[i] = vca;
        }
        const double Yv = half.down(yv[0], yv[1]), Ya = halfVca.down(ya[0], ya[1]), Yr = halfRing.down(yr[0], yr[1]);
        // (a wave's own jack: brought down only when a cord is in it)
        double wv[7] = {}; for (int n = 0; n < 7; ++n) if (asked >> (n < 4 ? n : n + 1) & 1) wv[n] = wave[n].down(yw[n][0], yw[n][1]);
        // the mixer, the springs behind it, the right one the other way up
        const double mix = lvl[18] * jack(JMixVcfIn, Yv) + lvl[19] * jack(JMixVcaIn, Ya), m = 10 * soft(mix / 10);
        double wetL = 0, wetR = 0; if (wet && (tail > 0 || std::fabs(m) > 1e-4)) { wetL = spring[0].run(m); wetR = spring[1].run(m); tail = std::fabs(m) > 1e-4 || std::fabs(wetL) + std::fabs(wetR) > 1e-4 ? .5 : tail - 1 / sr; }
        const double both = (wetL + wetR) * 1.6, right = .5 + .5 * lvl[23], l = std::sqrt(std::max(0., 1 - right)) * 1.4142 * m + 1.6 * lvl[20] * both, r = std::sqrt(std::max(0., right)) * 1.4142 * m - 1.6 * lvl[21] * both;
        const double L = 2 * lvl[22] * dcL.run(l), R = 2 * lvl[22] * dcR.run(r), loud = std::fabs(L) + std::fabs(R);
        quiet = down || loud > 1e-3 ? 0 : quiet + 1 / sr;
        const double jacks[] = { L, R, pre, follow, Yr, wv[0] + 5, wv[1] + 5, wv[2], wv[3] + 5, sine, wv[4] + 5, wv[5] + 5, wv[6] + 5, Yv, env, slope, Ya, both, kbd, keyGate, keyTrig, hiss, inv1, inv2, lagged, held, tock, wayC, side ? double(in[JWayCIn]) : 0, side ? 0 : double(in[JWayCIn]) };
        for (size_t i = 0; i < sizeof jacks / sizeof *jacks; ++i) out[i] = float(jacks[i] * .1);
    }
    double gOf(double oct, bool old) const { return tanPi(std::min(.42, s88m::exp2(std::clamp(oct, 0., old ? 14.15 : 13.6)) / (2 * sr))); } // (the later filter stops at 12 kHz)
    bool done() const override { return !down && quiet > .25; }
};
} // namespace

const Decl& fieldcase() {
    static const Decl d = { "fieldcase", "The machine in two cases: wired as it stands, and wired again by you, a cord in a jack taking the place of what was there", {
        { "tune", "semitones", -6, 6, 0, Rate::Control, Curve::Lin, "The keyboard up or down" },
        { "bend", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "The pitch wheel: an octave either way" },
        { "glide", "", 0, 1, 0, Rate::Control, Curve::Lin, "From key to key: half a second at the top" },
        { "interval", "V", 0, 2, 1, Rate::Control, Curve::Lin, "Volts to an octave of keys; at 1, twelve keys are an octave" },
        { "gain", "times", 1, 1000, 10, Rate::Control, Curve::Log, "The preamplifier" },
        { "follow", "", 0, 1, 1, Rate::Control, Curve::Lin, "Into the envelope follower" },
        { "ring_a", "", 0, 1, 1, Rate::Control, Curve::Lin, "Oscillator 1's saw, until a cord is there" },
        { "ring_b", "", 0, 1, 1, Rate::Control, Curve::Lin, "Oscillator 2's sine, until a cord is there" },
        { "ring_dc", "", 0, 1, 0, Rate::Control, Curve::Lin, "On: the ring modulator passes what does not move" },
        { "freq1", "Hz", 10, 10000, 261.63f, Rate::Control, Curve::Log, "Oscillator 1, at middle C" },
        { "fine1", "semitones", -3, 3, 0, Rate::Control, Curve::Lin, "" },
        { "low1", "", 0, 1, 0, Rate::Control, Curve::Lin, "A thirtieth of a cycle to thirty a second, and off the keyboard" },
        { "fm1_sh", "", 0, 1, 0, Rate::Control, Curve::Lin, "The sample and hold, to its pitch" },
        { "fm1_env", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ADSR, to its pitch" },
        { "fm1_sine", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 2's sine, to its pitch" },
        { "freq2", "Hz", 10, 10000, 261.63f, Rate::Control, Curve::Log, "Oscillator 2, at middle C" },
        { "fine2", "semitones", -3, 3, 0.05f, Rate::Control, Curve::Lin, "" },
        { "width2", "", 0.05f, 0.95f, 0.5f, Rate::Control, Curve::Lin, "Its pulse" },
        { "low2", "", 0, 1, 0, Rate::Control, Curve::Lin, "A thirtieth of a cycle to thirty a second, and off the keyboard" },
        { "fm2_sh", "", 0, 1, 0, Rate::Control, Curve::Lin, "The sample and hold, to its pitch" },
        { "fm2_env", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ADSR, to its pitch" },
        { "fm2_square", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 1's square, to its pitch" },
        { "freq3", "Hz", 10, 10000, 261.63f, Rate::Control, Curve::Log, "Oscillator 3, at middle C" },
        { "fine3", "semitones", -3, 3, -0.04f, Rate::Control, Curve::Lin, "" },
        { "width3", "", 0.05f, 0.95f, 0.5f, Rate::Control, Curve::Lin, "Its pulse" },
        { "low3", "", 0, 1, 0, Rate::Control, Curve::Lin, "A thirtieth of a cycle to thirty a second, and off the keyboard" },
        { "fm3_noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "The noise, to its pitch" },
        { "fm3_env", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ADSR, to its pitch" },
        { "fm3_sine", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 2's sine, to its pitch" },
        { "pwm2", "", 0, 1, 0, Rate::Control, Curve::Lin, "The noise, to its width" },
        { "cutoff", "Hz", 10, 16000, 1000, Rate::Control, Curve::Log, "" },
        { "fine_cutoff", "semitones", -3, 3, 0, Rate::Control, Curve::Lin, "" },
        { "resonance", "", 0, 1, 0, Rate::Control, Curve::Lin, "It sings from about half" },
        { "early", "", 0, 1, 0, Rate::Control, Curve::Lin, "The first machines' ladder; off, the later filter" },
        { "vcf_ring", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ring modulator, into the filter" },
        { "vcf_square", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 1's square, into the filter" },
        { "vcf_pulse", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 2's pulse, into the filter" },
        { "vcf_saw", "", 0, 1, 0.7f, Rate::Control, Curve::Lin, "Oscillator 3's saw, into the filter" },
        { "vcf_noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "The noise, into the filter" },
        { "vcf_env", "", 0, 1, 0.3f, Rate::Control, Curve::Lin, "The ADSR, to the cutoff: ten octaves at the top" },
        { "vcf_sine", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 2's sine, to the cutoff" },
        { "attack", "s", 0.001f, 2.2f, 0.003f, Rate::Control, Curve::Log, "The ADSR" },
        { "decay", "s", 0.003f, 12, 0.6f, Rate::Control, Curve::Log, "" },
        { "sustain", "", 0, 1, 0.3f, Rate::Control, Curve::Lin, "" },
        { "let_go", "s", 0.003f, 12, 0.3f, Rate::Control, Curve::Log, "" },
        { "rise", "s", 0.001f, 2.2f, 0.002f, Rate::Control, Curve::Log, "The AR" },
        { "fall", "s", 0.003f, 12, 0.25f, Rate::Control, Curve::Log, "" },
        { "clocked", "", 0, 1, 0, Rate::Control, Curve::Lin, "Both envelopes by the clock, and not the keys" },
        { "start", "", 0, 1, 0, Rate::Control, Curve::Lin, "Held down, as a key" },
        { "initial", "", 0, 1, 0, Rate::Control, Curve::Lin, "The amplifier left open" },
        { "vca_vcf", "", 0, 1, 0.8f, Rate::Control, Curve::Lin, "The filter, into the amplifier" },
        { "vca_ring", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ring modulator, into the amplifier" },
        { "vca_ar", "", 0, 1, 1, Rate::Control, Curve::Lin, "The AR opens it, straight" },
        { "vca_env", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ADSR opens it, by decibels" },
        { "mix_vcf", "", 0, 1, 0, Rate::Control, Curve::Lin, "The filter, into the mixer" },
        { "mix_vca", "", 0, 1, 0.8f, Rate::Control, Curve::Lin, "The amplifier, into the mixer" },
        { "pan", "", -1, 1, 0, Rate::Control, Curve::Lin, "" },
        { "spring_l", "", 0, 1, 0.15f, Rate::Control, Curve::Lin, "The springs, on the left" },
        { "spring_r", "", 0, 1, 0.15f, Rate::Control, Curve::Lin, "The springs, on the right" },
        { "colour", "", 0, 1, 0, Rate::Control, Curve::Lin, "White, pink, and darker" },
        { "noise", "", 0, 1, 0.6f, Rate::Control, Curve::Lin, "Past half it clips" },
        { "inv_a", "", 0, 1, 0, Rate::Control, Curve::Lin, "-10 volts into the first inverter, until a cord is there" },
        { "inv_b", "", 0, 1, 0, Rate::Control, Curve::Lin, "The keyboard, into the first inverter" },
        { "inv_e", "", 0, 1, 0, Rate::Control, Curve::Lin, "+10 volts into the second" },
        { "lag", "s", 0.0001f, 0.5f, 0.02f, Rate::Control, Curve::Log, "How long the lag takes" },
        { "sample", "", 0, 1, 0.8f, Rate::Control, Curve::Lin, "What is sampled, how much" },
        { "rate", "Hz", 0.2f, 100, 5, Rate::Control, Curve::Log, "The clock" },
        { "volume", "", 0, 1, 0.7f, Rate::Control, Curve::Lin, "" },
        { "in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "To the preamplifier" },
        { "follow_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "To the follower, in place of the preamplifier" },
        { "ring_a_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 1's saw" },
        { "ring_b_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 2's sine" },
        { "key1_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keyboard" },
        { "fm1_sh_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the sample and hold" },
        { "fm1_env_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ADSR" },
        { "fm1_sine_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 2's sine" },
        { "key2_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keyboard" },
        { "fm2_sh_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the sample and hold" },
        { "fm2_env_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ADSR" },
        { "fm2_square_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 1's square" },
        { "key3_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keyboard" },
        { "fm3_noise_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the noise" },
        { "fm3_env_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ADSR" },
        { "fm3_sine_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 2's sine" },
        { "pwm2_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the noise" },
        { "vcf_ring_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ring modulator" },
        { "vcf_square_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 1's square" },
        { "vcf_pulse_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 2's pulse" },
        { "vcf_saw_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 3's saw" },
        { "vcf_noise_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the noise" },
        { "vcf_key_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keyboard" },
        { "vcf_env_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ADSR" },
        { "vcf_sine_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of oscillator 2's sine" },
        { "gate_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keys or the clock" },
        { "trig_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keys: starts the ADSR again" },
        { "vca_vcf_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the filter" },
        { "vca_ring_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ring modulator" },
        { "vca_ar_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the AR" },
        { "vca_env_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ADSR" },
        { "mix_vcf_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the filter" },
        { "mix_vca_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the amplifier" },
        { "inv_a_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of -10 volts" },
        { "inv_b_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the keyboard" },
        { "inv_c_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "To the first inverter" },
        { "inv_d_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "To the first inverter" },
        { "inv_e_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of +10 volts" },
        { "inv_f_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "To the second inverter" },
        { "lag_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the ADSR" },
        { "sample_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the noise" },
        { "strike_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In place of the clock: takes a sample" },
        { "way_a_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "One way in, by turns" },
        { "way_b_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "The other way in" },
        { "way_c_in", "V", -10, 10, 0, Rate::Audio, Curve::Lin, "In, to go out by turns" },
    }, { { "left", "The mixer, left" }, { "right", "The mixer, right" }, { "preamp" }, { "follower" }, { "ring", "The ring modulator" }, { "saw1" }, { "square1" }, { "triangle2" }, { "saw2" }, { "sine2" }, { "pulse2" }, { "saw3" }, { "pulse3" }, { "vcf", "The filter" }, { "adsr" }, { "ar" }, { "vca", "The amplifier" }, { "springs" }, { "keys", "The keyboard, 0 volts at middle C" }, { "gate" }, { "trigger" }, { "hiss", "The noise" }, { "inv_1" }, { "inv_2" }, { "lagged" }, { "held", "The sample and hold" }, { "clock" }, { "way_c", "A or B, by turns" }, { "way_a", "C, half the time" }, { "way_b", "C, the other half" } }, {}, { 16, 1, false, true }, Life::Player, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> {
        auto u = std::make_unique<FieldCase>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
    return d;
}
S88_UNIT(fieldcase)
} // namespace unit
} // namespace s88
