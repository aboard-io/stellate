// QUINTET (docs/CLASSICS.md): the five-voice machine. Each voice is a circuit of its own, two oscillators, a mixer, a filter,
// two envelopes and an amplifier, and is always itself: a little off the others in the same way every time it plays. In each
// the filter's envelope and oscillator B can move oscillator A, its width and the filter, at any rate they run at. On a
// POLY track of five voices this is one of them; with UNISON it is all five on one key. Where no figure was published,
// CLASSICS.md says so.
#include "Unit.h"
#include "Analog.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;

// a voltage-controlled oscillator whose waves are mixed before their corners are rounded: saw, pulse and triangle at once,
// its width moving, set back to the start by another in the middle of a sample
struct Vco {
    double ph = 0; bool high = true; Rounded r;
    double saw = 0, tri = 0, pulse = 0, plain = 0; bool wrapped = false; double at = 0; // (after a sample: whether it came round, and how long ago)
    void go(double dist, double rest, double step, double d) { // on by DIST, what is left of the sample after it REST of one
        auto after = [&](double past) { return std::clamp(past / step + rest, 0., 1.); };
        const double was = ph; ph += dist;
        if (was < .5 && ph >= .5 && tri > 0) r.c.bend(after(ph - .5), -8 * step * tri);
        if (high && ph >= d) { high = false; r.c.jump(after(ph - std::max(d, was)), -2 * pulse); }
        if (ph >= 1) {
            ph -= 1; wrapped = true; at = after(ph); r.c.jump(at, -2 * saw); if (tri > 0) r.c.bend(at, 8 * step * tri);
            if (!high && d > 0) { high = true; r.c.jump(at, 2 * pulse); }
            if (high && ph >= d) { high = false; r.c.jump(after(ph - d), -2 * pulse); }
        }
    }
    double run(double step, double d, bool sync, double syncAt) {
        step = std::clamp(step, 1e-9, .45); wrapped = false; at = 0;
        if (sync) {
            go(step * (1 - syncAt), syncAt, step, d); r.c.jump(syncAt, -2 * ph * saw);
            if (tri > 0 && ph >= .5) r.c.bend(syncAt, 8 * step * tri); if (tri > 0) r.c.jump(syncAt, (ph < .5 ? -4 * ph : 4 * ph - 4) * tri);
            if (!high && d > 0) { high = true; r.c.jump(syncAt, 2 * pulse); }
            ph = 0; go(step * syncAt, 0, step, d);
        } else go(step, 0, step, d);
        if ((ph < d) != high) { high = ph < d; r.c.jump(.5, high ? 2 * pulse : -2 * pulse); } // (the width moved past where it was)
        plain = saw * (2 * ph - 1) + tri * (ph < .5 ? 4 * ph - 1 : 3 - 4 * ph) + pulse * (high ? 1 : -1);
        return r.put(plain) - pulse * (2 * std::clamp(d, 0., 1.) - 1);
    }
};

struct Now { // what the panel says, the same for every voice
    double a = 0, b = 0, glide = 1, wa = .5, wb = .5, lvA = 0, lvB = 0, noise = 0, cut = 9, res = 0, env = 0, follow = 1, spread = .3;
    double pe = 0, pb = 0; bool pfa = false, ppa = false, pfl = false, sync = false, low = false, keyed = true, release = true; int chip = 0; double shape = 0;
    double wheel = 0, wmix = 0; bool wfa = false, wfb = false, wpa = false, wpb = false, wfl = false; double sawA = 1, pulA = 0, sawB = 1, triB = 0, pulB = 0;
    double A1 = 0, D1 = 0, S1 = 0, R1 = 0, A2 = 0, D2 = 0, S2 = 0, R2 = 0;
};

