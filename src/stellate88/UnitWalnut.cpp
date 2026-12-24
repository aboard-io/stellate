// WALNUT (docs/CLASSICS.md): the wooden three-oscillator machine, whole. The oscillators and the noise meet in a passive mixer that
// is as loud as its knobs say, and all of it goes at a transistor ladder that bends under more than one of them. Two contours,
// neither ever emptied, share a switch for how they let go. The third oscillator, or the noise, or some of both, is what
// the wheel sends back to the oscillators and the filter, at any rate they run at. The output can go round again through the
// external input. The figures are the makers' and measured ones; where there are none, CLASSICS.md says so.
#include "Unit.h"
#include "Analog.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;

constexpr double LOW_F = 87.307; // the lowest key at 8', where the keyboard gives nothing

struct Osc {
    double ph = 0, inc = 0, to = 0, last = 0; bool high = true; Rounded tri, saw, sq;
    double wander = 0, off = 0; uint32_t rng = 1;
    void reset(uint32_t seed) { *this = Osc(); rng = seed | 1; off = 1.4 * draw(); ph = .5 + .5 * draw(); }
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    // cents: where it was left, and a walk that takes some seconds to go anywhere and is always being pulled back
    double drift() { wander += .0042 * draw() - .0001 * wander; return off + 9 * wander; }
    // wave: 0 triangle, 1 triangle and some saw (the third's: a saw the other way up), 2 saw, 3 to 5 square, wide, narrow
    double run(int wave, bool third, double step) {
        static const double DUTY[3] = { .5, .29, .15 };
        step = std::min(.45, step); ph += step;
        if (wave >= 3) {
            const double d = DUTY[wave - 3];
            if (high && ph >= d) { high = false; sq.c.jump(std::min(1., (ph - d) / step), -2); }
            if (ph >= 1) { ph -= 1; const double at = std::min(1., ph / step); if (!high) { high = true; sq.c.jump(at, 2); } if (ph >= d) { high = false; sq.c.jump(std::min(1., (ph - d) / step), -2); } }
            return sq.put(high ? 1 : -1) - (2 * d - 1);
        }
        const bool was = ph - step < .5;
        if (was && ph >= .5 && wave < 2) tri.c.bend(std::min(1., (ph - .5) / step), -8 * step);
        bool wrap = false; double at = 0;
        if (ph >= 1) { ph -= 1; wrap = true; at = std::min(1., ph / step); if (wave < 2) tri.c.bend(at, 8 * step); }
        if (wave == 2 || (wave == 1 && third)) { const double way = wave == 2 ? 1 : -1; if (wrap) saw.c.jump(at, way * -2); return saw.put(way * (2 * ph - 1)); }
        const double t = tri.put(ph < .5 ? 4 * ph - 1 : 3 - 4 * ph);
        if (wave == 0) return t;
        if (wrap) saw.c.jump(at, -2);
        return .825 * t + .175 * saw.put(2 * ph - 1);
    }
};

struct Walnut : Unit {
    enum { Tune, Glide, ModMix, Wheel, OscMod, Range1, Wave1, Range2, Freq2, Wave2, Range3, Freq3, Wave3, Free3, Vol1, Vol2, Vol3, Noise, Pink, Feed, Cut, Emph, Amount, FiltMod, Keys, A1, D1, S1, A2, D2, S2, LetGo, Volume, External, Bend, On1, On2, On3, OnNoise, OnFeed, Ext };
    Osc osc[3]; TransistorLadder ladder; Half half; Contour filt, loud; Lead dc, dcIn, dcFeed;
    double pitch = 0, pitchTo = 0, pitchK = 1; bool first = true, gate = false; double quiet = 0;
    double mult[3] = { 1, 1, 1 }; int wave[3] = {}; double vol[3] = {}, volTo[3] = {}; bool free3 = false, oscMod = false, filtMod = false, pink = false;
    double noise = 0, feed = 0, ext = 0, cutOct = 0, keyK = 0, amount = 0, k = 0, kNow = 0, gTo = 0, gNow = 0, main = 1, mix = 0, wheel = 0, wheelNow = 0;
    double p[4] = {}, red = 0, out = 0; uint32_t rng = 7; int tick = 0; double mod = 0, sing = 0;

