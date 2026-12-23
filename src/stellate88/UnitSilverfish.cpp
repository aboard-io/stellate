// SILVERFISH (docs/CLASSICS.md): the silver bass machine, whole. One oscillator, a saw or the square made from it, into a
// diode ladder with the capacitors round it; one envelope for the filter, which only falls; one for the loudness, which
// hardly does; and the accent, which shortens the first, adds it to the second and charges a capacitor that a few
// sixteenths do not empty, so a run of accents climbs. It is one circuit: a MONO track's KEEP plays every note on it as it stands.
// The figures are the published ones for the circuit (time constants from its parts); where there are none, CLASSICS.md says so.
#include "Unit.h"
#include "Analog.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;

struct Silverfish : Unit {
    enum { Tune, Wave, Cut, Res, Env, Decay, Accent, Volume, Drive, Wild, Sweep };
    // the oscillator, at twice the rate
    double ph = 0, inc = 0, incTo = 0, duty = .5; bool high = true; Rounded saw, square;
    DiodeLadder ladder; Half half, halfTap; Lead out[5], tap;
    double meg = 0, megK = 0, veg = 0, vegK = 0, acc = 0, accK = 0, cap = 0, level = 0;
    double hold = 0; int gate = 0; bool accented = false, first = true; double quiet = 0;
    double cutOct = 0, height = 0, k = 0, gain = 1, makeup = 1, amount = 0, wave = 0, resKnob = 0, vol = 1, sweep = 1;
    double cutNow = 0, kNow = 0, gNow = 0, dIn = 1;
    float decayS = .5f;
    int tick = 0;

    bool prepare(const Json&, std::string*) {
        const double r = 2 * sr;
        // (rad/s: the coupling capacitors round the ladder, Stinchcombe)
        ladder.fb[0].set(0, 97.5, r); ladder.fb[1].set(0, 38.5, r); ladder.fb[2].set(0, 20, r); ladder.fb[3].set(0, 578.1, r); ladder.fb[4].set(46.5, 7.41, r);
        out[0].set(0, 97.5, sr); out[1].set(0, 38.5, sr); out[2].set(0, 4.45, sr); out[3].set(109.9, 578.1, sr); out[4].set(34, 20, sr);
        tap.set(0, TAU * 156, sr);
        vegK = s88m::exp(-1 / (1.5 * sr)); accK = step(.0013, sr);
        return true;
    }
    void reset() override {
        ph = 0; high = true; saw.reset(); square.reset(); ladder.reset(); half.reset(); halfTap.reset(); for (Lead& l : out) l.s = 0; tap.s = 0;
        meg = veg = acc = cap = level = 0; gate = 0; first = true; quiet = 0; accented = false; tick = 0; inc = 0;
    }
    void start(const NoteOn& n) override {
        accented = n.accent || n.vel > .93f; // (played by hand: a hard key is an accent)
        if (!n.slur || gate == 0) { meg = 1; gate = 1; level *= veg; veg = 1; }
        quiet = 0;
    }
    void control(const Block& c) override {
        incTo = std::min(.4, c.hz * s88m::exp2(c.in[Tune] / 12.0) / (2 * sr));
        if (inc == 0) inc = incTo;
        // the square is the saw against a slowly biased threshold: wide at the bottom of the keyboard, narrow at the top
        duty = std::min(.71, std::max(.45, .71 - .065 * s88m::log2(std::max(20., c.hz) / 32.7)));
        wave = c.in[Wave]; resKnob = c.in[Res]; vol = c.in[Volume]; amount = c.in[Accent]; sweep = c.in[Sweep];
        // the envelope's height, and the third of it that lowers the resting cutoff: the sweep opens round a centre
        height = .77 + 3.85 * c.in[Env];
        cutOct = s88m::log2(double(c.in[Cut])) - .314 * (height - .77);
        // (short of 17 all told: the machine rings and never quite sings. WILD is the resistor people change)
        k = 16.2 * resKnob * (1 + 1.2 * c.in[Wild]);
        const double d = c.in[Drive]; gain = .38 * s88m::exp2(4.5 * d); makeup = 1 / (.38 * s88m::exp2(2.6 * d));
        decayS = c.in[Decay];
        megK = s88m::exp(-2.302585 / ((accented ? .2 : double(decayS)) * sr));
        if (!c.held && gate == 1) { gate = 2; hold = .008; }
        if (c.held && gate != 1) gate = 1;
        ladder.sane(); half.calm(); halfTap.calm();
        for (Lead& l : ladder.fb) if (std::fabs(l.s) < 1e-18) l.s = 0;
        for (Lead& l : out) if (std::fabs(l.s) < 1e-18) l.s = 0;
        if (std::fabs(tap.s) < 1e-18) tap.s = 0;
        if (first) { first = false; tune(); gNow = gTo; kNow = k; }
    }
    double gTo = 0;
    // the accent's own network: the envelope through a diode and 47k to one end of the resonance knob's second track, 1 uF at
    // the other, and the wiper through 100k to the cutoff. Resonance low: the envelope itself. High: the capacitor, late and slow to empty
    double accentNet(double e) {
        const double p = std::min(1., std::max(0., resKnob));
        const double g1 = 1 / (47 + 50 * p), g2 = 1 / (50 * (1 - p) + 1.), gl = 1 / 100.;
        double w = (e * g1 + cap * g2) / (g1 + g2 + gl);
        if (e <= w) w = cap * g2 / (g2 + gl);
        cap += (w - cap) * g2 * (1000. / sr); // (uF and k: ms)
        return w;
    }
    void tune() {
        const double oct = cutOct + height * meg + sweepNow;
        const double hz = std::min(.42 * sr, s88m::exp2(std::min(14.5, oct)));
        gTo = tanPi(hz / 1.41421356 / (2 * sr)); // (its ringing is at sqrt 2 times each stage's own)
    }
    double sweepNow = 0;
    void end(const float*, float* o) override {
        // ---- the envelopes
        meg *= megK;
        const double e = accented ? meg * amount : 0;
        sweepNow = 5.2 * sweep * accentNet(e);
        acc += (e - acc) * accK;
        veg *= vegK;
        if (gate == 1) level = std::min(1., level + 1 / (.003 * sr));
        else {
            quiet += 1 / sr;
            if (gate == 2 && (hold -= 1 / sr) < 0 && (level -= 1 / (.008 * sr)) <= 0) { level = 0; gate = 0; }
        }
        if (tick == 0) tune();
        tick = (tick + 1) & 3;
        gNow += (gTo - gNow) * .3; kNow += (k - kNow) * .005; inc += (incTo - inc) * .02;
        // ---- twice: the oscillator and the ladder
        double y[2], f[2];
        for (int i = 0; i < 2; ++i) {
            ph += inc;
            if (high && ph >= duty) { high = false; square.c.jump(std::min(1., (ph - duty) / inc), -2); }
            if (ph >= 1) { ph -= 1; const double at = std::min(1., ph / inc); saw.c.jump(at, 2); if (!high) { high = true; square.c.jump(at, 2); } }
            const double a = saw.put(1 - 2 * ph), b = square.put(high ? 1 : -1);
            y[i] = ladder.run(1.06 * gain * (a + (.72 * b - a) * wave), gNow, kNow, f[i]);
        }
        double x = half.down(y[0], y[1]);
        for (Lead& l : out) x = l.run(x);
        const double thin = tap.run(halfTap.down(f[0], f[1])) * 2.2 * resKnob;
        const double vca = (veg + 1.1 * acc) * level;
        o[0] = float(vol * soft(1.25 * (x + thin) * makeup * vca));
    }
    bool done() const override { return gate == 0 && quiet > 1.2; }
};
} // namespace