struct Voice {
    Vco A, B; FilterChip filter; StateFilter state; Half half; Contour filt, loud; Lead dc;
    double tol[9] = {}, pitch = 0, incA = 0, incB = 0, toA = 0, toB = 0, wander[2] = {}, g = .1, k = 0, kTo = 0, base = 9, comp = 1, lvA = 0, lvB = 0, red = 0; uint32_t rng = 1; bool first = true;
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    void reset(int who, double sr) {
        *this = Voice(); rng = uint32_t(who + 1) * 2654435769u; for (int i = 0; i < 8; ++i) draw();
        for (double& t : tol) t = draw(); // (what its parts are off by: always the same for this voice)
        A.ph = .5 + .5 * draw(); B.ph = .5 + .5 * draw(); filt.over = loud.over = 1.3; dc.set(0, TAU * 6, sr);
    }
    void set(const Now& n, double to, double sr) {
        pitch = first ? to : pitch;
        const double s = n.spread, t = 1 + .22 * s * tol[4], u = 1 + .22 * s * tol[5], off = .012;
        filt.set(n.A1 * t, n.D1 * t, n.release ? n.R1 * t : off, n.S1, sr); loud.set(n.A2 * u, n.D2 * u, n.release ? n.R2 * u : off, n.S2, sr);
        A.saw = n.sawA; A.pulse = n.pulA; B.saw = n.sawB; B.tri = n.triB; B.pulse = n.pulB;
        // (resonance: it starts to sing at eight marks, a voice sooner or later than another)
        kTo = 4 * s88m::pow(std::max(1e-6, n.res / .8), 1.25) * (1 + .16 * s * tol[3]);
        for (double& w : wander) w += .003 * draw() - .0001 * w;
    }
    double run(const Now& n, double to, double lfo, double sr) {
        pitch += (to - pitch) * n.glide; const double s = n.spread;
        const double envF = filt.run(), l = loud.run(), key = pitch + (12 * wander[0] + 8 * s * tol[0]) / 1200, keyB = (n.keyed ? pitch : 8.03) + (12 * wander[1] + 8 * s * tol[1]) / 1200;
        const double w = n.wheel, mixW = (lfo + (red * 6 - lfo) * n.wmix) * w;
        const double pA = key + n.a + (n.wfa ? .7 * mixW : 0), pB = keyB + (n.low ? 1.03 + (n.b) * 2.15 - keyB + (n.keyed ? pitch - 8.03 : 0) : n.b) + (n.wfb ? .7 * mixW : 0);
        toA = s88m::exp2(std::clamp(pA, -5., 14.5)) / (2 * sr); toB = s88m::exp2(std::clamp(pB, -5., 14.5)) / (2 * sr);
        if (first) { first = false; incA = toA; incB = toB; k = kTo; lvA = n.lvA; lvB = n.lvB; }
        incA += (toA - incA) * .2; incB += (toB - incB) * .2; k += (kTo - k) * .01; lvA += (n.lvA - lvA) * .01; lvB += (n.lvB - lvB) * .01;
        const double wa = n.wa + .02 * s * tol[6] + (n.wpa ? .45 * mixW : 0), wb = n.wb + .02 * s * tol[7] + (n.wpb ? .45 * mixW : 0), white = draw(); red += (white - red) * .05;
        // (singing, the stages bend and it would fall flat: trimmed, as the makers did)
        base = n.cut + n.follow * (pitch - 8.03) + 10 * n.env * envF + .16 * s * tol[2] + (n.chip == 1 ? -.015 : n.chip == 0 ? .03 : 0) * std::clamp(k - 4, 0., 1.4) + (n.wfl ? 2.5 * mixW : 0);
        // (the first machine's lost its bottom to the resonance; how much the later one's kept was chosen)
        const bool two = n.chip >= 2, old = n.chip == 1; const Chip& c = old ? CHIP_ROUND : CHIP_CLEAN; const double damp = StateFilter::damping(n.res) * (1 + .1 * s * tol[3]);
        const double envM = 5 * n.pe * envF; double y[2]; const double drive = two ? 1.15 : old ? 1.7 : .9, out = l * (two ? .74 : old ? .62 : .8) * (1 + .06 * s * tol[8]);
        const bool bent = n.pb > 0 && (n.pfa || n.ppa || n.pfl), moved = bent || (n.pe > 0 && (n.pfa || n.pfl)); const double fixed = gOf(base, sr);
        for (int i = 0; i < 2; ++i) {
            const double b = B.run(incB, wb, false, 0), m = envM + (bent ? 3 * n.pb * B.plain : 0); // (as it leaves the oscillator, its level with it)
            const double a = A.run(moved && n.pfa ? incA * s88m::exp2(std::clamp(m, -9., 9.)) : incA, wa + (n.ppa ? .16 * m : 0), n.sync && B.wrapped, B.at);
            const double x = drive * (lvA * a + lvB * b) + n.noise * white * .8 + 1e-5 * white;
            const double g_ = moved && n.pfl ? gOf(base + m, sr) : fixed;
            if (two) { state.run(x, g_, damp); y[i] = soft(out * (n.chip == 3 ? 1.3 * state.band : state.at(n.shape))); }
            else y[i] = soft(out * filter.run(x, g_, k, c, POLES[0]));
        }
        return dc.run(half.down(y[0], y[1])) * 1.25;
    }
    static double gOf(double oct, double sr) { return tanPi(std::min(.42, s88m::exp2(std::clamp(oct, 3., 14.6)) / (2 * sr))); }
    void calm() { if (!filter.sane() || !state.sane()) half.reset(); half.calm(); }
};