    bool prepare(const Json&, std::string*) {
        filt.over = 1.8; loud.over = 1.43;
        ladder.fb.set(0, TAU * 15, 2 * sr); ladder.into(47e3, .068e-6, 2 * sr); ladder.lean = .039; // (two millivolts)
        dc.set(0, TAU * 7, sr); dcIn.set(0, TAU * 7, 2 * sr); dcFeed.set(0, TAU * 12, sr);
        return true;
    }
    void reset() override {
        for (int i = 0; i < 3; ++i) osc[i].reset(uint32_t(i + 1) * 7919u);
        ladder.reset(); half.reset(); filt.v = loud.v = 0; filt.at = loud.at = Contour::Rest; dc.s = dcIn.s = dcFeed.s = 0; first = true; gate = false; quiet = 0; out = red = mod = 0; for (double& x : p) x = 0; tick = 0; rng = 7;
    }
    void start(const NoteOn& n) override {
        // (one trigger for a run of keys: the contours start again only once all of them have been let go)
        if (!n.slur || !gate) { filt.at = loud.at = Contour::Up; gate = true; }
        quiet = 0;
    }
    void control(const Block& c) override {
        const float* in = c.in; auto on = [&](int i) { return in[i] >= .5f; }; auto sw = [&](int i, int hi) { return std::min(hi, std::max(0, int(in[i] + .5f))); };
        pitchTo = s88m::log2(std::max(1., c.hz)); const double gl = in[Glide]; pitchK = gl <= 0 ? 1 : step(5 * gl * gl * gl, sr / 4);
        static const double FEET[6] = { 1. / 4 / 26.9087, .25, .5, 1, 2, 4 }; // (LO is 4 and three quarter octaves under 32')
        free3 = on(Free3);
        const double tuned = in[Tune] + in[Bend];
        const double st[3] = { tuned, tuned + in[Freq2], tuned + in[Freq3] * (free3 ? 33 / 7. : 1) };
        for (int i = 0; i < 3; ++i) { mult[i] = FEET[sw(Range1 + (i ? 2 + 3 * (i - 1) : 0), 5)] * s88m::exp2(st[i] / 12 + osc[i].drift() / 1200) / (2 * sr); }
        wave[0] = sw(Wave1, 5); wave[1] = sw(Wave2, 5); wave[2] = sw(Wave3, 5);
        for (int i = 0; i < 3; ++i) volTo[i] = !on(On1 + i) ? 0 : .47 * in[Vol1 + i] * (1 + .15 * in[Vol1 + i]) / 1.15;
        noise = !on(OnNoise) ? 0 : 1.1 * in[Noise] * in[Noise]; pink = on(Pink); feed = on(OnFeed) ? in[Feed] : 0; ext = in[External];
        cutOct = s88m::log2(double(in[Cut])); keyK = double(sw(Keys, 3)) / 3; amount = 10 * in[Amount];
        k = 4.24 * s88m::pow(std::max(1e-4, in[Emph] / .75), 1.2);
        const double dF = in[D1] / 3, dL = in[D2] / 3; const bool let = on(LetGo);
        filt.set(in[A1], dF, let ? dF : .015, in[S1], sr / 4); loud.set(in[A2], dL, let ? dL : .015, in[S2], sr);
        main = in[Volume]; mix = in[ModMix]; wheel = double(in[Wheel]) * in[Wheel]; oscMod = on(OscMod); filtMod = on(FiltMod);
        if (!c.held && gate) { gate = false; filt.at = loud.at = Contour::Rest; }
        if (c.held && !gate) { gate = true; filt.at = loud.at = Contour::Up; }
        ladder.sane(); half.calm(); if (!(std::fabs(out) < 100)) out = 0;
        if (first) { first = false; pitch = pitchTo; kNow = k; for (int i = 0; i < 3; ++i) vol[i] = volTo[i]; tune(true); }
    }
    void tune(bool now) {
        pitch += (pitchTo - pitch) * pitchK;
        const double hz = s88m::exp2(pitch);
        for (int i = 0; i < 3; ++i) { osc[i].to = (i == 2 && free3 ? LOW_F : hz) * mult[i]; if (now) osc[i].inc = osc[i].to; }
        const double e = filt.run(), oct = cutOct + keyK * (pitch - 6.448) + amount * e;
        base = std::min(15., oct); gTo = gOf(base); if (now) gNow = gTo;
    }
    double base = 9;
    double gOf(double oct) const { return tanPi(std::min(.45, s88m::exp2(std::max(2., std::min(15., oct))) / (2 * sr))); }
    void end(const float* in, float* o) override {
        if (tick == 0) tune(false);
        tick = (tick + 1) & 3;
        for (int i = 0; i < 3; ++i) { osc[i].inc += (osc[i].to - osc[i].inc) * .3; vol[i] += (volTo[i] - vol[i]) * .01; }
        wheelNow += (wheel - wheelNow) * .01; kNow += (k - kNow) * .01; gNow += (gTo - gNow) * .4;
        rng = rng * 1664525u + 1013904223u; const double w = double(int32_t(rng)) / 2147483648.;
        // pink: three poles and what is left (Kellet's), and the darker one the wheel is given
        p[0] = .99765 * p[0] + w * .0990460; p[1] = .963 * p[1] + w * .2965164; p[2] = .57 * p[2] + w * 1.0526913; const double pk = (p[0] + p[1] + p[2] + w * .1848) * .28;
        red += (pk - red) * .02;
        const double hiss = noise * (pink ? pk : w * .6) + 1e-5 * w, // (and what every ladder hisses by itself, which is what it starts to sing from)
             l = loud.run();
        // the output round again: main volume, a preamplifier with a great deal in hand, and the mixer
        const double back = feed > 0 ? soft(dcFeed.run(out) * 9 * feed * main) * .75 * std::min(1., 3 * feed) : 0, line = .47 * 2 * ext * soft(in[Ext] * 2.);
        const bool bent = wheelNow > 1e-5 && (oscMod || filtMod); double y[2];
        for (int i = 0; i < 2; ++i) {
            double m = 1, g = gNow;
            if (bent) { const double q = mod * wheelNow; if (oscMod) m = s88m::exp2(.9 * q); if (filtMod) g = gOf(base + 2.6 * q); }
            const double a = osc[0].run(wave[0], false, osc[0].inc * m), b = osc[1].run(wave[1], false, osc[1].inc * m), c = osc[2].run(wave[2], true, osc[2].inc * (free3 ? 1 : m));
            mod = c + (red * 7 - c) * mix;
            y[i] = ladder.run(dcIn.run(vol[0] * a + vol[1] * b + vol[2] * c) + hiss + back + line, g, kNow);
        }
        const double x = dc.run(half.down(y[0], y[1]));
        out = soft(1.9 * x * l); // (the amplifiers after it, as warm as the makers left them)
        if (!gate) quiet = l < 2e-4 ? quiet + 1 / sr : 0;
        o[0] = float(main * out);
        o[1] = float(osc[2].ph * 2 - 1);
    }
    bool done() const override { return !gate && quiet > .05; }
};
} // namespace