const Decl& silverfish() {
    static const Decl d = { "silverfish", "The silver bass machine: one oscillator, a diode ladder, and an accent that climbs", {
        { "tune", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Up or down a fifth and more, by ear" },
        { "wave", "", 0, 1, 0, Rate::Control, Curve::Lin, "The saw, or the square made from it" },
        { "cutoff", "Hz", 150, 2600, 500, Rate::Control, Curve::Log, "Where the filter rings with the envelope at rest" },
        { "resonance", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How much comes round again; it also slows the accent's sweep" },
        { "env", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How far the envelope opens the filter: more also starts it lower" },
        { "decay", "s", .2f, 2.5f, .5f, Rate::Control, Curve::Log, "The envelope's fall. An accented note always takes the shortest" },
        { "accent", "", 0, 1, .6f, Rate::Control, Curve::Lin, "What an accented note adds: loudness, and a sweep that climbs over a run of them" },
        { "volume", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "drive", "", 0, 1, 0, Rate::Control, Curve::Lin, "How hard the oscillator pushes the ladder" },
        { "wild", "", 0, 1, 0, Rate::Control, Curve::Lin, "More resonance than the machine was given: past the middle it sings" },
        { "sweep", "", 0, 2, 1, Rate::Control, Curve::Lin, "How far the accent's capacitor moves the filter" },
    }, { { "out" } }, {}, { 6, 1, false, true }, Life::Player, [](const Decl& D, const Json& c, double sr, std::string* why) -> std::unique_ptr<Unit> {
        auto u = std::make_unique<Silverfish>(); u->decl = &D; u->sr = sr; if (!u->prepare(c, why)) return nullptr; u->reset(); return u; } };
    return d;
}
S88_UNIT(silverfish)

} // namespace unit
} // namespace s88