struct Quintet : Unit {
    enum { Tune, Bend, FreqA, SawA, PulseA, WidthA, Sync, FreqB, Fine, SawB, TriB, PulseB, WidthB, Low, Keyed, MixA, MixB, Noise, Cut, Res, EnvAmt, Follow, ChipOf, Shape, A1, D1, S1, R1, A2, D2, S2, R2, Release,
           PolyEnv, PolyB, PolyFA, PolyPA, PolyFl, LfoHz, LfoSaw, LfoTri, LfoSq, Wheel, WheelMix, WheelFA, WheelFB, WheelPA, WheelPB, WheelFl, Glide, Unison, Spread, Volume, Wide };
    Voice v[5]; Now n; int who = 0; bool all = false, gate = false; double to = 8, quiet = 0, lfo = 0, lfoStep = 0, lfoHz = 0, still = 0, lfoLevel[3] = {}, place[5][2] = {}, volume = 1, lfoRaw = 0; uint32_t rng = 9;

    void reset() override { for (int i = 0; i < 5; ++i) v[i].reset(i, sr); who = 0; gate = false; quiet = 0; lfo = 0; lfoHz = 0; still = 0; rng = 9; }
    void start(const NoteOn& note) override {
        who = std::clamp(note.voice, 0, 4) % 5; if (note.slur && gate) return;
        gate = true; quiet = 0; for (Voice& x : v) x.filt.at = x.loud.at = Contour::Up;
    }
    void control(const Block& c) override {
        const float* in = c.in; auto on = [&](int i) { return in[i] >= .5f; };
        to = s88m::log2(std::max(1., c.hz)) + (double(in[Tune]) + in[Bend]) / 12; all = on(Unison);
        n.a = (double(in[FreqA]) - 24) / 12; n.b = (double(in[FreqB]) - 24 + in[Fine]) / 12;
        const double gl = in[Glide]; n.glide = gl <= 0 ? 1 : step(1.6 * gl * gl * gl, sr);
        n.sawA = on(SawA); n.pulA = on(PulseA); n.sawB = on(SawB); n.triB = on(TriB); n.pulB = on(PulseB); n.wa = in[WidthA]; n.wb = in[WidthB]; n.sync = on(Sync); n.low = on(Low); n.keyed = on(Keyed);
        n.lvA = .5 * in[MixA]; n.lvB = .5 * in[MixB]; n.noise = .7 * in[Noise] * in[Noise];
        n.cut = s88m::log2(double(in[Cut])); n.res = in[Res]; n.env = in[EnvAmt]; n.follow = .5 * int(in[Follow] + .5f); n.chip = std::clamp(int(in[ChipOf] + .5f), 0, 3); n.shape = in[Shape];
        n.A1 = in[A1]; n.D1 = in[D1] / 3; n.S1 = in[S1]; n.R1 = in[R1] / 3; n.A2 = in[A2]; n.D2 = in[D2] / 3; n.S2 = in[S2]; n.R2 = in[R2] / 3; n.release = on(Release);
        n.pe = in[PolyEnv]; n.pb = double(in[PolyB]) * in[PolyB]; n.pfa = on(PolyFA); n.ppa = on(PolyPA); n.pfl = on(PolyFl);
        n.wheel = double(in[Wheel]) * in[Wheel]; n.wmix = in[WheelMix]; n.wfa = on(WheelFA); n.wfb = on(WheelFB); n.wpa = on(WheelPA); n.wpb = on(WheelPB); n.wfl = on(WheelFl);
        for (int i = 0; i < 5; ++i) { const double at = (1 + in[Wide] * (((i * 2) % 5) / 2. - 1)) * .785398; place[i][0] = 1.41421 * s88m::cos(at); place[i][1] = 1.41421 * s88m::sin(at); } // (each voice has its own place, and keeps it)
        n.spread = in[Spread]; volume = in[Volume] * (all ? .5 : 1); lfoLevel[0] = on(LfoSaw); lfoLevel[1] = on(LfoTri); lfoLevel[2] = on(LfoSq);
        // one LFO for the whole machine: each voice runs its own, and all are drawn to the same place on the engine's clock,
        // except while the knob is being turned
        const double hz = in[LfoHz], put = c.song.time * hz, there = put - std::floor(put);
        if (hz != lfoHz) { still = lfoHz == 0 ? 1 : 0; lfoHz = hz; } else still += c.n / sr;
        if (still > .3) { double d = there - lfo; d -= std::round(d); lfo += quiet > 0 || !gate || v[who].first ? d : d * .02; lfo -= std::floor(lfo); }
        lfoStep = hz / sr;
        if (!c.held && gate) { gate = false; for (Voice& x : v) x.filt.at = x.loud.at = Contour::Rest; }
        if (c.held && !gate) { gate = true; quiet = 0; for (Voice& x : v) x.filt.at = x.loud.at = Contour::Up; }
        for (int i = 0; i < 5; ++i) if (all || i == who) { v[i].calm(); v[i].set(n, to, sr); }
    }
    void end(const float*, float* o) override {
        lfo += lfoStep; if (lfo >= 1) lfo -= 1;
        // (the triangle goes both ways, the saw and the square only up)
        const double mod = lfoLevel[0] * lfo + lfoLevel[1] * (lfo < .5 ? 4 * lfo - 1 : 3 - 4 * lfo) + lfoLevel[2] * (lfo < .5 ? 1 : 0); lfoRaw += (mod - lfoRaw) * .05;
        double L = 0, R = 0, l = 0;
        for (int i = 0; i < 5; ++i) if (all || i == who) { const double x = v[i].run(n, to, lfoRaw, sr); L += place[i][0] * x; R += place[i][1] * x; l = std::max(l, v[i].loud.v); }
        if (!gate) quiet = l < 2e-4 ? quiet + 1 / sr : 0;
        o[0] = float(volume * L); o[1] = float(volume * R); o[2] = float(v[who].B.plain);
    }
    bool done() const override { return !gate && quiet > .05; }
};
} // namespace