const Decl& walnut() {
    static const Decl d = { "walnut", "The wooden machine: three oscillators and noise driving a transistor ladder, two contours, and the third oscillator to bend it all", {
        { "tune", "semitones", -2, 2, 0, Rate::Control, Curve::Lin, "All three together" },
        { "glide", "", 0, 1, 0, Rate::Control, Curve::Lin, "How long from key to key: at the top, ten seconds and more" },
        { "mod_mix", "", 0, 1, 0, Rate::Control, Curve::Lin, "What the wheel sends: oscillator 3, or noise, or some of both" },
        { "wheel", "", 0, 1, 0, Rate::Control, Curve::Lin, "How much of it" },
        { "osc_mod", "", 0, 1, 0, Rate::Control, Curve::Lin, "The wheel bends the oscillators" },
        { "range1", "", 0, 5, 2, Rate::Control, Curve::Lin, "Oscillator 1: LO, 32', 16', 8', 4', 2'" },
        { "wave1", "", 0, 5, 2, Rate::Control, Curve::Lin, "Triangle, triangle and saw, saw, square, wide, narrow" },
        { "range2", "", 0, 5, 2, Rate::Control, Curve::Lin, "Oscillator 2: LO, 32', 16', 8', 4', 2'" },
        { "freq2", "semitones", -7.5f, 7.5f, .06f, Rate::Control, Curve::Lin, "Oscillator 2 against the first" },
        { "wave2", "", 0, 5, 2, Rate::Control, Curve::Lin, "Triangle, triangle and saw, saw, square, wide, narrow" },
        { "range3", "", 0, 5, 1, Rate::Control, Curve::Lin, "Oscillator 3: LO, 32', 16', 8', 4', 2'" },
        { "freq3", "semitones", -7.5f, 7.5f, -.05f, Rate::Control, Curve::Lin, "Oscillator 3 against the first; off the keyboard, near three octaves either way" },
        { "wave3", "", 0, 5, 3, Rate::Control, Curve::Lin, "Triangle, a saw the other way up, saw, square, wide, narrow" },
        { "free3", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 3 off the keyboard" },
        { "vol1", "", 0, 1, .8f, Rate::Control, Curve::Lin, "Past the middle, the ladder starts to bend" },
        { "vol2", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "vol3", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "pink", "", 0, 1, 0, Rate::Control, Curve::Lin, "White noise, or pink" },
        { "feedback", "", 0, 1, 0, Rate::Control, Curve::Lin, "The output into the external input: thick, then torn" },
        { "cutoff", "Hz", 27.5f, 28160, 440, Rate::Control, Curve::Log, "An octave a mark" },
        { "emphasis", "", 0, 1, .2f, Rate::Control, Curve::Lin, "It sings from about 7.5, and the bottom goes as it rises" },
        { "contour", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How far the filter's contour opens it: ten octaves at the top" },
        { "filter_mod", "", 0, 1, 0, Rate::Control, Curve::Lin, "The wheel moves the filter" },
        { "keys", "", 0, 3, 1, Rate::Control, Curve::Lin, "How much of the keyboard the filter follows, in thirds" },
        { "attack", "s", .001f, 9, .002f, Rate::Control, Curve::Log, "The filter's contour" },
        { "decay", "s", .004f, 30, .6f, Rate::Control, Curve::Log, "" },
        { "sustain", "", 0, 1, .2f, Rate::Control, Curve::Lin, "" },
        { "loud_attack", "s", .001f, 14, .002f, Rate::Control, Curve::Log, "The loudness's contour" },
        { "loud_decay", "s", .004f, 30, .8f, Rate::Control, Curve::Log, "" },
        { "loud_sustain", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "let_go", "", 0, 1, 0, Rate::Control, Curve::Lin, "On: a key let go falls as slowly as DECAY says. Off: it stops" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "external", "", 0, 1, 0, Rate::Control, Curve::Lin, "The external input's level" },
        { "bend", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "The pitch wheel: a fifth either way" },
        { "on1", "", 0, 1, 1, Rate::Control, Curve::Lin, "Oscillator 1 in the mixer" },
        { "on2", "", 0, 1, 1, Rate::Control, Curve::Lin, "Oscillator 2 in the mixer" },
        { "on3", "", 0, 1, 1, Rate::Control, Curve::Lin, "Oscillator 3 in the mixer" },
        { "noise_on", "", 0, 1, 1, Rate::Control, Curve::Lin, "The noise in the mixer" },
        { "feedback_on", "", 0, 1, 1, Rate::Control, Curve::Lin, "The output round again" },
        { "in", "", -4, 4, 0, Rate::Audio, Curve::Lin, "A sound of your own, through the filter" },
    }, { { "out" }, { "osc3", "The third oscillator" } }, {}, { 9, 1, false, true }, Life::Player, [](const Decl& D, const Json& c, double sr, std::string* why) -> std::unique_ptr<Unit> {
        auto u = std::make_unique<Walnut>(); u->decl = &D; u->sr = sr; if (!u->prepare(c, why)) return nullptr; u->reset(); return u; } };
    return d;
}
S88_UNIT(walnut)

} // namespace unit
} // namespace s88