const Decl& quintet() {
    static const Decl d = { "quintet", "The five-voice machine: two oscillators that bend each other, a choice of filter chips, and no two voices quite alike", {
        { "tune", "semitones", -2, 2, 0, Rate::Control, Curve::Lin, "The whole machine" },
        { "bend", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "The pitch wheel: a fifth either way" },
        { "freq_a", "semitones", 0, 48, 24, Rate::Control, Curve::Lin, "Oscillator A, in semitones up from its lowest; 24 is the key's own pitch" },
        { "saw_a", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "pulse_a", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "width_a", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How long the pulse is up; pushed past either end it is silent" },
        { "sync_a", "", 0, 1, 0, Rate::Control, Curve::Lin, "A starts again each time B does" },
        { "freq_b", "semitones", 0, 48, 24, Rate::Control, Curve::Lin, "Oscillator B" },
        { "fine", "semitones", 0, 1, .05f, Rate::Control, Curve::Lin, "B a little higher" },
        { "saw_b", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "tri_b", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "pulse_b", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "width_b", "", 0, 1, .5f, Rate::Control, Curve::Lin, "" },
        { "low_b", "", 0, 1, 0, Rate::Control, Curve::Lin, "B as slow as an LFO" },
        { "keyed_b", "", 0, 1, 1, Rate::Control, Curve::Lin, "B follows the keys" },
        { "mix_a", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "mix_b", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "cutoff", "Hz", 16, 24000, 800, Rate::Control, Curve::Log, "" },
        { "resonance", "", 0, 1, .1f, Rate::Control, Curve::Lin, "It sings from about eight marks" },
        { "env_amount", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How far the filter's envelope opens it: ten octaves at the top" },
        { "follow", "", 0, 2, 2, Rate::Control, Curve::Lin, "The filter follows the keys: not, half, all the way" },
        { "chip", "", 0, 3, 0, Rate::Control, Curve::Lin, "The filter: the later machine's, clean; the first one's, rounder and driven harder; two poles from low through notch to high; two poles of band" },
        { "shape", "", 0, 1, 0, Rate::Control, Curve::Lin, "The two-pole filter's: low, the notch halfway, high" },
        { "attack", "s", .001f, 30, .004f, Rate::Control, Curve::Log, "The filter's envelope" },
        { "decay", "s", .004f, 30, .6f, Rate::Control, Curve::Log, "" },
        { "sustain", "", 0, 1, .4f, Rate::Control, Curve::Lin, "" },
        { "let_go", "s", .004f, 30, .5f, Rate::Control, Curve::Log, "" },
        { "loud_attack", "s", .001f, 30, .003f, Rate::Control, Curve::Log, "The amplifier's" },
        { "loud_decay", "s", .004f, 30, 1, Rate::Control, Curve::Log, "" },
        { "loud_sustain", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "loud_let_go", "s", .004f, 30, .5f, Rate::Control, Curve::Log, "" },
        { "release", "", 0, 1, 1, Rate::Control, Curve::Lin, "Off: both stop as soon as the key is up" },
        { "poly_env", "", 0, 1, 0, Rate::Control, Curve::Lin, "The filter's envelope, to wherever POLY-MOD sends it: five octaves at the top" },
        { "poly_b", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator B, as it runs: three octaves either way" },
        { "poly_freq_a", "", 0, 1, 0, Rate::Control, Curve::Lin, "POLY-MOD to A's pitch" },
        { "poly_width_a", "", 0, 1, 0, Rate::Control, Curve::Lin, "POLY-MOD to A's width" },
        { "poly_filter", "", 0, 1, 0, Rate::Control, Curve::Lin, "POLY-MOD to the filter" },
        { "lfo", "Hz", .04f, 40, 5, Rate::Control, Curve::Log, "One for all five voices" },
        { "lfo_saw", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo_tri", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "lfo_square", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "wheel", "", 0, 1, 0, Rate::Control, Curve::Lin, "How much of the LFO, or noise, goes where WHEEL-MOD sends it" },
        { "wheel_mix", "", 0, 1, 0, Rate::Control, Curve::Lin, "The LFO, or noise, or some of both" },
        { "wheel_freq_a", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "wheel_freq_b", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "wheel_width_a", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "wheel_width_b", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "wheel_filter", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "glide", "", 0, 1, 0, Rate::Control, Curve::Lin, "Each voice from its last note to its next" },
        { "unison", "", 0, 1, 0, Rate::Control, Curve::Lin, "All five on one key (the track MONO)" },
        { "spread", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How unlike each other the five are" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "wide", "", 0, 1, .35f, Rate::Control, Curve::Lin, "How far apart the five voices stand" },
    }, { { "left" }, { "right" }, { "osc_b", "Oscillator B by itself" } }, {}, { 14, 1, false, true }, Life::Player, [](const Decl& D, const Json& c, double sr, std::string* why) -> std::unique_ptr<Unit> {
        auto u = std::make_unique<Quintet>(); u->decl = &D; u->sr = sr; (void)c; (void)why; u->reset(); return u; } };
    return d;
}
S88_UNIT(quintet)
} // namespace unit
} // namespace s88
